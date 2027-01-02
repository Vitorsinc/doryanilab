// Vista «Tu tienda» de Patrimonio: tus anuncios, lo que piden los demás y qué hacer con cada precio.
import './tienda-vista.css';
import { ICO_BALANZA } from '../ico-balanza';
import { tx } from '../i18n';
import { abreviar, type Divisas, precioEn, redondear } from '../ninja';
import { textoApartados, textoTodas } from '../precio';
import type { ListadoStash } from '../stash';
import { type Anuncio, pendientesCaros, type Tasacion } from '../tienda';
import type { EstadoTienda } from './tienda-datos';
import { tablaOfertasHtml } from './trade-vista';

export interface OpcionesTiendaVista {
  raiz: HTMLElement;
  estado: () => EstadoTienda;
  /** Hay una lectura de las pestañas públicas. */
  hayLectura: () => boolean;
  /** Texto del avance si se están leyendo las pestañas. */
  leyendo: () => string | undefined;
  /** Cuándo se leyeron, o ''. */
  fecha: () => string;
  /** Error o aviso de la lectura. */
  aviso: () => string | undefined;
  /** undefined mientras no estén los precios de poe.ninja. */
  divisas: () => Divisas | undefined;
  actualizar: () => void;
  tasar: (clave: string) => void;
  tasarCaros: () => void;
  parar: () => void;
  abrirUrl: (url: string) => void;
  icono: (item: ListadoStash, px: number) => string;
  colorNombre: (item: ListadoStash) => string;
  /** «12 ex» con el icono de su divisa. */
  precioHtml: (texto: string) => string;
  hace: (iso: string) => string;
}

export type FiltroTienda = 'todos' | 'baja' | 'sube' | 'bien' | 'tasar' | 'otros';
type Orden = 'precio' | 'dias' | 'mercado';

const FILTROS: ReadonlyArray<[FiltroTienda, string]> = [
  ['todos', tx('Todos')], ['baja', tx('Bajar')], ['sube', tx('Subir')], ['bien', tx('Bien')], ['tasar', tx('Sin tasar')], ['otros', tx('Otros')],
];
const CONFIANZA = { alta: tx('confianza alta'), media: tx('confianza media'), baja: tx('confianza baja') };

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function filtroDe(a: Pick<Anuncio, 'consejo'>): Exclude<FiltroTienda, 'todos'> {
  const { tipo } = a.consejo;
  return tipo === 'baja' || tipo === 'sube' || tipo === 'bien' || tipo === 'tasar' ? tipo : 'otros';
}

/** «2 – 3 div»: entre qué precios está seguramente. */
function rangoTexto({ rango }: Tasacion, divisas: Divisas, divisa: string): string {
  if (!rango) return '';
  const [desde, hasta] = rango.map((v) => textoMercado(divisas, v, divisa));
  return desde === hasta ? '' : tx`Rango probable: ${desde} – ${hasta}`;
}

function segunVendedores({ vendedores: n, rolls }: Tasacion): string {
  if (rolls) return n === 1 ? tx('Según 1 vendedor con rolls parecidos') : tx`Según ${n} vendedores con rolls parecidos`;
  return n === 1 ? tx('Según 1 vendedor') : tx`Según ${n} vendedores`;
}

/** Los que no tienen el dato van al final en los dos sentidos. */
export function ordenar(lista: readonly Anuncio[], por: Orden, sentido: 1 | -1): Anuncio[] {
  const dato = (a: Anuncio) => (por === 'precio' ? a.tuyo : por === 'dias' ? a.dias : a.mercado);
  return [...lista].sort((a, b) => {
    const [x, y] = [dato(a), dato(b)];
    if (x === undefined || y === undefined) return Number(x === undefined) - Number(y === undefined);
    return (x - y) * sentido;
  });
}

/** En tu misma divisa para comparar de un vistazo, salvo que no llegue a una unidad: «≈ 0,04 div» no se entiende. */
export function textoMercado(divisas: Divisas, valor: number, divisa: string): string {
  const tasa = divisa === divisas.primaria ? 1 : divisas.tasas.get(divisa) ?? 0;
  return valor * tasa < 1 ? divisas.formatear(valor) : precioEn(divisas, valor, divisa).texto;
}

export function consejoHtml(a: Pick<Anuncio, 'consejo'>, precioHtml: (t: string) => string): string {
  const c = a.consejo;
  switch (c.tipo) {
    case 'baja':
    case 'sube': {
      const precio = precioHtml(`${redondear(c.a.cantidad)} ${abreviar(c.a.divisa)}`);
      return c.tipo === 'baja'
        ? `<span class="tag tag-bad num">▼ ${tx`Baja a ${precio}`}</span>`
        : `<span class="tag tag-good num">▲ ${tx`Sube a ${precio}`}</span>`;
    }
    case 'bien': return `<span class="tag">= ${tx`Bien así`}</span>`;
    case 'pila': return `<span class="tag tag-warn" title="${tx`No se sabe si tu precio es de la pila entera o de cada unidad`}">${tx`Revisa la pila`}</span>`;
    case 'sin-datos': return `<span class="c-muted">${tx`Sin datos claros`}</span>`;
    case 'releer': return `<span class="c-muted">${tx`Pulsa «Actualizar»`}</span>`;
    case 'tasar': return '';
  }
}

/** Lo que se ha encontrado al tasar un item: las ofertas parecidas, como en Price Check. */
export function desgloseHtml(t: Tasacion, divisas: Divisas): string {
  const enTrade = `<button type="button" class="btn-link" data-tie-url="${esc(t.enlace)}">${tx`abrir en el trade`}</button>`;
  const vacio = (texto: string) => `<div class="tie-desglose-titulo"><span>${texto}</span>${enTrade}</div>`;
  if (!t.ofertas) return vacio(tx`Vuelve a tasar (↻) para ver aquí las ofertas.`);
  if (!t.ofertas.length) return vacio(tx`Nadie más vende uno parecido.`);
  const titulo = t.ofertas.length === 1 ? tx`1 oferta parecida de otros vendedores` : tx`${t.ofertas.length} ofertas parecidas de otros vendedores`;
  return vacio([titulo, textoTodas(t), textoApartados(t.apartados)].filter(Boolean).join(' · '))
    + tablaOfertasHtml({ ofertas: t.ofertas, orden: 'precio', divisas, whisperCopiado: null, buscados: t.buscados ?? [], misMods: t.misMods ?? [], nMios: t.nMios });
}

export function crearTiendaVista(op: OpcionesTiendaVista): { pintar: () => void } {
  let filtro: FiltroTienda = 'todos';
  let orden: Orden = 'precio';
  let sentido: 1 | -1 = -1;
  /** Claves de los items con el desglose abierto: cada uno se abre y se cierra por su cuenta. */
  const abiertos = new Set<string>();

  function filaHtml(a: Anuncio, e: EstadoTienda, divisas: Divisas, ocupado: boolean): string {
    const { item, tasacion: t } = a;
    const debajo = [item.base !== item.nombre ? item.base : '', item.cantidad > 1 ? `× ${item.cantidad}` : '', item.pestaña].filter(Boolean).map(esc).join(' · ');
    // Un único sin tasar, o del que nadie vende uno parecido, enseña la media de poe.ninja.
    const deMedia = a.fuente === 'unico' && t?.estimado === undefined;
    const media = tx('Precio medio de poe.ninja: no cuenta los rolls');
    const ayuda = deMedia
      ? (t ? `${t.rolls ? tx('Sin ofertas con rolls parecidos') : tx('Sin ofertas en el trade')} · ${media}` : media)
      : t ? [rangoTexto(t, divisas, item.precio.divisa), segunVendedores(t), CONFIANZA[t.confianza], textoTodas(t), op.hace(t.fecha)].filter(Boolean).join(' · ')
        : a.fuente === 'exchange' ? tx('Precio de poe.ninja') : '';
    const mercado = a.mercado === undefined
      ? '—'
      : `${deMedia ? '≈ ' : ''}${op.precioHtml(textoMercado(divisas, a.mercado, item.precio.divisa))}${item.cantidad > 1 ? ` <span class="c-muted">${tx`/u.`}</span>` : ''}`;
    const fallo = e.errores[a.clave];
    const consejo = fallo ? `<span class="tag tag-warn" title="${esc(fallo)}">${tx`No se pudo tasar`}</span>` : consejoHtml(a, op.precioHtml);

    let botones = '';
    if (e.buscando.includes(a.clave)) botones = '<span class="trade-spinner" aria-hidden="true"></span>';
    else if (a.fuente !== 'exchange' && item.textoJuego) {
      const titulo = t ? tx`Volver a tasar` : a.fuente === 'unico' ? tx`Busca en el trade ofertas con rolls como los tuyos` : '';
      botones = `<button type="button" class="btn btn-sm" data-tie-tasar="${a.clave}"${ocupado ? ' disabled' : ''}${titulo ? ` title="${titulo}"` : ''}${t ? ` aria-label="${titulo}"` : ''}>${t ? '↻' : tx`Tasar`}</button>`;
    }
    const desplegado = Boolean(t) && abiertos.has(a.clave);
    if (t) botones += `<button type="button" class="btn btn-sm btn-trade" data-tie-ver="${a.clave}" aria-expanded="${desplegado}" title="${desplegado ? tx`Cerrar las ofertas` : tx`Ver ofertas parecidas`}" aria-label="${desplegado ? tx`Cerrar las ofertas` : tx`Ver ofertas parecidas`}">${ICO_BALANZA}<span class="tie-flecha" aria-hidden="true">${desplegado ? '▴' : '▾'}</span></button>`;
    else if (a.enlaceNinja) botones += `<button type="button" class="btn-link" data-tie-url="${esc(a.enlaceNinja)}">poe.ninja</button>`;

    return `<tr>
      <td><span class="item-cell">${op.icono(item, 30)}<span class="tie-textos">
        <div class="stash-item-name ${op.colorNombre(item)}" title="${esc(item.nombre)}">${esc(item.nombre)}</div>
        <div class="stash-item-base">${debajo}</div></span></span></td>
      <td class="ta-r num" title="${tx`Desde que lo pusiste o le cambiaste el precio`}">${a.dias === undefined ? '—' : a.dias || '&lt;1'}</td>
      <td class="ta-r num">${op.precioHtml(`${redondear(item.precio.cantidad)} ${abreviar(item.precio.divisa)}`)}</td>
      <td class="ta-r num"${ayuda ? ` title="${esc(ayuda)}"` : ''}>${mercado}</td>
      <td class="tie-consejo">${consejo}</td>
      <td class="tie-botones"><div>${botones}</div></td>
    </tr>${desplegado ? `<tr class="tie-desglose"><td colspan="6">${desgloseHtml(t!, divisas)}</td></tr>` : ''}`;
  }

  function listaHtml(e: EstadoTienda, ocupado: boolean): string {
    const vacio = (texto: string) => `<div class="empty-item-box">${texto}</div>`;
    if (!op.hayLectura() && op.leyendo()) return vacio(tx`Leyendo tus anuncios…`);
    if (!op.hayLectura()) return vacio(tx`Pon tu cuenta en «Pestañas» y pulsa «Actualizar» para ver tus anuncios.`);
    const divisas = op.divisas();
    if (!divisas) return vacio(tx`Cargando precios…`);
    if (!e.anuncios.length) return vacio(tx`No tienes nada a la venta en pestañas públicas.`);
    const visibles = ordenar(e.anuncios.filter((a) => filtro === 'todos' || filtroDe(a) === filtro), orden, sentido);
    const cabecera = (id: Orden, texto: string) => `<th class="ta-r" aria-sort="${orden !== id ? 'none' : sentido === 1 ? 'ascending' : 'descending'}"><button type="button" class="tie-orden" data-tie-orden="${id}">${texto}${orden === id ? (sentido === 1 ? ' ▲' : ' ▼') : ''}</button></th>`;
    return `<div class="tie-lista"><table class="poe-table tie-tabla"><thead><tr>
      <th>Item</th>${cabecera('dias', tx`Días`)}${cabecera('precio', tx`Tu precio`)}${cabecera('mercado', tx`Mercado`)}
      <th class="tie-consejo">${tx`Consejo`}</th><th aria-label="${tx`Acciones`}"></th></tr></thead>
      <tbody>${visibles.map((a) => filaHtml(a, e, divisas, ocupado)).join('')}</tbody></table></div>
      <p class="tie-pie">${tx`El precio lo cambias tú en el juego.`}</p>`;
  }

  function barraHtml(e: EstadoTienda, ocupado: boolean): string {
    const leyendo = op.leyendo();
    const listo = op.hayLectura() && op.divisas() !== undefined;
    const cuantos = new Map<FiltroTienda, number>([['todos', e.anuncios.length]]);
    for (const a of e.anuncios) cuantos.set(filtroDe(a), (cuantos.get(filtroDe(a)) ?? 0) + 1);
    if (!cuantos.get(filtro)) filtro = 'todos';
    const filtros = !listo || !e.anuncios.length ? '' : FILTROS.filter(([id]) => cuantos.get(id)).map(([id, texto]) =>
      `<button type="button" class="tie-filtro" data-tie-filtro="${id}" aria-pressed="${filtro === id}">${texto}<span class="num">${cuantos.get(id)}</span></button>`).join('');

    const caros = listo ? pendientesCaros(e.anuncios).length : 0;
    const tanda = e.progreso
      ? `<span class="num" role="status">${tx`Tasando ${Math.min(e.progreso.hechos + 1, e.progreso.total)} de ${e.progreso.total}…`}</span><button type="button" class="btn btn-sm" data-tie-accion="parar">${tx`Parar`}</button>`
      : caros
        ? `<button type="button" class="btn btn-sm btn-trade" data-tie-accion="caros" title="${tx`Una búsqueda en el trade por cada uno`}"${ocupado ? ' disabled' : ''}>${ICO_BALANZA}${caros === 1 ? tx`Tasar el raro más caro` : tx`Tasar los ${caros} raros más caros`}</button>`
        : '';
    return `<div class="tie-barra"><div class="tie-filtros" role="group" aria-label="${tx`Filtrar por consejo`}">${filtros}</div>
      <div class="tie-acciones">${tanda}<span class="c-muted">${esc(op.fecha())}</span>
      <button type="button" class="btn-primary" data-tie-accion="actualizar" title="${tx`Lee tus pestañas públicas en el trade`}"${leyendo ? ' disabled' : ''}>${leyendo ? `<span class="trade-spinner" aria-hidden="true"></span><span>${esc(leyendo)}</span>` : tx`Actualizar`}</button></div></div>`;
  }

  function pintar(): void {
    const e = op.estado();
    const ocupado = Boolean(e.progreso) || e.buscando.length > 0;
    const aviso = op.aviso();
    const alto = op.raiz.querySelector('.tie-lista')?.scrollTop ?? 0;
    // Tras repintar, el foco vuelve al mismo botón.
    const foco = op.raiz.contains(document.activeElement)
      ? [...(document.activeElement as HTMLElement).attributes].find((a) => a.name.startsWith('data-tie-')) : undefined;
    op.raiz.innerHTML = barraHtml(e, ocupado)
      + (e.error ? `<div class="stash-alert is-error">${esc(e.error)}</div>` : '')
      + (aviso ? `<div class="stash-alert is-warn">${esc(aviso)}</div>` : '')
      + listaHtml(e, ocupado);
    const lista = op.raiz.querySelector('.tie-lista');
    if (lista) lista.scrollTop = alto;
    if (foco) op.raiz.querySelector<HTMLElement>(`[${foco.name}="${CSS.escape(foco.value)}"]`)?.focus({ preventScroll: true });
  }

  op.raiz.addEventListener('click', (ev) => {
    const boton = (ev.target as HTMLElement).closest<HTMLElement>('button');
    if (!boton) return;
    const { tieFiltro, tieOrden, tieTasar, tieUrl, tieAccion, tieVer } = boton.dataset;
    if (tieVer) { if (!abiertos.delete(tieVer)) abiertos.add(tieVer); }
    else if (tieFiltro) filtro = tieFiltro as FiltroTienda;
    else if (tieOrden) {
      sentido = orden === tieOrden ? (sentido === 1 ? -1 : 1) : -1;
      orden = tieOrden as Orden;
    } else {
      // Al tasar uno suelto se quiere ver lo que ha salido.
      if (tieTasar) { abiertos.add(tieTasar); op.tasar(tieTasar); }
      else if (tieUrl) op.abrirUrl(tieUrl);
      else if (tieAccion === 'caros') op.tasarCaros();
      else if (tieAccion === 'parar') op.parar();
      else if (tieAccion === 'actualizar') op.actualizar();
      return; // lo que cambie ya avisa para repintar
    }
    pintar();
    if (tieFiltro) op.raiz.querySelector('.tie-lista')?.scrollTo(0, 0);
  });

  return { pintar };
}
