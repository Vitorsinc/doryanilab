import { describe, expect, it } from 'vitest';
import { conMateriales, modsDeBase } from './bases';
import { emparejarMods, type RespuestaModsPob } from './crafteo';
import { parsearItem } from './item';
import { conRango101, factorPeso101 } from './parche';

const mods = async (base: string) => (await modsDeBase({ base, nivelItem: 82, rareza: 'Rare' }))!;
const de = (r: RespuestaModsPob, id: string) => r.pool.find((m) => m.id === id)!;
const ELEMENTOS = ['Fire', 'Cold', 'Lightning', 'Chaos'];

describe('parche 1.0.1', () => {
  it('pone los rangos nuevos de anillos y amuletos y deja el resto', async () => {
    const anillo = await mods('Sapphire Ring');
    for (const e of ELEMENTOS) {
      expect([1, 2, 3, 4].map((i) => de(anillo, `${e}DamagePercent${i}`).lineas[0]))
        .toEqual(['12-14', '15-18', '19-23', '24-28'].map((r) => `(${r})% increased ${e} Damage`));
    }
    expect(de(anillo, 'FireDamagePercent5').lineas).toEqual(['(29-34)% increased Fire Damage']);
    const amuleto = await mods('Crimson Amulet');
    expect([1, 2, 3, 4, 5, 6].map((i) => de(amuleto, `SpellDamage${i}`).lineas[0]))
      .toEqual(['14-18', '19-23', '24-28', '29-34', '35-41', '42-48'].map((r) => `(${r})% increased Spell Damage`));
  });

  it('corrige también los mods que da un PoB2 sin actualizar, y no toca los de uno al día', async () => {
    const propios = await mods('Sapphire Ring');
    const viejo = { ...de(propios, 'FireDamagePercent1'), lineas: ['(8-12)% increased Fire Damage'], peso: 1 };
    const r = await conMateriales({ ...propios, pool: propios.pool.map((m) => (m.id === viejo.id ? viejo : m)) });
    expect(de(r, viejo.id).lineas).toEqual(['(12-14)% increased Fire Damage']);
    const alDia = { ...viejo, lineas: ['(12-14)% increased Fire Damage'] };
    expect(conRango101(alDia)).toBe(alDia);
  });

  it('un anillo con 14% de Fire Damage es del tier más bajo', async () => {
    const texto = 'Item Class: Rings\nRarity: Rare\nDoom Loop\nSapphire Ring\n--------\nItem Level: 82\n--------\n14% increased Fire Damage';
    const [m] = emparejarMods(parsearItem(texto)!, (await mods('Sapphire Ring')).pool);
    expect(m.modPob?.id).toBe('FireDamagePercent1');
    expect(m.tier).toBe(m.totalTiers);
  });

  it('cambia los pesos solo en su clase y solo con los datos anteriores', async () => {
    expect(de(await mods('Sapphire Ring'), 'FireDamagePercent1').peso).toBe(750);
    expect(de(await mods('Sapphire Ring'), 'LifeRegeneration1').peso).toBe(800);
    expect(de(await mods('Crimson Amulet'), 'LifeRegeneration10__').peso).toBe(800);
    const botas = (await mods('Adherent Leggings')).pool.find((m) => m.id === 'LifeRegeneration1');
    expect(botas?.peso).toBe(1000);
    expect(factorPeso101('1.0.1', 'Rings', 'FireDamagePercent1')).toBe(1);
  });
});
