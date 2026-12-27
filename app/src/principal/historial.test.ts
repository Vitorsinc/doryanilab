import { describe, expect, it } from 'vitest';
import {
  actualizarPrecioHistorial,
  fuenteDePrecio,
  actualizarVeredictoHistorial,
  type Almacenamiento,
  anadirAlHistorial,
  buscarEnHistorial,
  cargarHistorial,
  CLAVE_HISTORIAL,
  deserializarHistorial,
  diaDeEntrada,
  type EntradaHistorial,
  guardarHistorial,
  guardarPrecioTradeEnHistorial,
  hayCopiaNueva,
  LIMITE_HISTORIAL,
  precioEnIdioma,
  serializarHistorial,
} from './historial';

function crearEntrada(n: number, extra: Partial<EntradaHistorial> = {}): EntradaHistorial {
  return {
    hora: `19:${String(n % 60).padStart(2, '0')}`,
    nombre: `Item ${n}`,
    base: 'Vaal Mitts',
    rareza: 'Rare',
    nivelItem: 80,
    texto: `Item Class: Gloves\nRarity: Rare\nItem ${n}\nVaal Mitts\n--------\nItem Level: 80`,
    ...extra,
  };
}

function crearStorageMemoria(): Almacenamiento & { datos: Map<string, string> } {
  const datos = new Map<string, string>();
  return {
    datos,
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => { datos.set(k, v); },
  };
}

describe('historial de items copiados', () => {
  it('añade entradas nuevas al principio sin mutar la lista original', () => {
    const e1 = crearEntrada(1, { precio: '2 div' });
    const e2 = crearEntrada(2);
    const l1 = anadirAlHistorial([], e1);
    const l2 = anadirAlHistorial(l1, e2);

    expect(l1).toHaveLength(1);
    expect(l2).toHaveLength(2);
    expect(l2[0].nombre).toBe('Item 2');
    expect(l2[1].nombre).toBe('Item 1');
    expect(l2[1].precio).toBe('2 div');
  });

  it('deduplica si se copia el mismo texto seguido y permite repetir tras otro distinto', () => {
    const e1 = crearEntrada(1, { hora: '19:00', precio: '1,5 div' });
    const e1Repetido = crearEntrada(1, { hora: '19:01', texto: `  ${e1.texto}\n` });
    const e2 = crearEntrada(2, { hora: '19:02' });
    const e1OtraVez = crearEntrada(1, { hora: '19:05' });

    let lista = anadirAlHistorial([], e1);
    lista = anadirAlHistorial(lista, e1Repetido);
    expect(lista).toHaveLength(1);
    expect(lista[0].hora).toBe('19:01');
    expect(lista[0].precio).toBe('1,5 div');

    lista = anadirAlHistorial(lista, e2);
    lista = anadirAlHistorial(lista, e1OtraVez);
    expect(lista).toHaveLength(3);
    expect(lista.map((e) => e.nombre)).toEqual(['Item 1', 'Item 2', 'Item 1']);
  });

  it('limita el historial a 200 entradas descartando las más antiguas', () => {
    let lista: EntradaHistorial[] = [];
    for (let i = 1; i <= 250; i++) {
      lista = anadirAlHistorial(lista, crearEntrada(i));
    }
    expect(LIMITE_HISTORIAL).toBe(200);
    expect(lista).toHaveLength(200);
    expect(lista[0].nombre).toBe('Item 250');
    expect(lista[199].nombre).toBe('Item 51');
  });

  it('actualiza el precio de una entrada existente por texto', () => {
    const e1 = crearEntrada(1);
    const e2 = crearEntrada(2);
    const lista = anadirAlHistorial(anadirAlHistorial([], e1), e2);
    // Una base normal con precio del trade no puede salir como de poe.ninja.
    const normal = { ...e2, rareza: 'Normal' as const, texto: 'base normal' };
    const [deTrade] = deserializarHistorial(JSON.stringify(actualizarPrecioHistorial([normal], normal.texto, '1 ex', 'trade')));
    const [deNinja] = actualizarPrecioHistorial([normal], normal.texto, '1 ex', 'ninja');
    expect([deTrade, deNinja, normal, { ...e2, rareza: 'Unique' as const }].map(fuenteDePrecio)).toEqual(['trade', 'ninja', 'trade', 'ninja']);

    const actualizada = actualizarPrecioHistorial(lista, e2.texto, '19,8 div');
    expect(actualizada[0].precio).toBe('19,8 div');
    expect(actualizada[1].precio).toBeUndefined();
  });

  it('guarda precios del trade actualizando entradas existentes o añadiendo nuevas al principio', () => {
    const e1 = crearEntrada(1, { precio: '10 ex', fuentePrecio: 'ninja' });
    const e2 = crearEntrada(2, { icono: 'https://web.poecdn.com/item.png' });
    const actualizada = guardarPrecioTradeEnHistorial([e1], { ...e1, icono: 'https://web.poecdn.com/nuevo.png' }, '25 ex');
    expect(actualizada).toHaveLength(1);
    expect(actualizada[0].precio).toBe('25 ex');
    expect(actualizada[0].fuentePrecio).toBe('trade');
    expect(actualizada[0].icono).toBe('https://web.poecdn.com/nuevo.png');

    const anadida = guardarPrecioTradeEnHistorial(actualizada, e2, '2 div');
    expect(anadida).toHaveLength(2);
    expect(anadida[0].nombre).toBe('Item 2');
    expect(anadida[0].precio).toBe('2 div');
    expect(anadida[0].fuentePrecio).toBe('trade');
    expect(anadida[0].icono).toBe('https://web.poecdn.com/item.png');
  });

  it('guarda el veredicto de ¿Me mejora? y lo conserva al recargar', () => {
    const lista = [crearEntrada(2), crearEntrada(1)];
    const actualizada = actualizarVeredictoHistorial(lista, lista[1].texto, 'empeora');
    expect(actualizada[1].veredicto).toBe('empeora');
    expect(actualizada[0].veredicto).toBeUndefined();
    expect(deserializarHistorial(serializarHistorial(actualizada))[1].veredicto).toBe('empeora');
    expect(deserializarHistorial(JSON.stringify([{ ...lista[0], veredicto: 'raro' }]))).toEqual([]);
  });

  it('serializa, deserializa y persiste en localStorage bajo onmypath.historial', () => {
    const storage = crearStorageMemoria();
    const entradas = [
      crearEntrada(2, { rareza: 'Unique', nombre: 'Ingenuity', base: 'Utility Belt', precio: '19,8 div' }),
      crearEntrada(1, { rareza: 'Currency', nombre: 'Divine Orb', base: 'Divine Orb', nivelItem: undefined }),
    ];

    const json = serializarHistorial(entradas);
    expect(deserializarHistorial(json)).toEqual(entradas);

    guardarHistorial(entradas, storage);
    expect(storage.datos.has(CLAVE_HISTORIAL)).toBe(true);
    expect(CLAVE_HISTORIAL).toBe('onmypath.historial');
    expect(cargarHistorial(storage)).toEqual(entradas);
  });

  it('busca por varias palabras en cualquier orden y conserva la posición', () => {
    const lista = [crearEntrada(1), crearEntrada(2, { base: 'Sapphire Ring', texto: 'Doom Loop\nSapphire Ring\n+95 to maximum Life' })];
    expect(buscarEnHistorial(lista, ' life  RING ').map((r) => r.indice)).toEqual([1]);
    expect(buscarEnHistorial(lista, '')).toHaveLength(2);
    expect(buscarEnHistorial(lista, 'ring mana')).toEqual([]);
  });

  it('agrupa por día local; las entradas antiguas no tienen fecha', () => {
    const ahora = new Date(2027, 0, 1, 0, 30);
    const de = (...f: [number, number, number, number]) => diaDeEntrada({ cuando: new Date(...f).getTime() }, ahora);
    expect(de(2027, 0, 1, 0)).toBe('hoy');
    expect(de(2026, 11, 31, 23)).toBe('ayer');
    expect(de(2026, 11, 30, 23)).toBe('2026-12-30');
    expect(diaDeEntrada({}, ahora)).toBe('');
    expect(deserializarHistorial(serializarHistorial([crearEntrada(1, { cuando: 5 }), crearEntrada(2)])).map((e) => e.cuando)).toEqual([5, undefined]);
  });

  it('distingue una copia nueva de un cambio de precio', () => {
    const antes = [crearEntrada(1, { cuando: 1 })];
    expect(hayCopiaNueva(antes, actualizarPrecioHistorial(antes, antes[0].texto, '1 ex'))).toBe(false);
    expect(hayCopiaNueva(antes, anadirAlHistorial(antes, crearEntrada(1, { cuando: 2 })))).toBe(true);
    expect(hayCopiaNueva(antes, anadirAlHistorial(antes, crearEntrada(2, { cuando: 2 })))).toBe(true);
  });

  it('lee los precios guardados con el otro idioma', () => {
    expect(['2,4 div', '19.8 div', '12.345 ex', '1.303,5 ex', '1,303.5 ex', '410 ex'].map((p) => precioEnIdioma(p, '.', ',')))
      .toEqual(['2.4 div', '19.8 div', '12,345 ex', '1,303.5 ex', '1,303.5 ex', '410 ex']);
    expect(precioEnIdioma('0.05 div', ',', '.')).toBe('0,05 div');
    // Las pruebas van en español.
    expect(deserializarHistorial(JSON.stringify([crearEntrada(1, { precio: '2.4 div' }), crearEntrada(2)])).map((e) => e.precio)).toEqual(['2,4 div', undefined]);
  });

  it('tolera JSON corrupto o entradas inválidas al deserializar', () => {
    expect(deserializarHistorial(null)).toEqual([]);
    expect(deserializarHistorial('{no-json')).toEqual([]);
    expect(deserializarHistorial('{"no":"array"}')).toEqual([]);
    const mixto = JSON.stringify([
      { hora: '10:00', nombre: 'Ok', base: 'Ring', rareza: 'Rare', texto: 't1' },
      { hora: '10:01', nombre: 'Mala rareza', base: 'Ring', rareza: 'Legendaria', texto: 't2' },
      { soloNombre: 'incompleto' },
    ]);
    const cargadas = deserializarHistorial(mixto);
    expect(cargadas).toHaveLength(1);
    expect(cargadas[0].nombre).toBe('Ok');
  });
});
