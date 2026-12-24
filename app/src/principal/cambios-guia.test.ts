import { describe, expect, it } from 'vitest';
import type { ComparacionPieza, ComparacionSkill } from '../comparar-guia';
import { cambioPieza, cambioSkill, resultadoHtml } from './cambios-guia';
import { frentePiezaHtml } from './guia-vista';

const texto = (h: string) => h.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const gema = (nombre: string) => ({ id: nombre, nombre });

describe('una pieza de la guía frente a la que se lleva', () => {
  const p: ComparacionPieza = {
    hueco: 'Gloves', base: 'Stocky Mitts', mods: [{ texto: '+100 to maximum Life', estado: 'menos' }], notas: [],
    puesta: { hueco: 'Gloves', nombre: 'Oblivion Fist', mods: ['+10 to Armour', '+80 to maximum Life', '+30 to Dexterity'], implicitos: 1, propiedades: [{ etiqueta: 'Armour', valor: '200' }] },
  };

  it('enseña lo que sube y los mods que se pierden', () => {
    const t = texto(frentePiezaHtml(p));
    expect(t).toContain('+100 to maximum Life |(+20)|');
    expect(t).toContain('+30 to Dexterity| |(−30)|');
    expect(t).not.toContain('to Armour'); // las runas y los implícitos no se saben hasta que PoB2 monta la pieza
  });

  it('con la pieza montada por PoB2, también las propiedades', () => {
    const t = texto(frentePiezaHtml(p, { base: 'Titan Mitts', mods: ['+10 to Armour', '+100 to maximum Life'], implicitos: 1, propiedades: [{ etiqueta: 'Armour', valor: '150' }] }));
    expect(t).toContain('Armour:| 150 |(−50)|');
    expect(t).not.toContain('+10 to Armour |(');
  });
});

describe('cambios de la Guía', () => {
  const skill: ComparacionSkill = { nombre: 'Cyclone', orden: 0, grupo: 2, estado: 'distinta', faltan: [gema('A')], sobran: [gema('B')], cambian: [{ mio: gema('C I'), guia: gema('C II') }] };

  it('junta los supports de una skill o los separa', () => {
    expect(cambioSkill(skill)).toEqual({ grupo: 2, skill: 'Cyclone', poner_gemas: ['A', 'C II'], quitar_gemas: ['B', 'C I'] });
    expect(cambioSkill(skill, { de: gema('B') })).toEqual({ grupo: 2, skill: 'Cyclone', poner_gemas: [], quitar_gemas: ['B'] });
  });

  it('calcula la pieza en el hueco donde está la que sustituye', () => {
    const p: ComparacionPieza = { hueco: 'Ring 1', base: 'Topaz Ring', mods: [{ texto: '+30 to maximum Life', estado: 'falta' }], notas: [], puesta: { hueco: 'Ring 2' } };
    expect(cambioPieza(p)).toEqual({ hueco: 'Ring 2', base: 'Topaz Ring', mods: ['+30 to maximum Life'] });
    expect(cambioPieza({ ...p, mods: [] })).toBeNull();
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
