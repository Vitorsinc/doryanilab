import { describe, expect, it } from 'vitest';
import { parsearItem } from './item';
import { Ninja, redondearCorto } from './ninja';
import type { Peticion } from './red';
import { ANILLO_RARO, EXALTED } from './test/ejemplos';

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

const OMEN_WHITTLING = `Item Class: Stackable Currency
Rarity: Currency
Omen of Whittling
--------
Stack Size: 1/10`;

const ESENCIA = `Item Class: Stackable Currency
Rarity: Currency
Greater Essence of Haste
--------
Stack Size: 3/20`;

const FRAGMENTO = `Item Class: Map Fragments
Rarity: Normal
Simulacrum Splinter
--------
Stack Size: 12/300`;

const httpSinUso: Peticion = async () => {
  throw new Error('No debería hacer peticiones');
};

describe('Ninja.icono y Ninja.ambientacion', () => {
  it('indexa icono y flavourText de únicos desde stash/current/item/overview (el primero si hay varios)', () => {
    const ninja = new Ninja(httpSinUso, 'Conquerors of Wraeclast');
    const iconPrimero = 'https://web.poecdn.com/gen/image/Waistgate1.png';
    const iconSegundo = 'https://web.poecdn.com/gen/image/Waistgate2.png';

    ninja.indexarUnicos('UniqueAccessories', {
      lines: [
        {
          name: 'Waistgate',
          baseType: 'Heavy Belt',
          primaryValue: 0.25,
          listingCount: 14,
          icon: iconPrimero,
          flavourText: 'Clever artifice is not always complex.',
        },
        {
          name: 'Waistgate',
          baseType: 'Heavy Belt',
          primaryValue: 1.5,
          listingCount: 3,
          corrupted: true,
          icon: iconSegundo,
          flavourText: 'Otro texto distinto',
        },
      ],
    });

    const item = parsearItem(WAISTGATE)!;
    expect(ninja.icono(item)).toBe(iconPrimero);
    expect(ninja.ambientacion(item)).toBe('Clever artifice is not always complex.');
    expect(ninja.buscarUnico('Waistgate', 'Heavy Belt')[0].icono).toBe(iconPrimero);
    expect(ninja.buscarUnico('Waistgate', 'Heavy Belt')[0].ambientacion).toBe('Clever artifice is not always complex.');
  });

  it('indexa iconos del bloque items (image) en exchange/current/overview para currency, omens, esencias y fragmentos', () => {
    const ninja = new Ninja(httpSinUso, 'Conquerors of Wraeclast');

    ninja.indexarExchange('Currency', {
      core: {
        primary: 'divine',
        secondary: 'exalted',
        rates: { exalted: 280 },
        items: [
          {
            id: 'divine',
            name: 'Divine Orb',
            image: 'https://assets.poe.ninja/poe2/items/stackablecurrency/currencymodvalues.webp',
          },
          {
            id: 'exalted',
            name: 'Exalted Orb',
            image: '/poe2/items/stackablecurrency/currencyaddmodtorare.webp',
          },
        ],
      },
      items: [
        { id: 'exalted', name: 'Exalted Orb', detailsId: 'exalted-orb' },
      ],
      lines: [
        { id: 'divine', primaryValue: 1 },
        { id: 'exalted', primaryValue: 0.0036 },
      ],
    });

    ninja.indexarExchange('Ritual', {
      items: [
        {
          id: 'omen-whittling',
          name: 'Omen of Whittling',
          image: 'https://assets.poe.ninja/poe2/items/omen/voodooomens1dark.webp',
        },
      ],
      lines: [{ id: 'omen-whittling', primaryValue: 0.92 }],
    });

    ninja.indexarExchange('Essences', {
      items: [
        {
          id: 'greater-haste',
          name: 'Greater Essence of Haste',
          image: 'https://assets.poe.ninja/poe2/items/stackablecurrency/greaterspeedessence.webp',
        },
      ],
      lines: [{ id: 'greater-haste', primaryValue: 0.06 }],
    });

    ninja.indexarExchange('Fragments', {
      items: [
        {
          id: 'sim-splinter',
          name: 'Simulacrum Splinter',
          image: 'https://assets.poe.ninja/poe2/items/fragments/simulacrumsplinter.webp',
        },
      ],
      lines: [{ id: 'sim-splinter', primaryValue: 0.002 }],
    });

    expect(ninja.icono(parsearItem(EXALTED)!)).toBe(
      'https://assets.poe.ninja/poe2/items/stackablecurrency/currencyaddmodtorare.webp',
    );
    expect(ninja.icono(parsearItem(OMEN_WHITTLING)!)).toBe(
      'https://assets.poe.ninja/poe2/items/omen/voodooomens1dark.webp',
    );
    expect(ninja.icono(parsearItem(ESENCIA)!)).toBe(
      'https://assets.poe.ninja/poe2/items/stackablecurrency/greaterspeedessence.webp',
    );
    expect(ninja.icono(parsearItem(FRAGMENTO)!)).toBe(
      'https://assets.poe.ninja/poe2/items/fragments/simulacrumsplinter.webp',
    );
  });

  it('devuelve undefined para raros, mágicos y URLs fuera de los CDN permitidos', () => {
    const ninja = new Ninja(httpSinUso, 'Conquerors of Wraeclast');
    ninja.indexarUnicos('UniqueArmours', {
      lines: [
        {
          name: 'Bad Icon Unique',
          baseType: 'Simple Robe',
          primaryValue: 1,
          icon: 'https://evil.example/icon.png',
          flavourText: 'Line one\r\nLine two',
        },
      ],
    });

    const raro = parsearItem(ANILLO_RARO)!;
    expect(ninja.icono(raro)).toBeUndefined();
    expect(ninja.ambientacion(raro)).toBeUndefined();

    expect(ninja.icono({ rareza: 'Unique', nombre: 'Bad Icon Unique', base: 'Simple Robe' })).toBeUndefined();
    expect(ninja.ambientacion({ rareza: 'Unique', nombre: 'Bad Icon Unique' })).toBe('Line one\nLine two');
  });
});

describe('Ninja.mayoresCambios', () => {
  it('ordena por cambio de 7 días y filtra lo de poco valor o sin mercado', () => {
    const ninja = new Ninja(httpSinUso, 'Liga');
    const linea = (name: string, primaryValue: number, totalChange: number, listingCount = 50) =>
      ({ name, baseType: 'X', primaryValue, listingCount, sparkLine: { totalChange, data: [0, totalChange] } });
    ninja.indexarUnicos('UniqueWeapons', {
      lines: [
        linea('Sube mucho', 2, 80),
        linea('Sube poco', 2, 5),
        linea('Baja', 3, -40),
        linea('Barato', 0.001, 900),
        linea('Sin mercado', 5, 300, 2),
        linea('Ruido', 5, 1796),
      ],
    });
    const { subidas, bajadas } = ninja.mayoresCambios(5);
    expect(subidas.map((p) => p.nombre)).toEqual(['Sube mucho', 'Sube poco']);
    expect(bajadas.map((p) => p.nombre)).toEqual(['Baja']);
  });
});

describe('redondearCorto', () => {
  it('abrevia los miles y deja igual lo demás', () => {
    expect([0.5, 19.84, 184.5, 999.4, 999.6, 1234, 9960, 12345, 123456].map(redondearCorto))
      .toEqual(['0,5', '19,8', '185', '999', '1k', '1,2k', '10k', '12k', '123k']);
  });
});
