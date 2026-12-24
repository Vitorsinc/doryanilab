// Ventana de etiquetas flotantes: dibuja el valor de cada fila del libro de Runeshape encima del juego.
// No recibe clics ni consulta precios: recibe los textos ya calculados desde el overlay. De la red solo carga los iconos de divisa.
import './etiquetas.css';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { posicionarEtiqueta, type EtiquetaRune, type PayloadEtiquetas } from './etiquetas-pos';
import { iniciarFuente } from './fuentes';
import { precioHtml, restaurarSigla } from './precio-html';

iniciarFuente();
const esTauri = '__TAURI_INTERNALS__' in window;
const contenedor = document.getElementById('etiquetas');
let ultimoPayload: PayloadEtiquetas | null = null;
let tapados = new Set<string>();

function textoVisible(e: EtiquetaRune): string {
  if (e.estado === 'cargando') return '…';
  return e.texto || '?';
}

function limpiar(): void {
  ultimoPayload = null;
  tapados = new Set();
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
    if (e.hueco) {
      div.dataset.hueco = e.hueco;
      div.classList.toggle('tapada', tapados.has(e.hueco));
    }
    div.style.left = `${pos.left}px`;
    div.style.top = `${pos.top}px`;
    div.style.fontSize = `${pos.fontSize}px`;
    div.style.minHeight = `${pos.alturaMinima}px`;
    fragmento.appendChild(div);
  }

  contenedor.replaceChildren(fragmento);
  avisarDondeEstan();
}

/** El núcleo necesita saber qué píxeles son nuestros precios, para no tomarlos por un tooltip, y de qué objeto es cada uno. */
function avisarDondeEstan(): void {
  if (!esTauri || !contenedor || !ultimoPayload) return;
  const dpr = window.devicePixelRatio || 1;
  const pintadas = ultimoPayload.etiquetas.flatMap((e, i) => {
    const c = contenedor.children[i]?.getBoundingClientRect();
    if (!e.hueco || !c) return [];
    return [{
      hueco: e.hueco,
      etiqueta: [Math.floor(c.left * dpr), Math.floor(c.top * dpr), Math.ceil(c.width * dpr) + 1, Math.ceil(c.height * dpr) + 1],
      objeto: [e.x, e.y, e.ancho, e.alto].map(Math.round),
    }];
  });
  void invoke('etiquetas_pintadas', { pintadas }).catch(() => {});
}

// Al llegar la fuente o el icono de una divisa cambia el ancho.
document.fonts.addEventListener('loadingdone', avisarDondeEstan);
document.addEventListener('load', avisarDondeEstan, true);

// Si el icono de una divisa no carga, vuelve la sigla. El error de una imagen no burbujea: hay que capturarlo.
document.addEventListener('error', (ev) => {
  if (ev.target instanceof HTMLImageElement) {
    restaurarSigla(ev.target);
    avisarDondeEstan();
  }
}, true);

window.addEventListener('resize', () => {
  if (ultimoPayload) pintar(ultimoPayload);
});

async function arrancar(): Promise<void> {
  if (!esTauri) return;
  await listen<PayloadEtiquetas>('runeshape-etiquetas', (ev) => {
    pintar(ev.payload);
  });
  await listen<string[]>('etiquetas-tapadas', (ev) => {
    tapados = new Set(ev.payload);
    for (const div of contenedor?.querySelectorAll<HTMLElement>('[data-hueco]') ?? []) div.classList.toggle('tapada', tapados.has(div.dataset.hueco!));
  });
  await listen('etiquetas-ocultas', () => {
    limpiar();
  });
}

void arrancar();
