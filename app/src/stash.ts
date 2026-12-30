// Valor del stash por vía D: lectura de los propios listados públicos de la cuenta en el trade oficial de PoE2.
// Reglas GGG: una consulta únicamente cuando el usuario pulsa «Actualizar» (nunca automática ni periódica),
// fetch en lotes de 10 estrictamente en serie y parada inmediata ante HTTP 429 mostrando el mensaje.
import { LOCAL, tx } from './i18n';
import type { Serie } from './grafico';
import type { Divisas } from './ninja';
import type { Peticion, RespuestaHttp } from './red';
import { type ItemApiPob, textoDeJuego } from './trade';

const API = 'https://www.pathofexile.com/api/trade2';

export const LIMITE_TRADE_STASH = 100;
export const TAMANO_LOTE_FETCH = 10;
export const CLAVE_HISTORICO_STASH = 'onmypath.stash.historico';
export const LIMITE_HISTORICO_STASH = 365;

export type RarezaListado = 'normal' | 'magic' | 'rare' | 'unique' | 'currency' | 'gem';

export interface PrecioListado {
  cantidad: number;
  divisa: string;
}

export interface ListadoStash {
  pestaña: string;
  nombre: string;
  base: string;
  icono?: string;
  cantidad: number;
  precio: PrecioListado;
  valorPrimaria?: number;
  indexado: string;
  rareza?: RarezaListado;
  /** El item como lo copiaría el juego, sin la línea de su clase: con él se busca lo parecido en el trade. */
  textoJuego?: string;
  /** Solo en las pestañas leídas por captura: hueco del que sale y qué falta por saber para poder contarlo. */
  casilla?: {
    id: string;
    falta: ('nombre' | 'cantidad')[];
    aproximada: boolean;
    /** El nombre lo puso el usuario: se puede cambiar. */
    nombrePuesto?: boolean;
    /** Lo que se ve en el hueco y los objetos con ese dibujo, si aún no se sabe cuál es. */
    imagen?: string;
    posibles?: string[];
  };
}

export interface ResultadoListadosStash {
  /** Total de listados públicos que reporta el trade2 para la cuenta (puede superar 100). */
  total: number;
  /** Cuántos IDs se han consultado mediante fetch. */
  leidos: number;
  items: ListadoStash[];
  /** Aviso cuando no se han podido leer todos: el trade2 solo da los primeros de cada búsqueda. */
  aviso?: string;
}

export interface PestanaValorada {
  nombre: string;
  items: ListadoStash[];
  /** Suma en la divisa primaria de los items con cambio conocido. */
  valor: number;
  /** Número de items cuya divisa no tiene cambio conocido en `divisas`. */
  sinValorar: number;
  /** Solo en las leídas por captura. `publica` = pestaña del trade que es esta misma. */
  captura?: { id: string; fecha: string; dudosos: number; publica?: string };
}

export interface ValoracionStash {
  total: number;
  divisaPrimaria: string;
  items: ListadoStash[];
  /** Pestañas ordenadas de mayor a menor valor en la divisa primaria. */
  pestañas: PestanaValorada[];
  /** Número de items cuya divisa no se pudo convertir a la divisa primaria. */
  sinValorar: number;
}

export interface EntradaHistoricoStash {
  /** Fecha en formato ISO 8601. */
  fecha: string;
  /** Total del stash en la divisa primaria. */
  total: number;
}

export type HistoricoStash = Record<string, EntradaHistoricoStash[]>;

export interface AlmacenamientoStash {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

/** Construye el cuerpo POST de `/api/trade2/search/poe2/{liga}` para leer los listados públicos de una cuenta. */
export function consultaCuenta(cuenta: string, orden: 'asc' | 'desc' = 'asc') {
  return {
    query: {
      status: { option: 'any' },
      filters: {
        trade_filters: {
          filters: {
            account: { input: cuenta.trim() },
          },
        },
      },
    },
    sort: { price: orden },
  };
}

function mensajeErrorStash(paso: string, estado: number, cuerpo: unknown): string {
  const msg = (cuerpo as { error?: { message?: string } } | null | undefined)?.error?.message;
  if (estado === 429) {
    return tx`Trade: demasiadas peticiones (HTTP 429), espera un poco antes de volver a intentarlo${msg ? ` · ${msg}` : ''}.`;
  }
  if (estado === 401 || (estado === 400 && msg && /logging in|too complex/i.test(msg))) {
    return tx('El trade de GGG pide iniciar sesión para buscar tu cuenta: añade tu POESESSID en Ajustes › Sistema.');
  }
  return `Trade (${paso}): HTTP ${estado}${msg ? ` · ${msg}` : ''}`;
}

function detectarRareza(rarity?: string, frameType?: number): RarezaListado | undefined {
  if (typeof rarity === 'string') {
    const r = rarity.trim().toLowerCase();
    if (r === 'normal' || r === 'magic' || r === 'rare' || r === 'unique' || r === 'currency' || r === 'gem') {
      return r;
    }
  }
  switch (frameType) {
    case 0: return 'normal';
    case 1: return 'magic';
    case 2: return 'rare';
    case 3:
    case 9: return 'unique';
    case 4: return 'gem';
    case 5: return 'currency';
    default: return undefined;
  }
}

interface RespuestaFetchEntrada {
  listing?: {
    account?: { name?: string };
    price?: { amount?: number; currency?: string; type?: string };
    stash?: { name?: string; x?: number; y?: number };
    indexed?: string;
  };
  item?: ItemApiPob & {
    icon?: string;
    frameType?: number;
    stackSize?: number;
  };
}

/**
 * Lee los listados públicos de `cuenta` en `liga` mediante el trade oficial de PoE2.
 * Hace los fetch de 10 en 10 en serie y se detiene inmediatamente si el servidor responde con HTTP 429 o error.
 * Si hay más de los que da una búsqueda, hace otra por el lado de los más caros; si esa falla, vale con lo leído.
 */
export async function leerListados(
  http: Peticion,
  liga: string,
  cuenta: string,
  alProgresar?: (leidos: number, total: number) => void,
): Promise<ResultadoListadosStash> {
  const cuentaLimpia = cuenta.trim();
  if (!cuentaLimpia) throw new Error(tx('Introduce tu cuenta de Path of Exile 2 (Nombre#1234).'));
  const ligaLimpia = liga.trim();
  if (!ligaLimpia) throw new Error(tx('No hay liga de trade configurada.'));

  const buscar = async (orden: 'asc' | 'desc') => {
    const r = await http('POST', `${API}/search/poe2/${encodeURIComponent(ligaLimpia)}`, consultaCuenta(cuentaLimpia, orden), true);
    if (r.estado !== 200) throw new Error(mensajeErrorStash(tx('búsqueda'), r.estado, r.cuerpo));
    const cuerpo = (r.cuerpo ?? {}) as { id?: unknown; result?: unknown; total?: unknown };
    const ids = Array.isArray(cuerpo.result)
      ? cuerpo.result.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, LIMITE_TRADE_STASH)
      : [];
    return { query: typeof cuerpo.id === 'string' ? cuerpo.id : '', ids, total: cuerpo.total };
  };

  const baratos = await buscar('asc');
  const total = typeof baratos.total === 'number' && Number.isFinite(baratos.total) && baratos.total >= 0
    ? baratos.total
    : baratos.ids.length;
  if (baratos.ids.length === 0) {
    alProgresar?.(0, 0);
    return { total, leidos: 0, items: [] };
  }

  const lotes: { query: string; ids: string[]; extra: boolean }[] = [];
  const anadirLotes = (query: string, ids: string[], extra: boolean) => {
    for (let i = 0; i < ids.length; i += TAMANO_LOTE_FETCH) lotes.push({ query, ids: ids.slice(i, i + TAMANO_LOTE_FETCH), extra });
  };
  anadirLotes(baratos.query, baratos.ids, false);
  if (total > baratos.ids.length) {
    const caros = await buscar('desc').catch(() => undefined);
    const vistos = new Set(baratos.ids);
    if (caros) anadirLotes(caros.query, caros.ids.filter((id) => !vistos.has(id)), true);
  }
  const porLeer = lotes.reduce((n, l) => n + l.ids.length, 0);

  alProgresar?.(0, porLeer);
  const items: ListadoStash[] = [];
  let leidos = 0;
  let caros = 0;

  for (const { query, ids: lote, extra } of lotes) {
    const url = `${API}/fetch/${lote.join(',')}?query=${encodeURIComponent(query)}`;
    let f: RespuestaHttp;
    try {
      f = await http('GET', url, undefined, true);
      if (f.estado !== 200) throw new Error(mensajeErrorStash('detalle', f.estado, f.cuerpo));
    } catch (e) {
      if (extra) break;
      throw e;
    }

    const entradas = ((f.cuerpo as { result?: RespuestaFetchEntrada[] } | null | undefined)?.result ?? []);
    for (const x of entradas) {
      const p = x?.listing?.price;
      if (!p || typeof p.amount !== 'number' || !Number.isFinite(p.amount) || typeof p.currency !== 'string' || !p.currency.trim()) {
        continue;
      }
      const it = x.item;
      const nombreRaw = typeof it?.name === 'string' ? it.name.trim() : '';
      const typeLine = typeof it?.typeLine === 'string' ? it.typeLine.trim() : '';
      const baseType = typeof it?.baseType === 'string' ? it.baseType.trim() : '';
      const nombre = nombreRaw || typeLine || baseType || tx('Objeto');
      const base = baseType || typeLine || '';
      const icono = typeof it?.icon === 'string' && it.icon.trim() ? it.icon.trim() : undefined;
      const cantidad = typeof it?.stackSize === 'number' && Number.isFinite(it.stackSize) && it.stackSize > 0
        ? Math.floor(it.stackSize)
        : 1;
      const pestaña = x.listing?.stash?.name?.trim() || tx('Sin pestaña');
      const indexado = typeof x.listing?.indexed === 'string' ? x.listing.indexed : '';
      const rareza = detectarRareza(
        typeof it?.rarity === 'string' ? it.rarity : undefined,
        typeof it?.frameType === 'number' ? it.frameType : undefined,
      );

      // Solo de lo que se tasa en el trade o puede estar corrupto: el resto se reconoce por el nombre.
      const textoJuego = it && (rareza === 'rare' || rareza === 'magic' || rareza === 'unique' || rareza === 'normal')
        ? textoDeJuego({ ...it, rarity: `${rareza[0].toUpperCase()}${rareza.slice(1)}` })
        : undefined;

      items.push({
        pestaña,
        nombre,
        base,
        ...(icono ? { icono } : {}),
        cantidad,
        precio: { cantidad: p.amount, divisa: p.currency.trim() },
        indexado,
        ...(rareza ? { rareza } : {}),
        ...(textoJuego ? { textoJuego } : {}),
      });
    }

    leidos += lote.length;
    if (extra) caros += lote.length;
    alProgresar?.(leidos, porLeer);
  }

  const aviso = total <= leidos ? undefined
    : caros
      ? tx`Tienes ${total.toLocaleString(LOCAL)} listados públicos; solo se leen los ${leidos - caros} más baratos y los ${caros} más caros (límite del trade oficial).`
      : tx`Tienes ${total.toLocaleString(LOCAL)} listados públicos; solo se leen los ${leidos} más baratos (límite del trade oficial).`;

  return { total, leidos, items, ...(aviso ? { aviso } : {}) };
}

/**
 * Valora los listados en la divisa primaria usando `Divisas.aPrimaria(cantidad, id)`
 * (multiplicando por `cantidad` en pilas, ya que el precio de lista en el trade es por unidad)
 * y agrupa por pestaña ordenadas de mayor a menor valor.
 */
export function valorar(
  items: readonly ListadoStash[],
  divisas: Pick<Divisas, 'primaria' | 'aPrimaria'>,
): ValoracionStash {
  const porPestana = new Map<string, { items: ListadoStash[]; valor: number; sinValorar: number }>();
  const valorados: ListadoStash[] = [];
  let total = 0;
  let sinValorar = 0;

  for (const item of items) {
    const qty = item.cantidad > 0 && Number.isFinite(item.cantidad) ? item.cantidad : 1;
    const unitario = item.precio.cantidad >= 0 && Number.isFinite(item.precio.cantidad)
      ? divisas.aPrimaria(item.precio.cantidad, item.precio.divisa)
      : undefined;
    const valorPrimaria = unitario !== undefined && Number.isFinite(unitario) ? unitario * qty : undefined;

    const copia: ListadoStash = valorPrimaria !== undefined
      ? { ...item, valorPrimaria }
      : { ...item, valorPrimaria: undefined };
    valorados.push(copia);

    let grupo = porPestana.get(item.pestaña);
    if (!grupo) {
      grupo = { items: [], valor: 0, sinValorar: 0 };
      porPestana.set(item.pestaña, grupo);
    }
    grupo.items.push(copia);

    if (valorPrimaria !== undefined) {
      total += valorPrimaria;
      grupo.valor += valorPrimaria;
    } else {
      sinValorar += 1;
      grupo.sinValorar += 1;
    }
  }

  const pestañas: PestanaValorada[] = Array.from(porPestana.entries())
    .map(([nombre, g]) => ({
      nombre,
      items: g.items.slice().sort((a, b) => {
        const diff = (b.valorPrimaria ?? -1) - (a.valorPrimaria ?? -1);
        return Math.abs(diff) > 1e-9 ? diff : a.nombre.localeCompare(b.nombre, 'es');
      }),
      valor: g.valor,
      sinValorar: g.sinValorar,
    }))
    .sort((a, b) => {
      const diff = b.valor - a.valor;
      return Math.abs(diff) > 1e-9 ? diff : a.nombre.localeCompare(b.nombre, 'es');
    });

  return {
    total,
    divisaPrimaria: divisas.primaria,
    items: valorados,
    pestañas,
    sinValorar,
  };
}

/** Día local (AAAA-MM-DD) de una fecha ISO: tras la medianoche ya es otro día, aunque en UTC siga siendo el anterior. */
export function diaLocal(fechaIso: string): string {
  const t = new Date(fechaIso);
  if (Number.isNaN(t.getTime())) return '';
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${dos(t.getMonth() + 1)}-${dos(t.getDate())}`;
}

/**
 * Añade o sustituye el registro del mismo día (hora local) para una liga,
 * mantiene orden cronológico y limita a `limite` entradas (por defecto 365).
 */
export function actualizarHistoricoLiga(
  lista: readonly EntradaHistoricoStash[],
  total: number,
  fecha: Date | string = new Date(),
  limite: number = LIMITE_HISTORICO_STASH,
): EntradaHistoricoStash[] {
  const max = Math.max(0, limite);
  if (max === 0) return [];
  const fechaIso = typeof fecha === 'string' ? fecha : fecha.toISOString();
  const totalLimpio = Number.isFinite(total) && total >= 0 ? Number(total.toFixed(4)) : 0;
  const dia = diaLocal(fechaIso);

  const nueva: EntradaHistoricoStash = { fecha: fechaIso, total: totalLimpio };
  const copia = lista.filter((e) => !dia || diaLocal(e.fecha) !== dia);
  copia.push(nueva);

  copia.sort((a, b) => a.fecha.localeCompare(b.fecha));
  return copia.slice(-max);
}

function esEntradaHistoricoValida(v: unknown): v is EntradaHistoricoStash {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.fecha === 'string' &&
    o.fecha.trim().length > 0 &&
    typeof o.total === 'number' &&
    Number.isFinite(o.total) &&
    o.total >= 0
  );
}

export function deserializarHistoricoStash(json: string | null | undefined): HistoricoStash {
  if (!json) return {};
  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const salida: HistoricoStash = {};
    for (const [liga, lista] of Object.entries(parsed as Record<string, unknown>)) {
      if (!liga.trim() || !Array.isArray(lista)) continue;
      const limpias = lista
        .filter(esEntradaHistoricoValida)
        .map((e) => ({ fecha: e.fecha, total: e.total }))
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
        .slice(-LIMITE_HISTORICO_STASH);
      if (limpias.length > 0) salida[liga] = limpias;
    }
    return salida;
  } catch {
    return {};
  }
}

function almacenamientoPorDefecto(): AlmacenamientoStash | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}

export function cargarHistoricoStash(
  storage: AlmacenamientoStash | undefined = almacenamientoPorDefecto(),
): HistoricoStash {
  if (!storage) return {};
  try {
    return deserializarHistoricoStash(storage.getItem(CLAVE_HISTORICO_STASH));
  } catch {
    return {};
  }
}

export function guardarHistoricoStash(
  historico: HistoricoStash,
  storage: AlmacenamientoStash | undefined = almacenamientoPorDefecto(),
): void {
  if (!storage) return;
  try {
    storage.setItem(CLAVE_HISTORICO_STASH, JSON.stringify(historico));
  } catch {
    // Ignorar errores de cuota o entorno sin almacenamiento.
  }
}

export function obtenerHistoricoLiga(
  liga: string,
  storage: AlmacenamientoStash | undefined = almacenamientoPorDefecto(),
): EntradaHistoricoStash[] {
  const clave = liga.trim();
  if (!clave) return [];
  return cargarHistoricoStash(storage)[clave] ?? [];
}

export function registrarHistoricoLiga(
  liga: string,
  total: number,
  fecha: Date | string = new Date(),
  storage: AlmacenamientoStash | undefined = almacenamientoPorDefecto(),
): EntradaHistoricoStash[] {
  const clave = liga.trim();
  if (!clave) return [];
  const historico = cargarHistoricoStash(storage);
  const actualizada = actualizarHistoricoLiga(historico[clave] ?? [], total, fecha);
  historico[clave] = actualizada;
  guardarHistoricoStash(historico, storage);
  return actualizada;
}

/** Convierte el histórico de una liga en una `Serie` compatible con `svgSparkline()` de `grafico.ts`. */
export function serieHistoricoStash(entradas: readonly EntradaHistoricoStash[]): Serie | undefined {
  const datos = entradas.map((e) => e.total).filter((n) => Number.isFinite(n));
  if (datos.length === 0) return undefined;
  if (datos.length === 1) return { datos, cambio: 0 };
  const primero = datos[0];
  const ultimo = datos[datos.length - 1];
  const cambio = primero > 0 ? ((ultimo - primero) / primero) * 100 : (ultimo > 0 ? 100 : 0);
  return { datos, cambio };
}
