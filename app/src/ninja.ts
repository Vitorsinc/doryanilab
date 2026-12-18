// Precios de poe.ninja (PoE2): currency y demás objetos del Currency Exchange, y únicos.
// API: https://poe.ninja/docs/api. Los datos se actualizan más o menos cada hora; el núcleo los guarda en caché.
import type { Peticion } from './red';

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

  /** Convierte una cantidad de la divisa `id` a la primaria. undefined si no se conoce el cambio. */
  aPrimaria(cantidad: number, id: string): number | undefined {
    if (id === this.primaria) return cantidad;
    const t = this.tasas.get(id);
    return t ? cantidad / t : undefined;
  }

  /** Texto corto de un valor en la primaria, pasando a la secundaria si es menor que 1. */
  formatear(valorPrimaria: number): string {
    const sec = this.tasas.get(this.secundaria);
    if (valorPrimaria < 1 && sec) return `${redondear(valorPrimaria * sec)} ${abreviar(this.secundaria)}`;
    return `${redondear(valorPrimaria)} ${abreviar(this.primaria)}`;
  }
}

export function abreviar(id: string): string {
  return ({ divine: 'div', exalted: 'ex', chaos: 'chaos' } as Record<string, string>)[id] ?? id;
}

export function redondear(n: number): string {
  const d = n >= 100 ? 0 : n >= 10 ? 1 : 2;
  return Number(n.toFixed(d)).toLocaleString('es-ES');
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
}

interface Entrada { id?: string; name?: string; detailsId?: string }
interface LineaExchange { id?: string; name?: string; detailsId?: string; primaryValue?: number; volumePrimaryValue?: number }
interface LineaItem { name?: string; baseType?: string; variant?: string; primaryValue?: number; listingCount?: number; detailsId?: string; corrupted?: boolean }

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

export class Ninja {
  divisas = new Divisas();
  private exchange = new Map<string, PrecioNinja>();
  private unicos = new Map<string, PrecioNinja[]>();
  private cargadoExchange?: Promise<void>;
  private cargadoDivisas?: Promise<void>;
  private cargadoUnicos?: Promise<void>;
  errores: string[] = [];

  constructor(private http: Peticion, public liga: string) {}

  static async ligas(http: Peticion): Promise<Liga[]> {
    const r = await http('GET', `${API}/leagues`);
    if (r.estado !== 200) throw new Error(`poe.ninja ligas: HTTP ${r.estado}`);
    const b = r.cuerpo as unknown;
    const lista = Array.isArray(b) ? b : ((b as { leagues?: unknown[]; items?: unknown[] }).leagues ?? (b as { items?: unknown[] }).items ?? []);
    return (lista as Liga[]).filter((l) => l && (l.id || l.name)).map((l) => ({ id: l.id ?? l.name, name: l.name ?? l.id }));
  }

  private enlace(tipo: string, detailsId?: string) {
    const ruta = tipo.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
    const liga = norm(this.liga).replace(/ /g, '-');
    return `https://poe.ninja/poe2/economy/${encodeURIComponent(liga)}/${ruta}${detailsId ? `/${detailsId}` : ''}`;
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
      // Currency primero: trae las divisas de referencia y su cambio.
      await this.cargarDivisas();
      await enLotes(TIPOS_EXCHANGE.slice(1), 3, async (tipo) => {
        const cuerpo = await this.get('exchange/current/overview', tipo);
        if (cuerpo) this.indexarExchange(tipo, cuerpo);
      });
    })();
    return this.cargadoExchange;
  }

  /** Solo el tipo Currency: basta para convertir precios entre divisas. */
  cargarDivisas(): Promise<void> {
    this.cargadoDivisas ??= (async () => {
      const c = await this.get('exchange/current/overview', 'Currency');
      if (c) this.indexarExchange('Currency', c);
    })();
    return this.cargadoDivisas;
  }

  cargarUnicos(): Promise<void> {
    this.cargadoUnicos ??= (async () => {
      await enLotes([...TIPOS_UNICOS], 3, async (tipo) => {
        const cuerpo = await this.get('stash/current/item/overview', tipo);
        if (cuerpo) this.indexarUnicos(tipo, cuerpo);
      });
    })();
    return this.cargadoUnicos;
  }

  indexarExchange(tipo: string, cuerpo: Record<string, unknown>) {
    const core = cuerpo.core as { items?: Entrada[]; rates?: Record<string, number>; primary?: string; secondary?: string } | undefined;
    const nombres = new Map<string, Entrada>();
    for (const e of [...(core?.items ?? []), ...((cuerpo.items as Entrada[]) ?? [])]) if (e?.id) nombres.set(e.id, e);
    if (core?.primary) {
      this.divisas.primaria = core.primary;
      this.divisas.tasas.set(core.primary, 1);
      if (core.secondary) this.divisas.secundaria = core.secondary;
      for (const [id, t] of Object.entries(core.rates ?? {})) if (typeof t === 'number' && t > 0) this.divisas.tasas.set(id, t);
    }
    for (const [id, e] of nombres) if (e.name) this.divisas.nombres.set(id, e.name);
    for (const l of (cuerpo.lines as LineaExchange[]) ?? []) {
      const e = (l.id && nombres.get(l.id)) || l;
      const nombre = e.name ?? l.name;
      if (!nombre || typeof l.primaryValue !== 'number') continue;
      this.exchange.set(norm(nombre), {
        nombre,
        tipo,
        valor: l.primaryValue,
        volumen: l.volumePrimaryValue,
        enlace: this.enlace(tipo, e.detailsId ?? l.detailsId),
      });
    }
  }

  indexarUnicos(tipo: string, cuerpo: Record<string, unknown>) {
    for (const l of (cuerpo.lines as LineaItem[]) ?? []) {
      if (!l.name || typeof l.primaryValue !== 'number') continue;
      const lista = this.unicos.get(norm(l.name)) ?? [];
      lista.push({
        nombre: l.name,
        tipo,
        base: l.baseType,
        variante: [l.variant, l.corrupted ? 'corrupto' : ''].filter(Boolean).join(', ') || undefined,
        valor: l.primaryValue,
        ofertas: l.listingCount,
        enlace: this.enlace(tipo, l.detailsId),
      });
      this.unicos.set(norm(l.name), lista);
    }
  }

  buscarExchange(nombre: string): PrecioNinja | undefined {
    return this.exchange.get(norm(nombre));
  }

  /** Todas las variantes de un único, ordenadas por número de ofertas (las más fiables primero). */
  buscarUnico(nombre: string, base?: string): PrecioNinja[] {
    const lista = this.unicos.get(norm(nombre)) ?? [];
    const filtrada = base ? lista.filter((p) => !p.base || norm(p.base) === norm(base)) : lista;
    return (filtrada.length ? filtrada : lista).slice().sort((a, b) => (b.ofertas ?? 0) - (a.ofertas ?? 0));
  }
}

/** Pocas peticiones a la vez: poe.ninja pide volumen y concurrencia moderados. */
async function enLotes<T>(lista: readonly T[], n: number, f: (x: T) => Promise<void>) {
  for (let i = 0; i < lista.length; i += n) await Promise.all(lista.slice(i, i + n).map(f));
}
