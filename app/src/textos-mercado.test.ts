import { describe, expect, it } from 'vitest';
import { coincideTexto, lineaQueCoincide, ordenarPorCoincidencia, type FilaMercado } from './mercado';
import { Ninja, type PrecioNinja } from './ninja';
import { fichaMercado, lineasBuscables } from './textos-mercado';

const fila = (p: Partial<PrecioNinja>): FilaMercado => ({
  precio: { nombre: '', tipo: 'Currency', valor: 1, enlace: '', ...p }, variantes: 1, fiable: true,
});
const chaos = fila({ nombre: 'Chaos Orb' });
const omen = fila({ nombre: 'Omen of Light', tipo: 'Ritual' });

describe('texto de los items de Mercado', () => {
  it('encuentra la currency por lo que hace y dice qué línea coincide', () => {
    expect(coincideTexto(omen, 'desecrated modifiers')).toBe(true);
    expect(lineaQueCoincide(omen, 'desecrated modifiers')).toContain('Desecrated modifiers');
    expect(coincideTexto(chaos, 'desecrated')).toBe(false);
  });

  it('por el nombre no hace falta explicar la coincidencia', () => {
    expect(lineaQueCoincide(chaos, 'chaos')).toBe('');
  });

  it('no busca por el modo de uso, que se repite en cientos de items', () => {
    expect(fichaMercado(chaos.precio)!.uso).toContain('Right click');
    expect(coincideTexto(chaos, 'right click')).toBe(false);
  });

  it('pone primero lo que coincide por el nombre, sin tocar el resto del orden', () => {
    const hace = fila({ nombre: 'Omen of Light', tipo: 'Ritual' });
    const lleva = fila({ nombre: 'Orb of Annulment' });
    expect(ordenarPorCoincidencia([hace, chaos, lleva], 'annulment').map((f) => f.precio.nombre))
      .toEqual(['Orb of Annulment', 'Omen of Light', 'Chaos Orb']);
  });

  it('saca los mods de un único de poe.ninja, sin marcado y con los posibles aparte', () => {
    const ninja = new Ninja(async () => { throw new Error('sin red'); }, 'X');
    ninja.indexarUnicos('UniqueArmours', { lines: [{
      name: 'Wake', baseType: 'Boots', primaryValue: 1, listingCount: 30, flavourText: 'Run.',
      explicitModifiers: [{ text: '+(10-20)% to all [ElementalDamage|Elemental] [Resistances]' }, { text: 'Legacy of [X|Gold]', optional: true }],
      implicitModifiers: [{ text: 'Implicit' }],
      propertyModifiers: [{ text: '[Armour]: 10' }],
      requirementModifiers: [{ text: 'Level: 64' }, { text: '[Intelligence|Int]: 37' }],
    }] });
    const p = ninja.buscarUnico('Wake')[0];
    expect(fichaMercado(p)).toEqual({
      propiedades: ['Armour: 10'], requisitos: 'Level: 64, Int: 37', implicitos: ['Implicit'],
      efectos: ['+(10-20)% to all Elemental Resistances'], posibles: ['Legacy of Gold'], uso: '', ambientacion: 'Run.',
    });
    expect(lineasBuscables(p)).toContain('Legacy of Gold');
    expect(lineasBuscables(p)).not.toContain('Run.'); // la ambientación se ve, pero no se busca
  });

  it('una tablet sin mods no tiene ficha', () => {
    expect(fichaMercado(fila({ nombre: 'Ritual Tablet', ofertas: 9 }).precio)).toBeUndefined();
  });
});
