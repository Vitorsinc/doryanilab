//! Acceso a la red para la interfaz. Solo deja hablar con poe.ninja, poe2economy, poe2scout y la API de trade2 de GGG,
//! pone un User-Agent identificable, guarda en caché las respuestas que cambian poco y respeta los
//! límites de peticiones de GGG (ver `limites.rs`).

use crate::limites::Limites;
use crate::{sistema, tr};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use serde_json::Value;
use tauri::Manager;

pub const USER_AGENT: &str = concat!(
    "doryanilab/",
    env!("CARGO_PKG_VERSION"),
    " (overlay de precios PoE2; github.com/Vitorsinc/doryanilab)"
);

#[derive(Serialize, Clone)]
pub struct RespuestaHttp {
    estado: u16,
    cuerpo: Value,
    cache: bool,
}

pub struct Red {
    cliente: reqwest::Client,
    cache: Mutex<HashMap<String, (Instant, RespuestaHttp)>>,
    /// Peticiones hechas al trade y bloqueos de GGG.
    limites: Mutex<Limites>,
    /// Dónde se guardan, para que no se olviden al cerrar la app.
    archivo_limites: Mutex<Option<PathBuf>>,
    /// Cookie opcional POESESSID: solo va en «Buscar mejora» y en un precio rechazado por complejo (ver `lleva_sesion`).
    poesessid: Mutex<Option<String>>,
    /// true si el trade ha contestado al POESESSID guardado como si no hubiera sesión: ha caducado o no es válido.
    poesessid_caducado: AtomicBool,
}

impl Red {
    pub fn new() -> Self {
        let cliente = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .timeout(Duration::from_secs(20))
            .build()
            .expect("no se pudo crear el cliente HTTP");
        Self {
            cliente,
            cache: Mutex::default(),
            limites: Mutex::default(),
            archivo_limites: Mutex::default(),
            poesessid: Mutex::default(),
            poesessid_caducado: AtomicBool::new(false),
        }
    }

    /// Carga el POESESSID guardado en disco (si existe y es válido).
    pub fn cargar_poesessid(&self, app: &tauri::AppHandle) {
        let Some(carpeta) = carpeta_poesessid(app) else { return };
        *self.poesessid.lock().unwrap() = leer_poesessid(&carpeta);
    }

    /// Recupera las peticiones y los bloqueos del trade de la última vez que se abrió la app.
    pub fn cargar_limites(&self, app: &tauri::AppHandle) {
        let Ok(carpeta) = app.path().app_config_dir() else { return };
        let ruta = carpeta.join(LIMITES_TRADE);
        if let Ok(texto) = fs::read_to_string(&ruta) {
            *self.limites.lock().unwrap() = Limites::leer(&texto, ahora_ms());
        }
        *self.archivo_limites.lock().unwrap() = Some(ruta);
    }

    /// Si no se puede escribir, se sigue contando en memoria.
    fn guardar_limites(&self, limites: &Limites) {
        let Some(ruta) = self.archivo_limites.lock().unwrap().clone() else { return };
        let Ok(texto) = serde_json::to_string(limites) else { return };
        let nuevo = ruta.with_extension("tmp");
        if ruta.parent().is_some_and(|c| fs::create_dir_all(c).is_ok()) && fs::write(&nuevo, texto).is_ok() {
            let _ = fs::rename(nuevo, ruta);
        }
    }

    /// Descarga texto plano de una URL ya validada (p. ej. `pobb.in/<id>/raw` o `pastebin.com/raw/<id>`), sin cookies
    /// y con tope de tamaño.
    pub async fn descargar_texto(&self, url: &str, max_bytes: usize) -> Result<String, String> {
        let resp = self
            .cliente
            .get(url)
            .header("Accept", "text/plain")
            .send()
            .await
            .map_err(|e| tr!("No se pudo descargar el enlace: {e}", "Couldn't download the link: {e}"))?;
        let estado = resp.status();
        if !estado.is_success() {
            return Err(tr!(
                "El enlace devolvió un error ({}) — comprueba que existe y es público",
                "The link returned an error ({}) — check that it exists and is public",
                estado.as_u16()
            ));
        }
        if resp.content_length().is_some_and(|n| n as usize > max_bytes) {
            return Err(tr!("El archivo del enlace es demasiado grande", "The file at that link is too large"));
        }
        let bytes = resp.bytes().await.map_err(|e| tr!("Error leyendo el enlace: {e}", "Error reading the link: {e}"))?;
        if bytes.len() > max_bytes {
            return Err(tr!("El archivo del enlace es demasiado grande", "The file at that link is too large"));
        }
        String::from_utf8(bytes.to_vec()).map_err(|_| tr!("El enlace no contiene un código de PoB2 válido", "The link doesn't contain a valid PoB2 code"))
    }

    /// Una búsqueda sin poder pedir después sus anuncios se gasta para nada: si el detalle está en pausa, no se envía.
    fn detalle_disponible(&self, sesion: bool) -> Result<(), String> {
        let ms = self.limites.lock().unwrap().espera("fetch", sesion, ahora_ms());
        if Duration::from_millis(ms) <= ESPERA_MAXIMA { Ok(()) } else { Err(aviso_espera(ms)) }
    }

    /// Espera el turno de una petición al trade. Si falta mucho, da error en vez de dejar la búsqueda colgada.
    async fn esperar_turno(&self, grupo: &str, sesion: bool) -> Result<(), String> {
        let tope = Instant::now() + ESPERA_MAXIMA;
        loop {
            let resultado = self.limites.lock().unwrap().pedir(grupo, sesion, ahora_ms());
            let Err(ms) = resultado else { return Ok(()) };
            let espera = Duration::from_millis(ms);
            if Instant::now() + espera > tope {
                return Err(aviso_espera(ms));
            }
            tokio::time::sleep(espera).await;
        }
    }
}

fn aviso_espera(ms: u64) -> String {
    let s = ms.div_ceil(1000);
    tr!("Límite de peticiones del trade: espera {s} s", "Trade request limit: wait {s} s")
}

const LIMITES_TRADE: &str = "limites-trade.json";
/// Lo que se espera sin avisar: algo más que el periodo corto de las búsquedas (10 s).
const ESPERA_MAXIMA: Duration = Duration::from_secs(12);

fn ahora_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

/// POESESSID cifrado con la cuenta de Windows del usuario.
const POESESSID_CIFRADO: &str = "poesessid.bin";
/// Donde lo guardaban sin cifrar las primeras versiones de prueba. Al arrancar se cifra y se borra.
const POESESSID_EN_CLARO: &str = "poesessid.txt";

fn carpeta_poesessid(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok()
}

fn leer_cifrado(carpeta: &Path) -> Option<String> {
    let datos = sistema::descifrar(&fs::read(carpeta.join(POESESSID_CIFRADO)).ok()?)?;
    validar_poesessid(std::str::from_utf8(&datos).ok()?).ok()
}

/// Lee el POESESSID guardado. Si queda uno sin cifrar, lo cifra, y solo lo borra cuando el cifrado ya se puede leer.
fn leer_poesessid(carpeta: &Path) -> Option<String> {
    let en_claro = carpeta.join(POESESSID_EN_CLARO);
    if let Some(sid) = leer_cifrado(carpeta) {
        let _ = fs::remove_file(en_claro);
        return Some(sid);
    }
    let sid = validar_poesessid(&fs::read_to_string(en_claro).ok()?).ok()?;
    let _ = escribir_poesessid(carpeta, &sid);
    Some(sid)
}

fn escribir_poesessid(carpeta: &Path, sid: &str) -> Result<(), String> {
    let cifrado = sistema::cifrar(sid.as_bytes())
        .ok_or_else(|| tr!("Windows no ha podido cifrar el POESESSID: no se ha guardado.", "Windows couldn't encrypt the POESESSID: it wasn't saved."))?;
    fs::create_dir_all(carpeta).map_err(|e| tr!("No se pudo crear la carpeta: {e}", "Could not create folder: {e}"))?;
    fs::write(carpeta.join(POESESSID_CIFRADO), cifrado).map_err(|e| tr!("No se pudo guardar el POESESSID: {e}", "Could not save POESESSID: {e}"))?;
    if leer_cifrado(carpeta).as_deref() == Some(sid) {
        borrar_si_existe(&carpeta.join(POESESSID_EN_CLARO))?;
    }
    Ok(())
}

fn borrar_si_existe(ruta: &Path) -> Result<(), String> {
    match fs::remove_file(ruta) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(tr!("No se pudo borrar el POESESSID: {e}", "Could not delete POESESSID: {e}")),
        _ => Ok(()),
    }
}

/// Limpia y valida un POESESSID antes de guardarlo o enviarlo como cabecera Cookie.
pub fn validar_poesessid(raw: &str) -> Result<String, String> {
    let s = raw.trim();
    let s = s
        .strip_prefix("POESESSID=")
        .or_else(|| s.strip_prefix("poesessid="))
        .unwrap_or(s)
        .trim();
    if s.len() < 16 || s.len() > 128 || !s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') {
        return Err(tr!(
            "El POESESSID no parece válido (solo letras y números, sin espacios).",
            "POESESSID doesn't look valid (letters and numbers only, no spaces)."
        ));
    }
    Ok(s.to_string())
}

#[tauri::command]
pub fn poesessid_estado(red: tauri::State<'_, Red>) -> &'static str {
    if red.poesessid.lock().unwrap().is_none() {
        "no"
    } else if red.poesessid_caducado.load(Ordering::SeqCst) {
        "caducado"
    } else {
        "guardado"
    }
}

#[tauri::command]
pub fn poesessid_guardar(app: tauri::AppHandle, red: tauri::State<'_, Red>, valor: String) -> Result<(), String> {
    let limpio = validar_poesessid(&valor)?;
    let carpeta = carpeta_poesessid(&app).ok_or_else(|| tr!("No se encontró la carpeta de configuración.", "Config folder not found."))?;
    escribir_poesessid(&carpeta, &limpio)?;
    *red.poesessid.lock().unwrap() = Some(limpio);
    red.poesessid_caducado.store(false, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub fn poesessid_borrar(app: tauri::AppHandle, red: tauri::State<'_, Red>) -> Result<(), String> {
    *red.poesessid.lock().unwrap() = None;
    red.poesessid_caducado.store(false, Ordering::SeqCst);
    let Some(carpeta) = carpeta_poesessid(&app) else { return Ok(()) };
    // Se intentan los dos aunque falle el primero.
    let cifrado = borrar_si_existe(&carpeta.join(POESESSID_CIFRADO));
    borrar_si_existe(&carpeta.join(POESESSID_EN_CLARO)).and(cifrado)
}

/// Cuánto tiempo se guarda cada respuesta en caché (None = no se guarda).
fn duracion_cache(url: &str) -> Option<Duration> {
    if url.starts_with("https://poe.ninja/") {
        // poe.ninja actualiza los datos de PoE2 más o menos cada hora y pide no pedirlos más a menudo.
        Some(Duration::from_secs(15 * 60))
    } else if url.starts_with("https://poe2economy.com/data/v1/") {
        // POE 2 Economy actualiza prices.json cada ~15 min y pide no descargarlo más de una vez cada 5 min.
        Some(Duration::from_secs(15 * 60))
    } else if url.starts_with("https://api.poe2scout.com/") {
        // El histórico cambia una vez al día y la lista de objetos, casi nunca.
        Some(Duration::from_secs(3 * 3600))
    } else if url.contains("/api/trade2/data/") {
        Some(Duration::from_secs(6 * 3600))
    } else {
        None
    }
}

/// Grupo de límites del trade al que pertenece una URL (GGG aplica límites distintos a cada uno).
fn grupo_trade(url: &str) -> Option<&'static str> {
    if url.contains("/api/trade2/search/") {
        Some("search")
    } else if url.contains("/api/trade2/fetch/") {
        Some("fetch")
    } else if url.contains("/api/trade2/exchange/") {
        Some("exchange")
    } else if url.contains("/api/trade2/") {
        Some("data")
    } else {
        None
    }
}

/// Se mira la dirección ya resuelta: con `..` una que empieza bien puede acabar en otra parte de la web.
fn permitida(url: &str) -> bool {
    let Ok(u) = reqwest::Url::parse(url) else { return false };
    let ruta = u.path();
    u.scheme() == "https"
        && u.port().is_none()
        && match u.host_str() {
            Some("poe.ninja") => ruta.starts_with("/poe2/api/"),
            Some("poe2economy.com") => ruta.starts_with("/data/v1/"),
            Some("api.poe2scout.com") => ruta.starts_with("/poe2/Leagues/"),
            Some("www.pathofexile.com") => ruta.starts_with("/api/trade2/"),
            _ => false,
        }
}

/// Peticiones que pueden llevar el POESESSID, si además lo pide quien llama: buscar y ver el detalle de lo encontrado.
fn lleva_sesion(url: &str) -> bool {
    // Con la dirección resuelta y su dominio: la cookie no puede salir de pathofexile.com.
    permitida(url)
        && reqwest::Url::parse(url).is_ok_and(|u| {
            u.host_str() == Some("www.pathofexile.com")
                && ["/api/trade2/search/", "/api/trade2/fetch/"].iter().any(|r| u.path().starts_with(r))
        })
}

/// Sin sesión válida, el trade rechaza las búsquedas ponderadas y propone iniciar sesión.
fn pide_iniciar_sesion(estado: u16, cuerpo: &Value) -> bool {
    estado == 401 || (estado != 200 && cuerpo["error"]["message"].as_str().is_some_and(|m| m.to_ascii_lowercase().contains("logging in")))
}

#[derive(Serialize)]
pub struct EstadoLimites {
    /// Peticiones de búsqueda libres en la ventana más ajustada (None si aún no se ha buscado).
    restantes: Option<u64>,
    maximo: Option<u64>,
    periodo: Option<u64>,
    /// Segundos hasta poder buscar otra vez (0 si se puede, o si la espera es tan corta que la hace la app).
    bloqueado: u64,
    /// Queda poco: se avisa y no se busca solo al analizar un item.
    poco: bool,
}

/// Cuántas búsquedas del trade quedan, contando todas las de la app.
#[tauri::command]
pub fn trade_limites(red: tauri::State<'_, Red>) -> EstadoLimites {
    let ahora = ahora_ms();
    let limites = red.limites.lock().unwrap();
    // Sin anuncios no hay precios: la pausa del detalle también detiene las búsquedas.
    let espera = limites.espera("search", false, ahora).max(limites.espera("fetch", false, ahora));
    let bloqueado = if Duration::from_millis(espera) > ESPERA_MAXIMA { espera.div_ceil(1000) } else { 0 };
    let cupo = limites.cupo("search", ahora);
    EstadoLimites { restantes: cupo.map(|c| c.0), maximo: cupo.map(|c| c.1), periodo: cupo.map(|c| c.2), bloqueado, poco: limites.poco("search", ahora) }
}

#[tauri::command]
pub async fn http_json(
    red: tauri::State<'_, Red>,
    metodo: String,
    url: String,
    cuerpo: Option<Value>,
    con_sesion: Option<bool>,
) -> Result<RespuestaHttp, String> {
    if !permitida(&url) {
        crate::logs::warn("rust/red", &format!("URL bloqueada: {url}"));
        return Err(tr!("URL no permitida: {url}", "URL not allowed: {url}"));
    }
    let es_get = metodo.eq_ignore_ascii_case("GET");
    let clave_cache = duracion_cache(&url).filter(|_| es_get).map(|d| (url.clone(), d));

    if let Some((clave, dur)) = &clave_cache {
        if let Some((cuando, r)) = red.cache.lock().unwrap().get(clave) {
            if cuando.elapsed() < *dur {
                return Ok(RespuestaHttp { cache: true, ..r.clone() });
            }
        }
    }

    let grupo = grupo_trade(&url);
    let sesion = if con_sesion == Some(true) && lleva_sesion(&url) { red.poesessid.lock().unwrap().clone() } else { None };
    if let Some(g) = grupo {
        let turno = match if g == "search" { red.detalle_disponible(sesion.is_some()) } else { Ok(()) } {
            Ok(()) => red.esperar_turno(g, sesion.is_some()).await,
            e => e,
        };
        if let Err(err) = turno {
            crate::logs::warn("rust/red", &format!("Límite de peticiones ({metodo} {url}): {err}"));
            return Err(err);
        }
    }

    let mut peticion = if es_get {
        red.cliente.get(&url)
    } else {
        red.cliente.post(&url).json(&cuerpo.unwrap_or(Value::Null))
    };
    if let Some(sid) = &sesion {
        peticion = peticion.header("Cookie", format!("POESESSID={sid}"));
    }
    let resp = peticion.header("Accept", "application/json").send().await.map_err(|e| {
        crate::logs::error("rust/red", &format!("Error de red ({metodo} {url}): {e}"));
        tr!("Error de red: {e}", "Network error: {e}")
    })?;
    let estado = resp.status().as_u16();
    if estado >= 400 {
        crate::logs::warn("rust/red", &format!("HTTP {estado} ({metodo} {url})"));
    } else {
        crate::logs::debug("rust/red", &format!("HTTP {estado} ({metodo} {url})"));
    }

    if let Some(g) = grupo {
        let mut limites = red.limites.lock().unwrap();
        limites.respuesta(g, sesion.is_some(), resp.headers(), estado, ahora_ms());
        red.guardar_limites(&limites);
    }

    let texto = resp.text().await.map_err(|e| {
        crate::logs::error("rust/red", &format!("Error leyendo respuesta ({metodo} {url}): {e}"));
        tr!("Error leyendo la respuesta: {e}", "Error reading the response: {e}")
    })?;
    let cuerpo = serde_json::from_str(&texto).unwrap_or(Value::String(texto));
    // Si mientras tanto se ha guardado otro, esta respuesta no dice nada de él.
    if sesion.is_some() && pide_iniciar_sesion(estado, &cuerpo) && *red.poesessid.lock().unwrap() == sesion {
        crate::logs::warn("rust/red", "POESESSID caducado o rechazado por trade2");
        red.poesessid_caducado.store(true, Ordering::SeqCst);
    }
    let r = RespuestaHttp { estado, cuerpo, cache: false };
    if estado == 200 {
        if let Some((clave, _)) = clave_cache {
            red.cache.lock().unwrap().insert(clave, (Instant::now(), r.clone()));
        }
    }
    Ok(r)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn solo_hosts_permitidos() {
        assert!(permitida("https://poe.ninja/poe2/api/economy/leagues"));
        assert!(permitida("https://api.poe2scout.com/poe2/Leagues/X/Items"));
        assert!(!permitida("https://api.poe2scout.com/health/live"));
        assert!(!lleva_sesion("https://api.poe2scout.com/poe2/Leagues/X/Items"));
        assert!(permitida("https://www.pathofexile.com/api/trade2/search/poe2/X"));
        assert!(permitida("https://www.pathofexile.com/api/trade2/exchange/poe2/X"));
        assert_eq!(grupo_trade("https://www.pathofexile.com/api/trade2/exchange/poe2/X"), Some("exchange"));
        assert!(!permitida("https://www.pathofexile.com/api/profile"));
        assert!(!permitida("https://poe.ninja.evil.com/poe2/api/"));
        assert!(!permitida("https://www.pathofexile.com/api/trade2/../profile"));
        assert!(!permitida("https://www.pathofexile.com/api/trade2/%2e%2e/profile"));
        assert!(!permitida("https://www.pathofexile.com@evil.com/api/trade2/search/"));
        assert!(!permitida("http://www.pathofexile.com/api/trade2/search/poe2/X"));
        assert!(permitida("https://poe2economy.com/data/v1/leagues.json"));
        assert!(permitida("https://poe2economy.com/data/v1/conquerors-of-wraeclast/prices.json"));
        assert!(!permitida("https://poe2economy.com/economy/currency/"));
        assert!(!permitida("https://poe2economy.com/data/v1/../economy/currency/"));
    }

    #[test]
    fn el_poesessid_solo_va_en_busquedas_y_su_detalle() {
        assert!(lleva_sesion("https://www.pathofexile.com/api/trade2/search/poe2/X"));
        assert!(lleva_sesion("https://www.pathofexile.com/api/trade2/fetch/a,b?query=q"));
        assert!(!lleva_sesion("https://www.pathofexile.com/api/trade2/data/stats"));
        assert!(!lleva_sesion("https://www.pathofexile.com/api/trade2/exchange/poe2/X"));
        assert!(!lleva_sesion("https://poe.ninja/poe2/api/trade2/search/"));
        assert!(!lleva_sesion("https://www.pathofexile.com/api/trade2/search/../../profile"));
    }

    #[test]
    fn reconoce_un_poesessid_caducado() {
        let error = |m: &str| serde_json::json!({ "error": { "code": 2, "message": m } });
        assert!(pide_iniciar_sesion(400, &error("Query is too complex. Logging in will increase this limit")));
        assert!(pide_iniciar_sesion(401, &Value::Null));
        assert!(!pide_iniciar_sesion(400, &error("Query is too complex.")));
        assert!(!pide_iniciar_sesion(429, &error("Rate limit exceeded")));
        assert!(!pide_iniciar_sesion(200, &Value::Null));
    }

    #[test]
    fn valida_y_limpia_poesessid() {
        assert_eq!(validar_poesessid("  0123456789abcdef0123456789abcdef  ").unwrap(), "0123456789abcdef0123456789abcdef");
        assert_eq!(validar_poesessid("POESESSID=0123456789abcdef").unwrap(), "0123456789abcdef");
        assert!(validar_poesessid("").is_err());
        assert!(validar_poesessid("corto").is_err());
        assert!(validar_poesessid("0123456789abcdef; otro=1").is_err());
        assert!(validar_poesessid("0123456789abcdef\r\nX-Test: 1").is_err());
    }

    #[cfg(windows)]
    #[test]
    fn el_poesessid_se_guarda_cifrado_y_el_que_estaba_en_claro_se_convierte() {
        const SID: &str = "0123456789abcdef0123456789abcdef";
        let carpeta = std::env::temp_dir().join(format!("omp-poesessid-{}", std::process::id()));
        let _ = fs::remove_dir_all(&carpeta);
        let (bin, txt) = (carpeta.join(POESESSID_CIFRADO), carpeta.join(POESESSID_EN_CLARO));
        assert_eq!(leer_poesessid(&carpeta), None);

        escribir_poesessid(&carpeta, SID).unwrap();
        assert!(!fs::read(&bin).unwrap().windows(SID.len()).any(|v| v == SID.as_bytes()), "no puede quedar en claro");
        assert_eq!(leer_poesessid(&carpeta).as_deref(), Some(SID));

        // Uno guardado sin cifrar por una versión anterior.
        fs::remove_file(&bin).unwrap();
        fs::write(&txt, SID).unwrap();
        assert_eq!(leer_poesessid(&carpeta).as_deref(), Some(SID));
        assert!(bin.exists() && !txt.exists());
        assert_eq!(leer_poesessid(&carpeta).as_deref(), Some(SID));

        // Dañado o de otra cuenta de Windows: como si no hubiera ninguno.
        fs::write(&bin, b"no es un cifrado").unwrap();
        assert_eq!(leer_poesessid(&carpeta), None);
        fs::remove_dir_all(&carpeta).unwrap();
    }
}
