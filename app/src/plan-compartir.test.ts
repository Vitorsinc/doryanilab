import { describe, expect, it } from 'vitest';
import { MAX_OBJETIVOS, type PlanGuardado } from './planificador';
import { codificarPlan, decodificarPlan } from './plan-compartir';

function aCodigoCrudo(payload: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binario = '';
  for (let i = 0; i < bytes.length; i++) binario += String.fromCharCode(bytes[i]);
  return 'OMP1:' + btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const PLAN_EJEMPLO: PlanGuardado = {
  base: 'Sapphire Ring',
  clase: 'Rings',
  objetivos: [
    { grupo: 'IncreasedLife', tipo: 'Prefix', tierMin: 1 },
    { grupo: 'FireResistance', tipo: 'Suffix', tierMin: 2 },
  ],
  precioBaseEx: 3.5,
};

describe('codificarPlan y decodificarPlan', () => {
  it('hace ida y vuelta exacta y genera base64url sin relleno con prefijo OMP1:', () => {
    const codigo = codificarPlan(PLAN_EJEMPLO);

    expect(codigo.startsWith('OMP1:')).toBe(true);
    expect(codigo.slice(5)).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(codigo).not.toContain('=');
    expect(codigo).not.toContain('+');
    expect(codigo).not.toContain('/');

    expect(decodificarPlan(codigo)).toEqual(PLAN_EJEMPLO);
  });

  it('acepta espacios y saltos de línea alrededor del código', () => {
    const codigo = codificarPlan(PLAN_EJEMPLO);
    expect(decodificarPlan(`  \n\t ${codigo}\r\n  `)).toEqual(PLAN_EJEMPLO);
  });

  it('soporta caracteres no ASCII en la base, clase y grupos', () => {
    const planUtf8: PlanGuardado = {
      base: 'Anillo de Rubí · ñoño — 蒼玉の指輪',
      clase: 'Anillos mágicos',
      objetivos: [{ grupo: 'VidaMáxima', tipo: 'Prefix', tierMin: 1 }],
      precioBaseEx: 0,
    };

    const codigo = codificarPlan(planUtf8);
    expect(codigo.startsWith('OMP1:')).toBe(true);
    expect(codigo.slice(5)).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodificarPlan(codigo)).toEqual(planUtf8);
  });

  it('permite hasta MAX_OBJETIVOS objetivos y mismo grupo con distinto tipo', () => {
    const planMax: PlanGuardado = {
      base: 'Ruby Ring',
      clase: 'Rings',
      objetivos: [
        { grupo: 'SharedGroup', tipo: 'Prefix', tierMin: 1 },
        { grupo: 'SharedGroup', tipo: 'Suffix', tierMin: 2 },
        { grupo: 'G3', tipo: 'Prefix', tierMin: 3 },
        { grupo: 'G4', tipo: 'Suffix', tierMin: 1 },
        { grupo: 'G5', tipo: 'Prefix', tierMin: 2 },
        { grupo: 'G6', tipo: 'Suffix', tierMin: 4 },
      ],
      precioBaseEx: 12,
    };

    expect(planMax.objetivos).toHaveLength(MAX_OBJETIVOS);
    expect(decodificarPlan(codificarPlan(planMax))).toEqual(planMax);
  });

  it('rechaza basura, cadenas vacías, prefijo incorrecto y base64 inválido sin lanzar', () => {
    const valido = codificarPlan(PLAN_EJEMPLO);

    expect(decodificarPlan('')).toBeNull();
    expect(decodificarPlan('   \n\t  ')).toBeNull();
    expect(decodificarPlan('hola mundo')).toBeNull();
    expect(decodificarPlan('OMP2:' + valido.slice(5))).toBeNull();
    expect(decodificarPlan('omp1:' + valido.slice(5))).toBeNull();
    expect(decodificarPlan('OMP1:')).toBeNull();
    expect(decodificarPlan('OMP1:!!!@@@###')).toBeNull();
    expect(decodificarPlan('OMP1:a')).toBeNull(); // longitud mod 4 === 1
    expect(decodificarPlan(valido + '=')).toBeNull(); // relleno no permitido
    expect(decodificarPlan('OMP1:/+==')).toBeNull();
    // Bytes UTF-8 inválidos (0xFF, 0xFE)
    expect(decodificarPlan('OMP1:__4')).toBeNull();
    expect(decodificarPlan(null as unknown as string)).toBeNull();
    expect(decodificarPlan(undefined as unknown as string)).toBeNull();
  });

  it('rechaza JSON malformado o que no sea un objeto', () => {
    const malJson = 'OMP1:' + btoa('{"b":"Ring"').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodificarPlan(malJson)).toBeNull();
    expect(decodificarPlan(aCodigoCrudo(null))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo([]))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo('texto'))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo(42))).toBeNull();
  });

  it('rechaza demasiados objetivos o lista vacía', () => {
    const demasiados = Array.from({ length: MAX_OBJETIVOS + 1 }, (_, i) => [`Grupo${i}`, i % 2 === 0 ? 'P' : 'S', 1]);
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: demasiados, p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [], p: 1 }))).toBeNull();
  });

  it('rechaza grupos repetidos con el mismo tipo', () => {
    expect(
      decodificarPlan(
        aCodigoCrudo({
          b: 'Sapphire Ring',
          c: 'Rings',
          o: [
            ['IncreasedLife', 'P', 1],
            ['IncreasedLife', 'P', 2],
          ],
          p: 1,
        }),
      ),
    ).toBeNull();
  });

  it('rechaza tipos incorrectos, tiers inválidos, precios negativos y textos demasiado largos', () => {
    // base vacía o no string
    expect(decodificarPlan(aCodigoCrudo({ b: '', c: 'Rings', o: [['Life', 'P', 1]], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: '   ', c: 'Rings', o: [['Life', 'P', 1]], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 123, c: 'Rings', o: [['Life', 'P', 1]], p: 1 }))).toBeNull();
    // clase no string
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: null, o: [['Life', 'P', 1]], p: 1 }))).toBeNull();
    // precio negativo o no número
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['Life', 'P', 1]], p: -1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['Life', 'P', 1]], p: '1' }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['Life', 'P', 1]], p: null }))).toBeNull();
    // objetivo con forma o tipos inválidos
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: 'no-array', p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['Life', 'P']], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['Life', 'Prefix', 1]], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['', 'P', 1]], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [[42, 'P', 1]], p: 1 }))).toBeNull();
    // tierMin no entero o < 1
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['Life', 'P', 0]], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['Life', 'P', -2]], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['Life', 'P', 1.5]], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [['Life', 'P', '1']], p: 1 }))).toBeNull();
    // textos excesivamente largos
    const largo = 'A'.repeat(200);
    expect(decodificarPlan(aCodigoCrudo({ b: largo, c: 'Rings', o: [['Life', 'P', 1]], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: largo, o: [['Life', 'P', 1]], p: 1 }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ b: 'Ring', c: 'Rings', o: [[largo, 'P', 1]], p: 1 }))).toBeNull();
  });

  it('incluye los mods a evitar y sigue leyendo los códigos antiguos sin ellos', () => {
    const conEvitar: PlanGuardado = {
      ...PLAN_EJEMPLO,
      evitar: [
        { grupo: 'ColdResistance', tipo: 'Suffix' },
        { grupo: 'IncreasedMana', tipo: 'Prefix' },
      ],
    };
    expect(decodificarPlan(codificarPlan(conEvitar))).toEqual(conEvitar);
    // Sin «evitar» no se escribe la clave y el plan vuelve igual.
    expect(codificarPlan(PLAN_EJEMPLO)).toBe(aCodigoCrudo({ b: 'Sapphire Ring', c: 'Rings', o: [['IncreasedLife', 'P', 1], ['FireResistance', 'S', 2]], p: 3.5 }));
  });

  it('rechaza mods a evitar mal formados, repetidos, que choquen con un objetivo o de más', () => {
    const base = { b: 'Ring', c: 'Rings', o: [['Life', 'P', 1]], p: 1 };
    expect(decodificarPlan(aCodigoCrudo({ ...base, e: 'x' }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ ...base, e: [['Mana', 'X']] }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ ...base, e: [['Life', 'P']] }))).toBeNull(); // ya es objetivo
    expect(decodificarPlan(aCodigoCrudo({ ...base, e: [['Mana', 'P'], ['Mana', 'P']] }))).toBeNull();
    expect(decodificarPlan(aCodigoCrudo({ ...base, e: [['A', 'P'], ['B', 'P'], ['C', 'S'], ['D', 'S']] }))).toBeNull();
    // 1 objetivo + 3 a evitar = 4 ≤ 6: válido
    expect(decodificarPlan(aCodigoCrudo({ ...base, e: [['A', 'P'], ['B', 'P'], ['C', 'S']] }))?.evitar).toHaveLength(3);
  });
});
