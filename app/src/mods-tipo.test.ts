import { describe, expect, it } from 'vitest';
import { leerMod, parsearItem } from './item';
import { claseMod, claseTipo } from './mods-tipo';
import { ayudaFiltro } from './pesos';
import { Trade } from './trade';

describe('tipo de cada mod en Price Check', () => {
  it('el título del mod dice su tipo; los normales no', () => {
    const ayuda = (t: string) => ayudaFiltro({ mod: leerMod(t)!, activo: false, statTexto: 'x' });
    expect(ayuda('+80 to maximum Life (fractured)')).toBe('Fractured\nx');
    expect(ayuda('+80 to maximum Life (desecrated)')).toBe('Desecrated\nx');
    expect(ayuda('+80 to maximum Life')).toBe('x');
  });

  const con = (description: string, ...flags: string[]) => ({ description, flags: Object.fromEntries(flags.map((f) => [f, true])) });
  const ofertaDe = async (item: object) => {
    const t = new Trade(async (_m, url) => ({
      estado: 200, cache: false,
      cuerpo: url.includes('/search/') ? { id: 'q', total: 1, result: ['o'] } : { result: [{ id: 'o', listing: { price: { amount: 1, currency: 'divine' } }, item }] },
    }) as never, 'Liga');
    return (await t.buscar({})).ofertas[0];
  };

  it('en las ofertas sale de `flags`: el trade los manda todos en explicitMods', async () => {
    const o = await ofertaDe({
      rarity: 'Rare', name: 'N', baseType: 'Sapphire Ring', enchantMods: [con('e')], implicitMods: [con('i')], runeMods: ['r'],
      explicitMods: [con('x'), con('f', 'fractured'), con('d', 'desecrated'), con('c', 'crafted'), con('m', 'mutated'), 'y'],
    });
    expect(o.mods).toEqual(['e', 'i', 'r', 'x', 'f', 'd', 'c', 'm', 'y']);
    expect(o.tiposMods).toEqual(['enchant', 'implicit', 'rune', 'explicit', 'fractured', 'desecrated', 'crafted', 'mutated', 'explicit']);
    expect(o.textoPob).toContain('\n{fractured}f\n{desecrated}d\n{crafted}c\n{mutated}m\ny');
    expect(o.textoJuego).toContain('x\nf (fractured)\nd (desecrated)');
  });

  it('también con las listas separadas', async () => {
    const o = await ofertaDe({ fracturedMods: ['f'], explicitMods: ['x'], desecratedMods: ['d'] });
    expect(o.tiposMods).toEqual(['fractured', 'explicit', 'desecrated']);
  });

  it('los mutados de un Vaal Unique son explícitos con su color', () => {
    const item = parsearItem('Item Class: Rings\nRarity: Unique\nN\nSapphire Ring\n--------\nItem Level: 80\n--------\n{ Vaal Unique Modifier — Life }\n+80 to maximum Life\n{ Unique Modifier }\n+10 to Strength')!;
    expect(item.mods.map((m) => [m.tipo, claseMod(m)])).toEqual([['explicit', ' tm-mutated'], ['explicit', '']]);
    expect(leerMod('+80 to maximum Life (mutated)')).toMatchObject({ texto: '+80 to maximum Life', mutado: true });
  });

  it('solo llevan color los que no son normales ni implícitos', () => {
    expect(['fractured', 'desecrated', 'crafted', 'enchant', 'rune', 'mutated'].map(claseTipo)).not.toContain('');
    expect(['explicit', 'implicit', undefined].map(claseTipo)).toEqual(['', '', '']);
  });
});
