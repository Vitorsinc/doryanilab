import { describe, expect, it } from 'vitest';
import { parsearItem } from './item';
import { Ninja } from './ninja';
import { resumirOfertas, valorar } from './precio';
import type { Peticion } from './red';
import { Trade } from './trade';
import { ANILLO_RARO, EXALTED, UNICO } from './test/ejemplos';

// Respuestas con la forma documentada en https://poe.ninja/docs/api (lines + core).
const exchangeCurrency = {
  core: {
    primary: 'divine', secondary: 'exalted', rates: { exalted: 400, chaos: 30 },
    items: [{ id: 'divine', name: 'Divine Orb' }, { id: 'exalted', name: 'Exalted Orb', detailsId: 'exalted-orb' }],
  },
  lines: [{ id: 'divine', primaryValue: 1 }, { id: 'exalted', primaryValue: 0.0025, volumePrimaryValue: 900 }],
};
const unicos = {
  lines: [
    { name: 'Tabula Rasa', baseType: 'Simple Robe', primaryValue: 0.5, listingCount: 40 },
    { name: 'Tabula Rasa', baseType: 'Simple Robe', primaryValue: 3, listingCount: 2, corrupted: true },
  ],
};

function falsa(llamadas: string[]): Peticion {
  return async (_m, url) => {
    llamadas.push(url);
    if (url.includes('exchange/current') && url.includes('type=Currency')) return { estado: 200, cuerpo: exchangeCurrency, cache: false };
    if (url.includes('type=UniqueArmours')) return { estado: 200, cuerpo: unicos, cache: false };
    return { estado: 404, cuerpo: null, cache: false };
  };
}

describe('valorar', () => {
  it('pone precio a currency con poe.ninja y multiplica la pila', async () => {
    const ninja = new Ninja(falsa([]), 'Liga');
    const v = await valorar(parsearItem(EXALTED)!, ninja);
    expect(v.tipo).toBe('exchange');
    if (v.tipo !== 'exchange') return;
    expect(v.precio.valor).toBe(0.0025);
    expect(v.total).toBeCloseTo(3.085);
    expect(ninja.divisas.formatear(v.precio.valor)).toBe('1 ex');
    expect(ninja.divisas.formatear(v.total!)).toBe('3,08 div');
  });

  it('pone precio a únicos con la variante más ofertada primero', async () => {
    const v = await valorar(parsearItem(UNICO)!, new Ninja(falsa([]), 'Liga'));
    expect(v.tipo).toBe('unico');
    if (v.tipo === 'unico') expect(v.variantes.map((x) => x.valor)).toEqual([0.5, 3]);
  });

  it('manda los raros al trade', async () => {
    const llamadas: string[] = [];
    expect((await valorar(parsearItem(ANILLO_RARO)!, new Ninja(falsa(llamadas), 'Liga'))).tipo).toBe('trade');
    expect(llamadas).toHaveLength(0);
  });
});

describe('Trade', () => {
  const stats = {
    result: [
      { id: 'explicit', entries: [
        { id: 'explicit.stat_life', text: '+# to maximum Life', type: 'explicit' },
        { id: 'explicit.stat_fire', text: '+#% to Fire Resistance', type: 'explicit' },
        { id: 'explicit.stat_adds', text: 'Adds # to # Physical Damage to Attacks', type: 'explicit' },
        { id: 'explicit.stat_mana', text: '#% increased Mana Cost of Skills', type: 'explicit' },
        { id: 'explicit.stat_es', text: '+# to maximum Energy Shield', type: 'explicit' },
        { id: 'explicit.stat_es_local', text: '+# to maximum Energy Shield (Local)', type: 'explicit' },
      ] },
      { id: 'implicit', entries: [{ id: 'implicit.stat_cold', text: '+#% to Cold Resistance', type: 'implicit' }] },
    ],
  };

  it('empareja mods con estadísticas y construye la consulta', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats(stats);
    const item = parsearItem(ANILLO_RARO)!;
    const f = t.filtros(item, 0.1);
    expect(f.map((x) => [x.statId, x.min, x.activo])).toEqual([
      ['implicit.stat_cold', 18, false],
      ['explicit.stat_life', 46, true],
      ['explicit.stat_fire', 13, true],
      ['explicit.stat_adds', 4, true],
      ['explicit.stat_mana', undefined, true],
    ]);
    const c = t.consulta(item, f, { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
    expect(c.query.stats[0].filters).toHaveLength(4);
    expect(c.query.filters.type_filters.filters).toEqual({ rarity: { option: 'nonunique' }, category: { option: 'accessory.ring' } });
    expect(c.query.type).toBeUndefined();
  });

  it('elige la versión local en armaduras', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats(stats);
    const mod = { texto: '+40 to maximum Energy Shield', tipo: 'explicit' as const, valores: [40] };
    expect(t.emparejar(mod, 'Helmets')?.stat.id).toBe('explicit.stat_es_local');
    expect(t.emparejar(mod, 'Rings')?.stat.id).toBe('explicit.stat_es');
  });

  it('busca y lee las ofertas', async () => {
    const http: Peticion = async (m, url) => {
      if (m === 'POST') return { estado: 200, cuerpo: { id: 'abc', result: ['h1', 'h2'], total: 2 }, cache: false };
      expect(url).toContain('/fetch/h1,h2?query=abc');
      return { estado: 200, cuerpo: { result: [{ listing: { price: { amount: 2, currency: 'exalted' } } }, { listing: {} }] }, cache: false };
    };
    const r = await new Trade(http, 'Mi Liga').buscar({});
    expect(r).toEqual({ total: 2, ofertas: [{ cantidad: 2, divisa: 'exalted', vendedor: undefined, hace: undefined }], enlace: 'https://www.pathofexile.com/trade2/search/poe2/Mi%20Liga/abc' });
  });
});

describe('resumirOfertas', () => {
  it('convierte a la primaria y estima con la mediana de las más baratas', async () => {
    const ninja = new Ninja(falsa([]), 'Liga');
    await ninja.cargarDivisas();
    const r = resumirOfertas(
      [
        { cantidad: 1, divisa: 'divine' },
        { cantidad: 200, divisa: 'exalted' },
        { cantidad: 100, divisa: 'exalted' },
        { cantidad: 3, divisa: 'mirror' },
      ],
      ninja.divisas,
    );
    expect(r.valores).toEqual([0.25, 0.5, 1]);
    expect(r.estimado).toBe(0.5);
    expect(r.confianza).toBe('media');
  });
});
