// Vista «Mercado»: precios de poe.ninja por categorías, buscador, histórico y alertas de favoritos.
import './guia-vista.css'; // el aspecto de las fichas (.guia-carta)
import './mercado-vista.css';
import {
  evaluarFavorito,
  type Favorito,
  leerFavoritos,
  parsearObjetivo,
  ponerFavorito,
  quitarFavorito,
} from '../favoritos';
import { formatearCambio, svgSparkline, tendencia, textoDias, textoVentana } from '../grafico';
import { HistoricoLiga, type PuntoHistorico } from '../historico-liga';
import { COMA, LOCAL, tx } from '../i18n';
import {
  contarMercado,
  emblemasMercado,
  type FilaMercado,
  filasMercado,
  filtrarMercado,
  GRUPOS_MERCADO,
  historicoDe,
  lineaQueCoincide,
  nombreCategoria,
  ordenarMercado,
  ordenarPorCoincidencia,
  type OrdenMercado,
  serieDesdeInicio,
} from '../mercado';
import { abreviar, type Ninja, precioEn, type PrecioNinja, redondear, redondearCorto, textoRango, TIPOS_UNICOS } from '../ninja';
import { divergenciaMercados } from '../poe2economy';
import { ICO_BALANZA } from '../ico-balanza';
import { peticion } from '../red';
import { fichaMercado } from '../textos-mercado';
import { enlaceTradeMercado } from '../trade-mercado';
import { marco } from './fichas-guia';
import { leerAjustesTrade } from './trade-vista';

const TIPOS_GEMA: ReadonlySet<string> = new Set(['LineageSupportGems', 'UncutGems']);

/** Tooltip del item con el aspecto del juego; '' si no se sabe qué hace. */
function fichaHtml(p: PrecioNinja): string {
  const f = fichaMercado(p);
  if (!f) return '';
  const lineas = (l: readonly string[], cls: string) =>
    l.flatMap((t) => t.split('\n')).map((t) => `<p class="${cls}">${esc(t)}</p>`).join('');
  const cuerpo = [
    lineas(f.propiedades, 'is-tenue'),
    f.requisitos ? `<p><span class="is-tenue">${esc(tx('Requiere'))}</span> ${esc(f.requisitos)}</p>` : '',
    lineas(f.implicitos, 'is-mod'),
    lineas(f.efectos, 'is-mod'),
    f.posibles.length ? `<p class="is-tenue">${esc(tx('Puede traer'))}</p>${lineas(f.posibles, 'is-mod')}` : '',
    lineas(f.ambientacion ? [f.ambientacion] : [], 'mer-ambientacion'),
    lineas(f.uso ? [f.uso] : [], 'is-tenue'),
  ].filter(Boolean).join('<hr>');
  const arte = p.mods ? 'unique' : TIPOS_GEMA.has(p.tipo) ? 'gem' : 'white';
  return `<div class="guia-ficha mer-ficha">${marco(arte, undefined, p.nombre, p.base && p.base !== p.nombre ? p.base : '', cuerpo)}</div>`;
}

export interface OpcionesMercado {
  raiz: HTMLElement;
  ninja: () => Ninja | undefined;
  cargar: (forzar: boolean) => Promise<void>;
  actualizado: () => string;
  icono: (p: PrecioNinja, px?: number) => string;
  colorNombre: (tipo: string) => string;
  precioHtml: (texto: string) => string;
  /** Gráfica por días con los precios ya en esa moneda (id de poe.ninja). */
  grafico: (puntos: { dia: string; total: number }[], direccion: string, moneda: string) => string;
  abrirUrl: (url: string) => void;
  alCambiarFavoritos: () => void;
  avisar: (texto: string) => void;
}

const PAGINA = 100;
/** Categorías cuyo cambio es de 6 días en poe.ninja, y no de 7. */
const DE_UNICOS: ReadonlySet<string> = new Set(TIPOS_UNICOS);
const MONEDAS: readonly { id: string; nombre: string }[] = [
  { id: 'divine', nombre: 'Divine' },
  { id: 'exalted', nombre: 'Exalted' },
  { id: 'chaos', nombre: 'Chaos' },
];
const COLUMNAS: readonly { id: OrdenMercado; etiqueta: () => string }[] = [
  { id: 'nombre', etiqueta: () => tx('Item') },
  { id: 'precio', etiqueta: () => tx('Precio') },
  { id: 'cambio24h', etiqueta: () => tx('24 h') },
  { id: 'cambio', etiqueta: () => tx('7 días') },
  { id: 'volumen', etiqueta: () => tx('Volumen') },
];

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function esOrden(v: string | undefined): v is OrdenMercado {
  return v === 'nombre' || v === 'precio' || v === 'cambio24h' || v === 'cambio' || v === 'volumen';
}

export function crearMercado(o: OpcionesMercado): {
  mostrar(): Promise<void>;
  pintar(): void;
  abrirItem(nombre: string): void;
  abrirCategoria(id: string): void;
  abrirOrden(orden: OrdenMercado, descendente: boolean): void;
} {
  let categoria = 'Currency';
  let categoriaPrevia = 'Currency';
  let orden: OrdenMercado = 'precio';
  let descendente = true;
  let texto = '';
  let limite = PAGINA;
  let abierto = '';
  let modoGrafico: 'precio' | 'volumen' = 'precio';
  let cargando = false;
  let intentado = false;
  let cargaEnCurso: Promise<void> | null = null;
  let itemPendiente = '';
  let historico: { ninja: Ninja; liga: HistoricoLiga; listos: Map<string, PuntoHistorico[] | undefined> } | undefined;

  o.raiz.innerHTML = `<div class="view-header">
      <h1 class="view-title" id="heading-mercado">${esc(tx('Mercado'))}</h1>
      <div class="mer-estado">
        <span class="c-muted" data-mer-hora></span>
        <button type="button" data-mer-actualizar>${esc(tx('Actualizar'))}</button>
      </div>
    </div>
    <div class="mer-cols">
      <nav class="panel mer-cats" aria-label="${esc(tx('Categorías'))}" data-mer-cats></nav>
      <div class="panel mer-lista">
        <input type="search" class="history-search mer-buscar" data-mer-buscar placeholder="${esc(tx('Buscar por nombre o por lo que hace'))}" aria-label="${esc(tx('Buscar por nombre o por lo que hace'))}">
        <div class="table-wrap">
          <table class="poe-table mer-tabla">
            <thead>
              <tr>
                <th class="mer-col-fav" aria-label="${esc(tx('Favorito'))}"></th>
                <th data-mer-th="nombre"><button type="button" class="mer-orden" data-mer-orden="nombre"></button></th>
                <th class="ta-r" data-mer-th="precio"><button type="button" class="mer-orden" data-mer-orden="precio"></button></th>
                <th class="ta-r" data-mer-th="cambio24h"><button type="button" class="mer-orden" data-mer-orden="cambio24h"></button></th>
                <th class="ta-r" data-mer-th="cambio"><button type="button" class="mer-orden" data-mer-orden="cambio"></button></th>
                <th class="ta-r" data-mer-th="volumen"><button type="button" class="mer-orden" data-mer-orden="volumen"></button></th>
                <th class="mer-col-trade" aria-label="${esc(tx('Trade'))}"></th>
              </tr>
            </thead>
            <tbody data-mer-filas></tbody>
          </table>
          <button type="button" class="mer-mas" data-mer-mas hidden></button>
        </div>
      </div>
    </div>`;

  const horaEl = o.raiz.querySelector<HTMLElement>('[data-mer-hora]')!;
  const btnActualizar = o.raiz.querySelector<HTMLButtonElement>('[data-mer-actualizar]')!;
  const catsEl = o.raiz.querySelector<HTMLElement>('[data-mer-cats]')!;
  const buscarEl = o.raiz.querySelector<HTMLInputElement>('[data-mer-buscar]')!;
  const listaEl = o.raiz.querySelector<HTMLElement>('.table-wrap')!;
  const tbody = o.raiz.querySelector<HTMLTableSectionElement>('[data-mer-filas]')!;
  const btnMas = o.raiz.querySelector<HTMLButtonElement>('[data-mer-mas]')!;
  const cabeceras = [...o.raiz.querySelectorAll<HTMLTableCellElement>('[data-mer-th]')];

  function mapaFavoritos(): Map<string, Favorito> {
    const mapa = new Map<string, Favorito>();
    for (const f of leerFavoritos()) mapa.set(f.nombre.toLowerCase(), f);
    return mapa;
  }

  function buscarFilaDom(clave: string): HTMLTableRowElement | undefined {
    return [...tbody.querySelectorAll<HTMLTableRowElement>('tr.mer-fila')]
      .find((tr) => tr.dataset.merItem?.toLowerCase() === clave);
  }

  function pintarCabeceras(): void {
    for (const th of cabeceras) {
      const id = th.dataset.merTh;
      const col = COLUMNAS.find((c) => c.id === id);
      const btn = th.querySelector<HTMLButtonElement>('[data-mer-orden]');
      if (!col || !btn) continue;
      const activa = orden === col.id;
      th.setAttribute('aria-sort', activa ? (descendente ? 'descending' : 'ascending') : 'none');
      const etiqueta = col.id === 'cambio' ? textoDias(DE_UNICOS.has(categoria) ? 6 : 7) : col.etiqueta();
      btn.innerHTML = `${esc(etiqueta)}${activa ? ` <span class="mer-flecha" aria-hidden="true">${descendente ? '▼' : '▲'}</span>` : ''}`;
    }
  }

  function pintarCategorias(
    cuentas: Map<string, number>,
    emblemas: Map<string, PrecioNinja>,
    conBusqueda: boolean,
  ): void {
    const boton = (id: string, nombre: string, simbolo = '') => {
      const emblema = emblemas.get(id);
      const n = cuentas.get(id) ?? 0;
      const vacia = conBusqueda && n === 0;
      return `<button type="button" class="mer-cat${vacia ? ' is-vacia' : ''}" data-mer-cat="${esc(id)}" aria-pressed="${categoria === id}">
        <span class="mer-cat-ico" aria-hidden="true">${emblema ? o.icono(emblema, 20) : simbolo}</span>
        <span class="mer-cat-nom">${esc(nombre)}</span>
        <span class="num">${n.toLocaleString(LOCAL)}</span>
      </button>`;
    };
    const gruposHtml = GRUPOS_MERCADO.map(
      (g) => `<div class="mer-grupo">${esc(g.titulo)}</div>${g.categorias.map((c) => boton(c.id, c.nombre)).join('')}`,
    ).join('');
    catsEl.innerHTML = boton('', tx('Todo'), '☰') + boton('favoritos', tx('Favoritos'), '★') + gruposHtml;
  }

  /** Histórico de toda la liga si ya ha llegado. Si no, lo pide y repinta al recibirlo; mientras, quedan los 7 días. */
  function historicoLiga(p: PrecioNinja, ninja: Ninja): PuntoHistorico[] | undefined {
    if (historico?.ninja !== ninja) historico = { ninja, liga: new HistoricoLiga(peticion, ninja.liga), listos: new Map() };
    const { liga, listos } = historico;
    if (!listos.has(p.nombre)) {
      listos.set(p.nombre, undefined);
      liga.puntos(p, ninja.divisas.monedaDe(p), ninja.divisas, hoyLocal()).then(
        (puntos) => {
          if (!puntos.length) return;
          listos.set(p.nombre, puntos);
          if (abierto === p.nombre.toLowerCase() && historico?.listos === listos) pintar();
        },
        () => listos.delete(p.nombre), // sin conexión con poe2scout: se vuelve a intentar al abrirlo otra vez
      );
    }
    return listos.get(p.nombre);
  }

  function detalleHtml(fila: FilaMercado, ninja: Ninja, fav: Favorito | undefined): string {
    const p = fila.precio;
    const divisas = ninja.divisas;
    const moneda = divisas.monedaDe(p);
    const tasa = divisas.tasas.get(moneda) ?? 1;
    const deLiga = historicoLiga(p, ninja);
    const puntos = deLiga ?? historicoDe(p, hoyLocal()).map((x) => ({ dia: x.dia, total: x.total * tasa }));
    const cambio = deLiga ? (deLiga[deLiga.length - 1].total / deLiga[0].total - 1) * 100 : p.serie?.cambio;
    const tieneVolumen = Boolean(deLiga?.some((x) => (x.volumen ?? 0) > 0));
    const modoActivo = modoGrafico === 'volumen' && tieneVolumen ? 'volumen' : 'precio';
    const selectorGrafHtml = tieneVolumen
      ? `<div class="mer-graf-tabs" role="group" aria-label="${esc(tx('Tipo de gráfica'))}">
          <button type="button" class="mer-graf-tab" data-mer-graf="precio" aria-pressed="${modoActivo === 'precio'}">${esc(tx('Precio'))}</button>
          <button type="button" class="mer-graf-tab" data-mer-graf="volumen" aria-pressed="${modoActivo === 'volumen'}">${esc(tx('Volumen'))}</button>
        </div>`
      : '';
    const nota = modoActivo === 'volumen'
      ? tx('Volumen diario desde el inicio de la liga, según poe2scout')
      : deLiga
        ? tx('Precio medio de cada día de la liga, según poe2scout; el último es el de ahora')
        : tx('Aproximado: sale del cambio de cada día que da poe.ninja');
    const crudosVol = modoActivo === 'volumen' && deLiga
      ? deLiga
          .filter((x) => typeof x.volumen === 'number' && Number.isFinite(x.volumen))
          .map((x) => ({ dia: x.dia, total: x.volumen! }))
      : [];
    const maxVol = crudosVol.reduce((m, x) => Math.max(m, x.total), 0);
    const [escalaVol, unidadVol] = maxVol >= 1_000_000
      ? [1_000_000, 'M']
      : maxVol >= 1_000
        ? [1_000, 'k']
        : [1, 'u.'];
    const puntosVol = crudosVol.map((x) => ({
      dia: x.dia,
      total: Number((x.total / escalaVol).toFixed(escalaVol > 1 ? 1 : 0)),
    }));
    const cambioVol = puntosVol.length >= 2 && puntosVol[0].total > 0
      ? (puntosVol[puntosVol.length - 1].total / puntosVol[0].total - 1) * 100
      : undefined;
    const grafHtml = modoActivo === 'volumen' && puntosVol.length
      ? `${selectorGrafHtml}<div class="graf-dias" title="${esc(nota)}">${o.grafico(puntosVol, cambioVol === undefined ? 'igual' : tendencia(cambioVol), unidadVol)}</div>`
      : puntos.length
        ? `${selectorGrafHtml}<div class="graf-dias" title="${esc(nota)}">${o.grafico(puntos, cambio === undefined ? 'igual' : tendencia(cambio), moneda)}</div>`
        : `<div class="mer-nota c-muted">${esc(tx('Sin histórico de precios.'))}</div>`;

    const preciosHtml = MONEDAS
      .filter((m) => m.id === divisas.primaria || Boolean(divisas.tasas.get(m.id)))
      .map((m) => `<div class="mer-precio-par"><dt>${esc(m.nombre)}</dt><dd class="num">${o.precioHtml(precioEn(divisas, p.valor, m.id).texto)}</dd></div>`)
      .join('');

    const tieneObj = fav !== undefined && fav.cantidad !== undefined && fav.divisa !== undefined;
    const valorObj = tieneObj ? String(fav.cantidad).replace('.', COMA) : '';
    const divisaObj = tieneObj ? fav.divisa! : (MONEDAS.some((m) => m.id === moneda) ? moneda : 'divine');
    const opcionesDivisa = MONEDAS
      .map((m) => `<option value="${m.id}"${m.id === divisaObj ? ' selected' : ''}>${esc(m.nombre)}</option>`)
      .join('');

    const enlaceHtml = [
      p.enlace
        ? `<button type="button" class="btn-link mer-enlace" data-mer-url="${esc(p.enlace)}">${esc(p.fuente === 'poe2economy' ? tx('Ver en POE 2 Economy') : tx('Ver en poe.ninja'))} ↗</button>`
        : '',
      p.economia?.url && p.fuente !== 'poe2economy'
        ? `<button type="button" class="btn-link mer-enlace" data-mer-url="${esc(p.economia.url)}">POE 2 Economy ↗</button>`
        : '',
    ].filter(Boolean).join('');

    const eco = p.economia;
    const rango24hHtml = eco?.range24h
      ? `<div class="mer-precio-par"><dt>${esc(tx('Rango 24 h'))}</dt><dd class="num">${o.precioHtml(textoRango(divisas, eco.range24h[0], eco.range24h[1], moneda))}</dd></div>`
      : '';
    const divMerc = eco ? divergenciaMercados(eco.markets) : undefined;
    const totalVol24h = eco?.markets.reduce((s, m) => s + Math.max(0, m.traded24h), 0) ?? 0;
    let barraVolHtml = '';
    if (eco?.markets.length && totalVol24h > 0) {
      let x = 0;
      const rects = eco.markets
        .filter((m) => m.traded24h > 0)
        .map((m) => {
          const w = (m.traded24h / totalVol24h) * 100;
          const pct = Math.round(w);
          const nombreM = MONEDAS.find((c) => c.id === m.currency)?.nombre ?? m.currency;
          const seg = `<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="6" class="mer-bar-seg is-${m.currency}"><title>${esc(`${nombreM}: ${redondearCorto(m.traded24h)} u. (${pct} %)`) }</title></rect>`;
          x += w;
          return seg;
        })
        .join('');
      barraVolHtml = `<svg class="mer-vol-bar" viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label="${esc(tx('Distribución de volumen 24 h por moneda'))}">${rects}</svg>`;
    }
    const mercadosHtml = eco?.markets.length
      ? `<div class="mer-mercados">
          <div class="mer-mercados-cab">
            <span class="mer-mercados-tit">${esc(tx('Mercados (24 h)'))}${divMerc && divMerc >= 1.25 ? ` <span class="mer-div-aviso" title="${esc(tx('Diferencia notable entre monedas en el Currency Exchange'))}">×${divMerc.toFixed(1)}</span>` : ''}</span>
            <div class="mer-mercados-chips">${eco.markets.map((m) => {
              const nombreM = MONEDAS.find((c) => c.id === m.currency)?.nombre ?? m.currency;
              const eq = m.currency !== 'divine' ? ` (≈ ${divisas.formatear(m.divine)})` : '';
              const vol = m.traded24h > 0 ? `${redondearCorto(m.traded24h)} u.` : '—';
              const pct = totalVol24h > 0 && m.traded24h > 0 ? `${Math.round((m.traded24h / totalVol24h) * 100)}%` : '';
              return `<span class="mer-merc-chip${m.fewTrades ? ' is-dudoso' : ''}" title="${esc(`${nombreM}${eq} · ${vol}`)}"><i class="mer-merc-dot is-${m.currency}" aria-hidden="true"></i><span class="mer-merc-mon">${esc(nombreM)}</span><span class="num">${o.precioHtml(`${redondear(m.price)} ${abreviar(m.currency)}`)}</span>${pct ? `<span class="mer-merc-meta c-muted num">${esc(pct)}</span>` : ''}</span>`;
            }).join('')}</div>
          </div>
          ${barraVolHtml}
        </div>`
      : '';

    const variantes = fila.variantes > 1 ? ninja.buscarUnico(p.nombre).slice(0, 8) : [];
    const variantesHtml = variantes.length
      ? `<ul class="mer-variantes">${variantes.map((v) => {
          const etq = [v.base, v.variante].filter(Boolean).join(' · ') || v.nombre;
          const ofertas = v.ofertas !== undefined
            ? esc(tx`${v.ofertas.toLocaleString(LOCAL)} ofertas`)
            : '—';
          return `<li class="mer-var-fila"><span class="mer-var-etq">${esc(etq)}</span><span class="mer-var-precio num">${o.precioHtml(divisas.formatear(v.valor))}</span><span class="mer-var-of c-muted num">${ofertas}</span></li>`;
        }).join('')}</ul>`
      : '';

    return `<tr class="mer-detalle"><td colspan="7">
      <div class="mer-det-cols">
        <div class="mer-det-izq">
          <div class="mer-det-info">
              ${preciosHtml || rango24hHtml ? `<dl class="mer-precios">${preciosHtml}${rango24hHtml}</dl>` : ''}
              <form class="mer-alerta" data-mer-alerta="${esc(p.nombre)}">
                <label class="mer-alerta-etq" for="mer-obj-input">${esc(tx('Avisar si baja a'))}</label>
                <div class="mer-alerta-campos">
                  <input type="text" id="mer-obj-input" name="objetivo" inputmode="decimal" value="${esc(valorObj)}" placeholder="${esc(tx('ej. 0,6'))}">
                  <select name="divisa" aria-label="${esc(tx('Divisa'))}">${opcionesDivisa}</select>
                  <button type="submit">${esc(tx('Guardar'))}</button>
                  ${tieneObj ? `<button type="button" data-mer-quitar-alerta="${esc(p.nombre)}">${esc(tx('Quitar alerta'))}</button>` : ''}
                </div>
              </form>
          </div>
          ${mercadosHtml}
          <div class="mer-det-graf">${grafHtml}</div>
        </div>
        <div class="mer-det-der">${fichaHtml(p)}${enlaceHtml ? `<div class="mer-det-pie">${enlaceHtml}</div>` : ''}</div>
      </div>
      ${variantesHtml}
    </td></tr>`;
  }

  function filaHtml(fila: FilaMercado, ninja: Ninja, fav: Favorito | undefined, mostrarCat: boolean): string {
    const p = fila.precio;
    const esFav = fav !== undefined;
    const tieneObj = esFav && fav.cantidad !== undefined && fav.divisa !== undefined;
    const alcanzado = tieneObj ? evaluarFavorito(fav, ninja).alcanzado : false;
    const estaAbierta = abierto === p.nombre.toLowerCase();

    const sub = [
      p.base && p.base !== p.nombre ? p.base : '',
      fila.variantes > 1 ? tx`${fila.variantes} variantes` : '',
      mostrarCat ? nombreCategoria(p.tipo) : '',
    ].filter(Boolean).join(' · ');

    const pista = texto.trim() ? lineaQueCoincide(fila, texto) : '';

    const objHtml = tieneObj
      ? `<div class="mer-objetivo c-muted num">${alcanzado ? '✓ ' : ''}${o.precioHtml(`≤ ${redondear(fav.cantidad!)} ${abreviar(fav.divisa!)}`)}</div>`
      : '';

    const c24 = p.economia?.change24h;
    const cambio24hHtml = typeof c24 === 'number' && Number.isFinite(c24)
      ? `<td class="ta-r num mer-col-24h${p.economia?.thinMarket ? ' is-dudoso' : ''}" title="${esc(p.economia?.thinMarket ? tx('Mercado poco líquido (POE 2 Economy)') : tx('Cambio en las últimas 24 h (POE 2 Economy)'))}"><span class="mer-cambio ${tendencia(c24)}">${esc(formatearCambio(c24))}</span></td>`
      : '<td class="ta-r num mer-col-24h"><span class="c-muted">—</span></td>';

    const cambioHtml = p.serie
      ? `<td class="ta-r num mer-col-cambio${fila.fiable ? '' : ' is-dudoso'}" title="${esc([textoVentana(p.serie, ninja.divisas.nombres), fila.fiable ? '' : tx('Poco mercado: el cambio es poco fiable')].filter(Boolean).join('. '))}">
          <span class="mer-cambio-wrap">${svgSparkline(serieDesdeInicio(p.serie), '', 72, 22)}<span class="mer-cambio ${tendencia(p.serie.cambio)}">${esc(formatearCambio(p.serie.cambio))}</span></span>
        </td>`
      : '<td class="ta-r num mer-col-cambio"><span class="c-muted">—</span></td>';

    const thinBadge = p.economia?.thinMarket
      ? ` <span class="mer-thin" title="${esc(p.economia.updatedAt ? tx`Mercado poco líquido · Último trade: ${p.economia.updatedAt.slice(0, 10)}` : tx('Mercado poco líquido'))}">!</span>`
      : '';

    const volumenHtml = p.volumen !== undefined
      ? o.precioHtml(`${redondear(p.volumen)} ${abreviar(ninja.divisas.primaria)}`)
      : p.ofertas !== undefined
        ? esc(tx`${p.ofertas.toLocaleString(LOCAL)} ofertas`)
        : '<span class="c-muted">—</span>';

    const titFav = esFav ? tx('Quitar de favoritos') : tx('Añadir a favoritos');
    return `<tr class="mer-fila${alcanzado ? ' is-hit' : ''}${estaAbierta ? ' is-abierta' : ''}" data-mer-item="${esc(p.nombre)}" data-mer-tipo="${esc(p.tipo)}" tabindex="0" aria-expanded="${estaAbierta}">
        <td class="mer-col-fav"><button type="button" class="mer-estrella" data-mer-fav="${esc(p.nombre)}" aria-pressed="${esFav}" title="${esc(titFav)}" aria-label="${esc(titFav)}">${esFav ? '★' : '☆'}</button></td>
        <td>
          <span class="item-cell">
            ${o.icono(p)}
            <span class="mer-item-txt">
              <span class="mer-nombre ${esc(o.colorNombre(p.tipo))}">${esc(p.nombre)}${thinBadge}</span>
              ${sub ? `<span class="mer-sub c-muted">${esc(sub)}</span>` : ''}
              ${pista ? `<span class="mer-pista" title="${esc(pista)}">${esc(pista)}</span>` : ''}
            </span>
          </span>
        </td>
        <td class="ta-r num mer-col-precio">
          <div class="mer-precio">${o.precioHtml(ninja.divisas.formatear(p.valor))}</div>
          ${objHtml}
        </td>
        ${cambio24hHtml}
        ${cambioHtml}
        <td class="ta-r num mer-col-vol">${volumenHtml}</td>
        <td class="mer-col-trade"><button type="button" class="mer-trade-ico btn-trade" data-mer-trade="${esc(p.nombre)}" title="${esc(tx('Buscar en el trade'))}" aria-label="${esc(tx('Buscar en el trade'))}">${ICO_BALANZA}</button></td>
      </tr>${estaAbierta ? detalleHtml(fila, ninja, fav) : ''}`;
  }

  /** Repinta sin perder el precio que se esté escribiendo (los precios se renuevan solos cada hora). */
  function pintar(): void {
    const campo = document.activeElement;
    const escrito = campo instanceof HTMLInputElement && campo.id === 'mer-obj-input' ? campo.value : undefined;
    pintarTodo();
    const nuevo = escrito === undefined ? null : tbody.querySelector<HTMLInputElement>('#mer-obj-input');
    if (nuevo) {
      nuevo.value = escrito!;
      nuevo.focus();
    }
  }

  function pintarTodo(): void {
    const hora = o.actualizado();
    horaEl.textContent = hora ? tx`Actualizado a las ${hora}` : '';
    btnActualizar.disabled = cargando;
    pintarCabeceras();

    const ninja = o.ninja();
    const todas = ninja ? filasMercado(ninja) : [];
    const favs = mapaFavoritos();
    const setFavs = new Set(favs.keys());
    const conBusqueda = texto.trim().length > 0;

    pintarCategorias(contarMercado(todas, texto, setFavs), emblemasMercado(todas), conBusqueda);

    if (!todas.length || !ninja) {
      const msg = cargando || !intentado
        ? tx('Cargando precios…')
        : tx('No se pudieron cargar los precios.');
      tbody.innerHTML = `<tr class="mer-vacio"><td colspan="7">${esc(msg)}</td></tr>`;
      btnMas.hidden = true;
      return;
    }

    const filtradas = filtrarMercado(todas, { texto, categoria, favoritos: setFavs });
    const ordenadas = ordenarPorCoincidencia(ordenarMercado(filtradas, orden, descendente), texto);

    if (!ordenadas.length) {
      const msg = categoria === 'favoritos' && !conBusqueda
        ? tx('Sin favoritos. Pulsa la estrella de un item para seguir su precio.')
        : tx('Ningún item coincide.');
      tbody.innerHTML = `<tr class="mer-vacio"><td colspan="7">${esc(msg)}</td></tr>`;
      btnMas.hidden = true;
      return;
    }

    const mostrarCat = categoria === '' || categoria === 'favoritos' || conBusqueda;
    const visibles = ordenadas.slice(0, limite);
    tbody.innerHTML = visibles
      .map((f) => filaHtml(f, ninja, favs.get(f.precio.nombre.toLowerCase()), mostrarCat))
      .join('');

    const restantes = ordenadas.length - visibles.length;
    btnMas.hidden = restantes <= 0;
    if (restantes > 0) btnMas.textContent = `${tx('Ver más')} (${restantes.toLocaleString(LOCAL)})`;
  }

  function ejecutarCarga(forzar: boolean): Promise<void> {
    if (cargaEnCurso) return cargaEnCurso;
    cargando = true;
    pintar();
    cargaEnCurso = Promise.resolve()
      .then(() => o.cargar(forzar))
      .catch(() => { /* sin datos: se muestra el aviso al pintar */ })
      .finally(() => {
        cargando = false;
        intentado = true;
        cargaEnCurso = null;
        pintar();
        if (itemPendiente) {
          const pendiente = itemPendiente;
          itemPendiente = '';
          abrirItem(pendiente);
        }
      });
    return cargaEnCurso;
  }

  function mostrar(): Promise<void> {
    return ejecutarCarga(false);
  }

  function abrirItem(nombre: string): void {
    const limpio = nombre.trim();
    if (!limpio) return;
    texto = '';
    buscarEl.value = '';
    const ninja = o.ninja();
    const todas = ninja ? filasMercado(ninja) : [];
    if (!todas.length) {
      if (!intentado || cargando) itemPendiente = limpio;
      categoria = '';
      categoriaPrevia = '';
      abierto = limpio.toLowerCase();
      pintar();
      return;
    }
    const clave = limpio.toLowerCase();
    const encontrada = todas.find((f) => f.precio.nombre.toLowerCase() === clave);
    itemPendiente = !encontrada && cargando ? limpio : '';
    categoria = encontrada ? encontrada.precio.tipo : '';
    categoriaPrevia = categoria;
    abierto = encontrada ? encontrada.precio.nombre.toLowerCase() : clave;

    const favs = mapaFavoritos();
    const filtradas = filtrarMercado(todas, { texto: '', categoria, favoritos: new Set(favs.keys()) });
    const ordenadas = ordenarMercado(filtradas, orden, descendente);
    const idx = ordenadas.findIndex((f) => f.precio.nombre.toLowerCase() === abierto);
    limite = idx >= PAGINA ? Math.ceil((idx + 1) / PAGINA) * PAGINA : PAGINA;

    pintar();
    buscarFilaDom(abierto)?.scrollIntoView({ block: 'center' });
  }

  function abrirCategoria(id: string): void {
    texto = '';
    buscarEl.value = '';
    categoria = id;
    categoriaPrevia = id;
    limite = PAGINA;
    abierto = '';
    pintar();
    listaEl.scrollTop = 0;
  }

  function abrirOrden(nuevoOrden: OrdenMercado, nuevoDescendente: boolean): void {
    orden = nuevoOrden;
    descendente = nuevoDescendente;
    abrirCategoria('');
  }

  function guardar(f: Favorito): void {
    if (!ponerFavorito(f)) o.avisar(tx('No caben más favoritos: quita alguno.'));
    pintar();
    o.alCambiarFavoritos();
  }

  function alternarDetalle(nombre: string, devolverFoco: boolean): void {
    const clave = nombre.toLowerCase();
    abierto = abierto === clave ? '' : clave;
    pintar();
    // Al abrir uno de los de abajo, que su detalle no quede fuera de la vista.
    tbody.querySelector('.mer-detalle')?.scrollIntoView({ block: 'nearest' });
    if (devolverFoco) buscarFilaDom(clave)?.focus();
  }

  // Un solo listener por evento con delegación en la raíz.
  o.raiz.addEventListener('click', (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;

    if (el.closest('[data-mer-actualizar]')) {
      void ejecutarCarga(true);
      return;
    }

    const catBtn = el.closest<HTMLElement>('[data-mer-cat]');
    if (catBtn) {
      categoria = catBtn.dataset.merCat ?? '';
      if (!texto.trim()) categoriaPrevia = categoria;
      limite = PAGINA;
      pintar();
      listaEl.scrollTop = 0;
      return;
    }

    const grafBtn = el.closest<HTMLElement>('[data-mer-graf]');
    if (grafBtn) {
      const m = grafBtn.dataset.merGraf;
      if (m === 'precio' || m === 'volumen') {
        modoGrafico = m;
        pintar();
      }
      return;
    }

    const ordenBtn = el.closest<HTMLElement>('[data-mer-orden]');
    if (ordenBtn && esOrden(ordenBtn.dataset.merOrden)) {
      const col = ordenBtn.dataset.merOrden;
      if (orden === col) descendente = !descendente;
      else {
        orden = col;
        descendente = col !== 'nombre';
      }
      limite = PAGINA;
      pintar();
      listaEl.scrollTop = 0;
      return;
    }

    if (el.closest('[data-mer-mas]')) {
      limite += PAGINA;
      pintar();
      return;
    }

    const tradeBtn = el.closest<HTMLElement>('[data-mer-trade]');
    if (tradeBtn?.dataset.merTrade) {
      const ninja = o.ninja();
      const clave = tradeBtn.dataset.merTrade.toLowerCase();
      const p = ninja && filasMercado(ninja).find((f) => f.precio.nombre.toLowerCase() === clave)?.precio;
      if (p) void enlaceTradeMercado(peticion, leerAjustesTrade().ligaTrade || ninja.liga, p).then(o.abrirUrl);
      return;
    }

    const urlBtn = el.closest<HTMLElement>('[data-mer-url]');
    if (urlBtn?.dataset.merUrl) {
      o.abrirUrl(urlBtn.dataset.merUrl);
      return;
    }

    const quitarBtn = el.closest<HTMLElement>('[data-mer-quitar-alerta]');
    if (quitarBtn?.dataset.merQuitarAlerta) {
      guardar({ nombre: quitarBtn.dataset.merQuitarAlerta });
      return;
    }

    const favBtn = el.closest<HTMLElement>('[data-mer-fav]');
    if (favBtn?.dataset.merFav) {
      const nombre = favBtn.dataset.merFav;
      if (!mapaFavoritos().has(nombre.toLowerCase())) return guardar({ nombre });
      quitarFavorito(nombre);
      pintar();
      o.alCambiarFavoritos();
      return;
    }

    const fila = el.closest<HTMLElement>('tr.mer-fila[data-mer-item]');
    if (fila?.dataset.merItem) {
      alternarDetalle(fila.dataset.merItem, false);
    }
  });

  o.raiz.addEventListener('input', (e) => {
    if (e.target !== buscarEl) return;
    const antes = texto.trim();
    texto = buscarEl.value;
    const ahora = texto.trim();
    if (!antes && ahora) {
      categoriaPrevia = categoria;
      categoria = '';
    } else if (antes && !ahora) {
      categoria = categoriaPrevia;
    }
    limite = PAGINA;
    pintar();
    listaEl.scrollTop = 0;
  });

  o.raiz.addEventListener('submit', (e) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement) || !form.dataset.merAlerta) return;
    e.preventDefault();
    const nombre = form.dataset.merAlerta;
    const datos = new FormData(form);
    const escrito = String(datos.get('objetivo') ?? '').trim();
    const elegida = String(datos.get('divisa') ?? 'divine');
    const obj = escrito ? parsearObjetivo(/[a-z]/i.test(escrito) ? escrito : `${escrito} ${elegida}`) : undefined;
    if (!obj) {
      o.avisar(tx('Precio no válido: escribe solo la cantidad, por ejemplo 0,6'));
      return;
    }
    guardar({ nombre, cantidad: obj.cantidad, divisa: obj.divisa });
  });

  o.raiz.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target;
    if (!(el instanceof HTMLElement) || !el.matches('tr.mer-fila[data-mer-item]')) return;
    e.preventDefault();
    if (el.dataset.merItem) alternarDetalle(el.dataset.merItem, true);
  });

  pintar();

  return { mostrar, pintar, abrirItem, abrirCategoria, abrirOrden };
}
