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

/** Cambios de DPS y EHP de una oferta, para la lista. */
export function celdaMejoraHtml(m: MejoraOferta | undefined): string {
  if (m === undefined) return '';
  if (m === null) return `<span class="of-mejora-nada" title="${escAttr(tx('PoB2 no ha podido calcular esta oferta'))}">?</span>`;
  const partes = ([['DPS', 'DPS'], ['TotalEHP', 'EHP']] as const).map(([clave, nombre]) => {
    const l = m.lineas.find((x) => x.clave === clave);
    const clase = !l ? 'igual' : l.sentido === 'mejor' ? 'sube' : 'baja';
    const valor = !l ? '=' : l.porcentaje !== undefined ? `${formatearDelta(l.porcentaje, Math.abs(l.porcentaje) < 10 ? 1 : 0)}${PCT}` : formatearDelta(l.delta);
    return `<span class="of-mejora-dato ${clase}"><i>${nombre}</i> ${escAttr(valor)}</span>`;
  });
  return `<span class="of-mejora" title="${escAttr(tituloMejora(m))}">${partes.join('')}</span>`;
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
  return `<div class="of-detalle" title="${escAttr(tituloMejora(m))}"><div class="of-det-tit">${m.actual ? tx`Tu build con esta oferta en ${escAttr(m.hueco)}` : tx`Tu build con esta oferta en ${escAttr(m.hueco)} (vacío)`}</div>${filas || `<div class="of-det-fila">${tx`No cambia nada`}</div>`}</div>`;
}

/** Botones para elegir el orden de la lista. `atributo`: el data-… que escucha cada ventana. */
export function selectorOrdenHtml(orden: OrdenOfertas, estado: 'calculando' | 'listo' | { error: string }, atributo: string): string {
  if (typeof estado === 'object') return `<div class="of-orden"><span class="of-orden-aviso" title="${escAttr(estado.error)}">${tx`PoB2 no ha podido calcular las ofertas`}</span></div>`;
  const botones = ORDENES_OFERTAS.map(([id, t, ayuda]) =>
    `<button type="button" class="of-orden-op${id === orden ? ' activo' : ''}" ${atributo}="${id}" aria-pressed="${id === orden}" title="${escAttr(ayuda)}">${t}</button>`).join('');
  return `<div class="of-orden"><span class="of-orden-etq">${tx`Ordenar por`}</span>${botones}${estado === 'calculando' ? `<span class="of-orden-aviso">${tx`PoB2 calculando…`}</span>` : ''}</div>`;
}
