import { describe, expect, it, vi } from 'vitest';
import { evaluarFavorito, leerFavoritos, parsearObjetivo, ponerFavorito, quitarFavorito } from './favoritos';
import { Ninja } from './ninja';

describe('favoritos', () => {
  it('entiende el precio objetivo', () => {
    expect(parsearObjetivo('0,6 div')).toEqual({ cantidad: 0.6, divisa: 'divine' });
    expect(parsearObjetivo('25 ex')).toEqual({ cantidad: 25, divisa: 'exalted' });
    expect(parsearObjetivo('3')).toEqual({ cantidad: 3, divisa: 'divine' });
    expect(parsearObjetivo('abc')).toBeUndefined();
  });

  it('marca alcanzado cuando el precio está en el objetivo o por debajo', () => {
    const ninja = new Ninja(async () => { throw new Error('sin red'); }, 'Liga');
    ninja.divisas.tasas.set('exalted', 100);
    ninja.indexarUnicos('UniqueRings', { lines: [{ name: 'Anillo', baseType: 'X', primaryValue: 0.5, listingCount: 20 }] });
    expect(evaluarFavorito({ nombre: 'Anillo', cantidad: 60, divisa: 'exalted' }, ninja).alcanzado).toBe(true);
    expect(evaluarFavorito({ nombre: 'Anillo', cantidad: 40, divisa: 'exalted' }, ninja).alcanzado).toBe(false);
    expect(evaluarFavorito({ nombre: 'No existe', cantidad: 1, divisa: 'divine' }, ninja).actual).toBeUndefined();
  });

  it('sin precio objetivo solo sigue el item: tiene precio actual y nunca alerta', () => {
    const ninja = new Ninja(async () => { throw new Error('sin red'); }, 'Liga');
    ninja.indexarUnicos('UniqueRings', { lines: [{ name: 'Anillo', baseType: 'X', primaryValue: 0.5, listingCount: 20 }] });
    const est = evaluarFavorito({ nombre: 'Anillo' }, ninja);
    expect(est.actual).toBe(0.5);
    expect(est.objetivo).toBeUndefined();
    expect(est.alcanzado).toBe(false);
  });

  it('lee favoritos con y sin objetivo y descarta los incompletos', () => {
    const guardado = JSON.stringify([{ nombre: 'A' }, { nombre: 'B', cantidad: 1, divisa: 'divine' }, { nombre: 'C', cantidad: 1 }]);
    expect(leerFavoritos({ getItem: () => guardado }).map((f) => f.nombre)).toEqual(['A', 'B']);
  });

  it('añade al principio, cambia el objetivo sin duplicar ni mover, y quita', () => {
    const datos = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => datos.set(k, v) });
    ponerFavorito({ nombre: 'A' });
    ponerFavorito({ nombre: 'B' });
    ponerFavorito({ nombre: 'a', cantidad: 3, divisa: 'exalted' });
    expect(leerFavoritos()).toEqual([{ nombre: 'B' }, { nombre: 'a', cantidad: 3, divisa: 'exalted' }]);
    quitarFavorito('b');
    expect(leerFavoritos().map((f) => f.nombre)).toEqual(['a']);
    for (let i = 0; i < 49; i++) expect(ponerFavorito({ nombre: `x${i}` })).toBe(true);
    expect(ponerFavorito({ nombre: 'no cabe' })).toBe(false);
    vi.unstubAllGlobals();
  });
});
