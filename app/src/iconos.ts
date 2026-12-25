// Iconos de divisa y posicionado del tooltip del objeto.
// Fuente de los iconos: https://www.pathofexile.com/api/trade2/data/static (ids iguales a los de los precios del trade:
// "exalted", "divine", "chaos"...; `image` es una ruta relativa a https://web.poecdn.com).
import type { Peticion } from './red';

const API_STATIC = 'https://www.pathofexile.com/api/trade2/data/static';
const CDN = 'https://web.poecdn.com';

export interface IconoDivisa { texto: string; url: string }

/** Ruta relativa del CDN -> URL absoluta. Las URL absolutas (https o data:) se dejan tal cual. */
export function urlIcono(ruta?: string): string | undefined {
  if (!ruta || typeof ruta !== 'string') return undefined;
  if (/^(https:\/\/|data:image\/)/.test(ruta)) return ruta;
  if (ruta.startsWith('/')) return `${CDN}${ruta}`;
  return undefined;
}

/** Solo se pintan imágenes del CDN de GGG (o data: en la demo): es lo que permite la CSP. */
export function urlIconoSegura(url?: string): string | undefined {
  return url && (url.startsWith(`${CDN}/`) || url.startsWith('data:image/')) ? url : undefined;
}

/** Iconos que se pueden pintar: los del juego y los de las webs de precios que admite la CSP. */
export function urlIconoPermitida(url?: string): string | undefined {
  return typeof url === 'string' && /^(https:\/\/(web\.poecdn\.com|assets\.poe\.ninja|cdn\.poe2db\.tw)\/|data:image\/)/.test(url) ? url : undefined;
}

/** Convierte la respuesta de /data/static en un mapa id -> { texto, url }. */
export function indexarIconos(cuerpo: unknown): Map<string, IconoDivisa> {
  const mapa = new Map<string, IconoDivisa>();
  const grupos = (cuerpo as { result?: Array<{ entries?: Array<{ id?: string; text?: string; image?: string }> }> })?.result ?? [];
  for (const g of grupos) {
    for (const e of g.entries ?? []) {
      const url = urlIcono(e.image);
      if (e.id && url) mapa.set(e.id, { texto: e.text ?? e.id, url });
    }
  }
  return mapa;
}

let cache: Map<string, IconoDivisa> | undefined;
let carga: Promise<Map<string, IconoDivisa>> | undefined;

/** Carga el mapa una sola vez (el núcleo además lo guarda 6 h en caché). Si falla devuelve un mapa vacío y se reintenta luego. */
export function cargarIconos(http: Peticion): Promise<Map<string, IconoDivisa>> {
  if (cache) return Promise.resolve(cache);
  carga ??= (async () => {
    try {
      const r = await http('GET', API_STATIC);
      if (r.estado === 200) {
        cache = indexarIconos(r.cuerpo);
        return cache;
      }
    } catch (e) {
      console.warn(e);
    }
    carga = undefined;
    return new Map<string, IconoDivisa>();
  })();
  return carga;
}

export function iconosCargados(): Map<string, IconoDivisa> {
  return cache ?? new Map();
}
