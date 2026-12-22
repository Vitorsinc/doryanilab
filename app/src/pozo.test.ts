import { describe, expect, it } from 'vitest';
import { modsDeBase } from './bases';
import { baseEnPantalla, esqueleto, etiquetasDelPozo, familiasDelPozo, lineasDeOpciones, rangosDe, reconocerOpciones, valoresLeidos } from './pozo';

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
});
