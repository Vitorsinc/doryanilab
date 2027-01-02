import { describe, expect, it } from 'vitest';
import { Divisas } from './ninja';
import { precioCortoHtml, precioResumenHtml } from './origen-precio';

describe('precioResumenHtml', () => {
  const divisas = new Divisas();
  divisas.primaria = 'divine';
  divisas.tasas = new Map([['divine', 1]]);
  const base = { valores: [2, 4, 9], minimo: 2, estimado: 4, confianza: 'media' as const, apartados: 0, moneda: 'divine' };

  it('comparando con parecidos enseña el rango probable y no la oferta más barata', () => {
    const html = precioResumenHtml({ ...base, comparadas: true, rango: [3, 5] }, divisas);
    expect(html).toContain('3 – 5 div');
    expect(html).not.toContain('≥');
  });

  it('sin comparar, la más barata como siempre', () => {
    expect(precioResumenHtml(base, divisas)).toContain('≥ 2');
  });
});

describe('precioCortoHtml', () => {
  it('no repite la moneda del mínimo y deja el equivalente en la ayuda', () => {
    const html = precioCortoHtml({ texto: '4 chaos', equivale: '51,1 ex' }, '2 chaos');
    expect(html).toContain('<b title="≈ 51,1 ex">4 chaos</b>');
    expect(html).toContain('>≥ 2</span>');
    expect(html).toContain('2 chaos"');
  });

  it('con otra moneda la dice, y con el mismo precio no pone mínimo', () => {
    expect(precioCortoHtml({ texto: '1,2 div' }, '90 ex')).toContain('≥ 90 ex');
    expect(precioCortoHtml({ texto: '4 div' }, '4 div')).toBe('<b>4 div</b>');
  });
});
