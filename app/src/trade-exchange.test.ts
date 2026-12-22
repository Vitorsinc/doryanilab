import { describe, expect, it, vi } from 'vitest';
import { Divisas } from './ninja';
import type { Peticion } from './red';
import { buscarExchange, consultaExchange, entradasExchange, ofertasExchange } from './trade-exchange';

const divisas = new Divisas();
divisas.tasas.set('exalted', 300);
const oferta = (vendedor: string, pago: number, currency: string, recibe: number, stock = 50) => ({
  listing: { account: { name: vendedor }, indexed: '2026-12-22T10:00:00Z', offers: [{ exchange: { currency, amount: pago }, item: { amount: recibe, stock } }] },
});

describe('compra al por mayor', () => {
  it('ordena por el coste real de una unidad, no por la divisa', () => {
    const r = ofertasExchange({ result: {
      a: oferta('caro', 1, 'divine', 10), b: oferta('barato', 20, 'exalted', 1), c: oferta('sin cambio', 1, 'mirror', 1), d: oferta('roto', 0, 'divine', 1),
    } }, divisas);
    expect(r.map((o) => o.vendedor)).toEqual(['barato', 'caro', 'sin cambio']);
    expect(r[1].unidad).toBeCloseTo(0.1);
    expect(r[2].unidad).toBeUndefined();
  });

  it('hace una sola petición y enlaza a la misma búsqueda en la web', async () => {
    const http = vi.fn<Peticion>().mockResolvedValue({ estado: 200, cache: false, cuerpo: { total: 7, result: { a: oferta('x', 2, 'exalted', 1) } } });
    const b = { quiero: 'chaos', pago: ['exalted'], estado: 'online' as const, minimo: 5 };
    const r = await buscarExchange(http, 'Mi Liga', b, divisas);
    expect(http).toHaveBeenCalledTimes(1);
    expect(http).toHaveBeenCalledWith('POST', 'https://www.pathofexile.com/api/trade2/exchange/poe2/Mi%20Liga', consultaExchange(b));
    expect(r.total).toBe(7);
    expect(JSON.parse(new URL(r.enlace).searchParams.get('q')!)).toEqual({ exchange: consultaExchange(b).query });
  });

  it('explica el límite de GGG y acepta una respuesta vacía', async () => {
    const http = vi.fn<Peticion>().mockResolvedValue({ estado: 429, cache: false, cuerpo: {} });
    await expect(buscarExchange(http, 'X', { quiero: 'chaos', pago: ['divine'], estado: 'any' }, divisas)).rejects.toThrow('demasiadas peticiones');
    expect(ofertasExchange({ result: [] }, divisas)).toEqual([]);
    expect(ofertasExchange(null, divisas)).toEqual([]);
  });

  it('lee los objetos de la lista sin los separadores', async () => {
    const http = vi.fn<Peticion>().mockResolvedValue({ estado: 200, cache: true, cuerpo: { result: [{ entries: [{ id: 'chaos', text: 'Chaos Orb' }, { id: 'sep' }] }, {}] } });
    expect(await entradasExchange(http)).toEqual([{ id: 'chaos', texto: 'Chaos Orb' }]);
  });
});
