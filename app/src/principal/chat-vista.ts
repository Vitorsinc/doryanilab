// Ajustes › Chat y comercio: tarjetas de compraventa, respuestas rápidas y comandos de chat con atajo.
import { comboDeEvento, formatearAtajo } from '../atajos';
import {
  COMANDOS, MAXIMO_COMANDOS, ULTIMO, enviarChat, guardarChat, leerChat, limpiarLinea, limpiarRespuestas, validarComandos,
  type AjustesChat, type ComandoChat, type Invocar,
} from '../chat-ajustes';
import { tx } from '../i18n';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface EstadoChatVista {
  capturando?: string | null;
  error?: { id: string; texto: string } | null;
}

function filaComando(c: ComandoChat, estado: EstadoChatVista): string {
  const serie = COMANDOS.find((s) => s.id === c.id);
  const captura = estado.capturando === c.id;
  const error = estado.error?.id === c.id ? estado.error.texto : '';
  const clases = ['kbd', 'atajo-btn', captura ? 'is-capturing' : '', !c.atajo && !captura ? 'is-empty' : ''].filter(Boolean).join(' ');
  const quitar = serie ? tx('Quitar atajo') : tx('Borrar comando');
  return `<div class="setting-row atajo-row${error ? ' has-error' : ''}">
    <div class="atajo-row-main">
      <div class="atajo-info">
        <div>${esc(serie?.etiqueta ?? tx('Comando propio'))}</div>
        <div class="setting-desc"><code>${esc(c.texto)}</code></div>
      </div>
      <div class="atajo-controles">
        <button type="button" class="${clases}" data-chat-capturar="${esc(c.id)}" aria-pressed="${captura}" title="${tx`Pulsa para cambiar este atajo`}">${esc(captura ? tx('Pulsa la combinación…') : formatearAtajo(c.atajo))}</button>
        <button type="button" class="atajo-limpiar" data-chat-quitar="${esc(c.id)}"${serie && !c.atajo ? ' disabled' : ''} title="${quitar}" aria-label="${quitar}">✕</button>
      </div>
    </div>
    ${error ? `<div class="atajo-error" role="alert">${esc(error)}</div>` : ''}
  </div>`;
}

export function renderPanelChat(a: AjustesChat, estado: EstadoChatVista = {}): string {
  return `
    <div class="panel-title"><span>${tx`Tarjetas de compraventa`}</span></div>
    <label class="setting-row">
      <span><span>${tx`Mostrar una tarjeta por cada oferta`} <span class="tag tag-est">Beta</span></span><br>
        <span class="setting-desc">${tx`Solo ventas y compras en persona: la compra inmediata no usa whispers. Se leen del registro del juego y no se guardan.`}</span></span>
      <input type="checkbox" data-chat-opcion="tarjetas"${a.tarjetas ? ' checked' : ''}>
    </label>
    <label class="setting-row">
      <span><span>${tx`Sonido al recibir una oferta`}</span></span>
      <input type="checkbox" data-chat-opcion="sonido"${a.sonido ? ' checked' : ''}>
    </label>
    <div class="setting-row">
      <div><div>${tx`Ver un ejemplo`}</div>
        <div class="setting-desc">${tx`Muestra dos tarjetas durante un minuto. Arrástralas por la barra de arriba para elegir su sitio.`}</div></div>
      <button type="button" data-chat-ejemplo>${tx`Mostrar`}</button>
    </div>
    <div class="setting-row atajo-row">
      <label for="chat-respuestas"><span>${tx`Respuestas rápidas`}</span><br>
        <span class="setting-desc">${tx`Una por línea, hasta seis. Salen con el botón de responder de cada tarjeta.`}</span></label>
      <textarea id="chat-respuestas" class="chat-respuestas" rows="4" spellcheck="false">${esc(a.respuestas.join('\n'))}</textarea>
    </div>

    <div class="panel-title chat-titulo"><span>${tx`Comandos de chat`}</span></div>
    <p class="setting-desc">${tx`Cada pulsación envía una sola línea al chat, y solo con el juego delante. ${ULTIMO} se cambia por el último jugador que te ha escrito.`}</p>
    ${a.comandos.map((c) => filaComando(c, estado)).join('')}
    <form class="setting-row chat-nuevo" data-chat-nuevo>
      <input type="text" name="texto" maxlength="300" autocomplete="off" spellcheck="false" placeholder="/invite ${ULTIMO}" aria-label="${tx`Comando o mensaje nuevo`}">
      <button type="submit"${a.comandos.length >= MAXIMO_COMANDOS ? ' disabled' : ''}>${tx`Añadir comando`}</button>
    </form>`;
}

export function iniciarChatVista(opts: { panelEl: HTMLElement; invocar?: Invocar; pedirEjemplo?: () => void }): void {
  const { panelEl, invocar } = opts;
  let ajustes = leerChat();
  let capturando: string | null = null;
  let error: EstadoChatVista['error'] = null;

  const pintar = () => { panelEl.innerHTML = renderPanelChat(ajustes, { capturando, error }); };

  async function guardar(nuevos: AjustesChat, id = ''): Promise<void> {
    capturando = null;
    const texto = validarComandos(nuevos.comandos)
      ?? (invocar ? await enviarChat(invocar, nuevos).then(() => undefined, (e: unknown) => String(e)) : undefined);
    error = texto ? { id, texto } : null;
    if (!texto) {
      ajustes = nuevos;
      guardarChat(ajustes);
    }
    pintar();
  }

  const conAtajo = (id: string, atajo: string): AjustesChat =>
    ({ ...ajustes, comandos: ajustes.comandos.map((c) => (c.id === id ? { ...c, atajo } : c)) });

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
    void guardar(deSerie ? conAtajo(quitar, '') : { ...ajustes, comandos: ajustes.comandos.filter((c) => c.id !== quitar) }, quitar);
  });

  panelEl.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el instanceof HTMLTextAreaElement) return void guardar({ ...ajustes, respuestas: limpiarRespuestas(el.value.split('\n')) });
    if (!(el instanceof HTMLInputElement)) return;
    const opcion = el.dataset.chatOpcion;
    if (opcion === 'tarjetas' || opcion === 'sonido') void guardar({ ...ajustes, [opcion]: el.checked });
  });

  panelEl.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const texto = limpiarLinea(new FormData(ev.target as HTMLFormElement).get('texto'));
    if (!texto || ajustes.comandos.length >= MAXIMO_COMANDOS) return;
    void guardar({ ...ajustes, comandos: [...ajustes.comandos, { id: `propio-${Date.now()}`, texto, atajo: '' }] });
  });

  window.addEventListener('keydown', (ev) => {
    if (!capturando) return;
    ev.preventDefault();
    ev.stopPropagation();
    const combo = ev.repeat ? undefined : comboDeEvento(ev);
    if (combo) void guardar(conAtajo(capturando, combo), capturando);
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
