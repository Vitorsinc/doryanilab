// Arte del árbol de pasivas (© Grinding Gear Games), generado con herramientas/generar-arte-arbol.mjs en src/arte-arbol.
import INDICE from '../arte-arbol/indice.json';

const URLS = import.meta.glob<string>('../arte-arbol/*.webp', { eager: true, query: '?url', import: 'default' });
const url = (archivo: string): string | undefined => URLS[`../arte-arbol/${archivo}.webp`];
const PREFIJO = 'Art/2DArt/SkillIcons/';
const HOJAS = { iconos: { lado: 64, columnas: 26 }, marcos: { lado: 112, columnas: 14 } };
export type Hoja = keyof typeof HOJAS;

const posiciones: Record<Hoja, Map<string, number>> = {
  iconos: new Map(INDICE.iconos.map((n, i) => [PREFIJO + n, i])),
  marcos: new Map(INDICE.marcos.map((n, i) => [n, i])),
};
/** Posición de una imagen en su hoja, o -1 si no está (un árbol más nuevo que el arte). */
export const posicionArte = (hoja: Hoja, nombre: string | undefined): number => posiciones[hoja].get(nombre ?? '') ?? -1;

/** «ClassesMaster at Arms» → fondo-master-at-arms.webp, como los llama el generador. */
export const archivoFondo = (imagen: string): string => `fondo-${imagen.replace(/^Classes/, '').toLowerCase().replace(/[^a-z]+/g, '-')}`;

/** Cada hoja a tamaño completo, a la mitad y a un cuarto: reducida de golpe, una miniatura sale con dientes. */
const niveles = new Map<Hoja, HTMLCanvasElement[]>();
const sueltas = new Map<string, HTMLImageElement>();
let avisar: Set<() => void> | undefined;

function imagen(archivo: string, alCargar: () => void): HTMLImageElement | undefined {
  const src = url(archivo);
  if (!src) return undefined;
  const img = new Image();
  img.addEventListener('load', () => {
    alCargar();
    avisar?.forEach((f) => f());
  });
  img.src = src;
  return img;
}

/** Carga las hojas la primera vez y llama a `f` con cada imagen que va llegando. */
export function cargarArte(f: () => void): void {
  if (avisar) return void avisar.add(f);
  avisar = new Set([f]);
  for (const hoja of Object.keys(HOJAS) as Hoja[]) {
    const img = imagen(hoja, () => {
      let previa: CanvasImageSource = img!;
      let [w, h] = [img!.naturalWidth, img!.naturalHeight];
      niveles.set(hoja, [1, 2, 4].map((n) => {
        const c = document.createElement('canvas');
        if (n > 1) [w, h] = [w / 2, h / 2];
        [c.width, c.height] = [w, h];
        c.getContext('2d')?.drawImage(previa, 0, 0, w, h);
        previa = c;
        return c;
      }));
    });
  }
}

/** Una imagen suelta (anillo o fondo); undefined mientras no ha llegado. */
export function imagenArte(archivo: string): HTMLImageElement | undefined {
  if (!sueltas.has(archivo)) {
    const img = imagen(archivo, () => undefined);
    if (img) sueltas.set(archivo, img);
  }
  const img = sueltas.get(archivo);
  return img?.complete && img.naturalWidth ? img : undefined;
}

/** Dibuja una imagen de una hoja centrada en (x, y); `radio` y las coordenadas, en las del contexto; `px`, su lado real. */
export function dibujarArte(ctx: CanvasRenderingContext2D, hoja: Hoja, posicion: number, x: number, y: number, radio: number, px: number): boolean {
  const n = niveles.get(hoja);
  if (!n || posicion < 0) return false;
  const { lado, columnas } = HOJAS[hoja];
  const nivel = px > lado * 0.6 ? 0 : px > lado * 0.3 ? 1 : 2;
  const l = lado / 2 ** nivel;
  ctx.drawImage(n[nivel], (posicion % columnas) * l, Math.floor(posicion / columnas) * l, l, l, x - radio, y - radio, radio * 2, radio * 2);
  return true;
}
