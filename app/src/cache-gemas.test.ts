import { describe, expect, it } from 'vitest';
import { CacheGemas, VIGENCIA_GEMA_TRADE } from './cache-gemas';

const almacen = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('consultas de gemas guardadas', () => {
  it('siguen ahí tras reiniciar la app, también las que no tenían ofertas', () => {
    const disco = almacen();
    const c = new CacheGemas(disco);
    c.guardar('liga|grim pillars|20', 12, 1000);
    c.guardar('liga|bitter dead|0', null, 1000);
    const otra = new CacheGemas(disco);
    expect(otra.leer('liga|grim pillars|20', 2000)).toBe(12);
    expect(otra.leer('liga|bitter dead|0', 2000)).toBeNull();
    expect(otra.leer('liga|otra|0', 2000)).toBeUndefined();
  });

  it('caducan a la hora, como cambian los precios de poe.ninja', () => {
    const c = new CacheGemas(almacen());
    c.guardar('a', 5, 0);
    expect(VIGENCIA_GEMA_TRADE).toBe(60 * 60_000);
    expect(c.leer('a', VIGENCIA_GEMA_TRADE - 1)).toBe(5);
    expect(c.leer('a', VIGENCIA_GEMA_TRADE)).toBeUndefined();
  });

  it('un almacén roto o lleno no impide consultar', () => {
    const c = new CacheGemas({ getItem: () => '{mal', setItem: () => { throw new Error('lleno'); } });
    c.guardar('a', 5, 0);
    expect(c.leer('a', 1)).toBe(5);
  });
});
