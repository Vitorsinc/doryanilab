// Comparación de los mods de una oferta con los mods filtrados del item consultado.
import { plantillaMod } from './item';

const clave = (t: string) => plantillaMod(t).replace(/\s*\((?:local|implicit|rune|enchant|crafted|fractured|desecrated)\)$/i, '').replace(/(^|\s)[+-]#/g, '$1#').toLowerCase();

/** Para cada mod de la oferta, true si coincide (mismo texto sin números) con alguno de los mods buscados. */
export function modsCoincidentes(modsOferta: string[], modsBuscados: string[]): boolean[] {
  const buscados = new Set(modsBuscados.map(clave));
  return modsOferta.map((m) => buscados.has(clave(m)));
}

/** Cuántos de los filtros buscados tiene la oferta. Cada filtro es la lista de mods que cuentan para él (`modsBuscados`). */
export function contarBuscados(modsOferta: string[], buscados: readonly string[][]): number {
  return buscados.filter((textos) => modsCoincidentes(modsOferta, textos).some(Boolean)).length;
}
