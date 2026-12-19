// Carga arte local de Path of Exile 2 desde la instalación de Path of Building 2 del usuario
// (vía el comando Tauri `arte_pob2`, nunca redistribuido). Si PoB2 no está instalado o se ejecuta
// fuera de Tauri, todas las funciones degradan de forma silenciosa al estilo CSS por defecto.
import { invoke } from '@tauri-apps/api/core';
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

const RAREZAS_ARTE: readonly RarezaArte[] = ['white', 'magic', 'rare', 'unique', 'gem', 'foil'];
const RAREZAS_ESENCIALES: readonly RarezaArte[] = ['white', 'magic', 'rare', 'unique', 'gem'];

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
  'smith of kitava': 'warrior',
  stormweaver: 'sorceress',
  chronomancer: 'sorceress',
  invoker: 'monk',
  'acolyte of chayula': 'monk',
  witchhunter: 'mercenary',
  'gemling legionnaire': 'mercenary',
  tactician: 'mercenary',
  infernalist: 'witch',
  'blood mage': 'witch',
  lich: 'witch',
  amazon: 'huntress',
  ritualist: 'huntress',
  oracle: 'druid',
  shaman: 'druid',
};

const cacheArte = new Map<string, Promise<string | null>>();

function hayTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** Pide un recurso de arte permitido a PoB2 (con caché en memoria). Devuelve `null` si no hay Tauri o falta. */
export function cargarArte(nombre: string): Promise<string | null> {
  if (!hayTauri()) return Promise.resolve(null);
  const existente = cacheArte.get(nombre);
  if (existente) return existente;
  const promesa = invoke<string | null>('arte_pob2', { nombre })
    .then((res) => (typeof res === 'string' && res.startsWith('data:image/') ? res : null))
    .catch(() => null);
  cacheArte.set(nombre, promesa);
  return promesa;
}

/** Convierte una rareza del parser (o de CSS) al nombre de recurso de arte de PoB2. */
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

/** Carga las 18 piezas de cabecera y 6 separadores de PoB2 como variables CSS y activa `.arte-pob2` en `<html>`. */
export async function aplicarArteRarezas(): Promise<void> {
  if (!hayTauri() || typeof document === 'undefined') return;

  const cargadas = new Set<RarezaArte>();
  const root = document.documentElement;

  await Promise.all(
    RAREZAS_ARTE.map(async (r) => {
      const [izq, med, der, sep] = await Promise.all([
        cargarArte(`itemsheader${r}left`),
        cargarArte(`itemsheader${r}middle`),
        cargarArte(`itemsheader${r}right`),
        cargarArte(`itemsseparator${r}`),
      ]);
      if (izq && med && der && sep) {
        root.style.setProperty(`--hdr-${r}-l`, `url("${izq}")`);
        root.style.setProperty(`--hdr-${r}-m`, `url("${med}")`);
        root.style.setProperty(`--hdr-${r}-r`, `url("${der}")`);
        root.style.setProperty(`--sep-${r}`, `url("${sep}")`);
        cargadas.add(r);
      }
    }),
  );

  if (RAREZAS_ESENCIALES.every((r) => cargadas.has(r))) {
    root.classList.add('arte-pob2');
  }
}

/** Devuelve la clase base de PoE2 a partir del nombre de una ascendencia o de la propia clase base. */
export function claseDeAscendencia(nombre: string): ClasePoe2 | null {
  const normalizado = nombre.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalizado) return null;
  if (normalizado in ASCENDENCIA_A_CLASE) return ASCENDENCIA_A_CLASE[normalizado];
  if (CLASES_BASE.has(normalizado)) return normalizado as ClasePoe2;
  return null;
}
