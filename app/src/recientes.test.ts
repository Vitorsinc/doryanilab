import { expect, it } from 'vitest';
import { BusquedasRecientes, sinRepetirBusquedas } from './trade';

const r = (total: number) => ({ total, ofertas: [], enlace: '' });

it('reutiliza una búsqueda igual durante 5 minutos, sin renovar su hora', () => {
  const b = new BusquedasRecientes();
  b.guardar('a', r(1), false, 0);
  expect(b.leer('a', 299_000)?.total).toBe(1);
  b.guardar('a', r(1), true, 299_000);
  expect(b.leer('a', 301_000)).toBeUndefined();
  expect(b.leer('b', 0)).toBeUndefined();
});

it('tira las más antiguas al llenarse', () => {
  const b = new BusquedasRecientes(1000, 2);
  ['a', 'b', 'c'].forEach((k, i) => b.guardar(k, r(i), false, 0));
  expect(b.leer('a', 0)).toBeUndefined();
  expect(b.leer('c', 0)?.total).toBe(2);
});

it('no repite una búsqueda igual, salvo si cambia algo o falló', async () => {
  let n = 0;
  const trade = {
    liga: 'X',
    buscar: async () => {
      if (++n === 1) throw new Error('Límite');
      return r(n);
    },
  };
  const t = sinRepetirBusquedas(trade, new BusquedasRecientes());
  await expect(t.buscar({ a: 1 }, 20, undefined, true)).rejects.toThrow('Límite');
  expect((await t.buscar({ a: 1 }, 20, undefined, true)).total).toBe(2);
  expect((await t.buscar({ a: 1 }, 20, undefined, true)).total).toBe(2);
  expect((await t.buscar({ a: 1 }, 20, undefined, false)).total).toBe(3);
  expect((await t.buscar({ a: 2 }, 20, undefined, true)).total).toBe(4);
});
