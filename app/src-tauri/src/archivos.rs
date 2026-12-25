// Archivos locales del juego y de otras herramientas que ayudan a configurar la app.
// Solo lectura: la configuración del juego (poe2_production_Config.ini), la lista de filtros (.filter),
// el registro (Client.txt), las builds de PoB2 y las bibliotecas de Steam. Nunca se escribe en ellos.

use serde::Serialize;
use std::path::{Path, PathBuf};

/// Nombre del archivo de configuración que guarda el juego en Documentos\My Games\Path of Exile 2.
const CONFIG: &str = "poe2_production_Config.ini";

/// Carpetas «Documentos\My Games\Path of Exile 2» posibles (también si Documentos está en OneDrive).
pub(crate) fn carpetas_juego() -> Vec<PathBuf> {
    let mut v = Vec::new();
    for var in ["USERPROFILE", "OneDrive", "OneDriveConsumer"] {
        if let Ok(base) = std::env::var(var) {
            for documentos in ["Documents", "Documentos"] {
                v.push(PathBuf::from(&base).join(documentos).join("My Games").join("Path of Exile 2"));
            }
        }
    }
    v.retain(|d| d.is_dir());
    v.dedup();
    v
}

/// Carpeta del juego en Documentos: la que tiene la configuración más reciente.
fn carpeta_juego() -> Option<PathBuf> {
    carpetas_juego().into_iter().max_by_key(|d| modificado(&d.join(CONFIG)))
}

fn modificado(ruta: &Path) -> u64 {
    std::fs::metadata(ruta)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_secs())
}

// ---------- Configuración del juego ----------

/// Valores de un .ini: (sección, clave, valor), con sección y clave en minúsculas.
fn leer_ini(texto: &str) -> Vec<(String, String, String)> {
    let mut seccion = String::new();
    let mut v = Vec::new();
    for linea in texto.lines() {
        let l = linea.trim().trim_start_matches('\u{feff}');
        if l.is_empty() || l.starts_with(';') || l.starts_with('#') {
            continue;
        }
        if let Some(nombre) = l.strip_prefix('[').and_then(|r| r.strip_suffix(']')) {
            seccion = nombre.trim().to_lowercase();
        } else if let Some((clave, valor)) = l.split_once('=') {
            v.push((seccion.clone(), clave.trim().to_lowercase(), valor.trim().to_string()));
        }
    }
    v
}

/// Modo de pantalla del juego. Con pantalla completa exclusiva ninguna ventana puede quedar encima del juego.
#[derive(Serialize, Debug, PartialEq, Clone, Copy)]
#[serde(rename_all = "snake_case")]
pub enum ModoPantalla {
    Ventana,
    SinBordes,
    Exclusiva,
}

#[derive(Serialize, Debug, PartialEq, Default)]
pub struct ConfigJuego {
    pub ancho: Option<u32>,
    pub alto: Option<u32>,
    pub modo: Option<ModoPantalla>,
    /// Escala de la interfaz del juego, si la guarda (clave con «scale» en la sección de interfaz).
    pub escala_ui: Option<f32>,
    /// Idioma del cliente, si lo guarda.
    pub idioma: Option<String>,
    /// Filtro de objetos elegido en el juego, si lo guarda.
    pub filtro: Option<String>,
}

fn verdadero(v: &str) -> bool {
    matches!(v.to_lowercase().as_str(), "true" | "1" | "yes")
}

/// Lo que interesa a la app del .ini del juego. Las claves que no aparecen quedan en None.
pub fn config_juego(texto: &str) -> ConfigJuego {
    let ini = leer_ini(texto);
    let valor = |seccion: &str, clave: &str| {
        ini.iter().find(|(s, k, _)| s == seccion && k == clave).map(|(_, _, v)| v.as_str())
    };
    let en_cualquiera = |pred: &dyn Fn(&str, &str) -> bool| {
        ini.iter().find(|(s, k, v)| !v.is_empty() && pred(s, k)).map(|(_, _, v)| v.clone())
    };
    let completa = valor("display", "fullscreen").map(verdadero);
    let sin_bordes = valor("display", "borderless_windowed_fullscreen").map(verdadero);
    let modo = match (completa, sin_bordes) {
        (_, Some(true)) => Some(ModoPantalla::SinBordes),
        (Some(true), _) => Some(ModoPantalla::Exclusiva),
        (Some(false), _) => Some(ModoPantalla::Ventana),
        _ => None,
    };
    ConfigJuego {
        ancho: valor("display", "resolution_width").and_then(|v| v.parse().ok()),
        alto: valor("display", "resolution_height").and_then(|v| v.parse().ok()),
        modo,
        escala_ui: en_cualquiera(&|s, k| s == "ui" && k.contains("scale")).and_then(|v| v.replace(',', ".").parse().ok()),
        idioma: en_cualquiera(&|_, k| k == "language"),
        filtro: en_cualquiera(&|_, k| k == "item_filter"),
    }
}

// ---------- Filtros ----------

#[derive(Serialize, Debug, PartialEq)]
pub struct Filtro {
    /// Nombre sin la extensión, como lo muestra el juego.
    pub nombre: String,
    pub ruta: String,
    pub modificado: u64,
    /// Descargado de la web del juego (carpeta OnlineFilters).
    pub en_linea: bool,
}

fn filtros_en(carpeta: &Path, en_linea: bool) -> Vec<Filtro> {
    let Ok(entradas) = std::fs::read_dir(carpeta) else { return Vec::new() };
    entradas
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x.eq_ignore_ascii_case("filter")))
        .map(|p| Filtro {
            nombre: p.file_stem().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
            ruta: p.display().to_string(),
            modificado: modificado(&p),
            en_linea,
        })
        .collect()
}

/// Filtros de la carpeta del juego y de OnlineFilters, el más reciente primero.
fn filtros(carpeta: &Path) -> Vec<Filtro> {
    let mut v = filtros_en(carpeta, false);
    v.extend(filtros_en(&carpeta.join("OnlineFilters"), true));
    v.sort_by(|a, b| b.modificado.cmp(&a.modificado));
    v
}

// ---------- Resumen ----------

#[derive(Serialize, Default)]
pub struct ArchivosLocales {
    /// Carpeta Documentos\My Games\Path of Exile 2.
    pub carpeta_juego: Option<String>,
    /// Ruta de poe2_production_Config.ini, si existe.
    pub config: Option<String>,
    pub juego: ConfigJuego,
    pub filtros: Vec<Filtro>,
    pub client_txt: Option<String>,
    pub builds_pob: Vec<String>,
    pub bibliotecas_steam: Vec<String>,
}

fn reunir() -> ArchivosLocales {
    let carpeta = carpeta_juego();
    let config = carpeta.as_ref().map(|d| d.join(CONFIG)).filter(|p| p.is_file());
    let texto = config.as_ref().and_then(|p| std::fs::read(p).ok()).map(|b| String::from_utf8_lossy(&b).into_owned());
    ArchivosLocales {
        carpeta_juego: carpeta.as_ref().map(|d| d.display().to_string()),
        config: config.as_ref().map(|p| p.display().to_string()),
        juego: texto.as_deref().map(config_juego).unwrap_or_default(),
        filtros: carpeta.as_deref().map(filtros).unwrap_or_default(),
        client_txt: crate::registro::buscar_registro().map(|p| p.display().to_string()),
        builds_pob: crate::pob::carpetas_builds().iter().map(|p| p.display().to_string()).collect(),
        bibliotecas_steam: crate::instalacion::bibliotecas_steam()
            .into_iter()
            .filter(|p| p.join("steamapps").is_dir())
            .map(|p| p.display().to_string())
            .collect(),
    }
}

/// Qué archivos locales ha encontrado la app y lo que se lee de ellos (Ajustes > Sistema).
#[tauri::command]
pub async fn archivos_locales() -> ArchivosLocales {
    tauri::async_runtime::spawn_blocking(reunir).await.unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    const EJEMPLO: &str = "\u{feff}[DISPLAY]\r\nresolution_width=2560\r\nresolution_height=1440\r\nfullscreen=false\r\nmaximize_window=false\r\nborderless_windowed_fullscreen=true\r\n\r\n[UI]\r\nui_scale=1.25\r\nitem_filter=NeverSink's filter 2 - 2-SEMI-STRICT\r\n\r\n[LANGUAGE]\r\nlanguage=en\r\n";

    #[test]
    fn lee_la_configuracion_del_juego() {
        let c = config_juego(EJEMPLO);
        assert_eq!(c.ancho, Some(2560));
        assert_eq!(c.alto, Some(1440));
        assert_eq!(c.modo, Some(ModoPantalla::SinBordes));
        assert_eq!(c.escala_ui, Some(1.25));
        assert_eq!(c.idioma.as_deref(), Some("en"));
        assert_eq!(c.filtro.as_deref(), Some("NeverSink's filter 2 - 2-SEMI-STRICT"));
    }

    #[test]
    fn distingue_pantalla_completa_exclusiva_y_ventana() {
        assert_eq!(config_juego("[DISPLAY]\nfullscreen=true\nborderless_windowed_fullscreen=false").modo, Some(ModoPantalla::Exclusiva));
        assert_eq!(config_juego("[DISPLAY]\nfullscreen=false\nborderless_windowed_fullscreen=false").modo, Some(ModoPantalla::Ventana));
        assert_eq!(config_juego("[DISPLAY]\nresolution_width=1920").modo, None);
    }

    #[test]
    fn claves_ausentes_o_raras_no_fallan() {
        let c = config_juego("basura sin secciones\n[UI]\nitem_filter=\n[DISPLAY]\nresolution_width=abc");
        assert_eq!(c, ConfigJuego::default());
    }

    #[test]
    fn rutas_de_libraryfolders_vdf() {
        let vdf = "\"libraryfolders\"\n{\n\t\"0\"\n\t{\n\t\t\"path\"\t\t\"C:\\\\Program Files (x86)\\\\Steam\"\n\t}\n\t\"1\"\n\t{\n\t\t\"path\"\t\t\"D:\\\\SteamLibrary\"\n\t}\n}";
        let rutas = crate::instalacion::rutas_vdf(vdf);
        assert_eq!(rutas, vec![PathBuf::from(r"C:\Program Files (x86)\Steam"), PathBuf::from(r"D:\SteamLibrary")]);
    }

    #[test]
    fn lista_filtros_de_la_carpeta() {
        let dir = std::env::temp_dir().join(format!("omp-filtros-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("OnlineFilters")).unwrap();
        std::fs::write(dir.join("Mio.filter"), "Show").unwrap();
        std::fs::write(dir.join("OnlineFilters").join("abc123"), "Show").unwrap();
        std::fs::write(dir.join("OnlineFilters").join("Web.FILTER"), "Show").unwrap();
        std::fs::write(dir.join(CONFIG), "").unwrap();
        let mut nombres: Vec<_> = filtros(&dir).into_iter().map(|f| (f.nombre, f.en_linea)).collect();
        nombres.sort();
        assert_eq!(nombres, vec![("Mio".to_string(), false), ("Web".to_string(), true)]);
        std::fs::remove_dir_all(&dir).ok();
    }
}
