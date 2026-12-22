// Barra de título propia: la barra superior de la app hace de barra de la ventana (arrastrar, doble clic para
// maximizar y botones). Al cerrar, el núcleo solo oculta la ventana: la app sigue en la bandeja.
import { tx } from '../i18n';
import { getCurrentWindow } from '@tauri-apps/api/window';

const INTERACTIVO = 'button, a, input, label, select:not(:disabled), .topbar-popover';

export function iniciarBarraTitulo(): void {
  const barra = document.getElementById('topbar');
  const botones = document.getElementById('window-buttons');
  if (!barra || !botones) return;
  const ventana = getCurrentWindow();
  botones.hidden = false;

  const maximizar = document.getElementById('win-max');
  const refrescar = async () => {
    const max = await ventana.isMaximized();
    maximizar?.classList.toggle('is-max', max);
    if (maximizar) {
      maximizar.title = max ? tx('Restaurar') : tx('Maximizar');
      maximizar.setAttribute('aria-label', maximizar.title);
    }
  };

  document.getElementById('win-min')?.addEventListener('click', () => void ventana.minimize());
  maximizar?.addEventListener('click', () => void ventana.toggleMaximize());
  document.getElementById('win-close')?.addEventListener('click', () => void ventana.close());

  barra.addEventListener('mousedown', (e) => {
    const destino = e.target as HTMLElement;
    // La liga (desactivada en la app) va dentro de un <label>: ahí también se puede arrastrar.
    if (e.button !== 0 || (destino.closest(INTERACTIVO) && !destino.closest('.league-picker'))) return;
    e.preventDefault();
    if (e.detail === 2) void ventana.toggleMaximize();
    else if (e.detail === 1) void ventana.startDragging();
  });

  void ventana.onResized(() => void refrescar());
  void refrescar();
}
