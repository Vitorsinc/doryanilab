// Compara el item que se craftea en el emulador con la pieza que se lleva puesta. Los mods del emulador son tiers con su
// rango («+(70-79) to maximum Life»), así que la diferencia también es un rango. Solo cuentan los mods explícitos:
// implícitos, runas y encantamientos no salen de craftear.
import { huecosComparables, nombrePieza, type Equipado } from './equipado';
import { parsearItem, type Item } from './item';
import { mejorHueco, plantillaMod, traducirHueco, type ResumenHuecoMejora } from './mejora';

export interface PiezaEquipada {
  hueco: string;
  /** Nombre de la pieza; sin él, el hueco está vacío. */
  actual?: string;
  /** Mods explícitos. */
  mods: string[];
  /** La que se compara de entrada: el item ya va ahí o la pieza es de su tipo (varios sets de armas). */
  preferida?: boolean;
}

/** Item del emulador tal como lo recibe PoB2 (`pob_craft`). */
export interface CraftPob {
  base: string;
  nivel: number;
  lineas: string[];
  /** El implícito elegido, en las bases que dan uno de varios. */
  variante?: string;
}

export interface RangoValor { min: number; max: number }

export interface FilaCraft {
  /** Mod del craft con sus rangos y los iguales sumados; si solo lo tiene lo equipado, el de la pieza. */
  texto: string;
  /** El mismo mod en la pieza equipada, si los dos lo tienen. */
  equipado?: string;
  enCraft: boolean;
  /** Cuánto cambia, de la peor a la mejor tirada. Sin él, el mod no lleva números. */
  delta?: RangoValor;
  estado: 'sube' | 'baja' | 'igual' | 'depende';
}

const NUMERO = String.raw`-?\d+(?:\.\d+)?`;
const RANGO_O_NUMERO = new RegExp(String.raw`\((${NUMERO})-(${NUMERO})\)|(\d+(?:\.\d+)?)`, 'g');
const redondear = (n: number): number => Math.round(n * 100) / 100;

/** Rango de cada número de la línea: «Adds (8-12) to (16-22) Damage» → [8, 12] y [16, 22]. */
const rangosDe = (linea: string): RangoValor[] =>
  [...linea.matchAll(RANGO_O_NUMERO)].map(([, a, b, n]) => {
    const [x, y] = n === undefined ? [Number(a), Number(b)] : [Number(n), Number(n)];
    return { min: Math.min(x, y), max: Math.max(x, y) };
  });

const sinRangos = (linea: string): string => linea.replace(RANGO_O_NUMERO, '0');

interface ModSumado { texto: string; rangos: RangoValor[] }

/** Junta las líneas del mismo mod (vida pura e híbrida), como hace el juego al mostrar el item. */
function sumar(lineas: readonly string[]): Map<string, ModSumado> {
  const mods = new Map<string, ModSumado>();
  for (const texto of lineas) {
    const clave = plantillaMod(sinRangos(texto));
    const rangos = rangosDe(texto);
    const previo = mods.get(clave);
    if (!previo) {
      mods.set(clave, { texto, rangos });
      continue;
    }
    previo.rangos = previo.rangos.map((r, i) => ({ min: redondear(r.min + rangos[i].min), max: redondear(r.max + rangos[i].max) }));
    let i = 0;
    previo.texto = previo.texto.replace(RANGO_O_NUMERO, () => {
      const r = previo.rangos[i++];
      return r.min === r.max ? String(r.min) : `(${r.min}-${r.max})`;
    });
  }
  return mods;
}

/** Valor con el que se compara: la media en «Adds X to Y» y el primer número en los demás. */
function valor(m: ModSumado): RangoValor | undefined {
  const [a, b] = m.rangos;
  if (!a) return undefined;
  return b && /0 to 0/.test(sinRangos(m.texto)) ? { min: (a.min + b.min) / 2, max: (a.max + b.max) / 2 } : a;
}

function estadoDe({ min, max }: RangoValor): FilaCraft['estado'] {
  if (min === 0 && max === 0) return 'igual';
  if (min >= 0) return 'sube';
  return max <= 0 ? 'baja' : 'depende';
}

/** Una fila por mod: primero los del craft y luego los que solo tiene la pieza equipada. */
export function compararCraft(craft: readonly string[], pieza: readonly string[]): FilaCraft[] {
  const [nuevos, puestos] = [sumar(craft), sumar(pieza)];
  const cero: RangoValor = { min: 0, max: 0 };
  return [...new Set([...nuevos.keys(), ...puestos.keys()])].map((clave): FilaCraft => {
    const [n, p] = [nuevos.get(clave), puestos.get(clave)];
    const base = { texto: (n ?? p)!.texto, enCraft: Boolean(n), ...(n && p ? { equipado: p.texto } : {}) };
    const [vn, vp] = [n && valor(n), p && valor(p)];
    if (!vn && !vp) return { ...base, estado: n && p ? 'igual' : n ? 'sube' : 'baja' };
    const [a, b] = [vn ?? cero, vp ?? cero];
    const delta = { min: redondear(a.min - b.max), max: redondear(a.max - b.min) };
    return { ...base, delta, estado: estadoDe(delta) };
  });
}

/** Piezas guardadas con «Lo llevo puesto» en los huecos donde iría el item. */
export function piezasGuardadas(item: Item, equipado: Equipado): PiezaEquipada[] {
  return huecosComparables(item).flatMap((h) => {
    const pieza = equipado[h] ? parsearItem(equipado[h]) : null;
    if (!pieza) return [];
    const mods = pieza.mods.filter((m) => !['implicit', 'rune', 'enchant'].includes(m.tipo)).map((m) => m.texto);
    return [{ hueco: traducirHueco(h), actual: nombrePieza(equipado[h]), mods }];
  });
}

/** Piezas de la build de PoB2, sacadas de la respuesta de «¿Me mejora?». */
export function piezasDePob(huecos: readonly ResumenHuecoMejora[]): PiezaEquipada[] {
  const ref = huecos.some((h) => h.propio || h.mismoTipo) ? mejorHueco(huecos) : undefined;
  return huecos.map((h) => ({
    ...(h === ref ? { preferida: true } : {}),
    hueco: h.hueco, ...(h.actual ? { actual: h.actual } : {}), mods: (h.modsActual ?? []).slice(h.nImplicitosActual ?? 0),
  }));
}
