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
      magicos: 35,
      raros: 42,
      rareza: 95,
      dropWaystone: 180,
    });
    expect(mapa.mods).toEqual([
      'Players cannot Regenerate Life, Mana or Energy Shield',
      'Players have -12% to all maximum Resistances',
      'Monsters deal 26% extra Damage as Lightning',
      'Monsters take 35% reduced Extra Damage from Critical Hits',
      'Area contains 18 additional packs of Beasts',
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
      '6 Maps in Range are affected by Breach',
      'Breaches in your Maps contain 1 additional Clasped Hand',
      'Monsters in your Maps have 18% increased Item Rarity',
    ]);
  });

  it('formatea las cifras del mapa en pares cortos legibles', () => {
    const mapa = leerMapa(parsearItem(WAYSTONE_PELIGROSO)!);
    expect(formatearPropiedadesMapa(mapa)).toEqual([
      { etiqueta: 'Tier', valor: 'T15' },
      { etiqueta: 'Pack size', valor: '+28%' },
      { etiqueta: 'Rareza', valor: '+95%' },
      { etiqueta: 'Mágicos', valor: '+35%' },
      { etiqueta: 'Raros', valor: '+42%' },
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
      (id) => id !== 'sin-regeneracion' && id !== 'res-maximas' && id !== 'dano-extra',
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
      { id: 'mov', texto: 'Monster Movement Speed', etiqueta: 'Velocidad', categoria: 'Test', nivel: 'peligro' },
    ];
    const ev = evaluarMapa(mapa, rotos, ['roto', 'mov']);
    expect(ev.veredicto).toBe('evitar');
    expect(ev.peligros).toBe(1);
  });

  it('normaliza mapasPeligro preservando el array vacío y descartando ids desconocidos', () => {
    expect(normalizarMapasPeligro(undefined)).toEqual(idsPeligroPorDefecto());
    expect(normalizarMapasPeligro([])).toEqual([]);
    expect(normalizarMapasPeligro(['reflect', 'inexistente', 'reflect', 'packs-extra', 'menos-frascos'])).toEqual([
      'reflect',
      'menos-frascos',
    ]);
  });
});
