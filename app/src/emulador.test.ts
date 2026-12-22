import { describe, expect, it } from 'vitest';
import type { ModPob } from './crafteo';
import {
  aplicar,
  deshacer,
  esErrorEmulador,
  esOmenCompatible,
  estadoInicial,
  MONEDAS_EMULADOR,
  OMENS_EMULADOR,
  omensParaMoneda,
  puedeAplicar,
  tierDeMod,
  type EstadoEmulador,
} from './emulador';

function mod(
  id: string,
  tipo: 'Prefix' | 'Suffix' | undefined,
  grupo: string,
  nivel: number,
  peso: number,
  linea = `Mod ${id}`,
): ModPob {
  return {
    id,
    ...(tipo ? { tipo } : {}),
    grupo,
    afijo: grupo,
    nivel,
    peso,
    lineas: [linea],
    tags: ['ring'],
  };
}

function secuencia(valores: number[]): () => number {
  let i = 0;
  return () => {
    const v = valores[Math.min(i, valores.length - 1)];
    i++;
    return v;
  };
}

function ok(res: ReturnType<typeof aplicar>): EstadoEmulador {
  expect(esErrorEmulador(res)).toBe(false);
  if (esErrorEmulador(res)) throw new Error(res.error);
  return res;
}

const POOL_COMPLETO: ModPob[] = [
  // Prefijos con varios tiers y niveles
  mod('LifeLow', 'Prefix', 'Life', 10, 100, '+(10-19) to maximum Life'),
  mod('LifeMid', 'Prefix', 'Life', 44, 100, '+(40-49) to maximum Life'),
  mod('LifeHigh', 'Prefix', 'Life', 75, 100, '+(70-79) to maximum Life'),
  mod('ManaLow', 'Prefix', 'Mana', 20, 100, '+(20-29) to maximum Mana'),
  mod('ManaHigh', 'Prefix', 'Mana', 55, 100, '+(60-69) to maximum Mana'),
  mod('EsMid', 'Prefix', 'EnergyShield', 36, 100, '+(30-39) to maximum Energy Shield'),
  mod('PhysHigh', 'Prefix', 'PhysicalDamage', 72, 100, 'Adds (8-12) to (16-22) Physical Damage'),
  // Sufijos con varios tiers y niveles
  mod('FireLow', 'Suffix', 'FireRes', 12, 100, '+(10-15)% to Fire Resistance'),
  mod('FireMid', 'Suffix', 'FireRes', 45, 100, '+(26-35)% to Fire Resistance'),
  mod('FireHigh', 'Suffix', 'FireRes', 74, 100, '+(36-41)% to Fire Resistance'),
  mod('ColdMid', 'Suffix', 'ColdRes', 35, 100, '+(20-29)% to Cold Resistance'),
  mod('LightHigh', 'Suffix', 'LightRes', 50, 100, '+(30-35)% to Lightning Resistance'),
  mod('CastHigh', 'Suffix', 'CastSpeed', 70, 100, '(10-12)% increased Cast Speed'),
  // Mods que deben quedar fuera del pool
  mod('SinPeso', 'Prefix', 'Blocked', 1, 0, '+1 to Nothing'),
  mod('NivelAlto', 'Prefix', 'TooHigh', 90, 500, '+999 to Everything'),
  mod('SinTipo', undefined, 'DisplayOnly', 1, 500, 'Essence display'),
];

describe('emulador: estado inicial, filtrado de pool y pesos', () => {
  it('crea estado normal vacío con el nivel dado y deshacer sin historial no falla', () => {
    const ini = estadoInicial(82);
    expect(ini).toEqual({
      rareza: 'Normal',
      nivelItem: 82,
      mods: [],
      gasto: {},
      historial: [],
    });
    expect(deshacer(ini)).toBe(ini);
    expect(MONEDAS_EMULADOR).toHaveLength(17);
    expect(OMENS_EMULADOR).toHaveLength(16);
  });

  it('elige proporcionalmente al peso e ignora peso <= 0, nivel > nivelItem y mods sin tipo', () => {
    const pool: ModPob[] = [
      mod('SinPeso', 'Prefix', 'G0', 1, 0),
      mod('NivelAlto', 'Prefix', 'G1', 85, 1000),
      mod('SinTipo', undefined, 'G2', 1, 1000),
      mod('A', 'Prefix', 'GA', 10, 10),
      mod('B', 'Suffix', 'GB', 10, 30),
    ];
    const ini = estadoInicial(80);

    // Peso total válido = 10 + 30 = 40: [0, 0.25) -> A, [0.25, 1) -> B.
    const conA = ok(aplicar(ini, pool, 'Orb of Transmutation', undefined, () => 0.24));
    expect(conA.rareza).toBe('Magic');
    expect(conA.mods.map((m) => m.id)).toEqual(['A']);
    expect(conA.gasto).toEqual({ 'Orb of Transmutation': 1 });

    const conB = ok(aplicar(ini, pool, 'Orb of Transmutation', undefined, () => 0.25));
    expect(conB.mods.map((m) => m.id)).toEqual(['B']);
  });
});

describe('emulador: límites de prefijos/sufijos y grupos sin repetir', () => {
  it('respeta máximo 1 prefijo y 1 sufijo en Magic y nunca repite grupo', () => {
    const pool: ModPob[] = [
      mod('Life1', 'Prefix', 'Life', 50, 10),
      mod('Life2', 'Prefix', 'Life', 20, 10),
      mod('Mana1', 'Prefix', 'Mana', 30, 10),
      mod('Fire1', 'Suffix', 'FireRes', 40, 10),
    ];
    // Transmutation elige Life1 (Prefijo)
    const e1 = ok(aplicar(estadoInicial(80), pool, 'Orb of Transmutation', undefined, () => 0));
    expect(e1.mods.map((m) => m.id)).toEqual(['Life1']);

    // Augmentation en Magic con 1 prefijo SOLO puede añadir sufijo (Fire1), aunque azar = 0
    const e2 = ok(aplicar(e1, pool, 'Orb of Augmentation', undefined, () => 0));
    expect(e2.rareza).toBe('Magic');
    expect(e2.mods.map((m) => m.id)).toEqual(['Life1', 'Fire1']);

    // Magic lleno (1P + 1S): otro Augmentation devuelve error y no muta ni cuenta gasto
    const err = aplicar(e2, pool, 'Orb of Augmentation', undefined, () => 0);
    expect(esErrorEmulador(err)).toBe(true);
    expect(e2.mods).toHaveLength(2);
    expect(e2.gasto).toEqual({ 'Orb of Transmutation': 1, 'Orb of Augmentation': 1 });

    // Regal pasa a Rare y NO puede repetir grupo Life (solo queda Mana1 en prefijos)
    const e3 = ok(aplicar(e2, pool, 'Regal Orb', undefined, () => 0));
    expect(e3.rareza).toBe('Rare');
    expect(e3.mods.map((m) => m.id)).toEqual(['Life1', 'Fire1', 'Mana1']);
  });

  it('respeta máximo 3 prefijos y 3 sufijos en Rare y rechaza Exalted al llenarse', () => {
    const pool: ModPob[] = [
      mod('P1', 'Prefix', 'GP1', 10, 10),
      mod('P2', 'Prefix', 'GP2', 10, 10),
      mod('P3', 'Prefix', 'GP3', 10, 10),
      mod('P4', 'Prefix', 'GP4', 10, 10),
      mod('S1', 'Suffix', 'GS1', 10, 10),
      mod('S2', 'Suffix', 'GS2', 10, 10),
      mod('S3', 'Suffix', 'GS3', 10, 10),
      mod('S4', 'Suffix', 'GS4', 10, 10),
    ];

    // Alchemy con azar=0 elige P1, P2, P3 y luego al llenar 3 prefijos elige S1
    let e = ok(aplicar(estadoInicial(80), pool, 'Orb of Alchemy', undefined, () => 0));
    expect(e.rareza).toBe('Rare');
    expect(e.mods.map((m) => m.id)).toEqual(['P1', 'P2', 'P3', 'S1']);

    // Dos Exalted completan S2 y S3 (nunca P4 porque ya hay 3 prefijos)
    e = ok(aplicar(e, pool, 'Exalted Orb', undefined, () => 0));
    e = ok(aplicar(e, pool, 'Exalted Orb', undefined, () => 0));
    expect(e.mods.map((m) => m.id)).toEqual(['P1', 'P2', 'P3', 'S1', 'S2', 'S3']);
    expect(puedeAplicar(e, pool, 'Exalted Orb')).toBe(false);

    // Con 3P + 3S, Exalted da error
    const err = aplicar(e, pool, 'Exalted Orb', undefined, () => 0);
    expect(esErrorEmulador(err)).toBe(true);
    expect(e.gasto['Exalted Orb']).toBe(2);
  });
});

describe('emulador: variantes Greater y Perfect (niveles mínimos) y Alchemy sobre Magic', () => {
  it('aplica niveles mínimos exactos: Transmutation/Augmentation 44/70 y Regal/Exalted/Chaos 35/50', () => {
    const ini = estadoInicial(80);

    // Greater Transmutation (>= 44): el primer mod >= 44 en POOL_COMPLETO es LifeMid (44)
    const gt = ok(aplicar(ini, POOL_COMPLETO, 'Greater Orb of Transmutation', undefined, () => 0));
    expect(gt.mods[0].id).toBe('LifeMid');
    expect(gt.mods[0].nivel).toBe(44);

    // Perfect Augmentation (>= 70): solo sufijos >= 70 -> FireHigh (74) o CastHigh (70)
    const pa = ok(aplicar(gt, POOL_COMPLETO, 'Perfect Orb of Augmentation', undefined, () => 0));
    expect(pa.mods[1].id).toBe('FireHigh');
    expect(pa.mods[1].nivel).toBeGreaterThanOrEqual(70);

    // Perfect Transmutation (>= 70) sobre ilvl 65 falla sin mutar
    const errNivel = aplicar(estadoInicial(65), POOL_COMPLETO, 'Perfect Orb of Transmutation', undefined, () => 0);
    expect(esErrorEmulador(errNivel)).toBe(true);
    expect(puedeAplicar(estadoInicial(65), POOL_COMPLETO, 'Perfect Orb of Transmutation')).toBe(false);

    // Greater Regal (>= 35): sobre gt (tiene LifeMid), con azar=0 elige ManaHigh (55) o EsMid (36) -> ManaHigh está antes que EsMid
    const gr = ok(aplicar(gt, POOL_COMPLETO, 'Greater Regal Orb', undefined, () => 0));
    expect(gr.rareza).toBe('Rare');
    expect(gr.mods[1].nivel).toBeGreaterThanOrEqual(35);

    // Perfect Exalted (>= 50): solo mods con nivel >= 50
    const pe = ok(aplicar(gr, POOL_COMPLETO, 'Perfect Exalted Orb', undefined, () => 0));
    expect(pe.mods[2].nivel).toBeGreaterThanOrEqual(50);

    // Greater Chaos (>= 35) y Perfect Chaos (>= 50): el mod añadido respeta el mínimo
    const gc = ok(aplicar(pe, POOL_COMPLETO, 'Greater Chaos Orb', undefined, () => 0));
    expect(gc.mods[gc.mods.length - 1].nivel).toBeGreaterThanOrEqual(35);

    const pc = ok(aplicar(gc, POOL_COMPLETO, 'Perfect Chaos Orb', undefined, () => 0));
    expect(pc.mods[pc.mods.length - 1].nivel).toBeGreaterThanOrEqual(50);

    // En ilvl 49, Perfect Regal/Exalted/Chaos no se pueden aplicar
    const magico49 = ok(aplicar(estadoInicial(49), POOL_COMPLETO, 'Orb of Transmutation', undefined, () => 0));
    expect(puedeAplicar(magico49, POOL_COMPLETO, 'Greater Regal Orb')).toBe(true);
    expect(puedeAplicar(magico49, POOL_COMPLETO, 'Perfect Regal Orb')).toBe(false);
    expect(esErrorEmulador(aplicar(magico49, POOL_COMPLETO, 'Perfect Regal Orb', undefined, () => 0))).toBe(true);
  });

  it('Orb of Alchemy funciona sobre Normal y sobre Magic reemplazando mods con 4 nuevos', () => {
    const magico = ok(aplicar(estadoInicial(80), POOL_COMPLETO, 'Orb of Transmutation', undefined, () => 0));
    expect(magico.rareza).toBe('Magic');
    expect(magico.mods).toHaveLength(1);

    const raro = ok(aplicar(magico, POOL_COMPLETO, 'Orb of Alchemy', undefined, () => 0.99));
    expect(raro.rareza).toBe('Rare');
    expect(raro.mods).toHaveLength(4);
    expect(new Set(raro.mods.map((m) => m.grupo)).size).toBe(4);
    // El mod anterior (LifeLow, índice 0) no se hereda al tirar con azar=0.99
    expect(raro.mods.some((m) => m.id === 'LifeLow')).toBe(false);
    expect(raro.gasto['Orb of Alchemy']).toBe(1);

    // Sobre Rare da error
    expect(esErrorEmulador(aplicar(raro, POOL_COMPLETO, 'Orb of Alchemy', undefined, () => 0))).toBe(true);
  });
});

describe('emulador: omens de Exaltation, Erasure, Annulment, Coronation y Whittling', () => {
  const poolOmen: ModPob[] = [
    mod('P1', 'Prefix', 'GP1', 20, 10),
    mod('P2', 'Prefix', 'GP2', 40, 10),
    mod('P3', 'Prefix', 'GP3', 60, 10),
    mod('P4', 'Prefix', 'GP4', 80, 10),
    mod('S1', 'Suffix', 'GS1', 15, 10),
    mod('S2', 'Suffix', 'GS2', 30, 10),
    mod('S3', 'Suffix', 'GS3', 50, 10),
    mod('S4', 'Suffix', 'GS4', 70, 10),
  ];

  it('Coronation fuerza prefijo o sufijo al usar Regal Orb', () => {
    const mag = ok(aplicar(estadoInicial(80), poolOmen, 'Orb of Transmutation', undefined, () => 0));
    expect(mag.mods[0].id).toBe('P1');

    const conSuf = ok(aplicar(mag, poolOmen, 'Regal Orb', 'Omen of Dextral Coronation', () => 0));
    expect(conSuf.rareza).toBe('Rare');
    expect(conSuf.mods[1].tipo).toBe('Suffix');
    expect(conSuf.gasto).toEqual({
      'Orb of Transmutation': 1,
      'Regal Orb': 1,
      'Omen of Dextral Coronation': 1,
    });

    const conPref = ok(aplicar(mag, poolOmen, 'Regal Orb', 'Omen of Sinistral Coronation', () => 0.99));
    expect(conPref.mods[1].tipo).toBe('Prefix');
  });

  it('Sinistral/Dextral/Greater Exaltation funcionan y Greater exige 2 huecos libres', () => {
    const mag = ok(aplicar(estadoInicial(80), poolOmen, 'Orb of Transmutation', undefined, () => 0));
    let raro = ok(aplicar(mag, poolOmen, 'Regal Orb', 'Omen of Sinistral Coronation', () => 0));
    // Ahora 2 prefijos (P1, P2) y 0 sufijos

    // Dextral Exaltation añade sufijo aunque azar=0
    raro = ok(aplicar(raro, poolOmen, 'Exalted Orb', 'Omen of Dextral Exaltation', () => 0));
    expect(raro.mods.map((m) => m.id)).toEqual(['P1', 'P2', 'S1']);

    // Sinistral Exaltation añade 3er prefijo aunque azar=0.99
    raro = ok(aplicar(raro, poolOmen, 'Exalted Orb', 'Omen of Sinistral Exaltation', () => 0.99));
    expect(raro.mods.map((m) => m.id)).toEqual(['P1', 'P2', 'S1', 'P4']);

    // Con 3 prefijos llenos, Sinistral Exaltation falla
    expect(puedeAplicar(raro, poolOmen, 'Exalted Orb', 'Omen of Sinistral Exaltation')).toBe(false);
    expect(esErrorEmulador(aplicar(raro, poolOmen, 'Exalted Orb', 'Omen of Sinistral Exaltation', () => 0))).toBe(true);

    // Con 4 mods (2 huecos libres: ambos sufijos), Greater Exaltation añade 2 sufijos distintos
    const con2 = ok(aplicar(raro, poolOmen, 'Exalted Orb', 'Omen of Greater Exaltation', secuencia([0, 0])));
    expect(con2.mods.map((m) => m.id)).toEqual(['P1', 'P2', 'S1', 'P4', 'S2', 'S3']);
    expect(con2.gasto['Omen of Greater Exaltation']).toBe(1);

    // Con 5 mods (solo 1 hueco libre), Greater Exaltation falla sin mutar
    const cinco = ok(aplicar(raro, poolOmen, 'Exalted Orb', undefined, () => 0));
    expect(cinco.mods).toHaveLength(5);
    expect(puedeAplicar(cinco, poolOmen, 'Exalted Orb', 'Omen of Greater Exaltation')).toBe(false);
    expect(esErrorEmulador(aplicar(cinco, poolOmen, 'Exalted Orb', 'Omen of Greater Exaltation', () => 0))).toBe(true);
  });

  it('Sinistral/Dextral Erasure y Whittling controlan qué mod quita Chaos Orb', () => {
    const mag = ok(aplicar(estadoInicial(80), poolOmen, 'Orb of Transmutation', undefined, () => 0)); // P1 (lvl 20)
    let raro = ok(aplicar(mag, poolOmen, 'Regal Orb', 'Omen of Dextral Coronation', () => 0)); // S1 (lvl 15)
    raro = ok(aplicar(raro, poolOmen, 'Exalted Orb', 'Omen of Sinistral Exaltation', () => 0.99)); // P4 (lvl 80)
    // Mods: P1(20), S1(15), P4(80)

    // Whittling SIEMPRE quita el mod de menor nivel: S1 (nivel 15)
    const trasWhittling = ok(aplicar(raro, poolOmen, 'Chaos Orb', 'Omen of Whittling', () => 0));
    expect(trasWhittling.mods.some((m) => m.id === 'S1')).toBe(false);
    expect(trasWhittling.mods.some((m) => m.id === 'P1')).toBe(true);
    expect(trasWhittling.mods.some((m) => m.id === 'P4')).toBe(true);
    expect(trasWhittling.mods).toHaveLength(3);
    expect(trasWhittling.gasto['Omen of Whittling']).toBe(1);

    // Sinistral Erasure solo quita prefijo (con azar=0 quita P1)
    const trasSinistral = ok(aplicar(raro, poolOmen, 'Chaos Orb', 'Omen of Sinistral Erasure', secuencia([0, 0.99])));
    expect(trasSinistral.mods.some((m) => m.id === 'P1')).toBe(false);
    expect(trasSinistral.mods.some((m) => m.id === 'S1')).toBe(true);

    // Dextral Erasure solo quita sufijo (el único sufijo es S1)
    const trasDextral = ok(aplicar(raro, poolOmen, 'Chaos Orb', 'Omen of Dextral Erasure', () => 0));
    expect(trasDextral.mods.some((m) => m.id === 'S1')).toBe(false);
    expect(trasDextral.mods.some((m) => m.id === 'P1')).toBe(true);
    expect(trasDextral.mods.some((m) => m.id === 'P4')).toBe(true);

    // Si no quedan sufijos, Dextral Erasure devuelve error
    const soloPrefs = ok(aplicar(raro, poolOmen, 'Orb of Annulment', 'Omen of Dextral Annulment', () => 0));
    expect(soloPrefs.mods.map((m) => m.id)).toEqual(['P1', 'P4']);
    expect(puedeAplicar(soloPrefs, poolOmen, 'Chaos Orb', 'Omen of Dextral Erasure')).toBe(false);
    expect(esErrorEmulador(aplicar(soloPrefs, poolOmen, 'Chaos Orb', 'Omen of Dextral Erasure', () => 0))).toBe(true);
  });

  it('Annulment y sus omens (Sinistral, Dextral, Greater) funcionan en Magic y Rare', () => {
    const mag1 = ok(aplicar(estadoInicial(80), poolOmen, 'Orb of Transmutation', undefined, () => 0)); // P1
    const mag2 = ok(aplicar(mag1, poolOmen, 'Orb of Augmentation', undefined, () => 0)); // P1, S1

    // Sinistral Annulment en Magic quita P1 y deja S1, manteniendo rareza Magic
    const sinP = ok(aplicar(mag2, poolOmen, 'Orb of Annulment', 'Omen of Sinistral Annulment', () => 0));
    expect(sinP.rareza).toBe('Magic');
    expect(sinP.mods.map((m) => m.id)).toEqual(['S1']);

    // Con 1 mod, Greater Annulment falla
    expect(puedeAplicar(sinP, poolOmen, 'Orb of Annulment', 'Omen of Greater Annulment')).toBe(false);
    expect(esErrorEmulador(aplicar(sinP, poolOmen, 'Orb of Annulment', 'Omen of Greater Annulment', () => 0))).toBe(true);

    // Greater Annulment en Magic con 2 mods quita ambos y deja 0 mods
    const vacio = ok(aplicar(mag2, poolOmen, 'Orb of Annulment', 'Omen of Greater Annulment', secuencia([0, 0])));
    expect(vacio.rareza).toBe('Magic');
    expect(vacio.mods).toEqual([]);
    expect(vacio.gasto['Omen of Greater Annulment']).toBe(1);

    // Sin mods, Annulment normal da error
    expect(esErrorEmulador(aplicar(vacio, poolOmen, 'Orb of Annulment', undefined, () => 0))).toBe(true);
  });
});

describe('emulador: errores, inmutabilidad, deshacer y utilidades', () => {
  it('rechaza monedas desconocidas, omens incompatibles y rarezas inválidas sin mutar ni gastar', () => {
    const ini = estadoInicial(80);
    const mag = ok(aplicar(ini, POOL_COMPLETO, 'Orb of Transmutation', undefined, () => 0));

    // Normal no admite Exalted, Chaos, Regal, Augmentation ni Annulment
    for (const m of ['Orb of Augmentation', 'Regal Orb', 'Exalted Orb', 'Chaos Orb', 'Orb of Annulment']) {
      expect(esErrorEmulador(aplicar(ini, POOL_COMPLETO, m, undefined, () => 0))).toBe(true);
    }
    expect(ini.gasto).toEqual({});
    expect(ini.historial).toEqual([]);

    // Omen incompatible
    const errIncomp = aplicar(mag, POOL_COMPLETO, 'Regal Orb', 'Omen of Sinistral Exaltation', () => 0);
    expect(esErrorEmulador(errIncomp)).toBe(true);
    expect(mag.gasto).toEqual({ 'Orb of Transmutation': 1 });

    // Moneda u omen desconocido
    expect(esErrorEmulador(aplicar(ini, POOL_COMPLETO, 'Mirror of Kalandra', undefined, () => 0))).toBe(true);
    expect(esErrorEmulador(aplicar(mag, POOL_COMPLETO, 'Regal Orb', 'Omen of Falsa', () => 0))).toBe(true);
  });

  it('deshacer restaura rareza, mods, gasto e historial paso a paso sin mutar el estado anterior', () => {
    const e0 = estadoInicial(80);
    const e1 = ok(aplicar(e0, POOL_COMPLETO, 'Orb of Transmutation', undefined, () => 0));
    const e2 = ok(aplicar(e1, POOL_COMPLETO, 'Orb of Augmentation', undefined, () => 0));
    const e3 = ok(aplicar(e2, POOL_COMPLETO, 'Regal Orb', 'Omen of Sinistral Coronation', () => 0));

    expect(e3.historial).toHaveLength(3);
    expect(e3.gasto).toEqual({
      'Orb of Transmutation': 1,
      'Orb of Augmentation': 1,
      'Regal Orb': 1,
      'Omen of Sinistral Coronation': 1,
    });

    const d2 = deshacer(e3);
    expect(d2.rareza).toBe('Magic');
    expect(d2.mods).toEqual(e2.mods);
    expect(d2.gasto).toEqual(e2.gasto);
    expect(d2.historial).toHaveLength(2);
    // e3 no mutó
    expect(e3.rareza).toBe('Rare');
    expect(e3.mods).toHaveLength(3);

    const d1 = deshacer(d2);
    expect(d1.mods).toEqual(e1.mods);
    expect(d1.gasto).toEqual(e1.gasto);

    const d0 = deshacer(d1);
    expect(d0).toEqual(e0);
  });

  it('calcula tiers relativos al nivel de item y expone omens compatibles por moneda', () => {
    const modMid = POOL_COMPLETO.find((m) => m.id === 'LifeMid')!;
    const modHigh = POOL_COMPLETO.find((m) => m.id === 'LifeHigh')!;

    // A ilvl 80 existen LifeHigh (75), LifeMid (44), LifeLow (10) -> LifeHigh es T1, LifeMid es T2
    expect(tierDeMod(POOL_COMPLETO, { ...modHigh, tipo: 'Prefix' }, 80)).toEqual({ tier: 1, total: 3 });
    expect(tierDeMod(POOL_COMPLETO, { ...modMid, tipo: 'Prefix' }, 80)).toEqual({ tier: 2, total: 3 });
    // A ilvl 60 LifeHigh (75) no existe -> LifeMid es T1 de 2
    expect(tierDeMod(POOL_COMPLETO, { ...modMid, tipo: 'Prefix' }, 60)).toEqual({ tier: 1, total: 2 });

    expect(omensParaMoneda('Greater Exalted Orb').map((o) => o.nombre)).toEqual([
      'Omen of Sinistral Exaltation',
      'Omen of Dextral Exaltation',
      'Omen of Greater Exaltation',
      'Omen of Homogenising Exaltation',
    ]);
    expect(omensParaMoneda('Orb of Transmutation')).toEqual([]);
    expect(esOmenCompatible('Perfect Chaos Orb', 'Omen of Whittling')).toBe(true);
    expect(esOmenCompatible('Perfect Chaos Orb', 'Omen of Sinistral Exaltation')).toBe(false);
    expect(esOmenCompatible('Orb of Alchemy', '')).toBe(true);
  });
});
