// Mapa del árbol de pasivas con el arte del juego, sobre <canvas>, para comparar la build con una guía.
import { urlArte } from '../arte';
import type { Arbol, Pasiva } from '../comparar-guia';
import { archivoFondo, cargarArte, dibujarArte, imagenArte, posicionArte } from './arte-arbol';

export type EstadoNodo = 'igual' | 'falta' | 'sobra' | 'set';
/** Pasiva de la build o de la guía, con su nodo de `Arbol.nodos`. */
export type NodoMapa = Pasiva & { nodo: number; estado: EstadoNodo };

export interface MapaArbol {
  pintar(arbol: Arbol, nodos: readonly NodoMapa[]): void;
  destacar(ids: readonly string[]): void;
  /** Centra y enseña la ficha de cualquier nodo del árbol (asignado o no) por su nombre visible. */
  destacarNombre?(nombre: string): void;
}

interface Punto {
  x: number;
  y: number;
}

/** Un nodo listo para dibujar. */
interface Nodo extends Punto {
  rIcono: number;
  rMarco: number;
  icono: number;
  marco: number;
  marcoCogido: number;
  /** Nombre y efectos, una línea cada uno. */
  texto: string;
  /** Tipo de cabecera PoE2 para la ficha del nodo. */
  tipoCabecera: string;
  pasiva?: NodoMapa;
}

const anillosCache = new Map<string, HTMLImageElement>();
function imagenAnillo(nombre: string, alCargar: () => void): HTMLImageElement | undefined {
  let img = anillosCache.get(nombre);
  if (!img && typeof Image !== 'undefined') {
    const src = urlArte(nombre);
    if (!src) return undefined;
    img = new Image();
    img.addEventListener('load', alCargar);
    img.src = src;
    anillosCache.set(nombre, img);
  }
  return img?.complete && img.naturalWidth ? img : undefined;
}

function tipoCabeceraDePasiva(p?: Pasiva): string {
  if (!p) return 'normal';
  if (p.tipo === 'ascendencia') return 'ascendancy';
  if (p.tipo === 'clave') return 'keystone';
  if (p.tipo === 'notable') return 'notable';
  if (p.tipo === 'joya') return 'jewel';
  return 'normal';
}

/** Transformación mundo → pantalla: pantalla = mundo * escala + d. */
export interface Encuadre {
  escala: number;
  dx: number;
  dy: number;
}

const TAU = Math.PI * 2;
const ESCALA_MIN = 0.01;
const ESCALA_MAX = 0.6;
const ESCALA_ENCUADRE = 0.12;
/** Por debajo, los nodos de fondo son puntos: a ese tamaño el icono no se distingue. */
const ESCALA_ARTE = 0.035;
/** Radio mínimo en pantalla de las pasivas de la build y de la guía, pequeñas y grandes. */
const RADIO_MINIMO = [4, 8] as const;
const PASO_TECLA = 48;

/** Ajusta y centra la caja de los nodos sin dividir por cero (escala máxima 0.12). */
export function encuadrar(
  nodos: readonly { x: number; y: number }[],
  ancho: number,
  alto: number,
  margen = 28,
): Encuadre {
  if (nodos.length === 0) return { escala: 0.02, dx: ancho / 2, dy: alto / 2 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const n of nodos) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
  }
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const utilX = Math.max(1, ancho - margen * 2);
  const utilY = Math.max(1, alto - margen * 2);
  const sx = spanX > 0 ? utilX / spanX : ESCALA_ENCUADRE;
  const sy = spanY > 0 ? utilY / spanY : ESCALA_ENCUADRE;
  const escala = Math.min(ESCALA_ENCUADRE, sx, sy);
  return {
    escala,
    dx: ancho / 2 - ((minX + maxX) / 2) * escala,
    dy: alto / 2 - ((minY + maxY) / 2) * escala,
  };
}

/** Zoom manteniendo fijo el punto de pantalla (px, py); escala acotada. */
export function acercar(e: Encuadre, factor: number, px: number, py: number): Encuadre {
  const escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, e.escala * factor));
  const r = e.escala > 0 ? escala / e.escala : 1;
  return {
    escala,
    dx: px - (px - e.dx) * r,
    dy: py - (py - e.dy) * r,
  };
}

/** Devuelve el nodo más cercano a (px, py) dentro del radio en píxeles. */
export function nodoEn<T extends Punto>(
  nodos: readonly T[],
  e: Encuadre,
  px: number,
  py: number,
  radio = 12,
): T | undefined {
  const maxD2 = radio * radio;
  let mejor: T | undefined;
  let mejorD2 = Infinity;
  for (const n of nodos) {
    const dx = n.x * e.escala + e.dx - px;
    const dy = n.y * e.escala + e.dy - py;
    const d2 = dx * dx + dy * dy;
    if (d2 <= maxD2 && d2 < mejorD2) {
      mejorD2 = d2;
      mejor = n;
    }
  }
  return mejor;
}

function leerCss(cs: CSSStyleDeclaration, ...vars: string[]): string {
  for (const v of vars) {
    const val = cs.getPropertyValue(v).trim();
    if (val) return val;
  }
  return '';
}

function leerNodos(arbol: Arbol, pasivas: readonly NodoMapa[]): Nodo[] {
  const [n, nombre] = [arbol.nodos, (i: number) => arbol.nombres[i - 1]];
  const nodos: Nodo[] = [];
  for (let i = 0; i + 6 < n.length; i += 7) {
    const idx = i / 7;
    nodos.push({
      x: n[i], y: n[i + 1], rIcono: n[i + 2], rMarco: n[i + 3],
      icono: posicionArte('iconos', nombre(n[i + 4])), marco: posicionArte('marcos', nombre(n[i + 5])), marcoCogido: posicionArte('marcos', nombre(n[i + 6])),
      texto: arbol.textos?.[(arbol.texto?.[idx] ?? 0) - 1] ?? '',
      tipoCabecera: arbol.tipos?.[idx] ?? 'normal',
    });
  }
  for (const p of pasivas) {
    if (nodos[p.nodo]) {
      nodos[p.nodo].pasiva = p;
      if (!arbol.tipos?.[p.nodo]) nodos[p.nodo].tipoCabecera = tipoCabeceraDePasiva(p);
    }
  }
  return nodos;
}

/** Añade al trazo la línea número `i`, recta o en arco. */
function trazar(t: Path2D, l: readonly number[], i: number): void {
  const [x1, y1, x2, y2, arco, cx, cy] = l.slice(i * 7, i * 7 + 7);
  t.moveTo(x1, y1);
  if (!arco) return t.lineTo(x2, y2);
  const [a, b] = [Math.atan2(y1 - cy, x1 - cx), Math.atan2(y2 - cy, x2 - cx)];
  t.arc(cx, cy, Math.hypot(x1 - cx, y1 - cy), a, b, (b - a + TAU * 2) % TAU > Math.PI);
}

function crearBoton(simbolo: string, alPulsar: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = simbolo;
  b.addEventListener('click', alPulsar);
  return b;
}

/** Crea el mapa del árbol dentro de `raiz` con controles de zoom, pan, teclado y ficha. */
export function crearMapaArbol(
  raiz: HTMLElement,
  etiqueta: string,
  textoEstado: (p: NodoMapa) => string,
): MapaArbol {
  const lienzo = document.createElement('canvas');
  lienzo.className = 'arbol-lienzo';
  lienzo.setAttribute('role', 'img');
  lienzo.tabIndex = 0;
  lienzo.setAttribute('aria-label', etiqueta);

  const botones = document.createElement('div');
  botones.className = 'arbol-botones';
  const ficha = document.createElement('div');
  ficha.className = 'arbol-ficha';
  ficha.hidden = true;

  let arbolActual: Arbol | undefined;
  let nodos: Nodo[] = [];
  /** Los de la build y la guía, los grandes al final para que queden encima. */
  let propios: Nodo[] = [];
  let mapaNodos = new Map<string, Nodo>();
  let conjunto = '';
  const trazos: Record<'fondo' | 'igual' | 'sobra' | 'falta', Path2D> = { fondo: new Path2D(), igual: new Path2D(), sobra: new Path2D(), falta: new Path2D() };

  let ancho = 0;
  let alto = 0;
  let dpr = 1;
  let encuadre: Encuadre = { escala: 0.02, dx: 0, dy: 0 };
  let pendienteEncuadre = false;
  let rafId = 0;
  let nodoFicha: Nodo | undefined;
  let nodoDestacadoExterno: Nodo | undefined;
  let arrastre: { id: number; x: number; y: number; movio: boolean } | null = null;
  const destacados = new Set<string>();

  function ocultarFicha(): void {
    if (!ficha.hidden) ficha.hidden = true;
    nodoFicha = undefined;
  }

  /** Junto al punto (cx, cy) del lienzo, con la cabecera oficial de PoE2/PoB2 según tipo de nodo. */
  function mostrarFicha(n: Nodo, cx: number, cy: number): void {
    const p = n.pasiva;
    const [nombre, ...efectos] = p ? [p.nombre, ...(p.stats ?? '').split('\n')] : n.texto.split('\n');
    if (!nombre) return ocultarFicha();
    if (nodoFicha !== n) {
      nodoFicha = n;
      ficha.dataset.pasTipo = n.tipoCabecera || 'normal';
      const cab = document.createElement('div');
      cab.className = 'arbol-ficha-cab';
      const titulo = document.createElement('strong');
      titulo.className = 'arbol-ficha-nombre';
      titulo.textContent = nombre;
      cab.append(titulo);

      const cuerpo = document.createElement('div');
      cuerpo.className = 'arbol-ficha-cuerpo';
      const est = p && textoEstado(p);
      if (est) {
        const dEst = document.createElement('div');
        dEst.className = 'arbol-ficha-estado';
        dEst.textContent = est;
        cuerpo.append(dEst);
      }
      for (const linea of efectos) {
        const txt = linea.trim();
        if (!txt) continue;
        const dStat = document.createElement('div');
        dStat.className = 'arbol-ficha-stat';
        dStat.textContent = txt;
        cuerpo.append(dStat);
      }
      if (p?.nota) {
        const dNota = document.createElement('div');
        dNota.className = 'arbol-ficha-estado';
        dNota.textContent = p.nota;
        cuerpo.append(dNota);
      }
      ficha.replaceChildren(cab, cuerpo);
    }
    ficha.hidden = false;

    const rRaiz = raiz.getBoundingClientRect();
    const fw = ficha.offsetWidth;
    const fh = ficha.offsetHeight;
    let x = cx + 14;
    let y = cy + 14;
    if (x + fw > rRaiz.width - 6) x = cx - fw - 14;
    if (y + fh > rRaiz.height - 6) y = cy - fh - 14;
    x = Math.max(6, Math.min(x, Math.max(6, rRaiz.width - fw - 6)));
    y = Math.max(6, Math.min(y, Math.max(6, rRaiz.height - fh - 6)));
    ficha.style.left = `${Math.round(x)}px`;
    ficha.style.top = `${Math.round(y)}px`;
  }

  /** La build entera, con el medallón de la clase. */
  function todo(): readonly Punto[] {
    const r = arbolActual?.fondo?.radio;
    return r ? [...propios, { x: -r, y: -r }, { x: r, y: r }] : propios;
  }

  function nodosParaEncuadre(): readonly Punto[] {
    const sel = [...destacados].flatMap((id) => mapaNodos.get(id) ?? []);
    return sel.length ? sel : todo();
  }

  function aplicarEncuadre(objetivo: readonly { x: number; y: number }[]): void {
    if (ancho <= 0 || alto <= 0) {
      pendienteEncuadre = true;
      return;
    }
    encuadre = encuadrar(objetivo, ancho, alto);
    pendienteEncuadre = false;
  }

  function programarDibujo(): void {
    if (rafId || ancho <= 0 || alto <= 0) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      dibujar();
    });
  }

  const radioEnPantalla = (n: Nodo, r: number): number => Math.max(r * encuadre.escala, (n.pasiva?.grande ? RADIO_MINIMO[1] : RADIO_MINIMO[0]) * (r / n.rMarco));

  function dibujar(): void {
    const ctx = lienzo.getContext('2d');
    if (!ctx || ancho <= 0 || alto <= 0) return;
    // Los colores del tema se releen en cada dibujo; el fondo es siempre oscuro, como el del juego.
    const cs = getComputedStyle(raiz);
    const color: Record<EstadoNodo, string> = {
      igual: '#d8b765',
      falta: leerCss(cs, '--good') || '#7fa36b',
      sobra: leerCss(cs, '--bad') || '#b5524a',
      set: leerCss(cs, '--warn') || '#c49a52',
    };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#07080b';
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    if (!arbolActual) return;
    const { escala, dx, dy } = encuadre;

    // En coordenadas del árbol: el medallón de la clase, su anillo y las conexiones.
    ctx.setTransform(escala * dpr, 0, 0, escala * dpr, dx * dpr, dy * dpr);
    ctx.imageSmoothingQuality = 'high';
    const { fondo } = arbolActual;
    if (fondo) {
      const centrada = (img: HTMLImageElement | undefined, r: number) => img && ctx.drawImage(img, -r, -r, r * 2, r * 2);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, fondo.radio, 0, TAU);
      ctx.clip();
      ctx.globalAlpha = 0.7; // que se lean las pasivas de la ascendencia, que van encima
      centrada(imagenArte(archivoFondo(fondo.imagen)), fondo.radio);
      ctx.restore();
      if (fondo.anillo) {
        centrada(imagenArte('anillo'), fondo.anillo);
        if (fondo.angulo !== undefined) {
          ctx.save();
          ctx.rotate(fondo.angulo);
          centrada(imagenArte('anillo-activo'), fondo.anillo);
          ctx.restore();
        }
      }
    }
    const grosor = Math.max(8, 1 / escala);
    ctx.strokeStyle = '#4d4a45';
    ctx.lineWidth = grosor;
    ctx.stroke(trazos.fondo);
    for (const estado of ['igual', 'sobra', 'falta'] as const) {
      ctx.strokeStyle = color[estado];
      ctx.lineWidth = Math.max(16, 2.2 / escala);
      ctx.stroke(trazos[estado]);
    }

    // Radios de joyas equipadas (ShadedOuterRing / ShadedInnerRing oficiales de PoB2).
    if (arbolActual.radios?.length) {
      const outA = imagenAnillo('ShadedOuterRing', programarDibujo);
      const outB = imagenAnillo('ShadedOuterRingFlipped', programarDibujo);
      const inA = imagenAnillo('ShadedInnerRing', programarDibujo);
      const inB = imagenAnillo('ShadedInnerRingFlipped', programarDibujo);
      const dibujarAnillo = (img: HTMLImageElement | undefined, cx: number, cy: number, r: number, ang: number) => {
        if (!img || r <= 0) return;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.drawImage(img, -r, -r, r * 2, r * 2);
        ctx.restore();
      };
      ctx.save();
      ctx.globalAlpha = 0.65;
      for (const rad of arbolActual.radios) {
        if (outA || outB) {
          dibujarAnillo(outA, rad.x, rad.y, rad.outer, -0.7);
          dibujarAnillo(outB, rad.x, rad.y, rad.outer, 0.7);
        } else {
          ctx.strokeStyle = 'rgba(200, 168, 92, 0.55)';
          ctx.lineWidth = Math.max(14, 2 / escala);
          ctx.beginPath();
          ctx.arc(rad.x, rad.y, rad.outer, 0, TAU);
          ctx.stroke();
        }
        if (rad.inner && rad.inner > 0) {
          dibujarAnillo(inA, rad.x, rad.y, rad.inner, -0.7);
          dibujarAnillo(inB, rad.x, rad.y, rad.inner, 0.7);
        }
      }
      ctx.restore();
    }

    // Los nodos, en píxeles.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'low';
    const visible = (n: Nodo): boolean => {
      const [x, y, m] = [n.x * escala + dx, n.y * escala + dy, n.rMarco * escala + 14];
      return x > -m && x < ancho + m && y > -m && y < alto + m;
    };
    if (escala < ESCALA_ARTE) {
      ctx.fillStyle = '#6b675f';
      ctx.beginPath();
      for (const n of nodos) {
        if (n.pasiva || !visible(n)) continue;
        const [x, y, r] = [n.x * escala + dx, n.y * escala + dy, Math.max(1, n.rIcono * escala * 0.7)];
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
    } else {
      for (const n of nodos) if (!n.pasiva && visible(n)) dibujarNodo(ctx, n, n.rIcono * escala, n.rMarco * escala, '#6b675f');
    }
    for (const n of propios) {
      if (!visible(n)) continue;
      const estado = n.pasiva!.estado;
      const [x, y] = [n.x * escala + dx, n.y * escala + dy];
      const r = radioEnPantalla(n, n.rMarco);
      dibujarNodo(ctx, n, radioEnPantalla(n, n.rIcono), r, color[estado]);
      if (estado !== 'igual') {
        // Además del color, la forma del aro: entero si falta, a trazos si sobra y a puntos si está en otro set.
        ctx.strokeStyle = color[estado];
        ctx.lineWidth = Math.max(2, r * 0.13);
        const tramo = (TAU * (r + 1)) / (estado === 'sobra' ? 8 : 24);
        ctx.setLineDash(estado === 'falta' ? [] : [tramo * 0.6, tramo * 0.4]);
        ctx.beginPath();
        ctx.arc(x, y, r + 1, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (destacados.has(n.pasiva!.id)) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x, y, r + 7, 0, TAU);
        ctx.stroke();
      }
    }
    if (nodoDestacadoExterno && visible(nodoDestacadoExterno)) {
      const n = nodoDestacadoExterno;
      const [x, y] = [n.x * escala + dx, n.y * escala + dy];
      const r = Math.max(n.rMarco * escala, RADIO_MINIMO[1]);
      ctx.strokeStyle = '#e3c26e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, y, r + 7, 0, TAU);
      ctx.stroke();
    }
  }

  function dibujarNodo(ctx: CanvasRenderingContext2D, n: Nodo, rIcono: number, rMarco: number, reserva: string): void {
    const [x, y] = [n.x * encuadre.escala + encuadre.dx, n.y * encuadre.escala + encuadre.dy];
    const estado = n.pasiva?.estado;
    const cogida = estado !== undefined && estado !== 'falta';
    ctx.globalAlpha = estado ? 1 : 0.5;
    const conIcono = dibujarArte(ctx, 'iconos', n.icono, x, y, rIcono, rIcono * 2 * dpr);
    const conMarco = dibujarArte(ctx, 'marcos', cogida ? n.marcoCogido : n.marco, x, y, rMarco, rMarco * 2 * dpr);
    if (!conIcono && !conMarco) {
      ctx.fillStyle = reserva;
      ctx.beginPath();
      ctx.arc(x, y, rIcono * 0.7, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function redimensionar(): void {
    const w = Math.round(lienzo.clientWidth || raiz.clientWidth);
    const h = Math.round(lienzo.clientHeight || raiz.clientHeight);
    if (w <= 0 || h <= 0) return;

    const nuevoDpr = window.devicePixelRatio || 1;
    const cambioTam = w !== ancho || h !== alto;
    const prevW = ancho;
    const prevH = alto;
    ancho = w;
    alto = h;
    dpr = nuevoDpr;

    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (lienzo.width !== pw || lienzo.height !== ph) {
      lienzo.width = pw;
      lienzo.height = ph;
    }

    if (pendienteEncuadre && arbolActual) {
      aplicarEncuadre(nodosParaEncuadre());
    } else if (cambioTam && prevW > 0 && prevH > 0) {
      encuadre = {
        escala: encuadre.escala,
        dx: encuadre.dx + (w - prevW) / 2,
        dy: encuadre.dy + (h - prevH) / 2,
      };
    }
    programarDibujo();
  }

  function posLienzo(ev: MouseEvent): [number, number] {
    const r = lienzo.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top];
  }

  function zoomCentro(factor: number): void {
    encuadre = acercar(encuadre, factor, ancho / 2, alto / 2);
    ocultarFicha();
    programarDibujo();
  }

  function encuadrarBuild(): void {
    aplicarEncuadre(todo());
    ocultarFicha();
    programarDibujo();
  }

  botones.append(
    crearBoton('+', () => zoomCentro(1.3)),
    crearBoton('−', () => zoomCentro(1 / 1.3)),
    crearBoton('⤢', encuadrarBuild),
  );
  raiz.replaceChildren(lienzo, botones, ficha);

  // Interacción con puntero: arrastrar para mover, hover para ficha.
  lienzo.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    lienzo.focus({ preventScroll: true });
    arrastre = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, movio: false };
    lienzo.setPointerCapture(ev.pointerId);
    ocultarFicha();
  });

  lienzo.addEventListener('pointermove', (ev) => {
    if (arrastre && ev.pointerId === arrastre.id) {
      const dx = ev.clientX - arrastre.x;
      const dy = ev.clientY - arrastre.y;
      if (!arrastre.movio && Math.hypot(dx, dy) > 2) {
        arrastre.movio = true;
        destacados.clear();
      }
      arrastre.x = ev.clientX;
      arrastre.y = ev.clientY;
      encuadre = { escala: encuadre.escala, dx: encuadre.dx + dx, dy: encuadre.dy + dy };
      lienzo.style.cursor = 'grabbing';
      ocultarFicha();
      programarDibujo();
      return;
    }
    senalar(ev);
  });

  /** Enseña la ficha del nodo que hay bajo el puntero: antes los de la build y la guía, que se dibujan más grandes. */
  function senalar(ev: PointerEvent): void {
    const [px, py] = posLienzo(ev);
    const n = nodoEn(propios, encuadre, px, py, Math.max(12, 40 * encuadre.escala))
      ?? (encuadre.escala < ESCALA_ARTE ? undefined : nodoEn(nodos, encuadre, px, py, Math.max(6, 54 * encuadre.escala)));
    lienzo.style.cursor = n ? 'pointer' : '';
    if (n) mostrarFicha(n, px, py);
    else ocultarFicha();
  }

  function soltarArrastre(ev: PointerEvent): void {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    if (lienzo.hasPointerCapture(ev.pointerId)) lienzo.releasePointerCapture(ev.pointerId);
    const clic = !arrastre.movio && ev.type === 'pointerup';
    arrastre = null;
    lienzo.style.cursor = '';
    if (clic) senalar(ev);
  }

  lienzo.addEventListener('pointerup', soltarArrastre);
  lienzo.addEventListener('pointercancel', soltarArrastre);
  lienzo.addEventListener('pointerleave', () => {
    if (!arrastre) {
      lienzo.style.cursor = '';
      ocultarFicha();
    }
  });

  // Rueda: solo hace zoom si se pulsa Ctrl o el lienzo tiene el foco.
  lienzo.addEventListener(
    'wheel',
    (ev) => {
      if ((!ev.ctrlKey && document.activeElement !== lienzo) || ev.deltaY === 0) return;
      ev.preventDefault();
      const [px, py] = posLienzo(ev);
      encuadre = acercar(encuadre, ev.deltaY < 0 ? 1.18 : 1 / 1.18, px, py);
      ocultarFicha();
      programarDibujo();
    },
    { passive: false },
  );

  lienzo.addEventListener('dblclick', (ev) => {
    const [px, py] = posLienzo(ev);
    encuadre = acercar(encuadre, 1.6, px, py);
    ocultarFicha();
    programarDibujo();
  });

  lienzo.addEventListener('keydown', (ev) => {
    if (ev.key === '+' || ev.key === '=') {
      ev.preventDefault();
      zoomCentro(1.25);
    } else if (ev.key === '-' || ev.key === '_' || ev.key === '−') {
      ev.preventDefault();
      zoomCentro(1 / 1.25);
    } else if (ev.key === '0') {
      ev.preventDefault();
      encuadrarBuild();
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      encuadre = { ...encuadre, dy: encuadre.dy + PASO_TECLA };
      ocultarFicha();
      programarDibujo();
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      encuadre = { ...encuadre, dy: encuadre.dy - PASO_TECLA };
      ocultarFicha();
      programarDibujo();
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      encuadre = { ...encuadre, dx: encuadre.dx + PASO_TECLA };
      ocultarFicha();
      programarDibujo();
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      encuadre = { ...encuadre, dx: encuadre.dx - PASO_TECLA };
      ocultarFicha();
      programarDibujo();
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(redimensionar).observe(raiz);
  }
  redimensionar();

  cargarArte(programarDibujo);

  return {
    pintar(arbol, pasivas) {
      arbolActual = arbol;
      nodos = leerNodos(arbol, pasivas);
      propios = nodos.filter((n) => n.pasiva).sort((a, b) => a.rMarco - b.rMarco);
      mapaNodos = new Map(propios.map((n) => [n.pasiva!.id, n]));

      const deBuild = new Map<number, 'igual' | 'sobra' | 'falta'>();
      for (const [a, b, linea] of arbol.aristas) {
        const estados = [mapaNodos.get(a)?.pasiva?.estado, mapaNodos.get(b)?.pasiva?.estado];
        deBuild.set(linea, estados.includes('falta') ? 'falta' : estados.includes('sobra') ? 'sobra' : 'igual');
      }
      for (const k of Object.keys(trazos) as Array<keyof typeof trazos>) trazos[k] = new Path2D();
      for (let i = 0; i < arbol.lineas.length / 7; i++) trazar(trazos[deBuild.get(i) ?? 'fondo'], arbol.lineas, i);

      ocultarFicha();
      const nuevo = [...mapaNodos.keys()].sort().join();
      if (nuevo !== conjunto) {
        conjunto = nuevo;
        destacados.clear();
        aplicarEncuadre(todo());
      }
      programarDibujo();
    },

    destacar(ids) {
      nodoDestacadoExterno = undefined;
      destacados.clear();
      for (const id of ids) if (mapaNodos.has(id)) destacados.add(id);
      aplicarEncuadre(nodosParaEncuadre());
      programarDibujo();
      // La última es a la que se quiere llegar.
      const n = mapaNodos.get([...destacados].at(-1) ?? '');
      ocultarFicha();
      if (n && !pendienteEncuadre) mostrarFicha(n, n.x * encuadre.escala + encuadre.dx, n.y * encuadre.escala + encuadre.dy);
    },

    destacarNombre(nombre) {
      const buscado = nombre.trim().toLowerCase();
      if (!buscado) return;
      const encontrado = nodos.find((n) => (n.pasiva?.nombre ?? n.texto.split('\n')[0] ?? '').trim().toLowerCase() === buscado);
      if (!encontrado) return;
      destacados.clear();
      nodoDestacadoExterno = encontrado;
      encuadre = {
        escala: Math.max(encuadre.escala, 0.14),
        dx: ancho / 2 - encontrado.x * Math.max(encuadre.escala, 0.14),
        dy: alto / 2 - encontrado.y * Math.max(encuadre.escala, 0.14),
      };
      programarDibujo();
      ocultarFicha();
      if (!pendienteEncuadre) mostrarFicha(encontrado, ancho / 2, alto / 2);
    },
  };
}
