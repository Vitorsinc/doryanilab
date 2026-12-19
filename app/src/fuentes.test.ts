import { describe, expect, it } from 'vitest';
import { FUENTE_POR_DEFECTO, leerFuente } from './fuentes';

describe('fuente de la interfaz', () => {
  it('lee la guardada y cae a la de por defecto (Exo 2) si no es válida', () => {
    expect(leerFuente({ getItem: () => 'inter' })).toBe('inter');
    expect(leerFuente({ getItem: () => 'comic-sans' })).toBe(FUENTE_POR_DEFECTO);
    expect(leerFuente({ getItem: () => null })).toBe('exo');
  });
});
