// Posicionamiento de etiquetas flotantes sobre la ventana del juego (libro «Runeshape Combinations»).
// Lógica pura sin DOM ni Tauri: convierte cajas de píxeles físicos (captura) a píxeles CSS.

export type EstadoEtiqueta = 'cargando' | 'ok' | 'desconocido';

export interface EtiquetaRune {
  x: number;
  y: number;
  ancho: number;
  alto: number;
  texto: string;
  estado: EstadoEtiqueta;
  mejor: boolean;
}

export interface PayloadEtiquetas {
  ancho: number;
  alto: number;
  etiquetas: EtiquetaRune[];
}

export interface PosicionEtiqueta {
  left: number;
  top: number;
  fontSize: number;
  alturaMinima: number;
}

const FACTOR_FUENTE = 0.85;
const FACTOR_HUECO = 0.5;
const FUENTE_MINIMA = 10;
const EXTRA_ALTURA = 6; // relleno vertical y bordes de la pastilla

/**
 * Calcula dónde dibujar una etiqueta en píxeles CSS respecto a la ventana transparente que cubre el juego.
 * Por defecto la coloca a la derecha del texto de la línea con un hueco proporcional a su alto y centrada
 * verticalmente; si se saliera por el borde derecho de la ventana, la desplaza a la izquierda de la línea.
 */
export function posicionarEtiqueta(
  e: EtiquetaRune,
  dpr: number,
  anchoVentanaCss: number,
): PosicionEtiqueta {
  const escala = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const x = e.x / escala;
  const y = e.y / escala;
  const ancho = e.ancho / escala;
  const alto = Math.max(0, e.alto / escala);

  const fontSize = Math.max(FUENTE_MINIMA, alto * FACTOR_FUENTE);
  const alturaMinima = Math.max(alto, fontSize + EXTRA_ALTURA);
  const hueco = alto * FACTOR_HUECO;
  const anchoEstimado = Math.max(e.texto.length, 2) * fontSize * 0.62 + fontSize;

  let left = x + ancho + hueco;
  if (anchoVentanaCss > 0 && left + anchoEstimado > anchoVentanaCss) {
    left = Math.max(0, x - hueco - anchoEstimado);
  }
  const top = Math.max(0, y + (alto - alturaMinima) / 2);

  return { left, top, fontSize, alturaMinima };
}
