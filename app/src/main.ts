// Interfaz del overlay. Recibe el texto del item desde el núcleo (evento "item-copiado"),
// lo analiza, busca el precio y lo pinta con el estilo de los tooltips de PoE2.
import './estilo.css';
import './derivados.css';
import { invoke } from '@tauri-apps/api/core';
import { getVersion } from '@tauri-apps/api/app';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { aplicarModo, minimoSegunModo, type ModoPrecio } from './amplio';
import { type Item, parsearItem, valorMod } from './item';
import { aplicarArteRarezas, rarezaDeArte } from './arte';
import { formatearCambio, preciosDeSerie, svgSparkline, tendencia } from './grafico';
import { modsCoincidentes } from './comparar';
import { cargarIconos, iconosCargados, urlIconoSegura } from './iconos';
import { abreviar, type Liga, Ninja, type PrecioNinja, redondear } from './ninja';
import { resumirOfertas, type Valoracion, valorar } from './precio';
import { filtrosDerivados } from './pseudo';
import { peticion, type Peticion } from './red';
import { resumirSeleccion, textoSeleccion } from './seleccion';
import { type Filtro, haceCuanto, type LigaTrade, type Oferta, parsearLimite, rangoInvalido, type ResultadoTrade, Trade } from './trade';

interface Ajustes {
  ligaNinja: string;
  ligaTrade: string;
  opacidad: number;
  auto: boolean;
  soloJuego: boolean;
  tomarFoco: boolean;
  fijado: boolean;
  tolerancia: number;
  /** Opción `status` del trade2: ids verificados contra la API (un id desconocido da "Unknown status type"). */
  estado: EstadoTrade;
  mismaBase: boolean;
  /** Mínimos de los filtros: 'rapido' = sugeridos; 'amplio' = un 10 % más bajos (más ofertas). */
  modoPrecio: ModoPrecio;
}

const POR_DEFECTO: Ajustes = {
  ligaNinja: '', ligaTrade: '', opacidad: 0.94, auto: true, soloJuego: true, tomarFoco: false, fijado: false,
  tolerancia: 0.1, estado: 'online', mismaBase: false, modoPrecio: 'rapido',
};

type EstadoTrade = 'available' | 'securable' | 'onlineleague' | 'online' | 'any';
const ESTADOS_TRADE: Array<[EstadoTrade, string]> = [
  ['available', 'Compra inmediata y en persona'],
  ['securable', 'Compra inmediata'],
  ['onlineleague', 'En persona (conectado en la liga)'],
  ['online', 'En persona (conectado)'],
  ['any', 'Cualquiera'],
];

const esTauri = '__TAURI_INTERNALS__' in window;
let http: Peticion = peticion;
let ajustes: Ajustes = { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem('ajustes') ?? '{}') };
let ninja: Ninja | undefined;
let trade: Trade | undefined;
let ligasNinja: Liga[] = [];
let ligasTrade: LigaTrade[] = [];

// Estado de lo que se está mostrando.
let item: Item | null = null;
let textoCrudo = '';
let valoracion: Valoracion | 'cargando' | { error: string } = 'cargando';
let filtros: Filtro[] = [];
let busqueda: ResultadoTrade | 'buscando' | { error: string } | null = null;
let ofertaAbierta: number | null = null;
let seleccion = new Set<number>(); // filas marcadas de la lista de ofertas
let seleccionCopiada = false;
let whisperCopiado: number | null = null;
let vista: 'item' | 'ajustes' = 'item';
// Actualización: versión nueva disponible, progreso de la descarga o mensaje del último intento.
let actualizacion: { version?: string; progreso?: number; mensaje?: string } = {};
let verTexto = false;
let verDerivados = false; // sección plegable de mods derivados (pseudo)

const app = document.getElementById('app')!;
let version = '0.2.0';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function guardar() {
  localStorage.setItem('ajustes', JSON.stringify(ajustes));
  document.documentElement.style.setProperty('--opacidad', String(ajustes.opacidad));
  if (esTauri) {
    void invoke('configurar', { auto: ajustes.auto, soloJuego: ajustes.soloJuego, tomarFoco: ajustes.tomarFoco, fijado: ajustes.fijado });
  }
}

async function prepararLigas() {
  if (!ligasNinja.length) {
    try { ligasNinja = await Ninja.ligas(http); } catch (e) { console.warn(e); }
  }
  if (!ligasTrade.length) {
    try { ligasTrade = await Trade.ligas(http); } catch (e) { console.warn(e); }
  }
  if (!ajustes.ligaNinja && ligasNinja[0]) ajustes.ligaNinja = ligasNinja[0].name;
  if (!ajustes.ligaTrade) {
    const mismo = ligasTrade.find((l) => l.id === ajustes.ligaNinja || l.text === ajustes.ligaNinja);
    const normal = ligasTrade.find((l) => !/Hardcore|HC|SSF|Standard/i.test(l.id));
    ajustes.ligaTrade = (mismo ?? normal ?? ligasTrade[0])?.id ?? ajustes.ligaNinja;
  }
  guardar();
  if (!ninja || ninja.liga !== ajustes.ligaNinja) ninja = new Ninja(http, ajustes.ligaNinja);
  if (!trade || trade.liga !== ajustes.ligaTrade) trade = new Trade(http, ajustes.ligaTrade);
}

async function procesar(texto: string) {
  textoCrudo = texto;
  item = parsearItem(texto);
  vista = 'item';
  busqueda = null;
  ofertaAbierta = null;
  seleccion = new Set();
  whisperCopiado = null;
  filtros = [];
  valoracion = 'cargando';
  pintar();
  if (!item) return;
  try {
    await prepararLigas();
    const actual = item;
    const v = await valorar(actual, ninja!);
    if (item !== actual) return; // llegó otro item mientras tanto
    valoracion = v;
    if (v.tipo === 'trade') {
      try {
        await trade!.cargarStats();
        filtros = crearFiltros(actual);
      } catch (e) {
        filtros = [];
        busqueda = { error: String(e) };
      }
    }
  } catch (e) {
    valoracion = { error: String(e) };
  }
  pintar();
}

async function buscarEnTrade() {
  if (!item || !trade || !ninja) return;
  busqueda = 'buscando';
  ofertaAbierta = null;
  seleccion = new Set();
  whisperCopiado = null;
  pintar();
  try {
    await Promise.all([ninja.cargarDivisas(), cargarIconos(http)]);
    busqueda = await trade.buscar(trade.consulta(item, filtros, ajustes));
  } catch (e) {
    busqueda = { error: String(e) };
  }
  pintar();
}

function abrir(url: string) {
  if (esTauri) void invoke('abrir_url', { url });
  else window.open(url, '_blank');
}

/** Filtros del item: mods emparejados + mods derivados (desmarcados), con los mínimos del modo elegido. */
function crearFiltros(it: Item): Filtro[] {
  const lista = [...trade!.filtros(it, ajustes.tolerancia), ...filtrosDerivados(it, ajustes.tolerancia)];
  return aplicarModo(lista, ajustes.modoPrecio);
}

// ---------- Pintado ----------

function cabecera(): string {
  if (!item) {
    return `<div class="top" data-tauri-drag-region><h1>On my Path</h1><div class="sub">${
      textoCrudo ? 'El portapapeles no contiene un item de PoE2' : 'Pasa el ratón por un item y pulsa Ctrl+C'
    }</div></div>`;
  }
  const clase = { Normal: 'normal', Magic: 'magic', Rare: 'rare', Unique: 'unique', Currency: 'currency', Gem: 'gem' }[item.rareza as string] ?? '';
  const rarezas: Record<string, string> = { Normal: 'Normal', Magic: 'Mágico', Rare: 'Raro', Unique: 'Único', Currency: 'Divisa', Gem: 'Gema' };
  const sub = [rarezas[item.rareza] ?? '', item.clase, item.nivelItem ? `nivel ${item.nivelItem}` : '', item.corrupto ? 'corrupto' : '']
    .filter(Boolean).join(' · ');
  const base = item.base && item.base !== item.nombre ? `<div class="base">${esc(item.base)}</div>` : '';
  const arte = rarezaDeArte(item.rareza);
  return `<div class="top ${clase} arte-${arte}" data-tauri-drag-region><div class="cab-banda"><h1>${esc(item.nombre || 'Item')}</h1>${base}</div><div class="sub">${esc(sub)}</div></div>`;
}

/** Gráfico de 7 días con el cambio coloreado y mín/máx en el tooltip. Vacío si poe.ninja no trae serie. */
function tendenciaHtml(p: PrecioNinja): string {
  const s = p.serie;
  if (!s) return '';
  const fmt = (v: number) => ninja!.divisas.formatear(v);
  const precios = preciosDeSerie(s, p.valor);
  const rango = precios.length ? ` · mín ${fmt(Math.min(...precios))} · máx ${fmt(Math.max(...precios))}` : '';
  const etiqueta = `Últimos 7 días: ${formatearCambio(s.cambio)}${rango}`;
  const flecha = ({ sube: '▲', baja: '▼', igual: '■' })[tendencia(s.cambio)];
  return `<div class="tendencia ${tendencia(s.cambio)}" title="${esc(etiqueta)}">${svgSparkline(s, etiqueta)}
    <span class="cambio">${flecha} ${formatearCambio(s.cambio)}</span><span class="ventana">7 días</span></div>`;
}

function seccionPrecio(): string {
  if (!item) return '';
  const fmt = (v: number) => ninja!.divisas.formatear(v);
  if (valoracion === 'cargando') return `<div class="sec"><div class="cargando">Buscando precio…</div></div>`;
  if ('error' in valoracion) return `<div class="sec"><div class="error">${esc(valoracion.error)}</div></div>`;
  const v = valoracion;
  switch (v.tipo) {
    case 'sin-precio':
      return `<div class="sec"><h2>Precio</h2><div class="nota">${esc(v.motivo)}</div></div>`;
    case 'exchange':
      return `<div class="sec"><h2>Precio · poe.ninja</h2>
        <div class="precio"><b>${fmt(v.precio.valor)}</b><span class="rango">cada uno</span></div>
        ${tendenciaHtml(v.precio)}
        ${v.total ? `<div class="nota">Pila de ${item.cantidad?.toLocaleString('es-ES')}: <i>${fmt(v.total)}</i></div>` : ''}
        <div class="nota">${esc(v.precio.tipo)} · <a data-url="${esc(v.precio.enlace)}">ver en poe.ninja</a></div>
        <div class="acciones"><button data-accion="a-trade">Ver ofertas en el trade</button></div></div>`;
    case 'unico': {
      const [p, ...otras] = v.variantes;
      const filas = otras.slice(0, 4).map((o) => `<tr><td class="dim">${esc(o.variante ?? o.base ?? 'otra variante')}</td><td class="r">${fmt(o.valor)}</td></tr>`).join('');
      return `<div class="sec"><h2>Precio · poe.ninja</h2>
        <div class="precio"><b>${fmt(p.valor)}</b></div>
        ${tendenciaHtml(p)}
        <div class="nota">${esc(p.variante ?? 'variante más habitual')} · ${p.ofertas ?? '?'} ofertas · <a data-url="${esc(p.enlace)}">ver en poe.ninja</a></div>
        ${filas ? `<table style="margin-top:6px">${filas}</table>` : ''}
        <div class="acciones"><button data-accion="a-trade">Comparar en el trade</button></div></div>`;
    }
    case 'trade':
      return seccionTrade();
  }
}

/** Campos mínimo y máximo de un filtro; vacío = sin límite. */
function limitesHtml(f: Filtro, i: number): string {
  const mal = rangoInvalido(f) ? ' invalido' : '';
  const aviso = mal ? ' title="El mínimo supera al máximo: se intercambian al buscar"' : '';
  const editado = f.editado ? ' editado' : '';
  const tEditado = f.editado ? ' title="Editado a mano: el modo Rápido/Amplio no lo cambia"' : '';
  return `<span class="limites"${aviso}><input class="min${mal}${editado}"${tEditado} data-min="${i}" placeholder="mín" inputmode="decimal" value="${f.min ?? ''}"><span class="sep">–</span><input class="min max${mal}" data-max="${i}" placeholder="máx" inputmode="decimal" value="${f.max ?? ''}"></span>`;
}

/** Fila de un filtro (mod del item o derivado) con su casilla y sus límites. */
function filaFiltro(f: Filtro, i: number): string {
  const tier = f.mod.tier ? `<span class="tier ${f.mod.tier === 1 ? 't1' : ''}">T${f.mod.tier}</span>` : '';
  const sigma = f.derivado ? `<span class="sigma" title="${f.derivado === 'info' ? 'Calculado (solo información)' : 'Mod derivado: total calculado'}">${f.derivado === 'contador' ? '#' : 'Σ'}</span>` : '';
  const clase = `mod ${f.mod.tipo} ${f.derivado ? `derivado ${f.derivado}` : f.statId ? '' : 'sin-stat'}`;
  const limites = f.statId && (f.min !== undefined || f.max !== undefined || valorMod(f.mod) !== undefined) ? limitesHtml(f, i) : '';
  return `<tr><td><label class="fila"><input type="checkbox" data-filtro="${i}" ${f.activo ? 'checked' : ''} ${f.statId ? '' : 'disabled'}>
    <span>${tier}${sigma}<span class="${clase}" title="${esc(f.statTexto ?? 'No encontrado en el trade')}">${esc(f.mod.texto)}</span></span></label></td>
    <td class="r">${limites}</td></tr>`;
}

/** Selector Rápido / Amplio: cambia los mínimos sugeridos de todas las filas no editadas a mano. */
function selectorModo(): string {
  const op = (m: ModoPrecio, txt: string, ayuda: string) =>
    `<label title="${ayuda}"><input type="radio" name="modo-precio" data-modo="${m}" ${ajustes.modoPrecio === m ? 'checked' : ''}>${txt}</label>`;
  return `<div class="modo-precio" role="radiogroup" aria-label="Mínimos de la búsqueda">
    ${op('rapido', 'Rápido', 'Mínimos sugeridos: ofertas más parecidas a tu item')}
    ${op('amplio', 'Amplio (−10 %)', 'Baja un 10 % cada mínimo sugerido: más ofertas. No cambia los que escribiste a mano')}
  </div>`;
}

function seccionTrade(): string {
  if (!item) return '';
  const propias = filtros.map((f, i) => (f.derivado ? '' : filaFiltro(f, i))).join('');
  const derivados = filtros.map((f, i) => (f.derivado ? filaFiltro(f, i) : '')).join('');
  const nDerivados = filtros.filter((f) => f.derivado).length;
  const nActivos = filtros.filter((f) => f.derivado && f.activo).length;
  const plegable = nDerivados
    ? `<button type="button" class="plegar" data-accion="derivados" aria-expanded="${verDerivados}">${verDerivados ? '▾ Ocultar mods derivados' : `▸ Mostrar ${nDerivados} mods derivados`}${nActivos ? ` · ${nActivos} activo${nActivos > 1 ? 's' : ''}` : ''}</button>
       ${verDerivados ? `<table class="derivados">${derivados}</table>` : ''}`
    : '';
  const filas = propias;

  let resultado = '';
  if (busqueda === 'buscando') resultado = `<div class="cargando">Buscando en el trade…</div>`;
  else if (busqueda && 'error' in busqueda) resultado = `<div class="error">${esc(busqueda.error)}</div>`;
  else if (busqueda) {
    const r = resumirOfertas(busqueda.ofertas, ninja!.divisas);
    const fmt = (v: number) => ninja!.divisas.formatear(v);
    const resumen = r.estimado !== undefined
      ? `<div class="resumen-trade">
           <span class="precio-mini"><b>${fmt(r.estimado)}</b><span class="rango">desde ${fmt(r.minimo!)}</span></span>
           <span class="nota-mini">${busqueda.total.toLocaleString('es-ES')} ofertas · <a data-url="${esc(busqueda.enlace)}">abrir trade</a></span>
         </div>`
      : `<div class="nota">${busqueda.total ? 'Hay ofertas pero sin precio convertible.' : (ajustes.modoPrecio === 'amplio' ? 'No hay ofertas parecidas: prueba con menos mods o mínimos más bajos.' : 'No hay ofertas parecidas: prueba el modo Amplio o con menos mods.')} <a data-url="${esc(busqueda.enlace)}">abrir en el trade</a></div>`;
    resultado = `${resumen}${listaOfertas(busqueda.ofertas)}`;
  }

  return `<div class="sec"><h2>Precio · trade oficial</h2>
    ${filas ? `<table>${filas}</table>` : `<div class="nota">Sin mods para filtrar: se buscará por tipo de objeto.</div>`}
    ${plegable}
    ${filtros.some((f) => f.minBase !== undefined) ? selectorModo() : ''}
    <div class="acciones"><button data-accion="buscar" ${busqueda === 'buscando' ? 'disabled' : ''}>Buscar en el trade</button></div>
    ${resultado ? `<div style="margin-top:8px">${resultado}</div>` : ''}</div>`;
}

function claseDivisa(divisa: string): string {
  if (divisa === 'divine' || divisa === 'exalted' || divisa === 'chaos' || divisa === 'mirror') return `div-${divisa}`;
  return '';
}

const OJO = '<svg viewBox="0 0 24 14" width="16" height="10" aria-hidden="true"><path d="M1 7C4 2.5 8 1 12 1s8 1.5 11 6c-3 4.500-7 6-11 6S4 11.500 1 7Z" fill="none" stroke="currentColor" stroke-width="1.500"/><circle cx="12" cy="7" r="3.200" fill="currentColor"/></svg>';

/** Cantidad + icono de la divisa (con el nombre en el tooltip); si no hay icono, cantidad + texto. */
function precioHtml(o: Oferta): string {
  const info = iconosCargados().get(o.divisa);
  const nombre = info?.texto ?? ninja?.divisas.nombres.get(o.divisa) ?? o.divisa;
  const url = urlIconoSegura(info?.url);
  const cuerpo = url
    ? `${esc(redondear(o.cantidad))}<img class="moneda" src="${esc(url)}" alt="${esc(abreviar(o.divisa))}" draggable="false">`
    : `${esc(redondear(o.cantidad))} ${esc(abreviar(o.divisa))}`;
  return `<span class="oferta-precio ${claseDivisa(o.divisa)}" title="${esc(`${redondear(o.cantidad)} × ${nombre}`)}">${cuerpo}</span>`;
}

/** Barra sobre la lista cuando hay filas marcadas: cuántas, mediana y rango, y botones de copiar/limpiar. */
function barraSeleccion(ofertas: Oferta[]): string {
  if (!seleccion.size || !ninja) return '';
  const r = resumirSeleccion(ofertas, seleccion, ninja.divisas);
  const fmt = (v: number) => ninja!.divisas.formatear(v);
  const precios = r.mediana !== undefined
    ? `<span>mediana <b>${fmt(r.mediana)}</b></span><span class="dim">${fmt(r.minimo!)}${r.maximo !== r.minimo ? ` – ${fmt(r.maximo!)}` : ''}</span>`
    : '<span class="dim">sin precio convertible</span>';
  return `<div class="barra-seleccion"><span><b>${r.cantidad}</b> ${r.cantidad === 1 ? 'seleccionada' : 'seleccionadas'}</span>${precios}
    <span class="acc"><button type="button" data-accion="copiar-seleccion">${seleccionCopiada ? '✓ Copiado' : 'Copiar'}</button>
    <button type="button" data-accion="limpiar-seleccion">Limpiar</button></span></div>`;
}

// ---------- Tarjeta lateral del objeto (ojo) ----------
// La ventana se ensancha (Rust: ajustar_ancho) y la tarjeta se coloca junto al panel, para comparar lado a lado.

const ANCHO_LATERAL = 340;
let tarjeta: HTMLElement | null = null;
let ojoActual: number | null = null;
let pedido = 0; // descarta respuestas de ajustar_ancho que llegan tarde

function ocultarTooltip() {
  ojoActual = null;
  const hubo = tarjeta !== null;
  tarjeta?.remove();
  tarjeta = null;
  document.body.classList.remove('lat-izq', 'lat-der');
  if (hubo && esTauri) {
    pedido++;
    void invoke('ajustar_ancho', { extra: 0 });
  }
}

function mostrarTooltip(idx: number) {
  const o = busqueda && typeof busqueda === 'object' && 'ofertas' in busqueda ? busqueda.ofertas[idx] : undefined;
  if (!o || ojoActual === idx) return;
  ojoActual = idx;
  const n = o.nImplicitos ?? 0;
  const mods = o.mods ?? [];
  const buscados = filtros.filter((f) => f.activo && !f.derivado).map((f) => f.mod.texto);
  const coinc = modsCoincidentes(mods, buscados);
  const linea = (m: string, i: number) => `<div class="mod ${i < n ? 'implicit' : ''} ${coinc[i] ? 'coincide' : ''}">${esc(m)}</div>`;
  const implicitos = mods.slice(0, n).map((m, i) => linea(m, i)).join('');
  const explicitos = mods.slice(n).map((m, i) => linea(m, i + n)).join('');
  const icono = urlIconoSegura(o.icono);
  const datos = [o.baseItem && o.baseItem !== o.nombreItem ? esc(o.baseItem) : '', o.ilvl ? `iLvl ${o.ilvl}` : '', o.corrupto ? 'Corrupto' : '', o.sinIdentificar ? 'Sin identificar' : '']
    .filter(Boolean).join(' · ');
  const aciertos = coinc.filter(Boolean).length;
  const el = tarjeta ?? document.createElement('div');
  el.className = 'tip-item';
  el.innerHTML = `<div class="tip-cab">${icono ? `<img src="${esc(icono)}" alt="" draggable="false">` : ''}
    <div><div class="tip-nombre">${esc(o.nombreItem ?? o.baseItem ?? 'Item')}</div>${datos ? `<div class="tip-datos">${datos}</div>` : ''}</div></div>
    ${implicitos}${implicitos && explicitos ? '<div class="tip-sep"></div>' : ''}${explicitos}
    ${!implicitos && !explicitos ? '<div class="dim">Sin mods</div>' : ''}
    ${buscados.length ? `<div class="tip-pie">${aciertos} de ${buscados.length} mods buscados</div>` : ''}`;
  if (!tarjeta) { document.body.appendChild(el); tarjeta = el; }
  if (!esTauri) { document.body.classList.add('lat-der'); return; }
  const mio = ++pedido;
  void invoke<boolean>('ajustar_ancho', { extra: ANCHO_LATERAL }).then((izq) => {
    if (mio !== pedido || ojoActual !== idx) return;
    document.body.classList.remove('lat-izq', 'lat-der');
    document.body.classList.add(izq ? 'lat-izq' : 'lat-der');
  });
}

function listaOfertas(ofertas: Oferta[]): string {
  if (!ofertas.length) return '';
  const filas = ofertas.map((o, i) => {
    const expandible = Boolean(o.mods?.length || o.whisper || o.nombreItem);
    const abierta = ofertaAbierta === i;
    const sel = seleccion.has(i);
    const pila = o.cantidadPila ? `<span class="tag pila">×${o.cantidadPila}</span>` : '';
    const badges = [
      o.ilvl ? `<span class="ilvl">i${o.ilvl}</span>` : '',
      o.corrupto ? `<span class="tag corrupto" title="Corrupto">C</span>` : '',
      o.sinIdentificar ? `<span class="tag sin-id" title="Sin identificar">?</span>` : '',
    ].filter(Boolean).join(' ');
    const estado = o.estado ?? 'online';
    const estadoTitulo = { online: 'Conectado', afk: 'AFK', dnd: 'No molestar', offline: 'Desconectado' }[estado];
    const flecha = expandible ? `<span class="flecha">${abierta ? '▾' : '▸'}</span>` : '';

    let detalle = '';
    if (abierta && expandible) {
      const modsHtml = (o.mods ?? []).map((m) => `<div class="mod">${esc(m)}</div>`).join('');
      const tituloItem = o.nombreItem ? `<div class="detalle-nombre">${esc(o.nombreItem)}</div>` : '';
      const btnWhisper = o.whisper
        ? `<div class="detalle-acciones"><button type="button" data-whisper="${i}">${whisperCopiado === i ? '✓ Whisper copiado' : 'Copiar whisper'}</button></div>`
        : '';
      detalle = `<tr class="oferta-detalle"><td colspan="5">${tituloItem}${modsHtml}${btnWhisper}</td></tr>`;
    }

    return `<tr class="oferta-fila click ${abierta ? 'abierta' : ''} ${sel ? 'seleccionada' : ''}" data-oferta="${i}" aria-selected="${sel}">
      <td class="col-precio">${precioHtml(o)}${pila}</td>
      <td class="col-info">${flecha}${badges || '<span class="dim">—</span>'}</td>
      <td class="col-hace r">${esc(haceCuanto(o.hace))}</td>
      <td class="col-vendedor" title="${esc(o.vendedor ?? '')}"><span class="punto ${estado}" title="${estadoTitulo}"></span><span class="vendedor-txt">${esc(o.vendedor ?? '—')}</span></td>
      <td class="col-ojo"><span class="ojo" data-ojo="${i}" title="Ver el objeto">${OJO}</span></td>
    </tr>${detalle}`;
  }).join('');

  return `${barraSeleccion(ofertas)}<div class="resultados">
    <table class="tabla-ofertas">
      <thead><tr><th>Precio</th><th>Item</th><th class="r">Hace</th><th>Vendedor</th><th class="col-ojo"></th></tr></thead>
      <tbody>${filas}</tbody>
    </table>
  </div>`;
}

function seccionAjustes(): string {
  const opcionesNinja = ligasNinja.map((l) => `<option value="${esc(l.name)}" ${l.name === ajustes.ligaNinja ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
  const opcionesTrade = ligasTrade.map((l) => `<option value="${esc(l.id)}" ${l.id === ajustes.ligaTrade ? 'selected' : ''}>${esc(l.text ?? l.id)}</option>`).join('');
  const check = (k: keyof Ajustes, txt: string) => `<label>${txt}<input type="checkbox" data-ajuste="${k}" ${ajustes[k] ? 'checked' : ''}></label>`;
  return `<div class="top" data-tauri-drag-region><h1>Ajustes</h1><div class="sub">On my Path ${esc(version)} · versión de prueba</div></div>
    <div class="sec ajustes">
      <label>Liga (poe.ninja)<select data-ajuste="ligaNinja">${opcionesNinja || `<option>${esc(ajustes.ligaNinja || 'sin conexión')}</option>`}</select></label>
      <label>Liga (trade)<select data-ajuste="ligaTrade">${opcionesTrade || `<option>${esc(ajustes.ligaTrade || 'sin conexión')}</option>`}</select></label>
      <label>Ofertas del trade<select data-ajuste="estado">
        ${ESTADOS_TRADE.map(([v, t]) => `<option value="${v}" ${ajustes.estado === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Margen de los mods<select data-ajuste="tolerancia">
        ${[0, 0.05, 0.1, 0.2, 0.3].map((t) => `<option value="${t}" ${t === ajustes.tolerancia ? 'selected' : ''}>−${t * 100} %</option>`).join('')}</select></label>
      <label>Opacidad del fondo <input type="range" min="0.4" max="1" step="0.02" value="${ajustes.opacidad}" data-ajuste="opacidad"></label>
      ${check('auto', 'Abrir al copiar un item (Ctrl+C)')}
      ${check('soloJuego', 'Solo con el juego activo')}
      ${check('mismaBase', 'Buscar raros con la misma base')}
      ${check('tomarFoco', 'El panel toma el foco (si los clics no funcionan)')}
      <div class="nota">Arrastra el panel por la cabecera para moverlo; se recuerda por monitor</div>
      <div class="acciones"><button data-accion="restablecer-posicion">Restablecer posición del panel</button></div>
      <div class="acciones"><button data-accion="buscar-actualizacion">Buscar actualizaciones</button></div>
      <div class="acciones"><button data-accion="ver-texto">${verTexto ? 'Ocultar' : 'Ver'} el texto copiado</button><button data-accion="volver">Volver</button></div>
      ${verTexto ? `<pre class="crudo">${esc(textoCrudo || '(vacío)')}</pre>` : ''}
    </div>`;
}

function avisoActualizacion(): string {
  const a = actualizacion;
  if (a.progreso !== undefined) return `<div class="aviso">Descargando la versión ${esc(a.version)}… ${a.progreso} %</div>`;
  if (a.version) return `<div class="aviso">Hay una versión nueva: <b>${esc(a.version)}</b> <button data-accion="actualizar">Instalar</button></div>`;
  if (a.mensaje && vista === 'ajustes') return `<div class="aviso">${esc(a.mensaje)}</div>`;
  return '';
}

async function comprobarActualizacion() {
  if (!esTauri) return;
  actualizacion = { mensaje: 'Buscando actualizaciones…' };
  pintar();
  try {
    const d = await invoke<{ version: string } | null>('comprobar_actualizacion');
    actualizacion = d ? { version: d.version } : { mensaje: 'Tienes la última versión.' };
  } catch (e) {
    actualizacion = { mensaje: `No se pudo comprobar: ${String(e)}` };
  }
  pintar();
}

async function instalarActualizacion() {
  actualizacion = { ...actualizacion, progreso: 0 };
  pintar();
  try {
    await invoke('instalar_actualizacion'); // la app se reinicia sola al terminar
  } catch (e) {
    actualizacion = { mensaje: `No se pudo actualizar: ${String(e)}` };
    pintar();
  }
}

function pintar() {
  ocultarTooltip();
  const cuerpo = vista === 'ajustes' ? seccionAjustes() : `${cabecera()}${seccionPrecio()}`;
  app.innerHTML = `<div class="ov">${cuerpo}${avisoActualizacion()}
    <div class="foot"><span>Ctrl+C sobre un item · Esc cierra</span>
      <span class="iconos">
        <button data-accion="principal" title="Abrir la ventana principal">▣</button>
        <button data-accion="fijar" class="${ajustes.fijado ? 'on' : ''}" title="Fijar: no ocultar al mover el ratón">⚲</button>
        <button data-accion="ajustes" title="Ajustes">⚙</button>
        <button data-accion="cerrar" title="Ocultar">✕</button>
      </span></div></div>`;
}

// ---------- Eventos ----------

app.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  const url = el.closest('[data-url]')?.getAttribute('data-url');
  if (url) return abrir(url);
  const whisperIdx = el.closest('[data-whisper]')?.getAttribute('data-whisper');
  if (whisperIdx !== null && whisperIdx !== undefined) {
    const idx = Number(whisperIdx);
    const w = busqueda && typeof busqueda === 'object' && 'ofertas' in busqueda ? busqueda.ofertas[idx]?.whisper : undefined;
    if (w && navigator.clipboard) {
      void navigator.clipboard.writeText(w).then(() => {
        whisperCopiado = idx;
        pintar();
        setTimeout(() => { if (whisperCopiado === idx) { whisperCopiado = null; pintar(); } }, 1500);
      });
    }
    return;
  }
  const ofertaIdx = el.closest('[data-oferta]')?.getAttribute('data-oferta');
  if (ofertaIdx !== null && ofertaIdx !== undefined) {
    const idx = Number(ofertaIdx);
    // Clic: marca/desmarca la fila y la expande/contrae. Ctrl+clic: solo marca/desmarca (selección múltiple).
    if (seleccion.has(idx)) seleccion.delete(idx); else seleccion.add(idx);
    seleccionCopiada = false;
    if (!e.ctrlKey && !e.metaKey) ofertaAbierta = ofertaAbierta === idx ? null : idx;
    return pintar();
  }
  switch (el.closest('[data-accion]')?.getAttribute('data-accion')) {
    case 'buscar': return void buscarEnTrade();
    case 'derivados': verDerivados = !verDerivados; return pintar();
    case 'limpiar-seleccion': seleccion = new Set(); seleccionCopiada = false; return pintar();
    case 'copiar-seleccion': {
      if (!ninja || !busqueda || typeof busqueda !== 'object' || !('ofertas' in busqueda) || !navigator.clipboard) return;
      const texto = textoSeleccion(busqueda.ofertas, seleccion, ninja.divisas);
      void navigator.clipboard.writeText(texto).then(() => {
        seleccionCopiada = true;
        pintar();
        setTimeout(() => { if (seleccionCopiada) { seleccionCopiada = false; pintar(); } }, 1500);
      });
      return;
    }
    case 'a-trade':
      valoracion = { tipo: 'trade' };
      busqueda = null;
      ofertaAbierta = null;
      seleccion = new Set();
      whisperCopiado = null;
      void trade?.cargarStats().then(() => { filtros = item ? crearFiltros(item) : []; pintar(); });
      return pintar();
    case 'ajustes':
      vista = vista === 'ajustes' ? 'item' : 'ajustes';
      void prepararLigas().then(pintar);
      return pintar();
    case 'volver': vista = 'item'; return pintar();
    case 'actualizar': return void instalarActualizacion();
    case 'buscar-actualizacion': return void comprobarActualizacion();
    case 'restablecer-posicion': if (esTauri) void invoke('restablecer_posicion'); return;
    case 'ver-texto': verTexto = !verTexto; return pintar();
    case 'principal': if (esTauri) void invoke('abrir_principal'); return;
    case 'fijar': ajustes.fijado = !ajustes.fijado; guardar(); return pintar();
    case 'cerrar': if (esTauri) void invoke('ocultar'); return;
  }
});

// Ojo: al pasar el ratón enseña el objeto. Delegado en #app porque la lista se repinta entera.
app.addEventListener('mouseover', (e) => {
  const ojo = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-ojo]') : null;
  if (ojo) mostrarTooltip(Number(ojo.dataset.ojo));
});
app.addEventListener('mouseout', (e) => {
  const ojo = e.target instanceof Element ? e.target.closest('[data-ojo]') : null;
  if (ojo && !(e.relatedTarget instanceof Node && ojo.contains(e.relatedTarget))) ocultarTooltip();
});
app.addEventListener('mouseleave', ocultarTooltip);
// Si un icono no carga, se vuelve al texto de la divisa.
app.addEventListener('error', (e) => {
  const img = e.target;
  if (img instanceof HTMLImageElement && img.classList.contains('moneda')) img.replaceWith(document.createTextNode(` ${img.alt}`));
}, true);

// Arrastre desde cualquier elemento hijo de la cabecera (el atributo nativo solo actúa sobre el nodo exacto).
app.addEventListener('mousedown', (e) => {
  if (!esTauri || e.button !== 0) return;
  const el = e.target instanceof Element ? e.target : null;
  if (!el || !el.closest('[data-tauri-drag-region]')) return;
  if (el.closest('button, a, input, select')) return;
  if (!el.hasAttribute('data-tauri-drag-region')) {
    void getCurrentWindow().startDragging();
  }
});

/** Marca en rojo los dos campos de la fila si el mínimo supera al máximo (sin repintar, para no perder el foco). */
function marcarLimites(el: HTMLInputElement, f: Filtro) {
  const mal = rangoInvalido(f);
  el.closest('.limites')?.querySelectorAll('input').forEach((x) => x.classList.toggle('invalido', mal));
  el.closest('.limites')?.toggleAttribute('title', mal);
}

app.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.filtro) filtros[Number(el.dataset.filtro)].activo = el.checked;
  if (el.dataset.modo === 'rapido' || el.dataset.modo === 'amplio') {
    ajustes.modoPrecio = el.dataset.modo;
    guardar();
    aplicarModo(filtros, ajustes.modoPrecio);
    return pintar();
  }
  if (el.dataset.min) {
    const f = filtros[Number(el.dataset.min)];
    f.min = parsearLimite(el.value);
    // A mano: el selector Rápido/Amplio ya no lo toca (salvo que coincida con lo que pondría el modo).
    f.editado = f.min !== minimoSegunModo(f, ajustes.modoPrecio);
    el.classList.toggle('editado', f.editado);
    marcarLimites(el, filtros[Number(el.dataset.min)]);
  }
  if (el.dataset.max) {
    filtros[Number(el.dataset.max)].max = parsearLimite(el.value);
    marcarLimites(el, filtros[Number(el.dataset.max)]);
  }
  const k = el.dataset.ajuste as keyof Ajustes | undefined;
  if (!k) return;
  const valor = el.type === 'checkbox' ? el.checked : ['opacidad', 'tolerancia'].includes(k) ? Number(el.value) : el.value;
  (ajustes as unknown as Record<string, unknown>)[k] = valor;
  if (k === 'ligaNinja' || k === 'ligaTrade') { ninja = undefined; trade = undefined; void prepararLigas(); }
  guardar();
});

app.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.ajuste === 'opacidad') document.documentElement.style.setProperty('--opacidad', el.value);
});

// Ctrl+rueda cambia la opacidad (funciona aunque el panel no tenga el foco).
app.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  ajustes.opacidad = Math.min(1, Math.max(0.4, Math.round((ajustes.opacidad + (e.deltaY < 0 ? 0.04 : -0.04)) * 100) / 100));
  guardar();
}, { passive: false });

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && esTauri) void invoke('ocultar'); });
window.addEventListener('blur', () => { if (esTauri && ajustes.tomarFoco && !ajustes.fijado) void invoke('ocultar'); });

// La ventana mide lo mismo que el panel: así no hay zonas transparentes que capturen clics del juego.
new ResizeObserver(() => {
  if (esTauri) void invoke('ajustar_alto', { alto: Math.ceil(app.getBoundingClientRect().height) + 2 });
}).observe(app);

async function arrancar() {
  guardar();
  pintar();
  if (esTauri) {
    void aplicarArteRarezas();
    await listen<{ texto: string; origen: string }>('item-copiado', (e) => void procesar(e.payload.texto));
    await listen<{ version: string }>('actualizacion-disponible', (e) => { actualizacion = { version: e.payload.version }; pintar(); });
    await listen<number>('actualizacion-progreso', (e) => { actualizacion = { ...actualizacion, progreso: e.payload }; pintar(); });
    version = await getVersion();
  } else {
    // Vista previa en el navegador (npm run web:dev): datos de ejemplo, sin red.
    const demo = await import('./demo');
    http = demo.httpDemo;
    void procesar(demo.itemDemo(new URLSearchParams(location.search).get('item')));
  }
}
void arrancar();
