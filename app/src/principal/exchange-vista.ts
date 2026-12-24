// «Compra al por mayor» en Price Check: ofertas del bulk item exchange ordenadas por lo que cuesta cada unidad.
import { ICO_BALANZA } from '../ico-balanza';
import { tx } from '../i18n';
import { abreviar, redondear } from '../ninja';
import { precioHtml } from '../precio-html';
import { haceCuanto } from '../trade';
import type { BusquedaExchange, EntradaExchange, ResultadoExchange } from '../trade-exchange';

export interface OpcionesExchange {
  entradas: () => Promise<EntradaExchange[]>;
  buscar: (b: BusquedaExchange) => Promise<ResultadoExchange>;
  formatear: (valor: number) => string;
  abrirEnlace: (url: string) => void;
}

const MAXIMO_OFERTAS = 20;
const PAGOS: Array<[string, string]> = [['exalted', 'Exalted Orb'], ['divine', 'Divine Orb'], ['chaos', 'Chaos Orb']];

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const norm = (s: string): string => s.toLowerCase().replace(/’/g, "'").trim();

export function resultadoExchangeHtml(r: ResultadoExchange, formatear: (v: number) => string): string {
  const web = `<button type="button" class="btn btn-sm btn-trade" data-ex="web">${ICO_BALANZA}${tx`Abrir en la web del trade`}</button>`;
  if (!r.ofertas.length) return `<p class="rec-nota">${tx`Nadie lo vende así ahora mismo.`}</p>${web}`;
  const filas = r.ofertas.slice(0, MAXIMO_OFERTAS).map((o) => `<tr>
    <td class="num"><strong>${o.unidad === undefined ? '—' : precioHtml(formatear(o.unidad))}</strong></td>
    <td class="num">${precioHtml(`${redondear(o.pago)} ${abreviar(o.divisa)}`)} → ${redondear(o.recibe)}</td>
    <td class="num">${redondear(o.existencias)}</td><td>${esc(o.vendedor)}</td><td class="c-muted">${esc(haceCuanto(o.indexado))}</td></tr>`).join('');
  return `<div class="table-wrap"><table class="poe-table"><thead><tr><th>${tx`Por unidad`}</th><th>${tx`Pagas → recibes`}</th>
    <th>${tx`Existencias`}</th><th>${tx`Vendedor`}</th><th>${tx`Antigüedad`}</th></tr></thead><tbody>${filas}</tbody></table></div>${web}`;
}

export function crearExchange(hueco: HTMLElement, op: OpcionesExchange) {
  let entradas: EntradaExchange[] = [];
  let resultado: ResultadoExchange | null = null;
  let buscando = false;

  hueco.innerHTML = `<div class="panel-title">${tx`Compra al por mayor`}</div>
    <p class="rec-nota">${tx`Ofertas del trade oficial, ordenadas por lo que cuesta cada unidad al cambio de poe.ninja.`}</p>
    <form class="rec-filtros">
      <input type="search" name="quiero" list="exchange-objetos" autocomplete="off" placeholder="${tx`Qué quieres comprar`}" aria-label="${tx`Qué quieres comprar`}">
      <datalist id="exchange-objetos"></datalist>
      <label>${tx`Pagas con`} <select name="pago"><option value="">${tx`Cualquiera`}</option>${PAGOS.map(([id, n]) => `<option value="${id}">${n}</option>`).join('')}</select></label>
      <label>${tx`Mínimo`} <input type="number" name="minimo" min="1" step="1"></label>
      <select name="estado" aria-label="${tx`Ofertas`}"><option value="online">${tx`En persona (conectado)`}</option><option value="securable">${tx`Compra inmediata`}</option><option value="any">${tx`Cualquiera`}</option></select>
      <button type="submit" class="btn btn-sm">${tx`Buscar ofertas`}</button>
    </form><div data-ex="salida" aria-live="polite"></div>`;
  const campo = (n: string) => hueco.querySelector<HTMLInputElement>(`[name="${n}"]`)!;
  const salida = hueco.querySelector<HTMLElement>('[data-ex="salida"]')!;
  const avisar = (texto: string) => { salida.innerHTML = `<p class="rec-nota">${esc(texto)}</p>`; };

  async function cargarEntradas(): Promise<void> {
    if (entradas.length) return;
    entradas = await op.entradas();
    hueco.querySelector('datalist')!.innerHTML = entradas.map((e) => `<option value="${esc(e.texto)}"></option>`).join('');
  }

  async function buscar(): Promise<void> {
    if (buscando) return;
    buscando = true;
    resultado = null;
    avisar(tx('Buscando…'));
    try {
      await cargarEntradas();
      const quiero = entradas.find((e) => norm(e.texto) === norm(campo('quiero').value));
      if (!quiero) return avisar(tx('Elige un objeto de la lista: solo lo apilable se vende al por mayor.'));
      const pago = (campo('pago').value ? [campo('pago').value] : PAGOS.map(([id]) => id)).filter((id) => id !== quiero.id);
      if (!pago.length) return avisar(tx('Elige otra divisa para pagar.'));
      const minimo = Math.floor(Number(campo('minimo').value));
      resultado = await op.buscar({ quiero: quiero.id, pago, estado: campo('estado').value as BusquedaExchange['estado'], ...(minimo > 0 ? { minimo } : {}) });
      salida.innerHTML = resultadoExchangeHtml(resultado, op.formatear);
    } catch (e) {
      avisar(e instanceof Error ? e.message : String(e));
    } finally {
      buscando = false;
    }
  }

  hueco.addEventListener('submit', (e) => {
    e.preventDefault();
    void buscar();
  });
  // La lista de objetos se pide al ir a escribir, no al abrir la app.
  campo('quiero').addEventListener('focus', () => void cargarEntradas().catch(() => {}));
  hueco.addEventListener('click', (e) => {
    if (resultado && (e.target as HTMLElement).closest('[data-ex="web"]')) op.abrirEnlace(resultado.enlace);
  });

  return {
    /** Material que falta para un crafteo. Busca, porque sale de una pulsación del usuario. */
    comprar(nombre: string, cantidad: number): void {
      if (buscando) return;
      campo('quiero').value = nombre;
      campo('minimo').value = String(cantidad);
      campo('pago').value = '';
      void buscar();
    },
    /** Item copiado: si es de los que se apilan, queda escrito. No busca. */
    proponer(nombre: string): void {
      if (campo('quiero') !== document.activeElement) campo('quiero').value = nombre;
    },
  };
}
