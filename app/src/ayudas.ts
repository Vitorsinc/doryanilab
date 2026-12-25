// Tooltips con el formato de la app en lugar del cuadro gris del navegador. Salen de los mismos `title` (y de los <title>
// de los SVG): mientras se señala un elemento, su title se deja vacío y el texto se guarda aquí hasta salir.
import './desplegables.css';
import './ayudas.css';

export interface Caja { left: number; right: number; top: number; bottom: number }
export interface Punto { x: number; y: number }
export interface Tam { ancho: number; alto: number }

const SEPARACION = 8;
const MARGEN = 6;
/** Hasta este ancho se centra en el elemento; si es más ancho, en el ratón. */
const ANCLA_ANCHA = 160;
/** Más alto que esto, se coloca junto al ratón y no junto a la caja del elemento. */
const ANCLA_ALTA = 60;
const BAJO_EL_RATON = 14;
const ESPERA = 350;
/** Si acaba de cerrarse otro, el siguiente sale sin esperar. */
const RELEVO = 300;
const ID = 'ayuda-app';
const SVG = 'http://www.w3.org/2000/svg';

const sujetar = (v: number, tam: number, total: number): number => Math.max(MARGEN, Math.min(v, total - MARGEN - tam));

/** Esquina superior izquierda del tooltip: debajo del ancla; si no cabe, encima, a un lado o donde haya más sitio. */
export function colocarAyuda(ancla: Caja, puntero: Punto | null, tam: Tam, ventana: Tam): Punto {
  const a = puntero && ancla.bottom - ancla.top > ANCLA_ALTA
    ? { left: puntero.x, right: puntero.x, top: puntero.y - BAJO_EL_RATON, bottom: puntero.y + BAJO_EL_RATON }
    : ancla;
  const centrado = a.right - a.left <= ANCLA_ANCHA ? (a.left + a.right - tam.ancho) / 2
    : puntero ? puntero.x - tam.ancho / 2 : a.left;
  const en = (x: number, y: number): Punto => ({
    x: Math.round(sujetar(x, tam.ancho, ventana.ancho)),
    y: Math.round(sujetar(y, tam.alto, ventana.alto)),
  });
  const debajo = a.bottom + SEPARACION;
  if (debajo + tam.alto <= ventana.alto - MARGEN) return en(centrado, debajo);
  const encima = a.top - SEPARACION - tam.alto;
  if (encima >= MARGEN) return en(centrado, encima);
  const alineado = (a.top + a.bottom - tam.alto) / 2;
  const derecha = a.right + SEPARACION;
  if (derecha + tam.ancho <= ventana.ancho - MARGEN) return en(derecha, alineado);
  const izquierda = a.left - SEPARACION - tam.ancho;
  if (izquierda >= MARGEN) return en(izquierda, alineado);
  return en(centrado, ventana.alto - a.bottom >= a.top ? debajo : encima);
}

type Modo = 'raton' | 'teclado';

/** El elemento señalado que tiene tooltip. */
interface Ancla {
  el: Element;
  /** El <title> del que sale el texto, en los SVG sin atributo. */
  hijo: Element | null;
  texto: string;
  modo: Modo;
  /** Cerrado a propósito (clic o tecla): no vuelve a salir hasta salir del elemento o cambiar el texto. */
  callada: boolean;
  /** Su title está vacío para que no salga el del navegador. */
  apartado: boolean;
  /** Se le ha puesto aria-describedby. */
  descrita: boolean;
}

let actual: Ancla | null = null;
let caja: HTMLElement | null = null;
let observador: MutationObserver | null = null;
let visible = false;
let temporizador = 0;
let cuadro = 0;
let ultimoCierre = -Infinity;
let puntero: Punto | null = null;
let dentro = false;
let entradaTeclado = false;

const hijoTitulo = (el: Element): Element | null =>
  el.namespaceURI === SVG ? Array.from(el.children).find((c) => c.localName === 'title') ?? null : null;

/** El title real de un elemento, aunque esté apartado mientras se señala. */
export function tituloDe(el: Element): string {
  const valor = el.getAttribute('title') ?? hijoTitulo(el)?.textContent ?? null;
  if (actual?.el === el && actual.apartado && valor === '') return actual.texto;
  return valor ?? '';
}

/** El antepasado más cercano con title; uno vacío corta la búsqueda, como en el navegador. */
function buscarAncla(el: Element | null): Element | null {
  if (el instanceof HTMLIFrameElement) return null; // el title de un marco es su nombre, no una ayuda
  for (let e = el; e; e = e.parentElement) {
    if (e.hasAttribute('title') || hijoTitulo(e)) return tituloDe(e) ? e : null;
  }
  return null;
}

/** Atiende los cambios ajenos que el observador aún no ha entregado. */
function ponerAlDia(): void {
  const pendientes = observador?.takeRecords();
  if (pendientes?.length) alMutar(pendientes);
}

/** Cambio propio en el documento: antes se atiende lo ajeno y después se descarta lo nuestro. */
function escribir(cambio: () => void): void {
  ponerAlDia();
  cambio();
  observador?.takeRecords();
}

function apartar(a: Ancla): void {
  escribir(() => {
    if (actual !== a || a.apartado) return;
    a.apartado = true;
    if (a.hijo) a.hijo.textContent = '';
    else a.el.setAttribute('title', '');
  });
}

/** Devuelve el title, salvo que la app lo haya cambiado o quitado entre tanto. */
function restaurar(a: Ancla): void {
  escribir(() => {
    if (!a.apartado) return;
    a.apartado = false;
    if (a.hijo) {
      if (a.hijo.textContent === '') a.hijo.textContent = a.texto;
    } else if (a.el.getAttribute('title') === '') a.el.setAttribute('title', a.texto);
  });
}

function describir(a: Ancla): void {
  if (a.el.hasAttribute('aria-describedby') || a.el.getAttribute('aria-label') === a.texto) return;
  a.el.setAttribute('aria-describedby', ID);
  a.descrita = true;
}

function olvidarDescripcion(a: Ancla): void {
  if (a.descrita && a.el.getAttribute('aria-describedby') === ID) a.el.removeAttribute('aria-describedby');
  a.descrita = false;
}

function colocar(): void {
  if (!visible || !actual || !caja) return;
  const raiz = document.documentElement;
  const { x, y } = colocarAyuda(
    actual.el.getBoundingClientRect(),
    actual.modo === 'raton' ? puntero : null,
    { ancho: caja.offsetWidth, alto: caja.offsetHeight },
    { ancho: raiz.clientWidth, alto: raiz.clientHeight },
  );
  caja.style.left = `${x}px`;
  caja.style.top = `${y}px`;
}

function mostrar(): void {
  const a = actual;
  const c = caja;
  if (!a || !c || a.callada || !a.el.isConnected) return;
  escribir(() => {
    if (!c.isConnected) document.body.append(c);
    c.textContent = a.texto;
  });
  if (actual !== a) return;
  // Se vuelve a enseñar cada vez para quedar encima de los diálogos y popovers abiertos después.
  if (visible) c.hidePopover();
  c.showPopover();
  visible = true;
  describir(a);
  colocar();
}

function sinEspera(): void {
  clearTimeout(temporizador);
  temporizador = 0;
}

function programar(): void {
  sinEspera();
  if (!actual || actual.callada) return;
  if (performance.now() - ultimoCierre < RELEVO) mostrar();
  else temporizador = window.setTimeout(() => { temporizador = 0; mostrar(); }, ESPERA);
}

function ocultar(): void {
  if (!visible) return;
  visible = false;
  ultimoCierre = performance.now();
  if (caja?.isConnected) caja.hidePopover();
  if (actual) olvidarDescripcion(actual);
}

/** Esconde el tooltip pero sigue señalando el elemento, con su title apartado. */
function callar(): void {
  if (!actual) return;
  sinEspera();
  actual.callada = true;
  ocultar();
}

function cerrar(): void {
  ponerAlDia();
  const a = actual;
  if (!a) return;
  sinEspera();
  ocultar();
  actual = null;
  restaurar(a);
}

/** Quita el tooltip y olvida el ratón hasta que se vuelva a mover (la ventana puede haber cambiado de sitio). */
export function cerrarAyuda(): void {
  cerrar();
  puntero = null;
  dentro = false;
}

/** Pasa a señalar otro elemento (o ninguno). */
function cambiar(el: Element | null, modo: Modo): void {
  ponerAlDia();
  const previa = actual;
  if (!el) return cerrar();
  if (previa && previa.el === el && (!previa.hijo || previa.hijo.parentNode === el)) {
    previa.modo = modo;
    if (modo === 'teclado' && previa.callada) {
      previa.callada = false;
      programar();
    }
    return colocar();
  }
  const texto = tituloDe(el);
  // La app ha repintado lo señalado con el mismo texto: sigue como estaba, sin parpadeo ni nueva espera.
  const relevo = previa && !previa.el.isConnected && previa.texto === texto && previa.modo === modo ? previa : null;
  if (relevo) {
    olvidarDescripcion(relevo);
    restaurar(relevo);
  } else cerrar();
  const a: Ancla = {
    el,
    hijo: el.hasAttribute('title') ? null : hijoTitulo(el),
    texto,
    modo,
    callada: relevo?.callada ?? false,
    apartado: false,
    descrita: false,
  };
  actual = a;
  apartar(a); // también con el teclado: Chromium puede enseñar el suyo al enfocar
  if (actual !== a) return;
  if (relevo && visible) {
    describir(a);
    colocar();
  } else if (!relevo || !temporizador) programar();
}

/** La app ha escrito en el title de lo señalado. */
function releer(a: Ancla): void {
  const texto = a.hijo ? a.hijo.textContent : a.el.getAttribute('title');
  if (!texto) {
    a.apartado = false;
    return cerrar();
  }
  const cambia = texto !== a.texto;
  a.texto = texto;
  if (a.apartado) {
    a.apartado = false;
    apartar(a);
  }
  if (!cambia || actual !== a) return;
  if (a.callada) {
    a.callada = false;
    programar();
  } else if (visible) {
    // Ya a la vista: cambia el texto sin volver a aparecer.
    escribir(() => { if (caja) caja.textContent = a.texto; });
    colocar();
  }
}

function alMutar(cambios: MutationRecord[]): void {
  if (!actual && !dentro) return;
  let titulo = false;
  let nuevo = false;
  for (const c of cambios) {
    if (c.type === 'attributes') titulo ||= c.target === actual?.el && !actual.hijo;
    else if (actual?.hijo && c.target === actual.hijo) titulo = true;
    else if (c.target !== caja && c.addedNodes.length) nuevo = true;
  }
  if (titulo && actual) releer(actual);
  if (nuevo || (actual && !actual.el.isConnected)) programarRevision();
}

/** Tras un repintado, scroll o cambio de tamaño: qué hay ahora bajo el ratón o con el foco. */
function revisar(): void {
  cuadro = 0;
  ponerAlDia();
  if (actual?.modo === 'teclado') cambiar(buscarAncla(document.activeElement), 'teclado');
  else if (dentro && puntero) cambiar(buscarAncla(document.elementFromPoint(puntero.x, puntero.y)), 'raton');
  else if (actual && !actual.el.isConnected) cerrar();
}

function programarRevision(): void {
  if (!cuadro && (actual || dentro)) cuadro = requestAnimationFrame(revisar);
}

/** Apunta dónde está el ratón y dice si se ha movido (el navegador repite el evento si cambia lo que hay debajo). */
function apuntar(e: PointerEvent): boolean {
  const movido = puntero?.x !== e.clientX || puntero.y !== e.clientY;
  puntero = { x: e.clientX, y: e.clientY };
  dentro = true;
  return movido;
}

function alSenalar(e: PointerEvent): void {
  if (e.pointerType === 'touch') return;
  // Un desplazamiento provocado por el propio Tab no quita el tooltip del teclado.
  if (!apuntar(e) && actual?.modo === 'teclado') return;
  cambiar(buscarAncla(e.target as Element), 'raton');
}

/** Red para los botones desactivados, por si el navegador no les manda pointerover. */
function alMover(e: PointerEvent): void {
  if (e.pointerType === 'touch') return;
  const movido = apuntar(e);
  if (actual?.modo === 'raton' && actual.el.contains(e.target as Node)) return;
  if (!movido && actual?.modo === 'teclado') return;
  cambiar(buscarAncla(e.target as Element), 'raton');
}

function alPulsar(e: PointerEvent): void {
  entradaTeclado = false;
  if (e.pointerType === 'touch') return;
  apuntar(e);
  cambiar(buscarAncla(e.target as Element), 'raton');
  callar();
}

function alTeclear(e: KeyboardEvent): void {
  if (['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock'].includes(e.key)) return;
  entradaTeclado = true;
  // Sin preventDefault: Escape sigue cerrando lo que tenga que cerrar.
  if (actual?.modo === 'raton') callar();
  else if (e.key === 'Escape') cerrar();
}

function alEnfocar(e: FocusEvent): void {
  const el = e.target;
  if (!entradaTeclado || !(el instanceof Element) || !el.matches(':focus-visible')) return;
  cambiar(buscarAncla(el), 'teclado');
}

function salir(): void {
  dentro = false;
  cerrar();
}

/** Sustituye los tooltips del navegador en este documento. */
export function iniciarAyudas(): void {
  if (caja) return;
  caja = document.createElement('div');
  caja.className = 'ayuda';
  caja.id = ID;
  caja.setAttribute('role', 'tooltip');
  caja.setAttribute('popover', 'manual');
  document.body.append(caja);

  observador = new MutationObserver(alMutar);
  observador.observe(document.documentElement, { childList: true, subtree: true, attributeFilter: ['title'] });

  window.addEventListener('pointerover', alSenalar);
  window.addEventListener('pointermove', alMover, { passive: true });
  window.addEventListener('pointerdown', alPulsar, true);
  window.addEventListener('pointerout', (e) => {
    // Sin destino: el ratón sale del documento (si el elemento sigue ahí; si no, es un repintado).
    if (e.pointerType !== 'touch' && !e.relatedTarget && (e.target as Node).isConnected) salir();
  });
  document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') salir(); });
  window.addEventListener('keydown', alTeclear, true);
  window.addEventListener('focusin', alEnfocar);
  window.addEventListener('focusout', () => { if (actual?.modo === 'teclado') cerrar(); });
  // El overlay nunca tiene el foco: perderlo solo cierra, el ratón puede seguir dentro.
  window.addEventListener('blur', cerrar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') salir(); });
  window.addEventListener('scroll', programarRevision, { capture: true, passive: true });
  window.addEventListener('resize', programarRevision);
}
