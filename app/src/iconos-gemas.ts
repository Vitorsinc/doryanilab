// Iconos de gemas y pasivas del CDN de poe2db, como los de las bases (iconos-bases.ts). Las rutas de las gemas las saca
// herramientas/generar-iconos-gemas.py; las de las pasivas vienen con el árbol de PoB2. Iconos © Grinding Gear Games.
import RUTAS from './datos-iconos-gemas.json';

const CDN = 'https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons';
const rutas = RUTAS as Record<string, string>;

export function iconoGema(nombre: string): string | undefined {
  return Object.hasOwn(rutas, nombre) ? `${CDN}/${rutas[nombre]}.webp` : undefined;
}

/** `ruta`: la del archivo del juego, «Art/2DArt/SkillIcons/passives/….dds». */
export function iconoPasiva(ruta?: string): string | undefined {
  const m = /^Art\/2DArt\/SkillIcons\/([\w/. -]+)\.dds$/i.exec(ruta ?? '');
  return m && !m[1].includes('..') ? `${CDN}/${m[1]}.webp` : undefined;
}
