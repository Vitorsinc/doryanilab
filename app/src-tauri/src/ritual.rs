//! Lectura visual del altar de Ritual («FAVOURS»): localiza la cuadrícula 12×10 anclada al título,
//! detecta las celdas ocupadas, remuestrea sus iconos a 16×16 RGB por celda y lee las pilas con el OCR de Windows.
//! Solo analiza la captura ya pedida por el usuario (o la lectura automática opcional): no envía clics ni teclas al juego.

use std::fs;
use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::ocr::{self, Linea};

pub const COLUMNAS: usize = 12;
pub const FILAS: usize = 10;
pub const RES_CELDA: usize = 16;

/// Tamaño de cada celda en proporción al alto de la ventana del juego (calibrado en 1080p: 52,67 / 1079).
const CELDA_POR_ALTO: f32 = 0.04881;
/// Distancia vertical desde el centro del título «FAVOURS» hasta el borde superior de la cuadrícula (111,5 / 1079).
const OFFSET_Y_TITULO: f32 = 0.1033;
/// Distancia vertical desde el centro de «N TRIBUTE» hasta el borde superior de la cuadrícula (37,5 / 1079).
const OFFSET_Y_TRIBUTE: f32 = 0.03475;
/// Desplazamiento horizontal del texto «N TRIBUTE» respecto al centro del altar (por el icono a su izquierda: 32 / 1079).
const OFFSET_X_TRIBUTE: f32 = 0.0297;

#[derive(Clone, Debug)]
pub enum AnclaRitual<'a> {
    Favours(&'a Linea),
    Tribute(&'a Linea),
}

/// Datos de la cuadrícula de Ritual enviados a la interfaz para identificar iconos y mostrar etiquetas de valor.
#[derive(Serialize, Clone, Debug)]
pub struct CapturaRitual {
    pub ancho: usize,
    pub alto: usize,
    pub grid_x: f32,
    pub grid_y: f32,
    pub celda: f32,
    pub columnas: usize,
    pub filas: usize,
    pub res_celda: usize,
    pub ocupadas: Vec<bool>,
    /// Cantidad de pila leída en la esquina superior izquierda de cada celda (0 = sin número detectado).
    pub pilas: Vec<u32>,
    /// Imagen RGB remuestreada de la cuadrícula ((columnas*res_celda) × (filas*res_celda)) en base64.
    pub rgb_b64: String,
}

#[derive(Clone, Copy, Debug)]
pub struct Cuadricula {
    pub x0: f32,
    pub y0: f32,
    pub celda: f32,
}

/// Franja superior donde aparecen «FAVOURS» y «TRIBUTE», en fracciones del ancho y alto de la ventana.
/// Como el interfaz escala con el alto y el altar se abre en la mitad izquierda, se limita en función del alto.
pub fn zona_cabecera(ancho: usize, alto: usize) -> (f32, f32, f32, f32) {
    let x1 = if ancho == 0 { 1.0 } else { (1.10 * alto as f32 / ancho as f32).min(1.0) };
    (0.0, 0.10, x1, 0.25)
}

/// ¿Las líneas de OCR de la cabecera corresponden al altar de Ritual?
/// El OCR de Windows suele leer siempre «N TRIBUTE» en la franja superior y a veces omite «FAVOURS»
/// por el adorno dorado del estandarte; basta «FAVOURS» + «TRIBUTE» o bien una línea «<número> TRIBUTE».
pub fn es_ventana_ritual(lineas: &[Linea]) -> Option<AnclaRitual<'_>> {
    let favours = lineas.iter().find(|l| parece_favours(&l.texto));
    let tribute = lineas.iter().find(|l| parece_tribute(&l.texto));
    match (favours, tribute) {
        (Some(f), Some(_)) => Some(AnclaRitual::Favours(f)),
        (None, Some(t)) if tiene_digito(&t.texto) => Some(AnclaRitual::Tribute(t)),
        _ => None,
    }
}

fn tiene_digito(texto: &str) -> bool {
    texto.chars().any(|c| c.is_ascii_digit())
}

fn parece_favours(texto: &str) -> bool {
    let solo: String = texto.chars().filter(|c| c.is_ascii_alphabetic()).map(|c| c.to_ascii_lowercase()).collect();
    if solo.is_empty() {
        return false;
    }
    solo.contains("favours")
        || solo.contains("favors")
        || (solo.len() >= 5 && solo.len() <= 9 && distancia(&solo, "favours") <= 2)
}

fn parece_tribute(texto: &str) -> bool {
    let t = texto.to_ascii_lowercase();
    if t.contains("tribute") {
        return true;
    }
    t.split_whitespace().any(|w| {
        let solo: String = w.chars().filter(|c| c.is_ascii_alphabetic()).collect();
        solo.len() >= 5 && solo.len() <= 9 && distancia(&solo, "tribute") <= 2
    })
}

fn distancia(a: &str, b: &str) -> usize {
    let (a, b): (Vec<char>, Vec<char>) = (a.chars().collect(), b.chars().collect());
    let mut prev: Vec<usize> = (0..=b.len()).collect();
    let mut curr = vec![0usize; b.len() + 1];
    for (i, &ca) in a.iter().enumerate() {
        curr[0] = i + 1;
        for (j, &cb) in b.iter().enumerate() {
            let coste = usize::from(ca != cb);
            curr[j + 1] = (prev[j + 1] + 1).min(curr[j] + 1).min(prev[j] + coste);
        }
        std::mem::swap(&mut prev, &mut curr);
    }
    prev[b.len()]
}

/// Calcula la posición exacta de la cuadrícula 12×10 a partir del ancla («FAVOURS» o «N TRIBUTE») y la afina
/// buscando las líneas claras de los bordes de celda dentro de ±12 píxeles.
pub fn detectar_cuadricula(rgb: &[u8], ancho: usize, alto: usize, ancla: &AnclaRitual<'_>) -> Cuadricula {
    let celda = CELDA_POR_ALTO * alto as f32;
    let (cx, y0_est) = match ancla {
        AnclaRitual::Favours(l) => (
            l.x as f32 + l.ancho as f32 * 0.5,
            l.y as f32 + l.alto as f32 * 0.5 + OFFSET_Y_TITULO * alto as f32,
        ),
        AnclaRitual::Tribute(l) => (
            l.x as f32 + l.ancho as f32 * 0.5 - OFFSET_X_TRIBUTE * alto as f32,
            l.y as f32 + l.alto as f32 * 0.5 + OFFSET_Y_TRIBUTE * alto as f32,
        ),
    };
    let x0_est = cx - (COLUMNAS as f32 * 0.5) * celda;

    if rgb.len() != ancho * alto * 3 || ancho < 64 || alto < 64 {
        return Cuadricula { x0: x0_est, y0: y0_est, celda };
    }

    let lum = |x: i32, y: i32| -> f32 {
        if x < 0 || y < 0 || x as usize >= ancho || y as usize >= alto {
            return 0.0;
        }
        let i = (y as usize * ancho + x as usize) * 3;
        (rgb[i] as f32 + rgb[i + 1] as f32 + rgb[i + 2] as f32) / 3.0
    };

    // Las líneas de la rejilla destacan sobre el fondo negro (~6) de las celdas vacías (~44).
    // Se buscan en los desplazamientos ±12 px tomando el borde que da mayor contraste respecto a ±2 px.
    let mut mejor_dx = 0i32;
    let mut mejor_px = f32::NEG_INFINITY;
    for dx in -12..=12 {
        let mut score = 0.0f32;
        for col in 0..=COLUMNAS {
            let x = (x0_est + col as f32 * celda).round() as i32 + dx;
            for fila in 0..FILAS {
                let y = (y0_est + (fila as f32 + 0.5) * celda).round() as i32;
                score += lum(x, y) - 0.5 * (lum(x - 2, y) + lum(x + 2, y));
            }
        }
        if score > mejor_px {
            mejor_px = score;
            mejor_dx = dx;
        }
    }

    let mut mejor_dy = 0i32;
    let mut mejor_py = f32::NEG_INFINITY;
    for dy in -12..=12 {
        let mut score = 0.0f32;
        for fila in 0..=FILAS {
            let y = (y0_est + fila as f32 * celda).round() as i32 + dy;
            for col in 0..COLUMNAS {
                let x = (x0_est + (col as f32 + 0.5) * celda).round() as i32 + mejor_dx;
                score += lum(x, y) - 0.5 * (lum(x, y - 2) + lum(x, y + 2));
            }
        }
        if score > mejor_py {
            mejor_py = score;
            mejor_dy = dy;
        }
    }

    Cuadricula {
        x0: x0_est + mejor_dx as f32,
        y0: y0_est + mejor_dy as f32,
        celda,
    }
}

/// Detecta qué celdas de la cuadrícula 12×10 contienen algo (fondo azul/rojo o arte) frente a las vacías (negro uniforme).
pub fn celdas_ocupadas(rgb: &[u8], ancho: usize, alto: usize, q: Cuadricula) -> Vec<bool> {
    let mut ocupadas = vec![false; COLUMNAS * FILAS];
    if rgb.len() != ancho * alto * 3 || q.celda < 8.0 {
        return ocupadas;
    }
    let margen = (q.celda * 0.12).max(2.0);
    for fila in 0..FILAS {
        for col in 0..COLUMNAS {
            let x0 = ((q.x0 + col as f32 * q.celda + margen).round() as isize).clamp(0, ancho as isize) as usize;
            let y0 = ((q.y0 + fila as f32 * q.celda + margen).round() as isize).clamp(0, alto as isize) as usize;
            let x1 = ((q.x0 + (col + 1) as f32 * q.celda - margen).round() as isize).clamp(0, ancho as isize) as usize;
            let y1 = ((q.y0 + (fila + 1) as f32 * q.celda - margen).round() as isize).clamp(0, alto as isize) as usize;
            if x1 <= x0 || y1 <= y0 {
                continue;
            }
            let (mut sr, mut sg, mut sb, mut s2, mut n) = (0.0f64, 0.0f64, 0.0f64, 0.0f64, 0u32);
            for y in (y0..y1).step_by(2) {
                for x in (x0..x1).step_by(2) {
                    let i = (y * ancho + x) * 3;
                    let (r, g, b) = (rgb[i] as f64, rgb[i + 1] as f64, rgb[i + 2] as f64);
                    let lum = (r + g + b) / 3.0;
                    sr += r;
                    sg += g;
                    sb += b;
                    s2 += lum * lum;
                    n += 1;
                }
            }
            if n == 0 {
                continue;
            }
            let nf = n as f64;
            let (mr, mg, mb) = (sr / nf, sg / nf, sb / nf);
            let ml = (mr + mg + mb) / 3.0;
            let std = (s2 / nf - ml * ml).max(0.0).sqrt();
            let tinte_azul = mb - mr;
            ocupadas[fila * COLUMNAS + col] = ml >= 11.0 || std >= 5.5 || tinte_azul >= 12.0;
        }
    }
    ocupadas
}

/// Remuestrea la cuadrícula completa a (COLUMNAS*RES_CELDA) × (FILAS*RES_CELDA) RGB con interpolación bilinear.
pub fn remuestrear_cuadricula(rgb: &[u8], ancho: usize, alto: usize, q: Cuadricula) -> Vec<u8> {
    let out_w = COLUMNAS * RES_CELDA;
    let out_h = FILAS * RES_CELDA;
    let mut salida = vec![0u8; out_w * out_h * 3];
    if rgb.len() != ancho * alto * 3 || ancho == 0 || alto == 0 || q.celda <= 0.0 {
        return salida;
    }
    let paso = q.celda / RES_CELDA as f32;
    let max_x = (ancho - 1) as f32;
    let max_y = (alto - 1) as f32;

    for oy in 0..out_h {
        let fy = (q.y0 + (oy as f32 + 0.5) * paso).clamp(0.0, max_y);
        let y0 = fy.floor() as usize;
        let y1 = (y0 + 1).min(alto - 1);
        let ty = fy - y0 as f32;
        for ox in 0..out_w {
            let fx = (q.x0 + (ox as f32 + 0.5) * paso).clamp(0.0, max_x);
            let x0 = fx.floor() as usize;
            let x1 = (x0 + 1).min(ancho - 1);
            let tx = fx - x0 as f32;
            let dst = (oy * out_w + ox) * 3;
            for c in 0..3 {
                let p = |xx: usize, yy: usize| rgb[(yy * ancho + xx) * 3 + c] as f32;
                let arriba = p(x0, y0) * (1.0 - tx) + p(x1, y0) * tx;
                let abajo = p(x0, y1) * (1.0 - tx) + p(x1, y1) * tx;
                salida[dst + c] = (arriba * (1.0 - ty) + abajo * ty).round().clamp(0.0, 255.0) as u8;
            }
        }
    }
    salida
}

/// Asigna las cantidades de pila leídas por OCR dentro de la cuadrícula a su celda correspondiente.
pub fn asignar_pilas(lineas: &[Linea], q: Cuadricula, ocupadas: &[bool]) -> Vec<u32> {
    let mut pilas = vec![0u32; COLUMNAS * FILAS];
    if q.celda <= 0.0 {
        return pilas;
    }
    for l in lineas {
        let Some(n) = parsear_pila(&l.texto) else { continue };
        let col = ((l.x as f32 - q.x0) / q.celda).floor() as isize;
        let fila = ((l.y as f32 - q.y0) / q.celda).floor() as isize;
        if col < 0 || fila < 0 || col as usize >= COLUMNAS || fila as usize >= FILAS {
            continue;
        }
        let idx = fila as usize * COLUMNAS + col as usize;
        if !ocupadas.get(idx).copied().unwrap_or(false) {
            continue;
        }
        // El número de pila siempre aparece en la esquina superior izquierda de la celda.
        let rel_x = (l.x as f32 - (q.x0 + col as f32 * q.celda)) / q.celda;
        let rel_y = (l.y as f32 - (q.y0 + fila as f32 * q.celda)) / q.celda;
        if rel_x <= 0.50 && rel_y <= 0.45 {
            pilas[idx] = n;
        }
    }
    pilas
}

fn parsear_pila(texto: &str) -> Option<u32> {
    let limpio: String = texto
        .trim()
        .chars()
        .map(|c| match c {
            'l' | 'I' | '|' => '1',
            'O' | 'o' => '0',
            _ => c,
        })
        .collect();
    if limpio.is_empty() || limpio.len() > 4 || !limpio.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let n: u32 = limpio.parse().ok()?;
    (1..=999).contains(&n).then_some(n)
}

/// Firma de brillo de la cabecera de Ritual («FAVOURS» + «TRIBUTE»), nunca tapada por las etiquetas de celda.
/// Sirve para ocultar automáticamente las etiquetas al cerrar el altar o hacer reroll.
pub fn firma_cabecera(rgb: &[u8], ancho: usize, alto: usize) -> Vec<u8> {
    const COLS: usize = 16;
    const ROWS: usize = 6;
    let zona = zona_cabecera(ancho, alto);
    let Some((rec, _, _, w, h)) = ocr::recortar(rgb, ancho, alto, zona) else {
        return Vec::new();
    };
    firma_de_recorte(&rec, w, h, COLS, ROWS)
}

pub fn firma_de_recorte(rgb: &[u8], w: usize, h: usize, cols: usize, rows: usize) -> Vec<u8> {
    if rgb.len() != w * h * 3 || w < cols || h < rows {
        return Vec::new();
    }
    let mut firma = Vec::with_capacity(cols * rows);
    for f in 0..rows {
        let (fy0, fy1) = (h * f / rows, h * (f + 1) / rows);
        for c in 0..cols {
            let (cx0, cx1) = (w * c / cols, w * (c + 1) / cols);
            let mut suma = 0u32;
            for y in fy0..fy1 {
                suma += rgb[(y * w + cx0) * 3..(y * w + cx1) * 3].iter().map(|&v| v as u32).sum::<u32>();
            }
            firma.push((suma / ((fy1 - fy0) * (cx1 - cx0) * 3) as u32) as u8);
        }
    }
    firma
}

/// Analiza una captura completa en busca del altar de Ritual. Si lo encuentra, devuelve la captura estructurada
/// y la firma de la cabecera para detectar cuándo se cierra.
pub fn analizar_captura(rgb: &[u8], ancho: usize, alto: usize) -> Option<(CapturaRitual, Vec<u8>)> {
    let lineas_cab = ocr::leer(rgb, ancho, alto, zona_cabecera(ancho, alto)).ok()?;
    let ancla = es_ventana_ritual(&lineas_cab)?;
    let q = detectar_cuadricula(rgb, ancho, alto, &ancla);
    let ocupadas = celdas_ocupadas(rgb, ancho, alto, q);
    if !ocupadas.iter().any(|&o| o) {
        return None;
    }

    // Lee las pilas con OCR solo en la subregión que contiene celdas ocupadas.
    let pilas = leer_pilas_ocr(rgb, ancho, alto, q, &ocupadas);
    let mini = remuestrear_cuadricula(rgb, ancho, alto, q);
    let firma = firma_cabecera(rgb, ancho, alto);

    Some((
        CapturaRitual {
            ancho,
            alto,
            grid_x: q.x0,
            grid_y: q.y0,
            celda: q.celda,
            columnas: COLUMNAS,
            filas: FILAS,
            res_celda: RES_CELDA,
            ocupadas,
            pilas,
            rgb_b64: codificar_base64(&mini),
        },
        firma,
    ))
}

fn leer_pilas_ocr(rgb: &[u8], ancho: usize, alto: usize, q: Cuadricula, ocupadas: &[bool]) -> Vec<u32> {
    let (mut c_min, mut c_max, mut f_min, mut f_max) = (COLUMNAS, 0usize, FILAS, 0usize);
    for f in 0..FILAS {
        for c in 0..COLUMNAS {
            if ocupadas[f * COLUMNAS + c] {
                c_min = c_min.min(c);
                c_max = c_max.max(c);
                f_min = f_min.min(f);
                f_max = f_max.max(f);
            }
        }
    }
    if c_min > c_max || ancho == 0 || alto == 0 {
        return vec![0; COLUMNAS * FILAS];
    }
    let x0 = ((q.x0 + c_min as f32 * q.celda) / ancho as f32).clamp(0.0, 1.0);
    let y0 = ((q.y0 + f_min as f32 * q.celda) / alto as f32).clamp(0.0, 1.0);
    let x1 = ((q.x0 + (c_max + 1) as f32 * q.celda) / ancho as f32).clamp(0.0, 1.0);
    let y1 = ((q.y0 + (f_max + 1) as f32 * q.celda) / alto as f32).clamp(0.0, 1.0);
    match ocr::leer(rgb, ancho, alto, (x0, y0, x1, y1)) {
        Ok(lineas) => asignar_pilas(&lineas, q, ocupadas),
        Err(_) => vec![0; COLUMNAS * FILAS],
    }
}

/// Codificador base64 estándar sin dependencias externas.
pub fn codificar_base64(datos: &[u8]) -> String {
    const TABLA: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(datos.len().div_ceil(3) * 4);
    for bloque in datos.chunks(3) {
        let b0 = bloque[0] as u32;
        let b1 = *bloque.get(1).unwrap_or(&0) as u32;
        let b2 = *bloque.get(2).unwrap_or(&0) as u32;
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLA[((n >> 18) & 63) as usize] as char);
        out.push(TABLA[((n >> 12) & 63) as usize] as char);
        out.push(if bloque.len() > 1 { TABLA[((n >> 6) & 63) as usize] as char } else { '=' });
        out.push(if bloque.len() > 2 { TABLA[(n & 63) as usize] as char } else { '=' });
    }
    out
}

fn hash_url(url: &str) -> String {
    let mut h: u64 = 0xcbf29ce484222325;
    for b in url.as_bytes() {
        h ^= *b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    format!("{h:016x}")
}

fn cliente_iconos() -> &'static reqwest::Client {
    static CLIENTE: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENTE.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent(crate::red::USER_AGENT)
            .timeout(Duration::from_secs(15))
            .build()
            .expect("no se pudo crear el cliente de iconos")
    })
}

fn carpeta_iconos(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("iconos-ritual");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn ruta_cache_firmas(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("ritual-firmas.json"))
}

fn mime_de_bytes(bytes: &[u8], url: &str) -> &'static str {
    if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        "image/webp"
    } else if bytes.starts_with(b"\x89PNG") {
        "image/png"
    } else if url.ends_with(".webp") {
        "image/webp"
    } else {
        "image/png"
    }
}

/// Descarga y cachea en disco un icono de poe.ninja / web.poecdn.com devolviendo un data URL
/// listo para decodificar en `<canvas>` sin problemas de CORS.
#[tauri::command]
pub async fn ritual_icono(app: AppHandle, url: String) -> Result<String, String> {
    if !url.starts_with("https://web.poecdn.com/") && !url.starts_with("https://assets.poe.ninja/") {
        return Err("Origen de icono no permitido".into());
    }
    let dir = carpeta_iconos(&app)?;
    let ruta = dir.join(format!("{}.bin", hash_url(&url)));
    let bytes = if let Ok(cache) = fs::read(&ruta) {
        cache
    } else {
        let resp = cliente_iconos().get(&url).send().await.map_err(|e| e.to_string())?;
        if !resp.status().is_success() {
            return Err(format!("HTTP {}", resp.status().as_u16()));
        }
        let data = resp.bytes().await.map_err(|e| e.to_string())?.to_vec();
        let _ = fs::write(&ruta, &data);
        data
    };
    let mime = mime_de_bytes(&bytes, &url);
    Ok(format!("data:{mime};base64,{}", codificar_base64(&bytes)))
}

#[tauri::command]
pub fn ritual_leer_cache(app: AppHandle) -> Result<String, String> {
    let ruta = ruta_cache_firmas(&app)?;
    Ok(fs::read_to_string(ruta).unwrap_or_else(|_| "{}".into()))
}

#[tauri::command]
pub fn ritual_guardar_cache(app: AppHandle, contenido: String) -> Result<(), String> {
    if contenido.len() > 25 * 1024 * 1024 {
        return Err("Caché de firmas demasiado grande".into());
    }
    let ruta = ruta_cache_firmas(&app)?;
    fs::write(ruta, contenido).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn l(texto: &str, x: i32, y: i32, ancho: i32, alto: i32) -> Linea {
        Linea { texto: texto.into(), x, y, ancho, alto }
    }

    #[test]
    fn reconoce_cabecera_ritual() {
        let lineas = vec![l("FAVOURS", 520, 140, 200, 34), l("2,344 TRIBUTE", 530, 210, 190, 28)];
        assert!(matches!(es_ventana_ritual(&lineas), Some(AnclaRitual::Favours(_))));
    }

    #[test]
    fn reconoce_cabecera_solo_con_tribute_numerico() {
        let lineas = vec![l("2.344 TRIBUTE", 579, 218, 150, 21)];
        assert!(matches!(es_ventana_ritual(&lineas), Some(AnclaRitual::Tribute(_))));
    }

    #[test]
    fn tolera_pequenos_fallos_ocr_en_favours_y_tribute() {
        let lineas = vec![l("FAVORS", 520, 140, 200, 34), l("1200 TR1BUTE", 530, 210, 190, 28)];
        assert!(es_ventana_ritual(&lineas).is_some());
    }

    #[test]
    fn rechaza_sin_tribute() {
        let lineas = vec![l("FAVOURS", 520, 140, 200, 34), l("INVENTORY", 1500, 60, 200, 30)];
        assert!(es_ventana_ritual(&lineas).is_none());
    }

    #[test]
    fn asigna_pilas_a_su_celda_ocupada() {
        let q = Cuadricula { x0: 100.0, y0: 200.0, celda: 50.0 };
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        ocupadas[0] = true; // (0, 0)
        ocupadas[12] = true; // (1, 0)
        let lineas = vec![
            l("14", 104, 204, 14, 12), // esquina sup izq de (0, 0)
            l("I", 104, 254, 8, 12),   // «I» mal leído por «1» en (1, 0)
            l("99", 154, 204, 14, 12), // celda (0, 1) vacía -> se ignora
        ];
        let pilas = asignar_pilas(&lineas, q, &ocupadas);
        assert_eq!(pilas[0], 14);
        assert_eq!(pilas[12], 1);
        assert_eq!(pilas[1], 0);
    }

    #[test]
    fn base64_basico() {
        assert_eq!(codificar_base64(b"Man"), "TWFu");
        assert_eq!(codificar_base64(b"Ma"), "TWE=");
        assert_eq!(codificar_base64(b"M"), "TQ==");
        assert_eq!(codificar_base64(b""), "");
    }

    /// Prueba manual sobre una captura real de Ritual: `OMP_PRUEBA_RITUAL=ruta.png cargo test ritual_real -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn ritual_real() {
        let ruta = std::env::var("OMP_PRUEBA_RITUAL").expect("define OMP_PRUEBA_RITUAL=ruta.png");
        let file = fs::File::open(&ruta).expect("no se pudo abrir el PNG");
        let mut decoder = png::Decoder::new(std::io::BufReader::new(file));
        decoder.set_transformations(png::Transformations::EXPAND | png::Transformations::STRIP_16);
        let mut reader = decoder.read_info().expect("PNG inválido");
        let mut buf = vec![0u8; reader.output_buffer_size().unwrap()];
        let info = reader.next_frame(&mut buf).expect("no se pudo leer el PNG");
        let (w, h) = (info.width as usize, info.height as usize);
        let rgb: Vec<u8> = match info.color_type {
            png::ColorType::Rgb => buf[..info.buffer_size()].to_vec(),
            png::ColorType::Rgba => buf[..info.buffer_size()]
                .chunks_exact(4)
                .flat_map(|p| [p[0], p[1], p[2]])
                .collect(),
            otro => panic!("color_type no soportado: {otro:?}"),
        };
        let lineas_cab = ocr::leer(&rgb, w, h, zona_cabecera(w, h)).expect("fallo OCR cabecera");
        println!("Cabecera OCR ({w}x{h}): {lineas_cab:?}");
        let (cap, firma) = analizar_captura(&rgb, w, h).expect("no se reconoció Ritual");
        println!(
            "Cuadrícula: x={:.1}, y={:.1}, celda={:.2}, firma={} bytes",
            cap.grid_x,
            cap.grid_y,
            cap.celda,
            firma.len()
        );
        for f in 0..cap.filas {
            let fila: String = (0..cap.columnas)
                .map(|c| {
                    let idx = f * cap.columnas + c;
                    if !cap.ocupadas[idx] {
                        '.'
                    } else if cap.pilas[idx] > 0 {
                        char::from_digit(cap.pilas[idx].min(9), 10).unwrap_or('#')
                    } else {
                        '#'
                    }
                })
                .collect();
            println!("F{f}: {fila}");
        }
        assert!(cap.ocupadas.iter().filter(|&&o| o).count() >= 10);
    }
}
