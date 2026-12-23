// Editor de atajos de teclado en Ajustes de la ventana principal y barra lateral «Atajos rápidos».
// Guarda únicamente las claves de atajos (ver ACCIONES_ATAJO) en localStorage ('ajustes')
// sin alterar el resto de ajustes compartidos con el overlay.
import { tx } from '../i18n';
import {
  ACCIONES_ATAJO,
  ATAJOS_POR_DEFECTO,
  COPIA_JUEGO,
  type AccionAtajo,
  comboDeEvento,
  enviarAtajos,
  formatearAtajo,
  leerAtajos,
} from '../atajos';
import { validarConComandos } from '../chat-ajustes';

export type MapaAtajos = Record<AccionAtajo, string>;

export type InvocadorAtajos = (cmd: string, args: Record<string, unknown>) => Promise<unknown>;

export type ErroresAtajos = Partial<Record<AccionAtajo, string>> & { general?: string };

export interface AlmacenamientoAtajos {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

export type ResultadoCambioAtajos =
  | { ok: true; atajos: MapaAtajos }
  | { ok: false; error: string };

export interface EstadoRenderAtajos {
  capturando?: AccionAtajo | null;
  errores?: ErroresAtajos;
  guardando?: boolean;
}

export interface OpcionesEditorAtajos {
  panelEl: HTMLElement;
  sidebarEl?: HTMLElement | null;
  invocar?: InvocadorAtajos;
  storage?: AlmacenamientoAtajos;
  alAvisar?: (mensaje: string) => void;
  /** Tras guardar un cambio: los textos que nombran una tecla se actualizan. */
  alGuardar?: () => void;
}

export interface ControladorEditorAtajos {
  refrescar: () => void;
  destruir: () => void;
}

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function storagePorDefecto(): AlmacenamientoAtajos | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}

function esAccionAtajo(v: string): v is AccionAtajo {
  return ACCIONES_ATAJO.some((a) => a.clave === v);
}

/** Lee los atajos desde localStorage ('ajustes'), aplicando valores por defecto si faltan. */
export function leerAtajosGuardados(
  storage: AlmacenamientoAtajos | undefined = storagePorDefecto(),
): MapaAtajos {
  if (!storage) return { ...ATAJOS_POR_DEFECTO };
  try {
    const raw = storage.getItem('ajustes');
    if (!raw) return { ...ATAJOS_POR_DEFECTO };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...ATAJOS_POR_DEFECTO };
    }
    return leerAtajos(parsed as Partial<Record<AccionAtajo, unknown>>);
  } catch {
    return { ...ATAJOS_POR_DEFECTO };
  }
}

/** Guarda solo las claves de atajos dentro del objeto JSON de localStorage ('ajustes'). */
export function guardarAtajosGuardados(
  atajos: MapaAtajos,
  storage: AlmacenamientoAtajos | undefined = storagePorDefecto(),
): void {
  if (!storage) return;
  try {
    const raw = storage.getItem('ajustes');
    let obj: Record<string, unknown> = {};
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    }
    for (const { clave } of ACCIONES_ATAJO) {
      obj[clave] = atajos[clave];
    }
    storage.setItem('ajustes', JSON.stringify(obj));
  } catch {
    // Ignorar errores de cuota o JSON en localStorage.
  }
}

/**
 * Valida los nuevos atajos, los envía al núcleo (si `invocar` está disponible, es decir, en Tauri)
 * y solo guarda en localStorage si todo va bien.
 */
export async function aplicarAtajos(
  nuevos: MapaAtajos,
  invocar?: InvocadorAtajos,
  storage: AlmacenamientoAtajos | undefined = storagePorDefecto(),
): Promise<ResultadoCambioAtajos> {
  const errValidacion = validarConComandos(nuevos, storage);
  if (errValidacion) {
    return { ok: false, error: errValidacion };
  }
  if (invocar) {
    try {
      await enviarAtajos(invocar, nuevos);
    } catch (err) {
      const mensaje =
        typeof err === 'string'
          ? err
          : err instanceof Error
            ? err.message
            : String(err);
      return { ok: false, error: mensaje || tx('No se pudo configurar el atajo') };
    }
  }
  const copia: MapaAtajos = { ...nuevos };
  guardarAtajosGuardados(copia, storage);
  return { ok: true, atajos: copia };
}

/** Renderiza el contenido completo del panel «Atajos de teclado» en Ajustes. */
export function renderPanelAtajos(
  atajos: MapaAtajos,
  estado: EstadoRenderAtajos = {},
): string {
  const { capturando = null, errores = {}, guardando = false } = estado;
  const errorGeneralHtml = errores.general
    ? `<div class="atajo-error atajo-error-general" role="alert">${esc(errores.general)}</div>`
    : '';

  const filasAcciones = ACCIONES_ATAJO.map(({ clave, etiqueta, ayuda }) => {
    const combo = atajos[clave];
    const esCap = capturando === clave;
    const error = errores[clave];
    const btnTexto = esCap ? tx('Pulsa la combinación…') : formatearAtajo(combo);
    const btnClases = [
      'kbd',
      'atajo-btn',
      esCap ? 'is-capturing' : '',
      !combo && !esCap ? 'is-empty' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const btnTitulo = esCap
      ? tx('Pulsa la combinación de teclas (clic fuera para cancelar)')
      : tx('Pulsa para cambiar este atajo');
    const errorHtml = error ? `<div class="atajo-error" role="alert">${esc(error)}</div>` : '';

    return `
      <div class="setting-row atajo-row${error ? ' has-error' : ''}" data-atajo-row="${clave}">
        <div class="atajo-row-main">
          <div class="atajo-info" title="${esc(ayuda)}">${esc(etiqueta)}</div>
          <div class="atajo-controles">
            <button type="button" class="${btnClases}" data-atajo-capturar="${clave}" aria-pressed="${esCap}"${guardando ? ' disabled' : ''} title="${esc(btnTitulo)}">${esc(btnTexto)}</button>
            <button type="button" class="atajo-limpiar" data-atajo-limpiar="${clave}"${!combo || combo === COPIA_JUEGO || guardando ? ' disabled' : ''} title="${clave === 'atajoAnalizar' ? tx('Volver a Ctrl+C') : tx('Quitar atajo')}" aria-label="${clave === 'atajoAnalizar' ? tx('Volver a Ctrl+C en') : tx('Quitar atajo de')} ${esc(etiqueta)}">✕</button>
          </div>
        </div>
        ${errorHtml}
      </div>
    `;
  }).join('');

  return `
    <div class="panel-title">
      <span>${tx`Atajos de teclado`}</span>
      <span class="panel-title-right">
        <button type="button" data-atajo-reset${guardando ? ' disabled' : ''}>${tx`Restablecer`}</button>
      </span>
    </div>
    ${errorGeneralHtml}
    ${filasAcciones}
    <details class="aj-ayuda">
      <summary>${tx`Cuándo funciona cada uno`}</summary>
      ${ACCIONES_ATAJO.map(({ etiqueta, ayuda }) => `<p>${esc(etiqueta)} · ${esc(ayuda)}.</p>`).join('')}
    </details>
  `;
}

/** Renderiza la barra lateral «Atajos rápidos» (los configurados que no estén vacíos). */
export function renderAtajosRapidos(atajos: MapaAtajos): string {
  const filas = ACCIONES_ATAJO.filter(({ clave }) => Boolean(atajos[clave]))
    .map(
      ({ clave, etiqueta, corta }) =>
        `<div class="atajo-fila"><span>${esc(corta ?? etiqueta)}</span><span class="kbd">${esc(formatearAtajo(atajos[clave]))}</span></div>`,
    )
    .join('');
  return `<div class="nav-group-label">${tx`Atajos rápidos`}</div>${filas}`;
}

/** Conecta el editor interactivo de atajos en Ajustes y mantiene sincronizada la barra lateral. */
export function iniciarEditorAtajos(opts: OpcionesEditorAtajos): ControladorEditorAtajos {
  const { panelEl, sidebarEl, invocar, storage, alAvisar, alGuardar } = opts;
  let atajos: MapaAtajos = leerAtajosGuardados(storage);
  let capturando: AccionAtajo | null = null;
  let errores: ErroresAtajos = {};
  let guardando = false;

  function pintar(): void {
    panelEl.innerHTML = renderPanelAtajos(atajos, { capturando, errores, guardando });
    if (sidebarEl) {
      sidebarEl.innerHTML = renderAtajosRapidos(atajos);
    }
  }

  function actualizarBotonCapturaDom(clave: AccionAtajo, activo: boolean): HTMLButtonElement | null {
    const btn = panelEl.querySelector<HTMLButtonElement>(`[data-atajo-capturar="${clave}"]`);
    if (!btn) return null;
    const combo = atajos[clave];
    btn.classList.toggle('is-capturing', activo);
    btn.classList.toggle('is-empty', !activo && !combo);
    btn.setAttribute('aria-pressed', String(activo));
    btn.title = activo
      ? tx('Pulsa la combinación de teclas (clic fuera para cancelar)')
      : tx('Pulsa para cambiar este atajo');
    btn.textContent = activo ? tx('Pulsa la combinación…') : formatearAtajo(combo);
    return btn;
  }

  function cancelarCaptura(): void {
    if (!capturando) return;
    const previa = capturando;
    capturando = null;
    actualizarBotonCapturaDom(previa, false);
  }

  function iniciarCaptura(clave: AccionAtajo): void {
    if (guardando) return;
    if (capturando === clave) {
      cancelarCaptura();
      return;
    }
    if (capturando) {
      cancelarCaptura();
    }
    if (errores[clave] || errores.general) {
      const siguientes: ErroresAtajos = { ...errores };
      delete siguientes[clave];
      delete siguientes.general;
      errores = siguientes;
      pintar();
    }
    capturando = clave;
    const btn = actualizarBotonCapturaDom(clave, true);
    btn?.focus();
  }

  async function guardarCambio(
    nuevos: MapaAtajos,
    claveError: AccionAtajo | 'general',
    avisoOk?: string,
  ): Promise<void> {
    if (guardando) return;
    guardando = true;
    capturando = null;
    pintar();
    try {
      const res = await aplicarAtajos(nuevos, invocar, storage);
      if (res.ok) {
        atajos = res.atajos;
        errores = {};
        alGuardar?.();
        if (avisoOk) alAvisar?.(avisoOk);
      } else {
        errores = claveError === 'general' ? { general: res.error } : { [claveError]: res.error };
      }
    } finally {
      guardando = false;
      pintar();
    }
  }

  function onPanelClick(e: MouseEvent): void {
    const el = e.target;
    if (!(el instanceof Element)) return;

    const btnCap = el.closest<HTMLElement>('[data-atajo-capturar]');
    if (btnCap) {
      const clave = btnCap.dataset.atajoCapturar;
      if (clave && esAccionAtajo(clave)) {
        iniciarCaptura(clave);
      }
      return;
    }

    const btnLimpiar = el.closest<HTMLElement>('[data-atajo-limpiar]');
    if (btnLimpiar) {
      const clave = btnLimpiar.dataset.atajoLimpiar;
      if (clave && esAccionAtajo(clave)) {
        const nuevos: MapaAtajos = { ...atajos, [clave]: clave === 'atajoAnalizar' ? COPIA_JUEGO : '' };
        void guardarCambio(nuevos, clave);
      }
      return;
    }

    if (el.closest('[data-atajo-reset]')) {
      const nuevos: MapaAtajos = { ...ATAJOS_POR_DEFECTO };
      void guardarCambio(nuevos, 'general', tx('Atajos restablecidos por defecto.'));
    }
  }

  function onWindowKeyDown(e: KeyboardEvent): void {
    if (!capturando) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    const combo = comboDeEvento(e);
    if (!combo) return;
    const clave = capturando;
    const nuevos: MapaAtajos = { ...atajos, [clave]: combo };
    void guardarCambio(nuevos, clave);
  }

  function onDocumentMouseDown(e: MouseEvent): void {
    if (!capturando) return;
    const target = e.target;
    if (target instanceof Element && target.closest(`[data-atajo-capturar="${capturando}"]`)) {
      return;
    }
    cancelarCaptura();
  }

  function onPanelFocusOut(e: FocusEvent): void {
    if (!capturando) return;
    const btn = panelEl.querySelector<HTMLButtonElement>(`[data-atajo-capturar="${capturando}"]`);
    if (e.target === btn) {
      cancelarCaptura();
    }
  }

  function onWindowBlur(): void {
    cancelarCaptura();
  }

  function onStorage(ev: StorageEvent): void {
    if (ev.key !== 'ajustes') return;
    const actualizados = leerAtajosGuardados(storage);
    const cambio = ACCIONES_ATAJO.some(({ clave }) => actualizados[clave] !== atajos[clave]);
    if (!cambio) return;
    atajos = actualizados;
    capturando = null;
    errores = {};
    pintar();
  }

  panelEl.addEventListener('click', onPanelClick);
  panelEl.addEventListener('focusout', onPanelFocusOut);
  document.addEventListener('mousedown', onDocumentMouseDown, true);
  window.addEventListener('keydown', onWindowKeyDown, true);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('storage', onStorage);

  pintar();

  return {
    refrescar() {
      atajos = leerAtajosGuardados(storage);
      capturando = null;
      pintar();
    },
    destruir() {
      panelEl.removeEventListener('click', onPanelClick);
      panelEl.removeEventListener('focusout', onPanelFocusOut);
      document.removeEventListener('mousedown', onDocumentMouseDown, true);
      window.removeEventListener('keydown', onWindowKeyDown, true);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('storage', onStorage);
    },
  };
}
