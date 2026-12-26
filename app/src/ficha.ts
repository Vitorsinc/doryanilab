// Ventana de la ficha de una oferta (el ojo), al lado del panel. Es una franja transparente del alto de la pantalla que
// no recibe el ratón: el overlay manda el HTML ya montado y aquí solo se coloca a la altura del panel.
import './estilo.css';
import './cabecera-item.css';
import './derivados.css';
import './propiedades.css';
import './mejora.css';
import './ofertas-mejora.css';
import './mods-tipo'; // los colores de los mods
import { listen } from '@tauri-apps/api/event';
import { aplicarArteRarezas } from './arte';
import { topeFicha } from './ficha-pos';
import { iniciarFuente } from './fuentes';
import { iniciarTema } from './temas';

const raiz = document.getElementById('ficha')!;
let y = 0;

aplicarArteRarezas();
iniciarTema();
iniciarFuente();

function colocar(): void {
  const el = raiz.firstElementChild;
  if (el instanceof HTMLElement) el.style.top = `${topeFicha(y, el.offsetHeight, window.innerHeight)}px`;
}

function pintar(html: string): void {
  if (!html) return raiz.replaceChildren();
  const el = document.createElement('div');
  el.className = 'tip-item';
  el.innerHTML = html;
  raiz.replaceChildren(el);
  colocar();
}

// La altura puede cambiar después: al cargar las fuentes, desplegar secciones o cambiar el tamaño de la ventana.
raiz.addEventListener('load', colocar, true);
raiz.addEventListener('toggle', colocar, true);
window.addEventListener('resize', colocar);

if ('__TAURI_INTERNALS__' in window) {
  void listen<string>('ficha-html', (e) => pintar(e.payload));
  void listen<number>('ficha-y', (e) => {
    y = e.payload;
    colocar();
  });
}
