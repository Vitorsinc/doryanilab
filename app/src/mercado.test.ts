import { describe, expect, it } from 'vitest';
import {
  coincideTexto,
  contarMercado,
  emblemasMercado,
  filasMercado,
  filtrarMercado,
  historicoDe,
  nombreCategoria,
  ordenarMercado,
  proporcionVolumen,
  pulsoMercado,
} from './mercado';
import { Ninja, type PrecioNinja } from './ninja';
import type { Peticion } from './red';

const httpSinUso: Peticion = async () => {
  throw new Error('No debería hacer peticiones');
};

function crearNinjaPrueba(): Ninja {
  const ninja = new Ninja(httpSinUso, 'Dawn of the Hunt');

  ninja.indexarExchange('Currency', {
    core: {
      primary: 'divine',
      secondary: 'exalted',
      rates: { exalted: 280, chaos: 30 },
      items: [
        { id: 'divine', name: 'Divine Orb' },
        { id: 'exalted', name: 'Exalted Orb' },
        { id: 'chaos', name: 'Chaos Orb' },
      ],
    },
    lines: [
      { id: 'divine', primaryValue: 1, volumePrimaryValue: 5000, sparkline: { totalChange: 0, data: [0, 0] } },
      { id: 'exalted', primaryValue: 0.0036, volumePrimaryValue: 1200, sparkline: { totalChange: -12, data: [0, -12] } },
      { id: 'chaos', primaryValue: 0.033, volumePrimaryValue: 0.2, sparkline: { totalChange: 180, data: [0, 180] } },
    ],
  });

  ninja.indexarExchange('Ritual', {
    items: [{ id: 'omen-whittling', name: 'Omen of Whittling' }],
    lines: [
      { id: 'omen-whittling', primaryValue: 0.9, volumePrimaryValue: 150, sparkline: { totalChange: 25, data: [0, 10, 25] } },
    ],
  });

  ninja.indexarUnicos('UniqueAccessories', {
    lines: [
      {
        name: 'Waistgate',
        baseType: 'Heavy Belt',
        primaryValue: 1.5,
        listingCount: 4,
        corrupted: true,
        sparkLine: { totalChange: 300, data: [0, 300] },
      },
      {
        name: 'Waistgate',
        baseType: 'Heavy Belt',
        primaryValue: 0.25,
        listingCount: 60,
        sparkLine: { totalChange: 15, data: [0, 5, 15] },
      },
      {
        name: 'Ingenuity',
        baseType: 'Utility Belt',
        primaryValue: 20,
        listingCount: 45,
        sparkLine: { totalChange: -35, data: [0, -15, -35] },
      },
    ],
  });

  ninja.indexarUnicos('UniqueWeapons', {
    lines: [
      {
        name: 'Relic Blade',
        baseType: 'Broad Sword',
        primaryValue: 5,
        listingCount: 3,
        sparkLine: { totalChange: 1200, data: [0, 1200] },
      },
      {
        name: 'Silent Bow',
        baseType: 'Dualstring Bow',
        primaryValue: 1.5,
        listingCount: 30,
      },
    ],
  });

  return ninja;
}

describe('filasMercado y nombreCategoria', () => {
  it('agrupa variantes de únicos usando la de más ofertas y calcula fiabilidad', () => {
    const ninja = crearNinjaPrueba();
    const filas = filasMercado(ninja);

    const waistgate = filas.find((f) => f.precio.nombre === 'Waistgate')!;
    expect(waistgate).toBeDefined();
    expect(waistgate.variantes).toBe(2);
    expect(waistgate.precio.valor).toBe(0.25);
    expect(waistgate.precio.ofertas).toBe(60);
    expect(waistgate.fiable).toBe(true);
    expect(filas.filter((f) => f.precio.nombre === 'Waistgate')).toHaveLength(1);

    const divine = filas.find((f) => f.precio.nombre === 'Divine Orb')!;
    expect(divine.variantes).toBe(1);
    expect(divine.fiable).toBe(true);

    const relic = filas.find((f) => f.precio.nombre === 'Relic Blade')!;
    expect(relic.fiable).toBe(false);
  });

  it('devuelve el nombre visible de la categoría o el propio tipo si no existe', () => {
    expect(nombreCategoria('Ritual')).toBe('Omens');
    expect(nombreCategoria('UniqueAccessories')).toBe('Accesorios');
    expect(nombreCategoria('Desconocido')).toBe('Desconocido');
  });
});

describe('coincideTexto, filtrarMercado y contarMercado', () => {
  it('filtra con varias palabras repartidas entre nombre y base, sin mayúsculas ni acentos', () => {
    const filas = filasMercado(crearNinjaPrueba());
    const favs = new Set(['waistgate', 'omen of whittling']);

    const porTexto = filtrarMercado(filas, { texto: 'héavy WAIST', categoria: '', favoritos: favs });
    expect(porTexto.map((f) => f.precio.nombre)).toEqual(['Waistgate']);

    const cintura = filtrarMercado(filas, { texto: 'belt', categoria: '', favoritos: favs });
    expect(cintura.map((f) => f.precio.nombre).sort()).toEqual(['Ingenuity', 'Waistgate']);

    const soloFavs = filtrarMercado(filas, { texto: '', categoria: 'favoritos', favoritos: favs });
    expect(soloFavs.map((f) => f.precio.nombre).sort()).toEqual(['Omen of Whittling', 'Waistgate']);

    const waist = filas.find((f) => f.precio.nombre === 'Waistgate')!;
    expect(coincideTexto(waist, 'belt gate')).toBe(true);
    expect(coincideTexto(waist, 'belt sword')).toBe(false);
  });

  it('cuenta coincidencias por tipo, total y favoritos', () => {
    const filas = filasMercado(crearNinjaPrueba());
    const favs = new Set(['waistgate', 'divine orb']);

    const todo = contarMercado(filas, '', favs);
    expect(todo.get('')).toBe(8);
    expect(todo.get('favoritos')).toBe(2);
    expect(todo.get('Currency')).toBe(3);
    expect(todo.get('Ritual')).toBe(1);
    expect(todo.get('UniqueAccessories')).toBe(2);
    expect(todo.get('UniqueWeapons')).toBe(2);

    const filtrado = contarMercado(filas, 'belt', favs);
    expect(filtrado.get('')).toBe(2);
    expect(filtrado.get('favoritos')).toBe(1);
    expect(filtrado.get('UniqueAccessories')).toBe(2);
    expect(filtrado.get('Currency')).toBeUndefined();
  });
});

describe('ordenarMercado', () => {
  it('ordena por cambio dejando lo no fiable al final en ambos sentidos y sin serie lo último', () => {
    const filas = filasMercado(crearNinjaPrueba());

    const desc = ordenarMercado(filas, 'cambio', true);
    expect(desc.map((f) => f.precio.nombre)).toEqual([
      'Omen of Whittling', // fiable +25
      'Waistgate',         // fiable +15
      'Divine Orb',        // fiable 0
      'Exalted Orb',       // fiable -12
      'Ingenuity',         // fiable -35
      'Relic Blade',       // no fiable +1200
      'Chaos Orb',         // no fiable +180 (volumen 0.2)
      'Silent Bow',        // sin serie
    ]);

    const asc = ordenarMercado(filas, 'cambio', false);
    expect(asc.map((f) => f.precio.nombre)).toEqual([
      'Ingenuity',         // fiable -35
      'Exalted Orb',       // fiable -12
      'Divine Orb',        // fiable 0
      'Waistgate',         // fiable +15
      'Omen of Whittling', // fiable +25
      'Chaos Orb',         // no fiable +180
      'Relic Blade',       // no fiable +1200
      'Silent Bow',        // sin serie
    ]);
  });

  it('ordena por precio y volumen sin modificar la lista original y desempata por nombre', () => {
    const filas = filasMercado(crearNinjaPrueba());
    const original = filas.map((f) => f.precio.nombre);

    const porPrecioDesc = ordenarMercado(filas, 'precio', true);
    expect(porPrecioDesc.slice(0, 4).map((f) => f.precio.nombre)).toEqual([
      'Ingenuity',   // 20
      'Relic Blade', // 5
      'Silent Bow',  // 1.5
      'Divine Orb',  // 1
    ]);
    expect(porPrecioDesc[porPrecioDesc.length - 1].precio.nombre).toBe('Exalted Orb');

    const porPrecioAsc = ordenarMercado(filas, 'precio', false);
    expect(porPrecioAsc[0].precio.nombre).toBe('Exalted Orb');
    expect(porPrecioAsc[porPrecioAsc.length - 1].precio.nombre).toBe('Ingenuity');

    const porVolumen = ordenarMercado(filas, 'volumen', true);
    expect(porVolumen.slice(0, 3).map((f) => f.precio.nombre)).toEqual([
      'Divine Orb',  // volumen 5000
      'Exalted Orb', // volumen 1200
      'Ingenuity',   // 45 * 20 = 900
    ]);

    expect(filas.map((f) => f.precio.nombre)).toEqual(original);
  });
});

describe('historicoDe', () => {
  it('calcula fechas en UTC cruzando de mes y el último punto iguala al precio actual', () => {
    const ninja = crearNinjaPrueba();
    const omen = ninja.buscarExchange('Omen of Whittling')!;
    const puntos = historicoDe(omen, '2026-03-01');

    expect(puntos.map((p) => p.dia)).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
    expect(puntos[puntos.length - 1].total).toBeCloseTo(omen.valor, 6);
    expect(puntos[0].total).toBeCloseTo(omen.valor / 1.25, 6);
  });

  it('devuelve lista vacía si no hay serie', () => {
    const ninja = crearNinjaPrueba();
    const bow = ninja.buscarUnico('Silent Bow')[0];
    expect(historicoDe(bow, '2026-03-01')).toEqual([]);
  });

  it('añade el punto de partida que poe.ninja no manda en currency', () => {
    const p = { nombre: 'X', tipo: 'Currency', valor: 95, enlace: '', serie: { datos: [-10, -5], cambio: -5 } };
    const h = historicoDe(p, '2026-12-24');
    expect(h.map((x) => x.dia)).toEqual(['2026-12-22', '2026-12-23', '2026-12-24']);
    expect(h.map((x) => Math.round(x.total))).toEqual([100, 90, 95]);
  });
});

describe('emblemasMercado', () => {
  const fila = (tipo: string, nombre: string, volumen: number, icono?: string) =>
    ({ precio: { tipo, nombre, volumen, valor: 1, icono } as PrecioNinja, variantes: 1, fiable: true });

  it('usa el item elegido aunque otro mueva más, venga antes o después', () => {
    const divine = fila('Currency', 'Divine Orb', 5, 'd.png');
    const chaos = fila('Currency', 'Chaos Orb', 90, 'c.png');
    expect(emblemasMercado([divine, chaos]).get('Currency')?.nombre).toBe('Divine Orb');
    expect(emblemasMercado([chaos, divine]).get('Currency')?.nombre).toBe('Divine Orb');
  });

  it('si el elegido no está o no tiene icono, usa el de más volumen que lo tenga', () => {
    const filas = [
      fila('Ritual', 'Omen of Light', 99),
      fila('Ritual', 'Omen A', 5, 'a.png'),
      fila('Ritual', 'Omen B', 50, 'b.png'),
      fila('Ritual', 'Omen C', 80),
    ];
    expect(emblemasMercado(filas).get('Ritual')?.nombre).toBe('Omen B');
  });
});

describe('filtros rápidos, pulsoMercado y proporcionVolumen', () => {
  it('filtra por subiendo, bajando, líquidos y alertas', () => {
    const filas = filasMercado(crearNinjaPrueba());
    const vacio = new Set<string>();
    const alertas = new Set(['waistgate']);

    expect(filtrarMercado(filas, { texto: '', categoria: '', favoritos: vacio, rapido: 'alertas', alertas }).map((f) => f.precio.nombre))
      .toEqual(['Waistgate']);
    expect(filtrarMercado(filas, { texto: '', categoria: '', favoritos: vacio, rapido: 'liquidos' }).map((f) => f.precio.nombre))
      .not.toContain('Relic Blade');
    expect(filtrarMercado(filas, { texto: '', categoria: '', favoritos: vacio, rapido: 'subiendo' }).map((f) => f.precio.nombre))
      .toContain('Omen of Whittling');
    expect(filtrarMercado(filas, { texto: '', categoria: '', favoritos: vacio, rapido: 'bajando' }).map((f) => f.precio.nombre))
      .toContain('Ingenuity');
  });

  it('calcula el pulso del mercado solo con items líquidos y proporciones logarítmicas de volumen', () => {
    const filas = filasMercado(crearNinjaPrueba());
    const pulso = pulsoMercado(filas);
    expect(pulso.mayorSubida?.fila.precio.nombre).toBe('Omen of Whittling');
    expect(pulso.mayorBajada?.fila.precio.nombre).toBe('Ingenuity');
    expect(pulso.masVolumen?.precio.nombre).toBe('Divine Orb');

    const prop = proporcionVolumen(filas);
    expect(prop.get('divine orb')).toBe(1);
    expect(prop.get('exalted orb')!).toBeGreaterThan(0.5);
    expect(prop.get('exalted orb')!).toBeLessThan(1);
  });
});
