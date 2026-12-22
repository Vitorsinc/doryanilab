// Cruza los materiales que pide un crafteo con las pestañas del stash leídas por captura.
import pestanas from '../src-tauri/datos/stash/pestanas.json';
import { nombreDeCasilla, type CapturasLiga, type NombresStash } from './stash-capturas';

export interface Existencia {
  /** Unidades vistas en todas las pestañas leídas. */
  cantidad: number;
  /** El juego abrevia las pilas grandes («19K»). */
  aproximada: boolean;
  /** Puede haber más: hay huecos sin cantidad legible, tapados o sin confirmar. */
  dudosa: boolean;
  /** Pestaña donde se guarda y que aún no se ha leído. */
  sinLeer?: string;
  /** No tiene hueco fijo en las pestañas que lee la app: solo se conoce si se ha visto en un hueco libre. */
  sinHueco?: boolean;
  /** Fecha de la lectura más antigua que se ha usado. */
  fecha?: string;
}

export type Existencias = (material: string) => Existencia;

/** Huecos reservados a cada objeto, por nombre en minúsculas. */
const HUECOS = new Map<string, Array<{ pestana: string; nombre: string; id: string }>>();
for (const p of pestanas) {
  for (const [x, y, , , objeto] of p.huecos) {
    if (typeof objeto !== 'string') continue;
    const clave = objeto.toLowerCase();
    HUECOS.set(clave, [...(HUECOS.get(clave) ?? []), { pestana: p.id, nombre: p.nombre, id: `${x},${y}` }]);
  }
}

export function existenciasDe(capturas: CapturasLiga, nombres: NombresStash): Existencias {
  // Un hueco cuyo objeto no está confirmado cuenta como duda del que se supone que es.
  const vistas = new Map<string, Existencia>();
  for (const [pestana, captura] of Object.entries(capturas)) {
    for (const c of captura.casillas) {
      const nombre = nombreDeCasilla(pestana, c, nombres);
      const clave = (nombre ?? c.objeto)?.toLowerCase();
      if (!clave) continue;
      const e = vistas.get(clave) ?? { cantidad: 0, aproximada: false, dudosa: false };
      if (nombre && c.cantidad !== null) {
        e.cantidad += c.cantidad;
        e.aproximada ||= c.aproximada;
      } else {
        e.dudosa = true;
      }
      if (!e.fecha || captura.fecha < e.fecha) e.fecha = captura.fecha;
      vistas.set(clave, e);
    }
  }
  return (material) => {
    const clave = material.toLowerCase();
    const e: Existencia = { ...(vistas.get(clave) ?? { cantidad: 0, aproximada: false, dudosa: false }) };
    for (const h of HUECOS.get(clave) ?? []) {
      const captura = capturas[h.pestana];
      if (!captura) {
        e.sinLeer ??= h.nombre;
        continue;
      }
      if (captura.tapadas?.includes(h.id)) e.dudosa = true;
      if (!e.fecha || captura.fecha < e.fecha) e.fecha = captura.fecha;
    }
    if (!HUECOS.has(clave)) e.sinHueco = e.dudosa = true;
    return e;
  };
}

export interface MaterialPlan {
  tienes: Existencia;
  /** Lo que hay que comprar contando solo lo que se ha visto. */
  falta: number;
  /** Se sabe seguro: ni falta leer su pestaña ni hay huecos dudosos, o ya hay bastante. */
  seguro: boolean;
}

export function materialDelPlan(moneda: string, necesarios: number, existencias: Existencias): MaterialPlan {
  const tienes = existencias(moneda);
  const falta = Math.max(0, necesarios - tienes.cantidad);
  return { tienes, falta, seguro: falta === 0 || (!tienes.sinLeer && !tienes.dudosa) };
}
