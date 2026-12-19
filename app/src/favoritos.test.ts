import { describe, expect, it } from 'vitest';
import { evaluarFavorito, parsearObjetivo } from './favoritos';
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
});
