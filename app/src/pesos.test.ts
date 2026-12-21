import { describe, expect, it } from 'vitest';
import { parsearItem } from './item';
import { ayudaFiltro, marcarPorPeso, MAXIMO_MARCADOS, pesoMod, poolParaPesos } from './pesos';
import type { Filtro } from './trade';

const item = (clase: string, base: string, mods: string[], rareza = 'Rare') =>
  parsearItem(`Item Class: ${clase}\nRarity: ${rareza}\nMorbid Hand\n${base}\n--------\nItem Level: 82\n--------\n${mods.join('\n')}\n`)!;

async function marcados(clase: string, base: string, mods: string[], rareza?: string) {
  const it = item(clase, base, mods, rareza);
  const filtros: Filtro[] = it.mods.map((mod) => ({ mod, statId: 'x', activo: true }));
  marcarPorPeso(filtros, it, await poolParaPesos(it));
  return { filtros, activos: filtros.filter((f) => f.activo).map((f) => f.mod.texto) };
}

describe('mods marcados por peso', () => {
  it('guantes: marca lo que destaca y deja fuera la vida baja y la armadura del propio item', async () => {
    const { activos } = await marcados('Gloves', 'Burnished Gauntlets', [
      '8% increased Armour and Evasion', '+9 to maximum Life', '+97 to Accuracy Rating', '+55 to Armour',
      '+56 to Evasion Rating', 'Leech 8.03% of Physical Attack Damage as Mana', '5% increased Attack Speed',
    ]);
    expect(activos).toContain('Leech 8.03% of Physical Attack Damage as Mana');
    expect(activos).toContain('5% increased Attack Speed');
    expect(activos).toHaveLength(2);
  });

  it('con muchos mods buenos marca como mucho cuatro', async () => {
    const { activos } = await marcados('Boots', 'Stone Greaves', [
      '35% increased Movement Speed', '+140 to maximum Life', '+44% to Fire Resistance', '+43% to Cold Resistance',
      '+42% to Lightning Resistance', '+26% to Chaos Resistance',
    ]);
    expect(activos).toHaveLength(MAXIMO_MARCADOS);
    expect(activos).toContain('35% increased Movement Speed');
    expect(activos).toContain('+140 to maximum Life');
  });

  it('sin datos de la base se queda como estaba', async () => {
    const { activos } = await marcados('Charms', 'Ruby Charm', ['10% increased Fire Damage', '5% increased Attack Speed', '+5 to Strength']);
    expect(activos).toHaveLength(3);
  });

  it('joyas: se puntúan, y en las Time-Lost pesa el mod que dan a las pasivas', async () => {
    const { activos, filtros } = await marcados('Jewels', 'Ruby', [
      '12% increased Fire Damage', '18% increased Critical Damage Bonus', '9% increased Knockback Distance', '16% increased Shock Duration',
    ]);
    expect(filtros.every((f) => f.puntuacion !== undefined)).toBe(true);
    expect(activos).toEqual(['12% increased Fire Damage', '18% increased Critical Damage Bonus']);
    expect(pesoMod('Notable Passive Skills in Radius also grant 2% increased Cast Speed', 'Jewels')).toBe(4.5);
    expect(pesoMod('Projectiles have 15% chance for an additional Projectile when Forking', 'Jewels')).toBe(2.5);
  });

  it('el escudo de energía es local en armaduras y global en joyería; la ayuda enseña la puntuación', () => {
    expect(pesoMod('+50 to maximum Energy Shield', 'Gloves')).toBe(1.5);
    expect(pesoMod('+50 to maximum Energy Shield', 'Rings')).toBe(4);
    expect(pesoMod('35% increased Armour, Evasion and Energy Shield', 'Boots')).toBe(1.5);
    const f: Filtro = { mod: { texto: 'x', tipo: 'explicit', valores: [] }, statTexto: 'x', activo: true, puntuacion: 2.8 };
    expect(ayudaFiltro(f)).toContain('2,8 de 5');
  });
});
