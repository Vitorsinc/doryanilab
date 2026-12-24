import { describe, expect, it } from 'vitest';
import type { PrecioNinja } from './ninja';
import type { Peticion } from './red';
import { enlaceTradeMercado } from './trade-mercado';

const http: Peticion = async () => ({
  estado: 200, cache: false,
  cuerpo: { result: [{ entries: [{ id: 'annul', text: 'Orb of Annulment' }, { id: 'divine', text: 'Divine Orb' }] }] },
});
const precio = (x: Partial<PrecioNinja>): PrecioNinja => ({ nombre: '', tipo: 'Currency', valor: 1, enlace: '', ...x });
const leer = async (x: Partial<PrecioNinja>, h = http) => {
  const url = new URL(await enlaceTradeMercado(h, 'Mi Liga', precio(x)));
  return { ruta: url.pathname, q: JSON.parse(url.searchParams.get('q')!) };
};

describe('enlace al trade desde Mercado', () => {
  it('lo que se vende al por mayor abre esa página, sin pagar con lo mismo que se compra', async () => {
    const a = await leer({ nombre: 'Orb of Annulment' });
    expect(a.ruta).toBe('/trade2/exchange/poe2/Mi%20Liga');
    expect(a.q.exchange).toMatchObject({ want: ['annul'], have: ['divine', 'exalted'] });
    expect((await leer({ nombre: 'Divine Orb' })).q.exchange.have).toEqual(['exalted']);
  });

  it('un único se busca por nombre y base', async () => {
    const r = await leer({ nombre: 'Makoto', base: 'Cursed Blade', tipo: 'UniqueWeapons' });
    expect(r.ruta).toBe('/trade2/search/poe2/Mi%20Liga');
    expect(r.q.query).toMatchObject({ name: 'Makoto', type: 'Cursed Blade' });
  });

  it('las gemas de linaje y las tablets se buscan como item, con su rareza si se sabe', async () => {
    expect((await leer({ nombre: "Atziri's Communion", tipo: 'LineageSupportGems' })).q.query).toMatchObject({ type: "Atziri's Communion" });
    const t = await leer({ nombre: 'Delirium Tablet', tipo: 'PrecursorTablets', variante: 'Rare' });
    expect(t.q.query.filters.type_filters.filters.rarity.option).toBe('rare');
  });

  it('si no carga la lista del trade, abre la búsqueda de items', async () => {
    const r = await leer({ nombre: 'Orb of Annulment' }, async () => { throw new Error('sin red'); });
    expect(r.q.query.type).toBe('Orb of Annulment');
  });
});
