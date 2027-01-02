import { describe, expect, it } from 'vitest';
import { detectarTimelessLocal, queryTradeTimeless, urlTradeTimeless } from './timeless';

describe('timeless', () => {
  it('detecta Heroic Tragedy y Undying Hate desde texto copiado', () => {
    const h = detectarTimelessLocal(
      'Rarity: Unique\nHeroic Tragedy\nTimeless Jewel\n--------\nRemembrancing 4321 songworthy deeds by the line of Vorana',
    );
    expect(h).toEqual({
      tipo: 6,
      joya: 'Heroic Tragedy',
      lider: 'Vorana',
      seed: 4321,
      min: 100,
      max: 8000,
    });

    const u = detectarTimelessLocal(
      'Rarity: Unique\nUndying Hate\nTimeless Jewel\n--------\nGlorifying the defilement of 15420 souls in tribute to Amanamu',
    );
    expect(u).toEqual({
      tipo: 7,
      joya: 'Undying Hate',
      lider: 'Amanamu',
      seed: 15420,
      min: 79,
      max: 30977,
    });
  });

  it('descarta seeds fuera de rango o textos no timeless', () => {
    expect(detectarTimelessLocal('Rarity: Rare\nRuby\n+10% Fire Resistance')).toBeNull();
    expect(
      detectarTimelessLocal('Heroic Tragedy\nRemembrancing 99999 songworthy deeds by the line of Medved'),
    ).toBeNull();
  });

  it('construye query y URL de trade oficial', () => {
    const q = queryTradeTimeless(6, 4321, 'Vorana') as { query: { name: string } };
    expect(q.query.name).toBe('Heroic Tragedy');
    expect(urlTradeTimeless('Dawn of the Hunt', 7)).toContain('Undying%20Hate');
  });
});
