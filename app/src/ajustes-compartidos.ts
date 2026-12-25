// localStorage 'ajustes' lo comparten el overlay y la ventana principal; el overlay lo reescribe entero.

/** Claves que solo escribe la ventana principal: el overlay no las tiene al día. */
const CLAVES_SOLO_APP = ['cuentaPoe', 'limiteBuscadorStash'];

/** `memoria` con las claves que solo gestiona la app tal como estén en `guardado` (el JSON del almacenamiento). */
export function conservarSoloApp(memoria: object, guardado: string | null): Record<string, unknown> {
  const salida: Record<string, unknown> = { ...memoria };
  try {
    const previo = JSON.parse(guardado ?? '{}') as Record<string, unknown> | null;
    for (const clave of CLAVES_SOLO_APP) {
      if (previo && clave in previo) salida[clave] = previo[clave];
    }
  } catch {
    // JSON estropeado: se escribe lo que hay en memoria.
  }
  return salida;
}

/** Las claves de liga de `nuevos` que traen un valor distinto del actual; null si ninguna. */
export function cambioDeLiga(
  actual: { ligaNinja: string; ligaTrade: string },
  nuevos: { ligaNinja?: unknown; ligaTrade?: unknown },
): { ligaNinja?: string; ligaTrade?: string } | null {
  const cambio: { ligaNinja?: string; ligaTrade?: string } = {};
  for (const clave of ['ligaNinja', 'ligaTrade'] as const) {
    const valor = nuevos[clave];
    if (typeof valor === 'string' && valor && valor !== actual[clave]) cambio[clave] = valor;
  }
  return Object.keys(cambio).length ? cambio : null;
}
