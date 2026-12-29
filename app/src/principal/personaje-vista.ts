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
  type ResumenHuecoMejora,
  traducirHueco,
} from '../mejora';
import { simboloVeredictoOverlay } from '../overlay-ui';
import { pareceCodigo } from '../pob-codigo';
import { crearMapaArbol, type NodoMapa } from './arbol-guia';
import { nombreEnemigo } from './calculo-vista';
import { type CambioGuia, marcasPieza, rellenarCambios, type ResultadoCambio } from './cambios-guia';
import { crearFicha, fichaGemaHtml, fichaItemHtml, fichaPiezaHtml } from './fichas-guia';
import type { OpcionesEnlaceTradeGuia } from '../trade-guia';
import {
  deltaPieza,
  deltaSkill,
  equipoGuiaHtml,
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
  craftearPiezaGuia?: (pieza: ComparacionPieza) => Promise<void>;
  leerImpactoEquipo?: () => Promise<ImpactoEquipoPersonaje | null>;
  leerImpactoGema?: (grupo: number, gema: number) => Promise<ImpactoGemaPersonaje | null>;
  leerOptimizador?: (prioridad: 'equilibrado' | 'dano' | 'defensa') => Promise<ResultadoOptimizador | null>;
  cambiarHabilidadRapida?: (habilidad: string | undefined, nombre: string | undefined, parte?: number) => Promise<void>;
  irASubtab: (tab: string) => void;
  buscarMejoraEnHueco: (hueco: string) => void;
  elegirHuecoComparado: (hueco: string) => void;
  icono: (nombre: string, rareza: 'Unique' | 'Gem' | 'Currency') => string | undefined;
}

const CLAVE_GUIA = 'onmypath.guia';
const CLAVE_STATS_PINS = 'onmypath.pjStatsPins';
const CLAVE_STATS_PLEGADOS = 'onmypath.pjStatsPlegados';
const CLAVE_MODO_EQUIPO = 'onmypath.pjModoEquipo';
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

function tabsArmasHtml(sets: number, setActivo: number): string {
  if (sets <= 1) return '';
  return `<div class="pj-weapon-tabs" role="group" aria-label="${tx`Set de armas`}">
    ${Array.from({ length: sets }, (_, k) => k + 1).map((n) =>
      `<button type="button" class="pj-weapon-tab${n === setActivo ? ' is-active' : ''}" data-pj-set="${n}" title="${esc(tx`Set ${n}`)}">${ROMANOS[n - 1] ?? n}</button>`).join('')}
  </div>`;
}

/** Estado de un hueco del inventario respecto a la guía activa (`ok` si cumple, `todo` si pide cambio). */
function estadoGuiaHueco(hueco: string, comp?: ComparacionGuia): { estado: 'ok' | 'todo'; pieza: ComparacionPieza; indice: number } | undefined {
  if (!comp) return undefined;
  const indice = comp.equipo.findIndex((p) => p.hueco === hueco || p.puesta?.hueco === hueco);
  if (indice < 0) return undefined;
  const pieza = comp.equipo[indice];
  const ok = pieza.unico ? Boolean(pieza.tengo) : pieza.mods.length > 0 && pieza.mods.every((m) => m.estado === 'igual');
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
    <div class="pj-modo-seg" role="group" aria-label="${tx`Vista del equipo`}">
      <button type="button" class="pj-modo-btn${modo === 'doll' ? ' is-active' : ''}" data-pj-modo-equipo="doll" aria-pressed="${modo === 'doll'}">${tx`Inventario`}</button>
      <button type="button" class="pj-modo-btn${modo === 'lista' ? ' is-active' : ''}" data-pj-modo-equipo="lista" aria-pressed="${modo === 'lista'}">${tx`Lista`}</button>
    </div>
    ${masFloja ? `<button type="button" class="pj-weakest-chip" data-pj-elegir="${esc(masFloja)}" title="${esc(tx('Pulsa para buscar mejora en tu pieza más floja'))}">${tx`Más floja:`} <strong>${esc(traducirHueco(masFloja))}</strong></button>` : ''}
  </div>`;

  const joyas = conIndice.filter(({ h }) => Boolean(h.joya));
  const joyasHtml = joyas.length ? `<div class="panel pj-section-panel">
      <div class="panel-title"><span>${tx`Joyas del árbol`}</span><span class="panel-title-right c-muted num">${joyas.filter(({ h }) => h.pieza).length} / ${joyas.length}</span></div>
      <div class="pj-gear-grid is-compact">${joyas.map(({ h }) => tarjetaJoyaHtml(h, iconoUnico, h.hueco === huecoSeleccionado)).join('')}</div>
    </div>` : '';

  if (modo === 'lista') {
    const ordenLista = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt', 'Flask 1', 'Flask 2', 'Charm 1', 'Charm 2', 'Charm 3'];
    const filas = ordenLista.map((clave) => {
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
      <div class="pj-doll-grid" role="region" aria-label="${tx`Equipo`}">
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
      </div>
    </div>${joyasHtml}`;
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

/** Tarjeta de recomendación de la guía para el hueco seleccionado, con el mismo modelo `.item-card` que el resto de la app. */
export function guiaPiezaSeleccionadaHtml(
  hueco: string,
  comp: ComparacionGuia | undefined,
  montada?: FichaItem,
  unico?: FichaItem,
): string {
  const encontrado = estadoGuiaHueco(hueco, comp);
  if (!encontrado) return '';
  const { pieza: p, indice } = encontrado;
  const fichaRef = montada ?? unico;
  const esUnico = Boolean(p.unico);
  const arte = rarezaDeArte(esUnico ? 'unique' : 'rare');
  const rarityCls = esUnico ? 'unique' : 'rare';
  const titulo = p.unico ?? fichaRef?.nombre ?? p.base ?? traducirHueco(p.hueco);
  const baseCruda = fichaRef?.base ?? p.base ?? '';
  const base = baseCruda && baseCruda !== titulo ? baseCruda : '';
  const marca = p.unico && p.tengo
    ? `<span class="guia-marca v-mejora pj-guia-ok" title="${tx('Lo tienes')}" aria-label="${tx('Lo tienes')}">✓</span>`
    : '';
  const btnTrade = p.unico || p.base
    ? `<button type="button" class="trade-whisper-btn btn-trade" data-guia-trade="${indice}" title="${esc(tx`Buscar ${titulo} en el trade`)}" aria-label="${esc(tx`Buscar ${titulo} en el trade`)}">${ICO_BALANZA}</button>`
    : '';
  const subPartes = [
    esUnico ? tx('Único') : tx('Raro'),
    traducirHueco(p.hueco),
    fichaRef?.requisitos ? tx`Requiere ${fichaRef.requisitos}` : '',
  ].filter(Boolean);

  // Cuerpo centrado: si ya llevas el único pedido, muestra su ficha limpia; si no, compara frente a lo equipado.
  let cuerpoMods = '';
  if (p.unico && p.tengo && fichaRef) {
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
    cuerpoMods = frentePiezaHtml(p, fichaRef);
  }
  const notas = p.notas.length
    ? `<div class="pj-guia-notas">${p.notas.map((n) => `<div class="c-muted">${esc(n)}</div>`).join('')}</div>`
    : '';

  const adornos = attrsAdornosArte(adornosDeArte(fichaRef ? { base: fichaRef.base, tipos: fichaRef.tipos } : undefined));

  return `<article class="item-card pj-guia-slot" data-arte="${arte}"${adornos} data-pj-guia-pieza="${indice}">
    <div class="upg-rotulo">${marca}${tx`Según la guía`} · ${esc(traducirHueco(p.hueco))}${btnTrade}</div>
    <div class="item-header rarity-${rarityCls}">
      <h2 class="item-name">${esc(titulo)}</h2>
      ${base ? `<div class="item-base">${esc(base)}</div>` : ''}
    </div>
    <div class="item-sub">${subPartes.map(esc).join(' <span class="cab-sub-sep">·</span> ')}</div>
    <div class="ficha-cuerpo">
      <div class="pj-guia-delta">${deltaPieza(p)}</div>
      <div data-guia-frente>${cuerpoMods}</div>
      ${notas}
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
    ? res.supports.map((s) => {
        const ico = iconoGema(s.nombre, s.iconoRuta) ?? iconoGemaExtra(s.nombre, 'Gem');
        const colorCls = colorGemaCss(s.color);
        return `<li class="pj-opt-item is-sup">
          <div class="pj-opt-sup-lead">
            ${ico ? `<img src="${esc(ico)}" alt="" loading="lazy" draggable="false">` : `<span class="pj-gem-dot ${colorCls}" aria-hidden="true"></span>`}
            <strong class="${colorCls}">${esc(s.nombre)}</strong>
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
    `<button type="button" class="panel pj-guia-kpi" data-pj-ir-tab="${tab}">
      <span class="pj-guia-kpi-title">${esc(titulo)}</span>
      <strong class="num${total > 0 && ok === total ? ' c-good' : ''}">${total ? `${ok} / ${total}` : '—'}</strong>
      <span class="pj-guia-kpi-link">${esc(accion)} ›</span>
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

  return `<div class="pj-guia-resumen">
    <div class="pj-guia-resumen-head">
      <div class="pj-guia-resumen-title">
        <strong>${esc(guia?.nombre ?? tx('Guía'))}</strong>
        ${badge}
        ${detalle}
      </div>
      <div class="pj-guia-resumen-actions">
        <button type="button" class="btn-link" data-pj-abrir-importar-guia>${tx`Importar guía`}</button>
        ${guia?.importada ? `<button type="button" class="btn-link pj-guia-del-link" data-pj-borrar-guia="${esc(guia.archivo)}">${tx`Borrar guía importada`}</button>` : ''}
        <button type="button" class="btn-link" data-pj-quitar-guia>${tx`Quitar guía`}</button>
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
  let importAbierto = false;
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
  let importModo: 'build' | 'guia' = 'build';
  let claveGuiaPintada = '';
  const montadasGuia = new Map<number, FichaItem>();
  const desmarcadasGuia = new Map<number, Set<string>>();
  const abiertosArbolGuia = new Set(['p-faltan']);

  const raizVista = cabeceraEl.closest<HTMLElement>('.view-section') ?? cabeceraEl;
  const optimizadorEl = raizVista.querySelector<HTMLElement>('#personaje-optimizador');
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
        <div class="pj-field" data-pj="build-wrap" hidden>
          <span class="pj-field-label">${tx`Build`}</span>
          <div class="pj-field-row">
            <select data-pj="selector" aria-label="${tx`Build activa`}"></select>
            <button type="button" class="btn-icon-clear" data-pj="borrar-build" title="${tx`Borrar esta build pegada`}" aria-label="${tx`Borrar esta build pegada`}" hidden>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>
              </svg>
            </button>
            <button type="button" class="aj-ico" data-pj="releer" title="${tx`Volver a leer PoB2 y la build`}" aria-label="${tx`Actualizar build`}" hidden><span aria-hidden="true">↻</span></button>
          </div>
        </div>
        <label class="pj-field" data-pj="guia-wrap" hidden>
          <span class="pj-field-label">${tx`Guía`}</span>
          <select data-pj="guia" aria-label="${tx`Guía activa`}" title="${tx`Comparar tu personaje con una guía del planificador`}"></select>
        </label>
        <button type="button" class="pj-import-toggle" data-pj="toggle-importar" title="${tx`Importar tu personaje o una guía para comparar`}">${tx`Importar`}</button>
      </div>
    </div>
    <form class="panel pj-import-bar" data-pj="import-form" hidden>
      <div class="pj-import-head">
        <div class="pj-import-tabs" role="tablist" aria-label="${tx`Qué quieres importar`}">
          <button type="button" role="tab" class="pj-import-tab is-active" data-pj-import-modo="build" aria-selected="true">${tx`Mi personaje`}</button>
          <button type="button" role="tab" class="pj-import-tab" data-pj-import-modo="guia" aria-selected="false">${tx`Guía para comparar`}</button>
        </div>
        <button type="button" class="btn-link" data-pj="import-cancelar">${tx`Cerrar`}</button>
      </div>
      <p class="pj-import-desc c-muted" data-pj="import-desc"></p>
      <div class="pj-import-fields">
        <input type="text" data-pj="import-codigo" placeholder="${tx`Pega código de PoB2 / poe.ninja o enlace de pobb.in / pastebin.com`}" autocomplete="off" spellcheck="false" aria-label="${tx`Código o enlace de la build`}">
        <input type="text" data-pj="import-nombre" maxlength="60" placeholder="${tx`Nombre (opcional)`}" autocomplete="off" spellcheck="false" aria-label="${tx`Nombre de la build`}">
        <button type="submit" class="btn-primary" data-pj="import-btn">${tx`Guardar personaje`}</button>
      </div>
      <label class="pj-import-check" data-pj="import-mantener-wrap">
        <input type="checkbox" data-pj="import-mantener-calculo" checked>
        <span>${tx`Mantener mi Cálculo (habilidad, enemigo y condiciones de la build actual)`}</span>
      </label>
      <div class="pj-import-file" data-pj="import-guia-file-wrap" hidden>
        <span class="c-muted">${tx`¿Tienes un archivo .build del planificador del juego?`}</span>
        <button type="button" data-pj="import-guia">${tx`Elegir archivo .build`}</button>
        <input type="file" data-pj="guia-archivo" accept=".build" hidden>
      </div>
      <div class="pj-import-status c-muted" data-pj="import-estado" role="status" hidden></div>
    </form>`;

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
  const selectorEl = cabeceraEl.querySelector<HTMLSelectElement>('[data-pj="selector"]')!;
  const borrarBuildBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="borrar-build"]')!;
  const releerBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="releer"]')!;
  const guiaWrapEl = cabeceraEl.querySelector<HTMLElement>('[data-pj="guia-wrap"]')!;
  const guiaSelectEl = cabeceraEl.querySelector<HTMLSelectElement>('[data-pj="guia"]')!;
  const toggleImportBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="toggle-importar"]')!;
  const importForm = cabeceraEl.querySelector<HTMLFormElement>('[data-pj="import-form"]')!;
  const importTabBuild = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj-import-modo="build"]')!;
  const importTabGuia = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj-import-modo="guia"]')!;
  const importDesc = cabeceraEl.querySelector<HTMLElement>('[data-pj="import-desc"]')!;
  const importCodigo = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="import-codigo"]')!;
  const importNombre = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="import-nombre"]')!;
  const importMantenerWrap = cabeceraEl.querySelector<HTMLElement>('[data-pj="import-mantener-wrap"]')!;
  const importMantener = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="import-mantener-calculo"]')!;
  const importBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="import-btn"]')!;
  const importGuiaFileWrap = cabeceraEl.querySelector<HTMLElement>('[data-pj="import-guia-file-wrap"]')!;
  const importGuiaBtn = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="import-guia"]')!;
  const guiaArchivo = cabeceraEl.querySelector<HTMLInputElement>('[data-pj="guia-archivo"]')!;
  const importCancel = cabeceraEl.querySelector<HTMLButtonElement>('[data-pj="import-cancelar"]')!;
  const importEstado = cabeceraEl.querySelector<HTMLElement>('[data-pj="import-estado"]')!;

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

  function pintarSelectorGuia(): void {
    const est = op.estadoBuilds();
    if (!est.instalado || !est.buildActiva || !guiasLista.length) {
      guiaWrapEl.hidden = true;
      return;
    }
    guiaWrapEl.hidden = false;
    guiaSelectEl.innerHTML = `<option value="">${tx`Sin guía`}</option>` + guiasLista
      .map((g) => `<option value="${esc(g.archivo)}"${g.archivo === guiaElegida ? ' selected' : ''}>${esc(g.nombre)}</option>`)
      .join('');
    guiaSelectEl.value = guiasLista.some((g) => g.archivo === guiaElegida) ? guiaElegida : '';
  }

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

    const cuenta = String(est.cuenta ?? '').trim();
    const nombreCuenta = cuenta.replace(/#\d+$/, '');
    const nombreBuild = actual?.nombre || info?.nombre || '';
    const nombre = nombreCuenta || nombreBuild || tx('Personaje');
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
    if (nombreCuenta && nombreBuild) columnas.push(`<span>${tx`Build`} <strong>${esc(nombreBuild)}</strong></span>`);
    const habilidad = datos?.fullDps ? 'Full DPS' : (datos?.principal || info?.habilidad || '');
    if (habilidad) columnas.push(`<span>${tx`Habilidad`} <strong>${esc(habilidad)}</strong></span>`);
    const enemigo = nombreEnemigo(info?.enemigo);
    if (enemigo) columnas.push(`<span>${tx`Enemigo`} <strong>${esc(enemigo)}</strong></span>`);
    metaEl.innerHTML = columnas.join('');
    metaEl.hidden = columnas.length === 0;

    if (est.builds.length > 0) {
      selectorEl.innerHTML = est.builds
        .map((b) => `<option value="${esc(b.ruta)}"${b.ruta === est.buildActiva ? ' selected' : ''}>${esc(b.nombre)}</option>`)
        .join('');
      buildWrapEl.hidden = false;
    } else {
      buildWrapEl.hidden = true;
    }
    borrarBuildBtn.hidden = !actual?.pegada;
    releerBtn.hidden = !est.instalado || !est.buildActiva;
    toggleImportBtn.textContent = est.buildActiva ? tx('Importar') : tx('Importar personaje');
    sincronizarModoImport();
    pintarSelectorGuia();
  }

  function sincronizarModoImport(): void {
    const est = op.estadoBuilds();
    const puedeGuia = Boolean(est.instalado && est.buildActiva && (op.importarGuiaCodigo || op.importarGuia));
    if (!puedeGuia) importModo = 'build';
    importTabGuia.hidden = !puedeGuia;
    importTabBuild.classList.toggle('is-active', importModo === 'build');
    importTabBuild.setAttribute('aria-selected', String(importModo === 'build'));
    importTabGuia.classList.toggle('is-active', importModo === 'guia');
    importTabGuia.setAttribute('aria-selected', String(importModo === 'guia'));
    importDesc.textContent = importModo === 'guia'
      ? tx('Importa otro personaje o una guía para comparar sus items, skills y árbol contra el tuyo sin cambiar tu build actual.')
      : tx('Carga o actualiza tu personaje desde PoB2, poe.ninja, pobb.in o pastebin.com.');
    importBtn.textContent = importModo === 'guia' ? tx('Guardar guía') : tx('Guardar personaje');
    importMantenerWrap.hidden = importModo !== 'build' || !est.buildActiva;
    importGuiaFileWrap.hidden = importModo !== 'guia' || !op.importarGuia;
  }

  function pintarStats(): void {
    if (!datos) return;
    statsEl.innerHTML = statsHtml(datos, comparacionActual, { pins: statsPins, plegados: statsPlegados });
  }

  function pintarEquipo(): void {
    if (!datos) return;
    equipoEl.innerHTML = equipoHtml(datos, setActivo, op.icono, huecoSeleccionado, guiaActual?.c, modoEquipo, impactoEquipo);
  }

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
    const clave = claveGuiaPintada;
    guiaEl.innerHTML = resumenGuiaHtml(c, meta) + siguientesHtml(c, op.icono, r.principal) + equipoGuiaHtml(c, op.icono, desmarcadasGuia, r.fichas?.unicos);
    const secEq = guiaEl.querySelector<HTMLDetailsElement>('[data-guia-plegado="equipo"]');
    if (secEq) secEq.open = true;
    void rellenarCambios(guiaEl, op.calcularCambiosGuia, () => clave === claveGuiaPintada, (el, { pieza }) => {
      const donde = el.closest('li');
      const i = Number(donde?.querySelector<HTMLElement>('[data-guia-pieza]')?.dataset.guiaPieza);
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

  // Eventos de cabecera
  selectorEl.addEventListener('change', () => {
    const ruta = selectorEl.value;
    if (ruta) void op.seleccionarBuild(ruta);
  });

  borrarBuildBtn.addEventListener('click', async () => {
    const est = op.estadoBuilds();
    const actual = est.builds.find((b) => b.ruta === est.buildActiva);
    if (!actual?.pegada) return;
    borrarBuildBtn.disabled = true;
    try {
      await op.borrarBuild(actual.ruta);
    } catch (e) {
      importEstado.textContent = e instanceof Error ? e.message : String(e);
      importEstado.hidden = false;
      importForm.hidden = false;
    } finally {
      borrarBuildBtn.disabled = false;
    }
  });

  guiaSelectEl.addEventListener('change', () => seleccionarGuia(guiaSelectEl.value));

  releerBtn.addEventListener('click', async () => {
    releerBtn.disabled = true;
    releerBtn.classList.add('is-girando');
    try {
      const msg = await op.releer();
      importEstado.textContent = msg;
      importEstado.hidden = false;
      claveLeida = '';
      await actualizar(true);
    } catch (e) {
      importEstado.textContent = e instanceof Error ? e.message : String(e);
      importEstado.hidden = false;
    } finally {
      releerBtn.disabled = false;
      releerBtn.classList.remove('is-girando');
    }
  });

  const abrirImportar = (abrir: boolean, modo?: 'build' | 'guia') => {
    const est = op.estadoBuilds();
    if (abrir) {
      const puedeGuia = Boolean(est.instalado && est.buildActiva && (op.importarGuiaCodigo || op.importarGuia));
      importModo = modo ? (modo === 'guia' && puedeGuia ? 'guia' : 'build') : (tabActual === 'guia' && puedeGuia ? 'guia' : 'build');
      sincronizarModoImport();
    }
    importAbierto = abrir;
    importForm.hidden = !abrir;
    if (abrir) {
      importEstado.hidden = true;
      importCodigo.focus();
    }
  };
  toggleImportBtn.addEventListener('click', () => abrirImportar(!importAbierto));
  importCancel.addEventListener('click', () => abrirImportar(false));

  importTabBuild.addEventListener('click', () => {
    importModo = 'build';
    importEstado.hidden = true;
    sincronizarModoImport();
    importCodigo.focus();
  });
  importTabGuia.addEventListener('click', () => {
    importModo = 'guia';
    importEstado.hidden = true;
    sincronizarModoImport();
    importCodigo.focus();
  });

  importNombre.addEventListener('paste', (e) => {
    const pegado = e.clipboardData?.getData('text') ?? '';
    if (!pareceCodigo(pegado)) return;
    e.preventDefault();
    importCodigo.value = pegado;
    importCodigo.focus();
  });

  importForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const codigo = importCodigo.value.trim();
    if (!codigo) {
      importEstado.textContent = tx('Pega un código de PoB2 / poe.ninja o un enlace de pobb.in / pastebin.com.');
      importEstado.hidden = false;
      return;
    }
    importBtn.disabled = true;
    importEstado.hidden = false;
    if (importModo === 'guia' && op.importarGuiaCodigo) {
      importEstado.textContent = tx('Importando personaje como guía…');
      try {
        const nueva = await op.importarGuiaCodigo(importNombre.value.trim(), codigo);
        guiasLista = [...guiasLista.filter((g) => g.archivo !== nueva.archivo), nueva]
          .sort((a, b) => a.nombre.toLowerCase().localeCompare(b.nombre.toLowerCase()));
        importCodigo.value = '';
        importNombre.value = '';
        importEstado.textContent = tx`Personaje «${nueva.nombre}» importado como guía.`;
        if (tabActual !== 'guia') op.irASubtab('guia');
        seleccionarGuia(nueva.archivo);
      } catch (err) {
        importEstado.textContent = err instanceof Error ? err.message : String(err);
      } finally {
        importBtn.disabled = false;
      }
      return;
    }
    importEstado.textContent = tx('Importando build…');
    try {
      const mantener = Boolean(op.estadoBuilds().buildActiva && importMantener.checked);
      const msg = await op.pegarCodigo(importNombre.value.trim(), codigo, mantener);
      importCodigo.value = '';
      importNombre.value = '';
      importEstado.textContent = msg;
      claveLeida = '';
      await actualizar(true);
    } catch (err) {
      importEstado.textContent = err instanceof Error ? err.message : String(err);
    } finally {
      importBtn.disabled = false;
    }
  });

  importGuiaBtn.addEventListener('click', () => guiaArchivo.click());
  guiaArchivo.addEventListener('change', async () => {
    const archivo = guiaArchivo.files?.[0];
    guiaArchivo.value = '';
    if (!archivo || !op.importarGuia) return;
    importGuiaBtn.disabled = true;
    errorGuia = '';
    importEstado.textContent = tx('Importando guía…');
    importEstado.hidden = false;
    try {
      const nueva = await op.importarGuia(await archivo.text(), archivo.name);
      guiasLista = [...guiasLista.filter((g) => g.archivo !== nueva.archivo), nueva]
        .sort((a, b) => a.nombre.toLowerCase().localeCompare(b.nombre.toLowerCase()));
      importEstado.textContent = tx`Guía «${nueva.nombre}» importada y elegida en Guía.`;
      if (tabActual !== 'guia') op.irASubtab('guia');
      seleccionarGuia(nueva.archivo);
    } catch (err) {
      importEstado.textContent = err instanceof Error ? err.message : String(err);
    } finally {
      importGuiaBtn.disabled = false;
    }
  });

  // Eventos delegados de todo Personaje (Equipo, Skills, Árbol, Guía)
  raizVista.addEventListener('click', (e) => {
    const t = e.target as HTMLElement | null;
    if (!t) return;
    if (t.closest('[data-pj-abrir-importar]')) {
      abrirImportar(true, 'build');
      return;
    }
    if (t.closest('[data-pj-abrir-importar-guia]')) {
      abrirImportar(true, 'guia');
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
    // Clic en una pieza equipada o joya -> seleccionar en Buscar mejora (volver a pulsarla la deselecciona)
    const btnElegir = t.closest<HTMLButtonElement>('[data-pj-elegir]');
    if (btnElegir) {
      const hueco = btnElegir.dataset.pjElegir!;
      ficha.cerrar();
      huecoSeleccionado = hueco === huecoSeleccionado ? '' : hueco;
      pintarEquipo();
      op.buscarMejoraEnHueco(huecoSeleccionado);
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
        const excluido = set.has(clave);
        btnSelGuia.classList.toggle('is-sin', excluido);
        btnSelGuia.setAttribute('aria-pressed', String(excluido));
        btnSelGuia.title = excluido
          ? tx('Pulsa para volver a incluir en la búsqueda en Trade')
          : tx('Pulsa para tachar y excluir de la búsqueda en Trade');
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
      if (e.key !== 'Escape' || !visible() || tabActual !== 'equipo' || !huecoSeleccionado) return;
      if (document.querySelector(':popover-open, #cmd-palette-backdrop:not([hidden])')) return;
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLSelectElement) return;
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
      datos = res;
      claveLeida = clave;
      impactoEquipo = null;
      claveImpacto = '';
      resultadoOpt = null;
      claveOpt = '';
      setActivo = Math.min(Math.max(1, res.setActivo || 1), Math.max(1, res.sets || 1));
      pintarDatos();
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
      comparacionActual = comp;
      if (datos) pintarStats();
    },
    refrescarIconos() {
      if (datos && visible()) pintarEquipo();
    },
  };
}
