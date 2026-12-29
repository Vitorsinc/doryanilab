// Ventana de etiquetas flotantes: dibuja el valor de cada fila del libro de Runeshape encima del juego.
// No recibe clics (el núcleo avisa cuando se pulsa el ojo del stash) ni consulta precios: recibe los textos ya calculados desde el overlay. De la red solo carga los iconos de divisa.
import './etiquetas.css';
import './boton-trade.css';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { divisaDeTexto, posicionarEtiqueta, type EtiquetaRune, type PayloadEtiquetas } from './etiquetas-pos';
import { iniciarFuente } from './fuentes';
import { ICO_BALANZA } from './ico-balanza';
import { precioHtml, restaurarSigla } from './precio-html';
import { alternarPreciosOcultos, leerPreciosOcultos } from './precios-ocultos';

iniciarFuente();
const esTauri = '__TAURI_INTERNALS__' in window;
const contenedor = document.getElementById('etiquetas');
let ultimoPayload: PayloadEtiquetas | null = null;
let tapados = new Set<string>();
let ocultos = leerPreciosOcultos();
let botonEncima: string | null = null;

const FORMA_OJO = '<path d="M1 7C4 2.5 8 1 12 1s8 1.5 11 6c-3 4.5-7 6-11 6S4 11.5 1 7Z"/><circle cx="12" cy="7" r="2.6"/>';
/** Párpado bajado, con pestañas. */
const FORMA_OJO_CERRADO = '<path d="M1 4c3 4.5 7 6 11 6s8-1.5 11-6M4.5 7.5 2.5 10.2M9 9.7 8 13M15 9.7 16 13M19.5 7.5l2 2.7"/>';

const ojoSvg = (cerrado: boolean): string =>
  `<svg viewBox="0 0 24 14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${cerrado ? FORMA_OJO_CERRADO : FORMA_OJO}</svg>`;

const pestanaConOjo = (): string | undefined => ultimoPayload?.etiquetas.find((e) => e.ojo)?.ojo;

/** Enseña u oculta los precios de la pestaña y deja su ojo abierto o cerrado. El total se ve siempre. */
function aplicarOjo(): void {
  const pestana = pestanaConOjo();
  const cerrado = pestana !== undefined && ocultos.has(pestana);
  contenedor?.classList.toggle('sin-precios', cerrado);
  const boton = contenedor?.querySelector<HTMLElement>('.ojo');
  if (!boton) return;
  boton.innerHTML = ojoSvg(cerrado);
  boton.classList.toggle('cerrado', cerrado);
}

function textoVisible(e: EtiquetaRune): string {
  if (e.estado === 'cargando') return '…';
  return e.texto || '?';
}

function limpiar(): void {
  ultimoPayload = null;
  tapados = new Set();
  botonEncima = null;
  contenedor?.replaceChildren();
  contenedor?.classList.remove('sin-precios', 'raton-en-ojo');
}

function pintar(payload: PayloadEtiquetas): void {
  if (!contenedor) return;
  ultimoPayload = payload;
  const dpr = window.devicePixelRatio || 1;
  const anchoVentanaCss = payload.ancho > 0 ? payload.ancho / dpr : window.innerWidth;
  const altoVentanaCss = payload.alto > 0 ? payload.alto / dpr : window.innerHeight;
  const fragmento = document.createDocumentFragment();

  for (const e of payload.etiquetas) {
    const texto = textoVisible(e);
    const pos = posicionarEtiqueta({ ...e, texto }, dpr, anchoVentanaCss, altoVentanaCss);
    const div = document.createElement('div');
    const clases = ['etiqueta'];
    if (e.estado !== 'ok') clases.push(e.estado);
    if (e.estado === 'ok') {
      const divisa = divisaDeTexto(texto);
      if (divisa) clases.push(`divisa-${divisa}`);
    }
    if (e.mejor) clases.push('mejor');
    if (pos.centrado) clases.push('celda');
    if (pos.libro) clases.push('libro');
    div.className = clases.join(' ');
    if (e.estado === 'consultar') {
      div.innerHTML = ICO_BALANZA;
      if (e.hueco && botonEncima === e.hueco) div.classList.add('encima');
    } else {
      div.innerHTML = precioHtml(texto, (nombre) => payload.monedas?.[nombre]);
    }
    if (e.ojo) {
      div.classList.add('con-ojo');
      const boton = document.createElement('span');
      boton.className = 'ojo';
      div.append(boton);
    }
    if (e.hueco) {
      div.dataset.hueco = e.hueco;
      div.classList.toggle('tapada', tapados.has(e.hueco));
    }
    div.style.left = `${pos.left}px`;
    div.style.top = `${pos.top}px`;
    div.style.fontSize = `${pos.fontSize}px`;
    div.style.minHeight = `${pos.alturaMinima}px`;
    if (pos.ancho !== undefined) div.style.width = `${pos.ancho}px`;
    if (pos.libro || pos.centrado) div.dataset.fuenteBase = String(pos.fontSize);
    fragmento.appendChild(div);
  }

  contenedor.replaceChildren(fragmento);
  ajustarAnchos();
  aplicarOjo();
  avisarDondeEstan();
}

/** Ajusta la fuente en el DOM cuando una etiqueta del libro o de celda desborda su ancho disponible. */
function ajustarAnchos(): void {
  if (!contenedor) return;
  for (const el of contenedor.querySelectorAll<HTMLElement>('.etiqueta.libro:not(.consultar), .etiqueta.celda')) {
    const base = Number(el.dataset.fuenteBase);
    if (!Number.isFinite(base) || base <= 0) continue;
    el.style.fontSize = `${base}px`;
    if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth) {
      el.style.fontSize = `${Math.max(7.5, base * (el.clientWidth / el.scrollWidth) * 0.96)}px`;
    }
  }
}

/** El núcleo necesita saber qué píxeles son nuestros precios, para no tomarlos por un tooltip, y de qué objeto es cada uno. */
function avisarDondeEstan(): void {
  if (!esTauri || !contenedor || !ultimoPayload) return;
  const dpr = window.devicePixelRatio || 1;
  const caja = (c: DOMRect) => [Math.floor(c.left * dpr), Math.floor(c.top * dpr), Math.ceil(c.width * dpr) + 1, Math.ceil(c.height * dpr) + 1];
  const pintadas = ultimoPayload.etiquetas.flatMap((e, i) => {
    const c = contenedor.children[i]?.getBoundingClientRect();
    if (!e.hueco || !c) return [];
    return [{
      hueco: e.hueco,
      etiqueta: caja(c),
      objeto: [e.x, e.y, e.ancho, e.alto].map(Math.round),
    }];
  });
  const boton = contenedor.querySelector('.ojo')?.getBoundingClientRect();
  const botones = [...contenedor.querySelectorAll<HTMLElement>('.etiqueta.consultar[data-hueco]:not(.tapada)')].map((el) => ({
    hueco: el.dataset.hueco!,
    zona: caja(el.getBoundingClientRect()),
  }));
  void invoke('etiquetas_pintadas', { pintadas, ojo: boton ? caja(boton) : null, botones }).catch(() => {});
}

// Al llegar la fuente o el icono de una divisa cambia el ancho.
document.fonts.addEventListener('loadingdone', () => {
  ajustarAnchos();
  avisarDondeEstan();
});
document.addEventListener('load', () => {
  ajustarAnchos();
  avisarDondeEstan();
}, true);

// Si el icono de una divisa no carga, vuelve la sigla. El error de una imagen no burbujea: hay que capturarlo.
document.addEventListener('error', (ev) => {
  if (ev.target instanceof HTMLImageElement) {
    restaurarSigla(ev.target);
    ajustarAnchos();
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
    avisarDondeEstan();
  });
  await listen<string | null>('boton-etiqueta-raton', (ev) => {
    botonEncima = ev.payload;
    for (const div of contenedor?.querySelectorAll<HTMLElement>('.etiqueta.consultar[data-hueco]') ?? []) {
      div.classList.toggle('encima', div.dataset.hueco === botonEncima);
    }
  });
  await listen('ojo-pulsado', () => {
    const pestana = pestanaConOjo();
    if (!pestana) return;
    ocultos = alternarPreciosOcultos(pestana);
    aplicarOjo();
  });
  await listen<boolean>('ojo-raton', (ev) => contenedor?.classList.toggle('raton-en-ojo', ev.payload));
  await listen('etiquetas-ocultas', () => {
    limpiar();
  });
  window.addEventListener('storage', (ev) => {
    if (ev.key === 'ajustes' && ultimoPayload) pintar(ultimoPayload);
  });
}

void arrancar();
