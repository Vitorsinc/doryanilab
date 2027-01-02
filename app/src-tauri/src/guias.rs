//! «Comparar con una guía»: builds del planificador del juego (archivos `.build`, JSON) y personajes de PoB2
//! (archivos `.xml` importados como guía) frente a la build activa de PoB2.
//!
//! Las del juego están en Documentos\My Games\Path of Exile 2\BuildPlanner (aquí solo se leen, nunca se escriben).
//! Las importadas por el usuario (`.build` o personajes PoB2 `.xml`) se guardan en los datos de DoryaniLab (`app_data_dir/guias`).
//! Formato `.build`: https://www.pathofexile.com/developer/docs/game#buildplanner

use crate::pob::{en_segundo_plano, segundos, Pob};
use crate::pob_codigo;
use crate::tr;
use serde::Serialize;
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

/// Los `.build` del juego ocupan unos 10 KB: uno mucho mayor no es una guía.
const MAXIMO: u64 = 2 * 1024 * 1024;
/// Tope para un XML de PoB2 guardado como guía (mismo límite que en `pob_codigo.rs`).
const MAX_XML: u64 = 16 * 1024 * 1024;
/// Prefijo para distinguir las guías importadas en la app de las del planificador del juego (y evitar colisiones).
const PREFIJO_IMPORTADA: &str = "importada:";

#[derive(Serialize, Clone, Debug)]
pub struct Guia {
    /// Identificador con el que se pide la comparación (`archivo.build`, `importada:archivo.build` o `importada:archivo.xml`).
    archivo: String,
    nombre: String,
    autor: Option<String>,
    #[serde(default)]
    importada: bool,
    /// `"pob"` si viene de un personaje de PoB2 / poe.ninja; `"planner"` si es un `.build`.
    #[serde(skip_serializing_if = "Option::is_none")]
    tipo: Option<&'static str>,
    /// Clase y nivel del personaje PoB2 (p. ej. "Deadeye · Nv. 95").
    #[serde(skip_serializing_if = "Option::is_none")]
    subtitulo: Option<String>,
    /// Fecha de modificación del archivo (segundos UNIX) para detectar ediciones en disco.
    mtime: u64,
}

fn carpetas() -> Vec<PathBuf> {
    crate::archivos::carpetas_juego().into_iter().map(|d| d.join("BuildPlanner")).filter(|d| d.is_dir()).collect()
}

fn carpeta_importadas(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("guias"))
}

fn es_build(ruta: &Path) -> bool {
    ruta.extension().is_some_and(|x| x.eq_ignore_ascii_case("build"))
}

fn es_xml(ruta: &Path) -> bool {
    ruta.extension().is_some_and(|x| x.eq_ignore_ascii_case("xml"))
}

fn es_nombre_suelto(archivo: &str, permite_xml: bool) -> bool {
    let ruta = Path::new(archivo);
    let extension_ok = es_build(ruta) || (permite_xml && es_xml(ruta));
    ruta.file_name().is_some_and(|n| n == archivo) && !archivo.contains(['/', '\\', ':']) && extension_ok
}

fn nombre_archivo_seguro(archivo: &str, nombre_guia: Option<&str>) -> String {
    let base = Path::new(archivo)
        .file_stem()
        .and_then(|s| s.to_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| nombre_guia.map(str::trim).filter(|s| !s.is_empty()))
        .unwrap_or("guia");
    let mut limpio = String::new();
    let mut guion = false;
    for ch in base.chars() {
        let ok = ch.is_ascii_alphanumeric() || matches!(ch, ' ' | '-' | '_' | '.');
        if ok {
            limpio.push(ch);
            guion = false;
        } else if !guion && !limpio.is_empty() {
            limpio.push('-');
            guion = true;
        }
    }
    let recortado: String = limpio.trim_matches([' ', '-', '_', '.']).chars().take(60).collect();
    let stem = if recortado.is_empty() { "guia" } else { recortado.trim_end_matches('.') };
    format!("{stem}.build")
}

fn leer(ruta: &Path) -> Result<Value, String> {
    let ilegible = |e: String| tr!("No se puede leer la guía: {e}", "Couldn't read the guide: {e}");
    let meta = std::fs::metadata(ruta).map_err(|_| tr!("Esa guía ya no existe", "That guide no longer exists"))?;
    if meta.len() > MAXIMO {
        return Err(ilegible(tr!("el archivo es demasiado grande", "the file is too large")));
    }
    let texto = std::fs::read_to_string(ruta).map_err(|e| ilegible(e.to_string()))?;
    interpretar(&texto).map_err(ilegible)
}

/// El contenido de un archivo `.build`.
pub(crate) fn interpretar(texto: &str) -> Result<Value, String> {
    if texto.len() as u64 > MAXIMO {
        return Err(tr!("el archivo es demasiado grande", "the file is too large"));
    }
    let v: Value = serde_json::from_str(texto.trim_start_matches('\u{feff}')).map_err(|e| e.to_string())?;
    if v.is_object() { Ok(v) } else { Err(tr!("no es una build del planificador", "it isn't a planner build")) }
}

/// Algo que comparar: hay guías que solo llevan el nombre.
fn con_contenido(v: &Value) -> bool {
    ["passives", "skills", "inventory_slots"].iter().any(|k| v[*k].as_array().is_some_and(|a| !a.is_empty()))
}

fn guia_de_valor(v: &Value, nombre_archivo: String, importada: bool, mtime: u64) -> Guia {
    let texto = |k: &str| v[k].as_str().map(str::trim).filter(|t| !t.is_empty()).map(String::from);
    let archivo = if importada { format!("{PREFIJO_IMPORTADA}{nombre_archivo}") } else { nombre_archivo.clone() };
    Guia {
        nombre: texto("name").unwrap_or_else(|| Path::new(&nombre_archivo).file_stem().unwrap_or_default().to_string_lossy().into_owned()),
        autor: texto("author"),
        archivo,
        importada,
        tipo: Some("planner"),
        subtitulo: None,
        mtime,
    }
}

fn subtitulo_pob(xml: &str) -> Option<String> {
    let clase = pob_codigo::atributo_build(xml, "ascendClassName").or_else(|| pob_codigo::atributo_build(xml, "className"));
    let nivel = pob_codigo::atributo_build(xml, "level");
    match (clase, nivel) {
        (Some(c), Some(n)) => Some(tr!("{c} · Nv. {n}", "{c} · Lv. {n}")),
        (Some(c), None) => Some(c.to_string()),
        (None, Some(n)) => Some(tr!("Nv. {n}", "Lv. {n}")),
        (None, None) => None,
    }
}

fn guia_de_xml_contenido(xml: &str, nombre_archivo: String, mtime: u64) -> Option<Guia> {
    if !xml.contains("<PathOfBuilding2") {
        return None;
    }
    let nombre = Path::new(&nombre_archivo).file_stem().unwrap_or_default().to_string_lossy().into_owned();
    Some(Guia {
        archivo: format!("{PREFIJO_IMPORTADA}{nombre_archivo}"),
        nombre,
        autor: None,
        importada: true,
        tipo: Some("pob"),
        subtitulo: subtitulo_pob(xml),
        mtime,
    })
}

fn leer_guia_xml(ruta: &Path, nombre_archivo: String) -> Option<Guia> {
    let meta = std::fs::metadata(ruta).ok()?;
    if meta.len() > MAX_XML {
        return None;
    }
    let xml = std::fs::read_to_string(ruta).ok()?;
    guia_de_xml_contenido(&xml, nombre_archivo, segundos(ruta))
}

fn listar_en(dir: &Path, importada: bool) -> Vec<Guia> {
    let Ok(entradas) = std::fs::read_dir(dir) else { return Vec::new() };
    entradas
        .flatten()
        .filter_map(|e| {
            let ruta = e.path();
            let archivo = e.file_name().into_string().ok()?;
            if es_build(&ruta) {
                let v = leer(&ruta).ok().filter(con_contenido)?;
                Some(guia_de_valor(&v, archivo, importada, segundos(&ruta)))
            } else if importada && es_xml(&ruta) {
                leer_guia_xml(&ruta, archivo)
            } else {
                None
            }
        })
        .collect()
}

/// Ruta de una guía a partir de su identificador, sin poder salir nunca de la carpeta correspondiente.
fn ruta_guia_origen(carpetas_juego: &[PathBuf], dir_importadas: Option<&Path>, archivo: &str) -> Option<PathBuf> {
    if let Some(nombre) = archivo.strip_prefix(PREFIJO_IMPORTADA) {
        let dir = dir_importadas?;
        if !es_nombre_suelto(nombre, true) {
            return None;
        }
        let ruta = dir.join(nombre);
        return ruta.is_file().then_some(ruta);
    }
    if !es_nombre_suelto(archivo, false) {
        return None;
    }
    carpetas_juego.iter().map(|d| d.join(archivo)).find(|p| p.is_file())
}

fn guardar_importada(dir: &Path, contenido: &str, archivo: &str) -> Result<Guia, String> {
    let v = interpretar(contenido).map_err(|e| tr!("No se puede leer la guía: {e}", "Couldn't read the guide: {e}"))?;
    if !con_contenido(&v) {
        return Err(tr!(
            "El archivo .build no contiene pasivas, skills ni equipo que comparar",
            "The .build file has no passives, skills or gear to compare"
        ));
    }
    std::fs::create_dir_all(dir).map_err(|e| tr!("No se puede guardar la guía importada: {e}", "Couldn't save the imported guide: {e}"))?;
    let nombre_fichero = nombre_archivo_seguro(archivo, v["name"].as_str());
    let destino = dir.join(&nombre_fichero);
    let tmp = dir.join(format!(".{nombre_fichero}.tmp"));
    let limpio = contenido.trim_start_matches('\u{feff}');
    std::fs::write(&tmp, limpio).map_err(|e| tr!("No se puede guardar la guía importada: {e}", "Couldn't save the imported guide: {e}"))?;
    if let Err(e) = std::fs::rename(&tmp, &destino) {
        let _ = std::fs::remove_file(&tmp);
        return Err(tr!("No se puede guardar la guía importada: {e}", "Couldn't save the imported guide: {e}"));
    }
    Ok(guia_de_valor(&v, nombre_fichero, true, segundos(&destino)))
}

fn guardar_codigo_importado(dir: &Path, nombre: &str, xml: &str) -> Result<Guia, String> {
    if !xml.contains("<PathOfBuilding2") {
        return Err(tr!(
            "Eso no es un código de Path of Building 2. Cópialo entero y pégalo otra vez",
            "That isn't a Path of Building 2 code. Copy all of it and paste it again"
        ));
    }
    let error = |e: std::io::Error| tr!("No se puede guardar la guía importada: {e}", "Couldn't save the imported guide: {e}");
    std::fs::create_dir_all(dir).map_err(error)?;
    let elegido = if pob_codigo::parece_codigo(nombre) { String::new() } else { pob_codigo::limpiar_nombre(nombre) };
    let ruta_de = |n: &str| dir.join(format!("{n}.xml"));
    let final_nombre = if elegido.is_empty() {
        let base = pob_codigo::limpiar_nombre(&pob_codigo::nombre_por_defecto(xml));
        let base = if base.is_empty() { "Personaje".to_string() } else { base };
        let libre = |n: &String| std::fs::read(ruta_de(n)).map_or(true, |actual| actual == xml.as_bytes());
        std::iter::once(base.clone())
            .chain((2..1000).map(|i| format!("{base} ({i})")))
            .find(libre)
            .ok_or_else(|| tr!("Hay demasiadas guías con ese nombre", "There are too many guides with that name"))?
    } else {
        elegido
    };
    let nombre_fichero = format!("{final_nombre}.xml");
    let destino = dir.join(&nombre_fichero);
    let tmp = dir.join(format!(".{nombre_fichero}.tmp"));
    std::fs::write(&tmp, xml).map_err(error)?;
    if let Err(e) = std::fs::rename(&tmp, &destino) {
        let _ = std::fs::remove_file(&tmp);
        return Err(error(e));
    }
    guia_de_xml_contenido(xml, nombre_fichero, segundos(&destino)).ok_or_else(|| {
        tr!("No se pudo leer la guía guardada", "Couldn't read the saved guide")
    })
}

fn borrar_importada(dir: &Path, archivo: &str) -> Result<(), String> {
    let nombre = archivo
        .strip_prefix(PREFIJO_IMPORTADA)
        .filter(|n| es_nombre_suelto(n, true))
        .ok_or_else(|| tr!("Solo se pueden borrar guías importadas desde DoryaniLab", "Only guides imported into DoryaniLab can be deleted"))?;
    let ruta = dir.join(nombre);
    if !ruta.is_file() {
        return Err(tr!("Esa guía ya no existe", "That guide no longer exists"));
    }
    std::fs::remove_file(&ruta).map_err(|e| tr!("No se pudo borrar la guía: {e}", "Couldn't delete the guide: {e}"))
}

/// Builds del planificador del juego y guías importadas en la app (`.build` y personajes PoB2 `.xml`).
#[tauri::command]
pub async fn guias_listar(app: AppHandle) -> Vec<Guia> {
    let mut v: Vec<Guia> = carpetas().iter().flat_map(|d| listar_en(d, false)).collect();
    if let Some(dir) = carpeta_importadas(&app).filter(|d| d.is_dir()) {
        v.extend(listar_en(&dir, true));
    }
    v.sort_by_key(|g| g.nombre.to_lowercase());
    v
}

/// Guarda un archivo `.build` en la carpeta de datos de la app como guía (nunca toca la carpeta del juego).
#[tauri::command]
pub async fn guia_importar(app: AppHandle, contenido: String, archivo: String) -> Result<Guia, String> {
    let dir = carpeta_importadas(&app).ok_or_else(|| tr!("No se pudo localizar la carpeta de datos de la app", "Couldn't locate the app data folder"))?;
    guardar_importada(&dir, &contenido, &archivo)
}

/// Guarda otro personaje de PoB2 / poe.ninja / pobb.in / pastebin como guía para compararlo contra el personaje activo.
#[tauri::command]
pub async fn guia_importar_codigo(
    app: AppHandle,
    red: tauri::State<'_, crate::red::Red>,
    nombre: String,
    codigo: String,
) -> Result<Guia, String> {
    let xml = pob_codigo::obtener_xml_codigo(&red, &codigo).await?;
    let dir = carpeta_importadas(&app).ok_or_else(|| tr!("No se pudo localizar la carpeta de datos de la app", "Couldn't locate the app data folder"))?;
    guardar_codigo_importado(&dir, &nombre, &xml)
}

/// Borra una guía importada previamente en la app (nunca toca las del planificador del juego ni tus builds).
#[tauri::command]
pub async fn guia_borrar(app: AppHandle, archivo: String) -> Result<(), String> {
    let dir = carpeta_importadas(&app).ok_or_else(|| tr!("No se pudo localizar la carpeta de datos de la app", "Couldn't locate the app data folder"))?;
    borrar_importada(&dir, &archivo)
}

/// La build de PoB2 y una guía (`.build` del planificador o personaje PoB2 `.xml`), con ids y piezas comparables.
#[tauri::command]
pub async fn guia_comparar(app: AppHandle, pob: tauri::State<'_, Pob>, build: String, archivo: String) -> Result<Value, String> {
    let importadas = carpeta_importadas(&app);
    let guia = ruta_guia_origen(&carpetas(), importadas.as_deref(), &archivo)
        .ok_or_else(|| tr!("Esa guía ya no existe", "That guide no longer exists"))?;
    let peticion = if es_xml(&guia) {
        crate::pob_calculo::peticion(
            &app,
            "guia_pob",
            &build,
            json!({ "guia_ruta": guia.to_string_lossy(), "guia_mtime": segundos(&guia) }),
        )?
    } else {
        crate::pob_calculo::peticion(&app, "guia", &build, json!({ "guia": leer(&guia)? }))?
    };
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Stats de la build antes y después de cada cambio que pide una guía, hecho él solo (`cambioGuia` en trabajador.lua).
#[tauri::command]
pub async fn guia_cambios(app: AppHandle, pob: tauri::State<'_, Pob>, build: String, cambios: Vec<Value>) -> Result<Value, String> {
    let peticion = crate::pob_calculo::peticion(&app, "guia_cambios", &build, json!({ "cambios": cambios }))?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lista_solo_guias_con_contenido_y_no_sale_de_la_carpeta() {
        let dir = std::env::temp_dir().join(format!("doryanilab-guias-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("a.build"), "\u{feff}{\"name\":\"Guía\",\"author\":\" \",\"passives\":[\"rage1\"]}").unwrap();
        std::fs::write(dir.join("vacia.build"), r#"{"name":"My Character"}"#).unwrap();
        std::fs::write(dir.join("rota.build"), "{").unwrap();
        std::fs::write(dir.join("b.txt"), r#"{"passives":["rage1"]}"#).unwrap();
        std::fs::write(dir.join("c.xml"), "<PathOfBuilding2><Build level=\"90\" ascendClassName=\"Deadeye\"/></PathOfBuilding2>").unwrap();

        let v = listar_en(&dir, false);
        assert_eq!(v.len(), 1);
        assert_eq!((v[0].archivo.as_str(), v[0].nombre.as_str(), v[0].importada), ("a.build", "Guía", false));
        assert!(v[0].autor.is_none());

        let carpetas = [dir.clone()];
        assert!(ruta_guia_origen(&carpetas, None, "a.build").is_some());
        for malo in ["b.txt", "c.xml", "../a.build", "x/../a.build", "C:a.build", "no.build", "", "importada:a.build"] {
            assert!(ruta_guia_origen(&carpetas, None, malo).is_none(), "{malo}");
        }
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn importa_lista_resuelve_y_borra_guias_de_la_app_sin_tocar_el_juego() {
        let base = std::env::temp_dir().join(format!("doryanilab-guias-imp-{}", std::process::id()));
        let juego = base.join("juego");
        let app = base.join("app");
        std::fs::create_dir_all(&juego).unwrap();
        std::fs::write(juego.join("DualDarth.build"), r#"{"name":"Juego","passives":["n1"]}"#).unwrap();

        // Rechaza vacías y rotas.
        assert!(guardar_importada(&app, r#"{"name":"Vacía"}"#, "vacia.build").is_err());
        assert!(guardar_importada(&app, "{", "rota.build").is_err());

        // Importa correctamente con saneado de nombre.
        let g = guardar_importada(&app, "\u{feff}{\"name\":\"DualDarth Guía\",\"author\":\"Darth\",\"passives\":[\"p1\"]}", "DualDarth: [1.0]?.build").unwrap();
        assert!(g.importada);
        assert_eq!(g.tipo, Some("planner"));
        assert_eq!(g.nombre, "DualDarth Guía");
        assert_eq!(g.autor.as_deref(), Some("Darth"));
        assert!(g.archivo.starts_with(PREFIJO_IMPORTADA) && g.archivo.ends_with(".build"));

        // Importa un personaje PoB2 XML como guía.
        let xml = r#"<PathOfBuilding2><Build level="95" className="Ranger" ascendClassName="Deadeye"/></PathOfBuilding2>"#;
        let gpob = guardar_codigo_importado(&app, "Referencia Top", xml).unwrap();
        assert!(gpob.importada);
        assert_eq!(gpob.tipo, Some("pob"));
        assert_eq!(gpob.nombre, "Referencia Top");
        assert_eq!(gpob.archivo, "importada:Referencia Top.xml");
        assert!(gpob.subtitulo.as_deref().is_some_and(|s| s.contains("Deadeye") && s.contains("95")));

        // Sin nombre usa ascendencia + nivel sin pisar otra guía distinta.
        let xml2 = r#"<PathOfBuilding2><Build level="95" className="Ranger" ascendClassName="Deadeye"/><Notes>2</Notes></PathOfBuilding2>"#;
        let gauto1 = guardar_codigo_importado(&app, "", xml).unwrap();
        let gauto2 = guardar_codigo_importado(&app, "", xml2).unwrap();
        assert_eq!(gauto1.nombre, "Deadeye 95");
        assert_eq!(gauto2.nombre, "Deadeye 95 (2)");

        let importadas = listar_en(&app, true);
        assert_eq!(importadas.len(), 4);

        assert!(ruta_guia_origen(&[juego.clone()], Some(&app), &g.archivo).is_some());
        assert!(ruta_guia_origen(&[juego.clone()], Some(&app), &gpob.archivo).is_some());
        assert!(ruta_guia_origen(&[juego.clone()], Some(&app), "DualDarth.build").is_some());
        assert!(ruta_guia_origen(&[juego.clone()], Some(&app), "importada:../juego/DualDarth.build").is_none());

        // Nunca deja borrar una guía del planificador del juego.
        assert!(borrar_importada(&app, "DualDarth.build").is_err());
        assert!(juego.join("DualDarth.build").is_file());
        assert!(borrar_importada(&app, "importada:../juego/DualDarth.build").is_err());

        // Sí borra tanto .build como .xml importados.
        borrar_importada(&app, &g.archivo).unwrap();
        borrar_importada(&app, &gpob.archivo).unwrap();
        borrar_importada(&app, &gauto1.archivo).unwrap();
        borrar_importada(&app, &gauto2.archivo).unwrap();
        assert!(listar_en(&app, true).is_empty());

        std::fs::remove_dir_all(&base).unwrap();
    }
}
