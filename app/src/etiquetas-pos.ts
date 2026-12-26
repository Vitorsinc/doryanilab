// Posicionamiento de etiquetas flotantes sobre la ventana del juego (libro «Runeshape Combinations»).
// Lógica pura sin DOM ni Tauri: convierte cajas de píxeles físicos (captura) a píxeles CSS.

export type EstadoEtiqueta = 'cargando' | 'ok' | 'desconocido' | 'consultar';
export type ModoEtiqueta = 'linea' | 'celda' | 'libro';
export type DivisaEtiqueta = 'exalted' | 'chaos' | 'divine';

const DIVISAS_TEXTO = /\b(divines?|div|exaltados|exalted|exalt|ex|chaos)\b|\d\s+(c)\b/gi;

/** Detecta la divisa principal de un precio ya formateado (en rangos como «3 ex–2 div», devuelve la mayor/última). */
export function divisaDeTexto(texto: string): DivisaEtiqueta | undefined {
  let encontrada: DivisaEtiqueta | undefined;
  for (const m of texto.matchAll(DIVISAS_TEXTO)) {
    const token = (m[1] ?? m[2] ?? '').toLowerCase();
    if (token.startsWith('div')) encontrada = 'divine';
    else if (token === 'chaos' || token === 'c') encontrada = 'chaos';
    else if (token.startsWith('ex')) encontrada = 'exalted';
  }
  return encontrada;
}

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
  /** Desplazamiento vertical adicional en px CSS (p. ej. para bajar 4 px los valores del stash sin mover Ritual ni la caja del objeto). */
  dy?: number;
  /** 'linea' (por defecto, Well of Souls: a la derecha del texto), 'celda' (Ritual y stash: centrada abajo del objeto) o 'libro' (Expedición: a la derecha del texto del premio, alineada a la izquierda). */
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
  /** Ancho fijo en px CSS (modo 'libro', para ocupar hasta el borde del libro). */
  ancho?: number;
  centrado?: boolean;
  /** Precio del libro: ocupa desde el fin del texto hasta el borde derecho del libro. */
  libro?: boolean;
}

const FACTOR_FUENTE = 0.85;
/**
 * En el libro el tamaño de letra sale del alto de la ventana (el interfaz del juego escala con él), no del alto que
 * mida el OCR en cada línea (variaba entre capturas y daba precios unos mucho más grandes que otros). ≈ 16,6 px a 1440.
 */
const FACTOR_ALTO_LIBRO = 0.0115;
const FUENTE_MINIMA_LIBRO = 9;
const EXTRA_ALTURA_LIBRO = 8;
const FACTOR_HUECO = 0.5;
const FUENTE_MINIMA = 10;
const EXTRA_ALTURA = 6; // relleno vertical y bordes de la pastilla
/** Hueco tras el fin del texto del premio y borde derecho del libro, en fracción del alto de la ventana. */
const HUECO_LIBRO = 0.003;
const BORDE_LIBRO = 0.543;
const SIGLA_DIVISA = /\s(?:divines?|div|exaltados|exalted|exalt|ex|chaos|c|mirror)$/i;

/** Ancho aproximado en `em` del texto de una etiqueta del libro (descontando la sigla cuando se pinta como icono). */
function anchoEmLibro(texto: string): number {
  const limpio = texto.trim();
  if (!limpio) return 0;
  const sinSigla = limpio.replace(SIGLA_DIVISA, '');
  if (sinSigla.length < limpio.length) {
    return sinSigla.length * 0.58 + 1.25;
  }
  return limpio.length * 0.58;
}

/**
 * Calcula dónde dibujar una etiqueta en píxeles CSS respecto a la ventana transparente que cubre el juego.
 * En modo 'linea' (Well of Souls) la coloca a la derecha del texto con un hueco proporcional a su alto y centrada
 * verticalmente; en modo 'libro' (Expedición) ocupa desde la derecha del texto del premio hasta el borde derecho
 * del libro, alineada por ambos bordes y ajustando la fuente si el texto es largo; en modo 'celda' (Ritual y stash)
 * la centra en la parte inferior del objeto.
 */
export function posicionarEtiqueta(
  e: EtiquetaRune,
  dpr: number,
  anchoVentanaCss: number,
  altoVentanaCss: number,
): PosicionEtiqueta {
  const escala = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const x = e.x / escala;
  const y = e.y / escala;
  const ancho = e.ancho / escala;
  const alto = Math.max(0, e.alto / escala);

  if (e.modo === 'libro') {
    const altoCss = Math.max(0, altoVentanaCss);
    const fontBase = Math.max(FUENTE_MINIMA, altoCss * FACTOR_ALTO_LIBRO);
    const alturaMinima = fontBase + EXTRA_ALTURA_LIBRO;
    // Las cajas de texto ya vienen alineadas por su borde derecho (`cajasAlineadas`): la pastilla ocupa todo el
    // hueco entre el fin del texto y el borde derecho del libro.
    const left = Math.max(4, x + ancho + altoCss * HUECO_LIBRO);
    const bordeDerecho = altoCss * BORDE_LIBRO;
    const anchoCaja = Math.max(fontBase * 2.5, bordeDerecho - left);
    const anchoInterior = Math.max(1, anchoCaja - 2 - fontBase * 0.3);
    const unidades = anchoEmLibro(e.texto);
    const fontSize = e.estado === 'consultar' || unidades <= 0
      ? fontBase
      : Math.max(FUENTE_MINIMA_LIBRO, Math.min(fontBase, anchoInterior / unidades));
    const top = Math.max(0, y + (alto - alturaMinima) / 2);
    return { left, top, fontSize, alturaMinima, ancho: anchoCaja, libro: true };
  }

  if (e.modo === 'celda') {
    const lado = Math.min(ancho, alto);
    // Todas las celdas comparten el mismo tamaño y ocupan el ancho exacto de la casilla, centradas en ella.
    const fontSize = Math.max(FUENTE_MINIMA, Math.min(14, lado * 0.24));
    const alturaMinima = fontSize + 4;
    const anchoCaja = Math.max(0, ancho + 2);
    const cx = x + (ancho - 2) / 2;
    const left = anchoVentanaCss > 0 ? Math.max(4, Math.min(anchoVentanaCss - 4, cx)) : Math.max(0, cx);
    const top = Math.max(0, Math.round(y + alto - alturaMinima - 2 + (e.dy ?? 0)));
    return { left, top, fontSize, alturaMinima, ancho: anchoCaja, centrado: true };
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
