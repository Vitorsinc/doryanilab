import { describe, expect, it } from 'vitest';
import { compararConEquipado, marcasEquipado, plantillaMod } from './mejora';

const equipado = [
  'Adds 2 to 14 Lightning Damage',
  '+40 to Accuracy Rating',
  '+20% to Critical Damage Bonus',
];

describe('comparación con lo equipado (estilo Diablo IV)', () => {
  it('empareja el mismo mod ignorando números y rangos de la copia avanzada', () => {
    expect(plantillaMod('Adds 1 to 10(6-10) Lightning Damage')).toBe(plantillaMod('Adds 2 to 14 Lightning Damage'));
  });

  it('sube, baja y nuevo', () => {
    expect(compararConEquipado('+48(41-60) to Accuracy Rating', equipado)).toMatchObject({ estado: 'sube', delta: 8 });
    expect(compararConEquipado('+16(14-16)% to Critical Damage Bonus', equipado)).toMatchObject({ estado: 'baja', delta: -4 });
    expect(compararConEquipado('Adds 1 to 10(6-10) Lightning Damage', equipado)).toMatchObject({ estado: 'baja', delta: -2.5 });
    expect(compararConEquipado('5(5-7)% increased Attack Speed', equipado)).toMatchObject({ estado: 'nuevo', delta: 5 });
    expect(compararConEquipado('Aimed Shot', equipado)).toBeUndefined();
  });

  it('pinta la diferencia entre paréntesis', () => {
    const ref = { hueco: 'Arma', mods: equipado };
    expect(marcasEquipado('+48(41-60) to Accuracy Rating', ref).despues).toContain('(+8)');
    expect(marcasEquipado('+16(14-16)% to Critical Damage Bonus', ref).despues).toContain('(−4%)');
    expect(marcasEquipado('5(5-7)% increased Attack Speed', ref).despues).toContain('(+5%)');
    expect(marcasEquipado('+48 to Accuracy Rating', undefined).despues).toBe('');
  });
});

describe('mods que se perderían', () => {
  it('lista los mods con número que el item nuevo no tiene', async () => {
    const { modsPerdidos } = await import('./mejora');
    const ref = { hueco: 'Arma', mods: ['+40 to Accuracy Rating', '+30 to maximum Life', 'Aimed Shot'] };
    expect(modsPerdidos(['+48(41-60) to Accuracy Rating'], ref)).toEqual(['+30 to maximum Life']);
    expect(modsPerdidos(['x'], undefined)).toEqual([]);
  });
});
