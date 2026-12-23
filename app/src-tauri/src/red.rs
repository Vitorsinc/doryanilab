//! Acceso a la red para la interfaz. Solo deja hablar con poe.ninja y con la API de trade2 de GGG,
//! pone un User-Agent identificable, guarda en caché las respuestas que cambian poco y respeta los
//! límites de peticiones que anuncia GGG (`X-Rate-Limit-*` y `Retry-After`).

use crate::{sistema, tr};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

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
    /// Hasta cuándo no se puede volver a llamar a cada grupo de endpoints del trade.
    bloqueos: Mutex<HashMap<&'static str, Instant>>,
    /// Último cupo visto por grupo: (restantes, máximo, periodo s, cuándo se vio) de la ventana más ajustada.
    cupos: Mutex<HashMap<&'static str, (u64, u64, u64, Instant)>>,
    /// Cookie opcional POESESSID: solo va en las búsquedas ponderadas de «Buscar mejora» (ver `lleva_sesion`).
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
            bloqueos: Mutex::default(),
            cupos: Mutex::default(),
            poesessid: Mutex::default(),
            poesessid_caducado: AtomicBool::new(false),
        }
    }

    /// Carga el POESESSID guardado en disco (si existe y es válido).
    pub fn cargar_poesessid(&self, app: &tauri::AppHandle) {
        let Some(carpeta) = carpeta_poesessid(app) else { return };
        *self.poesessid.lock().unwrap() = leer_poesessid(&carpeta);
    }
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

/// Lee las cabeceras de límites de GGG y devuelve cuánto hay que esperar antes de la próxima petición.
///
/// `X-Rate-Limit-Ip: 8:10:60,15:60:120` son reglas `peticiones:periodo:penalización` y
/// `X-Rate-Limit-Ip-State: 3:10:0,5:60:0` el estado `peticiones:periodo:penalización activa`.
pub fn espera_por_limites(cabeceras: &reqwest::header::HeaderMap, estado: u16) -> Option<Duration> {
    let mut espera = 0u64;
    if estado == 429 {
        if let Some(s) = cabeceras.get("retry-after").and_then(|v| v.to_str().ok()).and_then(|v| v.trim().parse::<u64>().ok()) {
            espera = espera.max(s);
        } else {
            espera = espera.max(60);
        }
    }
    let reglas = cabeceras
        .get("x-rate-limit-rules")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();
    for regla in reglas.split(',').map(str::trim).filter(|r| !r.is_empty()) {
        let limite = cabeceras.get(format!("x-rate-limit-{}", regla.to_lowercase())).and_then(|v| v.to_str().ok());
        let estado_regla = cabeceras.get(format!("x-rate-limit-{}-state", regla.to_lowercase())).and_then(|v| v.to_str().ok());
        let (Some(limite), Some(estado_regla)) = (limite, estado_regla) else { continue };
        espera = espera.max(calcular_espera(limite, estado_regla));
    }
    (espera > 0).then(|| Duration::from_secs(espera))
}

/// Ventana con menos peticiones libres según las cabeceras: (restantes, máximo, periodo).
pub fn cupo_mas_ajustado(cabeceras: &reqwest::header::HeaderMap) -> Option<(u64, u64, u64)> {
    let reglas = cabeceras.get("x-rate-limit-rules")?.to_str().ok()?.to_string();
    let mut mejor: Option<(u64, u64, u64)> = None;
    for regla in reglas.split(',').map(str::trim).filter(|r| !r.is_empty()) {
        let limite = cabeceras.get(format!("x-rate-limit-{}", regla.to_lowercase())).and_then(|v| v.to_str().ok());
        let estado = cabeceras.get(format!("x-rate-limit-{}-state", regla.to_lowercase())).and_then(|v| v.to_str().ok());
        let (Some(limite), Some(estado)) = (limite, estado) else { continue };
        for (l, e) in limite.split(',').zip(estado.split(',')) {
            let (Some((max, periodo, _)), Some((hechas, _, _))) = (tripleta(l), tripleta(e)) else { continue };
            let libres = max.saturating_sub(hechas);
            // Proporción libre más baja (libres/máx), comparada sin dividir.
            if mejor.map_or(true, |(r, m, _)| libres * m < r * max) {
                mejor = Some((libres, max, periodo));
            }
        }
    }
    mejor
}

#[derive(Serialize)]
pub struct EstadoLimites {
    /// Peticiones de búsqueda libres en la ventana más ajustada (None si aún no se ha buscado).
    restantes: Option<u64>,
    maximo: Option<u64>,
    periodo: Option<u64>,
    /// Segundos de bloqueo que quedan (penalización o cupo agotado).
    bloqueado: u64,
}

/// Estado del límite de búsquedas del trade, a partir de las últimas cabeceras recibidas.
#[tauri::command]
pub fn trade_limites(red: tauri::State<'_, Red>) -> EstadoLimites {
    let ahora = Instant::now();
    let bloqueado = red.bloqueos.lock().unwrap().get("search").filter(|h| **h > ahora).map_or(0, |h| (*h - ahora).as_secs() + 1);
    let cupo = red.cupos.lock().unwrap().get("search").copied();
    match cupo {
        Some((libres, max, periodo, visto)) => {
            // Pasada la ventana, el cupo vuelve a estar completo.
            let libres = if visto.elapsed().as_secs() >= periodo { max } else { libres };
            EstadoLimites { restantes: Some(libres), maximo: Some(max), periodo: Some(periodo), bloqueado }
        }
        None => EstadoLimites { restantes: None, maximo: None, periodo: None, bloqueado },
    }
}

fn tripleta(s: &str) -> Option<(u64, u64, u64)> {
    let mut p = s.trim().split(':').map(|x| x.parse::<u64>().ok());
    Some((p.next()??, p.next()??, p.next()??))
}

fn calcular_espera(limite: &str, estado: &str) -> u64 {
    let mut espera = 0;
    for (l, e) in limite.split(',').zip(estado.split(',')) {
        let (Some((max, periodo, _)), Some((hechas, _, penal))) = (tripleta(l), tripleta(e)) else { continue };
        if penal > 0 {
            espera = espera.max(penal);
        } else if hechas >= max {
            // Ya se ha gastado el cupo de esta ventana: se espera la ventana completa, por prudencia.
            espera = espera.max(periodo);
        }
    }
    espera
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
    if let Some(g) = grupo {
        if let Some(hasta) = red.bloqueos.lock().unwrap().get(g) {
            let ahora = Instant::now();
            if *hasta > ahora {
                let s = (*hasta - ahora).as_secs() + 1;
                return Err(tr!("Límite de peticiones del trade: espera {s} s", "Trade request limit: wait {s} s"));
            }
        }
    }

    let mut peticion = if es_get {
        red.cliente.get(&url)
    } else {
        red.cliente.post(&url).json(&cuerpo.unwrap_or(Value::Null))
    };
    let sesion = if con_sesion == Some(true) && lleva_sesion(&url) { red.poesessid.lock().unwrap().clone() } else { None };
    if let Some(sid) = &sesion {
        peticion = peticion.header("Cookie", format!("POESESSID={sid}"));
    }
    let resp = peticion.header("Accept", "application/json").send().await.map_err(|e| tr!("Error de red: {e}", "Network error: {e}"))?;
    let estado = resp.status().as_u16();

    if let Some(g) = grupo {
        if let Some(espera) = espera_por_limites(resp.headers(), estado) {
            red.bloqueos.lock().unwrap().insert(g, Instant::now() + espera);
        }
        if let Some((libres, max, periodo)) = cupo_mas_ajustado(resp.headers()) {
            red.cupos.lock().unwrap().insert(g, (libres, max, periodo, Instant::now()));
        }
    }

    let texto = resp.text().await.map_err(|e| tr!("Error leyendo la respuesta: {e}", "Error reading the response: {e}"))?;
    let cuerpo = serde_json::from_str(&texto).unwrap_or(Value::String(texto));
    // Si mientras tanto se ha guardado otro, esta respuesta no dice nada de él.
    if sesion.is_some() && pide_iniciar_sesion(estado, &cuerpo) && *red.poesessid.lock().unwrap() == sesion {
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
    fn espera_cuando_se_agota_una_ventana() {
        assert_eq!(calcular_espera("8:10:60,15:60:120", "3:10:0,5:60:0"), 0);
        assert_eq!(calcular_espera("8:10:60,15:60:120", "8:10:0,5:60:0"), 10);
        assert_eq!(calcular_espera("8:10:60,15:60:120", "1:10:0,1:60:90"), 90);
    }

    #[test]
    fn cupo_de_la_ventana_mas_ajustada() {
        let mut h = reqwest::header::HeaderMap::new();
        h.insert("x-rate-limit-rules", "Ip".parse().unwrap());
        h.insert("x-rate-limit-ip", "8:10:60,15:60:120".parse().unwrap());
        h.insert("x-rate-limit-ip-state", "2:10:0,12:60:0".parse().unwrap());
        assert_eq!(cupo_mas_ajustado(&h), Some((3, 15, 60)));
    }

    #[test]
    fn solo_hosts_permitidos() {
        assert!(permitida("https://poe.ninja/poe2/api/economy/leagues"));
        assert!(permitida("https://www.pathofexile.com/api/trade2/search/poe2/X"));
        assert!(permitida("https://www.pathofexile.com/api/trade2/exchange/poe2/X"));
        assert_eq!(grupo_trade("https://www.pathofexile.com/api/trade2/exchange/poe2/X"), Some("exchange"));
        assert!(!permitida("https://www.pathofexile.com/api/profile"));
        assert!(!permitida("https://poe.ninja.evil.com/poe2/api/"));
        assert!(!permitida("https://www.pathofexile.com/api/trade2/../profile"));
        assert!(!permitida("https://www.pathofexile.com/api/trade2/%2e%2e/profile"));
        assert!(!permitida("https://www.pathofexile.com@evil.com/api/trade2/search/"));
        assert!(!permitida("http://www.pathofexile.com/api/trade2/search/poe2/X"));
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
