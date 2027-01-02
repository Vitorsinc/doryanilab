// Mapas › Regex: textos para el buscador del juego. Las cinco subpestañas comparten la misma estructura
// (salida, ayuda, buscador, categorías y lista) y cada una guarda lo suyo.
import { tx } from '../i18n';
import { coincideTokensMod, parsearConsultaMod, resaltarCoincidencias } from '../buscador-mods';
import {
  buscarModsMapa,
  categoriasPatronesMapa,
  idsPeligroPorDefecto,
  leerLimiteBuscador,
  modsDePatron,
  textosBuscadorStash,
} from '../mapas';
import {
  construirRegexReliquias,
  construirRegexStash,
  construirRegexVendedores,
  MODS_RELIQUIA,
  MODS_VENDEDOR,
  type CategoriaVendedor,
  type EstadoCorrupto,
  type FiltroRegexPredefinido,
  type OpcionesRegexStash,
  type RarezaStash,
} from '../regex-filtros';
import {
  construirRegexTablets,
  filtrarModsTablet,
  idsTabletPorDefecto,
  TIPOS_TABLET,
  type TipoTablet,
  type ValorModTablet,
} from '../tablets';

export interface ContextoRegex {
  escHtml: (s: unknown) => string;
  showToast: (msg: string) => void;
  leerAjustesOverlay: () => Record<string, unknown>;
}

type Grupo = 'waystones' | 'tablets' | 'vendedores' | 'stash' | 'reliquias';
type Valor = ValorModTablet | 'todos';
type FiltrosStash = Omit<OpcionesRegexStash, 'rarezas' | 'ilvlMin'> & { rarezas: RarezaStash[]; ilvl: string };

/** Los waystones ya tenían clave propia: se conserva para no perder lo marcado. */
const CLAVE_WAYSTONES = 'doryanilab_regex_waystones';
const CLAVE = 'doryanilab_regex';

const STASH_VACIO: FiltrosStash = {
  rarezas: [], ilvl: '', calidad: false, huecos: false, corrupto: 'cualquiera', fracturado: false, incluir: '', excluir: '',
};

interface Guardado {
  sel: Record<string, string[]>;
  stash: FiltrosStash;
  tipo: TipoTablet;
}

interface Fila {
  id: string;
  texto: string;
  categoria: string;
  detalleHtml: string;
  lineas?: readonly string[];
  nivel?: string;
  ayuda: string;
}

function leerJson(clave: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? 'null');
  } catch {
    return null;
  }
}

function leerGuardado(): Guardado {
  const g = (leerJson(CLAVE) ?? {}) as Partial<Guardado>;
  const sel = { ...g.sel };
  const waystones = leerJson(CLAVE_WAYSTONES);
  if (Array.isArray(waystones)) sel.waystones = waystones.filter((x): x is string => typeof x === 'string');
  return {
    sel,
    stash: { ...STASH_VACIO, ...g.stash },
    tipo: TIPOS_TABLET.some((t) => t.id === g.tipo) ? g.tipo! : 'irradiated',
  };
}

export function iniciarRegexVista(ctx: ContextoRegex): { render: () => void; abrirTablet: (tipo: TipoTablet) => void } {
  const estado = leerGuardado();
  let grupo: Grupo = 'waystones';
  let valor: Valor = 'todos';
  const buscado: Record<string, string> = {};
  const categoria: Record<string, string> = {};

  const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
  const esc = (s: unknown) => ctx.escHtml(s);
  const limiteActual = () => leerLimiteBuscador(ctx.leerAjustesOverlay().limiteBuscadorStash);
  /** Cada subpestaña, y cada tipo de tablet, lleva su selección, su búsqueda y su categoría. */
  const clave = () => (grupo === 'tablets' ? `tablets:${estado.tipo}` : grupo);

  function porDefecto(): string[] {
    if (grupo === 'waystones') return idsPeligroPorDefecto();
    if (grupo === 'tablets') return idsTabletPorDefecto(estado.tipo);
    if (grupo === 'vendedores') return ['vend-ms', 'vend-lvl', 'vend-spirit'];
    if (grupo === 'reliquias') return ['rel-honour-res', 'rel-max-honour', 'rel-merchant'];
    return [];
  }

  const seleccion = () => new Set(estado.sel[clave()] ?? porDefecto());

  function guardar() {
    try {
      if (estado.sel.waystones) localStorage.setItem(CLAVE_WAYSTONES, JSON.stringify(estado.sel.waystones));
      localStorage.setItem(CLAVE, JSON.stringify(estado));
    } catch { /* sin sitio: se queda en memoria */ }
  }

  function categorias(): [string, string][] {
    if (grupo === 'waystones') return categoriasPatronesMapa().map((c) => [c, c]);
    if (grupo === 'vendedores') {
      return [
        ['equipo', tx('Equipo')],
        ['habilidades', tx('Habilidades')],
        ['defensa', tx('Defensa')],
        ['reciclaje', tx('Reciclaje')],
      ] satisfies [CategoriaVendedor, string][];
    }
    // Las Irradiated solo admiten mods generales: no hay nada que separar.
    if (grupo === 'tablets' && estado.tipo !== 'irradiated') {
      return [['propios', tx('Propios')], ['generales', tx('Generales')]];
    }
    return [];
  }

  function filaPredefinida(m: FiltroRegexPredefinido): Fila {
    return {
      id: m.id,
      texto: m.etiqueta(),
      categoria: m.categoria ?? '',
      detalleHtml: `<code class="mapas-rx-codigo">${esc(m.regex)}</code>`,
      ayuda: m.regex,
    };
  }

  /** Filas de la subpestaña que pasan el buscador y la categoría elegidos. */
  function filas(): Fila[] {
    const consulta = buscado[clave()] ?? '';
    const cat = categoria[clave()] ?? '';
    let lista: Fila[];
    if (grupo === 'waystones') {
      const nivelTitulo: Record<string, string> = {
        peligro: tx('Peligro por defecto'),
        aviso: tx('Aviso ámbar si está desmarcado'),
      };
      lista = buscarModsMapa(consulta).map(({ patron: p, lineas }) => ({
        id: p.id,
        texto: p.etiqueta,
        categoria: p.categoria,
        detalleHtml: `<span class="mapas-evitar-cat">${esc(p.categoria)}</span>`,
        lineas,
        nivel: `<span class="mapas-nivel-dot n-${p.nivel}" title="${esc(nivelTitulo[p.nivel] ?? tx('Opcional'))}" aria-hidden="true"></span>`,
        ayuda: modsDePatron(p).join('\n'),
      }));
    } else {
      if (grupo === 'tablets') {
        const nombreValor: Record<ValorModTablet, string> = { alto: tx('Alto'), medio: tx('Medio'), bajo: tx('Bajo') };
        const orden: ValorModTablet[] = ['alto', 'medio', 'bajo'];
        lista = filtrarModsTablet(estado.tipo, valor)
          // Primero los propios del tipo y, dentro, los de más valor.
          .sort((a, b) => a.tipos.length - b.tipos.length || orden.indexOf(a.valor) - orden.indexOf(b.valor))
          .map((m) => ({
            id: m.id,
            texto: m.texto,
            categoria: m.tipos.length === 1 ? 'propios' : 'generales',
            detalleHtml: `<span class="mapas-evitar-cat">${esc(nombreValor[m.valor])} · <code class="mapas-rx-codigo">${esc(m.regex)}</code></span>`,
            ayuda: m.regex,
          }));
      } else {
        lista = (grupo === 'vendedores' ? MODS_VENDEDOR : grupo === 'reliquias' ? MODS_RELIQUIA : []).map(filaPredefinida);
      }
      const tokens = parsearConsultaMod(consulta);
      if (tokens.length) lista = lista.filter((f) => coincideTokensMod(f.texto, tokens, f.ayuda));
    }
    return lista.filter((f) => !cat || f.categoria === cat);
  }

  function renderSalida() {
    const salida = el('mapas-rx-salida');
    if (!salida) return;
    const limite = limiteActual();
    const ids = [...seleccion()];
    let bloques: string[];
    let excede = false;
    if (grupo === 'waystones') bloques = textosBuscadorStash(ids, limite);
    else if (grupo === 'tablets') bloques = construirRegexTablets(ids, limite).bloques;
    else if (grupo === 'vendedores') bloques = construirRegexVendedores(ids, limite).bloques;
    else if (grupo === 'reliquias') bloques = construirRegexReliquias(ids, limite).bloques;
    else {
      const f = estado.stash;
      const ilvl = f.ilvl.trim() ? Number(f.ilvl) : NaN;
      const res = construirRegexStash({ ...f, ilvlMin: Number.isFinite(ilvl) ? ilvl : null }, limite);
      bloques = res.texto ? [res.texto] : [];
      excede = res.excede;
    }
    if (!bloques.length) {
      const vacio = grupo === 'stash'
        ? tx('Elige filtros o escribe términos para generar la regex del stash.')
        : tx('Marca algún mod para crear el texto.');
      salida.innerHTML = `<div class="c-muted">${esc(vacio)}</div>`;
      return;
    }
    const aviso = excede
      ? `<div class="c-bad mapas-buscador-aviso">${esc(tx`Supera el límite de ${limite} caracteres.`)}</div>`
      : bloques.length > 1
        ? `<div class="mapas-buscador-aviso">${esc(tx`Dividido en ${bloques.length} bloques por el límite de ${limite} caracteres.`)}</div>`
        : '';
    salida.innerHTML = bloques.map((t, i) => `<div class="mapas-buscador-texto">
        <code>${esc(t)}</code>
        <span class="mapas-buscador-len${excede ? ' c-bad' : ''}">${t.length}/${limite}</span>
        ${bloques.length > 1 ? `<span class="c-muted num">${i + 1}/${bloques.length}</span>` : ''}
        <button type="button" class="btn-link" data-copiar-stash="${esc(t)}">${tx`Copiar`}</button>
      </div>`).join('') + aviso;
  }

  const chip = (atributo: string, v: string, etiqueta: string, activo: boolean) =>
    `<button type="button" class="mapas-cat-btn${activo ? ' is-active' : ''}" ${atributo}="${esc(v)}" aria-pressed="${activo}">${esc(etiqueta)}</button>`;

  function renderLista() {
    const sel = seleccion();
    const cuenta = el('mapas-regex-count');
    if (cuenta) cuenta.textContent = grupo === 'stash' ? '' : tx`${sel.size} seleccionados`;
    const lista = el('mapas-rx-list');
    if (!lista) return;
    if (grupo === 'stash') {
      lista.innerHTML = '';
      return;
    }
    const tokens = parsearConsultaMod(buscado[clave()] ?? '');
    lista.innerHTML = filas().map((f) => `<label class="mapas-evitar-item${sel.has(f.id) ? ' is-checked' : ''}" title="${esc(f.ayuda)}">
        <span class="mapas-evitar-izq">
          <input type="checkbox" data-rx-id="${esc(f.id)}" ${sel.has(f.id) ? 'checked' : ''}>
          ${f.nivel ?? ''}
          <span>${resaltarCoincidencias(f.texto, tokens)}${(f.lineas ?? []).map((l) => `<small class="mapas-evitar-linea">${resaltarCoincidencias(l, tokens)}</small>`).join('')}</span>
        </span>
        ${f.detalleHtml}
      </label>`).join('') || `<div class="c-muted">${tx`Ningún mod coincide.`}</div>`;
  }

  function renderStash() {
    const caja = el('mapas-rx-stash');
    if (!caja) return;
    caja.hidden = grupo !== 'stash';
    if (grupo !== 'stash') return;
    const f = estado.stash;
    const rarezas: [RarezaStash, string][] = [
      ['normal', tx('Normal')], ['magic', tx('Mágico')], ['rare', tx('Raro')], ['unique', tx('Único')],
    ];
    const casilla = (attr: string, marcado: boolean, etiqueta: string) =>
      `<label class="mapas-stash-chip${marcado ? ' is-checked' : ''}"><input type="checkbox" ${attr} ${marcado ? 'checked' : ''}><span>${esc(etiqueta)}</span></label>`;
    const opcion = (v: EstadoCorrupto, etiqueta: string) =>
      `<option value="${v}"${f.corrupto === v ? ' selected' : ''}>${esc(etiqueta)}</option>`;
    caja.innerHTML = `
      <div class="mapas-stash-fila">
        <span class="c-muted">${esc(tx('Rareza'))}</span>
        <div class="mapas-stash-chips">${rarezas.map(([id, lbl]) => casilla(`data-stash-rareza="${id}"`, f.rarezas.includes(id), lbl)).join('')}</div>
      </div>
      <div class="mapas-stash-fila">
        <label class="mapas-stash-campo">${esc(tx('ilvl mín.'))}
          <input type="number" data-stash="ilvl" min="1" max="100" placeholder="82" value="${esc(f.ilvl)}">
        </label>
        <label class="mapas-stash-campo">${esc(tx('Corrupto'))}
          <select data-stash="corrupto">${opcion('cualquiera', tx('Cualquiera'))}${opcion('si', tx('Solo corruptos'))}${opcion('no', tx('Sin corromper'))}</select>
        </label>
        ${casilla('data-stash="calidad"', f.calidad, tx('Con calidad'))}
        ${casilla('data-stash="huecos"', f.huecos, tx('Con huecos'))}
        ${casilla('data-stash="fracturado"', f.fracturado, tx('Fracturado'))}
      </div>
      <div class="mapas-stash-textos">
        <input type="text" data-stash="incluir" placeholder="${esc(tx('Incluir términos (separados por coma)'))}" value="${esc(f.incluir)}" autocomplete="off" spellcheck="false">
        <input type="text" data-stash="excluir" placeholder="${esc(tx('Excluir términos (separados por coma)'))}" value="${esc(f.excluir)}" autocomplete="off" spellcheck="false">
      </div>`;
  }

  /** Todo lo que cambia al cambiar de subpestaña o de tipo de tablet. */
  function render() {
    const panel = el('mapas-regex-panel');
    if (!panel) return;
    panel.dataset.grupo = grupo;
    for (const b of panel.querySelectorAll<HTMLButtonElement>('[data-mapas-subtab]')) {
      b.setAttribute('aria-pressed', String(b.dataset.mapasSubtab === grupo));
    }
    const textos: Record<Grupo, [string, string]> = {
      waystones: [tx('Regex de Waystones'), tx('Pégalo en el buscador del stash con el juego en inglés: se iluminan los waystones que llevan mods marcados.')],
      tablets: [tx('Regex de Tablets'), tx('Pégalo en el buscador del stash con el juego en inglés: se iluminan las tablets que llevan mods marcados.')],
      vendedores: [tx('Regex de Vendedores'), tx('Pégalo en el buscador de los vendedores (con el juego en inglés) para resaltar piezas útiles.')],
      stash: [tx('Regex de Stash / Ítems'), tx('Pégalo en el buscador del stash con el juego en inglés.')],
      reliquias: [tx('Regex de Reliquias'), tx('Filtra reliquias del Trial of the Sekhemas en tu stash.')],
    };
    const titulo = el('mapas-regex-titulo');
    if (titulo) titulo.textContent = textos[grupo][0];
    const ayuda = el('mapas-rx-ayuda');
    if (ayuda) ayuda.textContent = textos[grupo][1];
    const limite = el<HTMLSelectElement>('mapas-buscador-limite');
    if (limite) limite.value = String(limiteActual());

    const tipos = el('mapas-rx-tipos');
    if (tipos) {
      tipos.hidden = grupo !== 'tablets';
      tipos.innerHTML = TIPOS_TABLET.map((t) => chip('data-rx-tipo', t.id, t.nombre, t.id === estado.tipo)).join('');
    }
    const buscar = el<HTMLInputElement>('mapas-rx-buscar');
    if (buscar) {
      buscar.hidden = grupo === 'stash';
      buscar.value = buscado[clave()] ?? '';
    }
    const selValor = el<HTMLSelectElement>('mapas-rx-valor');
    if (selValor) {
      selValor.hidden = grupo !== 'tablets';
      const opciones: [Valor, string][] = [['todos', tx('Todos')], ['alto', tx('Alto')], ['medio', tx('Medio')], ['bajo', tx('Bajo')]];
      selValor.innerHTML = opciones.map(([v, lbl]) => `<option value="${v}">${esc(lbl)}</option>`).join('');
      selValor.value = valor;
    }
    const defecto = el('btn-rx-defecto');
    if (defecto) defecto.hidden = grupo === 'stash';
    const ninguno = el('btn-rx-ninguno');
    if (ninguno) ninguno.textContent = grupo === 'stash' ? tx('Limpiar filtros') : tx('Desmarcar todos');

    renderCategorias();
    renderStash();
    renderSalida();
    renderLista();
  }

  function renderCategorias() {
    const barra = el('mapas-rx-cats');
    if (!barra) return;
    const cats = categorias();
    const activa = categoria[clave()] ?? '';
    barra.hidden = !cats.length;
    barra.innerHTML = [['', tx('Todas')], ...cats].map(([v, lbl]) => chip('data-rx-cat', v, lbl, v === activa)).join('');
  }

  function marcar(ids: string[]) {
    estado.sel[clave()] = ids;
    guardar();
    renderSalida();
    renderLista();
  }

  const panel = el('mapas-regex-panel');
  panel?.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const b = e.target.closest<HTMLElement>('button');
    if (!b) return;
    const d = b.dataset;
    if (d.mapasSubtab) {
      grupo = d.mapasSubtab as Grupo;
      render();
    } else if (d.rxTipo) {
      estado.tipo = d.rxTipo as TipoTablet;
      guardar();
      render();
    } else if (d.rxCat !== undefined) {
      categoria[clave()] = d.rxCat;
      renderCategorias();
      renderLista();
    } else if (b.id === 'btn-rx-ninguno') {
      if (grupo === 'stash') {
        estado.stash = { ...STASH_VACIO, rarezas: [] };
        guardar();
        render();
      } else marcar([]);
    } else if (b.id === 'btn-rx-defecto') {
      marcar(porDefecto());
    } else if (d.copiarStash !== undefined) {
      navigator.clipboard.writeText(d.copiarStash).then(
        () => ctx.showToast(grupo === 'vendedores'
          ? tx('Texto copiado: pégalo en el buscador del vendedor.')
          : tx('Texto copiado: pégalo en el buscador del stash.')),
        () => ctx.showToast(tx('No se ha podido copiar.')),
      );
    }
  });

  /** Guarda un campo del formulario del stash y rehace solo la salida, para no perder el foco. */
  function cambiarStash(campo: HTMLInputElement | HTMLSelectElement) {
    const nombre = campo.dataset.stash as keyof FiltrosStash | undefined;
    const rareza = campo.dataset.stashRareza as RarezaStash | undefined;
    const marcado = campo instanceof HTMLInputElement && campo.checked;
    if (rareza) {
      const resto = estado.stash.rarezas.filter((r) => r !== rareza);
      estado.stash.rarezas = marcado ? [...resto, rareza] : resto;
    } else if (nombre) {
      const nuevo = campo.type === 'checkbox' ? marcado : campo.value;
      estado.stash = { ...estado.stash, [nombre]: nuevo };
    }
    if (campo.type === 'checkbox') campo.closest('label')?.classList.toggle('is-checked', marcado);
    guardar();
    renderSalida();
  }

  panel?.addEventListener('input', (e) => {
    const campo = e.target;
    if (!(campo instanceof HTMLInputElement || campo instanceof HTMLSelectElement)) return;
    if (campo.id === 'mapas-rx-buscar') {
      buscado[clave()] = campo.value;
      renderLista();
    } else if (campo.dataset.stash || campo.dataset.stashRareza) {
      cambiarStash(campo);
    }
  });

  panel?.addEventListener('change', (e) => {
    const campo = e.target;
    if (campo instanceof HTMLInputElement && campo.dataset.rxId) {
      const sel = seleccion();
      if (campo.checked) sel.add(campo.dataset.rxId);
      else sel.delete(campo.dataset.rxId);
      marcar([...sel]);
    } else if (campo instanceof HTMLSelectElement && campo.id === 'mapas-rx-valor') {
      valor = campo.value as Valor;
      renderLista();
    } else if (campo instanceof HTMLSelectElement && campo.id === 'mapas-buscador-limite') {
      const a = ctx.leerAjustesOverlay();
      a.limiteBuscadorStash = leerLimiteBuscador(campo.value);
      localStorage.setItem('ajustes', JSON.stringify(a));
      renderSalida();
    }
  });

  function abrirTablet(tipo: TipoTablet) {
    grupo = 'tablets';
    estado.tipo = tipo;
    guardar();
    render();
  }

  return { render, abrirTablet };
}
