//! Builds pegadas como código de Path of Building 2: el «Import Code for Path of Building» de la página de un
//! personaje en poe.ninja o el que da el propio PoB2 en Import/Export.
//!
//! El código es el XML de la build comprimido con zlib y en base64 (con `-` y `_`). Todo se hace en local: el
//! portapapeles se lee una vez, al pulsar el botón, y la build se guarda en la carpeta de datos de la app, nunca en
//! la de PoB2. No se consulta poe.ninja: sus páginas de personajes no están abiertas a otras aplicaciones.

use crate::tr;
use std::io::Read;
use std::path::{Path, PathBuf};

use base64::alphabet::URL_SAFE;
use base64::engine::{DecodePaddingMode, GeneralPurpose, GeneralPurposeConfig};
use base64::Engine;
use serde::Serialize;
use tauri::{AppHandle, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;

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
}

/// Carpeta de las builds pegadas (`%APPDATA%\com.vitorsinc.onmypath\builds`). Puede no existir todavía.
pub fn carpeta(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("builds"))
}

fn descodificar(texto: &str) -> Result<String, String> {
    let codigo: String = texto.trim_start_matches('\u{feff}').split_whitespace().collect();
    if codigo.starts_with("http://") || codigo.starts_with("https://") {
        return Err(tr!(
            "Has copiado un enlace. Copia el código de la build, que es un texto largo sin espacios",
            "You copied a link. Copy the build code itself, a long text with no spaces"
        ));
    }
    let no_es_codigo = || {
        tr!(
            "En el portapapeles no hay un código de Path of Building 2. Cópialo y vuelve a pulsar",
            "There's no Path of Building 2 code on the clipboard. Copy it and press again"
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
fn atributo_build<'a>(xml: &'a str, nombre: &str) -> Option<&'a str> {
    let resto = &xml[xml.find("<Build ")? + 6..];
    let etiqueta = &resto[..resto.find('>')?];
    let inicio = etiqueta.find(&format!(" {nombre}=\""))? + nombre.len() + 3;
    let valor = &etiqueta[inicio..];
    Some(&valor[..valor.find('"')?]).filter(|v| !v.is_empty() && *v != "None" && *v != "nil")
}

/// «Deadeye 92»: la ascendencia (o la clase) y el nivel, que es lo que trae el código.
fn nombre_por_defecto(xml: &str) -> String {
    let clase = atributo_build(xml, "ascendClassName").or_else(|| atributo_build(xml, "className")).unwrap_or("Build");
    let nivel = atributo_build(xml, "level").unwrap_or_default();
    format!("{clase} {nivel}")
}

/// Nombre válido como archivo de Windows. Solo ASCII: PoB2 abre la build con la API ANSI de Lua.
fn limpiar_nombre(nombre: &str) -> String {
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
    let elegido = limpiar_nombre(nombre);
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

/// Botón «Pegar código»: lee el portapapeles una vez y guarda la build.
#[tauri::command]
pub async fn pob_pegar_codigo(app: AppHandle, nombre: String) -> Result<BuildPegada, String> {
    let texto = app.clipboard().read_text().unwrap_or_default();
    let xml = descodificar(&texto)?;
    let dir = carpeta(&app).ok_or_else(|| tr!("No se encuentra la carpeta de datos de la app", "Couldn't find the app data folder"))?;
    let (nombre, ruta) = guardar(&dir, &nombre, &xml)?;
    Ok(BuildPegada { nombre, ruta: ruta.to_string_lossy().into_owned(), xml })
}

/// Borra una build pegada. Las de PoB2 no se tocan.
#[tauri::command]
pub async fn pob_borrar_pegada(app: AppHandle, ruta: String) -> Result<(), String> {
    let dir = carpeta(&app).and_then(|d| std::fs::canonicalize(d).ok());
    borrar(dir.as_deref(), &ruta)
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
        let _ = std::fs::remove_dir_all(d);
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
