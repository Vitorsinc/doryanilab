import { describe, expect, it } from 'vitest';
import type { ComparacionPieza, ComparacionSkill } from '../comparar-guia';
import { cambioPieza, cambioSkill, resultadoHtml } from './cambios-guia';

const texto = (h: string) => h.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const gema = (nombre: string) => ({ id: nombre, nombre });

describe('cambios de la Guía', () => {
  const skill: ComparacionSkill = { nombre: 'Cyclone', orden: 0, grupo: 2, estado: 'distinta', faltan: [gema('A')], sobran: [gema('B')], cambian: [{ mio: gema('C I'), guia: gema('C II') }] };

  it('junta los supports de una skill o los separa', () => {
    expect(cambioSkill(skill)).toEqual({ grupo: 2, skill: 'Cyclone', poner_gemas: ['A', 'C II'], quitar_gemas: ['B', 'C I'] });
    expect(cambioSkill(skill, { de: gema('B') })).toEqual({ grupo: 2, skill: 'Cyclone', poner_gemas: [], quitar_gemas: ['B'] });
  });

  it('calcula la pieza en el hueco donde está la que sustituye', () => {
    const p: ComparacionPieza = { hueco: 'Ring 1', base: 'Topaz Ring', mods: [{ texto: '+30 to maximum Life', estado: 'falta' }], notas: [], puesta: { hueco: 'Ring 2' } };
    expect(cambioPieza(p)).toEqual({ hueco: 'Ring 2', base: 'Topaz Ring', mods: ['+30 to maximum Life'], faltan: ['+30 to maximum Life'], quitar: [] });
    expect(cambioPieza({ ...p, mods: [{ texto: 'a', estado: 'igual' }, { texto: 'b', estado: 'menos', mio: 'x + y' }] })).toMatchObject({ mods: ['a', 'b'], faltan: ['b'], quitar: ['x', 'y'] });
    expect(cambioPieza({ ...p, mods: [{ texto: 'x', estado: 'igual' }] })).toBeNull();
    expect(cambioPieza({ ...p, hueco: 'Flask 1' })).toBeNull();
    expect(cambioPieza({ ...p, unico: 'X', tengo: true })).toBeNull();
  });

  it('enseña solo lo que cambia, con su símbolo', () => {
    const c = cambioSkill(skill);
    const base = { CombinedDPS: 1000, TotalEHP: 500 };
    expect(texto(resultadoHtml({ base, despues: { CombinedDPS: 1100, TotalEHP: 500 } }, c))).toMatch(/^\|▲\|DPS \+10[,.]0 %\|$/);
    expect(texto(resultadoHtml({ base, despues: { CombinedDPS: 1100, TotalEHP: 400 } }, c))).toMatch(/^\|±\|DPS \+10[,.]0 %\|EHP −20[,.]0 %\|$/);
    expect(texto(resultadoHtml({ base, despues: base }, c))).toBe('|=|');
    expect(resultadoHtml({}, c)).toBe('');
  });

  it('da el DPS de la skill cuando a la principal no le afecta', () => {
    const base = { CombinedDPS: 1000, TotalEHP: 500 };
    expect(texto(resultadoHtml({ base, despues: base, propio: { antes: 200, despues: 100 } }, cambioSkill(skill)))).toMatch(/^\|▼\|DPS de Cyclone −50[,.]0 %\|$/);
    expect(texto(resultadoHtml({ base, despues: base, propio: { despues: 300 } }, cambioSkill(skill)))).toBe('|Cyclone hace 300 de DPS|');
  });
});
