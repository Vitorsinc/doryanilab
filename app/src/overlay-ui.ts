import { tx } from './i18n';
/**
 * Lógica pura de navegación por pestañas e iconos SVG del overlay.
 * Permite organizar Waystones, equipo y ajustes sin scroll vertical excesivo.
 */

export type TabOverlay = 'mapa' | 'trade' | 'mejora';
export type TabAjustesOverlay = 'general' | 'trade' | 'lectura' | 'mapas' | 'atajos';

export interface ContextoTabsOverlay {
  esUnMapa: boolean;
  tieneMejora: boolean;
}

/** Pestaña inicial al copiar un item: los mapas abren directo en «Mapa»; el resto en «Trade». */
export function tabInicialOverlay(esUnMapa: boolean): TabOverlay {
  return esUnMapa ? 'mapa' : 'trade';
}

/** Pestañas visibles para el item actual; si solo hay una ('trade') y sin acceso directo, no se muestra la barra. */
export function tabsDisponiblesOverlay(ctx: ContextoTabsOverlay): TabOverlay[] {
  if (ctx.esUnMapa) return ['mapa', 'trade'];
  const lista: TabOverlay[] = ['trade'];
  if (ctx.tieneMejora) lista.push('mejora');
  return lista;
}

/** Mantiene la pestaña elegida si sigue disponible para el item actual; si no, vuelve a la inicial. */
export function resolverTabOverlay(actual: TabOverlay, disponibles: readonly TabOverlay[]): TabOverlay {
  if (disponibles.includes(actual)) return actual;
  return disponibles[0] ?? 'trade';
}

/** Símbolo compacto para el badge de veredicto en la pestaña Upgrade del overlay. */
export function simboloVeredictoOverlay(veredicto: string): string {
  switch (veredicto) {
    case 'mejora': return '▲';
    case 'empeora': return '▼';
    case 'mixto': return '±';
    default: return '=';
  }
}

/** En los únicos los mods empiezan desmarcados para buscar todas las ofertas del único y filtrar rolls a mano. */
export function ajustarFiltrosUnico<T extends { activo: boolean }>(filtros: readonly T[], esUnico: boolean): T[] {
  if (!esUnico) return [...filtros];
  return filtros.map((f) => ({ ...f, activo: false }));
}

/** Código compacto estilo PoE Overlay para la columna izquierda: P1, S3, T4, P, S… */
export function etiquetaAfijoTier(afijo?: 'prefix' | 'suffix', tier?: number): string {
  const letra = afijo === 'prefix' ? 'P' : afijo === 'suffix' ? 'S' : '';
  if (letra && tier !== undefined) return `${letra}${tier}`;
  if (tier !== undefined) return `T${tier}`;
  return letra;
}

export const TABS_AJUSTES_OVERLAY: ReadonlyArray<{ id: TabAjustesOverlay; etiqueta: string }> = [
  { id: 'general', etiqueta: 'General' },
  { id: 'trade', etiqueta: 'Trade' },
  { id: 'lectura', etiqueta: tx('Lectura') },
  { id: 'mapas', etiqueta: tx('Mapas') },
  { id: 'atajos', etiqueta: tx('Atajos') },
];

export const ICO_OV_PRINCIPAL =
  '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 4v16" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';

export const ICO_OV_FIJAR =
  '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M14 4l6 6-2 2-2-1-4 4v4l-2 1v-5l-4-4-1-2 2-2 1 1 4-4-1-2 3-2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';

export const ICO_OV_AJUSTES =
  '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

export const ICO_OV_CERRAR =
  '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
