// «Tu tienda»: compara lo que tienes a la venta con el mercado y dice qué hacer con cada precio.
// Lógica sin red: los precios vienen de poe.ninja y de las tasaciones ya hechas en el trade.
import { tx } from './i18n';
import type { Divisas, Ninja } from './ninja';
import type { AlmacenamientoStash, ListadoStash } from './stash';
import type { Oferta } from './trade';

const DIA_MS = 24 * 60 * 60_000;

export const CLAVE_TASACIONES = 'onmypath.tienda.tasaciones';
/** Pasado este tiempo una tasación se puede repetir en la tanda de los más caros. */
const TASACION_VIEJA_MS = DIA_MS;
/** Y pasado este, se olvida. */
const TASACION_CADUCA_MS = 7 * DIA_MS;
/** Con menos ofertas, el precio de un único en poe.ninja no dice nada. */
const MINIMO_OFERTAS_UNICO = 5;

export type Fuente = 'exchange' | 'unico' | 'trade';

/** Cuánto te puedes separar del mercado sin que haya que tocar el precio. En los únicos, más: la media no ve las tiradas. */
export const MARGENES: Readonly<Record<Fuente, number>> = { exchange: 0.1, trade: 0.2, unico: 0.3 };

/** Resultado de buscar en el trade lo parecido a un anuncio. */
export interface Tasacion {
  /** Por unidad, en la divisa primaria. */
  estimado?: number;
  confianza: 'alta' | 'media' | 'baja';
  /** Vendedores distintos que cuentan. */
  vendedores: number;
  /** Ofertas sospechosamente baratas que no cuentan. */
  apartados: number;
  /** Es un único y se ha buscado con sus rolls. */
  rolls?: boolean;
  enlace: string;
  fecha: string;
}

export interface PrecioTienda {
  cantidad: number;
  divisa: string;
}

export type Consejo =
  | { tipo: 'baja' | 'sube'; a: PrecioTienda }
  | { tipo: 'bien' }
  /** No se sabe si el precio es de la pila entera o de cada unidad, y según cuál sea cambia el consejo. */
  | { tipo: 'pila' }
  | { tipo: 'sin-datos' }
  /** Falta buscarlo en el trade. */
  | { tipo: 'tasar' }
  /** Leído con una versión anterior de la app: falta el texto del item. */
  | { tipo: 'releer' };

export interface Anuncio {
  clave: string;
  item: ListadoStash;
  fuente: Fuente;
  /** Tu precio en la divisa primaria; undefined si no se conoce el cambio de la tuya. */
  tuyo?: number;
  /** Por unidad, en la divisa primaria. */
  mercado?: number;
  /** Días enteros desde que lo pusiste o le cambiaste el precio. */
  dias?: number;
  enlaceNinja?: string;
  tasacion?: Tasacion;
  consejo: Consejo;
}

/** cyrb53: hash corto para no guardar el texto entero como clave. */
function hash(texto: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Identifica un item sin su precio: si le cambias el precio, la tasación sigue valiendo. */
export function claveAnuncio(item: Pick<ListadoStash, 'textoJuego' | 'rareza' | 'nombre' | 'base'>): string {
  return hash(item.textoJuego ?? `${item.rareza ?? ''}|${item.nombre}|${item.base}`);
}

/** Las ofertas de los demás: tus propios anuncios no pueden decir cuánto vale lo tuyo. */
export function ofertasAjenas(ofertas: readonly Oferta[], cuenta: string): Oferta[] {
  const yo = cuenta.trim().toLowerCase();
  return ofertas.filter((o) => !yo || o.vendedor?.trim().toLowerCase() !== yo);
}

const tasaDe = (divisas: Divisas, id: string): number | undefined => (id === divisas.primaria ? 1 : divisas.tasas.get(id));

/** Un precio que se pueda poner en el juego, donde solo se escriben números enteros. */
export function precioRedondo(valor: number, moneda: string, divisas: Divisas): PrecioTienda {
  const redondo = (n: number) => Math.max(1, n >= 100 ? Math.round(n / 5) * 5 : Math.round(n));
  const divisa = tasaDe(divisas, moneda) ? moneda : divisas.primaria;
  const exacto = valor * (tasaDe(divisas, divisa) ?? 1);
  const cantidad = redondo(exacto);
  const { menor } = divisas;
  const tasaMenor = tasaDe(divisas, menor);
  // 1,4 div no se puede pedir, y 1 div sería regalarlo: mejor en exalted.
  if (Math.abs(cantidad - exacto) > exacto * 0.1 && menor !== divisa && tasaMenor && valor * tasaMenor > exacto) {
    return { cantidad: redondo(valor * tasaMenor), divisa: menor };
  }
  return { cantidad, divisa };
}

/** Lo que dice poe.ninja de un anuncio, si lo tiene. */
function deNinja(item: ListadoStash, ninja: Pick<Ninja, 'buscarExchange' | 'buscarUnico'>) {
  if (item.rareza === 'unique') {
    const variantes = ninja.buscarUnico(item.nombre, item.base);
    const corrupto = /^(Twice )?Corrupted$/m.test(item.textoJuego ?? '');
    const marca = tx('corrupto');
    const precio = variantes.find((v) => Boolean(v.variante?.includes(marca)) === corrupto) ?? variantes[0];
    return precio && { fuente: 'unico' as const, precio };
  }
  if (item.rareza === 'rare' || item.rareza === 'magic') return undefined;
  const precio = ninja.buscarExchange(item.nombre) ?? ninja.buscarExchange(item.base);
  return precio && { fuente: 'exchange' as const, precio };
}

function comparar(item: ListadoStash, tuyo: number, mercado: number, margen: number, divisas: Divisas): Consejo {
  // En una pila el trade no aclara si el precio es de toda o de cada unidad: solo se aconseja lo que vale en los dos casos.
  const pila = item.cantidad > 1 ? mercado * item.cantidad : mercado;
  const caro = tuyo > pila * (1 + margen);
  const barato = tuyo < mercado / (1 + margen);
  if (!caro && !barato) {
    return pila !== mercado ? { tipo: 'pila' } : { tipo: 'bien' };
  }
  const a = precioRedondo(caro ? pila : mercado, item.precio.divisa, divisas);
  const nuevo = divisas.aPrimaria(a.cantidad, a.divisa) ?? tuyo;
  // Al redondear a enteros puede quedarse igual o pasarse al otro lado.
  if (caro ? nuevo >= tuyo : nuevo <= tuyo) return { tipo: 'bien' };
  return { tipo: caro ? 'baja' : 'sube', a };
}

export function analizarTienda(
  items: readonly ListadoStash[],
  ninja: Pick<Ninja, 'divisas' | 'buscarExchange' | 'buscarUnico'>,
  tasaciones: Readonly<Record<string, Tasacion>>,
  ahora = Date.now(),
): Anuncio[] {
  return items.map((item) => {
    const clave = claveAnuncio(item);
    const n = deNinja(item, ninja);
    const fuente = n?.fuente ?? 'trade';
    const tasacion = fuente === 'exchange' ? undefined : tasaciones[clave];
    const tuyo = item.precio.cantidad > 0 ? ninja.divisas.aPrimaria(item.precio.cantidad, item.precio.divisa) : undefined;
    // Un único ya tasado vale lo que piden por los que tienen sus rolls, no la media.
    const mercado = tasacion?.estimado ?? n?.precio.valor;
    const desde = Date.parse(item.indexado);

    let consejo: Consejo;
    if (fuente === 'trade' && !tasacion) {
      // Lo que no es un item con mods y no está en poe.ninja no se puede buscar por parecido.
      const conTexto = item.rareza === 'rare' || item.rareza === 'magic' || item.rareza === 'normal' || item.rareza === 'unique';
      consejo = { tipo: item.textoJuego ? 'tasar' : conTexto ? 'releer' : 'sin-datos' };
    } else if (
      !tuyo || !mercado || (tasacion && (tasacion.confianza === 'baja' || tasacion.estimado === undefined))
      || (!tasacion && n?.fuente === 'unico' && n.precio.ofertas !== undefined && n.precio.ofertas < MINIMO_OFERTAS_UNICO)
    ) {
      consejo = { tipo: 'sin-datos' };
    } else {
      consejo = comparar(item, tuyo, mercado, MARGENES[tasacion ? 'trade' : fuente], ninja.divisas);
    }

    return {
      clave,
      item,
      fuente,
      ...(tuyo ? { tuyo } : {}),
      ...(mercado ? { mercado } : {}),
      ...(Number.isFinite(desde) ? { dias: Math.max(0, Math.floor((ahora - desde) / DIA_MS)) } : {}),
      ...(n ? { enlaceNinja: n.precio.enlace } : {}),
      ...(tasacion ? { tasacion } : {}),
      consejo,
    };
  });
}

/** Los raros más caros que no se han tasado en el último día, sin repetir los iguales. */
export function pendientesCaros(anuncios: readonly Anuncio[], n = 10, ahora = Date.now()): Anuncio[] {
  const porClave = new Map<string, Anuncio>();
  for (const a of anuncios) {
    if (a.fuente !== 'trade' || a.item.rareza !== 'rare' || !a.item.textoJuego) continue;
    if (a.tasacion && ahora - Date.parse(a.tasacion.fecha) < TASACION_VIEJA_MS) continue;
    const otro = porClave.get(a.clave);
    if (!otro || (a.tuyo ?? 0) > (otro.tuyo ?? 0)) porClave.set(a.clave, a);
  }
  return [...porClave.values()].sort((a, b) => (b.tuyo ?? 0) - (a.tuyo ?? 0)).slice(0, n);
}

// ---- Tasaciones guardadas ----

type Guardadas = Record<string, Record<string, Tasacion>>;

const almacenPorDefecto = (): AlmacenamientoStash | undefined => (typeof localStorage !== 'undefined' ? localStorage : undefined);

const esObjeto = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

function esTasacion(v: unknown): v is Tasacion {
  return esObjeto(v) && typeof v.enlace === 'string' && typeof v.vendedores === 'number' && typeof v.apartados === 'number'
    && ['alta', 'media', 'baja'].includes(v.confianza as string)
    && (v.estimado === undefined || (typeof v.estimado === 'number' && Number.isFinite(v.estimado)))
    && typeof v.fecha === 'string' && Number.isFinite(Date.parse(v.fecha));
}

function leerTodas(almacen: AlmacenamientoStash | undefined): Guardadas {
  try {
    const leido: unknown = JSON.parse(almacen?.getItem(CLAVE_TASACIONES) ?? '{}');
    if (!esObjeto(leido)) return {};
    return Object.fromEntries(Object.entries(leido).filter(([, v]) => esObjeto(v)).map(([liga, v]) =>
      [liga, Object.fromEntries(Object.entries(v as Record<string, unknown>).filter((e): e is [string, Tasacion] => esTasacion(e[1])))]));
  } catch {
    return {};
  }
}

export function leerTasaciones(liga: string, almacen = almacenPorDefecto()): Record<string, Tasacion> {
  return leerTodas(almacen)[liga] ?? {};
}

export function guardarTasacion(liga: string, clave: string, t: Tasacion, almacen = almacenPorDefecto(), ahora = Date.now()): void {
  const todas = leerTodas(almacen);
  todas[liga] = { ...todas[liga], [clave]: t };
  const vigentes = Object.fromEntries(Object.entries(todas)
    .map(([l, ts]) => [l, Object.fromEntries(Object.entries(ts).filter(([, x]) => ahora - Date.parse(x.fecha) < TASACION_CADUCA_MS))] as const)
    .filter(([, ts]) => Object.keys(ts).length));
  try {
    almacen?.setItem(CLAVE_TASACIONES, JSON.stringify(vigentes));
  } catch {
    // Sin sitio para guardarla: se pierde al volver a leer.
  }
}
