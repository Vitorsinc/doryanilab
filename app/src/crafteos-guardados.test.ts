import { beforeEach, describe, expect, it } from 'vitest';
import { borrarCrafteo, CLAVE_CRAFTEOS, guardarCrafteo, leerCrafteos, renombrarCrafteo } from './crafteos-guardados';
import type { PlanGuardado } from './planificador';

let datos: Record<string, string>;
const storage = { getItem: (k: string) => datos[k] ?? null, setItem: (k: string, v: string) => { datos[k] = v; } };
const plan = (base: string): PlanGuardado => ({ base, clase: 'Rings', objetivos: [{ grupo: 'IncreasedLife', tipo: 'Prefix', tierMin: 2 }], precioBaseEx: 1 });
const nombres = () => leerCrafteos(storage).map((c) => c.nombre);

beforeEach(() => { datos = {}; });

describe('crafteos guardados', () => {
  it('guarda, ordena por nombre y sustituye al que se llama igual', () => {
    expect(guardarCrafteo('  Zafiro ', plan('Sapphire Ring'), 80, storage)).toBe(true);
    guardarCrafteo('anillo', plan('Gold Ring'), undefined, storage);
    expect(nombres()).toEqual(['anillo', 'Zafiro']);
    expect(leerCrafteos(storage)[1]).toMatchObject({ nivel: 80, plan: { base: 'Sapphire Ring' } });
    guardarCrafteo('ZAFIRO', plan('Ruby Ring'), 82, storage);
    expect(leerCrafteos(storage).map((c) => c.plan.base)).toEqual(['Gold Ring', 'Ruby Ring']);
  });

  it('no guarda sin nombre ni sin objetivos', () => {
    expect(guardarCrafteo('   ', plan('Gold Ring'), 82, storage)).toBe(false);
    expect(guardarCrafteo('vacío', { ...plan('Gold Ring'), objetivos: [] }, 82, storage)).toBe(false);
    expect(nombres()).toEqual([]);
  });

  it('cambiar el nombre nunca pisa otro crafteo', () => {
    guardarCrafteo('a', plan('Gold Ring'), 82, storage);
    guardarCrafteo('b', plan('Ruby Ring'), 82, storage);
    expect(renombrarCrafteo('a', 'B', storage)).toBe(false);
    expect(renombrarCrafteo('a', ' ', storage)).toBe(false);
    expect(renombrarCrafteo('a', 'A', storage)).toBe(true);
    expect(nombres().sort()).toEqual(['A', 'b']);
    borrarCrafteo('A', storage);
    expect(nombres()).toEqual(['b']);
  });

  it('descarta lo que no se entiende sin perder el resto', () => {
    guardarCrafteo('bien', plan('Gold Ring'), 82, storage);
    datos[CLAVE_CRAFTEOS] = JSON.stringify([null, 3, { nombre: 'x', plan: {} }, ...JSON.parse(datos[CLAVE_CRAFTEOS])]);
    expect(nombres()).toEqual(['bien']);
    datos[CLAVE_CRAFTEOS] = '{';
    expect(nombres()).toEqual([]);
  });
});
