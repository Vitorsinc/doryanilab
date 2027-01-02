import { describe, expect, it } from 'vitest';
import { indexarIconos } from '../iconos';
import { parsearItem } from '../item';
import { idsPeligroPorDefecto } from '../mapas';
import { Divisas, Ninja } from '../ninja';
import { leerPropiedades } from '../propiedades';
import type { Peticion } from '../red';
import { ANILLO_AVANZADO, ANILLO_RARO, EXALTED, UNICO } from '../test/ejemplos';
import { Trade } from '../trade';
import {
  type AlmacenamientoAjustes,
  construirItemVista,
  debeActualizarStashAlInicio,
  extraerAmbientacion,
  formatearPropiedades,
  guardarAjustesTrade,
  guardarCuentaPoeOverlay,
  guardarLigaElegida,
  ligasElegibles,
  guardarMapasPeligroOverlay,
  leerAjustesTrade,
  leerCuentaPoeOverlay,
  leerLigaTradeOverlay,
  leerMapasPeligroOverlay,
  resolverIconoItem,
} from './datos';
import {
  AJUSTES_TRADE_DEFECTO,
  crearFiltrosItem,
  renderPanelFiltrosTrade,
  renderPanelResultadosTrade,
} from './trade-vista';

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

  it('recurre al mapa del prototipo y, si no, al icono de la base (raros, mágicos y normales)', () => {
    const ninjaVacio = new Ninja(httpSinUso, 'Conquerors of Wraeclast');
    const raro = parsearItem(ANILLO_RARO)!;
    expect(resolverIconoItem(raro, ninjaVacio, mapaStatic, iconosProto)).toBe(
      'https://web.poecdn.com/gen/image/sapphire-proto.png',
    );
    expect(resolverIconoItem(raro, ninjaVacio, mapaStatic, {})).toBe(
      'https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/SapphireRing.webp',
    );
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

  it('con calidad < 20 muestra el DPS a Q20 como principal y el actual en secundario y omite líneas/separadores ausentes', () => {
    const lineas = formatearPropiedades(leerPropiedades(ESPADA_Q0_INC36), ESPADA_Q0_INC36);
    expect(lineas).toEqual([
      { etiqueta: 'Item Rarity', valor: 'Rare', tipo: 'normal' },
      { etiqueta: 'Item Level', valor: '62', tipo: 'normal' },
      { etiqueta: '', valor: '', tipo: 'separador' },
      { etiqueta: 'DPS (Q20)', valor: '205.50', tipo: 'mod', extra: 'actual 175.50' },
      { etiqueta: 'Physical DPS (Q20)', valor: '183.00', tipo: 'mod' },
      { etiqueta: 'Elemental DPS', valor: '22.50', tipo: 'mod' },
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
      { etiqueta: 'Armour', valor: '500', tipo: 'mod', extra: 'Q20 521' },
      { etiqueta: 'Evasion Rating', valor: '300', tipo: 'normal', extra: 'Q20 312' },
      { etiqueta: 'Energy Shield', valor: '120', tipo: 'mod', extra: 'Q20 124' },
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

describe('ajustes compartidos de Stash (ligaTrade y cuentaPoe)', () => {
  function crearStorage(inicial: Record<string, string> = {}): AlmacenamientoAjustes & { datos: Map<string, string> } {
    const datos = new Map<string, string>(Object.entries(inicial));
    return {
      datos,
      getItem: (k) => datos.get(k) ?? null,
      setItem: (k, v) => { datos.set(k, v); },
    };
  }

  it('lee ligaTrade con prioridad sobre ligaNinja', () => {
    const s1 = crearStorage({
      ajustes: JSON.stringify({ ligaNinja: 'Conquerors of Wraeclast', ligaTrade: 'Dawn of the Hunt' }),
    });
    expect(leerLigaTradeOverlay(s1)).toBe('Dawn of the Hunt');

    const s2 = crearStorage({
      ajustes: JSON.stringify({ ligaNinja: 'Conquerors of Wraeclast', ligaTrade: '' }),
    });
    expect(leerLigaTradeOverlay(s2)).toBe('Conquerors of Wraeclast');
  });

  it('guarda cuentaPoe en localStorage.ajustes sin tocar las demás claves', () => {
    const storage = crearStorage({
      ajustes: JSON.stringify({ ligaTrade: 'Standard', opacidad: 0.94, buildPob: 'builds/Deadeye.xml' }),
    });
    expect(leerCuentaPoeOverlay(storage)).toBe('');

    guardarCuentaPoeOverlay('  Vitor#1234  ', storage);
    expect(leerCuentaPoeOverlay(storage)).toBe('Vitor#1234');
    expect(JSON.parse(storage.datos.get('ajustes')!)).toEqual({
      ligaTrade: 'Standard',
      opacidad: 0.94,
      buildPob: 'builds/Deadeye.xml',
      cuentaPoe: 'Vitor#1234',
    });
  });

  it('solo actualiza Patrimonio al abrir la app si hay una cuenta configurada', () => {
    expect(debeActualizarStashAlInicio('')).toBe(false);
    expect(debeActualizarStashAlInicio('   ')).toBe(false);
    expect(debeActualizarStashAlInicio('Vitor#1234')).toBe(true);
    expect(debeActualizarStashAlInicio('  Vitor#1234  ')).toBe(true);
  });

  it('lee y guarda mapasPeligro en localStorage.ajustes sin tocar las demás claves y respetando []', () => {
    const storage = crearStorage({
      ajustes: JSON.stringify({ ligaTrade: 'Standard', opacidad: 0.94 }),
    });
    expect(leerMapasPeligroOverlay(storage)).toEqual(idsPeligroPorDefecto());

    guardarMapasPeligroOverlay(['maldicion-enfeeble', 'menos-frascos'], storage);
    expect(leerMapasPeligroOverlay(storage)).toEqual(['maldicion-enfeeble', 'menos-frascos']);
    expect(JSON.parse(storage.datos.get('ajustes')!)).toEqual({
      ligaTrade: 'Standard',
      opacidad: 0.94,
      mapasPeligro: ['maldicion-enfeeble', 'menos-frascos'],
    });

    guardarMapasPeligroOverlay([], storage);
    expect(leerMapasPeligroOverlay(storage)).toEqual([]);
  });
});

describe('elegir liga desde la ventana principal', () => {
  const ninja = [{ name: 'Nueva' }, { name: 'Solo ninja' }, { name: 'Standard' }];

  it('solo ofrece las ligas que están en poe.ninja y en el trade, en el orden de poe.ninja', () => {
    const trade = [{ id: 'Standard' }, { id: 'nueva-id', text: 'Nueva' }, { id: 'Solo trade' }];
    expect(ligasElegibles(ninja, trade)).toEqual([
      { ligaNinja: 'Nueva', ligaTrade: 'nueva-id' },
      { ligaNinja: 'Standard', ligaTrade: 'Standard' },
    ]);
  });

  it('sin la lista del trade usa el nombre de poe.ninja para las dos', () => {
    expect(ligasElegibles([{ name: 'Nueva' }], [])).toEqual([{ ligaNinja: 'Nueva', ligaTrade: 'Nueva' }]);
    expect(ligasElegibles([], [])).toEqual([]);
  });

  it('guarda las dos claves conservando el resto de ajustes', () => {
    const datos = new Map([['ajustes', JSON.stringify({ ligaNinja: 'A', ligaTrade: 'A', cuentaPoe: 'V#1', opacidad: 0.8 })]]);
    guardarLigaElegida({ ligaNinja: 'B', ligaTrade: 'b-id' }, {
      getItem: (k) => datos.get(k) ?? null,
      setItem: (k, v) => { datos.set(k, v); },
    });
    expect(JSON.parse(datos.get('ajustes')!)).toEqual({ ligaNinja: 'B', ligaTrade: 'b-id', cuentaPoe: 'V#1', opacidad: 0.8 });
  });
});

describe('búsqueda en el trade desde la ventana principal (trade-vista)', () => {
  function crearStorage(inicial: Record<string, string> = {}): AlmacenamientoAjustes & { datos: Map<string, string> } {
    const datos = new Map<string, string>(Object.entries(inicial));
    return {
      datos,
      getItem: (k) => datos.get(k) ?? null,
      setItem: (k, v) => { datos.set(k, v); },
    };
  }

  it('lee ajustes compartidos del trade desde localStorage.ajustes y valida valores', () => {
    expect(leerAjustesTrade(crearStorage())).toEqual(AJUSTES_TRADE_DEFECTO);

    const storage = crearStorage({
      ajustes: JSON.stringify({
        ligaNinja: 'Conquerors of Wraeclast',
        ligaTrade: 'Dawn of the Hunt',
        estado: 'securable',
        divisa: 'divine',
        tiempo: '3days',
        modoPrecio: 'amplio',
        tolerancia: 0.2,
        mismaBase: true,
      }),
    });
    expect(leerAjustesTrade(storage)).toEqual({
      ligaTrade: 'Dawn of the Hunt',
      estado: 'securable',
      divisa: 'divine',
      tiempo: '3days',
      modoPrecio: 'amplio',
      tolerancia: 0.2,
      mismaBase: true,
    });

    const invalido = crearStorage({
      ajustes: JSON.stringify({
        ligaNinja: 'Standard',
        estado: 'invalido',
        divisa: 'otra',
        tiempo: '99years',
        modoPrecio: 'otro',
        tolerancia: -5,
        mismaBase: 'si',
      }),
    });
    expect(leerAjustesTrade(invalido)).toEqual({
      ...AJUSTES_TRADE_DEFECTO,
      ligaTrade: 'Standard',
    });
  });

  it('guarda solo divisa, estado, tiempo y modoPrecio en localStorage.ajustes sin tocar otras claves', () => {
    const storage = crearStorage({
      ajustes: JSON.stringify({
        ligaTrade: 'Conquerors of Wraeclast',
        opacidad: 0.94,
        tolerancia: 0.15,
        mismaBase: true,
        buildPob: 'builds/Deadeye.xml',
      }),
    });

    guardarAjustesTrade({ divisa: 'chaos', estado: 'available', tiempo: '1day', modoPrecio: 'amplio' }, storage);

    expect(JSON.parse(storage.datos.get('ajustes')!)).toEqual({
      ligaTrade: 'Conquerors of Wraeclast',
      opacidad: 0.94,
      tolerancia: 0.15,
      mismaBase: true,
      buildPob: 'builds/Deadeye.xml',
      divisa: 'chaos',
      estado: 'available',
      tiempo: '1day',
      modoPrecio: 'amplio',
      parecidoMigrado: true, // elegido a propósito: ya no se cambia solo
    });
  });

  it('crea filtros con mods, derivados y propiedades aplicando modo Rápido y Amplio', () => {
    const trade = new Trade(httpSinUso, 'Standard');
    trade.indexarStats({
      result: [
        {
          id: 'explicit',
          entries: [
            { id: 'explicit.life', text: '+# to maximum Life', type: 'explicit' },
            { id: 'explicit.fire', text: '+#% to Fire Resistance', type: 'explicit' },
            { id: 'explicit.cold', text: '+#% to Cold Resistance', type: 'explicit' },
          ],
        },
      ],
    });
    const anillo = parsearItem(ANILLO_AVANZADO)!;

    const rapido = crearFiltrosItem(trade, anillo, { tolerancia: 0.1, modoPrecio: 'rapido' });
    const amplio = crearFiltrosItem(trade, anillo, { tolerancia: 0.1, modoPrecio: 'amplio' });

    const vidaRapido = rapido.find((f) => f.statId === 'explicit.life');
    const vidaAmplio = amplio.find((f) => f.statId === 'explicit.life');
    expect(vidaRapido?.activo).toBe(true);
    expect(vidaRapido?.min).toBeDefined();
    expect(vidaAmplio?.min).toBeLessThan(vidaRapido!.min!);

    expect(rapido.some((f) => f.derivado === 'suma' && !f.activo)).toBe(true);
    expect(rapido.some((f) => f.propiedad?.id === 'ilvl' && !f.activo)).toBe(true);

    // Un único se busca sin sus mods, como en el overlay (solo «Modificable» si no está corrupto).
    const unico = crearFiltrosItem(trade, { ...anillo, rareza: 'Unique' }, { tolerancia: 0.1, modoPrecio: 'rapido' });
    expect(unico.some((f) => f.statId)).toBe(true);
    expect(unico.filter((f) => !f.propiedad?.estado).every((f) => !f.activo)).toBe(true);
    expect(unico.find((f) => f.propiedad?.id === 'modifiable')?.activo).toBe(true);
  });

  it('renderiza tabla de filtros plegada, estado Buscando…, errores y resultados con mods y whisper', () => {
    const trade = new Trade(httpSinUso, 'Standard');
    trade.indexarStats({
      result: [
        {
          id: 'explicit',
          entries: [
            { id: 'explicit.life', text: '+# to maximum Life', type: 'explicit' },
            { id: 'explicit.fire', text: '+#% to Fire Resistance', type: 'explicit' },
          ],
        },
      ],
    });
    const anillo = parsearItem(ANILLO_AVANZADO)!;
    const filtros = crearFiltrosItem(trade, anillo, { tolerancia: 0.1, modoPrecio: 'rapido' });

    const htmlFiltros = renderPanelFiltrosTrade({
      item: anillo,
      filtros,
      ajustes: { ...AJUSTES_TRADE_DEFECTO, ligaTrade: 'Standard' },
      cargandoStats: false,
      busqueda: 'buscando',
      menuAbierto: null,
      verDerivados: false,
      verPropiedades: false,
      enlaceWeb: 'https://www.pathofexile.com/trade2/search/poe2/Standard?q=%7B%7D',
    });

    expect(htmlFiltros).toContain('Mostrar ');
    expect(htmlFiltros).toMatch(/data-trade-misma-base >[\s\S]*Sapphire Ring/);
    expect(htmlFiltros).toContain('mods derivados');
    expect(htmlFiltros).toContain('data-trade-menu="divisa"');
    expect(htmlFiltros).toContain('data-trade-menu="estado"');
    expect(htmlFiltros).toContain('data-trade-menu="tiempo"');
    expect(htmlFiltros).toContain('data-trade-modo="amplio"');
    expect(htmlFiltros).toContain('Buscando…');
    expect(htmlFiltros).toContain('disabled');

    const htmlError = renderPanelResultadosTrade({
      item: anillo,
      filtros,
      ajustes: AJUSTES_TRADE_DEFECTO,
      busqueda: { error: 'Error: Trade: demasiadas peticiones, espera un poco (límite de GGG)' },
      whisperCopiado: null,
    });
    expect(htmlError).toContain('Trade: demasiadas peticiones, espera un poco');

    const divisas = new Divisas();
    divisas.tasas.set('exalted', 200);
    const htmlOk = renderPanelResultadosTrade({
      item: anillo,
      filtros,
      ajustes: AJUSTES_TRADE_DEFECTO,
      busqueda: {
        total: 12,
        enlace: 'https://www.pathofexile.com/trade2/search/poe2/Standard/abc123',
        ofertas: [
          {
            cantidad: 2,
            divisa: 'divine',
            vendedor: 'ExileTrader',
            estado: 'online',
            ilvl: 80,
            whisper: '@ExileTrader Hi, I would like to buy your ring',
            mods: ['+70 to maximum Life', '+35% to Fire Resistance'],
          },
        ],
      },
      divisas,
      whisperCopiado: null,
    });

    expect(htmlOk).toContain('de 12');
    expect(htmlOk).toContain('abrir en el trade');
    expect(htmlOk).toContain('https://www.pathofexile.com/trade2/search/poe2/Standard/abc123');
    expect(htmlOk).toContain('title="Nivel de objeto: 80"');
    expect(htmlOk).toContain('<span class="of-etq">iLvl</span>80');
    expect(htmlOk).toContain('ExileTrader');
    expect(htmlOk).toContain('punto online');
    expect(htmlOk).toContain('data-trade-whisper="0"');
    expect(htmlOk).toContain('is-match');
  });
});
