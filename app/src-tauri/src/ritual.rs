//! Lectura visual nativa del altar de Ritual («FAVOURS») en Rust:
//! - Localiza la cuadrícula 12×10 anclada al título/Tribute con ajuste de bordes al píxel.
//! - Mantiene un índice precompilado en RAM (variantes de escala para Omens/Currency + prototipos
//!   reales aprendidos del juego guardados en `ritual-prototipos.json`).
//! - Ejecuta el reconocimiento en paralelo (`std::thread::scope`) en < 25 ms sin bloquear la interfaz.
//! - Recuerda las celdas ya vistas en color (`MemoriaCelda`) y resuelve cualquier `?` al pasar el
//!   ratón por encima (tooltip OCR con alto contraste) aprendiendo automáticamente su prototipo real.
//!
//! Algoritmo de puntuación (variantes de escala, Sobel+gris, penalización cromática, grupos de Omens
//! y prototipos aprendidos) adaptado de Dev-Jahn/poe2-ritual-checker y saxe78/poe2pricer (MIT).

use crate::tr;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::ocr::{self, Linea};

pub const COLUMNAS: usize = 12;
pub const FILAS: usize = 10;
pub const FILAS_VENDEDOR: usize = 11;
pub const RES_CELDA: usize = 24;

/// Tamaño de cada celda en proporción al alto de la ventana del juego (calibrado en 1080p y 1440p).
const CELDA_POR_ALTO: f32 = 0.04881;
/// Distancia vertical desde el centro de «FAVOURS» hasta el borde superior de la cuadrícula.
const OFFSET_Y_TITULO: f32 = 0.1033;
/// Distancia vertical desde el centro de «N TRIBUTE» hasta el borde superior de la cuadrícula.
const OFFSET_Y_TRIBUTE: f32 = 0.03475;
/// Desplazamiento horizontal del texto «N TRIBUTE» respecto al centro del altar (por el icono a su izquierda).
const OFFSET_X_TRIBUTE: f32 = 0.0297;
/// Distancia vertical desde el centro de «BUY OR SELL» (Nameless Seer) hasta el borde superior de la cuadrícula 12×11.
const OFFSET_Y_VENDEDOR: f32 = 0.0686;

const PESO_GRIS: f32 = 0.70;
const PESO_BORDES: f32 = 0.30;
const PESO_PENALIZACION_COLOR: f32 = 0.45;
const SATURACION_MIN_COLOR: f32 = 0.10;
const MIN_PIXELES_COLOR: usize = 12;
const SUMA_OSCURA_COLOR: f32 = 100.0;
const ALFA_VISIBLE: u8 = 80;
/// Peso del fondo transparente al compilar objetos multicelda: captura la silueta completa (crucial en armas finas 1×4).
const PESO_FONDO_MULTI: f32 = 0.35;
const SCORE_MIN_1X1: f32 = 0.42;
const MARGEN_MIN_1X1: f32 = 0.03;
const SCORE_MIN_MULTI: f32 = 0.55;
const SCORE_MIN_MULTI_CAJA_EMPATE: f32 = 0.62;
const MARGEN_MIN_MULTI: f32 = 0.10;
const SCORE_MIN_APRENDIDO: f32 = 0.80;
const MARGEN_MIN_APRENDIDO: f32 = 0.04;
/// Parecido mínimo con un Omen en gris ya enseñado con el ratón para reconocerlo solo.
const SCORE_MIN_GRIS_APRENDIDO: f32 = 0.90;
/// Ventaja mínima del ganador al desempatar Omens en gris del mismo modelo 3D.
const MARGEN_MIN_GRUPO: f32 = 0.08;
/// Dos Omens cuyas zonas distintas se parecen más que esto en gris no se pueden separar a la vista.
const PARECIDO_INDISTINGUIBLE: f32 = 0.95;
/// Parte de las celdas recordadas que debe seguir igual para dar por hecho que es el mismo altar (sin reroll).
const MISMO_ALTAR_MIN: f32 = 0.6;
const PARECIDO_MEMORIA: f32 = 0.82;
/// Por debajo de este valor total (en divines) no se avisa de la duda: no cambia qué objeto coger.
const VALOR_CALDERILLA: f64 = 0.01;
const MAX_PROTOTIPOS: usize = 400;
const VERSION_PROTOTIPOS: u32 = 2;

/// Variantes de escala/desplazamiento con las que PoE2 dibuja Omens y divisas 1×1 dentro de la celda.
const VARIANTES_OMEN: &[(f32, f32, f32)] = &[
    (1.0, 0.0, 0.0),
    (0.96, -0.025, 0.0),
    (0.96, -0.025, -0.025),
    (0.78, 0.0, 0.0),
];
const VARIANTES_CURRENCY: &[(f32, f32, f32)] = &[(1.0, 0.0, 0.0), (0.78, 0.0, 0.0)];
const VARIANTES_ARMA_FINA: &[(f32, f32, f32)] = &[(1.0, 0.0, 0.0), (1.0, -0.04, 0.0), (1.0, 0.04, 0.0)];
const VARIANTES_UNICA: &[(f32, f32, f32)] = &[(1.0, 0.0, 0.0)];

#[derive(Clone, Copy, Debug)]
pub struct Cuadricula {
    pub x0: f32,
    pub y0: f32,
    pub celda: f32,
    pub filas: usize,
}

#[derive(Clone, Debug)]
pub enum AnclaRitual<'a> {
    Favours(&'a Linea),
    Tribute(&'a Linea),
    Vendedor(&'a Linea),
}

/// Entrada del catálogo enviada una vez desde la interfaz (iconos ya decodificados a 24×24/celda con FitToSlot).
#[derive(Deserialize, Clone, Debug)]
pub struct EntradaIndice {
    pub nombre: String,
    pub tipo: String,
    pub valor: f64,
    pub icono: String,
    pub cw: usize,
    pub ch: usize,
    pub rgba_b64: String,
}

/// Prototipo real del juego aprendido al pasar el ratón por un tooltip o pulsar Ctrl+C.
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PrototipoGuardado {
    pub nombre: String,
    pub cw: usize,
    pub ch: usize,
    pub rgb_b64: String,
    /// Omen de grupo visto sin color (falta Tribute): solo se compara con otros Omens en gris.
    #[serde(default)]
    pub gris: bool,
}

/// Objeto reconocido en la cuadrícula, listo para pintar su etiqueta en la interfaz.
#[derive(Serialize, Clone, Debug)]
pub struct ItemDetectado {
    pub col: usize,
    pub fila: usize,
    pub cw: usize,
    pub ch: usize,
    pub nombre: String,
    pub tipo: String,
    pub valor_unitario: f64,
    pub cantidad: u32,
    pub valor_total: f64,
    pub incierto: bool,
    /// Si es incierto, entre qué valores (con la pila) están los objetos posibles.
    pub valor_min: f64,
    pub valor_max: f64,
    pub puntuacion: f32,
    pub x: i32,
    pub y: i32,
    pub ancho: i32,
    pub alto: i32,
}

/// Resultado ligero emitido por Rust a la interfaz (`ritual-resuelto`).
#[derive(Serialize, Clone, Debug)]
pub struct ResultadoRitual {
    pub ancho: usize,
    pub alto: usize,
    pub indice_listo: bool,
    pub items: Vec<ItemDetectado>,
}

/// Rectángulo detectado en la cuadrícula por las esquinas ornamentadas (`TL`/`BR`) de un objeto único o raro.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct CajaMarco {
    pub col: usize,
    pub fila: usize,
    pub cw: usize,
    pub ch: usize,
}

impl CajaMarco {
    pub fn contiene(&self, col: usize, fila: usize) -> bool {
        col >= self.col && col < self.col + self.cw && fila >= self.fila && fila < self.fila + self.ch
    }

    pub fn solapa(&self, col: usize, fila: usize, cw: usize, ch: usize) -> bool {
        col < self.col + self.cw
            && col + cw > self.col
            && fila < self.fila + self.ch
            && fila + ch > self.fila
    }
}

/// Datos mínimos de una captura de Ritual (sin enviar píxeles a JS).
#[derive(Clone)]
pub struct EscenaRitual {
    pub ancho: usize,
    pub alto: usize,
    pub cuadricula: Cuadricula,
    pub ocupadas: Vec<bool>,
    pub pilas: Vec<u32>,
    pub mini_rgb: Vec<u8>,
    pub cajas_marco: Vec<CajaMarco>,
    pub items: Vec<ItemDetectado>,
}

#[derive(Clone)]
struct ItemIndice {
    nombre: String,
    tipo: String,
    valor: f64,
    icono: String,
    cw: usize,
    ch: usize,
    grupo_omen: Option<String>,
    /// Luminancia y máscara de cada variante de escala, para el discriminador de chispas de grupos de Omens.
    grises: Vec<(Vec<f32>, Vec<f32>)>,
}

struct Referencia {
    idx_item: usize,
    entrenado: bool,
    gray: Vec<f32>,
    edge: Vec<f32>,
    mask: Vec<f32>,
    color: Vec<f32>,
}

struct DescriptorRoi {
    gray: Vec<f32>,
    edge: Vec<f32>,
    color: Vec<f32>,
}

struct CeldaMemorizada {
    cw: usize,
    ch: usize,
    gray: Vec<f32>,
    item: ItemDetectado,
    /// El nombre viene del tooltip o de Ctrl+C: manda sobre lo que diga el reconocimiento visual.
    confirmado: bool,
}

/// Motor nativo de reconocimiento de Ritual: mantiene el índice precompilado, los prototipos aprendidos,
/// la memoria de celdas del altar abierto y la última escena capturada.
#[derive(Default)]
pub struct MotorRitual {
    items: Vec<ItemIndice>,
    por_tamano: Vec<((usize, usize), Vec<Referencia>)>,
    grupos_omen: HashMap<String, Vec<usize>>,
    prototipos: Vec<PrototipoGuardado>,
    /// Omens de grupo en gris enseñados con el ratón: (índice del objeto, luminancia).
    grises_aprendidos: Vec<(usize, Vec<f32>)>,
    memoria: HashMap<(usize, usize), CeldaMemorizada>,
    ultima: Option<EscenaRitual>,
    /// Firma de la rejilla de `ultima`, para saber si ese altar sigue en pantalla.
    firma: Vec<u8>,
}

impl MotorRitual {
    pub fn listo(&self) -> bool {
        !self.items.is_empty()
    }

    pub fn ultima_cuadricula(&self) -> Option<(Cuadricula, Vec<bool>)> {
        self.ultima.as_ref().map(|u| (u.cuadricula, u.ocupadas.clone()))
    }

    /// true si la celda `(col, fila)` está ocupada y aún es incierta (`?`) o no se ha identificado.
    pub fn celda_necesita_hover(&self, col: usize, fila: usize) -> bool {
        let Some(ref u) = self.ultima else { return false };
        if !u.ocupadas.get(fila * COLUMNAS + col).copied().unwrap_or(false) {
            return false;
        }
        match u
            .items
            .iter()
            .find(|it| col >= it.col && col < it.col + it.cw && fila >= it.fila && fila < it.fila + it.ch)
        {
            Some(it) => it.incierto,
            None => true,
        }
    }

    pub fn limpiar_escena(&mut self) {
        self.ultima = None;
        self.firma.clear();
    }

    /// Procesa un altar recién capturado y recuerda su firma.
    pub fn procesar_captura(&mut self, escena: EscenaRitual, firma: Vec<u8>) -> ResultadoRitual {
        self.firma = firma;
        self.procesar_escena(escena)
    }

    /// true si en la rejilla de ahora se reconocen los objetos del altar leído, aunque un tooltip tape parte.
    pub fn sigue_el_altar(&self, ahora: &[u8]) -> bool {
        let Some(ref u) = self.ultima else { return false };
        if self.firma.len() != ahora.len() || self.firma.len() != u.ocupadas.len() {
            return false;
        }
        let ocupadas = u.ocupadas.iter().filter(|&&o| o).count();
        let iguales = u.ocupadas.iter().zip(self.firma.iter().zip(ahora)).filter(|(&o, (a, b))| o && a.abs_diff(**b) < CAMBIO_CELDA).count();
        iguales >= MINIMO_CELDAS_IGUALES && iguales * 2 >= ocupadas
    }

    /// Carga el catálogo de poe.ninja + los prototipos reales guardados en disco y precompila todas
    /// las variantes en memoria una sola vez.
    pub fn cargar_indice(&mut self, entradas: Vec<EntradaIndice>, prototipos_disco: Vec<PrototipoGuardado>) -> usize {
        self.items.clear();
        self.grupos_omen.clear();
        self.grises_aprendidos.clear();
        self.prototipos = prototipos_disco;

        let mut mapa_tam: HashMap<(usize, usize), Vec<Referencia>> = HashMap::new();
        let mut por_nombre: HashMap<String, usize> = HashMap::new();

        for ent in entradas {
            if ent.cw == 0 || ent.ch == 0 || ent.cw > 2 || ent.ch > 4 {
                continue;
            }
            let Some(rgba) = decodificar_base64(&ent.rgba_b64) else { continue };
            let w = ent.cw * RES_CELDA;
            let h = ent.ch * RES_CELDA;
            if rgba.len() != w * h * 4 {
                continue;
            }
            let grupo_omen = grupo_omen_de_url(&ent.icono);
            let idx = self.items.len();
            por_nombre.insert(ent.nombre.to_ascii_lowercase(), idx);
            if let Some(ref g) = grupo_omen {
                self.grupos_omen.entry(g.clone()).or_default().push(idx);
            }

            let variantes = if ent.tipo == "Ritual" {
                VARIANTES_OMEN
            } else if ent.cw == 1 && ent.ch == 1 && matches!(ent.tipo.as_str(), "Currency" | "Fragments" | "Runes" | "Essences" | "SoulCores") {
                VARIANTES_CURRENCY
            } else if ent.cw == 1 && ent.ch >= 3 {
                VARIANTES_ARMA_FINA
            } else {
                VARIANTES_UNICA
            };

            let lista = mapa_tam.entry((ent.cw, ent.ch)).or_default();
            let mut grises = Vec::new();
            for &(scale, sx, sy) in variantes {
                let tr = transformar_rgba(&rgba, w, h, scale, sx, sy);
                let referencia = compilar_rgba(idx, ent.cw, ent.ch, &tr);
                if grupo_omen.is_some() {
                    grises.push((referencia.gray.clone(), referencia.mask.clone()));
                }
                lista.push(referencia);
            }

            self.items.push(ItemIndice {
                nombre: ent.nombre,
                tipo: ent.tipo,
                valor: ent.valor,
                icono: ent.icono,
                cw: ent.cw,
                ch: ent.ch,
                grupo_omen,
                grises,
            });
        }

        // Añade los prototipos reales del juego aprendidos en sesiones anteriores.
        for proto in &self.prototipos {
            let Some(&idx) = por_nombre.get(&proto.nombre.to_ascii_lowercase()) else { continue };
            let Some(rgb) = decodificar_base64(&proto.rgb_b64) else { continue };
            let w = proto.cw * RES_CELDA;
            let h = proto.ch * RES_CELDA;
            if rgb.len() != w * h * 3 {
                continue;
            }
            if proto.gris {
                self.grises_aprendidos.push((idx, describir_rgb(&rgb, w, h).gray));
                continue;
            }
            mapa_tam
                .entry((proto.cw, proto.ch))
                .or_default()
                .push(compilar_prototipo_rgb(idx, proto.cw, proto.ch, &rgb));
        }

        self.por_tamano = mapa_tam.into_iter().collect();
        self.items.len()
    }

    /// Analiza una escena recién capturada, aplica la memoria de celdas y devuelve el resultado ligero.
    pub fn procesar_escena(&mut self, mut escena: EscenaRitual) -> ResultadoRitual {
        if !self.listo() {
            let res = ResultadoRitual {
                ancho: escena.ancho,
                alto: escena.alto,
                indice_listo: false,
                items: Vec::new(),
            };
            self.ultima = Some(escena);
            return res;
        }
        let detectados = self.identificar(&escena);
        let con_memoria = self.aplicar_memoria(&escena, detectados);
        let n_ocupadas = escena.ocupadas.iter().filter(|&&o| o).count();
        let resumen: Vec<String> = con_memoria
            .iter()
            .map(|it| format!("({},{}) {}x{} {} [{:.2}{}]", it.col, it.fila, it.cw, it.ch, it.nombre, it.puntuacion, if it.incierto { "?" } else { "" }))
            .collect();
        crate::logs::debug(
            "rust/ritual",
            &format!(
                "Escena {}x{} ({} filas): {} celdas ocupadas, {} cajas_marco, {} ítems [{}]",
                escena.ancho,
                escena.alto,
                escena.cuadricula.filas,
                n_ocupadas,
                escena.cajas_marco.len(),
                con_memoria.len(),
                resumen.join(", "),
            ),
        );
        escena.items = con_memoria.clone();
        let res = ResultadoRitual {
            ancho: escena.ancho,
            alto: escena.alto,
            indice_listo: true,
            items: con_memoria,
        };
        self.ultima = Some(escena);
        res
    }

    /// Re-ejecuta el reconocimiento sobre la última escena capturada (útil justo tras cargar el índice).
    pub fn reprocesar_ultima(&mut self) -> Option<ResultadoRitual> {
        let escena = self.ultima.take()?;
        Some(self.procesar_escena(escena))
    }

    /// Resuelve la casilla `(col, fila)` usando líneas de OCR del tooltip (o el nombre exacto de Ctrl+C),
    /// aprende su prototipo real del juego en RAM y devuelve `(ResultadoRitual, prototipos_a_guardar)`.
    pub fn resolver_y_aprender(
        &mut self,
        col: usize,
        fila: usize,
        lineas_tooltip: &[String],
    ) -> Option<(ResultadoRitual, Option<Vec<PrototipoGuardado>>)> {
        if !self.listo() {
            return None;
        }
        let idx_item = self.objeto_del_tooltip(lineas_tooltip)?;

        let escena = self.ultima.as_mut()?;
        let info = self.items[idx_item].clone();
        let pos_item = escena
            .items
            .iter()
            .position(|it| col >= it.col && col < it.col + it.cw && fila >= it.fila && fila < it.fila + it.ch);

        let (ya_igual, resuelto) = if let Some(pos) = pos_item {
            let it_prev = &escena.items[pos];
            let ya_igual = !it_prev.incierto && it_prev.nombre.eq_ignore_ascii_case(&info.nombre);
            let nuevo = ItemDetectado {
                col: it_prev.col,
                fila: it_prev.fila,
                cw: it_prev.cw,
                ch: it_prev.ch,
                nombre: info.nombre.clone(),
                tipo: info.tipo.clone(),
                valor_unitario: info.valor,
                cantidad: it_prev.cantidad,
                valor_total: info.valor * it_prev.cantidad as f64,
                incierto: false,
                valor_min: info.valor * it_prev.cantidad as f64,
                valor_max: info.valor * it_prev.cantidad as f64,
                puntuacion: 1.0,
                x: it_prev.x,
                y: it_prev.y,
                ancho: it_prev.ancho,
                alto: it_prev.alto,
            };
            escena.items[pos] = nuevo.clone();
            (ya_igual, nuevo)
        } else if let Some(caja) = escena.cajas_marco.iter().copied().find(|c| c.contiene(col, fila)) {
            let solapa = escena.items.iter().any(|it| caja.solapa(it.col, it.fila, it.cw, it.ch));
            let mismo_tipo_tamano = (caja.cw == info.cw && caja.ch == info.ch)
                || (caja.cw * caja.ch > 1 && info.cw * info.ch > 1);
            if solapa || !mismo_tipo_tamano {
                return None;
            }
            let idx_celda = caja.fila * COLUMNAS + caja.col;
            let cantidad = if caja.cw == 1 && caja.ch == 1 {
                escena.pilas.get(idx_celda).copied().unwrap_or(0).max(1)
            } else {
                1
            };
            let nuevo = ItemDetectado {
                col: caja.col,
                fila: caja.fila,
                cw: caja.cw,
                ch: caja.ch,
                nombre: info.nombre.clone(),
                tipo: info.tipo.clone(),
                valor_unitario: info.valor,
                cantidad,
                valor_total: info.valor * cantidad as f64,
                incierto: false,
                valor_min: info.valor * cantidad as f64,
                valor_max: info.valor * cantidad as f64,
                puntuacion: 1.0,
                x: (escena.cuadricula.x0 + caja.col as f32 * escena.cuadricula.celda).round() as i32
                    + if escena.cuadricula.filas == FILAS_VENDEDOR { 2 } else { 0 },
                y: (escena.cuadricula.y0 + caja.fila as f32 * escena.cuadricula.celda).round() as i32,
                ancho: ((caja.cw as f32 * escena.cuadricula.celda).round() as i32
                    - if escena.cuadricula.filas == FILAS_VENDEDOR { 2 } else { 0 })
                    .max(1),
                alto: (caja.ch as f32 * escena.cuadricula.celda).round() as i32,
            };
            escena.items.push(nuevo.clone());
            (false, nuevo)
        } else if info.cw == 1 && info.ch == 1 && escena.ocupadas.get(fila * COLUMNAS + col).copied().unwrap_or(false) {
            let idx_celda = fila * COLUMNAS + col;
            let cantidad = escena.pilas.get(idx_celda).copied().unwrap_or(0).max(1);
            let nuevo = ItemDetectado {
                col,
                fila,
                cw: 1,
                ch: 1,
                nombre: info.nombre.clone(),
                tipo: info.tipo.clone(),
                valor_unitario: info.valor,
                cantidad,
                valor_total: info.valor * cantidad as f64,
                incierto: false,
                valor_min: info.valor * cantidad as f64,
                valor_max: info.valor * cantidad as f64,
                puntuacion: 1.0,
                x: (escena.cuadricula.x0 + col as f32 * escena.cuadricula.celda).round() as i32
                    + if escena.cuadricula.filas == FILAS_VENDEDOR { 2 } else { 0 },
                y: (escena.cuadricula.y0 + fila as f32 * escena.cuadricula.celda).round() as i32,
                ancho: (escena.cuadricula.celda.round() as i32
                    - if escena.cuadricula.filas == FILAS_VENDEDOR { 2 } else { 0 })
                    .max(1),
                alto: escena.cuadricula.celda.round() as i32,
            };
            escena.items.push(nuevo.clone());
            (false, nuevo)
        } else if info.cw * info.ch > 1 {
            // Objeto multicelda sin marco detectado: busca qué colocación válida de tamaño (cw, ch)
            // contiene (col, fila) sin solapar otros ítems ni marcos, y elige la que mejor encaja con su icono.
            let filas = escena.cuadricula.filas;
            let c_min = col.saturating_sub(info.cw - 1);
            let f_min = fila.saturating_sub(info.ch - 1);
            let mut candidatas: Vec<(usize, usize)> = Vec::new();
            for f0 in f_min..=fila {
                if f0 + info.ch > filas {
                    continue;
                }
                for c0 in c_min..=col {
                    if c0 + info.cw > COLUMNAS {
                        continue;
                    }
                    let mut ok = true;
                    'celdas: for dy in 0..info.ch {
                        for dx in 0..info.cw {
                            if !escena.ocupadas[(f0 + dy) * COLUMNAS + (c0 + dx)] {
                                ok = false;
                                break 'celdas;
                            }
                        }
                    }
                    if !ok {
                        continue;
                    }
                    let caja_cand = CajaMarco { col: c0, fila: f0, cw: info.cw, ch: info.ch };
                    if escena.items.iter().any(|it| caja_cand.solapa(it.col, it.fila, it.cw, it.ch))
                        || escena.cajas_marco.iter().any(|c| c.solapa(c0, f0, info.cw, info.ch))
                    {
                        continue;
                    }
                    candidatas.push((c0, f0));
                }
            }
            if candidatas.is_empty() {
                return None;
            }
            let (c0, f0) = if candidatas.len() == 1 {
                candidatas[0]
            } else {
                let grid_w = COLUMNAS * RES_CELDA;
                let refs = self
                    .por_tamano
                    .iter()
                    .find(|((cw, ch), _)| *cw == info.cw && *ch == info.ch)
                    .map(|(_, rs)| rs.as_slice())
                    .unwrap_or(&[]);
                candidatas
                    .into_iter()
                    .max_by(|&(ca, fa), &(cb, fb)| {
                        let puntuar = |c: usize, f: usize| -> f32 {
                            let sub = extraer_sub_rgb(&escena.mini_rgb, grid_w, c, f, info.cw, info.ch);
                            let roi = describir_rgb(&sub, info.cw * RES_CELDA, info.ch * RES_CELDA);
                            refs.iter()
                                .filter(|r| r.idx_item == idx_item)
                                .map(|r| puntuar_referencia(&roi, r))
                                .fold(f32::NEG_INFINITY, f32::max)
                        };
                        puntuar(ca, fa).partial_cmp(&puntuar(cb, fb)).unwrap_or(std::cmp::Ordering::Equal)
                    })
                    .unwrap()
            };
            let nuevo = ItemDetectado {
                col: c0,
                fila: f0,
                cw: info.cw,
                ch: info.ch,
                nombre: info.nombre.clone(),
                tipo: info.tipo.clone(),
                valor_unitario: info.valor,
                cantidad: 1,
                valor_total: info.valor,
                incierto: false,
                valor_min: info.valor,
                valor_max: info.valor,
                puntuacion: 1.0,
                x: (escena.cuadricula.x0 + c0 as f32 * escena.cuadricula.celda).round() as i32
                    + if escena.cuadricula.filas == FILAS_VENDEDOR { 2 } else { 0 },
                y: (escena.cuadricula.y0 + f0 as f32 * escena.cuadricula.celda).round() as i32,
                ancho: ((info.cw as f32 * escena.cuadricula.celda).round() as i32
                    - if escena.cuadricula.filas == FILAS_VENDEDOR { 2 } else { 0 })
                    .max(1),
                alto: (info.ch as f32 * escena.cuadricula.celda).round() as i32,
            };
            escena.items.push(nuevo.clone());
            (false, nuevo)
        } else {
            return None;
        };

        // Extrae el recorte real del juego para memoria y prototipo aprendido.
        let recorte_rgb = extraer_sub_rgb(&escena.mini_rgb, COLUMNAS * RES_CELDA, resuelto.col, resuelto.fila, resuelto.cw, resuelto.ch);
        let roi = describir_rgb(&recorte_rgb, resuelto.cw * RES_CELDA, resuelto.ch * RES_CELDA);
        self.memoria.insert(
            (resuelto.col, resuelto.fila),
            CeldaMemorizada { cw: resuelto.cw, ch: resuelto.ch, gray: roi.gray.clone(), item: resuelto.clone(), confirmado: true },
        );

        let mut guardar_protos = None;
        let es_grupo_gris = info.grupo_omen.is_some()
            && resuelto.cw == 1
            && resuelto.ch == 1
            && celda_es_gris(&escena.mini_rgb, COLUMNAS * RES_CELDA, resuelto.col, resuelto.fila);

        // Los Omens de grupo vistos en gris se guardan aparte, para no contaminar otros colores del grupo.
        // En cajas multi-celda confirmadas (p. ej. un quarterstaff 2×4 cuyo icono de poe.ninja vino como 1×4),
        // se guarda el prototipo con el tamaño real del marco en el juego para reconocerlo solo la próxima vez.
        if (resuelto.cw == info.cw && resuelto.ch == info.ch) || (resuelto.cw * resuelto.ch > 1 && info.cw * info.ch > 1) {
            let rgb_b64 = codificar_base64(&recorte_rgb);
            let existentes = self
                .prototipos
                .iter()
                .filter(|p| p.nombre.eq_ignore_ascii_case(&info.nombre) && p.cw == resuelto.cw && p.ch == resuelto.ch && p.gris == es_grupo_gris)
                .count();
            if existentes < 2 {
                let nuevo = PrototipoGuardado {
                    nombre: info.nombre.clone(),
                    cw: resuelto.cw,
                    ch: resuelto.ch,
                    rgb_b64,
                    gris: es_grupo_gris,
                };
                self.prototipos.push(nuevo);
                if self.prototipos.len() > MAX_PROTOTIPOS {
                    self.prototipos.remove(0);
                }
                let ref_nueva = compilar_prototipo_rgb(idx_item, resuelto.cw, resuelto.ch, &recorte_rgb);
                if es_grupo_gris {
                    self.grises_aprendidos.push((idx_item, roi.gray));
                } else if let Some((_, lista)) = self.por_tamano.iter_mut().find(|(k, _)| *k == (resuelto.cw, resuelto.ch)) {
                    lista.push(ref_nueva);
                } else {
                    self.por_tamano.push(((resuelto.cw, resuelto.ch), vec![ref_nueva]));
                }
                guardar_protos = Some(self.prototipos.clone());
            }
        }

        if ya_igual && guardar_protos.is_none() {
            return None;
        }

        let resultado = ResultadoRitual {
            ancho: escena.ancho,
            alto: escena.alto,
            indice_listo: true,
            items: escena.items.clone(),
        };
        Some((resultado, guardar_protos))
    }

    /// Objeto cuyo nombre es el título del tooltip. Se compara con líneas enteras (y parejas seguidas, por si el título
    /// ocupa dos): las descripciones nombran otros objetos («your next Exalted Orb will…») y no deben contar.
    fn objeto_del_tooltip(&self, lineas: &[String]) -> Option<usize> {
        let mut textos: Vec<String> = lineas.iter().map(|l| normalizar_texto(l)).filter(|s| !s.is_empty()).collect();
        let parejas: Vec<String> = textos.windows(2).map(|p| format!("{} {}", p[0], p[1])).collect();
        textos.extend(parejas);

        let mut mejor: Option<(usize, usize, usize)> = None; // (objeto, distancia, largo)
        for (i, item) in self.items.iter().enumerate() {
            let n = normalizar_texto(&item.nombre);
            if n.len() < 4 {
                continue;
            }
            let max_d = match n.len() {
                0..=5 => 0,
                6..=9 => 1,
                10..=19 => 2,
                _ => 3,
            };
            for t in &textos {
                // Admite restos cortos del OCR alrededor del título («14x», un marco leído como letra).
                let d = if t.len() <= n.len() + 4 && t.contains(&n) {
                    0
                } else if t.len().abs_diff(n.len()) <= max_d {
                    distancia(t, &n)
                } else {
                    continue;
                };
                // Entre varios posibles, el nombre más largo descontando los fallos.
                let puntos = |d: usize, largo: usize| largo as isize - 3 * d as isize;
                if d <= max_d && mejor.is_none_or(|(_, bd, bl)| puntos(d, n.len()) > puntos(bd, bl)) {
                    mejor = Some((i, d, n.len()));
                }
            }
        }
        mejor.map(|(i, _, _)| i)
    }

    fn identificar(&self, escena: &EscenaRitual) -> Vec<ItemDetectado> {
        let filas = escena.cuadricula.filas;
        let grid_w = COLUMNAS * RES_CELDA;
        let todas_ocupadas = |c0: usize, f0: usize, cw: usize, ch: usize| -> bool {
            if c0 + cw > COLUMNAS || f0 + ch > filas {
                return false;
            }
            for dy in 0..ch {
                for dx in 0..cw {
                    if !escena.ocupadas[(f0 + dy) * COLUMNAS + (c0 + dx)] {
                        return false;
                    }
                }
            }
            true
        };

        // Prepara todas las tareas independientes (col, fila, idx_tamano, en_caja).
        let rojas = celdas_fondo_rojo(&escena.mini_rgb, grid_w, filas, &escena.ocupadas);
        let mismo_fondo = |c0: usize, f0: usize, cw: usize, ch: usize| -> bool {
            let primera = rojas[f0 * COLUMNAS + c0];
            for dy in 0..ch {
                for dx in 0..cw {
                    if rojas[(f0 + dy) * COLUMNAS + (c0 + dx)] != primera {
                        return false;
                    }
                }
            }
            true
        };
        let mut tareas: Vec<(usize, usize, usize, bool)> = Vec::new();
        for fila in 0..filas {
            for col in 0..COLUMNAS {
                if !escena.ocupadas[fila * COLUMNAS + col] {
                    continue;
                }
                for (t_idx, ((cw, ch), _)) in self.por_tamano.iter().enumerate() {
                    if !todas_ocupadas(col, fila, *cw, *ch) {
                        continue;
                    }
                    if *cw * *ch > 1 && !mismo_fondo(col, fila, *cw, *ch) {
                        continue;
                    }
                    let solapa_caja = escena.cajas_marco.iter().any(|c| c.solapa(col, fila, *cw, *ch));
                    let en_caja = if solapa_caja {
                        if escena.cajas_marco.iter().any(|c| c.col == col && c.fila == fila && c.cw == *cw && c.ch == *ch) {
                            true
                        } else {
                            continue;
                        }
                    } else {
                        false
                    };
                    tareas.push((col, fila, t_idx, en_caja));
                }
            }
        }
        if tareas.is_empty() {
            return Vec::new();
        }

        // Ejecuta el emparejamiento en paralelo entre los núcleos disponibles.
        let n_hilos = std::thread::available_parallelism().map(|n| n.get().min(4)).unwrap_or(2);
        let chunk = tareas.len().div_ceil(n_hilos).max(1);
        let propuestas: Vec<Propuesta> = std::thread::scope(|s| {
            let mut handles = Vec::new();
            for lote in tareas.chunks(chunk) {
                handles.push(s.spawn(move || {
                    let mut out = Vec::new();
                    for &(col, fila, t_idx, en_caja) in lote {
                        if let Some(p) = self.proponer(escena, grid_w, col, fila, t_idx, en_caja) {
                            out.push(p);
                        }
                    }
                    out
                }));
            }
            let mut todas = Vec::new();
            for h in handles {
                if let Ok(mut v) = h.join() {
                    todas.append(&mut v);
                }
            }
            todas
        });

        // Selección sin solapamientos priorizando objetos multi-celda sólidos y mayor puntuación.
        let mut propuestas = propuestas;
        propuestas.sort_by(|a, b| {
            let area_a = a.cw * a.ch;
            let area_b = b.cw * b.ch;
            area_b
                .cmp(&area_a)
                .then_with(|| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal))
        });

        let mut usadas = vec![false; COLUMNAS * filas];
        let mut elegidas: Vec<Propuesta> = Vec::new();
        for p in propuestas {
            let mut libre = true;
            'check: for dy in 0..p.ch {
                for dx in 0..p.cw {
                    if usadas[(p.fila + dy) * COLUMNAS + (p.col + dx)] {
                        libre = false;
                        break 'check;
                    }
                }
            }
            if !libre {
                continue;
            }
            for dy in 0..p.ch {
                for dx in 0..p.cw {
                    usadas[(p.fila + dy) * COLUMNAS + (p.col + dx)] = true;
                }
            }
            elegidas.push(p);
        }
        elegidas.sort_by_key(|p| (p.fila, p.col));

        elegidas
            .into_iter()
            .map(|p| {
                let idx_celda = p.fila * COLUMNAS + p.col;
                let cantidad = if p.cw == 1 && p.ch == 1 && escena.pilas[idx_celda] > 0 {
                    escena.pilas[idx_celda]
                } else {
                    1
                };
                let mut idx_ganador = p.idx_item;
                let posibles = if p.cw == 1 && p.ch == 1 {
                    let grupo_gris = self.items[idx_ganador]
                        .grupo_omen
                        .as_ref()
                        .filter(|_| celda_es_gris(&escena.mini_rgb, grid_w, p.col, p.fila));
                    if let Some(grupo) = grupo_gris {
                        let roi_rgb = extraer_sub_rgb(&escena.mini_rgb, grid_w, p.col, p.fila, 1, 1);
                        let roi = describir_rgb(&roi_rgb, RES_CELDA, RES_CELDA);
                        let desempate = self.desempatar_grupo_omen(&roi, grupo);
                        idx_ganador = desempate.first().copied().unwrap_or(idx_ganador);
                        desempate
                    } else {
                        p.parecidos
                    }
                } else {
                    p.parecidos
                };
                // Con precios parecidos (o de calderilla) da igual cuál sea: solo se duda si cambia la decisión.
                let valor = |i: &usize| self.items[*i].valor;
                let v0 = self.items[idx_ganador].valor;
                let min_v = posibles.iter().map(valor).fold(v0, f64::min);
                let max_v = posibles.iter().map(valor).fold(v0, f64::max);
                let incierto = max_v > (min_v * 2.5).max(VALOR_CALDERILLA / cantidad as f64);

                let recorte_izq = if escena.cuadricula.filas == FILAS_VENDEDOR { 2 } else { 0 };
                let info = &self.items[idx_ganador];
                ItemDetectado {
                    col: p.col,
                    fila: p.fila,
                    cw: p.cw,
                    ch: p.ch,
                    nombre: info.nombre.clone(),
                    tipo: info.tipo.clone(),
                    valor_unitario: info.valor,
                    cantidad,
                    valor_total: info.valor * cantidad as f64,
                    incierto,
                    valor_min: min_v * cantidad as f64,
                    valor_max: max_v * cantidad as f64,
                    puntuacion: p.score,
                    x: (escena.cuadricula.x0 + p.col as f32 * escena.cuadricula.celda).round() as i32 + recorte_izq,
                    y: (escena.cuadricula.y0 + p.fila as f32 * escena.cuadricula.celda).round() as i32,
                    ancho: ((p.cw as f32 * escena.cuadricula.celda).round() as i32 - recorte_izq).max(1),
                    alto: (p.ch as f32 * escena.cuadricula.celda).round() as i32,
                }
            })
            .collect()
    }

    fn proponer(&self, escena: &EscenaRitual, grid_w: usize, col: usize, fila: usize, t_idx: usize, en_caja: bool) -> Option<Propuesta> {
        let ((cw, ch), refs) = &self.por_tamano[t_idx];
        let sub = extraer_sub_rgb(&escena.mini_rgb, grid_w, col, fila, *cw, *ch);
        let roi = describir_rgb(&sub, cw * RES_CELDA, ch * RES_CELDA);

        // Mejor puntuación por item (y mejor entre prototipos aprendidos por separado).
        let mut mejor_item: HashMap<usize, (f32, bool)> = HashMap::new();
        let mut mejor_aprendido: HashMap<usize, f32> = HashMap::new();

        for r in refs {
            let s = puntuar_referencia(&roi, r);
            if s <= 0.0 {
                continue;
            }
            if r.entrenado {
                let e = mejor_aprendido.entry(r.idx_item).or_insert(0.0);
                if s > *e {
                    *e = s;
                }
            } else {
                let e = mejor_item.entry(r.idx_item).or_insert((0.0, false));
                if s > e.0 {
                    *e = (s, false);
                }
            }
        }

        // Un prototipo aprendido cuenta si supera 0,80 con margen ≥ 0,04 sobre el segundo aprendido.
        let mut aprendidos: Vec<(usize, f32)> = mejor_aprendido.into_iter().collect();
        aprendidos.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
        let aprendido_fiable = !aprendidos.is_empty()
            && aprendidos[0].1 >= SCORE_MIN_APRENDIDO
            && (aprendidos.len() == 1 || aprendidos[0].1 - aprendidos[1].1 >= MARGEN_MIN_APRENDIDO);
        if aprendido_fiable {
            for (idx, s) in aprendidos {
                let e = mejor_item.entry(idx).or_insert((0.0, true));
                if s > e.0 {
                    *e = (s, true);
                }
            }
        }

        let mut orden: Vec<(usize, f32, bool)> = mejor_item.into_iter().map(|(i, (s, p))| (i, s, p)).collect();
        if orden.is_empty() {
            return None;
        }
        orden.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));

        let (idx1, s1, por_proto) = orden[0];
        let icono1 = &self.items[idx1].icono;
        let segundo = orden.iter().skip(1).find(|(i, _, _)| &self.items[*i].icono != icono1);
        let margen = s1 - segundo.map(|x| x.1).unwrap_or(0.0);

        let es_multi = cw * ch > 1;
        let empate_en_caja = es_multi && en_caja && margen < MARGEN_MIN_MULTI && s1 >= SCORE_MIN_MULTI_CAJA_EMPATE;
        if es_multi {
            if s1 < SCORE_MIN_MULTI || (margen < MARGEN_MIN_MULTI && !empate_en_caja) {
                return None;
            }
        } else if s1 < SCORE_MIN_1X1 {
            return None;
        }

        // Objetos entre los que no se puede elegir: los que comparten dibujo, los empatados en una caja confirmada
        // y, en 1×1 sin prototipo real, los que casi empatan.
        let parecidos: Vec<usize> = orden
            .iter()
            .filter(|(i, s, _)| {
                &self.items[*i].icono == icono1
                    || (empate_en_caja && s1 - s < MARGEN_MIN_MULTI)
                    || (!es_multi && !por_proto && self.items[idx1].grupo_omen.is_none() && s1 - s < MARGEN_MIN_1X1)
            })
            .map(|(i, _, _)| *i)
            .collect();

        Some(Propuesta {
            col,
            fila,
            cw: *cw,
            ch: *ch,
            idx_item: idx1,
            score: s1,
            parecidos,
        })
    }

    /// Omens del grupo que puede ser una celda en gris, del más al menos probable (uno solo = identificado).
    /// Compara únicamente los píxeles en los que difieren los miembros, a la escala con la que el juego dibuja el icono:
    /// a otra escala las chispas no caen en su sitio y el desempate falla.
    fn desempatar_grupo_omen(&self, roi: &DescriptorRoi, grupo: &str) -> Vec<usize> {
        let Some(miembros) = self.grupos_omen.get(grupo) else { return Vec::new() };
        if miembros.len() < 2 {
            return miembros.clone();
        }
        let parecido = |v: usize| {
            miembros
                .iter()
                .map(|&m| correlacion_ponderada(&roi.gray, &self.items[m].grises[v].0, &self.items[m].grises[v].1))
                .fold(f32::NEG_INFINITY, f32::max)
        };
        let variante = (0..miembros.iter().map(|&m| self.items[m].grises.len()).min().unwrap_or(0))
            .max_by(|&a, &b| parecido(a).total_cmp(&parecido(b)))
            .unwrap_or(0);
        let gris = |m: usize| &self.items[m].grises[variante].0;

        let mut distinto = vec![0.0f32; RES_CELDA * RES_CELDA];
        let mut activos = 0usize;
        for y in 1..RES_CELDA - 1 {
            for x in 1..RES_CELDA - 1 {
                if es_esquina_1x1(1, 1, x, y, RES_CELDA, RES_CELDA) {
                    continue;
                }
                let i = y * RES_CELDA + x;
                let (mut mn, mut mx) = (255.0f32, 0.0f32);
                for &m in miembros {
                    mn = mn.min(gris(m)[i]);
                    mx = mx.max(gris(m)[i]);
                }
                if mx - mn > 10.0 {
                    distinto[i] = mx - mn;
                    activos += 1;
                }
            }
        }
        if activos < 10 {
            return miembros.clone();
        }

        // 1. Omens en gris ya enseñados con el ratón. Se añaden los compañeros que en gris son iguales y aún no se han visto.
        let mut vistos: Vec<(usize, f32)> = Vec::new();
        for (idx, gray) in &self.grises_aprendidos {
            if !miembros.contains(idx) {
                continue;
            }
            let s = correlacion_ponderada(&roi.gray, gray, &distinto);
            match vistos.iter_mut().find(|(i, _)| i == idx) {
                Some(v) => v.1 = v.1.max(s),
                None => vistos.push((*idx, s)),
            }
        }
        vistos.sort_by(|a, b| b.1.total_cmp(&a.1));
        if let Some(&(ganador, s1)) = vistos.first().filter(|v| v.1 >= SCORE_MIN_GRIS_APRENDIDO) {
            let mut posibles: Vec<usize> = vistos.iter().filter(|v| s1 - v.1 < MARGEN_MIN_APRENDIDO).map(|v| v.0).collect();
            posibles.extend(miembros.iter().copied().filter(|&m| {
                !vistos.iter().any(|v| v.0 == m)
                    && correlacion_ponderada(gris(m), gris(ganador), &distinto) >= PARECIDO_INDISTINGUIBLE
            }));
            return posibles;
        }

        // 2. Iconos del catálogo.
        let mut puntuados: Vec<(usize, f32)> =
            miembros.iter().map(|&m| (m, correlacion_ponderada(&roi.gray, gris(m), &distinto))).collect();
        puntuados.sort_by(|a, b| b.1.total_cmp(&a.1));
        let s1 = puntuados[0].1;
        if s1 < 0.30 {
            return puntuados.into_iter().map(|p| p.0).collect();
        }
        puntuados.into_iter().filter(|p| s1 - p.1 < MARGEN_MIN_GRUPO).map(|p| p.0).collect()
    }

    fn aplicar_memoria(&mut self, escena: &EscenaRitual, items: Vec<ItemDetectado>) -> Vec<ItemDetectado> {
        let grid_w = COLUMNAS * RES_CELDA;
        let mut activos: HashSet<(usize, usize)> = HashSet::new();
        let mut salida = Vec::with_capacity(items.len());

        // Tras un reroll la memoria no vale: en gris, otro Omen del mismo modelo en la misma celda es casi idéntico.
        let (mut iguales, mut comparadas) = (0usize, 0usize);
        for (&(col, fila), prev) in &self.memoria {
            if !escena.ocupadas[fila * COLUMNAS + col] {
                continue; // comprado: no dice nada del resto
            }
            let sub = extraer_sub_rgb(&escena.mini_rgb, grid_w, col, fila, prev.cw, prev.ch);
            let gray = describir_rgb(&sub, prev.cw * RES_CELDA, prev.ch * RES_CELDA).gray;
            comparadas += 1;
            iguales += usize::from(correlacion_ponderada(&gray, &prev.gray, &vec![1.0f32; gray.len()]) >= PARECIDO_MEMORIA);
        }
        if (iguales as f32) < comparadas as f32 * MISMO_ALTAR_MIN {
            self.memoria.clear();
        }

        for it in items {
            let clave = (it.col, it.fila);
            activos.insert(clave);
            let sub = extraer_sub_rgb(&escena.mini_rgb, grid_w, it.col, it.fila, it.cw, it.ch);
            let roi = describir_rgb(&sub, it.cw * RES_CELDA, it.ch * RES_CELDA);
            let mask = vec![1.0f32; roi.gray.len()];

            let previa = self.memoria.get(&clave).filter(|prev| {
                prev.cw == it.cw && prev.ch == it.ch && correlacion_ponderada(&roi.gray, &prev.gray, &mask) >= PARECIDO_MEMORIA
            });
            if it.incierto || previa.is_some_and(|p| p.confirmado) {
                if let Some(prev) = previa {
                    let total = prev.item.valor_unitario * it.cantidad as f64;
                    salida.push(ItemDetectado {
                        nombre: prev.item.nombre.clone(),
                        tipo: prev.item.tipo.clone(),
                        valor_unitario: prev.item.valor_unitario,
                        valor_total: total,
                        valor_min: total,
                        valor_max: total,
                        incierto: false,
                        ..it
                    });
                    continue;
                }
            } else {
                self.memoria.insert(
                    clave,
                    CeldaMemorizada { cw: it.cw, ch: it.ch, gray: roi.gray, item: it.clone(), confirmado: false },
                );
            }
            salida.push(it);
        }

        self.memoria.retain(|k, _| activos.contains(k));
        salida
    }
}

struct Propuesta {
    col: usize,
    fila: usize,
    cw: usize,
    ch: usize,
    idx_item: usize,
    score: f32,
    /// Objetos (con el ganador) que la imagen no permite separar.
    parecidos: Vec<usize>,
}

fn normalizar_texto(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut espacio = false;
    for c in s.chars() {
        let cl = c.to_ascii_lowercase();
        if cl.is_ascii_alphanumeric() || cl == '\'' {
            if espacio && !out.is_empty() {
                out.push(' ');
            }
            out.push(cl);
            espacio = false;
        } else {
            espacio = true;
        }
    }
    out
}

fn grupo_omen_de_url(url: &str) -> Option<String> {
    let low = url.to_ascii_lowercase();
    let pos = low.find("voodooomens")?;
    let resto = &low[pos + "voodooomens".len()..];
    let digitos: String = resto.chars().take_while(|c| c.is_ascii_digit()).collect();
    if digitos.is_empty() {
        None
    } else {
        Some(format!("voodooomens{digitos}"))
    }
}

fn es_esquina_1x1(cw: usize, ch: usize, x: usize, y: usize, w: usize, h: usize) -> bool {
    if cw != 1 || ch != 1 {
        return false;
    }
    let mx = (w as f32 * 0.34).ceil() as usize;
    let my = (h as f32 * 0.32).ceil() as usize;
    let dx = (w as f32 * 0.62).floor() as usize;
    let dy = (h as f32 * 0.62).floor() as usize;
    (x < mx && y < my) || (x >= dx && y >= dy)
}

fn es_esquina_marco_multi(cw: usize, ch: usize, x: usize, y: usize, w: usize, h: usize) -> bool {
    if cw * ch <= 1 {
        return false;
    }
    (x + y <= 5) || ((w - 1 - x) + (h - 1 - y) <= 5)
}

fn calcular_sobel(gray: &[f32], w: usize, h: usize) -> Vec<f32> {
    let mut edge = vec![0.0f32; w * h];
    if w < 3 || h < 3 {
        return edge;
    }
    for y in 1..h - 1 {
        let rm1 = (y - 1) * w;
        let r0 = y * w;
        let rp1 = (y + 1) * w;
        for x in 1..w - 1 {
            let gx = -gray[rm1 + x - 1] + gray[rm1 + x + 1]
                - 2.0 * gray[r0 + x - 1]
                + 2.0 * gray[r0 + x + 1]
                - gray[rp1 + x - 1]
                + gray[rp1 + x + 1];
            let gy = -gray[rm1 + x - 1] - 2.0 * gray[rm1 + x] - gray[rm1 + x + 1]
                + gray[rp1 + x - 1]
                + 2.0 * gray[rp1 + x]
                + gray[rp1 + x + 1];
            edge[r0 + x] = gx.abs() + gy.abs();
        }
    }
    edge
}

fn transformar_rgba(rgba: &[u8], w: usize, h: usize, scale: f32, shift_x: f32, shift_y: f32) -> Vec<u8> {
    if (scale - 1.0).abs() < 1e-6 && shift_x.abs() < 1e-6 && shift_y.abs() < 1e-6 {
        return rgba.to_vec();
    }
    let mut out = vec![0u8; w * h * 4];
    let ox = w as f32 * ((1.0 - scale) * 0.5 + shift_x);
    let oy = h as f32 * ((1.0 - scale) * 0.5 + shift_y);
    for y in 0..h {
        let sy = (y as f32 - oy) / scale;
        if sy < 0.0 || sy > (h - 1) as f32 {
            continue;
        }
        let y0 = sy.floor() as usize;
        let y1 = (y0 + 1).min(h - 1);
        let ty = sy - y0 as f32;
        for x in 0..w {
            let sx = (x as f32 - ox) / scale;
            if sx < 0.0 || sx > (w - 1) as f32 {
                continue;
            }
            let x0 = sx.floor() as usize;
            let x1 = (x0 + 1).min(w - 1);
            let tx = sx - x0 as f32;
            let dst = (y * w + x) * 4;
            for c in 0..4 {
                let p00 = rgba[(y0 * w + x0) * 4 + c] as f32;
                let p10 = rgba[(y0 * w + x1) * 4 + c] as f32;
                let p01 = rgba[(y1 * w + x0) * 4 + c] as f32;
                let p11 = rgba[(y1 * w + x1) * 4 + c] as f32;
                let top = p00 * (1.0 - tx) + p10 * tx;
                let bot = p01 * (1.0 - tx) + p11 * tx;
                out[dst + c] = (top * (1.0 - ty) + bot * ty).round().clamp(0.0, 255.0) as u8;
            }
        }
    }
    out
}

fn compilar_rgba(idx_item: usize, cw: usize, ch: usize, rgba: &[u8]) -> Referencia {
    let w = cw * RES_CELDA;
    let h = ch * RES_CELDA;
    let n = w * h;
    let mut gray = vec![0.0f32; n];
    let mut mask = vec![0.0f32; n];
    let mut color = vec![0.0f32; n * 3];

    for y in 0..h {
        for x in 0..w {
            let idx = y * w + x;
            let i4 = idx * 4;
            let a = rgba[i4 + 3];
            let op = a as f32 / 255.0;
            let r = rgba[i4] as f32 * op;
            let g = rgba[i4 + 1] as f32 * op;
            let b = rgba[i4 + 2] as f32 * op;
            gray[idx] = 0.299 * r + 0.587 * g + 0.114 * b;
            if x > 0
                && x < w - 1
                && y > 0
                && y < h - 1
                && !es_esquina_1x1(cw, ch, x, y, w, h)
                && !es_esquina_marco_multi(cw, ch, x, y, w, h)
            {
                if a > ALFA_VISIBLE {
                    mask[idx] = op;
                } else if cw * ch > 1 && x > 1 && x < w - 2 && y > 1 && y < h - 2 {
                    mask[idx] = PESO_FONDO_MULTI;
                }
            }
            let sum = r + g + b;
            if sum >= SUMA_OSCURA_COLOR {
                let i3 = idx * 3;
                color[i3] = r / sum;
                color[i3 + 1] = g / sum;
                color[i3 + 2] = b / sum;
            }
        }
    }
    let edge = calcular_sobel(&gray, w, h);
    Referencia { idx_item, entrenado: false, gray, edge, mask, color }
}

fn compilar_prototipo_rgb(idx_item: usize, cw: usize, ch: usize, rgb: &[u8]) -> Referencia {
    let w = cw * RES_CELDA;
    let h = ch * RES_CELDA;
    let roi = describir_rgb(rgb, w, h);
    let mut mask = vec![0.0f32; w * h];
    for y in 2..h.saturating_sub(2) {
        for x in 2..w.saturating_sub(2) {
            if !es_esquina_1x1(cw, ch, x, y, w, h) && !es_esquina_marco_multi(cw, ch, x, y, w, h) {
                mask[y * w + x] = 1.0;
            }
        }
    }
    Referencia { idx_item, entrenado: true, gray: roi.gray, edge: roi.edge, mask, color: roi.color }
}

fn extraer_sub_rgb(grid_rgb: &[u8], grid_w: usize, col: usize, fila: usize, cw: usize, ch: usize) -> Vec<u8> {
    let w = cw * RES_CELDA;
    let h = ch * RES_CELDA;
    let mut out = vec![0u8; w * h * 3];
    let x0 = col * RES_CELDA;
    let y0 = fila * RES_CELDA;
    for py in 0..h {
        let src = ((y0 + py) * grid_w + x0) * 3;
        let dst = py * w * 3;
        if src + w * 3 <= grid_rgb.len() {
            out[dst..dst + w * 3].copy_from_slice(&grid_rgb[src..src + w * 3]);
        }
    }
    out
}

/// true si el recorte pertenece a un objeto no equipable (fondo rojo oscuro de PoE2: R alto y G/B casi cero).
fn es_fondo_rojo(rgb: &[u8]) -> bool {
    let n = rgb.len() / 3;
    if n == 0 {
        return false;
    }
    let rojos = rgb
        .chunks_exact(3)
        .filter(|p| p[0] >= 25 && p[0] >= p[1].saturating_add(15) && p[0] >= p[2].saturating_add(15) && p[1] < 35 && p[2] < 35)
        .count();
    rojos * 5 >= n
}

fn celdas_fondo_rojo(mini_rgb: &[u8], grid_w: usize, filas: usize, ocupadas: &[bool]) -> Vec<bool> {
    let mut rojas = vec![false; COLUMNAS * filas];
    for fila in 0..filas {
        for col in 0..COLUMNAS {
            let idx = fila * COLUMNAS + col;
            if !ocupadas[idx] {
                continue;
            }
            let sub = extraer_sub_rgb(mini_rgb, grid_w, col, fila, 1, 1);
            rojas[idx] = es_fondo_rojo(&sub);
        }
    }
    rojas
}

fn describir_rgb(rgb: &[u8], w: usize, h: usize) -> DescriptorRoi {
    let n = w * h;
    let fondo_rojo = es_fondo_rojo(rgb);
    let mut gray = vec![0.0f32; n];
    let mut color = vec![0.0f32; n * 3];
    for i in 0..n {
        let i3 = i * 3;
        let (r, g, b) = (rgb[i3] as f32, rgb[i3 + 1] as f32, rgb[i3 + 2] as f32);
        // En objetos no equipables PoE2 tiñe toda la celda de rojo: neutralizamos ese exceso para
        // no lavar el contraste en gris/bordes y evitamos penalizar el color frente al icono original.
        let r_gris = if fondo_rojo { r.min(g.max(b) + 8.0) } else { r };
        gray[i] = 0.299 * r_gris + 0.587 * g + 0.114 * b;
        if !fondo_rojo {
            let sum = r + g + b;
            if sum >= SUMA_OSCURA_COLOR {
                color[i3] = r / sum;
                color[i3 + 1] = g / sum;
                color[i3 + 2] = b / sum;
            }
        }
    }
    let edge = calcular_sobel(&gray, w, h);
    DescriptorRoi { gray, edge, color }
}

fn correlacion_ponderada(a: &[f32], b: &[f32], mask: &[f32]) -> f32 {
    let (mut n, mut sa, mut sb, mut aa, mut bb, mut ab) = (0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64);
    for i in 0..mask.len() {
        let m = mask[i] as f64;
        if m == 0.0 {
            continue;
        }
        let va = a[i] as f64;
        let vb = b[i] as f64;
        n += m;
        sa += va * m;
        sb += vb * m;
        aa += va * va * m;
        bb += vb * vb * m;
        ab += va * vb * m;
    }
    if n < 8.0 {
        return -1.0;
    }
    let var_a = aa - sa * sa / n;
    let var_b = bb - sb * sb / n;
    if var_a <= 1e-6 || var_b <= 1e-6 {
        return -1.0;
    }
    ((ab - sa * sb / n) / (var_a * var_b).max(1.0).sqrt()) as f32
}

fn penalizacion_color(a: &[f32], b: &[f32], mask: &[f32]) -> f32 {
    let (mut dist, mut sat, mut n) = (0.0f32, 0.0f32, 0usize);
    for (i, &m) in mask.iter().enumerate() {
        if m == 0.0 {
            continue;
        }
        let j = i * 3;
        let (ar, ag, ab) = (a[j], a[j + 1], a[j + 2]);
        let (br, bg, bb) = (b[j], b[j + 1], b[j + 2]);
        if ar + ag + ab < 0.5 || br + bg + bb < 0.5 {
            continue;
        }
        sat += ar.max(ag).max(ab) - ar.min(ag).min(ab);
        dist += (ar - br).abs() + (ag - bg).abs() + (ab - bb).abs();
        n += 1;
    }
    if n > MIN_PIXELES_COLOR && sat / n as f32 > SATURACION_MIN_COLOR {
        PESO_PENALIZACION_COLOR * dist / n as f32
    } else {
        0.0
    }
}

fn puntuar_referencia(roi: &DescriptorRoi, r: &Referencia) -> f32 {
    let g = correlacion_ponderada(&roi.gray, &r.gray, &r.mask);
    let e = correlacion_ponderada(&roi.edge, &r.edge, &r.mask);
    if g <= -1.0 && e <= -1.0 {
        return -1.0;
    }
    let forma = g.max(0.0) * PESO_GRIS + e.max(0.0) * PESO_BORDES;
    forma - penalizacion_color(&roi.color, &r.color, &r.mask)
}

fn celda_es_gris(grid_rgb: &[u8], grid_w: usize, col: usize, fila: usize) -> bool {
    let x0 = col * RES_CELDA + (RES_CELDA as f32 * 0.18) as usize;
    let y0 = fila * RES_CELDA + (RES_CELDA as f32 * 0.18) as usize;
    let x1 = col * RES_CELDA + (RES_CELDA as f32 * 0.82).ceil() as usize;
    let y1 = fila * RES_CELDA + (RES_CELDA as f32 * 0.72).ceil() as usize;
    let mut sats = Vec::new();
    for y in y0..y1 {
        for x in x0..x1 {
            let i = (y * grid_w + x) * 3;
            let (r, g, b) = (grid_rgb[i] as f32, grid_rgb[i + 1] as f32, grid_rgb[i + 2] as f32);
            let max = r.max(g).max(b);
            if max < 48.0 {
                continue;
            }
            if b > r * 1.3 + 4.0 && b > g * 1.15 + 3.0 && max < 90.0 {
                continue;
            }
            let min = r.min(g).min(b);
            sats.push((max - min) / max);
        }
    }
    if sats.len() < 12 {
        return false;
    }
    sats.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    sats[(sats.len() as f32 * 0.82) as usize] < 0.24
}

/// Franja superior donde aparecen «FAVOURS» y «TRIBUTE», en fracciones del ancho y alto de la ventana.
/// En monitores super-ultrawide (> 2.4:1), PoE2 centra la interfaz en 2.4:1 con barras negras laterales.
pub fn zona_cabecera(ancho: usize, alto: usize) -> (f32, f32, f32, f32) {
    if ancho == 0 || alto == 0 {
        return (0.0, 0.10, 1.0, 0.25);
    }
    let w = ancho as f32;
    let h = alto as f32;
    let barra = ((w - 2.4 * h) * 0.5).max(0.0);
    let x0 = (barra / w).clamp(0.0, 0.5);
    let x1 = ((barra + 1.10 * h) / w).min(1.0);
    (x0, 0.10, x1, 0.25)
}

/// ¿Las líneas de OCR de la cabecera corresponden al altar de Ritual?
pub fn es_ventana_ritual(lineas: &[Linea]) -> Option<AnclaRitual<'_>> {
    let favours = lineas.iter().find(|l| parece_favours(&l.texto));
    let tribute = lineas.iter().find(|l| parece_tribute(&l.texto));
    match (favours, tribute) {
        (Some(f), Some(_)) => Some(AnclaRitual::Favours(f)),
        (None, Some(t)) if t.texto.chars().any(|c| c.is_ascii_digit()) => Some(AnclaRitual::Tribute(t)),
        _ => None,
    }
}

/// ¿Las líneas de OCR de la cabecera corresponden a la ventana «BUY OR SELL» del vendedor (Nameless Seer)?
pub fn es_ventana_vendedor(lineas: &[Linea]) -> Option<AnclaRitual<'_>> {
    lineas.iter().find(|l| parece_vendedor(&l.texto)).map(AnclaRitual::Vendedor)
}

fn parece_vendedor(texto: &str) -> bool {
    let solo: String = texto
        .chars()
        .filter(|c| c.is_ascii_alphabetic())
        .map(|c| c.to_ascii_lowercase())
        .collect();
    if solo.is_empty() {
        return false;
    }
    solo.contains("buyorsell")
        || solo.contains("buyorsel")
        || (solo.len() >= 7 && solo.len() <= 11 && distancia(&solo, "buyorsell") <= 2)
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
    let solo_todo: String = texto
        .chars()
        .filter(|c| c.is_ascii_alphabetic())
        .map(|c| c.to_ascii_lowercase())
        .collect();
    if solo_todo.contains("tribute")
        || (solo_todo.len() >= 5 && solo_todo.len() <= 9 && distancia(&solo_todo, "tribute") <= 2)
    {
        return true;
    }
    let t = texto.to_ascii_lowercase();
    t.split_whitespace().any(|w| {
        let solo: String = w.chars().filter(|c| c.is_ascii_alphabetic()).collect();
        solo.len() >= 5 && solo.len() <= 9 && distancia(&solo, "tribute") <= 2
    })
}

/// «THE WELL OF SOULS» en versalitas: el OCR suele fallar alguna letra.
pub fn es_titulo_pozo(texto: &str) -> bool {
    let solo: String = texto.to_ascii_lowercase().chars().filter(|c| c.is_ascii_alphabetic()).collect();
    distancia(&solo, "thewellofsouls") <= 4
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

/// Calcula la posición exacta de la cuadrícula (12×10 en Ritual, 12×11 en vendedor) a partir del
/// ancla y la afina contra las líneas reales en un rango proporcional a la celda (±48 % de celda:
/// nunca salta a una columna contigua pero absorbe cualquier desvío de OCR en 1080p, 1440p o 4K).
pub fn detectar_cuadricula(rgb: &[u8], ancho: usize, alto: usize, ancla: &AnclaRitual<'_>) -> Cuadricula {
    let celda = CELDA_POR_ALTO * alto as f32;
    let (cx, y0_est, filas) = match ancla {
        AnclaRitual::Favours(l) => (
            l.x as f32 + l.ancho as f32 * 0.5,
            l.y as f32 + l.alto as f32 * 0.5 + OFFSET_Y_TITULO * alto as f32,
            FILAS,
        ),
        AnclaRitual::Tribute(l) => (
            l.x as f32 + l.ancho as f32 * 0.5 - OFFSET_X_TRIBUTE * alto as f32,
            l.y as f32 + l.alto as f32 * 0.5 + OFFSET_Y_TRIBUTE * alto as f32,
            FILAS,
        ),
        AnclaRitual::Vendedor(l) => (
            l.x as f32 + l.ancho as f32 * 0.5,
            l.y as f32 + l.alto as f32 * 0.5 + OFFSET_Y_VENDEDOR * alto as f32,
            FILAS_VENDEDOR,
        ),
    };
    let x0_est = cx - (COLUMNAS as f32 * 0.5) * celda;

    if rgb.len() != ancho * alto * 3 || ancho < 64 || alto < 64 {
        return Cuadricula { x0: x0_est, y0: y0_est, celda, filas };
    }

    let lum = |x: i32, y: i32| -> f32 {
        if x < 0 || y < 0 || x as usize >= ancho || y as usize >= alto {
            return 0.0;
        }
        let i = (y as usize * ancho + x as usize) * 3;
        (rgb[i] as f32 + rgb[i + 1] as f32 + rgb[i + 2] as f32) / 3.0
    };

    // Escala el margen de búsqueda y el paso lateral con el tamaño de celda (1080p → 4K).
    let max_d = (celda * 0.48).round().max(12.0) as i32;
    let delta = (celda * 0.045).round().clamp(2.0, 5.0) as i32;
    const FRACS: [f32; 3] = [0.25, 0.50, 0.75];

    let buscar_x = |x_base: f32, y_base: f32, rango: i32| -> i32 {
        let mut mejor_dx = 0i32;
        let mut mejor_px = f32::NEG_INFINITY;
        for dx in -rango..=rango {
            let mut score = 0.0f32;
            for col in 0..=COLUMNAS {
                let x = (x_base + col as f32 * celda).round() as i32 + dx;
                for fila in 0..filas {
                    for &frac in &FRACS {
                        let y = (y_base + (fila as f32 + frac) * celda).round() as i32;
                        let diff = lum(x, y) - 0.5 * (lum(x - delta, y) + lum(x + delta, y));
                        // Acota cada cruce para que un borde brillante de un objeto nunca tape las líneas de celda.
                        score += diff.clamp(-30.0, 60.0);
                    }
                }
            }
            if score > mejor_px {
                mejor_px = score;
                mejor_dx = dx;
            }
        }
        mejor_dx
    };

    let buscar_y = |x_base: f32, y_base: f32, rango: i32| -> i32 {
        let mut mejor_dy = 0i32;
        let mut mejor_py = f32::NEG_INFINITY;
        for dy in -rango..=rango {
            let mut score = 0.0f32;
            for fila in 0..=filas {
                let y = (y_base + fila as f32 * celda).round() as i32 + dy;
                for col in 0..COLUMNAS {
                    for &frac in &FRACS {
                        let x = (x_base + (col as f32 + frac) * celda).round() as i32;
                        let diff = lum(x, y) - 0.5 * (lum(x, y - delta) + lum(x, y + delta));
                        score += diff.clamp(-30.0, 60.0);
                    }
                }
            }
            if score > mejor_py {
                mejor_py = score;
                mejor_dy = dy;
            }
        }
        mejor_dy
    };

    let dx1 = buscar_x(x0_est, y0_est, max_d);
    let x1 = x0_est + dx1 as f32;
    let dy1 = buscar_y(x1, y0_est, max_d);
    let y1 = y0_est + dy1 as f32;
    // Segunda pasada corta en X ya con Y exacto para eliminar cualquier cruce accidental con líneas horizontales.
    let dx2 = buscar_x(x1, y1, delta + 2);

    Cuadricula { x0: x1 + dx2 as f32, y0: y1, celda, filas }
}

pub fn celdas_ocupadas(rgb: &[u8], ancho: usize, alto: usize, q: Cuadricula) -> Vec<bool> {
    let mut ocupadas = vec![false; COLUMNAS * q.filas];
    if rgb.len() != ancho * alto * 3 || q.celda < 8.0 {
        return ocupadas;
    }
    let margen = (q.celda * 0.12).max(2.0);
    for fila in 0..q.filas {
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

pub fn remuestrear_cuadricula(rgb: &[u8], ancho: usize, alto: usize, q: Cuadricula) -> Vec<u8> {
    let out_w = COLUMNAS * RES_CELDA;
    let out_h = q.filas * RES_CELDA;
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

pub fn asignar_pilas(lineas: &[Linea], q: Cuadricula, ocupadas: &[bool]) -> Vec<u32> {
    let mut pilas = vec![0u32; COLUMNAS * q.filas];
    if q.celda <= 0.0 {
        return pilas;
    }
    for l in lineas {
        let Some(n) = parsear_pila(&l.texto) else { continue };
        let col = ((l.x as f32 - q.x0) / q.celda).floor() as isize;
        let fila = ((l.y as f32 - q.y0) / q.celda).floor() as isize;
        if col < 0 || fila < 0 || col as usize >= COLUMNAS || fila as usize >= q.filas {
            continue;
        }
        let idx = fila as usize * COLUMNAS + col as usize;
        if !ocupadas.get(idx).copied().unwrap_or(false) {
            continue;
        }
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

/// Firma de la mitad superior de las 12×10 celdas (120 bytes, uno por celda).
/// Las etiquetas de precio se dibujan en el borde inferior de cada objeto, así que la zona superior
/// (`18 %..52 %` vertical) nunca queda tapada por ellas ni por partículas del fondo: en reposo varía
/// < 1, pero al hacer reroll, comprar o cerrar el altar cambian varias celdas de golpe.
pub fn firma_rejilla_ritual(rgb: &[u8], ancho: usize, alto: usize, q: Cuadricula) -> Vec<u8> {
    if rgb.len() != ancho * alto * 3 || q.celda < 8.0 {
        return Vec::new();
    }
    let mut firma = Vec::with_capacity(COLUMNAS * q.filas);
    for fila in 0..q.filas {
        let y0 = ((q.y0 + (fila as f32 + 0.18) * q.celda).round() as isize).clamp(0, alto as isize) as usize;
        let y1 = ((q.y0 + (fila as f32 + 0.52) * q.celda).round() as isize).clamp(0, alto as isize) as usize;
        for col in 0..COLUMNAS {
            let x0 = ((q.x0 + (col as f32 + 0.18) * q.celda).round() as isize).clamp(0, ancho as isize) as usize;
            let x1 = ((q.x0 + (col as f32 + 0.82) * q.celda).round() as isize).clamp(0, ancho as isize) as usize;
            if x1 <= x0 || y1 <= y0 {
                firma.push(0);
                continue;
            }
            let (mut suma, mut n) = (0u32, 0u32);
            for y in (y0..y1).step_by(2) {
                for x in (x0..x1).step_by(2) {
                    let i = (y * ancho + x) * 3;
                    suma += rgb[i] as u32 + rgb[i + 1] as u32 + rgb[i + 2] as u32;
                    n += 3;
                }
            }
            firma.push(if n > 0 { (suma / n) as u8 } else { 0 });
        }
    }
    firma
}

/// Diferencia de brillo medio a partir de la cual una celda ya no enseña lo mismo.
const CAMBIO_CELDA: u8 = 10;
/// Con menos celdas iguales que estas, el parecido con el altar puede ser casualidad.
const MINIMO_CELDAS_IGUALES: usize = 3;

/// true si la cuadrícula de Ritual ha cambiado de contenido (reroll, compra, aplazado o cierre).
pub fn cambio_rejilla_ritual(a: &[u8], b: &[u8]) -> bool {
    if a.is_empty() || a.len() != b.len() {
        return true;
    }
    let mut distintas = 0usize;
    let mut suma = 0u32;
    for (&x, &y) in a.iter().zip(b) {
        let d = x.abs_diff(y);
        suma += d as u32;
        if d >= CAMBIO_CELDA {
            distintas += 1;
        }
    }
    distintas >= 2 || (suma as f32 / a.len() as f32) >= 2.5
}

/// Detecta los marcos reales de objetos únicos/raros a partir de sus esquinas cálidas (`TL` y `BR`).
pub fn detectar_cajas_marco(rgb: &[u8], ancho: usize, alto: usize, q: Cuadricula, ocupadas: &[bool]) -> Vec<CajaMarco> {
    let filas = q.filas;
    let total = COLUMNAS * filas;
    if rgb.len() != ancho * alto * 3 || q.celda < 16.0 || ocupadas.len() != total {
        return Vec::new();
    }
    let d_min = (q.celda * 0.03).round().max(2.0) as i32;
    let d_max = (q.celda * 0.13).round().max(5.0) as i32;
    let d_sum_max = (q.celda * 0.17).round().max(7.0) as i32;

    let mut tl = vec![false; total];
    let mut br = vec![false; total];

    for fila in 0..filas {
        for col in 0..COLUMNAS {
            let idx = fila * COLUMNAS + col;
            if !ocupadas[idx] {
                continue;
            }
            let x_ini = (q.x0 + col as f32 * q.celda).round() as i32;
            let y_ini = (q.y0 + fila as f32 * q.celda).round() as i32;
            let x_fin = (q.x0 + (col + 1) as f32 * q.celda).round() as i32;
            let y_fin = (q.y0 + (fila + 1) as f32 * q.celda).round() as i32;

            let (mut total_tl, mut warm_tl) = (0usize, 0usize);
            let (mut total_br, mut warm_br) = (0usize, 0usize);
            for d1 in d_min..=d_max {
                for d2 in d_min..=d_max {
                    if d1 + d2 > d_sum_max {
                        continue;
                    }
                    let (tx, ty) = (x_ini + d1, y_ini + d2);
                    if tx >= 0 && ty >= 0 && (tx as usize) < ancho && (ty as usize) < alto {
                        let i = (ty as usize * ancho + tx as usize) * 3;
                        let (r, g, b) = (rgb[i], rgb[i + 1], rgb[i + 2]);
                        total_tl += 1;
                        if r >= 130
                            && r >= b.saturating_add(75)
                            && g >= b.saturating_add(8)
                            && (g as f32) >= (r as f32) * 0.30
                            && (r as f32) >= (g as f32) * 1.40
                        {
                            warm_tl += 1;
                        }
                    }
                    let (bx, by) = (x_fin - d1, y_fin - d2);
                    if bx >= 0 && by >= 0 && (bx as usize) < ancho && (by as usize) < alto {
                        let i = (by as usize * ancho + bx as usize) * 3;
                        let (r, g, b) = (rgb[i], rgb[i + 1], rgb[i + 2]);
                        total_br += 1;
                        if r >= 45
                            && r >= b.saturating_add(35)
                            && g >= b.saturating_add(8)
                            && (g as f32) >= (r as f32) * 0.30
                            && (r as f32) >= (g as f32) * 1.60
                        {
                            warm_br += 1;
                        }
                    }
                }
            }
            tl[idx] = total_tl >= 6 && warm_tl * 100 >= total_tl * 70;
            br[idx] = total_br >= 6 && warm_br * 100 >= total_br * 70;
        }
    }

    let mut tl_libre = tl.clone();
    let mut br_libre = br.clone();
    let mut usadas = vec![false; total];
    let mut cajas = Vec::new();

    // 1. Cajas 1×1 con ambas esquinas en la misma celda.
    for fila in 0..filas {
        for col in 0..COLUMNAS {
            let idx = fila * COLUMNAS + col;
            if tl[idx] && br[idx] {
                cajas.push(CajaMarco { col, fila, cw: 1, ch: 1 });
                tl_libre[idx] = false;
                br_libre[idx] = false;
                usadas[idx] = true;
            }
        }
    }

    // 2. Empareja esquinas TL/BR restantes en cajas multi-celda sin solapes.
    loop {
        let mut pares: Vec<(usize, usize, usize, usize)> = Vec::new();
        for f1 in 0..filas {
            for c1 in 0..COLUMNAS {
                if !tl_libre[f1 * COLUMNAS + c1] {
                    continue;
                }
                for f2 in f1..filas.min(f1 + 4) {
                    for c2 in c1..COLUMNAS.min(c1 + 2) {
                        if !br_libre[f2 * COLUMNAS + c2] {
                            continue;
                        }
                        let cw = c2 - c1 + 1;
                        let ch = f2 - f1 + 1;
                        if cw * ch <= 1 {
                            continue;
                        }
                        let mut valido = true;
                        'celdas: for fy in f1..=f2 {
                            for cx in c1..=c2 {
                                let i = fy * COLUMNAS + cx;
                                if !ocupadas[i] || usadas[i] || ((cx != c1 || fy != f1) && tl[i]) || ((cx != c2 || fy != f2) && br[i]) {
                                    valido = false;
                                    break 'celdas;
                                }
                            }
                        }
                        if valido {
                            pares.push((c1, f1, c2, f2));
                        }
                    }
                }
            }
        }
        if pares.is_empty() {
            break;
        }

        let mut cuenta_tl = vec![0usize; total];
        let mut cuenta_br = vec![0usize; total];
        for &(c1, f1, c2, f2) in &pares {
            cuenta_tl[f1 * COLUMNAS + c1] += 1;
            cuenta_br[f2 * COLUMNAS + c2] += 1;
        }
        let unico = pares
            .iter()
            .copied()
            .find(|&(c1, f1, c2, f2)| cuenta_tl[f1 * COLUMNAS + c1] == 1 || cuenta_br[f2 * COLUMNAS + c2] == 1);
        let (c1, f1, c2, f2) = unico.unwrap_or_else(|| {
            *pares
                .iter()
                .min_by_key(|&&(c1, f1, c2, f2)| ((c2 - c1 + 1) * (f2 - f1 + 1), f1, c1, f2, c2))
                .unwrap()
        });

        let cw = c2 - c1 + 1;
        let ch = f2 - f1 + 1;
        cajas.push(CajaMarco { col: c1, fila: f1, cw, ch });
        tl_libre[f1 * COLUMNAS + c1] = false;
        br_libre[f2 * COLUMNAS + c2] = false;
        for fy in f1..=f2 {
            for cx in c1..=c2 {
                usadas[fy * COLUMNAS + cx] = true;
            }
        }
    }

    cajas.sort_by_key(|c| (c.fila, c.col));
    cajas
}

/// Captura y prepara la escena de Ritual (cuadrícula 12×10, ocupadas, pilas, recorte 24×24/celda y firma).
pub fn extraer_escena(rgb: &[u8], ancho: usize, alto: usize) -> Option<(EscenaRitual, Vec<u8>)> {
    let lineas_cab = ocr::leer(rgb, ancho, alto, zona_cabecera(ancho, alto)).ok()?;
    let ancla = es_ventana_ritual(&lineas_cab)?;
    extraer_escena_con_ancla(rgb, ancho, alto, &ancla)
}

/// Captura y prepara la escena del vendedor Nameless Seer («BUY OR SELL», cuadrícula 12×11).
pub fn extraer_escena_vendedor(rgb: &[u8], ancho: usize, alto: usize) -> Option<(EscenaRitual, Vec<u8>)> {
    let zona = zona_cabecera(ancho, alto);
    let lineas_cab = ocr::leer_claro(rgb, ancho, alto, zona).ok()?;
    let ancla = es_ventana_vendedor(&lineas_cab)?;
    extraer_escena_con_ancla(rgb, ancho, alto, &ancla)
}

fn extraer_escena_con_ancla(rgb: &[u8], ancho: usize, alto: usize, ancla: &AnclaRitual<'_>) -> Option<(EscenaRitual, Vec<u8>)> {
    let q = detectar_cuadricula(rgb, ancho, alto, ancla);
    let ocupadas = celdas_ocupadas(rgb, ancho, alto, q);
    if !ocupadas.iter().any(|&o| o) {
        return None;
    }
    let pilas = leer_pilas_ocr(rgb, ancho, alto, q, &ocupadas);
    let mini_rgb = remuestrear_cuadricula(rgb, ancho, alto, q);
    let cajas_marco = detectar_cajas_marco(rgb, ancho, alto, q, &ocupadas);
    let firma = firma_rejilla_ritual(rgb, ancho, alto, q);
    Some((
        EscenaRitual { ancho, alto, cuadricula: q, ocupadas, pilas, mini_rgb, cajas_marco, items: Vec::new() },
        firma,
    ))
}

fn leer_pilas_ocr(rgb: &[u8], ancho: usize, alto: usize, q: Cuadricula, ocupadas: &[bool]) -> Vec<u32> {
    let (mut c_min, mut c_max, mut f_min, mut f_max) = (COLUMNAS, 0usize, q.filas, 0usize);
    for f in 0..q.filas {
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
        return vec![0; COLUMNAS * q.filas];
    }
    let x0 = ((q.x0 + c_min as f32 * q.celda) / ancho as f32).clamp(0.0, 1.0);
    let y0 = ((q.y0 + f_min as f32 * q.celda) / alto as f32).clamp(0.0, 1.0);
    let x1 = ((q.x0 + (c_max + 1) as f32 * q.celda) / ancho as f32).clamp(0.0, 1.0);
    let y1 = ((q.y0 + (f_max + 1) as f32 * q.celda) / alto as f32).clamp(0.0, 1.0);
    match ocr::leer(rgb, ancho, alto, (x0, y0, x1, y1)) {
        Ok(lineas) => asignar_pilas(&lineas, q, ocupadas),
        Err(_) => vec![0; COLUMNAS * q.filas],
    }
}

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

pub fn decodificar_base64(s: &str) -> Option<Vec<u8>> {
    let bytes = s.as_bytes();
    if bytes.is_empty() {
        return Some(Vec::new());
    }
    let mut out = Vec::with_capacity(bytes.len() * 3 / 4);
    let mut buf = 0u32;
    let mut bits = 0u8;
    for &b in bytes {
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            b'=' | b'\r' | b'\n' | b' ' => continue,
            _ => return None,
        };
        buf = (buf << 6) | val as u32;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xFF) as u8);
        }
    }
    Some(out)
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

fn ruta_prototipos(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("ritual-prototipos.json"))
}

#[derive(Serialize, Deserialize)]
struct ArchivoPrototipos {
    v: u32,
    items: Vec<PrototipoGuardado>,
}

pub fn leer_prototipos_disco(app: &AppHandle) -> Vec<PrototipoGuardado> {
    let Ok(ruta) = ruta_prototipos(app) else { return Vec::new() };
    let Ok(txt) = fs::read_to_string(ruta) else { return Vec::new() };
    match serde_json::from_str::<ArchivoPrototipos>(&txt) {
        Ok(a) if a.v == VERSION_PROTOTIPOS => a.items,
        _ => Vec::new(),
    }
}

pub fn guardar_prototipos_disco(app: &AppHandle, protos: &[PrototipoGuardado]) {
    let Ok(ruta) = ruta_prototipos(app) else { return };
    let archivo = ArchivoPrototipos { v: VERSION_PROTOTIPOS, items: protos.to_vec() };
    if let Ok(json) = serde_json::to_string(&archivo) {
        let _ = fs::write(ruta, json);
    }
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

#[tauri::command]
pub async fn ritual_icono(app: AppHandle, url: String) -> Result<String, String> {
    if !url.starts_with("https://web.poecdn.com/") && !url.starts_with("https://assets.poe.ninja/") {
        return Err(tr!("Origen de icono no permitido", "Icon source not allowed"));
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
        return Err(tr!("Caché de firmas demasiado grande", "Signature cache is too large"));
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

    fn crear_rgba(cw: usize, ch: usize, semilla: f32) -> Vec<u8> {
        let (w, h) = (cw * RES_CELDA, ch * RES_CELDA);
        let mut rgba = vec![0u8; w * h * 4];
        for y in 2..h - 2 {
            for x in 2..w - 2 {
                let i = (y * w + x) * 4;
                rgba[i] = (128.0 + 100.0 * (x as f32 * (0.3 + semilla * 0.17) + y as f32 * (0.2 + semilla * 0.11)).sin()) as u8;
                rgba[i + 1] = (128.0 + 100.0 * (y as f32 * (0.4 + semilla * 0.19) - x as f32 * (0.15 + semilla * 0.13)).cos()) as u8;
                rgba[i + 2] = (128.0 + 100.0 * ((x as f32 - y as f32) * (0.25 + semilla * 0.23) + semilla).sin()) as u8;
                rgba[i + 3] = 255;
            }
        }
        rgba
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
        let con_espacio = vec![l("FAVOURS", 768, 191, 127, 25), l("TRI BUTE", 842, 291, 118, 25)];
        assert!(es_ventana_ritual(&con_espacio).is_some());
    }

    #[test]
    fn rechaza_sin_tribute() {
        let lineas = vec![l("FAVOURS", 520, 140, 200, 34), l("INVENTORY", 1500, 60, 200, 30)];
        assert!(es_ventana_ritual(&lineas).is_none());
    }

    #[test]
    fn asigna_pilas_a_su_celda_ocupada() {
        let q = Cuadricula { x0: 100.0, y0: 200.0, celda: 50.0, filas: FILAS };
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        ocupadas[0] = true;
        ocupadas[12] = true;
        let lineas = vec![l("14", 104, 204, 14, 12), l("I", 104, 254, 8, 12), l("99", 154, 204, 14, 12)];
        let pilas = asignar_pilas(&lineas, q, &ocupadas);
        assert_eq!(pilas[0], 14);
        assert_eq!(pilas[12], 1);
        assert_eq!(pilas[1], 0);
    }

    #[test]
    fn base64_ida_y_vuelta() {
        assert_eq!(codificar_base64(b"Man"), "TWFu");
        assert_eq!(decodificar_base64("TWFu").unwrap(), b"Man");
        assert_eq!(decodificar_base64(&codificar_base64(&[0, 1, 127, 255])).unwrap(), vec![0, 1, 127, 255]);
    }

    #[test]
    fn motor_nativo_reconoce_y_aprende_prototipo_por_tooltip() {
        let mut motor = MotorRitual::default();
        let omen_rgba = crear_rgba(1, 1, 2.0);
        let div_rgba = crear_rgba(1, 1, 7.0);
        let casco_rgba = crear_rgba(2, 2, 4.0);

        let entradas = vec![
            EntradaIndice {
                nombre: "Omen of Gambling".into(),
                tipo: "Ritual".into(),
                valor: 0.003,
                icono: "https://assets.poe.ninja/omengamblenogoldcost.webp".into(),
                cw: 1,
                ch: 1,
                rgba_b64: codificar_base64(&omen_rgba),
            },
            EntradaIndice {
                nombre: "Divine Orb".into(),
                tipo: "Currency".into(),
                valor: 1.0,
                icono: "https://assets.poe.ninja/div.webp".into(),
                cw: 1,
                ch: 1,
                rgba_b64: codificar_base64(&div_rgba),
            },
            EntradaIndice {
                nombre: "Alpha Howl".into(),
                tipo: "UniqueArmours".into(),
                valor: 0.5,
                icono: "https://web.poecdn.com/casco.png".into(),
                cw: 2,
                ch: 2,
                rgba_b64: codificar_base64(&casco_rgba),
            },
        ];
        assert_eq!(motor.cargar_indice(entradas, Vec::new()), 3);

        // Construye una escena con Omen al 78 % en (0,0) y casco 2×2 en (1,0).
        let grid_w = COLUMNAS * RES_CELDA;
        let mut mini_rgb = vec![10u8; grid_w * FILAS * RES_CELDA * 3];
        let omen78 = transformar_rgba(&omen_rgba, RES_CELDA, RES_CELDA, 0.78, 0.0, 0.0);
        for y in 0..RES_CELDA {
            for x in 0..RES_CELDA {
                let i4 = (y * RES_CELDA + x) * 4;
                if omen78[i4 + 3] >= 128 {
                    let gi = (y * grid_w + x) * 3;
                    mini_rgb[gi..gi + 3].copy_from_slice(&omen78[i4..i4 + 3]);
                }
            }
        }
        for y in 0..2 * RES_CELDA {
            for x in 0..2 * RES_CELDA {
                let i4 = (y * 2 * RES_CELDA + x) * 4;
                if casco_rgba[i4 + 3] >= 128 {
                    let gi = (y * grid_w + (RES_CELDA + x)) * 3;
                    mini_rgb[gi..gi + 3].copy_from_slice(&casco_rgba[i4..i4 + 3]);
                }
            }
        }
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        ocupadas[0] = true;
        ocupadas[1] = true;
        ocupadas[2] = true;
        ocupadas[COLUMNAS + 1] = true;
        ocupadas[COLUMNAS + 2] = true;

        let escena = EscenaRitual {
            ancho: 1920,
            alto: 1080,
            cuadricula: Cuadricula { x0: 306.0, y0: 266.0, celda: 52.7, filas: FILAS },
            ocupadas,
            pilas: vec![0; COLUMNAS * FILAS],
            mini_rgb,
            cajas_marco: Vec::new(),
            items: Vec::new(),
        };
        let res = motor.procesar_escena(escena);
        assert!(res.indice_listo);
        assert_eq!(res.items.len(), 2);
        assert_eq!(res.items[0].nombre, "Omen of Gambling");
        assert_eq!(res.items[1].nombre, "Alpha Howl");

        // Aprende prototipo desde tooltip sobre la casilla (0, 0) y verifica que se guarda.
        let (_, protos) = motor.resolver_y_aprender(0, 0, &["OMEN OF GAMBLING".into()]).unwrap();
        assert_eq!(protos.unwrap().len(), 1);
    }

    /// Omen de un mismo modelo 3D (`voodooomens1`): dibujo común y chispas propias en una zona distinta para cada uno.
    fn crear_omen_de_grupo(chispas: &[(usize, usize)], tinte: [f32; 3]) -> Vec<u8> {
        let mut rgba = vec![0u8; RES_CELDA * RES_CELDA * 4];
        for y in 2..RES_CELDA - 2 {
            for x in 2..RES_CELDA - 2 {
                let i = (y * RES_CELDA + x) * 4;
                let mut v = 90.0 + 45.0 * (x as f32 * 0.55).sin() * (y as f32 * 0.45).cos();
                if chispas.iter().any(|&(cx, cy)| x.abs_diff(cx) + y.abs_diff(cy) <= 1) {
                    v += 90.0;
                }
                for c in 0..3 {
                    rgba[i + c] = (v * tinte[c]).clamp(0.0, 255.0) as u8;
                }
                rgba[i + 3] = 255;
            }
        }
        rgba
    }

    const CHISPAS_A: &[(usize, usize)] = &[(6, 12), (12, 5), (9, 17)];
    const CHISPAS_B: &[(usize, usize)] = &[(16, 9), (18, 6), (12, 13)];

    fn omen(nombre: &str, color: &str, valor: f64, rgba: &[u8]) -> EntradaIndice {
        EntradaIndice {
            nombre: nombre.into(),
            tipo: "Ritual".into(),
            valor,
            icono: format!("https://assets.poe.ninja/voodooomens1{color}.webp"),
            cw: 1,
            ch: 1,
            rgba_b64: codificar_base64(rgba),
        }
    }

    /// Escena con los iconos dados en la fila 0, a la escala con la que los dibuja el juego y, si se pide, sin color.
    fn escena_con(iconos: &[&[u8]], escala: f32, gris: bool) -> EscenaRitual {
        let grid_w = COLUMNAS * RES_CELDA;
        let mut mini_rgb = vec![10u8; grid_w * FILAS * RES_CELDA * 3];
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        for (col, icono) in iconos.iter().enumerate() {
            ocupadas[col] = true;
            let tr = transformar_rgba(icono, RES_CELDA, RES_CELDA, escala, 0.0, 0.0);
            for y in 0..RES_CELDA {
                for x in 0..RES_CELDA {
                    let i4 = (y * RES_CELDA + x) * 4;
                    if tr[i4 + 3] < 128 {
                        continue;
                    }
                    let gi = (y * grid_w + col * RES_CELDA + x) * 3;
                    let (r, g, b) = (tr[i4] as f32, tr[i4 + 1] as f32, tr[i4 + 2] as f32);
                    let l = (0.299 * r + 0.587 * g + 0.114 * b) as u8;
                    mini_rgb[gi..gi + 3].copy_from_slice(&if gris { [l, l, l] } else { [tr[i4], tr[i4 + 1], tr[i4 + 2]] });
                }
            }
        }
        EscenaRitual {
            ancho: 1920,
            alto: 1080,
            cuadricula: Cuadricula { x0: 306.0, y0: 266.0, celda: 52.7, filas: FILAS },
            ocupadas,
            pilas: vec![0; COLUMNAS * FILAS],
            mini_rgb,
            cajas_marco: Vec::new(),
            items: Vec::new(),
        }
    }

    const ROJO: [f32; 3] = [1.0, 0.6, 0.5];
    const AZUL: [f32; 3] = [0.5, 0.7, 1.0];

    /// Con chispas finas repartidas por el icono, cuántos Omens en gris (300 parejas al azar) salen bien, mal o con «?».
    fn aciertos_en_gris(escala: f32) -> (usize, usize, usize) {
        let mut semilla = 12345u32;
        let mut azar = |n: u32| {
            semilla = semilla.wrapping_mul(1664525).wrapping_add(1013904223);
            ((semilla >> 16) % n) as usize
        };
        let (mut bien, mut mal, mut dudas) = (0, 0, 0);
        for _ in 0..300 {
            let mut chispas = || (0..6).map(|_| (3 + azar(18), 3 + azar(18))).collect::<Vec<_>>();
            let a = crear_omen_de_grupo(&chispas(), ROJO);
            let b = crear_omen_de_grupo(&chispas(), AZUL);
            let mut motor = MotorRitual::default();
            motor.cargar_indice(vec![omen("Omen of Whittling", "red", 2.0, &a), omen("Omen of Refreshment", "blue", 0.01, &b)], Vec::new());
            let res = motor.procesar_escena(escena_con(&[&a, &b], escala, true));
            for (i, nombre) in ["Omen of Whittling", "Omen of Refreshment"].iter().enumerate() {
                match res.items.iter().find(|it| it.col == i) {
                    Some(it) if !it.incierto && it.nombre == *nombre => bien += 1,
                    Some(it) if !it.incierto => mal += 1,
                    _ => dudas += 1,
                }
            }
        }
        (bien, mal, dudas)
    }

    #[test]
    fn omen_en_gris_reducido_se_distingue_por_sus_chispas_sin_pasar_el_raton() {
        for escala in [1.0, 0.78] {
            let (bien, mal, dudas) = aciertos_en_gris(escala);
            println!("escala {escala}: {bien} bien, {mal} mal, {dudas} con «?»");
            assert!(bien >= 590 && mal == 0, "a escala {escala}: {bien} bien, {mal} mal, {dudas} con «?»");
        }
    }

    #[test]
    fn la_memoria_no_pasa_un_precio_viejo_a_otro_omen_tras_un_reroll() {
        let a = crear_omen_de_grupo(CHISPAS_A, ROJO);
        // Mismo dibujo en gris, distinto color: en gris no hay forma de saber cuál es.
        let gemelo = crear_omen_de_grupo(CHISPAS_A, [0.62, 0.70, 0.74]);
        let (x, y, z) = (crear_rgba(1, 1, 2.0), crear_rgba(1, 1, 7.0), crear_rgba(1, 1, 4.0));
        let divisa = |n: &str, r: &[u8]| EntradaIndice {
            tipo: "Currency".into(),
            icono: format!("https://assets.poe.ninja/{n}.webp"),
            ..omen(n, "", 1.0, r)
        };
        let mut motor = MotorRitual::default();
        motor.cargar_indice(
            vec![omen("Omen of Light", "a", 5.0, &a), omen("Omen of Gambling", "b", 0.001, &gemelo), divisa("X Orb", &x), divisa("Y Orb", &y), divisa("Z Orb", &z)],
            Vec::new(),
        );
        // En gris y resuelto con el ratón: al releer el mismo altar se conserva.
        assert!(motor.procesar_escena(escena_con(&[&a, &x, &y], 1.0, true)).items[0].incierto);
        motor.resolver_y_aprender(0, 0, &["OMEN OF LIGHT".into()]).unwrap();
        let mismo = motor.procesar_escena(escena_con(&[&a, &x, &y], 1.0, true));
        assert!(!mismo.items[0].incierto);
        assert_eq!(mismo.items[0].nombre, "Omen of Light");
        // Tras el reroll cambia el resto del altar: lo de antes ya no vale.
        let otro = motor.procesar_escena(escena_con(&[&gemelo, &z, &x], 1.0, true));
        assert!(otro.items[0].incierto, "heredó el precio del altar anterior: {:?}", otro.items[0]);
    }

    #[test]
    fn solo_se_aprende_si_el_altar_leido_sigue_en_pantalla() {
        let (x, y) = (crear_rgba(1, 1, 2.0), crear_rgba(1, 1, 7.0));
        let mut firma = vec![10u8; COLUMNAS * FILAS];
        firma[..6].copy_from_slice(&[60, 90, 120, 70, 100, 80]);
        let mut motor = MotorRitual::default();
        assert!(!motor.sigue_el_altar(&firma), "sin altar leído");
        motor.procesar_captura(escena_con(&[&x, &y, &x, &y, &x, &y], 1.0, false), firma.clone());
        assert!(motor.sigue_el_altar(&firma));
        // El tooltip tapa la mitad de los objetos.
        let mut tapada = firma.clone();
        tapada[..3].fill(12);
        assert!(motor.sigue_el_altar(&tapada));
        // Otra ventana en el mismo sitio (el stash): coinciden las celdas vacías, no los objetos.
        let mut otra = firma.clone();
        otra[..6].copy_from_slice(&[10, 40, 60, 71, 30, 81]);
        assert!(!motor.sigue_el_altar(&otra));
        assert!(!motor.sigue_el_altar(&[]));
        motor.limpiar_escena();
        assert!(!motor.sigue_el_altar(&firma));
    }

    #[test]
    fn un_omen_en_gris_ensenado_con_el_raton_se_reconoce_solo_en_el_siguiente_altar() {
        // Lo que dibuja el juego se parece por igual a los dos iconos del catálogo.
        let (a, b) = (crear_omen_de_grupo(CHISPAS_A, ROJO), crear_omen_de_grupo(CHISPAS_B, AZUL));
        let en_juego = crear_omen_de_grupo(&[(6, 12), (16, 9)], ROJO);
        let catalogo = || vec![omen("Omen of Light", "a", 5.0, &a), omen("Omen of Gambling", "b", 0.001, &b)];
        let mut motor = MotorRitual::default();
        motor.cargar_indice(catalogo(), Vec::new());
        let antes = motor.procesar_escena(escena_con(&[&en_juego], 1.0, true));
        assert!(antes.items[0].incierto);
        assert_eq!((antes.items[0].valor_min, antes.items[0].valor_max), (0.001, 5.0));
        let (_, protos) = motor.resolver_y_aprender(0, 0, &["OMEN OF LIGHT".into()]).unwrap();

        // Sesión nueva: solo queda lo guardado en disco.
        let mut otra = MotorRitual::default();
        otra.cargar_indice(catalogo(), protos.expect("se guarda aunque esté en gris"));
        let despues = otra.procesar_escena(escena_con(&[&en_juego], 1.0, true));
        assert!(!despues.items[0].incierto);
        assert_eq!(despues.items[0].nombre, "Omen of Light");
    }

    #[test]
    fn ensenar_un_omen_no_hace_pasar_por_el_a_su_gemelo_en_gris() {
        let (a, gemelo) = (crear_omen_de_grupo(CHISPAS_A, ROJO), crear_omen_de_grupo(CHISPAS_A, [0.62, 0.70, 0.74]));
        let c = crear_omen_de_grupo(CHISPAS_B, AZUL);
        let mut motor = MotorRitual::default();
        motor.cargar_indice(
            vec![omen("Omen of Light", "a", 5.0, &a), omen("Omen of Gambling", "b", 0.001, &gemelo), omen("Omen of Whittling", "c", 2.0, &c)],
            Vec::new(),
        );
        motor.procesar_escena(escena_con(&[&a], 1.0, true));
        motor.resolver_y_aprender(0, 0, &["OMEN OF LIGHT".into()]).unwrap();
        motor.memoria.clear();
        let res = motor.procesar_escena(escena_con(&[&gemelo], 1.0, true));
        assert!(res.items[0].incierto);
        assert_eq!((res.items[0].valor_min, res.items[0].valor_max), (0.001, 5.0));
    }

    #[test]
    fn dos_objetos_con_el_mismo_icono_y_precio_muy_distinto_quedan_en_duda() {
        let a = crear_rgba(1, 1, 2.0);
        let mut motor = MotorRitual::default();
        let entrada = |n: &str, v: f64| EntradaIndice { tipo: "Currency".into(), icono: "https://assets.poe.ninja/mismo.webp".into(), ..omen(n, "", v, &a) };
        motor.cargar_indice(vec![entrada("Lesser Orb", 0.01), entrada("Perfect Orb", 3.0)], Vec::new());
        let res = motor.procesar_escena(escena_con(&[&a], 1.0, false));
        assert!(res.items[0].incierto);
        assert_eq!((res.items[0].valor_min, res.items[0].valor_max), (0.01, 3.0));
    }

    #[test]
    fn el_tooltip_se_identifica_por_su_titulo_y_no_por_lo_que_menciona_la_descripcion() {
        let mut motor = MotorRitual::default();
        let (a, b) = (crear_rgba(1, 1, 2.0), crear_rgba(1, 1, 7.0));
        let ex = EntradaIndice { tipo: "Currency".into(), icono: "https://assets.poe.ninja/ex.webp".into(), ..omen("Exalted Orb", "", 0.01, &b) };
        motor.cargar_indice(vec![omen("Omen of Greater Exaltation", "a", 1.5, &a), ex], Vec::new());
        motor.procesar_escena(escena_con(&[&a], 1.0, false));
        // El OCR falla dos letras del título y la descripción nombra otro objeto del catálogo.
        let lineas = ["0MEN OF GREATER EXALTATI0N", "While this item is active in your inventory your", "next Exalted Orb will add two random modifiers"];
        let (res, _) = motor.resolver_y_aprender(0, 0, &lineas.map(String::from)).unwrap();
        assert_eq!(res.items[0].nombre, "Omen of Greater Exaltation");
        // Sin título legible no se inventa nada.
        assert!(motor.resolver_y_aprender(0, 0, &lineas[1..].iter().map(|s| s.to_string()).collect::<Vec<_>>()).is_none());
    }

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
        let lineas_cab = ocr::leer(&rgb, w, h, zona_cabecera(w, h)).unwrap_or_default();
        println!("OCR cabecera ({w}x{h}, zona {:?}): {:?}", zona_cabecera(w, h), lineas_cab);
        let (escena, firma) = extraer_escena(&rgb, w, h).expect("no se reconoció Ritual");
        println!(
            "Cuadrícula: x={:.1}, y={:.1}, celda={:.2}, firma={} bytes",
            escena.cuadricula.x0,
            escena.cuadricula.y0,
            escena.cuadricula.celda,
            firma.len()
        );
        assert!(escena.ocupadas.iter().filter(|&&o| o).count() >= 10);
    }

    #[test]
    fn detectar_cuadricula_corrige_desvio_grande_de_ocr_en_1440p() {
        let (ancho, alto) = (1200usize, 1440usize);
        let celda = CELDA_POR_ALTO * alto as f32;
        let (x0_real, y0_real) = (130.0f32, 240.0f32);
        let mut rgb = vec![6u8; ancho * alto * 3];

        // Dibuja líneas de cuadrícula 12×10 realistas (gris ~55 sobre fondo oscuro ~6).
        for col in 0..=COLUMNAS {
            let x = (x0_real + col as f32 * celda).round() as usize;
            let y_ini = y0_real.round() as usize;
            let y_fin = (y0_real + FILAS as f32 * celda).round() as usize;
            for y in y_ini..=y_fin.min(alto - 1) {
                let i = (y * ancho + x) * 3;
                rgb[i..i + 3].copy_from_slice(&[55, 55, 55]);
            }
        }
        for fila in 0..=FILAS {
            let y = (y0_real + fila as f32 * celda).round() as usize;
            let x_ini = x0_real.round() as usize;
            let x_fin = (x0_real + COLUMNAS as f32 * celda).round() as usize;
            for x in x_ini..=x_fin.min(ancho - 1) {
                let i = (y * ancho + x) * 3;
                rgb[i..i + 3].copy_from_slice(&[55, 55, 55]);
            }
        }

        // Ancla «TRIBUTE» intencionadamente desplazada +22 px en X y -18 px en Y.
        let cx_real = x0_real + (COLUMNAS as f32 * 0.5) * celda;
        let lx = (cx_real + OFFSET_X_TRIBUTE * alto as f32 + 22.0 - 80.0).round() as i32;
        let ly = (y0_real - OFFSET_Y_TRIBUTE * alto as f32 - 18.0 - 14.0).round() as i32;
        let linea = l("2.017 TRIBUTE", lx, ly, 160, 28);
        let q = detectar_cuadricula(&rgb, ancho, alto, &AnclaRitual::Tribute(&linea));
        assert!((q.x0 - x0_real).abs() <= 1.0, "x0={} esperaba {}", q.x0, x0_real);
        assert!((q.y0 - y0_real).abs() <= 1.0, "y0={} esperaba {}", q.y0, y0_real);
    }

    #[test]
    fn detectar_cajas_marco_separa_objetos_con_esquinas_calidas() {
        let (ancho, alto) = (1232usize, 1048usize);
        let q = Cuadricula { x0: 160.0, y0: 212.0, celda: 70.25, filas: FILAS };
        let mut rgb = vec![3u8; ancho * alto * 3];
        for px in rgb.chunks_exact_mut(3) {
            px[0] = 3;
            px[1] = 2;
            px[2] = 28;
        }
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        let marcar = |ocupadas: &mut [bool], col: usize, fila: usize, cw: usize, ch: usize| {
            for dy in 0..ch {
                for dx in 0..cw {
                    ocupadas[(fila + dy) * COLUMNAS + (col + dx)] = true;
                }
            }
        };
        let pintar_esquinas = |rgb: &mut [u8], col: usize, fila: usize, cw: usize, ch: usize| {
            let x_ini = (q.x0 + col as f32 * q.celda).round() as usize;
            let y_ini = (q.y0 + fila as f32 * q.celda).round() as usize;
            let x_fin = (q.x0 + (col + cw) as f32 * q.celda).round() as usize;
            let y_fin = (q.y0 + (fila + ch) as f32 * q.celda).round() as usize;
            for d1 in 1..=12 {
                for d2 in 1..=12 {
                    if d1 + d2 <= 16 {
                        let itl = ((y_ini + d2) * ancho + (x_ini + d1)) * 3;
                        rgb[itl..itl + 3].copy_from_slice(&[170, 91, 38]);
                        let ibr = ((y_fin - d2) * ancho + (x_fin - d1)) * 3;
                        rgb[ibr..ibr + 3].copy_from_slice(&[71, 32, 16]);
                    }
                }
            }
        };

        // Celdas ocupadas sin marco (Omens 1×1).
        marcar(&mut ocupadas, 0, 2, 1, 1);
        marcar(&mut ocupadas, 1, 2, 1, 1);
        // Objetos con marco cálido: lanza 1×4, maza 2×3, yelmo 2×2 y objeto 1×1.
        for &(col, fila, cw, ch) in &[(0, 5, 1, 4), (1, 5, 2, 3), (1, 8, 2, 2), (0, 9, 1, 1)] {
            marcar(&mut ocupadas, col, fila, cw, ch);
            pintar_esquinas(&mut rgb, col, fila, cw, ch);
        }

        let cajas = detectar_cajas_marco(&rgb, ancho, alto, q, &ocupadas);
        assert_eq!(
            cajas,
            vec![
                CajaMarco { col: 0, fila: 5, cw: 1, ch: 4 },
                CajaMarco { col: 1, fila: 5, cw: 2, ch: 3 },
                CajaMarco { col: 1, fila: 8, cw: 2, ch: 2 },
                CajaMarco { col: 0, fila: 9, cw: 1, ch: 1 },
            ]
        );
    }

    #[test]
    fn una_caja_1x4_no_se_trocea_en_etiquetas_1x1() {
        let mut motor = MotorRitual::default();
        let omen_a = crear_rgba(1, 1, 2.0);
        let omen_b = crear_rgba(1, 1, 5.0);
        let div_c = crear_rgba(1, 1, 9.0);
        motor.cargar_indice(
            vec![
                EntradaIndice {
                    nombre: "Omen of Light".into(),
                    tipo: "Ritual".into(),
                    valor: 3.71,
                    icono: "https://assets.poe.ninja/omena.webp".into(),
                    cw: 1,
                    ch: 1,
                    rgba_b64: codificar_base64(&omen_a),
                },
                EntradaIndice {
                    nombre: "Omen of Refreshment".into(),
                    tipo: "Ritual".into(),
                    valor: 0.05,
                    icono: "https://assets.poe.ninja/omenb.webp".into(),
                    cw: 1,
                    ch: 1,
                    rgba_b64: codificar_base64(&omen_b),
                },
                EntradaIndice {
                    nombre: "Divine Orb".into(),
                    tipo: "Currency".into(),
                    valor: 1.0,
                    icono: "https://assets.poe.ninja/div.webp".into(),
                    cw: 1,
                    ch: 1,
                    rgba_b64: codificar_base64(&div_c),
                },
            ],
            Vec::new(),
        );

        let grid_w = COLUMNAS * RES_CELDA;
        let mut mini_rgb = vec![10u8; grid_w * FILAS * RES_CELDA * 3];
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        let pintar = |mini_rgb: &mut [u8], ocupadas: &mut [bool], col: usize, fila: usize, rgba: &[u8]| {
            ocupadas[fila * COLUMNAS + col] = true;
            for y in 0..RES_CELDA {
                for x in 0..RES_CELDA {
                    let i4 = (y * RES_CELDA + x) * 4;
                    if rgba[i4 + 3] >= 128 {
                        let gi = ((fila * RES_CELDA + y) * grid_w + (col * RES_CELDA + x)) * 3;
                        mini_rgb[gi..gi + 3].copy_from_slice(&rgba[i4..i4 + 3]);
                    }
                }
            }
        };

        // Omen real fuera de la caja en (0,2) y tres subceldas dentro de la lanza 1×4 (0,5..8).
        pintar(&mut mini_rgb, &mut ocupadas, 0, 2, &omen_a);
        pintar(&mut mini_rgb, &mut ocupadas, 0, 5, &omen_a);
        ocupadas[6 * COLUMNAS] = true;
        pintar(&mut mini_rgb, &mut ocupadas, 0, 7, &omen_b);
        pintar(&mut mini_rgb, &mut ocupadas, 0, 8, &div_c);

        let escena = EscenaRitual {
            ancho: 1920,
            alto: 1080,
            cuadricula: Cuadricula { x0: 306.0, y0: 266.0, celda: 52.7, filas: FILAS },
            ocupadas,
            pilas: vec![0; COLUMNAS * FILAS],
            mini_rgb,
            cajas_marco: vec![CajaMarco { col: 0, fila: 5, cw: 1, ch: 4 }],
            items: Vec::new(),
        };
        let res = motor.procesar_escena(escena);
        assert_eq!(res.items.len(), 1);
        assert_eq!((res.items[0].col, res.items[0].fila), (0, 2));
        assert_eq!(res.items[0].nombre, "Omen of Light");
    }

    #[test]
    fn arma_fina_1x4_desplazada_un_pixel_se_reconoce_como_un_solo_objeto() {
        let mut motor = MotorRitual::default();
        let (w, h) = (RES_CELDA, 4 * RES_CELDA);
        let mut lanza = vec![0u8; w * h * 4];
        for y in 4..h - 4 {
            // Astil estrecho (3 px) y punta arriba con variaciones de brillo para Sobel+gris.
            let cx = if y < 22 { 12usize } else { 12 - (y - 22) / 18 };
            let radio = if y < 20 { 3 } else { 1 };
            for x in cx.saturating_sub(radio)..=(cx + radio).min(w - 2) {
                let i = (y * w + x) * 4;
                let brillo = (130.0 + 70.0 * (y as f32 * 0.45 + x as f32 * 0.7).sin()) as u8;
                lanza[i] = brillo;
                lanza[i + 1] = brillo.saturating_sub(20);
                lanza[i + 2] = brillo.saturating_sub(50);
                lanza[i + 3] = 255;
            }
        }
        let omen = crear_rgba(1, 1, 3.0);
        motor.cargar_indice(
            vec![
                EntradaIndice {
                    nombre: "Spire of Ire".into(),
                    tipo: "UniqueWeapons".into(),
                    valor: 0.4,
                    icono: "https://web.poecdn.com/lanza.png".into(),
                    cw: 1,
                    ch: 4,
                    rgba_b64: codificar_base64(&lanza),
                },
                EntradaIndice {
                    nombre: "Omen of Gambling".into(),
                    tipo: "Ritual".into(),
                    valor: 3.71,
                    icono: "https://assets.poe.ninja/omen.webp".into(),
                    cw: 1,
                    ch: 1,
                    rgba_b64: codificar_base64(&omen),
                },
            ],
            Vec::new(),
        );

        let grid_w = COLUMNAS * RES_CELDA;
        let mut mini_rgb = vec![10u8; grid_w * FILAS * RES_CELDA * 3];
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        for f in 5..9 {
            ocupadas[f * COLUMNAS] = true;
        }
        // Dibuja la lanza desplazada +1 px en horizontal dentro de (0, 5..8).
        for y in 0..h {
            for x in 0..w - 1 {
                let i4 = (y * w + x) * 4;
                if lanza[i4 + 3] >= 128 {
                    let gi = ((5 * RES_CELDA + y) * grid_w + (x + 1)) * 3;
                    mini_rgb[gi..gi + 3].copy_from_slice(&lanza[i4..i4 + 3]);
                }
            }
        }

        let escena = EscenaRitual {
            ancho: 1920,
            alto: 1080,
            cuadricula: Cuadricula { x0: 306.0, y0: 266.0, celda: 52.7, filas: FILAS },
            ocupadas,
            pilas: vec![0; COLUMNAS * FILAS],
            mini_rgb,
            cajas_marco: vec![CajaMarco { col: 0, fila: 5, cw: 1, ch: 4 }],
            items: Vec::new(),
        };
        let res = motor.procesar_escena(escena);
        assert_eq!(res.items.len(), 1);
        assert_eq!(res.items[0].nombre, "Spire of Ire");
        assert_eq!((res.items[0].col, res.items[0].fila, res.items[0].cw, res.items[0].ch), (0, 5, 1, 4));
    }

    #[test]
    fn resolver_y_aprender_funciona_en_objeto_multicelda_con_marco() {
        let mut motor = MotorRitual::default();
        let lanza = crear_rgba(1, 4, 6.0);
        motor.cargar_indice(
            vec![EntradaIndice {
                nombre: "Spire of Ire".into(),
                tipo: "UniqueWeapons".into(),
                valor: 0.4,
                icono: "https://web.poecdn.com/lanza.png".into(),
                cw: 1,
                ch: 4,
                rgba_b64: codificar_base64(&lanza),
            }],
            Vec::new(),
        );

        let grid_w = COLUMNAS * RES_CELDA;
        let mini_rgb = vec![20u8; grid_w * FILAS * RES_CELDA * 3];
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        for f in 5..9 {
            ocupadas[f * COLUMNAS] = true;
        }
        let escena = EscenaRitual {
            ancho: 1920,
            alto: 1080,
            cuadricula: Cuadricula { x0: 306.0, y0: 266.0, celda: 52.7, filas: FILAS },
            ocupadas,
            pilas: vec![0; COLUMNAS * FILAS],
            mini_rgb,
            cajas_marco: vec![CajaMarco { col: 0, fila: 5, cw: 1, ch: 4 }],
            items: Vec::new(),
        };
        let inicial = motor.procesar_escena(escena);
        assert!(inicial.items.is_empty());

        // Pasar el ratón sobre cualquier celda intermedia (0,7) resuelve la caja 1×4 completa.
        let (res, protos) = motor.resolver_y_aprender(0, 7, &["SPIRE OF IRE".into()]).unwrap();
        assert_eq!(res.items.len(), 1);
        assert_eq!((res.items[0].col, res.items[0].fila, res.items[0].cw, res.items[0].ch), (0, 5, 1, 4));
        assert_eq!(res.items[0].nombre, "Spire of Ire");
        let protos = protos.unwrap();
        assert_eq!(protos.len(), 1);
        assert_eq!((protos[0].cw, protos[0].ch), (1, 4));
    }

    #[test]
    fn arte_marron_en_esquina_no_rompe_el_marco_de_la_armadura_contigua() {
        let (ancho, alto) = (2000usize, 1123usize);
        let q = Cuadricula { x0: 318.0, y0: 277.0, celda: 55.0, filas: FILAS };
        let mut rgb = vec![0u8; ancho * alto * 3];
        for px in rgb.chunks_exact_mut(3) {
            px[0] = 3;
            px[1] = 2;
            px[2] = 28;
        }
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        let marcar = |ocupadas: &mut [bool], col: usize, fila: usize, cw: usize, ch: usize| {
            for dy in 0..ch {
                for dx in 0..cw {
                    ocupadas[(fila + dy) * COLUMNAS + (col + dx)] = true;
                }
            }
        };
        let pintar_esquinas = |rgb: &mut [u8], col: usize, fila: usize, cw: usize, ch: usize| {
            let x_ini = (q.x0 + col as f32 * q.celda).round() as usize;
            let y_ini = (q.y0 + fila as f32 * q.celda).round() as usize;
            let x_fin = (q.x0 + (col + cw) as f32 * q.celda).round() as usize;
            let y_fin = (q.y0 + (fila + ch) as f32 * q.celda).round() as usize;
            for d1 in 1..=10 {
                for d2 in 1..=10 {
                    if d1 + d2 <= 13 {
                        let itl = ((y_ini + d2) * ancho + (x_ini + d1)) * 3;
                        rgb[itl..itl + 3].copy_from_slice(&[180, 104, 50]);
                        let ibr = ((y_fin - d2) * ancho + (x_fin - d1)) * 3;
                        rgb[ibr..ibr + 3].copy_from_slice(&[66, 28, 12]);
                    }
                }
            }
        };

        // Armadura 2×3 en (0,5..7) junto a bastón 2×4 en (2,3..6).
        marcar(&mut ocupadas, 0, 5, 2, 3);
        pintar_esquinas(&mut rgb, 0, 5, 2, 3);
        marcar(&mut ocupadas, 2, 3, 2, 4);
        pintar_esquinas(&mut rgb, 2, 3, 2, 4);

        // Arte marrón del bastón cruzando la esquina BR de su propia celda (2,3) (RGB ≈ 80,66,52).
        let x_fin = (q.x0 + 3.0 * q.celda).round() as usize;
        let y_fin = (q.y0 + 4.0 * q.celda).round() as usize;
        for d1 in 2..=7 {
            for d2 in 2..=7 {
                if d1 + d2 <= 9 {
                    let i = ((y_fin - d2) * ancho + (x_fin - d1)) * 3;
                    rgb[i..i + 3].copy_from_slice(&[80, 66, 52]);
                }
            }
        }

        let cajas = detectar_cajas_marco(&rgb, ancho, alto, q, &ocupadas);
        assert_eq!(
            cajas,
            vec![
                CajaMarco { col: 2, fila: 3, cw: 2, ch: 4 },
                CajaMarco { col: 0, fila: 5, cw: 2, ch: 3 },
            ]
        );
    }

    #[test]
    fn detecta_cabecera_vendedor_buy_or_sell() {
        let ok = vec![l("BUY OR SELL", 560, 189, 200, 44)];
        assert!(matches!(es_ventana_vendedor(&ok), Some(AnclaRitual::Vendedor(_))));

        let con_error_ocr = vec![l("BUY 0R SEIL", 560, 189, 200, 44)];
        assert!(matches!(es_ventana_vendedor(&con_error_ocr), Some(AnclaRitual::Vendedor(_))));

        let otra = vec![l("FAVOURS", 520, 140, 200, 34), l("INVENTORY", 1500, 60, 200, 30)];
        assert!(es_ventana_vendedor(&otra).is_none());
    }

    #[test]
    fn detectar_cuadricula_vendedor_afina_12x11() {
        let (ancho, alto) = (2000usize, 1123usize);
        let celda = CELDA_POR_ALTO * alto as f32;
        let x0_real = 325.0f32;
        let y0_real = 288.0f32;
        let mut rgb = vec![12u8; ancho * alto * 3];

        for col in 0..=COLUMNAS {
            let x = (x0_real + col as f32 * celda).round() as usize;
            let y_ini = y0_real.round() as usize;
            let y_fin = (y0_real + FILAS_VENDEDOR as f32 * celda).round() as usize;
            for y in y_ini..=y_fin {
                let i = (y * ancho + x) * 3;
                rgb[i..i + 3].copy_from_slice(&[80, 80, 80]);
            }
        }
        for fila in 0..=FILAS_VENDEDOR {
            let y = (y0_real + fila as f32 * celda).round() as usize;
            let x_ini = x0_real.round() as usize;
            let x_fin = (x0_real + COLUMNAS as f32 * celda).round() as usize;
            for x in x_ini..=x_fin {
                let i = (y * ancho + x) * 3;
                rgb[i..i + 3].copy_from_slice(&[80, 80, 80]);
            }
        }

        let linea = l("BUY OR SELL", 560, 189, 200, 44);
        let q = detectar_cuadricula(&rgb, ancho, alto, &AnclaRitual::Vendedor(&linea));
        assert_eq!(q.filas, FILAS_VENDEDOR);
        assert!((q.x0 - x0_real).abs() <= 1.5, "x0={} esperado={}", q.x0, x0_real);
        assert!((q.y0 - y0_real).abs() <= 1.5, "y0={} esperado={}", q.y0, y0_real);
    }

    #[test]
    fn arma_1x4_con_fondo_rojo_no_crea_esquinas_falsas_ni_se_penaliza_por_color() {
        let (ancho, alto) = (1232usize, 1048usize);
        let q = Cuadricula { x0: 160.0, y0: 212.0, celda: 70.25, filas: FILAS };
        let mut rgb = vec![0u8; ancho * alto * 3];
        for px in rgb.chunks_exact_mut(3) {
            px.copy_from_slice(&[3, 2, 28]);
        }
        // Columna 2, filas 0..4: fondo rojo oscuro de objeto no equipable [48, 3, 4].
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        for fila in 0..4 {
            ocupadas[fila * COLUMNAS + 2] = true;
            let x0 = (q.x0 + 2.0 * q.celda).round() as usize;
            let y0 = (q.y0 + fila as f32 * q.celda).round() as usize;
            let x1 = (q.x0 + 3.0 * q.celda).round() as usize;
            let y1 = (q.y0 + (fila + 1) as f32 * q.celda).round() as usize;
            for y in y0..y1 {
                for x in x0..x1 {
                    let i = (y * ancho + x) * 3;
                    rgb[i..i + 3].copy_from_slice(&[48, 3, 4]);
                }
            }
        }
        // El fondo rojo oscuro nunca debe disparar esquinas BR doradas falsas.
        assert!(detectar_cajas_marco(&rgb, ancho, alto, q, &ocupadas).is_empty());

        // Un arma 1×4 con icono azulado/plateado en poe.ninja debe reconocerse sobre fondo rojo con tinte rojo.
        let mut motor = MotorRitual::default();
        let w = RES_CELDA;
        let h = 4 * RES_CELDA;
        let mut baston = vec![0u8; w * h * 4];
        for y in 4..h - 4 {
            for x in 8..16 {
                let i4 = (y * w + x) * 4;
                let v = if y < 24 && (x < 10 || x > 13) { 210u8 } else { 150u8 };
                baston[i4] = (v as f32 * 0.6) as u8;
                baston[i4 + 1] = (v as f32 * 0.8) as u8;
                baston[i4 + 2] = v;
                baston[i4 + 3] = 255;
            }
        }
        motor.cargar_indice(
            vec![EntradaIndice {
                nombre: "The Whispering Ice".into(),
                tipo: "UniqueWeapons".into(),
                valor: 0.04,
                icono: "https://web.poecdn.com/whispering.png".into(),
                cw: 1,
                ch: 4,
                rgba_b64: codificar_base64(&baston),
            }],
            Vec::new(),
        );

        let grid_w = COLUMNAS * RES_CELDA;
        let mut mini_rgb = vec![0u8; grid_w * FILAS * RES_CELDA * 3];
        for px in mini_rgb.chunks_exact_mut(3) {
            px.copy_from_slice(&[3, 2, 28]);
        }
        for y in 0..h {
            for x in 0..w {
                let i4 = (y * w + x) * 4;
                let dst = (y * grid_w + (2 * RES_CELDA + x)) * 3;
                if baston[i4 + 3] > 0 {
                    // Tinte rojo + atenuado que aplica PoE2 sobre un arma no equipable.
                    mini_rgb[dst] = (44.0 + baston[i4] as f32 * 0.65).min(255.0) as u8;
                    mini_rgb[dst + 1] = (3.0 + baston[i4 + 1] as f32 * 0.45).min(255.0) as u8;
                    mini_rgb[dst + 2] = (4.0 + baston[i4 + 2] as f32 * 0.45).min(255.0) as u8;
                } else {
                    mini_rgb[dst..dst + 3].copy_from_slice(&[44, 3, 4]);
                }
            }
        }
        let escena = EscenaRitual {
            ancho,
            alto,
            cuadricula: q,
            ocupadas,
            pilas: vec![0; COLUMNAS * FILAS],
            mini_rgb,
            cajas_marco: Vec::new(),
            items: Vec::new(),
        };
        let res = motor.procesar_escena(escena);
        assert_eq!(res.items.len(), 1);
        assert_eq!(res.items[0].nombre, "The Whispering Ice");
        assert_eq!((res.items[0].col, res.items[0].fila, res.items[0].cw, res.items[0].ch), (2, 0, 1, 4));
    }

    #[test]
    fn armadura_dorada_2x3_no_genera_falsas_esquinas_interiores() {
        let (ancho, alto) = (1406usize, 1407usize);
        let q = Cuadricula { x0: 233.0, y0: 355.0, celda: 70.25, filas: FILAS };
        let mut rgb = vec![0u8; ancho * alto * 3];
        for px in rgb.chunks_exact_mut(3) {
            px[0] = 3;
            px[1] = 2;
            px[2] = 28;
        }
        let mut ocupadas = vec![false; COLUMNAS * FILAS];
        for f in 0..3 {
            for c in 2..4 {
                ocupadas[f * COLUMNAS + c] = true;
            }
        }
        let x_ini = (q.x0 + 2.0 * q.celda).round() as usize;
        let y_ini = q.y0.round() as usize;
        let x_fin = (q.x0 + 4.0 * q.celda).round() as usize;
        let y_fin = (q.y0 + 3.0 * q.celda).round() as usize;
        for d1 in 1..=12 {
            for d2 in 1..=12 {
                if d1 + d2 <= 16 {
                    let itl = ((y_ini + d2) * ancho + (x_ini + d1)) * 3;
                    rgb[itl..itl + 3].copy_from_slice(&[171, 90, 35]);
                    let ibr = ((y_fin - d2) * ancho + (x_fin - d1)) * 3;
                    rgb[ibr..ibr + 3].copy_from_slice(&[69, 33, 14]);
                }
            }
        }
        // Arte dorado de la propia armadura cruzando el centro: BR de (2,0) y TL de (3,1).
        let x_mid = (q.x0 + 3.0 * q.celda).round() as usize;
        let y_mid = (q.y0 + 1.0 * q.celda).round() as usize;
        for d1 in 2..=9 {
            for d2 in 2..=9 {
                if d1 + d2 <= 12 {
                    let i_br = ((y_mid - d2) * ancho + (x_mid - d1)) * 3;
                    rgb[i_br..i_br + 3].copy_from_slice(&[83, 65, 39]);
                    let i_tl = ((y_mid + d2) * ancho + (x_mid + d1)) * 3;
                    rgb[i_tl..i_tl + 3].copy_from_slice(&[133, 114, 73]);
                }
            }
        }

        let cajas = detectar_cajas_marco(&rgb, ancho, alto, q, &ocupadas);
        assert_eq!(cajas, vec![CajaMarco { col: 2, fila: 0, cw: 2, ch: 3 }]);
    }

    #[test]
    fn resolver_y_aprender_descubre_multicelda_sin_marco() {
        let mut motor = MotorRitual::default();
        let pechera = crear_rgba(2, 3, 5.0);
        motor.cargar_indice(
            vec![EntradaIndice {
                nombre: "Gloomform".into(),
                tipo: "UniqueArmours".into(),
                valor: 0.0025,
                icono: "https://web.poecdn.com/GatheringGloom.png".into(),
                cw: 2,
                ch: 3,
                rgba_b64: codificar_base64(&pechera),
            }],
            Vec::new(),
        );

        let grid_w = COLUMNAS * RES_CELDA;
        let mini_rgb = vec![20u8; grid_w * FILAS_VENDEDOR * RES_CELDA * 3];
        let mut ocupadas = vec![false; COLUMNAS * FILAS_VENDEDOR];
        for f in 7..10 {
            for c in 0..2 {
                ocupadas[f * COLUMNAS + c] = true;
            }
        }
        let escena = EscenaRitual {
            ancho: 2000,
            alto: 1123,
            cuadricula: Cuadricula { x0: 323.0, y0: 287.0, celda: 54.8, filas: FILAS_VENDEDOR },
            ocupadas,
            pilas: vec![0; COLUMNAS * FILAS_VENDEDOR],
            mini_rgb,
            cajas_marco: Vec::new(),
            items: Vec::new(),
        };
        motor.ultima = Some(escena);

        let (res, _) = motor
            .resolver_y_aprender(1, 8, &["Gloomform".into(), "Waxed Jacket".into()])
            .expect("debe descubrir la pechera 2x3 aunque no tenga CajaMarco");
        assert_eq!(res.items.len(), 1);
        assert_eq!(res.items[0].nombre, "Gloomform");
        assert_eq!((res.items[0].col, res.items[0].fila, res.items[0].cw, res.items[0].ch), (0, 7, 2, 3));
    }

    #[test]
    fn detectar_cajas_marco_acepta_esquina_tl_al_70_por_ciento() {
        let (ancho, alto) = (1000, 900);
        let q = Cuadricula { x0: 100.0, y0: 100.0, celda: 55.0, filas: FILAS_VENDEDOR };
        let mut rgb = vec![10u8; ancho * alto * 3];
        let mut ocupadas = vec![false; COLUMNAS * FILAS_VENDEDOR];
        for f in 7..10 {
            for c in 0..2 {
                ocupadas[f * COLUMNAS + c] = true;
            }
        }
        let x_ini = q.x0.round() as usize;
        let y_ini = (q.y0 + 7.0 * q.celda).round() as usize;
        let x_fin = (q.x0 + 2.0 * q.celda).round() as usize;
        let y_fin = (q.y0 + 10.0 * q.celda).round() as usize;
        // Con celda 55: d_min=2, d_max=7, d_sum_max=9 -> 21 píxeles. Pintamos 15 cálidos (71.4%).
        let mut pintados = 0usize;
        for d1 in 2..=7 {
            for d2 in 2..=7 {
                if d1 + d2 > 9 {
                    continue;
                }
                if pintados < 15 {
                    let itl = ((y_ini + d2) * ancho + (x_ini + d1)) * 3;
                    rgb[itl..itl + 3].copy_from_slice(&[165, 88, 34]);
                    pintados += 1;
                }
                let ibr = ((y_fin - d2) * ancho + (x_fin - d1)) * 3;
                rgb[ibr..ibr + 3].copy_from_slice(&[69, 33, 14]);
            }
        }

        let cajas = detectar_cajas_marco(&rgb, ancho, alto, q, &ocupadas);
        assert_eq!(cajas, vec![CajaMarco { col: 0, fila: 7, cw: 2, ch: 3 }]);
    }
}
