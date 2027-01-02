// «Buscar mejora» en Upgrade: eliges un hueco de la build y sale lo del trade que más la sube, calculado con PoB2.
import { medidaHtml } from '../desplegables';
import './buscar-mejora-vista.css';
import { type HuecoMejora, maximoEnExalted, type ModPedido, type OpcionesMejora, type PiezaPuesta } from '../buscar-mejora';
import { claseDeBase } from '../bases';
import { opcionesDeCatalogoTrade, parsearConsultaMod, type OpcionBuscadorMod } from '../buscador-mods';
import { crearBuscadorMods } from '../buscador-mods-ui';
import { cargarContextoCompatibilidad, filtrarCatalogoCompatible } from '../compatibilidad-mods';
import { iconoBase } from '../iconos-bases';
import { adornosDeArte, aplicarAdornosArte, rarezaDeArte } from '../arte';
import { claseDeRareza } from '../cabecera-item';
import { claseTipo } from '../mods-tipo';
import { LOCAL, tx } from '../i18n';
import { plantillaMod } from '../item';
import { traducirHueco } from '../mejora';
import type { Divisas } from '../ninja';
import {
  esOrdenOfertas, type MejoraOferta, type OrdenOfertas, type Prioridad, puntosMejora, selectorOrdenHtml,
} from '../ofertas-mejora';
import type { EntradaCatalogoStat, Oferta, ResultadoTrade, TipoStatTrade } from '../trade';
import { desplegableHtml, DIVISAS_TRADE, esDivisaTrade, iconosDivisaHtml, tablaOfertasHtml } from './trade-vista';

export type FaseMejora = 'pesos' | 'trade' | 'ofertas';

export interface ResultadoMejora {
  busqueda: ResultadoTrade;
  mejoras: MejoraOferta[];
  /** Los mods que más suben la build en ese hueco, de más a menos. */
  principales: string[];
  /** True si se buscó sin pesos porque no había POESESSID válido. */
  sinPonderar?: boolean;
  /** True si el POESESSID guardado ya no vale. */
  sesionCaducada?: boolean;
  /** True si se buscó con un precio máximo. */
  conPrecio?: boolean;
  /** True si se pidieron o se evitaron mods. */
  conMods?: boolean;
  /** Búsqueda de parecidas a una pieza de la guía, no de mejoras. */
  parecidas?: boolean;
}

export interface OpcionesBuscarMejora {
  /** Tarjeta de arriba: la pieza con la que se compara el item copiado. */
  ficha: HTMLElement;
  /** Huecos de la build elegida; null si no hay PoB2 o build. */
  huecos: () => Promise<HuecoMejora[] | null>;
  /** Textos de los mods del trade. */
  mods: (todas?: boolean) => Promise<string[]>;
  /** Textos de los pseudos del trade: totales y recuentos. */
  pseudos: () => Promise<string[]>;
  /** Catálogo tipado del trade (pseudo, explicit, implicit, fractured, crafted, enchant, augment, desecrated). */
  catalogo?: () => Promise<EntradaCatalogoStat[]>;
  /** Líneas de los mods que pueden salir en una base, con sus rangos. */
  modsBase: (base: string) => Promise<string[]>;
  buscar: (o: OpcionesMejora, alAvanzar: (fase: FaseMejora) => void) => Promise<ResultadoMejora>;
  divisas: () => Divisas | undefined;
  /** Icono de un único (poe.ninja), si está cargado; para raros/mágicos se usa la base. */
  icono?: (nombre: string, base: string) => string | undefined;
  abrirEnlace: (url: string) => void;
  /** Abre una oferta, o las parecidas si ya se ha vendido (devuelve true). */
  abrirOferta: (oferta: Oferta, similares: string) => Promise<boolean>;
  /** Lleva la oferta al planificador de Craft. */
  craftear: (o: Oferta) => void;
  /** Copia la oferta y la carga arriba como item copiado, frente a la pieza de ese hueco. Devuelve false si no se puede. */
  copiar?: (o: Oferta, hueco: string, similares: string) => Promise<boolean>;
  /** Añade la oferta al carrito de Personaje para probarla combinada en la build. */
  alCarrito?: (o: Oferta, hueco: string) => Promise<boolean> | boolean;
  /** Oculta el desplegable «Pieza» cuando el hueco se elige desde el inventario visual de Personaje. */
  selectorExterno?: boolean;
  /** Avisa del hueco activo (al elegirlo o al recargar la build) para sincronizarlo con el inventario. */
  alElegirHueco?: (hueco: string) => void;
  /** Con false, los mods elegidos no se guardan ni se recuperan (los pone quien la abre). */
  recordarMods?: boolean;
  /** Título del panel y aviso bajo los mods, si no son los de «Buscar mejora». */
  titulo?: string;
  nota?: string;
  /** id del buscador de mods; distinto en cada panel. */
  idBuscador?: string;
  /** Avisa de los mods elegidos cada vez que cambian. */
  alCambiarMods?: (hueco: string, mods: ModsHueco) => void;
}

/** URL de imagen de la pieza equipada en un hueco: arte de único si coincide, si no el de su base. */
export function iconoPieza(
  actual: string | undefined,
  iconoUnico?: (nombre: string, base: string) => string | undefined,
): string | undefined {
  if (!actual) return undefined;
  const coma = actual.indexOf(', ');
  const nombre = coma >= 0 ? actual.slice(0, coma).trim() : actual.trim();
  const base = coma >= 0 ? actual.slice(coma + 2).trim() : actual.trim();
  return iconoUnico?.(nombre, base) ?? iconoBase(base, nombre);
}

const FASES: Record<FaseMejora, string> = {
  pesos: tx('PoB2 está mirando qué mods suben tu build…'),
  trade: tx('Buscando en el trade…'),
  ofertas: tx('PoB2 está calculando las ofertas…'),
};

const PRIORIDADES: Array<[Prioridad, string]> = [
  ['equilibrado', tx('Daño y defensa')],
  ['danio', tx('Daño')],
  ['defensa', tx('Defensa')],
];

const CLAVE = 'onmypath.buscarMejora';
interface Preferencias { prioridad: Prioridad; maximo: string; divisa: string; mods: Record<string, ModsHueco> }

/** Mods pedidos y evitados en un hueco: cada pieza lleva los suyos. */
export interface ModsHueco { con: ModPedido[]; sin: ModPedido[] }
type ListaMods = keyof ModsHueco;

const esModPedido = (m: unknown): m is ModPedido => {
  const { texto, min, max } = (m ?? {}) as Partial<ModPedido>;
  return typeof texto === 'string' && [min, max].every((n) => n === undefined || Number.isFinite(n));
};

/** Mods que contienen todas las palabras escritas (soporta prefijo `~` de PoE2 Trade): primero los más cortos. Sin texto, orden alfabético. */
export function sugerirMods(textos: readonly string[], escrito: string): string[] {
  const palabras = parsearConsultaMod(escrito);
  if (!palabras.length) return [...textos].sort((a, b) => sinCifras(a).localeCompare(sinCifras(b)));
  return textos.filter((t) => palabras.every((p) => t.toLowerCase().includes(p))).sort((a, b) => a.length - b.length);
}
const sinCifras = (t: string): string => t.replace(/^[+#%\s-]+/, '');

/** Los mods del trade que pueden salir en la pieza, por las líneas de su base. Sin líneas (base desconocida), todos. */
export function modsCompatibles(textos: readonly string[], lineas: readonly string[]): string[] {
  if (!lineas.length) return [...textos];
  const claves = new Set(lineas.flatMap((l) => l.split('\n')).map(claveMod));
  return textos.filter((t) => claves.has(claveMod(t)) || claves.has(claveMod(t).replace(' increased ', ' reduced ')));
}

/** Añade un mod a una lista y lo quita de la otra. */
export function anadirMod(m: ModsHueco, lista: ListaMods, texto: string, tipo?: TipoStatTrade): ModsHueco {
  const otra: ListaMods = lista === 'con' ? 'sin' : 'con';
  const nuevo = { ...m, [otra]: m[otra].filter((x) => x.texto !== texto) };
  return m[lista].some((x) => x.texto === texto)
    ? nuevo
    : { ...nuevo, [lista]: [...m[lista], tipo && tipo !== 'explicit' ? { texto, tipo } : { texto }] };
}

/** Los mods elegidos, con toggle activar/desactivar, badge de tipo y mín/máx estilo PoE2 Trade. */
export function modsElegidosHtml(m: ModsHueco): string {
  const limite = (cual: 'min' | 'max', etiqueta: string, i: number, valor?: number, disabled = false) =>
    `<label class="bm-min">${etiqueta}<input type="number" step="any" data-bm-limite="${cual}" data-bm-i="${i}" value="${valor ?? ''}"${disabled ? ' disabled' : ''}></label>`;
  const fila = (lista: ListaMods, { texto, min, max, tipo, desactivado }: ModPedido, i: number) => {
    const off = Boolean(desactivado);
    const badge = tipo && tipo !== 'explicit' ? `<i class="bmod-badge bmod-badge-${esc(tipo)}">${esc(tipo)}</i>` : '';
    return `<li class="plan-objetivo-item${lista === 'sin' ? ' is-evitar' : ''}${off ? ' is-off' : ''}">
      <button type="button" class="bm-toggle${off ? ' is-off' : ''}" data-bm-toggle="${lista}:${i}" aria-pressed="${!off}" title="${esc(off ? tx('Activar filtro') : tx('Desactivar filtro'))}" aria-label="${esc(off ? tx('Activar filtro') : tx('Desactivar filtro'))}"></button>
      ${lista === 'con' ? `<span class="tag tag-good">${tx`Incluir`}</span>` : `<span class="tag tag-bad">${tx`Evitar`}</span>`}
      ${badge}
      <span class="plan-objetivo-txt" title="${esc(texto)}">${esc(texto)}</span>
      ${lista === 'con' && texto.includes('#') && !texto.includes(' reduced ') ? limite('min', tx`mín`, i, min, off) + limite('max', tx`máx`, i, max, off) : ''}
      <button type="button" class="plan-quitar" data-bm-quitar="${lista}:${i}" title="${tx`Quitar`}" aria-label="${tx`Quitar`}">✕</button>
    </li>`;
  };
  const filas = [...m.con.map((x, i) => fila('con', x, i)), ...m.sin.map((x, i) => fila('sin', x, i))].join('');
  return filas && `<ul class="plan-objetivos">${filas}</ul>`;
}

function leerPreferencias(): Preferencias {
  const p: Preferencias = { prioridad: 'equilibrado', maximo: '1', divisa: 'divine', mods: {} };
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Preferencias>;
    if (PRIORIDADES.some(([id]) => id === g.prioridad)) p.prioridad = g.prioridad!;
    if (typeof g.maximo === 'string') p.maximo = g.maximo;
    if (esDivisaTrade(g.divisa)) p.divisa = g.divisa;
    for (const [hueco, m] of Object.entries(g.mods ?? {})) {
      if (Array.isArray(m?.con) && Array.isArray(m?.sin)) p.mods[hueco] = { con: m.con.filter(esModPedido), sin: m.sin.filter(esModPedido) };
    }
  } catch {
    /* preferencias por defecto */
  }
  return p;
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Un mod sin cifras, rangos ni signo: iguala la línea de una pieza con el texto del trade. */
const claveMod = (t: string): string => plantillaMod(t.replace(/\(-?[\d.]+-(-?[\d.]+)\)/g, '$1')).replace(/[+-]#/g, '#').toLowerCase();

/** Con un 100 %, el juego no escribe «100% chance to» y el trade sí. */
const sinSiempre = (t: string): string => t.replace(/^#% chance to /, '');

/** La línea de la pieza es de ese mod del trade: entero o una de sus líneas. */
const esDeMod = (texto: string, linea: string): boolean => [texto, sinSiempre(texto), ...texto.split('\n')].some((t) => claveMod(t) === claveMod(linea));

/**
 * El mod del trade que corresponde a una línea de la pieza («+85 to maximum Life» → «# to maximum Life»). Uno de varias líneas
 * solo vale si la pieza las tiene todas (`mods`): hay mods que comparten la primera. «reduced» puede estar como «increased».
 */
export function modDeLinea(textos: readonly string[], linea: string, mods: readonly string[] = []): string | undefined {
  const buscado = claveMod(linea);
  const puestas = new Set(mods.map(claveMod));
  const directo = textos.find((t) => claveMod(t) === buscado)
    ?? textos.find((t) => t.includes('\n') && esDeMod(t, linea) && t.split('\n').every((l) => puestas.has(claveMod(l))));
  if (directo) return directo;
  const siempre = textos.find((t) => claveMod(sinSiempre(t)) === buscado);
  if (siempre || !buscado.includes(' reduced ')) return siempre;
  const inverso = buscado.replace(' reduced ', ' increased ');
  return textos.find((t) => claveMod(t) === inverso)?.replace(' increased ', ' reduced ');
}

const RAREZAS: Record<string, string> = { NORMAL: 'Normal', MAGIC: 'Magic', RARE: 'Rare', UNIQUE: 'Unique', RELIC: 'Unique' };
export const rarezaPuesta = (p: PiezaPuesta): string => RAREZAS[p.rareza ?? ''] ?? 'Normal';

const lista = <T>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []); // Lua manda las listas vacías como objeto

/** La pieza que llevas, entera. Con `elegidos`, cada mod se puede pedir o evitar desde aquí, y se ve cuál lo está. */
export function piezaPuestaHtml(p: PiezaPuesta, hueco: string, elegidos?: ModsHueco, indice?: number): string {
  const conBase = Boolean(p.base && p.base !== p.nombre);
  const sub = [tx`Equipado en ${traducirHueco(hueco, indice)}`, p.nivel ? tx`iLvl ${p.nivel}` : '', p.corrupto ? tx('corrupto') : ''].filter(Boolean).map(esc).join(' <span class="cab-sub-sep">·</span> ');
  const props = lista(p.propiedades).map((l) => `<div class="frente-prop"><span>${esc(l.etiqueta)}:</span> ${esc(l.valor)}</div>`).join('');
  const tipos = lista(p.tipos);
  const detalles = Array.isArray(p.detallesMods) ? p.detallesMods : [];
  const mods = lista(p.mods).map((m, i) => {
    const corte = i === p.nImplicitos && i > 0 ? ' bm-pm-corte' : '';
    const d = detalles[i] && typeof detalles[i] === 'object' ? detalles[i] : undefined;
    const tagAfijo = d?.afijo ? `<span class="bm-pm-tag is-${d.afijo.toLowerCase()}" title="${esc(
      d.afijo === 'P' ? tx('Prefijo') : d.afijo === 'S' ? tx('Sufijo') : d.afijo === 'I' ? tx('Implícito') : d.afijo === 'R' ? tx('Runa') : tx('Encantamiento'),
    )}">${d.afijo}</span>` : '';
    const tagTier = d?.tier ? `<span class="bm-pm-tier${d.tier <= 2 ? ' is-alto' : ''}">T${d.tier}</span>` : '';
    const rangoTip = d?.rango && d.rango !== m ? ` title="${esc(tx`Rango: ${d.rango}`)}"` : '';
    if (!elegidos) {
      return `<div class="bm-pm is-fijo${corte}"><span class="bm-pm-txt${claseTipo(tipos[i])}"${rangoTip}>${tagAfijo}${esc(m)}${tagTier}</span></div>`;
    }
    const esta = (id: ListaMods) => elegidos[id].some((x) => esDeMod(x.texto, m));
    const boton = (id: ListaMods, signo: string, ayuda: string) =>
      `<button type="button" class="bm-pm-btn bm-pm-${id}" data-bm-de-pieza="${id}" data-bm-linea="${esc(m)}" aria-pressed="${esta(id)}" title="${ayuda}" aria-label="${ayuda}">${signo}</button>`;
    const color = esta('sin') ? '' : claseTipo(tipos[i]);
    return `<div class="bm-pm${corte}${esta('sin') ? ' is-sin' : ''}">${boton('sin', '−', tx`Evitar este mod`)}<span class="bm-pm-txt${color}"${rangoTip}>${tagAfijo}${esc(m)}${tagTier}</span>${boton('con', '+', tx`Tener en cuenta este mod`)}</div>`;
  }).join('');
  return `<div class="item-header rarity-${claseDeRareza(rarezaPuesta(p)) || 'normal'}"><h2 class="item-name">${esc(p.nombre ?? p.base ?? '')}</h2>${conBase ? `<div class="item-base">${esc(p.base)}</div>` : ''}</div>
    <div class="item-sub">${sub}</div>
    <div class="ficha-cuerpo">${props}${mods}</div>`;
}

export function resultadoMejoraHtml(
  r: ResultadoMejora,
  orden: OrdenOfertas,
  prioridad: Prioridad,
  divisas: Divisas | undefined,
  whisperCopiado: number | null,
  itemCopiado: number | null = null,
  itemEnCarrito?: number | null,
  sinCopiar = false,
): string {
  const { ofertas, total, enlace } = r.busqueda;
  const web = `<a class="ninja-link" data-bm-url="${esc(enlace)}">${tx`abrir en el trade`}</a>`;
  const principales = r.principales.length
    ? `<p class="rec-nota">${tx`Lo que más sube tu build aquí:`} ${r.principales.map(esc).join(' · ')}</p>`
    : '';
  const notaSesion = r.sesionCaducada
    ? `<p class="rec-nota">${tx`Tu POESESSID ha caducado o no es válido, así que la búsqueda es aproximada. Pega uno nuevo en Ajustes › Sistema.`}</p>`
    : r.sinPonderar
    ? `<p class="rec-nota">${tx`Búsqueda aproximada sin sesión: añade tu POESESSID en Ajustes › Sistema para usar los pesos exactos de PoB2.`}</p>`
    : '';
  if (!ofertas.length) return `${principales}${notaSesion}<p class="rec-nota">${r.parecidas
    ? tx`No hay ofertas parecidas: quita algún mod, baja sus mínimos o sube el precio.`
    : r.conMods
    ? tx`No hay ofertas con esos mods que mejoren lo que llevas. Quita alguno o sube el precio.`
    : r.conPrecio
    ? tx`No hay nada a ese precio que mejore lo que llevas. Prueba con un precio más alto.`
    : tx`No hay ofertas que mejoren lo que llevas.`} ${web}</p>`;
  const mejoran = r.mejoras.filter((m) => m && puntosMejora(m, prioridad) > 0).length;
  // Todas se comparan con la misma pieza: la del hueco elegido.
  const puesta = r.mejoras.find((m) => m);
  return `${principales}${notaSesion}
    <p class="rec-nota"><strong>${tx`${mejoran} de ${ofertas.length} ofertas mejoran tu build.`}</strong> ${tx`El trade tiene ${total.toLocaleString(LOCAL)} parecidas ·`} ${web}</p>
    ${selectorOrdenHtml(orden, 'listo', 'data-orden-ofertas')}
    ${tablaOfertasHtml({
      ofertas, orden, prioridad, mejoras: r.mejoras, divisas, whisperCopiado, itemCopiado: sinCopiar ? undefined : itemCopiado, itemEnCarrito, buscados: [],
      misMods: puesta?.modsActual ?? [], nMios: puesta?.nImplicitosActual, tituloPerdidos: (n) => tx`Pierdes de lo equipado: ${n} mod${n === 1 ? '' : 's'}`,
    })}`;
}

export function crearBuscarMejora(raiz: HTMLElement, op: OpcionesBuscarMejora) {
  const pref = leerPreferencias();
  if (op.recordarMods === false) pref.mods = {};
  const idBuscador = op.idBuscador ?? 'bm-mod';
  let orden: OrdenOfertas = 'mejora';
  let resultado: { r: ResultadoMejora; prioridad: Prioridad } | null = null;
  let whisperCopiado: number | null = null;
  let itemCopiado: number | null = null;
  let itemEnCarrito: number | null = null;
  let buscando = false;
  let seqHuecos = 0;
  let huecosLista: HuecoMejora[] = [];
  let huecoElegido = '';
  /** Hueco con el que se compara el item copiado; null si no hay comparación. */
  let huecoComparado: string | null = null;
  let menuAbierto = false;
  let divisa = pref.divisa;
  let divisaAbierta = false;

  raiz.hidden = true;
  raiz.classList.toggle('is-externo', Boolean(op.selectorExterno));
  raiz.innerHTML = `<div class="panel-title"><span data-bm="titulo">${esc(op.titulo ?? tx('Buscar mejora en el trade'))}</span>${op.selectorExterno ? `<button type="button" class="btn-link bm-deseleccionar" data-bm="deseleccionar" hidden>${tx`Quitar selección`}</button>` : ''}</div>
    <p class="bm-vacio c-muted" data-bm="vacio" hidden>${tx`Pulsa cualquier pieza o joya de tu equipo para ver sus mods y buscar mejoras en el trade.`}</p>
    <div class="bm-cuerpo" data-bm="cuerpo"><article class="item-card" data-bm="ficha" aria-label="${tx`Pieza equipada`}" hidden></article><div class="bm-lado">
    <form class="bm-form">
      <div class="desp bm-pieza"${op.selectorExterno ? ' hidden' : ''}>
        <span class="desp-etq">${tx`Pieza`}</span>
        <div class="bm-desp" data-bm="desp"></div>
      </div>
      <label class="desp bm-busco"><span class="desp-etq">${tx`Busco`}</span><select name="prioridad">${PRIORIDADES.map(([id, t]) => `<option value="${id}">${t}</option>`).join('')}</select></label>
      <label class="desp bm-precio"><span class="desp-etq">${tx`Precio máximo`}</span><input type="number" name="maximo" min="0" step="any" placeholder="${tx`Sin límite`}"></label>
      <div class="bm-divisa" data-bm="divisa"></div>
      <button type="submit" class="btn-primary bm-buscar">${tx`Buscar`}</button>
      <div class="bm-mods">
        <div class="desp bm-mods-col">
          <label class="desp-etq" for="${idBuscador}">${tx`Mod`}</label>
          <div data-bm="buscador-host"></div>
        </div>
        <button type="button" class="btn-primary" data-bm-anadir="con">${tx`Añadir`}</button>
        <button type="button" data-bm-anadir="sin">${tx`Evitar`}</button>
        <button type="button" class="btn-icon-clear" data-bm-limpiar title="${tx`Quitar todos los mods de esta pieza`}" aria-label="${tx`Quitar todos los mods de esta pieza`}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg></button>
      </div>
      <div class="bm-mods-lista" data-bm="elegidos"></div>
      ${op.nota ? `<p class="rec-nota bm-nota">${esc(op.nota)}</p>` : ''}
    </form><div data-bm="salida" aria-live="polite"></div></div></div>`;
  const campo = <T extends HTMLElement = HTMLSelectElement>(n: string) => raiz.querySelector<T>(`[name="${n}"]`)!;
  const tituloEl = raiz.querySelector<HTMLElement>('[data-bm="titulo"]')!;
  const btnDeseleccionar = raiz.querySelector<HTMLButtonElement>('[data-bm="deseleccionar"]');
  const vacioEl = raiz.querySelector<HTMLElement>('[data-bm="vacio"]')!;
  const cuerpoEl = raiz.querySelector<HTMLElement>('[data-bm="cuerpo"]')!;
  const cajaFicha = raiz.querySelector<HTMLElement>('[data-bm="ficha"]')!;
  const cajaDesp = raiz.querySelector<HTMLElement>('[data-bm="desp"]')!;
  const maximo = campo<HTMLInputElement>('maximo');
  const boton = raiz.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const salida = raiz.querySelector<HTMLElement>('[data-bm="salida"]')!;
  campo('prioridad').value = pref.prioridad;
  maximo.value = pref.maximo;

  const cajaDivisa = raiz.querySelector<HTMLElement>('[data-bm="divisa"]')!;
  const pintarDivisa = () => {
    cajaDivisa.innerHTML = desplegableHtml('divisa', tx('Divisa'), DIVISAS_TRADE, divisa, divisaAbierta ? 'divisa' : null, iconosDivisaHtml);
    maximo.title = maximoEnExalted(divisa) ? tx('En Exalted Orb') : '';
  };
  const cerrarDivisa = () => {
    if (!divisaAbierta) return;
    divisaAbierta = false;
    pintarDivisa();
  };
  pintarDivisa();

  const modsDe = (hueco: string): ModsHueco => pref.mods[hueco] ?? { con: [], sin: [] };
  const colMods = raiz.querySelector<HTMLElement>('.bm-mods-col')!;
  const buscadorHost = colMods.querySelector<HTMLElement>('[data-bm="buscador-host"]')!;
  /** El mod escogido en el selector, a falta de pulsar Añadir o Evitar. */
  let modEscogido = '';
  let tipoEscogido: TipoStatTrade | undefined;
  const pintarBotonesMod = () => {
    for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-bm-anadir]')) {
      b.disabled = !modEscogido;
      b.title = !modEscogido ? tx('Elige antes un mod') : b.dataset.bmAnadir === 'con' ? tx('Solo salen ofertas que tengan este mod') : tx('No salen ofertas que tengan este mod');
    }
  };
  const pintarMods = (aviso = '') => {
    raiz.querySelector('[data-bm="elegidos"]')!.innerHTML =
      (aviso && `<p class="bm-mods-aviso" role="status">${esc(aviso)}</p>`) + modsElegidosHtml(modsDe(huecoElegido));
    const { con, sin } = modsDe(huecoElegido);
    raiz.querySelector<HTMLButtonElement>('[data-bm-limpiar]')!.disabled = !con.length && !sin.length;
    pintarFicha();
    op.alCambiarMods?.(huecoElegido, modsDe(huecoElegido));
  };
  const pintarFicha = () => {
    const poner = (caja: HTMLElement, hueco: string | null, elegidos?: ModsHueco) => {
      const h = huecosLista.find((x) => x.hueco === hueco);
      caja.hidden = !h?.pieza;
      caja.innerHTML = h?.pieza ? piezaPuestaHtml(h.pieza, h.hueco, elegidos, h.indice) : '';
      if (h?.pieza) {
        caja.dataset.arte = rarezaDeArte(rarezaPuesta(h.pieza));
        aplicarAdornosArte(caja, adornosDeArte(h.pieza));
      } else {
        aplicarAdornosArte(caja, null);
      }
    };
    poner(op.ficha, huecoComparado);
    if (!op.ficha.hidden) op.ficha.insertAdjacentHTML('afterbegin', `<div class="upg-rotulo">${tx`Pieza equipada`}</div>`);
    poner(cajaFicha, huecoElegido, modsDe(huecoElegido));
  };

  /** Clase del juego aproximada a partir de la pieza puesta o el nombre del hueco (fallback si la base no existe). */
  const claseDeHueco = (h: HuecoMejora | undefined): string | undefined => {
    if (!h) return undefined;
    const porTipo = h.pieza?.tipo ? claseDeBase({ tipo: h.pieza.tipo }) : undefined;
    if (porTipo) return porTipo;
    const n = h.hueco;
    if (/^Ring\b/i.test(n)) return 'Rings';
    if (/^Amulet$/i.test(n)) return 'Amulets';
    if (/^Belt$/i.test(n)) return 'Belts';
    if (/^Helmet$/i.test(n)) return 'Helmets';
    if (/^Body Armour$/i.test(n)) return 'Body Armours';
    if (/^Gloves$/i.test(n)) return 'Gloves';
    if (/^Boots$/i.test(n)) return 'Boots';
    if (/^Jewel\b/i.test(n)) return 'Jewels';
    return undefined;
  };

  let cacheCatalogo: Promise<EntradaCatalogoStat[]> | null = null;
  const cargarCatalogo = (): Promise<EntradaCatalogoStat[]> => {
    cacheCatalogo ??= (op.catalogo
      ? op.catalogo()
      : Promise.all([op.mods(true), op.pseudos()]).then(([textos, pseudos]): EntradaCatalogoStat[] => [
          ...pseudos.map((texto) => ({ id: texto, ids: [texto], texto, tipo: 'pseudo' as const })),
          ...textos.map((texto) => ({ id: texto, ids: [texto], texto, tipo: 'explicit' as const })),
        ])
    ).catch((e) => {
      cacheCatalogo = null;
      throw e;
    });
    return cacheCatalogo;
  };

  const elegirMod = (lista: ListaMods, texto: string, tipo?: TipoStatTrade) => {
    pref.mods[huecoElegido] = anadirMod(modsDe(huecoElegido), lista, texto, tipo);
    escogerMod('');
    pintarMods();
  };

  const buscadorUi = crearBuscadorMods({
    inputId: idBuscador,
    placeholder: tx('Busca un mod compatible (p. ej. max life, fire res)…'),
    ariaLabel: tx('Elige o escribe un mod'),
    conservarTexto: true,
    permiteVerTodos: true,
    textoVacio: tx('Esta pieza no puede llevar ningún mod con ese texto. Escríbelo en inglés (p. ej. max life).'),
    obtenerOpciones: async (verTodos): Promise<OpcionBuscadorMod[]> => {
      const h = huecosLista.find((x) => x.hueco === huecoElegido);
      const pieza = h?.pieza;
      const modsPropios = (pieza?.mods ?? []).map((texto, i) => ({
        texto,
        tipo: ((pieza?.tipos?.[i] as 'explicit' | 'implicit' | 'fractured' | 'desecrated' | 'crafted' | 'enchant' | 'rune' | undefined) ?? 'explicit'),
      }));
      const [catalogo, ctx] = await Promise.all([
        cargarCatalogo(),
        verTodos
          ? Promise.resolve({})
          : cargarContextoCompatibilidad({ base: pieza?.base, clase: claseDeHueco(h), mods: modsPropios }),
      ]);
      const filtrados = verTodos ? catalogo : filtrarCatalogoCompatible(catalogo, ctx).compatibles;
      const m = modsDe(huecoElegido);
      const puestos = new Set([...m.con, ...m.sin].map((x) => x.texto));
      return opcionesDeCatalogoTrade(filtrados, puestos);
    },
    alElegir: (opcion) => {
      modEscogido = opcion.texto;
      tipoEscogido = opcion.grupo as TipoStatTrade;
      pintarBotonesMod();
      buscadorUi.enfocar();
    },
  });
  buscadorHost.append(buscadorUi.elemento);

  const escogerMod = (texto: string, tipo?: TipoStatTrade) => {
    modEscogido = texto;
    tipoEscogido = tipo;
    buscadorUi.establecerValor(texto);
    buscadorUi.input.title = texto;
    pintarBotonesMod();
  };
  const cerrarSugerencias = () => buscadorUi.cerrar();
  pintarBotonesMod();

  /** Pide o evita un mod de la pieza puesta. Si el trade no lo tiene, se dice. */
  async function modDePieza(lista: ListaMods, linea: string): Promise<void> {
    const hueco = huecoElegido;
    const m = modsDe(hueco);
    const quedan = m[lista].filter((x) => !esDeMod(x.texto, linea));
    if (quedan.length < m[lista].length) { // ya estaba: se quita
      pref.mods[hueco] = { ...m, [lista]: quedan };
      return pintarMods();
    }
    let texto: string | undefined;
    let fallo = '';
    try {
      texto = modDeLinea(await op.mods(true), linea, huecosLista.find((h) => h.hueco === hueco)?.pieza?.mods);
    } catch (e) {
      fallo = e instanceof Error ? e.message : String(e);
    }
    if (hueco !== huecoElegido) return;
    if (texto) return elegirMod(lista, texto);
    pintarMods(fallo || tx`El trade no permite buscar por «${linea}».`);
  }

  const etiquetaHueco = (h: HuecoMejora): string => `${traducirHueco(h.hueco, h.indice)}: ${h.actual ?? tx('vacío')}`;
  const imgHueco = (h: HuecoMejora | undefined): string => {
    const url = iconoPieza(h?.actual, op.icono);
    return url ? `<img src="${esc(url)}" alt="" draggable="false">` : '';
  };

  function pintarSelectorHuecos(): void {
    const sinSeleccion = Boolean(op.selectorExterno && !huecoElegido);
    const actual = sinSeleccion ? undefined : (huecosLista.find((h) => h.hueco === huecoElegido) ?? huecosLista[0]);
    huecoElegido = actual?.hueco ?? '';
    tituloEl.textContent = op.titulo ?? (op.selectorExterno && actual
      ? tx`Buscar mejora · ${traducirHueco(actual.hueco, actual.indice)}`
      : tx('Buscar mejora en el trade'));
    if (btnDeseleccionar) btnDeseleccionar.hidden = !actual;
    vacioEl.hidden = !sinSeleccion;
    cuerpoEl.hidden = sinSeleccion;
    op.alElegirHueco?.(huecoElegido);
    if (op.selectorExterno) return;
    cajaDesp.classList.toggle('is-abierto', menuAbierto);
    const menuHtml = menuAbierto
      ? `<div class="bm-desp-menu" role="listbox" aria-label="${tx`Pieza`}">
          ${huecosLista
            .map((h) => {
              const sel = h.hueco === huecoElegido;
              return `<button type="button" role="option" class="bm-desp-op${sel ? ' is-sel' : ''}" aria-selected="${sel}" data-bm-hueco="${esc(h.hueco)}">
                <span class="bm-desp-ico">${imgHueco(h)}</span>
                <span class="bm-desp-op-texto">${esc(etiquetaHueco(h))}</span>
              </button>`;
            })
            .join('')}
        </div>`
      : '';
    cajaDesp.innerHTML = `<button type="button" class="bm-desp-btn" data-bm-abrir="1" aria-haspopup="listbox" aria-expanded="${menuAbierto}">
        <span class="bm-desp-ico">${imgHueco(actual)}</span>
        <span class="bm-desp-texto">${esc(actual ? traducirHueco(actual.hueco, actual.indice) : '')}</span>
        <span class="bm-desp-flecha" aria-hidden="true">${menuAbierto ? '˄' : '˅'}</span>
      </button>${medidaHtml(huecosLista.map((h) => traducirHueco(h.hueco, h.indice)), true)}${menuHtml}`;
    if (menuAbierto && typeof window !== 'undefined') {
      const btn = cajaDesp.querySelector<HTMLElement>('.bm-desp-btn');
      const menu = cajaDesp.querySelector<HTMLElement>('.bm-desp-menu');
      if (btn && menu) {
        const rect = btn.getBoundingClientRect();
        const abajo = window.innerHeight - rect.bottom - 12;
        const arriba = rect.top - 12;
        const haciaArriba = abajo < 220 && arriba > abajo;
        menu.classList.toggle('is-arriba', haciaArriba);
        menu.style.maxHeight = `${Math.max(140, Math.min(380, Math.floor(haciaArriba ? arriba : abajo)))}px`;
        menu.querySelector<HTMLElement>('.bm-desp-op.is-sel')?.scrollIntoView?.({ block: 'nearest' });
      }
    }
  }

  const avisar = (texto: string, espera = false) => {
    salida.innerHTML = `<p class="rec-nota">${espera ? '<span class="trade-spinner" aria-hidden="true"></span> ' : ''}${esc(texto)}</p>`;
  };
  const pintar = () => {
    if (resultado) salida.innerHTML = resultadoMejoraHtml(resultado.r, orden, resultado.prioridad, op.divisas(), whisperCopiado, itemCopiado, op.alCarrito ? itemEnCarrito : undefined, !op.copiar);
  };

  /** Vuelve a leer los huecos: ha cambiado la build o PoB2. */
  async function actualizar(): Promise<void> {
    const mio = ++seqHuecos;
    let huecos: HuecoMejora[] | null = null;
    try {
      huecos = await op.huecos();
    } catch {
      /* el error de la build ya sale en la comparación de arriba */
    }
    if (mio !== seqHuecos) return;
    huecosLista = huecos ?? [];
    raiz.hidden = !huecosLista.length;
    if (!huecosLista.some((h) => h.hueco === huecoElegido)) huecoElegido = huecosLista[0]?.hueco ?? '';
    menuAbierto = false;
    pintarSelectorHuecos();
    pintarMods();
    pintarDivisa(); // los iconos pueden haber llegado después
    if (!buscando) {
      resultado = null; // era de la build anterior
      salida.innerHTML = '';
    }
  }

  async function buscar(): Promise<void> {
    if (buscando || !huecoElegido) return;
    menuAbierto = false;
    pintarSelectorHuecos();
    cerrarDivisa();
    const prioridad = campo('prioridad').value as Prioridad;
    try {
      const mods = op.recordarMods === false ? leerPreferencias().mods : pref.mods;
      localStorage.setItem(CLAVE, JSON.stringify({ prioridad, divisa, maximo: maximo.value, mods } satisfies Preferencias));
    } catch {
      /* sin almacenamiento */
    }
    const cantidad = Number(maximo.value);
    const elegidos = modsDe(huecoElegido);
    const deBuild = seqHuecos;
    buscando = boton.disabled = true;
    resultado = null;
    whisperCopiado = itemCopiado = null;
    try {
      const r = await op.buscar(
        { hueco: huecoElegido, prioridad, divisa, ...(cantidad > 0 ? { precioMaximo: cantidad } : {}), conMods: elegidos.con, sinMods: elegidos.sin },
        (fase) => avisar(FASES[fase], true),
      );
      if (deBuild === seqHuecos) resultado = { r, prioridad };
      else avisar(tx('La build ha cambiado mientras se buscaba: vuelve a buscar.'));
      pintar();
    } catch (e) {
      salida.innerHTML = `<span class="tag tag-bad">Error</span><div class="trade-error-box">${esc(e instanceof Error ? e.message : String(e))}</div>`;
    } finally {
      buscando = boton.disabled = false;
    }
  }

  raiz.querySelector('form')!.addEventListener('submit', (e) => {
    e.preventDefault();
    void buscar();
  });
  raiz.addEventListener('input', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement)) return;
    if (el === buscadorUi.input) {
      if (el.value !== modEscogido) {
        modEscogido = '';
        tipoEscogido = undefined;
        el.title = '';
        pintarBotonesMod();
      }
      return;
    }
    const limite = el.dataset.bmLimite as 'min' | 'max' | undefined;
    if (!limite) return;
    const mod = modsDe(huecoElegido).con[Number(el.dataset.bmI)];
    if (mod) mod[limite] = el.value.trim() && Number.isFinite(el.valueAsNumber) ? el.valueAsNumber : undefined;
  });
  raiz.addEventListener('keydown', (e) => {
    if (e.target === buscadorUi.input && e.key === 'Enter' && modEscogido && buscadorUi.input.getAttribute('aria-expanded') !== 'true') {
      e.preventDefault();
      elegirMod('con', modEscogido, tipoEscogido);
    }
  });
  cajaFicha.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-bm-de-pieza]') : null;
    if (b) void modDePieza(b.dataset.bmDePieza as ListaMods, b.dataset.bmLinea ?? '');
  });
  raiz.addEventListener('click', (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;
    const anadir = el.closest<HTMLElement>('[data-bm-anadir]')?.dataset.bmAnadir as ListaMods | undefined;
    if (anadir) {
      if (modEscogido) elegirMod(anadir, modEscogido, tipoEscogido);
      return buscadorUi.enfocar();
    }
    const toggle = el.closest('[data-bm-toggle]')?.getAttribute('data-bm-toggle')?.split(':');
    if (toggle) {
      const lista = toggle[0] as ListaMods;
      const m = modsDe(huecoElegido);
      const itemMod = m[lista][Number(toggle[1])];
      if (itemMod) {
        itemMod.desactivado = !itemMod.desactivado;
        return pintarMods();
      }
    }
    if (el.closest('[data-bm="deseleccionar"]')) {
      elegirHueco('', true);
      return;
    }
    if (el.closest('[data-bm-limpiar]')) {
      delete pref.mods[huecoElegido];
      cerrarSugerencias();
      return pintarMods();
    }
    const quitar = el.closest('[data-bm-quitar]')?.getAttribute('data-bm-quitar')?.split(':');
    if (quitar) {
      const lista = quitar[0] as ListaMods;
      const m = modsDe(huecoElegido);
      pref.mods[huecoElegido] = { ...m, [lista]: m[lista].filter((_, i) => i !== Number(quitar[1])) };
      cerrarSugerencias();
      return pintarMods();
    }
    if (el.closest('[data-bm-abrir]')) {
      e.stopPropagation();
      menuAbierto = !menuAbierto;
      cerrarDivisa();
      pintarSelectorHuecos();
      return;
    }
    if (el.closest('[data-trade-menu]')) {
      e.stopPropagation();
      divisaAbierta = !divisaAbierta;
      menuAbierto = false;
      pintarSelectorHuecos();
      pintarDivisa();
      return;
    }
    const moneda = el.closest('[data-trade-valor]')?.getAttribute('data-trade-valor');
    if (esDivisaTrade(moneda)) {
      e.stopPropagation();
      divisa = moneda;
      divisaAbierta = false;
      pintarDivisa();
      return;
    }
    const elegido = el.closest('[data-bm-hueco]')?.getAttribute('data-bm-hueco');
    if (elegido) {
      e.stopPropagation();
      menuAbierto = false;
      if (buscando || elegido === huecoElegido) return pintarSelectorHuecos();
      elegirHueco(elegido, true);
      return;
    }
    if (!resultado) return;
    const url = el.closest('[data-bm-url]')?.getAttribute('data-bm-url');
    if (url) return op.abrirEnlace(url);
    const oferta = el.closest('[data-trade-oferta]')?.getAttribute('data-trade-oferta');
    if (oferta) {
      const { ofertas, enlace } = resultado.r.busqueda;
      const o = ofertas[Number(oferta)];
      if (o) void op.abrirOferta(o, enlace).then((vendida) => { if (vendida) pintar(); });
      return;
    }
    const nuevo = el.closest('[data-orden-ofertas]')?.getAttribute('data-orden-ofertas');
    if (esOrdenOfertas(nuevo)) {
      orden = nuevo;
      return pintar();
    }
    const craftear = el.closest('[data-trade-craftear]')?.getAttribute('data-trade-craftear');
    if (craftear) return op.craftear(resultado.r.busqueda.ofertas[Number(craftear)]);
    const carritoIdx = el.closest('[data-trade-carrito]')?.getAttribute('data-trade-carrito');
    if (carritoIdx && op.alCarrito) {
      const deEsta = resultado;
      const o = resultado.r.busqueda.ofertas[Number(carritoIdx)];
      if (o) void Promise.resolve(op.alCarrito(o, huecoElegido)).then((bien) => {
        if (!bien || resultado !== deEsta) return;
        itemEnCarrito = Number(carritoIdx);
        pintar();
        setTimeout(() => { itemEnCarrito = null; pintar(); }, 1500);
      });
      return;
    }
    const copiar = el.closest('[data-trade-copiar]')?.getAttribute('data-trade-copiar');
    if (copiar && op.copiar) {
      const deEsta = resultado;
      const o = resultado.r.busqueda.ofertas[Number(copiar)];
      if (o) void op.copiar!(o, huecoElegido, resultado.r.busqueda.enlace).then((bien) => {
        if (!bien || resultado !== deEsta) return;
        itemCopiado = Number(copiar);
        pintar();
        setTimeout(() => { itemCopiado = null; pintar(); }, 1500);
      });
      return;
    }
    const i = el.closest('[data-trade-whisper]')?.getAttribute('data-trade-whisper');
    const whisper = i ? resultado.r.busqueda.ofertas[Number(i)]?.whisper : undefined;
    if (!whisper) return;
    void navigator.clipboard?.writeText(whisper).then(() => {
      whisperCopiado = Number(i);
      pintar();
      setTimeout(() => { whisperCopiado = null; pintar(); }, 1500);
    });
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
      const fuera = e.target as Node | null;
      if (!(fuera instanceof Element && colMods.contains(fuera))) cerrarSugerencias();
      if (divisaAbierta && !(fuera instanceof Element && cajaDivisa.contains(fuera))) cerrarDivisa();
      if (!menuAbierto) return;
      const nodo = e.target as Node | null;
      if (!(nodo instanceof Element) || !cajaDesp.contains(nodo)) {
        menuAbierto = false;
        pintarSelectorHuecos();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (!(menuAbierto || divisaAbierta) || e.key !== 'Escape') return;
      e.stopPropagation();
      menuAbierto = false;
      pintarSelectorHuecos();
      cerrarDivisa();
    });
  }

  /** Pone la pieza del item que se está comparando. Con una búsqueda en marcha o hecha no se toca, salvo que la haya
   * pulsado el usuario (`aMano`): entonces se quitan las ofertas, que eran de la otra pieza. Con `selectorExterno`,
   * `hueco === ''` deselecciona la pieza activa. */
  function elegirHueco(hueco: string, aMano = false): void {
    if (buscando || (resultado && !aMano) || hueco === huecoElegido) return;
    if (hueco === '' && !op.selectorExterno) return;
    // Antes de leer los huecos se guarda: `actualizar` la respeta si existe.
    if (hueco && huecosLista.length && !huecosLista.some((h) => h.hueco === hueco)) return;
    huecoElegido = hueco;
    if (!huecosLista.length) return;
    resultado = null;
    salida.innerHTML = '';
    menuAbierto = false;
    escogerMod('');
    pintarSelectorHuecos();
    pintarMods();
  }

  /** Cambia la pieza de la comparación. La de la búsqueda la sigue solo si era la misma. */
  function comparar(hueco: string | null): void {
    if (hueco === huecoComparado) return;
    const seguia = huecoElegido === huecoComparado;
    huecoComparado = hueco;
    if (hueco && seguia) elegirHueco(hueco);
    pintarFicha();
  }

  /** Sustituye los mods elegidos de un hueco. */
  function ponerMods(hueco: string, mods: ModsHueco): void {
    pref.mods[hueco] = mods;
    if (hueco === huecoElegido) pintarMods();
  }

  return { actualizar, elegirHueco, comparar, ponerMods, modsDe };
}
