// Ventana de etiquetas flotantes: dibuja el valor de cada fila del libro de Runeshape encima del juego.
// No recibe clics ni consulta precios: recibe los textos ya calculados desde el overlay. De la red solo carga los iconos de divisa.
import './etiquetas.css';
import { listen } from '@tauri-apps/api/event';
import { posicionarEtiqueta, type EtiquetaRune, type PayloadEtiquetas } from './etiquetas-pos';
import { iniciarFuente } from './fuentes';
import { precioHtml, restaurarSigla } from './precio-html';

iniciarFuente();
const esTauri = '__TAURI_INTERNALS__' in window;
const contenedor = document.getElementById('etiquetas');
let ultimoPayload: PayloadEtiquetas | null = null;

function textoVisible(e: EtiquetaRune): string {
  if (e.estado === 'cargando') return '…';
  return e.texto || '?';
}

function limpiar(): void {
  ultimoPayload = null;
  contenedor?.replaceChildren();
}

function pintar(payload: PayloadEtiquetas): void {
  if (!contenedor) return;
  ultimoPayload = payload;
  const dpr = window.devicePixelRatio || 1;
  const anchoVentanaCss = payload.ancho > 0 ? payload.ancho / dpr : window.innerWidth;
  const fragmento = document.createDocumentFragment();

  for (const e of payload.etiquetas) {
    const texto = textoVisible(e);
    const pos = posicionarEtiqueta({ ...e, texto }, dpr, anchoVentanaCss);
    const div = document.createElement('div');
    const clases = ['etiqueta'];
    if (e.estado !== 'ok') clases.push(e.estado);
    if (e.mejor) clases.push('mejor');
    if (pos.centrado) clases.push('celda');
    div.className = clases.join(' ');
    div.innerHTML = precioHtml(texto, (nombre) => payload.monedas?.[nombre]);
    div.style.left = `${pos.left}px`;
    div.style.top = `${pos.top}px`;
    div.style.fontSize = `${pos.fontSize}px`;
    div.style.minHeight = `${pos.alturaMinima}px`;
    fragmento.appendChild(div);
  }

  contenedor.replaceChildren(fragmento);
}

// Si el icono de una divisa no carga, vuelve la sigla. El error de una imagen no burbujea: hay que capturarlo.
document.addEventListener('error', (ev) => {
  if (ev.target instanceof HTMLImageElement) restaurarSigla(ev.target);
}, true);

window.addEventListener('resize', () => {
  if (ultimoPayload) pintar(ultimoPayload);
});

async function arrancar(): Promise<void> {
  if (!esTauri) return;
  await listen<PayloadEtiquetas>('runeshape-etiquetas', (ev) => {
    pintar(ev.payload);
  });
  await listen('etiquetas-ocultas', () => {
    limpiar();
  });
}

void arrancar();
