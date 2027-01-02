// Enlace y preparación de búsqueda en el trade oficial para una pieza de una guía (o personaje PoB2).
// Abre la búsqueda en la web: no gasta peticiones de búsqueda.
import { claseDeNombre } from './bases';
import type { ModPedido, PrecioTrade } from './buscar-mejora';
import { PASOS_APROXIMADOS, type Paso } from './busqueda-aproximada';
import type { ComparacionPieza, FichaItem } from './comparar-guia';
import { tx } from './i18n';
import { type Item, type Mod, parsearItem } from './item';
import { type EntradaCatalogoStat, type Filtro, puedeElegirBase, puedeElegirClase, type PropiedadTrade, type Trade } from './trade';

export type ModoBusquedaGuia = 'base' | 'categoria' | 'cualquiera' | 'unico';
export type GrupoFiltroGuia = 'propiedad' | 'runa' | 'implicito' | 'explicito';

export interface FilaFiltroTradeGuia {
  filtro: Filtro;
  grupo: GrupoFiltroGuia;
  etiqueta: string;
  /** Clave estable para sincronizar casillas en la tarjeta de Guía (`prop:...` o `mod:...`). */
  clave: string;
  local?: boolean;
  /** No se escala con el deslizador de porcentaje mínimo (p. ej. +X to Level of..., Rune Sockets, Grants Skill). */
  exacto?: boolean;
  /** Valor real al 100 % para recalcular el mínimo al mover el deslizador. */
  valorBase?: number;
  /** Decimales a conservar al escalar el mínimo (p. ej. 2 para Crit/APS, 0 para enteros). */
  decimales?: number;
}

export interface OpcionesEnlaceTradeGuia {
  /** Claves (`prop:...` / `mod:...`) desmarcadas por el usuario en la tarjeta de Guía. */
  desmarcadas?: ReadonlySet<string>;
}

/** true si esa propiedad de una ficha de PoB2 tiene filtro equivalente en el trade oficial. */
export function esPropiedadTradeGuia(etiqueta: string): boolean {
  return etiqueta === 'Grants Skill' || Object.prototype.hasOwnProperty.call(PROPS_TRADE, etiqueta);
}

export const clavePropiedadTradeGuia = (etiqueta: string, valor: string): string => `prop:${etiqueta}:${valor}`;
export const claveModTradeGuia = (texto: string): string => `mod:${texto.trim()}`;

export interface TradeGuiaPreparado {
  pieza: ComparacionPieza;
  ficha?: FichaItem;
  item: Item;
  base?: string;
  clase?: string;
  puedeBase: boolean;
  puedeCategoria: boolean;
  modoInicial: ModoBusquedaGuia;
  minPctInicial: number;
  estadoInicial: string;
  filas: FilaFiltroTradeGuia[];
  catalogo?: EntradaCatalogoStat[];
  construirEnlace: (op: { modo: ModoBusquedaGuia; filas: readonly FilaFiltroTradeGuia[]; estado?: string }) => string;
}

type TradeMinimo = Pick<Trade, 'cargarStats' | 'filtros' | 'consulta' | 'enlaceWeb'> & Partial<Pick<Trade, 'emparejarHabilidad' | 'catalogoStats'>>;

const PROPS_TRADE: Readonly<Record<string, { propiedad: PropiedadTrade; decimales?: number; exacto?: boolean }>> = {
  DPS: { propiedad: { grupo: 'equipment_filters', id: 'dps' } },
  'Physical DPS': { propiedad: { grupo: 'equipment_filters', id: 'pdps' } },
  'Elemental DPS': { propiedad: { grupo: 'equipment_filters', id: 'edps' } },
  'Critical Hit Chance': { propiedad: { grupo: 'equipment_filters', id: 'crit' }, decimales: 2 },
  'Attacks per Second': { propiedad: { grupo: 'equipment_filters', id: 'aps' }, decimales: 2 },
  Armour: { propiedad: { grupo: 'equipment_filters', id: 'ar' } },
  'Evasion Rating': { propiedad: { grupo: 'equipment_filters', id: 'ev' } },
  'Energy Shield': { propiedad: { grupo: 'equipment_filters', id: 'es' } },
  'Block chance': { propiedad: { grupo: 'equipment_filters', id: 'block' } },
  Spirit: { propiedad: { grupo: 'equipment_filters', id: 'spirit' } },
  'Rune Sockets': { propiedad: { grupo: 'equipment_filters', id: 'rune_sockets', exacto: true }, exacto: true },
};

const CLASE_POR_HUECO: Readonly<Record<string, string>> = {
  Helmet: 'Helmets',
  'Body Armour': 'Body Armours',
  Gloves: 'Gloves',
  Boots: 'Boots',
  Amulet: 'Amulets',
  Belt: 'Belts',
  'Ring 1': 'Rings',
  'Ring 2': 'Rings',
  'Ring 3': 'Rings',
};

const ES_LOCAL_ARMA = /increased Physical Damage$|increased Attack Speed$|increased Critical (?:Hit|Strike) Chance$|to Accuracy Rating$|^Adds \d+(?:\.\d+)? to \d+(?:\.\d+)? (?:Physical|Fire|Cold|Lightning|Chaos) Damage$/i;
const ES_LOCAL_ARMADURA = /(?:increased|to) (?:Armour|Evasion(?: Rating)?|maximum Energy Shield|Energy Shield)(?: and (?:Armour|Evasion(?: Rating)?|Energy Shield))*$/i;

function esModExacto(texto: string): boolean {
  return / to Level of /i.test(texto) || /\bCharm Slots?\b/i.test(texto) || /\badditional\b/i.test(texto);
}

/** Recalcula el mínimo de una fila según el porcentaje mínimo (50–100 %), respetando valores exactos o editados a mano. */
export function recalcularMinimoGuia(fila: FilaFiltroTradeGuia, minPct: number): number | undefined {
  if (fila.filtro.editado) return fila.filtro.min;
  if (fila.filtro.invertido || fila.valorBase === undefined) return fila.filtro.min;
  if (fila.exacto || fila.valorBase <= 0 || minPct >= 100) return fila.valorBase;
  const escalado = fila.valorBase * (minPct / 100);
  const d = fila.decimales ?? 0;
  if (d > 0) {
    const f = 10 ** d;
    return Math.floor(escalado * f) / f;
  }
  return Math.floor(escalado);
}

function etiquetaTipoMod(tipo: string | undefined): string {
  switch (tipo) {
    case 'enchant': return ' (enchant)';
    case 'rune': return ' (rune)';
    case 'implicit': return ' (implicit)';
    case 'fractured': return ' (fractured)';
    case 'desecrated': return ' (desecrated)';
    case 'crafted': return ' (crafted)';
    default: return '';
  }
}

function construirTextoSintetico(pieza: ComparacionPieza, ficha: FichaItem | undefined, clase: string): string {
  const rareza = pieza.unico ? 'Unique' : (ficha?.rareza === 'MAGIC' ? 'Magic' : 'Rare');
  const nombre = pieza.unico ?? ficha?.nombre ?? 'Guide';
  const base = ficha?.base ?? pieza.base ?? '';
  const cabecera = [`Item Class: ${clase}`, `Rarity: ${rareza}`, nombre, ...(base && base !== nombre ? [base] : [])].join('\n');
  const secciones: string[] = [cabecera, 'Item Level: 80'];

  if (ficha?.mods?.length) {
    const nImp = ficha.implicitos ?? 0;
    const tipos = Array.isArray(ficha.tipos) ? ficha.tipos : [];
    const bloquesImp: string[] = [];
    const bloquesExp: string[] = [];
    ficha.mods.forEach((linea, i) => {
      const t = tipos[i] ?? (i < nImp ? 'implicit' : 'explicit');
      const suf = etiquetaTipoMod(t);
      const txt = /\((?:implicit|enchant|rune|fractured|desecrated|crafted)\)$/i.test(linea) ? linea : `${linea}${suf}`;
      if (i < nImp) bloquesImp.push(txt);
      else bloquesExp.push(txt);
    });
    if (bloquesImp.length) secciones.push(bloquesImp.join('\n'));
    if (bloquesExp.length) secciones.push(bloquesExp.join('\n'));
  } else if (pieza.mods.length) {
    secciones.push(pieza.mods.map((m) => m.texto).join('\n'));
  }
  if (ficha?.corrupto) secciones.push('Corrupted');
  return `${secciones.join('\n--------\n')}\n`;
}

function filasPropiedadesGuia(
  ficha: FichaItem | undefined,
  trade: TradeMinimo,
  minPct: number,
  esUnico: boolean,
): { filas: FilaFiltroTradeGuia[]; tieneDps: boolean; tieneDefensa: boolean } {
  const props = Array.isArray(ficha?.propiedades) ? ficha.propiedades : [];
  const filas: FilaFiltroTradeGuia[] = [];
  let tieneDps = false;
  let tieneDefensa = false;

  for (const p of props) {
    if (p.etiqueta === 'Grants Skill' && trade.emparejarHabilidad) {
      const h = trade.emparejarHabilidad(p.valor);
      if (!h) continue;
      const filtro: Filtro = {
        mod: { texto: `Grants Skill: ${p.valor}`, tipo: 'explicit', valores: [h.nivel] },
        statId: h.statId,
        ...(h.alternativas?.length ? { statAlternativas: h.alternativas } : {}),
        statTexto: h.statTexto,
        propiedad: { grupo: 'skill', id: h.statId, exacto: true },
        min: h.nivel,
        minBase: h.nivel,
        activo: false,
      };
      filas.push({
        filtro,
        grupo: 'propiedad',
        etiqueta: `Grants Skill: ${p.valor}`,
        clave: clavePropiedadTradeGuia(p.etiqueta, p.valor),
        exacto: true,
        valorBase: h.nivel,
      });
      continue;
    }
    const def = PROPS_TRADE[p.etiqueta];
    if (!def) continue;
    const match = /[\d.]+/.exec(p.valor);
    if (!match) continue;
    const valor = Number(match[0]);
    if (!Number.isFinite(valor) || valor <= 0) continue;
    if (def.propiedad.id === 'dps' || def.propiedad.id === 'pdps' || def.propiedad.id === 'edps') tieneDps = true;
    if (def.propiedad.id === 'ar' || def.propiedad.id === 'ev' || def.propiedad.id === 'es') tieneDefensa = true;
    const mod: Mod = { texto: `${p.etiqueta}: ${p.valor}`, tipo: 'explicit', valores: [valor] };
    const valorBase = def.decimales ? Number(valor.toFixed(def.decimales)) : Math.floor(valor);
    const fila: FilaFiltroTradeGuia = {
      filtro: {
        mod,
        propiedad: def.propiedad,
        statTexto: tx`Filtro del trade: ${def.propiedad.id}`,
        min: valorBase,
        minBase: valorBase,
        activo: !esUnico && (def.propiedad.id === 'dps' || def.propiedad.id === 'ar' || def.propiedad.id === 'ev' || def.propiedad.id === 'es'),
      },
      grupo: 'propiedad',
      etiqueta: `${p.etiqueta}: ${p.valor}`,
      clave: clavePropiedadTradeGuia(p.etiqueta, p.valor),
      exacto: def.exacto,
      valorBase,
      decimales: def.decimales,
    };
    fila.filtro.min = recalcularMinimoGuia(fila, minPct);
    filas.push(fila);
  }
  return { filas, tieneDps, tieneDefensa };
}

/** Prepara todos los filtros seleccionables (base/categoría, propiedades, runas, implícitos y explícitos) para una pieza de la guía. */
export async function prepararTradeGuia(
  trade: TradeMinimo,
  pieza: ComparacionPieza,
  fichaUnico: FichaItem | undefined,
  ajustes: { estado: string; tolerancia: number },
): Promise<TradeGuiaPreparado | null> {
  const ficha = pieza.fichaGuia ?? fichaUnico;
  const base = ficha?.base ?? pieza.base;
  if (!pieza.unico && !base) return null;

  const clase = (base && (await claseDeNombre(base))) ?? CLASE_POR_HUECO[pieza.hueco] ?? 'Flasks';
  const texto = construirTextoSintetico(pieza, ficha, clase);
  const item = parsearItem(texto);
  if (!item) return null;

  await trade.cargarStats();
  const minPctInicial = Math.max(50, Math.min(100, Math.round((1 - ajustes.tolerancia) * 100 / 5) * 5));
  const esUnico = item.rareza === 'Unique';
  const { filas: filasProp, tieneDps, tieneDefensa } = filasPropiedadesGuia(ficha, trade, minPctInicial, esUnico);

  const filtrosMod = trade.filtros(item, 0);
  const filasMod: FilaFiltroTradeGuia[] = filtrosMod.map((f) => {
    const tipo = f.mod.tipo;
    const grupo: GrupoFiltroGuia = tipo === 'rune' || tipo === 'enchant'
      ? 'runa'
      : tipo === 'implicit'
        ? 'implicito'
        : 'explicito';
    const localArma = tieneDps && (f.statTexto?.includes('(Local)') || ES_LOCAL_ARMA.test(f.mod.texto));
    const localArmadura = tieneDefensa && (f.statTexto?.includes('(Local)') || ES_LOCAL_ARMADURA.test(f.mod.texto));
    const local = Boolean(localArma || localArmadura);
    const exacto = esModExacto(f.mod.texto);
    const valorBase = f.min;
    const filtrable = Boolean(f.statId);
    const activoPorDefecto = filtrable && !esUnico && grupo === 'explicito' && !local;
    const fila: FilaFiltroTradeGuia = {
      filtro: { ...f, activo: activoPorDefecto, minBase: valorBase },
      grupo,
      etiqueta: f.mod.texto,
      clave: claveModTradeGuia(f.mod.texto),
      ...(local ? { local: true } : {}),
      ...(exacto ? { exacto: true } : {}),
      ...(valorBase !== undefined ? { valorBase } : {}),
    };
    fila.filtro.min = recalcularMinimoGuia(fila, minPctInicial);
    return fila;
  });

  const puedeBase = !esUnico && Boolean(base) && puedeElegirBase(item);
  const puedeCategoria = !esUnico && puedeElegirClase(item);
  const modoInicial: ModoBusquedaGuia = esUnico
    ? 'unico'
    : puedeCategoria
      ? 'categoria'
      : puedeBase
        ? 'base'
        : 'cualquiera';

  const construirEnlace = ({ modo, filas, estado }: { modo: ModoBusquedaGuia; filas: readonly FilaFiltroTradeGuia[]; estado?: string }): string => {
    const filtros = filas.map((f) => f.filtro);
    const consulta = trade.consulta(item, filtros, {
      estado: estado ?? ajustes.estado,
      mismaBase: modo === 'base',
      filtrarCategoria: modo === 'categoria',
      web: true,
    });
    return trade.enlaceWeb(consulta);
  };

  return {
    pieza,
    ficha,
    item,
    base,
    clase,
    puedeBase,
    puedeCategoria,
    modoInicial,
    minPctInicial,
    estadoInicial: ajustes.estado,
    filas: [...filasProp, ...filasMod],
    catalogo: trade.catalogoStats?.(),
    construirEnlace,
  };
}

/**
 * Abre la búsqueda en Trade para una pieza de la guía.
 * Por defecto incluye todos los mods y propiedades filtrables que se muestran en la tarjeta,
 * excluyendo únicamente las claves que el usuario haya desmarcado en la tarjeta (`opciones.desmarcadas`).
 */
export async function enlaceTradeGuia(
  trade: TradeMinimo,
  p: Pick<ComparacionPieza, 'unico' | 'base' | 'mods'> & Partial<Pick<ComparacionPieza, 'hueco' | 'fichaGuia'>>,
  ajustes: { estado: string; tolerancia: number },
  opciones?: OpcionesEnlaceTradeGuia,
): Promise<string | undefined> {
  // Único de guía .build sin ficha detallada: solo se busca por su nombre.
  if (p.unico && !p.fichaGuia) {
    return trade.enlaceWeb({ query: { status: { option: ajustes.estado }, name: p.unico }, sort: { price: 'asc' } });
  }
  const desmarcadas = opciones?.desmarcadas;
  // Con ficha real (personaje PoB2) o selección explícita, reutilizamos prepararTradeGuia activando por defecto todo lo no desmarcado.
  if (p.fichaGuia || desmarcadas) {
    const completa: ComparacionPieza = {
      hueco: p.hueco ?? '',
      unico: p.unico,
      base: p.base,
      mods: p.mods,
      notas: [],
      fichaGuia: p.fichaGuia,
    };
    const prep = await prepararTradeGuia(trade, completa, undefined, ajustes);
    if (!prep) return undefined;
    const filas = prep.filas.map((f) => ({
      ...f,
      filtro: {
        ...f.filtro,
        activo: Boolean(f.filtro.statId || f.filtro.propiedad) && !desmarcadas?.has(f.clave),
      },
    }));
    return prep.construirEnlace({ modo: prep.modoInicial, filas });
  }
  if (!p.base) return undefined;
  // Los frascos y talismanes no están entre las clases: se buscan por su base.
  const clase = (await claseDeNombre(p.base)) ?? 'Flasks';
  const mods = p.mods.length ? `--------\n${p.mods.map((m) => m.texto).join('\n')}\n` : '';
  const item = parsearItem(`Item Class: ${clase}\nRarity: Rare\nGuide\n${p.base}\n--------\nItem Level: 80\n${mods}`);
  if (!item) return undefined;
  await trade.cargarStats();
  const filtros = trade.filtros(item, ajustes.tolerancia).map((f) => ({
    ...f, activo: Boolean(f.statId),
    // Con el margen, un +2 a niveles se quedaría en +1.
    ...(/ to Level of /.test(f.mod.texto) ? { min: f.mod.valores[0] } : {}),
  }));
  return trade.enlaceWeb(trade.consulta(item, filtros, { estado: ajustes.estado, mismaBase: false, web: true }));
}

export interface ConsultaParecidasGuia {
  item: Item;
  filtros: Filtro[];
  consulta: ReturnType<Trade['consulta']>;
}

/** Prepara el item, los filtros activos (con roll original como `minBase`) y la consulta base para buscar ofertas parecidas de una pieza de la guía. */
export async function prepararConsultaParecidasGuia(
  trade: TradeMinimo,
  pieza: ComparacionPieza,
  ajustes: { estado: string; tolerancia: number },
  opciones?: OpcionesEnlaceTradeGuia,
): Promise<ConsultaParecidasGuia | undefined> {
  if (pieza.unico) return undefined;
  const prep = await prepararTradeGuia(trade, pieza, undefined, ajustes);
  if (!prep) return undefined;
  const desmarcadas = opciones?.desmarcadas;
  const filtros = prep.filas.map((f) => ({
    ...f.filtro,
    activo: Boolean(f.filtro.statId || f.filtro.propiedad)
      && (desmarcadas ? !desmarcadas.has(f.clave) : f.filtro.activo),
  }));
  const consulta = trade.consulta(prep.item, filtros, {
    estado: ajustes.estado,
    mismaBase: prep.modoInicial === 'base',
    filtrarCategoria: prep.modoInicial === 'categoria',
    web: false,
  });
  return { item: prep.item, filtros, consulta };
}

/** Con los mods de la guía solo se afloja cuántos hay que cumplir: los mínimos son los que se ven y se pueden editar. */
export const PASOS_GUIA: readonly Paso[] = PASOS_APROXIMADOS.map((p) => ({ ...p, factor: 1 }));

/** Los explícitos de la pieza de la guía, como los mods que se eligen en «Buscar mejora». */
export function modsDeGuia(prep: Pick<TradeGuiaPreparado, 'filas'>): ModPedido[] {
  const bloques = new Set<number>();
  return prep.filas.flatMap(({ grupo, filtro, clave }) => {
    if (grupo !== 'explicito' || !filtro.statId) return [];
    if (filtro.bloque !== undefined) {
      if (bloques.has(filtro.bloque)) return [];
      bloques.add(filtro.bloque);
    }
    const tipo = filtro.mod.tipo === 'fractured' || filtro.mod.tipo === 'desecrated' || filtro.mod.tipo === 'crafted' ? filtro.mod.tipo : undefined;
    return [{
      texto: (filtro.statTexto ?? filtro.mod.texto).replace(/\s*\(Local\)$/i, ''),
      ...(filtro.min !== undefined ? { min: filtro.min } : {}),
      ...(tipo ? { tipo } : {}),
      ids: [filtro.statId, ...(filtro.statAlternativas ?? [])],
      clave,
    }];
  });
}

/** La búsqueda de «Buscar mejora» sobre una pieza de la guía: su categoría o base y los mods elegidos. */
export function consultaGuiaElegida(
  trade: Pick<Trade, 'consulta' | 'idsDeModConTipo'>,
  prep: Pick<TradeGuiaPreparado, 'item' | 'modoInicial'>,
  op: { conMods: readonly ModPedido[]; sinMods: ReadonlyArray<string | ModPedido>; estado: string; precio?: PrecioTrade },
): { filtros: Filtro[]; consulta: ReturnType<Trade['consulta']> } {
  const idsDe = (texto: string, tipo?: ModPedido['tipo'], puestos?: string[]): string[] => {
    const ids = puestos?.length ? puestos : trade.idsDeModConTipo(texto, tipo);
    if (!ids.length) throw new Error(tx`El trade no tiene el mod «${texto}». Quítalo para buscar.`);
    return ids;
  };
  const filtro = (texto: string, [statId, ...resto]: string[], min?: number, max?: number): Filtro => ({
    mod: { texto, tipo: 'explicit', valores: min !== undefined ? [min] : [] },
    statId,
    ...(resto.length ? { statAlternativas: resto } : {}),
    statTexto: texto,
    ...(min !== undefined ? { min, minBase: min } : {}),
    ...(max !== undefined ? { max } : {}),
    activo: true,
  });
  const filtros = op.conMods.filter((m) => !m.desactivado).map((m) => filtro(m.texto, idsDe(m.texto, m.tipo, m.ids), m.min, m.max));
  const evitados = op.sinMods
    .map((m): ModPedido => (typeof m === 'string' ? { texto: m } : m))
    .filter((m) => !m.desactivado)
    .map((m) => ({ ...filtro(m.texto, idsDe(m.texto, m.tipo, m.ids)), excluir: true }));
  const consulta = trade.consulta(prep.item, [...filtros, ...evitados], {
    estado: op.estado,
    mismaBase: prep.modoInicial === 'base',
    filtrarCategoria: prep.modoInicial === 'categoria',
    web: false,
  });
  if (op.precio) {
    const fs = consulta.query.filters as Record<string, { filters?: Record<string, unknown> }>;
    fs.trade_filters = { filters: { ...(fs.trade_filters?.filters ?? {}), price: op.precio } };
  }
  return { filtros, consulta };
}
