// Modal estilo PoE2 para elegir qué propiedades, mods, base/categoría y margen mínimo consultar en Trade desde una pieza de Guía.
import './trade-guia-modal.css';
import { opcionesDeCatalogoTrade } from '../buscador-mods';
import { crearBuscadorMods } from '../buscador-mods-ui';
import { cargarContextoCompatibilidad, filtrarCatalogoCompatible } from '../compatibilidad-mods';
import type { ComparacionPieza, FichaItem } from '../comparar-guia';
import { PCT, tx } from '../i18n';
import { traducirHueco } from '../mejora';
import { claseTipo } from '../mods-tipo';
import { parsearLimite } from '../trade';
import {
  type FilaFiltroTradeGuia,
  type GrupoFiltroGuia,
  type ModoBusquedaGuia,
  recalcularMinimoGuia,
  type TradeGuiaPreparado,
} from '../trade-guia';
import { fichaItemHtml, marco } from './fichas-guia';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface OpcionesModalTradeGuia {
  preparar: (pieza: ComparacionPieza, fichaUnico?: FichaItem) => Promise<TradeGuiaPreparado | null>;
  abrirUrl: (url: string) => void;
  icono: (f: FichaItem) => string | undefined;
}

export interface ControladorModalTradeGuia {
  abrir: (pieza: ComparacionPieza, fichaUnico?: FichaItem) => Promise<void>;
  cerrar: () => void;
}

const TITULO_GRUPO: Record<GrupoFiltroGuia, string> = {
  propiedad: tx('Propiedades'),
  runa: tx('Runas y encantamientos'),
  implicito: tx('Implícitos'),
  explicito: tx('Explícitos'),
};

function claseRarezaTitulo(rareza: string | undefined): string {
  switch ((rareza ?? '').toUpperCase()) {
    case 'UNIQUE':
    case 'RELIC':
      return 'c-unique';
    case 'RARE':
      return 'c-rare';
    case 'MAGIC':
      return 'c-magic';
    default:
      return 'c-normal';
  }
}

function tarjetaDerechaHtml(
  prep: TradeGuiaPreparado,
  vista: 'guia' | 'puesta',
  icono: (f: FichaItem) => string | undefined,
): string {
  const p = prep.pieza;
  if (vista === 'puesta' && p.puesta) {
    return fichaItemHtml(p.puesta, tx('Llevas puesto'), icono(p.puesta));
  }
  const etiqueta = tx`Guía · ${traducirHueco(p.hueco)}`;
  if (prep.ficha) {
    return fichaItemHtml(prep.ficha, etiqueta, icono(prep.ficha), !p.fichaGuia && Boolean(p.unico));
  }
  const pedida: FichaItem = { nombre: p.unico, base: p.base, rareza: p.unico ? 'UNIQUE' : 'RARE' };
  const mods = p.mods.map((m) => `<p class="is-mod">${esc(m.texto)}</p>`).join('');
  const notas = p.notas.map((n) => `<p class="is-tenue">${esc(n)}</p>`).join('');
  return marco(p.unico ? 'unique' : 'rare', icono(pedida), p.unico ?? p.base ?? traducirHueco(p.hueco), '', [mods, notas].filter(Boolean).join('<hr>'), etiqueta);
}

export function crearModalTradeGuia(raiz: HTMLElement, op: OpcionesModalTradeGuia): ControladorModalTradeGuia {
  const dlg = document.createElement('dialog');
  dlg.className = 'tg-dialog';
  dlg.setAttribute('aria-label', tx('Buscar pieza de la guía en Trade'));
  raiz.append(dlg);

  let prep: TradeGuiaPreparado | null = null;
  let modo: ModoBusquedaGuia = 'categoria';
  let minPct = 90;
  let vistaCarta: 'guia' | 'puesta' = 'guia';
  let seq = 0;

  const cerrar = () => {
    if (dlg.open) dlg.close();
  };

  function filasFiltrables(): FilaFiltroTradeGuia[] {
    return (prep?.filas ?? []).filter((f) => Boolean(f.filtro.statId || f.filtro.propiedad));
  }

  function contarActivos(): number {
    return filasFiltrables().filter((f) => f.filtro.activo).length;
  }

  function actualizarBotonBuscar(): void {
    const btn = dlg.querySelector<HTMLButtonElement>('[data-tg-buscar]');
    if (!btn) return;
    const n = contarActivos();
    btn.textContent = n > 0
      ? (n === 1 ? tx`Abrir en Trade (1 filtro) ↗` : tx`Abrir en Trade (${n} filtros) ↗`)
      : tx('Abrir en Trade ↗');
  }

  function pintar(): void {
    if (!prep) return;
    const p = prep.pieza;
    const titulo = p.unico ?? prep.ficha?.nombre ?? p.base ?? traducirHueco(p.hueco);
    const rareza = p.unico ? 'UNIQUE' : (prep.ficha?.rareza ?? 'RARE');

    // Opciones de "Buscar por"
    const modos: Array<[ModoBusquedaGuia, string]> = [];
    if (prep.item.rareza === 'Unique') {
      modos.push(['unico', p.unico ?? titulo]);
    } else {
      if (prep.puedeBase && prep.base) modos.push(['base', prep.base]);
      if (prep.puedeCategoria && prep.clase) modos.push(['categoria', prep.clase]);
      modos.push(['cualquiera', tx('Cualquier base')]);
    }

    const gruposOrden: GrupoFiltroGuia[] = ['propiedad', 'runa', 'implicito', 'explicito'];
    const gruposHtml = gruposOrden.map((g) => {
      const conIndice = prep!.filas
        .map((fila, idx) => ({ fila, idx }))
        .filter(({ fila }) => fila.grupo === g);
      if (!conIndice.length) return '';
      const accionesGrupo = g === 'explicito'
        ? `<span class="tg-group-actions">
            <button type="button" class="btn-link" data-tg-todos="explicito">${tx`Todos`}</button>
            <span class="c-muted">·</span>
            <button type="button" class="btn-link" data-tg-ninguno="explicito">${tx`Ninguno`}</button>
          </span>`
        : '';
      const rows = conIndice.map(({ fila, idx }) => {
        const filtrable = Boolean(fila.filtro.statId || fila.filtro.propiedad);
        const modCls = g === 'propiedad' ? '' : claseTipo(fila.filtro.mod.tipo);
        const conMin = filtrable && !fila.filtro.invertido && (fila.valorBase !== undefined || fila.filtro.anadido);
        const valMin = fila.filtro.min !== undefined ? String(fila.filtro.min) : '';
        const badgeExtra = fila.filtro.anadido && fila.filtro.tipoStat && fila.filtro.tipoStat !== 'explicit' && !claseTipo(fila.filtro.mod.tipo)
          ? `<i class="bmod-badge bmod-badge-${esc(fila.filtro.tipoStat)}">${esc(fila.filtro.tipoStat)}</i>`
          : '';
        const btnQuitar = fila.filtro.anadido
          ? `<button type="button" class="trade-quitar-mod" data-tg-quitar="${idx}" title="${esc(tx('Quitar'))}" aria-label="${esc(tx('Quitar'))}">×</button>`
          : '';
        return `<div class="tg-row${fila.filtro.activo ? ' is-checked' : ''}${filtrable ? '' : ' is-disabled'}" data-tg-row="${idx}">
          <label class="tg-check-label"${filtrable ? '' : ` title="${esc(tx('Este mod no se puede filtrar automáticamente en Trade'))}"`}>
            <input type="checkbox" data-tg-check="${idx}"${fila.filtro.activo ? ' checked' : ''}${filtrable ? '' : ' disabled'}>
            ${badgeExtra}<span class="tg-mod-txt${modCls}">${esc(fila.etiqueta)}</span>
            ${fila.local ? `<span class="tg-local-pill">local</span>` : ''}
          </label>
          ${conMin ? `<input type="text" inputmode="decimal" class="tg-min-input num" data-tg-min="${idx}" value="${esc(valMin)}" placeholder="—" aria-label="${esc(tx`Mínimo para ${fila.etiqueta}`)}">` : ''}
          ${btnQuitar}
        </div>`;
      }).join('');
      return `<div class="tg-group">
        <div class="tg-group-head"><span>${esc(TITULO_GRUPO[g])}</span>${accionesGrupo}</div>
        <div class="tg-rows">${rows}</div>
      </div>`;
    }).filter(Boolean).join('');

    const toggleCarta = p.puesta
      ? `<div class="pj-modo-seg tg-card-toggle" role="group" aria-label="${tx`Comparar ficha`}">
          <button type="button" class="pj-modo-btn${vistaCarta === 'guia' ? ' is-active' : ''}" data-tg-carta="guia">${tx`Pieza de la guía`}</button>
          <button type="button" class="pj-modo-btn${vistaCarta === 'puesta' ? ' is-active' : ''}" data-tg-carta="puesta">${tx`Llevas puesto`}</button>
        </div>`
      : '';

    dlg.innerHTML = `<div class="tg-shell">
      <div class="tg-head">
        <div class="tg-head-title">
          <strong class="${claseRarezaTitulo(rareza)}">${esc(titulo)}</strong>
          <span class="c-muted">· ${esc(traducirHueco(p.hueco))}</span>
        </div>
        <button type="button" class="btn-icon-clear" data-tg-cerrar aria-label="${tx`Cerrar`}" title="${tx`Cerrar`}">✕</button>
      </div>
      <div class="tg-body">
        <div class="tg-left">
          <div class="tg-group">
            <div class="tg-group-head"><span>${tx`Buscar por`}</span></div>
            <div class="tg-modos" role="group" aria-label="${tx`Buscar por`}">
              ${modos.map(([id, etq]) => `<button type="button" class="tg-modo-btn${modo === id ? ' is-active' : ''}" data-tg-modo="${id}" aria-pressed="${modo === id}">${esc(etq)}</button>`).join('')}
            </div>
          </div>
          ${gruposHtml}
          ${prep.catalogo?.length ? `<div class="tg-add-mod" data-tg-buscador-host></div>` : ''}
          <div class="tg-slider-wrap">
            <label for="tg-pct-range">${tx`Mínimo:`} <strong class="num" data-tg-pct-val>${minPct}${PCT}</strong></label>
            <input id="tg-pct-range" type="range" min="50" max="100" step="5" value="${minPct}" data-tg-pct>
          </div>
          <div class="tg-actions">
            <button type="button" class="btn-primary" data-tg-buscar></button>
            <button type="button" data-tg-cerrar>${tx`Cerrar`}</button>
          </div>
        </div>
        <div class="tg-right">
          ${toggleCarta}
          <div class="tg-card-wrap" data-tg-carta-wrap>${tarjetaDerechaHtml(prep, vistaCarta, op.icono)}</div>
        </div>
      </div>
    </div>`;
    actualizarBotonBuscar();
    const host = dlg.querySelector<HTMLElement>('[data-tg-buscador-host]');
    if (host && prep.catalogo?.length) {
      const actual = prep;
      const buscador = crearBuscadorMods({
        placeholder: tx('+ Añadir filtro de mod compatible…'),
        ariaLabel: tx('Añadir filtro de mod'),
        permiteVerTodos: true,
        obtenerOpciones: async (verTodos) => {
          const ctx = verTodos
            ? {}
            : await cargarContextoCompatibilidad({ base: actual.base, clase: actual.clase, mods: actual.item.mods });
          const lista = verTodos ? actual.catalogo! : filtrarCatalogoCompatible(actual.catalogo!, ctx).compatibles;
          const puestos = new Set(actual.filas.map((f) => f.filtro.statTexto).filter(Boolean) as string[]);
          return opcionesDeCatalogoTrade(lista, puestos);
        },
        alElegir: (op) => {
          const stat = actual.catalogo?.find((s) => `${s.tipo}|${s.texto}` === op.id);
          if (!stat) return;
          const grupo: GrupoFiltroGuia = stat.tipo === 'implicit'
            ? 'implicito'
            : stat.tipo === 'augment' || stat.tipo === 'enchant'
              ? 'runa'
              : 'explicito';
          actual.filas.push({
            grupo,
            etiqueta: stat.texto,
            clave: `mod:${stat.texto}`,
            filtro: {
              mod: { texto: stat.texto, tipo: stat.tipo === 'augment' ? 'rune' : stat.tipo === 'implicit' || stat.tipo === 'enchant' || stat.tipo === 'fractured' || stat.tipo === 'desecrated' || stat.tipo === 'crafted' ? stat.tipo : 'explicit', valores: [] },
              statId: stat.id,
              ...(stat.ids.length > 1 ? { statAlternativas: stat.ids.slice(1) } : {}),
              statTexto: stat.texto,
              activo: true,
              anadido: true,
              tipoStat: stat.tipo,
            },
          });
          pintar();
        },
      });
      host.append(buscador.elemento);
    }
  }

  // Cerrar al hacer clic en el fondo oscuro del <dialog>
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) {
      cerrar();
      return;
    }
    const t = e.target as HTMLElement | null;
    if (!t) return;
    if (t.closest('[data-tg-cerrar]')) {
      cerrar();
      return;
    }
    const btnModo = t.closest<HTMLButtonElement>('[data-tg-modo]');
    if (btnModo && prep) {
      modo = btnModo.dataset.tgModo as ModoBusquedaGuia;
      dlg.querySelectorAll<HTMLButtonElement>('[data-tg-modo]').forEach((b) => {
        const activo = b.dataset.tgModo === modo;
        b.classList.toggle('is-active', activo);
        b.setAttribute('aria-pressed', String(activo));
      });
      return;
    }
    const btnCarta = t.closest<HTMLButtonElement>('[data-tg-carta]');
    if (btnCarta && prep) {
      vistaCarta = btnCarta.dataset.tgCarta === 'puesta' ? 'puesta' : 'guia';
      dlg.querySelectorAll<HTMLButtonElement>('[data-tg-carta]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.tgCarta === vistaCarta);
      });
      const wrap = dlg.querySelector<HTMLElement>('[data-tg-carta-wrap]');
      if (wrap) wrap.innerHTML = tarjetaDerechaHtml(prep, vistaCarta, op.icono);
      return;
    }
    const btnTodos = t.closest<HTMLButtonElement>('[data-tg-todos]');
    if (btnTodos && prep) {
      const grupo = btnTodos.dataset.tgTodos as GrupoFiltroGuia;
      prep.filas.forEach((f, idx) => {
        if (f.grupo !== grupo || !(f.filtro.statId || f.filtro.propiedad)) return;
        f.filtro.activo = true;
        const cb = dlg.querySelector<HTMLInputElement>(`[data-tg-check="${idx}"]`);
        if (cb) cb.checked = true;
        dlg.querySelector<HTMLElement>(`[data-tg-row="${idx}"]`)?.classList.add('is-checked');
      });
      actualizarBotonBuscar();
      return;
    }
    const btnNinguno = t.closest<HTMLButtonElement>('[data-tg-ninguno]');
    if (btnNinguno && prep) {
      const grupo = btnNinguno.dataset.tgNinguno as GrupoFiltroGuia;
      prep.filas.forEach((f, idx) => {
        if (f.grupo !== grupo) return;
        f.filtro.activo = false;
        const cb = dlg.querySelector<HTMLInputElement>(`[data-tg-check="${idx}"]`);
        if (cb) cb.checked = false;
        dlg.querySelector<HTMLElement>(`[data-tg-row="${idx}"]`)?.classList.remove('is-checked');
      });
      actualizarBotonBuscar();
      return;
    }
    const btnQuitar = t.closest<HTMLElement>('[data-tg-quitar]');
    if (btnQuitar && prep) {
      const idx = Number(btnQuitar.dataset.tgQuitar);
      if (prep.filas[idx]?.filtro.anadido) {
        prep.filas.splice(idx, 1);
        pintar();
      }
      return;
    }
    if (t.closest('[data-tg-buscar]') && prep) {
      const url = prep.construirEnlace({ modo, filas: prep.filas });
      op.abrirUrl(url);
      cerrar();
    }
  });

  dlg.addEventListener('change', (e) => {
    const cb = (e.target as HTMLElement | null)?.closest<HTMLInputElement>('[data-tg-check]');
    if (!cb || !prep) return;
    const idx = Number(cb.dataset.tgCheck);
    const fila = prep.filas[idx];
    if (!fila) return;
    fila.filtro.activo = cb.checked;
    dlg.querySelector<HTMLElement>(`[data-tg-row="${idx}"]`)?.classList.toggle('is-checked', cb.checked);
    actualizarBotonBuscar();
    const host = dlg.querySelector<HTMLElement>('[data-tg-buscador-host]');
    if (host && prep.catalogo?.length) {
      const actual = prep;
      const buscador = crearBuscadorMods({
        placeholder: tx('+ Añadir filtro de mod compatible…'),
        ariaLabel: tx('Añadir filtro de mod'),
        permiteVerTodos: true,
        obtenerOpciones: async (verTodos) => {
          const ctx = verTodos
            ? {}
            : await cargarContextoCompatibilidad({ base: actual.base, clase: actual.clase, mods: actual.item.mods });
          const lista = verTodos ? actual.catalogo! : filtrarCatalogoCompatible(actual.catalogo!, ctx).compatibles;
          const puestos = new Set(actual.filas.map((f) => f.filtro.statTexto).filter(Boolean) as string[]);
          return opcionesDeCatalogoTrade(lista, puestos);
        },
        alElegir: (op) => {
          const stat = actual.catalogo?.find((s) => `${s.tipo}|${s.texto}` === op.id);
          if (!stat) return;
          const grupo: GrupoFiltroGuia = stat.tipo === 'implicit'
            ? 'implicito'
            : stat.tipo === 'augment' || stat.tipo === 'enchant'
              ? 'runa'
              : 'explicito';
          actual.filas.push({
            grupo,
            etiqueta: stat.texto,
            clave: `mod:${stat.texto}`,
            filtro: {
              mod: { texto: stat.texto, tipo: stat.tipo === 'augment' ? 'rune' : stat.tipo === 'implicit' || stat.tipo === 'enchant' || stat.tipo === 'fractured' || stat.tipo === 'desecrated' || stat.tipo === 'crafted' ? stat.tipo : 'explicit', valores: [] },
              statId: stat.id,
              ...(stat.ids.length > 1 ? { statAlternativas: stat.ids.slice(1) } : {}),
              statTexto: stat.texto,
              activo: true,
              anadido: true,
              tipoStat: stat.tipo,
            },
          });
          pintar();
        },
      });
      host.append(buscador.elemento);
    }
  });

  dlg.addEventListener('input', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target || !prep) return;
    const inpMin = target.closest<HTMLInputElement>('[data-tg-min]');
    if (inpMin) {
      const idx = Number(inpMin.dataset.tgMin);
      const fila = prep.filas[idx];
      if (!fila) return;
      fila.filtro.min = parsearLimite(inpMin.value);
      fila.filtro.editado = true;
      if (inpMin.value.trim() !== '' && !fila.filtro.activo && (fila.filtro.statId || fila.filtro.propiedad)) {
        fila.filtro.activo = true;
        const cb = dlg.querySelector<HTMLInputElement>(`[data-tg-check="${idx}"]`);
        if (cb) cb.checked = true;
        dlg.querySelector<HTMLElement>(`[data-tg-row="${idx}"]`)?.classList.add('is-checked');
        actualizarBotonBuscar();
      }
      return;
    }
    const range = target.closest<HTMLInputElement>('[data-tg-pct]');
    if (range) {
      minPct = Number(range.value) || 90;
      const lbl = dlg.querySelector<HTMLElement>('[data-tg-pct-val]');
      if (lbl) lbl.textContent = `${minPct}${PCT}`;
      prep.filas.forEach((f, idx) => {
        if (f.filtro.editado || f.valorBase === undefined) return;
        f.filtro.min = recalcularMinimoGuia(f, minPct);
        const inp = dlg.querySelector<HTMLInputElement>(`[data-tg-min="${idx}"]`);
        if (inp) inp.value = f.filtro.min !== undefined ? String(f.filtro.min) : '';
      });
    }
  });

  return {
    cerrar,
    async abrir(pieza, fichaUnico) {
      const mio = ++seq;
      prep = null;
      vistaCarta = 'guia';
      dlg.innerHTML = `<div class="tg-shell tg-loading"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Preparando filtros del trade…`}</span></div>`;
      if (!dlg.open) dlg.showModal();
      try {
        const res = await op.preparar(pieza, fichaUnico);
        if (mio !== seq) return;
        if (!res) {
          cerrar();
          return;
        }
        prep = res;
        modo = res.modoInicial;
        minPct = res.minPctInicial;
        pintar();
      } catch (err) {
        if (mio !== seq) return;
        const msg = err instanceof Error ? err.message : String(err);
        dlg.innerHTML = `<div class="tg-shell"><div class="tg-head"><strong>${tx`Buscar en Trade`}</strong><button type="button" class="btn-icon-clear" data-tg-cerrar aria-label="${tx`Cerrar`}">✕</button></div><div class="tg-error"><div class="trade-error-box">${esc(msg)}</div></div></div>`;
      }
    },
  };
}
