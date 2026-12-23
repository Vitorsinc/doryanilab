// Arte de Path of Exile 2 (© Grinding Gear Games) incluido en la app, en src/arte-poe: marcos de título y
// separadores por rareza e ilustraciones de clase. No hace falta tener Path of Building 2 instalado.
import type { Rareza } from './item';

export type RarezaArte = 'white' | 'magic' | 'rare' | 'unique' | 'gem' | 'foil';

export type ClasePoe2 =
  | 'druid'
  | 'duelist'
  | 'huntress'
  | 'mercenary'
  | 'monk'
  | 'ranger'
  | 'shadow'
  | 'sorceress'
  | 'warrior'
  | 'witch';

export const RAREZAS_ARTE: readonly RarezaArte[] = ['white', 'magic', 'rare', 'unique', 'gem', 'foil'];

const CLASES_BASE: ReadonlySet<string> = new Set<ClasePoe2>([
  'druid',
  'duelist',
  'huntress',
  'mercenary',
  'monk',
  'ranger',
  'shadow',
  'sorceress',
  'warrior',
  'witch',
]);

const ASCENDENCIA_A_CLASE: Readonly<Record<string, ClasePoe2>> = {
  deadeye: 'ranger',
  pathfinder: 'ranger',
  titan: 'warrior',
  warbringer: 'warrior',
  'master at arms': 'duelist',
  knight: 'duelist',
  assassin: 'shadow',
  infiltrator: 'shadow',
  'smith of kitava': 'warrior',
  stormweaver: 'sorceress',
  chronomancer: 'sorceress',
  'disciple of varashta': 'sorceress',
  invoker: 'monk',
  'martial artist': 'monk',
  'acolyte of chayula': 'monk',
  witchhunter: 'mercenary',
  'gemling legionnaire': 'mercenary',
  tactician: 'mercenary',
  infernalist: 'witch',
  'blood mage': 'witch',
  lich: 'witch',
  'abyssal lich': 'witch',
  amazon: 'huntress',
  'spirit walker': 'huntress',
  ritualist: 'huntress',
  oracle: 'druid',
  shaman: 'druid',
};

// Los marcos y separadores de rareza (24 PNG pequeños, ~155 KB en total) van incrustados como data: URI
// para que no dependan de peticiones HTTP ni del fallo de `?import` en Vite 8 con HMR (overlay y app).
const marcos = import.meta.glob<string>('./arte-poe/items*.png', { eager: true, query: '?inline', import: 'default' });
const fondos = import.meta.glob<string>('./arte-poe/background*.webp', { eager: true, query: '?url', import: 'default' });

/** Quita el parámetro `?import` que Vite 8 puede dejar en desarrollo en URLs de `import.meta.glob`. */
export function limpiarUrlArte(url: string): string {
  if (url.startsWith('data:')) return url;
  return url.replace(/([?&])import(?=&|$)/, '$1').replace(/\?&/, '?').replace(/&{2,}/g, '&').replace(/[?&]$/, '');
}

const ARTE: ReadonlyMap<string, string> = new Map(
  [...Object.entries(marcos), ...Object.entries(fondos)].map(([ruta, url]) => [
    ruta.replace(/^.*\/|\.\w+$/g, ''),
    limpiarUrlArte(url),
  ]),
);

/** URL de una imagen incluida, por su nombre sin extensión; `null` si no existe. */
export function urlArte(nombre: string): string | null {
  return ARTE.get(nombre) ?? null;
}

/** Convierte una rareza del parser (o de CSS) al nombre de sus imágenes. */
export function rarezaDeArte(rareza: Rareza | string): RarezaArte {
  switch (String(rareza).toLowerCase()) {
    case 'magic':
      return 'magic';
    case 'rare':
      return 'rare';
    case 'unique':
      return 'unique';
    case 'gem':
      return 'gem';
    case 'foil':
      return 'foil';
    case 'normal':
    case 'currency':
    case 'otra':
    default:
      return 'white';
  }
}

/** Pone los marcos y separadores de cada rareza como variables CSS y activa `.arte-item` en `<html>`. */
export function aplicarArteRarezas(): void {
  const root = document.documentElement;
  for (const r of RAREZAS_ARTE) {
    root.style.setProperty(`--hdr-${r}-l`, `url("${urlArte(`itemsheader${r}left`)}")`);
    root.style.setProperty(`--hdr-${r}-m`, `url("${urlArte(`itemsheader${r}middle`)}")`);
    root.style.setProperty(`--hdr-${r}-r`, `url("${urlArte(`itemsheader${r}right`)}")`);
    root.style.setProperty(`--sep-${r}`, `url("${urlArte(`itemsseparator${r}`)}")`);
  }
  root.classList.add('arte-item');
}

/** Devuelve la clase base de PoE2 a partir del nombre de una ascendencia o de la propia clase base. */
export function claseDeAscendencia(nombre: string): ClasePoe2 | null {
  const normalizado = nombre.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalizado) return null;
  if (normalizado in ASCENDENCIA_A_CLASE) return ASCENDENCIA_A_CLASE[normalizado];
  if (CLASES_BASE.has(normalizado)) return normalizado as ClasePoe2;
  return null;
}
