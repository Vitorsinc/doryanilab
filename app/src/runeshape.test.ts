import { describe, expect, it } from 'vitest';
import { Divisas, Ninja } from './ninja';
import { resumirOfertas } from './precio';
import type { Peticion } from './red';
import { Trade } from './trade';
import {
  cajasAlineadas,
  consultaGemaRuneshape,
  corregirTextoOcr,
  divisasConExchange,
  formatearPrecioLibro,
  leerFilas,
  marcarMejor,
  parsearPremio,
  redondearLibro,
  resolverNombreGema,
  valorarFila,
  valorarFilas,
  type CapturaTexto,
  type FuenteRuneshape,
  type UnicoFuente,
} from './runeshape';

const CAPTURA_REAL: CapturaTexto = {
  ancho: 2557,
  alto: 1437,
  lineas: [
    // Intencionadamente mezcladas para comprobar que se ordenan por y.
    { texto: 'Unique Boots', x: 565, y: 579, ancho: 149, alto: 24 },
    { texto: 'ZuweshapeCombiwat10W6', x: 276, y: 161, ancho: 224, alto: 29 },
    { texto: '2x Orb of Chance', x: 524, y: 268, ancho: 191, alto: 20 },
    { texto: 't -ONGSM', x: 771, y: 450, ancho: 98, alto: 16 },
    { texto: 'Unique Body Armour', x: 479, y: 641, ancho: 236, alto: 26 },
    { texto: 'IX Orb of Chance', x: 527, y: 389, ancho: 189, alto: 20 },
    { texto: 'Unique Gloves', x: 556, y: 515, ancho: 159, alto: 25 },
    { texto: 'Rare Unique Item', x: 518, y: 327, ancho: 196, alto: 24 },
    { texto: 'Unique Helmet', x: 547, y: 452, ancho: 168, alto: 25 },
  ],
};

function crearFuente(
  exchange: Record<string, number>,
  unicos: UnicoFuente[] = [],
): FuenteRuneshape {
  const mapa = new Map<string, { nombre: string; valor: number }>();
  for (const [nombre, valor] of Object.entries(exchange)) {
    mapa.set(nombre.toLowerCase(), { nombre, valor });
  }
  return {
    buscarExchange: (nombre) => mapa.get(nombre.toLowerCase().trim()),
    nombresConocidos: () => Object.keys(exchange),
    todosLosUnicos: () => unicos,
  };
}

describe('runeshape — lectura y corrección de OCR', () => {
  it('extrae las 7 filas del ejemplo real ordenadas por y, corrige IX → 1x y descarta título y ruido', () => {
    const filas = leerFilas(CAPTURA_REAL);
    expect(filas).toHaveLength(7);
    expect(filas.map((f) => f.texto)).toEqual([
      '2x Orb of Chance',
      'Rare Unique Item',
      '1x Orb of Chance',
      'Unique Helmet',
      'Unique Gloves',
      'Unique Boots',
      'Unique Body Armour',
    ]);
    expect(filas.map((f) => f.y)).toEqual([268, 327, 389, 452, 515, 579, 641]);
    expect(filas.map(({ x, y, ancho, alto }) => ({ x, y, ancho, alto }))).toEqual([
      { x: 524, y: 268, ancho: 191, alto: 20 },
      { x: 518, y: 327, ancho: 196, alto: 24 },
      { x: 527, y: 389, ancho: 189, alto: 20 },
      { x: 547, y: 452, ancho: 168, alto: 25 },
      { x: 556, y: 515, ancho: 159, alto: 25 },
      { x: 565, y: 579, ancho: 149, alto: 24 },
      { x: 479, y: 641, ancho: 236, alto: 26 },
    ]);
    expect(filas.map((f) => f.premio)).toEqual([
      { tipo: 'moneda', nombre: 'Orb of Chance', cantidad: 2 },
      { tipo: 'unico', categoria: 'Cualquiera' },
      { tipo: 'moneda', nombre: 'Orb of Chance', cantidad: 1 },
      { tipo: 'unico', categoria: 'Helmet' },
      { tipo: 'unico', categoria: 'Gloves' },
      { tipo: 'unico', categoria: 'Boots' },
      { tipo: 'unico', categoria: 'Body Armour' },
    ]);
  });

  it('corrige prefijos confundidos por el OCR (IX/lx/Ix/1X/|x/!x → 1x y ZX/zx → 2x)', () => {
    expect(corregirTextoOcr('IX Orb of Chance')).toBe('1x Orb of Chance');
    expect(corregirTextoOcr('lx Orb of Chance')).toBe('1x Orb of Chance');
    expect(corregirTextoOcr('Ix Orb of Chance')).toBe('1x Orb of Chance');
    expect(corregirTextoOcr('1X Orb of Chance')).toBe('1x Orb of Chance');
    expect(corregirTextoOcr('|x Orb of Chance')).toBe('1x Orb of Chance');
    expect(corregirTextoOcr('!x Orb of Chance')).toBe('1x Orb of Chance');
    expect(corregirTextoOcr('ZX Orb of Chance')).toBe('2x Orb of Chance');
    expect(corregirTextoOcr('zx Orb of Chance')).toBe('2x Orb of Chance');
    expect(parsearPremio(corregirTextoOcr('ZX Exalted Orb'))).toEqual({
      tipo: 'moneda',
      nombre: 'Exalted Orb',
      cantidad: 2,
    });
  });

  it('lee un libro solo con gemas y Verisium (captura real con trozos sueltos y restos del borde)', () => {
    const l = (y: number, x: number, ancho: number, alto: number, texto: string) => ({ texto, x, y, ancho, alto });
    const filas = leerFilas({ ancho: 2560, alto: 1440, lineas: [
      l(161, 276, 224, 29, 'QuEhape Combiwat10W6'), l(213, 567, 192, 25, 'Verisium Pile B:'),
      l(282, 411, 303, 24, 'Support: Concussive Runes'), l(344, 451, 44, 20, 'Sklll'), l(344, 478, 236, 20, '• : Conductive Runes'),
      l(407, 544, 169, 25, 'Skill: Repulsion'), l(470, 468, 247, 20, 'Skill: Frostflame Nova'), l(533, 398, 51, 20, 'Sklll:'),
      l(533, 425, 331, 27, '• Fragments Of The Past C'), l(596, 493, 220, 20, 'Skill: Eternal March'), l(659, 476, 239, 26, 'Skill: Detonate Living'),
      l(1034, 218, 100, 16, 'on a druid?'), l(194, 801, 91, 20, 'Attack, Tr'),
    ] });
    expect(filas.map((f) => f.premio)).toEqual([
      { tipo: 'otro', nombre: 'Verisium Pile' },
      ...[
        'Concussive Runes', 'Conductive Runes', 'Repulsion', 'Frostflame Nova',
        'Fragments Of The Past', 'Eternal March', 'Detonate Living',
      ].map((nombre) => ({ tipo: 'gema', nombre })),
    ]);
    for (const f of filas) expect(Math.abs(f.x + f.ancho - 715)).toBeLessThan(25);
  });

  it("ignora líneas del tooltip cortadas fuera del libro aunque haya solo 1 combinación (p. ej. Farrul's Rune)", () => {
    const l = (y: number, x: number, ancho: number, alto: number, texto: string) => ({ texto, x, y, ancho, alto });
    const filas = leerFilas({
      ancho: 2560,
      alto: 1440,
      lineas: [
        l(154, 275, 224, 36, 'Ruweshape CoJiwat1014.6'),
        l(267, 389, 325, 20, "1x Farrul's Rune of the Chase"),
        // Tooltip abierto a la derecha del libro y cortado por zona_libro en x ≈ 892.
        l(250, 790, 102, 18, 'Socketable'),
        l(290, 790, 102, 18, 'Requires Lv'),
        l(320, 790, 102, 18, 'Grants 5%'),
        l(350, 790, 102, 18, 'Movement'),
      ],
    });
    expect(filas).toHaveLength(1);
    expect(filas[0].premio).toEqual({ tipo: 'moneda', nombre: "Farrul's Rune of the Chase", cantidad: 1 });
  });

  it("limpia restos con puntuación del borde del libro (p. ej. «1x Chilling Flux 'Q.»)", () => {
    const l = (y: number, x: number, ancho: number, alto: number, texto: string) => ({ texto, x, y, ancho, alto });
    const filas = leerFilas({
      ancho: 2560,
      alto: 1440,
      lineas: [
        l(160, 275, 224, 29, 'RuEhape Covwbiwaüows'),
        l(264, 547, 216, 29, "1x Chilling Flux 'Q."),
        l(325, 482, 233, 26, '1x Lesser Adept Rune'),
        l(388, 471, 243, 20, '1x Lesser Glacial Rune'),
        l(451, 491, 224, 26, "2x Armourer's Scrap"),
      ],
    });
    expect(filas.map((f) => f.premio)).toEqual([
      { tipo: 'moneda', nombre: 'Chilling Flux', cantidad: 1 },
      { tipo: 'moneda', nombre: 'Lesser Adept Rune', cantidad: 1 },
      { tipo: 'moneda', nombre: 'Lesser Glacial Rune', cantidad: 1 },
      { tipo: 'moneda', nombre: "Armourer's Scrap", cantidad: 2 },
    ]);
  });

  it('lee un libro con Masterwork Rune y una fila Undiscovered (título mal leído por OCR)', () => {
    const l = (y: number, x: number, ancho: number, alto: number, texto: string) => ({ texto, x, y, ancho, alto });
    const filas = leerFilas({
      ancho: 1091,
      alto: 1196,
      lineas: [
        l(154, 275, 258, 35, "Ruweshape CoJiwaüows '"),
        l(218, 484, 230, 20, '1x Masterwork Rune'),
        l(278, 594, 120, 24, 'Udiscovered'),
      ],
    });
    expect(filas).toHaveLength(2);
    expect(filas[0].premio).toEqual({ tipo: 'moneda', nombre: 'Masterwork Rune', cantidad: 1 });
    expect(filas[1].premio).toEqual({ tipo: 'desconocido' });
  });

  it('reconoce gemas con nivel («Skill Level 20: …») y tolera errores de OCR y trozos partidos', () => {
    expect(parsearPremio('Skill Level 20: Conductive Runes')).toEqual({
      tipo: 'gema',
      nombre: 'Conductive Runes',
      nivel: 20,
    });
    expect(parsearPremio('Sklll Leve1 2O: Eternal March')).toEqual({
      tipo: 'gema',
      nombre: 'Eternal March',
      nivel: 20,
    });
    const l = (y: number, x: number, ancho: number, alto: number, texto: string) => ({ texto, x, y, ancho, alto });
    const filas = leerFilas({
      ancho: 2560,
      alto: 1440,
      lineas: [
        l(200, 390, 90, 22, 'Skill Level'),
        l(200, 488, 227, 22, '20: Repulsion'),
        l(263, 370, 345, 22, 'Skill Level 20: Frostflame Nova'),
      ],
    });
    expect(filas.map((f) => f.premio)).toEqual([
      { tipo: 'gema', nombre: 'Repulsion', nivel: 20 },
      { tipo: 'gema', nombre: 'Frostflame Nova', nivel: 20 },
    ]);
  });

  it('no devuelve precio de exchange para una gema de nivel 20 aunque exista un nombre igual', async () => {
    const fuente = crearFuente({ 'Conductive Runes': 0.5 });
    const sinNivel = await valorarFila(
      { texto: 'Skill: Conductive Runes', premio: { tipo: 'gema', nombre: 'Conductive Runes' }, x: 500, y: 100, ancho: 200, alto: 22 },
      fuente,
    );
    expect(sinNivel?.valor).toBeCloseTo(0.5, 6);
    const conNivel = await valorarFila(
      { texto: 'Skill Level 20: Conductive Runes', premio: { tipo: 'gema', nombre: 'Conductive Runes', nivel: 20 }, x: 500, y: 160, ancho: 220, alto: 22 },
      fuente,
    );
    expect(conNivel).toBeNull();
  });

  it('las etiquetas salen en columna y del mismo tamaño aunque el OCR mida distinto cada línea', () => {
    const cajas = cajasAlineadas(leerFilas(CAPTURA_REAL));
    expect(new Set(cajas.map((c) => c.x + c.ancho)).size).toBe(1);
    expect(new Set(cajas.map((c) => c.alto)).size).toBe(1);
    expect(cajasAlineadas([])).toEqual([]);
  });

  it('con el título a la vista, unos premios que no conoce salen como desconocidos en vez de desaparecer', () => {
    const lineas = ['Runeshape Combinations', 'Algo Nuevo', 'Otra Cosa', 'Tercer Premio'].map((texto, i) => ({ texto, x: i ? 500 : 276, y: 160 + 60 * i, ancho: 200, alto: 24 }));
    expect(leerFilas({ ancho: 2560, alto: 1440, lineas }).map((f) => f.premio.tipo)).toEqual(['desconocido', 'desconocido', 'desconocido']);
    expect(leerFilas({ ancho: 2560, alto: 1440, lineas: lineas.slice(1) })).toEqual([]);
  });

  it('conserva una fila desconocida alineada dentro del libro', () => {
    const captura: CapturaTexto = {
      ancho: 2560,
      alto: 1440,
      lineas: [
        { texto: '2x Orb of Chance', x: 524, y: 268, ancho: 191, alto: 20 },
        { texto: 'Texto raro de prueba', x: 500, y: 330, ancho: 215, alto: 20 },
      ],
    };
    const filas = leerFilas(captura);
    expect(filas).toHaveLength(2);
    expect(filas[1].premio).toEqual({ tipo: 'desconocido' });
  });

  it('devuelve [] si la captura no contiene el libro (sin líneas o sin premios reconocibles)', () => {
    expect(leerFilas({ ancho: 2560, alto: 1440, lineas: [] })).toEqual([]);
    // Una sola línea que no es un premio: nada que mostrar (una sola de premio sí vale: libros de una combinación).
    expect(
      leerFilas({
        ancho: 2560,
        alto: 1440,
        lineas: [{ texto: 'Life 2.001/2.106', x: 524, y: 268, ancho: 191, alto: 20 }],
      }),
    ).toEqual([]);
    // Líneas dispersas cuyo borde derecho no coincide
    expect(
      leerFilas({
        ancho: 2560,
        alto: 1440,
        lineas: [
          { texto: '2x Orb of Chance', x: 200, y: 200, ancho: 180, alto: 20 },
          { texto: 'Unique Helmet', x: 900, y: 260, ancho: 160, alto: 20 },
        ],
      }),
    ).toEqual([]);
    // Líneas alineadas a la derecha pero ninguna es un premio
    expect(
      leerFilas({
        ancho: 2560,
        alto: 1440,
        lineas: [
          { texto: 'Options', x: 600, y: 200, ancho: 100, alto: 20 },
          { texto: 'Exit to Login', x: 560, y: 240, ancho: 140, alto: 20 },
        ],
      }),
    ).toEqual([]);
  });
});

describe('runeshape — valoración y selección de mejor fila', () => {
  it('calcula moneda multiplicando por la cantidad y acepta coincidencia aproximada (distancia ≤ 2)', async () => {
    const fuente = crearFuente({ 'Orb of Chance': 0.15, 'Chaos Orb': 0.05 });

    const doble = await valorarFila(
      { texto: '2x Orb of Chance', premio: { tipo: 'moneda', nombre: 'Orb of Chance', cantidad: 2 }, x: 500, y: 100, ancho: 190, alto: 20 },
      fuente,
    );
    expect(doble?.valor).toBeCloseTo(0.3, 6);

    // 1 carácter confundido por OCR ("Chanoe" vs "Chance", distancia = 1)
    const aprox1 = await valorarFila(
      { texto: '2x Orb of Chanoe', premio: { tipo: 'moneda', nombre: 'Orb of Chanoe', cantidad: 2 }, x: 500, y: 160, ancho: 190, alto: 20 },
      fuente,
    );
    expect(aprox1?.valor).toBeCloseTo(0.3, 6);
    expect(aprox1?.detalle).toBe('Orb of Chance');

    // 2 caracteres confundidos ("0rb of Chanoe", distancia = 2)
    const aprox2 = await valorarFila(
      { texto: '1x 0rb of Chanoe', premio: { tipo: 'moneda', nombre: '0rb of Chanoe', cantidad: 1 }, x: 500, y: 220, ancho: 190, alto: 20 },
      fuente,
    );
    expect(aprox2?.valor).toBeCloseTo(0.15, 6);

    // Demasiado lejos (distancia > 2) → null
    const lejana = await valorarFila(
      { texto: '1x Orb of Fusing', premio: { tipo: 'moneda', nombre: 'Orb of Fusing', cantidad: 1 }, x: 500, y: 280, ancho: 190, alto: 20 },
      fuente,
    );
    expect(lejana).toBeNull();
  });

  it('calcula la mediana de únicos por categoría usando datos-bases.json y devuelve null con menos de 3', async () => {
    const fuente = crearFuente({}, [
      // 4 Helmets → mediana de [0.1, 0.2, 0.6, 10] = 0.4
      { base: 'Rusted Greathelm', valor: 0.1 },
      { base: 'Soldier Greathelm', valor: 10 },
      { base: 'Twig Circlet', valor: 0.2 },
      { base: 'Shabby Hood', valor: 0.6 },
      // 3 Gloves → mediana de [0.05, 0.5, 4] = 0.5
      { base: 'Torn Gloves', valor: 4 },
      { base: 'Stocky Mitts', valor: 0.05 },
      { base: 'Suede Bracers', valor: 0.5 },
      // Solo 2 Boots → null (< 3)
      { base: 'Straw Sandals', valor: 0.3 },
      { base: 'Stone Greaves', valor: 1.2 },
      // 3 Body Armour → mediana de [0.02, 0.08, 2] = 0.08
      { base: 'Rusted Cuirass', valor: 2 },
      { base: 'Silk Robe', valor: 0.02 },
      { base: 'Tattered Robe', valor: 0.08 },
    ]);

    const filas = [
      { texto: 'Unique Helmet', premio: { tipo: 'unico', categoria: 'Helmet' } as const, x: 500, y: 1, ancho: 170, alto: 24 },
      { texto: 'Unique Gloves', premio: { tipo: 'unico', categoria: 'Gloves' } as const, x: 500, y: 2, ancho: 170, alto: 24 },
      { texto: 'Unique Boots', premio: { tipo: 'unico', categoria: 'Boots' } as const, x: 500, y: 3, ancho: 170, alto: 24 },
      { texto: 'Unique Body Armour', premio: { tipo: 'unico', categoria: 'Body Armour' } as const, x: 500, y: 4, ancho: 220, alto: 24 },
      { texto: 'Unique Inventado', premio: { tipo: 'unico', categoria: 'Inventado' } as const, x: 500, y: 5, ancho: 190, alto: 24 },
    ];

    const valores = await valorarFilas(filas, fuente);
    expect(valores[0]?.valor).toBeCloseTo(0.4, 6);
    expect(valores[1]?.valor).toBeCloseTo(0.5, 6);
    expect(valores[2]).toBeNull();
    expect(valores[3]?.valor).toBeCloseTo(0.08, 6);
    expect(valores[4]).toBeNull();
    expect(marcarMejor(valores)).toBe(1);
  });

  it('calcula la mediana global para Rare Unique Item (Cualquiera) y devuelve null en fila desconocida', async () => {
    const fuente = crearFuente({}, [
      { base: 'Rusted Greathelm', valor: 0.1 },
      { base: 'Torn Gloves', valor: 0.25 },
      { base: 'Straw Sandals', valor: 5 },
      { base: 'Rusted Cuirass', valor: 0.5 },
      { base: 'Silk Robe', valor: 0.9 },
    ]);

    // Ordenados: [0.1, 0.25, 0.5, 0.9, 5] → mediana = 0.5
    const cualquiera = await valorarFila(
      { texto: 'Rare Unique Item', premio: { tipo: 'unico', categoria: 'Cualquiera' }, x: 500, y: 10, ancho: 190, alto: 24 },
      fuente,
    );
    expect(cualquiera?.valor).toBeCloseTo(0.5, 6);

    const desconocida = await valorarFila(
      { texto: 'Algo sin sentido', premio: { tipo: 'desconocido' }, x: 500, y: 20, ancho: 190, alto: 24 },
      fuente,
    );
    expect(desconocida).toBeNull();

    // Con menos de 3 únicos en total también devuelve null
    const pocos = await valorarFila(
      { texto: 'Rare Unique Item', premio: { tipo: 'unico', categoria: 'Cualquiera' }, x: 500, y: 30, ancho: 190, alto: 24 },
      crearFuente({}, [{ base: 'Rusted Greathelm', valor: 1 }, { base: 'Silk Robe', valor: 2 }]),
    );
    expect(pocos).toBeNull();
  });

  it('marca el índice del mayor valor o -1 si no hay valores y funciona con Ninja.todosLosUnicos()', async () => {
    expect(marcarMejor([])).toBe(-1);
    expect(marcarMejor([null, null])).toBe(-1);
    expect(marcarMejor([null, { valor: 0.2 }, { valor: 1.5 }, { valor: 0.8 }])).toBe(2);

    const httpSinUso: Peticion = async () => {
      throw new Error('No debería hacer peticiones');
    };
    const ninja = new Ninja(httpSinUso, 'Liga');
    ninja.indexarExchange('Currency', {
      core: { primary: 'divine', secondary: 'exalted', rates: { exalted: 200 } },
      items: [{ id: 'chance', name: 'Orb of Chance' }],
      lines: [{ id: 'chance', primaryValue: 0.2 }],
    });
    ninja.indexarUnicos('UniqueArmours', {
      lines: [
        { name: 'Casco A', baseType: 'Rusted Greathelm', primaryValue: 0.05 },
        { name: 'Casco B', baseType: 'Soldier Greathelm', primaryValue: 0.1 },
        { name: 'Casco C', baseType: 'Twig Circlet', primaryValue: 2 },
      ],
    });
    expect(ninja.todosLosUnicos()).toHaveLength(3);

    const filas = leerFilas(CAPTURA_REAL);
    const valores = await valorarFilas(filas, ninja);
    // 2x Orb of Chance = 0.4, 1x Orb of Chance = 0.2, Unique Helmet = 0.1, Rare Unique Item = 0.1
    expect(valores[0]?.valor).toBeCloseTo(0.4, 6);
    expect(valores[1]?.valor).toBeCloseTo(0.1, 6);
    expect(valores[2]?.valor).toBeCloseTo(0.2, 6);
    expect(valores[3]?.valor).toBeCloseTo(0.1, 6);
    expect(marcarMejor(valores)).toBe(0);
  });
});

describe('lecturas con más ruido del OCR (resoluciones bajas)', () => {
  it('corrige letras mal leídas y basura delante', () => {
    expect(parsearPremio(corregirTextoOcr('Unigue Body Armour'))).toEqual({ tipo: 'unico', categoria: 'Body Armour' });
    expect(parsearPremio(corregirTextoOcr('Unique Cloves'))).toEqual({ tipo: 'unico', categoria: 'Gloves' });
    expect(parsearPremio(corregirTextoOcr('• Unique Helmet'))).toEqual({ tipo: 'unico', categoria: 'Helmet' });
    expect(parsearPremio(corregirTextoOcr('a Unique Helmet'))).toEqual({ tipo: 'unico', categoria: 'Helmet' });
    expect(parsearPremio(corregirTextoOcr('Rare Unigue Item'))).toEqual({ tipo: 'unico', categoria: 'Cualquiera' });
    expect(parsearPremio(corregirTextoOcr('IX Orb of Chance'))).toEqual({ tipo: 'moneda', nombre: 'Orb of Chance', cantidad: 1 });
  });

  it('en una captura panorámica la tolerancia del borde derecho sigue siendo la de 16:9', () => {
    const captura = { ancho: 3440, alto: 1440, lineas: [
      { texto: '2x Orb of Chance', x: 524, y: 268, ancho: 191, alto: 20 },
      { texto: 'Unique Boots', x: 565, y: 579, ancho: 150, alto: 24 },
      { texto: 'Unique Gloves', x: 556, y: 515, ancho: 159, alto: 25 },
      // 60 px a la derecha: con el ancho real (3440) pasaría por tolerancia, con la de 16:9 (≈38 px) no.
      { texto: 'Unique Helmet', x: 610, y: 452, ancho: 165, alto: 25 },
    ] };
    expect(leerFilas(captura).map((f) => f.texto)).not.toContain('Unique Helmet');
  });
});

describe('libro con una sola combinación (caso real de otro usuario)', () => {
  it('lee la única fila aunque el OCR no haya leído el título', () => {
    const captura = { ancho: 1846, alto: 1057, lineas: [
      { texto: "IX Farrul's Rune of the Chase", x: 310, y: 218, ancho: 223, alto: 15 },
    ] };
    const filas = leerFilas(captura);
    expect(filas).toHaveLength(1);
    expect(filas[0].premio).toEqual({ tipo: 'moneda', nombre: "Farrul's Rune of the Chase", cantidad: 1 });
    expect(filas[0].texto).toBe("1x Farrul's Rune of the Chase");
  });

  it('con ruido suelto alrededor sigue encontrando la única fila reconocible', () => {
    const captura = { ancho: 1846, alto: 1057, lineas: [
      { texto: 'GAME P/', x: 808, y: 160, ancho: 129, alto: 30 },
      { texto: "1x Farrul's Rune of the Chase", x: 305, y: 124, ancho: 223, alto: 15 },
    ] };
    expect(leerFilas(captura).map((f) => f.texto)).toEqual(["1x Farrul's Rune of the Chase"]);
  });

  it('sin ningún premio reconocible no inventa filas', () => {
    expect(leerFilas({ ancho: 1846, alto: 1057, lineas: [{ texto: 'GAME P/', x: 808, y: 160, ancho: 129, alto: 30 }] })).toEqual([]);
  });
});

describe('runeshape — consulta de gemas en trade2', () => {
  it('resuelve el nombre exacto de la gema admitiendo pequeños fallos de OCR', () => {
    const catalogo = ['Conductive Runes', 'Fragments Of The Past', 'Frostflame Nova'];
    expect(resolverNombreGema('fragments of the past', catalogo)).toBe('Fragments Of The Past');
    expect(resolverNombreGema('Frostfiame Nova', catalogo)).toBe('Frostflame Nova');
    expect(resolverNombreGema('Completamente Otra Cosa', catalogo)).toBe('Completamente Otra Cosa');
  });

  it('construye la consulta de trade2 sin categoría ni filtro de divisa', () => {
    expect(consultaGemaRuneshape('Conductive Runes', 20, { estado: 'securable', tiempo: '' })).toEqual({
      query: {
        status: { option: 'securable' },
        type: 'Conductive Runes',
        filters: {
          misc_filters: {
            filters: { corrupted: { option: 'false' }, gem_level: { min: 20 } },
          },
        },
      },
      sort: { price: 'asc' },
    });
    expect(consultaGemaRuneshape('Repulsion', undefined, { estado: 'available', tiempo: '1week' })).toEqual({
      query: {
        status: { option: 'available' },
        type: 'Repulsion',
        filters: {
          misc_filters: { filters: { corrupted: { option: 'false' } } },
          trade_filters: { filters: { indexed: { option: '1week' } } },
        },
      },
      sort: { price: 'asc' },
    });
  });

  it('amplía las divisas con el exchange sin mutar ninja.divisas.tasas', () => {
    const httpSinUso: Peticion = async () => { throw new Error('No debería hacer peticiones'); };
    const ninja = new Ninja(httpSinUso, 'Liga');
    ninja.indexarExchange('Currency', {
      core: { primary: 'divine', secondary: 'exalted', rates: { exalted: 200 } },
      items: [
        { id: 'regal', name: 'Regal Orb' },
        { id: 'transmute', name: 'Orb of Transmutation' },
      ],
      lines: [
        { id: 'regal', primaryValue: 0.005 },
        { id: 'transmute', primaryValue: 0.001 },
      ],
    });
    expect(ninja.divisas.tasas.has('regal')).toBe(false);
    const ampliadas = divisasConExchange(ninja);
    expect(ninja.divisas.tasas.has('regal')).toBe(false);
    expect(ampliadas.aPrimaria(2, 'regal')).toBeCloseTo(0.01, 6);
    expect(ampliadas.aPrimaria(5, 'transmute')).toBeCloseTo(0.005, 6);
    const resumen = resumirOfertas([
      { cantidad: 2, divisa: 'transmute', vendedor: 'a' },
      { cantidad: 1, divisa: 'regal', vendedor: 'b' },
      { cantidad: 1, divisa: 'regal', vendedor: 'c' },
    ], ampliadas);
    expect(resumen.estimado).toBeCloseTo(0.005, 6);
  });

  it('Trade.tiposGemas extrae solo los tipos del grupo gem y permite reintentar si falla', async () => {
    let llamadas = 0;
    const http: Peticion = async () => {
      llamadas++;
      if (llamadas === 1) return { estado: 503, cuerpo: {}, cache: false };
      return {
        estado: 200,
        cache: false,
        cuerpo: {
          result: [
            { id: 'currency', entries: [{ type: 'Exalted Orb' }] },
            { id: 'gem', entries: [{ type: 'Conductive Runes' }, { type: '' }, { type: 'Repulsion' }] },
          ],
        },
      };
    };
    const trade = new Trade(http, 'Liga');
    await expect(trade.tiposGemas()).rejects.toThrow();
    expect(await trade.tiposGemas()).toEqual(['Conductive Runes', 'Repulsion']);
    expect(await trade.tiposGemas()).toEqual(['Conductive Runes', 'Repulsion']);
    expect(llamadas).toBe(2);
  });

  it('redondea los precios del libro a 1 decimal y sube al entero a partir de ,9', () => {
    expect(redondearLibro(4.54)).toBe('4,5');
    expect(redondearLibro(3.14)).toBe('3,1');
    expect(redondearLibro(0.84)).toBe('0,8');
    expect(redondearLibro(0.86)).toBe('1');
    expect(redondearLibro(0.9)).toBe('1');
    expect(redondearLibro(0.94)).toBe('1');
    expect(redondearLibro(4.92)).toBe('5');
    expect(redondearLibro(12.88)).toBe('13');
    expect(redondearLibro(120.4)).toBe('120');
    expect(redondearLibro(0.04)).toBe('0,04');

    const divisas = new Divisas();
    divisas.tasas.set('exalted', 200);
    expect(formatearPrecioLibro(divisas, 4.92 / 200)).toBe('5 ex');
    expect(formatearPrecioLibro(divisas, 4.54 / 200)).toBe('4,5 ex');
    expect(formatearPrecioLibro(divisas, 1.91)).toBe('2 div');
  });
});

it('una gema se reconoce aunque el icono de la runa tape «Skill»', () => {
  for (const t of ['Level 20: Powered by Verisium', 'ill Level 20: Powered by Verisium', '%sk evel 20: Powered by Verisium']) {
    expect(parsearPremio(t), t).toEqual({ tipo: 'gema', nombre: 'Powered by Verisium', nivel: 20 });
  }
  expect(parsearPremio('Thaumaturgic Flux (Level 19)').tipo).not.toBe('gema');
});
