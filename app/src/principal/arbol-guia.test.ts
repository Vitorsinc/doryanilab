import { describe, expect, it } from 'vitest';
import { acercar, encuadrar, nodoEn } from './arbol-guia';

const nodo = (id: string, x: number, y: number) => ({ id, x, y });

describe('mapa del árbol', () => {
  it('encuadra los nodos centrados y dentro del lienzo', () => {
    const e = encuadrar([nodo('a', -10000, 0), nodo('b', 10000, 5000)], 800, 500, 20);
    expect(-10000 * e.escala + e.dx).toBeCloseTo(20);
    expect(10000 * e.escala + e.dx).toBeCloseTo(780);
    expect(2500 * e.escala + e.dy).toBeCloseTo(250);
    expect(encuadrar([nodo('a', 100, 100)], 800, 500).escala).toBe(0.12);
    expect(Number.isFinite(encuadrar([], 800, 500).escala)).toBe(true);
  });

  it('acerca sin mover el punto bajo el cursor y con tope', () => {
    const e = { escala: 0.05, dx: 100, dy: 40 };
    const z = acercar(e, 2, 300, 200);
    expect((300 - z.dx) / z.escala).toBeCloseTo((300 - e.dx) / e.escala);
    expect(acercar(e, 100, 0, 0).escala).toBe(0.6);
  });

  it('encuentra el nodo más cercano bajo el cursor', () => {
    const nodos = [nodo('a', 0, 0), nodo('b', 100, 0)];
    const e = { escala: 0.1, dx: 0, dy: 0 };
    expect(nodoEn(nodos, e, 7, 0)?.id).toBe('b');
    expect(nodoEn(nodos, e, 40, 0)).toBeUndefined();
  });
});
