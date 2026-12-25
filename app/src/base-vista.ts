import { type BaseCrafteo, baseSegunFiltros, describirBase, type EstadoBase } from './base-crafteo';
import { LOCAL, tx } from './i18n';
import { ICO_BALANZA } from './ico-balanza';
import { type Divisas, precioEn } from './ninja';
import { origenPrecioHtml, precioCortoHtml } from './origen-precio';
import { type ResumenOfertas, resumirOfertas } from './precio';
import type { Filtro } from './trade';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const conMods = (b: BaseCrafteo): string => b.conMods
  ? tx('Con un mod marcado no hay bases blancas: las ofertas traen ese mod y otros que no cuentan.')
  : tx('Solo bases blancas, sin mods.');

/** Encima de las ofertas de la base: con qué se buscaron o, si aún no se ha buscado, lo que hay marcado. */
export function cabeceraBaseHtml(e: EstadoBase, filtros: readonly Filtro[]): string {
  const b = (e.busqueda && e.buscada) || baseSegunFiltros(e.base, filtros);
  const nota = b.conMods ? `<div class="base-nota">${esc(conMods(b))}</div>` : '';
  return `<div class="base-cabecera" title="${esc(conMods(b))}">${esc(describirBase(b))}</div>${nota}`;
}

/** «Base», junto a Rápido y Amplio: clave, texto y explicación. */
export const modoBase = (e: EstadoBase): [string, string, string] =>
  ['base', tx('Base'), `${tx('Cuánto vale solo como base para craftear, sin los demás mods')}\n${describirBase(e.base)}\n${conMods(e.base)}`];

/** Línea con el precio de la base; vacía hasta que se busca. `atributoUrl`: el que abre enlaces en cada ventana. */
export function precioBaseHtml(e: EstadoBase | null | undefined, divisas: Divisas | undefined, atributoUrl: string, confianzaHtml: (c: ResumenOfertas['confianza']) => string): string {
  if (!e?.busqueda) return '';
  const que = describirBase(e.buscada ?? e.base);
  const origen = origenPrecioHtml('base', `${tx('Ofertas del trade de la base para craftear')}\n${que}`);
  const { busqueda: b } = e;
  if (b === 'buscando') return `<div class="resumen-trade precio-base"><span class="precio-mini">${origen}<span class="rango">${tx`Buscando la base…`}</span></span></div>`;
  if ('error' in b) return `<div class="resumen-trade precio-base"><span class="precio-mini">${origen}<span class="rango">${esc(b.error)}</span></span></div>`;
  const r = divisas && resumirOfertas(b.ofertas, divisas);
  const precio = divisas && r?.estimado !== undefined
    ? precioCortoHtml(precioEn(divisas, r.estimado, r.moneda), precioEn(divisas, r.minimo!, r.moneda).texto)
    : `<span class="rango">${b.total ? tx`Sin precio convertible` : tx`Nadie vende una base así`}</span>`;
  return `<div class="resumen-trade precio-base"><span class="precio-mini">${origen}${precio}</span>${r?.estimado !== undefined ? confianzaHtml(r.confianza) : ''}
    <span class="enlace-trade">${tx`${b.total.toLocaleString(LOCAL)} ofertas ·`} <a ${atributoUrl}="${esc(b.enlace)}">${tx`abrir trade`} ${ICO_BALANZA}</a></span></div>`;
}
