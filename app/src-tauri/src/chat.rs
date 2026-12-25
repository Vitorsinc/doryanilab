//! Chat del juego: envía una línea por cada pulsación o clic del usuario (atajos de comandos y botones de las tarjetas)
//! y sigue `logs/Client.txt` para avisar de las ofertas por whisper. Nada se envía por su cuenta: lo que llega por el
//! registro solo se muestra.

use crate::{clave_monitor, hwnd, registro, sistema, tr, Estado};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, Size, WebviewWindow};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut};

/// Hueco de un comando que se cambia por el nombre del último jugador que ha escrito.
const ULTIMO: &str = "{ultimo}";
/// Lo máximo que se envía en una línea.
const LARGO_MAXIMO: usize = 400;
/// Tiempo mínimo entre dos envíos: mantener la tecla o un doble clic no repiten el comando.
const ENTRE_ENVIOS: Duration = Duration::from_millis(500);
/// Lo que tarda el juego en leer el portapapeles tras el Ctrl+V.
const ESPERA_PEGADO: Duration = Duration::from_millis(250);
/// Ancho lógico de la ventana de tarjetas.
const ANCHO_TARJETAS: f64 = 340.0;

#[derive(Deserialize)]
pub struct Comando {
    atajo: String,
    texto: String,
}

#[derive(Default)]
pub struct Chat {
    comandos: Mutex<Vec<(Shortcut, String)>>,
    ultimo: Mutex<Option<String>>,
    enviado: Mutex<Option<Instant>>,
    /// true mientras se usa el portapapeles para pegar en el chat.
    pegando: AtomicBool,
    /// Número de secuencia del portapapeles que dejó el último envío.
    secuencia: AtomicU32,
    /// true = las ofertas por whisper se muestran en tarjetas.
    activas: AtomicBool,
    tarjetas: Mutex<Tarjetas>,
}

#[derive(Default)]
struct Tarjetas {
    /// Alto lógico que pide la interfaz; 0 = no hay nada que mostrar.
    alto: f64,
    /// true = se enseñan aunque el juego no esté delante (ejemplo desde Ajustes).
    ejemplo: bool,
    visible: bool,
    /// Posición elegida por el usuario en cada monitor, relativa a su esquina.
    posiciones: Option<HashMap<String, (i32, i32)>>,
    sucias: bool,
    /// Última posición puesta por la app, para no confundirla con un arrastre.
    puesta: Option<(i32, i32)>,
}

impl Chat {
    /// true si el portapapeles lo ha cambiado este módulo: quien lo vigila no debe tomarlo por un item copiado.
    pub fn es_mio(&self, secuencia: u32) -> bool {
        self.pegando.load(Ordering::SeqCst) || self.secuencia.load(Ordering::SeqCst) == secuencia
    }

    /// Atajos de los comandos.
    pub fn atajos(&self) -> Vec<Shortcut> {
        self.comandos.lock().unwrap().iter().map(|(a, _)| *a).collect()
    }
}

/// Una sola línea imprimible: un salto de línea enviaría un segundo mensaje.
fn linea_valida(linea: &str) -> bool {
    !linea.trim().is_empty() && linea.chars().count() <= LARGO_MAXIMO && !linea.chars().any(char::is_control)
}

/// Pone el nombre del último jugador donde el comando lo pide. None = hace falta y nadie ha escrito todavía.
fn completar(texto: &str, ultimo: Option<&str>) -> Option<String> {
    if texto.contains(ULTIMO) {
        ultimo.map(|u| texto.replace(ULTIMO, u))
    } else {
        Some(texto.to_string())
    }
}

/// Lo que había en el portapapeles antes de usarlo para pegar.
enum Anterior {
    Texto(String),
    Archivos(Vec<PathBuf>),
    Imagen(arboard::ImageData<'static>),
}

impl Anterior {
    fn leer(app: &AppHandle) -> Option<Self> {
        if let Ok(texto) = app.clipboard().read_text() {
            return Some(Self::Texto(texto));
        }
        let mut portapapeles = arboard::Clipboard::new().ok()?;
        if let Ok(archivos) = portapapeles.get().file_list() {
            return Some(Self::Archivos(archivos));
        }
        portapapeles.get_image().ok().map(Self::Imagen)
    }

    fn devolver(self, app: &AppHandle) {
        let _ = match self {
            Self::Texto(texto) => app.clipboard().write_text(texto).map_err(|e| e.to_string()),
            Self::Archivos(archivos) => arboard::Clipboard::new().and_then(|mut p| p.set().file_list(&archivos)).map_err(|e| e.to_string()),
            Self::Imagen(imagen) => arboard::Clipboard::new().and_then(|mut p| p.set_image(imagen)).map_err(|e| e.to_string()),
        };
    }
}

/// Envía una línea al chat pegándola, como hacen las demás herramientas, y devuelve al portapapeles lo que había.
fn enviar(app: &AppHandle, linea: &str) -> Result<(), String> {
    if !linea_valida(linea) {
        return Err(tr!("El mensaje no es válido", "The message is not valid"));
    }
    if !sistema::juego_activo() {
        return Err(tr!("El juego no está delante", "The game is not the active window"));
    }
    let chat = app.state::<Chat>();
    {
        let mut enviado = chat.enviado.lock().unwrap();
        if enviado.is_some_and(|t| t.elapsed() < ENTRE_ENVIOS) {
            return Err(tr!("Espera un momento antes de enviar otro mensaje", "Wait a moment before sending another message"));
        }
        *enviado = Some(Instant::now());
    }
    let anterior = Anterior::leer(app);
    chat.pegando.store(true, Ordering::SeqCst);
    let mut resultado = app.clipboard().write_text(linea).map_err(|e| e.to_string());
    if resultado.is_ok() {
        let mia = sistema::secuencia_portapapeles();
        // Se comprueba otra vez justo antes: si el usuario ha cambiado de ventana, el texto acabaría en otro programa.
        if sistema::juego_activo() {
            sistema::pegar_en_chat(!linea.starts_with(['/', '@', '#', '$', '%', '&']));
            thread::sleep(ESPERA_PEGADO);
        } else {
            resultado = Err(tr!("El juego no está delante", "The game is not the active window"));
        }
        // Si mientras tanto el usuario ha copiado otra cosa, se respeta.
        if sistema::secuencia_portapapeles() == mia {
            if let Some(anterior) = anterior {
                anterior.devolver(app);
            }
            chat.secuencia.store(sistema::secuencia_portapapeles(), Ordering::SeqCst);
        }
    }
    chat.pegando.store(false, Ordering::SeqCst);
    resultado
}

/// Un clic del usuario en una tarjeta o en el botón ✉ de una oferta = una línea.
#[tauri::command]
pub async fn chat_enviar(app: AppHandle, linea: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || enviar(&app, &linea)).await.map_err(|e| e.to_string())?
}

/// Atajo pulsado: true si era de un comando de chat.
pub fn pulsado(app: &AppHandle, atajo: &Shortcut) -> bool {
    let chat = app.state::<Chat>();
    let texto = chat.comandos.lock().unwrap().iter().find(|(a, _)| a == atajo).map(|(_, t)| t.clone());
    let Some(texto) = texto else { return false };
    let linea = completar(&texto, chat.ultimo.lock().unwrap().as_deref());
    let app = app.clone();
    thread::spawn(move || match linea {
        Some(l) => {
            let _ = enviar(&app, &l);
        }
        // Nadie ha escrito todavía: no hay a quién enviarlo.
        None => sistema::pitido(),
    });
    true
}

/// Los atajos de comandos solo existen mientras el juego es la ventana activa.
pub fn sincronizar_comandos(app: &AppHandle) {
    let activo = sistema::juego_activo();
    let gs = app.global_shortcut();
    for (atajo, _) in app.state::<Chat>().comandos.lock().unwrap().iter() {
        match (activo, gs.is_registered(*atajo)) {
            (true, false) => {
                let _ = gs.register(*atajo);
            }
            (false, true) => {
                let _ = gs.unregister(*atajo);
            }
            _ => {}
        }
    }
}

#[tauri::command]
pub fn configurar_comandos(app: AppHandle, comandos: Vec<Comando>) -> Result<(), String> {
    let mut nuevos: Vec<(Shortcut, String)> = Vec::new();
    let ocupados: Vec<Shortcut> = {
        let estado = app.state::<Arc<Estado>>();
        let a = estado.atajos.lock().unwrap();
        let captura = estado.captura.lock().unwrap().0;
        [a.cerrar, a.principal, a.ultimo, a.analizar, captura].into_iter().flatten().collect()
    };
    for c in &comandos {
        let Some(atajo) = crate::leer_atajo(&c.atajo)? else { continue };
        if !linea_valida(&c.texto) {
            return Err(tr!("El mensaje no es válido", "The message is not valid"));
        }
        if ocupados.contains(&atajo) || nuevos.iter().any(|(a, _)| *a == atajo) {
            return Err(tr!("Dos acciones no pueden usar el mismo atajo", "Two actions can't use the same shortcut"));
        }
        nuevos.push((atajo, c.texto.clone()));
    }
    let anteriores = std::mem::replace(&mut *app.state::<Chat>().comandos.lock().unwrap(), nuevos);
    let gs = app.global_shortcut();
    for (a, _) in anteriores {
        if gs.is_registered(a) {
            let _ = gs.unregister(a);
        }
    }
    sincronizar_comandos(&app);
    crate::teclas::sincronizar(&app);
    Ok(())
}

// ---------------------------------------------------------------------------------------------------------------
// Registro del juego
// ---------------------------------------------------------------------------------------------------------------

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(tag = "tipo", rename_all = "lowercase")]
pub enum Evento {
    /// Whisper recibido o enviado con una oferta de compra.
    Oferta { recibida: bool, jugador: String, texto: String },
    /// Un jugador entra o sale de la zona en la que estás.
    Presencia { jugador: String, dentro: bool },
    /// Has cambiado de zona.
    Zona,
}

/// Lo que dice una línea del registro: quién ha escrito (para `{ultimo}`) y el evento que interesa a las tarjetas.
/// El resto de conversaciones no sale de aquí.
pub fn leer_linea(linea: &str) -> (Option<String>, Option<Evento>) {
    if linea.contains("] Generating level ") {
        return (None, Some(Evento::Zona));
    }
    let Some(mensaje) = linea.split_once("[INFO Client ").and_then(|(_, r)| r.split_once("] ")).map(|(_, m)| m.trim_end()) else {
        return (None, None);
    };
    if let Some(m) = mensaje.strip_prefix(": ") {
        for (final_, dentro) in [(" has joined the area.", true), (" has left the area.", false)] {
            if let Some(jugador) = m.strip_suffix(final_).filter(|j| es_nombre(j)) {
                return (None, Some(Evento::Presencia { jugador: jugador.to_string(), dentro }));
            }
        }
        return (None, None);
    }
    let (recibida, resto) = match (mensaje.strip_prefix("@From "), mensaje.strip_prefix("@To ")) {
        (Some(r), _) => (true, r),
        (_, Some(r)) => (false, r),
        _ => return (None, None),
    };
    let Some((autor, texto)) = resto.split_once(": ") else { return (None, None) };
    // El gremio va delante del nombre: «<ABC> Nombre».
    let jugador = autor.rsplit(' ').next().unwrap_or_default();
    if !es_nombre(jugador) {
        return (None, None);
    }
    let oferta = texto.contains("like to buy your");
    let evento = oferta.then(|| Evento::Oferta { recibida, jugador: jugador.to_string(), texto: texto.to_string() });
    (recibida.then(|| jugador.to_string()), evento)
}

fn es_nombre(t: &str) -> bool {
    !t.is_empty() && t.chars().count() <= 40 && !t.chars().any(|c| c.is_whitespace() || c.is_control() || "<>@/:".contains(c))
}

/// Lo escrito en el registro desde `desde`, hasta la última línea completa, y la posición por la que seguir.
fn leer_nuevo(f: &mut (impl Read + Seek), desde: u64) -> std::io::Result<(String, u64)> {
    /// Tras una pausa larga (equipo suspendido) no hace falta ponerse al día de todo.
    const MAXIMO: u64 = 1024 * 1024;
    let largo = f.seek(SeekFrom::End(0))?;
    // Más corto que antes: el juego lo ha empezado de nuevo.
    let desde = if largo < desde { 0 } else { desde }.max(largo.saturating_sub(MAXIMO));
    if largo == desde {
        return Ok((String::new(), desde));
    }
    f.seek(SeekFrom::Start(desde))?;
    let mut buf = Vec::new();
    f.take(MAXIMO).read_to_end(&mut buf)?;
    let fin = buf.iter().rposition(|b| *b == b'\n').map_or(0, |p| p + 1);
    Ok((String::from_utf8_lossy(&buf[..fin]).into_owned(), desde + fin as u64))
}

/// Sigue el registro mientras hagan falta las tarjetas o algún comando use `{ultimo}`.
pub fn vigilar(app: AppHandle) {
    thread::spawn(move || {
        let mut archivo: Option<(PathBuf, u64)> = None;
        let mut buscado: Option<Instant> = None;
        loop {
            thread::sleep(Duration::from_millis(400));
            guardar_si_cambiaron(&app);
            let chat = app.state::<Chat>();
            let tarjetas = chat.activas.load(Ordering::Relaxed);
            if !tarjetas && !chat.comandos.lock().unwrap().iter().any(|(_, t)| t.contains(ULTIMO)) {
                archivo = None;
                buscado = None;
                continue;
            }
            if buscado.is_none_or(|t| t.elapsed() > Duration::from_secs(15)) {
                buscado = Some(Instant::now());
                let ruta = registro::buscar_registro();
                if ruta.as_ref() != archivo.as_ref().map(|(r, _)| r) {
                    // Se empieza por el final: los mensajes de antes de abrir la app ya no cuentan.
                    archivo = ruta.and_then(|r| std::fs::metadata(&r).ok().map(|m| (r, m.len())));
                }
            }
            let Some((ruta, posicion)) = archivo.as_mut() else { continue };
            let Ok((texto, siguiente)) = File::open(&*ruta).and_then(|mut f| leer_nuevo(&mut f, *posicion)) else { continue };
            *posicion = siguiente;
            for linea in texto.lines() {
                let (autor, evento) = leer_linea(linea);
                if autor.is_some() {
                    *chat.ultimo.lock().unwrap() = autor;
                }
                if let Some(e) = evento.filter(|_| tarjetas) {
                    let _ = app.emit_to("tarjetas", "chat-evento", e);
                }
            }
        }
    });
}

// ---------------------------------------------------------------------------------------------------------------
// Ventana de tarjetas
// ---------------------------------------------------------------------------------------------------------------

fn ventana(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("tarjetas")
}

#[tauri::command]
pub fn configurar_tarjetas(app: AppHandle, activas: bool) {
    app.state::<Chat>().activas.store(activas, Ordering::Relaxed);
}

/// Aviso sonoro al recibir una oferta (opción del usuario).
#[tauri::command]
pub fn sonar_aviso() {
    sistema::pitido();
}

/// La interfaz dice cuánto ocupan las tarjetas: la ventana mide justo eso para no tapar el juego.
#[tauri::command]
pub fn ajustar_tarjetas(app: AppHandle, alto: f64, ejemplo: bool) {
    {
        let chat = app.state::<Chat>();
        let mut t = chat.tarjetas.lock().unwrap();
        t.alto = if alto > 0.0 { alto.clamp(30.0, 900.0) } else { 0.0 };
        t.ejemplo = ejemplo;
    }
    sincronizar_tarjetas(&app);
}

/// Muestra las tarjetas solo si hay alguna y el juego está delante.
pub fn sincronizar_tarjetas(app: &AppHandle) {
    let Some(v) = ventana(app) else { return };
    let chat = app.state::<Chat>();
    let (alto, ejemplo, visible) = {
        let t = chat.tarjetas.lock().unwrap();
        (t.alto, t.ejemplo, t.visible)
    };
    let mostrar = alto > 0.0 && (ejemplo || sistema::juego_activo());
    if !mostrar {
        if visible {
            chat.tarjetas.lock().unwrap().visible = false;
            let _ = v.hide();
            if let Some(h) = hwnd(&v) {
                sistema::ocultar(h);
            }
        }
        return;
    }
    let _ = v.set_size(Size::Logical(LogicalSize::new(ANCHO_TARJETAS, alto)));
    if visible {
        return;
    }
    colocar(app, &v);
    chat.tarjetas.lock().unwrap().visible = true;
    if let Some(h) = hwnd(&v) {
        sistema::no_activar(h, true);
        sistema::mostrar_sin_foco(h);
    } else {
        let _ = v.show();
    }
}

/// Donde las dejó el usuario en ese monitor o, si nunca las movió, arriba a la izquierda bajo los iconos del juego.
fn colocar(app: &AppHandle, v: &WebviewWindow) {
    let monitor = sistema::rect_juego_activo()
        .and_then(|(x, y, w, h)| app.monitor_from_point((x + w / 2) as f64, (y + h / 2) as f64).ok().flatten())
        .or_else(|| app.primary_monitor().ok().flatten());
    let Some(m) = monitor else { return };
    let (mx, my, mw, mh) = (m.position().x, m.position().y, m.size().width as i32, m.size().height as i32);
    let chat = app.state::<Chat>();
    let mut t = chat.tarjetas.lock().unwrap();
    let guardada = t.posiciones.get_or_insert_with(|| leer_posiciones(app)).get(&clave_monitor(&m)).copied();
    let (dx, dy) = guardada.unwrap_or((mw / 100, mh * 22 / 100));
    let ancho = (ANCHO_TARJETAS * m.scale_factor()) as i32;
    let (x, y) = (mx + dx.clamp(0, (mw - ancho).max(0)), my + dy.clamp(0, (mh - 60).max(0)));
    t.puesta = Some((x, y));
    // Sin el candado: Windows avisa del movimiento en esta misma llamada.
    drop(t);
    let _ = v.set_position(PhysicalPosition::new(x, y));
}

/// El usuario ha arrastrado la ventana.
pub fn movida(app: &AppHandle, x: i32, y: i32) {
    let Some(m) = ventana(app).and_then(|v| v.current_monitor().ok().flatten()) else { return };
    let chat = app.state::<Chat>();
    let mut t = chat.tarjetas.lock().unwrap();
    if !t.visible || t.puesta == Some((x, y)) {
        return;
    }
    t.puesta = None;
    t.sucias = true;
    let relativa = (x - m.position().x, y - m.position().y);
    t.posiciones.get_or_insert_with(HashMap::new).insert(clave_monitor(&m), relativa);
}

fn ruta_posiciones(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("posicion-tarjetas.json"))
}

fn leer_posiciones(app: &AppHandle) -> HashMap<String, (i32, i32)> {
    ruta_posiciones(app).and_then(|r| std::fs::read_to_string(r).ok()).and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

fn guardar_si_cambiaron(app: &AppHandle) {
    let chat = app.state::<Chat>();
    let copia = {
        let mut t = chat.tarjetas.lock().unwrap();
        if !std::mem::take(&mut t.sucias) {
            return;
        }
        t.posiciones.clone()
    };
    let (Some(ruta), Some(mapa)) = (ruta_posiciones(app), copia) else { return };
    if let Some(dir) = ruta.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    if let Ok(json) = serde_json::to_string_pretty(&mapa) {
        let _ = std::fs::write(ruta, json);
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use std::io::Cursor;

    const PRE: &str = "2026/12/22 14:01:22 123456 3ef2336d [INFO Client 3660] ";

    fn leer(m: &str) -> (Option<String>, Option<Evento>) {
        leer_linea(&format!("{PRE}{m}\r"))
    }

    #[test]
    fn reconoce_ofertas_recibidas_y_enviadas() {
        let t = "Hi, I would like to buy your Dusk Loop Ring listed for 2 divine in Standard (stash tab \"a: b\"; position: left 4, top 7)";
        let (ultimo, e) = leer(&format!("@From <GLD> Comprador: {t}"));
        assert_eq!(ultimo.as_deref(), Some("Comprador"));
        assert_eq!(e, Some(Evento::Oferta { recibida: true, jugador: "Comprador".into(), texto: t.into() }));
        let (ultimo, e) = leer(&format!("@To Vendedor: {t}"));
        assert_eq!(ultimo, None);
        assert_eq!(e, Some(Evento::Oferta { recibida: false, jugador: "Vendedor".into(), texto: t.into() }));
    }

    #[test]
    fn otras_conversaciones_no_salen_del_registro() {
        assert_eq!(leer("@From Amigo: hola, ¿jugamos?"), (Some("Amigo".into()), None));
        assert_eq!(leer("#Global: @From Falso: Hi, I would like to buy your ring"), (None, None));
        assert_eq!(leer("$Alguien: Hi, I would like to buy your ring"), (None, None));
        assert_eq!(leer_linea("sin formato"), (None, None));
    }

    #[test]
    fn reconoce_quien_entra_y_el_cambio_de_zona() {
        assert_eq!(leer(": Comprador has joined the area.").1, Some(Evento::Presencia { jugador: "Comprador".into(), dentro: true }));
        assert_eq!(leer(": Comprador has left the area.").1, Some(Evento::Presencia { jugador: "Comprador".into(), dentro: false }));
        assert_eq!(leer("#Pepe: Comprador has joined the area."), (None, None));
        let zona = "2026/12/22 14:01:22 1 a [DEBUG Client 3660] Generating level 65 area \"HideoutShoreline\" with seed 1";
        assert_eq!(leer_linea(zona).1, Some(Evento::Zona));
    }

    #[test]
    fn solo_se_envia_una_linea() {
        assert!(linea_valida("/hideout") && linea_valida("@Ñandú ¡gracias!"));
        assert!(!linea_valida("  ") && !linea_valida("/kick A\n/leave") && !linea_valida(&"a".repeat(LARGO_MAXIMO + 1)));
    }

    #[test]
    fn completa_el_ultimo_jugador() {
        assert_eq!(completar("/invite {ultimo}", Some("Ana")).as_deref(), Some("/invite Ana"));
        assert_eq!(completar("/invite {ultimo}", None), None);
        assert_eq!(completar("/hideout", None).as_deref(), Some("/hideout"));
    }

    #[test]
    fn lee_solo_lineas_completas_y_aguanta_un_registro_nuevo() {
        let mut f = Cursor::new(b"uno\ndos\ntr".to_vec());
        assert_eq!(leer_nuevo(&mut f, 4).unwrap(), ("dos\n".into(), 8));
        assert_eq!(leer_nuevo(&mut f, 8).unwrap(), (String::new(), 8));
        let mut f = Cursor::new(b"uno\ndos\ntres\n".to_vec());
        assert_eq!(leer_nuevo(&mut f, 8).unwrap(), ("tres\n".into(), 13));
        assert_eq!(leer_nuevo(&mut f, 900).unwrap().1, 13);
    }
}
