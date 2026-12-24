import { describe, expect, it } from 'vitest';
import { modsDeBase } from './bases';
import { guardarCopia, leerCopia, leerVisto, peticionDeOferta, planDeVisto, sePuedeCraftear } from './item-visto';
import { poolCompleto } from './crafteo';
import { parsearItem } from './item';
import { tiersObjetivo } from './planificador';
import { nombresAfijos, textoParaPob, type Oferta } from './trade';

const API = {
  rarity: 'Rare', name: 'Doom Loop', typeLine: 'Sapphire Ring', baseType: 'Sapphire Ring', ilvl: 80, identified: true,
  implicitMods: ['+25% to Cold Resistance'],
  fracturedMods: ['+85 to maximum Life'],
  explicitMods: ['+35% to [Resistances|Fire Resistance]', '+30% to Lightning Resistance', '7% increased Nonsense'],
};
const oferta = (extra: object = {}, o: Partial<Oferta> = {}): Oferta => ({ cantidad: 2, divisa: 'divine', baseCrafteable: true, textoPob: textoParaPob({ ...API, ...extra }), ...o });
const ok = async (o: Oferta) => {
  const r = await planDeVisto(peticionDeOferta(o)!);
  if ('error' in r) throw new Error(r.error);
  return r;
};

describe('craftear uno igual', () => {
  it('pasa los mods de una oferta a objetivos sobre una base limpia de su nivel', async () => {
    const { plan, texto, nombre, precio, fuera } = await ok(oferta());
    expect(parsearItem(texto)).toMatchObject({ rareza: 'Normal', base: 'Sapphire Ring', clase: 'Rings', nivelItem: 80, mods: [] });
    expect(plan.objetivos.map((o) => `${o.tipo}:${o.grupo}`).sort()).toEqual(['Prefix:IncreasedLife', 'Suffix:FireResistance', 'Suffix:LightningResistance']);
    expect({ nombre, precio, fuera }).toEqual({ nombre: 'Doom Loop', precio: { cantidad: 2, divisa: 'divine' }, fuera: ['7% increased Nonsense'] });
  });

  it('el peor tier de cada objetivo es el que lleva el item', async () => {
    const { plan, texto } = await ok(oferta());
    const pool = poolCompleto((await modsDeBase(parsearItem(texto)!))!);
    const fuego = plan.objetivos.find((o) => o.grupo === 'FireResistance')!;
    const [, min, max] = /\((\d+)-(\d+)\)/.exec(tiersObjetivo(pool, fuego, 80)[fuego.tierMin - 1].lineas[0])!;
    expect(35).toBeGreaterThanOrEqual(Number(min));
    expect(35).toBeLessThanOrEqual(Number(max));
  });

  it('con el nombre del afijo usa su tier aunque la calidad haya subido el número', async () => {
    const pool = (await modsDeBase(parsearItem((await ok(oferta())).texto)!))!.pool;
    const tiers = tiersObjetivo(pool, { grupo: 'FireResistance', tipo: 'Suffix' }, 80);
    const explicitMods = [{ description: '+35% to [Resistances|Fire Resistance]', mods: [{ name: tiers[4].afijo, tier: 'S5' }] }];
    const { plan } = await ok(oferta({ explicitMods }, { afijos: nombresAfijos(explicitMods) }));
    expect(plan.objetivos.find((o) => o.grupo === 'FireResistance')!.tierMin).toBe(5);
  });

  it('encuentra la base de un mágico entre sus afijos', async () => {
    const { plan } = await ok(oferta({ rarity: 'Magic', name: '', typeLine: 'Hale Sapphire Ring of the Lynx', fracturedMods: [], explicitMods: ['+35% to Fire Resistance'] }));
    expect(plan.base).toBe('Sapphire Ring');
    expect(plan.objetivos).toHaveLength(1);
  });

  it('lee el texto del juego, con el precio de la nota', () => {
    const v = leerVisto({ texto: 'Item Class: Rings\nRarity: Rare\nDusk Loop\nSapphire Ring\n--------\nItem Level: 78\n--------\n+25% to Cold Resistance (implicit)\n--------\n+58 to maximum Life\n--------\nNote: ~b/o 5 divine\n' })!;
    expect(v).toMatchObject({ nombre: 'Dusk Loop', lineaBase: 'Sapphire Ring', nivelItem: 78, precio: { cantidad: 5, divisa: 'divine' } });
    expect(v.explicitos.map((m) => m.texto)).toEqual(['+58 to maximum Life']);
  });

  it('no ofrece copiar únicos ni items sin identificar, y avisa de un texto que no es un item', async () => {
    expect(sePuedeCraftear(oferta({ rarity: 'Unique' }))).toBe(false);
    expect(sePuedeCraftear(oferta({ identified: false }))).toBe(false);
    expect(sePuedeCraftear(oferta({}, { baseCrafteable: undefined }))).toBe(false);
    expect(sePuedeCraftear(oferta({ corrupted: true }))).toBe(true);
    expect(await planDeVisto({ texto: 'hola' })).toHaveProperty('error');
  });

  it('la copia guardada conserva de dónde salió y descarta lo que no tiene su forma', async () => {
    const copia = { ...(await ok(oferta())), esfuerzo: 0.01 };
    const guardado = new Map<string, string>();
    guardarCopia(copia, { setItem: (k, v) => void guardado.set(k, v), removeItem: (k) => void guardado.delete(k) });
    expect(leerCopia({ getItem: (k) => guardado.get(k) ?? null })).toEqual(copia);
    expect(leerCopia({ getItem: () => '{"plan":{"base":"X","objetivos":[]},"texto":"","nombre":"Y"}' })).toBeNull();
    expect(leerCopia({ getItem: () => 'roto' })).toBeNull();
  });
});
