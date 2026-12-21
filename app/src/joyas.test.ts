import { describe, expect, it } from 'vitest';
import { claseDeBase, modsDeBase, textoDeBase } from './bases';
import { analizarCrafteo, huecosLibres } from './crafteo';
import { aplicar, deshacer, esErrorEmulador, estadoInicial, puedeAplicar, type EstadoEmulador } from './emulador';
import { baseConocida, iconoBase } from './iconos-bases';
import { parsearItem } from './item';
import { monedasDelPlan, planificar, tiersObjetivo, type ObjetivoPlan } from './planificador';

const JOYAS = ['Ruby', 'Emerald', 'Sapphire', 'Diamond', 'Time-Lost Ruby', 'Time-Lost Emerald', 'Time-Lost Sapphire', 'Time-Lost Diamond'];

async function joya(base = 'Ruby') {
  const item = parsearItem(textoDeBase('Jewels', base, 82))!;
  return analizarCrafteo(item, (await modsDeBase(item))!);
}

const paso = (e: EstadoEmulador, pool: Parameters<typeof aplicar>[1], moneda: string, omen?: string): EstadoEmulador => {
  const r = aplicar(e, pool, moneda, omen);
  if (esErrorEmulador(r)) throw new Error(r.error);
  return r;
};

describe('joyas en Craft', () => {
  it('todas están incluidas, con prefijos, sufijos e icono', async () => {
    expect(claseDeBase({ tipo: 'Jewel' })).toBe('Jewels');
    for (const b of JOYAS) {
      const { pool } = (await joya(b)).modsPob;
      expect(pool.some((m) => m.tipo === 'Prefix' && m.peso > 0), b).toBe(true);
      expect(pool.some((m) => m.tipo === 'Suffix' && m.peso > 0), b).toBe(true);
      expect(iconoBase(b), b).toContain('/Jewels/');
    }
  });

  it('una joya rara tiene 2 huecos por lado; el resto de raros, 3', () => {
    expect(huecosLibres({ rareza: 'Rare', clase: 'Jewels' }, [])).toMatchObject({ prefijosLibres: 2, sufijosLibres: 2 });
    expect(huecosLibres({ rareza: 'Magic', clase: 'Jewels' }, [])).toMatchObject({ prefijosLibres: 1, sufijosLibres: 1 });
    expect(huecosLibres({ rareza: 'Rare', clase: 'Rings' }, [])).toMatchObject({ prefijosLibres: 3, sufijosLibres: 3 });
  });

  it('reconoce los tiers de una joya rara copiada', async () => {
    const texto = (l: string[]) => `Item Class: Jewels\nRarity: Rare\nOnslaught Heart\n${l[0]}\n--------\nItem Level: 82\n--------\n${l.slice(1).join('\n')}\n`;
    for (const l of [
      ['Ruby', '12% increased Fire Damage', '15% increased Critical Damage Bonus'],
      ['Time-Lost Sapphire', 'Small Passive Skills in Radius also grant 2% increased Cold Damage', 'Notable Passive Skills in Radius also grant 2% increased Cast Speed'],
    ]) {
      const item = parsearItem(texto(l))!;
      const c = analizarCrafteo(item, (await modsDeBase(item))!);
      expect(c.huecos, l[0]).toMatchObject({ prefijosOcupados: 1, prefijosLibres: 1, sufijosOcupados: 1, sufijosLibres: 1, sinClasificar: 0 });
    }
  });

  it('el emulador nunca pasa de 2 prefijos y 2 sufijos, tampoco tras deshacer', async () => {
    const { modsPob } = await joya();
    for (let i = 0; i < 30; i++) {
      let e = paso(estadoInicial(82, modsPob.tipo), modsPob.pool, 'Orb of Alchemy');
      expect(e.mods.filter((m) => m.tipo === 'Prefix')).toHaveLength(2);
      expect(e.mods).toHaveLength(4);
      expect(puedeAplicar(e, modsPob.pool, 'Exalted Orb')).toBe(false);
      e = paso(e, modsPob.pool, 'Orb of Annulment');
      expect(puedeAplicar(e, modsPob.pool, 'Exalted Orb', 'Omen of Greater Exaltation')).toBe(false);
      e = deshacer(paso(e, modsPob.pool, 'Exalted Orb'));
      e = paso(e, modsPob.pool, 'Exalted Orb');
      expect(puedeAplicar(e, modsPob.pool, 'Exalted Orb')).toBe(false);
    }
  });

  it('el planificador limita a 2 por lado y encuentra una ruta', async () => {
    const c = await joya();
    const objetivo = (tipo: 'Prefix' | 'Suffix'): ObjetivoPlan[] =>
      [...new Set(c.modsPob.pool.filter((m) => m.tipo === tipo && m.peso > 0).map((m) => m.grupo))]
        .map((grupo) => ({ grupo, tipo, tierMin: 9 })).filter((o) => tiersObjetivo(c.modsPob.pool, o, 82).length);
    const op = { precio: () => 1, precioBase: 1, simulaciones: 200 };
    expect(planificar(c, objetivo('Prefix').slice(0, 3), op)).toEqual({ error: 'Una joya rara admite como máximo 2 prefijos y 2 sufijos.' });
    const r = planificar(c, [...objetivo('Prefix').slice(0, 1), ...objetivo('Suffix').slice(0, 1)], op);
    expect('error' in r ? r.error : r.costeMedio).toBeGreaterThan(0);
    expect(monedasDelPlan(c.modsPob, 'Jewels').filter((m) => /Cranium|Jawbone|Rib|Collarbone/.test(m))).toEqual(['Preserved Cranium']);
  });
});

describe('iconos de bases', () => {
  it('frascos, amuletos de cinturón y reliquias', () => {
    for (const b of ['Ultimate Life Flask', 'Ultimate Mana Flask', 'Golden Charm', 'Urn Relic']) expect(iconoBase(b), b).toBeTruthy();
  });

  it('los nombres cortos de joya no tapan a otras bases', () => {
    expect(baseConocida(undefined, 'Burning Ruby Ring of Flames')).toBe('Ruby Ring');
    expect(baseConocida(undefined, 'Surgeon’s Ruby Charm of the Bear')).toBe('Ruby Charm');
    expect(baseConocida(undefined, 'Glowing Time-Lost Ruby of Ruin')).toBe('Time-Lost Ruby');
    expect(baseConocida(undefined, 'Glowing Ruby of Ruin')).toBe('Ruby');
  });
});
