// Vista y lógica compartida de búsqueda en el trade oficial para la ventana principal.
// Reutiliza los mismos módulos puros y convenciones del overlay (main.ts) sin modificar main.ts.
import { ICO_BALANZA } from '../ico-balanza';
import { puedeBuscarParecidas } from '../busqueda-precios';
import { claseDeRareza, partesCabecera } from '../cabecera-item';
import { LOCAL, tx } from '../i18n';
import { teclaAnalizar } from '../atajos';
import { modoGuardado, modoPara, type ModoPrecio } from '../amplio';
import { lineaPerdidaHtml, marcaPropiedad, marcasContraItem, marcasEquipado, perdidosHtml, type ReferenciaEquipado } from '../mejora';
import { contarBuscados, modsCoincidentes } from '../comparar';
import { metricasOfertas, repartirMods, type RepartoOferta } from './ofertas-mods';
import { tituloTierEstimado, type EstadoCrafteo } from '../crafteo';
import { botonesEstadoHtml, filtroDeLinea } from '../filtros-propiedades';
import { medidaHtml } from '../desplegables';
import { iconosCargados, urlIconoSegura } from '../iconos';
import { contarImplicitos, type Item, type Mod, valorMod } from '../item';
import { sePuedeCraftear } from '../item-visto';
import { limitesHtml } from '../limites';
import { abreviar, type Divisas, redondear } from '../ninja';
import { cantidadHtml, modoRendimientoActivo } from '../precio-html';
import { busquedaVisible, type EstadoBase } from '../base-crafteo';
import { cabeceraBaseHtml, modoBase, precioBaseHtml } from '../base-vista';
import { origenPrecioHtml, precioResumenHtml } from '../origen-precio';
import { avisoPocosRolls, buscaRolls, type ResumenOfertas, resumirOfertas, textoSinOfertas } from '../precio';
import { formatearPropiedades, leerPropiedades } from '../propiedades';
import { celdaMejoraHtml, ICO_APS, ICO_CRIT, ICO_DPS, ICO_SOCKET, leerOrdenOfertas, type MejoraOferta, ordenarOfertas, type OrdenOfertas, type Prioridad, selectorOrdenHtml } from '../ofertas-mejora';
import { claseMod, claseTipo } from '../mods-tipo';
import { ayudaFiltro, esTotalElegido, modsBuscados } from '../pesos';
import { etiquetaAfijoTier } from '../overlay-ui';
import {
  desgloseDps,
  detalleDps,
  estadoParaItem,
  type Filtro,
  haceCuanto,
  type Oferta,
  puedeElegirBase,
  textoVacios,
  type ResultadoTrade,
} from '../trade';
import type { OfertasPob } from './datos';

export type EstadoTrade = 'available' | 'securable' | 'onlineleague' | 'online' | 'any';
export type MenuTrade = 'divisa' | 'estado' | 'tiempo';

export interface AlmacenamientoAjustes {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

export interface AjustesTrade {
  ligaTrade: string;
  estado: EstadoTrade;
  divisa: string;
  tiempo: string;
  modoPrecio: ModoPrecio;
  tolerancia: number;
  mismaBase: boolean;
  /** Solo para el item actual, desde su cabecera: buscar en su clase (por defecto) y solo en su rareza. */
  filtrarCategoria?: boolean;
  filtrarRareza?: boolean;
}

/** Claves editables desde los controles del trade de la ventana principal. */
export type AjustesTradeEditable = Pick<AjustesTrade, 'divisa' | 'estado' | 'tiempo' | 'modoPrecio' | 'tolerancia' | 'mismaBase'>;

export type EstadoBusquedaTrade = ResultadoTrade | 'buscando' | { error: string } | null;

export const ESTADOS_TRADE: Array<[EstadoTrade, string]> = [
  ['available', tx('Compra inmediata y en persona')],
  ['securable', tx('Compra inmediata')],
  ['onlineleague', tx('En persona (conectado en la liga)')],
  ['online', tx('En persona (conectado)')],
  ['any', tx('Cualquiera')],
];

export const ESTADOS_CORTOS: Record<EstadoTrade, string> = {
  available: tx('Inmediata y en persona'),
  securable: tx('Compra inmediata'),
  onlineleague: tx('En persona (liga)'),
  online: tx('En persona'),
  any: tx('Cualquiera'),
};

// Ids de /api/trade2/data/filters (trade_filters.price e indexed), iguales a los del overlay.
export const DIVISAS_TRADE: Array<[string, string, string]> = [
  ['', 'Exalted equiv.', 'Exalted Orb Equivalent'],
  ['exalted_divine', tx('Exalted o Divine'), 'Exalted or Divine Orbs'],
  ['exalted', 'Exalted Orb', 'Exalted Orb'],
  ['chaos', 'Chaos Orb', 'Chaos Orb'],
  ['divine', 'Divine Orb', 'Divine Orb'],
  ['annul', 'Annulment', 'Orb of Annulment'],
  ['regal', 'Regal Orb', 'Regal Orb'],
  ['vaal', 'Vaal Orb', 'Vaal Orb'],
  ['alch', 'Alchemy', 'Orb of Alchemy'],
  ['aug', 'Augmentation', 'Orb of Augmentation'],
  ['transmute', 'Transmutation', 'Orb of Transmutation'],
  ['mirror', 'Mirror', 'Mirror of Kalandra'],
];

export const TIEMPOS_TRADE: Array<[string, string, string]> = [
  ['', tx('Cualquiera'), tx('Cualquiera')],
  ['1hour', tx('1 hora'), tx('1 hora')],
  ['3hours', tx('3 horas'), tx('3 horas')],
  ['12hours', tx('12 horas'), tx('12 horas')],
  ['1day', tx('1 día'), tx('1 día')],
  ['3days', tx('3 días'), tx('3 días')],
  ['1week', tx('1 semana'), tx('1 semana')],
  ['2weeks', tx('2 semanas'), tx('2 semanas')],
  ['1month', tx('1 mes'), tx('1 mes')],
  ['2months', tx('2 meses'), tx('2 meses')],
];

export const MODOS_PRECIO: Array<[ModoPrecio, string, string]> = [
  ['parecido', tx('Parecidos'), tx('Busca también items algo peores y mejores que el tuyo (mínimos un 15 % más bajos y puede faltar un mod) y corrige su precio por las diferencias')],
  ['rapido', tx('Rápido'), tx('Mínimos sugeridos: ofertas más parecidas a tu item')],
  ['amplio', tx('Amplio'), tx('Baja un 10 % cada mínimo sugerido: más ofertas. No cambia los que escribiste a mano')],
];

export const AJUSTES_TRADE_DEFECTO: AjustesTrade = {
  ligaTrade: '',
  estado: 'securable',
  divisa: '',
  tiempo: '',
  modoPrecio: 'parecido',
  tolerancia: 0,
  mismaBase: false,
};

function storagePorDefecto(): AlmacenamientoAjustes | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}

export function esEstadoTrade(v: unknown): v is EstadoTrade {
  return typeof v === 'string' && v in ESTADOS_CORTOS;
}

export function esDivisaTrade(v: unknown): v is string {
  return typeof v === 'string' && DIVISAS_TRADE.some(([id]) => id === v);
}

export function esTiempoTrade(v: unknown): v is string {
  return typeof v === 'string' && TIEMPOS_TRADE.some(([id]) => id === v);
}

export function esModoPrecio(v: unknown): v is ModoPrecio {
  return v === 'parecido' || v === 'rapido' || v === 'amplio';
}

/** Lee los ajustes compartidos del trade desde localStorage ('ajustes'). */
export function leerAjustesTrade(
  storage: AlmacenamientoAjustes | undefined = storagePorDefecto(),
): AjustesTrade {
  if (!storage) return { ...AJUSTES_TRADE_DEFECTO };
  try {
    const raw = storage.getItem('ajustes');
    if (!raw) return { ...AJUSTES_TRADE_DEFECTO };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...AJUSTES_TRADE_DEFECTO };
    }
    const rec = parsed as Record<string, unknown>;
    const ligaTrade =
      typeof rec.ligaTrade === 'string' && rec.ligaTrade.trim()
        ? rec.ligaTrade.trim()
        : typeof rec.ligaNinja === 'string' && rec.ligaNinja.trim()
          ? rec.ligaNinja.trim()
          : '';
    const tolerancia =
      typeof rec.tolerancia === 'number' && Number.isFinite(rec.tolerancia) && rec.tolerancia >= 0 && rec.tolerancia <= 1
        ? rec.tolerancia
        : AJUSTES_TRADE_DEFECTO.tolerancia;
    return {
      ligaTrade,
      estado: esEstadoTrade(rec.estado) ? rec.estado : AJUSTES_TRADE_DEFECTO.estado,
      divisa: esDivisaTrade(rec.divisa) ? rec.divisa : AJUSTES_TRADE_DEFECTO.divisa,
      tiempo: esTiempoTrade(rec.tiempo) ? rec.tiempo : AJUSTES_TRADE_DEFECTO.tiempo,
      modoPrecio: modoGuardado(rec),
      tolerancia,
      mismaBase: typeof rec.mismaBase === 'boolean' ? rec.mismaBase : AJUSTES_TRADE_DEFECTO.mismaBase,
    };
  } catch {
    return { ...AJUSTES_TRADE_DEFECTO };
  }
}

/**
 * Guarda únicamente las claves modificadas (divisa, estado, tiempo, modoPrecio, tolerancia, mismaBase)
 * dentro del objeto JSON compartido en localStorage ('ajustes').
 */
export function guardarAjustesTrade(
  parcial: Partial<AjustesTradeEditable>,
  storage: AlmacenamientoAjustes | undefined = storagePorDefecto(),
): void {
  if (!storage) return;
  try {
    const raw = storage.getItem('ajustes');
    let obj: Record<string, unknown> = {};
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    }
    if (parcial.divisa !== undefined && esDivisaTrade(parcial.divisa)) {
      obj.divisa = parcial.divisa;
    }
    if (parcial.estado !== undefined && esEstadoTrade(parcial.estado)) {
      obj.estado = parcial.estado;
    }
    if (parcial.tiempo !== undefined && esTiempoTrade(parcial.tiempo)) {
      obj.tiempo = parcial.tiempo;
    }
    if (parcial.modoPrecio !== undefined && esModoPrecio(parcial.modoPrecio)) {
      obj.modoPrecio = parcial.modoPrecio;
      obj.parecidoMigrado = true;
    }
    if (parcial.tolerancia !== undefined && Number.isFinite(parcial.tolerancia) && parcial.tolerancia >= 0 && parcial.tolerancia <= 1) {
      obj.tolerancia = parcial.tolerancia;
    }
    if (typeof parcial.mismaBase === 'boolean') {
      obj.mismaBase = parcial.mismaBase;
    }
    storage.setItem('ajustes', JSON.stringify(obj));
  } catch {
    // Ignorar errores de cuota o JSON en localStorage.
  }
}

export { crearFiltrosItem } from '../motor-tasacion';

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function claseDivisa(divisa: string): string {
  if (divisa === 'divine' || divisa === 'exalted' || divisa === 'chaos' || divisa === 'mirror') {
    return `div-${divisa}`;
  }
  return '';
}

/** Iconos de divisa (trade2 /data/static) para el desplegable Divisa. '' = equivalente en Exalted. */
export function iconosDivisaHtml(v: string): string {
  if (modoRendimientoActivo()) return '';
  const ids = v === '' ? ['exalted'] : v === 'exalted_divine' ? ['exalted', 'divine'] : [v];
  return ids
    .map((id) => urlIconoSegura(iconosCargados().get(id)?.url))
    .map((u) => (u ? `<img class="desp-ico" src="${esc(u)}" alt="" draggable="false">` : ''))
    .join('');
}

/** Precio de una oferta con icono de divisa de /data/static o texto de respaldo. */
export function precioOfertaHtml(o: Oferta, divisas?: Divisas): string {
  const info = iconosCargados().get(o.divisa);
  const nombre = info?.texto ?? divisas?.nombres.get(o.divisa) ?? o.divisa;
  const url = urlIconoSegura(info?.url);
  const cuerpo = cantidadHtml(redondear(o.cantidad), abreviar(o.divisa), nombre, url);
  return `<span class="oferta-precio ${claseDivisa(o.divisa)}" title="${esc(`${redondear(o.cantidad)} × ${nombre}`)}">${cuerpo}</span>`;
}

function filaFiltroHtml(f: Filtro, i: number, crafteo?: EstadoCrafteo, equipado?: ReferenciaEquipado, modsItem: Mod[] = [], contenido?: string): string {
  const emp =
    !f.derivado && !f.propiedad && crafteo
      ? crafteo.emparejados.find((e) => e.mod === f.mod || e.mod.texto === f.mod.texto)
      : undefined;
  const afijoTipo = f.mod.afijo ?? emp?.afijo;
  const afijoTitulo = afijoTipo
    ? `${afijoTipo === 'prefix' ? tx('Prefijo') : tx('Sufijo')}${f.mod.afijo ? '' : tx(' estimado')}`
    : '';
  const tierVal = f.mod.tier ?? emp?.tier;
  const tierTitulo = emp && tierVal !== undefined ? tituloTierEstimado(emp) : '';
  // Un solo código «P6» / «S1» / «T3», como en el overlay.
  const codigo = etiquetaAfijoTier(afijoTipo, tierVal);
  const titulos = [afijoTitulo, tierTitulo].filter(Boolean).join(' · ');
  let colIzq = '';
  if (f.derivado) {
    colIzq = `<span class="sigma" title="${f.derivado === 'info' ? tx('Calculado (solo información)') : tx('Mod derivado: total calculado')}">${f.derivado === 'contador' ? '#' : 'Σ'}</span>`;
  } else if (codigo) {
    colIzq = `<span class="trade-tier${afijoTipo ? ` ${afijoTipo}` : ''}${tierVal === 1 ? ' t1' : ''}"${titulos ? ` title="${esc(titulos)}"` : ''}>${esc(codigo)}</span>`;
  }
  const filtrable = Boolean(f.statId || f.propiedad);
  const clase = `trade-mod-txt ${f.mod.tipo} ${f.propiedad ? 'propiedad' : f.derivado ? `derivado ${f.derivado}` : f.statId ? claseMod(f.mod) : 'sin-stat'}`;
  const admiteLimites = filtrable && !f.excluir && (f.min !== undefined || f.max !== undefined || valorMod(f.mod) !== undefined || (f.anadido && f.mod.texto.includes('#')));
  const limites = admiteLimites ? limitesHtml(f, i, 'data-trade-') : '';
  const cmp = f.propiedad || f.derivado || f.anadido ? { antes: '', despues: '' } : marcasEquipado(f.mod.texto, equipado, modsItem.map((m) => m.texto), modsItem.indexOf(f.mod), contarImplicitos(modsItem));
  const badgeExtra = f.anadido && f.tipoStat && f.tipoStat !== 'explicit' && !claseTipo(f.mod.tipo)
    ? `<i class="bmod-badge bmod-badge-${esc(f.tipoStat)}">${esc(f.tipoStat)}</i>`
    : '';
  const pillExcluir = f.excluir ? `<span class="tag tag-bad trade-not-pill">${tx`Evitar`}</span>` : '';
  const btnQuitar = f.anadido
    ? `<button type="button" class="trade-quitar-mod" data-trade-quitar="${i}" title="${esc(tx('Quitar'))}" aria-label="${esc(tx('Quitar'))}">×</button>`
    : '';
  return `<tr class="trade-mod-fila${filtrable ? '' : ' no-filtrable'}${f.excluir ? ' is-excluir' : ''}">
    <td class="trade-col-tier">${colIzq}</td>
    <td class="trade-col-mod">
      <label class="trade-fila">
        <input type="checkbox" class="trade-chk-oculta" data-trade-filtro="${i}" ${f.activo ? 'checked' : ''} ${filtrable ? '' : 'disabled'}>
        <span class="trade-mod-pill">${pillExcluir}${badgeExtra}${cmp.antes}${contenido ?? `<span class="${clase}" title="${esc(ayudaFiltro(f))}">${esc(f.mod.texto)}</span>`}${cmp.despues}</span>
      </label>
    </td>
    <td class="ta-r trade-col-lim">${limites}${btnQuitar}</td>
  </tr>`;
}

export function desplegableHtml(
  id: MenuTrade,
  etiqueta: string,
  opciones: Array<[string, string, string]>,
  actual: string,
  menuAbierto: MenuTrade | null,
  icono?: (v: string) => string,
): string {
  const abierto = menuAbierto === id;
  const elegida = opciones.find(([v]) => v === actual) ?? opciones[0];
  const ops = opciones
    .map(([v, corto, largo]) => {
      const sel = v === elegida[0];
      return `<button type="button" class="desp-op${sel ? ' activo' : ''}" role="option" aria-selected="${sel}" title="${esc(largo)}" data-trade-opcion="${id}" data-trade-valor="${esc(v)}">
        <span class="desp-op-txt">${icono ? icono(v) : ''}<span>${esc(corto)}</span></span>
      </button>`;
    })
    .join('');
  return `<div class="desp">
    <span class="desp-etq">${esc(etiqueta)}</span>
    <button type="button" class="desp-btn desp-${id}${abierto ? ' abierto' : ''}" data-trade-menu="${id}"
      aria-haspopup="listbox" aria-expanded="${abierto}" title="${esc(etiqueta)}: ${esc(elegida[2])}">
      ${icono ? icono(elegida[0]) : ''}<span class="desp-txt">${esc(elegida[1])}</span><span class="desp-chev" aria-hidden="true">${abierto ? '˄' : '˅'}</span>
    </button>
    ${medidaHtml(opciones.map(([, corto]) => corto), Boolean(icono))}
    ${abierto ? `<div class="desp-menu menu-${id}" role="listbox" aria-label="${esc(etiqueta)}">${ops}</div>` : ''}
  </div>`;
}

export interface OpcionesRenderFiltrosTrade {
  item: Item | null;
  filtros: Filtro[];
  ajustes: AjustesTrade;
  cargandoStats: boolean;
  busqueda: EstadoBusquedaTrade;
  comoBase?: EstadoBase | null;
  divisas?: Divisas;
  menuAbierto: MenuTrade | null;
  verDerivados: boolean;
  verPropiedades: boolean;
  enlaceWeb?: string;
  crafteo?: EstadoCrafteo;
  /** Mods del item equipado (PoB2) para las flechas ▲/▼. */
  equipado?: ReferenciaEquipado;
  /** Botones para elegir con qué hueco se compara (selectorHuecoHtml). */
  selectorHueco?: string;
  /** Los mods filtrables se pintan dentro de la tarjeta del item (renderFiltrosItemTrade), como en el overlay. */
  filtrosEnItem?: boolean;
}

/** Base del item como un filtro más: marcada, solo ofertas de esa base; sin marcar, cualquiera de su clase. */
function filaBaseHtml(item: Item, mismaBase: boolean): string {
  if (!puedeElegirBase(item)) return '';
  const ayuda = tx`Marcada: solo ofertas de ${item.base}. Sin marcar: cualquier base de ${item.clase}`;
  return `<table class="trade-filtros-tabla propiedades"><tr class="trade-mod-fila"><td class="trade-col-tier"></td><td class="trade-col-mod"><label class="trade-fila" title="${esc(ayuda)}"><input type="checkbox" class="trade-chk-oculta" data-trade-misma-base ${mismaBase ? 'checked' : ''}><span class="trade-mod-pill"><span class="item-prop-line"><span class="prop-label">${tx`Base:`} </span><span class="prop-val">${esc(item.base)}</span></span></span></label></td><td class="trade-col-lim"></td></tr></table>`;
}

/** Propiedades del item (sockets, DPS, defensas…) como filtros: cada línea con su clic y mín/máx como el overlay. Los niveles van en la cabecera. */
function propiedadesFiltrablesHtml(item: Item, filtros: Filtro[], equipado?: ReferenciaEquipado): string {
  const filas = formatearPropiedades(leerPropiedades(item.texto), item.texto, { incluirRareza: false, incluirNiveles: false, socketsSiempre: true })
    .filter((l) => l.tipo !== 'separador')
    .map((l) => {
      const extra = l.extra ? ` <span class="prop-extra">(${esc(l.extra)})</span>` : '';
      const texto = `<span class="item-prop-line"><span class="prop-label">${esc(l.etiqueta)}: </span><span class="prop-val num${l.tipo === 'mod' ? ' is-mod' : ''}">${esc(l.valor)}</span>${extra}${marcaPropiedad(l, equipado)}</span>`;
      const i = filtroDeLinea(l.etiqueta, filtros, l.valor);
      return i >= 0
        ? filaFiltroHtml(filtros[i], i, undefined, undefined, undefined, texto)
        : `<tr class="trade-mod-fila no-filtrable"><td class="trade-col-tier"></td><td class="trade-col-mod"><span class="trade-mod-pill">${texto}</span></td><td class="trade-col-lim"></td></tr>`;
    })
    .join('');
  return filas ? `<table class="trade-filtros-tabla propiedades">${filas}</table><div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>` : '';
}

/** Cabecera de la tarjeta del item: nombre, base y línea de datos pulsables, como en el overlay. */
export function renderCabeceraItemTrade(opts: Pick<OpcionesRenderFiltrosTrade, 'item' | 'filtros' | 'ajustes' | 'comoBase'>, rarityCss: string): string {
  const { item, filtros, ajustes } = opts;
  if (!item) return '';
  const p = partesCabecera({
    item,
    conTrade: item.rareza !== 'Currency',
    filtros,
    mismaBase: Boolean(opts.comoBase?.ver || ajustes?.mismaBase),
    filtrarCategoria: ajustes?.filtrarCategoria !== false,
    filtrarRareza: Boolean(ajustes?.filtrarRareza) && !opts.comoBase?.ver,
    atributo: 'data-trade-accion',
  });
  return `<div class="item-header rarity-${esc(rarityCss)}"><h2 class="item-name">${p.titulo}</h2>${p.base ? `<div class="item-base">${p.base}</div>` : ''}</div>
    <div class="item-sub">${p.sub}</div>`;
}

/** Los mods derivados que no van ya con los del item, plegados. */
function plegableDerivadosHtml(filtros: Filtro[], abierto: boolean): string {
  const plegados = filtros.filter((f) => f.derivado && !esTotalElegido(f));
  const n = plegados.length;
  if (!n) return '';
  const activos = plegados.filter((f) => f.activo).length;
  const filas = filtros.map((f, i) => (plegados.includes(f) ? filaFiltroHtml(f, i) : '')).join('');
  return `<button type="button" class="trade-plegar" data-trade-accion="derivados" aria-expanded="${abierto}">${abierto ? tx('▾ Ocultar mods derivados') : tx`▸ Mostrar ${n} ${n === 1 ? tx('mod derivado') : tx('mods derivados')}`}${activos ? ` ${tx`· ${activos} activo${activos > 1 ? 's' : ''}`}` : ''}</button>
       ${abierto ? `<table class="trade-filtros-tabla derivados">${filas}</table>` : ''}`;
}

/** Mods del item como filtros (casilla + mín/máx), propiedades, derivados y lo que se pierde frente a lo equipado. */
export function renderFiltrosItemTrade(opts: OpcionesRenderFiltrosTrade): string {
  const { item, filtros, cargandoStats, verDerivados, crafteo, equipado } = opts;
  if (!item) return '';
  if (cargandoStats) {
    return propiedadesFiltrablesHtml(item, [], equipado) + `<div class="empty-item-box"><span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Cargando estadísticas del trade…`}</span></span></div>`;
  }
  const propias = filtros.map((f, i) => ((f.derivado && !esTotalElegido(f)) || f.propiedad ? '' : filaFiltroHtml(f, i, crafteo, equipado, item.mods))).join('');
  const plegableDeriv = plegableDerivadosHtml(filtros, verDerivados);
  const buscadorExtra = item.rareza !== 'Currency'
    ? `<div class="trade-add-mod" data-trade-buscador-host></div>`
    : '';
  return `${propiedadesFiltrablesHtml(item, filtros, equipado)}
       ${propias ? `<table class="trade-filtros-tabla">${propias}</table>` : filtros.some((f) => f.propiedad) ? '' : `<div class="trade-nota">${tx`Sin mods para filtrar: se buscará por tipo de objeto.`}</div>`}
       ${buscadorExtra}
       ${opts.selectorHueco ?? ''}
       ${perdidosHtml(item.mods.map((m) => m.texto), equipado, contarImplicitos(item.mods))}
       ${plegableDeriv}
       ${botonesEstadoHtml(filtros, 'data-trade-accion')}`;
}

/** Renderiza el panel de filtros y controles de búsqueda del trade oficial en la vista Precio. */
export function renderPanelFiltrosTrade(opts: OpcionesRenderFiltrosTrade): string {
  const { item, filtros, ajustes, cargandoStats, busqueda, menuAbierto, verDerivados, verPropiedades, enlaceWeb, crafteo, equipado, filtrosEnItem } = opts;

  if (!item) {
    return `
      <div class="panel-title">
        <span>${tx`Búsqueda en el trade oficial`}</span>
        <span class="c-muted" style="font-size: var(--fs-sm);">${tx`Una búsqueda por pulsación`}</span>
      </div>
      <div class="empty-item-box">
        ${tx`Copia un item con`} <span class="kbd">${esc(teclaAnalizar())}</span> ${tx`o elige uno del Historial para ajustar filtros y buscar en el trade.`}
      </div>
    `;
  }

  const buscando = busquedaVisible(busqueda, opts.comoBase) === 'buscando';
  const propias = filtros.map((f, i) => ((f.derivado && !esTotalElegido(f)) || f.propiedad ? '' : filaFiltroHtml(f, i, crafteo, equipado, item.mods))).join('');
  const filasProp = filtros.map((f, i) => (f.propiedad && !f.propiedad.estado ? filaFiltroHtml(f, i) : '')).join('');

  const nProp = filtros.filter((f) => f.propiedad && !f.propiedad.estado).length;
  const nPropActivas = filtros.filter((f) => f.propiedad && !f.propiedad.estado && f.activo).length;
  const plegableProp = nProp
    ? `<button type="button" class="trade-plegar" data-trade-accion="propiedades" aria-expanded="${verPropiedades}">${verPropiedades ? tx('▾ Ocultar propiedades') : tx`▸ Filtrar por ${nProp} propiedades`}${nPropActivas ? ` ${tx`· ${nPropActivas} activa${nPropActivas > 1 ? 's' : ''}`}` : ''}</button>
       ${verPropiedades ? `<table class="trade-filtros-tabla propiedades">${filasProp}</table>` : ''}`
    : '';

  const plegableDeriv = plegableDerivadosHtml(filtros, verDerivados);

  const estados = ESTADOS_TRADE.map(([v, t]): [string, string, string] => [v, ESTADOS_CORTOS[v], t]);
  const desplegables = [
    desplegableHtml('divisa', tx('Divisa'), DIVISAS_TRADE, ajustes.divisa, menuAbierto, iconosDivisaHtml),
    desplegableHtml('estado', tx('Ofertas'), estados, estadoParaItem(item, ajustes.estado), menuAbierto),
    desplegableHtml('tiempo', tx('Listado'), TIEMPOS_TRADE, ajustes.tiempo, menuAbierto),
  ];
  const barraHtml = `<div class="barra-trade">
    <div class="barra-desplegables">${desplegables.join('')}</div>
  </div>`;

  const modos = [...MODOS_PRECIO.filter(([m]) => modoPara(item, m) === m), ...(opts.comoBase ? [modoBase(opts.comoBase)] : [])];
  const modoElegido = opts.comoBase?.ver ? 'base' : modoPara(item, ajustes.modoPrecio);
  const modoHtml = opts.comoBase || filtros.some((f) => f.minBase !== undefined && !f.propiedad?.exacto && f.derivado !== 'contador')
    ? `<div class="modo-precio" role="radiogroup" aria-label="${tx`Mínimos de la búsqueda`}">${modos.map(([m, t, ayuda]) =>
        `<label title="${esc(ayuda)}"><input type="radio" name="principal-modo-precio" data-trade-modo="${m}" ${modoElegido === m ? 'checked' : ''}>${esc(t)}</label>`,
      ).join('')}</div>`
    : '';

  // «Trade» abre la búsqueda cuyas ofertas se están viendo; en «Base», la de lo que hay marcado ahora.
  const vista = busquedaVisible(busqueda, opts.comoBase);
  const enlaceActual =
    vista && typeof vista === 'object' && 'enlace' in vista && !(opts.comoBase?.ver && enlaceWeb)
      ? vista.enlace
      : enlaceWeb;
  const enlaceHtml = enlaceActual
    ? `<button type="button" class="btn-trade" data-trade-url="${esc(enlaceActual)}" title="${tx`Abrir esta búsqueda en pathofexile.com/trade2`}">${ICO_BALANZA}${tx`Trade`}</button>`
    : '';

  const cuerpoFiltros = filtrosEnItem
    ? ''
    : cargandoStats
    ? `<div class="empty-item-box"><span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Cargando estadísticas del trade…`}</span></span></div>`
    : `${filaBaseHtml(item, Boolean(opts.comoBase?.ver || ajustes.mismaBase))}${plegableProp}
       ${propias ? `<table class="trade-filtros-tabla">${propias}</table>` : `<div class="trade-nota">${tx`Sin mods para filtrar: se buscará por tipo de objeto.`}</div>`}
       ${opts.selectorHueco ?? ''}
       ${perdidosHtml(item.mods.map((m) => m.texto), equipado, contarImplicitos(item.mods))}
       ${plegableDeriv}
       ${botonesEstadoHtml(filtros, 'data-trade-accion')}`;

  // Con los filtros en la tarjeta del item, la base ya se ve allí.
  const subDetalle = !filtrosEnItem && ajustes.mismaBase ? tx('misma base') : '';

  return `
    <div class="panel-title" style="margin-bottom: 6px;">
      <span>${filtrosEnItem ? tx('Búsqueda en el trade') : tx('Filtros de la búsqueda')}</span>
      ${subDetalle || modoHtml ? `<span class="panel-title-right">${subDetalle ? `<span class="c-muted" style="font-size: var(--fs-sm);">${esc(subDetalle)}</span>` : ''}${modoHtml}</span>` : ''}
    </div>
    ${cuerpoFiltros}
    <div class="trade-toolbar-row">
      ${barraHtml}
      <div class="trade-acciones-bar">
        <button type="button" class="btn-primary trade-btn-buscar" data-trade-accion="buscar" ${buscando ? `disabled aria-label="${tx`Buscando…`}" title="${tx`Buscando…`}"` : ''}>
          <span>${tx('Buscar')}</span>${buscando ? '<span class="trade-spinner" aria-hidden="true"></span>' : ''}
        </button>
        ${enlaceHtml}
      </div>
    </div>
    ${precioBaseHtml(opts.comoBase, opts.divisas, 'data-trade-url', etiquetaConfianza)}
  `;
}

export interface OpcionesRenderResultadosTrade {
  item: Item | null;
  filtros: Filtro[];
  ajustes: AjustesTrade;
  busqueda: EstadoBusquedaTrade;
  divisas?: Divisas;
  whisperCopiado: number | null;
  ofertasPob?: OfertasPob;
  comoBase?: EstadoBase | null;
}

/** Ofertas con «Le falta de tu item» abierto: la tabla se repinta entera al copiar un whisper, al ordenar o cuando PoB2 termina. */
const perdidosAbiertos = new Set<string>();
const claveOferta = (o: Oferta): string => [o.vendedor, o.hace, o.nombreItem, o.cantidad, o.divisa].join('|');

if (typeof document !== 'undefined') {
  // «toggle» no burbujea: se escucha en captura.
  document.addEventListener('toggle', (ev) => {
    const el = ev.target;
    if (!(el instanceof HTMLDetailsElement) || el.dataset.ofPerdidos === undefined) return;
    if (el.open) perdidosAbiertos.add(el.dataset.ofPerdidos);
    else perdidosAbiertos.delete(el.dataset.ofPerdidos);
  }, true);
}

/** Todos los mods de la oferta en una lista y, plegado debajo, lo que se pierde del item. */
function modsOfertaHtml(o: Oferta, reparto: RepartoOferta | null, opts: OpcionesTablaOfertas): string {
  const mods = o.mods ?? [];
  if (!reparto) return '<span class="c-muted">—</span>';
  const { buscados, misMods } = opts;
  const n = o.nImplicitos ?? 0;
  const coinc = modsCoincidentes(mods, buscados.flat());
  // Diferencias con el item del price check, como en la ficha del ojo del overlay.
  const marcas = marcasContraItem(mods, misMods, n, opts.nMios);
  const lineas = reparto.orden
    .map((i, k) => {
      const clases = [
        'of-mod',
        i < n ? 'is-implicit' : '',
        claseTipo(o.tiposMods?.[i]).trim(),
        i >= n && k > 0 && reparto.orden[k - 1] < n ? 'is-primer-explicito' : '',
        coinc[i] ? 'is-match' : '',
      ].filter(Boolean).join(' ');
      return `<li class="${clases}" title="${esc(mods[i])}"><span class="of-mod-txt">${esc(mods[i])}</span>${marcas[i]}</li>`;
    })
    .join('');
  const aciertos = contarBuscados(mods, buscados);
  const titulo = buscados.length ? ` title="${esc(tx`${aciertos} de ${buscados.length} mods buscados`)}"` : '';
  const cuantos = reparto.perdidos.length;
  const rotulo = opts.tituloPerdidos?.(cuantos) ?? tx`Le falta de tu item: ${cuantos} mod${cuantos === 1 ? '' : 's'}`;
  // Sin `data-perdidos`: cada oferta se abre por separado, y solo se recuerda mientras la app está abierta.
  const clave = claveOferta(o);
  const perdidos = cuantos
    ? `<details class="perdidos of-perdidos" data-of-perdidos="${esc(clave)}"${perdidosAbiertos.has(clave) ? ' open' : ''}><summary class="perdidos-tit">${rotulo}</summary>${reparto.perdidos.map((j) => `<div title="${esc(misMods[j])}">${lineaPerdidaHtml(misMods[j])}</div>`).join('')}</details>`
    : '';
  return `<ul class="of-mods-lista"${titulo}>${lineas}</ul>${perdidos}`;
}

export interface OpcionesTablaOfertas {
  ofertas: Oferta[];
  orden: OrdenOfertas;
  mejoras?: MejoraOferta[] | null;
  prioridad?: Prioridad;
  divisas?: Divisas;
  whisperCopiado: number | null;
  /** Con él, cada oferta se puede copiar (`data-trade-copiar`): la última copiada, o null. */
  itemCopiado?: number | null;
  /** Con él, cada oferta se puede añadir al carrito (`data-trade-carrito`): la última añadida, o null. */
  itemEnCarrito?: number | null;
  /** Mods de la búsqueda, para señalar los que coinciden: por cada filtro, los que cuentan para él. */
  buscados: string[][];
  /** Mods con los que se compara cada oferta, y cuántos de los primeros no son explícitos. */
  misMods: string[];
  nMios?: number;
  /** Título del desplegable con los mods de `misMods` que faltan. */
  tituloPerdidos?: (cuantos: number) => string;
}

/** Propiedades que en la cabecera de la tabla van con símbolo; las demás, con su nombre. */
const ICONO_METRICA: Record<string, string | undefined> = { DPS: ICO_DPS, Crit: ICO_CRIT, APS: ICO_APS, Sockets: ICO_SOCKET };

/** Nombre completo de cada propiedad, al apuntar a su símbolo o a su valor. */
const NOMBRE_METRICA: Record<string, string | undefined> = {
  DPS: tx('Daño por segundo (DPS) a máxima calidad'), Crit: tx('Probabilidad de crítico'), APS: tx('Ataques por segundo'), Sockets: tx('Sockets de runa'),
  Armour: tx('Armadura a máxima calidad'), Evasion: tx('Evasión a máxima calidad'), ES: tx('Escudo de energía a máxima calidad'), Block: tx('Probabilidad de bloqueo'), iLvl: tx('Nivel de objeto'), Lvl: tx('Nivel de gema'), Q: tx('Calidad'),
};

const ICO_COPIAR = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5.5V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h.5"/></svg>';
const ICO_CARRITO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2.5l2.1 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.45-1.15L21 7.5H6.2"/></svg>';

/** Tabla de ofertas del trade. `data-trade-whisper`, `data-trade-oferta` y `data-trade-craftear` llevan la posición en `ofertas`, sea cual sea el orden. */
export function tablaOfertasHtml(opts: OpcionesTablaOfertas): string {
  const { ofertas, orden, mejoras, divisas, whisperCopiado, misMods, nMios } = opts;
  const reparto = repartirMods(ofertas, misMods, nMios);
  const { columnas, valores } = metricasOfertas(ofertas);
  const nColumnas = columnas.length + (mejoras ? 4 : 3);
  const nombre = (c: string) => esc(NOMBRE_METRICA[c] ?? (c || tx('Otros')));
  const rotulo = (c: string) => ICONO_METRICA[c] ?? esc(c || tx('Otros'));
  // Bajo el número de sockets, el icono de cada runa y un aro por cada vacío; si falta algún icono, el texto de los vacíos.
  const socketsHtml = (o: Oferta): string => {
    const iconos = (o.engarzados ?? []).map((r) => ({ nombre: r.nombre, url: urlIconoSegura(r.icono) }));
    if (!iconos.length || iconos.some((r) => !r.url)) return textoVacios(o.socketsVacios);
    return iconos.map((r) => `<img class="of-runa" src="${esc(r.url)}" alt="${esc(r.nombre)}" title="${esc(r.nombre)}" draggable="false">`).join('')
      + `<span class="of-runa is-vacia" title="${tx`Socket vacío`}"></span>`.repeat(o.socketsVacios ?? 0);
  };
  const bloques = ordenarOfertas(ofertas, mejoras, orden, divisas, opts.prioridad)
    .map((i) => {
      const o = ofertas[i];
      const pila = o.cantidadPila ? `<span class="trade-tag pila">×${o.cantidadPila}</span>` : '';
      const badgesItem = [
        o.corrupto ? `<span class="trade-tag corrupto" title="${tx`Corrupto`}">C</span>` : '',
        o.sinIdentificar ? `<span class="trade-tag sin-id" title="${tx`Sin identificar`}">?</span>` : '',
      ]
        .filter(Boolean)
        .join('');
      const vendida = o.vendida
        ? `<span class="trade-tag vendida" title="${tx`Ya no está a la venta a ese precio: se han abierto las parecidas`}">${tx`vendida`}</span> `
        : '';
      const nombreItem = o.nombreItem || o.baseItem || '';
      const rarezaCss = claseDeRareza(o.rareza ?? '');
      const iconoItem = urlIconoSegura(o.icono);
      const estado = o.estado ?? 'online';
      const estadoTitulo = {
        online: tx('Conectado'),
        afk: 'AFK',
        dnd: tx('No molestar'),
        offline: tx('Desconectado'),
      }[estado];
      const whisper = o.whisper
        ? `<button type="button" class="trade-whisper-btn${whisperCopiado === i ? ' is-copied' : ''}" data-trade-whisper="${i}" title="${whisperCopiado === i ? tx('Whisper copiado') : tx('Copiar whisper')}" aria-label="${tx`Copiar whisper de ${esc(o.vendedor ?? tx('vendedor'))}`}">${whisperCopiado === i ? '✓' : '✉'}</button>`
        : '';
      const abrir = o.enlace
        ? `<button type="button" class="trade-whisper-btn btn-trade" data-trade-oferta="${i}" title="${tx`Abrir esta oferta en el trade`}" aria-label="${tx`Abrir esta oferta en el trade`}">${ICO_BALANZA}</button>`
        : '';
      const craftear = sePuedeCraftear(o)
        ? `<button type="button" class="trade-whisper-btn" data-trade-craftear="${i}" title="${tx`Craftear uno igual`}" aria-label="${tx`Craftear uno igual`}">⚒</button>`
        : '';
      const copiado = opts.itemCopiado === i;
      const ayudaCopiar = copiado ? tx('Item copiado') : tx('Copiar el item y compararlo arriba');
      const copiar = opts.itemCopiado !== undefined && o.textoJuego
        ? `<button type="button" class="trade-whisper-btn${copiado ? ' is-copied' : ''}" data-trade-copiar="${i}" title="${ayudaCopiar}" aria-label="${ayudaCopiar}">${copiado ? '✓' : ICO_COPIAR}</button>`
        : '';
      const enCarrito = opts.itemEnCarrito === i;
      const ayudaCarrito = enCarrito ? tx('Añadido al carrito') : tx('Añadir al carrito para probar en tu build');
      const carritoBtn = opts.itemEnCarrito !== undefined && (o.textoPob || o.textoJuego)
        ? `<button type="button" class="trade-whisper-btn${enCarrito ? ' is-copied' : ''}" data-trade-carrito="${i}" title="${ayudaCarrito}" aria-label="${ayudaCarrito}">${enCarrito ? '✓' : ICO_CARRITO}</button>`
        : '';
      const acciones = `${whisper}${abrir}${carritoBtn}${copiar}${craftear}` || '<span class="c-muted">—</span>';

      const metricas = columnas
        .map((c) => {
          const v = valores[i].get(c);
          const dps = c === 'DPS' ? o.dps : undefined;
          const partes = desgloseDps(dps).map((p) => `<span class="of-dps-${p.tipo}">${p.valor}</span>`);
          const vacios = c === 'Sockets' ? socketsHtml(o) : '';
          const desglose = partes.length || vacios ? `<span class="of-dps-desglose">${partes.join(' · ') || vacios}</span>` : '';
          const detalleVacios = c !== 'Sockets' ? '' : (o.engarzados ?? []).map((r) => `\n${esc(r.nombre)}`).join('')
            + (o.socketsVacios !== undefined ? `\n${tx`Vacíos: ${o.socketsVacios}`}` : '');
          const titulo = dps ? esc(detalleDps(dps)) : `${nombre(c)}: ${esc(v ?? '—')}${detalleVacios}`;
          return `<td class="of-col-metrica num${v === undefined ? ' c-muted' : ''}" title="${titulo}"><span class="of-etq">${rotulo(c)}</span>${esc(v ?? '—')}${desglose}</td>`;
        })
        .join('');

      return `<tbody class="of-bloque${o.vendida ? ' is-vendida' : ''}">
        <tr class="of-cabecera">
          <th scope="row" class="of-col-item">
            <div class="trade-item-cell">
              ${iconoItem ? `<img class="trade-item-ico" src="${esc(iconoItem)}" alt="" draggable="false">` : ''}
              <div class="trade-item-meta">
                <div class="of-titulo">
                  ${nombreItem || badgesItem ? `<div class="of-nombre-wrap">${nombreItem ? `<span class="trade-item-nombre${rarezaCss ? ` c-${rarezaCss}` : ''}" title="${esc(nombreItem)}">${esc(nombreItem)}</span>` : ''}${badgesItem}</div>` : ''}
                  <span class="of-precio num">${o.similitud === undefined ? '' : `<span class="c-muted" title="${tx`Cuánto se parece a tu item`}">${o.similitud}% · </span>`}${vendida}${precioOfertaHtml(o, divisas)}${pila}</span>
                </div>
              </div>
            </div>
          </th>
          ${metricas}
          ${mejoras ? `<td class="of-col-mejora">${celdaMejoraHtml(mejoras[i])}</td>` : ''}
          <td class="of-col-vendedor" title="${esc(o.vendedor ?? '')}">
            <div class="of-vendedor">
              <span class="punto ${estado}" title="${esc(estadoTitulo)}"></span>
              <span class="vendedor-txt">${esc(o.vendedor ?? '—')}</span>
            </div>
            <div class="of-hace num c-muted">${esc(haceCuanto(o.hace))}</div>
          </td>
          <td class="of-col-accion">${acciones}</td>
        </tr>
        <tr class="of-mods-fila">
          <td colspan="${nColumnas}">${modsOfertaHtml(o, reparto[i], opts)}</td>
        </tr>
      </tbody>`;
    })
    .join('');

  const cabeceras = columnas.map((c) => `<th scope="col" class="of-col-metrica" title="${nombre(c)}">${rotulo(c)}</th>`).join('');
  // Cada columna, lo justo para su valor más largo: con un ancho común se cortaba «5.00%».
  // La línea del reparto del DPS va en letra pequeña: unos 6 px por carácter.
  const reparteDps = Math.max(0, ...ofertas.map((o) => desgloseDps(o.dps).map((p) => p.valor).join(' · ').length));
  // Un icono de runa (20px con su margen) cuenta como tres caracteres y medio.
  const largoVacios = Math.max(0, ...ofertas.map((o) => Math.max(textoVacios(o.socketsVacios).length, o.engarzados ? 3.5 * (o.engarzados.length + (o.socketsVacios ?? 0)) : 0)));
  // El «%» ocupa como carácter y medio: sin contarlo se cortaba la calidad («+20%»).
  const largo = (v: string) => v.length + (v.includes('%') ? 0.5 : 0);
  const anchos = columnas.map((c) => {
    const ancho = 10 + 8 * Math.max(ICONO_METRICA[c] ? 2 : (c || tx('Otros')).length + 1, ...valores.map((f) => largo(f.get(c) ?? '—')));
    const debajo = c === 'DPS' ? reparteDps : c === 'Sockets' ? largoVacios : 0;
    return Math.max(ancho, 8 + 6 * debajo);
  });
  // Lo que pide la tabla en columnas: las de datos, las fijas en compacto (vendedor 88 + acciones 104, y 66 de «Build»)
  // y 150 para el nombre y el precio. Con menos sitio se apila. Va en el font-size del contenedor (20em) porque @container no lee variables.
  const minimo = anchos.reduce((a, b) => a + b, 0) + 88 + 104 + (opts.itemCopiado !== undefined ? 28 : 0) + (mejoras ? 66 : 0) + 150;
  return `
    <div class="table-wrap of-caja" style="font-size:${minimo / 20}px">
      <table class="poe-table trade-ofertas-tabla">
        <colgroup><col>${anchos.map((a) => `<col style="width:${a}px">`).join('')}${mejoras ? '<col class="of-ancho-mejora">' : ''}<col class="of-ancho-vendedor"><col class="of-ancho-accion"></colgroup>
        <thead>
          <tr>
            <th scope="col">${tx`Item y precio`}</th>
            ${cabeceras}
            ${mejoras ? `<th scope="col" title="${tx`Cuánto cambian el DPS y el EHP de tu build con cada oferta`}">Build</th>` : ''}
            <th scope="col" class="of-col-vendedor">${tx`Vendedor`}</th>
            <th scope="col" class="of-col-accion">${tx`Acciones`}</th>
          </tr>
        </thead>
        ${bloques}
      </table>
    </div>
  `;
}

function etiquetaConfianza(confianza: ResumenOfertas['confianza']): string {
  const [texto, clase] = {
    alta: [tx('Confianza: Alta'), 'tag-good'], media: [tx('Confianza: Media'), 'tag-warn'], baja: [tx('Confianza: Baja'), 'tag-bad'],
  }[confianza];
  return `<span class="tag ${clase}">${texto}</span>`;
}

/** Estimación del trade para un único, con su confianza y de qué ofertas sale. */
function precioUnicoHtml(r: ResumenOfertas, divisas: Divisas, conRolls: boolean): string {
  if (r.estimado === undefined) return '';
  const aviso = conRolls ? avisoPocosRolls(r) : '';
  return `<div class="trade-nota">${origenPrecioHtml(conRolls ? 'rolls' : 'todos')} ${precioResumenHtml(r, divisas, 'c-rare num')} ${etiquetaConfianza(r.confianza)}${aviso ? `<div>${esc(aviso)}</div>` : ''}</div>`;
}

/** Renderiza el panel de resultados y ofertas del trade oficial en la vista Precio. */
export function renderPanelResultadosTrade(opts: OpcionesRenderResultadosTrade): string {
  const { item, filtros, ajustes, busqueda, divisas, whisperCopiado, ofertasPob, comoBase } = opts;

  if (item && comoBase?.ver) {
    const b = comoBase.busqueda;
    const lista = b && typeof b === 'object' && 'ofertas' in b ? b : undefined;
    const cuantas = lista?.ofertas.length
      ? `<span class="c-muted num" style="font-size: var(--fs-sm);">${tx`Mostrando las ${lista.ofertas.length} más baratas de ${lista.total.toLocaleString(LOCAL)} ·`} <a class="ninja-link" data-trade-url="${esc(lista.enlace)}">${tx`abrir en el trade`}</a></span>`
      : '';
    const cuerpo = b === null
      ? `<div class="empty-item-box">${tx`Pulsa`} <strong>${tx`Buscar`}</strong> ${tx`para ver cuánto vale como base.`}</div>`
      : b === 'buscando'
      ? `<div class="empty-item-box"><span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Buscando la base…`}</span></span></div>`
      : !lista ? `<div class="trade-error-box">${esc((b as { error: string }).error)}</div>`
      : !lista.ofertas.length ? `<div class="empty-item-box">${tx`Nadie vende una base así`}</div>`
      : tablaOfertasHtml({ ofertas: lista.ofertas, orden: 'precio', divisas, whisperCopiado, buscados: [], misMods: [] });
    return `<div class="panel-title"><span>${tx`Ofertas de la base`}</span>${cuantas}</div>${cabeceraBaseHtml(comoBase, filtros)}${cuerpo}`;
  }

  if (!item) {
    return `
      <div class="panel-title"><span>${tx`Ofertas del trade oficial`}</span></div>
      <div class="empty-item-box">${tx`Aún no hay ningún item seleccionado.`}</div>
    `;
  }

  if (busqueda === null) {
    return `
      <div class="panel-title"><span>${tx`Ofertas del trade oficial`}</span></div>
      <div class="empty-item-box">${tx`Pulsa`} <strong>${tx`Buscar`}</strong> ${tx`para consultar ofertas comparables en el trade oficial (una petición por pulsación).`}</div>
    `;
  }

  if (busqueda === 'buscando') {
    return `
      <div class="panel-title"><span>${tx`Ofertas del trade oficial`}</span></div>
      <div class="empty-item-box">
        <span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Buscando en el trade…`}</span></span>
      </div>
    `;
  }

  if ('error' in busqueda) {
    return `
      <div class="panel-title">
        <span>${tx`Ofertas del trade oficial`}</span>
        <span class="tag tag-bad">Error</span>
      </div>
      <div class="trade-error-box">${esc(busqueda.error)}</div>
    `;
  }

  const r = divisas ? resumirOfertas(busqueda.ofertas, divisas) : undefined;

  // El precio y el rango ya están en «Estimación de mercado»: con ofertas, solo el enlace (en el título). En los únicos
  // allí está el precio medio de poe.ninja, así que el del trade va aquí.
  const conRolls = buscaRolls(item, filtros);
  let resumenHtml = r && divisas && item.rareza === 'Unique' ? precioUnicoHtml(r, divisas, conRolls) : '';
  if (!r || r.estimado === undefined) {
    const sinOfertasTexto = busqueda.total
      ? tx('Hay ofertas pero sin precio convertible.')
      : textoSinOfertas(conRolls, ajustes.modoPrecio);
    resumenHtml = `
      <div class="trade-resumen-vacio">
        <span>${esc(sinOfertasTexto)}</span>
        <a class="ninja-link" data-trade-url="${esc(busqueda.enlace)}">${tx`abrir en el trade`}</a>
      </div>
    `;
  }

  if (!busqueda.ofertas.length) {
    const btnParecidas = puedeBuscarParecidas(item, filtros, busqueda)
      ? `<div style="margin-top: 8px;"><button type="button" class="btn-primary" data-trade-parecidas>${tx('Buscar parecidas')}</button></div>`
      : '';
    return `
      <div class="panel-title">
        <span>${tx`Ofertas del trade oficial`}</span>
        <span class="c-muted num" style="font-size: var(--fs-sm);">${tx`${busqueda.total.toLocaleString(LOCAL)} resultados`}</span>
      </div>
      ${resumenHtml}
      ${btnParecidas}
    `;
  }

  const buscados = modsBuscados(filtros, item);
  const orden = leerOrdenOfertas();
  const mejoras = ofertasPob?.mejoras;

  const avisoAprox = busqueda.aproximada
    ? `<div class="trade-resumen-vacio"><span>${tx('Búsqueda aproximada. Los precios son orientativos.')}</span></div>`
    : '';

  return `
    <div class="panel-title">
      <span>${busqueda.aproximada ? tx('Ofertas parecidas') : tx`Ofertas del trade oficial`}</span>
      <span class="c-muted num" style="font-size: var(--fs-sm);">${busqueda.repartidas ? tx`Mostrando ${busqueda.ofertas.length} de ${busqueda.total.toLocaleString(LOCAL)}, de baratas a caras ·` : tx`Mostrando las ${busqueda.ofertas.length} más baratas de ${busqueda.total.toLocaleString(LOCAL)} ·`} <a class="ninja-link" data-trade-url="${esc(busqueda.enlace)}">${tx`abrir en el trade`}</a></span>
    </div>
    ${avisoAprox}
    ${resumenHtml}
    ${ofertasPob ? selectorOrdenHtml(orden, ofertasPob.estado, 'data-orden-ofertas') : ''}
    ${tablaOfertasHtml({ ofertas: busqueda.ofertas, orden, mejoras, divisas, whisperCopiado, buscados, misMods: item.mods.map((m) => m.texto), nMios: contarImplicitos(item.mods) })}
  `;
}
