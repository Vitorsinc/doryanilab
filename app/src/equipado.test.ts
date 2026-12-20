import { describe, expect, it } from 'vitest';
import { botonesEquipar, compararBasica, etiquetaBasica, huecosPosibles, leerEquipado, huecoPorLado } from './equipado';
import { parsearItem } from './item';
import { marcasEquipado, mejorHueco, referenciaEquipado } from './mejora';

const anillo = (nombre: string, mods: string[]) => `Item Class: Rings
Rarity: Rare
${nombre}
Sapphire Ring
--------
Item Level: 75
--------
${mods.join('\n')}`;
const espada = (nombre: string, fisico: string, mods: string[]) => `Item Class: Two Hand Swords
Rarity: Rare
${nombre}
Holy Longsword
--------
Physical Damage: ${fisico}
Critical Hit Chance: 5.00%
Attacks per Second: 1.50
--------
Item Level: 79
--------
${mods.join('\n')}`;

const A = anillo('Viejo', ['+40 to maximum Life', '+20% to Cold Resistance']);
const B = anillo('Otro', ['+80 to maximum Life', '+30% to Cold Resistance', '+10 to Dexterity']);
const nuevo = parsearItem(anillo('Nuevo', ['+60 to maximum Life', '+25% to Fire Resistance']))!;

describe('equipo guardado y comparación básica', () => {
  it('sabe en qué huecos va cada clase', () => {
    expect(huecosPosibles(nuevo)).toEqual(['Ring 1', 'Ring 2']);
    expect(huecosPosibles({ ...nuevo, clase: 'Two Hand Swords' })).toEqual(['Weapon 1']);
    expect(huecosPosibles({ ...nuevo, clase: 'Wands' })).toEqual(['Weapon 1', 'Weapon 2']);
    expect(huecosPosibles({ ...nuevo, clase: 'Quivers' })).toEqual(['Weapon 2']);
    expect(huecosPosibles({ ...nuevo, clase: 'Jewels' })).toEqual([]);
    expect(huecosPosibles({ ...nuevo, sinIdentificar: true })).toEqual([]);
  });

  it('sin nada guardado no compara', () => {
    expect(compararBasica(nuevo, {})).toEqual([]);
    expect(leerEquipado({ getItem: () => 'roto' })).toEqual({});
  });

  it('cuenta los mods que suben y bajan, y elige el hueco que más gana', () => {
    const r = compararBasica(nuevo, { 'Ring 1': B, 'Ring 2': A });
    expect(r.map((h) => [h.hueco, h.basico])).toEqual([
      ['Anillo 1', { suben: 1, bajan: 3, mismo: false }],
      ['Anillo 2', { suben: 2, bajan: 1, mismo: false }],
    ]);
    expect(mejorHueco(r)?.hueco).toBe('Anillo 2');
    expect(etiquetaBasica(r[1])).toBe('2 suben · 1 baja');
    expect(marcasEquipado('+60 to maximum Life', referenciaEquipado(r)).despues).toContain('(+20)');
  });

  it('reconoce la pieza equipada', () => {
    const r = compararBasica(parsearItem(A)!, { 'Ring 1': A });
    expect(etiquetaBasica(r[0])).toBe('Equipado');
    expect(r[0].lineas).toEqual([]);
    expect(botonesEquipar(parsearItem(A)!, { 'Ring 1': A })).toContain('✓ Anillo 1');
  });

  it('compara el DPS del arma', () => {
    const r = compararBasica(parsearItem(espada('N', '100-200', []))!, { 'Weapon 1': espada('V', '50-100', []) });
    expect(r[0].lineas.find((l) => l.clave === 'item:dps')).toMatchObject({ antes: 112.5, despues: 225, porcentaje: 100, sentido: 'mejor' });
    expect(r[0].veredicto).toBe('mejora');
  });

  it('suma los mods repetidos (runa + explícito) al comparar con lo equipado', () => {
    const ref = { hueco: 'Arma 1', mods: ['36% increased Physical Damage', '102% increased Physical Damage'] };
    const mios = ['36% increased Physical Damage', '110% increased Physical Damage'];
    expect(marcasEquipado(mios[0], ref, mios).despues).toBe('');
    expect(marcasEquipado(mios[1], ref, mios).despues).toContain('(+8% en total)');
  });
});

describe('hueco de una pieza copiada desde el equipo', () => {
  const it0 = (clase: string) => ({ idioma: 'en' as const, rareza: 'Rare' as const, clase, sinIdentificar: false });
  it('usa el lado solo si hay dos huecos', () => {
    expect(huecoPorLado(it0('Rings'), 'der')).toBe('Ring 2');
    expect(huecoPorLado(it0('One Hand Maces'), 'izq')).toBe('Weapon 1');
    expect(huecoPorLado(it0('Bows'), 'der')).toBe('Weapon 1');
    expect(huecoPorLado(it0('Quivers'), 'izq')).toBe('Weapon 2');
    expect(huecoPorLado(it0('Charms'), 'izq')).toBeUndefined();
    expect(huecoPorLado(it0('Rings'), null)).toBeUndefined();
  });
});
