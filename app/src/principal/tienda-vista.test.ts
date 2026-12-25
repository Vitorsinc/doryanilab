import { describe, expect, it } from 'vitest';
import { Divisas } from '../ninja';
import type { Anuncio, Consejo } from '../tienda';
import { consejoHtml, filtroDe, ordenar, textoMercado } from './tienda-vista';

const con = (consejo: Consejo) => ({ consejo });
const anuncio = (clave: string, p: Partial<Anuncio>): Anuncio => ({
  clave, fuente: 'trade', consejo: { tipo: 'bien' },
  item: { pestaña: 'V', nombre: clave, base: '', cantidad: 1, precio: { cantidad: 1, divisa: 'divine' }, indexado: '' }, ...p,
});

describe('filtroDe', () => {
  it('agrupa lo que no se puede aconsejar en «Otros»', () => {
    expect((['bien', 'tasar', 'pila', 'sin-datos', 'releer'] as const).map((tipo) => filtroDe(con({ tipo })))).toEqual(['bien', 'tasar', 'otros', 'otros', 'otros']);
    expect(filtroDe(con({ tipo: 'baja', a: { cantidad: 1, divisa: 'divine' } }))).toBe('baja');
  });
});

describe('ordenar', () => {
  it('deja al final los que no tienen el dato, en los dos sentidos', () => {
    const lista = [anuncio('a', { tuyo: 2 }), anuncio('b', {}), anuncio('c', { tuyo: 5 })];
    expect(ordenar(lista, 'precio', -1).map((x) => x.clave)).toEqual(['c', 'a', 'b']);
    expect(ordenar(lista, 'precio', 1).map((x) => x.clave)).toEqual(['a', 'c', 'b']);
  });
});

describe('consejoHtml', () => {
  const html = (c: Consejo) => consejoHtml(con(c), (t) => `[${t}]`);
  it('dice qué precio poner', () => {
    expect(html({ tipo: 'baja', a: { cantidad: 12, divisa: 'exalted' } })).toContain('▼ Baja a [12 ex]');
    expect(html({ tipo: 'sube', a: { cantidad: 3, divisa: 'divine' } })).toContain('▲ Sube a [3 div]');
    expect(html({ tipo: 'bien' })).toContain('Bien así');
  });
  it('sin tasar no pone nada: ya está el botón', () => {
    expect(html({ tipo: 'tasar' })).toBe('');
    expect(html({ tipo: 'sin-datos' })).toContain('Sin datos claros');
  });
});

it('textoMercado usa tu divisa si llega a una unidad', () => {
  const d = new Divisas();
  d.tasas.set('exalted', 250);
  expect(textoMercado(d, 2, 'exalted')).toBe('500 ex');
  expect(textoMercado(d, 2, 'divine')).toBe('2 div');
  expect(textoMercado(d, 0.04, 'divine')).toBe('10 ex');
});
