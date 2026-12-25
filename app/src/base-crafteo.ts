// Segunda búsqueda del price check, para vender un item como base de crafteo: la misma base con lo que la hace valiosa y
// sin los demás mods. La idea es de Exiled Exchange 2 (MIT, https://github.com/Kvan7/Exiled-Exchange-2), con condiciones más estrictas.
import { modsDeBase, nombresCrafteables } from './bases';
import { sePuedeAbrirEnCraft } from './crafteo';
import { tx } from './i18n';
import type { Item, Mod } from './item';
import { admiteSockets, leerPropiedades } from './propiedades';
import type { Filtro, ResultadoTrade, Trade } from './trade';

/** Clave propia: 'ajustes' lo reescribe entero el overlay. Las dos ventanas la leen con cada item. */
export const CLAVE_NIVEL_BASE = 'onmypath.trade.nivelBase';
export const NIVEL_BASE_DEFECTO = 82;

/** Item level escrito en Ajustes, entre 1 y 100; undefined si no vale. */
export function validarNivelBase(valor: unknown): number | undefined {
  const n = typeof valor === 'string' && valor.trim() ? Number(valor) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n : undefined;
}

export const leerNivelBase = (almacen: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): number =>
  validarNivelBase(almacen?.getItem(CLAVE_NIVEL_BASE)) ?? NIVEL_BASE_DEFECTO;

/** Guarda lo escrito, si vale, y devuelve lo que queda puesto. */
export function guardarNivelBase(valor: string): number {
  const n = validarNivelBase(valor);
  if (n !== undefined) localStorage.setItem(CLAVE_NIVEL_BASE, String(n));
  return leerNivelBase();
}

export interface BaseCrafteo {
  base: string;
  /** Item level mínimo que se busca; sin él en las joyas, donde no cambia nada. */
  nivel?: number;
  /** Solo si tiene más de los que admite normalmente. */
  sockets?: number;
  /** Solo si pasa del 20 %. */
  calidad?: number;
  fracturados: Mod[];
  /** Lo demás que haya marcado el usuario. */
  otros?: string[];
  /** Hay mods marcados: no se buscan bases blancas. */
  conMods?: boolean;
}

const DOS_SOCKETS = /^(Body Armours|Bows|Crossbows|Staves|Quarterstaves|Talismans|Two Hand (Axes|Maces|Swords))$/;

/** La base de un mágico solo se sabe por el nombre: la más larga que aparezca en él. */
async function nombreBase(item: Item): Promise<string | undefined> {
  const bases = await nombresCrafteables();
  if (bases.has(item.base)) return item.base;
  if (item.rareza !== 'Magic') return undefined;
  return [...bases].filter((b) => item.nombre.includes(b)).sort((a, b) => b.length - a.length)[0];
}

/** Lo que hace valioso al item como base, o undefined si no se ofrece la búsqueda. */
export async function baseParaCraftear(item: Item, minimo = leerNivelBase()): Promise<BaseCrafteo | undefined> {
  if (!sePuedeAbrirEnCraft(item)) return undefined;
  const base = await nombreBase(item);
  if (!base) return undefined;
  const pool = (await modsDeBase({ ...item, base }))?.pool ?? [];
  // Item level del mejor mod que puede salir: 82 en casi todo, 80 en wands y staves. Las joyas no dependen de él.
  const tope = Math.max(0, ...pool.filter((m) => m.peso > 0).map((m) => m.nivel));
  const util = tope > 1 && item.nivelItem !== undefined;
  const pedido = tope < NIVEL_BASE_DEFECTO ? Math.min(minimo, tope) : minimo;
  const llega = util && item.nivelItem! >= pedido;

  const { huecosRuna = 0, calidad = 0 } = leerPropiedades(item.texto);
  const conSockets = admiteSockets(item.texto);
  const deMas = conSockets && huecosRuna > (DOS_SOCKETS.test(item.clase) ? 2 : 1);
  // La calidad de anillos, amuletos y joyas es de catalizadores: no es de la base.
  const calidadDeMas = conSockets && calidad > 20;
  const fracturados = item.mods.filter((m) => m.tipo === 'fractured');
  if (!llega && !deMas && !calidadDeMas && !fracturados.length) return undefined;
  return {
    base,
    ...(util ? { nivel: llega ? pedido : item.nivelItem } : {}),
    ...(deMas ? { sockets: huecosRuna } : {}),
    ...(calidadDeMas ? { calidad } : {}),
    fracturados,
    conMods: fracturados.length > 0,
  };
}

/** Lo que se ofrece para el item copiado y, si ya se ha buscado, su resultado. */
export interface EstadoBase {
  base: BaseCrafteo;
  busqueda: ResultadoTrade | 'buscando' | { error: string } | null;
  /** Con qué se hizo `busqueda`: las casillas pueden haber cambiado después. */
  buscada?: BaseCrafteo;
  /** Está elegida «Base» en vez de Rápido o Amplio: es lo que se busca y lo que enseña la lista. */
  ver?: boolean;
}

/** La búsqueda cuyas ofertas se enseñan: la de la base si está elegida, o la normal. */
export const busquedaVisible = <T>(normal: T, e: EstadoBase | null | undefined): T | EstadoBase['busqueda'] => (e?.ver ? e.busqueda : normal);

/** Lo que se busca, en una línea: «Sapphire Ring · iLvl 82+ · 2 sockets». */
export function describirBase(b: BaseCrafteo): string {
  return [
    b.base,
    b.nivel === undefined ? '' : `iLvl ${b.nivel}+`,
    b.sockets === undefined ? '' : `${b.sockets} sockets`,
    b.calidad === undefined ? '' : tx`${b.calidad} % de calidad`,
    ...b.fracturados.map((m) => `${m.texto} (fractured)`),
    ...(b.otros ?? []),
  ].filter(Boolean).join(' · ');
}

/**
 * Las filas del price check con «Base» elegida: marcado solo lo que se busca. `lista` es la recién creada para el item, y el
 * resultado conserva su orden. Lo que se marque o desmarque después es lo que manda en la búsqueda.
 */
export function filtrosDeBase(t: Pick<Trade, 'emparejar'>, item: Item, b: BaseCrafteo, lista: readonly Filtro[]): Filtro[] {
  const minimos: Record<string, number | undefined> = { ilvl: b.nivel, rune_sockets: b.sockets, quality: b.calidad };
  return lista.map((f): Filtro => {
    if (f.propiedad) {
      const min = minimos[f.propiedad.id];
      return min === undefined ? { ...f, activo: false } : { ...f, min, minBase: min, activo: true };
    }
    const suyo = esFracturado(f) ? t.emparejar(f.mod, item.clase, 'fractured') : undefined;
    return suyo
      ? { ...f, statId: suyo.stat.id, statAlternativas: suyo.alternativas, min: f.minBase, activo: true }
      : { ...f, activo: false };
  });
}

const esFracturado = (f: Filtro): boolean => f.mod.tipo === 'fractured' && !f.derivado && !f.propiedad;

/** Una base blanca puede llevar implícitos, runas y encantamientos; con cualquier otro mod ya no es blanca. */
const pideMods = (f: Filtro): boolean => f.activo && !f.propiedad && (f.derivado !== undefined || !['implicit', 'rune', 'enchant'].includes(f.mod.tipo));

/** Lo que se busca con lo que hay marcado, para describirlo. Sin filas todavía, lo que se marcará. */
export function baseSegunFiltros(b: BaseCrafteo, filtros: readonly Filtro[]): BaseCrafteo {
  if (!filtros.length) return b;
  const activos = filtros.filter((f) => f.activo);
  const res: BaseCrafteo = { base: b.base, fracturados: activos.filter(esFracturado).map((f) => f.mod), otros: [], conMods: activos.some(pideMods) };
  for (const f of activos) {
    if (esFracturado(f)) continue;
    const id = f.max === undefined && f.min !== undefined ? f.propiedad?.id : undefined;
    if (id === 'ilvl') res.nivel = f.min;
    else if (id === 'rune_sockets') res.sockets = f.min;
    else if (id === 'quality') res.calidad = f.min;
    else res.otros!.push(f.mod.texto);
  }
  return res;
}

/** Consulta de la base con lo que hay marcado: ni corrupta ni reflejada. Se buscan blancas, que son las que se compran para
 * craftear; con un mod marcado (el fracturado, por ejemplo) no puede ser, porque ese mod solo lo tiene un item ya hecho. */
export function consultaBase(
  t: Pick<Trade, 'consulta'>, item: Item, base: string, filtros: Filtro[], ajustes: { estado: string; divisa?: string; tiempo?: string; web?: boolean },
): ReturnType<Trade['consulta']> {
  // Buscado como mod normal sería otra cosa, y más barata.
  if (filtros.some((f) => f.activo && esFracturado(f) && !f.statId?.startsWith('fractured.'))) {
    throw new Error(tx('El trade no deja buscar el mod fracturado de este item.'));
  }
  const consulta = t.consulta({ ...item, base, rareza: 'Normal' }, filtros, {
    estado: ajustes.estado, divisa: ajustes.divisa, tiempo: ajustes.tiempo, mismaBase: true, filtrarCategoria: false, filtrarRareza: !filtros.some(pideMods), web: ajustes.web,
  });
  Object.assign(consulta.query.filters as object, { misc_filters: { filters: { corrupted: { option: 'false' }, mirrored: { option: 'false' } } } });
  return consulta;
}
