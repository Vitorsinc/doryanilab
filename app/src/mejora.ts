// Lógica pura de «¿Me mejora?» (Path of Building PoE2): tipos, cálculo de deltas,
// traducción de huecos, veredicto y formateo en español. Sin dependencias de Tauri.
import { COMA, PCT, tx } from './i18n';
import type { LineaPropiedad } from './propiedades';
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
  | 'FireResistMax'
  | 'ColdResistMax'
  | 'LightningResistMax'
  | 'ChaosResistMax'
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
  /** Pegada en la app como código, no guardada desde PoB2. */
  pegada?: boolean;
}

export interface EstadoPob {
  /** Hay PoB2 para calcular: instalado por el usuario o descargado por la app. */
  instalado: boolean;
  /** El que se usa es el descargado por la app. */
  propio?: boolean;
  version?: string | null;
  /** Versión anterior a la que se puede volver tras actualizar desde la app el PoB2 instalado. */
  volver?: string | null;
  /** Cambia al guardar cómo se calcula una build. */
  calculo?: number;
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
  /** Habilidad y tipo de enemigo con los que se calcula. */
  habilidad?: string;
  enemigo?: string;
}

export interface RespuestaBuildPob {
  build: InfoBuildPob;
}

export interface HuecoDeltaPob {
  hueco: string;
  actual?: string;
  /** El item es a dos manos y sustituye a las piezas de las dos: `actual`, `mods` y `propiedades` son de ambas. */
  dosManos?: boolean;
  /** La pieza equipada es del mismo tipo que el item (las dos, espadas a dos manos). */
  mismoTipo?: boolean;
  /** Líneas de mods del item equipado en ese hueco. */
  mods?: string[];
  /** Cuántas de las primeras líneas de `mods` no son explícitas. */
  nImplicitos?: number;
  /** Propiedades calculadas del item equipado (Armour, Evasion, ES, DPS, crítico, etc.). */
  propiedades?: LineaPropiedad[];
  /** Stats antes del cambio con el set de armas de ese hueco. Sin ellas valen las generales. */
  base?: Stats;
  /** Habilidad con la que se calcula el DPS, si con ese set de armas no es la principal de la build. */
  habilidad?: string;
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
  /** Resistencia que estaba en su máximo y con el cambio queda por debajo: valor y máximo tras el cambio. */
  capPerdido?: { valor: number; maximo: number };
}

export interface ResumenHuecoMejora {
  huecoOriginal: string;
  hueco: string;
  actual?: string;
  modsActual?: string[];
  /** Cuántas de las primeras líneas de `modsActual` no son explícitas (implícitos, runas, encantamientos). */
  nImplicitosActual?: number;
  /** Propiedades de la pieza equipada (DPS, defensas, habilidad…). */
  propsActual?: LineaPropiedad[];
  lineas: LineaMejora[];
  veredicto: VeredictoMejora;
  /** El item es la pieza que la build lleva en este hueco (puede haber cambiado algo desde que se guardó). */
  propio?: boolean;
  /** La pieza equipada es del mismo tipo que el item. */
  mismoTipo?: boolean;
  /** El usuario ha pedido comparar con este hueco. */
  elegido?: boolean;
  /** Solo en la comparación básica (sin PoB2): mods que suben y bajan, y si es la propia pieza equipada. */
  basico?: { suben: number; bajan: number; mismo: boolean };
}

const MENOS = '−'; // signo menos tipográfico (U+2212)
const UMBRAL_ABS = 0.05;
const UMBRAL_PCT = 0.5;

const HUECOS_ES: Readonly<Record<string, string>> = {
  'Ring 1': tx('Anillo 1'),
  'Ring 2': tx('Anillo 2'),
  'Ring 3': tx('Anillo 3'),
  'Weapon 1': tx('Arma 1'),
  'Weapon 2': tx('Arma 2'),
  'Weapon 1 Swap': tx('Arma 1 (set 2)'),
  'Weapon 2 Swap': tx('Arma 2 (set 2)'),
  'Weapon 1 Set 3': tx('Arma 1 (set 3)'),
  'Weapon 2 Set 3': tx('Arma 2 (set 3)'),
  'Main Hand': tx('Mano derecha'),
  'Off Hand': tx('Mano izquierda'),
  Helmet: tx('Casco'),
  'Body Armour': tx('Armadura'),
  Gloves: tx('Guantes'),
  Boots: tx('Botas'),
  Amulet: tx('Amuleto'),
  Belt: tx('Cinturón'),
  Jewel: tx('Joya'),
};

const STATS_DIRECTOS: ReadonlyArray<{ clave: ClaveStat; etiqueta: string; unidad?: '%' }> = [
  { clave: 'Life', etiqueta: tx('Vida') },
  { clave: 'EnergyShield', etiqueta: tx('Escudo de energía') },
  { clave: 'Mana', etiqueta: tx('Maná') },
  { clave: 'Spirit', etiqueta: tx('Espíritu') },
  { clave: 'Armour', etiqueta: tx('Armadura') },
  { clave: 'Evasion', etiqueta: tx('Evasión') },
  { clave: 'FireResist', etiqueta: tx('Res. fuego'), unidad: '%' },
  { clave: 'ColdResist', etiqueta: tx('Res. frío'), unidad: '%' },
  { clave: 'LightningResist', etiqueta: tx('Res. rayo'), unidad: '%' },
  { clave: 'ChaosResist', etiqueta: tx('Res. caos'), unidad: '%' },
];

/** Máximo de resistencia del juego, si PoB2 no dice el de la build. */
const CAP_RESISTENCIA = 75;

const CAPS: Partial<Record<ClaveStat, ClaveStat>> = {
  FireResist: 'FireResistMax',
  ColdResist: 'ColdResistMax',
  LightningResist: 'LightningResistMax',
  ChaosResist: 'ChaosResistMax',
};

/** Solo avisa de lo que se pierde: la resistencia sobrante absorbida o una que ya no llegaba no cuentan. */
function capPerdido(clave: ClaveStat, base: Stats, despues: Stats): LineaMejora['capPerdido'] {
  const claveMax = CAPS[clave];
  const antes = base[clave];
  const ahora = despues[clave];
  if (!claveMax || !esNumero(antes) || !esNumero(ahora) || ahora >= antes) return undefined;
  const maxAntes = base[claveMax] ?? CAP_RESISTENCIA;
  const maximo = despues[claveMax] ?? maxAntes;
  return antes >= maxAntes && ahora < maximo ? { valor: Math.round(ahora), maximo: Math.round(maximo) } : undefined;
}

/** «Pierdes el cap: 60 % de 75 %», o '' si la línea no lo pierde. */
export function textoCapPerdido(l: LineaMejora): string {
  return l.capPerdido ? tx`Pierdes el cap: se queda en ${l.capPerdido.valor} % de ${l.capPerdido.maximo} %` : '';
}

/** Etiqueta «cap 60/75» junto a la línea, en la pestaña Upgrade del overlay. */
export function avisoCapHtml(l: LineaMejora): string {
  if (!l.capPerdido) return '';
  const titulo = `${l.etiqueta}. ${textoCapPerdido(l)}`;
  return `<span class="cap-perdido" title="${escAttr(titulo)}">cap ${l.capPerdido.valor}/${l.capPerdido.maximo}</span>`;
}

const STATS_ATRIBUTOS: ReadonlyArray<{ clave: ClaveStat; etiqueta: string }> = [
  { clave: 'Str', etiqueta: tx('Fuerza') },
  { clave: 'Dex', etiqueta: tx('Destreza') },
  { clave: 'Int', etiqueta: tx('Inteligencia') },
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
export function traducirHueco(hueco: string, indice?: number): string {
  const directo = HUECOS_ES[hueco];
  if (directo) return directo;
  const anillo = /^Ring\s+(\d+)$/.exec(hueco);
  if (anillo) return tx`Anillo ${anillo[1]}`;
  const frasco = /^Flask\s+(\d+)$/.exec(hueco);
  if (frasco) return tx`Frasco ${frasco[1]}`;
  const talisman = /^Charm\s+(\d+)$/.exec(hueco);
  if (talisman) return tx`Talismán ${talisman[1]}`;
  if (/^Jewel\s+\d+$/.test(hueco)) return indice ? tx`Joya ${indice}` : tx('Joya');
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
  const cuerpo = Math.abs(redondeado).toFixed(d).replace('.', COMA);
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
    return `${base} (${formatearDelta(linea.porcentaje, 1)}${PCT})`;
  }
  return base;
}

/** Etiqueta visible en español para el veredicto. */
export function etiquetaVeredicto(veredicto: VeredictoMejora): string {
  switch (veredicto) {
    case 'mejora':
      return tx('Mejora');
    case 'empeora':
      return tx('Empeora');
    case 'mixto':
      return tx('Mixto');
    case 'igual':
      return tx('Igual');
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
        etiqueta: hueco.habilidad ? tx`DPS de ${hueco.habilidad}` : 'DPS',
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
      const cap = capPerdido(def.clave, base, d);
      lineas.push({
        clave: def.clave,
        etiqueta: def.etiqueta,
        antes,
        despues,
        delta,
        ...(def.unidad ? { unidad: def.unidad } : {}),
        sentido: delta > 0 ? 'mejor' : 'peor',
        ...(cap ? { capPerdido: cap } : {}),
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
        etiqueta: tx('Vel. movimiento'),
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
    hueco: hueco.dosManos ? nombreDosManos(hueco.hueco) : traducirHueco(hueco.hueco),
    ...(hueco.actual ? { actual: hueco.actual } : {}),
    ...(hueco.mods?.length ? { modsActual: hueco.mods } : {}),
    ...(hueco.nImplicitos !== undefined ? { nImplicitosActual: hueco.nImplicitos } : {}),
    ...(hueco.propiedades?.length ? { propsActual: hueco.propiedades } : {}),
    lineas,
    veredicto: calcularVeredicto(lineas),
  };
}

/**
 * El item es la pieza equipada en ese hueco. En los raros basta el nombre, así se reconoce aunque se le haya cambiado
 * una runa; en los demás el nombre se repite y tienen que coincidir también los mods.
 */
function esLaEquipada(item: Item, hueco: HuecoDeltaPob): boolean {
  if (!hueco.actual || !item.nombre) return false;
  if (hueco.actual !== item.nombre && !hueco.actual.startsWith(`${item.nombre}, `)) return false;
  if (item.rareza === 'Rare') return true;
  return item.mods.every((m) => {
    const c = compararConEquipado(m.texto, hueco.mods);
    return !c || c.estado === 'igual';
  });
}

/** Las dos manos de un set, para un arma que las ocupa enteras. */
function nombreDosManos(hueco: string): string {
  if (hueco.endsWith(' Swap')) return tx('Armas 1 y 2 (set 2)');
  return hueco.endsWith(' Set 3') ? tx('Armas 1 y 2 (set 3)') : tx('Armas 1 y 2');
}

/** Resume los cambios por cada hueco devuelto por `pob_delta`. Con `item`, marca el hueco donde ya va puesto. */
export function resumirMejora(resp: RespuestaDeltaPob, item?: Item | null): ResumenHuecoMejora[] {
  const base = resp.base ?? {};
  return (resp.huecos ?? []).map((h) => ({
    ...resumirHueco(h.base ?? base, h),
    ...(h.mismoTipo ? { mismoTipo: true } : {}),
    ...(item && esLaEquipada(item, h) ? { propio: true } : {}),
  }));
}

/** Marca el hueco con el que el usuario quiere comparar; sin él, o si ya no existe, lo decide la app. */
export function conHuecoElegido(huecos: readonly ResumenHuecoMejora[], elegido: string | null): ResumenHuecoMejora[] {
  return huecos.map(({ elegido: _, ...h }) => (h.huecoOriginal === elegido ? { ...h, elegido: true } : h));
}

const PRIORIDAD_VEREDICTO: Readonly<Record<VeredictoMejora, number>> = {
  mejora: 3,
  mixto: 2,
  igual: 1,
  empeora: 0,
};

/** El hueco donde el item más mejora, sin mirar qué lleva puesto cada uno. */
export function huecoMasFavorable(huecos: readonly ResumenHuecoMejora[]): ResumenHuecoMejora | undefined {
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

/**
 * Hueco con el que se compara: el elegido por el usuario; si no, aquel donde el item ya va puesto; si no, uno con una
 * pieza de su tipo. Entre iguales, el más favorable. Sin esto, un arma puesta se compararía con el set más flojo.
 */
export function mejorHueco(huecos: readonly ResumenHuecoMejora[]): ResumenHuecoMejora | undefined {
  const nivel = (h: ResumenHuecoMejora) => (h.elegido ? 3 : h.propio || h.basico?.mismo ? 2 : h.mismoTipo ? 1 : 0);
  const mejor = Math.max(...huecos.map(nivel));
  return huecoMasFavorable(huecos.filter((h) => nivel(h) === mejor));
}

/** Veredicto de un hueco; «Equipado» si el item es la pieza que ya va ahí y no cambia nada. */
export function etiquetaHueco(h: ResumenHuecoMejora): string {
  return h.propio && h.veredicto === 'igual' ? tx('Equipado') : etiquetaVeredicto(h.veredicto);
}

/** Nombre de un hueco junto a los demás: con varios sets de armas, el primero también se nombra. */
export function nombreHuecoComparado(h: ResumenHuecoMejora, huecos: readonly ResumenHuecoMejora[]): string {
  const conSets = huecos.some((x) => / (Swap|Set 3)$/.test(x.huecoOriginal));
  return conSets && /^Weapon \d$/.test(h.huecoOriginal) && !/\(set/.test(h.hueco) ? `${h.hueco} (set 1)` : h.hueco;
}

/** Verdadero si el hueco lleva ya el mismo item que se está analizando. */
export const esHuecoPropio = (h: ResumenHuecoMejora): boolean => Boolean(h.propio || h.basico?.mismo);

/** Botones para elegir con qué hueco o set se compara, si hay más de uno (sin el propio item). */
export function selectorHuecoHtml(huecos: readonly ResumenHuecoMejora[] | null | undefined): string {
  if (!huecos) return '';
  const otros = huecos.filter((h) => !esHuecoPropio(h));
  if (otros.length < 2) return '';
  const usado = mejorHueco(otros);
  const botones = otros.map((h) => {
    const titulo = h.actual ?? tx('Vacío');
    return `<button type="button" class="of-orden-op${h === usado ? ' activo' : ''}" data-comparar-con="${escAttr(h.huecoOriginal)}" aria-pressed="${h === usado}" title="${escAttr(titulo)}">${escAttr(nombreHuecoComparado(h, huecos))}</button>`;
  }).join('');
  return `<div class="of-orden comparar-con"><span class="of-orden-etq">${tx`Comparar con`}</span>${botones}</div>`;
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
  nImplicitos?: number;
  propiedades?: LineaPropiedad[];
}

/** El hueco de `mejorHueco` como referencia de comparación, si tiene mods equipados. */
export function referenciaEquipado(mejora: readonly ResumenHuecoMejora[] | null | undefined): ReferenciaEquipado | undefined {
  if (!mejora?.length) return undefined;
  const h = mejorHueco(mejora);
  return h?.modsActual?.length ? { hueco: h.hueco, ...(h.actual ? { actual: h.actual } : {}), mods: h.modsActual, ...(h.nImplicitosActual !== undefined ? { nImplicitos: h.nImplicitosActual } : {}), ...(h.propsActual ? { propiedades: h.propsActual } : {}) } : undefined;
}

const PROPIEDAD_SIN_COMPARAR = /^(Item Rarity|Item Level|Requires Level)$/;
/** «DPS (Q20)» se compara con «DPS», y cada habilidad concedida con la misma habilidad. */
const claveDePropiedad = (l: LineaPropiedad) =>
  l.etiqueta === 'Grants Skill' ? `skill:${l.valor.replace(/^Level \d+ /, '')}` : l.etiqueta.replace(/ \(Q20\)$/, '');

/** Diferencia de una propiedad del item (DPS, crítico, defensas, nivel de habilidad…) con la pieza equipada, en HTML o ''. */
export function marcaPropiedad(linea: LineaPropiedad, ref: ReferenciaEquipado | undefined): string {
  if (!ref?.propiedades || linea.tipo === 'separador' || PROPIEDAD_SIN_COMPARAR.test(linea.etiqueta)) return '';
  const valor = Number(/\d+(?:\.\d+)?/.exec(linea.valor)?.[0] ?? NaN);
  if (!Number.isFinite(valor)) return '';
  const suya = ref.propiedades.find((l) => l.tipo !== 'separador' && claveDePropiedad(l) === claveDePropiedad(linea));
  const delta = Math.round((valor - Number(/\d+(?:\.\d+)?/.exec(suya?.valor ?? '0')?.[0] ?? 0)) * 100) / 100;
  if (!delta) return '';
  // En el tiempo de recarga, menos es mejor.
  const gana = linea.etiqueta === 'Reload Time' ? delta < 0 : delta > 0;
  const donde = `${ref.hueco}${ref.actual ? ` (${ref.actual})` : ''}`;
  const titulo = suya ? tx`Equipado en ${donde}: ${suya.etiqueta} ${suya.valor}` : tx`Lo equipado en ${donde} no tiene esto`;
  const cifra = String(Math.abs(delta)).replace('.', COMA);
  const unidad = /%$/.test(linea.valor) ? '%' : /\ds$/.test(linea.valor) ? 's' : '';
  return ` <span class="cmp-delta ${gana ? 'sube' : 'baja'}" title="${escAttr(titulo)}">(${delta > 0 ? '+' : MENOS}${cifra}${unidad})</span>`;
}

/** Propiedades de lo equipado que el item no tiene (daño elemental, bloqueo, una habilidad…), sin repetir. */
export function propiedadesPerdidas(lineas: readonly LineaPropiedad[], equipadas: readonly LineaPropiedad[] | undefined): LineaPropiedad[] {
  const vistas = new Set(lineas.map(claveDePropiedad));
  return (equipadas ?? []).filter((l) => {
    const clave = claveDePropiedad(l);
    if (l.tipo === 'separador' || PROPIEDAD_SIN_COMPARAR.test(l.etiqueta) || vistas.has(clave)) return false;
    vistas.add(clave);
    return true;
  });
}

export const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function fmtDelta(d: number, pct: boolean): string {
  const abs = Math.abs(d);
  const txt = Number.isInteger(abs) ? String(abs) : abs.toFixed(abs < 10 ? 1 : 0).replace('.', COMA);
  return `${d >= 0 ? '+' : MENOS}${txt}${pct ? '%' : ''}`;
}

/**
 * Empareja cada línea de `a` con la suya de `b` (mismo mod sin números): índice en `b`, o -1 si no tiene. Un mod puede
 * estar repetido (implícito + explícito): se compara implícito con implícito y explícito con explícito. `nA`/`nB` son
 * cuántas de las primeras líneas no son explícitas; sin ese dato (PoB2) se decide por los valores y el orden.
 */
export function emparejarLineas(a: readonly string[], b: readonly string[], nA?: number, nB?: number): number[] {
  const salida = a.map(() => -1);
  const plantillasB = b.map(plantillaMod);
  const grupos = new Map<string, number[]>();
  a.forEach((m, i) => { const p = plantillaMod(m); grupos.set(p, [...(grupos.get(p) ?? []), i]); });
  for (const [plantilla, deA] of grupos) {
    let libresA = deA;
    let libresB = plantillasB.flatMap((p, j) => (p === plantilla ? [j] : []));
    const unir = (pares: Array<[number, number]>) => {
      for (const [i, j] of pares) salida[i] = j;
      libresA = libresA.filter((i) => salida[i] < 0);
      libresB = libresB.filter((j) => !pares.some(([, k]) => k === j));
    };
    const enOrden = (xs: number[], ys: number[]) => xs.slice(0, ys.length).map((x, k): [number, number] => [x, ys[k]]);
    if (nA !== undefined && nB !== undefined) {
      unir(enOrden(libresA.filter((i) => i < nA), libresB.filter((j) => j < nB)));
      unir(enOrden(libresA.filter((i) => i >= nA), libresB.filter((j) => j >= nB)));
    } else if (libresA.length !== libresB.length) {
      for (const i of [...libresA]) {
        const j = libresB.find((k) => valorMedio(b[k]) === valorMedio(a[i]));
        if (j !== undefined) unir([[i, j]]);
      }
    }
    // Lo que queda, desde el final: los explícitos van después de los implícitos.
    const n = Math.min(libresA.length, libresB.length);
    if (n) unir(enOrden(libresA.slice(-n), libresB.slice(-n)));
  }
  return salida;
}

/**
 * Marcas de comparación para una línea de mod, al estilo de Diablo IV: tras el mod, la diferencia con lo
 * equipado entre paréntesis, en verde si gana y en rojo si pierde («(+4)», «(−12%)»). Un mod que lo equipado
 * no tiene suma su valor entero. `antes` queda vacío (se mantiene por compatibilidad de llamadas).
 * `modsItem`, `indice` y `nItem` (cuántos no son explícitos) sirven para los mods repetidos.
 */
export function marcasEquipado(
  texto: string, ref: ReferenciaEquipado | undefined, modsItem: readonly string[] = [], indice = modsItem.indexOf(texto), nItem?: number,
): { antes: string; despues: string } {
  if (!ref?.mods.length) return { antes: '', despues: '' };
  const lineas = indice >= 0 ? modsItem : [texto];
  const i = Math.max(0, indice);
  const donde = `${ref.hueco}${ref.actual ? ` (${ref.actual})` : ''}`;
  return { antes: '', despues: marcaLinea(texto, ref.mods[emparejarLineas(lineas, ref.mods, nItem, ref.nImplicitos)[i]], tx`Equipado en ${donde}`, tx`Lo equipado en ${donde} no tiene este mod`) };
}

/** Diferencia de una línea con la suya del otro item («(+8)» verde, «(−4%)» rojo), o '' si son iguales o no lleva números. */
function marcaLinea(texto: string, otra: string | undefined, tituloOtra: string, tituloNuevo: string): string {
  const v = valorMedio(texto);
  if (v === undefined) return '';
  const delta = v - (otra === undefined ? 0 : valorMedio(otra) ?? 0);
  if (Math.abs(delta) < 1e-9) return '';
  const titulo = otra === undefined ? tituloNuevo : `${tituloOtra}: ${limpiarMod(otra)}`;
  return ` <span class="cmp-delta ${delta > 0 ? 'sube' : 'baja'}" title="${escAttr(titulo)}">(${fmtDelta(delta, /%/.test(texto))})</span>`;
}

/** Mods del item equipado que el analizado no tiene (se perderían al cambiarlo). */
export function modsPerdidos(modsItem: readonly string[], ref: Pick<ReferenciaEquipado, 'mods' | 'nImplicitos'> | undefined, nItem?: number): string[] {
  if (!ref) return [];
  const conPareja = new Set(emparejarLineas(modsItem, ref.mods, nItem, ref.nImplicitos));
  return ref.mods.filter((m, j) => !conPareja.has(j) && valorMedio(m) !== undefined);
}

/** Bloque «Pierdes de lo equipado»: cada mod que se perdería, en rojo y con su valor en negativo. */
export function perdidosHtml(modsItem: readonly string[], ref: ReferenciaEquipado | undefined, nItem?: number): string {
  const perdidos = modsPerdidos(modsItem, ref, nItem);
  if (!perdidos.length || !ref) return '';
  const donde = `${ref.hueco}${ref.actual ? ` · ${ref.actual}` : ''}`;
  const filas = perdidos
    .map((m) => {
      const v = valorMedio(m)!;
      return `<div class="perdido-linea"><span class="perdido-txt">${escAttr(m)}</span> <span class="cmp-delta baja">(${fmtDelta(-v, /%/.test(m))})</span></div>`;
    })
    .join('');
  const ayuda = ` title="${escAttr(tx`Mods de lo equipado en ${donde} que este item no tiene`)}"`;
  const titulo = `${tx`Pierdes de lo equipado: ${perdidos.length} mod${perdidos.length === 1 ? '' : 's'}`} <span class="perdidos-donde">(${escAttr(donde)})</span>`;
  return perdidosPlegadosHtml(titulo, filas, ayuda);
}

/** Lo que se pierde, en una línea desplegable: cerrada por defecto. Con `recordar = true` recuerda si el usuario la deja abierta. */
export function perdidosPlegadosHtml(titulo: string, filas: string, atributos = '', recordar = true): string {
  const abierto = recordar && leerPerdidosAbierto() ? ' open' : '';
  const marca = recordar ? ' data-perdidos' : '';
  return `<details class="perdidos"${marca}${abierto}${atributos}><summary class="perdidos-tit">${titulo}</summary>${filas}</details>`;
}

// ---- Ofertas del trade comparadas con el item del price check ----

/** Como `modsPerdidos`, con los que no llevan cifra («Purifies on Killing Blow»). Las habilidades van en las propiedades. */
export function todosLosPerdidos(modsItem: readonly string[], ref: Pick<ReferenciaEquipado, 'mods' | 'nImplicitos'>, nItem?: number): string[] {
  const conPareja = new Set(emparejarLineas(modsItem, ref.mods, nItem, ref.nImplicitos));
  const propios = new Set(modsItem.map(plantillaMod));
  return ref.mods.filter((m, j) => {
    if (!m || conPareja.has(j) || /^Grants Skill:/.test(m)) return false;
    return valorMedio(m) !== undefined || !propios.has(plantillaMod(m));
  });
}

/** Una línea que se pierde, tachada y con su valor en rojo si lo lleva. */
export function lineaPerdidaHtml(texto: string): string {
  const v = /^Grants Skill:/.test(texto) ? undefined : valorMedio(texto);
  const delta = v === undefined ? '' : ` <span class="cmp-delta baja">(${fmtDelta(-v, /%/.test(texto))})</span>`;
  return `<div class="perdido-linea"><span class="perdido-txt">${escAttr(limpiarMod(texto))}</span>${delta}</div>`;
}

/**
 * Para cada mod de una oferta, la diferencia con el mismo mod del item analizado en HTML o ''. `nOferta`/`nItem`:
 * cuántas de las primeras líneas no son explícitas, para comparar implícito con implícito.
 */
export function marcasContraItem(modsOferta: readonly string[], modsItem: readonly string[], nOferta?: number, nItem?: number): string[] {
  if (!modsItem.length) return modsOferta.map(() => '');
  const pareja = emparejarLineas(modsOferta, modsItem, nOferta, nItem);
  return modsOferta.map((texto, i) => marcaLinea(texto, modsItem[pareja[i]], tx('Tu item'), tx('Tu item no tiene este mod')));
}

/** Mods del item analizado que la oferta no tiene, en rojo. Vacío si la oferta no trae mods (p. ej. sin identificar). */
export function faltanEnOfertaHtml(modsOferta: readonly string[], modsItem: readonly string[], titulo = tx('Le falta de tu item'), nOferta?: number, nItem?: number): string {
  if (!modsOferta.length) return '';
  const faltan = modsPerdidos(modsOferta, { mods: [...modsItem], nImplicitos: nItem }, nOferta);
  if (!faltan.length) return '';
  const filas = faltan
    .map((m) => `<div class="perdido-linea"><span class="perdido-txt">${escAttr(limpiarMod(m))}</span> <span class="cmp-delta baja">(${fmtDelta(-valorMedio(m)!, /%/.test(m))})</span></div>`)
    .join('');
  return `<details class="faltan-oferta"><summary class="faltan-tit">${titulo} (${faltan.length})</summary>${filas}</details>`;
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
