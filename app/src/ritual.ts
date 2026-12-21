// Ritual (altar «FAVOURS»): identifica los iconos de la cuadrícula 12×10 frente a los iconos de poe.ninja
// usando correlación cruzada normalizada con máscara alfa (Z-NCC: inmune al tinte de fondo y al oscurecido
// de objetos sin Tribute suficiente) y calcula su valor en divisa primaria.
// Lógica pura salvo la decodificación de iconos en `<canvas>`.
import type { Ninja, PrecioNinja } from './ninja';

export const RES_CELDA_DEFECTO = 16;
export const UMBRAL_RITUAL_DEFECTO = 0.55;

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
  /** Píxeles RGBA remuestreados a `w × h` (longitud `w * h * 4`). */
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
    // Cuadrado: en armaduras/armas únicas son 2×2 (cascos, guantes, botas, escudos pequeños); si es pequeño, 1×1.
    if (tipo === 'UniqueArmours' || tipo === 'UniqueWeapons' || natW >= 80) return [2, 2];
    return [1, 1];
  }
  if (ratio >= 0.58) return [2, 3]; // armaduras de pecho, escudos, carcajes, ballestas (2/3 = 0,67)
  if (ratio >= 0.40) {
    // Relación 1:2: puede ser 1×2 (pequeño) o 2×4 (arcos, bastones, armas a dos manos).
    if (natW <= 60 && natH <= 120 && tipo !== 'UniqueWeapons') return [1, 2];
    return [2, 4];
  }
  if (ratio >= 0.28) return [1, 3]; // varitas, cetros, dagas, armas de 1 mano (1/3 = 0,33)
  return [1, 4];
}

/**
 * Correlación cruzada normalizada con media cero (Z-NCC) sobre RGB usando únicamente los píxeles
 * opacos del icono (`alpha >= 128`). Es invariante al brillo/oscurecido de objetos sin Tribute
 * suficiente e ignora el tinte del fondo de la celda.
 *
 * En objetos `1×1` se excluye la esquina superior izquierda (donde el juego dibuja la cantidad de pila).
 */
export function correlacionIcono(
  gridRgb: Uint8Array,
  gridW: number,
  col: number,
  fila: number,
  resCelda: number,
  firma: FirmaIcono,
  enmascararPila: boolean,
): number {
  const { w, h, rgba } = firma;
  if (w !== firma.cw * resCelda || h !== firma.ch * resCelda) return -1;
  const x0 = col * resCelda;
  const y0 = fila * resCelda;
  const maskX = enmascararPila ? Math.ceil(resCelda * 0.44) : 0;
  const maskY = enmascararPila ? Math.ceil(resCelda * 0.38) : 0;

  let n = 0;
  let sumA = 0;
  let sumB = 0;

  for (let py = 0; py < h; py++) {
    const gy = y0 + py;
    for (let px = 0; px < w; px++) {
      if (enmascararPila && px < maskX && py < maskY) continue;
      const fi = (py * w + px) * 4;
      if (rgba[fi + 3] < 128) continue;
      const gi = (gy * gridW + (x0 + px)) * 3;
      sumA += gridRgb[gi] + gridRgb[gi + 1] + gridRgb[gi + 2];
      sumB += rgba[fi] + rgba[fi + 1] + rgba[fi + 2];
      n += 3;
    }
  }

  if (n < 24) return -1;
  const meanA = sumA / n;
  const meanB = sumB / n;

  let num = 0;
  let denA = 0;
  let denB = 0;

  for (let py = 0; py < h; py++) {
    const gy = y0 + py;
    for (let px = 0; px < w; px++) {
      if (enmascararPila && px < maskX && py < maskY) continue;
      const fi = (py * w + px) * 4;
      if (rgba[fi + 3] < 128) continue;
      const gi = (gy * gridW + (x0 + px)) * 3;
      for (let c = 0; c < 3; c++) {
        const da = gridRgb[gi + c] - meanA;
        const db = rgba[fi + c] - meanB;
        num += da * db;
        denA += da * da;
        denB += db * db;
      }
    }
  }

  const denom = Math.sqrt(denA * denB);
  if (denom < 1e-6) return -1;
  return num / denom;
}

/**
 * Segmenta e identifica todos los objetos de la cuadrícula de Ritual combinando la máscara de celdas
 * ocupadas con el emparejamiento de plantillas por tamaño `(cw, ch)`.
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

  // Agrupa candidatos por tamaño `(cw, ch)` para filtrar en O(1).
  const porTamano = new Map<string, { cw: number; ch: number; lista: CandidatoConFirma[] }>();
  for (const c of candidatos) {
    const clave = `${c.firma.cw}x${c.firma.ch}`;
    let grupo = porTamano.get(clave);
    if (!grupo) {
      grupo = { cw: c.firma.cw, ch: c.firma.ch, lista: [] };
      porTamano.set(clave, grupo);
    }
    grupo.lista.push(c);
  }
  const grupos = [...porTamano.values()].sort((a, b) => b.cw * b.ch - a.cw * a.ch);

  const asignadas = new Uint8Array(columnas * filas);
  const detectados: ItemRitualDetectado[] = [];

  const cabeLibre = (col: number, fila: number, cw: number, ch: number): boolean => {
    if (col + cw > columnas || fila + ch > filas) return false;
    for (let dy = 0; dy < ch; dy++) {
      for (let dx = 0; dx < cw; dx++) {
        const idx = (fila + dy) * columnas + (col + dx);
        if (!ocupadas[idx] || asignadas[idx]) return false;
      }
    }
    return true;
  };

  for (let fila = 0; fila < filas; fila++) {
    for (let col = 0; col < columnas; col++) {
      const idx = fila * columnas + col;
      if (!ocupadas[idx] || asignadas[idx]) continue;

      let mejorMulti: { cand: CandidatoConFirma; score: number } | null = null;
      let mejor1x1: { cand: CandidatoConFirma; score: number } | null = null;

      for (const g of grupos) {
        if (!cabeLibre(col, fila, g.cw, g.ch)) continue;
        const es1x1 = g.cw === 1 && g.ch === 1;
        for (const cand of g.lista) {
          const score = correlacionIcono(gridRgb, gridW, col, fila, res, cand.firma, es1x1);
          if (es1x1) {
            if (!mejor1x1 || score > mejor1x1.score) mejor1x1 = { cand, score };
          } else {
            if (!mejorMulti || score > mejorMulti.score) mejorMulti = { cand, score };
          }
        }
      }

      // Si un objeto multi-celda encaja bien por encima del umbral, prevalece sobre un 1×1 salvo
      // que el 1×1 sea claramente superior (+0,12).
      let elegido: { cand: CandidatoConFirma; score: number } | null = null;
      if (mejorMulti && mejorMulti.score >= umbral) {
        if (mejor1x1 && mejor1x1.score > mejorMulti.score + 0.12) {
          elegido = mejor1x1;
        } else {
          elegido = mejorMulti;
        }
      } else if (mejor1x1 && mejor1x1.score >= umbral) {
        elegido = mejor1x1;
      }

      if (!elegido) {
        asignadas[idx] = 1;
        continue;
      }

      const { cw, ch } = elegido.cand.firma;
      for (let dy = 0; dy < ch; dy++) {
        for (let dx = 0; dx < cw; dx++) {
          asignadas[(fila + dy) * columnas + (col + dx)] = 1;
        }
      }

      const cantidad = cw === 1 && ch === 1 && (pilas[idx] ?? 0) > 0 ? pilas[idx] : 1;
      detectados.push({
        col,
        fila,
        cw,
        ch,
        nombre: elegido.cand.nombre,
        tipo: elegido.cand.tipo,
        valorUnitario: elegido.cand.valor,
        cantidad,
        valorTotal: elegido.cand.valor * cantidad,
        puntuacion: elegido.score,
        x: Math.round(grid_x + col * celda),
        y: Math.round(grid_y + fila * celda),
        ancho: Math.round(cw * celda),
        alto: Math.round(ch * celda),
      });
    }
  }

  return detectados;
}

/** Devuelve el índice del objeto con mayor valor total (> 0), o -1 si ninguno tiene valor positivo. */
export function marcarMejorRitual(items: readonly ItemRitualDetectado[]): number {
  let mejorIdx = -1;
  let mejorValor = 0;
  for (let i = 0; i < items.length; i++) {
    if (items[i].valorTotal > mejorValor) {
      mejorValor = items[i].valorTotal;
      mejorIdx = i;
    }
  }
  return mejorIdx;
}

/** Construye la lista de candidatos de Ritual (currency/omens/fragmentos + únicos) a partir de poe.ninja. */
export function construirCatalogoRitual(ninja: Ninja): CandidatoRitual[] {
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

  for (const p of ninja.todosLosExchange()) anadir(p);

  // Para únicos con varias variantes, se elige la más listada (la referencia habitual de poe.ninja).
  const porNombre = new Map<string, PrecioNinja>();
  for (const u of ninja.todosLosUnicos()) {
    if (!u.icono) continue;
    const k = u.nombre.toLowerCase();
    const prev = porNombre.get(k);
    if (!prev || (u.ofertas ?? 0) > (prev.ofertas ?? 0)) porNombre.set(k, u);
  }
  for (const u of porNombre.values()) anadir(u);

  return salida;
}

/** Serializa el mapa de firmas (`url -> FirmaIcono`) a JSON compacto para guardarlo en disco. */
export function serializarCacheFirmas(firmas: ReadonlyMap<string, FirmaIcono>): string {
  const obj: Record<string, FirmaSerializada> = {};
  for (const [url, f] of firmas) {
    obj[url] = { cw: f.cw, ch: f.ch, w: f.w, h: f.h, b64: codificarBase64(f.rgba) };
  }
  return JSON.stringify(obj);
}

/** Recupera el mapa de firmas desde el JSON cacheado en disco (ignora entradas corruptas). */
export function deserializarCacheFirmas(json: string): Map<string, FirmaIcono> {
  const mapa = new Map<string, FirmaIcono>();
  try {
    const raw = JSON.parse(json) as Record<string, FirmaSerializada>;
    if (!raw || typeof raw !== 'object') return mapa;
    for (const [url, v] of Object.entries(raw)) {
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

/** Decodifica un data URL de imagen en `<canvas>` y extrae su firma RGBA de `(cw*res) × (ch*res)`. */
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
  const [cw, ch] = tamanoEnCeldas(img.naturalWidth, img.naturalHeight, tipo);
  const w = cw * resCelda;
  const h = ch * resCelda;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  return { url, cw, ch, w, h, rgba: new Uint8Array(data) };
}
