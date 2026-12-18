import { describe, expect, it } from 'vitest';
import { indexarIconos } from '../iconos';
import { parsearItem } from '../item';
import { Ninja } from '../ninja';
import { leerPropiedades } from '../propiedades';
import type { Peticion } from '../red';
import { ANILLO_RARO, EXALTED, UNICO } from '../test/ejemplos';
import { construirItemVista, extraerAmbientacion, formatearPropiedades, resolverIconoItem } from './datos';

const WAISTGATE = `Item Class: Belts
Rarity: Unique
Waistgate
Heavy Belt
--------
Requires: Level 12
--------
Item Level: 45
--------
+24 to Strength (implicit)
--------
20% increased Flask Life Recovery rate
20% increased Flask Mana Recovery rate
Life and Mana Flasks can be equipped in either slot
--------
Clever artifice is not always complex.`;

const UNICO_MULTILINEA_CORRUPTO = `Item Class: Body Armours
Rarity: Unique
Ghostwrithe
Tattered Robe
--------
Item Level: 60
--------
+100 to maximum Energy Shield
+35% to Chaos Resistance
--------
Not even death can free you from the grip
of those who own your soul.
--------
Corrupted
--------
Note: ~price 10 exalted`;

const UNICO_SIN_AMBIENTACION = `Item Class: Belts
Rarity: Unique
Ingenuity
Utility Belt
--------
Item Level: 82
--------
20% of Flask Recovery applied Instantly (implicit)
--------
68% increased bonuses gained from Equipped Rings`;

const httpSinUso: Peticion = async () => {
  throw new Error('No debería hacer peticiones');
};

describe('resolverIconoItem (orden de prioridad)', () => {
  const mapaStatic = indexarIconos({
    result: [
      {
        entries: [
          { id: 'exalted', text: 'Exalted Orb', image: '/gen/image/exalted-static.png' },
          { id: 'chaos', text: 'Chaos Orb', image: '/gen/image/chaos-static.png' },
        ],
      },
    ],
  });

  const iconosProto: Record<string, string> = {
    'Exalted Orb': 'https://assets.poe.ninja/poe2/items/proto/exalted.webp',
    'Chaos Orb': 'https://assets.poe.ninja/poe2/items/proto/chaos.webp',
    'Sapphire Ring': 'https://web.poecdn.com/gen/image/sapphire-proto.png',
    'Heavy Belt': 'https://web.poecdn.com/gen/image/belt-proto.png',
  };

  it('prioriza Ninja.icono sobre iconos.ts y sobre el mapa estático del prototipo', () => {
    const ninja = new Ninja(httpSinUso, 'Conquerors of Wraeclast');
    ninja.indexarUnicos('UniqueAccessories', {
      lines: [
        {
          name: 'Waistgate',
          baseType: 'Heavy Belt',
          primaryValue: 0.2,
          icon: 'https://web.poecdn.com/gen/image/waistgate-ninja.png',
          flavourText: 'Clever artifice is not always complex.',
        },
      ],
    });
    ninja.indexarExchange('Currency', {
      items: [
        {
          id: 'exalted',
          name: 'Exalted Orb',
          image: 'https://assets.poe.ninja/poe2/items/stackablecurrency/exalted-ninja.webp',
        },
      ],
      lines: [{ id: 'exalted', primaryValue: 0.004 }],
    });

    expect(resolverIconoItem(parsearItem(WAISTGATE)!, ninja, mapaStatic, iconosProto)).toBe(
      'https://web.poecdn.com/gen/image/waistgate-ninja.png',
    );
    expect(resolverIconoItem(parsearItem(EXALTED)!, ninja, mapaStatic, iconosProto)).toBe(
      'https://assets.poe.ninja/poe2/items/stackablecurrency/exalted-ninja.webp',
    );
  });

  it('usa iconos.ts cuando es divisa y poe.ninja no tiene icono, antes que el mapa del prototipo', () => {
    const ninjaVacio = new Ninja(httpSinUso, 'Conquerors of Wraeclast');
    const chaos = parsearItem(`Item Class: Stackable Currency\nRarity: Currency\nChaos Orb\n--------\nStack Size: 5/20`)!;
    expect(resolverIconoItem(chaos, ninjaVacio, mapaStatic, iconosProto)).toBe(
      'https://web.poecdn.com/gen/image/chaos-static.png',
    );
  });

  it('recurre al mapa del prototipo por nombre o base y devuelve undefined si no existe', () => {
    const ninjaVacio = new Ninja(httpSinUso, 'Conquerors of Wraeclast');
    const raro = parsearItem(ANILLO_RARO)!;
    expect(resolverIconoItem(raro, ninjaVacio, mapaStatic, iconosProto)).toBe(
      'https://web.poecdn.com/gen/image/sapphire-proto.png',
    );
    expect(resolverIconoItem(raro, ninjaVacio, mapaStatic, {})).toBeUndefined();
  });
});

describe('extraerAmbientacion y construirItemVista', () => {
  it('separa el flavourText de Waistgate cuando coincide con Ninja.ambientacion', () => {
    const item = parsearItem(WAISTGATE)!;
    const vista = construirItemVista(item, '20:10', 'listo', '50 ex', 'poe.ninja', {
      ambientacionNinja: 'Clever artifice is not always complex.',
    });

    expect(vista.implicitos).toEqual(['+24 to Strength']);
    expect(vista.mods.map((m) => m.text)).toEqual([
      '20% increased Flask Life Recovery rate',
      '20% increased Flask Mana Recovery rate',
      'Life and Mana Flasks can be equipped in either slot',
    ]);
    expect(vista.ambientacion).toEqual(['Clever artifice is not always complex.']);
  });

  it('detecta la ambientación de un único sin poe.ninja si la última sección no son mods conocidos', () => {
    const waistgate = parsearItem(WAISTGATE)!;
    const resWaist = extraerAmbientacion(waistgate);
    expect(resWaist.ambientacion).toEqual(['Clever artifice is not always complex.']);
    expect(resWaist.mods.map((m) => m.texto)).not.toContain('Clever artifice is not always complex.');

    const multi = parsearItem(UNICO_MULTILINEA_CORRUPTO)!;
    const resMulti = extraerAmbientacion(multi);
    expect(resMulti.ambientacion).toEqual([
      'Not even death can free you from the grip',
      'of those who own your soul.',
    ]);
    expect(resMulti.mods.map((m) => m.texto)).toEqual([
      '+100 to maximum Energy Shield',
      '+35% to Chaos Resistance',
    ]);

    const tabula = parsearItem(UNICO)!;
    const resTabula = extraerAmbientacion(tabula);
    expect(resTabula.ambientacion).toEqual(['"Unwritten, unbound"']);
  });

  it('no confunde la última sección de mods de un único sin ambientación ni afecta a raros', () => {
    const sinAmb = parsearItem(UNICO_SIN_AMBIENTACION)!;
    const res = extraerAmbientacion(sinAmb);
    expect(res.ambientacion).toEqual([]);
    expect(res.mods.map((m) => m.texto)).toContain('68% increased bonuses gained from Equipped Rings');

    const raro = parsearItem(ANILLO_RARO)!;
    expect(extraerAmbientacion(raro).ambientacion).toEqual([]);
  });
});

describe('formatearPropiedades', () => {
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
95% increased Physical Damage`;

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
36% increased Physical Damage`;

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

  it('formatea un arma rara con Q20, físico/elemental/caos, runas y valores aumentados en azul mod', () => {
    const lineas = formatearPropiedades(leerPropiedades(ESPADA_Q20), ESPADA_Q20);
    expect(lineas).toEqual([
      { etiqueta: 'Item Rarity', valor: 'Rare', tipo: 'normal' },
      { etiqueta: 'Item Level', valor: '60', tipo: 'normal' },
      { etiqueta: 'Requires Level', valor: '56', tipo: 'normal' },
      { etiqueta: '', valor: '', tipo: 'separador' },
      { etiqueta: 'Rune Sockets', valor: '2', tipo: 'normal' },
      { etiqueta: '', valor: '', tipo: 'separador' },
      { etiqueta: 'Quality', valor: '+20%', tipo: 'mod' },
      { etiqueta: 'DPS', valor: '184.00', tipo: 'mod' },
      { etiqueta: 'Physical DPS', valor: '138.00', tipo: 'mod' },
      { etiqueta: 'Elemental DPS', valor: '37.38', tipo: 'mod' },
      { etiqueta: 'Chaos DPS', valor: '8.63', tipo: 'mod' },
      { etiqueta: 'Critical Hit Chance', valor: '8.32%', tipo: 'mod' },
      { etiqueta: 'Attacks per Second', valor: '1.15', tipo: 'mod' },
    ]);
  });

  it('añade DPS a Q20 en color secundario si calidad < 20 y omite líneas/separadores ausentes', () => {
    const lineas = formatearPropiedades(leerPropiedades(ESPADA_Q0_INC36), ESPADA_Q0_INC36);
    expect(lineas).toEqual([
      { etiqueta: 'Item Rarity', valor: 'Rare', tipo: 'normal' },
      { etiqueta: 'Item Level', valor: '62', tipo: 'normal' },
      { etiqueta: '', valor: '', tipo: 'separador' },
      { etiqueta: 'DPS', valor: '175.50', tipo: 'mod' },
      { etiqueta: 'Physical DPS', valor: '153.00', tipo: 'mod' },
      { etiqueta: 'Elemental DPS', valor: '22.50', tipo: 'mod' },
      { etiqueta: 'DPS a Q20', valor: '198.00', tipo: 'secundario' },
      { etiqueta: 'Critical Hit Chance', valor: '6.50%', tipo: 'normal' },
      { etiqueta: 'Attacks per Second', valor: '1.50', tipo: 'normal' },
    ]);
  });

  it('formatea armaduras con defensas, bloqueo y espíritu distinguiendo valores aumentados', () => {
    const lineas = formatearPropiedades(leerPropiedades(ARMADURA_DEFENSAS), ARMADURA_DEFENSAS);
    expect(lineas).toEqual([
      { etiqueta: 'Item Rarity', valor: 'Rare', tipo: 'normal' },
      { etiqueta: 'Item Level', valor: '78', tipo: 'normal' },
      { etiqueta: 'Requires Level', valor: '65', tipo: 'normal' },
      { etiqueta: '', valor: '', tipo: 'separador' },
      { etiqueta: 'Rune Sockets', valor: '2', tipo: 'normal' },
      { etiqueta: '', valor: '', tipo: 'separador' },
      { etiqueta: 'Quality', valor: '+15%', tipo: 'mod' },
      { etiqueta: 'Armour', valor: '500', tipo: 'mod' },
      { etiqueta: 'Evasion Rating', valor: '300', tipo: 'normal' },
      { etiqueta: 'Energy Shield', valor: '120', tipo: 'mod' },
      { etiqueta: 'Block chance', valor: '25%', tipo: 'normal' },
      { etiqueta: 'Spirit', valor: '100', tipo: 'normal' },
    ]);
  });

  it('no inserta separadores sobrantes cuando solo hay bloque de cabecera y devuelve [] si está vacío', () => {
    const vista = construirItemVista(parsearItem(ANILLO_RARO)!, '20:59', 'trade-raro', '—', '—');
    expect(vista.lineasPropiedades).toEqual([
      { etiqueta: 'Item Rarity', valor: 'Rare', tipo: 'normal' },
      { etiqueta: 'Item Level', valor: '75', tipo: 'normal' },
      { etiqueta: 'Requires Level', valor: '40', tipo: 'normal' },
    ]);
    expect(formatearPropiedades({})).toEqual([]);
  });

  it('funciona sin texto crudo con valores exactos de DPS, crítico y velocidad de ataque', () => {
    const lineas = formatearPropiedades({
      rareza: 'Rare',
      calidad: 20,
      arma: {
        elemental: [],
        dps: 418.02,
        dpsFisico: 370.87,
        dpsElemental: 47.15,
        dpsCaos: 0,
        critico: 8.32,
        ataquesPorSegundo: 1.15,
      },
    });
    expect(lineas).toEqual([
      { etiqueta: 'Item Rarity', valor: 'Rare', tipo: 'normal' },
      { etiqueta: '', valor: '', tipo: 'separador' },
      { etiqueta: 'Quality', valor: '+20%', tipo: 'mod' },
      { etiqueta: 'DPS', valor: '418.02', tipo: 'mod' },
      { etiqueta: 'Physical DPS', valor: '370.87', tipo: 'mod' },
      { etiqueta: 'Elemental DPS', valor: '47.15', tipo: 'mod' },
      { etiqueta: 'Critical Hit Chance', valor: '8.32%', tipo: 'normal' },
      { etiqueta: 'Attacks per Second', valor: '1.15', tipo: 'normal' },
    ]);
  });
});
