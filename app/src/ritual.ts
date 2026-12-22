// Ritual (altar «FAVOURS»): reconocimiento visual de iconos sobre la cuadrícula 12×10 y valoración
// con poe.ninja.
//
// Algoritmo de reconocimiento (variantes de escala para Omens/Currency, FitToSlot, correlación
// ponderada gris+Sobel, penalización cromática por píxel, grupos de Omens y memoria de celdas)
// adaptado de Dev-Jahn/poe2-ritual-checker y saxe78/poe2pricer (ambos licencia MIT).
import type { Ninja, PrecioNinja } from './ninja';

export const RES_CELDA_DEFECTO = 24;
export const UMBRAL_RITUAL_DEFECTO = 0.45;

const PESO_GRIS = 0.70;
const PESO_BORDES = 0.30;
const PESO_PENALIZACION_COLOR = 0.45;
const SATURACION_MIN_COLOR = 0.10;
const MIN_PIXELES_COLOR = 12;
const SUMA_OSCURA_COLOR = 100;
const ALFA_VISIBLE = 80;
const MARGEN_MIN_1X1 = 0.03;
const SCORE_MIN_MULTI = 0.60;
const MARGEN_MIN_MULTI = 0.10;

/** En PoE2 los Omens y la currency 1×1 se dibujan ligeramente reducidos o desplazados dentro de la celda. */
const VARIANTES_OMEN: ReadonlyArray<readonly [number, number, number]> = [
  [1.0, 0.0, 0.0],
  [0.96, -0.025, 0.0],
  [0.96, -0.025, -0.025],
  [0.78, 0.0, 0.0],
];

const VARIANTES_CURRENCY: ReadonlyArray<readonly [number, number, number]> = [
  [1.0, 0.0, 0.0],
  [0.78, 0.0, 0.0],
];

const VARIANTES_UNICA: ReadonlyArray<readonly [number, number, number]> = [[1.0, 0.0, 0.0]];

/** Categorías del Currency Exchange que pueden aparecer en el altar de Ritual. */
export const TIPOS_EXCHANGE_RITUAL: ReadonlySet<string> = new Set([
  'Ritual',
  'Currency',
  'Fragments',
  'Runes',
  'Essences',
  'SoulCores',
]);

/** Categorías de únicos que pueden aparecer en el altar de Ritual. */
export const TIPOS_UNICOS_RITUAL: ReadonlySet<string> = new Set([
  'UniqueWeapons',
  'UniqueArmours',
  'UniqueAccessories',
  'UniqueFlasks',
  'UniqueCharms',
  'UniqueJewels',
  'UniqueTablets',
  'PrecursorTablets',
]);

const TIPOS_SIEMPRE_1X1 = new Set([
  'Currency',
  'Fragments',
  'Abyss',
  'UncutGems',
  'LineageSupportGems',
  'Essences',
  'SoulCores',
  'Idols',
  'Runes',
  'Ritual',
  'Expedition',
  'Delirium',
  'Breach',
  'Verisium',
  'Forgemarks',
  'PrecursorTablets',
  'UniqueTablets',
  'UniqueJewels',
  'UniqueCharms',
]);

export interface CapturaRitual {
  ancho: number;
  alto: number;
  grid_x: number;
  grid_y: number;
  celda: number;
  columnas: number;
  filas: number;
  res_celda: number;
  ocupadas: boolean[];
  pilas: number[];
  rgb_b64: string;
}

export interface FirmaIcono {
  url: string;
  cw: number;
  ch: number;
  w: number;
  h: number;
  /** Píxeles RGBA remuestreados a `w × h` respetando relación de aspecto (centrado en la celda). */
  rgba: Uint8Array;
}

export interface CandidatoRitual {
  nombre: string;
  tipo: string;
  valor: number;
  icono: string;
  base?: string;
}

export interface CandidatoConFirma extends CandidatoRitual {
  firma: FirmaIcono;
}

export interface ItemRitualDetectado {
  col: number;
  fila: number;
  cw: number;
  ch: number;
  nombre: string;
  tipo: string;
  valorUnitario: number;
  cantidad: number;
  valorTotal: number;
  /** Si el icono está desaturado (sin Tribute) y pertenece a un grupo de Omens del mismo modelo 3D, valor máximo del grupo. */
  valorMaxAmbiguo?: number;
  puntuacion: number;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

interface FirmaSerializada {
  cw: number;
  ch: number;
  w: number;
  h: number;
  b64: string;
}

interface DescriptorRoi {
  gray: Float32Array;
  edge: Float32Array;
  color: Float32Array;
}

interface ReferenciaCompilada {
  cand: CandidatoConFirma;
  gray: Float32Array;
  edge: Float32Array;
  mask: Float32Array;
  color: Float32Array;
}

/** Familia de Omens que comparten exactamente el mismo modelo 3D y solo cambian de color (`voodooomens1`, `2`, `3`). */
export function grupoOmenDeUrl(url: string): string | null {
  const m = /(voodooomens\d+)[a-z]*/i.exec(url);
  return m ? m[1].toLowerCase() : null;
}

/** Decodifica una cadena base64 estándar a bytes (funciona en navegador y en Node 20+/Vitest). */
export function decodificarBase64(b64: string): Uint8Array {
  if (!b64) return new Uint8Array(0);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Codifica bytes a base64 estándar (funciona en navegador y en Node 20+/Vitest). */
export function codificarBase64(bytes: Uint8Array): string {
  if (!bytes.length) return '';
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

/** Tamaño en celdas que llevan escrito las URL de iconos de GGG («/gen/image/<JSON en base64>/…», con `w` y `h`). */
export function celdasDeUrl(url: string): [number, number] | null {
  const m = /\/gen\/image\/([\w+=-]+)\//.exec(url);
  if (!m) return null;
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const { w, h } = (JSON.parse(atob(b64)) as [number, number, { w?: unknown; h?: unknown }])[2];
    const vale = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= max;
    return vale(w, 4) && vale(h, 5) ? [w, h] : null;
  } catch {
    return null;
  }
}

/**
 * Deduce el tamaño en celdas `(cw, ch)` de un icono de poe.ninja a partir de sus dimensiones
 * naturales en píxeles y de su categoría.
 */
export function tamanoEnCeldas(natW: number, natH: number, tipo: string): [number, number] {
  if (TIPOS_SIEMPRE_1X1.has(tipo)) return [1, 1];
  if (tipo === 'UniqueFlasks') return [1, 2];
  if (natW <= 0 || natH <= 0) return [1, 1];

  const ratio = natW / natH;
  if (tipo === 'UniqueAccessories') {
    return ratio >= 1.5 ? [2, 1] : [1, 1];
  }
  if (ratio >= 2.8) return [4, 1];
  if (ratio >= 1.5) return [2, 1];
  if (ratio >= 0.85) {
    if (tipo === 'UniqueArmours' || tipo === 'UniqueWeapons' || natW >= 80) return [2, 2];
    return [1, 1];
  }
  if (ratio >= 0.58) return [2, 3];
  if (ratio >= 0.40) {
    if (natW <= 60 && natH <= 120 && tipo !== 'UniqueWeapons') return [1, 2];
    return [2, 4];
  }
  if (ratio >= 0.28) return [1, 3];
  return [1, 4];
}

/** Esquema de exclusión en celdas `1×1`: número de pila (arriba izq.) y medallón de aplazado (abajo der.). */
function esEsquina1x1(cw: number, ch: number, x: number, y: number, w: number, h: number): boolean {
  if (cw !== 1 || ch !== 1) return false;
  return (x < Math.ceil(w * 0.34) && y < Math.ceil(h * 0.32)) || (x >= Math.floor(w * 0.62) && y >= Math.floor(h * 0.62));
}

/** Calcula gradiente Sobel 3×3 (`|Gx| + |Gy|`) sobre un mapa de luminancia `w × h`. */
function calcularSobel(gray: Float32Array, w: number, h: number): Float32Array {
  const edge = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    const rm1 = (y - 1) * w;
    const r0 = y * w;
    const rp1 = (y + 1) * w;
    for (let x = 1; x < w - 1; x++) {
      const gx =
        -gray[rm1 + x - 1] + gray[rm1 + x + 1]
        - 2 * gray[r0 + x - 1] + 2 * gray[r0 + x + 1]
        - gray[rp1 + x - 1] + gray[rp1 + x + 1];
      const gy =
        -gray[rm1 + x - 1] - 2 * gray[rm1 + x] - gray[rm1 + x + 1]
        + gray[rp1 + x - 1] + 2 * gray[rp1 + x] + gray[rp1 + x + 1];
      edge[r0 + x] = Math.abs(gx) + Math.abs(gy);
    }
  }
  return edge;
}

/** Aplica una transformación afín `(scale, shiftX, shiftY)` con interpolación bilinear a una firma RGBA. */
function transformarFirma(rgba: Uint8Array, w: number, h: number, scale: number, shiftX: number, shiftY: number): Uint8Array {
  if (scale === 1 && shiftX === 0 && shiftY === 0) return rgba;
  const out = new Uint8Array(w * h * 4);
  const ox = w * ((1 - scale) * 0.5 + shiftX);
  const oy = h * ((1 - scale) * 0.5 + shiftY);
  for (let y = 0; y < h; y++) {
    const sy = (y - oy) / scale;
    if (sy < 0 || sy > h - 1) continue;
    const y0 = Math.floor(sy);
    const y1 = Math.min(h - 1, y0 + 1);
    const ty = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = (x - ox) / scale;
      if (sx < 0 || sx > w - 1) continue;
      const x0 = Math.floor(sx);
      const x1 = Math.min(w - 1, x0 + 1);
      const tx = sx - x0;
      const dst = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) {
        const p00 = rgba[(y0 * w + x0) * 4 + c];
        const p10 = rgba[(y0 * w + x1) * 4 + c];
        const p01 = rgba[(y1 * w + x0) * 4 + c];
        const p11 = rgba[(y1 * w + x1) * 4 + c];
        const top = p00 * (1 - tx) + p10 * tx;
        const bot = p01 * (1 - tx) + p11 * tx;
        out[dst + c] = Math.round(top * (1 - ty) + bot * ty);
      }
    }
  }
  return out;
}

/** Compila una variante de firma RGBA (premultiplicada sobre negro) en descriptores planos listos para comparar. */
function compilarVariante(cand: CandidatoConFirma, rgba: Uint8Array): ReferenciaCompilada {
  const { w, h, cw, ch } = cand.firma;
  const n = w * h;
  const gray = new Float32Array(n);
  const mask = new Float32Array(n);
  const color = new Float32Array(n * 3);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const i4 = idx * 4;
      const a = rgba[i4 + 3];
      const op = a / 255;
      const r = rgba[i4] * op;
      const g = rgba[i4 + 1] * op;
      const b = rgba[i4 + 2] * op;
      gray[idx] = 0.299 * r + 0.587 * g + 0.114 * b;

      if (a > ALFA_VISIBLE && x > 0 && x < w - 1 && y > 0 && y < h - 1 && !esEsquina1x1(cw, ch, x, y, w, h)) {
        mask[idx] = op;
      }
      const sum = r + g + b;
      if (sum >= SUMA_OSCURA_COLOR) {
        const i3 = idx * 3;
        color[i3] = r / sum;
        color[i3 + 1] = g / sum;
        color[i3 + 2] = b / sum;
      }
    }
  }
  const edge = calcularSobel(gray, w, h);
  return { cand, gray, edge, mask, color };
}

/** Extrae el descriptor `(gray, edge, color)` de una subregión `(col, fila, cw, ch)` de la cuadrícula RGB. */
function describirRoi(
  gridRgb: Uint8Array,
  gridW: number,
  col: number,
  fila: number,
  cw: number,
  ch: number,
  resCelda: number,
): DescriptorRoi {
  const w = cw * resCelda;
  const h = ch * resCelda;
  const n = w * h;
  const gray = new Float32Array(n);
  const color = new Float32Array(n * 3);
  const x0 = col * resCelda;
  const y0 = fila * resCelda;

  for (let py = 0; py < h; py++) {
    const gy = y0 + py;
    for (let px = 0; px < w; px++) {
      const idx = py * w + px;
      const gi = (gy * gridW + (x0 + px)) * 3;
      const r = gridRgb[gi];
      const g = gridRgb[gi + 1];
      const b = gridRgb[gi + 2];
      gray[idx] = 0.299 * r + 0.587 * g + 0.114 * b;
      const sum = r + g + b;
      if (sum >= SUMA_OSCURA_COLOR) {
        const i3 = idx * 3;
        color[i3] = r / sum;
        color[i3 + 1] = g / sum;
        color[i3 + 2] = b / sum;
      }
    }
  }
  return { gray, edge: calcularSobel(gray, w, h), color };
}

/** Correlación Z-NCC ponderada por máscara alfa continua `[0..1]`. */
function correlacionPonderada(a: Float32Array, b: Float32Array, mask: Float32Array): number {
  let n = 0;
  let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let i = 0; i < mask.length; i++) {
    const m = mask[i];
    if (m === 0) continue;
    const va = a[i];
    const vb = b[i];
    n += m;
    sa += va * m;
    sb += vb * m;
    aa += va * va * m;
    bb += vb * vb * m;
    ab += va * vb * m;
  }
  if (n < 8) return -1;
  const varA = aa - (sa * sa) / n;
  const varB = bb - (sb * sb) / n;
  if (varA <= 1e-6 || varB <= 1e-6) return -1;
  return (ab - (sa * sb) / n) / Math.sqrt(Math.max(1, varA * varB));
}

/**
 * Penalización cromática píxel a píxel: solo se aplica si la casilla tiene color (saturación > 0,10).
 * Los iconos desaturados (sin Tribute) conservan íntegra su puntuación de forma + bordes, mientras
 * que los Omens en color se separan con nitidez por su matiz exacto.
 */
function penalizacionColor(a: Float32Array, b: Float32Array, mask: Float32Array): number {
  let dist = 0;
  let sat = 0;
  let n = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === 0) continue;
    const j = i * 3;
    const ar = a[j], ag = a[j + 1], ab = a[j + 2];
    const br = b[j], bg = b[j + 1], bb = b[j + 2];
    if (ar + ag + ab < 0.5 || br + bg + bb < 0.5) continue;
    sat += Math.max(ar, ag, ab) - Math.min(ar, ag, ab);
    dist += Math.abs(ar - br) + Math.abs(ag - bg) + Math.abs(ab - bb);
    n++;
  }
  return n > MIN_PIXELES_COLOR && sat / n > SATURACION_MIN_COLOR ? (PESO_PENALIZACION_COLOR * dist) / n : 0;
}

function puntuarReferencia(roi: DescriptorRoi, ref: ReferenciaCompilada): number {
  const g = correlacionPonderada(roi.gray, ref.gray, ref.mask);
  const e = correlacionPonderada(roi.edge, ref.edge, ref.mask);
  if (g <= -1 && e <= -1) return -1;
  const forma = (g > -1 ? g : 0) * PESO_GRIS + (e > -1 ? e : 0) * PESO_BORDES;
  return forma - penalizacionColor(roi.color, ref.color, ref.mask);
}

/** Detecta si una casilla `1×1` está desaturada (en gris por falta de Tribute) mediante percentil 80 de saturación HSV. */
export function celdaEsGris(gridRgb: Uint8Array, gridW: number, col: number, fila: number, resCelda: number): boolean {
  const x0 = col * resCelda + Math.floor(resCelda * 0.18);
  const y0 = fila * resCelda + Math.floor(resCelda * 0.18);
  const x1 = col * resCelda + Math.ceil(resCelda * 0.82);
  const y1 = fila * resCelda + Math.ceil(resCelda * 0.72);
  const sats: number[] = [];
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * gridW + x) * 3;
      const r = gridRgb[i], g = gridRgb[i + 1], b = gridRgb[i + 2];
      const max = Math.max(r, g, b);
      if (max < 48) continue;
      // Descarta píxeles del fondo azul oscuro de la casilla (B dominante y R/G bajos).
      if (b > r * 1.3 + 4 && b > g * 1.15 + 3 && max < 90) continue;
      const min = Math.min(r, g, b);
      sats.push((max - min) / max);
    }
  }
  if (sats.length < 12) return false;
  sats.sort((a, b) => a - b);
  return sats[Math.floor(sats.length * 0.82)] < 0.24;
}

/**
 * Compatibilidad directa para pruebas y consultas puntuales: puntúa una firma contra una casilla
 * de la cuadrícula usando el mismo motor gris + Sobel + penalización cromática.
 */
export function correlacionIcono(
  gridRgb: Uint8Array,
  gridW: number,
  col: number,
  fila: number,
  resCelda: number,
  firma: FirmaIcono,
): number {
  const dummy: CandidatoConFirma = { nombre: '', tipo: 'Currency', valor: 0, icono: firma.url, firma };
  const ref = compilarVariante(dummy, firma.rgba);
  const roi = describirRoi(gridRgb, gridW, col, fila, firma.cw, firma.ch, resCelda);
  return puntuarReferencia(roi, ref);
}

/**
 * Memoria de celdas entre capturas consecutivas del mismo altar de Ritual:
 * si un Omen se identificó en color (con Tribute disponible) y luego se pone en gris al gastar Tribute,
 * la memoria comprueba que el dibujo en gris de esa casilla sigue siendo el mismo y conserva su precio exacto.
 */
export class MemoriaRitual {
  private celdas = new Map<string, { cw: number; ch: number; gray: Float32Array; item: ItemRitualDetectado }>();

  limpiar(): void {
    this.celdas.clear();
  }

  /**
   * Resuelve una celda incierta (`?`) leyendo el nombre exacto del objeto desde el tooltip que
   * aparece al pasar el ratón por encima, y la guarda en memoria para futuras lecturas del mismo altar.
   */
  resolverPorTooltip(
    captura: CapturaRitual,
    items: ItemRitualDetectado[],
    col: number,
    fila: number,
    lineasTooltip: readonly string[],
    catalogo: readonly CandidatoRitual[],
  ): ItemRitualDetectado[] | null {
    const idx = items.findIndex(
      (it) => col >= it.col && col < it.col + it.cw && fila >= it.fila && fila < it.fila + it.ch,
    );
    if (idx < 0 || items[idx].valorMaxAmbiguo === undefined) return null;

    const texto = lineasTooltip.map((l) => l.toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').replace(/\s+/g, ' ').trim());
    const unido = texto.join(' ');
    if (!unido) return null;

    // Busca el candidato cuyo nombre completo aparezca en el tooltip (priorizando los nombres más largos).
    const ordenados = [...catalogo].sort((a, b) => b.nombre.length - a.nombre.length);
    const match = ordenados.find((c) => {
      const n = c.nombre.toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').replace(/\s+/g, ' ').trim();
      return n.length >= 4 && (texto.some((l) => l.includes(n)) || unido.includes(n));
    });
    if (!match) return null;

    const it = items[idx];
    const resuelto: ItemRitualDetectado = {
      ...it,
      nombre: match.nombre,
      tipo: match.tipo,
      valorUnitario: match.valor,
      valorTotal: match.valor * it.cantidad,
      valorMaxAmbiguo: undefined,
    };

    const gridRgb = decodificarBase64(captura.rgb_b64);
    const gridW = captura.columnas * captura.res_celda;
    if (gridRgb.length >= gridW * captura.filas * captura.res_celda * 3) {
      const roi = describirRoi(gridRgb, gridW, it.col, it.fila, it.cw, it.ch, captura.res_celda);
      this.celdas.set(`${it.col},${it.fila}`, { cw: it.cw, ch: it.ch, gray: roi.gray, item: resuelto });
    }

    const copia = items.slice();
    copia[idx] = resuelto;
    return copia;
  }

  aplicar(captura: CapturaRitual, items: ItemRitualDetectado[]): ItemRitualDetectado[] {
    const gridRgb = decodificarBase64(captura.rgb_b64);
    const gridW = captura.columnas * captura.res_celda;
    if (gridRgb.length < gridW * captura.filas * captura.res_celda * 3) return items;

    const activos = new Set<string>();
    const salida = items.map((it) => {
      const clave = `${it.col},${it.fila}`;
      activos.add(clave);
      const roi = describirRoi(gridRgb, gridW, it.col, it.fila, it.cw, it.ch, captura.res_celda);
      const mask = new Float32Array(roi.gray.length).fill(1);
      const prev = this.celdas.get(clave);

      // Si ahora es incierto (se puso gris sin Tribute) pero antes lo conocíamos en la misma casilla, lo recuperamos.
      if (it.valorMaxAmbiguo !== undefined && prev && prev.cw === it.cw && prev.ch === it.ch) {
        const sim = correlacionPonderada(roi.gray, prev.gray, mask);
        if (sim >= 0.82) {
          return {
            ...it,
            nombre: prev.item.nombre,
            tipo: prev.item.tipo,
            valorUnitario: prev.item.valorUnitario,
            valorTotal: prev.item.valorUnitario * it.cantidad,
            valorMaxAmbiguo: undefined,
          };
        }
      }

      if (it.valorMaxAmbiguo === undefined) {
        this.celdas.set(clave, { cw: it.cw, ch: it.ch, gray: roi.gray, item: it });
      }
      return it;
    });

    // Purga celdas que ya no existen o han cambiado (p. ej. tras un reroll).
    for (const clave of [...this.celdas.keys()]) {
      if (!activos.has(clave)) this.celdas.delete(clave);
    }
    return salida;
  }
}

interface Propuesta {
  col: number;
  fila: number;
  cw: number;
  ch: number;
  mejor: CandidatoConFirma;
  score: number;
  margen: number;
  segundoValor?: number;
}

/**
 * Desempata un Omen en escala de grises dentro de su grupo (`voodooomens1/2/3`) ponderando
 * exclusivamente los píxeles donde las chispas/detalles difieren entre miembros del grupo.
 * Devuelve el ganador si supera al segundo por al menos `0,08`; si empatan (mismas chispas), `null`.
 */
function desempatarGrupoOmen(
  roi: DescriptorRoi,
  miembros: readonly CandidatoConFirma[],
  res: number,
): CandidatoConFirma | null {
  if (miembros.length < 2) return miembros[0] ?? null;
  const n = res * res;
  const grays = miembros.map((m) => {
    const g = new Float32Array(n);
    const rgba = m.firma.rgba;
    for (let i = 0; i < n; i++) {
      const a = rgba[i * 4 + 3] / 255;
      g[i] = a * (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
    }
    return g;
  });

  const diffMask = new Float32Array(n);
  let activos = 0;
  for (let y = 1; y < res - 1; y++) {
    for (let x = 1; x < res - 1; x++) {
      if (esEsquina1x1(1, 1, x, y, res, res)) continue;
      const i = y * res + x;
      let mn = 255, mx = 0;
      for (const g of grays) {
        if (g[i] < mn) mn = g[i];
        if (g[i] > mx) mx = g[i];
      }
      if (mx - mn > 10) {
        diffMask[i] = mx - mn;
        activos++;
      }
    }
  }
  if (activos < 10) return null;

  const puntuados = miembros
    .map((m, idx) => ({ cand: m, score: correlacionPonderada(roi.gray, grays[idx], diffMask) }))
    .sort((a, b) => b.score - a.score);

  if (puntuados[0].score >= 0.30 && puntuados[0].score - puntuados[1].score >= 0.08) {
    return puntuados[0].cand;
  }
  return null;
}

/**
 * Segmenta e identifica todos los objetos de la cuadrícula de Ritual generando propuestas para todos
 * los tamaños válidos (con variantes de escala para Omens/Currency), eligiendo la partición sin
 * solapamientos de mayor puntuación y marcando incertidumbre en grupos de Omens en escala de grises.
 */
export function identificarCuadricula(
  captura: CapturaRitual,
  candidatos: readonly CandidatoConFirma[],
  umbral = UMBRAL_RITUAL_DEFECTO,
): ItemRitualDetectado[] {
  const { columnas, filas, res_celda: res, ocupadas, pilas, grid_x, grid_y, celda } = captura;
  if (columnas <= 0 || filas <= 0 || res <= 0 || !candidatos.length) return [];

  const gridRgb = decodificarBase64(captura.rgb_b64);
  const gridW = columnas * res;
  const gridH = filas * res;
  if (gridRgb.length < gridW * gridH * 3) return [];

  // Mapa de miembros y precios por grupo de Omens (`voodooomens1`, `2`, `3`) para desempatar chispas en gris.
  const miembrosPorGrupo = new Map<string, CandidatoConFirma[]>();
  for (const c of candidatos) {
    const g = grupoOmenDeUrl(c.icono);
    if (!g) continue;
    const arr = miembrosPorGrupo.get(g) ?? [];
    arr.push(c);
    miembrosPorGrupo.set(g, arr);
  }

  // Compila referencias y sus variantes de escala agrupadas por tamaño `(cw, ch)`.
  const porTamano = new Map<string, { cw: number; ch: number; refs: ReferenciaCompilada[] }>();
  for (const cand of candidatos) {
    const { cw, ch, w, h, rgba } = cand.firma;
    if (w !== cw * res || h !== ch * res) continue;
    const variantes =
      cand.tipo === 'Ritual'
        ? VARIANTES_OMEN
        : cw === 1 && ch === 1 && TIPOS_EXCHANGE_RITUAL.has(cand.tipo)
          ? VARIANTES_CURRENCY
          : VARIANTES_UNICA;
    const clave = `${cw}x${ch}`;
    let grupo = porTamano.get(clave);
    if (!grupo) {
      grupo = { cw, ch, refs: [] };
      porTamano.set(clave, grupo);
    }
    for (const [scale, sx, sy] of variantes) {
      const tr = transformarFirma(rgba, w, h, scale, sx, sy);
      grupo.refs.push(compilarVariante(cand, tr));
    }
  }
  const grupos = [...porTamano.values()];

  const todasOcupadas = (c0: number, f0: number, cw: number, ch: number): boolean => {
    if (c0 + cw > columnas || f0 + ch > filas) return false;
    for (let dy = 0; dy < ch; dy++) {
      for (let dx = 0; dx < cw; dx++) {
        if (!ocupadas[(f0 + dy) * columnas + (c0 + dx)]) return false;
      }
    }
    return true;
  };

  // 1. Genera propuestas para cada `(col, fila, cw, ch)` completamente ocupado.
  const propuestas: Propuesta[] = [];
  for (let fila = 0; fila < filas; fila++) {
    for (let col = 0; col < columnas; col++) {
      if (!ocupadas[fila * columnas + col]) continue;
      for (const g of grupos) {
        if (!todasOcupadas(col, fila, g.cw, g.ch)) continue;
        const roi = describirRoi(gridRgb, gridW, col, fila, g.cw, g.ch, res);
        // Mejor puntuación por candidato (máximo entre sus variantes de escala).
        const mejorPorCand = new Map<string, { cand: CandidatoConFirma; score: number }>();
        for (const ref of g.refs) {
          const s = puntuarReferencia(roi, ref);
          if (s <= 0) continue;
          const k = `${ref.cand.tipo}|${ref.cand.nombre}`;
          const prev = mejorPorCand.get(k);
          if (!prev || s > prev.score) mejorPorCand.set(k, { cand: ref.cand, score: s });
        }
        if (!mejorPorCand.size) continue;
        const orden = [...mejorPorCand.values()].sort((a, b) => b.score - a.score);
        const primero = orden[0];
        const segundo = orden.find((o) => o.cand.icono !== primero.cand.icono);
        const margen = primero.score - (segundo?.score ?? 0);
        const esMulti = g.cw * g.ch > 1;
        if (esMulti) {
          if (primero.score < Math.max(umbral, SCORE_MIN_MULTI) || margen < MARGEN_MIN_MULTI) continue;
        } else {
          if (primero.score < umbral) continue;
        }
        propuestas.push({
          col,
          fila,
          cw: g.cw,
          ch: g.ch,
          mejor: primero.cand,
          score: primero.score,
          margen,
          ...(segundo ? { segundoValor: segundo.cand.valor } : {}),
        });
      }
    }
  }

  // 2. Selección sin solapamientos priorizando objetos multi-celda sólidos y mayor puntuación total.
  propuestas.sort((a, b) => {
    const areaA = a.cw * a.ch;
    const areaB = b.cw * b.ch;
    if (areaA !== areaB) return areaB - areaA;
    return b.score - a.score;
  });

  const usadas = new Uint8Array(columnas * filas);
  const elegidas: Propuesta[] = [];
  for (const p of propuestas) {
    let libre = true;
    for (let dy = 0; dy < p.ch && libre; dy++) {
      for (let dx = 0; dx < p.cw; dx++) {
        if (usadas[(p.fila + dy) * columnas + (p.col + dx)]) {
          libre = false;
          break;
        }
      }
    }
    if (!libre) continue;
    for (let dy = 0; dy < p.ch; dy++) {
      for (let dx = 0; dx < p.cw; dx++) usadas[(p.fila + dy) * columnas + (p.col + dx)] = 1;
    }
    elegidas.push(p);
  }

  elegidas.sort((a, b) => a.fila - b.fila || a.col - b.col);

  // 3. Construye resultado aplicando pilas y regla OmenGroups + discriminador de chispas para iconos en gris.
  return elegidas.map((p) => {
    const idx = p.fila * columnas + p.col;
    const cantidad = p.cw === 1 && p.ch === 1 && (pilas[idx] ?? 0) > 0 ? pilas[idx] : 1;
    let ganador = p.mejor;
    let valorTotal = ganador.valor * cantidad;
    let valorMaxAmbiguo: number | undefined;

    if (p.cw === 1 && p.ch === 1) {
      const grupoOmen = grupoOmenDeUrl(p.mejor.icono);
      if (grupoOmen && celdaEsGris(gridRgb, gridW, p.col, p.fila, res)) {
        const miembros = miembrosPorGrupo.get(grupoOmen) ?? [p.mejor];
        const roi = describirRoi(gridRgb, gridW, p.col, p.fila, 1, 1, res);
        const claro = desempatarGrupoOmen(roi, miembros, res);
        if (claro) {
          ganador = claro;
          valorTotal = ganador.valor * cantidad;
        } else {
          const valoresGrupo = miembros.map((m) => m.valor);
          const minG = Math.min(...valoresGrupo) * cantidad;
          const maxG = Math.max(...valoresGrupo) * cantidad;
          if (maxG > Math.max(minG * 2, 0.05)) {
            valorTotal = minG;
            valorMaxAmbiguo = maxG;
          }
        }
      } else if (p.margen < MARGEN_MIN_1X1 && p.segundoValor !== undefined) {
        const minV = Math.min(p.mejor.valor, p.segundoValor) * cantidad;
        const maxV = Math.max(p.mejor.valor, p.segundoValor) * cantidad;
        if (maxV > Math.max(minV * 2.5, 0.1)) {
          valorTotal = minV;
          valorMaxAmbiguo = maxV;
        }
      }
    }

    return {
      col: p.col,
      fila: p.fila,
      cw: p.cw,
      ch: p.ch,
      nombre: ganador.nombre,
      tipo: ganador.tipo,
      valorUnitario: ganador.valor,
      cantidad,
      valorTotal,
      ...(valorMaxAmbiguo !== undefined ? { valorMaxAmbiguo } : {}),
      puntuacion: p.score,
      x: Math.round(grid_x + p.col * celda),
      y: Math.round(grid_y + p.fila * celda),
      ancho: Math.round(p.cw * celda),
      alto: Math.round(p.ch * celda),
    };
  });
}

/** Devuelve el índice del primer objeto con mayor valor total (> 0), o -1 si ninguno tiene valor positivo. */
export function marcarMejorRitual(items: readonly ItemRitualDetectado[]): number {
  let mejorIdx = -1;
  let mejorValor = 0;
  for (let i = 0; i < items.length; i++) {
    if (items[i].valorMaxAmbiguo !== undefined) continue;
    if (items[i].valorTotal > mejorValor) {
      mejorValor = items[i].valorTotal;
      mejorIdx = i;
    }
  }
  return mejorIdx;
}

/** Devuelve los índices de todos los objetos seguros que empatan en el valor más alto (> 0). */
export function mejoresRitual(items: readonly ItemRitualDetectado[]): Set<number> {
  const salida = new Set<number>();
  let maximo = 0;
  for (const it of items) {
    if (it.valorMaxAmbiguo === undefined && it.valorTotal > maximo) maximo = it.valorTotal;
  }
  if (maximo <= 0) return salida;
  const tol = maximo * 1e-6;
  for (let i = 0; i < items.length; i++) {
    if (items[i].valorMaxAmbiguo === undefined && maximo - items[i].valorTotal <= tol) salida.add(i);
  }
  return salida;
}

/** Construye la lista de candidatos de Ritual (currency/omens/fragmentos + únicos) a partir de poe.ninja. */
export function construirCatalogoRitual(ninja: Ninja): CandidatoRitual[] {
  return construirCatalogo(ninja, (tipo) => TIPOS_EXCHANGE_RITUAL.has(tipo), (tipo) => TIPOS_UNICOS_RITUAL.has(tipo));
}

/** Todo lo que tiene precio en poe.ninja y puede estar en el inventario. */
export function construirCatalogoInventario(ninja: Ninja): CandidatoRitual[] {
  return construirCatalogo(ninja, () => true, () => true);
}

function construirCatalogo(
  ninja: Ninja,
  valeExchange: (tipo: string) => boolean,
  valeUnico: (tipo: string) => boolean,
): CandidatoRitual[] {
  const salida: CandidatoRitual[] = [];
  const vistos = new Set<string>();

  const anadir = (p: PrecioNinja) => {
    if (!p.icono || !Number.isFinite(p.valor)) return;
    const clave = `${p.tipo}|${p.nombre.toLowerCase()}`;
    if (vistos.has(clave)) return;
    vistos.add(clave);
    salida.push({
      nombre: p.nombre,
      tipo: p.tipo,
      valor: p.valor,
      icono: p.icono,
      ...(p.base ? { base: p.base } : {}),
    });
  };

  for (const p of ninja.todosLosExchange()) {
    if (valeExchange(p.tipo)) anadir(p);
  }

  // Para únicos con varias variantes, se elige la más listada (la referencia habitual de poe.ninja).
  const porNombre = new Map<string, PrecioNinja>();
  for (const u of ninja.todosLosUnicos()) {
    if (!u.icono || !valeUnico(u.tipo)) continue;
    const k = u.nombre.toLowerCase();
    const prev = porNombre.get(k);
    if (!prev || (u.ofertas ?? 0) > (prev.ofertas ?? 0)) porNombre.set(k, u);
  }
  for (const u of porNombre.values()) anadir(u);

  return salida;
}

const VERSION_CACHE_FIRMAS = 3;

/** Serializa el mapa de firmas (`url -> FirmaIcono`) a JSON compacto para guardarlo en disco. */
export function serializarCacheFirmas(firmas: ReadonlyMap<string, FirmaIcono>): string {
  const items: Record<string, FirmaSerializada> = {};
  for (const [url, f] of firmas) {
    items[url] = { cw: f.cw, ch: f.ch, w: f.w, h: f.h, b64: codificarBase64(f.rgba) };
  }
  return JSON.stringify({ v: VERSION_CACHE_FIRMAS, items });
}

/** Recupera el mapa de firmas desde el JSON cacheado en disco (invalida versiones antiguas o corruptas). */
export function deserializarCacheFirmas(json: string): Map<string, FirmaIcono> {
  const mapa = new Map<string, FirmaIcono>();
  try {
    const raw = JSON.parse(json) as { v?: number; items?: Record<string, FirmaSerializada> };
    if (!raw || raw.v !== VERSION_CACHE_FIRMAS || !raw.items || typeof raw.items !== 'object') return mapa;
    for (const [url, v] of Object.entries(raw.items)) {
      if (!v || typeof v.cw !== 'number' || typeof v.ch !== 'number' || typeof v.b64 !== 'string') continue;
      const rgba = decodificarBase64(v.b64);
      if (rgba.length !== v.w * v.h * 4) continue;
      mapa.set(url, { url, cw: v.cw, ch: v.ch, w: v.w, h: v.h, rgba });
    }
  } catch {
    // caché vacía o corrupta
  }
  return mapa;
}

/**
 * Decodifica un data URL de imagen en `<canvas>` y extrae su firma RGBA de `(cw*res) × (ch*res)`
 * preservando la relación de aspecto natural del arte y centrándolo dentro de su casilla (FitToSlot).
 */
export async function extraerFirmaDesdeDataUrl(
  dataUrl: string,
  url: string,
  tipo: string,
  resCelda = RES_CELDA_DEFECTO,
): Promise<FirmaIcono | null> {
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = dataUrl;
  });
  if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null;
  const [cw, ch] = celdasDeUrl(url) ?? tamanoEnCeldas(img.naturalWidth, img.naturalHeight, tipo);
  const w = cw * resCelda;
  const h = ch * resCelda;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, w, h);

  // FitToSlot: mantiene la proporción real del arte y lo centra si es más estrecho o bajo que la casilla.
  const escala = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * escala;
  const dh = img.naturalHeight * escala;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);

  const data = ctx.getImageData(0, 0, w, h).data;
  return { url, cw, ch, w, h, rgba: new Uint8Array(data) };
}
