import { describe, expect, it } from 'vitest';
import { divisaDeTexto, posicionarEtiqueta, type EtiquetaRune } from './etiquetas-pos';

const BASE: EtiquetaRune = {
  x: 524,
  y: 268,
  ancho: 191,
  alto: 20,
  texto: '40 ex',
  estado: 'ok',
  mejor: false,
};

describe('etiquetas-pos — posicionamiento sobre el juego', () => {
  it('coloca la etiqueta a la derecha con hueco de 0,5 × alto, tamaño ≈ 0,85 × alto y centrada verticalmente (dpr = 1)', () => {
    const pos = posicionarEtiqueta(BASE, 1, 2557, 1440);

    // Borde derecho = 524 + 191 = 715; hueco = 0,5 * 20 = 10 → left = 725
    expect(pos.left).toBeCloseTo(725, 5);
    expect(pos.fontSize).toBeCloseTo(20 * 0.85, 5);
    expect(pos.alturaMinima).toBeGreaterThanOrEqual(20);

    // Centro vertical de la etiqueta = centro vertical de la línea (268 + 20 / 2 = 278)
    expect(pos.top + pos.alturaMinima / 2).toBeCloseTo(278, 5);
  });

  it('escala coordenadas, hueco y tamaño de letra dividiendo por devicePixelRatio (dpr = 1,5)', () => {
    const e: EtiquetaRune = {
      x: 540,
      y: 450,
      ancho: 180,
      alto: 24,
      texto: '≈ 1,2 div',
      estado: 'ok',
      mejor: true,
    };
    const pos = posicionarEtiqueta(e, 1.5, 1705, 1440);

    // En CSS: x = 360, y = 300, ancho = 120, alto = 16; hueco = 8 → left = 488
    expect(pos.left).toBeCloseTo(488, 5);
    expect(pos.fontSize).toBeCloseTo(16 * 0.85, 5);
    expect(pos.alturaMinima).toBeGreaterThanOrEqual(16);
    // Centro vertical en CSS: 300 + 16 / 2 = 308
    expect(pos.top + pos.alturaMinima / 2).toBeCloseTo(308, 5);
  });

  it('desvía la etiqueta a la izquierda de la línea si se saldría por el borde derecho de la ventana', () => {
    const cercaDelBorde: EtiquetaRune = {
      x: 1050,
      y: 300,
      ancho: 180,
      alto: 24,
      texto: '≈ 12,5 div',
      estado: 'ok',
      mejor: false,
    };
    const pos = posicionarEtiqueta(cercaDelBorde, 1, 1280, 720);

    // Debe quedar claramente a la izquierda del comienzo de la línea (x = 1050) y dentro de la ventana
    expect(pos.left).toBeGreaterThanOrEqual(0);
    expect(pos.left).toBeLessThan(cercaDelBorde.x - cercaDelBorde.alto * 0.5);
    // El centrado vertical no cambia al desviarse a la izquierda
    expect(pos.top + pos.alturaMinima / 2).toBeCloseTo(300 + 12, 5);
  });

  it('no devuelve coordenadas negativas aunque la ventana sea muy estrecha o la línea esté arriba', () => {
    const arribaIzq: EtiquetaRune = {
      x: 10,
      y: 0,
      ancho: 90,
      alto: 20,
      texto: '120 ex',
      estado: 'ok',
      mejor: false,
    };
    const pos = posicionarEtiqueta(arribaIzq, 1, 120, 120);
    expect(pos.left).toBeGreaterThanOrEqual(0);
    expect(pos.top).toBeGreaterThanOrEqual(0);
  });

  it('en modo celda (Ritual) centra la etiqueta en la parte inferior del objeto', () => {
    const celda: EtiquetaRune = {
      x: 306,
      y: 266,
      ancho: 105,
      alto: 210,
      texto: '1,5 div',
      estado: 'ok',
      mejor: true,
      modo: 'celda',
    };
    const pos = posicionarEtiqueta(celda, 1, 1920, 1080);
    expect(pos.centrado).toBe(true);
    expect(pos.left).toBeCloseTo(306 + (105 - 2) / 2, 5);
    expect(pos.ancho).toBeCloseTo(107, 5);
    expect(pos.top).toBeGreaterThan(266 + 180);
    expect(pos.top + pos.alturaMinima).toBeLessThanOrEqual(266 + 210);

    const conDy = posicionarEtiqueta({ ...celda, dy: 2 }, 1, 1920, 1080);
    expect(conDy.top).toBe(pos.top + 2);

    const ex = posicionarEtiqueta({ ...celda, texto: '17,4 ex' }, 1, 1920, 1080);
    const div = posicionarEtiqueta({ ...celda, texto: '5,93 div' }, 1, 1920, 1080);
    const chaos = posicionarEtiqueta({ ...celda, texto: '12,5 chaos' }, 1, 1920, 1080);
    const corto = posicionarEtiqueta({ ...celda, texto: '3 div' }, 1, 1920, 1080);
    expect(div.fontSize).toBeCloseTo(ex.fontSize, 5);
    expect(chaos.fontSize).toBeCloseTo(ex.fontSize, 5);
    expect(corto.ancho).toBe(ex.ancho);
  });

  it('en modo libro (Expedición) ocupa desde el fin del texto hasta el borde derecho del libro y encoge textos largos', () => {
    const corta: EtiquetaRune = {
      ...BASE,
      texto: '4,5 ex',
      modo: 'libro',
    };
    const pos = posicionarEtiqueta(corta, 1, 2560, 1440);
    const fontBase = 1440 * 0.015;

    expect(pos.libro).toBe(true);
    expect(pos.fontSize).toBeCloseTo(fontBase, 5);
    expect(pos.left).toBeCloseTo(524 + 191 + 1440 * 0.0025, 5);
    expect(pos.ancho).toBeDefined();
    expect(pos.left + pos.ancho!).toBeCloseTo(1440 * 0.545, 5);
    expect(pos.alturaMinima).toBeCloseTo(fontBase + 8, 5);
    expect(pos.top + pos.alturaMinima / 2).toBeCloseTo(268 + 20 / 2, 5);

    const larga = posicionarEtiqueta({ ...BASE, texto: '≈ 12,4 div', modo: 'libro' }, 1, 2560, 1440);
    const sinPrecio = posicionarEtiqueta({ ...BASE, texto: 'sin precio', estado: 'desconocido', modo: 'libro' }, 1, 2560, 1440);
    const balanza = posicionarEtiqueta({ ...BASE, texto: '', estado: 'consultar', modo: 'libro' }, 1, 2560, 1440);

    expect(larga.left).toBeCloseTo(pos.left, 5);
    expect(larga.ancho).toBeCloseTo(pos.ancho!, 5);
    expect(larga.alturaMinima).toBeCloseTo(pos.alturaMinima, 5);
    expect(larga.fontSize).toBeLessThan(fontBase);
    expect(larga.fontSize).toBeGreaterThanOrEqual(9);

    expect(sinPrecio.left).toBeCloseTo(pos.left, 5);
    expect(sinPrecio.ancho).toBeCloseTo(pos.ancho!, 5);
    expect(sinPrecio.alturaMinima).toBeCloseTo(pos.alturaMinima, 5);
    expect(sinPrecio.fontSize).toBeLessThan(fontBase);
    expect(sinPrecio.fontSize).toBeGreaterThanOrEqual(9);

    expect(balanza.left).toBeCloseTo(pos.left, 5);
    expect(balanza.ancho).toBeCloseTo(pos.ancho!, 5);
    expect(balanza.alturaMinima).toBeCloseTo(pos.alturaMinima, 5);
    expect(balanza.fontSize).toBeCloseTo(fontBase, 5);

    // Con dpr 1,5 las coordenadas se dividen y la fuente depende solo del alto en CSS.
    const posDpr = posicionarEtiqueta({ ...corta, x: 786, y: 402, ancho: 287, alto: 30 }, 1.5, 1705, 1440);
    expect(posDpr.libro).toBe(true);
    expect(posDpr.left).toBeCloseTo(786 / 1.5 + 287 / 1.5 + 1440 * 0.0025, 5);
    expect(posDpr.left + posDpr.ancho!).toBeCloseTo(1440 * 0.545, 5);
    expect(posDpr.top + posDpr.alturaMinima / 2).toBeCloseTo(402 / 1.5 + 30 / 1.5 / 2, 5);
  });
});

describe('divisaDeTexto', () => {
  it('detecta exalted, chaos y divine en precios simples y rangos', () => {
    expect(divisaDeTexto('40 ex')).toBe('exalted');
    expect(divisaDeTexto('0,3–12 ex')).toBe('exalted');
    expect(divisaDeTexto('15 chaos')).toBe('chaos');
    expect(divisaDeTexto('12 c')).toBe('chaos');
    expect(divisaDeTexto('≈ 1,2 div')).toBe('divine');
    expect(divisaDeTexto('3 ex–2 div')).toBe('divine');
    expect(divisaDeTexto('sin precio')).toBeUndefined();
    expect(divisaDeTexto('?')).toBeUndefined();
  });
});
