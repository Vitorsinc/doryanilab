//! Registro local de errores y eventos de diagnóstico (Rust + interfaz).
//!
//! Escribe en `%LOCALAPPDATA%\<id>\logs\doryanilab.log` con rotación automática (hasta 3 archivos de 1,5 MB)
//! y saneado previo para no guardar rutas con nombre de usuario, cookies (`POESESSID`) ni cabeceras privadas.

use serde::{Deserialize, Serialize};
use std::fs::{self, File, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

const ARCHIVO: &str = "doryanilab.log";
const ARCHIVO_DEBUG: &str = "debug.flag";
const MAX_BYTES: u64 = 1_500_000;
const MAX_ROTACIONES: usize = 2;
const MAX_MENSAJE: usize = 2000;
const LINEAS_INFORME_DEFECTO: usize = 200;

static INSTANCIA: OnceLock<Arc<Registro>> = OnceLock::new();

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Nivel {
    Error,
    Warn,
    Info,
    Debug,
}

impl Nivel {
    fn etiqueta(self) -> &'static str {
        match self {
            Nivel::Error => "ERROR",
            Nivel::Warn => "WARN ",
            Nivel::Info => "INFO ",
            Nivel::Debug => "DEBUG",
        }
    }

    fn desde_str(s: &str) -> Self {
        match s.trim().to_ascii_lowercase().as_str() {
            "error" | "err" => Nivel::Error,
            "warn" | "warning" => Nivel::Warn,
            "debug" | "trace" => Nivel::Debug,
            _ => Nivel::Info,
        }
    }
}

struct Registro {
    carpeta: PathBuf,
    detallado: AtomicBool,
    escritura: Mutex<()>,
}

impl Registro {
    fn ruta_actual(&self) -> PathBuf {
        self.carpeta.join(ARCHIVO)
    }

    fn ruta_rotada(&self, indice: usize) -> PathBuf {
        self.carpeta.join(format!("doryanilab.{indice}.log"))
    }

    fn detallado(&self) -> bool {
        self.detallado.load(Ordering::Relaxed)
    }

    fn escribir(&self, nivel: Nivel, modulo: &str, mensaje: &str) {
        if nivel == Nivel::Debug && !self.detallado() {
            return;
        }
        let linea = formatear_linea(ahora_ms(), nivel, modulo, mensaje);
        let _guard = self.escritura.lock().unwrap_or_else(|e| e.into_inner());
        let ruta = self.ruta_actual();
        rotar_si_procede(&self.carpeta, &ruta);
        if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(&ruta) {
            let _ = f.write_all(linea.as_bytes());
            if nivel == Nivel::Error {
                let _ = f.flush();
            }
        }
    }

    fn bytes_totales(&self) -> u64 {
        let mut total = fs::metadata(self.ruta_actual()).map(|m| m.len()).unwrap_or(0);
        for i in 1..=MAX_ROTACIONES {
            total += fs::metadata(self.ruta_rotada(i)).map(|m| m.len()).unwrap_or(0);
        }
        total
    }

    fn ultimas_lineas(&self, limite: usize) -> Vec<String> {
        let _guard = self.escritura.lock().unwrap_or_else(|e| e.into_inner());
        let mut lineas: Vec<String> = Vec::new();
        let actual = leer_lineas(&self.ruta_actual());
        if actual.len() < limite {
            let previo = leer_lineas(&self.ruta_rotada(1));
            let faltan = limite.saturating_sub(actual.len());
            let inicio = previo.len().saturating_sub(faltan);
            lineas.extend_from_slice(&previo[inicio..]);
        }
        let inicio = actual.len().saturating_sub(limite.saturating_sub(lineas.len()));
        lineas.extend_from_slice(&actual[inicio..]);
        lineas
    }
}

fn leer_lineas(ruta: &Path) -> Vec<String> {
    match fs::read_to_string(ruta) {
        Ok(texto) => texto.lines().map(str::to_string).collect(),
        Err(_) => Vec::new(),
    }
}

fn rotar_si_procede(carpeta: &Path, ruta: &Path) {
    let largo = fs::metadata(ruta).map(|m| m.len()).unwrap_or(0);
    if largo < MAX_BYTES {
        return;
    }
    for i in (1..=MAX_ROTACIONES).rev() {
        let destino = carpeta.join(format!("doryanilab.{i}.log"));
        let origen = if i == 1 {
            ruta.to_path_buf()
        } else {
            carpeta.join(format!("doryanilab.{}.log", i - 1))
        };
        if destino.exists() {
            let _ = fs::remove_file(&destino);
        }
        if origen.exists() {
            let _ = fs::rename(&origen, &destino);
        }
    }
}

fn ahora_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

/// Convierte milisegundos Unix (UTC) a `AAAA-MM-DD HH:MM:SS.mmm`.
pub(crate) fn formatear_fecha_utc(ms: u128) -> String {
    let seg_totales = (ms / 1000) as i64;
    let milis = (ms % 1000) as u32;
    let dias = seg_totales.div_euclid(86_400);
    let seg_dia = seg_totales.rem_euclid(86_400);
    let hora = seg_dia / 3600;
    let min = (seg_dia % 3600) / 60;
    let seg = seg_dia % 60;

    // Algoritmo civil_from_days (Howard Hinnant): días desde 1970-01-01 -> (año, mes, día).
    let z = dias + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if m <= 2 { y + 1 } else { y };

    format!("{y:04}-{m:02}-{d:02} {hora:02}:{min:02}:{seg:02}.{milis:03}")
}

/// Elimina datos sensibles (rutas con usuario de Windows, POESESSID, cookies y cabeceras) y acota longitud.
pub(crate) fn sanear(texto: &str) -> String {
    let mut s = texto.replace("\r\n", " | ").replace(['\n', '\r'], " | ");
    s = redactar_rutas_usuario(&s);
    s = redactar_secreto_clave(&s, "poesessid");
    s = redactar_secreto_clave(&s, "cookie");
    s = redactar_secreto_clave(&s, "authorization");
    if s.chars().count() > MAX_MENSAJE {
        let mut recortado: String = s.chars().take(MAX_MENSAJE).collect();
        recortado.push_str("… [recortado]");
        return recortado;
    }
    s
}

/// Sustituye `C:\Users\<nombre>\` (o con `/`) por `C:\Users\<USER>\` sin distinguir mayúsculas.
fn redactar_rutas_usuario(texto: &str) -> String {
    let bytes = texto.as_bytes();
    let lower = texto.to_ascii_lowercase();
    let mut salida = String::with_capacity(texto.len());
    let mut pos = 0;

    while pos < texto.len() {
        let resto = &lower[pos..];
        let coincidencia = resto
            .find("\\users\\")
            .map(|i| (i, '\\', 7))
            .into_iter()
            .chain(resto.find("/users/").map(|i| (i, '/', 7)))
            .min_by_key(|(i, _, _)| *i);

        let Some((rel, sep, largo)) = coincidencia else {
            salida.push_str(&texto[pos..]);
            break;
        };

        let inicio_prefijo = pos + rel;
        let inicio_nombre = inicio_prefijo + largo;
        salida.push_str(&texto[pos..inicio_nombre]);

        let mut fin_nombre = inicio_nombre;
        while fin_nombre < bytes.len() {
            let b = bytes[fin_nombre];
            if b == b'\\' || b == b'/' || b == b' ' || b == b'"' || b == b'\'' || b == b')' || b == b']' || b == b',' {
                break;
            }
            fin_nombre += 1;
        }

        if fin_nombre > inicio_nombre {
            salida.push_str("<USER>");
            let _ = sep;
            pos = fin_nombre;
        } else {
            pos = inicio_nombre;
        }
    }
    salida
}

/// Oculta el valor asociado a claves sensibles como `POESESSID=...`, `"poesessid": "..."`, `Cookie: ...`.
fn redactar_secreto_clave(texto: &str, clave: &str) -> String {
    let lower = texto.to_ascii_lowercase();
    let mut salida = String::with_capacity(texto.len());
    let mut pos = 0;

    while pos < texto.len() {
        let Some(rel) = lower[pos..].find(clave) else {
            salida.push_str(&texto[pos..]);
            break;
        };
        let inicio = pos + rel;
        let tras_clave = inicio + clave.len();
        salida.push_str(&texto[pos..tras_clave]);

        let resto = &texto[tras_clave..];
        let mut chars = resto.char_indices().peekable();
        // Permite comillas de cierre JSON y espacios antes de `=` o `:`.
        let mut consumido = 0;
        let mut separador = false;
        while let Some(&(idx, c)) = chars.peek() {
            if c == '"' || c == '\'' || c == ' ' {
                consumido = idx + c.len_utf8();
                chars.next();
            } else if c == '=' || c == ':' {
                separador = true;
                consumido = idx + c.len_utf8();
                chars.next();
                break;
            } else {
                break;
            }
        }

        if !separador {
            pos = tras_clave;
            continue;
        }

        // Espacios y comilla de apertura del valor.
        while let Some(&(idx, c)) = chars.peek() {
            if c == ' ' || c == '"' || c == '\'' {
                consumido = idx + c.len_utf8();
                chars.next();
            } else {
                break;
            }
        }

        salida.push_str(&resto[..consumido]);
        // Si es un esquema HTTP (`Bearer <token>`, `Basic <token>`), avanzamos también por el prefijo.
        let mut fin_val = consumido;
        let resto_val = &resto[consumido..];
        let lower_val = resto_val.to_ascii_lowercase();
        if lower_val.starts_with("bearer ") || lower_val.starts_with("basic ") {
            let salto = resto_val.find(' ').map(|i| i + 1).unwrap_or(0);
            fin_val += salto;
            for (idx, c) in resto_val[salto..].char_indices() {
                if matches!(c, ';' | '"' | '\'' | ' ' | ',' | '}' | ')' | '|') {
                    break;
                }
                fin_val = consumido + salto + idx + c.len_utf8();
            }
        } else {
            // Avanza hasta el delimitador final del valor secreto.
            for (idx, c) in chars {
                if matches!(c, ';' | '"' | '\'' | ' ' | ',' | '}' | ')' | '|') {
                    break;
                }
                fin_val = idx + c.len_utf8();
            }
        }

        if fin_val > consumido {
            salida.push_str("[REDACTADO]");
            pos = tras_clave + fin_val;
        } else {
            pos = tras_clave + consumido;
        }
    }
    salida
}

fn formatear_linea(ms: u128, nivel: Nivel, modulo: &str, mensaje: &str) -> String {
    let fecha = formatear_fecha_utc(ms);
    let mod_limpio = sanear(modulo);
    let msg_limpio = sanear(mensaje);
    format!("[{fecha}] [{}] [{mod_limpio}] {msg_limpio}\n", nivel.etiqueta())
}

fn carpeta_logs(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_log_dir()
        .ok()
        .or_else(|| app.path().app_local_data_dir().ok().map(|d| d.join("logs")))
}

/// Inicializa el sistema de logs, instala el hook de `panic` y escribe la cabecera de arranque.
pub fn iniciar(app: &AppHandle) {
    let Some(carpeta) = carpeta_logs(app) else { return };
    if fs::create_dir_all(&carpeta).is_err() {
        return;
    }
    let detallado = carpeta.join(ARCHIVO_DEBUG).is_file();
    let reg = Arc::new(Registro {
        carpeta,
        detallado: AtomicBool::new(detallado),
        escritura: Mutex::new(()),
    });
    let _ = INSTANCIA.set(reg);

    instalar_hook_panic();

    let modo = if cfg!(debug_assertions) { "dev" } else { "release" };
    let version = env!("CARGO_PKG_VERSION");
    info(
        "rust/arranque",
        &format!(
            "DoryaniLab v{version} ({modo}) | os={} arch={} | debug={detallado}",
            std::env::consts::OS,
            std::env::consts::ARCH
        ),
    );
}

fn instalar_hook_panic() {
    let previo = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info_panic| {
        let mensaje = if let Some(s) = info_panic.payload().downcast_ref::<&str>() {
            (*s).to_string()
        } else if let Some(s) = info_panic.payload().downcast_ref::<String>() {
            s.clone()
        } else {
            "panic sin mensaje".to_string()
        };
        let ubicacion = info_panic
            .location()
            .map(|l| format!("{}:{}:{}", l.file(), l.line(), l.column()))
            .unwrap_or_else(|| "desconocida".to_string());
        error("rust/panic", &format!("{mensaje} (en {ubicacion})"));
        previo(info_panic);
    }));
}

pub fn escribir(nivel: Nivel, modulo: &str, mensaje: &str) {
    if let Some(reg) = INSTANCIA.get() {
        reg.escribir(nivel, modulo, mensaje);
    }
}

pub fn error(modulo: &str, mensaje: &str) {
    escribir(Nivel::Error, modulo, mensaje);
}

pub fn warn(modulo: &str, mensaje: &str) {
    escribir(Nivel::Warn, modulo, mensaje);
}

pub fn info(modulo: &str, mensaje: &str) {
    escribir(Nivel::Info, modulo, mensaje);
}

pub fn debug(modulo: &str, mensaje: &str) {
    escribir(Nivel::Debug, modulo, mensaje);
}

#[derive(Deserialize)]
pub struct EntradaLog {
    pub nivel: String,
    pub modulo: String,
    pub mensaje: String,
}

#[derive(Serialize)]
pub struct EstadoLogs {
    pub detallado: bool,
    pub carpeta: Option<String>,
    pub bytes: u64,
}

#[tauri::command]
pub fn logs_escribir(entradas: Vec<EntradaLog>) {
    for e in entradas.into_iter().take(100) {
        escribir(Nivel::desde_str(&e.nivel), &e.modulo, &e.mensaje);
    }
}

#[tauri::command]
pub fn logs_configurar(detallado: bool) -> Result<(), String> {
    let Some(reg) = INSTANCIA.get() else {
        return Err("Sistema de logs no inicializado".into());
    };
    let anterior = reg.detallado.swap(detallado, Ordering::Relaxed);
    let bandera = reg.carpeta.join(ARCHIVO_DEBUG);
    if detallado {
        let _ = File::create(&bandera);
    } else if bandera.exists() {
        let _ = fs::remove_file(&bandera);
    }
    if anterior != detallado {
        info("rust/logs", &format!("Registro detallado: {}", if detallado { "activado" } else { "desactivado" }));
    }
    Ok(())
}

#[tauri::command]
pub fn logs_estado() -> EstadoLogs {
    match INSTANCIA.get() {
        Some(reg) => EstadoLogs {
            detallado: reg.detallado(),
            carpeta: Some(sanear(&reg.carpeta.display().to_string())),
            bytes: reg.bytes_totales(),
        },
        None => EstadoLogs { detallado: false, carpeta: None, bytes: 0 },
    }
}

#[tauri::command]
pub fn logs_abrir_carpeta(app: AppHandle) -> Result<(), String> {
    let carpeta = INSTANCIA
        .get()
        .map(|r| r.carpeta.clone())
        .or_else(|| carpeta_logs(&app))
        .ok_or_else(|| "No se pudo localizar la carpeta de logs".to_string())?;
    fs::create_dir_all(&carpeta).map_err(|e| e.to_string())?;
    std::process::Command::new("explorer")
        .arg(&carpeta)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn logs_informe(entorno: Option<String>, lineas: Option<usize>) -> Result<String, String> {
    let Some(reg) = INSTANCIA.get() else {
        return Err("Sistema de logs no inicializado".into());
    };
    let limite = lineas.unwrap_or(LINEAS_INFORME_DEFECTO).clamp(20, 1000);
    let modo = if cfg!(debug_assertions) { "dev" } else { "release" };
    let version = env!("CARGO_PKG_VERSION");
    let fecha = formatear_fecha_utc(ahora_ms());

    let mut out = String::new();
    out.push_str("=== DoryaniLab — Informe de diagnóstico ===\n");
    out.push_str(&format!("Versión: {version} ({modo})\n"));
    out.push_str(&format!("Fecha (UTC): {fecha}\n"));
    out.push_str(&format!("Sistema: {} ({})\n", std::env::consts::OS, std::env::consts::ARCH));
    out.push_str(&format!("Registro detallado: {}\n", if reg.detallado() { "sí" } else { "no" }));
    if let Some(extra) = entorno.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        out.push_str(&format!("Entorno: {}\n", sanear(extra)));
    }
    out.push_str("\n--- Últimas entradas ---\n");
    let ultimas = reg.ultimas_lineas(limite);
    if ultimas.is_empty() {
        out.push_str("(sin entradas)\n");
    } else {
        for l in ultimas {
            out.push_str(&l);
            out.push('\n');
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formatea_fecha_utc_correctamente() {
        assert_eq!(formatear_fecha_utc(0), "1970-01-01 00:00:00.000");
        // 2026-12-27 01:02:03.456 UTC
        // 2026-12-27 es día 20814 desde 1970-01-01.
        let ms: u128 = (20_814 * 86_400 + 3600 + 120 + 3) * 1000 + 456;
        assert_eq!(formatear_fecha_utc(ms), "2026-12-27 01:02:03.456");
    }

    #[test]
    fn sanea_rutas_usuario_y_secretos() {
        let ruta = r"Error leyendo C:\Users\vitor\AppData\Local\DoryaniLab\foo.txt";
        assert_eq!(
            sanear(ruta),
            r"Error leyendo C:\Users\<USER>\AppData\Local\DoryaniLab\foo.txt"
        );

        let ruta_slash = "Archivo en c:/Users/Pepito/Documents/My Games/PoE2";
        assert_eq!(
            sanear(ruta_slash),
            "Archivo en c:/Users/<USER>/Documents/My Games/PoE2"
        );

        let cookie = "Header Cookie: POESESSID=abcdef1234567890; other=1";
        let saneada = sanear(cookie);
        assert!(!saneada.contains("abcdef1234567890"), "{saneada}");
        assert!(saneada.contains("[REDACTADO]"), "{saneada}");

        let auth = r#"{"authorization": "Bearer secreto123"}"#;
        let saneada_auth = sanear(auth);
        assert!(!saneada_auth.contains("secreto123"), "{saneada_auth}");
    }

    #[test]
    fn recorta_mensajes_muy_largos_y_colapsa_saltos() {
        let largo = "a".repeat(MAX_MENSAJE + 250);
        let s = sanear(&largo);
        assert!(s.ends_with("… [recortado]"));
        assert_eq!(sanear("linea1\r\nlinea2\nlinea3"), "linea1 | linea2 | linea3");
    }

    #[test]
    fn rota_archivos_al_superar_tamano() {
        let dir = std::env::temp_dir().join(format!("doryanilab-logs-test-{}", ahora_ms()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let actual = dir.join(ARCHIVO);
        fs::write(&actual, vec![b'x'; (MAX_BYTES + 10) as usize]).unwrap();

        rotar_si_procede(&dir, &actual);
        assert!(!actual.exists());
        assert!(dir.join("doryanilab.1.log").exists());

        fs::write(&actual, vec![b'y'; (MAX_BYTES + 10) as usize]).unwrap();
        rotar_si_procede(&dir, &actual);
        assert!(dir.join("doryanilab.1.log").exists());
        assert!(dir.join("doryanilab.2.log").exists());

        let _ = fs::remove_dir_all(&dir);
    }
}
