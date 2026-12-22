// Vista interactiva del emulador de crafteo para la ventana principal.
// Pinta el item virtual, los botones de orbes, el selector de omen, Deshacer/Reiniciar y el gasto acumulado.
import { LOCAL, tx } from '../i18n';
import './emulador-vista.css';
import { maxAfijosPorLado, type RespuestaModsPob } from '../crafteo';
import {
  aplicar,
  deshacer,
  esErrorEmulador,
  esOmenCompatible,
  estadoInicial,
  MONEDAS_EMULADOR,
  OMENS_EMULADOR,
  puedeAplicar,
  tierDeMod,
  type EstadoEmulador,
  type FamiliaOrbe,
  type InfoMonedaEmulador,
  type ModEmulado,
  type RarezaEmulador,
} from '../emulador';
import { imagenesMonedas, type IconoMoneda } from '../plan-calculo';

export interface OpcionesEmulador {
  icono?: IconoMoneda;
  precio?: (moneda: string) => number | undefined;
  formatear?: (valor: number) => string;
  /** Generador de azar opcional (por defecto Math.random; útil en tests). */
  azar?: () => number;
}

export interface ControladorEmulador {
  mostrar(mods: RespuestaModsPob | null): void;
}

export interface DatosVistaEmulador {
  mods: RespuestaModsPob | null;
  estado: EstadoEmulador | null;
  omen: string;
  error?: string;
  icono?: IconoMoneda;
  precio?: (moneda: string) => number | undefined;
  formatear?: (valor: number) => string;
}

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const ETIQUETA_RAREZA: Record<RarezaEmulador, string> = {
  Normal: 'Normal',
  Magic: tx('Mágico'),
  Rare: tx('Raro'),
};

const CLASE_RAREZA: Record<RarezaEmulador, string> = {
  Normal: 'is-normal',
  Magic: 'is-magic',
  Rare: 'is-rare',
};

const FAMILIAS_CON_VARIANTES: ReadonlyArray<{ familia: FamiliaOrbe; corto: string }> = [
  { familia: 'transmutation', corto: 'Transmutation' },
  { familia: 'augmentation', corto: 'Augmentation' },
  { familia: 'regal', corto: 'Regal Orb' },
  { familia: 'exalted', corto: 'Exalted Orb' },
  { familia: 'chaos', corto: 'Chaos Orb' },
];

const ORBES_SIMPLES: readonly string[] = ['Orb of Alchemy', 'Orb of Annulment'];

const GRUPOS_OMEN: ReadonlyArray<{ familia: FamiliaOrbe; etiqueta: string }> = [
  { familia: 'exalted', etiqueta: 'Exalted Orb' },
  { familia: 'chaos', etiqueta: 'Chaos Orb' },
  { familia: 'annulment', etiqueta: 'Orb of Annulment' },
  { familia: 'regal', etiqueta: 'Regal Orb' },
];

function formatearPrecioDefecto(valor: number): string {
  return (Number.isFinite(valor) ? valor : 0).toLocaleString(LOCAL, {
    maximumFractionDigits: 2,
  });
}

function omenParaMoneda(moneda: string, omenActivo: string): string | undefined {
  const limpio = omenActivo.trim();
  if (!limpio) return undefined;
  return esOmenCompatible(moneda, limpio) ? limpio : undefined;
}

function renderListaMods(
  mods: readonly ModEmulado[],
  titulo: string,
  vacio: string,
  max: number,
  pool: RespuestaModsPob['pool'],
  nivelItem: number,
): string {
  const contenido =
    mods.length > 0
      ? `<ul class="emu-lista-mods">${mods
          .map((m) => {
            const { tier, total } = tierDeMod(pool, m, nivelItem);
            const t1 = tier === 1 ? ' is-t1' : '';
            const detalle = tx`T${tier} de ${total} · nivel ${m.nivel}`;
            const lineasHtml = m.lineas
              .map((l) => `<span>${esc(l)}</span>`)
              .join('');
            return `<li class="emu-mod">
              <span class="emu-mod-tier${t1}" title="${esc(detalle)}">T${tier}</span>
              <span class="emu-mod-lineas">${lineasHtml}</span>
            </li>`;
          })
          .join('')}</ul>`
      : `<div class="emu-sin-mods">${esc(vacio)}</div>`;

  return `<div class="emu-grupo-afijo">
    <div class="emu-grupo-cab">
      <span>${esc(titulo)}</span>
      <span class="emu-cupo">${mods.length}/${max}</span>
    </div>
    ${contenido}
  </div>`;
}

function renderItemHtml(modsPob: RespuestaModsPob, estado: EstadoEmulador): string {
  const prefijos = estado.mods.filter((m) => m.tipo === 'Prefix');
  const sufijos = estado.mods.filter((m) => m.tipo === 'Suffix');
  const max = maxAfijosPorLado(estado.rareza, estado.tipo);
  const claseRareza = CLASE_RAREZA[estado.rareza];

  return `<div class="emu-item ${claseRareza}">
    <div class="emu-item-cab">
      <div class="emu-item-base">${esc(modsPob.base)}</div>
      <div class="emu-item-meta">
        <span>${esc(ETIQUETA_RAREZA[estado.rareza])}</span>
        <span>${tx`iLvl ${esc(String(estado.nivelItem))}`}</span>
        <span>${estado.mods.length}/${max * 2} mods</span>
      </div>
    </div>
    <div class="emu-afijos">
      ${renderListaMods(prefijos, tx('Prefijos'), tx('Sin prefijos'), max, modsPob.pool, estado.nivelItem)}
      ${renderListaMods(sufijos, tx('Sufijos'), tx('Sin sufijos'), max, modsPob.pool, estado.nivelItem)}
    </div>
  </div>`;
}

function renderSelectorOmen(omenActivo: string, icono?: IconoMoneda): string {
  const optgroups = GRUPOS_OMEN.map((g) => {
    const opciones = OMENS_EMULADOR.filter((o) => o.familia === g.familia)
      .map((o) => {
        const sel = o.nombre === omenActivo ? ' selected' : '';
        return `<option value="${esc(o.nombre)}"${sel}>${esc(o.nombre)} — ${esc(o.descripcion)}</option>`;
      })
      .join('');
    return `<optgroup label="${esc(g.etiqueta)}">${opciones}</optgroup>`;
  }).join('');

  const iconoHtml = omenActivo
    ? `<span class="emu-omen-ico">${imagenesMonedas([omenActivo], icono)}</span>`
    : '';

  return `<label class="emu-omen-campo">
    <span>${tx`Omen activo (opcional)`}</span>
    <span class="emu-omen-fila">
      ${iconoHtml}
      <select data-emu="omen">
        <option value=""${omenActivo ? '' : ' selected'}>${tx`Sin omen`}</option>
        ${optgroups}
      </select>
    </span>
  </label>`;
}

function renderBotonOrbe(
  info: InfoMonedaEmulador,
  etiqueta: string,
  datos: DatosVistaEmulador,
): string {
  const modsPob = datos.mods!;
  const estado = datos.estado!;
  const omen = omenParaMoneda(info.nombre, datos.omen);
  const aplicable = puedeAplicar(estado, modsPob.pool, info.nombre, omen);
  const formatear = datos.formatear ?? formatearPrecioDefecto;
  const precio = datos.precio?.(info.nombre);

  const partesTitle = [info.nombre];
  if (info.nivelMinimo > 0) partesTitle.push(tx`nivel mín. ${info.nivelMinimo}`);
  if (omen) partesTitle.push(`+ ${omen}`);
  if (precio !== undefined) partesTitle.push(formatear(precio));

  const minBadge = info.nivelMinimo > 0 ? `<span class="emu-orbe-min">${info.nivelMinimo}+</span>` : '';
  const claseOmen = omen ? ' is-con-omen' : '';
  const dis = aplicable ? '' : ' disabled';

  return `<button type="button" class="emu-orbe-btn${claseOmen}" data-emu="orbe" data-moneda="${esc(info.nombre)}" title="${esc(partesTitle.join(' · '))}" aria-label="${esc(info.nombre)}"${dis}>
    ${imagenesMonedas([info.nombre], datos.icono)}
    <span class="emu-orbe-texto">${esc(etiqueta)}</span>
    ${minBadge}
  </button>`;
}

function renderOrbesHtml(datos: DatosVistaEmulador): string {
  const filasVariantes = FAMILIAS_CON_VARIANTES.map(({ familia, corto }) => {
    const lista = MONEDAS_EMULADOR.filter((m) => m.familia === familia);
    const botones = lista
      .map((info) => {
        const texto = info.variante === 'base' ? corto : info.variante;
        return renderBotonOrbe(info, texto, datos);
      })
      .join('');
    return `<div class="emu-fila-orbe">${botones}</div>`;
  }).join('');

  const botonesSimples = ORBES_SIMPLES.map((nombre) => {
    const info = MONEDAS_EMULADOR.find((m) => m.nombre === nombre)!;
    return renderBotonOrbe(info, nombre, datos);
  }).join('');

  return `<div class="emu-orbes">
    ${filasVariantes}
    <div class="emu-fila-simples">${botonesSimples}</div>
  </div>`;
}

function renderGastoHtml(datos: DatosVistaEmulador): string {
  const estado = datos.estado!;
  const entradas = Object.entries(estado.gasto).filter(([, usos]) => usos > 0);
  if (entradas.length === 0) {
    return `<div class="emu-gasto">
      <div class="emu-gasto-cab">
        <span class="emu-subtitulo">${tx`Gasto acumulado`}</span>
      </div>
      <div class="emu-gasto-nota">${tx`Sin gasto todavía.`}</div>
    </div>`;
  }

  const formatear = datos.formatear ?? formatearPrecioDefecto;
  let total = 0;
  let conPrecio = 0;
  let sinPrecio = 0;

  const filas = entradas
    .map(([moneda, usos]) => {
      const unitario = datos.precio?.(moneda);
      const subtotal = unitario !== undefined ? unitario * usos : undefined;
      if (subtotal !== undefined) {
        total += subtotal;
        conPrecio++;
      } else {
        sinPrecio++;
      }
      return { moneda, usos, subtotal };
    })
    .sort((a, b) => {
      const ca = a.subtotal ?? -1;
      const cb = b.subtotal ?? -1;
      if (cb !== ca) return cb - ca;
      if (b.usos !== a.usos) return b.usos - a.usos;
      return a.moneda.localeCompare(b.moneda);
    });

  const totalHtml =
    conPrecio > 0 ? `<span class="emu-total">Total: ${esc(formatear(total))}</span>` : '';

  const listaHtml = filas
    .map(
      (f) => `<li class="emu-gasto-fila">
        <span>${imagenesMonedas([f.moneda], datos.icono)}</span>
        <span class="emu-gasto-nombre">${esc(f.moneda)}</span>
        <span class="emu-gasto-usos">×${f.usos}</span>
        <span class="emu-gasto-coste">${f.subtotal !== undefined ? esc(formatear(f.subtotal)) : ''}</span>
      </li>`,
    )
    .join('');

  const notaSinPrecio =
    conPrecio > 0 && sinPrecio > 0
      ? `<div class="emu-gasto-nota">${tx`Sin precio conocido para ${sinPrecio === 1 ? tx('1 moneda') : tx`${sinPrecio} monedas`}.`}</div>`
      : '';

  return `<div class="emu-gasto">
    <div class="emu-gasto-cab">
      <span class="emu-subtitulo">${tx`Gasto acumulado`}</span>
      ${totalHtml}
    </div>
    <ul class="emu-gasto-lista">${listaHtml}</ul>
    ${notaSinPrecio}
  </div>`;
}

/** Genera el HTML completo del emulador para un estado dado (todo escapado). */
export function emuladorHtml(datos: DatosVistaEmulador): string {
  if (!datos.mods || !datos.estado) {
    return `<div class="emu-panel">
      <div class="emu-cabecera">
        <h3 class="emu-titulo">${tx`Emulador de crafteo`}</h3>
      </div>
      <div class="emu-vacio">${tx`Copia un item o elige una base para simular crafteos con orbes y omens.`}</div>
    </div>`;
  }

  const { mods, estado } = datos;
  const puedeDeshacer = estado.historial.length > 0;
  const puedeReiniciar =
    estado.historial.length > 0 ||
    estado.rareza !== 'Normal' ||
    estado.mods.length > 0 ||
    Object.keys(estado.gasto).length > 0;

  const errorHtml = datos.error
    ? `<div class="emu-error" role="alert">${esc(datos.error)}</div>`
    : '';

  return `<div class="emu-panel">
    <div class="emu-cabecera">
      <h3 class="emu-titulo">${tx`Emulador de crafteo`}</h3>
      <div class="emu-acciones-cab">
        <button type="button" data-emu="deshacer"${puedeDeshacer ? '' : ' disabled'}>${tx`Deshacer`}</button>
        <button type="button" data-emu="reiniciar"${puedeReiniciar ? '' : ' disabled'}>${tx`Reiniciar`}</button>
      </div>
    </div>
    <div class="emu-grid">
      <div class="emu-col">
        ${renderItemHtml(mods, estado)}
        ${renderGastoHtml(datos)}
      </div>
      <div class="emu-col emu-controles">
        ${renderSelectorOmen(datos.omen, datos.icono)}
        ${errorHtml}
        ${renderOrbesHtml(datos)}
      </div>
    </div>
  </div>`;
}

/** Crea y conecta el emulador dentro del contenedor indicado mediante eventos delegados. */
export function crearEmulador(
  contenedor: HTMLElement,
  opciones: OpcionesEmulador = {},
): ControladorEmulador {
  let modsActual: RespuestaModsPob | null = null;
  let estado: EstadoEmulador | null = null;
  let omenActivo = '';
  let error = '';

  const azar = (): number => (opciones.azar ? opciones.azar() : Math.random());

  function pintar(): void {
    contenedor.innerHTML = emuladorHtml({
      mods: modsActual,
      estado,
      omen: omenActivo,
      error,
      icono: opciones.icono,
      precio: opciones.precio,
      formatear: opciones.formatear,
    });
  }

  contenedor.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-emu]');
    if (!target || !contenedor.contains(target)) return;
    if ((target as HTMLButtonElement).disabled) return;

    const accion = target.dataset.emu;
    if (accion === 'orbe') {
      if (!modsActual || !estado) return;
      const moneda = target.dataset.moneda;
      if (!moneda) return;
      const omen = omenParaMoneda(moneda, omenActivo);
      const res = aplicar(estado, modsActual.pool, moneda, omen, azar);
      if (esErrorEmulador(res)) {
        error = res.error;
      } else {
        estado = res;
        error = '';
      }
      pintar();
      return;
    }

    if (accion === 'deshacer') {
      if (!estado || estado.historial.length === 0) return;
      estado = deshacer(estado);
      error = '';
      pintar();
      return;
    }

    if (accion === 'reiniciar') {
      if (!modsActual) return;
      estado = estadoInicial(modsActual.nivelItem, modsActual.tipo);
      omenActivo = '';
      error = '';
      pintar();
    }
  });

  contenedor.addEventListener('change', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-emu]');
    if (!target || !contenedor.contains(target)) return;
    if (target.dataset.emu !== 'omen') return;
    omenActivo = (target as HTMLSelectElement).value;
    error = '';
    pintar();
  });

  pintar();

  return {
    mostrar(mods: RespuestaModsPob | null): void {
      if (!mods) {
        modsActual = null;
        estado = null;
        omenActivo = '';
        error = '';
        pintar();
        return;
      }

      const mismaBaseYNivel =
        modsActual !== null &&
        modsActual.base === mods.base &&
        modsActual.nivelItem === mods.nivelItem;

      modsActual = mods;
      if (!mismaBaseYNivel) {
        estado = estadoInicial(mods.nivelItem, mods.tipo);
        omenActivo = '';
        error = '';
      }
      pintar();
    },
  };
}
