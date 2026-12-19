//! Lectura en tiempo de ejecución de arte de Path of Exile 2 desde la instalación local de
//! Path of Building 2 (`%APPDATA%\Path of Building Community (PoE2)`).
//!
//! No se redistribuye ni empaqueta ningún archivo de arte de GGG. Solo se aceptan nombres
//! validados contra una lista blanca cerrada y las respuestas se cachean en memoria.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;

/// Caché en memoria de data URLs (o `None` si el archivo/PoB2 no existe) para no releer disco.
#[derive(Default)]
pub struct CacheArte {
    cache: Mutex<HashMap<String, Option<String>>>,
}

impl CacheArte {
    pub fn new() -> Self {
        Self::default()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum RecursoArte {
    AssetPng(&'static str),
    TreeWebp(&'static str),
}

/// Valida `nombre` contra una lista blanca cerrada y devuelve el archivo literal correspondiente.
/// Nunca se construye una ruta concatenando texto recibido del frontend.
fn validar_nombre(nombre: &str) -> Option<RecursoArte> {
    use RecursoArte::{AssetPng, TreeWebp};
    match nombre {
        "itemsheaderwhiteleft" => Some(AssetPng("itemsheaderwhiteleft.png")),
        "itemsheaderwhitemiddle" => Some(AssetPng("itemsheaderwhitemiddle.png")),
        "itemsheaderwhiteright" => Some(AssetPng("itemsheaderwhiteright.png")),
        "itemsheadermagicleft" => Some(AssetPng("itemsheadermagicleft.png")),
        "itemsheadermagicmiddle" => Some(AssetPng("itemsheadermagicmiddle.png")),
        "itemsheadermagicright" => Some(AssetPng("itemsheadermagicright.png")),
        "itemsheaderrareleft" => Some(AssetPng("itemsheaderrareleft.png")),
        "itemsheaderraremiddle" => Some(AssetPng("itemsheaderraremiddle.png")),
        "itemsheaderrareright" => Some(AssetPng("itemsheaderrareright.png")),
        "itemsheaderuniqueleft" => Some(AssetPng("itemsheaderuniqueleft.png")),
        "itemsheaderuniquemiddle" => Some(AssetPng("itemsheaderuniquemiddle.png")),
        "itemsheaderuniqueright" => Some(AssetPng("itemsheaderuniqueright.png")),
        "itemsheadergemleft" => Some(AssetPng("itemsheadergemleft.png")),
        "itemsheadergemmiddle" => Some(AssetPng("itemsheadergemmiddle.png")),
        "itemsheadergemright" => Some(AssetPng("itemsheadergemright.png")),
        "itemsheaderfoilleft" => Some(AssetPng("itemsheaderfoilleft.png")),
        "itemsheaderfoilmiddle" => Some(AssetPng("itemsheaderfoilmiddle.png")),
        "itemsheaderfoilright" => Some(AssetPng("itemsheaderfoilright.png")),
        "itemsseparatorwhite" => Some(AssetPng("itemsseparatorwhite.png")),
        "itemsseparatormagic" => Some(AssetPng("itemsseparatormagic.png")),
        "itemsseparatorrare" => Some(AssetPng("itemsseparatorrare.png")),
        "itemsseparatorunique" => Some(AssetPng("itemsseparatorunique.png")),
        "itemsseparatorgem" => Some(AssetPng("itemsseparatorgem.png")),
        "itemsseparatorfoil" => Some(AssetPng("itemsseparatorfoil.png")),
        "background" => Some(TreeWebp("background.webp")),
        "background-druid" => Some(TreeWebp("background-druid.webp")),
        "background-duelist" => Some(TreeWebp("background-duelist.webp")),
        "background-huntress" => Some(TreeWebp("background-huntress.webp")),
        "background-mercenary" => Some(TreeWebp("background-mercenary.webp")),
        "background-monk" => Some(TreeWebp("background-monk.webp")),
        "background-ranger" => Some(TreeWebp("background-ranger.webp")),
        "background-shadow" => Some(TreeWebp("background-shadow.webp")),
        "background-sorceress" => Some(TreeWebp("background-sorceress.webp")),
        "background-warrior" => Some(TreeWebp("background-warrior.webp")),
        "background-witch" => Some(TreeWebp("background-witch.webp")),
        _ => None,
    }
}

/// Devuelve la carpeta de Path of Building 2 si existe y contiene el ejecutable o `manifest.xml`.
pub(crate) fn carpeta_pob2() -> Option<PathBuf> {
    let appdata = std::env::var("APPDATA").ok()?;
    let dir = PathBuf::from(appdata).join("Path of Building Community (PoE2)");
    let valida = dir.join("Path of Building-PoE2.exe").is_file() || dir.join("manifest.xml").is_file();
    valida.then_some(dir)
}

/// Interpreta el nombre de una carpeta de versión en `TreeData` (p. ej. `0_4`, `1_0`) como tupla numérica.
fn parsear_version(nombre: &str) -> Option<Vec<u32>> {
    let partes: Option<Vec<u32>> = nombre.split('_').map(|p| p.parse::<u32>().ok()).collect();
    partes.filter(|v| !v.is_empty())
}

/// Busca `archivo` dentro de `TreeData\<versión>\` eligiendo la carpeta de versión numérica más alta que lo contenga.
fn buscar_en_tree_data(base_pob2: &Path, archivo: &str) -> Option<PathBuf> {
    let tree_dir = base_pob2.join("TreeData");
    let entradas = std::fs::read_dir(tree_dir).ok()?;
    let mut versiones: Vec<(Vec<u32>, PathBuf)> = Vec::new();
    for entrada in entradas.flatten() {
        let ruta = entrada.path();
        if !ruta.is_dir() {
            continue;
        }
        let Ok(nombre) = entrada.file_name().into_string() else {
            continue;
        };
        if let Some(ver) = parsear_version(&nombre) {
            versiones.push((ver, ruta));
        }
    }
    versiones.sort_by(|a, b| b.0.cmp(&a.0));
    for (_, dir) in versiones {
        let candidato = dir.join(archivo);
        if candidato.is_file() {
            return Some(candidato);
        }
    }
    None
}

fn cargar_desde_disco(recurso: RecursoArte) -> Option<String> {
    let base = carpeta_pob2()?;
    let (ruta, mime) = match recurso {
        RecursoArte::AssetPng(archivo) => (base.join("Assets").join(archivo), "image/png"),
        RecursoArte::TreeWebp(archivo) => (buscar_en_tree_data(&base, archivo)?, "image/webp"),
    };
    let bytes = std::fs::read(ruta).ok()?;
    let b64 = STANDARD.encode(&bytes);
    Some(format!("data:{mime};base64,{b64}"))
}

#[tauri::command]
pub async fn arte_pob2(
    cache: tauri::State<'_, CacheArte>,
    nombre: String,
) -> Result<Option<String>, String> {
    let recurso = validar_nombre(&nombre)
        .ok_or_else(|| format!("Recurso de arte no permitido: {nombre}"))?;
    {
        let mapa = cache.cache.lock().unwrap();
        if let Some(hit) = mapa.get(&nombre) {
            return Ok(hit.clone());
        }
    }
    let resultado = cargar_desde_disco(recurso);
    cache.cache.lock().unwrap().insert(nombre, resultado.clone());
    Ok(resultado)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lista_blanca_valida_recursos_permitidos() {
        assert_eq!(validar_nombre("itemsheaderrareleft"), Some(RecursoArte::AssetPng("itemsheaderrareleft.png")));
        assert_eq!(validar_nombre("itemsseparatorfoil"), Some(RecursoArte::AssetPng("itemsseparatorfoil.png")));
        assert_eq!(validar_nombre("background-ranger"), Some(RecursoArte::TreeWebp("background-ranger.webp")));
        assert_eq!(validar_nombre("background"), Some(RecursoArte::TreeWebp("background.webp")));
    }

    #[test]
    fn lista_blanca_rechaza_rutas_y_desconocidos() {
        assert_eq!(validar_nombre("../manifest.xml"), None);
        assert_eq!(validar_nombre("itemsheaderwhiteleft.png"), None);
        assert_eq!(validar_nombre("background-deadeye"), None);
        assert_eq!(validar_nombre(""), None);
    }

    #[test]
    fn ordena_versiones_de_tree_data_como_numeros() {
        let mut vers: Vec<_> = ["0_2", "0_10", "1_0", "0_9", "Assets", "1_2"]
            .into_iter()
            .filter_map(|n| parsear_version(n).map(|v| (v, n)))
            .collect();
        vers.sort_by(|a, b| b.0.cmp(&a.0));
        let orden: Vec<_> = vers.into_iter().map(|(_, n)| n).collect();
        assert_eq!(orden, vec!["1_2", "1_0", "0_10", "0_9", "0_2"]);
    }
}
