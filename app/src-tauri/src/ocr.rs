//! Lectura de texto de una captura con el OCR que trae Windows (sin descargar nada ni enviar la imagen a ningún sitio).
//! Solo se usa sobre la foto que el usuario acaba de pedir con su atajo: no toca el juego.

use crate::tr;
use serde::Serialize;

/// Una línea de texto y su caja, en píxeles de la captura completa.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Linea {
    pub texto: String,
    pub x: i32,
    pub y: i32,
    pub ancho: i32,
    pub alto: i32,
}

/// Zona de la captura donde sale el libro de runas de Expedición, en fracciones del ancho y del alto
/// (x0, y0, x1, y1). El interfaz del juego escala con el ALTO de la ventana y se ancla a la izquierda, así que el
/// borde derecho se mide en alto (0,62 × alto: a 2560×1440 son 893 px y el libro termina en 780) y no en ancho:
/// en un monitor panorámico una fracción del ancho cogería media pantalla.
pub fn zona_libro(ancho: usize, alto: usize) -> (f32, f32, f32, f32) {
    let x1 = if ancho == 0 { 1.0 } else { (0.62 * alto as f32 / ancho as f32).min(1.0) };
    (0.0, 0.07, x1, 0.75)
}

/// Cabecera superior centrada donde aparece el rótulo «TEMPLE CONSOLE» (texto oscuro sobre cinta dorada).
/// Escala con el alto de la ventana para funcionar igual en 16:9, 21:9 y 32:9.
pub fn zona_cabecera_templo(ancho: usize, alto: usize) -> (f32, f32, f32, f32) {
    if ancho == 0 || alto == 0 {
        return (0.35, 0.0, 0.65, 0.065);
    }
    let medio = (0.18 * alto as f32 / ancho as f32).min(0.5);
    (0.5 - medio, 0.0, 0.5 + medio, 0.065)
}

/// true si el OCR de la cabecera superior corresponde a la consola del templo («TEMPLE CONSOLE»).
/// Tolera letras partidas en la cinta dorada (en capturas reales Windows OCR llega a leer «TEM CONSOLF»).
pub fn es_cabecera_templo(lineas: &[Linea]) -> bool {
    let todo: String = lineas
        .iter()
        .map(|l| l.texto.as_str())
        .collect::<Vec<_>>()
        .join(" ")
        .to_ascii_lowercase();
    (todo.contains("tem") || todo.contains("emple")) && todo.contains("consol")
}

/// Firma ligera (16×12) de la columna de cartas y el tablero para detectar cambios en la consola de Xipocado
/// (al pulsar una carta o al colocar salas en las casillas verdes).
pub fn firma_xipocado(rgb: &[u8], ancho: usize, alto: usize) -> Vec<u8> {
    const COLUMNAS: usize = 16;
    const FILAS: usize = 12;
    let a = alto as f32;
    let x0 = (0.08 * a) as usize;
    let x1 = ((ancho as f32 * 0.5 + 0.48 * a) as usize).min(ancho);
    let (y0, y1) = ((0.12 * a) as usize, ((0.84 * a) as usize).min(alto));
    if rgb.len() != ancho * alto * 3 || x1 < x0 + COLUMNAS || y1 < y0 + FILAS {
        return Vec::new();
    }
    let mut firma = Vec::with_capacity(COLUMNAS * FILAS);
    for f in 0..FILAS {
        let (fy0, fy1) = (y0 + (y1 - y0) * f / FILAS, y0 + (y1 - y0) * (f + 1) / FILAS);
        for c in 0..COLUMNAS {
            let (cx0, cx1) = (x0 + (x1 - x0) * c / COLUMNAS, x0 + (x1 - x0) * (c + 1) / COLUMNAS);
            let mut suma = 0u32;
            for y in fy0..fy1 {
                suma += rgb[(y * ancho + cx0) * 3..(y * ancho + cx1) * 3].iter().map(|&v| v as u32).sum::<u32>();
            }
            firma.push((suma / ((fy1 - fy0) * (cx1 - cx0) * 3) as u32) as u8);
        }
    }
    firma
}

/// Por debajo de este alto de recorte el texto es tan pequeño que el OCR falla más: se amplía antes de leer.
const ALTO_MINIMO_OCR: usize = 1100;

/// Amplía una imagen RGB con interpolación bilinear (factor entero).
pub fn ampliar(rgb: &[u8], ancho: usize, alto: usize, factor: usize) -> Vec<u8> {
    let (nw, nh) = (ancho * factor, alto * factor);
    let mut salida = Vec::with_capacity(nw * nh * 3);
    for y in 0..nh {
        let fy = ((y as f32 + 0.5) / factor as f32 - 0.5).clamp(0.0, (alto - 1) as f32);
        let (y0, ty) = (fy as usize, fy.fract());
        let y1 = (y0 + 1).min(alto - 1);
        for x in 0..nw {
            let fx = ((x as f32 + 0.5) / factor as f32 - 0.5).clamp(0.0, (ancho - 1) as f32);
            let (x0, tx) = (fx as usize, fx.fract());
            let x1 = (x0 + 1).min(ancho - 1);
            for c in 0..3 {
                let p = |xx: usize, yy: usize| rgb[(yy * ancho + xx) * 3 + c] as f32;
                let arriba = p(x0, y0) * (1.0 - tx) + p(x1, y0) * tx;
                let abajo = p(x0, y1) * (1.0 - tx) + p(x1, y1) * tx;
                salida.push((arriba * (1.0 - ty) + abajo * ty).round() as u8);
            }
        }
    }
    salida
}

/// Recorta una zona (en fracciones) de una imagen RGB y devuelve (rgb, x, y, ancho, alto) con el origen del recorte.
pub fn recortar(rgb: &[u8], ancho: usize, alto: usize, zona: (f32, f32, f32, f32)) -> Option<(Vec<u8>, usize, usize, usize, usize)> {
    if ancho == 0 || alto == 0 || rgb.len() != ancho * alto * 3 {
        return None;
    }
    let x0 = (zona.0.clamp(0.0, 1.0) * ancho as f32) as usize;
    let y0 = (zona.1.clamp(0.0, 1.0) * alto as f32) as usize;
    let x1 = ((zona.2.clamp(0.0, 1.0) * ancho as f32) as usize).min(ancho);
    let y1 = ((zona.3.clamp(0.0, 1.0) * alto as f32) as usize).min(alto);
    if x1 <= x0 || y1 <= y0 {
        return None;
    }
    let (w, h) = (x1 - x0, y1 - y0);
    let mut salida = Vec::with_capacity(w * h * 3);
    for fila in y0..y1 {
        let ini = (fila * ancho + x0) * 3;
        salida.extend_from_slice(&rgb[ini..ini + w * 3]);
    }
    Some((salida, x0, y0, w, h))
}

/// Lee el texto de una zona de la captura. Las cajas devueltas son de la captura completa.
#[cfg(windows)]
pub fn leer(rgb: &[u8], ancho: usize, alto: usize, zona: (f32, f32, f32, f32)) -> Result<Vec<Linea>, String> {
    let (recorte, ox, oy, w, h) = recortar(rgb, ancho, alto, zona).ok_or_else(|| tr!("Zona de lectura no válida", "Invalid reading area"))?;
    let mut lineas = leer_recorte(&recorte, w, h)?;
    for l in &mut lineas {
        l.x += ox as i32;
        l.y += oy as i32;
    }
    Ok(lineas)
}

/// Convierte texto oscuro sobre fondo claro/dorado (p. ej. la cabecera «BUY OR SELL» del vendedor) a texto negro
/// de alto contraste sobre fondo blanco para que Windows.Media.Ocr no lo omita al leer la franja superior.
pub fn estirar_contraste_claro(rgb: &[u8]) -> Vec<u8> {
    let mut salida = Vec::with_capacity(rgb.len());
    for p in rgb.chunks_exact(3) {
        let lum = (p[0] as f32 + p[1] as f32 + p[2] as f32) / 3.0;
        let v = (((lum - 55.0) / 85.0).clamp(0.0, 1.0) * 255.0).round() as u8;
        salida.extend_from_slice(&[v, v, v]);
    }
    salida
}

/// Lee texto oscuro sobre fondo claro en un recorte ya hecho.
#[cfg(windows)]
pub fn leer_recorte_claro(rgb: &[u8], w: usize, h: usize) -> Result<Vec<Linea>, String> {
    leer_recorte(&estirar_contraste_claro(rgb), w, h)
}

#[cfg(not(windows))]
pub fn leer_recorte_claro(_rgb: &[u8], _w: usize, _h: usize) -> Result<Vec<Linea>, String> {
    Err(tr!("La lectura de texto solo existe en Windows", "Text reading only exists on Windows"))
}

/// Lee texto oscuro sobre fondo claro en una zona (en fracciones) de la captura completa.
#[cfg(windows)]
pub fn leer_claro(rgb: &[u8], ancho: usize, alto: usize, zona: (f32, f32, f32, f32)) -> Result<Vec<Linea>, String> {
    let (recorte, ox, oy, w, h) = recortar(rgb, ancho, alto, zona).ok_or_else(|| tr!("Zona de lectura no válida", "Invalid reading area"))?;
    let mut lineas = leer_recorte_claro(&recorte, w, h)?;
    for l in &mut lineas {
        l.x += ox as i32;
        l.y += oy as i32;
    }
    Ok(lineas)
}

#[cfg(not(windows))]
pub fn leer_claro(_rgb: &[u8], _ancho: usize, _alto: usize, _zona: (f32, f32, f32, f32)) -> Result<Vec<Linea>, String> {
    Err(tr!("La lectura de texto solo existe en Windows", "Text reading only exists on Windows"))
}

/// Convierte texto claro sobre fondo oscuro (tooltips de PoE2) a texto negro de alto contraste sobre fondo blanco,
/// formato con el que Windows.Media.Ocr lee con mucha mayor precisión la fuente Fontin.
pub fn invertir_alto_contraste(rgb: &[u8]) -> Vec<u8> {
    let mut salida = Vec::with_capacity(rgb.len());
    for p in rgb.chunks_exact(3) {
        // Usar el canal más brillante conserva igual de nítido el texto naranja (único), dorado (currency) o blanco.
        let brillo = p[0].max(p[1]).max(p[2]) as f32;
        let estirado = ((brillo - 65.0) / 145.0).clamp(0.0, 1.0);
        let inv = ((1.0 - estirado) * 255.0).round() as u8;
        salida.extend_from_slice(&[inv, inv, inv]);
    }
    salida
}

/// Lee un recorte pequeño de tooltip de PoE2 combinando lectura directa (mejor en cabeceras con
/// fondo de color, como Omens y únicos) e inversión a alto contraste ×2 (mejor en texto fino).
#[cfg(windows)]
pub fn leer_tooltip(rgb: &[u8], w: usize, h: usize) -> Result<Vec<Linea>, String> {
    let mut lineas = leer_recorte(rgb, w, h).unwrap_or_default();
    let pre = invertir_alto_contraste(rgb);
    let factor = if h < 700 { 2 } else { 1 };
    let extra = if factor > 1 {
        reconocer(&ampliar(&pre, w, h, factor), w * factor, h * factor)
    } else {
        reconocer(&pre, w, h)
    };
    if let Ok(mut inv) = extra {
        let f = factor as i32;
        for l in &mut inv {
            l.x /= f;
            l.y /= f;
            l.ancho /= f;
            l.alto /= f;
        }
        lineas.append(&mut inv);
    }
    Ok(lineas)
}

#[cfg(not(windows))]
pub fn leer_tooltip(_rgb: &[u8], _w: usize, _h: usize) -> Result<Vec<Linea>, String> {
    Err(tr!("La lectura de texto solo existe en Windows", "Text reading only exists on Windows"))
}

/// Lee una imagen ya recortada; las cajas son de esa imagen. Las pequeñas (1080p o menos) se amplían antes de leer
/// y las cajas se devuelven a su escala.
#[cfg(windows)]
pub fn leer_recorte(rgb: &[u8], w: usize, h: usize) -> Result<Vec<Linea>, String> {
    let factor = if h < ALTO_MINIMO_OCR { 2 } else { 1 };
    let mut lineas = if factor > 1 { reconocer(&ampliar(rgb, w, h, factor), w * factor, h * factor)? } else { reconocer(rgb, w, h)? };
    let f = factor as i32;
    for l in &mut lineas {
        l.x /= f;
        l.y /= f;
        l.ancho /= f;
        l.alto /= f;
    }
    Ok(lineas)
}

#[cfg(not(windows))]
pub fn leer_recorte(_rgb: &[u8], _w: usize, _h: usize) -> Result<Vec<Linea>, String> {
    Err(tr!("La lectura de texto solo existe en Windows", "Text reading only exists on Windows"))
}

#[cfg(not(windows))]
pub fn leer(_rgb: &[u8], _ancho: usize, _alto: usize, _zona: (f32, f32, f32, f32)) -> Result<Vec<Linea>, String> {
    Err(tr!("La lectura de texto solo existe en Windows", "Text reading only exists on Windows"))
}

#[cfg(windows)]
fn reconocer(rgb: &[u8], ancho: usize, alto: usize) -> Result<Vec<Linea>, String> {
    use windows::core::HSTRING;
    use windows::Globalization::Language;
    use windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap};
    use windows::Media::Ocr::OcrEngine;
    use windows::Storage::Streams::DataWriter;
    use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

    let e = |x: windows::core::Error| x.to_string();
    // Si el hilo ya estaba inicializado de otra forma, el error no importa: WinRT sigue funcionando.
    unsafe {
        let _ = RoInitialize(RO_INIT_MULTITHREADED);
    }
    if ancho as u32 > OcrEngine::MaxImageDimension().map_err(e)? || alto as u32 > OcrEngine::MaxImageDimension().map_err(e)? {
        crate::logs::warn("rust/ocr", &format!("Imagen demasiado grande para OCR: {ancho}x{alto}"));
        return Err(tr!("La imagen es demasiado grande para el OCR", "The image is too large for OCR"));
    }
    // Inglés si está instalado (el juego va en inglés); si no, el idioma del usuario.
    let motor = Language::CreateLanguage(&HSTRING::from("en-US"))
        .ok()
        .and_then(|l| OcrEngine::TryCreateFromLanguage(&l).ok())
        .or_else(|| OcrEngine::TryCreateFromUserProfileLanguages().ok())
        .ok_or_else(|| {
            crate::logs::error("rust/ocr", "Windows no tiene ningún idioma de OCR instalado");
            tr!("Windows no tiene ningún idioma de OCR instalado", "Windows has no OCR language installed")
        })?;

    let mut bgra = Vec::with_capacity(ancho * alto * 4);
    for p in rgb.chunks_exact(3) {
        bgra.extend_from_slice(&[p[2], p[1], p[0], 255]);
    }
    let escritor = DataWriter::new().map_err(e)?;
    escritor.WriteBytes(&bgra).map_err(e)?;
    let buffer = escritor.DetachBuffer().map_err(e)?;
    let imagen = SoftwareBitmap::CreateCopyFromBuffer(&buffer, BitmapPixelFormat::Bgra8, ancho as i32, alto as i32).map_err(e)?;

    let resultado = motor.RecognizeAsync(&imagen).map_err(e)?.join().map_err(e)?;
    let mut salida = Vec::new();
    for linea in resultado.Lines().map_err(e)? {
        let texto = linea.Text().map_err(e)?.to_string();
        let (mut x0, mut y0, mut x1, mut y1) = (f32::MAX, f32::MAX, 0f32, 0f32);
        for palabra in linea.Words().map_err(e)? {
            let r = palabra.BoundingRect().map_err(e)?;
            x0 = x0.min(r.X);
            y0 = y0.min(r.Y);
            x1 = x1.max(r.X + r.Width);
            y1 = y1.max(r.Y + r.Height);
        }
        if texto.trim().is_empty() || x1 <= x0 {
            continue;
        }
        salida.push(Linea { texto, x: x0 as i32, y: y0 as i32, ancho: (x1 - x0) as i32, alto: (y1 - y0) as i32 });
    }
    Ok(salida)
}

/// Resumen de la columna de runas del libro (brillo medio de cada celda), para saber si ha cambiado de contenido sin
/// leer el texto. Esa columna queda a la izquierda de los premios: las etiquetas (en el borde derecho) nunca la tapan.
/// `rgb` es el recorte de `zona_libro` y `alto_juego` el alto de la ventana.
pub fn firma_libro(rgb: &[u8], w: usize, h: usize, alto_juego: usize) -> Vec<u8> {
    const COLUMNAS: usize = 12;
    const FILAS: usize = 48;
    let a = alto_juego as f32;
    let (x0, x1) = ((0.045 * a) as usize, ((0.165 * a) as usize).min(w));
    let (y0, y1) = ((0.065 * a) as usize, ((0.59 * a) as usize).min(h));
    if rgb.len() != w * h * 3 || x1 < x0 + COLUMNAS || y1 < y0 + FILAS {
        return Vec::new();
    }
    let mut firma = Vec::with_capacity(COLUMNAS * FILAS);
    for f in 0..FILAS {
        let (fy0, fy1) = (y0 + (y1 - y0) * f / FILAS, y0 + (y1 - y0) * (f + 1) / FILAS);
        for c in 0..COLUMNAS {
            let (cx0, cx1) = (x0 + (x1 - x0) * c / COLUMNAS, x0 + (x1 - x0) * (c + 1) / COLUMNAS);
            let mut suma = 0u32;
            for y in fy0..fy1 {
                suma += rgb[(y * w + cx0) * 3..(y * w + cx1) * 3].iter().map(|&v| v as u32).sum::<u32>();
            }
            firma.push((suma / ((fy1 - fy0) * (cx1 - cx0) * 3) as u32) as u8);
        }
    }
    firma
}

/// Diferencia media de brillo entre dos firmas (0-255). Si no se pueden comparar, la máxima.
pub fn diferencia(a: &[u8], b: &[u8]) -> f32 {
    if a.is_empty() || a.len() != b.len() {
        return 255.0;
    }
    a.iter().zip(b).map(|(x, y)| x.abs_diff(*y) as f32).sum::<f32>() / a.len() as f32
}

/// Brillo medio de una línea de texto en 32×4 trozos, para saber después si sigue ahí.
pub fn rejilla(rgb: &[u8], w: usize, h: usize) -> Vec<u8> {
    const COLUMNAS: usize = 32;
    const FILAS: usize = 4;
    if rgb.len() != w * h * 3 || w < COLUMNAS || h < FILAS {
        return Vec::new();
    }
    let mut salida = Vec::with_capacity(COLUMNAS * FILAS);
    for f in 0..FILAS {
        let (y0, y1) = (h * f / FILAS, h * (f + 1) / FILAS);
        for c in 0..COLUMNAS {
            let (x0, x1) = (w * c / COLUMNAS, w * (c + 1) / COLUMNAS);
            let suma: u32 = (y0..y1).flat_map(|y| &rgb[(y * w + x0) * 3..(y * w + x1) * 3]).map(|&v| v as u32).sum();
            salida.push((suma / ((y1 - y0) * (x1 - x0) * 3) as u32) as u8);
        }
    }
    salida
}

/// Correlación (-1 a 1) entre dos rejillas: aguanta que el texto se aclare o se oscurezca entero al pasar el ratón.
pub fn correlacion(a: &[u8], b: &[u8]) -> f32 {
    if a.is_empty() || a.len() != b.len() {
        return 0.0;
    }
    let media = |v: &[u8]| v.iter().map(|&x| x as f32).sum::<f32>() / v.len() as f32;
    let (ma, mb) = (media(a), media(b));
    let (mut ab, mut aa, mut bb) = (0f32, 0f32, 0f32);
    for (&x, &y) in a.iter().zip(b) {
        let (x, y) = (x as f32 - ma, y as f32 - mb);
        ab += x * y;
        aa += x * x;
        bb += y * y;
    }
    if aa * bb > 0.0 { ab / (aa * bb).sqrt() } else { 0.0 }
}

/// ¿Una línea parece una gema («Skill: …», «Skill Level 20: …», «Support: …»), tolerando errores típicos del OCR?
fn parece_gema(t: &str) -> bool {
    if t.starts_with("support:") || t.starts_with("support level ") {
        return true;
    }
    let Some(resto) = t.strip_prefix("sk") else { return false };
    let mut c = resto.chars();
    let tres_palos = (0..3).all(|_| matches!(c.next(), Some('i' | 'l' | '1' | '|')));
    let tras = c.as_str();
    tres_palos && (tras.starts_with(':') || tras.starts_with(" level ") || tras.starts_with(" leve1 ") || tras.starts_with(" levei "))
}

/// ¿Una línea parece un premio del libro? «Nx nombre» (el OCR lee a veces «IX», «lx» o «ZX» por «1x» y «2x»),
/// «Unique …», «… Orb of …», «… Rune of …», «Skill: …», «Skill Level 20: …» o «Support: …».
fn parece_premio(texto: &str) -> bool {
    let t = texto.trim().to_lowercase();
    let digitos = t.chars().take_while(|c| c.is_ascii_digit()).count();
    let tras_digitos = &t[digitos..];
    let numerica = digitos > 0 && tras_digitos.starts_with("x ") && tras_digitos.len() > 6;
    // Cantidad mal leída: «ix», «lx», «zx», «|x», «!x» seguido de un nombre.
    let mut c = t.chars();
    let mal_leida = matches!(c.next(), Some('i' | 'l' | '|' | '!' | 'z')) && c.as_str().starts_with("x ") && c.as_str().len() > 6;
    numerica
        || mal_leida
        || t.contains("unique")
        || t.contains("orb of")
        || t.contains("rune of")
        || parece_gema(&t)
}

/// ¿Hay encima de esta línea de premio otra línea de texto, cerca y solapada en horizontal? Es lo que deja el título del
/// libro cuando el OCR no consigue leerlo (sale pequeño y tenue y lo lee como «C.ow.bipntlff.s .»): sigue ahí, justo
/// sobre las combinaciones.
fn hay_titulo_encima(lineas: &[Linea], premio: &Linea) -> bool {
    lineas.iter().any(|t| {
        let base = t.y + t.alto;
        let hueco = premio.y - base;
        let solape = (t.x + t.ancho).min(premio.x + premio.ancho) - t.x.max(premio.x);
        hueco >= 0 && hueco <= premio.alto * 6 && solape > 0
    })
}

/// ¿Es el libro «Runeshape Combinations» de Expedición? Se reconoce por el título (el OCR lo lee a veces torcido:
/// «ZuweshapeCombiwat10W6», «QuEhape Combiwat10W6», «Ruweshape CoJiwaüows '»), por varias líneas de premios («Unique Boots», «2x Orb of Chance»,
/// «Skill: Repulsion»…) o, en un libro con una sola combinación, por un premio con una línea de texto ilegible encima
/// (el título que el OCR no leyó). Con `permisivo` (el usuario acaba de pulsar su atajo) basta un premio suelto; la
/// lectura automática pide una de las señales anteriores para no confundirlo con otro texto de la pantalla.
pub fn es_libro_de_runas(lineas: &[Linea], permisivo: bool) -> bool {
    let titulo = lineas.iter().any(|l| {
        let t = l.texto.to_lowercase();
        (t.contains("hape") && (t.contains("omb") || t.contains(" co"))) || t.contains("runeshape")
    });
    let premios: Vec<&Linea> = lineas.iter().filter(|l| parece_premio(&l.texto)).collect();
    titulo
        || premios.len() >= 3
        || premios.iter().any(|p| hay_titulo_encima(lineas, p))
        || (permisivo && !premios.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn l(texto: &str) -> Linea {
        Linea { texto: texto.into(), x: 0, y: 0, ancho: 10, alto: 10 }
    }

    #[test]
    fn reconoce_el_libro_por_el_titulo_aunque_el_ocr_lo_lea_mal() {
        assert!(es_libro_de_runas(&[l("ZuweshapeCombiwat10W6"), l("Life")], false));
        assert!(es_libro_de_runas(&[l("QuEhape Combiwat10W6"), l("Verisium Pile")], false));
        assert!(es_libro_de_runas(&[l("Ruweshape CoJiwaüows '"), l("1x Masterwork Rune")], false));
        assert!(es_libro_de_runas(&[l("Runeshape Combinations")], false));
    }

    #[test]
    fn reconoce_el_libro_por_los_premios_y_no_confunde_otras_pantallas() {
        assert!(es_libro_de_runas(&[l("2x Orb of Chance"), l("Unique Boots"), l("Unique Gloves")], false));
        assert!(es_libro_de_runas(
            &[l("Skill Level 20: Conductive Runes"), l("Sklll Leve1 20: Repulsion"), l("Skill Level 20: Frostflame Nova")],
            false
        ));
        assert!(!es_libro_de_runas(&[l("Life"), l("Unique Boots"), l("Stash")], false));
    }

    fn en(texto: &str, x: i32, y: i32, ancho: i32, alto: i32) -> Linea {
        Linea { texto: texto.into(), x, y, ancho, alto }
    }

    #[test]
    fn un_libro_de_una_combinacion_se_lee_solo_si_el_titulo_ilegible_esta_encima() {
        // Geometría real (captura de otro usuario): el OCR leyó el título como «C.ow.bipntlff.s .».
        let premio = en("1x Farrul's Rune of the Chase", 310, 218, 223, 15);
        let titulo = en("C.ow.bipntlff.s .", 301, 146, 94, 17);
        assert!(es_libro_de_runas(&[titulo.clone(), premio.clone()], false));
        // Una línea lejos (otra parte de la pantalla) o sin solapar en horizontal no vale como título.
        assert!(!es_libro_de_runas(&[en("Life", 301, 900, 94, 17), premio.clone()], false));
        assert!(!es_libro_de_runas(&[en("Mana", 800, 146, 94, 17), premio.clone()], false));
        // Un premio solo, sin nada encima: solo con el atajo pulsado.
        assert!(!es_libro_de_runas(&[premio.clone()], false));
        assert!(es_libro_de_runas(&[premio], true));
        // Caso real con Masterwork Rune + Undiscovered: el título centrado solo solapa 49 px con el premio a la derecha.
        let masterwork = en("1x Masterwork Rune", 484, 218, 230, 20);
        let titulo_mw = en("Xxxx Yyyy", 275, 154, 258, 35);
        assert!(es_libro_de_runas(&[titulo_mw, masterwork], false));
    }

    #[test]
    fn un_libro_con_una_sola_combinacion_solo_vale_con_el_atajo_pulsado() {
        // Caso real de otro usuario: el OCR no leyó el título y hay un único premio.
        let lineas = [l("GAME P/"), l("IX Farrul's Rune of the Chase")];
        assert!(!es_libro_de_runas(&lineas, false));
        assert!(es_libro_de_runas(&lineas, true));
        assert!(es_libro_de_runas(&[l("1x Farrul's Rune of the Chase")], true));
        // Texto corriente de la pantalla no cuenta, ni siquiera con el atajo.
        assert!(!es_libro_de_runas(&[l("Life"), l("Shield"), l("Stash")], true));
    }

    #[test]
    fn la_firma_cambia_con_el_contenido_y_no_con_las_etiquetas() {
        let (w, h, alto) = (892, 979, 1440);
        let base = vec![100u8; w * h * 3];
        let pintar = |x0: usize, x1: usize| {
            let mut v = base.clone();
            for y in 100..800 {
                v[(y * w + x0) * 3..(y * w + x1) * 3].fill(200);
            }
            v
        };
        let f = |v: &[u8]| firma_libro(v, w, h, alto);
        // Los precios van pegados al borde derecho del libro y el tooltip abre justo a su derecha: ni los unos ni el
        // otro caen en la columna de runas que se muestrea.
        assert_eq!(diferencia(&f(&base), &f(&pintar(690, 890))), 0.0);
        // Un cambio en la columna de runas (otra combinación) sí la cambia.
        assert!(diferencia(&f(&base), &f(&pintar(80, 230))) > 20.0);
        assert_eq!(diferencia(&f(&base), &[]), 255.0);
    }

    #[test]
    fn la_correlacion_distingue_el_mismo_texto_mas_claro_de_otro() {
        let (w, h) = (320, 20);
        let pintar = |cada: usize, brillo: u8| -> Vec<u8> {
            (0..w * h).flat_map(|i| if (i % w) / cada % 3 == 0 { [brillo; 3] } else { [20; 3] }).collect()
        };
        let r = |v: Vec<u8>| rejilla(&v, w, h);
        let texto = r(pintar(12, 150));
        assert!(correlacion(&texto, &r(pintar(12, 220))) > 0.95);
        assert!(correlacion(&texto, &r(pintar(23, 150))) < 0.6);
        assert_eq!(correlacion(&texto, &r(vec![90; w * h * 3])), 0.0);
        assert_eq!(correlacion(&texto, &[]), 0.0);
    }

    #[test]
    fn recorta_la_zona_pedida() {
        // Imagen de 4×2 píxeles: cada píxel lleva su índice en los tres canales.
        let rgb: Vec<u8> = (0..8u8).flat_map(|i| [i, i, i]).collect();
        let (r, x, y, w, h) = recortar(&rgb, 4, 2, (0.5, 0.5, 1.0, 1.0)).unwrap();
        assert_eq!((x, y, w, h), (2, 1, 2, 1));
        assert_eq!(r, vec![6, 6, 6, 7, 7, 7]);
    }

    #[test]
    fn la_zona_del_libro_escala_con_el_alto_y_no_con_el_ancho() {
        let z16_9 = zona_libro(2560, 1440);
        let z21_9 = zona_libro(3440, 1440);
        // El borde derecho es el mismo en píxeles en las dos pantallas (0,62 × 1440 ≈ 893).
        assert!((z16_9.2 * 2560.0 - z21_9.2 * 3440.0).abs() < 1.0);
        assert!((z16_9.2 * 2560.0 - 892.8).abs() < 1.0);
        assert_eq!(zona_libro(0, 0).2, 1.0);
    }

    #[test]
    fn ampliar_conserva_los_colores_y_duplica_el_tamano() {
        let rgb = vec![10, 20, 30, 10, 20, 30, 10, 20, 30, 10, 20, 30];
        let a = ampliar(&rgb, 2, 2, 2);
        assert_eq!(a.len(), 4 * 4 * 3);
        assert!(a.chunks_exact(3).all(|p| p == [10, 20, 30]));
    }

    #[test]
    fn rechaza_zonas_vacias_o_tamano_incorrecto() {
        let rgb = vec![0u8; 4 * 2 * 3];
        assert!(recortar(&rgb, 4, 2, (0.5, 0.5, 0.5, 1.0)).is_none());
        assert!(recortar(&rgb, 5, 2, (0.0, 0.0, 1.0, 1.0)).is_none());
    }

    #[test]
    fn detecta_cabecera_del_templo() {
        assert!(es_cabecera_templo(&[l("TEMPLE CONSOLE")]));
        assert!(es_cabecera_templo(&[l("TEM CONSOLF")]));
        assert!(es_cabecera_templo(&[l("Temple"), l("Console")]));
        assert!(es_cabecera_templo(&[l("Consola del Templo")]));
        assert!(!es_cabecera_templo(&[l("TEMPLE MODS")]));
        assert!(!es_cabecera_templo(&[l("BUY OR SELL")]));

        let z16 = zona_cabecera_templo(2560, 1440);
        let z21 = zona_cabecera_templo(3440, 1440);
        // Mismo ancho en píxeles centrado en 16:9 y 21:9.
        let w16 = (z16.2 - z16.0) * 2560.0;
        let w21 = (z21.2 - z21.0) * 3440.0;
        assert!((w16 - w21).abs() < 1.0);

        let (w, h) = (320, 180);
        let base = vec![30u8; w * h * 3];
        let mut cambiado = base.clone();
        for y in 40..120 {
            cambiado[(y * w + 80) * 3..(y * w + 160) * 3].fill(180);
        }
        assert_eq!(diferencia(&firma_xipocado(&base, w, h), &firma_xipocado(&base, w, h)), 0.0);
        assert!(diferencia(&firma_xipocado(&base, w, h), &firma_xipocado(&cambiado, w, h)) > 10.0);
    }

    /// Compara a mano las firmas de varias capturas: OMP_PRUEBA_FIRMA=a.png;b.png cargo test firma_real -- --ignored --nocapture
    #[test]
    #[ignore]
    fn firma_real() {
        let firmas: Vec<Vec<u8>> = std::env::var("OMP_PRUEBA_FIRMA").expect("falta OMP_PRUEBA_FIRMA").split(';').map(|ruta| {
            let (rgb, ancho, alto) = abrir_png(ruta);
            let (r, _, _, w, h) = recortar(&rgb, ancho, alto, zona_libro(ancho, alto)).unwrap();
            firma_libro(&r, w, h, alto)
        }).collect();
        for a in &firmas {
            println!("{}", firmas.iter().map(|b| format!("{:>6.1}", diferencia(a, b))).collect::<String>());
        }
    }

    fn abrir_png(ruta: &str) -> (Vec<u8>, usize, usize) {
        let mut lector = png::Decoder::new(std::io::BufReader::new(std::fs::File::open(ruta).unwrap())).read_info().unwrap();
        let mut buf = vec![0; lector.output_buffer_size().unwrap()];
        let info = lector.next_frame(&mut buf).unwrap();
        let canales = info.color_type.samples();
        let rgb = buf[..info.buffer_size()].chunks_exact(canales).flat_map(|p| [p[0], p[1], p[2]]).collect();
        (rgb, info.width as usize, info.height as usize)
    }

    /// Prueba a mano con una captura real: OMP_PRUEBA_OCR=ruta.png cargo test ocr_real -- --ignored --nocapture
    #[test]
    #[ignore]
    #[cfg(windows)]
    fn ocr_real() {
        let ruta = std::env::var("OMP_PRUEBA_OCR").expect("falta OMP_PRUEBA_OCR");
        let (mut rgb, mut ancho, mut alto) = abrir_png(&ruta);
        // OMP_ALTO=1080 reduce la captura (vecino más cercano) para probar otras resoluciones.
        if let Some(nuevo) = std::env::var("OMP_ALTO").ok().and_then(|v| v.parse::<usize>().ok()) {
            let nw = ancho * nuevo / alto;
            let mut r = Vec::with_capacity(nw * nuevo * 3);
            for y in 0..nuevo {
                for x in 0..nw {
                    let i = ((y * alto / nuevo) * ancho + x * ancho / nw) * 3;
                    r.extend_from_slice(&rgb[i..i + 3]);
                }
            }
            (ancho, alto, rgb) = (nw, nuevo, r);
        }
        let lineas = leer(&rgb, ancho, alto, zona_libro(ancho, alto)).unwrap();
        for l in &lineas {
            println!("{:>5} {:>5} {:>4}x{:<3} {}", l.y, l.x, l.ancho, l.alto, l.texto);
        }
        assert!(!lineas.is_empty());
    }

    /// Prueba a mano la cabecera del templo: OMP_PRUEBA_OCR=ruta.png cargo test templo_real -- --ignored --nocapture
    #[test]
    #[ignore]
    #[cfg(windows)]
    fn templo_real() {
        let ruta = std::env::var("OMP_PRUEBA_OCR").expect("falta OMP_PRUEBA_OCR");
        let (rgb, ancho, alto) = abrir_png(&ruta);
        let lineas = leer_claro(&rgb, ancho, alto, zona_cabecera_templo(ancho, alto)).unwrap();
        for l in &lineas {
            println!("{:>5} {:>5} {:>4}x{:<3} {}", l.y, l.x, l.ancho, l.alto, l.texto);
        }
        assert!(es_cabecera_templo(&lineas));
    }
}
