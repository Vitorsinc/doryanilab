import { describe, expect, it } from 'vitest';
import type { ModGuia } from './comparar-guia';
import { Trade } from './trade';
import { enlaceTradeGuia } from './trade-guia';

const trade = new Trade(async () => ({ estado: 200, cuerpo: '' }) as never, 'Liga');
trade.indexarStats({ result: [{ id: 'explicit', entries: [
  { id: 'explicit.vida', text: '# to maximum Life', type: 'explicit' },
  { id: 'explicit.nivel', text: '# to Level of all Melee Skills', type: 'explicit' },
  { id: 'explicit.vel', text: '#% increased Attack Speed', type: 'explicit' },
  { id: 'explicit.vel_local', text: '#% increased Attack Speed (Local)', type: 'explicit' },
] }] });
trade.cargarStats = async () => {};
const mods = (...t: string[]): ModGuia[] => t.map((texto) => ({ texto, estado: 'falta' }));
const consulta = async (p: Parameters<typeof enlaceTradeGuia>[1]) =>
  JSON.parse(new URL((await enlaceTradeGuia(trade, p, { estado: 'securable', tolerancia: 0.1 }))!).searchParams.get('q')!).query;

describe('enlaceTradeGuia', () => {
  it('busca un único por su nombre', async () => {
    expect(await consulta({ unico: 'Wake of Destruction', mods: [] })).toEqual({ status: { option: 'securable' }, name: 'Wake of Destruction' });
  });

  it('busca una rara por el tipo de pieza y sus mods, no por la base de la guía', async () => {
    const q = await consulta({ base: 'Corroded Longsword', mods: mods('+160 to maximum Life', '11% increased Attack Speed', '+2 to Level of all Melee Skills') });
    expect(q.type).toBeUndefined();
    expect(q.filters.type_filters.filters.category).toEqual({ option: 'weapon.twosword' });
    expect(JSON.stringify(q.stats)).toContain('"explicit.vida","value":{"min":144}');
    expect(JSON.stringify(q.stats)).toContain('"explicit.nivel","value":{"min":2}');
    expect(JSON.stringify(q.stats)).toContain('explicit.vel_local');
  });

  it('busca los frascos por su base', async () => {
    const q = await consulta({ base: 'Ultimate Life Flask', mods: [] });
    expect(q.type).toBe('Ultimate Life Flask');
    expect(q.filters.type_filters.filters.category).toBeUndefined();
  });
});
