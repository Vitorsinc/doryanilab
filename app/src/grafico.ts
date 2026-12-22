// Gráfico de línea (sparkline) para la evolución reciente de un precio. Funciones puras, sin dependencias.
import { LOCAL, PCT } from './i18n';

export interface Serie {
  /** Cambio porcentual acumulado de cada día respecto al inicio de la ventana (7 días en poe.ninja). */
  datos: number[];
  /** Cambio total de la ventana, en %. */
  cambio: number;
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

/** SVG del gráfico listo para incrustar. `etiquetas` va en el tooltip (title). */
export function svgSparkline(serie: Serie, etiqueta = '', ancho = 120, alto = 32): string {
  const pts = puntosPolilinea(serie.datos, ancho, alto);
  if (!pts) return '';
  const ultimo = pts.split(' ').pop()!.split(',');
  const t = tendencia(serie.cambio);
  const tit = etiqueta ? `<title>${etiqueta.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)}</title>` : '';
  return `<svg class="spark ${t}" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}" role="img">${tit}`
    + `<polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`
    + `<circle cx="${ultimo[0]}" cy="${ultimo[1]}" r="2.2" fill="currentColor"/></svg>`;
}
