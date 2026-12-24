/** Margen de la ficha con el borde de la ventana, en px. */
const MARGEN = 6;

/** Dónde empieza la ficha: a la altura del panel, o más arriba si ahí no cabe entera. */
export function topeFicha(yPanel: number, alto: number, altoVentana: number): number {
  return Math.max(MARGEN, Math.min(yPanel + MARGEN, altoVentana - alto - MARGEN));
}
