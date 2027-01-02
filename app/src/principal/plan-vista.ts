// Interfaz del planificador de crafteo para la ventana principal (interior de #craft-planner-grid).
// Renderiza los dos paneles («Planificador» y «¿Merece la pena?») y gestiona sus eventos delegados.
import { ICO_BALANZA } from '../ico-balanza';
import { COMA, tx } from '../i18n';
import './plan-vista.css';
import { buscarOpcionesMod, type OpcionBuscadorMod } from '../buscador-mods';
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
import { precioHtml } from '../precio-html';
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
import {
  aplicarRama,
  buscarPasoOptimo,
  claveEstado,
  deshacerSeguimiento,
  esObjetivoCompleto,
  iniciarSeguimiento,
  nodosRuta,
  ramasSeguimiento,
  type NodoRuta,
  type SesionSeguimiento,
} from '../blueprint-seguimiento';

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
let seguimientoAbierto = false;
let seguimientoClave = '';
let sesionSeguimiento: SesionSeguimiento | null = null;

function claveSeguimiento(d: DatosPlan, objetivos: ObjetivoPlan[]): string {
  return `${d.crafteo.modsPob.base}|${objetivos.map((o) => `${o.tipo}:${o.grupo}:${o.tierMin}`).join(',')}`;
}

function renderNodoBlueprint(
  nodo: NodoRuta,
  d: DatosPlan,
  nObj: number,
  desc: DescripcionMoneda,
  activo: boolean,
  interactivo: boolean,
): string {
  const { paso, ramas } = nodo;
  const rarezaCls = paso.estado.rareza.toLowerCase();
  const usosTxt = paso.usos >= 10 ? `${Math.round(paso.usos)}×` : `${formatearUno(paso.usos)}×`;

  const ramasHtml = ramas
    .map((r) => {
      const probHtml = r.prob !== undefined ? `<strong class="bp-prob num">${esc(formatearProbabilidad(r.prob))}</strong>` : '';
      const sigHtml = r.siguienteAccion ? `<span class="bp-sig c-muted">${tx`Siguiente`}: ${esc(r.siguienteAccion)}</span>` : '';
      const inner = `<div class="bp-rama-cab">${probHtml}<span class="bp-rama-txt">${esc(r.etiqueta)}</span></div>${sigHtml}`;
      if (interactivo) {
        return `<button type="button" class="bp-rama is-${r.tipo} is-click" data-plan="seguir-rama" data-rama-id="${esc(r.id)}">${inner}</button>`;
      }
      return `<div class="bp-rama is-${r.tipo}">${inner}</div>`;
    })
    .join('');

  return `<div class="bp-nodo${activo ? ' is-activo' : ''}" data-bp-estado="${esc(nodo.clave)}">
    <div class="bp-estado">
      <span class="bp-rareza is-${rarezaCls}">${esc(paso.estado.rareza)}</span>
      <div class="bp-estado-txt">${esc(textoEstado(paso.estado, nObj))}</div>
      <div class="bp-usos c-muted">${tx`${usosTxt} de media`}</div>
    </div>
    <span class="bp-flecha" aria-hidden="true">→</span>
    <div class="bp-accion${paso.reinicio ? ' is-reinicio' : ''}">
      <div class="bp-accion-cab">${imagenesMonedas(paso.monedas, d.icono, desc)}<strong>${esc(paso.accion)}</strong></div>
      <div class="bp-accion-coste num">${conIcono(d.formatear(paso.coste), d.icono)}</div>
    </div>
    <span class="bp-flecha" aria-hidden="true">→</span>
    <div class="bp-ramas">${ramasHtml}</div>
  </div>`;
}

function renderArbolBlueprintHtml(d: DatosPlan, objetivos: ObjetivoPlan[], desc: DescripcionMoneda): string {
  const res = d.resultado;
  if (!esResultadoOk(res) || !objetivos.length) return '';

  const clave = claveSeguimiento(d, objetivos);
  if (clave !== seguimientoClave) {
    seguimientoClave = clave;
    sesionSeguimiento = null;
    seguimientoAbierto = false;
  }

  const maxLado = maxPorLado(d.crafteo);
  const nObj = objetivos.length;
  const etiquetas = objetivos.map((o) => etiquetaObjetivo(d.crafteo, o));
  const arbol = nodosRuta(res, objetivos, maxLado, 6, etiquetas);

  if (seguimientoAbierto && !sesionSeguimiento) {
    sesionSeguimiento = iniciarSeguimiento(res);
  }
  const sesion = seguimientoAbierto ? sesionSeguimiento : null;
  const completo = sesion ? esObjetivoCompleto(sesion.actual, nObj) : false;
  const pasoActivo = sesion && !completo ? buscarPasoOptimo(res, sesion.actual) : undefined;
  const claveActiva = pasoActivo ? claveEstado(pasoActivo.estado) : '';

  const barraHtml = seguimientoAbierto && sesion
    ? `<div class="bp-dock">
        <div class="bp-dock-stats">
          <span>${tx`Usos`}: <strong class="num">${sesion.historial.length}</strong></span>
          <span>${tx`Bases`}: <strong class="num">${sesion.basesUsadas}</strong></span>
          <span>${tx`Gastado`}: <strong class="num">${conIcono(d.formatear(sesion.gastoAcumulado), d.icono)}</strong></span>
        </div>
        <div class="bp-dock-acciones">
          <button type="button" data-plan="seguir-deshacer"${sesion.historial.length ? '' : ' disabled'}>${tx`Deshacer`}</button>
          <button type="button" data-plan="seguir-reiniciar">${tx`Reiniciar`}</button>
          <button type="button" data-plan="seguir-cerrar">${tx`Salir`}</button>
        </div>
      </div>`
    : `<div class="bp-cab">
        <div class="bp-leyenda">
          <span><i class="bp-dot is-accion"></i>${tx`Hacer`}</span>
          <span><i class="bp-dot is-exito"></i>${tx`Acierto`}</span>
          <span><i class="bp-dot is-neutro"></i>${tx`Neutro`}</span>
          <span><i class="bp-dot is-reinicio"></i>${tx`Nueva base`}</span>
        </div>
        <button type="button" class="bp-btn-seguir" data-plan="seguir-abrir">${tx`Seguir paso a paso`}</button>
      </div>`;

  const bannerCompleto = completo
    ? `<div class="plan-seguir-exito">${tx`¡Objetivos conseguidos!`}</div>`
    : '';

  const principalesHtml = arbol.principales
    .map((n) => renderNodoBlueprint(n, d, nObj, desc, seguimientoAbierto && n.clave === claveActiva, seguimientoAbierto && n.clave === claveActiva))
    .join('');

  const ocultosHtml = arbol.ocultos.length
    ? `<details class="bp-mas"${seguimientoAbierto && arbol.ocultos.some((n) => n.clave === claveActiva) ? ' open' : ''}>
        <summary>${tx`Ver ${arbol.ocultos.length} situaciones más`}</summary>
        <div class="bp-lista">${arbol.ocultos
          .map((n) => renderNodoBlueprint(n, d, nObj, desc, seguimientoAbierto && n.clave === claveActiva, seguimientoAbierto && n.clave === claveActiva))
          .join('')}</div>
      </details>`
    : '';

  return `<div class="bp-contenedor${seguimientoAbierto ? ' is-spotlight' : ''}" data-plan-zona="blueprint">
    ${barraHtml}
    ${bannerCompleto}
    <div class="bp-lista">${principalesHtml}</div>
    ${ocultosHtml}
  </div>`;
}

export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Precio escapado, con la imagen del orbe en lugar de «div», «ex» o «chaos» (si no carga, vuelve el texto). */
export const conIcono = (texto: string, icono?: IconoMoneda): string => precioHtml(texto, (nombre) => icono?.(nombre));

const UNIDADES = [['', tx('Automática')], ['chaos', 'Chaos'], ['exalted', 'Exalted'], ['divine', 'Divine']];

export function selectorUnidad(elegida = ''): string {
  const opciones = UNIDADES.map(([v, t]) => `<option value="${v}"${v === elegida ? ' selected' : ''}>${t}</option>`).join('');
  return `<select class="plan-unidad" data-plan="unidad" title="${tx`Precios en`}" aria-label="${tx`Precios en`}">${opciones}</select>`;
}

/** «131 – 634 [orbe]»: si las dos cifras van en la misma moneda, la unidad sale una vez. */
function rango(desde: string, hasta: string, icono?: IconoMoneda): string {
  const unidad = / (div|ex|chaos)$/.exec(hasta)?.[0];
  const corto = unidad && desde.endsWith(unidad) ? esc(desde.slice(0, -unidad.length)) : conIcono(desde, icono);
  return `${corto} – ${conIcono(hasta, icono)}`;
}

const cupo = (nombre: string, n: number, max: number): string =>
  `<span class="plan-cupo-dato${n >= max ? ' is-lleno' : ''}">${nombre} <strong class="num">${n}/${max}</strong></span>`;

/** «P» o «S» con el color de su lado y el nombre entero al apuntar. */
export const ladoHtml = (tipo: TipoAfijoPob): string =>
  tipo === 'Prefix' ? `<span class="afijo prefix" title="${tx`Prefijo`}">P</span>` : `<span class="afijo suffix" title="${tx`Sufijo`}">S</span>`;

/** Lo que se lee una vez y no en cada consulta, en una línea que se despliega. */
export const detalleHtml = (titulo: string, cuerpo: string): string =>
  `<details class="craft-detalle"><summary>${titulo}</summary><div>${cuerpo}</div></details>`;

/** Materiales sin precio: cuántos son, y cuáles al desplegarlo. */
export const sinPrecioHtml = (lista: readonly string[]): string =>
  lista.length ? detalleHtml(lista.length === 1 ? tx('⚠ 1 material sin precio') : tx`⚠ ${lista.length} materiales sin precio`, tx`Sin precio en poe.ninja, y por eso fuera de la ruta: ${lista.map(esc).join(', ')}.`) : '';

function formatearUno(n: number): string {
  return (Number.isFinite(n) ? n : 0).toFixed(1).replace('.', COMA);
}

export function ilvlDe(crafteo: EstadoCrafteo): number {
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

export function etiquetaObjetivo(crafteo: EstadoCrafteo, o: Pick<ObjetivoPlan, 'grupo' | 'tipo'>): string {
  const tiers = tiersObjetivo(poolCompleto(crafteo.modsPob), o, ilvlDe(crafteo));
  if (tiers.length > 0) return tiers[0].lineas.join(' / ');
  const cualquiera = poolCompleto(crafteo.modsPob).find((m) => m.grupo === o.grupo && m.tipo === o.tipo);
  return cualquiera ? cualquiera.lineas.join(' / ') : o.grupo;
}

export function esResultadoOk(r: DatosPlan['resultado']): r is ResultadoPlan {
  return !!r && r !== 'calculando' && !('error' in r);
}

/** Los pasos de la ruta, uno por fila: con qué item, qué se usa y sus cifras en columnas. */
export function pasosHtml(
  pasos: readonly PasoPlan[],
  totalObjetivos: number,
  formatear: (v: number) => string,
  icono?: IconoMoneda,
  descripcion?: DescripcionMoneda,
): string {
  if (!pasos.length) return '';
  return `<div class="paso-cab" aria-hidden="true"><span>${tx`Con este item`}</span><span title="${tx`Veces que sale otro de los mods`}">${tx`Acierto`}</span><span title="${tx`Usos de media`}">${tx`Usos`}</span><span>${tx`Por uso`}</span></div>
    <ol class="step-list">${pasos.map((p, i) => pasoHtml(p, i, totalObjetivos, formatear, icono, descripcion)).join('')}</ol>`;
}

function pasoHtml(
  paso: PasoPlan,
  indice: number,
  totalObjetivos: number,
  formatear: (v: number) => string,
  icono?: IconoMoneda,
  descripcion?: DescripcionMoneda,
): string {
  const probHtml = !paso.reinicio && paso.probObjetivo > 0 ? `<span class="plan-paso-prob num">${esc(formatearProbabilidad(paso.probObjetivo))}</span>` : '<span></span>';
  return `
    <li class="step-item${paso.reinicio ? ' is-reinicio' : ''}">
      <span class="step-num num">${indice + 1}</span>
      <div class="plan-paso-cuerpo">
        <span class="plan-paso-estado">${esc(textoEstado(paso.estado, totalObjetivos))}</span>
        <strong class="plan-paso-accion">${imagenesMonedas(paso.monedas, icono, descripcion)}${esc(paso.accion)}</strong>
      </div>
      ${probHtml}
      <span class="num">×${esc(formatearUno(paso.usos))}</span>
      <span class="num">${conIcono(formatear(paso.coste), icono)}</span>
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

  const fila = (clase: string, tipo: TipoAfijoPob, marca: string, texto: string, accion: string, i: number, quitar: string) => `
    <li class="plan-objetivo-item${clase}">
      ${ladoHtml(tipo)}${marca}
      <span class="plan-objetivo-txt" title="${esc(texto)}">${esc(texto)}</span>
      <button type="button" class="plan-quitar" data-plan="${accion}" data-i="${i}" title="${quitar}" aria-label="${quitar}">✕</button>
    </li>`;
  const listaHtml = totalMods
    ? `<ul class="plan-objetivos">${objetivos
        .map((o, i) => fila('', o.tipo, `<span class="tier-badge${o.tierMin <= 1 ? ' tier-1' : ''}">${o.tierMin <= 1 ? 'T1' : `T1–T${esc(o.tierMin)}`}</span>`,
          etiquetaObjetivo(d.crafteo, o), 'quitar', i, tx('Quitar objetivo')))
        .join('')}${evitar
        .map((e, i) => fila(' is-evitar', e.tipo, `<span class="tag tag-bad">${tx`Evitar`}</span>`, etiquetaObjetivo(d.crafteo, e), 'quitar-evitar', i, tx('Quitar mod a evitar')))
        .join('')}</ul>`
    : '';
  const tituloEvitar = sinObjetivos ? tx('Añade antes un mod que busques: la ruta se calcula para conseguirlo, y «Evitar» solo descarta lo que no quieres que salga por el camino') : tx`Que no salga este mod (${evitar.length}/${MAX_EVITAR})`;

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
    rutaHtml = `${sigHtml}${renderArbolBlueprintHtml(d, objetivos, desc)}`;
  }

  return `
    <div class="panel plan-panel-izq">
      <div class="panel-title">
        <span>${tx`Mods que buscas`}</span>
        <span class="panel-title-right">
          <span class="plan-cupo">${cupo(tx('Prefijos'), nPref, porLado)}${cupo(tx('Sufijos'), nSuf, porLado)}</span>
          <button type="button" class="plan-btn-compartir${compartirAbierto ? ' is-activo' : ''}" data-plan="compartir" aria-expanded="${compartirAbierto ? 'true' : 'false'}">${tx`Compartir`}</button>
          <button type="button" class="plan-btn-borrar" data-plan="borrar"${hayAlgoQueBorrar ? '' : ' disabled'}>${tx`Borrar`}</button>
        </span>
      </div>

      ${renderCompartirHtml(planGuardado)}

      ${avisoBaseHtml}

      <div class="plan-controles">
        <label class="plan-campo is-mod">
          <span>${tx`Mod`}</span>
          <div class="plan-mod-buscador">
            <input type="search" class="plan-mod-input" data-plan="buscar-mod" placeholder="${tx`Escribe para buscar un mod…`}" value="${esc(grupoInicial?.etiqueta ?? '')}" autocomplete="off"${puedeAnadir ? '' : ' disabled'}>
            <div class="plan-mod-resultados" data-plan-zona="resultados-mod" hidden></div>
          </div>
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
        <button type="button" data-plan="evitar-anadir" title="${tituloEvitar}"${puedeEvitar ? '' : ' disabled'}>${tx`Evitar`}</button>
        <label class="plan-campo-base" title="${tx`Lo que cuesta otra base igual, en exalted: cuenta cada vez que hay que empezar de nuevo.`}">
          <span>${tx`Otra base (ex)`}</span>
          <input type="number" min="0" step="any" data-plan="base" value="${esc(String(precioBaseEx))}">
        </label>
      </div>

      ${listaHtml}
      ${rutaHtml}
      <div class="plan-materiales" data-plan-zona="materiales">${materialesHtml(d)}</div>
    </div>
  `;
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
      let difHtml = '';
      const res = d.resultado;
      if (esResultadoOk(res)) {
        const craftMasBarato = res.costeMedio < compra.precio;
        const dif = Math.abs(compra.precio - res.costeMedio);
        const difTxt = craftMasBarato
          ? tx`Ahorro de ~${d.formatear(dif)}`
          : res.costeMedio === compra.precio
            ? tx('Mismo coste estimado')
            : tx`Craftear cuesta ~${d.formatear(dif)} más`;
        difHtml = `
          <div class="cost-row plan-fila-sec">
            <span class="c-muted">${tx`Diferencia`}</span>
            <strong class="${craftMasBarato ? 'c-good' : 'c-bad'} num">${conIcono(difTxt, d.icono)}</strong>
          </div>
        `;
      }
      precioHtml = `
        <div class="cost-row">
          <span class="c-muted num">${esc(ofertasTxt)}</span>
          <span class="cost-big num">${conIcono(d.formatear(compra.precio), d.icono)}</span>
        </div>
        ${difHtml}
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
      <button type="button" class="btn-trade" data-plan="comprar"${botonDesactivado ? ' disabled' : ''} title="${tx`Buscar en el trade`}">${ICO_BALANZA}${tx`Trade`}</button>
    </div>
    ${detalle}
  `;
}

/** Una fila por material: lo que se gasta de media, cuánto hay que tener, cuánto hay en el stash y el botón para comprar lo que falta. */
function materialHtml(c: ResultadoPlan['consumo'][number], d: DatosPlan): string {
  let texto = tx`Necesitas ${c.necesarios}`;
  let cifras = String(c.necesarios);
  let clase = '';
  let falta = c.necesarios;
  if (d.existencias) {
    const m = materialDelPlan(c.moneda, c.necesarios, d.existencias);
    const { tienes } = m;
    const cifra = `${tienes.aproximada ? '≈ ' : ''}${tienes.cantidad}`;
    falta = m.falta;
    clase = !falta ? 'c-good' : m.seguro ? 'c-bad' : 'c-warn';
    const sinSaber = falta > 0 && !tienes.cantidad && (tienes.sinLeer || tienes.sinHueco);
    cifras = `${sinSaber ? '?' : `${cifra}${m.seguro ? '' : '+'}`} / ${c.necesarios}`;
    if (sinSaber && tienes.sinLeer) texto = tx`Necesitas ${c.necesarios} · falta leer la pestaña ${esc(tienes.sinLeer)}`;
    else if (sinSaber) texto = tx`Necesitas ${c.necesarios} · la app no lee dónde se guarda`;
    else if (!m.seguro) texto = tx`Tienes ${cifra} de ${c.necesarios}, puede que más`;
    else texto = tx`Tienes ${cifra} de ${c.necesarios}`;
  }
  const boton = falta
    ? `<button type="button" class="btn btn-sm" data-plan="comprar-material" data-moneda="${esc(c.moneda)}" data-cantidad="${falta}" title="${tx`Buscar ${falta} en Compra al por mayor`}">${tx`Comprar`}</button>`
    : '<span class="c-good" aria-hidden="true">✓</span>';
  const desc: DescripcionMoneda = (m) => descripcionMoneda(m, d.crafteo.modsPob, ilvlDe(d.crafteo));
  return `<li class="plan-material">
    <span class="plan-material-nombre">${imagenesMonedas([c.moneda], d.icono, desc)}${esc(c.moneda)}</span>
    <span class="num c-muted">×${esc(formatearUno(c.usos))}</span>
    <span class="num">${conIcono(d.formatear(c.coste), d.icono)}</span>
    <span class="${clase} num" title="${texto}">${cifras}</span>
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
  const raros = r.consumo.filter((c) => !c.necesarios).map((c) => esc(c.moneda));
  if (raros.length) notas.push(tx`Casi nunca hacen falta: ${raros.join(', ')}.`);
  return `
    <div class="plan-materiales-cab"><span class="plan-subtitulo">${tx`Materiales`}</span>${total}</div>
    <div class="plan-material is-cab" aria-hidden="true"><span></span><span title="${tx`Usos de media`}">${tx`Usos`}</span><span title="${tx`Lo que cuesta el gasto medio`}">${tx`Coste`}</span><span title="${tx`Con esta cantidad te basta en 3 de cada 4 crafteos`}">${d.existencias ? tx`Tienes` : tx`Necesitas`}</span><span></span></div>
    <ul class="plan-consumo-lista">${lista.map((c) => materialHtml(c, d)).join('')}</ul>
    ${notas.length ? `<div class="plan-material-nota c-muted">${notas.join(' ')}</div>` : ''}`;
}

function renderPanelDerecho(d: DatosPlan, objetivos: ObjetivoPlan[]): string {
  let cuerpoCoste = '';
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

    cuerpoCoste = `
      <div class="cost-row plan-coste-medio">
        <span class="c-muted">${tx`Coste medio`}</span>
        <span class="cost-big c-rare plan-valor num">${conIcono(d.formatear(r.costeMedio), d.icono)}</span>
      </div>
      <div class="cost-row plan-fila-sec">
        <span class="c-muted" title="${tx`La mitad de los crafteos cuesta entre estas dos cifras`}">${tx`Rango típico`}</span>
        ${rangoHtml}
      </div>
      ${probBaseHtml}
      ${basesExtraHtml}
    `;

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
          ${renderCompraHtml(d, objetivos)}
        </div>
        ${avisos.join('')}
      </div>
      <div class="plan-pie">
        ${esResultadoOk(res) ? sinPrecioHtml(res.sinPrecio) : ''}
        ${detalleHtml(tx('Cómo se calcula'), `${esc(notaPesos(d.crafteo.modsPob.pesos).nota)} ${esc(NOTA_PLAN)} ${tx`No se modela Omen of Light.`}`)}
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
    if (accion === 'elegir-mod') {
      const valor = target.dataset.valor;
      const selGrupo = contenedor.querySelector<HTMLSelectElement>('select[data-plan="grupo"]');
      const inputMod = contenedor.querySelector<HTMLInputElement>('input[data-plan="buscar-mod"]');
      const listaRes = contenedor.querySelector<HTMLElement>('[data-plan-zona="resultados-mod"]');
      if (valor && selGrupo) {
        selGrupo.value = valor;
        selGrupo.dispatchEvent(new Event('change', { bubbles: true }));
        const opt = selGrupo.selectedOptions[0];
        if (inputMod && opt) inputMod.value = opt.textContent ?? '';
      }
      if (listaRes) listaRes.hidden = true;
      return;
    }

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

    if (
      accion === 'seguir-abrir' ||
      accion === 'seguir-cerrar' ||
      accion === 'seguir-deshacer' ||
      accion === 'seguir-reiniciar' ||
      accion === 'seguir-rama'
    ) {
      const d = act.datos();
      if (!d || !esResultadoOk(d.resultado)) return;
      const planActivo = coincidePlan(d.plan, d.crafteo) ? d.plan : null;
      const objetivos = planActivo ? planActivo.objetivos : [];
      if (!objetivos.length) return;
      if (accion === 'seguir-abrir') {
        seguimientoAbierto = true;
        if (!sesionSeguimiento) sesionSeguimiento = iniciarSeguimiento(d.resultado);
      } else if (accion === 'seguir-cerrar') {
        seguimientoAbierto = false;
      } else if (accion === 'seguir-reiniciar') {
        sesionSeguimiento = iniciarSeguimiento(d.resultado);
      } else if (accion === 'seguir-deshacer' && sesionSeguimiento) {
        sesionSeguimiento = deshacerSeguimiento(sesionSeguimiento);
      } else if (accion === 'seguir-rama' && sesionSeguimiento) {
        const paso = buscarPasoOptimo(d.resultado, sesionSeguimiento.actual);
        const etiquetas = objetivos.map((o) => etiquetaObjetivo(d.crafteo, o));
        const ramas = ramasSeguimiento(sesionSeguimiento.actual, objetivos, maxPorLado(d.crafteo), paso, etiquetas);
        const rama = ramas.find((r) => r.id === target.dataset.ramaId);
        if (rama) sesionSeguimiento = aplicarRama(sesionSeguimiento, rama, paso);
      }
      const zona = contenedor.querySelector<HTMLElement>('[data-plan-zona="blueprint"]');
      if (zona) {
        const desc: DescripcionMoneda = (m) => descripcionMoneda(m, d.crafteo.modsPob, ilvlDe(d.crafteo));
        zona.outerHTML = renderArbolBlueprintHtml(d, objetivos, desc);
      }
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
      const selEvitar = contenedor.querySelector<HTMLSelectElement>('select[data-plan="grupo"]');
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
        ...(actualesEvitar.length ? { evitar: actualesEvitar } : {}),
        precioBaseEx,
      });
    }
  });

  let modActivoIdx = -1;
  const actualizarModActivo = (listaRes: HTMLElement): void => {
    const btns = listaRes.querySelectorAll<HTMLButtonElement>('[data-plan="elegir-mod"]');
    btns.forEach((b, i) => {
      const activo = i === modActivoIdx;
      b.classList.toggle('is-hover', activo);
      if (activo) b.scrollIntoView?.({ block: 'nearest' });
    });
  };

  const pintarResultadosMod = (texto: string, mostrarTodos = false): void => {
    const selGrupo = contenedor.querySelector<HTMLSelectElement>('select[data-plan="grupo"]');
    const listaRes = contenedor.querySelector<HTMLElement>('[data-plan-zona="resultados-mod"]');
    if (!selGrupo || !listaRes) return;
    const opciones: OpcionBuscadorMod[] = [...selGrupo.options]
      .filter((o) => !o.disabled && o.value)
      .map((o) => {
        const tipo: TipoAfijoPob = o.value.startsWith('Prefix:') ? 'Prefix' : 'Suffix';
        const txt = o.textContent ?? '';
        return {
          id: o.value,
          texto: txt,
          grupo: tipo,
          grupoEtiqueta: tipo === 'Prefix' ? tx('Prefijos') : tx('Sufijos'),
          badge: tipo === 'Prefix' ? 'P' : 'S',
          badgeClase: tipo === 'Prefix' ? 'prefix' : 'suffix',
          palabrasClave: tipo === 'Prefix' ? 'prefix prefijo' : 'suffix sufijo',
        };
      });
    const res = buscarOpcionesMod(opciones, mostrarTodos ? '' : texto, 80);
    if (!res.mostrados) {
      listaRes.innerHTML = `<div class="plan-mod-vacio c-muted">${tx`Sin coincidencias`}</div>`;
      modActivoIdx = -1;
    } else {
      listaRes.innerHTML = res.grupos
        .map((g) => `<div class="bmod-grupo" role="presentation">${esc(g.etiqueta)}</div>` + g.items
          .map(({ opcion, textoHtml }) => {
            const activo = opcion.id === selGrupo.value ? ' is-activo' : '';
            const tipo: TipoAfijoPob = opcion.grupo === 'Prefix' ? 'Prefix' : 'Suffix';
            return `<button type="button" class="plan-mod-opcion${activo}" data-plan="elegir-mod" data-valor="${esc(opcion.id)}">${ladoHtml(tipo)}<span>${textoHtml}</span></button>`;
          })
          .join(''))
        .join('') + (res.truncado > 0 ? `<div class="bmod-pie">${esc(tx`+${res.truncado} más: escribe para afinar la búsqueda`)}</div>` : '');
      modActivoIdx = 0;
      actualizarModActivo(listaRes);
    }
    listaRes.hidden = false;
  };

  contenedor.addEventListener('focusin', (e) => {
    const input = (e.target as HTMLElement | null)?.closest<HTMLInputElement>('input[data-plan="buscar-mod"]');
    if (!input || !contenedor.contains(input)) return;
    input.select();
    pintarResultadosMod('', true);
  });

  contenedor.addEventListener('input', (e) => {
    const input = (e.target as HTMLElement | null)?.closest<HTMLInputElement>('input[data-plan="buscar-mod"]');
    if (!input || !contenedor.contains(input)) return;
    pintarResultadosMod(input.value, false);
  });

  contenedor.addEventListener('keydown', (e) => {
    const input = (e.target as HTMLElement | null)?.closest<HTMLInputElement>('input[data-plan="buscar-mod"]');
    if (!input || !contenedor.contains(input)) return;
    const listaRes = contenedor.querySelector<HTMLElement>('[data-plan-zona="resultados-mod"]');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!listaRes || listaRes.hidden) {
        pintarResultadosMod(input.value, false);
        return;
      }
      const btns = listaRes.querySelectorAll<HTMLButtonElement>('[data-plan="elegir-mod"]');
      if (!btns.length) return;
      modActivoIdx = e.key === 'ArrowDown'
        ? (modActivoIdx + 1) % btns.length
        : (modActivoIdx <= 0 ? btns.length - 1 : modActivoIdx - 1);
      actualizarModActivo(listaRes);
      return;
    }
    if (e.key === 'Enter' && listaRes && !listaRes.hidden) {
      e.preventDefault();
      const btns = listaRes.querySelectorAll<HTMLButtonElement>('[data-plan="elegir-mod"]');
      const btn = btns[modActivoIdx >= 0 ? modActivoIdx : 0];
      btn?.click();
      return;
    }
    if (e.key === 'Escape') {
      if (listaRes) listaRes.hidden = true;
    }
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('.plan-mod-buscador')) return;
      const listaRes = contenedor.querySelector<HTMLElement>('[data-plan-zona="resultados-mod"]');
      if (listaRes) listaRes.hidden = true;
    });
  }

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
