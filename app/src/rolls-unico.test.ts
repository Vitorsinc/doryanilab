import { describe, expect, it, vi } from 'vitest';
import { parsearItem } from './item';
import type { PrecioNinja } from './ninja';
import { tiradasDeUnico, varia, variantesParaRolls } from './rolls-unico';

const unico = (mods: string[], extra = '') =>
  parsearItem(`Item Class: Amulets\nRarity: Unique\nPrueba\nStellar Amulet\n--------\nItem Level: 80\n--------\n${mods.join('\n')}\n${extra}`)!;
const variante = (efectos: string[], posibles: string[] = []): PrecioNinja =>
  ({ nombre: 'Prueba', tipo: 't', valor: 1, enlace: '', mods: { propiedades: [], requisitos: '', implicitos: [], efectos, posibles } });
const tiradas = (mods: string[], variantes: PrecioNinja[] = []) => {
  const item = unico(mods);
  const t = tiradasDeUnico(item, variantes);
  return item.mods.map((m) => t.get(m));
};

describe('tiradasDeUnico', () => {
  it('lee los rangos de la copia avanzada; «23(20)%» y los fijos no lo son', () => {
    const [vida, dano, vel, fijo] = tiradas(['+52(40-60) to maximum Life', 'Adds 5(5-8) to 14(10-14) Physical Damage to Attacks', '23(20)% increased Movement Speed', '+10 to Strength']);
    expect(vida).toEqual({ pos: 0.6, min: 40, max: 60 });
    expect(dano).toEqual({ pos: 0.5, min: 7.5, max: 11 });
    expect([vel, fijo]).toEqual([undefined, undefined]);
  });

  it('rangos negativos, con el signo delante, invertidos y decimales', () => {
    const [a, b, c, d] = tiradas(['-12(-20--10)% to Fire Resistance', '-12(10-20)% to Cold Resistance', '15(20-10)% increased Light Radius', '1.5(1-2)% increased Damage']);
    expect(a).toEqual({ pos: 0.8, min: -20, max: -10 });
    expect(b?.pos).toBe(0.2);
    expect(c).toEqual({ pos: 0.5, min: 10, max: 20 });
    expect(d?.pos).toBe(0.5);
  });

  it('sin rangos en el texto usa los de poe.ninja, también negativos y opcionales', () => {
    const [res, dano, neg, op, otro] = tiradas(
      ['+18% to all Elemental Resistances', 'Adds 8 to 12 Physical Damage', '-15% to Chaos Resistance', '+30 to Spirit', '+5 to Strength'],
      [variante(['+(10-20)% to all Elemental Resistances', 'Adds (5-8) to (10-14) Physical Damage\n-(20-10)% to Chaos Resistance'], ['+(20-40) to Spirit'])]);
    expect(res).toEqual({ pos: 0.8, min: 10, max: 20 });
    expect(dano).toEqual({ pos: 0.75, min: 7.5, max: 11 });
    expect(neg).toEqual({ pos: 0.5, min: -20, max: -10 });
    expect(op?.pos).toBe(0.5);
    expect(otro).toBeUndefined();
  });

  it('elige la variante que casa, y una tirada fuera de rango se queda en el extremo', () => {
    const variantes = [variante(['+(10-20) to Strength', '+(1-5) to Spirit']), variante(['+(50-100) to Strength', '+(1-5) to Spirit'])];
    expect(tiradas(['+75 to Strength', '+9 to Spirit'], variantes).map((t) => t?.pos)).toEqual([0.5, 1]);
  });

  it('un mod cuyo primer número es fijo no se puede buscar por su tirada', () => {
    expect(tiradas(['10% chance to gain 25(20-30) Rage'])).toEqual([undefined]);
  });

  it('sin identificar o sin datos, nada', () => {
    expect(tiradas(['+52 to maximum Life'])).toEqual([undefined]);
    expect(tiradasDeUnico({ ...unico(['+52(40-60) to maximum Life']), sinIdentificar: true }, []).size).toBe(0);
  });
});

it('varia: solo rangos de al menos el 10 %', () => {
  expect(varia({ pos: 1, min: 95, max: 100 })).toBe(false);
  expect(varia({ pos: 1, min: 90, max: 100 })).toBe(true);
  expect(varia({ pos: 1, min: -20, max: -10 })).toBe(true);
});

describe('variantesParaRolls', () => {
  const ninja = () => ({ cargarUnicos: vi.fn(async () => {}), buscarUnico: vi.fn(() => [variante([])]) });

  it('solo pregunta por un único identificado cuyo texto no trae rangos', async () => {
    const n = ninja();
    const pedir = vi.fn(async () => n);
    expect(await variantesParaRolls({ ...unico(['+52 to maximum Life']), rareza: 'Rare' }, pedir)).toEqual([]);
    expect(await variantesParaRolls({ ...unico(['+52 to maximum Life']), sinIdentificar: true }, pedir)).toEqual([]);
    expect(await variantesParaRolls(unico(['+52(40-60) to maximum Life']), pedir)).toEqual([]);
    expect(pedir).not.toHaveBeenCalled();
    expect(await variantesParaRolls(unico(['+52 to maximum Life']), pedir)).toHaveLength(1);
    expect(n.buscarUnico).toHaveBeenCalledWith('Prueba', 'Stellar Amulet');
  });

  it('si poe.ninja falla, sigue sin variantes', async () => {
    expect(await variantesParaRolls(unico(['+52 to maximum Life']), async () => { throw new Error('sin red'); })).toEqual([]);
  });
});
