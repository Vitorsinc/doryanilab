// Zona actual del personaje leyendo el registro del juego (logs/Client.txt).
// Solo lectura del final del archivo de texto que escribe el propio cliente; no toca memoria ni otros archivos del juego.

use crate::instalacion;
use serde::Serialize;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::SystemTime;

/// Bytes finales del registro que se leen: de sobra para encontrar la última zona sin cargar el archivo entero.
const COLA: u64 = 512 * 1024;

#[derive(Serialize, Debug, PartialEq, Default)]
pub struct Zona {
    /// Nombre de la zona tal como lo escribe el cliente (en el idioma del juego).
    pub nombre: String,
    /// Id interno del área («HideoutShoreline», «MapMausoleum»…), si aparece en el registro.
    pub area: Option<String>,
    /// Nivel del área.
    pub nivel: Option<u32>,
    /// Fecha y hora de la línea («2026/12/19 01:35:33»).
    pub hora: String,
}

#[derive(Serialize)]
pub struct EstadoZona {
    /// Ruta del Client.txt encontrado (para mostrarla en ajustes), o None si no hay.
    pub archivo: Option<String>,
    pub zona: Option<Zona>,
}

/// Client.txt del juego: el del que está abierto o, si no, el más reciente de las instalaciones encontradas.
pub(crate) fn buscar_registro() -> Option<PathBuf> {
    if let Some(p) = instalacion::carpeta_abierta().map(|d| d.join("logs").join("Client.txt")).filter(|p| p.is_file()) {
        return Some(p);
    }
    instalacion::candidatos()
        .into_iter()
        .map(|d| d.join("logs").join("Client.txt"))
        .filter_map(|p| std::fs::metadata(&p).ok().map(|m| (p, m.modified().ok())))
        .max_by_key(|(_, t)| *t)
        .map(|(p, _)| p)
}

fn leer_cola(ruta: &PathBuf) -> std::io::Result<String> {
    leer_cola_de(ruta, COLA)
}

fn leer_cola_de(ruta: &PathBuf, cola: u64) -> std::io::Result<String> {
    let mut f = File::open(ruta)?;
    let largo = f.metadata()?.len();
    let inicio = largo.saturating_sub(cola);
    f.seek(SeekFrom::Start(inicio))?;
    let mut buf = Vec::with_capacity((largo - inicio) as usize);
    f.read_to_end(&mut buf)?;
    let texto = String::from_utf8_lossy(&buf).into_owned();
    // Si se empezó a mitad de línea, se descarta ese trozo.
    Ok(if inicio > 0 {
        texto.split_once('\n').map(|(_, r)| r.to_string()).unwrap_or_default()
    } else {
        texto
    })
}

/// Nombre de la zona de una línea «[SCENE] Set Source [Nombre]». None si es otra línea o aún no trae nombre.
fn nombre_escena(linea: &str) -> Option<&str> {
    let nombre = linea.split_once("[SCENE] Set Source [")?.1.trim_end().strip_suffix(']')?;
    (!matches!(nombre, "" | "(null)" | "(unknown)")).then_some(nombre)
}

/// Última zona del texto del registro. «Generating level N area "X"» precede a «[SCENE] Set Source [Nombre]».
pub fn ultima_zona(texto: &str) -> Option<Zona> {
    let mut nivel_area: Option<(u32, String)> = None;
    let mut ultima: Option<Zona> = None;
    for linea in texto.lines() {
        if let Some(p) = linea.find("Generating level ") {
            let resto = &linea[p + "Generating level ".len()..];
            let nivel = resto.split_whitespace().next().and_then(|n| n.parse().ok());
            let area = resto.split('"').nth(1).map(str::to_string);
            if let (Some(n), Some(a)) = (nivel, area) {
                nivel_area = Some((n, a));
            }
        } else if let Some(nombre) = nombre_escena(linea) {
            ultima = Some(Zona {
                nombre: nombre.to_string(),
                area: nivel_area.as_ref().map(|(_, a)| a.clone()),
                nivel: nivel_area.as_ref().map(|(n, _)| *n),
                hora: linea.get(..19).unwrap_or("").to_string(),
            });
        }
    }
    ultima
}

#[tauri::command]
pub async fn zona_actual() -> EstadoZona {
    tauri::async_runtime::spawn_blocking(|| {
        let Some(ruta) = buscar_registro() else {
            return EstadoZona { archivo: None, zona: None };
        };
        let zona = leer_cola(&ruta).ok().and_then(|t| ultima_zona(&t));
        EstadoZona { archivo: Some(ruta.display().to_string()), zona }
    })
    .await
    .unwrap_or(EstadoZona { archivo: None, zona: None })
}

/// Área en la que está el personaje: la última que ha generado el cliente.
pub fn area_actual() -> Option<EventoArea> {
    let ruta = buscar_registro()?;
    let ultima = |cola| leer_cola_de(&ruta, cola).ok().and_then(|t| datos_sesion(&t)).and_then(|mut s| s.areas.pop());
    // Tras mucho rato en la misma zona puede haber quedado más atrás en el registro.
    ultima(COLA).or_else(|| ultima(COLA_SESION))
}

/// Escondite, ciudad o campamento: donde se lee el inventario entre mapas. Mismo criterio que `tipoArea` (sesion.ts).
pub fn es_refugio(area: &str) -> bool {
    let a = area.to_lowercase();
    a.starts_with("hideout") || a.contains("town") || a.contains("caravan") || area.contains("Hub")
}

/// true si el área corresponde al mapa único «Moment of Zen» (donde aparece el vendedor Nameless Seer).
pub fn es_moment_of_zen(area: &EventoArea) -> bool {
    let nombre = area.nombre.to_ascii_lowercase();
    let id = area.area.to_ascii_lowercase();
    nombre.contains("moment of zen")
        || id.contains("momentofzen")
        || id.contains("namelessseer")
        || id.contains("mapuniquemerchant")
}

/// Comprueba si el personaje está ahora mismo en «Moment of Zen», cacheando por tamaño y fecha de `Client.txt`
/// para no releer el registro en cada vuelta de la lectura automática.
pub fn en_moment_of_zen() -> bool {
    static CACHE: Mutex<Option<(PathBuf, u64, Option<SystemTime>, bool)>> = Mutex::new(None);
    let Some(ruta) = buscar_registro() else { return false };
    let Ok(meta) = std::fs::metadata(&ruta) else { return false };
    let clave = (ruta.clone(), meta.len(), meta.modified().ok());
    if let Ok(guard) = CACHE.lock() {
        if let Some((r, l, t, res)) = guard.as_ref() {
            if *r == clave.0 && *l == clave.1 && *t == clave.2 {
                return *res;
            }
        }
    }
    let res = area_actual().is_some_and(|a| es_moment_of_zen(&a));
    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some((clave.0, clave.1, clave.2, res));
    }
    res
}

/// Bytes finales que se leen para la sesión: cubre varias horas de juego.
const COLA_SESION: u64 = 8 * 1024 * 1024;

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct EventoArea {
    pub hora: String,
    pub area: String,
    pub nivel: u32,
    pub semilla: u64,
    /// Nombre que escribe el cliente (en el idioma del juego); vacío si aún no ha salido en el registro.
    pub nombre: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct EventoMuerte {
    pub hora: String,
    pub nombre: String,
}

#[derive(Serialize, Debug, PartialEq, Default)]
pub struct DatosSesion {
    /// Hora de la última apertura del juego («***** LOG FILE OPENING *****»), o de la primera línea leída.
    pub inicio: String,
    /// Hora de la última línea del registro.
    pub fin: String,
    pub areas: Vec<EventoArea>,
    pub muertes: Vec<EventoMuerte>,
}

#[derive(Serialize)]
pub struct EstadoSesion {
    pub archivo: Option<String>,
    /// Segundos desde la última escritura del registro (si es poco, el juego sigue abierto).
    pub modificado_hace: Option<u64>,
    pub sesion: Option<DatosSesion>,
}

fn hora_de(linea: &str) -> Option<&str> {
    let h = linea.get(..19)?;
    let b = h.as_bytes();
    (b[4] == b'/' && b[7] == b'/' && b[10] == b' ' && b[13] == b':').then_some(h)
}

/// Eventos de la última sesión del texto: cambios de área (con nivel y semilla) y muertes («X has been slain.»).
pub fn datos_sesion(texto: &str) -> Option<DatosSesion> {
    sesiones_de(texto).pop()
}

/// Todas las sesiones del texto, en orden: cada apertura del juego empieza una.
pub fn sesiones_de(texto: &str) -> Vec<DatosSesion> {
    let mut anteriores = Vec::new();
    let mut ses = DatosSesion::default();
    for linea in texto.lines() {
        let Some(hora) = hora_de(linea) else { continue };
        if ses.inicio.is_empty() {
            ses.inicio = hora.to_string();
        }
        if linea.contains("***** LOG FILE OPENING *****") {
            let previa = std::mem::replace(&mut ses, DatosSesion { inicio: hora.to_string(), fin: hora.to_string(), ..Default::default() });
            // Sin zonas no hay nada que contar (y es lo que queda antes de la primera apertura del texto).
            if !previa.areas.is_empty() {
                anteriores.push(previa);
            }
            continue;
        }
        ses.fin = hora.to_string();
        if let Some(p) = linea.find("Generating level ") {
            let resto = &linea[p + "Generating level ".len()..];
            let nivel = resto.split_whitespace().next().and_then(|n| n.parse().ok());
            let area = resto.split('"').nth(1);
            let semilla = resto.rsplit("with seed ").next().and_then(|n| n.trim().parse().ok());
            if let (Some(nivel), Some(area)) = (nivel, area) {
                ses.areas.push(EventoArea { hora: hora.to_string(), area: area.to_string(), nivel, semilla: semilla.unwrap_or(0), nombre: String::new() });
            }
        } else if let Some(nombre) = nombre_escena(linea) {
            if let Some(a) = ses.areas.last_mut().filter(|a| a.nombre.is_empty()) {
                a.nombre = nombre.to_string();
            }
        } else if let Some(p) = linea.find("] : ") {
            if let Some(nombre) = linea[p + 4..].trim_end().strip_suffix(" has been slain.") {
                if !nombre.is_empty() && !nombre.contains(' ') {
                    ses.muertes.push(EventoMuerte { hora: hora.to_string(), nombre: nombre.to_string() });
                }
            }
        }
    }
    if !ses.inicio.is_empty() {
        anteriores.push(ses);
    }
    anteriores
}

/// Bytes finales que se leen para el histórico de sesiones: cubre varios días de juego.
const COLA_HISTORICO: u64 = 32 * 1024 * 1024;

/// Sesiones que siguen en el registro, para el histórico.
#[tauri::command]
pub async fn sesiones_registro() -> Vec<DatosSesion> {
    tauri::async_runtime::spawn_blocking(|| {
        let Some(ruta) = buscar_registro() else { return Vec::new() };
        let Ok(texto) = leer_cola_de(&ruta, COLA_HISTORICO) else { return Vec::new() };
        let cortado = std::fs::metadata(&ruta).is_ok_and(|m| m.len() > COLA_HISTORICO);
        let mut sesiones = sesiones_de(&texto);
        // Si el registro no cabe entero, la primera puede haber empezado antes de lo leído.
        if cortado && !sesiones.is_empty() {
            sesiones.remove(0);
        }
        sesiones
    })
    .await
    .unwrap_or_default()
}

#[tauri::command]
pub async fn sesion_actual() -> EstadoSesion {
    tauri::async_runtime::spawn_blocking(|| {
        let Some(ruta) = buscar_registro() else {
            return EstadoSesion { archivo: None, modificado_hace: None, sesion: None };
        };
        let modificado_hace = std::fs::metadata(&ruta)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.elapsed().ok())
            .map(|d| d.as_secs());
        let sesion = leer_cola_de(&ruta, COLA_SESION).ok().and_then(|t| datos_sesion(&t));
        EstadoSesion { archivo: Some(ruta.display().to_string()), modificado_hace, sesion }
    })
    .await
    .unwrap_or(EstadoSesion { archivo: None, modificado_hace: None, sesion: None })
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn lee_la_ultima_zona_con_su_nivel() {
        let t = "2026/12/19 01:35:29 1 a [DEBUG Client 3660] Generating level 69 area \"MapMausoleum\" with seed 1\n\
2026/12/19 01:35:29 1 a [INFO Client 3660] [SCENE] Set Source [(null)]\n\
2026/12/19 01:35:29 1 a [INFO Client 3660] [SCENE] Set Source [Mausoleum]\n\
2026/12/19 01:35:33 1 a [DEBUG Client 3660] Generating level 65 area \"HideoutShoreline\" with seed 1\n\
2026/12/19 01:35:33 1 a [INFO Client 3660] [SCENE] Set Source [(null)]\n\
2026/12/19 01:35:33 1 a [INFO Client 3660] [SCENE] Set Source [Shoreline Hideout]\r\n";
        let z = ultima_zona(t).unwrap();
        assert_eq!(z.nombre, "Shoreline Hideout");
        assert_eq!(z.area.as_deref(), Some("HideoutShoreline"));
        assert_eq!(z.nivel, Some(65));
        assert_eq!(z.hora, "2026/12/19 01:35:33");
    }

    #[test]
    fn sesion_empieza_en_la_ultima_apertura() {
        let t = "2026/12/18 10:00:00 ***** LOG FILE OPENING *****\n\
2026/12/18 10:01:00 1 a [DEBUG Client 1] Generating level 65 area \"HideoutShoreline\" with seed 1\n\
2026/12/19 00:14:38 ***** LOG FILE OPENING *****\n\
2026/12/19 00:15:00 1 a [DEBUG Client 1] Generating level 69 area \"MapCavernCity\" with seed 1961223858\n\
2026/12/19 00:15:00 1 a [INFO Client 1] [SCENE] Set Source [(null)]\n\
2026/12/19 00:15:01 1 a [INFO Client 1] [SCENE] Set Source [Sacred Reservoir]\r\n\
2026/12/19 00:40:05 1 a [INFO Client 1] : ErSanson has been slain.\n\
2026/12/19 00:41:00 1 a [INFO Client 1] #Global: alguien has been slain.\n\
2026/12/19 01:00:00 1 a [INFO Client 1] [WINDOW] Lost focus\n";
        let s = datos_sesion(t).unwrap();
        assert_eq!(s.inicio, "2026/12/19 00:14:38");
        assert_eq!(s.fin, "2026/12/19 01:00:00");
        assert_eq!(s.areas, vec![EventoArea { hora: "2026/12/19 00:15:00".into(), area: "MapCavernCity".into(), nivel: 69, semilla: 1961223858, nombre: "Sacred Reservoir".into() }]);
        assert_eq!(s.muertes, vec![EventoMuerte { hora: "2026/12/19 00:40:05".into(), nombre: "ErSanson".into() }]);
    }

    #[test]
    fn separa_las_sesiones_por_apertura() {
        let t = "2026/12/18 10:00:00 ***** LOG FILE OPENING *****\n\
2026/12/18 10:01:00 1 a [DEBUG Client 1] Generating level 65 area \"HideoutShoreline\" with seed 1\n\
2026/12/19 00:14:38 ***** LOG FILE OPENING *****\n\
2026/12/19 00:15:00 1 a [DEBUG Client 1] Generating level 69 area \"MapCavernCity\" with seed 2\n";
        let s = sesiones_de(t);
        assert_eq!(s.len(), 2);
        assert_eq!((s[0].inicio.as_str(), s[0].fin.as_str()), ("2026/12/18 10:00:00", "2026/12/18 10:01:00"));
        assert_eq!(s[1].areas[0].area, "MapCavernCity");
    }

    #[test]
    fn distingue_el_refugio_de_los_mapas() {
        for a in ["HideoutShoreline", "G1_town", "G2_Caravan", "EndgameHub"] {
            assert!(es_refugio(a), "{a}");
        }
        for a in ["MapMausoleum", "G1_4", "Breach_01"] {
            assert!(!es_refugio(a), "{a}");
        }
    }

    #[test]
    fn sin_zonas_devuelve_none() {
        assert_eq!(ultima_zona("hola\n[SCENE] Set Source [(null)]\n"), None);
    }

    #[test]
    fn detecta_moment_of_zen() {
        let zen_nombre = EventoArea { hora: String::new(), area: "MapUnique01".into(), nivel: 76, semilla: 1, nombre: "Moment of Zen".into() };
        let zen_id = EventoArea { hora: String::new(), area: "MapMomentOfZen".into(), nivel: 76, semilla: 1, nombre: String::new() };
        let otro = EventoArea { hora: String::new(), area: "HideoutShoreline".into(), nivel: 65, semilla: 1, nombre: "Shoreline Hideout".into() };
        assert!(es_moment_of_zen(&zen_nombre));
        assert!(es_moment_of_zen(&zen_id));
        assert!(!es_moment_of_zen(&otro));
    }
}
