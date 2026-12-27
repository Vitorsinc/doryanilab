// Cliente de logs para la ventana principal y el overlay.
// Agrupa entradas en lotes y las envía al núcleo Rust (`logs_escribir`), que las sanea y escribe a disco.

import { invoke } from '@tauri-apps/api/core';

export type NivelLog = 'error' | 'warn' | 'info' | 'debug';

export interface EntradaLog {
  nivel: NivelLog;
  modulo: string;
  mensaje: string;
}

type Enviador = (entradas: EntradaLog[]) => Promise<unknown>;

const RETRASO_LOTE_MS = 400;
const MAX_LOTE = 25;
const MAX_DETALLE = 800;

let origenActual = 'app';
let enviadorActual: Enviador | null = null;
let cola: EntradaLog[] = [];
let temporizador: ReturnType<typeof setTimeout> | null = null;
let globalesInstalados = false;

function esEntornoTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function enviadorPorDefecto(entradas: EntradaLog[]): Promise<unknown> {
  if (!esEntornoTauri()) return Promise.resolve();
  return invoke('logs_escribir', { entradas });
}

/** Convierte un error o valor arbitrario en texto compacto para el log. */
export function formatearDetalle(detalle: unknown): string {
  if (detalle === undefined || detalle === null) return '';
  if (detalle instanceof Error) {
    const base = detalle.name ? `${detalle.name}: ${detalle.message}` : detalle.message;
    const pila = detalle.stack
      ? detalle.stack
          .split(/\r?\n/)
          .slice(1, 4)
          .map((l) => l.trim())
          .filter(Boolean)
          .join(' <- ')
      : '';
    return recortar(pila ? `${base} [${pila}]` : base);
  }
  if (typeof detalle === 'string') return recortar(detalle);
  try {
    return recortar(JSON.stringify(detalle));
  } catch {
    return recortar(String(detalle));
  }
}

function recortar(texto: string): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  return limpio.length > MAX_DETALLE ? `${limpio.slice(0, MAX_DETALLE)}…` : limpio;
}

function programarEnvio(inmediato: boolean): void {
  if (inmediato || cola.length >= MAX_LOTE) {
    void vaciarLogs();
    return;
  }
  if (temporizador === null) {
    temporizador = setTimeout(() => {
      temporizador = null;
      void vaciarLogs();
    }, RETRASO_LOTE_MS);
  }
}

/** Vacía la cola de logs pendiente hacia el núcleo Rust. Nunca lanza excepciones. */
export async function vaciarLogs(): Promise<void> {
  if (temporizador !== null) {
    clearTimeout(temporizador);
    temporizador = null;
  }
  if (!cola.length) return;
  const lote = cola.splice(0, cola.length);
  const enviar = enviadorActual ?? enviadorPorDefecto;
  try {
    await enviar(lote);
  } catch {
    // El registro nunca debe romper la app ni crear bucles de error.
  }
}

export function registrarLog(nivel: NivelLog, modulo: string, mensaje: string, detalle?: unknown): void {
  const extra = formatearDetalle(detalle);
  const texto = extra ? `${mensaje}: ${extra}` : mensaje;
  const prefijo = modulo.includes('/') ? modulo : `${origenActual}/${modulo}`;
  cola.push({ nivel, modulo: prefijo, mensaje: texto });
  programarEnvio(nivel === 'error');
}

export const logError = (modulo: string, mensaje: string, detalle?: unknown): void =>
  registrarLog('error', modulo, mensaje, detalle);
export const logWarn = (modulo: string, mensaje: string, detalle?: unknown): void =>
  registrarLog('warn', modulo, mensaje, detalle);
export const logInfo = (modulo: string, mensaje: string, detalle?: unknown): void =>
  registrarLog('info', modulo, mensaje, detalle);
export const logDebug = (modulo: string, mensaje: string, detalle?: unknown): void =>
  registrarLog('debug', modulo, mensaje, detalle);

/**
 * Inicializa el logger para una ventana (`app` u `overlay`) y captura errores globales no controlados.
 */
export function iniciarLogger(
  origen: 'app' | 'overlay',
  opciones?: { enviar?: Enviador; capturarGlobales?: boolean },
): void {
  origenActual = origen;
  enviadorActual = opciones?.enviar ?? null;

  if (opciones?.capturarGlobales === false || typeof window === 'undefined' || globalesInstalados) {
    return;
  }
  globalesInstalados = true;

  window.addEventListener('error', (ev) => {
    const ubicacion = ev.filename ? `${ev.filename}:${ev.lineno}:${ev.colno}` : '';
    const detalle = ev.error ?? (ubicacion || undefined);
    logError('global', ev.message || 'uncaught error', detalle);
  });

  window.addEventListener('unhandledrejection', (ev) => {
    logError('promesa', 'unhandledrejection', ev.reason);
  });

  window.addEventListener('pagehide', () => {
    void vaciarLogs();
  });
}

/** Solo para tests: reinicia el estado interno del logger. */
export function _reiniciarLoggerParaTests(): void {
  if (temporizador !== null) {
    clearTimeout(temporizador);
    temporizador = null;
  }
  cola = [];
  origenActual = 'app';
  enviadorActual = null;
  globalesInstalados = false;
}
