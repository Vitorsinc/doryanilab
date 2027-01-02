//! «Cómo se calcula»: con qué habilidad, contra qué enemigo y en qué situación se calcula cada build.
//!
//! Es lo que en PoB2 se elige en su ventana. Aquí se guarda por build en `calculo-builds.json` y va con cada petición
//! (trabajador.lua lo aplica sobre la build cargada): el archivo de la build no se toca.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use tauri::{AppHandle, Manager};

use crate::pob::{en_segundo_plano, ruta_valida, segundos, Pob};
use crate::tr;

/// Solo lo que cambia respecto a la build. Lo que PoB2 no reconozca lo descarta trabajador.lua.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Ajustes {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    habilidad: Option<String>,
    /// Su nombre, para decir cuál era si la build deja de tenerla.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    nombre: Option<String>,
    /// Variante / parte de la habilidad principal (1-indexed, p. ej. Sand-Enhanced / Blood-Enhanced).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    parte: Option<u32>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    config: BTreeMap<String, Value>,
    /// Loadout activo en PoB2 (IDs de ItemSet, SkillSet y TreeSpec).
    #[serde(default, skip_serializing_if = "Option::is_none", rename = "itemSet")]
    item_set: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none", rename = "skillSet")]
    skill_set: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none", rename = "treeSpec")]
    tree_spec: Option<u32>,
    /// Piezas equipadas temporalmente desde el inventario propio o el carrito (hueco -> texto del ítem).
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty", rename = "itemsOverride")]
    items_override: BTreeMap<String, String>,
}

type Guardados = BTreeMap<String, Ajustes>;

/// Un guardado a la vez: se lee, se cambia y se escribe el archivo entero.
static ESCRIBIENDO: Mutex<()> = Mutex::new(());

fn archivo(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("calculo-builds.json"))
}

/// Windows no distingue mayúsculas en las rutas.
fn clave(ruta: &Path) -> String {
    ruta.to_string_lossy().to_lowercase()
}

fn leer(archivo: &Path) -> Guardados {
    std::fs::read(archivo).ok().and_then(|d| serde_json::from_slice(&d).ok()).unwrap_or_default()
}

fn guardar(archivo: &Path, ruta: &Path, ajustes: Option<Ajustes>) -> std::io::Result<()> {
    let _turno = ESCRIBIENDO.lock().unwrap_or_else(|e| e.into_inner());
    let mut todos = leer(archivo);
    match ajustes.filter(|a| *a != Ajustes::default()) {
        Some(a) => todos.insert(clave(ruta), a),
        None => todos.remove(&clave(ruta)),
    };
    let nuevo = archivo.with_extension("json.nuevo");
    if let Some(d) = archivo.parent() {
        std::fs::create_dir_all(d)?;
    }
    std::fs::write(&nuevo, serde_json::to_vec(&todos)?)?;
    std::fs::rename(nuevo, archivo)
}

/// Petición a trabajador.lua sobre una build, con su forma de calcular.
pub fn peticion(app: &AppHandle, cmd: &str, build: &str, resto: Value) -> Result<Value, String> {
    peticion_con_opciones(app, cmd, build, resto, true)
}

/// Igual que `peticion`, pero ignorando `itemsOverride` para evaluar siempre sobre la build base limpia.
pub fn peticion_base(app: &AppHandle, cmd: &str, build: &str, resto: Value) -> Result<Value, String> {
    peticion_con_opciones(app, cmd, build, resto, false)
}

fn peticion_con_opciones(app: &AppHandle, cmd: &str, build: &str, resto: Value, incluir_overrides: bool) -> Result<Value, String> {
    let ruta = ruta_valida(app, build)?;
    let mut p = Map::from_iter([("cmd".into(), json!(cmd)), ("build".into(), json!(ruta.to_string_lossy())), ("mtime".into(), json!(segundos(&ruta)))]);
    if let Some(mut a) = archivo(app).and_then(|f| leer(&f).remove(&clave(&ruta))) {
        if !incluir_overrides {
            a.items_override.clear();
        }
        if a != Ajustes::default() {
            // Como texto: trabajador.lua lo compara tal cual para saber si tiene que volver a cargar la build.
            p.insert("ajustes".into(), json!(serde_json::to_string(&a).map_err(|e| e.to_string())?));
        }
    }
    if let Value::Object(resto) = resto {
        p.extend(resto);
    }
    Ok(Value::Object(p))
}

/// Olvida los ajustes de una build borrada: otra con el mismo nombre empieza de cero.
pub fn olvidar(app: &AppHandle, ruta: &Path) {
    if let Some(f) = archivo(app).filter(|f| f.is_file()) {
        let _ = guardar(&f, ruta, None);
    }
}

/// Cambia con cada guardado: la ventana lo mira para saber si lo calculado sigue valiendo.
pub fn revision(app: &AppHandle) -> u64 {
    archivo(app)
        .and_then(|f| std::fs::metadata(f).ok()?.modified().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_millis() as u64)
}

/// Habilidades y opciones de la build, con lo que traía y lo que se ha cambiado en la app (`ajustes`).
#[tauri::command]
pub async fn pob_calculo(app: AppHandle, pob: tauri::State<'_, Pob>, build: String) -> Result<Value, String> {
    let ruta = ruta_valida(&app, &build)?;
    let ajustes = archivo(&app).and_then(|f| leer(&f).remove(&clave(&ruta))).unwrap_or_default();
    let mut r = en_segundo_plano(pob.inner().clone(), peticion(&app, "calculo", &build, Value::Null)?).await?;
    r["ajustes"] = json!(ajustes);
    Ok(r)
}

/// Guarda cómo se calcula una build. Sin nada cambiado, vuelve a calcularse como viene en su archivo.
#[tauri::command]
pub fn pob_calculo_guardar(app: AppHandle, build: String, ajustes: Ajustes) -> Result<(), String> {
    let ruta = ruta_valida(&app, &build)?;
    let archivo = archivo(&app).ok_or_else(|| tr!("No se encuentra la carpeta de datos de la app", "Couldn't find the app data folder"))?;
    guardar(&archivo, &ruta, Some(ajustes)).map_err(|e| tr!("No se pudo guardar: {e}", "Couldn't save: {e}"))
}

/// Copia los ajustes de «Cómo se calcula» de una build a otra (al importar/actualizar manteniendo el Cálculo).
#[tauri::command]
pub fn pob_calculo_copiar(app: AppHandle, origen: String, destino: String) -> Result<(), String> {
    let ruta_origen = ruta_valida(&app, &origen)?;
    let ruta_destino = ruta_valida(&app, &destino)?;
    let archivo = archivo(&app).ok_or_else(|| tr!("No se encuentra la carpeta de datos de la app", "Couldn't find the app data folder"))?;
    let ajustes = leer(&archivo).remove(&clave(&ruta_origen));
    if let Some(mut a) = ajustes {
        // No copiar equipo temporal al crear o importar otra build.
        a.items_override.clear();
        if a != Ajustes::default() {
            guardar(&archivo, &ruta_destino, Some(a)).map_err(|e| tr!("No se pudo guardar: {e}", "Couldn't save: {e}"))?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn guarda_por_build_y_olvida_lo_vacio() {
        let dir = std::env::temp_dir().join(format!("omp-calculo-{}", std::process::id()));
        let f = dir.join("calculo-builds.json");
        let ajustes = Ajustes { habilidad: Some("CyclonePlayer#1".into()), config: [("enemyIsBoss".to_string(), json!("Boss"))].into(), ..Default::default() };
        let (a, b) = (Path::new(r"C:\Builds\A.xml"), Path::new(r"C:\Builds\B.xml"));
        guardar(&f, a, Some(ajustes.clone())).unwrap();
        guardar(&f, b, Some(ajustes.clone())).unwrap();
        assert_eq!(leer(&f)[&clave(Path::new(r"c:\builds\a.XML"))], ajustes);
        guardar(&f, a, Some(Ajustes::default())).unwrap();
        assert_eq!(leer(&f).len(), 1);
        guardar(&f, b, None).unwrap();
        assert!(leer(&f).is_empty());
        std::fs::write(&f, "roto").unwrap();
        assert!(leer(&f).is_empty());
        let _ = std::fs::remove_dir_all(dir);
    }
}
