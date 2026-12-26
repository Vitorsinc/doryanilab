// Qué oferta del trade mejora más la build: PoB2 calcula cada oferta ya descargada (sin más peticiones al trade) y aquí
// se puntúan y se ordenan. Lo comparten el overlay, la vista Precio y «Buscar mejora».
import { PCT, tx } from './i18n';
import {
  escAttr, formatearDelta, formatearValorLinea, mejorHueco, resumirMejora, type RespuestaDeltaPob, type ResumenHuecoMejora,
} from './mejora';
import type { Divisas } from './ninja';
import type { Oferta } from './trade';

/** Lo que se busca en una mejora. */
export type Prioridad = 'equilibrado' | 'danio' | 'defensa';

/** Pesos de cada estadística de PoB2. «equilibrado» son los que usa por defecto el buscador de PoB2. */
export const PESOS_PRIORIDAD: Record<Prioridad, { FullDPS?: number; TotalEHP?: number }> = {
  equilibrado: { FullDPS: 1, TotalEHP: 0.5 },
  danio: { FullDPS: 1 },
  defensa: { TotalEHP: 1 },
};

export type OrdenOfertas = 'precio' | 'mejora' | 'rentable';

export const ORDENES_OFERTAS: Array<[OrdenOfertas, string, string]> = [
  ['precio', tx('Precio'), tx('De más barata a más cara')],
  ['mejora', tx('Mejora'), tx('Primero la que más mejora tu build, según PoB2')],
  ['rentable', tx('Mejora por precio'), tx('Primero la que más mejora por lo que cuesta')],
];

export function esOrdenOfertas(v: unknown): v is OrdenOfertas {
  return ORDENES_OFERTAS.some(([id]) => id === v);
}

const CLAVE_ORDEN = 'onmypath.ordenOfertas';

export function leerOrdenOfertas(): OrdenOfertas {
  try {
    const v = localStorage.getItem(CLAVE_ORDEN);
    return esOrdenOfertas(v) ? v : 'precio';
  } catch {
    return 'precio';
  }
}

export function guardarOrdenOfertas(orden: OrdenOfertas): void {
  try {
    localStorage.setItem(CLAVE_ORDEN, orden);
  } catch {
    /* sin almacenamiento */
  }
}

/** Resultado de una oferta; null si PoB2 no la entiende o no trae datos (sin identificar). */
export type MejoraOferta = ResumenHuecoMejora | null;

const porcentajeDe = (h: ResumenHuecoMejora, clave: 'DPS' | 'TotalEHP'): number =>
  h.lineas.find((l) => l.clave === clave)?.porcentaje ?? 0;

/** Puntos de mejora: los porcentajes de DPS y EHP que se ganan, con el peso de cada uno. */
export function puntosMejora(h: ResumenHuecoMejora, prioridad: Prioridad = 'equilibrado'): number {
  const p = PESOS_PRIORIDAD[prioridad];
  return porcentajeDe(h, 'DPS') * (p.FullDPS ?? 0) + porcentajeDe(h, 'TotalEHP') * (p.TotalEHP ?? 0);
}

/**
 * Calcula las ofertas una a una, para que copiar otro item no tenga que esperar a que acaben todas. Devuelve undefined
 * si `vigente` deja de cumplirse. Si PoB2 falla con todas, lanza el error.
 */
export async function calcularOfertas(
  ofertas: readonly Oferta[],
  pedir: (texto: string) => Promise<RespuestaDeltaPob>,
  vigente: () => boolean,
): Promise<MejoraOferta[] | undefined> {
  const salida: MejoraOferta[] = [];
  let error: unknown;
  for (const o of ofertas) {
    let r: MejoraOferta = null;
    if (o.textoPob) {
      try {
        r = mejorHueco(resumirMejora(await pedir(o.textoPob))) ?? null;
      } catch (e) {
        error = e;
      }
      if (!vigente()) return undefined;
    }
    salida.push(r);
  }
  if (error !== undefined && salida.every((r) => r === null)) throw error;
  return salida;
}

/**
 * Índices de las ofertas en el orden elegido. «rentable» compara puntos por unidad de precio; las que no mejoran van
 * detrás, y al final las que no se han podido calcular o no tienen precio convertible.
 */
export function ordenarOfertas(
  ofertas: readonly Oferta[],
  mejoras: readonly MejoraOferta[] | null | undefined,
  orden: OrdenOfertas,
  divisas: Divisas | undefined,
  prioridad: Prioridad = 'equilibrado',
): number[] {
  const indices = ofertas.map((_, i) => i);
  if (orden === 'precio') {
    const precios = ofertas.map((o) => divisas?.aPrimaria(o.cantidad, o.divisa));
    // El trade ya las da por precio, salvo en las búsquedas por pesos. Con alguna divisa sin cambio, se deja su orden.
    return precios.includes(undefined) ? indices : indices.sort((a, b) => precios[a]! - precios[b]!);
  }
  if (!mejoras) return indices;
  const nota = indices.map((i): number => {
    const m = mejoras[i];
    if (!m) return -Infinity;
    const puntos = puntosMejora(m, prioridad);
    if (orden === 'mejora' || puntos <= 0) return puntos;
    const precio = divisas?.aPrimaria(ofertas[i].cantidad, ofertas[i].divisa);
    return precio ? puntos / precio : 0;
  });
  // Array.sort es estable: con la misma nota queda antes la más barata, que es el orden en que llegan.
  return indices.sort((a, b) => (nota[a] === nota[b] ? 0 : nota[b] - nota[a]));
}

/** Espada para el DPS y escudo para el EHP: ocupan menos que las siglas. El nombre sale al apuntar a la celda (`title` de quien los usa). */
const icoDato = (nombre: string, trazo: string) =>
  `<i class="ico-dato"><svg viewBox="0 0 16 16" fill="currentColor" fill-rule="evenodd" role="img" aria-label="${nombre}"><path d="${trazo}"/></svg></i>`;
const NOMBRE_DPS = tx('Daño por segundo (DPS)');
const NOMBRE_EHP = tx('Aguante efectivo (EHP)');
export const ICO_DPS = icoDato(NOMBRE_DPS, 'M14.5 1.5v3.2L7.4 11.8l1.3 1.3-1.2 1.2-2.1-2.1-2.5 2.5-1.6-1.6 2.5-2.5-2.1-2.1 1.2-1.2 1.3 1.3 7.1-7.1z');
export const ICO_EHP = icoDato(NOMBRE_EHP, 'M8 1l5.5 2v4.6c0 3.4-2.3 6-5.5 7.4-3.2-1.4-5.5-4-5.5-7.4V3z');
/** Con los motivos del juego: el destello y las estelas de las pasivas de crítico y velocidad, y el hueco redondo de runa. */
export const ICO_CRIT = icoDato(tx('Probabilidad de crítico'), 'M8 .5l1.4 4.6 3.9-2.4-2.4 3.9L15.5 8l-4.6 1.4 2.4 3.9-3.9-2.4L8 15.5l-1.4-4.6-3.9 2.4 2.4-3.9L.5 8l4.6-1.4-2.4-3.9 3.9 2.4z');
export const ICO_APS = icoDato(tx('Ataques por segundo'), 'M15.6 1L7.4 8.8.4 10.2 6.4 5.6zM15.6 6.6l-7.2 7-6 1.4 5.2-4.4z');
export const ICO_SOCKET = icoDato(tx('Sockets'), 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 1.8a5.2 5.2 0 1 1 0 10.4A5.2 5.2 0 0 1 8 2.8zM8 4.6L11.4 8 8 11.4 4.6 8z');

/** Líneas de cambios de Upgrade que van con símbolo, por `clave`. */
const ICONO_LINEA: Record<string, string | undefined> = {
  DPS: ICO_DPS, 'item:dps': ICO_DPS, TotalEHP: ICO_EHP, 'item:critico': ICO_CRIT, 'item:aps': ICO_APS,
};

/** Nombre de una línea de cambios: símbolo con la etiqueta completa en `title` o, en las demás, el texto. */
export function etiquetaLineaHtml(l: { clave: string; etiqueta: string }): string {
  const icono = ICONO_LINEA[l.clave];
  if (!icono) return escAttr(l.etiqueta);
  const nombre = l.etiqueta === 'DPS' ? NOMBRE_DPS : l.etiqueta === 'EHP' ? NOMBRE_EHP : l.etiqueta;
  return `<span class="ico-linea" title="${escAttr(nombre)}">${icono}</span>`;
}

/** Cambios de DPS y EHP de una oferta, para la lista. */
export function celdaMejoraHtml(m: MejoraOferta | undefined): string {
  if (m === undefined) return '';
  if (m === null) return `<span class="of-mejora-nada" title="${escAttr(tx('PoB2 no ha podido calcular esta oferta'))}">?</span>`;
  const partes = ([['DPS', ICO_DPS, NOMBRE_DPS], ['TotalEHP', ICO_EHP, NOMBRE_EHP]] as const).map(([clave, icono, nombre]) => {
    const l = m.lineas.find((x) => x.clave === clave);
    const clase = !l ? 'igual' : l.sentido === 'mejor' ? 'sube' : 'baja';
    const valor = !l ? '=' : l.porcentaje !== undefined ? `${formatearDelta(l.porcentaje, Math.abs(l.porcentaje) < 10 ? 1 : 0)}${PCT}` : formatearDelta(l.delta);
    return `<span class="of-mejora-dato ${clase}" title="${escAttr(`${nombre}: ${l ? valor : tx('no cambia')}\n${tituloMejora(m)}`)}">${icono} ${escAttr(valor)}</span>`;
  });
  return `<span class="of-mejora">${partes.join('')}</span>`;
}

function tituloMejora(m: ResumenHuecoMejora): string {
  const cambios = m.lineas.map((l) => `${l.etiqueta} ${formatearValorLinea(l)}`);
  return [
    m.actual ? tx`En ${m.hueco}, en vez de ${m.actual}` : tx`En ${m.hueco} (vacío)`,
    ...(cambios.length ? cambios : [tx('No cambia nada')]),
    tx('Con calidad 20 % y, si no trae runas ni pasiva de amuleto, con las tuyas'),
  ].join('\n');
}

/** Todos los cambios de una oferta, para su ficha. */
export function detalleMejoraHtml(m: MejoraOferta | undefined): string {
  if (!m) return '';
  const filas = m.lineas
    .map((l) => `<div class="of-det-fila"><span>${escAttr(l.etiqueta)}</span> <span class="${l.sentido === 'mejor' ? 'sube' : 'baja'}">${escAttr(formatearValorLinea(l))}</span></div>`)
    .join('');
  return `<details class="of-detalle" title="${escAttr(tituloMejora(m))}"><summary class="of-det-tit">${m.actual ? tx`Tu build con esta oferta en ${escAttr(m.hueco)}` : tx`Tu build con esta oferta en ${escAttr(m.hueco)} (vacío)`}</summary>${filas || `<div class="of-det-fila">${tx`No cambia nada`}</div>`}</details>`;
}

/** Botones para elegir el orden de la lista. `atributo`: el data-… que escucha cada ventana. */
export function selectorOrdenHtml(orden: OrdenOfertas, estado: 'calculando' | 'listo' | { error: string }, atributo: string): string {
  if (typeof estado === 'object') return `<div class="of-orden"><span class="of-orden-aviso" title="${escAttr(estado.error)}">${tx`PoB2 no ha podido calcular las ofertas`}</span></div>`;
  const botones = ORDENES_OFERTAS.map(([id, t, ayuda]) =>
    `<button type="button" class="of-orden-op${id === orden ? ' activo' : ''}" ${atributo}="${id}" aria-pressed="${id === orden}" title="${escAttr(ayuda)}">${t}</button>`).join('');
  return `<div class="of-orden"><span class="of-orden-etq">${tx`Ordenar por`}</span>${botones}${estado === 'calculando' ? `<span class="of-orden-aviso">${tx`PoB2 calculando…`}</span>` : ''}</div>`;
}
