import { describe, expect, it } from 'vitest';
import { alternarPreciosOcultos, leerPreciosOcultos } from './precios-ocultos';

function almacen(inicial?: string) {
  let v = inicial ?? null;
  return { getItem: () => v, setItem: (_: string, n: string) => { v = n; } };
}

describe('precios ocultos del stash', () => {
  it('cada pestaña se oculta y se enseña por separado y se recuerda', () => {
    const a = almacen();
    expect([...alternarPreciosOcultos('currency', a)]).toEqual(['currency']);
    expect([...alternarPreciosOcultos('essence', a)]).toEqual(['currency', 'essence']);
    expect([...alternarPreciosOcultos('currency', a)]).toEqual(['essence']);
    expect([...leerPreciosOcultos(a)]).toEqual(['essence']);
  });

  it('con datos dañados o sin almacenamiento, no hay nada oculto', () => {
    expect(leerPreciosOcultos(almacen('{')).size).toBe(0);
    expect(leerPreciosOcultos(almacen('{"a":1}')).size).toBe(0);
    const lleno = { getItem: () => null, setItem: () => { throw new Error('lleno'); } };
    expect([...alternarPreciosOcultos('currency', lleno)]).toEqual(['currency']);
  });
});
