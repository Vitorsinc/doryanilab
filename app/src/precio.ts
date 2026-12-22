// Decide de dónde sale el precio de un item: poe.ninja (currency, fragmentos, runas, gemas... y únicos)
// o el trade oficial (raros, mágicos y bases normales).
import { tx } from './i18n';
import type { Item } from './item';
import { type Divisas, monedaMasUsada, type Ninja, type PrecioNinja } from './ninja';
import type { Oferta } from './trade';

export type Valoracion =
  | { tipo: 'exchange'; precio: PrecioNinja; total?: number }
  | { tipo: 'unico'; variantes: PrecioNinja[] }
  | { tipo: 'trade' }
  | { tipo: 'sin-precio'; motivo: string };

export async function valorar(item: Item, ninja: Ninja): Promise<Valoracion> {
  if (item.idioma !== 'en') {
    return { tipo: 'sin-precio', motivo: tx('Solo se entiende el juego en inglés por ahora (Opciones > Idioma).') };
  }

  if (item.rareza === 'Unique') {
    if (item.sinIdentificar && !item.base) return { tipo: 'trade' };
    await ninja.cargarUnicos();
    const variantes = ninja.buscarUnico(item.nombre, item.base);
    return variantes.length ? { tipo: 'unico', variantes } : { tipo: 'trade' };
  }

  if (item.rareza === 'Currency' || item.rareza === 'Gem' || item.rareza === 'Otra' || item.rareza === 'Normal') {
    await ninja.cargarExchange();
    const precio = ninja.buscarExchange(item.nombre) ?? ninja.buscarExchange(item.base);
    if (precio) return { tipo: 'exchange', precio, total: item.cantidad && item.cantidad > 1 ? precio.valor * item.cantidad : undefined };
    if (item.rareza === 'Normal') return { tipo: 'trade' };
    return { tipo: 'sin-precio', motivo: tx('poe.ninja no tiene este objeto en la liga elegida.') };
  }

  return { tipo: 'trade' };
}

export interface ResumenOfertas {
  /** Precios de las ofertas en la divisa primaria, de menor a mayor (solo las que se pueden convertir). */
  valores: number[];
  minimo?: number;
  /** Mediana de las 5 más baratas: menos sensible a ofertas trampa o a precios fijados por error. */
  estimado?: number;
  confianza: 'alta' | 'media' | 'baja';
  /** Moneda más usada por los vendedores: en ella se enseñan los precios del resumen. */
  moneda?: string;
}

export function resumirOfertas(ofertas: Oferta[], divisas: Divisas): ResumenOfertas {
  const valores = ofertas
    .map((o) => divisas.aPrimaria(o.cantidad, o.divisa))
    .filter((v): v is number => v !== undefined && v > 0)
    .sort((a, b) => a - b);
  const baratas = valores.slice(0, 5);
  const estimado = baratas.length ? baratas[Math.floor((baratas.length - 1) / 2)] : undefined;
  const confianza = valores.length >= 8 ? 'alta' : valores.length >= 3 ? 'media' : 'baja';
  return { valores, minimo: valores[0], estimado, confianza, moneda: monedaMasUsada(ofertas, divisas) };
}
