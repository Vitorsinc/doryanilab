//! Acceso a la red para la interfaz. Solo deja hablar con poe.ninja y con la API de trade2 de GGG,
//! pone un User-Agent identificable, guarda en caché las respuestas que cambian poco y respeta los
//! límites de peticiones que anuncia GGG (`X-Rate-Limit-*` y `Retry-After`).

use crate::tr;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::Value;

pub const USER_AGENT: &str = concat!(
    "on-my-path/",
    env!("CARGO_PKG_VERSION"),
    " (overlay de precios PoE2; github.com/Vitorsinc/on-my-path)"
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
}

impl Red {
    pub fn new() -> Self {
        let cliente = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .timeout(Duration::from_secs(20))
            .build()
            .expect("no se pudo crear el cliente HTTP");
        Self { cliente, cache: Mutex::default(), bloqueos: Mutex::default(), cupos: Mutex::default() }
    }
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

fn permitida(url: &str) -> bool {
    url.starts_with("https://poe.ninja/poe2/api/") || url.starts_with("https://www.pathofexile.com/api/trade2/")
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

    let peticion = if es_get {
        red.cliente.get(&url)
    } else {
        red.cliente.post(&url).json(&cuerpo.unwrap_or(Value::Null))
    };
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
    }
}
