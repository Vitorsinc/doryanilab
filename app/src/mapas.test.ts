import { describe, expect, it } from 'vitest';
import { parsearItem } from './item';
import {
  esMapa,
  etiquetaVeredictoMapa,
  evaluarMapa,
  formatearPropiedadesMapa,
  idsPeligroPorDefecto,
  leerMapa,
  normalizarMapasPeligro,
  PATRONES_MAPA_DEFECTO,
  resumenEvaluacionMapa,
  simboloVeredictoMapa,
  type PatronModMapa,
} from './mapas';
import {
  ANILLO_RARO,
  ESPANOL,
  EXALTED,
  PRECURSOR_TABLET,
  WAYSTONE_PELIGROSO,
  WAYSTONE_PRECAUCION,
  WAYSTONE_SEGURO,
} from './test/ejemplos';

describe('esMapa', () => {
  it('reconoce Waystones y Precursor Tablets y descarta otros items', () => {
    expect(esMapa(parsearItem(WAYSTONE_PELIGROSO))).toBe(true);
    expect(esMapa(parsearItem(WAYSTONE_PRECAUCION))).toBe(true);
    expect(esMapa(parsearItem(WAYSTONE_SEGURO))).toBe(true);
    expect(esMapa(parsearItem(PRECURSOR_TABLET))).toBe(true);

    expect(esMapa(parsearItem(ANILLO_RARO))).toBe(false);
    expect(esMapa(parsearItem(EXALTED))).toBe(false);
    expect(esMapa(parsearItem(ESPANOL))).toBe(false);
    expect(esMapa(null)).toBe(false);
  });
});

describe('leerMapa', () => {
  it('extrae tier, propiedades numéricas y mods de un Waystone T15 real', () => {
    const item = parsearItem(WAYSTONE_PELIGROSO)!;
    const mapa = leerMapa(item);

    expect(mapa.tipo).toBe('waystone');
    expect(mapa.tier).toBe(15);
    expect(mapa.cantidadMods).toBe(5);
    expect(mapa.propiedades).toEqual({
      revives: 2,
      packSize: 28,
      rarezaMonstruos: 35,
      efectividad: 42,
      rareza: 95,
      dropWaystone: 180,
    });
    expect(mapa.mods).toEqual([
      'Players have 38% less Recovery Rate of Life and Energy Shield',
      '-4% maximum Player Resistances',
      'Monsters deal 18% of Damage as Extra Lightning',
      'Monsters take 35% reduced Extra Damage from Critical Hits',
      'Area contains 16 additional Abysses',
    ]);
  });

  it('limpia rangos y cabeceras de copia avanzada (Ctrl+Alt+C)', () => {
    const item = parsearItem(WAYSTONE_PRECAUCION)!;
    const mapa = leerMapa(item);

    expect(mapa.tier).toBe(15);
    expect(mapa.propiedades.revives).toBe(3);
    expect(mapa.propiedades.packSize).toBe(22);
    expect(mapa.propiedades.magicos).toBe(30);
    expect(mapa.propiedades.rareza).toBe(72);
    expect(mapa.mods).toEqual([
      'Monsters are Armoured',
      'Players gain 38% reduced Flask Charges',
      'Area contains 15 additional packs of Ezomyte Monsters',
    ]);
  });

  it('lee un Precursor Tablet incluyendo usos e implícito anterior a Item Level', () => {
    const item = parsearItem(PRECURSOR_TABLET)!;
    const mapa = leerMapa(item);

    expect(mapa.tipo).toBe('tablet');
    expect(mapa.tier).toBeUndefined();
    expect(mapa.propiedades).toEqual({ usos: 10 });
    expect(mapa.cantidadMods).toBe(3);
    expect(mapa.mods).toEqual([
      'Adds an Otherworldy Breach to a Map',
      'Breaches in Map have 18% increased Pack Size',
      '15% increased Rarity of Items found in Map',
    ]);
  });

  it('formatea las cifras del mapa en pares cortos legibles', () => {
    const mapa = leerMapa(parsearItem(WAYSTONE_PELIGROSO)!);
    expect(formatearPropiedadesMapa(mapa)).toEqual([
      { etiqueta: 'Tier', valor: 'T15' },
      { etiqueta: 'Pack size', valor: '+28%' },
      { etiqueta: 'Rareza', valor: '+95%' },
      { etiqueta: 'Rareza monstruos', valor: '+35%' },
      { etiqueta: 'Efectividad', valor: '+42%' },
      { etiqueta: 'Waystones', valor: '+180%' },
      { etiqueta: 'Revives', valor: '2' },
    ]);
  });
});

describe('evaluarMapa', () => {
  it('marca «evitar» cuando hay peligros activos, conservando avisos y buenos', () => {
    const mapa = leerMapa(parsearItem(WAYSTONE_PELIGROSO)!);
    const ev = evaluarMapa(mapa);

    expect(ev.veredicto).toBe('evitar');
    expect(etiquetaVeredictoMapa(ev.veredicto)).toBe('Evitar');
    expect(ev.peligros).toBe(3);
    expect(ev.avisos).toBe(1);
    expect(ev.buenos).toBe(1);
    expect(ev.mods.map((m) => m.nivel)).toEqual([
      'peligro',
      'peligro',
      'peligro',
      'aviso',
      'bueno',
    ]);
  });

  it('marca «precaucion» cuando solo hay avisos y buenos (sin peligros)', () => {
    const mapa = leerMapa(parsearItem(WAYSTONE_PRECAUCION)!);
    const ev = evaluarMapa(mapa);

    expect(ev.veredicto).toBe('precaucion');
    expect(etiquetaVeredictoMapa(ev.veredicto)).toBe('Precaución');
    expect(ev.peligros).toBe(0);
    expect(ev.avisos).toBe(2);
    expect(ev.buenos).toBe(1);
    expect(ev.mods.map((m) => m.nivel)).toEqual(['aviso', 'aviso', 'bueno']);
  });

  it('marca «ok» cuando solo hay mods buenos o normales', () => {
    const mapa = leerMapa(parsearItem(WAYSTONE_SEGURO)!);
    const ev = evaluarMapa(mapa);

    expect(ev.veredicto).toBe('ok');
    expect(etiquetaVeredictoMapa(ev.veredicto)).toBe('OK');
    expect(ev.peligros).toBe(0);
    expect(ev.avisos).toBe(0);
    expect(ev.buenos).toBe(1);
    expect(ev.mods.map((m) => m.nivel)).toEqual(['bueno', 'normal', 'normal']);
  });

  it('respeta los patrones elegidos por el usuario: desactivar peligros los ignora y activar avisos los vuelve peligro', () => {
    const mapaPeligroso = leerMapa(parsearItem(WAYSTONE_PELIGROSO)!);
    // Desactivamos los 3 peligros presentes en WAYSTONE_PELIGROSO: queda solo 1 aviso y 1 bueno.
    const sinEsos = idsPeligroPorDefecto().filter(
      (id) => id !== 'menos-recuperacion' && id !== 'res-maximas' && id !== 'dano-extra',
    );
    const evRelajada = evaluarMapa(mapaPeligroso, PATRONES_MAPA_DEFECTO, sinEsos);
    expect(evRelajada.veredicto).toBe('precaucion');
    expect(evRelajada.peligros).toBe(0);
    expect(evRelajada.avisos).toBe(1);
    expect(evRelajada.buenos).toBe(1);

    // En WAYSTONE_PRECAUCION, si el usuario marca «menos-frascos» como mod a evitar, pasa a «evitar».
    const mapaPrec = leerMapa(parsearItem(WAYSTONE_PRECAUCION)!);
    const evEstricto = evaluarMapa(mapaPrec, PATRONES_MAPA_DEFECTO, [...idsPeligroPorDefecto(), 'menos-frascos']);
    expect(evEstricto.veredicto).toBe('evitar');
    expect(evEstricto.peligros).toBe(1);
    expect(evEstricto.avisos).toBe(1);
  });

  it('tolera expresiones regulares inválidas en patrones personalizados sin lanzar errores', () => {
    const mapa = leerMapa(parsearItem(WAYSTONE_SEGURO)!);
    const rotos: PatronModMapa[] = [
      { id: 'roto', texto: '[unclosed', etiqueta: 'Roto', categoria: 'Test', nivel: 'peligro' },
      { id: 'mov', texto: 'Stun Buildup', etiqueta: 'Aturdimiento', categoria: 'Test', nivel: 'peligro' },
    ];
    const ev = evaluarMapa(mapa, rotos, ['roto', 'mov']);
    expect(ev.veredicto).toBe('evitar');
    expect(ev.peligros).toBe(1);
  });

  it('normaliza mapasPeligro preservando el array vacío y descartando ids desconocidos', () => {
    expect(normalizarMapasPeligro(undefined)).toEqual(idsPeligroPorDefecto());
    expect(normalizarMapasPeligro([])).toEqual([]);
    expect(normalizarMapasPeligro(['maldicion', 'reflect', 'sin-regeneracion', 'maldicion', 'packs-extra', 'menos-frascos'])).toEqual([
      'maldicion',
      'menos-frascos',
    ]);
  });
});

// Todos los mods negativos que pueden salir hoy en un Waystone de PoE2 (RePoE, poe2/mods.json: prefijos y sufijos con
// peso > 0 y los profanados de Abyss), con un valor de ejemplo.
const MODS_WAYSTONE_POE2 = [
  '-4% maximum Player Resistances',
  'Monster Damage Penetrates 13% Elemental Resistances',
  'Monsters deal 17% of Damage as Extra Chaos',
  'Monsters deal 17% of Damage as Extra Cold',
  'Monsters deal 17% of Damage as Extra Fire',
  'Monsters deal 17% of Damage as Extra Lightning',
  'Monsters have 200% increased Critical Hit Chance',
  'Monsters have +30% Critical Damage Bonus',
  'Players have 38% less Recovery Rate of Life and Energy Shield',
  'Players are periodically Cursed with Elemental Weakness',
  'Players are periodically Cursed with Enfeeble',
  'Players are periodically Cursed with Temporal Chains',
  '25% increased Monster Damage',
  'Monsters have 12% increased Attack, Cast and Movement Speed',
  'Players have 28% less Cooldown Recovery Rate',
  'Players gain 38% reduced Flask Charges',
  'Area has patches of Chilled Ground',
  'Area has patches of Ignited Ground',
  'Area has patches of Shocked Ground',
  'Area has patches of Mana Siphoning Ground',
  'Monsters take 35% reduced Extra Damage from Critical Hits',
  'Monsters are Armoured',
  'Monsters are Evasive',
  'Players are Marked for Death for 10 seconds',
  'Players and their Minions deal no damage for 3 out of every 10 seconds',
  "Players have 3% less Movement and Skill Speed for each time they've used a Skill Recently",
  'Monsters inflict 1 Grasping Vine on Hit',
  'Natural Rare Monsters in Area Eat the Souls of slain Monsters in their Presence',
  '30% more Monster Life',
  'Monsters gain 25% of maximum Life as Extra maximum Energy Shield',
  '+30% Monster Elemental Resistances',
  '30% less effect of Curses on Monsters',
  'Monsters have 50% increased Ailment Threshold',
  'Monsters have 50% increased Stun Threshold',
  'Monster have 70% increased Elemental Ailment Application',
  'Monsters have 35% chance to Poison on Hit',
  'Monsters have 35% chance to inflict Bleeding on Hit',
  'Monsters Break Armour equal to 25% of Physical Damage dealt',
  'Monsters have 35% increased Stun Buildup',
  'Monsters have 35% increased Accuracy Rating',
];

describe('lista de mods a evitar', () => {
  const evitables = PATRONES_MAPA_DEFECTO.filter((p) => p.nivel !== 'bueno');
  const buenos = PATRONES_MAPA_DEFECTO.filter((p) => p.nivel === 'bueno');
  const casa = (p: PatronModMapa, mod: string) => new RegExp(p.texto, 'i').test(mod);

  it('cada mod negativo de PoE2 tiene exactamente un patrón y ninguno pasa por bueno', () => {
    for (const mod of MODS_WAYSTONE_POE2) {
      expect(evitables.filter((p) => casa(p, mod)).map((p) => p.id), mod).toHaveLength(1);
      expect(buenos.filter((p) => casa(p, mod)), mod).toHaveLength(0);
    }
  });

  it('no hay patrones sin un mod real de PoE2 detrás', () => {
    for (const p of evitables) expect(MODS_WAYSTONE_POE2.some((mod) => casa(p, mod)), p.id).toBe(true);
  });

  it('los opcionales solo cuentan si se marcan', () => {
    const mapa = leerMapa(parsearItem(WAYSTONE_SEGURO)!);
    expect(evaluarMapa(mapa).veredicto).toBe('ok');
    expect(evaluarMapa(mapa, PATRONES_MAPA_DEFECTO, ['aturdimiento']).veredicto).toBe('evitar');
  });
});

describe('sin identificar, símbolo y resumen', () => {
  const sinIdentificar = () => ({ ...parsearItem(WAYSTONE_SEGURO)!, sinIdentificar: true, mods: [], texto: 'Item Class: Waystones' });

  it('un mapa sin identificar no sale como OK', () => {
    const mapa = leerMapa(sinIdentificar());
    expect(mapa.sinIdentificar).toBe(true);
    expect(evaluarMapa(mapa).veredicto).toBe('sin-identificar');
    expect(leerMapa(parsearItem(WAYSTONE_SEGURO)!)).not.toHaveProperty('sinIdentificar');
  });

  it('un peligro visible pesa más que estar sin identificar', () => {
    const mapa = { ...leerMapa(sinIdentificar()), mods: ['Monsters deal 17% of Damage as Extra Lightning'] };
    expect(evaluarMapa(mapa).veredicto).toBe('evitar');
  });

  it('cada veredicto tiene símbolo', () => {
    expect((['evitar', 'precaucion', 'ok', 'sin-identificar'] as const).map(simboloVeredictoMapa)).toEqual(['✕', '!', '✓', '?']);
  });

  it('resume en singular y plural y calla si no hay nada', () => {
    expect(resumenEvaluacionMapa({ peligros: 3, avisos: 1, buenos: 1 })).toBe('3 peligros · 1 aviso · 1 bueno');
    expect(resumenEvaluacionMapa({ peligros: 0, avisos: 2, buenos: 0 })).toBe('2 avisos');
    expect(resumenEvaluacionMapa({ peligros: 0, avisos: 0, buenos: 0 })).toBe('');
  });
});
