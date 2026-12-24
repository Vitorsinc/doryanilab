// Favoritos, con precio objetivo opcional: se guardan en local y se comparan con poe.ninja (sin peticiones extra:
// usa lo que ya descargó la app). Solo avisa dentro de la app.
import { type Divisas, type Ninja, type PrecioNinja } from './ninja';

export const CLAVE_FAVORITOS = 'onmypath.favoritos';

export interface Favorito {
  nombre: string;
  /** Precio objetivo en la divisa en que lo escribió el usuario. Sin él solo se sigue el precio, sin alerta. */
  cantidad?: number;
  divisa?: string; // 'divine' | 'exalted' | 'chaos'
}

const DIVISAS_TEXTO: Record<string, string> = {
  div: 'divine', divine: 'divine', divines: 'divine', d: 'divine',
  ex: 'exalted', exalt: 'exalted', exalted: 'exalted', exaltados: 'exalted', e: 'exalted',
  c: 'chaos', chaos: 'chaos', caos: 'chaos',
};

/** «0,6 div», «25 ex», «3c» → cantidad y divisa. undefined si no se entiende. */
export function parsearObjetivo(texto: string): { cantidad: number; divisa: string } | undefined {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*([a-záéíóú]*)\s*$/i.exec(texto);
  if (!m) return undefined;
  const cantidad = Number(m[1].replace(',', '.'));
  const divisa = m[2] ? DIVISAS_TEXTO[m[2].toLowerCase()] : 'divine';
  if (!divisa || !(cantidad > 0)) return undefined;
  return { cantidad, divisa };
}

export function leerFavoritos(almacen: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Favorito[] {
  try {
    const lista = JSON.parse(almacen?.getItem(CLAVE_FAVORITOS) ?? '[]');
    return Array.isArray(lista)
      ? lista.filter((f) => f && typeof f.nombre === 'string'
        && ((f.cantidad === undefined && f.divisa === undefined) || (typeof f.cantidad === 'number' && typeof f.divisa === 'string')))
      : [];
  } catch {
    return [];
  }
}

export function guardarFavoritos(lista: readonly Favorito[]): void {
  localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(lista));
}

const MAX_FAVORITOS = 50;
const mismo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Añade un favorito al principio o, si ya estaba, le cambia el objetivo sin moverlo. Devuelve false si no caben más. */
export function ponerFavorito(f: Favorito): boolean {
  const lista = leerFavoritos();
  const i = lista.findIndex((x) => mismo(x.nombre, f.nombre));
  if (i >= 0) lista[i] = f;
  else if (lista.length >= MAX_FAVORITOS) return false;
  else lista.unshift(f);
  guardarFavoritos(lista);
  return true;
}

export function quitarFavorito(nombre: string): void {
  guardarFavoritos(leerFavoritos().filter((f) => !mismo(f.nombre, nombre)));
}

export interface EstadoFavorito {
  favorito: Favorito;
  precio?: PrecioNinja;
  /** Objetivo y precio actual en la divisa primaria. */
  objetivo?: number;
  actual?: number;
  /** El precio actual está en el objetivo o por debajo. */
  alcanzado: boolean;
}

export function precioDe(ninja: Ninja, nombre: string): PrecioNinja | undefined {
  return ninja.buscarExchange(nombre) ?? ninja.buscarUnico(nombre)[0];
}

export function evaluarFavorito(f: Favorito, ninja: Ninja, divisas: Divisas = ninja.divisas): EstadoFavorito {
  const precio = precioDe(ninja, f.nombre);
  const objetivo = f.cantidad !== undefined && f.divisa !== undefined ? divisas.aPrimaria(f.cantidad, f.divisa) : undefined;
  const actual = precio?.valor;
  return {
    favorito: f,
    ...(precio ? { precio } : {}),
    ...(objetivo !== undefined ? { objetivo } : {}),
    ...(actual !== undefined ? { actual } : {}),
    alcanzado: actual !== undefined && objetivo !== undefined && actual <= objetivo,
  };
}
