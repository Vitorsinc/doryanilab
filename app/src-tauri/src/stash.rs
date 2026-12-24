// Pestañas del stash con huecos fijos (Currency, Essence, Ritual…): a partir de una captura del juego reconoce qué
// pestaña está abierta y cuántas unidades hay en cada hueco.
//
// El panel del stash siempre está en el mismo sitio, así que cada pestaña se reconoce por los marcos de sus huecos, y
// el objeto de cada hueco se sabe por su posición (`datos/stash/pestanas.json`): solo hay que leer la cantidad.
//
// Método y datos adaptados de poe2-stash-tracker (Payton) y exiled-exchange-2-stashvalue (greesyB), ambos MIT: ver
// `datos/stash/LICENCIA.md`.
use std::collections::HashMap;
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};

use crate::ritual::{codificar_base64, decodificar_base64};

/// Alto de ventana con el que están medidas todas las constantes. El juego escala su interfaz con el alto.
const ALTO_REF: usize = 1440;
/// El panel del stash ocupa la izquierda de la pantalla.
const ANCHO_PANEL: f32 = 900.0;
/// Grosor del marco de un hueco.
const MARCO: usize = 12;
/// Borde exterior del marco que no se compara: ya deja ver el fondo de la pestaña, que el juego redibuja (Currency, en la 1.0.1).
const FUERA_MARCO: usize = 5;
/// Parecido mínimo del marco para dar un hueco por visible.
const UMBRAL_MARCO: f64 = 0.80;
/// Brillo mínimo del marco respecto a la plantilla (los de verdad, desde 0,5). Una zona lisa y oscura, como el fondo de un
/// tooltip, también se parece a un marco si no se mira esto.
const BRILLO_MARCO: f64 = 0.4;
/// Parte de arriba del marco que se compara: abajo dibujamos nuestras etiquetas.
const PARTE_MARCO: f32 = 0.5;
/// Huecos repartidos por la pestaña que se miran antes de comprobarla entera.
const HUECOS_SONDEO: usize = 8;
/// Parte de los huecos que hay que ver para reconocer la pestaña.
const VISIBLES_COMPLETA: f64 = 0.80;
/// Con un tooltip encima basta con menos, si ninguna otra pestaña se le acerca.
const VISIBLES_PARCIAL: f64 = 0.40;
const VENTAJA_PARCIAL: f64 = 0.20;
/// El ajuste de tamaño de texto del juego agranda las cantidades hasta ×1,27.
const TEXTO_MAX: f32 = 1.3;
const DIGITO_ANCHO: usize = 14;
const DIGITO_ALTO: usize = 22;
/// Un hueco con objeto tiene el fondo azul; vacío, negro. En capturas reales, los vacíos no pasan de 2.
const AZUL_OCUPADO: i32 = 4;
/// Lado del icono de un hueco libre que se manda a la interfaz para recordarlo.
const LADO_ICONO: usize = 16;
/// Parte del icono que se compara: el borde de nuestra etiqueta de precio puede pisar las últimas filas.
const BYTES_ICONO: usize = LADO_ICONO * 12 * 3;
/// Lado de la imagen de un hueco sin objeto fijo, para enseñarla y buscar de qué objeto es.
pub const LADO_IMAGEN: usize = 48;
/// La casilla del inventario, con la que se comparan los iconos, es un poco mayor que el interior del hueco.
const MARGEN_IMAGEN: usize = 1;
/// Diferencia media por canal hasta la que dos iconos son el mismo. Los frascos solo cambian en el tapón: en capturas reales
/// se diferencian en 2,5 o más, y el mismo objeto leído dos veces, en menos de 1.
const ICONO_IGUAL: u32 = 2;
/// Columnas y filas de la muestra de un hueco.
const HUELLA: (usize, usize) = (10, 6);
/// Diferencia de brillo hasta la que un punto de la muestra sigue igual.
const PUNTO_IGUAL: u8 = 12;
/// Lo mismo para saber si está tapado: el dibujo de la pestaña no se mueve y los tooltips son casi tan oscuros como él.
const PUNTO_QUIETO: u8 = 4;
/// Puntos por lado de la muestra del marco, y a cuántos píxeles del interior del hueco se toman (a 1440p): por la mitad del
/// marco, donde no llega un precio de ancho normal.
const PUNTOS_MARCO: usize = 12;
const DENTRO_MARCO: usize = 7;
/// Hay algo encima si cambian más puntos del marco que esta parte de los que se miran.
const PARTE_TAPADA: f64 = 0.2;
/// Lo mismo al decidir si vale lo que se relee de un hueco: basta con que un tooltip lo roce.
const PARTE_ROZADA: f64 = 0.1;
/// Parte del dibujo del objeto que tiene que cambiar para dar el hueco por tapado aunque en el marco no se note.
const CENTRO_TAPADO: f64 = 0.6;
/// Píxeles alrededor de nuestras etiquetas que tampoco se miran, y puntos libres que hacen falta para opinar.
const MARGEN_ETIQUETA: i32 = 2;
const PUNTOS_MARCO_MIN: usize = 5;
/// Parte de los huecos que tiene que seguir igual. Es poca porque un tooltip puede tapar más de la mitad.
const HUELLAS_MIN: f64 = 0.3;

/// x, y, ancho y alto de un precio pintado, en píxeles de la ventana del juego.
type Caja = (i32, i32, i32, i32);

#[derive(Deserialize, Serialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "kebab-case")]
pub enum TipoHueco {
    /// Siempre el mismo objeto.
    Fijo,
    /// Siempre el mismo objeto, pero el nombre no está confirmado en la 1.0.
    PorConfirmar,
    /// Puede ir cualquier objeto.
    Libre,
    /// Siempre el mismo objeto, pero no se sabe cuál.
    Desconocido,
    /// No guarda objetos (crafteo, montaje del Simulacrum): solo sirve para reconocer la pestaña.
    Ninguno,
}

#[derive(Deserialize)]
struct Hueco(usize, usize, usize, TipoHueco, Option<String>);

#[derive(Deserialize)]
struct Pestana {
    id: String,
    nombre: String,
    huecos: Vec<Hueco>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Casilla {
    /// Posición a 1440p («x,y»): identifica el hueco dentro de su pestaña a cualquier resolución.
    pub id: String,
    /// Caja interior del hueco en píxeles de la ventana del juego.
    pub x: i32,
    pub y: i32,
    pub lado: i32,
    pub tipo: TipoHueco,
    pub objeto: Option<String>,
    /// false = tapado por un tooltip o por el objeto que lleva el ratón.
    pub visible: bool,
    /// Unidades; None si el hueco está tapado o no se ha podido leer.
    pub cantidad: Option<u32>,
    /// El juego abrevia las pilas grandes («21.6K»).
    pub aproximada: bool,
    /// Icono de un hueco libre ocupado (RGB de 16×16 en base64).
    pub icono: Option<String>,
    /// Lo que se ve en un hueco ocupado sin objeto seguro (RGB de 48×48 en base64).
    pub imagen: Option<String>,
    /// Muestra de la parte de arriba del hueco (nuestras etiquetas van en la de abajo), para saber si sigue en pantalla.
    #[serde(skip)]
    huella: Vec<u8>,
    /// Muestra de todo el marco, para saber si algo tapa el hueco. El interior no vale: cambia con el objeto y con el ratón.
    #[serde(skip)]
    huella_marco: Vec<u8>,
    /// Muestra del dibujo del objeto justo encima de nuestra etiqueta.
    #[serde(skip)]
    huella_centro: Vec<u8>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct LecturaStash {
    pub ancho: usize,
    pub alto: usize,
    pub pestana: String,
    pub nombre: String,
    pub casillas: Vec<Casilla>,
}

impl LecturaStash {
    /// Misma pestaña y mismas cantidades en todo lo que se ve en las dos lecturas.
    pub fn equivale(&self, otra: &LecturaStash) -> bool {
        self.pestana == otra.pestana
            && self.casillas.iter().zip(&otra.casillas).all(|(a, b)| {
                !a.visible || !b.visible || (a.cantidad == b.cantidad && iconos_iguales(a.icono.as_deref(), b.icono.as_deref()))
            })
    }

    /// ¿Sigue en pantalla la pestaña leída? Solo compara unos puntos de cada hueco, así que es mucho más rápido que volver a
    /// leer. `pixeles` empieza en la esquina de la ventana del juego, con `canales` bytes por píxel y el verde en segundo lugar.
    pub fn sigue_en_pantalla(&self, pixeles: &[u8], ancho: usize, canales: usize) -> bool {
        self.parte_igual(pixeles, ancho, canales) >= HUELLAS_MIN
    }

    fn parte_igual(&self, pixeles: &[u8], ancho: usize, canales: usize) -> f64 {
        let (mut total, mut iguales) = (0u32, 0u32);
        for c in self.casillas.iter().filter(|c| !c.huella.is_empty()) {
            let ahora = huella_del_hueco(pixeles, ancho, canales, self.alto, (c.x, c.y, c.lado));
            total += 1;
            // Basta con cuatro de cada cinco puntos: con la escala de Windows muy alta, la etiqueta puede llegar a rozar la muestra.
            let puntos = c.huella.iter().zip(&ahora).filter(|(a, b)| a.abs_diff(**b) <= PUNTO_IGUAL).count();
            if puntos * 5 >= c.huella.len() * 4 {
                iguales += 1;
            }
        }
        if total == 0 { 0.0 } else { iguales as f64 / total as f64 }
    }

    /// Huecos que ahora mismo tapa algo, como la descripción de otro objeto. Los píxeles, como en `sigue_en_pantalla`.
    /// `etiquetas`: cajas (x, y, ancho, alto) de los precios que pintamos. Lo que cae en ellas no se mira nunca, se vean o
    /// no: si contara, cada precio se taparía a sí mismo, se quitaría y volvería a salir sin parar. `raton`: en píxeles de la
    /// ventana del juego.
    pub fn tapados(&self, pixeles: &[u8], ancho: usize, canales: usize, etiquetas: &[Caja], raton: Option<(i32, i32)>) -> Vec<String> {
        self.casillas
            .iter()
            .filter(|c| {
                let caja = (c.x, c.y, c.lado);
                // Solo importa lo que hay alrededor del precio, que va abajo.
                let desde = c.y + c.lado * 6 / 10;
                let marco = huella_en(pixeles, ancho, canales, puntos_del_marco(self.alto, caja));
                let centro = huella_en(pixeles, ancho, canales, puntos_del_centro(caja));
                parte_cambiada(&c.huella_marco, &marco, &puntos_del_marco(self.alto, caja), etiquetas, desde) > PARTE_TAPADA
                    // El juego resalta el objeto que está bajo el ratón: ahí el dibujo cambia sin que nada lo tape.
                    || (!self.bajo_el_raton(c, raton)
                        && parte_cambiada(&c.huella_centro, &centro, &puntos_del_centro(caja), etiquetas, i32::MIN) > CENTRO_TAPADO)
            })
            .map(|c| c.id.clone())
            .collect()
    }

    fn bajo_el_raton(&self, c: &Casilla, raton: Option<(i32, i32)>) -> bool {
        let marco = (MARCO * self.alto / ALTO_REF) as i32;
        raton.is_some_and(|(x, y)| {
            (c.x - marco..c.x + c.lado + marco).contains(&x) && (c.y - marco..c.y + c.lado + marco).contains(&y)
        })
    }

    /// Con el ratón lejos de los objetos no hay tooltips: lo que se ve ahora en cada marco es lo normal. Arregla las muestras
    /// que se tomaron con un tooltip encima.
    pub fn renovar_marcos(&mut self, pixeles: &[u8], ancho: usize, canales: usize, etiquetas: &[Caja]) {
        for c in self.casillas.iter_mut().filter(|c| !c.huella_marco.is_empty()) {
            let caja = (c.x, c.y, c.lado);
            let ahora = huella_en(pixeles, ancho, canales, puntos_del_marco(self.alto, caja));
            for ((punto, antes), ahora) in puntos_del_marco(self.alto, caja).into_iter().zip(&mut c.huella_marco).zip(ahora) {
                if !en_etiqueta(etiquetas, punto) {
                    *antes = ahora;
                }
            }
            c.huella_centro = huella_en(pixeles, ancho, canales, puntos_del_centro(caja));
        }
    }

    /// true si el ratón está por encima, por debajo o a los lados de todos los huecos: ahí no hay objetos del stash.
    pub fn fuera_de_los_huecos(&self, (x, y): (i32, i32)) -> bool {
        let marco = (MARCO * self.alto / ALTO_REF) as i32;
        let dentro = |v: i32, desde: fn(&Casilla) -> i32| {
            let min = self.casillas.iter().map(desde).min().unwrap_or(0);
            let max = self.casillas.iter().map(|c| desde(c) + c.lado).max().unwrap_or(0);
            (min - marco..max + marco).contains(&v)
        };
        !(dentro(x, |c| c.x) && dentro(y, |c| c.y))
    }

    /// El juego resalta el objeto que está bajo el ratón: su dibujo de ahora no sirve de muestra.
    pub fn olvidar_resaltado(&mut self, raton: Option<(i32, i32)>) {
        for i in 0..self.casillas.len() {
            if self.bajo_el_raton(&self.casillas[i], raton) {
                self.casillas[i].huella_centro.clear();
            }
        }
    }

    /// Al releer la misma pestaña, da por tapados los huecos con algo encima, aunque sea por un borde, y el que está bajo el
    /// ratón, que el juego resalta: lo que se lea ahí no es de fiar. Tampoco si ya se sabía cuánto había y ahora no se lee.
    pub fn descartar_tapadas(&mut self, anterior: &LecturaStash, etiquetas: &[Caja], raton: Option<(i32, i32)>) {
        if self.pestana != anterior.pestana || self.alto != anterior.alto {
            return;
        }
        for (c, a) in self.casillas.iter_mut().zip(&anterior.casillas) {
            let caja = (c.x, c.y, c.lado);
            let dudosa = (a.cantidad.is_some() && c.cantidad.is_none())
                || parte_cambiada(&a.huella_marco, &c.huella_marco, &puntos_del_marco(anterior.alto, caja), etiquetas, i32::MIN) > PARTE_ROZADA;
            if a.visible && (dudosa || anterior.bajo_el_raton(a, raton)) {
                c.visible = false;
            }
        }
    }

    /// true si ahora se ve algún hueco que en la lectura anterior estaba tapado.
    pub fn descubre(&self, anterior: &LecturaStash) -> bool {
        self.pestana != anterior.pestana || self.casillas.iter().zip(&anterior.casillas).any(|(c, a)| c.visible && !a.visible)
    }

    /// Con nuestras etiquetas puestas, el precio tapa parte de cada objeto: donde sigue el mismo, vale la imagen de antes.
    pub fn conservar_imagenes(&mut self, anterior: &LecturaStash) {
        if self.pestana != anterior.pestana {
            return;
        }
        for (c, a) in self.casillas.iter_mut().zip(&anterior.casillas) {
            if !c.huella_marco.is_empty() && !a.huella_marco.is_empty() {
                c.huella_marco = a.huella_marco.clone();
            }
            if c.imagen.is_some() && a.imagen.is_some() && iconos_iguales(c.icono.as_deref(), a.icono.as_deref()) {
                c.imagen = a.imagen.clone();
            }
        }
    }

    /// Completa los huecos tapados con lo que se vio en una lectura anterior de la misma pestaña.
    pub fn completar(&mut self, anterior: &LecturaStash) {
        if self.pestana != anterior.pestana {
            return;
        }
        for (c, a) in self.casillas.iter_mut().zip(&anterior.casillas) {
            if !c.visible && a.visible {
                *c = a.clone();
            }
        }
    }
}

/// Verde de `HUELLA` puntos repartidos por el marco y el tercio de arriba del hueco. `(x, y, lado)`: su caja interior.
fn huella_del_hueco(pixeles: &[u8], ancho: usize, canales: usize, alto: usize, (x, y, lado): (i32, i32, i32)) -> Vec<u8> {
    let marco = (MARCO * alto / ALTO_REF) as i32;
    let (columnas, filas) = HUELLA;
    let mut v = Vec::with_capacity(columnas * filas);
    for f in 0..filas as i32 {
        let py = y - marco + (marco + lado / 3) * f / (filas as i32 - 1);
        for c in 0..columnas as i32 {
            let px = x - marco + (lado + 2 * marco) * c / (columnas as i32 - 1);
            if px < 0 || py < 0 || px as usize >= ancho {
                return Vec::new();
            }
            match pixeles.get((py as usize * ancho + px as usize) * canales + 1) {
                Some(&g) => v.push(g),
                None => return Vec::new(),
            }
        }
    }
    v
}

/// `PUNTOS_MARCO` puntos en cada lado del marco del hueco.
fn puntos_del_marco(alto: usize, (x, y, lado): (i32, i32, i32)) -> Vec<(i32, i32)> {
    let fuera = ((DENTRO_MARCO * alto) as f64 / ALTO_REF as f64).round() as i32;
    let n = PUNTOS_MARCO as i32;
    let (x0, y0, largo) = (x - fuera, y - fuera, lado - 1 + 2 * fuera);
    (0..n)
        .flat_map(|k| {
            let d = largo * k / (n - 1);
            [(x0, y0 + d), (x0 + largo, y0 + d), (x0 + d, y0), (x0 + d, y0 + largo)]
        })
        .collect()
}

/// Tres filas del dibujo del objeto, por encima de donde va el precio.
fn puntos_del_centro((x, y, lado): (i32, i32, i32)) -> Vec<(i32, i32)> {
    (0..3).flat_map(|f| (1..9).map(move |c| (x + lado * c / 9, y + lado * (44 + 6 * f) / 100))).collect()
}

/// Verde de cada punto.
fn huella_en(pixeles: &[u8], ancho: usize, canales: usize, puntos: Vec<(i32, i32)>) -> Vec<u8> {
    puntos
        .into_iter()
        .map(|(px, py)| {
            let dentro = px >= 0 && py >= 0 && (px as usize) < ancho;
            dentro.then(|| pixeles.get((py as usize * ancho + px as usize) * canales + 1).copied()).flatten().unwrap_or(0)
        })
        .collect()
}

fn en_etiqueta(etiquetas: &[Caja], (px, py): (i32, i32)) -> bool {
    etiquetas.iter().any(|&(x, y, w, h)| {
        (x - MARGEN_ETIQUETA..x + w + MARGEN_ETIQUETA).contains(&px) && (y - MARGEN_ETIQUETA..y + h + MARGEN_ETIQUETA).contains(&py)
    })
}

/// Parte de los puntos que ha cambiado, de la altura `desde` para abajo. Sin muestra de antes o de ahora no se sabe: 0.
fn parte_cambiada(antes: &[u8], ahora: &[u8], puntos: &[(i32, i32)], etiquetas: &[Caja], desde: i32) -> f64 {
    let (mut mirados, mut distintos) = (0usize, 0usize);
    for ((p, a), b) in puntos.iter().copied().zip(antes).zip(ahora) {
        if p.1 >= desde && !en_etiqueta(etiquetas, p) {
            mirados += 1;
            distintos += usize::from(a.abs_diff(*b) > PUNTO_QUIETO);
        }
    }
    if mirados < PUNTOS_MARCO_MIN { 0.0 } else { distintos as f64 / mirados as f64 }
}

fn iconos_iguales(a: Option<&str>, b: Option<&str>) -> bool {
    match (a.and_then(decodificar_base64), b.and_then(decodificar_base64)) {
        (Some(a), Some(b)) if a.len() == b.len() && a.len() >= BYTES_ICONO => {
            let (a, b) = (&a[..BYTES_ICONO], &b[..BYTES_ICONO]);
            let suma: u32 = a.iter().zip(b).map(|(x, y)| x.abs_diff(*y) as u32).sum();
            suma <= ICONO_IGUAL * a.len() as u32
        }
        (None, None) => true,
        _ => false,
    }
}

struct Marco {
    lado: usize,
    /// (dx, dy, valor, en la esquina donde algunas pestañas dibujan un distintivo)
    pixeles: Vec<(usize, usize, f64, bool)>,
    energia: f64,
    energia_sin_esquina: f64,
}

struct Plantilla {
    signo: char,
    ancho: usize,
    datos: Vec<f32>,
}

#[derive(Deserialize)]
struct MarcoJson {
    width: usize,
    height: usize,
    data: String,
}

#[derive(Deserialize)]
struct DigitosPequenos {
    scale: f32,
    sets: HashMap<String, JuegoJson>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct JuegoJson {
    height: usize,
    start_x: [i32; 2],
    baseline: [i32; 2],
    glyphs: HashMap<String, GlifoJson>,
}

#[derive(Deserialize)]
struct GlifoJson {
    w: usize,
    data: String,
}

struct Datos {
    pestanas: Vec<Pestana>,
    marcos: Vec<Marco>,
    digitos: Vec<Plantilla>,
    pequenos: DigitosPequenos,
}

fn datos() -> &'static Datos {
    static DATOS: OnceLock<Datos> = OnceLock::new();
    DATOS.get_or_init(|| {
        // Los cuatro archivos van dentro del ejecutable y los comprueba un test: aquí no pueden fallar.
        let marcos: Vec<MarcoJson> = serde_json::from_str(include_str!("../datos/stash/marcos.json")).unwrap();
        let digitos: HashMap<String, String> = serde_json::from_str(include_str!("../datos/stash/digitos.json")).unwrap();
        Datos {
            pestanas: serde_json::from_str(include_str!("../datos/stash/pestanas.json")).unwrap(),
            marcos: marcos.iter().map(preparar_marco).collect(),
            digitos: digitos
                .iter()
                .map(|(s, d)| Plantilla { signo: s.chars().next().unwrap(), ancho: DIGITO_ANCHO, datos: a_f32(&decodificar_base64(d).unwrap()) })
                .collect(),
            pequenos: serde_json::from_str(include_str!("../datos/stash/digitos-pequenos.json")).unwrap(),
        }
    })
}

fn a_f32(v: &[u8]) -> Vec<f32> {
    v.iter().map(|&b| b as f32).collect()
}

fn preparar_marco(m: &MarcoJson) -> Marco {
    let datos = decodificar_base64(&m.data).unwrap();
    let (w, h) = (m.width, m.height);
    let esquina = (w as f32 * 0.4).round() as usize;
    let filas = (h as f32 * PARTE_MARCO) as usize;
    let mut marco = Marco { lado: h, pixeles: Vec::new(), energia: 0.0, energia_sin_esquina: 0.0 };
    for y in 0..filas {
        for x in 0..w {
            let interior = x >= MARCO && x < w - MARCO && y >= MARCO;
            if interior || x < FUERA_MARCO || x >= w - FUERA_MARCO || y < FUERA_MARCO {
                continue;
            }
            let t = datos[y * w + x] as f64;
            let en_esquina = x < esquina && y < esquina;
            marco.energia += t * t;
            if !en_esquina {
                marco.energia_sin_esquina += t * t;
            }
            marco.pixeles.push((x, y, t, en_esquina));
        }
    }
    marco
}

/// Imagen RGB del juego (o de su parte izquierda, con todo el alto).
#[derive(Clone, Copy)]
struct Imagen<'a> {
    rgb: &'a [u8],
    ancho: usize,
    alto: usize,
}

impl Imagen<'_> {
    fn pixel(&self, x: usize, y: usize) -> [u8; 3] {
        let i = (y * self.ancho + x) * 3;
        [self.rgb[i], self.rgb[i + 1], self.rgb[i + 2]]
    }
}

struct Gris {
    ancho: usize,
    alto: usize,
    datos: Vec<u8>,
}

/// Ancho en píxeles de la zona de la ventana que hay que capturar para leer el stash.
pub fn ancho_panel(ancho: usize, alto: usize) -> usize {
    ((ANCHO_PANEL * alto as f32 / ALTO_REF as f32).round() as usize).min(ancho)
}

/// Lee la pestaña abierta. `rgb` empieza en la esquina superior izquierda de la ventana del juego y tiene todo su alto;
/// el ancho puede ser solo el de `ancho_panel`. Con `parcial` acepta una pestaña tapada en parte por un tooltip.
pub fn leer(rgb: &[u8], ancho: usize, alto: usize, parcial: bool) -> Option<LecturaStash> {
    if alto < 600 || ancho < ancho_panel(usize::MAX, alto) || rgb.len() < ancho * alto * 3 {
        return None;
    }
    let real = alto as f32 / ALTO_REF as f32;
    // Por encima de 1440p se trabaja con el panel reducido: las plantillas de los dígitos son de ese tamaño.
    let reducida;
    let img = if alto > ALTO_REF {
        reducida = reducir_panel(Imagen { rgb, ancho, alto });
        Imagen { rgb: &reducida, ancho: reducida.len() / 3 / ALTO_REF, alto: ALTO_REF }
    } else {
        Imagen { rgb, ancho, alto }
    };
    let escala = img.alto as f32 / ALTO_REF as f32;
    let gris = panel_en_gris(img);
    let (pestana, vistos) = reconocer(&gris, parcial)?;

    let pequenos = if escala < 1.0 { juegos_pequenos(escala) } else { Vec::new() };
    let mut tamano_texto = None;
    let casillas = pestana
        .huecos
        .iter()
        .zip(vistos)
        .filter(|(h, _)| h.3 != TipoHueco::Ninguno)
        .map(|(Hueco(x, y, lado, tipo, objeto), visible)| {
            let ocupado = visible && azul_del_fondo(img, *x, *y, *lado, escala) >= AZUL_OCUPADO;
            let (mut cantidad, aproximada) = match visible {
                true => leer_cantidad(img, *x, *y, alto > ALTO_REF, &pequenos, &mut tamano_texto),
                false => (None, false),
            };
            // Hay objeto pero no se ve ningún número: mejor «no leído» que decir que está vacío.
            if ocupado && cantidad == Some(0) {
                cantidad = None;
            }
            let icono = (*tipo == TipoHueco::Libre && ocupado).then(|| icono_del_hueco(img, *x, *y, *lado, escala));
            let sin_nombre = matches!(tipo, TipoHueco::Libre | TipoHueco::PorConfirmar | TipoHueco::Desconocido);
            let imagen = (sin_nombre && ocupado).then(|| imagen_del_hueco(img, *x, *y, *lado, escala));
            let interior = |v: usize| ((v + MARCO) as f32 * real).round() as i32;
            let caja = (interior(*x), interior(*y), ((lado - 2 * MARCO) as f32 * real).round() as i32);
            Casilla {
                id: format!("{x},{y}"),
                x: caja.0,
                y: caja.1,
                lado: caja.2,
                tipo: *tipo,
                objeto: objeto.clone(),
                visible,
                cantidad,
                aproximada,
                icono,
                imagen,
                huella: if visible { huella_del_hueco(rgb, ancho, 3, alto, caja) } else { Vec::new() },
                huella_marco: if visible { huella_en(rgb, ancho, 3, puntos_del_marco(alto, caja)) } else { Vec::new() },
                huella_centro: if visible { huella_en(rgb, ancho, 3, puntos_del_centro(caja)) } else { Vec::new() },
            }
        })
        .collect();
    Some(LecturaStash { ancho, alto, pestana: pestana.id.clone(), nombre: pestana.nombre.clone(), casillas })
}

/// Panel del stash en RGB, reducido a 1440 píxeles de alto.
fn reducir_panel(img: Imagen) -> Vec<u8> {
    let ancho = ancho_panel(img.ancho, img.alto);
    let nuevo = (ancho as f32 * ALTO_REF as f32 / img.alto as f32).round() as usize;
    reducir(img, ancho, nuevo, ALTO_REF)
}

/// Las primeras `ancho` columnas de `img`, reducidas a `nw`×`nh`.
fn reducir(img: Imagen, ancho: usize, nw: usize, nh: usize) -> Vec<u8> {
    let mut salida = vec![0u8; nw * nh * 3];
    for canal in 0..3 {
        let mut plano = Vec::with_capacity(ancho * img.alto);
        for y in 0..img.alto {
            plano.extend(img.rgb[y * img.ancho * 3..(y * img.ancho + ancho) * 3].iter().skip(canal).step_by(3).map(|&v| v as f32));
        }
        for (i, v) in reescalar(&plano, ancho, img.alto, nw, nh, Reescalado::Area).iter().enumerate() {
            salida[i * 3 + canal] = v.round() as u8;
        }
    }
    salida
}

fn panel_en_gris(img: Imagen) -> Gris {
    let ancho = ancho_panel(img.ancho, img.alto);
    let mut datos = Vec::with_capacity(ancho * img.alto);
    for y in 0..img.alto {
        let fila = &img.rgb[y * img.ancho * 3..(y * img.ancho + ancho) * 3];
        datos.extend(fila.chunks_exact(3).map(|p| (0.299 * p[0] as f32 + 0.587 * p[1] as f32 + 0.114 * p[2] as f32).round() as u8));
    }
    if img.alto == ALTO_REF {
        return Gris { ancho, alto: img.alto, datos };
    }
    let nuevo = (ancho as f32 * ALTO_REF as f32 / img.alto as f32).round() as usize;
    let datos = reescalar(&a_f32(&datos), ancho, img.alto, nuevo, ALTO_REF, Reescalado::Lineal);
    Gris { ancho: nuevo, alto: ALTO_REF, datos: datos.iter().map(|v| v.round() as u8).collect() }
}

/// Pestaña cuyos huecos están en pantalla, y cuáles de ellos se ven.
fn reconocer(gris: &Gris, parcial: bool) -> Option<(&'static Pestana, Vec<bool>)> {
    let d = datos();
    let visible = |h: &Hueco| {
        let marco = d.marcos.iter().find(|m| m.lado == h.2);
        marco.is_some_and(|m| parecido_marco(gris, m, h.0, h.1) >= UMBRAL_MARCO) && borde_oscuro(gris, h.0, h.1)
    };
    let minimo = if parcial { VISIBLES_PARCIAL } else { VISIBLES_COMPLETA };
    let mut candidatas: Vec<(&Pestana, Vec<bool>, usize, f64)> = Vec::new();
    for p in &d.pestanas {
        let n = p.huecos.len();
        if !parcial {
            let sondeo = HUECOS_SONDEO.min(n);
            let aciertos = (0..sondeo).filter(|k| visible(&p.huecos[k * n / sondeo])).count();
            if aciertos * 2 < sondeo {
                continue;
            }
        }
        let vistos: Vec<bool> = p.huecos.iter().map(visible).collect();
        let total = vistos.iter().filter(|v| **v).count();
        candidatas.push((p, vistos, total, total as f64 / n as f64));
    }
    // Gana la pestaña con más huecos a la vista: una pequeña puede caber entera dentro de otra mayor.
    candidatas.sort_by(|a, b| b.2.cmp(&a.2).then(b.3.total_cmp(&a.3)));
    let completa = candidatas.iter().position(|c| c.3 >= VISIBLES_COMPLETA);
    let elegida = match completa {
        Some(i) => i,
        None => {
            let mejor = candidatas.first()?;
            let rival = candidatas.iter().skip(1).map(|c| c.3).fold(0.0, f64::max);
            if mejor.3 < minimo || mejor.3 - rival < VENTAJA_PARCIAL {
                return None;
            }
            0
        }
    };
    let (p, vistos, ..) = candidatas.swap_remove(elegida);
    Some((p, vistos))
}

/// Correlación normalizada del marco en su posición (±1 px), con y sin la esquina superior izquierda.
fn parecido_marco(gris: &Gris, m: &Marco, x: usize, y: usize) -> f64 {
    if x == 0 || y == 0 || x + 1 + m.lado > gris.ancho || y + 1 + m.lado > gris.alto {
        return 0.0;
    }
    let mut mejor = 0.0f64;
    for py in y - 1..=y + 1 {
        for px in x - 1..=x + 1 {
            let (mut num, mut ene, mut num_e, mut ene_e) = (0.0, 0.0, 0.0, 0.0);
            for &(dx, dy, t, esquina) in &m.pixeles {
                let v = gris.datos[(py + dy) * gris.ancho + px + dx] as f64;
                num += v * t;
                ene += v * v;
                if esquina {
                    num_e += v * t;
                    ene_e += v * v;
                }
            }
            if num / m.energia < BRILLO_MARCO {
                continue;
            }
            if ene > 0.0 {
                mejor = mejor.max(num / (ene * m.energia).sqrt());
            }
            if ene - ene_e > 0.0 {
                mejor = mejor.max((num - num_e) / ((ene - ene_e) * m.energia_sin_esquina).sqrt());
            }
        }
    }
    mejor
}

/// Los huecos de verdad tienen un margen casi negro por dentro del marco; el dibujo del fondo, no.
fn borde_oscuro(gris: &Gris, x: usize, y: usize) -> bool {
    let (x0, y0, x1, y1) = (x + MARCO, y + MARCO, (x + 73).min(gris.ancho), (y + 46).min(gris.alto));
    if x1 < x0 + 20 || y1 < y0 + 20 {
        return false;
    }
    let mut v: Vec<u8> = Vec::new();
    for cy in y0..y1 {
        for cx in x0..x1 {
            if cy < y0 + 5 || cx < x0 + 5 || cx >= x1 - 5 {
                v.push(gris.datos[cy * gris.ancho + cx]);
            }
        }
    }
    let cuarto = v.len() / 4;
    *v.select_nth_unstable(cuarto).1 <= 20
}

/// Mediana de cuánto sobresale el azul en el borde izquierdo y derecho del interior del hueco.
fn azul_del_fondo(img: Imagen, x: usize, y: usize, lado: usize, escala: f32) -> i32 {
    let px = |v: usize| (v as f32 * escala).round() as usize;
    let mut v: Vec<i32> = Vec::new();
    for cy in px(y + MARCO + 2)..px(y + lado / 2).min(img.alto) {
        for (a, b) in [(x + MARCO + 1, x + MARCO + 5), (x + lado - MARCO - 5, x + lado - MARCO - 1)] {
            for cx in px(a)..px(b).min(img.ancho) {
                let [r, g, b] = img.pixel(cx, cy);
                v.push(b as i32 - r.max(g) as i32);
            }
        }
    }
    if v.is_empty() {
        return 0;
    }
    let m = v.len() / 2;
    *v.select_nth_unstable(m).1
}

/// Icono del hueco sin la cantidad (en negro) ni la zona de la etiqueta de precio, para reconocerlo otro día.
fn icono_del_hueco(img: Imagen, x: usize, y: usize, lado: usize, escala: f32) -> String {
    let px = |v: usize| (v as f32 * escala).round() as usize;
    let (x0, x1) = (px(x + MARCO), px(x + lado - MARCO).min(img.ancho));
    let (y0, y1) = (px(y + 14), px(y + 58).min(img.alto));
    let (w, h) = (x1 - x0, y1 - y0);
    let mut salida = vec![0u8; LADO_ICONO * LADO_ICONO * 3];
    for canal in 0..3 {
        let plano: Vec<f32> = (0..w * h).map(|i| img.pixel(x0 + i % w, y0 + i / w)[canal] as f32).collect();
        let chico = reescalar(&plano, w, h, LADO_ICONO, LADO_ICONO, Reescalado::Area);
        for (i, v) in chico.iter().enumerate() {
            if i % LADO_ICONO >= 9 || i / LADO_ICONO >= 9 {
                salida[i * 3 + canal] = v.round() as u8;
            }
        }
    }
    codificar_base64(&salida)
}

/// Lo que se ve en el hueco, con su cantidad.
fn imagen_del_hueco(img: Imagen, x: usize, y: usize, lado: usize, escala: f32) -> String {
    let px = |v: usize| (v as f32 * escala).round() as usize;
    let (x0, x1) = (px(x + MARCO - MARGEN_IMAGEN), px(x + lado - MARCO + MARGEN_IMAGEN).min(img.ancho));
    let (y0, y1) = (px(y + MARCO - MARGEN_IMAGEN), px(y + lado - MARCO + MARGEN_IMAGEN).min(img.alto));
    let mut recorte = Vec::with_capacity((x1 - x0) * (y1 - y0) * 3);
    for cy in y0..y1 {
        recorte.extend_from_slice(&img.rgb[(cy * img.ancho + x0) * 3..(cy * img.ancho + x1) * 3]);
    }
    let recorte = Imagen { rgb: &recorte, ancho: x1 - x0, alto: y1 - y0 };
    codificar_base64(&reducir(recorte, recorte.ancho, LADO_IMAGEN, LADO_IMAGEN))
}

// ---- Cantidades ----

/// Cantidad dibujada en un hueco: Some(0) si no hay número, None si no se entiende.
fn leer_cantidad(img: Imagen, x: usize, y: usize, reducida: bool, pequenos: &[Juego], tamano: &mut Option<usize>) -> (Option<u32>, bool) {
    let escala = img.alto as f32 / ALTO_REF as f32;
    let px = |v: f32| (v * escala).round() as usize;
    leer_en(img, px((x + 8) as f32), px((y + 8) as f32), escala, reducida, pequenos, tamano)
}

/// Igual, con la esquina de la zona del número ya en píxeles de `img`. `escala` es la de la interfaz del juego.
fn leer_en(
    img: Imagen,
    rx: usize,
    ry: usize,
    escala: f32,
    reducida: bool,
    pequenos: &[Juego],
    tamano: &mut Option<usize>,
) -> (Option<u32>, bool) {
    let px = |v: f32| (v * escala).round() as usize;
    let (rw, rh) = (px(64.0), px(34.0 * TEXTO_MAX));
    let zona = Zona { img, x: rx, y: ry, w: rw.min(img.ancho - rx), h: rh.min(img.alto - ry), escala };
    // Por debajo de 1440p los dígitos miden unos 10 px y no se pueden recortar: se buscan en su sitio.
    let texto = if escala < 1.0 {
        leer_pequena(&zona, pequenos, tamano)
    } else {
        // Al reducir la imagen los trazos finos se apagan y un dígito puede partirse: solo vale si las dos lecturas coinciden.
        leer_grande(&zona, BLANCO).filter(|t| !reducida || leer_grande(&zona, BLANCO_REDUCIDA).as_ref() == Some(t))
    };
    match texto {
        Some(t) => interpretar(&t),
        None => (None, false),
    }
}

/// Cantidades de casillas sueltas de un recorte de la pantalla (el inventario). `esquinas`: esquina superior izquierda del
/// interior de cada casilla en píxeles del recorte; `alto_ventana`: alto del juego, que fija el tamaño del texto.
pub fn leer_pilas(rgb: &[u8], ancho: usize, alto: usize, alto_ventana: usize, esquinas: &[(f32, f32)]) -> Vec<Option<u32>> {
    if alto_ventana == 0 || rgb.len() < ancho * alto * 3 {
        return vec![None; esquinas.len()];
    }
    let real = alto_ventana as f32 / ALTO_REF as f32;
    let reducida = real > 1.0;
    // El número se busca desde un poco antes de la casilla: sin este margen negro, en la primera fila quedaría cortado.
    let margen = (MARCO as f32 * real).ceil() as usize;
    let (dentro, ancho, alto) = (ancho, ancho + margen, alto + margen);
    let mut con_margen = vec![0u8; ancho * alto * 3];
    for (fila, destino) in rgb.chunks_exact(dentro * 3).zip(con_margen.chunks_exact_mut(ancho * 3).skip(margen)) {
        destino[margen * 3..].copy_from_slice(fila);
    }
    let rgb = &con_margen[..];
    let datos_reducidos;
    let img = if reducida {
        let (w, h) = ((ancho as f32 / real).round() as usize, (alto as f32 / real).round() as usize);
        datos_reducidos = reducir(Imagen { rgb, ancho, alto }, ancho, w, h);
        Imagen { rgb: &datos_reducidos, ancho: w, alto: h }
    } else {
        Imagen { rgb, ancho, alto }
    };
    let escala = real.min(1.0);
    let divisor = real.max(1.0);
    let pequenos = if escala < 1.0 { juegos_pequenos(escala) } else { Vec::new() };
    let mut tamano = None;
    // El número empieza a la misma distancia del interior de la casilla que en el stash.
    let borde = (MARCO as f32 - 8.0) * escala;
    esquinas
        .iter()
        .map(|&(x, y)| {
            let px = |v: f32, max: usize| (((v + margen as f32) / divisor - borde).round().max(0.0) as usize).min(max - 1);
            leer_en(img, px(x, img.ancho), px(y, img.alto), escala, reducida, &pequenos, &mut tamano).0
        })
        .collect()
}

/// «57» → 57; «21.6K» → 21600 aproximado; vacío → 0.
fn interpretar(texto: &str) -> (Option<u32>, bool) {
    if texto.is_empty() {
        return (Some(0), false);
    }
    // El juego nunca escribe «0» ni ceros a la izquierda: es una lectura errónea.
    if texto.starts_with('0') {
        return (None, false);
    }
    if let Some(miles) = texto.strip_suffix('K') {
        let (entero, decimal) = miles.split_once('.').unwrap_or((miles, "0"));
        let valido = !entero.is_empty() && decimal.len() == 1 && entero.chars().chain(decimal.chars()).all(|c| c.is_ascii_digit());
        let n = entero.parse::<u32>().ok().zip(decimal.parse::<u32>().ok()).and_then(|(e, d)| e.checked_mul(1000)?.checked_add(d * 100));
        return (n.filter(|_| valido), valido && n.is_some());
    }
    let cantidad = texto.chars().all(|c| c.is_ascii_digit()).then(|| texto.parse().ok()).flatten();
    (cantidad, false)
}

/// Esquina superior izquierda de un hueco, donde el juego escribe la cantidad.
struct Zona<'a> {
    img: Imagen<'a>,
    x: usize,
    y: usize,
    w: usize,
    h: usize,
    escala: f32,
}

impl Zona<'_> {
    fn pixel(&self, x: usize, y: usize) -> [u8; 3] {
        self.img.pixel(self.x + x, self.y + y)
    }
}

/// Mancha blanca (posible dígito): caja, área y parte de su contorno que es oscura.
#[derive(Clone, Copy, Debug)]
struct Mancha {
    id: usize,
    x: f32,
    y: f32,
    w: f32,
    h: f32,
    area: f32,
    contorno: f32,
}

impl Mancha {
    fn derecha(&self) -> f32 {
        self.x + self.w
    }
    fn abajo(&self) -> f32 {
        self.y + self.h
    }
    fn parece_digito(&self, grande: f32) -> bool {
        self.w <= 12.0 * grande && self.h <= 20.0 * grande && self.area >= 0.2 * self.w * self.h
    }
}

/// Brillo mínimo de los tres canales para que un píxel sea del número.
const BLANCO: u8 = 190;
const BLANCO_REDUCIDA: u8 = 160;
/// Las cantidades son blancas con contorno negro; los brillos del icono, no.
const CONTORNO_MIN: f32 = 0.35;

/// Hasta dónde puede empezar el primer dígito (a 1440p empieza hacia el píxel 8-12 de la zona).
const INICIO_MAX: f32 = 14.0;

struct Manchas {
    etiquetas: Vec<usize>,
    /// Del tamaño de un dígito, de izquierda a derecha.
    digitos: Vec<Mancha>,
    /// Demasiado pequeñas para un dígito: candidatas a punto decimal.
    puntos: Vec<Mancha>,
}

fn buscar_manchas(z: &Zona, blanco_min: u8) -> Manchas {
    let (w, h, s, grande) = (z.w, z.h, z.escala, z.escala * TEXTO_MAX);
    let blanco: Vec<bool> = (0..w * h).map(|i| z.pixel(i % w, i / w).iter().all(|&c| c > blanco_min)).collect();
    let mut etiquetas = vec![0usize; w * h];
    let mut todas: Vec<Mancha> = Vec::new();
    let mut pila = Vec::new();
    for inicio in 0..w * h {
        if !blanco[inicio] || etiquetas[inicio] != 0 {
            continue;
        }
        let id = todas.len() + 1;
        etiquetas[inicio] = id;
        pila.push(inicio);
        let (mut x0, mut y0, mut x1, mut y1, mut area) = (w, h, 0, 0, 0);
        while let Some(p) = pila.pop() {
            let (px, py) = (p % w, p / w);
            area += 1;
            (x0, x1, y0, y1) = (x0.min(px), x1.max(px), y0.min(py), y1.max(py));
            for ny in py.saturating_sub(1)..=(py + 1).min(h - 1) {
                for nx in px.saturating_sub(1)..=(px + 1).min(w - 1) {
                    let q = ny * w + nx;
                    if blanco[q] && etiquetas[q] == 0 {
                        etiquetas[q] = id;
                        pila.push(q);
                    }
                }
            }
        }
        todas.push(Mancha {
            id,
            x: x0 as f32,
            y: y0 as f32,
            w: (x1 - x0 + 1) as f32,
            h: (y1 - y0 + 1) as f32,
            area: area as f32,
            contorno: 0.0,
        });
    }
    let con_contorno = |m: &Mancha| Mancha { contorno: contorno_oscuro(z, &etiquetas, m), ..*m };
    let mut digitos: Vec<Mancha> = todas
        .iter()
        .filter(|m| m.h >= 12.0 * s && m.h <= 32.0 * grande && m.area >= 20.0 * s * s)
        .map(con_contorno)
        .collect();
    let puntos = todas
        .iter()
        .filter(|m| m.w <= 5.0 * grande && m.h <= 5.0 * grande && m.area >= 3.0 * s * s)
        .map(con_contorno)
        .collect();
    digitos.sort_by(|a, b| a.x.total_cmp(&b.x).then(a.y.total_cmp(&b.y)));
    Manchas { etiquetas, digitos, puntos }
}

fn contorno_oscuro(z: &Zona, etiquetas: &[usize], m: &Mancha) -> f32 {
    let (w, h) = (z.w, z.h);
    let (mut oscuros, mut total) = (0, 0);
    for y in (m.y as usize).saturating_sub(1)..=(m.abajo() as usize).min(h - 1) {
        for x in (m.x as usize).saturating_sub(1)..=(m.derecha() as usize).min(w - 1) {
            if etiquetas[y * w + x] != 0 {
                continue;
            }
            let toca = (y.saturating_sub(1)..=(y + 1).min(h - 1))
                .any(|ny| (x.saturating_sub(1)..=(x + 1).min(w - 1)).any(|nx| etiquetas[ny * w + nx] == m.id));
            if toca {
                total += 1;
                oscuros += (z.pixel(x, y).into_iter().max().unwrap_or(0) < 110) as usize;
            }
        }
    }
    if total == 0 { 0.0 } else { oscuros as f32 / total as f32 }
}

/// A 1440p o más: recorta cada dígito blanco y lo compara con las plantillas. None si algo no se reconoce.
fn leer_grande(z: &Zona, blanco_min: u8) -> Option<String> {
    let grande = z.escala * TEXTO_MAX;
    let m = buscar_manchas(z, blanco_min);
    // El número está arriba a la izquierda. La mancha con contorno más alta marca la línea, y el primer dígito es el de
    // más a la izquierda que empieza en ella (el dibujo del icono puede asomar por debajo). El contorno del número corta el
    // arte claro en manchas que asoman por encima o entre los dígitos: lo que no tiene forma de dígito no cuenta.
    let cerca: Vec<&Mancha> =
        m.digitos.iter().filter(|b| b.x <= INICIO_MAX * grande && b.contorno >= CONTORNO_MIN && b.parece_digito(grande)).collect();
    let arriba = cerca.iter().map(|b| b.y).fold(f32::INFINITY, f32::min);
    let Some(primero) = cerca.iter().find(|b| b.y <= arriba + 3.0 * grande) else {
        return Some(String::new());
    };
    // Una mancha en la línea y antes del primer dígito puede esconder otro («14» se leería «4»): mejor dejarlo sin leer.
    let tapado = m.digitos.iter().any(|b| {
        b.x < primero.x
            && b.y <= primero.y + 3.0 * grande
            && b.abajo() > primero.y
            && b.contorno >= CONTORNO_MIN
            && !b.parece_digito(grande)
    });
    if tapado {
        return None;
    }
    let mut fila = vec![**primero];
    let mut punto = None;
    for b in &m.digitos {
        if b.id == primero.id || b.x < primero.x || b.y >= primero.abajo() || b.abajo() <= primero.y || !b.parece_digito(grande) {
            continue;
        }
        let encaja = b.contorno >= CONTORNO_MIN
            && (b.y - primero.y).abs() <= 3.0 * grande
            && (b.h - primero.h).abs() <= 3.0 * grande;
        if !encaja {
            break;
        }
        let fin = fila[fila.len() - 1].derecha();
        let pegado = b.x <= fin + 6.0 * grande;
        let hueco = if pegado { 1.0 } else { -1.0 };
        let hay_punto = punto.is_none()
            && m.puntos.iter().any(|d| {
                d.x >= fin + hueco
                    && d.x <= fin + 6.0 * grande
                    && d.derecha() <= b.x - hueco
                    && b.x <= d.derecha() + 6.0 * grande
                    && (d.abajo() - primero.abajo()).abs() <= 2.0 * grande
                    && d.contorno >= CONTORNO_MIN
            });
        if hay_punto {
            punto = Some(fila.len());
        } else if !pegado {
            break;
        }
        fila.push(*b);
    }

    let mut texto = String::new();
    for (i, b) in fila.iter().enumerate() {
        if punto == Some(i) {
            texto.push('.');
        }
        let (bw, bh) = (b.w as usize, b.h as usize);
        // Todas las manchas blancas de la caja, no solo la suya: así están hechas las plantillas.
        let recorte: Vec<f32> = (0..bw * bh)
            .map(|k| m.etiquetas[(b.y as usize + k / bw) * z.w + b.x as usize + k % bw])
            .map(|e| if e != 0 { 255.0 } else { 0.0 })
            .collect();
        let glifo: Vec<f32> =
            reescalar(&recorte, bw, bh, DIGITO_ANCHO, DIGITO_ALTO, Reescalado::Area).iter().map(|v| v.round()).collect();
        let (signo, parecido) = datos()
            .digitos
            .iter()
            .map(|p| (p.signo, correlacion(&glifo, &p.datos)))
            .max_by(|a, b| a.1.total_cmp(&b.1))?;
        if parecido < 0.5 {
            return None;
        }
        texto.push(signo);
    }
    Some(texto)
}

/// Plantillas de un tamaño de texto del juego, ajustadas a la resolución.
struct Juego {
    alto: usize,
    inicio_x: [i32; 2],
    base: [i32; 2],
    plantillas: Vec<Plantilla>,
}

fn juegos_pequenos(escala: f32) -> Vec<Juego> {
    let d = &datos().pequenos;
    let f = escala / d.scale;
    let r = |v: i32| (v as f32 * f).round() as i32;
    d.sets
        .values()
        .map(|s| {
            let alto = (r(s.height as i32) as usize).max(4);
            let plantillas = s
                .glyphs
                .iter()
                .map(|(signo, g)| {
                    let original = a_f32(&decodificar_base64(&g.data).unwrap());
                    let ancho = (r(g.w as i32) as usize).max(2);
                    let datos = if ancho == g.w && alto == s.height {
                        original
                    } else {
                        reescalar(&original, g.w, s.height, ancho, alto, Reescalado::Area).iter().map(|v| v.round()).collect()
                    };
                    Plantilla { signo: signo.chars().next().unwrap(), ancho, datos }
                })
                .collect();
            Juego { alto, inicio_x: s.start_x.map(r), base: s.baseline.map(r), plantillas }
        })
        .collect()
}

#[derive(Clone, Copy)]
struct Acierto {
    signo: char,
    x: i32,
    base: i32,
    ancho: i32,
    parecido: f32,
}

/// Mejor plantilla de `j` con el borde izquierdo en `xs` y la base en `bases` (coordenadas de la zona).
fn mejor_plantilla(z: &Zona, j: &Juego, xs: [i32; 2], bases: [i32; 2]) -> Acierto {
    let mut mejor = Acierto { signo: ' ', x: 0, base: 0, ancho: 0, parecido: -1.0 };
    let mut parche = Vec::new();
    for base in bases[0]..=bases[1] {
        let arriba = z.y as i32 + base - j.alto as i32 + 1;
        if arriba < 0 || z.y as i32 + base >= z.img.alto as i32 {
            continue;
        }
        for x in xs[0]..=xs[1] {
            let izquierda = z.x as i32 + x;
            for p in &j.plantillas {
                if izquierda < 0 || izquierda as usize + p.ancho > z.img.ancho {
                    continue;
                }
                parche.clear();
                for cy in 0..j.alto {
                    for cx in 0..p.ancho {
                        let [r, g, b] = z.img.pixel(izquierda as usize + cx, arriba as usize + cy);
                        parche.push(r.min(g).min(b) as f32);
                    }
                }
                let parecido = correlacion(&parche, &p.datos);
                if parecido > mejor.parecido {
                    mejor = Acierto { signo: p.signo, x, base, ancho: p.ancho as i32, parecido };
                }
            }
        }
    }
    mejor
}

/// Por debajo de 1440p: desliza las plantillas de izquierda a derecha. None si queda una mancha con forma de dígito sin
/// explicar, para no dar una cantidad cortada. El tamaño de texto es un ajuste del juego: en cuanto un hueco lo deja
/// claro, se usa en los demás.
fn leer_pequena(z: &Zona, juegos: &[Juego], tamano: &mut Option<usize>) -> Option<String> {
    let candidatos: Vec<usize> = tamano.map_or_else(|| (0..juegos.len()).collect(), |t| vec![t]);
    let mut primeros: Vec<(usize, Acierto)> = candidatos
        .iter()
        .map(|&i| {
            let j = &juegos[i];
            (i, mejor_plantilla(z, j, [j.inicio_x[0] - 1, j.inicio_x[1] + 1], [j.base[0] - 1, j.base[1] + 1]))
        })
        .collect();
    primeros.sort_by(|a, b| b.1.parecido.total_cmp(&a.1.parecido));
    let (elegido, mut actual) = *primeros.first()?;
    if tamano.is_none() && actual.parecido >= 0.85 && actual.parecido - primeros.get(1).map_or(0.0, |p| p.1.parecido) >= 0.1 {
        *tamano = Some(elegido);
    }
    let j = &juegos[elegido];

    let margen = ((j.alto as f32 / 4.0).round() as i32).max(3);
    let inicio = candidatos.iter().map(|&i| juegos[i].inicio_x[0]).min()? - 1;
    let mut siguiente = inicio;
    let mut base = j.base[1];
    let mut texto = String::new();
    let mut leidos: Vec<Acierto> = Vec::new();
    while actual.parecido >= 0.65 && leidos.len() < 7 {
        texto.push(actual.signo);
        leidos.push(actual);
        siguiente = actual.x + actual.ancho - 2; // las plantillas llevan 1 px de margen a cada lado
        base = actual.base;
        actual = mejor_plantilla(z, j, [siguiente, siguiente + margen], [base - 1, base + 1]);
    }

    let altos: Vec<f32> = if texto.is_empty() {
        candidatos.iter().map(|&i| juegos[i].alto as f32 - 2.0).collect()
    } else {
        vec![j.alto as f32 - 2.0]
    };
    let alto_max = altos.iter().copied().fold(0.0, f32::max);
    let alto_min = altos.iter().copied().fold(f32::INFINITY, f32::min) * 0.5;
    let alto = j.alto as f32;
    let sin_explicar = buscar_manchas(z, BLANCO).digitos.iter().any(|b| {
        let desde = leidos.first().map_or(inicio, |a| a.x) as f32 - 1.0;
        let hasta = siguiente as f32 + if texto.is_empty() { alto_max } else { margen as f32 + 3.0 };
        let en_linea = texto.is_empty() || (b.y + b.h / 2.0 - (base as f32 - alto / 2.0)).abs() <= alto / 2.0;
        let explicada = leidos.iter().any(|a| {
            b.x >= a.x as f32 - 1.0
                && b.derecha() <= (a.x + a.ancho) as f32 + 1.0
                && b.y >= a.base as f32 - alto
                && b.abajo() - 1.0 <= a.base as f32 + 1.0
                && b.h <= alto - 2.0
        });
        b.x >= desde
            && b.x <= hasta
            && en_linea
            && b.h >= alto_min
            && b.h <= alto_max * 1.4
            && b.w <= alto_max
            && b.contorno >= 0.48
            && !explicada
    });
    (!sin_explicar).then_some(texto)
}

/// Correlación de Pearson.
fn correlacion(a: &[f32], b: &[f32]) -> f32 {
    let n = a.len() as f32;
    let (ma, mb) = (a.iter().sum::<f32>() / n, b.iter().sum::<f32>() / n);
    let (mut ab, mut aa, mut bb) = (0.0f32, 0.0f32, 0.0f32);
    for (x, y) in a.iter().zip(b) {
        let (dx, dy) = (x - ma, y - mb);
        ab += dx * dy;
        aa += dx * dx;
        bb += dy * dy;
    }
    if aa > 0.0 && bb > 0.0 { ab / (aa * bb).sqrt() } else { 0.0 }
}

#[derive(Clone, Copy, PartialEq)]
enum Reescalado {
    Lineal,
    Area,
}

/// Reescala como `cv::resize` (INTER_LINEAR o INTER_AREA), que es con lo que están hechas las plantillas.
fn reescalar(src: &[f32], w: usize, h: usize, nw: usize, nh: usize, modo: Reescalado) -> Vec<f32> {
    let media = modo == Reescalado::Area && w >= nw && h >= nh;
    let columnas = pesos(w, nw, modo, media);
    let filas = pesos(h, nh, modo, media);
    let mut medio = vec![0f32; nw * h];
    for y in 0..h {
        for (x, lista) in columnas.iter().enumerate() {
            medio[y * nw + x] = lista.iter().map(|&(i, p)| src[y * w + i] * p).sum();
        }
    }
    let mut salida = vec![0f32; nw * nh];
    for (y, lista) in filas.iter().enumerate() {
        for &(i, p) in lista {
            for x in 0..nw {
                salida[y * nw + x] += medio[i * nw + x] * p;
            }
        }
    }
    salida
}

/// Para cada posición de destino, de qué posiciones de origen sale y con qué peso.
fn pesos(n: usize, nuevo: usize, modo: Reescalado, media: bool) -> Vec<Vec<(usize, f32)>> {
    let paso = n as f64 / nuevo as f64;
    (0..nuevo)
        .map(|d| {
            if media {
                let (a, b) = (d as f64 * paso, ((d + 1) as f64 * paso).min(n as f64));
                let ultimo = (b.ceil() as usize).min(n);
                return (a as usize..ultimo)
                    .map(|i| (i, (((i + 1) as f64).min(b) - (i as f64).max(a)) / (b - a)))
                    .filter(|p| p.1 > 1e-6)
                    .map(|(i, p)| (i, p as f32))
                    .collect();
            }
            let (i, f) = if modo == Reescalado::Area {
                let i = (d as f64 * paso).floor();
                let f = (d + 1) as f64 - (i + 1.0) / paso;
                (i, if f <= 0.0 { 0.0 } else { f.fract() })
            } else {
                let c = (d as f64 + 0.5) * paso - 0.5;
                (c.floor(), c - c.floor())
            };
            if i < 0.0 {
                return vec![(0, 1.0)];
            }
            let i = i as usize;
            if i + 1 >= n {
                return vec![(n - 1, 1.0)];
            }
            vec![(i, 1.0 - f as f32), (i + 1, f as f32)]
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Pestaña sintética: marcos y dígitos de las propias plantillas sobre fondo gris, con el fondo azul si hay objeto.
    fn dibujar(id: &str, cantidades: &[(&str, &str)]) -> (Vec<u8>, usize) {
        let p = datos().pestanas.iter().find(|p| p.id == id).unwrap();
        let marcos: Vec<MarcoJson> = serde_json::from_str(include_str!("../datos/stash/marcos.json")).unwrap();
        let w = 1000;
        let mut rgb = vec![40u8; w * ALTO_REF * 3];
        for Hueco(x, y, lado, ..) in &p.huecos {
            let marco = marcos.iter().find(|m| m.height == *lado).unwrap();
            let tono = decodificar_base64(&marco.data).unwrap();
            let texto = cantidades.iter().find(|c| c.0 == format!("{x},{y}")).map(|c| c.1);
            for (dy, dx) in (0..*lado).flat_map(|dy| (0..*lado).map(move |dx| (dy, dx))) {
                let dentro = (MARCO..lado - MARCO).contains(&dx) && (MARCO..lado - MARCO).contains(&dy);
                let color = match (dentro, texto) {
                    (false, _) => [tono[dy * lado + dx]; 3],
                    (true, Some(_)) => [0, 0, 40],
                    (true, None) => [0, 0, 0],
                };
                let i = ((y + dy) * w + x + dx) * 3;
                rgb[i..i + 3].copy_from_slice(&color);
            }
            let mut cx = x + 17;
            for signo in texto.unwrap_or("").chars() {
                let g = datos().digitos.iter().find(|d| d.signo == signo).unwrap();
                let g = reescalar(&g.datos, DIGITO_ANCHO, DIGITO_ALTO, 9, 15, Reescalado::Area);
                for (k, _) in g.iter().enumerate().filter(|(_, v)| **v > 110.0) {
                    let i = ((y + 20 + k / 9) * w + cx + k % 9) * 3;
                    rgb[i..i + 3].copy_from_slice(&[255; 3]);
                }
                cx += 11;
            }
        }
        (rgb, w)
    }

    fn casilla<'a>(l: &'a LecturaStash, id: &str) -> &'a Casilla {
        l.casillas.iter().find(|c| c.id == id).unwrap()
    }

    #[test]
    fn los_datos_incluidos_son_validos() {
        let d = datos();
        assert_eq!(d.pestanas.len(), 13);
        assert_eq!(d.digitos.len(), 11);
        for p in &d.pestanas {
            for Hueco(_, _, lado, tipo, objeto) in &p.huecos {
                assert!(d.marcos.iter().any(|m| m.lado == *lado), "{}: sin marco de {lado}", p.id);
                assert_eq!(objeto.is_some(), matches!(tipo, TipoHueco::Fijo | TipoHueco::PorConfirmar), "{}", p.id);
            }
        }
    }

    #[test]
    fn reconoce_cada_pestana_vacia() {
        for p in &datos().pestanas {
            let (rgb, w) = dibujar(&p.id, &[]);
            let l = leer(&rgb, w, ALTO_REF, false).unwrap_or_else(|| panic!("{} no se reconoce", p.id));
            assert_eq!(l.pestana, p.id);
            assert!(l.casillas.iter().all(|c| c.visible && c.cantidad == Some(0) && c.icono.is_none()), "{}", p.id);
        }
    }

    #[test]
    fn lee_cantidades_por_posicion() {
        let (rgb, w) = dibujar("currency", &[("40,193", "1234"), ("490,283", "57"), ("121,193", "19K"), ("157,823", "3")]);
        let l = leer(&rgb, w, ALTO_REF, false).unwrap();
        assert_eq!((casilla(&l, "40,193").objeto.as_deref(), casilla(&l, "40,193").cantidad), (Some("Orb of Transmutation"), Some(1234)));
        assert_eq!((casilla(&l, "490,283").objeto.as_deref(), casilla(&l, "490,283").cantidad), (Some("Divine Orb"), Some(57)));
        assert_eq!((casilla(&l, "121,193").cantidad, casilla(&l, "121,193").aproximada), (Some(19_000), true));
        let libre = casilla(&l, "157,823");
        assert_eq!((libre.tipo, libre.cantidad, libre.icono.is_some()), (TipoHueco::Libre, Some(3), true));
        // Su imagen se manda para buscar qué es; en los huecos fijos y en los vacíos no hace falta.
        assert_eq!(decodificar_base64(libre.imagen.as_deref().unwrap()).unwrap().len(), LADO_IMAGEN * LADO_IMAGEN * 3);
        assert_eq!(l.casillas.iter().filter(|c| c.imagen.is_some()).count(), 1);
        // El hueco de crafteo sirve para reconocer la pestaña, pero no guarda nada.
        assert!(l.casillas.iter().all(|c| c.id != "419,476"));
    }

    #[test]
    fn el_arte_claro_del_icono_no_tapa_el_numero() {
        // Zona de 64×40 en negro con dígitos de las plantillas y una mancha blanca más ancha que un dígito, como la del
        // Orb of Annulment, que empezaba por encima del número y hacía leer el hueco como vacío.
        let leer_con = |mancha: (usize, usize, usize, usize), signos: &[(char, usize)]| {
            let (w, h) = (64, 40);
            let mut rgb = vec![0u8; w * h * 3];
            let mut pintar = |x: usize, y: usize| rgb[(y * w + x) * 3..][..3].fill(255);
            let (mx, my, mw, mh) = mancha;
            (my..my + mh).flat_map(|y| (mx..mx + mw).map(move |x| (x, y))).for_each(|(x, y)| pintar(x, y));
            for (signo, cx) in signos {
                let g = datos().digitos.iter().find(|d| d.signo == *signo).unwrap();
                let g = reescalar(&g.datos, DIGITO_ANCHO, DIGITO_ALTO, 9, 15, Reescalado::Area);
                g.iter().enumerate().filter(|(_, v)| **v > 110.0).for_each(|(k, _)| pintar(cx + k % 9, 18 + k / 9));
            }
            let img = Imagen { rgb: &rgb, ancho: w, alto: h };
            leer_grande(&Zona { img, x: 0, y: 0, w, h, escala: 1.0 }, BLANCO)
        };
        assert_eq!(leer_con((12, 2, 16, 14), &[('1', 10), ('4', 21)]).as_deref(), Some("14"));
        // En la línea del número y delante de él puede esconder un dígito: sin leer, no «4».
        assert_eq!(leer_con((0, 18, 16, 15), &[('4', 17)]), None);
    }

    #[test]
    fn el_dibujo_de_fondo_de_la_pestana_da_igual() {
        // La 1.0.1 cambió el fondo de Currency, que se transparenta en el borde de los marcos.
        let (mut rgb, w) = dibujar("currency", &[("40,193", "12"), ("445,724", "4")]);
        let pestana = datos().pestanas.iter().find(|p| p.id == "currency").unwrap();
        // Los marcos de huecos vecinos se solapan: solo es fondo lo que queda fuera de todos.
        let dentro = |px: usize, py: usize| {
            let en = |v: usize, inicio: usize, lado: usize| (inicio + 5..inicio + lado - 5).contains(&v);
            pestana.huecos.iter().any(|h| en(px, h.0, h.2) && en(py, h.1, h.2))
        };
        for (py, px) in (180..1010).flat_map(|py| (20..870).map(move |px| (py, px))).filter(|&(py, px)| !dentro(px, py)) {
            rgb[(py * w + px) * 3..][..3].fill(if px / 3 % 2 == py / 3 % 2 { 200 } else { 20 });
        }
        let l = leer(&rgb, w, ALTO_REF, false).unwrap();
        assert!(l.casillas.iter().all(|c| c.visible));
        assert_eq!((casilla(&l, "40,193").cantidad, casilla(&l, "445,724").cantidad), (Some(12), Some(4)));
    }

    #[test]
    fn con_el_precio_encima_vale_la_imagen_de_antes() {
        let (rgb, w) = dibujar("currency", &[("157,823", "3"), ("238,823", "5")]);
        let antes = leer(&rgb, w, ALTO_REF, false).unwrap();
        let mut tapada = rgb.clone();
        for (y, x) in (872..902).flat_map(|y| (175..305).map(move |x| (y, x))) {
            tapada[(y * w + x) * 3..][..3].fill(200);
        }
        // En el segundo hueco, además, hay otro objeto.
        for (y, x) in (850..880).flat_map(|y| (285..315).map(move |x| (y, x))) {
            tapada[(y * w + x) * 3..][..3].copy_from_slice(&[0, 90, 220]);
        }
        let mut l = leer(&tapada, w, ALTO_REF, false).unwrap();
        assert_ne!(casilla(&l, "157,823").imagen, casilla(&antes, "157,823").imagen);
        l.conservar_imagenes(&antes);
        assert!(iconos_iguales(casilla(&l, "157,823").icono.as_deref(), casilla(&antes, "157,823").icono.as_deref()));
        assert_eq!(casilla(&l, "157,823").imagen, casilla(&antes, "157,823").imagen);
        assert_ne!(casilla(&l, "238,823").imagen, casilla(&antes, "238,823").imagen);
    }

    #[test]
    fn un_objeto_sin_numero_legible_no_cuenta_como_vacio() {
        let (rgb, w) = dibujar("currency", &[("490,283", "")]);
        assert_eq!(casilla(&leer(&rgb, w, ALTO_REF, false).unwrap(), "490,283").cantidad, None);
    }

    #[test]
    fn lo_tapado_se_completa_con_la_lectura_anterior() {
        let (rgb, w) = dibujar("currency", &[("40,193", "12"), ("490,283", "57")]);
        let entera = leer(&rgb, w, ALTO_REF, false).unwrap();
        // Un tooltip opaco sobre la parte de arriba.
        let mut tapada = rgb.clone();
        tapada[180 * w * 3..500 * w * 3].fill(10);
        assert!(leer(&tapada, w, ALTO_REF, false).is_none());
        let mut l = leer(&tapada, w, ALTO_REF, true).unwrap();
        assert!(!casilla(&l, "490,283").visible);
        assert!(l.equivale(&entera) && !l.descubre(&entera) && entera.descubre(&l));
        l.completar(&entera);
        assert_eq!(casilla(&l, "490,283").cantidad, Some(57));
        // Con otra cantidad ya no es la misma lectura.
        let (rgb, w) = dibujar("currency", &[("40,193", "12"), ("490,283", "56")]);
        assert!(!leer(&rgb, w, ALTO_REF, false).unwrap().equivale(&entera));
    }

    #[test]
    fn otra_pantalla_no_es_el_stash() {
        let w = 1000;
        let ruido: Vec<u8> = (0..w * ALTO_REF * 3).map(|i| (i * 7919 % 251) as u8).collect();
        assert!(leer(&ruido, w, ALTO_REF, true).is_none());
        assert!(leer(&vec![0; w * ALTO_REF * 3], w, ALTO_REF, true).is_none());
        assert!(leer(&[], 0, 0, true).is_none());
    }

    #[test]
    fn interpreta_las_cantidades_del_juego() {
        assert_eq!(interpretar(""), (Some(0), false));
        assert_eq!(interpretar("57"), (Some(57), false));
        assert_eq!(interpretar("21.6K"), (Some(21_600), true));
        assert_eq!(interpretar("19K"), (Some(19_000), true));
        for malo in ["05", "K", "1.2", "1K2", "1.25K", ".5K", "99999999999"] {
            assert_eq!(interpretar(malo), (None, false), "{malo}");
        }
    }

    #[test]
    fn sabe_que_huecos_tapa_un_tooltip() {
        let (rgb, w) = dibujar("currency", &[("40,193", "12"), ("121,193", "3")]);
        let l = leer(&rgb, w, ALTO_REF, false).unwrap();
        assert!(l.tapados(&rgb, w, 3, &[], None).is_empty());
        let con_tooltip = |x0: usize, y0: usize, x1: usize, y1: usize| {
            let mut t = rgb.clone();
            (y0..y1).for_each(|y| t[(y * w + x0) * 3..(y * w + x1) * 3].fill(8));
            l.tapados(&t, w, 3, &[], None)
        };
        assert_eq!(con_tooltip(30, 180, 126, 370), ["40,193", "40,283"]);
        // Solo la parte de abajo, donde va el precio.
        assert_eq!(con_tooltip(30, 250, 126, 284), ["40,193"]);
        // Nuestras etiquetas no tapan nada, ni las que se salen del hueco, y con ellas puestas se sigue notando un tooltip.
        for ancho in [40, 70, 86, 110] {
            let cajas: Vec<_> = l.casillas.iter().map(|c| (c.x + (c.lado - ancho) / 2, c.y + c.lado - 20, ancho, 18)).collect();
            let mut etiquetada = rgb.clone();
            for &(x, y, an, al) in &cajas {
                for y in y..y + al {
                    let i = (y as usize * w + x.max(0) as usize) * 3;
                    etiquetada[i..i + an as usize * 3].fill(230);
                }
            }
            assert!(l.tapados(&etiquetada, w, 3, &cajas, None).is_empty(), "{ancho}");
            assert!(l.tapados(&rgb, w, 3, &cajas, None).is_empty(), "{ancho}");
            (180..300).for_each(|y| etiquetada[(y * w + 30) * 3..(y * w + 126) * 3].fill(8));
            assert_eq!(l.tapados(&etiquetada, w, 3, &cajas, None), ["40,193"], "{ancho}");
        }
        // Leída con algo encima por abajo: al apartar el ratón se vuelve a tomar la muestra.
        let mut sucia = rgb.clone();
        (250..284).for_each(|y| sucia[(y * w + 30) * 3..(y * w + 126) * 3].fill(8));
        let limpia = l;
        let mut l = leer(&sucia, w, ALTO_REF, false).unwrap();
        assert_eq!(l.tapados(&rgb, w, 3, &[], None), ["40,193"]);
        l.renovar_marcos(&rgb, w, 3, &[]);
        assert!(l.tapados(&rgb, w, 3, &[], None).is_empty());
        assert!(l.fuera_de_los_huecos((60, 100)) && l.fuera_de_los_huecos((w as i32 + 50, 300)));
        assert!(!l.fuera_de_los_huecos((60, 200)) && !l.fuera_de_los_huecos((400, 500)));
        // Al releer con un tooltip o el ratón encima vale lo que ya se sabía de ese hueco.
        let vacio = leer(&dibujar("currency", &[]).0, w, ALTO_REF, false).unwrap();
        let mut releida = leer(&sucia, w, ALTO_REF, false).unwrap();
        releida.casillas[0].cantidad = None;
        releida.descartar_tapadas(&limpia, &[], None);
        assert!(releida.equivale(&limpia));
        releida.completar(&limpia);
        assert_eq!(casilla(&releida, "40,193").cantidad, Some(12));
        let mut gastado = vacio.clone();
        gastado.descartar_tapadas(&limpia, &[], Some((160, 200)));
        assert!(!gastado.equivale(&limpia) && !casilla(&gastado, "121,193").visible && casilla(&gastado, "40,193").visible);
    }

    #[test]
    fn la_comprobacion_rapida_nota_el_cambio_de_pestana() {
        let (rgb, w) = dibujar("currency", &[("40,193", "12"), ("490,283", "57")]);
        let l = leer(&rgb, w, ALTO_REF, false).unwrap();
        assert!(l.sigue_en_pantalla(&rgb, w, 3));
        // Con un tooltip sobre la parte de arriba sigue siendo la misma; con otra pestaña o el stash cerrado, no.
        let mut tapada = rgb.clone();
        tapada[180 * w * 3..500 * w * 3].fill(10);
        assert!(l.sigue_en_pantalla(&tapada, w, 3));
        for otra in datos().pestanas.iter().filter(|p| p.id != "currency") {
            assert!(!l.sigue_en_pantalla(&dibujar(&otra.id, &[]).0, w, 3), "{}", otra.id);
        }
        assert!(!l.sigue_en_pantalla(&vec![40; rgb.len()], w, 3));
        assert!(!l.sigue_en_pantalla(&[], w, 3));
        // Windows da los píxeles en BGRA.
        let bgra: Vec<u8> = rgb.chunks_exact(3).flat_map(|p| [p[2], p[1], p[0], 0]).collect();
        assert!(l.sigue_en_pantalla(&bgra, w, 4));
    }

    /// Contrasta el lector con capturas reales. `OMP_MUESTRAS_STASH` = carpeta con `nombre.png` y `nombre.json`:
    /// `{"pestana": "currency", "casillas": {"40,193": 107, "…": "~19000" | "unreadable" | null}}` (null = tapada).
    #[test]
    #[ignore = "necesita capturas reales"]
    fn lee_capturas_reales() {
        let carpeta = std::env::var("OMP_MUESTRAS_STASH").expect("OMP_MUESTRAS_STASH");
        let (mut huecos, mut sin_leer, mut fallos) = (0, 0, 0);
        for entrada in std::fs::read_dir(carpeta).unwrap() {
            let ruta = entrada.unwrap().path();
            if ruta.extension().is_none_or(|e| e != "png") {
                continue;
            }
            let esperado: serde_json::Value = serde_json::from_slice(&std::fs::read(ruta.with_extension("json")).unwrap()).unwrap();
            let mut lector = png::Decoder::new(std::io::BufReader::new(std::fs::File::open(&ruta).unwrap())).read_info().unwrap();
            let mut rgb = vec![0; lector.output_buffer_size().unwrap()];
            let info = lector.next_frame(&mut rgb).unwrap();
            let (w, h) = (info.width as usize, info.height as usize);
            let t = std::time::Instant::now();
            let estricta = leer(&rgb, w, h, false).map(|l| l.pestana);
            let ms_estricta = t.elapsed().as_millis();
            let t = std::time::Instant::now();
            let leida = leer(&rgb, w, h, true);
            println!("{} estricta={estricta:?} ({ms_estricta} ms) parcial={:?} ({} ms)", ruta.display(), leida.as_ref().map(|l| &l.pestana), t.elapsed().as_millis());
            let Some(leida) = leida.filter(|l| l.pestana == esperado["pestana"]) else {
                fallos += 1;
                println!("  PESTAÑA MAL");
                continue;
            };
            for c in &leida.casillas {
                huecos += 1;
                let salida = match (c.visible, c.cantidad) {
                    (false, _) => serde_json::Value::Null,
                    (_, None) => "unreadable".into(),
                    (_, Some(n)) if c.aproximada => format!("~{n}").into(),
                    (_, Some(n)) => n.into(),
                };
                if salida != esperado["casillas"][&c.id] {
                    // Dejar un hueco sin leer sale como «?»; dar otra cantidad es un error.
                    if c.cantidad.is_none() { sin_leer += 1 } else { fallos += 1 }
                    println!("  {} {:?}: leído {salida}, esperado {}", c.id, c.objeto, esperado["casillas"][&c.id]);
                }
            }
        }
        println!("{huecos} huecos, {sin_leer} de más sin leer, {fallos} mal");
        assert_eq!(fallos, 0);
    }
}
