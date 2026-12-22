// «Buscar mejora» en Upgrade: eliges un hueco de la build y sale lo del trade que más la sube, calculado con PoB2.
import type { HuecoMejora, OpcionesMejora } from '../buscar-mejora';
import { LOCAL, tx } from '../i18n';
import { traducirHueco } from '../mejora';
import type { Divisas } from '../ninja';
import {
  esOrdenOfertas, type MejoraOferta, type OrdenOfertas, type Prioridad, puntosMejora, selectorOrdenHtml,
} from '../ofertas-mejora';
import type { Oferta, ResultadoTrade } from '../trade';
import { tablaOfertasHtml } from './trade-vista';

export type FaseMejora = 'pesos' | 'trade' | 'ofertas';

export interface ResultadoMejora {
  busqueda: ResultadoTrade;
  mejoras: MejoraOferta[];
  /** Los mods que más suben la build en ese hueco, de más a menos. */
  principales: string[];
}

export interface OpcionesBuscarMejora {
  /** Huecos de la build elegida; null si no hay PoB2 o build. */
  huecos: () => Promise<HuecoMejora[] | null>;
  buscar: (o: OpcionesMejora, alAvanzar: (fase: FaseMejora) => void) => Promise<ResultadoMejora>;
  divisas: () => Divisas | undefined;
  abrirEnlace: (url: string) => void;
  /** Lleva la oferta al planificador de Craft. */
  craftear: (o: Oferta) => void;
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
  if (!ofertas.length) return `${principales}<p class="rec-nota">${tx`No hay nada a ese precio que mejore lo que llevas. Prueba con un precio más alto.`} ${web}</p>`;
  const mejoran = r.mejoras.filter((m) => m && puntosMejora(m, prioridad) > 0).length;
  // Todas se comparan con la misma pieza: la del hueco elegido.
  const puesta = r.mejoras.find((m) => m);
  return `${principales}
    <p class="rec-nota"><strong>${tx`${mejoran} de ${ofertas.length} ofertas mejoran tu build.`}</strong> ${tx`El trade tiene ${total.toLocaleString(LOCAL)} parecidas ·`} ${web}</p>
    ${selectorOrdenHtml(orden, 'listo', 'data-orden-ofertas')}
    ${tablaOfertasHtml({
      ofertas, orden, prioridad, mejoras: r.mejoras, divisas, whisperCopiado, buscados: [],
      misMods: puesta?.modsActual ?? [], nMios: puesta?.nImplicitosActual, tituloFaltan: tx('Pierdes de lo equipado'),
    })}`;
}

export function crearBuscarMejora(raiz: HTMLElement, op: OpcionesBuscarMejora) {
  const pref = leerPreferencias();
  let orden: OrdenOfertas = 'mejora';
  let resultado: { r: ResultadoMejora; prioridad: Prioridad } | null = null;
  let whisperCopiado: number | null = null;
  let buscando = false;
  let seqHuecos = 0;

  raiz.hidden = true;
  raiz.innerHTML = `<div class="panel-title">${tx`Buscar mejora en el trade`}</div>
    <p class="rec-nota">${tx`Elige qué pieza quieres cambiar. PoB2 calcula qué mods suben más tu build, se buscan en el trade y se calcula cada oferta. En las armas se busca el mismo tipo que llevas.`}</p>
    <form class="rec-filtros">
      <label>${tx`Pieza`} <select name="hueco"></select></label>
      <label>${tx`Busco`} <select name="prioridad">${PRIORIDADES.map(([id, t]) => `<option value="${id}">${t}</option>`).join('')}</select></label>
      <label>${tx`Precio máximo`} <input type="number" name="maximo" min="0" step="any" placeholder="${tx`Sin límite`}"></label>
      <select name="divisa" aria-label="${tx`Divisa`}"><option value="divine">Divine Orb</option><option value="exalted">Exalted Orb</option></select>
      <button type="submit" class="btn btn-sm">${tx`Buscar mejora`}</button>
    </form><div data-bm="salida" aria-live="polite"></div>`;
  const campo = <T extends HTMLElement = HTMLSelectElement>(n: string) => raiz.querySelector<T>(`[name="${n}"]`)!;
  const maximo = campo<HTMLInputElement>('maximo');
  const boton = raiz.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const salida = raiz.querySelector<HTMLElement>('[data-bm="salida"]')!;
  campo('prioridad').value = pref.prioridad;
  campo('divisa').value = pref.divisa;
  maximo.value = pref.maximo;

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
    raiz.hidden = !huecos?.length;
    const lista = campo('hueco');
    const elegido = lista.value;
    lista.innerHTML = (huecos ?? []).map((h) => `<option value="${esc(h.hueco)}">${esc(traducirHueco(h.hueco))}: ${esc(h.actual ?? tx('vacío'))}</option>`).join('');
    if (huecos?.some((h) => h.hueco === elegido)) lista.value = elegido;
    if (!buscando) {
      resultado = null; // era de la build anterior
      salida.innerHTML = '';
    }
  }

  async function buscar(): Promise<void> {
    if (buscando || !campo('hueco').value) return;
    const prioridad = campo('prioridad').value as Prioridad;
    const divisa = campo('divisa').value as 'divine' | 'exalted';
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
        { hueco: campo('hueco').value, prioridad, ...(cantidad > 0 ? { precioMaximo: { cantidad, divisa } } : {}) },
        (fase) => avisar(FASES[fase], true),
      );
      if (deBuild === seqHuecos) resultado = { r, prioridad };
      else avisar(tx('La build ha cambiado mientras se buscaba: vuelve a buscar.'));
      pintar();
    } catch (e) {
      avisar(e instanceof Error ? e.message : String(e));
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
    if (!(el instanceof Element) || !resultado) return;
    const url = el.closest('[data-bm-url]')?.getAttribute('data-bm-url');
    if (url) return op.abrirEnlace(url);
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

  return { actualizar };
}
