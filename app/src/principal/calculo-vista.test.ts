import { describe, expect, it } from 'vitest';
import { conConfig, conHabilidad, hayCambios, nombreEnemigo, renderCalculo, type OpcionesCalculo } from './calculo-vista';

const base = (cambios: Partial<OpcionesCalculo> = {}): OpcionesCalculo => ({
  habilidades: [{ clave: 'Slash#1', nombre: 'Charged Slash', dps: 9394 }, { clave: 'Cyclone#1', nombre: 'Cyclone', dps: 22563 }],
  habilidad: 'Slash#1',
  config: [
    { var: 'enemyIsBoss', valor: 'Pinnacle', original: 'Pinnacle', visible: true },
    { var: 'multiplierRage', valor: 30, original: 30, visible: true },
    { var: 'conditionCritRecently', valor: true, original: true, visible: true },
    { var: 'conditionLowLife', valor: false, original: false, visible: false },
  ],
  otras: ['Disable EHP <gain>'],
  original: { habilidad: 'Slash#1', nombre: 'Charged Slash', stats: { CombinedDPS: 9394, TotalEHP: 5658 } },
  stats: { CombinedDPS: 9394, TotalEHP: 5658 },
  ajustes: {},
  ...cambios,
});

describe('ajustes de cálculo', () => {
  it('guarda solo lo que cambia respecto a la build', () => {
    const o = base();
    expect(conConfig(o, 'enemyIsBoss', 'None')).toEqual({ config: { enemyIsBoss: 'None' } });
    const cambiado = base({ ajustes: { config: { enemyIsBoss: 'None', conditionCritRecently: false } } });
    expect(conConfig(cambiado, 'conditionCritRecently', true)).toEqual({ config: { enemyIsBoss: 'None' } });
    expect(hayCambios(conConfig(base({ ajustes: { config: { multiplierRage: 0 } } }), 'multiplierRage', 30))).toBe(false);
  });

  it('cambia la habilidad y vuelve a la de la build sin perder lo demás', () => {
    const con = conHabilidad(base({ ajustes: { config: { multiplierRage: 0 } } }), 'Cyclone#1');
    expect(con).toEqual({ habilidad: 'Cyclone#1', nombre: 'Cyclone', config: { multiplierRage: 0 } });
    expect(conHabilidad(base({ ajustes: con }), '')).toEqual({ config: { multiplierRage: 0 } });
  });
});

describe('renderCalculo', () => {
  it('enseña lo que viene al caso y escapa los textos de PoB2', () => {
    const html = renderCalculo(base());
    expect(html).toContain('Charged Slash (la de la build)');
    expect(html).toContain('Cyclone · 22.563 DPS');
    expect(html).toContain('data-calculo-chip="conditionCritRecently" aria-pressed="true"');
    expect(html).not.toContain('conditionLowLife');
    expect(html).not.toContain('<gain>');
    expect(html).toContain('data-calculo-restaurar disabled');
  });

  it('compara con las cifras de la build solo si se ha cambiado algo', () => {
    expect(renderCalculo(base())).not.toContain('en la build, 9394');
    const html = renderCalculo(base({ ajustes: { habilidad: 'Cyclone#1' }, stats: { CombinedDPS: 22563, TotalEHP: 5658 } }));
    expect(html).toMatch(/22\.563<\/strong> <span class="c-muted">\(en la build, 9394\)/);
    expect(html).toContain('value="Cyclone#1" selected');
  });

  it('avisa si la build ya no tiene la habilidad elegida', () => {
    const html = renderCalculo(base({ ajustes: { habilidad: 'Leap#1', nombre: 'Leap Slam' }, perdida: true }));
    expect(html).toContain('La build ya no tiene Leap Slam');
    expect(html).not.toContain(' disabled');
  });

  it('nombra el enemigo', () => {
    expect(nombreEnemigo('Pinnacle')).toBe('Jefe Pinnacle');
    expect(nombreEnemigo(undefined)).toBe('');
  });
});
