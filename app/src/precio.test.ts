import { describe, expect, it } from 'vitest';
import { parsearItem } from './item';
import { Ninja, paginaNinja, slugLiga } from './ninja';
import { buscaSola, resumirOfertas, valorar } from './precio';
import type { Peticion } from './red';
import { estadoParaItem, haceCuanto, parsearLimite, puedeElegirBase, rangoInvalido, textoParaPob, textosMods, Trade, valorFiltro } from './trade';
import { ANILLO_RARO, CARCAJ_AVANZADO, EXALTED, GEMA_HABILIDAD, GEMA_SIN_TALLAR, GEMA_SOPORTE, UNICO } from './test/ejemplos';

// Respuestas con la forma documentada en https://poe.ninja/docs/api (lines + core).
const exchangeCurrency = {
  core: {
    primary: 'divine', secondary: 'exalted', rates: { exalted: 400, chaos: 30 },
    items: [{ id: 'divine', name: 'Divine Orb' }, { id: 'exalted', name: 'Exalted Orb', detailsId: 'exalted-orb' }],
  },
  lines: [{ id: 'divine', primaryValue: 1 }, { id: 'exalted', primaryValue: 0.0025, volumePrimaryValue: 900 }],
};
const unicos = {
  lines: [
    { name: 'Tabula Rasa', baseType: 'Simple Robe', primaryValue: 0.5, listingCount: 40 },
    { name: 'Tabula Rasa', baseType: 'Simple Robe', primaryValue: 3, listingCount: 2, corrupted: true },
  ],
};

function falsa(llamadas: string[]): Peticion {
  return async (_m, url) => {
    llamadas.push(url);
    if (url.includes('exchange/current') && url.includes('type=Currency')) return { estado: 200, cuerpo: exchangeCurrency, cache: false };
    if (url.includes('type=UniqueArmours')) return { estado: 200, cuerpo: unicos, cache: false };
    return { estado: 404, cuerpo: null, cache: false };
  };
}

describe('buscaSola', () => {
  it('los únicos y los mapas se buscan a mano; lo demás, al copiarlo', () => {
    expect(buscaSola({ rareza: 'Unique' }, false)).toBe(false);
    expect(buscaSola({ rareza: 'Rare' }, true)).toBe(false);
    expect(buscaSola({ rareza: 'Rare' }, false)).toBe(true);
    expect(buscaSola({ rareza: 'Magic' }, false)).toBe(true);
  });
});

describe('valorar', () => {
  it('pone precio a currency con poe.ninja y multiplica la pila', async () => {
    const ninja = new Ninja(falsa([]), 'Liga');
    const v = await valorar(parsearItem(EXALTED)!, ninja);
    expect(v.tipo).toBe('exchange');
    if (v.tipo !== 'exchange') return;
    expect(v.precio.valor).toBe(0.0025);
    expect(v.total).toBeCloseTo(3.085);
    expect(ninja.divisas.formatear(v.precio.valor)).toBe('1 ex');
    expect(ninja.divisas.formatear(v.total!)).toBe('3,08 div');
  });

  it('pone precio a únicos con la variante más ofertada primero', async () => {
    const v = await valorar(parsearItem(UNICO)!, new Ninja(falsa([]), 'Liga'));
    expect(v.tipo).toBe('unico');
    if (v.tipo === 'unico') expect(v.variantes.map((x) => x.valor)).toEqual([0.5, 3]);
  });

  it('manda los raros al trade', async () => {
    const llamadas: string[] = [];
    expect((await valorar(parsearItem(ANILLO_RARO)!, new Ninja(falsa(llamadas), 'Liga'))).tipo).toBe('trade');
    expect(llamadas).toHaveLength(0);
  });

  it('manda al trade las gemas talladas y las sin tallar que no estén en poe.ninja', async () => {
    const ninja = new Ninja(falsa([]), 'Liga');
    expect((await valorar(parsearItem(GEMA_HABILIDAD)!, ninja)).tipo).toBe('trade');
    expect((await valorar(parsearItem(GEMA_SOPORTE)!, ninja)).tipo).toBe('trade');
    expect((await valorar(parsearItem(GEMA_SIN_TALLAR)!, ninja)).tipo).toBe('trade');
  });

  it('valora por poe.ninja las gemas sin tallar y lineage que sí existan', async () => {
    const ninja = new Ninja(falsa([]), 'Liga');
    ninja.indexarExchange('UncutGems', {
      items: [{ id: 'uncut-19', name: 'Uncut Skill Gem (Level 19)', detailsId: 'uncut-skill-gem-19' }],
      lines: [{ id: 'uncut-19', primaryValue: 0.25 }],
    });
    ninja.indexarExchange('LineageSupportGems', {
      items: [{ id: 'rakiata', name: "Rakiata's Flow", detailsId: 'rakiatas-flow' }],
      lines: [{ id: 'rakiata', primaryValue: 2 }],
    });
    const uncut = await valorar(parsearItem(GEMA_SIN_TALLAR)!, ninja);
    expect(uncut).toMatchObject({ tipo: 'exchange', precio: { valor: 0.25, tipo: 'UncutGems' } });
    const lineage = await valorar(parsearItem(GEMA_SOPORTE.replace('Brutality I', "Rakiata's Flow"))!, ninja);
    expect(lineage).toMatchObject({ tipo: 'exchange', precio: { valor: 2, tipo: 'LineageSupportGems' } });
  });
});

describe('enlaces a poe.ninja', () => {
  it('usa el nombre de página de la web, que no siempre es el tipo de la API', () => {
    expect(paginaNinja('Ritual')).toBe('omens');
    expect(paginaNinja('Delirium')).toBe('liquid-emotions');
    expect(paginaNinja('Breach')).toBe('breach-catalyst');
    expect(paginaNinja('Abyss')).toBe('abyssal-bones');
    expect(paginaNinja('UniqueSanctumRelics')).toBe('unique-relics');
    expect(paginaNinja('LineageSupportGems')).toBe('lineage-support-gems');
    expect(paginaNinja('PrecursorTablets')).toBe('precursor-tablets');
  });

  it('usa el slug de liga de poe.ninja (sin guiones) y el detailsId', () => {
    expect(slugLiga('Conquerors of Wraeclast')).toBe('conquerorsofwraeclast');
    expect(slugLiga('HC Conquerors of Wraeclast')).toBe('conquerorsofwraeclasthc');
    expect(slugLiga('Standard')).toBe('standard');
    expect(slugLiga('Early Access')).toBe('earlyaccess');
    const ninja = new Ninja(falsa([]), 'Conquerors of Wraeclast');
    ninja.indexarExchange('Currency', {
      items: [{ id: 'chance', name: 'Orb of Chance', detailsId: 'orb-of-chance' }],
      lines: [{ id: 'chance', primaryValue: 0.04 }],
    });
    expect(ninja.buscarExchange('Orb of Chance')?.enlace).toBe(
      'https://poe.ninja/poe2/economy/conquerorsofwraeclast/currency/orb-of-chance',
    );
  });
});

describe('Trade', () => {
  const stats = {
    result: [
      { id: 'explicit', entries: [
        { id: 'explicit.stat_life', text: '+# to maximum Life', type: 'explicit' },
        { id: 'explicit.stat_fire', text: '+#% to Fire Resistance', type: 'explicit' },
        { id: 'explicit.stat_adds', text: 'Adds # to # Physical Damage to Attacks', type: 'explicit' },
        { id: 'explicit.stat_mana', text: '#% increased Mana Cost of Skills', type: 'explicit' },
        { id: 'explicit.stat_es', text: '+# to maximum Energy Shield', type: 'explicit' },
        { id: 'explicit.stat_es_local', text: '+# to maximum Energy Shield (Local)', type: 'explicit' },
      ] },
      { id: 'implicit', entries: [{ id: 'implicit.stat_cold', text: '+#% to Cold Resistance', type: 'implicit' }] },
    ],
  };

  it('empareja mods con estadísticas y construye la consulta', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats(stats);
    const item = parsearItem(ANILLO_RARO)!;
    const f = t.filtros(item, 0.1);
    expect(f.map((x) => [x.statId, x.min, x.activo])).toEqual([
      ['implicit.stat_cold', 18, false],
      ['explicit.stat_life', 46, true],
      ['explicit.stat_fire', 13, true],
      ['explicit.stat_adds', 4, true],
      ['explicit.stat_mana', undefined, true],
    ]);
    // Con tolerancia 0 (por defecto) el mínimo es el valor exacto del objeto.
    expect(t.filtros(item, 0).map((x) => [x.statId, x.min])).toEqual([
      ['implicit.stat_cold', 20],
      ['explicit.stat_life', 52],
      ['explicit.stat_fire', 15],
      ['explicit.stat_adds', 5],
      ['explicit.stat_mana', undefined],
    ]);
    const c = t.consulta(item, f, { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
    expect(c.query.stats[0].filters).toHaveLength(4);
    expect(c.query.filters.type_filters.filters).toEqual({ rarity: { option: 'nonunique' }, category: { option: 'accessory.ring' } });
    expect(c.query.type).toBeUndefined();
  });

  it('value de la query: min solo, max solo, ambos, ninguno e intercambio', () => {
    expect(valorFiltro({})).toEqual({});
    expect(valorFiltro({ min: 10 })).toEqual({ value: { min: 10 } });
    expect(valorFiltro({ max: 20 })).toEqual({ value: { max: 20 } });
    expect(valorFiltro({ min: 10, max: 20 })).toEqual({ value: { min: 10, max: 20 } });
    expect(valorFiltro({ min: 0, max: 0 })).toEqual({ value: { min: 0, max: 0 } });
    expect(valorFiltro({ min: 30, max: 5 })).toEqual({ value: { min: 5, max: 30 } });
    expect(rangoInvalido({ min: 30, max: 5 })).toBe(true);
    expect(rangoInvalido({ min: 5 })).toBe(false);
  });

  it('parsea límites escritos a mano', () => {
    expect(parsearLimite(' 12,5 ')).toBe(12.5);
    expect(parsearLimite('-3')).toBe(-3);
    expect(parsearLimite('')).toBeUndefined();
    expect(parsearLimite('abc')).toBeUndefined();
    expect(parsearLimite('1e5')).toBeUndefined();
  });

  it('la consulta envía max junto a min solo si están definidos', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats(stats);
    const item = parsearItem(ANILLO_RARO)!;
    const f = t.filtros(item, 0.1);
    f[1].max = 60; f[2].min = undefined;
    const c = t.consulta(item, f, { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
    const por = Object.fromEntries(c.query.stats[0].filters.map((x: any) => [x.id, x.value]));
    expect(por['explicit.stat_life']).toEqual({ min: 46, max: 60 });
    expect(por['explicit.stat_fire']).toBeUndefined();
    expect(por['explicit.stat_adds']).toEqual({ min: 4 });
    expect(t.enlaceWeb(c)).toContain(encodeURIComponent('"max":60'));
  });

  it('elige la versión local en armaduras', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats(stats);
    const mod = { texto: '+40 to maximum Energy Shield', tipo: 'explicit' as const, valores: [40] };
    expect(t.emparejar(mod, 'Helmets')?.stat.id).toBe('explicit.stat_es_local');
    expect(t.emparejar(mod, 'Rings')?.stat.id).toBe('explicit.stat_es');
  });

  it('empareja y filtra mods negativos explícitos sin empeorar el mínimo con tolerancia', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({
      result: [
        { id: 'explicit', entries: [
          { id: 'explicit.stat_fire', text: '+#% to Fire Resistance', type: 'explicit' },
          { id: 'explicit.stat_cold', text: '+#% to Cold Resistance', type: 'explicit' },
          { id: 'explicit.stat_light', text: '+#% to Lightning Resistance', type: 'explicit' },
          { id: 'explicit.stat_rarity', text: '#% increased Rarity of Items found', type: 'explicit' },
          { id: 'explicit.stat_minion_res', text: 'Minions have +#% to all Elemental Resistances', type: 'explicit' },
          { id: 'explicit.stat_mana_cost', text: '-# to Total Mana Cost of Skills', type: 'explicit' },
        ] },
      ],
    });
    const ventor = parsearItem(`Item Class: Rings
Rarity: Unique
Ventor's Gamble
Gold Ring
--------
Item Level: 80
--------
5% reduced Rarity of Items found
-36% to Fire Resistance
-36% to Cold Resistance
+5% to Lightning Resistance
Minions have -10% to all Elemental Resistances
-5 to Total Mana Cost of Skills`)!;
    const f0 = t.filtros(ventor, 0);
    expect(f0.map((x) => [x.statId, x.min, x.minBase, x.invertido ?? false])).toEqual([
      ['explicit.stat_rarity', undefined, undefined, true],
      ['explicit.stat_fire', -36, -36, false],
      ['explicit.stat_cold', -36, -36, false],
      ['explicit.stat_light', 5, 5, false],
      ['explicit.stat_minion_res', -10, -10, false],
      ['explicit.stat_mana_cost', 5, 5, false],
    ]);
    const f10 = t.filtros(ventor, 0.1);
    expect(f10.map((x) => x.min)).toEqual([undefined, -36, -36, 4, -10, 4]);
    const c = t.consulta(ventor, f0, { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
    const por = Object.fromEntries(c.query.stats[0].filters.map((x: any) => [x.id, x.value]));
    expect(por['explicit.stat_fire']).toEqual({ min: -36 });
    expect(por['explicit.stat_cold']).toEqual({ min: -36 });
    expect(por['explicit.stat_minion_res']).toEqual({ min: -10 });
    expect(por['explicit.stat_mana_cost']).toEqual({ min: 5 });
  });

  it('empareja el mod negativo de Deflection de Atziri\'s Step con Prevent #% of Damage from Deflected Hits', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({
      result: [
        { id: 'explicit', entries: [
          { id: 'explicit.stat_3033371881', text: 'Gain Deflection Rating equal to #% of Evasion Rating', type: 'explicit' },
          { id: 'explicit.stat_3552135623', text: 'Prevent #% of Damage from Deflected Hits', type: 'explicit' },
          { id: 'explicit.stat_2252419505', text: 'Cannot be Light Stunned by Deflected Hits', type: 'explicit' },
        ] },
        { id: 'implicit', entries: [
          { id: 'implicit.stat_3552135623', text: 'Prevent #% of Damage from Deflected Hits', type: 'implicit' },
        ] },
      ],
    });
    const botas = parsearItem(`Item Class: Boots
Rarity: Unique
Atziri's Step
Cinched Boots
--------
Item Level: 79
--------
Gain Deflection Rating equal to 47% of Evasion Rating
-12% to amount of Damage Prevented by Deflection
Cannot be Light Stunned by Deflected Hits`)!;
    const f = t.filtros(botas, 0);
    expect(f.map((x) => [x.statId, x.min, x.minBase, x.activo])).toEqual([
      ['explicit.stat_3033371881', 47, 47, true],
      ['explicit.stat_3552135623', -12, -12, true],
      ['explicit.stat_2252419505', undefined, undefined, true],
    ]);
    const c = t.consulta(botas, f, { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
    const por = Object.fromEntries(c.query.stats[0].filters.map((x: any) => [x.id, x.value]));
    expect(por['explicit.stat_3552135623']).toEqual({ min: -12 });
    // Con tolerancia no debe empeorar un mínimo negativo
    const f10 = t.filtros(botas, 0.1);
    expect(f10[1].min).toBe(-12);
    // Variante positiva del mismo mod (p. ej. +8%) conserva signo positivo
    const empPos = t.emparejar({ texto: '+8% to amount of Damage Prevented by Deflection', tipo: 'implicit', valores: [8] }, 'Boots');
    expect(empPos?.stat.id).toBe('implicit.stat_3552135623');
    expect(empPos?.signo).toBe(1);
  });

  it('empareja inversiones bidireccionales, antónimos negativos y alias de redacción de trade2', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({
      result: [
        { id: 'explicit', entries: [
          { id: 'explicit.stat_644456512', text: '#% reduced Flask Charges used', type: 'explicit' },
          { id: 'explicit.stat_474294393', text: '#% reduced Mana Cost of Skills', type: 'explicit' },
          { id: 'explicit.stat_1613322341', text: 'Enemies Immobilised by you take #% less Damage', type: 'explicit' },
          { id: 'explicit.stat_3695891184', text: 'Gain # Life per enemy killed', type: 'explicit' },
          { id: 'explicit.stat_2023107756', text: 'Recover #% of maximum Life on Kill', type: 'explicit' },
          { id: 'explicit.stat_2267564181', text: 'Require # additional enemies to be Surrounded', type: 'explicit' },
          { id: 'explicit.stat_30642521', text: 'You can apply # additional Curses', type: 'explicit' },
          { id: 'explicit.stat_4224965099', text: 'Lightning Damage of Enemies Hitting you is Lucky', type: 'explicit' },
          { id: 'explicit.stat_53386210', text: '#% increased Spirit Reservation Efficiency of Skills', type: 'explicit' },
          { id: 'explicit.stat_3146310524', text: 'Dazes on Hit', type: 'explicit' },
          { id: 'explicit.stat_3885634897', text: '#% chance to Poison on Hit with this weapon', type: 'explicit' },
          { id: 'explicit.stat_2480498143', text: '#% of Skill Mana Costs Converted to Life Costs', type: 'explicit' },
          { id: 'explicit.stat_599320227', text: '#% chance for Trigger skills to refund half of Energy Spent', type: 'explicit' },
          { id: 'explicit.stat_1555237944', text: '#% chance when you gain a Charge to gain an additional Charge', type: 'explicit' },
        ] },
      ],
    });
    const item = parsearItem(`Item Class: Rings
Rarity: Unique
Test Unique
Gold Ring
--------
Item Level: 80
--------
20% increased Flask Charges used
15% increased Mana Cost of Skills
Enemies Immobilised by you take 25% more Damage
Lose 10 Life per enemy killed
Lose 5% of maximum Life on Kill
Require 5 fewer enemies to be Surrounded
You can apply one fewer Curse
Lightning Damage of Enemies Hitting you is Unlucky
12% increased Spirit Reservation Efficiency
15% chance to Daze on Hit
Always Poison on Hit with this weapon
Skill Mana Costs Converted to Life Costs
Trigger skills refund half of Energy spent
Gain an additional Charge when you gain a Charge`)!;
    const f = t.filtros(item, 0);
    expect(f.map((x) => [x.statId, x.min, x.invertido ?? false])).toEqual([
      ['explicit.stat_644456512', undefined, true],
      ['explicit.stat_474294393', undefined, true],
      ['explicit.stat_1613322341', undefined, true],
      ['explicit.stat_3695891184', undefined, true],
      ['explicit.stat_2023107756', undefined, true],
      ['explicit.stat_2267564181', undefined, true],
      ['explicit.stat_30642521', undefined, true],
      ['explicit.stat_4224965099', undefined, true],
      ['explicit.stat_53386210', 12, false],
      ['explicit.stat_3146310524', 15, false],
      ['explicit.stat_3885634897', 100, false],
      ['explicit.stat_2480498143', 100, false],
      ['explicit.stat_599320227', 100, false],
      ['explicit.stat_1555237944', 100, false],
    ]);
  });

  it('buscar por la base del item: type en vez de categoría, y solo donde se puede elegir', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    const item = parsearItem(ANILLO_RARO)!;
    const q = (mismaBase: boolean) => (t.consulta(item, [], { estado: 'online', mismaBase }) as { query: Record<string, any> }).query;
    expect(q(true).type).toBe('Sapphire Ring');
    expect(q(true).filters.type_filters.filters.category).toBeUndefined();
    expect(q(false).type).toBeUndefined();
    expect(q(false).filters.type_filters.filters.category).toEqual({ option: 'accessory.ring' });
    expect(puedeElegirBase(item)).toBe(true);
    expect(puedeElegirBase({ ...item, rareza: 'Unique' })).toBe(false); // siempre va por nombre y base
    expect(puedeElegirBase({ ...item, base: '' })).toBe(false); // mágicos
    expect(puedeElegirBase({ ...item, clase: 'Waystones' })).toBe(false); // sin categoría: ya va por base
  });

  it('frascos, charms y mapas mágicos no se buscan en todo el trade', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    const q = (clase: string, nombre: string, base = '') => (t.consulta(
      { ...parsearItem(ANILLO_RARO)!, rareza: 'Magic', clase, nombre, base }, [], { estado: 'online', mismaBase: false },
    ) as { query: Record<string, any> }).query;
    const categoria = (x: Record<string, any>) => x.filters.type_filters.filters.category?.option;
    expect(categoria(q('Life Flasks', 'Seething Ultimate Life Flask of Craving'))).toBe('flask.life');
    expect(categoria(q('Charms', "Surgeon's Ruby Charm"))).toBe('flask.charm');
    expect(categoria(q('Expedition Logbooks', 'Brimming Expedition Logbook'))).toBe('map.logbook');
    expect(categoria(q('Trial Coins', 'Djinn Barya'))).toBe('map.barya');
    expect(categoria(q('Inscribed Ultimatum', 'Inscribed Ultimatum'))).toBe('map.ultimatum');
    expect(q('Life Flasks', 'x', 'Ultimate Life Flask')).toMatchObject({ type: 'Ultimate Life Flask' });
    const mapa = q('Waystones', 'Chilling Waystone (Tier 5) of Fire');
    expect(mapa.type).toBe('Waystone (Tier 5)');
    expect(categoria(mapa)).toBeUndefined();
  });

  it('mods con varios ids en el trade: busca cualquiera de ellos', () => {
    // Ids reales (2026-12-21). El crítico está repetido sin "(Local)": con solo el primero, las armas daban 0 ofertas.
    // La velocidad de ataque de los guantes es la global aunque sean una pieza de armadura.
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({ result: [{ id: 'explicit', entries: [
      { id: 'explicit.stat_587431675', text: '#% increased Critical Hit Chance', type: 'explicit' },
      { id: 'explicit.stat_2375316951', text: '#% increased Critical Hit Chance', type: 'explicit' },
      { id: 'explicit.stat_210067635', text: '#% increased Attack Speed (Local)', type: 'explicit' },
      { id: 'explicit.stat_681332047', text: '#% increased Attack Speed', type: 'explicit' },
      { id: 'explicit.stat_vida', text: '# to maximum Life', type: 'explicit' },
    ] }] });
    const stats = (clase: string, texto: string, v: number) => {
      const item = { ...parsearItem(ANILLO_RARO)!, clase, mods: [
        { texto, tipo: 'explicit' as const, valores: [v] },
        { texto: '+50 to maximum Life', tipo: 'explicit' as const, valores: [50] },
      ] };
      const c = t.consulta(item, t.filtros(item, 0.1), { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
      return c.query.stats;
    };
    const uno = (min: number, ...ids: string[]) => ({
      type: 'count', value: { min: 1 }, filters: ids.map((id) => ({ id: `explicit.stat_${id}`, value: { min }, disabled: false })),
    });
    const vida = { type: 'and', filters: [{ id: 'explicit.stat_vida', value: { min: 45 }, disabled: false }] };
    expect(stats('Two Hand Swords', '26% increased Critical Hit Chance', 26)).toEqual([vida, uno(23, '587431675', '2375316951')]);
    expect(stats('Gloves', '10% increased Attack Speed', 10)).toEqual([vida, uno(9, '210067635', '681332047')]);
  });

  it('consulta web: todos los mods, los marcados activados y el resto desactivados', async () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({ result: [{ id: 'explicit', entries: [
      { id: 'explicit.stat_587431675', text: '#% increased Critical Hit Chance', type: 'explicit' },
      { id: 'explicit.stat_2375316951', text: '#% increased Critical Hit Chance', type: 'explicit' },
      { id: 'explicit.stat_vida', text: '# to maximum Life', type: 'explicit' },
      { id: 'explicit.stat_mana', text: '# to maximum Mana', type: 'explicit' },
    ] }] });
    const item = { ...parsearItem(ANILLO_RARO)!, clase: 'Two Hand Swords', mods: [
      { texto: '26% increased Critical Hit Chance', tipo: 'explicit' as const, valores: [26] },
      { texto: '+50 to maximum Life', tipo: 'explicit' as const, valores: [50] },
      { texto: '+30 to maximum Mana', tipo: 'explicit' as const, valores: [30] },
    ] };
    const op = { estado: 'online', mismaBase: false };
    const q = (f: ReturnType<Trade['filtros']>, web?: boolean) =>
      (t.consulta(item, f, { ...op, web }) as { query: Record<string, any> }).query.stats;
    const f = t.filtros(item, 0);
    f[1].activo = true; f[2].activo = false; f[0].activo = false;
    // Sin web (o web false) la consulta no cambia: solo los marcados.
    expect(q(f, false)).toEqual(q(f));
    expect(q(f)).toEqual([{ type: 'and', filters: [{ id: 'explicit.stat_vida', value: { min: 50 }, disabled: false }] }]);
    // Con web: todos; el de varios ids desmarcado va como filtro simple desactivado, no en un count.
    expect(q(f, true)).toEqual([{ type: 'and', filters: [
      { id: 'explicit.stat_587431675', value: { min: 26 }, disabled: true },
      { id: 'explicit.stat_vida', value: { min: 50 }, disabled: false },
      { id: 'explicit.stat_mana', value: { min: 30 }, disabled: true },
    ] }]);
    // Marcado: sigue en count.
    f[0].activo = true;
    expect(q(f, true)[1]).toEqual({
      type: 'count', value: { min: 1 },
      filters: ['587431675', '2375316951'].map((id) => ({ id: `explicit.stat_${id}`, value: { min: 26 }, disabled: false })),
    });
  });

  it('buscar devuelve el enlace de la consulta web cuando se pasa', async () => {
    const http: Peticion = async (m) => (m === 'POST'
      ? { estado: 200, cuerpo: { id: 'abc', result: [], total: 0 }, cache: false }
      : { estado: 200, cuerpo: {}, cache: false });
    const t = new Trade(http, 'Mi Liga');
    const web = { query: { stats: [{ type: 'and', filters: [{ id: 'x', disabled: true }] }] } };
    expect((await t.buscar({}, 10, web)).enlace).toBe(t.enlaceWeb(web));
    expect((await t.buscar({})).enlace).toContain('/Mi%20Liga/abc');
  });

  it('carcaj (copia avanzada): el implícito va como implicit.* y desmarcado, no como explicit.*', () => {
    // Ids reales de /api/trade2/data/stats. Con explicit.stat_3032590688 activo el trade daba 0 ofertas.
    const reales = {
      result: [
        { id: 'explicit', entries: [
          { id: 'explicit.stat_3032590688', text: 'Adds # to # Physical Damage to Attacks', type: 'explicit' },
          { id: 'explicit.stat_1573130764', text: 'Adds # to # Fire damage to Attacks', type: 'explicit' },
          { id: 'explicit.stat_1241625305', text: '#% increased Damage with Bow Skills', type: 'explicit' },
          { id: 'explicit.stat_3759663284', text: '#% increased Projectile Speed', type: 'explicit' },
          { id: 'explicit.stat_3695891184', text: 'Gain # Life per enemy killed', type: 'explicit' },
          { id: 'explicit.stat_3261801346', text: '# to Dexterity', type: 'explicit' },
        ] },
        { id: 'implicit', entries: [
          { id: 'implicit.stat_3032590688', text: 'Adds # to # Physical Damage to Attacks', type: 'implicit' },
        ] },
      ],
    };
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats(reales);
    const item = parsearItem(CARCAJ_AVANZADO)!;
    const f = t.filtros(item, 0.1);
    expect(f[0]).toMatchObject({ statId: 'implicit.stat_3032590688', activo: false });
    const c = t.consulta(item, f, { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
    const ids = c.query.stats[0].filters.map((x: any) => x.id);
    expect(ids).not.toContain('explicit.stat_3032590688');
    expect(ids).toContain('explicit.stat_1573130764');
    expect(c.query.filters.type_filters.filters.category).toEqual({ option: 'armour.quiver' });
  });

  it('busca y lee las ofertas con detalle del item y vendedor', async () => {
    const http: Peticion = async (m, url) => {
      if (m === 'POST') return { estado: 200, cuerpo: { id: 'abc', result: ['h1', 'h2'], total: 2 }, cache: false };
      expect(url).toContain('/fetch/h1,h2?query=abc');
      return {
        estado: 200,
        cuerpo: {
          result: [
            {
              listing: {
                price: { type: '~b/o', amount: 2, currency: 'exalted' },
                indexed: '2026-12-18T18:00:00Z',
                account: { name: 'ExileOne', online: { status: 'afk' } },
                whisper: '@ExileOne Hi',
              },
              item: {
                name: 'Gale Coil',
                typeLine: 'Sapphire Ring',
                baseType: 'Sapphire Ring',
                frameType: 2,
                ilvl: 82,
                corrupted: true,
                explicitMods: ['+55 to maximum Life'],
              },
            },
            { listing: {} },
          ],
        },
        cache: false,
      };
    };
    const r = await new Trade(http, 'Mi Liga').buscar({});
    expect(r).toEqual({
      total: 2,
      ofertas: [{
        cantidad: 2,
        divisa: 'exalted',
        tipoPrecio: '~b/o',
        vendedor: 'ExileOne',
        estado: 'afk',
        hace: '2026-12-18T18:00:00Z',
        whisper: '@ExileOne Hi',
        ilvl: 82,
        corrupto: true,
        nombreItem: 'Gale Coil Sapphire Ring',
        baseItem: 'Sapphire Ring',
        baseCrafteable: true,
        rareza: 'Rare',
        mods: ['+55 to maximum Life'],
        tiposMods: ['explicit'],
        textoPob: 'Rarity: RARE\nGale Coil\nSapphire Ring\nItem Level: 82\nImplicits: 0\n+55 to maximum Life\nCorrupted',
        textoJuego: 'Rarity: Rare\nGale Coil\nSapphire Ring\n--------\nItem Level: 82\n--------\n+55 to maximum Life\n--------\nCorrupted',
        enlace: expect.stringContaining('/trade2/search/poe2/Mi%20Liga?q='),
      }],
      enlace: 'https://www.pathofexile.com/trade2/search/poe2/Mi%20Liga/abc',
    });
  });

  it('formatea el tiempo relativo de las ofertas', () => {
    const ahora = Date.parse('2026-12-18T19:00:00Z');
    expect(haceCuanto('2026-12-18T18:59:30Z', ahora)).toBe('ahora');
    expect(haceCuanto('2026-12-18T18:45:00Z', ahora)).toBe('15m');
    expect(haceCuanto('2026-12-18T16:00:00Z', ahora)).toBe('3h');
    expect(haceCuanto('2026-12-15T19:00:00Z', ahora)).toBe('3d');
    expect(haceCuanto(undefined, ahora)).toBe('—');
  });
});

describe('resumirOfertas', () => {
  it('convierte a la primaria y estima con la mediana de las más baratas', async () => {
    const ninja = new Ninja(falsa([]), 'Liga');
    await ninja.cargarDivisas();
    const r = resumirOfertas(
      [
        { cantidad: 1, divisa: 'divine' },
        { cantidad: 200, divisa: 'exalted' },
        { cantidad: 100, divisa: 'exalted' },
        { cantidad: 3, divisa: 'mirror' },
      ],
      ninja.divisas,
    );
    expect(r.valores).toEqual([0.25, 0.5, 1]);
    expect(r.estimado).toBe(0.5);
    expect(r.confianza).toBe('media');
    expect(r.moneda).toBe('exalted');
  });

  const resumen = async (...precios: Array<[number, string?]>) => {
    const ninja = new Ninja(falsa([]), 'Liga');
    await ninja.cargarDivisas();
    const r = resumirOfertas(precios.map(([cantidad, vendedor]) => ({ cantidad, divisa: 'exalted', vendedor })), ninja.divisas);
    const ex = (v?: number) => (v === undefined ? undefined : Math.round(v / ninja.divisas.aPrimaria(1, 'exalted')!));
    return { ...r, valores: r.valores.map(ex), minimo: ex(r.minimo), estimado: ex(r.estimado) };
  };

  it('cuenta un solo precio por vendedor, el más bajo', async () => {
    const r = await resumen([44, 'a'], [40, 'a'], [41, 'a'], [50, 'b'], [60, 'c']);
    expect(r.valores).toEqual([40, 50, 60]);
    expect(r.confianza).toBe('media');
  });

  it('no deja que un vendedor con varios anuncios baratos fije el precio', async () => {
    const r = await resumen([1, 'a'], [1, 'a'], [1, 'a'], [40, 'b'], [42, 'c'], [45, 'd'], [50, 'e'], [52, 'f'], [55, 'g'], [55, 'h']);
    expect(r).toMatchObject({ minimo: 40, estimado: 45, apartados: 1, confianza: 'media' });
  });

  it('aparta también a dos vendedores sospechosos', async () => {
    expect(await resumen([1, 'a'], [2, 'b'], [40, 'c'], [42, 'd'], [45, 'e'])).toMatchObject({ minimo: 40, apartados: 2 });
  });

  it('no aparta nada si los de detrás no coinciden o son pocos', async () => {
    expect(await resumen([1, 'a'], [5, 'b'], [20, 'c'], [60, 'd'])).toMatchObject({ minimo: 1, apartados: 0, confianza: 'baja' });
    expect(await resumen([1, 'a'], [40, 'b'], [42, 'c'])).toMatchObject({ minimo: 1, apartados: 0, confianza: 'baja' });
  });

  describe('con ofertas comparadas con tu item', () => {
    const ahora = Date.parse('2026-12-31T12:00:00Z');
    const comparar = async (lista: Array<[precio: number, diferencia: number, similitud?: number, dias?: number]>) => {
      const ninja = new Ninja(falsa([]), 'Liga');
      await ninja.cargarDivisas();
      const uno = ninja.divisas.aPrimaria(1, 'exalted')!;
      const r = resumirOfertas(lista.map(([cantidad, diferencia, similitud = 80, dias = 1], i) => ({
        cantidad, divisa: 'exalted', vendedor: `v${i}`, diferencia, similitud, hace: new Date(ahora - dias * 86_400_000).toISOString(),
      })), ninja.divisas, ahora);
      return { ...r, estimado: r.estimado! / uno, rango: r.rango?.map((v) => v / uno) };
    };
    const precio = (d: number) => 100 * 1.3 ** d;
    const alrededor = [-3, -2, -1, -0.5, 0.5, 1, 2, 3];

    it('las que son peores y las mejores se corrigen: sale el precio del tuyo', async () => {
      const r = await comparar(alrededor.map((d) => [precio(d), d]));
      expect(r.estimado).toBeGreaterThan(90);
      expect(r.estimado).toBeLessThan(110);
      expect(r.rango![0]).toBeLessThanOrEqual(r.estimado);
      expect(r.rango![1]).toBeGreaterThanOrEqual(r.estimado);
      expect(r).toMatchObject({ comparadas: true, confianza: 'alta' });
      expect(r.todas).toBeUndefined();
    });

    it('si todas son mejores, el precio no pasa de la más barata y la confianza es baja', async () => {
      const r = await comparar([5, 5.5, 6, 6, 6.5, 7, 7, 8].map((d) => [100 + d, d]));
      expect(r.estimado).toBeLessThanOrEqual(105);
      expect(r).toMatchObject({ todas: 'mejores', confianza: 'baja' });
    });

    it('avisa también si todas son peores', async () => {
      expect(await comparar([-5, -5.5, -6, -6, -7].map((d) => [100, d]))).toMatchObject({ todas: 'peores', confianza: 'baja' });
    });

    it('los anuncios viejos o poco parecidos quitan confianza', async () => {
      expect((await comparar(alrededor.map((d) => [precio(d), d, 80, 40]))).confianza).toBe('media');
      expect((await comparar(alrededor.map((d) => [precio(d), d, 45]))).confianza).toBe('media');
      expect((await comparar(alrededor.map((d) => [precio(d), d, 20]))).confianza).toBe('baja');
    });

    it('cuenta más la que más se parece', async () => {
      const base: Array<[number, number, number?]> = [[100, 0, 90], [105, 0, 90], [110, 0, 90], [400, 0, 20], [420, 0, 20], [440, 0, 20], [460, 0, 20]];
      expect((await comparar(base)).estimado).toBeLessThan(150);
    });
  });

  it('con anuncios de hace semanas la confianza baja un escalón', async () => {
    const ninja = new Ninja(falsa([]), 'Liga');
    await ninja.cargarDivisas();
    const ahora = Date.parse('2026-12-31T12:00:00Z');
    const lista = (dias: number) => [40, 42, 45, 50, 52, 55, 55, 60].map((cantidad, i) => ({ cantidad, divisa: 'exalted', vendedor: `v${i}`, hace: new Date(ahora - dias * 86_400_000).toISOString() }));
    expect(resumirOfertas(lista(1), ninja.divisas, ahora).confianza).toBe('alta');
    expect(resumirOfertas(lista(30), ninja.divisas, ahora).confianza).toBe('media');
  });

  it('la confianza alta pide ocho vendedores que coincidan', async () => {
    const ocho = (...p: number[]) => resumen(...p.map((v, i): [number, string] => [v, `v${i}`]));
    expect((await ocho(40, 42, 45, 50, 52, 55, 55, 60)).confianza).toBe('alta');
    expect((await ocho(20, 30, 40, 50, 60, 70, 80, 90)).confianza).toBe('media');
    expect((await ocho(1, 5, 20, 60, 150, 300, 400, 500)).confianza).toBe('baja');
  });
});

describe('textosMods', () => {
  it('deja los textos y lee description/text de los objetos, sin marcado', () => {
    expect(textosMods([
      '+10 to Life',
      { text: '+5% to Fire Resistance' },
      { description: '+9% to [Resistances|Lightning Resistance]', domain: 'explicit', mods: [{ name: 'of the Cloud', tier: 'S8' }] } as never,
      { description: '+39 to [Armour]' },
      { name: 'Studded' } as never,
      { magnitudes: [] },
      null,
      '  ',
    ])).toEqual([
      '+10 to Life',
      '+5% to Fire Resistance',
      '+9% to Lightning Resistance',
      '+39 to Armour',
    ]);
    expect(textosMods(undefined)).toEqual([]);
  });
});

describe('consulta: divisa y antigüedad del anuncio', () => {
  it('añade trade_filters.price e indexed solo si se eligen', async () => {
    const { Trade } = await import('./trade');
    const { parsearItem } = await import('./item');
    const { MONTANTE_RARO: ARMA_RARA } = await import('./test/ejemplos');
    const it = parsearItem(ARMA_RARA)!;
    const t = Object.create(Trade.prototype) as InstanceType<typeof Trade>;
    const sin = t.consulta(it, [], { estado: 'online', mismaBase: false }) as unknown as { query: { filters: Record<string, unknown> } };
    expect(sin.query.filters.trade_filters).toBeUndefined();
    const con = t.consulta(it, [], { estado: 'online', mismaBase: false, divisa: 'divine', tiempo: '3days' }) as unknown as { query: { filters: Record<string, { filters: Record<string, unknown> }> } };
    expect(con.query.filters.trade_filters.filters).toEqual({ price: { option: 'divine' }, indexed: { option: '3days' } });
  });
});

describe('estadoParaItem', () => {
  it('cambia securable a available en gemas sin tallar y currency, y respeta el resto', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    const uncut = parsearItem(GEMA_SIN_TALLAR)!;
    const exalted = parsearItem(EXALTED)!;
    const gema = parsearItem(GEMA_HABILIDAD)!;
    const anillo = parsearItem(ANILLO_RARO)!;

    expect(estadoParaItem(uncut, 'securable')).toBe('available');
    expect(estadoParaItem(exalted, 'securable')).toBe('available');
    expect(estadoParaItem(uncut, 'online')).toBe('online');
    expect(estadoParaItem(exalted, 'any')).toBe('any');
    expect(estadoParaItem(gema, 'securable')).toBe('securable');
    expect(estadoParaItem(anillo, 'securable')).toBe('securable');

    const estadoConsulta = (it: typeof uncut, estado: string) =>
      ((t.consulta(it, [], { estado, mismaBase: false }) as { query: Record<string, any> }).query.status as { option: string }).option;
    expect(estadoConsulta(uncut, 'securable')).toBe('available');
    expect(estadoConsulta(exalted, 'securable')).toBe('available');
    expect(estadoConsulta(uncut, 'online')).toBe('online');
    expect(estadoConsulta(exalted, 'any')).toBe('any');
    expect(estadoConsulta(gema, 'securable')).toBe('securable');
    expect(estadoConsulta(anillo, 'securable')).toBe('securable');
  });
});

describe('Distorted Amulet: Allocates en enchant', () => {
  it('empareja y consulta enchant.stat_… aunque también exista en explicit', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({
      result: [
        {
          id: 'explicit',
          entries: [
            { id: 'explicit.stat_2954116742|34316', text: 'Allocates One with the River', type: 'explicit' },
          ],
        },
        {
          id: 'enchant',
          entries: [
            { id: 'enchant.stat_2954116742|34316', text: 'Allocates One with the River', type: 'enchant' },
            { id: 'enchant.stat_2954116742|24438', text: "Allocates Ngamahu's Scorching", type: 'enchant' },
          ],
        },
      ],
    });
    const it_ = parsearItem(`Item Class: Amulets
Rarity: Normal
Distorted Amulet
--------
Item Level: 73
--------
{ Enhancement }
Allocates Ngamahu's Scorching
{ Enhancement }
Allocates One with the River
--------
{ Implicit Modifier }
-1 Suffix Modifier allowed`)!;

    const filtros = t.filtros(it_, 0);
    const river = filtros.find((f) => f.mod.texto === 'Allocates One with the River')!;
    expect(river.statId).toBe('enchant.stat_2954116742|34316');
    river.activo = true;

    const { query } = t.consulta(it_, filtros, { estado: 'securable', mismaBase: true }) as unknown as {
      query: { stats: Array<{ filters: Array<{ id: string }> }> };
    };
    expect(query.stats[0].filters.map((f) => f.id)).toEqual(['enchant.stat_2954116742|34316']);
  });
});

describe('emparejar signo + en mitad de frase y antónimos del trade', () => {
  it('empareja +# en mitad de frase en ambos sentidos y Bonded runes', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({
      result: [
        {
          id: 'implicit',
          entries: [
            { id: 'implicit.stat_2427429583', text: 'Parried lasts for an additional # second', type: 'implicit' },
          ],
        },
        {
          id: 'rune',
          entries: [
            { id: 'rune.stat_bonded_life', text: 'Bonded: # to maximum Life', type: 'rune' },
          ],
        },
        {
          id: 'explicit',
          entries: [
            { id: 'explicit.stat_limit', text: 'Skills have +# to Limit', type: 'explicit' },
          ],
        },
      ],
    });
    expect(t.emparejar({ texto: 'Parried lasts for an additional +1 second', tipo: 'implicit', valores: [1] }, 'One Hand Swords')).toMatchObject({ stat: { id: 'implicit.stat_2427429583' }, signo: 1 });
    expect(t.emparejar({ texto: 'Bonded: +15 to maximum Life', tipo: 'rune', valores: [15] }, 'Body Armours')).toMatchObject({ stat: { id: 'rune.stat_bonded_life' }, signo: 1 });
    expect(t.emparejar({ texto: 'Skills have 1 to Limit', tipo: 'explicit', valores: [1] }, 'Rings')).toMatchObject({ stat: { id: 'explicit.stat_limit' }, signo: 1 });
  });

  it('empareja slower → faster y shorter → longer como invertidos', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({
      result: [
        {
          id: 'explicit',
          entries: [
            { id: 'explicit.stat_es_recharge', text: '#% faster start of Energy Shield Recharge', type: 'explicit' },
            { id: 'explicit.stat_timing', text: 'Skills have a #% longer Perfect Timing window', type: 'explicit' },
          ],
        },
      ],
    });
    expect(t.emparejar({ texto: '20% slower start of Energy Shield Recharge', tipo: 'explicit', valores: [20] }, 'Rings')).toMatchObject({ stat: { id: 'explicit.stat_es_recharge' }, signo: -1, invertido: true });
    expect(t.emparejar({ texto: 'Skills have a 15% shorter Perfect Timing window', tipo: 'explicit', valores: [15] }, 'Bows')).toMatchObject({ stat: { id: 'explicit.stat_timing' }, signo: -1, invertido: true });
  });

  it('empareja mods de Relics contra el grupo sanctum del trade', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({
      result: [
        {
          id: 'sanctum',
          entries: [
            { id: 'sanctum.stat_3226329527', text: 'Bosses take #% increased Damage', type: 'sanctum' },
            { id: 'sanctum.stat_2287831219', text: '#% to Honour Resistance', type: 'sanctum' },
          ],
        },
        {
          id: 'explicit',
          entries: [
            { id: 'explicit.stat_bosses', text: 'Bosses take #% increased Damage', type: 'explicit' },
          ],
        },
      ],
    });
    const reliquia = parsearItem(`Item Class: Relics
Rarity: Magic
Challenger's Tapestry Relic of Worth
--------
Item Level: 22
--------
{ Prefix Modifier "Challenger's" (Tier: 3) }
Bosses take 15(11-15)% increased Damage
{ Suffix Modifier "of Worth" (Tier: 5) }
+17(15-20)% to Honour Resistance
--------
Place this item on the Relic Altar at the start of the Trial of the Sekhemas`)!;

    const filtros = t.filtros(reliquia, 0);
    expect(filtros.map((f) => [f.statId, f.min, f.activo])).toEqual([
      ['sanctum.stat_3226329527', 15, true],
      ['sanctum.stat_2287831219', 17, true],
    ]);
  });

  it('empareja mods garantizados sin «100% chance to» contra «#% chance to …» con mínimo 100', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({
      result: [
        {
          id: 'implicit',
          entries: [
            { id: 'implicit.stat_3645995347', text: '#% chance to Intimidate enemies in your Presence on kill', type: 'implicit' },
          ],
        },
        {
          id: 'explicit',
          entries: [
            { id: 'explicit.stat_3645995347', text: '#% chance to Intimidate enemies in your Presence on kill', type: 'explicit' },
          ],
        },
      ],
    });
    const espada = parsearItem(`Item Class: Two Hand Swords
Rarity: Rare
Morbid Fang
Tyrant Blade
--------
Quality: +20% (augmented)
--------
Item Level: 82
--------
Intimidate enemies in your Presence on kill (implicit)
--------
+29 to Dexterity`)!;

    const [f] = t.filtros(espada, 0);
    expect(f).toMatchObject({
      statId: 'implicit.stat_3645995347',
      statTexto: '#% chance to Intimidate enemies in your Presence on kill',
      min: 100,
      minBase: 100,
      activo: false,
    });
  });

  it('con tolerancia > 0 no baja a 0 los mínimos de +1 ni decimales pequeños', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Standard');
    t.indexarStats({
      result: [
        {
          id: 'explicit',
          entries: [
            { id: 'explicit.stat_lvl', text: '+# to Level of all Spell Skills', type: 'explicit' },
            { id: 'explicit.stat_crit', text: '+#% to Critical Hit Chance', type: 'explicit' },
          ],
        },
      ],
    });
    const foco = parsearItem(`Item Class: Foci
Rarity: Rare
Test Focus
Crystal Focus
--------
Item Level: 80
--------
+1 to Level of all Spell Skills
+0.5% to Critical Hit Chance`)!;

    const [fLvl, fCrit] = t.filtros(foco, 0.1);
    expect(fLvl.min).toBe(1);
    expect(fCrit.min).toBe(0.45);
  });

  it('textoParaPob conserva propiedades aunque el trade devuelva dos puntos al final del nombre', () => {
    const txt = textoParaPob({
      rarity: 'Rare',
      name: 'Test Plate',
      typeLine: 'Vaal Cuirass',
      properties: [
        { name: 'Armour:', values: [['450', 1]] },
        { name: 'Quality:', values: [['+20%', 1]] },
      ],
      explicitMods: [],
    });
    expect(txt).toContain('Armour: 450');
    expect(txt).toContain('Quality: 20');
  });
});
