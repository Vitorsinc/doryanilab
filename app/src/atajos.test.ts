import { describe, expect, it } from 'vitest';
import { comboDeEvento, formatearAtajo, leerAtajos, validarAtajos } from './atajos';

const ev = (code: string, m: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}) =>
  ({ code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...m });

describe('atajos', () => {
  it('convierte un keydown en el formato del núcleo', () => {
    expect(comboDeEvento(ev('KeyD', { ctrlKey: true, altKey: true }))).toBe('Ctrl+Alt+KeyD');
    expect(comboDeEvento(ev('Escape'))).toBe('Escape');
    expect(comboDeEvento(ev('ShiftLeft', { shiftKey: true }))).toBeUndefined();
  });
  it('formatea para la interfaz', () => {
    expect(formatearAtajo('Ctrl+Alt+KeyD')).toBe('Ctrl+Alt+D');
    expect(formatearAtajo('Escape')).toBe('Esc');
    expect(formatearAtajo('Shift+Digit3')).toBe('Shift+3');
    expect(formatearAtajo('')).toBe('Sin atajo');
  });
  it('valida duplicados y Ctrl+C', () => {
    expect(validarAtajos({ atajoCerrar: 'Escape', atajoPrincipal: 'Escape', atajoUltimo: '' })).toMatch(/mismo/);
    expect(validarAtajos({ atajoCerrar: 'Escape', atajoPrincipal: 'Ctrl+KeyC', atajoUltimo: '' })).toMatch(/Ctrl\+C/);
    expect(validarAtajos({ atajoCerrar: 'Escape', atajoPrincipal: 'Alt+KeyD', atajoUltimo: '' })).toBeUndefined();
  });
  it('lee con valores por defecto', () => {
    expect(leerAtajos({})).toEqual({ atajoCerrar: 'Escape', atajoPrincipal: '', atajoUltimo: '' });
    expect(leerAtajos({ atajoPrincipal: 'Alt+KeyD' }).atajoPrincipal).toBe('Alt+KeyD');
  });
});
