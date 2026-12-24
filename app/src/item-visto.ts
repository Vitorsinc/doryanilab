// «Copiar un item»: convierte un item visto (una oferta del trade o un texto pegado) en un plan de crafteo,
// con sus mods como objetivos y partiendo de una base limpia.
import { claseDeBase, listarBasesIncluidas, modsDeBase, textoDeBase } from './bases';
import { afijosDistintos, analizarCrafteo, compilarLineaModPob, maxAfijosPorLado, poolCompleto, type ModPob, type RespuestaModsPob } from './crafteo';
import { tx } from './i18n';
import { leerMod, parsearItem, type Item, type Mod } from './item';
import { MAX_OBJETIVOS, tiersObjetivo, validarPlan, type ObjetivoPlan, type PlanGuardado } from './planificador';
import type { Oferta } from './trade';

export interface ItemVisto {
  nombre: string;
  /** Línea del texto donde está la base; en un mágico, con sus afijos alrededor. */
  lineaBase: string;
  rareza: string;
  nivelItem?: number;
  explicitos: Mod[];
  /** Nombres de los afijos de cada línea («of the Cloud»), si el trade los da: dicen el tier exacto. */
  afijos?: Record<string, string[]>;
  precio?: { cantidad: number; divisa: string };
}

/** Lo que se pasa de una ventana a otra (o de la tabla de ofertas a «Copiar un item»). */
export interface PeticionVisto {
  texto: string;
  afijos?: Record<string, string[]>;
  precio?: { cantidad: number; divisa: string };
}

const NIVEL = 82;
const EXPLICITOS: ReadonlySet<Mod['tipo']> = new Set(['explicit', 'fractured', 'desecrated', 'crafted']);
const MARCAS_FINALES = /^(Corrupted|Twice Corrupted|Mirrored|Sanctified|Split|Unidentified)$/;

/** Una oferta se puede copiar si es un mágico o un raro identificado de una base que Craft conoce. Da igual que esté corrupta: se parte de una limpia. */
export const sePuedeCraftear = (o: Pick<Oferta, 'textoPob' | 'baseCrafteable'>): boolean => Boolean(o.baseCrafteable) && /^Rarity: (RARE|MAGIC)\n/.test(o.textoPob ?? '');

export function peticionDeOferta(o: Oferta): PeticionVisto | undefined {
  if (!sePuedeCraftear(o)) return undefined;
  return { texto: o.textoPob!, ...(o.afijos ? { afijos: o.afijos } : {}), precio: { cantidad: o.cantidad, divisa: o.divisa } };
}

/** Texto de PoB2: «Rarity: RARE», nombre, base, cabeceras, «Implicits: N», N implícitos y los explícitos. */
function leerTextoPob(texto: string): ItemVisto | null {
  const lineas = texto.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter((l) => l && !/^-+$/.test(l));
  const i = lineas.findIndex((l) => /^Rarity:/i.test(l));
  const imp = lineas.findIndex((l) => /^Implicits: \d+$/.test(l));
  if (i < 0 || imp < 0) return null;
  const rareza = lineas[i].replace(/^Rarity:\s*/i, '').toLowerCase().replace(/^./, (c) => c.toUpperCase());
  const titulo: string[] = [];
  for (const l of lineas.slice(i + 1, imp)) {
    if (l.includes(': ')) break;
    titulo.push(l);
  }
  if (!titulo.length) return null;
  const nivel = lineas.map((l) => /^Item Level: (\d+)$/.exec(l)?.[1]).find(Boolean);
  const explicitos = lineas.slice(imp + 1 + Number(lineas[imp].slice(11))).filter((l) => !MARCAS_FINALES.test(l)).flatMap((l) => {
    const mod = leerMod(l.replace(/\{[^}]*\}/g, ''));
    const tipo = (['fractured', 'desecrated', 'crafted'] as const).find((t) => l.includes(`{${t}}`));
    return mod ? [{ ...mod, ...(tipo ? { tipo } : {}) }] : [];
  });
  return { nombre: titulo[0], lineaBase: titulo[Math.min(1, titulo.length - 1)], rareza, explicitos, ...(nivel ? { nivelItem: Number(nivel) } : {}) };
}

/** Lee un item copiado del juego o en el formato de PoB2. null si no es ninguno de los dos. */
export function leerVisto(p: PeticionVisto): ItemVisto | null {
  const extra = { ...(p.afijos ? { afijos: p.afijos } : {}), ...(p.precio ? { precio: p.precio } : {}) };
  const pob = leerTextoPob(p.texto);
  if (pob) return { ...pob, ...extra };
  const item = parsearItem(p.texto);
  if (!item || item.idioma !== 'en') return null;
  const nota = /^Note: ~(?:b\/o|price) (\d+(?:\.\d+)?) ([a-z-]+)$/m.exec(item.texto);
  return {
    nombre: item.nombre, lineaBase: item.base || item.nombre, rareza: item.rareza, nivelItem: item.nivelItem,
    explicitos: item.mods.filter((m) => EXPLICITOS.has(m.tipo)),
    ...(nota ? { precio: { cantidad: Number(nota[1]), divisa: nota[2] } } : {}), ...extra,
  };
}

/** Los mods con esos nombres de afijo que encajan con la línea. Pueden ser dos: el juego suma las estadísticas iguales. */
function porNombre(texto: string, nombres: readonly string[], pool: readonly ModPob[]): ModPob[] {
  return nombres.flatMap((n) => {
    const m = pool.find((x) => x.afijo === n && x.tipo && x.lineas.some((l) => compilarLineaModPob(l).regex.test(texto)));
    return m ? [m] : [];
  });
}

/** Objetivos que reproducen esos mods (cada uno, en su tier o mejor) y las líneas que no se han podido usar. */
export function objetivosDeMods(v: Pick<ItemVisto, 'explicitos' | 'afijos'>, base: Item, mods: RespuestaModsPob): { objetivos: ObjetivoPlan[]; fuera: string[] } {
  const pool = poolCompleto(mods);
  const ilvl = base.nivelItem ?? mods.nivelItem;
  const maxLado = maxAfijosPorLado('Rare', base.clase);
  const objetivos: ObjetivoPlan[] = [];
  const fuera: string[] = [];
  const poner = (m: ModPob | undefined): boolean => {
    if (!m?.tipo) return false;
    const { grupo, tipo } = m;
    if (objetivos.some((o) => o.grupo === grupo && o.tipo === tipo)) return true;
    const tiers = tiersObjetivo(pool, { grupo, tipo }, ilvl);
    const tierMin = tiers.findIndex((t) => t.id === m.id) + 1;
    if (!tierMin || objetivos.length >= MAX_OBJETIVOS || objetivos.filter((o) => o.tipo === tipo).length >= maxLado) return false;
    objetivos.push({ grupo, tipo, tierMin });
    return true;
  };
  const sinNombre: Mod[] = [];
  for (const mod of v.explicitos) {
    const suyos = porNombre(mod.texto, v.afijos?.[mod.texto] ?? [], pool);
    if (!suyos.length) sinNombre.push(mod);
    else if (!suyos.map(poner).every(Boolean)) fuera.push(mod.texto);
  }
  const { emparejados } = analizarCrafteo({ ...base, rareza: 'Rare', mods: sinNombre }, mods);
  for (const e of afijosDistintos(emparejados)) if (!poner(e.modPob)) fuera.push(e.mod.texto);
  return { objetivos, fuera };
}

/** El item que se está copiando: el plan, el texto de la base limpia de la que parte y de dónde salió. */
export interface Copia {
  texto: string;
  plan: PlanGuardado;
  nombre: string;
  /** Lo que pedían por él. */
  precio?: { cantidad: number; divisa: string };
  /** Líneas que no se han podido usar. */
  fuera?: string[];
  /** Con la ruta de menos trabajo: lo que cuenta de más cada orbe, en la divisa primaria (ver `planificar`). */
  esfuerzo?: number;
}

export const CLAVE_COPIA = 'onmypath.copia';

export function leerCopia(storage: Pick<Storage, 'getItem'> = localStorage): Copia | null {
  try {
    const c = JSON.parse(storage.getItem(CLAVE_COPIA) ?? 'null') as Copia | null;
    const plan = validarPlan(c?.plan);
    if (!c || !plan?.objetivos.length || typeof c.texto !== 'string' || typeof c.nombre !== 'string') return null;
    const { precio, fuera, esfuerzo } = c;
    return {
      texto: c.texto, plan, nombre: c.nombre,
      ...(precio && precio.cantidad > 0 && typeof precio.divisa === 'string' ? { precio: { cantidad: precio.cantidad, divisa: precio.divisa } } : {}),
      ...(Array.isArray(fuera) && fuera.length ? { fuera: fuera.filter((x) => typeof x === 'string') } : {}),
      ...(typeof esfuerzo === 'number' && esfuerzo > 0 ? { esfuerzo } : {}),
    };
  } catch {
    return null;
  }
}

export function guardarCopia(c: Copia | null, storage: Pick<Storage, 'setItem' | 'removeItem'> = localStorage): void {
  if (c?.plan.objetivos.length) storage.setItem(CLAVE_COPIA, JSON.stringify(c));
  else storage.removeItem(CLAVE_COPIA);
}

/** El plan para craftear uno igual y el texto de la base limpia de la que parte. */
export async function planDeVisto(p: PeticionVisto, precioBaseEx = 1): Promise<Copia | { error: string }> {
  const v = leerVisto(p);
  if (!v) return { error: tx('No es el texto de un item, o no está en inglés.') };
  if (v.rareza !== 'Rare' && v.rareza !== 'Magic') return { error: tx('Solo se puede craftear uno igual si es mágico o raro.') };
  // La base más larga que aparezca: «Gold Ring» y no «Ring».
  const bases = (await listarBasesIncluidas()).filter((b) => v.lineaBase.includes(b.nombre)).sort((a, b) => b.nombre.length - a.nombre.length);
  const clase = bases[0] && claseDeBase(bases[0]);
  if (!clase) return { error: tx('Esa base no está en los datos de la app.') };
  const texto = textoDeBase(clase, bases[0].nombre, v.nivelItem ?? NIVEL);
  const base = parsearItem(texto)!;
  const { objetivos, fuera } = objetivosDeMods(v, base, (await modsDeBase(base))!);
  if (!objetivos.length) return { error: tx('No se ha reconocido ningún mod de ese item.') };
  return {
    texto,
    plan: { base: base.base, clase, objetivos, precioBaseEx },
    nombre: v.nombre, ...(v.precio ? { precio: v.precio } : {}), ...(fuera.length ? { fuera } : {}),
  };
}
