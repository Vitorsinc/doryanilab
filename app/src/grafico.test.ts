import { describe, expect, it } from 'vitest';
import { extraerSerie, formatearCambio, preciosDeSerie, puntosPolilinea, svgSparkline, tendencia } from './grafico';
import { Ninja } from './ninja';

describe('extraerSerie', () => {
  it('lee sparkline de exchange (estructura real de poe.ninja)', () => {
    const s = extraerSerie({ id: 'chance', primaryValue: 0.04, sparkline: { totalChange: 0.17, data: [0, 109.5, 353.9, 98.39, 365.4, 63.84, 0.17] } });
    expect(s?.datos).toHaveLength(7);
    expect(s?.cambio).toBe(0.17);
  });
  it('lee sparkLine (L mayúscula) de los únicos', () => {
    expect(extraerSerie({ sparkLine: { totalChange: 257.1, data: [0, 59.7, 105.4] } })?.cambio).toBe(257.1);
  });
  it('tolera que falte, sea null o traiga huecos', () => {
    expect(extraerSerie({})).toBeUndefined();
    expect(extraerSerie(null)).toBeUndefined();
    expect(extraerSerie({ sparkline: { data: [1] } })).toBeUndefined();
    const s = extraerSerie({ sparkline: { data: [0, null, 5, 8] } });
    expect(s?.datos).toEqual([0, 5, 8]);
    expect(s?.cambio).toBe(8);
  });
  it('queda en PrecioNinja al indexar', () => {
    const n = new Ninja(async () => ({ estado: 404, cuerpo: null, cache: false }), 'Liga');
    n.indexarExchange('Currency', { items: [{ id: 'chance', name: 'Orb of Chance' }], lines: [{ id: 'chance', primaryValue: 0.04, sparkline: { totalChange: -5, data: [0, -2, -5] } }] });
    expect(n.buscarExchange('Orb of Chance')?.serie?.cambio).toBe(-5);
  });
});

describe('puntosPolilinea', () => {
  it('serie vacía -> cadena vacía', () => expect(puntosPolilinea([], 100, 20)).toBe(''));
  it('normaliza min-max: el mayor arriba y el menor abajo', () => {
    expect(puntosPolilinea([0, 10], 100, 22, 2)).toBe('2,20 98,2');
  });
  it('serie plana y un solo punto -> línea horizontal en el medio', () => {
    expect(puntosPolilinea([5, 5, 5], 100, 20, 0)).toBe('0,10 50,10 100,10');
    expect(puntosPolilinea([3], 100, 20, 2)).toBe('2,10 98,10');
  });
});

describe('formato', () => {
  it('tendencia y cambio', () => {
    expect(tendencia(3)).toBe('sube');
    expect(tendencia(-3)).toBe('baja');
    expect(tendencia(0)).toBe('igual');
    expect(formatearCambio(12.34)).toBe('+12,3 %');
    expect(formatearCambio(-4.5)).toBe('-4,5 %');
  });
  it('precios relativos terminan en el precio actual', () => {
    const p = preciosDeSerie({ datos: [0, 50, 100], cambio: 100 }, 2);
    expect(p).toEqual([1, 1.5, 2]);
  });
  it('svg incluye polilínea y tooltip escapado', () => {
    const svg = svgSparkline({ datos: [0, 2, 1], cambio: -1 }, 'a<b');
    expect(svg).toContain('<polyline');
    expect(svg).toContain('class="spark baja"');
    expect(svg).toContain('<title>a&lt;b</title>');
  });
});
