// Interfaz del planificador de crafteo para la ventana principal (interior de #craft-planner-grid).
// Renderiza los dos paneles («Planificador de ruta» y «¿Merece la pena?») y gestiona sus eventos delegados.
import { COMA, PCT, tx } from '../i18n';
import './plan-vista.css';
import {
  formatearProbabilidad,
  formatearRangosDeModPob,
  gruposDisponibles,
  poolCompleto,
  textoFuente,
  maxAfijosPorLado,
  notaPesos,
  type EstadoCrafteo,
  type GrupoCrafteo,
  type TipoAfijoPob,
} from '../crafteo';
import { coincidePlan, descripcionMoneda, imagenesMonedas, textoSiguiente, type DescripcionMoneda, type IconoMoneda } from '../plan-calculo';
import { materialDelPlan, type Existencias } from '../stash-materiales';
import { haceCuanto } from '../trade';
import { codificarPlan, decodificarPlan } from '../plan-compartir';
import {
  MAX_EVITAR,
  MAX_OBJETIVOS,
  NOTA_PLAN,
  textoEstado,
  tiersObjetivo,
  type EvitarPlan,
  type FalloPlan,
  type ObjetivoPlan,
  type PasoPlan,
  type PlanGuardado,
  type ResultadoPlan,
} from '../planificador';

export type Compra =
  | { estado: 'libre' }
  | { estado: 'buscando' }
  | { estado: 'lista'; precio?: number; total: number; enlace: string; sinReconocer: number }
  | { estado: 'error'; mensaje: string };

export interface DatosPlan {
  crafteo: EstadoCrafteo;
  plan: PlanGuardado | null;
  resultado: ResultadoPlan | FalloPlan | 'calculando' | null;
  formatear: (valorPrimaria: number) => string;
  compra: Compra;
  icono?: IconoMoneda;
  /** Coste sin cada objetivo, por orden y según se calculan; undefined en el que no tiene ruta. */
  alternativas?: { costes: Array<number | undefined>; total: number };
  /** Lo que pedían por el item del que se copiaron los objetivos, en la divisa primaria. */
  precioVisto?: number;
  /** Lo que hay en las pestañas del stash leídas; undefined si no se ha leído ninguna. */
  existencias?: Existencias;
  /** Moneda elegida para los precios: id de poe.ninja, o '' para la automática. */
  unidad?: string;
}

interface AccionesPlan {
  datos: () => DatosPlan | null;
  cambiarPlan: (plan: PlanGuardado | null) => void;
  cambiarUnidad: (unidad: string) => void;
  comprarHecho: () => void;
  comprarMaterial: (moneda: string, cantidad: number) => void;
  abrirEnlace: (url: string) => void;
}

/** Prefijos (y sufijos) que admite la base de raro, y mods en total. */
const maxPorLado = (c: EstadoCrafteo): number => maxAfijosPorLado('Rare', c.item.clase);
const maxMods = (c: EstadoCrafteo): number => Math.min(MAX_OBJETIVOS, 2 * maxPorLado(c));
let compartirAbierto = false;

const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const ORBE_DE_UNIDAD: Record<string, string> = { div: 'Divine Orb', ex: 'Exalted Orb', chaos: 'Chaos Orb' };

/** Precio escapado, con la imagen del orbe en lugar de «div», «ex» o «chaos» (si no carga, vuelve el texto). */
function conIcono(texto: string, icono?: IconoMoneda): string {
  return esc(texto).replace(/(\d) (div|ex|chaos)(?![a-z])/g, (todo, cifra: string, unidad: string) => {
    const url = icono?.(ORBE_DE_UNIDAD[unidad]);
    return url ? `${cifra} <img class="moneda moneda-ico" src="${esc(url)}" alt="${unidad}" title="${unidad}" draggable="false">` : todo;
  });
}

const UNIDADES = [['', tx('Automática')], ['chaos', 'Chaos'], ['exalted', 'Exalted'], ['divine', 'Divine']];

function selectorUnidad(elegida = ''): string {
  const opciones = UNIDADES.map(([v, t]) => `<option value="${v}"${v === elegida ? ' selected' : ''}>${t}</option>`).join('');
  return `<label class="plan-unidad c-muted">${tx`Precios en`} <select data-plan="unidad">${opciones}</select></label>`;
}

/** «131 – 634 [orbe]»: si las dos cifras van en la misma moneda, la unidad sale una vez. */
function rango(desde: string, hasta: string, icono?: IconoMoneda): string {
  const unidad = / (div|ex|chaos)$/.exec(hasta)?.[0];
  const corto = unidad && desde.endsWith(unidad) ? esc(desde.slice(0, -unidad.length)) : conIcono(desde, icono);
  return `${corto} – ${conIcono(hasta, icono)}`;
}

const cupo = (nombre: string, n: number, max: number): string =>
  `<span class="plan-cupo-dato${n >= max ? ' is-lleno' : ''}">${nombre} <strong class="num">${n}/${max}</strong></span>`;

function formatearUno(n: number): string {
  return (Number.isFinite(n) ? n : 0).toFixed(1).replace('.', COMA);
}

function ilvlDe(crafteo: EstadoCrafteo): number {
  return crafteo.item.nivelItem ?? crafteo.modsPob.nivelItem;
}

function claveGrupo(tipo: TipoAfijoPob, grupo: string): string {
  return `${tipo}:${grupo}`;
}

function parsearClaveGrupo(valor: string): { tipo: TipoAfijoPob; grupo: string } | null {
  const sep = valor.indexOf(':');
  if (sep <= 0) return null;
  const tipo = valor.slice(0, sep);
  const grupo = valor.slice(sep + 1);
  if ((tipo !== 'Prefix' && tipo !== 'Suffix') || !grupo) return null;
  return { tipo, grupo };
}

function opcionesTierHtml(crafteo: EstadoCrafteo, valorGrupo: string): string {
  const parsed = parsearClaveGrupo(valorGrupo);
  if (!parsed) return '';
  const tiers = tiersObjetivo(poolCompleto(crafteo.modsPob), parsed, ilvlDe(crafteo));
  return tiers
    .map((mod, idx) => {
      const t = idx + 1;
      const rango = formatearRangosDeModPob(mod);
      return `<option value="${t}">T${t}${rango ? ` (${esc(rango)})` : ''}</option>`;
    })
    .join('');
}

function etiquetaObjetivo(crafteo: EstadoCrafteo, o: Pick<ObjetivoPlan, 'grupo' | 'tipo'>): string {
  const tiers = tiersObjetivo(poolCompleto(crafteo.modsPob), o, ilvlDe(crafteo));
  if (tiers.length > 0) return tiers[0].lineas.join(' / ');
  const cualquiera = poolCompleto(crafteo.modsPob).find((m) => m.grupo === o.grupo && m.tipo === o.tipo);
  return cualquiera ? cualquiera.lineas.join(' / ') : o.grupo;
}

/** El mod con los números del peor tier que vale: los del item que se copia. */
function etiquetaTier(crafteo: EstadoCrafteo, o: ObjetivoPlan): string {
  const tiers = tiersObjetivo(poolCompleto(crafteo.modsPob), o, ilvlDe(crafteo));
  return tiers[Math.min(o.tierMin, tiers.length) - 1]?.lineas.join(' / ') ?? etiquetaObjetivo(crafteo, o);
}

function esResultadoOk(r: DatosPlan['resultado']): r is ResultadoPlan {
  return !!r && r !== 'calculando' && !('error' in r);
}

function pasoHtml(
  paso: PasoPlan,
  indice: number,
  totalObjetivos: number,
  formatear: (v: number) => string,
  icono?: IconoMoneda,
  descripcion?: DescripcionMoneda,
): string {
  const estadoTxt = textoEstado(paso.estado, totalObjetivos);
  const probHtml =
    !paso.reinicio && paso.probObjetivo > 0
      ? `<span class="plan-paso-prob num">${esc(formatearProbabilidad(paso.probObjetivo))}</span>`
      : '';
  const usosHtml = `<span class="num">${tx`×${esc(formatearUno(paso.usos))} de media`}</span>`;
  const costeHtml = `<span class="num">${tx`${conIcono(formatear(paso.coste), icono)} / uso`}</span>`;

  return `
    <li class="step-item${paso.reinicio ? ' is-reinicio' : ''}">
      <span class="step-num num">${indice + 1}</span>
      <div class="plan-paso-cuerpo">
        <div class="plan-paso-linea">
          <span class="plan-paso-estado">${esc(estadoTxt)}</span>
          <span class="plan-paso-flecha" aria-hidden="true">→</span>
          <strong class="plan-paso-accion">${imagenesMonedas(paso.monedas, icono, descripcion)}${esc(paso.accion)}</strong>
        </div>
        <div class="plan-paso-meta">
          ${probHtml}
          ${usosHtml}
          ${costeHtml}
        </div>
      </div>
    </li>
  `;
}

function renderCompartirHtml(plan: PlanGuardado | null): string {
  const codigo = plan ? codificarPlan(plan) : '';
  const desactivado = codigo ? '' : ' disabled';
  return `
    <div class="plan-compartir" data-plan-zona="compartir"${compartirAbierto ? '' : ' hidden'}>
      <div class="plan-compartir-bloque">
        <span class="plan-compartir-etiq">${tx`Código del plan actual`}</span>
        <div class="plan-compartir-fila">
          <input type="text" readonly data-plan-campo="codigo" value="${esc(codigo)}" placeholder="${tx`Sin plan guardado`}" aria-label="${tx`Código del plan actual`}">
          <button type="button" data-plan="copiar"${desactivado}>${tx`Copiar`}</button>
        </div>
      </div>
      <div class="plan-compartir-bloque">
        <span class="plan-compartir-etiq">${tx`Importar plan`}</span>
        <div class="plan-compartir-fila">
          <input type="text" data-plan-campo="importar" placeholder="${tx`Pega un código OMP1:…`}" autocomplete="off" spellcheck="false" aria-label="${tx`Código del plan a importar`}">
          <button type="button" data-plan="importar">${tx`Importar`}</button>
        </div>
        <div class="plan-compartir-error" data-plan-campo="error-importar" role="alert" hidden></div>
      </div>
    </div>
  `;
}

function renderPanelIzquierdo(
  d: DatosPlan,
  objetivos: ObjetivoPlan[],
  evitar: EvitarPlan[],
  planDeOtraBase: boolean,
  precioBaseEx: number,
): string {
  const elegidos = new Set([
    ...objetivos.map((o) => claveGrupo(o.tipo, o.grupo)),
    ...evitar.map((e) => claveGrupo(e.tipo, e.grupo)),
  ]);
  const disponibles = gruposDisponibles(d.crafteo, { incluirPresentes: true }).filter(
    (g) => !elegidos.has(claveGrupo(g.tipo, g.grupo)),
  );
  const totalMods = objetivos.length + evitar.length;
  const nPref =
    objetivos.filter((o) => o.tipo === 'Prefix').length +
    evitar.filter((e) => e.tipo === 'Prefix').length;
  const nSuf =
    objetivos.filter((o) => o.tipo === 'Suffix').length +
    evitar.filter((e) => e.tipo === 'Suffix').length;
  const porLado = maxPorLado(d.crafteo);
  const lleno = totalMods >= maxMods(d.crafteo);
  const prefDesactivado = lleno || nPref >= porLado;
  const sufDesactivado = lleno || nSuf >= porLado;

  const prefijos = disponibles.filter((g) => g.tipo === 'Prefix');
  const sufijos = disponibles.filter((g) => g.tipo === 'Suffix');

  const esHabilitado = (g: GrupoCrafteo) => !(g.tipo === 'Prefix' ? prefDesactivado : sufDesactivado);
  const grupoInicial = disponibles.find(esHabilitado);
  const claveInicial = grupoInicial ? claveGrupo(grupoInicial.tipo, grupoInicial.grupo) : '';

  const renderGrupoOpciones = (lista: GrupoCrafteo[], desactivado: boolean) =>
    lista
      .map((g) => {
        const val = claveGrupo(g.tipo, g.grupo);
        const sel = !desactivado && val === claveInicial ? ' selected' : '';
        const dis = desactivado ? ' disabled' : '';
        return `<option value="${esc(val)}"${sel}${dis}>${esc(g.etiqueta)}${g.fuente ? ` · ${esc(textoFuente(g.fuente))}` : ''}</option>`;
      })
      .join('');

  const optgroupsHtml = [
    prefijos.length
      ? `<optgroup label="${tx`Prefijos`}"${prefDesactivado ? ' disabled' : ''}>${renderGrupoOpciones(prefijos, prefDesactivado)}</optgroup>`
      : '',
    sufijos.length
      ? `<optgroup label="${tx`Sufijos`}"${sufDesactivado ? ' disabled' : ''}>${renderGrupoOpciones(sufijos, sufDesactivado)}</optgroup>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  const tiersHtml = claveInicial ? opcionesTierHtml(d.crafteo, claveInicial) : '';
  const puedeAnadir = Boolean(grupoInicial && tiersHtml);
  const sinObjetivos = objetivos.length === 0;
  const puedeEvitar = !sinObjetivos && evitar.length < MAX_EVITAR && !lleno && Boolean(grupoInicial);
  const planGuardado = d.plan && d.plan.objetivos.length > 0 ? d.plan : null;
  const hayAlgoQueBorrar = objetivos.length > 0 || planDeOtraBase;

  const avisoBaseHtml = planDeOtraBase && d.plan
    ? `<div class="plan-aviso-base" role="status">${tx`El plan guardado es para ${esc(d.plan.base)}. Al añadir un mod se empezará un plan nuevo para esta base.`}</div>`
    : '';

  const visto = planDeOtraBase ? undefined : d.plan?.visto;
  const vistoHtml = visto
    ? `<div class="plan-visto">${tx`Mods copiados de ${esc(visto.nombre)}, cada uno en su tier o mejor, desde una base de su mismo nivel.`}${visto.fuera?.length ? `<div class="c-warn">${tx`No entra en el plan: ${visto.fuera.map(esc).join(' · ')}`}</div>` : ''}</div>`
    : '';

  const listaObjetivosHtml = objetivos.length
    ? `<ul class="plan-objetivos">${objetivos
        .map((o, i) => {
          const tierTxt = o.tierMin <= 1 ? 'T1' : `T1–T${o.tierMin}`;
          const marcaTipo = o.tipo === 'Prefix' ? 'P' : 'S';
          const claseTipo = o.tipo === 'Prefix' ? 'prefix' : 'suffix';
          return `
            <li class="plan-objetivo-item">
              <span class="plan-objetivo-info">
                <span class="afijo ${claseTipo}">${marcaTipo}</span>
                <span class="tier-badge${o.tierMin <= 1 ? ' tier-1' : ''}">${esc(tierTxt)}</span>
                <span class="plan-objetivo-txt">${esc(etiquetaObjetivo(d.crafteo, o))}</span>
              </span>
              <button type="button" class="plan-quitar" data-plan="quitar" data-i="${i}" title="${tx`Quitar objetivo`}" aria-label="${tx`Quitar objetivo`}">✕</button>
            </li>
          `;
        })
        .join('')}</ul>`
    : '';

  const listaEvitarHtml = evitar.length
    ? `<ul class="plan-evitar-lista">${evitar
        .map((e, i) => {
          const ladoTxt = e.tipo === 'Prefix' ? tx('Prefijo') : tx('Sufijo');
          const claseTipo = e.tipo === 'Prefix' ? 'prefix' : 'suffix';
          return `
            <li class="plan-evitar-ficha">
              <span class="plan-evitar-info">
                <span class="plan-evitar-lado ${claseTipo}">${ladoTxt}</span>
                <span class="plan-evitar-txt">${esc(etiquetaObjetivo(d.crafteo, e))}</span>
              </span>
              <button type="button" class="plan-quitar" data-plan="quitar-evitar" data-i="${i}" title="${tx`Quitar mod a evitar`}" aria-label="${tx`Quitar mod a evitar`}">✕</button>
            </li>
          `;
        })
        .join('')}</ul>`
    : '';

  const bloqueEvitarHtml = `
    <div class="plan-evitar${sinObjetivos ? ' is-desactivado' : ''}" data-plan-zona="evitar">
      <div class="plan-evitar-controles">
        <label class="plan-campo">
          <span>${tx`Mods a evitar`}</span>
          <select data-plan="evitar-grupo"${puedeEvitar ? '' : ' disabled'}>
            ${optgroupsHtml || `<option value="" disabled selected>${tx`Sin mods disponibles`}</option>`}
          </select>
        </label>
        <button type="button" data-plan="evitar-anadir"${puedeEvitar ? '' : ' disabled'}>${tx`Evitar`}</button>
      </div>
      ${sinObjetivos ? `<div class="plan-evitar-nota c-muted">${tx`Elige antes un objetivo`}</div>` : ''}
      ${listaEvitarHtml}
    </div>
  `;

  let rutaHtml = '';
  const res = d.resultado;
  if (res === 'calculando') {
    rutaHtml = `<div class="plan-estado plan-calculando"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Calculando…`}</span></div>`;
  } else if (res === null) {
    rutaHtml =
      objetivos.length === 0
        ? `<div class="plan-estado">${tx`Elige hasta ${maxMods(d.crafteo)} mods objetivo (máx. ${maxPorLado(d.crafteo)} prefijos y ${maxPorLado(d.crafteo)} sufijos) y su peor tier aceptable para calcular la ruta más económica.`}</div>`
        : `<div class="plan-estado">${tx`Ajusta los objetivos o el precio de la base para calcular la ruta.`}</div>`;
  } else if ('error' in res) {
    rutaHtml = `<div class="plan-estado plan-error" role="alert">${esc(res.error)}</div>`;
  } else {
    const desc: DescripcionMoneda = (m) => descripcionMoneda(m, d.crafteo.modsPob, ilvlDe(d.crafteo));
    const sigTxt = res.completo || res.siguiente ? textoSiguiente(res) : '';
    const claseSig = res.completo ? ' is-completo' : res.siguiente?.reinicio ? ' is-reinicio' : '';
    const sigHtml = sigTxt ? `<div class="plan-siguiente${claseSig}">${imagenesMonedas(res.siguiente?.monedas ?? [], d.icono, desc)}${esc(sigTxt)}</div>` : '';
    const resumenEvitarHtml = evitar.length
      ? `<div class="plan-resumen-evitar">${tx`Evitar: ${evitar.map((e) => esc(etiquetaObjetivo(d.crafteo, e))).join(', ')}`}</div>`
      : '';
    const nObj = objetivos.length || d.plan?.objetivos.length || 0;
    const pasosHtml = res.pasos.length
      ? `<ol class="step-list">${res.pasos.map((p, i) => pasoHtml(p, i, nObj, d.formatear, d.icono, desc)).join('')}</ol>`
      : '';
    rutaHtml = `${sigHtml}${resumenEvitarHtml}${pasosHtml}`;
  }

  return `
    <div class="panel plan-panel-izq">
      <div class="panel-title">
        <span>${tx`Planificador de ruta`}</span>
        <span class="panel-title-right">
          <span class="plan-cupo">${cupo('Mods', totalMods, maxMods(d.crafteo))}${cupo(tx('Prefijos'), nPref, porLado)}${cupo(tx('Sufijos'), nSuf, porLado)}${cupo(tx('Evitar'), evitar.length, MAX_EVITAR)}</span>
          <button type="button" class="plan-btn-compartir${compartirAbierto ? ' is-activo' : ''}" data-plan="compartir" aria-expanded="${compartirAbierto ? 'true' : 'false'}">${tx`Compartir`}</button>
          <button type="button" class="plan-btn-borrar" data-plan="borrar"${hayAlgoQueBorrar ? '' : ' disabled'}>${tx`Borrar`}</button>
        </span>
      </div>

      ${renderCompartirHtml(planGuardado)}

      ${avisoBaseHtml}
      ${vistoHtml}

      <div class="plan-controles">
        <label class="plan-campo">
          <span>${tx`Mod objetivo`}</span>
          <select data-plan="grupo"${puedeAnadir ? '' : ' disabled'}>
            ${optgroupsHtml || `<option value="" disabled selected>${tx`Sin mods disponibles`}</option>`}
          </select>
        </label>
        <label class="plan-campo">
          <span>${tx`Peor tier`}</span>
          <select data-plan="tier"${puedeAnadir ? '' : ' disabled'}>
            ${tiersHtml}
          </select>
        </label>
        <button type="button" class="btn-primary" data-plan="anadir"${puedeAnadir ? '' : ' disabled'}>${tx`Añadir`}</button>
      </div>

      <div class="plan-base-fila">
        <label class="plan-campo-base">
          <span>${tx`Precio de otra base (ex)`}</span>
          <input type="number" min="0" step="any" data-plan="base" value="${esc(String(precioBaseEx))}">
        </label>
      </div>

      ${listaObjetivosHtml}
      ${bloqueEvitarHtml}
      ${rutaHtml}
      <div class="plan-materiales" data-plan-zona="materiales">${materialesHtml(d)}</div>
    </div>
  `;
}

/** Craftear frente a comprar a ese precio. */
function diferenciaHtml(d: DatosPlan, precio: number): string {
  const res = d.resultado;
  if (!esResultadoOk(res)) return '';
  const craftMasBarato = res.costeMedio < precio;
  const dif = Math.abs(precio - res.costeMedio);
  const difTxt = craftMasBarato
    ? tx`Ahorro de ~${d.formatear(dif)}`
    : res.costeMedio === precio
      ? tx('Mismo coste estimado')
      : tx`Craftear cuesta ~${d.formatear(dif)} más`;
  return `
    <div class="cost-row plan-fila-sec">
      <span class="c-muted">${tx`Diferencia`}</span>
      <strong class="${craftMasBarato ? 'c-good' : 'c-bad'} num">${conIcono(difTxt, d.icono)}</strong>
    </div>
  `;
}

/** Lo que pedían por el item visto. */
function renderVistoHtml(d: DatosPlan): string {
  if (d.precioVisto === undefined || !coincidePlan(d.plan, d.crafteo)) return '';
  return `
    <div class="cost-row">
      <span class="c-muted">${tx`El que viste`}</span>
      <span class="cost-big num">${conIcono(d.formatear(d.precioVisto), d.icono)}</span>
    </div>
    ${diferenciaHtml(d, d.precioVisto)}
  `;
}

/** Cuánto bajaría el coste sin cada mod, de lo más barato a lo más caro. */
export function alternativasHtml(d: DatosPlan): string {
  const plan = coincidePlan(d.plan, d.crafteo) ? d.plan : null;
  const a = d.alternativas;
  if (!plan || !a) return '';
  const total = esResultadoOk(d.resultado) ? d.resultado.costeMedio : undefined;
  const filas = a.costes
    .flatMap((coste, i) => (coste === undefined || !plan.objetivos[i] ? [] : [{ coste, i }]))
    .sort((x, y) => x.coste - y.coste)
    .map(({ coste, i }) => {
      const baja = total ? Math.round((1 - coste / total) * 100) : 0;
      return `<li class="plan-alternativa">
        <span class="plan-alternativa-mod">${tx`Sin ${esc(etiquetaTier(d.crafteo, plan.objetivos[i]))}`}</span>
        <span class="num">${conIcono(d.formatear(coste), d.icono)}${baja > 0 ? ` <span class="c-good">−${baja}${PCT}</span>` : ''}</span>
        <button type="button" class="btn btn-sm" data-plan="quitar" data-i="${i}">${tx`Quitar`}</button>
      </li>`;
    })
    .join('');
  const espera = a.costes.length < a.total
    ? `<div class="plan-calculando c-muted"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Calculando…`}</span></div>`
    : '';
  if (!filas && !espera) return '';
  return `<div class="plan-subtitulo">${tx`Si renuncias a un mod`}</div>${filas ? `<ul class="plan-alternativas">${filas}</ul>` : ''}${espera}`;
}

function renderCompraHtml(d: DatosPlan, objetivos: ObjetivoPlan[]): string {
  const { compra } = d;
  const botonDesactivado = compra.estado === 'buscando' || objetivos.length === 0;
  let detalle = '';

  if (compra.estado === 'buscando') {
    detalle = `<div class="plan-compra-estado c-muted"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Buscando…`}</span></div>`;
  } else if (compra.estado === 'error') {
    detalle = `<div class="plan-estado plan-error" role="alert">${esc(compra.mensaje)}</div>`;
  } else if (compra.estado === 'lista') {
    let precioHtml: string;
    if (compra.precio !== undefined) {
      const ofertasTxt = `${compra.total} ${compra.total === 1 ? tx('oferta') : tx('ofertas')}`;
      precioHtml = `
        <div class="cost-row">
          <span class="c-muted num">${esc(ofertasTxt)}</span>
          <span class="cost-big num">${conIcono(d.formatear(compra.precio), d.icono)}</span>
        </div>
        ${diferenciaHtml(d, compra.precio)}
      `;
    } else {
      precioHtml = `<div class="cost-row plan-fila-sec"><span class="c-muted">${tx`Sin ofertas`}</span></div>`;
    }

    const enlaceHtml = compra.enlace
      ? `<div class="plan-compra-enlace"><a href="#" class="ninja-link" data-plan="enlace" data-url="${esc(compra.enlace)}">${tx`abrir en el trade`}</a></div>`
      : '';

    const avisoSinRec =
      compra.sinReconocer > 0
        ? `<div class="plan-aviso c-warn">${compra.sinReconocer === 1 ? tx('1 línea no se ha podido usar en la búsqueda') : tx`${compra.sinReconocer} líneas no se han podido usar en la búsqueda`}</div>`
        : '';

    detalle = `${precioHtml}${enlaceHtml}${avisoSinRec}`;
  }

  return `
    <div class="cost-row plan-compra-cab">
      <span class="c-muted">${tx`Comprarlo hecho`}</span>
      <button type="button" data-plan="comprar"${botonDesactivado ? ' disabled' : ''}>${tx`Buscar en el trade`}</button>
    </div>
    ${detalle}
  `;
}

/** Una fila por material: cuánto pide el plan, cuánto hay en el stash y el botón para comprar lo que falta. */
function materialHtml(c: ResultadoPlan['consumo'][number], d: DatosPlan): string {
  let texto = tx`Necesitas ${c.necesarios}`;
  let clase = 'c-muted';
  let falta = c.necesarios;
  if (d.existencias) {
    const m = materialDelPlan(c.moneda, c.necesarios, d.existencias);
    const { tienes } = m;
    const cifra = `${tienes.aproximada ? '≈ ' : ''}${tienes.cantidad}`;
    falta = m.falta;
    clase = !falta ? 'c-good' : m.seguro ? 'c-bad' : 'c-warn';
    if (falta && !tienes.cantidad && tienes.sinLeer) texto = tx`Necesitas ${c.necesarios} · falta leer la pestaña ${esc(tienes.sinLeer)}`;
    else if (falta && !tienes.cantidad && tienes.sinHueco) texto = tx`Necesitas ${c.necesarios} · la app no lee dónde se guarda`;
    else if (!m.seguro) texto = tx`Tienes ${cifra} de ${c.necesarios}, puede que más`;
    else texto = tx`Tienes ${cifra} de ${c.necesarios}`;
  }
  const boton = falta
    ? `<button type="button" class="btn btn-sm" data-plan="comprar-material" data-moneda="${esc(c.moneda)}" data-cantidad="${falta}" title="${tx`Buscar ofertas en Compra al por mayor`}">${tx`Comprar ${falta}`}</button>`
    : '';
  const desc: DescripcionMoneda = (m) => descripcionMoneda(m, d.crafteo.modsPob, ilvlDe(d.crafteo));
  return `<li class="plan-material">
    <span class="plan-consumo-ico">${imagenesMonedas([c.moneda], d.icono, desc)}</span>
    <span class="plan-material-nombre">${esc(c.moneda)}</span>
    <span class="${clase} num">${texto}</span>
    <span class="plan-material-boton">${boton}</span>
  </li>`;
}

/** Materiales del plan frente a lo que hay en las pestañas del stash leídas. */
export function materialesHtml(d: DatosPlan): string {
  const r = coincidePlan(d.plan, d.crafteo) && esResultadoOk(d.resultado) ? d.resultado : null;
  const lista = r?.consumo.filter((c) => c.necesarios > 0) ?? [];
  if (!r || !lista.length) return '';
  const notas: string[] = [];
  let total = '';
  if (d.existencias) {
    let coste = 0;
    let sinSaber = 0;
    let fecha: string | undefined;
    for (const c of lista) {
      const m = materialDelPlan(c.moneda, c.necesarios, d.existencias);
      if (m.tienes.fecha && (!fecha || m.tienes.fecha < fecha)) fecha = m.tienes.fecha;
      if (m.seguro) coste += (m.falta * c.coste) / c.usos;
      else sinSaber++;
    }
    const cifra = coste > 0 ? conIcono(d.formatear(coste), d.icono) : sinSaber ? '—' : tx('nada');
    total = `<span class="plan-material-total">${tx`Te falta por comprar`} <strong class="plan-valor num">${cifra}</strong></span>`;
    if (sinSaber) notas.push(sinSaber === 1 ? tx('Sin contar 1 material: no es seguro cuánto tienes.') : tx`Sin contar ${sinSaber} materiales: no es seguro cuánto tienes.`);
    if (fecha) notas.push(tx`Lectura más antigua del stash: ${haceCuanto(fecha)}.`);
  } else {
    notas.push(tx('Abre tus pestañas del stash en el juego y pulsa la tecla de captura (F8): aquí verás qué tienes y qué te falta.'));
  }
  notas.push(tx('Cada cantidad basta en 3 de cada 4 crafteos.'));
  const raros = r.consumo.filter((c) => !c.necesarios).map((c) => esc(c.moneda));
  if (raros.length) notas.push(tx`Casi nunca hacen falta: ${raros.join(', ')}.`);
  return `
    <div class="plan-materiales-cab"><span class="plan-subtitulo">${tx`Materiales`}</span>${total}</div>
    <ul class="plan-consumo-lista">${lista.map((c) => materialHtml(c, d)).join('')}</ul>
    <div class="plan-material-nota c-muted">${notas.join(' ')}</div>`;
}

function renderPanelDerecho(d: DatosPlan, objetivos: ObjetivoPlan[]): string {
  let cuerpoCoste = '';
  let consumoHtml = '';
  const avisos: string[] = [];
  const res = d.resultado;

  if (res === 'calculando') {
    cuerpoCoste = `<div class="plan-estado plan-calculando"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Calculando…`}</span></div>`;
  } else if (res === null) {
    cuerpoCoste = `<div class="c-muted plan-vacio-der">${objetivos.length === 0 ? tx('Añade objetivos para estimar el coste medio de crafteo.') : tx('Sin cálculo disponible todavía.')}</div>`;
  } else if ('error' in res) {
    cuerpoCoste = `<div class="plan-estado plan-error" role="alert">${esc(res.error)}</div>`;
  } else {
    const r = res;
    const rangoHtml =
      r.p25 !== undefined && r.p75 !== undefined
        ? `<span class="plan-valor num">${rango(d.formatear(r.p25), d.formatear(r.p75), d.icono)}</span>`
        : `<span class="c-muted">${tx`sin rango: demasiado improbable`}</span>`;

    const probBaseHtml =
      r.probSinReiniciar !== undefined
        ? `
          <div class="cost-row plan-fila-sec">
            <span class="c-muted">${tx`Acabar con la primera base`}</span>
            <span class="num">${esc(formatearProbabilidad(r.probSinReiniciar))}</span>
          </div>
        `
        : '';

    const basesExtraHtml =
      r.basesMedias !== undefined
        ? `
          <div class="cost-row plan-fila-sec">
            <span class="c-muted">${tx`Bases extra de media`}</span>
            <span class="num">${esc(formatearUno(r.basesMedias))}</span>
          </div>
        `
        : '';

    const desc: DescripcionMoneda = (m) => descripcionMoneda(m, d.crafteo.modsPob, ilvlDe(d.crafteo));
    consumoHtml = r.consumo.length
      ? `
        <div class="plan-consumo">
          <div class="plan-subtitulo">${tx`Consumo de currency`}</div>
          <ul class="plan-consumo-lista">
            ${r.consumo
              .map(
                (c) => `
                  <li class="plan-consumo-fila">
                    <span class="plan-consumo-ico">${imagenesMonedas([c.moneda], d.icono, desc)}</span>
                    <span class="plan-consumo-moneda">${esc(c.moneda)}<span class="plan-consumo-usos num">${tx`×${esc(formatearUno(c.usos))} usos`}</span></span>
                    <span class="plan-consumo-precio num">${conIcono(d.formatear(c.coste), d.icono)}</span>
                  </li>
                `,
              )
              .join('')}
          </ul>
        </div>
      `
      : '';

    cuerpoCoste = `
      <div class="cost-row plan-coste-medio">
        <span class="c-muted">${tx`Coste medio`} <span class="tag tag-est">${tx`estimado`}</span></span>
        <span class="cost-big c-rare plan-valor num">${conIcono(d.formatear(r.costeMedio), d.icono)}</span>
      </div>
      <div class="cost-row plan-fila-sec">
        <span class="c-muted">${tx`Rango típico`} <small>P25–P75</small></span>
        ${rangoHtml}
      </div>
      ${probBaseHtml}
      ${basesExtraHtml}
    `;

    if (r.sinPrecio.length > 0) {
      const lista = r.sinPrecio.slice(0, 4).map(esc).join(', ');
      const sufijo = r.sinPrecio.length > 4 ? '…' : '';
      avisos.push(`<div class="plan-aviso c-warn">${tx`Sin precio en poe.ninja: ${lista}${sufijo}`}</div>`);
    }
    if (r.aproximado) {
      avisos.push(`<div class="plan-aviso c-warn">${tx`Con 5 o 6 mods las cifras son algo optimistas`}</div>`);
    }
  }

  return `
    <div class="panel plan-panel-der">
      <div class="plan-der-arriba">
        <div class="panel-title plan-titulo"><span>${tx`¿Merece la pena?`}</span>${selectorUnidad(d.unidad)}</div>
        <div class="cost-compare-box">
          ${cuerpoCoste}
          <div class="poe-sep" aria-hidden="true"><span class="poe-sep-diamond"></span></div>
          ${renderVistoHtml(d)}
          ${renderCompraHtml(d, objetivos)}
        </div>
        <div data-plan-zona="alternativas">${alternativasHtml(d)}</div>
        ${consumoHtml}
        ${avisos.join('')}
      </div>
      <div class="plan-pie c-muted">
        <div>${esc(notaPesos(d.crafteo.modsPob.pesos).nota)} ${esc(NOTA_PLAN)}</div>
        <div>${tx`No se modela Omen of Light.`}</div>
      </div>
    </div>
  `;
}

/** Devuelve el HTML interior de #craft-planner-grid (los dos paneles del planificador). */
export function planHtml(d: DatosPlan): string {
  const planActivo = coincidePlan(d.plan, d.crafteo) ? d.plan : null;
  const planDeOtraBase = !planActivo && !!d.plan && d.plan.objetivos.length > 0;
  const objetivos = planActivo ? planActivo.objetivos : [];
  const evitar = planActivo?.evitar ?? [];
  const precioBaseEx = planActivo ? planActivo.precioBaseEx : 1;

  return `${renderPanelIzquierdo(d, objetivos, evitar, planDeOtraBase, precioBaseEx)}${renderPanelDerecho(d, objetivos)}`;
}

// Registro único de escuchas por contenedor; si se vuelve a llamar, actualiza solo las acciones.
const conectados = new WeakMap<HTMLElement, AccionesPlan>();

function puedeAnadirMod(
  crafteo: EstadoCrafteo,
  objetivos: ObjetivoPlan[],
  evitar: EvitarPlan[],
  elegido: { tipo: TipoAfijoPob; grupo: string },
): boolean {
  if (objetivos.length + evitar.length >= maxMods(crafteo)) return false;
  if (objetivos.some((o) => o.tipo === elegido.tipo && o.grupo === elegido.grupo)) return false;
  if (evitar.some((x) => x.tipo === elegido.tipo && x.grupo === elegido.grupo)) return false;
  const enLado =
    objetivos.filter((o) => o.tipo === elegido.tipo).length +
    evitar.filter((x) => x.tipo === elegido.tipo).length;
  return enLado < maxPorLado(crafteo);
}

function leerPrecioBase(input: HTMLInputElement | null, respaldo: number): number {
  if (!input) return respaldo;
  const texto = input.value.trim().replace(',', '.');
  if (!texto) return respaldo;
  const num = Number(texto);
  return Number.isFinite(num) && num >= 0 ? num : respaldo;
}

/** Conecta eventos delegados de clic y cambio una sola vez sobre el contenedor del planificador. */
export function conectarPlan(contenedor: HTMLElement, acciones: AccionesPlan): void {
  const yaConectado = conectados.has(contenedor);
  conectados.set(contenedor, acciones);
  if (yaConectado) return;

  contenedor.addEventListener('click', (e) => {
    const act = conectados.get(contenedor);
    if (!act) return;
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-plan]');
    if (!target || !contenedor.contains(target)) return;

    const accion = target.dataset.plan;
    if (accion === 'enlace') {
      e.preventDefault();
      const url = target.dataset.url;
      if (url) act.abrirEnlace(url);
      return;
    }

    if (accion === 'comprar-material') {
      const { moneda, cantidad } = target.dataset;
      if (moneda) act.comprarMaterial(moneda, Number(cantidad));
      return;
    }

    if (accion === 'borrar') {
      if ((target as HTMLButtonElement).disabled) return;
      act.cambiarPlan(null);
      return;
    }

    if (accion === 'compartir') {
      compartirAbierto = !compartirAbierto;
      const zona = contenedor.querySelector<HTMLElement>('[data-plan-zona="compartir"]');
      if (zona) zona.hidden = !compartirAbierto;
      target.setAttribute('aria-expanded', compartirAbierto ? 'true' : 'false');
      target.classList.toggle('is-activo', compartirAbierto);
      if (!compartirAbierto) {
        const zonaError = contenedor.querySelector<HTMLElement>('[data-plan-campo="error-importar"]');
        if (zonaError) {
          zonaError.textContent = '';
          zonaError.hidden = true;
        }
      }
      return;
    }

    if (accion === 'copiar') {
      if ((target as HTMLButtonElement).disabled) return;
      const campoCodigo = contenedor.querySelector<HTMLInputElement>('input[data-plan-campo="codigo"]');
      const codigo = campoCodigo?.value ?? '';
      if (!codigo) return;
      const boton = target as HTMLButtonElement;
      const seleccionar = () => {
        campoCodigo?.focus();
        campoCodigo?.select();
      };
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(codigo).then(() => {
          const previo = boton.textContent || tx('Copiar');
          boton.textContent = tx('Copiado');
          setTimeout(() => {
            if (boton.isConnected && boton.textContent === tx('Copiado')) boton.textContent = previo;
          }, 1500);
        }, seleccionar);
      } else {
        seleccionar();
      }
      return;
    }

    if (accion === 'importar') {
      const campoImportar = contenedor.querySelector<HTMLInputElement>('input[data-plan-campo="importar"]');
      const zonaError = contenedor.querySelector<HTMLElement>('[data-plan-campo="error-importar"]');
      const plan = decodificarPlan(campoImportar?.value ?? '');
      if (!plan) {
        if (zonaError) {
          zonaError.textContent = tx('Código no válido');
          zonaError.hidden = false;
        }
        return;
      }
      if (zonaError) {
        zonaError.textContent = '';
        zonaError.hidden = true;
      }
      act.cambiarPlan(plan);
      return;
    }

    const d = act.datos();
    if (!d) return;

    if (accion === 'comprar') {
      if ((target as HTMLButtonElement).disabled) return;
      if (!coincidePlan(d.plan, d.crafteo) || d.compra.estado === 'buscando') return;
      act.comprarHecho();
      return;
    }

    if (accion === 'quitar') {
      const planActivo = coincidePlan(d.plan, d.crafteo) ? d.plan : null;
      if (!planActivo) return;
      const rawI = target.dataset.i;
      if (rawI === undefined || rawI === '') return;
      const idx = Number(rawI);
      if (!Number.isInteger(idx) || idx < 0 || idx >= planActivo.objetivos.length) return;
      const restantes = planActivo.objetivos.filter((_, i) => i !== idx);
      act.cambiarPlan(restantes.length ? { ...planActivo, objetivos: restantes } : null);
      return;
    }

    if (accion === 'quitar-evitar') {
      const planActivo = coincidePlan(d.plan, d.crafteo) ? d.plan : null;
      if (!planActivo) return;
      const actualesEvitar = planActivo.evitar ?? [];
      const rawI = target.dataset.i;
      if (rawI === undefined || rawI === '') return;
      const idx = Number(rawI);
      if (!Number.isInteger(idx) || idx < 0 || idx >= actualesEvitar.length) return;
      const restantes = actualesEvitar.filter((_, i) => i !== idx);
      const siguiente: PlanGuardado = { ...planActivo };
      if (restantes.length) siguiente.evitar = restantes;
      else delete siguiente.evitar;
      act.cambiarPlan(siguiente);
      return;
    }

    if (accion === 'evitar-anadir') {
      if ((target as HTMLButtonElement).disabled) return;
      const planActivo = coincidePlan(d.plan, d.crafteo) ? d.plan : null;
      if (!planActivo) return;
      const selEvitar = contenedor.querySelector<HTMLSelectElement>('select[data-plan="evitar-grupo"]');
      if (!selEvitar) return;
      const elegido = parsearClaveGrupo(selEvitar.value);
      if (!elegido) return;

      const actualesEvitar = planActivo.evitar ?? [];
      if (actualesEvitar.length >= MAX_EVITAR) return;
      if (!puedeAnadirMod(d.crafteo, planActivo.objetivos, actualesEvitar, elegido)) return;

      const evitar: EvitarPlan[] = [...actualesEvitar, { grupo: elegido.grupo, tipo: elegido.tipo }];
      act.cambiarPlan({ ...planActivo, evitar });
      return;
    }

    if (accion === 'anadir') {
      const selGrupo = contenedor.querySelector<HTMLSelectElement>('select[data-plan="grupo"]');
      const selTier = contenedor.querySelector<HTMLSelectElement>('select[data-plan="tier"]');
      const inputBase = contenedor.querySelector<HTMLInputElement>('input[data-plan="base"]');
      if (!selGrupo) return;
      const elegido = parsearClaveGrupo(selGrupo.value);
      if (!elegido) return;

      const planActivo = coincidePlan(d.plan, d.crafteo) ? d.plan : null;
      const actuales = planActivo ? planActivo.objetivos : [];
      const actualesEvitar = planActivo?.evitar ?? [];
      if (!puedeAnadirMod(d.crafteo, actuales, actualesEvitar, elegido)) return;

      const tierMin = Math.max(1, parseInt(selTier?.value ?? '1', 10) || 1);
      const precioBaseEx = leerPrecioBase(inputBase, planActivo ? planActivo.precioBaseEx : 1);

      act.cambiarPlan({
        base: d.crafteo.modsPob.base,
        clase: d.crafteo.item.clase,
        objetivos: [...actuales, { grupo: elegido.grupo, tipo: elegido.tipo, tierMin }],
        ...(planActivo?.visto ? { visto: planActivo.visto } : {}),
        ...(actualesEvitar.length ? { evitar: actualesEvitar } : {}),
        precioBaseEx,
      });
    }
  });

  contenedor.addEventListener('change', (e) => {
    const act = conectados.get(contenedor);
    if (!act) return;
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-plan]');
    if (!target || !contenedor.contains(target)) return;

    const d = act.datos();
    if (!d) return;

    const accion = target.dataset.plan;
    if (accion === 'unidad') {
      act.cambiarUnidad((target as HTMLSelectElement).value);
      return;
    }
    if (accion === 'grupo') {
      const selGrupo = target as HTMLSelectElement;
      const selTier = contenedor.querySelector<HTMLSelectElement>('select[data-plan="tier"]');
      if (selTier) {
        const html = opcionesTierHtml(d.crafteo, selGrupo.value);
        selTier.innerHTML = html;
        selTier.disabled = html.length === 0;
      }
      return;
    }

    if (accion === 'base') {
      const input = target as HTMLInputElement;
      const planActivo = coincidePlan(d.plan, d.crafteo) ? d.plan : null;
      const respaldo = planActivo ? planActivo.precioBaseEx : 1;
      const texto = input.value.trim().replace(',', '.');
      const num = texto ? Number(texto) : NaN;
      if (!Number.isFinite(num) || num < 0) {
        input.value = String(respaldo);
        return;
      }
      if (planActivo && num !== planActivo.precioBaseEx) {
        act.cambiarPlan({ ...planActivo, precioBaseEx: num });
      }
    }
  });

  if (typeof document !== 'undefined') {
    let globo: HTMLDivElement | null = null;
    const ocultarGlobo = (): void => {
      if (globo) globo.hidden = true;
    };
    const mostrarGlobo = (el: HTMLElement): void => {
      const titulo = el.dataset.tipTitulo ?? '';
      const desc = el.dataset.tipDesc ?? '';
      if (!desc) return ocultarGlobo();
      if (!globo) {
        globo = document.createElement('div');
        globo.className = 'plan-tip';
        globo.setAttribute('role', 'tooltip');
        document.body.appendChild(globo);
      }
      globo.innerHTML = `<strong class="plan-tip-titulo">${esc(titulo)}</strong><span class="plan-tip-desc">${esc(desc)}</span>`;
      globo.hidden = false;
      const r = el.getBoundingClientRect();
      const g = globo.getBoundingClientRect();
      const izq = Math.max(8, Math.min(window.innerWidth - g.width - 8, r.left + r.width / 2 - g.width / 2));
      const arriba = r.top - g.height - 8;
      const top = arriba >= 8 ? arriba : Math.min(window.innerHeight - g.height - 8, r.bottom + 8);
      globo.style.left = `${Math.round(izq)}px`;
      globo.style.top = `${Math.round(top)}px`;
    };

    contenedor.addEventListener('mouseover', (e) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tip-desc]');
      if (el && contenedor.contains(el)) mostrarGlobo(el);
      else ocultarGlobo();
    });
    contenedor.addEventListener('mouseout', (e) => {
      const rel = (e as MouseEvent).relatedTarget as HTMLElement | null;
      if (!rel?.closest?.('[data-tip-desc]')) ocultarGlobo();
    });
    contenedor.addEventListener('click', ocultarGlobo);
    window.addEventListener('scroll', ocultarGlobo, true);
  }
}
