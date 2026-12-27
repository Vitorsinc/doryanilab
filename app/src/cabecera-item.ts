// Título y línea de datos de la ficha del item (nombre, base, rareza · clase · niveles), iguales en el overlay y en
// Price Check. Lo que se puede filtrar en el trade es un botón ahí mismo.
import { tx } from './i18n';
import type { Item } from './item';
import { filtroDeLinea } from './filtros-propiedades';
import { leerPropiedades } from './propiedades';
import { puedeElegirBase, puedeElegirClase, type Filtro, type Oferta } from './trade';
import './cabecera-item.css';

export type AccionCabecera = 'alternar-base' | 'alternar-rareza' | 'alternar-categoria' | 'alternar-filtro';

export interface OpcionesCabecera {
  item: Item;
  /** Hay búsqueda en el trade para este item: rareza, clase, base y niveles se pueden pulsar. */
  conTrade: boolean;
  filtros: Filtro[];
  mismaBase: boolean;
  filtrarCategoria: boolean;
  filtrarRareza: boolean;
  /** Atributo con el que cada ventana reconoce el clic. */
  atributo: 'data-accion' | 'data-trade-accion';
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Clase CSS con el color de cada rareza en la cabecera. */
export const claseDeRareza = (rareza: string): string =>
  ({ Normal: 'normal', Magic: 'magic', Rare: 'rare', Unique: 'unique', Currency: 'currency', Gem: 'gem' })[rareza] ?? '';

/** Nombre y base de una oferta en líneas separadas: el trade los da juntos («Gale Coil Sapphire Ring»). */
export function tituloOferta(o: Pick<Oferta, 'nombreItem' | 'baseItem'>, rareza: string): { nombre: string; base: string } {
  const base = o.baseItem ?? '';
  const nombre = o.nombreItem ?? (base || 'Item');
  if (!base || nombre === base || rareza === 'Normal') return { nombre, base: '' };
  if (rareza !== 'Magic' && nombre.endsWith(` ${base}`)) return { nombre: nombre.slice(0, -base.length).trim(), base };
  return { nombre, base };
}

/** HTML del nombre, de la base («» si no la hay o es el propio nombre) y de la línea de datos. */
export function partesCabecera(o: OpcionesCabecera): { titulo: string; base: string; sub: string } {
  const { item, conTrade, filtros, mismaBase, atributo } = o;
  const rarezas: Record<string, string> = { Normal: 'Normal', Magic: tx('Mágico'), Rare: tx('Raro'), Unique: tx('Único'), Currency: tx('Divisa'), Gem: tx('Gema') };
  const requerido = leerPropiedades(item.texto).nivelRequerido;
  const elegibleBase = conTrade && puedeElegirBase(item);
  const iIlvl = conTrade ? filtroDeLinea('Item Level', filtros) : -1;
  const iReqLvl = conTrade ? filtroDeLinea('Requires Level', filtros) : -1;
  const iCorrupto = conTrade ? filtroDeLinea('Corrupted', filtros) : -1;
  const iDobleCorrupto = conTrade ? filtroDeLinea('Twice Corrupted', filtros) : -1;
  const iSantificado = conTrade ? filtroDeLinea('Sanctified', filtros) : -1;
  const catActiva = o.filtrarCategoria && !(elegibleBase && mismaBase);

  const boton = (clase: string, texto: string, accion: AccionCabecera, activo: boolean, ayuda: string, extraAttr = '') =>
    `<button type="button" class="${clase}${activo ? ' is-active' : ''}" ${atributo}="${accion}"${extraAttr} aria-pressed="${activo}" title="${esc(ayuda)}">${esc(texto)}</button>`;
  const chip = (texto: string, accion: AccionCabecera, activo: boolean, ayuda: string, extraAttr = '') =>
    boton('cab-sub-btn', texto, accion, activo, ayuda, extraAttr);

  const sub: string[] = [];
  const rareza = rarezas[item.rareza];
  if (rareza) {
    const elegible = conTrade && (item.rareza === 'Normal' || item.rareza === 'Magic' || item.rareza === 'Rare');
    sub.push(elegible
      ? chip(rareza, 'alternar-rareza', o.filtrarRareza, o.filtrarRareza
        ? tx`Filtrando solo rareza ${rareza} (clic para buscar cualquier no-único)`
        : tx`Clic para filtrar solo rareza ${rareza}`)
      : esc(rareza));
  }
  if (item.clase) {
    sub.push(conTrade && puedeElegirClase(item)
      ? chip(item.clase, 'alternar-categoria', catActiva, catActiva
        ? tx`Filtrando por tipo ${item.clase} (clic para buscar en cualquier tipo)`
        : tx`Clic para filtrar por tipo ${item.clase}`)
      : esc(item.clase));
  }
  if (item.nivelItem) {
    sub.push(iIlvl >= 0
      ? chip(tx`iLvl ${item.nivelItem}`, 'alternar-filtro', filtros[iIlvl].activo,
        tx`Filtrar por Item Level ≥ ${filtros[iIlvl].min ?? item.nivelItem}`, ` data-idx="${iIlvl}"`)
      : esc(tx`iLvl ${item.nivelItem}`));
  }
  if (requerido) {
    sub.push(iReqLvl >= 0
      ? chip(tx`Requiere nivel ${requerido}`, 'alternar-filtro', filtros[iReqLvl].activo,
        tx`Filtrar por nivel requerido ≤ ${filtros[iReqLvl].max ?? requerido}`, ` data-idx="${iReqLvl}"`)
      : esc(tx`Requiere nivel ${requerido}`));
  }
  if (item.dobleCorrupto) {
    sub.push(iDobleCorrupto >= 0
      ? `<button type="button" class="cab-sub-btn is-corrupto${filtros[iDobleCorrupto].activo ? ' is-active' : ''}" ${atributo}="alternar-filtro" data-idx="${iDobleCorrupto}" aria-pressed="${filtros[iDobleCorrupto].activo}" title="${esc(tx('Filtrar solo objetos doblemente corruptos'))}">${esc(tx('Doble corrupto'))}</button>`
      : `<span class="is-corrupto">${esc(tx('Doble corrupto'))}</span>`);
  } else if (item.corrupto) {
    sub.push(iCorrupto >= 0
      ? `<button type="button" class="cab-sub-btn is-corrupto${filtros[iCorrupto].activo ? ' is-active' : ''}" ${atributo}="alternar-filtro" data-idx="${iCorrupto}" aria-pressed="${filtros[iCorrupto].activo}" title="${esc(tx('Filtrar solo objetos corruptos'))}">${esc(tx('Corrupto'))}</button>`
      : `<span class="is-corrupto">${esc(tx('Corrupto'))}</span>`);
  }
  if (item.santificado) {
    sub.push(iSantificado >= 0
      ? `<button type="button" class="cab-sub-btn is-santificado${filtros[iSantificado].activo ? ' is-active' : ''}" ${atributo}="alternar-filtro" data-idx="${iSantificado}" aria-pressed="${filtros[iSantificado].activo}" title="${esc(tx('Filtrar solo objetos santificados'))}">${esc(tx('Santificado'))}</button>`
      : `<span class="is-santificado">${esc(tx('Santificado'))}</span>`);
  }

  const botonBase = (texto: string) => boton('cab-base-btn', texto, 'alternar-base', mismaBase, mismaBase
    ? tx`Filtrando solo ofertas de ${item.base} (clic para quitar)`
    : tx`Clic para filtrar solo ofertas de ${item.base}`);
  const nombre = item.nombre || 'Item';
  const conBase = Boolean(item.base && item.base !== item.nombre);
  return {
    titulo: !conBase && elegibleBase ? botonBase(nombre) : esc(nombre),
    base: conBase ? (elegibleBase ? botonBase(item.base) : esc(item.base)) : '',
    sub: sub.join(' <span class="cab-sub-sep">·</span> '),
  };
}
