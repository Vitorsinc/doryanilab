// Compra al por mayor en el trade oficial (bulk item exchange). Como en `trade.ts`: una petición por pulsación del
// usuario, y el núcleo en Rust aplica los límites de GGG.
import { tx } from './i18n';
import type { Divisas } from './ninja';
import type { Peticion } from './red';
import { API, mensajeError } from './trade';

const WEB_EXCHANGE = 'https://www.pathofexile.com/trade2/exchange/poe2';

export interface EntradaExchange { id: string; texto: string }

export interface BusquedaExchange {
  quiero: string;
  /** Con qué se paga; varias divisas a la vez. */
  pago: string[];
  estado: 'online' | 'securable' | 'any';
  /** Unidades que debe tener el vendedor. */
  minimo?: number;
}

export interface OfertaExchange {
  vendedor: string;
  /** Lo que se paga y lo que se recibe en cada canje. */
  pago: number;
  divisa: string;
  recibe: number;
  existencias: number;
  /** Coste de una unidad en la divisa primaria; undefined si no se conoce el cambio. */
  unidad?: number;
  indexado?: string;
}

export interface ResultadoExchange { total: number; ofertas: OfertaExchange[]; enlace: string }

/** Lo que se puede comprar al por mayor, con el id que usa el trade. El núcleo lo guarda en caché. */
export async function entradasExchange(http: Peticion): Promise<EntradaExchange[]> {
  const r = await http('GET', `${API}/data/static`);
  if (r.estado !== 200) throw new Error(mensajeError(tx('lista de objetos'), r.estado, r.cuerpo));
  const grupos = (r.cuerpo as { result?: Array<{ entries?: Array<{ id?: string; text?: string }> }> })?.result ?? [];
  // «sep» son las líneas de separación del desplegable de la web.
  return grupos.flatMap((g) => g.entries ?? []).flatMap((e) => (e.id && e.text && e.id !== 'sep' ? [{ id: e.id, texto: e.text }] : []));
}

export function consultaExchange(b: BusquedaExchange) {
  return {
    query: { status: { option: b.estado }, have: b.pago, want: [b.quiero], ...(b.minimo ? { minimum: b.minimo } : {}) },
    sort: { have: 'asc' },
    engine: 'new',
  };
}

interface ListadoApi {
  listing?: {
    indexed?: string;
    account?: { name?: string };
    offers?: Array<{ exchange?: { amount?: number; currency?: string }; item?: { amount?: number; stock?: number } }>;
  };
}

/** De más barata a más cara por unidad: la web las ordena por divisa y mezcla precios que no son comparables. */
export function ofertasExchange(cuerpo: unknown, divisas: Pick<Divisas, 'aPrimaria'>): OfertaExchange[] {
  const listados = Object.values((cuerpo as { result?: Record<string, ListadoApi> })?.result ?? {});
  const ofertas = listados.flatMap(({ listing }) => (listing?.offers ?? []).flatMap(({ exchange, item }): OfertaExchange[] => {
    if (!exchange?.currency || !(exchange.amount! > 0) || !(item?.amount! > 0)) return [];
    const total = divisas.aPrimaria(exchange.amount!, exchange.currency);
    return [{
      vendedor: listing?.account?.name ?? '—', pago: exchange.amount!, divisa: exchange.currency, recibe: item!.amount!, existencias: item!.stock ?? 0,
      ...(total !== undefined ? { unidad: total / item!.amount! } : {}), ...(listing?.indexed ? { indexado: listing.indexed } : {}),
    }];
  }));
  const coste = (o: OfertaExchange) => o.unidad ?? Number.MAX_VALUE;
  return ofertas.sort((a, b) => coste(a) - coste(b));
}

export function enlaceExchange(liga: string, consulta: ReturnType<typeof consultaExchange>): string {
  return `${WEB_EXCHANGE}/${encodeURIComponent(liga)}?q=${encodeURIComponent(JSON.stringify({ exchange: consulta.query }))}`;
}

export async function buscarExchange(http: Peticion, liga: string, b: BusquedaExchange, divisas: Pick<Divisas, 'aPrimaria'>): Promise<ResultadoExchange> {
  const consulta = consultaExchange(b);
  const r = await http('POST', `${API}/exchange/poe2/${encodeURIComponent(liga)}`, consulta);
  if (r.estado !== 200) throw new Error(mensajeError(tx('búsqueda'), r.estado, r.cuerpo));
  const ofertas = ofertasExchange(r.cuerpo, divisas);
  return {
    total: (r.cuerpo as { total?: number }).total ?? ofertas.length,
    ofertas,
    enlace: enlaceExchange(liga, consulta),
  };
}
