import { describe, expect, it } from 'vitest';
import { type BaseCrafteo, baseParaCraftear, baseSegunFiltros, busquedaVisible, consultaBase, describirBase, filtrosDeBase, leerNivelBase, validarNivelBase } from './base-crafteo';
import { cabeceraBaseHtml, modoBase, precioBaseHtml } from './base-vista';
import { filtrosPropiedades } from './filtros-propiedades';
import { parsearItem } from './item';
import { Divisas } from './ninja';
import { ayudaEstimacion } from './precio';
import { leerPropiedades } from './propiedades';
import { type Filtro, Trade } from './trade';

const copia = (clase: string, base: string, nivel: number, { props = '', mods = '+80 to maximum Life', rareza = 'Rare', nombre = 'Prueba\n', fin = '' } = {}) =>
  parsearItem(`Item Class: ${clase}\nRarity: ${rareza}\n${nombre}${base}\n--------\n${props ? `${props}\n--------\n` : ''}Item Level: ${nivel}\n--------\n${mods}${fin}`)!;
const trade = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }) as never, 'Prueba');
trade.indexarStats({ result: [
  { id: 'explicit', entries: [{ id: 'explicit.vida', text: '# to maximum Life', type: 'explicit' }, { id: 'explicit.fuego', text: '#% to Fire Resistance', type: 'explicit' }] },
  { id: 'fractured', entries: [{ id: 'fractured.vida', text: '# to maximum Life', type: 'fractured' }] },
] });
type Copiado = NonNullable<ReturnType<typeof parsearItem>>;
const filas = (item: Copiado, b: BaseCrafteo) =>
  filtrosDeBase(trade, item, b, [...trade.filtros(item, 0), ...filtrosPropiedades(leerPropiedades(item.texto), true)]);
const consulta = (item: Copiado, b: BaseCrafteo, filtros: Filtro[] = filas(item, b)) =>
  consultaBase(trade, item, b.base, filtros, { estado: 'securable' }).query as Record<string, any>;
const marcados = (filtros: Filtro[]) => filtros.filter((f) => f.activo).map((f) => f.mod.texto);

describe('cuándo se ofrece buscar la base', () => {
  it('por item level, con el mínimo elegido', async () => {
    const anillo = (n: number) => copia('Rings', 'Sapphire Ring', n);
    expect(await baseParaCraftear(anillo(81), 82)).toBeUndefined();
    expect(await baseParaCraftear(anillo(82), 82)).toMatchObject({ base: 'Sapphire Ring', nivel: 82 });
    expect(await baseParaCraftear(anillo(81), 75)).toMatchObject({ nivel: 75 });
    expect(await baseParaCraftear(anillo(82), 84)).toBeUndefined();
  });

  it('en wands y staves basta con 80', async () => {
    expect(await baseParaCraftear(copia('Wands', 'Withered Wand', 80), 82)).toMatchObject({ nivel: 80 });
    expect(await baseParaCraftear(copia('Wands', 'Withered Wand', 79), 82)).toBeUndefined();
    expect(await baseParaCraftear(copia('Staves', 'Ashen Staff', 80), 82)).toMatchObject({ nivel: 80 });
    expect(await baseParaCraftear(copia('Wands', 'Withered Wand', 76), 75)).toMatchObject({ nivel: 75 });
  });

  it('por sockets de más, calidad o mod fracturado, con el item level que tenga', async () => {
    const guantes = (props: string) => copia('Gloves', 'Stocky Mitts', 60, { props });
    expect(await baseParaCraftear(guantes('Sockets: S'), 82)).toBeUndefined();
    expect(await baseParaCraftear(guantes('Sockets: S S'), 82)).toMatchObject({ nivel: 60, sockets: 2 });
    expect(await baseParaCraftear(guantes('Quality: +20% (augmented)'), 82)).toBeUndefined();
    expect(await baseParaCraftear(guantes('Quality: +25% (augmented)'), 82)).toMatchObject({ calidad: 25 });
    expect(await baseParaCraftear(copia('Bows', 'Crude Bow', 60, { props: 'Sockets: S S' }), 82)).toBeUndefined();
    expect(await baseParaCraftear(copia('Rings', 'Sapphire Ring', 60, { props: 'Quality (Life Modifiers): +25% (augmented)' }), 82)).toBeUndefined();
    const fracturado = await baseParaCraftear(copia('Rings', 'Sapphire Ring', 60, { mods: '+80 to maximum Life (fractured)' }), 82);
    expect(fracturado?.fracturados).toHaveLength(1);
  });

  it('no en únicos, corruptos ni joyas por su item level; en mágicos saca la base del nombre', async () => {
    expect(await baseParaCraftear(copia('Rings', 'Sapphire Ring', 84, { rareza: 'Unique' }), 82)).toBeUndefined();
    expect(await baseParaCraftear(copia('Rings', 'Sapphire Ring', 84, { fin: '\n--------\nCorrupted' }), 82)).toBeUndefined();
    expect(await baseParaCraftear(copia('Jewels', 'Ruby', 84), 82)).toBeUndefined();
    expect(await baseParaCraftear(copia('Rings', 'Healthy Sapphire Ring of the Drake', 83, { rareza: 'Magic', nombre: '' }), 82)).toMatchObject({ base: 'Sapphire Ring' });
  });
});

describe('qué se busca', () => {
  it('misma base, item level y lo que la hace valiosa, sin los demás mods ni corruptos', async () => {
    const item = copia('Gloves', 'Stocky Mitts', 83, { props: 'Quality: +25% (augmented)\nSockets: S S' });
    const q = consulta(item, (await baseParaCraftear(item, 82))!);
    expect(q.type).toBe('Stocky Mitts');
    expect(q.filters.type_filters.filters).toMatchObject({ ilvl: { min: 82 }, quality: { min: 25 }, rarity: { option: 'normal' } });
    expect(q.filters.equipment_filters.filters).toEqual({ rune_sockets: { min: 2 } });
    expect(q.filters.misc_filters.filters).toEqual({ corrupted: { option: 'false' }, mirrored: { option: 'false' } });
    expect(JSON.stringify(q)).not.toContain('explicit.');
  });

  it('el mod fracturado, como fracturado; si el trade no lo tiene, lo dice', async () => {
    const item = copia('Rings', 'Sapphire Ring', 82, { mods: '+80 to maximum Life (fractured)\n+30% to Fire Resistance' });
    const q = consulta(item, (await baseParaCraftear(item, 82))!);
    expect(JSON.stringify(q)).toContain('fractured.vida');
    expect(JSON.stringify(q)).not.toContain('explicit.');
    const otro = copia('Rings', 'Sapphire Ring', 82, { mods: '+30% to Fire Resistance (fractured)' });
    expect(() => consulta(otro, { base: 'Sapphire Ring', fracturados: otro.mods })).toThrow();
  });
});

describe('las casillas mandan en «Base»', () => {
  const item = copia('Rings', 'Sapphire Ring', 84, { mods: '+80 to maximum Life (fractured)\n+30% to Fire Resistance' });

  it('marca justo lo que se busca, sin tocar las filas de partida', async () => {
    const b = (await baseParaCraftear(item, 82))!;
    const antes = trade.filtros(item, 0);
    const f = filtrosDeBase(trade, item, b, antes);
    expect(marcados(f)).toEqual(['+80 to maximum Life']);
    expect(marcados(antes)).toHaveLength(2);
    expect(marcados(filas(item, b))).toEqual(['+80 to maximum Life', 'Item Level: 84']);
    expect(filas(item, b).find((f) => f.propiedad?.id === 'ilvl')).toMatchObject({ min: 82 });
  });

  it('sin el mod fracturado busca bases blancas; con otro mod marcado, no', async () => {
    const b = (await baseParaCraftear(item, 82))!;
    const f = filas(item, b);
    expect(consulta(item, b, f).filters.type_filters.filters.rarity).toEqual({ option: 'nonunique' });
    expect(cabeceraBaseHtml({ base: b, busqueda: null }, f)).toContain('base-nota');
    f[0].activo = false;
    const q = consulta(item, b, f);
    expect(q.filters.type_filters.filters).toMatchObject({ rarity: { option: 'normal' }, ilvl: { min: 82 } });
    expect(JSON.stringify(q)).not.toContain('fractured.');
    expect(cabeceraBaseHtml({ base: b, busqueda: null }, f)).not.toContain('base-nota');
    expect(describirBase(baseSegunFiltros(b, f))).toBe('Sapphire Ring · iLvl 82+');
    f[1].activo = true;
    expect(consulta(item, b, f).filters.type_filters.filters.rarity).toEqual({ option: 'nonunique' });
    expect(describirBase(baseSegunFiltros(b, f))).toContain('Fire Resistance');
  });

  it('con ofertas en la lista, la cabecera sigue diciendo con qué se buscaron', async () => {
    const b = (await baseParaCraftear(item, 82))!;
    const f = filas(item, b);
    const buscada = baseSegunFiltros(b, f);
    f[0].activo = false;
    expect(cabeceraBaseHtml({ base: b, busqueda: { total: 0, ofertas: [], enlace: 'x' }, buscada }, f)).toContain('fractured');
  });
});

describe('ajuste y textos', () => {
  it('82 de fábrica; lo que no vale no se guarda', () => {
    const con = (v: string | null) => ({ getItem: () => v });
    expect(leerNivelBase(con(null))).toBe(82);
    expect(leerNivelBase(con('75'))).toBe(75);
    for (const malo of ['', '0', '101', '80.5', 'x']) expect(validarNivelBase(malo)).toBeUndefined();
  });

  it('«Base» explica qué busca, y la lista y la línea siguen la opción elegida', () => {
    const base = { base: 'Sapphire Ring', nivel: 82, fracturados: [] };
    expect(describirBase(base)).toBe('Sapphire Ring · iLvl 82+');
    expect(modoBase({ base, busqueda: null })[2]).toContain('Solo bases blancas');
    expect(busquedaVisible('normal', null)).toBe('normal');
    expect(busquedaVisible('normal', { base, busqueda: 'buscando' })).toBe('normal');
    expect(busquedaVisible('normal', { base, busqueda: null, ver: true })).toBeNull();
    const divisas = new Divisas();
    expect(precioBaseHtml({ base, busqueda: null }, divisas, 'data-url', () => '')).toBe('');
    expect(precioBaseHtml({ base, busqueda: { total: 0, ofertas: [], enlace: 'https://x' } }, divisas, 'data-url', () => '')).toContain('Nadie vende');
  });

  it('la ayuda de la estimación cambia con la fuente', () => {
    expect(ayudaEstimacion('trade')).toContain('Confianza alta');
    expect(ayudaEstimacion('unico')).toContain('poe.ninja');
    expect(ayudaEstimacion('ninja')).not.toContain('Confianza alta');
  });
});
