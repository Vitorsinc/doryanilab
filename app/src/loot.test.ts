import { describe, expect, it } from 'vitest';
import { compararInventarios, fotoDe, guardarInventario, leerRegistroLoot, lootDeSesion, lootPorHora, type InventarioLeido } from './loot';
import { celdasDeUrl } from './ritual';
import type { DatosSesion, EventoArea } from './sesion';

const T0 = new Date('2026-12-22T10:00:00Z');

function almacen() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}
const zona = (min: number, area: string, semilla = 1): EventoArea => ({ hora: `2026/12/22 10:${String(min).padStart(2, '0')}:00`, area, nivel: 80, semilla });
const objeto = (nombre: string, cantidad: number | null, valor = 1, dudoso = false) => ({ nombre, tipo: 'Currency', valor, cantidad, dudoso });
const leido = (z: EventoArea, objetos: InventarioLeido['objetos'], sin = 0): InventarioLeido => ({ zona: z, objetos, sin_identificar: sin });
const sesion = (areas: EventoArea[]): DatosSesion => ({ inicio: '2026/12/22 10:00:00', fin: '2026/12/22 11:00:00', areas, muertes: [] });

/** Aplica las lecturas y devuelve el loot por mapa. */
function calcular(areas: EventoArea[], lecturas: InventarioLeido[]) {
  const a = almacen();
  for (const l of lecturas) guardarInventario('L', l, T0, a);
  return lootDeSesion(sesion(areas), leerRegistroLoot('L', a));
}

describe('compararInventarios', () => {
  it('suma pilas del mismo objeto y solo cuenta lo que hay de más', () => {
    const z = zona(0, 'HideoutX');
    const antes = fotoDe(leido(z, [objeto('Chaos Orb', 20), objeto('Waystone', 1)]));
    const despues = fotoDe(leido(z, [objeto('Chaos Orb', 20), objeto('Chaos Orb', 5), objeto('Divine Orb', 1, 100)], 3));
    const l = compararInventarios(antes, despues);
    expect(l.objetos.map((o) => [o.nombre, o.cantidad])).toEqual([['Divine Orb', 1], ['Chaos Orb', 5]]);
    expect(l.valor).toBe(105);
    expect(l.sinIdentificar).toBe(3);
  });

  it('no suma lo dudoso ni lo que no se puede leer', () => {
    const z = zona(0, 'HideoutX');
    const l = compararInventarios(
      fotoDe(leido(z, [objeto('Vaal Orb', null)])),
      fotoDe(leido(z, [objeto('Vaal Orb', 30), objeto('Loreweave', 1, 50, true)])),
    );
    expect(l.valor).toBe(0);
    expect(l.dudosos).toBe(2);
  });
});

describe('lootDeSesion', () => {
  const [h0, a, h1, b, h2] = [zona(0, 'HideoutX'), zona(1, 'MapA'), zona(10, 'HideoutX'), zona(12, 'MapB'), zona(20, 'HideoutX')];

  it('compara la salida de una visita con la vuelta en la siguiente, sin contar lo guardado entre medias', () => {
    const r = calcular([h0, a, h1, b, h2], [
      leido(h0, []),
      leido(h1, [objeto('Chaos Orb', 10)]),
      leido(h1, []), // lo guarda en el stash
      leido(h2, [objeto('Chaos Orb', 3)]),
    ]);
    expect(r.porMapa.get('MapA#1')?.valor).toBe(10);
    expect(r.porMapa.get('MapB#1')?.valor).toBe(3);
    expect(r.total).toBe(13);
    // MapA dura 9 min y MapB 8.
    expect(lootPorHora(r, [{ clave: 'MapA#1', segundos: 540 }, { clave: 'MapB#1', segundos: 480 }])).toBeCloseTo(13 / (17 / 60));
  });

  it('volver a entrar en el mismo mapa suma en él', () => {
    const otra = zona(12, 'MapA');
    const r = calcular([h0, a, h1, otra, h2], [leido(h0, []), leido(h1, [objeto('Chaos Orb', 10)]), leido(h2, [objeto('Chaos Orb', 14)])]);
    expect([...r.porMapa.keys()]).toEqual(['MapA#1']);
    expect(r.porMapa.get('MapA#1')).toMatchObject({ valor: 14, objetos: [{ cantidad: 14 }], mapas: ['MapA#1'] });
  });

  it('sin lectura entre dos mapas, el loot de los dos va al último', () => {
    const r = calcular([h0, a, h1, b, h2], [leido(h0, []), leido(h2, [objeto('Chaos Orb', 7)])]);
    expect(r.porMapa.has('MapA#1')).toBe(false);
    expect(r.porMapa.get('MapB#1')?.mapas).toEqual(['MapA#1', 'MapB#1']);
    expect(r.cubiertos.size).toBe(2);
  });

  it('sin lectura de partida no inventa nada', () => {
    const r = calcular([h0, a, h1], [leido(h1, [objeto('Chaos Orb', 10)])]);
    expect(r.porMapa.size).toBe(0);
    expect(r.cubiertos.size).toBe(0);
  });

  it('lo recogido en la campaña no es del mapa siguiente', () => {
    const r = calcular([h0, zona(2, 'G1_4'), h1, b, h2], [leido(h0, []), leido(h2, [objeto('Chaos Orb', 7)])]);
    expect(r.porMapa.size).toBe(0);
  });

  it('la ciudad y el escondite seguidos son la misma parada', () => {
    const ciudad = zona(11, 'G1_town');
    const r = calcular([h0, a, h1, ciudad, b, h2], [
      leido(h0, []), leido(h1, [objeto('Chaos Orb', 5)]), leido(ciudad, [objeto('Chaos Orb', 1)]), leido(h2, [objeto('Chaos Orb', 2)]),
    ]);
    expect(r.porMapa.get('MapA#1')?.valor).toBe(5);
    expect(r.porMapa.get('MapB#1')?.valor).toBe(1);
  });
});

it('el registro se vacía al cambiar de liga y no crece sin límite', () => {
  const a = almacen();
  for (let i = 0; i < 100; i++) guardarInventario('L', leido({ ...zona(0, 'HideoutX'), hora: `2026/12/22 10:00:${1000 + i}` }, []), T0, a);
  expect(Object.keys(leerRegistroLoot('L', a).visitas)).toHaveLength(80);
  expect(leerRegistroLoot('Otra', a).visitas).toEqual({});
});

it('lee el tamaño en casillas de la URL del icono', () => {
  const url = (o: unknown) => `https://web.poecdn.com/gen/image/${btoa(JSON.stringify([25, 14, o])).replace(/=+$/, '')}/abc/X.png`;
  expect(celdasDeUrl(url({ f: '2DItems/X', w: 2, h: 3 }))).toEqual([2, 3]);
  expect(celdasDeUrl(url({ f: '2DItems/X' }))).toBeNull();
  expect(celdasDeUrl('https://assets.poe.ninja/x.png')).toBeNull();
});
