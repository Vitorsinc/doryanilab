// Selector "Precio rápido / Amplio (−10 %)" para los mínimos de los filtros del trade.
// Parecidos: un 15 % menos y puede faltar un mod (comparar-ofertas.ts); el precio se corrige por las diferencias.
// Rápido: el mínimo sugerido (minBase). Amplio: minBase rebajado un 10 % más, para encontrar más ofertas.
// Reglas:
// - Solo se tocan filtros con minBase (los que la app calculó). Si el usuario escribió el mínimo a mano
//   (editado), se respeta y no se cambia al cambiar de modo.
// - Los contadores de afijos (p. ej. "1 Empty Suffix Modifiers") no se rebajan: son recuentos exactos.
// - Redondeo hacia abajo (a entero si el mínimo es entero; si no, a una décima) y nunca por debajo de 0.
//   Mínimos de 0 o negativos se dejan como están.
import type { Item } from './item';
import type { Filtro } from './trade';

export type ModoPrecio = 'parecido' | 'rapido' | 'amplio';
export const REBAJA_PARECIDO = 0.15;
export const REBAJA_AMPLIO = 0.1;

/** El modo con el que se busca de verdad: comparar con parecidos solo sirve en raros y mágicos. */
export const modoPara = (item: Pick<Item, 'rareza'>, modo: ModoPrecio): ModoPrecio =>
  (modo === 'parecido' && item.rareza !== 'Rare' && item.rareza !== 'Magic' ? 'rapido' : modo);

/** El modo guardado en Ajustes. «Rápido» era el valor por defecto y no una elección: pasa a «Parecidos» una sola vez. */
export function modoGuardado(g: { modoPrecio?: unknown; parecidoMigrado?: unknown }): ModoPrecio {
  if (g.modoPrecio === 'amplio' || (g.modoPrecio === 'rapido' && g.parecidoMigrado)) return g.modoPrecio;
  return 'parecido';
}

/** Mínimo del modo Amplio a partir del mínimo base. */
export function minimoAmpliado(min: number, rebaja = REBAJA_AMPLIO): number {
  if (!(min > 0)) return min;
  const r = min * (1 - rebaja) + 1e-9; // el épsilon evita 62.99999 → 62 por coma flotante
  if (Number.isInteger(min)) return Math.max(1, Math.floor(r));
  return Math.max(0, Math.floor(r * 10) / 10);
}

/** Mínimo que corresponde a un filtro en un modo (sin mirar si está editado). */
export function minimoSegunModo(f: Pick<Filtro, 'minBase' | 'derivado' | 'propiedad'>, modo: ModoPrecio): number | undefined {
  if (f.minBase === undefined) return undefined;
  // Contadores y propiedades exactas (sockets, calidad, nivel de item) no se rebajan.
  if (modo === 'rapido' || f.derivado === 'contador' || f.propiedad?.exacto) return f.minBase;
  return minimoAmpliado(f.minBase, modo === 'parecido' ? REBAJA_PARECIDO : REBAJA_AMPLIO);
}

/** Aplica el modo a los mínimos de los filtros no editados a mano. Modifica la lista y la devuelve. */
export function aplicarModo<T extends Filtro>(filtros: T[], modo: ModoPrecio): T[] {
  for (const f of filtros) {
    if (f.editado || f.minBase === undefined) continue;
    f.min = minimoSegunModo(f, modo);
  }
  return filtros;
}
