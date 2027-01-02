// Cliente para la API pública de POE 2 Economy (https://poe2economy.com/data/v1/).
// Enriquecimiento de precios del Currency Exchange (cambio 24h, rango 24h, liquidez y mercados por divisa)
// y respaldo si poe.ninja no responde.
import type { Peticion } from './red';

const API_BASE = 'https://poe2economy.com/data/v1';

export type MonedaMercado = 'divine' | 'exalted' | 'chaos';

export interface MercadoMoneda {
  currency: MonedaMercado;
  price: number;
  divine: number;
  traded24h: number;
  fewTrades: boolean;
}

export interface DetalleEconomia {
  change24h: number | null;
  range24h: [number, number] | null;
  thinMarket: boolean;
  updatedAt: string;
  markets: MercadoMoneda[];
  url?: string;
}

export interface ItemEconomia extends DetalleEconomia {
  id: string;
  name: string;
  category: string;
  divine: number;
  exalted?: number;
  chaos?: number;
  change7d: number | null;
  volume: number;
  listings?: number;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Convierte el nombre de liga («Conquerors of Wraeclast», «HC Standard») al slug de poe2economy.com. */
export function slugLigaEconomia(liga: string): string {
  return liga
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const CATEGORIA_A_NINJA: Readonly<Record<string, string>> = {
  currency: 'Currency',
  fragments: 'Fragments',
  omens: 'Ritual',
  ritual: 'Ritual',
  essences: 'Essences',
  runes: 'Runes',
  'soul-cores': 'SoulCores',
  soulcores: 'SoulCores',
  idols: 'Idols',
  'abyssal-bones': 'Abyss',
  abyss: 'Abyss',
  catalysts: 'Breach',
  breach: 'Breach',
  'liquid-emotions': 'Delirium',
  delirium: 'Delirium',
  expedition: 'Expedition',
  'uncut-gems': 'UncutGems',
  uncutgems: 'UncutGems',
  'lineage-gems': 'LineageSupportGems',
  'lineage-support-gems': 'LineageSupportGems',
  verisium: 'Verisium',
  forgemarks: 'Forgemarks',
  'precursor-tablets': 'PrecursorTablets',
  'unique-tablets': 'UniqueTablets',
  'unique-weapons': 'UniqueWeapons',
  'unique-armours': 'UniqueArmours',
  'unique-accessories': 'UniqueAccessories',
  'unique-jewels': 'UniqueJewels',
  'unique-flasks': 'UniqueFlasks',
  'unique-charms': 'UniqueCharms',
  'unique-relics': 'UniqueSanctumRelics',
  'unique-sanctum-relics': 'UniqueSanctumRelics',
};

/** Traduce el nombre de categoría de poe2economy.com al tipo equivalente en poe.ninja. */
export function categoriaNinjaDeEconomia(cat: string): string {
  const k = cat.trim().toLowerCase();
  return CATEGORIA_A_NINJA[k] ?? 'Currency';
}

function parsearMercado(raw: unknown): MercadoMoneda | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const m = raw as Record<string, unknown>;
  const c = m.currency;
  if (c !== 'divine' && c !== 'exalted' && c !== 'chaos') return undefined;
  if (typeof m.price !== 'number' || typeof m.divine !== 'number') return undefined;
  return {
    currency: c,
    price: m.price,
    divine: m.divine,
    traded24h: typeof m.traded24h === 'number' ? m.traded24h : 0,
    fewTrades: Boolean(m.fewTrades),
  };
}

function parsearRango(raw: unknown): [number, number] | null {
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const [a, b] = raw;
  if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  return a <= b ? [a, b] : [b, a];
}

export function parsearPreciosEconomia(cuerpo: unknown): Map<string, ItemEconomia> {
  const mapa = new Map<string, ItemEconomia>();
  if (!cuerpo || typeof cuerpo !== 'object') return mapa;
  const items = (cuerpo as { items?: unknown }).items;
  if (!Array.isArray(items)) return mapa;
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const it = raw as Record<string, unknown>;
    if (typeof it.name !== 'string' || !it.name.trim() || typeof it.divine !== 'number' || !Number.isFinite(it.divine)) {
      continue;
    }
    const markets = Array.isArray(it.markets)
      ? it.markets.map(parsearMercado).filter((m): m is MercadoMoneda => m !== undefined)
      : [];
    const item: ItemEconomia = {
      id: typeof it.id === 'string' ? it.id : norm(it.name),
      name: it.name.trim(),
      category: typeof it.category === 'string' ? it.category : 'currency',
      divine: it.divine,
      ...(typeof it.exalted === 'number' && Number.isFinite(it.exalted) ? { exalted: it.exalted } : {}),
      ...(typeof it.chaos === 'number' && Number.isFinite(it.chaos) ? { chaos: it.chaos } : {}),
      change24h: typeof it.change24h === 'number' && Number.isFinite(it.change24h) ? it.change24h : null,
      change7d: typeof it.change7d === 'number' && Number.isFinite(it.change7d) ? it.change7d : null,
      range24h: parsearRango(it.range24h),
      volume: typeof it.volume === 'number' && Number.isFinite(it.volume) ? it.volume : 0,
      ...(typeof it.listings === 'number' && Number.isFinite(it.listings) ? { listings: it.listings } : {}),
      markets,
      thinMarket: Boolean(it.thinMarket),
      updatedAt: typeof it.updatedAt === 'string' ? it.updatedAt : '',
      ...(typeof it.url === 'string' && it.url.startsWith('https://poe2economy.com/') ? { url: it.url } : {}),
    };
    mapa.set(norm(item.name), item);
  }
  return mapa;
}

export function detalleDeItem(item: ItemEconomia): DetalleEconomia {
  return {
    change24h: item.change24h,
    range24h: item.range24h,
    thinMarket: item.thinMarket,
    updatedAt: item.updatedAt,
    markets: item.markets,
    ...(item.url ? { url: item.url } : {}),
  };
}

/** Relación max/min en Divine entre mercados líquidos; undefined si hay menos de 2 mercados comparables. */
export function divergenciaMercados(markets: readonly MercadoMoneda[]): number | undefined {
  const validos = markets.filter((m) => !m.fewTrades && m.traded24h > 0 && m.divine > 0);
  if (validos.length < 2) return undefined;
  let min = Infinity;
  let max = 0;
  for (const m of validos) {
    if (m.divine < min) min = m.divine;
    if (m.divine > max) max = m.divine;
  }
  return min > 0 ? max / min : undefined;
}

async function cargarArchivoEconomia(http: Peticion, liga: string, archivo: 'prices.json' | 'uniques.json'): Promise<Map<string, ItemEconomia> | null> {
  const slug = slugLigaEconomia(liga);
  if (!slug) return null;
  try {
    const r = await http('GET', `${API_BASE}/${encodeURIComponent(slug)}/${archivo}`);
    if (r.estado !== 200 || !r.cuerpo) return null;
    const mapa = parsearPreciosEconomia(r.cuerpo);
    return mapa.size > 0 ? mapa : null;
  } catch {
    return null;
  }
}

/** Descarga `prices.json` de la liga indicada desde poe2economy.com; devuelve null si falla. */
export function cargarPreciosEconomia(http: Peticion, liga: string): Promise<Map<string, ItemEconomia> | null> {
  return cargarArchivoEconomia(http, liga, 'prices.json');
}

/** Descarga `uniques.json` (únicos y Precursor Tablets) de la liga indicada desde poe2economy.com; devuelve null si falla. */
export function cargarUnicosEconomia(http: Peticion, liga: string): Promise<Map<string, ItemEconomia> | null> {
  return cargarArchivoEconomia(http, liga, 'uniques.json');
}
