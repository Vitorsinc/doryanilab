import { describe, expect, it } from 'vitest';
import type { ComparacionGuia } from '../comparar-guia';
import {
  abreviarNumero,
  type DatosPersonaje,
  desgloseStatHtml,
  equipoGuiaInventarioHtml,
  equipoHtml,
  estadoPiezaGuia,
  guiaPiezaSeleccionadaHtml,
  impactoGemaHtml,
  nodosArbolPersonaje,
  optimizadorHtml,
  pasivasResumenHtml,
  resumenGuiaHtml,
  skillsHtml,
  statsHtml,
  comparacionVisible,
} from './personaje-vista';

const MUESTRA: DatosPersonaje = {
  build: {
    nombre: 'Deadeye 92',
    nivel: 92,
    clase: 'Ranger',
    ascendencia: 'Deadeye',
    habilidad: 'Lightning Arrow',
    enemigo: 'Pinnacle',
  },
  principal: 'Lightning Arrow',
  stats: {
    CombinedDPS: 142500,
    TotalEHP: 48200,
    AverageHit: 35600,
    Speed: 4.12,
    CritChance: 42.5,
    CritMultiplier: 3.4,
    HitChance: 100,
    Life: 2850,
    LifeRegenRecovery: 120,
    EnergyShield: 1400,
    EnergyShieldRecharge: 280,
    Mana: 720,
    ManaUnreserved: 510,
    Spirit: 100,
    Armour: 1200,
    PhysicalDamageReduction: 18,
    Evasion: 14500,
    EvadeChance: 72,
    EffectiveMovementSpeedMod: 1.35,
    FireResist: 75,
    FireResistMax: 75,
    FireResistOverCap: 22,
    ColdResist: 68,
    ColdResistMax: 75,
    ColdResistOverCap: 0,
    LightningResist: 75,
    LightningResistMax: 75,
    LightningResistOverCap: 10,
    ChaosResist: -12,
    ChaosResistMax: 75,
    ChaosResistOverCap: 0,
    Str: 112,
    Dex: 248,
    Int: 95,
    FrenzyChargesMax: 6,
    PhysicalMaximumHitTaken: 14200,
    FireMaximumHitTaken: 38500,
    ColdMaximumHitTaken: 31000,
    LightningMaximumHitTaken: 38500,
    ChaosMaximumHitTaken: 9800,
  },
  sets: 2,
  setActivo: 1,
  equipo: [
    {
      hueco: 'Weapon 1',
      set: 1,
      buscable: true,
      pieza: {
        nombre: 'Storm Song',
        base: 'Dualstring Bow',
        rareza: 'RARE',
        corrupto: true,
        propiedades: [{ etiqueta: 'DPS', valor: '512.4' }],
        mods: ['+2 to Level of all Projectile Skills'],
      },
    },
    {
      hueco: 'Weapon 1 Swap',
      set: 2,
      buscable: true,
      pieza: {
        nombre: 'Wind Ripper',
        base: 'Expert Bow',
        rareza: 'UNIQUE',
        propiedades: [{ etiqueta: 'DPS', valor: '310.0' }],
      },
    },
    {
      hueco: 'Helmet',
      buscable: true,
      pieza: {
        nombre: 'Crown of Eyes',
        base: 'Hubris Circlet',
        rareza: 'UNIQUE',
        propiedades: [{ etiqueta: 'Energy Shield', valor: '280' }],
      },
    },
    {
      hueco: 'Belt',
      buscable: true,
    },
    {
      hueco: 'Flask 1',
      pieza: {
        nombre: 'Ultimate Life Flask',
        base: 'Ultimate Life Flask',
        rareza: 'MAGIC',
      },
    },
    {
      hueco: 'Jewel 41263',
      joya: 1,
      buscable: true,
      pieza: {
        nombre: 'Emerald',
        base: 'Emerald',
        rareza: 'RARE',
        mods: ['12% increased Bow Damage', '+10 to Dexterity'],
      },
    },
    {
      hueco: 'Jewel 55110',
      joya: 2,
      buscable: true,
    },
  ],
  skills: [
    {
      indice: 1,
      activa: true,
      principal: true,
      dps: 142500,
      sets: [1, 2],
      gemas: [
        { nombre: 'Lightning Arrow', nivel: 20, calidad: 20, activa: true, color: 2, ficha: 'Lightning Arrow#20#20' },
        { nombre: 'Martial Tempo', soporte: true, nivel: 1, activa: true, color: 2, ficha: 'Martial Tempo#1#0' },
      ],
    },
    {
      indice: 2,
      activa: true,
      deEquipo: true,
      sets: [1],
      gemas: [
        { nombre: 'Blink', nivel: 18, activa: true, color: 3 },
      ],
    },
  ],
  fichasGemas: {},
  pasivas: [
    { id: 'k1', nombre: 'Acrobatics', tipo: 'clave', set: 0, stats: 'Can Evade all Hits', grande: true, nodo: 10 },
    { id: 'a1', nombre: 'Gathering Winds', tipo: 'ascendencia', set: 0, stats: 'Tailwind', grande: true, nodo: 20 },
    { id: 'n1', nombre: 'Master Fletching', tipo: 'notable', set: 1, stats: '30% increased Quiver', grande: true, nodo: 30 },
    { id: 'j1', nombre: 'Jewel Socket', tipo: 'joya', set: 0, grande: true, nodo: 40 },
    { id: 's1', nombre: 'Dexterity', tipo: 'atributo', set: 0, nodo: 50 },
  ],
  puntos: { total: 92, ascendencia: 8, set1: 4, set2: 4 },
};

describe('personaje-vista', () => {
  it('abrevia cifras grandes para golpes máximos soportados', () => {
    expect(abreviarNumero(9800)).toContain('9');
    expect(abreviarNumero(14200)).toBe('14,2k');
    expect(abreviarNumero(152000)).toBe('152k');
    expect(abreviarNumero(1_250_000)).toBe('1,25M');
  });

  it('pinta las estadísticas de PoB2 con DPS, EHP, resistencias, atributos y deltas al comparar un item', () => {
    const html = statsHtml(MUESTRA);
    expect(html).toContain('Lightning Arrow');
    expect(html).toContain('EHP');
    expect(html).toContain('(+22)');
    expect(html).toContain('/75');
    expect(html).toContain('c-bad'); // Cold 68 < 75 y Chaos -12 < 0
    expect(html).toContain('248');
    expect(html).toContain('14,2k');
    expect(html).toContain('F 6');

    const hueco = {
      huecoOriginal: 'Belt',
      hueco: 'Cinturón',
      veredicto: 'empeora' as const,
      lineas: [
        { clave: 'DPS' as const, etiqueta: 'DPS', antes: 25513, despues: 21821, delta: -3692, porcentaje: -14.5, sentido: 'peor' as const },
        { clave: 'Life' as const, etiqueta: 'Vida', antes: 2354, despues: 2345, delta: -9, sentido: 'peor' as const },
        { clave: 'Str' as const, etiqueta: 'Fuerza', antes: 145, despues: 163, delta: 18, sentido: 'mejor' as const },
        { clave: 'ColdResist' as const, etiqueta: 'Res. frío', antes: 68, despues: 75, delta: 7, unidad: '%' as const, sentido: 'mejor' as const },
      ],
    };
    const conDelta = statsHtml(MUESTRA, { itemNombre: 'Headhunter', huecos: [hueco], activo: hueco });
    expect(conDelta).toContain('Headhunter');
    expect(conDelta).toContain('−3692');
    expect(conDelta).toContain('−9');
    expect(conDelta).toContain('+18');
    expect(conDelta).toContain('+7');
  });

  it('coloca el equipo con las posiciones del inventario de PoE2, selecciona huecos al pulsar y muestra marcas de guía', () => {
    const guiaComp: ComparacionGuia = {
      nivel: 92,
      otraAscendencia: false,
      desconocidas: 0,
      pasivas: { total: 80, iguales: 70, faltan: [], sobran: [], otroSet: [], masAdelante: 0 },
      skills: [
        {
          nombre: 'Lightning Arrow',
          orden: 0,
          estado: 'distinta',
          grupo: 1,
          faltan: [{ id: 's2', nombre: 'Primal Armament' }],
          sobran: [],
          cambian: [],
        },
        {
          nombre: 'Herald of Thunder',
          orden: 1,
          estado: 'falta',
          faltan: [],
          sobran: [],
          cambian: [],
        },
      ],
      equipo: [
        {
          hueco: 'Helmet',
          unico: 'Crown of Eyes',
          tengo: true,
          mods: [],
          notas: [],
        },
        {
          hueco: 'Belt',
          unico: 'Ingenuity',
          tengo: false,
          mods: [],
          notas: ['Prioridad alta'],
        },
      ],
      siguiente: [],
    };

    const set1 = equipoHtml(MUESTRA, 1, () => undefined, 'Helmet', guiaComp);
    expect(set1).toContain('pj-doll-grid');
    expect(set1).toContain('pj-doll-weapon1');
    expect(set1).toContain('pj-doll-helmet');
    expect(set1).toContain('pj-doll-body');
    expect(set1).toContain('pj-doll-gloves');
    expect(set1).toContain('pj-doll-belt');
    expect(set1).toContain('pj-doll-boots');
    expect(set1).toContain('pj-doll-flask1');
    expect(set1).toContain('pj-doll-charms');
    expect(set1).toContain('pj-doll-flask2');
    expect(set1).toContain('data-pj-elegir="Helmet"');
    expect(set1).toContain('pj-doll-slot pj-doll-helmet is-selected');
    expect(set1).toContain('pj-doll-guia is-ok');
    expect(set1).toContain('pj-doll-guia is-todo');
    expect(set1).toContain('Storm Song');
    expect(set1).not.toContain('Wind Ripper');
    expect(set1).toContain('Crown of Eyes');
    expect(set1).toContain('Ultimate Life Flask');
    expect(set1).toContain('Joya 1');
    expect(set1).toContain('Joya 2');
    expect(set1).toContain('data-pj-elegir="Jewel 55110"');

    const set2 = equipoHtml(MUESTRA, 2);
    expect(set2).toContain('Wind Ripper');
    expect(set2).not.toContain('Storm Song');

    const tarjetaGuia = guiaPiezaSeleccionadaHtml('Belt', guiaComp, undefined, {
      nombre: 'Ingenuity',
      base: 'Utility Belt',
      rareza: 'UNIQUE',
      mods: ['(40-80)% increased bonuses gained from Equipped Rings'],
    });
    expect(tarjetaGuia).toContain('class="item-card pj-guia-slot" data-arte="unique"');
    expect(tarjetaGuia).toContain('rarity-unique');
    expect(tarjetaGuia).toContain('Ingenuity');
    expect(tarjetaGuia).toContain('Utility Belt');
    expect(tarjetaGuia).toContain('Prioridad alta');
    expect(guiaPiezaSeleccionadaHtml('Boots', guiaComp)).toBe('');

    const skillsConGuia = skillsHtml(MUESTRA, () => undefined, guiaComp);
    expect(skillsConGuia).toContain('Primal Armament');
    expect(skillsConGuia).toContain('Herald of Thunder');
    expect(skillsConGuia).toContain('Skills que te faltan de la guía');

    const resumen = resumenGuiaHtml(guiaComp, { archivo: 'g.build', nombre: 'LA Deadeye', autor: 'Fubgun' });
    expect(resumen).toContain('LA Deadeye');
    expect(resumen).toContain('70 / 80');
    expect(resumen).toContain('1 / 2');
  });

  it('pinta el equipo de la guía como inventario o lista y el detalle de la pieza elegida', () => {
    const vacia = { mods: [], notas: [] };
    const comp: ComparacionGuia = {
      nivel: 92, otraAscendencia: false, desconocidas: 0, skills: [], siguiente: [],
      pasivas: { total: 0, iguales: 0, faltan: [], sobran: [], otroSet: [], masAdelante: 0 },
      equipo: [
        { ...vacia, hueco: 'Helmet', unico: 'Crown of Eyes', tengo: true },
        { ...vacia, hueco: 'Weapon 1', base: 'Dualstring Bow', mods: [{ texto: '+30 to Dexterity', estado: 'menos' }], puesta: { hueco: 'Weapon 1', nombre: 'Storm Song', mods: ['+10 to Dexterity'] } },
        { ...vacia, hueco: 'Weapon 1 Swap', unico: 'Wind Ripper', tengo: false },
        { ...vacia, hueco: 'Ring 1', base: 'Ruby Ring', puesta: { hueco: 'Ring 2', base: 'Ruby Ring' } },
        { ...vacia, hueco: 'Ring 2', base: 'Sapphire Ring', puesta: { hueco: 'Ring 1', base: 'Ruby Ring' } },
        { ...vacia, hueco: 'Jewel 1', base: 'Emerald' },
      ],
    };
    expect(comp.equipo.map((p) => estadoPiezaGuia(p))).toEqual(['igual', 'mejora', 'falta', 'igual', 'mejora', 'falta']);

    const set1 = equipoGuiaInventarioHtml(comp, { seleccionada: 1 });
    expect(set1).toContain('pj-doll-slot pj-doll-weapon1 is-selected');
    expect(set1).toContain('pj-doll-guia is-ok');
    expect(set1).toContain('pj-doll-guia is-todo');
    expect(set1).toContain('data-pj-guia-set="2"');
    expect(set1).toContain('Joyas y otras piezas');
    expect(set1).not.toContain('Wind Ripper');
    expect(set1).not.toContain('data-pj-elegir=');

    const set2 = equipoGuiaInventarioHtml(comp, { set: 2 });
    expect(set2).toContain('Wind Ripper');
    expect(set2).toContain('pj-doll-guia is-falta');
    expect(set2).not.toContain('Dualstring Bow');

    const lista = equipoGuiaInventarioHtml(comp, { modo: 'lista' });
    for (const nombre of ['Wind Ripper', 'Dualstring Bow', 'Emerald']) expect(lista).toContain(nombre);
    expect(lista).toContain('data-guia-cambio=');

    const arco = guiaPiezaSeleccionadaHtml('Weapon 1', comp, undefined, undefined, {
      indice: 1, interactiva: true, desmarcadas: new Set(['mod:+30 to Dexterity']),
    });
    for (const attr of ['data-guia-card="1"', 'data-guia-craft="1"', 'data-guia-trade="1"', 'guia-sel is-sin']) expect(arco).toContain(attr);
    // Con los anillos cruzados, manda la posición y no el hueco de lo que llevas.
    const anillo = guiaPiezaSeleccionadaHtml('Ring 2', comp, undefined, undefined, { indice: 4, interactiva: true });
    expect(anillo).toContain('Sapphire Ring');
    expect(anillo).toContain('Llevas: Ruby Ring');
  });

  it('muestra sockets y runas engarzadas sobre los items del inventario', () => {
    const conRunas: DatosPersonaje = {
      ...MUESTRA,
      equipo: [
        {
          hueco: 'Weapon 1',
          set: 1,
          buscable: true,
          pieza: {
            nombre: 'Storm Song',
            base: 'Dualstring Bow',
            rareza: 'RARE',
            mods: [],
            sockets: 2,
            runas: ['Greater Iron Rune', 'Soul Core of Azcapa'],
          },
        },
        {
          hueco: 'Body Armour',
          buscable: true,
          pieza: {
            nombre: 'Blood Ward',
            base: 'Vile Robe',
            rareza: 'RARE',
            mods: [],
            sockets: 3,
            runas: ['Greater Iron Rune', ''],
          },
        },
      ],
    };
    const icono = (nombre: string, rareza: 'Unique' | 'Gem' | 'Currency') =>
      rareza === 'Currency' && nombre === 'Greater Iron Rune' ? 'https://web.poecdn.com/runes/iron.png' : undefined;
    const html = equipoHtml(conRunas, 1, icono);
    expect(html).toContain('pj-doll-sockets');
    expect(html).toContain('pj-doll-sockets is-many');
    expect(html).toContain('https://web.poecdn.com/runes/iron.png');
    expect(html).toContain('title="Greater Iron Rune"');
    expect(html).toContain('title="Soul Core of Azcapa"');
    expect(html).toContain('pj-doll-socket-dot');
    expect(html).toContain('pj-doll-socket is-empty');
    expect(html).toContain('2 sockets vacíos');
  });

  it('muestra selector rápido de habilidad/variante, requisitos de atributos, pines y desglose en Stats', () => {
    const d: DatosPersonaje = {
      ...MUESTRA,
      habilidad: 'CyclonePlayer#1',
      habilidades: [
        { clave: 'CyclonePlayer#1', nombre: 'Cyclone' },
        { clave: 'BlinkPlayer#1', nombre: 'Blink' },
      ],
      partes: ['Cyclone', 'Sand-Enhanced', 'Blood-Enhanced'],
      parte: 2,
      stats: {
        ...MUESTRA.stats,
        ReqStr: 120,
        ReqDex: 150,
        ReqInt: 60,
        SpiritReserved: 123,
        SpiritReservedPercent: 100,
        'Spec:ArmourInc': 159,
      },
    };
    const html = statsHtml(d, null, { pins: new Set(['armadura']), plegados: new Set(['cargas']) });
    expect(html).toContain('pj-quick-select');
    expect(html).toContain('Sand-Enhanced');
    expect(html).toContain('/120');
    expect(html).toContain('is-short');
    expect(html).toContain('pj-pinned-stats');
    expect(html).toContain('pj-meter is-life');
    expect(html).toContain('100% res.');
    const desglose = desgloseStatHtml('armour', d);
    expect(desglose).toContain('+159 %');
  });

  it('soporta vista Lista en Equipo, pieza más floja, impacto de gema y Optimizador', () => {
    const imp = {
      base: { CombinedDPS: 30000, TotalEHP: 8000, Life: 2300, FireResist: 75 },
      masFloja: 'Gloves',
      huecos: [
        {
          hueco: 'Weapon 1',
          nombre: 'Storm Song',
          base: 'Dualstring Bow',
          rareza: 'RARE',
          aporteDps: 82.4,
          aporteEhp: 2.1,
          sin: { CombinedDPS: 5280, TotalEHP: 7830, Life: 2300, FireResist: 75 },
        },
        {
          hueco: 'Gloves',
          nombre: 'Oblivion Fist',
          base: 'Moulded Mitts',
          rareza: 'RARE',
          aporteDps: 1.2,
          aporteEhp: 3.4,
          sin: { CombinedDPS: 29640, TotalEHP: 7728, Life: 2210, FireResist: 45 },
        },
      ],
    };
    const lista = equipoHtml(MUESTRA, 1, () => undefined, 'Weapon 1', undefined, 'lista', imp);
    expect(lista).toContain('pj-lista-panel');
    expect(lista).toContain('Más floja:');
    expect(lista).toContain('DPS +82,4 %');

    const gemImp = impactoGemaHtml({
      base: { CombinedDPS: 30000, TotalEHP: 8000 },
      despues: { CombinedDPS: 24000, TotalEHP: 8000 },
    });
    expect(gemImp).toContain('Si la desactivas');
    expect(gemImp).toContain('−6000');

    const opt = optimizadorHtml(
      {
        prioridad: 'equilibrado',
        base: {},
        pasivas: [{ id: 'n1', nombre: 'Heavy Blade', tipo: 'notable', puntos: 2, dpsPct: 6.4, ehpPct: 0, score: 3.2, stats: '+25% Melee Damage' }],
        supports: [{ nombre: 'Brutality', color: 1, dpsPct: 14.2, ehpPct: 0, score: 8.5 }],
      },
      'equilibrado',
      'Cyclone',
    );
    expect(opt).toContain('Cómo funciona y cómo calcula');
    expect(opt).toContain('Heavy Blade');
    expect(opt).toContain('Ver en árbol');
    expect(opt).toContain('Brutality');
  });

  it('ordena la skill principal primero y muestra supports, nivel, calidad y DPS', () => {
    const html = skillsHtml(MUESTRA);
    expect(html.indexOf('Lightning Arrow')).toBeLessThan(html.indexOf('Blink'));
    expect(html).toContain('Martial Tempo');
    expect(html).toContain('20 / 20');
    expect(html).toContain('data-pj-gema="Lightning Arrow#20#20"');
    expect(html).toContain('Del equipo');
  });

  it('agrupa pasivas por tipo, filtra por búsqueda y prepara nodos para el mapa', () => {
    const todas = pasivasResumenHtml(MUESTRA);
    expect(todas).toContain('Acrobatics');
    expect(todas).toContain('Gathering Winds');
    expect(todas).toContain('Master Fletching');
    expect(todas).toContain('Jewel Socket');

    const filtradas = pasivasResumenHtml(MUESTRA, 'quiver');
    expect(filtradas).toContain('Master Fletching');
    expect(filtradas).not.toContain('Acrobatics');

    const nodos = nodosArbolPersonaje(MUESTRA);
    expect(nodos).toHaveLength(5);
    expect(nodos.find((n) => n.id === 'n1')?.estado).toBe('set');
    expect(nodos.find((n) => n.id === 'k1')?.estado).toBe('igual');
  });

  it('muestra etiqueta y acción de borrado solo en guías importadas', () => {
    const comp = {
      pasivas: { total: 10, iguales: 5, faltan: [], sobran: [], otroSet: [], masAdelante: 0 },
      skills: [],
      equipo: [],
      siguiente: [],
      nivel: 92,
      otraAscendencia: false,
      desconocidas: 0,
    } as unknown as ComparacionGuia;

    const juego = resumenGuiaHtml(comp, { archivo: 'ronarray.build', nombre: 'Ronarray', autor: 'Ronarray', importada: false });
    expect(juego).toContain('Ronarray');
    expect(juego).not.toContain('Importada');

    const imp = resumenGuiaHtml(comp, { archivo: 'importada:dualdarth.build', nombre: 'DualDarth', importada: true });
    expect(imp).toContain('Importada');

    const pob = resumenGuiaHtml(comp, {
      archivo: 'importada:TopCyclone.xml',
      nombre: 'TopCyclone',
      importada: true,
      tipo: 'pob',
      subtitulo: 'Deadeye · Nv. 95',
    });
    expect(pob).toContain('Personaje PoB2');
    expect(pob).toContain('Deadeye · Nv. 95');
  });
});

describe('comparacionVisible', () => {
  it('la prueba activa no queda tapada por un item copiado antes', () => {
    expect(comparacionVisible('copiado', 'prueba', true)).toBe('prueba');
    expect(comparacionVisible('copiado', 'prueba', false)).toBe('copiado');
    expect(comparacionVisible('copiado', null, true)).toBe('copiado');
    expect(comparacionVisible(null, 'prueba', false)).toBe('prueba');
  });
});
