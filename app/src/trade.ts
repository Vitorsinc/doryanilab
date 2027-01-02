// Búsqueda en el trade oficial de PoE2 (trade2, no documentado). Una búsqueda por pulsación del usuario:
// la interfaz solo llama a buscar() cuando se pulsa el botón, y el núcleo en Rust aplica los límites de GGG.
import { nombresCrafteables } from './bases';
import { COMA, tx } from './i18n';
import type { Item, Mod } from './item';
import { plantillaMod, valorMod } from './item';
import type { TipoMod } from './mods-tipo';
import type { Peticion, RespuestaHttp } from './red';
import type { Tirada } from './rolls-unico';

export const API = 'https://www.pathofexile.com/api/trade2';
export const WEB = 'https://www.pathofexile.com/trade2/search/poe2';

export interface LigaTrade { id: string; text: string; realm?: string }

export type TipoStatTrade =
  | 'pseudo'
  | 'explicit'
  | 'implicit'
  | 'fractured'
  | 'crafted'
  | 'enchant'
  | 'augment'
  | 'desecrated'
  | 'sanctum';

export interface EntradaCatalogoStat {
  id: string;
  ids: string[];
  texto: string;
  tipo: TipoStatTrade;
  local?: boolean;
}

interface EntradaStat { id: string; text: string; type: string; option?: unknown }

export interface Filtro {
  mod: Mod;
  statId?: string;
  /** Otras estadísticas del trade con el mismo texto (local/global): se busca cualquiera de ellas. */
  statAlternativas?: string[];
  /** Texto de la estadística del trade, para mostrarlo. */
  statTexto?: string;
  min?: number;
  /** Máximo opcional; vacío = sin límite. */
  max?: number;
  activo: boolean;
  /** Mínimo sugerido al crear el filtro (modo Rápido); el modo Amplio se calcula a partir de él. */
  minBase?: number;
  /** El usuario escribió el mínimo a mano: el selector Rápido/Amplio ya no lo cambia. */
  editado?: boolean;
  /** Mod invertido («reduced»/«less» buscado como «increased»/«more»): el trade guarda el valor con signo opuesto. */
  invertido?: boolean;
  /** Filas que forman una sola estadística de varias líneas: comparten este número y van una vez en la consulta. */
  bloque?: number;
  /** Puntuación de 0 a 5 con la que se decide si sale marcado (pesos.ts). */
  puntuacion?: number;
  /** En un único, dónde cae el mod dentro de su rango (rolls-unico.ts). */
  tirada?: Tirada;
  /**
   * Fila derivada (pseudo), no un mod literal del item: 'suma' = total calculado (resistencias, atributos...),
   * 'contador' = recuento de afijos, 'info' = solo informativa (el trade no la permite filtrar sin sesión).
   */
  derivado?: 'suma' | 'contador' | 'info';
  /** Fila de una propiedad del item (DPS, defensas, sockets...): va en `query.filters`, no en `stats`. */
  propiedad?: PropiedadTrade;
  /** Añadido manualmente desde el buscador de mods (puede quitarse con ×). */
  anadido?: true;
  /** Tipo de stat del trade cuando se añadió a mano (para mostrar su badge estilo PoE2 Trade). */
  tipoStat?: TipoStatTrade;
  /** Si es true, el mod va en un grupo `not` (excluir ofertas con este mod). */
  excluir?: boolean;
}

/**
 * Filtro de propiedad del trade2 (ids de `/api/trade2/data/filters`): `type_filters` (ilvl, quality),
 * `equipment_filters` (dps, pdps, edps, crit, aps, ar, ev, es, block, spirit, rune_sockets…) y
 * `req_filters` (lvl). Estructura: `filters.<grupo>.filters.<id> = {min?, max?}`.
 */
export interface PropiedadTrade {
  grupo: 'type_filters' | 'equipment_filters' | 'req_filters' | 'misc_filters' | 'map_filters' | 'skill';
  id: string;
  /** Cantidad exacta (sockets, calidad, nivel): el modo Amplio no la rebaja. */
  exacto?: boolean;
  /** Opción fija del trade (p. ej. `corrupted: 'true'`), en vez de `{ min?, max? }`. */
  opcion?: string;
  /** Varias opciones fijas en el mismo grupo (p. ej. Modificable: corrupted/mirrored/sanctified = false). */
  opciones?: Record<string, string>;
  /** Filtro de estado mostrado como botón bajo los mods (Modificable, No Único Vaal cultivado…). */
  estado?: true;
}

/** Añade a `filters` del trade2 los filtros de propiedad activos con algún límite u opción. */
export function filtrosDePropiedades(filtros: Filtro[]): Record<string, { filters: Record<string, { min?: number; max?: number } | { option: string }> }> {
  const salida: Record<string, { filters: Record<string, { min?: number; max?: number } | { option: string }> }> = {};
  for (const f of filtros) {
    if (!f.activo || !f.propiedad || f.statId) continue;
    if (f.propiedad.opciones) {
      const g = (salida[f.propiedad.grupo] ??= { filters: {} }).filters;
      for (const [k, v] of Object.entries(f.propiedad.opciones)) g[k] = { option: v };
      continue;
    }
    if (f.propiedad.opcion !== undefined) {
      (salida[f.propiedad.grupo] ??= { filters: {} }).filters[f.propiedad.id] = { option: f.propiedad.opcion };
      continue;
    }
    const { value } = valorFiltro(f);
    if (!value) continue;
    (salida[f.propiedad.grupo] ??= { filters: {} }).filters[f.propiedad.id] = value;
  }
  return salida;
}

export interface Engarzado {
  nombre: string;
  icono?: string;
}

/** `frameType` del trade: la rareza cuando no viene `rarity`. */
const RAREZA_DE_MARCO: Record<number, string> = { 0: 'Normal', 1: 'Magic', 2: 'Rare', 3: 'Unique', 4: 'Gem', 5: 'Currency' };

export interface Oferta {
  cantidad: number;
  divisa: string;
  tipoPrecio?: string;
  vendedor?: string;
  personaje?: string;
  estado?: 'online' | 'afk' | 'dnd' | 'offline';
  hace?: string;
  whisper?: string;
  ilvl?: number;
  corrupto?: boolean;
  sinIdentificar?: boolean;
  cantidadPila?: number;
  nombreItem?: string;
  baseItem?: string;
  /** Craft conoce su base: se puede hacer uno igual si además es mágico o raro. */
  baseCrafteable?: boolean;
  /** «Normal», «Magic», «Rare», «Unique»…, si el trade la da. */
  rareza?: string;
  mods?: string[];
  /** Tipo de cada línea de `mods`, para su color. */
  tiposMods?: TipoMod[];
  /** Cuántos de los primeros `mods` son implícitos/encantamientos/runas (van antes de los explícitos). */
  nImplicitos?: number;
  /** Propiedades base resumidas del item (Armour, Evasion, ES, DPS, Quality, Sockets, Spirit, Block). */
  propiedades?: string[];
  /** Sockets de runa sin nada dentro; undefined si no tiene sockets o el trade no lo deja claro. */
  socketsVacios?: number;
  /** Runas (o núcleos, talismanes…) que lleva puestas, con su icono si viene. */
  engarzados?: Engarzado[];
  /** DPS de un arma y su reparto por tipo de daño. */
  dps?: DpsOferta;
  /** Icono del item (URL del CDN de GGG), si el trade lo trae. */
  icono?: string;
  /** El item en el formato de texto de PoB2, para calcular cuánto mejora la build. */
  textoPob?: string;
  /** El item como lo copiaría el juego, sin la línea de su clase (`textoCopiado` en bases.ts la pone). */
  textoJuego?: string;
  /** Nombres de los afijos de cada línea de `mods`, si el trade los da: dicen el tier exacto. */
  afijos?: Record<string, string[]>;
  /** Suma ponderada que da el trade en una búsqueda por pesos. */
  suma?: number;
  /** Enlace directo para abrir esta oferta concreta en pathofexile.com/trade2. */
  enlace?: string;
  /** Al ir a abrirla ya no estaba a la venta a ese precio. */
  vendida?: boolean;
  /** Cuánto se parece a tu item (0–100). */
  similitud?: number;
  /** Puntos de más (o de menos) que tiene frente a tu item (comparar-ofertas.ts): con ellos se corrige su precio. */
  diferencia?: number;
}

export interface DpsOferta {
  total: number;
  fisico?: number;
  elemental?: number;
  caos?: number;
  /** Con la calidad que tiene, cuando `total` es el de máxima calidad. */
  actual?: number;
  /** `total` es a máxima calidad (lo da el trade). */
  maxima: boolean;
}

/** Lo que el overlay pasa a la ventana principal tras buscar: el resultado y con qué se buscó. */
export interface BusquedaDeOverlay {
  texto: string;
  resultado: ResultadoTrade;
  filtros?: Filtro[];
  /** Lo elegido solo para ese item. */
  elegido?: { divisa: string; mismaBase: boolean; filtrarCategoria: boolean; filtrarRareza: boolean };
}

export interface ResultadoTrade {
  total: number;
  ofertas: Oferta[];
  enlace: string;
  /** True si procede de una búsqueda aproximada («Buscar parecidas»). */
  aproximada?: boolean;
  /** Las ofertas no son las más baratas: están repartidas entre todos los precios. */
  repartidas?: boolean;
}

/** Entre los 100 anuncios que da una búsqueda, los 10 que se piden al comparar parecidos: más juntos entre los baratos. */
const REPARTO = [0, 2, 5, 9, 15, 25, 40, 55, 75, 99];
export function posicionesRepartidas(total: number): number[] {
  if (total <= REPARTO.length) return Array.from({ length: total }, (_, i) => i);
  const salida: number[] = [];
  // Con menos de 100 se encoge la escala, sin repetir posición.
  for (const p of REPARTO) salida.push(Math.max(Math.round((p * (total - 1)) / 99), (salida.at(-1) ?? -1) + 1));
  return salida;
}

/** Últimas búsquedas hechas, por consulta exacta. Caducan a los 5 minutos: los anuncios cambian. */
export class BusquedasRecientes {
  private lista = new Map<string, { t: number; r: ResultadoTrade }>();
  constructor(private readonly caduca = 5 * 60_000, private readonly maximo = 30) {}

  leer(clave: string, ahora = Date.now()): ResultadoTrade | undefined {
    const g = this.lista.get(clave);
    return g && ahora - g.t < this.caduca ? g.r : undefined;
  }

  /** `deCache`: ya estaba guardado; no se renueva su hora. */
  guardar(clave: string, r: ResultadoTrade, deCache = false, ahora = Date.now()): void {
    if (deCache) return;
    this.lista.delete(clave);
    this.lista.set(clave, { t: ahora, r });
    if (this.lista.size > this.maximo) this.lista.delete(this.lista.keys().next().value!);
  }
}

/** Un trade que no repite una búsqueda igual hecha hace poco. Los errores no se guardan. */
export function sinRepetirBusquedas(trade: Pick<Trade, 'buscar' | 'liga'>, recientes: BusquedasRecientes): Pick<Trade, 'buscar'> {
  return {
    async buscar(consulta, cuantas, consultaWeb, conSesion) {
      const clave = JSON.stringify([trade.liga, consulta, cuantas, Boolean(conSesion)]);
      const guardado = recientes.leer(clave);
      if (guardado) return guardado;
      const r = await trade.buscar(consulta, cuantas, consultaWeb, conSesion);
      recientes.guardar(clave, r);
      return r;
    },
  };
}

const CATEGORIAS: Record<string, string> = {
  Rings: 'accessory.ring', Amulets: 'accessory.amulet', Belts: 'accessory.belt',
  Helmets: 'armour.helmet', 'Body Armours': 'armour.chest', Gloves: 'armour.gloves', Boots: 'armour.boots',
  Shields: 'armour.shield', Bucklers: 'armour.buckler', Quivers: 'armour.quiver', Foci: 'armour.focus',
  Bows: 'weapon.bow', Crossbows: 'weapon.crossbow', Wands: 'weapon.wand', Staves: 'weapon.staff',
  Quarterstaves: 'weapon.warstaff', Sceptres: 'weapon.sceptre', 'One Hand Maces': 'weapon.onemace',
  'Two Hand Maces': 'weapon.twomace', Spears: 'weapon.spear', Flails: 'weapon.flail', Talismans: 'weapon.talisman', Traps: 'weapon.trap',
  'One Hand Swords': 'weapon.onesword', 'Two Hand Swords': 'weapon.twosword', 'One Hand Axes': 'weapon.oneaxe',
  'Two Hand Axes': 'weapon.twoaxe', Daggers: 'weapon.dagger', Claws: 'weapon.claw', Jewels: 'jewel',
};
/** Clases que se buscan por su base; la categoría solo se usa si no se sabe cuál es (los mágicos no la dicen). */
const CATEGORIAS_SIN_BASE: Record<string, string> = {
  'Life Flasks': 'flask.life', 'Mana Flasks': 'flask.mana', Charms: 'flask.charm', Relics: 'sanctum.relic',
  Waystones: 'map.waystone', Tablet: 'map.tablet', Tablets: 'map.tablet',
  'Expedition Logbooks': 'map.logbook', 'Trial Coins': 'map.barya', 'Inscribed Ultimatum': 'map.ultimatum',
};
const CLASES_LOCALES = /Armours|Helmets|Gloves|Boots|Shields|Bucklers|Foci|Bows|Crossbows|Wands|Staves|Sceptres|Maces|Spears|Flails|Swords|Axes|Daggers|Claws|Talismans|Traps/;
const CLASES_SIN_COMPRA_INMEDIATA = /^(?:Stackable Currency|Uncut (?:Skill|Spirit|Support) Gems|Map Fragments|Omen|Socketable|Augments)$/i;

/** Objetos del Currency Exchange que no se pueden poner en compra inmediata (pestañas de mercader) en PoE2. */
export function sinCompraInmediata(item: Pick<Item, 'rareza' | 'clase' | 'nombre'>): boolean {
  return item.rareza === 'Currency'
    || CLASES_SIN_COMPRA_INMEDIATA.test(item.clase)
    || /^Uncut (?:Skill|Spirit|Support) Gem\b/i.test(item.nombre);
}

/** En objetos sin compra inmediata, «securable» devuelve 0 ofertas: se busca con «available» (inmediata y en persona). */
export function estadoParaItem(item: Pick<Item, 'rareza' | 'clase' | 'nombre'>, estado: string): string {
  return estado === 'securable' && sinCompraInmediata(item) ? 'available' : estado;
}

/**
 * Si tiene sentido elegir entre «esta base» y «cualquiera de su clase». Los únicos y lo que no tiene categoría en el
 * trade se buscan siempre por su base; los mágicos no dicen cuál es la suya.
 */
export function puedeElegirBase(item: Pick<Item, 'base' | 'clase' | 'rareza'>): boolean {
  return Boolean(item.base) && item.rareza !== 'Unique' && item.clase in CATEGORIAS;
}

/** En un Waystone mágico el tier va dentro del nombre: «Chilling Waystone (Tier 5) of Fire». */
const baseConocida = (item: Pick<Item, 'base' | 'nombre'>): string => item.base || /Waystone \(Tier \d+\)/.exec(item.nombre)?.[0] || '';

const categoriaDe = (item: Pick<Item, 'base' | 'nombre' | 'clase'>): string | undefined =>
  CATEGORIAS[item.clase] ?? (baseConocida(item) ? undefined : CATEGORIAS_SIN_BASE[item.clase]);

/** Si quitar o poner la clase cambia la búsqueda: lo que se busca siempre por su base (Waystones, frascos…) no la lleva. */
export function puedeElegirClase(item: Pick<Item, 'base' | 'nombre' | 'clase' | 'rareza'>): boolean {
  return item.rareza !== 'Unique' && categoriaDe(item) !== undefined;
}

/** Número escrito por el usuario (admite coma decimal y negativos). Vacío o no numérico = undefined. */
export function parsearLimite(texto: string): number | undefined {
  const t = texto.trim().replace(',', '.');
  if (t === '' || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** true si el mínimo supera al máximo (rango imposible). */
export function rangoInvalido(f: Pick<Filtro, 'min' | 'max'>): boolean {
  return f.min !== undefined && f.max !== undefined && f.min > f.max;
}

/** Parte `value` de un filtro de stats: solo los límites definidos; si min > max se intercambian. */
export function valorFiltro(f: Pick<Filtro, 'min' | 'max'>): { value?: { min?: number; max?: number } } {
  let { min, max } = f;
  if (min !== undefined && max !== undefined && min > max) [min, max] = [max, min];
  if (min === undefined && max === undefined) return {};
  return { value: { ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}) } };
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Plural a singular, igual en el texto del trade y en el del juego. */
const singular = (p: string) => (p.endsWith('ies') ? `${p.slice(0, -3)}y`
  : /(ss|sh|ch|x|z)es$/.test(p) ? p.slice(0, -2)
    : p.endsWith('s') && !p.endsWith('ss') ? p.slice(0, -1) : p);

const sinParentesis = (s: string) => s.replace(/\s*\([^()]*\)\s*$/, '');

/** Clave que iguala lo que el trade escribe distinto: plural, números fijos, «an additional» y el paréntesis final. */
const claveLaxa = (s: string) => norm(sinParentesis(s))
  .replace(/\+?\d+(?:\.\d+)?/g, '#')
  .replace(/\+#/g, '#')
  .replace(/\ban? additional\b/g, '# additional')
  .replace(/[a-z]+/g, singular);

const HUECO = /#|\d+(?:\.\d+)?|\ban? additional\b/gi;

/** Valor variable de un acierto laxo; `n` es su posición entre los números del mod. */
interface Variable { n: number; valor: number }

/**
 * Casa los huecos numéricos del texto del trade con los del mod. «#», «1» y «an additional» admiten cualquier número;
 * otro número fijo tiene que ser el mismo. Undefined = esa estadística no vale.
 */
function alinear(textoTrade: string, textoMod: string): Variable[] | undefined {
  const delTrade = sinParentesis(textoTrade).match(HUECO) ?? [];
  const delMod = sinParentesis(textoMod).match(HUECO) ?? [];
  if (delTrade.length !== delMod.length) return undefined;
  const variables: Variable[] = [];
  let n = 0;
  for (const [i, t] of delTrade.entries()) {
    const numero = /^\d/.test(delMod[i]) ? Number(delMod[i]) : undefined;
    if (t === '#' || t === '1' || /additional/i.test(t)) {
      if (numero !== undefined) variables.push({ n, valor: numero });
    } else if (Number(t) !== numero) return undefined;
    if (numero !== undefined) n++;
  }
  return variables;
}

const CATEGORIAS_MOD = ['explicit', 'implicit', 'fractured', 'desecrated'] as const;
const CATEGORIAS_RESTO = ['rune', 'enchant', 'crafted'] as const;
const CATEGORIAS_PSEUDO = ['pseudo'] as const;

/** De las filas de un mismo bloque solo va una a la consulta: la marcada y, a igualdad, la del mínimo. */
function unaPorBloque(filtros: Filtro[]): Filtro[] {
  const peso = (f: Filtro) => (f.activo ? 2 : 0) + (f.min !== undefined ? 1 : 0);
  const elegidas = new Map<number, Filtro>();
  for (const f of filtros) {
    const otra = f.bloque === undefined ? undefined : elegidas.get(f.bloque);
    if (f.bloque !== undefined && (!otra || peso(f) > peso(otra))) elegidas.set(f.bloque, f);
  }
  return filtros.filter((f) => f.bloque === undefined || elegidas.get(f.bloque) === f);
}

function anotar(indice: Map<string, EntradaStat[]>, clave: string, e: EntradaStat) {
  const lista = indice.get(clave) ?? [];
  lista.push(e);
  indice.set(clave, lista);
}

export class Trade {
  private stats = new Map<string, EntradaStat[]>(); // clave: categoría|texto normalizado sin "(Local)"
  private laxas = new Map<string, EntradaStat[]>(); // clave: categoría|claveLaxa
  private cargado?: Promise<void>;
  private gemas?: Promise<string[]>;

  constructor(private http: Peticion, public liga: string) {}

  static async ligas(http: Peticion): Promise<LigaTrade[]> {
    const r = await http('GET', `${API}/data/leagues`);
    if (r.estado !== 200) throw new Error(tx`trade2 ligas: HTTP ${r.estado}`);
    const lista = ((r.cuerpo as { result?: LigaTrade[] }).result ?? []);
    return lista.filter((l) => !l.realm || l.realm === 'poe2');
  }

  cargarStats(): Promise<void> {
    this.cargado ??= (async () => {
      const r = await this.http('GET', `${API}/data/stats`);
      if (r.estado !== 200) {
        this.cargado = undefined;
        throw new Error(`trade2 stats: HTTP ${r.estado}`);
      }
      this.indexarStats(r.cuerpo);
    })();
    return this.cargado;
  }

  /** Nombres exactos (`type`) de las gemas del catálogo `/data/items` de trade2. */
  tiposGemas(): Promise<string[]> {
    this.gemas ??= (async () => {
      try {
        const r = await this.http('GET', `${API}/data/items`);
        if (r.estado !== 200) throw new Error(`trade2 items: HTTP ${r.estado}`);
        const grupos = (r.cuerpo as { result?: Array<{ id?: string; entries?: Array<{ type?: unknown }> }> }).result ?? [];
        const gem = grupos.find((g) => g.id === 'gem');
        return (gem?.entries ?? [])
          .map((e) => (typeof e?.type === 'string' ? e.type.trim() : ''))
          .filter(Boolean);
      } catch (e) {
        this.gemas = undefined;
        throw e;
      }
    })();
    return this.gemas;
  }

  indexarStats(cuerpo: unknown) {
    const grupos = (cuerpo as { result?: Array<{ id: string; entries: EntradaStat[] }> }).result ?? [];
    for (const g of grupos) {
      for (const e of g.entries ?? []) {
        if (e.option) continue; // estadísticas con opciones (p. ej. "Allocates #"): no se emparejan por texto
        anotar(this.stats, `${g.id}|${norm(e.text.replace(/\s*\(Local\)$/i, ''))}`, e);
        anotar(this.laxas, `${g.id}|${claveLaxa(e.text)}`, e);
      }
    }
  }

  /** Texto de una estadística por su id («explicit.stat_…»), sin la marca de local. */
  textoStat(id: string): string | undefined {
    for (const lista of this.stats.values()) {
      const e = lista.find((s) => s.id === id);
      if (e) return e.text.replace(/\s*\(Local\)$/i, '');
    }
    return undefined;
  }

  /** Textos de los mods explícitos del trade, sin la marca de local ni repetidos. Con `todas`, detrás van los que solo existen de otro tipo (runas, implícitos…). */
  textosMods(todas = false): string[] {
    const textos = new Set<string>();
    for (const cat of todas ? [...CATEGORIAS_MOD, ...CATEGORIAS_RESTO] : ['explicit']) {
      for (const [clave, lista] of this.stats) if (clave.startsWith(`${cat}|`)) textos.add(lista[0].text.replace(/\s*\(Local\)$/i, ''));
    }
    return [...textos];
  }

  /** Textos de los pseudos del trade (totales y recuentos), en su orden. Sin los que se escriben igual que un mod normal. */
  textosPseudo(): string[] {
    return [...this.stats].filter(([c]) => c.startsWith('pseudo|') && !this.stats.has(c.replace('pseudo|', 'explicit|'))).map(([, lista]) => lista[0].text);
  }

  /**
   * Catálogo completo de stats del trade agrupado por tipo en el orden canónico de la web oficial de PoE2 Trade:
   * pseudo → explicit → implicit → fractured → crafted → enchant → augment (rune) → desecrated → sanctum.
   */
  catalogoStats(): EntradaCatalogoStat[] {
    const orden: Array<[apiCat: string, tipo: TipoStatTrade]> = [
      ['pseudo', 'pseudo'],
      ['explicit', 'explicit'],
      ['implicit', 'implicit'],
      ['fractured', 'fractured'],
      ['crafted', 'crafted'],
      ['enchant', 'enchant'],
      ['rune', 'augment'],
      ['desecrated', 'desecrated'],
      ['sanctum', 'sanctum'],
    ];
    const salida: EntradaCatalogoStat[] = [];
    for (const [apiCat, tipo] of orden) {
      const prefijo = `${apiCat}|`;
      for (const [clave, lista] of this.stats) {
        if (!clave.startsWith(prefijo) || !lista.length) continue;
        if (apiCat === 'pseudo' && this.stats.has(clave.replace('pseudo|', 'explicit|'))) continue;
        const texto = lista[0].text.replace(/\s*\(Local\)$/i, '');
        const ids = [...new Set(lista.map((s) => s.id))];
        const local = lista.some((s) => /\(Local\)$/i.test(s.text));
        salida.push({ id: ids[0], ids, texto, tipo, ...(local ? { local: true } : {}) });
      }
    }
    return salida;
  }

  /** Ids del trade para un texto y tipo concreto (p. ej. implicit, enchant, augment→rune). Sin tipo, usa `idsDeMod`. */
  idsDeModConTipo(texto: string, tipo?: TipoStatTrade): string[] {
    if (!tipo || tipo === 'explicit') return this.idsDeMod(texto);
    const apiCat = tipo === 'augment' ? 'rune' : tipo;
    for (const t of [texto, texto.replace(' reduced ', ' increased ')]) {
      const lista = (this.stats.get(`${apiCat}|${norm(t)}`) ?? []).map((s) => s.id);
      if (lista.length) return lista;
    }
    return this.idsDeMod(texto);
  }

  /**
   * Todos los ids de un mod por su texto: explícito, implícito, fracturado y desecrated, local o no. Si no es de esos, los de
   * runa, encantamiento o banco, y al final los pseudos. Un «reduced» que el trade solo tiene como «increased» usa los ids de este.
   */
  idsDeMod(texto: string): string[] {
    const ids = (cats: readonly string[], t: string) => cats.flatMap((cat) => (this.stats.get(`${cat}|${norm(t)}`) ?? []).map((s) => s.id));
    for (const t of [texto, texto.replace(' reduced ', ' increased ')]) {
      for (const cats of [CATEGORIAS_MOD, CATEGORIAS_RESTO, CATEGORIAS_PSEUDO]) {
        const lista = ids(cats, t);
        if (lista.length) return lista;
      }
    }
    return [];
  }

  /**
   * Busca la estadística del trade para un mod. Devuelve también si el valor hay que invertirlo y, si el texto no era
   * exacto, los valores variables (`variables`).
   */
  emparejar(mod: Mod, clase: string, primero?: string): { stat: EntradaStat; alternativas: string[]; signo: 1 | -1; invertido?: boolean; variables?: Variable[] } | undefined {
    const categorias = [
      ...(primero ? [primero] : []),
      ...(clase === 'Relics' ? ['sanctum'] : []),
      mod.tipo === 'crafted' || mod.tipo === 'fractured' ? 'explicit' : mod.tipo,
      'explicit',
    ];
    const plantilla = plantillaMod(mod.texto);
    const variantes: Array<[string, 1 | -1, boolean, Variable[]?]> = [
      [plantilla, 1, false],
      [plantilla.replace(/^\+#/, '#'), 1, false],
      [plantilla.replace(/^#/, '+#'), 1, false],
      [plantilla.replace(/(^|\s)\+#/g, '$1#'), 1, false],
      [plantilla.replace(/(^|\s)#/g, '$1+#'), 1, false],
    ];
    if (/(^|\s)-#/.test(plantilla)) {
      variantes.push(
        [plantilla.replace(/(^|\s)-#/g, '$1+#'), -1, false],
        [plantilla.replace(/(^|\s)-#/g, '$1#'), -1, false],
      );
    }
    if (/\breduced\b/i.test(plantilla)) variantes.push([plantilla.replace(/\breduced\b/gi, 'increased'), -1, true]);
    if (/\bincreased\b/i.test(plantilla)) variantes.push([plantilla.replace(/\bincreased\b/gi, 'reduced'), -1, true]);
    if (/\bless\b/i.test(plantilla)) variantes.push([plantilla.replace(/\bless\b/gi, 'more'), -1, true]);
    if (/\bmore\b/i.test(plantilla)) variantes.push([plantilla.replace(/\bmore\b/gi, 'less'), -1, true]);
    if (/\bslower\b/i.test(plantilla)) variantes.push([plantilla.replace(/\bslower\b/gi, 'faster'), -1, true]);
    if (/\bfaster\b/i.test(plantilla)) variantes.push([plantilla.replace(/\bfaster\b/gi, 'slower'), -1, true]);
    if (/\bshorter\b/i.test(plantilla)) variantes.push([plantilla.replace(/\bshorter\b/gi, 'longer'), -1, true]);
    if (/\blonger\b/i.test(plantilla)) variantes.push([plantilla.replace(/\blonger\b/gi, 'shorter'), -1, true]);
    // Antónimos de mods negativos (sin signo «-» ni reduced/less): Lose ↔ Gain/Recover, fewer ↔ additional, Unlucky ↔ Lucky.
    if (/\bLose\b/i.test(plantilla)) {
      variantes.push(
        [plantilla.replace(/\bLose\b/gi, 'Gain'), -1, true],
        [plantilla.replace(/\bLose\b/gi, 'Recover'), -1, true],
      );
    }
    if (/\bone fewer\b/i.test(plantilla)) variantes.push([plantilla.replace(/\bone fewer\b/gi, '# additional'), -1, true, [{ n: 0, valor: 1 }]]);
    else if (/\bfewer\b/i.test(plantilla)) variantes.push([plantilla.replace(/\bfewer\b/gi, 'additional'), -1, true]);
    if (/\bUnlucky\b/i.test(plantilla)) variantes.push([plantilla.replace(/\bUnlucky\b/gi, 'Lucky'), -1, true]);
    // Algunos mods garantizados omiten «100% chance to » / «100% of » en el item, pero el trade2 los guarda con «#%».
    if (!/#/.test(plantilla)) {
      variantes.push(
        [`#% chance to ${plantilla}`, 1, false, [{ n: 0, valor: 100 }]],
        [`#% of ${plantilla}`, 1, false, [{ n: 0, valor: 100 }]],
      );
      if (/^Always /i.test(plantilla)) variantes.push([plantilla.replace(/^Always /i, '#% chance to '), 1, false, [{ n: 0, valor: 100 }]]);
      if (/^Trigger skills refund half of Energy spent$/i.test(plantilla)) {
        variantes.push(['#% chance for Trigger skills to refund half of Energy Spent', 1, false, [{ n: 0, valor: 100 }]]);
      }
      if (/^Gain an additional Charge when you gain a Charge$/i.test(plantilla)) {
        variantes.push(['#% chance when you gain a Charge to gain an additional Charge', 1, false, [{ n: 0, valor: 100 }]]);
      }
    }
    // Mods cuyo texto en el juego difiere del catálogo de trade2 (p. ej. Deflection en Atziri's Step, Spirit Efficiency, Daze/Incision).
    const defl = /^([+-]?)#% to amount of Damage Prevented by Deflection(.*)$/i.exec(plantilla);
    if (defl) variantes.push([`Prevent #% of Damage from Deflected Hits${defl[2]}`, defl[1] === '-' ? -1 : 1, false]);
    if (/^#% increased Spirit Reservation Efficiency$/i.test(plantilla)) {
      variantes.push(['#% increased Spirit Reservation Efficiency of Skills', 1, false]);
    }
    if (/#% chance to Daze on Hit$/i.test(plantilla)) {
      variantes.push([plantilla.replace(/#% chance to Daze on Hit$/i, 'Dazes on Hit'), 1, false]);
    }
    if (/#% chance for Attack Hits to apply Incision$/i.test(plantilla)) {
      variantes.push([plantilla.replace(/#% chance for Attack Hits to apply Incision$/i, 'Attack Hits apply Incision'), 1, false]);
    }
    if (/^#% of damage Blocked is Recouped as Mana$/i.test(plantilla)) {
      variantes.push(['Damage Blocked is Recouped as Mana', 1, false]);
    }
    const local = CLASES_LOCALES.test(clase);
    // El trade repite textos con ids distintos y no siempre marca cuál es la "(Local)" (p. ej. el crítico de las
    // armas), y hay piezas de armadura con la global (velocidad de ataque en guantes): se guardan todas.
    const elegir = (lista: EntradaStat[], otras: EntradaStat[] = []) => {
      const stat = lista.find((s) => /\(Local\)$/i.test(s.text) === local) ?? lista[0];
      const alternativas = [...new Set([...lista, ...otras].map((s) => s.id))].filter((id) => id !== stat.id);
      return { stat, alternativas };
    };
    const laxas = (cat: string, texto: string) => (this.laxas.get(`${cat}|${claveLaxa(texto)}`) ?? []).flatMap((stat) => {
      const variables = alinear(stat.text, mod.texto);
      return variables ? [{ stat, variables }] : [];
    });
    for (const cat of categorias) {
      for (const [texto, signo, invertido, vars] of variantes) {
        const lista = this.stats.get(`${cat}|${norm(texto)}`);
        if (!lista?.length) continue;
        // Homónimos: «an additional Strongbox» y «# additional Strongboxes» son dos estadísticas.
        const otras = /additional/i.test(mod.texto) ? laxas(cat, texto).map((l) => l.stat) : [];
        return { ...elegir(lista, otras), signo, ...(invertido ? { invertido } : {}), ...(vars ? { variables: vars } : {}) };
      }
    }
    for (const cat of categorias) {
      for (const [texto, signo, invertido, vars] of variantes) {
        const validas = vars
          ? (this.laxas.get(`${cat}|${claveLaxa(texto)}`) ?? []).map((stat) => ({ stat, variables: vars }))
          : laxas(cat, texto);
        if (!validas.length) continue;
        const elegida = elegir(validas.map((l) => l.stat));
        return { ...elegida, signo, ...(invertido ? { invertido } : {}), variables: validas.find((l) => l.stat === elegida.stat)!.variables };
      }
    }
    return undefined;
  }

  /** Empareja una habilidad otorgada por el item («Level 18 Malice») contra el grupo `skill` del trade2. */
  emparejarHabilidad(valor: string): { statId: string; alternativas: string[]; statTexto: string; nivel: number } | undefined {
    const nivel = /^Level\s+(\d+)\b/i.exec(valor)?.[1];
    if (!nivel) return undefined;
    const lista = this.stats.get(`skill|${norm(plantillaMod(`Grants Skill: ${valor}`))}`);
    if (!lista?.length) return undefined;
    const [primero, ...resto] = lista;
    return { statId: primero.id, alternativas: resto.map((s) => s.id), statTexto: primero.text, nivel: Number(nivel) };
  }

  /**
   * Estadísticas de varias líneas: el juego las copia como mods seguidos. Devuelve el bloque de cada mod que forma parte de
   * una; gana el más largo.
   */
  private bloques(mods: readonly Mod[], clase: string) {
    const de: Array<{ inicio: number; junto: Mod; m: NonNullable<ReturnType<Trade['emparejar']>> } | undefined> = mods.map(() => undefined);
    for (const n of [4, 3, 2]) {
      for (let inicio = 0; inicio + n <= mods.length; inicio++) {
        const trozo = mods.slice(inicio, inicio + n);
        if (trozo.some((x, k) => de[inicio + k] || x.tipo !== trozo[0].tipo)) continue;
        const junto: Mod = { texto: trozo.map((x) => x.texto).join(' '), tipo: trozo[0].tipo, valores: trozo.flatMap((x) => x.valores) };
        const m = this.emparejar(junto, clase);
        if (m) de.fill({ inicio, junto, m }, inicio, inicio + n);
      }
    }
    return de;
  }

  /**
   * Filtros por defecto: todos los mods explícitos emparejados. Con tolerancia 0 el mínimo es el valor exacto del
   * objeto (decimales incluidos); con tolerancia > 0 es valor × (1 − tolerancia), redondeado a la baja.
   */
  filtros(item: Item, tolerancia: number): Filtro[] {
    const bloques = this.bloques(item.mods, item.clase);
    // Fila de cada bloque que lleva el mínimo (la del único valor variable) y queda marcada; sin él, la primera.
    const principal = new Map<number, { fila: number; valor?: number }>();
    for (const b of bloques) {
      if (!b || principal.has(b.inicio)) continue;
      const variables = b.m.variables ?? b.junto.valores.map((valor, n) => ({ n, valor }));
      let fila = b.inicio;
      if (variables.length === 1) {
        for (let n = variables[0].n; n >= item.mods[fila].valores.length; fila++) n -= item.mods[fila].valores.length;
      }
      principal.set(b.inicio, { fila, valor: variables.length === 1 ? variables[0].valor : undefined });
    }
    return item.mods.map((mod, i) => {
      const b = bloques[i];
      const m = b ? b.m : this.emparejar(mod, item.clase);
      const suya = b && principal.get(b.inicio)!;
      const enFila = !suya || suya.fila === i;
      const v = suya ? (enFila ? suya.valor : undefined)
        : valorMod(m?.variables ? { ...mod, valores: m.variables.map((x) => x.valor) } : mod);
      // Con un mod invertido ("reduced"/"less" buscado como "increased"/"more") no se pone mínimo.
      const valor = m && v !== undefined ? m.signo * v : undefined;
      const min = m && !m.invertido && valor !== undefined
        ? (valor > 0 && tolerancia > 0
          ? (valor >= 1
            ? Math.max(1, Math.floor(valor * (1 - tolerancia)))
            : Math.floor(valor * (1 - tolerancia) * 100) / 100)
          : valor)
        : undefined;
      return {
        mod,
        statId: m?.stat.id,
        ...(m?.alternativas.length ? { statAlternativas: m.alternativas } : {}),
        statTexto: m?.stat.text,
        min,
        minBase: min,
        ...(m?.invertido ? { invertido: true } : {}),
        activo: !!m && enFila && (mod.tipo === 'explicit' || mod.tipo === 'fractured' || mod.tipo === 'desecrated'),
        ...(b ? { bloque: b.inicio } : {}),
      };
    });
  }

  /**
   * `web`: consulta para abrir en la web del trade. Lleva todos los mods con id, los marcados activados y el resto
   * desactivados (`disabled: true`) para poder activarlos allí. Sin `web` solo van los marcados (la búsqueda de la app).
   */
  consulta(item: Item, filtros: Filtro[], opciones: { estado: string; mismaBase: boolean; filtrarCategoria?: boolean; filtrarRareza?: boolean; divisa?: string; tiempo?: string; web?: boolean }) {
    const base = baseConocida(item);
    const categoria = categoriaDe(item);
    const { type_filters: tipoProp, ...otrosProp } = filtrosDePropiedades(filtros);
    const web = opciones.web === true;
    const deStats = unaPorBloque(filtros.filter((f) => (web || f.activo) && f.statId));
    const incluidos = deStats.filter((f) => !f.excluir);
    const excluidos = deStats.filter((f) => f.excluir && f.activo);
    // Con varios ids solo se agrupan (count) si están activos: un grupo count sin filtros activos no encontraría nada.
    const agrupado = (f: Filtro) => !!f.statAlternativas?.length && (f.activo || !web);
    const query: Record<string, unknown> = {
      status: { option: estadoParaItem(item, opciones.estado) },
      stats: [{
        type: 'and',
        filters: incluidos.filter((f) => !agrupado(f))
          .map((f) => ({ id: f.statId, ...valorFiltro(f), disabled: !f.activo && web })),
      },
      // Texto con varios ids: basta con que el item tenga uno de ellos.
      ...incluidos.filter(agrupado).map((f) => ({
        type: 'count',
        value: { min: 1 },
        filters: [f.statId, ...f.statAlternativas!].map((id) => ({ id, ...valorFiltro(f), disabled: false })),
      })),
      ...(excluidos.length ? [{
        type: 'not',
        filters: excluidos.flatMap((f) => [f.statId!, ...(f.statAlternativas ?? [])].map((id) => ({ id }))),
      }] : [])],
      filters: {
        type_filters: {
          filters: {
            ...(item.rareza === 'Normal' || item.rareza === 'Magic' || item.rareza === 'Rare'
              ? { rarity: { option: opciones.filtrarRareza ? item.rareza.toLowerCase() : 'nonunique' } }
              : {}),
            ...(categoria && !(opciones.mismaBase && base) && opciones.filtrarCategoria !== false ? { category: { option: categoria } } : {}),
            ...(tipoProp?.filters ?? {}),
          },
        },
        ...otrosProp,
      },
    };
    // Divisa del precio y antigüedad del anuncio (ids de /api/trade2/data/filters, grupo trade_filters; vacío = cualquiera).
    const comercio: Record<string, unknown> = {};
    if (opciones.divisa) comercio.price = { option: opciones.divisa };
    if (opciones.tiempo) comercio.indexed = { option: opciones.tiempo };
    if (Object.keys(comercio).length) {
      const fs = query.filters as Record<string, { filters?: Record<string, unknown> }>;
      fs.trade_filters = { filters: { ...(fs.trade_filters?.filters ?? {}), ...comercio } };
    }
    if (item.rareza === 'Unique' && item.sinIdentificar) {
      // Sin identificar no se sabe qué único es: el nombre es el de la base, y el trade lo rechaza como nombre.
      query.type = item.base || item.nombre.replace(/^Superior /, '');
      const fs = query.filters as Record<string, { filters?: Record<string, unknown> }>;
      fs.type_filters.filters = { ...fs.type_filters.filters, rarity: { option: 'unique' } };
      fs.misc_filters = { filters: { ...(fs.misc_filters?.filters ?? {}), identified: { option: 'false' } } };
    } else if (item.rareza === 'Unique') {
      query.name = item.nombre;
      if (item.base) query.type = item.base;
    } else if (base && (opciones.mismaBase || !categoria)) {
      query.type = base;
    }
    return { query, sort: { price: 'asc' } };
  }

  enlaceWeb(consulta: unknown): string {
    return `${WEB}/${encodeURIComponent(this.liga)}?q=${encodeURIComponent(JSON.stringify(consulta))}`;
  }

  /**
   * Página del trade para una oferta de la lista. Antes busca si sigue a la venta (una petición, al pulsar): lo barato se vende
   * en minutos y su página saldría vacía. Si ya no está, o ha cambiado de precio, da `similares`, la búsqueda de donde salió.
   */
  async paginaOferta(enlace: string, similares: string): Promise<{ url: string; vendida: boolean }> {
    try {
      const consulta: unknown = JSON.parse(new URL(enlace).searchParams.get('q') ?? 'null');
      if (!consulta) return { url: enlace, vendida: false };
      const r = await this.http('POST', `${API}/search/poe2/${encodeURIComponent(this.liga)}`, consulta);
      const { id, result } = (r.cuerpo ?? {}) as { id?: string; result?: string[] };
      if (r.estado !== 200 || !id || !Array.isArray(result)) return { url: enlace, vendida: false };
      return result.length ? { url: `${WEB}/${encodeURIComponent(this.liga)}/${id}`, vendida: false } : { url: similares, vendida: true };
    } catch {
      return { url: enlace, vendida: false }; // sin red o con el límite de GGG agotado
    }
  }

  /**
   * `consultaWeb`: si se pasa, el enlace del resultado abre esa consulta en la web en vez de la búsqueda hecha.
   * `conSesion`: usa el POESESSID guardado.
   */
  async buscar(consulta: unknown, cuantas: number | 'repartidas' = 10, consultaWeb?: unknown, conSesion = false): Promise<ResultadoTrade> {
    const r = await this.http('POST', `${API}/search/poe2/${encodeURIComponent(this.liga)}`, consulta, conSesion);
    if (r.estado !== 200) throw new Error(mensajeError(tx('búsqueda'), r.estado, r.cuerpo));
    const { id, result = [], total = 0 } = r.cuerpo as { id: string; result?: string[]; total?: number };
    const enlace = consultaWeb !== undefined ? this.enlaceWeb(consultaWeb) : `${WEB}/${encodeURIComponent(this.liga)}/${id}`;
    if (result.length === 0) return { total, ofertas: [], enlace };

    type Resultado = {
      listing?: {
        price?: { type?: string; amount: number; currency: string };
        account?: { name?: string; lastCharacterName?: string; online?: { status?: string } | null };
        indexed?: string;
        whisper?: string;
      };
      item?: {
        name?: string;
        rarity?: string;
        frameType?: number;
        mirrored?: boolean;
        doubleCorrupted?: boolean;
        sanctified?: boolean;
        properties?: PropiedadApi[];
        requirements?: PropiedadApi[];
        sockets?: unknown[];
        socketedItems?: unknown[];
        pseudoMods?: ModApi[];
        icon?: string;
        typeLine?: string;
        baseType?: string;
        ilvl?: number;
        corrupted?: boolean;
        identified?: boolean;
        stackSize?: number;
        enchantMods?: ModApi[];
        implicitMods?: ModApi[];
        runeMods?: ModApi[];
        fracturedMods?: ModApi[];
        explicitMods?: ModApi[];
        desecratedMods?: ModApi[];
        craftedMods?: ModApi[];
      };
    };
    // GGG da como mucho 10 anuncios por petición.
    const detalles: Resultado[] = [];
    const ids = cuantas === 'repartidas' ? posicionesRepartidas(result.length).map((i) => result[i]) : result.slice(0, cuantas);
    for (let i = 0; i < ids.length; i += 10) {
      let f: RespuestaHttp;
      try {
        f = await this.http('GET', `${API}/fetch/${ids.slice(i, i + 10).join(',')}?query=${id}`, undefined, conSesion);
      } catch (e) {
        if (detalles.length) break; // sin red o con el límite de GGG agotado: valen los primeros
        throw e;
      }
      if (f.estado !== 200) {
        if (detalles.length) break; // con los primeros ya se puede trabajar
        throw new Error(mensajeError('detalle', f.estado, f.cuerpo));
      }
      detalles.push(...((f.cuerpo as { result?: Resultado[] }).result ?? []));
    }
    const crafteables = await nombresCrafteables().catch(() => undefined);
    const ofertas: Oferta[] = [];
    for (const x of detalles) {
      const p = x?.listing?.price;
      if (!p) continue;
      const cuenta = x.listing?.account;
      const online = cuenta?.online;
      let estado: Oferta['estado'];
      if (online === null) estado = 'offline';
      else if (online) {
        const s = online.status?.toLowerCase();
        estado = s === 'afk' ? 'afk' : s === 'dnd' ? 'dnd' : 'online';
      }
      const it = x.item;
      const de = (lista: ModApi[] | undefined, tipo: TipoMod) => modsConTipo(lista, tipo);
      const previos = it ? [...de(it.enchantMods, 'enchant'), ...de(it.implicitMods, 'implicit'), ...de(it.runeMods, 'rune')] : [];
      const mods = it
        ? [
            ...previos,
            ...de(it.fracturedMods, 'fractured'),
            ...de(it.explicitMods, 'explicit'),
            ...de(it.desecratedMods, 'desecrated'),
            ...de(it.craftedMods, 'crafted'),
          ]
        : [];
      const oferta: Oferta = {
        cantidad: p.amount,
        divisa: p.currency,
        vendedor: cuenta?.name,
        hace: x.listing?.indexed,
      };
      if (p.type) oferta.tipoPrecio = p.type;
      if (cuenta?.lastCharacterName) oferta.personaje = cuenta.lastCharacterName;
      if (estado) oferta.estado = estado;
      if (x.listing?.whisper) oferta.whisper = x.listing.whisper;
      if (typeof it?.ilvl === 'number' && it.ilvl > 0) oferta.ilvl = it.ilvl;
      if (it?.corrupted) oferta.corrupto = true;
      if (it?.identified === false) oferta.sinIdentificar = true;
      if (typeof it?.stackSize === 'number' && it.stackSize > 1) oferta.cantidadPila = it.stackSize;
      const nombreItem = [it?.name, it?.typeLine].filter(Boolean).join(' ').trim();
      if (nombreItem) oferta.nombreItem = nombreItem;
      if (it?.baseType) oferta.baseItem = it.baseType;
      if (it?.baseType && crafteables?.has(it.baseType)) oferta.baseCrafteable = true;
      const rareza = it?.rarity ?? RAREZA_DE_MARCO[it?.frameType ?? -1];
      if (rareza) oferta.rareza = rareza;
      if (mods.length) {
        oferta.mods = mods.map((m) => m.texto);
        oferta.tiposMods = mods.map((m) => m.tipo);
      }
      if (previos.length) oferta.nImplicitos = previos.length;
      const dps = it && dpsOferta(it);
      if (dps) oferta.dps = dps;
      const propiedades = it ? propiedadesOferta(it) : [];
      if (propiedades.length) oferta.propiedades = propiedades;
      const vacios = it ? socketsVacios(it) : undefined;
      if (vacios !== undefined) oferta.socketsVacios = vacios;
      const engarzados = it ? engarzadosDe(it) : [];
      if (engarzados.length) oferta.engarzados = engarzados;
      if (typeof it?.icon === 'string' && it.icon) oferta.icono = it.icon;
      const textoPob = it && textoParaPob(it);
      if (textoPob) oferta.textoPob = textoPob;
      const textoJuego = it && textoDeJuego({ ...it, rarity: rareza });
      if (textoJuego) oferta.textoJuego = textoJuego;
      const afijos = nombresAfijos([...(it?.fracturedMods ?? []), ...(it?.explicitMods ?? []), ...(it?.desecratedMods ?? []), ...(it?.craftedMods ?? [])]);
      if (afijos) oferta.afijos = afijos;
      const suma = /Sum:\s*(-?[\d.]+)/.exec(textosMods(it?.pseudoMods).join('\n'))?.[1];
      if (suma) oferta.suma = Number(suma);
      const enlaceDirecto = enlaceOferta(this.liga, oferta);
      if (enlaceDirecto) oferta.enlace = enlaceDirecto;
      ofertas.push(oferta);
    }
    return { total, ofertas, enlace, ...(cuantas === 'repartidas' && result.length > ids.length ? { repartidas: true } : {}) };
  }
}

/** Enlace directo en pathofexile.com/trade2 que localiza esta oferta concreta (cuenta + base + iLvl + precio). */
export function enlaceOferta(
  liga: string,
  o: Pick<Oferta, 'vendedor' | 'baseItem' | 'ilvl' | 'cantidad' | 'divisa'>,
): string | undefined {
  if (!o.vendedor) return undefined;
  const query: Record<string, unknown> = {
    status: { option: 'any' },
    ...(o.baseItem ? { type: o.baseItem } : {}),
    filters: {
      ...(o.ilvl ? { type_filters: { filters: { ilvl: { min: o.ilvl, max: o.ilvl } } } } : {}),
      trade_filters: {
        filters: {
          account: { input: o.vendedor },
          price: { min: o.cantidad, max: o.cantidad, option: o.divisa },
        },
      },
    },
  };
  return `${WEB}/${encodeURIComponent(liga)}?q=${encodeURIComponent(JSON.stringify({ query }))}`;
}

/** Un mod en la respuesta del trade: texto, u objeto con `description` (formato actual de PoE2) o `text`. */
export type ModApi = string | { description?: unknown; text?: unknown; mods?: unknown; magnitudes?: unknown; flags?: unknown } | null | undefined;

/** Quita el marcado de PoE2: "[Resistances|Lightning Resistance]" -> "Lightning Resistance", "[Armour]" -> "Armour". */
export function limpiarMarcado(t: string): string {
  return t.replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2').replace(/\[([^\]]*)\]/g, '$1');
}

/** Convierte la lista de mods del trade (texto u objetos) en líneas de texto legibles. */
export function textosMods(lista?: ModApi[]): string[] {
  if (!Array.isArray(lista)) return [];
  const salida: string[] = [];
  for (const m of lista) {
    let t: string | undefined;
    if (typeof m === 'string') t = m;
    else if (m && typeof m === 'object') {
      const c = [m.description, m.text].find((v) => typeof v === 'string' && v.trim());
      if (typeof c === 'string') t = c;
    }
    t = t ? limpiarMarcado(t).trim() : t;
    if (t) salida.push(t);
  }
  return salida;
}

const MARCADOS = ['fractured', 'desecrated', 'crafted', 'mutated'] as const;

/**
 * Los mods de una lista con su tipo. En PoE2 los fracturados, profanados, crafteados y mutados llegan dentro de `explicitMods`,
 * cada uno con el suyo en `flags` (como los lee PoB2, en TradeQueryRequests.lua); los demás son del tipo de su lista.
 */
export function modsConTipo(lista: ModApi[] | undefined, tipo: TipoMod): { texto: string; tipo: TipoMod }[] {
  return (Array.isArray(lista) ? lista : []).flatMap((m) => {
    const flags = m && typeof m === 'object' && m.flags && typeof m.flags === 'object' ? m.flags as Record<string, unknown> : {};
    return textosMods([m]).map((texto) => ({ texto, tipo: MARCADOS.find((f) => flags[f] === true) ?? tipo }));
  });
}

/** Nombres de afijo («of the Cloud») de cada línea, o undefined si el trade no los da. */
export function nombresAfijos(lista: ModApi[]): Record<string, string[]> | undefined {
  const salida: Record<string, string[]> = {};
  for (const m of lista) {
    if (!m || typeof m !== 'object' || !Array.isArray(m.mods)) continue;
    const nombres = m.mods.map((x: { name?: unknown } | null) => x?.name).filter((n): n is string => typeof n === 'string' && n !== '');
    if (nombres.length) for (const t of textosMods([m]).flatMap((x) => x.split('\n'))) salida[t] = nombres;
  }
  return Object.keys(salida).length ? salida : undefined;
}

interface PropiedadApi { name?: unknown; values?: unknown }

/** Lo que hace falta de un item del trade para dárselo a PoB2. */
export interface ItemApiPob {
  name?: string;
  rarity?: string;
  frameType?: number;
  typeLine?: string;
  baseType?: string;
  ilvl?: number;
  identified?: boolean;
  corrupted?: boolean;
  doubleCorrupted?: boolean;
  mirrored?: boolean;
  sanctified?: boolean;
  properties?: PropiedadApi[];
  requirements?: PropiedadApi[];
  /** `item` («rune», «soulcore»…) solo está en los sockets ocupados. */
  sockets?: unknown[];
  gemSockets?: unknown[];
  socketedItems?: unknown[];
  /** Cifras calculadas por el trade, a máxima calidad. */
  extended?: { dps?: unknown; pdps?: unknown; edps?: unknown; ar?: unknown; ev?: unknown; es?: unknown };
  enchantMods?: ModApi[];
  implicitMods?: ModApi[];
  runeMods?: ModApi[];
  fracturedMods?: ModApi[];
  explicitMods?: ModApi[];
  desecratedMods?: ModApi[];
  craftedMods?: ModApi[];
}

/** Propiedad del trade → etiqueta compacta para mostrar en la lista de ofertas. */
const ETIQUETAS_PROPIEDAD: Record<string, string> = {
  Armour: 'Armour',
  'Evasion Rating': 'Evasion',
  'Energy Shield': 'ES',
  'Block chance': 'Block',
  'Chance to Block': 'Block',
  Spirit: 'Spirit',
  Quality: 'Q',
  'Charm Slots': 'Charms',
  'Critical Hit Chance': 'Crit',
  'Attacks per Second': 'APS',
};

const PROPIEDADES_DANIO = new Set([
  'Physical Damage',
  'Elemental Damage',
  'Fire Damage',
  'Cold Damage',
  'Lightning Damage',
  'Chaos Damage',
]);

const valoresPropiedad = (p: PropiedadApi): string[] =>
  Array.isArray(p.values)
    ? p.values.map((v) => (Array.isArray(v) && typeof v[0] === 'string' ? v[0].trim() : '')).filter(Boolean)
    : [];

const nombrePropiedad = (p: PropiedadApi): string => limpiarMarcado(p.name as string).replace(/:$/, '').trim();

const cifra = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);
const dosDecimales = (n: number): number => Math.round(n * 100) / 100;

/**
 * DPS de un arma. El trade da el de máxima calidad en `extended`; sin él, el calculado con el daño y la calidad
 * actuales (sin proyectarlo). El daño de caos no sube con la calidad y el trade no lo separa: sale de las propiedades.
 */
export function dpsOferta(it: Pick<ItemApiPob, 'properties' | 'extended'>): DpsOferta | undefined {
  const danio = { fisico: 0, elemental: 0, caos: 0 };
  let aps = 0;
  for (const p of Array.isArray(it.properties) ? it.properties : []) {
    if (typeof p?.name !== 'string') continue;
    const nombre = nombrePropiedad(p);
    if (nombre === 'Attacks per Second') {
      const n = Number.parseFloat(valoresPropiedad(p)[0]);
      if (Number.isFinite(n) && n > 0) aps = n;
      continue;
    }
    if (!PROPIEDADES_DANIO.has(nombre)) continue;
    const tipo = nombre === 'Physical Damage' ? 'fisico' : nombre === 'Chaos Damage' ? 'caos' : 'elemental';
    for (const v of valoresPropiedad(p)) {
      const m = /^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/.exec(v);
      if (m) danio[tipo] += (Number(m[1]) + Number(m[2])) / 2;
    }
  }
  const actual = dosDecimales((danio.fisico + danio.elemental + danio.caos) * aps);
  const caos = dosDecimales(danio.caos * aps);
  const total = cifra(it.extended?.dps);
  if (total) {
    const fisico = cifra(it.extended?.pdps);
    const elemental = cifra(it.extended?.edps);
    return {
      total,
      ...(fisico === undefined ? {} : { fisico }),
      ...(elemental === undefined ? {} : { elemental }),
      ...(caos ? { caos } : {}),
      ...(actual ? { actual } : {}),
      maxima: true,
    };
  }
  if (!actual) return undefined;
  return {
    total: actual,
    fisico: dosDecimales(danio.fisico * aps),
    elemental: dosDecimales(danio.elemental * aps),
    ...(caos ? { caos } : {}),
    maxima: false,
  };
}

/** El reparto del DPS en enteros, solo si hay al menos dos tipos de daño. */
export function desgloseDps(dps: DpsOferta | undefined): Array<{ tipo: 'fisico' | 'elemental' | 'caos'; valor: number }> {
  const partes = (['fisico', 'elemental', 'caos'] as const).flatMap((tipo) => {
    const valor = Math.round(dps?.[tipo] ?? 0);
    return valor > 0 ? [{ tipo, valor }] : [];
  });
  return partes.length > 1 ? partes : [];
}

/** Las cifras del DPS con decimales como la web del trade, una por línea. */
export function detalleDps(dps: DpsOferta): string {
  const n = (v: number) => String(dosDecimales(v)).replace('.', COMA);
  if (!dps.maxima) return tx`DPS (con la calidad que tiene): ${n(dps.total)}`;
  return [
    tx`DPS a máxima calidad: ${n(dps.total)}`,
    dps.fisico ? tx`DPS físico a máxima calidad: ${n(dps.fisico)}` : '',
    dps.elemental ? tx`DPS elemental: ${n(dps.elemental)}` : '',
    dps.caos ? tx`DPS de caos: ${n(dps.caos)}` : '',
    dps.actual !== undefined && Math.abs(dps.actual - dps.total) >= 0.05 ? tx`DPS actual: ${n(dps.actual)}` : '',
  ].filter(Boolean).join('\n');
}

/** «DPS 452» con su reparto, en una línea: «DPS 452 (345 fís. · 107 elem.)». */
export function dpsCompacto(dps: DpsOferta): string {
  const partes = desgloseDps(dps).map(({ tipo, valor }) =>
    tipo === 'fisico' ? tx`${valor} fís.` : tipo === 'elemental' ? tx`${valor} elem.` : tx`${valor} caos`);
  return `DPS ${Math.round(dps.total)}${partes.length ? ` (${partes.join(' · ')})` : ''}`;
}

/**
 * Cuántos sockets de runa están vacíos. Según la documentación de GGG (ItemSocket e Item), el socket ocupado lleva
 * `item` y lo que tiene dentro va en `socketedItems`. Si no viene ninguno de los dos pero hay mods de runa, no se sabe.
 */
export function socketsVacios(it: Pick<ItemApiPob, 'sockets' | 'socketedItems' | 'runeMods' | 'frameType' | 'rarity'>): number | undefined {
  if (it.frameType === 4 || it.rarity === 'Gem') return undefined;
  const sockets = Array.isArray(it.sockets) ? it.sockets : [];
  if (!sockets.length) return undefined;
  if (sockets.every((s) => (s as { type?: unknown } | null)?.type === 'gem')) return undefined;
  const ocupados = Math.max(
    sockets.filter((s) => Boolean((s as { item?: unknown } | null)?.item)).length,
    Array.isArray(it.socketedItems) ? it.socketedItems.length : 0,
  );
  if (!ocupados && textosMods(it.runeMods).length) return undefined;
  return Math.max(0, sockets.length - ocupados);
}

/** Lo que hay en los sockets, en su orden (`Item.socket`). */
export function engarzadosDe(it: Pick<ItemApiPob, 'socketedItems'>): Engarzado[] {
  const lista = (Array.isArray(it.socketedItems) ? it.socketedItems : []) as Array<Record<string, unknown> | null>;
  return [...lista]
    .sort((a, b) => (Number(a?.socket) || 0) - (Number(b?.socket) || 0))
    .flatMap((r) => {
      const nombre = [r?.typeLine, r?.baseType, r?.name].find((n): n is string => typeof n === 'string' && n !== '');
      if (!nombre) return [];
      const icono = [r?.socketedIcon, r?.icon].find((u): u is string => typeof u === 'string' && u !== '');
      return [{ nombre: limpiarMarcado(nombre), ...(icono ? { icono } : {}) }];
    });
}

/** Lo de los sockets en una línea: «Iron Rune, 1 vacío»; '' si no se sabe nada. */
export function textoSockets(o: Pick<Oferta, 'engarzados' | 'socketsVacios'>): string {
  return [...(o.engarzados ?? []).map((r) => r.nombre), textoVacios(o.socketsVacios)].filter(Boolean).join(', ');
}

/** «1 vacío», «2 vacíos»; '' si no hay o no se sabe. */
export function textoVacios(n: number | undefined): string {
  return n ? (n === 1 ? tx('1 vacío') : tx`${n} vacíos`) : '';
}

/** Extrae propiedades base resumidas de un item del trade (Armour, Evasion, ES, DPS, Crit, APS, Quality, Sockets, Spirit, Block). */
export function propiedadesOferta(it: Pick<ItemApiPob, 'properties' | 'sockets' | 'gemSockets' | 'extended' | 'frameType' | 'rarity'>): string[] {
  const esGema = it.frameType === 4 || it.rarity === 'Gem';
  const salida: string[] = [];
  if (esGema) {
    for (const p of Array.isArray(it.properties) ? it.properties : []) {
      if (typeof p?.name !== 'string') continue;
      const vals = valoresPropiedad(p);
      const nombre = nombrePropiedad(p);
      if (nombre === 'Level' && vals[0]) {
        const m = /^(\d+)/.exec(vals[0]);
        if (m) salida.push(`Lvl ${m[1]}`);
      } else if (nombre === 'Quality' && vals[0]) {
        salida.push(`Q ${vals[0]}`);
      }
    }
    const nSockets = Array.isArray(it.sockets) && it.sockets.length > 0
      ? it.sockets.length
      : Array.isArray(it.gemSockets) ? it.gemSockets.length : 0;
    if (nSockets > 0) salida.push(`${nSockets}S`);
    return salida;
  }
  for (const p of Array.isArray(it.properties) ? it.properties : []) {
    if (typeof p?.name !== 'string') continue;
    const vals = valoresPropiedad(p);
    const etiqueta = ETIQUETAS_PROPIEDAD[nombrePropiedad(p)];
    // Las defensas, como el DPS: a máxima calidad, que es con lo que filtra el trade.
    const defensa = etiqueta === 'Armour' ? it.extended?.ar : etiqueta === 'Evasion' ? it.extended?.ev : etiqueta === 'ES' ? it.extended?.es : undefined;
    if (etiqueta && vals.length) salida.push(`${etiqueta} ${cifra(defensa) || vals[0]}`);
  }

  const dps = dpsOferta(it);
  if (dps) salida.unshift(`DPS ${Math.round(dps.total)}`);
  if (Array.isArray(it.sockets) && it.sockets.length > 0) {
    salida.push(`${it.sockets.length}S`);
  }
  return salida;
}

/** Propiedad del trade → cabecera del texto de PoB2. */
const PROPIEDADES_POB: Record<string, string> = {
  Armour: 'Armour', 'Evasion Rating': 'Evasion', 'Energy Shield': 'Energy Shield', Spirit: 'Spirit', Quality: 'Quality',
  'Charm Slots': 'Charm Slots', Radius: 'Radius', 'Limited to': 'Limited to',
};

/** Item del trade en el formato de texto de PoB2 (como TradeQueryRequests.lua), o undefined si está sin identificar. */
export function textoParaPob(it: ItemApiPob): string | undefined {
  const base = it.typeLine || it.baseType;
  if (!base || it.identified === false) return undefined;
  const lineas = [`Rarity: ${(it.rarity ?? 'Rare').toUpperCase()}`, ...(it.name ? [it.name] : []), base];
  for (const p of Array.isArray(it.properties) ? it.properties : []) {
    const cabecera = typeof p?.name === 'string' ? PROPIEDADES_POB[nombrePropiedad(p)] : undefined;
    const valor = Array.isArray(p?.values) && Array.isArray(p.values[0]) ? p.values[0][0] : undefined;
    if (cabecera && typeof valor === 'string') lineas.push(`${cabecera}: ${cabecera === 'Quality' ? valor.replace(/[+%]/g, '') : valor}`);
  }
  if (it.ilvl) lineas.push(`Item Level: ${it.ilvl}`);
  if (Array.isArray(it.sockets) && it.sockets.length) lineas.push(`Sockets: ${it.sockets.map(() => 'S').join(' ')}`);
  const mods = (lista: ModApi[] | undefined, marca = '') => modsConTipo(lista, 'explicit')
    .flatMap(({ texto, tipo }) => texto.split('\n').map((t) => (tipo === 'explicit' ? marca : `{${tipo}}`) + t));
  const implicitos = [...mods(it.enchantMods, '{enchant}'), ...mods(it.runeMods, '{enchant}{rune}'), ...mods(it.implicitMods)];
  lineas.push(
    `Implicits: ${implicitos.length}`, ...implicitos,
    ...mods(it.fracturedMods, '{fractured}'), ...mods(it.explicitMods), ...mods(it.desecratedMods, '{desecrated}'), ...mods(it.craftedMods, '{crafted}'),
  );
  if (it.mirrored) lineas.push('Mirrored');
  if (it.corrupted) lineas.push(it.doubleCorrupted ? 'Twice Corrupted' : 'Corrupted');
  if (it.sanctified) lineas.push('Sanctified');
  return lineas.join('\n');
}

/** Item del trade como lo copia el juego con Ctrl+C, desde la rareza. undefined si está sin identificar. */
export function textoDeJuego(it: ItemApiPob): string | undefined {
  const base = it.typeLine || it.baseType;
  if (!base || it.identified === false) return undefined;
  const pares = (lista: unknown, juntar: (nombre: string, valor: string) => string) => (Array.isArray(lista) ? lista as PropiedadApi[] : [])
    .filter((p) => typeof p?.name === 'string' && valoresPropiedad(p).length)
    .map((p) => juntar(nombrePropiedad(p), valoresPropiedad(p).join(', ')));
  const requisitos = pares(it.requirements, (n, v) => (n === 'Level' ? `${n} ${v}` : `${v} ${n}`));
  const mods = (lista: ModApi[] | undefined, deLista: TipoMod = 'explicit') => modsConTipo(lista, deLista)
    .flatMap(({ texto, tipo }) => texto.split('\n').map((t) => (tipo === 'explicit' ? t : `${t} (${tipo})`)));
  const secciones = [
    [`Rarity: ${it.rarity ?? 'Rare'}`, ...(it.name ? [it.name] : []), base],
    pares(it.properties, (n, v) => `${n}: ${v}`),
    requisitos.length ? [`Requires: ${requisitos.join(', ')}`] : [],
    Array.isArray(it.sockets) && it.sockets.length ? [`Sockets: ${it.sockets.map(() => 'S').join(' ')}`] : [],
    it.ilvl ? [`Item Level: ${it.ilvl}`] : [],
    mods(it.enchantMods, 'enchant'),
    mods(it.runeMods, 'rune'),
    mods(it.implicitMods, 'implicit'),
    [...mods(it.fracturedMods, 'fractured'), ...mods(it.explicitMods), ...mods(it.desecratedMods, 'desecrated'), ...mods(it.craftedMods, 'crafted')],
    it.mirrored ? ['Mirrored'] : [],
    it.corrupted ? [it.doubleCorrupted ? 'Twice Corrupted' : 'Corrupted'] : [],
    it.sanctified ? ['Sanctified'] : [],
  ];
  return secciones.filter((s) => s.length).map((s) => s.join('\n')).join('\n--------\n');
}

export function mensajeError(paso: string, estado: number, cuerpo: unknown): string {
  const msg = (cuerpo as { error?: { message?: string } })?.error?.message;
  if (estado === 429) return tx`Trade: demasiadas peticiones, espera un poco (${msg ?? tx('límite de GGG')})`;
  return `Trade (${paso}): HTTP ${estado}${msg ? ` · ${msg}` : ''}`;
}

/** Formato compacto del tiempo transcurrido desde una fecha ISO del trade (p. ej. "3m", "2h", "4d"). */
export function haceCuanto(iso?: string, ahora = Date.now()): string {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  const s = Math.max(0, Math.floor((ahora - t) / 1000));
  if (s < 60) return tx('ahora');
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d`;
  const mes = Math.floor(d / 30);
  if (mes < 12) return tx`${mes}mes`;
  return tx`${Math.floor(d / 365)}a`;
}
