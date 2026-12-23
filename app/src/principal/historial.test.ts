import { describe, expect, it } from 'vitest';
import {
  actualizarPrecioHistorial,
  fuenteDePrecio,
  actualizarVeredictoHistorial,
  type Almacenamiento,
  anadirAlHistorial,
  cargarHistorial,
  CLAVE_HISTORIAL,
  deserializarHistorial,
  type EntradaHistorial,
  guardarHistorial,
  LIMITE_HISTORIAL,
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
