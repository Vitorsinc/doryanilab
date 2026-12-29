export function iniciarHistorialRaton(vista: () => string, navegar: (nombre: string) => void) {
  function posicion() {
    const nombre = vista();
    const tab = document.querySelector<HTMLElement>(`#view-${nombre} .omp-subtab.is-active`);
    return { nombre, tab };
  }

  const historial = [posicion()];
  let indice = 0;
  // Un acceso directo puede cambiar de vista y seleccionar una pestaña en el mismo clic.
  function registrar() {
    const actual = posicion();
    const previa = historial[indice];
    if (actual.nombre === previa.nombre && actual.tab === previa.tab) return;
    historial.splice(indice + 1, Infinity, actual);
    if (historial.length > 100) historial.shift();
    indice = historial.length - 1;
  }

  const observador = new MutationObserver(registrar);
  for (const nodo of document.querySelectorAll('.view-section, .omp-subtab')) {
    observador.observe(nodo, { attributes: true, attributeFilter: ['class'] });
  }

  function conectar(ventana: Window) {
    ventana.addEventListener('mousedown', e => {
      if (e.button !== 3 && e.button !== 4) return;
      e.preventDefault();
      if (document.querySelector(':modal') || ventana.document.querySelector(':modal')) return;
      const siguiente = indice + (e.button === 3 ? -1 : 1);
      const destino = historial[siguiente];
      if (!destino) return;
      indice = siguiente;
      if (vista() !== destino.nombre) navegar(destino.nombre);
      if (destino.tab?.isConnected && !destino.tab.classList.contains('is-active')) destino.tab.click();
    }, true);
    ventana.addEventListener('auxclick', e => {
      if (e.button === 3 || e.button === 4) e.preventDefault();
    }, true);
  }
  conectar(window);
  const templo = document.querySelector<HTMLIFrameElement>('#templo-marco');
  templo?.addEventListener('load', () => {
    if (templo.contentWindow) conectar(templo.contentWindow);
  });
}
