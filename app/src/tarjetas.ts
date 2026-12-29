// Ventana de tarjetas de compraventa sobre el juego. Las crea lo que chat.rs lee en Client.txt; al chat solo se envía
// algo cuando el usuario pulsa un botón, y cada botón envía una única línea.
// Debajo van los avisos de favoritos en su precio objetivo, que manda la ventana principal.
import './estilo.css';
import './precio-html.css';
import './tarjetas.css';
import { iniciarAyudas } from './ayudas';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { CLAVE_CHAT, enviarChat, leerChat } from './chat-ajustes';
import { CLAVE_AVISO_JUEGO, avisoEnJuego, type AvisosFavoritos } from './favoritos';
import { iniciarFuente } from './fuentes';
import { seguirIdioma, tx } from './i18n';
import { cargarIconos, iconosCargados } from './iconos';
import { restaurarSigla } from './precio-html';
import { peticion } from './red';
import { iniciarTema } from './temas';
import { envejecerAvisos, favoritosHtml, ponerAvisos, tarjetaHtml, type AvisoVisible, type EstadoTarjeta } from './tarjetas-vista';
import { aplicarEvento, cierraTrato, lineaDe, quitarCaducados, type Accion, type EventoChat, type Trato } from './whispers';

const esTauri = '__TAURI_INTERNALS__' in window;
const raiz = document.getElementById('tarjetas')!;
const EJEMPLO_MS = 60_000;
const PASO_AVISOS_MS = 1000;

let ajustes = leerChat();
let tratos: Trato[] = [];
let favoritos: AvisoVisible[] = [];
/** Ids de las tarjetas de ejemplo: sus botones no envían nada. */
const ejemplos = new Set<number>();
const estados = new Map<number, { hechas: Set<Accion | 'respuesta'>; abierta: boolean; aviso?: string }>();

const estadoDe = (id: number) => {
  let e = estados.get(id);
  if (!e) estados.set(id, (e = { hechas: new Set(), abierta: false }));
  return e;
};

function pintar(): void {
  const ahora = Date.now();
  const titulo = tratos.length ? `${tx`Ofertas`} · ${tratos.length}` : `${tx`Favoritos`} · ${favoritos.length}`;
  raiz.innerHTML = tratos.length || favoritos.length
    ? `<header class="tj-barra" data-arrastrar title="${tx`Arrastra para mover`}"><span>${titulo}</span>
        <button type="button" data-cerrar-todas title="${tx`Quitar todas`}" aria-label="${tx`Quitar todas`}">✕</button></header>
      ${tratos.map((t) => tarjetaHtml(t, ahora, ajustes.respuestas, iconosCargados(), estadoDe(t.id) as EstadoTarjeta)).join('')}${favoritosHtml(favoritos)}`
    : '';
}

function cambiar(nuevos: Trato[]): void {
  tratos = nuevos;
  for (const id of estados.keys()) {
    if (!tratos.some((t) => t.id === id)) {
      estados.delete(id);
      ejemplos.delete(id);
    }
  }
  pintar();
}

const quitar = (id: number) => cambiar(tratos.filter((t) => t.id !== id));

function avisar(id: number, texto: string): void {
  estadoDe(id).aviso = texto;
  pintar();
  setTimeout(() => {
    const e = estados.get(id);
    if (e?.aviso !== texto) return;
    delete e.aviso;
    pintar();
  }, 4000);
}

async function enviar(t: Trato, linea: string, accion: Accion | 'respuesta'): Promise<void> {
  if (ejemplos.has(t.id) || !esTauri) return avisar(t.id, tx`Ejemplo: enviaría «${linea}»`);
  try {
    await invoke('chat_enviar', { linea });
  } catch (e) {
    return avisar(t.id, String(e));
  }
  if (accion !== 'respuesta' && cierraTrato(accion)) return quitar(t.id);
  const e = estadoDe(t.id);
  e.hechas.add(accion);
  e.abierta = false;
  pintar();
}

raiz.addEventListener('click', (ev) => {
  const el = ev.target as Element;
  if (el.closest('[data-cerrar-todas]')) {
    favoritos = [];
    return cambiar([]);
  }
  const favorito = el.closest<HTMLElement>('[data-cerrar-favorito]')?.dataset.cerrarFavorito;
  if (favorito !== undefined) {
    favoritos = favoritos.filter((_, i) => i !== Number(favorito));
    return pintar();
  }
  const id = Number(el.closest<HTMLElement>('[data-trato]')?.dataset.trato);
  const t = tratos.find((x) => x.id === id);
  if (!t) return;
  if (el.closest('[data-cerrar]')) return quitar(id);
  const respuesta = el.closest<HTMLElement>('[data-respuesta]')?.dataset.respuesta;
  if (respuesta !== undefined) {
    const texto = ajustes.respuestas[Number(respuesta)];
    if (texto) void enviar(t, `@${t.jugador} ${texto}`, 'respuesta');
    return;
  }
  const accion = el.closest<HTMLElement>('[data-accion]')?.dataset.accion as Accion | 'respuesta' | undefined;
  if (!accion) return;
  if (accion === 'respuesta') {
    estadoDe(id).abierta = !estadoDe(id).abierta;
    return pintar();
  }
  void enviar(t, lineaDe(accion, t.jugador), accion);
});

raiz.addEventListener('pointerdown', (ev) => {
  const el = ev.target as Element;
  if (esTauri && ev.button === 0 && el.closest('[data-arrastrar]') && !el.closest('button')) void getCurrentWindow().startDragging();
});

function recibir(ev: EventoChat): void {
  const antes = tratos.length;
  cambiar(aplicarEvento(tratos, ev, Date.now()));
  if (ajustes.sonido && ev.tipo === 'oferta' && ev.recibida && tratos.length > antes) void invoke('sonar_aviso');
}

function mostrarEjemplo(): void {
  if (ejemplos.size) return;
  const previas = new Set(tratos.map((t) => t.id));
  const ahora = Date.now();
  const oferta = (recibida: boolean, jugador: string, texto: string): EventoChat => ({ tipo: 'oferta', recibida, jugador, texto });
  let lista = aplicarEvento(tratos, oferta(true, 'AtlasRunner', 'Hi, I would like to buy your Dusk Loop, Sapphire Ring listed for 2 divine in Standard (stash tab "~b/o 2 divine"; position: left 4, top 7)'), ahora);
  lista = aplicarEvento(lista, { tipo: 'presencia', jugador: 'AtlasRunner', dentro: true }, ahora);
  lista = aplicarEvento(lista, oferta(false, 'VaalOrNoBalls', 'Hi, I would like to buy your Runemastered Grasping Mail listed for 15 exalted in Standard'), ahora);
  for (const t of lista) if (!previas.has(t.id)) ejemplos.add(t.id);
  // El de favorito, solo en la vista previa del navegador.
  if (!esTauri) {
    const aviso = { liga: '', nombre: 'Orb of Annulment', precio: '12 ex', objetivo: '≤ 15 ex' };
    favoritos = ponerAvisos(favoritos, { liga: '', vigentes: [], nuevos: [aviso] });
  }
  cambiar(lista);
  if (esTauri) setTimeout(() => cambiar(tratos.filter((t) => !ejemplos.has(t.id))), EJEMPLO_MS);
}

function medir(): void {
  if (!esTauri) return;
  void invoke('ajustar_tarjetas', { alto: tratos.length || favoritos.length ? Math.ceil(raiz.getBoundingClientRect().height) : 0, ejemplo: ejemplos.size > 0 });
}

iniciarTema();
iniciarFuente();
seguirIdioma();
iniciarAyudas();
new ResizeObserver(medir).observe(raiz);
setInterval(() => {
  if (tratos.length) cambiar(quitarCaducados(tratos, Date.now()));
}, 20_000);
window.addEventListener('contextmenu', (ev) => ev.preventDefault());
// Si el icono de una divisa no carga, queda su sigla.
raiz.addEventListener('error', (ev) => {
  if (ev.target instanceof HTMLImageElement) restaurarSigla(ev.target);
}, true);

if (esTauri) {
  void enviarChat(invoke, ajustes).catch(() => {});
  void cargarIconos(peticion).then(pintar);
  window.addEventListener('storage', (ev) => {
    if (ev.key === 'ajustes') return pintar();
    if (ev.key === CLAVE_AVISO_JUEGO && !avisoEnJuego()) {
      favoritos = [];
      return pintar();
    }
    if (ev.key !== CLAVE_CHAT) return;
    ajustes = leerChat();
    if (!ajustes.tarjetas) cambiar(tratos.filter((t) => ejemplos.has(t.id)));
    pintar();
  });
  void listen<EventoChat>('chat-evento', (e) => recibir(e.payload));
  void listen('tarjetas-ejemplo', mostrarEjemplo);
  void listen<AvisosFavoritos>('favoritos-alcanzados', (e) => {
    favoritos = ponerAvisos(favoritos, e.payload);
    pintar();
  }).then(() => emit('tarjetas-lista'));
  // Los 20 s solo corren con la ventana en pantalla. El núcleo la enseña por fuera de Tauri, pero isVisible() pregunta
  // a Windows; document.visibilityState no se entera.
  setInterval(async () => {
    if (!favoritos.length || !(await getCurrentWindow().isVisible())) return;
    const antes = favoritos.length;
    favoritos = envejecerAvisos(favoritos, PASO_AVISOS_MS);
    if (favoritos.length !== antes) pintar();
  }, PASO_AVISOS_MS);
} else {
  // Vista previa en el navegador (npm run web:dev): /tarjetas.html
  mostrarEjemplo();
}
