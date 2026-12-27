// Página del planificador del templo (templo.html), que la vista Templo carga en un marco: Temple Solver usa ids y estilos
// globales que chocarían con los de la ventana principal. Le pone los colores, la letra y el idioma de la app.
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/alegreya-sc/500.css';
import '@fontsource/alegreya-sc/700.css';
import '../fuentes.css';
import '../scroll.css';
import { iniciarDesplegables } from '../desplegables';
import { iniciarAyudas } from '../ayudas';
import { IDIOMA } from '../i18n';
import './templo.css';
import { iniciarCaptura } from './captura';
import { traducirSiempre } from './traducir';

const VARIABLES = [
  'bg-base', 'bg-panel', 'bg-control', 'bg-control-hover', 'bg-control-active', 'border-bronze', 'border-bronze-hover',
  'text-main', 'text-muted', 'text-strong', 'good', 'bad', 'warn', 'font-display', 'font-body',
  'omp-surface-top', 'omp-surface-bot', 'omp-sunken', 'omp-line-soft', 'omp-line-mid', 'omp-gold-accent', 'omp-gold-bright',
  't-accent-border', 't-btn-top', 't-btn-bot', 't-btn-text',
  'd-fondo', 'd-linea', 'd-linea-viva', 'd-texto', 'd-texto-vivo', 'd-tenue', 'd-marca', 'd-radio',
];

/** Copia los colores y la letra ya calculados de la ventana principal: vale para cualquier tema, también los nuevos. */
function copiarTema(origen: HTMLElement): void {
  const estilo = getComputedStyle(origen);
  const raiz = document.documentElement;
  for (const v of VARIABLES) raiz.style.setProperty(`--${v}`, estilo.getPropertyValue(`--${v}`));
  raiz.style.colorScheme = origen.dataset.modoTema === 'claro' ? 'light' : 'dark';
  raiz.dataset.modoTema = origen.dataset.modoTema ?? 'oscuro';
  raiz.dataset.fuente = origen.dataset.fuente ?? '';
}

if (window.parent !== window) {
  const principal = window.parent.document;
  copiarTema(principal.documentElement);
  new MutationObserver(() => copiarTema(principal.documentElement))
    .observe(principal.documentElement, { attributes: true, attributeFilter: ['data-tema', 'data-modo-tema', 'data-fuente'] });
  // Ctrl+K abre la paleta de la ventana principal también con el foco aquí dentro.
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return;
    e.preventDefault();
    window.parent.focus();
    principal.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
  });
}

document.documentElement.lang = IDIOMA;
if (IDIOMA === 'es') traducirSiempre(document.body);
iniciarDesplegables();
iniciarAyudas();

// Va como archivo aparte, sin empaquetar: es la copia sin modificar de public/templo.
const solver = document.createElement('script');
solver.type = 'module';
solver.src = import.meta.env.DEV ? `/templo/app.mjs?dev=${Date.now()}` : '/templo/app.mjs';
iniciarCaptura(new Promise((listo) => solver.addEventListener('load', listo, { once: true })));
document.body.append(solver);
