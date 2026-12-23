// Pestañas del stash leídas por captura (núcleo en Rust: stash.rs): nombres de los huecos sin objeto fijo, valoración con
// poe.ninja, última lectura de cada pestaña por liga y suma con las pestañas públicas sin contar nada dos veces.
import { tx } from './i18n';
import type { EtiquetaRune } from './etiquetas-pos';
import type { Ninja } from './ninja';
import { decodificarBase64 } from './ritual';
import type { AlmacenamientoStash, ListadoStash, PestanaValorada, ValoracionStash } from './stash';

export const CLAVE_CAPTURAS_STASH = 'onmypath.stash.capturas';
export const CLAVE_NOMBRES_STASH = 'onmypath.stash.nombres';
export const CLAVE_PUBLICAS_STASH = 'onmypath.stash.publicas';

/** Diferencia media por canal (0-255) hasta la que dos iconos son el mismo objeto; la misma que en stash.rs. */
const ICONO_IGUAL = 2;
const MAX_ICONOS = 200;

export type TipoHueco = 'fijo' | 'por-confirmar' | 'libre' | 'desconocido';

export interface CasillaStash {
  /** Posición del hueco a 1440p («x,y»). */
  id: string;
  tipo: TipoHueco;
  objeto: string | null;
  /** Unidades; null si hay algo y no se ha podido leer cuánto. */
  cantidad: number | null;
  aproximada: boolean;
  icono: string | null;
}

/** Lo que manda el núcleo en `stash-leido`. */
export interface LecturaStash {
  ancho: number;
  alto: number;
  pestana: string;
  nombre: string;
  casillas: (CasillaStash & { x: number; y: number; lado: number; visible: boolean })[];
}

export interface CapturaStash {
  nombre: string;
  fecha: string;
  /** Solo los huecos con algo dentro. */
  casillas: CasillaStash[];
  /** Huecos que estaban tapados y de los que no se sabe nada. */
  tapadas?: string[];
}

/** Última lectura de cada pestaña de una liga, por id de pestaña. */
export type CapturasLiga = Record<string, CapturaStash>;

/** Lo que el usuario ha dicho que hay en los huecos que no tienen un objeto seguro. */
export interface NombresStash {
  /** «pestaña:x,y» → objeto. */
  huecos: Record<string, string>;
  /** Iconos vistos en huecos libres. */
  iconos: { nombre: string; icono: string }[];
}

export interface LecturaPublica {
  cuenta: string;
  fecha: string;
  items: ListadoStash[];
}

type FuentePrecios = Pick<Ninja, 'buscarExchange' | 'divisas'>;

// ---- Almacenamiento ----

function almacenPorDefecto(): AlmacenamientoStash | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}

function leerObjeto(clave: string, almacen: AlmacenamientoStash | undefined): Record<string, unknown> {
  try {
    const o: unknown = JSON.parse(almacen?.getItem(clave) ?? '{}');
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function escribir(clave: string, valor: unknown, almacen: AlmacenamientoStash | undefined): void {
  try {
    almacen?.setItem(clave, JSON.stringify(valor));
  } catch {
    // Sin espacio o sin almacenamiento: se pierde esta lectura, no la app.
  }
}

export function leerCapturas(liga: string, almacen = almacenPorDefecto()): CapturasLiga {
  const deLiga = leerObjeto(CLAVE_CAPTURAS_STASH, almacen)[liga];
  if (!deLiga || typeof deLiga !== 'object') return {};
  return Object.fromEntries(
    Object.entries(deLiga as CapturasLiga).filter(([, c]) => c && typeof c.fecha === 'string' && Array.isArray(c.casillas)),
  );
}

function guardarCapturas(liga: string, capturas: CapturasLiga, almacen: AlmacenamientoStash | undefined): void {
  escribir(CLAVE_CAPTURAS_STASH, { ...leerObjeto(CLAVE_CAPTURAS_STASH, almacen), [liga]: capturas }, almacen);
}

/** Guarda una lectura. Los huecos tapados conservan lo que se leyó en ellos la última vez. */
export function guardarLectura(
  liga: string,
  lectura: LecturaStash,
  fecha: Date = new Date(),
  almacen = almacenPorDefecto(),
): CapturaStash {
  const capturas = leerCapturas(liga, almacen);
  const antes = new Map(capturas[lectura.pestana]?.casillas.map((c) => [c.id, c]));
  const tapadasAntes = capturas[lectura.pestana]?.tapadas;
  const casillas: CasillaStash[] = [];
  const tapadas: string[] = [];
  for (const { id, tipo, objeto, cantidad, aproximada, icono, visible } of lectura.casillas) {
    if (visible) {
      if (cantidad !== 0) casillas.push({ id, tipo, objeto, cantidad, aproximada, icono });
      continue;
    }
    const previa = antes.get(id);
    if (previa) casillas.push(previa);
    else if (!capturas[lectura.pestana] || tapadasAntes?.includes(id)) tapadas.push(id);
  }
  const captura = { nombre: lectura.nombre, fecha: fecha.toISOString(), casillas, ...(tapadas.length ? { tapadas } : {}) };
  guardarCapturas(liga, { ...capturas, [lectura.pestana]: captura }, almacen);
  return captura;
}

export function quitarCaptura(liga: string, pestana: string, almacen = almacenPorDefecto()): void {
  const capturas = leerCapturas(liga, almacen);
  delete capturas[pestana];
  guardarCapturas(liga, capturas, almacen);
}

export function leerNombres(almacen = almacenPorDefecto()): NombresStash {
  const o = leerObjeto(CLAVE_NOMBRES_STASH, almacen) as Partial<NombresStash>;
  return {
    huecos: o.huecos && typeof o.huecos === 'object' ? o.huecos : {},
    iconos: Array.isArray(o.iconos) ? o.iconos.filter((i) => typeof i?.nombre === 'string' && typeof i.icono === 'string') : [],
  };
}

/**
 * Corrige un hueco dudoso. El nombre se recuerda para siempre; la cantidad, hasta la próxima lectura. Devuelve false si
 * algo no se ha podido guardar: la pestaña ya no está o el hueco no tiene icono por el que recordarlo.
 */
export function corregirCasilla(
  liga: string,
  pestana: string,
  id: string,
  correccion: { nombre?: string; cantidad?: number },
  almacen = almacenPorDefecto(),
): boolean {
  const capturas = leerCapturas(liga, almacen);
  const casilla = capturas[pestana]?.casillas.find((c) => c.id === id);
  if (!casilla) return false;
  let guardada = true;
  const nombre = correccion.nombre?.trim();
  if (nombre) {
    const nombres = leerNombres(almacen);
    if (casilla.tipo === 'libre') {
      // En un hueco libre lo que identifica al objeto es su icono, no la posición.
      const icono = casilla.icono;
      if (icono) nombres.iconos = [{ nombre, icono }, ...nombres.iconos.filter((i) => !mismoIcono(i.icono, icono))].slice(0, MAX_ICONOS);
      else guardada = false;
    } else {
      nombres.huecos[`${pestana}:${id}`] = nombre;
    }
    escribir(CLAVE_NOMBRES_STASH, nombres, almacen);
  }
  const { cantidad } = correccion;
  if (cantidad !== undefined && Number.isInteger(cantidad) && cantidad > 0) {
    casilla.cantidad = cantidad;
    casilla.aproximada = false;
    guardarCapturas(liga, capturas, almacen);
  }
  return guardada;
}

export function leerPublicas(liga: string, almacen = almacenPorDefecto()): LecturaPublica | undefined {
  const p = leerObjeto(CLAVE_PUBLICAS_STASH, almacen)[liga] as LecturaPublica | undefined;
  return p && typeof p.cuenta === 'string' && typeof p.fecha === 'string' && Array.isArray(p.items) ? p : undefined;
}

export function guardarPublicas(liga: string, lectura: LecturaPublica, almacen = almacenPorDefecto()): void {
  escribir(CLAVE_PUBLICAS_STASH, { ...leerObjeto(CLAVE_PUBLICAS_STASH, almacen), [liga]: lectura }, almacen);
}

// ---- Nombres y precios ----

function distanciaIconos(a: string, b: string): number {
  const x = decodificarBase64(a);
  const y = decodificarBase64(b);
  if (!x.length || x.length !== y.length) return Infinity;
  let suma = 0;
  for (let i = 0; i < x.length; i++) suma += Math.abs(x[i] - y[i]);
  return suma / x.length;
}

function mismoIcono(a: string, b: string): boolean {
  return distanciaIconos(a, b) <= ICONO_IGUAL;
}

/** Objeto de un hueco, o undefined si no es seguro. */
export function nombreDeCasilla(pestana: string, c: CasillaStash, nombres: NombresStash): string | undefined {
  if (c.tipo === 'fijo') return c.objeto ?? undefined;
  if (c.tipo !== 'libre') return nombres.huecos[`${pestana}:${c.id}`];
  let mejor: { nombre: string; d: number } | undefined;
  for (const i of c.icono ? nombres.iconos : []) {
    const d = distanciaIconos(c.icono!, i.icono);
    if (d <= ICONO_IGUAL && (!mejor || d < mejor.d)) mejor = { nombre: i.nombre, d };
  }
  return mejor?.nombre;
}

/** Valor de una unidad en la divisa primaria. */
function precioUnidad(nombre: string, fuente: FuentePrecios): number | undefined {
  const p = fuente.buscarExchange(nombre)?.valor;
  if (p !== undefined) return p;
  // La divisa primaria no siempre sale en la lista de precios de poe.ninja.
  for (const [id, n] of fuente.divisas.nombres) {
    if (n.toLowerCase() === nombre.toLowerCase()) return fuente.divisas.aPrimaria(1, id);
  }
  return undefined;
}

/** Valora una pestaña leída por captura con el mismo formato que las públicas. */
export function valorarCaptura(id: string, captura: CapturaStash, nombres: NombresStash, fuente: FuentePrecios): PestanaValorada {
  const items: ListadoStash[] = [];
  let valor = 0;
  let sinValorar = 0;
  let dudosos = 0;
  for (const c of captura.casillas) {
    const nombre = nombreDeCasilla(id, c, nombres);
    const falta = [...(nombre ? [] : ['nombre' as const]), ...(c.cantidad === null ? ['cantidad' as const] : [])];
    const unidad = nombre ? precioUnidad(nombre, fuente) : undefined;
    const valorPrimaria = !falta.length && unidad !== undefined ? unidad * c.cantidad! : undefined;
    if (falta.length) dudosos++;
    else if (valorPrimaria === undefined) sinValorar++;
    else valor += valorPrimaria;
    const icono = nombre ? fuente.buscarExchange(nombre)?.icono : undefined;
    items.push({
      pestaña: captura.nombre,
      nombre: nombre ?? c.objeto ?? tx('Objeto sin identificar'),
      base: '',
      ...(icono ? { icono } : {}),
      cantidad: c.cantidad ?? 0,
      precio: { cantidad: unidad ?? 0, divisa: fuente.divisas.primaria },
      valorPrimaria,
      indexado: captura.fecha,
      rareza: 'currency',
      casilla: { id: c.id, falta, aproximada: c.aproximada, ...(nombre && c.tipo !== 'fijo' ? { nombrePuesto: true } : {}) },
    });
  }
  items.sort((a, b) =>
    b.casilla!.falta.length - a.casilla!.falta.length
    || (b.valorPrimaria ?? -1) - (a.valorPrimaria ?? -1)
    || a.nombre.localeCompare(b.nombre, 'es'));
  return { nombre: captura.nombre, items, valor, sinValorar, captura: { id, fecha: captura.fecha, dudosos } };
}

/**
 * ¿Es `publica` la misma pestaña que se leyó por captura? Lo es si casi todo lo que lista está en la captura y al menos la
 * mitad con la misma cantidad. Unos pocos orbes sueltos a la venta en otra pestaña no cumplen lo segundo.
 */
function esLaMisma(publica: PestanaValorada, captura: PestanaValorada): boolean {
  const cantidades = new Map(captura.items.map((i) => [i.nombre.toLowerCase(), i]));
  let nombres = 0;
  let iguales = 0;
  for (const p of publica.items) {
    const c = cantidades.get(p.nombre.toLowerCase());
    if (!c) continue;
    nombres++;
    const margen = c.casilla?.aproximada ? 100 : 0;
    if (p.cantidad >= c.cantidad && p.cantidad <= c.cantidad + margen) iguales++;
  }
  return nombres > 0 && nombres >= publica.items.length * 0.8 && iguales >= nombres / 2;
}

/**
 * Une las pestañas públicas y las leídas por captura. Si una pestaña está en los dos lados, los objetos que tienes a la
 * venta cuentan por el precio que les pusiste y de la captura solo se suma el resto.
 */
export function combinar(publicas: ValoracionStash | undefined, capturas: readonly PestanaValorada[], divisaPrimaria: string): ValoracionStash {
  const dePublicas = publicas?.pestañas ?? [];
  const deCapturas = capturas.map((c) => {
    const repetidas = dePublicas.filter((p) => esLaMisma(p, c));
    if (!repetidas.length) return c;
    const listados = new Set(repetidas.flatMap((p) => p.items.map((i) => i.nombre.toLowerCase())));
    const items = c.items.filter((i) => i.casilla?.falta.length || !listados.has(i.nombre.toLowerCase()));
    return {
      ...c,
      items,
      valor: items.reduce((s, i) => s + (i.valorPrimaria ?? 0), 0),
      sinValorar: items.filter((i) => !i.casilla?.falta.length && i.valorPrimaria === undefined).length,
      captura: { ...c.captura!, publica: repetidas[0].nombre },
    };
  });
  const pestañas = [...dePublicas, ...deCapturas].sort((a, b) => b.valor - a.valor || a.nombre.localeCompare(b.nombre, 'es'));
  return {
    total: pestañas.reduce((s, p) => s + p.valor, 0),
    divisaPrimaria,
    items: pestañas.flatMap((p) => p.items),
    pestañas,
    sinValorar: pestañas.reduce((s, p) => s + p.sinValorar, 0),
  };
}

// ---- Etiquetas sobre el juego ----

/** Precio sobre cada hueco con algo dentro, y debajo del panel el total de la pestaña. */
export function etiquetasDeLectura(
  lectura: LecturaStash,
  valorada: PestanaValorada,
  formatear: (valorPrimaria: number) => string,
): EtiquetaRune[] {
  const cajas = new Map(lectura.casillas.map((c) => [c.id, c]));
  const maximo = Math.max(0, ...valorada.items.map((i) => i.valorPrimaria ?? 0));
  const etiquetas: EtiquetaRune[] = [];
  for (const i of valorada.items) {
    const c = cajas.get(i.casilla!.id);
    if (!c?.visible) continue;
    const duda = i.casilla!.falta.length > 0;
    const { valorPrimaria } = i;
    const precio = valorPrimaria === undefined ? '—' : `${i.casilla!.aproximada ? '≈ ' : ''}${formatear(valorPrimaria)}`;
    etiquetas.push({
      x: c.x,
      y: c.y,
      ancho: c.lado,
      alto: c.lado,
      texto: duda ? '?' : precio,
      estado: duda || valorPrimaria === undefined ? 'desconocido' : 'ok',
      mejor: valorPrimaria !== undefined && valorPrimaria > 0 && valorPrimaria >= maximo,
      modo: 'celda',
    });
  }
  etiquetas.push(etiquetaDePanel(lectura, textoTotal(valorada, formatear), 'ok'));
  return etiquetas;
}

function textoTotal(p: PestanaValorada, formatear: (v: number) => string): string {
  const fuera = [
    ...(p.captura?.dudosos ? [tx`${p.captura.dudosos} «?» sin contar`] : []),
    ...(p.sinValorar ? [tx`${p.sinValorar} sin precio`] : []),
  ];
  return [`${p.nombre}: ${formatear(p.valor)}`, ...fuera].join(' · ');
}

/** Texto en el hueco libre que queda entre el stash y los orbes de vida. */
export function etiquetaDePanel(lectura: Pick<LecturaStash, 'alto'>, texto: string, estado: EtiquetaRune['estado']): EtiquetaRune {
  const e = lectura.alto / 1440;
  return { x: Math.round(30 * e), y: Math.round(1026 * e), ancho: 0, alto: Math.round(24 * e), texto, estado, mejor: false };
}
