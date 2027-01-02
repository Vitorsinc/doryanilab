import { describe, expect, it } from 'vitest';
import { buscarPrecio, consultaParecidos } from './comparar-ofertas';
import { parsearItem } from './item';
import { posicionesRepartidas, Trade } from './trade';

describe('posicionesRepartidas', () => {
  it('con 10 o menos las coge todas y con más, 10 distintas de la más barata a la última', () => {
    expect(posicionesRepartidas(4)).toEqual([0, 1, 2, 3]);
    expect(posicionesRepartidas(100)).toEqual([0, 2, 5, 9, 15, 25, 40, 55, 75, 99]);
    for (let n = 11; n <= 100; n++) {
      const p = posicionesRepartidas(n);
      expect(new Set(p).size).toBe(10);
      expect(p[0]).toBe(0);
      expect(p[9]).toBe(n - 1);
    }
  });
});

/** Un trade de mentira que apunta lo que se le pide. */
function falso(resultados: number, complejo = false) {
  const pedidos: Array<{ metodo: string; url: string; cuerpo?: unknown }> = [];
  const t = new Trade(async (metodo: string, url: string, cuerpo?: unknown) => {
    pedidos.push({ metodo, url, cuerpo });
    const tieneCount = JSON.stringify(cuerpo ?? '').includes('"count"');
    if (metodo === 'POST' && complejo && tieneCount) return { estado: 400, cuerpo: { error: { message: 'Query is too complex' } }, cache: false };
    if (metodo === 'POST') return { estado: 200, cuerpo: { id: 'x', total: resultados, result: Array.from({ length: Math.min(100, resultados) }, (_, i) => `i${i}`) }, cache: false };
    const ids = /fetch\/([^?]+)/.exec(url)![1].split(',');
    return { estado: 200, cuerpo: { result: ids.map((id) => ({ listing: { price: { amount: 1, currency: 'exalted' }, account: { name: id } } })) }, cache: false };
  }, 'Liga');
  return { t, pedidos };
}
const raro = parsearItem('Item Class: Rings\nRarity: Rare\nGrim Turn\nRuby Ring\n--------\nItem Level: 80\n--------\n+100 to maximum Life')!;
const consulta = { query: { stats: [{ type: 'and', filters: ['a', 'b', 'c'].map((id) => ({ id, disabled: false })) }] }, sort: { price: 'asc' as const } };

describe('buscarPrecio', () => {
  it('en Parecidos deja que falte un mod y reparte las ofertas, con una búsqueda y una petición de anuncios', async () => {
    const { t, pedidos } = falso(500);
    const r = await buscarPrecio(t, raro, { consulta: consultaParecidos(consulta), consultaWeb: consultaParecidos(consulta), modo: 'parecido' }, undefined);
    expect(pedidos.map((p) => p.metodo)).toEqual(['POST', 'GET']);
    expect(JSON.stringify(pedidos[0].cuerpo)).toContain('"count"');
    expect(r.ofertas.map((o) => o.vendedor)).toEqual(['i0', 'i2', 'i5', 'i9', 'i15', 'i25', 'i40', 'i55', 'i75', 'i99']);
    expect(r.repartidas).toBe(true);
    expect(decodeURIComponent(r.enlace)).toContain('"count"');
  });

  it('en Rápido busca lo marcado tal cual y enseña las más baratas', async () => {
    const { t, pedidos } = falso(500);
    const r = await buscarPrecio(t, raro, { consulta, consultaWeb: consulta, modo: 'rapido' }, undefined);
    expect(pedidos[0].cuerpo).toEqual(consulta);
    expect(r.ofertas[9].vendedor).toBe('i9');
    expect(r.repartidas).toBeUndefined();
  });

  it('si el trade la ve demasiado compleja, busca con todos los mods', async () => {
    const { t, pedidos } = falso(5, true);
    await buscarPrecio(t, raro, { consulta: consultaParecidos(consulta), consultaWeb: consultaParecidos(consulta), modo: 'parecido' }, undefined);
    expect(pedidos.filter((p) => p.metodo === 'POST').map((p) => JSON.stringify(p.cuerpo).includes('"count"'))).toEqual([true, false]);
  });
});
