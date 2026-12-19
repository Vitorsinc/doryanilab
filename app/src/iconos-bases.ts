// Icono de la base de un item (raros, mágicos, normales): no hace falta buscar en el trade.
// Rutas del arte (Art/2DItems/…) sacadas de los datos del juego vía RePoE PoE2 (base_items.json, 2026-12-19)
// en datos-iconos-bases.json. Las imágenes se sirven desde el CDN de poe2db (el de GGG, web.poecdn.com,
// exige un hash firmado que no podemos generar). Iconos © Grinding Gear Games.
import RUTAS from './datos-iconos-bases.json';

export const CDN_BASES = 'https://cdn.poe2db.tw/image/Art/2DItems';
const rutas = RUTAS as Record<string, string>;
// Para mágicos el nombre lleva afijos («Ruby Ring of Kindling»): se busca la base más larga contenida en él.
const porLongitud = Object.keys(rutas).sort((a, b) => b.length - a.length);

/** Nombre de la base conocida: la base dada o, si no, la más larga contenida en el nombre. */
export function baseConocida(base?: string, nombre?: string): string | undefined {
  if (base && rutas[base]) return base;
  const texto = ` ${nombre ?? ''} `;
  return porLongitud.find((b) => texto.includes(` ${b} `));
}

/** URL del icono de la base, o undefined si no se conoce. */
export function iconoBase(base?: string, nombre?: string): string | undefined {
  const b = baseConocida(base, nombre);
  return b ? `${CDN_BASES}/${rutas[b]}.webp` : undefined;
}
