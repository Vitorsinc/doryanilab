// Filtros del trade para las propiedades del item (DPS, defensas, sockets, calidad, niveles), como los del
// trade oficial. Ids y grupos comprobados contra /api/trade2/data/filters (2026-12-18):
//   type_filters: ilvl, quality · equipment_filters: dps, pdps, edps, crit, aps, ar, ev, es, block, spirit,
//   rune_sockets · req_filters: lvl.
// Desmarcados por defecto: no cambian la búsqueda hasta que el usuario los activa.
import { tx } from './i18n';
import type { Mod } from './item';
import type { Propiedades } from './propiedades';
import type { Filtro, PropiedadTrade } from './trade';

interface Definicion {
  etiqueta: string;
  valor: number | undefined;
  texto: (v: number) => string;
  propiedad: PropiedadTrade;
  /** Mínimo sugerido a partir del valor del item (por defecto, el valor tal cual). */
  minimo?: (v: number) => number;
  /** Sugerir máximo en vez de mínimo (nivel requerido: el comprador quiere "como mucho" ese nivel). */
  comoMaximo?: boolean;
}

const dos = (v: number) => v.toFixed(2);
const eq = (grupo: PropiedadTrade['grupo'], id: string, exacto = false): PropiedadTrade =>
  (exacto ? { grupo, id, exacto } : { grupo, id });

/** Índice del filtro que corresponde a una línea de propiedades («DPS (Q20)» usa el filtro «DPS»); -1 si el trade no la filtra. */
export function filtroDeLinea(etiqueta: string, filtros: Filtro[]): number {
  const inicio = `${etiqueta.replace(/ \(Q20\)$/, '')}: `;
  return filtros.findIndex((f) => f.propiedad !== undefined && f.mod.texto.startsWith(inicio));
}

/** Filas de propiedades del item para el trade, en el orden del tooltip. Solo las que el item tiene. */
export function filtrosPropiedades(prop: Propiedades): Filtro[] {
  const a = prop.arma;
  const defs: Definicion[] = [
    { etiqueta: 'Item Level', valor: prop.nivelItem, texto: String, propiedad: eq('type_filters', 'ilvl', true) },
    { etiqueta: 'Requires Level', valor: prop.nivelRequerido, texto: String, propiedad: eq('req_filters', 'lvl', true), comoMaximo: true },
    { etiqueta: 'Rune Sockets', valor: prop.huecosRuna, texto: String, propiedad: eq('equipment_filters', 'rune_sockets', true) },
    { etiqueta: 'Quality', valor: prop.calidad, texto: (v) => `+${v}%`, propiedad: eq('type_filters', 'quality', true) },
    { etiqueta: 'DPS', valor: a?.dps, texto: dos, propiedad: eq('equipment_filters', 'dps'), minimo: Math.floor },
    { etiqueta: 'Physical DPS', valor: a?.dpsFisico, texto: dos, propiedad: eq('equipment_filters', 'pdps'), minimo: Math.floor },
    { etiqueta: 'Elemental DPS', valor: a?.dpsElemental, texto: dos, propiedad: eq('equipment_filters', 'edps'), minimo: Math.floor },
    { etiqueta: 'Critical Hit Chance', valor: a?.critico, texto: (v) => `${dos(v)}%`, propiedad: eq('equipment_filters', 'crit') },
    { etiqueta: 'Attacks per Second', valor: a?.ataquesPorSegundo, texto: dos, propiedad: eq('equipment_filters', 'aps') },
    { etiqueta: 'Armour', valor: prop.armadura, texto: String, propiedad: eq('equipment_filters', 'ar') },
    { etiqueta: 'Evasion Rating', valor: prop.evasion, texto: String, propiedad: eq('equipment_filters', 'ev') },
    { etiqueta: 'Energy Shield', valor: prop.escudoEnergia, texto: String, propiedad: eq('equipment_filters', 'es') },
    { etiqueta: 'Block chance', valor: prop.bloqueo, texto: (v) => `${v}%`, propiedad: eq('equipment_filters', 'block') },
    { etiqueta: 'Spirit', valor: prop.espiritu, texto: String, propiedad: eq('equipment_filters', 'spirit') },
  ];
  const filas: Filtro[] = [];
  for (const d of defs) {
    if (d.valor === undefined || !Number.isFinite(d.valor) || d.valor <= 0) continue;
    const mod: Mod = { texto: `${d.etiqueta}: ${d.texto(d.valor)}`, tipo: 'explicit', valores: [d.valor] };
    const fila: Filtro = { mod, propiedad: d.propiedad, statTexto: tx`Filtro del trade: ${d.propiedad.id}`, activo: false };
    if (d.comoMaximo) fila.max = d.valor;
    else {
      const min = (d.minimo ?? ((v: number) => v))(d.valor);
      fila.min = min;
      fila.minBase = min;
    }
    filas.push(fila);
  }
  return filas;
}
