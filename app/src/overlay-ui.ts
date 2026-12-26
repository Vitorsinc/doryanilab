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
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M10 14L20 4"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';

export const ICO_OV_FIJAR =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';

export const ICO_OV_AJUSTES =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';

export const ICO_OV_CERRAR =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
