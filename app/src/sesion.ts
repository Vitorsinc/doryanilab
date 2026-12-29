// Sesión de juego a partir del registro del cliente (logs/Client.txt, leído en Rust: registro.rs)
// y beneficio estimado con la diferencia de Patrimonio (pestañas públicas) desde el inicio de la sesión.

export type TipoArea = 'mapas' | 'escondite' | 'ciudad' | 'campana' | 'otros';

export interface EventoArea {
  hora: string;
  area: string;
  nivel: number;
  semilla: number;
  /** Nombre que escribe el juego, en su idioma; vacío si el registro aún no lo trae. */
  nombre?: string;
}

export interface DatosSesion {
  inicio: string;
  fin: string;
  areas: EventoArea[];
  muertes: { hora: string; nombre: string }[];
}

export interface EstadoSesionRust {
  archivo: string | null;
  modificado_hace: number | null;
  sesion: DatosSesion | null;
}

export interface ResumenSesion {
  inicioMs: number;
  finMs: number;
  /** El juego sigue escribiendo el registro: la sesión continúa. */
  enCurso: boolean;
  totalS: number;
  porTipo: Record<TipoArea, number>;
  /** Mapas distintos (área + semilla): volver al mismo mapa desde el escondite no cuenta dos veces. */
  mapas: number;
  muertes: number;
}

/** El registro se considera vivo si se escribió hace menos de esto. */
export const SESION_VIVA_S = 10 * 60;

/** «2026/12/19 01:35:33» (hora local del PC) → milisegundos. */
export function horaRegistroMs(hora: string): number {
  const m = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(hora);
  if (!m) return NaN;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
}

/** Mapas del Atlas y destinos que se abren como un mapa: logbooks, jefe de Ritual, Hive de Breach y castillos. */
const MAPA_CON_FICHA = /^(Map|ExpeditionLogBook_|RitualLeagueBoss|ChayulaLeague_Tower|Conquerors_Castle_)/i;

/** Área que cuenta como un mapa propio en la sesión; el resto son zonas a las que se entra desde un mapa. */
export const esMapaPropio = (area: string): boolean => MAPA_CON_FICHA.test(area) && tipoArea(area) === 'mapas';

export function tipoArea(area: string): TipoArea {
  if (/^Hideout/i.test(area)) return 'escondite';
  if (/town|caravan/i.test(area) || /Hub/.test(area)) return 'ciudad';
  if (MAPA_CON_FICHA.test(area)) return 'mapas';
  if (/^(Map|Incursion|Abyss|Sanctum|Breach|Ritual|Delirium|Expedition)/i.test(area) || /Endgame/i.test(area)) return 'mapas';
  if (/^(G\d+_|Conquerors_|C_G\d)/.test(area)) return 'campana';
  return 'otros';
}

export function resumirSesion(estado: EstadoSesionRust, ahoraMs: number = Date.now()): ResumenSesion | null {
  const s = estado.sesion;
  if (!s) return null;
  const inicioMs = horaRegistroMs(s.inicio);
  if (!Number.isFinite(inicioMs)) return null;
  const enCurso = estado.modificado_hace !== null && estado.modificado_hace < SESION_VIVA_S;
  const finRegistro = horaRegistroMs(s.fin);
  const finMs = Math.max(inicioMs, enCurso ? ahoraMs : Number.isFinite(finRegistro) ? finRegistro : inicioMs);

  const porTipo: Record<TipoArea, number> = { mapas: 0, escondite: 0, ciudad: 0, campana: 0, otros: 0 };
  const vistos = new Set<string>();
  s.areas.forEach((ev, i) => {
    const desde = horaRegistroMs(ev.hora);
    const siguiente = i + 1 < s.areas.length ? horaRegistroMs(s.areas[i + 1].hora) : finMs;
    if (!Number.isFinite(desde) || !Number.isFinite(siguiente)) return;
    const seg = Math.max(0, Math.min(siguiente, finMs) - desde) / 1000;
    const tipo = tipoArea(ev.area);
    porTipo[tipo] += seg;
    if (esMapaPropio(ev.area)) vistos.add(claveMapa(ev));
  });

  return {
    inicioMs,
    finMs,
    enCurso,
    totalS: (finMs - inicioMs) / 1000,
    porTipo,
    mapas: vistos.size,
    muertes: muertesPersonaje(s.muertes),
  };
}

/**
 * En grupo también aparecen las muertes de los compañeros: se cuentan solo las del nombre que más se repite,
 * que en una sesión normal es el propio personaje.
 */
export function muertesPersonaje(muertes: readonly { nombre: string }[]): number {
  const cuenta = new Map<string, number>();
  for (const m of muertes) cuenta.set(m.nombre, (cuenta.get(m.nombre) ?? 0) + 1);
  return Math.max(0, ...cuenta.values());
}

export function formatearDuracion(segundos: number): string {
  const min = Math.round(Math.max(0, segundos) / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** «4m 18s». Se redondea antes de separar para que no salga «0m 60s». */
export function minutosSegundos(segundos: number): string {
  const s = Math.round(Math.max(0, segundos));
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}

// ---- Beneficio: diferencia de Patrimonio desde la primera lectura hecha en esta sesión ----

export const CLAVE_BASE_SESION = 'onmypath.sesion.base.v2';

export interface BaseSesion {
  /** Hora de inicio de la sesión del registro a la que pertenece («2026/12/19 00:14:38»). */
  inicio: string;
  liga: string;
  /** Divisa primaria en la que está expresado `total` (p. ej. 'divine', 'chaos', 'exalted'). */
  primaria?: string;
  total: number;
  /** ISO de la lectura de Patrimonio usada como punto de partida. */
  fecha: string;
}

/**
 * Decide el punto de partida tras una lectura de Patrimonio: se conserva el de la misma sesión, liga y divisa,
 * y si no hay (sesión nueva, liga distinta o cambio de divisa) esta lectura pasa a serlo.
 */
export function actualizarBase(
  base: BaseSesion | null,
  inicioSesion: string,
  liga: string,
  total: number,
  fecha: string,
  primaria?: string,
): BaseSesion {
  if (
    base
    && base.inicio === inicioSesion
    && base.liga === liga
    && (!primaria || base.primaria === primaria)
  ) {
    return base;
  }
  return { inicio: inicioSesion, liga, ...(primaria ? { primaria } : {}), total, fecha };
}

/** Cuánto aportaba a Patrimonio una pestaña (o el conjunto de las públicas) antes y después de una lectura. */
export interface CambioFuente {
  antes?: { valor: number; fecha: string };
  valor: number;
  /** El cambio no viene del juego: se ha corregido un hueco o se ha quitado la pestaña. */
  ajeno?: boolean;
}

/**
 * Leer por primera vez en la sesión algo que ya estaba en el stash, o corregirlo, no es beneficio: la diferencia pasa al
 * punto de partida.
 */
export function ajustarBase(base: BaseSesion, cambios: readonly CambioFuente[], inicioMs: number): BaseSesion {
  const ajeno = cambios
    .filter((c) => c.ajeno || !c.antes || Date.parse(c.antes.fecha) < inicioMs)
    .reduce((s, c) => s + c.valor - (c.antes?.valor ?? 0), 0);
  return ajeno === 0 ? base : { ...base, total: base.total + ajeno };
}

export interface LecturaBase {
  inicio: string;
  liga: string;
  primaria?: string;
  total: number;
  fecha: string;
  cambios?: readonly CambioFuente[];
}

/**
 * Calcula el nuevo punto de partida tras una lectura de Patrimonio e indica si se ha procesado
 * (para descartar `cambios` y no volver a aplicarlos en refrescos posteriores).
 */
export function siguienteBase(
  base: BaseSesion | null,
  lectura: LecturaBase,
): { base: BaseSesion | null; procesada: boolean } {
  const inicioMs = horaRegistroMs(lectura.inicio);
  if (!Number.isFinite(inicioMs) || Date.parse(lectura.fecha) < inicioMs) {
    return { base, procesada: false };
  }
  let nueva = actualizarBase(base, lectura.inicio, lectura.liga, lectura.total, lectura.fecha, lectura.primaria);
  if (nueva === base && lectura.cambios) nueva = ajustarBase(base, lectura.cambios, inicioMs);
  return { base: nueva, procesada: true };
}

export interface BeneficioSesion {
  /** Beneficio en la divisa primaria (null si aún no hay punto de partida de esta sesión). */
  valor: number | null;
  /** Ritmo por hora desde el punto de partida (null si ha pasado muy poco tiempo). */
  porHora: number | null;
}

export function calcularBeneficio(
  base: BaseSesion | null,
  inicioSesion: string,
  liga: string,
  totalActual: number | undefined,
  fechaActualMs: number,
  primaria?: string,
): BeneficioSesion {
  if (
    !base
    || base.inicio !== inicioSesion
    || base.liga !== liga
    || (primaria && base.primaria !== primaria)
    || totalActual === undefined
  ) {
    return { valor: null, porHora: null };
  }
  const valor = totalActual - base.total;
  const horas = (fechaActualMs - Date.parse(base.fecha)) / 3_600_000;
  return { valor, porHora: horas >= 0.25 ? valor / horas : null };
}

/** Mapas empezados entre la primera y la última lectura de Patrimonio: los que entran en el beneficio medido. */
export function mapasMedidos<T extends { inicioMs: number }>(mapas: readonly T[], base: BaseSesion, ultimaLecturaMs: number): T[] {
  const desde = Date.parse(base.fecha);
  return mapas.filter((m) => m.inicioMs >= desde && m.inicioMs < ultimaLecturaMs);
}

export function leerBase(almacen: Pick<Storage, 'getItem'> | undefined): BaseSesion | null {
  try {
    const o = JSON.parse(almacen?.getItem(CLAVE_BASE_SESION) ?? 'null');
    if (o && typeof o.inicio === 'string' && typeof o.liga === 'string' && typeof o.total === 'number' && typeof o.fecha === 'string') {
      return o;
    }
  } catch {
    /* valor no válido */
  }
  return null;
}

// ---- Mapas de la sesión ----

export interface MapaSesion {
  /** `claveMapa`: volver al mismo mapa no lo repite. */
  clave: string;
  /** Id interno («MapMausoleum») y nombre legible («Mausoleum»). */
  area: string;
  nombre: string;
  nivel: number;
  /** Primera entrada al mapa (ms). */
  inicioMs: number;
  /** Tiempo dentro del mapa, sumando las veces que se entró (sin contar escondite entre medias). */
  segundos: number;
  muertes: number;
}

/** Un mapa concreto: área y semilla. */
export function claveMapa(ev: Pick<EventoArea, 'area' | 'semilla'>): string {
  return `${ev.area}#${ev.semilla}`;
}

/** «MapWaywardIsle» → «Wayward Isle». Solo de respaldo: el código no siempre coincide con el nombre del juego. */
export function nombreArea(area: string): string {
  return area.replace(/^Map_?/, '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim() || area;
}

/** Mapas distintos de la sesión (área + semilla), en orden de entrada, con su tiempo y muertes. */
export function mapasDeSesion(estado: EstadoSesionRust, ahoraMs: number = Date.now()): MapaSesion[] {
  const s = estado.sesion;
  const r = resumirSesion(estado, ahoraMs);
  if (!s || !r) return [];
  // Las muertes que cuentan son las del personaje (el nombre que más se repite).
  const cuenta = new Map<string, number>();
  for (const m of s.muertes) cuenta.set(m.nombre, (cuenta.get(m.nombre) ?? 0) + 1);
  const yo = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const muertes = s.muertes.filter((m) => m.nombre === yo).map((m) => horaRegistroMs(m.hora));

  const mapas = new Map<string, MapaSesion>();
  s.areas.forEach((ev, i) => {
    if (!esMapaPropio(ev.area)) return;
    const desde = horaRegistroMs(ev.hora);
    const hasta = Math.min(i + 1 < s.areas.length ? horaRegistroMs(s.areas[i + 1].hora) : r.finMs, r.finMs);
    if (!Number.isFinite(desde) || !Number.isFinite(hasta)) return;
    const clave = claveMapa(ev);
    const m = mapas.get(clave) ?? { clave, area: ev.area, nombre: nombreArea(ev.area), nivel: ev.nivel, inicioMs: desde, segundos: 0, muertes: 0 };
    if (ev.nombre) m.nombre = ev.nombre;
    m.segundos += Math.max(0, hasta - desde) / 1000;
    m.muertes += muertes.filter((t) => t >= desde && t < hasta).length;
    mapas.set(clave, m);
  });
  return [...mapas.values()].sort((a, b) => a.inicioMs - b.inicioMs);
}
