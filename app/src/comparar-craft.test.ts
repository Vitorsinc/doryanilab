import { describe, expect, it } from 'vitest';
import { compararCraft, piezasDePob, piezasGuardadas } from './comparar-craft';
import { parsearItem } from './item';
import { ANILLO_RARO } from './test/ejemplos';

describe('compararCraft', () => {
  it('da la diferencia como rango y distingue lo que depende de la tirada', () => {
    const filas = compararCraft(
      ['+(70-79) to maximum Life', '+(10-14)% to Fire Resistance', '+(20-25)% to Cold Resistance'],
      ['+52 to maximum Life', '+15% to Fire Resistance', '+22% to Cold Resistance'],
    );
    expect(filas.map((f) => [f.estado, f.delta])).toEqual([
      ['sube', { min: 18, max: 27 }], ['baja', { min: -5, max: -1 }], ['depende', { min: -2, max: 3 }],
    ]);
  });

  it('suma la vida pura y la híbrida antes de comparar', () => {
    const [vida] = compararCraft(['+(70-79) to maximum Life', '+(20-29) to maximum Life'], ['+100 to maximum Life']);
    expect(vida).toEqual({ texto: '+(90-108) to maximum Life', equipado: '+100 to maximum Life', enCraft: true, delta: { min: -10, max: 8 }, estado: 'depende' });
  });

  it('usa la media en «Adds X to Y» y resta entero lo que falta', () => {
    const filas = compararCraft(['Adds (8-12) to (16-22) Physical Damage to Attacks'], ['Adds 3 to 7 Physical Damage to Attacks', '+30 to Strength']);
    expect(filas[0].delta).toEqual({ min: 7, max: 12 });
    expect(filas[1]).toEqual({ texto: '+30 to Strength', enCraft: false, delta: { min: -30, max: -30 }, estado: 'baja' });
  });

  it('compara también los mods sin números', () => {
    const [a, b, c] = compararCraft(['Always Poison on Hit', 'Blind Enemies on Hit'], ['Always Poison on Hit', 'Warcries inflict Blind']);
    expect([a.estado, b.estado, c.estado]).toEqual(['igual', 'sube', 'baja']);
    expect(a.delta).toBeUndefined();
  });

  it('acepta rangos con negativos', () => {
    const [f] = compararCraft(['Curse Skills have (-50-30)% reduced Skill Effect Duration'], []);
    expect(f.delta).toEqual({ min: -50, max: 30 });
  });
});

describe('piezas equipadas', () => {
  const sinImplicito = ['+52 to maximum Life', '+15% to Fire Resistance', 'Adds 3 to 7 Physical Damage to Attacks', '10% reduced Mana Cost of Skills'];

  it('salen de «Lo llevo puesto», sin implícitos', () => {
    const piezas = piezasGuardadas(parsearItem(ANILLO_RARO)!, { 'Ring 2': ANILLO_RARO, Belt: 'x' });
    expect(piezas).toEqual([{ hueco: 'Anillo 2', actual: 'Gale Band, Sapphire Ring', mods: sinImplicito }]);
  });

  it('salen de PoB2, con el hueco vacío incluido', () => {
    const comun = { huecoOriginal: 'Ring 1', lineas: [], veredicto: 'igual' as const };
    expect(piezasDePob([
      { ...comun, hueco: 'Anillo 1', actual: 'Gale Band', modsActual: ['+20% to Cold Resistance', ...sinImplicito], nImplicitosActual: 1 },
      { ...comun, hueco: 'Anillo 2' },
    ])).toEqual([{ hueco: 'Anillo 1', actual: 'Gale Band', mods: sinImplicito }, { hueco: 'Anillo 2', mods: [] }]);
  });
});
