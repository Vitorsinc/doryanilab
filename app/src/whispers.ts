// Tratos de compraventa a partir de los whispers del registro del juego (chat.rs los lee y los manda como eventos).
// Aquí se interpreta el mensaje, se lleva la lista de tarjetas y se decide qué línea envía cada botón.

export type EventoChat =
  | { tipo: 'oferta'; recibida: boolean; jugador: string; texto: string }
  | { tipo: 'presencia'; jugador: string; dentro: boolean }
  | { tipo: 'zona' };

export interface Oferta {
  objeto: string;
  precio?: { cantidad: string; divisa: string };
  liga: string;
  /** Dónde está el objeto en el stash del vendedor. */
  sitio?: { pestaña: string; columna: number; fila: number };
}

export interface Trato extends Oferta {
  id: number;
  tipo: 'venta' | 'compra';
  jugador: string;
  /** Momento del último mensaje (ms). */
  hora: number;
  /** Cuántas veces se ha mandado el mismo mensaje. */
  veces: number;
  /** El otro jugador está en tu zona. */
  presente: boolean;
}

/** Los tratos se cierran solos pasado este tiempo desde el último mensaje. */
export const CADUCA_MS = 30 * 60_000;
const MAXIMO = 12;

const SITIO = String.raw`(?: \(stash tab "(?<pest>.*)"; position: left (?<col>\d+), top (?<fila>\d+)\)(?:\s.*)?)?`;
const INICIO = String.raw`^Hi, I(?:'d| would) like to buy your `;
// Primero el formato con precio: con el precio opcional, un objeto con « in » en el nombre se cortaría antes.
const FORMATOS = [
  new RegExp(`${INICIO}(?<obj>.+?) listed for (?<cant>[\\d.,/]+) (?<div>.+?) in (?<liga>.+?)${SITIO}$`),
  new RegExp(`${INICIO}(?<obj>.+?) for my (?<cant>[\\d.,/]+) (?<div>.+) in (?<liga>[^.]+)\\.?(?:\\s.*)?$`),
  new RegExp(`${INICIO}(?<obj>.+) in (?<liga>.+?)${SITIO}$`),
];

/** Lee el mensaje de la web de trade (en inglés, que es el idioma con el que se usa la app). */
export function leerOferta(texto: string): Oferta | undefined {
  for (const formato of FORMATOS) {
    const g = formato.exec(texto.trim())?.groups;
    if (!g) continue;
    return {
      objeto: g.obj.trim(),
      ...(g.cant ? { precio: { cantidad: g.cant, divisa: g.div.trim() } } : {}),
      liga: g.liga.trim(),
      ...(g.col ? { sitio: { pestaña: g.pest, columna: Number(g.col), fila: Number(g.fila) } } : {}),
    };
  }
  return undefined;
}

const mismo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const clave = (t: Oferta) => JSON.stringify([t.objeto, t.precio, t.liga, t.sitio]);

/** Lista de tratos tras un evento. Los nuevos van al final: si empujaran a los demás, un clic podría caer en otro. */
export function aplicarEvento(tratos: readonly Trato[], ev: EventoChat, ahora: number): Trato[] {
  if (ev.tipo === 'zona') return tratos.map((t) => ({ ...t, presente: false }));
  if (ev.tipo === 'presencia') return tratos.map((t) => (mismo(t.jugador, ev.jugador) ? { ...t, presente: ev.dentro } : t));
  const oferta = leerOferta(ev.texto);
  if (!oferta) return [...tratos];
  const tipo = ev.recibida ? 'venta' : 'compra';
  const repetido = tratos.find((t) => t.tipo === tipo && mismo(t.jugador, ev.jugador) && clave(t) === clave(oferta));
  // Quien insiste no crea otra tarjeta ni mueve la suya bajo el ratón.
  if (repetido) return tratos.map((t) => (t === repetido ? { ...t, hora: ahora, veces: t.veces + 1 } : t));
  const id = tratos.reduce((m, t) => Math.max(m, t.id), 0) + 1;
  const presente = tratos.some((t) => mismo(t.jugador, ev.jugador) && t.presente);
  const nuevo: Trato = { ...oferta, id, tipo, jugador: ev.jugador, hora: ahora, veces: 1, presente };
  return [...tratos, nuevo].slice(-MAXIMO);
}

export function quitarCaducados(tratos: readonly Trato[], ahora: number): Trato[] {
  return tratos.filter((t) => ahora - t.hora < CADUCA_MS);
}

export type Accion = 'invitar' | 'comerciar' | 'escondite' | 'gracias' | 'expulsar' | 'salir';

export const ACCIONES: Record<Trato['tipo'], readonly Accion[]> = {
  venta: ['invitar', 'comerciar', 'gracias', 'expulsar'],
  compra: ['escondite', 'comerciar', 'gracias', 'salir'],
};

/** La línea de chat de cada botón: un clic, una sola línea. */
export function lineaDe(accion: Accion, jugador: string): string {
  switch (accion) {
    case 'invitar': return `/invite ${jugador}`;
    case 'comerciar': return `/tradewith ${jugador}`;
    case 'escondite': return `/hideout ${jugador}`;
    case 'gracias': return `@${jugador} thanks!`;
    case 'expulsar': return `/kick ${jugador}`;
    case 'salir': return '/leave';
  }
}

/** El paso que toca ahora, para resaltarlo. */
export function siguientePaso(t: Trato): Accion {
  if (t.presente) return 'comerciar';
  return t.tipo === 'venta' ? 'invitar' : 'escondite';
}

/** Expulsar o salir del grupo terminan el trato. */
export const cierraTrato = (a: Accion): boolean => a === 'expulsar' || a === 'salir';
