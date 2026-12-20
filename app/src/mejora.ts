// Lógica pura de «¿Me mejora?» (Path of Building PoE2): tipos, cálculo de deltas,
// traducción de huecos, veredicto y formateo en español. Sin dependencias de Tauri.
import type { Item } from './item';

export type ClaveStat =
  | 'FullDPS'
  | 'CombinedDPS'
  | 'TotalDPS'
  | 'Life'
  | 'EnergyShield'
  | 'Mana'
  | 'Spirit'
  | 'Armour'
  | 'Evasion'
  | 'FireResist'
  | 'ColdResist'
  | 'LightningResist'
  | 'ChaosResist'
  | 'TotalEHP'
  | 'EffectiveMovementSpeedMod'
  | 'Str'
  | 'Dex'
  | 'Int';

export type Stats = Partial<Record<ClaveStat, number>>;

export interface BuildPob {
  nombre: string;
  ruta: string;
  modificada: number;
}

export interface EstadoPob {
  instalado: boolean;
  version?: string | null;
  builds: BuildPob[];
}

/** Cada cuánto se mira si la build ha cambiado en PoB2 (solo se leen las fechas de los archivos). */
export const REVISAR_POB_MS = 2 * 60_000;

/** Qué ha cambiado en PoB2 entre dos revisiones: algo de la lista, la build activa o la propia instalación. */
export function cambiosPob(antes: EstadoPob | null, ahora: EstadoPob, ruta: string): { lista: boolean; build: boolean; programa: boolean } {
  const fecha = (e: EstadoPob | null) => e?.builds.find((b) => b.ruta === ruta)?.modificada;
  const resumen = (e: EstadoPob | null) => JSON.stringify(e?.builds.map((b) => [b.ruta, b.modificada]).sort());
  const programa = antes !== null && (antes.instalado !== ahora.instalado || (antes.version ?? null) !== (ahora.version ?? null));
  return {
    lista: programa || resumen(antes) !== resumen(ahora),
    build: ruta !== '' && antes !== null && (programa || fecha(antes) !== fecha(ahora)),
    programa,
  };
}

export interface InfoBuildPob {
  nombre?: string;
  nivel?: number;
  clase?: string;
  ascendencia?: string;
}

export interface RespuestaBuildPob {
  build: InfoBuildPob;
}

export interface HuecoDeltaPob {
  hueco: string;
  actual?: string;
  /** Líneas de mods del item equipado en ese hueco. */
  mods?: string[];
  despues: Stats;
}

export interface RespuestaDeltaPob {
  item: string;
  build: InfoBuildPob;
  base: Stats;
  huecos: HuecoDeltaPob[];
}

export type VeredictoMejora = 'mejora' | 'empeora' | 'mixto' | 'igual';

export interface LineaMejora {
  /** `item:…` = propiedad del propio item (comparación básica sin PoB2, en equipado.ts). */
  clave: ClaveStat | 'DPS' | `item:${string}`;
  etiqueta: string;
  antes: number;
  despues: number;
  delta: number;
  porcentaje?: number;
  unidad?: '%';
  sentido: 'mejor' | 'peor';
}

export interface ResumenHuecoMejora {
  huecoOriginal: string;
  hueco: string;
  actual?: string;
  modsActual?: string[];
  lineas: LineaMejora[];
  veredicto: VeredictoMejora;
  /** Solo en la comparación básica (sin PoB2): mods que suben y bajan, y si es la propia pieza equipada. */
  basico?: { suben: number; bajan: number; mismo: boolean };
}

const MENOS = '−'; // signo menos tipográfico (U+2212)
const UMBRAL_ABS = 0.05;
const UMBRAL_PCT = 0.5;

const HUECOS_ES: Readonly<Record<string, string>> = {
  'Ring 1': 'Anillo 1',
  'Ring 2': 'Anillo 2',
  'Ring 3': 'Anillo 3',
  'Weapon 1': 'Arma 1',
  'Weapon 2': 'Arma 2',
  'Weapon 1 Swap': 'Arma 1 (alt.)',
  'Weapon 2 Swap': 'Arma 2 (alt.)',
  'Main Hand': 'Mano derecha',
  'Off Hand': 'Mano izquierda',
  Helmet: 'Casco',
  'Body Armour': 'Armadura',
  Gloves: 'Guantes',
  Boots: 'Botas',
  Amulet: 'Amuleto',
  Belt: 'Cinturón',
  Jewel: 'Joya',
};

const STATS_DIRECTOS: ReadonlyArray<{ clave: ClaveStat; etiqueta: string; unidad?: '%' }> = [
  { clave: 'Life', etiqueta: 'Vida' },
  { clave: 'EnergyShield', etiqueta: 'Escudo de energía' },
  { clave: 'Mana', etiqueta: 'Maná' },
  { clave: 'Spirit', etiqueta: 'Espíritu' },
  { clave: 'Armour', etiqueta: 'Armadura' },
  { clave: 'Evasion', etiqueta: 'Evasión' },
  { clave: 'FireResist', etiqueta: 'Res. fuego', unidad: '%' },
  { clave: 'ColdResist', etiqueta: 'Res. frío', unidad: '%' },
  { clave: 'LightningResist', etiqueta: 'Res. rayo', unidad: '%' },
  { clave: 'ChaosResist', etiqueta: 'Res. caos', unidad: '%' },
];

const STATS_ATRIBUTOS: ReadonlyArray<{ clave: ClaveStat; etiqueta: string }> = [
  { clave: 'Str', etiqueta: 'Fuerza' },
  { clave: 'Dex', etiqueta: 'Destreza' },
  { clave: 'Int', etiqueta: 'Inteligencia' },
];

const RAREZAS_EQUIPABLES: ReadonlySet<string> = new Set(['Normal', 'Magic', 'Rare', 'Unique']);
const CLASE_NO_EQUIPABLE =
  /\b(currency|gem|gems|map|maps|waystone|waystones|tablet|tablets|fragment|fragments|omen|omens|rune|runes|soul core|soul cores|logbook|logbooks|key|keys|coin|coins|ultimatum|barya|quest|misc)\b/i;

function esNumero(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function tieneAlgunDps(stats: Stats): boolean {
  return esNumero(stats.FullDPS) || esNumero(stats.CombinedDPS) || esNumero(stats.TotalDPS);
}

/** DPS representativo de unas stats de PoB2: FullDPS si > 0, si no CombinedDPS, si no TotalDPS. */
export function dpsDe(stats: Stats): number {
  if (esNumero(stats.FullDPS) && stats.FullDPS > 0) return stats.FullDPS;
  if (esNumero(stats.CombinedDPS) && stats.CombinedDPS > 0) return stats.CombinedDPS;
  if (esNumero(stats.TotalDPS) && stats.TotalDPS > 0) return stats.TotalDPS;
  return 0;
}

/** Traduce el nombre interno del hueco de PoB2 al español; si no se conoce, devuelve el original. */
export function traducirHueco(hueco: string): string {
  const directo = HUECOS_ES[hueco];
  if (directo) return directo;
  const anillo = /^Ring\s+(\d+)$/.exec(hueco);
  if (anillo) return `Anillo ${anillo[1]}`;
  const frasco = /^Flask\s+(\d+)$/.exec(hueco);
  if (frasco) return `Frasco ${frasco[1]}`;
  const talisman = /^Charm\s+(\d+)$/.exec(hueco);
  if (talisman) return `Talismán ${talisman[1]}`;
  return hueco;
}

/** Formatea un delta numérico con signo (+ / − tipográfico) y coma decimal. */
export function formatearDelta(n: number, decimales = 0): string {
  if (!Number.isFinite(n)) return '0';
  const d = Math.max(0, Math.floor(decimales));
  const factor = 10 ** d;
  const redondeado = Math.round(n * factor) / factor;
  if (redondeado === 0) {
    return d > 0 ? `0,${'0'.repeat(d)}` : '0';
  }
  const signo = redondeado > 0 ? '+' : MENOS;
  const cuerpo = Math.abs(redondeado).toFixed(d).replace('.', ',');
  return `${signo}${cuerpo}`;
}

/** Formatea el valor y porcentaje de una línea de mejora (p. ej. "+12,3 (+1,2 %)", "+30 %", "−18"). */
export function formatearValorLinea(linea: LineaMejora): string {
  let decimales = 0;
  if (linea.clave === 'DPS') {
    decimales = Math.abs(linea.delta) < 1000 ? 1 : 0;
  } else if (linea.clave === 'EffectiveMovementSpeedMod') {
    decimales = Math.abs(linea.delta - Math.round(linea.delta)) > 0.05 ? 1 : 0;
  } else if (Math.abs(linea.delta) < 10 && Math.abs(linea.delta - Math.round(linea.delta)) > 0.05) {
    decimales = 1;
  }
  const base = `${formatearDelta(linea.delta, decimales)}${linea.unidad ? ` ${linea.unidad}` : ''}`;
  if (linea.porcentaje !== undefined) {
    return `${base} (${formatearDelta(linea.porcentaje, 1)} %)`;
  }
  return base;
}

/** Etiqueta visible en español para el veredicto. */
export function etiquetaVeredicto(veredicto: VeredictoMejora): string {
  switch (veredicto) {
    case 'mejora':
      return 'Mejora';
    case 'empeora':
      return 'Empeora';
    case 'mixto':
      return 'Mixto';
    case 'igual':
      return 'Igual';
  }
}

/** Indica si un item parseado puede equiparse para evaluarlo con PoB2. */
export function esEquipableParaPob(item: Pick<Item, 'idioma' | 'rareza' | 'clase'> | null | undefined): boolean {
  if (!item || item.idioma !== 'en') return false;
  if (!RAREZAS_EQUIPABLES.has(item.rareza)) return false;
  if (CLASE_NO_EQUIPABLE.test(item.clase)) return false;
  return true;
}

function calcularVeredicto(lineas: LineaMejora[]): VeredictoMejora {
  if (lineas.length === 0) return 'igual';

  const dps = lineas.find((l) => l.clave === 'DPS');
  const ehp = lineas.find((l) => l.clave === 'TotalEHP');

  const dpsSube = dps !== undefined && dps.delta > 0;
  const dpsBaja = dps !== undefined && dps.delta < 0;
  const ehpSube = ehp !== undefined && ehp.delta > 0;
  const ehpBaja = ehp !== undefined && ehp.delta < 0;

  if (!dpsBaja && !ehpBaja && (dpsSube || ehpSube)) return 'mejora';

  const dpsBajaFuerte = dpsBaja && (dps.porcentaje === undefined || dps.porcentaje < -2);
  const ehpBajaFuerte = ehpBaja && (ehp.porcentaje === undefined || ehp.porcentaje < -2);

  if ((dpsBaja && ehpBaja) || (dpsBajaFuerte && !ehpSube) || (ehpBajaFuerte && !dpsSube)) {
    return 'empeora';
  }

  return 'mixto';
}

function resumirHueco(base: Stats, hueco: HuecoDeltaPob): ResumenHuecoMejora {
  const lineas: LineaMejora[] = [];
  const d = hueco.despues ?? {};

  // 1. DPS
  if (tieneAlgunDps(base) || tieneAlgunDps(d)) {
    const antes = dpsDe(base);
    const despues = dpsDe(d);
    const delta = despues - antes;
    const porcentaje = antes > 0 ? (delta / antes) * 100 : undefined;
    const relevante = porcentaje !== undefined ? Math.abs(porcentaje) > UMBRAL_PCT : Math.abs(delta) > UMBRAL_ABS;
    if (relevante) {
      lineas.push({
        clave: 'DPS',
        etiqueta: 'DPS',
        antes,
        despues,
        delta,
        ...(porcentaje !== undefined ? { porcentaje } : {}),
        sentido: delta > 0 ? 'mejor' : 'peor',
      });
    }
  }

  // 2. EHP (requiere valores finitos en ambos lados; PoB puede devolver infinito/null)
  if (esNumero(base.TotalEHP) && esNumero(d.TotalEHP)) {
    const antes = base.TotalEHP;
    const despues = d.TotalEHP;
    const delta = despues - antes;
    const porcentaje = antes > 0 ? (delta / antes) * 100 : undefined;
    const relevante = porcentaje !== undefined ? Math.abs(porcentaje) > UMBRAL_PCT : Math.abs(delta) > UMBRAL_ABS;
    if (relevante) {
      lineas.push({
        clave: 'TotalEHP',
        etiqueta: 'EHP',
        antes,
        despues,
        delta,
        ...(porcentaje !== undefined ? { porcentaje } : {}),
        sentido: delta > 0 ? 'mejor' : 'peor',
      });
    }
  }

  // 3..12. Vida, ES, Maná, Espíritu, Armadura, Evasión, resistencias
  for (const def of STATS_DIRECTOS) {
    const bVal = base[def.clave];
    const dVal = d[def.clave];
    if (!esNumero(bVal) && !esNumero(dVal)) continue;
    const antes = esNumero(bVal) ? bVal : 0;
    const despues = esNumero(dVal) ? dVal : 0;
    const delta = despues - antes;
    if (Math.abs(delta) > UMBRAL_ABS) {
      lineas.push({
        clave: def.clave,
        etiqueta: def.etiqueta,
        antes,
        despues,
        delta,
        ...(def.unidad ? { unidad: def.unidad } : {}),
        sentido: delta > 0 ? 'mejor' : 'peor',
      });
    }
  }

  // 13. Vel. movimiento (multiplicador: 1.181 = +18,1 %; se muestra la diferencia en puntos %)
  if (esNumero(base.EffectiveMovementSpeedMod) && esNumero(d.EffectiveMovementSpeedMod)) {
    const antes = (base.EffectiveMovementSpeedMod - 1) * 100;
    const despues = (d.EffectiveMovementSpeedMod - 1) * 100;
    const delta = (d.EffectiveMovementSpeedMod - base.EffectiveMovementSpeedMod) * 100;
    if (Math.abs(delta) > UMBRAL_ABS) {
      lineas.push({
        clave: 'EffectiveMovementSpeedMod',
        etiqueta: 'Vel. movimiento',
        antes,
        despues,
        delta,
        unidad: '%',
        sentido: delta > 0 ? 'mejor' : 'peor',
      });
    }
  }

  // 14..16. Atributos
  for (const def of STATS_ATRIBUTOS) {
    const bVal = base[def.clave];
    const dVal = d[def.clave];
    if (!esNumero(bVal) && !esNumero(dVal)) continue;
    const antes = esNumero(bVal) ? bVal : 0;
    const despues = esNumero(dVal) ? dVal : 0;
    const delta = despues - antes;
    if (Math.abs(delta) > UMBRAL_ABS) {
      lineas.push({
        clave: def.clave,
        etiqueta: def.etiqueta,
        antes,
        despues,
        delta,
        sentido: delta > 0 ? 'mejor' : 'peor',
      });
    }
  }

  return {
    huecoOriginal: hueco.hueco,
    hueco: traducirHueco(hueco.hueco),
    ...(hueco.actual ? { actual: hueco.actual } : {}),
    ...(hueco.mods?.length ? { modsActual: hueco.mods } : {}),
    lineas,
    veredicto: calcularVeredicto(lineas),
  };
}

/** Resume los cambios por cada hueco devuelto por `pob_delta`. */
export function resumirMejora(resp: RespuestaDeltaPob): ResumenHuecoMejora[] {
  const base = resp.base ?? {};
  return (resp.huecos ?? []).map((h) => resumirHueco(base, h));
}

const PRIORIDAD_VEREDICTO: Readonly<Record<VeredictoMejora, number>> = {
  mejora: 3,
  mixto: 2,
  igual: 1,
  empeora: 0,
};

/** Elige el hueco más favorable (para destacar el veredicto global cuando hay varios, p. ej. dos anillos). */
export function mejorHueco(huecos: readonly ResumenHuecoMejora[]): ResumenHuecoMejora | undefined {
  if (huecos.length === 0) return undefined;
  return huecos.reduce((mejor, actual) => {
    if (actual.basico && mejor.basico) {
      if (actual.basico.mismo !== mejor.basico.mismo) return actual.basico.mismo ? actual : mejor;
      const neto = (h: ResumenHuecoMejora) => h.basico!.suben - h.basico!.bajan;
      return neto(actual) > neto(mejor) ? actual : mejor;
    }
    const pA = PRIORIDAD_VEREDICTO[actual.veredicto];
    const pM = PRIORIDAD_VEREDICTO[mejor.veredicto];
    if (pA !== pM) return pA > pM ? actual : mejor;
    const dpsA = actual.lineas.find((l) => l.clave === 'DPS')?.porcentaje ?? 0;
    const dpsM = mejor.lineas.find((l) => l.clave === 'DPS')?.porcentaje ?? 0;
    if (dpsA !== dpsM) return dpsA > dpsM ? actual : mejor;
    const ehpA = actual.lineas.find((l) => l.clave === 'TotalEHP')?.porcentaje ?? 0;
    const ehpM = mejor.lineas.find((l) => l.clave === 'TotalEHP')?.porcentaje ?? 0;
    return ehpA > ehpM ? actual : mejor;
  });
}

// ---- Comparación mod a mod con el item equipado (estilo Diablo IV: ▲ verde mejor, ▼ roja peor) ----

export type ComparacionMod = 'sube' | 'baja' | 'igual' | 'nuevo';

export interface DetalleComparacion {
  estado: ComparacionMod;
  /** Diferencia con el equipado (media en rangos «Adds X to Y»); solo en sube/baja. */
  delta?: number;
  /** Línea equivalente del item equipado. */
  equipado?: string;
}

/** Quita los rangos de la copia avanzada («10(6-10)» → «10») y la marca final «(implicit)», etc. */
function limpiarMod(texto: string): string {
  return texto
    .replace(/(\d)\(\s*[+-]?\d+(?:\.\d+)?(?:\s*[-–]\s*[+-]?\d+(?:\.\d+)?)?\s*\)/g, '$1')
    .replace(/\s*\((implicit|rune|enchant|crafted|desecrated|fractured|augmented)\)\s*$/i, '');
}

/** Texto del mod sin números («+#% to Fire Resistance»), para emparejar el mismo mod en dos items. */
export function plantillaMod(texto: string): string {
  return limpiarMod(texto)
    .replace(/[+-]?\d+(?:\.\d+)?/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function valorMedio(texto: string): number | undefined {
  const nums = (limpiarMod(texto).match(/[+-]?\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (!nums.length) return undefined;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/**
 * Compara un mod del item analizado con el mismo mod (misma plantilla) del item equipado.
 * «nuevo» si el equipado no lo tiene; undefined si no hay equipado o el mod no lleva números.
 */
export function compararConEquipado(texto: string, modsEquipado: readonly string[] | undefined): DetalleComparacion | undefined {
  if (!modsEquipado?.length) return undefined;
  const v = valorMedio(texto);
  if (v === undefined) return undefined;
  const plantilla = plantillaMod(texto);
  const iguales = modsEquipado.filter((m) => plantillaMod(m) === plantilla);
  const valores = iguales.map(valorMedio).filter((x): x is number => x !== undefined);
  // Como en Diablo IV, un mod que lo equipado no tiene cuenta entero como ganancia.
  if (!valores.length) return { estado: 'nuevo', delta: v };
  const ref = valores.reduce((a, b) => a + b, 0);
  const delta = v - ref;
  if (Math.abs(delta) < 1e-9) return { estado: 'igual', equipado: iguales[0] };
  return { estado: delta > 0 ? 'sube' : 'baja', delta, equipado: iguales[0] };
}

/** Referencia para las flechas: mods del item equipado en el hueco con el que se compara. */
export interface ReferenciaEquipado {
  hueco: string;
  actual?: string;
  mods: string[];
}

/** El mejor hueco de «¿Me mejora?» como referencia de comparación, si tiene mods equipados. */
export function referenciaEquipado(mejora: readonly ResumenHuecoMejora[] | null | undefined): ReferenciaEquipado | undefined {
  if (!mejora?.length) return undefined;
  const h = mejorHueco(mejora);
  return h?.modsActual?.length ? { hueco: h.hueco, ...(h.actual ? { actual: h.actual } : {}), mods: h.modsActual } : undefined;
}

const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function fmtDelta(d: number, pct: boolean): string {
  const abs = Math.abs(d);
  const txt = Number.isInteger(abs) ? String(abs) : abs.toFixed(abs < 10 ? 1 : 0).replace('.', ',');
  return `${d >= 0 ? '+' : MENOS}${txt}${pct ? '%' : ''}`;
}

/**
 * Marcas de comparación para una línea de mod, al estilo de Diablo IV: tras el mod, la diferencia con lo
 * equipado entre paréntesis, en verde si gana y en rojo si pierde («(+4)», «(−12%)»). Un mod que lo equipado
 * no tiene suma su valor entero. `antes` queda vacío (se mantiene por compatibilidad de llamadas).
 */
export function marcasEquipado(texto: string, ref: ReferenciaEquipado | undefined, modsItem: readonly string[] = []): { antes: string; despues: string } {
  const vacio = { antes: '', despues: '' };
  if (!ref) return vacio;
  // Mod repetido en el item (runa + explícito): se compara la suma y se muestra solo en la última línea, «en total».
  const plantilla = plantillaMod(texto);
  const iguales = modsItem.filter((m) => plantillaMod(m) === plantilla);
  if (iguales.length > 1) {
    if (iguales[iguales.length - 1] !== texto) return vacio;
    return { antes: '', despues: marcasContraItem(iguales, ref.mods)[iguales.length - 1] };
  }
  const c = compararConEquipado(texto, ref.mods);
  if (!c || c.estado === 'igual' || c.delta === undefined) return vacio;
  const donde = `${ref.hueco}${ref.actual ? ` (${ref.actual})` : ''}`;
  const titulo = c.estado === 'nuevo'
    ? `Lo equipado en ${donde} no tiene este mod`
    : `Equipado en ${donde}: ${c.equipado ?? ''}`;
  const pct = /%/.test(texto);
  const cls = c.estado === 'baja' ? 'baja' : 'sube';
  return { antes: '', despues: ` <span class="cmp-delta ${cls}" title="${escAttr(titulo)}">(${fmtDelta(c.delta, pct)})</span>` };
}

/** Mods del item equipado que el analizado no tiene (se perderían al cambiarlo). */
export function modsPerdidos(modsItem: readonly string[], ref: ReferenciaEquipado | undefined): string[] {
  if (!ref) return [];
  const propias = new Set(modsItem.map(plantillaMod));
  return ref.mods.filter((m) => !propias.has(plantillaMod(m)) && valorMedio(m) !== undefined);
}

/** Bloque «Pierdes de lo equipado»: cada mod que se perdería, en rojo y con su valor en negativo. */
export function perdidosHtml(modsItem: readonly string[], ref: ReferenciaEquipado | undefined): string {
  const perdidos = modsPerdidos(modsItem, ref);
  if (!perdidos.length || !ref) return '';
  const donde = `${ref.hueco}${ref.actual ? ` · ${ref.actual}` : ''}`;
  const filas = perdidos
    .map((m) => {
      const v = valorMedio(m)!;
      return `<div class="perdido-linea"><span class="perdido-txt">${escAttr(m)}</span> <span class="cmp-delta baja">(${fmtDelta(-v, /%/.test(m))})</span></div>`;
    })
    .join('');
  // Desplegable, cerrado por defecto; se recuerda si el usuario lo deja abierto (los repintados no lo cierran).
  const abierto = leerPerdidosAbierto() ? ' open' : '';
  return `<details class="perdidos" data-perdidos${abierto} title="${escAttr(`Mods de lo equipado en ${donde} que este item no tiene`)}"><summary class="perdidos-tit">Pierdes de lo equipado: ${perdidos.length} mod${perdidos.length === 1 ? '' : 's'} <span class="perdidos-donde">(${escAttr(donde)})</span></summary>${filas}</details>`;
}

// ---- Ofertas del trade comparadas con el item del price check ----

/**
 * Para cada mod de una oferta, la diferencia con el item analizado en HTML («(+8)» verde, «(−4%)» rojo) o ''.
 * Si un mod se repite (runa + explícito), se compara la suma y se muestra solo en la primera línea.
 */
export function marcasContraItem(modsOferta: readonly string[], modsItem: readonly string[]): string[] {
  if (!modsItem.length) return modsOferta.map(() => '');
  const sumar = (mods: readonly string[], plantilla: string) => {
    const iguales = mods.filter((m) => plantillaMod(m) === plantilla);
    return { iguales, total: iguales.reduce((a, m) => a + (valorMedio(m) ?? 0), 0) };
  };
  // Si la oferta repite el mod en varias líneas (implícito + explícito), la diferencia va en la última y dice «en total».
  const ultima = new Map<string, number>();
  modsOferta.forEach((texto, i) => ultima.set(plantillaMod(texto), i));
  return modsOferta.map((texto, i) => {
    const plantilla = plantillaMod(texto);
    if (valorMedio(texto) === undefined || ultima.get(plantilla) !== i) return '';
    const mio = sumar(modsItem, plantilla);
    const suya = sumar(modsOferta, plantilla);
    const delta = suya.total - mio.total;
    if (Math.abs(delta) < 1e-9) return '';
    const varias = suya.iguales.length > 1;
    const titulo = [
      varias ? `Suma de la oferta: ${suya.iguales.map(limpiarMod).join(' + ')}` : '',
      mio.iguales.length ? `Tu item: ${mio.iguales.map(limpiarMod).join(' + ')}` : 'Tu item no tiene este mod',
    ].filter(Boolean).join(' · ');
    return ` <span class="cmp-delta ${delta > 0 ? 'sube' : 'baja'}" title="${escAttr(titulo)}">(${fmtDelta(delta, /%/.test(texto))}${varias ? ' en total' : ''})</span>`;
  });
}

/** Mods del item analizado que la oferta no tiene, en rojo. Vacío si la oferta no trae mods (p. ej. sin identificar). */
export function faltanEnOfertaHtml(modsOferta: readonly string[], modsItem: readonly string[], titulo = 'Le falta de tu item'): string {
  if (!modsOferta.length) return '';
  const faltan = modsPerdidos(modsOferta, { hueco: '', mods: [...modsItem] });
  if (!faltan.length) return '';
  const filas = faltan
    .map((m) => `<div class="perdido-linea"><span class="perdido-txt">${escAttr(limpiarMod(m))}</span> <span class="cmp-delta baja">(${fmtDelta(-valorMedio(m)!, /%/.test(m))})</span></div>`)
    .join('');
  return `<div class="faltan-oferta"><div class="faltan-tit">${titulo}</div>${filas}</div>`;
}

const CLAVE_PERDIDOS_ABIERTO = 'onmypath.perdidosAbierto';

function leerPerdidosAbierto(): boolean {
  try {
    return globalThis.localStorage?.getItem(CLAVE_PERDIDOS_ABIERTO) === '1';
  } catch {
    return false;
  }
}

// «toggle» no burbujea: se escucha en captura para todos los desplegables de mods perdidos.
if (typeof document !== 'undefined') {
  document.addEventListener(
    'toggle',
    (ev) => {
      const el = ev.target;
      if (!(el instanceof HTMLDetailsElement) || !el.hasAttribute('data-perdidos')) return;
      try {
        localStorage.setItem(CLAVE_PERDIDOS_ABIERTO, el.open ? '1' : '0');
      } catch {
        /* sin almacenamiento */
      }
    },
    true,
  );
}
