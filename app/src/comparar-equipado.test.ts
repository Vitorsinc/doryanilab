import { describe, expect, it } from 'vitest';
import { compararConEquipado, faltanEnOfertaHtml, marcaPropiedad, marcasContraItem, marcasEquipado, plantillaMod, referenciaEquipado, resumirMejora } from './mejora';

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

  it('compara los mods repetidos línea a línea', () => {
    const limpio = (xs: string[]) => xs.map((x) => x.replace(/<[^>]*>/g, '').trim());
    // Caso real (2026-12-21): cast speed implícito y explícito en los dos anillos.
    const anillo = ['8% increased Cast Speed', '+132 to maximum Life', '12% increased Cast Speed'];
    expect(limpio(marcasContraItem(['8% increased Cast Speed', '+133 to maximum Life', '18% increased Cast Speed'], anillo, 1, 1)))
      .toEqual(['', '(+1)', '(+6%)']);
    expect(faltanEnOfertaHtml(['8% increased Cast Speed', '+133 to maximum Life', '18% increased Cast Speed'], anillo, undefined, 1, 1)).toBe('');
    // La oferta solo lo trae explícito: se compara con el explícito y falta el implícito.
    const solo = ['+133 to maximum Life', '18% increased Cast Speed'];
    expect(limpio(marcasContraItem(solo, anillo, 0, 1))).toEqual(['(+1)', '(+6%)']);
    expect(faltanEnOfertaHtml(solo, anillo, undefined, 0, 1)).toContain('(−8%)');
    // Solo implícito: se compara con el implícito y falta el explícito.
    expect(limpio(marcasContraItem(['7% increased Cast Speed'], anillo, 1, 1))).toEqual(['(−1%)']);
    expect(faltanEnOfertaHtml(['7% increased Cast Speed'], anillo, undefined, 1, 1)).toContain('(−12%)');
    // Implícito frente a explícito, sin otro con el que compararse.
    expect(limpio(marcasContraItem(['9% increased Cast Speed'], ['4% increased Cast Speed'], 1, 0))).toEqual(['(+5%)']);
    // Sin saber cuáles son implícitos (piezas de PoB2): primero los iguales, luego por orden desde el final.
    expect(limpio(marcasContraItem(['8% increased Cast Speed'], ['8% increased Cast Speed', '12% increased Cast Speed']))).toEqual(['']);
  });

  it('dos líneas idénticas del item se comparan cada una con la suya', () => {
    const ref = { hueco: 'Anillo 1', mods: ['5% increased Cast Speed', '9% increased Cast Speed'], nImplicitos: 1 };
    const mios = ['9% increased Cast Speed', '9% increased Cast Speed'];
    expect(marcasEquipado(mios[0], ref, mios, 0, 1).despues).toContain('(+4%)');
    expect(marcasEquipado(mios[1], ref, mios, 1, 1).despues).toBe('');
  });

  it('lista lo que le falta a la oferta, salvo si no trae mods', () => {
    const html = faltanEnOfertaHtml(['Adds 89 to 108 Fire Damage', 'Adds 35 to 53 Cold Damage'], mio);
    expect(html).toContain('24% increased Attack Speed');
    expect(html).toContain('(−24%)');
    expect(html).not.toContain('Fire Damage');
    expect(html).not.toContain('(rune)');
    expect(faltanEnOfertaHtml([], mio)).toBe('');
  });

  it('compara Armour y propiedades del item equipado también cuando viene de PoB2', () => {
    const res = resumirMejora({
      item: 'Vaal Mitts',
      build: { nombre: 'Test' },
      base: { Armour: 1000 },
      huecos: [
        {
          hueco: 'Gloves',
          actual: 'Old Mitts',
          mods: ['+50 to maximum Life'],
          nImplicitos: 0,
          propiedades: [{ etiqueta: 'Armour', valor: '250', tipo: 'normal' }],
          despues: { Armour: 1076 },
        },
      ],
    });
    const ref = referenciaEquipado(res);
    const html = marcaPropiedad({ etiqueta: 'Armour', valor: '326', tipo: 'mod' }, ref);
    expect(html).toContain('sube');
    expect(html).toContain('(+76)');
  });
});
