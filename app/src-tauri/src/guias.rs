//! «Comparar con una guía»: builds del planificador del juego (archivos `.build`, JSON) frente a la build de PoB2.
//!
//! Los guarda el juego en Documentos\My Games\Path of Exile 2\BuildPlanner. Aquí solo se leen, nunca se escriben.
//! Formato: https://www.pathofexile.com/developer/docs/game#buildplanner

use crate::pob::{en_segundo_plano, Pob};
use crate::tr;
use serde::Serialize;
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use tauri::AppHandle;

/// Los del juego ocupan unos 10 KB: uno mucho mayor no es una guía.
const MAXIMO: u64 = 2 * 1024 * 1024;

#[derive(Serialize)]
pub struct Guia {
    /// Nombre del archivo, con el que se pide la comparación.
    archivo: String,
    nombre: String,
    autor: Option<String>,
}

fn carpetas() -> Vec<PathBuf> {
    crate::archivos::carpetas_juego().into_iter().map(|d| d.join("BuildPlanner")).filter(|d| d.is_dir()).collect()
}

fn es_build(ruta: &Path) -> bool {
    ruta.extension().is_some_and(|x| x.eq_ignore_ascii_case("build"))
}

fn leer(ruta: &Path) -> Result<Value, String> {
    let ilegible = |e: String| tr!("No se puede leer la guía: {e}", "Couldn't read the guide: {e}");
    let meta = std::fs::metadata(ruta).map_err(|_| tr!("Esa guía ya no está en el planificador del juego", "That guide is no longer in the in-game planner"))?;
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

fn listar(dir: &Path) -> Vec<Guia> {
    let Ok(entradas) = std::fs::read_dir(dir) else { return Vec::new() };
    entradas
        .flatten()
        .filter(|e| es_build(&e.path()))
        .filter_map(|e| {
            let v = leer(&e.path()).ok().filter(con_contenido)?;
            let archivo = e.file_name().into_string().ok()?;
            let texto = |k: &str| v[k].as_str().map(str::trim).filter(|t| !t.is_empty()).map(String::from);
            Some(Guia {
                nombre: texto("name").unwrap_or_else(|| Path::new(&archivo).file_stem().unwrap_or_default().to_string_lossy().into_owned()),
                autor: texto("author"),
                archivo,
            })
        })
        .collect()
}

/// Ruta de una guía a partir del nombre de su archivo, que no puede salir de la carpeta.
fn ruta_guia(carpetas: &[PathBuf], archivo: &str) -> Option<PathBuf> {
    let suelto = Path::new(archivo).file_name().is_some_and(|n| n == archivo) && !archivo.contains(['/', '\\', ':']);
    carpetas.iter().map(|d| d.join(archivo)).find(|p| suelto && es_build(p) && p.is_file())
}

/// Builds del planificador del juego que tienen algo que comparar.
#[tauri::command]
pub async fn guias_listar() -> Vec<Guia> {
    let mut v: Vec<Guia> = carpetas().iter().flat_map(|d| listar(d)).collect();
    v.sort_by_key(|g| g.nombre.to_lowercase());
    v
}

/// La build de PoB2 y una guía, con los ids del juego ya traducidos a nombres (`compararGuia` en trabajador.lua).
#[tauri::command]
pub async fn guia_comparar(app: AppHandle, pob: tauri::State<'_, Pob>, build: String, archivo: String) -> Result<Value, String> {
    let guia = ruta_guia(&carpetas(), &archivo).ok_or_else(|| tr!("Esa guía ya no está en el planificador del juego", "That guide is no longer in the in-game planner"))?;
    let peticion = crate::pob_calculo::peticion(&app, "guia", &build, json!({ "guia": leer(&guia)? }))?;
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

        let v = listar(&dir);
        assert_eq!(v.len(), 1);
        assert_eq!((v[0].archivo.as_str(), v[0].nombre.as_str()), ("a.build", "Guía"));
        assert!(v[0].autor.is_none());

        let carpetas = [dir.clone()];
        assert!(ruta_guia(&carpetas, "a.build").is_some());
        for malo in ["b.txt", "../a.build", "x/../a.build", "C:a.build", "no.build", ""] {
            assert!(ruta_guia(&carpetas, malo).is_none(), "{malo}");
        }
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
