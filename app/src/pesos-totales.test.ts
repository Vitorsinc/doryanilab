// Marcado por totales (raros) y por rolls (únicos), con los filtros reales y la consulta que sale.
import { describe, expect, it } from 'vitest';
import { contarBuscados } from './comparar';
import { type Item, parsearItem } from './item';
import type { PrecioNinja } from './ninja';
import { ayudaFiltro, esTotalElegido, marcarPorPeso, MAXIMO_MARCADOS, modsBuscados, poolParaPesos } from './pesos';
import { crearFiltrosItem, renderFiltrosItemTrade, renderPanelResultadosTrade, AJUSTES_TRADE_DEFECTO } from './principal/trade-vista';
import { Divisas } from './ninja';
import { type Filtro, Trade } from './trade';

const TEXTOS = [
  '+# to maximum Life', '#% increased Movement Speed', '+#% to Fire Resistance', '+#% to Cold Resistance', '+#% to Lightning Resistance',
  '+#% to Chaos Resistance', '+#% to all Elemental Resistances', '+#% to Fire and Chaos Resistances', '#% increased Rarity of Items found',
  '+# to Strength', '#% increased Physical Damage', 'Adds # to # Physical Damage', 'Adds # to # Fire Damage', 'Adds # to # Cold Damage',
  '#% increased Attack Speed', '+#% to Critical Hit Chance', '+# to maximum Energy Shield', '#% increased Energy Shield', '#% increased Armour and Evasion',
  '+# to Armour', '+# to Evasion Rating', '#% increased Light Radius', '#% increased Damage taken', '+# to Spirit',
];
const trade = new Trade(async () => { throw new Error('sin red'); }, 'Liga');
trade.indexarStats({ result: [
  { id: 'explicit', entries: TEXTOS.map((text, i) => ({ id: `explicit.${i}`, text, type: 'explicit' })) },
  { id: 'implicit', entries: TEXTOS.map((text, i) => ({ id: `implicit.${i}`, text, type: 'implicit' })) },
] });

const texto = (clase: string, base: string, mods: string[], props: string[] = [], rareza = 'Rare') => [
  `Item Class: ${clase}\nRarity: ${rareza}\nPrueba\n${base}`, ...(props.length ? [props.join('\n')] : []), 'Item Level: 82', mods.join('\n'),
].join('\n--------\n');

const nombre = (f: Filtro) => f.propiedad?.id ?? (f.derivado ? f.statId! : f.mod.texto);

async function analizar(copia: string, variantes: PrecioNinja[] = [], modoPrecio: 'rapido' | 'amplio' = 'rapido') {
  const item = parsearItem(copia)!;
  const filtros = marcarPorPeso(crearFiltrosItem(trade, item, { tolerancia: 0, modoPrecio }), item, await poolParaPesos(item), variantes);
  return { item, filtros, activos: filtros.filter((f) => f.activo && !f.propiedad?.estado).map(nombre).sort() };
}

const RES = 'pseudo.pseudo_total_elemental_resistance';
const TOTAL = 'pseudo.pseudo_total_resistance';
const TRES_RES = ['+44% to Fire Resistance', '+43% to Cold Resistance', '+42% to Lightning Resistance'];

const RAROS: Record<string, [string, string[]]> = {
  'anillo con 3 resistencias': [texto('Rings', 'Sapphire Ring', ['+80 to maximum Life', ...TRES_RES]), ['+80 to maximum Life', RES]],
  'bota con vida, velocidad y 3 resistencias': [
    texto('Boots', 'Stone Greaves', ['35% increased Movement Speed', '+140 to maximum Life', ...TRES_RES], ['Armour: 100']),
    ['+140 to maximum Life', '35% increased Movement Speed', RES]],
  'una sola resistencia': [texto('Rings', 'Ruby Ring', ['+80 to maximum Life', '+44% to Fire Resistance']), ['+44% to Fire Resistance', '+80 to maximum Life']],
  'fuego+caos con otra elemental y caos suelta': [
    texto('Rings', 'Ruby Ring', ['+20% to Fire and Chaos Resistances', '+43% to Cold Resistance', '+26% to Chaos Resistance', '+80 to maximum Life']),
    ['+80 to maximum Life', TOTAL]],
  'pechera de ES con % y plano': [
    texto('Body Armours', 'Vile Robe', ['+90 to maximum Energy Shield', '95% increased Energy Shield', '+130 to maximum Life'], ['Energy Shield: 600 (augmented)']),
    ['+130 to maximum Life', 'es']],
  'híbrida: las dos defensas': [
    texto('Gloves', 'Burnished Gauntlets', ['95% increased Armour and Evasion', '+120 to Armour', '+90 to Evasion Rating'], ['Armour: 300 (augmented)', 'Evasion Rating: 280 (augmented)']),
    ['ar', 'ev']],
  'arco físico': [
    texto('Bows', 'Crude Bow', ['150% increased Physical Damage', 'Adds 20 to 35 Physical Damage', 'Adds 5 to 9 Fire Damage', '20% increased Attack Speed'],
      ['Physical Damage: 100-180 (augmented)', 'Fire Damage: 5-9 (augmented)', 'Attacks per Second: 1.40 (augmented)']),
    ['pdps']],
  'arco elemental': [
    texto('Bows', 'Crude Bow', ['Adds 60 to 90 Fire Damage', 'Adds 50 to 80 Cold Damage', '20% increased Attack Speed'],
      ['Physical Damage: 6-9', 'Elemental Damage: 60-90 (augmented), 50-80 (augmented)', 'Attacks per Second: 1.40 (augmented)']),
    ['edps']],
  'arco mixto': [
    texto('Bows', 'Crude Bow', ['120% increased Physical Damage', 'Adds 50 to 80 Cold Damage'],
      ['Physical Damage: 50-80 (augmented)', 'Cold Damage: 50-80 (augmented)', 'Attacks per Second: 1.20']),
    ['dps']],
};

/** Mods que ya cuenta cada total: no pueden estar marcados a la vez que él. */
function sinSolapes(item: Item, filtros: Filtro[]) {
  const sueltos = filtros.filter((f) => f.activo && !f.derivado && !f.propiedad).map((f) => f.mod.texto);
  const totales = filtros.filter((f) => f.activo && (f.derivado || f.propiedad));
  // El mod suelto se compara con lo que resalta cada total, que sale de las mismas tablas.
  for (const t of totales) expect(contarBuscados(sueltos, modsBuscados([t], item))).toBe(0);
}

describe('raros: totales en vez de mods sueltos', () => {
  it.each(Object.entries(RAROS))('%s', async (_, [copia, esperado]) => {
    const { item, filtros, activos } = await analizar(copia);
    expect(activos).toEqual([...esperado].sort());
    expect(activos.length).toBeLessThanOrEqual(MAXIMO_MARCADOS);
    sinSolapes(item, filtros);

    // Los pseudos van en stats y las propiedades en filters.
    const { query } = trade.consulta(item, filtros, { estado: 'securable', mismaBase: false }) as unknown as {
      query: { stats: Array<{ filters: Array<{ id: string; value?: { min?: number } }> }>; filters: { equipment_filters?: { filters: Record<string, { min?: number }> } } };
    };
    const stats = query.stats.flatMap((g) => g.filters);
    const enStats = filtros.filter((f) => f.activo && !f.propiedad);
    expect(stats.map((s) => s.id)).toEqual(enStats.map((f) => f.statId));
    expect(stats.every((s) => s.value?.min !== undefined)).toBe(true);
    const props = Object.keys(query.filters.equipment_filters?.filters ?? {}).sort();
    expect(props).toEqual(activos.filter((a) => ['ar', 'ev', 'es', 'dps', 'pdps', 'edps'].includes(a)));
  });

  it('los mínimos son los de cada filtro: suma, Q20 y modo Amplio', async () => {
    const min = (filtros: Filtro[], id: string) => filtros.find((f) => nombre(f) === id)!.min;
    expect(min((await analizar(RAROS['anillo con 3 resistencias'][0])).filtros, RES)).toBe(129);
    expect(min((await analizar(RAROS['anillo con 3 resistencias'][0], [], 'amplio')).filtros, RES)).toBe(116);
    expect(min((await analizar(RAROS['pechera de ES con % y plano'][0])).filtros, 'es')).toBeGreaterThan(700);
  });

  it('una implícita cuenta como segunda línea', async () => {
    const { activos } = await analizar(texto('Rings', 'Sapphire Ring', ['+25% to Cold Resistance (implicit)\n--------\n+44% to Fire Resistance', '+80 to maximum Life']));
    expect(activos).toContain(RES);
  });

  it('el crítico va aparte del DPS', async () => {
    const { activos } = await analizar(texto('Bows', 'Crude Bow', ['150% increased Physical Damage', '+4.5% to Critical Hit Chance'],
      ['Physical Damage: 60-90 (augmented)', 'Critical Hit Chance: 9.50% (augmented)', 'Attacks per Second: 1.20']));
    expect(activos).toEqual(['+4.5% to Critical Hit Chance', 'pdps']);
  });

  it('las varitas y los bastones no son armas marciales', async () => {
    const { activos } = await analizar(texto('Wands', 'Withered Wand', ['Adds 5 to 9 Fire Damage', '+30 to Strength'], ['Fire Damage: 5-9', 'Attacks per Second: 1.20']));
    expect(activos.some((a) => a.endsWith('dps'))).toBe(false);
  });

  it('el total elegido se ve con los mods y no en el plegable, también desmarcado', async () => {
    const { item, filtros } = await analizar(RAROS['anillo con 3 resistencias'][0]);
    const total = filtros.find((f) => f.statId === RES)!;
    expect(esTotalElegido(total)).toBe(true);
    const pintar = (verDerivados: boolean) => renderFiltrosItemTrade({
      item, filtros, ajustes: AJUSTES_TRADE_DEFECTO, cargandoStats: false, busqueda: null, menuAbierto: null, verDerivados, verPropiedades: false,
    });
    const casilla = `data-trade-filtro="${filtros.indexOf(total)}"`;
    const plegados = filtros.filter((f) => f.derivado).length - 1;
    for (const activo of [true, false]) {
      total.activo = activo;
      const html = pintar(false);
      expect(html.split(casilla)).toHaveLength(2);
      expect(html.indexOf(casilla)).toBeLessThan(html.indexOf('trade-plegar'));
      expect(html).toContain(`Mostrar ${plegados} mods derivados`);
      expect(html).not.toContain('activo<');
      expect(pintar(true).split(casilla)).toHaveLength(2);
    }
  });

  it('resalta en las ofertas los mods que aportan al total marcado, y cuenta filtros', async () => {
    const { item, filtros } = await analizar(RAROS['anillo con 3 resistencias'][0]);
    const buscados = modsBuscados(filtros, item);
    expect(buscados).toHaveLength(2);
    expect(contarBuscados(['+90 to maximum Life', '+10% to all Elemental Resistances', '+30% to Cold Resistance'], buscados)).toBe(2);
    expect(contarBuscados(['+30% to Chaos Resistance'], buscados)).toBe(0);
    const arco = await analizar(RAROS['arco físico'][0]);
    expect(modsBuscados(arco.filtros, arco.item)).toEqual([['150% increased Physical Damage', 'Adds 20 to 35 Physical Damage', '20% increased Attack Speed']]);
  });

  it('marcar a mano un mod cubierto se permite', async () => {
    const { item, filtros } = await analizar(RAROS['anillo con 3 resistencias'][0]);
    filtros.find((f) => f.mod.texto === TRES_RES[0])!.activo = true;
    const { query } = trade.consulta(item, filtros, { estado: 'any', mismaBase: false }) as unknown as { query: { stats: Array<{ filters: unknown[] }> } };
    expect(query.stats[0].filters).toHaveLength(3);
  });
});

describe('únicos: rolls marcados', () => {
  const amuleto = (mods: string[]) => texto('Amulets', 'Stellar Amulet', mods, [], 'Unique');
  const variante = (efectos: string[]): PrecioNinja =>
    ({ nombre: 'Prueba', tipo: 't', valor: 1, enlace: '', mods: { propiedades: [], requisitos: '', implicitos: [], efectos, posibles: [] } });

  it('marca las tiradas altas y enseña dónde caen', async () => {
    const { filtros, activos } = await analizar(amuleto(['+58(40-60) to maximum Life', '+10(10-30) to Strength', '20% increased Rarity of Items found']));
    expect(activos).toEqual(['+58 to maximum Life']);
    expect(ayudaFiltro(filtros[0])).toContain('Roll: 90 % del rango (40–60)');
  });

  it('con tiradas malas, sin rangos o sin identificar no marca nada', async () => {
    expect((await analizar(amuleto(['+42(40-60) to maximum Life', '+11(10-30)% to Fire Resistance']))).activos).toEqual([]);
    expect((await analizar(amuleto(['+58 to maximum Life']))).activos).toEqual([]);
    expect((await analizar(`${amuleto(['+58(40-60) to maximum Life'])}\n--------\nUnidentified`)).activos).toEqual([]);
  });

  it('con los rangos de poe.ninja', async () => {
    expect((await analizar(amuleto(['+58 to maximum Life']), [variante(['+(40-60) to maximum Life'])])).activos).toEqual(['+58 to maximum Life']);
  });

  it('ni lo que casi no varía, ni lo perjudicial, ni más de tres', async () => {
    const { activos } = await analizar(amuleto([
      '+100(95-100) to maximum Life', '10(5-10)% increased Damage taken', '10(5-10)% increased Light Radius', '-10(-20--10)% to Fire Resistance',
      '+30(10-30) to Strength', '20(10-20)% increased Rarity of Items found', '+50(30-50) to Spirit', '30(10-30)% increased Movement Speed',
    ]));
    expect(activos).toEqual(['+50 to Spirit', '20% increased Rarity of Items found', '30% increased Movement Speed']);
  });

  it('varias resistencias y las defensas de la pieza pasan a su total', async () => {
    const res = await analizar(amuleto(['+29(10-30)% to Fire Resistance', '+28(10-30)% to Cold Resistance']));
    expect(res.activos).toEqual([RES]);
    sinSolapes(res.item, res.filtros);
    const tunica = texto('Body Armours', 'Vile Robe', ['+90(50-90) to maximum Energy Shield', '145(100-150)% increased Energy Shield'], ['Energy Shield: 400 (augmented)'], 'Unique');
    expect((await analizar(tunica)).activos).toEqual(['es']);
  });

  it('deja seleccionables los mods negativos y no agrupa un total elemental negativo', async () => {
    const res = await analizar(texto('Rings', 'Gold Ring', [
      '-36(-40-40)% to Fire Resistance',
      '-36(-40-40)% to Cold Resistance',
      '+35(-40-40)% to Lightning Resistance',
    ], [], 'Unique'));
    const fuego = res.filtros.find((f) => f.mod.texto === '-36% to Fire Resistance')!;
    const frio = res.filtros.find((f) => f.mod.texto === '-36% to Cold Resistance')!;
    expect(fuego).toMatchObject({ statId: expect.any(String), min: -36, activo: false });
    expect(frio).toMatchObject({ statId: expect.any(String), min: -36, activo: false });
    expect(res.activos).toEqual(['+35% to Lightning Resistance']);
    expect(res.activos).not.toContain(RES);
  });

  it('el resultado distingue rolls y media, y avisa si hay pocos datos', async () => {
    const { item, filtros } = await analizar(amuleto(['+58(40-60) to maximum Life']));
    const divisas = new Divisas();
    const pintar = (vendedores: number, fs = filtros) => renderPanelResultadosTrade({
      item, filtros: fs, ajustes: AJUSTES_TRADE_DEFECTO, divisas, whisperCopiado: null,
      busqueda: { total: vendedores, enlace: 'x', ofertas: Array.from({ length: vendedores }, (_, i) => ({ cantidad: 5, divisa: 'divine', vendedor: `v${i}` })) },
    });
    expect(pintar(1)).toContain('Solo 1 vendedor con rolls');
    expect(pintar(2)).toContain('Solo 2 vendedores con rolls');
    expect(pintar(4)).toContain('con los rolls marcados iguales o mejores');
    expect(pintar(4)).not.toContain('orientación');
    expect(pintar(0)).toContain('Nadie vende uno con rolls como los tuyos');
    const sinMarcar = filtros.map((f) => ({ ...f, activo: false }));
    expect(pintar(1, sinMarcar)).toContain('sin ningún roll marcado');
    expect(pintar(1, sinMarcar)).not.toContain('orientación');
    expect(pintar(0, sinMarcar)).toContain('No hay ofertas parecidas');
  });
});
