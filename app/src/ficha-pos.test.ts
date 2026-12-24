import { describe, expect, it } from 'vitest';
import { topeFicha } from './ficha-pos';

describe('altura de la ficha del ojo', () => {
  it('va a la altura del panel si cabe', () => expect(topeFicha(100, 400, 1080)).toBe(106));
  it('sube lo justo para verse entera', () => expect(topeFicha(800, 400, 1080)).toBe(674));
  it('no se sale por arriba aunque no quepa', () => expect(topeFicha(100, 1200, 1080)).toBe(6));
});
