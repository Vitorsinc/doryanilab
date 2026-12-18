// Comparación de los mods de una oferta con los mods filtrados del item consultado.
import { plantillaMod } from './item';

const clave = (t: string) => plantillaMod(t).replace(/\s*\((?:local|implicit|rune|enchant|crafted|fractured|desecrated)\)$/i, '').replace(/^\+#/, '#').toLowerCase();

/** Para cada mod de la oferta, true si coincide (mismo texto sin números) con alguno de los mods buscados. */
export function modsCoincidentes(modsOferta: string[], modsBuscados: string[]): boolean[] {
  const buscados = new Set(modsBuscados.map(clave));
  return modsOferta.map((m) => buscados.has(clave(m)));
}
