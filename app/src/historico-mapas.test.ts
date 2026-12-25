import { describe, expect, it } from 'vitest';
import {
  aplicarCosteASesion,
  CLAVE_COSTE,
  CLAVE_HISTORICO,
  compararMapas,
  costeEnPrimaria,
  costePorMapa,
  guardarConfigCoste,
  guardarHistorico,
  leerConfigCoste,
  leerHistorico,
  netoDeLoot,
  ponerCosteManual,
  registrarMapas,
  type DatosRegistro,
  type MapaGuardado,
} from './historico-mapas';
import type { LootMapa, LootSesion } from './loot';
import type { MapaSesion } from './sesion';

function almacen(inicial: Record<string, string> = {}) {
  const datos = { ...inicial };
  return { datos, getItem: (k: string) => datos[k] ?? null, setItem: (k: string, v: string) => { datos[k] = v; } };
}

const mapa = (clave: string, extra: Partial<MapaSesion> = {}): MapaSesion => ({
  clave, area: clave.split('#')[0], nombre: clave.split('#')[0], nivel: 79, inicioMs: 1000, segundos: 300, muertes: 0, ...extra,
});

const lootMapa = (valor: number, mapas: string[], extra: Partial<LootMapa> = {}): LootMapa => ({
  valor, mapas, objetos: [], dudosos: 0, sinIdentificar: 0, ...extra,
});

const loot = (porMapa: Record<string, LootMapa>): LootSesion => ({
  porMapa: new Map(Object.entries(porMapa)), total: 0, cubiertos: new Set(), ultimaLectura: null,
});

const registrar = (h: MapaGuardado[], datos: Partial<DatosRegistro>) =>
  registrarMapas(h, { liga: 'L', primaria: 'divine', inicioSesion: 's1', mapas: [], loot: null, costeActual: null, ...datos });

describe('coste de un mapa', () => {
  it('reparte las tablets entre los mapas que duran', () => {
    expect(costePorMapa({ waystone: 2, tablets: 30, usos: 10, moneda: 'exalted' })).toBe(5);
    expect(costePorMapa({ waystone: 2, tablets: null, usos: 10, moneda: 'exalted' })).toBe(2);
    expect(costePorMapa({ waystone: 0, tablets: null, usos: 10, moneda: 'exalted' })).toBe(0);
    expect(costePorMapa({ waystone: null, tablets: 30, usos: 10, moneda: 'exalted' })).toBeNull();
  });

  it('valida lo guardado', () => {
    expect(leerConfigCoste(almacen())).toEqual({ waystone: null, tablets: null, usos: 10, moneda: 'exalted' });
    expect(leerConfigCoste(almacen({ [CLAVE_COSTE]: '{roto' })).waystone).toBeNull();
    const malo = JSON.stringify({ waystone: -1, tablets: 'x', usos: 0, moneda: 'oro' });
    expect(leerConfigCoste(almacen({ [CLAVE_COSTE]: malo }))).toEqual({ waystone: null, tablets: null, usos: 10, moneda: 'exalted' });
    const a = almacen();
    guardarConfigCoste({ waystone: 0, tablets: 5, usos: 4, moneda: 'chaos' }, a);
    expect(leerConfigCoste(a)).toEqual({ waystone: 0, tablets: 5, usos: 4, moneda: 'chaos' });
  });

  it('sin cambio de divisas no hay coste (nunca un 0 inventado)', () => {
    const config = { waystone: 100, tablets: null, usos: 10, moneda: 'exalted' as const };
    expect(costeEnPrimaria(config, undefined)).toBeNull();
    expect(costeEnPrimaria(config, { aPrimaria: () => undefined })).toBeNull();
    expect(costeEnPrimaria(config, { aPrimaria: (n) => n / 100 })).toBe(1);
    expect(costeEnPrimaria({ ...config, waystone: null }, { aPrimaria: (n) => n })).toBeNull();
  });
});

describe('histórico', () => {
  it('apunta los mapas de la sesión y devuelve la misma referencia si no cambia nada', () => {
    const datos = { mapas: [mapa('A#1')], loot: loot({ 'A#1': lootMapa(3, ['A#1'], { dudosos: 1, sinIdentificar: 2 }) }), costeActual: 1 };
    const h = registrar([], datos);
    expect(h).toEqual([{
      liga: 'L', primaria: 'divine', clave: 'A#1', area: 'A', nombre: 'A', nivel: 79, inicioMs: 1000, coste: 1,
      sesiones: { s1: { segundos: 300, muertes: 0, loot: { valor: 3, sinSumar: 3, mapas: ['A#1'] } } },
    }]);
    expect(registrar(h, datos)).toBe(h);
    expect(registrar(h, {})).toBe(h);
  });

  it('suma las sesiones de un mapa retomado y cuenta el coste una vez', () => {
    let h = registrar([], { mapas: [mapa('A#1', { muertes: 1 })], loot: loot({ 'A#1': lootMapa(3, ['A#1']) }), costeActual: 1 });
    h = registrar(h, { inicioSesion: 's2', mapas: [mapa('A#1', { inicioMs: 9000, segundos: 100 })], loot: loot({ 'A#1': lootMapa(2, ['A#1']) }), costeActual: 7 });
    expect(h).toHaveLength(1);
    expect(h[0].inicioMs).toBe(1000);
    expect(h[0].coste).toBe(1);
    const { grupos } = compararMapas(h, 'L', 'divine', 'nombre');
    expect(grupos[0]).toMatchObject({ medidos: 1, segundos: 400, muertes: 1, loot: 5, coste: 1, neto: 4 });
  });

  it('no pierde un loot guardado si ahora no se puede calcular', () => {
    const h = registrar([], { mapas: [mapa('A#1')], loot: loot({ 'A#1': lootMapa(3, ['A#1']) }) });
    const despues = registrar(h, { mapas: [mapa('A#1', { segundos: 350 })], loot: loot({}) });
    expect(despues[0].sesiones.s1).toMatchObject({ segundos: 350, loot: { valor: 3 } });
  });

  it('pone el coste a los que no lo tenían y no reescribe el que ya estaba', () => {
    let h = registrar([], { mapas: [mapa('A#1')] });
    expect(h[0].coste).toBeNull();
    h = registrar(h, { mapas: [mapa('A#1'), mapa('B#2', { inicioMs: 2000 })], costeActual: 2, origenCoste: '2 ex' });
    expect(h.map((m) => m.coste)).toEqual([2, 2]);
    h = registrar(h, { mapas: [mapa('A#1'), mapa('B#2', { inicioMs: 2000 })], costeActual: 5 });
    expect(h.map((m) => m.coste)).toEqual([2, 2]);
    // Los de otras sesiones no se tocan.
    const otra = registrar(registrar([], { mapas: [mapa('A#1')] }), { inicioSesion: 's2', mapas: [mapa('C#3')], costeActual: 2 });
    expect(otra.find((m) => m.clave === 'A#1')!.coste).toBeNull();
  });

  it('aplica el coste a la sesión salvo a los corregidos a mano, y null vuelve a automático', () => {
    let h = registrar([], { mapas: [mapa('A#1'), mapa('B#2', { inicioMs: 2000 })], costeActual: 1 });
    h = ponerCosteManual(h, 'L', 'A#1', 9);
    expect(h[0]).toMatchObject({ coste: 9, manual: true });
    h = aplicarCosteASesion(h, { liga: 'L', inicioSesion: 's1', coste: 3, origenCoste: '3 ex' });
    expect(h.map((m) => m.coste)).toEqual([9, 3]);
    expect(aplicarCosteASesion(h, { liga: 'L', inicioSesion: 's1', coste: 3, origenCoste: '3 ex' })).toBe(h);
    h = ponerCosteManual(h, 'L', 'A#1', null);
    expect(h[0].coste).toBeNull();
    expect(h[0]).not.toHaveProperty('manual');
    expect(registrar(h, { mapas: [mapa('A#1')], costeActual: 3 })[0].coste).toBe(3);
    expect(ponerCosteManual(h, 'L', 'nada', 1)).toBe(h);
  });

  it('separa las ligas y conserva como mucho los 1000 más recientes', () => {
    let h = registrar([], { mapas: [mapa('A#1')] });
    h = registrar(h, { liga: 'Otra', mapas: [mapa('A#1')] });
    expect(h).toHaveLength(2);
    const muchos = Array.from({ length: 1001 }, (_, i) => mapa(`M#${i}`, { inicioMs: 5000 + i }));
    h = registrar(h, { mapas: muchos });
    expect(h).toHaveLength(1000);
    expect(h[0].clave).toBe('M#1');
  });

  it('aguanta un almacén corrupto', () => {
    expect(leerHistorico(almacen())).toEqual([]);
    expect(leerHistorico(almacen({ [CLAVE_HISTORICO]: '{roto' }))).toEqual([]);
    expect(leerHistorico(almacen({ [CLAVE_HISTORICO]: '{"a":1}' }))).toEqual([]);
    expect(leerHistorico(almacen({ [CLAVE_HISTORICO]: '[null,3,{"clave":"A#1"}]' }))).toEqual([]);
    const h = registrar([], { mapas: [mapa('A#1')], loot: loot({ 'A#1': lootMapa(3, ['A#1']) }) });
    const a = almacen();
    guardarHistorico(h, a);
    expect(leerHistorico(a)).toEqual(h);
  });
});

describe('neto', () => {
  it('resta el coste de todos los mapas del loot y calla si falta alguno', () => {
    const costes: Record<string, number | null> = { 'A#1': 1, 'B#2': 2, 'C#3': null };
    const costeDe = (c: string) => costes[c];
    expect(netoDeLoot({ valor: 10, mapas: ['A#1', 'B#2'] }, costeDe)).toBe(7);
    expect(netoDeLoot({ valor: 10, mapas: ['A#1', 'C#3'] }, costeDe)).toBeNull();
    expect(netoDeLoot({ valor: 10, mapas: ['D#4'] }, costeDe)).toBeNull();
  });
});

describe('comparar mapas', () => {
  /** Un mapa medido por su cuenta. */
  const medido = (h: MapaGuardado[], clave: string, valor: number, costeActual: number | null, extra: Partial<MapaSesion> = {}) =>
    registrar(h, { inicioSesion: clave, mapas: [mapa(clave, extra)], loot: loot({ [clave]: lootMapa(valor, [clave]) }), costeActual });

  it('agrupa por mapa o nivel; las medias de coste y neto solo con los mapas que tienen coste', () => {
    let h = medido([], 'A#1', 10, 2);
    h = medido(h, 'A#2', 4, null);
    const { grupos, sinCoste } = compararMapas(h, 'L', 'divine', 'nombre');
    expect(sinCoste).toBe(1);
    expect(grupos).toHaveLength(1);
    expect(grupos[0]).toMatchObject({ grupo: 'A', medidos: 2, segundos: 300, loot: 7, conCoste: 1, coste: 2, neto: 8, netoHora: 96, lootHora: 84, fiable: false });
    expect(compararMapas(h, 'L', 'divine', 'nivel').grupos[0].grupo).toBe('79');
  });

  it('deja fuera los mapas cuyo loot va junto con otro y dice cuántos son', () => {
    let h = registrar([], { mapas: [mapa('A#1'), mapa('B#2')], loot: loot({ 'B#2': lootMapa(9, ['A#1', 'B#2']) }), costeActual: 1 });
    h = medido(h, 'C#3', 5, 1);
    const r = compararMapas(h, 'L', 'divine', 'nombre');
    expect(r.agrupados).toBe(2);
    expect(r.grupos.map((g) => g.grupo)).toEqual(['C']);
  });

  it('ignora otra liga u otra divisa y los mapas sin lectura', () => {
    let h = medido([], 'A#1', 10, 1);
    h = registrar(h, { mapas: [mapa('B#2')] });
    expect(compararMapas(h, 'Otra', 'divine', 'nombre').grupos).toEqual([]);
    expect(compararMapas(h, 'L', 'exalted', 'nombre').grupos).toEqual([]);
    expect(compararMapas(h, 'L', 'divine', 'nombre').grupos.map((g) => g.grupo)).toEqual(['A']);
  });

  it('ordena: fiables por neto/h, luego pocos datos y al final sin coste por loot/h', () => {
    let h: MapaGuardado[] = [];
    for (let i = 0; i < 3; i++) h = medido(h, `Flojo#${i}`, 2, 1);
    for (let i = 0; i < 3; i++) h = medido(h, `Bueno#${i}`, 5, 1);
    h = medido(h, 'Poco#1', 50, 1);
    h = medido(h, 'SinA#1', 3, null);
    h = medido(h, 'SinB#1', 8, null);
    const { grupos } = compararMapas(h, 'L', 'divine', 'nombre');
    expect(grupos.map((g) => g.grupo)).toEqual(['Bueno', 'Flojo', 'Poco', 'SinB', 'SinA']);
    expect(grupos.map((g) => g.fiable)).toEqual([true, true, false, false, false]);
    expect(grupos[3]).toMatchObject({ coste: null, neto: null, netoHora: null });
  });

  it('cuenta lo que no tiene precio', () => {
    const h = registrar([], { mapas: [mapa('A#1')], loot: loot({ 'A#1': lootMapa(1, ['A#1'], { sinIdentificar: 4 }) }) });
    expect(compararMapas(h, 'L', 'divine', 'nombre').grupos[0].sinSumar).toBe(4);
  });
});
