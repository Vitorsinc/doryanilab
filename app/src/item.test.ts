import { describe, expect, it } from 'vitest';
import { esTextoDePoe, parsearItem, plantillaMod, valorMod } from './item';
import { ANILLO_AVANZADO, ANILLO_RARO, ESPANOL, EXALTED, UNICO } from './test/ejemplos';

describe('parsearItem', () => {
  it('lee la cabecera y los mods de un raro', () => {
    const it_ = parsearItem(ANILLO_RARO)!;
    expect(it_).toMatchObject({ idioma: 'en', clase: 'Rings', rareza: 'Rare', nombre: 'Gale Band', base: 'Sapphire Ring', nivelItem: 75, corrupto: true });
    expect(it_.mods.map((m) => [m.tipo, m.texto])).toEqual([
      ['implicit', '+20% to Cold Resistance'],
      ['explicit', '+52 to maximum Life'],
      ['explicit', '+15% to Fire Resistance'],
      ['explicit', 'Adds 3 to 7 Physical Damage to Attacks'],
      ['explicit', '10% reduced Mana Cost of Skills'],
    ]);
  });

  it('acepta finales de línea de Windows', () => {
    expect(parsearItem(ANILLO_RARO.replace(/\n/g, '\r\n'))!.mods).toHaveLength(5);
  });

  it('entiende la copia avanzada (tiers y rangos)', () => {
    const it_ = parsearItem(ANILLO_AVANZADO)!;
    expect(it_.mods.map((m) => [m.texto, m.tier, m.afijo])).toEqual([
      ['+20% to Cold Resistance', undefined, undefined],
      ['+52 to maximum Life', 7, 'prefix'],
      ['+15% to Fire Resistance', 5, 'suffix'],
    ]);
  });

  it('lee currency con cantidad', () => {
    expect(parsearItem(EXALTED)).toMatchObject({ rareza: 'Currency', nombre: 'Exalted Orb', base: 'Exalted Orb', cantidad: 1234, mods: [] });
  });

  it('lee únicos', () => {
    expect(parsearItem(UNICO)).toMatchObject({ rareza: 'Unique', nombre: 'Tabula Rasa', base: 'Simple Robe' });
  });

  it('reconoce un cliente en otro idioma', () => {
    expect(parsearItem(ESPANOL)?.idioma).toBe('otro');
    expect(esTextoDePoe(ESPANOL)).toBe(true);
  });

  it('ignora texto que no es de PoE', () => {
    expect(parsearItem('hola mundo')).toBeNull();
  });
});

describe('plantillas', () => {
  it('cambia números por #', () => {
    expect(plantillaMod('Adds 3 to 7 Physical Damage to Attacks')).toBe('Adds # to # Physical Damage to Attacks');
    expect(plantillaMod('+15% to Fire Resistance')).toBe('+#% to Fire Resistance');
  });
  it('usa la media en los rangos de daño', () => {
    expect(valorMod({ texto: 'Adds 3 to 7 Physical Damage to Attacks', tipo: 'explicit', valores: [3, 7] })).toBe(5);
  });
});
