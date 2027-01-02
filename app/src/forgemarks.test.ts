import { describe, expect, it } from 'vitest';
import { modsDeBase } from './bases';
import { analizarCrafteo } from './crafteo';
import type { EstadoEmulador, ModEmulado } from './emulador';
import { reforjar } from './emulador-materiales';
import { parsearItem } from './item';
import { metodosParaObjetivo } from './planificador';
import { candidatosReforja, costeMedioReforja, probabilidadReforja, type Reforja } from './forgemarks';

const FRIO = 'ColdResistance';
// El ejemplo de poe2htc: botas de ES de nivel 64 con Fire Resistance, marcando Life Regeneration y buscando frío.
const botas = async (): Promise<Reforja> => {
  const mods = (await modsDeBase({ base: 'Sekhema Sandals', nivelItem: 64, rareza: 'Rare' }))!;
  return { pool: mods.pool, lado: 'Suffix', nivelItem: 64, ocupados: new Set(['FireResistance']) };
};
const porCiento = (r: Reforja, minimo: number, nivel = 0): number => 100 * probabilidadReforja(r, minimo, FRIO, nivel);

describe('Forgemarks', () => {
  // poe2htc publica 8,0 / 8,5 / 11,2 % (cualquier tier) y 1,3 / 2,8 / 5,6 % (31 % o más, nivel 60) sin decir sus pesos,
  // y no salen con los de la app. Lo que sí cuadra es la proporción entre ambas columnas: 6, 3 y 2 tiers de frío.
  it('deja los mismos tiers de frío que poe2htc con cada material', async () => {
    const r = await botas();
    expect([0, 35, 50].map((m) => Math.round(porCiento(r, m) / porCiento(r, m, 60)))).toEqual([6, 3, 2]);
  });

  it('con los pesos de la app da estas cifras', async () => {
    const r = await botas();
    expect([0, 35, 50].map((m) => porCiento(r, m).toFixed(1))).toEqual(['12.5', '12.8', '16.9']);
    expect([0, 35, 50].map((m) => porCiento(r, m, 60).toFixed(1))).toEqual(['2.1', '4.3', '8.4']);
  });

  it('deja el tier más alto de un mod que no llega al mínimo y no repite grupos', async () => {
    const r = await botas();
    const raridad = candidatosReforja(r, 50).filter((m) => m.grupo === 'ItemFoundRarityIncrease');
    expect(raridad.map((m) => m.nivel)).toEqual([40]);
    expect(candidatosReforja({ ...r, ocupados: new Set([FRIO]) }, 0).some((m) => m.grupo === FRIO)).toBe(false);
  });

  it('suma el item base a cada intento y no inventa precios', () => {
    expect(costeMedioReforja(0.1, 2, 3)).toBeCloseTo(50);
    expect(costeMedioReforja(0.1, 2)).toBeCloseTo(20);
    expect(costeMedioReforja(0.1, undefined, 3)).toBeUndefined();
    expect(costeMedioReforja(0, 2)).toBeUndefined();
  });

  it('el Planificador da con Greater y Perfect lo mismo que esta pestaña', async () => {
    const mods = (await modsDeBase({ base: 'Sekhema Sandals', nivelItem: 64, rareza: 'Rare' }))!;
    const item = parsearItem(['Item Class: Boots', 'Rarity: Rare', 'Doom Stride', 'Sekhema Sandals', '--------', 'Item Level: 64', '--------', '12 Life Regeneration per second', ''].join('\n'))!;
    const metodos = metodosParaObjetivo(analizarCrafteo(item, mods), { grupo: FRIO, tipo: 'Suffix', tierMin: 6 }, () => 1);
    const r: Reforja = { pool: mods.pool, lado: 'Suffix', nivelItem: 64, ocupados: new Set() };
    for (const [nombre, minimo] of [['Incurable Hide', 35], ['Undying Hide', 50]] as const) {
      expect(metodos.find((m) => m.nombre === nombre)!.prob).toBeCloseTo(probabilidadReforja(r, minimo, FRIO), 6);
    }
  });

  it('el emulador puede sacar el tier más alto de un mod que no llega al mínimo', async () => {
    const mods = (await modsDeBase({ base: 'Sekhema Sandals', nivelItem: 64, rareza: 'Rare' }))!;
    const marcado = { ...mods.pool.find((m) => m.grupo === 'LifeRegeneration')!, marca: 'Undying Hide' } as ModEmulado;
    const estado: EstadoEmulador = { rareza: 'Rare', nivelItem: 64, mods: [marcado], gasto: {}, historial: [], tipo: mods.tipo };
    const salidos = new Set<number>();
    for (let i = 0; i < 100; i++) {
      const r = reforjar(estado, mods, () => (i + 0.5) / 100);
      if ('error' in r) throw new Error(r.error);
      if (r.mods[0].grupo === 'ItemFoundRarityIncrease') salidos.add(r.mods[0].nivel);
    }
    expect([...salidos]).toEqual([40]);
  });
});
