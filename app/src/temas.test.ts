import { describe, expect, it } from 'vitest';
import {
  CLAVE_TEMA,
  TEMA_POR_DEFECTO,
  TEMAS,
  definicionTema,
  esTema,
  leerTema,
  renderSelectorTemas,
} from './temas';

describe('temas de la aplicación', () => {
  it('incluye el tema clásico de PoE2 más temas oscuros y claros modernos', () => {
    expect(TEMA_POR_DEFECTO).toBe('doryani');
    expect(TEMAS.some((t) => t.id === 'poe2' && t.modo === 'oscuro')).toBe(true);
    expect(TEMAS.filter((t) => t.modo === 'oscuro').length).toBeGreaterThanOrEqual(4);
    expect(TEMAS.filter((t) => t.modo === 'claro').length).toBeGreaterThanOrEqual(2);
  });

  it('valida ids de tema y devuelve el por defecto si el valor guardado es inválido', () => {
    expect(esTema('poe2')).toBe(true);
    expect(esTema('obsidiana')).toBe(true);
    expect(esTema('doryani')).toBe(true);
    expect(esTema('papel')).toBe(true);
    expect(esTema('inventado')).toBe(false);
    expect(esTema(null)).toBe(false);

    const sinValor = { getItem: () => null };
    const invalido = { getItem: () => 'otro' };
    const valido = { getItem: (k: string) => (k === CLAVE_TEMA ? 'pergamino' : null) };
    expect(leerTema(sinValor)).toBe(TEMA_POR_DEFECTO);
    expect(leerTema(invalido)).toBe(TEMA_POR_DEFECTO);
    expect(leerTema(valido)).toBe('pergamino');
    // Quien eligió el clásico lo conserva aunque ya no sea el predeterminado.
    expect(leerTema({ getItem: () => 'poe2' })).toBe('poe2');
  });

  it('devuelve definición con modo y muestras para cada tema', () => {
    for (const t of TEMAS) {
      const d = definicionTema(t.id);
      expect(d.id).toBe(t.id);
      expect(d.muestras).toHaveLength(4);
    }
  });

  it('renderiza tarjetas de selector marcando exactamente el tema activo', () => {
    const html = renderSelectorTemas('papel');
    expect(html).toContain('data-tema-id="papel" aria-pressed="true"');
    expect(html).toContain('class="tema-card is-active" data-tema-id="papel"');
    expect(html).toContain('data-tema-id="poe2" aria-pressed="false"');
    expect((html.match(/aria-pressed="true"/g) ?? []).length).toBe(1);
    expect((html.match(/data-tema-id="/g) ?? []).length).toBe(TEMAS.length);
  });
});
