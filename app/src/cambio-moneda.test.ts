import { describe, expect, it } from 'vitest';
import { textoVentana } from './grafico';
import { Ninja } from './ninja';

/** Una liga donde, en 7 días, el exalted pierde un 20 % frente a divine y el chaos un 50 %. */
function crear(): Ninja {
  const n = new Ninja(async () => ({ estado: 404, cuerpo: null, cache: false }), 'Liga');
  const plana = (cambio: number) => [cambio, cambio, cambio, cambio, cambio, cambio, cambio];
  const linea = (id: string, primaryValue: number, maxVolumeCurrency: string, cambio: number) =>
    ({ id, primaryValue, maxVolumeCurrency, volumePrimaryValue: 50, sparkline: { totalChange: cambio, data: plana(cambio) } });
  n.indexarExchange('Currency', {
    core: { primary: 'divine', secondary: 'chaos', rates: { exalted: 300, chaos: 25 } },
    items: [['divine', 'Divine Orb'], ['exalted', 'Exalted Orb'], ['chaos', 'Chaos Orb'], ['a', 'Caro en chaos'], ['b', 'Barato en chaos'], ['c', 'Barato en ex']]
      .map(([id, name]) => ({ id, name })),
    lines: [
      linea('divine', 1, 'chaos', 100), linea('exalted', 1 / 300, 'divine', -20), linea('chaos', 0.04, 'divine', -50),
      linea('a', 3, 'chaos', 60), linea('b', 0.5, 'chaos', 60), linea('c', 0.5, 'exalted', 30),
    ],
  });
  return n;
}

describe('cambio en la moneda del precio', () => {
  const cambio = (n: Ninja, nombre: string) => [Math.round(n.buscarExchange(nombre)!.serie!.cambio), n.buscarExchange(nombre)!.serie!.moneda];

  it('pasa el de poe.ninja, medido en su pareja con más volumen, a la moneda en la que se ve el precio', () => {
    const n = crear();
    expect(cambio(n, 'Caro en chaos')).toEqual([-20, 'divine']); // 1,6 × 0,5
    expect(cambio(n, 'Barato en chaos')).toEqual([0, 'exalted']); // 1,6 × 0,5 / 0,8
    expect(cambio(n, 'Barato en ex')).toEqual([30, 'exalted']);
  });

  it('ninguna divisa se mide en sí misma', () => {
    const n = crear();
    expect(cambio(n, 'Divine Orb')).toEqual([25, 'exalted']);
    expect(cambio(n, 'Exalted Orb')).toEqual([-20, 'divine']);
    expect(Math.round(n.divisas.serieEn(n.buscarExchange('Divine Orb')!, 'chaos')!.cambio)).toBe(100);
  });

  it('los únicos vienen en divine y son 6 días; los baratos se pasan a exalted', () => {
    const n = crear();
    const sparkLine = { totalChange: 10, data: [0, 10, 10, 10, 10, 10, 10] };
    n.indexarUnicos('UniqueArmours', { lines: [
      { name: 'Caro', baseType: 'X', primaryValue: 2, listingCount: 50, sparkLine },
      { name: 'Barato', baseType: 'X', primaryValue: 0.1, listingCount: 50, sparkLine },
    ] });
    const caro = n.buscarUnico('Caro')[0].serie!;
    expect([Math.round(caro.cambio), caro.moneda, caro.dias]).toEqual([10, 'divine', 6]);
    expect(n.buscarUnico('Barato')[0].serie).toMatchObject({ moneda: 'exalted', dias: 6 });
    expect(textoVentana(caro, n.divisas.nombres)).toBe('Cambio en 6 días, medido en Divine Orb');
  });

  it('un item nuevo solo cuenta los días que tiene', () => {
    const n = crear();
    n.indexarExchange('Essences', { items: [{ id: 'e', name: 'Nueva' }], lines: [
      { id: 'e', primaryValue: 2, maxVolumeCurrency: 'divine', sparkline: { totalChange: 5, data: [null, null, null, null, null, 0, 5] } },
    ] });
    expect(n.buscarExchange('Nueva')!.serie).toMatchObject({ dias: 1, moneda: 'divine' });
  });
});
