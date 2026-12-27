// Filtros del trade para las propiedades del item (DPS, defensas, sockets, calidad, niveles), como los del
// trade oficial. Ids y grupos comprobados contra /api/trade2/data/filters (2026-12-18):
//   type_filters: ilvl, quality · equipment_filters: dps, pdps, edps, crit, aps, ar, ev, es, block, spirit,
//   rune_sockets · req_filters: lvl · misc_filters: gem_level, gem_sockets.
// Desmarcados por defecto salvo en gemas (nivel ≥ 19, sockets ≥ 3, calidad ≥ 16).
import { tx } from './i18n';
import type { Item, Mod } from './item';
import type { Propiedades } from './propiedades';
import type { Filtro, PropiedadTrade } from './trade';

interface Definicion {
  etiqueta: string;
  valor: number | undefined;
  texto: (v: number) => string;
  propiedad: PropiedadTrade;
  /** El valor a calidad 20, si tiene menos: con ese compara el trade, y de él sale el mínimo. */
  valorQ20?: number;
  /** Mínimo sugerido a partir del valor del item (por defecto, el valor tal cual). */
  minimo?: (v: number) => number;
  /** Sugerir máximo en vez de mínimo (nivel requerido: el comprador quiere "como mucho" ese nivel). */
  comoMaximo?: boolean;
  /** Marcado por defecto al crear el filtro. */
  activo?: boolean;
}

const dos = (v: number) => v.toFixed(2);
const eq = (grupo: PropiedadTrade['grupo'], id: string, exacto = false): PropiedadTrade =>
  (exacto ? { grupo, id, exacto } : { grupo, id });

export type EmparejarHabilidad = (valor: string) => {
  statId: string;
  alternativas?: string[];
  statTexto: string;
  nivel: number;
} | undefined;

/** Índice del filtro que corresponde a una línea de propiedades («DPS (Q20)» usa el filtro «DPS»); -1 si el trade no la filtra. */
export function filtroDeLinea(etiqueta: string, filtros: Filtro[], valor?: string): number {
  const base = etiqueta.replace(/ \(Q20\)$/, '');
  if (valor !== undefined && base === 'Grants Skill') {
    const exacto = `${base}: ${valor}`;
    return filtros.findIndex((f) => f.propiedad !== undefined && f.mod.texto === exacto);
  }
  const inicio = `${base}: `;
  return filtros.findIndex((f) => f.propiedad !== undefined && f.mod.texto.startsWith(inicio));
}

/**
 * Filas de propiedades del item para el trade, en el orden del tooltip. Solo las que el item tiene, salvo los sockets:
 * con `conSockets` (el item puede llevarlos) salen aunque tenga 0, con mínimo 1.
 */
export function filtrosPropiedades(
  prop: Propiedades,
  conSockets = false,
  corrupto = false,
  emparejarHabilidad?: EmparejarHabilidad,
): Filtro[] {
  const a = prop.arma;
  const defs: Definicion[] = [
    { etiqueta: 'Item Level', valor: prop.nivelItem, texto: String, propiedad: eq('type_filters', 'ilvl', true) },
    { etiqueta: 'Requires Level', valor: prop.nivelRequerido, texto: String, propiedad: eq('req_filters', 'lvl', true), comoMaximo: true },
    { etiqueta: 'Rune Sockets', valor: prop.huecosRuna, texto: String, propiedad: eq('equipment_filters', 'rune_sockets', true) },
    { etiqueta: 'Gem Level', valor: prop.nivelGema, texto: String, propiedad: eq('misc_filters', 'gem_level', true), activo: (prop.nivelGema ?? 0) >= 19 },
    { etiqueta: 'Gem Sockets', valor: prop.huecosGema, texto: String, propiedad: eq('misc_filters', 'gem_sockets', true), activo: (prop.huecosGema ?? 0) >= 3 },
    { etiqueta: 'Quality', valor: prop.calidad, texto: (v) => `+${v}%`, propiedad: eq('type_filters', 'quality', true), activo: prop.rareza === 'Gem' && (prop.calidad ?? 0) >= 16 },
    { etiqueta: 'DPS', valor: a?.dps, valorQ20: a?.dpsQ20, texto: dos, propiedad: eq('equipment_filters', 'dps'), minimo: Math.floor },
    { etiqueta: 'Physical DPS', valor: a?.dpsFisico, valorQ20: a?.dpsFisicoQ20, texto: dos, propiedad: eq('equipment_filters', 'pdps'), minimo: Math.floor },
    { etiqueta: 'Elemental DPS', valor: a?.dpsElemental, texto: dos, propiedad: eq('equipment_filters', 'edps'), minimo: Math.floor },
    { etiqueta: 'Critical Hit Chance', valor: a?.critico, texto: (v) => `${dos(v)}%`, propiedad: eq('equipment_filters', 'crit') },
    { etiqueta: 'Attacks per Second', valor: a?.ataquesPorSegundo, texto: dos, propiedad: eq('equipment_filters', 'aps') },
    { etiqueta: 'Armour', valor: prop.armadura, valorQ20: prop.armaduraQ20, texto: String, propiedad: eq('equipment_filters', 'ar') },
    { etiqueta: 'Evasion Rating', valor: prop.evasion, valorQ20: prop.evasionQ20, texto: String, propiedad: eq('equipment_filters', 'ev') },
    { etiqueta: 'Energy Shield', valor: prop.escudoEnergia, valorQ20: prop.escudoEnergiaQ20, texto: String, propiedad: eq('equipment_filters', 'es') },
    { etiqueta: 'Block chance', valor: prop.bloqueo, texto: (v) => `${v}%`, propiedad: eq('equipment_filters', 'block') },
    { etiqueta: 'Spirit', valor: prop.espiritu, texto: String, propiedad: eq('equipment_filters', 'spirit') },
  ];
  const filas: Filtro[] = [];
  for (const d of defs) {
    const sinSockets = conSockets && d.propiedad.id === 'rune_sockets' && !d.valor;
    if (sinSockets) d.valor = 0;
    if (d.valor === undefined || !Number.isFinite(d.valor) || (d.valor <= 0 && !sinSockets)) continue;
    const mod: Mod = { texto: `${d.etiqueta}: ${d.texto(d.valor)}`, tipo: 'explicit', valores: [d.valor] };
    const fila: Filtro = { mod, propiedad: d.propiedad, statTexto: tx`Filtro del trade: ${d.propiedad.id}`, activo: Boolean(d.activo) };
    if (d.comoMaximo) fila.max = d.valor;
    else {
      const min = sinSockets ? 1 : (d.minimo ?? ((v: number) => v))(d.valorQ20 ?? d.valor);
      fila.min = min;
      fila.minBase = min;
    }
    filas.push(fila);
  }
  for (const dato of prop.waystone ?? []) {
    if (!dato.filtro) continue;
    filas.push({
      mod: { texto: `${dato.etiqueta}: ${dato.texto}`, tipo: 'explicit', valores: [dato.valor] },
      propiedad: eq('map_filters', dato.filtro, true),
      statTexto: tx`Filtro del trade: ${dato.filtro}`,
      activo: false, min: dato.valor, minBase: dato.valor,
    });
  }
  if (emparejarHabilidad) {
    for (const valor of prop.habilidades ?? []) {
      const h = emparejarHabilidad(valor);
      if (!h) continue;
      filas.push({
        mod: { texto: `Grants Skill: ${valor}`, tipo: 'explicit', valores: [h.nivel] },
        statId: h.statId,
        ...(h.alternativas?.length ? { statAlternativas: h.alternativas } : {}),
        statTexto: h.statTexto,
        propiedad: { grupo: 'skill', id: h.statId, exacto: true },
        min: h.nivel,
        minBase: h.nivel,
        activo: false,
      });
    }
  }
  if (corrupto) {
    filas.push({
      mod: { texto: 'Corrupted: Yes', tipo: 'explicit', valores: [] },
      propiedad: { grupo: 'misc_filters', id: 'corrupted', exacto: true, opcion: 'true' },
      statTexto: tx`Filtro del trade: ${'corrupted'}`,
      activo: false,
    });
  }
  return filas;
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Filtros de estado del item:
 * - Botones bajo los mods (`estado: true`): «No Único Vaal cultivado» / «Único Vaal cultivado» (`mutated`),
 *   «Fracturado» (`fractured_item`) y «Modificable» (`corrupted`/`mirrored`/`sanctified` = `false`, marcado por
 *   defecto cuando el propio item es modificable).
 * - Chips de la cabecera: «Doble corrupto» (`twice_corrupted`) y «Santificado» (`sanctified`).
 */
export function filtrosEstadoItem(item: Pick<Item, 'rareza' | 'mods' | 'corrupto' | 'dobleCorrupto' | 'santificado' | 'fracturado' | 'texto'>): Filtro[] {
  if (item.rareza !== 'Normal' && item.rareza !== 'Magic' && item.rareza !== 'Rare' && item.rareza !== 'Unique') return [];
  const filas: Filtro[] = [];
  if (item.rareza === 'Unique') {
    const cultivado = item.mods.some((m) => m.mutado);
    filas.push({
      mod: { texto: cultivado ? tx('Único Vaal cultivado') : tx('No Único Vaal cultivado'), tipo: 'explicit', valores: [] },
      propiedad: { grupo: 'misc_filters', id: 'mutated', exacto: true, opcion: cultivado ? 'true' : 'false', estado: true },
      statTexto: cultivado
        ? tx('Filtrar solo Únicos Vaal cultivados (con mods mutados)')
        : tx('Excluir Únicos Vaal cultivados (con mods mutados)'),
      activo: false,
    });
  }
  if (item.fracturado) {
    filas.push({
      mod: { texto: tx('Fracturado'), tipo: 'explicit', valores: [] },
      propiedad: { grupo: 'misc_filters', id: 'fractured_item', exacto: true, opcion: 'true', estado: true },
      statTexto: tx('Filtrar solo objetos fracturados'),
      activo: false,
    });
  }
  const bloqueado = item.corrupto || Boolean(item.santificado) || /^(?:Mirrored|Sanctified|Unmodifiable)$/im.test(item.texto);
  filas.push({
    mod: { texto: tx('Modificable'), tipo: 'explicit', valores: [] },
    propiedad: { grupo: 'misc_filters', id: 'modifiable', exacto: true, opciones: { corrupted: 'false', mirrored: 'false', sanctified: 'false' }, estado: true },
    statTexto: tx('Solo objetos modificables (sin corromper, espejar ni santificar)'),
    activo: !bloqueado,
  });
  if (item.dobleCorrupto) {
    filas.push({
      mod: { texto: 'Twice Corrupted: Yes', tipo: 'explicit', valores: [] },
      propiedad: { grupo: 'misc_filters', id: 'twice_corrupted', exacto: true, opcion: 'true' },
      statTexto: tx`Filtro del trade: ${'twice_corrupted'}`,
      activo: false,
    });
  }
  if (item.santificado) {
    filas.push({
      mod: { texto: 'Sanctified: Yes', tipo: 'explicit', valores: [] },
      propiedad: { grupo: 'misc_filters', id: 'sanctified', exacto: true, opcion: 'true' },
      statTexto: tx`Filtro del trade: ${'sanctified'}`,
      activo: false,
    });
  }
  return filas;
}

const NO_MODIFICABLES = new Set(['corrupted', 'twice_corrupted', 'sanctified']);

/** Alterna un filtro y desactiva los contrarios si chocan («Modificable» frente a «Corrupto» / «Doble corrupto» / «Santificado»). */
export function alternarFiltroConExclusion(filtros: Filtro[], indice: number, activo: boolean): void {
  const f = filtros[indice];
  if (!f) return;
  f.activo = activo;
  if (!activo || !f.propiedad) return;
  const id = f.propiedad.id;
  if (id === 'modifiable') {
    for (const otro of filtros) {
      if (otro !== f && otro.propiedad && NO_MODIFICABLES.has(otro.propiedad.id)) otro.activo = false;
    }
  } else if (NO_MODIFICABLES.has(id)) {
    for (const otro of filtros) {
      if (otro !== f && otro.propiedad?.id === 'modifiable') otro.activo = false;
    }
  }
}

/** Botones compactos para los filtros de estado («No Único Vaal cultivado», «Modificable»), iguales en overlay y app. */
export function botonesEstadoHtml(filtros: Filtro[], atributo: 'data-accion' | 'data-trade-accion'): string {
  const botones = filtros
    .map((f, i) => (f.propiedad?.estado
      ? `<button type="button" class="estado-btn${f.activo ? ' is-active' : ''}" ${atributo}="alternar-filtro" data-idx="${i}" aria-pressed="${f.activo}" title="${esc(f.statTexto ?? '')}">${esc(f.mod.texto)}</button>`
      : ''))
    .filter(Boolean);
  return botones.length ? `<div class="estados-trade">${botones.join('')}</div>` : '';
}
