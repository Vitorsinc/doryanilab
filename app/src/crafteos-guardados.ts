// Crafteos guardados con nombre: el plan del planificador, para volver a abrirlo sin tener el item.
import { validarPlan, type PlanGuardado } from './planificador';

export interface CrafteoGuardado { nombre: string; nivel: number; plan: PlanGuardado }

export const CLAVE_CRAFTEOS = 'onmypath.crafteos';
export const MAX_NOMBRE = 60;
const NIVEL = 82;

const limpiarNombre = (s: unknown): string => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NOMBRE);
const mismo = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
const porNombre = (a: CrafteoGuardado, b: CrafteoGuardado): number => a.nombre.localeCompare(b.nombre);

export function leerCrafteos(storage: Pick<Storage, 'getItem'> = localStorage): CrafteoGuardado[] {
  try {
    const lista: unknown = JSON.parse(storage.getItem(CLAVE_CRAFTEOS) ?? '[]');
    if (!Array.isArray(lista)) return [];
    return lista.flatMap((c: Partial<CrafteoGuardado> | null) => {
      const plan = validarPlan(c?.plan);
      const nombre = limpiarNombre(c?.nombre);
      return plan?.objetivos.length && nombre ? [{ nombre, nivel: Number(c!.nivel) || NIVEL, plan }] : [];
    });
  } catch {
    return [];
  }
}

const escribir = (lista: CrafteoGuardado[], storage: Pick<Storage, 'setItem'>): void =>
  storage.setItem(CLAVE_CRAFTEOS, JSON.stringify([...lista].sort(porNombre)));

/** Guarda el plan con ese nombre; si ya había uno que se llama igual, lo sustituye. Devuelve si se ha guardado. */
export function guardarCrafteo(nombre: string, plan: PlanGuardado, nivel = NIVEL, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): boolean {
  const limpio = limpiarNombre(nombre);
  if (!limpio || !plan.objetivos.length) return false;
  escribir([...leerCrafteos(storage).filter((c) => !mismo(c.nombre, limpio)), { nombre: limpio, nivel, plan }], storage);
  return true;
}

/** false si el nombre está vacío o lo tiene otro: cambiar un nombre nunca borra un crafteo. */
export function renombrarCrafteo(antes: string, ahora: string, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): boolean {
  const limpio = limpiarNombre(ahora);
  const lista = leerCrafteos(storage);
  if (!limpio || lista.some((c) => c.nombre !== antes && mismo(c.nombre, limpio))) return false;
  escribir(lista.map((c) => (c.nombre === antes ? { ...c, nombre: limpio } : c)), storage);
  return true;
}

export function borrarCrafteo(nombre: string, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): void {
  escribir(leerCrafteos(storage).filter((c) => c.nombre !== nombre), storage);
}
