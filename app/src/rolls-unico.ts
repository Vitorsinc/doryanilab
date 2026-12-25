// Tiradas de un único: dónde cae cada mod dentro de su rango. Los rangos salen de la copia avanzada del juego y, si el
// texto no los trae, de los mods que publica poe.ninja para ese único. Sin peticiones propias.
import { type Item, leerMod, type Mod, plantillaMod } from './item';
import type { Ninja, PrecioNinja } from './ninja';

export interface Tirada {
  /** 0 = lo más bajo del rango, 1 = lo más alto. */
  pos: number;
  min: number;
  max: number;
}

interface Numero { valor: number; min: number; max: number }

const N = String.raw`\d+(?:\.\d+)?`;
const RANGO = String.raw`\(\s*([+-]?${N})\s*[-–]\s*([+-]?${N})\s*\)`;
/** Copia avanzada: «+52(40-60)». */
const VALOR_CON_RANGO = new RegExp(`([+-]?)(${N})(?:${RANGO})?`, 'g');
/** poe.ninja: «+(40-60)», o un número fijo. */
const RANGO_O_VALOR = new RegExp(`([+-]?)(?:${RANGO}|(${N}))`, 'g');
/** «23(20)%»: valor fijo cambiado por la corrupción, no un rango. */
const VALOR_CAMBIADO = new RegExp(String.raw`(${N})\(\s*[+-]?${N}\s*\)`, 'g');

const plantilla = (texto: string) => plantillaMod(texto).replace(/[+-]#/g, '#').toLowerCase();
const ordenados = (a: number, b: number) => ({ min: Math.min(a, b), max: Math.max(a, b) });

function numerosDeCopia(linea: string): Numero[] {
  return [...linea.replace(VALOR_CAMBIADO, '$1').matchAll(VALOR_CON_RANGO)].map(([, signo, n, a, b]) => {
    const valor = Number(signo + n);
    return a === undefined ? { valor, min: valor, max: valor } : { valor, ...ordenados(Number(a), Number(b)) };
  });
}

/** Una línea de poe.ninja: su plantilla y entre qué valores va cada número. */
function leerRangos(linea: string): { plantilla: string; rangos: Array<Omit<Numero, 'valor'>> } {
  const rangos = [...linea.matchAll(RANGO_O_VALOR)].map(([, signo, a, b, fijo]) => {
    const s = signo === '-' ? -1 : 1;
    return fijo === undefined ? ordenados(s * Number(a), s * Number(b)) : ordenados(s * Number(fijo), s * Number(fijo));
  });
  return { plantilla: plantilla(linea.replace(RANGO_O_VALOR, '0')), rangos };
}

/** El valor con el signo del rango: hay textos que ponen el signo solo en uno de los dos. */
const valorEnRango = ({ valor, min, max }: Numero) => (min >= 0 ? Math.abs(valor) : max <= 0 ? -Math.abs(valor) : valor);
const dentro = (n: Numero) => valorEnRango(n) >= n.min && valorEnRango(n) <= n.max;
const media = (lista: number[]) => lista.reduce((a, b) => a + b, 0) / lista.length;

function tiradaDe(numeros: Numero[], texto: string): Tirada | undefined {
  // El trade filtra por el primer número, o por la media en «Adds X to Y»: si ese es fijo, la tirada no se puede buscar.
  const buscados = /^adds # to #/.test(plantilla(texto)) ? numeros.slice(0, 2) : numeros.slice(0, 1);
  if (!buscados.some((n) => n.max > n.min)) return undefined;
  const pos = media(numeros.filter((n) => n.max > n.min)
    .map((n) => Math.min(1, Math.max(0, (valorEnRango(n) - n.min) / (n.max - n.min)))));
  return { pos, min: media(buscados.map((n) => n.min)), max: media(buscados.map((n) => n.max)) };
}

function deCopia(item: Pick<Item, 'texto' | 'mods'>): Map<Mod, Tirada> {
  const lineas = new Map<string, string>();
  for (const l of item.texto.split('\n')) {
    const mod = new RegExp(`${N}${RANGO}`).test(l) ? leerMod(l) : null;
    if (mod) lineas.set(mod.texto, l);
  }
  const tiradas = new Map<Mod, Tirada>();
  for (const mod of item.mods) {
    const texto = mod.textoBase ?? mod.texto;
    const linea = lineas.get(texto);
    const t = linea && tiradaDe(numerosDeCopia(linea), texto);
    if (t) tiradas.set(mod, t);
  }
  return tiradas;
}

/** Con la variante en la que más mods del item caen dentro de su rango; si empatan, la que tiene más ofertas. */
function deNinja(item: Pick<Item, 'mods'>, variantes: readonly PrecioNinja[]): Map<Mod, Tirada> {
  let mejor = new Map<Mod, Tirada>();
  let aciertosMejor = -1;
  for (const { mods } of variantes) {
    if (!mods) continue;
    const lineas = [...mods.efectos, ...mods.posibles].flatMap((t) => t.split('\n')).map(leerRangos);
    const tiradas = new Map<Mod, Tirada>();
    let aciertos = 0;
    for (const mod of item.mods.filter((m) => m.tipo === 'explicit')) {
      const suyos = numerosDeCopia(mod.texto);
      const opciones = lineas
        .filter((l) => l.plantilla === plantilla(mod.texto) && l.rangos.length === suyos.length)
        .map((l) => l.rangos.map((r, i) => ({ valor: suyos[i].valor, ...r })));
      const exacta = opciones.find((o) => o.every(dentro));
      if (exacta) aciertos++;
      const numeros = exacta ?? opciones[0];
      const t = numeros && tiradaDe(numeros, mod.texto);
      if (t) tiradas.set(mod, t);
    }
    if (aciertos > aciertosMejor) [mejor, aciertosMejor] = [tiradas, aciertos];
  }
  return mejor;
}

/** Tirada de cada mod con rango conocido. Vacío si no se sabe ninguno o está sin identificar. */
export function tiradasDeUnico(item: Pick<Item, 'texto' | 'mods' | 'sinIdentificar'>, variantes: readonly PrecioNinja[]): Map<Mod, Tirada> {
  if (item.sinIdentificar) return new Map();
  const tiradas = deCopia(item);
  return tiradas.size ? tiradas : deNinja(item, variantes);
}

/** El rango es lo bastante ancho para que la tirada cambie el precio. */
export const varia = (t: Tirada): boolean => t.max - t.min >= 0.1 * Math.max(Math.abs(t.min), Math.abs(t.max));

/**
 * Las variantes de poe.ninja que hacen falta para saber los rangos: ninguna si no es un único o si la copia ya los trae.
 * Si poe.ninja falla, tampoco: los filtros salen igual, sin rolls marcados.
 */
export async function variantesParaRolls(
  item: Item,
  ninja: () => Promise<Pick<Ninja, 'cargarUnicos' | 'buscarUnico'>>,
): Promise<PrecioNinja[]> {
  if (item.rareza !== 'Unique' || item.sinIdentificar || deCopia(item).size) return [];
  try {
    const n = await ninja();
    await n.cargarUnicos();
    return n.buscarUnico(item.nombre, item.base);
  } catch {
    return [];
  }
}
