import { describe, expect, it } from 'vitest';
import { baseConocida, iconoBase } from './iconos-bases';

describe('iconoBase', () => {
  it('da el icono de una base conocida', () => {
    expect(iconoBase('Sapphire Ring')).toBe('https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/SapphireRing.webp');
    expect(iconoBase('Dueling Wand')).toContain('/Wands/Basetypes/Wand13.webp');
  });
  it('encuentra la base dentro del nombre de un mágico', () => {
    expect(baseConocida('', 'Ruby Ring of Kindling')).toBe('Ruby Ring');
    expect(baseConocida('Rings', 'Glowing Ruby Ring of the Lynx')).toBe('Ruby Ring');
  });
  it('no inventa iconos', () => {
    expect(iconoBase('Cosa Rara', 'Nada')).toBeUndefined();
  });
});
