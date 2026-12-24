// Posicionamiento de etiquetas flotantes sobre la ventana del juego (libro «Runeshape Combinations»).
// Lógica pura sin DOM ni Tauri: convierte cajas de píxeles físicos (captura) a píxeles CSS.

export type EstadoEtiqueta = 'cargando' | 'ok' | 'desconocido';
export type ModoEtiqueta = 'linea' | 'celda';

export interface EtiquetaRune {
  /** Identifica el hueco, la fila o la opción a la que pertenece: se quita mientras un tooltip lo tape. */
  hueco?: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
  texto: string;
  estado: EstadoEtiqueta;
  mejor: boolean;
  /** Pestaña del stash cuyos precios enseña y oculta el ojo de esta etiqueta. */
  ojo?: string;
  /** 'linea' (por defecto, Expedición: a la derecha del texto) o 'celda' (Ritual: centrada abajo del objeto). */
  modo?: ModoEtiqueta;
}

export interface PayloadEtiquetas {
  ancho: number;
  alto: number;
  etiquetas: EtiquetaRune[];
  /** Icono de cada divisa por su nombre; sin él se escribe la sigla. */
  monedas?: Record<string, string>;
}

export interface PosicionEtiqueta {
  left: number;
  top: number;
  fontSize: number;
  alturaMinima: number;
  centrado?: boolean;
}

const FACTOR_FUENTE = 0.85;
const FACTOR_HUECO = 0.5;
const FUENTE_MINIMA = 10;
const EXTRA_ALTURA = 6; // relleno vertical y bordes de la pastilla

/**
 * Calcula dónde dibujar una etiqueta en píxeles CSS respecto a la ventana transparente que cubre el juego.
 * En modo 'linea' (Expedición) la coloca a la derecha del texto con un hueco proporcional a su alto y centrada
 * verticalmente; en modo 'celda' (Ritual) la centra en la parte inferior del rectángulo del objeto.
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

  if (e.modo === 'celda') {
    const lado = Math.min(ancho, alto);
    // Las horquillas («0,3–12 ex») se encogen para no pisar la celda de al lado.
    const encoger = Math.min(1, 7 / Math.max(1, e.texto.length));
    const fontSize = Math.max(FUENTE_MINIMA, Math.min(14, lado * 0.24) * encoger);
    const alturaMinima = fontSize + 4;
    const cx = x + ancho / 2;
    const left = anchoVentanaCss > 0 ? Math.max(4, Math.min(anchoVentanaCss - 4, cx)) : Math.max(0, cx);
    const top = Math.max(0, y + alto - alturaMinima - 2);
    return { left, top, fontSize, alturaMinima, centrado: true };
  }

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
