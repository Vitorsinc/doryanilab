// Beneficio real por mapa e histórico: loot (loot.ts) menos lo que costó el mapa. El juego no dice qué waystone ni
// qué tablets se gastaron, así que el coste lo pone el jugador; donde falta, no se inventa.
import type { LootMapa, LootSesion } from './loot';
import type { MapaSesion } from './sesion';

export const CLAVE_COSTE = 'onmypath.mapas.coste';
export const CLAVE_HISTORICO = 'onmypath.mapas.historico';
const MAX_MAPAS = 1000;
/** Mapas medidos y con coste a partir de los cuales la media de un grupo es fiable. */
export const MIN_FIABLE = 3;

export type MonedaCoste = 'exalted' | 'divine' | 'chaos';

export interface ConfigCoste {
  /** null: coste desconocido. */
  waystone: number | null;
  /** Lo que cuestan en total las tablets que se ponen; null si no lleva. */
  tablets: number | null;
  /** Mapas que duran las tablets. */
  usos: number;
  moneda: MonedaCoste;
}

export interface LootGuardado {
  valor: number;
  /** Objetos sin precio o dudosos: no están en `valor`. */
  sinSumar: number;
  /** Mapas que cubre: más de uno si faltó una lectura entre medias. */
  mapas: string[];
}

export interface ParteSesion {
  segundos: number;
  muertes: number;
  loot?: LootGuardado;
}

export interface MapaGuardado {
  liga: string;
  /** Divisa de `coste` y del loot. */
  primaria: string;
  clave: string;
  area: string;
  nombre: string;
  nivel: number;
  inicioMs: number;
  coste: number | null;
  manual?: true;
  /** Ajuste («3.2 exalted») con el que se puso el coste automático: el cambio de divisas no cuenta como otro coste. */
  origen?: string;
  /** Por inicio de sesión: si se retoma el mapa tras cerrar el juego, la sesión empieza de nuevo. */
  sesiones: Record<string, ParteSesion>;
}

type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

function almacenPorDefecto(): Almacen | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}

function leerJson(clave: string, almacen: Almacen | undefined): unknown {
  try {
    return JSON.parse(almacen?.getItem(clave) ?? 'null');
  } catch {
    return null;
  }
}

function escribirJson(clave: string, valor: unknown, almacen: Almacen | undefined): void {
  try {
    almacen?.setItem(clave, JSON.stringify(valor));
  } catch {
    // Sin espacio: se pierde este cambio, no la app.
  }
}

const esImporte = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const esObjeto = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

export function leerConfigCoste(almacen = almacenPorDefecto()): ConfigCoste {
  const leido = leerJson(CLAVE_COSTE, almacen);
  const o = esObjeto(leido) ? leido : {};
  return {
    waystone: esImporte(o.waystone) ? o.waystone : null,
    tablets: esImporte(o.tablets) ? o.tablets : null,
    usos: esImporte(o.usos) && o.usos >= 1 ? o.usos : 10,
    moneda: o.moneda === 'divine' || o.moneda === 'chaos' ? o.moneda : 'exalted',
  };
}

export function guardarConfigCoste(config: ConfigCoste, almacen = almacenPorDefecto()): void {
  escribirJson(CLAVE_COSTE, config, almacen);
}

/** Coste de cada mapa en la moneda del ajuste. */
export function costePorMapa(c: ConfigCoste): number | null {
  return c.waystone === null ? null : c.waystone + (c.tablets ?? 0) / c.usos;
}

/** Lo mismo en la divisa primaria; null si no se sabe el coste o todavía no hay cambio de divisas. */
export function costeEnPrimaria(
  config: ConfigCoste,
  divisas: { aPrimaria(cantidad: number, id: string): number | undefined } | undefined,
): number | null {
  const coste = costePorMapa(config);
  return coste === null ? null : divisas?.aPrimaria(coste, config.moneda) ?? null;
}

function esMapaGuardado(m: unknown): m is MapaGuardado {
  return esObjeto(m)
    && ['liga', 'primaria', 'clave', 'area', 'nombre'].every((k) => typeof m[k] === 'string')
    && typeof m.nivel === 'number' && typeof m.inicioMs === 'number'
    && (m.coste === null || esImporte(m.coste))
    && esObjeto(m.sesiones)
    && Object.values(m.sesiones).every((s) => esObjeto(s) && typeof s.segundos === 'number' && typeof s.muertes === 'number'
      && (s.loot === undefined || (esObjeto(s.loot) && typeof s.loot.valor === 'number' && Array.isArray(s.loot.mapas))));
}

export function leerHistorico(almacen = almacenPorDefecto()): MapaGuardado[] {
  const leido = leerJson(CLAVE_HISTORICO, almacen);
  return Array.isArray(leido) ? leido.filter(esMapaGuardado) : [];
}

export function guardarHistorico(historico: readonly MapaGuardado[], almacen = almacenPorDefecto()): void {
  escribirJson(CLAVE_HISTORICO, historico, almacen);
}

const idDe = (liga: string, clave: string) => `${liga}\n${clave}`;

export interface DatosRegistro {
  liga: string;
  primaria: string;
  inicioSesion: string;
  mapas: readonly MapaSesion[];
  loot: LootSesion | null;
  /** En la primaria; null si no se sabe. */
  costeActual: number | null;
  origenCoste?: string;
}

/** Actualiza lo de esta sesión. Devuelve la misma lista si no cambia nada, para no escribir de más. */
export function registrarMapas(historico: MapaGuardado[], datos: DatosRegistro): MapaGuardado[] {
  const { liga, primaria, inicioSesion, costeActual, origenCoste } = datos;
  const todos = new Map(historico.map((m) => [idDe(m.liga, m.clave), m]));
  let cambia = false;
  for (const m of datos.mapas) {
    const id = idDe(liga, m.clave);
    const previo = todos.get(id);
    const l = datos.loot?.porMapa.get(m.clave);
    // loot.ts solo conserva las últimas visitas: lo que ya se midió no se borra.
    const medido: LootGuardado | undefined = l
      ? { valor: l.valor, sinSumar: l.dudosos + l.sinIdentificar, mapas: [...l.mapas] }
      : previo?.sesiones[inicioSesion]?.loot;
    const nuevo: MapaGuardado = {
      ...previo,
      liga,
      primaria,
      clave: m.clave,
      area: m.area,
      nombre: m.nombre,
      nivel: m.nivel,
      inicioMs: Math.min(m.inicioMs, previo?.inicioMs ?? m.inicioMs),
      coste: previo?.coste ?? null,
      sesiones: { ...previo?.sesiones, [inicioSesion]: { segundos: m.segundos, muertes: m.muertes, ...(medido ? { loot: medido } : {}) } },
    };
    if (nuevo.coste === null && costeActual !== null && !nuevo.manual) {
      nuevo.coste = costeActual;
      if (origenCoste) nuevo.origen = origenCoste;
    }
    if (previo && JSON.stringify(previo) === JSON.stringify(nuevo)) continue;
    todos.set(id, nuevo);
    cambia = true;
  }
  return cambia ? [...todos.values()].sort((a, b) => a.inicioMs - b.inicioMs).slice(-MAX_MAPAS) : historico;
}

/** Pone el coste actual a los mapas de la sesión, salvo a los corregidos a mano. */
export function aplicarCosteASesion(
  historico: MapaGuardado[],
  { liga, inicioSesion, coste, origenCoste }: { liga: string; inicioSesion: string; coste: number; origenCoste?: string },
): MapaGuardado[] {
  let cambia = false;
  const salida = historico.map((m) => {
    if (m.liga !== liga || m.manual || !m.sesiones[inicioSesion] || (m.coste === coste && m.origen === origenCoste)) return m;
    cambia = true;
    return { ...m, coste, origen: origenCoste };
  });
  return cambia ? salida : historico;
}

/** Corrige el coste de un mapa (en la primaria); null vuelve al automático. */
export function ponerCosteManual(historico: MapaGuardado[], liga: string, clave: string, valor: number | null): MapaGuardado[] {
  let cambia = false;
  const salida = historico.map((m) => {
    if (m.liga !== liga || m.clave !== clave) return m;
    cambia = true;
    const { manual: _manual, origen: _origen, ...resto } = m;
    return valor === null || !esImporte(valor) ? { ...resto, coste: null } : { ...resto, coste: valor, manual: true as const };
  });
  return cambia ? salida : historico;
}

/** Loot menos el coste de todos los mapas que cubre; null si falta alguno. */
export function netoDeLoot(loot: Pick<LootMapa, 'valor' | 'mapas'>, costeDe: (clave: string) => number | null | undefined): number | null {
  let neto = loot.valor;
  for (const clave of loot.mapas) {
    const coste = costeDe(clave);
    if (coste === null || coste === undefined) return null;
    neto -= coste;
  }
  return neto;
}

export interface GrupoMapas {
  grupo: string;
  medidos: number;
  /** Tiempo medio por mapa. */
  segundos: number;
  muertes: number;
  loot: number;
  conCoste: number;
  coste: number | null;
  neto: number | null;
  netoHora: number | null;
  lootHora: number | null;
  sinSumar: number;
  fiable: boolean;
}

export interface Comparacion {
  grupos: GrupoMapas[];
  /** Mapas fuera porque su loot va junto con el de otros. */
  agrupados: number;
  /** Mapas medidos a los que les falta el coste. */
  sinCoste: number;
}

export type RangoHistorico = 'todo' | 'hoy' | '7d';

export interface ResumenHistorico {
  mapas: number;
  medidos: number;
  segundos: number;
  muertes: number;
  loot: number;
  conCoste: number;
  coste: number;
  neto: number | null;
  netoHora: number | null;
}

function inicioRangoMs(rango: RangoHistorico, ahoraMs: number): number {
  if (rango === '7d') return ahoraMs - 7 * 86_400_000;
  if (rango === 'hoy') {
    const d = new Date(ahoraMs);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  return 0;
}

/** Elimina un mapa del histórico por liga y clave. */
export function eliminarMapaHistorico(
  historico: readonly MapaGuardado[],
  liga: string,
  clave: string,
): MapaGuardado[] {
  const filtrado = historico.filter((m) => !(m.liga === liga && m.clave === clave));
  return filtrado.length === historico.length ? [...historico] : filtrado;
}

/** Resumen global de la liga (opcionalmente filtrado por rango temporal). */
export function resumenHistorico(
  historico: readonly MapaGuardado[],
  liga: string,
  primaria: string,
  rango: RangoHistorico = 'todo',
  ahoraMs = Date.now(),
): ResumenHistorico {
  const desde = inicioRangoMs(rango, ahoraMs);
  const deLiga = historico.filter((m) => m.liga === liga && m.primaria === primaria && m.inicioMs >= desde);
  let medidos = 0;
  let segundos = 0;
  let muertes = 0;
  let loot = 0;
  let conCoste = 0;
  let coste = 0;
  let neto = 0;
  let segundosCoste = 0;

  for (const m of deLiga) {
    const partes = Object.values(m.sesiones);
    const sMapa = partes.reduce((t, s) => t + s.segundos, 0);
    segundos += sMapa;
    muertes += partes.reduce((t, s) => t + s.muertes, 0);
    const loots = partes.flatMap((s) => (s.loot ? [s.loot] : []));
    if (!loots.length) continue;
    medidos++;
    const valor = loots.reduce((t, l) => t + l.valor, 0);
    loot += valor;
    if (m.coste !== null) {
      conCoste++;
      coste += m.coste;
      neto += valor - m.coste;
      segundosCoste += sMapa;
    }
  }

  return {
    mapas: deLiga.length,
    medidos,
    segundos,
    muertes,
    loot,
    conCoste,
    coste,
    neto: conCoste ? neto : null,
    netoHora: conCoste && segundosCoste >= 1 ? neto / (segundosCoste / 3600) : null,
  };
}

/** Exporta el histórico de la liga a CSV. */
export function exportarHistoricoCsv(
  historico: readonly MapaGuardado[],
  liga: string,
  primaria: string,
): string {
  const escCsv = (v: string | number | null) => {
    const s = v === null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const filas = [['Fecha', 'Mapa', 'Nivel', 'Segundos', 'Muertes', `Loot (${primaria})`, `Coste (${primaria})`, `Neto (${primaria})`].join(',')];
  const deLiga = historico.filter((m) => m.liga === liga && m.primaria === primaria);
  for (const m of deLiga) {
    const partes = Object.values(m.sesiones);
    const segs = partes.reduce((t, s) => t + s.segundos, 0);
    const muertes = partes.reduce((t, s) => t + s.muertes, 0);
    const loots = partes.flatMap((s) => (s.loot ? [s.loot] : []));
    const lootVal = loots.length ? loots.reduce((t, l) => t + l.valor, 0) : null;
    const netoVal = lootVal !== null && m.coste !== null ? lootVal - m.coste : null;
    filas.push([
      new Date(m.inicioMs).toISOString(),
      m.nombre,
      m.nivel,
      Math.round(segs),
      muertes,
      lootVal !== null ? Number(lootVal.toFixed(4)) : null,
      m.coste !== null ? Number(m.coste.toFixed(4)) : null,
      netoVal !== null ? Number(netoVal.toFixed(4)) : null,
    ].map(escCsv).join(','));
  }
  return filas.join('\n');
}

/** Medias por nombre de mapa o por nivel, solo con los mapas cuyo loot es únicamente suyo. */
export function compararMapas(
  historico: readonly MapaGuardado[],
  liga: string,
  primaria: string,
  por: 'nombre' | 'nivel',
  rango: RangoHistorico = 'todo',
  ahoraMs = Date.now(),
): Comparacion {
  const desde = inicioRangoMs(rango, ahoraMs);
  const deLiga = historico.filter((m) => m.liga === liga && m.primaria === primaria && m.inicioMs >= desde);
  const juntos = new Set(deLiga.flatMap((m) => Object.values(m.sesiones).flatMap((s) => (s.loot && s.loot.mapas.length > 1 ? s.loot.mapas : []))));

  interface Suma { n: number; segundos: number; muertes: number; loot: number; sinSumar: number; conCoste: number; coste: number; neto: number; segundosCoste: number }
  const sumas = new Map<string, Suma>();
  let agrupados = 0;
  let sinCoste = 0;
  for (const m of deLiga) {
    if (juntos.has(m.clave)) {
      agrupados++;
      continue;
    }
    const partes = Object.values(m.sesiones);
    const loots = partes.flatMap((s) => (s.loot ? [s.loot] : []));
    if (!loots.length) continue;
    const segundos = partes.reduce((t, s) => t + s.segundos, 0);
    const valor = loots.reduce((t, l) => t + l.valor, 0);
    const clave = por === 'nivel' ? String(m.nivel) : m.nombre;
    const g = sumas.get(clave) ?? { n: 0, segundos: 0, muertes: 0, loot: 0, sinSumar: 0, conCoste: 0, coste: 0, neto: 0, segundosCoste: 0 };
    g.n++;
    g.segundos += segundos;
    g.muertes += partes.reduce((t, s) => t + s.muertes, 0);
    g.loot += valor;
    g.sinSumar += loots.reduce((t, l) => t + l.sinSumar, 0);
    if (m.coste === null) sinCoste++;
    else {
      g.conCoste++;
      g.coste += m.coste;
      g.neto += valor - m.coste;
      g.segundosCoste += segundos;
    }
    sumas.set(clave, g);
  }

  const porHora = (valor: number, segundos: number) => (segundos >= 1 ? valor / (segundos / 3600) : null);
  const grupos: GrupoMapas[] = [...sumas].map(([grupo, g]) => ({
    grupo,
    medidos: g.n,
    segundos: g.segundos / g.n,
    muertes: g.muertes,
    loot: g.loot / g.n,
    conCoste: g.conCoste,
    coste: g.conCoste ? g.coste / g.conCoste : null,
    neto: g.conCoste ? g.neto / g.conCoste : null,
    netoHora: porHora(g.neto, g.segundosCoste),
    lootHora: porHora(g.loot, g.segundos),
    sinSumar: g.sinSumar,
    fiable: g.conCoste >= MIN_FIABLE,
  }));
  const prioridad = (g: GrupoMapas) => (g.fiable ? 0 : g.conCoste ? 1 : 2);
  const ritmo = (g: GrupoMapas) => (g.conCoste ? g.netoHora : g.lootHora) ?? -Infinity;
  grupos.sort((a, b) => prioridad(a) - prioridad(b) || ritmo(b) - ritmo(a));
  return { grupos, agrupados, sinCoste };
}
