//! Inventario del personaje (cuadrícula 12×5) a partir de una captura: si está abierto, qué objetos hay y cuántos.
//!
//! La posición de la cuadrícula, la forma de saber que está abierta (por las líneas que separan las casillas), la comparación
//! de iconos sobre el fondo de la casilla y la lectura del nivel en números romanos están adaptadas de TrueDiv (NatanB4,
//! GPL-3.0-or-later): https://github.com/NatanB4/truediv. Las cantidades se leen como en el stash (`stash.rs`).

use std::collections::HashMap;

use serde::Serialize;

use crate::ritual::{self, decodificar_base64, Cuadricula, EntradaIndice, RES_CELDA};
use crate::stash;

pub const COLUMNAS: usize = ritual::COLUMNAS;
pub const FILAS: usize = 5;

// Cuadrícula a 1920×1080. El juego la escala con el alto de la ventana y la pega al borde derecho.
const ALTO_REF: f32 = 1080.0;
const ANCHO: f32 = 630.0;
const ALTO: f32 = 262.0;
const ARRIBA: f32 = 591.0;
const HUECO_DERECHA: f32 = 18.0;

/// Una línea de separación destaca al menos esto (0-255) sobre los píxeles de sus dos lados…
const CONTRASTE_LINEA: i16 = 12;
/// …en esta parte de su largo.
const COBERTURA_LINEA: f32 = 0.40;
/// Líneas que hay que ver (de 11 verticales y 4 horizontales) para dar el inventario por abierto.
const MIN_VERTICALES: usize = 8;
const MIN_HORIZONTALES: usize = 2;

/// Parecido mínimo con un icono. En capturas reales los aciertos pasan de 0,9; entre todas las bases de equipo del juego y
/// los únicos de su tamaño, solo llegan a 0,8 las que comparten dibujo (`DIBUJO_DE_BASE`).
const PARECIDO_MIN: f32 = 0.82;
/// Únicos con el mismo dibujo que su base: puede ser uno raro sin valor.
const DIBUJO_DE_BASE: [&str; 3] = ["Loreweave", "The Dancing Dervish", "Rise of the Phoenix"];
/// Iconos que se comparan con detalle tras una primera pasada rápida.
const FINALISTAS: usize = 12;
/// Desplazamientos que se prueban, en píxeles a 1080p, y tamaños a los que el juego dibuja el icono.
const DESPLAZAMIENTOS: [f32; 4] = [-2.0, -1.0, 0.0, 1.0];
const TAMANOS: [f32; 2] = [1.0, 0.96];
/// Fondo de una casilla ocupada, y el de un objeto que el personaje no puede usar.
const FONDO: [f32; 3] = [1.0, 1.0, 29.0];
const FONDO_NO_USABLE: [f32; 3] = [46.0, 0.0, 0.0];
/// Iconos casi iguales (runas, esencias, Omens): por debajo de esta diferencia se miran solo los píxeles que los separan…
const VENTAJA_CLARA: f32 = 0.10;
/// …que son los que cambian al menos esto (0-255)…
const CAMBIO_PIXEL: f32 = 40.0;
/// …y si aun así quedan a menos de esto, no se sabe cuál es.
const VENTAJA_DETALLE: f32 = 0.08;
/// Con precios que se diferencian menos que esto da igual cuál sea.
const PRECIO_DISTINTO: f64 = 2.5;

/// Lado de la firma de cada casilla.
const LADO_FIRMA: usize = 4;
/// Cambio medio de una casilla (0-255) a partir del cual su contenido es otro.
const CAMBIO_CASILLA: u32 = 4;

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct ObjetoInventario {
    pub nombre: String,
    pub tipo: String,
    /// Precio de una unidad en la divisa primaria de poe.ninja.
    pub valor: f64,
    /// None si hay un número y no se entiende.
    pub cantidad: Option<u32>,
    /// La imagen no permite saber cuál es entre varios con precios muy distintos.
    pub dudoso: bool,
    pub col: usize,
    pub fila: usize,
}

#[derive(Serialize, Clone, Debug, PartialEq, Default)]
pub struct LecturaInventario {
    pub objetos: Vec<ObjetoInventario>,
    /// Casillas ocupadas por algo sin precio o que no se reconoce: equipo raro, waystones…
    pub sin_identificar: usize,
}

/// Recorte de la cuadrícula tomado de la pantalla.
#[derive(Clone)]
pub struct Foto {
    pub rgb: Vec<u8>,
    pub ancho: usize,
    pub alto: usize,
    /// Alto de la ventana del juego, que fija el tamaño del texto.
    pub alto_ventana: usize,
}

/// Zona de la cuadrícula en píxeles de la ventana del juego: (x, y, ancho, alto).
pub fn zona(ancho: i32, alto: i32) -> Option<(i32, i32, i32, i32)> {
    let e = alto as f32 / ALTO_REF;
    let px = |v: f32| (v * e).round() as i32;
    let (w, h) = (px(ANCHO), px(ALTO));
    let x = ancho - px(HUECO_DERECHA) - w;
    (alto >= 600 && x >= 0).then_some((x, px(ARRIBA), w, h))
}

/// Recorta la zona de la cuadrícula de una captura de toda la ventana.
pub fn recortar(rgb: &[u8], ancho: usize, alto: usize) -> Option<Foto> {
    let (x, y, w, h) = zona(ancho as i32, alto as i32)?;
    let (x, y, w, h) = (x as usize, y as usize, w as usize, h as usize);
    if rgb.len() < ancho * alto * 3 || y + h > alto {
        return None;
    }
    let mut salida = Vec::with_capacity(w * h * 3);
    for fila in y..y + h {
        let i = (fila * ancho + x) * 3;
        salida.extend_from_slice(&rgb[i..i + w * 3]);
    }
    Some(Foto { rgb: salida, ancho: w, alto: h, alto_ventana: alto })
}

impl Foto {
    /// ¿Se ve la cuadrícula del inventario?
    pub fn abierto(&self) -> bool {
        abierto(&self.rgb, self.ancho, self.alto)
    }

    pub fn firma(&self) -> Vec<u8> {
        firma(&self.rgb, self.ancho, self.alto)
    }

    /// ¿Hay un objeto en ese punto del recorte? Si el ratón está encima de uno, su descripción tapa otras casillas.
    pub fn hay_objeto_en(&self, x: i32, y: i32) -> bool {
        hay_objeto_en(&self.rgb, self.ancho, self.alto, x, y)
    }
}

/// ¿Se ven las líneas de la cuadrícula en el recorte?
fn abierto(rgb: &[u8], ancho: usize, alto: usize) -> bool {
    if ancho < COLUMNAS * 8 || alto < FILAS * 8 || rgb.len() < ancho * alto * 3 {
        return false;
    }
    let gris: Vec<i16> =
        rgb.chunks_exact(3).map(|p| ((p[0] as u32 * 299 + p[1] as u32 * 587 + p[2] as u32 * 114) / 1000) as i16).collect();
    let e = ancho as f32 / ANCHO;
    let lineas = |total: usize, largo: usize, partes: usize, valor: &dyn Fn(usize, usize) -> i16| {
        let (busca, lado) = ((4.0 * e).round() as usize, ((3.0 * e).round() as usize).max(1));
        (1..partes)
            .filter(|i| {
                let borde = (*i as f32 * total as f32 / partes as f32).round() as usize;
                (borde.saturating_sub(busca).max(lado)..=(borde + busca).min(total - lado - 1)).any(|p| {
                    let n = (0..largo)
                        .filter(|&q| valor(p, q) - valor(p - lado, q).max(valor(p + lado, q)) >= CONTRASTE_LINEA)
                        .count();
                    n as f32 >= COBERTURA_LINEA * largo as f32
                })
            })
            .count()
    };
    lineas(ancho, alto, COLUMNAS, &|p, q| gris[q * ancho + p]) >= MIN_VERTICALES
        && lineas(alto, ancho, FILAS, &|p, q| gris[p * ancho + q]) >= MIN_HORIZONTALES
}

/// Miniatura en gris de la cuadrícula (4×4 por casilla) para saber sin leerla si algo ha cambiado.
fn firma(rgb: &[u8], ancho: usize, alto: usize) -> Vec<u8> {
    let (fw, fh) = (COLUMNAS * LADO_FIRMA, FILAS * LADO_FIRMA);
    let mut suma = vec![(0u32, 0u32); fw * fh];
    for y in 0..alto {
        for x in 0..ancho {
            let i = (y * ancho + x) * 3;
            let s = &mut suma[(y * fh / alto) * fw + x * fw / ancho];
            s.0 += (rgb[i] as u32 + rgb[i + 1] as u32 + rgb[i + 2] as u32) / 3;
            s.1 += 1;
        }
    }
    suma.into_iter().map(|(s, n)| (s / n.max(1)) as u8).collect()
}

/// true si el contenido de alguna casilla es distinto en las dos firmas.
pub fn ha_cambiado(a: &[u8], b: &[u8]) -> bool {
    let fw = COLUMNAS * LADO_FIRMA;
    if a.len() != b.len() || a.len() != fw * FILAS * LADO_FIRMA {
        return true;
    }
    let mut casillas = [0u32; COLUMNAS * FILAS];
    for (i, (x, y)) in a.iter().zip(b).enumerate() {
        casillas[(i / fw / LADO_FIRMA) * COLUMNAS + (i % fw) / LADO_FIRMA] += x.abs_diff(*y) as u32;
    }
    casillas.iter().any(|&d| d > CAMBIO_CASILLA * (LADO_FIRMA * LADO_FIRMA) as u32)
}

fn cuadricula(ancho: usize) -> Cuadricula {
    Cuadricula { x0: 0.0, y0: 0.0, celda: ancho as f32 / COLUMNAS as f32, filas: ritual::FILAS }
}

fn ocupadas(rgb: &[u8], ancho: usize, alto: usize) -> Vec<bool> {
    let mut o = ritual::celdas_ocupadas(rgb, ancho, alto, cuadricula(ancho));
    // El motor de Ritual trabaja con 10 filas: las de abajo quedan fuera del recorte.
    o[COLUMNAS * FILAS..].fill(false);
    o
}

fn hay_objeto_en(rgb: &[u8], ancho: usize, alto: usize, x: i32, y: i32) -> bool {
    if x < 0 || y < 0 || x as usize >= ancho || y as usize >= alto {
        return false;
    }
    ocupadas(rgb, ancho, alto)[(y as usize * FILAS / alto) * COLUMNAS + x as usize * COLUMNAS / ancho]
}

struct Objeto {
    nombre: String,
    tipo: String,
    valor: f64,
}

struct Plantilla {
    icono: usize,
    /// Colores sobre el fondo de la casilla, sin restar la media.
    color: Vec<f32>,
    /// Los de la máscara, con media 0 y norma 1.
    norma: Vec<f32>,
}

struct Tamano {
    cw: usize,
    ch: usize,
    /// Posiciones (de canal) que se comparan: sin bordes ni las esquinas con la cantidad y el nivel.
    mascara: Vec<usize>,
    /// A tamaño real y con el fondo normal: para la primera pasada.
    base: Vec<Plantilla>,
    /// Las demás, por icono.
    variantes: HashMap<usize, Vec<Plantilla>>,
}

/// Iconos de los objetos con precio, listos para compararlos con las casillas.
#[derive(Default)]
pub struct Reconocedor {
    objetos: Vec<Objeto>,
    /// Objetos que comparten cada icono.
    iconos: Vec<Vec<usize>>,
    tamanos: Vec<Tamano>,
}

struct Reconocido {
    col: usize,
    fila: usize,
    cw: usize,
    ch: usize,
    parecido: f32,
    /// Objetos posibles; el primero es el más probable.
    posibles: Vec<usize>,
}

impl Reconocedor {
    pub fn listo(&self) -> bool {
        !self.objetos.is_empty()
    }

    pub fn nuevo(entradas: Vec<EntradaIndice>) -> Self {
        let mut r = Self::default();
        let mut por_icono: HashMap<(String, usize, usize), usize> = HashMap::new();
        for e in entradas {
            if e.cw == 0 || e.ch == 0 || e.cw > COLUMNAS || e.ch > FILAS {
                continue;
            }
            let (w, h) = (e.cw * RES_CELDA, e.ch * RES_CELDA);
            let Some(rgba) = decodificar_base64(&e.rgba_b64).filter(|d| d.len() == w * h * 4) else { continue };
            let objeto = r.objetos.len();
            r.objetos.push(Objeto { nombre: e.nombre, tipo: e.tipo, valor: e.valor });
            let icono = *por_icono.entry((e.icono, e.cw, e.ch)).or_insert_with(|| {
                let icono = r.iconos.len();
                r.iconos.push(Vec::new());
                let i = r.tamanos.iter().position(|t| (t.cw, t.ch) == (e.cw, e.ch)).unwrap_or_else(|| {
                    r.tamanos.push(Tamano { cw: e.cw, ch: e.ch, mascara: mascara(e.cw, e.ch), base: Vec::new(), variantes: HashMap::new() });
                    r.tamanos.len() - 1
                });
                let t = &mut r.tamanos[i];
                for (n, (escala, fondo)) in TAMANOS.iter().flat_map(|e| [(*e, FONDO), (*e, FONDO_NO_USABLE)]).enumerate() {
                    // Solo el equipo tiene requisitos.
                    if fondo == FONDO_NO_USABLE && t.cw * t.ch == 1 {
                        continue;
                    }
                    let color = sobre_fondo(&rgba, w, h, escala, fondo);
                    let p = Plantilla { icono, norma: normalizar(&color, &t.mascara), color };
                    if n == 0 { t.base.push(p) } else { t.variantes.entry(icono).or_default().push(p) }
                }
                icono
            });
            r.iconos[icono].push(objeto);
        }
        r
    }

    /// Mejor objeto de tamaño `t` con la esquina en (x, y) del recorte.
    fn mejor(&self, t: &Tamano, img: &Recorte, x: f32, y: f32, celda: f32) -> Option<(f32, Vec<usize>)> {
        let e = celda * COLUMNAS as f32 / ANCHO;
        let (w, h) = (celda * t.cw as f32, celda * t.ch as f32);
        let mirar = |dx: f32, dy: f32| img.reducir(x + dx * e, y + dy * e, w, h, t.cw * RES_CELDA, t.ch * RES_CELDA);
        let centro = normalizar(&mirar(-0.5, -0.5), &t.mascara);
        let mut orden: Vec<(f32, &Plantilla)> = t.base.iter().map(|p| (producto(&centro, &p.norma), p)).collect();
        orden.sort_by(|a, b| b.0.total_cmp(&a.0));
        orden.truncate(FINALISTAS);
        if orden.first()?.0 < PARECIDO_MIN - 0.25 {
            return None;
        }

        // (parecido, plantilla, desplazamiento) de cada finalista.
        let vistas: Vec<Vec<f32>> = DESPLAZAMIENTOS.iter().flat_map(|&dy| DESPLAZAMIENTOS.map(|dx| mirar(dx, dy))).collect();
        let normas: Vec<Vec<f32>> = vistas.iter().map(|v| normalizar(v, &t.mascara)).collect();
        let mut finales: Vec<(f32, &Plantilla, usize)> = orden
            .iter()
            .filter_map(|(_, base)| {
                std::iter::once(*base)
                    .chain(t.variantes.get(&base.icono).into_iter().flatten())
                    .flat_map(|p| normas.iter().enumerate().map(move |(i, n)| (producto(n, &p.norma), p, i)))
                    .max_by(|a, b| a.0.total_cmp(&b.0))
            })
            .collect();
        finales.sort_by(|a, b| b.0.total_cmp(&a.0));
        let (parecido, _, vista) = *finales.first()?;
        if parecido < PARECIDO_MIN {
            return None;
        }
        finales.retain(|f| parecido - f.0 < VENTAJA_CLARA);
        let iconos = if finales.len() > 1 { separar(&vistas[vista], &finales, &t.mascara) } else { vec![finales[0].1.icono] };
        Some((parecido, iconos.into_iter().flat_map(|i| self.iconos[i].iter().copied()).collect()))
    }

    fn reconocer(&self, img: &Recorte, ocupadas: &[bool], celda: f32) -> Vec<Reconocido> {
        let mut tareas = Vec::new();
        for fila in 0..FILAS {
            for col in 0..COLUMNAS {
                for t in &self.tamanos {
                    let cabe = col + t.cw <= COLUMNAS
                        && fila + t.ch <= FILAS
                        && (fila..fila + t.ch).all(|f| (col..col + t.cw).all(|c| ocupadas[f * COLUMNAS + c]));
                    if cabe {
                        tareas.push((col, fila, t));
                    }
                }
            }
        }
        let hilos = std::thread::available_parallelism().map_or(2, |n| n.get().min(4));
        let lote = tareas.len().div_ceil(hilos).max(1);
        let mut vistos: Vec<Reconocido> = std::thread::scope(|s| {
            let trabajos: Vec<_> = tareas
                .chunks(lote)
                .map(|tareas| {
                    s.spawn(move || {
                        let leer = |&(col, fila, t): &(usize, usize, &Tamano)| {
                            let (parecido, posibles) = self.mejor(t, img, col as f32 * celda, fila as f32 * celda, celda)?;
                            Some(Reconocido { col, fila, cw: t.cw, ch: t.ch, parecido, posibles })
                        };
                        tareas.iter().filter_map(leer).collect::<Vec<_>>()
                    })
                })
                .collect();
            trabajos.into_iter().flat_map(|t| t.join().unwrap_or_default()).collect()
        });
        vistos.sort_by(|a, b| b.parecido.total_cmp(&a.parecido));
        let mut usadas = [false; COLUMNAS * FILAS];
        vistos.retain(|v| {
            let casillas = || (v.fila..v.fila + v.ch).flat_map(|f| (v.col..v.col + v.cw).map(move |c| f * COLUMNAS + c));
            let libre = casillas().all(|c| !usadas[c]);
            if libre {
                casillas().for_each(|c| usadas[c] = true);
            }
            libre
        });
        vistos.sort_by_key(|v| (v.fila, v.col));
        vistos
    }

    /// Lee el recorte de la cuadrícula. None si aún no hay iconos.
    pub fn leer(&self, foto: &Foto) -> Option<LecturaInventario> {
        let Foto { ref rgb, ancho, alto, alto_ventana } = *foto;
        if !self.listo() || rgb.len() < ancho * alto * 3 {
            return None;
        }
        let q = cuadricula(ancho);
        let ocupadas = ocupadas(rgb, ancho, alto);
        let vistos = self.reconocer(&Recorte { rgb, ancho, alto }, &ocupadas, q.celda);
        let esquinas: Vec<(f32, f32)> = vistos.iter().map(|v| (v.col as f32 * q.celda, v.fila as f32 * q.celda)).collect();
        let pilas = stash::leer_pilas(rgb, ancho, alto, alto_ventana, &esquinas);
        let reconocidas: usize = vistos.iter().map(|v| v.cw * v.ch).sum();
        let objetos = vistos
            .iter()
            .zip(pilas)
            .map(|(v, pila)| {
                let una = v.cw * v.ch == 1;
                let nivel = if una { nivel(rgb, ancho, alto, q, v.col, v.fila) } else { 1 };
                let (objeto, dudoso) = self.elegir(&v.posibles, nivel);
                ObjetoInventario {
                    nombre: objeto.nombre.clone(),
                    tipo: objeto.tipo.clone(),
                    valor: objeto.valor,
                    // Sin número es una unidad.
                    cantidad: if una { pila.map(|n| n.max(1)) } else { Some(1) },
                    dudoso,
                    col: v.col,
                    fila: v.fila,
                }
            })
            .collect();
        let total = ocupadas.iter().filter(|&&o| o).count();
        Some(LecturaInventario { objetos, sin_identificar: total.saturating_sub(reconocidas) })
    }

    /// Objetos que puede haber en una casilla suelta (RGB de `lado`×`lado`): uno si la imagen no deja dudas, varios si
    /// comparten dibujo y ninguno si no se reconoce.
    pub fn identificar(&self, rgb: &[u8], lado: usize) -> Vec<String> {
        let Some(t) = self.tamanos.iter().find(|t| t.cw * t.ch == 1).filter(|_| rgb.len() == lado * lado * 3) else {
            return Vec::new();
        };
        let img = Recorte { rgb, ancho: lado, alto: lado };
        let Some(posibles) = self.mejor(t, &img, 0.0, 0.0, lado as f32).map(|m| m.1).or_else(|| self.sin_lo_escrito(t, &img)) else {
            return Vec::new();
        };
        let nivel = nivel(rgb, lado, lado, Cuadricula { x0: 0.0, y0: 0.0, celda: lado as f32, filas: 1 }, 0, 0);
        let nombres: Vec<&str> = posibles.iter().map(|&i| self.objetos[i].nombre.as_str()).collect();
        let del_nivel: Vec<&str> = nombres.iter().copied().filter(|n| nivel_de(n) == nivel).collect();
        let mut quedan: Vec<String> = if del_nivel.is_empty() { nombres } else { del_nivel }.into_iter().map(str::to_string).collect();
        quedan.sort();
        quedan.dedup();
        quedan
    }

    /// Un nivel largo («XVI») tapa más dibujo que «II» o «III», y nuestra etiqueta de precio, toda la parte de abajo: se
    /// compara sin esa parte y se exige más ventaja.
    fn sin_lo_escrito(&self, t: &Tamano, img: &Recorte) -> Option<Vec<usize>> {
        let sin_nivel = |i: usize| i % RES_CELDA < 10 || i / RES_CELDA < 14;
        let sin_etiqueta = |i: usize| i / RES_CELDA < 14;
        self.comparar_parte(t, img, sin_nivel).or_else(|| self.comparar_parte(t, img, sin_etiqueta))
    }

    fn comparar_parte(&self, t: &Tamano, img: &Recorte, vale: impl Fn(usize) -> bool) -> Option<Vec<usize>> {
        let resto: Vec<usize> = t.mascara.iter().copied().filter(|i| vale(i / 3)).collect();
        let vistas: Vec<Vec<f32>> = DESPLAZAMIENTOS
            .iter()
            .flat_map(|&dy| DESPLAZAMIENTOS.map(|dx| (dx, dy)))
            .map(|(dx, dy)| normalizar(&img.reducir(dx, dy, img.ancho as f32, img.alto as f32, RES_CELDA, RES_CELDA), &resto))
            .collect();
        let mut orden: Vec<(f32, usize)> = t
            .base
            .iter()
            .map(|p| {
                let norma = normalizar(&p.color, &resto);
                (vistas.iter().map(|v| producto(v, &norma)).fold(-1.0, f32::max), p.icono)
            })
            .collect();
        orden.sort_by(|a, b| b.0.total_cmp(&a.0));
        let segundo = orden.get(1).map_or(-1.0, |o| o.0);
        let (parecido, icono) = *orden.first()?;
        (parecido >= PARECIDO_MIN && parecido - segundo >= VENTAJA_CLARA).then(|| self.iconos[icono].clone())
    }

    /// Greater y Perfect comparten el dibujo con la versión normal y se distinguen por el número romano de la esquina.
    fn elegir(&self, posibles: &[usize], nivel: u8) -> (&Objeto, bool) {
        let todos: Vec<&Objeto> = posibles.iter().map(|&i| &self.objetos[i]).collect();
        let del_nivel: Vec<&Objeto> = todos.iter().copied().filter(|o| nivel_de(&o.nombre) == nivel).collect();
        let quedan = if del_nivel.is_empty() { todos } else { del_nivel };
        let (min, max) = quedan.iter().fold((f64::INFINITY, 0.0f64), |(a, b), o| (a.min(o.valor), b.max(o.valor)));
        (quedan[0], max > min * PRECIO_DISTINTO || DIBUJO_DE_BASE.contains(&quedan[0].nombre.as_str()))
    }
}

/// De varios iconos casi iguales, los que siguen siendo posibles al comparar solo los píxeles en los que se diferencian.
fn separar(vista: &[f32], finales: &[(f32, &Plantilla, usize)], mascara: &[usize]) -> Vec<usize> {
    let distintos: Vec<usize> = mascara
        .iter()
        .copied()
        .filter(|&i| {
            let (min, max) = finales.iter().fold((255.0f32, 0.0f32), |(a, b), f| (a.min(f.1.color[i]), b.max(f.1.color[i])));
            max - min >= CAMBIO_PIXEL
        })
        .collect();
    if distintos.len() < 24 {
        return finales.iter().map(|f| f.1.icono).collect();
    }
    let v = normalizar(vista, &distintos);
    let mut orden: Vec<(f32, usize)> =
        finales.iter().map(|f| (producto(&v, &normalizar(&f.1.color, &distintos)), f.1.icono)).collect();
    orden.sort_by(|a, b| b.0.total_cmp(&a.0));
    let primero = orden[0].0;
    orden.into_iter().filter(|o| primero - o.0 < VENTAJA_DETALLE).map(|o| o.1).collect()
}

fn mascara(cw: usize, ch: usize) -> Vec<usize> {
    let (w, h) = (cw * RES_CELDA, ch * RES_CELDA);
    let fuera = |x: usize, y: usize| {
        let borde = x < 2 || y < 2 || x >= w - 2 || y >= h - 2;
        borde || (cw * ch == 1 && ((x < 14 && y < 9) || (x >= 14 && y >= 15)))
    };
    (0..w * h).filter(|i| !fuera(i % w, i / w)).flat_map(|i| [i * 3, i * 3 + 1, i * 3 + 2]).collect()
}

/// Icono RGBA pintado sobre el fondo de la casilla, reducido `escala` veces y centrado.
fn sobre_fondo(rgba: &[u8], w: usize, h: usize, escala: f32, fondo: [f32; 3]) -> Vec<f32> {
    let mut salida = Vec::with_capacity(w * h * 3);
    let origen = |d: usize, n: usize| (d as f32 + 0.5 - n as f32 / 2.0) / escala + n as f32 / 2.0 - 0.5;
    for y in 0..h {
        for x in 0..w {
            let (fx, fy) = (origen(x, w), origen(y, h));
            // Bilineal con el color ya multiplicado por la opacidad.
            let mut p = [0.0f32; 4];
            for (iy, py) in [(fy.floor(), 1.0 - fy.fract()), (fy.floor() + 1.0, fy.fract())] {
                for (ix, px) in [(fx.floor(), 1.0 - fx.fract()), (fx.floor() + 1.0, fx.fract())] {
                    let peso = px * py;
                    if peso <= 0.0 || ix < 0.0 || iy < 0.0 || ix as usize >= w || iy as usize >= h {
                        continue;
                    }
                    let i = (iy as usize * w + ix as usize) * 4;
                    let a = rgba[i + 3] as f32 / 255.0 * peso;
                    (0..3).for_each(|c| p[c] += rgba[i + c] as f32 * a);
                    p[3] += a;
                }
            }
            salida.extend((0..3).map(|c| p[c] + fondo[c] * (1.0 - p[3])));
        }
    }
    salida
}

/// Valores de `indices` con media 0 y norma 1.
fn normalizar(v: &[f32], indices: &[usize]) -> Vec<f32> {
    let media = indices.iter().map(|&i| v[i]).sum::<f32>() / indices.len().max(1) as f32;
    let mut n: Vec<f32> = indices.iter().map(|&i| v[i] - media).collect();
    let norma = n.iter().map(|x| x * x).sum::<f32>().sqrt().max(1e-3);
    n.iter_mut().for_each(|x| *x /= norma);
    n
}

fn producto(a: &[f32], b: &[f32]) -> f32 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

struct Recorte<'a> {
    rgb: &'a [u8],
    ancho: usize,
    alto: usize,
}

impl Recorte<'_> {
    /// Media de la zona (x, y, w, h), con decimales, en una cuadrícula de `nw`×`nh`.
    fn reducir(&self, x: f32, y: f32, w: f32, h: f32, nw: usize, nh: usize) -> Vec<f32> {
        let tramos = |inicio: f32, largo: f32, n: usize, max: usize| -> Vec<Vec<(usize, f32)>> {
            (0..n)
                .map(|i| {
                    let (a, b) = (inicio + largo * i as f32 / n as f32, inicio + largo * (i + 1) as f32 / n as f32);
                    (a.floor() as i32..b.ceil() as i32)
                        .map(|p| (p.clamp(0, max as i32 - 1) as usize, (b.min(p as f32 + 1.0) - a.max(p as f32)) / (b - a)))
                        .collect()
                })
                .collect()
        };
        let (xs, ys) = (tramos(x, w, nw, self.ancho), tramos(y, h, nh, self.alto));
        let mut salida = Vec::with_capacity(nw * nh * 3);
        for fila in &ys {
            for col in &xs {
                let mut p = [0.0f32; 3];
                for &(py, wy) in fila {
                    for &(px, wx) in col {
                        let i = (py * self.ancho + px) * 3;
                        (0..3).for_each(|c| p[c] += self.rgb[i + c] as f32 * wx * wy);
                    }
                }
                salida.extend(p);
            }
        }
        salida
    }
}

fn nivel_de(nombre: &str) -> u8 {
    if nombre.starts_with("Greater ") {
        2
    } else if nombre.starts_with("Perfect ") {
        3
    } else {
        1
    }
}

/// Número romano (II o III) de la esquina inferior derecha de una casilla; 1 si no hay.
fn nivel(rgb: &[u8], ancho: usize, alto: usize, q: Cuadricula, col: usize, fila: usize) -> u8 {
    let px = |n: usize, f: f32, max: usize| (((n as f32 + f) * q.celda).round() as usize).min(max);
    let (x0, x1) = (px(col, 0.60, ancho), px(col, 0.94, ancho));
    let (y0, y1) = (px(fila, 0.65, alto), px(fila, 0.92, alto));
    let minimo = ((q.celda * 0.15).round() as usize).max(3);
    let mut trazos = 0;
    let mut dentro = false;
    for x in x0..x1 {
        let blancos = (y0..y1)
            .filter(|y| {
                let i = (y * ancho + x) * 3;
                let (min, max) = (rgb[i].min(rgb[i + 1]).min(rgb[i + 2]), rgb[i].max(rgb[i + 1]).max(rgb[i + 2]));
                min >= 150 && max - min <= 45
            })
            .count();
        let trazo = blancos >= minimo;
        trazos += u8::from(trazo && !dentro);
        dentro = trazo;
    }
    if trazos == 2 || trazos == 3 { trazos } else { 1 }
}

#[cfg(test)]
mod tests {
    use super::*;

    const LADO: usize = RES_CELDA;

    /// Icono de prueba: un disco opaco con un dibujo que depende de `semilla`.
    fn icono(semilla: u32) -> Vec<u8> {
        let mut rgba = vec![0u8; LADO * LADO * 4];
        for y in 0..LADO {
            for x in 0..LADO {
                let (dx, dy) = (x as i32 - 12, y as i32 - 12);
                if dx * dx + dy * dy <= 100 {
                    let bloque = (x as u32 / 4 + 6 * (y as u32 / 4) + 1).wrapping_mul(semilla.wrapping_mul(2654435761) | 1);
                    let i = (y * LADO + x) * 4;
                    rgba[i..i + 4].copy_from_slice(&[(bloque >> 24) as u8, (bloque >> 16) as u8, (bloque >> 8) as u8, 255]);
                }
            }
        }
        rgba
    }

    fn base64(datos: &[u8]) -> String {
        const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        datos
            .chunks(3)
            .flat_map(|c| {
                let n = c.iter().fold(0u32, |n, &b| n << 8 | b as u32) << (8 * (3 - c.len()));
                (0..4).map(move |i| if i <= c.len() { T[(n >> (18 - 6 * i) & 63) as usize] as char } else { '=' })
            })
            .collect()
    }

    fn entrada(nombre: &str, valor: f64, dibujo: u32) -> EntradaIndice {
        EntradaIndice {
            nombre: nombre.into(),
            tipo: "Currency".into(),
            valor,
            icono: format!("icono{dibujo}"),
            cw: 1,
            ch: 1,
            rgba_b64: base64(&icono(dibujo)),
        }
    }

    /// Pantalla 1920×1080 con el inventario abierto y los iconos `(col, fila, dibujo)`.
    fn pantalla(objetos: &[(usize, usize, u32)]) -> Vec<u8> {
        let (w, h) = (1920usize, 1080usize);
        let mut rgb = vec![6u8; w * h * 3];
        let mut punto = |x: usize, y: usize, c: [u8; 3]| rgb[(y * w + x) * 3..][..3].copy_from_slice(&c);
        let (x0, y0, lado) = (1272.0f32, 591.0f32, 52.5f32);
        for &(col, fila, dibujo) in objetos {
            let ic = icono(dibujo);
            for y in 0..52 {
                for x in 0..52 {
                    let i = ((y * LADO / 52) * LADO + x * LADO / 52) * 4;
                    let c = if ic[i + 3] > 0 { [ic[i], ic[i + 1], ic[i + 2]] } else { [1, 1, 29] };
                    punto((x0 + col as f32 * lado) as usize + x, (y0 + fila as f32 * lado) as usize + y, c);
                }
            }
        }
        for c in 0..=COLUMNAS {
            (0..262).for_each(|y| punto((x0 + c as f32 * lado) as usize, 591 + y, [60, 50, 40]));
        }
        for f in 0..=FILAS {
            (0..630).for_each(|x| punto(1272 + x, (y0 + f as f32 * 52.4) as usize, [60, 50, 40]));
        }
        rgb
    }

    #[test]
    fn lee_los_objetos_del_inventario() {
        let r = Reconocedor::nuevo(vec![entrada("Divine Orb", 1.0, 1), entrada("Chaos Orb", 0.1, 2), entrada("Vaal Orb", 0.01, 3)]);
        // El dibujo 9 no está en el índice.
        let foto = recortar(&pantalla(&[(0, 0, 1), (5, 2, 2), (11, 4, 1), (7, 3, 9)]), 1920, 1080).unwrap();
        assert!(foto.abierto());
        let l = r.leer(&foto).unwrap();
        let vistos: Vec<_> = l.objetos.iter().map(|o| (o.col, o.fila, o.nombre.as_str(), o.cantidad, o.dudoso)).collect();
        assert_eq!(
            vistos,
            vec![(0, 0, "Divine Orb", Some(1), false), (5, 2, "Chaos Orb", Some(1), false), (11, 4, "Divine Orb", Some(1), false)]
        );
        assert_eq!(l.sin_identificar, 1);
    }

    #[test]
    fn identifica_una_casilla_suelta() {
        let r = Reconocedor::nuevo(vec![entrada("Divine Orb", 1.0, 1), entrada("Flux (Level 16)", 0.1, 2), entrada("Flux (Level 17)", 0.1, 2)]);
        let casilla = |dibujo: u32| {
            let ic = icono(dibujo);
            let punto = |i: usize| if ic[i + 3] > 0 { [ic[i], ic[i + 1], ic[i + 2]] } else { [1, 1, 29] };
            (0..48 * 48).flat_map(|k| punto(((k / 48 / 2) * LADO + k % 48 / 2) * 4)).collect::<Vec<u8>>()
        };
        assert_eq!(r.identificar(&casilla(1), 48), ["Divine Orb"]);
        assert_eq!(r.identificar(&casilla(2), 48), ["Flux (Level 16)", "Flux (Level 17)"]);
        assert!(r.identificar(&casilla(9), 48).is_empty());
        assert!(r.identificar(&[0; 12], 48).is_empty());
    }

    #[test]
    fn mismo_dibujo_y_precio_muy_distinto_queda_en_duda() {
        let foto = recortar(&pantalla(&[(3, 1, 1)]), 1920, 1080).unwrap();
        let dudoso = |a, b| Reconocedor::nuevo(vec![entrada("A", a, 1), entrada("B", b, 1)]).leer(&foto).unwrap().objetos[0].dudoso;
        assert!(dudoso(1.0, 10.0));
        assert!(!dudoso(1.0, 2.0));
    }

    #[test]
    fn sin_cuadricula_no_hay_inventario() {
        assert!(!recortar(&vec![6u8; 1920 * 1080 * 3], 1920, 1080).unwrap().abierto());
        assert!(recortar(&[], 1920, 1080).is_none());
    }

    #[test]
    fn nota_un_cambio_de_una_sola_casilla() {
        let firma = |o: &[(usize, usize, u32)]| recortar(&pantalla(o), 1920, 1080).unwrap().firma();
        assert!(!ha_cambiado(&firma(&[(0, 0, 1)]), &firma(&[(0, 0, 1)])));
        assert!(ha_cambiado(&firma(&[(0, 0, 1)]), &firma(&[(0, 0, 1), (4, 4, 2)])));
    }

    #[test]
    fn sabe_si_el_raton_esta_sobre_un_objeto() {
        let foto = recortar(&pantalla(&[(2, 1, 1)]), 1920, 1080).unwrap();
        assert!(foto.hay_objeto_en(2 * 52 + 26, 52 + 26));
        assert!(!foto.hay_objeto_en(20, 20));
        assert!(!foto.hay_objeto_en(-5, 20));
    }

    #[test]
    fn el_numero_romano_se_corresponde_con_el_nombre() {
        assert_eq!(nivel_de("Greater Chaos Orb"), 2);
        assert_eq!(nivel_de("Perfect Chaos Orb"), 3);
        assert_eq!(nivel_de("Chaos Orb"), 1);
    }

    /// Lee las capturas reales de la carpeta `OMP_INVENTARIO` (ver el test) e imprime lo reconocido.
    #[test]
    #[ignore]
    fn inventario_real() {
        let dir = std::path::PathBuf::from(std::env::var("OMP_INVENTARIO").unwrap());
        let entradas = serde_json::from_slice(&std::fs::read(dir.join("indice.json")).unwrap()).unwrap();
        let reconocedor = Reconocedor::nuevo(entradas);
        let mut nombres: Vec<_> = std::fs::read_dir(&dir).unwrap().flatten().map(|e| e.path()).filter(|p| p.extension().is_some_and(|e| e == "rgb")).collect();
        nombres.sort();
        for p in nombres {
            let n = p.file_stem().unwrap().to_str().unwrap().to_string();
            let v: Vec<usize> = n.rsplit('_').next().unwrap().split('x').map(|v| v.parse().unwrap()).collect();
            let rgb = std::fs::read(&p).unwrap();
            let foto = recortar(&rgb, v[0], v[1]).unwrap();
            let t = std::time::Instant::now();
            print!("== {n} abierto={}", foto.abierto());
            println!(" ({} ms)", t.elapsed().as_millis());
            if !foto.abierto() {
                continue;
            }
            let t = std::time::Instant::now();
            let l = reconocedor.leer(&foto).unwrap();
            println!("  {} ms, sin identificar {}", t.elapsed().as_millis(), l.sin_identificar);
            for o in l.objetos {
                println!("  {},{} {:?} {} [{}]{}", o.fila, o.col, o.cantidad, o.nombre, o.tipo, if o.dudoso { " ?" } else { "" });
            }
        }
    }
}
