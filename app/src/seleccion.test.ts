import { describe, expect, it } from 'vitest';
import { modsCoincidentes } from './comparar';
import { cargarIconos, indexarIconos, urlIcono, urlIconoSegura } from './iconos';
import { Divisas, monedaMasUsada, monedaPreferida, precioEn } from './ninja';
import { resumirSeleccion, textoSeleccion } from './seleccion';
import type { Oferta } from './trade';

const divisas = new Divisas();
divisas.tasas.set('exalted', 400);
const of = (cantidad: number, divisa: string, extra: Partial<Oferta> = {}): Oferta => ({ cantidad, divisa, ...extra });

describe('iconos de divisa', () => {
  const cuerpo = { result: [{ id: 'Currency', entries: [
    { id: 'exalted', text: 'Exalted Orb', image: '/gen/image/abc/CurrencyAddModToRare.png' },
    { id: 'sin-imagen', text: 'X' },
  ] }] };
  it('indexa id -> texto y URL absoluta del CDN', () => {
    const m = indexarIconos(cuerpo);
    expect(m.get('exalted')).toEqual({ texto: 'Exalted Orb', url: 'https://web.poecdn.com/gen/image/abc/CurrencyAddModToRare.png' });
    expect(m.has('sin-imagen')).toBe(false);
  });
  it('urlIcono y urlIconoSegura', () => {
    expect(urlIcono('https://web.poecdn.com/x.png')).toBe('https://web.poecdn.com/x.png');
    expect(urlIcono('x.png')).toBeUndefined();
    expect(urlIconoSegura('https://evil.example/x.png')).toBeUndefined();
    expect(urlIconoSegura('https://web.poecdn.com/x.png')).toBeDefined();
  });
  it('cargarIconos pide /data/static una vez', async () => {
    let n = 0;
    const http = async () => { n++; return { estado: 200, cuerpo, cache: false }; };
    expect((await cargarIconos(http)).size).toBe(1);
    await cargarIconos(http);
    expect(n).toBe(1);
  });
});

describe('resumen de selección', () => {
  const ofertas = [of(1, 'divine'), of(200, 'exalted'), of(3, 'divine'), of(5, 'desconocida')];
  it('calcula mediana y rango convirtiendo a la primaria', () => {
    const r = resumirSeleccion(ofertas, [0, 1, 2], divisas);
    expect(r.cantidad).toBe(3);
    expect(r.valores).toEqual([0.5, 1, 3]);
    expect(r.mediana).toBe(1);
    expect(r.minimo).toBe(0.5);
    expect(r.maximo).toBe(3);
  });
  it('mediana de cantidad par y filas sin precio convertible', () => {
    const r = resumirSeleccion(ofertas, [0, 2, 3], divisas);
    expect(r.cantidad).toBe(3);
    expect(r.conPrecio).toBe(2);
    expect(r.mediana).toBe(2);
  });
  it('selección vacía o con índices inválidos', () => {
    expect(resumirSeleccion(ofertas, [], divisas).mediana).toBeUndefined();
    expect(resumirSeleccion(ofertas, [99, -1], divisas).cantidad).toBe(0);
    expect(textoSeleccion(ofertas, [], divisas)).toBe('');
  });
  it('texto copiable', () => {
    const t = textoSeleccion([of(1, 'divine', { nombreItem: 'Doom Loop', vendedor: 'Ana' })], [0], divisas);
    expect(t.split('\n')).toEqual(['1 ofertas · mediana 1 div · rango 1 div – 1 div', '1 div · Doom Loop · Ana']);
  });
});

describe('precio en la moneda más usada', () => {
  it('cuenta solo las convertibles y desempata por la más barata', () => {
    expect(monedaMasUsada([of(1, 'divine'), of(300, 'exalted'), of(500, 'exalted')], divisas)).toBe('exalted');
    expect(monedaMasUsada([of(2, 'divine'), of(300, 'exalted')], divisas)).toBe('exalted');
    expect(monedaMasUsada([of(1, 'x'), of(2, 'x')], divisas)).toBeUndefined();
  });
  it('da el equivalente solo si el texto habitual usa otra moneda', () => {
    expect(precioEn(divisas, 1.5, 'exalted')).toEqual({ texto: '600 ex', equivale: '1,5 div' });
    expect(precioEn(divisas, 0.5, 'exalted')).toEqual({ texto: '200 ex' });
    expect(precioEn(divisas, 0.5, 'divine')).toEqual({ texto: '0,5 div', equivale: '200 ex' });
    expect(precioEn(divisas, 3, 'divine')).toEqual({ texto: '3 div' });
    expect(precioEn(divisas, 3)).toEqual({ texto: '3 div' });
  });
  it('la divisa de Ajustes fija la moneda de poe.ninja solo si es una de referencia', () => {
    expect(monedaPreferida('exalted')).toBe('exalted');
    expect(monedaPreferida('')).toBeUndefined();
    expect(monedaPreferida('exalted_divine')).toBeUndefined();
    expect(monedaPreferida('vaal')).toBeUndefined();
  });
  it('calla el equivalente si no llega a una unidad', () => {
    const d = new Divisas();
    d.secundaria = 'chaos';
    d.tasas.set('chaos', 30).set('exalted', 400);
    expect(precioEn(d, 1 / 400, 'exalted')).toEqual({ texto: '1 ex' });
    // Por debajo de 1 div el texto habitual ya va en ex (no en la secundaria de poe.ninja): no hay equivalente que dar.
    expect(precioEn(d, 0.25, 'exalted')).toEqual({ texto: '100 ex' });
    expect(precioEn(d, 2, 'exalted')).toEqual({ texto: '800 ex', equivale: '2 div' });
  });
  it('la selección copiada lleva el equivalente', () => {
    const t = textoSeleccion([of(600, 'exalted'), of(600, 'exalted'), of(2, 'divine')], [0, 1, 2], divisas);
    expect(t.split('\n')[0]).toBe('3 ofertas · mediana 600 ex (≈ 1,5 div) · rango 600 ex – 800 ex');
  });
});

describe('modsCoincidentes', () => {
  it('compara los mods sin números ni sufijos', () => {
    const r = modsCoincidentes(['+24% to Cold Resistance', '+55 to maximum Life', 'Adds 5 to 9 Physical Damage'], ['+30% to Cold Resistance (rune)', '+# to maximum Life']);
    expect(r).toEqual([true, true, false]);
  });

  it('coincide al buscar un mod negativo con ofertas positivas y negativas', () => {
    const r = modsCoincidentes(['+20% to Fire Resistance', '-10% to Fire Resistance', '+20% to Cold Resistance'], ['-36% to Fire Resistance']);
    expect(r).toEqual([true, true, false]);
  });
});
