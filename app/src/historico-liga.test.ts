import { describe, expect, it } from 'vitest';
import { HistoricoLiga } from './historico-liga';
import { Divisas, type PrecioNinja } from './ninja';
import type { Peticion } from './red';

const HOY = '2026-12-24';
const dia = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;
const serie = (f: (n: number) => number) => ({
  BaseCurrencyApiId: 'exalted',
  DailyStats: Array.from({ length: 12 }, (_, i) => ({ Time: dia(13 + i), Average: f(13 + i) })),
});
const ITEMS = [
  { ItemId: 1, Text: 'Divine Orb', BaseItemTypeId: 'm/div' },
  { ItemId: 2, Text: 'Mirror of Kalandra', BaseItemTypeId: 'm/mir' },
  { ItemId: 3, Text: 'Hateforge Moulded Mitts', BaseItemTypeId: null },
];

function crear(fallos = 0) {
  const urls: string[] = [];
  const http: Peticion = async (_m, url) => {
    urls.push(url);
    if (fallos-- > 0) return { estado: 503, cuerpo: null, cache: false };
    const cuerpo = url.endsWith('/Items') ? ITEMS : url.includes('/Items/1/') ? serie((n) => n * 10) : serie((n) => n * 1000);
    return { estado: 200, cuerpo, cache: false };
  };
  const divisas = new Divisas();
  divisas.tasas.set('exalted', 300);
  return { h: new HistoricoLiga(http, 'HC Liga X'), urls, divisas };
}
const precio = (nombre: string, valor: number, ofertas?: number) => ({ nombre, tipo: 'Currency', valor, ofertas, enlace: '' }) as PrecioNinja;

describe('HistoricoLiga', () => {
  it('pasa cada día a divine con el cambio de ese día y acaba en el precio de ahora', async () => {
    const { h, urls, divisas } = crear();
    const p = await h.puntos(precio('Mirror of Kalandra', 120), 'divine', divisas, HOY);
    expect(p).toHaveLength(12);
    expect(p[0]).toEqual({ dia: '2026-12-13', total: 100 });
    expect(p.at(-1)).toEqual({ dia: HOY, total: 120 });
    expect(urls[0]).toBe('https://api.poe2scout.com/poe2/Leagues/HC%20Liga%20X/Items');
  });

  it('deja en exalted lo que se enseña en exalted y no repite consultas', async () => {
    const { h, urls, divisas } = crear();
    const p = await h.puntos(precio('Divine Orb', 1), 'exalted', divisas, HOY);
    expect(p[0].total).toBe(130);
    expect(p.at(-1)!.total).toBe(300);
    await h.puntos(precio('Divine Orb', 1), 'exalted', divisas, HOY);
    expect(urls).toHaveLength(2);
  });

  it('no pide nada para los únicos ni para el propio Exalted, y sin id queda vacío', async () => {
    const { h, urls, divisas } = crear();
    expect(await h.puntos(precio('Hateforge', 1, 50), 'divine', divisas, HOY)).toEqual([]);
    expect(await h.puntos(precio('Exalted Orb', 0.003), 'exalted', divisas, HOY)).toEqual([]);
    expect(urls).toHaveLength(0);
    expect(await h.puntos(precio('Desconocido', 1), 'exalted', divisas, HOY)).toEqual([]);
  });

  it('tras un fallo se puede volver a pedir', async () => {
    const { h, divisas } = crear(1);
    await expect(h.puntos(precio('Divine Orb', 1), 'exalted', divisas, HOY)).rejects.toThrow('503');
    expect(await h.puntos(precio('Divine Orb', 1), 'exalted', divisas, HOY)).toHaveLength(12);
  });
});
