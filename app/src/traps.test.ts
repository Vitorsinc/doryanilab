import { describe, expect, it } from 'vitest';
import { listarBasesIncluidas, claseDeBase, modsDeBase } from './bases';
import { compararBasica, huecoPorLado, huecosPosibles } from './equipado';
import { parsearItem } from './item';
import { marcaPropiedad, marcasEquipado, referenciaEquipado } from './mejora';
import { formatearPropiedades, leerPropiedades } from './propiedades';
import { Trade } from './trade';

// Escritas a mano con el formato de las demás armas (no son copias reales del juego).
const trap = (nombre: string, fisico: string, critico: string, nivel: number, limite: number, mods = '') => `Item Class: Traps
Rarity: Rare
${nombre}
Urn Trap
--------
Physical Damage: ${fisico}
Critical Hit Chance: ${critico}%
Attacks per Second: 1.75
--------
Requires: Level 60
--------
Item Level: 80
--------
{ Implicit Modifier }
+${limite} to Trap Limit
--------
Grants Skill: Shrapnel Trap
Grants Skill: Level ${nivel} Release Toxins
${mods ? `--------\n${mods}` : ''}`;

const puesta = trap('Grim Snare', '40-60', '10.00', 12, 1);
const nueva = parsearItem(trap('Doom Snare', '60-80', '9.50', 15, 2, '{ Prefix Modifier "Heavy" (Tier: 5) — Damage }\n50(40-60)% increased Physical Damage'))!;

describe('traps', () => {
  it('son un arma de dos manos: se guardan al copiarlas puestas y se comparan', () => {
    expect(huecosPosibles(nueva)).toEqual(['Weapon 1']);
    expect(huecoPorLado(nueva, 'izq')).toBe('Weapon 1');
    expect(compararBasica(nueva, { 'Weapon 1': puesta })).toHaveLength(1);
  });

  it('tienen base, mods y categoría en el trade', async () => {
    const base = (await listarBasesIncluidas()).find((b) => b.nombre === 'Urn Trap')!;
    expect(claseDeBase(base)).toBe('Traps');
    expect((await modsDeBase(nueva))!.pool.length).toBeGreaterThan(20);
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    expect(JSON.stringify(t.consulta(nueva, [], { estado: 'any', mismaBase: false }))).toContain('weapon.trap');
  });
});

describe('diferencias con lo equipado en propiedades e implícitos', () => {
  const ref = referenciaEquipado(compararBasica(nueva, { 'Weapon 1': puesta }));
  const lineas = formatearPropiedades(leerPropiedades(nueva.texto), nueva.texto);
  const marca = (inicio: string) => {
    const l = lineas.find((x) => `${x.etiqueta}: ${x.valor}`.startsWith(inicio))!;
    return marcaPropiedad(l, ref).replace(/<[^>]*>/g, '').trim();
  };

  it('propiedades del arma y nivel de la habilidad concedida', () => {
    expect(marca('Physical DPS')).toMatch(/^\(\+\d/);
    expect(marca('Critical Hit Chance')).toBe('(−0,5%)');
    expect(marca('Attacks per Second')).toBe('');
    expect(marca('Grants Skill: Level 15 Release Toxins')).toBe('(+3)');
    expect(marca('Grants Skill: Shrapnel Trap')).toBe('');
    expect(marca('Item Level')).toBe('');
  });

  it('implícitos', () => {
    expect(marcasEquipado('+2 to Trap Limit', ref, nueva.mods.map((m) => m.texto)).despues).toContain('(+1)');
  });

  it('una pieza equipada sin mods también sirve de referencia', () => {
    const blanca = puesta.replace(/\{ Implicit[\s\S]*?--------\n/, '').replace('Rarity: Rare\nGrim Snare', 'Rarity: Normal');
    const r = referenciaEquipado(compararBasica(nueva, { 'Weapon 1': blanca }));
    expect(marcasEquipado('50% increased Physical Damage', r).despues).toContain('(+50%)');
  });
});
