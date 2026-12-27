//! Captura de la ventana del juego: una por cada pulsación del atajo, guardada como PNG en el equipo.
//! No se envía ninguna tecla al juego ni se lee su memoria: es una foto de lo que se ve en pantalla.

use crate::tr;
use std::fs;
use std::io::BufWriter;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use base64::Engine;
use tauri::{AppHandle, Manager};

/// Capturas que se conservan; las más viejas se borran.
const MAXIMO: usize = 40;

pub fn carpeta(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("capturas");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

/// Captura el rectángulo (x, y, ancho, alto), lo guarda como PNG y devuelve también los píxeles RGB (para leerlos sin volver a capturar).
pub fn guardar_con_pixeles(app: &AppHandle, (x, y, ancho, alto): (i32, i32, i32, i32)) -> Result<(PathBuf, Vec<u8>), String> {
    let rgb = crate::sistema::capturar(x, y, ancho, alto).ok_or_else(|| tr!("No se pudo capturar la pantalla", "Couldn't capture the screen"))?;
    let dir = carpeta(app)?;
    let ahora = SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e| e.to_string())?.as_millis();
    let ruta = dir.join(format!("captura-{ahora}.png"));
    escribir_png(&ruta, &rgb, ancho as u32, alto as u32)?;
    podar(&dir);
    Ok((ruta, rgb))
}

/// PNG de una captura de esta app, en base64: la ventana principal busca en ella el tablero del templo sin volver a capturar.
#[tauri::command(async)]
pub fn leer_captura(app: AppHandle, ruta: String) -> Result<String, String> {
    let nombre = nombre_de_captura(&ruta).ok_or_else(|| tr!("Captura no válida", "Invalid screenshot"))?;
    let png = fs::read(carpeta(&app)?.join(nombre)).map_err(|e| e.to_string())?;
    Ok(base64::engine::general_purpose::STANDARD.encode(png))
}

/// Codifica una captura RGB en PNG (en memoria, sin tocar la carpeta `capturas/`) y la devuelve en base64.
pub fn codificar_png_base64(rgb: &[u8], ancho: u32, alto: u32) -> Result<String, String> {
    let mut bytes = Vec::new();
    {
        let mut codificador = png::Encoder::new(&mut bytes, ancho, alto);
        codificador.set_color(png::ColorType::Rgb);
        codificador.set_depth(png::BitDepth::Eight);
        codificador.set_compression(png::Compression::Fast);
        codificador
            .write_header()
            .and_then(|mut w| w.write_image_data(rgb))
            .map_err(|e| e.to_string())?;
    }
    Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
}

/// Solo el nombre del fichero, y solo si es de los que crea esta app: nunca se sale de la carpeta de capturas.
fn nombre_de_captura(ruta: &str) -> Option<&str> {
    let nombre = ruta.rsplit(['/', '\\']).next()?;
    let instante = nombre.strip_prefix("captura-")?.strip_suffix(".png")?;
    (!instante.is_empty() && instante.bytes().all(|b| b.is_ascii_digit())).then_some(nombre)
}

fn escribir_png(ruta: &Path, rgb: &[u8], ancho: u32, alto: u32) -> Result<(), String> {
    let fichero = BufWriter::new(fs::File::create(ruta).map_err(|e| e.to_string())?);
    let mut codificador = png::Encoder::new(fichero, ancho, alto);
    codificador.set_color(png::ColorType::Rgb);
    codificador.set_depth(png::BitDepth::Eight);
    codificador
        .write_header()
        .and_then(|mut w| w.write_image_data(rgb))
        .map_err(|e| e.to_string())
}

/// Borra las capturas más viejas. Solo toca los ficheros que crea esta app (captura-*.png).
fn podar(dir: &Path) {
    let Ok(entradas) = fs::read_dir(dir) else { return };
    let mut nuestras: Vec<PathBuf> = entradas
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.starts_with("captura-") && n.ends_with(".png")))
        .collect();
    // El nombre lleva el instante, así que el orden alfabético es el cronológico.
    nuestras.sort();
    for vieja in nuestras.iter().rev().skip(MAXIMO) {
        let _ = fs::remove_file(vieja);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn solo_lee_capturas_de_la_app() {
        assert_eq!(nombre_de_captura(r"C:\x\capturas\captura-1797861775523.png"), Some("captura-1797861775523.png"));
        assert_eq!(nombre_de_captura(r"C:\x\ajustes.json"), None);
        assert_eq!(nombre_de_captura("captura-1:x.png"), None);
        assert_eq!(nombre_de_captura("captura-.png"), None);
    }

    #[test]
    fn escribe_un_png_y_poda_solo_las_capturas() {
        let dir = std::env::temp_dir().join(format!("omp-captura-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("otro.txt"), "no se toca").unwrap();
        for i in 0..MAXIMO + 3 {
            escribir_png(&dir.join(format!("captura-{i:04}.png")), &[255, 0, 0, 0, 255, 0], 2, 1).unwrap();
        }
        podar(&dir);
        assert!(dir.join("otro.txt").exists());
        assert!(!dir.join("captura-0002.png").exists());
        assert!(dir.join("captura-0003.png").exists());
        assert!(fs::read(dir.join("captura-0003.png")).unwrap().starts_with(b"\x89PNG"));
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn codifica_png_en_memoria_en_base64() {
        let b64 = codificar_png_base64(&[255, 0, 0, 0, 255, 0], 2, 1).unwrap();
        let bytes = base64::engine::general_purpose::STANDARD.decode(b64).unwrap();
        assert!(bytes.starts_with(b"\x89PNG"));
    }
}
