import { describe, expect, it } from 'vitest';
import { type Caja, colocarAyuda, type Punto, type Tam, tituloDe } from './ayudas';

const VENTANA: Tam = { ancho: 1000, alto: 700 };
const OVERLAY: Tam = { ancho: 540, alto: 120 };
const TAM: Tam = { ancho: 200, alto: 40 };
const caja = (left: number, top: number, ancho = 100, alto = 24): Caja => ({ left, top, right: left + ancho, bottom: top + alto });

const tapa = (p: Punto, tam: Tam, a: Caja): boolean =>
  p.x < a.right && p.x + tam.ancho > a.left && p.y < a.bottom && p.y + tam.alto > a.top;

describe('colocarAyuda', () => {
  it('sale debajo, centrado y separado 8', () => {
    expect(colocarAyuda(caja(400, 100), null, TAM, VENTANA)).toEqual({ x: 350, y: 132 });
  });

  it('sale encima si debajo no cabe', () => {
    expect(colocarAyuda(caja(400, 660), null, TAM, VENTANA)).toEqual({ x: 350, y: 612 });
  });

  it('cabe justo debajo dejando el margen', () => {
    expect(colocarAyuda(caja(400, 622), null, TAM, VENTANA).y).toBe(654);
    expect(colocarAyuda(caja(400, 623), null, TAM, VENTANA).y).toBe(575);
  });

  it('sale a la derecha si no cabe debajo ni encima, alineado en vertical', () => {
    expect(colocarAyuda(caja(20, 40, 100, 40), null, { ancho: 200, alto: 60 }, OVERLAY)).toEqual({ x: 128, y: 30 });
  });

  it('sale a la izquierda si a la derecha tampoco cabe', () => {
    expect(colocarAyuda(caja(420, 40, 100, 40), null, { ancho: 200, alto: 60 }, OVERLAY)).toEqual({ x: 212, y: 30 });
  });

  it('a un lado, se sujeta a la ventana en vertical', () => {
    expect(colocarAyuda(caja(20, 40), null, { ancho: 200, alto: 100 }, OVERLAY)).toEqual({ x: 128, y: 6 });
  });

  it('si no cabe en ningún lado, va al lado vertical con más sitio', () => {
    const grande = { ancho: 500, alto: 80 };
    expect(colocarAyuda(caja(220, 20), null, grande, OVERLAY)).toEqual({ x: 20, y: 34 });
    expect(colocarAyuda(caja(220, 76), null, grande, OVERLAY)).toEqual({ x: 20, y: 6 });
  });

  it('no se sale por los lados', () => {
    expect(colocarAyuda(caja(0, 100, 24), null, TAM, VENTANA).x).toBe(6);
    expect(colocarAyuda(caja(976, 100, 24), null, TAM, VENTANA).x).toBe(794);
  });

  it('con el ancla fuera de la ventana sigue dentro', () => {
    expect(colocarAyuda(caja(400, -200), null, TAM, VENTANA).y).toBe(6);
    expect(colocarAyuda(caja(400, 900), null, TAM, VENTANA).y).toBe(654);
  });

  it('más grande que la ventana, empieza en el margen', () => {
    expect(colocarAyuda(caja(100, 50), null, { ancho: 600, alto: 200 }, OVERLAY)).toEqual({ x: 6, y: 6 });
  });

  it('hasta 160 de ancho se centra en el ancla aunque haya puntero', () => {
    expect(colocarAyuda(caja(400, 100, 160), { x: 405, y: 110 }, TAM, VENTANA).x).toBe(380);
  });

  it('si el ancla es ancha, se centra en el puntero', () => {
    expect(colocarAyuda(caja(100, 100, 600), { x: 600, y: 110 }, TAM, VENTANA)).toEqual({ x: 500, y: 132 });
  });

  it('si el ancla es ancha y no hay puntero, se alinea a su izquierda', () => {
    expect(colocarAyuda(caja(100, 100, 600), null, TAM, VENTANA).x).toBe(100);
  });

  it('con un ancla alta sale junto al ratón sin taparlo', () => {
    const alta = caja(100, 100, 600, 400);
    expect(colocarAyuda(alta, { x: 300, y: 250 }, TAM, VENTANA)).toEqual({ x: 200, y: 272 });
    expect(colocarAyuda(alta, { x: 300, y: 680 }, TAM, VENTANA)).toEqual({ x: 200, y: 618 });
  });

  it('con un ancla alta y sin puntero usa su caja', () => {
    expect(colocarAyuda(caja(100, 100, 100, 400), null, TAM, VENTANA)).toEqual({ x: 50, y: 508 });
  });

  it('hasta 60 de alto usa la caja del ancla', () => {
    expect(colocarAyuda(caja(400, 100, 100, 60), { x: 410, y: 105 }, TAM, VENTANA).y).toBe(168);
  });

  it.each([OVERLAY, VENTANA])('en $ancho x $alto nunca tapa el ancla si cabe en algún lado, ni se sale', (ventana) => {
    for (const tam of [{ ancho: 80, alto: 26 }, { ancho: 200, alto: 44 }, { ancho: 340, alto: 90 }]) {
      for (let left = 0; left <= ventana.ancho - 100; left += 20) {
        for (let top = 0; top <= ventana.alto - 24; top += 8) {
          const a = caja(left, top);
          const p = colocarAyuda(a, null, tam, ventana);
          expect(p.x).toBeGreaterThanOrEqual(6);
          expect(p.y).toBeGreaterThanOrEqual(6);
          expect(p.x + tam.ancho).toBeLessThanOrEqual(ventana.ancho - 6);
          expect(p.y + tam.alto).toBeLessThanOrEqual(ventana.alto - 6);
          const cabe = a.bottom + 8 + tam.alto <= ventana.alto - 6 || a.top - 8 - tam.alto >= 6
            || a.right + 8 + tam.ancho <= ventana.ancho - 6 || a.left - 8 - tam.ancho >= 6;
          if (cabe) expect(tapa(p, tam, a)).toBe(false);
        }
      }
    }
  });
});

describe('tituloDe', () => {
  const elemento = (title: string | null): Element => ({ getAttribute: () => title, namespaceURI: 'http://www.w3.org/1999/xhtml' }) as unknown as Element;

  it('da el title, o nada si no lo hay', () => {
    expect(tituloDe(elemento('Copiar'))).toBe('Copiar');
    expect(tituloDe(elemento(null))).toBe('');
  });
});
