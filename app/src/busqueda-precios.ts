import { tx } from './i18n';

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
