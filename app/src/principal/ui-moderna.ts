import { precioHtml, textoConSiglas } from '../precio-html';
import { COMA, LOCAL, leerNumero, tx } from '../i18n';
import { etiquetaVeredictoMapa, simboloVeredictoMapa, type VeredictoMapa } from '../mapas';
import { tituloDe } from '../ayudas';
/**
 * Interacciones modernas de la ventana principal:
 * - Barra lateral agrupada, colapsable y con badges en vivo
 * - Submenús contextuales en Crafteo, Mapas y Ajustes (sin interferir con `hidden`)
 * - Inspector lateral deslizable bajo demanda desde la barra superior o el Historial
 * - Conversor rápido de divisas al pulsar la tasa en la barra superior
 * - Paleta rápida de comandos (Ctrl+K)
 */

export const CLAVE_SIDEBAR = 'onmypath.ui.sidebarColapsada';

export interface ComandoPaleta {
  id: string;
  titulo: string;
  categoria: string;
  palabrasClave?: string;
  ejecutar: () => void;
}

export interface OpcionesUiModerna {
  irAVista: (vista: string) => void;
  alCambiarSubtabPersonaje?: (tab: string) => void;
  obtenerTasaDivEx: () => number;
  obtenerTasaDivChaos?: () => number;
}

export interface ControladorUiModerna {
  abrirInspector: () => void;
  cerrarInspector: () => void;
  alternarInspector: () => void;
  alternarSidebar: () => void;
  activarSubtabPersonaje: (tab: string) => void;
  activarSubtabCrafteo: (tab: string) => void;
  activarSubtabMapas: (tab: string) => void;
  activarSubtabAjustes: (tab: string) => void;
  alCambiarVista: (vista: string) => void;
  leerTemplo: (
    png: Blob,
    opciones?: {
      siguienteTurno?: boolean;
      recompensas?: string[];
      resaltadas?: number[];
      tablero?: Record<number, { id?: string } | null>;
    },
  ) => void;
  sincronizarDesdeDom: () => void;
}

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function convertirDivAEx(div: number, tasa: number): number {
  if (!Number.isFinite(div) || !Number.isFinite(tasa) || div < 0 || tasa <= 0) return 0;
  return Math.round(div * tasa * 10) / 10;
}

export function convertirExADiv(ex: number, tasa: number): number {
  if (!Number.isFinite(ex) || !Number.isFinite(tasa) || ex < 0 || tasa <= 0) return 0;
  return Math.round((ex / tasa) * 100) / 100;
}

export function convertirDivisas(
  desde: 'div' | 'ex' | 'chaos',
  valor: number,
  tasaEx: number,
  tasaChaos: number,
): { div: number | null; ex: number | null; chaos: number | null } {
  if (!Number.isFinite(valor) || valor < 0) return { div: null, ex: null, chaos: null };
  const hayEx = Number.isFinite(tasaEx) && tasaEx > 0;
  const hayChaos = Number.isFinite(tasaChaos) && tasaChaos > 0;
  if (desde === 'div') {
    return {
      div: valor,
      ex: hayEx ? convertirDivAEx(valor, tasaEx) : null,
      chaos: hayChaos ? convertirDivAEx(valor, tasaChaos) : null,
    };
  }
  if (desde === 'ex') {
    if (!hayEx) return { div: null, ex: valor, chaos: null };
    const divExacto = valor / tasaEx;
    return {
      div: convertirExADiv(valor, tasaEx),
      ex: valor,
      chaos: hayChaos ? convertirDivAEx(divExacto, tasaChaos) : null,
    };
  }
  if (!hayChaos) return { div: null, ex: null, chaos: valor };
  const divExacto = valor / tasaChaos;
  return {
    div: convertirExADiv(valor, tasaChaos),
    ex: hayEx ? convertirDivAEx(divExacto, tasaEx) : null,
    chaos: valor,
  };
}

export function extraerTasaDivEx(texto: string | null | undefined, respaldo = 0): number {
  if (!texto) return respaldo;
  const m = texto.match(/=\s*([0-9]+(?:[.,][0-9]+)?)/);
  if (!m) return respaldo;
  const n = Number.parseFloat(m[1].replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : respaldo;
}

export function filtrarComandos(comandos: readonly ComandoPaleta[], consulta: string): ComandoPaleta[] {
  const q = normalizarTexto(consulta);
  if (!q) return [...comandos];
  const tokens = q.split(/\s+/).filter(Boolean);
  return comandos.filter((cmd) => {
    const pajar = normalizarTexto(`${cmd.titulo} ${cmd.categoria} ${cmd.palabrasClave ?? ''}`);
    return tokens.every((t) => pajar.includes(t));
  });
}

export function clasePuntoRareza(rareza: string): string {
  const r = normalizarTexto(rareza);
  if (r.includes('unique') || r.includes('unico')) return 'r-unique';
  if (r.includes('magic') || r.includes('magico')) return 'r-magic';
  if (r.includes('gem') || r.includes('gema')) return 'r-gem';
  if (r.includes('currency') || r.includes('divisa')) return 'r-currency';
  if (r.includes('normal') || r.includes('white')) return 'r-normal';
  return 'r-rare';
}

function leerSidebarColapsada(): boolean {
  try {
    return localStorage.getItem(CLAVE_SIDEBAR) === '1';
  } catch {
    return false;
  }
}

function guardarSidebarColapsada(colapsada: boolean): void {
  try {
    localStorage.setItem(CLAVE_SIDEBAR, colapsada ? '1' : '0');
  } catch {
    /* sin almacenamiento disponible */
  }
}

export interface PanelBuscable {
  titulo: string;
  /** Texto del panel fuera de sus filas: explicaciones comunes y ayudas plegadas. */
  suelto: string;
  filas: readonly string[];
}

/**
 * Filas de un panel de Ajustes que se enseñan al buscar, o null si el panel no coincide. Sin mirar mayúsculas ni acentos;
 * si coincide el título o el texto común del panel, valen todas.
 */
export function filasQueCoinciden(panel: PanelBuscable, consulta: string): boolean[] | null {
  const q = normalizarTexto(consulta);
  const contiene = (t: string) => normalizarTexto(t).replace(/\s+/g, ' ').includes(q);
  const filas = panel.filas.map(contiene);
  if (filas.some(Boolean) && !contiene(panel.titulo)) return filas;
  return contiene(panel.titulo) || contiene(panel.suelto) ? filas.map(() => true) : null;
}

/** Texto en el que se busca: lo escrito y también los nombres de los símbolos y los campos. */
function textoBuscable(el: Element): string {
  const nombres = [el, ...el.querySelectorAll('[title], [aria-label], [placeholder]')]
    .flatMap((e) => ['title', 'aria-label', 'placeholder'].map((a) => (a === 'title' ? tituloDe(e) : e.getAttribute(a) ?? '')));
  return [el.textContent ?? '', ...nombres].join(' ');
}

/** Las pestañas que se unieron a otra siguen valiendo para quien las abra por su nombre de antes. */
const TABS_AJUSTES_UNIDAS: Record<string, string> = { atajos: 'lectura' };

function aplicarGrupoSubtabs(
  tabSelector: string,
  panelSelector: string,
  tabAttr: string,
  panelAttr: string,
  activo: string,
): void {
  document.querySelectorAll<HTMLElement>(tabSelector).forEach((btn) => {
    const esActivo = btn.getAttribute(tabAttr) === activo;
    btn.classList.toggle('is-active', esActivo);
    btn.setAttribute('aria-selected', esActivo ? 'true' : 'false');
  });
  document.querySelectorAll<HTMLElement>(panelSelector).forEach((panel) => {
    const coincide = panel.getAttribute(panelAttr) === activo;
    panel.classList.toggle('is-subtab-hidden', !coincide);
  });
}

function ponerBadge(
  id: string,
  texto: string,
  tono?: 'is-gold' | 'is-good' | 'is-bad' | 'is-warn' | 'is-igual',
  opts?: { titulo?: string; simbolo?: boolean },
): void {
  const el = document.getElementById(id);
  if (!el) return;
  const limpio = texto.trim();
  const base = id.includes('precio') || id.includes('crafteo') || id.includes('stash') || id.includes('historial')
    ? 'nav-badge num'
    : 'nav-badge';
  if (!limpio || limpio === '—' || limpio === tx('Sin lectura')) {
    el.hidden = true;
    el.textContent = '';
    el.removeAttribute('title');
    el.className = base;
    return;
  }
  el.hidden = false;
  el.textContent = limpio;
  if (opts?.titulo) el.title = opts.titulo;
  else el.removeAttribute('title');
  const clases = [base];
  if (tono) clases.push(tono);
  if (opts?.simbolo) clases.push('is-sym');
  el.className = clases.join(' ');
}

/** Símbolo y color del veredicto de «¿Me mejora?»; undefined si aún no hay (sin item, calculando…). */
export function simboloVeredicto(texto: string): { simbolo: string; tono?: 'is-good' | 'is-bad' | 'is-warn' | 'is-igual' } | undefined {
  const v = normalizarTexto(texto);
  if (v.includes('empeora') || v.includes('downgrade')) return { simbolo: '▼', tono: 'is-bad' };
  if (v.includes('mejora') || v.includes('upgrade')) return { simbolo: '▲', tono: 'is-good' };
  if (v.includes('mixto') || v.includes('mixed') || v.includes('lateral') || v.includes('sidegrade')) return { simbolo: '±', tono: 'is-warn' };
  if (v.includes('igual') || v === 'same') return { simbolo: '=', tono: 'is-igual' };
  return undefined;
}

function acortarPrecioBadge(texto: string): string {
  const t = texto.trim();
  if (!t || t === '—' || /sin datos|sin precio|no data|no price/i.test(t)) return '';
  const m = t.match(/([0-9]+(?:[.,][0-9]+)?)\s*(div|ex|chaos|mirror)/i);
  if (!m) return t.length <= 9 ? t : '';
  // En el menú no caben decimales de cifras grandes: «184,5 div» → «185 div».
  const n = leerNumero(m[1]);
  const cifra = Number.isFinite(n) && n >= 10 ? Math.round(n).toLocaleString(LOCAL) : m[1];
  return `${cifra} ${m[2].toLowerCase()}`;
}

export function iniciarUiModerna(opciones: OpcionesUiModerna): ControladorUiModerna {
  const workspaceEl = document.getElementById('workspace');
  const btnSidebar = document.getElementById('btn-toggle-sidebar');
  const pillItem = document.getElementById('topbar-item-pill');
  const toggleItem = document.getElementById('topbar-item-toggle') ?? pillItem;
  const btnCloseInspector = document.getElementById('btn-close-inspector');

  // 1. Barra lateral colapsable
  let sidebarColapsada = leerSidebarColapsada();
  const aplicarSidebar = () => {
    workspaceEl?.classList.toggle('sidebar-collapsed', sidebarColapsada);
    btnSidebar?.setAttribute('aria-expanded', sidebarColapsada ? 'false' : 'true');
  };
  aplicarSidebar();

  const alternarSidebar = () => {
    sidebarColapsada = !sidebarColapsada;
    guardarSidebarColapsada(sidebarColapsada);
    aplicarSidebar();
  };
  btnSidebar?.addEventListener('click', alternarSidebar);

  // 2. Inspector deslizable bajo demanda
  const sincronizarEstadoInspector = () => {
    const abierto = Boolean(workspaceEl && !workspaceEl.classList.contains('hide-inspector'));
    pillItem?.classList.toggle('is-open', abierto);
    toggleItem?.setAttribute('aria-expanded', abierto ? 'true' : 'false');
  };

  const abrirInspector = () => {
    workspaceEl?.classList.remove('hide-inspector');
    sincronizarEstadoInspector();
  };

  const cerrarInspector = () => {
    workspaceEl?.classList.add('hide-inspector');
    sincronizarEstadoInspector();
  };

  const alternarInspector = () => {
    if (!workspaceEl) return;
    if (workspaceEl.classList.contains('hide-inspector')) abrirInspector();
    else cerrarInspector();
  };

  toggleItem?.addEventListener('click', alternarInspector);
  btnCloseInspector?.addEventListener('click', cerrarInspector);

  // Abrir el inspector automáticamente al hacer clic sobre una fila del Historial
  const historyBody = document.getElementById('history-table-body');
  historyBody?.addEventListener('click', (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target || target.closest('button, a')) return;
    if (target.closest('tr[data-item-id], tr[data-real-hist-idx]')) {
      abrirInspector();
    }
  });

  // 3. Submenús de Personaje, Crafteo, Mapas y Ajustes
  let tabPersonajeActual = 'equipo';
  let tabCrafteoElegida = 'afijos'; // la que eligió el usuario: se recupera cuando vuelve a estar disponible
  let tabMapasActual = 'sesion';
  let tabAjustesActual = 'overlay';

  const activarSubtabPersonaje = (pedida: string) => {
    const tab = pedida === 'upgrade' ? 'equipo' : pedida;
    tabPersonajeActual = tab;
    aplicarGrupoSubtabs(
      '#personaje-subtabs [data-personaje-tab]',
      '#view-personaje [data-personaje-panel]',
      'data-personaje-tab',
      'data-personaje-panel',
      tab,
    );
    opciones.alCambiarSubtabPersonaje?.(tab);
  };

  /** Planificador y Emulador solo tienen pestaña con un item crafteable; mientras tanto se ve Afijos. El resto no necesita item. */
  const sincronizarTabsCrafteo = () => {
    const disponibles: Record<string, boolean> = { afijos: true, copiar: true, guardados: true, instilling: true, forja: true };
    for (const [tab, idPanel] of [['planificador', 'craft-planner-grid'], ['emulador', 'craft-emulador']]) {
      const panel = document.getElementById(idPanel);
      const boton = document.querySelector<HTMLElement>(`#craft-subtabs [data-craft-tab="${tab}"]`);
      disponibles[tab] = Boolean(panel && !panel.hidden);
      if (boton) boton.hidden = !disponibles[tab];
    }
    mostrarTabCrafteo(disponibles[tabCrafteoElegida] ? tabCrafteoElegida : 'afijos');
  };

  const activarSubtabCrafteo = (tab: string) => {
    tabCrafteoElegida = tab;
    sincronizarTabsCrafteo();
  };

  const mostrarTabCrafteo = (tab: string) => {
    aplicarGrupoSubtabs(
      '#craft-subtabs [data-craft-tab]',
      '#view-crafteo [data-craft-panel]',
      'data-craft-tab',
      'data-craft-panel',
      tab,
    );
    // El item y su base solo cuentan aquí: el resto de pestañas va por su lado.
    document.getElementById('craft-item-panel')?.classList.toggle('is-subtab-hidden', !['afijos', 'planificador', 'emulador'].includes(tab));
  };

  const activarSubtabMapas = (tab: string) => {
    tabMapasActual = tab;
    aplicarGrupoSubtabs(
      '#mapas-subtabs [data-mapas-tab]',
      '#view-mapas [data-mapas-panel]',
      'data-mapas-tab',
      'data-mapas-panel',
      tab,
    );
  };

  /** El planificador del templo se carga la primera vez que se abre. Con el foco dentro, Ctrl+V pega la captura en él. */
  const abrirTemplo = () => {
    const marco = document.getElementById('templo-marco') as HTMLIFrameElement | null;
    if (!marco) return;
    if (!marco.hasAttribute('src')) {
      marco.addEventListener('load', () => marco.focus(), { once: true });
      marco.src = marco.dataset.src!;
    } else marco.focus();
  };

  /** Abre el planificador con una captura del juego ya leída, para revisarla y aplicarla. */
  const leerTemplo = (
    png: Blob,
    opcionesTemplo?: {
      siguienteTurno?: boolean;
      recompensas?: string[];
      resaltadas?: number[];
      tablero?: Record<number, { id?: string } | null>;
    },
  ) => {
    opciones.irAVista('templo');
    const marco = document.getElementById('templo-marco') as HTMLIFrameElement;
    const entregar = () => void marco.contentWindow?.recibirCaptura?.(png, opcionesTemplo);
    if (marco.contentWindow?.recibirCaptura) entregar();
    else marco.addEventListener('load', entregar, { once: true });
  };

  const inputBuscarAjustes = document.getElementById('ajustes-buscar') as HTMLInputElement | null;
  const bannerBuscarAjustes = document.getElementById('ajustes-buscar-banner');
  const rejillaAjustes = document.getElementById('ajustes-rejilla');
  const textoBuscarAjustes = document.getElementById('ajustes-buscar-texto');
  const btnLimpiarBuscarAjustes = document.getElementById('ajustes-buscar-limpiar');

  const limpiarFiltroAjustes = () => {
    if (bannerBuscarAjustes) bannerBuscarAjustes.hidden = true;
    rejillaAjustes?.classList.remove('is-buscando');
    rejillaAjustes?.querySelectorAll<HTMLElement>('.is-search-hidden').forEach((el) => {
      el.classList.remove('is-search-hidden');
    });
    rejillaAjustes?.querySelectorAll<HTMLDetailsElement>('details[data-abierto-al-buscar]').forEach((d) => {
      d.open = false;
      delete d.dataset.abiertoAlBuscar;
    });
  };

  const filtrarAjustes = (bruto: string) => {
    limpiarFiltroAjustes();
    const q = normalizarTexto(bruto);
    if (!q) {
      activarSubtabAjustes(tabAjustesActual);
      return;
    }
    let encontrados = 0;
    rejillaAjustes?.classList.add('is-buscando');
    rejillaAjustes?.querySelectorAll<HTMLElement>('[data-ajustes-panel]').forEach((bloque) => {
      let coincide = false;
      bloque.querySelectorAll<HTMLElement>('.panel').forEach((panel) => {
        // Lo que la app mantiene oculto (hidden) no se busca ni se enseña.
        const filas = Array.from(panel.querySelectorAll<HTMLElement>('.setting-row')).filter((f) => !f.hidden);
        const titulo = panel.querySelector<HTMLElement>('.panel-title');
        const sueltos = Array.from(panel.children).filter((el) => el !== titulo && !el.matches('.setting-row') && !el.querySelector('.setting-row'));
        const visibles = filasQueCoinciden({
          titulo: titulo ? textoBuscable(titulo) : '',
          suelto: sueltos.map(textoBuscable).join(' '),
          filas: filas.map(textoBuscable),
        }, q);
        panel.classList.toggle('is-search-hidden', !visibles);
        if (!visibles) return;
        coincide = true;
        filas.forEach((f, i) => f.classList.toggle('is-search-hidden', !visibles[i]));
        encontrados += Math.max(1, visibles.filter(Boolean).length);
        // Si lo buscado está plegado, se abre mientras dura la búsqueda.
        panel.querySelectorAll<HTMLDetailsElement>('details:not([open])').forEach((d) => {
          if (d.closest('.is-search-hidden')) return;
          const plegado = Array.from(d.children).filter((el) => el.tagName !== 'SUMMARY').map((el) => el.textContent).join(' ');
          if (!normalizarTexto(plegado).includes(q)) return;
          d.open = true;
          d.dataset.abiertoAlBuscar = '';
        });
      });
      bloque.classList.toggle('is-subtab-hidden', !coincide);
    });
    document.querySelectorAll<HTMLElement>('#ajustes-subnav [data-ajustes-tab]').forEach((btn) => {
      btn.classList.remove('is-active');
      btn.setAttribute('aria-selected', 'false');
    });
    if (textoBuscarAjustes) {
      textoBuscarAjustes.textContent = encontrados === 0
        ? tx('Sin ajustes que coincidan')
        : encontrados === 1
          ? tx('1 ajuste encontrado')
          : tx`${encontrados} ajustes encontrados`;
    }
    if (bannerBuscarAjustes) bannerBuscarAjustes.hidden = false;
  };

  const activarSubtabAjustes = (pedida: string) => {
    const tab = TABS_AJUSTES_UNIDAS[pedida] ?? pedida;
    limpiarFiltroAjustes();
    if (inputBuscarAjustes) inputBuscarAjustes.value = '';
    tabAjustesActual = tab;
    aplicarGrupoSubtabs(
      '#ajustes-subnav [data-ajustes-tab]',
      '#view-ajustes [data-ajustes-panel]',
      'data-ajustes-tab',
      'data-ajustes-panel',
      tab,
    );
  };

  inputBuscarAjustes?.addEventListener('input', () => {
    filtrarAjustes(inputBuscarAjustes.value);
  });
  // Los paneles que se rellenan solos (atajos, chat, archivos) se vuelven a filtrar si cambian a mitad de una búsqueda.
  if (rejillaAjustes) {
    new MutationObserver(() => {
      if (inputBuscarAjustes?.value.trim()) filtrarAjustes(inputBuscarAjustes.value);
    }).observe(rejillaAjustes, { childList: true, subtree: true });
  }
  btnLimpiarBuscarAjustes?.addEventListener('click', () => {
    activarSubtabAjustes(tabAjustesActual);
    inputBuscarAjustes?.focus();
  });

  document.querySelectorAll<HTMLElement>('#personaje-subtabs [data-personaje-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.personajeTab;
      if (tab) activarSubtabPersonaje(tab);
    });
  });

  document.addEventListener('click', (ev) => {
    const tab = (ev.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-personaje-ir]')?.dataset.personajeIr;
    if (tab) activarSubtabPersonaje(tab);
  }, true);

  document.querySelectorAll<HTMLElement>('#craft-subtabs [data-craft-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.craftTab;
      if (tab) activarSubtabCrafteo(tab);
    });
  });

  document.querySelectorAll<HTMLElement>('#mapas-subtabs [data-mapas-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.mapasTab;
      if (tab) activarSubtabMapas(tab);
    });
  });

  // Los botones de Inicio que llevan a Mapas abren la pestaña de la que hablan («Ver en Mapas» → chequeo del waystone).
  document.addEventListener('click', (ev) => {
    const tab = (ev.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-mapas-ir]')?.dataset.mapasIr;
    if (tab) activarSubtabMapas(tab);
  }, true);

  document.querySelectorAll<HTMLElement>('#ajustes-subnav [data-ajustes-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.ajustesTab;
      if (tab) activarSubtabAjustes(tab);
    });
  });


  activarSubtabPersonaje(tabPersonajeActual);
  activarSubtabCrafteo(tabCrafteoElegida);
  activarSubtabMapas(tabMapasActual);
  activarSubtabAjustes(tabAjustesActual);

  // 4. Conversor rápido de divisas en la barra superior
  const btnRate = document.getElementById('price-rate-summary');
  const btnCalc = document.getElementById('btn-rate-converter');
  const popRate = document.getElementById('rate-converter-popover');
  const inputDiv = document.getElementById('conv-div-input') as HTMLInputElement | null;
  const inputEx = document.getElementById('conv-ex-input') as HTMLInputElement | null;
  const inputChaos = document.getElementById('conv-chaos-input') as HTMLInputElement | null;
  const footRate = document.getElementById('rate-conv-foot');

  const tasaActual = (): number => {
    const t = opciones.obtenerTasaDivEx();
    if (Number.isFinite(t) && t > 0) return t;
    return extraerTasaDivEx(btnRate?.textContent);
  };

  const tasaChaosActual = (): number => {
    const t = opciones.obtenerTasaDivChaos?.() ?? 0;
    return Number.isFinite(t) && t > 0 ? t : 0;
  };

  const refrescarConversor = (desde: 'div' | 'ex' | 'chaos' = 'div') => {
    const tasaEx = tasaActual();
    const tasaChaos = tasaChaosActual();
    if (footRate) {
      const partes: string[] = [];
      if (tasaEx > 0) partes.push(`${tasaEx.toFixed(1).replace('.', COMA)} ex`);
      if (tasaChaos > 0) partes.push(`${tasaChaos.toFixed(1).replace('.', COMA)} c`);
      footRate.textContent = partes.length
        ? tx`Tasa activa: 1 div = ${partes.join(' · ')}`
        : tx('Aún no hay cambio de poe.ninja');
    }
    const origen = desde === 'div' ? inputDiv : desde === 'ex' ? inputEx : inputChaos;
    const valor = Number.parseFloat(origen?.value ?? '');
    const res = convertirDivisas(desde, valor, tasaEx, tasaChaos);
    if (desde !== 'div' && inputDiv) inputDiv.value = res.div === null ? '' : String(res.div);
    if (desde !== 'ex' && inputEx) inputEx.value = res.ex === null ? '' : String(res.ex);
    if (desde !== 'chaos' && inputChaos) inputChaos.value = res.chaos === null ? '' : String(res.chaos);
  };

  const cerrarConversor = () => {
    if (!popRate || popRate.hidden) return;
    popRate.hidden = true;
    btnCalc?.setAttribute('aria-expanded', 'false');
  };

  const alternarConversor = () => {
    if (!popRate) return;
    const abrir = popRate.hidden;
    popRate.hidden = !abrir;
    btnCalc?.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    if (abrir) {
      refrescarConversor('div');
      inputDiv?.focus();
      inputDiv?.select();
    }
  };

  btnCalc?.addEventListener('click', (e) => {
    e.stopPropagation();
    alternarConversor();
  });

  inputDiv?.addEventListener('input', () => refrescarConversor('div'));
  inputEx?.addEventListener('input', () => refrescarConversor('ex'));
  inputChaos?.addEventListener('input', () => refrescarConversor('chaos'));

  document.addEventListener('click', (e) => {
    const t = e.target as Node | null;
    if (popRate && !popRate.hidden && t && !popRate.contains(t) && t !== btnCalc && !btnCalc?.contains(t)) {
      cerrarConversor();
    }
  });

  // 5. Paleta de comandos (Ctrl+K)
  const cmdBackdrop = document.getElementById('cmd-palette-backdrop');
  const cmdInput = document.getElementById('cmd-palette-input') as HTMLInputElement | null;
  const cmdList = document.getElementById('cmd-palette-list');
  const btnCmdOpen = document.getElementById('btn-cmd-palette');
  const btnCmdClose = document.getElementById('cmd-palette-close');

  const comandos: ComandoPaleta[] = [
    { id: 'v-inicio', titulo: tx('Ir a Inicio'), categoria: tx('Vista'), palabrasClave: tx('home resumen sesion'), ejecutar: () => opciones.irAVista('inicio') },
    { id: 'v-pj-equipo', titulo: tx('Personaje › Mi Equipo'), categoria: tx('Personaje'), palabrasClave: tx('build pob2 stats equipo gear resistencias dps ehp upgrade mejora buscar'), ejecutar: () => { opciones.irAVista('personaje'); activarSubtabPersonaje('equipo'); } },
    { id: 'v-pj-skills', titulo: tx('Personaje › Skills'), categoria: tx('Personaje'), palabrasClave: tx('gemas habilidades supports dps pob2'), ejecutar: () => { opciones.irAVista('personaje'); activarSubtabPersonaje('skills'); } },
    { id: 'v-pj-arbol', titulo: tx('Personaje › Árbol de pasivas'), categoria: tx('Personaje'), palabrasClave: tx('arbol pasivas notables ascendencia joyas tree'), ejecutar: () => { opciones.irAVista('personaje'); activarSubtabPersonaje('arbol'); } },
    { id: 'v-pj-calculo', titulo: tx('Personaje › Cálculo (PoB2)'), categoria: tx('Personaje'), palabrasClave: tx('habilidad enemigo config cargas condiciones calculo pob2'), ejecutar: () => { opciones.irAVista('personaje'); activarSubtabPersonaje('calculo'); } },
    { id: 'v-pj-opt', titulo: tx('Personaje › Optimizador'), categoria: tx('Personaje'), palabrasClave: tx('optimizador lab pasivas supports mejoras dps ehp'), ejecutar: () => { opciones.irAVista('personaje'); activarSubtabPersonaje('optimizador'); } },
    { id: 'v-guia', titulo: tx('Personaje › Guía'), categoria: tx('Personaje'), palabrasClave: tx('comparar build planificador guia pasivas skills supports'), ejecutar: () => { opciones.irAVista('personaje'); activarSubtabPersonaje('guia'); } },
    { id: 'v-precio', titulo: tx('Ir a Price Check'), categoria: tx('Item activo'), palabrasClave: tx('trade ofertas mercado'), ejecutar: () => opciones.irAVista('precio') },
    { id: 'v-craft-afijos', titulo: tx('Craft › Afijos'), categoria: 'Craft', palabrasClave: 'tiers mods currency omen', ejecutar: () => { opciones.irAVista('crafteo'); activarSubtabCrafteo('afijos'); } },
    { id: 'v-craft-plan', titulo: tx('Craft › Planificador'), categoria: 'Craft', palabrasClave: tx('plan pasos coste base'), ejecutar: () => { opciones.irAVista('crafteo'); activarSubtabCrafteo('planificador'); } },
    { id: 'v-craft-copiar', titulo: tx('Craft › Copiar un item'), categoria: 'Craft', palabrasClave: tx('craftear igual visto trade fases receta'), ejecutar: () => { opciones.irAVista('crafteo'); document.querySelector<HTMLElement>('#craft-subtabs [data-craft-tab="copiar"]')?.click(); } },
    { id: 'v-craft-emu', titulo: tx('Craft › Emulador'), categoria: 'Craft', palabrasClave: tx('simular tirar orbes'), ejecutar: () => { opciones.irAVista('crafteo'); activarSubtabCrafteo('emulador'); } },
    { id: 'v-mapas-chequeo', titulo: tx('Mapas › Chequeo de Waystones y filtros'), categoria: tx('Mapas'), palabrasClave: tx('waystone tablet peligro evitar'), ejecutar: () => { opciones.irAVista('mapas'); activarSubtabMapas('chequeo'); } },
    { id: 'v-mapas-historico', titulo: tx('Mapas › Histórico'), categoria: tx('Mapas'), palabrasClave: tx('neto coste beneficio nivel'), ejecutar: () => { opciones.irAVista('mapas'); activarSubtabMapas('historico'); } },
    { id: 'v-mapas-sesion', titulo: tx('Mapas › Sesión del Atlas'), categoria: tx('Mapas'), palabrasClave: tx('beneficio hora kpis tabla'), ejecutar: () => { opciones.irAVista('mapas'); activarSubtabMapas('sesion'); } },
    { id: 'v-templo', titulo: tx('Ir a Templo'), categoria: 'Atlas', palabrasClave: tx('templo vaal atziri salas medallones'), ejecutar: () => opciones.irAVista('templo') },
    { id: 'v-mercado', titulo: tx('Ir a Mercado'), categoria: tx('Economía'), palabrasClave: tx('precios poe.ninja favoritos alertas divisas unicos'), ejecutar: () => opciones.irAVista('mercado') },
    { id: 'v-stash', titulo: tx('Ir a Patrimonio'), categoria: tx('Economía'), palabrasClave: tx('stash pestanas valor riqueza capturas'), ejecutar: () => opciones.irAVista('stash') },
    { id: 'v-historial', titulo: tx('Ir a Historial'), categoria: tx('Archivo'), palabrasClave: tx('recientes items copiados'), ejecutar: () => opciones.irAVista('historial') },
    { id: 'v-aj-overlay', titulo: tx('Ajustes › General'), categoria: tx('Ajustes'), palabrasClave: tx('idioma tema fuente tipografia opacidad liga divisa ofertas margen overlay'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('overlay'); } },
    { id: 'v-aj-lectura', titulo: tx('Ajustes › Lectura y atajos'), categoria: tx('Ajustes'), palabrasClave: tx('pantalla expedicion ritual pozo well of souls stash loot captura f8 teclado teclas hotkeys'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('lectura'); } },
    { id: 'v-aj-chat', titulo: tx('Ajustes › Chat'), categoria: tx('Ajustes'), palabrasClave: tx('comercio whisper hideout comandos ofertas tarjetas'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('chat'); } },
    { id: 'v-aj-pob', titulo: tx('Ajustes › Builds'), categoria: tx('Ajustes'), palabrasClave: tx('path of building pob2 build xml ruta poe.ninja codigo'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('pob'); } },
    { id: 'v-aj-mapas', titulo: tx('Mapas › Mods de mapa a evitar'), categoria: tx('Mapas'), palabrasClave: tx('peligros waystone ajustes'), ejecutar: () => { opciones.irAVista('mapas'); activarSubtabMapas('chequeo'); } },
    { id: 'v-aj-sistema', titulo: tx('Ajustes › Sistema'), categoria: tx('Ajustes'), palabrasClave: tx('arranque windows actualizar version poesessid sesion archivos privacidad'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('sistema'); } },
    { id: 'a-novedades', titulo: tx('Ver las novedades'), categoria: tx('Acción'), palabrasClave: tx('notas version cambios actualizacion'), ejecutar: () => document.getElementById('btn-ajustes-novedades')?.click() },
    { id: 'a-kofi', titulo: tx('Apóyame en Ko-fi'), categoria: tx('Acción'), palabrasClave: tx('donar donacion cafe apoyar kofi'), ejecutar: () => document.getElementById('footer-kofi')?.click() },
    { id: 'a-inspector', titulo: tx('Abrir o cerrar inspector rápido del item'), categoria: tx('Acción'), palabrasClave: tx('panel derecho rail'), ejecutar: () => alternarInspector() },
    { id: 'a-sidebar', titulo: tx('Contraer o expandir menú lateral'), categoria: tx('Acción'), palabrasClave: tx('barra compacta iconos'), ejecutar: () => alternarSidebar() },
    { id: 'a-conversor', titulo: tx('Abrir conversor rápido de divisas'), categoria: tx('Acción'), palabrasClave: tx('divine exalted cambio'), ejecutar: () => alternarConversor() },
  ];

  let filtrados: ComandoPaleta[] = [...comandos];
  let indiceActivo = 0;

  const cerrarPaleta = () => {
    if (!cmdBackdrop || cmdBackdrop.hidden) return;
    cmdBackdrop.hidden = true;
  };

  const ejecutarSeleccion = () => {
    const elegido = filtrados[indiceActivo];
    cerrarPaleta();
    elegido?.ejecutar();
  };

  const pintarPaleta = () => {
    if (!cmdList) return;
    if (filtrados.length === 0) {
      cmdList.innerHTML = `<div class="cmd-empty">${tx`Sin resultados para esa búsqueda`}</div>`;
      return;
    }
    cmdList.innerHTML = '';
    filtrados.forEach((cmd, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cmd-item${idx === indiceActivo ? ' is-selected' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', idx === indiceActivo ? 'true' : 'false');
      const spanTit = document.createElement('span');
      spanTit.textContent = cmd.titulo;
      const spanCat = document.createElement('span');
      spanCat.className = 'cmd-item-cat';
      spanCat.textContent = cmd.categoria;
      btn.append(spanTit, spanCat);
      btn.addEventListener('click', () => {
        indiceActivo = idx;
        ejecutarSeleccion();
      });
      cmdList.append(btn);
    });
  };

  const abrirPaleta = () => {
    if (!cmdBackdrop || !cmdInput) return;
    cerrarConversor();
    cmdBackdrop.hidden = false;
    cmdInput.value = '';
    filtrados = [...comandos];
    indiceActivo = 0;
    pintarPaleta();
    cmdInput.focus();
  };

  btnCmdOpen?.addEventListener('click', abrirPaleta);
  btnCmdClose?.addEventListener('click', cerrarPaleta);
  cmdBackdrop?.addEventListener('click', (e) => {
    if (e.target === cmdBackdrop) cerrarPaleta();
  });

  cmdInput?.addEventListener('input', () => {
    filtrados = filtrarComandos(comandos, cmdInput.value);
    indiceActivo = 0;
    pintarPaleta();
  });

  cmdInput?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtrados.length) {
        indiceActivo = (indiceActivo + 1) % filtrados.length;
        pintarPaleta();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtrados.length) {
        indiceActivo = (indiceActivo - 1 + filtrados.length) % filtrados.length;
        pintarPaleta();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      ejecutarSeleccion();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cerrarPaleta();
    }
  });

  document.addEventListener('keydown', (e) => {
    // No interferir si el usuario está grabando un atajo en Ajustes
    if (document.querySelector('.is-capturing')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdBackdrop && !cmdBackdrop.hidden) cerrarPaleta();
      else abrirPaleta();
    } else if (e.key === 'Escape') {
      cerrarPaleta();
      cerrarConversor();
    }
  });

  // 6. Sincronización automática de píldora superior + badges de barra lateral
  const sincronizarDesdeDom = () => {
    sincronizarTabsCrafteo();

    // Píldora del item activo
    const railCard = document.getElementById('rail-item-card');
    const railName = railCard?.querySelector('.item-name')?.textContent?.trim() ?? '';
    const elPrecio = document.getElementById('rail-price');
    const railPrice = elPrecio ? textoConSiglas(elPrecio) : '';
    const elVeredicto = document.getElementById('rail-verdict');
    const railVerdict = elVeredicto?.dataset.veredicto ?? elVeredicto?.textContent?.trim() ?? '';
    const arte = railCard?.getAttribute('data-arte') ?? '';
    const hdrClass = railCard?.querySelector('.item-header')?.className ?? '';

    const pillName = document.getElementById('topbar-item-name');
    const pillMeta = document.getElementById('topbar-item-meta');
    const pillDot = document.getElementById('topbar-item-dot');

    if (pillItem && pillName && pillMeta && pillDot) {
      if (railName && !/sin item|copia un item|^no item|copy an item/i.test(railName)) {
        pillItem.hidden = false;
        pillName.textContent = railName;
        const icono = elPrecio?.querySelector<HTMLImageElement>('img.moneda')?.src;
        pillMeta.innerHTML = precioHtml(acortarPrecioBadge(railPrice), () => icono);
        // La cabecera distingue divisas y foil; el arte, no.
        const rareza = clasePuntoRareza(/\brarity-/.test(hdrClass) ? hdrClass : arte);
        pillDot.className = `topbar-item-dot ${rareza}`;
        pillName.className = `topbar-item-name ${rareza}`;
      } else {
        pillItem.hidden = true;
      }
    }

    // Badge Precio
    // El precio ya está en el item de la barra superior; en el menú, junto a «Price Check», no cabía.
    ponerBadge('nav-badge-precio', '');

    // Badge ¿Me mejora? (símbolos ▲ / ▼ / ± / = con tooltip del veredicto)
    // En el menú lateral (Personaje), en la subpestaña Upgrade y junto al precio en la píldora del item activo.
    const veredicto = simboloVeredicto(railVerdict);
    for (const id of ['nav-badge-personaje', 'nav-badge-mejora', 'topbar-item-veredicto']) {
      ponerBadge(id, veredicto?.simbolo ?? '', veredicto?.tono, { titulo: railVerdict, simbolo: true });
    }

    // Badge Crafteo (ej. 3/3 -> 3P/3S)
    const pre = document.getElementById('craft-pre-count')?.textContent?.trim() ?? '';
    const suf = document.getElementById('craft-suf-count')?.textContent?.trim() ?? '';
    if (/^\d+\/\d+$/.test(pre) && /^\d+\/\d+$/.test(suf)) {
      ponerBadge('nav-badge-crafteo', `${pre.split('/')[0]}P/${suf.split('/')[0]}S`);
    } else {
      ponerBadge('nav-badge-crafteo', '');
    }

    // Badge Mapas (veredicto del último waystone)
    // Símbolo como el de ¿Me mejora?, con la palabra en el título. En la app solo con un mapa activo.
    const mapaVer = document.body.dataset.itemMapa === ''
      ? undefined
      : (document.getElementById('mapas-check-verdict')?.dataset.veredicto as VeredictoMapa | undefined);
    if (mapaVer) {
      const tono = ({ evitar: 'is-bad', precaucion: 'is-warn', ok: 'is-good', 'sin-identificar': undefined } as const)[mapaVer];
      ponerBadge('nav-badge-mapas', simboloVeredictoMapa(mapaVer), tono, { titulo: etiquetaVeredictoMapa(mapaVer), simbolo: true });
    } else ponerBadge('nav-badge-mapas', '');

    // En la banda KPI de Inicio, oculta el guion duplicado de ritmo (div/h) cuando no hay beneficio medido
    const rateEl = document.getElementById('home-session-rate');
    if (rateEl) {
      const t = (rateEl.textContent ?? '').trim();
      rateEl.hidden = !t || t === '—' || t === '-';
    }
  };

  let timerSync: number | null = null;
  const programarSync = () => {
    if (timerSync !== null) return;
    timerSync = window.setTimeout(() => {
      timerSync = null;
      sincronizarDesdeDom();
    }, 60);
  };

  if (typeof MutationObserver !== 'undefined') {
    const obs = new MutationObserver(programarSync);
    const nodosObservados = [
      'rail-item-card',
      'rail-price',
      'rail-verdict',
      'craft-pre-count',
      'craft-suf-count',
      'craft-emulador',
      'craft-planner-grid',
      'mapas-check-body',
      'price-rate-summary',
      'home-session-rate',
      'buscar-mejora',
    ];
    for (const id of nodosObservados) {
      const el = document.getElementById(id);
      if (el) {
        obs.observe(el, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ['hidden', 'data-arte', 'class'],
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2b. Pestañas de Mercado · 7 días en Inicio (Subidas / Bajadas / Divisas)
  // -------------------------------------------------------------------------
  const activarSubtabMercadoInicio = (tabId: string) => {
    const botones = document.querySelectorAll<HTMLButtonElement>('#home-market-tabs [data-home-market]');
    const paneles = document.querySelectorAll<HTMLElement>('[data-home-market-panel]');
    if (!botones.length || !paneles.length) return;
    botones.forEach((b) => {
      const activo = b.dataset.homeMarket === tabId;
      b.classList.toggle('is-active', activo);
      b.setAttribute('aria-selected', activo ? 'true' : 'false');
    });
    paneles.forEach((p) => {
      p.classList.toggle('is-subtab-hidden', p.dataset.homeMarketPanel !== tabId);
    });
  };
  document.getElementById('home-market-tabs')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-home-market]');
    if (btn?.dataset.homeMarket) activarSubtabMercadoInicio(btn.dataset.homeMarket);
  });

  sincronizarDesdeDom();

  return {
    abrirInspector,
    cerrarInspector,
    alternarInspector,
    alternarSidebar,
    activarSubtabPersonaje,
    activarSubtabCrafteo,
    activarSubtabMapas,
    activarSubtabAjustes,
    leerTemplo,
    alCambiarVista(vista: string) {
      // En Precio, Inicio y Ajustes cerramos el inspector para evitar duplicar o tapar contenido
      if (vista === 'precio' || vista === 'inicio' || vista === 'ajustes') {
        cerrarInspector();
      }
      if (vista === 'templo') abrirTemplo();
      sincronizarDesdeDom();
    },
    sincronizarDesdeDom,
  };
}
