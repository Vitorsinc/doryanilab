// Captura del juego en el planificador: la ventana principal entrega aquí la imagen cuando ve el templo en ella, y los
// textos de Temple Solver, pensados para pegar, explican la tecla.
import { formatearAtajo, leerAtajos } from '../atajos';
import { tx } from '../i18n';

declare global {
  interface Window { recibirCaptura?: (png: Blob) => Promise<void> }
}

function teclaCaptura(): string {
  try {
    const combo = leerAtajos(JSON.parse(localStorage.getItem('ajustes') ?? '{}') ?? {}).atajoCaptura;
    return combo && formatearAtajo(combo);
  } catch {
    return '';
  }
}

const poner = (el: Element | null | undefined, texto: string) => {
  if (el && el.textContent !== texto) el.textContent = texto;
};

function explicarTecla(): void {
  const boton = document.querySelector('#nav [data-act="capture"]');
  const titulo = tx('Leer el templo');
  poner(boton?.querySelector('span'), titulo);
  for (const a of ['title', 'aria-label']) if (boton && boton.getAttribute(a) !== titulo) boton.setAttribute(a, titulo);

  const caja = document.querySelector('#modal .capture-drop');
  if (!caja) return;
  poner(document.getElementById('dialogtitle'), titulo);
  const tecla = teclaCaptura();
  if (!tecla) return; // sin atajo de captura solo queda pegar o subir la imagen, que es lo que ya dice
  poner(caja.querySelector('strong'), tx`Pulsa ${tecla} en el juego con la consola del templo abierta`);
  poner(caja.querySelector('strong + span'), tx('Que se vea la entrada o Atziri. También puedes pegar una captura.'));
  poner(document.querySelector('#modal .capture-note'), tx('Se lee en este equipo, sin enviarla a ningún sitio.'));
}

/** `listo` se cumple cuando Temple Solver ya está en marcha. */
export function iniciarCaptura(listo: Promise<unknown>): void {
  new MutationObserver(explicarTecla).observe(document.body, { childList: true, subtree: true });

  window.recibirCaptura = async (png) => {
    await listo;
    if (document.body.classList.contains('building')) {
      // En el creador de distribuciones no hay dónde leer la captura: se vuelve al planificador y sigue.
      const vuelta = new Promise((listo) => window.addEventListener('popstate', listo, { once: true }));
      document.querySelector<HTMLElement>('#nav [data-act="leaveBuild"]')?.click();
      await vuelta;
    }
    if (document.querySelector<HTMLElement>('#nav [data-act="capture"]')?.hidden) {
      const aviso = document.getElementById('notice')!;
      aviso.textContent = tx('Termina este paso del turno para leer otra captura');
      setTimeout(() => { aviso.textContent = ''; }, 5000);
      return;
    }
    const modal = document.getElementById('modal') as HTMLDialogElement;
    if (modal.open && !modal.querySelector('.capture')) modal.close();
    // La misma entrada que Ctrl+V: así Temple Solver sigue sin tocar.
    const datos = new DataTransfer();
    datos.items.add(new File([png], 'templo.png', { type: 'image/png' }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: datos, bubbles: true }));
  };
}
