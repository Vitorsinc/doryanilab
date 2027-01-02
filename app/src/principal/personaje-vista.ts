// Vista «Personaje»: ficha completa de la build activa de PoB2 (stats fijos a la izquierda,
// Equipo y Upgrade fusionados, Skills, Árbol único, Cálculo y Guía transversal).
import './personaje-vista.css';
import { adornosDeArte, attrsAdornosArte, rarezaDeArte, urlArte } from '../arte';
import { alCargarIconosGemasLocales } from '../arte-gemas';
import { claseTipo } from '../mods-tipo';
import {
  type Arbol,
  type ComparacionGuia,
  type ComparacionPieza,
  type ComparacionSkill,
  compararGuia,
  type FichaItem,
  type Pasiva,
  type RespuestaGuia,
} from '../comparar-guia';
import retratosClase from '../datos-retratos-clase.json';
import { COMA, LOCAL, PCT, tx } from '../i18n';
import { ICO_BALANZA } from '../ico-balanza';
import { iconoBase } from '../iconos-bases';
import { iconoGema, iconoPasiva } from '../iconos-gemas';
import {
  type BuildPob,
  dpsDe,
  etiquetaVeredicto,
  formatearDelta,
  formatearValorLinea,
  type InfoBuildPob,
  type LineaMejora,
  resumirMejora,
  type ResumenHuecoMejora,
  traducirHueco,
} from '../mejora';
import {
  agregarCandidatoCarrito,
  aplicarCambioEscenario,
  cambiosParaPob,
  type CandidatoCarrito,
  cargarCandidatosCarrito,
  cargarEscenarioPersistido,
  contarIncidencias,
  crearEscenarioVacio,
  deshacerEscenario,
  elegirHuecoDestino,
  type EscenarioEquipo,
  esTextoItemEquipable,
  formatearIncidencia,
  guardarCandidatosCarrito,
  guardarEscenarioPersistido,
  huecosSugeridosDeItem,
  huellaTextoItem,
  ordenarIncidencias,
  quitarIncompatibles,
  quitarCandidatoCarrito,
  restaurarHuecoEscenario,
  resumenCosteCandidatos,
  type ResultadoSimulacionEquipo,
  revertirEscenario,
  textoAFichaItem,
} from '../equipo-simulacion';
import { simboloVeredictoOverlay } from '../overlay-ui';
import { pareceCodigo } from '../pob-codigo';
import { crearMapaArbol, type NodoMapa } from './arbol-guia';
import { nombreEnemigo } from './calculo-vista';
import { type CambioGuia, marcasPieza, rellenarCambios, type ResultadoCambio } from './cambios-guia';
import {
  actualizarPresetLoadout,
  agregarAlInventario,
  asegurarLoadoutsIniciales,
  cargarInventarioUsuario,
  cargarPresetsLoadout,
  combinarInventario,
  crearPresetLoadout,
  type DatosLoadoutsPob,
  duplicarPresetLoadout,
  eliminarDelInventario,
  eliminarPresetLoadout,
  guardarInventarioUsuario,
  guardarPresetsLoadout,
  type ItemInventario,
  type LoadoutPreset,
  parsearTextoItemInventario,
  renombrarPresetLoadout,
  type ResultadoConjuntoPob,
} from './personaje-herramientas';
import { crearFicha, fichaGemaHtml, fichaItemHtml, fichaPiezaHtml } from './fichas-guia';
import type { OpcionesEnlaceTradeGuia } from '../trade-guia';
import type { BuscarGuia } from './buscar-guia';
import {
  deltaPieza,
  deltaSkill,
  ETIQUETA_SKILL,
  frentePiezaHtml,
  type Guia,
  nodosMapa,
  pasivasListas,
  siguientesHtml,
  supportsHtml,
} from './guia-vista';

export interface StatsPersonaje {
  FullDPS?: number;
  CombinedDPS?: number;
  TotalDPS?: number;
  HitDPS?: number;
  ReservationDPS?: number;
  TotalDotDPS?: number;
  AverageDamage?: number;
  AverageHit?: number;
  Speed?: number;
  HitChance?: number;
  CritChance?: number;
  CritMultiplier?: number;
  IgniteDPS?: number;
  BleedDPS?: number;
  PoisonDPS?: number;
  ManaCost?: number;
  LifeCost?: number;
  SpiritCost?: number;
  TotalEHP?: number;
  Life?: number;
  LifeUnreserved?: number;
  LifeReservedPercent?: number;
  LifeRegenRecovery?: number;
  LifeLeechGainRate?: number;
  'Spec:LifeInc'?: number;
  EnergyShield?: number;
  EnergyShieldRegenRecovery?: number;
  EnergyShieldRecharge?: number;
  'Spec:EnergyShieldInc'?: number;
  Mana?: number;
  ManaUnreserved?: number;
  ManaReservedPercent?: number;
  ManaRegenRecovery?: number;
  Spirit?: number;
  SpiritUnreserved?: number;
  SpiritReserved?: number;
  SpiritReservedPercent?: number;
  Armour?: number;
  PhysicalDamageReduction?: number;
  'Spec:ArmourInc'?: number;
  Evasion?: number;
  EvadeChance?: number;
  MeleeEvadeChance?: number;
  'Spec:EvasionInc'?: number;
  BlockChance?: number;
  SpellBlockChance?: number;
  EffectiveMovementSpeedMod?: number;
  PresenceRadiusMetres?: number;
  FireResist?: number;
  FireResistOverCap?: number;
  FireResistMax?: number;
  ColdResist?: number;
  ColdResistOverCap?: number;
  ColdResistMax?: number;
  LightningResist?: number;
  LightningResistOverCap?: number;
  LightningResistMax?: number;
  ChaosResist?: number;
  ChaosResistOverCap?: number;
  ChaosResistMax?: number;
  Str?: number;
  Dex?: number;
  Int?: number;
  ReqStr?: number;
  ReqDex?: number;
  ReqInt?: number;
  PowerChargesMax?: number;
  FrenzyChargesMax?: number;
  EnduranceChargesMax?: number;
  PhysicalMaximumHitTaken?: number;
  FireMaximumHitTaken?: number;
  ColdMaximumHitTaken?: number;
  LightningMaximumHitTaken?: number;
  ChaosMaximumHitTaken?: number;
  [clave: string]: number | undefined;
}

export interface PiezaPersonaje extends FichaItem {
  nivel?: number;
  tipo?: string;
  sockets?: number;
  /** Nombres de runas / soul cores engarzados por posición (cadena vacía si ese socket está vacío). */
  runas?: string[];
}

export interface HuecoEquipoPersonaje {
  hueco: string;
  set?: number;
  joya?: number;
  buscable?: boolean;
  pieza?: PiezaPersonaje;
}

export interface GemaPersonaje {
  nombre: string;
  soporte?: boolean;
  nivel: number;
  calidad?: number;
  activa: boolean;
  corrupto?: boolean;
  /** 1 = Str (rojo), 2 = Dex (verde), 3 = Int (azul), 4 = blanco. */
  color?: number;
  efectoId?: string;
  iconoRuta?: string;
  origen?: string;
  ficha?: string;
}

export interface GrupoSkillPersonaje {
  indice: number;
  etiqueta?: string;
  activa: boolean;
  principal?: boolean;
  fullDps?: boolean;
  deEquipo?: boolean;
  hueco?: string;
  sets?: number[];
  dps?: number;
  gemas: GemaPersonaje[];
}

export interface PuntosPasivas {
  total: number;
  ascendencia: number;
  set1: number;
  set2: number;
}

export interface DatosPersonaje {
  build: InfoBuildPob;
  principal?: string;
  habilidad?: string;
  habilidades?: Array<{ clave: string; nombre: string }>;
  partes?: string[];
  parte?: number;
  fullDps?: boolean;
  stats: StatsPersonaje;
  sets: number;
  setActivo: number;
  equipo: HuecoEquipoPersonaje[];
  skills: GrupoSkillPersonaje[];
  fichasGemas: Record<string, string[]>;
  pasivas: Pasiva[];
  puntos: PuntosPasivas;
  arbol?: Arbol;
  loadouts?: DatosLoadoutsPob;
  inventarioBuild?: ItemInventario[];
}

export interface ImpactoHuecoPersonaje {
  hueco: string;
  nombre?: string;
  base?: string;
  rareza?: string;
  aporteDps: number;
  aporteEhp: number;
  sin: StatsPersonaje;
}

export interface ImpactoEquipoPersonaje {
  base: StatsPersonaje;
  huecos: ImpactoHuecoPersonaje[];
  masFloja?: string;
}

export interface ImpactoGemaPersonaje {
  base?: StatsPersonaje;
  despues?: StatsPersonaje;
}

export interface NodoOptimizador {
  id: string;
  nombre: string;
  tipo: string;
  puntos: number;
  dpsPct: number;
  ehpPct: number;
  score: number;
  vida?: number;
  es?: number;
  stats?: string;
}

export interface SoporteOptimizador {
  nombre: string;
  color?: number;
  iconoRuta?: string;
  dpsPct: number;
  ehpPct: number;
  score: number;
  stats?: string;
  ficha?: string[];
}

export interface ResultadoOptimizador {
  prioridad: 'equilibrado' | 'dano' | 'defensa';
  base: StatsPersonaje;
  pasivas: NodoOptimizador[];
  supports: SoporteOptimizador[];
}

export interface EstadoBuildsPersonaje {
  instalado: boolean;
  builds: BuildPob[];
  buildActiva: string;
  infoBuild?: InfoBuildPob | null;
  cuenta?: string;
  liga?: string;
}

export interface ComparacionStats {
  itemNombre: string;
  huecos: ResumenHuecoMejora[];
  activo: ResumenHuecoMejora;
}

export interface OpcionesPersonaje {
  estadoBuilds: () => EstadoBuildsPersonaje;
  leer: () => Promise<DatosPersonaje | null>;
  seleccionarBuild: (ruta: string) => Promise<void>;
  borrarBuild: (ruta: string) => Promise<void>;
  pegarCodigo: (nombre: string, codigo: string, mantenerCalculo?: boolean) => Promise<string>;
  cargarPlanificador: (contenido: string, archivo: string) => Promise<string>;
  releer: () => Promise<string>;
  /** Guías del planificador del juego y guías importadas; null si no hay PoB2 o build activa. */
  guias: () => Promise<Guia[] | null>;
  /** Importa un archivo `.build` como guía en DoryaniLab (sin tocar las del juego). */
  importarGuia?: (contenido: string, archivo: string) => Promise<Guia>;
  /** Importa otro personaje (código PoB2 / poe.ninja o enlace pobb.in / pastebin) como guía. */
  importarGuiaCodigo?: (nombre: string, codigo: string) => Promise<Guia>;
  /** Borra una guía importada en DoryaniLab. */
  borrarGuia?: (archivo: string) => Promise<void>;
  compararGuia: (archivo: string) => Promise<RespuestaGuia>;
  calcularCambiosGuia: (cambios: CambioGuia[]) => Promise<ResultadoCambio[]>;
  buscarPiezaGuia: (pieza: ComparacionPieza, opciones?: OpcionesEnlaceTradeGuia) => Promise<void>;
  /** Monta en `raiz` el panel de búsqueda en el trade de las piezas raras y mágicas de la guía. */
  crearBuscarGuia?: (raiz: HTMLElement) => BuscarGuia;
  craftearPiezaGuia?: (pieza: ComparacionPieza) => Promise<void>;
  leerImpactoEquipo?: () => Promise<ImpactoEquipoPersonaje | null>;
  leerImpactoGema?: (grupo: number, gema: number) => Promise<ImpactoGemaPersonaje | null>;
  leerOptimizador?: (prioridad: 'equilibrado' | 'dano' | 'defensa') => Promise<ResultadoOptimizador | null>;
  cambiarHabilidadRapida?: (habilidad: string | undefined, nombre: string | undefined, parte?: number) => Promise<void>;
  cambiarLoadout?: (sel: { itemSet?: number; skillSet?: number; treeSpec?: number }) => Promise<void>;
  leerItemsOverride?: () => Promise<Record<string, string>>;
  equiparItemsOverride?: (items: Record<string, string> | null) => Promise<void>;
  evaluarConjunto?: (huecos: Record<string, string>) => Promise<ResultadoConjuntoPob | null>;
  simularEquipo?: (
    cambios: Record<string, { accion: 'equipar' | 'quitar'; texto?: string; copiarRunas?: boolean }>,
    setArmas?: number,
  ) => Promise<ResultadoSimulacionEquipo | null>;
  abrirEnlace?: (url: string) => void;
  irASubtab: (tab: string) => void;
  buscarMejoraEnHueco: (hueco: string) => void;
  elegirHuecoComparado: (hueco: string) => void;
  icono: (nombre: string, rareza: 'Unique' | 'Gem' | 'Currency') => string | undefined;
}

const CLAVE_GUIA = 'onmypath.guia';
const CLAVE_STATS_PINS = 'onmypath.pjStatsPins';
const CLAVE_STATS_PLEGADOS = 'onmypath.pjStatsPlegados';
const CLAVE_MODO_EQUIPO = 'onmypath.pjModoEquipo';
const CLAVE_MODO_GUIA = 'onmypath.pjModoGuia';
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const entero = (n: number): string => Math.round(n).toLocaleString(LOCAL);
const decimal = (n: number, d = 1): string => n.toFixed(d).replace('.', COMA);

export function abreviarNumero(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${decimal(n / 1_000_000, abs >= 10_000_000 ? 1 : 2)}M`;
  if (abs >= 100_000) return `${decimal(n / 1_000, 0)}k`;
  if (abs >= 10_000) return `${decimal(n / 1_000, 1)}k`;
  return entero(n);
}

function claseRareza(rareza: string | undefined): string {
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

function colorGemaCss(color: number | undefined): string {
  if (color === 1) return 'is-str';
  if (color === 2) return 'is-dex';
  if (color === 3) return 'is-int';
  return 'is-white';
}

export interface OpcionesStatsUi {
  pins?: ReadonlySet<string>;
  plegados?: ReadonlySet<string>;
}

interface FilaStatDef {
  id: string;
  etiqueta: string;
  valor: string;
  cls?: string;
  extra?: string;
  delta?: string;
  barra?: { clase: string; pct: number };
  desglose?: string;
}

function filaStatHtml(f: FilaStatDef, fijada: boolean): string {
  const pinCls = fijada ? ' is-pinned' : '';
  const pinTxt = fijada ? tx('Quitar de fijadas') : tx('Fijar arriba');
  const valorTag = f.desglose
    ? `<button type="button" class="pj-stat-val-btn num ${f.cls ?? ''}" data-pj-desglose="${esc(f.desglose)}" aria-haspopup="dialog" title="${esc(tx('Pulsa para ver desglose'))}">${f.valor}${f.extra ? ` <span class="pj-stat-sub">${f.extra}</span>` : ''}${f.delta ?? ''}</button>`
    : `<strong class="num ${f.cls ?? ''}">${f.valor}${f.extra ? ` <span class="pj-stat-sub">${f.extra}</span>` : ''}${f.delta ?? ''}</strong>`;
  const barra = f.barra
    ? `<progress class="pj-meter ${f.barra.clase}" max="100" value="${Math.max(0, Math.min(100, Math.round(f.barra.pct)))}"></progress>`
    : '';
  return `<div class="pj-stat-row${f.delta ? ' has-delta' : ''}${barra ? ' has-meter' : ''}">
    <div class="pj-stat-line">
      <span class="pj-stat-label">
        <button type="button" class="pj-pin-btn${pinCls}" data-pj-pin="${esc(f.id)}" title="${esc(pinTxt)}" aria-label="${esc(pinTxt)}" aria-pressed="${fijada}">★</button>
        ${esc(f.etiqueta)}
      </span>
      ${valorTag}
    </div>
    ${barra}
  </div>`;
}

/** Desglose compacto al pulsar una estadística de la columna izquierda. */
export function desgloseStatHtml(clave: string, d: DatosPersonaje): string {
  const s = d.stats ?? {};
  const filas: Array<[string, string]> = [];
  let titulo = '';
  if (clave === 'dps') {
    titulo = d.fullDps ? 'Full DPS' : (d.principal || 'DPS');
    if ((s.HitDPS ?? 0) > 0) filas.push(['Hit DPS', entero(s.HitDPS!)]);
    if ((s.TotalDotDPS ?? 0) > 0) filas.push([tx('Daño en el tiempo'), entero(s.TotalDotDPS!)]);
    if ((s.ReservationDPS ?? 0) > 0) filas.push(['Reservation DPS', entero(s.ReservationDPS!)]);
    const golpe = s.AverageHit ?? s.AverageDamage ?? 0;
    if (golpe > 0) filas.push([tx('Golpe medio'), entero(golpe)]);
    if ((s.Speed ?? 0) > 0) filas.push([tx('Velocidad'), `${decimal(s.Speed!, 2)} /s`]);
    if ((s.CritChance ?? 0) > 0) filas.push([tx('Crítico'), `${decimal(s.CritChance!, 1)}${PCT} × ${Math.round((s.CritMultiplier ?? 1) * 100)}${PCT}`]);
    if ((s.HitChance ?? 0) > 0) filas.push([tx('Precisión'), `${Math.round(s.HitChance!)}${PCT}`]);
  } else if (clave === 'ehp') {
    titulo = tx('Aguante efectivo (EHP)');
    if ((s.Life ?? 0) > 0) filas.push([tx('Vida'), entero(s.Life!)]);
    if ((s.EnergyShield ?? 0) > 0) filas.push(['Energy Shield', entero(s.EnergyShield!)]);
    if ((s.PhysicalDamageReduction ?? 0) > 0) filas.push([tx('Reducción física'), `${Math.round(s.PhysicalDamageReduction!)}${PCT}`]);
    if ((s.EvadeChance ?? s.MeleeEvadeChance ?? 0) > 0) filas.push([tx('Prob. de evadir'), `${Math.round((s.EvadeChance ?? s.MeleeEvadeChance)!)}${PCT}`]);
    if ((s.BlockChance ?? 0) > 0) filas.push([tx('Bloqueo'), `${Math.round(s.BlockChance!)}${PCT}`]);
    if ((s.PhysicalMaximumHitTaken ?? 0) > 0) filas.push([tx('Golpe máx. físico'), entero(s.PhysicalMaximumHitTaken!)]);
  } else if (clave === 'life') {
    titulo = tx('Vida');
    if ((s.Life ?? 0) > 0) filas.push([tx('Total'), entero(s.Life!)]);
    if (s.LifeUnreserved !== undefined) filas.push([tx('Sin reservar'), entero(s.LifeUnreserved)]);
    if ((s['Spec:LifeInc'] ?? 0) > 0) filas.push([tx('Aumento del árbol'), `+${Math.round(s['Spec:LifeInc']!)}${PCT}`]);
    if ((s.LifeRegenRecovery ?? 0) > 0.5) filas.push([tx('Regeneración'), `+${decimal(s.LifeRegenRecovery!, 1)}/s`]);
    if ((s.LifeLeechGainRate ?? 0) > 0.5) filas.push([tx('Robo de vida'), `+${decimal(s.LifeLeechGainRate!, 1)}/s`]);
  } else if (clave === 'es') {
    titulo = 'Energy Shield';
    if ((s.EnergyShield ?? 0) > 0) filas.push([tx('Total'), entero(s.EnergyShield!)]);
    if ((s['Spec:EnergyShieldInc'] ?? 0) > 0) filas.push([tx('Aumento del árbol'), `+${Math.round(s['Spec:EnergyShieldInc']!)}${PCT}`]);
    if ((s.EnergyShieldRecharge ?? 0) > 0.5) filas.push([tx('Recarga'), `${entero(s.EnergyShieldRecharge!)}/s`]);
    if ((s.EnergyShieldRegenRecovery ?? 0) > 0.5) filas.push([tx('Regeneración'), `+${decimal(s.EnergyShieldRegenRecovery!, 1)}/s`]);
  } else if (clave === 'spirit') {
    titulo = tx('Espíritu');
    if ((s.Spirit ?? 0) > 0) filas.push([tx('Total'), entero(s.Spirit!)]);
    if (s.SpiritUnreserved !== undefined) filas.push([tx('Disponible'), entero(s.SpiritUnreserved)]);
    if ((s.SpiritReserved ?? 0) > 0) filas.push([tx('Reservado'), `${entero(s.SpiritReserved!)} (${Math.round(s.SpiritReservedPercent ?? 0)}${PCT})`]);
  } else if (clave === 'armour') {
    titulo = tx('Armadura');
    if ((s.Armour ?? 0) > 0) filas.push([tx('Total'), entero(s.Armour!)]);
    if ((s['Spec:ArmourInc'] ?? 0) > 0) filas.push([tx('Aumento del árbol'), `+${Math.round(s['Spec:ArmourInc']!)}${PCT}`]);
    if ((s.PhysicalDamageReduction ?? 0) > 0) filas.push([tx('Reducción física'), `${Math.round(s.PhysicalDamageReduction!)}${PCT}`]);
  } else if (clave === 'evasion') {
    titulo = tx('Evasión');
    if ((s.Evasion ?? 0) > 0) filas.push([tx('Total'), entero(s.Evasion!)]);
    if ((s['Spec:EvasionInc'] ?? 0) > 0) filas.push([tx('Aumento del árbol'), `+${Math.round(s['Spec:EvasionInc']!)}${PCT}`]);
    if ((s.EvadeChance ?? s.MeleeEvadeChance ?? 0) > 0) filas.push([tx('Prob. de evadir'), `${Math.round((s.EvadeChance ?? s.MeleeEvadeChance)!)}${PCT}`]);
  }
  if (!filas.length) return '';
  return `<div class="pj-desglose-card">
    <div class="pj-desglose-tit">${esc(titulo)}</div>
    ${filas.map(([k, v]) => `<div class="pj-desglose-fila"><span>${esc(k)}</span><strong class="num">${esc(v)}</strong></div>`).join('')}
  </div>`;
}

function claseDelta(l: LineaMejora): string {
  return l.sentido === 'mejor' ? 'c-good' : 'c-bad';
}

function tituloDespues(l: LineaMejora): string {
  const val = l.unidad === '%' ? `${Math.round(l.despues)}${PCT}` : entero(l.despues);
  return tx`Tras equipar: ${val}`;
}

function deltaInlineHtml(l: LineaMejora | undefined): string {
  if (!l) return '';
  const txt = l.unidad === '%' ? `${formatearDelta(l.delta, 0)}${PCT}` : formatearDelta(l.delta, 0);
  return ` <span class="pj-stat-delta num ${claseDelta(l)}" title="${esc(tituloDespues(l))}">${esc(txt)}</span>`;
}

function deltaHeroHtml(l: LineaMejora | undefined): string {
  if (!l) return '';
  return `<div class="pj-hero-delta num ${claseDelta(l)}" title="${esc(tituloDespues(l))}">${esc(formatearValorLinea(l))}</div>`;
}

function filaRes(
  nombre: string,
  clase: string,
  valor: number | undefined,
  max: number | undefined,
  overcap: number | undefined,
  esCaos = false,
  delta?: LineaMejora,
): string {
  const v = Math.round(valor ?? 0);
  const tope = Math.round(max ?? 75);
  const sobra = Math.round(overcap ?? 0);
  const clsVal = esCaos
    ? (v < 0 ? 'c-bad' : v >= tope ? 'c-good' : '')
    : (v < tope ? 'c-bad' : 'c-good');
  const detalle = delta
    ? `<span class="pj-res-cap num ${claseDelta(delta)}" title="${esc(tituloDespues(delta))}">${esc(formatearDelta(delta.delta, 0))}${PCT}</span>`
    : `<span class="pj-res-cap num">${esc(sobra > 0 ? `(+${sobra})` : `/${tope}`)}</span>`;
  return `<div class="pj-res-item ${clase}${delta ? ' has-delta' : ''}">
    <span class="pj-res-dot" aria-hidden="true"></span>
    <span class="pj-res-name">${esc(nombre)}</span>
    <strong class="num ${clsVal}">${v}${PCT}</strong>
    ${detalle}
  </div>`;
}

const CLASE_VEREDICTO: Record<ResumenHuecoMejora['veredicto'], string> = {
  mejora: 'tag-good',
  empeora: 'tag-bad',
  mixto: 'tag-warn',
  igual: 'tag-igual',
};

function bannerComparacionHtml(comp: ComparacionStats): string {
  const a = comp.activo;
  const cls = CLASE_VEREDICTO[a.veredicto];
  const etq = etiquetaVeredicto(a.veredicto);
  const sym = simboloVeredictoOverlay(a.veredicto);
  const huecosHtml = comp.huecos.length > 1
    ? `<div class="pj-cmp-slots" role="group" aria-label="${tx`Hueco comparado`}">${comp.huecos.map((h) =>
        `<button type="button" class="pj-cmp-slot${h.huecoOriginal === a.huecoOriginal ? ' is-active' : ''}" data-pj-cmp-hueco="${esc(h.huecoOriginal)}">${esc(h.hueco)} <span class="${CLASE_VEREDICTO[h.veredicto]}">${simboloVeredictoOverlay(h.veredicto)}</span></button>`).join('')}</div>`
    : `<span class="pj-cmp-slot-one">${esc(a.hueco)}</span>`;
  const sinCambios = !a.lineas.length ? `<div class="pj-cmp-none c-muted">${tx`Sin cambios apreciables`}</div>` : '';
  return `<div class="pj-cmp-banner">
    <div class="pj-cmp-top">
      <span class="pj-cmp-title" title="${esc(comp.itemNombre)}">${tx`vs`} <strong>${esc(comp.itemNombre)}</strong></span>
      <span class="tag ${cls} is-sym" title="${esc(etq)}" aria-label="${esc(etq)}">${sym}</span>
    </div>
    ${huecosHtml}
    ${sinCambios}
  </div>`;
}

/** Columna izquierda de estadísticas de PoB2 (siempre visible en Personaje, con deltas al comparar un item). */
/** Qué comparación enseña la columna de Stats: la del item copiado o la de la prueba activa. Manda lo último que se hizo. */
export function comparacionVisible<T>(copiado: T | null, prueba: T | null, pruebaMasReciente: boolean): T | null {
  return pruebaMasReciente ? prueba ?? copiado : copiado ?? prueba;
}

export function statsHtml(d: DatosPersonaje, comparacion?: ComparacionStats | null, ui?: OpcionesStatsUi): string {
  const s = d.stats ?? {};
  const dps = dpsDe(s);
  const tituloDps = d.fullDps ? 'Full DPS' : 'DPS';
  const subDps = d.fullDps ? tx('Suma de skills marcadas') : (d.principal || d.build.habilidad || '');
  const porClave = new Map<string, LineaMejora>();
  for (const l of comparacion?.activo.lineas ?? []) porClave.set(l.clave, l);
  const pins = ui?.pins ?? new Set<string>();
  const plegados = ui?.plegados ?? new Set<string>();

  const todasFilas: FilaStatDef[] = [];
  const reg = (f: FilaStatDef): FilaStatDef => { todasFilas.push(f); return f; };

  const filasOfensiva: FilaStatDef[] = [];
  const golpe = s.AverageHit ?? s.AverageDamage ?? 0;
  if (golpe > 0) filasOfensiva.push(reg({ id: 'golpe', etiqueta: tx('Golpe medio'), valor: entero(golpe) }));
  if ((s.Speed ?? 0) > 0) filasOfensiva.push(reg({ id: 'vel', etiqueta: tx('Velocidad'), valor: `${decimal(s.Speed!, 2)} /s` }));
  if ((s.CritChance ?? 0) > 0) {
    const mult = s.CritMultiplier ? `× ${Math.round(s.CritMultiplier * 100)}${PCT}` : '';
    filasOfensiva.push(reg({ id: 'crit', etiqueta: tx('Crítico'), valor: `${decimal(s.CritChance!, 1)}${PCT}`, extra: esc(mult) }));
  }
  if ((s.HitChance ?? 0) > 0) {
    const hc = Math.round(s.HitChance!);
    filasOfensiva.push(reg({ id: 'hit', etiqueta: tx('Precisión'), valor: `${hc}${PCT}`, cls: hc < 95 ? 'c-warn' : '' }));
  }
  if ((s.TotalDotDPS ?? 0) > 0) filasOfensiva.push(reg({ id: 'dot', etiqueta: tx('Daño en el tiempo'), valor: entero(s.TotalDotDPS!) }));
  if ((s.IgniteDPS ?? 0) > 0) filasOfensiva.push(reg({ id: 'ignite', etiqueta: tx('Ignite DPS'), valor: entero(s.IgniteDPS!) }));
  if ((s.BleedDPS ?? 0) > 0) filasOfensiva.push(reg({ id: 'bleed', etiqueta: tx('Bleed DPS'), valor: entero(s.BleedDPS!) }));
  if ((s.PoisonDPS ?? 0) > 0) filasOfensiva.push(reg({ id: 'poison', etiqueta: tx('Poison DPS'), valor: entero(s.PoisonDPS!) }));
  const costes = [
    (s.ManaCost ?? 0) > 0 ? `${Math.round(s.ManaCost!)} ${tx('Maná')}` : '',
    (s.LifeCost ?? 0) > 0 ? `${Math.round(s.LifeCost!)} ${tx('Vida')}` : '',
    (s.SpiritCost ?? 0) > 0 ? `${Math.round(s.SpiritCost!)} ${tx('Espíritu')}` : '',
  ].filter(Boolean);
  if (costes.length) filasOfensiva.push(reg({ id: 'coste', etiqueta: tx('Coste'), valor: esc(costes.join(' · ')) }));

  const filasDefensa: FilaStatDef[] = [];
  if ((s.Life ?? 0) > 0 || porClave.has('Life')) {
    const total = s.Life ?? 0;
    const libre = s.LifeUnreserved ?? total;
    const unres = s.LifeUnreserved !== undefined && Math.round(libre) < Math.round(total) ? `${entero(libre)} / ` : '';
    const regen = !porClave.has('Life') && (s.LifeRegenRecovery ?? 0) > 0.5 ? `+${entero(s.LifeRegenRecovery!)}/s` : '';
    filasDefensa.push(reg({
      id: 'vida', etiqueta: tx('Vida'), valor: `${unres}${entero(total)}`, cls: 'pj-c-life',
      extra: esc(regen), delta: deltaInlineHtml(porClave.get('Life')),
      barra: total > 0 ? { clase: 'is-life', pct: (libre / total) * 100 } : undefined,
      desglose: 'life',
    }));
  }
  if ((s.EnergyShield ?? 0) > 0 || porClave.has('EnergyShield')) {
    const rech = !porClave.has('EnergyShield')
      ? ((s.EnergyShieldRecharge ?? 0) > 0.5 ? `${entero(s.EnergyShieldRecharge!)}/s` : (s.EnergyShieldRegenRecovery ?? 0) > 0.5 ? `+${entero(s.EnergyShieldRegenRecovery!)}/s` : '')
      : '';
    filasDefensa.push(reg({
      id: 'es', etiqueta: 'Energy Shield', valor: entero(s.EnergyShield ?? 0), cls: 'pj-c-es',
      extra: esc(rech), delta: deltaInlineHtml(porClave.get('EnergyShield')),
      barra: (s.EnergyShield ?? 0) > 0 ? { clase: 'is-es', pct: 100 } : undefined,
      desglose: 'es',
    }));
  }
  if ((s.Mana ?? 0) > 0 || porClave.has('Mana')) {
    const total = s.Mana ?? 0;
    const libre = s.ManaUnreserved ?? total;
    const unres = s.ManaUnreserved !== undefined && Math.round(libre) < Math.round(total) ? `${entero(libre)} / ` : '';
    const regen = !porClave.has('Mana') && (s.ManaRegenRecovery ?? 0) > 0.5 ? `+${decimal(s.ManaRegenRecovery!, 1)}/s` : '';
    filasDefensa.push(reg({
      id: 'mana', etiqueta: tx('Maná'), valor: `${unres}${entero(total)}`, cls: 'pj-c-mana',
      extra: esc(regen), delta: deltaInlineHtml(porClave.get('Mana')),
    }));
  }
  if ((s.Spirit ?? 0) > 0 || porClave.has('Spirit')) {
    const total = s.Spirit ?? 0;
    const libre = s.SpiritUnreserved ?? total;
    const resPct = s.SpiritReservedPercent !== undefined
      ? Math.round(s.SpiritReservedPercent)
      : (total > 0 ? Math.round(((total - libre) / total) * 100) : 0);
    const unres = s.SpiritUnreserved !== undefined && Math.round(libre) < Math.round(total) ? `${entero(libre)} / ` : '';
    const extraSp = !porClave.has('Spirit') && resPct > 0 ? tx`${resPct}% res.` : '';
    filasDefensa.push(reg({
      id: 'espiritu', etiqueta: tx('Espíritu'), valor: `${unres}${entero(total)}`, cls: 'pj-c-spirit',
      extra: esc(extraSp), delta: deltaInlineHtml(porClave.get('Spirit')),
      barra: total > 0 ? { clase: 'is-spirit', pct: Math.min(100, Math.max(0, resPct)) } : undefined,
      desglose: 'spirit',
    }));
  }
  if ((s.Armour ?? 0) > 0 || porClave.has('Armour')) {
    const pdr = !porClave.has('Armour') && (s.PhysicalDamageReduction ?? 0) > 0 ? `${Math.round(s.PhysicalDamageReduction!)}${PCT}` : '';
    filasDefensa.push(reg({ id: 'armadura', etiqueta: tx('Armadura'), valor: entero(s.Armour ?? 0), extra: esc(pdr), delta: deltaInlineHtml(porClave.get('Armour')), desglose: 'armour' }));
  }
  if ((s.Evasion ?? 0) > 0 || porClave.has('Evasion')) {
    const ev = !porClave.has('Evasion') && (s.EvadeChance ?? s.MeleeEvadeChance ?? 0) > 0 ? `${Math.round((s.EvadeChance ?? s.MeleeEvadeChance)!)}${PCT}` : '';
    filasDefensa.push(reg({ id: 'evasion', etiqueta: tx('Evasión'), valor: entero(s.Evasion ?? 0), extra: esc(ev), delta: deltaInlineHtml(porClave.get('Evasion')), desglose: 'evasion' }));
  }
  if ((s.BlockChance ?? 0) > 0) {
    const spell = (s.SpellBlockChance ?? 0) > 0 ? `/ ${Math.round(s.SpellBlockChance!)}${PCT}` : '';
    filasDefensa.push(reg({ id: 'bloqueo', etiqueta: tx('Bloqueo'), valor: `${Math.round(s.BlockChance!)}${PCT}`, extra: esc(spell) }));
  }
  if (s.EffectiveMovementSpeedMod !== undefined || porClave.has('EffectiveMovementSpeedMod')) {
    const mov = Math.round(((s.EffectiveMovementSpeedMod ?? 1) - 1) * 100);
    filasDefensa.push(reg({ id: 'mov', etiqueta: tx('Movimiento'), valor: `${mov >= 0 ? '+' : ''}${mov}${PCT}`, cls: mov < 0 ? 'c-bad' : '', delta: deltaInlineHtml(porClave.get('EffectiveMovementSpeedMod')) }));
  }
  if ((s.PresenceRadiusMetres ?? 0) > 0) {
    filasDefensa.push(reg({ id: 'presencia', etiqueta: tx('Presencia'), valor: `${decimal(s.PresenceRadiusMetres!, 1)} m` }));
  }

  const fijadasHtml = pins.size
    ? todasFilas.filter((f) => pins.has(f.id)).map((f) => filaStatHtml(f, true)).join('')
    : '';

  const resistencias = [
    filaRes(tx('Fuego'), 'is-fire', s.FireResist, s.FireResistMax, s.FireResistOverCap, false, porClave.get('FireResist')),
    filaRes(tx('Frío'), 'is-cold', s.ColdResist, s.ColdResistMax, s.ColdResistOverCap, false, porClave.get('ColdResist')),
    filaRes(tx('Rayo'), 'is-light', s.LightningResist, s.LightningResistMax, s.LightningResistOverCap, false, porClave.get('LightningResist')),
    filaRes(tx('Caos'), 'is-chaos', s.ChaosResist, s.ChaosResistMax, s.ChaosResistOverCap, true, porClave.get('ChaosResist')),
  ].join('');

  const attrCard = (etq: string, cls: string, clave: 'Str' | 'Dex' | 'Int', req?: number): string => {
    const val = Math.round(s[clave] ?? 0);
    const r = Math.round(req ?? 0);
    const falta = r > 0 && val < r;
    const l = porClave.get(clave);
    const delta = l ? `<span class="pj-attr-delta num ${claseDelta(l)}" title="${esc(tituloDespues(l))}">${esc(formatearDelta(l.delta, 0))}</span>` : '';
    const reqHtml = r > 0 ? `<span class="pj-attr-req num${falta ? ' c-bad' : ''}" title="${esc(tx`Requisito: ${r}`)}">/${r}</span>` : '';
    return `<div class="pj-attr ${cls}${l ? ' has-delta' : ''}${falta ? ' is-short' : ''}"><span>${esc(etq)}</span><strong class="num${falta ? ' c-bad' : ''}">${entero(val)}${reqHtml}</strong>${delta}</div>`;
  };

  const maxHits: Array<[string, number | undefined, string]> = [
    [tx('Fís'), s.PhysicalMaximumHitTaken, 'is-phys'],
    [tx('Fue'), s.FireMaximumHitTaken, 'is-fire'],
    [tx('Frí'), s.ColdMaximumHitTaken, 'is-cold'],
    [tx('Ray'), s.LightningMaximumHitTaken, 'is-light'],
    [tx('Cao'), s.ChaosMaximumHitTaken, 'is-chaos'],
  ];
  const hayMaxHit = maxHits.some(([, v]) => (v ?? 0) > 0);

  const cargas = [
    (s.PowerChargesMax ?? 0) > 0 ? `<span class="pj-carga is-int" title="Power Charges">P ${Math.round(s.PowerChargesMax!)}</span>` : '',
    (s.FrenzyChargesMax ?? 0) > 0 ? `<span class="pj-carga is-dex" title="Frenzy Charges">F ${Math.round(s.FrenzyChargesMax!)}</span>` : '',
    (s.EnduranceChargesMax ?? 0) > 0 ? `<span class="pj-carga is-str" title="Endurance Charges">E ${Math.round(s.EnduranceChargesMax!)}</span>` : '',
  ].filter(Boolean);

  const dDps = porClave.get('DPS');
  const dEhp = porClave.get('TotalEHP');

  const habs = d.habilidades ?? [];
  const partes = d.partes ?? [];
  const selectorRapido = (habs.length > 1 || partes.length > 1)
    ? `<div class="pj-quick-skill">
        ${habs.length > 1 ? `<select class="pj-quick-select" data-pj-rapida="habilidad" aria-label="${tx`Habilidad principal`}">${habs.map((h) =>
          `<option value="${esc(h.clave)}" data-nombre="${esc(h.nombre)}"${h.clave === d.habilidad ? ' selected' : ''}>${esc(h.nombre)}</option>`).join('')}</select>` : ''}
        ${partes.length > 1 ? `<div class="pj-quick-parts" role="group" aria-label="${tx`Variante de habilidad`}">${partes.map((pt, idx) =>
          `<button type="button" class="pj-quick-part${(d.parte ?? 1) === idx + 1 ? ' is-active' : ''}" data-pj-parte="${idx + 1}">${esc(pt)}</button>`).join('')}</div>` : ''}
      </div>`
    : '';

  const grupoPlegable = (id: string, titulo: string, cuerpo: string): string =>
    `<details class="pj-stat-group" data-pj-stat-grupo="${esc(id)}"${plegados.has(id) ? '' : ' open'}>
      <summary>${esc(titulo)}</summary>
      ${cuerpo}
    </details>`;

  return `<div class="panel pj-stats-panel${comparacion ? ' is-comparing' : ''}">
    ${comparacion ? bannerComparacionHtml(comparacion) : ''}
    <div class="pj-hero-stats">
      <button type="button" class="pj-hero-metric${dDps ? ' has-delta' : ''}" data-pj-desglose="dps" aria-haspopup="dialog" title="${esc(tx('Pulsa para ver desglose'))}">
        <span class="pj-hero-label">${esc(tituloDps)}</span>
        <span class="pj-hero-val num c-gold">${dps > 0 ? entero(dps) : '—'}</span>
        ${dDps ? deltaHeroHtml(dDps) : (subDps ? `<span class="pj-hero-sub" title="${esc(subDps)}">${esc(subDps)}</span>` : '')}
      </button>
      <button type="button" class="pj-hero-metric${dEhp ? ' has-delta' : ''}" data-pj-desglose="ehp" aria-haspopup="dialog" title="${esc(tx('Pulsa para ver desglose'))}">
        <span class="pj-hero-label">EHP</span>
        <span class="pj-hero-val num">${(s.TotalEHP ?? 0) > 0 ? entero(s.TotalEHP!) : '—'}</span>
        ${dEhp ? deltaHeroHtml(dEhp) : `<span class="pj-hero-sub">${esc(nombreEnemigo(d.build.enemigo) || tx('Aguante efectivo'))}</span>`}
      </button>
    </div>

    ${selectorRapido}
    ${fijadasHtml ? `<div class="pj-pinned-stats"><div class="pj-pinned-head">${tx`Fijadas`}</div>${fijadasHtml}</div>` : ''}

    ${filasOfensiva.length ? grupoPlegable('ofensiva', tx('Ofensiva'), filasOfensiva.map((f) => filaStatHtml(f, pins.has(f.id))).join('')) : ''}
    ${filasDefensa.length ? grupoPlegable('defensa', tx('Defensa'), filasDefensa.map((f) => filaStatHtml(f, pins.has(f.id))).join('')) : ''}

    ${grupoPlegable('resistencias', tx('Resistencias'), `<div class="pj-res-grid">${resistencias}</div>`)}

    ${grupoPlegable('atributos', tx('Atributos'), `<div class="pj-attr-grid">
      ${attrCard(tx('FUE'), 'is-str', 'Str', s.ReqStr)}
      ${attrCard(tx('DES'), 'is-dex', 'Dex', s.ReqDex)}
      ${attrCard(tx('INT'), 'is-int', 'Int', s.ReqInt)}
    </div>`)}

    ${hayMaxHit ? grupoPlegable('maxhit', tx('Golpe máx. soportado'), `<div class="pj-maxhit-grid">${maxHits.map(([etq, v, cls]) => `<div class="pj-maxhit ${cls}"><span>${esc(etq)}</span><strong class="num">${v && v > 0 ? abreviarNumero(v) : '—'}</strong></div>`).join('')}</div>`) : ''}

    ${cargas.length ? grupoPlegable('cargas', tx('Cargas máximas'), `<div class="pj-cargas">${cargas.join('')}</div>`) : ''}
  </div>`;
}

function resumenPieza(p: PiezaPersonaje): string {
  const props = p.propiedades ?? [];
  const dps = props.find((x) => x.etiqueta === 'DPS');
  if (dps) return `DPS ${dps.valor}`;
  const defensas = props
    .filter((x) => ['Armour', 'Evasion Rating', 'Energy Shield', 'Spirit', 'Block chance'].includes(x.etiqueta))
    .slice(0, 2)
    .map((x) => {
      const corta: Record<string, string> = {
        Armour: 'AR',
        'Evasion Rating': 'EV',
        'Energy Shield': 'ES',
        Spirit: 'SP',
        'Block chance': 'Blk',
      };
      return `${corta[x.etiqueta] ?? x.etiqueta} ${x.valor}`;
    });
  if (defensas.length) return defensas.join(' · ');
  const mods = (p.mods ?? []).length;
  return mods > 0 ? tx`${mods} mods` : '';
}

function etiquetaHuecoEquipo(h: HuecoEquipoPersonaje): string {
  if (h.joya) return tx`Joya ${h.joya}`;
  return traducirHueco(h.hueco);
}

const ROMANOS = ['I', 'II', 'III'] as const;

const CLASE_DOLL: Record<string, string> = {
  'Weapon 1': 'pj-doll-weapon1',
  'Weapon 2': 'pj-doll-weapon2',
  Helmet: 'pj-doll-helmet',
  'Body Armour': 'pj-doll-body',
  Amulet: 'pj-doll-amulet',
  'Ring 1': 'pj-doll-ring1',
  'Ring 2': 'pj-doll-ring2',
  'Ring 3': 'pj-doll-ring3',
  Gloves: 'pj-doll-gloves',
  Belt: 'pj-doll-belt',
  Boots: 'pj-doll-boots',
  'Flask 1': 'pj-doll-flask1',
  'Flask 2': 'pj-doll-flask2',
};

const COMPACTOS_DOLL = new Set(['Belt', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Flask 1', 'Flask 2', 'Charm 1', 'Charm 2', 'Charm 3']);

function normalizarHuecoDoll(hueco: string): string {
  return hueco.replace(/ Swap$| Set 3$/, '');
}

function slotDeSet(h: HuecoEquipoPersonaje, setActivo: number): boolean {
  if (!h.hueco.startsWith('Weapon')) return true;
  if (setActivo === 2) return h.hueco === 'Weapon 1 Swap' || h.hueco === 'Weapon 2 Swap';
  if (setActivo === 3) return h.hueco === 'Weapon 1 Set 3' || h.hueco === 'Weapon 2 Set 3';
  return h.hueco === 'Weapon 1' || h.hueco === 'Weapon 2';
}

function tabsArmasHtml(sets: number, setActivo: number, attr = 'data-pj-set'): string {
  if (sets <= 1) return '';
  return `<div class="pj-weapon-tabs" role="group" aria-label="${tx`Set de armas`}">
    ${Array.from({ length: sets }, (_, k) => k + 1).map((n) =>
      `<button type="button" class="pj-weapon-tab${n === setActivo ? ' is-active' : ''}" ${attr}="${n}" title="${esc(tx`Set ${n}`)}">${ROMANOS[n - 1] ?? n}</button>`).join('')}
  </div>`;
}

/** Cómo va lo que llevas frente a una pieza de la guía: `falta` si no tienes el único o el hueco está vacío. */
export type EstadoPiezaGuia = 'igual' | 'mejora' | 'falta';

const MARCA_ESTADO_GUIA: Record<EstadoPiezaGuia, { cls: string; simbolo: string; tag: string; texto: string }> = {
  igual: { cls: 'is-ok', simbolo: '✓', tag: 'tag-good', texto: tx('igual') },
  mejora: { cls: 'is-todo', simbolo: '◆', tag: 'tag-warn', texto: tx('mejorable') },
  falta: { cls: 'is-falta', simbolo: '+', tag: 'tag-bad', texto: tx('te falta') },
};

export function estadoPiezaGuia(p: ComparacionPieza): EstadoPiezaGuia {
  if (p.unico) return p.tengo ? 'igual' : 'falta';
  if (!p.puesta) return 'falta';
  const cumple = p.mods.length ? p.mods.every((m) => m.estado === 'igual') : Boolean(p.base) && p.base === p.puesta.base;
  return cumple ? 'igual' : 'mejora';
}

function rarezaPiezaGuia(p: ComparacionPieza): string {
  return (p.fichaGuia?.rareza ?? (p.unico ? 'UNIQUE' : 'RARE')).toUpperCase();
}

/** Estado de un hueco del inventario respecto a la guía activa (`ok` si cumple, `todo` si pide cambio). */
function estadoGuiaHueco(hueco: string, comp?: ComparacionGuia): { estado: 'ok' | 'todo'; pieza: ComparacionPieza; indice: number } | undefined {
  if (!comp) return undefined;
  const indice = comp.equipo.findIndex((p) => p.hueco === hueco || p.puesta?.hueco === hueco);
  if (indice < 0) return undefined;
  const pieza = comp.equipo[indice];
  const ok = estadoPiezaGuia(pieza) === 'igual';
  return { estado: ok ? 'ok' : 'todo', pieza, indice };
}

function marcaGuiaSlotHtml(g: ReturnType<typeof estadoGuiaHueco>): string {
  if (!g) return '';
  if (g.estado === 'ok') {
    return `<span class="pj-doll-guia is-ok" title="${esc(tx`Coincide con la guía`)}" aria-hidden="true">✓</span>`;
  }
  const pide = g.pieza.unico ? tx`Guía: ${g.pieza.unico}` : tx`La guía recomienda cambios aquí`;
  return `<span class="pj-doll-guia is-todo" title="${esc(pide)}" aria-hidden="true">◆</span>`;
}

function socketsDollHtml(
  p: PiezaPersonaje,
  icono: (nombre: string, rareza: 'Unique' | 'Gem' | 'Currency') => string | undefined,
): string {
  const runas = p.runas ?? [];
  const total = Math.max(p.sockets ?? 0, runas.length);
  if (total <= 0) return '';
  const celdas: string[] = [];
  for (let i = 0; i < total; i++) {
    const nombre = (runas[i] ?? '').trim();
    if (!nombre) {
      celdas.push(`<span class="pj-doll-socket is-empty" title="${esc(tx('Socket vacío'))}"></span>`);
      continue;
    }
    const url = icono(nombre, 'Currency');
    const contenido = url
      ? `<img class="pj-doll-socket-img" src="${esc(url)}" alt="" loading="lazy" draggable="false">`
      : '<span class="pj-doll-socket-dot" aria-hidden="true"></span>';
    celdas.push(`<span class="pj-doll-socket" title="${esc(nombre)}">${contenido}</span>`);
  }
  return `<span class="pj-doll-sockets${total >= 3 ? ' is-many' : ''}">${celdas.join('')}</span>`;
}

function resumenSockets(p: PiezaPersonaje): string {
  const runas = p.runas ?? [];
  const total = Math.max(p.sockets ?? 0, runas.length);
  if (total <= 0) return '';
  const puestas = runas.filter((r) => r.trim().length > 0);
  const vacios = Math.max(0, total - puestas.length);
  const partes: string[] = [];
  if (puestas.length) partes.push(puestas.join(', '));
  if (vacios === 1) partes.push(tx('1 socket vacío'));
  else if (vacios > 1) partes.push(tx`${vacios} sockets vacíos`);
  return partes.join(' · ');
}

const ICONO_HUECO_VACIO: Record<string, string> = {
  'Weapon 1': 'icon_weapon',
  'Weapon 2': 'icon_shield',
  Helmet: 'icon_helmet',
  'Body Armour': 'icon_body_armour',
  Amulet: 'icon_amulet',
  'Ring 1': 'icon_ring_left',
  'Ring 2': 'icon_ring_right',
  'Ring 3': 'icon_ring',
  Gloves: 'icon_gloves',
  Belt: 'icon_belt',
  Boots: 'icon_boots',
  'Flask 1': 'icon_flask',
  'Flask 2': 'icon_flask',
};

function siluetaHuecoHtml(norm: string): string {
  const nombre = ICONO_HUECO_VACIO[norm];
  const url = nombre ? urlArte(nombre) : null;
  return url ? `<img class="pj-doll-empty-ico" src="${esc(url)}" alt="" aria-hidden="true" draggable="false">` : '';
}

function casillaDollHtml(
  h: HuecoEquipoPersonaje,
  indiceGlobal: number,
  iconoUnico: (nombre: string, rareza: 'Unique' | 'Gem' | 'Currency') => string | undefined,
  extraClase = '',
  tabsHtml = '',
  seleccionado = false,
  guiaHueco?: ReturnType<typeof estadoGuiaHueco>,
  esMasFloja = false,
): string {
  const p = h.pieza;
  const norm = normalizarHuecoDoll(h.hueco);
  const etiqueta = etiquetaHuecoEquipo(h);
  const compacto = COMPACTOS_DOLL.has(norm);
  const url = p
    ? ((p.rareza?.toUpperCase() === 'UNIQUE' || p.rareza?.toUpperCase() === 'RELIC') && p.nombre && iconoUnico(p.nombre, 'Unique'))
      || iconoBase(p.base, p.nombre)
    : undefined;
  const slotCls = `pj-doll-slot ${extraClase}${compacto ? ' is-compact' : ''}${seleccionado ? ' is-selected' : ''}${esMasFloja ? ' is-weakest' : ''}`;
  const marcaGuia = marcaGuiaSlotHtml(guiaHueco);
  const silueta = siluetaHuecoHtml(norm);

  if (!p) {
    if (h.buscable) {
      const titulo = tx`${etiqueta} · Vacío · Pulsa para buscar mejora`;
      return `<div class="${slotCls} is-empty" data-pj-slot="${esc(norm)}">
        ${tabsHtml}
        <button type="button" class="pj-doll-frame is-empty" data-pj-elegir="${esc(h.hueco)}" title="${esc(titulo)}" aria-label="${esc(titulo)}" aria-pressed="${seleccionado}">
          ${silueta}
          <span class="pj-doll-empty-label">${esc(etiqueta)}</span>
          ${marcaGuia}
        </button>
      </div>`;
    }
    return `<div class="${slotCls} is-empty" data-pj-slot="${esc(norm)}">
      ${tabsHtml}
      <div class="pj-doll-frame is-empty" title="${esc(etiqueta)}">
        ${silueta}
        <span class="pj-doll-empty-label">${esc(etiqueta)}</span>
        ${marcaGuia}
      </div>
    </div>`;
  }

  const nombre = p.nombre || p.base || '';
  const base = p.base && p.base !== nombre ? p.base : '';
  const resumen = resumenPieza(p);
  const socketsTxt = resumenSockets(p);
  const accionHint = h.buscable
    ? (seleccionado ? tx('Pulsa para deseleccionar') : tx('Pulsa para buscar mejora'))
    : tx('Pulsa para ver ficha');
  const tituloHover = [etiqueta, nombre, base, resumen, socketsTxt, esMasFloja ? tx('Pieza más floja') : '', p.corrupto ? tx('Corrupto') : '', accionHint].filter(Boolean).join(' · ');
  const rareza = (p.rareza ?? 'NORMAL').toLowerCase();
  const dataAccion = h.buscable
    ? `data-pj-elegir="${esc(h.hueco)}" aria-pressed="${seleccionado}"`
    : `data-pj-pieza="${indiceGlobal}" aria-haspopup="dialog"`;
  const socketsHtml = socketsDollHtml(p, iconoUnico);
  const flojaBadge = esMasFloja ? `<span class="pj-doll-weakest" title="${esc(tx('Pieza más floja: prioridad para mejorar'))}" aria-hidden="true">!</span>` : '';

  return `<div class="${slotCls}" data-pj-slot="${esc(norm)}" data-pj-rareza="${esc(rareza)}">
    ${tabsHtml}
    <button type="button" class="pj-doll-frame" ${dataAccion} title="${esc(tituloHover)}" aria-label="${esc(tituloHover)}">
      ${url ? `<img class="pj-doll-img" src="${esc(url)}" alt="" loading="lazy" draggable="false">` : `<span class="pj-doll-fallback ${claseRareza(p.rareza)}">${esc(nombre)}</span>`}
      ${socketsHtml}
      ${p.corrupto ? `<span class="pj-doll-corrupt" title="${tx`Corrupto`}" aria-hidden="true"></span>` : ''}
      ${flojaBadge}
      ${marcaGuia}
      ${!compacto ? `<span class="pj-doll-caption"><span class="pj-doll-name ${claseRareza(p.rareza)}">${esc(nombre)}</span></span>` : ''}
    </button>
  </div>`;
}

function tarjetaJoyaHtml(
  h: HuecoEquipoPersonaje,
  iconoUnico: (nombre: string, rareza: 'Unique' | 'Gem' | 'Currency') => string | undefined,
  seleccionado: boolean,
): string {
  const p = h.pieza;
  const etiqueta = etiquetaHuecoEquipo(h);
  const url = p
    ? ((p.rareza?.toUpperCase() === 'UNIQUE' || p.rareza?.toUpperCase() === 'RELIC') && p.nombre && iconoUnico(p.nombre, 'Unique'))
      || iconoBase(p.base, p.nombre)
    : undefined;
  const selCls = seleccionado ? ' is-selected' : '';
  if (!p) {
    const icoJoya = urlArte('icon_jewel');
    return `<button type="button" class="pj-slot-card is-empty${selCls}" data-pj-elegir="${esc(h.hueco)}" aria-pressed="${seleccionado}">
      <span class="pj-slot-ico is-empty" aria-hidden="true">${icoJoya ? `<img class="pj-slot-empty-ico" src="${esc(icoJoya)}" alt="" draggable="false">` : ''}</span>
      <span class="pj-slot-info">
        <span class="pj-slot-label">${esc(etiqueta)}</span>
        <span class="pj-slot-name c-muted">${tx`Vacío`}</span>
      </span>
    </button>`;
  }
  const nombre = p.nombre || p.base || '';
  const base = p.base && p.base !== nombre ? p.base : '';
  const resumen = resumenPieza(p);
  const meta = [base, resumen].filter(Boolean).join(' · ');
  return `<button type="button" class="pj-slot-card${selCls}" data-pj-rareza="${esc((p.rareza ?? 'NORMAL').toLowerCase())}" data-pj-elegir="${esc(h.hueco)}" aria-pressed="${seleccionado}">
    <span class="pj-slot-ico">${url ? `<img src="${esc(url)}" alt="" loading="lazy" draggable="false">` : ''}</span>
    <span class="pj-slot-info">
      <span class="pj-slot-label">${esc(etiqueta)}${p.corrupto ? ` <span class="pj-corrupto">${tx`Corrupto`}</span>` : ''}</span>
      <span class="pj-slot-name ${claseRareza(p.rareza)}">${esc(nombre)}</span>
      ${meta ? `<span class="pj-slot-meta num">${esc(meta)}</span>` : ''}
    </span>
  </button>`;
}

function pctAporteHtml(etq: string, val: number): string {
  const r = Math.round(val * 10) / 10;
  if (Math.abs(r) < 0.1) return `<span class="pj-aporte is-cero num">${etq} 0${PCT}</span>`;
  const signo = r > 0 ? '+' : '−';
  const cls = r >= 10 ? 'is-alto' : r > 0 ? 'is-medio' : 'is-bajo';
  return `<span class="pj-aporte ${cls} num">${etq} ${signo}${decimal(Math.abs(r), 1)}${PCT}</span>`;
}

/** Orden de los huecos en las vistas Lista. */
const ORDEN_LISTA_DOLL = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt', 'Flask 1', 'Flask 2', 'Charm 1', 'Charm 2', 'Charm 3'];

function segmentoModoHtml(modo: 'doll' | 'lista', attr: string): string {
  return `<div class="pj-modo-seg" role="group" aria-label="${tx`Vista del equipo`}">
      <button type="button" class="pj-modo-btn${modo === 'doll' ? ' is-active' : ''}" ${attr}="doll" aria-pressed="${modo === 'doll'}">${tx`Inventario`}</button>
      <button type="button" class="pj-modo-btn${modo === 'lista' ? ' is-active' : ''}" ${attr}="lista" aria-pressed="${modo === 'lista'}">${tx`Lista`}</button>
    </div>`;
}

/** Rejilla del inventario de PoE2: la comparten «Mi Equipo» y el equipo de la guía. */
function rejillaDollHtml(slot: (clave: string, obligatorio?: boolean) => string, charms: string): string {
  return `<div class="pj-doll-grid" role="region" aria-label="${tx`Equipo`}">
      ${slot('Weapon 1')}
      ${slot('Helmet')}
      ${slot('Weapon 2')}
      ${slot('Ring 3', false)}
      ${slot('Body Armour')}
      ${slot('Amulet')}
      ${slot('Ring 1')}
      ${slot('Ring 2')}
      ${slot('Gloves')}
      ${slot('Belt')}
      ${slot('Boots')}
      ${slot('Flask 1')}
      <div class="pj-doll-charms" aria-label="${tx`Frascos y charms`}">${charms}</div>
      ${slot('Flask 2')}
    </div>`;
}

/** Pestaña «Equipo»: inventario PoE2 interactivo o vista Lista con aportación % DPS / % EHP y marca de pieza más floja. */
export function equipoHtml(
  d: DatosPersonaje,
  setActivo: number,
  iconoUnico: (nombre: string, rareza: 'Unique' | 'Gem' | 'Currency') => string | undefined = () => undefined,
  huecoSeleccionado = '',
  compGuia?: ComparacionGuia,
  modo: 'doll' | 'lista' = 'doll',
  impacto?: ImpactoEquipoPersonaje | null,
): string {
  const todos = d.equipo ?? [];
  const conIndice = todos.map((h, i) => ({ h, i }));
  const porNorm = new Map<string, { h: HuecoEquipoPersonaje; i: number }>();
  for (const entrada of conIndice) {
    if (entrada.h.joya || !slotDeSet(entrada.h, setActivo)) continue;
    porNorm.set(normalizarHuecoDoll(entrada.h.hueco), entrada);
  }
  const impactoPorHueco = new Map<string, ImpactoHuecoPersonaje>();
  for (const h of impacto?.huecos ?? []) impactoPorHueco.set(h.hueco, h);
  const masFloja = impacto?.masFloja ?? '';

  const barraModo = `<div class="pj-equipo-bar">
    ${segmentoModoHtml(modo, 'data-pj-modo-equipo')}
    ${masFloja ? `<button type="button" class="pj-weakest-chip" data-pj-elegir="${esc(masFloja)}" title="${esc(tx('Pulsa para buscar mejora en tu pieza más floja'))}">${tx`Más floja:`} <strong>${esc(traducirHueco(masFloja))}</strong></button>` : ''}
  </div>`;

  const joyas = conIndice.filter(({ h }) => Boolean(h.joya));
  const joyasHtml = joyas.length ? `<div class="panel pj-section-panel">
      <div class="panel-title"><span>${tx`Joyas del árbol`}</span><span class="panel-title-right c-muted num">${joyas.filter(({ h }) => h.pieza).length} / ${joyas.length}</span></div>
      <div class="pj-gear-grid is-compact">${joyas.map(({ h }) => tarjetaJoyaHtml(h, iconoUnico, h.hueco === huecoSeleccionado)).join('')}</div>
    </div>` : '';

  if (modo === 'lista') {
    const filas = ORDEN_LISTA_DOLL.map((clave) => {
      const e = porNorm.get(clave);
      if (!e && (clave === 'Ring 3' || clave.startsWith('Charm'))) return '';
      const h: HuecoEquipoPersonaje = e?.h ?? { hueco: clave };
      const p = h.pieza;
      const imp = impactoPorHueco.get(h.hueco);
      const esFloja = Boolean(masFloja && h.hueco === masFloja);
      const sel = h.hueco === huecoSeleccionado;
      const etq = etiquetaHuecoEquipo(h);
      const url = p
        ? ((p.rareza?.toUpperCase() === 'UNIQUE' || p.rareza?.toUpperCase() === 'RELIC') && p.nombre && iconoUnico(p.nombre, 'Unique'))
          || iconoBase(p.base, p.nombre)
        : (ICONO_HUECO_VACIO[clave] ? urlArte(ICONO_HUECO_VACIO[clave]) : undefined);
      const dataAccion = h.buscable
        ? `data-pj-elegir="${esc(h.hueco)}" aria-pressed="${sel}"`
        : p ? `data-pj-pieza="${e?.i ?? -1}" aria-haspopup="dialog"` : 'disabled';
      const nombre = p ? (p.nombre || p.base || '') : tx('Vacío');
      const base = p && p.base && p.base !== nombre ? p.base : '';
      const aportes = imp ? `<span class="pj-lista-aportes">${pctAporteHtml('DPS', imp.aporteDps)}${pctAporteHtml('EHP', imp.aporteEhp)}</span>` : '';
      const badgeFloja = esFloja ? `<span class="tag tag-warn pj-lista-floja">${tx`Más floja`}</span>` : '';
      return `<button type="button" class="pj-lista-row${sel ? ' is-selected' : ''}${!p ? ' is-empty' : ''}${esFloja ? ' is-weakest' : ''}" ${dataAccion}>
        <span class="pj-lista-ico">${url ? `<img src="${esc(url)}" alt="" loading="lazy" draggable="false">` : ''}</span>
        <span class="pj-lista-main">
          <span class="pj-lista-top"><span class="pj-lista-slot">${esc(etq)}</span>${badgeFloja}</span>
          <span class="pj-lista-name ${p ? claseRareza(p.rareza) : 'c-muted'}">${esc(nombre)}${base ? ` <span class="pj-lista-base">${esc(base)}</span>` : ''}</span>
        </span>
        ${aportes}
      </button>`;
    }).filter(Boolean).join('');
    const tabsSet = d.sets > 1 ? `<div class="pj-lista-sets">${tabsArmasHtml(d.sets, setActivo)}</div>` : '';
    return `<div class="panel pj-section-panel pj-lista-panel">
      ${barraModo}
      ${tabsSet}
      <div class="pj-lista-rows">${filas}</div>
    </div>${joyasHtml}`;
  }

  const slot = (clave: string, obligatorio = true): string => {
    const e = porNorm.get(clave);
    if (!e && !obligatorio) return '';
    const hueco: HuecoEquipoPersonaje = e?.h ?? { hueco: clave };
    const tabs = clave === 'Weapon 1' || clave === 'Weapon 2' ? tabsArmasHtml(d.sets, setActivo) : '';
    const guiaHueco = estadoGuiaHueco(hueco.hueco, compGuia);
    return casillaDollHtml(hueco, e?.i ?? -1, iconoUnico, CLASE_DOLL[clave] ?? '', tabs, hueco.hueco === huecoSeleccionado, guiaHueco, Boolean(masFloja && hueco.hueco === masFloja));
  };

  const charms = ['Charm 1', 'Charm 2', 'Charm 3'].map((clave) => {
    const e = porNorm.get(clave);
    const hueco: HuecoEquipoPersonaje = e?.h ?? { hueco: clave };
    return casillaDollHtml(hueco, e?.i ?? -1, iconoUnico, 'pj-doll-charm', '', false, estadoGuiaHueco(hueco.hueco, compGuia));
  }).join('');

  return `<div class="panel pj-section-panel pj-doll-panel">
      ${barraModo}
      ${rejillaDollHtml(slot, charms)}
    </div>${joyasHtml}`;
}

export interface OpcionesInventarioGuia {
  icono?: (nombre: string, rareza: 'Unique' | 'Gem' | 'Currency') => string | undefined;
  /** Fichas de PoB2 de los únicos de la guía: de ellas sale su base. */
  unicos?: Record<string, FichaItem>;
  /** Posición en `c.equipo` de la pieza elegida. */
  seleccionada?: number;
  modo?: 'doll' | 'lista';
  set?: number;
}

/** Equipo que pide la guía, como inventario o como lista. `data-pj-guia-hueco`: posición de la pieza en `c.equipo`. */
export function equipoGuiaInventarioHtml(c: ComparacionGuia, op: OpcionesInventarioGuia = {}): string {
  if (!c.equipo.length) return '';
  const { seleccionada = -1, modo = 'doll', set = 1 } = op;
  const piezas = c.equipo.map((p, i) => {
    const ficha = p.fichaGuia ?? (p.unico ? op.unicos?.[p.unico] : undefined);
    const etiqueta = traducirHueco(p.hueco);
    const nombre = p.unico ?? ficha?.nombre ?? p.base ?? etiqueta;
    const baseCruda = ficha?.base ?? p.base;
    const base = baseCruda && baseCruda !== nombre ? baseCruda : '';
    const url = (p.unico && op.icono?.(p.unico, 'Unique')) || iconoBase(baseCruda, ficha?.nombre);
    const marca = MARCA_ESTADO_GUIA[estadoPiezaGuia(p)];
    const sel = i === seleccionada;
    const titulo = [etiqueta, nombre, base, marca.texto, tx('Pulsa para ver ficha')].filter(Boolean).join(' · ');
    return {
      p, i, etiqueta, nombre, base, marca, sel,
      norm: normalizarHuecoDoll(p.hueco),
      rareza: rarezaPiezaGuia(p),
      img: (cls = '') => (url ? `<img${cls ? ` class="${cls}"` : ''} src="${esc(url)}" alt="" loading="lazy" draggable="false">` : ''),
      attrs: `data-pj-guia-hueco="${i}" aria-pressed="${sel}" title="${esc(titulo)}" aria-label="${esc(titulo)}"`,
    };
  });
  type Pieza = (typeof piezas)[number];
  const tag = (v: Pieza): string => `<span class="tag ${v.marca.tag}">${esc(v.marca.texto)}</span>`;
  const barra = `<div class="pj-equipo-bar">${segmentoModoHtml(modo, 'data-pj-guia-modo')}</div>`;

  if (modo === 'lista') {
    const orden = (v: Pieza): number => {
      const k = ORDEN_LISTA_DOLL.indexOf(v.norm);
      return k < 0 ? ORDEN_LISTA_DOLL.length : k;
    };
    const filas = [...piezas].sort((a, b) => orden(a) - orden(b) || a.i - b.i).map((v) => `<button type="button" class="pj-lista-row${v.sel ? ' is-selected' : ''}" ${v.attrs}>
        <span class="pj-lista-ico">${v.img()}</span>
        <span class="pj-lista-main">
          <span class="pj-lista-top"><span class="pj-lista-slot">${esc(v.etiqueta)}</span>${tag(v)}</span>
          <span class="pj-lista-name ${claseRareza(v.rareza)}">${esc(v.nombre)}${v.base ? ` <span class="pj-lista-base">${esc(v.base)}</span>` : ''}</span>
        </span>
        ${deltaPieza(v.p)}
      </button>`).join('');
    return `<div class="panel pj-section-panel pj-lista-panel">
      ${barra}
      <div class="pj-lista-rows">${filas}</div>
    </div>`;
  }

  const sets = c.equipo.some((p) => p.hueco.endsWith(' Set 3')) ? 3 : c.equipo.some((p) => p.hueco.endsWith(' Swap')) ? 2 : 1;
  const colocadas = new Map<string, Pieza>();
  const sueltas: Pieza[] = [];
  for (const v of piezas) {
    if (!slotDeSet({ hueco: v.p.hueco }, set)) continue;
    // Lo que no tiene casilla (joyas) o la encuentra ocupada va debajo del inventario.
    if (!ORDEN_LISTA_DOLL.includes(v.norm) || colocadas.has(v.norm)) sueltas.push(v);
    else colocadas.set(v.norm, v);
  }
  const casilla = (clave: string, clase = CLASE_DOLL[clave]): string => {
    const v = colocadas.get(clave);
    const cls = `pj-doll-slot ${clase}${COMPACTOS_DOLL.has(clave) ? ' is-compact' : ''}`;
    const tabs = clave.startsWith('Weapon') ? tabsArmasHtml(sets, set, 'data-pj-guia-set') : '';
    if (!v) {
      const titulo = tx`${traducirHueco(clave)} · La guía no pide nada aquí`;
      return `<div class="${cls} is-empty" data-pj-slot="${esc(clave)}">
        ${tabs}
        <div class="pj-doll-frame is-empty" title="${esc(titulo)}">${siluetaHuecoHtml(clave)}<span class="pj-doll-empty-label">${esc(traducirHueco(clave))}</span></div>
      </div>`;
    }
    const color = claseRareza(v.rareza);
    return `<div class="${cls}${v.sel ? ' is-selected' : ''}" data-pj-slot="${esc(clave)}" data-pj-rareza="${esc(v.rareza.toLowerCase())}">
      ${tabs}
      <button type="button" class="pj-doll-frame" ${v.attrs}>
        ${v.img('pj-doll-img') || `<span class="pj-doll-fallback ${color}">${esc(v.nombre)}</span>`}
        ${v.p.fichaGuia?.corrupto ? `<span class="pj-doll-corrupt" title="${tx`Corrupto`}" aria-hidden="true"></span>` : ''}
        <span class="pj-doll-guia ${v.marca.cls}" aria-hidden="true">${v.marca.simbolo}</span>
        ${COMPACTOS_DOLL.has(clave) ? '' : `<span class="pj-doll-caption"><span class="pj-doll-name ${color}">${esc(v.nombre)}</span></span>`}
      </button>
    </div>`;
  };
  const charms = ['Charm 1', 'Charm 2', 'Charm 3'].map((clave) => casilla(clave, 'pj-doll-charm')).join('');
  const sueltasHtml = sueltas.length ? `<div class="panel pj-section-panel">
      <div class="panel-title"><span>${tx`Joyas y otras piezas`}</span></div>
      <div class="pj-gear-grid is-compact">${sueltas.map((v) => `<button type="button" class="pj-slot-card${v.sel ? ' is-selected' : ''}" data-pj-rareza="${esc(v.rareza.toLowerCase())}" ${v.attrs}>
        <span class="pj-slot-ico">${v.img()}</span>
        <span class="pj-slot-info">
          <span class="pj-slot-label">${esc(v.etiqueta)} ${tag(v)}</span>
          <span class="pj-slot-name ${claseRareza(v.rareza)}">${esc(v.nombre)}</span>
        </span>
      </button>`).join('')}</div>
    </div>` : '';
  return `<div class="panel pj-section-panel pj-doll-panel">
      ${barra}
      ${rejillaDollHtml((clave, obligatorio = true) => (obligatorio || colocadas.has(clave) ? casilla(clave) : ''), charms)}
    </div>${sueltasHtml}`;
}

/** Bloque «Si desactivas esta gema» dentro del tooltip de una gema. */
export function impactoGemaHtml(imp?: ImpactoGemaPersonaje | null): string {
  if (!imp?.base || !imp.despues) return '';
  const b = imp.base;
  const s = imp.despues;
  const filas: Array<[string, string, boolean]> = [];
  const push = (etq: string, a: number | undefined, d: number | undefined, pct = false) => {
    const diff = (d ?? 0) - (a ?? 0);
    if (Math.abs(diff) < 0.5) return;
    const pTxt = pct && (a ?? 0) > 0 ? ` (${diff > 0 ? '+' : '−'}${decimal(Math.abs((diff / a!) * 100), 1)}${PCT})` : '';
    filas.push([etq, `${formatearDelta(diff, 0)}${pTxt}`, diff > 0]);
  };
  push('DPS', dpsDe(b), dpsDe(s), true);
  push('EHP', b.TotalEHP, s.TotalEHP, true);
  push(tx('Vida'), b.Life, s.Life);
  push('Energy Shield', b.EnergyShield, s.EnergyShield);
  push(tx('Espíritu libre'), b.SpiritUnreserved, s.SpiritUnreserved);
  if (!filas.length) return '';
  return `<div class="guia-gem-imp-tit">${tx`Si la desactivas`}</div>${filas.map(([k, v, sube]) =>
    `<div class="guia-gem-imp-fila"><span>${esc(k)}</span><span class="num ${sube ? 'is-up' : 'is-down'}">${esc(v)}</span></div>`).join('')}`;
}

export interface OpcionesDetalleGuia {
  /** Posición en `comp.equipo`; sin ella se busca por el hueco. */
  indice?: number;
  /** En Personaje › Guía: mods tachables, «Craftear uno igual» y lo que llevas. */
  interactiva?: boolean;
  desmarcadas?: ReadonlySet<string>;
}

/** Tarjeta de recomendación de la guía para el hueco seleccionado, con el mismo modelo `.item-card` que el resto de la app. */
export function guiaPiezaSeleccionadaHtml(
  hueco: string,
  comp: ComparacionGuia | undefined,
  montada?: FichaItem,
  unico?: FichaItem,
  op: OpcionesDetalleGuia = {},
): string {
  const indice = op.indice ?? estadoGuiaHueco(hueco, comp)?.indice;
  const p = indice === undefined ? undefined : comp?.equipo[indice];
  if (!p) return '';
  const fichaRef = p.fichaGuia ?? (p.unico ? unico ?? montada : montada);
  const rareza = rarezaPiezaGuia(p);
  const arte = rarezaDeArte(rareza === 'RELIC' ? 'foil' : rareza);
  const rarityCls = rareza === 'RELIC' ? 'unique' : rareza.toLowerCase();
  const rarezaTxt = rarityCls === 'unique' ? tx('Único') : rarityCls === 'magic' ? tx('Mágico') : rarityCls === 'normal' ? 'Normal' : tx('Raro');
  const titulo = p.unico ?? p.fichaGuia?.nombre ?? p.base ?? traducirHueco(p.hueco);
  const baseCruda = (p.unico ? fichaRef : p.fichaGuia)?.base ?? p.base ?? '';
  const base = baseCruda && baseCruda !== titulo ? baseCruda : '';
  const marca = p.unico && p.tengo
    ? `<span class="guia-marca v-mejora pj-guia-ok" title="${tx('Lo tienes')}" aria-label="${tx('Lo tienes')}">✓</span>`
    : '';
  const btnTrade = p.unico || p.base
    ? `<button type="button" class="trade-whisper-btn btn-trade" data-guia-trade="${indice}" title="${esc(tx`Buscar ${titulo} en el trade`)}" aria-label="${esc(tx`Buscar ${titulo} en el trade`)}">${ICO_BALANZA}</button>`
    : '';
  const btnCraft = op.interactiva && !p.unico && (p.base || p.fichaGuia?.base)
    ? `<button type="button" class="trade-whisper-btn btn-craft" data-guia-craft="${indice}" title="${esc(tx('Craftear uno igual'))}" aria-label="${esc(tx('Craftear uno igual'))}">⚒</button>`
    : '';
  const subPartes = [
    rarezaTxt,
    traducirHueco(p.hueco),
    fichaRef?.requisitos ? tx`Requiere ${fichaRef.requisitos}` : '',
    fichaRef?.corrupto ? tx('Corrupto') : '',
  ].filter(Boolean);

  // Cuerpo centrado: si ya llevas el único pedido, muestra su ficha limpia; si no, compara frente a lo equipado.
  let cuerpoMods = '';
  if (p.unico && p.tengo && fichaRef && !(op.interactiva && p.fichaGuia)) {
    const props = (fichaRef.propiedades ?? []).map((l) => `<div class="frente-prop"><span>${esc(l.etiqueta)}:</span> ${esc(l.valor)}</div>`).join('');
    const mods = fichaRef.mods ?? [];
    const nImp = fichaRef.implicitos ?? 0;
    const tipos = Array.isArray(fichaRef.tipos) ? fichaRef.tipos : [];
    const lineas = mods.map((m, i) => {
      const corte = i === nImp && i > 0 ? ' bm-pm-corte' : '';
      return `<div class="bm-pm is-fijo${corte}"><span class="bm-pm-txt${claseTipo(tipos[i])}">${esc(m)}</span></div>`;
    }).join('');
    cuerpoMods = props + lineas;
  } else {
    cuerpoMods = frentePiezaHtml(p, fichaRef, Boolean(op.interactiva && (p.fichaGuia || (!p.unico && p.base))), op.desmarcadas);
  }
  const notas = p.notas.length
    ? `<div class="pj-guia-notas">${p.notas.map((n) => `<div class="c-muted">${esc(n)}</div>`).join('')}</div>`
    : '';
  const llevas = op.interactiva && !(p.unico && p.tengo && !p.fichaGuia)
    ? `<div class="guia-llevas">${esc(p.puesta ? tx`Llevas: ${p.puesta.nombre ?? p.puesta.base ?? ''}` : tx`No llevas nada`)}</div>`
    : '';

  const adornos = attrsAdornosArte(adornosDeArte(fichaRef ? { base: fichaRef.base, tipos: fichaRef.tipos } : undefined));

  return `<article class="item-card pj-guia-slot${op.interactiva ? ' guia-pieza-card' : ''}" data-arte="${arte}"${adornos} data-pj-guia-pieza="${indice}"${op.interactiva ? ` data-guia-card="${indice}"` : ''}>
    <div class="upg-rotulo">${marca}${op.interactiva ? '' : `${tx`Según la guía`} · `}${esc(traducirHueco(p.hueco))}${btnCraft}${btnTrade}</div>
    <div class="item-header rarity-${rarityCls}">
      <h2 class="item-name">${esc(titulo)}</h2>
      ${base ? `<div class="item-base">${esc(base)}</div>` : ''}
    </div>
    <div class="item-sub">${subPartes.map(esc).join(' <span class="cab-sub-sep">·</span> ')}</div>
    <div class="ficha-cuerpo">
      <div class="pj-guia-delta">${deltaPieza(p)}</div>
      <div data-guia-frente>${cuerpoMods}</div>
      ${notas}
      ${llevas}
    </div>
  </article>`;
}

/** Pestaña «Skills»: gemas propias separadas de las otorgadas por equipo, resumen de Espíritu y colores por atributo. */
export function skillsHtml(
  d: DatosPersonaje,
  iconoGemaExtra: (nombre: string, rareza: 'Unique' | 'Gem') => string | undefined = () => undefined,
  compGuia?: ComparacionGuia,
): string {
  const grupos = [...(d.skills ?? [])].sort((a, b) => {
    if (Boolean(a.principal) !== Boolean(b.principal)) return a.principal ? -1 : 1;
    if (Boolean(a.activa) !== Boolean(b.activa)) return a.activa ? -1 : 1;
    if (Boolean(a.fullDps) !== Boolean(b.fullDps)) return a.fullDps ? -1 : 1;
    return (b.dps ?? 0) - (a.dps ?? 0);
  });
  if (!grupos.length && !compGuia?.skills.length) {
    return `<div class="panel"><p class="c-muted">${tx`Esta build no tiene skills configuradas en PoB2.`}</p></div>`;
  }
  const urlGema = (nombre: string, rutaLocal?: string) => iconoGema(nombre, rutaLocal) ?? iconoGemaExtra(nombre, 'Gem');
  const metaGema = (g: GemaPersonaje): string => {
    const partes = [`${g.nivel}`];
    if (g.calidad) partes.push(`${g.calidad}${PCT}`);
    return partes.join(' / ');
  };

  const buscarSkillGuia = (gr: GrupoSkillPersonaje, cabeza?: GemaPersonaje): ComparacionSkill | undefined => {
    if (!compGuia) return undefined;
    return compGuia.skills.find((s) => s.grupo === gr.indice)
      ?? (cabeza ? compGuia.skills.find((s) => s.nombre === cabeza.nombre && s.estado !== 'falta') : undefined);
  };

  const s = d.stats ?? {};
  const spiritTotal = Math.round(s.Spirit ?? 0);
  const spiritLibre = Math.round(s.SpiritUnreserved ?? spiritTotal);
  const spiritPct = s.SpiritReservedPercent !== undefined
    ? Math.round(s.SpiritReservedPercent)
    : (spiritTotal > 0 ? Math.round(((spiritTotal - spiritLibre) / spiritTotal) * 100) : 0);
  const spiritChip = spiritTotal > 0
    ? `<span class="pj-spirit-pill num" title="${esc(tx`Espíritu disponible / total`)}">${tx`Espíritu`} <strong>${spiritLibre} / ${spiritTotal}</strong>${spiritPct > 0 ? ` <span class="c-muted">(${spiritPct}${PCT} ${tx`res.`})</span>` : ''}</span>`
    : '';

  const deGuia = compGuia ? compGuia.skills.filter((sk) => sk.estado !== 'sobra') : [];
  const barraSuperior = (compGuia && deGuia.length) || spiritChip
    ? `<div class="panel pj-guia-banner">
        <span>${compGuia && deGuia.length ? tx`Guía · Skills` : tx`Skills`}</span>
        <div class="pj-skills-bar-right">
          ${spiritChip}
          ${compGuia && deGuia.length ? `<span class="guia-cuenta${deGuia.every((sk) => sk.estado === 'igual') ? ' is-todo' : ''}">${deGuia.filter((sk) => sk.estado === 'igual').length} / ${deGuia.length}</span>` : ''}
        </div>
      </div>`
    : '';

  const renderGrupo = (gr: GrupoSkillPersonaje): string => {
    const conIdx = gr.gemas.map((g, i) => ({ g, idx: i + 1 }));
    const activas = conIdx.filter(({ g }) => !g.soporte);
    const soportes = conIdx.filter(({ g }) => g.soporte);
    const cabeza = activas[0] ?? conIdx[0];
    const restoActivas = activas.slice(1);
    const url = cabeza ? urlGema(cabeza.g.nombre, cabeza.g.iconoRuta) : undefined;
    const guiaS = buscarSkillGuia(gr, cabeza?.g);
    const etiquetas: string[] = [];
    if (gr.principal) etiquetas.push(`<span class="tag tag-gold">${tx`Principal`}</span>`);
    if (gr.fullDps) etiquetas.push(`<span class="tag tag-good">Full DPS</span>`);
    if (!gr.activa) etiquetas.push(`<span class="tag">${tx`Desactivada`}</span>`);

    const metaInline: string[] = [];
    if (gr.deEquipo) metaInline.push(tx`Del equipo`);
    if (d.sets > 1 && gr.sets && gr.sets.length > 0 && gr.sets.length < d.sets) {
      metaInline.push(gr.sets.map((n) => tx`Set ${n}`).join(' · '));
    }
    const metaInlineHtml = metaInline.length
      ? `<span class="pj-skill-meta-inline">${esc(metaInline.join(' · '))}</span>`
      : '';
    const matchGuiaHtml = guiaS?.estado === 'igual'
      ? `<span class="pj-skill-match">✓ ${esc(ETIQUETA_SKILL.igual)}</span>`
      : '';

    const botonGema = ({ g, idx }: { g: GemaPersonaje; idx: number }, esCabeza = false): string => {
      const ico = urlGema(g.nombre, g.iconoRuta);
      const colorCls = colorGemaCss(g.color);
      const mostrarMeta = esCabeza || g.nivel !== 1 || Boolean(g.calidad) || Boolean(g.corrupto);
      const metaHtml = mostrarMeta
        ? `<span class="pj-gem-meta num">${esc(metaGema(g))}${g.corrupto ? ' · <span class="c-bad">C</span>' : ''}</span>`
        : '';
      const contenido = `${ico ? `<img src="${esc(ico)}" alt="" loading="lazy" draggable="false">` : `<span class="pj-gem-dot ${colorCls}" aria-hidden="true"></span>`}
        <span class="pj-gem-name ${colorCls}">${esc(g.nombre)}</span>
        ${metaHtml}`;
      const cls = `${esCabeza ? `pj-skill-head-btn ${colorCls}` : `pj-gem-pill ${colorCls}`}${g.activa ? '' : ' is-off'}`;
      if (g.ficha) {
        return `<button type="button" class="${cls}" data-pj-gema="${esc(g.ficha)}" data-pj-gema-nombre="${esc(g.nombre)}" data-pj-gema-color="${g.color ?? ''}" data-pj-gema-efecto="${esc(g.efectoId ?? '')}" data-pj-gema-origen="${esc(g.origen ?? '')}" data-pj-gema-ruta="${esc(g.iconoRuta ?? '')}" data-pj-gema-grupo="${gr.indice}" data-pj-gema-idx="${idx}" data-pj-gema-activa="${g.activa ? '1' : ''}" aria-haspopup="dialog">${contenido}</button>`;
      }
      return `<span class="${cls}">${contenido}</span>`;
    };

    const tituloExtra = gr.etiqueta && gr.etiqueta !== cabeza?.g.nombre ? `<span class="pj-skill-label">${esc(gr.etiqueta)}</span>` : '';
    const dpsTxt = (gr.dps ?? 0) > 0 ? `<div class="pj-skill-dps num${gr.principal ? ' c-gold' : ''}">${entero(gr.dps!)} <span>DPS</span></div>` : '';
    const cambiosGuia = guiaS ? supportsHtml(guiaS, iconoGemaExtra) : '';
    const bloqueGuia = guiaS && (guiaS.estado === 'distinta' || cambiosGuia)
      ? (cambiosGuia
        ? `<details class="pj-skill-guia">
            <summary class="pj-skill-guia-sum">
              <span class="pj-skill-guia-label">${tx`Guía`}: ${esc(ETIQUETA_SKILL[guiaS.estado])}</span>
              ${deltaSkill(guiaS)}
            </summary>
            <ul class="guia-supports">${cambiosGuia}</ul>
          </details>`
        : `<div class="pj-skill-guia-flat">${deltaSkill(guiaS)}</div>`)
      : '';

    return `<article class="panel pj-skill-card${gr.principal ? ' is-main' : ''}${gr.activa ? '' : ' is-disabled'}">
      <div class="pj-skill-top">
        <div class="pj-skill-lead">
          ${cabeza ? botonGema(cabeza, true) : (url ? `<img src="${esc(url)}" alt="">` : '')}
          ${tituloExtra}
          ${etiquetas.length ? `<div class="pj-skill-tags">${etiquetas.join('')}</div>` : ''}
          ${metaInlineHtml}
          ${matchGuiaHtml}
        </div>
        ${dpsTxt}
      </div>
      ${restoActivas.length ? `<div class="pj-gems-row">${restoActivas.map((g) => botonGema(g)).join('')}</div>` : ''}
      ${soportes.length ? `<div class="pj-gems-row">${soportes.map((g) => botonGema(g)).join('')}</div>` : ''}
      ${bloqueGuia}
    </article>`;
  };

  const propias = grupos.filter((gr) => !gr.deEquipo);
  const deEquipo = grupos.filter((gr) => gr.deEquipo);
  const bloquePropias = propias.length ? `<div class="pj-skills-list">${propias.map(renderGrupo).join('')}</div>` : '';
  const bloqueEquipo = deEquipo.length
    ? `<div class="pj-skills-subhead"><span>${tx`Habilidades del equipo y ascendencia`}</span><span class="c-muted num">${deEquipo.length}</span></div>
       <div class="pj-skills-list">${deEquipo.map(renderGrupo).join('')}</div>`
    : '';

  const faltantes = compGuia ? compGuia.skills.filter((sk) => sk.estado === 'falta') : [];
  const bloqueFaltan = faltantes.length
    ? `<section class="panel pj-skills-faltan">
        <div class="panel-title"><span>${tx`Skills que te faltan de la guía`}</span><span class="panel-title-right c-muted num">${faltantes.length}</span></div>
        <ul class="pj-faltan-chips">${faltantes.map((sk) => {
          const url = urlGema(sk.nombre);
          return `<li class="pj-falta-chip"${sk.nota ? ` title="${esc(sk.nota)}"` : ''}>
            <button type="button" class="guia-ver" data-guia-gema="${esc(sk.nombre)}" aria-haspopup="dialog">
              ${url ? `<img src="${esc(url)}" alt="" loading="lazy" draggable="false">` : ''}
              <span>${esc(sk.nombre)}</span>
            </button>
          </li>`;
        }).join('')}</ul>
      </section>`
    : '';

  return `${barraSuperior}${bloquePropias}${bloqueEquipo}${bloqueFaltan}`;
}

/** Subpestaña «Optimizador»: próximos nodos del árbol (1–3 puntos) y gemas de soporte alternativas sin necesidad de guía. */
export function optimizadorHtml(
  res: ResultadoOptimizador | null,
  prioridad: 'equilibrado' | 'dano' | 'defensa',
  principal: string,
  iconoGemaExtra: (nombre: string, rareza: 'Unique' | 'Gem') => string | undefined = () => undefined,
  cargando = false,
  error = '',
): string {
  const prios: Array<['equilibrado' | 'dano' | 'defensa', string]> = [
    ['equilibrado', tx('Equilibrado')],
    ['dano', tx('Daño')],
    ['defensa', tx('Supervivencia')],
  ];
  const barra = `<div class="panel pj-opt-bar">
    <div class="pj-opt-title">
      <strong>${tx`Optimizador automático`}</strong>
      <span class="c-muted">${tx`Calculado con PoB2 sin necesidad de guía`}</span>
    </div>
    <div class="pj-opt-controls">
      <div class="pj-modo-seg" role="group" aria-label="${tx`Prioridad del optimizador`}">
        ${prios.map(([id, etq]) => `<button type="button" class="pj-modo-btn${prioridad === id ? ' is-active' : ''}" data-pj-opt-prio="${id}" aria-pressed="${prioridad === id}">${esc(etq)}</button>`).join('')}
      </div>
      <button type="button" class="aj-ico" data-pj-opt-recalcular title="${tx`Recalcular recomendaciones`}" aria-label="${tx`Recalcular`}">↻</button>
    </div>
  </div>
  <details class="panel pj-opt-ayuda">
    <summary>${tx`Cómo funciona y cómo calcula`}</summary>
    <div class="pj-opt-ayuda-body">
      <div class="pj-opt-ayuda-grid">
        <div>
          <h4>${tx`Qué analiza con PoB2`}</h4>
          <ul>
            <li><strong>${tx`Próximos nodos del árbol (1–3 pts):`}</strong> ${tx`parte de tus nodos asignados, busca notables, piedras angulares y huecos de joya alcanzables en hasta 3 saltos (respetando tu ascendencia) y simula con PoB2 el camino más corto entero hasta cada uno.`}</li>
            <li><strong>${tx`Soportes alternativos:`}</strong> ${tx`toma tu habilidad principal, filtra gemas de soporte compatibles que aún no llevas en ese grupo (al nivel máximo que puedes usar y sin calidad) y mide cuánto aporta añadir cada una.`}</li>
          </ul>
        </div>
        <div>
          <h4>${tx`Cómo puntúa y ordena`}</h4>
          <ul>
            <li><strong>${tx`Equilibrado:`}</strong> ${tx`60 % ganancia de DPS + 40 % ganancia de EHP.`}</li>
            <li><strong>${tx`Daño / Supervivencia:`}</strong> ${tx`prioriza DPS o EHP (100 %) usando la otra métrica (15 %) para desempatar.`}</li>
            <li><strong>${tx`Eficiencia por punto:`}</strong> ${tx`en el árbol la puntuación se divide entre los puntos necesarios (1, 2 o 3), así un buen notable a 1 punto aparece antes que otro parecido a 3.`}</li>
          </ul>
        </div>
      </div>
      <p class="pj-opt-ayuda-nota c-muted">${tx`Los cálculos usan exactamente la habilidad, el enemigo y las condiciones activas en Cálculo (y el selector rápido de Stats). Las gemas de soporte se simulan añadiéndolas al grupo actual y solo reflejan efectos que PoB2 calcula numéricamente; pulsa «Ver en árbol» para centrar cualquier nodo en el mapa antes de gastar puntos.`}</p>
    </div>
  </details>`;

  if (cargando) {
    return `${barra}<div class="panel pj-empty"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`PoB2 está evaluando próximos nodos del árbol y supports alternativos…`}</span></div>`;
  }
  if (error) return `${barra}<div class="trade-error-box">${esc(error)}</div>`;
  if (!res) return barra;

  const pctChip = (etq: string, v: number): string => {
    if (Math.abs(v) < 0.05) return '';
    const cls = v > 0 ? 'c-good' : 'c-bad';
    return `<span class="pj-opt-delta num ${cls}">${etq} ${v > 0 ? '+' : '−'}${decimal(Math.abs(v), 1)}${PCT}</span>`;
  };

  const pasivas = res.pasivas.length
    ? res.pasivas.map((n) => {
        const pts = n.puntos === 1 ? tx`1 punto` : tx`${n.puntos} puntos`;
        const extra = [
          (n.vida ?? 0) >= 5 ? `+${entero(n.vida!)} ${tx('Vida')}` : '',
          (n.es ?? 0) >= 5 ? `+${entero(n.es!)} ES` : '',
        ].filter(Boolean).join(' · ');
        const statsCorto = (n.stats ?? '').split('\n').slice(0, 2).join(' · ');
        return `<li class="pj-opt-item">
          <div class="pj-opt-item-main">
            <div class="pj-opt-item-head">
              <strong>${esc(n.nombre)}</strong>
              <span class="tag">${esc(pts)}</span>
            </div>
            ${statsCorto ? `<div class="pj-opt-stats c-muted">${esc(statsCorto)}</div>` : ''}
            ${extra ? `<div class="pj-opt-extra num c-muted">${esc(extra)}</div>` : ''}
          </div>
          <div class="pj-opt-item-right">
            <div class="pj-opt-deltas">${pctChip('DPS', n.dpsPct)}${pctChip('EHP', n.ehpPct)}</div>
            <button type="button" class="btn-link" data-pj-ver-nodo-nombre="${esc(n.nombre)}">${tx`Ver en árbol`}</button>
          </div>
        </li>`;
      }).join('')
    : `<li class="c-muted">${tx`No se han encontrado nodos notables cercanos que mejoren esta prioridad.`}</li>`;

  const supports = res.supports.length
    ? res.supports.map((s, idx) => {
        const ico = iconoGema(s.nombre, s.iconoRuta) ?? iconoGemaExtra(s.nombre, 'Gem');
        const colorCls = colorGemaCss(s.color);
        const statsCorto = (s.stats ?? '').split('\n').slice(0, 2).join(' · ');
        return `<li class="pj-opt-item is-sup">
          <div class="pj-opt-item-main">
            <button type="button" class="pj-opt-sup-lead pj-opt-sup-btn" data-pj-opt-sup="${idx}" title="${esc(s.stats ?? s.nombre)}">
              ${ico ? `<img src="${esc(ico)}" alt="" loading="lazy" draggable="false">` : `<span class="pj-gem-dot ${colorCls}" aria-hidden="true"></span>`}
              <strong class="${colorCls}">${esc(s.nombre)}</strong>
            </button>
            ${statsCorto ? `<div class="pj-opt-stats c-muted">${esc(statsCorto)}</div>` : ''}
          </div>
          <div class="pj-opt-deltas">${pctChip('DPS', s.dpsPct)}${pctChip('EHP', s.ehpPct)}</div>
        </li>`;
      }).join('')
    : `<li class="c-muted">${tx`No hay supports alternativos compatibles con mejora apreciable.`}</li>`;

  return `${barra}
    <div class="pj-opt-grid">
      <section class="panel pj-opt-col">
        <div class="panel-title"><span>${tx`Próximos nodos del árbol (1–3 pts)`}</span><span class="panel-title-right c-muted num">${res.pasivas.length}</span></div>
        <ul class="pj-opt-list">${pasivas}</ul>
      </section>
      <section class="panel pj-opt-col">
        <div class="panel-title"><span>${principal ? tx`Soportes para ${principal}` : tx`Soportes alternativos`}</span><span class="panel-title-right c-muted num">${res.supports.length}</span></div>
        <ul class="pj-opt-list">${supports}</ul>
      </section>
    </div>`;
}

/** Resumen de pasivas asignadas debajo del mapa del árbol (cuando no hay guía activa). */
export function pasivasResumenHtml(d: DatosPersonaje, filtro = ''): string {
  const pasivas = d.pasivas ?? [];
  const q = filtro.trim().toLowerCase();
  const coincide = (p: Pasiva) => !q || p.nombre.toLowerCase().includes(q) || (p.stats ?? '').toLowerCase().includes(q);
  const claves = pasivas.filter((p) => p.tipo === 'clave' && coincide(p));
  const ascendencia = pasivas.filter((p) => p.tipo === 'ascendencia' && coincide(p));
  const notables = pasivas.filter((p) => p.tipo === 'notable' && coincide(p)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const joyas = pasivas.filter((p) => p.tipo === 'joya' && coincide(p));

  const lista = (titulo: string, items: Pasiva[], abierto: boolean): string => {
    if (!items.length) return '';
    return `<details class="pj-pasiva-grupo"${abierto || q ? ' open' : ''}>
      <summary>${esc(titulo)} <strong class="num">${items.length}</strong></summary>
      <ul>${items.map((p) => {
        const ico = iconoPasiva(p.icono);
        const set = p.set ? ` <span class="c-muted">(${tx`set ${p.set}`})</span>` : '';
        return `<li><button type="button" class="pj-pasiva-btn" data-pj-nodo="${esc(p.id)}" title="${esc(p.stats ?? '')}">
          <span class="guia-ico is-redondo">${ico ? `<img src="${esc(ico)}" alt="" loading="lazy" draggable="false">` : ''}</span>
          <span>${esc(p.nombre)}${set}</span>
        </button></li>`;
      }).join('')}</ul>
    </details>`;
  };

  const bloques = [
    lista(tx('Piedras angulares'), claves, true),
    lista(tx('Ascendencia'), ascendencia, true),
    lista(tx('Notables'), notables, !claves.length && !ascendencia.length),
    lista(tx('Huecos de joyas'), joyas, false),
  ].filter(Boolean).join('');

  return bloques || `<p class="c-muted">${q ? tx('Ninguna pasiva coincide con esa búsqueda.') : tx('Sin pasivas notables asignadas.')}</p>`;
}

/** Resumen de progreso de la pestaña «Guía» (3 tarjetas clicables a Árbol / Skills / Equipo). */
export function resumenGuiaHtml(c: ComparacionGuia, guia?: Guia): string {
  const deGuiaSkills = c.skills.filter((s) => s.estado !== 'sobra');
  const skIguales = deGuiaSkills.filter((s) => s.estado === 'igual').length;
  const unicos = c.equipo.filter((p) => p.unico);
  const mods = c.equipo.flatMap((p) => p.mods);
  const eqIguales = unicos.filter((p) => p.tengo).length + mods.filter((m) => m.estado === 'igual').length;
  const eqTotal = unicos.length + mods.length;

  const tarjeta = (tab: string, titulo: string, ok: number, total: number, accion: string): string =>
    `<button type="button" class="pj-guia-kpi" data-pj-ir-tab="${tab}" title="${esc(accion)}">
      <span class="pj-guia-kpi-title">${esc(titulo)}</span>
      <strong class="num${total > 0 && ok === total ? ' c-good' : ''}">${total ? `${ok} / ${total}` : '—'}</strong>
    </button>`;

  const badge = guia?.tipo === 'pob'
    ? `<span class="tag tag-gold">${tx`Personaje PoB2`}</span>`
    : guia?.importada
      ? `<span class="tag">${tx`Importada`}</span>`
      : '';
  const detalle = guia?.subtitulo
    ? `<span class="c-muted"> · ${esc(guia.subtitulo)}</span>`
    : guia?.autor
      ? `<span class="c-muted"> · ${tx`Guía de ${guia.autor}`}</span>`
      : '';

  return `<div class="panel pj-guia-resumen">
    <div class="pj-guia-resumen-head">
      <div class="pj-guia-resumen-title">
        <strong>${esc(guia?.nombre ?? tx('Guía'))}</strong>
        ${badge}
        ${detalle}
      </div>
    </div>
    <div class="pj-guia-kpis">
      ${tarjeta('arbol', tx('Pasivas'), c.pasivas.iguales, c.pasivas.total, tx('Ver en Árbol'))}
      ${tarjeta('skills', 'Skills', skIguales, deGuiaSkills.length, tx('Ver en Skills'))}
      ${tarjeta('equipo', tx('Equipo'), eqIguales, eqTotal, tx('Ver en Equipo'))}
    </div>
  </div>`;
}

export function nodosArbolPersonaje(d: DatosPersonaje): NodoMapa[] {
  return (d.pasivas ?? [])
    .filter((p) => p.nodo !== undefined)
    .map((p) => ({ ...p, nodo: p.nodo!, estado: p.set ? 'set' : 'igual' }));
}

const ESTADO_NODO_GUIA: Record<NodoMapa['estado'], string> = {
  igual: tx('La tienes'),
  falta: tx('Te falta'),
  sobra: tx('Te sobra'),
  set: tx('En otro set de armas'),
};

export interface ControladorPersonaje {
  actualizar: (forzar?: boolean) => Promise<void>;
  refrescarCabecera: () => void;
  setSubtab: (tab: string) => void;
  marcarHueco: (hueco: string) => void;
  mostrarComparacion: (comp: ComparacionStats | null) => void;
  agregarAlCarrito: (entrada: Omit<CandidatoCarrito, 'id' | 'huella' | 'agregadoEn'>) => boolean;
  refrescarIconos: () => void;
}

export function crearPersonaje(
  cabeceraEl: HTMLElement,
  statsEl: HTMLElement,
  equipoEl: HTMLElement,
  skillsEl: HTMLElement,
  arbolEl: HTMLElement,
  guiaEl: HTMLElement,
  op: OpcionesPersonaje,
): ControladorPersonaje {
  let datos: DatosPersonaje | null = null;
  let tabActual = 'equipo';
  let setActivo = 1;
  let huecoSeleccionado = '';
  let comparacionActual: ComparacionStats | null = null;
  let seq = 0;
  let claveLeida = '';
  let filtroArbol = '';
  let mapaArbol: ReturnType<typeof crearMapaArbol> | null = null;
  let modoEquipo: 'doll' | 'lista' = 'doll';
  const statsPins = new Set<string>();
  const statsPlegados = new Set<string>();
  try {
    if (localStorage.getItem(CLAVE_MODO_EQUIPO) === 'lista') modoEquipo = 'lista';
    for (const k of JSON.parse(localStorage.getItem(CLAVE_STATS_PINS) ?? '[]') as string[]) statsPins.add(k);
    for (const k of JSON.parse(localStorage.getItem(CLAVE_STATS_PLEGADOS) ?? '[]') as string[]) statsPlegados.add(k);
  } catch { /* sin almacenamiento */ }

  let impactoEquipo: ImpactoEquipoPersonaje | null = null;
  let claveImpacto = '';
  let seqImpacto = 0;
  let prioOpt: 'equilibrado' | 'dano' | 'defensa' = 'equilibrado';
  let resultadoOpt: ResultadoOptimizador | null = null;
  let claveOpt = '';
  let cargandoOpt = false;
  let errorOpt = '';
  let seqOpt = 0;

  // Estado transversal de la guía activa
  let guiasLista: Guia[] = [];
  let guiaElegida = '';
  try { guiaElegida = localStorage.getItem(CLAVE_GUIA) ?? ''; } catch { /* sin almacenamiento */ }
  let seqGuias = 0;
  let seqCompGuia = 0;
  let guiaActual: { r: RespuestaGuia; c: ComparacionGuia } | null = null;
  let errorGuia = '';
  let cargandoGuia = false;
  let claveGuiaPintada = '';
  const montadasGuia = new Map<number, FichaItem>();
  const desmarcadasGuia = new Map<number, Set<string>>();
  /** Pieza de la guía elegida en su inventario (posición en `equipo`); -1, ninguna. */
  let piezaGuiaSel = -1;
  let setGuia = 1;
  let modoGuia: 'doll' | 'lista' = 'doll';
  try { if (localStorage.getItem(CLAVE_MODO_GUIA) === 'lista') modoGuia = 'lista'; } catch { /* sin almacenamiento */ }
  const abiertosArbolGuia = new Set(['p-faltan']);

  const raizVista = cabeceraEl.closest<HTMLElement>('.view-section') ?? cabeceraEl;
  const optimizadorEl = raizVista.querySelector<HTMLElement>('#personaje-optimizador');
  const herramientasColEl = raizVista.querySelector<HTMLElement>('#personaje-herramientas-col');
  const mejoraModalEl = raizVista.querySelector<HTMLElement>('#pj-mejora-modal');
  const mejoraModalCerrarBtn = raizVista.querySelector<HTMLButtonElement>('#pj-mejora-modal-cerrar');
  const ficha = crearFicha(raizVista);

  cabeceraEl.innerHTML = `<div class="panel char-banner pj-header">
      <div class="char-arte" data-pj="arte" aria-hidden="true"></div>
      <div class="char-identity pj-header-main">
        <div class="char-avatar">
          <div class="char-emblem" data-pj="avatar" aria-hidden="true">
            <svg viewBox="0 0 44 44">
              <polygon points="22,3 41,22 22,41 3,22" fill="rgba(110,85,50,0.14)" stroke="#A88754" stroke-width="1.4"/>
              <polygon points="22,8 36,22 22,36 8,22" fill="none" stroke="#6E5532" stroke-width="1"/>
              <text data-pj="iniciales" x="22" y="26" text-anchor="middle" fill="#EDE2CC" style="font-family: var(--font-display)" font-size="13" font-weight="700" letter-spacing="1">PJ</text>
            </svg>
          </div>
          <div class="char-nivel num" data-pj="nivel" hidden></div>
        </div>
        <div class="pj-identity">
          <div class="char-name-row">
            <h1 class="char-name" id="heading-personaje" data-pj="nombre">${tx`Personaje`}</h1>
          </div>
          <div class="char-clase" data-pj="clase" hidden></div>
          <div class="char-meta" data-pj="meta" hidden></div>
          <div class="pj-sub c-muted" data-pj="sub" hidden></div>
        </div>
      </div>
      <div class="pj-header-actions">
        <div class="pj-field pj-lo-wrap" data-pj="loadout-wrap" hidden>
          <span class="pj-field-label">${tx`Loadout`}</span>
          <button type="button" class="pj-lo-trigger" data-pj="loadout-trigger" aria-haspopup="menu" aria-expanded="false">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="12 2 2 7 12 12 22 7 12 2"/>
              <polyline points="2 17 12 22 22 17"/>
              <polyline points="2 12 12 17 22 12"/>
            </svg>
            <span data-pj="loadout-label">Default</span>
            <span class="pj-lo-caret" aria-hidden="true">▾</span>
          </button>
        </div>
        <div class="pj-field pj-lo-wrap" data-pj="build-wrap">
          <span class="pj-field-label">${tx`Build`}</span>
          <div class="pj-field-row">
            <button type="button" class="pj-lo-trigger pj-build-trigger" data-pj="build-trigger" aria-haspopup="menu" aria-expanded="false">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
              <span class="pj-guia-label" data-pj="build-label">${tx`Importar personaje`}</span>
              <span class="pj-lo-caret" aria-hidden="true">▾</span>
            </button>
            <button type="button" class="aj-ico" data-pj="releer" title="${tx`Volver a leer PoB2 y la build`}" aria-label="${tx`Actualizar build`}" hidden><span aria-hidden="true">↻</span></button>
          </div>
        </div>
        <span class="pj-header-sep" data-pj="guia-sep" aria-hidden="true" hidden></span>
        <div class="pj-field pj-lo-wrap" data-pj="guia-wrap" hidden>
          <span class="pj-field-label">${tx`Guía`}</span>
          <button type="button" class="pj-lo-trigger pj-guia-trigger" data-pj="guia-trigger" aria-haspopup="menu" aria-expanded="false">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
            </svg>
            <span class="pj-guia-label" data-pj="guia-label">${tx`Sin guía`}</span>
            <span class="pj-lo-caret" aria-hidden="true">▾</span>
          </button>
        </div>
      </div>
    </div>
    <div class="pj-lo-menu" data-pj="build-menu" role="menu" hidden>
      <div class="pj-lo-menu-head c-muted">${tx`Builds`}</div>
      <div class="pj-lo-menu-list" data-pj="build-menu-list"></div>
      <div class="pj-lo-menu-sep"></div>
      <button type="button" class="pj-lo-menu-manage" data-pj="build-manage" role="menuitem">
        <span aria-hidden="true">⚙</span> ${tx`Gestionar builds`}
      </button>
    </div>
    <div class="pj-lo-backdrop" data-pj="build-modal" hidden>
      <div class="panel pj-lo-modal" role="dialog" aria-modal="true" aria-labelledby="pj-build-modal-title">
        <div class="pj-lo-modal-head">
          <h2 id="pj-build-modal-title">${tx`Builds`}</h2>
          <div class="pj-guia-modal-head-actions">
            <button type="button" class="aj-ico" data-pj="build-modal-refrescar" title="${tx`Volver a leer PoB2 y la build`}" aria-label="${tx`Actualizar build`}"><span aria-hidden="true">↻</span></button>
            <button type="button" class="btn-icon-clear" data-pj="build-modal-cerrar" aria-label="${tx`Cerrar`}">×</button>
          </div>
        </div>
        <div class="pj-lo-modal-body">
          <table class="poe-table pj-lo-table">
            <thead>
              <tr>
                <th>${tx`Nombre`}</th>
                <th>${tx`Origen`}</th>
                <th class="ta-r">${tx`Acciones`}</th>
              </tr>
            </thead>
            <tbody data-pj="build-tbody"></tbody>
          </table>
          <form class="pj-guia-modal-import" data-pj="build-modal-form">
            <div class="pj-import-fields">
              <input type="text" data-pj="build-modal-codigo" placeholder="${tx`Pega código de PoB2 / poe.ninja o enlace de pobb.in / pastebin.com`}" autocomplete="off" spellcheck="false" aria-label="${tx`Código o enlace de la build`}">
              <input type="text" data-pj="build-modal-nombre" maxlength="60" placeholder="${tx`Nombre (opcional)`}" autocomplete="off" spellcheck="false" aria-label="${tx`Nombre de la build`}">
              <button type="submit" class="btn-primary" data-pj="build-modal-import-btn">${tx`Guardar personaje`}</button>
            </div>
            <div class="pj-guia-modal-import-foot">
              <label class="pj-import-check" data-pj="build-modal-mantener-wrap">
                <input type="checkbox" data-pj="build-modal-mantener" checked>
                <span>${tx`Mantener mi Cálculo (habilidad, enemigo y condiciones de la build actual)`}</span>
              </label>
              <span class="c-muted" data-pj="build-modal-estado" role="status"></span>
            </div>
          </form>
        </div>
      </div>
    </div>
    <div class="pj-lo-menu" data-pj="loadout-menu" role="menu" hidden>
      <div class="pj-lo-menu-head c-muted">${tx`Loadouts`}</div>
      <div class="pj-lo-menu-list" data-pj="loadout-menu-list"></div>
      <div class="pj-lo-menu-sep"></div>
      <button type="button" class="pj-lo-menu-manage" data-pj="loadout-manage" role="menuitem">
        <span aria-hidden="true">⚙</span> ${tx`Gestionar loadouts`}
      </button>
    </div>
    <div class="pj-lo-backdrop" data-pj="loadout-modal" hidden>
      <div class="panel pj-lo-modal" role="dialog" aria-modal="true" aria-labelledby="pj-lo-modal-title">
        <div class="pj-lo-modal-head">
          <h2 id="pj-lo-modal-title">${tx`Loadouts`}</h2>
          <button type="button" class="btn-icon-clear" data-pj="loadout-modal-cerrar" aria-label="${tx`Cerrar`}">×</button>
        </div>
        <div class="pj-lo-modal-body">
          <table class="poe-table pj-lo-table">
            <thead>
              <tr>
                <th>${tx`Nombre`}</th>
                <th>${tx`Árbol`}</th>
                <th>${tx`Equipo`}</th>
                <th>${tx`Skills`}</th>
                <th class="ta-r">${tx`Acciones`}</th>
              </tr>
            </thead>
            <tbody data-pj="loadout-tbody"></tbody>
          </table>
          <div class="pj-lo-modal-foot">
            <button type="button" class="btn-primary" data-pj="loadout-nuevo-btn">+ ${tx`Nuevo loadout`}</button>
          </div>
        </div>
      </div>
    </div>
    <div class="pj-lo-menu" data-pj="guia-menu" role="menu" hidden>
      <div class="pj-lo-menu-head c-muted">${tx`Guías`}</div>
      <div class="pj-lo-menu-list" data-pj="guia-menu-list"></div>
      <div class="pj-lo-menu-sep"></div>
      <button type="button" class="pj-lo-menu-manage" data-pj="guia-manage" role="menuitem">
        <span aria-hidden="true">⚙</span> ${tx`Gestionar guías`}
      </button>
    </div>
    <div class="pj-lo-backdrop" data-pj="guia-modal" hidden>
      <div class="panel pj-lo-modal" role="dialog" aria-modal="true" aria-labelledby="pj-guia-modal-title">
        <div class="pj-lo-modal-head">
          <h2 id="pj-guia-modal-title">${tx`Guías`}</h2>
          <div class="pj-guia-modal-head-actions">
            <button type="button" class="aj-ico" data-pj="guia-modal-refrescar" title="${tx`Actualizar lista`}" aria-label="${tx`Actualizar lista`}"><span aria-hidden="true">↻</span></button>
            <button type="button" class="btn-icon-clear" data-pj="guia-modal-cerrar" aria-label="${tx`Cerrar`}">×</button>
          </div>
        </div>
        <div class="pj-lo-modal-body">
          <table class="poe-table pj-lo-table">
            <thead>
              <tr>
                <th>${tx`Nombre`}</th>
                <th>${tx`Tipo`}</th>
                <th class="ta-r">${tx`Acciones`}</th>
              </tr>
            </thead>
            <tbody data-pj="guia-tbody"></tbody>
          </table>
          <form class="pj-guia-modal-import" data-pj="guia-modal-form">
            <div class="pj-import-fields">
              <input type="text" data-pj="guia-modal-codigo" placeholder="${tx`Pega código de PoB2 / poe.ninja o enlace de pobb.in / pastebin.com`}" autocomplete="off" spellcheck="false" aria-label="${tx`Código o enlace de la guía`}">
              <input type="text" data-pj="guia-modal-nombre" maxlength="60" placeholder="${tx`Nombre (opcional)`}" autocomplete="off" spellcheck="false" aria-label="${tx`Nombre de la guía`}">
              <button type="submit" class="btn-primary" data-pj="guia-modal-import-btn">${tx`Importar guía`}</button>
            </div>
            <div class="pj-guia-modal-import-foot">
              <button type="button" data-pj="guia-modal-archivo-btn">${tx`Elegir archivo .build`}</button>
              <input type="file" data-pj="guia-modal-archivo" accept=".build" hidden>
              <span class="c-muted" data-pj="guia-modal-estado" role="status"></span>
            </div>
          </form>
        </div>
      </div>
    </div>`;

  const bannerEl = cabeceraEl.querySelector<HTMLElement>('.pj-header')!;
  const arteEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="arte"]')!;
  const avatarEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="avatar"]')!;
  const inicialesEl = cabeceraEl.querySelector<SVGTextElement>('[data-pj="iniciales"]')!;
  const nombreEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="nombre"]')!;
  const nivelEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="nivel"]')!;
  const claseEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="clase"]')!;
  const metaEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="meta"]')!;
  const subEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="sub"]')!;
  const buildWrapEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="build-wrap"]')!;
  const buildTriggerBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="build-trigger"]')!;
  const buildLabelEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="build-label"]')!;
  const buildMenuEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="build-menu"]')!;
  const buildMenuListEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="build-menu-list"]')!;
  const buildManageBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="build-manage"]')!;
  const buildModalEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="build-modal"]')!;
  const buildModalCerrarBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="build-modal-cerrar"]')!;
  const buildModalRefrescarBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="build-modal-refrescar"]')!;
  const buildTbodyEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="build-tbody"]')!;
  const buildModalForm = cabeceraEl.querySelector<HTMLFormElement>('[data-pj="build-modal-form"]')!;
  const buildModalCodigo = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="build-modal-codigo"]')!;
  const buildModalNombre = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="build-modal-nombre"]')!;
  const buildModalMantenerWrap = cabeceraEl.querySelector<HTMLElement>('[data-pj="build-modal-mantener-wrap"]')!;
  const buildModalMantener = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="build-modal-mantener"]')!;
  const buildModalImportBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="build-modal-import-btn"]')!;
  const buildModalEstado = cabeceraEl.querySelector<HTMLElement>('[data-pj="build-modal-estado"]')!;
  const releerBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="releer"]')!;
  const guiaSepEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="guia-sep"]')!;
  const loadoutWrapEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="loadout-wrap"]')!;
  const loadoutTriggerBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="loadout-trigger"]')!;
  const loadoutLabelEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="loadout-label"]')!;
  const loadoutMenuEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="loadout-menu"]')!;
  const loadoutMenuListEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="loadout-menu-list"]')!;
  const loadoutManageBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="loadout-manage"]')!;
  const loadoutModalEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="loadout-modal"]')!;
  const loadoutModalCerrarBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="loadout-modal-cerrar"]')!;
  const loadoutTbodyEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="loadout-tbody"]')!;
  const loadoutNuevoBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="loadout-nuevo-btn"]')!;
  const guiaWrapEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="guia-wrap"]')!;
  const guiaTriggerBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="guia-trigger"]')!;
  const guiaLabelEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="guia-label"]')!;
  const guiaMenuEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="guia-menu"]')!;
  const guiaMenuListEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="guia-menu-list"]')!;
  const guiaManageBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="guia-manage"]')!;
  const guiaModalEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="guia-modal"]')!;
  const guiaModalCerrarBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="guia-modal-cerrar"]')!;
  const guiaModalRefrescarBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="guia-modal-refrescar"]')!;
  const guiaTbodyEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="guia-tbody"]')!;
  const guiaModalForm = cabeceraEl.querySelector<HTMLFormElement>('[data-pj="guia-modal-form"]')!;
  const guiaModalCodigo = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="guia-modal-codigo"]')!;
  const guiaModalNombre = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="guia-modal-nombre"]')!;
  const guiaModalImportBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="guia-modal-import-btn"]')!;
  const guiaModalArchivoBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="guia-modal-archivo-btn"]')!;
  const guiaModalArchivo = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="guia-modal-archivo"]')!;
  const guiaModalEstado = cabeceraEl.querySelector<HTMLElement>('[data-pj="guia-modal-estado"]')!;

  const visible = () => raizVista.classList.contains('is-visible');
  const iconoItem = (f: FichaItem): string | undefined => {
    const esUnico = f.rareza?.toUpperCase() === 'UNIQUE' || f.rareza?.toUpperCase() === 'RELIC';
    return (esUnico && f.nombre && op.icono(f.nombre, 'Unique')) || iconoBase(f.base, f.nombre);
  };
  const urlGema = (nombre: string, rutaLocal?: string): string | undefined => iconoGema(nombre, rutaLocal) ?? op.icono(nombre, 'Gem');
  alCargarIconosGemasLocales(() => {
    if (datos && visible()) {
      pintarSkills();
      pintarOptimizador();
    }
  });

  function cerrarMenuGuia(): void {
    guiaMenuEl.hidden = true;
    guiaTriggerBtn.setAttribute('aria-expanded', 'false');
  }

  function posicionarMenuGuia(): void {
    const r = guiaTriggerBtn.getBoundingClientRect();
    guiaMenuEl.style.top = `${Math.round(r.bottom + 4)}px`;
    guiaMenuEl.style.left = `${Math.round(r.left)}px`;
  }

  function pintarSelectorGuia(): void {
    const est = op.estadoBuilds();
    if (!est.instalado || !est.buildActiva) {
      guiaWrapEl.hidden = true;
      guiaSepEl.hidden = true;
      return;
    }
    guiaWrapEl.hidden = false;
    guiaSepEl.hidden = false;
    const activa = guiasLista.find((g) => g.archivo === guiaElegida);
    guiaLabelEl.textContent = activa ? activa.nombre : tx('Sin guía');
    guiaTriggerBtn.title = activa ? activa.nombre : tx('Comparar tu personaje con una guía');

    const itemsMenu = [
      `<button type="button" class="pj-lo-menu-item${!activa ? ' is-active' : ''}" data-pj-guia-activar="" role="menuitemradio" aria-checked="${!activa}">
        <span class="pj-lo-check" aria-hidden="true">${!activa ? '✓' : ''}</span>
        <span>${tx`Sin guía`}</span>
      </button>`,
      ...guiasLista.map((g) => {
        const esActiva = g.archivo === guiaElegida;
        return `<button type="button" class="pj-lo-menu-item${esActiva ? ' is-active' : ''}" data-pj-guia-activar="${esc(g.archivo)}" role="menuitemradio" aria-checked="${esActiva}">
          <span class="pj-lo-check" aria-hidden="true">${esActiva ? '✓' : ''}</span>
          <span>${esc(g.nombre)}</span>
        </button>`;
      }),
    ];
    guiaMenuListEl.innerHTML = itemsMenu.join('');

    if (!guiasLista.length) {
      guiaTbodyEl.innerHTML = `<tr><td colspan="3" class="c-muted ta-c">${tx`Aún no tienes guías. Importa un código de PoB2, enlace o archivo .build abajo.`}</td></tr>`;
    } else {
      guiaTbodyEl.innerHTML = guiasLista
        .map((g) => {
          const esActiva = g.archivo === guiaElegida;
          const tipoTxt = g.tipo === 'pob' ? 'PoB2' : tx('Planificador');
          return `<tr class="${esActiva ? 'is-active' : ''}">
            <td>
              <button type="button" class="pj-lo-name-btn" data-pj-guia-activar="${esc(g.archivo)}">
                <span class="pj-lo-dot${esActiva ? ' is-active' : ''}" aria-hidden="true">${esActiva ? '✓' : ''}</span>
                <span><strong>${esc(g.nombre)}</strong>${g.subtitulo ? ` <span class="c-muted pj-guia-sub">${esc(g.subtitulo)}</span>` : ''}</span>
              </button>
            </td>
            <td class="c-muted">${esc(tipoTxt)}</td>
            <td class="ta-r pj-lo-actions">
              ${esActiva ? `<button type="button" class="aj-ico" data-pj-guia-actualizar="${esc(g.archivo)}" title="${tx`Actualizar`}" aria-label="${tx`Actualizar`}"><span aria-hidden="true">↻</span></button>` : ''}
              ${g.importada && op.borrarGuia
                ? `<button type="button" class="btn-link c-bad" data-pj-guia-borrar="${esc(g.archivo)}">${tx`Borrar`}</button>`
                : `<span class="c-muted pj-lo-only">${tx`Del juego`}</span>`}
            </td>
          </tr>`;
        })
        .join('');
    }
    guiaModalForm.hidden = !op.importarGuiaCodigo && !op.importarGuia;
    guiaModalArchivoBtn.hidden = !op.importarGuia;
  }

  guiaTriggerBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const abrir = guiaMenuEl.hidden;
    if (abrir) {
      cerrarMenuLoadout();
      cerrarMenuBuild();
      posicionarMenuGuia();
      guiaMenuEl.hidden = false;
      guiaTriggerBtn.setAttribute('aria-expanded', 'true');
    } else {
      cerrarMenuGuia();
    }
  });

  document.addEventListener('click', (ev) => {
    const nodo = ev.target as Node;
    if (!guiaMenuEl.hidden && !guiaWrapEl.contains(nodo) && !guiaMenuEl.contains(nodo)) {
      cerrarMenuGuia();
    }
  });
  window.addEventListener('resize', cerrarMenuGuia);
  window.addEventListener('scroll', cerrarMenuGuia, true);

  guiaMenuListEl.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-pj-guia-activar]');
    if (!btn) return;
    cerrarMenuGuia();
    seleccionarGuia(btn.dataset.pjGuiaActivar ?? '');
  });

  guiaManageBtn.addEventListener('click', () => {
    cerrarMenuGuia();
    guiaModalEstado.textContent = '';
    pintarSelectorGuia();
    guiaModalEl.hidden = false;
  });

  guiaModalCerrarBtn.addEventListener('click', () => {
    guiaModalEl.hidden = true;
  });

  guiaModalEl.addEventListener('click', (ev) => {
    if (ev.target === guiaModalEl) guiaModalEl.hidden = true;
  });

  guiaModalRefrescarBtn.addEventListener('click', async () => {
    guiaModalEstado.textContent = tx('Actualizando guías…');
    try {
      guiasLista = (await op.guias()) ?? [];
      pintarSelectorGuia();
      if (guiaElegida) seleccionarGuia(guiaElegida);
      guiaModalEstado.textContent = tx('Lista actualizada.');
    } catch (e) {
      guiaModalEstado.textContent = String(e);
    }
  });

  guiaTbodyEl.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement | null;
    if (!t) return;
    const activar = t.closest<HTMLElement>('[data-pj-guia-activar]');
    if (activar) {
      seleccionarGuia(activar.dataset.pjGuiaActivar ?? '');
      pintarSelectorGuia();
      return;
    }
    const act = t.closest<HTMLElement>('[data-pj-guia-actualizar]')?.dataset.pjGuiaActualizar;
    if (act) {
      guiaActual = null;
      seleccionarGuia(act);
      guiaModalEstado.textContent = tx('Comparación actualizada.');
      return;
    }
    const bor = t.closest<HTMLButtonElement>('[data-pj-guia-borrar]');
    if (bor && op.borrarGuia) {
      const archivo = bor.dataset.pjGuiaBorrar!;
      bor.disabled = true;
      void op.borrarGuia(archivo).then(() => {
        guiasLista = guiasLista.filter((g) => g.archivo !== archivo);
        if (guiaElegida === archivo) {
          seleccionarGuia('');
        }
        pintarSelectorGuia();
      });
    }
  });

  guiaModalForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const codigo = guiaModalCodigo.value.trim();
    if (!codigo || !op.importarGuiaCodigo) return;
    guiaModalImportBtn.disabled = true;
    guiaModalEstado.textContent = tx('Importando guía…');
    try {
      const nueva = await op.importarGuiaCodigo(guiaModalNombre.value.trim(), codigo);
      guiasLista = [nueva, ...guiasLista.filter((g) => g.archivo !== nueva.archivo)];
      guiaModalCodigo.value = '';
      guiaModalNombre.value = '';
      seleccionarGuia(nueva.archivo);
      pintarSelectorGuia();
      guiaModalEstado.textContent = tx('Guía importada.');
    } catch (e) {
      guiaModalEstado.textContent = String(e);
    } finally {
      guiaModalImportBtn.disabled = false;
    }
  });

  guiaModalArchivoBtn.addEventListener('click', () => guiaModalArchivo.click());
  guiaModalArchivo.addEventListener('change', async () => {
    const archivo = guiaModalArchivo.files?.[0];
    guiaModalArchivo.value = '';
    if (!archivo || !op.importarGuia) return;
    guiaModalEstado.textContent = tx('Importando guía…');
    try {
      const nueva = await op.importarGuia(await archivo.text(), archivo.name);
      guiasLista = [nueva, ...guiasLista.filter((g) => g.archivo !== nueva.archivo)];
      seleccionarGuia(nueva.archivo);
      pintarSelectorGuia();
      guiaModalEstado.textContent = tx('Guía importada.');
    } catch (e) {
      guiaModalEstado.textContent = String(e);
    }
  });

  function pintarCabecera(): void {
    const est = op.estadoBuilds();
    const actual = est.builds.find((b) => b.ruta === est.buildActiva);
    const info = datos?.build ?? est.infoBuild ?? undefined;
    const clase = info?.ascendencia && info.ascendencia !== 'None' ? info.ascendencia : (info?.clase ?? '');
    const retratos = retratosClase as Record<string, (string | number)[]>;
    const nombreArte = (info?.ascendencia && retratos[info.ascendencia] ? info.ascendencia : '')
      || (info?.clase && retratos[info.clase] ? info.clase : '');
    const celda = nombreArte ? retratos[nombreArte] : undefined;
    const urlRetrato = celda ? urlArte(`background-${String(celda[0])}`) : undefined;

    const nombreBuild = actual?.nombre || info?.nombre || '';
    const nombre = nombreBuild || tx('Personaje');
    inicialesEl.textContent = nombre.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || 'PJ';

    bannerEl.classList.toggle('con-arte-clase', Boolean(urlRetrato));
    if (celda && urlRetrato) {
      const [, x, y, lado, ancho, alto, caraX = 0.48, caraY = 0.29] = celda as [string, number, number, number, number, number, number?, number?];
      // Fondo difuminado de ascendencia (misma fórmula que Inicio).
      arteEl.style.backgroundImage = `url("${urlRetrato}")`;
      arteEl.style.setProperty('--arte-ancho', String(ancho / lado));
      arteEl.style.setProperty('--arte-alto', String(alto / lado));
      arteEl.style.setProperty('--arte-x', String(x / lado));
      arteEl.style.setProperty('--arte-cara', String(y / lado + caraY));
      // Avatar circular compacto con retrato centrado en la cara (50px).
      const px = avatarEl.clientWidth || 50;
      const zoom = 0.18;
      const k = px / (lado * zoom);
      const ox = x + lado * (caraX - zoom / 2);
      const oy = y + lado * (caraY - zoom * 0.4);
      avatarEl.style.backgroundImage = `url("${urlRetrato}")`;
      avatarEl.style.backgroundSize = `${ancho * k}px ${alto * k}px`;
      avatarEl.style.backgroundPosition = `${-ox * k}px ${-oy * k}px`;
      avatarEl.classList.add('con-retrato');
      avatarEl.title = nombreArte;
    } else {
      arteEl.style.removeProperty('background-image');
      avatarEl.style.removeProperty('background-image');
      avatarEl.style.removeProperty('background-size');
      avatarEl.style.removeProperty('background-position');
      avatarEl.classList.remove('con-retrato');
      avatarEl.removeAttribute('title');
    }

    nombreEl.textContent = nombre;
    if (info?.nivel) {
      nivelEl.textContent = String(info.nivel);
      nivelEl.title = tx`Nivel ${info.nivel}`;
      nivelEl.hidden = false;
    } else {
      nivelEl.textContent = '';
      nivelEl.removeAttribute('title');
      nivelEl.hidden = true;
    }
    if (clase) {
      claseEl.textContent = clase;
      claseEl.hidden = false;
    } else {
      claseEl.hidden = true;
    }

    const aviso = !est.instalado
      ? tx('Sin PoB2 instalado: instala o descarga el motor en Ajustes › Builds')
      : !est.buildActiva
        ? tx('Importa un código de PoB2 / poe.ninja o un enlace de pobb.in / pastebin.com')
        : '';
    subEl.textContent = aviso;
    subEl.hidden = !aviso;

    const columnas: string[] = [];
    if (est.liga) columnas.push(`<span>${tx`Liga`} <strong>${esc(est.liga)}</strong></span>`);
    const habilidad = datos?.fullDps ? 'Full DPS' : (datos?.principal || info?.habilidad || '');
    if (habilidad) columnas.push(`<span>${tx`Habilidad`} <strong>${esc(habilidad)}</strong></span>`);
    const enemigo = nombreEnemigo(info?.enemigo);
    if (enemigo) columnas.push(`<span>${tx`Enemigo`} <strong>${esc(enemigo)}</strong></span>`);
    metaEl.innerHTML = columnas.join('');
    metaEl.hidden = columnas.length === 0;

    pintarSelectorBuilds();
    releerBtn.hidden = !est.instalado || !est.buildActiva;
    pintarSelectorGuia();
  }

  function cerrarMenuBuild(): void {
    buildMenuEl.hidden = true;
    buildTriggerBtn.setAttribute('aria-expanded', 'false');
  }

  function posicionarMenuBuild(): void {
    const r = buildTriggerBtn.getBoundingClientRect();
    buildMenuEl.style.top = `${Math.round(r.bottom + 4)}px`;
    buildMenuEl.style.left = `${Math.round(r.left)}px`;
  }

  function pintarSelectorBuilds(): void {
    const est = op.estadoBuilds();
    const actual = est.builds.find((b) => b.ruta === est.buildActiva);
    buildLabelEl.textContent = actual ? actual.nombre : tx('Importar personaje');
    buildTriggerBtn.title = actual ? actual.nombre : tx('Importar tu personaje desde PoB2, poe.ninja, pobb.in o pastebin.com');
    buildModalMantenerWrap.hidden = !est.buildActiva;

    if (!est.builds.length) {
      buildMenuListEl.innerHTML = `<div class="pj-lo-menu-head c-muted">${tx`Sin builds guardadas`}</div>`;
      buildTbodyEl.innerHTML = `<tr><td colspan="3" class="c-muted ta-c">${tx`Aún no tienes builds. Pega un código de PoB2, poe.ninja, pobb.in o pastebin.com abajo.`}</td></tr>`;
    } else {
      buildMenuListEl.innerHTML = est.builds
        .map((b) => {
          const esActiva = b.ruta === est.buildActiva;
          return `<button type="button" class="pj-lo-menu-item${esActiva ? ' is-active' : ''}" data-pj-build-activar="${esc(b.ruta)}" role="menuitemradio" aria-checked="${esActiva}">
            <span class="pj-lo-check" aria-hidden="true">${esActiva ? '✓' : ''}</span>
            <span>${esc(b.nombre)}</span>
          </button>`;
        })
        .join('');

      buildTbodyEl.innerHTML = est.builds
        .map((b) => {
          const esActiva = b.ruta === est.buildActiva;
          const origen = b.pegada ? tx('Importada') : 'PoB2';
          return `<tr class="${esActiva ? 'is-active' : ''}">
            <td>
              <button type="button" class="pj-lo-name-btn" data-pj-build-activar="${esc(b.ruta)}">
                <span class="pj-lo-dot${esActiva ? ' is-active' : ''}" aria-hidden="true">${esActiva ? '✓' : ''}</span>
                <strong>${esc(b.nombre)}</strong>
              </button>
            </td>
            <td class="c-muted">${esc(origen)}</td>
            <td class="ta-r pj-lo-actions">
              ${b.pegada
                ? `<button type="button" class="btn-link c-bad" data-pj-build-borrar="${esc(b.ruta)}">${tx`Borrar`}</button>`
                : `<span class="c-muted pj-lo-only">${tx`De PoB2`}</span>`}
            </td>
          </tr>`;
        })
        .join('');
    }
  }

  function abrirModalBuilds(): void {
    cerrarMenuBuild();
    cerrarMenuLoadout();
    cerrarMenuGuia();
    buildModalEstado.textContent = '';
    pintarSelectorBuilds();
    buildModalEl.hidden = false;
    buildModalCodigo.focus();
  }

  function abrirModalGuias(): void {
    cerrarMenuBuild();
    cerrarMenuLoadout();
    cerrarMenuGuia();
    guiaModalEstado.textContent = '';
    pintarSelectorGuia();
    guiaModalEl.hidden = false;
    guiaModalCodigo.focus();
  }

  buildTriggerBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const est = op.estadoBuilds();
    if (!est.builds.length) {
      abrirModalBuilds();
      return;
    }
    const abrir = buildMenuEl.hidden;
    if (abrir) {
      cerrarMenuLoadout();
      cerrarMenuGuia();
      posicionarMenuBuild();
      buildMenuEl.hidden = false;
      buildTriggerBtn.setAttribute('aria-expanded', 'true');
    } else {
      cerrarMenuBuild();
    }
  });

  document.addEventListener('click', (ev) => {
    const nodo = ev.target as Node;
    if (!buildMenuEl.hidden && !buildWrapEl.contains(nodo) && !buildMenuEl.contains(nodo)) {
      cerrarMenuBuild();
    }
  });
  window.addEventListener('resize', cerrarMenuBuild);
  window.addEventListener('scroll', cerrarMenuBuild, true);

  buildMenuListEl.addEventListener('click', (ev) => {
    const ruta = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-pj-build-activar]')?.dataset.pjBuildActivar;
    if (!ruta) return;
    cerrarMenuBuild();
    void op.seleccionarBuild(ruta);
  });

  buildManageBtn.addEventListener('click', () => abrirModalBuilds());
  buildModalCerrarBtn.addEventListener('click', () => {
    buildModalEl.hidden = true;
  });
  buildModalEl.addEventListener('click', (ev) => {
    if (ev.target === buildModalEl) buildModalEl.hidden = true;
  });

  buildModalRefrescarBtn.addEventListener('click', async () => {
    buildModalRefrescarBtn.disabled = true;
    buildModalEstado.textContent = tx('Actualizando builds…');
    try {
      const msg = await op.releer();
      buildModalEstado.textContent = msg;
      claveLeida = '';
      await actualizar(true);
      pintarSelectorBuilds();
    } catch (e) {
      buildModalEstado.textContent = e instanceof Error ? e.message : String(e);
    } finally {
      buildModalRefrescarBtn.disabled = false;
    }
  });

  buildTbodyEl.addEventListener('click', async (ev) => {
    const t = ev.target as HTMLElement | null;
    if (!t) return;
    const activar = t.closest<HTMLElement>('[data-pj-build-activar]')?.dataset.pjBuildActivar;
    if (activar) {
      await op.seleccionarBuild(activar);
      pintarSelectorBuilds();
      return;
    }
    const borrarBtn = t.closest<HTMLButtonElement>('[data-pj-build-borrar]');
    if (borrarBtn) {
      const ruta = borrarBtn.dataset.pjBuildBorrar!;
      borrarBtn.disabled = true;
      try {
        await op.borrarBuild(ruta);
        pintarSelectorBuilds();
      } catch (e) {
        buildModalEstado.textContent = e instanceof Error ? e.message : String(e);
      } finally {
        borrarBtn.disabled = false;
      }
    }
  });

  buildModalNombre.addEventListener('paste', (e) => {
    const pegado = e.clipboardData?.getData('text') ?? '';
    if (!pareceCodigo(pegado)) return;
    e.preventDefault();
    buildModalCodigo.value = pegado;
    buildModalCodigo.focus();
  });

  buildModalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const codigo = buildModalCodigo.value.trim();
    if (!codigo) {
      buildModalEstado.textContent = tx('Pega un código de PoB2 / poe.ninja o un enlace de pobb.in / pastebin.com.');
      return;
    }
    buildModalImportBtn.disabled = true;
    buildModalEstado.textContent = tx('Importando build…');
    try {
      const mantener = Boolean(op.estadoBuilds().buildActiva && buildModalMantener.checked);
      const msg = await op.pegarCodigo(buildModalNombre.value.trim(), codigo, mantener);
      buildModalCodigo.value = '';
      buildModalNombre.value = '';
      buildModalEstado.textContent = msg;
      claveLeida = '';
      await actualizar(true);
      pintarSelectorBuilds();
    } catch (err) {
      buildModalEstado.textContent = err instanceof Error ? err.message : String(err);
    } finally {
      buildModalImportBtn.disabled = false;
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    cerrarMenuBuild();
    cerrarMenuLoadout();
    cerrarMenuGuia();
    if (!buildModalEl.hidden) buildModalEl.hidden = true;
    if (!loadoutModalEl.hidden) {
      loadoutModalEl.hidden = true;
      loadoutRenombrandoId = null;
    }
    if (!guiaModalEl.hidden) guiaModalEl.hidden = true;
  });

  function comparacionDeSimulacion(): ComparacionStats | null {
    if (!datos || !simulacion) return null;
    const nCambios = Object.keys(escenario.cambios).length;
    if (nCambios === 0) return null;
    const resumenes = resumirMejora({
      item: tx`Prueba activa (${nCambios})`,
      base: simulacion.base,
      huecos: [
        {
          hueco: tx`Prueba activa`,
          base: simulacion.base,
          despues: simulacion.despues,
          habilidad: simulacion.habilidad,
        },
      ],
      build: datos.build,
    });
    const activo = resumenes[0];
    if (!activo) return null;
    return {
      itemNombre: tx`Prueba activa (${nCambios})`,
      huecos: resumenes,
      activo,
    };
  }

  function pintarStats(): void {
    if (!datos) return;
    const comp = comparacionVisible(comparacionActual, comparacionDeSimulacion(), pruebaMasReciente);
    statsEl.innerHTML = statsHtml(datos, comp, { pins: statsPins, plegados: statsPlegados });
  }

  let escenario: EscenarioEquipo = crearEscenarioVacio();
  let simulacion: ResultadoSimulacionEquipo | null = null;
  let simulando = false;
  let simSeq = 0;
  let pruebaMasReciente = false;
  let tabHerramientas: 'carrito' | 'inventario' = 'carrito';
  let filtroInv = '';
  let huecoInvSeleccionado = '';
  let errorHerramientas = '';
  let itemsOverrideActivos: Record<string, string> = {};

  async function simularEscenarioActual(): Promise<void> {
    pruebaMasReciente = true;
    const b = buildActualClave();
    const cambios = cambiosParaPob(escenario);
    const n = Object.keys(cambios).length;
    if (!b || n === 0) {
      simSeq++;
      simulacion = null;
      simulando = false;
      pintarHerramientas();
      pintarStats();
      return;
    }
    if (!op.simularEquipo) {
      pintarHerramientas();
      return;
    }
    const mio = ++simSeq;
    simulando = true;
    errorHerramientas = '';
    pintarHerramientas();
    try {
      const res = await op.simularEquipo(cambios, setActivo);
      if (mio !== simSeq || buildActualClave() !== b) return;
      const limpio = quitarIncompatibles(escenario, res?.incidencias ?? []);
      if (limpio.quitadas.length) {
        escenario = limpio.escenario;
        guardarEscenarioPersistido(b, escenario);
        // Si venía de los ajustes antiguos, se quita también de ahí para que no vuelva al abrir.
        const fuera = limpio.quitadas.map((i) => i.huecos[0]).filter((h) => h in itemsOverrideActivos);
        if (fuera.length && op.equiparItemsOverride) {
          for (const h of fuera) delete itemsOverrideActivos[h];
          void op.equiparItemsOverride({ ...itemsOverrideActivos });
        }
        // Se vuelve a simular sin ellas y se dice una vez qué se ha quitado.
        const repetida = simularEscenarioActual();
        errorHerramientas = limpio.quitadas
          .map((i) => formatearIncidencia(i, traducirHueco).detalle)
          .join(' ');
        pintarHerramientas();
        return repetida;
      }
      simulacion = res;
      if (!res) errorHerramientas = tx('No se pudo calcular el conjunto en PoB2.');
    } catch (e) {
      if (mio !== simSeq || buildActualClave() !== b) return;
      simulacion = null;
      errorHerramientas = e instanceof Error ? e.message : String(e);
    } finally {
      if (mio === simSeq) {
        simulando = false;
        pintarHerramientas();
        pintarStats();
      }
    }
  }

  function buildActualClave(): string {
    return op.estadoBuilds().buildActiva || '';
  }

  let loadoutActivoId = 'default';
  let loadoutRenombrandoId: string | null = null;

  function obtenerLoadouts(b: string, lo: DatosLoadoutsPob): LoadoutPreset[] {
    const guardados = cargarPresetsLoadout(b);
    return asegurarLoadoutsIniciales(guardados, lo);
  }

  function nombreSet(lista: Array<{ id: number; nombre: string }>, id: number | undefined): string {
    return lista.find((s) => s.id === id)?.nombre ?? 'Default';
  }

  function pintarLoadouts(): void {
    const lo = datos?.loadouts;
    const b = buildActualClave();
    if (!lo || !b || !op.cambiarLoadout) {
      loadoutWrapEl.hidden = true;
      return;
    }
    loadoutWrapEl.hidden = false;
    const presets = obtenerLoadouts(b, lo);
    const activo = presets.find((p) => p.id === loadoutActivoId) ?? presets[0];
    loadoutActivoId = activo.id;
    loadoutLabelEl.textContent = activo.nombre;

    // Popover desplegable (estilo Solved Exile).
    loadoutMenuListEl.innerHTML = presets
      .map(
        (p) => `<button type="button" class="pj-lo-menu-item${p.id === activo.id ? ' is-active' : ''}" data-pj-lo-activar="${esc(p.id)}" role="menuitemradio" aria-checked="${p.id === activo.id}">
          <span class="pj-lo-check" aria-hidden="true">${p.id === activo.id ? '✓' : ''}</span>
          <span>${esc(p.nombre)}</span>
        </button>`,
      )
      .join('');

    // Tabla del modal «Loadouts».
    const selectSetHtml = (
      campo: 'treeSpec' | 'itemSet' | 'skillSet',
      presetId: string,
      lista: Array<{ id: number; nombre: string }>,
      actual: number | undefined,
    ) => {
      if (lista.length <= 1) return `<span class="c-muted">${esc(nombreSet(lista, actual))}</span>`;
      return `<select class="pj-lo-cell-select" data-pj-lo-campo="${campo}" data-pj-lo-id="${esc(presetId)}">${lista
        .map((s) => `<option value="${s.id}"${s.id === actual ? ' selected' : ''}>${esc(s.nombre)}</option>`)
        .join('')}</select>`;
    };

    const unico = presets.length <= 1;
    loadoutTbodyEl.innerHTML = presets
      .map((p) => {
        const esActivo = p.id === activo.id;
        const editando = loadoutRenombrandoId === p.id;
        const celdaNombre = editando
          ? `<form class="pj-lo-rename-form" data-pj-lo-rename-form="${esc(p.id)}">
              <input type="text" class="pj-lo-rename-input" value="${esc(p.nombre)}" maxlength="40" autocomplete="off">
              <button type="submit" class="btn-link">${tx`Guardar`}</button>
              <button type="button" class="btn-link c-muted" data-pj-lo-rename-cancel>${tx`Cancelar`}</button>
            </form>`
          : `<button type="button" class="pj-lo-name-btn" data-pj-lo-activar="${esc(p.id)}">
              <span class="pj-lo-dot${esActivo ? ' is-active' : ''}" aria-hidden="true">${esActivo ? '✓' : ''}</span>
              <strong>${esc(p.nombre)}</strong>
            </button>`;
        return `<tr class="${esActivo ? 'is-active' : ''}">
          <td>${celdaNombre}</td>
          <td>${selectSetHtml('treeSpec', p.id, lo.treeSpecs, p.treeSpec ?? lo.activeSpec)}</td>
          <td>${selectSetHtml('itemSet', p.id, lo.itemSets, p.itemSet ?? lo.activeItemSet)}</td>
          <td>${selectSetHtml('skillSet', p.id, lo.skillSets, p.skillSet ?? lo.activeSkillSet)}</td>
          <td class="ta-r pj-lo-actions">
            <button type="button" class="btn-link" data-pj-lo-renombrar="${esc(p.id)}">${tx`Renombrar`}</button>
            <button type="button" class="btn-link" data-pj-lo-duplicar="${esc(p.id)}">${tx`Duplicar`}</button>
            ${unico ? `<span class="c-muted pj-lo-only">${tx`No se puede borrar el único loadout`}</span>` : `<button type="button" class="btn-link c-bad" data-pj-lo-borrar="${esc(p.id)}">${tx`Borrar`}</button>`}
          </td>
        </tr>`;
      })
      .join('');
  }

  async function activarLoadoutPorId(id: string): Promise<void> {
    const lo = datos?.loadouts;
    const b = buildActualClave();
    if (!lo || !b || !op.cambiarLoadout) return;
    const p = obtenerLoadouts(b, lo).find((x) => x.id === id);
    if (!p) return;
    loadoutActivoId = p.id;
    loadoutMenuEl.hidden = true;
    loadoutTriggerBtn.setAttribute('aria-expanded', 'false');
    pintarLoadouts();
    await op.cambiarLoadout({ itemSet: p.itemSet, skillSet: p.skillSet, treeSpec: p.treeSpec });
  }

  function posicionarMenuLoadout(): void {
    const r = loadoutTriggerBtn.getBoundingClientRect();
    loadoutMenuEl.style.top = `${Math.round(r.bottom + 4)}px`;
    loadoutMenuEl.style.left = `${Math.round(r.left)}px`;
  }

  function cerrarMenuLoadout(): void {
    loadoutMenuEl.hidden = true;
    loadoutTriggerBtn.setAttribute('aria-expanded', 'false');
  }

  loadoutTriggerBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const abrir = loadoutMenuEl.hidden;
    if (abrir) {
      cerrarMenuBuild();
      cerrarMenuGuia();
      posicionarMenuLoadout();
      loadoutMenuEl.hidden = false;
      loadoutTriggerBtn.setAttribute('aria-expanded', 'true');
    } else {
      cerrarMenuLoadout();
    }
  });

  document.addEventListener('click', (ev) => {
    const nodo = ev.target as Node;
    if (!loadoutMenuEl.hidden && !loadoutWrapEl.contains(nodo) && !loadoutMenuEl.contains(nodo)) {
      cerrarMenuLoadout();
    }
  });
  window.addEventListener('resize', cerrarMenuLoadout);
  window.addEventListener('scroll', cerrarMenuLoadout, true);

  loadoutMenuListEl.addEventListener('click', (ev) => {
    const id = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-pj-lo-activar]')?.dataset.pjLoActivar;
    if (id) void activarLoadoutPorId(id);
  });

  loadoutManageBtn.addEventListener('click', () => {
    loadoutMenuEl.hidden = true;
    loadoutTriggerBtn.setAttribute('aria-expanded', 'false');
    loadoutRenombrandoId = null;
    pintarLoadouts();
    loadoutModalEl.hidden = false;
  });

  loadoutModalCerrarBtn.addEventListener('click', () => {
    loadoutModalEl.hidden = true;
    loadoutRenombrandoId = null;
  });

  loadoutModalEl.addEventListener('click', (ev) => {
    if (ev.target === loadoutModalEl) {
      loadoutModalEl.hidden = true;
      loadoutRenombrandoId = null;
    }
  });

  loadoutNuevoBtn.addEventListener('click', () => {
    const b = buildActualClave();
    const lo = datos?.loadouts;
    if (!b || !lo) return;
    const actuales = obtenerLoadouts(b, lo);
    const nuevos = crearPresetLoadout(actuales, `${tx('Loadout')} ${actuales.length + 1}`, {
      itemSet: lo.activeItemSet,
      skillSet: lo.activeSkillSet,
      treeSpec: lo.activeSpec,
    });
    guardarPresetsLoadout(b, nuevos);
    loadoutRenombrandoId = nuevos[nuevos.length - 1].id;
    pintarLoadouts();
    loadoutTbodyEl.querySelector<HTMLInputElement>('.pj-lo-rename-input')?.select();
  });

  loadoutTbodyEl.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement | null;
    const b = buildActualClave();
    const lo = datos?.loadouts;
    if (!t || !b || !lo) return;
    const activarId = t.closest<HTMLElement>('[data-pj-lo-activar]')?.dataset.pjLoActivar;
    if (activarId) {
      void activarLoadoutPorId(activarId);
      return;
    }
    const renId = t.closest<HTMLElement>('[data-pj-lo-renombrar]')?.dataset.pjLoRenombrar;
    if (renId) {
      loadoutRenombrandoId = renId;
      pintarLoadouts();
      loadoutTbodyEl.querySelector<HTMLInputElement>('.pj-lo-rename-input')?.select();
      return;
    }
    if (t.closest('[data-pj-lo-rename-cancel]')) {
      loadoutRenombrandoId = null;
      pintarLoadouts();
      return;
    }
    const dupId = t.closest<HTMLElement>('[data-pj-lo-duplicar]')?.dataset.pjLoDuplicar;
    if (dupId) {
      const nuevos = duplicarPresetLoadout(obtenerLoadouts(b, lo), dupId);
      guardarPresetsLoadout(b, nuevos);
      pintarLoadouts();
      return;
    }
    const borId = t.closest<HTMLElement>('[data-pj-lo-borrar]')?.dataset.pjLoBorrar;
    if (borId) {
      const nuevos = eliminarPresetLoadout(obtenerLoadouts(b, lo), borId);
      guardarPresetsLoadout(b, nuevos);
      if (loadoutActivoId === borId) loadoutActivoId = nuevos[0]?.id ?? 'default';
      pintarLoadouts();
    }
  });

  loadoutTbodyEl.addEventListener('submit', (ev) => {
    const form = (ev.target as HTMLElement | null)?.closest<HTMLFormElement>('[data-pj-lo-rename-form]');
    const b = buildActualClave();
    const lo = datos?.loadouts;
    if (!form || !b || !lo) return;
    ev.preventDefault();
    const id = form.dataset.pjLoRenameForm!;
    const val = form.querySelector<HTMLInputElement>('.pj-lo-rename-input')?.value ?? '';
    guardarPresetsLoadout(b, renombrarPresetLoadout(obtenerLoadouts(b, lo), id, val));
    loadoutRenombrandoId = null;
    pintarLoadouts();
  });

  loadoutTbodyEl.addEventListener('change', (ev) => {
    const sel = (ev.target as HTMLElement | null)?.closest<HTMLSelectElement>('[data-pj-lo-campo]');
    const b = buildActualClave();
    const lo = datos?.loadouts;
    if (!sel || !b || !lo) return;
    const id = sel.dataset.pjLoId!;
    const campo = sel.dataset.pjLoCampo as 'treeSpec' | 'itemSet' | 'skillSet';
    const nuevos = actualizarPresetLoadout(obtenerLoadouts(b, lo), id, { [campo]: Number(sel.value) });
    guardarPresetsLoadout(b, nuevos);
    if (id === loadoutActivoId && op.cambiarLoadout) {
      void op.cambiarLoadout({ [campo]: Number(sel.value) });
    }
  });

  function herramientasEquipoHtml(): string {
    const b = buildActualClave();
    if (!b) return '';
    const carrito = cargarCandidatosCarrito(b);
    const inventario = combinarInventario(cargarInventarioUsuario(b), datos?.inventarioBuild);
    const q = filtroInv.trim().toLowerCase();
    const invFiltrado = q
      ? inventario.filter((it) => `${it.nombre} ${it.base} ${it.hueco ?? ''} ${it.tipo ?? ''}`.toLowerCase().includes(q))
      : inventario;
    const costes = resumenCosteCandidatos(carrito);
    const costeHtml = costes.length
      ? `<span class="pj-carrito-coste c-muted">${tx`Coste est.`}: ${costes.map((c) => `${c.total} ${esc(c.divisa)}`).join(' + ')}</span>`
      : '';

    const cambiosEntries = Object.entries(escenario.cambios);
    const nCambios = cambiosEntries.length;
    const hayOverrides = Object.keys(itemsOverrideActivos).length > 0;

    let pruebaHtml = '';
    if (nCambios > 0 || hayOverrides) {
      const chipsCambios = cambiosEntries
        .map(([hueco, c]) => {
          const etiqueta = c.accion === 'quitar' ? tx`Sin pieza` : c.nombre;
          return `<span class="pj-sim-chip">
            <span class="c-muted">${esc(traducirHueco(hueco))}:</span>
            <span class="${c.accion === 'equipar' ? claseRareza(c.rareza) : 'c-muted'}">${esc(etiqueta)}</span>
            <button type="button" class="pj-sim-chip-x" data-pj-sim-restaurar="${esc(hueco)}" title="${tx`Restaurar este hueco`}" aria-label="${tx`Restaurar este hueco`}">×</button>
          </span>`;
        })
        .join('');

      let estadoSimHtml = '';
      if (simulando) {
        estadoSimHtml = `<div class="pj-sim-estado c-muted"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Simulando cambios en PoB2…`}</span></div>`;
      } else if (simulacion) {
        const ordenadas = ordenarIncidencias(simulacion.incidencias);
        const cnt = contarIncidencias(ordenadas);
        if (ordenadas.length > 0) {
          const resumenInc = [
            cnt.bloqueantes ? `<span class="pj-inc-badge is-block">${tx`${cnt.bloqueantes} incompatible${cnt.bloqueantes === 1 ? '' : 's'}`}</span>` : '',
            cnt.advertencias ? `<span class="pj-inc-badge is-warn">${tx`${cnt.advertencias} aviso${cnt.advertencias === 1 ? '' : 's'}`}</span>` : '',
          ].filter(Boolean).join('');
          const listaInc = ordenadas.map((inc) => {
            const f = formatearIncidencia(inc, traducirHueco);
            const cls = inc.gravedad === 'bloqueante' ? 'is-block' : inc.gravedad === 'advertencia' ? 'is-warn' : 'is-info';
            const pre = inc.preexistente ? ` <span class="c-muted">(${tx`ya en build`})</span>` : '';
            return `<li class="pj-inc-item ${cls}">
              <strong>${esc(f.titulo)}</strong>${pre}
              ${f.detalle ? `<span class="pj-inc-det c-muted">${esc(f.detalle)}</span>` : ''}
            </li>`;
          }).join('');
          estadoSimHtml = `<div class="pj-inc-box" role="status">
            <div class="pj-inc-head">${resumenInc}</div>
            <ul class="pj-inc-list">${listaInc}</ul>
          </div>`;
        } else {
          estadoSimHtml = `<div class="pj-sim-ok">${tx`Sin incompatibilidades detectadas · Deltas visibles en Estadísticas`}</div>`;
        }
      }

      pruebaHtml = `<div class="panel pj-sim-banner">
        <div class="pj-sim-head">
          <span class="pj-sim-tit">${tx`Prueba activa`} <span class="badge num">${nCambios}</span></span>
          <div class="pj-sim-actions">
            ${escenario.historial.length > 0 ? `<button type="button" class="btn-link" data-pj-sim-deshacer>${tx`Deshacer`}</button>` : ''}
            <button type="button" class="btn-link" data-pj-sim-revertir>${tx`Revertir todo`}</button>
          </div>
        </div>
        ${chipsCambios ? `<div class="pj-sim-chips">${chipsCambios}</div>` : ''}
        ${estadoSimHtml}
      </div>`;
    }

    const huecosEquipables = (datos?.equipo ?? []).filter((h) => h.hueco && !h.hueco.startsWith('Flask'));
    const destinoActual = huecosEquipables.some((h) => h.hueco === huecoInvSeleccionado)
      ? huecoInvSeleccionado
      : (huecosEquipables.some((h) => h.hueco === huecoSeleccionado) ? huecoSeleccionado : (huecosEquipables[0]?.hueco ?? ''));
    huecoInvSeleccionado = destinoActual;
    const huecosOpciones = huecosEquipables
      .map((h) => `<option value="${esc(h.hueco)}"${h.hueco === destinoActual ? ' selected' : ''}>${esc(traducirHueco(h.hueco))}</option>`)
      .join('');
    const errorHtml = errorHerramientas
      ? `<p class="c-bad pj-drawer-empty" role="alert">${esc(errorHerramientas)}</p>`
      : '';

    const estaEquipadoEnEscenario = (texto: string, hueco?: string): string | null => {
      const hNorm = huellaTextoItem(texto);
      for (const [sl, c] of Object.entries(escenario.cambios)) {
        if (c.accion === 'equipar' && huellaTextoItem(c.texto) === hNorm && (!hueco || sl === hueco)) {
          return sl;
        }
      }
      return null;
    };

    const carritoPanelHtml = carrito.length
      ? `<div class="pj-carrito-lista">${carrito.map((it) => {
          const equipadoEn = estaEquipadoEnEscenario(it.texto, it.hueco);
          const esAnillo = it.hueco === 'Ring 1' || it.hueco === 'Ring 2';
          const btnProbar = equipadoEn
            ? `<button type="button" class="btn-link is-active-sim" data-pj-sim-restaurar="${esc(equipadoEn)}">${tx`Quitar`}</button>`
            : esAnillo
              ? `<button type="button" class="btn-link" data-pj-carrito-probar="${esc(it.id)}" data-pj-slot="Ring 1">${tx`An. 1`}</button>
                 <button type="button" class="btn-link" data-pj-carrito-probar="${esc(it.id)}" data-pj-slot="Ring 2">${tx`An. 2`}</button>`
              : `<button type="button" class="btn-link" data-pj-carrito-probar="${esc(it.id)}">${tx`Equipar`}</button>`;
          return `<div class="pj-carrito-row${equipadoEn ? ' is-sim' : ''}">
            <span class="pj-carrito-slot c-muted">${esc(traducirHueco(it.hueco))}</span>
            <button type="button" class="pj-carrito-name ${claseRareza(it.rareza)}" data-pj-carrito-ver="${esc(it.id)}" title="${esc(it.base ?? it.nombre)}">${esc(it.nombre)}</button>
            ${it.precio ? `<span class="num c-muted">${it.precio} ${esc(it.divisa ?? '')}</span>` : ''}
            ${btnProbar}
            <button type="button" class="btn-link" data-pj-carrito-tengo="${esc(it.id)}" title="${tx`Mover al inventario propio`}">${tx`Tengo`}</button>
            ${it.enlace ? `<button type="button" class="btn-link" data-pj-carrito-enlace="${esc(it.enlace)}" title="${tx`Abrir en el trade`}" aria-label="${tx`Abrir en el trade`}">↗</button>` : ''}
            <button type="button" class="btn-link" data-pj-carrito-quitar="${esc(it.id)}" title="${tx`Quitar del carrito`}" aria-label="${tx`Quitar del carrito`}">×</button>
          </div>`;
        }).join('')}</div>
        <div class="pj-drawer-actions">
          ${costeHtml}
          <button type="button" class="btn-primary" data-pj-carrito-probar-todo>${tx`Probar todo`}</button>
          <button type="button" class="btn-link" data-pj-carrito-vaciar>${tx`Vaciar`}</button>
        </div>`
      : `<p class="c-muted pj-drawer-empty">${tx`Añade ofertas desde Buscar mejora o piezas desde el Inventario propio para probarlas en tu build.`}</p>`;

    const invPanelHtml = `<div class="pj-inv-controls">
        <input type="search" data-pj-inv-filtro value="${esc(filtroInv)}" placeholder="${tx`Filtrar inventario…`}" aria-label="${tx`Filtrar inventario`}">
        <select data-pj-inv-hueco aria-label="${tx`Hueco destino`}">${huecosOpciones}</select>
        <button type="button" data-pj-inv-pegar>${tx`Pegar ítem`}</button>
      </div>
      ${invFiltrado.length
        ? `<div class="pj-inv-lista">${invFiltrado.slice(0, 60).map((it) => {
            const equipadoEn = estaEquipadoEnEscenario(it.texto);
            return `<div class="pj-inv-row${equipadoEn ? ' is-sim' : ''}">
              <button type="button" class="pj-inv-name ${claseRareza(it.rareza)}" data-pj-inv-ver="${esc(it.id)}" title="${esc(it.base)}">${esc(it.nombre)}</button>
              <span class="pj-inv-base c-muted">${esc(it.base)}</span>
              ${equipadoEn
                ? `<button type="button" class="btn-link is-active-sim" data-pj-sim-restaurar="${esc(equipadoEn)}">${tx`Quitar`}</button>`
                : `<button type="button" class="btn-link" data-pj-inv-equipar="${esc(it.id)}">${tx`Equipar`}</button>`}
              <button type="button" class="btn-link" data-pj-inv-carrito="${esc(it.id)}">+ ${tx`Carrito`}</button>
              ${it.origen === 'usuario' ? `<button type="button" class="btn-link" data-pj-inv-borrar="${esc(it.id)}" title="${tx`Borrar`}" aria-label="${tx`Borrar`}">×</button>` : ''}
            </div>`;
          }).join('')}</div>`
        : `<p class="c-muted pj-drawer-empty">${tx`Copia un ítem en el juego (Ctrl+C) y pulsa «Pegar ítem» para guardarlo aquí y probarlo en tu build.`}</p>`}`;

    return `<div class="pj-herramientas-equipo">
      ${errorHtml}
      ${pruebaHtml}
      <div class="panel pj-tools-panel">
        <div class="pj-tools-tabs" role="tablist">
          <button type="button" class="pj-tools-tab${tabHerramientas === 'carrito' ? ' is-active' : ''}" role="tab" aria-selected="${tabHerramientas === 'carrito'}" data-pj-tools-tab="carrito">
            ${tx`Carrito`} <span class="badge num">${carrito.length}</span>
          </button>
          <button type="button" class="pj-tools-tab${tabHerramientas === 'inventario' ? ' is-active' : ''}" role="tab" aria-selected="${tabHerramientas === 'inventario'}" data-pj-tools-tab="inventario">
            ${tx`Inventario propio`} <span class="badge num">${inventario.length}</span>
          </button>
        </div>
        <div class="pj-tools-body">
          ${tabHerramientas === 'carrito' ? carritoPanelHtml : invPanelHtml}
        </div>
      </div>
    </div>`;
  }

  function pintarHerramientas(): void {
    if (!datos) return;
    const herramientas = `<div class="panel pj-equipo-ayuda-modal">
      <span class="c-muted">${tx`Pulsa cualquier pieza del inventario para comparar o buscar mejoras en el trade.`}</span>
      <button type="button" class="btn-link" data-pj-abrir-mejora>${tx`Abrir Upgrade`}</button>
    </div>${herramientasEquipoHtml()}`;
    if (herramientasColEl) {
      const filtroActivo = document.activeElement instanceof HTMLInputElement && document.activeElement.matches('[data-pj-inv-filtro]');
      const posSel = filtroActivo ? (document.activeElement as HTMLInputElement).selectionStart : null;
      herramientasColEl.innerHTML = herramientas;
      if (filtroActivo) {
        const inp = herramientasColEl.querySelector<HTMLInputElement>('[data-pj-inv-filtro]');
        if (inp) {
          inp.focus();
          if (posSel !== null) inp.setSelectionRange(posSel, posSel);
        }
      }
    } else {
      pintarEquipo();
    }
  }

  function cerrarModalMejora(): void {
    if (mejoraModalEl) mejoraModalEl.hidden = true;
  }

  function abrirModalMejora(): void {
    if (mejoraModalEl) mejoraModalEl.hidden = false;
  }

  mejoraModalCerrarBtn?.addEventListener('click', cerrarModalMejora);
  mejoraModalEl?.addEventListener('click', (ev) => {
    if (ev.target === mejoraModalEl) cerrarModalMejora();
  });

  function pintarEquipo(): void {
    if (!datos) return;
    pintarLoadouts();
    equipoEl.innerHTML = equipoHtml(datos, setActivo, op.icono, huecoSeleccionado, guiaActual?.c, modoEquipo, impactoEquipo);
    const herramientas = `<div class="panel pj-equipo-ayuda-modal">
      <span class="c-muted">${tx`Pulsa cualquier pieza del inventario para comparar o buscar mejoras en el trade.`}</span>
      <button type="button" class="btn-link" data-pj-abrir-mejora>${tx`Abrir Upgrade`}</button>
    </div>${herramientasEquipoHtml()}`;
    if (herramientasColEl) {
      herramientasColEl.innerHTML = herramientas;
    } else {
      equipoEl.innerHTML += herramientas;
    }
  }

  const contenedorHerramientas = herramientasColEl ?? equipoEl;
  contenedorHerramientas.addEventListener('change', (ev) => {
    const sel = (ev.target as HTMLElement | null)?.closest<HTMLSelectElement>('[data-pj-inv-hueco]');
    if (sel) huecoInvSeleccionado = sel.value;
  });
  contenedorHerramientas.addEventListener('input', (ev) => {
    const inp = (ev.target as HTMLElement | null)?.closest<HTMLInputElement>('[data-pj-inv-filtro]');
    if (inp) {
      filtroInv = inp.value;
      pintarHerramientas();
    }
  });
  contenedorHerramientas.addEventListener('click', async (ev) => {
    const t = ev.target as HTMLElement | null;
    if (!t) return;
    if (t.closest('[data-pj-abrir-mejora]')) {
      abrirModalMejora();
      return;
    }
    const tabBtn = t.closest<HTMLElement>('[data-pj-tools-tab]')?.dataset.pjToolsTab;
    if (tabBtn === 'carrito' || tabBtn === 'inventario') {
      tabHerramientas = tabBtn;
      pintarHerramientas();
      return;
    }
    const b = buildActualClave();
    if (!b) return;

    // Mostrar ficha completa del ítem al pulsar sobre su nombre en Inventario o Carrito.
    const verInvBtn = t.closest<HTMLButtonElement>('[data-pj-inv-ver]');
    if (verInvBtn) {
      const id = verInvBtn.dataset.pjInvVer;
      const todos = combinarInventario(cargarInventarioUsuario(b), datos?.inventarioBuild);
      const it = todos.find((x) => x.id === id);
      if (it) {
        const fi = textoAFichaItem(it.texto, { nombre: it.nombre, base: it.base, rareza: it.rareza });
        const etq = it.hueco ? `${tx`Inventario propio`} · ${traducirHueco(it.hueco)}` : tx('Inventario propio');
        ficha.alternar(verInvBtn, fichaItemHtml(fi, etq, iconoItem(fi)));
      }
      return;
    }
    const verCarBtn = t.closest<HTMLButtonElement>('[data-pj-carrito-ver]');
    if (verCarBtn) {
      const id = verCarBtn.dataset.pjCarritoVer;
      const it = cargarCandidatosCarrito(b).find((x) => x.id === id);
      if (it) {
        const fi = textoAFichaItem(it.texto, { nombre: it.nombre, base: it.base, rareza: it.rareza });
        const etq = it.hueco ? `${tx`Carrito`} · ${traducirHueco(it.hueco)}` : tx('Carrito');
        ficha.alternar(verCarBtn, fichaItemHtml(fi, etq, iconoItem(fi)));
      }
      return;
    }

    const restaurarHueco = t.closest<HTMLElement>('[data-pj-sim-restaurar]')?.dataset.pjSimRestaurar;
    if (restaurarHueco) {
      errorHerramientas = '';
      escenario = restaurarHuecoEscenario(escenario, restaurarHueco);
      guardarEscenarioPersistido(b, escenario);
      void simularEscenarioActual();
      return;
    }
    if (t.closest('[data-pj-sim-deshacer]')) {
      errorHerramientas = '';
      escenario = deshacerEscenario(escenario);
      guardarEscenarioPersistido(b, escenario);
      void simularEscenarioActual();
      return;
    }
    if (t.closest('[data-pj-sim-revertir]')) {
      errorHerramientas = '';
      escenario = revertirEscenario();
      guardarEscenarioPersistido(b, escenario);
      if (Object.keys(itemsOverrideActivos).length > 0 && op.equiparItemsOverride) {
        itemsOverrideActivos = {};
        await op.equiparItemsOverride(null);
      }
      void simularEscenarioActual();
      return;
    }

    const probarCarBtn = t.closest<HTMLElement>('[data-pj-carrito-probar]');
    if (probarCarBtn) {
      const id = probarCarBtn.dataset.pjCarritoProbar;
      const it = cargarCandidatosCarrito(b).find((x) => x.id === id);
      const huecoDestino = probarCarBtn.dataset.pjSlot || it?.hueco;
      if (it && huecoDestino) {
        errorHerramientas = '';
        escenario = aplicarCambioEscenario(escenario, huecoDestino, {
          accion: 'equipar',
          piezaId: it.id,
          texto: it.texto,
          nombre: it.nombre,
          base: it.base,
          rareza: it.rareza,
          origen: it.origen,
          copiarRunas: it.origen === 'trade',
        });
        guardarEscenarioPersistido(b, escenario);
        void simularEscenarioActual();
      }
      return;
    }
    if (t.closest('[data-pj-carrito-probar-todo]')) {
      const lista = cargarCandidatosCarrito(b);
      let siguiente = escenario;
      const usados = new Set<string>();
      for (const it of lista) {
        if (!it.hueco || usados.has(it.hueco)) continue;
        usados.add(it.hueco);
        siguiente = aplicarCambioEscenario(siguiente, it.hueco, {
          accion: 'equipar',
          piezaId: it.id,
          texto: it.texto,
          nombre: it.nombre,
          base: it.base,
          rareza: it.rareza,
          origen: it.origen,
          copiarRunas: it.origen === 'trade',
        });
      }
      errorHerramientas = '';
      escenario = siguiente;
      guardarEscenarioPersistido(b, escenario);
      void simularEscenarioActual();
      return;
    }
    const tengoId = t.closest<HTMLElement>('[data-pj-carrito-tengo]')?.dataset.pjCarritoTengo;
    if (tengoId) {
      const lista = cargarCandidatosCarrito(b);
      const it = lista.find((x) => x.id === tengoId);
      if (it) {
        const parsed = parsearTextoItemInventario(it.texto, it.hueco) ?? {
          id: `usr-${Date.now().toString(36)}`,
          nombre: it.nombre,
          base: it.base ?? it.nombre,
          rareza: it.rareza ?? 'RARE',
          hueco: it.hueco,
          texto: it.texto,
          origen: 'usuario' as const,
        };
        guardarInventarioUsuario(b, agregarAlInventario(cargarInventarioUsuario(b), parsed));
        guardarCandidatosCarrito(b, quitarCandidatoCarrito(lista, tengoId));
        errorHerramientas = '';
        pintarHerramientas();
      }
      return;
    }
    const enlaceCar = t.closest<HTMLElement>('[data-pj-carrito-enlace]')?.dataset.pjCarritoEnlace;
    if (enlaceCar && op.abrirEnlace) {
      op.abrirEnlace(enlaceCar);
      return;
    }
    const quitarId = t.closest<HTMLElement>('[data-pj-carrito-quitar]')?.dataset.pjCarritoQuitar;
    if (quitarId) {
      errorHerramientas = '';
      guardarCandidatosCarrito(b, quitarCandidatoCarrito(cargarCandidatosCarrito(b), quitarId));
      pintarHerramientas();
      return;
    }
    if (t.closest('[data-pj-carrito-vaciar]')) {
      errorHerramientas = '';
      guardarCandidatosCarrito(b, []);
      pintarHerramientas();
      return;
    }

    if (t.closest('[data-pj-inv-pegar]')) {
      try {
        const texto = await navigator.clipboard.readText();
        if (!esTextoItemEquipable(texto)) {
          errorHerramientas = tx('El portapapeles no contiene un ítem válido.');
          pintarHerramientas();
          return;
        }
        const huecosDisp = (datos?.equipo ?? []).map((h) => h.hueco);
        const sugeridos = huecosSugeridosDeItem(texto, huecosDisp);
        const huecoSel = sugeridos[0]
          || contenedorHerramientas.querySelector<HTMLSelectElement>('[data-pj-inv-hueco]')?.value
          || huecoInvSeleccionado
          || huecoSeleccionado;
        const parsed = parsearTextoItemInventario(texto, huecoSel);
        if (parsed) {
          errorHerramientas = '';
          if (huecoSel) huecoInvSeleccionado = huecoSel;
          guardarInventarioUsuario(b, agregarAlInventario(cargarInventarioUsuario(b), parsed));
          pintarHerramientas();
        } else {
          errorHerramientas = tx('El portapapeles no contiene un ítem válido.');
          pintarHerramientas();
        }
      } catch {
        errorHerramientas = tx('No se pudo leer el portapapeles.');
        pintarHerramientas();
      }
      return;
    }
    const invEquipar = t.closest<HTMLElement>('[data-pj-inv-equipar]')?.dataset.pjInvEquipar;
    if (invEquipar) {
      const todos = combinarInventario(cargarInventarioUsuario(b), datos?.inventarioBuild);
      const it = todos.find((x) => x.id === invEquipar);
      const huecosDisp = (datos?.equipo ?? []).map((h) => h.hueco);
      const compatibles = it?.huecos?.length ? it.huecos : (it ? huecosSugeridosDeItem(it.texto, huecosDisp) : []);
      const selectorVal = contenedorHerramientas.querySelector<HTMLSelectElement>('[data-pj-inv-hueco]')?.value || huecoInvSeleccionado;
      const huecoSel = elegirHuecoDestino(compatibles, selectorVal, it?.hueco, huecoSeleccionado);
      if (it && huecoSel) {
        errorHerramientas = '';
        escenario = aplicarCambioEscenario(escenario, huecoSel, {
          accion: 'equipar',
          piezaId: it.id,
          texto: it.texto,
          nombre: it.nombre,
          base: it.base,
          rareza: it.rareza,
          origen: it.origen,
        });
        guardarEscenarioPersistido(b, escenario);
        void simularEscenarioActual();
      } else if (it) {
        errorHerramientas = tx('Selecciona un hueco destino primero.');
        pintarHerramientas();
      }
      return;
    }
    const invCarrito = t.closest<HTMLElement>('[data-pj-inv-carrito]')?.dataset.pjInvCarrito;
    if (invCarrito) {
      const todos = combinarInventario(cargarInventarioUsuario(b), datos?.inventarioBuild);
      const it = todos.find((x) => x.id === invCarrito);
      const huecosDisp = (datos?.equipo ?? []).map((h) => h.hueco);
      const compatibles = it?.huecos?.length ? it.huecos : (it ? huecosSugeridosDeItem(it.texto, huecosDisp) : []);
      const selectorVal = contenedorHerramientas.querySelector<HTMLSelectElement>('[data-pj-inv-hueco]')?.value || huecoInvSeleccionado;
      const huecoSel = elegirHuecoDestino(compatibles, selectorVal, it?.hueco, huecoSeleccionado);
      if (it && huecoSel) {
        errorHerramientas = '';
        guardarCandidatosCarrito(
          b,
          agregarCandidatoCarrito(cargarCandidatosCarrito(b), {
            hueco: huecoSel,
            nombre: it.nombre,
            base: it.base,
            rareza: it.rareza,
            texto: it.texto,
            origen: 'inventario',
          }),
        );
        tabHerramientas = 'carrito';
        pintarHerramientas();
      } else if (it) {
        errorHerramientas = tx('Selecciona un hueco destino primero.');
        pintarHerramientas();
      }
      return;
    }
    const invBorrar = t.closest<HTMLElement>('[data-pj-inv-borrar]')?.dataset.pjInvBorrar;
    if (invBorrar) {
      errorHerramientas = '';
      guardarInventarioUsuario(b, eliminarDelInventario(cargarInventarioUsuario(b), invBorrar));
      pintarHerramientas();
    }
  });

  contenedorHerramientas.addEventListener('input', (ev) => {
    const inp = (ev.target as HTMLElement | null)?.closest<HTMLInputElement>('[data-pj-inv-filtro]');
    if (!inp) return;
    filtroInv = inp.value;
    pintarEquipo();
    contenedorHerramientas.querySelector<HTMLInputElement>('[data-pj-inv-filtro]')?.focus();
  });

  function pintarOptimizador(): void {
    if (!optimizadorEl) return;
    if (!datos) {
      optimizadorEl.innerHTML = '';
      return;
    }
    optimizadorEl.innerHTML = optimizadorHtml(resultadoOpt, prioOpt, datos.principal || datos.build.habilidad || '', op.icono, cargandoOpt, errorOpt);
  }

  async function cargarImpactoEquipo(forzar = false): Promise<void> {
    if (!datos || !op.leerImpactoEquipo) return;
    if (!forzar && claveImpacto === claveLeida && impactoEquipo) return;
    const mio = ++seqImpacto;
    try {
      const res = await op.leerImpactoEquipo();
      if (mio !== seqImpacto) return;
      impactoEquipo = res;
      claveImpacto = claveLeida;
      if (datos && visible()) pintarEquipo();
    } catch {
      /* si PoB2 falla en un hueco concreto, no molesta al usuario */
    }
  }

  async function cargarOptimizador(forzar = false): Promise<void> {
    if (!datos || !op.leerOptimizador || tabActual !== 'optimizador') return;
    const clave = `${claveLeida}:${prioOpt}`;
    if (!forzar && claveOpt === clave && resultadoOpt) {
      pintarOptimizador();
      return;
    }
    const mio = ++seqOpt;
    cargandoOpt = true;
    errorOpt = '';
    pintarOptimizador();
    try {
      const res = await op.leerOptimizador(prioOpt);
      if (mio !== seqOpt) return;
      resultadoOpt = res;
      claveOpt = clave;
      cargandoOpt = false;
      pintarOptimizador();
    } catch (e) {
      if (mio !== seqOpt) return;
      cargandoOpt = false;
      errorOpt = e instanceof Error ? e.message : String(e);
      pintarOptimizador();
    }
  }

  function pintarSkills(): void {
    if (!datos) return;
    const clave = `${claveLeida}:${claveGuiaPintada}`;
    skillsEl.innerHTML = skillsHtml(datos, op.icono, guiaActual?.c);
    if (guiaActual) {
      void rellenarCambios(skillsEl, op.calcularCambiosGuia, () => clave === `${claveLeida}:${claveGuiaPintada}`);
    }
  }

  function pintarArbol(): void {
    if (!datos) return;
    const g = guiaActual;
    if (g && g.r.arbol && g.c.pasivas.total > 0) {
      const clave = `${claveLeida}:${claveGuiaPintada}`;
      const { total, ascendencia } = datos.puntos;
      const ptsTxt = [tx`${total} puntos`, ascendencia ? tx`${ascendencia} ascendencia` : ''].filter(Boolean).join(' · ');
      arbolEl.innerHTML = `<div class="panel pj-arbol-panel">
        <div class="pj-arbol-top">
          <span class="num c-muted">${esc(ptsTxt)}</span>
          <span class="guia-leyenda-inline">${(['igual', 'falta', 'sobra', 'set'] as const).map((e) => `<span class="is-${e}">${ESTADO_NODO_GUIA[e]}</span>`).join('')}</span>
        </div>
        <div class="guia-lienzo pj-arbol-lienzo" data-pj="arbol-lienzo"></div>
        <div class="guia-listas pj-arbol-listas" data-pj="arbol-listas">${pasivasListas(g.c)}</div>
      </div>`;
      arbolEl.querySelectorAll<HTMLDetailsElement>('[data-guia-plegado]').forEach((d) => {
        d.open = abiertosArbolGuia.has(d.dataset.guiaPlegado!);
      });
      const lienzo = arbolEl.querySelector<HTMLElement>('[data-pj="arbol-lienzo"]')!;
      mapaArbol = crearMapaArbol(
        lienzo,
        tx('Árbol de pasivas: tu build y la guía'),
        (n) => ESTADO_NODO_GUIA[n.estado] + (n.set ? ` · ${tx`set ${n.set}`}` : ''),
      );
      mapaArbol.pintar(g.r.arbol, nodosMapa(g.r, g.c));
      void rellenarCambios(arbolEl, op.calcularCambiosGuia, () => clave === `${claveLeida}:${claveGuiaPintada}`);
      return;
    }

    if (!datos.arbol || !(datos.pasivas ?? []).length) {
      arbolEl.innerHTML = `<div class="panel"><p class="c-muted">${tx`Esta build no tiene un árbol de pasivas compatible con esta versión de PoB2.`}</p></div>`;
      mapaArbol = null;
      return;
    }
    const { total, ascendencia, set1, set2 } = datos.puntos;
    const resumenPts = [
      tx`${total} puntos`,
      ascendencia ? tx`${ascendencia} ascendencia` : '',
      set1 ? tx`Set 1: ${set1}` : '',
      set2 ? tx`Set 2: ${set2}` : '',
    ].filter(Boolean).join(' · ');

    arbolEl.innerHTML = `<div class="panel pj-arbol-panel">
      <div class="pj-arbol-top">
        <span class="num c-muted">${esc(resumenPts)}</span>
        <input type="search" class="pj-arbol-buscar" data-pj="arbol-buscar" value="${esc(filtroArbol)}" placeholder="${tx`Buscar pasiva o stat…`}" autocomplete="off" spellcheck="false" aria-label="${tx`Buscar pasiva`}">
      </div>
      <div class="guia-lienzo pj-arbol-lienzo" data-pj="arbol-lienzo"></div>
      <div class="pj-arbol-listas" data-pj="arbol-listas">${pasivasResumenHtml(datos, filtroArbol)}</div>
    </div>`;

    const lienzo = arbolEl.querySelector<HTMLElement>('[data-pj="arbol-lienzo"]')!;
    mapaArbol = crearMapaArbol(lienzo, tx('Árbol de pasivas de tu personaje'), (n) => (n.set ? tx`Set ${n.set}` : tx('Asignada')));
    mapaArbol.pintar(datos.arbol, nodosArbolPersonaje(datos));
  }

  function pintarGuiaTab(): void {
    const est = op.estadoBuilds();
    if (!est.instalado || !est.buildActiva) {
      guiaEl.innerHTML = `<div class="panel pj-empty"><p>${tx`Importa un personaje para compararlo con una guía o con otro personaje de PoB2 / poe.ninja.`}</p><button type="button" class="btn-primary" data-pj-abrir-importar>${tx`Importar código o enlace`}</button></div>`;
      return;
    }
    const btnImportar = (op.importarGuiaCodigo || op.importarGuia)
      ? `<button type="button" class="btn-primary" data-pj-abrir-importar-guia>${tx`Importar guía`}</button>`
      : '';
    if (!guiasLista.length) {
      guiaEl.innerHTML = `${errorGuia ? `<div class="trade-error-box">${esc(errorGuia)}</div>` : ''}<div class="panel pj-guia-picker">
        <div class="pj-guia-picker-head">
          <div class="panel-title"><span>${tx`Guía o personaje de referencia`}</span></div>
          ${btnImportar}
        </div>
        <p class="c-muted">${tx`No hay guías todavía. Importa otro personaje (código PoB2 / poe.ninja o enlace pobb.in / pastebin), añade un .build del planificador del juego o importa un archivo .build.`}</p>
      </div>`;
      return;
    }
    if (!guiaElegida || !guiasLista.some((g) => g.archivo === guiaElegida)) {
      guiaEl.innerHTML = `${errorGuia ? `<div class="trade-error-box">${esc(errorGuia)}</div>` : ''}<div class="panel pj-guia-picker">
        <div class="pj-guia-picker-head">
          <div class="panel-title"><span>${tx`Elige una guía o personaje de referencia`}</span></div>
          ${btnImportar}
        </div>
        <p class="c-muted">${tx`Al activar una guía o personaje verás aquí qué mejorar a continuación, y además se compararán sus items, skills y árbol directamente contra los tuyos.`}</p>
        <div class="pj-guia-picker-list">${guiasLista.map((g) => {
          const badge = g.tipo === 'pob'
            ? ` <span class="tag tag-gold">${tx`Personaje PoB2`}</span>`
            : g.importada
              ? ` <span class="tag">${tx`Importada`}</span>`
              : '';
          const sub = g.subtitulo
            ? `<span class="c-muted">${esc(g.subtitulo)}</span>`
            : g.autor
              ? `<span class="c-muted">${tx`Guía de ${g.autor}`}</span>`
              : '';
          return `<div class="pj-guia-opt-wrap">
            <button type="button" class="pj-guia-opt" data-pj-elegir-guia="${esc(g.archivo)}">
              <strong>${esc(g.nombre)}${badge}</strong>
              ${sub}
            </button>
            ${g.importada && op.borrarGuia ? `<button type="button" class="btn-icon-clear pj-guia-opt-del" data-pj-borrar-guia="${esc(g.archivo)}" title="${tx`Borrar guía importada`}" aria-label="${tx`Borrar guía importada`}">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>
              </svg>
            </button>` : ''}
          </div>`;
        }).join('')}</div>
      </div>`;
      return;
    }
    if (cargandoGuia) {
      guiaEl.innerHTML = `<div class="panel pj-empty"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Comparando con PoB2…`}</span></div>`;
      return;
    }
    if (errorGuia) {
      guiaEl.innerHTML = `<div class="trade-error-box">${esc(errorGuia)}</div>`;
      return;
    }
    if (!guiaActual) return;
    const { r, c } = guiaActual;
    const meta = guiasLista.find((g) => g.archivo === guiaElegida);
    const inventario = inventarioGuiaHtml();
    guiaEl.innerHTML = `<div class="pj-guia-split${inventario ? '' : ' is-sin-equipo'}">
      ${inventario ? `<div class="pj-guia-izq" data-pj="guia-inventario">${inventario}</div>` : ''}
      <div class="pj-guia-der">
        ${resumenGuiaHtml(c, meta)}
        ${siguientesHtml(c, op.icono, r.principal)}
      </div>
    </div>
    <div class="pj-lo-backdrop" data-pj="guia-pieza-modal" hidden>
      <div class="panel pj-lo-modal pj-guia-pieza-modal" role="dialog" aria-modal="true" aria-labelledby="pj-guia-pieza-title">
        <div class="pj-lo-modal-head">
          <h2 id="pj-guia-pieza-title" data-pj="guia-pieza-titulo">${tx`Pieza de la guía`}</h2>
          <button type="button" class="btn-icon-clear" data-pj="guia-pieza-cerrar" aria-label="${tx`Cerrar`}">×</button>
        </div>
        <div class="pj-lo-modal-body pj-guia-pieza-cuerpo"><div data-pj="guia-detalle">${detalleGuiaHtml()}</div><div data-pj="guia-buscar"></div></div>
      </div>
    </div>`;
    if (piezaGuiaSel >= 0) {
      const modal = guiaEl.querySelector<HTMLElement>('[data-pj="guia-pieza-modal"]');
      if (modal) modal.hidden = false;
    }
    ponerBuscarGuia();
    rellenarGuia(guiaEl);
  }

  // El panel de búsqueda se crea una vez y se vuelve a colgar cada vez que se repinta la guía.
  let cajaBuscarGuia: HTMLElement | null = null;
  let buscarGuia: BuscarGuia | null = null;
  function ponerBuscarGuia(): void {
    const sitio = guiaEl.querySelector<HTMLElement>('[data-pj="guia-buscar"]');
    const p = guiaActual?.c.equipo[piezaGuiaSel];
    const con = Boolean(op.crearBuscarGuia && p && !p.unico && (p.base || p.fichaGuia?.base));
    guiaEl.querySelector('.pj-guia-pieza-modal')?.classList.toggle('con-buscar', con);
    if (!sitio) return;
    sitio.hidden = !con;
    if (!con) return;
    if (!cajaBuscarGuia) {
      cajaBuscarGuia = document.createElement('div');
      cajaBuscarGuia.id = 'buscar-guia';
      cajaBuscarGuia.className = 'panel';
      buscarGuia = op.crearBuscarGuia!(cajaBuscarGuia);
      buscarGuia.alExcluir((pieza, propias, excluidas) => {
        const i = guiaActual?.c.equipo.indexOf(pieza) ?? -1;
        if (i < 0) return;
        const set = desmarcadasGuia.get(i) ?? new Set<string>();
        for (const clave of propias) {
          if (excluidas.has(clave)) set.add(clave);
          else set.delete(clave);
        }
        if (set.size) desmarcadasGuia.set(i, set);
        else desmarcadasGuia.delete(i);
        guiaEl.querySelectorAll<HTMLElement>(`[data-guia-card="${i}"] [data-guia-sel]`).forEach((el) => marcarSelGuia(el, set.has(el.dataset.guiaSel!)));
      });
    }
    sitio.append(cajaBuscarGuia);
    void buscarGuia!.mostrar(p!, desmarcadasGuia.get(piezaGuiaSel));
  }

  function marcarSelGuia(el: HTMLElement, excluido: boolean): void {
    el.classList.toggle('is-sin', excluido);
    el.setAttribute('aria-pressed', String(excluido));
    el.title = excluido
      ? tx('Pulsa para volver a incluir en la búsqueda en Trade')
      : tx('Pulsa para tachar y excluir de la búsqueda en Trade');
  }

  function inventarioGuiaHtml(): string {
    if (!guiaActual) return '';
    return equipoGuiaInventarioHtml(guiaActual.c, {
      icono: op.icono, unicos: guiaActual.r.fichas?.unicos, seleccionada: piezaGuiaSel, modo: modoGuia, set: setGuia,
    });
  }

  function detalleGuiaHtml(): string {
    const p = guiaActual?.c.equipo[piezaGuiaSel];
    if (!guiaActual || !p) return '';
    return guiaPiezaSeleccionadaHtml(p.hueco, guiaActual.c, montadasGuia.get(piezaGuiaSel), p.unico ? guiaActual.r.fichas?.unicos?.[p.unico] : undefined, {
      indice: piezaGuiaSel, interactiva: true, desmarcadas: desmarcadasGuia.get(piezaGuiaSel),
    });
  }

  function pintarInventarioGuia(): void {
    const caja = guiaEl.querySelector<HTMLElement>('[data-pj="guia-inventario"]');
    if (!caja) return;
    caja.innerHTML = inventarioGuiaHtml();
    rellenarGuia(caja);
  }

  /** Elige una pieza del inventario de la guía (-1, ninguna) y abre/cierra su modal sin repintar el inventario. */
  function elegirPiezaGuia(i: number): void {
    const detalle = guiaEl.querySelector<HTMLElement>('[data-pj="guia-detalle"]');
    const modal = guiaEl.querySelector<HTMLElement>('[data-pj="guia-pieza-modal"]');
    const titulo = guiaEl.querySelector<HTMLElement>('[data-pj="guia-pieza-titulo"]');
    if (!detalle || !modal) return;
    piezaGuiaSel = i;
    ficha.cerrar();
    guiaEl.querySelectorAll<HTMLElement>('[data-pj-guia-hueco]').forEach((b) => {
      const sel = Number(b.dataset.pjGuiaHueco) === i;
      b.setAttribute('aria-pressed', String(sel));
      (b.closest('.pj-doll-slot') ?? b).classList.toggle('is-selected', sel);
    });
    if (i < 0) {
      modal.hidden = true;
      detalle.innerHTML = '';
      return;
    }
    const p = guiaActual?.c.equipo[i];
    if (titulo && p) titulo.textContent = `${tx('Según la guía')} · ${traducirHueco(p.hueco)}`;
    detalle.innerHTML = detalleGuiaHtml();
    modal.hidden = false;
    ponerBuscarGuia();
    rellenarGuia(detalle);
  }

  /** Calcula con PoB2 los cambios que haya dentro de `raiz` y guarda las piezas que monta. */
  function rellenarGuia(raiz: HTMLElement): void {
    if (!guiaActual) return;
    const { c } = guiaActual;
    const clave = claveGuiaPintada;
    void rellenarCambios(raiz, op.calcularCambiosGuia, () => clave === claveGuiaPintada, (el, { pieza }) => {
      const donde = el.closest<HTMLElement>('li, [data-guia-card], [data-pj-guia-hueco]');
      const i = Number(donde?.dataset.guiaCard ?? donde?.dataset.pjGuiaHueco ?? donde?.querySelector<HTMLElement>('[data-guia-pieza]')?.dataset.guiaPieza);
      if (!pieza || !donde || !c.equipo[i]) return;
      montadasGuia.set(i, pieza);
      const frente = donde.querySelector('[data-guia-frente]');
      if (frente && !c.equipo[i].unico && !c.equipo[i].fichaGuia) {
        frente.innerHTML = frentePiezaHtml(c.equipo[i], pieza, true, desmarcadasGuia.get(i));
      }
      const marcas = marcasPieza(c.equipo[i], pieza);
      donde.querySelectorAll<HTMLElement>('[data-guia-marca]').forEach((m) => { m.innerHTML = marcas[Number(m.dataset.guiaMarca)]; });
    });
  }

  function pintarVacio(mensaje: string, cargando = false, error = false): void {
    ficha.cerrar();
    const cuerpo = cargando
      ? `<div class="panel pj-empty"><span class="trade-spinner" aria-hidden="true"></span><span>${esc(mensaje)}</span></div>`
      : error
        ? `<div class="trade-error-box">${esc(mensaje)}</div>`
        : `<div class="panel pj-empty"><p>${esc(mensaje)}</p><button type="button" class="btn-primary" data-pj-abrir-importar>${tx`Importar código o enlace`}</button></div>`;
    statsEl.innerHTML = cargando
      ? `<div class="panel pj-stats-panel"><p class="c-muted">${esc(mensaje)}</p></div>`
      : '';
    equipoEl.innerHTML = cuerpo;
    if (herramientasColEl) herramientasColEl.innerHTML = '';
    skillsEl.innerHTML = cuerpo;
    arbolEl.innerHTML = cuerpo;
    if (optimizadorEl) optimizadorEl.innerHTML = cuerpo;
    mapaArbol = null;
    pintarGuiaTab();
  }

  function pintarDatos(): void {
    if (!datos) return;
    ficha.cerrar();
    pintarCabecera();
    pintarStats();
    pintarEquipo();
    pintarSkills();
    pintarArbol();
    pintarGuiaTab();
    pintarOptimizador();
  }

  async function cargarGuiaActiva(): Promise<void> {
    const est = op.estadoBuilds();
    if (!est.instalado || !est.buildActiva || !guiaElegida || !guiasLista.some((g) => g.archivo === guiaElegida)) {
      guiaActual = null;
      errorGuia = '';
      cargandoGuia = false;
      claveGuiaPintada = '';
      montadasGuia.clear();
      desmarcadasGuia.clear();
      piezaGuiaSel = -1;
      setGuia = 1;
      if (datos) {
        pintarEquipo();
        pintarSkills();
        pintarArbol();
      }
      pintarGuiaTab();
      return;
    }
    const mio = ++seqCompGuia;
    cargandoGuia = true;
    errorGuia = '';
    pintarGuiaTab();
    try {
      const r = await op.compararGuia(guiaElegida);
      if (mio !== seqCompGuia) return;
      guiaActual = { r, c: compararGuia(r) };
      cargandoGuia = false;
      claveGuiaPintada = `${guiaElegida}:${Date.now()}`;
      montadasGuia.clear();
      desmarcadasGuia.clear();
      piezaGuiaSel = -1;
      setGuia = 1;
      if (datos) {
        pintarEquipo();
        pintarSkills();
        pintarArbol();
      }
      pintarGuiaTab();
    } catch (e) {
      if (mio !== seqCompGuia) return;
      guiaActual = null;
      cargandoGuia = false;
      errorGuia = e instanceof Error ? e.message : String(e);
      pintarGuiaTab();
    }
  }

  async function actualizarListaGuias(forzarComparacion = false): Promise<void> {
    const mio = ++seqGuias;
    let nuevas: Guia[] | null = null;
    try {
      nuevas = await op.guias();
    } catch {
      nuevas = null;
    }
    if (mio !== seqGuias) return;
    const previas = JSON.stringify(guiasLista);
    guiasLista = nuevas ?? [];
    if (guiaElegida && !guiasLista.some((g) => g.archivo === guiaElegida)) {
      guiaElegida = '';
    }
    pintarSelectorGuia();
    if (forzarComparacion || previas !== JSON.stringify(guiasLista) || (guiaElegida && !guiaActual)) {
      await cargarGuiaActiva();
    } else {
      pintarGuiaTab();
    }
  }

  function seleccionarGuia(archivo: string): void {
    guiaElegida = archivo;
    try { localStorage.setItem(CLAVE_GUIA, archivo); } catch { /* noop */ }
    pintarSelectorGuia();
    void cargarGuiaActiva();
  }

  // Eventos de cabecera: Builds, Loadouts y Guías se gestionan desde sus desplegables y modales.
  releerBtn.addEventListener('click', async () => {
    releerBtn.disabled = true;
    releerBtn.classList.add('is-girando');
    try {
      await op.releer();
      claveLeida = '';
      await actualizar(true);
    } catch {
      /* si falla la lectura, se ve el aviso en cabecera */
    } finally {
      releerBtn.disabled = false;
      releerBtn.classList.remove('is-girando');
    }
  });

  // Eventos delegados de todo Personaje (Equipo, Skills, Árbol, Guía)
  raizVista.addEventListener('click', (e) => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    if (t.closest('[data-pj-abrir-importar]')) {
      abrirModalBuilds();
      return;
    }
    if (t.closest('[data-pj-abrir-importar-guia]')) {
      abrirModalGuias();
      return;
    }
    const btnElegirGuia = t.closest<HTMLButtonElement>('[data-pj-elegir-guia]');
    if (btnElegirGuia) {
      seleccionarGuia(btnElegirGuia.dataset.pjElegirGuia!);
      return;
    }
    const btnBorrarGuia = t.closest<HTMLButtonElement>('[data-pj-borrar-guia]');
    if (btnBorrarGuia && op.borrarGuia) {
      const archivo = btnBorrarGuia.dataset.pjBorrarGuia!;
      btnBorrarGuia.disabled = true;
      void op.borrarGuia(archivo).then(() => {
        guiasLista = guiasLista.filter((g) => g.archivo !== archivo);
        if (guiaElegida === archivo) {
          seleccionarGuia('');
        } else {
          pintarSelectorGuia();
          pintarGuiaTab();
        }
      }).catch((err) => {
        errorGuia = err instanceof Error ? err.message : String(err);
        pintarGuiaTab();
      });
      return;
    }
    if (t.closest('[data-pj-quitar-guia]')) {
      seleccionarGuia('');
      return;
    }
    const btnIrTab = t.closest<HTMLButtonElement>('[data-pj-ir-tab]');
    if (btnIrTab) {
      op.irASubtab(btnIrTab.dataset.pjIrTab!);
      return;
    }
    const btnSet = t.closest<HTMLButtonElement>('[data-pj-set]');
    if (btnSet && datos) {
      setActivo = Number(btnSet.dataset.pjSet) || 1;
      pintarEquipo();
      return;
    }
    // Cerrar modal de pieza de guía (botón × o clic fuera)
    if (t.closest('[data-pj="guia-pieza-cerrar"]') || t.matches('[data-pj="guia-pieza-modal"]')) {
      elegirPiezaGuia(-1);
      return;
    }
    // Inventario de la guía: elegir pieza (abre modal), set de armas y vista
    const btnGuiaHueco = t.closest<HTMLButtonElement>('[data-pj-guia-hueco]');
    if (btnGuiaHueco) {
      const i = Number(btnGuiaHueco.dataset.pjGuiaHueco);
      elegirPiezaGuia(i === piezaGuiaSel ? -1 : i);
      return;
    }
    const btnGuiaSet = t.closest<HTMLButtonElement>('[data-pj-guia-set]');
    if (btnGuiaSet) {
      setGuia = Number(btnGuiaSet.dataset.pjGuiaSet) || 1;
      pintarInventarioGuia();
      return;
    }
    const btnGuiaModo = t.closest<HTMLButtonElement>('[data-pj-guia-modo]');
    if (btnGuiaModo) {
      modoGuia = btnGuiaModo.dataset.pjGuiaModo === 'lista' ? 'lista' : 'doll';
      try { localStorage.setItem(CLAVE_MODO_GUIA, modoGuia); } catch { /* noop */ }
      pintarInventarioGuia();
      return;
    }
    const btnModo = t.closest<HTMLButtonElement>('[data-pj-modo-equipo]');
    if (btnModo && datos) {
      modoEquipo = btnModo.dataset.pjModoEquipo === 'lista' ? 'lista' : 'doll';
      try { localStorage.setItem(CLAVE_MODO_EQUIPO, modoEquipo); } catch { /* noop */ }
      pintarEquipo();
      return;
    }
    const btnPin = t.closest<HTMLButtonElement>('[data-pj-pin]');
    if (btnPin && datos) {
      const id = btnPin.dataset.pjPin!;
      if (statsPins.has(id)) statsPins.delete(id);
      else statsPins.add(id);
      try { localStorage.setItem(CLAVE_STATS_PINS, JSON.stringify([...statsPins])); } catch { /* noop */ }
      pintarStats();
      return;
    }
    const btnDesglose = t.closest<HTMLButtonElement>('[data-pj-desglose]');
    if (btnDesglose && datos) {
      const html = desgloseStatHtml(btnDesglose.dataset.pjDesglose!, datos);
      if (html) ficha.alternar(btnDesglose, html);
      return;
    }
    const btnParte = t.closest<HTMLButtonElement>('[data-pj-parte]');
    if (btnParte && datos && op.cambiarHabilidadRapida) {
      const parte = Number(btnParte.dataset.pjParte);
      if (parte > 0) {
        statsEl.classList.add('is-recalculating');
        void op.cambiarHabilidadRapida(datos.habilidad, datos.principal, parte).then(() => {
          claveLeida = '';
          return actualizar(true);
        }).finally(() => statsEl.classList.remove('is-recalculating'));
      }
      return;
    }
    const btnOptPrio = t.closest<HTMLButtonElement>('[data-pj-opt-prio]');
    if (btnOptPrio) {
      const p = btnOptPrio.dataset.pjOptPrio;
      if (p === 'dano' || p === 'defensa' || p === 'equilibrado') {
        prioOpt = p;
        void cargarOptimizador();
      }
      return;
    }
    if (t.closest('[data-pj-opt-recalcular]')) {
      void cargarOptimizador(true);
      return;
    }
    const btnVerNodoNombre = t.closest<HTMLButtonElement>('[data-pj-ver-nodo-nombre]');
    if (btnVerNodoNombre) {
      const nombreNodo = btnVerNodoNombre.dataset.pjVerNodoNombre!;
      if (tabActual !== 'arbol') op.irASubtab('arbol');
      requestAnimationFrame(() => {
        mapaArbol?.destacarNombre?.(nombreNodo);
        arbolEl.querySelector<HTMLElement>('[data-pj="arbol-lienzo"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      return;
    }
    // Clic en un hueco comparado del banner de Stats (p. ej. Anillo 1 / Anillo 2)
    const btnCmpHueco = t.closest<HTMLButtonElement>('[data-pj-cmp-hueco]');
    if (btnCmpHueco) {
      op.elegirHuecoComparado(btnCmpHueco.dataset.pjCmpHueco!);
      return;
    }
    // Clic en una pieza equipada o joya -> abrir modal de Upgrade / Buscar mejora para ese hueco
    const btnElegir = t.closest<HTMLButtonElement>('[data-pj-elegir]');
    if (btnElegir) {
      const hueco = btnElegir.dataset.pjElegir!;
      ficha.cerrar();
      huecoSeleccionado = hueco;
      pintarEquipo();
      op.buscarMejoraEnHueco(hueco);
      abrirModalMejora();
      return;
    }
    // Clic en Frasco o Charm -> ficha PoE2 solo lectura
    const btnPieza = t.closest<HTMLButtonElement>('[data-pj-pieza]');
    if (btnPieza && datos) {
      const h = datos.equipo[Number(btnPieza.dataset.pjPieza)];
      if (h?.pieza) {
        ficha.alternar(btnPieza, fichaItemHtml(h.pieza, etiquetaHuecoEquipo(h), iconoItem(h.pieza)));
      }
      return;
    }
    // Clic en gema de Skills (con ilustración propia + origen + cálculo asíncrono «Si la desactivas»)
    const btnGema = t.closest<HTMLButtonElement>('[data-pj-gema]');
    if (btnGema && datos) {
      const clave = btnGema.dataset.pjGema!;
      const nombre = btnGema.dataset.pjGemaNombre ?? '';
      const color = Number(btnGema.dataset.pjGemaColor) || undefined;
      const efectoId = btnGema.dataset.pjGemaEfecto || undefined;
      const origen = btnGema.dataset.pjGemaOrigen || undefined;
      const rutaLocal = btnGema.dataset.pjGemaRuta || undefined;
      const grupo = Number(btnGema.dataset.pjGemaGrupo) || 0;
      const idx = Number(btnGema.dataset.pjGemaIdx) || 0;
      const activa = btnGema.dataset.pjGemaActiva === '1';
      const lineas = datos.fichasGemas?.[clave];
      const pedirImpacto = Boolean(activa && grupo > 0 && idx > 0 && op.leerImpactoGema);
      const abierta = ficha.alternar(btnGema, fichaGemaHtml(nombre, lineas, urlGema(nombre, rutaLocal), color, {
        efectoId,
        origen,
        impactoHtml: pedirImpacto ? `<span class="c-muted">${tx`Calculando impacto…`}</span>` : undefined,
      }));
      if (abierta && pedirImpacto && op.leerImpactoGema) {
        void op.leerImpactoGema(grupo, idx)
          .then((imp) => ficha.rellenar(btnGema, '[data-gem-impacto]', impactoGemaHtml(imp)))
          .catch(() => ficha.rellenar(btnGema, '[data-gem-impacto]', ''));
      }
      return;
    }
    // Clic en un mod o propiedad de una pieza de la guía -> tachar para excluirlo de Trade (o volver a incluirlo)
    const btnSelGuia = t.closest<HTMLElement>('[data-guia-sel]');
    if (btnSelGuia) {
      const card = btnSelGuia.closest<HTMLElement>('[data-guia-card]');
      const idx = card ? Number(card.dataset.guiaCard) : NaN;
      const clave = btnSelGuia.dataset.guiaSel!;
      if (Number.isFinite(idx)) {
        const set = desmarcadasGuia.get(idx) ?? new Set<string>();
        if (set.has(clave)) set.delete(clave);
        else set.add(clave);
        if (set.size) desmarcadasGuia.set(idx, set);
        else desmarcadasGuia.delete(idx);
        marcarSelGuia(btnSelGuia, set.has(clave));
        if (idx === piezaGuiaSel) buscarGuia?.alternar(clave, !set.has(clave));
      }
      return;
    }
    // Clic en craftear uno igual de una pieza de la guía -> carga base y mods en el Planificador
    const btnCraftGuia = t.closest<HTMLButtonElement>('[data-guia-craft]');
    if (btnCraftGuia && guiaActual) {
      const idx = Number(btnCraftGuia.dataset.guiaCraft);
      const pieza = guiaActual.c.equipo[idx];
      if (pieza && op.craftearPiezaGuia) {
        btnCraftGuia.disabled = true;
        void op.craftearPiezaGuia(pieza).finally(() => { btnCraftGuia.disabled = false; });
      }
      return;
    }
    // Clic en trade de una pieza de la guía -> abre Trade con los mods y propiedades seleccionados en la tarjeta
    const btnTradeGuia = t.closest<HTMLButtonElement>('[data-guia-trade]');
    if (btnTradeGuia && guiaActual) {
      const idx = Number(btnTradeGuia.dataset.guiaTrade);
      const pieza = guiaActual.c.equipo[idx];
      if (pieza) {
        btnTradeGuia.disabled = true;
        const desmarcadas = desmarcadasGuia.get(idx);
        void op.buscarPiezaGuia(pieza, desmarcadas ? { desmarcadas } : undefined).finally(() => { btnTradeGuia.disabled = false; });
      }
      return;
    }
    const btnOptSup = t.closest<HTMLButtonElement>('[data-pj-opt-sup]');
    if (btnOptSup && resultadoOpt) {
      const sup = resultadoOpt.supports[Number(btnOptSup.dataset.pjOptSup)];
      if (sup) {
        ficha.alternar(btnOptSup, fichaGemaHtml(sup.nombre, sup.ficha, urlGema(sup.nombre, sup.iconoRuta), sup.color));
      }
      return;
    }
    // Clic en gema o pieza de la guía
    const btnVerGuia = t.closest<HTMLElement>('.guia-ver');
    if (btnVerGuia && guiaActual) {
      const { r, c } = guiaActual;
      const { guiaGema: gema, guiaPieza } = btnVerGuia.dataset;
      if (gema) {
        const fichaMia = datos && Object.entries(datos.fichasGemas ?? {}).find(([k]) => k.startsWith(`${gema}#`))?.[1];
        ficha.alternar(btnVerGuia, fichaGemaHtml(gema, r.fichas?.gemas?.[gema] ?? fichaMia ?? undefined, urlGema(gema)));
      } else if (guiaPieza !== undefined) {
        const pieza = c.equipo[Number(guiaPieza)];
        if (pieza) {
          ficha.alternar(btnVerGuia, fichaPiezaHtml(pieza, pieza.unico ? r.fichas?.unicos?.[pieza.unico] : undefined, iconoItem, montadasGuia.get(Number(guiaPieza))));
        }
      }
      return;
    }
    // Clic en pasiva de la guía -> ir a Árbol y enfocar nodos
    const btnGuiaIds = t.closest<HTMLElement>('[data-guia-ids]');
    if (btnGuiaIds) {
      const ids = btnGuiaIds.dataset.guiaIds!.split(' ').filter(Boolean);
      if (tabActual !== 'arbol') op.irASubtab('arbol');
      requestAnimationFrame(() => {
        mapaArbol?.destacar(ids);
        arbolEl.querySelector<HTMLElement>('[data-pj="arbol-lienzo"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      return;
    }
    // Clic en pasiva propia del árbol
    const btnNodo = t.closest<HTMLButtonElement>('[data-pj-nodo]');
    if (btnNodo && mapaArbol) {
      mapaArbol.destacar([btnNodo.dataset.pjNodo!]);
      arbolEl.querySelector<HTMLElement>('[data-pj="arbol-lienzo"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  statsEl.addEventListener('change', (e) => {
    const sel = (e.target as HTMLElement | null)?.closest<HTMLSelectElement>('[data-pj-rapida="habilidad"]');
    if (!sel || !op.cambiarHabilidadRapida) return;
    const opt = sel.selectedOptions[0];
    statsEl.classList.add('is-recalculating');
    void op.cambiarHabilidadRapida(sel.value, opt?.dataset.nombre ?? opt?.textContent ?? undefined, undefined).then(() => {
      claveLeida = '';
      return actualizar(true);
    }).finally(() => statsEl.classList.remove('is-recalculating'));
  });

  statsEl.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.dataset.pjStatGrupo) return;
    if (d.open) statsPlegados.delete(d.dataset.pjStatGrupo);
    else statsPlegados.add(d.dataset.pjStatGrupo);
    try { localStorage.setItem(CLAVE_STATS_PLEGADOS, JSON.stringify([...statsPlegados])); } catch { /* noop */ }
  }, true);

  arbolEl.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.dataset.guiaPlegado) return;
    if (d.open) abiertosArbolGuia.add(d.dataset.guiaPlegado);
    else abiertosArbolGuia.delete(d.dataset.guiaPlegado);
  }, true);

  equipoEl.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.classList.contains('pj-doll-img')) return;
    img.remove();
  }, true);

  guiaEl.addEventListener('error', (e) => {
    if (e.target instanceof HTMLImageElement) e.target.remove();
  }, true);

  arbolEl.addEventListener('input', (e) => {
    const input = (e.target as HTMLElement | null)?.closest<HTMLInputElement>('[data-pj="arbol-buscar"]');
    if (!input || !datos || guiaActual) return;
    filtroArbol = input.value;
    const listas = arbolEl.querySelector<HTMLElement>('[data-pj="arbol-listas"]');
    if (listas) listas.innerHTML = pasivasResumenHtml(datos, filtroArbol);
  });

  guiaEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const sel = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-guia-sel]');
    if (!sel) return;
    e.preventDefault();
    sel.click();
  });

  // Al volver del juego puede haber guías nuevas en el planificador; Esc deselecciona la pieza activa.
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => { if (visible()) void actualizarListaGuias(); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !visible()) return;
      if (mejoraModalEl && !mejoraModalEl.hidden) {
        cerrarModalMejora();
        return;
      }
      const enGuia = tabActual === 'guia' && piezaGuiaSel >= 0;
      if (!enGuia && (tabActual !== 'equipo' || !huecoSeleccionado)) return;
      if (document.querySelector(':popover-open, #cmd-palette-backdrop:not([hidden])')) return;
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLSelectElement) return;
      if (enGuia) { elegirPiezaGuia(-1); return; }
      huecoSeleccionado = '';
      pintarEquipo();
      op.buscarMejoraEnHueco('');
    });
  }

  async function actualizar(forzar = false): Promise<void> {
    pintarCabecera();
    if (!visible()) return;
    const est = op.estadoBuilds();
    if (!est.instalado) {
      datos = null;
      claveLeida = '';
      guiaActual = null;
      pintarVacio(tx('Instala Path of Building 2 o descarga su motor en Ajustes › Builds para ver las stats, equipo, skills y árbol de tu personaje.'));
      return;
    }
    if (!est.buildActiva) {
      datos = null;
      claveLeida = '';
      guiaActual = null;
      pintarVacio(tx('Aún no has cargado ningún personaje. Importa un código de PoB2 / poe.ninja o un enlace de pobb.in / pastebin.com.'));
      return;
    }
    const actual = est.builds.find((b) => b.ruta === est.buildActiva);
    const clave = JSON.stringify([est.buildActiva, actual?.modificada ?? 0]);
    if (!forzar && clave === claveLeida && datos) {
      void actualizarListaGuias();
      return;
    }

    const turno = ++seq;
    if (!datos || clave !== claveLeida) {
      if (datos && forzar) {
        statsEl.classList.add('is-recalculating');
      } else {
        pintarVacio(tx('Cargando personaje con PoB2…'), true);
      }
    }
    try {
      const res = await op.leer();
      if (turno !== seq) return;
      statsEl.classList.remove('is-recalculating');
      if (!res) {
        datos = null;
        pintarVacio(tx('No hay ninguna build activa en PoB2.'));
        return;
      }
      const cambioBuild = clave !== claveLeida;
      datos = res;
      claveLeida = clave;
      impactoEquipo = null;
      claveImpacto = '';
      resultadoOpt = null;
      claveOpt = '';
      if (cambioBuild) {
        simSeq++;
        simulacion = null;
        simulando = false;
        huecoSeleccionado = '';
        huecoInvSeleccionado = '';
        filtroInv = '';
        errorHerramientas = '';
        loadoutActivoId = 'default';
        itemsOverrideActivos = {};
        escenario = cargarEscenarioPersistido(est.buildActiva);
      }
      if (op.leerItemsOverride) {
        try {
          const ov = await op.leerItemsOverride();
          if (turno !== seq) return;
          itemsOverrideActivos = ov && typeof ov === 'object' ? { ...ov } : {};
          if (Object.keys(escenario.cambios).length === 0 && Object.keys(itemsOverrideActivos).length > 0) {
            let migrado = crearEscenarioVacio();
            for (const [h, txt] of Object.entries(itemsOverrideActivos)) {
              const p = parsearTextoItemInventario(txt, h);
              migrado = aplicarCambioEscenario(migrado, h, {
                accion: 'equipar',
                piezaId: `mig-${h}`,
                texto: txt,
                nombre: p?.nombre ?? traducirHueco(h),
                base: p?.base,
                rareza: p?.rareza,
              });
            }
            escenario = migrado;
            guardarEscenarioPersistido(est.buildActiva, escenario);
          }
        } catch {
          /* mantener estado actual */
        }
      }
      setActivo = Math.min(Math.max(1, res.setActivo || 1), Math.max(1, res.sets || 1));
      pintarDatos();
      if (Object.keys(escenario.cambios).length > 0) {
        void simularEscenarioActual();
      }
      void actualizarListaGuias(true);
      void cargarImpactoEquipo(true);
      if (tabActual === 'optimizador') void cargarOptimizador(true);
    } catch (e) {
      if (turno !== seq) return;
      statsEl.classList.remove('is-recalculating');
      datos = null;
      pintarVacio(e instanceof Error ? e.message : String(e), false, true);
    }
  }

  return {
    actualizar,
    refrescarCabecera() {
      claveLeida = '';
      pintarCabecera();
      if (visible()) void actualizar(true);
    },
    setSubtab(tab: string) {
      tabActual = tab;
      ficha.cerrar();
      if (visible()) {
        void actualizar().then(() => {
          if (tabActual === 'optimizador') void cargarOptimizador();
        });
      }
    },
    marcarHueco(hueco: string) {
      if (hueco === huecoSeleccionado) return;
      huecoSeleccionado = hueco;
      // Si se elige un arma de otro set (p. ej. al copiar un item), cambiamos al set correspondiente.
      if (hueco.endsWith(' Swap')) setActivo = 2;
      else if (hueco.endsWith(' Set 3')) setActivo = 3;
      else if (hueco === 'Weapon 1' || hueco === 'Weapon 2') setActivo = 1;
      if (datos) pintarEquipo();
    },
    mostrarComparacion(comp: ComparacionStats | null) {
      // Se repite al repintar: solo un item distinto le quita el sitio a la prueba activa.
      if (comp && comp.itemNombre !== comparacionActual?.itemNombre) pruebaMasReciente = false;
      comparacionActual = comp;
      if (datos) pintarStats();
    },
    agregarAlCarrito(entrada: Omit<CandidatoCarrito, 'id' | 'huella' | 'agregadoEn'>): boolean {
      const b = buildActualClave();
      if (!b || !entrada.texto) return false;
      const lista = agregarCandidatoCarrito(cargarCandidatosCarrito(b), entrada);
      const ok = guardarCandidatosCarrito(b, lista);
      tabHerramientas = 'carrito';
      if (datos) pintarHerramientas();
      return ok;
    },
    refrescarIconos() {
      if (!datos || !visible()) return;
      pintarEquipo();
      pintarInventarioGuia();
    },
  };
}
