import { describe, expect, it } from 'vitest';
import { parsearItem } from './item';
import {
  cambiosPob,
  dpsDe,
  esEquipableParaPob,
  etiquetaVeredicto,
  formatearDelta,
  formatearValorLinea,
  mejorHueco,
  resumirMejora,
  conHuecoElegido,
  etiquetaHueco,
  huecoMasFavorable,
  referenciaEquipado,
  nombreHuecoComparado,
  selectorHuecoHtml,
  traducirHueco,
  avisoCapHtml,
  type RespuestaDeltaPob,
} from './mejora';
import { ANILLO_RARO, ARMADURA_RARA, ESPANOL, EXALTED, UNICO } from './test/ejemplos';

describe('cambiosPob', () => {
  const estado = (a: number, b: number, version = '0.26.0') => ({
    instalado: true, version, builds: [{ nombre: 'A', ruta: 'a.xml', modificada: a }, { nombre: 'B', ruta: 'b.xml', modificada: b }],
  });
  it('distingue la build activa, las demás y la versión de PoB2', () => {
    expect(cambiosPob(estado(1, 1), estado(1, 1), 'a.xml')).toEqual({ lista: false, build: false, programa: false });
    expect(cambiosPob(estado(1, 1), estado(2, 1), 'a.xml')).toEqual({ lista: true, build: true, programa: false });
    expect(cambiosPob(estado(1, 1), estado(1, 2), 'a.xml')).toEqual({ lista: true, build: false, programa: false });
    expect(cambiosPob(estado(1, 1), estado(1, 1, '0.27.0'), 'a.xml')).toEqual({ lista: true, build: true, programa: true });
    expect(cambiosPob(estado(1, 1), { ...estado(1, 1), builds: [] }, 'a.xml').build).toBe(true);
    expect(cambiosPob(estado(1, 1), estado(2, 2), '').build).toBe(false);
  });
});

describe('dpsDe', () => {
  it('prioriza FullDPS > 0, luego CombinedDPS > 0, luego TotalDPS', () => {
    expect(dpsDe({ FullDPS: 5000, CombinedDPS: 3000, TotalDPS: 2000 })).toBe(5000);
    expect(dpsDe({ FullDPS: 0, CombinedDPS: 1299.81, TotalDPS: 900 })).toBe(1299.81);
    expect(dpsDe({ FullDPS: 0, CombinedDPS: 0, TotalDPS: 850.5 })).toBe(850.5);
    expect(dpsDe({})).toBe(0);
  });
});

describe('formatearDelta', () => {
  it('usa signo + y menos tipográfico − con coma decimal', () => {
    expect(formatearDelta(12.34, 1)).toBe('+12,3');
    expect(formatearDelta(-47.94, 1)).toBe('−47,9');
    expect(formatearDelta(52, 0)).toBe('+52');
    expect(formatearDelta(-18)).toBe('−18');
    expect(formatearDelta(0, 1)).toBe('0,0');
    expect(formatearDelta(-0.01, 1)).toBe('0,0');
  });
});

describe('traducirHueco', () => {
  it('traduce los huecos conocidos de PoB2 y conserva los desconocidos', () => {
    expect(traducirHueco('Ring 1')).toBe('Anillo 1');
    expect(traducirHueco('Ring 2')).toBe('Anillo 2');
    expect(traducirHueco('Weapon 1')).toBe('Arma 1');
    expect(traducirHueco('Weapon 2')).toBe('Arma 2');
    expect(traducirHueco('Helmet')).toBe('Casco');
    expect(traducirHueco('Body Armour')).toBe('Armadura');
    expect(traducirHueco('Gloves')).toBe('Guantes');
    expect(traducirHueco('Boots')).toBe('Botas');
    expect(traducirHueco('Amulet')).toBe('Amuleto');
    expect(traducirHueco('Belt')).toBe('Cinturón');
    expect(traducirHueco('Main Hand')).toBe('Mano derecha');
    expect(traducirHueco('Off Hand')).toBe('Mano izquierda');
    expect(traducirHueco('Jewel 26725')).toBe('Joya');
    expect(traducirHueco('Jewel 26725', 2)).toBe('Joya 2');
    expect(traducirHueco('Custom Slot')).toBe('Custom Slot');
  });
});

describe('resumirMejora', () => {
  it('resume el ejemplo real de anillo con 2 huecos, traduce nombres y ordena stats', () => {
    const resp: RespuestaDeltaPob = {
      item: 'Sol Band, Prismatic Ring',
      build: { nombre: 'Cyclone', nivel: 75, clase: 'Duelist', ascendencia: 'Slayer' },
      base: {
        FullDPS: 0,
        CombinedDPS: 1299.81,
        TotalEHP: 4200,
        Life: 1544,
        EnergyShield: 100,
        Mana: 400,
        Spirit: 100,
        Armour: 2000,
        Evasion: 1500,
        FireResist: 45,
        ColdResist: 75,
        LightningResist: 75,
        ChaosResist: 0,
        EffectiveMovementSpeedMod: 1.181,
        Str: 120,
        Dex: 90,
        Int: 60,
      },
      huecos: [
        {
          hueco: 'Ring 1',
          actual: 'Horror Nail, Prismatic Ring',
          despues: {
            FullDPS: 0,
            CombinedDPS: 1251.87, // -3.69%
            TotalEHP: 4520, // +7.62%
            Life: 1596, // +52
            EnergyShield: 100,
            Mana: 400,
            Spirit: 100,
            Armour: 2000,
            Evasion: 1500,
            FireResist: 75, // +30
            ColdResist: 75,
            LightningResist: 75,
            ChaosResist: 0,
            EffectiveMovementSpeedMod: 1.181,
            Str: 120,
            Dex: 90,
            Int: 60,
          },
        },
        {
          hueco: 'Ring 2',
          actual: 'Brood Hold, Prismatic Ring',
          despues: {
            FullDPS: 0,
            CombinedDPS: 1380.0, // +6.17%
            TotalEHP: 4410, // +5.0%
            Life: 1610, // +66
            EnergyShield: 120, // +20
            Mana: 425, // +25
            Spirit: 130, // +30
            Armour: 2150, // +150
            Evasion: 1600, // +100
            FireResist: 75, // +30
            ColdResist: 65, // -10
            LightningResist: 70, // -5
            ChaosResist: 20, // +20
            EffectiveMovementSpeedMod: 1.281, // +10 pp
            Str: 140, // +20
            Dex: 105, // +15
            Int: 70, // +10
          },
        },
      ],
    };

    const res = resumirMejora(resp);
    expect(res).toHaveLength(2);

    // Anillo 1: DPS baja >2% pero EHP sube -> mixto
    expect(res[0].hueco).toBe('Anillo 1');
    expect(res[0].actual).toBe('Horror Nail, Prismatic Ring');
    expect(res[0].veredicto).toBe('mixto');
    expect(res[0].lineas.map((l) => l.etiqueta)).toEqual(['DPS', 'EHP', 'Vida', 'Res. fuego']);
    expect(res[0].lineas[0].sentido).toBe('peor');
    expect(formatearValorLinea(res[0].lineas[0])).toBe('−47,9 (−3,7 %)');
    expect(res[0].lineas[2].delta).toBe(52);
    expect(formatearValorLinea(res[0].lineas[3])).toBe('+30 %');

    // Anillo 2: DPS y EHP suben -> mejora, orden estricto de las 16 stats
    expect(res[1].hueco).toBe('Anillo 2');
    expect(res[1].veredicto).toBe('mejora');
    expect(res[1].lineas.map((l) => l.etiqueta)).toEqual([
      'DPS',
      'EHP',
      'Vida',
      'Escudo de energía',
      'Maná',
      'Espíritu',
      'Armadura',
      'Evasión',
      'Res. fuego',
      'Res. frío',
      'Res. rayo',
      'Res. caos',
      'Vel. movimiento',
      'Fuerza',
      'Destreza',
      'Inteligencia',
    ]);
    const velMov = res[1].lineas.find((l) => l.etiqueta === 'Vel. movimiento')!;
    expect(velMov.antes).toBeCloseTo(18.1, 3);
    expect(velMov.despues).toBeCloseTo(28.1, 3);
    expect(velMov.delta).toBeCloseTo(10, 3);
    expect(formatearValorLinea(velMov)).toBe('+10 %');

    // mejorHueco elige Anillo 2 (mejora > mixto)
    expect(mejorHueco(res)?.hueco).toBe('Anillo 2');
  });

  it('filtra cambios insignificantes (<= 0.05 absoluto y <= 0.5 % en DPS/EHP) y devuelve veredicto igual', () => {
    const resp: RespuestaDeltaPob = {
      item: 'Test Ring',
      build: {},
      base: { CombinedDPS: 1000, TotalEHP: 5000, Life: 1500, EffectiveMovementSpeedMod: 1.1 },
      huecos: [
        {
          hueco: 'Ring 1',
          despues: { CombinedDPS: 1004, TotalEHP: 5020, Life: 1500.04, EffectiveMovementSpeedMod: 1.1004 },
        },
      ],
    };
    const [h] = resumirMejora(resp);
    expect(h.lineas).toEqual([]);
    expect(h.veredicto).toBe('igual');
    expect(etiquetaVeredicto(h.veredicto)).toBe('Igual');
  });

  it('evalúa correctamente todos los casos del veredicto (mejora, empeora, mixto, igual)', () => {
    const base = { CombinedDPS: 1000, TotalEHP: 5000, Life: 1500 };

    // Mejora: DPS sube, EHP igual
    const [soloDpsSube] = resumirMejora({
      item: 'A',
      build: {},
      base,
      huecos: [{ hueco: 'Gloves', despues: { CombinedDPS: 1050, TotalEHP: 5000, Life: 1500 } }],
    });
    expect(soloDpsSube.veredicto).toBe('mejora');

    // Empeora: ambos bajan (aunque menos de 2 %)
    const [ambosBajan] = resumirMejora({
      item: 'B',
      build: {},
      base,
      huecos: [{ hueco: 'Gloves', despues: { CombinedDPS: 990, TotalEHP: 4950, Life: 1500 } }],
    });
    expect(ambosBajan.veredicto).toBe('empeora');

    // Empeora: uno baja > 2 % y el otro no sube
    const [bajaFuerte] = resumirMejora({
      item: 'C',
      build: {},
      base,
      huecos: [{ hueco: 'Gloves', despues: { CombinedDPS: 970, TotalEHP: 5000, Life: 1550 } }],
    });
    expect(bajaFuerte.veredicto).toBe('empeora');

    // Mixto: uno baja <= 2 % y el otro no sube
    const [bajaLeve] = resumirMejora({
      item: 'D',
      build: {},
      base,
      huecos: [{ hueco: 'Gloves', despues: { CombinedDPS: 985, TotalEHP: 5000, Life: 1500 } }],
    });
    expect(bajaLeve.veredicto).toBe('mixto');

    // Mixto: DPS sube pero EHP baja > 2 %
    const [intercambio] = resumirMejora({
      item: 'E',
      build: {},
      base,
      huecos: [{ hueco: 'Gloves', despues: { CombinedDPS: 1080, TotalEHP: 4700, Life: 1400 } }],
    });
    expect(intercambio.veredicto).toBe('mixto');
  });

  it('muestra puntos porcentuales decimales en Vel. movimiento (p. ej. 1.181 vs 1.0)', () => {
    const [h] = resumirMejora({
      item: 'Botas',
      build: {},
      base: { EffectiveMovementSpeedMod: 1.0 },
      huecos: [{ hueco: 'Boots', despues: { EffectiveMovementSpeedMod: 1.181 } }],
    });
    expect(h.lineas).toHaveLength(1);
    expect(h.lineas[0].etiqueta).toBe('Vel. movimiento');
    expect(formatearValorLinea(h.lineas[0])).toBe('+18,1 %');
  });
});

describe('esEquipableParaPob', () => {
  it('acepta Normal/Magic/Rare/Unique equipables y excluye divisas, gemas, waystones, tablets e idiomas ajenos', () => {
    expect(esEquipableParaPob(parsearItem(ANILLO_RARO))).toBe(true);
    expect(esEquipableParaPob(parsearItem(ARMADURA_RARA))).toBe(true);
    expect(esEquipableParaPob(parsearItem(UNICO))).toBe(true);
    expect(esEquipableParaPob(parsearItem(EXALTED))).toBe(false);
    expect(esEquipableParaPob({ idioma: 'en', rareza: 'Gem', clase: 'Skill Gems' })).toBe(false);
    expect(esEquipableParaPob(parsearItem(ESPANOL))).toBe(false);
    expect(esEquipableParaPob({ idioma: 'en', rareza: 'Rare', clase: 'Waystones' })).toBe(false);
    expect(esEquipableParaPob({ idioma: 'en', rareza: 'Magic', clase: 'Precursor Tablets' })).toBe(false);
    expect(esEquipableParaPob({ idioma: 'en', rareza: 'Normal', clase: 'Maps' })).toBe(false);
    expect(esEquipableParaPob({ idioma: 'en', rareza: 'Normal', clase: 'Two Hand Swords' })).toBe(true);
    expect(esEquipableParaPob(null)).toBe(false);
  });
});

describe('sets de armas', () => {
  it('compara cada hueco con las stats de su set y dice de qué habilidad es el DPS', () => {
    const [set1, set2, anillo] = resumirMejora({
      item: 'Arco',
      build: {},
      base: { CombinedDPS: 1000, Life: 1000 },
      huecos: [
        { hueco: 'Weapon 1', base: { CombinedDPS: 1000, Life: 1000 }, despues: { CombinedDPS: 900, Life: 1000 } },
        { hueco: 'Weapon 1 Swap', base: { CombinedDPS: 200, Life: 1050 }, habilidad: 'Earthquake', despues: { CombinedDPS: 300, Life: 1050 } },
        { hueco: 'Ring 1', despues: { CombinedDPS: 1000, Life: 1100 } },
      ],
    });
    expect(set1).toMatchObject({ hueco: 'Arma 1', veredicto: 'empeora' });
    expect(set2).toMatchObject({ hueco: 'Arma 1 (set 2)', veredicto: 'mejora' });
    expect(set2.lineas).toEqual([expect.objectContaining({ clave: 'DPS', etiqueta: 'DPS de Earthquake', antes: 200, despues: 300, porcentaje: 50 })]);
    expect(anillo.lineas).toEqual([expect.objectContaining({ clave: 'Life', antes: 1000 })]);
  });
});

describe('hueco con el que se compara', () => {
  const item = parsearItem(ANILLO_RARO)!; // Gale Band, Sapphire Ring
  const mods = item.mods.map((m) => m.texto);
  const flojo = { hueco: 'Ring 2', actual: 'Doom Loop, Sapphire Ring', mods: ['+5 to maximum Life'], mismoTipo: true, despues: { FullDPS: 1000 }, base: { FullDPS: 100 } };
  const puesto = { hueco: 'Ring 1', actual: 'Gale Band, Sapphire Ring', mods, mismoTipo: true, despues: { FullDPS: 500 }, base: { FullDPS: 500 } };
  const resp = (...huecos: RespuestaDeltaPob['huecos']): RespuestaDeltaPob => ({ item: 'x', build: {}, base: {}, huecos });

  it('una pieza puesta se compara con su hueco, no con el más flojo', () => {
    const huecos = resumirMejora(resp(flojo, puesto), item);
    const h = mejorHueco(huecos)!;
    expect(h.huecoOriginal).toBe('Ring 1');
    expect(etiquetaHueco(h)).toBe('Equipado');
    expect(referenciaEquipado(huecos)?.actual).toBe('Gale Band, Sapphire Ring');
    expect(huecoMasFavorable(huecos)?.huecoOriginal).toBe('Ring 2');
  });

  it('reconoce un raro aunque haya cambiado desde que se guardó la build', () => {
    const huecos = resumirMejora(resp(flojo, { ...puesto, mods: mods.slice(1), base: { FullDPS: 400 } }), item);
    expect(mejorHueco(huecos)).toMatchObject({ huecoOriginal: 'Ring 1', veredicto: 'mejora' });
  });

  it('otro único igual con peores tiradas no cuenta como puesto', () => {
    const unico = { ...item, rareza: 'Unique' as const };
    const peor = { ...puesto, mods: mods.map((m) => m.replace(/\d+/, '1')) };
    expect(resumirMejora(resp(peor), unico)[0].propio).toBeUndefined();
    expect(resumirMejora(resp(puesto), unico)[0].propio).toBe(true);
  });

  it('si no va puesta, prefiere una pieza de su tipo', () => {
    const huecos = resumirMejora(resp({ ...flojo, mismoTipo: undefined }, { ...puesto, actual: 'Otro, Sapphire Ring' }), item);
    expect(mejorHueco(huecos)?.huecoOriginal).toBe('Ring 1');
  });

  it('el usuario puede elegir otro, y el selector oculta el propio hueco', () => {
    const huecos = conHuecoElegido(resumirMejora(resp(flojo, puesto), item), 'Ring 2');
    expect(mejorHueco(huecos)?.huecoOriginal).toBe('Ring 2');
    // Solo queda 1 hueco distinto del propio: no hay nada entre lo que elegir.
    expect(selectorHuecoHtml(huecos)).toBe('');
    expect(mejorHueco(conHuecoElegido(huecos, null))?.huecoOriginal).toBe('Ring 1');
    // Con 2 huecos distintos además del propio, salen solo esos dos (sin el propio).
    const tres = resumirMejora(resp(
      { ...flojo, hueco: 'Weapon 1', actual: 'Espada A' },
      { ...flojo, hueco: 'Weapon 1 Set 3', actual: 'Espada B' },
      { ...puesto, hueco: 'Weapon 2 Set 3', actual: 'Gale Band, Sapphire Ring' },
    ), item);
    const html = selectorHuecoHtml(tres);
    expect(html).toContain('data-comparar-con="Weapon 1"');
    expect(html).toContain('data-comparar-con="Weapon 1 Set 3"');
    expect(html).not.toContain('data-comparar-con="Weapon 2 Set 3"');
  });

  it('con varios sets de armas, el primero también se nombra', () => {
    const armas = resumirMejora(resp({ ...flojo, hueco: 'Weapon 1' }, { ...flojo, hueco: 'Weapon 1 Swap' }));
    expect(armas.map((h) => nombreHuecoComparado(h, armas)).sort()).toEqual(['Arma 1 (set 1)', 'Arma 1 (set 2)']);
    const anillos = resumirMejora(resp(flojo, puesto), item);
    expect(anillos.map((h) => nombreHuecoComparado(h, anillos))).toEqual(anillos.map((h) => h.hueco));
  });

  it('un arma a dos manos se compara con las dos piezas que sustituye', () => {
    const [h] = resumirMejora(resp({ hueco: 'Weapon 1 Set 3', dosManos: true, actual: 'A, Mace + B, Mace', mods: ['+30 to maximum Life', '+50 to maximum Life'], base: { FullDPS: 200 }, despues: { FullDPS: 100 } }));
    expect(h).toMatchObject({ hueco: 'Armas 1 y 2 (set 3)', actual: 'A, Mace + B, Mace', veredicto: 'empeora' });
    expect(referenciaEquipado([h])?.mods).toHaveLength(2);
  });
});

describe('aviso al perder el cap de resistencias', () => {
  const linea = (base: Record<string, number>, despues: Record<string, number>) =>
    resumirMejora({ item: '', build: {}, base, huecos: [{ hueco: 'Body Armour', despues }] })[0].lineas.find((l) => l.clave === 'LightningResist');

  it('avisa cuando estaba al máximo y deja de estarlo', () => {
    const l = linea({ LightningResist: 75, LightningResistMax: 75 }, { LightningResist: 60, LightningResistMax: 75 });
    expect(l?.capPerdido).toEqual({ valor: 60, maximo: 75 });
    expect(avisoCapHtml(l!)).toContain('>cap 60/75<');
  });

  it('usa el máximo de la build', () => {
    expect(linea({ LightningResist: 78, LightningResistMax: 78 }, { LightningResist: 75, LightningResistMax: 78 })?.capPerdido).toEqual({ valor: 75, maximo: 78 });
    // Baja porque baja el máximo: sigue al máximo.
    expect(linea({ LightningResist: 78, LightningResistMax: 78 }, { LightningResist: 75, LightningResistMax: 75 })?.capPerdido).toBeUndefined();
  });

  it('sin el máximo de PoB2 supone 75', () => {
    expect(linea({ LightningResist: 75 }, { LightningResist: 60 })?.capPerdido).toEqual({ valor: 60, maximo: 75 });
  });

  it('no avisa si ya no estaba al máximo o si sube', () => {
    expect(linea({ LightningResist: 60 }, { LightningResist: 45 })?.capPerdido).toBeUndefined();
    expect(linea({ LightningResist: 60 }, { LightningResist: 75 })?.capPerdido).toBeUndefined();
  });
});
