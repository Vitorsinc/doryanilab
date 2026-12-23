import { describe, expect, it } from 'vitest';
import { medidaHtml } from './desplegables';

describe('medidaHtml', () => {
  it('lleva todas las opciones, escapadas y ocultas a los lectores de pantalla', () => {
    const html = medidaHtml(['1 hora', '<b>']);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<span>1 hora</span><span>&#60;b&#62;</span>');
  });
});
