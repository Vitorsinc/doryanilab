// «Buscar mejora»: PoB2 dice cuánto vale cada mod para la build en un hueco (trabajador.lua, orden «pesos») y con eso se
// monta una búsqueda ponderada en el trade, que devuelve primero los items con más puntos.
import type { Divisas } from './ninja';
import type { Prioridad } from './ofertas-mejora';
import type { Oferta, ResultadoTrade, Trade } from './trade';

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

export interface HuecoMejora { hueco: string; actual?: string }

export interface OpcionesMejora {
  hueco: string;
  prioridad: Prioridad;
  /** Sin él, sin límite de precio. */
  precioMaximo?: { cantidad: number; divisa: 'divine' | 'exalted' };
}

/** Precio máximo tal como lo pide el trade. Sin `option`, compara el equivalente en exalted de cualquier divisa. */
export interface PrecioTrade { max: number; option?: string }

/**
 * El precio máximo en exalted, para que cuenten las ofertas en cualquier divisa. Si no se sabe el cambio, solo las que
 * piden esa divisa.
 */
export function precioParaTrade(p: OpcionesMejora['precioMaximo'], divisas: Divisas): PrecioTrade | undefined {
  if (!p) return undefined;
  if (p.divisa === 'exalted') return { max: p.cantidad };
  const enPrimaria = divisas.aPrimaria(p.cantidad, p.divisa);
  const tasa = divisas.primaria === 'exalted' ? 1 : divisas.tasas.get('exalted');
  return enPrimaria !== undefined && tasa ? { max: Math.round(enPrimaria * tasa) } : { max: p.cantidad, option: p.divisa };
}

/** El trade admite una complejidad de 200 y cada mod gasta 4: con la base de la búsqueda, caben unos 32 (los de PoB2). */
export const MAX_MODS = 32;
/** A partir de aquí el trade recorta la lista y ya no garantiza que estén los mejores. */
const RECORTE = 10_000;
const MAX_BUSQUEDAS = 4;

export function consultaMejora(
  pesos: RespuestaPesosPob,
  o: { estado: string; minimo: number; mods: number; precio?: PrecioTrade },
) {
  return {
    query: {
      status: { option: o.estado },
      stats: [{
        type: 'weight',
        value: { min: Math.round(o.minimo * 100) / 100 },
        filters: pesos.mods.slice(0, o.mods).map((m) => ({ id: m.id, value: { weight: Number(m.peso.toPrecision(5)) } })),
      }],
      filters: {
        type_filters: { filters: { category: { option: pesos.categoria }, rarity: { option: 'nonunique' } } },
        ...(pesos.build.nivel ? { req_filters: { filters: { lvl: { max: pesos.build.nivel } } } } : {}),
        ...(o.precio ? { trade_filters: { filters: { price: o.precio } } } : {}),
      },
    },
    sort: { 'statgroup.0': 'desc' },
  };
}

/** Cuántos mods admitió el trade la última vez: sin sesión iniciada, el límite es menor que el de PoB2. */
let modsAdmitidos = MAX_MODS;

/**
 * Busca los items con más puntos. Normalmente es una sola búsqueda; se repite (4 como mucho) si el trade la ve demasiado
 * compleja, si recorta la lista o si salen muy pocos.
 */
export async function buscarMejoras(
  trade: Pick<Trade, 'buscar'>,
  pesos: RespuestaPesosPob,
  o: { estado: string; precio?: PrecioTrade; cuantas?: number },
): Promise<ResultadoTrade> {
  // La suma del trade se queda corta frente a la pieza entera, donde los mods se multiplican entre sí: PoB2 pide la mitad.
  let minimo = Math.max(0, pesos.suma * 0.5);
  let mods = Math.min(modsAdmitidos, pesos.mods.length);
  let ampliada = false;
  let mejor: ResultadoTrade | undefined;
  for (let i = 0; i < MAX_BUSQUEDAS; i++) {
    let r: ResultadoTrade;
    try {
      r = await trade.buscar(consultaMejora(pesos, { ...o, minimo, mods }), o.cuantas ?? 20);
    } catch (e) {
      if (/too complex|logging in/i.test(String(e)) && mods > 4 && i < MAX_BUSQUEDAS - 1) {
        mods = Math.floor(mods / 2);
        modsAdmitidos = mods;
        continue;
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
