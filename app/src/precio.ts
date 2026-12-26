// Decide de dónde sale el precio de un item: poe.ninja (currency, fragmentos, runas, gemas... y únicos)
// o el trade oficial (raros, mágicos y bases normales).
import { tx } from './i18n';
import type { Item } from './item';
import { type Divisas, monedaMasUsada, type Ninja, type PrecioNinja } from './ninja';
import type { Filtro, Oferta } from './trade';

export type Valoracion =
  | { tipo: 'exchange'; precio: PrecioNinja; total?: number }
  | { tipo: 'unico'; variantes: PrecioNinja[] }
  | { tipo: 'trade' }
  | { tipo: 'sin-precio'; motivo: string };

export async function valorar(item: Item, ninja: Ninja): Promise<Valoracion> {
  if (item.idioma !== 'en') {
    return { tipo: 'sin-precio', motivo: tx('Solo se entiende el juego en inglés por ahora (Opciones > Idioma).') };
  }

  if (item.rareza === 'Unique') {
    if (item.sinIdentificar && !item.base) return { tipo: 'trade' };
    await ninja.cargarUnicos();
    const variantes = ninja.buscarUnico(item.nombre, item.base);
    return variantes.length ? { tipo: 'unico', variantes } : { tipo: 'trade' };
  }

  if (item.rareza === 'Currency' || item.rareza === 'Gem' || item.rareza === 'Otra' || item.rareza === 'Normal') {
    await ninja.cargarExchange();
    const precio = ninja.buscarExchange(item.nombre) ?? ninja.buscarExchange(item.base);
    if (precio) return { tipo: 'exchange', precio, total: item.cantidad && item.cantidad > 1 ? precio.valor * item.cantidad : undefined };
    if (item.rareza === 'Normal' || item.rareza === 'Gem' || /^Uncut (?:Skill|Spirit|Support) Gem\b/i.test(item.nombre)) return { tipo: 'trade' };
    return { tipo: 'sin-precio', motivo: tx('poe.ninja no tiene este objeto en la liga elegida.') };
  }

  return { tipo: 'trade' };
}

/**
 * Si al copiar el item se busca solo en el trade. Los únicos no: su precio lo da poe.ninja, y cada búsqueda gasta del
 * límite del trade. Los mapas tampoco: se copian muchos seguidos para mirar sus mods. En los dos se busca con el botón.
 */
export function buscaSola(item: Pick<Item, 'rareza'>, mapa: boolean): boolean {
  return item.rareza !== 'Unique' && !mapa;
}

/** Aviso de un único del que poe.ninja no da precio. */
export const avisoUnicoSinPrecio = (): string =>
  tx('poe.ninja no tiene precio para este único. Pulsa «Buscar» para ver ofertas en el trade.');

/** Es un único y se busca con alguna de sus tiradas: el precio es el de los que se le parecen, no el de todos. */
export function buscaRolls(item: Pick<Item, 'rareza'>, filtros: readonly Filtro[]): boolean {
  return item.rareza === 'Unique' && filtros.some((f) => f.activo && Boolean(f.statId || (f.propiedad && !f.propiedad.exacto)));
}

/** Lo que se dice cuando la búsqueda no encuentra nada. */
export function textoSinOfertas(conRolls: boolean, modo: 'rapido' | 'amplio'): string {
  if (conRolls) return tx('Nadie vende uno con rolls como los tuyos: desmarca alguno.');
  return modo === 'amplio'
    ? tx('No hay ofertas parecidas: prueba con menos mods o mínimos más bajos.')
    : tx('No hay ofertas parecidas: prueba el modo Amplio o con menos mods.');
}

export interface ResumenOfertas {
  /** Precio más bajo de cada vendedor en la divisa primaria, de menor a mayor, sin los apartados (solo los convertibles). */
  valores: number[];
  minimo?: number;
  /** Mediana de los 5 vendedores más baratos. */
  estimado?: number;
  confianza: 'alta' | 'media' | 'baja';
  /** Vendedores que no cuentan porque piden muchísimo menos que los demás. */
  apartados: number;
  /** Moneda más usada por los vendedores: en ella se enseñan los precios del resumen. */
  moneda?: string;
}

/** Salto de precio desde el que los vendedores de abajo son sospechosos (precio fijado o error al escribirlo). */
const SALTO_SOSPECHOSO = 2.5;
/** Cuánto se separan los 5 más baratos (el mayor entre el menor): hasta aquí coinciden, y desde aquí no dicen nada. */
const DISPERSION_ALTA = 2;
const DISPERSION_MEDIA = 4;

/**
 * Cuántos de los más baratos (0, 1 o 2) hay que apartar: los que quedan muy por debajo del siguiente cuando los tres
 * que van detrás sí coinciden entre ellos. Si detrás no hay acuerdo no se aparta nada, porque no se sabe cuál es el precio.
 */
function contarSospechosos(valores: readonly number[]): number {
  for (const n of [1, 2]) {
    if (valores.length < n + 3) break;
    if (valores[n] > SALTO_SOSPECHOSO * valores[n - 1] && valores[n + 2] <= DISPERSION_ALTA * valores[n]) return n;
  }
  return 0;
}

/** Un precio por vendedor y sin cebos, como hace PathOfProfit (MIT): diez anuncios de la misma persona son una sola opinión. */
export function resumirOfertas(ofertas: Oferta[], divisas: Divisas): ResumenOfertas {
  const vistos = new Set<string>();
  const porVendedor = ofertas
    .map((oferta) => ({ oferta, valor: divisas.aPrimaria(oferta.cantidad, oferta.divisa) }))
    .filter((o): o is { oferta: Oferta; valor: number } => o.valor !== undefined && o.valor > 0)
    .sort((a, b) => a.valor - b.valor)
    .filter(({ oferta: { vendedor } }) => {
      if (!vendedor) return true; // sin nombre no se sabe si es el mismo
      if (vistos.has(vendedor)) return false;
      vistos.add(vendedor);
      return true;
    });
  const apartados = contarSospechosos(porVendedor.map((o) => o.valor));
  const usados = porVendedor.slice(apartados);
  const valores = usados.map((o) => o.valor);
  const baratas = valores.slice(0, 5);
  const estimado = baratas.length ? baratas[Math.floor((baratas.length - 1) / 2)] : undefined;
  const dispersion = baratas.length ? baratas[baratas.length - 1] / baratas[0] : Infinity;
  const confianza =
    valores.length >= 8 && dispersion <= DISPERSION_ALTA ? 'alta'
    : valores.length >= 3 && dispersion <= DISPERSION_MEDIA ? 'media'
    : 'baja';
  return { valores, minimo: valores[0], estimado, confianza, apartados, moneda: monedaMasUsada(usados.map((o) => o.oferta), divisas) };
}

/** Cómo sale la «Estimación de mercado», en llano, según la fuente. Las cifras son las de `resumirOfertas`. */
export function ayudaEstimacion(fuente: 'trade' | 'unico' | 'ninja'): string {
  if (fuente === 'ninja') return tx('Precio de poe.ninja en tu liga. No sale de anuncios sueltos, así que no lleva rango ni confianza.');
  if (fuente === 'unico') {
    return [
      tx('Precio medio de poe.ninja en tu liga para la variante más habitual. No cuenta los rolls.'),
      tx('Para el precio con tus rolls, pulsa «Buscar»: sale en las ofertas del trade.'),
    ].join('\n\n');
  }
  return [
    tx('Precio: se miran las 10 ofertas más baratas, una por vendedor, y se toma el precio de en medio de los 5 vendedores más baratos.'),
    tx('Rango: de la más barata a la más cara de esas ofertas, no de todos los anuncios.'),
    tx('Confianza alta: 8 vendedores o más, y entre los 5 más baratos el mayor no pasa del doble del menor. Media: 3 o más, y no pasa de 4 veces. Baja: el resto.'),
    tx('Si 1 o 2 ofertas piden muchísimo menos que las demás, no se cuentan.'),
  ].join('\n\n');
}

/** Aviso de los vendedores apartados, para que se entienda por qué hay ofertas por debajo del precio; vacío si no hay. */
export function textoApartados(n: number): string {
  if (!n) return '';
  return n === 1 ? tx('1 oferta sospechosamente barata sin contar') : tx`${n} ofertas sospechosamente baratas sin contar`;
}

/** Aviso cuando la estimación por rolls se apoya en pocos vendedores o en precios que no coinciden; vacío si es de fiar. */
export function avisoPocosRolls({ valores: { length: n }, confianza }: Pick<ResumenOfertas, 'valores' | 'confianza'>): string {
  if (n >= 3 && confianza !== 'baja') return '';
  if (n >= 3) return tx`Los ${n} vendedores con rolls como los tuyos piden precios muy distintos: tómalo como orientación`;
  return n === 1
    ? tx('Solo 1 vendedor con rolls como los tuyos: tómalo como orientación')
    : tx`Solo ${n} vendedores con rolls como los tuyos: tómalo como orientación`;
}
