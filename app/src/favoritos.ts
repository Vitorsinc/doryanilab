// Favoritos, con precio objetivo opcional: se guardan en local y se comparan con poe.ninja (sin peticiones extra:
// usa lo que ya descargó la app). Al llegar al objetivo avisa en la ventana principal y, si no se ha apagado, con una
// tarjeta sobre el juego (tarjetas.ts).
import { type Divisas, type Ninja, type PrecioNinja } from './ninja';

export const CLAVE_FAVORITOS = 'onmypath.favoritos';
export const CLAVE_AVISADOS = 'onmypath.favoritos.avisados';
/** '0' = sin tarjeta sobre el juego. Encendido de fábrica. */
export const CLAVE_AVISO_JUEGO = 'onmypath.favoritos.avisoJuego';

export const avisoEnJuego = (almacen: Pick<Storage, 'getItem'> = localStorage): boolean => almacen.getItem(CLAVE_AVISO_JUEGO) !== '0';

/** Un favorito en su objetivo, tal como va a las tarjetas: con los precios ya formateados. */
export interface AvisoFavorito {
  liga: string;
  nombre: string;
  precio: string;
  objetivo: string;
  icono?: string;
}

/** Evento de la ventana principal a las tarjetas. `vigentes`: nombres que siguen en su objetivo en esa liga. */
export interface AvisosFavoritos {
  liga: string;
  nuevos: AvisoFavorito[];
  vigentes: string[];
}

export type DireccionAlerta = 'baja' | 'sube';

export interface Favorito {
  nombre: string;
  /** Precio objetivo en la divisa en que lo escribió el usuario. Sin él solo se sigue el precio, sin alerta. */
  cantidad?: number;
  divisa?: string; // 'divine' | 'exalted' | 'chaos'
  /** Cuándo avisa: al bajar al objetivo (por defecto) o al subir hasta él. */
  direccion?: DireccionAlerta;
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
        .map((f) => ({
          nombre: f.nombre,
          ...(f.cantidad !== undefined && f.divisa !== undefined ? { cantidad: f.cantidad, divisa: f.divisa } : {}),
          ...(f.direccion === 'sube' || f.direccion === 'baja' ? { direccion: f.direccion } : {}),
        }))
      : [];
  } catch {
    return [];
  }
}

/** Hay algún favorito con precio objetivo y el aviso en el juego está encendido. */
export const vigilaFavoritos = (almacen: Pick<Storage, 'getItem'> = localStorage): boolean =>
  avisoEnJuego(almacen) && leerFavoritos(almacen).some((f) => f.cantidad !== undefined);

/** Con la ventana oculta los precios solo se piden para avisar de los favoritos, y como mucho una vez por hora. */
export function tocaRenovar(oculta: boolean, desdeUltima: number, vigila: boolean): boolean {
  return !oculta || (vigila && desdeUltima >= 60 * 60_000);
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
  /** El precio actual ha alcanzado el objetivo (<= si 'baja', >= si 'sube'). */
  alcanzado: boolean;
  /** Distancia porcentual del precio actual al objetivo: negativo = el objetivo está por debajo. */
  distanciaPct?: number;
}

export function precioDe(ninja: Ninja, nombre: string): PrecioNinja | undefined {
  return ninja.buscarExchange(nombre) ?? ninja.buscarUnico(nombre)[0];
}

export function evaluarFavorito(f: Favorito, ninja: Ninja, divisas: Divisas = ninja.divisas): EstadoFavorito {
  const precio = precioDe(ninja, f.nombre);
  const objetivo = f.cantidad !== undefined && f.divisa !== undefined ? divisas.aPrimaria(f.cantidad, f.divisa) : undefined;
  const actual = precio?.valor;
  const dir: DireccionAlerta = f.direccion === 'sube' ? 'sube' : 'baja';
  const alcanzado = actual !== undefined && objetivo !== undefined && (dir === 'sube' ? actual >= objetivo : actual <= objetivo);
  const distanciaPct = actual !== undefined && actual > 0 && objetivo !== undefined
    ? ((objetivo - actual) / actual) * 100
    : undefined;
  return {
    favorito: f,
    ...(precio ? { precio } : {}),
    ...(objetivo !== undefined ? { objetivo } : {}),
    ...(actual !== undefined ? { actual } : {}),
    alcanzado,
    ...(distanciaPct !== undefined ? { distanciaPct } : {}),
  };
}

/** Lo ya avisado: liga -> nombre en minúsculas -> objetivo («15|exalted»). */
type Avisados = Record<string, Record<string, string>>;

function leerAvisados(guardado: string | null): Avisados {
  const esObjeto = (x: unknown): x is object => !!x && typeof x === 'object' && !Array.isArray(x);
  try {
    const v: unknown = JSON.parse(guardado ?? '{}');
    if (!esObjeto(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([, liga]) => esObjeto(liga))) as Avisados;
  } catch {
    return {};
  }
}

/**
 * Qué favoritos acaban de llegar a su objetivo y qué hay que recordar para no repetirlos. `estados` son todos los
 * favoritos valorados en `liga`. Se rearma al salir del objetivo, al cambiarlo o al quitar el favorito; sin precio
 * conocido no cambia nada. Cada liga lleva su cuenta.
 */
export function revisarAvisados(guardado: string | null, liga: string, estados: readonly EstadoFavorito[]):
{ nuevos: EstadoFavorito[]; vigentes: string[]; guardar: string } {
  const clave = (f: Favorito) => `${f.cantidad}|${f.divisa}|${f.direccion ?? 'baja'}`;
  const objetivos = new Map(estados.filter((e) => e.favorito.cantidad !== undefined)
    .map((e) => [e.favorito.nombre.toLowerCase(), clave(e.favorito)]));
  const memoria: Avisados = Object.fromEntries(Object.entries(leerAvisados(guardado))
    .map(([l, avisos]) => [l, Object.fromEntries(Object.entries(avisos).filter(([n, o]) => objetivos.get(n) === o))]));
  const avisados = new Map(Object.entries(memoria[liga] ?? {}));
  const nuevos: EstadoFavorito[] = [];
  for (const e of estados) {
    const nombre = e.favorito.nombre.toLowerCase();
    if (e.alcanzado) {
      if (!avisados.has(nombre)) nuevos.push(e);
      avisados.set(nombre, clave(e.favorito));
    } else if (e.actual !== undefined && e.objetivo !== undefined) avisados.delete(nombre);
  }
  memoria[liga] = Object.fromEntries(avisados);
  const vigentes = estados.map((e) => e.favorito.nombre).filter((n) => avisados.has(n.toLowerCase()));
  return { nuevos, vigentes, guardar: JSON.stringify(memoria) };
}
