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
pub const RES_CELDA: usize = 24;

/// Tamaño de cada celda en proporción al alto de la ventana del juego (calibrado en 1080p y 1440p).
const CELDA_POR_ALTO: f32 = 0.04881;
/// Distancia vertical desde el centro de «FAVOURS» hasta el borde superior de la cuadrícula.
const OFFSET_Y_TITULO: f32 = 0.1033;
/// Distancia vertical desde el centro de «N TRIBUTE» hasta el borde superior de la cuadrícula.
const OFFSET_Y_TRIBUTE: f32 = 0.03475;
/// Desplazamiento horizontal del texto «N TRIBUTE» respecto al centro del altar (por el icono a su izquierda).
const OFFSET_X_TRIBUTE: f32 = 0.0297;

const PESO_GRIS: f32 = 0.70;
const PESO_BORDES: f32 = 0.30;
const PESO_PENALIZACION_COLOR: f32 = 0.45;
const SATURACION_MIN_COLOR: f32 = 0.10;
const MIN_PIXELES_COLOR: usize = 12;
const SUMA_OSCURA_COLOR: f32 = 100.0;
const ALFA_VISIBLE: u8 = 80;
const SCORE_MIN_1X1: f32 = 0.42;
const MARGEN_MIN_1X1: f32 = 0.03;
const SCORE_MIN_MULTI: f32 = 0.55;
const MARGEN_MIN_MULTI: f32 = 0.10;
const SCORE_MIN_APRENDIDO: f32 = 0.80;
const MARGEN_MIN_APRENDIDO: f32 = 0.04;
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
const VARIANTES_UNICA: &[(f32, f32, f32)] = &[(1.0, 0.0, 0.0)];

#[derive(Clone, Copy, Debug)]
pub struct Cuadricula {
    pub x0: f32,
    pub y0: f32,
    pub celda: f32,
}

#[derive(Clone, Debug)]
pub enum AnclaRitual<'a> {
    Favours(&'a Linea),
    Tribute(&'a Linea),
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

/// Datos mínimos de una captura de Ritual (sin enviar píxeles a JS).
#[derive(Clone)]
pub struct EscenaRitual {
    pub ancho: usize,
    pub alto: usize,
    pub cuadricula: Cuadricula,
    pub ocupadas: Vec<bool>,
    pub pilas: Vec<u32>,
    pub mini_rgb: Vec<u8>,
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
    /// Luminancia base (escala 1.0) para el discriminador de chispas de grupos de Omens.
    gray_base: Vec<f32>,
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
}

/// Motor nativo de reconocimiento de Ritual: mantiene el índice precompilado, los prototipos aprendidos,
/// la memoria de celdas del altar abierto y la última escena capturada.
#[derive(Default)]
pub struct MotorRitual {
    items: Vec<ItemIndice>,
    por_tamano: Vec<((usize, usize), Vec<Referencia>)>,
    grupos_omen: HashMap<String, Vec<usize>>,
    prototipos: Vec<PrototipoGuardado>,
    memoria: HashMap<(usize, usize), CeldaMemorizada>,
    ultima: Option<EscenaRitual>,
}

impl MotorRitual {
    pub fn listo(&self) -> bool {
        !self.items.is_empty()
    }

    pub fn ultima_cuadricula(&self) -> Option<(f32, f32, f32, Vec<bool>)> {
        self.ultima
            .as_ref()
            .map(|u| (u.cuadricula.x0, u.cuadricula.y0, u.cuadricula.celda, u.ocupadas.clone()))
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
    }

    /// Carga el catálogo de poe.ninja + los prototipos reales guardados en disco y precompila todas
    /// las variantes en memoria una sola vez.
    pub fn cargar_indice(&mut self, entradas: Vec<EntradaIndice>, prototipos_disco: Vec<PrototipoGuardado>) -> usize {
        self.items.clear();
        self.grupos_omen.clear();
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
            let gray_base = luminancia_premultiplicada(&rgba, w * h);
            let idx = self.items.len();
            por_nombre.insert(ent.nombre.to_ascii_lowercase(), idx);
            if let Some(ref g) = grupo_omen {
                self.grupos_omen.entry(g.clone()).or_default().push(idx);
            }

            let variantes = if ent.tipo == "Ritual" {
                VARIANTES_OMEN
            } else if ent.cw == 1 && ent.ch == 1 && matches!(ent.tipo.as_str(), "Currency" | "Fragments" | "Runes" | "Essences" | "SoulCores") {
                VARIANTES_CURRENCY
            } else {
                VARIANTES_UNICA
            };

            let lista = mapa_tam.entry((ent.cw, ent.ch)).or_default();
            for &(scale, sx, sy) in variantes {
                let tr = transformar_rgba(&rgba, w, h, scale, sx, sy);
                lista.push(compilar_rgba(idx, ent.cw, ent.ch, &tr));
            }

            self.items.push(ItemIndice {
                nombre: ent.nombre,
                tipo: ent.tipo,
                valor: ent.valor,
                icono: ent.icono,
                cw: ent.cw,
                ch: ent.ch,
                grupo_omen,
                gray_base,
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
        let normalizadas: Vec<String> = lineas_tooltip
            .iter()
            .map(|l| normalizar_texto(l))
            .filter(|s| !s.is_empty())
            .collect();
        if normalizadas.is_empty() {
            return None;
        }
        let unido = normalizadas.join(" ");

        // 1. Coincidencia exacta por nombre completo (más largo primero).
        let mut orden: Vec<usize> = (0..self.items.len()).collect();
        orden.sort_by(|&a, &b| self.items[b].nombre.len().cmp(&self.items[a].nombre.len()));
        let idx_item = orden
            .iter()
            .copied()
            .find(|&i| {
                let n = normalizar_texto(&self.items[i].nombre);
                n.len() >= 4 && (normalizadas.iter().any(|l| l.contains(&n)) || unido.contains(&n))
            })
            // 2. Tolerancia a pequeños fallos de OCR en la fuente Fontin (p. ej. 1/I, 0/O, falta una letra).
            .or_else(|| {
                let mut mejor: Option<(usize, usize)> = None;
                for &i in &orden {
                    let n = normalizar_texto(&self.items[i].nombre);
                    if n.len() < 6 {
                        continue;
                    }
                    let max_d = if n.len() >= 10 { 2 } else { 1 };
                    for l in &normalizadas {
                        if l.len().abs_diff(n.len()) > max_d {
                            continue;
                        }
                        let d = distancia(l, &n);
                        if d <= max_d && mejor.is_none_or(|(_, bd)| d < bd) {
                            mejor = Some((i, d));
                        }
                    }
                }
                mejor.map(|(i, _)| i)
            })?;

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
                puntuacion: 1.0,
                x: it_prev.x,
                y: it_prev.y,
                ancho: it_prev.ancho,
                alto: it_prev.alto,
            };
            escena.items[pos] = nuevo.clone();
            (ya_igual, nuevo)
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
                puntuacion: 1.0,
                x: (escena.cuadricula.x0 + col as f32 * escena.cuadricula.celda).round() as i32,
                y: (escena.cuadricula.y0 + fila as f32 * escena.cuadricula.celda).round() as i32,
                ancho: escena.cuadricula.celda.round() as i32,
                alto: escena.cuadricula.celda.round() as i32,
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
            CeldaMemorizada { cw: resuelto.cw, ch: resuelto.ch, gray: roi.gray, item: resuelto.clone() },
        );

        let mut guardar_protos = None;
        let es_grupo_gris = info.grupo_omen.is_some()
            && resuelto.cw == 1
            && resuelto.ch == 1
            && celda_es_gris(&escena.mini_rgb, COLUMNAS * RES_CELDA, resuelto.col, resuelto.fila);

        // No guardamos un prototipo en gris de un Omen de grupo (para no contaminar otros colores del grupo),
        // pero sí aprendemos cualquier otro ítem o cualquier Omen visto en color.
        if !es_grupo_gris && resuelto.cw == info.cw && resuelto.ch == info.ch {
            let rgb_b64 = codificar_base64(&recorte_rgb);
            let existentes = self
                .prototipos
                .iter()
                .filter(|p| p.nombre.eq_ignore_ascii_case(&info.nombre) && p.cw == resuelto.cw && p.ch == resuelto.ch)
                .count();
            if existentes < 2 {
                let nuevo = PrototipoGuardado {
                    nombre: info.nombre.clone(),
                    cw: resuelto.cw,
                    ch: resuelto.ch,
                    rgb_b64,
                };
                self.prototipos.push(nuevo);
                if self.prototipos.len() > MAX_PROTOTIPOS {
                    self.prototipos.remove(0);
                }
                let ref_nueva = compilar_prototipo_rgb(idx_item, resuelto.cw, resuelto.ch, &recorte_rgb);
                if let Some((_, lista)) = self.por_tamano.iter_mut().find(|(k, _)| *k == (resuelto.cw, resuelto.ch)) {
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

    fn identificar(&self, escena: &EscenaRitual) -> Vec<ItemDetectado> {
        let grid_w = COLUMNAS * RES_CELDA;
        let todas_ocupadas = |c0: usize, f0: usize, cw: usize, ch: usize| -> bool {
            if c0 + cw > COLUMNAS || f0 + ch > FILAS {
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

        // Prepara todas las tareas independientes (col, fila, idx_tamano).
        let mut tareas: Vec<(usize, usize, usize)> = Vec::new();
        for fila in 0..FILAS {
            for col in 0..COLUMNAS {
                if !escena.ocupadas[fila * COLUMNAS + col] {
                    continue;
                }
                for (t_idx, ((cw, ch), _)) in self.por_tamano.iter().enumerate() {
                    if todas_ocupadas(col, fila, *cw, *ch) {
                        tareas.push((col, fila, t_idx));
                    }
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
                    for &(col, fila, t_idx) in lote {
                        if let Some(p) = self.proponer(escena, grid_w, col, fila, t_idx) {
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

        let mut usadas = [false; COLUMNAS * FILAS];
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
                let mut incierto = false;

                if p.cw == 1 && p.ch == 1 && !p.por_prototipo {
                    if let Some(ref grupo) = self.items[idx_ganador].grupo_omen {
                        if celda_es_gris(&escena.mini_rgb, grid_w, p.col, p.fila) {
                            let roi_rgb = extraer_sub_rgb(&escena.mini_rgb, grid_w, p.col, p.fila, 1, 1);
                            let roi = describir_rgb(&roi_rgb, RES_CELDA, RES_CELDA);
                            if let Some(claro) = self.desempatar_grupo_omen(&roi, grupo) {
                                idx_ganador = claro;
                            } else {
                                incierto = true;
                            }
                        }
                    } else if p.margen < MARGEN_MIN_1X1 {
                        if let Some(v2) = p.segundo_valor {
                            let v1 = self.items[idx_ganador].valor;
                            let min_v = v1.min(v2);
                            let max_v = v1.max(v2);
                            if max_v > (min_v * 2.5).max(0.1) {
                                incierto = true;
                            }
                        }
                    }
                }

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
                    puntuacion: p.score,
                    x: (escena.cuadricula.x0 + p.col as f32 * escena.cuadricula.celda).round() as i32,
                    y: (escena.cuadricula.y0 + p.fila as f32 * escena.cuadricula.celda).round() as i32,
                    ancho: (p.cw as f32 * escena.cuadricula.celda).round() as i32,
                    alto: (p.ch as f32 * escena.cuadricula.celda).round() as i32,
                }
            })
            .collect()
    }

    fn proponer(&self, escena: &EscenaRitual, grid_w: usize, col: usize, fila: usize, t_idx: usize) -> Option<Propuesta> {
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
        if es_multi {
            if s1 < SCORE_MIN_MULTI || margen < MARGEN_MIN_MULTI {
                return None;
            }
        } else if s1 < SCORE_MIN_1X1 {
            return None;
        }

        Some(Propuesta {
            col,
            fila,
            cw: *cw,
            ch: *ch,
            idx_item: idx1,
            score: s1,
            margen,
            segundo_valor: segundo.map(|(i, _, _)| self.items[*i].valor),
            por_prototipo: por_proto,
        })
    }

    fn desempatar_grupo_omen(&self, roi: &DescriptorRoi, grupo: &str) -> Option<usize> {
        let miembros = self.grupos_omen.get(grupo)?;
        if miembros.len() < 2 {
            return miembros.first().copied();
        }
        let n = RES_CELDA * RES_CELDA;
        let mut diff_mask = vec![0.0f32; n];
        let mut activos = 0usize;
        for y in 1..RES_CELDA - 1 {
            for x in 1..RES_CELDA - 1 {
                if es_esquina_1x1(1, 1, x, y, RES_CELDA, RES_CELDA) {
                    continue;
                }
                let i = y * RES_CELDA + x;
                let (mut mn, mut mx) = (255.0f32, 0.0f32);
                for &m_idx in miembros {
                    let v = self.items[m_idx].gray_base[i];
                    mn = mn.min(v);
                    mx = mx.max(v);
                }
                if mx - mn > 10.0 {
                    diff_mask[i] = mx - mn;
                    activos += 1;
                }
            }
        }
        if activos < 10 {
            return None;
        }

        let mut puntuados: Vec<(usize, f32)> = miembros
            .iter()
            .map(|&m_idx| (m_idx, correlacion_ponderada(&roi.gray, &self.items[m_idx].gray_base, &diff_mask)))
            .collect();
        puntuados.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
        if puntuados[0].1 >= 0.30 && puntuados[0].1 - puntuados[1].1 >= 0.08 {
            Some(puntuados[0].0)
        } else {
            None
        }
    }

    fn aplicar_memoria(&mut self, escena: &EscenaRitual, items: Vec<ItemDetectado>) -> Vec<ItemDetectado> {
        let grid_w = COLUMNAS * RES_CELDA;
        let mut activos: HashSet<(usize, usize)> = HashSet::new();
        let mut salida = Vec::with_capacity(items.len());

        for it in items {
            let clave = (it.col, it.fila);
            activos.insert(clave);
            let sub = extraer_sub_rgb(&escena.mini_rgb, grid_w, it.col, it.fila, it.cw, it.ch);
            let roi = describir_rgb(&sub, it.cw * RES_CELDA, it.ch * RES_CELDA);
            let mask = vec![1.0f32; roi.gray.len()];

            if it.incierto {
                if let Some(prev) = self.memoria.get(&clave) {
                    if prev.cw == it.cw && prev.ch == it.ch && correlacion_ponderada(&roi.gray, &prev.gray, &mask) >= 0.82 {
                        salida.push(ItemDetectado {
                            nombre: prev.item.nombre.clone(),
                            tipo: prev.item.tipo.clone(),
                            valor_unitario: prev.item.valor_unitario,
                            valor_total: prev.item.valor_unitario * it.cantidad as f64,
                            incierto: false,
                            ..it
                        });
                        continue;
                    }
                }
            } else {
                self.memoria.insert(
                    clave,
                    CeldaMemorizada { cw: it.cw, ch: it.ch, gray: roi.gray, item: it.clone() },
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
    margen: f32,
    segundo_valor: Option<f64>,
    por_prototipo: bool,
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

fn luminancia_premultiplicada(rgba: &[u8], n: usize) -> Vec<f32> {
    let mut g = Vec::with_capacity(n);
    for p in rgba.chunks_exact(4) {
        let a = p[3] as f32 / 255.0;
        g.push(a * (0.299 * p[0] as f32 + 0.587 * p[1] as f32 + 0.114 * p[2] as f32));
    }
    g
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
            if a > ALFA_VISIBLE && x > 0 && x < w - 1 && y > 0 && y < h - 1 && !es_esquina_1x1(cw, ch, x, y, w, h) {
                mask[idx] = op;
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
            if !es_esquina_1x1(cw, ch, x, y, w, h) {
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

fn describir_rgb(rgb: &[u8], w: usize, h: usize) -> DescriptorRoi {
    let n = w * h;
    let mut gray = vec![0.0f32; n];
    let mut color = vec![0.0f32; n * 3];
    for i in 0..n {
        let i3 = i * 3;
        let (r, g, b) = (rgb[i3] as f32, rgb[i3 + 1] as f32, rgb[i3 + 2] as f32);
        gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
        let sum = r + g + b;
        if sum >= SUMA_OSCURA_COLOR {
            color[i3] = r / sum;
            color[i3 + 1] = g / sum;
            color[i3 + 2] = b / sum;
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

/// Calcula la posición exacta de la cuadrícula 12×10 a partir del ancla y la afina contra las
/// líneas reales de la cuadrícula en un rango proporcional a la celda (±48 % de celda: nunca salta
/// a una columna contigua pero absorbe cualquier desvío de OCR en 1080p, 1440p o 4K).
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
                for fila in 0..FILAS {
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
            for fila in 0..=FILAS {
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

    Cuadricula { x0: x1 + dx2 as f32, y0: y1, celda }
}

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
    let mut firma = Vec::with_capacity(COLUMNAS * FILAS);
    for fila in 0..FILAS {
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
        if d >= 10 {
            distintas += 1;
        }
    }
    distintas >= 2 || (suma as f32 / a.len() as f32) >= 2.5
}

/// Captura y prepara la escena de Ritual (cuadrícula, ocupadas, pilas, recorte 24×24/celda y firma).
pub fn extraer_escena(rgb: &[u8], ancho: usize, alto: usize) -> Option<(EscenaRitual, Vec<u8>)> {
    let lineas_cab = ocr::leer(rgb, ancho, alto, zona_cabecera(ancho, alto)).ok()?;
    let ancla = es_ventana_ritual(&lineas_cab)?;
    let q = detectar_cuadricula(rgb, ancho, alto, &ancla);
    let ocupadas = celdas_ocupadas(rgb, ancho, alto, q);
    if !ocupadas.iter().any(|&o| o) {
        return None;
    }
    let pilas = leer_pilas_ocr(rgb, ancho, alto, q, &ocupadas);
    let mini_rgb = remuestrear_cuadricula(rgb, ancho, alto, q);
    let firma = firma_rejilla_ritual(rgb, ancho, alto, q);
    Some((
        EscenaRitual { ancho, alto, cuadricula: q, ocupadas, pilas, mini_rgb, items: Vec::new() },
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
        let q = Cuadricula { x0: 100.0, y0: 200.0, celda: 50.0 };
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
            cuadricula: Cuadricula { x0: 306.0, y0: 266.0, celda: 52.7 },
            ocupadas,
            pilas: vec![0; COLUMNAS * FILAS],
            mini_rgb,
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
}
