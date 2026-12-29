// HTML de las tarjetas de compraventa y de favoritos. Sin estado ni eventos: eso va en tarjetas.ts.
import type { AvisoFavorito, AvisosFavoritos } from './favoritos';
import { tx } from './i18n';
import type { IconoDivisa } from './iconos';
import { urlIconoPermitida, urlIconoSegura } from './iconos';
import { modoRendimientoActivo, precioHtml as precioConIcono, siglaDivisa } from './precio-html';
import { ACCIONES, siguientePaso, type Accion, type Trato } from './whispers';

export interface EstadoTarjeta {
  /** Acciones ya enviadas. */
  hechas?: ReadonlySet<Accion | 'respuesta'>;
  /** Respuestas rápidas desplegadas. */
  abierta?: boolean;
  aviso?: string;
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONOS: Record<Accion | 'respuesta' | 'venta' | 'compra', string> = {
  invitar: svg('M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 20c0-3.5 3-6 7-6s7 2.5 7 6M19 7v6M16 10h6'),
  comerciar: svg('M4 8h14l-4-4M20 16H6l4 4'),
  escondite: svg('M3 11l9-7 9 7M6 9v11h12V9M10 20v-6h4v6'),
  gracias: svg('M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8a4.5 4.5 0 0 1 8 2.8c0 6-8 11-8 11z'),
  expulsar: svg('M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 20c0-3.5 3-6 7-6 1.5 0 3 .4 4 1M17 15l5 5M22 15l-5 5'),
  salir: svg('M14 4H5v16h9M10 12h11M17 8l4 4-4 4'),
  respuesta: svg('M4 5h16v11H11l-5 4v-4H4z'),
  venta: svg('M12 4v14M6 12l6 6 6-6'),
  compra: svg('M12 20V6M6 12l6-6 6 6'),
};

export const NOMBRES: Record<Accion | 'respuesta', string> = {
  invitar: tx('Invitar al grupo'),
  comerciar: tx('Comerciar'),
  escondite: tx('Ir a su escondite'),
  gracias: tx('Dar las gracias'),
  expulsar: tx('Expulsar del grupo'),
  salir: tx('Salir del grupo'),
  respuesta: tx('Responder'),
};

export function hace(ms: number): string {
  const min = Math.floor(ms / 60_000);
  return min < 1 ? tx('ahora') : tx`${min} min`;
}

function precioHtml(t: Trato, iconos: ReadonlyMap<string, IconoDivisa>): string {
  if (!t.precio) return `<span class="tj-precio is-vacio">${tx`Sin precio`}</span>`;
  const { cantidad, divisa } = t.precio;
  // Las ofertas llevan el id de la divisa («divine»); los intercambios, su nombre («Divine Orb»).
  const icono = iconos.get(divisa) ?? [...iconos.values()].find((i) => i.texto === divisa);
  const url = urlIconoSegura(icono?.url);
  const texto = icono?.texto ?? divisa;
  const imagen = !modoRendimientoActivo() && url
    ? `<img src="${esc(url)}" alt="${esc(texto)}" title="${esc(texto)}">`
    : `<small title="${esc(texto)}">${esc(modoRendimientoActivo() ? siglaDivisa(texto, divisa) : texto)}</small>`;
  return `<span class="tj-precio">${esc(cantidad)} ${imagen}</span>`;
}

function boton(t: Trato, accion: Accion | 'respuesta', e: EstadoTarjeta): string {
  const clases = [
    'tj-accion',
    accion === siguientePaso(t) && !e.hechas?.has(accion) ? 'is-paso' : '',
    e.hechas?.has(accion) ? 'is-hecha' : '',
    accion === 'respuesta' && e.abierta ? 'is-abierta' : '',
  ].filter(Boolean).join(' ');
  return `<button type="button" class="${clases}" data-accion="${accion}" title="${esc(NOMBRES[accion])}" aria-label="${esc(NOMBRES[accion])}">${ICONOS[accion]}</button>`;
}

export function tarjetaHtml(
  t: Trato,
  ahora: number,
  respuestas: readonly string[],
  iconos: ReadonlyMap<string, IconoDivisa>,
  e: EstadoTarjeta = {},
): string {
  const venta = t.tipo === 'venta';
  const sitio = t.sitio
    ? `<div class="tj-sitio" title="${tx`Dónde está en el stash`}">${tx`«${esc(t.sitio.pestaña)}» · columna ${t.sitio.columna}, fila ${t.sitio.fila}`}</div>`
    : '';
  const veces = t.veces > 1 ? `<span class="tj-veces" title="${tx`Veces que se ha enviado`}">×${t.veces}</span>` : '';
  const presente = t.presente ? `<span class="tj-presente">${tx`en tu zona`}</span>` : '';
  const acciones: Array<Accion | 'respuesta'> = [...ACCIONES[t.tipo]];
  if (respuestas.length) acciones.splice(2, 0, 'respuesta');
  const rapidas = e.abierta && respuestas.length
    ? `<div class="tj-respuestas">${respuestas.map((r, i) => `<button type="button" data-respuesta="${i}">${esc(r)}</button>`).join('')}</div>`
    : '';
  return `<article class="tj ${venta ? 'is-venta' : 'is-compra'}${t.presente ? ' is-presente' : ''}" data-trato="${t.id}">
    <div class="tj-cab">
      <span class="tj-tipo" title="${venta ? tx`Te lo quieren comprar` : tx`Lo quieres comprar`}">${ICONOS[t.tipo]}</span>
      <span class="tj-objeto" title="${esc(t.objeto)}">${esc(t.objeto)}</span>
      ${precioHtml(t, iconos)}
      <button type="button" class="tj-cerrar" data-cerrar title="${tx`Quitar la tarjeta`}" aria-label="${tx`Quitar la tarjeta`}">✕</button>
    </div>
    <div class="tj-datos"><span class="tj-jugador" title="${esc(t.jugador)}">${esc(t.jugador)}</span>${presente}${veces}<span class="tj-hora">${hace(ahora - t.hora)}</span></div>
    ${venta ? sitio : ''}
    <div class="tj-acciones">${acciones.map((a) => boton(t, a, e)).join('')}</div>
    ${rapidas}
    ${e.aviso ? `<div class="tj-aviso" role="status">${esc(e.aviso)}</div>` : ''}
  </article>`;
}

const MAXIMO_FAVORITOS = 3;
/** Tiempo a la vista antes de que un aviso de favorito se quite solo. */
export const VIDA_AVISO_MS = 20_000;

/** Aviso en pantalla: `visto` es el tiempo que lleva a la vista. */
export type AvisoVisible = AvisoFavorito & { visto: number };

/** Los nuevos delante; de los que había, solo quedan los que siguen en su objetivo en la misma liga. */
export function ponerAvisos(avisos: readonly AvisoVisible[], ev: AvisosFavoritos): AvisoVisible[] {
  const nuevos = ev.nuevos.map((a) => ({ ...a, visto: 0 }));
  const siguen = avisos.filter((a) => a.liga === ev.liga && ev.vigentes.includes(a.nombre) && !nuevos.some((x) => x.nombre === a.nombre));
  return [...nuevos, ...siguen];
}

/** Suma tiempo a la vista y quita los que ya lo han cumplido. */
export function envejecerAvisos(avisos: readonly AvisoVisible[], ms: number): AvisoVisible[] {
  return avisos.map((a) => ({ ...a, visto: a.visto + ms })).filter((a) => a.visto < VIDA_AVISO_MS);
}

export function favoritosHtml(avisos: readonly AvisoFavorito[], urlDivisa?: (nombre: string) => string | undefined): string {
  const tarjetas = avisos.slice(0, MAXIMO_FAVORITOS).map((a, i) => {
    const url = urlIconoPermitida(a.icono);
    return `<article class="tj is-favorito">
    <div class="tj-cab">
      ${url ? `<img class="tj-icono" src="${esc(url)}" alt="">` : '<span class="tj-tipo" aria-hidden="true">★</span>'}
      <span class="tj-objeto" title="${esc(a.nombre)}">${esc(a.nombre)}</span>
      <button type="button" class="tj-cerrar" data-cerrar-favorito="${i}" title="${tx`Quitar la tarjeta`}" aria-label="${tx`Quitar la tarjeta`}">✕</button>
    </div>
    <div class="tj-favorito"><b>${precioConIcono(a.precio, urlDivisa)}</b> · ${tx`objetivo ${precioConIcono(a.objetivo, urlDivisa)}`}</div>
  </article>`;
  });
  const resto = avisos.length - tarjetas.length;
  if (resto > 0) tarjetas.push(`<div class="tj is-favorito tj-mas">${tx`y ${resto} más`}</div>`);
  return tarjetas.join('');
}
