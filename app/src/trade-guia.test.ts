import { describe, expect, it } from 'vitest';
import type { ComparacionPieza, ModGuia } from './comparar-guia';
import { Trade } from './trade';
import { enlaceTradeGuia, prepararTradeGuia, recalcularMinimoGuia } from './trade-guia';

const trade = new Trade(async () => ({ estado: 200, cuerpo: '' }) as never, 'Liga');
trade.indexarStats({ result: [
  { id: 'explicit', entries: [
    { id: 'explicit.vida', text: '# to maximum Life', type: 'explicit' },
    { id: 'explicit.nivel', text: '# to Level of all Melee Skills', type: 'explicit' },
    { id: 'explicit.vel', text: '#% increased Attack Speed', type: 'explicit' },
    { id: 'explicit.vel_local', text: '#% increased Attack Speed (Local)', type: 'explicit' },
    { id: 'explicit.fisico_local', text: '#% increased Physical Damage (Local)', type: 'explicit' },
  ] },
  { id: 'implicit', entries: [
    { id: 'implicit.rango', text: '#% increased Melee Strike Range with this weapon', type: 'implicit' },
  ] },
] });
trade.cargarStats = async () => {};
const mods = (...t: string[]): ModGuia[] => t.map((texto) => ({ texto, estado: 'falta' }));
const consulta = async (p: Parameters<typeof enlaceTradeGuia>[1]) =>
  JSON.parse(new URL((await enlaceTradeGuia(trade, p, { estado: 'securable', tolerancia: 0.1 }))!).searchParams.get('q')!).query;

describe('enlaceTradeGuia', () => {
  it('busca un único por su nombre', async () => {
    expect(await consulta({ unico: 'Wake of Destruction', mods: [] })).toEqual({ status: { option: 'securable' }, name: 'Wake of Destruction' });
  });

  it('busca una rara por el tipo de pieza y sus mods, no por la base de la guía', async () => {
    const q = await consulta({ base: 'Corroded Longsword', mods: mods('+160 to maximum Life', '11% increased Attack Speed', '+2 to Level of all Melee Skills') });
    expect(q.type).toBeUndefined();
    expect(q.filters.type_filters.filters.category).toEqual({ option: 'weapon.twosword' });
    expect(JSON.stringify(q.stats)).toContain('"explicit.vida","value":{"min":144}');
    expect(JSON.stringify(q.stats)).toContain('"explicit.nivel","value":{"min":2}');
    expect(JSON.stringify(q.stats)).toContain('explicit.vel_local');
  });

  it('busca los frascos por su base', async () => {
    const q = await consulta({ base: 'Ultimate Life Flask', mods: [] });
    expect(q.type).toBe('Ultimate Life Flask');
    expect(q.filters.type_filters.filters.category).toBeUndefined();
  });

  it('marca todos los mods y propiedades por defecto en enlaceTradeGuia y excluye solo los desmarcados', async () => {
    const pieza: ComparacionPieza = {
      hueco: 'Weapon 1',
      base: 'Corroded Longsword',
      mods: [],
      notas: [],
      fichaGuia: {
        nombre: 'Armageddon Needle',
        base: 'Corroded Longsword',
        rareza: 'RARE',
        implicitos: 0,
        propiedades: [{ etiqueta: 'DPS', valor: '894.0' }],
        mods: ['+100 to maximum Life', '+5 to Level of all Melee Skills'],
      },
    };
    // Sin desmarcar nada -> DPS y ambos mods activos.
    const urlTodo = (await enlaceTradeGuia(trade, pieza, { estado: 'securable', tolerancia: 0.1 }))!;
    const qTodo = JSON.parse(new URL(urlTodo).searchParams.get('q')!).query;
    expect(qTodo.filters.equipment_filters.filters.dps).toEqual({ min: 804 });
    expect(JSON.stringify(qTodo.stats)).toContain('"id":"explicit.vida","value":{"min":90},"disabled":false');
    expect(JSON.stringify(qTodo.stats)).toContain('"id":"explicit.nivel","value":{"min":5},"disabled":false');

    // Al desmarcar DPS y Vida -> solo queda activo +5 a niveles.
    const urlSel = (await enlaceTradeGuia(
      trade,
      pieza,
      { estado: 'securable', tolerancia: 0.1 },
      { desmarcadas: new Set(['prop:DPS:894.0', 'mod:+100 to maximum Life']) },
    ))!;
    const qSel = JSON.parse(new URL(urlSel).searchParams.get('q')!).query;
    expect(qSel.filters.equipment_filters).toBeUndefined();
    expect(JSON.stringify(qSel.stats)).toContain('"id":"explicit.vida","value":{"min":90},"disabled":true');
    expect(JSON.stringify(qSel.stats)).toContain('"id":"explicit.nivel","value":{"min":5},"disabled":false');
  });
});

describe('prepararTradeGuia', () => {
  it('agrupa propiedades, implícitos y explícitos, marca locales en armas y recalcula mínimos por porcentaje', async () => {
    const pieza: ComparacionPieza = {
      hueco: 'Weapon 1',
      base: 'Corroded Longsword',
      mods: [],
      notas: [],
      fichaGuia: {
        nombre: 'Armageddon Needle',
        base: 'Corroded Longsword',
        rareza: 'RARE',
        implicitos: 1,
        tipos: ['implicit', 'explicit', 'explicit', 'explicit'],
        propiedades: [
          { etiqueta: 'DPS', valor: '894.0' },
          { etiqueta: 'Physical DPS', valor: '894.0' },
          { etiqueta: 'Attacks per Second', valor: '1.25' },
        ],
        mods: [
          '25% increased Melee Strike Range with this weapon',
          '166% increased Physical Damage',
          '+100 to maximum Life',
          '+5 to Level of all Melee Skills',
        ],
      },
    };
    const prep = (await prepararTradeGuia(trade, pieza, undefined, { estado: 'securable', tolerancia: 0.2 }))!;
    expect(prep).not.toBeNull();
    expect(prep.minPctInicial).toBe(80);
    expect(prep.modoInicial).toBe('categoria');
    expect(prep.puedeBase).toBe(true);
    expect(prep.puedeCategoria).toBe(true);

    const filaDps = prep.filas.find((f) => f.filtro.propiedad?.id === 'dps')!;
    const filaAps = prep.filas.find((f) => f.filtro.propiedad?.id === 'aps')!;
    const filaImp = prep.filas.find((f) => f.grupo === 'implicito')!;
    const filaLocal = prep.filas.find((f) => f.etiqueta.includes('Physical Damage'))!;
    const filaVida = prep.filas.find((f) => f.etiqueta.includes('maximum Life'))!;
    const filaNivel = prep.filas.find((f) => f.etiqueta.includes('Level of all Melee'))!;

    // En arma con DPS, DPS sale marcado con 80 % (715), el mod físico local sale desmarcado con pill local y +5 a niveles se queda exacto en 5.
    expect(filaDps.filtro.activo).toBe(true);
    expect(filaDps.filtro.min).toBe(715);
    expect(filaAps.filtro.min).toBe(1);
    expect(filaImp.filtro.activo).toBe(false);
    expect(filaLocal.local).toBe(true);
    expect(filaLocal.filtro.activo).toBe(false);
    expect(filaVida.filtro.activo).toBe(true);
    expect(filaVida.filtro.min).toBe(80);
    expect(filaNivel.filtro.activo).toBe(true);
    expect(filaNivel.filtro.min).toBe(5);
    expect(recalcularMinimoGuia(filaNivel, 60)).toBe(5);
    expect(recalcularMinimoGuia(filaVida, 90)).toBe(90);

    // Al cambiar a base exacta y activar el implícito, se refleja en la consulta web.
    filaImp.filtro.activo = true;
    const urlBase = prep.construirEnlace({ modo: 'base', filas: prep.filas });
    const qBase = JSON.parse(new URL(urlBase).searchParams.get('q')!).query;
    expect(qBase.type).toBe('Corroded Longsword');
    expect(qBase.filters.type_filters.filters.category).toBeUndefined();
    expect(qBase.filters.equipment_filters.filters.dps).toEqual({ min: 715 });
    expect(JSON.stringify(qBase.stats)).toContain('"id":"implicit.rango","value":{"min":20},"disabled":false');
  });

  it('para un único deja los mods desmarcados por defecto pero permite activarlos en la búsqueda', async () => {
    const pieza: ComparacionPieza = {
      hueco: 'Boots',
      unico: 'Wake of Destruction',
      base: 'Corroded Longsword',
      mods: [],
      notas: [],
      fichaGuia: {
        nombre: 'Wake of Destruction',
        base: 'Corroded Longsword',
        rareza: 'UNIQUE',
        implicitos: 0,
        mods: ['+100 to maximum Life'],
      },
    };
    const prep = (await prepararTradeGuia(trade, pieza, undefined, { estado: 'securable', tolerancia: 0.1 }))!;
    expect(prep.modoInicial).toBe('unico');
    const filaVida = prep.filas.find((f) => f.etiqueta.includes('maximum Life'))!;
    expect(filaVida.filtro.activo).toBe(false);

    filaVida.filtro.activo = true;
    const url = prep.construirEnlace({ modo: 'unico', filas: prep.filas });
    const q = JSON.parse(new URL(url).searchParams.get('q')!).query;
    expect(q.name).toBe('Wake of Destruction');
    expect(JSON.stringify(q.stats)).toContain('"id":"explicit.vida","value":{"min":90},"disabled":false');
  });
});
