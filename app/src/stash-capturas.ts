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
/** Se comparan 12 de sus 16 filas, como en stash.rs: el borde de nuestra etiqueta puede pisar las de abajo. */
const BYTES_ICONO = 16 * 12 * 3;
/** Lado de `imagen`; el mismo que en stash.rs. */
export const LADO_IMAGEN_STASH = 48;
/** Diferencia media hasta la que dos objetos con el mismo dibujo llevan el mismo nivel escrito en la esquina. */
const NIVEL_IGUAL = 5;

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
  /** Lo que se ve en un hueco sin objeto fijo (RGB de 48×48), mientras no se sepa qué es. */
  imagen?: string | null;
  /** Objetos de poe.ninja con ese dibujo; si solo hay uno, es ese. */
  posibles?: string[];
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
  /** Iconos vistos en huecos libres; con `imagen` si otros objetos comparten el dibujo y solo cambia el nivel escrito. */
  iconos: { nombre: string; icono: string; imagen?: string }[];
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
  for (const { id, tipo, objeto, cantidad, aproximada, icono, imagen, visible } of lectura.casillas) {
    if (visible) {
      if (cantidad === 0) continue;
      const casilla: CasillaStash = { id, tipo, objeto, cantidad, aproximada, icono, ...(imagen ? { imagen } : {}) };
      casillas.push(imagen ? conLoReconocido(casilla, antes.get(id)) : casilla);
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

/** Apunta los objetos que puede haber en cada hueco según su imagen y devuelve la lectura, si sigue siendo la misma. */
export function guardarPosibles(
  liga: string,
  pestana: string,
  fecha: string,
  posibles: ReadonlyMap<string, string[]>,
  almacen = almacenPorDefecto(),
): CapturaStash | undefined {
  const capturas = leerCapturas(liga, almacen);
  const captura = capturas[pestana];
  if (captura?.fecha !== fecha) return undefined;
  for (const c of captura.casillas) {
    const p = posibles.get(c.id);
    if (!p?.length) continue;
    c.posibles = p;
    if (p.length === 1) delete c.imagen; // ya se sabe qué es
  }
  guardarCapturas(liga, capturas, almacen);
  return captura;
}

/** Si en el hueco sigue lo mismo que en la lectura anterior, no hace falta volver a averiguar qué es. */
function conLoReconocido(c: CasillaStash, previa: CasillaStash | undefined): CasillaStash {
  if (!previa?.posibles?.length || !c.icono || !previa.icono || !mismoIcono(c.icono, previa.icono)) return c;
  const { imagen, ...resto } = c;
  if (previa.posibles.length === 1) return { ...resto, posibles: previa.posibles };
  return mismoNivel(imagen, previa.imagen) ? { ...c, posibles: previa.posibles } : c;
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
      const imagen = (casilla.posibles?.length ?? 0) > 1 ? casilla.imagen : undefined;
      const nuevo = { nombre, icono: icono ?? '', ...(imagen ? { imagen } : {}) };
      if (icono) nombres.iconos = [nuevo, ...nombres.iconos.filter((i) => !(mismoIcono(i.icono, icono) && mismoNivel(i.imagen, imagen)))].slice(0, MAX_ICONOS);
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
  const hasta = Math.min(x.length, BYTES_ICONO);
  let suma = 0;
  for (let i = 0; i < hasta; i++) suma += Math.abs(x[i] - y[i]);
  return suma / hasta;
}

function mismoIcono(a: string, b: string): boolean {
  return distanciaIconos(a, b) <= ICONO_IGUAL;
}

/** Compara la esquina de abajo a la derecha, donde el juego escribe el nivel. Sin las dos imágenes no hay nada que comparar. */
function mismoNivel(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return true;
  const [x, y] = [decodificarBase64(a), decodificarBase64(b)];
  const lado = LADO_IMAGEN_STASH;
  if (x.length !== lado * lado * 3 || y.length !== x.length) return false;
  let suma = 0;
  let n = 0;
  for (let f = Math.round(lado * 0.6); f < lado * 0.9; f++) {
    for (let i = (f * lado + lado / 2) * 3; i < (f + 1) * lado * 3; i++, n++) suma += Math.abs(x[i] - y[i]);
  }
  return suma / n <= NIVEL_IGUAL;
}

/** Objeto de un hueco, o undefined si no es seguro. Lo que haya dicho el usuario manda sobre lo reconocido. */
export function nombreDeCasilla(pestana: string, c: CasillaStash, nombres: NombresStash): string | undefined {
  if (c.tipo === 'fijo') return c.objeto ?? undefined;
  const reconocido = c.posibles?.length === 1 ? c.posibles[0] : undefined;
  if (c.tipo !== 'libre') return nombres.huecos[`${pestana}:${c.id}`] ?? reconocido;
  let mejor: { nombre: string; d: number } | undefined;
  for (const i of c.icono ? nombres.iconos : []) {
    const d = distanciaIconos(c.icono!, i.icono);
    if (d <= ICONO_IGUAL && (!mejor || d < mejor.d) && mismoNivel(c.imagen, i.imagen)) mejor = { nombre: i.nombre, d };
  }
  return mejor?.nombre ?? reconocido;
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

function normalizarTooltip(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function distanciaLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const coste = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + coste);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

/**
 * Empareja las líneas de OCR de un tooltip (o el nombre exacto de Ctrl+C) con un objeto conocido del catálogo.
 * Compara líneas completas y parejas seguidas para no confundirse con menciones dentro de la descripción
 * («your next Exalted Orb will…»). En Uncut Gems combina el título con la línea «Level: N».
 */
export function objetoDeTooltip(lineas: readonly string[], catalogo: readonly string[]): string | undefined {
  const base = lineas.map(normalizarTooltip).filter(Boolean);
  if (!base.length) return undefined;
  const textos = [...base];
  for (let i = 0; i + 1 < base.length; i++) textos.push(`${base[i]} ${base[i + 1]}`);

  // En Uncut Gems el título es «Uncut Skill Gem» y el nivel va aparte («Level: 19» o «Gem Level: 19»).
  const nivel = lineas.map((l) => /\b(?:gem\s+)?level\s*[:.]?\s*(\d{1,2})\b/i.exec(l)?.[1]).find(Boolean);
  if (nivel) {
    for (const t of base) {
      if (t.includes('uncut') && !t.includes('level')) textos.push(`${t} level ${nivel}`);
    }
  }

  let mejor: { nombre: string; puntos: number } | undefined;
  for (const nombre of catalogo) {
    const n = normalizarTooltip(nombre);
    if (n.length < 4) continue;
    const maxD = n.length <= 5 ? 0 : n.length <= 9 ? 1 : n.length <= 19 ? 2 : 3;
    for (const t of textos) {
      let d: number;
      if (t.length <= n.length + 4 && t.includes(n)) d = 0;
      else if (Math.abs(t.length - n.length) <= maxD) d = distanciaLevenshtein(t, n);
      else continue;
      if (d > maxD) continue;
      const puntos = n.length - 3 * d;
      if (!mejor || puntos > mejor.puntos) mejor = { nombre, puntos };
    }
  }
  return mejor?.nombre;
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
      casilla: { id: c.id, falta, aproximada: c.aproximada, ...(nombre ? {} : { imagen: c.imagen ?? undefined, posibles: c.posibles }), ...(nombre && c.tipo !== 'fijo' ? { nombrePuesto: true } : {}) },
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
      hueco: c.id,
      x: c.x,
      y: c.y,
      ancho: c.lado,
      alto: c.lado,
      texto: duda ? '?' : precio,
      estado: duda || valorPrimaria === undefined ? 'desconocido' : 'ok',
      mejor: valorPrimaria !== undefined && valorPrimaria > 0 && valorPrimaria >= maximo,
      modo: 'celda',
      dy: 4,
    });
  }
  etiquetas.push({ ...etiquetaDePanel(lectura, textoTotal(valorada, formatear), 'ok'), ojo: lectura.pestana });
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
