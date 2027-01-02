// «Buscar mejora»: PoB2 dice cuánto vale cada mod para la build en un hueco (trabajador.lua, orden «pesos») y con eso se
// monta una búsqueda ponderada en el trade, que devuelve primero los items con más puntos.
import type { DetalleModItem } from './comparar-guia';
import { tx } from './i18n';
import type { Prioridad } from './ofertas-mejora';
import type { LineaPropiedad } from './propiedades';
import type { Oferta, ResultadoTrade, TipoStatTrade, Trade } from './trade';

export interface ModPesado { id: string; peso: number; aporte: number }

export interface RespuestaPesosPob {
  hueco: string;
  /** Categoría del trade («accessory.ring»): en las armas, el mismo tipo que la equipada. */
  categoria: string;
  /** De más a menos aporte. */
  mods: ModPesado[];
  /** Puntos de la pieza puesta, en la misma escala. */
  suma: number;
  build: { nivel?: number };
}

/** Lo que contesta `poesessid_estado`. */
export type EstadoPoesessid = 'no' | 'guardado' | 'caducado';

/** La pieza puesta en un hueco, entera, tal como la lee PoB2. Las listas vacías llegan de Lua como `{}` o no llegan. */
export interface PiezaPuesta {
  rareza?: string;
  nombre?: string;
  base?: string;
  tipo?: string;
  nivel?: number;
  corrupto?: boolean;
  mods?: string[];
  nImplicitos?: number;
  /** Tipo de cada línea de `mods` («fractured»…), para su color. */
  tipos?: string[];
  /** Prefijo/sufijo, tier y rango de roll por línea de `mods`. */
  detallesMods?: Array<DetalleModItem | false | null>;
  propiedades?: LineaPropiedad[];
}

export interface HuecoMejora { hueco: string; indice?: number; actual?: string; pieza?: PiezaPuesta }

export interface OpcionesMejora {
  hueco: string;
  prioridad: Prioridad;
  /** Sin él, sin límite de precio. En la moneda de `divisa`. */
  precioMaximo?: number;
  /** Divisa del trade, como en Price Check: '' = cualquiera, en su equivalente en exalted. */
  divisa: string;
  /** Mods que la oferta debe tener, por su texto en el trade, con un mínimo y un máximo opcionales. */
  conMods?: ModPedido[];
  /** Mods que la oferta no debe tener (texto o ModPedido con tipo opcional). */
  sinMods?: Array<string | ModPedido>;
}

export interface ModPedido {
  texto: string;
  min?: number;
  max?: number;
  /** Tipo de stat del trade (pseudo, implicit, enchant, etc.); si se omite, se resuelve por defecto. */
  tipo?: TipoStatTrade;
  /** Desactivado temporalmente por el usuario (toggle estilo PoE2 Trade). */
  desactivado?: boolean;
  /** Ids ya resueltos en el trade: los mods que vienen de una pieza de la guía. */
  ids?: string[];
  /** Línea de la pieza de la guía de la que sale (`mod:...`), para tacharla a la vez en su ficha. */
  clave?: string;
}

/** Grupo de `query.stats` que acompaña a los mods que ha elegido PoB2. */
export interface GrupoMods { type: 'count' | 'not'; value?: { min: number }; filters: Array<{ id: string; value?: { min?: number; max?: number } }> }

/** Los mods pedidos y los que se evitan, como grupos del trade. Un mod tiene varios ids: basta con uno de ellos. */
export function gruposDeMods(
  o: Pick<OpcionesMejora, 'conMods' | 'sinMods'>,
  idsDeMod: (texto: string, tipo?: TipoStatTrade) => string[],
): GrupoMods[] {
  const ids = (texto: string, tipo?: TipoStatTrade): string[] => {
    const lista = idsDeMod(texto, tipo);
    if (!lista.length) throw new Error(tx`El trade no tiene el mod «${texto}». Quítalo para buscar.`);
    return lista;
  };
  const conActivos = (o.conMods ?? []).filter((m) => !m.desactivado);
  const sinActivos = (o.sinMods ?? []).filter((m) => typeof m === 'string' || !m.desactivado);
  const evitar = sinActivos.flatMap((m) => (typeof m === 'string' ? ids(m) : ids(m.texto, m.tipo)));
  return [
    ...conActivos.map((m): GrupoMods => {
      const value = { ...(m.min !== undefined ? { min: m.min } : {}), ...(m.max !== undefined ? { max: m.max } : {}) };
      return { type: 'count', value: { min: 1 }, filters: ids(m.texto, m.tipo).map((id) => ({ id, ...(Object.keys(value).length ? { value } : {}) })) };
    }),
    ...(evitar.length ? [{ type: 'not' as const, filters: evitar.map((id) => ({ id })) }] : []),
  ];
}

/** Los mods que se evitan no cuentan entre los que mejoran la build. */
export function sinEvitados(pesos: RespuestaPesosPob, grupos: readonly GrupoMods[]): RespuestaPesosPob {
  const evitar = new Set(grupos.filter((g) => g.type === 'not').flatMap((g) => g.filters.map((f) => f.id)));
  return evitar.size ? { ...pesos, mods: pesos.mods.filter((m) => !evitar.has(m.id)) } : pesos;
}

/** Precio tal como lo pide el trade. Con `option`, solo salen las ofertas en esa divisa. */
export interface PrecioTrade { max?: number; option?: string }

/** Si `max` va en el equivalente en exalted: sin divisa y con «exalted_divine» (comprobado en trade2 el 2026-12-23). */
export const maximoEnExalted = (divisa: string): boolean => divisa === '' || divisa === 'exalted_divine';

export function precioParaTrade(o: Pick<OpcionesMejora, 'precioMaximo' | 'divisa'>): PrecioTrade | undefined {
  if (!o.precioMaximo && !o.divisa) return undefined;
  return { ...(o.precioMaximo ? { max: o.precioMaximo } : {}), ...(o.divisa ? { option: o.divisa } : {}) };
}

/** El trade admite una complejidad de 200 y cada mod gasta 4: con la base de la búsqueda, caben unos 32 (los de PoB2). */
export const MAX_MODS = 32;
/** A partir de aquí el trade recorta la lista y ya no garantiza que estén los mejores. */
const RECORTE = 10_000;
const MAX_BUSQUEDAS = 4;
/** Búsquedas que se guardan para la alternativa sin pesos. */
const RESERVA_SIN_SESION = 2;

export function consultaMejora(
  pesos: RespuestaPesosPob,
  o: { estado: string; minimo: number; mods: number; precio?: PrecioTrade; grupos?: readonly GrupoMods[] },
) {
  const stats: [{ type: 'weight'; value: { min: number }; filters: Array<{ id: string; value: { weight: number } }> }, ...GrupoMods[]] = [{
    type: 'weight',
    value: { min: Math.round(o.minimo * 100) / 100 },
    filters: pesos.mods.slice(0, o.mods).map((m) => ({ id: m.id, value: { weight: Number(m.peso.toPrecision(5)) } })),
  }, ...(o.grupos ?? [])]; // los pesos, primero: se ordena por el grupo 0
  return {
    query: {
      status: { option: o.estado },
      stats,
      filters: {
        type_filters: { filters: { category: { option: pesos.categoria }, rarity: { option: 'nonunique' } } },
        ...(pesos.build.nivel ? { req_filters: { filters: { lvl: { max: pesos.build.nivel } } } } : {}),
        ...(o.precio ? { trade_filters: { filters: { price: o.precio } } } : {}),
      },
    },
    sort: { 'statgroup.0': 'desc' },
  };
}

/** Cuántos mods admitió el trade la última vez que rechazó una búsqueda por compleja. */
let modsAdmitidos = MAX_MODS;

/** Restablece el tope de mods (p. ej. tras guardar o borrar el POESESSID). */
export function reiniciarLimiteMejora(): void {
  modsAdmitidos = MAX_MODS;
}

/**
 * Lo mínimo que se pide de un mod sin pesos: la mitad de la tirada con la que PoB2 lo ha valorado (aporte = peso × tirada).
 * Sin ello, el trade daría por buenos los tiers más bajos.
 */
function minimoDeMod(m: ModPesado): { value?: { min: number } } {
  const min = Math.floor((m.aporte / m.peso) * 50) / 100;
  return Number.isFinite(min) && min > 0 ? { value: { min } } : {};
}

/**
 * Consulta alternativa sin `type: "weight"`, para cuando el trade rechaza sumas ponderadas sin sesión iniciada.
 * Busca items que tengan varios de los mejores mods que ha elegido PoB2.
 */
export function consultaMejoraSinSesion(
  pesos: RespuestaPesosPob,
  o: { estado: string; precio?: PrecioTrade; minimoMods?: number; grupos?: readonly GrupoMods[] },
) {
  const mejores = pesos.mods.slice(0, 8);
  const min = Math.max(1, Math.min(mejores.length, o.minimoMods ?? Math.min(3, Math.ceil(mejores.length / 3))));
  return {
    query: {
      status: { option: o.estado },
      stats: [{
        type: 'count',
        value: { min },
        filters: mejores.map((m) => ({ id: m.id, ...minimoDeMod(m) })),
      }, ...(o.grupos ?? [])],
      filters: {
        type_filters: { filters: { category: { option: pesos.categoria }, rarity: { option: 'nonunique' } } },
        ...(pesos.build.nivel ? { req_filters: { filters: { lvl: { max: pesos.build.nivel } } } } : {}),
        ...(o.precio ? { trade_filters: { filters: { price: o.precio } } } : {}),
      },
    },
    sort: o.precio?.max ? { price: 'desc' } : { price: 'asc' },
  };
}

export type ResultadoBusquedaMejora = ResultadoTrade & {
  /** True si el trade no admitió búsqueda ponderada (sin POESESSID) y se usó el filtro aproximado por `count`. */
  sinPonderar?: boolean;
  /** True si había un POESESSID y el trade ha contestado como si no hubiera sesión. */
  sesionCaducada?: boolean;
};

async function buscarSinSesion(
  trade: Pick<Trade, 'buscar'>,
  pesos: RespuestaPesosPob,
  o: { estado: string; precio?: PrecioTrade; cuantas?: number; grupos?: readonly GrupoMods[] },
): Promise<ResultadoBusquedaMejora> {
  const n = Math.min(8, pesos.mods.length);
  const inicial = Math.min(3, Math.max(1, Math.ceil(n / 3)));
  const r = await trade.buscar(consultaMejoraSinSesion(pesos, { ...o, minimoMods: inicial }), o.cuantas ?? 20);
  if (r.ofertas.length || inicial <= 1) return { ...r, sinPonderar: true };
  const r2 = await trade.buscar(consultaMejoraSinSesion(pesos, { ...o, minimoMods: 1 }), o.cuantas ?? 20);
  return { ...r2, sinPonderar: true };
}

/**
 * Busca los items con más puntos. Normalmente es una sola búsqueda; se repite (4 como mucho) si el trade la ve demasiado
 * compleja, si recorta la lista o si salen muy pocos. Sin sesión (POESESSID) o si ha caducado, el trade bloquea
 * `type: "weight"` y se usa automáticamente `consultaMejoraSinSesion`.
 */
export async function buscarMejoras(
  trade: Pick<Trade, 'buscar'>,
  pesos: RespuestaPesosPob,
  o: { estado: string; precio?: PrecioTrade; cuantas?: number; conSesion?: boolean; grupos?: readonly GrupoMods[] },
): Promise<ResultadoBusquedaMejora> {
  if (o.conSesion === false) return buscarSinSesion(trade, pesos, o);
  // La suma del trade se queda corta frente a la pieza entera, donde los mods se multiplican entre sí: PoB2 pide la mitad.
  let minimo = Math.max(0, pesos.suma * 0.5);
  // Los mods pedidos y los que se evitan gastan de la misma complejidad.
  const extra = (o.grupos ?? []).reduce((n, g) => n + g.filters.length, 0);
  let mods = Math.min(Math.max(4, modsAdmitidos - extra), pesos.mods.length);
  let ampliada = false;
  let mejor: ResultadoTrade | undefined;
  for (let i = 0; i < MAX_BUSQUEDAS; i++) {
    let r: ResultadoTrade;
    try {
      r = await trade.buscar(consultaMejora(pesos, { ...o, minimo, mods }), o.cuantas ?? 20, undefined, o.conSesion);
      if (mods < pesos.mods.length) modsAdmitidos = Math.min(modsAdmitidos, mods + extra);
    } catch (e) {
      if (/too complex|logging in|HTTP 401/i.test(String(e))) {
        // Con sesión no la pediría: quitar mods no sirve de nada.
        const sesionCaducada = o.conSesion === true && /logging in|HTTP 401/i.test(String(e));
        if (!sesionCaducada && mods > 4 && i + 1 + RESERVA_SIN_SESION < MAX_BUSQUEDAS) {
          mods = Math.floor(mods / 2);
          continue;
        }
        if (mejor?.ofertas.length) return mejor;
        const r = await buscarSinSesion(trade, pesos, o);
        return sesionCaducada ? { ...r, sesionCaducada } : r;
      }
      // Si ya había resultados de una búsqueda anterior, valen.
      if (mejor?.ofertas.length) return mejor;
      throw e;
    }
    // Una repetición que se pasa de exigente no puede empeorar lo que ya había.
    if (!mejor || r.ofertas.length >= Math.min(mejor.ofertas.length, 10)) mejor = r;
    const tope = Math.max(0, ...r.ofertas.map((x) => x.suma ?? 0));
    if (r.total >= RECORTE && tope > minimo) minimo = (minimo + tope) / 2;
    else if (r.total < 10 && minimo > 0 && !ampliada && i === 0) {
      minimo /= 2;
      ampliada = true;
    } else break;
  }
  return mejor!;
}

/** Las ofertas repetidas (mismo vendedor, mismo item) sobran en la lista. */
export function sinRepetidas(ofertas: readonly Oferta[]): Oferta[] {
  const vistas = new Set<string>();
  return ofertas.filter((o) => {
    const clave = `${o.vendedor}|${o.textoPob}`;
    return !vistas.has(clave) && vistas.add(clave);
  });
}
