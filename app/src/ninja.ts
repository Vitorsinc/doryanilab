// Precios de poe.ninja (PoE2): currency y demás objetos del Currency Exchange, y únicos.
// API: https://poe.ninja/docs/api. Los datos se actualizan más o menos cada hora; el núcleo los guarda en caché.
import { LOCAL, tx } from './i18n';
import type { Item } from './item';
import type { Peticion } from './red';
import { extraerSerie, type Serie, serieEntre, type Valores, valoresDeLinea } from './grafico';
import {
  cargarPreciosEconomia,
  cargarUnicosEconomia,
  categoriaNinjaDeEconomia,
  detalleDeItem,
  type DetalleEconomia,
  type ItemEconomia,
} from './poe2economy';
import { limpiarMarcado } from './trade';

const API = 'https://poe.ninja/poe2/api/economy';

export const TIPOS_EXCHANGE = [
  'Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores', 'Idols',
  'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium', 'Forgemarks',
] as const;

export const TIPOS_UNICOS = [
  'UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels',
  'UniqueSanctumRelics', 'UniqueTablets', 'PrecursorTablets',
] as const;

export interface Liga { id: string; name: string }

/** Divisas de referencia de poe.ninja y su cambio: tasas[x] = cuántas x vale 1 de la primaria. */
export class Divisas {
  primaria = 'divine';
  secundaria = 'exalted';
  nombres = new Map<string, string>([['divine', 'Divine Orb'], ['exalted', 'Exalted Orb'], ['chaos', 'Chaos Orb']]);
  tasas = new Map<string, number>([['divine', 1]]);
  /** Lo que ha valido cada divisa de referencia estos días, en la primaria. */
  valores = new Map<string, Valores>();

  /** Convierte una cantidad de la divisa `id` a la primaria. undefined si no se conoce el cambio. */
  aPrimaria(cantidad: number, id: string): number | undefined {
    if (id === this.primaria) return cantidad;
    const t = this.tasas.get(id);
    return t ? cantidad / t : undefined;
  }

  /**
   * Moneda para valores por debajo de 1 de la primaria. Exalted si se conoce su cambio: es la que usa el resto de la
   * app («1 div = 334 ex») aunque poe.ninja dé chaos como secundaria.
   */
  get menor(): string {
    return this.primaria !== 'exalted' && this.tasas.get('exalted') ? 'exalted' : this.secundaria;
  }

  /** Moneda en la que se ve el precio y se mide su cambio. Una divisa no se mide en sí misma: siempre valdría 1. */
  monedaDe(p: { nombre: string; valor: number }): string {
    if (p.nombre === this.nombres.get(this.primaria)) return this.menor;
    return p.valor < 1 && this.tasas.get(this.menor) && p.nombre !== this.nombres.get(this.menor) ? this.menor : this.primaria;
  }

  /**
   * Apunta lo que ha valido cada divisa de referencia. poe.ninja da el cambio de cada una frente a la pareja con más
   * volumen (el de Divine, por ejemplo, en chaos), así que se enlazan unas con otras hasta llegar a la primaria.
   */
  indexarValores(lineas: readonly LineaExchange[]): void {
    this.valores = new Map([[this.primaria, Array<number>(8).fill(1)]]);
    const refs = lineas.filter((l) => l.id && l.maxVolumeCurrency && this.tasas.has(l.id) && this.tasas.has(l.maxVolumeCurrency));
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      for (const l of refs) {
        const v = valoresDeLinea(l);
        const par = this.valores.get(l.maxVolumeCurrency!);
        const propio = this.valores.get(l.id!);
        if (v && par && !propio) this.valores.set(l.id!, v.map((x, i) => (x !== null && par[i] !== null ? x * par[i]! : null)));
        else if (v && propio && !par) this.valores.set(l.maxVolumeCurrency!, v.map((x, i) => (x && propio[i] !== null ? propio[i]! / x : null)));
      }
    }
  }

  /** Cambio del precio medido en `moneda`; si no se puede convertir, el de poe.ninja tal cual. */
  serieEn(p: PrecioNinja, moneda?: string): Serie | undefined {
    const m = moneda && this.valores.has(moneda) ? moneda : this.monedaDe(p);
    const v = this.valores.get(m);
    return (p.valores && v && serieEntre(p.valores, v, m)) || p.serie;
  }

  /** Texto corto de un valor en la primaria, pasando a la menor (exalted) si es menor que 1. */
  formatear(valorPrimaria: number): string {
    const sec = this.tasas.get(this.menor);
    if (valorPrimaria < 1 && sec) return `${redondear(valorPrimaria * sec)} ${abreviar(this.menor)}`;
    return `${redondear(valorPrimaria)} ${abreviar(this.primaria)}`;
  }
}

/** Una cantidad en la moneda elegida y, si el texto habitual usa otra, el equivalente: «410 ex» y «1,37 div». */
export function precioEn(divisas: Divisas, valorPrimaria: number, moneda?: string): { texto: string; equivale?: string } {
  const habitual = divisas.formatear(valorPrimaria);
  const tasa = moneda === divisas.primaria ? 1 : divisas.tasas.get(moneda ?? '');
  if (!moneda || !tasa) return { texto: habitual };
  const texto = `${redondear(valorPrimaria * tasa)} ${abreviar(moneda)}`;
  // «≈ 0,08 chaos» no ayuda a nadie: solo se da el equivalente si llega a una unidad.
  const enHabitual = valorPrimaria < 1 ? valorPrimaria * (divisas.tasas.get(divisas.menor) ?? 0) : valorPrimaria;
  return habitual.endsWith(` ${abreviar(moneda)}`) || enHabitual < 1 ? { texto } : { texto, equivale: habitual };
}

/** Horquilla compacta para un objeto dudoso: «0,3–12 ex», o «3 ex–2 div» si cada extremo sale en una moneda. */
export function textoRango(divisas: Divisas, minimo: number, maximo: number, moneda?: string): string {
  const a = precioEn(divisas, minimo, moneda).texto;
  const b = precioEn(divisas, maximo, moneda).texto;
  if (a === b) return a;
  const [cantidad, unidad] = a.split(' ');
  return b.endsWith(` ${unidad}`) ? `${cantidad}–${b}` : `${a}–${b}`;
}

/** Moneda elegida en Ajustes para los precios de poe.ninja. Las opciones que no son una moneda de referencia no la fijan. */
export function monedaPreferida(divisaElegida: string): string | undefined {
  return ['exalted', 'divine', 'chaos'].includes(divisaElegida) ? divisaElegida : undefined;
}

/** Moneda en la que más vendedores ponen el precio; si empatan, la de la oferta más barata. Solo cuentan las convertibles. */
export function monedaMasUsada(ofertas: { cantidad: number; divisa: string }[], divisas: Divisas): string | undefined {
  const veces = new Map<string, { n: number; min: number }>();
  for (const o of ofertas) {
    const v = divisas.aPrimaria(o.cantidad, o.divisa);
    if (v === undefined || v <= 0) continue;
    const m = veces.get(o.divisa);
    veces.set(o.divisa, { n: (m?.n ?? 0) + 1, min: Math.min(m?.min ?? Infinity, v) });
  }
  return [...veces].sort(([, a], [, b]) => b.n - a.n || a.min - b.min)[0]?.[0];
}

export function abreviar(id: string): string {
  return ({ divine: 'div', exalted: 'ex', chaos: 'chaos' } as Record<string, string>)[id] ?? id;
}

export function redondear(n: number): string {
  const a = Math.abs(n);
  const d = a >= 100 ? 0 : a >= 10 ? 1 : a > 0 && a < 0.01 ? 4 : 2;
  return Number(n.toFixed(d)).toLocaleString(LOCAL, { maximumFractionDigits: d });
}

/** Como `redondear`, con los miles abreviados para donde hay poco sitio: «184», «1,2k», «12k». */
export function redondearCorto(n: number): string {
  if (Math.abs(n) < 999.5) return redondear(n);
  const miles = n / 1000;
  return `${Number(miles.toFixed(Math.abs(miles) >= 9.95 ? 0 : 1)).toLocaleString(LOCAL)}k`;
}

export interface PrecioNinja {
  nombre: string;
  tipo: string;
  base?: string;
  variante?: string;
  valor: number; // en la divisa primaria
  ofertas?: number;
  volumen?: number;
  enlace: string;
  /** Evolución de los últimos días (poe.ninja), si la trae, medida en la moneda en la que se ve el precio. */
  serie?: Serie;
  /** Lo que ha valido estos días en la divisa primaria, para medir el cambio en otra moneda. */
  valores?: Valores;
  /** URL de icono del CDN de GGG o de assets.poe.ninja, si viene en la respuesta. */
  icono?: string;
  /** Texto de ambientación (flavourText) en únicos, si viene en la respuesta. */
  ambientacion?: string;
  /** Lo que pone en el tooltip de un único, con los rangos de cada mod. */
  mods?: ModsUnico;
  /** Datos complementarios de poe2economy.com (cambio 24h, rango 24h, liquidez y mercados por moneda). */
  economia?: DetalleEconomia;
  /** Fuente principal del precio (poe.ninja por defecto; poe2economy si entró como respaldo). */
  fuente?: 'ninja' | 'poe2economy';
}

export interface ModsUnico {
  propiedades: string[];
  requisitos: string;
  implicitos: string[];
  efectos: string[];
  /** Mods de los que el item solo trae algunos. */
  posibles: string[];
}

interface Entrada { id?: string; name?: string; detailsId?: string; image?: string; icon?: string }
interface LineaExchange { id?: string; name?: string; detailsId?: string; primaryValue?: number; volumePrimaryValue?: number; maxVolumeCurrency?: string; image?: string; icon?: string }
interface LineaItem {
  name?: string;
  baseType?: string;
  variant?: string;
  primaryValue?: number;
  listingCount?: number;
  detailsId?: string;
  corrupted?: boolean;
  icon?: string;
  flavourText?: string | string[];
  implicitModifiers?: ModNinja[] | null;
  explicitModifiers?: ModNinja[] | null;
  utilityModifiers?: ModNinja[] | null;
  grantedSkillModifiers?: ModNinja[] | null;
  propertyModifiers?: ModNinja[] | null;
  requirementModifiers?: ModNinja[] | null;
}

interface ModNinja { text?: string; optional?: boolean }

function modsDeUnico(l: LineaItem): ModsUnico | undefined {
  const textos = (lista: ModNinja[] | null | undefined, opcionales?: boolean): string[] => (Array.isArray(lista) ? lista : [])
    .filter((m) => typeof m?.text === 'string' && (opcionales === undefined || Boolean(m.optional) === opcionales))
    .map((m) => limpiarMarcado(m.text!).trim());
  const mods: ModsUnico = {
    propiedades: textos(l.propertyModifiers),
    requisitos: textos(l.requirementModifiers).join(', '),
    implicitos: [...textos(l.grantedSkillModifiers), ...textos(l.utilityModifiers), ...textos(l.implicitModifiers, false)],
    efectos: textos(l.explicitModifiers, false),
    posibles: [...textos(l.implicitModifiers, true), ...textos(l.explicitModifiers, true)],
  };
  return mods.implicitos.length || mods.efectos.length || mods.posibles.length ? mods : undefined;
}

/** Páginas de poe.ninja cuyo nombre en la web no es el tipo de la API; el resto es el tipo en minúsculas con guiones. */
const PAGINAS_NINJA: Readonly<Record<string, string>> = {
  Abyss: 'abyssal-bones',
  Breach: 'breach-catalyst',
  Delirium: 'liquid-emotions',
  Ritual: 'omens',
  UniqueSanctumRelics: 'unique-relics',
};

export function paginaNinja(tipo: string): string {
  return PAGINAS_NINJA[tipo] ?? tipo.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

/** Slug de liga en las URL de poe.ninja (campo `url` de su index-state): sin espacios ni guiones y "HC " pasa a sufijo "hc". */
export function slugLiga(liga: string): string {
  const hc = /^hc\s+/i.test(liga);
  const base = liga.replace(/^hc\s+/i, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return hc ? `${base}hc` : base;
}

/** El cambio de estos días es de fiar: hay ofertas o volumen y no es un salto por falta de mercado (+1796 %). */
export function conMercado(p: PrecioNinja, minOfertas = 20, minVolumen = 1, maxCambio = 500): boolean {
  return p.serie !== undefined && Number.isFinite(p.serie.cambio) && Math.abs(p.serie.cambio) <= maxCambio
    && (p.ofertas === undefined ? (p.volumen ?? 0) >= minVolumen : p.ofertas >= minOfertas);
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Shards que se convierten en un orbe al juntar una pila completa: nunca pueden valer más que su parte del orbe. */
const SHARDS_MONEDA: Readonly<Record<string, { nombre: string; orbe: string; piezas: number }>> = {
  'transmutation shard': { nombre: 'Transmutation Shard', orbe: 'orb of transmutation', piezas: 10 },
  'regal shard': { nombre: 'Regal Shard', orbe: 'regal orb', piezas: 10 },
  'chance shard': { nombre: 'Chance Shard', orbe: 'orb of chance', piezas: 10 },
  "artificer's shard": { nombre: "Artificer's Shard", orbe: "artificer's orb", piezas: 10 },
};

const CDN_GGG = 'https://web.poecdn.com';
const CDN_NINJA = 'https://assets.poe.ninja';

/** Valida y convierte a URL absoluta los iconos de poe.ninja (solo dominios permitidos por la CSP). */
function normalizarIconoNinja(raw: unknown, origen: 'poecdn' | 'ninja'): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const u = raw.trim();
  if (!u) return undefined;
  if (u.startsWith(`${CDN_GGG}/`) || u.startsWith(`${CDN_NINJA}/`)) return u;
  if (u.startsWith('/gen/image/')) return `${CDN_GGG}${u}`;
  if (u.startsWith('/')) return `${origen === 'ninja' ? CDN_NINJA : CDN_GGG}${u}`;
  return undefined;
}

function normalizarAmbientacion(raw: unknown): string | undefined {
  if (typeof raw === 'string') {
    const t = raw.replace(/\r\n/g, '\n').trim();
    return t || undefined;
  }
  if (Array.isArray(raw)) {
    const t = raw
      .filter((x): x is string => typeof x === 'string')
      .join('\n')
      .replace(/\r\n/g, '\n')
      .trim();
    return t || undefined;
  }
  return undefined;
}

export class Ninja {
  divisas = new Divisas();
  private exchange = new Map<string, PrecioNinja>();
  private unicos = new Map<string, PrecioNinja[]>();
  private iconosExchange = new Map<string, string>();
  private iconosUnicos = new Map<string, string>();
  private ambientaciones = new Map<string, string>();
  private cargadoExchange?: Promise<void>;
  private cargadoDivisas?: Promise<void>;
  private cargadoUnicos?: Promise<void>;
  errores: string[] = [];
  /** Cuándo se pidieron estos precios: pasada una hora, poe.ninja ya tiene otros. */
  readonly creado = Date.now();

  constructor(private http: Peticion, public liga: string) {}

  static async ligas(http: Peticion): Promise<Liga[]> {
    const r = await http('GET', `${API}/leagues`);
    if (r.estado !== 200) throw new Error(tx`poe.ninja ligas: HTTP ${r.estado}`);
    const b = r.cuerpo as unknown;
    const lista = Array.isArray(b) ? b : ((b as { leagues?: unknown[]; items?: unknown[] }).leagues ?? (b as { items?: unknown[] }).items ?? []);
    return (lista as Liga[]).filter((l) => l && (l.id || l.name)).map((l) => ({ id: l.id ?? l.name, name: l.name ?? l.id }));
  }

  private enlace(tipo: string, detailsId?: string) {
    return `https://poe.ninja/poe2/economy/${slugLiga(this.liga)}/${paginaNinja(tipo)}${detailsId ? `/${detailsId}` : ''}`;
  }

  private async get(ruta: string, tipo: string): Promise<Record<string, unknown> | null> {
    const url = `${API}/${ruta}?league=${encodeURIComponent(this.liga)}&type=${tipo}`;
    try {
      const r = await this.http('GET', url);
      if (r.estado === 200 && r.cuerpo && typeof r.cuerpo === 'object') return r.cuerpo as Record<string, unknown>;
      if (r.estado !== 404) this.errores.push(`${tipo}: HTTP ${r.estado}`);
    } catch (e) {
      this.errores.push(`${tipo}: ${String(e)}`);
    }
    return null;
  }

  cargarExchange(): Promise<void> {
    this.cargadoExchange ??= (async () => {
      // Lanzamos poe2economy en paralelo para enriquecer (cambio 24h, rango 24h, mercados) o servir de respaldo.
      const promEconomia = cargarPreciosEconomia(this.http, this.liga);
      // Currency primero: trae las divisas de referencia y su cambio.
      await this.cargarDivisas();
      let ok = this.exchange.size > 0;
      await enLotes(TIPOS_EXCHANGE.slice(1), 3, async (tipo) => {
        const cuerpo = await this.get('exchange/current/overview', tipo);
        if (cuerpo) {
          this.indexarExchange(tipo, cuerpo);
          ok = true;
        }
      });
      const eco = await promEconomia;
      if (eco) {
        if (ok) this.enriquecerConEconomia(eco);
        else {
          this.cargarDesdeEconomia(eco);
          ok = this.exchange.size > 0;
        }
      }
      if (!ok) this.cargadoExchange = undefined;
    })();
    return this.cargadoExchange;
  }

  private enriquecerConEconomia(eco: Map<string, ItemEconomia>): void {
    for (const [clave, p] of this.exchange) {
      const it = eco.get(clave);
      if (it) p.economia = detalleDeItem(it);
    }
  }

  /** Respaldo si poe.ninja no responde: construye divisas y exchange desde poe2economy.com. */
  private cargarDesdeEconomia(eco: Map<string, ItemEconomia>): void {
    const ex = eco.get('exalted orb');
    const ch = eco.get('chaos orb');
    this.divisas.primaria = 'divine';
    this.divisas.tasas.set('divine', 1);
    if (ex && ex.divine > 0) this.divisas.tasas.set('exalted', 1 / ex.divine);
    if (ch && ch.divine > 0) this.divisas.tasas.set('chaos', 1 / ch.divine);
    for (const [clave, it] of eco) {
      const tipo = categoriaNinjaDeEconomia(it.category);
      this.exchange.set(clave, {
        nombre: it.name,
        tipo,
        valor: it.divine,
        volumen: it.volume,
        enlace: it.url ?? `https://poe2economy.com/economy/${it.id}/`,
        economia: detalleDeItem(it),
        fuente: 'poe2economy',
      });
    }
    this.acotarShards();
  }

  /** Solo el tipo Currency: basta para convertir precios entre divisas. */
  cargarDivisas(): Promise<void> {
    this.cargadoDivisas ??= (async () => {
      const c = await this.get('exchange/current/overview', 'Currency');
      if (c) this.indexarExchange('Currency', c);
      else this.cargadoDivisas = undefined;
    })();
    return this.cargadoDivisas;
  }

  cargarUnicos(): Promise<void> {
    this.cargadoUnicos ??= (async () => {
      const promEconomia = cargarUnicosEconomia(this.http, this.liga);
      await this.cargarDivisas(); // para medir en exalted el cambio de los baratos
      let ok = false;
      await enLotes([...TIPOS_UNICOS], 3, async (tipo) => {
        const cuerpo = await this.get('stash/current/item/overview', tipo);
        if (cuerpo) {
          this.indexarUnicos(tipo, cuerpo);
          ok = true;
        }
      });
      const eco = await promEconomia;
      if (eco) {
        if (ok) this.enriquecerUnicosConEconomia(eco);
        else {
          this.cargarUnicosDesdeEconomia(eco);
          ok = this.unicos.size > 0;
        }
      }
      if (!ok) this.cargadoUnicos = undefined;
    })();
    return this.cargadoUnicos;
  }

  private enriquecerUnicosConEconomia(eco: Map<string, ItemEconomia>): void {
    for (const [clave, lista] of this.unicos) {
      const it = eco.get(clave);
      if (!it) continue;
      const detalle = detalleDeItem(it);
      for (const p of lista) p.economia = detalle;
    }
    // Precursor Tablets presentes en poe2economy (ej. Temple Tablet) que aún no estén en poe.ninja.
    for (const [clave, it] of eco) {
      if (categoriaNinjaDeEconomia(it.category) !== 'PrecursorTablets' || this.unicos.has(clave)) continue;
      this.unicos.set(clave, [{
        nombre: it.name,
        tipo: 'PrecursorTablets',
        valor: it.divine,
        ...(it.listings !== undefined ? { ofertas: it.listings } : {}),
        enlace: it.url ?? `https://poe2economy.com/economy/${it.id}/`,
        economia: detalleDeItem(it),
        fuente: 'poe2economy',
      }]);
    }
  }

  /** Respaldo si poe.ninja no responde en únicos/tablets: carga desde uniques.json de poe2economy.com. */
  private cargarUnicosDesdeEconomia(eco: Map<string, ItemEconomia>): void {
    for (const [clave, it] of eco) {
      const tipo = categoriaNinjaDeEconomia(it.category);
      if (!TIPOS_UNICOS.includes(tipo as (typeof TIPOS_UNICOS)[number])) continue;
      this.unicos.set(clave, [{
        nombre: it.name,
        tipo,
        valor: it.divine,
        ...(it.listings !== undefined ? { ofertas: it.listings } : {}),
        enlace: it.url ?? `https://poe2economy.com/economy/${it.id}/`,
        economia: detalleDeItem(it),
        fuente: 'poe2economy',
      }]);
    }
  }

  indexarExchange(tipo: string, cuerpo: Record<string, unknown>) {
    const core = cuerpo.core as { items?: Entrada[]; rates?: Record<string, number>; primary?: string; secondary?: string } | undefined;
    const nombres = new Map<string, Entrada>();
    for (const e of [...(core?.items ?? []), ...((cuerpo.items as Entrada[]) ?? [])]) {
      if (!e) continue;
      const img = normalizarIconoNinja(e.image ?? e.icon, 'ninja');
      if (e.name && img && !this.iconosExchange.has(norm(e.name))) {
        this.iconosExchange.set(norm(e.name), img);
      }
      if (e.id) {
        const prev = nombres.get(e.id);
        nombres.set(e.id, prev ? { ...prev, ...e, image: e.image ?? prev.image, icon: e.icon ?? prev.icon } : e);
      }
    }
    if (core?.primary) {
      this.divisas.primaria = core.primary;
      this.divisas.tasas.set(core.primary, 1);
      if (core.secondary) this.divisas.secundaria = core.secondary;
      for (const [id, t] of Object.entries(core.rates ?? {})) if (typeof t === 'number' && t > 0) this.divisas.tasas.set(id, t);
    }
    for (const [id, e] of nombres) if (e.name) this.divisas.nombres.set(id, e.name);
    if (tipo === 'Currency') this.divisas.indexarValores((cuerpo.lines as LineaExchange[]) ?? []);
    for (const l of (cuerpo.lines as LineaExchange[]) ?? []) {
      const e = (l.id && nombres.get(l.id)) || l;
      const nombre = e.name ?? l.name;
      if (!nombre || typeof l.primaryValue !== 'number') continue;
      const clave = norm(nombre);
      const img = normalizarIconoNinja(e.image ?? e.icon ?? l.image ?? l.icon, 'ninja');
      if (img && !this.iconosExchange.has(clave)) this.iconosExchange.set(clave, img);
      const icono = img ?? this.iconosExchange.get(clave);
      this.exchange.set(clave, this.conSerie({
        nombre,
        tipo,
        valor: l.primaryValue,
        volumen: l.volumePrimaryValue,
        enlace: this.enlace(tipo, e.detailsId ?? l.detailsId),
        ...(icono ? { icono } : {}),
      }, l, l.maxVolumeCurrency));
    }
    if (tipo === 'Currency') this.acotarShards();
  }

  /**
   * Los shards apenas tienen volumen en el Currency Exchange y un intercambio aislado puede inflar su precio en poe.ninja
   * (ej. Regal Shard a 0,45 div cuando un Regal Orb vale 0,0026 div). Como N shards siempre dan 1 orbe, se acotan a orbe / N.
   */
  private acotarShards(): void {
    for (const [clave, { orbe, piezas }] of Object.entries(SHARDS_MONEDA)) {
      const shard = this.exchange.get(clave);
      const completo = this.exchange.get(orbe);
      if (!shard || !completo || completo.valor <= 0) continue;
      const tope = completo.valor / piezas;
      if (shard.valor > tope) {
        this.exchange.set(clave, {
          nombre: shard.nombre,
          tipo: shard.tipo,
          valor: tope,
          enlace: shard.enlace,
          ...(shard.icono ? { icono: shard.icono } : {}),
        });
      }
    }
  }

  /** Pone el cambio de poe.ninja, que viene medido en `par`, en la moneda en la que se ve el precio. */
  private conSerie(p: PrecioNinja, linea: unknown, par?: string): PrecioNinja {
    const cruda = extraerSerie(linea);
    if (!cruda) return p;
    const v = valoresDeLinea(linea);
    const vPar = par && this.divisas.valores.get(par);
    if (v && vPar) p.valores = v.map((x, i) => (x !== null && vPar[i] !== null ? x * vPar[i]! : null));
    p.serie = cruda;
    p.serie = this.divisas.serieEn(p);
    return p;
  }

  indexarUnicos(tipo: string, cuerpo: Record<string, unknown>) {
    for (const l of (cuerpo.lines as LineaItem[]) ?? []) {
      if (!l.name) continue;
      const clave = norm(l.name);
      const img = normalizarIconoNinja(l.icon, 'poecdn');
      if (img && !this.iconosUnicos.has(clave)) this.iconosUnicos.set(clave, img);
      const amb = normalizarAmbientacion(l.flavourText);
      if (amb && !this.ambientaciones.has(clave)) this.ambientaciones.set(clave, amb);
      if (typeof l.primaryValue !== 'number') continue;
      const icono = img ?? this.iconosUnicos.get(clave);
      const ambientacion = amb ?? this.ambientaciones.get(clave);
      const mods = modsDeUnico(l);
      const lista = this.unicos.get(clave) ?? [];
      lista.push(this.conSerie({
        nombre: l.name,
        tipo,
        base: l.baseType,
        variante: [l.variant, l.corrupted ? tx('corrupto') : ''].filter(Boolean).join(', ') || undefined,
        valor: l.primaryValue,
        ofertas: l.listingCount,
        enlace: this.enlace(tipo, l.detailsId),
        ...(icono ? { icono } : {}),
        ...(ambientacion ? { ambientacion } : {}),
        ...(mods ? { mods } : {}),
      }, l, this.divisas.primaria)); // los únicos siempre van en la primaria
      this.unicos.set(clave, lista);
    }
  }

  /**
   * Mayores subidas y bajadas de 7 días entre lo ya descargado (exchange y únicos). Para que no salgan
   * cosas sin valor con porcentajes enormes, exige un valor mínimo (en la divisa primaria) y algo de
   * mercado (ofertas o volumen), y deja fuera la propia divisa primaria. Los cambios de más de `maxCambio` %
   * suelen ser ruido de poco mercado (+1796 %) y tampoco se enseñan.
   */
  mayoresCambios(n = 5, minValor = 0.05, minOfertas = 20, minVolumen = 1, maxCambio = 500): { subidas: PrecioNinja[]; bajadas: PrecioNinja[] } {
    const todos: PrecioNinja[] = [...this.exchange.values()];
    for (const lista of this.unicos.values()) {
      const p = lista.slice().sort((a, b) => (b.ofertas ?? 0) - (a.ofertas ?? 0))[0];
      if (p) todos.push(p);
    }
    const primaria = this.divisas.nombres.get(this.divisas.primaria);
    const validos = todos.filter((p) =>
      p.valor >= minValor && p.nombre !== primaria && conMercado(p, minOfertas, minVolumen, maxCambio));
    const orden = validos.slice().sort((a, b) => b.serie!.cambio - a.serie!.cambio);
    return {
      subidas: orden.filter((p) => p.serie!.cambio > 0).slice(0, n),
      bajadas: orden.filter((p) => p.serie!.cambio < 0).reverse().slice(0, n),
    };
  }

  /** Nombres conocidos (exchange y únicos) para sugerir al añadir favoritos. */
  nombresConocidos(): string[] {
    const out = new Set<string>();
    for (const p of this.exchange.values()) out.add(p.nombre);
    for (const lista of this.unicos.values()) if (lista[0]) out.add(lista[0].nombre);
    return [...out].sort((a, b) => a.localeCompare(b));
  }

  buscarExchange(nombre: string): PrecioNinja | undefined {
    const clave = norm(nombre);
    const encontrado = this.exchange.get(clave);
    if (encontrado) return encontrado;
    const shard = SHARDS_MONEDA[clave];
    if (!shard) return undefined;
    const completo = this.exchange.get(shard.orbe);
    if (!completo || completo.valor <= 0) return undefined;
    const icono = this.iconosExchange.get(clave);
    return {
      nombre: shard.nombre,
      tipo: completo.tipo,
      valor: completo.valor / shard.piezas,
      enlace: completo.enlace,
      ...(icono ? { icono } : {}),
    };
  }

  /** Todos los objetos del Currency Exchange descargados de poe.ninja en una sola lista. */
  todosLosExchange(): PrecioNinja[] {
    return [...this.exchange.values()];
  }

  /** Todos los únicos descargados de poe.ninja en una sola lista. */
  todosLosUnicos(): PrecioNinja[] {
    return [...this.unicos.values()].flat();
  }

  /** Todas las variantes de un único, ordenadas por número de ofertas (las más fiables primero). */
  buscarUnico(nombre: string, base?: string): PrecioNinja[] {
    const lista = this.unicos.get(norm(nombre)) ?? [];
    const filtrada = base ? lista.filter((p) => !p.base || norm(p.base) === norm(base)) : lista;
    return (filtrada.length ? filtrada : lista).slice().sort((a, b) => (b.ofertas ?? 0) - (a.ofertas ?? 0));
  }

  /** URL del icono ya descargado de poe.ninja para un item (únicos o currency/exchange), sin peticiones nuevas. */
  icono(item: Pick<Item, 'rareza' | 'nombre' | 'base'>): string | undefined {
    if (item.rareza === 'Unique') {
      return item.nombre ? this.iconosUnicos.get(norm(item.nombre)) : undefined;
    }
    if (item.rareza === 'Currency' || item.rareza === 'Gem' || item.rareza === 'Otra' || item.rareza === 'Normal') {
      return (item.nombre ? this.iconosExchange.get(norm(item.nombre)) : undefined)
        ?? (item.base ? this.iconosExchange.get(norm(item.base)) : undefined);
    }
    return undefined;
  }

  /** Texto de ambientación (flavourText) de un único según poe.ninja, si se ha indexado. */
  ambientacion(item: Pick<Item, 'rareza' | 'nombre'>): string | undefined {
    if (item.rareza !== 'Unique' || !item.nombre) return undefined;
    return this.ambientaciones.get(norm(item.nombre));
  }
}

/** Pocas peticiones a la vez: poe.ninja pide volumen y concurrencia moderados. */
async function enLotes<T>(lista: readonly T[], n: number, f: (x: T) => Promise<void>) {
  for (let i = 0; i < lista.length; i += n) await Promise.all(lista.slice(i, i + n).map(f));
}
