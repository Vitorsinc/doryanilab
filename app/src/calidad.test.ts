import { describe, expect, it } from 'vitest';
import { modsDeBase } from './bases';
import { emparejarMods } from './crafteo';
import { parsearItem, subirValor } from './item';
import { marcarPorPeso } from './pesos';
import { ANILLO_CALIDAD } from './test/ejemplos';
import { Trade } from './trade';

describe('mods aumentados por la calidad (catalizadores)', () => {
  const item = parsearItem(ANILLO_CALIDAD)!;

  it('muestra los valores que se ven en el juego y no toca los demás', () => {
    expect(item.mods.map((m) => m.texto)).toEqual([
      '+20% to Maximum Quality',
      'Adds 5 to 98 Lightning damage to Attacks',
      'Adds 33 to 51 Cold damage to Attacks',
      '28% increased Lightning Damage',
      '+19 to Dexterity',
      '+16% to all Elemental Resistances',
      '+38% to Lightning Resistance',
    ]);
    expect(item.mods[1]).toMatchObject({ valores: [5, 98], aumento: 40, textoBase: 'Adds 4 to 70 Lightning damage to Attacks', tier: 1, afijo: 'prefix' });
    expect(item.mods[3].aumento).toBeUndefined();
  });

  it('no aumenta los valores fijos («Unscalable Value») y conserva los decimales', () => {
    const t = ANILLO_CALIDAD.replace('70(60-71) Lightning damage to Attacks', '70(60-71) Lightning damage to Attacks — Unscalable Value');
    expect(parsearItem(t)!.mods[1].texto).toBe('Adds 4 to 70 Lightning damage to Attacks');
    expect(subirValor(1.55, 20)).toBe(1.86);
    expect(subirValor(100, 10)).toBe(110);
  });

  it('el trade busca con el valor real', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({ result: [{ id: 'explicit', entries: [{ id: 'explicit.rayo', text: 'Adds # to # Lightning damage to Attacks', type: 'explicit' }] }] });
    expect(t.filtros(item, 0)[1].min).toBe(51.5);
  });

  it('con tolerancia > 0 el mínimo baja: valor × (1 − t) redondeado a la baja', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({ result: [{ id: 'explicit', entries: [{ id: 'explicit.rayo', text: 'Adds # to # Lightning damage to Attacks', type: 'explicit' }] }] });
    expect(t.filtros(item, 0.2)[1].min).toBe(Math.floor(51.5 * 0.8));
    expect(t.filtros(item, 0.3)[1].minBase).toBe(Math.floor(51.5 * 0.7));
  });

  it('los tiers y la puntuación usan la tirada base', async () => {
    const { pool } = (await modsDeBase(item))!;
    const emp = emparejarMods(item, pool);
    const frio = emp.find((e) => e.mod.texto.includes('Cold damage'))!;
    expect(frio.modPob?.lineas[0]).toContain('(21-24) to (32-37)');
    expect(frio.rangos).toEqual([{ min: 29, max: 33 }, { min: 44, max: 51 }]);
    const sinCalidad = parsearItem(ANILLO_CALIDAD.replace(/ — 40% Increased/g, ''))!;
    const puntos = (it: typeof item) => marcarPorPeso(it.mods.map((mod) => ({ mod, statId: 'x', activo: true })), it, pool).map((f) => f.puntuacion);
    expect(puntos(item)).toEqual(puntos(sinCalidad));
  });
});
