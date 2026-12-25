import { describe, expect, it } from 'vitest';
import { precioCortoHtml } from './origen-precio';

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
