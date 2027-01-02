// Precio con el icono de la divisa en lugar de su sigla: «2,4 div» se pinta como 2,4 y el orbe, en una sola pieza.
// Lo usan la ventana principal y el overlay; el tamaño del icono sale del texto que lo rodea (precio-html.css).
import './precio-html.css';
import { iconosCargados, urlIconoSegura } from './iconos';

/** Divisas en las que se puede poner precio en el trade: id de /data/static, nombre y abreviatura que usa la comunidad. */
const DIVISAS: ReadonlyArray<readonly [id: string, nombre: string, sigla: string]> = [
  ['divine', 'Divine Orb', 'div'],
  ['exalted', 'Exalted Orb', 'ex'],
  ['chaos', 'Chaos Orb', 'c'],
  ['mirror', 'Mirror of Kalandra', 'mirror'],
  ['annul', 'Orb of Annulment', 'annul'],
  ['regal', 'Regal Orb', 'regal'],
  ['vaal', 'Vaal Orb', 'vaal'],
  ['alch', 'Orb of Alchemy', 'alch'],
  ['aug', 'Orb of Augmentation', 'aug'],
  ['transmute', 'Orb of Transmutation', 'transmute'],
];
/** Nombre completo de cada sigla o id que puede llevar un precio ya formateado. */
const NOMBRES: Record<string, string> = {
  ...Object.fromEntries(DIVISAS.flatMap(([id, nombre, sigla]) => [[id, nombre], [sigla, nombre]])),
  divines: 'Divine Orb', exalt: 'Exalted Orb', exaltados: 'Exalted Orb', ch: 'Chaos Orb',
};
const SIGLAS_RENDIMIENTO: Record<string, string> = Object.fromEntries(DIVISAS.map(([, nombre, sigla]) => [nombre, sigla]));
const IDS: Record<string, string> = Object.fromEntries(DIVISAS.map(([id, nombre]) => [nombre, id]));
// La cantidad puede ser un rango («1,8 – 2,4 div») o un cambio («92 → 184 div»): va entero en la misma pieza.
// Detrás va cualquier palabra; solo cuenta si es una divisa conocida o un id de /data/static.
const PRECIO = /((?:[+\-−~]?\d(?:[\d.,]*\d)?\s?[–→]\s?)?[+\-−~]?\d(?:[\d.,]*\d)?)\s(\p{L}+(?:-\p{L}+)*)(?![\p{L}\d-])/gu;

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Si el usuario activó el modo rendimiento en Ajustes (compartido entre app y overlay). */
export function modoRendimientoActivo(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    return JSON.parse(localStorage.getItem('ajustes') ?? '{}')?.modoRendimiento === true;
  } catch {
    return false;
  }
}

/** Abreviatura corta para el modo rendimiento («ex», «c», «div», «regal»…). */
export function siglaDivisa(nombre: string, respaldo?: string): string {
  const canonico = NOMBRES[nombre.toLowerCase()] ?? nombre;
  return SIGLAS_RENDIMIENTO[canonico] ?? respaldo ?? nombre;
}

/** Icono de los datos del trade ya descargados, por nombre o por id. */
export function urlMonedaTrade(nombre: string): string | undefined {
  const iconos = iconosCargados();
  const icono = iconos.get(IDS[nombre] ?? nombre) ?? [...iconos.values()].find((i) => i.texto === nombre);
  return urlIconoSegura(icono?.url);
}

/** Aplica la clase `modo-rendimiento` en `<html>` para actualizar también lo ya pintado en el DOM. */
export function aplicarModoRendimiento(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('modo-rendimiento', modoRendimientoActivo());
}
aplicarModoRendimiento();

/** Cantidad con su icono; sin icono o en modo rendimiento, con la sigla. Si la imagen no carga, `restaurarSigla` la cambia por el texto. */
export function cantidadHtml(cantidad: string, sigla: string, nombre: string, url?: string): string {
  const corta = siglaDivisa(nombre, sigla);
  if (modoRendimientoActivo()) {
    return `<span class="precio-moneda" title="${esc(nombre)}">${esc(cantidad)} ${esc(corta)}</span>`;
  }
  if (!url) return `${esc(cantidad)} ${esc(sigla)}`;
  return `<span class="precio-moneda" data-sigla-corta="${esc(corta)}">${esc(cantidad)}<img class="moneda" src="${esc(url)}" alt="${esc(nombre)}" title="${esc(nombre)}" data-sigla="${esc(sigla)}" draggable="false"></span>`;
}

/** Texto escapado con cada «cantidad + divisa» cambiada por cantidad e icono. */
export function precioHtml(texto: string, urlDe: (nombre: string) => string | undefined = urlMonedaTrade): string {
  let html = '';
  let desde = 0;
  for (const m of texto.matchAll(PRECIO)) {
    const nombre = NOMBRES[m[2].toLowerCase()] ?? iconosCargados().get(m[2])?.texto;
    if (!nombre) continue;
    html += esc(texto.slice(desde, m.index)) + cantidadHtml(m[1], m[2], nombre, urlDe(nombre));
    desde = m.index + m[0].length;
  }
  return html + esc(texto.slice(desde));
}

/** Texto de un elemento con las siglas en lugar de los iconos: «2,4 div». */
export function textoConSiglas(el: Element): string {
  const copia = el.cloneNode(true) as Element;
  copia.querySelectorAll<HTMLImageElement>('img.moneda').forEach(restaurarSigla);
  return copia.textContent?.trim() ?? '';
}

/** Vuelve a la sigla si el icono no carga. Devuelve false si la imagen no es de una divisa. */
export function restaurarSigla(img: HTMLImageElement): boolean {
  if (!img.classList.contains('moneda')) return false;
  img.replaceWith(document.createTextNode(` ${img.dataset.sigla ?? img.alt}`));
  return true;
}
