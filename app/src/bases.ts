// Elegir una base en Crafteo sin copiar un item: clase del juego, texto equivalente a un item Normal y las
// bases, mods y esencias incluidos en la app (datos-bases.json, de herramientas/generar-bases.py).
import type { EsenciaPob, ModPob, RespuestaModsPob } from './crafteo';
import type { Item } from './item';
import type { Oferta } from './trade';
import { conRango101 } from './parche';
import { partirImplicito } from './variantes';

/** Base tal como la da PoB2 (orden «bases» del trabajador). */
export interface BasePob {
  nombre: string;
  tipo: string;
  subtipo?: string;
  /** Nivel de personaje que pide, para ordenar. */
  nivel?: number;
  /** Propiedades base (daño físico, crítico, APS, armadura, evasión, ES, bloqueo). */
  props?: string[];
  /** Mod implícito de la base, si tiene. */
  implicito?: string;
}

const CLASES: Record<string, string> = {
  Amulet: 'Amulets', Belt: 'Belts', 'Body Armour': 'Body Armours', Boots: 'Boots', Bow: 'Bows', Claw: 'Claws',
  Crossbow: 'Crossbows', Dagger: 'Daggers', Flail: 'Flails', Focus: 'Foci', Gloves: 'Gloves', Helmet: 'Helmets',
  Jewel: 'Jewels',
  'One Hand Axe': 'One Hand Axes', 'One Hand Mace': 'One Hand Maces', 'One Hand Sword': 'One Hand Swords',
  Quiver: 'Quivers', Ring: 'Rings', Sceptre: 'Sceptres', Shield: 'Shields', Spear: 'Spears', Staff: 'Staves',
  Talisman: 'Talismans', Trap: 'Traps', 'Two Hand Axe': 'Two Hand Axes', 'Two Hand Mace': 'Two Hand Maces',
  'Two Hand Sword': 'Two Hand Swords', Wand: 'Wands',
  // Desde PoB2 0.28; antes eran «Shield» y «Staff» con subtipo.
  Targe: 'Shields', 'Crest Shield': 'Shields', 'Tower Shield': 'Shields', Buckler: 'Bucklers', Quarterstaff: 'Quarterstaves',
};

/** Clases que Craft sabe craftear: las de las bases incluidas. Frascos, amuletos de Charm, waystones o reliquias no están. */
export const CLASES_CRAFTEABLES: ReadonlySet<string> = new Set(Object.values(CLASES));

/** Clase del item en el juego, o undefined si la base no se puede craftear aquí. */
export function claseDeBase(b: Pick<BasePob, 'tipo' | 'subtipo'>): string | undefined {
  if (b.tipo === 'Staff' && b.subtipo === 'Warstaff') return 'Quarterstaves';
  if (b.tipo === 'Shield' && b.subtipo === 'Evasion') return 'Bucklers';
  return CLASES[b.tipo];
}

let cacheNombres: Promise<ReadonlySet<string>> | undefined;
/** Nombres de las bases que se pueden craftear aquí, para mirar muchas ofertas seguidas. */
export const nombresCrafteables = (): Promise<ReadonlySet<string>> => (cacheNombres ??= datos()
  .then((d) => new Set(d.bases.filter(claseDeBase).map((b) => b.nombre)))
  .catch((e) => {
    cacheNombres = undefined;
    throw e;
  }));

/** Clase del item en el juego a partir del nombre de su base. */
export async function claseDeNombre(base: string): Promise<string | undefined> {
  const b = (await datos()).bases.find((x) => x.nombre === base);
  return b && claseDeBase(b);
}

/** Lo que copiaría el juego de un item Normal de esa base. */
export function textoDeBase(clase: string, base: string, nivelItem: number): string {
  return `Item Class: ${clase}\nRarity: Normal\n${base}\n--------\nItem Level: ${nivelItem}\n`;
}

/** El texto de una oferta del trade como si se hubiera copiado en el juego, o undefined si no se conoce su base. */
export async function textoCopiado(o: Pick<Oferta, 'textoJuego' | 'baseItem'>): Promise<string | undefined> {
  const b = o.textoJuego ? (await datos()).bases.find((x) => x.nombre === o.baseItem) : undefined;
  const clase = b && claseDeBase(b);
  return clase && `Item Class: ${clase}\n${o.textoJuego}`;
}

interface DatosBases {
  /** Versión y fecha de PoB2 de la que salieron los datos. */
  version: string;
  mods: ModPob[];
  pools: number[][];
  esencias: Array<Array<[nombre: string, nivel: number, mod: number]>>;
  /** Listas de mods exclusivos de los huesos de Abyss y de los Bloodmarks. */
  abyss: number[][];
  sangre: number[][];
  bases: Array<BasePob & { tags: string[]; pool: number; esencias: number; abyss: number; sangre: number }>;
}

// Aparte del resto del código: son cientos de KB que solo hacen falta al elegir una base.
let cacheDatos: Promise<DatosBases> | undefined;
const datos = (): Promise<DatosBases> => (cacheDatos ??= import('./datos-bases.json').then((m) => m.default as unknown as DatosBases).catch((e) => {
  cacheDatos = undefined;
  throw e;
}));

export const versionDatos = async (): Promise<string> => (await datos()).version;

export async function listarBasesIncluidas(): Promise<BasePob[]> {
  return (await datos()).bases;
}

export async function propiedadesDeBase(nombre: string): Promise<Pick<BasePob, 'props' | 'implicito'> | undefined> {
  const b = (await datos()).bases.find((x) => x.nombre === nombre);
  return b && (b.props?.length || b.implicito) ? { props: b.props, implicito: b.implicito } : undefined;
}

let cachePoolsPozo: Array<Pick<RespuestaModsPob, 'pool' | 'abyss'>> | undefined;

/** Una copia de cada combinación única (pool, abyss) incluida en la app, para reconocer el Well of Souls sin ver la base. */
export async function poolsUnicosDelPozo(): Promise<Array<Pick<RespuestaModsPob, 'pool' | 'abyss'>>> {
  if (cachePoolsPozo) return cachePoolsPozo;
  const d = await datos();
  const vistos = new Set<string>();
  const salida: Array<Pick<RespuestaModsPob, 'pool' | 'abyss'>> = [];
  for (const b of d.bases) {
    const clave = `${b.pool}|${b.abyss}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    salida.push({
      pool: d.pools[b.pool].map((i) => d.mods[i]),
      abyss: d.abyss[b.abyss].map((i) => d.mods[i]),
    });
  }
  cachePoolsPozo = salida;
  return salida;
}

interface DatosPesos {
  /** Versión del juego de los pesos. */
  version: string;
  fecha: string;
  /** Peso habitual de cada mod. */
  mods: Record<string, number>;
  /** Los que pesan distinto en una clase (0 = desconocido) y si poe2db publica los pesos de esa clase. */
  clases: Array<{ nombre: string; propia: boolean; mods: Record<string, number> }>;
  bases: Record<string, number>;
}

/**
 * Pone a cada mod el peso que publica poe2db para esa base (`datos-pesos.json`, de herramientas/lazypoe2.py); PoB2 solo dice
 * si puede salir. A los que no lo tienen se les da la mediana de los demás, y sin ninguno conocido (joyas) pesan igual.
 */
async function conPesos(base: string, pool: ModPob[]): Promise<Pick<RespuestaModsPob, 'pool' | 'pesos'>> {
  const d = (await import('./datos-pesos.json')).default as unknown as DatosPesos;
  const clase = d.clases[d.bases[base]];
  const pesoDe = (m: ModPob): number => clase?.mods[m.id] ?? d.mods[m.id] ?? 0;
  const salen = pool.filter((m) => m.peso > 0);
  const conocidos = salen.map(pesoDe).filter((p) => p > 0).sort((a, b) => a - b);
  if (!conocidos.length) return { pool, pesos: 'ninguno' };
  const mediana = conocidos[Math.floor(conocidos.length / 2)];
  return {
    pool: pool.map((m) => (m.peso > 0 ? { ...m, peso: pesoDe(m) || mediana } : m)),
    pesos: clase?.propia && conocidos.length === salen.length ? 'poe2db' : 'parcial',
  };
}

/** Lo mismo que respondería PoB2 para esa base, o undefined si no está incluida. */
export async function modsDeBase(item: Pick<Item, 'base' | 'nivelItem' | 'rareza'>): Promise<RespuestaModsPob | undefined> {
  const d = await datos();
  const b = d.bases.find((x) => x.nombre === item.base);
  if (!b) return undefined;
  const esencias: EsenciaPob[] = d.esencias[b.esencias].map(([nombre, nivel, mod]) => ({ nombre, nivel, mod: d.mods[mod] }));
  return {
    base: b.nombre, tipo: b.tipo, subtipo: b.subtipo, rareza: item.rareza, nivelItem: item.nivelItem ?? 82,
    tags: b.tags, ...(await conPesos(b.nombre, d.pools[b.pool].map((i) => d.mods[i]))), esencias,
    abyss: d.abyss[b.abyss].map((i) => d.mods[i]), sangre: d.sangre[b.sangre].map((i) => d.mods[i]),
  };
}

export interface LineasCompatibilidad {
  pool: string[];
  abyss: string[];
  implicitos: string[];
}

const cacheClaseLineas = new Map<string, LineasCompatibilidad>();

/** Líneas de mods compatibles (pool + esencias + sangre, abyss e implícitos) para una base concreta. */
export async function lineasCompatiblesDeBase(base: string): Promise<LineasCompatibilidad | undefined> {
  const d = await datos();
  const b = d.bases.find((x) => x.nombre === base);
  if (!b) return undefined;
  const pool = [
    ...d.pools[b.pool].flatMap((i) => d.mods[i].lineas),
    ...d.esencias[b.esencias].flatMap(([, , mod]) => d.mods[mod].lineas),
    ...d.sangre[b.sangre].flatMap((i) => d.mods[i].lineas),
  ];
  const abyss = d.abyss[b.abyss].flatMap((i) => d.mods[i].lineas);
  const { fijos, variantes } = partirImplicito(b.implicito);
  const implicitos = [...fijos, ...variantes];
  return { pool, abyss, implicitos };
}

/** Unión cacheada de líneas compatibles para todas las bases de una clase (fallback cuando no se conoce la base). */
export async function lineasCompatiblesDeClase(clase: string): Promise<LineasCompatibilidad | undefined> {
  const cached = cacheClaseLineas.get(clase);
  if (cached) return cached;
  const d = await datos();
  const bases = d.bases.filter((b) => claseDeBase(b) === clase);
  if (!bases.length) return undefined;
  const pool = new Set<string>();
  const abyss = new Set<string>();
  const implicitos = new Set<string>();
  const poolsVistos = new Set<number>();
  const esenciasVistas = new Set<number>();
  const sangreVistos = new Set<number>();
  const abyssVistos = new Set<number>();
  for (const b of bases) {
    if (!poolsVistos.has(b.pool)) {
      poolsVistos.add(b.pool);
      for (const i of d.pools[b.pool]) for (const l of d.mods[i].lineas) pool.add(l);
    }
    if (!esenciasVistas.has(b.esencias)) {
      esenciasVistas.add(b.esencias);
      for (const [, , mod] of d.esencias[b.esencias]) for (const l of d.mods[mod].lineas) pool.add(l);
    }
    if (!sangreVistos.has(b.sangre)) {
      sangreVistos.add(b.sangre);
      for (const i of d.sangre[b.sangre]) for (const l of d.mods[i].lineas) pool.add(l);
    }
    if (!abyssVistos.has(b.abyss)) {
      abyssVistos.add(b.abyss);
      for (const i of d.abyss[b.abyss]) for (const l of d.mods[i].lineas) abyss.add(l);
    }
    const { fijos, variantes } = partirImplicito(b.implicito);
    for (const l of [...fijos, ...variantes]) implicitos.add(l);
  }
  const res: LineasCompatibilidad = { pool: [...pool], abyss: [...abyss], implicitos: [...implicitos] };
  cacheClaseLineas.set(clase, res);
  return res;
}

/** Añade a la respuesta de PoB2 lo que no da y va incluido en la app: pesos, aleaciones, líquidos y mods de Abyss. */
export async function conMateriales(r: RespuestaModsPob): Promise<RespuestaModsPob> {
  const pool = r.pool.map(conRango101);
  const propios = await modsDeBase({ base: r.base, nivelItem: r.nivelItem, rareza: r.rareza as Item['rareza'] }).catch(() => undefined);
  const pesos = await conPesos(r.base, pool).catch(() => undefined);
  return { ...r, pool, ...pesos, ...(propios ? { esencias: propios.esencias, abyss: propios.abyss, sangre: propios.sangre } : {}) };
}
