// Busca el tablero del templo en una captura del juego (manual con el atajo o automática), con el mismo lector
// que usa Temple Solver al pegar una imagen. Si no hay tablero no pasa nada: la captura era de otra cosa.
import { invoke } from '@tauri-apps/api/core';

/** Una lectura tarda menos de un segundo; pasado este tiempo se da por perdida. */
const ESPERA = 20_000;

export function aPng(base64: string): Blob {
  return new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/png' });
}

export interface ResultadoLectorTemplo {
  board?: unknown;
  hand?: { items?: unknown[] } | unknown;
  inventory?: unknown;
  rewards?: string[] | null;
  highlighted?: number[] | null;
}

export interface CapturaTemploLista {
  png: Blob;
  /** true si las Room Cards han cambiado respecto a la captura anterior: indica que ya es el siguiente turno. */
  siguienteTurno: boolean;
  /** true si hay Room Cards normales en la bandeja izquierda (mientras el jugador coloca salas no reescaneamos). */
  tieneCartas: boolean;
  /** Cartas restringidas de la consola de Xipocado (solo aparecen tras derrotar al Arquitecto). */
  recompensas: string[];
  /** Índices (0..80) de las casillas vacías resaltadas en verde en el tablero al pulsar una carta. */
  resaltadas: number[];
  /** Salas detectadas en cada casilla del tablero (0..80), para saber qué carta se colocó en cada casilla verde. */
  tablero: Record<number, { id?: string } | null>;
}

/** Firma del estado lógico del templo (tablero, cartas, recompensas, resaltadas y medallones) para ignorar capturas repetidas. */
export function firmaEstadoTemplo(data: ResultadoLectorTemplo | null | undefined): string {
  if (!data?.board) return '';
  return JSON.stringify({
    board: data.board,
    hand: data.hand ?? null,
    rewards: data.rewards ?? null,
    highlighted: data.highlighted ?? null,
    inventory: data.inventory ?? null,
  });
}

/** Firma solo de las Room Cards visibles para detectar cuándo hemos pasado al siguiente turno. */
export function firmaCartasTemplo(data: ResultadoLectorTemplo | null | undefined): string {
  const hand = data?.hand as { items?: unknown[] } | undefined;
  const items = Array.isArray(hand?.items) ? hand.items : null;
  if (!items || !items.length) return '';
  return JSON.stringify(items);
}

/** Cartas restringidas de Xipocado detectadas en la bandeja izquierda. */
export function recompensasTemplo(data: ResultadoLectorTemplo | null | undefined): string[] {
  return Array.isArray(data?.rewards) ? data.rewards.filter((x): x is string => typeof x === 'string' && x.length > 0) : [];
}

/** Casillas resaltadas en verde detectadas en el tablero. */
export function resaltadasTemplo(data: ResultadoLectorTemplo | null | undefined): number[] {
  return Array.isArray(data?.highlighted)
    ? data.highlighted.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < 81)
    : [];
}

interface LecturaTablero {
  firma: string;
  cartas: string;
  recompensas: string[];
  resaltadas: number[];
  tablero: Record<number, { id?: string } | null>;
}

function leerTablero(png: Blob): Promise<LecturaTablero> {
  return new Promise((resolver) => {
    const lector = new Worker('/templo/capture-worker.mjs', { type: 'module' });
    const acabar = (res: LecturaTablero) => {
      clearTimeout(limite);
      lector.terminate();
      resolver(res);
    };
    const limite = setTimeout(() => acabar({ firma: '', cartas: '', recompensas: [], resaltadas: [], tablero: {} }), ESPERA);
    lector.onmessage = ({ data }) => {
      const d = data as ResultadoLectorTemplo;
      acabar({
        firma: firmaEstadoTemplo(d),
        cartas: firmaCartasTemplo(d),
        recompensas: recompensasTemplo(d),
        resaltadas: resaltadasTemplo(d),
        tablero: (d?.board && typeof d.board === 'object' ? d.board : {}) as Record<number, { id?: string } | null>,
      });
    };
    lector.onerror = () => acabar({ firma: '', cartas: '', recompensas: [], resaltadas: [], tablero: {} });
    lector.postMessage(png);
  });
}

let ultima = 0;
let ultimaFirmaAuto = '';
let ultimasCartas = '';

function resolverCaptura(png: Blob, lectura: LecturaTablero): CapturaTemploLista {
  const siguienteTurno = !!ultimasCartas && !!lectura.cartas && lectura.cartas !== ultimasCartas;
  ultimaFirmaAuto = lectura.firma;
  if (lectura.cartas) ultimasCartas = lectura.cartas;
  return {
    png,
    siguienteTurno,
    tieneCartas: !!lectura.cartas,
    recompensas: lectura.recompensas,
    resaltadas: lectura.resaltadas,
    tablero: lectura.tablero,
  };
}

/** La imagen si en la captura manual se ve el templo. Con dos capturas seguidas solo cuenta la última. */
export async function temploEnCaptura(ruta: string): Promise<CapturaTemploLista | null> {
  const esta = ++ultima;
  const png = aPng(await invoke<string>('leer_captura', { ruta }));
  const lectura = await leerTablero(png);
  if (!lectura.firma || esta !== ultima) return null;
  return resolverCaptura(png, lectura);
}

/** La imagen si en la captura automática hay un tablero del templo distinto al último ya cargado. */
export async function temploEnCapturaAuto(base64: string): Promise<CapturaTemploLista | null> {
  const esta = ++ultima;
  const png = aPng(base64);
  const lectura = await leerTablero(png);
  if (!lectura.firma || esta !== ultima || lectura.firma === ultimaFirmaAuto) return null;
  return resolverCaptura(png, lectura);
}
