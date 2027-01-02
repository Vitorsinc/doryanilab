import { describe, expect, it } from 'vitest';
import {
  cargarPreciosEconomia,
  cargarUnicosEconomia,
  categoriaNinjaDeEconomia,
  divergenciaMercados,
  parsearPreciosEconomia,
  slugLigaEconomia,
} from './poe2economy';
import type { Peticion } from './red';

describe('poe2economy', () => {
  it('genera el slug de liga correctamente', () => {
    expect(slugLigaEconomia('Conquerors of Wraeclast')).toBe('conquerors-of-wraeclast');
    expect(slugLigaEconomia('HC Conquerors of Wraeclast')).toBe('hc-conquerors-of-wraeclast');
    expect(slugLigaEconomia('Standard')).toBe('standard');
  });

  it('traduce categorías de poe2economy a tipos de poe.ninja', () => {
    expect(categoriaNinjaDeEconomia('currency')).toBe('Currency');
    expect(categoriaNinjaDeEconomia('omens')).toBe('Ritual');
    expect(categoriaNinjaDeEconomia('soul-cores')).toBe('SoulCores');
    expect(categoriaNinjaDeEconomia('liquid-emotions')).toBe('Delirium');
    expect(categoriaNinjaDeEconomia('precursor-tablets')).toBe('PrecursorTablets');
    expect(categoriaNinjaDeEconomia('unique-tablets')).toBe('UniqueTablets');
    expect(categoriaNinjaDeEconomia('desconocida')).toBe('Currency');
  });

  it('parsea prices.json con mercados, rango 24h y liquidez', () => {
    const mapa = parsearPreciosEconomia({
      items: [
        {
          id: 'gcp',
          name: "Gemcutter's Prism",
          category: 'currency',
          divine: 0.012,
          exalted: 4.1,
          chaos: 0.16,
          change24h: 3.5,
          change7d: 29.3,
          range24h: [0.014, 0.010],
          volume: 87147,
          thinMarket: false,
          updatedAt: '2026-12-30T12:00:00.000Z',
          url: 'https://poe2economy.com/economy/gcp/',
          markets: [
            { currency: 'divine', price: 0.015, divine: 0.015, traded24h: 1000, fewTrades: false },
            { currency: 'exalted', price: 3.7, divine: 0.010, traded24h: 2000, fewTrades: false },
          ],
        },
        {
          id: 'raro',
          name: 'Mark of Silas',
          category: 'currency',
          divine: 128,
          change24h: null,
          change7d: null,
          range24h: null,
          volume: 1,
          thinMarket: true,
          updatedAt: '2026-12-18T13:00:00.000Z',
          markets: [],
        },
      ],
    });
    const gcp = mapa.get("gemcutter's prism");
    expect(gcp).toBeDefined();
    expect(gcp?.change24h).toBe(3.5);
    expect(gcp?.range24h).toEqual([0.010, 0.014]);
    expect(gcp?.markets).toHaveLength(2);
    expect(divergenciaMercados(gcp!.markets)).toBeCloseTo(1.5, 4);
    expect(mapa.get('mark of silas')?.thinMarket).toBe(true);
  });

  it('devuelve null si la petición falla o no devuelve 200', async () => {
    const http: Peticion = async () => ({ estado: 503, cuerpo: null, cache: false });
    expect(await cargarPreciosEconomia(http, 'Standard')).toBeNull();
    expect(await cargarUnicosEconomia(http, 'Standard')).toBeNull();
  });

  it('carga uniques.json con precursor-tablets y listings', async () => {
    const http: Peticion = async (_m, url) => {
      expect(url).toContain('/conquerors-of-wraeclast/uniques.json');
      return {
        estado: 200,
        cache: false,
        cuerpo: {
          items: [
            {
              id: 'temple-tablet',
              name: 'Temple Tablet',
              category: 'precursor-tablets',
              divine: 0.0771,
              change24h: 68.8,
              change7d: 21,
              listings: 14574,
              thinMarket: false,
              updatedAt: '2027-01-01T00:00:00.000Z',
              url: 'https://poe2economy.com/economy/temple-tablet/?league=conquerors-of-wraeclast',
            },
          ],
        },
      };
    };
    const mapa = await cargarUnicosEconomia(http, 'Conquerors of Wraeclast');
    const temple = mapa?.get('temple tablet');
    expect(temple?.category).toBe('precursor-tablets');
    expect(temple?.listings).toBe(14574);
    expect(temple?.change24h).toBe(68.8);
  });
});
