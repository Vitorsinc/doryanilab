// Busca el tablero del templo en una captura del juego (la del atajo de captura: una por pulsación), con el mismo lector
// que usa Temple Solver al pegar una imagen. Si no hay tablero no pasa nada: la captura era de otra cosa.
import { invoke } from '@tauri-apps/api/core';

/** Una lectura tarda menos de un segundo; pasado este tiempo se da por perdida. */
const ESPERA = 20_000;

export function aPng(base64: string): Blob {
  return new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/png' });
}

function tieneTablero(png: Blob): Promise<boolean> {
  return new Promise((resolver) => {
    const lector = new Worker('/templo/capture-worker.mjs', { type: 'module' });
    const acabar = (hay: boolean) => {
      clearTimeout(limite);
      lector.terminate();
      resolver(hay);
    };
    const limite = setTimeout(() => acabar(false), ESPERA);
    lector.onmessage = ({ data }) => acabar(!!data.board);
    lector.onerror = () => acabar(false);
    lector.postMessage(png);
  });
}

let ultima = 0;

/** La imagen si en la captura se ve el templo. Con dos capturas seguidas solo cuenta la última. */
export async function temploEnCaptura(ruta: string): Promise<Blob | null> {
  const esta = ++ultima;
  const png = aPng(await invoke<string>('leer_captura', { ruta }));
  return (await tieneTablero(png)) && esta === ultima ? png : null;
}
