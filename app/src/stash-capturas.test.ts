import { describe, expect, it } from 'vitest';
import { Divisas, type PrecioNinja } from './ninja';
import { codificarBase64 } from './ritual';
import type { AlmacenamientoStash, ListadoStash } from './stash';
import { valorar } from './stash';
import {
  type CapturaStash,
  type CasillaStash,
  combinar,
  corregirCasilla,
  etiquetasDeLectura,
  guardarPosibles,
  guardarLectura,
  leerCapturas,
  leerNombres,
  type LecturaStash,
  objetoDeTooltip,
  quitarCaptura,
  valorarCaptura,
} from './stash-capturas';

function almacen(): AlmacenamientoStash {
  const datos = new Map<string, string>();
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => { datos.set(k, v); } };
}

const divisas = new Divisas();
divisas.tasas.set('exalted', 100);
const PRECIOS: Record<string, number> = { 'Exalted Orb': 0.01, 'Chaos Orb': 0.05, 'Rakiata\'s Flow': 2 };
const fuente = {
  divisas,
  buscarExchange: (n: string): PrecioNinja | undefined =>
    n in PRECIOS ? { nombre: n, tipo: 'Currency', valor: PRECIOS[n], enlace: '' } : undefined,
};

const icono = (tono: number) => codificarBase64(new Uint8Array(768).fill(tono));

function casilla(id: string, objeto: string | null, cantidad: number | null, extra: Partial<LecturaStash['casillas'][number]> = {}) {
  return { id, tipo: 'fijo' as const, objeto, cantidad, aproximada: false, icono: null, x: 50, y: 60, lado: 68, visible: true, ...extra };
}
const lectura = (...casillas: LecturaStash['casillas']): LecturaStash => ({ ancho: 2560, alto: 1440, pestana: 'currency', nombre: 'Currency', casillas });
const captura = (...casillas: CasillaStash[]): CapturaStash => ({ nombre: 'Currency', fecha: '2026-12-22T10:00:00.000Z', casillas });
const SIN_NOMBRES = { huecos: {}, iconos: [] };

const listado = (nombre: string, cantidad: number, precio: number, pestaña = '$$'): ListadoStash => ({
  pestaña, nombre, base: nombre, cantidad, precio: { cantidad: precio, divisa: 'divine' }, indexado: '',
});

describe('lecturas guardadas', () => {
  it('guarda la última por liga y no apunta los huecos vacíos', () => {
    const a = almacen();
    guardarLectura('L1', lectura(casilla('1,1', 'Exalted Orb', 5), casilla('2,2', 'Chaos Orb', 0)), new Date(), a);
    guardarLectura('L2', lectura(casilla('1,1', 'Exalted Orb', 9)), new Date(), a);
    expect(leerCapturas('L1', a).currency.casillas.map((c) => c.cantidad)).toEqual([5]);
    guardarLectura('L1', lectura(casilla('1,1', 'Exalted Orb', 7)), new Date(), a);
    expect(leerCapturas('L1', a).currency.casillas.map((c) => c.cantidad)).toEqual([7]);
    quitarCaptura('L1', 'currency', a);
    expect(leerCapturas('L1', a)).toEqual({});
    expect(leerCapturas('L2', a).currency.casillas[0].cantidad).toBe(9);
  });

  it('un hueco tapado conserva lo último que se leyó en él', () => {
    const a = almacen();
    guardarLectura('L', lectura(casilla('1,1', 'Exalted Orb', 5), casilla('2,2', 'Chaos Orb', 3)), new Date(), a);
    guardarLectura('L', lectura(casilla('1,1', 'Exalted Orb', 6), casilla('2,2', 'Chaos Orb', null, { visible: false })), new Date(), a);
    expect(leerCapturas('L', a).currency.casillas.map((c) => c.cantidad)).toEqual([6, 3]);
  });

  it('un almacenamiento estropeado no rompe nada', () => {
    const a = almacen();
    a.setItem('onmypath.stash.capturas', '{"L":{"currency":{"casillas":3}},"M":5');
    expect(leerCapturas('L', a)).toEqual({});
    a.setItem('onmypath.stash.capturas', '{"L":{"currency":{"casillas":3}}}');
    expect(leerCapturas('L', a)).toEqual({});
  });
});

describe('valorarCaptura', () => {
  it('multiplica por la cantidad y valora la propia divisa primaria aunque no esté en la lista', () => {
    const v = valorarCaptura('currency', captura(casilla('1,1', 'Exalted Orb', 200), casilla('2,2', 'Divine Orb', 3)), SIN_NOMBRES, fuente);
    expect(v.valor).toBeCloseTo(5);
    expect(v.items.map((i) => i.nombre)).toEqual(['Divine Orb', 'Exalted Orb']);
  });

  it('lo dudoso no suma y se distingue de lo que no tiene precio', () => {
    const v = valorarCaptura('currency', captura(
      casilla('1,1', 'Exalted Orb', null),
      casilla('2,2', 'Rakiata\'s Flow', 2, { tipo: 'por-confirmar' }),
      casilla('3,3', null, 1, { tipo: 'libre', icono: icono(50) }),
      casilla('4,4', 'Cosa rara', 1),
    ), SIN_NOMBRES, fuente);
    expect(v).toMatchObject({ valor: 0, sinValorar: 1, captura: { dudosos: 3 } });
    expect(v.items.find((i) => i.casilla?.id === '1,1')?.casilla?.falta).toEqual(['cantidad']);
  });
});

describe('corregirCasilla', () => {
  it('recuerda el nombre de un hueco fijo desconocido y la cantidad de esa lectura', () => {
    const a = almacen();
    guardarLectura('L', lectura(casilla('9,9', null, null, { tipo: 'desconocido' })), new Date(), a);
    corregirCasilla('L', 'currency', '9,9', { nombre: ' Rakiata\'s Flow ', cantidad: 4 }, a);
    expect(valorarCaptura('currency', leerCapturas('L', a).currency, leerNombres(a), fuente)).toMatchObject({ valor: 8, captura: { dudosos: 0 }, items: [{ casilla: { nombrePuesto: true } }] });
    // En la siguiente lectura el nombre sigue, la cantidad vuelve a salir de la pantalla.
    const nueva = guardarLectura('L', lectura(casilla('9,9', null, 1, { tipo: 'desconocido' })), new Date(), a);
    expect(valorarCaptura('currency', nueva, leerNombres(a), fuente).valor).toBe(2);
  });

  it('en un hueco libre recuerda el icono, esté donde esté', () => {
    const a = almacen();
    guardarLectura('L', lectura(casilla('3,3', null, 1, { tipo: 'libre', icono: icono(50) })), new Date(), a);
    corregirCasilla('L', 'currency', '3,3', { nombre: 'Rakiata\'s Flow' }, a);
    const nueva = guardarLectura('L', lectura(
      casilla('3,3', null, 1, { tipo: 'libre', icono: icono(54) }),
      casilla('5,5', null, 3, { tipo: 'libre', icono: icono(51) }),
    ), new Date(), a);
    expect(valorarCaptura('currency', nueva, leerNombres(a), fuente)).toMatchObject({ valor: 6, captura: { dudosos: 1 } });
  });
});

describe('objetos reconocidos por su imagen', () => {
  /** Imagen de 48×48 con el nivel escrito en la esquina de abajo a la derecha. */
  const imagen = (nivel: number) => {
    const rgb = new Uint8Array(48 * 48 * 3).fill(40);
    for (let y = 30; y < 42; y++) for (let x = 26; x < 26 + nivel; x++) rgb.fill(250, (y * 48 + x) * 3, (y * 48 + x) * 3 + 3);
    return codificarBase64(rgb);
  };
  const libre = (id: string, nivel: number) => casilla(id, null, 2, { tipo: 'libre', icono: icono(50), imagen: imagen(nivel) });
  const valorDe = (c: CapturaStash, a: AlmacenamientoStash) => valorarCaptura('currency', c, leerNombres(a), fuente);

  it('si solo puede ser uno se cuenta sin preguntar, y el usuario puede cambiarlo', () => {
    const a = almacen();
    const { fecha } = guardarLectura('L', lectura(libre('3,3', 4)), new Date(), a);
    const c = guardarPosibles('L', 'currency', fecha, new Map([['3,3', ['Chaos Orb']]]), a)!;
    expect(c.casillas[0].imagen).toBeUndefined();
    expect(valorDe(c, a)).toMatchObject({ valor: 0.1, captura: { dudosos: 0 }, items: [{ nombre: 'Chaos Orb', casilla: { nombrePuesto: true } }] });
    corregirCasilla('L', 'currency', '3,3', { nombre: 'Rakiata\'s Flow' }, a);
    expect(valorDe(leerCapturas('L', a).currency, a).valor).toBe(4);
  });

  it('entre varios con el mismo dibujo pregunta, y no confunde un nivel con otro', () => {
    const a = almacen();
    const varios = ['Chaos Orb', 'Rakiata\'s Flow'];
    const { fecha } = guardarLectura('L', lectura(libre('3,3', 4), libre('5,5', 12)), new Date(), a);
    const c = guardarPosibles('L', 'currency', fecha, new Map([['3,3', varios], ['5,5', varios]]), a)!;
    expect(valorDe(c, a)).toMatchObject({ valor: 0, captura: { dudosos: 2 }, items: [{ casilla: { posibles: varios, imagen: expect.any(String) } }, {}] });
    corregirCasilla('L', 'currency', '3,3', { nombre: 'Rakiata\'s Flow' }, a);
    expect(valorDe(leerCapturas('L', a).currency, a)).toMatchObject({ valor: 4, captura: { dudosos: 1 } });
    corregirCasilla('L', 'currency', '5,5', { nombre: 'Chaos Orb' }, a);
    expect(valorDe(leerCapturas('L', a).currency, a)).toMatchObject({ valor: 4.1, captura: { dudosos: 0 } });
  });

  it('al releer conserva lo reconocido si sigue el mismo objeto', () => {
    const a = almacen();
    const { fecha } = guardarLectura('L', lectura(libre('3,3', 4), libre('5,5', 4)), new Date(), a);
    guardarPosibles('L', 'currency', fecha, new Map([['3,3', ['Chaos Orb']], ['5,5', ['Chaos Orb', 'Divine Orb']]]), a);
    const otro = casilla('3,3', null, 2, { tipo: 'libre', icono: icono(90), imagen: imagen(4) });
    expect(guardarLectura('L', lectura(libre('3,3', 9), libre('5,5', 4)), new Date(), a).casillas).toMatchObject([
      { posibles: ['Chaos Orb'] }, { posibles: ['Chaos Orb', 'Divine Orb'], imagen: imagen(4) },
    ]);
    // Con otro objeto, u otro nivel del mismo dibujo, hay que volver a mirar.
    const c = guardarLectura('L', lectura(otro, libre('5,5', 12)), new Date(), a).casillas;
    expect(c.map((x) => x.posibles)).toEqual([undefined, undefined]);
  });

  it('no toca una lectura más nueva', () => {
    const a = almacen();
    guardarLectura('L', lectura(libre('3,3', 4)), new Date(), a);
    expect(guardarPosibles('L', 'currency', 'otra', new Map([['3,3', ['Chaos Orb']]]), a)).toBeUndefined();
    expect(leerCapturas('L', a).currency.casillas[0].posibles).toBeUndefined();
  });
});

describe('corregirCasilla sin poder guardar', () => {
  it('avisa si el hueco no tiene icono o la pestaña ya no está', () => {
    const a = almacen();
    guardarLectura('L', lectura(casilla('3,3', null, 1, { tipo: 'libre' }), casilla('9,9', null, 1, { tipo: 'desconocido' })), new Date(), a);
    expect(corregirCasilla('L', 'currency', '3,3', { nombre: 'Chaos Orb' }, a)).toBe(false);
    expect(corregirCasilla('L', 'currency', '9,9', { nombre: 'Chaos Orb' }, a)).toBe(true);
    expect(corregirCasilla('L', 'otra', '9,9', { nombre: 'Chaos Orb' }, a)).toBe(false);
  });
});

describe('combinar', () => {
  const leida = valorarCaptura('currency', captura(casilla('1,1', 'Exalted Orb', 500), casilla('2,2', 'Divine Orb', 10), casilla('3,3', 'Chaos Orb', 20)), SIN_NOMBRES, fuente);

  it('suma pestañas distintas', () => {
    const r = combinar(valorar([listado('Doom Grip', 1, 4)], divisas), [leida], 'divine');
    expect(r.total).toBeCloseTo(4 + 16);
    expect(r.pestañas.map((p) => p.nombre)).toEqual(['Currency', '$$']);
  });

  it('si la pestaña pública es la misma, no cuenta dos veces lo que está a la venta', () => {
    const r = combinar(valorar([listado('Exalted Orb', 500, 0.02), listado('Divine Orb', 9, 1)], divisas), [leida], 'divine');
    // 500 ex a 0,02 y 9 div a la venta; de la captura solo queda el chaos.
    expect(r.total).toBeCloseTo(10 + 9 + 1);
    expect(r.pestañas.find((p) => p.captura)?.captura?.publica).toBe('$$');
  });

  it('unos orbes sueltos a la venta en otra pestaña sí se suman', () => {
    const r = combinar(valorar([listado('Divine Orb', 2, 1), listado('Exalted Orb', 20, 0.01)], divisas), [leida], 'divine');
    expect(r.total).toBeCloseTo(2.2 + 16);
  });

  it('funciona sin haber leído nunca las públicas', () => {
    expect(combinar(undefined, [leida], 'divine').total).toBeCloseTo(16);
  });
});

describe('etiquetasDeLectura', () => {
  it('pone precio sobre cada hueco, «?» en los dudosos y el total debajo', () => {
    const l = lectura(
      casilla('1,1', 'Exalted Orb', 19000, { aproximada: true }),
      casilla('2,2', 'Divine Orb', null),
      casilla('3,3', 'Chaos Orb', 0),
      casilla('4,4', 'Cosa rara', 2),
    );
    const v = valorarCaptura('currency', guardarLectura('L', l, new Date(), almacen()), SIN_NOMBRES, fuente);
    const e = etiquetasDeLectura(l, v, (n) => `${n} div`);
    expect(e.map((x) => x.texto).sort()).toEqual(['?', 'Currency: 190 div · 1 «?» sin contar · 1 sin precio', '—', '≈ 190 div'].sort());
    expect(e.filter((x) => x.mejor).map((x) => x.texto)).toEqual(['≈ 190 div']);
    // El ojo va solo en el total.
    expect(e.filter((x) => x.ojo).map((x) => [x.ojo, x.hueco])).toEqual([['currency', undefined]]);
  });
});

describe('objetoDeTooltip', () => {
  const catalogo = [
    'Exalted Orb',
    'Omen of Whittling',
    'Omen of Sinistral Erasure',
    'Uncut Skill Gem (Level 19)',
    'Uncut Skill Gem (Level 20)',
    'Perfect Iron Rune',
    'Soul Core of Azcapa',
  ];

  it('reconoce títulos exactos, partidos en dos líneas y con pequeños errores de OCR', () => {
    expect(objetoDeTooltip(['Omen of Whittling', 'While this item is in your Inventory'], catalogo)).toBe('Omen of Whittling');
    expect(objetoDeTooltip(['Omen of Sinistral', 'Erasure', 'Active while in inventory'], catalogo)).toBe('Omen of Sinistral Erasure');
    expect(objetoDeTooltip(['Soul Core of Azcap4'], catalogo)).toBe('Soul Core of Azcapa');
  });

  it('combina el título de una Uncut Gem con su línea de nivel', () => {
    expect(objetoDeTooltip(['Uncut Skill Gem', 'Level: 19', 'Creates a Skill Gem'], catalogo)).toBe('Uncut Skill Gem (Level 19)');
    expect(objetoDeTooltip(['Uncut Skill Gem', 'Gem Level: 20'], catalogo)).toBe('Uncut Skill Gem (Level 20)');
  });

  it('no se confunde con otros objetos mencionados dentro de la descripción', () => {
    expect(objetoDeTooltip(['Rare Ring', 'Your next Exalted Orb will add a suffix'], catalogo)).toBeUndefined();
  });
});
