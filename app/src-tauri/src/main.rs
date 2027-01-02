//! DoryaniLab: overlay de precios para Path of Exile 2.
//!
//! Flujo: con el juego activo, el usuario pulsa Ctrl+C sobre un item. El juego copia el texto del item
//! al portapapeles; el núcleo ve que el portapapeles ha cambiado (sin leerlo), lo lee UNA vez y muestra
//! el panel; Esc o la ✕ lo cierran. Si el usuario configura otro atajo para analizar, cada pulsación envía al juego
//! un único Ctrl+C (como Awakened PoE Trade). Aparte de eso solo se le envía una línea de chat por cada atajo o clic del
//! usuario (chat.rs). Nunca se lee su memoria.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod actualizar;
mod archivos;
mod arranque;
mod captura;
mod captura_wgc;
mod chat;
mod guias;
mod idioma;
mod instalacion;
mod inventario;
mod limites;
mod logs;
mod ocr;
mod pob;
mod pob_calculo;
mod pob_codigo;
mod pob_instalado;
mod pob_motor;
mod registro;
mod red;
mod ritual;
mod sistema;
mod stash;
mod tapado;
mod teclas;
mod timeless;
mod ventana;

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicU8, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::image::Image;
use tauri::menu::{CheckMenuItem, IconMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::PageLoadEvent;
use tauri::{AppHandle, Emitter, LogicalSize, Manager, Monitor, PhysicalPosition, PhysicalSize, Position, Size, WebviewWindow, WindowEvent};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Shortcut, ShortcutState};

const ANCHO: f64 = 540.0;

/// Ajustes que manda la interfaz al arrancar y cada vez que cambian.
struct Ajustes {
    /// Solo reaccionar al portapapeles cuando el juego es la ventana activa.
    solo_juego: AtomicBool,
    /// Si es false, el panel nunca toma el foco (el teclado sigue en el juego).
    tomar_foco: AtomicBool,
    /// Si es true, el panel no se oculta al alejar el ratón.
    fijado: AtomicBool,
}

#[derive(Default)]
struct EstadoPanel {
    visible: bool,
    /// Posición del cursor (físico) cuando se copió el item.
    ancla: (f64, f64),
    /// Lo más cerca (px) que ha estado el ratón del panel desde que se mostró.
    distancia_minima: f64,
    /// Posición manual por monitor: "{ancho}x{alto}@{x},{y}" -> desplazamiento (dx, dy) físico respecto al origen del monitor.
    posiciones: HashMap<String, (i32, i32)>,
    /// true si `posiciones` cambió en memoria y falta guardarlo en disco.
    posiciones_sucias: bool,
    /// true si el panel está en una posición manual en vez de la automática.
    en_posicion_manual: bool,
    /// Última posición física fijada por la propia app, para ignorar su `WindowEvent::Moved`.
    ultima_pos_app: Option<(i32, i32)>,
    /// true mientras se enseña la ficha de una oferta al lado del panel.
    ficha: bool,
}

/// Atajos globales editables en Ajustes. Ctrl+C no está aquí: es la copia del propio juego.
struct Atajos {
    /// Cierra el overlay; solo se registra mientras el panel está visible.
    cerrar: Option<Shortcut>,
    /// Abre la ventana principal (siempre registrado si está definido).
    principal: Option<Shortcut>,
    /// Vuelve a mostrar el último item del portapapeles (siempre registrado si está definido).
    ultimo: Option<Shortcut>,
    /// Copia y analiza el item bajo el ratón. None = el Ctrl+C del juego; si hay otro, sustituye a Ctrl+C. Solo se registra con el juego activo.
    analizar: Option<Shortcut>,
}

struct Estado {
    ajustes: Ajustes,
    atajos: Mutex<Atajos>,
    panel: Mutex<EstadoPanel>,
    /// Texto del último item enseñado: «Mostrar el último item» lo usa si después se ha copiado otra cosa.
    ultimo_item: Mutex<String>,
    /// Versión nueva detectada por `actualizar.rs` (para mostrar aviso en el menú y tooltip de la bandeja).
    version_disponible: Mutex<Option<String>>,
    /// true mientras nuestra propia llamada a `set_position` está en curso.
    moviendo_app: AtomicBool,
    /// Ventana que tenía el teclado antes de escribir en un campo del panel; None = el panel no lo tiene.
    teclado_de: Mutex<Option<isize>>,
    /// Última vez que el atajo de analizar envió Ctrl+C al juego.
    copia_pedida: Mutex<Option<Instant>>,
    /// Atajo de captura (solo registrado con el juego activo) y momento de la última captura.
    captura: Mutex<(Option<Shortcut>, Option<Instant>)>,
    /// true = el libro de runas de Expedición se lee solo, mirando la pantalla cada poco (opción del usuario,
    /// apagada por defecto). false = solo al pulsar el atajo de captura.
    lectura_libro_auto: AtomicBool,
    /// true = el altar de Ritual («FAVOURS») se lee solo, mirando la pantalla cada poco (apagada por defecto).
    lectura_ritual_auto: AtomicBool,
    /// true = el vendedor de Moment of Zen (Nameless Seer, «BUY OR SELL») se lee solo (apagada por defecto).
    lectura_vendedor_auto: AtomicBool,
    lectura_pozo_auto: AtomicBool,
    lectura_templo_auto: AtomicBool,
    /// true cuando se acaba de abrir la consola de Xipocado sin ninguna carta pulsada aún: espera a que el jugador pulse una para leer las casillas verdes.
    esperar_resaltado_templo: AtomicBool,
    /// Generación de la capa cuando se pusieron las etiquetas del Well of Souls: si sigue igual, están a la vista.
    generacion_pozo: AtomicU64,
    /// Precios que hay pintados sobre el juego.
    etiquetas_pintadas: Mutex<Vec<tapado::Pintada>>,
    /// Botón de la capa de etiquetas que enseña y oculta los precios del stash: lo único de ella que se puede pulsar.
    ojo_etiquetas: Mutex<Option<Zona>>,
    /// Botones de balanza clicables del libro de Expedición (consultan trade2 al pulsar).
    botones_etiquetas: Mutex<Vec<BotonEtiqueta>>,
    /// true = las pestañas del stash con huecos fijos se leen solas al abrirlas (apagada por defecto).
    lectura_stash_auto: AtomicBool,
    /// Última lectura del stash enviada a la interfaz, para saber si algo ha cambiado.
    stash: Mutex<Option<stash::LecturaStash>>,
    /// Huecos variables (no fijos) del stash que aún no tienen nombre («?»), para leer su tooltip al pasar el ratón.
    stash_pendientes: Mutex<Vec<String>>,
    /// Líneas del Well of Souls con etiqueta y cómo se veían, para quitarlas cuando dejen de verse.
    pozo: Mutex<Vec<(Zona, Vec<u8>)>>,
    /// Seguimiento del loot: `INVENTARIO_*`. Apagado por defecto.
    lectura_inventario: AtomicU8,
    inventario: Mutex<Inventario>,
    /// Motor nativo de reconocimiento de Ritual (índice precompilado, prototipos aprendidos y memoria de celdas).
    ritual: Mutex<ritual::MotorRitual>,
}

/// Modos de lectura del inventario para el loot de cada mapa.
const INVENTARIO_NO: u8 = 0;
/// Solo con el atajo de captura.
const INVENTARIO_TECLA: u8 = 1;
/// Al abrirlo el usuario, mirando la pantalla cada poco.
const INVENTARIO_AUTO: u8 = 2;

#[derive(Default)]
struct Inventario {
    reconocedor: Arc<inventario::Reconocedor>,
    /// Última foto hecha antes de tener los iconos: se lee en cuanto llegan.
    pendiente: Option<(registro::EventoArea, inventario::Foto)>,
}

/// Lectura del inventario enviada a la interfaz, con la zona en la que se hizo.
#[derive(Serialize, Clone)]
struct InventarioLeido {
    zona: registro::EventoArea,
    #[serde(flatten)]
    lectura: inventario::LecturaInventario,
}

#[derive(Serialize, Clone)]
struct ItemCopiado {
    texto: String,
    origen: &'static str,
    /// Si el ratón estaba sobre los huecos de equipo del inventario, en qué mitad ("izq" o "der").
    puesto: Option<&'static str>,
}

fn ventana(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("overlay")
}

/// Capa transparente que se coloca sobre la ventana del juego para dibujar etiquetas (p. ej. el valor de cada
/// fila del libro de runas). No recibe el ratón: todo clic llega al juego.
fn ventana_etiquetas(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("etiquetas")
}

/// Hace que la capa de etiquetas deje pasar el ratón a lo de debajo o lo atrape, sin rehacer sus estilos: Tauri la
/// ocultaría al cambiar `ignore_cursor_events`, porque se enseñó por fuera de Tauri y sigue creyéndola oculta.
fn ignorar_raton_etiquetas(v: &WebviewWindow, ignorar: bool) {
    if let Some(h) = hwnd(v) {
        sistema::ignorar_raton(h, ignorar);
    } else {
        let _ = v.set_ignore_cursor_events(ignorar);
    }
}

/// Cada vez que se muestra u oculta la capa cambia: quien vigila el libro solo oculta la capa que él mostró.
static GENERACION_ETIQUETAS: AtomicU64 = AtomicU64::new(0);
/// Generación de la capa con la que se enseñan los precios del stash.
static GENERACION_STASH: AtomicU64 = AtomicU64::new(0);
/// Con las etiquetas puestas, cada cuánto se mira si un tooltip tapa alguna.
const INTERVALO_TAPADOS: Duration = Duration::from_millis(50);
/// Cada cuántas de esas vueltas se mira si el libro, el altar o el pozo siguen abiertos (dos veces seguidas distinto =
/// cerrado). El stash, en todas: las etiquetas tienen que irse con la pestaña.
const VUELTAS_CIERRE: u32 = 4;
const INTERVALO_OJO: Duration = Duration::from_millis(10);
/// Con el stash leído con el atajo, cada cuántas comprobaciones se vuelve a leer para ver si han cambiado las cantidades.
const RELEER_STASH: u32 = 8;

#[derive(Clone, Copy, PartialEq, Eq)]
enum OrigenEtiquetas {
    Libro,
    Ritual,
    /// Stash leído con el atajo: se quitan al cerrarlo, al cambiar de pestaña o si cambia alguna cantidad.
    Stash,
    /// Stash con la lectura automática: se quitan igual y `vigilar_libro` las actualiza si cambia alguna cantidad.
    StashAuto,
    /// Opciones del Well of Souls: se quitan cuando su texto deja de verse.
    Pozo,
}

/// Caja de una línea de texto dentro de la ventana del juego: x, y, ancho, alto en píxeles físicos.
type Zona = (i32, i32, i32, i32);

#[derive(serde::Deserialize, Clone, Debug)]
struct BotonEtiqueta {
    hueco: String,
    zona: Zona,
}

#[derive(serde::Serialize, Clone, Debug)]
struct StashTooltip {
    pestana: String,
    id: String,
    lineas: Vec<String>,
}

fn casilla_variable_en<'a>(
    lectura: &'a stash::LecturaStash,
    (rx, ry): (i32, i32),
    pendientes: &[String],
) -> Option<&'a stash::Casilla> {
    lectura.casillas.iter().find(|c| {
        c.tipo != stash::TipoHueco::Fijo
            && pendientes.iter().any(|id| id == &c.id)
            && rx >= c.x
            && rx < c.x + c.lado
            && ry >= c.y
            && ry < c.y + c.lado
    })
}

/// Correlación a partir de la cual en una zona sigue el mismo texto. Es una estimación: sin comprobar en el juego.
const MISMO_TEXTO: f32 = 0.6;

fn mirar_linea(rect: (i32, i32, i32, i32), (x, y, w, h): Zona) -> Option<Vec<u8>> {
    if x < 0 || y < 0 || w <= 0 || h <= 0 || x.checked_add(w)? > rect.2 || y.checked_add(h)? > rect.3 {
        return None;
    }
    let rgb = sistema::capturar(rect.0 + x, rect.1 + y, w, h)?;
    Some(ocr::rejilla(&rgb, w as usize, h as usize))
}

/// Capa de etiquetas para las opciones del Well of Souls, que reconoce la interfaz con `pozo-leido`. Devuelve si se ha
/// puesto: entre la captura y ahora el juego puede haber cambiado de tamaño o dejado de ser la ventana activa.
#[tauri::command]
fn mostrar_etiquetas_pozo(app: AppHandle, ancho: i32, alto: i32, zonas: Vec<Zona>) -> bool {
    let Some(rect) = sistema::rect_juego_activo().filter(|r| (r.2, r.3) == (ancho, alto)) else { return false };
    if app.state::<Arc<Estado>>().panel.lock().unwrap().visible {
        return false;
    }
    let puestas: Vec<_> = zonas.into_iter().take(12).filter_map(|z| Some((z, mirar_linea(rect, z)?))).collect();
    if puestas.is_empty() {
        return false;
    }
    *app.state::<Arc<Estado>>().pozo.lock().unwrap() = puestas;
    mostrar_etiquetas(&app, rect, Vec::new(), OrigenEtiquetas::Pozo);
    app.state::<Arc<Estado>>().generacion_pozo.store(GENERACION_ETIQUETAS.load(Ordering::SeqCst), Ordering::SeqCst);
    true
}

/// Cubre el rectángulo del juego (x, y, ancho, alto en píxeles físicos) con la capa de etiquetas, sin darle el foco.
/// Se quitan solas en cuanto el libro o el altar de Ritual se cierra o cambia, o si el juego deja de ser la ventana
/// activa. No se toca el Esc: tiene que llegar al juego para cerrar la ventana del juego.
fn mostrar_etiquetas(app: &AppHandle, rect: (i32, i32, i32, i32), firma: Vec<u8>, origen: OrigenEtiquetas) {
    let (x, y, ancho, alto) = rect;
    let Some(v) = ventana_etiquetas(app) else { return };
    ignorar_raton_etiquetas(&v, true);
    let _ = v.set_position(PhysicalPosition::new(x, y));
    let _ = v.set_size(PhysicalSize::new(ancho.max(1) as u32, alto.max(1) as u32));
    if let Some(h) = hwnd(&v) {
        sistema::no_activar(h, true);
        sistema::mostrar_sin_foco(h);
    } else {
        let _ = v.show();
    }
    app.state::<Arc<Estado>>().etiquetas_pintadas.lock().unwrap().clear();
    *app.state::<Arc<Estado>>().ojo_etiquetas.lock().unwrap() = None;
    app.state::<Arc<Estado>>().botones_etiquetas.lock().unwrap().clear();
    app.state::<Arc<Estado>>().stash_pendientes.lock().unwrap().clear();
    let mia = GENERACION_ETIQUETAS.fetch_add(1, Ordering::SeqCst) + 1;
    let app = app.clone();
    if matches!(origen, OrigenEtiquetas::Stash | OrigenEtiquetas::StashAuto) {
        vigilar_ojo(app.clone(), (x, y), mia);
    } else if matches!(origen, OrigenEtiquetas::Libro) {
        vigilar_botones_libro(app.clone(), (x, y), mia);
    }
    let lectura = match origen {
        // En el libro los precios se quedan siempre a la vista, aunque el tooltip de la fila los pise.
        OrigenEtiquetas::Libro => None,
        OrigenEtiquetas::Ritual => Some(tapado::Lectura::Ritual),
        OrigenEtiquetas::Pozo => Some(tapado::Lectura::Pozo),
        OrigenEtiquetas::Stash | OrigenEtiquetas::StashAuto => None,
    };
    // Aún no hay precios pintados: así se ve la ventana sin ellos.
    let mut limpia = lectura.and_then(|_| mirar_zona(rect, (0, 0, ancho, alto)));
    thread::spawn(move || {
        let mut distintas = 0u8;
        let mut vueltas = 0u32;
        let es_stash = matches!(origen, OrigenEtiquetas::Stash | OrigenEtiquetas::StashAuto);
        let mut tapados: Option<Vec<String>> = None;
        let mut antes: Option<Vec<String>> = None;
        // Los precios que quedarían encima de un tooltip se quitan mientras esté abierto.
        let hay_tapados = std::cell::Cell::new(false);
        let mut quitar_tapados = |ahora: Vec<String>| {
            hay_tapados.set(!ahora.is_empty());
            // Dos veces seguidas igual: una captura a medio pintar no cuenta.
            let firme = antes.as_ref() == Some(&ahora);
            if firme && tapados.as_ref() != Some(&ahora) && GENERACION_ETIQUETAS.load(Ordering::SeqCst) == mia {
                let _ = app.emit("etiquetas-tapadas", &ahora);
                tapados = Some(ahora.clone());
            }
            antes = Some(ahora);
        };
        let mut lejos_antes = false;
        let mut ultimo_hover_stash: Option<(String, u8)> = None;
        loop {
            thread::sleep(INTERVALO_TAPADOS);
            vueltas = vueltas.wrapping_add(1);
            if GENERACION_ETIQUETAS.load(Ordering::SeqCst) != mia {
                return;
            }
            if let Some((lectura, limpia)) = lectura.zip(limpia.as_mut()) {
                if let Some(ahora) = mirar_tapados(&app, rect, lectura, limpia, &mut lejos_antes) {
                    quitar_tapados(ahora);
                }
            }
            // Solo huecos variables (no fijos) aún en «?»: nunca tocamos los fijos para no saturar.
            if es_stash && vueltas % 5 == 0 {
                let pendientes = app.state::<Arc<Estado>>().stash_pendientes.lock().unwrap().clone();
                if !pendientes.is_empty() && sistema::rect_juego_activo() == Some(rect) {
                    let sobre = raton_en(&app, rect).and_then(|pos| {
                        let estado = app.state::<Arc<Estado>>();
                        let guard = estado.stash.lock().unwrap();
                        let lectura = guard.as_ref()?;
                        let c = casilla_variable_en(lectura, pos, &pendientes)?;
                        Some((lectura.pestana.clone(), c.id.clone(), pos))
                    });
                    if let Some((pestana, id, (rx, ry))) = sobre {
                        let intentos = match &ultimo_hover_stash {
                            Some((prev, n)) if prev == &id => *n,
                            _ => 0,
                        };
                        if intentos < 2 {
                            if let Some(lineas) = leer_tooltip_en(rect, rect.0 + rx, rect.1 + ry) {
                                ultimo_hover_stash = Some((id.clone(), intentos + 1));
                                let _ = app.emit("stash-tooltip", StashTooltip { pestana, id, lineas });
                            }
                        }
                    } else {
                        ultimo_hover_stash = None;
                    }
                } else {
                    ultimo_hover_stash = None;
                }
            }
            if !es_stash && vueltas % VUELTAS_CIERRE != 0 {
                continue;
            }
            let mut mirar_el_stash = || sigue_el_stash(&app, rect).map(&mut quitar_tapados).is_some();
            let igual = sistema::rect_juego_activo() == Some(rect)
                && match origen {
                    OrigenEtiquetas::Libro => {
                        mirar_libro(rect).is_some_and(|rgb| ocr::diferencia(&firma, &firma_de(&rgb, rect)) < CAMBIO_LIBRO)
                    }
                    OrigenEtiquetas::StashAuto => mirar_el_stash(),
                    OrigenEtiquetas::Pozo => {
                        let puestas = app.state::<Arc<Estado>>().pozo.lock().unwrap().clone();
                        // Al pasar el ratón cambia el brillo de una opción y su etiqueta puede tapar otra: basta con la mitad.
                        let iguales = puestas.iter().filter(|(z, antes)| mirar_linea(rect, *z).is_some_and(|ahora| ocr::correlacion(antes, &ahora) >= MISMO_TEXTO));
                        let iguales = iguales.count();
                        // Un tooltip puede tapar varias opciones: con una a la vista, las demás solo están tapadas.
                        !puestas.is_empty() && (iguales * 2 >= puestas.len() || (iguales > 0 && hay_tapados.get()))
                    }
                    OrigenEtiquetas::Stash => {
                        let releer = distintas > 0 || vueltas % RELEER_STASH == 0;
                        mirar_el_stash()
                            && (!releer || {
                                let puesta = app.state::<Arc<Estado>>().stash.lock().unwrap().clone();
                                puesta.is_some_and(|b| releer_stash(&app, rect, &b).is_some_and(|a| a.equivale(&b)))
                            })
                    }
                    OrigenEtiquetas::Ritual => {
                        let cuad = app.state::<Arc<Estado>>().ritual.lock().unwrap().ultima_cuadricula();
                        let sobre_rejilla = cuad.as_ref().zip(app.cursor_position().ok()).is_some_and(|((q, _), pos)| {
                            let rx = pos.x as f32 - rect.0 as f32;
                            let ry = pos.y as f32 - rect.1 as f32;
                            rx >= q.x0 && rx <= q.x0 + ritual::COLUMNAS as f32 * q.celda && ry >= q.y0 && ry <= q.y0 + q.filas as f32 * q.celda
                        });
                        sobre_rejilla
                            || cuad
                                .and_then(|(q, _)| mirar_firma_rejilla_ritual(rect, q))
                                .is_some_and(|actual| !ritual::cambio_rejilla_ritual(&firma, &actual))
                    }
                };
            distintas = if igual { 0 } else { distintas + 1 };
            if distintas >= 2 {
                if GENERACION_ETIQUETAS.load(Ordering::SeqCst) == mia {
                    ocultar_etiquetas(&app);
                }
                return;
            }
        }
    });
}

/// Avisa de las pulsaciones en el ojo que hay junto al total del stash mientras esa capa de etiquetas está a la vista. La
/// capa no se queda con el clic, que también le llega al juego: Windows no se lo entrega aunque deje de ser transparente
/// al ratón, así que se mira el estado del botón. Va en su propio hilo porque volver a leer el stash tarda.
fn vigilar_ojo(app: AppHandle, origen: (i32, i32), generacion: u64) {
    thread::spawn(move || {
        let (mut encima_antes, mut pulsado_antes) = (false, true);
        loop {
            thread::sleep(INTERVALO_OJO);
            if GENERACION_ETIQUETAS.load(Ordering::SeqCst) != generacion {
                return;
            }
            let ojo = *app.state::<Arc<Estado>>().ojo_etiquetas.lock().unwrap();
            let encima = ojo.zip(sistema::raton()).is_some_and(|(z, (rx, ry))| {
                // El panel del overlay puede estar encima del ojo.
                dentro(z, (rx - origen.0, ry - origen.1)) && sistema::se_ve_la_activa((rx, ry))
            });
            let pulsado = sistema::boton_principal();
            if encima && encima_antes && pulsado && !pulsado_antes {
                let _ = app.emit("ojo-pulsado", ());
            }
            if encima != encima_antes {
                let _ = app.emit("ojo-raton", encima);
            }
            (encima_antes, pulsado_antes) = (encima, pulsado);
        }
    });
}

/// Avisa de las pulsaciones en las balanzas del libro de runas y hace que la capa atrape el clic solo mientras el ratón
/// está encima (o hasta soltar el botón), para no mover el scroll del libro ni quitarle el foco al juego.
fn vigilar_botones_libro(app: AppHandle, origen: (i32, i32), generacion: u64) {
    thread::spawn(move || {
        let mut antes: Option<String> = None;
        let mut pulsado_antes = true;
        let mut capturando = false;
        let fijar_captura = |app: &AppHandle, capturar: bool| {
            if let Some(v) = ventana_etiquetas(app) {
                ignorar_raton_etiquetas(&v, !capturar);
            }
        };
        loop {
            thread::sleep(INTERVALO_OJO);
            if GENERACION_ETIQUETAS.load(Ordering::SeqCst) != generacion {
                if capturando {
                    fijar_captura(&app, false);
                }
                return;
            }
            let h_etq = ventana_etiquetas(&app).as_ref().and_then(hwnd);
            let actual = sistema::raton().filter(|&p| {
                if !sistema::juego_activo() {
                    return false;
                }
                let w = sistema::ventana_en(p);
                w == sistema::ventana_activa() || Some(w) == h_etq
            }).and_then(|(rx, ry)| {
                let rel = (rx - origen.0, ry - origen.1);
                app.state::<Arc<Estado>>().botones_etiquetas.lock().unwrap()
                    .iter()
                    .find(|b| dentro(b.zona, rel))
                    .map(|b| b.hueco.clone())
            });
            let pulsado = sistema::boton_principal();
            let debe_capturar = actual.is_some() || (capturando && pulsado);
            if debe_capturar != capturando {
                fijar_captura(&app, debe_capturar);
                capturando = debe_capturar;
            }
            if let Some(ref hueco) = actual {
                if actual == antes && pulsado && !pulsado_antes {
                    let _ = app.emit("boton-etiqueta-pulsado", hueco);
                }
            }
            if actual != antes {
                let _ = app.emit("boton-etiqueta-raton", &actual);
            }
            antes = actual;
            pulsado_antes = pulsado;
        }
    });
}

fn dentro((x, y, ancho, alto): Zona, (px, py): (i32, i32)) -> bool {
    (x..x + ancho).contains(&px) && (y..y + alto).contains(&py)
}

fn ocultar_etiquetas(app: &AppHandle) {
    GENERACION_ETIQUETAS.fetch_add(1, Ordering::SeqCst);
    app.state::<Arc<Estado>>().botones_etiquetas.lock().unwrap().clear();
    app.state::<Arc<Estado>>().stash_pendientes.lock().unwrap().clear();
    if let Some(v) = ventana_etiquetas(app) {
        ignorar_raton_etiquetas(&v, true);
        let _ = v.hide();
        if let Some(h) = hwnd(&v) {
            sistema::ocultar(h);
        }
        let _ = app.emit("etiquetas-ocultas", ());
    }
}

fn hwnd(v: &WebviewWindow) -> Option<isize> {
    #[cfg(windows)]
    {
        v.hwnd().ok().map(|h| h.0 as isize)
    }
    #[cfg(not(windows))]
    {
        let _ = v;
        None
    }
}

fn clave_monitor(m: &Monitor) -> String {
    let tam = m.size();
    let pos = m.position();
    format!("{}x{}@{},{}", tam.width, tam.height, pos.x, pos.y)
}

fn ruta_posiciones(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("posicion-panel.json"))
}

fn cargar_posiciones(app: &AppHandle) -> HashMap<String, (i32, i32)> {
    let Some(ruta) = ruta_posiciones(app) else { return HashMap::new() };
    std::fs::read_to_string(ruta)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn guardar_posiciones(app: &AppHandle, mapa: &HashMap<String, (i32, i32)>) {
    let Some(ruta) = ruta_posiciones(app) else { return };
    if let Some(dir) = ruta.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    if let Ok(json) = serde_json::to_string_pretty(mapa) {
        let _ = std::fs::write(ruta, json);
    }
}

fn guardar_posiciones_si_cambiaron(app: &AppHandle) {
    let estado = app.state::<Arc<Estado>>();
    let copia = {
        let mut p = estado.panel.lock().unwrap();
        if !p.posiciones_sucias {
            return;
        }
        p.posiciones_sucias = false;
        p.posiciones.clone()
    };
    guardar_posiciones(app, &copia);
}

/// Mueve la ventana desde el propio programa evitando que `WindowEvent::Moved` lo trate como un arrastre del usuario.
fn mover_ventana(estado: &Estado, v: &WebviewWindow, x: i32, y: i32) {
    estado.panel.lock().unwrap().ultima_pos_app = Some((x, y));
    estado.moviendo_app.store(true, Ordering::SeqCst);
    let _ = v.set_position(Position::Physical(PhysicalPosition::new(x, y)));
    estado.moviendo_app.store(false, Ordering::SeqCst);
}

/// Limita una posición (x, y) para que un rectángulo (w, h) quede dentro del monitor.
fn limitar_en_monitor(x: i32, y: i32, w: i32, h: i32, mx: i32, my: i32, mw: i32, mh: i32) -> (i32, i32) {
    let max_x = (mx + mw - w).max(mx);
    let max_y = (my + mh - h).max(my);
    (x.clamp(mx, max_x), y.clamp(my, max_y))
}

/// Distancia euclídea desde un punto (px, py) al rectángulo [x0, x1] × [y0, y1] (0 si está dentro).
fn distancia_a_rect(px: f64, py: f64, x0: f64, y0: f64, x1: f64, y1: f64) -> f64 {
    let dx = if px < x0 { x0 - px } else if px > x1 { px - x1 } else { 0.0 };
    let dy = if py < y0 { y0 - py } else if py > y1 { py - y1 } else { 0.0 };
    (dx * dx + dy * dy).sqrt()
}

/// Coloca el panel en la posición manual guardada para el monitor del cursor (si existe) o, en su
/// defecto, en la mitad de pantalla contraria al item dentro de la zona libre del HUD de PoE2:
/// deja libres la franja superior (8 %) y la inferior (22 %: orbes, frascos y barra de habilidades).
fn colocar(app: &AppHandle, v: &WebviewWindow, cursor: (f64, f64)) {
    let Ok(Some(monitor)) = app.monitor_from_point(cursor.0, cursor.1) else { return };
    let (mx, my) = (monitor.position().x, monitor.position().y);
    let (mw, mh) = (monitor.size().width as i32, monitor.size().height as i32);
    let Ok(tam) = v.outer_size() else { return };
    let estado = app.state::<Arc<Estado>>();
    let (w, h) = (tam.width as i32, tam.height as i32);

    let clave = clave_monitor(&monitor);
    let manual = {
        let mut p = estado.panel.lock().unwrap();
        let pos = p.posiciones.get(&clave).copied();
        p.en_posicion_manual = pos.is_some();
        pos
    };

    let (x, y) = if let Some((dx, dy)) = manual {
        limitar_en_monitor(mx + dx, my + dy, w, h, mx, my, mw, mh)
    } else {
        let (mxf, myf) = (mx as f64, my as f64);
        let (mwf, mhf) = (mw as f64, mh as f64);
        let (wf, hf) = (w as f64, h as f64);
        let margen = mwf * 0.02;
        let x = if cursor.0 - mxf > mwf / 2.0 {
            mxf + mwf / 2.0 - wf - margen // item en el inventario: panel a la izquierda del centro
        } else {
            mxf + mwf / 2.0 + margen // item en el alijo o un vendedor: panel a la derecha del centro
        };
        let (arriba, abajo) = (myf + mhf * 0.08, myf + mhf * 0.78);
        let y = (cursor.1 - hf / 2.0).clamp(arriba, (abajo - hf).max(arriba));
        (x as i32, y as i32)
    };

    mover_ventana(estado.inner(), v, x, y);
}

/// Mitad de los huecos de equipo del inventario en la que está el cursor, si está sobre ellos. El inventario de
/// PoE2 ocupa la derecha de la ventana y escala con su alto: arriba los huecos de equipo y debajo la mochila.
fn lado_equipo(cursor: (f64, f64), (x, y, w, h): (i32, i32, i32, i32)) -> Option<&'static str> {
    let alto = h as f64;
    let desde_derecha = (x + w) as f64 - cursor.0;
    let desde_arriba = (cursor.1 - y as f64) / alto;
    if !(0.0..=alto * 0.61).contains(&desde_derecha) || !(0.10..=0.53).contains(&desde_arriba) {
        return None;
    }
    Some(if desde_derecha > alto * 0.305 { "izq" } else { "der" })
}

fn mostrar(app: &AppHandle, texto: String, origen: &'static str) {
    app.state::<Arc<Estado>>().ultimo_item.lock().unwrap().clone_from(&texto);
    let Some(cursor) = mostrar_panel(app) else { return };
    // Solo al copiar con Ctrl+C dentro del juego: desde la bandeja o un atajo el ratón puede estar en cualquier sitio.
    let puesto = (origen == "ctrl+c").then(sistema::rect_juego_activo).flatten().and_then(|r| lado_equipo(cursor, r));
    let _ = app.emit("item-copiado", ItemCopiado { texto, origen, puesto });
}

/// Abre el panel del overlay junto al cursor y devuelve dónde ha quedado el cursor.
fn mostrar_panel(app: &AppHandle) -> Option<(f64, f64)> {
    let estado = app.state::<Arc<Estado>>();
    let v = ventana(app)?;
    let cursor = app.cursor_position().map(|p| (p.x, p.y)).unwrap_or_default();
    {
        let mut p = estado.panel.lock().unwrap();
        p.visible = true;
        p.ancla = cursor;
        p.distancia_minima = f64::INFINITY;
    }
    colocar(app, &v, cursor);
    if estado.ajustes.tomar_foco.load(Ordering::Relaxed) {
        let _ = v.show();
        let _ = v.set_focus();
    } else if let Some(h) = hwnd(&v) {
        sistema::mostrar_sin_foco(h);
    } else {
        let _ = v.show();
    }
    registrar_escape(app, true);
    Some(cursor)
}

/// El atajo de cerrar (Esc por defecto) cierra el panel aunque no tenga el foco. Solo se registra mientras
/// el panel está visible, para no quitarle la tecla al juego el resto del tiempo.
fn registrar_escape(app: &AppHandle, activo: bool) {
    let Some(esc) = app.state::<Arc<Estado>>().atajos.lock().unwrap().cerrar else { return };
    let gs = app.global_shortcut();
    if activo {
        if !gs.is_registered(esc) {
            let _ = gs.register(esc);
        }
    } else if gs.is_registered(esc) {
        let _ = gs.unregister(esc);
    }
}

/// "" = sin atajo. Formato de la interfaz: modificadores + código de tecla, p. ej. "Ctrl+Alt+KeyD", "Escape".
fn leer_atajo(texto: &str) -> Result<Option<Shortcut>, String> {
    let t = texto.trim();
    if t.is_empty() {
        return Ok(None);
    }
    t.parse::<Shortcut>().map(Some).map_err(|_| tr!("Atajo no válido: {t}", "Invalid shortcut: {t}"))
}

/// Tiempo que se espera la copia del juego tras pulsar el atajo de analizar.
const ESPERA_COPIA: Duration = Duration::from_millis(1000);

/// El atajo de analizar solo existe mientras el juego es la ventana activa: fuera, la tecla es de los demás programas.
fn sincronizar_analizar(app: &AppHandle) {
    let Some(atajo) = app.state::<Arc<Estado>>().atajos.lock().unwrap().analizar else { return };
    let gs = app.global_shortcut();
    match (sistema::juego_activo(), gs.is_registered(atajo)) {
        (true, false) => {
            let _ = gs.register(atajo);
        }
        (false, true) => {
            let _ = gs.unregister(atajo);
        }
        _ => {}
    }
}

/// Como el de analizar: la tecla de captura solo es nuestra mientras el juego es la ventana activa.
fn sincronizar_captura(app: &AppHandle) {
    let Some(atajo) = app.state::<Arc<Estado>>().captura.lock().unwrap().0 else { return };
    let gs = app.global_shortcut();
    match (sistema::juego_activo(), gs.is_registered(atajo)) {
        (true, false) => {
            let _ = gs.register(atajo);
        }
        (false, true) => {
            let _ = gs.unregister(atajo);
        }
        _ => {}
    }
}

/// Atajos que funcionan con el juego delante. El de cerrar no está: solo vale con el panel a la vista.
fn atajos_en_juego(app: &AppHandle) -> Vec<Shortcut> {
    let estado = app.state::<Arc<Estado>>();
    let propios = {
        let a = estado.atajos.lock().unwrap();
        [a.principal, a.ultimo, a.analizar]
    };
    let captura = estado.captura.lock().unwrap().0;
    propios.into_iter().chain([captura]).flatten().chain(app.state::<chat::Chat>().atajos()).collect()
}

/// Una pulsación de cualquiera de los atajos, la avise Windows o el gancho de `teclas`.
fn atajo_pulsado(app: &AppHandle, shortcut: &Shortcut) {
    let (cerrar, principal, ultimo, analizar) = {
        let a = app.state::<Arc<Estado>>();
        let a = a.atajos.lock().unwrap();
        (a.cerrar, a.principal, a.ultimo, a.analizar)
    };
    let captura = app.state::<Arc<Estado>>().captura.lock().unwrap().0;
    if Some(*shortcut) == captura {
        capturar(app);
    } else if Some(*shortcut) == cerrar {
        ocultar_panel(app);
    } else if Some(*shortcut) == principal {
        mostrar_principal(app);
    } else if Some(*shortcut) == analizar {
        pedir_copia(app);
    } else if Some(*shortcut) == ultimo {
        // Una lectura del portapapeles por pulsación del usuario, como «Mostrar el último item».
        let texto = app.clipboard().read_text().unwrap_or_default();
        mostrar_o_principal(app, texto, "atajo");
    } else {
        chat::pulsado(app, shortcut);
    }
}

/// Texto leído de la última captura (zona del libro de runas), con el tamaño de la foto para situarlo.
#[derive(serde::Serialize, Clone)]
struct CapturaTexto {
    ancho: usize,
    alto: usize,
    lineas: Vec<ocr::Linea>,
}

/// Una pulsación = una captura de la ventana del juego, con el overlay oculto para que no salga en la foto.
fn capturar(app: &AppHandle) {
    let Some(rect) = sistema::rect_juego_activo() else { return };
    {
        let estado = app.state::<Arc<Estado>>();
        let mut c = estado.captura.lock().unwrap();
        // Mantener la tecla pulsada no repite la captura.
        if c.1.is_some_and(|t| t.elapsed() < Duration::from_millis(600)) {
            return;
        }
        c.1 = Some(Instant::now());
    }
    ocultar_panel(app);
    let app = app.clone();
    thread::spawn(move || {
        // Un par de fotogramas para que Windows deje de dibujar el panel.
        thread::sleep(Duration::from_millis(150));
        let con_etiquetas = stash_con_etiquetas(&app);
        match captura::guardar_con_pixeles(&app, rect) {
            Ok((ruta, rgb)) => {
                sistema::pitido();
                let _ = app.emit("captura-guardada", ruta.to_string_lossy().into_owned());
                // La misma foto sirve para leer el stash, el libro de runas de Expedición o el altar de Ritual: sin segunda captura.
                let (ancho, alto) = (rect.2 as usize, rect.3 as usize);
                let mut reconocido = false;
                // El inventario suele estar abierto a la vez que el stash: se lee aparte y no impide leer lo demás.
                if app.state::<Arc<Estado>>().lectura_inventario.load(Ordering::Relaxed) != INVENTARIO_NO {
                    if let Some(foto) = inventario::recortar(&rgb, ancho, alto).filter(|f| f.abierto()) {
                        if raton_sobre_objeto(&app, rect, &foto) {
                            let _ = app.emit("inventario-tapado", ());
                        } else {
                            leer_inventario(&app, foto);
                        }
                    }
                }
                if let Some(mut lectura) = stash::leer(&rgb, ancho, alto, true) {
                    lectura.olvidar_resaltado(raton_en(&app, rect));
                    if let Some(a) = &con_etiquetas {
                        lectura.conservar_imagenes(a);
                    }
                    *app.state::<Arc<Estado>>().stash.lock().unwrap() = Some(lectura.clone());
                    mostrar_etiquetas(&app, rect, Vec::new(), OrigenEtiquetas::Stash);
                    GENERACION_STASH.store(GENERACION_ETIQUETAS.load(Ordering::SeqCst), Ordering::SeqCst);
                    let _ = app.emit("stash-leido", lectura);
                    return;
                }
                if let Ok(lineas) = ocr::leer(&rgb, ancho, alto, ocr::zona_libro(ancho, alto)) {
                    if ocr::es_libro_de_runas(&lineas, true) {
                        // Cubre el juego con la capa de etiquetas y le pasa lo leído a la interfaz, que calcula el valor
                        // de cada línea y lo escribe junto a ella.
                        let firma = ocr::recortar(&rgb, ancho, alto, ocr::zona_libro(ancho, alto))
                            .map(|(r, _, _, w, h)| ocr::firma_libro(&r, w, h, alto))
                            .unwrap_or_default();
                        mostrar_etiquetas(&app, rect, firma, OrigenEtiquetas::Libro);
                        let _ = app.emit("runeshape-leido", CapturaTexto { ancho, alto, lineas });
                        reconocido = true;
                    }
                }
                if !reconocido {
                    let escena_rejilla = ritual::extraer_escena(&rgb, ancho, alto)
                        .or_else(|| registro::en_moment_of_zen().then(|| ritual::extraer_escena_vendedor(&rgb, ancho, alto)).flatten());
                    if let Some((escena, firma)) = escena_rejilla {
                        let resultado = app.state::<Arc<Estado>>().ritual.lock().unwrap().procesar_captura(escena, firma.clone());
                        mostrar_etiquetas(&app, rect, firma, OrigenEtiquetas::Ritual);
                        let _ = app.emit("ritual-resuelto", resultado);
                    } else if let Ok(lineas) = ocr::leer(&rgb, ancho, alto, (0.0, 0.0, 1.0, 1.0)) {
                        // Puede ser el Well of Souls: la interfaz mira si hay mods y, si los reconoce, pide la capa.
                        let _ = app.emit("pozo-leido", CapturaTexto { ancho, alto, lineas });
                    }
                }
            }
            Err(e) => {
                let _ = app.emit("captura-error", e);
            }
        }
    });
}

#[tauri::command]
fn configurar_captura(app: AppHandle, atajo: String) -> Result<(), String> {
    let nuevo = leer_atajo(&atajo)?;
    let estado = app.state::<Arc<Estado>>();
    {
        let a = estado.atajos.lock().unwrap();
        if nuevo.is_some() && [a.cerrar, a.principal, a.ultimo, a.analizar].contains(&nuevo) {
            return Err(tr!("Dos acciones no pueden usar el mismo atajo", "Two actions can't use the same shortcut"));
        }
    }
    let anterior = std::mem::replace(&mut estado.captura.lock().unwrap().0, nuevo);
    if let Some(a) = anterior {
        let gs = app.global_shortcut();
        if gs.is_registered(a) {
            let _ = gs.unregister(a);
        }
    }
    sincronizar_captura(&app);
    teclas::sincronizar(&app);
    Ok(())
}

#[tauri::command]
fn abrir_capturas(app: AppHandle) -> Result<(), String> {
    std::process::Command::new("explorer").arg(captura::carpeta(&app)?).spawn().map(|_| ()).map_err(|e| e.to_string())
}

/// Una pulsación del usuario = un Ctrl+C al juego. El panel lo abre `vigilar_portapapeles` al llegar la copia.
fn pedir_copia(app: &AppHandle) {
    if !sistema::juego_activo() {
        return;
    }
    let estado = app.state::<Arc<Estado>>();
    let mut pedida = estado.copia_pedida.lock().unwrap();
    // Mantener la tecla pulsada no repite la copia.
    if pedida.is_some_and(|t| t.elapsed() < Duration::from_millis(300)) {
        return;
    }
    *pedida = Some(Instant::now());
    sistema::enviar_copia();
}

/// Cambia los atajos globales. Si alguno no se puede registrar (lo usa otro programa), no cambia nada.
#[tauri::command]
fn configurar_atajos(app: AppHandle, cerrar: String, principal: String, ultimo: String, analizar: Option<String>) -> Result<(), String> {
    let r = cambiar_atajos(&app, &cerrar, &principal, &ultimo, analizar.as_deref().unwrap_or_default());
    sincronizar_analizar(&app);
    teclas::sincronizar(&app);
    r
}

fn cambiar_atajos(app: &AppHandle, cerrar: &str, principal: &str, ultimo: &str, analizar: &str) -> Result<(), String> {
    let nuevos = Atajos {
        cerrar: leer_atajo(cerrar)?,
        principal: leer_atajo(principal)?,
        ultimo: leer_atajo(ultimo)?,
        analizar: leer_atajo(analizar)?,
    };
    // Con la C, el Ctrl+C que enviamos al juego volvería a disparar el propio atajo.
    if nuevos.analizar.is_some_and(|a| a.key == Code::KeyC) {
        return Err(tr!("El atajo de analizar no puede usar la tecla C", "The analyze shortcut can't use the C key"));
    }
    let lista: Vec<Shortcut> = [nuevos.cerrar, nuevos.principal, nuevos.ultimo, nuevos.analizar].into_iter().flatten().collect();
    for (i, a) in lista.iter().enumerate() {
        if lista[i + 1..].contains(a) {
            return Err(tr!("Dos acciones no pueden usar el mismo atajo", "Two actions can't use the same shortcut"));
        }
        if matches!(a.key, Code::KeyC) && a.mods == tauri_plugin_global_shortcut::Modifiers::CONTROL {
            return Err(tr!("Ctrl+C es la copia del juego: no se puede usar como atajo", "Ctrl+C is the game's own copy: it can't be used as a shortcut"));
        }
    }
    let estado = app.state::<Arc<Estado>>();
    let visible = estado.panel.lock().unwrap().visible;
    let gs = app.global_shortcut();
    let mut actuales = estado.atajos.lock().unwrap();
    // Quita los atajos actuales y registra los nuevos; si falla, vuelve a los anteriores.
    let anteriores: Vec<Shortcut> = [if visible { actuales.cerrar } else { None }, actuales.principal, actuales.ultimo, actuales.analizar].into_iter().flatten().collect();
    for a in &anteriores {
        let _ = gs.unregister(*a);
    }
    let a_registrar: Vec<Shortcut> = [if visible { nuevos.cerrar } else { None }, nuevos.principal, nuevos.ultimo, nuevos.analizar].into_iter().flatten().collect();
    for (i, a) in a_registrar.iter().enumerate() {
        if let Err(e) = gs.register(*a) {
            for hecho in &a_registrar[..i] {
                let _ = gs.unregister(*hecho);
            }
            for a in &anteriores {
                let _ = gs.register(*a);
            }
            return Err(tr!("No se pudo usar {}: puede que otro programa ya lo use ({e})", "Couldn't use {}: another program may already be using it ({e})", a.into_string()));
        }
    }
    *actuales = nuevos;
    Ok(())
}

fn ocultar_panel(app: &AppHandle) {
    let estado = app.state::<Arc<Estado>>();
    usar_teclado(app.clone(), false);
    estado.panel.lock().unwrap().visible = false;
    ocultar_ficha(app);
    guardar_posiciones_si_cambiaron(app);
    registrar_escape(app, false);
    ocultar_etiquetas(app);
    if let Some(v) = ventana(app) {
        let _ = v.hide();
        if let Some(h) = hwnd(&v) {
            sistema::ocultar(h);
        }
    }
}

/// Cada cuánto se mira si hay un libro de runas abierto, con la lectura automática activada.
const INTERVALO_LIBRO: Duration = Duration::from_millis(1200);
/// Lecturas seguidas sin libro antes de quitar las etiquetas (evita parpadeos si el OCR falla una vez).
const FALLOS_PARA_QUITAR: u8 = 2;
/// Diferencia de brillo medio en la columna de runas a partir de la cual el libro es otro. En capturas reales, el mismo
/// libro difiere menos de 1 y dos libros distintos, más de 4,5.
const CAMBIO_LIBRO: f32 = 2.0;
/// Intervalo rápido de comprobación de hover sobre el altar de Ritual cuando ya está abierto.
const INTERVALO_HOVER_RITUAL: Duration = Duration::from_millis(250);
/// Con una pestaña del stash leída, cada cuánto se mira si han cambiado las cantidades o se ha cerrado.
const INTERVALO_STASH: Duration = Duration::from_millis(350);
/// Una lectura del stash solo vale si otra, pasado este tiempo, dice lo mismo (evita leer a medio abrirse).
const CONFIRMAR_STASH: Duration = Duration::from_millis(120);
/// Espera breve para confirmar que la consola del templo terminó de abrirse antes de capturarla.
const CONFIRMAR_TEMPLO: Duration = Duration::from_millis(200);
/// Cambio mínimo de brillo en la consola de Xipocado (al pulsar una carta o colocar una recompensa en una casilla verde).
const CAMBIO_XIPOCADO: f32 = 1.2;

/// Lectura automática del libro de runas, del altar de Ritual y del stash (opciones del usuario, apagadas por defecto). Solo mira
/// la pantalla mientras el juego es la ventana activa; no envía teclas ni lee la memoria del juego.
fn vigilar_libro(app: AppHandle) {
    // Etiquetas puestas: origen, firma leída y generación de la capa en ese momento.
    let mut puesto: Option<(OrigenEtiquetas, Vec<u8>, u64)> = None;
    let mut ultima_celda_hover: Option<(usize, usize)> = None;
    let mut fallos = 0u8;
    let mut cambios_ritual = 0u8;
    // true mientras la consola del templo siga abierta: se escanea una sola vez al abrirla para no interrumpir al colocar salas.
    let mut templo_abierto = false;
    // Firma del tablero/cartas en la consola de Xipocado para detectar al pulsar una carta o al colocar recompensas.
    let mut firma_xipocado: Option<Vec<u8>> = None;
    let quitar = |app: &AppHandle, puesto: &mut Option<(OrigenEtiquetas, Vec<u8>, u64)>, hover: &mut Option<(usize, usize)>| {
        if puesto.take().is_some() {
            ocultar_etiquetas(app);
            app.state::<Arc<Estado>>().ritual.lock().unwrap().limpiar_escena();
        }
        *hover = None;
    };
    let mut panel_tapaba = false;
    thread::spawn(move || loop {
        // Con el altar de Ritual abierto comprobamos el hover cada 250 ms para resolver «?» al instante.
        let espera = match &puesto {
            Some((OrigenEtiquetas::Ritual, _, _)) => INTERVALO_HOVER_RITUAL,
            Some((OrigenEtiquetas::StashAuto, _, _)) => INTERVALO_STASH,
            _ => INTERVALO_LIBRO,
        };
        thread::sleep(espera);
        let estado = app.state::<Arc<Estado>>();
        let auto_libro = estado.lectura_libro_auto.load(Ordering::Relaxed);
        let auto_ritual = estado.lectura_ritual_auto.load(Ordering::Relaxed);
        let auto_vendedor = estado.lectura_vendedor_auto.load(Ordering::Relaxed);
        let auto_stash = estado.lectura_stash_auto.load(Ordering::Relaxed);
        let auto_pozo = estado.lectura_pozo_auto.load(Ordering::Relaxed);
        let auto_templo = estado.lectura_templo_auto.load(Ordering::Relaxed);
        let rect = if auto_libro || auto_ritual || auto_vendedor || auto_stash || auto_pozo || auto_templo {
            sistema::rect_juego_activo()
        } else {
            None
        };
        let Some(rect) = rect else {
            quitar(&app, &mut puesto, &mut ultima_celda_hover);
            fallos = 0;
            // No se reinicia `templo_abierto`: si el jugador hace clic en DoryaniLab para aplicar la captura y vuelve al juego,
            // la misma consola sigue abierta y no debe volver a escanearse hasta que la cierre en PoE2.
            continue;
        };
        // Si el panel del overlay está abierto, no escaneamos encima (taparía celdas y generaría falsos positivos).
        let panel_abierto = estado.panel.lock().unwrap().visible;
        if std::mem::replace(&mut panel_tapaba, panel_abierto) != panel_abierto {
            logs::debug("rust/lectura", if panel_abierto { "Panel abierto: lectura en pausa" } else { "Panel cerrado: lectura activa" });
        }
        if panel_abierto {
            continue;
        }
        let visibles = GENERACION_ETIQUETAS.load(Ordering::SeqCst);
        // Con las etiquetas del Well of Souls a la vista no hay nada más que leer: se quitan solas si algo cambia.
        if visibles != 0 && estado.generacion_pozo.load(Ordering::SeqCst) == visibles {
            puesto = None;
            continue;
        }

        // 0. Stash: es lo más barato de reconocer y no puede coincidir con el libro ni con el altar.
        if auto_stash {
            let abierta = matches!(&puesto, Some((OrigenEtiquetas::StashAuto, _, _)));
            let puesta = matches!(&puesto, Some((OrigenEtiquetas::StashAuto, _, g)) if *g == visibles);
            let anterior = estado.stash.lock().unwrap().clone().filter(|_| puesta);
            let leer = || match &anterior {
                Some(a) => releer_stash(&app, rect, a),
                None => mirar_stash(rect, abierta),
            };
            let lectura = leer().or_else(|| {
                if !abierta {
                    return None;
                }
                thread::sleep(CONFIRMAR_STASH);
                leer()
            });
            if let Some(lectura) = lectura {
                fallos = 0;
                if anterior.as_ref().is_some_and(|a| lectura.equivale(a) && !lectura.descubre(a)) {
                    continue;
                }
                thread::sleep(CONFIRMAR_STASH);
                let con_etiquetas = stash_con_etiquetas(&app);
                let Some(mut lectura) = leer().filter(|l| l.equivale(&lectura)) else { continue };
                lectura.olvidar_resaltado(raton_en(&app, rect));
                if let Some(a) = &con_etiquetas {
                    lectura.conservar_imagenes(a);
                }
                if let Some(a) = &anterior {
                    lectura.completar(a);
                }
                // Antes de mostrar la capa: quien la vigila compara la pantalla con esta lectura.
                *estado.stash.lock().unwrap() = Some(lectura.clone());
                if !puesta {
                    quitar(&app, &mut puesto, &mut ultima_celda_hover);
                    mostrar_etiquetas(&app, rect, Vec::new(), OrigenEtiquetas::StashAuto);
                    puesto = Some((OrigenEtiquetas::StashAuto, Vec::new(), GENERACION_ETIQUETAS.load(Ordering::SeqCst)));
                    GENERACION_STASH.store(GENERACION_ETIQUETAS.load(Ordering::SeqCst), Ordering::SeqCst);
                }
                let _ = app.emit("stash-leido", lectura);
                continue;
            }
        }
        if matches!(&puesto, Some((OrigenEtiquetas::StashAuto, _, _))) {
            quitar(&app, &mut puesto, &mut ultima_celda_hover);
            continue;
        }

        // 1. Si Ritual o el vendedor de Moment of Zen ya están abiertos, comprobar primero el hover sobre celdas «?»
        //    (incluso si el tooltip tapa momentáneamente la cabecera) y después si la rejilla sigue abierta.
        if (auto_ritual || auto_vendedor) && matches!(&puesto, Some((OrigenEtiquetas::Ritual, _, _))) {
            let mut cursor_en_cuadricula = false;
            let cuad = estado.ritual.lock().unwrap().ultima_cuadricula();
            if let Some((q, _)) = cuad {
                if let Ok(pos) = app.cursor_position() {
                    let rx = pos.x as f32 - rect.0 as f32;
                    let ry = pos.y as f32 - rect.1 as f32;
                    let col = ((rx - q.x0) / q.celda).floor() as isize;
                    let fila = ((ry - q.y0) / q.celda).floor() as isize;
                    if col >= 0 && fila >= 0 && (col as usize) < ritual::COLUMNAS && (fila as usize) < q.filas {
                        cursor_en_cuadricula = true;
                        let (c, f_idx) = (col as usize, fila as usize);
                        let necesita = estado.ritual.lock().unwrap().celda_necesita_hover(c, f_idx);
                        if necesita && ultima_celda_hover != Some((c, f_idx)) {
                            if let Some(lineas) = leer_tooltip_en(rect, pos.x as i32, pos.y as i32) {
                                let cambio = estado.ritual.lock().unwrap().resolver_y_aprender(c, f_idx, &lineas);
                                if let Some((resultado, protos)) = cambio {
                                    ultima_celda_hover = Some((c, f_idx));
                                    if let Some(p) = protos {
                                        ritual::guardar_prototipos_disco(&app, &p);
                                    }
                                    let _ = app.emit("ritual-resuelto", resultado);
                                }
                            }
                        }
                    } else {
                        ultima_celda_hover = None;
                    }
                }
            }

            let firma_actual = cuad.and_then(|(q, _)| mirar_firma_rejilla_ritual(rect, q));
            if let Some(actual) = firma_actual {
                if matches!(&puesto, Some((OrigenEtiquetas::Ritual, f, g)) if *g == visibles && !ritual::cambio_rejilla_ritual(f, &actual)) {
                    fallos = 0;
                    cambios_ritual = 0;
                    continue;
                }
            }
            // Si el cursor está sobre la cuadrícula (un tooltip puede tapar celdas) o es un único
            // fotograma distinto, no ocultamos ni reescaneamos todavía.
            cambios_ritual = cambios_ritual.saturating_add(1);
            if (cursor_en_cuadricula || cambios_ritual < 2)
                && matches!(&puesto, Some((OrigenEtiquetas::Ritual, _, g)) if *g == visibles)
            {
                continue;
            }
        }

        // 2. Libro de Expedición (si su lectura automática está activa).
        if auto_libro {
            if let Some(l) = leer_libro(rect) {
                if ocr::es_libro_de_runas(&l.lineas, false) {
                    fallos = 0;
                    let l = match &puesto {
                        Some((OrigenEtiquetas::Libro, firma, generacion))
                            if *generacion == visibles && ocr::diferencia(firma, &l.firma) < CAMBIO_LIBRO =>
                        {
                            continue;
                        }
                        Some(_) => {
                            quitar(&app, &mut puesto, &mut ultima_celda_hover);
                            thread::sleep(Duration::from_millis(150));
                            match leer_libro(rect) {
                                Some(l) if ocr::es_libro_de_runas(&l.lineas, false) => l,
                                _ => continue,
                            }
                        }
                        None => l,
                    };
                    logs::debug("rust/libro", &format!("Libro de runas detectado ({} líneas leídas)", l.lineas.len()));
                    mostrar_etiquetas(&app, rect, l.firma.clone(), OrigenEtiquetas::Libro);
                    puesto = Some((OrigenEtiquetas::Libro, l.firma, GENERACION_ETIQUETAS.load(Ordering::SeqCst)));
                    let _ = app.emit("runeshape-leido", CapturaTexto { ancho: rect.2 as usize, alto: rect.3 as usize, lineas: l.lineas });
                    continue;
                }
            }
        }

        // 3. Nuevo altar de Ritual (o cambio de Tribute/reroll) y vendedor de Moment of Zen (Nameless Seer).
        let buscar_vendedor = auto_vendedor && registro::en_moment_of_zen();
        if auto_ritual || buscar_vendedor {
            if let Some((rgb_cab, w_cab, h_cab)) = mirar_cabecera_ritual(rect) {
                let es_ritual = auto_ritual
                    && ocr::leer_recorte(&rgb_cab, w_cab, h_cab)
                        .ok()
                        .is_some_and(|lineas_cab| ritual::es_ventana_ritual(&lineas_cab).is_some());
                // «BUY OR SELL» va en texto oscuro sobre banda dorada: necesita estirado de contraste claro.
                let es_vendedor = !es_ritual
                    && buscar_vendedor
                    && ocr::leer_recorte_claro(&rgb_cab, w_cab, h_cab)
                        .ok()
                        .is_some_and(|lineas_cab| ritual::es_ventana_vendedor(&lineas_cab).is_some());
                if es_ritual || es_vendedor {
                    fallos = 0;
                    if puesto.is_some() {
                        quitar(&app, &mut puesto, &mut ultima_celda_hover);
                        thread::sleep(Duration::from_millis(150));
                    }
                    let (ancho, alto) = (rect.2.max(0) as usize, rect.3.max(0) as usize);
                    if let Some(rgb) = sistema::capturar(rect.0, rect.1, rect.2, rect.3) {
                        let escena_rejilla = if es_ritual {
                            ritual::extraer_escena(&rgb, ancho, alto)
                        } else {
                            ritual::extraer_escena_vendedor(&rgb, ancho, alto)
                        };
                        if let Some((escena, firma)) = escena_rejilla {
                            let resultado = estado.ritual.lock().unwrap().procesar_captura(escena, firma.clone());
                            ultima_celda_hover = None;
                            cambios_ritual = 0;
                            mostrar_etiquetas(&app, rect, firma.clone(), OrigenEtiquetas::Ritual);
                            puesto = Some((OrigenEtiquetas::Ritual, firma, GENERACION_ETIQUETAS.load(Ordering::SeqCst)));
                            let _ = app.emit("ritual-resuelto", resultado);
                            continue;
                        }
                    }
                }
            }
        }

        // 4. Well of Souls: sus etiquetas las pone y las vigila `mostrar_etiquetas_pozo`, cuando la interfaz reconoce los mods.
        if auto_pozo && (puesto.is_none() || fallos >= FALLOS_PARA_QUITAR) {
            if let Some(lineas) = leer_pozo(rect) {
                puesto = None;
                let _ = app.emit("pozo-leido", CapturaTexto { ancho: rect.2 as usize, alto: rect.3 as usize, lineas });
                continue;
            }
        }

        // 5. Consola del templo («TEMPLE CONSOLE»): se escanea una sola vez al abrirla y no se repite hasta cerrarla en PoE2,
        //    salvo mientras estamos en la consola de Xipocado (al pulsar una carta o ir rellenando las casillas verdes).
        if auto_templo && puesto.is_none() {
            if es_consola_templo_abierta(rect) {
                if !templo_abierto {
                    thread::sleep(CONFIRMAR_TEMPLO);
                    if es_consola_templo_abierta(rect) {
                        let (ancho, alto) = (rect.2.max(0) as usize, rect.3.max(0) as usize);
                        if let Some(rgb) = sistema::capturar(rect.0, rect.1, rect.2, rect.3) {
                            if let Ok(b64) = captura::codificar_png_base64(&rgb, ancho as u32, alto as u32) {
                                logs::debug("rust/templo", &format!("Consola del templo detectada ({ancho}x{alto})"));
                                templo_abierto = true;
                                firma_xipocado = Some(ocr::firma_xipocado(&rgb, ancho, alto));
                                let _ = app.emit("templo-captura-auto", b64);
                            }
                        }
                    }
                } else if estado.esperar_resaltado_templo.load(Ordering::Relaxed) {
                    let (ancho, alto) = (rect.2.max(0) as usize, rect.3.max(0) as usize);
                    if let Some(rgb) = sistema::capturar(rect.0, rect.1, rect.2, rect.3) {
                        let firma = ocr::firma_xipocado(&rgb, ancho, alto);
                        let cambio = firma_xipocado.as_ref().is_none_or(|f| ocr::diferencia(f, &firma) >= CAMBIO_XIPOCADO);
                        if cambio {
                            thread::sleep(CONFIRMAR_TEMPLO);
                            if let Some(rgb2) = sistema::capturar(rect.0, rect.1, rect.2, rect.3) {
                                let firma2 = ocr::firma_xipocado(&rgb2, ancho, alto);
                                if ocr::diferencia(&firma, &firma2) < CAMBIO_XIPOCADO {
                                    if let Ok(b64) = captura::codificar_png_base64(&rgb2, ancho as u32, alto as u32) {
                                        logs::debug("rust/templo", "Cambio en consola de Xipocado: leyendo casillas y recompensas");
                                        firma_xipocado = Some(firma2);
                                        let _ = app.emit("templo-captura-auto", b64);
                                    }
                                }
                            }
                        }
                    }
                }
                continue;
            }
            if templo_abierto {
                // Confirma tras 200 ms que realmente se cerró (evita rearmar por un fallo puntual de OCR sin tardar 2,4 s).
                thread::sleep(CONFIRMAR_TEMPLO);
                if !es_consola_templo_abierta(rect) {
                    logs::debug("rust/templo", "Consola del templo cerrada");
                    templo_abierto = false;
                    firma_xipocado = None;
                    estado.esperar_resaltado_templo.store(false, Ordering::Relaxed);
                }
            }
        } else if !auto_templo {
            templo_abierto = false;
            firma_xipocado = None;
            estado.esperar_resaltado_templo.store(false, Ordering::Relaxed);
        }

        fallos = fallos.saturating_add(1);
        if fallos >= FALLOS_PARA_QUITAR {
            quitar(&app, &mut puesto, &mut ultima_celda_hover);
        }
    });
}

/// Lee con OCR el tooltip que PoE2 muestra alrededor del cursor `(mx, my)` dentro del juego.
fn leer_tooltip_en(rect: (i32, i32, i32, i32), mx: i32, my: i32) -> Option<Vec<String>> {
    let alto = rect.3.max(1) as f32;
    let x0 = (mx - (0.34 * alto) as i32).max(rect.0);
    // Los tooltips altos en la última fila (p. ej. fila 11 del vendedor) abren enteros hacia arriba.
    let y0 = (my - (0.58 * alto) as i32).max(rect.1);
    let x1 = (mx + (0.42 * alto) as i32).min(rect.0 + rect.2);
    let y1 = (my + (0.36 * alto) as i32).min(rect.1 + rect.3);
    let (w, h) = (x1 - x0, y1 - y0);
    if w < 64 || h < 32 {
        return None;
    }
    let rgb = sistema::capturar(x0, y0, w, h)?;
    let lineas = ocr::leer_tooltip(&rgb, w as usize, h as usize).ok()?;
    let textos: Vec<String> = lineas.into_iter().map(|l| l.texto).filter(|t| !t.trim().is_empty()).collect();
    if textos.is_empty() { None } else { Some(textos) }
}

/// Carga el catálogo de firmas de Ritual en el motor nativo de Rust (una sola vez por sesión/liga)
/// y, si había una captura esperando al índice, la procesa de inmediato.
#[tauri::command]
fn ritual_cargar_indice(app: AppHandle, entradas: Vec<ritual::EntradaIndice>) -> Result<Option<ritual::ResultadoRitual>, String> {
    let protos = ritual::leer_prototipos_disco(&app);
    let estado = app.state::<Arc<Estado>>();
    let mut motor = estado.ritual.lock().unwrap();
    motor.cargar_indice(entradas, protos);
    Ok(motor.reprocesar_ultima())
}

/// Enseña al motor de Ritual el nombre exacto de la celda bajo el cursor (p. ej. al pulsar Ctrl+C sobre un ítem).
/// Solo si ese altar sigue en pantalla: en el mismo sitio sale luego el stash.
#[tauri::command]
async fn ritual_aprender(app: AppHandle, nombre: String) -> Result<(), String> {
    // Captura la pantalla: fuera del hilo de la interfaz.
    tauri::async_runtime::spawn_blocking(move || aprender_de_ritual(&app, nombre)).await.map_err(|e| e.to_string())
}

fn aprender_de_ritual(app: &AppHandle, nombre: String) {
    let Some(rect) = sistema::rect_juego_activo() else { return };
    let Ok(pos) = app.cursor_position() else { return };
    let estado = app.state::<Arc<Estado>>();
    let Some((q, _)) = estado.ritual.lock().unwrap().ultima_cuadricula() else { return };
    let col = ((pos.x as f32 - rect.0 as f32 - q.x0) / q.celda).floor() as isize;
    let fila = ((pos.y as f32 - rect.1 as f32 - q.y0) / q.celda).floor() as isize;
    if col < 0 || fila < 0 || col as usize >= ritual::COLUMNAS || fila as usize >= q.filas {
        return;
    }
    // La cabecera no basta: tras un reroll sin volver a leer, en cada celda hay ya otro objeto.
    let Some(ahora) = mirar_firma_rejilla_ritual(rect, q) else { return };
    if !estado.ritual.lock().unwrap().sigue_el_altar(&ahora) {
        return;
    }
    let aprendido = estado.ritual.lock().unwrap().resolver_y_aprender(col as usize, fila as usize, &[nombre]);
    if let Some((resultado, protos)) = aprendido {
        if let Some(p) = protos {
            ritual::guardar_prototipos_disco(app, &p);
        }
        let _ = app.emit("ritual-resuelto", resultado);
    }
}

/// Lee la pestaña del stash abierta mirando solo la parte de la pantalla que ocupa el panel.
fn mirar_stash(rect: (i32, i32, i32, i32), parcial: bool) -> Option<stash::LecturaStash> {
    let (ancho, alto) = (rect.2.max(0) as usize, rect.3.max(0) as usize);
    let w = stash::ancho_panel(ancho, alto);
    let rgb = sistema::capturar(rect.0, rect.1, w as i32, rect.3)?;
    let mut lectura = stash::leer(&rgb, w, alto, parcial)?;
    lectura.ancho = ancho;
    Some(lectura)
}

/// Lectura cuyos precios están a la vista, y que por tanto salen en cualquier captura que se haga ahora.
fn stash_con_etiquetas(app: &AppHandle) -> Option<stash::LecturaStash> {
    let g = GENERACION_STASH.load(Ordering::SeqCst);
    let a_la_vista = g != 0 && g == GENERACION_ETIQUETAS.load(Ordering::SeqCst);
    app.state::<Arc<Estado>>().stash.lock().unwrap().clone().filter(|_| a_la_vista)
}

static RATON_FUERA_DEL_STASH: AtomicBool = AtomicBool::new(false);

/// Si sigue abierta la pestaña del stash que se leyó, los huecos que tapa un tooltip. Comprobación rápida, sin volver a leerla.
fn sigue_el_stash(app: &AppHandle, rect: (i32, i32, i32, i32)) -> Option<Vec<String>> {
    let w = stash::ancho_panel(rect.2.max(0) as usize, rect.3.max(0) as usize);
    let pixeles = sistema::capturar_bgra(rect.0, rect.1, w as i32, rect.3)?;
    let estado = app.state::<Arc<Estado>>();
    let etiquetas = cajas_pintadas(&estado);
    let mut stash = estado.stash.lock().unwrap();
    let l = stash.as_mut().filter(|l| l.sigue_en_pantalla(&pixeles, w, 4))?;
    // Entre el stash y el inventario, o en los bordes del stash, no hay objetos que abran un tooltip. Al salir de uno, el
    // tooltip aún puede verse un instante: se espera a la siguiente comprobación.
    let raton = raton_en(app, rect);
    let sin_objetos = raton.is_some_and(|p| p.0 < rect.2 - w as i32 && l.fuera_de_los_huecos(p));
    if RATON_FUERA_DEL_STASH.swap(sin_objetos, Ordering::SeqCst) && sin_objetos {
        l.renovar_marcos(&pixeles, w, 4, &etiquetas);
        return Some(Vec::new());
    }
    Some(l.tapados(&pixeles, w, 4, &etiquetas, raton))
}

/// Posición del ratón en píxeles de la ventana del juego.
fn raton_en(app: &AppHandle, rect: (i32, i32, i32, i32)) -> Option<(i32, i32)> {
    app.cursor_position().ok().map(|p| (p.x as i32 - rect.0, p.y as i32 - rect.1))
}

/// Lee el stash sin fiarse de los huecos que ahora tapan un tooltip o el ratón y que en `anterior` se veían.
fn releer_stash(app: &AppHandle, rect: (i32, i32, i32, i32), anterior: &stash::LecturaStash) -> Option<stash::LecturaStash> {
    let raton = raton_en(app, rect);
    let mut l = mirar_stash(rect, true)?;
    let etiquetas = cajas_pintadas(&app.state::<Arc<Estado>>());
    l.descartar_tapadas(anterior, &etiquetas, raton);
    Some(l)
}

/// La capa de etiquetas dice dónde ha pintado los precios, para no confundirlos con un tooltip, dónde está el ojo y qué balanzas son clicables.
#[tauri::command]
fn etiquetas_pintadas(app: AppHandle, pintadas: Vec<tapado::Pintada>, ojo: Option<Zona>, botones: Option<Vec<BotonEtiqueta>>) {
    *app.state::<Arc<Estado>>().ojo_etiquetas.lock().unwrap() = ojo;
    *app.state::<Arc<Estado>>().etiquetas_pintadas.lock().unwrap() = pintadas;
    *app.state::<Arc<Estado>>().botones_etiquetas.lock().unwrap() = botones.unwrap_or_default();
}

fn cajas_pintadas(estado: &Estado) -> Vec<Zona> {
    estado.etiquetas_pintadas.lock().unwrap().iter().map(|p| p.etiqueta).collect()
}

fn mirar_zona(rect: (i32, i32, i32, i32), zona: Zona) -> Option<tapado::Imagen> {
    let pixeles = sistema::capturar_bgra(rect.0 + zona.0, rect.1 + zona.1, zona.2, zona.3)?;
    Some(tapado::Imagen { zona, canales: 4, pixeles })
}

/// Precios del libro, del altar o del pozo que tapa un tooltip. `limpia`: la ventana sin precios ni tooltips.
fn mirar_tapados(app: &AppHandle, rect: (i32, i32, i32, i32), lectura: tapado::Lectura, limpia: &mut tapado::Imagen, lejos_antes: &mut bool) -> Option<Vec<String>> {
    let estado = app.state::<Arc<Estado>>();
    let pintadas = estado.etiquetas_pintadas.lock().unwrap().clone();
    let ahora = mirar_zona(rect, tapado::zona_vigilada(lectura, rect.2, rect.3, &pintadas)?)?;
    let raton = raton_en(app, rect);
    let rejilla = (lectura == tapado::Lectura::Ritual)
        .then(|| estado.ritual.lock().unwrap().ultima_cuadricula())
        .flatten()
        .map(|(q, _)| (q.x0 as i32, q.y0 as i32, (ritual::COLUMNAS as f32 * q.celda) as i32, (q.filas as f32 * q.celda) as i32));
    let lejos = raton.is_some_and(|r| tapado::lejos(lectura, (rect.2, rect.3), &pintadas, rejilla, r));
    // Al salir de un objeto su tooltip aún puede verse un instante: se espera a la siguiente vuelta.
    if std::mem::replace(lejos_antes, lejos) && lejos {
        limpia.renovar(&ahora, &pintadas);
        return Some(Vec::new());
    }
    Some(tapado::tapados(lectura, rect.3, &pintadas, limpia, &ahora, raton))
}

fn mirar_cabecera_ritual(rect: (i32, i32, i32, i32)) -> Option<(Vec<u8>, usize, usize)> {
    let (ancho, alto) = (rect.2.max(0) as usize, rect.3.max(0) as usize);
    let (x0, y0, x1, y1) = ritual::zona_cabecera(ancho, alto);
    let px = |f: f32, total: usize| ((f * total as f32) as usize).min(total) as i32;
    let (x, y) = (px(x0, ancho), px(y0, alto));
    let (w, h) = (px(x1, ancho) - x, px(y1, alto) - y);
    if w <= 0 || h <= 0 {
        return None;
    }
    let rgb = sistema::capturar(rect.0 + x, rect.1 + y, w, h)?;
    Some((rgb, w as usize, h as usize))
}

fn mirar_firma_rejilla_ritual(rect: (i32, i32, i32, i32), q: ritual::Cuadricula) -> Option<Vec<u8>> {
    let x = q.x0.floor().max(0.0) as i32;
    let y = q.y0.floor().max(0.0) as i32;
    let w = ((ritual::COLUMNAS as f32 * q.celda).ceil() as i32).min(rect.2 - x);
    let h = ((q.filas as f32 * q.celda).ceil() as i32).min(rect.3 - y);
    if w <= 0 || h <= 0 {
        return None;
    }
    let rgb = sistema::capturar(rect.0 + x, rect.1 + y, w, h)?;
    let q_local = ritual::Cuadricula {
        x0: q.x0 - x as f32,
        y0: q.y0 - y as f32,
        celda: q.celda,
        filas: q.filas,
    };
    Some(ritual::firma_rejilla_ritual(&rgb, w as usize, h as usize, q_local))
}

struct LecturaLibro {
    firma: Vec<u8>,
    /// Con las cajas ya situadas en la ventana del juego.
    lineas: Vec<ocr::Linea>,
}

/// Zona del libro en píxeles, relativa a la ventana del juego: (x, y, ancho, alto).
fn zona_en_pixeles(rect: (i32, i32, i32, i32)) -> (i32, i32, i32, i32) {
    // Las mismas cuentas que `ocr::recortar`, para que las firmas de F8 y las de aquí sean comparables.
    let (ancho, alto) = (rect.2.max(0) as usize, rect.3.max(0) as usize);
    let (x0, y0, x1, y1) = ocr::zona_libro(ancho, alto);
    let px = |f: f32, total: usize| ((f * total as f32) as usize).min(total) as i32;
    let (x, y) = (px(x0, ancho), px(y0, alto));
    (x, y, px(x1, ancho) - x, px(y1, alto) - y)
}

/// Píxeles de la zona del libro, sin guardarlos en ningún sitio.
fn mirar_libro(rect: (i32, i32, i32, i32)) -> Option<Vec<u8>> {
    let (x, y, w, h) = zona_en_pixeles(rect);
    sistema::capturar(rect.0 + x, rect.1 + y, w, h)
}

fn firma_de(rgb: &[u8], rect: (i32, i32, i32, i32)) -> Vec<u8> {
    let (_, _, w, h) = zona_en_pixeles(rect);
    ocr::firma_libro(rgb, w as usize, h as usize, rect.3 as usize)
}

/// Lee el texto de la zona del libro dentro del rectángulo del juego.
fn leer_libro(rect: (i32, i32, i32, i32)) -> Option<LecturaLibro> {
    let (x, y, w, h) = zona_en_pixeles(rect);
    let rgb = mirar_libro(rect)?;
    let mut lineas = ocr::leer_recorte(&rgb, w as usize, h as usize).ok()?;
    for l in &mut lineas {
        l.x += x;
        l.y += y;
    }
    Some(LecturaLibro { firma: firma_de(&rgb, rect), lineas })
}

/// Activa o desactiva la lectura automática del libro de runas.
#[tauri::command]
fn configurar_lectura_libro(app: AppHandle, automatica: bool) {
    app.state::<Arc<Estado>>().lectura_libro_auto.store(automatica, Ordering::Relaxed);
    refrescar_bandeja(&app);
}

/// Activa o desactiva la lectura automática del altar de Ritual («FAVOURS»).
#[tauri::command]
fn configurar_lectura_ritual(app: AppHandle, automatica: bool) {
    app.state::<Arc<Estado>>().lectura_ritual_auto.store(automatica, Ordering::Relaxed);
    refrescar_bandeja(&app);
}

/// Activa o desactiva la lectura automática del vendedor de Moment of Zen (Nameless Seer).
#[tauri::command]
fn configurar_lectura_vendedor(app: AppHandle, automatica: bool) {
    app.state::<Arc<Estado>>().lectura_vendedor_auto.store(automatica, Ordering::Relaxed);
    refrescar_bandeja(&app);
}

/// Activa o desactiva la lectura automática del Well of Souls.
#[tauri::command]
fn configurar_lectura_pozo(app: AppHandle, automatica: bool) {
    app.state::<Arc<Estado>>().lectura_pozo_auto.store(automatica, Ordering::Relaxed);
    refrescar_bandeja(&app);
}

/// Activa o desactiva la lectura automática de la consola del templo.
#[tauri::command]
fn configurar_lectura_templo(app: AppHandle, automatica: bool) {
    app.state::<Arc<Estado>>().lectura_templo_auto.store(automatica, Ordering::Relaxed);
    refrescar_bandeja(&app);
}

/// Activa la vigilancia de cambios en la consola de Xipocado (pulsar carta o rellenar casillas verdes).
#[tauri::command]
fn esperar_resaltado_templo(app: AppHandle, activar: bool) {
    app.state::<Arc<Estado>>().esperar_resaltado_templo.store(activar, Ordering::Relaxed);
}

/// Comprueba con un recorte pequeño de la cabecera superior si está abierta la consola del templo («TEMPLE CONSOLE»).
fn es_consola_templo_abierta(rect: (i32, i32, i32, i32)) -> bool {
    let (ancho, alto) = (rect.2.max(0) as usize, rect.3.max(0) as usize);
    if ancho < 320 || alto < 200 {
        return false;
    }
    let z = ocr::zona_cabecera_templo(ancho, alto);
    let x = (z.0 * ancho as f32) as i32;
    let y = (z.1 * alto as f32) as i32;
    let w = ((z.2 - z.0) * ancho as f32) as i32;
    let h = ((z.3 - z.1) * alto as f32) as i32;
    if w < 32 || h < 12 {
        return false;
    }
    let Some(rgb) = sistema::capturar(rect.0 + x, rect.1 + y, w, h) else { return false };
    ocr::leer_recorte_claro(&rgb, w as usize, h as usize).ok().is_some_and(|l| ocr::es_cabecera_templo(&l))
}

/// Título del Well of Souls y zona con sus opciones y la descripción del item (x, y, ancho, alto dentro de la ventana). El
/// panel sale centrado en lo que deja libre el inventario y escala con el alto; medido en una captura de Vitor.
fn zonas_pozo(ancho: i32, alto: i32) -> [Zona; 2] {
    let a = alto as f32;
    let centro = (ancho as f32 - 0.615 * a) / 2.0;
    [(-0.18, 0.15, 0.18, 0.34), (-0.35, 0.04, 0.56, 0.79)].map(|(x0, y0, x1, y1)| {
        let x = ((centro + x0 * a) as i32).max(0);
        let y = (y0 * a) as i32;
        (x, y, ((centro + x1 * a) as i32).min(ancho) - x, (y1 * a) as i32 - y)
    })
}

/// Lee una zona de la ventana del juego; las cajas quedan en coordenadas de la ventana.
fn leer_zona(rect: (i32, i32, i32, i32), (x, y, w, h): Zona) -> Option<Vec<ocr::Linea>> {
    if w <= 0 || h <= 0 {
        return None;
    }
    let rgb = sistema::capturar(rect.0 + x, rect.1 + y, w, h)?;
    let mut lineas = ocr::leer_recorte(&rgb, w as usize, h as usize).ok()?;
    for l in &mut lineas {
        l.x += x;
        l.y += y;
    }
    Some(lineas)
}

/// Las líneas del Well of Souls si está abierto: primero se mira solo el título, que es una zona pequeña.
fn leer_pozo(rect: (i32, i32, i32, i32)) -> Option<Vec<ocr::Linea>> {
    let [titulo, opciones] = zonas_pozo(rect.2, rect.3);
    if !leer_zona(rect, titulo)?.iter().any(|l| ritual::es_titulo_pozo(&l.texto)) {
        return None;
    }
    leer_zona(rect, opciones)
}

/// Activa o desactiva la lectura automática de las pestañas del stash.
#[tauri::command]
fn configurar_lectura_stash(app: AppHandle, automatica: bool) {
    app.state::<Arc<Estado>>().lectura_stash_auto.store(automatica, Ordering::Relaxed);
    refrescar_bandeja(&app);
}

/// Cada cuánto se mira si el inventario está abierto y si ha cambiado.
const INTERVALO_INVENTARIO: Duration = Duration::from_millis(350);
/// Una lectura solo vale si, pasado este tiempo, se ve lo mismo (evita leer a medio abrirse o a medio mover un objeto).
const CONFIRMAR_INVENTARIO: Duration = Duration::from_millis(150);

fn mirar_inventario(rect: (i32, i32, i32, i32)) -> Option<inventario::Foto> {
    let (x, y, w, h) = inventario::zona(rect.2, rect.3)?;
    let rgb = sistema::capturar(rect.0 + x, rect.1 + y, w, h)?;
    Some(inventario::Foto { rgb, ancho: w as usize, alto: h as usize, alto_ventana: rect.3 as usize }).filter(|f| f.abierto())
}

/// La descripción del objeto que está bajo el ratón tapa otras casillas.
fn raton_sobre_objeto(app: &AppHandle, rect: (i32, i32, i32, i32), foto: &inventario::Foto) -> bool {
    let Some((x, y, _, _)) = inventario::zona(rect.2, rect.3) else { return false };
    app.cursor_position().is_ok_and(|p| foto.hay_objeto_en(p.x as i32 - rect.0 - x, p.y as i32 - rect.1 - y))
}

/// Lee la foto y manda el resultado a la interfaz. Dentro de un mapa no hace nada: el loot se mide entre mapas.
fn leer_inventario(app: &AppHandle, foto: inventario::Foto) {
    let Some(zona) = registro::area_actual().filter(|z| registro::es_refugio(&z.area)) else { return };
    let estado = app.state::<Arc<Estado>>();
    let reconocedor = {
        let mut inv = estado.inventario.lock().unwrap();
        if !inv.reconocedor.listo() {
            inv.pendiente = Some((zona, foto));
            drop(inv);
            let _ = app.emit("inventario-sin-indice", ());
            return;
        }
        inv.reconocedor.clone()
    };
    if let Some(lectura) = reconocedor.leer(&foto) {
        let _ = app.emit("inventario-leido", InventarioLeido { zona, lectura });
    }
}

/// Lectura automática del inventario (opción del usuario, apagada por defecto): cuando él lo abre y cada vez que cambia lo que
/// hay dentro. Solo mira esa parte de la pantalla con el juego activo; no envía teclas ni lee la memoria del juego.
fn vigilar_inventario(app: AppHandle) {
    thread::spawn(move || {
        // Lo último leído desde que se abrió.
        let mut leido: Option<Vec<u8>> = None;
        loop {
            thread::sleep(INTERVALO_INVENTARIO);
            let estado = app.state::<Arc<Estado>>();
            if estado.lectura_inventario.load(Ordering::Relaxed) != INVENTARIO_AUTO {
                leido = None;
                continue;
            }
            // Con el panel del overlay abierto podría quedar tapado.
            if estado.panel.lock().unwrap().visible {
                continue;
            }
            let Some(rect) = sistema::rect_juego_activo() else { continue };
            let Some(foto) = mirar_inventario(rect) else {
                leido = None;
                continue;
            };
            let firma = foto.firma();
            if leido.as_ref().is_some_and(|l| !inventario::ha_cambiado(l, &firma)) || raton_sobre_objeto(&app, rect, &foto) {
                continue;
            }
            thread::sleep(CONFIRMAR_INVENTARIO);
            let Some(foto) = mirar_inventario(rect).filter(|f| !inventario::ha_cambiado(&f.firma(), &firma)) else { continue };
            if raton_sobre_objeto(&app, rect, &foto) {
                continue;
            }
            leido = Some(firma);
            leer_inventario(&app, foto);
        }
    });
}

/// `modo`: «no», «tecla» (solo con el atajo de captura) o «auto».
#[tauri::command]
fn configurar_lectura_inventario(app: AppHandle, modo: String) {
    let modo = match modo.as_str() {
        "auto" => INVENTARIO_AUTO,
        "tecla" => INVENTARIO_TECLA,
        _ => INVENTARIO_NO,
    };
    app.state::<Arc<Estado>>().lectura_inventario.store(modo, Ordering::Relaxed);
}

/// Carga los iconos con los que se reconoce el inventario y lee la foto que los estuviera esperando.
#[tauri::command(async)]
fn inventario_cargar_indice(app: AppHandle, entradas: Vec<ritual::EntradaIndice>) {
    let reconocedor = Arc::new(inventario::Reconocedor::nuevo(entradas));
    let estado = app.state::<Arc<Estado>>();
    let pendiente = {
        let mut inv = estado.inventario.lock().unwrap();
        inv.reconocedor = reconocedor.clone();
        inv.pendiente.take()
    };
    if let Some((zona, foto)) = pendiente {
        if let Some(lectura) = reconocedor.leer(&foto) {
            let _ = app.emit("inventario-leido", InventarioLeido { zona, lectura });
        }
    }
}

/// Objetos que puede haber en cada hueco del stash sin objeto fijo, por su imagen. Usa los iconos del inventario.
#[tauri::command(async)]
fn stash_identificar(app: AppHandle, imagenes: Vec<String>) -> Vec<Vec<String>> {
    let reconocedor = app.state::<Arc<Estado>>().inventario.lock().unwrap().reconocedor.clone();
    let identificar = |i: &String| ritual::decodificar_base64(i).map(|rgb| reconocedor.identificar(&rgb, stash::LADO_IMAGEN));
    imagenes.iter().map(|i| identificar(i).unwrap_or_default()).collect()
}

/// Huecos variables del stash aún sin nombre («?») sobre los que leer el tooltip al pasar el ratón.
#[tauri::command]
fn stash_pendientes(app: AppHandle, ids: Vec<String>) {
    *app.state::<Arc<Estado>>().stash_pendientes.lock().unwrap() = ids;
}

/// Si el stash está abierto y el ratón está sobre un hueco variable «?», aprende el nombre copiado con Ctrl+C.
#[tauri::command]
fn stash_aprender(app: AppHandle, nombre: String) {
    let nombre = nombre.trim().to_string();
    if nombre.is_empty() {
        return;
    }
    let Some(rect) = sistema::rect_juego_activo() else { return };
    let gen = GENERACION_ETIQUETAS.load(Ordering::SeqCst);
    if gen == 0 || GENERACION_STASH.load(Ordering::SeqCst) != gen {
        return;
    }
    let Some(pos) = raton_en(&app, rect) else { return };
    let estado = app.state::<Arc<Estado>>();
    let pendientes = estado.stash_pendientes.lock().unwrap().clone();
    if pendientes.is_empty() {
        return;
    }
    let hallado = {
        let guard = estado.stash.lock().unwrap();
        guard
            .as_ref()
            .and_then(|l| casilla_variable_en(l, pos, &pendientes).map(|c| (l.pestana.clone(), c.id.clone())))
    };
    if let Some((pestana, id)) = hallado {
        let _ = app.emit("stash-tooltip", StashTooltip { pestana, id, lineas: vec![nombre] });
    }
}

/// Vigila el número de secuencia del portapapeles. Solo lee el portapapeles cuando ha cambiado y el
/// juego está activo, es decir, una lectura por cada copia del usuario (Ctrl+C o su atajo de analizar).
fn vigilar_portapapeles(app: AppHandle) {
    thread::spawn(move || {
        let mut ultima = sistema::secuencia_portapapeles();
        let mut en_juego = false;
        loop {
            thread::sleep(Duration::from_millis(100));
            if sistema::juego_activo() != en_juego {
                en_juego = !en_juego;
                let app2 = app.clone();
                let _ = app.run_on_main_thread(move || {
                    sincronizar_analizar(&app2);
                    sincronizar_captura(&app2);
                    chat::sincronizar_comandos(&app2);
                    chat::sincronizar_tarjetas(&app2);
                    teclas::sincronizar(&app2);
                });
            }
            let actual = sistema::secuencia_portapapeles();
            if actual == ultima {
                continue;
            }
            // El texto que se pega en el chat, y el que se devuelve después, no son copias del usuario.
            if app.state::<chat::Chat>().es_mio(actual) {
                continue;
            }
            ultima = actual;
            let estado = app.state::<Arc<Estado>>();
            let pedida = estado.copia_pedida.lock().unwrap().is_some_and(|t| t.elapsed() < ESPERA_COPIA);
            // Con un atajo propio solo vale ese: un Ctrl+C a mano ya no abre el panel.
            if !pedida && estado.atajos.lock().unwrap().analizar.is_some() {
                continue;
            }
            if estado.ajustes.solo_juego.load(Ordering::Relaxed) && !sistema::juego_activo() {
                continue;
            }
            // Copia hecha por otra herramienta mientras mantienes su atajo (PoE Overlay II: Alt+E…).
            if !pedida && sistema::otra_tecla_pulsada() {
                continue;
            }
            let Ok(texto) = app.clipboard().read_text() else { continue };
            // El texto de un item siempre empieza por dos líneas "Clave: valor" y tiene separadores.
            if !parece_item(&texto) {
                continue;
            }
            let app2 = app.clone();
            let _ = app.run_on_main_thread(move || mostrar(&app2, texto, "ctrl+c"));
        }
    });
}

fn parece_item(texto: &str) -> bool {
    let mut lineas = texto.trim_start_matches('\u{feff}').lines();
    let clave_valor = |l: Option<&str>| l.is_some_and(|l| l.contains(": ") && l.len() < 80);
    clave_valor(lineas.next()) && clave_valor(lineas.next()) && texto.contains("--------")
}

/// Margen (px físicos) que puede alejarse el ratón del item o del panel antes de ocultarlo.
const MARGEN_RATON: f64 = 220.0;

/// El panel sale en la otra mitad de la pantalla: para llegar a él hay que alejarse del item. Por eso no basta con
/// estar lejos del item; además el ratón tiene que haberse apartado del panel desde lo más cerca que estuvo.
fn raton_lejos(distancia_item: f64, distancia_panel: f64, minima_panel: f64) -> bool {
    distancia_item > MARGEN_RATON && distancia_panel > minima_panel + MARGEN_RATON
}

/// Si el panel no está fijado, lo oculta cuando el ratón se aleja del item sin ir hacia el panel, o al salir de él.
fn vigilar_raton(app: AppHandle) {
    thread::spawn(move || loop {
        thread::sleep(Duration::from_millis(80));
        let estado = app.state::<Arc<Estado>>();
        let (visible, ancla) = {
            let p = estado.panel.lock().unwrap();
            (p.visible, p.ancla)
        };
        if !visible || estado.ajustes.fijado.load(Ordering::Relaxed) || estado.ajustes.tomar_foco.load(Ordering::Relaxed)
            || estado.teclado_de.lock().unwrap().is_some()
        {
            continue;
        }
        let (Ok(c), Some(v)) = (app.cursor_position(), ventana(&app)) else { continue };
        let (Ok(pos), Ok(tam)) = (v.outer_position(), v.outer_size()) else { continue };
        let (x0, y0) = (pos.x as f64, pos.y as f64);
        let (x1, y1) = ((pos.x + tam.width as i32) as f64, (pos.y + tam.height as i32) as f64);
        let distancia = distancia_a_rect(c.x, c.y, x0, y0, x1, y1);
        let minima = {
            let mut p = estado.panel.lock().unwrap();
            p.distancia_minima = p.distancia_minima.min(distancia);
            p.distancia_minima
        };
        let distancia_ancla = ((c.x - ancla.0).powi(2) + (c.y - ancla.1).powi(2)).sqrt();
        if raton_lejos(distancia_ancla, distancia, minima) {
            let app2 = app.clone();
            let _ = app.run_on_main_thread(move || ocultar_panel(&app2));
        }
    });
}

#[tauri::command]
fn ocultar(app: AppHandle) {
    ocultar_panel(&app);
}

#[tauri::command]
fn configurar(app: AppHandle, solo_juego: bool, tomar_foco: bool, fijado: bool) {
    let estado = app.state::<Arc<Estado>>();
    let a = &estado.ajustes;
    a.solo_juego.store(solo_juego, Ordering::Relaxed);
    a.fijado.store(fijado, Ordering::Relaxed);
    a.tomar_foco.store(tomar_foco, Ordering::Relaxed);
    if let Some(h) = ventana(&app).as_ref().and_then(hwnd) {
        sistema::no_activar(h, !tomar_foco);
    }
}

/// El panel no coge el teclado para no quitárselo al juego, así que lo que se escribe le llega a él. Al pinchar en un
/// campo del panel se lo pide, y al terminar lo devuelve a la ventana que lo tenía.
#[tauri::command]
fn usar_teclado(app: AppHandle, activo: bool) {
    let estado = app.state::<Arc<Estado>>();
    if estado.ajustes.tomar_foco.load(Ordering::Relaxed) {
        return;
    }
    let Some(v) = ventana(&app) else { return };
    let Some(h) = hwnd(&v) else { return };
    if activo {
        let actual = sistema::ventana_activa();
        if actual != h {
            *estado.teclado_de.lock().unwrap() = Some(actual);
        }
        sistema::no_activar(h, false);
        // Directo a Windows: el panel se muestra por fuera de Tauri, que lo cree oculto e ignora su `set_focus()`.
        sistema::activar(h);
        let webview: &tauri::Webview = v.as_ref();
        let _ = webview.set_focus();
        return;
    }
    let anterior = estado.teclado_de.lock().unwrap().take();
    if let Some(anterior) = anterior {
        sistema::no_activar(h, true);
        // Si el usuario ya se ha ido a otra ventana, no se le quita.
        if sistema::ventana_activa() == h {
            sistema::activar(anterior);
        }
    }
}

/// Ancho lógico de la ventana de la ficha: el de `.tip-item` más su margen.
const ANCHO_FICHA: f64 = 340.0;

/// Enseña la ficha de una oferta al lado del panel (vacío = la quita). Va en otra ventana para que el panel no se mueva:
/// si se movía, saltaba y el ratón se salía del ojo.
#[tauri::command]
fn mostrar_ficha(app: AppHandle, html: String, interactivo: Option<bool>) {
    let Some(f) = app.get_webview_window("ficha") else { return };
    let hay = {
        let estado = app.state::<Arc<Estado>>();
        let mut p = estado.panel.lock().unwrap();
        p.ficha = p.visible && !html.is_empty();
        p.ficha
    };
    let _ = app.emit_to("ficha", "ficha-html", if hay { html.as_str() } else { "" });
    // Al quitarla solo se vacía: es transparente y no recibe el ratón. Se oculta con el panel.
    if !hay {
        let _ = f.set_ignore_cursor_events(true);
        return;
    }
    let _ = f.set_ignore_cursor_events(!interactivo.unwrap_or(false));
    colocar_ficha(&app);
    if let Some(h) = hwnd(&f) {
        sistema::mostrar_sin_foco(h);
    } else {
        let _ = f.show();
    }
}

/// Pone la ventana de la ficha, si se está enseñando, pegada al panel por el lado con más sitio en pantalla. Ocupa todo
/// el alto del monitor; la propia ficha se coloca dentro a la altura del panel.
fn colocar_ficha(app: &AppHandle) {
    if !app.state::<Arc<Estado>>().panel.lock().unwrap().ficha {
        return;
    }
    let (Some(v), Some(f)) = (ventana(app), app.get_webview_window("ficha")) else { return };
    let (Ok(pos), Ok(tam), Ok(Some(m))) = (v.outer_position(), v.outer_size(), v.current_monitor()) else { return };
    let escala = v.scale_factor().unwrap_or(1.0);
    let ancho = (ANCHO_FICHA * escala).round() as i32;
    let panel_w = tam.width as i32;
    let izq = pos.x + panel_w / 2 > m.position().x + m.size().width as i32 / 2;
    let _ = f.set_position(PhysicalPosition::new(if izq { pos.x - ancho } else { pos.x + panel_w }, m.position().y));
    let _ = f.set_size(PhysicalSize::new(ancho.max(1) as u32, m.size().height));
    let _ = app.emit_to("ficha", "ficha-y", (pos.y - m.position().y) as f64 / escala);
}

fn ocultar_ficha(app: &AppHandle) {
    app.state::<Arc<Estado>>().panel.lock().unwrap().ficha = false;
    let Some(f) = app.get_webview_window("ficha") else { return };
    let _ = f.set_ignore_cursor_events(true);
    let _ = app.emit_to("ficha", "ficha-html", "");
    let _ = f.hide();
    if let Some(h) = hwnd(&f) {
        sistema::ocultar(h);
    }
}

/// La interfaz pide el alto que necesita, para que la ventana no tape el juego con zonas transparentes.
#[tauri::command]
fn ajustar_alto(app: AppHandle, alto: f64) {
    let Some(v) = ventana(&app) else { return };
    let _ = v.set_size(Size::Logical(LogicalSize::new(ANCHO, alto.clamp(80.0, 900.0))));
    let estado = app.state::<Arc<Estado>>();
    let (visible, ancla, manual) = {
        let p = estado.panel.lock().unwrap();
        (p.visible, p.ancla, p.en_posicion_manual)
    };
    if !visible {
        return;
    }
    if manual {
        let (Ok(pos), Ok(tam)) = (v.outer_position(), v.outer_size()) else { return };
        let Ok(Some(monitor)) = v.current_monitor() else { return };
        let my = monitor.position().y;
        let limite_abajo = my + monitor.size().height as i32;
        if pos.y + tam.height as i32 > limite_abajo {
            let nuevo_y = (limite_abajo - tam.height as i32).max(my);
            mover_ventana(estado.inner(), &v, pos.x, nuevo_y);
        }
    } else {
        colocar(&app, &v, ancla);
    }
}

/// Alto de la ventana con un desplegable abierto, que puede sobresalir por debajo del panel. A diferencia de
/// `ajustar_alto`, no mueve la ventana. Devuelve el alto concedido: nunca pasa del borde inferior de la pantalla.
#[tauri::command]
fn ajustar_menu(app: AppHandle, alto: f64) -> f64 {
    let Some(v) = ventana(&app) else { return alto };
    let escala = v.scale_factor().unwrap_or(1.0);
    let (Ok(pos), Ok(tam)) = (v.outer_position(), v.outer_size()) else { return alto };
    let maximo = match v.current_monitor() {
        Ok(Some(m)) => (m.position().y + m.size().height as i32 - pos.y) as f64 / escala,
        _ => alto,
    };
    let alto = alto.min(maximo).max(80.0);
    let _ = v.set_size(Size::Logical(LogicalSize::new(tam.width as f64 / escala, alto)));
    alto
}

#[tauri::command]
fn restablecer_posicion(app: AppHandle) {
    let Some(v) = ventana(&app) else { return };
    let estado = app.state::<Arc<Estado>>();
    let ancla = estado.panel.lock().unwrap().ancla;
    let monitor = v
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| app.monitor_from_point(ancla.0, ancla.1).ok().flatten());
    if let Some(m) = monitor {
        let clave = clave_monitor(&m);
        let copia = {
            let mut p = estado.panel.lock().unwrap();
            p.posiciones.remove(&clave);
            p.posiciones_sucias = false;
            p.posiciones.clone()
        };
        guardar_posiciones(&app, &copia);
    }
    colocar(&app, &v, ancla);
}

/// Qué se recuerda de la ventana principal: todo salvo la visibilidad (al arrancar se muestra, salvo con «--oculta») y la barra
/// de título (la pinta la propia app; un estado guardado por una versión anterior devolvería la de Windows).
fn estado_ventana() -> tauri_plugin_window_state::StateFlags {
    tauri_plugin_window_state::StateFlags::all()
        - tauri_plugin_window_state::StateFlags::VISIBLE
        - tauri_plugin_window_state::StateFlags::DECORATIONS
}

/// Windows arranca la app con este argumento para que se quede en la bandeja.
fn pide_oculta(args: impl IntoIterator<Item = String>) -> bool {
    args.into_iter().any(|a| a == arranque::ARG_OCULTA)
}

fn mostrar_principal(app: &AppHandle) {
    if let Some(v) = app.get_webview_window("principal") {
        let _ = v.unminimize();
        let _ = v.show();
        let _ = v.set_focus();
    }
}

/// Qué enseña «Mostrar el último item»: lo copiado si es un item y, si no, el último que se vio.
fn elegir_ultimo(copiado: String, visto: String) -> Option<String> {
    [copiado, visto].into_iter().find(|t| parece_item(t))
}

/// Sin ningún item que enseñar no se muestra el overlay vacío: se abre la ventana principal.
fn mostrar_o_principal(app: &AppHandle, copiado: String, origen: &'static str) {
    let visto = app.state::<Arc<Estado>>().ultimo_item.lock().unwrap().clone();
    match elegir_ultimo(copiado, visto) {
        Some(texto) => mostrar(app, texto, origen),
        None => mostrar_principal(app),
    }
}

/// Último item del historial, al arrancar. No pisa uno ya visto en esta sesión.
#[tauri::command]
fn recordar_item(app: AppHandle, estado: tauri::State<'_, Arc<Estado>>, texto: String) {
    let cambio = {
        let mut ultimo = estado.ultimo_item.lock().unwrap();
        if ultimo.is_empty() && !texto.is_empty() {
            *ultimo = texto;
            true
        } else {
            false
        }
    };
    if cambio {
        refrescar_bandeja(&app);
    }
}

/// Extrae el nombre corto del texto de un item de PoE2 para mostrarlo en el menú de la bandeja.
fn nombre_corto_item(texto: &str) -> Option<String> {
    let linea = texto
        .lines()
        .map(str::trim)
        .find(|l| {
            !l.is_empty()
                && !l.starts_with("Item Class:")
                && !l.starts_with("Rarity:")
                && !l.starts_with("--------")
        })?;
    let mut chars = linea.chars();
    let corto: String = chars.by_ref().take(26).collect();
    if chars.next().is_some() {
        Some(format!("{}…", corto.trim_end()))
    } else {
        Some(corto)
    }
}

fn tooltip_bandeja(app: &AppHandle) -> String {
    let version = app.package_info().version.to_string();
    let disponible = app.state::<Arc<Estado>>().version_disponible.lock().unwrap().clone();
    match disponible {
        Some(v) => tr!(
            "DoryaniLab v{} — Actualización disponible (v{})",
            "DoryaniLab v{} — Update available (v{})",
            version,
            v
        ),
        None => format!("DoryaniLab v{version}"),
    }
}

fn refrescar_bandeja(app: &AppHandle) {
    if let Some(bandeja) = app.tray_by_id("bandeja") {
        if let Ok(menu) = menu_bandeja(app) {
            let _ = bandeja.set_menu(Some(menu));
        }
        let _ = bandeja.set_tooltip(Some(tooltip_bandeja(app)));
    }
}

pub fn notificar_actualizacion_bandeja(app: &AppHandle, version: Option<String>) {
    *app.state::<Arc<Estado>>().version_disponible.lock().unwrap() = version;
    refrescar_bandeja(app);
}

/// Menú del icono de la bandeja. Las entradas «vista-…» abren la ventana principal en esa vista (evento `ir-a`).
fn menu_bandeja(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let estado = app.state::<Arc<Estado>>();
    let entrada = |id: &str, texto: &str, png: &[u8]| {
        IconMenuItem::with_id(app, id, texto, true, Some(Image::from_bytes(png)?), None::<&str>)
    };
    let separador = || PredefinedMenuItem::separator(app);

    let etiqueta_ultimo = {
        let ultimo = estado.ultimo_item.lock().unwrap();
        match nombre_corto_item(&ultimo) {
            Some(nombre) => tr!("Último: {}", "Last: {}", nombre),
            None => tr!("Mostrar el último item", "Show the last item"),
        }
    };

    let sub_mas_vistas = Submenu::with_id_and_items(
        app,
        "mas-vistas",
        &tr!("Más vistas", "More views"),
        true,
        &[
            &entrada("vista-templo", &tr!("Templo", "Temple"), include_bytes!("../icons/menu/templo.png"))?,
            &entrada("vista-historial", &tr!("Historial", "History"), include_bytes!("../icons/menu/historial.png"))?,
        ],
    )?;

    let check = |id: &str, texto: &str, activo: bool| {
        CheckMenuItem::with_id(app, id, texto, true, activo, None::<&str>)
    };
    let sub_lecturas = Submenu::with_id_and_items(
        app,
        "lecturas-auto",
        &tr!("Lectura automática", "Auto-read"),
        true,
        &[
            &check("auto-stash", &tr!("Stash", "Stash"), estado.lectura_stash_auto.load(Ordering::Relaxed))?,
            &check("auto-ritual", &tr!("Ritual", "Ritual"), estado.lectura_ritual_auto.load(Ordering::Relaxed))?,
            &check("auto-libro", &tr!("Expedición", "Expedition"), estado.lectura_libro_auto.load(Ordering::Relaxed))?,
            &check("auto-vendedor", &tr!("Vendedor (Zen)", "Vendor (Zen)"), estado.lectura_vendedor_auto.load(Ordering::Relaxed))?,
            &check("auto-pozo", &tr!("Well of Souls", "Well of Souls"), estado.lectura_pozo_auto.load(Ordering::Relaxed))?,
            &check("auto-templo", &tr!("Templo", "Temple"), estado.lectura_templo_auto.load(Ordering::Relaxed))?,
        ],
    )?;

    let version_texto = format!("DoryaniLab v{}", app.package_info().version);
    let item_version = MenuItem::with_id(app, "version-info", &version_texto, false, None::<&str>)?;
    let sub_soporte = Submenu::with_id_and_items(
        app,
        "soporte",
        &tr!("Soporte", "Support"),
        true,
        &[
            &entrada("soporte-logs", &tr!("Abrir carpeta de logs", "Open logs folder"), include_bytes!("../icons/menu/logs.png"))?,
            &entrada("soporte-actualizar", &tr!("Comprobar actualizaciones", "Check for updates"), include_bytes!("../icons/menu/actualizar.png"))?,
            &separador()?,
            &item_version,
        ],
    )?;

    let disponible = estado.version_disponible.lock().unwrap().clone();
    let item_actualizar = match disponible {
        Some(v) => Some(entrada(
            "actualizar",
            &tr!("Actualizar a v{}", "Update to v{}", v),
            include_bytes!("../icons/menu/actualizar.png"),
        )?),
        None => None,
    };

    let abrir = entrada("principal", &tr!("Abrir DoryaniLab", "Open DoryaniLab"), include_bytes!("../icons/menu/abrir.png"))?;
    let ultimo = entrada("mostrar", &etiqueta_ultimo, include_bytes!("../icons/menu/ultimo.png"))?;
    let sep1 = separador()?;
    let precio = entrada("vista-precio", &tr!("Precio", "Price"), include_bytes!("../icons/menu/precio.png"))?;
    let personaje = entrada("vista-personaje", &tr!("Personaje", "Character"), include_bytes!("../icons/menu/personaje.png"))?;
    let crafteo = entrada("vista-crafteo", &tr!("Crafteo", "Craft"), include_bytes!("../icons/menu/crafteo.png"))?;
    let stash = entrada("vista-stash", &tr!("Stash", "Stash"), include_bytes!("../icons/menu/stash.png"))?;
    let mapas = entrada("vista-mapas", &tr!("Mapas", "Maps"), include_bytes!("../icons/menu/mapas.png"))?;
    let mercado = entrada("vista-mercado", &tr!("Mercado", "Market"), include_bytes!("../icons/menu/mercado.png"))?;
    let sep2 = separador()?;
    let ocultar = entrada("ocultar-todo", &tr!("Ocultar overlay y etiquetas", "Hide overlay and labels"), include_bytes!("../icons/menu/ocultar.png"))?;
    let sep3 = separador()?;
    let ajustes = entrada("vista-ajustes", &tr!("Ajustes", "Settings"), include_bytes!("../icons/menu/ajustes.png"))?;
    let salir = entrada("salir", &tr!("Salir", "Quit"), include_bytes!("../icons/menu/salir.png"))?;

    let mut items: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> = vec![
        &abrir,
        &ultimo,
        &sep1,
        &precio,
        &personaje,
        &crafteo,
        &stash,
        &mapas,
        &mercado,
        &sub_mas_vistas,
        &sep2,
        &ocultar,
        &sub_lecturas,
    ];
    if let Some(ref act) = item_actualizar {
        items.push(act);
    }
    items.extend_from_slice(&[&sep3, &ajustes, &sub_soporte, &salir]);

    Menu::with_items(app, &items)
}

/// Idioma de la interfaz («es» o «en»): rehace el menú de la bandeja y cierra PoB2, que arranca con el nuevo.
#[tauri::command]
fn configurar_idioma(app: AppHandle, idioma: String) -> Result<(), String> {
    if !idioma::fijar(&idioma) {
        return Ok(());
    }
    if let Some(bandeja) = app.tray_by_id("bandeja") {
        let menu = menu_bandeja(&app).map_err(|e| e.to_string())?;
        bandeja.set_menu(Some(menu)).map_err(|e| e.to_string())?;
    }
    // En otro hilo: puede esperar a que acabe un cálculo en marcha.
    let pob = app.state::<pob::Pob>().inner().clone();
    thread::spawn(move || pob.cerrar());
    Ok(())
}

#[tauri::command]
fn abrir_principal(app: AppHandle) {
    mostrar_principal(&app);
}

#[tauri::command]
fn abrir_url(url: String) -> Result<(), String> {
    let permitida = ["https://www.pathofexile.com/trade2/", "https://poe.ninja/poe2/"];
    // Ko-fi, solo la página exacta.
    if url != "https://ko-fi.com/vitorsinc" && !permitida.iter().any(|p| url.starts_with(p)) {
        return Err(tr!("URL no permitida", "URL not allowed"));
    }
    sistema::abrir_en_navegador(&url);
    Ok(())
}

/// Activa o desactiva el backend opcional WGC (con respaldo automático a GDI) y devuelve si WGC está soportado.
#[tauri::command]
fn configurar_captura_backend(backend: String) -> bool {
    let wgc = backend.eq_ignore_ascii_case("wgc");
    sistema::set_usar_wgc(wgc);
    if !wgc {
        captura_wgc::cerrar();
    }
    captura_wgc::disponible()
}

fn main() {
    // Proceso hijo de «¿Me mejora?»: ejecuta PoB2 sin interfaz y no abre ninguna ventana.
    if std::env::args().nth(1).as_deref() == Some(pob::ARG_TRABAJADOR) {
        pob::ejecutar_trabajador();
        return;
    }
    // Antes de iniciar Tauri/WebView2: conserva datos de versiones anteriores (com.vitorsinc.onmypath).
    archivos::migrar_datos_identificador();
    let estado = Arc::new(Estado {
        ajustes: Ajustes {
            solo_juego: AtomicBool::new(true),
            tomar_foco: AtomicBool::new(false),
            fijado: AtomicBool::new(true),
        },
        atajos: Mutex::new(Atajos { cerrar: Some(Shortcut::new(None, Code::Escape)), principal: None, ultimo: None, analizar: None }),
        panel: Mutex::default(),
        ultimo_item: Mutex::default(),
        version_disponible: Mutex::default(),
        moviendo_app: AtomicBool::new(false),
        teclado_de: Mutex::new(None),
        copia_pedida: Mutex::new(None),
        captura: Mutex::new((None, None)),
        lectura_libro_auto: AtomicBool::new(false),
        lectura_ritual_auto: AtomicBool::new(false),
        lectura_vendedor_auto: AtomicBool::new(false),
        lectura_pozo_auto: AtomicBool::new(false),
        lectura_templo_auto: AtomicBool::new(false),
        esperar_resaltado_templo: AtomicBool::new(false),
        generacion_pozo: AtomicU64::new(0),
        etiquetas_pintadas: Mutex::default(),
        ojo_etiquetas: Mutex::default(),
        botones_etiquetas: Mutex::default(),
        lectura_stash_auto: AtomicBool::new(false),
        lectura_inventario: AtomicU8::new(INVENTARIO_NO),
        inventario: Mutex::new(Inventario::default()),
        stash: Mutex::new(None),
        stash_pendientes: Mutex::default(),
        pozo: Mutex::default(),
        ritual: Mutex::new(ritual::MotorRitual::default()),
    });

    // Solo una vez por proceso: una recarga de la página no debe reabrir una ventana ya cerrada.
    let por_mostrar = AtomicBool::new(!pide_oculta(std::env::args()));

    tauri::Builder::default()
        // Una sola copia: si se abre otra, se cierra y trae al frente la ventana principal de la que ya corre
        // (dos copias sacaban dos overlays con cada Ctrl+C). Tiene que ser el primer plugin.
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if !pide_oculta(args) {
                mostrar_principal(app);
            }
        }))
        .plugin(tauri_plugin_clipboard_manager::init())
        // Recuerda posición, tamaño, monitor y maximizado de la ventana principal entre arranques.
        // El overlay tiene su propio sistema de posición por monitor (posicion-panel.json).
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_denylist(&["overlay", "etiquetas", "tarjetas", "ficha"])
                .with_state_flags(estado_ventana())
                .build(),
        )
        // La guarda al moverla y la devuelve a su monitor; va después del anterior.
        .plugin(ventana::plugin(estado_ventana()))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    atajo_pulsado(app, shortcut);
                })
                .build(),
        )
        .manage(estado)
        .manage(chat::Chat::default())
        .manage(teclas::Teclas::default())
        .manage(red::Red::new())
        .manage(pob::Pob::default())
        // Se muestra cuando la página ya está cargada, para que no se vea un destello en blanco.
        .on_page_load(move |v, carga| {
            if v.label() == "principal" && carga.event() == PageLoadEvent::Finished && por_mostrar.swap(false, Ordering::Relaxed) {
                mostrar_principal(v.app_handle());
            }
        })
        .setup(move |app| {
            logs::iniciar(app.handle());
            arranque::migrar_entrada(app.handle());
            pob_motor::preparar(app.handle());
            instalacion::preparar(app.handle());
            pob_instalado::preparar(app.handle());
            app.state::<red::Red>().cargar_poesessid(app.handle());
            app.state::<red::Red>().cargar_limites(app.handle());

            let cargadas = cargar_posiciones(app.handle());
            app.state::<Arc<Estado>>().panel.lock().unwrap().posiciones = cargadas;

            if let Some(v) = ventana(app.handle()) {
                if let Some(h) = hwnd(&v) {
                    sistema::no_activar(h, true);
                }
                let app_ev = app.handle().clone();
                let v_ev = v.clone();
                v.on_window_event(move |event| {
                    if let WindowEvent::Moved(pos) = event {
                        colocar_ficha(&app_ev);
                        let estado = app_ev.state::<Arc<Estado>>();
                        if estado.moviendo_app.load(Ordering::SeqCst) {
                            return;
                        }
                        {
                            let mut p = estado.panel.lock().unwrap();
                            if !p.visible || p.ultima_pos_app == Some((pos.x, pos.y)) {
                                return;
                            }
                            p.ultima_pos_app = None;
                        }
                        if let Ok(Some(monitor)) = v_ev.current_monitor() {
                            let clave = clave_monitor(&monitor);
                            let dx = pos.x - monitor.position().x;
                            let dy = pos.y - monitor.position().y;
                            let mut p = estado.panel.lock().unwrap();
                            p.en_posicion_manual = true;
                            if p.posiciones.get(&clave) != Some(&(dx, dy)) {
                                p.posiciones.insert(clave, (dx, dy));
                                p.posiciones_sucias = true;
                            }
                        }
                    }
                });
            }

            if let Some(v) = ventana_etiquetas(app.handle()) {
                if let Some(h) = hwnd(&v) {
                    sistema::no_activar(h, true);
                }
            }

            if let Some(v) = app.get_webview_window("tarjetas") {
                if let Some(h) = hwnd(&v) {
                    sistema::no_activar(h, true);
                }
                let app_ev = app.handle().clone();
                v.on_window_event(move |event| {
                    if let WindowEvent::Moved(pos) = event {
                        chat::movida(&app_ev, pos.x, pos.y);
                    }
                });
            }

            if let Some(p) = app.get_webview_window("principal") {
                let p_ev = p.clone();
                p.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        // Guarda dónde estaba antes de ocultarla (si la app se cierra de golpe, no se pierde).
                        ventana::guardar(p_ev.app_handle(), estado_ventana());
                        let _ = p_ev.hide();
                    }
                });
            }

            let menu = menu_bandeja(app.handle())?;
            let mut bandeja = TrayIconBuilder::with_id("bandeja")
                .tooltip(tooltip_bandeja(app.handle()))
                .menu(&menu)
                // Clic izquierdo: abre la app. El menú sale con el derecho.
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|icono, ev| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                        mostrar_principal(icono.app_handle());
                    }
                })
                .on_menu_event(|app, ev| match ev.id().as_ref() {
                    "mostrar" => {
                        let texto = app.clipboard().read_text().unwrap_or_default();
                        mostrar_o_principal(app, texto, "bandeja");
                    }
                    "principal" => mostrar_principal(app),
                    "ocultar-todo" => {
                        ocultar_panel(app);
                        ocultar_etiquetas(app);
                    }
                    "auto-stash" => {
                        let e = app.state::<Arc<Estado>>();
                        let v = !e.lectura_stash_auto.load(Ordering::Relaxed);
                        e.lectura_stash_auto.store(v, Ordering::Relaxed);
                        refrescar_bandeja(app);
                    }
                    "auto-ritual" => {
                        let e = app.state::<Arc<Estado>>();
                        let v = !e.lectura_ritual_auto.load(Ordering::Relaxed);
                        e.lectura_ritual_auto.store(v, Ordering::Relaxed);
                        refrescar_bandeja(app);
                    }
                    "auto-libro" => {
                        let e = app.state::<Arc<Estado>>();
                        let v = !e.lectura_libro_auto.load(Ordering::Relaxed);
                        e.lectura_libro_auto.store(v, Ordering::Relaxed);
                        refrescar_bandeja(app);
                    }
                    "auto-vendedor" => {
                        let e = app.state::<Arc<Estado>>();
                        let v = !e.lectura_vendedor_auto.load(Ordering::Relaxed);
                        e.lectura_vendedor_auto.store(v, Ordering::Relaxed);
                        refrescar_bandeja(app);
                    }
                    "auto-pozo" => {
                        let e = app.state::<Arc<Estado>>();
                        let v = !e.lectura_pozo_auto.load(Ordering::Relaxed);
                        e.lectura_pozo_auto.store(v, Ordering::Relaxed);
                        refrescar_bandeja(app);
                    }
                    "auto-templo" => {
                        let e = app.state::<Arc<Estado>>();
                        let v = !e.lectura_templo_auto.load(Ordering::Relaxed);
                        e.lectura_templo_auto.store(v, Ordering::Relaxed);
                        refrescar_bandeja(app);
                    }
                    "actualizar" => {
                        mostrar_principal(app);
                        let _ = app.emit_to("principal", "ir-a", "ajustes");
                    }
                    "soporte-logs" => {
                        let _ = logs::logs_abrir_carpeta(app.clone());
                    }
                    "soporte-actualizar" => {
                        actualizar::comprobar_ahora(app.clone());
                        mostrar_principal(app);
                        let _ = app.emit_to("principal", "ir-a", "ajustes");
                    }
                    "salir" => {
                        guardar_posiciones_si_cambiaron(app);
                        app.exit(0);
                    }
                    id => {
                        if let Some(vista) = id.strip_prefix("vista-") {
                            mostrar_principal(app);
                            let _ = app.emit_to("principal", "ir-a", vista);
                        }
                    }
                });
            if let Some(icono) = app.default_window_icon() {
                bandeja = bandeja.icon(icono.clone());
            }
            bandeja.build(app)?;

            vigilar_portapapeles(app.handle().clone());
            vigilar_libro(app.handle().clone());
            vigilar_inventario(app.handle().clone());
            vigilar_raton(app.handle().clone());
            chat::vigilar(app.handle().clone());
            actualizar::vigilar(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            recordar_item,
            configurar_lectura_libro,
            etiquetas_pintadas,
            configurar_lectura_ritual,
            configurar_lectura_vendedor,
            configurar_lectura_pozo,
            configurar_lectura_templo,
            esperar_resaltado_templo,
            configurar_lectura_stash,
            configurar_lectura_inventario,
            inventario_cargar_indice,
            stash_identificar,
            stash_pendientes,
            stash_aprender,
            red::http_json,
            red::trade_limites,
            red::poesessid_estado,
            red::poesessid_guardar,
            red::poesessid_borrar,
            pob::pob_estado,
            pob::pob_build,
            pob::pob_reiniciar,
            pob::pob_delta,
            pob::pob_craft,
            pob::pob_fichas_gema,
            pob::pob_delta_trade,
            pob::pob_huecos,
            pob::pob_personaje,
            pob::pob_impacto_equipo,
            pob::pob_impacto_gema,
            pob::pob_optimizador,
            pob::pob_evaluar_conjunto,
            pob::pob_simular_equipo,
            guias::guias_listar,
            guias::guia_importar,
            guias::guia_importar_codigo,
            guias::guia_borrar,
            guias::guia_comparar,
            guias::guia_cambios,
            pob::pob_pesos,
            pob::pob_mods,
            pob_codigo::pob_pegar_codigo,
            pob_codigo::pob_borrar_pegada,
            pob_codigo::pob_cargar_planificador,
            pob_motor::pob_motor_descargar,
            pob_motor::pob_motor_borrar,
            pob_motor::pob_motor_novedad,
            pob_instalado::pob_instalado_actualizar,
            pob_instalado::pob_instalado_volver,
            pob_calculo::pob_calculo,
            pob_calculo::pob_calculo_guardar,
            pob_calculo::pob_calculo_copiar,
            timeless::timeless_sockets,
            timeless::timeless_notables,
            timeless::timeless_detectar,
            timeless::timeless_resolver,
            timeless::timeless_rankear,
            timeless::timeless_rankear_build,
            registro::zona_actual,
            archivos::archivos_locales,
            registro::sesion_actual,
            registro::sesiones_registro,
            ocultar,
            configurar,
            usar_teclado,
            ajustar_alto,
            ajustar_menu,
            configurar_atajos,
            configurar_captura,
            chat::chat_enviar,
            chat::configurar_comandos,
            chat::configurar_tarjetas,
            chat::ajustar_tarjetas,
            chat::sonar_aviso,
            configurar_idioma,
            abrir_capturas,
            captura::leer_captura,
            configurar_captura_backend,
            mostrar_etiquetas_pozo,
            ritual::ritual_icono,
            ritual::ritual_leer_cache,
            ritual::ritual_guardar_cache,
            ritual_cargar_indice,
            ritual_aprender,
            arranque::arranque_activo,
            arranque::configurar_arranque,
            mostrar_ficha,
            restablecer_posicion,
            abrir_principal,
            abrir_url,
            actualizar::comprobar_actualizacion,
            actualizar::instalar_actualizacion,
            logs::logs_escribir,
            logs::logs_configurar,
            logs::logs_estado,
            logs::logs_abrir_carpeta,
            logs::logs_informe
        ])
        .run(tauri::generate_context!())
        .expect("error al arrancar DoryaniLab");
}

#[cfg(test)]
mod tests {
    #[test]
    fn reconoce_texto_de_item() {
        assert!(super::parece_item("Item Class: Rings\nRarity: Rare\nX\nY\n--------\nItem Level: 1"));
        assert!(super::parece_item("Clase de objeto: Anillos\r\nRareza: Raro\r\n--------"));
        assert!(!super::parece_item("hola\nmundo"));
        // Copiar otra cosa después no impide volver a ver el último item.
        let (a, b) = ("Item Class: Rings\nRarity: Rare\n--------", "Item Class: Bows\nRarity: Rare\n--------");
        assert_eq!(super::elegir_ultimo("hola".into(), a.into()).as_deref(), Some(a));
        assert_eq!(super::elegir_ultimo(b.into(), a.into()).as_deref(), Some(b));
        assert_eq!(super::elegir_ultimo("hola".into(), String::new()), None);
    }

    #[test]
    fn el_raton_puede_llegar_al_panel_sin_que_se_oculte() {
        // Item en x=1700 y panel hasta x=900: se recorre el hueco de 800 px acercándose al panel.
        let mut minima = f64::INFINITY;
        for x in (900..=1700).rev().step_by(40) {
            let panel = (x - 900) as f64;
            minima = minima.min(panel);
            assert!(!super::raton_lejos((1700 - x) as f64, panel, minima), "se oculta en x={x}");
        }
        // Dentro del panel no se oculta; al salir y apartarse, sí.
        assert!(!super::raton_lejos(900.0, 0.0, 0.0));
        assert!(!super::raton_lejos(900.0, 200.0, 0.0));
        assert!(super::raton_lejos(900.0, 230.0, 0.0));
        // Alejarse del item en dirección contraria al panel lo oculta.
        assert!(super::raton_lejos(230.0, 1030.0, 800.0));
    }

    #[test]
    fn reconoce_los_huecos_de_equipo() {
        let r = (0, 0, 1920, 1080);
        assert_eq!(super::lado_equipo((1350.0, 250.0), r), Some("izq")); // arma
        assert_eq!(super::lado_equipo((1830.0, 250.0), r), Some("der")); // mano izquierda
        assert_eq!(super::lado_equipo((1600.0, 700.0), r), None); // mochila
        assert_eq!(super::lado_equipo((400.0, 300.0), r), None); // alijo
        assert_eq!(super::lado_equipo((1920.0 + 2560.0 - 800.0, 330.0), (1920, 0, 2560, 1440)), Some("izq"));
    }

    #[test]
    fn el_pozo_se_busca_a_la_izquierda_del_inventario() {
        // Captura real de 728×410 (arco): título centrado en (238, 117), opciones entre (133, 220) y (340, 318).
        let [t, o] = super::zonas_pozo(728, 410);
        let dentro = |z: super::Zona, x: i32, y: i32| x >= z.0 && x <= z.0 + z.2 && y >= z.1 && y <= z.1 + z.3;
        assert!(dentro(t, 205, 112) && dentro(t, 272, 124));
        assert!(dentro(o, 133, 220) && dentro(o, 340, 318) && dentro(o, 437, 90));
        assert!(!dentro(o, 520, 200), "el inventario queda fuera");
        // Captura real de 2000×1123 (anillo): título en (578..731, 224..238) y nombre de zona en (1149, 49).
        let [t2, o2] = super::zonas_pozo(2000, 1123);
        assert!(dentro(t2, 578, 224) && dentro(t2, 731, 238));
        assert!(!dentro(t2, 1149, 49), "el nombre de la zona junto al mapa queda fuera del título");
        assert!(dentro(o2, 463, 548) && dentro(o2, 848, 731));
        assert!(!dentro(o2, 1400, 500), "el inventario queda fuera");
        assert!(super::ritual::es_titulo_pozo("THE WEIL 0F SOULS"));
        assert!(!super::ritual::es_titulo_pozo("Inventory"));
    }

    #[test]
    fn limita_panel_dentro_del_monitor() {
        assert_eq!(super::limitar_en_monitor(2000, 900, 460, 300, 0, 0, 1920, 1080), (1460, 780));
        assert_eq!(super::limitar_en_monitor(-2000, -50, 460, 300, -1920, 0, 1920, 1080), (-1920, 0));
    }

    #[test]
    fn calcula_distancia_al_panel() {
        assert_eq!(super::distancia_a_rect(150.0, 150.0, 100.0, 100.0, 200.0, 200.0), 0.0);
        assert_eq!(super::distancia_a_rect(250.0, 150.0, 100.0, 100.0, 200.0, 200.0), 50.0);
        assert_eq!(super::distancia_a_rect(203.0, 204.0, 100.0, 100.0, 200.0, 200.0), 5.0);
    }
}

#[cfg(test)]
mod pruebas_atajos {
    use super::*;

    #[test]
    fn lee_los_atajos_que_manda_la_interfaz() {
        assert_eq!(leer_atajo("").unwrap(), None);
        assert_eq!(leer_atajo("Escape").unwrap(), Some(Shortcut::new(None, Code::Escape)));
        let a = leer_atajo("Ctrl+Alt+KeyD").unwrap().unwrap();
        assert_eq!(a.key, Code::KeyD);
        assert!(leer_atajo("Shift+F2").unwrap().is_some());
        assert!(leer_atajo("Ctrl+Nada").is_err());
    }
}
