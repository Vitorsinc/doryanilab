// Pestañas del stash con los precios ocultos con el ojo que hay junto a su total. Se recuerda entre lecturas y sesiones.
const CLAVE = 'onmypath.stash.precios-ocultos';

export function leerPreciosOcultos(almacen: Pick<Storage, 'getItem'> = localStorage): Set<string> {
  try {
    const v: unknown = JSON.parse(almacen.getItem(CLAVE) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string') : []);
  } catch {
    return new Set();
  }
}

/** Oculta los precios de una pestaña, o los vuelve a enseñar. Devuelve cómo queda. */
export function alternarPreciosOcultos(
  pestana: string,
  almacen: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
): Set<string> {
  const ocultos = leerPreciosOcultos(almacen);
  if (!ocultos.delete(pestana)) ocultos.add(pestana);
  try {
    almacen.setItem(CLAVE, JSON.stringify([...ocultos]));
  } catch {
    // Sin almacenamiento vale para esta vez.
  }
  return ocultos;
}
