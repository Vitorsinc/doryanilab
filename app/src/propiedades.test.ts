import { describe, expect, it } from 'vitest';
import { formatearPropiedades, leerPropiedades } from './propiedades';
import { ANILLO_RARO, ESPANOL, EXALTED, GEMA_HABILIDAD, GEMA_SIN_TALLAR, UNICO } from './test/ejemplos';

const ESPADA_Q20 = `Item Class: Two Hand Swords
Rarity: Rare
Doom Edge
Broad Greatsword
--------
Quality: +20% (augmented)
Physical Damage: 90-150 (augmented)
Elemental Damage: 10-20 (augmented), 5-30 (augmented)
Chaos Damage: 5-10
Critical Hit Chance: 8.32% (augmented)
Attacks per Second: 1.15 (augmented)
--------
Requires: Level 56, 100 Str
--------
Sockets: S S
--------
Item Level: 60
--------
95% increased Physical Damage
Adds 10 to 20 Fire Damage
Adds 5 to 30 Cold Damage`;

const ESPADA_Q0_INC36 = `Item Class: Two Hand Swords
Rarity: Rare
Woe Cleaver
Broad Greatsword
--------
Physical Damage: 68-136 (augmented)
Elemental Damage: 10-20 (augmented)
Critical Hit Chance: 6.50%
Attacks per Second: 1.50
--------
Item Level: 62
--------
36% increased Physical Damage
25% increased Physical Damage with Bows
Adds 10 to 20 Fire Damage`;

const ESPADA_Q10_AVANZADA = `Item Class: Two Hand Swords
Rarity: Rare
Bane Edge
Broad Greatsword
--------
Quality: +10% (augmented)
Physical Damage: 73-146 (augmented)
Attacks per Second: 1.00
--------
Item Level: 64
--------
{ Prefix Modifier "Heavy" (Tier: 7) — Damage, Physical }
20(15-24)% increased Physical Damage
{ Prefix Modifier "Squire's" (Tier: 7) — Damage, Physical, Attack }
16(15-19)% increased Physical Damage
+35(25-40) to Accuracy Rating`;

const ARMA_ELEMENTAL_SEPARADA = `Item Class: Bows
Rarity: Rare
Storm Song
Composite Bow
--------
Fire Damage: 10-20 (augmented)
Cold Damage: 5-30 (augmented)
Lightning Damage: 1-19
Attacks per Second: 1.50
--------
Item Level: 70`;

const ARMADURA_DEFENSAS = `Item Class: Body Armours
Rarity: Rare
Viper Shell
Full Plate
--------
Quality: +15% (augmented)
Armour: 500 (augmented)
Evasion Rating: 300
Energy Shield: 120 (augmented)
Block chance: 25%
Spirit: 100
--------
Requirements:
Level: 65
Str: 80
--------
Sockets: S S
--------
Item Level: 78`;

const BALLESTA = `Item Class: Crossbows
Rarity: Rare
Iron Fang
Dyad Crossbow
--------
Quality: +20% (augmented)
Physical Damage: 80-120 (augmented)
Critical Hit Chance: 5.00%
Attacks per Second: 1.60
Reload Time: 0.8
--------
Requires: Level 52, 60 Str, 60 Dex
--------
Item Level: 68`;

describe('leerPropiedades', () => {
  it('extrae propiedades y calcula DPS de un arma rara con físico, elemental (2 rangos), caos y calidad 20', () => {
    const p = leerPropiedades(ESPADA_Q20);
    expect(p).toEqual({
      rareza: 'Rare',
      calidad: 20,
      nivelRequerido: 56,
      huecosRuna: 2,
      nivelItem: 60,
      arma: {
        fisico: [90, 150],
        elemental: [
          [10, 20],
          [5, 30],
        ],
        caos: [5, 10],
        critico: 8.32,
        ataquesPorSegundo: 1.15,
        dpsFisico: 138,
        dpsElemental: 37.38,
        dpsCaos: 8.63,
        dps: 184,
      },
    });
    expect(p.arma?.dpsFisicoQ20).toBeUndefined();
    expect(p.arma?.dpsQ20).toBeUndefined();
  });

  it('proyecta DPS a calidad 20 cuando calidad < 20 multiplicando el total, aunque haya mods locales de físico', () => {
    const p = leerPropiedades(ESPADA_Q0_INC36);
    expect(p.calidad).toBeUndefined();
    expect(p.arma).toEqual({
      fisico: [68, 136],
      elemental: [[10, 20]],
      critico: 6.5,
      ataquesPorSegundo: 1.5,
      dpsFisico: 153,
      dpsElemental: 22.5,
      dpsCaos: 0,
      dps: 175.5,
      dpsFisicoQ20: 183,
      dpsQ20: 205.5,
    });
  });

  it('proyecta Q20 con calidad parcial y varios mods locales en copia avanzada', () => {
    const p = leerPropiedades(ESPADA_Q10_AVANZADA);
    expect(p.calidad).toBe(10);
    expect(p.arma?.dpsFisico).toBe(109.5);
    expect(p.arma?.dpsFisicoQ20).toBe(119);
    expect(p.arma?.dpsQ20).toBe(119);
  });

  it('soporta líneas separadas de Fire/Cold/Lightning Damage y no proyecta Q20 sin daño físico', () => {
    const p = leerPropiedades(ARMA_ELEMENTAL_SEPARADA);
    expect(p.arma).toEqual({
      elemental: [
        [10, 20],
        [5, 30],
        [1, 19],
      ],
      ataquesPorSegundo: 1.5,
      dpsFisico: 0,
      dpsElemental: 63.75,
      dpsCaos: 0,
      dps: 63.75,
    });
    expect(p.arma?.dpsFisicoQ20).toBeUndefined();
    expect(p.arma?.dpsQ20).toBeUndefined();
  });

  it('extrae defensas, bloqueo, espíritu, sección Requirements y no marca arma en armaduras', () => {
    const p = leerPropiedades(ARMADURA_DEFENSAS);
    expect(p).toEqual({
      rareza: 'Rare',
      calidad: 15,
      armadura: 500,
      evasion: 300,
      escudoEnergia: 120,
      armaduraQ20: 521,
      evasionQ20: 312,
      escudoEnergiaQ20: 124,
      bloqueo: 25,
      espiritu: 100,
      nivelRequerido: 65,
      huecosRuna: 2,
      nivelItem: 78,
    });
    expect(p.arma).toBeUndefined();
  });

  it('extrae Reload Time y DPS en ballestas', () => {
    const p = leerPropiedades(BALLESTA);
    expect(p.arma).toEqual({
      fisico: [80, 120],
      elemental: [],
      critico: 5,
      ataquesPorSegundo: 1.6,
      recarga: 0.8,
      dpsFisico: 160,
      dpsElemental: 0,
      dpsCaos: 0,
      dps: 160,
    });
  });

  it('cuenta huecos de runa con "Sockets: S S" y lee ejemplos compartidos', () => {
    const conDosRunas = `Item Class: Helmets\nRarity: Normal\nIron Helmet\n--------\nSockets: S S`;
    expect(leerPropiedades(conDosRunas).huecosRuna).toBe(2);
    expect(leerPropiedades(UNICO)).toEqual({
      rareza: 'Unique',
      nivelItem: 80,
      huecosRuna: 6,
    });
    expect(leerPropiedades(ANILLO_RARO)).toEqual({
      rareza: 'Rare',
      nivelRequerido: 40,
      nivelItem: 75,
    });
  });

  it('acepta finales de línea de Windows y BOM', () => {
    const conCrlf = `\uFEFF${ESPADA_Q20.replace(/\n/g, '\r\n')}`;
    expect(leerPropiedades(conCrlf).arma?.dps).toBe(184);
  });

  it('devuelve {} para texto ajeno a PoE, vacío o en otro idioma', () => {
    expect(leerPropiedades('hola mundo')).toEqual({});
    expect(leerPropiedades('')).toEqual({});
    expect(leerPropiedades(ESPANOL)).toEqual({});
  });
});

describe('formatearPropiedades (modo overlay y casos complementarios)', () => {
  it('omite Item Rarity con incluirRareza: false y devuelve [] para divisas', () => {
    expect(formatearPropiedades(leerPropiedades(EXALTED), EXALTED, { incluirRareza: false })).toEqual([]);
  });

  it('no inserta separador inicial cuando incluirRareza: false deja vacío el grupo de cabecera', () => {
    const lineas = formatearPropiedades(
      {
        rareza: 'Rare',
        calidad: 20,
        arma: { elemental: [], dps: 160, dpsFisico: 160, dpsElemental: 0, dpsCaos: 0 },
      },
      undefined,
      { incluirRareza: false },
    );
    expect(lineas).toEqual([
      { etiqueta: 'Quality', valor: '+20%', tipo: 'mod' },
      { etiqueta: 'DPS', valor: '160.00', tipo: 'mod' },
      { etiqueta: 'Physical DPS', valor: '160.00', tipo: 'mod' },
    ]);
  });

  it('formatea Reload Time normal y aumentado en ballestas omitiendo Item Rarity', () => {
    expect(formatearPropiedades(leerPropiedades(BALLESTA), BALLESTA, { incluirRareza: false })).toEqual([
      { etiqueta: 'Item Level', valor: '68', tipo: 'normal' },
      { etiqueta: 'Requires Level', valor: '52', tipo: 'normal' },
      { etiqueta: '', valor: '', tipo: 'separador' },
      { etiqueta: 'Quality', valor: '+20%', tipo: 'mod' },
      { etiqueta: 'DPS', valor: '160.00', tipo: 'mod' },
      { etiqueta: 'Physical DPS', valor: '160.00', tipo: 'mod' },
      { etiqueta: 'Critical Hit Chance', valor: '5.00%', tipo: 'normal' },
      { etiqueta: 'Attacks per Second', valor: '1.60', tipo: 'normal' },
      { etiqueta: 'Reload Time', valor: '0.80s', tipo: 'normal' },
    ]);

    const ballestaAumentada = BALLESTA.replace('Reload Time: 0.8', 'Reload Time: 0.8 (augmented)');
    const lineaRecarga = formatearPropiedades(leerPropiedades(ballestaAumentada), ballestaAumentada, {
      incluirRareza: false,
    }).find((l) => l.etiqueta === 'Reload Time');
    expect(lineaRecarga).toEqual({ etiqueta: 'Reload Time', valor: '0.80s', tipo: 'mod' });
  });

  it('lee y formatea propiedades de una gema tallada sin confundirla con un arma ni con sockets de runa', () => {
    const p = leerPropiedades(GEMA_HABILIDAD);
    expect(p).toMatchObject({ rareza: 'Gem', nivelGema: 20, huecosGema: 3, calidad: 20, nivelRequerido: 90 });
    expect(p.huecosRuna).toBeUndefined();
    expect(p.arma).toBeUndefined();
    expect(formatearPropiedades(p, GEMA_HABILIDAD, { incluirRareza: false, incluirNiveles: false })).toEqual([
      { etiqueta: 'Gem Level', valor: '20', tipo: 'normal' },
      { etiqueta: 'Gem Sockets', valor: '3', tipo: 'normal' },
      { etiqueta: 'Quality', valor: '+20%', tipo: 'mod' },
    ]);
    const gemaBallesta = GEMA_HABILIDAD.replace('Cost: 81 Ward', 'Cost: 10 Mana\nReload Time: 1.2');
    expect(leerPropiedades(gemaBallesta).arma).toBeUndefined();
    expect(leerPropiedades(GEMA_SIN_TALLAR).nivelGema).toBeUndefined();
  });
});
