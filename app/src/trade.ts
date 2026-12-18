// Búsqueda en el trade oficial de PoE2 (trade2, no documentado). Una búsqueda por pulsación del usuario:
// la interfaz solo llama a buscar() cuando se pulsa el botón, y el núcleo en Rust aplica los límites de GGG.
import type { Item, Mod } from './item';
import { plantillaMod, valorMod } from './item';
import type { Peticion } from './red';

const API = 'https://www.pathofexile.com/api/trade2';
export const WEB = 'https://www.pathofexile.com/trade2/search/poe2';

export interface LigaTrade { id: string; text: string; realm?: string }

interface EntradaStat { id: string; text: string; type: string; option?: unknown }

export interface Filtro {
  mod: Mod;
  statId?: string;
  /** Texto de la estadística del trade, para mostrarlo. */
  statTexto?: string;
  min?: number;
  activo: boolean;
}

export interface Oferta { cantidad: number; divisa: string; vendedor?: string; hace?: string }

export interface ResultadoTrade {
  total: number;
  ofertas: Oferta[];
  enlace: string;
}

const CATEGORIAS: Record<string, string> = {
  Rings: 'accessory.ring', Amulets: 'accessory.amulet', Belts: 'accessory.belt',
  Helmets: 'armour.helmet', 'Body Armours': 'armour.chest', Gloves: 'armour.gloves', Boots: 'armour.boots',
  Shields: 'armour.shield', Bucklers: 'armour.buckler', Quivers: 'armour.quiver', Foci: 'armour.focus',
  Bows: 'weapon.bow', Crossbows: 'weapon.crossbow', Wands: 'weapon.wand', Staves: 'weapon.staff',
  Quarterstaves: 'weapon.warstaff', Sceptres: 'weapon.sceptre', 'One Hand Maces': 'weapon.onemace',
  'Two Hand Maces': 'weapon.twomace', Spears: 'weapon.spear', Flails: 'weapon.flail', Talismans: 'weapon.talisman',
  'One Hand Swords': 'weapon.onesword', 'Two Hand Swords': 'weapon.twosword', 'One Hand Axes': 'weapon.oneaxe',
  'Two Hand Axes': 'weapon.twoaxe', Daggers: 'weapon.dagger', Claws: 'weapon.claw', Jewels: 'jewel',
};
const CLASES_LOCALES = /Armours|Helmets|Gloves|Boots|Shields|Bucklers|Foci|Bows|Crossbows|Wands|Staves|Sceptres|Maces|Spears|Flails|Swords|Axes|Daggers|Claws|Talismans/;

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

export class Trade {
  private stats = new Map<string, EntradaStat[]>(); // clave: categoría|texto normalizado sin "(Local)"
  private cargado?: Promise<void>;

  constructor(private http: Peticion, public liga: string) {}

  static async ligas(http: Peticion): Promise<LigaTrade[]> {
    const r = await http('GET', `${API}/data/leagues`);
    if (r.estado !== 200) throw new Error(`trade2 ligas: HTTP ${r.estado}`);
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

  /** Busca la estadística del trade para un mod. Devuelve también si el valor hay que invertirlo. */
  emparejar(mod: Mod, clase: string): { stat: EntradaStat; signo: 1 | -1 } | undefined {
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
        return { stat, signo };
      }
    }
    return undefined;
  }

  /** Filtros por defecto: todos los mods explícitos emparejados, con mínimo = valor × (1 − tolerancia). */
  filtros(item: Item, tolerancia: number): Filtro[] {
    return item.mods.map((mod) => {
      const m = this.emparejar(mod, item.clase);
      const v = valorMod(mod);
      // Con un mod invertido ("reduced" buscado como "increased") no se pone mínimo.
      const min = m && m.signo === 1 && v !== undefined ? Math.floor(v * (1 - tolerancia)) : undefined;
      return {
        mod,
        statId: m?.stat.id,
        statTexto: m?.stat.text,
        min,
        activo: !!m && (mod.tipo === 'explicit' || mod.tipo === 'fractured' || mod.tipo === 'desecrated'),
      };
    });
  }

  consulta(item: Item, filtros: Filtro[], opciones: { estado: string; mismaBase: boolean }) {
    const categoria = CATEGORIAS[item.clase];
    const query: Record<string, unknown> = {
      status: { option: opciones.estado },
      stats: [{
        type: 'and',
        filters: filtros.filter((f) => f.activo && f.statId).map((f) => ({
          id: f.statId,
          ...(f.min !== undefined ? { value: { min: f.min } } : {}),
          disabled: false,
        })),
      }],
      filters: {
        type_filters: {
          filters: {
            ...(item.rareza === 'Unique' ? {} : { rarity: { option: 'nonunique' } }),
            ...(categoria && !(opciones.mismaBase && item.base) ? { category: { option: categoria } } : {}),
          },
        },
      },
    };
    if (item.rareza === 'Unique') {
      query.name = item.nombre;
      if (item.base) query.type = item.base;
    } else if (item.base && (opciones.mismaBase || !categoria)) {
      query.type = item.base;
    }
    return { query, sort: { price: 'asc' } };
  }

  enlaceWeb(consulta: unknown): string {
    return `${WEB}/${encodeURIComponent(this.liga)}?q=${encodeURIComponent(JSON.stringify(consulta))}`;
  }

  async buscar(consulta: unknown, cuantas = 10): Promise<ResultadoTrade> {
    const r = await this.http('POST', `${API}/search/poe2/${encodeURIComponent(this.liga)}`, consulta);
    if (r.estado !== 200) throw new Error(mensajeError('búsqueda', r.estado, r.cuerpo));
    const { id, result = [], total = 0 } = r.cuerpo as { id: string; result?: string[]; total?: number };
    const enlace = `${WEB}/${encodeURIComponent(this.liga)}/${id}`;
    if (result.length === 0) return { total, ofertas: [], enlace };

    const f = await this.http('GET', `${API}/fetch/${result.slice(0, cuantas).join(',')}?query=${id}`);
    if (f.estado !== 200) throw new Error(mensajeError('detalle', f.estado, f.cuerpo));
    type Resultado = { listing?: { price?: { amount: number; currency: string }; account?: { name?: string }; indexed?: string } };
    const ofertas: Oferta[] = [];
    for (const x of ((f.cuerpo as { result?: Resultado[] }).result ?? [])) {
      const p = x?.listing?.price;
      if (!p) continue;
      ofertas.push({ cantidad: p.amount, divisa: p.currency, vendedor: x.listing?.account?.name, hace: x.listing?.indexed });
    }
    return { total, ofertas, enlace };
  }
}

function mensajeError(paso: string, estado: number, cuerpo: unknown): string {
  const msg = (cuerpo as { error?: { message?: string } })?.error?.message;
  if (estado === 429) return `Trade: demasiadas peticiones, espera un poco (${msg ?? 'límite de GGG'})`;
  return `Trade (${paso}): HTTP ${estado}${msg ? ` · ${msg}` : ''}`;
}
