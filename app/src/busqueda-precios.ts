import { modsActivos } from './busqueda-aproximada';
import { tx } from './i18n';
import type { Item } from './item';
import type { Filtro, ResultadoTrade } from './trade';

/** Qué se marca al consultar un precio: los totales que suman varios mods, o cada mod por separado. */
export type BusquedaPrecios = 'totales' | 'mods';

/** Clave propia: 'ajustes' lo reescribe entero el overlay. Las dos ventanas la leen con cada item. */
export const CLAVE_BUSQUEDA_PRECIOS = 'onmypath.trade.marcar';

export function leerBusquedaPrecios(almacen: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): BusquedaPrecios {
  return almacen?.getItem(CLAVE_BUSQUEDA_PRECIOS) === 'mods' ? 'mods' : 'totales';
}

export function opcionesBusquedaPrecios(elegida = leerBusquedaPrecios()): string {
  const opciones: [BusquedaPrecios, string][] = [['totales', tx('Totales')], ['mods', tx('Mods sueltos')]];
  return opciones.map(([v, t]) => `<option value="${v}"${v === elegida ? ' selected' : ''}>${t}</option>`).join('');
}

/** True cuando una búsqueda de trade de un raro devolvió 0 ofertas y hay al menos 2 mods activos para relajar. */
export function puedeBuscarParecidas(
  item: Item,
  filtros: readonly Filtro[],
  resultado: ResultadoTrade,
): boolean {
  return item.rareza === 'Rare'
    && !resultado.aproximada
    && resultado.total === 0
    && resultado.ofertas.length === 0
    && modsActivos(filtros).length >= 2;
}
