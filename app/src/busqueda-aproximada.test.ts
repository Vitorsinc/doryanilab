import { describe, expect, it, vi } from 'vitest';
import {
  buscarParecidas,
  consultaRelajada,
  modsActivos,
  PASOS_APROXIMADOS,
  similitudOferta,
  type ConsultaTrade,
} from './busqueda-aproximada';
import { puedeBuscarParecidas } from './busqueda-precios';
import type { Item } from './item';
import type { Filtro, Oferta } from './trade';

const mod = (id: string, min = 100, extra: Partial<Filtro> = {}): Filtro => ({
  statId: id,
  min,
  minBase: min,
  activo: true,
  mod: { texto: id, tipo: 'explicit', valores: [min] },
  ...extra,
});

const filtrosBase = [mod('vida'), mod('mana'), mod('fuego')];

const consultaBase = (): ConsultaTrade => ({
  query: {
    status: { option: 'online' },
    stats: [{
      type: 'and',
      filters: filtrosBase.map((f) => ({ id: f.statId!, value: { min: f.min } })),
    }],
  },
  sort: { price: 'asc' },
});

const oferta = (cantidad: number): Oferta => ({ cantidad, divisa: 'exalted' });

describe('búsqueda aproximada', () => {
  it('relaja sin modificar la consulta original y conserva mínimos negativos', () => {
    const original = consultaBase();
    ((original.query.stats as Array<{ filters: Array<{ id: string; value?: { min?: number } }> }>)[0]).filters.push({
      id: 'neg',
      value: { min: -10 },
    });
    const antes = structuredClone(original);
    const c = consultaRelajada(original, [...filtrosBase, mod('neg', -10)], PASOS_APROXIMADOS[1]);
    expect(c.query.stats).toMatchObject([{
      type: 'count',
      value: { min: 3 },
      filters: [
        { id: 'vida', value: { min: 80 } },
        { id: 'mana', value: { min: 80 } },
        { id: 'fuego', value: { min: 80 } },
        { id: 'neg', value: { min: -10 } },
      ],
    }]);
    expect(original).toEqual(antes);
  });

  it('excluye desactivados, propiedades, derivados y deduplica bloques', () => {
    expect(modsActivos([
      { ...mod('a'), bloque: 1 },
      { ...mod('b'), bloque: 1 },
      { ...mod('c'), activo: false },
      { ...mod('d'), propiedad: { grupo: 'equipment_filters', id: 'es' } },
      { ...mod('e'), derivado: 'suma' },
    ])).toHaveLength(1);
  });

  it('puntúa coincidencias, rolls y alternativas', () => {
    expect(similitudOferta(filtrosBase, filtrosBase)).toBe(100);
    expect(similitudOferta(filtrosBase, [])).toBe(0);
    expect(similitudOferta(filtrosBase, [mod('vida', 50), mod('mana', 100)])).toBe(50);
    expect(similitudOferta([mod('a', 100, { statAlternativas: ['a_alt'] })], [mod('a_alt', 100)])).toBe(100);
  });

  it('limita los intentos a tres y para al conseguir 5 ofertas', async () => {
    const buscarVacio = vi.fn(async () => ({ total: 0, ofertas: [], enlace: '' }));
    const resVacio = await buscarParecidas(consultaBase(), filtrosBase, buscarVacio, () => []);
    expect(buscarVacio).toHaveBeenCalledTimes(3);
    expect(resVacio?.intentos).toBe(3);
    expect(resVacio?.aproximada).toBe(true);

    const buscarLleno = vi.fn(async () => ({
      total: 5,
      ofertas: [oferta(1), oferta(2), oferta(3), oferta(4), oferta(5)],
      enlace: 'https://trade',
    }));
    const resLleno = await buscarParecidas(consultaBase(), filtrosBase, buscarLleno, () => filtrosBase);
    expect(buscarLleno).toHaveBeenCalledTimes(1);
    expect(resLleno?.ofertas).toHaveLength(5);
    expect(resLleno?.ofertas[0].similitud).toBe(100);
  });

  it('cancela si deja de estar vigente y no reintenta errores HTTP', async () => {
    const buscarErr = vi.fn().mockRejectedValue(new Error('429'));
    await expect(buscarParecidas(consultaBase(), filtrosBase, buscarErr, () => [])).rejects.toThrow('429');
    expect(buscarErr).toHaveBeenCalledTimes(1);

    let activo = true;
    const buscarCancel = vi.fn(async () => {
      activo = false;
      return { total: 0, ofertas: [], enlace: '' };
    });
    const res = await buscarParecidas(consultaBase(), filtrosBase, buscarCancel, () => [], () => activo);
    expect(res).toBeUndefined();
    expect(buscarCancel).toHaveBeenCalledTimes(1);
  });

  it('reduce mods automáticamente si el trade devuelve Query is too complex', async () => {
    let llamadas = 0;
    const buscar = vi.fn(async (c: ConsultaTrade) => {
      llamadas++;
      const grupo = (c.query.stats as Array<{ filters: unknown[] }>)[0];
      if (grupo.filters.length > 2) throw new Error('HTTP 400 · Query is too complex.');
      return { total: 5, ofertas: [oferta(1), oferta(2), oferta(3), oferta(4), oferta(5)], enlace: 'https://trade' };
    });
    const res = await buscarParecidas(consultaBase(), filtrosBase, buscar, () => filtrosBase);
    expect(llamadas).toBe(2);
    expect(res?.ofertas).toHaveLength(5);
  });

  it('puedeBuscarParecidas solo se activa en raros sin ofertas con >= 2 mods activos', () => {
    const raro = { rareza: 'Rare' } as Item;
    const unico = { rareza: 'Unique' } as Item;
    expect(puedeBuscarParecidas(raro, filtrosBase, { total: 0, ofertas: [], enlace: '' })).toBe(true);
    expect(puedeBuscarParecidas(unico, filtrosBase, { total: 0, ofertas: [], enlace: '' })).toBe(false);
    expect(puedeBuscarParecidas(raro, filtrosBase, { total: 0, ofertas: [], enlace: '', aproximada: true })).toBe(false);
    expect(puedeBuscarParecidas(raro, [mod('vida')], { total: 0, ofertas: [], enlace: '' })).toBe(false);
  });
});
