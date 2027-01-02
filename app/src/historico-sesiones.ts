// Histórico de sesiones: una ficha por sesión de juego (desde que se abre el juego hasta que se cierra), con su tiempo,
// mapas, muertes y, si se midieron, loot, neto y beneficio de Patrimonio. El tiempo sale de Client.txt, así que las
// sesiones anteriores se recuperan aunque la app estuviera cerrada; el dinero solo está en las que se llegaron a medir.
import { netoDeLoot, type MapaGuardado, type RangoHistorico } from './historico-mapas';
import type { LootMapa, LootSesion } from './loot';
import { horaRegistroMs, mapasDeSesion, resumirSesion, type DatosSesion, type TipoArea } from './sesion';

export const CLAVE_SESIONES = 'onmypath.sesiones.historico';
const MAX_SESIONES = 100;
/** Sin mapas, una sesión más corta que esto no se guarda (abrir el juego y cerrarlo). */
const MIN_SIN_MAPAS_S = 5 * 60;

export interface MapaDeSesion {
  clave: string;
  nombre: string;
  nivel: number;
  segundos: number;
  muertes: number;
  loot?: number;
  coste?: number;
}

export interface SesionGuardada {
  /** Hora de apertura del juego según el registro: identifica la sesión. */
  inicio: string;
  inicioMs: number;
  finMs: number;
  porTipo: Record<TipoArea, number>;
  muertes: number;
  mapas: MapaDeSesion[];
  /** Vacía si no se llegó a saber. */
  liga: string;
  /** Divisa de `loot`, `neto`, `beneficio` y lo de cada mapa. */
  primaria: string;
  loot: number | null;
  neto: number | null;
  beneficio: number | null;
  /** Quitada a mano: se recuerda para no recuperarla otra vez del registro. */
  borrada?: true;
}

export interface ValoresSesion {
  liga: string;
  primaria: string;
  loot: LootSesion | null;
  costeDe: (clave: string) => number | null | undefined;
  beneficio: number | null;
}

/** Ficha de una sesión del registro; null si no llega a contar como sesión. */
export function fichaDeSesion(datos: DatosSesion, v: ValoresSesion): SesionGuardada | null {
  const estado = { archivo: null, modificado_hace: null, sesion: datos };
  const r = resumirSesion(estado);
  if (!r) return null;
  const mapas = mapasDeSesion(estado);
  if (!mapas.length && r.totalS < MIN_SIN_MAPAS_S) return null;

  const conNeto = [...(v.loot?.porMapa.values() ?? [])].filter((l) => netoDeLoot(l, v.costeDe) !== null);
  const cubiertos = new Set(conNeto.flatMap((l) => l.mapas));
  const neto = conNeto.length
    ? conNeto.reduce((s, l) => s + l.valor, 0) - [...cubiertos].reduce((s, c) => s + (v.costeDe(c) ?? 0), 0)
    : null;

  return {
    inicio: datos.inicio,
    inicioMs: r.inicioMs,
    finMs: r.finMs,
    porTipo: r.porTipo,
    muertes: r.muertes,
    mapas: mapas.map((m) => {
      const loot = v.loot?.porMapa.get(m.clave)?.valor;
      const coste = v.costeDe(m.clave);
      return {
        clave: m.clave,
        nombre: m.nombre,
        nivel: m.nivel,
        segundos: m.segundos,
        muertes: m.muertes,
        ...(loot !== undefined ? { loot } : {}),
        ...(coste !== null && coste !== undefined ? { coste } : {}),
      };
    }),
    liga: v.liga,
    primaria: v.primaria,
    loot: v.loot?.cubiertos.size ? v.loot.total : null,
    neto,
    beneficio: v.beneficio,
  };
}

/** Lo que el histórico de mapas ya tenía medido de una sesión anterior. */
export function valoresDeMapas(historico: readonly MapaGuardado[], inicio: string): ValoresSesion {
  const suyos = historico.filter((m) => m.sesiones[inicio]);
  const porMapa = new Map<string, LootMapa>();
  for (const m of suyos) {
    const l = m.sesiones[inicio].loot;
    if (l) porMapa.set(m.clave, { valor: l.valor, objetos: [], dudosos: 0, sinIdentificar: 0, mapas: l.mapas });
  }
  const lista = [...porMapa.values()];
  const costes = new Map(suyos.map((m) => [m.clave, m.coste]));
  return {
    liga: suyos[0]?.liga ?? '',
    primaria: suyos[0]?.primaria ?? '',
    loot: lista.length
      ? { porMapa, total: lista.reduce((s, l) => s + l.valor, 0), cubiertos: new Set(lista.flatMap((l) => l.mapas)), ultimaLectura: null }
      : null,
    costeDe: (clave) => costes.get(clave),
    beneficio: null,
  };
}

/** Junta lo nuevo con lo guardado sin perder lo que ya se había medido (las lecturas del loot se van descartando). */
function fundir(previa: SesionGuardada, nueva: SesionGuardada): SesionGuardada {
  const tiempos = nueva.finMs >= previa.finMs ? nueva : previa;
  const hayDinero = (s: SesionGuardada) => s.loot !== null || s.neto !== null || s.beneficio !== null;
  const primaria = hayDinero(nueva) || !hayDinero(previa) ? nueva.primaria : previa.primaria;
  // Lo guardado en otra divisa no se mezcla con lo nuevo.
  const vale = previa.primaria === primaria;
  const mapasPrevios = new Map(previa.mapas.map((m) => [m.clave, m]));
  return {
    ...tiempos,
    liga: nueva.liga || previa.liga,
    primaria,
    loot: nueva.loot ?? (vale ? previa.loot : null),
    neto: nueva.neto ?? (vale ? previa.neto : null),
    beneficio: nueva.beneficio ?? (vale ? previa.beneficio : null),
    mapas: tiempos.mapas.map((m) => {
      const p = vale ? mapasPrevios.get(m.clave) : undefined;
      const loot = m.loot ?? p?.loot;
      const coste = m.coste ?? p?.coste;
      return { ...m, ...(loot !== undefined ? { loot } : {}), ...(coste !== undefined ? { coste } : {}) };
    }),
  };
}

/** Añade o actualiza una sesión. Devuelve la misma lista si no cambia nada, para no escribir de más. */
export function registrarSesion(lista: SesionGuardada[], datos: DatosSesion, valores: ValoresSesion): SesionGuardada[] {
  const nueva = fichaDeSesion(datos, valores);
  if (!nueva) return lista;
  const previa = lista.find((s) => s.inicio === nueva.inicio);
  if (previa?.borrada) return lista;
  const final = previa ? fundir(previa, nueva) : nueva;
  if (previa && JSON.stringify(previa) === JSON.stringify(final)) return lista;
  return [...lista.filter((s) => s !== previa), final].sort((a, b) => a.inicioMs - b.inicioMs).slice(-MAX_SESIONES);
}

/** Recupera las sesiones que siguen en Client.txt, con lo que de ellas guarda el histórico de mapas. */
export function recuperarSesiones(lista: SesionGuardada[], registro: readonly DatosSesion[], historico: readonly MapaGuardado[]): SesionGuardada[] {
  return registro
    .filter((d) => Number.isFinite(horaRegistroMs(d.inicio)))
    .reduce((acc, d) => registrarSesion(acc, d, valoresDeMapas(historico, d.inicio)), lista);
}

export function borrarSesion(lista: readonly SesionGuardada[], inicio: string): SesionGuardada[] {
  return lista.map((s) => (s.inicio === inicio ? { ...s, mapas: [], borrada: true as const } : s));
}

type Almacen = Pick<Storage, 'getItem' | 'setItem'>;
const almacenPorDefecto = (): Almacen | undefined => (typeof localStorage !== 'undefined' ? localStorage : undefined);

export function leerSesiones(almacen = almacenPorDefecto()): SesionGuardada[] {
  try {
    const o: unknown = JSON.parse(almacen?.getItem(CLAVE_SESIONES) ?? 'null');
    if (!Array.isArray(o)) return [];
    return o.filter((s): s is SesionGuardada => Boolean(s) && typeof s.inicio === 'string' && typeof s.inicioMs === 'number'
      && typeof s.finMs === 'number' && Array.isArray(s.mapas) && typeof s.porTipo === 'object' && s.porTipo !== null);
  } catch {
    return [];
  }
}

export function cambiarSesiones(cambiar: (lista: SesionGuardada[]) => SesionGuardada[], almacen = almacenPorDefecto()): void {
  const antes = leerSesiones(almacen);
  const despues = cambiar(antes);
  if (despues === antes) return;
  try {
    almacen?.setItem(CLAVE_SESIONES, JSON.stringify(despues));
  } catch {
    // Sin espacio: se pierde este cambio, no la app.
  }
}

/** Las visibles, de la más reciente a la más antigua. */
export function sesionesDeRango(lista: readonly SesionGuardada[], rango: RangoHistorico, ahoraMs = Date.now()): SesionGuardada[] {
  const hoy = new Date(ahoraMs);
  hoy.setHours(0, 0, 0, 0);
  const desde = rango === 'hoy' ? hoy.getTime() : rango === '7d' ? ahoraMs - 7 * 86_400_000 : 0;
  return lista.filter((s) => !s.borrada && s.finMs >= desde).sort((a, b) => b.inicioMs - a.inicioMs);
}

export interface ResumenSesiones {
  sesiones: number;
  segundos: number;
  mapas: number;
  muertes: number;
  loot: number | null;
  beneficio: number | null;
}

/** `enActual` pasa un importe a la divisa que se muestra; undefined si no se puede. */
export function resumenSesiones(
  lista: readonly SesionGuardada[],
  enActual: (valor: number, primaria: string) => number | undefined,
): ResumenSesiones {
  const sumar = (valores: readonly (number | undefined)[]) => {
    const hay = valores.filter((v): v is number => v !== undefined);
    return hay.length ? hay.reduce((a, b) => a + b, 0) : null;
  };
  const importe = (v: number | null, s: SesionGuardada) => (v === null ? undefined : enActual(v, s.primaria));
  return {
    sesiones: lista.length,
    segundos: lista.reduce((t, s) => t + (s.finMs - s.inicioMs) / 1000, 0),
    mapas: lista.reduce((t, s) => t + s.mapas.length, 0),
    muertes: lista.reduce((t, s) => t + s.muertes, 0),
    loot: sumar(lista.map((s) => importe(s.loot, s))),
    beneficio: sumar(lista.map((s) => importe(s.beneficio, s))),
  };
}

export function exportarSesionesCsv(lista: readonly SesionGuardada[]): string {
  const esc = (v: string | number | null) => {
    const s = v === null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const n = (v: number | null) => (v === null ? null : Number(v.toFixed(4)));
  const filas = [['Inicio', 'Fin', 'Liga', 'Segundos', 'Segundos en mapas', 'Mapas', 'Muertes', 'Divisa', 'Loot', 'Neto', 'Beneficio'].join(',')];
  for (const s of lista) {
    filas.push([
      new Date(s.inicioMs).toISOString(),
      new Date(s.finMs).toISOString(),
      s.liga,
      Math.round((s.finMs - s.inicioMs) / 1000),
      Math.round(s.porTipo.mapas ?? 0),
      s.mapas.length,
      s.muertes,
      s.primaria,
      n(s.loot),
      n(s.neto),
      n(s.beneficio),
    ].map(esc).join(','));
  }
  return filas.join('\n');
}
