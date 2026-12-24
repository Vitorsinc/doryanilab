import { describe, expect, it } from 'vitest';
import type { ComparacionPieza } from '../comparar-guia';
import { coloresPob, fichaGemaHtml, fichaPiezaHtml } from './fichas-guia';

describe('fichas de la Guía', () => {
  it('convierte los colores de PoB2 y escapa el texto', () => {
    expect(coloresPob('   ^x6F9A98Level: ^7^x8888FF25')).toBe('<span style="color:#6F9A98">Level: </span><span style="color:#8888FF">25</span>');
    expect(coloresPob('^7a <b>')).toBe('a &#60;b&#62;');
  });

  it('pone el nombre y el tipo de la gema en la cabecera, sin separadores sueltos', () => {
    const html = fichaGemaHtml('X', ['^x74CABF    Rapid Attacks II', '^x6F9A98  Support', '', '^7Attack', '', '^7Efecto', '']);
    expect(html).toContain('<strong>Rapid Attacks II</strong><span>Support</span>');
    expect(html.match(/<hr>/g)).toHaveLength(1);
    expect(fichaGemaHtml('Cyclone', undefined)).toContain('<strong>Cyclone</strong>');
  });

  it('enseña lo que pide la guía junto a lo que se lleva', () => {
    const p: ComparacionPieza = {
      hueco: 'Boots', base: 'Iron Greaves', mods: [{ texto: '+100 to maximum Life', estado: 'falta' }], notas: ['nota'],
      puesta: { hueco: 'Boots', nombre: 'Dusk Trail', base: 'Stone Greaves', rareza: 'RARE', mods: ['implícito', 'explícito', '+80 to maximum Life'], implicitos: 1 },
    };
    const html = fichaPiezaHtml(p, undefined, () => undefined);
    expect(html).toMatch(/\+100 to maximum Life <span class="cmp-delta sube"[^>]*>\(\+20\)/);
    expect(html).toContain('<strong>Dusk Trail</strong><span>Stone Greaves</span>');
    expect(html).toMatch(/implícito<\/p><hr><p class="is-mod">explícito/);
    expect(fichaPiezaHtml({ ...p, unico: 'Wake', puesta: undefined }, { nombre: 'Wake', base: 'Leggings', rareza: 'UNIQUE', mods: ['(30-60)% x'] }, () => undefined)).toContain('data-arte="unique"');
  });
});
