// «Buscar mejora» en Upgrade: eliges un hueco de la build y sale lo del trade que más la sube, calculado con PoB2.
import { medidaHtml } from '../desplegables';
import './buscar-mejora-vista.css';
import { type HuecoMejora, maximoEnExalted, type ModPedido, type OpcionesMejora, type PiezaPuesta } from '../buscar-mejora';
import { iconoBase } from '../iconos-bases';
import { rarezaDeArte } from '../arte';
import { claseDeRareza } from '../cabecera-item';
import { LOCAL, tx } from '../i18n';
import { plantillaMod } from '../item';
import { traducirHueco } from '../mejora';
import type { Divisas } from '../ninja';
import {
  esOrdenOfertas, type MejoraOferta, type OrdenOfertas, type Prioridad, puntosMejora, selectorOrdenHtml,
} from '../ofertas-mejora';
import type { Oferta, ResultadoTrade } from '../trade';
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
}

export interface OpcionesBuscarMejora {
  /** Tarjeta de arriba: la pieza con la que se compara el item copiado. */
  ficha: HTMLElement;
  /** Huecos de la build elegida; null si no hay PoB2 o build. */
  huecos: () => Promise<HuecoMejora[] | null>;
  /** Textos de los mods del trade. */
  mods: () => Promise<string[]>;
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

const LISTAS: Array<[ListaMods, string, string]> = [
  ['con', tx('Mods a tener en cuenta'), tx('Solo salen ofertas que los tengan todos')],
  ['sin', tx('Mods a evitar'), tx('No salen ofertas que tengan alguno')],
];

const esModPedido = (m: unknown): m is ModPedido => {
  const { texto, min } = (m ?? {}) as Partial<ModPedido>;
  return typeof texto === 'string' && (min === undefined || Number.isFinite(min));
};

/** Mods que contienen todas las palabras escritas: primero los más cortos, que son los más comunes. Sin texto, todos por orden alfabético. */
export function sugerirMods(textos: readonly string[], escrito: string): string[] {
  const palabras = escrito.toLowerCase().split(/\s+/).filter(Boolean);
  if (!palabras.length) return [...textos].sort((a, b) => sinCifras(a).localeCompare(sinCifras(b)));
  return textos.filter((t) => palabras.every((p) => t.toLowerCase().includes(p))).sort((a, b) => a.length - b.length);
}
const sinCifras = (t: string): string => t.replace(/^[+#%\s-]+/, '');

/** Los mods del trade que pueden salir en la pieza, por las líneas de su base. Sin líneas (base desconocida), todos. */
export function modsCompatibles(textos: readonly string[], lineas: readonly string[]): string[] {
  if (!lineas.length) return [...textos];
  const claves = new Set(lineas.flatMap((l) => l.split('\n')).map((l) => claveMod(l.replace(/\(-?[\d.]+-(-?[\d.]+)\)/g, '$1'))));
  return textos.filter((t) => claves.has(claveMod(t)) || claves.has(claveMod(t).replace(' increased ', ' reduced ')));
}

/** Añade un mod a una lista y lo quita de la otra. */
export function anadirMod(m: ModsHueco, lista: ListaMods, texto: string): ModsHueco {
  const otra: ListaMods = lista === 'con' ? 'sin' : 'con';
  const nuevo = { ...m, [otra]: m[otra].filter((x) => x.texto !== texto) };
  return m[lista].some((x) => x.texto === texto) ? nuevo : { ...nuevo, [lista]: [...m[lista], { texto }] };
}

export function modsElegidosHtml(lista: ListaMods, mods: readonly ModPedido[]): string {
  return mods.map((m, i) => `<div class="bm-mod bm-mod-${lista}"><span class="bm-mod-txt">${esc(m.texto)}</span>${lista === 'con' && m.texto.includes('#')
    ? `<input type="number" step="any" data-bm-min="${i}" value="${m.min ?? ''}" placeholder="${tx`mín`}" aria-label="${tx`mín`}">` : ''}<button type="button" class="bm-mod-quitar" data-bm-quitar="${lista}:${i}" title="${tx`Quitar`}" aria-label="${tx`Quitar`}">✕</button></div>`).join('');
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

/** Un mod sin cifras ni signo: iguala la línea de una pieza con el texto del trade. */
const claveMod = (t: string): string => plantillaMod(t).replace(/[+-]#/g, '#').toLowerCase();

/** El mod del trade que corresponde a una línea de la pieza («+85 to maximum Life» → «# to maximum Life»). */
export function modDeLinea(textos: readonly string[], linea: string): string | undefined {
  const buscado = claveMod(linea);
  return textos.find((t) => claveMod(t) === buscado);
}

const RAREZAS: Record<string, string> = { NORMAL: 'Normal', MAGIC: 'Magic', RARE: 'Rare', UNIQUE: 'Unique', RELIC: 'Unique' };
export const rarezaPuesta = (p: PiezaPuesta): string => RAREZAS[p.rareza ?? ''] ?? 'Normal';

const lista = <T>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []); // Lua manda las listas vacías como objeto

/** La pieza que llevas, entera. Con `elegidos`, cada mod se puede pedir o evitar desde aquí, y se ve cuál lo está. */
export function piezaPuestaHtml(p: PiezaPuesta, hueco: string, elegidos?: ModsHueco): string {
  const conBase = Boolean(p.base && p.base !== p.nombre);
  const sub = [tx`Equipado en ${traducirHueco(hueco)}`, p.nivel ? tx`iLvl ${p.nivel}` : '', p.corrupto ? tx('corrupto') : ''].filter(Boolean).map(esc).join(' <span class="cab-sub-sep">·</span> ');
  const props = lista(p.propiedades).map((l) => `<div class="frente-prop"><span>${esc(l.etiqueta)}:</span> ${esc(l.valor)}</div>`).join('');
  const mods = lista(p.mods).map((m, i) => {
    const corte = i === p.nImplicitos && i > 0 ? ' bm-pm-corte' : '';
    if (!elegidos) return `<div class="bm-pm is-fijo${corte}"><span>${esc(m)}</span></div>`;
    const esta = (id: ListaMods) => elegidos[id].some((x) => claveMod(x.texto) === claveMod(m));
    const boton = (id: ListaMods, signo: string, ayuda: string) =>
      `<button type="button" class="bm-pm-btn bm-pm-${id}" data-bm-de-pieza="${id}" data-bm-linea="${esc(m)}" aria-pressed="${esta(id)}" title="${ayuda}" aria-label="${ayuda}">${signo}</button>`;
    return `<div class="bm-pm${corte}${esta('sin') ? ' is-sin' : ''}">${boton('sin', '−', tx`Evitar este mod`)}<span>${esc(m)}</span>${boton('con', '+', tx`Tener en cuenta este mod`)}</div>`;
  }).join('');
  return `<div class="item-header rarity-${claseDeRareza(rarezaPuesta(p)) || 'normal'}"><h2 class="item-name">${esc(p.nombre ?? p.base ?? '')}</h2>${conBase ? `<div class="item-base">${esc(p.base)}</div>` : ''}</div>
    <div class="item-sub">${sub}</div>
    <div class="ficha-cuerpo">${props}${mods}</div>`;
}

export function resultadoMejoraHtml(
  r: ResultadoMejora, orden: OrdenOfertas, prioridad: Prioridad, divisas: Divisas | undefined, whisperCopiado: number | null,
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
  if (!ofertas.length) return `${principales}${notaSesion}<p class="rec-nota">${r.conMods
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
      ofertas, orden, prioridad, mejoras: r.mejoras, divisas, whisperCopiado, buscados: [],
      misMods: puesta?.modsActual ?? [], nMios: puesta?.nImplicitosActual, tituloPerdidos: (n) => tx`Pierdes de lo equipado: ${n} mod${n === 1 ? '' : 's'}`,
    })}`;
}

export function crearBuscarMejora(raiz: HTMLElement, op: OpcionesBuscarMejora) {
  const pref = leerPreferencias();
  let orden: OrdenOfertas = 'mejora';
  let resultado: { r: ResultadoMejora; prioridad: Prioridad } | null = null;
  let whisperCopiado: number | null = null;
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
  raiz.innerHTML = `<div class="panel-title">${tx`Buscar mejora en el trade`}</div>
    <div class="bm-cuerpo"><article class="item-card" data-bm="ficha" aria-label="${tx`Pieza equipada`}" hidden></article><div class="bm-lado">
    <form class="bm-form">
      <div class="desp bm-pieza">
        <span class="desp-etq">${tx`Pieza`}</span>
        <div class="bm-desp" data-bm="desp"></div>
      </div>
      <label class="desp bm-busco"><span class="desp-etq">${tx`Busco`}</span><select name="prioridad">${PRIORIDADES.map(([id, t]) => `<option value="${id}">${t}</option>`).join('')}</select></label>
      <label class="desp bm-precio"><span class="desp-etq">${tx`Precio máximo`}</span><input type="number" name="maximo" min="0" step="any" placeholder="${tx`Sin límite`}"></label>
      <div class="bm-divisa" data-bm="divisa"></div>
      ${LISTAS.map(([id, nombre, ayuda]) => `<div class="desp bm-mods-col bm-col-${id}" data-bm-lista="${id}">
        <label class="desp-etq" for="bm-mods-${id}" title="${ayuda}">${nombre}</label>
        <input type="text" id="bm-mods-${id}" class="bm-mods-buscar" role="combobox" aria-expanded="false" autocomplete="off" spellcheck="false" placeholder="${tx`Elige o escribe un mod`}" title="${ayuda}"><span class="desp-chev" aria-hidden="true">˅</span>
        <div data-bm="sugerencias"></div><div class="bm-mods-lista" data-bm="elegidos"></div>
      </div>`).join('')}
      <button type="submit" class="btn-primary bm-buscar">${tx`Buscar`}</button>
    </form><div data-bm="salida" aria-live="polite"></div></div></div>`;
  const campo = <T extends HTMLElement = HTMLSelectElement>(n: string) => raiz.querySelector<T>(`[name="${n}"]`)!;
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
  const columna = (lista: ListaMods) => raiz.querySelector<HTMLElement>(`[data-bm-lista="${lista}"]`)!;
  const pintarMods = () => {
    for (const [id] of LISTAS) columna(id).querySelector('[data-bm="elegidos"]')!.innerHTML = modsElegidosHtml(id, modsDe(huecoElegido)[id]);
    pintarFicha();
  };
  const pintarFicha = () => {
    const poner = (caja: HTMLElement, hueco: string | null, elegidos?: ModsHueco) => {
      const h = huecosLista.find((x) => x.hueco === hueco);
      caja.hidden = !h?.pieza;
      caja.innerHTML = h?.pieza ? piezaPuestaHtml(h.pieza, h.hueco, elegidos) : '';
      if (h?.pieza) caja.dataset.arte = rarezaDeArte(rarezaPuesta(h.pieza));
    };
    poner(op.ficha, huecoComparado);
    poner(cajaFicha, huecoElegido, modsDe(huecoElegido));
  };
  const cerrarSugerencias = () => {
    seqSugerencias++;
    for (const [id] of LISTAS) {
      columna(id).querySelector('[data-bm="sugerencias"]')!.innerHTML = '';
      columna(id).querySelector('.bm-mods-buscar')!.setAttribute('aria-expanded', 'false');
    }
  };
  let catalogo: Promise<string[]> | null = null;
  let seqSugerencias = 0;
  async function sugerir(lista: ListaMods): Promise<void> {
    const entrada = columna(lista).querySelector<HTMLInputElement>('.bm-mods-buscar')!;
    const caja = columna(lista).querySelector<HTMLElement>('[data-bm="sugerencias"]')!;
    cerrarSugerencias();
    const mio = seqSugerencias;
    const abrir = (html: string) => {
      if (mio !== seqSugerencias) return;
      caja.innerHTML = `<div class="desp-menu" role="listbox" aria-multiselectable="true">${html}</div>`;
      entrada.setAttribute('aria-expanded', 'true');
      caja.firstElementChild?.scrollIntoView?.({ block: 'nearest' });
    };
    const aviso = (texto: string) => abrir(`<div class="bm-mods-nada">${esc(texto)}</div>`);
    aviso(tx('Cargando…'));
    try {
      const base = huecosLista.find((h) => h.hueco === huecoElegido)?.pieza?.base;
      const [textos, lineas] = await Promise.all([catalogo ??= op.mods(), base ? op.modsBase(base).catch(() => []) : []]);
      const puestos = new Set(modsDe(huecoElegido)[lista].map((m) => m.texto));
      const html = sugerirMods(modsCompatibles(textos, lineas), entrada.value).map((t) =>
        `<button type="button" class="desp-op${puestos.has(t) ? ' is-sel' : ''}" role="option" aria-selected="${puestos.has(t)}" tabindex="-1" data-bm-mod="${esc(t)}"><span class="desp-op-txt"><span>${esc(t)}</span></span></button>`).join('');
      if (html) abrir(html);
      else aviso(tx('Esta pieza no puede llevar ningún mod con ese texto. Escríbelo en inglés, como en el juego.'));
    } catch (e) {
      catalogo = null; // se vuelve a pedir al abrirlo otra vez
      aviso(e instanceof Error ? e.message : String(e));
    }
  }
  const elegirMod = (lista: ListaMods, texto: string) => {
    pref.mods[huecoElegido] = anadirMod(modsDe(huecoElegido), lista, texto);
    columna(lista).querySelector<HTMLInputElement>('.bm-mods-buscar')!.value = '';
    cerrarSugerencias();
    pintarMods();
  };

  /** Marca o desmarca un mod en la lista abierta, que no se cierra: así se eligen varios seguidos. */
  const alternarMod = (lista: ListaMods, op: HTMLElement) => {
    const texto = op.dataset.bmMod!;
    const m = modsDe(huecoElegido);
    const estaba = m[lista].some((x) => x.texto === texto);
    pref.mods[huecoElegido] = estaba ? { ...m, [lista]: m[lista].filter((x) => x.texto !== texto) } : anadirMod(m, lista, texto);
    op.classList.toggle('is-sel', !estaba);
    op.setAttribute('aria-selected', String(!estaba));
    pintarMods();
  };

  /** Pide o evita un mod de la pieza puesta. Si el trade no lo tiene con ese texto, se deja escrito para elegirlo. */
  async function modDePieza(lista: ListaMods, linea: string): Promise<void> {
    const hueco = huecoElegido;
    const m = modsDe(hueco);
    const quedan = m[lista].filter((x) => claveMod(x.texto) !== claveMod(linea));
    if (quedan.length < m[lista].length) { // ya estaba: se quita
      pref.mods[hueco] = { ...m, [lista]: quedan };
      return pintarMods();
    }
    const textos = await (catalogo ??= op.mods()).catch(() => { catalogo = null; return [] as string[]; });
    if (hueco !== huecoElegido) return;
    const texto = modDeLinea(textos, linea);
    if (texto) return elegirMod(lista, texto);
    const entrada = columna(lista).querySelector<HTMLInputElement>('.bm-mods-buscar')!;
    entrada.value = linea.replace(/[+-]?\d+(?:\.\d+)?%?/g, ' ').replace(/\s+/g, ' ').trim();
    entrada.focus();
    await sugerir(lista);
  }

  const etiquetaHueco = (h: HuecoMejora): string => `${traducirHueco(h.hueco)}: ${h.actual ?? tx('vacío')}`;
  const imgHueco = (h: HuecoMejora | undefined): string => {
    const url = iconoPieza(h?.actual, op.icono);
    return url ? `<img src="${esc(url)}" alt="" draggable="false">` : '';
  };

  function pintarSelectorHuecos(): void {
    const actual = huecosLista.find((h) => h.hueco === huecoElegido) ?? huecosLista[0];
    huecoElegido = actual?.hueco ?? '';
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
        <span class="bm-desp-texto">${esc(actual ? traducirHueco(actual.hueco) : '')}</span>
        <span class="bm-desp-flecha" aria-hidden="true">${menuAbierto ? '˄' : '˅'}</span>
      </button>${medidaHtml(huecosLista.map((h) => traducirHueco(h.hueco)), true)}${menuHtml}`;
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
    if (resultado) salida.innerHTML = resultadoMejoraHtml(resultado.r, orden, resultado.prioridad, op.divisas(), whisperCopiado);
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
      localStorage.setItem(CLAVE, JSON.stringify({ prioridad, divisa, maximo: maximo.value, mods: pref.mods } satisfies Preferencias));
    } catch {
      /* sin almacenamiento */
    }
    const cantidad = Number(maximo.value);
    const elegidos = modsDe(huecoElegido);
    const deBuild = seqHuecos;
    buscando = boton.disabled = true;
    resultado = null;
    whisperCopiado = null;
    try {
      const r = await op.buscar(
        { hueco: huecoElegido, prioridad, divisa, ...(cantidad > 0 ? { precioMaximo: cantidad } : {}), conMods: elegidos.con, sinMods: elegidos.sin.map((m) => m.texto) },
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
    const lista = el.closest('[data-bm-lista]')?.getAttribute('data-bm-lista') as ListaMods | null | undefined;
    if (!lista) return;
    if (el.classList.contains('bm-mods-buscar')) return void sugerir(lista);
    const mod = modsDe(huecoElegido).con[Number(el.dataset.bmMin)];
    if (mod) mod.min = el.value.trim() && Number.isFinite(el.valueAsNumber) ? el.valueAsNumber : undefined;
  });
  raiz.addEventListener('keydown', (e) => {
    const el = e.target;
    const col = el instanceof Element ? el.closest<HTMLElement>('[data-bm-lista]') : null;
    if (col && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && !(el instanceof HTMLInputElement && el.type === 'number')) {
      const ops = [...col.querySelectorAll<HTMLElement>('[data-bm-mod]')];
      const i = ops.indexOf(el as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1);
      e.preventDefault();
      (i < 0 ? col.querySelector<HTMLElement>('.bm-mods-buscar') : ops[Math.min(i, ops.length - 1)])?.focus();
      return;
    }
    if (col && e.key === 'Escape') return cerrarSugerencias();
    if (!(el instanceof HTMLInputElement) || !el.classList.contains('bm-mods-buscar')) return;
    if (e.key === 'Enter' && el.value.trim()) {
      e.preventDefault(); // elige el primero en vez de buscar en el trade
      const primero = col?.querySelector<HTMLElement>('[data-bm-mod][aria-selected="false"]');
      if (!primero) return;
      const lista = col!.dataset.bmLista as ListaMods;
      alternarMod(lista, primero);
      el.value = '';
      void sugerir(lista);
    }
  });
  raiz.addEventListener('focusout', (e) => {
    const col = e.target instanceof Element ? e.target.closest('[data-bm-lista]') : null;
    if (col && e.relatedTarget instanceof Node && !col.contains(e.relatedTarget)) cerrarSugerencias();
  });
  cajaFicha.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-bm-de-pieza]') : null;
    if (b) void modDePieza(b.dataset.bmDePieza as ListaMods, b.dataset.bmLinea ?? '');
  });
  raiz.addEventListener('click', (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;
    const buscador = el.closest('.bm-mods-buscar');
    if (buscador) {
      if (buscador.getAttribute('aria-expanded') !== 'true') void sugerir(buscador.closest('[data-bm-lista]')!.getAttribute('data-bm-lista') as ListaMods);
      return;
    }
    const mod = el.closest<HTMLElement>('[data-bm-mod]');
    if (mod) {
      const col = mod.closest<HTMLElement>('[data-bm-lista]')!;
      alternarMod(col.dataset.bmLista as ListaMods, mod);
      if (e instanceof MouseEvent && e.detail) col.querySelector<HTMLInputElement>('.bm-mods-buscar')!.select(); // para escribir otro encima
      return;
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
      if (!(fuera instanceof Element && fuera.closest('[data-bm-lista]'))) cerrarSugerencias();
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
   * pulsado el usuario (`aMano`): entonces se quitan las ofertas, que eran de la otra pieza. */
  function elegirHueco(hueco: string, aMano = false): void {
    if (buscando || (resultado && !aMano) || hueco === huecoElegido) return;
    // Antes de leer los huecos se guarda: `actualizar` la respeta si existe.
    if (huecosLista.length && !huecosLista.some((h) => h.hueco === hueco)) return;
    huecoElegido = hueco;
    if (!huecosLista.length) return;
    resultado = null;
    salida.innerHTML = '';
    menuAbierto = false;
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

  return { actualizar, elegirHueco, comparar };
}
