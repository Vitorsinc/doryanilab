import { precioHtml, textoConSiglas } from '../precio-html';
import { COMA, LOCAL, leerNumero, tx } from '../i18n';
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
  obtenerTasaDivEx: () => number;
  obtenerTasaDivChaos?: () => number;
}

export interface ControladorUiModerna {
  abrirInspector: () => void;
  cerrarInspector: () => void;
  alternarInspector: () => void;
  alternarSidebar: () => void;
  activarSubtabCrafteo: (tab: string) => void;
  activarSubtabMapas: (tab: string) => void;
  activarSubtabAjustes: (tab: string) => void;
  alCambiarVista: (vista: string) => void;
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
  tono?: 'is-gold' | 'is-good' | 'is-bad' | 'is-warn',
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
export function simboloVeredicto(texto: string): { simbolo: string; tono?: 'is-good' | 'is-bad' | 'is-warn' } | undefined {
  const v = normalizarTexto(texto);
  if (v.includes('empeora') || v.includes('downgrade')) return { simbolo: '▼', tono: 'is-bad' };
  if (v.includes('mejora') || v.includes('upgrade')) return { simbolo: '▲', tono: 'is-good' };
  if (v.includes('mixto') || v.includes('mixed') || v.includes('lateral') || v.includes('sidegrade')) return { simbolo: '±', tono: 'is-warn' };
  if (v.includes('igual') || v === 'same') return { simbolo: '=' };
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

  // 3. Submenús de Crafteo, Mapas y Ajustes
  let tabCrafteoElegida = 'afijos'; // la que eligió el usuario: se recupera cuando vuelve a estar disponible
  let tabMapasActual = 'sesion';
  let tabAjustesActual = 'overlay';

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

  const inputBuscarAjustes = document.getElementById('ajustes-buscar') as HTMLInputElement | null;
  const bannerBuscarAjustes = document.getElementById('ajustes-buscar-banner');
  const textoBuscarAjustes = document.getElementById('ajustes-buscar-texto');
  const btnLimpiarBuscarAjustes = document.getElementById('ajustes-buscar-limpiar');

  const limpiarFiltroAjustes = () => {
    if (inputBuscarAjustes) inputBuscarAjustes.value = '';
    if (bannerBuscarAjustes) bannerBuscarAjustes.hidden = true;
    document.querySelectorAll<HTMLElement>('#view-ajustes .is-search-hidden').forEach((el) => {
      el.classList.remove('is-search-hidden');
    });
  };

  const filtrarAjustes = (bruto: string) => {
    const q = bruto.trim().toLowerCase();
    if (!q) {
      limpiarFiltroAjustes();
      activarSubtabAjustes(tabAjustesActual);
      return;
    }
    let encontrados = 0;
    const paneles = document.querySelectorAll<HTMLElement>('#view-ajustes [data-ajustes-panel]');
    paneles.forEach((bloque) => {
      // No abrir paneles que el motor mantiene ocultos (como mapas)
      if (bloque.hidden || bloque.dataset.ajustesPanel === 'mapas') {
        bloque.classList.add('is-subtab-hidden');
        return;
      }
      const cards = bloque.classList.contains('panel')
        ? [bloque]
        : Array.from(bloque.querySelectorAll<HTMLElement>(':scope > .panel'));
      let bloqueCoincide = false;
      cards.forEach((card) => {
        const filas = Array.from(card.querySelectorAll<HTMLElement>('.setting-row'));
        if (!filas.length) {
          const okCard = (card.textContent ?? '').toLowerCase().includes(q);
          card.classList.toggle('is-search-hidden', !okCard);
          if (okCard) {
            bloqueCoincide = true;
            encontrados += 1;
          }
          return;
        }
        let cardCoincide = false;
        filas.forEach((fila) => {
          if (fila.hidden) return;
          const ok = (fila.textContent ?? '').toLowerCase().includes(q);
          fila.classList.toggle('is-search-hidden', !ok);
          if (ok) {
            cardCoincide = true;
            bloqueCoincide = true;
            encontrados += 1;
          }
        });
        card.classList.toggle('is-search-hidden', !cardCoincide);
      });
      bloque.classList.toggle('is-subtab-hidden', !bloqueCoincide);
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

  const activarSubtabAjustes = (tab: string) => {
    limpiarFiltroAjustes();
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
  btnLimpiarBuscarAjustes?.addEventListener('click', () => {
    activarSubtabAjustes(tabAjustesActual);
    inputBuscarAjustes?.focus();
  });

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
    { id: 'v-precio', titulo: tx('Ir a Price Check'), categoria: tx('Item activo'), palabrasClave: tx('trade ofertas mercado'), ejecutar: () => opciones.irAVista('precio') },
    { id: 'v-mejora', titulo: tx('Ir a Upgrade (PoB2)'), categoria: tx('Item activo'), palabrasClave: 'pob build dps upgrade', ejecutar: () => opciones.irAVista('mejora') },
    { id: 'v-craft-afijos', titulo: tx('Craft › Afijos y simulación'), categoria: 'Craft', palabrasClave: 'tiers mods currency omen', ejecutar: () => { opciones.irAVista('crafteo'); activarSubtabCrafteo('afijos'); } },
    { id: 'v-craft-plan', titulo: tx('Craft › Planificador de ruta'), categoria: 'Craft', palabrasClave: tx('plan pasos coste base'), ejecutar: () => { opciones.irAVista('crafteo'); activarSubtabCrafteo('planificador'); } },
    { id: 'v-craft-copiar', titulo: tx('Craft › Copiar un item'), categoria: 'Craft', palabrasClave: tx('craftear igual visto trade fases receta'), ejecutar: () => { opciones.irAVista('crafteo'); document.querySelector<HTMLElement>('#craft-subtabs [data-craft-tab="copiar"]')?.click(); } },
    { id: 'v-craft-emu', titulo: tx('Craft › Emulador'), categoria: 'Craft', palabrasClave: tx('simular tirar orbes'), ejecutar: () => { opciones.irAVista('crafteo'); activarSubtabCrafteo('emulador'); } },
    { id: 'v-mapas-chequeo', titulo: tx('Mapas › Chequeo de Waystones y filtros'), categoria: tx('Mapas'), palabrasClave: tx('waystone tablet peligro evitar'), ejecutar: () => { opciones.irAVista('mapas'); activarSubtabMapas('chequeo'); } },
    { id: 'v-mapas-sesion', titulo: tx('Mapas › Sesión del Atlas'), categoria: tx('Mapas'), palabrasClave: tx('beneficio hora kpis tabla'), ejecutar: () => { opciones.irAVista('mapas'); activarSubtabMapas('sesion'); } },
    { id: 'v-stash', titulo: tx('Ir a Patrimonio'), categoria: tx('Economía'), palabrasClave: tx('stash pestanas valor riqueza capturas'), ejecutar: () => opciones.irAVista('stash') },
    { id: 'v-historial', titulo: tx('Ir a Historial de consultas'), categoria: tx('Archivo'), palabrasClave: tx('recientes items copiados'), ejecutar: () => opciones.irAVista('historial') },
    { id: 'v-aj-overlay', titulo: tx('Ajustes › Overlay, fuente y liga'), categoria: tx('Ajustes'), palabrasClave: tx('opacidad tipografia poe.ninja'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('overlay'); } },
    { id: 'v-aj-lectura', titulo: tx('Ajustes › Lectura de pantalla'), categoria: tx('Ajustes'), palabrasClave: tx('expedicion ritual pozo well of souls stash loot captura f8'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('lectura'); } },
    { id: 'v-aj-chat', titulo: tx('Ajustes › Chat y comercio'), categoria: tx('Ajustes'), palabrasClave: tx('whisper hideout comandos ofertas tarjetas'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('chat'); } },
    { id: 'v-aj-atajos', titulo: tx('Ajustes › Atajos de teclado'), categoria: tx('Ajustes'), palabrasClave: tx('hotkeys teclas ctrl'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('atajos'); } },
    { id: 'v-aj-pob', titulo: tx('Ajustes › Path of Building 2'), categoria: tx('Ajustes'), palabrasClave: tx('build xml ruta'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('pob'); } },
    { id: 'v-aj-mapas', titulo: tx('Mapas › Mods de mapa a evitar'), categoria: tx('Mapas'), palabrasClave: tx('peligros waystone ajustes'), ejecutar: () => { opciones.irAVista('mapas'); activarSubtabMapas('chequeo'); } },
    { id: 'v-aj-sistema', titulo: tx('Ajustes › Arranque, updates y privacidad'), categoria: tx('Ajustes'), palabrasClave: tx('windows actualizar version'), ejecutar: () => { opciones.irAVista('ajustes'); activarSubtabAjustes('sistema'); } },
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
    const railVerdict = document.getElementById('rail-verdict')?.textContent?.trim() ?? '';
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
        pillDot.className = `topbar-item-dot ${clasePuntoRareza(arte || hdrClass)}`;
      } else {
        pillItem.hidden = true;
      }
    }

    // Badge Precio
    // El precio ya está en el item de la barra superior; en el menú, junto a «Price Check», no cabía.
    ponerBadge('nav-badge-precio', '');

    // Badge ¿Me mejora? (símbolos ▲ / ▼ / ± / = con tooltip del veredicto)
    // En el menú lateral y, junto al precio, en la píldora del item activo.
    const veredicto = simboloVeredicto(railVerdict);
    for (const id of ['nav-badge-mejora', 'topbar-item-veredicto']) {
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
    const mapaVer = document.getElementById('mapas-check-verdict')?.textContent?.trim() ?? '';
    const mNorm = document.body.dataset.itemMapa === '' ? '' : normalizarTexto(mapaVer);
    if ((mNorm.includes('evitar') || mNorm.includes('avoid'))) ponerBadge('nav-badge-mapas', '✕', 'is-bad', { titulo: tx('Evitar'), simbolo: true });
    else if ((mNorm.includes('precaucion') || mNorm.includes('caution'))) ponerBadge('nav-badge-mapas', '!', 'is-warn', { titulo: tx('Precaución'), simbolo: true });
    else if (mNorm === 'ok') ponerBadge('nav-badge-mapas', '✓', 'is-good', { titulo: 'OK', simbolo: true });
    else ponerBadge('nav-badge-mapas', '');

    // Patrimonio: sin cifra en el menú, no cabe junto al nombre sin cortarse (ya está en Inicio y en la vista).
    ponerBadge('nav-badge-stash', '');

    // Badge Historial (nº de entradas)
    const filasHist = document.querySelectorAll('#history-table-body tr[data-item-id], #history-table-body tr[data-real-idx]').length;
    ponerBadge('nav-badge-historial', filasHist > 0 ? String(filasHist) : '');

    // En la banda KPI de Inicio, oculta el guion duplicado de ritmo (div/h) cuando no hay beneficio medido
    const rateEl = document.getElementById('home-session-rate');
    if (rateEl) {
      const t = (rateEl.textContent ?? '').trim();
      rateEl.hidden = !t || t === '—' || t === '-';
    }
    sincronizarTabBuscarMejora();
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
      'mapas-check-verdict',
      'history-table-body',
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
  // 2c. Subpestañas de Upgrade (Comparar item / Buscar mejora en el trade)
  // -------------------------------------------------------------------------
  let tabMejoraActiva = 'comparar';
  const activarSubtabMejora = (tabId: string) => {
    const botones = document.querySelectorAll<HTMLButtonElement>('#mejora-subtabs [data-mejora-tab]');
    const paneles = document.querySelectorAll<HTMLElement>('[data-mejora-panel]');
    if (!botones.length || !paneles.length) return;
    tabMejoraActiva = tabId;
    botones.forEach((b) => {
      const activo = b.dataset.mejoraTab === tabId;
      b.classList.toggle('is-active', activo);
      b.setAttribute('aria-selected', activo ? 'true' : 'false');
    });
    paneles.forEach((p) => {
      p.classList.toggle('is-subtab-hidden', p.dataset.mejoraPanel !== tabId);
    });
  };
  document.getElementById('mejora-subtabs')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-mejora-tab]');
    if (btn?.dataset.mejoraTab) activarSubtabMejora(btn.dataset.mejoraTab);
  });

  const sincronizarTabBuscarMejora = () => {
    const panelBuscar = document.getElementById('buscar-mejora');
    const tabBuscar = document.getElementById('mejora-tab-buscar');
    const barra = document.getElementById('mejora-subtabs');
    if (!panelBuscar || !tabBuscar || !barra) return;
    const disponible = !panelBuscar.hidden;
    tabBuscar.hidden = !disponible;
    barra.hidden = !disponible;
    if (!disponible && tabMejoraActiva === 'buscar') activarSubtabMejora('comparar');
  };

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
    activarSubtabCrafteo,
    activarSubtabMapas,
    activarSubtabAjustes,
    alCambiarVista(vista: string) {
      // En Precio, Inicio y Ajustes cerramos el inspector para evitar duplicar o tapar contenido
      if (vista === 'precio' || vista === 'inicio' || vista === 'ajustes') {
        cerrarInspector();
      }
      sincronizarDesdeDom();
    },
    sincronizarDesdeDom,
  };
}
