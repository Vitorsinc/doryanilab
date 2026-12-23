// «Buscar mejora» en Upgrade: eliges un hueco de la build y sale lo del trade que más la sube, calculado con PoB2.
import { medidaHtml } from '../desplegables';
import './buscar-mejora-vista.css';
import type { HuecoMejora, OpcionesMejora } from '../buscar-mejora';
import { iconoBase } from '../iconos-bases';
import { LOCAL, tx } from '../i18n';
import { traducirHueco } from '../mejora';
import type { Divisas } from '../ninja';
import {
  esOrdenOfertas, type MejoraOferta, type OrdenOfertas, type Prioridad, puntosMejora, selectorOrdenHtml,
} from '../ofertas-mejora';
import type { Oferta, ResultadoTrade } from '../trade';
import { desplegableHtml, iconosDivisaHtml, tablaOfertasHtml } from './trade-vista';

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
}

export interface OpcionesBuscarMejora {
  /** Huecos de la build elegida; null si no hay PoB2 o build. */
  huecos: () => Promise<HuecoMejora[] | null>;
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

const DIVISAS: Array<[Preferencias['divisa'], string, string]> = [
  ['divine', 'Divine Orb', 'Divine Orb'],
  ['exalted', 'Exalted Orb', 'Exalted Orb'],
];

const CLAVE = 'onmypath.buscarMejora';
interface Preferencias { prioridad: Prioridad; maximo: string; divisa: 'divine' | 'exalted' }

function leerPreferencias(): Preferencias {
  const p: Preferencias = { prioridad: 'equilibrado', maximo: '1', divisa: 'divine' };
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Preferencias>;
    if (PRIORIDADES.some(([id]) => id === g.prioridad)) p.prioridad = g.prioridad!;
    if (typeof g.maximo === 'string') p.maximo = g.maximo;
    if (g.divisa === 'exalted') p.divisa = 'exalted';
  } catch {
    /* preferencias por defecto */
  }
  return p;
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function resultadoMejoraHtml(
  r: ResultadoMejora, orden: OrdenOfertas, prioridad: Prioridad, divisas: Divisas | undefined, whisperCopiado: number | null,
): string {
  const { ofertas, total, enlace } = r.busqueda;
  const web = `<a class="ninja-link" data-bm-url="${esc(enlace)}">${tx`abrir en el trade`}</a>`;
  const principales = r.principales.length
    ? `<p class="rec-nota">${tx`Lo que más sube tu build aquí:`} ${r.principales.map(esc).join(' · ')}</p>`
    : '';
  const notaSesion = r.sesionCaducada
    ? `<p class="rec-nota">${tx`Tu POESESSID ha caducado o no es válido, así que la búsqueda es aproximada. Pega uno nuevo en Ajustes › Inicio y privacidad.`}</p>`
    : r.sinPonderar
    ? `<p class="rec-nota">${tx`Búsqueda aproximada sin sesión: añade tu POESESSID en Ajustes › Inicio y privacidad para usar los pesos exactos de PoB2.`}</p>`
    : '';
  if (!ofertas.length) return `${principales}${notaSesion}<p class="rec-nota">${r.conPrecio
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
  let menuAbierto = false;
  let divisa = pref.divisa;
  let divisaAbierta = false;

  raiz.hidden = true;
  raiz.innerHTML = `<form class="rec-filtros">
      <div class="desp">
        <span class="desp-etq">${tx`Pieza`}</span>
        <div class="bm-desp" data-bm="desp"></div>
      </div>
      <label class="desp"><span class="desp-etq">${tx`Busco`}</span><select name="prioridad">${PRIORIDADES.map(([id, t]) => `<option value="${id}">${t}</option>`).join('')}</select></label>
      <label class="desp"><span class="desp-etq">${tx`Precio máximo`}</span><input type="number" name="maximo" min="0" step="any" placeholder="${tx`Sin límite`}"></label>
      <div data-bm="divisa"></div>
      <button type="submit" class="btn-primary">${tx`Buscar mejora`}</button>
    </form><div data-bm="salida" aria-live="polite"></div>`;
  const campo = <T extends HTMLElement = HTMLSelectElement>(n: string) => raiz.querySelector<T>(`[name="${n}"]`)!;
  const cajaDesp = raiz.querySelector<HTMLElement>('[data-bm="desp"]')!;
  const maximo = campo<HTMLInputElement>('maximo');
  const boton = raiz.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const salida = raiz.querySelector<HTMLElement>('[data-bm="salida"]')!;
  campo('prioridad').value = pref.prioridad;
  maximo.value = pref.maximo;

  const cajaDivisa = raiz.querySelector<HTMLElement>('[data-bm="divisa"]')!;
  const pintarDivisa = () => {
    cajaDivisa.innerHTML = desplegableHtml('divisa', tx('Divisa'), DIVISAS, divisa, divisaAbierta ? 'divisa' : null, iconosDivisaHtml);
  };
  const cerrarDivisa = () => {
    if (!divisaAbierta) return;
    divisaAbierta = false;
    pintarDivisa();
  };
  pintarDivisa();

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
        <span class="bm-desp-texto">${esc(actual ? etiquetaHueco(actual) : '')}</span>
        <span class="bm-desp-flecha" aria-hidden="true">${menuAbierto ? '˄' : '˅'}</span>
      </button>${medidaHtml(huecosLista.map(etiquetaHueco), true)}${menuHtml}`;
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
      localStorage.setItem(CLAVE, JSON.stringify({ prioridad, divisa, maximo: maximo.value } satisfies Preferencias));
    } catch {
      /* sin almacenamiento */
    }
    const cantidad = Number(maximo.value);
    const deBuild = seqHuecos;
    buscando = boton.disabled = true;
    resultado = null;
    whisperCopiado = null;
    try {
      const r = await op.buscar(
        { hueco: huecoElegido, prioridad, ...(cantidad > 0 ? { precioMaximo: { cantidad, divisa } } : {}) },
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
  raiz.addEventListener('click', (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;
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
    if (moneda === 'divine' || moneda === 'exalted') {
      e.stopPropagation();
      divisa = moneda;
      divisaAbierta = false;
      pintarDivisa();
      return;
    }
    const elegido = el.closest('[data-bm-hueco]')?.getAttribute('data-bm-hueco');
    if (elegido) {
      e.stopPropagation();
      huecoElegido = elegido;
      menuAbierto = false;
      pintarSelectorHuecos();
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

  return { actualizar };
}
