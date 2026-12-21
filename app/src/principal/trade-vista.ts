// Vista y lógica compartida de búsqueda en el trade oficial para la ventana principal.
// Reutiliza los mismos módulos puros y convenciones del overlay (main.ts) sin modificar main.ts.
import { teclaAnalizar } from '../atajos';
import { aplicarModo, type ModoPrecio } from '../amplio';
import { faltanEnOfertaHtml, marcaPropiedad, marcasContraItem, marcasEquipado, perdidosHtml, type ReferenciaEquipado } from '../mejora';
import { modsCoincidentes } from '../comparar';
import { tituloTierEstimado, type EstadoCrafteo } from '../crafteo';
import { filtroDeLinea, filtrosPropiedades } from '../filtros-propiedades';
import { iconosCargados, urlIconoSegura } from '../iconos';
import { contarImplicitos, type Item, type Mod, valorMod } from '../item';
import { limitesHtml } from '../limites';
import { abreviar, type Divisas, precioEn, redondear } from '../ninja';
import { resumirOfertas } from '../precio';
import { formatearPropiedades, leerPropiedades } from '../propiedades';
import { ayudaFiltro } from '../pesos';
import { etiquetaAfijoTier } from '../overlay-ui';
import { filtrosDerivados } from '../pseudo';
import { resumirSeleccion } from '../seleccion';
import {
  type Filtro,
  haceCuanto,
  type Oferta,
  puedeElegirBase,
  type ResultadoTrade,
  type Trade,
} from '../trade';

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
}

/** Claves editables desde los controles del trade de la ventana principal. */
export type AjustesTradeEditable = Pick<AjustesTrade, 'divisa' | 'estado' | 'tiempo' | 'modoPrecio' | 'tolerancia' | 'mismaBase'>;

export type EstadoBusquedaTrade = ResultadoTrade | 'buscando' | { error: string } | null;

export const ESTADOS_TRADE: Array<[EstadoTrade, string]> = [
  ['available', 'Compra inmediata y en persona'],
  ['securable', 'Compra inmediata'],
  ['onlineleague', 'En persona (conectado en la liga)'],
  ['online', 'En persona (conectado)'],
  ['any', 'Cualquiera'],
];

export const ESTADOS_CORTOS: Record<EstadoTrade, string> = {
  available: 'Inmediata y en persona',
  securable: 'Compra inmediata',
  onlineleague: 'En persona (liga)',
  online: 'En persona',
  any: 'Cualquiera',
};

// Ids de /api/trade2/data/filters (trade_filters.price e indexed), iguales a los del overlay.
export const DIVISAS_TRADE: Array<[string, string, string]> = [
  ['', 'Exalted equiv.', 'Exalted Orb Equivalent'],
  ['exalted_divine', 'Exalted o Divine', 'Exalted or Divine Orbs'],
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
  ['', 'Cualquiera', 'Cualquiera'],
  ['1hour', '1 hora', '1 hora'],
  ['3hours', '3 horas', '3 horas'],
  ['12hours', '12 horas', '12 horas'],
  ['1day', '1 día', '1 día'],
  ['3days', '3 días', '3 días'],
  ['1week', '1 semana', '1 semana'],
  ['2weeks', '2 semanas', '2 semanas'],
  ['1month', '1 mes', '1 mes'],
  ['2months', '2 meses', '2 meses'],
];

export const MODOS_PRECIO: Array<[ModoPrecio, string, string]> = [
  ['rapido', 'Rápido', 'Mínimos sugeridos: ofertas más parecidas a tu item'],
  ['amplio', 'Amplio (−10 %)', 'Baja un 10 % cada mínimo sugerido: más ofertas. No cambia los que escribiste a mano'],
];

export const AJUSTES_TRADE_DEFECTO: AjustesTrade = {
  ligaTrade: '',
  estado: 'securable',
  divisa: '',
  tiempo: '',
  modoPrecio: 'rapido',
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
  return v === 'rapido' || v === 'amplio';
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
      modoPrecio: esModoPrecio(rec.modoPrecio) ? rec.modoPrecio : AJUSTES_TRADE_DEFECTO.modoPrecio,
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

/**
 * Crea los filtros del item igual que el overlay:
 * mods emparejados + mods derivados (desmarcados) + propiedades (desmarcadas), con el modo elegido.
 */
export function crearFiltrosItem(
  trade: Pick<Trade, 'filtros'>,
  item: Item,
  ajustes: Pick<AjustesTrade, 'tolerancia' | 'modoPrecio'>,
): Filtro[] {
  const lista = [
    ...trade.filtros(item, ajustes.tolerancia),
    ...filtrosDerivados(item, ajustes.tolerancia),
    ...filtrosPropiedades(leerPropiedades(item.texto)),
  ];
  return aplicarModo(lista, ajustes.modoPrecio);
}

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
  const cuerpo = url
    ? `${esc(redondear(o.cantidad))}<img class="moneda" src="${esc(url)}" alt="${esc(abreviar(o.divisa))}" draggable="false">`
    : `${esc(redondear(o.cantidad))} ${esc(abreviar(o.divisa))}`;
  return `<span class="oferta-precio ${claseDivisa(o.divisa)}" title="${esc(`${redondear(o.cantidad)} × ${nombre}`)}">${cuerpo}</span>`;
}

function filaFiltroHtml(f: Filtro, i: number, crafteo?: EstadoCrafteo, equipado?: ReferenciaEquipado, modsItem: Mod[] = [], contenido?: string): string {
  const emp =
    !f.derivado && !f.propiedad && crafteo
      ? crafteo.emparejados.find((e) => e.mod === f.mod || e.mod.texto === f.mod.texto)
      : undefined;
  const afijoTipo = f.mod.afijo ?? emp?.afijo;
  const afijoTitulo = afijoTipo
    ? `${afijoTipo === 'prefix' ? 'Prefijo' : 'Sufijo'}${f.mod.afijo ? '' : ' estimado'}`
    : '';
  const tierVal = f.mod.tier ?? emp?.tier;
  const tierTitulo = emp && tierVal !== undefined ? tituloTierEstimado(emp) : '';
  // Un solo código «P6» / «S1» / «T3», como en el overlay.
  const codigo = etiquetaAfijoTier(afijoTipo, tierVal);
  const titulos = [afijoTitulo, tierTitulo].filter(Boolean).join(' · ');
  const afijo = codigo
    ? `<span class="trade-tier${afijoTipo ? ` ${afijoTipo}` : ''}${tierVal === 1 ? ' t1' : ''}"${titulos ? ` title="${esc(titulos)}"` : ''}>${esc(codigo)}</span>`
    : '';
  const sigma = f.derivado
    ? `<span class="sigma" title="${f.derivado === 'info' ? 'Calculado (solo información)' : 'Mod derivado: total calculado'}">${f.derivado === 'contador' ? '#' : 'Σ'}</span>`
    : '';
  const filtrable = Boolean(f.statId || f.propiedad);
  const clase = `trade-mod-txt ${f.mod.tipo} ${f.propiedad ? 'propiedad' : f.derivado ? `derivado ${f.derivado}` : f.statId ? '' : 'sin-stat'}`;
  const limites =
    filtrable && (f.min !== undefined || f.max !== undefined || valorMod(f.mod) !== undefined)
      ? limitesHtml(f, i, 'data-trade-')
      : '';
  const cmp = f.propiedad || f.derivado ? { antes: '', despues: '' } : marcasEquipado(f.mod.texto, equipado, modsItem.map((m) => m.texto), modsItem.indexOf(f.mod), contarImplicitos(modsItem));
  return `<tr>
    <td>
      <label class="trade-fila">
        <input type="checkbox" data-trade-filtro="${i}" ${f.activo ? 'checked' : ''} ${filtrable ? '' : 'disabled'}>
        <span class="trade-fila-texto">${cmp.antes}${afijo}${sigma}${contenido ?? `<span class="${clase}" title="${esc(ayudaFiltro(f))}">${esc(f.mod.texto)}</span>`}${cmp.despues}</span>
      </label>
    </td>
    <td class="ta-r trade-col-lim">${limites}</td>
  </tr>`;
}

function desplegableHtml(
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
    ${abierto ? `<div class="desp-menu menu-${id}" role="listbox" aria-label="${esc(etiqueta)}">${ops}</div>` : ''}
  </div>`;
}

export interface OpcionesRenderFiltrosTrade {
  item: Item | null;
  filtros: Filtro[];
  ajustes: AjustesTrade;
  cargandoStats: boolean;
  busqueda: EstadoBusquedaTrade;
  menuAbierto: MenuTrade | null;
  verDerivados: boolean;
  verPropiedades: boolean;
  enlaceWeb?: string;
  crafteo?: EstadoCrafteo;
  /** Mods del item equipado (PoB2) para las flechas ▲/▼. */
  equipado?: ReferenciaEquipado;
  /** Los mods filtrables se pintan dentro de la tarjeta del item (renderFiltrosItemTrade), como en el overlay. */
  filtrosEnItem?: boolean;
}

/** Base del item como un filtro más: marcada, solo ofertas de esa base; sin marcar, cualquiera de su clase. */
function filaBaseHtml(item: Item, mismaBase: boolean): string {
  if (!puedeElegirBase(item)) return '';
  const ayuda = `Marcada: solo ofertas de ${item.base}. Sin marcar: cualquier base de ${item.clase}`;
  return `<table class="trade-filtros-tabla propiedades"><tr><td><label class="trade-fila" title="${esc(ayuda)}"><input type="checkbox" data-trade-misma-base ${mismaBase ? 'checked' : ''}><span class="trade-fila-texto"><span class="item-prop-line"><span class="prop-label">Base: </span><span class="prop-val">${esc(item.base)}</span></span></span></label></td><td class="trade-col-lim"></td></tr></table>`;
}

/** Propiedades del item (sockets, DPS, defensas, niveles…) como filtros: cada línea con su casilla y su mín/máx. */
function propiedadesFiltrablesHtml(item: Item, filtros: Filtro[], equipado?: ReferenciaEquipado): string {
  const filas = formatearPropiedades(leerPropiedades(item.texto), item.texto, { incluirRareza: false })
    .filter((l) => l.tipo !== 'separador')
    .map((l) => {
      const extra = l.extra ? ` <span class="prop-extra">(${esc(l.extra)})</span>` : '';
      const texto = `<span class="item-prop-line"><span class="prop-label">${esc(l.etiqueta)}: </span><span class="prop-val num${l.tipo === 'mod' ? ' is-mod' : ''}">${esc(l.valor)}</span>${extra}${marcaPropiedad(l, equipado)}</span>`;
      const i = filtroDeLinea(l.etiqueta, filtros);
      return i >= 0
        ? filaFiltroHtml(filtros[i], i, undefined, undefined, undefined, texto)
        : `<tr><td><label class="trade-fila"><input type="checkbox" disabled title="El trade no permite filtrar por esto"><span class="trade-fila-texto">${texto}</span></label></td><td class="trade-col-lim"></td></tr>`;
    })
    .join('');
  return filas ? `<table class="trade-filtros-tabla propiedades">${filas}</table>` : '';
}

/** Mods del item como filtros (casilla + mín/máx), propiedades, derivados y lo que se pierde frente a lo equipado. */
export function renderFiltrosItemTrade(opts: OpcionesRenderFiltrosTrade): string {
  const { item, filtros, cargandoStats, verDerivados, crafteo, equipado } = opts;
  if (!item) return '';
  const base = filaBaseHtml(item, Boolean(opts.ajustes?.mismaBase));
  if (cargandoStats) {
    return base + propiedadesFiltrablesHtml(item, [], equipado) + '<div class="empty-item-box"><span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>Cargando estadísticas del trade…</span></span></div>';
  }
  const propias = filtros.map((f, i) => (f.derivado || f.propiedad ? '' : filaFiltroHtml(f, i, crafteo, equipado, item.mods))).join('');
  const derivados = filtros.map((f, i) => (f.derivado ? filaFiltroHtml(f, i) : '')).join('');
  const nDerivados = filtros.filter((f) => f.derivado).length;
  const nDerivActivos = filtros.filter((f) => f.derivado && f.activo).length;
  const plegableDeriv = nDerivados
    ? `<button type="button" class="trade-plegar" data-trade-accion="derivados" aria-expanded="${verDerivados}">${verDerivados ? '▾ Ocultar mods derivados' : `▸ Mostrar ${nDerivados} ${nDerivados === 1 ? 'mod derivado' : 'mods derivados'}`}${nDerivActivos ? ` · ${nDerivActivos} activo${nDerivActivos > 1 ? 's' : ''}` : ''}</button>
       ${verDerivados ? `<table class="trade-filtros-tabla derivados">${derivados}</table>` : ''}`
    : '';
  return `${base}${propiedadesFiltrablesHtml(item, filtros, equipado)}
       ${propias ? `<table class="trade-filtros-tabla">${propias}</table>` : '<div class="trade-nota">Sin mods para filtrar: se buscará por tipo de objeto.</div>'}
       ${perdidosHtml(item.mods.map((m) => m.texto), equipado, contarImplicitos(item.mods))}
       ${item.fracturado ? '<div class="marca-fracturado">Fractured Item</div>' : ''}
       ${plegableDeriv}`;
}

/** Renderiza el panel de filtros y controles de búsqueda del trade oficial en la vista Precio. */
export function renderPanelFiltrosTrade(opts: OpcionesRenderFiltrosTrade): string {
  const { item, filtros, ajustes, cargandoStats, busqueda, menuAbierto, verDerivados, verPropiedades, enlaceWeb, crafteo, equipado, filtrosEnItem } = opts;

  if (!item) {
    return `
      <div class="panel-title">
        <span>Búsqueda en el trade oficial</span>
        <span class="c-muted" style="font-size: var(--fs-sm);">Una búsqueda por pulsación</span>
      </div>
      <div class="empty-item-box">
        Copia un item con <span class="kbd">${esc(teclaAnalizar())}</span> o elige uno del Historial para ajustar filtros y buscar en el trade.
      </div>
    `;
  }

  const buscando = busqueda === 'buscando';
  const propias = filtros.map((f, i) => (f.derivado || f.propiedad ? '' : filaFiltroHtml(f, i, crafteo, equipado, item.mods))).join('');
  const derivados = filtros.map((f, i) => (f.derivado ? filaFiltroHtml(f, i) : '')).join('');
  const filasProp = filtros.map((f, i) => (f.propiedad ? filaFiltroHtml(f, i) : '')).join('');

  const nProp = filtros.filter((f) => f.propiedad).length;
  const nPropActivas = filtros.filter((f) => f.propiedad && f.activo).length;
  const plegableProp = nProp
    ? `<button type="button" class="trade-plegar" data-trade-accion="propiedades" aria-expanded="${verPropiedades}">${verPropiedades ? '▾ Ocultar propiedades' : `▸ Filtrar por ${nProp} propiedades`}${nPropActivas ? ` · ${nPropActivas} activa${nPropActivas > 1 ? 's' : ''}` : ''}</button>
       ${verPropiedades ? `<table class="trade-filtros-tabla propiedades">${filasProp}</table>` : ''}`
    : '';

  const nDerivados = filtros.filter((f) => f.derivado).length;
  const nDerivActivos = filtros.filter((f) => f.derivado && f.activo).length;
  const plegableDeriv = nDerivados
    ? `<button type="button" class="trade-plegar" data-trade-accion="derivados" aria-expanded="${verDerivados}">${verDerivados ? '▾ Ocultar mods derivados' : `▸ Mostrar ${nDerivados} ${nDerivados === 1 ? 'mod derivado' : 'mods derivados'}`}${nDerivActivos ? ` · ${nDerivActivos} activo${nDerivActivos > 1 ? 's' : ''}` : ''}</button>
       ${verDerivados ? `<table class="trade-filtros-tabla derivados">${derivados}</table>` : ''}`
    : '';

  const estados = ESTADOS_TRADE.map(([v, t]): [string, string, string] => [v, ESTADOS_CORTOS[v], t]);
  const desplegables = [
    desplegableHtml('divisa', 'Divisa', DIVISAS_TRADE, ajustes.divisa, menuAbierto, iconosDivisaHtml),
    desplegableHtml('estado', 'Ofertas', estados, ajustes.estado, menuAbierto),
    desplegableHtml('tiempo', 'Listado', TIEMPOS_TRADE, ajustes.tiempo, menuAbierto),
  ];
  const barraHtml = `<div class="barra-trade">
    <div class="barra-desplegables">${desplegables.join('')}</div>
  </div>`;

  const modoHtml = filtros.some((f) => f.minBase !== undefined)
    ? `<div class="modo-precio" role="radiogroup" aria-label="Mínimos de la búsqueda">${MODOS_PRECIO.map(([m, t, ayuda]) =>
        `<label title="${esc(ayuda)}"><input type="radio" name="principal-modo-precio" data-trade-modo="${m}" ${ajustes.modoPrecio === m ? 'checked' : ''}>${esc(t)}</label>`,
      ).join('')}</div>`
    : '';

  const enlaceActual =
    busqueda && typeof busqueda === 'object' && 'enlace' in busqueda
      ? busqueda.enlace
      : enlaceWeb;
  const enlaceHtml = enlaceActual
    ? `<button type="button" class="btn-link" data-trade-url="${esc(enlaceActual)}" title="Abrir esta búsqueda en pathofexile.com/trade2">Abrir en el trade</button>`
    : '';

  const cuerpoFiltros = filtrosEnItem
    ? ''
    : cargandoStats
    ? '<div class="empty-item-box"><span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>Cargando estadísticas del trade…</span></span></div>'
    : `${filaBaseHtml(item, ajustes.mismaBase)}${plegableProp}
       ${propias ? `<table class="trade-filtros-tabla">${propias}</table>` : '<div class="trade-nota">Sin mods para filtrar: se buscará por tipo de objeto.</div>'}
       ${perdidosHtml(item.mods.map((m) => m.texto), equipado, contarImplicitos(item.mods))}
       ${item.fracturado ? '<div class="marca-fracturado">Fractured Item</div>' : ''}
       ${plegableDeriv}`;

  const subLiga = ajustes.ligaTrade ? `Liga ${ajustes.ligaTrade}` : 'Trade oficial';

  return `
    <div class="panel-title" style="margin-bottom: 6px;">
      <span>${filtrosEnItem ? 'Búsqueda en el trade' : 'Filtros de la búsqueda'}</span>
      <span class="panel-title-right">
        <span class="c-muted" style="font-size: var(--fs-sm);">${filtrosEnItem ? 'Marca los mods en el item · ' : ''}${esc(subLiga)}${ajustes.mismaBase ? ' · misma base' : ''}</span>
      </span>
    </div>
    ${cuerpoFiltros}
    ${barraHtml}
    ${modoHtml}
    <div class="trade-acciones-bar">
      <button type="button" class="btn-primary" data-trade-accion="buscar" ${buscando ? 'disabled' : ''}>
        ${buscando ? '<span class="trade-spinner" aria-hidden="true"></span><span>Buscando…</span>' : 'Buscar'}
      </button>
      ${enlaceHtml}
    </div>
  `;
}

export interface OpcionesRenderResultadosTrade {
  item: Item | null;
  filtros: Filtro[];
  ajustes: AjustesTrade;
  busqueda: EstadoBusquedaTrade;
  divisas?: Divisas;
  seleccion: Set<number>;
  seleccionCopiada: boolean;
  whisperCopiado: number | null;
}

function barraSeleccionHtml(
  ofertas: Oferta[],
  seleccion: Set<number>,
  seleccionCopiada: boolean,
  divisas?: Divisas,
): string {
  if (!seleccion.size || !divisas) return '';
  const r = resumirSeleccion(ofertas, seleccion, divisas);
  const fmt = (v: number) => precioEn(divisas, v, r.moneda).texto;
  const equivale = r.mediana !== undefined ? precioEn(divisas, r.mediana, r.moneda).equivale : undefined;
  const precios =
    r.mediana !== undefined
      ? `<span>mediana <strong>${esc(fmt(r.mediana))}</strong>${equivale ? ` ≈ ${esc(equivale)}` : ''}</span><span class="c-muted num">${esc(fmt(r.minimo!))}${r.maximo !== r.minimo ? ` – ${esc(fmt(r.maximo!))}` : ''}</span>`
      : '<span class="c-muted">sin precio convertible</span>';
  return `<div class="trade-barra-seleccion">
    <span><strong>${r.cantidad}</strong> ${r.cantidad === 1 ? 'seleccionada' : 'seleccionadas'}</span>
    ${precios}
    <span class="trade-sel-acc">
      <button type="button" class="btn-link" data-trade-accion="copiar-seleccion">${seleccionCopiada ? '✓ Copiado' : 'Copiar'}</button>
      <button type="button" class="btn-link" data-trade-accion="limpiar-seleccion">Limpiar</button>
    </span>
  </div>`;
}

function modsOfertaHtml(o: Oferta, buscados: string[], misMods: string[], nMios: number): string {
  const mods = o.mods ?? [];
  if (!mods.length) return '<span class="c-muted">—</span>';
  const n = o.nImplicitos ?? 0;
  const coinc = modsCoincidentes(mods, buscados);
  const aciertos = coinc.filter(Boolean).length;
  // Diferencias con el item del price check, como en la ficha del ojo del overlay.
  const marcas = marcasContraItem(mods, misMods, n, nMios);
  const linea = (m: string, idx: number) =>
    `<div class="trade-oferta-mod${idx < n ? ' is-implicit' : ''}${coinc[idx] ? ' is-match' : ''}">${esc(m)}${marcas[idx]}</div>`;
  const implicitos = mods.slice(0, n).map((m, idx) => linea(m, idx)).join('');
  const explicitos = mods.slice(n).map((m, idx) => linea(m, idx + n)).join('');
  const titulo = buscados.length ? ` title="${esc(`${aciertos} de ${buscados.length} mods buscados`)}"` : '';
  return `<div class="trade-oferta-mods"${titulo}>${implicitos}${implicitos && explicitos ? '<div class="trade-oferta-mods-sep"></div>' : ''}${explicitos}${faltanEnOfertaHtml(mods, misMods, undefined, n, nMios)}</div>`;
}

/** Renderiza el panel de resultados y ofertas del trade oficial en la vista Precio. */
export function renderPanelResultadosTrade(opts: OpcionesRenderResultadosTrade): string {
  const { item, filtros, ajustes, busqueda, divisas, seleccion, seleccionCopiada, whisperCopiado } = opts;

  if (!item) {
    return `
      <div class="panel-title"><span>Ofertas del trade oficial</span></div>
      <div class="empty-item-box">Aún no hay ningún item seleccionado.</div>
    `;
  }

  if (busqueda === null) {
    return `
      <div class="panel-title"><span>Ofertas del trade oficial</span></div>
      <div class="empty-item-box">Pulsa <strong>Buscar</strong> para consultar ofertas comparables en el trade oficial (una petición por pulsación).</div>
    `;
  }

  if (busqueda === 'buscando') {
    return `
      <div class="panel-title"><span>Ofertas del trade oficial</span></div>
      <div class="empty-item-box">
        <span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>Buscando en el trade…</span></span>
      </div>
    `;
  }

  if ('error' in busqueda) {
    return `
      <div class="panel-title">
        <span>Ofertas del trade oficial</span>
        <span class="tag tag-bad">Error</span>
      </div>
      <div class="trade-error-box">${esc(busqueda.error)}</div>
    `;
  }

  const r = divisas ? resumirOfertas(busqueda.ofertas, divisas) : undefined;

  // El precio y el rango ya están en «Estimación de mercado»: con ofertas, solo el enlace (en el título).
  let resumenHtml = '';
  if (!r || r.estimado === undefined) {
    const sinOfertasTexto = busqueda.total
      ? 'Hay ofertas pero sin precio convertible.'
      : ajustes.modoPrecio === 'amplio'
        ? 'No hay ofertas parecidas: prueba con menos mods o mínimos más bajos.'
        : 'No hay ofertas parecidas: prueba el modo Amplio o con menos mods.';
    resumenHtml = `
      <div class="trade-resumen-vacio">
        <span>${esc(sinOfertasTexto)}</span>
        <a class="ninja-link" data-trade-url="${esc(busqueda.enlace)}">abrir en el trade</a>
      </div>
    `;
  }

  if (!busqueda.ofertas.length) {
    return `
      <div class="panel-title">
        <span>Ofertas del trade oficial</span>
        <span class="c-muted num" style="font-size: var(--fs-sm);">${busqueda.total.toLocaleString('es-ES')} resultados</span>
      </div>
      ${resumenHtml}
    `;
  }

  const buscados = filtros.filter((f) => f.activo && !f.derivado && !f.propiedad).map((f) => f.mod.texto);
  const misMods = item.mods.map((m) => m.texto);
  const filas = busqueda.ofertas
    .map((o, i) => {
      const sel = seleccion.has(i);
      const pila = o.cantidadPila ? `<span class="trade-tag pila">×${o.cantidadPila}</span>` : '';
      const badges = [
        o.ilvl ? `<span class="trade-ilvl">i${o.ilvl}</span>` : '',
        o.corrupto ? '<span class="trade-tag corrupto" title="Corrupto">C</span>' : '',
        o.sinIdentificar ? '<span class="trade-tag sin-id" title="Sin identificar">?</span>' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const nombreItem = o.nombreItem || o.baseItem || '';
      const iconoItem = urlIconoSegura(o.icono);
      const estado = o.estado ?? 'online';
      const estadoTitulo = {
        online: 'Conectado',
        afk: 'AFK',
        dnd: 'No molestar',
        offline: 'Desconectado',
      }[estado];
      const whisper = o.whisper
        ? `<button type="button" class="trade-whisper-btn${whisperCopiado === i ? ' is-copied' : ''}" data-trade-whisper="${i}" title="${whisperCopiado === i ? 'Whisper copiado' : 'Copiar whisper'}" aria-label="Copiar whisper de ${esc(o.vendedor ?? 'vendedor')}">${whisperCopiado === i ? '✓' : '✉'}</button>`
        : '<span class="c-muted">—</span>';

      return `<tr class="trade-oferta-fila${sel ? ' is-selected' : ''}" data-trade-oferta="${i}" aria-selected="${sel}">
        <td class="trade-col-precio num">${precioOfertaHtml(o, divisas)}${pila}</td>
        <td class="trade-col-item">
          <div class="trade-item-cell">
            ${iconoItem ? `<img class="trade-item-ico" src="${esc(iconoItem)}" alt="" draggable="false">` : ''}
            <div class="trade-item-meta">
              ${nombreItem ? `<div class="trade-item-nombre" title="${esc(nombreItem)}">${esc(nombreItem)}</div>` : ''}
              <div class="trade-item-badges">${badges || '<span class="c-muted">—</span>'}</div>
            </div>
          </div>
        </td>
        <td class="trade-col-mods">${modsOfertaHtml(o, buscados, misMods, contarImplicitos(item.mods))}</td>
        <td class="ta-r num c-muted trade-col-hace">${esc(haceCuanto(o.hace))}</td>
        <td class="trade-col-vendedor" title="${esc(o.vendedor ?? '')}">
          <span class="punto ${estado}" title="${esc(estadoTitulo)}"></span>
          <span class="vendedor-txt">${esc(o.vendedor ?? '—')}</span>
        </td>
        <td class="ta-c trade-col-accion">${whisper}</td>
      </tr>`;
    })
    .join('');

  return `
    <div class="panel-title">
      <span>Ofertas del trade oficial</span>
      <span class="c-muted num" style="font-size: var(--fs-sm);">Mostrando ${busqueda.ofertas.length} de ${busqueda.total.toLocaleString('es-ES')}, de más barata a más cara · <a class="ninja-link" data-trade-url="${esc(busqueda.enlace)}">abrir en el trade</a></span>
    </div>
    ${resumenHtml}
    ${barraSeleccionHtml(busqueda.ofertas, seleccion, seleccionCopiada, divisas)}
    <div class="table-wrap">
      <table class="poe-table trade-ofertas-tabla">
        <thead>
          <tr>
            <th>Precio</th>
            <th>Item</th>
            <th>Mods</th>
            <th class="ta-r">Hace</th>
            <th>Vendedor</th>
            <th class="ta-c">Whisper</th>
          </tr>
        </thead>
        <tbody>${filas}</tbody>
      </table>
    </div>
  `;
}
