// Vista interactiva del emulador de crafteo para la ventana principal.
// Pinta el item virtual, los botones de orbes, el selector de omen, Deshacer/Reiniciar y el gasto acumulado.
import { medidaHtml } from '../desplegables';
import { LOCAL, PCT, tx } from '../i18n';
import './emulador-vista.css';
import type { RespuestaModsPob } from '../crafteo';
import { claseDeBase } from '../bases';
import { compararCraft, type CraftPob, type FilaCraft, type PiezaEquipada } from '../comparar-craft';
import { varianteElegida } from '../variantes';
import {
  aplicar,
  cupoLado,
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
  type ResultadoAplicar,
} from '../emulador';
import {
  aplicarMaterial,
  elegirRevelado,
  lineasConCalidad,
  marcar,
  materialesDe,
  motivoSinMarcar,
  OMENS_MATERIALES,
  omensDeMaterial,
  reforjar,
  volverARevelar,
  type FamiliaMaterial,
  type MaterialEmulador,
} from '../emulador-materiales';
import { etiquetaVeredicto, fmtDelta, formatearValorLinea, type ResumenHuecoMejora } from '../mejora';
import { claseTipo, type TipoMod } from '../mods-tipo';
import { simboloVeredictoOverlay } from '../overlay-ui';
import { imagenesMonedas, type IconoMoneda } from '../plan-calculo';
import { precioHtml } from '../precio-html';

export interface OpcionesEmulador {
  icono?: IconoMoneda;
  precio?: (moneda: string) => number | undefined;
  formatear?: (valor: number) => string;
  /** Generador de azar opcional (por defecto Math.random; útil en tests). */
  azar?: () => number;
  /** Cómo cambia la build de PoB2 con este item en cada hueco; null si no hay build. */
  calcular?: (craft: CraftPob) => Promise<ResumenHuecoMejora[] | null>;
}

/** Resultado de PoB2 para el item virtual. `calculando`: los datos son del paso anterior. */
export interface CalculoCraft {
  huecos: ResumenHuecoMejora[] | null;
  calculando?: boolean;
  error?: string;
}

/** Espera antes de preguntar a PoB2, para no calcular cada paso de una serie de orbes. */
export const ESPERA_CALCULO_MS = 250;

export interface ControladorEmulador {
  mostrar(mods: RespuestaModsPob | null): void;
  /** Lo que se lleva puesto en los huecos del item; null si aún no se sabe o no va en un hueco fijo. */
  ponerEquipado(piezas: PiezaEquipada[] | null): void;
  /** Recalcula y repinta: ha cambiado algo de fuera, como la variante de la base. */
  refrescar(): void;
}

export type MenuEmulador = 'omen' | 'material';

export interface DatosVistaEmulador {
  mods: RespuestaModsPob | null;
  estado: EstadoEmulador | null;
  omen: string;
  /** Material elegido en el desplegable. */
  material?: string;
  /** Desplegable personalizado abierto actualmente (si lo hay). */
  menuAbierto?: MenuEmulador | null;
  /** Piezas con las que se compara; vacío si no hay ninguna guardada. */
  equipado?: PiezaEquipada[] | null;
  /** Hueco elegido cuando hay varios (anillos, armas). */
  hueco?: string;
  calculo?: CalculoCraft;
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
  { familia: 'alchemy', etiqueta: 'Orb of Alchemy' },
];

const GRUPOS_MATERIAL: ReadonlyArray<{ familia: FamiliaMaterial; etiqueta: string }> = [
  { familia: 'esencia', etiqueta: tx('Esencias') },
  { familia: 'aleacion', etiqueta: tx('Aleaciones') },
  { familia: 'liquido', etiqueta: tx('Líquidos') },
  { familia: 'hueso', etiqueta: tx('Huesos de Abyss') },
  { familia: 'fractura', etiqueta: tx('Fracturar') },
  { familia: 'forja', etiqueta: tx('Forja') },
  { familia: 'catalizador', etiqueta: tx('Catalizadores') },
  { familia: 'flux', etiqueta: 'Flux' },
];

const materialElegido = (d: DatosVistaEmulador): MaterialEmulador | undefined =>
  d.mods && d.estado && d.material ? materialesDe(d.mods, d.estado.nivelItem).find((m) => m.nombre === d.material) : undefined;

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

function etiquetaTier(pool: RespuestaModsPob['pool'], m: ModEmulado, nivelItem: number): string {
  if (!pool.some((x) => x.id === m.id && x.peso > 0)) {
    return `<span class="emu-mod-tier" title="${tx`Mod exclusivo de su material: no sale con orbes`}">◆</span>`;
  }
  const { tier, total } = tierDeMod(pool, m, nivelItem);
  const detalle = tx`T${tier} de ${total} · nivel ${m.nivel}`;
  return `<span class="emu-mod-tier${tier === 1 ? ' is-t1' : ''}" title="${esc(detalle)}">T${tier}</span>`;
}

const tipoEmulado = (m: ModEmulado): TipoMod => (m.fijo ? 'fractured' : m.profanado ? 'desecrated' : 'explicit');

const lineasHtml = (m: ModEmulado, catalizador?: string): string =>
  `<span class="emu-mod-lineas${claseTipo(tipoEmulado(m))}">${lineasConCalidad(m, catalizador).map((l) => `<span>${esc(l)}</span>`).join('')}</span>`;

function renderListaMods(datos: DatosVistaEmulador, tipo: 'Prefix' | 'Suffix', titulo: string): string {
  const modsPob = datos.mods!;
  const estado = datos.estado!;
  const material = materialElegido(datos);
  const suyos = estado.mods.map((m, i) => ({ m, i })).filter(({ m }) => m.tipo === tipo);
  const contenido =
    suyos.length > 0
      ? `<ul class="emu-lista-mods">${suyos
          .map(({ m, i }) => {
            const avisos = [m.fijo ? tx('Fracturado') : '', m.profanado ? tx('Profanado') : '', m.marca ? tx`Marcado: ${m.marca}` : ''].filter(Boolean);
            let boton = '';
            if (material?.familia === 'forja' && !m.marca) {
              const motivo = motivoSinMarcar(estado, modsPob, material.nombre, i);
              boton = `<button type="button" class="emu-marcar" data-emu="marcar" data-indice="${i}" title="${esc(motivo || material.nombre)}"${motivo ? ' disabled' : ''}>${tx`Marcar`}</button>`;
            }
            return `<li class="emu-mod${m.fijo ? ' is-fijo' : ''}">
              ${etiquetaTier(modsPob.pool, m, estado.nivelItem)}
              ${lineasHtml(m, estado.catalizador)}
              ${avisos.map((a) => `<span class="emu-mod-aviso">${esc(a)}</span>`).join('')}
              ${boton}
            </li>`;
          })
          .join('')}</ul>`
      : '';

  return `<div class="emu-grupo-afijo">
    <div class="emu-grupo-cab">
      <span>${esc(titulo)}</span>
      <span class="emu-cupo">${suyos.length}/${cupoLado(estado.rareza, estado.tipo, estado.mods, tipo)}</span>
    </div>
    ${contenido}
  </div>`;
}

function renderItemHtml(datos: DatosVistaEmulador, acciones: string): string {
  const modsPob = datos.mods!;
  const estado = datos.estado!;
  const max = cupoLado(estado.rareza, estado.tipo, estado.mods, 'Prefix') + cupoLado(estado.rareza, estado.tipo, estado.mods, 'Suffix');
  const calidad = estado.catalizador
    ? `<span title="${tx`El gasto en catalizadores no se cuenta: cuántos hacen falta depende del nivel del item.`}">${esc(estado.catalizador)} +20${PCT}</span>`
    : '';

  return `<div class="emu-item ${CLASE_RAREZA[estado.rareza]}">
    <div class="emu-item-cab">
      ${acciones}
      <div class="emu-item-base">${esc(modsPob.base)}</div>
      <div class="emu-item-meta">
        <span>${esc(ETIQUETA_RAREZA[estado.rareza])}</span>
        <span>${tx`iLvl ${esc(String(estado.nivelItem))}`}</span>
        <span>${estado.mods.length}/${max} mods</span>
        ${calidad}
        ${estado.corrupto ? `<span class="c-bad">${tx`Corrupto`}</span>` : ''}
      </div>
    </div>
    <div class="emu-afijos">
      ${renderListaMods(datos, 'Prefix', tx('Prefijos'))}
      ${renderListaMods(datos, 'Suffix', tx('Sufijos'))}
    </div>
    ${estado.mods.some((m) => m.marca) ? `<div class="emu-reforjar"><button type="button" data-emu="reforjar">${tx`Reforjar los mods marcados`}</button></div>` : ''}
  </div>`;
}

function deltaHtml(f: FilaCraft): string {
  if (f.estado === 'igual') return `<span class="cmp-delta">=</span>`;
  if (!f.delta) return `<span class="cmp-delta ${f.estado}">${f.enCraft ? '+' : '−'}</span>`;
  const pct = /%/.test(f.texto);
  const { min, max } = f.delta;
  const texto = min === max ? fmtDelta(min, pct) : tx`${fmtDelta(min, pct)} a ${fmtDelta(max, pct)}`;
  return `<span class="cmp-delta ${f.estado}" title="${min === max ? '' : tx`Según el roll`}">${esc(texto)}</span>`;
}

/** Cambio en el DPS, las defensas y las resistencias del personaje, según PoB2. */
function calculoHtml(c: CalculoCraft | undefined, hueco: string): string {
  if (!c) return '';
  if (c.error) return `<div class="emu-error">${tx`PoB2 no ha podido calcularlo: ${esc(c.error)}`}</div>`;
  const h = c.huecos?.find((x) => x.hueco === hueco);
  if (!h) return c.calculando ? `<div class="emu-gasto-nota">${tx`Calculando con PoB2…`}</div>` : '';
  const lineas = h.lineas.map((l) => `<li><span>${esc(l.etiqueta)}</span> <span class="cmp-delta ${l.sentido === 'mejor' ? 'sube' : 'baja'}">${esc(formatearValorLinea(l))}</span></li>`).join('');
  return `<div class="emu-calculo${c.calculando ? ' is-calculando' : ''}" aria-busy="${Boolean(c.calculando)}">
    <div class="emu-calculo-cab"><span>${tx`Tu personaje, según PoB2`}</span><span class="${{ mejora: 'tag tag-good', empeora: 'tag tag-bad', mixto: 'tag tag-warn', igual: 'tag tag-igual' }[h.veredicto]} is-sym" role="img" title="${esc(etiquetaVeredicto(h.veredicto))}" aria-label="${esc(etiquetaVeredicto(h.veredicto))}">${simboloVeredictoOverlay(h.veredicto)}</span></div>
    ${lineas ? `<ul>${lineas}</ul>` : `<div class="emu-gasto-nota">${tx`Sin cambios en tu build.`}</div>`}
    <div class="emu-gasto-nota">${tx`Con rolls medios y las runas y la calidad de tu pieza, si es del mismo tipo.`}</div>
  </div>`;
}

/** Cada mod del item virtual frente a la pieza que se lleva puesta; se repinta con cada orbe. */
function renderEquipado(datos: DatosVistaEmulador): string {
  const piezas = datos.equipado;
  if (!piezas) return '';
  const cab = (derecha: string) => `<div class="emu-gasto-cab"><span class="emu-subtitulo">${tx`Frente a lo equipado`}</span>${derecha}</div>`;
  const pieza = piezas.find((p) => p.hueco === datos.hueco) ?? piezas.find((p) => p.preferida) ?? piezas[0];
  if (!pieza) {
    return `<details class="craft-detalle"><summary>${tx`Comparar con lo que llevas puesto`}</summary><div>${tx`Copia tu pieza en el juego y pulsa «Lo llevo puesto» en Price Check, o elige tu build de PoB2 en Ajustes.`}</div></details>`;
  }
  const estado = datos.estado!;
  const filas = compararCraft(estado.mods.flatMap((m) => lineasConCalidad(m, estado.catalizador)), pieza.mods);
  // Las líneas que suman varios mods no son de un solo tipo: se quedan sin color.
  const tipos = new Map(estado.mods.flatMap((m) => lineasConCalidad(m, estado.catalizador).map((l) => [l, tipoEmulado(m)] as const)));
  const cuenta = (e: FilaCraft['estado']) => filas.filter((f) => f.estado === e).length;
  const [suben, bajan, dependen] = [cuenta('sube'), cuenta('baja'), cuenta('depende')];
  const resumen = [
    suben ? `<span class="cmp-delta sube">${suben} ${suben === 1 ? tx('sube') : tx('suben')}</span>` : '',
    bajan ? `<span class="cmp-delta baja">${bajan} ${bajan === 1 ? tx('baja') : tx('bajan')}</span>` : '',
    dependen ? `<span class="cmp-delta depende">${tx`${dependen} según el roll`}</span>` : '',
  ].filter(Boolean).join(' · ');
  const huecos = piezas.length > 1
    ? `<div class="emu-huecos">${piezas.map((p) => `<button type="button" data-emu="hueco" data-hueco="${esc(p.hueco)}" aria-pressed="${p === pieza}">${esc(p.hueco)}</button>`).join('')}</div>`
    : '';
  const lista = filas.map((f) => `<li class="emu-equipado-fila${f.enCraft ? '' : ' is-falta'}">
      <span class="emu-mod-lineas${f.enCraft ? claseTipo(tipos.get(f.texto)) : ''}"><span>${esc(f.texto)}</span>${f.equipado || !f.enCraft ? `<small>${f.equipado ? tx`Equipado: ${esc(f.equipado)}` : tx`Solo en lo equipado`}</small>` : ''}</span>
      ${deltaHtml(f)}
    </li>`).join('');
  return `<div class="emu-equipado">
    ${cab(`<span class="emu-equipado-resumen">${resumen}</span>`)}
    ${huecos}
    <div class="emu-gasto-nota">${pieza.actual ? `${esc(pieza.hueco)}: ${esc(pieza.actual)}` : tx`${esc(pieza.hueco)}: vacío`}</div>
    ${calculoHtml(datos.calculo, pieza.hueco)}
    ${lista ? `<ul class="emu-lista-mods">${lista}</ul>` : ''}
    <div class="emu-gasto-nota">${tx`Lista de mods: sin implícitos, runas ni calidad.`}</div>
  </div>`;
}

/** Opciones del mod profanado: hay que quedarse con una para seguir. */
function renderRevelar(datos: DatosVistaEmulador): string {
  const estado = datos.estado!;
  const r = estado.revelar;
  if (!r) return '';
  return `<div class="emu-revelar">
    <div class="emu-subtitulo">${tx`Elige el mod que se queda`}${r.quedan?.length ? ` · ${tx`quedan ${r.quedan.length} por revelar`}` : ''}</div>
    ${r.opciones.map((m, i) => `<button type="button" class="emu-opcion" data-emu="revelar" data-indice="${i}">
      ${etiquetaTier(datos.mods!.pool, m, estado.nivelItem)}
      ${lineasHtml(m, estado.catalizador)}
    </button>`).join('')}
    ${r.otras ? `<button type="button" data-emu="otras">${tx`Volver a tirar (Omen of Abyssal Echoes)`}</button>` : ''}
  </div>`;
}

interface OpcionDesplegable {
  valor: string;
  nombre: string;
  detalle?: string;
}

interface GrupoDesplegable {
  etiqueta: string;
  opciones: OpcionDesplegable[];
}

function renderDesplegable(
  tipo: MenuEmulador,
  accionElegir: string,
  titulo: string,
  vacio: string,
  valorActual: string,
  grupos: GrupoDesplegable[],
  abierto: boolean,
  icono?: IconoMoneda,
): string {
  const elegido = grupos.flatMap((g) => g.opciones).find((o) => o.valor === valorActual);
  const textoBoton = elegido
    ? `${elegido.nombre}${elegido.detalle ? ` — ${elegido.detalle}` : ''}`
    : vacio;
  const icoElegido = elegido ? imagenesMonedas([elegido.nombre], icono) : '';

  const menuHtml = abierto
    ? `<div class="emu-desp-menu" role="listbox" aria-label="${esc(titulo)}">
        <button type="button" role="option" class="emu-desp-op is-vacio${!elegido ? ' is-sel' : ''}" aria-selected="${!elegido}" data-emu="${accionElegir}" data-valor="">
          <span class="emu-desp-op-ico"></span>
          <span class="emu-desp-op-texto"><span class="emu-desp-op-nombre">${esc(vacio)}</span></span>
        </button>
        ${grupos
          .map(
            (g) => `<div class="emu-desp-grupo">${esc(g.etiqueta)}</div>${g.opciones
              .map((o) => {
                const sel = o.valor === valorActual;
                return `<button type="button" role="option" class="emu-desp-op${sel ? ' is-sel' : ''}" aria-selected="${sel}" data-emu="${accionElegir}" data-valor="${esc(o.valor)}">
                  <span class="emu-desp-op-ico">${imagenesMonedas([o.nombre], icono)}</span>
                  <span class="emu-desp-op-texto">
                    <span class="emu-desp-op-nombre">${esc(o.nombre)}</span>${o.detalle ? `<span class="emu-desp-op-detalle"> — ${esc(o.detalle)}</span>` : ''}
                  </span>
                </button>`;
              })
              .join('')}`,
          )
          .join('')}
      </div>`
    : '';

  return `<div class="emu-omen-campo">
    <span class="emu-campo-etiqueta">${esc(titulo)}</span>
    <div class="emu-desp${abierto ? ' is-abierto' : ''}" data-emu-desp="${tipo}">
      <button type="button" class="emu-desp-btn" data-emu="abrir-desp" data-desp="${tipo}" aria-haspopup="listbox" aria-expanded="${abierto}">
        ${icoElegido ? `<span class="emu-desp-ico">${icoElegido}</span>` : ''}
        <span class="emu-desp-texto${elegido ? '' : ' is-vacio'}">${esc(textoBoton)}</span>
        <span class="emu-desp-flecha" aria-hidden="true">${abierto ? '˄' : '˅'}</span>
      </button>
      ${medidaHtml([vacio, ...grupos.flatMap((g) => g.opciones.map((o) => `${o.nombre}${o.detalle ? ` — ${o.detalle}` : ''}`))], true)}
      ${menuHtml}
    </div>
  </div>`;
}

function renderMateriales(datos: DatosVistaEmulador): string {
  const lista = materialesDe(datos.mods!, datos.estado!.nivelItem);
  if (!lista.length) return '';
  const elegido = lista.find((m) => m.nombre === datos.material);
  const grupos: GrupoDesplegable[] = GRUPOS_MATERIAL.map((g) => ({
    etiqueta: g.etiqueta,
    opciones: lista
      .filter((m) => m.familia === g.familia)
      .map((m) => ({ valor: m.nombre, nombre: m.nombre, detalle: m.detalle })),
  })).filter((g) => g.opciones.length > 0);
  const precio = elegido && elegido.familia !== 'catalizador' ? datos.precio?.(elegido.nombre) : undefined;
  const omen = omenDeMaterial(elegido, datos);
  const boton = elegido?.familia === 'forja'
    ? `<div class="emu-gasto-nota">${tx`Pulsa «Marcar» en los mods que quieras cambiar y luego «Reforjar». El item no debe tener ya un mod fracturado.`}</div>`
    : `<button type="button" class="${omen ? 'is-con-omen' : ''}" data-emu="material"${elegido && !datos.estado!.revelar ? '' : ' disabled'}>${omen ? tx`Aplicar con ${esc(omen)}` : tx`Aplicar`}</button>`;
  return `<div class="emu-material">
    ${renderDesplegable(
      'material',
      'elegir-material',
      tx('Esencias, huesos, forja y otros materiales'),
      tx('Elige un material'),
      datos.material ?? '',
      grupos,
      datos.menuAbierto === 'material',
      datos.icono,
    )}
    ${elegido ? `<div class="emu-material-detalle">${esc(elegido.detalle)}${precio !== undefined ? ` · ${esc((datos.formatear ?? formatearPrecioDefecto)(precio))}` : ''}</div>` : ''}
    ${boton}
  </div>`;
}

function omenDeMaterial(m: MaterialEmulador | undefined, datos: DatosVistaEmulador): string | undefined {
  return omensDeMaterial(m, claseDeBase(datos.mods!) ?? '').find((o) => o.nombre === datos.omen.trim())?.nombre;
}

function renderSelectorOmen({ omen: omenActivo, icono, mods, menuAbierto }: DatosVistaEmulador): string {
  const lista = materialesDe(mods!, mods!.nivelItem);
  const clase = claseDeBase(mods!) ?? '';
  const deMaterial = OMENS_MATERIALES.filter((o) => lista.some((m) => omensDeMaterial(m, clase).includes(o)));
  const grupos: GrupoDesplegable[] = [
    ...GRUPOS_OMEN.map((g) => ({
      etiqueta: g.etiqueta,
      opciones: OMENS_EMULADOR.filter((o) => o.familia === g.familia).map((o) => ({
        valor: o.nombre,
        nombre: o.nombre,
        detalle: o.descripcion,
      })),
    })),
    ...([['esencia', tx('Esencias')], ['hueso', tx('Huesos de Abyss')]] as const).map(([familia, etiqueta]) => ({
      etiqueta,
      opciones: deMaterial
        .filter((o) => o.familia === familia)
        .map((o) => ({ valor: o.nombre, nombre: o.nombre, detalle: o.descripcion })),
    })),
  ].filter((g) => g.opciones.length > 0);

  return renderDesplegable(
    'omen',
    'elegir-omen',
    tx('Omen'),
    tx('Sin omen'),
    omenActivo,
    grupos,
    menuAbierto === 'omen',
    icono,
  );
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
    return '';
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
    conPrecio > 0 ? `<span class="emu-total">Total: ${precioHtml(formatear(total), (n) => datos.icono?.(n))}</span>` : '';

  const listaHtml = filas
    .map(
      (f) => `<li class="emu-gasto-fila">
        <span>${imagenesMonedas([f.moneda], datos.icono)}</span>
        <span class="emu-gasto-nombre">${esc(f.moneda)}</span>
        <span class="emu-gasto-usos">×${f.usos}</span>
        <span class="emu-gasto-coste">${f.subtotal !== undefined ? precioHtml(formatear(f.subtotal), (n) => datos.icono?.(n)) : ''}</span>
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
      <div class="emu-vacio">${tx`Copia un item o elige una base para simular crafteos con orbes, esencias, huesos y omens.`}</div>
    </div>`;
  }

  const { estado } = datos;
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
    <div class="emu-grid">
      <div class="emu-col">
        ${renderItemHtml(datos, `<div class="emu-acciones-cab">
          <button type="button" data-emu="deshacer"${puedeDeshacer ? '' : ' disabled'}>${tx`Deshacer`}</button>
          <button type="button" data-emu="reiniciar"${puedeReiniciar ? '' : ' disabled'}>${tx`Reiniciar`}</button>
        </div>`)}
        ${renderEquipado(datos)}
        ${renderGastoHtml(datos)}
      </div>
      <div class="emu-col emu-controles">
        ${renderRevelar(datos)}
        ${renderSelectorOmen(datos)}
        ${errorHtml}
        ${renderOrbesHtml(datos)}
        ${renderMateriales(datos)}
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
  let material = '';
  let menuAbierto: MenuEmulador | null = null;
  let equipado: PiezaEquipada[] | null = null;
  let hueco = '';
  let calculo: CalculoCraft | undefined;
  let claveCalculo = '';
  let espera: ReturnType<typeof setTimeout> | undefined;
  let error = '';

  const azar = (): number => (opciones.azar ? opciones.azar() : Math.random());

  /** Pide a PoB2 el item actual si ha cambiado desde la última vez. Mientras tanto se deja el resultado anterior. */
  function programarCalculo(): void {
    if (!opciones.calcular) return;
    const craft: CraftPob | null = equipado?.length && modsActual && estado
      ? { base: modsActual.base, nivel: estado.nivelItem, variante: varianteElegida(modsActual.base), lineas: estado.mods.flatMap((m) => lineasConCalidad(m, estado!.catalizador)) }
      : null;
    const clave = craft ? JSON.stringify(craft) : '';
    if (clave === claveCalculo) return;
    claveCalculo = clave;
    clearTimeout(espera);
    if (!craft) {
      calculo = undefined;
      return;
    }
    calculo = { huecos: calculo?.huecos ?? null, calculando: true };
    espera = setTimeout(() => {
      const terminar = (c: CalculoCraft | undefined): void => {
        if (clave !== claveCalculo) return;
        calculo = c;
        pintar();
      };
      opciones.calcular!(craft).then((huecos) => terminar(huecos ? { huecos } : undefined), (e) => terminar({ huecos: null, error: String(e) }));
    }, ESPERA_CALCULO_MS);
  }

  function colocarMenuAbierto(): void {
    if (!menuAbierto || typeof contenedor.querySelector !== 'function' || typeof window === 'undefined') return;
    const caja = contenedor.querySelector<HTMLElement>('.emu-desp.is-abierto');
    const btn = caja?.querySelector<HTMLElement>('.emu-desp-btn');
    const menu = caja?.querySelector<HTMLElement>('.emu-desp-menu');
    if (!btn || !menu) return;
    const rect = btn.getBoundingClientRect();
    // Se abre a la derecha del botón; si no cabe en la vista, se corre a la izquierda lo justo.
    const sobra = rect.left + menu.offsetWidth - contenedor.getBoundingClientRect().right;
    menu.style.left = `${-Math.max(0, Math.ceil(sobra))}px`;
    const abajo = window.innerHeight - rect.bottom - 12;
    const arriba = rect.top - 12;
    const haciaArriba = abajo < 260 && arriba > abajo;
    menu.classList.toggle('is-arriba', haciaArriba);
    const disponible = haciaArriba ? arriba : abajo;
    menu.style.maxHeight = `${Math.max(160, Math.min(460, Math.floor(disponible)))}px`;
    menu.querySelector<HTMLElement>('.emu-desp-op.is-sel')?.scrollIntoView?.({ block: 'nearest' });
  }

  function pintar(): void {
    programarCalculo();
    contenedor.innerHTML = emuladorHtml({
      mods: modsActual,
      estado,
      omen: omenActivo,
      material,
      menuAbierto,
      equipado,
      hueco,
      calculo,
      error,
      icono: opciones.icono,
      precio: opciones.precio,
      formatear: opciones.formatear,
    });
    colocarMenuAbierto();
  }

  function poner(res: ResultadoAplicar): void {
    if (esErrorEmulador(res)) error = res.error;
    else {
      estado = res;
      error = '';
    }
    pintar();
  }

  contenedor.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-emu]');
    if (!target || !contenedor.contains(target)) return;
    if ((target as HTMLButtonElement).disabled) return;

    const accion = target.dataset.emu;
    if (accion === 'abrir-desp') {
      e.stopPropagation?.();
      const desp = target.dataset.desp as MenuEmulador | undefined;
      if (!desp) return;
      menuAbierto = menuAbierto === desp ? null : desp;
      pintar();
      return;
    }

    if (accion === 'elegir-omen' || accion === 'elegir-material') {
      e.stopPropagation?.();
      const valor = target.dataset.valor ?? '';
      if (accion === 'elegir-omen') omenActivo = valor;
      else material = valor;
      menuAbierto = null;
      error = '';
      pintar();
      return;
    }

    menuAbierto = null;

    if (accion === 'orbe') {
      if (!modsActual || !estado) return;
      const moneda = target.dataset.moneda;
      if (!moneda) return;
      const omen = omenParaMoneda(moneda, omenActivo);
      poner(aplicar(estado, modsActual.pool, moneda, omen, azar));
      return;
    }

    if (accion === 'material' || accion === 'marcar') {
      if (!modsActual || !estado) return;
      const elegido = materialesDe(modsActual, estado.nivelItem).find((m) => m.nombre === material);
      if (!elegido) return;
      poner(accion === 'marcar'
        ? marcar(estado, modsActual, elegido.nombre, Number(target.dataset.indice))
        : aplicarMaterial(estado, modsActual, elegido, omenActivo.trim() || undefined, azar));
      return;
    }

    if (accion === 'reforjar') {
      if (modsActual && estado) poner(reforjar(estado, modsActual, azar));
      return;
    }

    if (accion === 'revelar' || accion === 'otras') {
      if (modsActual && estado) poner(accion === 'otras' ? volverARevelar(estado) : elegirRevelado(estado, Number(target.dataset.indice), modsActual, azar));
      return;
    }

    if (accion === 'hueco') {
      hueco = target.dataset.hueco ?? '';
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

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
      if (!menuAbierto) return;
      const nodo = e.target as Node | null;
      const dentro = nodo instanceof Element && !!nodo.closest('.emu-desp');
      if (!dentro) {
        menuAbierto = null;
        pintar();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (!menuAbierto || e.key !== 'Escape') return;
      e.stopPropagation();
      menuAbierto = null;
      pintar();
    });
  }

  pintar();

  return {
    refrescar: pintar,
    ponerEquipado(piezas: PiezaEquipada[] | null): void {
      equipado = piezas;
      claveCalculo = ''; // puede haber cambiado la build
      pintar();
    },
    mostrar(mods: RespuestaModsPob | null): void {
      if (!mods) {
        modsActual = null;
        estado = null;
        omenActivo = '';
        menuAbierto = null;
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
        material = '';
        menuAbierto = null;
        error = '';
      }
      pintar();
    },
  };
}
