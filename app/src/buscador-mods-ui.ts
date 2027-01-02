// Componente combobox reutilizable de búsqueda de mods estilo PoE2 Trade.
// Funciona tanto en la ventana principal como en el overlay, sin dependencias externas.
import './buscador-mods.css';
import { tx } from './i18n';
import { buscarOpcionesMod, type OpcionBuscadorMod } from './buscador-mods';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface OpcionesBuscadorModsUI {
  placeholder?: string;
  ariaLabel?: string;
  /** Devuelve las opciones actuales (síncrono o asíncrono, p. ej. al cargar stats del trade). */
  obtenerOpciones: (verTodos: boolean) => OpcionBuscadorMod[] | Promise<OpcionBuscadorMod[]>;
  /** Si es true y no hay resultados en modo filtrado, ofrece un botón para ver todos los mods del trade. */
  permiteVerTodos?: boolean;
  /** Texto cuando no hay coincidencias. */
  textoVacio?: string;
  /** Límite de resultados visibles en el desplegable. */
  limite?: number;
  /** Al seleccionar una opción con clic o Enter. */
  alElegir: (opcion: OpcionBuscadorMod) => void;
  /** Si es true, mantiene el texto de la opción elegida en el input (p. ej. selector de objetivo en Craft). */
  conservarTexto?: boolean;
  /** Valor inicial del input (cuando conservarTexto = true). */
  valorInicial?: string;
  /** Deshabilita el input. */
  deshabilitado?: boolean;
  /** Clase CSS extra para el contenedor raíz. */
  clase?: string;
  /** ID del input para asociarlo a un <label for="..."> externo. */
  inputId?: string;
}

export interface ControladorBuscadorMods {
  elemento: HTMLElement;
  input: HTMLInputElement;
  establecerValor: (texto: string) => void;
  establecerDeshabilitado: (deshabilitado: boolean) => void;
  abrir: () => void;
  cerrar: () => void;
  enfocar: () => void;
  destruir: () => void;
}

let contadorId = 0;

export function crearBuscadorMods(op: OpcionesBuscadorModsUI): ControladorBuscadorMods {
  const uid = `bmod-${++contadorId}`;
  const limite = op.limite ?? 150;
  const raiz = document.createElement('div');
  raiz.className = `bmod${op.clase ? ` ${op.clase}` : ''}`;

  const placeholder = op.placeholder ?? tx('+ Añadir filtro de mod (p. ej. max life, fire res)…');
  const ariaLabel = op.ariaLabel ?? tx('Buscar mod');
  const inputId = op.inputId ?? `${uid}-input`;

  raiz.innerHTML = `<div class="bmod-ctrl">
      <input type="text" id="${esc(inputId)}" class="bmod-input" role="combobox" aria-autocomplete="list"
        aria-expanded="false" aria-controls="${uid}-list" aria-label="${esc(ariaLabel)}"
        autocomplete="off" spellcheck="false" placeholder="${esc(placeholder)}"
        value="${esc(op.valorInicial ?? '')}"${op.deshabilitado ? ' disabled' : ''}>
      <button type="button" class="bmod-clear" tabindex="-1" aria-label="${esc(tx('Limpiar búsqueda'))}" title="${esc(tx('Limpiar búsqueda'))}" hidden>×</button>
      <button type="button" class="bmod-chev" tabindex="-1" aria-label="${esc(ariaLabel)}"${op.deshabilitado ? ' disabled' : ''}>˅</button>
    </div>
    <div class="bmod-menu" id="${uid}-list" role="listbox" hidden></div>`;

  const input = raiz.querySelector<HTMLInputElement>('.bmod-input')!;
  const btnClear = raiz.querySelector<HTMLButtonElement>('.bmod-clear')!;
  const btnChev = raiz.querySelector<HTMLButtonElement>('.bmod-chev')!;
  const menu = raiz.querySelector<HTMLElement>('.bmod-menu')!;

  let abierto = false;
  let verTodos = false;
  let activoIdx = -1;
  let seq = 0;
  let visibles: OpcionBuscadorMod[] = [];
  let textoConfirmado = op.conservarTexto ? (op.valorInicial ?? '') : '';

  const actualizarClear = () => {
    btnClear.hidden = input.disabled || !input.value.trim();
  };
  actualizarClear();

  const actualizarActivo = () => {
    const botones = menu.querySelectorAll<HTMLButtonElement>('[data-bmod-idx]');
    botones.forEach((b, i) => {
      const es = i === activoIdx;
      b.classList.toggle('is-active', es);
      b.setAttribute('aria-selected', String(es));
      if (es) {
        input.setAttribute('aria-activedescendant', b.id);
        b.scrollIntoView?.({ block: 'nearest' });
      }
    });
    if (activoIdx < 0) input.removeAttribute('aria-activedescendant');
  };

  const posicionarMenu = () => {
    if (typeof window === 'undefined') return;
    const rect = raiz.getBoundingClientRect();
    const abajo = window.innerHeight - rect.bottom - 10;
    const arriba = rect.top - 10;
    const haciaArriba = abajo < 200 && arriba > abajo;
    menu.classList.toggle('is-arriba', haciaArriba);
    menu.style.maxHeight = `${Math.max(150, Math.min(320, Math.floor(haciaArriba ? arriba : abajo)))}px`;
  };

  const cerrar = () => {
    seq++;
    abierto = false;
    activoIdx = -1;
    verTodos = false;
    menu.hidden = true;
    menu.innerHTML = '';
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    btnChev.textContent = '˅';
  };

  const elegir = (opcion: OpcionBuscadorMod) => {
    if (op.conservarTexto) {
      textoConfirmado = opcion.texto;
      input.value = opcion.texto;
    } else {
      input.value = '';
    }
    actualizarClear();
    cerrar();
    op.alElegir(opcion);
  };

  async function renderMenu(consultaManual?: string): Promise<void> {
    if (input.disabled) return;
    const mio = ++seq;
    abierto = true;
    menu.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    btnChev.textContent = '˄';
    posicionarMenu();

    let lista: OpcionBuscadorMod[];
    try {
      const posible = op.obtenerOpciones(verTodos);
      if (posible instanceof Promise) {
        menu.innerHTML = `<div class="bmod-estado">${esc(tx('Cargando…'))}</div>`;
        lista = await posible;
      } else {
        lista = posible;
      }
    } catch (e) {
      if (mio !== seq) return;
      menu.innerHTML = `<div class="bmod-estado is-error">${esc(e instanceof Error ? e.message : String(e))}</div>`;
      visibles = [];
      activoIdx = -1;
      return;
    }
    if (mio !== seq) return;

    const consulta = consultaManual !== undefined
      ? consultaManual
      : (op.conservarTexto && input.value === textoConfirmado ? '' : input.value);
    const res = buscarOpcionesMod(lista, consulta, limite);
    visibles = [];
    let html = '';

    for (const g of res.grupos) {
      html += `<div class="bmod-grupo" role="presentation">${esc(g.etiqueta)}</div>`;
      for (const item of g.items) {
        const idx = visibles.length;
        visibles.push(item.opcion);
        const badge = item.opcion.badge
          ? `<i class="bmod-badge bmod-badge-${esc(item.opcion.badgeClase ?? item.opcion.badge)}">${esc(item.opcion.badge)}</i>`
          : '';
        const detalle = item.opcion.detalle ? `<span class="bmod-det">${esc(item.opcion.detalle)}</span>` : '';
        html += `<button type="button" id="${uid}-op-${idx}" class="bmod-op" role="option" aria-selected="false" tabindex="-1" data-bmod-idx="${idx}">${badge}<span class="bmod-op-txt">${item.textoHtml}</span>${detalle}</button>`;
      }
    }

    if (res.truncado > 0) {
      html += `<div class="bmod-pie">${esc(tx`+${res.truncado} más: escribe para afinar la búsqueda`)}</div>`;
    }

    if (!visibles.length) {
      const textoVacio = op.textoVacio ?? tx('Ningún mod compatible coincide. Escríbelo en inglés (p. ej. max life).');
      const btnTodos = op.permiteVerTodos && !verTodos
        ? `<button type="button" class="bmod-ver-todos" data-bmod-todos="1">${esc(tx('Mostrar todos los del trade'))}</button>`
        : '';
      html = `<div class="bmod-estado">${esc(textoVacio)}${btnTodos}</div>`;
      activoIdx = -1;
    } else {
      activoIdx = 0;
    }

    menu.innerHTML = html;
    posicionarMenu();
    actualizarActivo();
  }

  const onInput = () => {
    if (op.conservarTexto && input.value !== textoConfirmado) textoConfirmado = '';
    actualizarClear();
    void renderMenu();
  };

  const onFocus = () => {
    if (op.conservarTexto && input.value) input.select();
    if (!abierto) void renderMenu();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!abierto) return void renderMenu();
      if (visibles.length) {
        activoIdx = (activoIdx + 1) % visibles.length;
        actualizarActivo();
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!abierto) return void renderMenu();
      if (visibles.length) {
        activoIdx = activoIdx <= 0 ? visibles.length - 1 : activoIdx - 1;
        actualizarActivo();
      }
      return;
    }
    if (e.key === 'Enter') {
      if (!abierto) return;
      e.preventDefault();
      const elegido = visibles[activoIdx >= 0 ? activoIdx : 0];
      if (elegido) elegir(elegido);
      return;
    }
    if (e.key === 'Escape') {
      if (abierto) {
        e.preventDefault();
        e.stopPropagation();
        cerrar();
      } else if (input.value && !op.conservarTexto) {
        e.preventDefault();
        input.value = '';
        actualizarClear();
      }
    }
  };

  const onMenuMouseDown = (e: MouseEvent) => {
    // Evitar que el input pierda foco antes de procesar el clic en una opción.
    e.preventDefault();
  };

  const onMenuClick = (e: MouseEvent) => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    if (t.closest('[data-bmod-todos]')) {
      verTodos = true;
      void renderMenu();
      return;
    }
    const btn = t.closest<HTMLButtonElement>('[data-bmod-idx]');
    if (!btn) return;
    const opcion = visibles[Number(btn.dataset.bmodIdx)];
    if (opcion) elegir(opcion);
  };

  const onMenuMouseMove = (e: MouseEvent) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-bmod-idx]');
    if (!btn) return;
    const idx = Number(btn.dataset.bmodIdx);
    if (Number.isInteger(idx) && idx !== activoIdx) {
      activoIdx = idx;
      actualizarActivo();
    }
  };

  const onClearClick = () => {
    input.value = '';
    textoConfirmado = '';
    actualizarClear();
    input.focus();
    void renderMenu('');
  };

  const onChevClick = () => {
    if (input.disabled) return;
    if (abierto) cerrar();
    else {
      input.focus();
      void renderMenu();
    }
  };

  const onDocClick = (e: MouseEvent) => {
    if (abierto && e.target instanceof Node && !raiz.contains(e.target)) cerrar();
  };

  input.addEventListener('input', onInput);
  input.addEventListener('focus', onFocus);
  input.addEventListener('keydown', onKeyDown);
  menu.addEventListener('mousedown', onMenuMouseDown);
  menu.addEventListener('click', onMenuClick);
  menu.addEventListener('mousemove', onMenuMouseMove);
  btnClear.addEventListener('click', onClearClick);
  btnChev.addEventListener('click', onChevClick);
  if (typeof document !== 'undefined') document.addEventListener('click', onDocClick);

  return {
    elemento: raiz,
    input,
    establecerValor(texto: string) {
      textoConfirmado = op.conservarTexto ? texto : '';
      input.value = texto;
      actualizarClear();
    },
    establecerDeshabilitado(deshabilitado: boolean) {
      input.disabled = deshabilitado;
      btnChev.disabled = deshabilitado;
      if (deshabilitado) cerrar();
      actualizarClear();
    },
    abrir() {
      void renderMenu();
    },
    cerrar,
    enfocar() {
      input.focus();
    },
    destruir() {
      if (typeof document !== 'undefined') document.removeEventListener('click', onDocClick);
      cerrar();
    },
  };
}
