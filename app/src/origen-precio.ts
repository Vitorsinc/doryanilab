import { tx } from './i18n';
import { type Divisas, precioEn } from './ninja';
import type { ResumenOfertas } from './precio';
import { precioHtml } from './precio-html';

/** De dónde sale un precio: en los únicos, la media de poe.ninja o las ofertas con sus rolls o con cualquiera; `base`, las de la base sola. */
export type OrigenPrecio = 'ninja' | 'rolls' | 'todos' | 'base';

const punto = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="2.6" fill="currentColor" stroke="none"/>`;
/** x̄, un dado (el recuadro es la cara), un asterisco y un yunque. */
const TRAZO: Record<OrigenPrecio, string> = {
  ninja: '<path d="M5 4h14M6 10l12 11M18 10L6 21"/>',
  rolls: punto(5, 5) + punto(19, 5) + punto(12, 12) + punto(5, 19) + punto(19, 19),
  todos: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',
  base: '<path d="M2 4h20v5c-5 0-7 2-7 5h4v6H5v-6h4c0-3-2-5-7-5z" fill="currentColor" stroke="none"/>',
};

/** Símbolo del origen de un precio, con su explicación al pasar el ratón. */
export function origenPrecioHtml(origen: OrigenPrecio, detalle?: string): string {
  const ayuda = detalle?.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`) ?? {
    ninja: tx('Precio medio de poe.ninja: no cuenta los rolls'),
    rolls: tx('Ofertas del trade con los rolls marcados iguales o mejores'),
    todos: tx('Ofertas del trade de este único sin ningún roll marcado'),
    base: tx('Ofertas del trade de la base para craftear'),
  }[origen];
  return `<span class="ico-origen" role="img" title="${ayuda}" aria-label="${ayuda}"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true">${TRAZO[origen]}</svg></span>`;
}

/**
 * El precio que sale de unas ofertas, con lo que lo acompaña: el rango probable si se han comparado con tu item («4 div 3–5») y,
 * si no, la más barata.
 */
export function precioResumenHtml(r: ResumenOfertas, divisas: Divisas, clase = ''): string {
  const en = (v: number) => precioEn(divisas, v, r.moneda);
  if (!r.rango) return precioCortoHtml(en(r.estimado!), en(r.minimo!).texto, clase);
  const [desde, hasta] = r.rango.map((v) => en(v).texto);
  const precio = precioCortoHtml(en(r.estimado!), undefined, clase);
  if (desde === hasta) return precio;
  const unidad = (t: string) => t.split(' ')[1];
  const corto = unidad(desde) === unidad(hasta) ? `${desde.split(' ')[0]} – ${hasta}` : `${desde} – ${hasta}`;
  return `${precio}<span class="rango num" title="${tx`Rango probable, con cada oferta corregida por lo que se diferencia de tu item`}">${precioHtml(corto)}</span>`;
}

/** Precio estimado y, si es otro, el de la oferta más barata: «4 div ≥ 2». El equivalente en otra moneda va al pasar el ratón. */
export function precioCortoHtml(precio: { texto: string; equivale?: string }, minimo?: string, clase = ''): string {
  const cuanto = `<b${clase ? ` class="${clase}"` : ''}${precio.equivale ? ` title="≈ ${precio.equivale}"` : ''}>${precioHtml(precio.texto)}</b>`;
  if (!minimo || minimo === precio.texto) return cuanto;
  // En la misma moneda sobra repetirla.
  const [cantidad, unidad] = minimo.split(' ');
  const corto = unidad && precio.texto.endsWith(` ${unidad}`) ? cantidad : precioHtml(minimo);
  return `${cuanto}<span class="rango num" title="${tx`La oferta más barata: ${minimo}`}">≥ ${corto}</span>`;
}
