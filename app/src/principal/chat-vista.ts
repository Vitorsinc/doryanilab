// Ajustes › Chat: tarjetas de compraventa, respuestas rápidas y comandos de chat con atajo.
import { comboDeEvento, formatearAtajo } from '../atajos';
import {
  COMANDOS, MAXIMO_COMANDOS, ULTIMO, enviarChat, guardarChat, leerChat, limpiarLinea, limpiarRespuestas, validarComandos,
  type AjustesChat, type ComandoChat, type Invocar,
} from '../chat-ajustes';
import { tx } from '../i18n';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface EstadoChatVista {
  capturando?: string | null;
  /** Fallo del último cambio y dónde se enseña: el id de un comando, 'tarjetas', 'sonido', 'respuestas' o 'nuevo'. */
  error?: { id: string; texto: string } | null;
  /** Lo escrito en «comando nuevo» y en las respuestas que aún no se ha guardado. */
  nuevo?: string;
  respuestas?: string;
}

function errorHtml(estado: EstadoChatVista, id: string): string {
  return estado.error?.id === id ? `<div class="atajo-error" role="alert">${esc(estado.error.texto)}</div>` : '';
}

function filaComando(c: ComandoChat, estado: EstadoChatVista): string {
  const serie = COMANDOS.find((s) => s.id === c.id);
  const captura = estado.capturando === c.id;
  const error = errorHtml(estado, c.id);
  const clases = ['kbd', 'atajo-btn', captura ? 'is-capturing' : '', !c.atajo && !captura ? 'is-empty' : ''].filter(Boolean).join(' ');
  const quitar = serie ? tx('Quitar atajo') : tx('Borrar comando');
  return `<div class="setting-row atajo-row${error ? ' has-error' : ''}">
    <div class="atajo-row-main">
      <div class="atajo-info aj-comando">
        ${serie ? `<span>${esc(serie.etiqueta)}</span>` : ''}
        <code class="setting-desc" title="${esc(c.texto)}">${esc(c.texto)}</code>
      </div>
      <div class="atajo-controles">
        <button type="button" class="${clases}" data-chat-capturar="${esc(c.id)}" aria-pressed="${captura}" title="${tx`Pulsa para cambiar este atajo`}">${esc(captura ? tx('Pulsa la combinación…') : formatearAtajo(c.atajo))}</button>
        <button type="button" class="atajo-limpiar" data-chat-quitar="${esc(c.id)}"${serie && !c.atajo ? ' disabled' : ''} title="${quitar}" aria-label="${quitar}">✕</button>
      </div>
    </div>
    ${error}
  </div>`;
}

/** Los dos paneles de la pestaña: tarjetas de compraventa y comandos de chat. */
export function renderPanelChat(a: AjustesChat, estado: EstadoChatVista = {}): string {
  return `
    <div class="panel">
      <div class="panel-title"><span>${tx`Tarjetas de compraventa`}</span></div>
      <label class="setting-row">
        <span>${tx`Una tarjeta por cada oferta`} <span class="tag tag-est">Beta</span></span>
        <input type="checkbox" data-chat-opcion="tarjetas"${a.tarjetas ? ' checked' : ''}>
        ${errorHtml(estado, 'tarjetas')}
      </label>
      <label class="setting-row">
        <span>${tx`Sonido al recibir una oferta`}</span>
        <input type="checkbox" data-chat-opcion="sonido"${a.sonido ? ' checked' : ''}>
        ${errorHtml(estado, 'sonido')}
      </label>
      <div class="setting-row">
        <span>${tx`Ejemplo`} <span class="setting-desc">${tx`dos tarjetas, para elegir su sitio`}</span></span>
        <button type="button" data-chat-ejemplo>${tx`Mostrar`}</button>
      </div>
      <div class="setting-row aj-respuestas">
        <label for="chat-respuestas">${tx`Respuestas rápidas`} <span class="setting-desc">${tx`una por línea, hasta seis`}</span></label>
        <textarea id="chat-respuestas" class="chat-respuestas" rows="6" spellcheck="false">${esc(estado.respuestas ?? a.respuestas.join('\n'))}</textarea>
        ${errorHtml(estado, 'respuestas')}
      </div>
      <details class="aj-ayuda">
        <summary>${tx`Cómo funcionan`}</summary>
        <p>${tx`Solo ventas y compras en persona: la compra inmediata no usa whispers. Se leen del registro del juego y no se guardan.`}</p>
        <p>${tx`El ejemplo dura un minuto: arrastra las tarjetas por la barra de arriba para elegir su sitio.`}</p>
        <p>${tx`Las respuestas salen con el botón de responder de cada tarjeta.`}</p>
      </details>
    </div>

    <div class="panel">
      <div class="panel-title"><span>${tx`Comandos de chat`}</span></div>
      ${a.comandos.map((c) => filaComando(c, estado)).join('')}
      <form class="setting-row chat-nuevo" data-chat-nuevo>
        <input type="text" name="texto" maxlength="300" autocomplete="off" spellcheck="false" placeholder="/invite ${ULTIMO}" aria-label="${tx`Comando o mensaje nuevo`}" value="${esc(estado.nuevo ?? '')}">
        <button type="submit"${a.comandos.length >= MAXIMO_COMANDOS ? ' disabled' : ''}>${tx`Añadir comando`}</button>
        ${errorHtml(estado, 'nuevo')}
      </form>
      <details class="aj-ayuda">
        <summary>${tx`Cómo funcionan`}</summary>
        <p>${tx`Cada pulsación envía una sola línea al chat, y solo con el juego delante. ${ULTIMO} se cambia por el último jugador que te ha escrito.`}</p>
      </details>
    </div>`;
}

export function iniciarChatVista(opts: { panelEl: HTMLElement; invocar?: Invocar; pedirEjemplo?: () => void }): void {
  const { panelEl, invocar } = opts;
  let ajustes = leerChat();
  let capturando: string | null = null;
  let error: EstadoChatVista['error'] = null;
  let pendientes: string[] | undefined; // respuestas que no se pudieron guardar: van con el siguiente cambio
  let cola = Promise.resolve();

  const campoNuevo = () => panelEl.querySelector<HTMLInputElement>('[data-chat-nuevo] input');
  const campoRespuestas = () => panelEl.querySelector<HTMLTextAreaElement>('#chat-respuestas');
  // Repintar no borra lo que se esté escribiendo.
  const pintar = (nuevo = campoNuevo()?.value, respuestas = campoRespuestas()?.value) => {
    panelEl.innerHTML = renderPanelChat(ajustes, { capturando, error, nuevo, respuestas });
  };

  /** `id`: dónde se enseña el error. Los cambios van en fila: cada uno parte de lo que dejó guardado el anterior. */
  function guardar(cambio: (a: AjustesChat) => AjustesChat, id: string): void {
    capturando = null;
    cola = cola.then(async () => {
      const nuevos = cambio(pendientes ? { ...ajustes, respuestas: pendientes } : ajustes);
      const texto = validarComandos(nuevos.comandos)
        ?? (invocar ? await enviarChat(invocar, nuevos).then(() => undefined, (e: unknown) => String(e)) : undefined);
      const habiaError = Boolean(error);
      error = texto ? { id, texto } : null;
      if (!texto) {
        ajustes = nuevos;
        guardarChat(ajustes);
        pendientes = undefined;
      } else if (id === 'respuestas') pendientes = nuevos.respuestas;
      const limpias = id === 'respuestas' && !texto ? ajustes.respuestas.join('\n') : undefined;
      // Una casilla o un texto guardados ya se ven bien: sin repintar, no se pierde el foco ni el clic que venga detrás.
      if (!texto && !habiaError && ['tarjetas', 'sonido', 'respuestas'].includes(id)) {
        const campo = campoRespuestas();
        if (campo && limpias !== undefined) campo.value = limpias;
        return;
      }
      pintar(id === 'nuevo' && !texto ? '' : undefined, limpias);
      if (id === 'nuevo') campoNuevo()?.focus();
    });
  }

  const conAtajo = (id: string, atajo: string) => (a: AjustesChat): AjustesChat =>
    ({ ...a, comandos: a.comandos.map((c) => (c.id === id ? { ...c, atajo } : c)) });

  panelEl.addEventListener('click', (ev) => {
    const el = ev.target as Element;
    if (el.closest('[data-chat-ejemplo]')) return opts.pedirEjemplo?.();
    const capturar = el.closest<HTMLElement>('[data-chat-capturar]')?.dataset.chatCapturar;
    if (capturar) {
      capturando = capturando === capturar ? null : capturar;
      error = null;
      return pintar();
    }
    const quitar = el.closest<HTMLElement>('[data-chat-quitar]')?.dataset.chatQuitar;
    if (!quitar) return;
    const deSerie = COMANDOS.some((c) => c.id === quitar);
    guardar(deSerie ? conAtajo(quitar, '') : (a) => ({ ...a, comandos: a.comandos.filter((c) => c.id !== quitar) }), quitar);
  });

  panelEl.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el instanceof HTMLTextAreaElement) {
      const lineas = limpiarRespuestas(el.value.split('\n'));
      return guardar((a) => ({ ...a, respuestas: lineas }), 'respuestas');
    }
    if (!(el instanceof HTMLInputElement)) return;
    const opcion = el.dataset.chatOpcion;
    const { checked } = el;
    if (opcion === 'tarjetas' || opcion === 'sonido') guardar((a) => ({ ...a, [opcion]: checked }), opcion);
  });

  panelEl.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const texto = limpiarLinea(new FormData(ev.target as HTMLFormElement).get('texto'));
    if (!texto || ajustes.comandos.length >= MAXIMO_COMANDOS) return;
    guardar((a) => ({ ...a, comandos: [...a.comandos, { id: `propio-${Date.now()}`, texto, atajo: '' }] }), 'nuevo');
  });

  window.addEventListener('keydown', (ev) => {
    if (!capturando) return;
    ev.preventDefault();
    ev.stopPropagation();
    const combo = ev.repeat ? undefined : comboDeEvento(ev);
    if (combo) guardar(conAtajo(capturando, combo), capturando);
  }, true);

  const cancelar = () => {
    if (!capturando) return;
    capturando = null;
    pintar();
  };
  window.addEventListener('blur', cancelar);
  document.addEventListener('mousedown', (ev) => {
    if (!(ev.target as Element).closest?.('[data-chat-capturar]')) cancelar();
  });

  pintar();
}
