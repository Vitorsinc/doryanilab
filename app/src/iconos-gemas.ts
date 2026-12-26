// Iconos de gemas y pasivas del CDN de poe2db, como los de las bases (iconos-bases.ts), con respaldo offline
// desde la hoja local de PoB2 (arte-gemas.ts). Iconos © Grinding Gear Games.
import { iconoGemaLocal } from './arte-gemas';
import RUTAS from './datos-iconos-gemas.json';

const CDN = 'https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons';
const rutas = RUTAS as Record<string, string>;

export function iconoGema(nombre: string, rutaLocal?: string): string | undefined {
  if (Object.hasOwn(rutas, nombre)) return `${CDN}/${rutas[nombre]}.webp`;
  return iconoGemaLocal(rutaLocal);
}

/** `ruta`: la del archivo del juego, «Art/2DArt/SkillIcons/passives/….dds». */
export function iconoPasiva(ruta?: string): string | undefined {
  const m = /^Art\/2DArt\/SkillIcons\/([\w/. -]+)\.dds$/i.exec(ruta ?? '');
  return m && !m[1].includes('..') ? `${CDN}/${m[1]}.webp` : undefined;
}
