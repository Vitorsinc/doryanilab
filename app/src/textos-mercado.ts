// Qué hace cada item de Mercado: el texto de su tooltip, para enseñarlo y para buscar por él.
// Los únicos lo traen con el precio (poe.ninja); el resto sale de datos-textos-mercado.json (ver herramientas/LEEME.md).
import datos from './datos-textos-mercado.json';
import type { PrecioNinja } from './ninja';

export interface FichaMercado {
  propiedades: string[];
  requisitos: string;
  implicitos: string[];
  efectos: string[];
  /** Mods de los que el item solo trae algunos. */
  posibles: string[];
  /** Cómo se usa («Right click this item…»). */
  uso: string;
  ambientacion: string;
}

const TEXTOS = datos as Record<string, { efectos?: string[]; uso?: string }>;

export function fichaMercado(p: PrecioNinja): FichaMercado | undefined {
  const vacia: FichaMercado = { propiedades: [], requisitos: '', implicitos: [], efectos: [], posibles: [], uso: '', ambientacion: '' };
  if (p.mods) return { ...vacia, ...p.mods, ambientacion: p.ambientacion ?? '' };
  const t = p.ofertas === undefined && Object.hasOwn(TEXTOS, p.nombre) ? TEXTOS[p.nombre] : undefined;
  return t && { ...vacia, efectos: t.efectos ?? [], uso: t.uso ?? '' };
}

/** Líneas por las que se busca, sin la ambientación de los únicos. El modo de uso es igual en cientos de items: solo cuenta si no hay otra cosa. */
export function lineasBuscables(p: PrecioNinja): string[] {
  const f = fichaMercado(p);
  if (!f) return [];
  const lineas = [...f.implicitos, ...f.efectos, ...f.posibles];
  return (lineas.length ? lineas : [f.uso]).filter(Boolean);
}
