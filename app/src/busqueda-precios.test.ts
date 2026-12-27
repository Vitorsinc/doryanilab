import { describe, expect, it } from 'vitest';
import { leerBusquedaPrecios, opcionesBusquedaPrecios } from './busqueda-precios';
import { parsearItem } from './item';
import { marcarPorPeso, poolParaPesos } from './pesos';
import { crearFiltrosItem } from './principal/trade-vista';
import { Trade } from './trade';

const MODS = ['+# to maximum Life', '+#% to Fire Resistance', '+#% to Cold Resistance', '+#% to Lightning Resistance', '#% increased Physical Damage', '#% increased Attack Speed', 'Adds # to # Physical Damage'];
const trade = new Trade(async () => { throw new Error('sin red'); }, 'Liga');
trade.indexarStats({ result: [{ id: 'explicit', entries: MODS.map((text, i) => ({ id: `explicit.${i}`, text, type: 'explicit' })) }] });

const ANILLO = 'Item Class: Rings\nRarity: Rare\nPrueba\nSapphire Ring\n--------\nItem Level: 82\n--------\n+80 to maximum Life\n+44% to Fire Resistance\n+43% to Cold Resistance\n+42% to Lightning Resistance';
const ARCO = 'Item Class: Bows\nRarity: Rare\nPrueba\nCrude Bow\n--------\nPhysical Damage: 100-180 (augmented)\nAttacks per Second: 1.40 (augmented)\n--------\nItem Level: 82\n--------\n150% increased Physical Damage\nAdds 20 to 35 Physical Damage\n20% increased Attack Speed';

async function marcados(copia: string, busqueda: 'totales' | 'mods') {
  const item = parsearItem(copia)!;
  const filtros = marcarPorPeso(crearFiltrosItem(trade, item, { tolerancia: 0, modoPrecio: 'rapido' }), item, await poolParaPesos(item), [], busqueda);
  return filtros.filter((f) => f.activo && !f.propiedad?.estado);
}

describe('buscar precios por', () => {
  it('de fábrica, totales; solo «mods» lo cambia', () => {
    const con = (v: string | null) => ({ getItem: () => v });
    expect(leerBusquedaPrecios(con(null))).toBe('totales');
    expect(leerBusquedaPrecios(con('otra'))).toBe('totales');
    expect(leerBusquedaPrecios(con('mods'))).toBe('mods');
    expect(opcionesBusquedaPrecios('mods')).toContain('value="mods" selected');
  });

  it.each([['anillo', ANILLO], ['arco', ARCO]])('con mods sueltos no marca ningún total: %s', async (_, copia) => {
    const sueltos = await marcados(copia, 'mods');
    expect(sueltos.length).toBeGreaterThanOrEqual(2);
    expect(sueltos.some((f) => f.derivado || f.propiedad)).toBe(false);
    expect((await marcados(copia, 'totales')).some((f) => f.derivado || f.propiedad)).toBe(true);
  });
});
