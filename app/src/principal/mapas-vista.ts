// Vista de Mapas (ventana principal): Chequeo y filtros, Sesión del Atlas e Histórico.
import { tx } from '../i18n';
import {
  aplicarCosteASesion,
  compararMapas,
  costePorMapa,
  eliminarMapaHistorico,
  exportarHistoricoCsv,
  guardarConfigCoste,
  leerConfigCoste,
  leerHistorico,
  netoDeLoot,
  ponerCosteManual,
  resumenHistorico,
  type GrupoMapas,
  type MapaGuardado,
  type RangoHistorico,
} from '../historico-mapas';
import { borrarSesion, cambiarSesiones, exportarSesionesCsv, leerSesiones, sesionesDeRango } from '../historico-sesiones';
import { htmlSesiones } from './sesiones-vista';
import {
  buscarModsMapa,
  categoriasPatronesMapa,
  crearPresetMapa,
  eliminarPresetMapa,
  etiquetaVeredictoMapa,
  evaluarMapa,
  formatearPropiedadesMapa,
  guardarPresetsMapa,
  idsPeligroPorDefecto,
  leerMapa,
  leerPresetsMapa,
  modsDePatron,
  PATRONES_MAPA_DEFECTO,
  patronesDeMod,
  patronesEvitables,
  resumenEvaluacionMapa,
  simboloVeredictoMapa,
  type EvaluacionMapa,
  type InfoMapa,
} from '../mapas';
import { leerModoLoot, lootPorHora, type LootMapa, type LootSesion } from '../loot';
import { formatearAtajo, leerAtajos } from '../atajos';
import {
  calcularBeneficio,
  formatearDuracion,
  leerBase,
  mapasDeSesion,
  minutosSegundos,
  resumirSesion,
  type MapaSesion,
} from '../sesion';
import type { Item } from '../item';
import { detectarModsValiososTablet, type TipoTablet } from '../tablets';
import { iniciarRegexVista } from './regex-vista';
import './mapas-vista.css';

type DatosSesionRust = Parameters<typeof resumirSesion>[0];

export type OrdenSesionCol = 'inicio' | 'nivel' | 'tiempo' | 'muertes' | 'loot' | 'coste' | 'neto';
export type OrdenHistoricoCol = 'grupo' | 'medidos' | 'segundos' | 'muertes' | 'loot' | 'coste' | 'neto' | 'netoHora';

export interface DireccionOrden<T extends string> {
  col: T;
  dir: 'asc' | 'desc';
}

export function ordenarGruposHistorico(
  grupos: readonly GrupoMapas[],
  orden: DireccionOrden<OrdenHistoricoCol>,
): GrupoMapas[] {
  const mult = orden.dir === 'asc' ? 1 : -1;
  const num = (v: number | null) => (v === null ? -Infinity : v);
  return [...grupos].sort((a, b) => {
    if (orden.col === 'grupo') {
      const na = Number(a.grupo);
      const nb = Number(b.grupo);
      if (Number.isFinite(na) && Number.isFinite(nb)) return (na - nb) * mult;
      return a.grupo.localeCompare(b.grupo) * mult;
    }
    const va = orden.col === 'medidos' ? a.medidos
      : orden.col === 'segundos' ? a.segundos
      : orden.col === 'muertes' ? a.muertes
      : orden.col === 'loot' ? a.loot
      : orden.col === 'coste' ? num(a.coste)
      : orden.col === 'neto' ? num(a.neto)
      : num(a.netoHora);
    const vb = orden.col === 'medidos' ? b.medidos
      : orden.col === 'segundos' ? b.segundos
      : orden.col === 'muertes' ? b.muertes
      : orden.col === 'loot' ? b.loot
      : orden.col === 'coste' ? num(b.coste)
      : orden.col === 'neto' ? num(b.neto)
      : num(b.netoHora);
    return (va - vb) * mult;
  });
}

export interface FilaMapaSesion {
  mapa: MapaSesion;
  loot: LootMapa | undefined;
  coste: number | null;
  neto: number | null;
}

export function ordenarFilasSesion(
  filas: readonly FilaMapaSesion[],
  orden: DireccionOrden<OrdenSesionCol>,
): FilaMapaSesion[] {
  const mult = orden.dir === 'asc' ? 1 : -1;
  const num = (v: number | null | undefined) => (v === null || v === undefined ? -Infinity : v);
  return [...filas].sort((a, b) => {
    const va = orden.col === 'inicio' ? a.mapa.inicioMs
      : orden.col === 'nivel' ? a.mapa.nivel
      : orden.col === 'tiempo' ? a.mapa.segundos
      : orden.col === 'muertes' ? a.mapa.muertes
      : orden.col === 'loot' ? num(a.loot?.valor)
      : orden.col === 'coste' ? num(a.coste)
      : num(a.neto);
    const vb = orden.col === 'inicio' ? b.mapa.inicioMs
      : orden.col === 'nivel' ? b.mapa.nivel
      : orden.col === 'tiempo' ? b.mapa.segundos
      : orden.col === 'muertes' ? b.mapa.muertes
      : orden.col === 'loot' ? num(b.loot?.valor)
      : orden.col === 'coste' ? num(b.coste)
      : num(b.neto);
    return (va - vb) * mult;
  });
}

export interface ContextoVistaMapas {
  esTauri: boolean;
  local: string;
  escHtml: (s: unknown) => string;
  showToast: (msg: string) => void;
  teclaAnalizar: () => string;
  veredictoMapaTagCls: (v: EvaluacionMapa['veredicto']) => string;
  arteDeFicha: (item: Item) => string;
  adornosDeArte: (item: Item) => unknown;
  attrsAdornosArte: (adornos: unknown) => string;
  fichaMejoraHtml: (item: Item, linea: string) => string;
  leerAjustesOverlay: () => Record<string, unknown>;
  getMapasPeligro: () => string[];
  actualizarMapasPeligroUi: (ids: string[]) => void;
  getRealMapa: () => { item: Item; hora?: string; mapa: InfoMapa; evaluacion: EvaluacionMapa } | null;
  getDemoWaystoneItem: () => Item | null;
  getSesionRust: () => DatosSesionRust | null;
  getLigaTrade: () => string;
  lecturaPatrimonioActual: () => { total: number; fecha: string } | null;
  lootActual: () => LootSesion | null;
  formatearLoot: (valor: number) => string;
  notasLoot: (l: LootMapa) => string[];
  precioConIcono: (txt: string) => string;
  conSigno: (v: number) => string;
  claseSigno: (v: number) => string;
  fmtComma: (v: number, dec?: number) => string;
  redondear: (v: number) => string;
  abreviar: (moneda: string) => string;
  ligaMapas: () => string;
  primariaMapas: () => string;
  divisasMapas: () => { primaria: string; tasas: Map<string, number>; aPrimaria(cantidad: number, id: string): number | undefined } | undefined;
  costeActualMapas: () => { coste: number | null; origenCoste: string };
  cambiarHistorico: (fn: (h: MapaGuardado[]) => MapaGuardado[]) => void;
  registrarHistorico: () => void;
  getInventarioTapado: () => boolean;
}

export interface ControladorVistaMapas {
  renderAjustesMapas: () => void;
  renderChequeoMapa: () => void;
  renderVistaMapasReal: () => void;
  renderHistorico: () => void;
  abrirRegexTablet: (tipo: TipoTablet) => void;
}

export function iniciarVistaMapas(ctx: ContextoVistaMapas): ControladorVistaMapas {
  let categoriaActiva = '';
  let presetFormAbierto = false;
  let costeEditorAbierto = false;
  let filtroMapasReal: 'all' | 'con-loot' | 'limpios' | 'muertes' = 'all';
  let ordenSesion: DireccionOrden<OrdenSesionCol> = { col: 'inicio', dir: 'desc' };
  let lootAbierto: string | null = null;

  let historicoPor: 'sesion' | 'nombre' | 'nivel' = 'sesion';
  let sesionAbierta: string | null = null;
  let historicoRango: RangoHistorico = 'todo';
  let historicoSoloFiables = false;
  let ordenHistorico: DireccionOrden<OrdenHistoricoCol> = { col: 'netoHora', dir: 'desc' };

  const conSignoLoot = (v: number) => {
    const n = Math.abs(v) < 1e-9 ? 0 : v;
    return `${n > 0 ? '+' : n < 0 ? '−' : ''}${ctx.formatearLoot(Math.abs(n))}`;
  };
  const horaCorta = (ms: number) => new Date(ms).toLocaleTimeString(ctx.local, { hour: '2-digit', minute: '2-digit' });

  function togglePatronesMapa(ids: string[]) {
    if (!ids.length) return;
    const set = new Set(ctx.getMapasPeligro());
    const todosActivos = ids.every((id) => set.has(id));
    for (const id of ids) {
      if (todosActivos) set.delete(id);
      else set.add(id);
    }
    ctx.actualizarMapasPeligroUi([...set]);
    ctx.showToast(todosActivos ? tx('Mod quitado de Mods a evitar.') : tx('Mod añadido a Mods a evitar.'));
  }

  function renderPresets() {
    const barra = document.getElementById('mapas-presets-barra');
    if (!barra) return;
    const presets = leerPresetsMapa();
    const actuales = [...ctx.getMapasPeligro()].sort().join('|');
    const chips = presets.map((p) => {
      const activo = [...p.ids].sort().join('|') === actuales;
      return `<span class="mapas-preset-chip${activo ? ' is-active' : ''}" data-preset-aplicar="${ctx.escHtml(p.id)}" role="button" tabindex="0" title="${ctx.escHtml(tx`${p.ids.length} mods`)}">
        <span>${ctx.escHtml(p.nombre)}</span>
        <button type="button" class="mapas-preset-del" data-preset-borrar="${ctx.escHtml(p.id)}" title="${ctx.escHtml(tx('Eliminar perfil'))}" aria-label="${ctx.escHtml(tx('Eliminar perfil'))}">×</button>
      </span>`;
    }).join('');
    const form = presetFormAbierto
      ? `<form class="mapas-preset-form" id="mapas-preset-form">
          <input type="text" class="mapas-preset-input" id="mapas-preset-nombre" maxlength="40" placeholder="${ctx.escHtml(tx('Nombre del perfil'))}" aria-label="${ctx.escHtml(tx('Nombre del perfil'))}" autocomplete="off">
          <button type="submit" class="btn-link">${tx`Guardar`}</button>
          <button type="button" class="btn-link" data-preset-cancelar>${tx`Cancelar`}</button>
        </form>`
      : `<button type="button" class="btn-link" data-preset-nuevo>${tx`+ Guardar perfil`}</button>`;
    barra.innerHTML = `<span class="c-muted">${tx`Perfiles:`}</span>${chips}${form}`;
    if (presetFormAbierto) {
      document.getElementById('mapas-preset-nombre')?.focus();
    }
  }

  function renderCategorias() {
    const barra = document.getElementById('mapas-cats-barra');
    if (!barra) return;
    const cats = categoriasPatronesMapa();
    const btn = (valor: string, etiqueta: string) =>
      `<button type="button" class="mapas-cat-btn${categoriaActiva === valor ? ' is-active' : ''}" data-mapa-cat="${ctx.escHtml(valor)}">${ctx.escHtml(etiqueta)}</button>`;
    barra.innerHTML = btn('', tx('Todas')) + cats.map((c) => btn(c, c)).join('');
  }

  function renderChecklistMapas() {
    const container = document.getElementById('mapas-evitar-list');
    const countEl = document.getElementById('mapas-evitar-count');
    if (!container) return;
    const lista = patronesEvitables();
    const activos = new Set(ctx.getMapasPeligro());
    if (countEl) countEl.textContent = tx`${activos.size}/${lista.length} activos`;

    const consulta = (document.getElementById('mapas-evitar-buscar') as HTMLInputElement | null)?.value ?? '';
    const vistos = buscarModsMapa(consulta).filter(({ patron }) => !categoriaActiva || patron.categoria === categoriaActiva);
    const nivelTitulo = (n: string) =>
      n === 'peligro' ? tx('Peligro por defecto') : n === 'aviso' ? tx('Aviso ámbar si está desmarcado') : tx('Opcional');

    container.innerHTML = vistos
      .map(({ patron: p, lineas }) => {
        const checked = activos.has(p.id);
        return `
          <label class="mapas-evitar-item${checked ? ' is-checked' : ''}" title="${ctx.escHtml(modsDePatron(p).join('\n'))}">
            <span class="mapas-evitar-izq">
              <input type="checkbox" data-mapa-peligro-id="${ctx.escHtml(p.id)}" ${checked ? 'checked' : ''}>
              <span class="mapas-nivel-dot n-${p.nivel}" title="${ctx.escHtml(nivelTitulo(p.nivel))}" aria-hidden="true"></span>
              <span>${ctx.escHtml(p.etiqueta)}${lineas.map((l) => `<small class="mapas-evitar-linea">${ctx.escHtml(l)}</small>`).join('')}</span>
            </span>
            <span class="mapas-evitar-cat">${ctx.escHtml(p.categoria)}</span>
          </label>
        `;
      })
      .join('') || `<div class="c-muted">${tx`Ningún mod coincide.`}</div>`;
  }

  const regex = iniciarRegexVista(ctx);

  function renderAjustesMapas() {
    renderPresets();
    renderCategorias();
    renderChecklistMapas();
    regex.render();
  }

  function renderChequeoMapa() {
    const bodyEl = document.getElementById('mapas-check-body');
    if (!bodyEl) return;

    let itemMapa: Item | null = null;
    let horaMapa = '';
    let infoMapa: InfoMapa | null = null;
    let evMapa: EvaluacionMapa | null = null;

    if (ctx.esTauri) {
      const rm = ctx.getRealMapa();
      if (rm && rm.item && rm.mapa && rm.evaluacion) {
        itemMapa = rm.item;
        horaMapa = rm.hora || '';
        infoMapa = rm.mapa;
        evMapa = rm.evaluacion;
      }
    } else {
      const demo = ctx.getDemoWaystoneItem();
      if (demo) {
        itemMapa = demo;
        infoMapa = leerMapa(demo);
        evMapa = evaluarMapa(infoMapa, PATRONES_MAPA_DEFECTO, ctx.getMapasPeligro());
      }
    }

    if (!itemMapa || !infoMapa || !evMapa) {
      bodyEl.innerHTML = `
        <div class="empty-item-box" style="padding: 20px 14px;">
          <div style="color: var(--text-strong); font-weight: 600; margin-bottom: 4px;">${tx`Aún no has copiado ningún waystone ni tablet`}</div>
          <div>${tx`Pasa el ratón por un Waystone o Precursor Tablet en Path of Exile 2 y pulsa`} <span class="kbd">${ctx.teclaAnalizar()}</span> ${tx`para evaluar sus mods aquí y en el overlay.`}</div>
        </div>
      `;
      return;
    }

    const v = evMapa.veredicto;
    const palabra = ctx.escHtml(etiquetaVeredictoMapa(v));
    const detalle = [
      resumenEvaluacionMapa(evMapa) || (v !== 'sin-identificar' && evMapa.mods.length ? tx('Sin mods destacados') : ''),
      horaMapa ? tx`Copiado a las ${horaMapa}` : '',
    ].filter(Boolean).join(' · ');
    const linea = `<span id="mapas-check-verdict" class="${ctx.veredictoMapaTagCls(v)} mejora-simbolo" data-veredicto="${v}" role="img" title="${palabra}" aria-label="${palabra}">${simboloVeredictoMapa(v)}</span>${detalle ? `<span class="c-muted num">${ctx.escHtml(detalle)}</span>` : ''}`;

    const cifras = formatearPropiedadesMapa(infoMapa);
    const cifrasHtml = cifras.length
      ? `<div class="mapas-cifras-row num">${cifras.map((c) =>
          `<span class="mapas-cifra-pill"><span class="c-muted">${ctx.escHtml(c.etiqueta)}</span><strong>${ctx.escHtml(c.valor)}</strong></span>`
        ).join('')}</div>`
      : '';

    const esTablet = /tablet/i.test(itemMapa.base ?? '') || /tablet/i.test(itemMapa.clase ?? '');
    const modsValiososTablet = esTablet ? detectarModsValiososTablet(evMapa.mods.map((m) => m.texto)) : [];
    const modsHtml = evMapa.mods.length
      ? `<div class="mapas-mods-list">${evMapa.mods.map((m) => {
          const evitables = patronesDeMod(m.texto);
          const ids = evitables.map((p) => p.id);
          const esValioso = modsValiososTablet.some((mv) => new RegExp(mv.regex, 'i').test(m.texto));
          const ayudaBase = m.patrones.map((p) => p.etiqueta).join(' · ') || evitables.map((p) => p.etiqueta).join(' · ');
          const ayuda = ids.length
            ? `${ayudaBase ? `${ayudaBase} · ` : ''}${m.nivel === 'peligro' ? tx('Clic para quitar de Mods a evitar') : tx('Clic para añadir a Mods a evitar')}`
            : esValioso ? tx('Mod valioso de Tablet') : ayudaBase;
          const attrs = ids.length ? ` data-toggle-mod-mapa="${ctx.escHtml(ids.join(','))}" role="button" tabindex="0"` : '';
          const estrella = esValioso ? '<span class="mapas-mod-estrella" aria-hidden="true">★</span> ' : '';
          return `<div class="mapas-mod-item is-${m.nivel}${ids.length ? ' es-clicable' : ''}"${attrs}${ayuda ? ` title="${ctx.escHtml(ayuda)}"` : ''}>${estrella}${ctx.escHtml(m.texto)}</div>`;
        }).join('')}</div>`
      : `<div class="empty-item-box" style="padding: 12px;">${itemMapa.sinIdentificar ? tx('Identifica el mapa para ver sus mods.') : tx('Sin mods de mapa.')}</div>`;

    bodyEl.innerHTML = `
      <article class="item-card mapas-ficha" data-arte="${ctx.arteDeFicha(itemMapa)}"${ctx.attrsAdornosArte(ctx.adornosDeArte(itemMapa))}>${ctx.fichaMejoraHtml(itemMapa, linea)}</article>
      ${cifrasHtml}
      ${modsHtml}
    `;
  }

  function renderBarraConfigSesion(loot: LootSesion | null, deSesion: MapaGuardado[]) {
    const resumenEl = document.getElementById('mapas-config-resumen');
    const editorEl = document.getElementById('mapas-coste-barra');
    const lootBarra = document.getElementById('mapas-loot-barra');
    if (lootBarra) lootBarra.hidden = true;
    if (!resumenEl || !editorEl) return;

    resumenEl.hidden = false;
    const modo = leerModoLoot(ctx.leerAjustesOverlay().lecturaInventario);
    const combo = leerAtajos(ctx.leerAjustesOverlay()).atajoCaptura;
    const tecla = combo ? formatearAtajo(combo) : tx('el atajo de captura');
    let estadoLoot = '';
    if (modo === 'no') estadoLoot = tx('Desactivado');
    else if (ctx.getInventarioTapado()) estadoLoot = tx('Ratón tapando inventario');
    else if (loot?.ultimaLectura) {
      const hora = new Date(loot.ultimaLectura).toLocaleTimeString(ctx.local, { hour: '2-digit', minute: '2-digit' });
      estadoLoot = tx`Última lectura ${hora}`;
    } else {
      estadoLoot = modo === 'auto' ? tx('Al abrir inventario') : tx`Con ${tecla}`;
    }

    const config = leerConfigCoste();
    const porMapa = costePorMapa(config);
    const textoCoste = porMapa === null
      ? tx('Sin definir')
      : `${ctx.redondear(porMapa)} ${ctx.abreviar(config.moneda)}/${tx('mapa')}`;

    const selLoot = document.getElementById('mapas-lectura-inventario') as HTMLSelectElement | null;
    if (selLoot && selLoot.value !== modo) selLoot.value = modo;

    const estadoResumen = document.getElementById('mapas-config-loot-estado');
    if (estadoResumen) estadoResumen.textContent = estadoLoot;
    const costeResumen = document.getElementById('mapas-config-coste-texto');
    if (costeResumen) costeResumen.textContent = textoCoste;
    const btnEditar = document.getElementById('mapas-coste-toggle');
    if (btnEditar) btnEditar.textContent = costeEditorAbierto ? tx('Ocultar') : tx('Editar');

    editorEl.hidden = !costeEditorAbierto;
    if (costeEditorAbierto) {
      const poner = (id: string, v: number | string | null) => {
        const campo = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
        if (campo && campo !== document.activeElement) campo.value = v === null ? '' : String(v);
      };
      poner('mapas-coste-waystone', config.waystone);
      poner('mapas-coste-tablets', config.tablets);
      poner('mapas-coste-usos', config.usos);
      poner('mapas-coste-moneda', config.moneda);
      const usosTxt = document.getElementById('mapas-coste-usos-texto');
      if (usosTxt) usosTxt.textContent = config.usos === 1 ? tx('mapa') : tx('mapas');
      const resEl = document.getElementById('mapas-coste-resultado');
      const { coste, origenCoste } = ctx.costeActualMapas();
      if (resEl) {
        resEl.textContent = porMapa === null
          ? tx('Sin coste: el neto no se puede calcular')
          : tx`= ${ctx.redondear(porMapa)} ${ctx.abreviar(config.moneda)} por mapa` + (coste === null ? ` · ${tx('Aún no hay cambio de divisas.')}` : '');
      }
      const distintos = coste === null ? 0 : deSesion.filter((m) => !m.manual && m.coste !== null && m.origen !== origenCoste).length;
      const aplicar = document.getElementById('mapas-coste-aplicar');
      if (aplicar) {
        aplicar.hidden = !distintos;
        const n = deSesion.filter((m) => !m.manual).length;
        aplicar.textContent = n === 1 ? tx('Aplicar al mapa de la sesión') : tx`Aplicar a los ${n} mapas de la sesión`;
      }
    }
  }

  function campoCosteMapa(clave: string, guardado: MapaGuardado | undefined): string {
    if (!guardado) return `<span class="c-muted">${tx`Sin liga todavía: no se puede apuntar el coste.`}</span>`;
    const config = leerConfigCoste();
    const divisas = ctx.divisasMapas();
    const tasa = divisas ? (config.moneda === divisas.primaria ? 1 : divisas.tasas.get(config.moneda)) : undefined;
    const enMoneda = guardado.coste !== null && tasa ? Number((guardado.coste * tasa).toFixed(2)) : null;
    const valor = guardado.manual && enMoneda !== null ? enMoneda : '';
    const automatico = !guardado.manual && enMoneda !== null ? tx`automático: ${ctx.redondear(enMoneda)}` : tx('automático');
    const sinCambio = tasa ? '' : ` disabled title="${ctx.escHtml(tx('Aún no hay cambio de divisas.'))}"`;
    return `<label>${tx`Coste de este mapa`}<input type="number" min="0" step="any" data-coste-mapa="${ctx.escHtml(clave)}" value="${valor}" placeholder="${ctx.escHtml(automatico)}"${sinCambio}>${ctx.abreviar(config.moneda)}</label>
      <button type="button" class="btn-link c-bad" data-eliminar-mapa-hist="${ctx.escHtml(clave)}" title="${ctx.escHtml(tx('Quita este mapa del histórico guardado'))}">${tx`Quitar del histórico`}</button>`;
  }

  function thOrdenable<T extends string>(
    col: T,
    texto: string,
    actual: DireccionOrden<T>,
    cls = 'ta-r',
    ayuda = '',
    attr = 'data-orden-hist',
  ): string {
    const activo = actual.col === col;
    const flecha = activo ? (actual.dir === 'asc' ? ' ▲' : ' ▼') : '';
    return `<th class="${cls} mapas-ordenable${activo ? ' is-sorted' : ''}" ${attr}="${col}"${ayuda ? ` title="${ctx.escHtml(ayuda)}"` : ''}>${texto}${flecha}</th>`;
  }

  function renderHistorico() {
    const cuerpo = document.getElementById('mapas-historico-body');
    if (!cuerpo) return;
    const liga = ctx.esTauri ? ctx.ligaMapas() : '';
    const primaria = ctx.esTauri ? ctx.primariaMapas() : 'divine';
    const ligaEl = document.getElementById('mapas-historico-liga');
    // Las sesiones no se separan por liga: la de cada una sale en su detalle.
    if (ligaEl) ligaEl.textContent = historicoPor === 'sesion' ? '' : liga;

    if (historicoPor === 'sesion') {
      cuerpo.innerHTML = htmlSesiones(sesionesDeRango(leerSesiones(), historicoRango), historicoRango, sesionAbierta, {
        local: ctx.local,
        escHtml: ctx.escHtml,
        precioConIcono: ctx.precioConIcono,
        formatearLoot: ctx.formatearLoot,
        conSignoLoot,
        claseSigno: ctx.claseSigno,
        fmtComma: ctx.fmtComma,
        enActual: (valor, de) => (de === primaria ? valor : ctx.divisasMapas()?.aPrimaria(valor, de)),
      });
      return;
    }

    const historico = leerHistorico();
    const res = resumenHistorico(historico, liga, primaria, historicoRango);
    const { grupos: gruposBase, agrupados, sinCoste } = compararMapas(historico, liga, primaria, historicoPor, historicoRango);
    const filtrados = historicoSoloFiables ? gruposBase.filter((g) => g.fiable) : gruposBase;
    const grupos = ordenarGruposHistorico(filtrados, ordenHistorico);

    const resumenHtml = res.mapas > 0
      ? `<div class="mapas-hist-resumen">
          <div class="mapas-hist-kpi"><div class="mapas-hist-kpi-etq">${tx`Mapas medidos`}</div><div class="mapas-hist-kpi-val num">${res.medidos} <span class="c-muted" style="font-size:var(--fs-sm);font-weight:400;">/ ${res.mapas}</span></div></div>
          <div class="mapas-hist-kpi"><div class="mapas-hist-kpi-etq">${tx`Tiempo en mapas`}</div><div class="mapas-hist-kpi-val num">${ctx.escHtml(formatearDuracion(res.segundos))}</div></div>
          <div class="mapas-hist-kpi"><div class="mapas-hist-kpi-etq">${tx`Loot total`}</div><div class="mapas-hist-kpi-val num">${ctx.precioConIcono(ctx.formatearLoot(res.loot))}</div></div>
          <div class="mapas-hist-kpi"><div class="mapas-hist-kpi-etq">${tx`Neto total`}</div><div class="mapas-hist-kpi-val num ${res.neto === null ? 'c-muted' : ctx.claseSigno(res.neto)}">${res.neto === null ? '—' : ctx.precioConIcono(conSignoLoot(res.neto))}</div></div>
          <div class="mapas-hist-kpi"><div class="mapas-hist-kpi-etq">${tx`Neto/h medio`}</div><div class="mapas-hist-kpi-val num ${res.netoHora === null ? 'c-muted' : ctx.claseSigno(res.netoHora)}">${res.netoHora === null ? '—' : ctx.precioConIcono(`${conSignoLoot(res.netoHora)}/h`)}</div></div>
        </div>`
      : '';

    const btnRango = (r: RangoHistorico, etq: string) =>
      `<button type="button" class="${historicoRango === r ? 'is-active' : ''}" data-historico-rango="${r}">${etq}</button>`;
    const controlesHtml = `<div class="mapas-hist-controles">
      <div class="mapas-conmutador">
        ${btnRango('todo', tx('Toda la liga'))}
        ${btnRango('7d', tx('7 días'))}
        ${btnRango('hoy', tx('Hoy'))}
      </div>
      <label class="mapas-hist-check">
        <input type="checkbox" id="mapas-hist-solo-fiables" ${historicoSoloFiables ? 'checked' : ''}>
        <span>${tx`Solo fiables (≥3)`}</span>
      </label>
      ${res.mapas > 0 ? `<button type="button" class="btn-link mapas-hist-export" data-historico-exportar>${tx`Exportar CSV`}</button>` : ''}
    </div>`;

    const notas = [
      agrupados ? (agrupados === 1 ? tx('1 mapa fuera: falta la lectura que separa su loot del de otro.') : tx`${agrupados} mapas fuera: faltan las lecturas que separan el loot de cada uno.`) : '',
      sinCoste ? (sinCoste === 1 ? tx('1 mapa sin coste: no cuenta en las medias de coste y neto.') : tx`${sinCoste} mapas sin coste: no cuentan en las medias de coste y neto.`) : '',
      grupos.some((g) => g.sinSumar) ? tx('Hay loot sin precio que no se ha sumado (equipo raro, waystones): el neto real puede ser mayor.') : '',
    ].filter(Boolean).map((n) => `<div class="c-muted" style="margin-top: 6px; font-size: var(--fs-sm);">${ctx.escHtml(n)}</div>`).join('');

    const importe = (v: number | null) => (v === null ? '—' : ctx.precioConIcono(ctx.formatearLoot(v)));
    const neto = (v: number | null, sufijo = '') =>
      `<td class="ta-r num ${v === null ? 'c-muted' : ctx.claseSigno(v)}">${v === null ? '—' : ctx.precioConIcono(`${conSignoLoot(v)}${sufijo}`)}</td>`;

    const tablaHtml = grupos.length
      ? `<div class="table-wrap"><table class="poe-table"><thead><tr>
          ${thOrdenable('grupo', historicoPor === 'nivel' ? tx('Nivel') : tx('Mapa'), ordenHistorico, '')}
          ${thOrdenable('medidos', tx('Medidos'), ordenHistorico)}
          ${thOrdenable('segundos', tx('Tiempo'), ordenHistorico)}
          ${thOrdenable('muertes', tx('Muertes'), ordenHistorico, 'ta-c')}
          ${thOrdenable('loot', tx('Loot medio'), ordenHistorico)}
          ${thOrdenable('coste', tx('Coste medio'), ordenHistorico)}
          ${thOrdenable('neto', tx('Neto medio'), ordenHistorico)}
          ${thOrdenable('netoHora', tx('Neto/h'), ordenHistorico, 'ta-r', tx('Por hora dentro del mapa'))}
        </tr></thead><tbody>${grupos.map((g) => `<tr${g.fiable ? '' : ` class="mapas-pocos-datos" title="${ctx.escHtml(tx('Pocos datos: hacen falta 3 mapas medidos y con coste para fiarse.'))}"`}>
          <td>${ctx.escHtml(g.grupo)}</td>
          <td class="ta-r num">${g.medidos}</td>
          <td class="ta-r num">${minutosSegundos(g.segundos)}</td>
          <td class="ta-c num ${g.muertes ? 'c-bad' : 'c-muted'}">${g.muertes}</td>
          <td class="ta-r num">${importe(g.loot)}</td>
          <td class="ta-r num">${importe(g.coste)}</td>
          ${neto(g.neto)}
          ${neto(g.netoHora, '/h')}
        </tr>`).join('')}</tbody></table></div>`
      : `<div class="empty-item-box" style="padding: 14px;">${
          historicoSoloFiables && gruposBase.length
            ? tx('Ningún grupo tiene todavía 3 mapas medidos con coste.')
            : tx('Aún no hay mapas medidos en esta liga. Activa «Registrar el loot» en Sesión del Atlas y pon el coste por mapa.')
        }</div>`;

    cuerpo.innerHTML = resumenHtml + controlesHtml + tablaHtml + notas;
  }

  function renderVistaMapasReal() {
    if (!ctx.esTauri) return;
    for (const id of ['mapas-demo-tag', 'mapas-tabla-demo-tag']) document.getElementById(id)?.remove();
    const sesionRust = ctx.getSesionRust();
    const resumen = sesionRust ? resumirSesion(sesionRust) : null;
    const mapas = sesionRust ? mapasDeSesion(sesionRust) : [];
    const lectura = ctx.lecturaPatrimonioActual();
    const ben = resumen && sesionRust?.sesion
      ? calcularBeneficio(leerBase(localStorage), sesionRust.sesion.inicio, ctx.getLigaTrade(), lectura?.total, lectura ? Date.parse(lectura.fecha) : Date.now(), ctx.primariaMapas())
      : { valor: null, porHora: null };
    const loot = ctx.lootActual();
    const liga = ctx.ligaMapas();
    const porClave = new Map(leerHistorico().filter((m) => m.liga === liga).map((m) => [m.clave, m]));
    const costeDe = (clave: string) => porClave.get(clave)?.coste;

    renderBarraConfigSesion(loot, mapas.map((m) => porClave.get(m.clave)).filter((x): x is MapaGuardado => Boolean(x)));
    renderHistorico();

    const fuente = document.getElementById('mapas-fuente');
    if (fuente) {
      fuente.textContent = sesionRust?.archivo ? '' : tx('No se encontró logs/Client.txt de Path of Exile 2.');
      if (fuente.parentElement) fuente.parentElement.hidden = !fuente.textContent;
    }

    const kpis = document.getElementById('mapas-kpis');
    if (kpis) {
      const panel = (label: string, valor: string, cls: string, sub: string, estilo = '') =>
        `<div class="panel"><div class="kpi-label">${label}</div><div class="kpi-val num ${cls}" style="${estilo}">${valor}</div><div class="c-muted num" style="font-size: var(--fs-sm);">${sub}</div></div>`;
      const porHora = ben.porHora;
      const sinRitmo = ben.valor === null ? tx('Actualiza Patrimonio al empezar y al acabar') : tx('Hace falta más tiempo desde la primera lectura');
      const tEnMapas = mapas.reduce((a, m) => a + m.segundos, 0);
      const horasSesion = resumen ? resumen.totalS / 3600 : 0;
      const ritmoMapas = mapas.length && horasSesion >= 0.1 ? tx`${ctx.fmtComma(mapas.length / horasSesion, 1)} mapas/h` : tx`${mapas.length} ${mapas.length === 1 ? tx('mapa') : tx('mapas')}`;

      const paneles = [
        panel(tx('Beneficio por hora'), porHora !== null ? ctx.precioConIcono(`${ctx.conSigno(porHora)}/h`) : '—', ctx.claseSigno(porHora ?? 0),
          porHora !== null ? tx('Desde la primera lectura de Patrimonio') : sinRitmo),
        panel(tx('Beneficio de la sesión'), ben.valor !== null ? ctx.precioConIcono(ctx.conSigno(ben.valor)) : '—', ctx.claseSigno(ben.valor ?? 0),
          resumen ? tx`${formatearDuracion(resumen.totalS)} · ${resumen.muertes} muerte${resumen.muertes === 1 ? '' : 's'}${resumen.enCurso ? tx(' · en curso') : ''}` : tx('Sin sesión en el registro')),
        panel(tx('Ritmo de mapas'), mapas.length ? minutosSegundos(tEnMapas / mapas.length) : '—', 'c-good',
          mapas.length ? tx`media por mapa · ${ritmoMapas}` : tx('Aún sin mapas en esta sesión')),
      ];

      const conNeto = [...(loot?.porMapa.values() ?? [])].filter((l) => netoDeLoot(l, costeDe) !== null);
      if (conNeto.length) {
        const claves = new Set(conNeto.flatMap((l) => l.mapas));
        const sumaLoot = conNeto.reduce((s, l) => s + l.valor, 0);
        const sumaCoste = [...claves].reduce((s, c) => s + (costeDe(c) ?? 0), 0);
        const sumaSegs = mapas.filter((m) => claves.has(m.clave)).reduce((s, m) => s + m.segundos, 0);
        const netoTotal = sumaLoot - sumaCoste;
        const netoH = sumaSegs >= 1 ? `${conSignoLoot(netoTotal / (sumaSegs / 3600))}/h · ` : '';
        const medidos = claves.size === 1 && mapas.length === 1
          ? tx('1 de 1 mapa')
          : tx`${claves.size} de ${mapas.length} mapas`;
        paneles.push(panel(tx('Neto de los mapas'), ctx.precioConIcono(conSignoLoot(netoTotal)), ctx.claseSigno(netoTotal),
          `${netoH}${tx`loot ${ctx.formatearLoot(sumaLoot)} − coste ${ctx.formatearLoot(sumaCoste)}`} · ${medidos}`));
      } else if (loot?.cubiertos.size) {
        const ritmo = lootPorHora(loot, mapas);
        paneles.push(panel(tx('Loot de los mapas'), ctx.precioConIcono(ctx.formatearLoot(loot.total)), 'c-rare',
          `${ritmo !== null ? tx`${ctx.formatearLoot(ritmo)}/h dentro del mapa · ` : ''}${tx`${loot.cubiertos.size} de ${mapas.length} mapas medidos`}`));
      }
      kpis.classList.toggle('con-loot', paneles.length > 3);
      kpis.innerHTML = paneles.join('');
    }

    const titulo = document.getElementById('mapas-reparto-titulo');
    if (titulo) titulo.textContent = tx('En qué se fue el tiempo de la sesión');
    const der = document.getElementById('mapas-reparto-derecha');
    if (der) der.innerHTML = '';
    const reparto = document.getElementById('mapas-reparto');
    if (reparto) {
      const tipos: Array<[keyof NonNullable<typeof resumen>['porTipo'], string]> = [
        ['mapas', tx('Mapas')],
        ['escondite', tx('Escondite')],
        ['ciudad', tx('Ciudades')],
        ['campana', tx('Campaña')],
        ['otros', tx('Otros')],
      ];
      const total = resumen ? Math.max(1, resumen.totalS) : 1;
      const filas = resumen ? tipos.filter(([k]) => (resumen.porTipo[k] ?? 0) > 0) : [];
      const mayor = filas.length ? filas.reduce((a, b) => (resumen!.porTipo[b[0]] > resumen!.porTipo[a[0]] ? b : a))[0] : '';
      reparto.innerHTML = filas.length
        ? filas.map(([k, nombre]) => {
            const s = resumen!.porTipo[k];
            return `<div class="tablet-card ${k === mayor ? 'is-best' : ''}">
                <strong style="color: var(--text-strong);">${nombre}</strong>
                <div class="num" style="margin-top: 4px; font-weight: 600;">${ctx.escHtml(formatearDuracion(s))}</div>
                <div class="c-muted num">${tx`${Math.round((s / total) * 100)} % de la sesión`}</div>
              </div>`;
          }).join('')
        : `<div class="c-muted" style="padding: 8px 0;">${tx`Sin actividad registrada en esta sesión.`}</div>`;
    }

    const head = document.getElementById('maps-table-head');
    if (head) {
      head.innerHTML = `<tr>
        <th>${tx`Mapa`}</th>
        ${thOrdenable('nivel', tx('Nivel'), ordenSesion, '', '', 'data-orden-sesion')}
        ${thOrdenable('inicio', tx('Entrada'), ordenSesion, '', '', 'data-orden-sesion')}
        ${thOrdenable('tiempo', tx('Tiempo'), ordenSesion, 'ta-r', '', 'data-orden-sesion')}
        ${thOrdenable('muertes', tx('Muertes'), ordenSesion, 'ta-c', '', 'data-orden-sesion')}
        ${thOrdenable('loot', tx('Loot'), ordenSesion, 'ta-r', '', 'data-orden-sesion')}
        ${thOrdenable('coste', tx('Coste'), ordenSesion, 'ta-r', '', 'data-orden-sesion')}
        ${thOrdenable('neto', tx('Neto'), ordenSesion, 'ta-r', '', 'data-orden-sesion')}
      </tr>`;
    }

    const filtros = document.getElementById('mapas-filtros');
    if (filtros) {
      const conLoot = mapas.filter((m) => Boolean(loot?.porMapa.get(m.clave))).length;
      const conMuertes = mapas.filter((m) => m.muertes > 0).length;
      const boton = (k: typeof filtroMapasReal, txt: string) =>
        `<button type="button" class="${filtroMapasReal === k ? 'is-active' : ''}" data-map-filter="${k}">${txt}</button>`;
      filtros.innerHTML =
        boton('all', tx`Todos (${mapas.length})`) +
        boton('con-loot', tx`Con loot (${conLoot})`) +
        boton('limpios', tx`Sin muertes (${mapas.length - conMuertes})`) +
        boton('muertes', tx`Con muertes (${conMuertes})`);
    }

    const filasBase: FilaMapaSesion[] = mapas
      .filter((m) => {
        if (filtroMapasReal === 'con-loot') return Boolean(loot?.porMapa.get(m.clave));
        if (filtroMapasReal === 'limpios') return m.muertes === 0;
        if (filtroMapasReal === 'muertes') return m.muertes > 0;
        return true;
      })
      .map((m) => {
        const l = loot?.porMapa.get(m.clave);
        const coste = porClave.get(m.clave)?.coste ?? null;
        const neto = l ? netoDeLoot(l, costeDe) : null;
        return { mapa: m, loot: l, coste, neto };
      });
    const lista = ordenarFilasSesion(filasBase, ordenSesion);

    const body = document.getElementById('maps-table-body');
    if (body && !body.querySelector('input:focus')) {
      body.innerHTML = lista.length
        ? lista.map(({ mapa: m, loot: l, coste, neto }) => {
            const abierto = lootAbierto === m.clave;
            const guardado = porClave.get(m.clave);
            const celdaCoste = `<button type="button" class="btn-link num" data-loot-mapa="${ctx.escHtml(m.clave)}" aria-expanded="${abierto}"${coste === null ? ` title="${ctx.escHtml(tx('Sin coste: ponlo arriba o despliega este mapa.'))}"` : ''}>${coste === null ? '—' : ctx.precioConIcono(ctx.formatearLoot(coste))}</button>`;
            const ayudaNeto = !l ? tx('Sin loot medido') : neto === null ? tx('Falta el coste de algún mapa') : l.mapas.length > 1 ? tx`Resta el coste de los ${l.mapas.length} mapas que cubre este loot` : '';
            const celdaNeto = `<td class="ta-r num ${neto === null ? 'c-muted' : ctx.claseSigno(neto)}" title="${ctx.escHtml(ayudaNeto)}">${neto === null ? '—' : ctx.precioConIcono(conSignoLoot(neto))}</td>`;
            const celdaLoot = l
              ? `<button type="button" class="btn-link num" data-loot-mapa="${ctx.escHtml(m.clave)}" aria-expanded="${abierto}">${ctx.precioConIcono(ctx.formatearLoot(l.valor))}</button>`
              : loot?.cubiertos.has(m.clave)
                ? `<span class="mapas-agrupado-tag" title="${ctx.escHtml(tx('Sumado en el mapa siguiente'))}">${tx`Agrupado`}</span>`
                : `<span class="c-muted" title="${ctx.escHtml(tx('Falta la lectura de antes o la de después'))}">—</span>`;
            const detalle = abierto
              ? `<tr><td colspan="8"><div class="loot-detalle">${
                  l
                    ? (l.objetos.map((o) => `<span>${o.cantidad} × ${ctx.escHtml(o.nombre)} <span class="num c-muted">${ctx.precioConIcono(ctx.formatearLoot(o.valor * o.cantidad))}</span></span>`).join('')
                      || tx('Nada con precio.'))
                      + ctx.notasLoot(l).map((n) => `<span class="c-muted">${ctx.escHtml(n)}</span>`).join('')
                    : `<span class="c-muted">${tx`Sin loot medido`}</span>`
                }${campoCosteMapa(m.clave, guardado)}</div></td></tr>`
              : '';
            return `<tr>
              <td><strong style="color: var(--text-strong);">${ctx.escHtml(m.nombre)}</strong></td>
              <td><span class="tag num">${m.nivel}</span></td>
              <td class="c-muted num">${horaCorta(m.inicioMs)}</td>
              <td class="ta-r num">${minutosSegundos(m.segundos)}</td>
              <td class="ta-c num ${m.muertes ? 'c-bad' : 'c-muted'}">${m.muertes}</td>
              <td class="ta-r">${celdaLoot}</td>
              <td class="ta-r">${celdaCoste}</td>
              ${celdaNeto}
            </tr>${detalle}`;
          }).join('')
        : `<tr><td colspan="8" class="ta-c c-muted" style="padding: 12px;">${sesionRust?.archivo ? tx('Aún no has entrado en ningún mapa en esta sesión.') : tx('No se encontró logs/Client.txt.')}</td></tr>`;
    }
  }

  // --- Eventos ---
  document.getElementById('mapas-evitar-list')?.addEventListener('change', (e) => {
    const input = e.target instanceof HTMLInputElement && e.target.dataset.mapaPeligroId ? e.target : null;
    if (!input) return;
    const id = input.dataset.mapaPeligroId!;
    const set = new Set(ctx.getMapasPeligro());
    if (input.checked) set.add(id);
    else set.delete(id);
    ctx.actualizarMapasPeligroUi([...set]);
  });

  document.getElementById('mapas-check-body')?.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-toggle-mod-mapa]') : null;
    if (!el) return;
    togglePatronesMapa((el.getAttribute('data-toggle-mod-mapa') ?? '').split(',').filter(Boolean));
  });

  document.getElementById('mapas-cats-barra')?.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-mapa-cat]') : null;
    if (!b) return;
    categoriaActiva = b.getAttribute('data-mapa-cat') ?? '';
    renderCategorias();
    renderChecklistMapas();
  });

  document.getElementById('mapas-presets-barra')?.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    const del = target.closest('[data-preset-borrar]');
    if (del) {
      const id = del.getAttribute('data-preset-borrar')!;
      guardarPresetsMapa(eliminarPresetMapa(leerPresetsMapa(), id));
      renderPresets();
      ctx.showToast(tx('Perfil eliminado.'));
      return;
    }
    const aplicar = target.closest('[data-preset-aplicar]');
    if (aplicar) {
      const id = aplicar.getAttribute('data-preset-aplicar')!;
      const preset = leerPresetsMapa().find((p) => p.id === id);
      if (preset) {
        ctx.actualizarMapasPeligroUi(preset.ids);
        ctx.showToast(tx`Perfil «${preset.nombre}» aplicado.`);
      }
      return;
    }
    if (target.closest('[data-preset-nuevo]')) {
      presetFormAbierto = true;
      renderPresets();
      return;
    }
    if (target.closest('[data-preset-cancelar]')) {
      presetFormAbierto = false;
      renderPresets();
    }
  });

  document.getElementById('mapas-presets-barra')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('mapas-preset-nombre') as HTMLInputElement | null;
    const nombre = input?.value.trim() ?? '';
    if (!nombre) return;
    guardarPresetsMapa(crearPresetMapa(leerPresetsMapa(), nombre, ctx.getMapasPeligro()));
    presetFormAbierto = false;
    renderPresets();
    ctx.showToast(tx`Perfil «${nombre}» guardado.`);
  });

  document.getElementById('btn-ninguno-mapas-vista')?.addEventListener('click', () => ctx.actualizarMapasPeligroUi([]));
  document.getElementById('mapas-evitar-buscar')?.addEventListener('input', () => renderChecklistMapas());
  document.getElementById('btn-reset-mapas-vista')?.addEventListener('click', () => {
    ctx.actualizarMapasPeligroUi(idsPeligroPorDefecto());
    ctx.showToast(tx('Mods de mapa a evitar restablecidos por defecto.'));
  });

  document.getElementById('mapas-coste-toggle')?.addEventListener('click', () => {
    costeEditorAbierto = !costeEditorAbierto;
    renderVistaMapasReal();
  });

  document.getElementById('mapas-filtros')?.addEventListener('click', (e) => {
    if (!ctx.esTauri || !(e.target instanceof Element)) return;
    const b = e.target.closest('[data-map-filter]');
    if (!b) return;
    filtroMapasReal = (b.getAttribute('data-map-filter') as typeof filtroMapasReal) || 'all';
    renderVistaMapasReal();
  });

  document.getElementById('maps-table-head')?.addEventListener('click', (e) => {
    if (!ctx.esTauri || !(e.target instanceof Element)) return;
    const th = e.target.closest('[data-orden-sesion]');
    if (!th) return;
    const col = th.getAttribute('data-orden-sesion') as OrdenSesionCol;
    ordenSesion = ordenSesion.col === col
      ? { col, dir: ordenSesion.dir === 'desc' ? 'asc' : 'desc' }
      : { col, dir: 'desc' };
    renderVistaMapasReal();
  });

  document.getElementById('maps-table-body')?.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    const del = target.closest('[data-eliminar-mapa-hist]');
    if (del) {
      const clave = del.getAttribute('data-eliminar-mapa-hist')!;
      ctx.cambiarHistorico((h) => eliminarMapaHistorico(h, ctx.ligaMapas(), clave));
      lootAbierto = null;
      renderVistaMapasReal();
      ctx.showToast(tx('Mapa quitado del histórico.'));
      return;
    }
    const b = target.closest('[data-loot-mapa]');
    if (!b) return;
    const clave = b.getAttribute('data-loot-mapa')!;
    lootAbierto = lootAbierto === clave ? null : clave;
    (document.activeElement as HTMLElement | null)?.blur?.();
    renderVistaMapasReal();
    (document.querySelector(`[data-loot-mapa="${CSS.escape(clave)}"]`) as HTMLElement | null)?.focus();
  });

  document.getElementById('maps-table-body')?.addEventListener('change', (e) => {
    const campo = e.target instanceof HTMLInputElement && e.target.dataset.costeMapa ? e.target : null;
    if (!campo) return;
    const config = leerConfigCoste();
    const escrito = campo.value === '' ? NaN : Number(campo.value);
    const valor = escrito >= 0 ? ctx.divisasMapas()?.aPrimaria(escrito, config.moneda) ?? null : null;
    ctx.cambiarHistorico((h) => ponerCosteManual(h, ctx.ligaMapas(), campo.dataset.costeMapa!, valor));
    ctx.registrarHistorico();
    campo.blur();
    renderVistaMapasReal();
  });

  document.getElementById('mapas-coste-barra')?.addEventListener('change', () => {
    const numero = (id: string) => {
      const v = (document.getElementById(id) as HTMLInputElement | null)?.value ?? '';
      return v !== '' && Number(v) >= 0 ? Number(v) : null;
    };
    const moneda = ((document.getElementById('mapas-coste-moneda') as HTMLSelectElement | null)?.value ?? 'exalted') as 'exalted' | 'divine' | 'chaos';
    guardarConfigCoste({
      waystone: numero('mapas-coste-waystone'),
      tablets: numero('mapas-coste-tablets'),
      usos: Math.max(1, numero('mapas-coste-usos') ?? 10),
      moneda,
    });
    ctx.registrarHistorico();
    renderVistaMapasReal();
  });

  document.getElementById('mapas-coste-aplicar')?.addEventListener('click', () => {
    const { coste, origenCoste } = ctx.costeActualMapas();
    const inicioSesion = ctx.getSesionRust()?.sesion?.inicio;
    if (coste === null || !inicioSesion) return;
    ctx.cambiarHistorico((h) => aplicarCosteASesion(h, { liga: ctx.ligaMapas(), inicioSesion, coste, origenCoste }));
    renderVistaMapasReal();
  });

  document.getElementById('mapas-sesion-subtabs')?.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-sesion-subtab]') : null;
    if (!btn) return;
    const subtab = btn.dataset.sesionSubtab === 'historico' ? 'historico' : 'actual';
    const barra = document.getElementById('mapas-sesion-subtabs');
    barra?.querySelectorAll<HTMLElement>('[data-sesion-subtab]').forEach((b) => {
      const activo = b.dataset.sesionSubtab === subtab;
      b.setAttribute('aria-pressed', String(activo));
      b.setAttribute('aria-selected', String(activo));
    });
    const actualEl = document.getElementById('mapas-sesion-actual-panel');
    const histEl = document.getElementById('mapas-sesion-historico-panel');
    if (actualEl) actualEl.hidden = subtab !== 'actual';
    if (histEl) histEl.hidden = subtab !== 'historico';
    if (subtab === 'historico') renderHistorico();
  });

  document.getElementById('mapas-historico-por')?.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-historico-por]') : null;
    if (!b) return;
    historicoPor = (b.getAttribute('data-historico-por') as typeof historicoPor) || 'sesion';
    if (b.parentElement) {
      for (const otro of b.parentElement.children) otro.classList.toggle('is-active', otro === b);
    }
    renderHistorico();
  });

  document.getElementById('mapas-historico-body')?.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    const abrir = target.closest('[data-sesion-abrir]');
    if (abrir) {
      const inicio = abrir.getAttribute('data-sesion-abrir')!;
      sesionAbierta = sesionAbierta === inicio ? null : inicio;
      renderHistorico();
      (document.querySelector(`[data-sesion-abrir="${CSS.escape(inicio)}"]`) as HTMLElement | null)?.focus();
      return;
    }
    const borrar = target.closest('[data-sesion-borrar]');
    if (borrar) {
      cambiarSesiones((h) => borrarSesion(h, borrar.getAttribute('data-sesion-borrar')!));
      sesionAbierta = null;
      renderHistorico();
      ctx.showToast(tx('Sesión quitada del histórico.'));
      return;
    }

    const rango = target.closest('[data-historico-rango]');
    if (rango) {
      historicoRango = (rango.getAttribute('data-historico-rango') as RangoHistorico) || 'todo';
      renderHistorico();
      return;
    }
    const th = target.closest('[data-orden-hist]');
    if (th) {
      const col = th.getAttribute('data-orden-hist') as OrdenHistoricoCol;
      ordenHistorico = ordenHistorico.col === col
        ? { col, dir: ordenHistorico.dir === 'desc' ? 'asc' : 'desc' }
        : { col, dir: col === 'grupo' ? 'asc' : 'desc' };
      renderHistorico();
      return;
    }
    if (target.closest('[data-historico-exportar]')) {
      const liga = ctx.ligaMapas();
      const sesiones = historicoPor === 'sesion';
      const csv = sesiones
        ? exportarSesionesCsv(sesionesDeRango(leerSesiones(), historicoRango))
        : exportarHistoricoCsv(leerHistorico(), liga, ctx.primariaMapas());
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = sesiones ? 'doryanilab-sesiones.csv' : `doryanilab-mapas-${(liga || 'liga').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      ctx.showToast(tx('Histórico exportado a CSV.'));
    }
  });

  document.getElementById('mapas-historico-body')?.addEventListener('change', (e) => {
    const cb = e.target instanceof HTMLInputElement && e.target.id === 'mapas-hist-solo-fiables' ? e.target : null;
    if (!cb) return;
    historicoSoloFiables = cb.checked;
    renderHistorico();
  });

  renderHistorico();

  function abrirRegexTablet(tipo: TipoTablet) {
    const tab = document.querySelector<HTMLButtonElement>('#mapas-subtabs [data-mapas-tab="regex"]');
    tab?.click();
    regex.abrirTablet(tipo);
  }

  return {
    renderAjustesMapas,
    renderChequeoMapa,
    renderVistaMapasReal,
    renderHistorico,
    abrirRegexTablet,
  };
}
