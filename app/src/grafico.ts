// Gráfico de línea (sparkline) para la evolución reciente de un precio. Funciones puras, sin dependencias.
import { LOCAL, PCT, tx } from './i18n';

export interface Serie {
  /** Cambio porcentual acumulado de cada día respecto al inicio de la ventana (7 días en poe.ninja). */
  datos: number[];
  /** Cambio total de la ventana, en %. */
  cambio: number;
  /** Id de la moneda en la que se mide el cambio, si se sabe. */
  moneda?: string;
  /** Días que abarca: 7 en el Currency Exchange y 6 en los únicos; menos si el item es más nuevo. */
  dias?: number;
}

/** Valores relativos de hace 7 días (o 6) a hoy, siempre en 8 huecos y acabando hoy; null donde no hay dato. */
export type Valores = (number | null)[];
const HUECOS = 8;

/** Los valores tal como los da poe.ninja. En el exchange no manda el punto de partida, del que sale el cambio. */
export function valoresDeLinea(linea: unknown): Valores | undefined {
  const l = linea as { sparkline?: { data?: unknown }; sparkLine?: { data?: unknown } } | null | undefined;
  const datos = (l?.sparkline ?? l?.sparkLine)?.data;
  if (!Array.isArray(datos)) return undefined;
  const v: Valores = datos.map((d) => (typeof d === 'number' && Number.isFinite(d) && d > -100 ? 1 + d / 100 : null));
  if (l?.sparkline && v.length < HUECOS && v[0] !== null && v[0] !== 1) v.unshift(1);
  while (v.length < HUECOS) v.unshift(null);
  return v.slice(-HUECOS);
}

/** Serie en `moneda` a partir de los valores del item y de esa moneda, los dos medidos en lo mismo. */
export function serieEntre(item: Valores, moneda: Valores, id: string): Serie | undefined {
  const v = item.map((x, i) => (x !== null && moneda[i] ? x / moneda[i]! : null));
  const primero = v.findIndex((x) => x !== null);
  const ultimo = v[HUECOS - 1];
  if (primero < 0 || primero === HUECOS - 1 || !ultimo) return undefined;
  const datos = v.flatMap((x) => (x === null ? [] : [(x / v[primero]! - 1) * 100]));
  return { datos, cambio: datos[datos.length - 1], moneda: id, dias: HUECOS - 1 - primero };
}

/** «7 días». */
export const textoDias = (n: number): string => (n === 1 ? tx('1 día') : tx`${n} días`);

/** «Cambio en 7 días, medido en Exalted Orb». */
export function textoVentana(s: Serie, nombres: ReadonlyMap<string, string>): string {
  const dias = textoDias(s.dias ?? 7);
  return s.moneda ? tx`Cambio en ${dias}, medido en ${nombres.get(s.moneda) ?? s.moneda}` : tx`Cambio en ${dias}`;
}

/**
 * Lee `sparkline` (Currency Exchange) o `sparkLine` (únicos) de una línea de poe.ninja.
 * Tolera que falte, que no sea un objeto o que traiga huecos (null): los descarta. Devuelve undefined si no hay al menos 2 puntos.
 */
export function extraerSerie(linea: unknown): Serie | undefined {
  const l = linea as { sparkline?: unknown; sparkLine?: unknown } | null | undefined;
  const s = (l?.sparkline ?? l?.sparkLine) as { data?: unknown; totalChange?: unknown } | null | undefined;
  if (!s || !Array.isArray(s.data)) return undefined;
  const datos = s.data.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (datos.length < 2) return undefined;
  const cambio = typeof s.totalChange === 'number' && Number.isFinite(s.totalChange) ? s.totalChange : datos[datos.length - 1];
  return { datos, cambio };
}

/**
 * Puntos "x,y" de la polilínea para un viewBox de ancho x alto, normalizando entre mínimo y máximo
 * (arriba = valor alto). Serie vacía -> ''; un solo punto o serie plana -> línea horizontal en medio.
 */
export function puntosPolilinea(datos: number[], ancho: number, alto: number, margen = 2): string {
  const v = datos.filter((n) => Number.isFinite(n));
  if (!v.length) return '';
  const min = Math.min(...v);
  const max = Math.max(...v);
  const util = alto - margen * 2;
  const x = (i: number) => (v.length === 1 ? ancho / 2 : margen + (i * (ancho - margen * 2)) / (v.length - 1));
  const y = (n: number) => (max === min ? alto / 2 : margen + (1 - (n - min) / (max - min)) * util);
  if (v.length === 1) return `${r(margen)},${r(y(v[0]))} ${r(ancho - margen)},${r(y(v[0]))}`;
  return v.map((n, i) => `${r(x(i))},${r(y(n))}`).join(' ');
}

const r = (n: number) => Number(n.toFixed(1));

/** Clase de color según el signo del cambio: 'sube', 'baja' o 'igual'. */
export function tendencia(cambio: number): 'sube' | 'baja' | 'igual' {
  return cambio > 0.05 ? 'sube' : cambio < -0.05 ? 'baja' : 'igual';
}

/** "+12,3 %" / "-4,5 %" con coma decimal. */
export function formatearCambio(cambio: number): string {
  const n = Math.abs(cambio) >= 100 ? Math.round(cambio) : Number(cambio.toFixed(1));
  return `${n > 0 ? '+' : ''}${n.toLocaleString(LOCAL)}${PCT}`;
}

/** Precio relativo de cada punto respecto al precio actual (el último punto de la serie = precio actual). */
export function preciosDeSerie(serie: Serie, actual: number): number[] {
  const ult = 1 + serie.datos[serie.datos.length - 1] / 100;
  if (!(ult > 0)) return [];
  return serie.datos.map((d) => (actual * (1 + d / 100)) / ult);
}

/** Posición normalizada [0, 1] de `valor` dentro de `[min, max]`; undefined si el rango no es válido. */
export function posicionEnRango(valor: number, min: number, max: number): number | undefined {
  if (!Number.isFinite(valor) || !Number.isFinite(min) || !Number.isFinite(max) || max < min) return undefined;
  if (max === min) return 0.5;
  return Math.max(0, Math.min(1, (valor - min) / (max - min)));
}

/** SVG del gráfico listo para incrustar. `etiquetas` va en el tooltip (title). */
export function svgSparkline(serie: Serie, etiqueta = '', ancho = 120, alto = 32): string {
  const pts = puntosPolilinea(serie.datos, ancho, alto);
  if (!pts) return '';
  const lista = pts.split(' ');
  const primero = lista[0].split(',');
  const ultimo = lista[lista.length - 1].split(',');
  const t = tendencia(serie.cambio);
  const tit = etiqueta ? `<title>${etiqueta.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)}</title>` : '';
  const base = lista.length >= 2
    ? `<line class="spark-base" x1="2" y1="${primero[1]}" x2="${ancho - 2}" y2="${primero[1]}" stroke="currentColor" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="2 2"/>`
    : '';
  return `<svg class="spark ${t}" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}" role="img">${tit}`
    + base
    + `<polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`
    + `<circle cx="${ultimo[0]}" cy="${ultimo[1]}" r="2.2" fill="currentColor"/></svg>`;
}

export interface PuntoDia {
  dia: string;
  total: number;
  /** Posición de 0 a 1 (y = 0 arriba) y franja que responde al ratón. */
  x: number;
  y: number;
  desde: number;
  hasta: number;
  conDia: boolean;
  conValor: boolean;
  /** El valor va debajo del punto: es más bajo que sus vecinos y encima taparía la línea. */
  abajo: boolean;
}

/**
 * Geometría de una gráfica por días (`dia` = AAAA-MM-DD, en orden). La distancia entre puntos es la de los días reales,
 * y solo llevan texto los que caben: primero el último, el mayor, el menor y el primero.
 */
export function graficoDias(entradas: readonly { dia: string; total: number }[]): { puntos: PuntoDia[]; marcas: { valor: number; y: number }[] } {
  const porDia = new Map<string, number>();
  for (const e of entradas) if (Number.isFinite(e.total) && Number.isFinite(Date.parse(e.dia))) porDia.set(e.dia, e.total);
  const dias = [...porDia].map(([dia, total]) => ({ dia, total, t: Date.parse(dia) })).sort((a, b) => a.t - b.t);
  if (!dias.length) return { puntos: [], marcas: [] };
  const n = dias.length;
  const totales = dias.map((d) => d.total);
  const min = Math.min(...totales);
  const max = Math.max(...totales);
  const rango = max - min || Math.abs(max) * 0.4 || 1;
  const suelo = min - rango * 0.25;
  const alto = max - min + rango * 0.5;
  const y = (v: number) => 1 - (v - suelo) / alto;
  const tramo = dias[n - 1].t - dias[0].t;
  const xs = dias.map((d) => (tramo ? (d.t - dias[0].t) / tramo : 0.5));

  const orden = [...new Set([n - 1, totales.indexOf(max), totales.indexOf(min), 0, ...dias.keys()])];
  const conTexto = new Set<number>();
  for (const i of orden) if ([...conTexto].every((j) => Math.abs(xs[i] - xs[j]) >= 0.11)) conTexto.add(i);

  const bruto = alto / 5;
  const base = 10 ** Math.floor(Math.log10(bruto));
  const paso = base * ([1, 2, 5, 10].find((m) => m * base >= bruto) ?? 10);
  const marcas: { valor: number; y: number }[] = [];
  for (let k = Math.max(0, Math.ceil(suelo / paso)); k * paso <= suelo + alto; k++) {
    const valor = Number((k * paso).toPrecision(12));
    marcas.push({ valor, y: y(valor) });
  }

  return {
    marcas,
    puntos: dias.map((d, i) => ({
      dia: d.dia,
      total: d.total,
      x: xs[i],
      y: y(d.total),
      desde: i ? (xs[i - 1] + xs[i]) / 2 : -0.04,
      hasta: i < n - 1 ? (xs[i] + xs[i + 1]) / 2 : 1.04,
      conDia: conTexto.has(i),
      conValor: conTexto.has(i),
      abajo: (i > 0 || i < n - 1) && [i - 1, i + 1].every((j) => totales[j] === undefined || totales[j] > d.total),
    })),
  };
}
