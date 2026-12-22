import { describe, expect, it } from 'vitest';
import { conMateriales, modsDeBase } from './bases';
import type { RespuestaModsPob } from './crafteo';

const mods = async (base: string) => (await modsDeBase({ base, nivelItem: 82, rareza: 'Normal' }))!;
const peso = (r: RespuestaModsPob, linea: string) => r.pool.find((m) => m.lineas[0] === linea)!.peso;

describe('pesos de los mods', () => {
  it('un tier alto de daño físico es mucho más raro que uno bajo', async () => {
    const arco = await mods('Adherent Bow');
    expect(arco.pesos).toBe('parcial');
    expect(peso(arco, '(40-49)% increased Physical Damage')).toBeGreaterThan(20 * peso(arco, '(170-179)% increased Physical Damage'));
  });

  it('dice si faltan pesos y nunca deja a cero un mod que puede salir', async () => {
    expect((await mods('Adherent Leggings')).pesos).toBe('poe2db');
    const anillo = await mods('Sapphire Ring');
    expect(anillo.pesos).toBe('parcial');
    expect(anillo.pool.every((m) => m.peso >= 0 && Number.isFinite(m.peso))).toBe(true);
    const vida = anillo.pool.filter((m) => m.grupo === 'IncreasedLife');
    expect(vida.length && vida.every((m) => m.peso > 1)).toBeTruthy();
    // Joyas: poe2db no publica ninguno.
    const joya = await mods('Ruby');
    expect(joya.pesos).toBe('ninguno');
    expect(new Set(joya.pool.map((m) => m.peso).filter((p) => p > 0))).toEqual(new Set([1]));
  });

  it('los pone también en la respuesta de PoB2, sin tocar los que no salen con orbes', async () => {
    const propios = await mods('Adherent Bow');
    const dePob = { ...propios, pesos: undefined, pool: propios.pool.map((m, i) => ({ ...m, peso: i ? 1 : 0 })) };
    const r = await conMateriales(dePob);
    expect(r.pool[0].peso).toBe(0);
    expect(r.pool.slice(1).map((m) => m.peso)).toEqual(propios.pool.slice(1).map((m) => m.peso || expect.any(Number)));
    expect(r.pesos).toBe('parcial');
  });
});
