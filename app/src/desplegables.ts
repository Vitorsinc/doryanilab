// Ancho de los desplegables según su contenido: caben todas sus opciones, no solo la elegida, y así no cambian de
// tamaño al elegir. El tope lo pone desplegables.css; lo que pase de ahí se recorta con «…».
import './desplegables.css';
import { tituloDe } from './ayudas';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Filas invisibles y sin alto con todas las opciones: ensanchan un desplegable propio hasta la más larga. */
export function medidaHtml(textos: readonly string[], conIcono = false): string {
  return `<span class="desp-medida${conIcono ? ' con-icono' : ''}" aria-hidden="true">${textos.map((t) => `<span>${esc(t)}</span>`).join('')}</span>`;
}

const lienzo = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');

function medirSelects(): void {
  const selects = document.querySelectorAll('select');
  if (!lienzo || !selects.length) return;
  for (const s of selects) {
    if (s.closest('.league-picker')) continue;
    lienzo.font = getComputedStyle(s).font;
    const ancho = Math.ceil(Math.max(0, ...Array.from(s.options, (o) => lienzo.measureText(o.label).width)));
    const valor = `${ancho}px`;
    if (s.style.getPropertyValue('--d-texto-ancho') !== valor) s.style.setProperty('--d-texto-ancho', valor);
  }
}

/** Si el texto elegido no cabe y sale con «…», se lee entero al pasar el ratón. */
function ponerTextoCompleto(e: Event): void {
  const caja = e.target instanceof Element ? e.target.closest<HTMLElement>('select, .desp-btn, .bm-desp-btn, .emu-desp-btn') : null;
  if (!caja || (tituloDe(caja) && !caja.dataset.recortado)) return;
  let texto = '';
  if (caja instanceof HTMLSelectElement) {
    const estilo = getComputedStyle(caja);
    if (lienzo) lienzo.font = estilo.font;
    const hueco = caja.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
    const elegido = caja.selectedOptions[0]?.label ?? '';
    if (lienzo && lienzo.measureText(elegido).width > hueco + 1) texto = elegido;
  } else {
    const t = caja.querySelector('.desp-txt, .bm-desp-texto, .emu-desp-texto');
    if (t && t.scrollWidth > t.clientWidth) texto = t.textContent ?? '';
  }
  // Solo si cambia: el title puede estar apartado mientras se señala (ayudas.ts).
  if (tituloDe(caja) !== texto) caja.title = texto;
  if (texto) caja.dataset.recortado = '1';
  else delete caja.dataset.recortado;
}

/** Mide los <select> ahora y cada vez que se pintan otros, cambian sus opciones o cambia la fuente. */
export function iniciarDesplegables(): void {
  medirSelects();
  document.addEventListener('pointerover', ponerTextoCompleto);
  new MutationObserver((cambios) => {
    const afecta = cambios.some((c) => c.target instanceof HTMLSelectElement
      || [...c.addedNodes].some((n) => n instanceof Element && (n.matches('select, option') || n.querySelector('select'))));
    if (afecta) medirSelects();
  }).observe(document.body, { childList: true, subtree: true });
  new MutationObserver(medirSelects).observe(document.documentElement, { attributes: true, attributeFilter: ['data-fuente'] });
  document.fonts.addEventListener('loadingdone', medirSelects);
}
