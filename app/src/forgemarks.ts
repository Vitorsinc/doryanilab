// Probabilidad y coste de cambiar un mod marcado con cada Forgemark. Reglas de webs de la comunidad
// (poe2crafting.com y poe2htc.com), no comprobadas en el juego:
//  - el mod marcado pasa a ser otro del mismo lado, entre lo que puede salir en el item sin repetir grupo;
//  - Greater y Perfect piden mods de nivel 35 y 50; si ningún tier de un mod llega, su tier más alto sale igual.
// El grupo del mod quitado puede volver a salir: es lo que cuadra con las cifras de poe2htc.
import type { ModPob, TipoAfijoPob } from './crafteo';

export interface Reforja {
  /** Mods entre los que se elige, cada uno con su peso. */
  pool: readonly ModPob[];
  /** Lado del mod marcado. */
  lado: TipoAfijoPob;
  nivelItem: number;
  /** Grupos de los demás mods del item: no pueden repetirse. */
  ocupados: ReadonlySet<string>;
}

/**
 * La regla del nivel mínimo de los Forgemarks, en un solo sitio para esta pestaña, el Planificador y el emulador:
 * de cada grupo salen los tiers que llegan a `minimo` y, si ninguno llega, el más alto.
 */
export function conNivelMinimo<T extends ModPob>(pool: readonly T[], minimo: number, nivelItem: number): T[] {
  const grupos = new Map<string, T[]>();
  for (const m of pool) {
    if (m.peso <= 0 || m.nivel > nivelItem) continue;
    const clave = `${m.tipo}:${m.grupo}`;
    const lista = grupos.get(clave);
    if (lista) lista.push(m);
    else grupos.set(clave, [m]);
  }
  return [...grupos.values()].flatMap((tiers) => {
    const llegan = tiers.filter((m) => m.nivel >= minimo);
    return llegan.length ? llegan : [tiers.reduce((a, b) => (b.nivel > a.nivel ? b : a))];
  });
}

/** Todo lo que puede salir con un material cuyo nivel mínimo de mod es `minimo`. */
export function candidatosReforja({ pool, lado, nivelItem, ocupados }: Reforja, minimo: number): ModPob[] {
  return conNivelMinimo(pool.filter((m) => m.tipo === lado && !ocupados.has(m.grupo)), minimo, nivelItem);
}

/** Probabilidad de que salga el grupo buscado con un tier de nivel `nivelDeseado` o más. */
export function probabilidadReforja(reforja: Reforja, minimo: number, grupo: string, nivelDeseado = 0): number {
  let total = 0;
  let buenos = 0;
  for (const m of candidatosReforja(reforja, minimo)) {
    total += m.peso;
    if (m.grupo === grupo && m.nivel >= nivelDeseado) buenos += m.peso;
  }
  return total ? buenos / total : 0;
}

/** Cada intento gasta un material y un item base; sin precio del material o sin posibilidad, no hay coste. */
export function costeMedioReforja(prob: number, material: number | undefined, base = 0): number | undefined {
  return prob > 0 && material !== undefined ? (material + base) / prob : undefined;
}
