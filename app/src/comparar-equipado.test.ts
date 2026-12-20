import { describe, expect, it } from 'vitest';
import { compararConEquipado, faltanEnOfertaHtml, marcasContraItem, marcasEquipado, plantillaMod } from './mejora';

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

describe('ofertas del trade contra el item del price check', () => {
  const mio = ['36% increased Physical Damage (rune)', 'Adds 71 to 128 Fire Damage', 'Adds 40 to 60 Cold Damage', '24% increased Attack Speed'];

  it('marca más, menos, igual y nuevo', () => {
    const r = marcasContraItem(['Adds 89 to 108 Fire Damage', 'Adds 35 to 53 Cold Damage', '24% increased Attack Speed', '+43 to Accuracy Rating'], mio);
    expect(r[0]).toContain('(−1)');
    expect(r[1]).toContain('(−6)');
    expect(r[2]).toBe('');
    expect(r[3]).toContain('sube');
    expect(r[3]).toContain('(+43)');
  });

  it('suma los mods repetidos y lo enseña una sola vez, en la última línea', () => {
    const r = marcasContraItem(['20% increased Physical Damage', '50% increased Physical Damage'], mio);
    expect(r[0]).toBe('');
    expect(r[1]).toContain('(+34% en total)');
  });

  it('lista lo que le falta a la oferta, salvo si no trae mods', () => {
    const html = faltanEnOfertaHtml(['Adds 89 to 108 Fire Damage', 'Adds 35 to 53 Cold Damage'], mio);
    expect(html).toContain('24% increased Attack Speed');
    expect(html).toContain('(−24%)');
    expect(html).not.toContain('Fire Damage');
    expect(html).not.toContain('(rune)');
    expect(faltanEnOfertaHtml([], mio)).toBe('');
  });
});
