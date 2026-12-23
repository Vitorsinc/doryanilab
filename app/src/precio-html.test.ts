import { describe, expect, it } from 'vitest';
import { cantidadHtml, precioHtml } from './precio-html';

const url = (n: string) => (n === 'Mirror of Kalandra' ? undefined : `https://web.poecdn.com/${n[0]}.png`);
/** El icono como [nombre], para leer el resultado de un vistazo. */
const leer = (texto: string) => precioHtml(texto, url).replace(/<img[^>]*title="([^"]*)"[^>]*>/g, '[$1]').replace(/<\/?span[^>]*>/g, '');

describe('precioHtml', () => {
  it('cambia la sigla por el icono y conserva lo que la rodea', () => {
    expect(leer('2,4 div')).toBe('2,4[Divine Orb]');
    expect(leer('−2,86 div/h')).toBe('−2,86[Divine Orb]/h');
    expect(leer('+14,2 div (+8,3%)')).toBe('+14,2[Divine Orb] (+8,3%)');
    expect(leer('≈ 51.199 ex')).toBe('≈ 51.199[Exalted Orb]');
    expect(leer('500 – 666 exaltados')).toBe('500 – 666[Exalted Orb]');
    expect(leer('32,1 c')).toBe('32,1[Chaos Orb]');
  });
  it('cambia todas las cantidades del texto', () => {
    expect(leer('desde 1 div · rango 1 div – 3 div')).toBe('desde 1[Divine Orb] · rango 1[Divine Orb] – 3[Divine Orb]');
  });
  it('mantiene junto el rango entero', () => {
    expect(precioHtml('≈ 1,8 – 2,4 div', url)).toContain('≈ <span class="precio-moneda">1,8 – 2,4<img');
  });
  it('deja el texto si no hay icono o no es una divisa', () => {
    expect(leer('2 mirror')).toBe('2 mirror');
    expect(leer('3 casillas, 2 exiliados')).toBe('3 casillas, 2 exiliados');
    expect(precioHtml('2 div', () => undefined)).toBe('2 div');
  });
  it('escapa el texto y pone el nombre de la divisa', () => {
    expect(precioHtml('<b> 1 div', url)).toContain('&#60;b&#62; ');
    expect(cantidadHtml('1', 'div', 'Divine Orb', 'https://x/y.png')).toContain('alt="Divine Orb" title="Divine Orb" data-sigla="div"');
  });
});
