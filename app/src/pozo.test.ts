import { describe, expect, it } from 'vitest';
import { modsDeBase, poolsUnicosDelPozo } from './bases';
import { baseEnPantalla, esqueleto, etiquetasDelPozo, etiquetasSinBase, familiasDelPozo, lineasDeOpciones, rangosDe, reconocerOpciones, valoresLeidos } from './pozo';

const linea = (texto: string, y: number) => ({ texto, x: 100, y, ancho: 300, alto: 20 });
const anillo = async () => familiasDelPozo((await modsDeBase({ base: 'Gold Ring', nivelItem: 100, rareza: 'Rare' }))!);

/** Cómo saldría un tier en pantalla: con el valor más bajo de cada rango. */
const enPantalla = (texto: string) => texto.replace(/\((-?[\d.]+)[-–]-?[\d.]+\)/g, '$1');

describe('Well of Souls', () => {
  it('compara textos sin los números', () => {
    expect(esqueleto('(110-134)% increased Physical Damage')).toBe('#% increased physical damage');
    expect(esqueleto('+111(110-134) to maximum Life')).toBe(esqueleto('+(10-20) to maximum Life'));
    expect(esqueleto('-13% to Cold Resistance')).toBe(esqueleto('+5% to Cold Resistance'));
  });

  it('lee valores y rangos, también negativos', () => {
    expect(valoresLeidos('Adds 10 to 20,5 Fire Damage')).toEqual([10, 20.5]);
    expect(valoresLeidos('-13(-15--10)% to X')).toEqual([-13]);
    expect(rangosDe('Adds (1-2) to (3-4.5) Damage')).toEqual([[1, 2], [3, 4.5]]);
    expect(rangosDe('(-15--10)% to X, +5 to Y')).toEqual([[-15, -10], [5, 5]]);
  });

  it('da el tier de cada opción, aunque el OCR falle en alguna letra', async () => {
    const familias = await anillo();
    const vida = familias.find((f) => f.lineas.join() === '# to maximum life' && f.tiers.length > 3)!;
    const mana = familias.find((f) => f.lineas.join() === '# to maximum mana' && f.tiers.length > 3)!;
    const opciones = reconocerOpciones([
      linea('Well of Souls', 10),
      linea(enPantalla(vida.tiers[0].lineas[0]).replace('maximum', 'max1mum'), 100),
      linea(enPantalla(mana.tiers[2].lineas[0]), 160),
    ], familias);
    expect(opciones.map((o) => o.tier)).toEqual([1, 3]);
    expect(etiquetasDelPozo(opciones)).toMatchObject([
      { texto: `T1/${vida.tiers.length}`, mejor: true, y: 100, estado: 'ok' },
      { texto: `T3/${mana.tiers.length}`, mejor: false, y: 160 },
    ]);
  });

  it('con un número imposible pone «?» en vez de inventarse el tier', async () => {
    const opciones = reconocerOpciones([linea('+99999 to maximum Life', 100), linea('+99999 to maximum Mana', 160)], await anillo());
    expect(etiquetasDelPozo(opciones).map((e) => e.texto)).toEqual(['?', '?']);
  });

  it('con menos de dos mods no enseña nada', async () => {
    expect(reconocerOpciones([linea('+50 to maximum Life', 100), linea('Quest Log', 160)], await anillo())).toEqual([]);
  });

  // Captura de Vitor (728×410) con la descripción del item al lado: sus mods no son opciones.
  const captura = ([
    ['THE WELL OF SOULS', 205, 112, 67, 10], ['RUNE BRANCH', 335, 77, 55, 8], ['GEMINI BOW', 338, 86, 50, 8],
    ['152% INCREASED PHYSICAL DAMAGE', 304, 170, 117, 8], ['ADDS 18 TO 59 PHYSICAL DAMAGE', 308, 179, 109, 8], ['17% INCREASED ATTACK SPEED', 316, 196, 94, 8],
    ['24% INCREASED PHYSICAL DAMAGE', 178, 228, 110, 8], ['+43 TO ACCURACY RATING', 192, 237, 82, 8],
    ['ADDS 2 TO 41 LIGHTNING DAMAGE', 178, 264, 110, 8], ['ADDS 23 TO 37 COLD DAMAGE', 186, 296, 94, 8], ['CONFIRM', 217, 323, 32, 7],
  ] as Array<[string, number, number, number, number]>).map(([texto, x, y, ancho, alto]) => ({ texto, x, y, ancho, alto }));

  it('en una captura real etiqueta solo las tres opciones, con su tier', async () => {
    const base = baseEnPantalla(captura, ['Gemini Bow', 'Gold Ring', 'Gemini Bow'])!;
    expect(base).toBe('Gemini Bow');
    const familias = familiasDelPozo((await modsDeBase({ base, nivelItem: 100, rareza: 'Rare' }))!);
    for (const lineas of [captura, captura.slice(1)]) { // también si no se lee el título
      const opciones = reconocerOpciones(lineasDeOpciones(lineas, 728, 410), familias, true);
      expect(etiquetasDelPozo(opciones).map((e) => [e.texto, e.y])).toEqual([['T7/8', 228], ['T7/10', 264], ['T5/10', 296]]);
    }
  });

  it('sin ver la base no se fía de la de otro item', async () => {
    expect(reconocerOpciones(lineasDeOpciones(captura, 728, 410), await anillo(), true)).toEqual([]);
    expect(baseEnPantalla([linea('Gold Ring', 1), linea('Ruby Ring', 2)], ['Gold Ring', 'Ruby Ring'])).toBeUndefined();
  });

  // Captura real de Vitor (2000×1123) con anillo, sin tooltip abierto y con el nombre de zona arriba a la derecha.
  const capturaAnillo = ([
    ['The Well of Souls', 1149, 49, 143, 15],
    ['Monster Level: 22', 1150, 74, 142, 15],
    ['INVENTORY', 1592, 64, 127, 18],
    ['THE WELL OF SOULS', 578, 224, 153, 14],
    ['+59 TO MAXIMUM MANA', 553, 548, 204, 16],
    ['ADDS 1 TO 28 LIGHTNING DAMAGE TO ATTACKS', 463, 633, 385, 14],
    ['+11 TO EVASION RATING', 556, 717, 197, 14],
    ['CONFIRM', 613, 789, 82, 11],
  ] as Array<[string, number, number, number, number]>).map(([texto, x, y, ancho, alto]) => ({ texto, x, y, ancho, alto }));

  it('ignora el nombre de zona junto al mapa y el botón CONFIRM, y etiqueta incluso sin ver la base', async () => {
    const lineas = lineasDeOpciones(capturaAnillo, 2000, 1123);
    expect(lineas.map((l) => l.texto)).toEqual([
      '+59 TO MAXIMUM MANA',
      'ADDS 1 TO 28 LIGHTNING DAMAGE TO ATTACKS',
      '+11 TO EVASION RATING',
    ]);
    // Con base conocida (anillo)
    const conBase = etiquetasDelPozo(reconocerOpciones(lineas, await anillo(), true));
    expect(conBase).toHaveLength(3);
    expect(conBase.every((e) => e.estado === 'ok' && /^T\d+\/\d+$/.test(e.texto))).toBe(true);
    // Sin haber copiado el item ni pasado el ratón por encima
    const catalogos = (await poolsUnicosDelPozo()).map(familiasDelPozo);
    const sinBase = etiquetasSinBase(lineas, catalogos);
    expect(sinBase).toHaveLength(3);
    expect(sinBase.map((e) => e.y)).toEqual([548, 633, 717]);
    expect(sinBase.every((e) => e.estado === 'ok' && /^T\d+/.test(e.texto))).toBe(true);
  });
});
