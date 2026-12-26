// Fondos ilustrados propios de cada habilidad/gema y hoja local de iconos de respaldo (© Grinding Gear Games),
// generados desde Path of Building 2 con herramientas/generar-arte-gemas.mjs.
import INDICE from './arte-gemas/indice.json';
import { limpiarUrlArte } from './arte';

const FONDOS_URLS = import.meta.glob<string>('./arte-gemas/bg/*.webp', { eager: true, query: '?url', import: 'default' });
const HOJA_ICONOS = import.meta.glob<string>('./arte-gemas/iconos.webp', { eager: true, query: '?url', import: 'default' });

const FONDOS = new Map<string, string>(
  Object.entries(FONDOS_URLS).map(([ruta, url]) => [ruta.replace(/^.*\/|\.webp$/g, ''), limpiarUrlArte(url)]),
);

const PREFIJO = 'Art/2DArt/SkillIcons/';
const POS_ICONO = new Map<string, number>();
for (const [i, corto] of INDICE.iconos.entries()) {
  POS_ICONO.set(corto.toLowerCase(), i);
  POS_ICONO.set((PREFIJO + corto).toLowerCase(), i);
}

/** URL de la ilustración de fondo específica de una gema/habilidad (`grantedEffect.id`), si existe. */
export function fondoGemaUrl(efectoId?: string): string | undefined {
  if (!efectoId) return undefined;
  return FONDOS.get(efectoId);
}

let hojaImg: HTMLImageElement | null = null;
let hojaCargada = false;
const cacheIconos = new Map<string, string>();
const avisos = new Set<() => void>();

function asegurarHoja(): void {
  if (hojaImg || typeof Image === 'undefined') return;
  const src = Object.values(HOJA_ICONOS)[0];
  if (!src) return;
  hojaImg = new Image();
  hojaImg.addEventListener('load', () => {
    hojaCargada = true;
    for (const fn of avisos) fn();
    avisos.clear();
  });
  hojaImg.src = limpiarUrlArte(src);
}

/** Registra un callback cuando la hoja local de iconos termine de cargar (si aún no está lista). */
export function alCargarIconosGemasLocales(fn: () => void): void {
  if (hojaCargada) return;
  avisos.add(fn);
  asegurarHoja();
}

/**
 * Devuelve un `data:image/webp` recortado de la hoja local de iconos de PoB2 para `ruta` (`Art/2DArt/SkillIcons/….dds`),
 * como respaldo offline si el icono no existe en el CDN. Devuelve `undefined` si la hoja aún está cargando o no existe.
 */
export function iconoGemaLocal(ruta?: string): string | undefined {
  if (!ruta) return undefined;
  const clave = ruta.trim().toLowerCase();
  const pos = POS_ICONO.get(clave);
  if (pos === undefined) return undefined;
  const previo = cacheIconos.get(clave);
  if (previo) return previo;
  asegurarHoja();
  if (!hojaCargada || !hojaImg || typeof document === 'undefined') return undefined;
  const { lado, columnas } = INDICE;
  const c = document.createElement('canvas');
  c.width = lado;
  c.height = lado;
  const ctx = c.getContext('2d');
  if (!ctx) return undefined;
  ctx.drawImage(hojaImg, (pos % columnas) * lado, Math.floor(pos / columnas) * lado, lado, lado, 0, 0, lado, lado);
  const url = c.toDataURL('image/webp', 0.9);
  cacheIconos.set(clave, url);
  return url;
}

/** Comprueba si existe entrada local en el índice para esa ruta de icono. */
export function tieneIconoGemaLocal(ruta?: string): boolean {
  return Boolean(ruta && POS_ICONO.has(ruta.trim().toLowerCase()));
}
