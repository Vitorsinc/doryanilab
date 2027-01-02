// Vista «Mercado»: precios de poe.ninja por categorías, pulso bursátil, filtros rápidos, gráfica interactiva y alertas.
import './guia-vista.css'; // el aspecto de las fichas (.guia-carta)
import './mercado-vista.css';
import {
  type DireccionAlerta,
  evaluarFavorito,
  type Favorito,
  leerFavoritos,
  parsearObjetivo,
  ponerFavorito,
  quitarFavorito,
} from '../favoritos';
import { formatearCambio, posicionEnRango, svgSparkline, tendencia, textoDias, textoVentana } from '../grafico';
import { cifraEje, construirGraficoMercado, type PuntoCrosshair, type RangoGrafico } from '../grafico-mercado';
import { HistoricoLiga, type PuntoHistorico } from '../historico-liga';
import { COMA, LOCAL, tx } from '../i18n';
import {
  contarMercado,
  emblemasMercado,
  type FilaMercado,
  filasMercado,
  filtrarMercado,
  type FiltroRapidoMercado,
  GRUPOS_MERCADO,
  historicoDe,
  lineaQueCoincide,
  nombreCategoria,
  ordenarMercado,
  ordenarPorCoincidencia,
  type OrdenMercado,
  proporcionVolumen,
  pulsoMercado,
  serieDesdeInicio,
} from '../mercado';
import { abreviar, type Ninja, precioEn, type PrecioNinja, redondear, redondearCorto, TIPOS_UNICOS } from '../ninja';
import { divergenciaMercados } from '../poe2economy';
import { resumenModsTablet, tipoTabletDeNombre, type ModTablet, type TipoTablet } from '../tablets';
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
  abrirRegexTablet?: (tipo: TipoTablet) => void;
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
const FILTROS_RAPIDOS: readonly { id: Exclude<FiltroRapidoMercado, ''>; etiqueta: () => string }[] = [
  { id: 'subiendo', etiqueta: () => tx('Subiendo') },
  { id: 'bajando', etiqueta: () => tx('Bajando') },
  { id: 'liquidos', etiqueta: () => tx('Solo líquidos') },
  { id: 'alertas', etiqueta: () => tx('Con alerta') },
];

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function esOrden(v: string | undefined): v is OrdenMercado {
  return v === 'nombre' || v === 'precio' || v === 'cambio24h' || v === 'cambio' || v === 'volumen';
}

function esRango(v: string | undefined): v is RangoGrafico {
  return v === '7d' || v === '30d' || v === 'liga';
}

function esRapido(v: string | undefined): v is Exclude<FiltroRapidoMercado, ''> {
  return v === 'subiendo' || v === 'bajando' || v === 'liquidos' || v === 'alertas';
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
  let rapido: FiltroRapidoMercado = '';
  let limite = PAGINA;
  let abierto = '';
  let rangoGrafico: RangoGrafico = '30d';
  let monedaGrafico: '' | 'divine' | 'exalted' = '';
  let mostrarMedia7 = false;
  let seqGrafico = 0;
  let cargando = false;
  let intentado = false;
  let cargaEnCurso: Promise<void> | null = null;
  let itemPendiente = '';
  let historico: { ninja: Ninja; liga: HistoricoLiga; listos: Map<string, PuntoHistorico[] | undefined> } | undefined;
  const cacheCrosshair = new WeakMap<Element, PuntoCrosshair[]>();

  o.raiz.innerHTML = `<div class="view-header">
      <h1 class="view-title" id="heading-mercado">${esc(tx('Mercado'))}</h1>
      <div class="mer-estado">
        <span class="c-muted" data-mer-hora></span>
        <button type="button" data-mer-actualizar>${esc(tx('Actualizar'))}</button>
      </div>
    </div>
    <div class="panel mer-pulso" data-mer-pulso hidden aria-label="${esc(tx('Pulso del mercado'))}"></div>
    <div class="mer-cols">
      <nav class="panel mer-cats" aria-label="${esc(tx('Categorías'))}" data-mer-cats></nav>
      <div class="panel mer-lista">
        <div class="mer-controles">
          <input type="search" class="history-search mer-buscar" data-mer-buscar placeholder="${esc(tx('Buscar por nombre o por lo que hace'))}" aria-label="${esc(tx('Buscar por nombre o por lo que hace'))}">
          <div class="mer-filtros" role="group" aria-label="${esc(tx('Filtros rápidos'))}" data-mer-filtros></div>
        </div>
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
  const pulsoEl = o.raiz.querySelector<HTMLElement>('[data-mer-pulso]')!;
  const catsEl = o.raiz.querySelector<HTMLElement>('[data-mer-cats]')!;
  const buscarEl = o.raiz.querySelector<HTMLInputElement>('[data-mer-buscar]')!;
  const filtrosEl = o.raiz.querySelector<HTMLElement>('[data-mer-filtros]')!;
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

  function pintarFiltros(conAlertas: boolean): void {
    filtrosEl.innerHTML = FILTROS_RAPIDOS.map((f) => {
      const deshab = f.id === 'alertas' && !conAlertas && rapido !== 'alertas';
      return `<button type="button" class="mer-chip-filtro" data-mer-rapido="${f.id}" aria-pressed="${rapido === f.id}"${deshab ? ' disabled' : ''}>${esc(f.etiqueta())}</button>`;
    }).join('');
  }

  function pintarPulso(todas: readonly FilaMercado[], ninja: Ninja | undefined): void {
    if (!todas.length || !ninja) {
      pulsoEl.hidden = true;
      pulsoEl.innerHTML = '';
      return;
    }
    const divisas = ninja.divisas;
    const tasas: string[] = [];
    const ex = divisas.tasas.get('exalted');
    if (ex) tasas.push(`<span class="mer-pulso-tasa num">${o.precioHtml(`1 ${abreviar('divine')} = ${redondear(ex)} ${abreviar('exalted')}`)}</span>`);
    const ch = divisas.tasas.get('chaos');
    if (ch) tasas.push(`<span class="mer-pulso-tasa num">${o.precioHtml(`1 ${abreviar('divine')} = ${redondear(ch)} ${abreviar('chaos')}`)}</span>`);

    const p = pulsoMercado(todas);
    const botones: string[] = [];
    if (p.mayorSubida) {
      const f = p.mayorSubida.fila.precio;
      botones.push(`<button type="button" class="mer-pulso-item" data-mer-salto="${esc(f.nombre)}">`
        + `<span class="mer-pulso-etq c-muted">${esc(tx('Subida'))}</span>`
        + `<span class="mer-pulso-nom">${esc(f.nombre)}</span>`
        + `<span class="mer-cambio sube num">${esc(formatearCambio(p.mayorSubida.cambio))}</span>`
        + `</button>`);
    }
    if (p.mayorBajada) {
      const f = p.mayorBajada.fila.precio;
      botones.push(`<button type="button" class="mer-pulso-item" data-mer-salto="${esc(f.nombre)}">`
        + `<span class="mer-pulso-etq c-muted">${esc(tx('Caída'))}</span>`
        + `<span class="mer-pulso-nom">${esc(f.nombre)}</span>`
        + `<span class="mer-cambio baja num">${esc(formatearCambio(p.mayorBajada.cambio))}</span>`
        + `</button>`);
    }
    if (p.masVolumen) {
      const f = p.masVolumen.precio;
      const vol = f.volumen !== undefined ? o.precioHtml(`${redondearCorto(f.volumen)} ${abreviar(divisas.primaria)}`) : '';
      botones.push(`<button type="button" class="mer-pulso-item" data-mer-salto="${esc(f.nombre)}">`
        + `<span class="mer-pulso-etq c-muted">${esc(tx('Más operado'))}</span>`
        + `<span class="mer-pulso-nom">${esc(f.nombre)}</span>`
        + (vol ? `<span class="num">${vol}</span>` : '')
        + `</button>`);
    }

    if (!tasas.length && !botones.length) {
      pulsoEl.hidden = true;
      return;
    }
    pulsoEl.hidden = false;
    pulsoEl.innerHTML = `${tasas.length ? `<div class="mer-pulso-tasas">${tasas.join('<span class="mer-pulso-sep" aria-hidden="true">·</span>')}</div>` : ''}`
      + `${botones.length ? `<div class="mer-pulso-movs">${botones.join('')}</div>` : ''}`;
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
  function historicoLiga(p: PrecioNinja, ninja: Ninja, moneda: string): PuntoHistorico[] | undefined {
    if (historico?.ninja !== ninja) historico = { ninja, liga: new HistoricoLiga(peticion, ninja.liga), listos: new Map() };
    const { liga, listos } = historico;
    const clave = `${p.nombre}|${moneda}`;
    if (!listos.has(clave)) {
      listos.set(clave, undefined);
      const volHoy = p.economia?.markets.reduce((s, m) => s + Math.max(0, m.traded24h), 0);
      liga.puntos(p, moneda, ninja.divisas, hoyLocal(), volHoy && volHoy > 0 ? volHoy : undefined).then(
        (puntos) => {
          if (!puntos.length) return;
          listos.set(clave, puntos);
          if (abierto === p.nombre.toLowerCase() && historico?.listos === listos) pintar();
        },
        () => listos.delete(clave), // sin conexión con poe2scout: se vuelve a intentar al abrirlo otra vez
      );
    }
    return listos.get(clave);
  }

  function detalleHtml(fila: FilaMercado, ninja: Ninja, fav: Favorito | undefined): string {
    const p = fila.precio;
    const divisas = ninja.divisas;
    const monedaBase = divisas.monedaDe(p);
    const puedeCambiarMoneda = p.nombre !== divisas.nombres.get('divine')
      && p.nombre !== divisas.nombres.get('exalted')
      && Boolean(divisas.tasas.get('exalted'));
    const moneda = puedeCambiarMoneda && monedaGrafico && divisas.tasas.get(monedaGrafico)
      ? monedaGrafico
      : monedaBase;
    const tasa = divisas.tasas.get(moneda) ?? 1;
    const deLiga = historicoLiga(p, ninja, moneda);
    const puntosCrudos = deLiga ?? historicoDe(p, hoyLocal()).map((x) => ({ dia: x.dia, total: x.total * tasa }));
    const tieneLiga = Boolean(deLiga && deLiga.length > 8);
    const rangoActivo: RangoGrafico = tieneLiga ? rangoGrafico : '7d';

    // Línea de objetivo convertida a la moneda visible de la gráfica.
    const tieneObj = fav !== undefined && fav.cantidad !== undefined && fav.divisa !== undefined;
    const dirObj: DireccionAlerta = fav?.direccion === 'sube' ? 'sube' : 'baja';
    const objPrimaria = tieneObj ? divisas.aPrimaria(fav.cantidad!, fav.divisa!) : undefined;
    const objEnGraf = objPrimaria !== undefined ? objPrimaria * tasa : undefined;
    const simboloDir = dirObj === 'sube' ? '≥' : '≤';

    const nota = deLiga
      ? tx('Precio y volumen diarios desde el inicio de la liga, según poe2scout')
      : tx('Aproximado: sale del cambio de cada día que da poe.ninja');

    const gradId = `mg-g-${++seqGrafico}`;
    const { html: svgHtml } = construirGraficoMercado({
      puntos: puntosCrudos,
      rango: rangoActivo,
      formatearPrecio: (v) => `${cifraEje(v)} ${abreviar(moneda)}`,
      precioHtml: o.precioHtml,
      ...(objEnGraf !== undefined ? {
        objetivo: {
          valor: objEnGraf,
          etiqueta: `${simboloDir} ${redondear(fav!.cantidad!)} ${abreviar(fav!.divisa!)}`,
          direccion: dirObj,
        },
      } : {}),
      mostrarMedia7,
      nota,
      idGradiente: gradId,
    });

    const barraGrafHtml = puntosCrudos.length
      ? `<div class="mer-graf-barra">
          <div class="mer-graf-tabs" role="group" aria-label="${esc(tx('Rango temporal'))}">
            <button type="button" class="mer-graf-tab" data-mer-rango="7d" aria-pressed="${rangoActivo === '7d'}">7D</button>
            <button type="button" class="mer-graf-tab" data-mer-rango="30d" aria-pressed="${rangoActivo === '30d'}"${!tieneLiga ? ' disabled' : ''}>30D</button>
            <button type="button" class="mer-graf-tab" data-mer-rango="liga" aria-pressed="${rangoActivo === 'liga'}"${!tieneLiga ? ' disabled' : ''}>${esc(tx('Liga'))}</button>
          </div>
          <div class="mer-graf-extra">
            ${puedeCambiarMoneda ? `<div class="mer-graf-tabs" role="group" aria-label="${esc(tx('Moneda de la gráfica'))}">
              <button type="button" class="mer-graf-tab" data-mer-moneda="exalted" aria-pressed="${moneda === 'exalted'}">Ex</button>
              <button type="button" class="mer-graf-tab" data-mer-moneda="divine" aria-pressed="${moneda === 'divine'}">Div</button>
            </div>` : ''}
            <button type="button" class="mer-graf-tab mer-ma7-btn" data-mer-ma7 aria-pressed="${mostrarMedia7}" title="${esc(tx('Mostrar media móvil de 7 días'))}">${esc(tx('Media 7d'))}</button>
          </div>
        </div>`
      : '';

    const grafHtml = svgHtml
      ? `${barraGrafHtml}${svgHtml}`
      : `<div class="mer-nota c-muted">${esc(tx('Sin histórico de precios.'))}</div>`;

    const preciosHtml = MONEDAS
      .filter((m) => m.id === divisas.primaria || Boolean(divisas.tasas.get(m.id)))
      .map((m) => `<div class="mer-precio-par"><dt>${esc(m.nombre)}</dt><dd class="num">${o.precioHtml(precioEn(divisas, p.valor, m.id).texto)}</dd></div>`)
      .join('');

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

    // Barra visual de rango 24 h (mín —●— máx)
    const eco = p.economia;
    let rango24hHtml = '';
    if (eco?.range24h) {
      const [rMin, rMax] = eco.range24h;
      const pos = posicionEnRango(p.valor, rMin, rMax) ?? 0.5;
      const minTxt = precioEn(divisas, rMin, moneda).texto;
      const maxTxt = precioEn(divisas, rMax, moneda).texto;
      rango24hHtml = `<div class="mer-precio-par mer-rango24-par">
        <dt>${esc(tx('Rango 24 h'))}</dt>
        <dd class="mer-rango24">
          <span class="mer-rango24-ext num c-muted">${o.precioHtml(minTxt)}</span>
          <span class="mer-rango24-pista" aria-hidden="true"><span class="mer-rango24-fill" style="width:${(pos * 100).toFixed(1)}%"></span><i class="mer-rango24-punto" style="left:${(pos * 100).toFixed(1)}%"></i></span>
          <span class="mer-rango24-ext num c-muted">${o.precioHtml(maxTxt)}</span>
        </dd>
      </div>`;
    }

    const divMerc = eco ? divergenciaMercados(eco.markets) : undefined;
    const liquidosMerc = eco ? eco.markets.filter((m) => !m.fewTrades && m.traded24h > 0 && m.divine > 0) : [];
    const minDivMerc = divMerc && divMerc >= 1.25 && liquidosMerc.length >= 2
      ? Math.min(...liquidosMerc.map((m) => m.divine))
      : undefined;
    const maxDivMerc = divMerc && divMerc >= 1.25 && liquidosMerc.length >= 2
      ? Math.max(...liquidosMerc.map((m) => m.divine))
      : undefined;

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
              const esMejor = !m.fewTrades && minDivMerc !== undefined && m.divine === minDivMerc;
              const esCaro = !m.fewTrades && maxDivMerc !== undefined && m.divine === maxDivMerc;
              const extraTit = esMejor ? ` · ${tx('Más barato en equivalente Divine')}` : esCaro ? ` · ${tx('Más caro en equivalente Divine')}` : '';
              const cls = `${m.fewTrades ? ' is-dudoso' : ''}${esMejor ? ' is-mejor' : esCaro ? ' is-caro' : ''}`;
              return `<span class="mer-merc-chip${cls}" title="${esc(`${nombreM}${eq} · ${vol}${extraTit}`)}"><i class="mer-merc-dot is-${m.currency}" aria-hidden="true"></i><span class="mer-merc-mon">${esc(nombreM)}</span><span class="num">${o.precioHtml(`${redondear(m.price)} ${abreviar(m.currency)}`)}</span>${pct ? `<span class="mer-merc-meta c-muted num">${esc(pct)}</span>` : ''}</span>`;
            }).join('')}</div>
          </div>
          ${barraVolHtml}
        </div>`
      : '';

    const tipoTablet = p.tipo === 'PrecursorTablets' ? tipoTabletDeNombre(p.nombre) : undefined;
    let tabletModsHtml = '';
    if (tipoTablet) {
      const res = resumenModsTablet(tipoTablet);
      const filaMod = (m: ModTablet, propio: boolean) => {
        const afijo = m.afijo === 'prefix' ? 'P' : m.afijo === 'suffix' ? 'S' : '·';
        const titAfijo = m.afijo === 'prefix' ? tx('Prefijo') : m.afijo === 'suffix' ? tx('Sufijo') : '';
        return `<li class="mer-tm-fila">
          <span class="mer-tm-afijo is-${m.afijo}"${titAfijo ? ` title="${esc(titAfijo)}"` : ''}>${afijo}</span>
          <span class="mer-tm-txt">${esc(m.texto)}</span>
          <span class="mer-tm-origen${propio ? ' is-propio' : ''}">${esc(propio ? tx('Propio') : tx('General'))}</span>
        </li>`;
      };
      const altosHtml = [
        ...res.propiosAlto.map((m) => filaMod(m, true)),
        ...res.generalesAlto.map((m) => filaMod(m, false)),
      ].join('');
      const medios = [...res.propiosMedio, ...res.generalesMedio];
      const mediosHtml = medios.length
        ? `<details class="mer-tm-medios">
            <summary>${esc(tx`Ver ${medios.length} mods de valor medio`)}</summary>
            <ul class="mer-tm-lista">${res.propiosMedio.map((m) => filaMod(m, true)).join('')}${res.generalesMedio.map((m) => filaMod(m, false)).join('')}</ul>
          </details>`
        : '';
      tabletModsHtml = `<div class="mer-tablet-mods">
        <div class="mer-tm-cab">
          <span class="mer-tm-tit">${esc(tx('Mejores mods para buscar'))}</span>
          <div class="mer-tm-acciones">
            ${res.regex.texto ? `<button type="button" class="mer-tm-btn" data-mer-copiar-regex="${esc(res.regex.texto)}">${esc(tx('Copiar regex'))}</button>` : ''}
            ${o.abrirRegexTablet ? `<button type="button" class="mer-tm-btn" data-mer-regex-tablet="${esc(tipoTablet)}">${esc(tx('Abrir en Mapas › Regex'))}</button>` : ''}
          </div>
        </div>
        <ul class="mer-tm-lista">${altosHtml}</ul>
        ${mediosHtml}
      </div>`;
    }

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
                <label class="mer-alerta-etq" for="mer-obj-input">${esc(tx('Alerta'))}</label>
                <div class="mer-alerta-campos">
                  <select name="direccion" aria-label="${esc(tx('Condición de alerta'))}">
                    <option value="baja"${dirObj === 'baja' ? ' selected' : ''}>${esc(tx('Si baja a'))}</option>
                    <option value="sube"${dirObj === 'sube' ? ' selected' : ''}>${esc(tx('Si sube a'))}</option>
                  </select>
                  <input type="text" id="mer-obj-input" name="objetivo" inputmode="decimal" value="${esc(valorObj)}" placeholder="${esc(tx('ej. 0,6'))}">
                  <select name="divisa" aria-label="${esc(tx('Divisa'))}">${opcionesDivisa}</select>
                  <button type="submit">${esc(tx('Guardar'))}</button>
                  ${tieneObj ? `<button type="button" data-mer-quitar-alerta="${esc(p.nombre)}">${esc(tx('Quitar alerta'))}</button>` : ''}
                </div>
              </form>
          </div>
          ${mercadosHtml}
          <div class="mer-det-graf">${grafHtml}</div>
          ${tabletModsHtml}
        </div>
        <div class="mer-det-der">${fichaHtml(p)}${enlaceHtml ? `<div class="mer-det-pie">${enlaceHtml}</div>` : ''}</div>
      </div>
      ${variantesHtml}
    </td></tr>`;
  }

  function filaHtml(
    fila: FilaMercado,
    ninja: Ninja,
    fav: Favorito | undefined,
    mostrarCat: boolean,
    volPct: number,
  ): string {
    const p = fila.precio;
    const esFav = fav !== undefined;
    const tieneObj = esFav && fav.cantidad !== undefined && fav.divisa !== undefined;
    const estFav = tieneObj ? evaluarFavorito(fav, ninja) : undefined;
    const alcanzado = estFav?.alcanzado ?? false;
    const estaAbierta = abierto === p.nombre.toLowerCase();

    const tipoTablet = p.tipo === 'PrecursorTablets' ? tipoTabletDeNombre(p.nombre) : undefined;
    const resumenTablet = tipoTablet ? (() => {
      const r = resumenModsTablet(tipoTablet);
      return r.propiosAlto.length
        ? `${tx`${r.totalAlto} mejores mods`} (${tx`${r.propiosAlto.length} propios`})`
        : tx`${r.totalAlto} mejores mods`;
    })() : '';

    const sub = [
      p.base && p.base !== p.nombre ? p.base : '',
      fila.variantes > 1 ? tx`${fila.variantes} variantes` : '',
      resumenTablet,
      mostrarCat ? nombreCategoria(p.tipo) : '',
    ].filter(Boolean).join(' · ');

    const pista = texto.trim() ? lineaQueCoincide(fila, texto) : '';

    const dirSimb = fav?.direccion === 'sube' ? '≥' : '≤';
    const distTxt = !alcanzado && estFav?.distanciaPct !== undefined && Number.isFinite(estFav.distanciaPct)
      ? ` <span class="mer-obj-dist">(${esc(formatearCambio(estFav.distanciaPct))})</span>`
      : '';
    const objHtml = tieneObj
      ? `<div class="mer-objetivo c-muted num">${alcanzado ? '✓ ' : ''}${o.precioHtml(`${dirSimb} ${redondear(fav.cantidad!)} ${abreviar(fav.divisa!)}`)}${distTxt}</div>`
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
    const volEstilo = volPct > 0 ? ` style="--vol-pct:${Math.round(volPct * 100)}%"` : '';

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
        <td class="ta-r num mer-col-vol"${volEstilo}><span class="mer-vol-txt">${volumenHtml}</span></td>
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
    const setAlertas = new Set(
      [...favs.entries()]
        .filter(([, f]) => f.cantidad !== undefined && f.divisa !== undefined)
        .map(([k]) => k),
    );
    const conBusqueda = texto.trim().length > 0;

    pintarPulso(todas, ninja);
    pintarFiltros(setAlertas.size > 0);
    pintarCategorias(contarMercado(todas, texto, setFavs), emblemasMercado(todas), conBusqueda);

    if (!todas.length || !ninja) {
      const msg = cargando || !intentado
        ? tx('Cargando precios…')
        : tx('No se pudieron cargar los precios.');
      tbody.innerHTML = `<tr class="mer-vacio"><td colspan="7">${esc(msg)}</td></tr>`;
      btnMas.hidden = true;
      return;
    }

    const filtradas = filtrarMercado(todas, {
      texto,
      categoria,
      favoritos: setFavs,
      rapido,
      alertas: setAlertas,
    });
    const ordenadas = ordenarPorCoincidencia(ordenarMercado(filtradas, orden, descendente), texto);

    if (!ordenadas.length) {
      const msg = categoria === 'favoritos' && !conBusqueda && !rapido
        ? tx('Sin favoritos. Pulsa la estrella de un item para seguir su precio.')
        : tx('Ningún item coincide.');
      tbody.innerHTML = `<tr class="mer-vacio"><td colspan="7">${esc(msg)}</td></tr>`;
      btnMas.hidden = true;
      return;
    }

    const mostrarCat = categoria === '' || categoria === 'favoritos' || conBusqueda;
    const visibles = ordenadas.slice(0, limite);
    const propVol = proporcionVolumen(visibles);
    tbody.innerHTML = visibles
      .map((f) => filaHtml(f, ninja, favs.get(f.precio.nombre.toLowerCase()), mostrarCat, propVol.get(f.precio.nombre.toLowerCase()) ?? 0))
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
    rapido = '';
    buscarEl.value = '';
    const ninja = o.ninja();
    const todas = ninja ? filasMercado(ninja) : [];
    if (!todas.length) {
      if (!intentado || cargando) itemPendiente = limpio;
      categoria = '';
      categoriaPrevia = '';
      abierto = limpio.toLowerCase();
      monedaGrafico = '';
      pintar();
      return;
    }
    const clave = limpio.toLowerCase();
    const encontrada = todas.find((f) => f.precio.nombre.toLowerCase() === clave);
    itemPendiente = !encontrada && cargando ? limpio : '';
    categoria = encontrada ? encontrada.precio.tipo : '';
    categoriaPrevia = categoria;
    abierto = encontrada ? encontrada.precio.nombre.toLowerCase() : clave;
    monedaGrafico = '';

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
    if (abierto !== clave) monedaGrafico = '';
    abierto = abierto === clave ? '' : clave;
    pintar();
    // Al abrir uno de los de abajo, que su detalle no quede fuera de la vista.
    tbody.querySelector('.mer-detalle')?.scrollIntoView({ block: 'nearest' });
    if (devolverFoco) buscarFilaDom(clave)?.focus();
  }

  function puntosDeGrafico(wrap: HTMLElement): PuntoCrosshair[] {
    let lista = cacheCrosshair.get(wrap);
    if (!lista) {
      try {
        lista = JSON.parse(wrap.dataset.mgPuntos ?? '[]') as PuntoCrosshair[];
      } catch {
        lista = [];
      }
      cacheCrosshair.set(wrap, lista);
    }
    return lista;
  }

  function limpiarCrosshair(wrap: HTMLElement): void {
    const cross = wrap.querySelector<SVGGElement>('[data-mg-cross]');
    if (cross) cross.setAttribute('hidden', '');
    wrap.querySelector('.mg-vol-bar.is-hover')?.classList.remove('is-hover');
    const lec = wrap.querySelector<HTMLElement>('[data-mg-lectura]');
    if (lec && lec.dataset.mgDefecto !== undefined) lec.innerHTML = lec.dataset.mgDefecto;
  }

  // Crosshair interactivo en la gráfica bursátil.
  o.raiz.addEventListener('pointermove', (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;
    const svg = el.closest<SVGSVGElement>('.mg-svg');
    const wrap = svg?.closest<HTMLElement>('.mg-wrap');
    if (!svg || !wrap) return;
    const puntos = puntosDeGrafico(wrap);
    if (!puntos.length) return;
    const rect = svg.getBoundingClientRect();
    if (!(rect.width > 0)) return;
    const w = Number(wrap.dataset.mgW) || 640;
    const mx = ((e.clientX - rect.left) / rect.width) * w;

    let mejorIdx = 0;
    let mejorDist = Infinity;
    for (let i = 0; i < puntos.length; i++) {
      const d = Math.abs(puntos[i].x - mx);
      if (d < mejorDist) {
        mejorDist = d;
        mejorIdx = i;
      }
    }
    const pt = puntos[mejorIdx];
    const cross = wrap.querySelector<SVGGElement>('[data-mg-cross]');
    if (cross) {
      cross.removeAttribute('hidden');
      const lx = cross.querySelector<SVGLineElement>('.mg-cross-x');
      const ly = cross.querySelector<SVGLineElement>('.mg-cross-y');
      const dot = cross.querySelector<SVGCircleElement>('.mg-dot-hover');
      if (lx) { lx.setAttribute('x1', String(pt.x)); lx.setAttribute('x2', String(pt.x)); }
      if (ly) { ly.setAttribute('y1', String(pt.y)); ly.setAttribute('y2', String(pt.y)); }
      if (dot) { dot.setAttribute('cx', String(pt.x)); dot.setAttribute('cy', String(pt.y)); }
    }
    wrap.querySelector('.mg-vol-bar.is-hover')?.classList.remove('is-hover');
    wrap.querySelector(`.mg-vol-bar[data-mg-bar="${mejorIdx}"]`)?.classList.add('is-hover');

    const lec = wrap.querySelector<HTMLElement>('[data-mg-lectura]');
    if (lec) {
      const volTxt = pt.volumenTxt ? ` · ${esc(tx('Vol.'))} ${esc(pt.volumenTxt)}` : '';
      lec.innerHTML = `<span class="mg-lec-fecha c-muted">${esc(pt.fecha)}</span>`
        + `<span class="mg-lec-precio num">${pt.precioHtml}</span>`
        + `${pt.cambioHtml}`
        + `<span class="mg-lec-vol c-muted num">${volTxt}</span>`;
    }
  });

  o.raiz.addEventListener('pointerout', (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;
    const svg = el.closest<SVGSVGElement>('.mg-svg');
    if (!svg) return;
    const rel = e.relatedTarget;
    if (rel instanceof Node && svg.contains(rel)) return;
    const wrap = svg.closest<HTMLElement>('.mg-wrap');
    if (wrap) limpiarCrosshair(wrap);
  });

  // Un solo listener por evento con delegación en la raíz.
  o.raiz.addEventListener('click', (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;

    if (el.closest('[data-mer-actualizar]')) {
      void ejecutarCarga(true);
      return;
    }

    const saltoBtn = el.closest<HTMLElement>('[data-mer-salto]');
    if (saltoBtn?.dataset.merSalto) {
      abrirItem(saltoBtn.dataset.merSalto);
      return;
    }

    const rapidoBtn = el.closest<HTMLElement>('[data-mer-rapido]');
    if (rapidoBtn && esRapido(rapidoBtn.dataset.merRapido)) {
      const id = rapidoBtn.dataset.merRapido;
      rapido = rapido === id ? '' : id;
      limite = PAGINA;
      pintar();
      listaEl.scrollTop = 0;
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

    const rangoBtn = el.closest<HTMLElement>('[data-mer-rango]');
    if (rangoBtn && esRango(rangoBtn.dataset.merRango)) {
      rangoGrafico = rangoBtn.dataset.merRango;
      pintar();
      return;
    }

    const monedaBtn = el.closest<HTMLElement>('[data-mer-moneda]');
    if (monedaBtn) {
      const m = monedaBtn.dataset.merMoneda;
      if (m === 'divine' || m === 'exalted') {
        monedaGrafico = m;
        pintar();
      }
      return;
    }

    if (el.closest('[data-mer-ma7]')) {
      mostrarMedia7 = !mostrarMedia7;
      pintar();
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

    const copiarRxBtn = el.closest<HTMLElement>('[data-mer-copiar-regex]');
    if (copiarRxBtn?.dataset.merCopiarRegex) {
      navigator.clipboard.writeText(copiarRxBtn.dataset.merCopiarRegex).then(
        () => o.avisar(tx('Regex copiada: pégala en el buscador del stash.')),
        () => o.avisar(tx('No se ha podido copiar.')),
      );
      return;
    }

    const abrirRxBtn = el.closest<HTMLElement>('[data-mer-regex-tablet]');
    if (abrirRxBtn?.dataset.merRegexTablet) {
      o.abrirRegexTablet?.(abrirRxBtn.dataset.merRegexTablet as TipoTablet);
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
    const dirRaw = String(datos.get('direccion') ?? 'baja');
    const direccion: DireccionAlerta = dirRaw === 'sube' ? 'sube' : 'baja';
    const obj = escrito ? parsearObjetivo(/[a-z]/i.test(escrito) ? escrito : `${escrito} ${elegida}`) : undefined;
    if (!obj) {
      o.avisar(tx('Precio no válido: escribe solo la cantidad, por ejemplo 0,6'));
      return;
    }
    guardar({ nombre, cantidad: obj.cantidad, divisa: obj.divisa, direccion });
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
