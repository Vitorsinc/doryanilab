import { describe, expect, it, vi } from 'vitest';
import { consultaGuiaElegida, modsDeGuia, type FilaFiltroTradeGuia } from '../trade-guia';
import { alternarClave, clavesExcluidas } from './buscar-guia';
import { Trade } from '../trade';

const fila = (grupo: FilaFiltroTradeGuia['grupo'], texto: string, statId: string | undefined, min?: number): FilaFiltroTradeGuia => ({
  grupo, etiqueta: texto, clave: `mod:${texto}`,
  filtro: { mod: { texto, tipo: 'explicit', valores: [] }, statId, statTexto: texto, min, activo: true },
});

describe('búsqueda de una pieza de la guía', () => {
  const mods = modsDeGuia({ filas: [
    fila('explicito', '# to maximum Life', 'vida', 202),
    fila('explicito', '#% to Cold Resistance', 'frio', 32),
    fila('runa', 'Bonded: # to maximum Mana', 'mana'),
    fila('explicito', 'Sin filtro', undefined),
  ] });

  it('parte de los explícitos que el trade puede filtrar, con sus mínimos', () => {
    expect(mods.map((m) => [m.texto, m.min, m.ids])).toEqual([
      ['# to maximum Life', 202, ['vida']],
      ['#% to Cold Resistance', 32, ['frio']],
    ]);
  });

  it('tachar en la ficha y quitar de la lista van a la par', () => {
    const todo = { con: mods, sin: [] };
    expect(clavesExcluidas(mods, todo).size).toBe(0);
    const sinVida = alternarClave(mods, todo, mods[0].clave!, false);
    expect([...clavesExcluidas(mods, sinVida)]).toEqual([mods[0].clave]);
    const quitado = { con: mods.slice(1), sin: [] };
    expect([...clavesExcluidas(mods, quitado)]).toEqual([mods[0].clave]);
    expect(alternarClave(mods, quitado, mods[0].clave!, true).con).toHaveLength(2);
  });

  it('la consulta lleva los mods activos, los evitados y el precio', () => {
    const consulta = vi.fn((..._a: Parameters<Trade['consulta']>) => ({ query: { status: { option: 'any' }, stats: [], filters: {} }, sort: { price: 'asc' } }));
    const r = consultaGuiaElegida(
      { consulta, idsDeModConTipo: () => ['x'] } as unknown as Trade,
      { item: {} as never, modoInicial: 'categoria' },
      { conMods: [mods[0], { ...mods[1], desactivado: true }], sinMods: [{ texto: 'otro' }], estado: 'any', precio: { max: 5, option: 'divine' } },
    );
    expect(r.filtros.map((f) => [f.statId, f.min])).toEqual([['vida', 202]]);
    expect(consulta.mock.calls[0][1].map((f) => [f.statId, Boolean(f.excluir)])).toEqual([['vida', false], ['x', true]]);
    expect(r.consulta.query.filters).toEqual({ trade_filters: { filters: { price: { max: 5, option: 'divine' } } } });
  });
});
