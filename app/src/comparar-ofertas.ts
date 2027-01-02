// Compara cada oferta del trade con tu item, para que el precio no salga de items mejores ni peores tratados como iguales.
// Cada mod da puntos (pesos.ts: cuánto se busca × lo buena que es su tirada); la diferencia de puntos es lo que
// `resumirOfertas` usa para corregir el precio. Lo usan el overlay, Price Check y «Tu tienda».
// La idea de buscar parecidos y la de restar aparte lo que falta del mejor mod son de Almost (https://almost.trade, extensión MIT);
// está hecho a partir de su artículo «closeness and power», sin copiar código.
import { modoPara, type ModoPrecio } from './amplio';
import type { ModPob } from './crafteo';
import { type Item, parsearItem } from './item';
import type { Divisas } from './ninja';
import { puntosDeItem } from './pesos';
import { estimarComparando, pesoOferta } from './precio';
import { leerPropiedades } from './propiedades';
import { sesionGuardada } from './red';
import type { Filtro, Oferta, ResultadoTrade, Trade } from './trade';

/** Los propios mods de una pieza sin ninguno que suba su defensa o su DPS: aun así, tener el doble cuenta. */
const MINIMO_PROPIOS = 1.5;
const VECES_MAXIMAS = 3;
/** Un corrupto no se puede mejorar: frente a uno que sí, se parece menos. */
const ESTADO_DISTINTO = 0.7;

interface Totales { dps?: number; defensas: Array<number | undefined> }

function totalesDe(texto: string): Totales {
  const p = leerPropiedades(texto);
  return {
    dps: p.arma?.dpsQ20 ?? p.arma?.dps,
    defensas: [p.armaduraQ20 ?? p.armadura, p.evasionQ20 ?? p.evasion, p.escudoEnergiaQ20 ?? p.escudoEnergia],
  };
}

/** Cuántas veces tiene la oferta el DPS o las defensas del tuyo; undefined si no son comparables. */
function vecesPropias(mio: Totales, suyo: Totales): number | undefined {
  if (mio.dps && suyo.dps) return suyo.dps / mio.dps;
  const veces = mio.defensas.flatMap((v, i) => (v ? [(suyo.defensas[i] ?? 0) / v] : []));
  return veces.length ? veces.reduce((a, b) => a + b, 0) / veces.length : undefined;
}

/** Copia de las ofertas con su `similitud` y su `diferencia`. Sin datos de la base o en únicos se quedan igual. */
export function compararOfertas(item: Item, pool: readonly ModPob[] | undefined, ofertas: readonly Oferta[]): Oferta[] {
  if (!pool?.length || (item.rareza !== 'Rare' && item.rareza !== 'Magic')) return [...ofertas];
  const mio = puntosDeItem(item, pool);
  if (!mio.mods.size && !mio.propios) return [...ofertas];
  const misTotales = totalesDe(item.texto);
  const [claveMejor, puntosMejor] = [...mio.mods].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]);
  const misPuntos = [...mio.mods.values()].reduce((a, b) => a + Math.max(0, b), Math.max(0, mio.propios));
  return ofertas.map((o) => {
    // La búsqueda es de su misma clase, y el trade no la da.
    const otro = o.textoJuego ? parsearItem(`Item Class: ${item.clase}\n${o.textoJuego}`) : null;
    if (!otro?.mods.length) return { ...o };
    const suyo = puntosDeItem(otro, pool);
    let [iguales, todos, diferencia] = [0, 0, 0];
    const sumar = (a: number, b: number) => {
      iguales += Math.max(0, Math.min(a, b));
      todos += Math.max(a, b, 0);
      diferencia += b - a;
    };
    for (const clave of new Set([...mio.mods.keys(), ...suyo.mods.keys()])) sumar(mio.mods.get(clave) ?? 0, suyo.mods.get(clave) ?? 0);
    const veces = vecesPropias(misTotales, totalesDe(otro.texto));
    if (veces !== undefined) {
      const propios = Math.max(MINIMO_PROPIOS, mio.propios);
      sumar(propios, propios * Math.min(VECES_MAXIMAS, veces));
    } else sumar(mio.propios, suyo.propios);
    const estado = Boolean(o.corrupto) === item.corrupto ? 1 : ESTADO_DISTINTO;
    // Quedarse algo corto en tu mejor mod apenas resta; no tenerlo, mucho.
    const falta = puntosMejor > 0 ? 1 - Math.min(1, Math.max(0, suyo.mods.get(claveMejor) ?? 0) / puntosMejor) : 0;
    const castigo = misPuntos ? (falta ** 2 * puntosMejor) / misPuntos : 0;
    const parecido = todos ? Math.max(0, (estado * iguales) / todos - castigo) : 0;
    return { ...o, similitud: Math.round(100 * parecido), diferencia: Math.round(diferencia * 100) / 100 };
  });
}

interface FiltroConsulta { id?: string; disabled?: boolean; value?: { min?: number; max?: number } }
interface GrupoConsulta { type: string; value?: { min?: number }; filters: FiltroConsulta[] }

/** Con menos mods marcados, quitar uno sería buscar casi a ciegas. */
const MINIMO_PARA_FALTAR = 3;

/** La misma consulta, pero puede faltar uno de los mods marcados: así salen también items algo peores que el tuyo. */
export function consultaParecidos<T extends { query: Record<string, unknown> }>(original: T): T {
  const copia = structuredClone(original);
  const grupos = copia.query.stats as GrupoConsulta[];
  const y = grupos.find((g) => g.type === 'and');
  const marcados = y?.filters.filter((f) => !f.disabled) ?? [];
  if (!y || marcados.length < MINIMO_PARA_FALTAR) return copia;
  y.filters = y.filters.filter((f) => f.disabled);
  copia.query.stats = [...grupos, { type: 'count', value: { min: marcados.length - 1 }, filters: marcados }];
  return copia;
}

export interface BusquedaPreparada { consulta: { query: Record<string, unknown> }; consultaWeb: { query: Record<string, unknown> }; modo: ModoPrecio }

/** Lo que se le pide al trade para poner precio a un item, igual en todas las ventanas. */
export function prepararBusqueda(
  trade: Pick<Trade, 'consulta'>, item: Item, filtros: Filtro[], ajustes: Parameters<Trade['consulta']>[2] & { modoPrecio: ModoPrecio },
): BusquedaPreparada {
  const modo = modoPara(item, ajustes.modoPrecio);
  const segun = (c: ReturnType<Trade['consulta']>) => (modo === 'parecido' ? consultaParecidos(c) : c);
  return { consulta: segun(trade.consulta(item, filtros, ajustes)), consultaWeb: segun(trade.consulta(item, filtros, { ...ajustes, web: true })), modo };
}

const esCompleja = (e: unknown): boolean => /too complex/i.test(String(e));

/**
 * Busca y compara cada oferta con el item. Una búsqueda y una petición de anuncios, también en «Parecidos».
 * Si el trade la rechaza por compleja y hay un POESESSID guardado, la repite con la sesión, que admite más filtros.
 */
export async function buscarPrecio(
  trade: Pick<Trade, 'buscar'>, item: Item, { consulta, consultaWeb, modo }: BusquedaPreparada, pool: readonly ModPob[] | undefined,
  haySesion: () => Promise<boolean> = sesionGuardada,
): Promise<ResultadoTrade> {
  const cuantas = modo === 'parecido' ? 'repartidas' : 10;
  let conSesion = false;
  const buscar = (c: unknown, web: unknown) => trade.buscar(c, cuantas, web, conSesion);
  let r: ResultadoTrade;
  try {
    try {
      r = await buscar(consulta, consultaWeb);
    } catch (e) {
      if (!esCompleja(e) || !(await haySesion())) throw e;
      conSesion = true;
      r = await buscar(consulta, consultaWeb);
    }
  } catch (e) {
    if (modo !== 'parecido' || !esCompleja(e)) throw e;
    r = await buscar(exigirTodos(consulta), exigirTodos(consultaWeb));
  }
  return { ...r, ofertas: compararOfertas(item, pool, r.ofertas) };
}

/** Deshace `consultaParecidos`: el trade rechaza por complejas algunas consultas en las que puede faltar un mod. */
function exigirTodos<T extends { query: Record<string, unknown> }>(original: T): T {
  const copia = structuredClone(original);
  for (const g of copia.query.stats as GrupoConsulta[]) {
    // Los grupos con mínimo 1 son un mismo mod con varios ids.
    if (g.type === 'count' && (g.value?.min ?? 0) > 1) { g.type = 'and'; delete g.value; }
  }
  return copia;
}

// ---------- Medir el acierto ----------
// Sin precios de venta (GGG no los da), se mide con los propios anuncios: se esconde el precio de cada uno y se calcula con
// los demás. Dice si el cálculo entiende el mercado, no a cuánto se vende. No hace ninguna petición.

/** Errores en logaritmo: 0 es clavarlo. `simple` es la mediana de los demás, sin corregir nada. */
export interface Errores { calculado: number[]; simple: number[] }

const MINIMO_PARA_MEDIR = 6;
const MAXIMO_GUARDADOS = 500;
export const CLAVE_ACIERTO = 'onmypath.tasacion.acierto';

export function medirAcierto(ofertas: readonly Oferta[], divisas: Divisas, ahora = Date.now()): Errores | undefined {
  const lista = ofertas.flatMap((o) => {
    const precio = divisas.aPrimaria(o.cantidad, o.divisa);
    return precio && precio > 0 && o.diferencia !== undefined ? [{ o, precio, diferencia: o.diferencia }] : [];
  });
  if (lista.length < MINIMO_PARA_MEDIR) return undefined;
  const error = (calculado: number, real: number) => Math.round(Math.abs(Math.log(calculado / real)) * 1000) / 1000;
  const salida: Errores = { calculado: [], simple: [] };
  for (const x of lista) {
    const demas = lista.filter((d) => d !== x);
    const { estimado } = estimarComparando(demas.map((d) => ({ precio: d.precio, diferencia: d.diferencia - x.diferencia, peso: pesoOferta(d.o, ahora) })));
    const precios = demas.map((d) => d.precio).sort((a, b) => a - b);
    salida.calculado.push(error(estimado, x.precio));
    salida.simple.push(error(precios[Math.floor((precios.length - 1) / 2)], x.precio));
  }
  return salida;
}

const leerErrores = (almacen: Pick<Storage, 'getItem'> | undefined): Errores => {
  try {
    const g = JSON.parse(almacen?.getItem(CLAVE_ACIERTO) ?? '{}') as Partial<Errores>;
    const numeros = (l: unknown) => (Array.isArray(l) ? l.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)) : []);
    return { calculado: numeros(g.calculado), simple: numeros(g.simple) };
  } catch {
    return { calculado: [], simple: [] };
  }
};

export function guardarAcierto(nuevos: Errores | undefined, almacen: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage): void {
  if (!nuevos || !almacen) return;
  const antes = leerErrores(almacen);
  try {
    almacen.setItem(CLAVE_ACIERTO, JSON.stringify({
      calculado: [...antes.calculado, ...nuevos.calculado].slice(-MAXIMO_GUARDADOS),
      simple: [...antes.simple, ...nuevos.simple].slice(-MAXIMO_GUARDADOS),
    }));
  } catch {
    // Sin sitio: se queda la medida anterior.
  }
}

/** Con cuántos anuncios se ha medido y a cuántas veces lo pedido queda, como mucho, la mitad de ellos (1 = clavado). */
export function leerAcierto(almacen: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): { anuncios: number; calculado: number; simple: number } | undefined {
  const g = leerErrores(almacen);
  if (!g.calculado.length) return undefined;
  const mitad = (l: number[]) => Math.exp([...l].sort((a, b) => a - b)[Math.floor((l.length - 1) / 2)] ?? 0);
  return { anuncios: g.calculado.length, calculado: mitad(g.calculado), simple: mitad(g.simple) };
}
