// Fuente de la interfaz, común al overlay y a la ventana principal (se guarda en localStorage y
// la otra ventana la recibe por el evento «storage»). Las fuentes van empaquetadas (@fontsource): sin red.
import { tx } from './i18n';
import './fuentes.css';

export const FUENTES = [
  { id: 'clasica', nombre: tx('Clásica PoE (Alegreya)') },
  { id: 'inter', nombre: tx('Nítida (Inter)') },
  { id: 'exo', nombre: tx('Estilo Awakened / Exiled Exchange (Exo 2)') },
  { id: 'source', nombre: tx('Sencilla (Source Sans 3)') },
  { id: 'sistema', nombre: tx('Sistema (Segoe UI)') },
] as const;

export type IdFuente = (typeof FUENTES)[number]['id'];

export const CLAVE_FUENTE = 'onmypath.fuente';
export const FUENTE_POR_DEFECTO: IdFuente = 'exo';

export function esFuente(v: unknown): v is IdFuente {
  return FUENTES.some((f) => f.id === v);
}

export function leerFuente(almacen: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): IdFuente {
  try {
    const v = almacen?.getItem(CLAVE_FUENTE);
    return esFuente(v) ? v : FUENTE_POR_DEFECTO;
  } catch {
    return FUENTE_POR_DEFECTO;
  }
}

export function aplicarFuente(id: IdFuente): void {
  document.documentElement.dataset.fuente = id;
}

export function guardarFuente(id: IdFuente): void {
  try {
    localStorage.setItem(CLAVE_FUENTE, id);
  } catch {
    /* sin almacenamiento: solo se aplica en esta ventana */
  }
  aplicarFuente(id);
}

/** Aplica la fuente guardada y sigue los cambios hechos desde la otra ventana. */
export function iniciarFuente(alCambiar?: (id: IdFuente) => void): void {
  aplicarFuente(leerFuente());
  window.addEventListener('storage', (ev) => {
    if (ev.key !== CLAVE_FUENTE) return;
    const id = esFuente(ev.newValue) ? ev.newValue : FUENTE_POR_DEFECTO;
    aplicarFuente(id);
    alCambiar?.(id);
  });
}
