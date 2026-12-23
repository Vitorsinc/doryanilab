// Búsqueda en el trade oficial de PoE2 (trade2, no documentado). Una búsqueda por pulsación del usuario:
// la interfaz solo llama a buscar() cuando se pulsa el botón, y el núcleo en Rust aplica los límites de GGG.
import { tx } from './i18n';
import type { Item, Mod } from './item';
import { plantillaMod, valorMod } from './item';
import type { Peticion, RespuestaHttp } from './red';

export const API = 'https://www.pathofexile.com/api/trade2';
export const WEB = 'https://www.pathofexile.com/trade2/search/poe2';

export interface LigaTrade { id: string; text: string; realm?: string }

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
  /** Puntuación de 0 a 5 con la que se decide si sale marcado (pesos.ts). */
  puntuacion?: number;
  /**
   * Fila derivada (pseudo), no un mod literal del item: 'suma' = total calculado (resistencias, atributos...),
   * 'contador' = recuento de afijos, 'info' = solo informativa (el trade no la permite filtrar sin sesión).
   */
  derivado?: 'suma' | 'contador' | 'info';
  /** Fila de una propiedad del item (DPS, defensas, sockets...): va en `query.filters`, no en `stats`. */
  propiedad?: PropiedadTrade;
}

/**
 * Filtro de propiedad del trade2 (ids de `/api/trade2/data/filters`): `type_filters` (ilvl, quality),
 * `equipment_filters` (dps, pdps, edps, crit, aps, ar, ev, es, block, spirit, rune_sockets…) y
 * `req_filters` (lvl). Estructura: `filters.<grupo>.filters.<id> = {min?, max?}`.
 */
export interface PropiedadTrade {
  grupo: 'type_filters' | 'equipment_filters' | 'req_filters';
  id: string;
  /** Cantidad exacta (sockets, calidad, nivel): el modo Amplio no la rebaja. */
  exacto?: boolean;
}

/** Añade a `filters` del trade2 los filtros de propiedad activos con algún límite. */
export function filtrosDePropiedades(filtros: Filtro[]): Record<string, { filters: Record<string, { min?: number; max?: number }> }> {
  const salida: Record<string, { filters: Record<string, { min?: number; max?: number }> }> = {};
  for (const f of filtros) {
    if (!f.activo || !f.propiedad) continue;
    const { value } = valorFiltro(f);
    if (!value) continue;
    (salida[f.propiedad.grupo] ??= { filters: {} }).filters[f.propiedad.id] = value;
  }
  return salida;
}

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
  mods?: string[];
  /** Cuántos de los primeros `mods` son implícitos/encantamientos/runas (van antes de los explícitos). */
  nImplicitos?: number;
  /** Propiedades base resumidas del item (Armour, Evasion, ES, DPS, Quality, Sockets, Spirit, Block). */
  propiedades?: string[];
  /** Icono del item (URL del CDN de GGG), si el trade lo trae. */
  icono?: string;
  /** El item en el formato de texto de PoB2, para calcular cuánto mejora la build. */
  textoPob?: string;
  /** Nombres de los afijos de cada línea de `mods`, si el trade los da: dicen el tier exacto. */
  afijos?: Record<string, string[]>;
  /** Suma ponderada que da el trade en una búsqueda por pesos. */
  suma?: number;
  /** Enlace directo para abrir esta oferta concreta en pathofexile.com/trade2. */
  enlace?: string;
  /** Al ir a abrirla ya no estaba a la venta a ese precio. */
  vendida?: boolean;
}

export interface ResultadoTrade {
  total: number;
  ofertas: Oferta[];
  enlace: string;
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
};
const CLASES_LOCALES = /Armours|Helmets|Gloves|Boots|Shields|Bucklers|Foci|Bows|Crossbows|Wands|Staves|Sceptres|Maces|Spears|Flails|Swords|Axes|Daggers|Claws|Talismans|Traps/;

/**
 * Si tiene sentido elegir entre «esta base» y «cualquiera de su clase». Los únicos y lo que no tiene categoría en el
 * trade se buscan siempre por su base; los mágicos no dicen cuál es la suya.
 */
export function puedeElegirBase(item: Pick<Item, 'base' | 'clase' | 'rareza'>): boolean {
  return Boolean(item.base) && item.rareza !== 'Unique' && item.clase in CATEGORIAS;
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

export class Trade {
  private stats = new Map<string, EntradaStat[]>(); // clave: categoría|texto normalizado sin "(Local)"
  private cargado?: Promise<void>;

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

  indexarStats(cuerpo: unknown) {
    const grupos = (cuerpo as { result?: Array<{ id: string; entries: EntradaStat[] }> }).result ?? [];
    for (const g of grupos) {
      for (const e of g.entries ?? []) {
        if (e.option) continue; // estadísticas con opciones (p. ej. "Allocates #"): no se emparejan por texto
        const clave = `${g.id}|${norm(e.text.replace(/\s*\(Local\)$/i, ''))}`;
        const lista = this.stats.get(clave) ?? [];
        lista.push(e);
        this.stats.set(clave, lista);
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

  /** Busca la estadística del trade para un mod. Devuelve también si el valor hay que invertirlo. */
  emparejar(mod: Mod, clase: string): { stat: EntradaStat; alternativas: string[]; signo: 1 | -1 } | undefined {
    const categorias = [mod.tipo === 'crafted' || mod.tipo === 'fractured' ? 'explicit' : mod.tipo, 'explicit'];
    const plantilla = plantillaMod(mod.texto);
    const variantes: Array<[string, 1 | -1]> = [
      [plantilla, 1],
      [plantilla.replace(/^\+#/, '#'), 1],
      [plantilla.replace(/^#/, '+#'), 1],
    ];
    if (/ reduced /.test(plantilla)) variantes.push([plantilla.replace(/ reduced /, ' increased '), -1]);
    if (/ less /.test(plantilla)) variantes.push([plantilla.replace(/ less /, ' more '), -1]);
    for (const cat of categorias) {
      for (const [texto, signo] of variantes) {
        const lista = this.stats.get(`${cat}|${norm(texto)}`);
        if (!lista?.length) continue;
        const local = CLASES_LOCALES.test(clase);
        const stat = lista.find((s) => /\(Local\)$/i.test(s.text) === local) ?? lista[0];
        // El trade repite textos con ids distintos y no siempre marca cuál es la "(Local)" (p. ej. el crítico de las
        // armas), y hay piezas de armadura con la global (velocidad de ataque en guantes): se guardan todas.
        const alternativas = [...new Set(lista.map((s) => s.id))].filter((id) => id !== stat.id);
        return { stat, alternativas, signo };
      }
    }
    return undefined;
  }

  /**
   * Filtros por defecto: todos los mods explícitos emparejados. Con tolerancia 0 el mínimo es el valor exacto del
   * objeto (decimales incluidos); con tolerancia > 0 es valor × (1 − tolerancia), redondeado a la baja.
   */
  filtros(item: Item, tolerancia: number): Filtro[] {
    return item.mods.map((mod) => {
      const m = this.emparejar(mod, item.clase);
      const v = valorMod(mod);
      // Con un mod invertido ("reduced" buscado como "increased") no se pone mínimo.
      const min = m && m.signo === 1 && v !== undefined ? (tolerancia > 0 ? Math.floor(v * (1 - tolerancia)) : v) : undefined;
      return {
        mod,
        statId: m?.stat.id,
        ...(m?.alternativas.length ? { statAlternativas: m.alternativas } : {}),
        statTexto: m?.stat.text,
        min,
        minBase: min,
        activo: !!m && (mod.tipo === 'explicit' || mod.tipo === 'fractured' || mod.tipo === 'desecrated'),
      };
    });
  }

  /**
   * `web`: consulta para abrir en la web del trade. Lleva todos los mods con id, los marcados activados y el resto
   * desactivados (`disabled: true`) para poder activarlos allí. Sin `web` solo van los marcados (la búsqueda de la app).
   */
  consulta(item: Item, filtros: Filtro[], opciones: { estado: string; mismaBase: boolean; filtrarCategoria?: boolean; filtrarRareza?: boolean; divisa?: string; tiempo?: string; web?: boolean }) {
    // En un Waystone mágico el tier va dentro del nombre: «Chilling Waystone (Tier 5) of Fire».
    const base = item.base || /Waystone \(Tier \d+\)/.exec(item.nombre)?.[0] || '';
    const categoria = CATEGORIAS[item.clase] ?? (base ? undefined : CATEGORIAS_SIN_BASE[item.clase]);
    const { type_filters: tipoProp, ...otrosProp } = filtrosDePropiedades(filtros);
    const web = opciones.web === true;
    const deStats = filtros.filter((f) => (web || f.activo) && f.statId && !f.propiedad);
    // Con varios ids solo se agrupan (count) si están activos: un grupo count sin filtros activos no encontraría nada.
    const agrupado = (f: Filtro) => !!f.statAlternativas?.length && (f.activo || !web);
    const query: Record<string, unknown> = {
      status: { option: opciones.estado },
      stats: [{
        type: 'and',
        filters: deStats.filter((f) => !agrupado(f))
          .map((f) => ({ id: f.statId, ...valorFiltro(f), disabled: !f.activo && web })),
      },
      // Texto con varios ids: basta con que el item tenga uno de ellos.
      ...deStats.filter(agrupado).map((f) => ({
        type: 'count',
        value: { min: 1 },
        filters: [f.statId, ...f.statAlternativas!].map((id) => ({ id, ...valorFiltro(f), disabled: false })),
      }))],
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
    if (item.rareza === 'Unique') {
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
  async buscar(consulta: unknown, cuantas = 10, consultaWeb?: unknown, conSesion = false): Promise<ResultadoTrade> {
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
        mirrored?: boolean;
        doubleCorrupted?: boolean;
        sanctified?: boolean;
        properties?: PropiedadApi[];
        sockets?: unknown[];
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
    const ids = result.slice(0, cuantas);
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
      const previos = it ? [...textosMods(it.enchantMods), ...textosMods(it.implicitMods), ...textosMods(it.runeMods)] : [];
      const mods = it
        ? [
            ...previos,
            ...textosMods(it.fracturedMods),
            ...textosMods(it.explicitMods),
            ...textosMods(it.desecratedMods),
            ...textosMods(it.craftedMods),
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
      if (mods.length) oferta.mods = mods;
      if (previos.length) oferta.nImplicitos = previos.length;
      const propiedades = it ? propiedadesOferta(it) : [];
      if (propiedades.length) oferta.propiedades = propiedades;
      if (typeof it?.icon === 'string' && it.icon) oferta.icono = it.icon;
      const textoPob = it && textoParaPob(it);
      if (textoPob) oferta.textoPob = textoPob;
      const afijos = nombresAfijos([...(it?.fracturedMods ?? []), ...(it?.explicitMods ?? []), ...(it?.desecratedMods ?? []), ...(it?.craftedMods ?? [])]);
      if (afijos) oferta.afijos = afijos;
      const suma = /Sum:\s*(-?[\d.]+)/.exec(textosMods(it?.pseudoMods)[0] ?? '')?.[1];
      if (suma) oferta.suma = Number(suma);
      const enlaceDirecto = enlaceOferta(this.liga, oferta);
      if (enlaceDirecto) oferta.enlace = enlaceDirecto;
      ofertas.push(oferta);
    }
    return { total, ofertas, enlace };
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
export type ModApi = string | { description?: unknown; text?: unknown; mods?: unknown; magnitudes?: unknown } | null | undefined;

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
  typeLine?: string;
  baseType?: string;
  ilvl?: number;
  identified?: boolean;
  corrupted?: boolean;
  doubleCorrupted?: boolean;
  mirrored?: boolean;
  sanctified?: boolean;
  properties?: PropiedadApi[];
  sockets?: unknown[];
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

/** Extrae propiedades base resumidas de un item del trade (Armour, Evasion, ES, DPS, Crit, APS, Quality, Sockets, Spirit, Block). */
export function propiedadesOferta(it: Pick<ItemApiPob, 'properties' | 'sockets'>): string[] {
  const salida: string[] = [];
  let sumaDanioMedio = 0;
  let aps = 0;

  for (const p of Array.isArray(it.properties) ? it.properties : []) {
    if (typeof p?.name !== 'string') continue;
    const nombre = limpiarMarcado(p.name).replace(/:$/, '').trim();
    const vals = Array.isArray(p.values)
      ? p.values
          .map((v) => (Array.isArray(v) && typeof v[0] === 'string' ? v[0].trim() : ''))
          .filter(Boolean)
      : [];
    if (!vals.length) continue;

    if (PROPIEDADES_DANIO.has(nombre)) {
      for (const v of vals) {
        const m = /^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/.exec(v);
        if (m) sumaDanioMedio += (Number(m[1]) + Number(m[2])) / 2;
      }
      continue;
    }

    if (nombre === 'Attacks per Second') {
      const n = Number.parseFloat(vals[0]);
      if (Number.isFinite(n) && n > 0) aps = n;
    }

    const etiqueta = ETIQUETAS_PROPIEDAD[nombre];
    if (etiqueta) salida.push(`${etiqueta} ${vals[0]}`);
  }

  if (sumaDanioMedio > 0 && aps > 0) {
    salida.unshift(`DPS ${Math.round(sumaDanioMedio * aps)}`);
  }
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
    const cabecera = typeof p?.name === 'string' ? PROPIEDADES_POB[limpiarMarcado(p.name)] : undefined;
    const valor = Array.isArray(p?.values) && Array.isArray(p.values[0]) ? p.values[0][0] : undefined;
    if (cabecera && typeof valor === 'string') lineas.push(`${cabecera}: ${cabecera === 'Quality' ? valor.replace(/[+%]/g, '') : valor}`);
  }
  if (it.ilvl) lineas.push(`Item Level: ${it.ilvl}`);
  if (Array.isArray(it.sockets) && it.sockets.length) lineas.push(`Sockets: ${it.sockets.map(() => 'S').join(' ')}`);
  const mods = (lista: ModApi[] | undefined, marca = '') => textosMods(lista).flatMap((t) => t.split('\n')).map((t) => marca + t);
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
