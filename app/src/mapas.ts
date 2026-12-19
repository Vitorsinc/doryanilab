// Chequeo de mods de mapa en PoE2: Waystones («Item Class: Waystones») y Tablets («Precursor Tablet»).
// Extrae propiedades y mods del texto copiado y evalúa peligros, avisos y mods buenos según la lista del jugador.
import type { Item } from './item';

export type NivelModMapa = 'peligro' | 'aviso' | 'bueno';
export type NivelEvaluadoMod = NivelModMapa | 'normal';
export type VeredictoMapa = 'evitar' | 'precaucion' | 'ok';

export interface PatronModMapa {
  id: string;
  /** Expresión regular serializada como string (se evalúa sin distinguir mayúsculas). */
  texto: string;
  /** Etiqueta corta mostrada en Ajustes y junto al mod evaluado. */
  etiqueta: string;
  /** Categoría para agrupar o describir el patrón. */
  categoria: string;
  nivel: NivelModMapa;
}

export interface PropiedadesMapa {
  packSize?: number;
  rareza?: number;
  cantidad?: number;
  magicos?: number;
  raros?: number;
  revives?: number;
  dropWaystone?: number;
  usos?: number;
  delirio?: number;
}

export interface InfoMapa {
  tipo: 'waystone' | 'tablet';
  tier?: number;
  cantidadMods: number;
  propiedades: PropiedadesMapa;
  mods: string[];
}

export interface ModEvaluado {
  texto: string;
  nivel: NivelEvaluadoMod;
  patrones: PatronModMapa[];
}

export interface EvaluacionMapa {
  mods: ModEvaluado[];
  peligros: number;
  avisos: number;
  buenos: number;
  veredicto: VeredictoMapa;
}

export const PATRONES_MAPA_DEFECTO: readonly PatronModMapa[] = [
  // Peligros por defecto (marcados inicialmente en «Mods de mapa a evitar»)
  {
    id: 'reflect',
    texto: 'Monsters reflect|Reflects? .*Damage',
    etiqueta: 'Reflejo de daño',
    categoria: 'Supervivencia',
    nivel: 'peligro',
  },
  {
    id: 'sin-regeneracion',
    texto: 'Players cannot Regenerate|cannot Regenerate Life, Mana or Energy Shield',
    etiqueta: 'Sin regeneración',
    categoria: 'Recuperación',
    nivel: 'peligro',
  },
  {
    id: 'menos-recuperacion',
    texto: '(?:reduced|less) Recovery Rate',
    etiqueta: 'Menos recuperación',
    categoria: 'Recuperación',
    nivel: 'peligro',
  },
  {
    id: 'maldicion',
    texto: 'Players are Cursed with|\\bCursed with\\b',
    etiqueta: 'Maldición en jugadores',
    categoria: 'Maldiciones',
    nivel: 'peligro',
  },
  {
    id: 'res-maximas',
    texto: '-[\\d.]+% to all maximum Resistances|maximum Elemental Resistances|Penetrates .*Elemental Resistances',
    etiqueta: 'Res. máximas / penetración',
    categoria: 'Resistencias',
    nivel: 'peligro',
  },
  {
    id: 'dano-extra',
    texto: 'Monsters (?:deal|gain) .*(?:extra Damage as|Damage as Extra)',
    etiqueta: 'Monstruos con daño extra',
    categoria: 'Daño',
    nivel: 'peligro',
  },
  {
    id: 'critico-monstruos',
    texto: 'Monsters have .*increased Critical (?:Hit|Strike) Chance',
    etiqueta: 'Crítico de monstruos',
    categoria: 'Daño',
    nivel: 'peligro',
  },
  {
    id: 'proyectiles-extra',
    texto: 'Monsters fire (?:\\d+|an) additional Projectiles?',
    etiqueta: 'Proyectiles adicionales',
    categoria: 'Daño',
    nivel: 'peligro',
  },

  // Avisos (ámbar por defecto; si el jugador los marca en «Mods de mapa a evitar», pasan a peligro/Evitar)
  {
    id: 'menos-estados',
    texto: '(?:less|reduced) effect of Elemental Ailments|Avoid Elemental Ailments',
    etiqueta: 'Menos estados elementales',
    categoria: 'Ofensivo',
    nivel: 'aviso',
  },
  {
    id: 'menos-critico',
    texto: 'Monsters take .*reduced Extra Damage from Critical (?:Hits|Strikes)',
    etiqueta: 'Resistencia a críticos',
    categoria: 'Ofensivo',
    nivel: 'aviso',
  },
  {
    id: 'armoured-evasive',
    texto: 'Monsters are (?:Armoured|Evasive)',
    etiqueta: 'Monstruos armados / evasivos',
    categoria: 'Ofensivo',
    nivel: 'aviso',
  },
  {
    id: 'menos-frascos',
    texto: 'Players gain .*reduced Flask Charges',
    etiqueta: 'Menos cargas de frasco',
    categoria: 'Recuperación',
    nivel: 'aviso',
  },
  {
    id: 'suelo-danino',
    texto: 'Area has patches of (?:Burning|Chilled|Shocked|Desecrated) Ground',
    etiqueta: 'Suelo elemental / profanado',
    categoria: 'Terreno',
    nivel: 'aviso',
  },

  // Buenos (siempre destacados en verde)
  {
    id: 'packs-extra',
    texto: 'Area contains .*additional packs',
    etiqueta: 'Packs adicionales',
    categoria: 'Recompensa',
    nivel: 'bueno',
  },
  {
    id: 'recompensa-extra',
    texto: 'increased (?:Item Rarity|Item Quantity|Waystone Drop|Experience gain|Gold found)|contain \\d+ additional|additional (?:Rare Monsters|Magic Monsters|Breaches|Strongboxes|Shrines|Essences|Clasped Hand)|affected by (?:Breach|Delirium|Ritual|Expedition|Irradiated)',
    etiqueta: 'Más recompensas / mecánicas',
    categoria: 'Recompensa',
    nivel: 'bueno',
  },
];

const SEPARADOR = '--------';

const LINEA_NO_MOD_MAPA = /^(Corrupted|Unidentified|Mirrored|Split|Unmodifiable|Sanctified|Fractured Item$|Note:|Requires|Item Level:|Stack Size:|Sockets:|Quality|Level:|Waystone Tier:|Revives Available:|Monster Pack Size:|Item Rarity:|Item Quantity:|Magic Monsters:|Rare Monsters:|Waystone Drop Chance:|Uses Remaining:|Delirious:|Place into|Right click|Shift click|Can be|Can only be|Travel to|Waystones can only|Tablets are consumed)/i;

const SUFIJOS_MOD = /\s*\((?:implicit|rune|enchant|desecrated|fractured|crafted)\)$/i;

/** Devuelve los patrones configurables como «Mods de mapa a evitar» (peligros y avisos). */
export function patronesEvitables(patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO): PatronModMapa[] {
  return patrones.filter((p) => p.nivel !== 'bueno');
}

/** Ids seleccionados por defecto en `ajustes.mapasPeligro`: todos los de nivel `'peligro'`. */
export function idsPeligroPorDefecto(patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO): string[] {
  return patrones.filter((p) => p.nivel === 'peligro').map((p) => p.id);
}

/**
 * Normaliza el ajuste guardado en `localStorage.ajustes.mapasPeligro`.
 * Si nunca se guardó (`undefined` / `null` / no array), devuelve los peligros por defecto;
 * si el usuario desmarcó todos (`[]`), respeta el array vacío.
 */
export function normalizarMapasPeligro(
  valor: unknown,
  patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO,
): string[] {
  if (!Array.isArray(valor)) return idsPeligroPorDefecto(patrones);
  const validos = new Set(patrones.filter((p) => p.nivel !== 'bueno').map((p) => p.id));
  const vistos = new Set<string>();
  const salida: string[] = [];
  for (const v of valor) {
    if (typeof v !== 'string' || !validos.has(v) || vistos.has(v)) continue;
    vistos.add(v);
    salida.push(v);
  }
  return salida;
}

function esTablet(item: Item): boolean {
  const clase = item.clase.trim().toLowerCase();
  if (clase === 'tablet' || clase === 'tablets' || clase.includes('tablet')) return true;
  return /\bprecursor tablet\b/i.test(item.base) || /\bprecursor tablet\b/i.test(item.nombre);
}

/** Indica si el item copiado es un Waystone o un Precursor Tablet de PoE2. */
export function esMapa(item: Item | null | undefined): boolean {
  if (!item || item.idioma !== 'en') return false;
  const clase = item.clase.trim().toLowerCase();
  if (clase === 'waystones' || clase === 'waystone') return true;
  if (esTablet(item)) return true;
  if (/^waystone\s*\(tier\s+\d+\)/i.test(item.base) || /^waystone\s*\(tier\s+\d+\)/i.test(item.nombre)) return true;
  return false;
}

function limpiarLineaMod(lineaOriginal: string): string | null {
  let linea = lineaOriginal.trim().replace(/\s+—\s+Unscalable Value$/i, '');
  linea = linea.replace(SUFIJOS_MOD, '');
  // Copia avanzada: "26(21-30)%" → "26%" y "-12(-15--10)%" → "-12%"
  linea = linea.replace(/(-?\d+(?:\.\d+)?)\(\s*-?\d+(?:\.\d+)?\s*-\s*-?\d+(?:\.\d+)?\s*\)/g, '$1');
  linea = linea.trim();
  if (!linea || linea.length > 220) return null;
  return linea;
}

function leerNumero(m: RegExpExecArray | null): number | undefined {
  if (!m) return undefined;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : undefined;
}

/** Extrae tier, propiedades numéricas y lista de mods de un Waystone o Precursor Tablet. */
export function leerMapa(item: Item): InfoMapa {
  const tipo: InfoMapa['tipo'] = esTablet(item) ? 'tablet' : 'waystone';
  const propiedades: PropiedadesMapa = {};
  let tier: number | undefined;
  const mods: string[] = [];

  const texto = (item.texto ?? '').replace(/\r\n/g, '\n').replace(/^\uFEFF/, '').trim();
  const secciones = texto
    ? texto.split(`\n${SEPARADOR}`).map((s) => s.split('\n').map((l) => l.trim()).filter(Boolean))
    : [];

  for (const sec of secciones.slice(1)) {
    for (const linea of sec) {
      let m: RegExpExecArray | null;
      if ((m = /^Waystone Tier:\s*(\d+)/i.exec(linea))) {
        tier = leerNumero(m);
        continue;
      }
      if ((m = /^Monster Pack Size:\s*([+-]?\d+(?:\.\d+)?)%/i.exec(linea))) {
        propiedades.packSize = leerNumero(m);
        continue;
      }
      if ((m = /^Item Rarity:\s*([+-]?\d+(?:\.\d+)?)%/i.exec(linea))) {
        propiedades.rareza = leerNumero(m);
        continue;
      }
      if ((m = /^Item Quantity:\s*([+-]?\d+(?:\.\d+)?)%/i.exec(linea))) {
        propiedades.cantidad = leerNumero(m);
        continue;
      }
      if ((m = /^Magic Monsters:\s*([+-]?\d+(?:\.\d+)?)%/i.exec(linea))) {
        propiedades.magicos = leerNumero(m);
        continue;
      }
      if ((m = /^Rare Monsters:\s*([+-]?\d+(?:\.\d+)?)%/i.exec(linea))) {
        propiedades.raros = leerNumero(m);
        continue;
      }
      if ((m = /^Revives Available:\s*(\d+)/i.exec(linea))) {
        propiedades.revives = leerNumero(m);
        continue;
      }
      if ((m = /^Waystone Drop Chance:\s*([+-]?\d+(?:\.\d+)?)%/i.exec(linea))) {
        propiedades.dropWaystone = leerNumero(m);
        continue;
      }
      if ((m = /^Uses Remaining:\s*(\d+)/i.exec(linea))) {
        propiedades.usos = leerNumero(m);
        continue;
      }
      if ((m = /^Delirious:\s*([+-]?\d+(?:\.\d+)?)%/i.exec(linea))) {
        propiedades.delirio = leerNumero(m);
        continue;
      }

      if (/^\{.*\}$/.test(linea)) continue;
      if (LINEA_NO_MOD_MAPA.test(linea) || linea.includes(': ')) continue;
      if (item.rareza === 'Unique' && /^["“]/.test(linea)) continue;

      const limpio = limpiarLineaMod(linea);
      if (limpio) mods.push(limpio);
    }
  }

  if (tier === undefined) {
    const mBase = /Waystone\s*\(Tier\s*(\d+)\)/i.exec(item.base) ?? /Waystone\s*\(Tier\s*(\d+)\)/i.exec(item.nombre);
    if (mBase) tier = Number(mBase[1]);
  }

  // Respaldo si el objeto se construyó en memoria sin texto completo pero con item.mods.
  if (mods.length === 0 && item.mods.length > 0) {
    for (const m of item.mods) {
      if (m.texto.trim()) mods.push(m.texto.trim());
    }
  }

  return {
    tipo,
    ...(tier !== undefined ? { tier } : {}),
    cantidadMods: mods.length,
    propiedades,
    mods,
  };
}

function compilarPatron(patron: PatronModMapa): RegExp | null {
  try {
    return new RegExp(patron.texto, 'i');
  } catch {
    return null;
  }
}

const PRIORIDAD_NIVEL: Record<NivelEvaluadoMod, number> = {
  normal: 0,
  bueno: 1,
  aviso: 2,
  peligro: 3,
};

/**
 * Evalúa cada mod del mapa según los patrones configurados y los ids marcados por el usuario (`elegidos`):
 * - Patrón marcado en `elegidos` (si no es `'bueno'`): cuenta como `'peligro'` (rojo → veredicto `'evitar'`).
 * - Patrón de nivel `'peligro'` desmarcado: se ignora (`'normal'`).
 * - Patrón de nivel `'aviso'` desmarcado: cuenta como `'aviso'` (ámbar → veredicto `'precaucion'` si no hay peligros).
 * - Patrón de nivel `'bueno'`: siempre destaca en verde (`'bueno'`).
 */
export function evaluarMapa(
  mapa: InfoMapa,
  patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO,
  elegidos: Iterable<string> = idsPeligroPorDefecto(patrones),
): EvaluacionMapa {
  const activos = new Set(elegidos);
  const compilados = patrones
    .map((patron) => ({ patron, re: compilarPatron(patron) }))
    .filter((entry): entry is { patron: PatronModMapa; re: RegExp } => entry.re !== null);

  let peligros = 0;
  let avisos = 0;
  let buenos = 0;

  const mods: ModEvaluado[] = mapa.mods.map((texto) => {
    let nivel: NivelEvaluadoMod = 'normal';
    const coincidentes: PatronModMapa[] = [];

    for (const { patron, re } of compilados) {
      if (!re.test(texto)) continue;

      let nivelEfectivo: NivelEvaluadoMod;
      if (patron.nivel === 'bueno') {
        nivelEfectivo = 'bueno';
      } else if (activos.has(patron.id)) {
        nivelEfectivo = 'peligro';
      } else if (patron.nivel === 'aviso') {
        nivelEfectivo = 'aviso';
      } else {
        continue;
      }

      coincidentes.push(patron);
      if (PRIORIDAD_NIVEL[nivelEfectivo] > PRIORIDAD_NIVEL[nivel]) {
        nivel = nivelEfectivo;
      }
    }

    if (nivel === 'peligro') peligros++;
    else if (nivel === 'aviso') avisos++;
    else if (nivel === 'bueno') buenos++;

    return { texto, nivel, patrones: coincidentes };
  });

  const veredicto: VeredictoMapa = peligros > 0 ? 'evitar' : avisos > 0 ? 'precaucion' : 'ok';
  return { mods, peligros, avisos, buenos, veredicto };
}

export function etiquetaVeredictoMapa(veredicto: VeredictoMapa): string {
  switch (veredicto) {
    case 'evitar':
      return 'Evitar';
    case 'precaucion':
      return 'Precaución';
    case 'ok':
      return 'OK';
  }
}

function fmtPorcentaje(n: number): string {
  return `${n >= 0 ? '+' : ''}${n}%`;
}

/** Formatea las cifras del mapa en pares cortos (etiqueta, valor) para mostrarlas en overlay y ventana principal. */
export function formatearPropiedadesMapa(mapa: InfoMapa): Array<{ etiqueta: string; valor: string }> {
  const out: Array<{ etiqueta: string; valor: string }> = [];
  const p = mapa.propiedades;
  if (mapa.tier !== undefined) out.push({ etiqueta: 'Tier', valor: `T${mapa.tier}` });
  if (p.packSize !== undefined) out.push({ etiqueta: 'Pack size', valor: fmtPorcentaje(p.packSize) });
  if (p.rareza !== undefined) out.push({ etiqueta: 'Rareza', valor: fmtPorcentaje(p.rareza) });
  if (p.cantidad !== undefined) out.push({ etiqueta: 'Cantidad', valor: fmtPorcentaje(p.cantidad) });
  if (p.magicos !== undefined) out.push({ etiqueta: 'Mágicos', valor: fmtPorcentaje(p.magicos) });
  if (p.raros !== undefined) out.push({ etiqueta: 'Raros', valor: fmtPorcentaje(p.raros) });
  if (p.dropWaystone !== undefined) out.push({ etiqueta: 'Waystones', valor: fmtPorcentaje(p.dropWaystone) });
  if (p.revives !== undefined) out.push({ etiqueta: 'Revives', valor: String(p.revives) });
  if (p.usos !== undefined) out.push({ etiqueta: 'Usos', valor: String(p.usos) });
  if (p.delirio !== undefined) out.push({ etiqueta: 'Delirio', valor: `${p.delirio}%` });
  return out;
}
