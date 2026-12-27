// Captura del juego en el planificador: la ventana principal entrega aquí la imagen cuando ve el templo en ella, y los
// textos de Temple Solver, pensados para pegar, explican la tecla.
import { formatearAtajo, leerAtajos } from '../atajos';
import { tx } from '../i18n';

declare global {
  interface Window {
    recibirCaptura?: (
      png: Blob,
      opciones?: {
        siguienteTurno?: boolean;
        recompensas?: string[];
        resaltadas?: number[];
        tablero?: Record<number, { id?: string } | null>;
      },
    ) => Promise<void>;
  }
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

/** Si las Room Cards han cambiado respecto al turno anterior, marca una sola vez «Seguí el plan y terminé el turno». */
let marcarTurnoTerminado = false;
/** Estado recordado de la consola de Xipocado activa para detectar qué carta se coloca en cada casilla verde. */
let casillasXipocado: number[] = [];
let cartasXipocado: string[] = [];

function observarModal(): void {
  explicarTecla();
  if (!marcarTurnoTerminado) return;
  const chk = document.querySelector<HTMLInputElement>('#modal #shotFinished');
  if (!chk) return;
  marcarTurnoTerminado = false;
  if (!chk.checked) {
    chk.checked = true;
    chk.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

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
  new MutationObserver(observarModal).observe(document.body, { childList: true, subtree: true });

  window.recibirCaptura = async (png, opciones) => {
    await listo;
    if (document.body.classList.contains('building')) {
      // En el creador de distribuciones no hay dónde leer la captura: se vuelve al planificador y sigue.
      const vuelta = new Promise((listo) => window.addEventListener('popstate', listo, { once: true }));
      document.querySelector<HTMLElement>('#nav [data-act="leaveBuild"]')?.click();
      await vuelta;
    }
    const modal = document.getElementById('modal') as HTMLDialogElement;

    // 1. Si ya estamos en la revisión de recompensas de Xipocado y el jugador ha colocado cartas en las casillas verdes,
    //    detectamos qué salas aparecen ahora en esas casillas, marcamos las opcionales usadas y aplicamos al rellenarlas todas.
    const btnAplicarXipocado = document.querySelector<HTMLElement>('[data-act="applyEvent"]');
    if (btnAplicarXipocado && casillasXipocado.length && opciones?.tablero) {
      if (modal.open) modal.close();
      const colocadas: string[] = [];
      for (const idx of casillasXipocado) {
        const id = opciones.tablero[idx]?.id;
        if (id) colocadas.push(id);
      }
      if (colocadas.length) {
        const pendientes = [...colocadas];
        for (const id of pendientes) {
          for (const btn of document.querySelectorAll<HTMLElement>('.optionalReward[data-act^="toggleReward:"]')) {
            const n = Number(btn.dataset.act?.split(':')[1]);
            if (cartasXipocado[n] === id) {
              btn.click();
              break;
            }
          }
        }
        if (colocadas.length >= casillasXipocado.length || !opciones.recompensas?.length) {
          casillasXipocado = [];
          cartasXipocado = [];
          document.querySelector<HTMLElement>('[data-act="applyEvent"]')?.click();
        }
        return;
      }
    }

    // 2. Si la bandeja trae cartas restringidas, estamos en la consola de Xipocado (solo sale tras derrotar al Arquitecto):
    //    terminamos el turno anterior, marcamos al Arquitecto como derrotado, rellenamos las cartas y marcamos las casillas verdes.
    if (opciones?.recompensas?.length) {
      if (modal.open) modal.close();
      document.querySelector<HTMLElement>('[data-act="confirm"]')?.click();
      document.querySelector<HTMLElement>('[data-act="trigger:console"]')?.click();
      if (document.querySelector('[data-act^="special:"]')) {
        for (let i = 0; i < 12; i++) {
          const borrar = document.querySelector<HTMLElement>('[data-act^="dropEvent:"]');
          if (!borrar) break;
          borrar.click();
        }
        cartasXipocado = [...opciones.recompensas];
        for (const id of opciones.recompensas) {
          document.querySelector<HTMLElement>(`[data-act="special:${id}"]`)?.click();
        }
        if (opciones.resaltadas?.length) {
          casillasXipocado = [...opciones.resaltadas];
          const nuevas = new Set(opciones.resaltadas);
          for (const marcada of document.querySelectorAll<HTMLElement>('.cell.marked[data-act^="cell:"]')) {
            const idx = Number(marcada.dataset.act?.split(':')[1]);
            if (!nuevas.has(idx)) marcada.click();
          }
          for (const idx of nuevas) {
            const celda = document.querySelector<HTMLElement>(`[data-act="cell:${idx}"]`);
            if (celda && !celda.classList.contains('marked')) celda.click();
          }
          document.querySelector<HTMLElement>('[data-act="solveEvent"]')?.click();
        }
        return;
      }
    }

    if (document.querySelector<HTMLElement>('#nav [data-act="capture"]')?.hidden) {
      const aviso = document.getElementById('notice')!;
      aviso.textContent = tx('Termina este paso del turno para leer otra captura');
      setTimeout(() => { aviso.textContent = ''; }, 5000);
      return;
    }
    if (modal.open && !modal.querySelector('.capture')) modal.close();
    marcarTurnoTerminado = opciones?.siguienteTurno === true;
    // La misma entrada que Ctrl+V: así Temple Solver sigue sin tocar.
    const datos = new DataTransfer();
    datos.items.add(new File([png], 'templo.png', { type: 'image/png' }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: datos, bubbles: true }));
  };
}
