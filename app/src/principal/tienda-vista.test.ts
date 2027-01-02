import { describe, expect, it, vi } from 'vitest';
import { Divisas } from '../ninja';
import type { Anuncio, Consejo } from '../tienda';
import { consejoHtml, crearTiendaVista, desgloseHtml, filtroDe, ordenar, textoMercado } from './tienda-vista';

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

describe('fila de un único', () => {
  const tasacion = { estimado: 5, confianza: 'media' as const, vendedores: 4, apartados: 0, enlace: 'x', fecha: '2026-12-24T00:00:00Z' };
  const pintar = (p: Partial<Anuncio>) => {
    const a = anuncio('a', { mercado: 3, enlaceNinja: 'https://poe.ninja/x', fuente: 'unico', ...p });
    a.item = { ...a.item, rareza: 'unique', textoJuego: 'x' };
    vi.stubGlobal('document', { activeElement: null });
    const raiz = { innerHTML: '', querySelector: () => null, contains: () => false, addEventListener: () => {} };
    const nada = () => {};
    crearTiendaVista({
      raiz: raiz as unknown as HTMLElement, estado: () => ({ anuncios: [a], buscando: [], errores: {} }), hayLectura: () => true, leyendo: () => undefined,
      fecha: () => '', aviso: () => undefined, divisas: () => new Divisas(), actualizar: nada, tasar: nada, tasarCaros: nada, parar: nada, abrirUrl: nada,
      icono: () => '', colorNombre: () => '', precioHtml: (t) => t, hace: () => 'hace 1 h',
    }).pintar();
    vi.unstubAllGlobals();
    return raiz.innerHTML;
  };

  it('sin tasar: la media de poe.ninja y el botón «Tasar»', () => {
    const html = pintar({});
    expect(html).toContain('title="Precio medio de poe.ninja: no cuenta los rolls">≈ 3 div');
    expect(html).toContain('title="Busca en el trade ofertas con rolls como los tuyos">Tasar');
    expect(html).toContain('poe.ninja</button>');
  });

  it('tasado: dice de cuántos vendedores sale', () => {
    const html = pintar({ mercado: 5, tasacion: { ...tasacion, rolls: true } });
    expect(html).toContain('title="Según 4 vendedores con rolls parecidos · confianza media · hace 1 h">5 div');
    expect(html).toContain('aria-label="Volver a tasar"');
    expect(pintar({ tasacion: { ...tasacion, vendedores: 1, rolls: true } })).toContain('Según 1 vendedor con rolls parecidos');
    expect(pintar({ tasacion })).toContain('"Según 4 vendedores · ');
  });

  it('tasado sin ofertas: sigue la media, y lo dice', () => {
    expect(pintar({ tasacion: { ...tasacion, estimado: undefined, vendedores: 0, rolls: true } })).toContain('title="Sin ofertas con rolls parecidos · Precio medio');
  });

  it('currency: sin botón de tasar', () => {
    expect(pintar({ fuente: 'exchange' })).not.toContain('data-tie-tasar');
  });
});

describe('desgloseHtml', () => {
  const t = { estimado: 5, confianza: 'media' as const, vendedores: 2, apartados: 0, enlace: 'https://x', fecha: '2026-12-24T00:00:00Z' };
  it('lista las ofertas guardadas, sin botones de Price Check', () => {
    const html = desgloseHtml({ ...t, ofertas: [{ cantidad: 4, divisa: 'divine', vendedor: 'Otro#1', mods: ['+50 to maximum Life'] }] }, new Divisas());
    expect(html).toContain('1 oferta parecida de otros vendedores');
    expect(html).toContain('Otro#1');
    expect(html).toContain('to maximum Life');
    expect(html).not.toMatch(/data-trade-(oferta|whisper|craftear|copiar)/);
    expect(html).toContain('data-tie-url="https://x"');
  });
  it('dice por qué no hay lista', () => {
    expect(desgloseHtml(t, new Divisas())).toContain('Vuelve a tasar');
    expect(desgloseHtml({ ...t, ofertas: [] }, new Divisas())).toContain('Nadie más vende uno parecido');
  });
});
