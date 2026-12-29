import { describe, expect, it } from 'vitest';
import { parsearItem } from './item';
import { Ninja, redondear, redondearCorto } from './ninja';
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

describe('acotado de shards de currency', () => {
  it('acota shards inflados en poe.ninja a 1/10 del orbe y conserva los precios coherentes', () => {
    const ninja = new Ninja(httpSinUso, 'Conquerors of Wraeclast');
    ninja.indexarExchange('Currency', {
      core: { primary: 'divine', secondary: 'chaos', rates: { exalted: 378, chaos: 25.13 } },
      items: [
        { id: 'regal', name: 'Regal Orb', detailsId: 'regal-orb' },
        { id: 'regal-shard', name: 'Regal Shard', detailsId: 'regal-shard', image: '/poe2/items/regal-shard.webp' },
        { id: 'chance', name: 'Orb of Chance', detailsId: 'orb-of-chance' },
        { id: 'chance-shard', name: 'Chance Shard', detailsId: 'chance-shard' },
        { id: 'artificers', name: "Artificer's Orb", detailsId: 'artificers-orb' },
      ],
      lines: [
        { id: 'regal', primaryValue: 0.002608, volumePrimaryValue: 142.2 },
        {
          id: 'regal-shard',
          primaryValue: 0.4459,
          volumePrimaryValue: 11,
          sparkline: { totalChange: 200, data: [null, null, null, null, null, null, 0] },
        },
        { id: 'chance', primaryValue: 0.03562, volumePrimaryValue: 1000 },
        { id: 'chance-shard', primaryValue: 0.003545, volumePrimaryValue: 1.34 },
        { id: 'artificers', primaryValue: 0.003044, volumePrimaryValue: 45.15 },
      ],
    });

    const regalShard = ninja.buscarExchange('Regal Shard')!;
    expect(regalShard.valor).toBeCloseTo(0.0002608, 8);
    expect(regalShard.volumen).toBeUndefined();
    expect(regalShard.serie).toBeUndefined();
    expect(regalShard.icono).toBe('https://assets.poe.ninja/poe2/items/regal-shard.webp');

    // Chance Shard está por debajo de 1/10 de Orb of Chance: mantiene su precio y volumen de mercado.
    const chanceShard = ninja.buscarExchange('Chance Shard')!;
    expect(chanceShard.valor).toBe(0.003545);
    expect(chanceShard.volumen).toBe(1.34);

    // Artificer's Shard no venía en poe.ninja: se deduce 1/10 del orbe sin añadir filas falsas a Mercado.
    const artificersShard = ninja.buscarExchange("Artificer's Shard")!;
    expect(artificersShard.valor).toBeCloseTo(0.0003044, 8);
    expect(ninja.todosLosExchange().some((p) => p.nombre === "Artificer's Shard")).toBe(false);
  });

  it('cargarDivisas reintenta tras un fallo transitorio de poe.ninja', async () => {
    let intentos = 0;
    const http: Peticion = async () => {
      intentos++;
      if (intentos === 1) return { estado: 502, cuerpo: null, cache: false };
      return {
        estado: 200,
        cuerpo: { core: { primary: 'divine', secondary: 'exalted', rates: { exalted: 300 } }, items: [], lines: [] },
        cache: false,
      };
    };
    const ninja = new Ninja(http, 'Fate of the Vaal');
    await ninja.cargarDivisas();
    expect(ninja.divisas.tasas.get('exalted')).toBeUndefined();
    await ninja.cargarDivisas();
    expect(ninja.divisas.tasas.get('exalted')).toBe(300);
    expect(intentos).toBe(2);
  });

  it('redondear y redondearCorto respetan negativos y valores muy pequeños', () => {
    expect(redondear(-150.25)).toBe('-150');
    expect(redondear(-12.34)).toBe('-12,3');
    expect(redondear(0.0026)).toBe('0,0026');
    expect(redondearCorto(-1500)).toBe('-1,5k');
  });
});
