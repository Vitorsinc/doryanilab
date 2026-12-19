import { describe, expect, it } from 'vitest';
import { modsCoincidentes } from './comparar';
import { cargarIconos, indexarIconos, urlIcono, urlIconoSegura } from './iconos';
import { Divisas } from './ninja';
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

describe('modsCoincidentes', () => {
  it('compara los mods sin números ni sufijos', () => {
    const r = modsCoincidentes(['+24% to Cold Resistance', '+55 to maximum Life', 'Adds 5 to 9 Physical Damage'], ['+30% to Cold Resistance (rune)', '+# to maximum Life']);
    expect(r).toEqual([true, true, false]);
  });
});
