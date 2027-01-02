// Lógica pura de la vista Mercado: categorías, filtrado, contadores, ordenación e histórico de poe.ninja.
import { preciosDeSerie, type Serie } from './grafico';
import { tx } from './i18n';
import { conMercado, type Ninja, type PrecioNinja } from './ninja';
import { lineasBuscables } from './textos-mercado';

export interface CategoriaMercado {
  id: string;
  nombre: string;
  /** Item cuyo icono representa la categoría en la lista. */
  emblema: string;
}

export const GRUPOS_MERCADO: readonly { titulo: string; categorias: readonly CategoriaMercado[] }[] = [
  {
    titulo: tx('Objetos'),
    categorias: [
      { id: 'Currency', nombre: 'Currency', emblema: 'Divine Orb' },
      { id: 'Fragments', nombre: 'Fragments', emblema: 'Simulacrum' },
      { id: 'Ritual', nombre: 'Omens', emblema: 'Omen of Light' },
      { id: 'Essences', nombre: 'Essences', emblema: 'Essence of Horror' },
      { id: 'Runes', nombre: 'Runes', emblema: 'Perfect Iron Rune' },
      { id: 'SoulCores', nombre: 'Soul Cores', emblema: 'Soul Core of Azcapa' },
      { id: 'Idols', nombre: 'Idols', emblema: 'Bat Idol' },
      { id: 'Abyss', nombre: 'Abyssal Bones', emblema: 'Ancient Jawbone' },
      { id: 'Breach', nombre: 'Catalysts', emblema: "Xoph's Catalyst" },
      { id: 'Delirium', nombre: 'Liquid Emotions', emblema: 'Liquid Despair' },
      { id: 'Expedition', nombre: 'Expedition', emblema: 'Expedition Logbook' },
      { id: 'UncutGems', nombre: 'Uncut Gems', emblema: 'Uncut Skill Gem (Level 20)' },
      { id: 'LineageSupportGems', nombre: 'Lineage Gems', emblema: "Dialla's Desire" },
      { id: 'Verisium', nombre: 'Verisium', emblema: 'Verisium' },
      { id: 'Forgemarks', nombre: 'Forgemarks', emblema: 'Auric Gold' },
      { id: 'PrecursorTablets', nombre: 'Tablets', emblema: 'Ritual Tablet' },
    ],
  },
  {
    titulo: tx('Únicos'),
    categorias: [
      { id: 'UniqueWeapons', nombre: tx('Armas'), emblema: 'Greentusk' },
      { id: 'UniqueArmours', nombre: tx('Armaduras'), emblema: 'Bones of Ullr' },
      { id: 'UniqueAccessories', nombre: tx('Accesorios'), emblema: "Ventor's Gamble" },
      { id: 'UniqueJewels', nombre: 'Jewels', emblema: 'Megalomaniac' },
      { id: 'UniqueFlasks', nombre: 'Flasks', emblema: 'Melting Maelstrom' },
      { id: 'UniqueCharms', nombre: 'Charms', emblema: "Valako's Roar" },
      { id: 'UniqueSanctumRelics', nombre: 'Relics', emblema: 'The Changing Seasons' },
      { id: 'UniqueTablets', nombre: 'Tablets', emblema: 'Clear Skies' },
    ],
  },
];

const NOMBRES_CATEGORIA = new Map<string, string>(
  GRUPOS_MERCADO.flatMap((g) => g.categorias.map((c) => [c.id, c.nombre] as const)),
);

/** Nombre visible de una categoría de poe.ninja; si no está en la tabla, el propio tipo. */
export function nombreCategoria(tipo: string): string {
  return NOMBRES_CATEGORIA.get(tipo) ?? tipo;
}

export interface FilaMercado {
  precio: PrecioNinja;
  variantes: number;
  fiable: boolean;
}

/** Construye las filas del mercado: todos los objetos del exchange y un único por nombre (la variante con más ofertas). */
export function filasMercado(ninja: Ninja): FilaMercado[] {
  const filas: FilaMercado[] = ninja.todosLosExchange().map((precio) => ({
    precio,
    variantes: 1,
    fiable: conMercado(precio),
  }));
  const vistos = new Set<string>();
  for (const u of ninja.todosLosUnicos()) {
    const clave = u.nombre.toLowerCase().replace(/\s+/g, ' ').trim();
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const variantes = ninja.buscarUnico(u.nombre);
    const precio = variantes[0];
    if (precio) filas.push({ precio, variantes: variantes.length, fiable: conMercado(precio) });
  }
  return filas;
}

export type OrdenMercado = 'nombre' | 'precio' | 'cambio24h' | 'cambio' | 'volumen';
export type FiltroRapidoMercado = '' | 'subiendo' | 'bajando' | 'liquidos' | 'alertas';

export interface FiltroMercado {
  texto: string;
  /** '' (todo), 'favoritos' o un tipo de poe.ninja. */
  categoria: string;
  /** Nombres de favoritos en minúsculas. */
  favoritos: ReadonlySet<string>;
  /** Filtro rápido opcional estilo bolsa. */
  rapido?: FiltroRapidoMercado;
  /** Nombres en minúsculas de favoritos que tienen precio objetivo configurado. */
  alertas?: ReadonlySet<string>;
}

const normalizar = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const palabrasDe = (texto: string): string[] => normalizar(texto).split(/\s+/).filter(Boolean);

/** Nombre y tooltip ya normalizados: se comparan más de mil items con cada tecla. */
const pajares = new WeakMap<PrecioNinja, { nombre: string; lineas: { texto: string; norm: string }[]; todo: string }>();
function pajarDe(p: PrecioNinja) {
  let pajar = pajares.get(p);
  if (!pajar) {
    const nombre = normalizar(`${p.nombre} ${p.base ?? ''}`);
    const lineas = lineasBuscables(p).map((texto) => ({ texto, norm: normalizar(texto) }));
    pajar = { nombre, lineas, todo: [nombre, ...lineas.map((l) => l.norm)].join('\n') };
    pajares.set(p, pajar);
  }
  return pajar;
}

const coincideNombre = (fila: FilaMercado, palabras: readonly string[]): boolean => {
  const { nombre } = pajarDe(fila.precio);
  return palabras.every((p) => nombre.includes(p));
};

/** Comprueba si todas las palabras aparecen en el nombre, la base o el tooltip, sin mayúsculas ni acentos. */
export function coincideTexto(fila: FilaMercado, texto: string): boolean {
  const { todo } = pajarDe(fila.precio);
  return palabrasDe(texto).every((p) => todo.includes(p));
}

/** Línea del tooltip con más palabras de las buscadas; '' si ya coincide el nombre. */
export function lineaQueCoincide(fila: FilaMercado, texto: string): string {
  const palabras = palabrasDe(texto);
  if (coincideNombre(fila, palabras)) return '';
  let mejor = { n: 0, texto: '' };
  for (const l of pajarDe(fila.precio).lineas) {
    const n = palabras.filter((p) => l.norm.includes(p)).length;
    if (n > mejor.n) mejor = { n, texto: l.texto };
  }
  return mejor.texto;
}

/** Al buscar, primero lo que coincide por el nombre, luego por una línea del tooltip y al final lo repartido entre varias. */
export function ordenarPorCoincidencia(filas: readonly FilaMercado[], texto: string): FilaMercado[] {
  const palabras = palabrasDe(texto);
  const grupos: FilaMercado[][] = [[], [], []];
  for (const f of filas) {
    const enLinea = () => pajarDe(f.precio).lineas.some((l) => palabras.every((p) => l.norm.includes(p)));
    grupos[coincideNombre(f, palabras) ? 0 : enLinea() ? 1 : 2].push(f);
  }
  return grupos.flat();
}

function cambioPrincipal(p: PrecioNinja): { valor: number; ventana: '24h' | '7d' } | undefined {
  const c24 = p.economia?.change24h;
  if (typeof c24 === 'number' && Number.isFinite(c24)) return { valor: c24, ventana: '24h' };
  if (p.serie && Number.isFinite(p.serie.cambio)) return { valor: p.serie.cambio, ventana: '7d' };
  return undefined;
}

export function esLiquido(fila: FilaMercado): boolean {
  return fila.fiable && !fila.precio.economia?.thinMarket;
}

export function filtrarMercado(filas: readonly FilaMercado[], filtro: FiltroMercado): FilaMercado[] {
  return filas.filter((f) => {
    if (!coincideTexto(f, filtro.texto)) return false;
    if (filtro.categoria === 'favoritos') {
      if (!filtro.favoritos.has(f.precio.nombre.toLowerCase())) return false;
    } else if (filtro.categoria !== '' && f.precio.tipo !== filtro.categoria) {
      return false;
    }
    if (!filtro.rapido) return true;
    if (filtro.rapido === 'liquidos') return esLiquido(f);
    if (filtro.rapido === 'alertas') return Boolean(filtro.alertas?.has(f.precio.nombre.toLowerCase()));
    const c = cambioPrincipal(f.precio);
    if (!c) return false;
    return filtro.rapido === 'subiendo' ? c.valor > 0.05 : c.valor < -0.05;
  });
}

/** Cuántas filas coinciden con el texto por tipo, más '' (total) y 'favoritos'. */
export function contarMercado(
  filas: readonly FilaMercado[],
  texto: string,
  favoritos: ReadonlySet<string>,
): Map<string, number> {
  const cuentas = new Map<string, number>([['', 0], ['favoritos', 0]]);
  for (const f of filas) {
    if (!coincideTexto(f, texto)) continue;
    cuentas.set('', (cuentas.get('') ?? 0) + 1);
    if (favoritos.has(f.precio.nombre.toLowerCase())) {
      cuentas.set('favoritos', (cuentas.get('favoritos') ?? 0) + 1);
    }
    cuentas.set(f.precio.tipo, (cuentas.get(f.precio.tipo) ?? 0) + 1);
  }
  return cuentas;
}

const valorVolumen = (p: PrecioNinja): number => p.volumen ?? (p.ofertas ?? 0) * p.valor;

export interface DestacadoPulso {
  fila: FilaMercado;
  cambio: number;
  ventana: '24h' | '7d';
}

export interface PulsoMercado {
  mayorSubida?: DestacadoPulso;
  mayorBajada?: DestacadoPulso;
  masVolumen?: FilaMercado;
}

/** Resumen de pulso bursátil sobre items líquidos: mayor subida, mayor caída y mayor volumen. */
export function pulsoMercado(filas: readonly FilaMercado[]): PulsoMercado {
  const liquidas = filas.filter(esLiquido);
  let mayorSubida: DestacadoPulso | undefined;
  let mayorBajada: DestacadoPulso | undefined;
  let masVolumen: FilaMercado | undefined;
  let maxVol = 0;

  for (const fila of liquidas) {
    const c = cambioPrincipal(fila.precio);
    if (c) {
      if (c.valor > 0.05 && (!mayorSubida || c.valor > mayorSubida.cambio)) {
        mayorSubida = { fila, cambio: c.valor, ventana: c.ventana };
      }
      if (c.valor < -0.05 && (!mayorBajada || c.valor < mayorBajada.cambio)) {
        mayorBajada = { fila, cambio: c.valor, ventana: c.ventana };
      }
    }
    const v = valorVolumen(fila.precio);
    if (v > maxVol) {
      maxVol = v;
      masVolumen = fila;
    }
  }
  return {
    ...(mayorSubida ? { mayorSubida } : {}),
    ...(mayorBajada ? { mayorBajada } : {}),
    ...(masVolumen ? { masVolumen } : {}),
  };
}

/** Proporción logarítmica [0, 1] del volumen de cada fila respecto al máximo visible, para microbarras en tabla. */
export function proporcionVolumen(filas: readonly FilaMercado[]): Map<string, number> {
  const out = new Map<string, number>();
  let maxVol = 0;
  for (const f of filas) {
    const v = valorVolumen(f.precio);
    if (v > maxVol) maxVol = v;
  }
  const denom = Math.log10(1 + maxVol);
  if (!(denom > 0)) return out;
  for (const f of filas) {
    const v = valorVolumen(f.precio);
    if (v > 0) out.set(f.precio.nombre.toLowerCase(), Math.min(1, Math.log10(1 + v) / denom));
  }
  return out;
}

/** Item que da su icono a cada categoría: el elegido en la tabla o, si falta en esta liga, el de más volumen con icono. */
export function emblemasMercado(filas: readonly FilaMercado[]): Map<string, PrecioNinja> {
  const elegidos = new Map(GRUPOS_MERCADO.flatMap((g) => g.categorias.map((c) => [c.id, c.emblema] as const)));
  const emblemas = new Map<string, PrecioNinja>();
  for (const { precio: p } of filas) {
    if (!p.icono) continue;
    const elegido = elegidos.get(p.tipo);
    const actual = emblemas.get(p.tipo);
    if (actual?.nombre === elegido && actual) continue;
    if (!actual || p.nombre === elegido || valorVolumen(p) > valorVolumen(actual)) emblemas.set(p.tipo, p);
  }
  return emblemas;
}

/** Nivel de prioridad al ordenar por cambio: fiables primero, luego no fiables con serie y al final sin serie. */
const rangoCambio = (f: FilaMercado): number =>
  f.precio.serie === undefined ? 2 : f.fiable ? 0 : 1;

/** Devuelve una copia ordenada según columna y sentido; empates por nombre. */
export function ordenarMercado(
  filas: readonly FilaMercado[],
  orden: OrdenMercado,
  descendente: boolean,
): FilaMercado[] {
  return filas.slice().sort((a, b) => {
    if (orden === 'nombre') {
      const cmp = a.precio.nombre.localeCompare(b.precio.nombre);
      return descendente ? -cmp : cmp;
    }
    if (orden === 'precio') {
      const dif = descendente ? b.precio.valor - a.precio.valor : a.precio.valor - b.precio.valor;
      return dif || a.precio.nombre.localeCompare(b.precio.nombre);
    }
    if (orden === 'volumen') {
      const dif = descendente
        ? valorVolumen(b.precio) - valorVolumen(a.precio)
        : valorVolumen(a.precio) - valorVolumen(b.precio);
      return dif || a.precio.nombre.localeCompare(b.precio.nombre);
    }
    if (orden === 'cambio24h') {
      const ca = a.precio.economia?.change24h;
      const cb = b.precio.economia?.change24h;
      const ta = typeof ca === 'number' && Number.isFinite(ca);
      const tb = typeof cb === 'number' && Number.isFinite(cb);
      if (ta !== tb) return ta ? -1 : 1;
      if (ta && tb) {
        const dif = descendente ? cb! - ca! : ca! - cb!;
        if (dif) return dif;
      }
      return a.precio.nombre.localeCompare(b.precio.nombre);
    }
    const r = rangoCambio(a) - rangoCambio(b);
    if (r) return r;
    if (a.precio.serie && b.precio.serie) {
      const dif = descendente
        ? b.precio.serie.cambio - a.precio.serie.cambio
        : a.precio.serie.cambio - b.precio.serie.cambio;
      if (dif) return dif;
    }
    return a.precio.nombre.localeCompare(b.precio.nombre);
  });
}

/** En currency poe.ninja no manda el punto de partida (el 0 del que sale el cambio): sin él, un −5 % puede verse subiendo. */
export function serieDesdeInicio(serie: Serie): Serie {
  return serie.datos[0] === 0 ? serie : { ...serie, datos: [0, ...serie.datos] };
}

/** Serie diaria en precios absolutos terminando en `hoy` (AAAA-MM-DD), calculada en UTC. */
export function historicoDe(p: PrecioNinja, hoy: string): { dia: string; total: number }[] {
  if (!p.serie) return [];
  const precios = preciosDeSerie(serieDesdeInicio(p.serie), p.valor);
  if (!precios.length) return [];
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(hoy);
  if (!m) return [];
  const baseUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const ult = precios.length - 1;
  return precios.map((total, i) => ({
    dia: new Date(baseUtc - (ult - i) * 86_400_000).toISOString().slice(0, 10),
    total,
  }));
}
