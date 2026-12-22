// Resumen de las ofertas seleccionadas en la lista del trade.
import { tx } from './i18n';
import type { Divisas } from './ninja';
import { abreviar, monedaMasUsada, precioEn, redondear } from './ninja';
import type { Oferta } from './trade';

export interface ResumenSeleccion {
  /** Número de filas seleccionadas. */
  cantidad: number;
  /** Cuántas tienen un precio convertible a la divisa primaria. */
  conPrecio: number;
  /** Valores en la divisa primaria, de menor a mayor. */
  valores: number[];
  minimo?: number;
  maximo?: number;
  mediana?: number;
  /** Moneda más usada en las filas elegidas. */
  moneda?: string;
}

export function resumirSeleccion(ofertas: Oferta[], indices: Iterable<number>, divisas: Divisas): ResumenSeleccion {
  const elegidas = [...new Set(indices)].filter((i) => i >= 0 && i < ofertas.length);
  const valores = elegidas
    .map((i) => divisas.aPrimaria(ofertas[i].cantidad, ofertas[i].divisa))
    .filter((v): v is number => v !== undefined && v > 0)
    .sort((a, b) => a - b);
  const n = valores.length;
  const mediana = n ? (n % 2 ? valores[(n - 1) / 2] : (valores[n / 2 - 1] + valores[n / 2]) / 2) : undefined;
  return { cantidad: elegidas.length, conPrecio: n, valores, minimo: valores[0], maximo: valores[n - 1], mediana, moneda: monedaMasUsada(elegidas.map((i) => ofertas[i]), divisas) };
}

const equivale = (t?: string) => (t ? ` (≈ ${t})` : '');

/** Texto de la selección listo para copiar: una línea de resumen y una por oferta (precio original, item y vendedor). */
export function textoSeleccion(ofertas: Oferta[], indices: Iterable<number>, divisas: Divisas): string {
  const elegidas = [...new Set(indices)].filter((i) => i >= 0 && i < ofertas.length).sort((a, b) => a - b);
  if (!elegidas.length) return '';
  const r = resumirSeleccion(ofertas, elegidas, divisas);
  const fmt = (v: number) => precioEn(divisas, v, r.moneda).texto;
  const cabecera = r.mediana !== undefined
    ? tx`${r.cantidad} ofertas · mediana ${fmt(r.mediana)}${equivale(precioEn(divisas, r.mediana, r.moneda).equivale)} · rango ${fmt(r.minimo!)} – ${fmt(r.maximo!)}`
    : tx`${r.cantidad} ofertas`;
  const lineas = elegidas.map((i) => {
    const o = ofertas[i];
    return `${redondear(o.cantidad)} ${abreviar(o.divisa)} · ${o.nombreItem ?? o.baseItem ?? 'item'} · ${o.vendedor ?? '—'}`;
  });
  return [cabecera, ...lineas].join('\n');
}
