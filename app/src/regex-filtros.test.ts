import { describe, expect, it } from 'vitest';
import {
  construirRegexPatrones,
  construirRegexReliquias,
  construirRegexStash,
  construirRegexVendedores,
  partirTerminos,
  regexEnteroMinimo,
} from './regex-filtros';

describe('regex-filtros', () => {
  it('construye regex de vendedores y divide en bloques si supera el límite', () => {
    const corto = construirRegexVendedores(['vend-ms', 'vend-lvl'], 250);
    expect(corto.texto).toBe('"movement speed|level of all"');
    expect(corto.bloques).toHaveLength(1);
    expect(corto.incluidos).toBe(2);
    expect(corto.omitidos).toBe(0);

    const dividido = construirRegexVendedores(
      ['vend-ms', 'vend-lvl', 'vend-spirit', 'vend-rarity', 'vend-life'],
      40,
    );
    expect(dividido.bloques.length).toBeGreaterThan(1);
    for (const b of dividido.bloques) expect(b.length).toBeLessThanOrEqual(40);
  });

  it('construye regex de reliquias', () => {
    const res = construirRegexReliquias(['rel-honour-res', 'rel-merchant'], 250);
    expect(res.texto).toBe('"honour res|additional choice"');
    expect(res.incluidos).toBe(2);
  });

  it('genera regex de entero mínimo exacta', () => {
    const rx82 = new RegExp(`^${regexEnteroMinimo(82)}$`);
    expect(rx82.test('81')).toBe(false);
    expect(rx82.test('82')).toBe(true);
    expect(rx82.test('89')).toBe(true);
    expect(rx82.test('90')).toBe(true);
    expect(rx82.test('100')).toBe(true);

    const rx80 = new RegExp(`^${regexEnteroMinimo(80)}$`);
    expect(rx80.test('79')).toBe(false);
    expect(rx80.test('80')).toBe(true);
    expect(rx80.test('99')).toBe(true);
  });

  it('construye regex combinada de stash con incluir y excluir', () => {
    const res = construirRegexStash(
      {
        rarezas: ['rare', 'unique'],
        ilvlMin: 82,
        calidad: true,
        huecos: false,
        corrupto: 'no',
        fracturado: true,
        incluir: 'spirit, movement speed',
        excluir: 'light radius',
      },
      250,
    );
    expect(res.texto).toContain('"rarity: (rare|unique)"');
    expect(res.texto).toContain('"item level: (8[2-9]|9\\d|100)"');
    expect(res.texto).toContain('quality:');
    expect(res.texto).toContain('!corrupted');
    expect(res.texto).toContain('fractured');
    expect(res.texto).toContain('"spirit|movement speed"');
    expect(res.texto).toContain('!"light radius"');
    expect(res.excede).toBe(false);
  });

  it('parte términos limpiando comillas y vacíos', () => {
    expect(partirTerminos(' "spirit" , life \n ; mana ')).toEqual(['spirit', 'life', 'mana']);
  });

  it('devuelve vacío si no hay patrones', () => {
    expect(construirRegexPatrones([], 50)).toEqual({ texto: '', bloques: [], incluidos: 0, omitidos: 0 });
  });
});
