import { afterEach, describe, expect, it, vi } from 'vitest';
import { leerChat, MAXIMO_COMANDOS } from '../chat-ajustes';
import { iniciarChatVista, renderPanelChat } from './chat-vista';

const ajustes = () => leerChat({ getItem: () => null });

describe('Ajustes › Chat', () => {
  it('pinta dos paneles: tarjetas y comandos', () => {
    const html = renderPanelChat(ajustes());
    expect(html.match(/<div class="panel">/g)).toHaveLength(2);
    expect(html).not.toContain('role="alert"');
  });

  it('enseña el error de cualquier cambio junto a lo que falló', () => {
    for (const id of ['tarjetas', 'sonido', 'respuestas', 'nuevo', 'escondite']) {
      const html = renderPanelChat(ajustes(), { error: { id, texto: 'No se pudo <usar> F7' } });
      expect(html.match(/role="alert"/g), id).toHaveLength(1);
      expect(html).toContain('No se pudo &#60;usar&#62; F7');
    }
  });

  it('conserva lo escrito sin guardar', () => {
    const html = renderPanelChat(ajustes(), { nuevo: '/kick "x"', respuestas: 'a medias' });
    expect(html).toContain('value="/kick &#34;x&#34;"');
    expect(html).toContain('>a medias</textarea>');
  });

  it('no deja añadir más comandos de la cuenta', () => {
    const a = ajustes();
    a.comandos = Array.from({ length: MAXIMO_COMANDOS }, (_, i) => ({ id: `p${i}`, texto: '/x', atajo: '' }));
    expect(renderPanelChat(a)).toContain('<button type="submit" disabled>');
  });
});

describe('Ajustes › Chat: guardar', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Lo mínimo del navegador que usa la vista. */
  function montar(invocar: (cmd: string, args: Record<string, unknown>) => Promise<unknown>) {
    const datos = new Map<string, string>();
    class Campo { dataset: Record<string, string> = {}; checked = false; }
    const eventos: Record<string, (ev: unknown) => void> = {};
    const panelEl = { innerHTML: '', querySelector: () => null, addEventListener: (n: string, f: (ev: unknown) => void) => { eventos[n] = f; } };
    vi.stubGlobal('localStorage', { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => datos.set(k, v) });
    vi.stubGlobal('window', { addEventListener: () => {} });
    vi.stubGlobal('document', { addEventListener: () => {} });
    vi.stubGlobal('HTMLInputElement', Campo);
    vi.stubGlobal('HTMLTextAreaElement', class {});
    iniciarChatVista({ panelEl: panelEl as unknown as HTMLElement, invocar });
    const marcar = (opcion: string, checked: boolean) => {
      const target = new Campo();
      target.dataset.chatOpcion = opcion;
      target.checked = checked;
      eventos.change({ target });
    };
    return { panelEl, marcar };
  }

  it('dos cambios seguidos se guardan los dos', async () => {
    const { marcar } = montar(() => new Promise((r) => setTimeout(r, 1)));
    marcar('tarjetas', false);
    marcar('sonido', true);
    await vi.waitFor(() => expect(leerChat()).toMatchObject({ tarjetas: false, sonido: true }));
  });

  it('si el núcleo rechaza una casilla, lo dice y no la guarda', async () => {
    const { marcar, panelEl } = montar(() => Promise.reject('F7 ocupada'));
    marcar('sonido', true);
    await vi.waitFor(() => expect(panelEl.innerHTML).toContain('F7 ocupada'));
    expect(leerChat().sonido).toBe(false);
  });
});
