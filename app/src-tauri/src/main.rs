//! On my Path: overlay de precios para Path of Exile 2.
//!
//! Flujo: con el juego activo, el usuario pulsa Ctrl+C sobre un item. El juego copia el texto del item
//! al portapapeles; el núcleo ve que el portapapeles ha cambiado (sin leerlo), lo lee UNA vez y muestra
//! el panel. Alt+D hace lo mismo a mano (o lo oculta si ya está visible). La app nunca envía teclas al
//! juego ni lee su memoria o sus archivos.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod actualizar;
mod red;
mod sistema;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, Position, Size, WebviewWindow};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const ANCHO: f64 = 460.0;

/// Ajustes que manda la interfaz al arrancar y cada vez que cambian.
struct Ajustes {
    /// Mostrar el panel al copiar un item con Ctrl+C (si no, solo con Alt+D).
    auto: AtomicBool,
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
}

struct Estado {
    ajustes: Ajustes,
    panel: Mutex<EstadoPanel>,
}

#[derive(Serialize, Clone)]
struct ItemCopiado {
    texto: String,
    origen: &'static str,
}

fn ventana(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("overlay")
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

/// Coloca el panel en la mitad de pantalla contraria al item, dentro de la zona libre del HUD de PoE2:
/// deja libres la franja superior (8 %) y la inferior (22 %: orbes, frascos y barra de habilidades).
fn colocar(app: &AppHandle, v: &WebviewWindow, cursor: (f64, f64)) {
    let Ok(Some(monitor)) = app.monitor_from_point(cursor.0, cursor.1) else { return };
    let (mx, my) = (monitor.position().x as f64, monitor.position().y as f64);
    let (mw, mh) = (monitor.size().width as f64, monitor.size().height as f64);
    let Ok(tam) = v.outer_size() else { return };
    let (w, h) = (tam.width as f64, tam.height as f64);

    let margen = mw * 0.02;
    let x = if cursor.0 - mx > mw / 2.0 {
        mx + mw / 2.0 - w - margen // item en el inventario: panel a la izquierda del centro
    } else {
        mx + mw / 2.0 + margen // item en el alijo o un vendedor: panel a la derecha del centro
    };
    let (arriba, abajo) = (my + mh * 0.08, my + mh * 0.78);
    let y = (cursor.1 - h / 2.0).clamp(arriba, (abajo - h).max(arriba));
    let _ = v.set_position(Position::Physical(PhysicalPosition::new(x as i32, y as i32)));
}

fn mostrar(app: &AppHandle, texto: String, origen: &'static str) {
    let estado = app.state::<Arc<Estado>>();
    let Some(v) = ventana(app) else { return };
    let cursor = app.cursor_position().map(|p| (p.x, p.y)).unwrap_or_default();
    {
        let mut p = estado.panel.lock().unwrap();
        p.visible = true;
        p.ancla = cursor;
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
    let _ = app.emit("item-copiado", ItemCopiado { texto, origen });
}

fn ocultar_panel(app: &AppHandle) {
    let estado = app.state::<Arc<Estado>>();
    estado.panel.lock().unwrap().visible = false;
    if let Some(v) = ventana(app) {
        let _ = v.hide();
    }
}

/// Vigila el número de secuencia del portapapeles. Solo lee el portapapeles cuando ha cambiado y el
/// juego está activo, es decir, una lectura por cada Ctrl+C del usuario.
fn vigilar_portapapeles(app: AppHandle) {
    thread::spawn(move || {
        let mut ultima = sistema::secuencia_portapapeles();
        loop {
            thread::sleep(Duration::from_millis(100));
            let actual = sistema::secuencia_portapapeles();
            if actual == ultima {
                continue;
            }
            ultima = actual;
            let estado = app.state::<Arc<Estado>>();
            if !estado.ajustes.auto.load(Ordering::Relaxed) {
                continue;
            }
            if estado.ajustes.solo_juego.load(Ordering::Relaxed) && !sistema::juego_activo() {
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

/// Oculta el panel cuando el ratón se aleja del item y no está encima del panel.
fn vigilar_raton(app: AppHandle) {
    thread::spawn(move || loop {
        thread::sleep(Duration::from_millis(80));
        let estado = app.state::<Arc<Estado>>();
        let (visible, ancla) = {
            let p = estado.panel.lock().unwrap();
            (p.visible, p.ancla)
        };
        if !visible || estado.ajustes.fijado.load(Ordering::Relaxed) || estado.ajustes.tomar_foco.load(Ordering::Relaxed) {
            continue;
        }
        let (Ok(c), Some(v)) = (app.cursor_position(), ventana(&app)) else { continue };
        let (Ok(pos), Ok(tam)) = (v.outer_position(), v.outer_size()) else { continue };
        let dentro = c.x >= pos.x as f64
            && c.x <= (pos.x + tam.width as i32) as f64
            && c.y >= pos.y as f64
            && c.y <= (pos.y + tam.height as i32) as f64;
        let lejos = ((c.x - ancla.0).powi(2) + (c.y - ancla.1).powi(2)).sqrt() > 220.0;
        if !dentro && lejos {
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
fn configurar(app: AppHandle, auto: bool, solo_juego: bool, tomar_foco: bool, fijado: bool) {
    let estado = app.state::<Arc<Estado>>();
    let a = &estado.ajustes;
    a.auto.store(auto, Ordering::Relaxed);
    a.solo_juego.store(solo_juego, Ordering::Relaxed);
    a.fijado.store(fijado, Ordering::Relaxed);
    a.tomar_foco.store(tomar_foco, Ordering::Relaxed);
    if let Some(h) = ventana(&app).as_ref().and_then(hwnd) {
        sistema::no_activar(h, !tomar_foco);
    }
}

/// La interfaz pide el alto que necesita, para que la ventana no tape el juego con zonas transparentes.
#[tauri::command]
fn ajustar_alto(app: AppHandle, alto: f64) {
    let Some(v) = ventana(&app) else { return };
    let _ = v.set_size(Size::Logical(LogicalSize::new(ANCHO, alto.clamp(80.0, 900.0))));
    let estado = app.state::<Arc<Estado>>();
    let (visible, ancla) = {
        let p = estado.panel.lock().unwrap();
        (p.visible, p.ancla)
    };
    if visible {
        colocar(&app, &v, ancla);
    }
}

#[tauri::command]
fn abrir_url(url: String) -> Result<(), String> {
    let permitida = ["https://www.pathofexile.com/trade2/", "https://poe.ninja/poe2/"];
    if !permitida.iter().any(|p| url.starts_with(p)) {
        return Err("URL no permitida".into());
    }
    sistema::abrir_en_navegador(&url);
    Ok(())
}

fn main() {
    let atajo = Shortcut::new(Some(Modifiers::ALT), Code::KeyD);
    let estado = Arc::new(Estado {
        ajustes: Ajustes {
            auto: AtomicBool::new(true),
            solo_juego: AtomicBool::new(true),
            tomar_foco: AtomicBool::new(false),
            fijado: AtomicBool::new(false),
        },
        panel: Mutex::default(),
    });

    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if shortcut != &atajo || event.state() != ShortcutState::Pressed {
                        return;
                    }
                    let visible = app.state::<Arc<Estado>>().panel.lock().unwrap().visible;
                    if visible {
                        ocultar_panel(app);
                    } else {
                        // Una lectura del portapapeles por pulsación.
                        let texto = app.clipboard().read_text().unwrap_or_default();
                        mostrar(app, texto, "alt+d");
                    }
                })
                .build(),
        )
        .manage(estado)
        .manage(red::Red::new())
        .setup(move |app| {
            app.global_shortcut().register(atajo)?;

            if let Some(h) = ventana(app.handle()).as_ref().and_then(hwnd) {
                sistema::no_activar(h, true);
            }

            let mostrar_item = MenuItem::with_id(app, "mostrar", "Mostrar el último item (Alt+D)", true, None::<&str>)?;
            let salir = MenuItem::with_id(app, "salir", "Salir de On my Path", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&mostrar_item, &salir])?;
            let mut bandeja = TrayIconBuilder::with_id("bandeja")
                .tooltip("On my Path: Ctrl+C sobre un item en PoE2")
                .menu(&menu)
                .on_menu_event(|app, ev| match ev.id().as_ref() {
                    "mostrar" => {
                        let texto = app.clipboard().read_text().unwrap_or_default();
                        mostrar(app, texto, "bandeja");
                    }
                    "salir" => app.exit(0),
                    _ => {}
                });
            if let Some(icono) = app.default_window_icon() {
                bandeja = bandeja.icon(icono.clone());
            }
            bandeja.build(app)?;

            vigilar_portapapeles(app.handle().clone());
            vigilar_raton(app.handle().clone());
            actualizar::vigilar(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            red::http_json,
            ocultar,
            configurar,
            ajustar_alto,
            abrir_url,
            actualizar::comprobar_actualizacion,
            actualizar::instalar_actualizacion
        ])
        .run(tauri::generate_context!())
        .expect("error al arrancar On my Path");
}

#[cfg(test)]
mod tests {
    #[test]
    fn reconoce_texto_de_item() {
        assert!(super::parece_item("Item Class: Rings\nRarity: Rare\nX\nY\n--------\nItem Level: 1"));
        assert!(super::parece_item("Clase de objeto: Anillos\r\nRareza: Raro\r\n--------"));
        assert!(!super::parece_item("hola\nmundo"));
    }
}
