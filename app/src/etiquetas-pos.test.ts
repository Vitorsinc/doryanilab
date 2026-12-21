import { describe, expect, it } from 'vitest';
import { posicionarEtiqueta, type EtiquetaRune } from './etiquetas-pos';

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
    const pos = posicionarEtiqueta(BASE, 1, 2557);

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
    const pos = posicionarEtiqueta(e, 1.5, 1705);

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
    const pos = posicionarEtiqueta(cercaDelBorde, 1, 1280);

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
    const pos = posicionarEtiqueta(arribaIzq, 1, 120);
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
    const pos = posicionarEtiqueta(celda, 1, 1920);
    expect(pos.centrado).toBe(true);
    expect(pos.left).toBeCloseTo(306 + 105 / 2, 5);
    expect(pos.top).toBeGreaterThan(266 + 180);
    expect(pos.top + pos.alturaMinima).toBeLessThanOrEqual(266 + 210);
  });
});
