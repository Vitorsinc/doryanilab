// Recetas fijas de Craft: pasivas de amuleto con Liquid Emotions (instilling) y mejoras de Runeforging.
// Los datos salen de LazyPoe2 (GPL-3.0) con herramientas/lazypoe2.py: el instilling, del árbol de pasivas que publica GGG;
// el Runeforging, de poe2db.
import type { Item } from './item';

export interface Material { nombre: string; cantidad: number }

export interface Pasiva {
  nombre: string;
  nombreEs: string;
  /** Qué hace, en inglés como en el juego; una línea por efecto. */
  efecto: string;
  /** Las tres emociones en el orden en que se ponen: otro orden da otra pasiva, o ninguna. */
  emociones: string[];
  /** No está en el árbol: solo se consigue así. */
  exclusiva: boolean;
}

export interface RecetaForja {
  base: string;
  /** Nombre del único al que se aplica, o ''. */
  unico: string;
  resultado: string;
  materiales: Material[];
}

export interface Recetas { emociones: string[]; pasivas: Pasiva[]; forja: RecetaForja[] }

type FilaPasiva = [nombre: string, efecto: string, receta: number[], es: string | 0, exclusiva: 0 | 1];
type FilaForja = [base: string, unico: string, resultado: string, materiales: Array<[number, number]>];

// Aparte del resto del código: solo hacen falta al abrir esas pestañas.
export async function cargarRecetas(): Promise<Recetas> {
  const [i, f] = await Promise.all([import('./datos-instilling.json'), import('./datos-runeforging.json')]);
  const { emociones, pasivas } = i.default as unknown as { emociones: string[]; pasivas: FilaPasiva[] };
  const { materiales, recetas } = f.default as unknown as { materiales: string[]; recetas: FilaForja[] };
  return {
    emociones,
    pasivas: pasivas.map(([nombre, efecto, receta, es, exclusiva]) => ({
      nombre, nombreEs: es || nombre, efecto, emociones: receta.map((n) => emociones[n]), exclusiva: exclusiva === 1,
    })),
    forja: recetas.map(([base, unico, resultado, m]) => ({
      base, unico, resultado, materiales: m.map(([n, cantidad]) => ({ nombre: materiales[n], cantidad })),
    })),
  };
}

const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'").trim();

/** Las filas cuyo texto contiene todas las palabras; primero las que las llevan en el nombre. */
function buscar<T>(lista: readonly T[], consulta: string, nombre: (t: T) => string, resto: (t: T) => string): T[] {
  const palabras = norm(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) return [...lista];
  const enNombre: T[] = [];
  const enResto: T[] = [];
  for (const t of lista) {
    const n = norm(nombre(t));
    if (palabras.every((p) => n.includes(p))) enNombre.push(t);
    else {
      const todo = `${n}\n${norm(resto(t))}`;
      if (palabras.every((p) => todo.includes(p))) enResto.push(t);
    }
  }
  return [...enNombre, ...enResto];
}

/** Pasivas por nombre (español o inglés) o efecto, con las emociones elegidas en su sitio ('' = cualquiera). */
export function buscarPasivas(lista: readonly Pasiva[], consulta: string, emociones: readonly string[] = []): Pasiva[] {
  return buscar(lista, consulta, (p) => `${p.nombre}\n${p.nombreEs}`, (p) => p.efecto)
    .filter((p) => emociones.every((e, i) => !e || p.emociones[i] === e));
}

/** Pasivas que dan esas mismas tres emociones puestas en otro orden. */
export function otrosOrdenes(lista: readonly Pasiva[], emociones: readonly string[]): Pasiva[] {
  if (emociones.length !== 3 || emociones.some((e) => !e)) return [];
  const clave = (e: readonly string[]) => [...e].sort().join('|');
  return lista.filter((p) => clave(p.emociones) === clave(emociones) && p.emociones.some((e, i) => e !== emociones[i]));
}

/** Pasivas que ya lleva un amuleto copiado («Allocates Acceleration»). */
export function pasivasDelItem(item: Pick<Item, 'mods'> | null | undefined, lista: readonly Pasiva[]): Pasiva[] {
  return (item?.mods ?? []).flatMap((m) => {
    const nombre = /^Allocates (.+)$/.exec(m.texto)?.[1];
    return nombre ? lista.filter((p) => norm(p.nombre) === norm(nombre)).slice(0, 1) : [];
  });
}

export function buscarForja(lista: readonly RecetaForja[], consulta: string): RecetaForja[] {
  return buscar(lista, consulta, (r) => `${r.base}\n${r.unico}`, (r) => r.resultado);
}

/** Recetas para el item copiado: un único solo admite las suyas, y los demás, las de su base. */
export function forjaDelItem(item: Pick<Item, 'base' | 'nombre' | 'rareza'> | null | undefined, lista: readonly RecetaForja[]): RecetaForja[] {
  if (!item) return [];
  if (item.rareza === 'Unique') return lista.filter((r) => r.unico === item.nombre && (!item.base || r.base === item.base));
  const base = item.base || (item.rareza === 'Normal' || item.rareza === 'Currency' ? item.nombre : '');
  return base ? lista.filter((r) => !r.unico && r.base === base) : [];
}

export function materialesDePasiva(p: Pasiva): Material[] {
  return [...new Set(p.emociones)].map((nombre) => ({ nombre, cantidad: p.emociones.filter((e) => e === nombre).length }));
}

/** Coste en la divisa primaria, o los materiales sin precio: con uno que falte no se da un total. */
export function costeMateriales(materiales: readonly Material[], precio: (nombre: string) => number | undefined): { total?: number; sinPrecio: string[] } {
  let total = 0;
  const sinPrecio: string[] = [];
  for (const m of materiales) {
    const p = precio(m.nombre);
    if (p === undefined) sinPrecio.push(m.nombre);
    else total += p * m.cantidad;
  }
  return sinPrecio.length ? { sinPrecio } : { total, sinPrecio };
}
