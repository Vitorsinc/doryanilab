// Chequeo de mods de mapa en PoE2: Waystones («Item Class: Waystones») y Tablets («Precursor Tablet»).
// Extrae propiedades y mods del texto copiado y evalúa peligros, avisos y mods buenos según la lista del jugador.
import { tx } from './i18n';
import type { Item } from './item';

export type NivelModMapa = 'peligro' | 'aviso' | 'opcional' | 'bueno';
export type NivelEvaluadoMod = 'peligro' | 'aviso' | 'bueno' | 'normal';
export type VeredictoMapa = 'evitar' | 'precaucion' | 'ok' | 'sin-identificar';

export interface PatronModMapa {
  id: string;
  /** Expresión regular serializada como string (se evalúa sin distinguir mayúsculas). */
  texto: string;
  /** Etiqueta corta mostrada en Ajustes y junto al mod evaluado. */
  etiqueta: string;
  /** Categoría para agrupar o describir el patrón. */
  categoria: string;
  nivel: NivelModMapa;
  /** Trozos cortos y exclusivos del mod, para el buscador del stash. */
  busqueda?: string[];
}

export interface PropiedadesMapa {
  packSize?: number;
  rareza?: number;
  cantidad?: number;
  magicos?: number;
  raros?: number;
  rarezaMonstruos?: number;
  efectividad?: number;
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
  /** Solo presente si el item está sin identificar. */
  sinIdentificar?: boolean;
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

/**
 * Mods que pueden salir en los Waystones y Tablets de Path of Exile 2, con el texto exacto del cliente en inglés.
 * Contrastados con los datos del juego (RePoE, poe2/mods.json) y con la lista de stats del trade de PoE2: no hay mods
 * de PoE1 (reflejo, sin regeneración…). `mapas.test.ts` comprueba que cada patrón corresponde a un mod real.
 */
export const PATRONES_MAPA_DEFECTO: readonly PatronModMapa[] = [
  // Peligros por defecto (marcados inicialmente en «Mods de mapa a evitar»)
  {
    id: 'res-maximas',
    texto: 'maximum Player Resistances|Damage Penetrates .*Elemental Resistances',
    etiqueta: tx('Res. máximas / penetración'),
    categoria: tx('Resistencias'),
    nivel: 'peligro',
    busqueda: ['mum pl', 'trates'],
  },
  {
    id: 'dano-extra',
    texto: 'Monsters deal .*Damage as Extra',
    etiqueta: tx('Monstruos con daño extra'),
    categoria: tx('Daño'),
    nivel: 'peligro',
    busqueda: ['age as'],
  },
  {
    id: 'critico-monstruos',
    texto: 'Monsters have .*(?:increased Critical Hit Chance|Critical Damage Bonus)',
    etiqueta: tx('Crítico de monstruos'),
    categoria: tx('Daño'),
    nivel: 'peligro',
    busqueda: ['hit ch'],
  },
  {
    id: 'menos-recuperacion',
    texto: 'Players have .*less Recovery Rate',
    etiqueta: tx('Menos recuperación'),
    categoria: tx('Recuperación'),
    nivel: 'peligro',
    busqueda: ['ess re'],
  },
  {
    id: 'maldicion-elemental',
    texto: 'Players are (?:periodically )?Cursed with Elemental Weakness',
    etiqueta: tx('Maldición: Elemental Weakness'),
    categoria: tx('Maldiciones'),
    nivel: 'peligro',
    busqueda: ['tal wea'],
  },
  {
    id: 'maldicion-enfeeble',
    texto: 'Players are (?:periodically )?Cursed with Enfeeble',
    etiqueta: tx('Maldición: Enfeeble'),
    categoria: tx('Maldiciones'),
    nivel: 'peligro',
    busqueda: ['enfeeble'],
  },
  {
    id: 'maldicion-temporal',
    texto: 'Players are (?:periodically )?Cursed with Temporal Chains',
    etiqueta: tx('Maldición: Temporal Chains'),
    categoria: tx('Maldiciones'),
    nivel: 'peligro',
    busqueda: ['al cha'],
  },

  // Avisos: ámbar aunque no estén marcados; si el jugador los marca, pasan a peligro/Evitar
  {
    id: 'dano-monstruos',
    texto: 'increased Monster Damage',
    etiqueta: tx('Más daño de monstruos'),
    categoria: tx('Daño'),
    nivel: 'aviso',
    busqueda: ['d monster d'],
  },
  {
    id: 'velocidad-monstruos',
    texto: 'Monsters have .*increased Attack, Cast and Movement Speed',
    etiqueta: tx('Monstruos más rápidos'),
    categoria: tx('Daño'),
    nivel: 'aviso',
    busqueda: ['d attac'],
  },
  {
    id: 'menos-enfriamiento',
    texto: 'Players have .*less Cooldown Recovery Rate',
    etiqueta: tx('Enfriamientos más lentos'),
    categoria: tx('Recuperación'),
    nivel: 'aviso',
    busqueda: ['cooldown'],
  },
  {
    id: 'menos-frascos',
    texto: 'Players gain .*reduced Flask Charges',
    etiqueta: tx('Menos cargas de frasco'),
    categoria: tx('Recuperación'),
    nivel: 'aviso',
    busqueda: ['flask'],
  },
  {
    id: 'suelo-elemental',
    texto: 'Area has patches of (?:Ignited|Chilled|Shocked) Ground',
    etiqueta: tx('Suelo elemental'),
    categoria: tx('Terreno'),
    nivel: 'aviso',
    busqueda: ['chilled g', 'ignited g', 'shocked g'],
  },
  {
    id: 'suelo-mana',
    texto: 'Area has patches of Mana Siphoning Ground',
    etiqueta: tx('Suelo que drena maná'),
    categoria: tx('Terreno'),
    nivel: 'aviso',
    busqueda: ['siphoning g'],
  },
  {
    id: 'menos-critico',
    texto: 'Monsters take .*reduced Extra Damage from Critical Hits',
    etiqueta: tx('Resistencia a críticos'),
    categoria: tx('Ofensivo'),
    nivel: 'aviso',
    busqueda: ['d extra d'],
  },
  {
    id: 'armoured-evasive',
    texto: 'Monsters are (?:Armoured|Evasive)',
    etiqueta: tx('Monstruos con armadura / evasión'),
    categoria: tx('Ofensivo'),
    nivel: 'aviso',
    busqueda: ['are arm', 'are ev'],
  },
  {
    id: 'marcado-muerte',
    texto: 'Players are Marked for Death',
    etiqueta: tx('Marcado para morir'),
    categoria: tx('Profanado (Abyss)'),
    nivel: 'aviso',
    busqueda: ['marked'],
  },
  {
    id: 'sin-dano',
    texto: 'Players and their Minions deal no damage for',
    etiqueta: tx('Sin daño 3 de cada 10 s'),
    categoria: tx('Profanado (Abyss)'),
    nivel: 'aviso',
    busqueda: ['no dam'],
  },
  {
    id: 'lentitud-habilidades',
    texto: "less Movement and Skill Speed for each time they've used a Skill",
    etiqueta: tx('Más lento al usar habilidades'),
    categoria: tx('Profanado (Abyss)'),
    nivel: 'aviso',
    busqueda: ['skill sp'],
  },
  {
    id: 'enredaderas',
    texto: 'Monsters inflict .*Grasping Vines? on Hit',
    etiqueta: tx('Enredaderas al golpearte'),
    categoria: tx('Profanado (Abyss)'),
    nivel: 'aviso',
    busqueda: ['ing vin'],
  },
  {
    id: 'come-almas',
    texto: 'Eat the Souls of slain Monsters',
    etiqueta: tx('Raros que comen almas'),
    categoria: tx('Profanado (Abyss)'),
    nivel: 'aviso',
    busqueda: ['eat the'],
  },

  // Opcionales: solo cuentan si el jugador los marca (salen en casi todos los mapas y rara vez son graves)
  {
    id: 'vida-monstruos',
    texto: 'more Monster Life',
    etiqueta: tx('Más vida de monstruos'),
    categoria: tx('Ofensivo'),
    nivel: 'opcional',
    busqueda: ['ster life'],
  },
  {
    id: 'escudo-monstruos',
    texto: 'Monsters gain .*maximum Life as Extra maximum Energy Shield',
    etiqueta: tx('Escudo de energía extra'),
    categoria: tx('Ofensivo'),
    nivel: 'opcional',
    busqueda: ['extra max'],
  },
  {
    id: 'res-monstruos',
    texto: 'Monster Elemental Resistances',
    etiqueta: tx('Resistencias de monstruos'),
    categoria: tx('Ofensivo'),
    nivel: 'opcional',
    busqueda: ['ster ele'],
  },
  {
    id: 'menos-maldiciones',
    texto: 'less effect of Curses on Monsters',
    etiqueta: tx('Tus maldiciones, menos efecto'),
    categoria: tx('Ofensivo'),
    nivel: 'opcional',
    busqueda: ['curses'],
  },
  {
    id: 'umbral',
    texto: 'Monsters have .*increased (?:Ailment|Stun) Threshold',
    etiqueta: tx('Umbral de estados / aturdir'),
    categoria: tx('Ofensivo'),
    nivel: 'opcional',
    busqueda: ['thresh'],
  },
  {
    id: 'estados-monstruos',
    texto: 'increased Elemental Ailment Application',
    etiqueta: tx('Te aplican más estados'),
    categoria: tx('Daño'),
    nivel: 'opcional',
    busqueda: ['ailment a'],
  },
  {
    id: 'veneno-sangrado',
    texto: 'Monsters have .*chance to (?:Poison|inflict Bleeding) on Hit',
    etiqueta: tx('Veneno / sangrado'),
    categoria: tx('Daño'),
    nivel: 'opcional',
    busqueda: ['poison', 'bleed'],
  },
  {
    id: 'rompe-armadura',
    texto: 'Monsters Break Armour',
    etiqueta: tx('Rompen tu armadura'),
    categoria: tx('Daño'),
    nivel: 'opcional',
    busqueda: ['break a'],
  },
  {
    id: 'aturdimiento',
    texto: 'Monsters have .*increased Stun Buildup',
    etiqueta: tx('Te aturden más'),
    categoria: tx('Daño'),
    nivel: 'opcional',
    busqueda: ['buildup'],
  },
  {
    id: 'precision',
    texto: 'Monsters have .*increased Accuracy Rating',
    etiqueta: tx('Más precisión'),
    categoria: tx('Daño'),
    nivel: 'opcional',
    busqueda: ['accur'],
  },

  // Buenos (siempre destacados en verde)
  {
    id: 'packs-extra',
    texto: 'Area contains .*additional packs|(?:more|increased) Pack size',
    etiqueta: tx('Más monstruos'),
    categoria: tx('Recompensa'),
    nivel: 'bueno',
  },
  {
    id: 'recompensa-extra',
    texto: '(?:more|increased) (?:Rarity|Quantity) of|(?:more|increased) (?:Waystones|Gold) found|increased Experience|more Magic and Rare Monsters|(?:Map|Area) contains .*additional (?:Abyss|Azmeri|Essence|Rare Chest|Shrine|Strongbox|Summoning)|Map has .*(?:increased (?:Magic Monsters|Monster Rarity|number of Rare Monsters)|chance to contain)',
    etiqueta: tx('Más recompensas / mecánicas'),
    categoria: tx('Recompensa'),
    nivel: 'bueno',
  },
];

/**
 * Todos los mods negativos que pueden salir hoy en un Waystone (RePoE, poe2/mods.json: prefijos y sufijos con peso > 0 y
 * los profanados de Abyss), como los escribe el juego y con «#» en vez del valor.
 */
export const MODS_WAYSTONE: readonly string[] = [
  '-#% maximum Player Resistances',
  'Monster Damage Penetrates #% Elemental Resistances',
  'Monsters deal #% of Damage as Extra Chaos',
  'Monsters deal #% of Damage as Extra Cold',
  'Monsters deal #% of Damage as Extra Fire',
  'Monsters deal #% of Damage as Extra Lightning',
  'Monsters have #% increased Critical Hit Chance',
  'Monsters have +#% Critical Damage Bonus',
  'Players have #% less Recovery Rate of Life and Energy Shield',
  'Players are periodically Cursed with Elemental Weakness',
  'Players are periodically Cursed with Enfeeble',
  'Players are periodically Cursed with Temporal Chains',
  '#% increased Monster Damage',
  'Monsters have #% increased Attack, Cast and Movement Speed',
  'Players have #% less Cooldown Recovery Rate',
  'Players gain #% reduced Flask Charges',
  'Area has patches of Chilled Ground',
  'Area has patches of Ignited Ground',
  'Area has patches of Shocked Ground',
  'Area has patches of Mana Siphoning Ground',
  'Monsters take #% reduced Extra Damage from Critical Hits',
  'Monsters are Armoured',
  'Monsters are Evasive',
  'Players are Marked for Death for 10 seconds',
  'Players and their Minions deal no damage for 3 out of every 10 seconds',
  "Players have #% less Movement and Skill Speed for each time they've used a Skill Recently",
  'Monsters inflict 1 Grasping Vine on Hit',
  'Natural Rare Monsters in Area Eat the Souls of slain Monsters in their Presence',
  '#% more Monster Life',
  'Monsters gain #% of maximum Life as Extra maximum Energy Shield',
  '+#% Monster Elemental Resistances',
  '#% less effect of Curses on Monsters',
  'Monsters have #% increased Ailment Threshold',
  'Monsters have #% increased Stun Threshold',
  'Monster have #% increased Elemental Ailment Application',
  'Monsters have #% chance to Poison on Hit',
  'Monsters have #% chance to inflict Bleeding on Hit',
  'Monsters Break Armour equal to #% of Physical Damage dealt',
  'Monsters have #% increased Stun Buildup',
  'Monsters have #% increased Accuracy Rating',
];

const SEPARADOR = '--------';

const LINEA_NO_MOD_MAPA = /^(Corrupted|Twice Corrupted|Unidentified|Mirrored|Split|Unmodifiable|Sanctified|Fractured Item$|Note:|Requires|Item Level:|Stack Size:|Sockets:|Quality|Level:|Waystone Tier:|Revives Available:|Monster Pack Size:|Item Rarity:|Item Quantity:|Magic Monsters:|Rare Monsters:|Waystone Drop Chance:|Uses Remaining:|Delirious:|Place into|Place this item\b|Right click|Shift click|Can be|Can only be|Travel to|Used automatically\b|Take this item\b|Consumed via\b|Waystones can only|Tablets are consumed)/i;

const SUFIJOS_MOD = /\s*\((?:implicit|rune|enchant|desecrated|fractured|crafted)\)$/i;

/** Devuelve los patrones configurables como «Mods de mapa a evitar» (todos menos los buenos). */
export function patronesEvitables(patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO): PatronModMapa[] {
  return patrones.filter((p) => p.nivel !== 'bueno');
}

/** Mods del juego que entran en un patrón. */
export function modsDePatron(p: PatronModMapa): string[] {
  const re = new RegExp(p.texto, 'i');
  return MODS_WAYSTONE.filter((m) => re.test(m));
}

const paraBuscar = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Los evitables que contienen todas las palabras, en el nombre de la app o en el texto del juego. `lineas`: los mods del
 * juego que coinciden, para saber por qué sale cada uno.
 */
export function buscarModsMapa(consulta: string): { patron: PatronModMapa; lineas: string[] }[] {
  const palabras = paraBuscar(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) return patronesEvitables().map((patron) => ({ patron, lineas: [] }));
  const casa = (s: string) => palabras.every((p) => paraBuscar(s).includes(p));
  return patronesEvitables().flatMap((patron) => {
    const mods = modsDePatron(patron);
    const lineas = mods.filter(casa);
    return lineas.length || casa(`${patron.etiqueta} ${patron.categoria}`) ? [{ patron, lineas }] : [];
  });
}

/** Ids seleccionados por defecto en `ajustes.mapasPeligro`: todos los de nivel `'peligro'`. */
export function idsPeligroPorDefecto(patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO): string[] {
  return patrones.filter((p) => p.nivel === 'peligro').map((p) => p.id);
}

const MIGRACION_IDS_MAPA: Readonly<Record<string, readonly string[]>> = {
  maldicion: ['maldicion-elemental', 'maldicion-enfeeble', 'maldicion-temporal'],
  'suelo-danino': ['suelo-elemental', 'suelo-mana'],
};

/**
 * Normaliza el ajuste guardado en `localStorage.ajustes.mapasPeligro`.
 * Si nunca se guardó (`undefined` / `null` / no array), devuelve los peligros por defecto;
 * si el usuario desmarcó todos (`[]`), respeta el array vacío.
 * Migra automáticamente ids antiguos que se separaron en patrones individuales.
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
    if (typeof v !== 'string') continue;
    const expandidos = MIGRACION_IDS_MAPA[v] ?? [v];
    for (const id of expandidos) {
      if (!validos.has(id) || vistos.has(id)) continue;
      vistos.add(id);
      salida.push(id);
    }
  }
  return salida;
}

/** Patrones evitables (peligro/aviso/opcional) que coinciden con una línea de mod del juego. */
export function patronesDeMod(
  texto: string,
  patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO,
): PatronModMapa[] {
  return patronesEvitables(patrones).filter((p) => {
    const re = compilarPatron(p);
    return re !== null && re.test(texto);
  });
}

/** Categorías únicas de los patrones evitables, en el orden en que aparecen. */
export function categoriasPatronesMapa(
  patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO,
): string[] {
  return [...new Set(patronesEvitables(patrones).map((p) => p.categoria))];
}

export const CLAVE_PRESETS_MAPA = 'onmypath.mapas.presets';
const MAX_PRESETS_MAPA = 12;

export interface PresetMapa {
  id: string;
  nombre: string;
  ids: string[];
}

type AlmacenMapa = Pick<Storage, 'getItem' | 'setItem'>;

function almacenMapaPorDefecto(): AlmacenMapa | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}

export function leerPresetsMapa(
  almacen: AlmacenMapa | undefined = almacenMapaPorDefecto(),
  patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO,
): PresetMapa[] {
  try {
    const crudo = JSON.parse(almacen?.getItem(CLAVE_PRESETS_MAPA) ?? '[]');
    if (!Array.isArray(crudo)) return [];
    const vistos = new Set<string>();
    const out: PresetMapa[] = [];
    for (const item of crudo) {
      if (!item || typeof item !== 'object') continue;
      const o = item as Record<string, unknown>;
      const id = typeof o.id === 'string' ? o.id.trim() : '';
      const nombre = typeof o.nombre === 'string' ? o.nombre.trim().slice(0, 40) : '';
      if (!id || !nombre || vistos.has(id) || !Array.isArray(o.ids)) continue;
      vistos.add(id);
      out.push({ id, nombre, ids: normalizarMapasPeligro(o.ids, patrones) });
      if (out.length >= MAX_PRESETS_MAPA) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function guardarPresetsMapa(
  presets: readonly PresetMapa[],
  almacen: AlmacenMapa | undefined = almacenMapaPorDefecto(),
): void {
  try {
    almacen?.setItem(CLAVE_PRESETS_MAPA, JSON.stringify(presets.slice(0, MAX_PRESETS_MAPA)));
  } catch {
    // Sin espacio
  }
}

export function crearPresetMapa(
  presets: readonly PresetMapa[],
  nombre: string,
  ids: readonly string[],
  patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO,
): PresetMapa[] {
  const limpio = nombre.trim().slice(0, 40);
  if (!limpio) return [...presets];
  const normalizados = normalizarMapasPeligro([...ids], patrones);
  const existente = presets.find((p) => p.nombre.toLowerCase() === limpio.toLowerCase());
  if (existente) {
    return presets.map((p) => (p.id === existente.id ? { ...p, nombre: limpio, ids: normalizados } : p));
  }
  const id = `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return [...presets, { id, nombre: limpio, ids: normalizados }].slice(-MAX_PRESETS_MAPA);
}

export function eliminarPresetMapa(presets: readonly PresetMapa[], id: string): PresetMapa[] {
  return presets.filter((p) => p.id !== id);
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
      if ((m = /^Monster Rarity:\s*([+-]?\d+(?:\.\d+)?)%/i.exec(linea))) {
        propiedades.rarezaMonstruos = leerNumero(m);
        continue;
      }
      if ((m = /^Monster Effectiveness:\s*([+-]?\d+(?:\.\d+)?)%/i.exec(linea))) {
        propiedades.efectividad = leerNumero(m);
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
      if ((m = /^Uses Remaining:\s*(\d+)/i.exec(linea) ?? /^(\d+) uses? remaining/i.exec(linea))) {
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
    ...(item.sinIdentificar ? { sinIdentificar: true } : {}),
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
 * - Patrón de nivel `'peligro'` u `'opcional'` desmarcado: se ignora (`'normal'`).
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

  // Sin identificar no hay mods que revisar: no se puede dar por bueno.
  const veredicto: VeredictoMapa =
    peligros > 0 ? 'evitar' : avisos > 0 ? 'precaucion' : mapa.sinIdentificar ? 'sin-identificar' : 'ok';
  return { mods, peligros, avisos, buenos, veredicto };
}

export function etiquetaVeredictoMapa(veredicto: VeredictoMapa): string {
  switch (veredicto) {
    case 'evitar':
      return tx('Evitar');
    case 'precaucion':
      return tx('Precaución');
    case 'ok':
      return 'OK';
    case 'sin-identificar':
      return tx('Sin identificar');
  }
}

/** Símbolo del veredicto para badges; la palabra va en title/aria-label. */
export function simboloVeredictoMapa(veredicto: VeredictoMapa): string {
  return { evitar: '✕', precaucion: '!', ok: '✓', 'sin-identificar': '?' }[veredicto];
}

/**
 * Texto(s) para pegar en el buscador del stash (`"a|b|c"`): ilumina los waystones con alguno de los mods marcados.
 * Cada texto, comillas incluidas, no pasa de `limite`; los trozos se reparten llenando huecos, de largo a corto.
 */
export function textosBuscadorStash(
  elegidos: Iterable<string>,
  limite: number,
  patrones: readonly PatronModMapa[] = PATRONES_MAPA_DEFECTO,
): string[] {
  const activos = new Set(elegidos);
  const todasMaldiciones =
    activos.has('maldicion-elemental') && activos.has('maldicion-enfeeble') && activos.has('maldicion-temporal');
  const trozos = patronesEvitables(patrones)
    .filter((p) => activos.has(p.id) && !(todasMaldiciones && p.id.startsWith('maldicion-')))
    .flatMap((p) => p.busqueda ?? []);
  if (todasMaldiciones) trozos.push('cursed');
  trozos.sort((a, b) => b.length - a.length);
  const grupos: string[] = [];
  for (const trozo of new Set(trozos)) {
    // +1 por la barra y +2 por las comillas.
    const i = grupos.findIndex((g) => g.length + trozo.length + 3 <= limite);
    if (i < 0) grupos.push(trozo);
    else grupos[i] += `|${trozo}`;
  }
  return grupos.map((g) => `"${g}"`);
}

/** El límite real del buscador de PoE2 no está confirmado (50 o 250): de fábrica, el seguro. */
export function leerLimiteBuscador(v: unknown): 50 | 250 {
  return Number(v) === 250 ? 250 : 50;
}

/** «3 peligros · 1 aviso · 1 bueno»; '' si no hay nada que contar. */
export function resumenEvaluacionMapa(ev: Pick<EvaluacionMapa, 'peligros' | 'avisos' | 'buenos'>): string {
  return [
    ev.peligros ? `${ev.peligros} ${ev.peligros === 1 ? tx('peligro') : tx('peligros')}` : '',
    ev.avisos ? `${ev.avisos} ${ev.avisos === 1 ? tx('aviso') : tx('avisos')}` : '',
    ev.buenos ? `${ev.buenos} ${ev.buenos === 1 ? tx('bueno') : tx('buenos')}` : '',
  ].filter(Boolean).join(' · ');
}

function fmtPorcentaje(n: number): string {
  return `${n >= 0 ? '+' : ''}${n}%`;
}

/** Formatea las cifras del mapa en pares cortos (etiqueta, valor) para mostrarlas en overlay y ventana principal. */
export function formatearPropiedadesMapa(mapa: InfoMapa): Array<{ etiqueta: string; valor: string }> {
  const out: Array<{ etiqueta: string; valor: string }> = [];
  const p = mapa.propiedades;
  if (mapa.tier !== undefined) out.push({ etiqueta: tx('Tier'), valor: `T${mapa.tier}` });
  if (p.packSize !== undefined) out.push({ etiqueta: 'Pack size', valor: fmtPorcentaje(p.packSize) });
  if (p.rareza !== undefined) out.push({ etiqueta: tx('Rareza'), valor: fmtPorcentaje(p.rareza) });
  if (p.cantidad !== undefined) out.push({ etiqueta: tx('Cantidad'), valor: fmtPorcentaje(p.cantidad) });
  if (p.magicos !== undefined) out.push({ etiqueta: tx('Mágicos'), valor: fmtPorcentaje(p.magicos) });
  if (p.raros !== undefined) out.push({ etiqueta: tx('Raros'), valor: fmtPorcentaje(p.raros) });
  if (p.rarezaMonstruos !== undefined) out.push({ etiqueta: tx('Rareza monstruos'), valor: fmtPorcentaje(p.rarezaMonstruos) });
  if (p.efectividad !== undefined) out.push({ etiqueta: tx('Efectividad'), valor: fmtPorcentaje(p.efectividad) });
  if (p.dropWaystone !== undefined) out.push({ etiqueta: 'Waystones', valor: fmtPorcentaje(p.dropWaystone) });
  if (p.revives !== undefined) out.push({ etiqueta: 'Revives', valor: String(p.revives) });
  if (p.usos !== undefined) out.push({ etiqueta: tx('Usos'), valor: String(p.usos) });
  if (p.delirio !== undefined) out.push({ etiqueta: tx('Delirio'), valor: `${p.delirio}%` });
  return out;
}
