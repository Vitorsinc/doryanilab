// Historial local de items copiados con Ctrl+C (persiste en localStorage bajo "onmypath.historial").
import type { Rareza } from '../item';
import type { VeredictoMejora } from '../mejora';

export const CLAVE_HISTORIAL = 'onmypath.historial';
export const LIMITE_HISTORIAL = 200;

export type FuentePrecio = 'trade' | 'ninja';

export interface EntradaHistorial {
  hora: string;
  nombre: string;
  base: string;
  rareza: Rareza;
  nivelItem?: number;
  texto: string;
  precio?: string;
  /** De dónde salió `precio`; no está en las entradas guardadas con la 0.6.0 o anteriores. */
  fuentePrecio?: FuentePrecio;
  icono?: string;
  /** Último veredicto de «¿Me mejora?» para este item (con PoB2 o con lo equipado). */
  veredicto?: VeredictoMejora;
}

export interface Almacenamiento {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

const RAREZAS_VALIDAS = new Set<Rareza>(['Normal', 'Magic', 'Rare', 'Unique', 'Currency', 'Gem', 'Otra']);

export function formatearHora(fecha: Date = new Date()): string {
  const hh = String(fecha.getHours()).padStart(2, '0');
  const mm = String(fecha.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Añade una entrada al principio del historial (más reciente primero).
 * - Si se copia el mismo texto seguido que la entrada más reciente, no duplica (actualiza hora y precio si llega uno nuevo).
 * - Limita la lista a `limite` entradas (por defecto 200).
 */
export function anadirAlHistorial(
  lista: readonly EntradaHistorial[],
  entrada: EntradaHistorial,
  limite: number = LIMITE_HISTORIAL,
): EntradaHistorial[] {
  const max = Math.max(0, limite);
  if (max === 0) return [];
  const textoNorm = entrada.texto.trim();
  const nueva: EntradaHistorial = { ...entrada, texto: textoNorm };
  if (lista.length > 0 && lista[0].texto.trim() === textoNorm) {
    const actualizada: EntradaHistorial = {
      ...lista[0],
      ...nueva,
      precio: nueva.precio ?? lista[0].precio,
      icono: nueva.icono ?? lista[0].icono,
    };
    return [actualizada, ...lista.slice(1)].slice(0, max);
  }
  return [nueva, ...lista].slice(0, max);
}

/** Actualiza el precio de la entrada más reciente que coincida con el texto copiado. */
export function actualizarPrecioHistorial(
  lista: readonly EntradaHistorial[],
  texto: string,
  precio: string,
  fuentePrecio?: FuentePrecio,
): EntradaHistorial[] {
  const textoNorm = texto.trim();
  const idx = lista.findIndex((e) => e.texto.trim() === textoNorm);
  if (idx < 0) return lista.slice();
  const copia = lista.slice();
  copia[idx] = { ...copia[idx], precio, ...(fuentePrecio ? { fuentePrecio } : {}) };
  return copia;
}

/** De dónde salió el precio guardado. Sin el dato (entradas antiguas), por la rareza: las bases normales van al trade. */
export function fuenteDePrecio(e: Pick<EntradaHistorial, 'rareza' | 'fuentePrecio'>): FuentePrecio {
  return e.fuentePrecio ?? (e.rareza === 'Rare' || e.rareza === 'Magic' || e.rareza === 'Normal' ? 'trade' : 'ninja');
}

/** Guarda la URL del icono resuelto en la entrada más reciente que coincida con el texto copiado. */
export function actualizarIconoHistorial(
  lista: readonly EntradaHistorial[],
  texto: string,
  icono: string,
): EntradaHistorial[] {
  const textoNorm = texto.trim();
  const idx = lista.findIndex((e) => e.texto.trim() === textoNorm);
  if (idx < 0 || lista[idx].icono === icono) return lista.slice();
  const copia = lista.slice();
  copia[idx] = { ...copia[idx], icono };
  return copia;
}

const VEREDICTOS_VALIDOS = new Set<string>(['mejora', 'empeora', 'mixto', 'igual']);

/** Guarda el veredicto de «¿Me mejora?» en la entrada más reciente que coincida con el texto copiado. */
export function actualizarVeredictoHistorial(
  lista: readonly EntradaHistorial[],
  texto: string,
  veredicto: VeredictoMejora,
): EntradaHistorial[] {
  const textoNorm = texto.trim();
  const idx = lista.findIndex((e) => e.texto.trim() === textoNorm);
  if (idx < 0 || lista[idx].veredicto === veredicto) return lista.slice();
  const copia = lista.slice();
  copia[idx] = { ...copia[idx], veredicto };
  return copia;
}

export function serializarHistorial(lista: readonly EntradaHistorial[]): string {
  return JSON.stringify(lista.slice(0, LIMITE_HISTORIAL));
}

function esEntradaValida(v: unknown): v is EntradaHistorial {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.hora === 'string' &&
    typeof o.nombre === 'string' &&
    typeof o.base === 'string' &&
    typeof o.rareza === 'string' &&
    RAREZAS_VALIDAS.has(o.rareza as Rareza) &&
    typeof o.texto === 'string' &&
    (o.precio === undefined || typeof o.precio === 'string') &&
    (o.fuentePrecio === undefined || o.fuentePrecio === 'trade' || o.fuentePrecio === 'ninja') &&
    (o.icono === undefined || typeof o.icono === 'string') &&
    (o.veredicto === undefined || VEREDICTOS_VALIDOS.has(o.veredicto as string)) &&
    (o.nivelItem === undefined || typeof o.nivelItem === 'number')
  );
}

export function deserializarHistorial(json: string | null | undefined): EntradaHistorial[] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(esEntradaValida).slice(0, LIMITE_HISTORIAL);
  } catch {
    return [];
  }
}

function almacenamientoPorDefecto(): Almacenamiento | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}

export function cargarHistorial(storage: Almacenamiento | undefined = almacenamientoPorDefecto()): EntradaHistorial[] {
  if (!storage) return [];
  try {
    return deserializarHistorial(storage.getItem(CLAVE_HISTORIAL));
  } catch {
    return [];
  }
}

export function guardarHistorial(
  lista: readonly EntradaHistorial[],
  storage: Almacenamiento | undefined = almacenamientoPorDefecto(),
): void {
  if (!storage) return;
  try {
    storage.setItem(CLAVE_HISTORIAL, serializarHistorial(lista));
  } catch {
    // Ignorar errores de cuota o entorno sin almacenamiento
  }
}
