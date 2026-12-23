import { describe, expect, it } from 'vitest';
import { botonesEquipar, compararBasica, etiquetaBasica, huecoEnSuSet, huecosComparables, huecosPosibles, itemFrenteAEquipadoHtml, leerEquipado, huecoPorLado } from './equipado';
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

  it('compara el arma con la de cada set y elige la que más gana', () => {
    const nueva = parsearItem(espada('N', '100-200', []))!;
    const equipado = { 'Weapon 1': espada('A', '200-300', []), 'Weapon 1 Swap': espada('B', '50-100', []), 'Weapon 1 Set 3': espada('C', '90-190', []), 'Ring 1': A };
    const r = compararBasica(nueva, equipado);
    expect(r.map((h) => [h.hueco, h.veredicto])).toEqual([['Arma 1', 'empeora'], ['Arma 1 (set 2)', 'mejora'], ['Arma 1 (set 3)', 'mejora']]);
    expect(botonesEquipar(nueva, {})).toContain('data-equipar="Weapon 1 Swap"');
    expect(botonesEquipar(nueva, {})).toContain('data-equipar="Weapon 1 Set 3"');
    expect(botonesEquipar(nuevo, equipado)).not.toContain('Swap');
  });

  it('cuenta con los huecos que dan algunas pasivas', () => {
    expect(huecosComparables(nuevo)).toEqual(['Ring 1', 'Ring 2', 'Ring 3']);
    expect(huecosComparables({ ...nuevo, clase: 'Two Hand Maces' })).toEqual(['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap', 'Weapon 1 Set 3', 'Weapon 2 Set 3']);
    expect(huecosComparables({ ...nuevo, clase: 'Bows' })).toEqual(['Weapon 1', 'Weapon 1 Swap', 'Weapon 1 Set 3']);
    expect(huecosComparables({ ...nuevo, clase: 'Jewels' })).toEqual([]);
  });

  it('compara cada mod repetido (runa + explícito) con el suyo con lo equipado', () => {
    const ref = { hueco: 'Arma 1', mods: ['36% increased Physical Damage', '102% increased Physical Damage'] };
    const mios = ['36% increased Physical Damage', '110% increased Physical Damage'];
    expect(marcasEquipado(mios[0], ref, mios).despues).toBe('');
    expect(marcasEquipado(mios[1], ref, mios).despues).toContain('(+8%)');
  });
});

describe('set de armas de una pieza copiada desde el equipo', () => {
  const arma = (nombre: string, clase: string) => espada(nombre, '50-100', ['+5 to Strength']).replace('Two Hand Swords', clase);
  const [arco, maza] = [arma('Arco', 'Bows'), arma('Maza', 'Two Hand Maces')];
  const equipado = { 'Weapon 1': arco, 'Weapon 1 Swap': maza };
  const set = (texto: string, eq: Record<string, string> = equipado) => huecoEnSuSet(parsearItem(texto)!, 'Weapon 1', eq);

  it('no pisa el arma del otro set', () => {
    expect(set(maza)).toBe('Weapon 1 Swap');
    expect(set(arma('Maza nueva', 'Two Hand Maces'))).toBe('Weapon 1 Swap');
    expect(set(arma('Arco nuevo', 'Bows'))).toBe('Weapon 1');
    expect(set(arma('Otra', 'Crossbows'))).toBe('Weapon 1');
    expect(set(arco, { 'Weapon 1': arma('Arco nuevo', 'Bows'), 'Weapon 1 Swap': arco })).toBe('Weapon 1 Swap');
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

describe('itemFrenteAEquipadoHtml', () => {
  it('enseña lo que se pierde, también lo que no lleva cifra, y las diferencias del item', () => {
    const item = parsearItem(anillo('Gale Band', ['+40 to maximum Life', '+10% to Fire Resistance']))!;
    const html = itemFrenteAEquipadoHtml(item, {
      huecoOriginal: 'Ring 1', hueco: 'Anillo 1', actual: 'Otro', lineas: [], veredicto: 'mixto',
      modsActual: ['Grants Skill: Level 3 Parry', 'Purifies on Killing Blow', '+50 to maximum Life', '+20 to Dexterity'], nImplicitosActual: 2,
      propsActual: [{ etiqueta: 'Elemental DPS', valor: '231.7', tipo: 'normal' }, { etiqueta: 'Grants Skill', valor: 'Level 3 Parry', tipo: 'mod' }, { etiqueta: 'Grants Skill', valor: 'Level 3 Parry', tipo: 'mod' }],
    });
    const perdidos = [...html.matchAll(/perdido-txt">([^<]*)</g)].map((m) => m[1]);
    expect(perdidos).toEqual(['Elemental DPS: 231.7', 'Grants Skill: Level 3 Parry', 'Purifies on Killing Blow', '+20 to Dexterity']);
    expect(html).toContain('(−232)');
    expect(html).toMatch(/maximum Life <span class="cmp-delta baja"[^>]*>\(−10\)/);
    expect(html).toMatch(/Fire Resistance <span class="cmp-delta sube"[^>]*>\(\+10%\)/);
  });

  it('con el hueco vacío no hay nada que perder', () => {
    const item = parsearItem(anillo('Gale Band', ['+40 to maximum Life']))!;
    const html = itemFrenteAEquipadoHtml(item, { huecoOriginal: 'Ring 2', hueco: 'Anillo 2', lineas: [], veredicto: 'mejora' });
    expect(html).not.toContain('perdido-');
    expect(html).toContain('+40 to maximum Life');
  });
});
