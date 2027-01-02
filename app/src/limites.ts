// Campos mín/máx de los filtros del trade, iguales en el overlay y en la ventana principal:
// se escriben (con el valor ya seleccionado), o se cambian con ▴▾, las flechas o la rueda.
import { PCT, tx } from './i18n';
import { type Filtro, parsearLimite, rangoInvalido } from './trade';
import { valorMod } from './item';

/** Opciones de «Margen de los mods»: cuánto por debajo del valor del item empieza la búsqueda. Sin margen, «0 %», no «−0 %». */
export function opcionesMargen(actual?: number): string {
  return [0, 0.05, 0.1, 0.2, 0.3].map((t) =>
    `<option value="${t}"${t === actual ? ' selected' : ''}>${t ? '−' : ''}${Math.round(t * 100)}${PCT}</option>`).join('');
}

/** Campos mínimo y máximo de un filtro; vacío = sin límite. `prefijo`: atributo con el índice (data-min o data-trade-min). */
export function limitesHtml(f: Filtro, i: number, prefijo: 'data-' | 'data-trade-' = 'data-'): string {
  const mal = rangoInvalido(f);
  const v = valorMod(f.mod);
  const base = (v !== undefined && (f.invertido || (f.minBase !== undefined && f.minBase < 0 && v > 0)) ? -v : v) ?? f.min ?? 0;
  const campo = (cual: 'min' | 'max', valor: number | undefined) => {
    const clases = `${cual === 'min' ? 'min' : 'min max'}${mal ? ' invalido' : ''}${cual === 'min' && f.editado ? ' editado' : ''}`;
    const ayuda = cual === 'min' && f.editado ? tx(' title="Editado a mano: el modo Rápido/Amplio no lo cambia"') : '';
    const nombre = cual === 'min' ? tx('Mínimo') : tx('Máximo');
    return `<span class="campo-lim"><input class="${clases}"${ayuda} ${prefijo}${cual}="${i}" data-base="${base}" placeholder="${cual === 'min' ? tx('mín') : tx('máx')}" aria-label="${nombre}" inputmode="decimal" autocomplete="off" value="${valor ?? ''}"><span class="pasos"><button type="button" data-paso="1" tabindex="-1" aria-label="${tx`Subir ${nombre.toLowerCase()}`}">▲</button><button type="button" data-paso="-1" tabindex="-1" aria-label="${tx`Bajar ${nombre.toLowerCase()}`}">▼</button></span></span>`;
  };
  return `<span class="limites"${mal ? tx(' title="El mínimo supera al máximo: se intercambian al buscar"') : ''}>${campo('min', f.min)}<span class="guion">–</span>${campo('max', f.max)}</span>`;
}

/**
 * Valor tras un paso arriba (1) o abajo (-1): de 0,1 en 0,1 si el valor tiene decimales y es menor que 10, de 1 en 1
 * en general y de 5 en 5 desde 100. `grande` (Mayús) da diez pasos. Un campo vacío empieza en el valor del item.
 */
export function pasoLimite(texto: string, base: number, sentido: 1 | -1, grande = false): number {
  const actual = parsearLimite(texto);
  if (actual === undefined) return base;
  const abs = Math.abs(actual);
  const paso = abs < 10 && !(Number.isInteger(actual) && Number.isInteger(base)) ? 0.1 : abs >= 100 ? 5 : 1;
  const nuevo = Number((actual + sentido * paso * (grande ? 10 : 1)).toFixed(2));
  // Un valor positivo no baja de 0 en mods positivos: casi ningún mod pasa de positivo a negativo.
  return actual >= 0 && base >= 0 && nuevo < 0 ? 0 : nuevo;
}

/**
 * Para repintar sin quitarle el cursor a quien escribe: se llama antes y devuelve lo que hay que llamar después.
 * `clave`: lo que se está viendo; si al terminar es otra cosa, no se restaura nada.
 */
export function conservarCampo(clave: () => string | undefined): () => void {
  const campo = document.activeElement;
  if (!esCampo(campo)) return () => {};
  const atributo = campo.dataset.tradeMin !== undefined ? 'data-trade-min' : 'data-trade-max';
  const [sel, valor, antes, desde, hasta] = [`[${atributo}="${campo.getAttribute(atributo)}"]`, campo.value, clave(), campo.selectionStart, campo.selectionEnd];
  return () => {
    if (campo.isConnected || clave() !== antes) return;
    const nuevo = document.querySelector<HTMLInputElement>(sel);
    if (!nuevo) return;
    nuevo.focus({ preventScroll: true });
    nuevo.value = valor;
    nuevo.setSelectionRange(desde, hasta);
  };
}

const esCampo = (el: EventTarget | null): el is HTMLInputElement => el instanceof HTMLInputElement && !!el.closest('.campo-lim');

const SIN_TEXTO = ['button', 'checkbox', 'color', 'file', 'radio', 'range', 'reset', 'submit'];

/** Si en el elemento se escribe con el teclado: cualquier campo de texto o número, no solo los mín/máx. */
export function seEscribe(el: unknown): boolean {
  const e = el as { tagName?: string; type?: string } | null;
  return e?.tagName === 'TEXTAREA' || (e?.tagName === 'INPUT' && !SIN_TEXTO.includes(e.type ?? 'text'));
}

/**
 * Da vida a los campos de `raiz` (delegado: vale aunque se repinte). Los cambios salen como el `change` normal del input.
 * `teclado`: en el overlay, pide el teclado al entrar en cualquier campo de escribir y lo devuelve al juego al salir.
 */
export function iniciarLimites(raiz: HTMLElement, teclado?: (activo: boolean) => Promise<unknown>): void {
  const mover = (campo: HTMLInputElement, sentido: 1 | -1, grande: boolean) => {
    campo.value = String(pasoLimite(campo.value, Number(campo.dataset.base) || 0, sentido, grande));
    campo.dispatchEvent(new Event('change', { bubbles: true }));
  };

  // Los botones no quitan el foco al campo (ni el teclado al juego).
  raiz.addEventListener('mousedown', (e) => {
    if (e.target instanceof Element && e.target.closest('[data-paso]')) e.preventDefault();
  });
  raiz.addEventListener('click', (e) => {
    const boton = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-paso]') : null;
    const campo = boton?.closest('.campo-lim')?.querySelector('input');
    if (boton && campo) mover(campo, boton.dataset.paso === '1' ? 1 : -1, e.shiftKey);
  });
  raiz.addEventListener('keydown', (e) => {
    if (!esCampo(e.target)) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      mover(e.target, e.key === 'ArrowUp' ? 1 : -1, e.shiftKey);
    } else if (e.key === 'Enter') {
      e.target.blur(); // aplica el valor (change) y, en el overlay, devuelve el teclado al juego
    }
  });
  // La rueda cambia el número con solo tener el ratón encima. Si se venía desplazando la lista y un campo
  // pasa por debajo del ratón, se sigue desplazando: así no se cambian valores sin querer.
  let ultimoDesplazamiento = -Infinity;
  raiz.addEventListener('wheel', (e) => {
    if (e.ctrlKey || !e.deltaY) return;
    const campo = e.target instanceof Element ? e.target.closest('.campo-lim')?.querySelector('input') : null;
    if (!campo || e.timeStamp - ultimoDesplazamiento < 250) {
      ultimoDesplazamiento = e.timeStamp;
      return;
    }
    e.preventDefault();
    mover(campo, e.deltaY < 0 ? 1 : -1, e.shiftKey);
  }, { passive: false });
  raiz.addEventListener('input', (e) => {
    if (!esCampo(e.target)) return;
    const limpio = e.target.value.replace(/[^\d.,+-]/g, '');
    if (limpio !== e.target.value) e.target.value = limpio;
  });

  // Un clic deja todo el valor seleccionado: se escribe encima sin borrar antes.
  let recien: HTMLInputElement | null = null;
  const pedirTeclado = (campo: HTMLInputElement) => {
    if (!teclado) return;
    const [desde, hasta] = [campo.selectionStart, campo.selectionEnd];
    void teclado(true).then(() => {
      // Al activarse la ventana el foco puede quedarse en la página y no en el campo.
      if (!campo.isConnected || document.activeElement === campo) return;
      campo.focus();
      if (desde !== null) campo.setSelectionRange(desde, hasta);
    }).catch(() => {});
  };
  raiz.addEventListener('focusin', (e) => {
    if (!esCampo(e.target)) return;
    recien = e.target;
    e.target.select();
  });
  raiz.addEventListener('mouseup', (e) => {
    const campo = e.target;
    if (!esCampo(campo)) return;
    if (campo === recien && campo.selectionStart === campo.selectionEnd) campo.select();
    recien = null;
    pedirTeclado(campo);
  });
  if (teclado) {
    // Los demás campos (buscador de mods, buscar en los mods de mapa…). Con `click` y no con `mouseup`: los botones
    // del buscador (▾, ×) le pasan el foco al campo en su propio clic.
    raiz.addEventListener('click', () => {
      const campo = document.activeElement;
      if (seEscribe(campo) && !esCampo(campo)) pedirTeclado(campo as HTMLInputElement);
    });
    raiz.addEventListener('focusout', (e) => {
      if (!seEscribe(e.target)) return;
      // Con un respiro: pasar de un campo a otro (Tab o clic) no suelta el teclado.
      setTimeout(() => {
        if (!seEscribe(document.activeElement) || !document.hasFocus()) void teclado(false).catch(() => {});
      }, 150);
    });
  }
}
