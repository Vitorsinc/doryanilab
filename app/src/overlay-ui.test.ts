import { describe, expect, it } from 'vitest';
import {
  ajustarFiltrosUnico,
  etiquetaAfijoTier,
  resolverTabOverlay,
  simboloVeredictoOverlay,
  tabInicialOverlay,
  TABS_AJUSTES_OVERLAY,
  tabsDisponiblesOverlay,
} from './overlay-ui';

describe('overlay-ui: navegación por pestañas', () => {
  it('abre mapas directamente en la pestaña Mapa y el resto en Trade', () => {
    expect(tabInicialOverlay(true)).toBe('mapa');
    expect(tabInicialOverlay(false)).toBe('trade');
  });

  it('calcula las pestañas disponibles según el tipo de item (Price Check / Upgrade o Mapa / Price Check)', () => {
    expect(tabsDisponiblesOverlay({ esUnMapa: true, tieneMejora: false })).toEqual(['mapa', 'trade']);
    expect(tabsDisponiblesOverlay({ esUnMapa: false, tieneMejora: true })).toEqual(['trade', 'mejora']);
    expect(tabsDisponiblesOverlay({ esUnMapa: false, tieneMejora: false })).toEqual(['trade']);
  });

  it('mantiene la pestaña activa si es válida y si no vuelve a la primera disponible', () => {
    expect(resolverTabOverlay('mejora', ['trade', 'mejora'])).toBe('mejora');
    expect(resolverTabOverlay('mejora', ['mapa', 'trade'])).toBe('mapa');
    expect(resolverTabOverlay('mapa', ['trade', 'mejora'])).toBe('trade');
  });

  it('define las 5 subpestañas de Ajustes del overlay en español', () => {
    expect(TABS_AJUSTES_OVERLAY.map((t) => t.id)).toEqual(['general', 'trade', 'lectura', 'mapas', 'atajos']);
  });

  it('mapea veredictos a símbolos compactos (▲ / ▼ / ± / =)', () => {
    expect(simboloVeredictoOverlay('mejora')).toBe('▲');
    expect(simboloVeredictoOverlay('empeora')).toBe('▼');
    expect(simboloVeredictoOverlay('mixto')).toBe('±');
    expect(simboloVeredictoOverlay('igual')).toBe('=');
  });

  it('desmarca por defecto los filtros de mods en únicos y respeta los de raros', () => {
    const filtros = [{ activo: true, id: 'a' }, { activo: false, id: 'b' }];
    expect(ajustarFiltrosUnico(filtros, true).map((f) => f.activo)).toEqual([false, false]);
    expect(ajustarFiltrosUnico(filtros, false).map((f) => f.activo)).toEqual([true, false]);
  });

  it('formatea el código compacto de afijo y tier estilo PoE Overlay (P1, S3, T4)', () => {
    expect(etiquetaAfijoTier('prefix', 1)).toBe('P1');
    expect(etiquetaAfijoTier('suffix', 3)).toBe('S3');
    expect(etiquetaAfijoTier(undefined, 4)).toBe('T4');
    expect(etiquetaAfijoTier('prefix', undefined)).toBe('P');
    expect(etiquetaAfijoTier(undefined, undefined)).toBe('');
  });
});
