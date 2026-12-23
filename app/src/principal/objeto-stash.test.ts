import { describe, expect, it } from 'vitest';
import { buscarObjetos, objetosParaHueco } from './objeto-stash';

const o = (nombre: string, tipo: string) => ({ nombre, tipo });
const TODOS = [
  o('Uncut Skill Gem (Level 10)', 'UncutGems'), o('Uncut Skill Gem (Level 9)', 'UncutGems'), o("Rakiata's Flow", 'LineageSupportGems'),
  o('Exalted Orb', 'Currency'), o('Vaal Siphoner', 'Currency'), o('Bloodvial of Eldra', 'Forgemarks'),
  o('Breachstone', 'Fragments'), o('Breachlord Sac', 'Fragments'), o('Origin Cradle', 'Fragments'),
];
const nombres = (l: { nombre: string }[]) => l.map((x) => x.nombre);

describe('objetos que pueden ir en un hueco del stash', () => {
  it('en uno libre van los que no tienen hueco propio, con las gemas al final', () => {
    expect(nombres(objetosParaHueco('currency', '157,823', TODOS))).toEqual([
      'Bloodvial of Eldra', 'Origin Cradle', 'Vaal Siphoner', 'Uncut Skill Gem (Level 9)', 'Uncut Skill Gem (Level 10)', "Rakiata's Flow",
    ]);
  });
  it('en uno de una pestaña concreta, solo los de sus tipos', () => {
    expect(nombres(objetosParaHueco('fragments', '618,351', TODOS))).toEqual(['Breachlord Sac', 'Origin Cradle']);
  });
  it('al escribir busca también entre los demás, detrás de los del hueco', () => {
    const delHueco = objetosParaHueco('currency', '157,823', TODOS);
    expect(nombres(buscarObjetos('', delHueco, TODOS))).toEqual(nombres(delHueco));
    expect(nombres(buscarObjetos('or', delHueco, TODOS))).toEqual(['Origin Cradle', 'Exalted Orb', 'Breachlord Sac']);
    expect(nombres(buscarObjetos('gem 10', delHueco, TODOS))).toEqual(['Uncut Skill Gem (Level 10)']);
    expect(buscarObjetos('nada de esto', delHueco, TODOS)).toEqual([]);
  });
});
