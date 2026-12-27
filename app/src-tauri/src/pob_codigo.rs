//! Builds pegadas como código de Path of Building 2: el «Import Code for Path of Building» de la página de un
//! personaje en poe.ninja o el que da el propio PoB2 en Import/Export.
//!
//! El código es el XML de la build comprimido con zlib y en base64 (con `-` y `_`). Todo se hace en local:
//! la build se guarda en la carpeta de datos de la app, nunca en la de PoB2. No se consulta poe.ninja: sus páginas de personajes no están abiertas a otras aplicaciones.

use crate::pob::{en_segundo_plano, ruta_valida, segundos, Pob};
use crate::tr;
use std::io::Read;
use std::path::{Path, PathBuf};

use base64::alphabet::URL_SAFE;
use base64::engine::{DecodePaddingMode, GeneralPurpose, GeneralPurposeConfig};
use base64::Engine;
use serde::Serialize;
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

/// Tope del código pegado y de la build ya descomprimida: las reales no llegan a 1 MB.
const MAX_CODIGO: usize = 4 * 1024 * 1024;
const MAX_XML: u64 = 16 * 1024 * 1024;
const MAX_NOMBRE: usize = 60;

#[derive(Serialize)]
pub struct BuildPegada {
    nombre: String,
    ruta: String,
    /// La build, para que la interfaz saque de ella el equipo cuando no hay PoB2.
    xml: String,
    /// La build que estaba elegida antes, para decir qué piezas cambian.
    anterior: Option<String>,
}

/// Una build sacada de un `.build`, con lo que se ha podido usar de él.
#[derive(Serialize)]
pub struct BuildPlanificador {
    nombre: String,
    ruta: String,
    /// Pasivas, skills, desconocidas, sueltas, atributos y gemas sin nivel (ver `aplicarPlanificador` en trabajador.lua).
    resumen: Value,
}

/// Carpeta de las builds pegadas (`%APPDATA%\com.vitorsinc.onmypath\builds`). Puede no existir todavía.
pub fn carpeta(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("builds"))
}

fn id_valido(s: &str, max: usize) -> bool {
    !s.is_empty() && s.len() <= max && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

/// Si el usuario pega un enlace de `pobb.in` o `pastebin.com`, devuelve la URL del código en bruto (`https://...`).
/// Si pega otro enlace, devuelve un error claro; si no es un enlace, devuelve `Ok(None)` para leerlo como código.
fn resolver_url_build(texto: &str) -> Result<Option<String>, String> {
    let s = texto.trim_start_matches('\u{feff}').trim();
    let lower = s.to_ascii_lowercase();
    let sin_esquema = ["pobb.in/", "www.pobb.in/", "pastebin.com/", "www.pastebin.com/"].iter().any(|p| lower.starts_with(p));
    let es_url = lower.starts_with("http://") || lower.starts_with("https://") || sin_esquema;
    if !es_url {
        return Ok(None);
    }
    let error_enlace = || {
        tr!(
            "Ese enlace no es de pobb.in ni pastebin.com. Copia el código de la build o un enlace de pobb.in / pastebin.com",
            "That link isn't from pobb.in or pastebin.com. Copy the build code or a pobb.in / pastebin.com link"
        )
    };
    let candidata = if sin_esquema { format!("https://{s}") } else { s.to_string() };
    let url = reqwest::Url::parse(&candidata).map_err(|_| error_enlace())?;
    if !matches!(url.scheme(), "http" | "https") || url.port().is_some() {
        return Err(error_enlace());
    }
    let segs: Vec<&str> = url.path_segments().map(|it| it.filter(|p| !p.is_empty()).collect()).unwrap_or_default();
    match url.host_str().map(|h| h.to_ascii_lowercase()).as_deref() {
        Some("pobb.in" | "www.pobb.in") => match segs.as_slice() {
            [id] | [id, "raw"] if id_valido(id, 64) && !id.eq_ignore_ascii_case("raw") => Ok(Some(format!("https://pobb.in/{id}/raw"))),
            _ => Err(error_enlace()),
        },
        Some("pastebin.com" | "www.pastebin.com") => match segs.as_slice() {
            [id] | ["raw", id] if id_valido(id, 32) && !matches!(id.to_ascii_lowercase().as_str(), "raw" | "api" | "u") => {
                Ok(Some(format!("https://pastebin.com/raw/{id}")))
            }
            _ => Err(error_enlace()),
        },
        _ => Err(error_enlace()),
    }
}

fn descodificar(texto: &str) -> Result<String, String> {
    let codigo: String = texto.trim_start_matches('\u{feff}').split_whitespace().collect();
    if codigo.starts_with("http://") || codigo.starts_with("https://") {
        return Err(tr!(
            "Ese enlace no es de pobb.in ni pastebin.com. Copia el código de la build o un enlace de pobb.in / pastebin.com",
            "That link isn't from pobb.in or pastebin.com. Copy the build code or a pobb.in / pastebin.com link"
        ));
    }
    let no_es_codigo = || {
        tr!(
            "Eso no es un código de Path of Building 2. Cópialo entero y pégalo otra vez",
            "That isn't a Path of Building 2 code. Copy all of it and paste it again"
        )
    };
    if codigo.is_empty() || codigo.len() > MAX_CODIGO {
        return Err(no_es_codigo());
    }
    let motor = GeneralPurpose::new(&URL_SAFE, GeneralPurposeConfig::new().with_decode_padding_mode(DecodePaddingMode::Indifferent));
    let datos = motor.decode(codigo.replace('+', "-").replace('/', "_")).map_err(|_| no_es_codigo())?;
    let mut bytes = Vec::new();
    flate2::read::ZlibDecoder::new(datos.as_slice()).take(MAX_XML + 1).read_to_end(&mut bytes).map_err(|_| {
        tr!("El código está incompleto o dañado. Cópialo otra vez entero", "The code is incomplete or damaged. Copy all of it again")
    })?;
    if bytes.len() as u64 > MAX_XML {
        return Err(no_es_codigo());
    }
    let xml = String::from_utf8(bytes).map_err(|_| no_es_codigo())?;
    if xml.contains("<PathOfBuilding2") {
        Ok(xml)
    } else if xml.contains("<PathOfBuilding") {
        Err(tr!("Ese código es de Path of Exile 1", "That code is for Path of Exile 1"))
    } else {
        Err(no_es_codigo())
    }
}

/// Atributo de la etiqueta `<Build …>` («level», «className», «ascendClassName»).
pub(crate) fn atributo_build<'a>(xml: &'a str, nombre: &str) -> Option<&'a str> {
    let resto = &xml[xml.find("<Build ")? + 6..];
    let etiqueta = &resto[..resto.find('>')?];
    let inicio = etiqueta.find(&format!(" {nombre}=\""))? + nombre.len() + 3;
    let valor = &etiqueta[inicio..];
    Some(&valor[..valor.find('"')?]).filter(|v| !v.is_empty() && *v != "None" && *v != "nil")
}

/// «Deadeye 92»: la ascendencia (o la clase) y el nivel, que es lo que trae el código.
pub(crate) fn nombre_por_defecto(xml: &str) -> String {
    let clase = atributo_build(xml, "ascendClassName").or_else(|| atributo_build(xml, "className")).unwrap_or("Build");
    let nivel = atributo_build(xml, "level").unwrap_or_default();
    format!("{clase} {nivel}")
}

/// ¿Es (parte de) un código o enlace de build y no un nombre? La casilla del nombre está al lado del botón y es fácil pegarlo ahí.
pub(crate) fn parece_codigo(nombre: &str) -> bool {
    let n = nombre.trim();
    resolver_url_build(n).is_ok_and(|u| u.is_some())
        || (n.len() >= 40 && n.starts_with('e') && n.chars().all(|c| c.is_ascii_alphanumeric() || "-_+/=".contains(c)))
}

/// Nombre válido como archivo de Windows. Solo ASCII: PoB2 abre la build con la API ANSI de Lua.
pub(crate) fn limpiar_nombre(nombre: &str) -> String {
    let ascii: String = nombre
        .chars()
        .map(|c| match c {
            'á' | 'à' | 'ä' | 'â' | 'ã' => 'a',
            'é' | 'è' | 'ë' | 'ê' => 'e',
            'í' | 'ì' | 'ï' | 'î' => 'i',
            'ó' | 'ò' | 'ö' | 'ô' | 'õ' => 'o',
            'ú' | 'ù' | 'ü' | 'û' => 'u',
            'Á' => 'A',
            'É' => 'E',
            'Í' => 'I',
            'Ó' => 'O',
            'Ú' => 'U',
            'ñ' => 'n',
            'Ñ' => 'N',
            'ç' => 'c',
            c if c.is_ascii_alphanumeric() || "-_()'".contains(c) => c,
            _ => ' ',
        })
        .collect();
    let limpio = ascii.split_whitespace().collect::<Vec<_>>().join(" ");
    let corto: String = limpio.chars().take(MAX_NOMBRE).collect();
    let corto = corto.trim_end().to_string();
    let mayus = corto.to_ascii_uppercase();
    let numerado = mayus.len() == 4 && (mayus.starts_with("COM") || mayus.starts_with("LPT")) && mayus.ends_with(|c: char| c.is_ascii_digit());
    if numerado || ["CON", "PRN", "AUX", "NUL"].contains(&mayus.as_str()) {
        format!("{corto} build")
    } else {
        corto
    }
}

/// Guarda la build. Con nombre puesto a mano, sustituye a la que lo tuviera (así se actualiza un personaje). Sin él,
/// se le pone clase y nivel, y nunca pisa otra build distinta.
fn guardar(dir: &Path, nombre: &str, xml: &str) -> Result<(String, PathBuf), String> {
    let error = |e: std::io::Error| tr!("No se pudo guardar la build: {e}", "Couldn't save the build: {e}");
    std::fs::create_dir_all(dir).map_err(error)?;
    let elegido = if parece_codigo(nombre) { String::new() } else { limpiar_nombre(nombre) };
    let ruta_de = |n: &str| dir.join(format!("{n}.xml"));
    let nombre = if elegido.is_empty() {
        let base = limpiar_nombre(&nombre_por_defecto(xml));
        let libre = |n: &String| std::fs::read(ruta_de(n)).map_or(true, |actual| actual == xml.as_bytes());
        std::iter::once(base.clone())
            .chain((2..1000).map(|i| format!("{base} ({i})")))
            .find(libre)
            .ok_or_else(|| tr!("Hay demasiadas builds con ese nombre", "There are too many builds with that name"))?
    } else {
        elegido
    };
    let ruta = ruta_de(&nombre);
    let temporal = dir.join(format!("{nombre}.tmp"));
    std::fs::write(&temporal, xml).and_then(|_| std::fs::rename(&temporal, &ruta)).map_err(error)?;
    Ok((nombre, ruta))
}

/// Descarga (si es un enlace pobb.in/pastebin) y descodifica un código de PoB2 a XML.
pub(crate) async fn obtener_xml_codigo(red: &crate::red::Red, codigo: &str) -> Result<String, String> {
    let bruto = match resolver_url_build(codigo)? {
        Some(url) => red.descargar_texto(&url, MAX_CODIGO).await?,
        None => codigo.to_string(),
    };
    descodificar(&bruto)
}

/// Guarda la build de un código pegado o un enlace de `pobb.in` / `pastebin.com`. `anterior`: ruta de la build elegida hasta ahora.
#[tauri::command]
pub async fn pob_pegar_codigo(
    app: AppHandle,
    red: tauri::State<'_, crate::red::Red>,
    nombre: String,
    codigo: String,
    anterior: Option<String>,
) -> Result<BuildPegada, String> {
    let xml = obtener_xml_codigo(&red, &codigo).await?;
    // Se lee antes de guardar: con el mismo nombre, la nueva la sustituye.
    let anterior = anterior.and_then(|r| ruta_valida(&app, &r).ok()).and_then(|r| std::fs::read_to_string(r).ok());
    let dir = carpeta(&app).ok_or_else(|| tr!("No se encuentra la carpeta de datos de la app", "Couldn't find the app data folder"))?;
    let (nombre, ruta) = guardar(&dir, &nombre, &xml)?;
    Ok(BuildPegada { nombre, ruta: ruta.to_string_lossy().into_owned(), xml, anterior })
}

/// Carga un `.build` del planificador del juego. Solo trae ascendencia, pasivas y skills: los items, el nivel del personaje
/// y los niveles de las gemas salen de `base`, la build elegida. Guarda una build nueva; ni `base` ni el `.build` cambian.
#[tauri::command]
pub async fn pob_cargar_planificador(app: AppHandle, pob: tauri::State<'_, Pob>, base: String, contenido: String, archivo: String) -> Result<BuildPlanificador, String> {
    let guia = crate::guias::interpretar(&contenido).map_err(|e| tr!("No se puede leer el .build: {e}", "Couldn't read the .build: {e}"))?;
    if !["passives", "skills"].iter().any(|k| guia[*k].as_array().is_some_and(|a| !a.is_empty())) {
        return Err(tr!("Ese .build está vacío: no trae pasivas ni skills", "That .build is empty: it has no passives or skills"));
    }
    if base.is_empty() {
        return Err(tr!(
            "Un .build no trae los items ni el nivel del personaje. Pega antes el código de tu personaje y vuelve a cargarlo",
            "A .build has no items or character level. Paste your character's code first, then load it again"
        ));
    }
    let titulo = guia["name"].as_str().map(str::trim).filter(|t| !t.is_empty()).map(String::from);
    let titulo = titulo.unwrap_or_else(|| Path::new(&archivo).file_stem().unwrap_or_default().to_string_lossy().into_owned());
    let ruta = ruta_valida(&app, &base)?;
    let peticion = json!({ "cmd": "planificador", "build": ruta.to_string_lossy(), "mtime": segundos(&ruta), "guia": guia });
    let mut res = en_segundo_plano(pob.inner().clone(), peticion).await?;
    let xml = res["xml"].as_str().unwrap_or_default().to_string();
    if !xml.contains("<PathOfBuilding2") {
        return Err(tr!("PoB2 no pudo cargar ese .build", "PoB2 couldn't load that .build"));
    }
    let dir = carpeta(&app).ok_or_else(|| tr!("No se encuentra la carpeta de datos de la app", "Couldn't find the app data folder"))?;
    // Con nombre propio: volver a cargar el mismo .build actualiza la suya, sin tocar la del código.
    let (nombre, ruta) = guardar(&dir, &format!("{} - planner", limpiar_nombre(&titulo).chars().take(MAX_NOMBRE - 10).collect::<String>()), &xml)?;
    Ok(BuildPlanificador { nombre, ruta: ruta.to_string_lossy().into_owned(), resumen: res["resumen"].take() })
}

/// Borra una build pegada. Las de PoB2 no se tocan.
#[tauri::command]
pub async fn pob_borrar_pegada(app: AppHandle, ruta: String) -> Result<(), String> {
    let dir = carpeta(&app).and_then(|d| std::fs::canonicalize(d).ok());
    let canonica = std::fs::canonicalize(&ruta);
    borrar(dir.as_deref(), &ruta)?;
    if let Ok(r) = canonica {
        crate::pob_calculo::olvidar(&app, &r);
    }
    Ok(())
}

fn borrar(dir: Option<&Path>, ruta: &str) -> Result<(), String> {
    let archivo = std::fs::canonicalize(ruta).map_err(|_| tr!("La build ya no existe", "The build no longer exists"))?;
    if dir.is_none() || archivo.parent() != dir || archivo.extension().is_none_or(|x| x != "xml") {
        return Err(tr!("Solo se pueden borrar las builds pegadas en la app", "Only builds pasted into the app can be deleted"));
    }
    std::fs::remove_file(archivo).map_err(|e| tr!("No se pudo borrar la build: {e}", "Couldn't delete the build: {e}"))
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use std::io::Write;

    const XML: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
	<Build level="92" targetVersion="0_1" className="Ranger" ascendClassName="Deadeye" mainSocketGroup="1"/>
</PathOfBuilding2>"#;

    fn codigo(xml: &str) -> String {
        let mut z = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::best());
        z.write_all(xml.as_bytes()).unwrap();
        base64::engine::general_purpose::URL_SAFE.encode(z.finish().unwrap())
    }

    fn carpeta_prueba(nombre: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("omp-codigo-{nombre}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        d
    }

    #[test]
    fn lee_el_codigo_con_sus_variantes() {
        let c = codigo(XML);
        assert_eq!(descodificar(&c).unwrap(), XML);
        assert_eq!(descodificar(c.trim_end_matches('=')).unwrap(), XML);
        assert_eq!(descodificar(&c.replace('-', "+").replace('_', "/")).unwrap(), XML);
        let partido: String = c.chars().enumerate().flat_map(|(i, ch)| if i % 40 == 39 { vec![ch, '\r', '\n'] } else { vec![ch] }).collect();
        assert_eq!(descodificar(&format!("  {partido}\n")).unwrap(), XML);
    }

    #[test]
    fn rechaza_lo_que_no_es_un_codigo_de_poe2() {
        let c = codigo(XML);
        for malo in ["", "hola", "Item Class: Rings\nRarity: Rare", "https://poe.ninja/poe2/builds", &c[..c.len() / 2]] {
            assert!(descodificar(malo).is_err(), "{malo}");
        }
        assert!(descodificar(&codigo("<PathOfBuilding><Build level=\"1\"/></PathOfBuilding>")).unwrap_err().contains("Exile 1"));
        assert!(descodificar(&codigo("<html></html>")).is_err());
    }

    #[test]
    fn no_descomprime_sin_limite() {
        let bomba = format!("<PathOfBuilding2>{}</PathOfBuilding2>", " ".repeat(MAX_XML as usize));
        assert!(descodificar(&codigo(&bomba)).is_err());
    }

    #[test]
    fn nombres_de_archivo() {
        assert_eq!(nombre_por_defecto(XML), "Deadeye 92");
        assert_eq!(nombre_por_defecto(&XML.replace("Deadeye", "None")), "Ranger 92");
        assert_eq!(limpiar_nombre(r"..\..\Campeón: ñu/2 "), "Campeon nu 2");
        assert_eq!(limpiar_nombre("nul"), "nul build");
        assert_eq!(limpiar_nombre(" . "), "");
        assert_eq!(limpiar_nombre(&"a".repeat(200)).len(), MAX_NOMBRE);
    }

    #[test]
    fn guarda_sin_pisar_salvo_con_nombre() {
        let d = carpeta_prueba("guardar");
        let otra = XML.replace("mainSocketGroup=\"1\"", "mainSocketGroup=\"2\"");
        assert_eq!(guardar(&d, "", XML).unwrap().0, "Deadeye 92");
        assert_eq!(guardar(&d, "", XML).unwrap().0, "Deadeye 92");
        assert_eq!(guardar(&d, "", &otra).unwrap().0, "Deadeye 92 (2)");
        let (_, ruta) = guardar(&d, "Mi arquera", XML).unwrap();
        assert_eq!(guardar(&d, "Mi arquera", &otra).unwrap().1, ruta);
        assert_eq!(std::fs::read_to_string(&ruta).unwrap(), otra);
        assert_eq!(std::fs::read_dir(&d).unwrap().count(), 3);
        // Un código en la casilla del nombre no es un nombre.
        assert_eq!(guardar(&d, &codigo(XML).chars().take(MAX_NOMBRE).collect::<String>(), XML).unwrap().0, "Deadeye 92");
        let _ = std::fs::remove_dir_all(d);
    }

    #[test]
    fn resuelve_enlaces_de_pobbin_y_pastebin() {
        assert_eq!(resolver_url_build("https://pobb.in/AbC123_-xyz").unwrap(), Some("https://pobb.in/AbC123_-xyz/raw".into()));
        assert_eq!(resolver_url_build("https://pobb.in/AbC123/raw").unwrap(), Some("https://pobb.in/AbC123/raw".into()));
        assert_eq!(resolver_url_build("pobb.in/AbC123/").unwrap(), Some("https://pobb.in/AbC123/raw".into()));
        assert_eq!(resolver_url_build("https://pastebin.com/xYz7890a").unwrap(), Some("https://pastebin.com/raw/xYz7890a".into()));
        assert_eq!(resolver_url_build("https://pastebin.com/raw/xYz7890a").unwrap(), Some("https://pastebin.com/raw/xYz7890a".into()));
        assert_eq!(resolver_url_build("pastebin.com/xYz7890a").unwrap(), Some("https://pastebin.com/raw/xYz7890a".into()));
        assert_eq!(resolver_url_build("eNrtAAA").unwrap(), None);
        for malo in [
            "https://poe.ninja/poe2/builds/char",
            "https://pobb.in/",
            "https://pobb.in/raw",
            "https://pobb.in/a/b/c",
            "https://pastebin.com/raw",
            "https://pobb.in.evil.com/abc",
            "https://pobb.in:8080/abc",
        ] {
            assert!(resolver_url_build(malo).is_err(), "{malo}");
        }
    }

    #[test]
    fn solo_borra_las_pegadas() {
        let d = carpeta_prueba("borrar");
        let fuera = carpeta_prueba("borrar-fuera");
        let (_, propia) = guardar(&d, "Una", XML).unwrap();
        let (_, ajena) = guardar(&fuera, "Otra", XML).unwrap();
        let dir = std::fs::canonicalize(&d).unwrap();
        assert!(borrar(Some(&dir), &ajena.to_string_lossy()).is_err());
        assert!(borrar(None, &propia.to_string_lossy()).is_err());
        assert!(borrar(Some(&dir), &propia.to_string_lossy()).is_ok());
        assert!(ajena.exists() && !propia.exists());
        let _ = std::fs::remove_dir_all(d);
        let _ = std::fs::remove_dir_all(fuera);
    }
}
