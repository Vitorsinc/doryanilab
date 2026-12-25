import { describe, expect, it } from 'vitest';
import { leerMod, parsearItem, type Item, type Mod } from './item';
import { Trade } from './trade';

// Subconjunto de /api/trade2/data/stats: textos que el trade escribe distinto que el juego.
type Par = [string, string];
const grupo = (cat: string, pares: Par[]) => ({ id: cat, entries: pares.map(([id, text]) => ({ id: `${cat}.${id}`, text, type: cat })) });

const STATS = { result: [
  grupo('explicit', [
    ['stat_3917489142', "#% increased Rarity of Items found"],
    ['stat_1276056105', "#% increased Gold found in this Area (Gold Piles)"],
    ['stat_1276056105', "#% increased Gold found in Map (Gold Piles)"],
    ['stat_2306002879', "#% increased Rarity of Items found in Map"],
    ['stat_2777224821', "#% increased Quantity of Waystones found in Map"],
    ['stat_3873704640', "Map has #% increased Magic Monsters"],
    ['stat_231864447', "Area contains an additional Rare Chest"],
    ['stat_231864447', "Map contains an additional Rare Chest"],
    ['stat_434750362', "#% increased Area of Effect for Attacks per 10 Intelligence"],
    ['stat_3240183538', "Area contains an additional Strongbox"],
    ['stat_3240183538', "Map contains # additional Strongboxes"],
    ['stat_3962960008', "Delirium Encounters in Area are #% more likely to spawn Unique Bosses"],
    ['stat_3962960008', "Delirium Encounters in Map are #% more likely to spawn Unique Bosses"],
    ['stat_4104094246', "Unstable Breaches in Map take an additional second to collapse after timer is filled"],
    ['stat_2734787892', "Breach Hives in Map have an additional wave of Hiveborn Monsters"],
    ['stat_1602191394', "#% increased Rarity of Items found\nYour other Modifiers to Rarity of Items found do not apply"],
    ['stat_2323782229', "Slaying Rare Monsters in Area pauses the Delirium Mirror Timer for 1 second"],
    ['stat_2323782229', "Slaying Rare Monsters in Map pauses the Delirium Mirror Timer for 1 second"],
    ['stat_1109460697', "Expeditions contain 1 Additional Verisium Sentry in Map"],
    ['stat_3040603554', "Areas with Powerful Map Bosses contain an additional Strongbox"],
    ['stat_3040603554', "Map contains an additional Strongbox"],
    ['stat_3226351972', "Delirium Fog in Area lasts # additional seconds before dissipating"],
    ['stat_3226351972', "Delirium Fog in Map lasts # additional seconds before dissipating"],
    ['stat_120737942', "Ritual Altars in Area allow rerolling Favours an additional time"],
    ['stat_120737942', "Ritual Altars in Map allow rerolling Favours an additional time"],
    ['stat_2261942307', "#% increased Rarity of Items found\nYour other Modifiers to Rarity of Items found do not apply"]
  ]),
  grupo('implicit', [
    ['stat_4041853756', "Adds Irradiated to a Map \n# use remaining"],
    ['stat_2219129443', "Adds an Otherworldy Breach to a Map \n# use remaining"],
    ['stat_1714888636', "Adds a Kalguuran Expedition to a Map \n# use remaining"],
    ['stat_3879011313', "Adds a Mirror of Delirium to a Map \n# use remaining"],
    ['stat_3376302538', "Empowers the Map Boss of a Map \n# use remaining"],
    ['stat_3166002380', "Adds Ritual Altars to a Map \n# use remaining"],
    ['stat_2369421690', "Adds Abysses to a Map \n# use remaining"],
    ['stat_3035440454', "Adds Vaal Beacons to a Map \n# use remaining"]
  ]),
] };

const trade = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
trade.indexarStats(STATS);

const TABLET = `Item Class: Tablet
Rarity: Rare
Interdimensional Injunction
Delirium Tablet
--------
Item Level: 80
--------
Adds a Mirror of Delirium to a Map (implicit)
10 uses remaining (implicit)
--------
Delirium Encounters in Map are 15% more likely to spawn Unique Bosses
Map contains 2 additional Rare Chests
39% increased Quantity of Waystones found in Map
Map has 35% increased Magic Monsters
--------
Can be used in a personal Map Device to add modifiers to a Map.`;

const mods = (lineas: string[]): Mod[] => lineas.map((l) => leerMod(l)!);
const filtrar = (lineas: string[], tolerancia = 0) =>
  trade.filtros({ clase: 'Tablet', rareza: 'Rare', mods: mods(lineas) } as Item, tolerancia);
const resumen = (lineas: string[]) => filtrar(lineas).map((f) => [f.statId, f.min, f.activo]);
const emparejar = (linea: string) => trade.emparejar(leerMod(linea)!, 'Tablet');

describe('tablets: textos del juego frente a los del trade', () => {
  it('reconoce la tablet entera, con 2 cofres y 10 usos de mínimo', () => {
    const item = parsearItem(TABLET)!;
    const f = trade.filtros(item, 0);
    expect(f.map((x) => x.mod)).toEqual(item.mods);
    f.forEach((x, i) => expect(x.mod).toBe(item.mods[i]));
    expect(f.map((x) => [x.statId, x.min, x.activo])).toEqual([
      ['implicit.stat_3879011313', undefined, false],
      ['implicit.stat_3879011313', 10, false],
      ['explicit.stat_3962960008', 15, true],
      ['explicit.stat_231864447', 2, true],
      ['explicit.stat_2777224821', 39, true],
      ['explicit.stat_3873704640', 35, true],
    ]);
    expect(f[1].minBase).toBe(10);
    expect(f[0].statTexto).toBe(f[1].statTexto);
  });

  it.each([
    ['Adds Irradiated to a Map', 'stat_4041853756'],
    ['Adds an Otherworldy Breach to a Map', 'stat_2219129443'],
    ['Adds a Kalguuran Expedition to a Map', 'stat_1714888636'],
    ['Adds a Mirror of Delirium to a Map', 'stat_3879011313'],
    ['Empowers the Map Boss of a Map', 'stat_3376302538'],
    ['Adds Ritual Altars to a Map', 'stat_3166002380'],
    ['Adds Abysses to a Map', 'stat_2369421690'],
    ['Adds Vaal Beacons to a Map', 'stat_3035440454'],
  ])('implícito «%s», con varios usos y con uno', (texto, id) => {
    for (const [usos, n] of [['8 uses remaining', 8], ['1 use remaining', 1]] as const) {
      expect(resumen([`${texto} (implicit)`, `${usos} (implicit)`])).toEqual([
        [`implicit.${id}`, undefined, false],
        [`implicit.${id}`, n, false],
      ]);
    }
  });

  it.each([
    ['Map contains 2 additional Rare Chests', 'stat_231864447', 2],
    ['Breach Hives in Map have 2 additional waves of Hiveborn Monsters', 'stat_2734787892', 2],
    ['Ritual Altars in Map allow rerolling Favours 2 additional times', 'stat_120737942', 2],
    ['Unstable Breaches in Map take 120 additional seconds to collapse after timer is filled', 'stat_4104094246', 120],
    ['Slaying Rare Monsters in Map pauses the Delirium Mirror Timer for 4 seconds', 'stat_2323782229', 4],
    ['Expeditions contain 2 Additional Verisium Sentries in Map', 'stat_1109460697', 2],
    ['35% increased Gold found in Map', 'stat_1276056105', 35],
    ['12% increased Area of Effect for Attacks per 10 Intelligence', 'stat_434750362', 12],
  ])('«%s»', (linea, id, min) => {
    expect(resumen([linea])).toEqual([[`explicit.${id}`, min, true]]);
  });

  it('el mínimo de un acierto laxo sigue la tolerancia', () => {
    expect(filtrar(['35% increased Gold found in Map'], 0.1)[0].min).toBe(31);
  });

  it('un número fijo del trade que no coincide no empareja', () => {
    expect(emparejar('12% increased Area of Effect for Attacks per 15 Intelligence')).toBeUndefined();
  });

  it('el valor invertido de un «reduced» laxo no pone mínimo', () => {
    expect(resumen(['35% reduced Gold found in Map'])).toEqual([['explicit.stat_1276056105', undefined, true]]);
  });

  it('el texto exacto no cambia y «additional» añade los homónimos', () => {
    const una = emparejar('Map contains an additional Strongbox')!;
    expect([una.stat.id, una.alternativas]).toEqual(['explicit.stat_3040603554', ['explicit.stat_3240183538']]);
    expect(filtrar(['Map contains an additional Strongbox'])[0].min).toBeUndefined();
    const varias = emparejar('Map contains 2 additional Strongboxes')!;
    expect([varias.stat.id, varias.alternativas]).toEqual(['explicit.stat_3240183538', ['explicit.stat_3040603554']]);
    const oro = emparejar('Map has 35% increased Magic Monsters')!;
    expect([oro.stat.id, oro.alternativas]).toEqual(['explicit.stat_3873704640', []]);
  });

  it('el bloque de rareza de un único gana a la línea suelta', () => {
    const f = filtrar(['50% increased Rarity of Items found', 'Your other Modifiers to Rarity of Items found do not apply']);
    expect(f.map((x) => [x.statId, x.statAlternativas, x.min, x.activo])).toEqual([
      ['explicit.stat_1602191394', ['explicit.stat_2261942307'], 50, true],
      ['explicit.stat_1602191394', ['explicit.stat_2261942307'], undefined, false],
    ]);
  });

  it('no forma bloques entre mods de distinto tipo', () => {
    expect(resumen(['Adds Irradiated to a Map (implicit)', '10 uses remaining'])).toEqual([
      [undefined, undefined, false],
      [undefined, undefined, false],
    ]);
  });

  it('un bloque va una sola vez en la consulta, también en la de la web', () => {
    const item = parsearItem(TABLET)!;
    const f = trade.filtros(item, 0);
    for (const web of [false, true]) {
      // Como en el enlace de una guía: todo lo reconocido, marcado.
      const c = trade.consulta(item, f.map((x) => ({ ...x, activo: true })), { estado: 'online', mismaBase: false, web });
      const q = c.query as { stats: Array<{ filters: Array<{ id: string; value?: unknown }> }> };
      expect(q.stats[0].filters.filter((x) => x.id === 'implicit.stat_3879011313')).toEqual([
        { id: 'implicit.stat_3879011313', value: { min: 10 }, disabled: false },
      ]);
    }
  });
});
