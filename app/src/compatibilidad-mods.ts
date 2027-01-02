// Filtrado de mods del trade por compatibilidad con el ítem seleccionado (base, clase, sockets y mods propios).
// Garantiza que el buscador muestre solo mods que realmente pueden existir en esa pieza, sin ocultar los que ya lleva.
import { lineasCompatiblesDeBase, lineasCompatiblesDeClase } from './bases';
import { plantillaMod, type Mod } from './item';
import { admiteSockets } from './propiedades';
import { pseudosCompatibles } from './pseudo';
import type { EntradaCatalogoStat } from './trade';

export interface ContextoCompatibilidadMod {
  base?: string;
  clase?: string;
  /** Líneas del pool de afijos normales (pool + esencias + sangre). */
  lineasPool?: readonly string[];
  /** Líneas de mods profanados (Abyss / Desecrated). */
  lineasAbyss?: readonly string[];
  /** Líneas de implícitos conocidos de la base o clase. */
  lineasImplicitos?: readonly string[];
  /** True si la pieza admite sockets de runas/núcleos (augment). */
  admiteSockets?: boolean;
  /** Mods ya presentes en el ítem (para nunca ocultar mods de únicos o parches nuevos). */
  modsPropios?: readonly Pick<Mod, 'texto' | 'tipo'>[];
}

export interface ResultadoCompatibilidad {
  compatibles: EntradaCatalogoStat[];
  /** True si se aplicó filtrado por base o clase; false si no había datos del ítem y se muestran todos. */
  filtrado: boolean;
}

const CLASES_CON_SOCKETS = /^(?:Body Armours|Helmets|Gloves|Boots|Shields|Bucklers|Foci|Bows|Crossbows|Wands|Staves|Quarterstaves|Sceptres|One Hand Maces|Two Hand Maces|Spears|Flails|Talismans|Traps|One Hand Swords|Two Hand Swords|One Hand Axes|Two Hand Axes|Daggers|Claws)$/i;

/** Normaliza una línea de mod quitando rangos, números y signos para cruzar PoB2 con stats del trade2. */
export const claveCompatibilidadMod = (t: string): string =>
  plantillaMod(t.replace(/\(-?[\d.]+-(-?[\d.]+)\)/g, '$1'))
    .replace(/[+-]#/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

function agregarClaves(destino: Set<string>, lineas: readonly string[] | undefined): void {
  if (!lineas) return;
  for (const l of lineas) {
    for (const parte of l.split('\n')) {
      const c = claveCompatibilidadMod(parte);
      if (c) destino.add(c);
    }
  }
}

function coincideClave(claves: ReadonlySet<string>, texto: string): boolean {
  const c = claveCompatibilidadMod(texto);
  if (claves.has(c)) return true;
  if (c.includes(' increased ') && claves.has(c.replace(' increased ', ' reduced '))) return true;
  if (c.includes(' reduced ') && claves.has(c.replace(' reduced ', ' increased '))) return true;
  if (c.includes(' more ') && claves.has(c.replace(' more ', ' less '))) return true;
  if (c.includes(' less ') && claves.has(c.replace(' less ', ' more '))) return true;
  // Mods multilínea del trade: basta con que todas sus líneas existan en el pool.
  if (texto.includes('\n')) {
    const partes = texto.split('\n').map(claveCompatibilidadMod).filter(Boolean);
    return partes.length > 0 && partes.every((p) => claves.has(p));
  }
  return false;
}

/**
 * Filtra el catálogo tipado del trade a los stats compatibles con el ítem seleccionado.
 * - `explicit` / `fractured` / `crafted`: pool de la base (o unión de la clase) + mods propios.
 * - `desecrated`: pool de Abyss + pool normal + mods propios.
 * - `implicit`: implícitos de la base/clase + mods propios.
 * - `enchant`: `Allocates ...` en Amulets + enchants presentes en el ítem.
 * - `augment`: solo si la pieza admite sockets (o ya lleva runas).
 * - `pseudo`: `pseudosCompatibles` calculado con el pool + implícitos + mods propios.
 * - `sanctum`: solo en Relics.
 */
export function filtrarCatalogoCompatible(
  catalogo: readonly EntradaCatalogoStat[],
  ctx: ContextoCompatibilidadMod,
): ResultadoCompatibilidad {
  const tienePool = Boolean(ctx.lineasPool?.length || ctx.lineasAbyss?.length || ctx.lineasImplicitos?.length);
  const esReliquia = ctx.clase === 'Relics';
  const esAmuleto = ctx.clase === 'Amulets';

  if (!tienePool && !ctx.clase) {
    return { compatibles: [...catalogo], filtrado: false };
  }

  const clavesPool = new Set<string>();
  const clavesAbyss = new Set<string>();
  const clavesImplicitos = new Set<string>();
  const clavesPropios = new Set<string>();

  agregarClaves(clavesPool, ctx.lineasPool);
  agregarClaves(clavesAbyss, ctx.lineasAbyss);
  agregarClaves(clavesImplicitos, ctx.lineasImplicitos);

  const lineasParaPseudo: string[] = [
    ...(ctx.lineasPool ?? []),
    ...(ctx.lineasImplicitos ?? []),
  ];

  let tieneRunaPropia = false;
  for (const m of ctx.modsPropios ?? []) {
    const c = claveCompatibilidadMod(m.texto);
    if (!c) continue;
    clavesPropios.add(c);
    lineasParaPseudo.push(m.texto);
    if (m.tipo === 'implicit') clavesImplicitos.add(c);
    if (m.tipo === 'rune') tieneRunaPropia = true;
  }

  const puedeSockets = ctx.admiteSockets ?? (tieneRunaPropia || Boolean(ctx.clase && CLASES_CON_SOCKETS.test(ctx.clase)));

  const textosPseudo = catalogo.filter((e) => e.tipo === 'pseudo').map((e) => e.texto);
  const pseudosPermitidos = new Set(pseudosCompatibles(textosPseudo, lineasParaPseudo));

  const compatibles = catalogo.filter((e) => {
    if (coincideClave(clavesPropios, e.texto)) return true;

    switch (e.tipo) {
      case 'pseudo':
        return pseudosPermitidos.has(e.texto);
      case 'explicit':
      case 'fractured':
      case 'crafted':
        return tienePool ? coincideClave(clavesPool, e.texto) : true;
      case 'desecrated':
        return tienePool ? (coincideClave(clavesAbyss, e.texto) || coincideClave(clavesPool, e.texto)) : true;
      case 'implicit':
        return clavesImplicitos.size > 0 ? coincideClave(clavesImplicitos, e.texto) : false;
      case 'enchant':
        if (esAmuleto && /^Allocates\b/i.test(e.texto)) return true;
        return false;
      case 'augment':
        return puedeSockets;
      case 'sanctum':
        return esReliquia;
      default:
        return !tienePool;
    }
  });

  return { compatibles, filtrado: true };
}

/**
 * Carga el contexto de compatibilidad para un ítem o hueco:
 * 1) Base exacta en `datos-bases.json`, 2) Unión de todas las bases de su clase, 3) Solo clase/mods propios.
 */
export async function cargarContextoCompatibilidad(item: {
  base?: string;
  clase?: string;
  texto?: string;
  mods?: readonly Pick<Mod, 'texto' | 'tipo'>[];
}): Promise<ContextoCompatibilidadMod> {
  const lineas = (item.base ? await lineasCompatiblesDeBase(item.base).catch(() => undefined) : undefined)
    ?? (item.clase ? await lineasCompatiblesDeClase(item.clase).catch(() => undefined) : undefined);

  const sockets = item.texto ? admiteSockets(item.texto) : (item.clase ? CLASES_CON_SOCKETS.test(item.clase) : undefined);

  return {
    base: item.base,
    clase: item.clase,
    lineasPool: lineas?.pool,
    lineasAbyss: lineas?.abyss,
    lineasImplicitos: lineas?.implicitos,
    admiteSockets: sockets,
    modsPropios: item.mods,
  };
}
