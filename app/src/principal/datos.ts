// Capa de datos reales para la ventana principal (Tauri):
// escucha "item-copiado", parsea y valora con poe.ninja, mantiene el historial en localStorage
// y obtiene las divisas reales de la liga configurada en el overlay.
import { LOCAL, tx } from '../i18n';
import { limpiarDatosBuildHerramientas } from '../equipo-simulacion';
import { conMateriales, listarBasesIncluidas, modsDeBase, textoCopiado, versionDatos, type BasePob } from '../bases';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { baseParaCraftear, baseSegunFiltros, consultaBase, type EstadoBase, filtrosDeBase } from '../base-crafteo';
import { tocaRenovar, vigilaFavoritos } from '../favoritos';
import { type TipoMod, tipoVisible } from '../mods-tipo';
import { modsBuscados } from '../pesos';
import { aplicarModo, minimoSegunModo, modoPara } from '../amplio';
import { compararOfertas } from '../comparar-ofertas';
import { type DatosItem, datosParaTasar, filtrosMarcados, tasar } from '../motor-tasacion';
import { alternarFiltroConExclusion } from '../filtros-propiedades';
import { analizarCrafteo, esCrafteable, type EstadoCrafteo, type RespuestaModsPob } from '../crafteo';
import { formatearCambio } from '../grafico';
import { iconoBase } from '../iconos-bases';
import { iconoGema } from '../iconos-gemas';
import { cargarIconos, type IconoDivisa, iconosCargados, urlIconoSegura } from '../iconos';
import { contarImplicitos, type Item, type Mod, parsearItem, type Rareza } from '../item';
import {
  esMapa,
  evaluarMapa,
  leerMapa,
  normalizarMapasPeligro,
  PATRONES_MAPA_DEFECTO,
  type EvaluacionMapa,
  type InfoMapa,
} from '../mapas';
import {
  esEquipableParaPob,
  resumirMejora,
  conHuecoElegido,
  type BuildPob,
  cambiosPob,
  REVISAR_POB_MS,
  type EstadoPob,
  type InfoBuildPob,
  type RespuestaBuildPob,
  type RespuestaDeltaPob,
  type ResumenHuecoMejora,
  mejorHueco,
} from '../mejora';
import type { BuildPegada, BuildPlanificador } from '../pob-codigo';
import { piezasDePob, piezasGuardadas, type CraftPob, type PiezaEquipada } from '../comparar-craft';
import { alCambiarEquipado, compararBasica, huecosPosibles, leerEquipado } from '../equipado';
import { abreviar, type Divisas, monedaPreferida, Ninja, precioEn, redondear } from '../ninja';
import { divisasConExchange } from '../runeshape';
import {
  buscarMejoras, gruposDeMods, type HuecoMejora, type ModPedido, type OpcionesMejora, precioParaTrade, type RespuestaPesosPob, sinEvitados, sinRepetidas,
  type EstadoPoesessid,
} from '../buscar-mejora';
import type { FaseMejora, ResultadoMejora } from './buscar-mejora-vista';
import type { AjustesCalculo, OpcionesCalculo } from './calculo-vista';
import type { ComparacionPieza } from '../comparar-guia';
import { buscarParecidas, identificarFiltrosOferta } from '../busqueda-aproximada';
import { consultaGuiaElegida, enlaceTradeGuia, modsDeGuia, PASOS_GUIA, prepararTradeGuia, type OpcionesEnlaceTradeGuia } from '../trade-guia';
import type { CambioGuia, ResultadoCambio } from './cambios-guia';
import type { Guia } from './guia-vista';
import type { RespuestaGuia } from '../comparar-guia';
import type { DatosPersonaje, ImpactoEquipoPersonaje, ImpactoGemaPersonaje, ResultadoOptimizador } from './personaje-vista';
import { calcularOfertas, type MejoraOferta, PESOS_PRIORIDAD } from '../ofertas-mejora';
import { avisoUnicoSinPrecio, buscaRolls, resumirOfertas, type Valoracion, valorar } from '../precio';
import { formatearPropiedades, leerPropiedades, type LineaPropiedad, type Propiedades } from '../propiedades';
export { formatearPropiedades, type LineaPropiedad, type OpcionesFormatoPropiedades, type TipoLineaPropiedad } from '../propiedades';
import { peticion } from '../red';
import { existenciasDe, type Existencias } from '../stash-materiales';
import { buscarExchange, entradasExchange, type BusquedaExchange, type EntradaExchange, type ResultadoExchange } from '../trade-exchange';
import {
  CLAVE_HISTORICO_STASH,
  type EntradaHistoricoStash,
  leerListados,
  type ListadoStash,
  obtenerHistoricoLiga,
  registrarHistoricoLiga,
  valorar as valorarStash,
  type ValoracionStash,
} from '../stash';
import {
  CLAVE_CAPTURAS_STASH,
  CLAVE_NOMBRES_STASH,
  combinar,
  corregirCasilla,
  guardarPublicas,
  leerCapturas,
  leerNombres,
  leerPublicas,
  quitarCaptura,
  valorarCaptura,
} from '../stash-capturas';
import type { CambioFuente } from '../sesion';
import { ofertaGuardada, ofertasAjenas, type Tasacion } from '../tienda';
import { crearTienda } from './tienda-datos';
import { type BusquedaDeOverlay, BusquedasRecientes, type Filtro, parsearLimite, type Oferta, type ResultadoTrade, sinRepetirBusquedas, Trade } from '../trade';
import {
  actualizarIconoHistorial,
  actualizarPrecioHistorial,
  type FuentePrecio,
  fuenteDePrecio,
  actualizarVeredictoHistorial,
  anadirAlHistorial,
  cargarHistorial,
  type EntradaHistorial,
  formatearHora,
  guardarHistorial,
  guardarPrecioTradeEnHistorial,
} from './historial';
import {
  type AjustesTrade,
  type AjustesTradeEditable,
  type AlmacenamientoAjustes,
  crearFiltrosItem,
  type EstadoBusquedaTrade,
  guardarAjustesTrade,
  leerAjustesTrade,
} from './trade-vista';
export {
  type AjustesTrade,
  type AjustesTradeEditable,
  type AlmacenamientoAjustes,
  guardarAjustesTrade,
  leerAjustesTrade,
} from './trade-vista';

export const esTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export type RarezaCss = 'normal' | 'magic' | 'rare' | 'unique' | 'currency' | 'gem';

export interface ModVista {
  text: string;
  tier?: number;
  kind: 'P' | 'S' | 'I' | 'U' | 'E';
  tipo?: TipoMod;
}

export interface ItemVistaReal {
  esReal: true;
  hora: string;
  nombre: string;
  base: string;
  clase: string;
  rareza: Rareza;
  rarityCss: RarezaCss;
  ilvl?: number;
  cantidad?: number;
  corrupto: boolean;
  sinIdentificar: boolean;
  props: string[];
  propiedades: Propiedades;
  lineasPropiedades: LineaPropiedad[];
  implicitos: string[];
  /** Tipo de cada línea de `implicitos`. */
  tiposImplicitos?: TipoMod[];
  mods: ModVista[];
  ambientacion: string[];
  iconoUrl?: string;
  texto: string;
  estadoPrecio: 'cargando' | 'listo' | 'trade-raro' | 'sin-precio' | 'error';
  precioTexto: string;
  precioDetalle: string;
  precioTotal?: string;
  enlaceNinja?: string;
  variantes?: Array<{ etiqueta: string; precio: string }>;
  confianza: string;
  /** En un precio del historial, de dónde salió. */
  fuentePrecio?: FuentePrecio;
  confCls: string;
}

export interface FilaDivisa {
  from: string;
  to: string;
  label: string;
  sub: string;
  delta: string;
  dir: 'good' | 'bad' | 'muted';
}

export interface TasasDivisasReales {
  liga: string;
  divAEx?: number;
  divAChaos?: number;
  filas: FilaDivisa[];
  actualizado: string;
}

export type EstadoMejoraReal =
  | { estado: 'sin-pob' }
  | { estado: 'sin-build' }
  | { estado: 'sin-item' }
  | { estado: 'no-equipable'; item: Item }
  | { estado: 'cargando'; item: Item; buildNombre: string }
  | { estado: 'error'; item: Item; buildNombre: string; mensaje: string }
  | { estado: 'listo'; item: Item; build: InfoBuildPob; buildNombre: string; huecos: ResumenHuecoMejora[] }
  /** Sin PoB2: comparación con las piezas guardadas con «Lo llevo puesto» (vacío si no hay ninguna). */
  | { estado: 'basica'; item: Item; huecos: ResumenHuecoMejora[] };

export type EstadoCrafteoReal =
  | { estado: 'sin-pob' }
  | { estado: 'sin-item' }
  | { estado: 'no-crafteable'; item: Item }
  | { estado: 'cargando'; item: Item }
  | { estado: 'error'; item: Item; mensaje: string }
  | { estado: 'listo'; item: Item; crafteo: EstadoCrafteo };

export interface EstadoStashReal {
  estado: 'reposo' | 'leyendo' | 'listo' | 'error';
  ligaTrade: string;
  cuentaPoe: string;
  progreso?: { leidos: number; total: number };
  totalListados?: number;
  leidos?: number;
  avisoLimite?: string;
  valoracion?: ValoracionStash;
  historico: EntradaHistoricoStash[];
  actualizado?: string;
  /** Fecha de la última lectura de las pestañas públicas, si hay. */
  fechaPublicas?: string;
  /** Pestañas cuyo valor cambia con esta lectura. */
  cambios?: CambioFuente[];
  error?: string;
}

export interface EstadoMapaReal {
  item: Item | null;
  hora?: string;
  mapa: InfoMapa | null;
  evaluacion: EvaluacionMapa | null;
  mapasPeligro: string[];
}

export interface EstadoTradeReal {
  item: Item | null;
  itemTexto: string;
  ajustes: AjustesTrade;
  cargandoStats: boolean;
  filtros: Filtro[];
  busqueda: EstadoBusquedaTrade;
  /** Segunda búsqueda, como base para craftear; null si el item no la merece. */
  comoBase: EstadoBase | null;
  enlaceWeb?: string;
  divisas?: Divisas;
  /** Lo que PoB2 dice de cada oferta; sin él, no hay build con la que comparar. */
  ofertasPob?: OfertasPob;
}

export interface OfertasPob {
  estado: 'calculando' | 'listo' | { error: string };
  mejoras: MejoraOferta[] | null;
}

export interface CallbacksPrincipal {
  alCambiarItem: (item: ItemVistaReal | null) => void;
  alCambiarHistorial: (lista: EntradaHistorial[]) => void;
  alCambiarDivisas: (tasas: TasasDivisasReales) => void;
  /** No se pudieron descargar los precios de poe.ninja. */
  alFallarDivisas?: () => void;
  alCambiarLiga: (liga: string) => void;
  alCambiarEstadoPob?: (estado: EstadoPob, buildPob: string, infoBuild?: InfoBuildPob) => void;
  alCambiarMejora?: (mejora: EstadoMejoraReal) => void;
  alCambiarCrafteo?: (crafteo: EstadoCrafteoReal) => void;
  /** Lo que se lleva puesto donde iría el item de Craft; null si aún no se sabe o no va en un hueco fijo. */
  alCambiarEquipadoCraft?: (piezas: PiezaEquipada[] | null) => void;
  alCambiarStash?: (stash: EstadoStashReal) => void;
  /** Ha cambiado algo de «Tu tienda» sin que cambie la lectura: una tasación. */
  alCambiarTienda?: () => void;
  alCambiarMapa?: (mapa: EstadoMapaReal) => void;
  alCambiarTrade?: (trade: EstadoTradeReal) => void;
}

/** poe.ninja cambia los precios de PoE2 más o menos cada hora. */
const VIDA_PRECIOS_MS = 60 * 60_000;

export interface ControladorPrincipal {
  obtenerHistorial: () => EntradaHistorial[];
  /** Carga un texto como si se acabara de copiar en el juego. */
  procesarItemCopiado: (texto: string) => void;
  /** Fichas de PoB2 de habilidades sueltas, sin build; null si no hay PoB2. */
  fichasGemas: (nombres: string[]) => Promise<{ fichas?: Record<string, string[]>; colores?: Record<string, number> } | null>;
  seleccionarEntradaHistorial: (indice: number) => void;
  revalorarActual: () => Promise<void>;
  /** Ligas de poe.ninja y del trade; vacía si no se han podido cargar. */
  listarLigas: () => Promise<LigaElegible[]>;
  /** Cambia de liga aquí y en el overlay (localStorage "ajustes"). */
  elegirLiga: (liga: LigaElegible) => void;
  abrirUrl: (url: string) => void;
  /** Abre en la web del trade la búsqueda del item actual, con los mods marcados en Price Check. No gasta peticiones de búsqueda. Devuelve false si no se puede. */
  abrirItemEnTrade: () => Promise<boolean>;
  /** Abre una oferta en el trade, o `similares` si ya se ha vendido: entonces la marca y devuelve true. */
  abrirOferta: (oferta: Oferta, similares: string) => Promise<boolean>;
  obtenerIcono: (item: Pick<Item, 'rareza' | 'nombre' | 'base'> & { icono?: string }) => string | undefined;
  obtenerNinja: () => Ninja | undefined;
  /** Carga todos los precios y los pide de nuevo si tienen una hora, si fallaron o si se fuerza. */
  cargarPrecios: (forzar?: boolean) => Promise<void>;
  asegurarPreciosCrafteo: () => Promise<void>;
  /** Quita el item activo de la barra superior y de todas las vistas. */
  limpiarItemActual: () => void;
  /** Vacía Price Check (el item sigue en el resto de vistas). */
  limpiarPrecio: () => void;
  /** Vacía Upgrade (el item sigue en el resto de vistas). */
  limpiarMejora: () => void;
  /** Compara el item actual y sus ofertas con ese hueco. */
  elegirHueco: (hueco: string) => void;
  /** Vacía Crafteo (el item sigue en el resto de vistas). */
  limpiarCrafteo: () => void;
  /** Bases incluidas en la app, para el selector de Crafteo. */
  listarBases: () => Promise<BasePob[]>;
  versionBases: () => Promise<string>;
  /** Trabaja en Crafteo con una base elegida a mano (texto de item Normal) en vez de con el item copiado. */
  usarBase: (texto: string) => void;
  /** Cómo cambia la build de PoB2 con el item del emulador en cada hueco; null sin PoB2 o sin build. */
  calcularCraft: (craft: CraftPob) => Promise<ResumenHuecoMejora[] | null>;
  entradasExchange: () => Promise<EntradaExchange[]>;
  /** Compra al por mayor en la liga elegida: una petición, solo al pulsar el botón. */
  buscarExchange: (b: BusquedaExchange) => Promise<ResultadoExchange>;
  /** Materiales de las pestañas del stash leídas en la liga actual; undefined si no hay ninguna. */
  existenciasStash: () => Existencias | undefined;
  seleccionarBuildPob: (ruta: string) => Promise<void>;
  /** Guarda como build un código de PoB2 y la elige. Sin nombre se usa la clase y el nivel. */
  pegarCodigoPob: (nombre: string, codigo: string, mantenerCalculo?: boolean) => Promise<BuildPegada>;
  /** Carga un `.build` del planificador sobre la build elegida, de la que salen los items y los niveles. */
  cargarPlanificador: (contenido: string, archivo: string) => Promise<BuildPlanificador>;
  /** Borra una build pegada (las de PoB2 no se pueden borrar desde aquí). */
  borrarBuildPegada: (ruta: string) => Promise<void>;
  /** Vuelve a leer PoB2 y la build activa aunque no parezcan haber cambiado. */
  actualizarPob: () => Promise<EstadoPob>;
  /** Actualiza el PoB2 instalado o, si no hay, descarga (o actualiza) el motor de la app. Devuelve su versión. */
  descargarMotorPob: (alAvanzar: (hechos: number, total: number) => void) => Promise<string>;
  /** Con qué se calcula la build activa y qué se puede cambiar; null sin PoB2 o sin build. */
  leerCalculo: () => Promise<OpcionesCalculo | null>;
  guardarCalculo: (ajustes: AjustesCalculo) => Promise<void>;
  /** Deja el PoB2 instalado como estaba antes de actualizarlo desde la app. Devuelve su versión. */
  volverPob: () => Promise<string>;
  /** Borra el motor de PoB2 descargado por la app. */
  borrarMotorPob: () => Promise<void>;
  /** Versión nueva del motor descargado, si la hay (se pregunta como mucho una vez al día). */
  guardarCuentaPoe: (cuenta: string) => void;
  actualizarStash: (cuentaOverride?: string) => Promise<void>;
  /** Dice qué hay (o cuánto) en un hueco dudoso de una pestaña leída por captura. False si no se ha podido guardar. */
  corregirCasillaStash: (pestana: string, casilla: string, correccion: { nombre?: string; cantidad?: number }) => boolean;
  /** «Tu tienda»: tus anuncios frente al mercado. Lo que busca en el trade, solo al llamar a sus funciones. */
  tienda: ReturnType<typeof crearTienda>;
  /** Olvida la lectura por captura de una pestaña. */
  quitarCapturaStash: (pestana: string) => void;
  guardarMapasPeligro: (ids: string[]) => void;
  actualizarAjusteTrade: (parcial: Partial<AjustesTradeEditable>) => void;
  fijarDivisaPorDefecto: (divisa: string) => void;
  alternarFiltroTrade: (indice: number, activo: boolean) => void;
  anadirFiltroModTrade: (stat: import('../trade').EntradaCatalogoStat, excluir?: boolean) => void;
  quitarFiltroModTrade: (indice: number) => void;
  elegirBaseTrade: (misma: boolean) => void;
  alternarCategoriaTrade: () => void;
  alternarRarezaTrade: () => void;
  actualizarMinFiltroTrade: (indice: number, valorTexto: string) => Filtro | undefined;
  actualizarMaxFiltroTrade: (indice: number, valorTexto: string) => Filtro | undefined;
  buscarEnTrade: () => Promise<void>;
  /** Busca ofertas parecidas (relajando mods/mínimos) para el item actual en Price Check. */
  buscarParecidasPrecio: () => Promise<void>;
  calcularEnlaceWebTrade: () => string | undefined;
  buscarBase: () => Promise<void>;
  elegirModoBase: (ver: boolean) => void;
  buscarHistorialEnTrade: (indice: number) => Promise<void>;
  /** Huecos de la build de PoB2 para los que se puede buscar una mejora; null sin PoB2 o sin build. */
  huecosMejora: () => Promise<HuecoMejora[] | null>;
  /** Ficha completa del personaje de la build activa; null sin PoB2 o sin build. */
  leerPersonaje: () => Promise<DatosPersonaje | null>;
  /** Aportación de cada pieza equipada («Si te quitas esta pieza») y pieza más floja. */
  leerImpactoEquipo: () => Promise<ImpactoEquipoPersonaje | null>;
  /** Impacto «Si desactivas esta gema» para un tooltip de gema. */
  leerImpactoGema: (grupo: number, gema: number) => Promise<ImpactoGemaPersonaje | null>;
  /** Optimizador automático sin guía: próximos nodos del árbol y supports alternativos. */
  leerOptimizador: (prioridad: 'equilibrado' | 'dano' | 'defensa') => Promise<ResultadoOptimizador | null>;
  /** Cambia habilidad principal y/o variante desde la barra rápida de Stats conservando Config. */
  cambiarHabilidadRapida: (habilidad: string | undefined, nombre: string | undefined, parte?: number) => Promise<void>;
  /** Cambia el loadout activo (ItemSet / SkillSet / TreeSpec) en PoB2 conservando el resto de ajustes. */
  cambiarLoadout: (sel: { itemSet?: number; skillSet?: number; treeSpec?: number }) => Promise<void>;
  /** Equipa o revierte piezas temporales en memoria (hueco -> texto del ítem; vacío para revertir todo). */
  equiparItemsOverride: (items: Record<string, string> | null) => Promise<void>;
  /** Evalúa un conjunto de piezas a la vez en PoB2 (carrito de mejoras). */
  evaluarConjunto: (huecos: Record<string, string>) => Promise<{ base: Record<string, number | undefined>; despues: Record<string, number | undefined>; aplicados: number; retirados?: Array<{ hueco: string; nombre: string; motivo: string }>; incidencias?: Array<Record<string, unknown>>; completa?: boolean; habilidad?: string } | null>;
  /** Simula un escenario completo de equipamiento sobre la build base limpia sin alterar los ajustes persistentes. */
  simularEquipo: (
    cambios: Record<string, { accion: 'equipar' | 'quitar'; texto?: string; copiarRunas?: boolean }>,
    setArmas?: number,
  ) => Promise<{
    base: Record<string, number | undefined>;
    despues: Record<string, number | undefined>;
    aplicados: Array<{ hueco: string; accion: string; ok: boolean; nombre?: string; base?: string }>;
    retirados: Array<{ hueco: string; nombre: string; motivo: string }>;
    incidencias: Array<{
      codigo: string;
      gravedad: 'bloqueante' | 'advertencia' | 'informacion';
      huecos: string[];
      piezas?: string[];
      habilidad?: string;
      atributo?: string;
      anterior?: number;
      actual?: number;
      requerido?: number;
      preexistente: boolean;
    }>;
    completa: boolean;
    habilidad?: string;
  } | null>;
  /** Builds del planificador del juego y guías importadas; null sin PoB2 o sin build. */
  guias: () => Promise<Guia[] | null>;
  /** Importa un archivo `.build` como guía en los datos de DoryaniLab. */
  importarGuia: (contenido: string, archivo: string) => Promise<Guia>;
  /** Importa otro personaje (código PoB2 / poe.ninja o enlace pobb.in / pastebin) como guía. */
  importarGuiaCodigo: (nombre: string, codigo: string) => Promise<Guia>;
  /** Borra una guía importada previamente en DoryaniLab. */
  borrarGuia: (archivo: string) => Promise<void>;
  compararConGuia: (archivo: string) => Promise<RespuestaGuia>;
  calcularCambiosGuia: (cambios: CambioGuia[]) => Promise<ResultadoCambio[]>;
  /** Abre en la web del trade la búsqueda de una pieza que pide la guía. */
  buscarPiezaGuia: (p: ComparacionPieza, opciones?: OpcionesEnlaceTradeGuia) => Promise<void>;
  /** Busca ofertas parecidas en vivo en el trade para una pieza rara de la guía. */
  /** Los mods de una pieza de la guía para su panel de búsqueda. No busca en el trade. */
  modsPiezaGuia: (p: ComparacionPieza) => Promise<ModPedido[]>;
  /** Busca en el trade parecidas a una pieza de la guía. Solo al pulsar el botón. */
  buscarEnGuia: (p: ComparacionPieza, o: OpcionesMejora, alAvanzar: (fase: FaseMejora) => void) => Promise<ResultadoMejora>;
  /** Busca en el trade lo que más mejora la build en un hueco. Solo al pulsar el botón. */
  /** Textos de los mods del trade, para elegir cuáles se piden o se evitan. */
  modsTrade: (todas?: boolean) => Promise<string[]>;
  pseudosTrade: () => Promise<string[]>;
  catalogoTrade: () => Promise<import('../trade').EntradaCatalogoStat[]>;
  buscarMejora: (o: OpcionesMejora, alAvanzar: (fase: FaseMejora) => void) => Promise<ResultadoMejora>;
  buscarHecho: (objetivo: Item) => Promise<{ precio?: number; total: number; enlace: string; sinReconocer: number }>;
}

const RAREZA_CSS: Record<Rareza, RarezaCss> = {
  Normal: 'normal',
  Magic: 'magic',
  Rare: 'rare',
  Unique: 'unique',
  Currency: 'currency',
  Gem: 'gem',
  Otra: 'normal',
};

const RAREZA_ES: Record<Rareza, string> = {
  Normal: 'Normal',
  Magic: tx('Mágico'),
  Rare: tx('Raro'),
  Unique: tx('Único'),
  Currency: tx('Divisa'),
  Gem: tx('Gema'),
  Otra: tx('Objeto'),
};

export function rarezaACss(r: Rareza): RarezaCss {
  return RAREZA_CSS[r] ?? 'normal';
}

function storageAjustesPorDefecto(): AlmacenamientoAjustes | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}

/** Lee la liga guardada por el overlay en localStorage ("ajustes"). */
export function leerLigaOverlay(storage: AlmacenamientoAjustes | undefined = storageAjustesPorDefecto()): string {
  if (!storage) return '';
  try {
    const raw = storage.getItem('ajustes');
    if (!raw) return '';
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return '';
    const rec = parsed as Record<string, unknown>;
    if (typeof rec.ligaNinja === 'string' && rec.ligaNinja.trim()) return rec.ligaNinja.trim();
    if (typeof rec.ligaTrade === 'string' && rec.ligaTrade.trim()) return rec.ligaTrade.trim();
    return '';
  } catch {
    return '';
  }
}

/** Lee la liga del trade oficial guardada en localStorage ("ajustes").ligaTrade (con respaldo en ligaNinja). */
export function leerLigaTradeOverlay(storage: AlmacenamientoAjustes | undefined = storageAjustesPorDefecto()): string {
  if (!storage) return '';
  try {
    const raw = storage.getItem('ajustes');
    if (!raw) return '';
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return '';
    const rec = parsed as Record<string, unknown>;
    if (typeof rec.ligaTrade === 'string' && rec.ligaTrade.trim()) return rec.ligaTrade.trim();
    if (typeof rec.ligaNinja === 'string' && rec.ligaNinja.trim()) return rec.ligaNinja.trim();
    return '';
  } catch {
    return '';
  }
}

export interface LigaElegible {
  /** Nombre en poe.ninja (precios). */
  ligaNinja: string;
  /** Id en el trade oficial. */
  ligaTrade: string;
}

/** Ligas que se pueden elegir: las que están en poe.ninja y en el trade, en el orden de poe.ninja. */
export function ligasElegibles(
  ninja: readonly { name: string }[],
  trade: readonly { id: string; text?: string }[],
): LigaElegible[] {
  return ninja.flatMap(({ name }) => {
    if (!trade.length) return [{ ligaNinja: name, ligaTrade: name }]; // el trade no ha respondido
    const t = trade.find((l) => l.id === name || l.text === name);
    return t ? [{ ligaNinja: name, ligaTrade: t.id }] : [];
  });
}

/** Guarda solo `ligaNinja` y `ligaTrade` dentro del objeto JSON de localStorage ("ajustes"). */
export function guardarLigaElegida(
  { ligaNinja, ligaTrade }: LigaElegible,
  storage: AlmacenamientoAjustes | undefined = storageAjustesPorDefecto(),
): void {
  if (!storage) return;
  try {
    const raw = storage.getItem('ajustes');
    let obj: Record<string, unknown> = {};
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    }
    storage.setItem('ajustes', JSON.stringify({ ...obj, ligaNinja, ligaTrade }));
  } catch {
    // Ignorar errores de cuota o JSON en localStorage.
  }
}

/** Lee la cuenta de PoE2 ("Nombre#1234") guardada en localStorage ("ajustes").cuentaPoe. */
export function leerCuentaPoeOverlay(storage: AlmacenamientoAjustes | undefined = storageAjustesPorDefecto()): string {
  if (!storage) return '';
  try {
    const raw = storage.getItem('ajustes');
    if (!raw) return '';
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return '';
    const rec = parsed as Record<string, unknown>;
    return typeof rec.cuentaPoe === 'string' ? rec.cuentaPoe : '';
  } catch {
    return '';
  }
}

/** Indica si al abrir la app debe actualizarse Patrimonio automáticamente (solo con cuenta configurada). */
export function debeActualizarStashAlInicio(cuentaPoe: string): boolean {
  return cuentaPoe.trim().length > 0;
}

/** Guarda solo la clave `cuentaPoe` dentro del objeto JSON de localStorage ("ajustes"). */
export function guardarCuentaPoeOverlay(
  cuenta: string,
  storage: AlmacenamientoAjustes | undefined = storageAjustesPorDefecto(),
): void {
  if (!storage) return;
  try {
    const raw = storage.getItem('ajustes');
    let obj: Record<string, unknown> = {};
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    }
    obj.cuentaPoe = cuenta.trim();
    storage.setItem('ajustes', JSON.stringify(obj));
  } catch {
    // Ignorar errores de cuota o JSON en localStorage.
  }
}

/** Lee la ruta de build de PoB2 guardada en localStorage ("ajustes").buildPob. */
export function leerBuildPobOverlay(): string {
  try {
    const raw = localStorage.getItem('ajustes');
    if (!raw) return '';
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return '';
    const rec = parsed as Record<string, unknown>;
    return typeof rec.buildPob === 'string' ? rec.buildPob : '';
  } catch {
    return '';
  }
}

/** Guarda solo la clave `buildPob` dentro del objeto JSON de localStorage ("ajustes"). */
export function guardarBuildPobOverlay(ruta: string): void {
  try {
    const raw = localStorage.getItem('ajustes');
    let obj: Record<string, unknown> = {};
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    }
    obj.buildPob = ruta;
    localStorage.setItem('ajustes', JSON.stringify(obj));
  } catch {
    // Ignorar errores de cuota o JSON en localStorage.
  }
}

/** Lee los ids de mods de mapa a evitar guardados en localStorage ("ajustes").mapasPeligro. */
export function leerMapasPeligroOverlay(
  storage: AlmacenamientoAjustes | undefined = storageAjustesPorDefecto(),
): string[] {
  if (!storage) return normalizarMapasPeligro(undefined);
  try {
    const raw = storage.getItem('ajustes');
    if (!raw) return normalizarMapasPeligro(undefined);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return normalizarMapasPeligro(undefined);
    return normalizarMapasPeligro((parsed as Record<string, unknown>).mapasPeligro);
  } catch {
    return normalizarMapasPeligro(undefined);
  }
}

/** Guarda solo la clave `mapasPeligro` dentro del objeto JSON de localStorage ("ajustes"). */
export function guardarMapasPeligroOverlay(
  ids: readonly string[],
  storage: AlmacenamientoAjustes | undefined = storageAjustesPorDefecto(),
): void {
  if (!storage) return;
  try {
    const raw = storage.getItem('ajustes');
    let obj: Record<string, unknown> = {};
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    }
    obj.mapasPeligro = normalizarMapasPeligro(ids);
    storage.setItem('ajustes', JSON.stringify(obj));
  } catch {
    // Ignorar errores de cuota o JSON en localStorage.
  }
}

export function nombreBuildDesdeRuta(ruta: string, builds?: BuildPob[]): string {
  if (!ruta) return '';
  const encontrada = builds?.find((b) => b.ruta === ruta);
  if (encontrada) return encontrada.nombre;
  return ruta.split(/[/\\]/).pop()?.replace(/\.xml$/i, '') ?? ruta;
}

export function abrirUrlExterna(url: string): void {
  if (!url) return;
  if (esTauri) {
    void invoke('abrir_url', { url });
  } else {
    window.open(url, '_blank');
  }
}

const normTexto = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

const ES_META_FINAL = /^(Corrupted|Unidentified|Mirrored|Split|Unmodifiable|Sanctified|Foil Unique|Note:|Sockets:|Place into|Right click|Shift click|Can only be|Can be|Travel to)/i;

const PARECE_MOD_SIN_NUMERO = /\b(cannot be (frozen|ignited|shocked|chilled|poisoned|bleeding|blinded|stunned|slowed|evaded|cursed|pinned|electrocuted|maimed|hindered)|can't be evaded|immune to|grants skill|supported by|socketed (gems|skills)|energy shield|maximum life|maximum mana|elemental resistance|chaos resistance|fire resistance|cold resistance|lightning resistance|attack speed|cast speed|movement speed|critical strike|critical hit|flasks? can be|physical damage|elemental damage|chaos damage|fire damage|cold damage|lightning damage|damage can (ignite|chill|freeze|shock|poison|bleed)|deal no |hits? (always|cannot|can't)|instead of mana|instead of life|increased |reduced |more damage|less damage|gain .* on kill|recover .* on kill|leech|ailments?|projectiles? (pierce|fork|chain|split|return))\b/i;

function limpiarLineaAmb(s: string): string {
  return s
    .replace(/<[^>]+>\{([^}]*)\}/g, '$1')
    .replace(/^["“”']+|["“”']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function pareceModConocido(linea: string): boolean {
  if (/\d/.test(linea)) return true;
  if (/\s*\((implicit|enchant|rune|fractured|desecrated|crafted)\)$/i.test(linea)) return true;
  if (/^[+-]/.test(linea)) return true;
  if (linea.includes(': ')) return true;
  return PARECE_MOD_SIN_NUMERO.test(linea);
}

/** Busca el icono de una divisa en el mapa de /api/trade2/data/static (iconos.ts) por id o nombre. */
export function iconoDivisaStatic(
  mapa: Map<string, IconoDivisa>,
  item: Pick<Item, 'rareza' | 'nombre' | 'base'>,
): string | undefined {
  if (item.rareza !== 'Currency' || mapa.size === 0) return undefined;
  const nombreNorm = item.nombre ? normTexto(item.nombre) : '';
  const baseNorm = item.base ? normTexto(item.base) : '';
  const directo = (nombreNorm ? mapa.get(nombreNorm) : undefined) ?? (baseNorm ? mapa.get(baseNorm) : undefined);
  if (directo) return urlIconoSegura(directo.url);
  for (const entrada of mapa.values()) {
    const t = normTexto(entrada.texto);
    if ((nombreNorm && t === nombreNorm) || (baseNorm && t === baseNorm)) {
      return urlIconoSegura(entrada.url);
    }
  }
  return undefined;
}

/** Resuelve el icono de un item en orden: poe.ninja -> iconos.ts (si es divisa) -> mapa estático opcional. */
export function resolverIconoItem(
  item: Pick<Item, 'rareza' | 'nombre' | 'base'>,
  ninja?: Pick<Ninja, 'icono'>,
  mapaIconos: Map<string, IconoDivisa> = iconosCargados(),
  iconosPrototipo?: Record<string, string>,
): string | undefined {
  const deNinja = ninja?.icono(item);
  if (deNinja) return deNinja;
  const deDivisa = iconoDivisaStatic(mapaIconos, item);
  if (deDivisa) return deDivisa;
  if (iconosPrototipo) {
    if (item.nombre && iconosPrototipo[item.nombre]) return iconosPrototipo[item.nombre];
    if (item.base && iconosPrototipo[item.base]) return iconosPrototipo[item.base];
  }
  // Raros, mágicos y normales: icono de su base (los únicos tienen arte propio, no el de la base).
  if (item.rareza === 'Rare' || item.rareza === 'Magic' || item.rareza === 'Normal') return iconoBase(item.base, item.nombre);
  if (item.rareza === 'Gem') return iconoGema(item.nombre) ?? iconoGema(item.base);
  return undefined;
}

/**
 * Separa el texto de ambientación (flavourText) de los mods de un único:
 * 1) Si `ambientacionNinja` (de poe.ninja) coincide con una sección o líneas del item, se usa esa coincidencia.
 * 2) Si no hay dato de poe.ninja, detecta la última sección real del único cuando no contiene mods conocidos.
 */
export function extraerAmbientacion(
  item: Item,
  ambientacionNinja?: string,
): { ambientacion: string[]; mods: Mod[] } {
  if (item.rareza !== 'Unique') return { ambientacion: [], mods: item.mods };

  const texto = item.texto.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '').trim();
  const secciones = texto
    .split('\n--------')
    .map((s) => s.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((s) => s.length > 0);
  const idxNivel = secciones.findIndex((sec, i) => i > 0 && sec.some((l) => l.startsWith('Item Level:')));
  const posteriores = idxNivel >= 0 ? secciones.slice(idxNivel + 1) : secciones.slice(1);

  let ambientacion: string[] = [];
  const lineasExcluir = new Set<string>();

  if (ambientacionNinja && ambientacionNinja.trim()) {
    const ambCompleta = limpiarLineaAmb(ambientacionNinja);
    const ambLineas = new Set(
      ambientacionNinja
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map(limpiarLineaAmb)
        .filter(Boolean),
    );

    for (let i = posteriores.length - 1; i >= 0; i--) {
      const sec = posteriores[i];
      if (sec.every((l) => ES_META_FINAL.test(l))) continue;
      const secUnida = limpiarLineaAmb(sec.join(' '));
      const coincideSeccion =
        (Boolean(ambCompleta) && secUnida === ambCompleta) ||
        (sec.length > 0 && sec.every((l) => ambLineas.has(limpiarLineaAmb(l))));
      if (coincideSeccion) {
        ambientacion = sec.slice();
        for (const l of sec) lineasExcluir.add(limpiarLineaAmb(l));
        break;
      }
    }

    const encontradaEnSeccion = ambientacion.length > 0;
    for (const m of item.mods) {
      const normM = limpiarLineaAmb(m.texto);
      if (!normM) continue;
      if (normM === ambCompleta || ambLineas.has(normM)) {
        lineasExcluir.add(normM);
        if (!encontradaEnSeccion) ambientacion.push(m.texto);
      }
    }
  }

  if (ambientacion.length === 0) {
    for (let i = posteriores.length - 1; i >= 0; i--) {
      const sec = posteriores[i];
      if (sec.every((l) => ES_META_FINAL.test(l))) continue;
      const tieneCabeceraAvanzada = sec.some((l) => /^\{.*\}$/.test(l));
      const entreComillas = /^["“]/.test(sec[0]);
      const sonMods = tieneCabeceraAvanzada || (!entreComillas && sec.some((l) => pareceModConocido(l)));
      if (!sonMods) {
        ambientacion = sec.slice();
        for (const l of sec) lineasExcluir.add(limpiarLineaAmb(l));
      }
      break;
    }
  }

  const mods = lineasExcluir.size
    ? item.mods.filter((m) => !lineasExcluir.has(limpiarLineaAmb(m.texto)))
    : item.mods;
  return { ambientacion, mods };
}

export function construirItemVista(
  item: Item,
  hora: string,
  estadoPrecio: ItemVistaReal['estadoPrecio'],
  precioTexto: string,
  precioDetalle: string,
  extra: Partial<Pick<ItemVistaReal, 'precioTotal' | 'enlaceNinja' | 'variantes' | 'confianza' | 'confCls' | 'iconoUrl' | 'fuentePrecio'>> & {
    ambientacionNinja?: string;
  } = {},
): ItemVistaReal {
  const props: string[] = [];
  const cabecera = [RAREZA_ES[item.rareza], item.clase].filter(Boolean).join(' · ');
  if (cabecera) props.push(cabecera);
  const detalles: string[] = [];
  if (item.nivelItem !== undefined) detalles.push(tx`Nivel de objeto: ${item.nivelItem}`);
  if (item.cantidad !== undefined && item.cantidad > 1) detalles.push(tx`Cantidad: ${item.cantidad.toLocaleString(LOCAL)}`);
  if (item.corrupto) detalles.push(tx('Corrupto'));
  if (item.sinIdentificar) detalles.push(tx('Sin identificar'));
  if (detalles.length) props.push(detalles.join(' · '));

  const propiedades = leerPropiedades(item.texto);
  const lineasPropiedades = formatearPropiedades(propiedades, item.texto);
  const { ambientacion, mods: modsReales } = extraerAmbientacion(item, extra.ambientacionNinja);
  const implicitos: string[] = [];
  const tiposImplicitos: TipoMod[] = [];
  const mods: ModVista[] = [];
  for (const m of modsReales) {
    if (m.tipo === 'implicit' || m.tipo === 'enchant' || m.tipo === 'rune') {
      implicitos.push(m.texto);
      tiposImplicitos.push(m.tipo);
    } else {
      const kind: ModVista['kind'] =
        m.afijo === 'prefix' ? 'P' : m.afijo === 'suffix' ? 'S' : item.rareza === 'Unique' ? 'U' : 'E';
      mods.push({ text: m.texto, tier: m.tier, kind, tipo: tipoVisible(m) });
    }
  }

  return {
    esReal: true,
    hora,
    nombre: item.nombre || item.base || 'Item',
    base: item.base || item.clase || '',
    clase: item.clase,
    rareza: item.rareza,
    rarityCss: rarezaACss(item.rareza),
    ilvl: item.nivelItem,
    cantidad: item.cantidad,
    corrupto: item.corrupto,
    sinIdentificar: item.sinIdentificar,
    props,
    propiedades,
    lineasPropiedades,
    implicitos,
    tiposImplicitos,
    mods,
    ambientacion,
    iconoUrl: extra.iconoUrl,
    texto: item.texto,
    estadoPrecio,
    precioTexto,
    precioDetalle,
    precioTotal: extra.precioTotal,
    enlaceNinja: extra.enlaceNinja,
    variantes: extra.variantes,
    confianza: extra.confianza ?? 'poe.ninja',
    confCls: extra.confCls ?? 'tag',
  };
}

function resumirValoracion(item: Item, v: Valoracion, ninja: Ninja): {
  estadoPrecio: ItemVistaReal['estadoPrecio'];
  precioTexto: string;
  precioDetalle: string;
  precioGuardar?: string;
  precioTotal?: string;
  enlaceNinja?: string;
  variantes?: Array<{ etiqueta: string; precio: string }>;
  confianza: string;
  confCls: string;
} {
  const moneda = monedaPreferida(leerAjustesTrade().divisa);
  const fmt = (val: number) => precioEn(ninja.divisas, val, moneda).texto;
  switch (v.tipo) {
    case 'exchange': {
      const precio = fmt(v.precio.valor);
      return {
        estadoPrecio: 'listo',
        precioTexto: precio,
        precioDetalle: `${v.precio.tipo} · poe.ninja`,
        precioGuardar: precio,
        precioTotal: v.total && item.cantidad ? tx`Pila de ${item.cantidad.toLocaleString(LOCAL)}: ${fmt(v.total)}` : undefined,
        enlaceNinja: v.precio.enlace,
        confianza: 'poe.ninja',
        confCls: 'tag tag-good',
      };
    }
    case 'unico': {
      const [principal, ...otras] = v.variantes;
      const precio = fmt(principal.valor);
      return {
        estadoPrecio: 'listo',
        precioTexto: precio,
        precioDetalle: tx`${principal.variante ?? tx('variante más habitual')} · ${principal.ofertas ?? '?'} ofertas · poe.ninja`,
        precioGuardar: precio,
        enlaceNinja: principal.enlace,
        variantes: otras.slice(0, 4).map((o) => ({
          etiqueta: o.variante ?? o.base ?? tx('Otra variante'),
          precio: fmt(o.valor),
        })),
        confianza: 'poe.ninja',
        confCls: 'tag tag-good',
      };
    }
    case 'trade': {
      const texto = item.rareza === 'Rare'
        ? tx('Sin consultar en el trade')
        : tx('Precio en el trade oficial');
      return {
        estadoPrecio: 'trade-raro',
        precioTexto: texto,
        precioDetalle: item.rareza === 'Unique' ? avisoUnicoSinPrecio() : tx('Pulsa «Buscar» para consultar ofertas comparables en el trade oficial.'),
        confianza: tx('Trade oficial'),
        confCls: 'tag tag-warn',
      };
    }
    case 'sin-precio':
      return {
        estadoPrecio: 'sin-precio',
        precioTexto: tx('Sin precio'),
        precioDetalle: v.motivo,
        confianza: tx('Sin datos'),
        confCls: 'tag',
      };
  }
}

/** Cambio de una divisa medido en `moneda`: el de la cifra que se ve en «1 div = 312 ex». */
function extraerCambio(ninja: Ninja, nombre: string, moneda: string): { delta: string; dir: 'good' | 'bad' | 'muted' } {
  const p = ninja.buscarExchange(nombre);
  const serie = p && ninja.divisas.serieEn(p, moneda);
  if (!serie) return { delta: '—', dir: 'muted' };
  const dir = serie.cambio > 0.05 ? 'good' : serie.cambio < -0.05 ? 'bad' : 'muted';
  return { delta: formatearCambio(serie.cambio), dir };
}

function construirTasasDivisas(ninja: Ninja): TasasDivisasReales {
  const tasas = ninja.divisas.tasas;
  let divAEx: number | undefined;
  let divAChaos: number | undefined;

  if (ninja.divisas.primaria === 'divine') {
    divAEx = tasas.get('exalted');
    divAChaos = tasas.get('chaos');
  } else {
    const divTasa = tasas.get('divine');
    const exTasa = tasas.get('exalted');
    const chTasa = tasas.get('chaos');
    if (divTasa && exTasa) divAEx = exTasa / divTasa;
    if (divTasa && chTasa) divAChaos = chTasa / divTasa;
  }

  if (!divAEx) {
    const ex = ninja.buscarExchange('Exalted Orb');
    if (ex && ex.valor > 0 && ninja.divisas.primaria === 'divine') divAEx = 1 / ex.valor;
  }
  if (!divAChaos) {
    const ch = ninja.buscarExchange('Chaos Orb');
    if (ch && ch.valor > 0 && ninja.divisas.primaria === 'divine') divAChaos = 1 / ch.valor;
  }

  const filas: FilaDivisa[] = [];
  if (divAEx && Number.isFinite(divAEx)) {
    const c = extraerCambio(ninja, 'Divine Orb', 'exalted');
    filas.push({
      from: 'Divine Orb',
      to: 'Exalted Orb',
      label: `1 div = ${redondear(divAEx)} ex`,
      sub: 'Exalted Orb',
      delta: c.delta,
      dir: c.dir,
    });
  }
  if (divAChaos && Number.isFinite(divAChaos)) {
    const c = extraerCambio(ninja, 'Divine Orb', 'chaos');
    filas.push({
      from: 'Divine Orb',
      to: 'Chaos Orb',
      label: `1 div = ${redondear(divAChaos)} chaos`,
      sub: 'Chaos Orb',
      delta: c.delta,
      dir: c.dir,
    });
  }
  const mirror = ninja.buscarExchange('Mirror of Kalandra');
  if (mirror && mirror.valor > 0 && ninja.divisas.primaria === 'divine') {
    const c = extraerCambio(ninja, 'Mirror of Kalandra', 'divine');
    filas.push({
      from: 'Mirror of Kalandra',
      to: 'Divine Orb',
      label: `1 mirror = ${redondear(mirror.valor)} div`,
      sub: tx('Referencia liga'),
      delta: c.delta,
      dir: c.dir,
    });
  }

  return {
    liga: ninja.liga,
    divAEx,
    divAChaos,
    filas,
    actualizado: `poe.ninja · ${formatearHora()}`,
  };
}

/**
 * Inicializa la conexión real con Tauri (eventos, poe.ninja y persistencia de historial).
 * No debe llamarse fuera de Tauri (`esTauri === false`).
 */
export async function iniciarDatosReales(cb: CallbacksPrincipal): Promise<ControladorPrincipal> {
  let liga = leerLigaOverlay();
  let ligaTrade = leerLigaTradeOverlay() || liga;
  let cuentaPoe = leerCuentaPoeOverlay();
  let mapasPeligro = leerMapasPeligroOverlay();
  let ninja: Ninja | undefined;
  let historial = cargarHistorial();
  let itemActual: { item: Item; hora: string } | null = null;
  let ultimoMapa: { item: Item; hora: string } | null = null;
  let secuencia = 0;

  let estadoPob: EstadoPob = { instalado: false, builds: [] };
  let estadoPobCargado = false;
  let buildPob = leerBuildPobOverlay();
  let infoBuild: InfoBuildPob | undefined;
  let seqMejora = 0;
  let seqCrafteo = 0;
  let seqEquipadoCraft = 0;
  let claveEquipadoCraft = '';
  /** Items quitados con «Limpiar» en cada vista: no se recalculan hasta copiar o elegir otro. */
  let precioLimpiado: unknown = null;
  let mejoraLimpiada: unknown = null;
  let crafteoLimpiado: unknown = null;
  /** Base elegida a mano; manda en Crafteo hasta que se copia otro item. */
  let baseElegida: Item | null = null;
  let crafteoActual: EstadoCrafteoReal = { estado: 'sin-item' };
  let estadoStash: EstadoStashReal = {
    estado: 'reposo',
    ligaTrade,
    cuentaPoe,
    historico: obtenerHistoricoLiga(ligaTrade),
  };

  let ajustesTrade: AjustesTrade = leerAjustesTrade();
  let divisaItem: string | null = null; // divisa cambiada solo para el item actual; la de siempre se elige en Ajustes
  let baseItem: boolean | null = null; // «misma base» cambiado solo para el item actual
  let categoriaItem = true; // buscar solo en la clase del item actual
  let rarezaItem = false; // buscar solo en la rareza del item actual
  let trade: Trade | undefined;
  let filtrosTrade: Filtro[] = [];
  /** Con qué se decide qué sale marcado en el item actual, ya cargado: así se puede volver a marcar al momento. */
  let pesosTrade: DatosItem = {};
  const filtrosAutomaticos = (t: Trade, item: Item): Filtro[] =>
    filtrosMarcados(t, item, ajustesTrade, pesosTrade);
  /** Las filas recién creadas del item, o las de «Base» si está elegida. */
  const segunModo = (t: Trade, item: Item, nuevos: Filtro[]): Filtro[] => (comoBase?.ver ? filtrosDeBase(t, item, comoBase.base, nuevos) : nuevos);
  let cargandoStatsTrade = false;
  let busquedaTrade: EstadoBusquedaTrade = null;
  let abriendoOferta = false;
  let seqTrade = 0;
  let seqBusquedaTrade = 0;
  let promesaStatsActual: Promise<void> | null = null;

  function calcularEnlaceWebTrade(): string | undefined {
    if (!itemActual || !trade) return undefined;
    try {
      if (comoBase?.ver) return trade.enlaceWeb(consultaBase(trade, itemActual.item, comoBase.base.base, filtrosTrade, { ...ajustesTrade, web: true }));
      return trade.enlaceWeb(trade.consulta(itemActual.item, filtrosTrade, { ...ajustesTrade, web: true }));
    } catch {
      return undefined;
    }
  }

  function notificarTrade(): void {
    const activo = itemActual && itemActual !== precioLimpiado ? itemActual.item : null;
    cb.alCambiarTrade?.({
      item: activo,
      itemTexto: activo?.texto ?? '',
      ajustes: { ...ajustesTrade },
      cargandoStats: cargandoStatsTrade,
      filtros: filtrosTrade,
      busqueda: busquedaTrade,
      comoBase: activo ? comoBase : null,
      enlaceWeb: calcularEnlaceWebTrade(),
      divisas: ninja ? divisasConExchange(ninja) : undefined,
      ...(ofertasPob && ofertasPob.de === busquedaTrade ? { ofertasPob: { estado: ofertasPob.estado, mejoras: ofertasPob.mejoras } } : {}),
    });
  }

  let comoBase: EstadoBase | null = null;
  let ofertasPob: (OfertasPob & { de: EstadoBusquedaTrade }) | null = null;
  let seqOfertas = 0;

  const pedirOferta = (build: string, huecos?: string[]) => (texto: string) =>
    invoke<RespuestaDeltaPob>('pob_delta_trade', { build, texto, ...(huecos ? { huecos } : {}) });

  /** Calcula con PoB2 las ofertas que ya se ven. No hace peticiones al trade. */
  async function calcularOfertasPob(): Promise<void> {
    const mio = ++seqOfertas;
    const [de, build] = [busquedaTrade, buildPob];
    ofertasPob = null;
    if (!hayBuildPob() || !itemActual || !esEquipableParaPob(itemActual.item) || !de || typeof de !== 'object' || !('ofertas' in de) || !de.ofertas.length) return;
    ofertasPob = { de, estado: 'calculando', mejoras: null };
    notificarTrade();
    if (mejoraActual?.estado === 'cargando') return; // falta saber con qué hueco se compara: calcularMejoraActual vuelve a llamar
    // Las ofertas se miden en el mismo hueco que el item: si no, cada una saldría contra el set de armas más flojo.
    const ref = mejoraActual?.estado === 'listo' ? mejorHueco(mejoraActual.huecos) : undefined;
    const vigente = () => mio === seqOfertas && busquedaTrade === de && buildPob === build;
    try {
      const mejoras = await calcularOfertas(de.ofertas, pedirOferta(build, ref && [ref.huecoOriginal]), vigente);
      if (!mejoras) return;
      ofertasPob = { de, estado: 'listo', mejoras };
    } catch (e) {
      if (!vigente()) return;
      ofertasPob = { de, estado: { error: String(e) }, mejoras: null };
    }
    notificarTrade();
  }

  async function asegurarTrade(): Promise<Trade> {
    const guardada = leerLigaTradeOverlay();
    if (guardada && guardada !== ligaTrade) {
      ligaTrade = guardada;
      ajustesTrade = { ...ajustesTrade, ligaTrade };
    }
    let ligaElegida = ajustesTrade.ligaTrade || ligaTrade || liga;
    if (!ligaElegida) {
      try {
        const ligasT = await Trade.ligas(peticion);
        const mismo = ligasT.find((l) => l.id === liga || l.text === liga);
        const normal = ligasT.find((l) => !/Hardcore|HC|SSF|Standard/i.test(l.id));
        ligaElegida = (mismo ?? normal ?? ligasT[0])?.id ?? liga ?? 'Standard';
      } catch {
        ligaElegida = liga || 'Standard';
      }
      ligaTrade = ligaElegida;
      ajustesTrade = { ...ajustesTrade, ligaTrade: ligaElegida };
    }
    if (!trade || trade.liga !== ligaElegida) {
      trade = new Trade(peticion, ligaElegida);
    }
    return trade;
  }

  function prepararFiltrosTrade(item: Item): Promise<void> {
    const mio = ++seqTrade;
    seqBusquedaTrade++;
    divisaItem = null;
    baseItem = null;
    categoriaItem = true;
    rarezaItem = false;
    const { divisa, mismaBase } = leerAjustesTrade();
    ajustesTrade = { ...ajustesTrade, divisa, mismaBase, filtrarCategoria: categoriaItem, filtrarRareza: rarezaItem };
    filtrosTrade = [];
    busquedaTrade = null;
    comoBase = null;
    cargandoStatsTrade = true;
    notificarTrade();
    void baseParaCraftear(item).then((base) => {
      if (!base || mio !== seqTrade || itemActual?.item.texto !== item.texto) return;
      comoBase = { base, busqueda: null };
      notificarTrade();
    }).catch(() => {});
    const tarea = (async () => {
      try {
        const t = await asegurarTrade();
        const [datos] = await Promise.all([datosParaTasar(item, asegurarNinja), t.cargarStats()]);
        if (mio !== seqTrade || itemActual?.item.texto !== item.texto) return;
        pesosTrade = datos;
        filtrosTrade = segunModo(t, item, filtrosAutomaticos(t, item));
        cargandoStatsTrade = false;
        notificarTrade();
      } catch (e) {
        if (mio !== seqTrade || itemActual?.item.texto !== item.texto) return;
        filtrosTrade = [];
        cargandoStatsTrade = false;
        if (busquedaTrade !== 'buscando') {
          busquedaTrade = { error: String(e) };
        }
        notificarTrade();
      }
    })();
    promesaStatsActual = tarea;
    return tarea;
  }

  function actualizarAjusteTrade(parcial: Partial<AjustesTradeEditable>): void {
    const { divisa, ...resto } = parcial;
    if (divisa !== undefined) divisaItem = divisa;
    guardarAjustesTrade(resto);
    const modoAnterior = ajustesTrade.modoPrecio;
    const leido = leerAjustesTrade();
    ajustesTrade = {
      ...leido,
      divisa: divisaItem ?? leido.divisa,
      mismaBase: baseItem ?? leido.mismaBase,
      filtrarCategoria: categoriaItem,
      filtrarRareza: rarezaItem,
      ligaTrade: leido.ligaTrade || ajustesTrade.ligaTrade,
    };
    if (parcial.modoPrecio && ajustesTrade.modoPrecio !== modoAnterior) {
      aplicarModo(filtrosTrade, itemActual ? modoPara(itemActual.item, ajustesTrade.modoPrecio) : ajustesTrade.modoPrecio);
    }
    notificarTrade();
  }

  /** Buscar solo con la base del item actual, sin cambiar lo elegido en Ajustes. */
  function elegirBaseTrade(misma: boolean): void {
    if (comoBase?.ver) return; // en «Base» siempre se busca esa base
    baseItem = misma;
    ajustesTrade = { ...ajustesTrade, mismaBase: misma };
    notificarTrade();
  }

  /** Clic en la clase del item: con «solo su base» marcada pasa a buscar en toda la clase; si no, la quita o la pone. */
  function alternarCategoriaTrade(): void {
    if (comoBase?.ver) return;
    if (ajustesTrade.mismaBase) {
      baseItem = false;
      categoriaItem = true;
    } else {
      categoriaItem = !categoriaItem;
    }
    ajustesTrade = { ...ajustesTrade, mismaBase: baseItem ?? ajustesTrade.mismaBase, filtrarCategoria: categoriaItem };
    notificarTrade();
  }

  function alternarRarezaTrade(): void {
    if (comoBase?.ver) return;
    rarezaItem = !rarezaItem;
    ajustesTrade = { ...ajustesTrade, filtrarRareza: rarezaItem };
    notificarTrade();
  }

  /** Divisa por defecto de los price check (Ajustes): vale ya para el item actual. */
  function fijarDivisaPorDefecto(divisa: string): void {
    guardarAjustesTrade({ divisa });
    divisaItem = null;
    actualizarAjusteTrade({});
  }

  function alternarFiltroTrade(indice: number, activo: boolean): void {
    if (!filtrosTrade[indice]) return;
    alternarFiltroConExclusion(filtrosTrade, indice, activo);
    notificarTrade();
  }

  function anadirFiltroModTrade(stat: import('../trade').EntradaCatalogoStat, excluir = false): void {
    if (!stat.id) return;
    const existente = filtrosTrade.find((f) => f.statId === stat.id && Boolean(f.excluir) === excluir);
    if (existente) {
      existente.activo = true;
      notificarTrade();
      return;
    }
    const tipoMod = stat.tipo === 'augment'
      ? 'rune'
      : stat.tipo === 'implicit' || stat.tipo === 'fractured' || stat.tipo === 'desecrated' || stat.tipo === 'crafted' || stat.tipo === 'enchant'
        ? stat.tipo
        : 'explicit';
    filtrosTrade.push({
      mod: { texto: stat.texto, tipo: tipoMod, valores: [] },
      statId: stat.id,
      ...(stat.ids.length > 1 ? { statAlternativas: stat.ids.slice(1) } : {}),
      statTexto: stat.texto,
      activo: true,
      anadido: true,
      tipoStat: stat.tipo,
      ...(excluir ? { excluir: true } : {}),
    });
    notificarTrade();
  }

  function quitarFiltroModTrade(indice: number): void {
    if (!filtrosTrade[indice]?.anadido) return;
    filtrosTrade.splice(indice, 1);
    notificarTrade();
  }

  function actualizarMinFiltroTrade(indice: number, valorTexto: string): Filtro | undefined {
    const f = filtrosTrade[indice];
    if (!f) return undefined;
    f.min = parsearLimite(valorTexto);
    f.editado = f.min !== minimoSegunModo(f, itemActual ? modoPara(itemActual.item, ajustesTrade.modoPrecio) : ajustesTrade.modoPrecio);
    // Poner un límite a mano marca la fila: si no, ese valor no contaría al buscar.
    if (f.min !== undefined) f.activo = true;
    return f;
  }

  function actualizarMaxFiltroTrade(indice: number, valorTexto: string): Filtro | undefined {
    const f = filtrosTrade[indice];
    if (!f) return undefined;
    f.max = parsearLimite(valorTexto);
    if (f.max !== undefined) f.activo = true;
    return f;
  }

  /** Construye una entrada del historial a partir de un `Item`. */
  function entradaDeItem(item: Item, extra?: { precio?: string; fuentePrecio?: FuentePrecio; icono?: string }): EntradaHistorial {
    const icono = extra?.icono ?? resolverIconoItem(item, ninja, iconosCargados());
    return {
      hora: formatearHora(),
      cuando: Date.now(),
      nombre: item.nombre || item.base || 'Item',
      base: item.base || item.clase || '',
      rareza: item.rareza,
      nivelItem: item.nivelItem,
      texto: item.texto,
      ...(extra?.precio !== undefined ? { precio: extra.precio } : {}),
      ...(extra?.fuentePrecio ? { fuentePrecio: extra.fuentePrecio } : {}),
      ...(icono ? { icono } : {}),
    };
  }

  /** Registra en el historial una oferta concreta del trade consultada por el jugador. */
  async function registrarOfertaEnHistorial(o: Oferta): Promise<void> {
    const texto = (await textoCopiado(o).catch(() => undefined)) ?? o.textoJuego;
    const item = texto ? parsearItem(texto) : null;
    if (!item) return;
    const enPrimaria = o.cantidad !== undefined && o.divisa ? ninja?.divisas.aPrimaria(o.cantidad, o.divisa) : undefined;
    const precio =
      o.cantidad !== undefined && o.divisa
        ? enPrimaria !== undefined && ninja
          ? precioEn(ninja.divisas, enPrimaria, o.divisa).texto
          : `${redondear(o.cantidad)} ${abreviar(o.divisa)}`
        : undefined;
    const nueva = entradaDeItem(item, { precio, fuentePrecio: 'trade', icono: o.icono });
    historial = anadirAlHistorial(historial, nueva);
    guardarHistorial(historial);
    cb.alCambiarHistorial(historial);
  }

  /** Guarda en el historial el precio obtenido al consultar el trade para un item. */
  function registrarPrecioTrade(res: ResultadoTrade, objetivo: Item, n: Ninja): void {
    if (res.aproximada) return;
    const divisas = divisasConExchange(n);
    const resumen = resumirOfertas(res.ofertas, divisas);
    if (
      resumen.estimado !== undefined &&
      (objetivo.rareza === 'Rare' || objetivo.rareza === 'Magic' || objetivo.rareza === 'Normal' || objetivo.rareza === 'Gem')
    ) {
      const precioFmt = precioEn(divisas, resumen.estimado, resumen.moneda).texto;
      historial = guardarPrecioTradeEnHistorial(historial, entradaDeItem(objetivo), precioFmt);
      guardarHistorial(historial);
      cb.alCambiarHistorial(historial);
    }
  }

  /** Enseña las ofertas y guarda su precio en el historial. */
  function mostrarResultadoTrade(res: ResultadoTrade, objetivo: Item, n: Ninja): void {
    busquedaTrade = res;
    registrarPrecioTrade(res, objetivo, n);
    notificarTrade();
    void calcularOfertasPob();
  }

  /** Resultado de una búsqueda del overlay: se aprovecha aquí sin volver a preguntar al trade. */
  async function recibirBusquedaOverlay({ texto, resultado: res, filtros, elegido }: BusquedaDeOverlay): Promise<void> {
    // La búsqueda de aquí solo se da por sustituida cuando este resultado se va a enseñar: si es de otro item, sigue.
    const mio = seqBusquedaTrade;
    if (itemActual?.item.texto !== texto) {
      const itemOverlay = parsearItem(texto);
      if (itemOverlay) {
        const n = await asegurarNinja();
        await n.cargarDivisas();
        registrarPrecioTrade(res, itemOverlay, n);
      }
      return;
    }
    const n = await asegurarNinja();
    await Promise.all([n.cargarDivisas(), cargarIconos(peticion), promesaStatsActual]);
    const objetivo = itemActual?.item;
    if (mio !== seqBusquedaTrade || !objetivo || objetivo.texto !== texto) return;
    seqBusquedaTrade++;
    // Con los filtros con los que se buscó: si no, los mods resaltados y el enlace serían de otra búsqueda.
    if (filtros && elegido) {
      if (comoBase) comoBase = { ...comoBase, ver: false };
      filtrosTrade = filtros;
      if (elegido.divisa !== ajustesTrade.divisa) divisaItem = elegido.divisa;
      if (elegido.mismaBase !== ajustesTrade.mismaBase) baseItem = elegido.mismaBase;
      categoriaItem = elegido.filtrarCategoria;
      rarezaItem = elegido.filtrarRareza;
      ajustesTrade = { ...ajustesTrade, ...elegido };
    }
    mostrarResultadoTrade(res, objetivo, n);
  }

  async function buscarEnTrade(): Promise<void> {
    if (!itemActual) return;
    if (busquedaTrade === 'buscando') return;
    const objetivo = itemActual.item;
    const mio = ++seqBusquedaTrade;
    busquedaTrade = 'buscando';
    elegirModoBase(false);
    notificarTrade();
    try {
      if (promesaStatsActual) {
        await promesaStatsActual;
      }
      if (mio !== seqBusquedaTrade || itemActual?.item.texto !== objetivo.texto) return;
      const [n, t] = await Promise.all([asegurarNinja(), asegurarTrade()]);
      await Promise.all([n.cargarDivisas(), cargarIconos(peticion), t.cargarStats()]);
      if (mio !== seqBusquedaTrade || itemActual?.item.texto !== objetivo.texto) return;
      if (filtrosTrade.length === 0 && (objetivo.mods.length > 0 || cargandoStatsTrade)) {
        const datos = await datosParaTasar(objetivo, asegurarNinja);
        if (mio !== seqBusquedaTrade || itemActual?.item.texto !== objetivo.texto) return;
        pesosTrade = datos;
        filtrosTrade = filtrosAutomaticos(t, objetivo);
        cargandoStatsTrade = false;
      }
      const res = (await tasar(objetivo, { ninja: n, trade: t }, { fuente: 'trade', ajustes: ajustesTrade, filtros: filtrosTrade, datos: pesosTrade })).resultado!;
      if (mio !== seqBusquedaTrade || itemActual?.item.texto !== objetivo.texto) return;
      mostrarResultadoTrade(res, objetivo, n);
    } catch (e) {
      if (mio !== seqBusquedaTrade || itemActual?.item.texto !== objetivo.texto) return;
      busquedaTrade = { error: String(e) };
      notificarTrade();
    }
  }

  async function buscarParecidasPrecio(): Promise<void> {
    if (!itemActual) return;
    if (busquedaTrade === 'buscando') return;
    const objetivo = itemActual.item;
    const usados = structuredClone(filtrosTrade);
    const mio = ++seqBusquedaTrade;
    busquedaTrade = 'buscando';
    elegirModoBase(false);
    notificarTrade();
    try {
      const [n, t] = await Promise.all([asegurarNinja(), asegurarTrade()]);
      await Promise.all([n.cargarDivisas(), cargarIconos(peticion), t.cargarStats()]);
      if (mio !== seqBusquedaTrade || itemActual?.item.texto !== objetivo.texto) return;
      const consulta = t.consulta(objetivo, usados, ajustesTrade);
      const res = await buscarParecidas(
        consulta,
        usados,
        (c) => t.buscar(c),
        (o) => identificarFiltrosOferta(t, o),
        () => mio === seqBusquedaTrade && itemActual?.item.texto === objetivo.texto,
      );
      if (mio !== seqBusquedaTrade || itemActual?.item.texto !== objetivo.texto) return;
      mostrarResultadoTrade(res ? { ...res, ofertas: compararOfertas(objetivo, pesosTrade.pool, res.ofertas) } : { total: 0, ofertas: [], enlace: t.enlaceWeb(consulta), aproximada: true }, objetivo, n);
    } catch (e) {
      if (mio !== seqBusquedaTrade || itemActual?.item.texto !== objetivo.texto) return;
      busquedaTrade = { error: String(e) };
      notificarTrade();
    }
  }

  /** Busca el item solo como base, con lo que haya marcado. Va aparte: no toca la búsqueda normal ni el historial. */
  async function buscarBase(): Promise<void> {
    if (!itemActual || !comoBase || comoBase.busqueda === 'buscando') return;
    const objetivo = itemActual.item;
    elegirModoBase(true);
    let usados = structuredClone(filtrosTrade); // se pueden tocar mientras se busca
    const estado: EstadoBase = { ...comoBase, busqueda: 'buscando', buscada: baseSegunFiltros(comoBase.base, usados) };
    comoBase = estado;
    notificarTrade();
    let busqueda: EstadoBase['busqueda'];
    try {
      const [n, t] = await Promise.all([asegurarNinja(), asegurarTrade()]);
      await Promise.all([n.cargarDivisas(), cargarIconos(peticion), t.cargarStats()]);
      if (!usados.length) {
        await promesaStatsActual;
        usados = filtrosDeBase(t, objetivo, estado.base, filtrosAutomaticos(t, objetivo));
      }
      busqueda = await sinRepetirBusquedas(t, mejorasRecientes).buscar(consultaBase(t, objetivo, estado.base.base, usados, ajustesTrade));
    } catch (e) {
      busqueda = { error: e instanceof Error ? e.message : String(e) };
    }
    // Si mientras tanto se ha elegido Rápido o Amplio, el precio llega igual pero la lista sigue siendo la normal.
    if (comoBase?.base !== estado.base || comoBase.busqueda !== 'buscando') return;
    comoBase = { ...comoBase, busqueda };
    notificarTrade();
  }

  /**
   * «Base» junto a Rápido y Amplio, sin buscar todavía: marca solo lo que busca, y al volver se marca otra vez lo que sale solo
   * según Ajustes. Sin filas todavía (se están cargando los mods del trade), las prepara quien las carga.
   */
  function elegirModoBase(ver: boolean): void {
    if (!comoBase || Boolean(comoBase.ver) === ver) return;
    comoBase = { ...comoBase, ver };
    if (itemActual && trade && filtrosTrade.length) {
      filtrosTrade = segunModo(trade, itemActual.item, filtrosAutomaticos(trade, itemActual.item));
    }
    notificarTrade();
  }

  async function huecosMejora(): Promise<HuecoMejora[] | null> {
    if (!hayBuildPob()) return null;
    return (await invoke<{ huecos: HuecoMejora[] }>('pob_huecos', { build: buildPob })).huecos;
  }

  async function leerPersonaje(): Promise<DatosPersonaje | null> {
    if (!hayBuildPob()) return null;
    return invoke<DatosPersonaje>('pob_personaje', { build: buildPob });
  }

  async function leerImpactoEquipo(): Promise<ImpactoEquipoPersonaje | null> {
    if (!hayBuildPob()) return null;
    return invoke<ImpactoEquipoPersonaje>('pob_impacto_equipo', { build: buildPob });
  }

  async function leerImpactoGema(grupo: number, gema: number): Promise<ImpactoGemaPersonaje | null> {
    if (!hayBuildPob()) return null;
    return invoke<ImpactoGemaPersonaje>('pob_impacto_gema', { build: buildPob, grupo, gema });
  }

  async function leerOptimizador(prioridad: 'equilibrado' | 'dano' | 'defensa'): Promise<ResultadoOptimizador | null> {
    if (!hayBuildPob()) return null;
    return invoke<ResultadoOptimizador>('pob_optimizador', { build: buildPob, prioridad });
  }

  async function cambiarHabilidadRapida(habilidad: string | undefined, nombre: string | undefined, parte?: number): Promise<void> {
    if (!hayBuildPob()) return;
    const build = buildPob;
    const actual = await invoke<OpcionesCalculo>('pob_calculo', { build });
    if (buildPob !== build) return;
    const prev = actual?.ajustes ?? {};
    const siguiente: AjustesCalculo = {
      ...prev,
      ...(habilidad ? { habilidad, nombre } : {}),
      ...(parte !== undefined ? { parte } : {}),
    };
    if (parte === undefined) delete siguiente.parte;
    await guardarCalculo(siguiente);
  }

  async function cambiarLoadout(sel: { itemSet?: number; skillSet?: number; treeSpec?: number }): Promise<void> {
    if (!hayBuildPob()) return;
    const build = buildPob;
    const actual = await invoke<OpcionesCalculo>('pob_calculo', { build });
    if (buildPob !== build) return;
    const prev = actual?.ajustes ?? {};
    const siguiente: AjustesCalculo = { ...prev };
    if (sel.itemSet !== undefined) siguiente.itemSet = sel.itemSet;
    if (sel.skillSet !== undefined) siguiente.skillSet = sel.skillSet;
    if (sel.treeSpec !== undefined) siguiente.treeSpec = sel.treeSpec;
    await guardarCalculo(siguiente);
  }

  async function equiparItemsOverride(items: Record<string, string> | null): Promise<void> {
    if (!hayBuildPob()) return;
    const build = buildPob;
    const actual = await invoke<OpcionesCalculo>('pob_calculo', { build });
    if (buildPob !== build) return;
    const prev = actual?.ajustes ?? {};
    const siguiente: AjustesCalculo = { ...prev };
    if (items && Object.keys(items).length > 0) {
      siguiente.itemsOverride = items;
    } else {
      delete siguiente.itemsOverride;
    }
    await guardarCalculo(siguiente);
  }

  async function evaluarConjunto(
    huecos: Record<string, string>,
  ): Promise<{ base: Record<string, number | undefined>; despues: Record<string, number | undefined>; aplicados: number; retirados?: Array<{ hueco: string; nombre: string; motivo: string }>; incidencias?: Array<Record<string, unknown>>; completa?: boolean; habilidad?: string } | null> {
    if (!hayBuildPob()) return null;
    const build = buildPob;
    const res = await invoke<{ base: Record<string, number | undefined>; despues: Record<string, number | undefined>; aplicados: number; retirados?: Array<{ hueco: string; nombre: string; motivo: string }>; incidencias?: Array<Record<string, unknown>>; completa?: boolean; habilidad?: string }>('pob_evaluar_conjunto', { build, huecos });
    return buildPob === build ? res : null;
  }

  async function simularEquipo(
    cambios: Record<string, { accion: 'equipar' | 'quitar'; texto?: string; copiarRunas?: boolean }>,
    setArmas?: number,
  ): Promise<{
    base: Record<string, number | undefined>;
    despues: Record<string, number | undefined>;
    aplicados: Array<{ hueco: string; accion: string; ok: boolean; nombre?: string; base?: string }>;
    retirados: Array<{ hueco: string; nombre: string; motivo: string }>;
    incidencias: Array<{
      codigo: string;
      gravedad: 'bloqueante' | 'advertencia' | 'informacion';
      huecos: string[];
      piezas?: string[];
      habilidad?: string;
      atributo?: string;
      anterior?: number;
      actual?: number;
      requerido?: number;
      preexistente: boolean;
    }>;
    completa: boolean;
    habilidad?: string;
  } | null> {
    if (!hayBuildPob()) return null;
    const build = buildPob;
    const res = await invoke<{
      base: Record<string, number | undefined>;
      despues: Record<string, number | undefined>;
      aplicados: Array<{ hueco: string; accion: string; ok: boolean; nombre?: string; base?: string }>;
      retirados: Array<{ hueco: string; nombre: string; motivo: string }>;
      incidencias: Array<{
        codigo: string;
        gravedad: 'bloqueante' | 'advertencia' | 'informacion';
        huecos: string[];
        piezas?: string[];
        habilidad?: string;
        atributo?: string;
        anterior?: number;
        actual?: number;
        requerido?: number;
        preexistente: boolean;
      }>;
      completa: boolean;
      habilidad?: string;
    }>('pob_simular_equipo', { build, cambios, setArmas: setArmas ?? null });
    return buildPob === build ? res : null;
  }

  const guias = async (): Promise<Guia[] | null> => (hayBuildPob() ? invoke<Guia[]>('guias_listar') : null);
  const importarGuia = (contenido: string, archivo: string): Promise<Guia> =>
    invoke<Guia>('guia_importar', { contenido, archivo });
  const importarGuiaCodigo = (nombre: string, codigo: string): Promise<Guia> =>
    invoke<Guia>('guia_importar_codigo', { nombre, codigo });
  const borrarGuia = (archivo: string): Promise<void> =>
    invoke<void>('guia_borrar', { archivo });
  const compararConGuia = (archivo: string): Promise<RespuestaGuia> => invoke<RespuestaGuia>('guia_comparar', { build: buildPob, archivo });
  const calcularCambiosGuia = async (cambios: CambioGuia[]): Promise<ResultadoCambio[]> =>
    (await invoke<{ cambios: ResultadoCambio[] }>('guia_cambios', { build: buildPob, cambios })).cambios;
  const buscarPiezaGuia = async (p: ComparacionPieza, opciones?: OpcionesEnlaceTradeGuia): Promise<void> => {
    const url = await enlaceTradeGuia(await asegurarTrade(), p, leerAjustesTrade(), opciones);
    if (url) abrirUrlExterna(url);
  };
  const prepararGuia = async (p: ComparacionPieza) => {
    const t = await asegurarTrade();
    await t.cargarStats();
    const prep = await prepararTradeGuia(t, p, undefined, leerAjustesTrade());
    if (!prep) throw new Error(tx('Esta pieza de la guía no dice lo bastante para buscarla.'));
    return { t, prep };
  };
  const modsPiezaGuia = async (p: ComparacionPieza) => modsDeGuia((await prepararGuia(p)).prep);

  /** Ofertas parecidas a una pieza de la guía con los mods elegidos, comparadas con la build. Solo al pulsar «Buscar». */
  async function buscarEnGuia(p: ComparacionPieza, o: OpcionesMejora, alAvanzar: (fase: FaseMejora) => void): Promise<ResultadoMejora> {
    const build = buildPob;
    alAvanzar('trade');
    const [n, { t, prep }] = await Promise.all([asegurarNinja(), prepararGuia(p)]);
    await Promise.all([n.cargarDivisas(), cargarIconos(peticion)]);
    const { filtros, consulta } = consultaGuiaElegida(t, prep, {
      conMods: o.conMods ?? [],
      sinMods: o.sinMods ?? [],
      estado: ajustesTrade.estado,
      precio: precioParaTrade(o),
    });
    // Con menos de dos mods no hay nada que aflojar: la búsqueda tal cual.
    const parecidas = await buscarParecidas(consulta, filtros, (c) => t.buscar(c), (x) => identificarFiltrosOferta(t, x), () => true, PASOS_GUIA);
    const res = parecidas ?? (await t.buscar(consulta));
    const ofertas = sinRepetidas(res.ofertas);
    alAvanzar('ofertas');
    const mejoras = await calcularOfertas(ofertas, pedirOferta(build, [o.hueco]), () => true);
    return {
      busqueda: { ...res, ofertas },
      mejoras: mejoras ?? [],
      principales: [],
      parecidas: true,
      conPrecio: Boolean(o.precioMaximo),
    };
  }

  async function modsTrade(todas = false): Promise<string[]> {
    const t = await asegurarTrade();
    await t.cargarStats();
    return t.textosMods(todas);
  }

  async function pseudosTrade(): Promise<string[]> {
    const t = await asegurarTrade();
    await t.cargarStats();
    return t.textosPseudo();
  }

  async function catalogoTrade(): Promise<import('../trade').EntradaCatalogoStat[]> {
    const t = await asegurarTrade();
    await t.cargarStats();
    return t.catalogoStats();
  }

  // Repetir la misma búsqueda de mejora no gasta otra vez el cupo de GGG.
  const mejorasRecientes = new BusquedasRecientes();

  async function buscarMejora(o: OpcionesMejora, alAvanzar: (fase: FaseMejora) => void): Promise<ResultadoMejora> {
    const build = buildPob;
    alAvanzar('pesos');
    const [todos, n, t] = await Promise.all([
      invoke<RespuestaPesosPob>('pob_pesos', { build, hueco: o.hueco, pesos: PESOS_PRIORIDAD[o.prioridad] }),
      asegurarNinja(),
      asegurarTrade(),
    ]);
    alAvanzar('trade');
    const [sesion] = await Promise.all([
      invoke<EstadoPoesessid>('poesessid_estado').catch((): EstadoPoesessid => 'no'),
      n.cargarDivisas(),
      cargarIconos(peticion),
      t.cargarStats(),
    ]);
    const grupos = gruposDeMods(o, (texto, tipo) => t.idsDeModConTipo(texto, tipo));
    const pesos = sinEvitados(todos, grupos);
    if (!pesos.mods.length) throw new Error(tx('PoB2 no encuentra ningún mod que suba tu build en ese hueco.'));
    const res = await buscarMejoras(sinRepetirBusquedas(t, mejorasRecientes), pesos, {
      grupos,
      estado: ajustesTrade.estado,
      precio: precioParaTrade(o),
      conSesion: sesion === 'guardado',
    });
    const ofertas = sinRepetidas(res.ofertas);
    alAvanzar('ofertas');
    const mejoras = await calcularOfertas(ofertas, pedirOferta(build, [o.hueco]), () => true);
    const principales = [...new Set(pesos.mods.map((m) => t.textoStat(m.id)).filter((x): x is string => Boolean(x)))].slice(0, 5).map((x) => x.replace(/#/g, 'X'));
    return {
      busqueda: { ...res, ofertas },
      mejoras: mejoras ?? [],
      principales,
      sinPonderar: Boolean(res.sinPonderar),
      sesionCaducada: sesion === 'caducado' || Boolean(res.sesionCaducada),
      conPrecio: Boolean(o.precioMaximo),
      conMods: grupos.length > 0,
    };
  }

  /** Cuánto cuesta comprar hecho el objetivo del planificador: una sola búsqueda por pulsación. */
  async function buscarHecho(objetivo: Item): Promise<{ precio?: number; total: number; enlace: string; sinReconocer: number }> {
    const [n, t] = await Promise.all([asegurarNinja(), asegurarTrade()]);
    await t.cargarStats();
    // Sin tolerancia ni comparar: los mínimos son ya la peor tirada que el plan da por buena, y se compra uno que los cumpla.
    const ajustes = { ...ajustesTrade, tolerancia: 0, modoPrecio: 'rapido' as const, mismaBase: true, filtrarCategoria: true, filtrarRareza: false };
    const filtros = crearFiltrosItem(t, objetivo, ajustes);
    const { estimado, resultado } = await tasar(objetivo, { ninja: n, trade: t }, { fuente: 'trade', ajustes, filtros, datos: {}, comparar: false });
    const res = resultado!;
    return {
      precio: estimado,
      total: res.total,
      enlace: res.enlace,
      sinReconocer: filtros.filter((f) => !f.propiedad && f.mod.tipo === 'explicit' && !f.statId).length,
    };
  }

  /** Precio de los items parecidos a uno que ya vendes, buscado como en Price Check y sin contar tus anuncios. */
  async function tasarListado(it: ListadoStash, ligaPedida: string, cuenta: string): Promise<Tasacion> {
    const texto = await textoCopiado({ textoJuego: it.textoJuego, baseItem: it.base });
    const objetivo = texto ? parsearItem(texto) : null;
    if (!objetivo) throw new Error(tx('Este tipo de item no se puede tasar.'));
    const [n, t] = await Promise.all([asegurarNinja(), asegurarTrade()]);
    if (t.liga !== ligaPedida) throw new Error(tx('Has cambiado de liga: pulsa «Actualizar».'));
    const { estado, tolerancia, mismaBase } = leerAjustesTrade();
    // La divisa y la antigüedad son filtros de Price Check: aquí dejarían fuera ofertas y el precio saldría torcido.
    const r = await tasar(objetivo, { ninja: n, trade: t }, {
      fuente: 'trade',
      ajustes: { estado, tolerancia, mismaBase },
      excluir: (o) => ofertasAjenas([o], cuenta).length === 0,
    });
    const filtros = r.filtros!;
    return {
      ...(r.estimado !== undefined ? { estimado: r.estimado } : {}),
      confianza: r.confianza!,
      vendedores: r.valores!.length,
      apartados: r.apartados!,
      ...(r.rango ? { rango: r.rango } : {}),
      ...(r.todas ? { todas: r.todas } : {}),
      ...(buscaRolls(objetivo, filtros) ? { rolls: true } : {}),
      ofertas: r.resultado!.ofertas.map(ofertaGuardada),
      misMods: objetivo.mods.map((m) => m.texto),
      nMios: contarImplicitos(objetivo.mods),
      buscados: modsBuscados(filtros, objetivo),
      enlace: r.resultado!.enlace,
      fecha: new Date().toISOString(),
    };
  }

  const tienda = crearTienda({
    lectura: () => {
      const p = leerPublicas(ligaTrade);
      return { liga: ligaTrade, cuenta: cuentaPoe, items: p?.cuenta === cuentaPoe ? p.items : [] };
    },
    ninja: () => ninja,
    tasar: tasarListado,
    alCambiar: () => cb.alCambiarTienda?.(),
  });

  async function buscarHistorialEnTrade(indice: number): Promise<void> {
    const entrada = historial[indice];
    if (!entrada) return;
    seleccionarEntradaHistorial(indice);
    await buscarEnTrade();
  }

  /** Valor de cada pestaña en el último cálculo, para saber cuánto cambia con el siguiente. */
  let aportaciones: { liga: string; valores: Map<string, { valor: number; fecha: string }> } = { liga: '', valores: new Map() };
  let seqStash = 0;
  /** Ha llegado una captura o una corrección mientras se leían las pestañas públicas. */
  let recalcularAlTerminar = false;
  /** Liga con una lectura que aún no ha entrado en el histórico (poe.ninja no respondía u otro cálculo se adelantó). */
  let ligaPorRegistrar: string | null = null;

  /**
   * Suma la última lectura de las pestañas públicas y las leídas por captura. Si no es al arrancar, apunta el total en el
   * histórico.
   */
  async function recalcularStash(motivo: 'inicio' | 'lectura' | 'correccion'): Promise<void> {
    if (estadoStash.estado === 'leyendo') {
      recalcularAlTerminar = true; // cuando acabe la lectura de las públicas, también si falla
      return;
    }
    recalcularAlTerminar = false;
    const mio = ++seqStash;
    // Si mientras tanto empieza la lectura de las públicas, se calcula al acabar ella.
    const adelantado = () => {
      if (mio === seqStash && estadoStash.estado === 'leyendo') recalcularAlTerminar = true;
      return mio !== seqStash || estadoStash.estado === 'leyendo';
    };
    const n = await asegurarNinja();
    ligaTrade ||= liga;
    const registrar = motivo !== 'inicio' || ligaPorRegistrar === ligaTrade;
    if (registrar) ligaPorRegistrar = ligaTrade;
    const capturas = Object.entries(leerCapturas(ligaTrade));
    const guardadas = leerPublicas(ligaTrade);
    const publicas = guardadas?.cuenta === cuentaPoe ? guardadas : undefined;
    if (!registrar && !capturas.length && !publicas) {
      if (!adelantado()) notificarStash({ ...estadoStash, estado: 'reposo', progreso: undefined, valoracion: undefined, fechaPublicas: undefined });
      return;
    }
    await (capturas.length ? n.cargarExchange() : n.cargarDivisas());
    if (adelantado()) return;
    if (capturas.length && !n.todosLosExchange().length) {
      ninja = undefined; // para volver a intentarlo la próxima vez
      notificarStash({ ...estadoStash, estado: 'error', ligaTrade, error: tx('poe.ninja no responde: no se pueden valorar las pestañas leídas.') });
      return;
    }
    const nombres = leerNombres();
    const valoracion = combinar(
      publicas && valorarStash(publicas.items, n.divisas),
      capturas.map(([id, c]) => valorarCaptura(id, c, nombres, n)),
      n.divisas.primaria,
    );

    const valores = new Map<string, { valor: number; fecha: string }>();
    for (const p of valoracion.pestañas) {
      const clave = p.captura?.id ?? `publicas:${cuentaPoe}`;
      valores.set(clave, { valor: (valores.get(clave)?.valor ?? 0) + p.valor, fecha: p.captura?.fecha ?? publicas?.fecha ?? '' });
    }
    const primeraEnMemoria = aportaciones.liga !== ligaTrade;
    const antes = primeraEnMemoria ? new Map<string, { valor: number; fecha: string }>() : aportaciones.valores;
    // Al recargar la ventana (Ctrl+R), `aportaciones` empieza vacío en memoria: no emitir `cambios`
    // o `ajustarBase` sumaría todo el Patrimonio otra vez a `base.total` en cada recarga.
    const cambios = primeraEnMemoria
      ? undefined
      : [...new Set([...antes.keys(), ...valores.keys()])].map((k): CambioFuente => ({
          antes: antes.get(k),
          valor: valores.get(k)?.valor ?? 0,
          ajeno: motivo === 'correccion' || !valores.has(k),
        }));
    if (registrar) ligaPorRegistrar = null;
    // Sin apuntar el total, lo que cambie se compara en la próxima lectura con la última apuntada.
    if (registrar || aportaciones.liga !== ligaTrade) aportaciones = { liga: ligaTrade, valores };

    notificarStash({
      ...estadoStash,
      estado: 'listo',
      ligaTrade,
      cuentaPoe,
      progreso: undefined,
      error: undefined,
      valoracion,
      historico: registrar ? registrarHistoricoLiga(ligaTrade, valoracion.total) : obtenerHistoricoLiga(ligaTrade),
      fechaPublicas: publicas?.fecha,
      actualizado: registrar ? formatearHora() : undefined,
      cambios: registrar ? cambios : undefined,
    });
  }

  function notificarStash(estado: EstadoStashReal): void {
    estadoStash = { ...estado, cambios: undefined }; // los cambios se avisan una sola vez
    cb.alCambiarStash?.(estado);
  }

  function notificarMapa(): void {
    if (!ultimoMapa) {
      cb.alCambiarMapa?.({
        item: null,
        mapa: null,
        evaluacion: null,
        mapasPeligro: [...mapasPeligro],
      });
      return;
    }
    const mapa = leerMapa(ultimoMapa.item);
    const evaluacion = evaluarMapa(mapa, PATRONES_MAPA_DEFECTO, mapasPeligro);
    cb.alCambiarMapa?.({
      item: ultimoMapa.item,
      hora: ultimoMapa.hora,
      mapa,
      evaluacion,
      mapasPeligro: [...mapasPeligro],
    });
  }

  function guardarMapasPeligro(ids: string[]): void {
    const normalizados = normalizarMapasPeligro(ids);
    guardarMapasPeligroOverlay(normalizados);
    mapasPeligro = normalizados;
    notificarMapa();
  }

  function buscarUltimoMapaEnHistorial(): { item: Item; hora: string } | null {
    for (const entrada of historial) {
      const parsed = parsearItem(entrada.texto);
      if (parsed && esMapa(parsed)) return { item: parsed, hora: entrada.hora };
    }
    return null;
  }

  function guardarCuentaPoe(cuenta: string): void {
    const limpia = cuenta.trim();
    if (limpia === cuentaPoe) return;
    guardarCuentaPoeOverlay(limpia);
    cuentaPoe = limpia;
    notificarStash({ ...estadoStash, cuentaPoe, avisoLimite: undefined, error: undefined });
    void recalcularStash('inicio').catch(() => {}); // las públicas de la otra cuenta dejan de contar
  }

  async function actualizarStash(cuentaOverride?: string): Promise<void> {
    if (estadoStash.estado === 'leyendo') return;
    if (cuentaOverride !== undefined) {
      const limpia = cuentaOverride.trim();
      guardarCuentaPoeOverlay(limpia);
      cuentaPoe = limpia;
    }
    const ligaActual = leerLigaTradeOverlay() || ligaTrade || liga;
    if (ligaActual) ligaTrade = ligaActual;

    if (!cuentaPoe) {
      notificarStash({
        ...estadoStash,
        estado: 'error',
        ligaTrade,
        cuentaPoe,
        progreso: undefined,
        historico: obtenerHistoricoLiga(ligaTrade),
        error: tx('Introduce tu cuenta de Path of Exile 2 (Nombre#1234).'),
      });
      return;
    }

    notificarStash({
      ...estadoStash,
      estado: 'leyendo',
      ligaTrade,
      cuentaPoe,
      progreso: { leidos: 0, total: 0 },
      error: undefined,
    });

    try {
      const n = await asegurarNinja();
      await n.cargarDivisas();
      if (!ligaTrade) {
        const ligasT = await Trade.ligas(peticion);
        ligaTrade = ligasT[0]?.id || n.liga || 'Standard';
      }

      // La liga o la cuenta pueden cambiar en el overlay a mitad de la lectura: lo leído es de las de ahora.
      const [ligaLeida, cuentaLeida] = [ligaTrade, cuentaPoe];
      const res = await leerListados(peticion, ligaLeida, cuentaLeida, (leidos, total) => {
        notificarStash({
          ...estadoStash,
          estado: 'leyendo',
          ligaTrade,
          cuentaPoe,
          progreso: { leidos, total },
          error: undefined,
        });
      });

      guardarPublicas(ligaLeida, { cuenta: cuentaLeida, fecha: new Date().toISOString(), items: res.items });
      const vigente = ligaLeida === ligaTrade && cuentaLeida === cuentaPoe;
      estadoStash = {
        ...estadoStash,
        estado: 'reposo',
        ...(vigente ? { totalListados: res.total, leidos: res.leidos, avisoLimite: res.aviso } : {}),
      };
      await recalcularStash(vigente ? 'lectura' : 'inicio');
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      notificarStash({
        ...estadoStash,
        estado: 'error',
        ligaTrade,
        cuentaPoe,
        progreso: undefined,
        historico: obtenerHistoricoLiga(ligaTrade),
        error: mensaje,
      });
      if (recalcularAlTerminar) {
        await recalcularStash('lectura').catch(() => {});
        // El cálculo borra el aviso, y las públicas siguen sin actualizar.
        if (estadoStash.estado === 'listo') notificarStash({ ...estadoStash, error: mensaje });
      }
    }
  }

  let mejoraActual: EstadoMejoraReal | null = null;
  /** Hueco con el que el usuario quiere comparar `de`; con otro item vuelve a decidirlo la app. */
  let huecoElegido: { de: string; hueco: string } | null = null;
  const conElegido = (it: Item, huecos: ResumenHuecoMejora[]) => conHuecoElegido(huecos, huecoElegido?.de === it.texto ? huecoElegido.hueco : null);

  function elegirHueco(hueco: string): void {
    if (mejoraActual?.estado !== 'listo' && mejoraActual?.estado !== 'basica') return;
    huecoElegido = { de: mejoraActual.item.texto, hueco };
    notificarMejora({ ...mejoraActual, huecos: conElegido(mejoraActual.item, mejoraActual.huecos) });
    if (mejoraActual.estado === 'listo') void calcularOfertasPob();
  }

  function notificarMejora(estado: EstadoMejoraReal): void {
    mejoraActual = estado;
    // El veredicto queda en el historial para su columna y sus filtros.
    if ((estado.estado === 'listo' || estado.estado === 'basica') && estado.huecos.length) {
      const v = mejorHueco(estado.huecos)?.veredicto;
      if (v) {
        const nuevo = actualizarVeredictoHistorial(historial, estado.item.texto, v);
        if (nuevo.some((e, i) => e !== historial[i])) {
          historial = nuevo;
          guardarHistorial(historial);
          cb.alCambiarHistorial(historial);
        }
      }
    }
    cb.alCambiarMejora?.(estado);
  }

  function notificarCrafteo(estado: EstadoCrafteoReal): void {
    crafteoActual = estado;
    cb.alCambiarCrafteo?.(estado);
    void actualizarEquipadoCraft();
  }

  const hayBuildPob = (): boolean => Boolean(buildPob) && (!estadoPobCargado || estadoPob.instalado);

  async function calcularCraft(craft: CraftPob): Promise<ResumenHuecoMejora[] | null> {
    return hayBuildPob() ? resumirMejora(await invoke<RespuestaDeltaPob>('pob_craft', { build: buildPob, craft })) : null;
  }

  async function fichasGemas(nombres: string[]): Promise<{ fichas?: Record<string, string[]>; colores?: Record<string, number> } | null> {
    if (estadoPobCargado && !estadoPob.instalado) return null;
    return invoke('pob_fichas_gema', { nombres });
  }

  /** Busca lo que se lleva puesto en el hueco del item de Craft: en la build de PoB2 o, sin ella, en el equipo guardado. */
  async function actualizarEquipadoCraft(): Promise<void> {
    const it = crafteoActual.estado === 'listo' ? crafteoActual.item : null;
    const build = estadoPob.builds.find((b) => b.ruta === buildPob);
    const conPob = hayBuildPob();
    const clave = it && conPob ? `${buildPob}|${build?.modificada}|${estadoPob.calculo}|${it.texto}` : '';
    // La misma pieza de la misma build: ya está pedida o puesta.
    if (clave && clave === claveEquipadoCraft) return;
    claveEquipadoCraft = clave;
    const mio = ++seqEquipadoCraft;
    if (!it || !huecosPosibles(it).length) {
      cb.alCambiarEquipadoCraft?.(null);
      return;
    }
    if (!conPob) {
      cb.alCambiarEquipadoCraft?.(piezasGuardadas(it, leerEquipado()));
      return;
    }
    cb.alCambiarEquipadoCraft?.(null);
    let piezas: PiezaEquipada[];
    try {
      piezas = piezasDePob(resumirMejora(await invoke<RespuestaDeltaPob>('pob_delta', { build: buildPob, texto: it.texto }), it));
    } catch {
      piezas = piezasGuardadas(it, leerEquipado());
    }
    if (mio === seqEquipadoCraft) cb.alCambiarEquipadoCraft?.(piezas);
  }

  async function asegurarPreciosCrafteo(): Promise<void> {
    try {
      const n = await asegurarNinja();
      await Promise.all([n.cargarExchange(), cargarIconos(peticion)]);
      if (crafteoActual.estado === 'listo') {
        cb.alCambiarCrafteo?.(crafteoActual);
      }
    } catch {
      // Silencioso: sin precios de exchange, Crafteo muestra igualmente intentos esperados.
    }
  }

  function limpiarItemActual(): void {
    secuencia++;
    seqTrade++;
    seqBusquedaTrade++;
    seqOfertas++;
    seqMejora++;
    seqCrafteo++;
    itemActual = null;
    precioLimpiado = null;
    mejoraLimpiada = null;
    crafteoLimpiado = null;
    baseElegida = null;
    filtrosTrade = [];
    busquedaTrade = null;
    ofertasPob = null;
    cb.alCambiarItem(null);
    notificarTrade();
    notificarMejora({ estado: 'sin-item' });
    notificarCrafteo({ estado: 'sin-item' });
  }

  function limpiarPrecio(): void {
    seqBusquedaTrade++;
    seqOfertas++;
    precioLimpiado = itemActual;
    filtrosTrade = [];
    busquedaTrade = null;
    ofertasPob = null;
    notificarTrade();
  }

  function limpiarMejora(): void {
    seqMejora++;
    mejoraLimpiada = itemActual;
    notificarMejora({ estado: 'sin-item' });
  }

  function limpiarCrafteo(): void {
    seqCrafteo++;
    crafteoLimpiado = itemActual;
    baseElegida = null;
    notificarCrafteo({ estado: 'sin-item' });
  }

  function usarBase(texto: string): void {
    const item = parsearItem(texto);
    if (!item) return;
    baseElegida = item;
    void calcularCrafteoActual();
  }

  async function calcularCrafteoActual(): Promise<void> {
    const mio = ++seqCrafteo;
    // Base elegida a mano: con los datos incluidos, sin PoB2.
    if (baseElegida) {
      const it = baseElegida;
      const mods = await modsDeBase(it);
      if (mio !== seqCrafteo) return;
      if (!mods) {
        notificarCrafteo({ estado: 'error', item: it, mensaje: tx('Esa base no está en los datos de la app.') });
        return;
      }
      notificarCrafteo({ estado: 'listo', item: it, crafteo: analizarCrafteo(it, mods) });
      void asegurarPreciosCrafteo();
      return;
    }
    if (estadoPobCargado && !estadoPob.instalado) {
      notificarCrafteo({ estado: 'sin-pob' });
      return;
    }
    if (!itemActual || itemActual === crafteoLimpiado) {
      notificarCrafteo({ estado: 'sin-item' });
      return;
    }
    const it = itemActual.item;
    if (!esCrafteable(it)) {
      notificarCrafteo({ estado: 'no-crafteable', item: it });
      return;
    }
    notificarCrafteo({ estado: 'cargando', item: it });
    try {
      const resp = await conMateriales(await invoke<RespuestaModsPob>('pob_mods', { texto: it.texto }));
      if (mio !== seqCrafteo) return;
      const estado = analizarCrafteo(it, resp);
      notificarCrafteo({ estado: 'listo', item: it, crafteo: estado });
      void asegurarPreciosCrafteo();
    } catch (e) {
      if (mio !== seqCrafteo) return;
      notificarCrafteo({ estado: 'error', item: it, mensaje: String(e) });
    }
  }

  async function calcularMejoraActual(): Promise<void> {
    void actualizarEquipadoCraft(); // cambia con lo mismo: la build, PoB2 o el equipo guardado
    const mio = ++seqMejora;
    if (ofertasPob && !hayBuildPob()) { // se ha quitado la build
      seqOfertas++;
      ofertasPob = null;
      notificarTrade();
    }
    // Sin PoB2 instalado o sin build elegida: comparación básica con el equipo guardado a mano.
    const itemMejora = itemActual && itemActual !== mejoraLimpiada ? itemActual : null;
    if (!buildPob || (estadoPobCargado && !estadoPob.instalado)) {
      if (!itemMejora) {
        notificarMejora({ estado: 'sin-item' });
        return;
      }
      const it = itemMejora.item;
      if (!esEquipableParaPob(it)) {
        notificarMejora({ estado: 'no-equipable', item: it });
        return;
      }
      if (huecosPosibles(it).length) {
        notificarMejora({ estado: 'basica', item: it, huecos: conElegido(it, compararBasica(it, leerEquipado())) });
        return;
      }
    }
    if (estadoPobCargado && !estadoPob.instalado) {
      notificarMejora({ estado: 'sin-pob' });
      return;
    }
    if (!buildPob) {
      notificarMejora({ estado: 'sin-build' });
      return;
    }
    if (!itemMejora) {
      notificarMejora({ estado: 'sin-item' });
      return;
    }
    const it = itemMejora.item;
    if (!esEquipableParaPob(it)) {
      notificarMejora({ estado: 'no-equipable', item: it });
      return;
    }
    const buildNombre = infoBuild?.nombre || nombreBuildDesdeRuta(buildPob, estadoPob.builds);
    notificarMejora({ estado: 'cargando', item: it, buildNombre });
    try {
      const resp = await invoke<RespuestaDeltaPob>('pob_delta', { build: buildPob, texto: it.texto });
      if (mio !== seqMejora) return;
      infoBuild = resp.build;
      cb.alCambiarEstadoPob?.(estadoPob, buildPob, infoBuild);
      notificarMejora({
        estado: 'listo',
        item: it,
        build: resp.build,
        buildNombre: resp.build.nombre || buildNombre,
        huecos: conElegido(it, resumirMejora(resp, it)),
      });
      void calcularOfertasPob(); // si ya hay ofertas: la build o PoB2 pueden haber cambiado
    } catch (e) {
      if (mio !== seqMejora) return;
      notificarMejora({ estado: 'error', item: it, buildNombre, mensaje: String(e) });
      void calcularOfertasPob();
    }
  }

  async function recargarEstadoPob(): Promise<EstadoPob> {
    try {
      estadoPob = await invoke<EstadoPob>('pob_estado');
    } catch {
      estadoPob = { instalado: false, builds: [] };
    }
    estadoPobCargado = true;
    cb.alCambiarEstadoPob?.(estadoPob, buildPob, infoBuild);
    void calcularMejoraActual();
    void calcularCrafteoActual();
    return estadoPob;
  }

  /** Nombre, clase y nivel de la build activa (la cabecera de Inicio los enseña). */
  async function leerInfoBuild(): Promise<void> {
    const ruta = buildPob;
    if (!ruta || !estadoPob.instalado) return;
    const res = await invoke<RespuestaBuildPob>('pob_build', { build: ruta });
    if (buildPob !== ruta) return;
    infoBuild = res.build;
    cb.alCambiarEstadoPob?.(estadoPob, buildPob, infoBuild);
  }

  /** Cada pocos minutos: si la build se ha guardado de nuevo en PoB2, se relee y se rehace la comparación. */
  async function revisarPob(): Promise<void> {
    const ahora = await invoke<EstadoPob>('pob_estado').catch(() => undefined);
    if (!ahora) return;
    const c = cambiosPob(estadoPobCargado ? estadoPob : null, ahora, buildPob);
    if (!c.lista && !c.build) return;
    if (c.programa) {
      await actualizarPob();
      return;
    }
    estadoPob = ahora;
    estadoPobCargado = true;
    cb.alCambiarEstadoPob?.(estadoPob, buildPob, infoBuild);
    if (!c.build) return;
    await leerInfoBuild().catch(() => {});
    void calcularMejoraActual();
  }

  async function actualizarPob(): Promise<EstadoPob> {
    await invoke('pob_reiniciar');
    const estado = await recargarEstadoPob();
    await leerInfoBuild();
    void emit('pob-actualizado', 'principal').catch(() => {});
    return estado;
  }

  async function descargarMotorPob(alAvanzar: (hechos: number, total: number) => void): Promise<string> {
    const dejar = await listen<{ hechos: number; total: number }>('pob-motor-progreso', (ev) => alAvanzar(ev.payload.hechos, ev.payload.total));
    try {
      const version = await invoke<string>(estadoPob.instalado && !estadoPob.propio ? 'pob_instalado_actualizar' : 'pob_motor_descargar');
      await actualizarPob(); // si PoB2 no puede cargar la build elegida, que se vea el error
      return version;
    } finally {
      dejar();
    }
  }

  async function leerCalculo(): Promise<OpcionesCalculo | null> {
    return hayBuildPob() ? invoke<OpcionesCalculo>('pob_calculo', { build: buildPob }) : null;
  }

  async function guardarCalculo(ajustes: AjustesCalculo): Promise<void> {
    await invoke('pob_calculo_guardar', { build: buildPob, ajustes });
    await recargarEstadoPob(); // recalcula Upgrade, las ofertas y Craft
    void emit('pob-actualizado', 'principal').catch(() => {});
    await leerInfoBuild();
  }

  async function volverPob(): Promise<string> {
    const version = await invoke<string>('pob_instalado_volver');
    await actualizarPob();
    return version;
  }

  async function borrarMotorPob(): Promise<void> {
    await invoke('pob_motor_borrar');
    infoBuild = undefined;
    await actualizarPob();
  }

  async function pegarCodigoPob(nombre: string, codigo: string, mantenerCalculo = false): Promise<BuildPegada> {
    const origen = buildPob;
    const pegada = await invoke<BuildPegada>('pob_pegar_codigo', { nombre, codigo, anterior: origen || null });
    if (mantenerCalculo && origen && origen !== pegada.ruta) {
      await invoke('pob_calculo_copiar', { origen, destino: pegada.ruta }).catch(() => {});
    }
    await usarBuildNueva(pegada.ruta);
    return pegada;
  }

  async function cargarPlanificador(contenido: string, archivo: string): Promise<BuildPlanificador> {
    const cargada = await invoke<BuildPlanificador>('pob_cargar_planificador', { base: buildPob, contenido, archivo });
    await usarBuildNueva(cargada.ruta);
    return cargada;
  }

  async function usarBuildNueva(ruta: string): Promise<void> {
    estadoPob = await invoke<EstadoPob>('pob_estado');
    estadoPobCargado = true;
    await seleccionarBuildPob(ruta);
    // Con el mismo nombre la ruta no cambia, y el overlay no se enteraría hasta su próxima revisión.
    void emit('pob-actualizado', 'principal').catch(() => {});
    await leerInfoBuild(); // si PoB2 no puede cargarla, que se vea el error
  }

  async function borrarBuildPegada(ruta: string): Promise<void> {
    await invoke('pob_borrar_pegada', { ruta });
    limpiarDatosBuildHerramientas(ruta);
    estadoPob = await invoke<EstadoPob>('pob_estado');
    if (ruta === buildPob) await seleccionarBuildPob('');
    else cb.alCambiarEstadoPob?.(estadoPob, buildPob, infoBuild);
    void emit('pob-actualizado', 'principal').catch(() => {}); // que también salga de la lista del overlay
  }

  async function seleccionarBuildPob(ruta: string): Promise<void> {
    guardarBuildPobOverlay(ruta);
    buildPob = ruta;
    infoBuild = undefined;
    cb.alCambiarEstadoPob?.(estadoPob, buildPob, infoBuild);
    if (ruta && itemActual && esEquipableParaPob(itemActual.item)) {
      void calcularMejoraActual();
      return;
    }
    void calcularMejoraActual();
    if (ruta && estadoPob.instalado) {
      try {
        const res = await invoke<RespuestaBuildPob>('pob_build', { build: ruta });
        if (buildPob === ruta) {
          infoBuild = res.build;
          cb.alCambiarEstadoPob?.(estadoPob, buildPob, infoBuild);
        }
      } catch {
        // Silencioso: si falla la build, el error saldrá al evaluar el próximo item.
      }
    }
  }

  async function asegurarNinja(): Promise<Ninja> {
    const ligaGuardada = leerLigaOverlay();
    if (ligaGuardada && ligaGuardada !== liga) {
      liga = ligaGuardada;
      ninja = undefined;
      cb.alCambiarLiga(liga);
    }
    if (!liga) {
      const ligas = await Ninja.ligas(peticion);
      liga = ligas[0]?.name ?? 'Standard';
      cb.alCambiarLiga(liga);
      if (!ligaTrade) {
        ligaTrade = liga;
        notificarStash({
          ...estadoStash,
          ligaTrade,
          historico: obtenerHistoricoLiga(ligaTrade),
        });
      }
    }
    if (!ninja || ninja.liga !== liga) {
      ninja = new Ninja(peticion, liga);
    }
    return ninja;
  }

  let cargaPrecios: Promise<void> | undefined;
  function cargarPrecios(forzar = false): Promise<void> {
    cargaPrecios ??= (async () => {
      const actual = await asegurarNinja();
      await Promise.all([actual.cargarExchange(), actual.cargarUnicos()]);
      if (!forzar && !actual.errores.length && Date.now() - actual.creado < VIDA_PRECIOS_MS) return;
      const nuevo = new Ninja(peticion, actual.liga);
      await Promise.all([nuevo.cargarExchange(), nuevo.cargarUnicos()]);
      // Si ahora falla más que antes, valen más los precios que ya había; y si se ha cambiado de liga, estos no sirven.
      if (nuevo.errores.length > actual.errores.length || ninja !== actual) return;
      ninja = nuevo;
      await refrescarDivisas();
    })().finally(() => { cargaPrecios = undefined; });
    return cargaPrecios;
  }

  async function refrescarDivisas(): Promise<void> {
    try {
      const n = await asegurarNinja();
      await n.cargarDivisas();
      if (n !== ninja) return; // se ha cambiado de liga mientras tanto
      cb.alCambiarDivisas(construirTasasDivisas(n));
      if (historial.length > 0) cb.alCambiarHistorial(historial);
      notificarTrade();
      // Si poe.ninja no respondía al arrancar, las pestañas guardadas siguen sin valorar.
      if (!estadoStash.valoracion && estadoStash.estado !== 'leyendo') void recalcularStash('inicio').catch(() => {});
    } catch (e) {
      console.warn(tx('No se pudieron cargar las divisas de poe.ninja:'), e);
      cb.alFallarDivisas?.();
    }
  }

  async function valorarYNotificar(item: Item, hora: string): Promise<void> {
    const mio = ++secuencia;
    itemActual = { item, hora };
    baseElegida = null;
    const iconoInicial = resolverIconoItem(item, ninja, iconosCargados());
    cb.alCambiarItem(
      construirItemVista(item, hora, 'cargando', tx('Buscando precio…'), tx('Consultando poe.ninja…'), {
        iconoUrl: iconoInicial,
        ambientacionNinja: ninja?.ambientacion(item),
      }),
    );
    try {
      const n = await asegurarNinja();
      const v = await valorar(item, n);
      if (item.rareza === 'Currency' && !n.icono(item)) {
        await cargarIconos(peticion);
      }
      if (mio !== secuencia) return;
      const r = resumirValoracion(item, v, n);
      const iconoUrl = resolverIconoItem(item, n, iconosCargados());
      let historialCambiado = false;
      if (r.precioGuardar) {
        historial = actualizarPrecioHistorial(historial, item.texto, r.precioGuardar, 'ninja');
        historialCambiado = true;
      }
      if (iconoUrl) {
        historial = actualizarIconoHistorial(historial, item.texto, iconoUrl);
        historialCambiado = true;
      }
      if (historialCambiado) {
        guardarHistorial(historial);
        cb.alCambiarHistorial(historial);
      }
      cb.alCambiarItem(
        construirItemVista(item, hora, r.estadoPrecio, r.precioTexto, r.precioDetalle, {
          precioTotal: r.precioTotal,
          enlaceNinja: r.enlaceNinja,
          variantes: r.variantes,
          confianza: r.confianza,
          confCls: r.confCls,
          iconoUrl,
          ambientacionNinja: n.ambientacion(item),
        }),
      );
    } catch (e) {
      if (mio !== secuencia) return;
      cb.alCambiarItem(
        construirItemVista(item, hora, 'error', tx('Error al valorar'), String(e), {
          confianza: 'Error',
          confCls: 'tag tag-bad',
          iconoUrl: resolverIconoItem(item, ninja, iconosCargados()),
          ambientacionNinja: ninja?.ambientacion(item),
        }),
      );
    }
  }

  function procesarItemCopiado(texto: string): void {
    const item = parsearItem(texto);
    if (!item) return;
    const hora = formatearHora();
    const iconoInicial = resolverIconoItem(item, ninja, iconosCargados());
    const entrada: EntradaHistorial = {
      hora,
      cuando: Date.now(),
      nombre: item.nombre || item.base || 'Item',
      base: item.base || item.clase || '',
      rareza: item.rareza,
      nivelItem: item.nivelItem,
      texto: item.texto,
      ...(iconoInicial ? { icono: iconoInicial } : {}),
    };
    historial = anadirAlHistorial(historial, entrada);
    guardarHistorial(historial);
    cb.alCambiarHistorial(historial);
    if (esMapa(item)) {
      ultimoMapa = { item, hora };
      notificarMapa();
    }
    void valorarYNotificar(item, hora);
    void prepararFiltrosTrade(item);
    if (estadoPobCargado) {
      void calcularMejoraActual();
      void calcularCrafteoActual();
    }
  }

  const detalleHistorial = (e: EntradaHistorial): string =>
    fuenteDePrecio(e) === 'trade' ? tx('Último precio consultado en el trade oficial') : tx('Último precio guardado en el historial · poe.ninja');

  async function enriquecerDesdeHistorial(item: Item, entrada: EntradaHistorial, mio: number): Promise<void> {
    try {
      const n = await asegurarNinja();
      if (item.rareza === 'Unique') {
        await n.cargarUnicos();
      } else if (item.rareza === 'Currency' || item.rareza === 'Gem' || item.rareza === 'Otra' || item.rareza === 'Normal') {
        await n.cargarExchange();
        if (item.rareza === 'Currency' && !n.icono(item)) await cargarIconos(peticion);
      } else {
        return;
      }
      if (mio !== secuencia) return;
      const iconoUrl = resolverIconoItem(item, n, iconosCargados()) ?? entrada.icono;
      const ambNinja = n.ambientacion(item);
      if (iconoUrl && iconoUrl !== entrada.icono) {
        historial = actualizarIconoHistorial(historial, item.texto, iconoUrl);
        guardarHistorial(historial);
        cb.alCambiarHistorial(historial);
      }
      if (iconoUrl || ambNinja) {
        cb.alCambiarItem(
          construirItemVista(item, entrada.hora, 'listo', entrada.precio ?? '—', detalleHistorial(entrada), {
            fuentePrecio: fuenteDePrecio(entrada),
            confianza: tx('Historial'),
            confCls: 'tag',
            iconoUrl,
            ambientacionNinja: ambNinja,
          }),
        );
      }
    } catch {
      // Silencioso: la vista ya muestra los datos guardados en el historial.
    }
  }

  function seleccionarEntradaHistorial(indice: number): void {
    const entrada = historial[indice];
    if (!entrada) return;
    const item = parsearItem(entrada.texto);
    if (!item) return;
    const mio = ++secuencia;
    itemActual = { item, hora: entrada.hora };
    baseElegida = null;
    if (esMapa(item)) {
      ultimoMapa = { item, hora: entrada.hora };
      notificarMapa();
    }
    const iconoUrl = resolverIconoItem(item, ninja, iconosCargados()) ?? entrada.icono;
    const ambNinja = ninja?.ambientacion(item);
    if (entrada.precio) {
      cb.alCambiarItem(
        construirItemVista(item, entrada.hora, 'listo', entrada.precio, detalleHistorial(entrada), {
          fuentePrecio: fuenteDePrecio(entrada),
          confianza: tx('Historial'),
          confCls: 'tag',
          iconoUrl,
          ambientacionNinja: ambNinja,
        }),
      );
      if ((!iconoUrl || (item.rareza === 'Unique' && !ambNinja)) && item.rareza !== 'Rare' && item.rareza !== 'Magic') {
        void enriquecerDesdeHistorial(item, entrada, mio);
      }
    } else if (item.rareza === 'Rare') {
      cb.alCambiarItem(
        construirItemVista(
          item,
          entrada.hora,
          'trade-raro',
          tx('Sin consultar en el trade'),
          tx('Pulsa «Buscar» para consultar ofertas comparables en el trade oficial.'),
          { confianza: tx('Trade oficial'), confCls: 'tag tag-warn', iconoUrl },
        ),
      );
    } else {
      void valorarYNotificar(item, entrada.hora);
    }
    void prepararFiltrosTrade(item);
    if (estadoPobCargado) {
      void calcularMejoraActual();
      void calcularCrafteoActual();
    }
  }

  // Emitir estado inicial (liga, historial, histórico de stash local, último mapa y último item si existe).
  if (liga) cb.alCambiarLiga(liga);
  cb.alCambiarHistorial(historial);
  cb.alCambiarStash?.(estadoStash);
  void recalcularStash('inicio').catch(() => {});
  ultimoMapa = buscarUltimoMapaEnHistorial();
  notificarMapa();
  if (historial.length > 0) {
    seleccionarEntradaHistorial(0);
  } else {
    cb.alCambiarItem(null);
    notificarTrade();
  }

  // Escuchar cambios de ajustes del overlay en otra ventana (mismo origen localStorage).
  alCambiarEquipado(() => {
    if (!buildPob || !estadoPob.instalado) void calcularMejoraActual();
  });
  window.addEventListener('storage', (ev) => {
    if (ev.key === CLAVE_CAPTURAS_STASH) {
      void recalcularStash('lectura').catch(() => {});
      return;
    }
    if (ev.key === CLAVE_NOMBRES_STASH) {
      void recalcularStash('correccion').catch(() => {});
      return;
    }
    if (ev.key === CLAVE_HISTORICO_STASH) {
      notificarStash({
        ...estadoStash,
        historico: obtenerHistoricoLiga(ligaTrade),
      });
      return;
    }
    if (ev.key === 'ajustes') aplicarAjustesGuardados();
  });

  /** El item actual se vuelve a valorar en la liga nueva, sin devolver lo quitado con «Limpiar». */
  function revalorarTrasCambiarLiga(): void {
    const antes = itemActual;
    if (!antes) return;
    const base = baseElegida;
    void valorarYNotificar(antes.item, antes.hora);
    baseElegida = base;
    if (precioLimpiado === antes) precioLimpiado = itemActual;
    if (mejoraLimpiada === antes) mejoraLimpiada = itemActual;
    if (crafteoLimpiado === antes) crafteoLimpiado = itemActual;
  }

  /** Recoge lo que haya cambiado en localStorage "ajustes", desde el overlay o desde aquí. */
  function aplicarAjustesGuardados(): void {
    const nuevaLiga = leerLigaOverlay();
    if (nuevaLiga && nuevaLiga !== liga) {
      liga = nuevaLiga;
      ninja = undefined;
      cb.alCambiarLiga(liga);
      void refrescarDivisas();
      revalorarTrasCambiarLiga();
      if (crafteoActual.estado === 'listo') void asegurarPreciosCrafteo();
    }
    const nuevaLigaTrade = leerLigaTradeOverlay();
    const nuevaCuenta = leerCuentaPoeOverlay();
    if ((nuevaLigaTrade && nuevaLigaTrade !== ligaTrade) || nuevaCuenta !== cuentaPoe) {
      const cambioLigaTrade = Boolean(nuevaLigaTrade && nuevaLigaTrade !== ligaTrade);
      if (cambioLigaTrade) ligaTrade = nuevaLigaTrade;
      cuentaPoe = nuevaCuenta;
      notificarStash({
        ...estadoStash,
        estado: cambioLigaTrade && estadoStash.estado !== 'leyendo' ? 'reposo' : estadoStash.estado,
        ligaTrade,
        cuentaPoe,
        ...(cambioLigaTrade ? { valoracion: undefined, avisoLimite: undefined, error: undefined } : {}),
        historico: obtenerHistoricoLiga(ligaTrade),
      });
      void recalcularStash('inicio').catch(() => {});
    }
    const nuevaBuild = leerBuildPobOverlay();
    if (nuevaBuild !== buildPob) {
      buildPob = nuevaBuild;
      infoBuild = undefined;
      cb.alCambiarEstadoPob?.(estadoPob, buildPob, infoBuild);
      void calcularMejoraActual();
    }
    const nuevosMapas = leerMapasPeligroOverlay();
    if (nuevosMapas.join('|') !== mapasPeligro.join('|')) {
      mapasPeligro = nuevosMapas;
      notificarMapa();
    }
    const leidoTrade = leerAjustesTrade();
    const nuevosTrade: AjustesTrade = {
      ...leidoTrade,
      divisa: divisaItem ?? leidoTrade.divisa,
      mismaBase: baseItem ?? leidoTrade.mismaBase,
      filtrarCategoria: categoriaItem,
      filtrarRareza: rarezaItem,
      ligaTrade: leidoTrade.ligaTrade || ligaTrade || ajustesTrade.ligaTrade,
    };
    const cambioLigaT = nuevosTrade.ligaTrade !== ajustesTrade.ligaTrade;
    const cambioTol = nuevosTrade.tolerancia !== ajustesTrade.tolerancia;
    const cambioModo = nuevosTrade.modoPrecio !== ajustesTrade.modoPrecio;
    const cambioOtros =
      nuevosTrade.estado !== ajustesTrade.estado ||
      nuevosTrade.divisa !== ajustesTrade.divisa ||
      nuevosTrade.tiempo !== ajustesTrade.tiempo ||
      nuevosTrade.mismaBase !== ajustesTrade.mismaBase;
    if (cambioLigaT || cambioTol || cambioModo || cambioOtros) {
      ajustesTrade = nuevosTrade;
      if (cambioLigaT) {
        trade = undefined;
        // También con una búsqueda en curso: así se descarta y no se pinta como de la liga nueva.
        if (itemActual) {
          void prepararFiltrosTrade(itemActual.item);
          return;
        }
      }
      if (cambioTol && itemActual && trade && !cargandoStatsTrade) {
        // Cambia el margen, no lo que esté marcado ni lo escrito a mano: se conserva fila a fila.
        const antes = filtrosTrade;
        filtrosTrade = segunModo(trade, itemActual.item, crearFiltrosItem(trade, itemActual.item, ajustesTrade));
        filtrosTrade.forEach((f, i) => {
          const a = antes[i];
          if (a?.mod.texto !== f.mod.texto) return;
          Object.assign(f, { activo: a.activo, puntuacion: a.puntuacion, tirada: a.tirada, max: a.max });
          if (a.editado) Object.assign(f, { min: a.min, editado: true });
        });
      } else if (cambioModo && !comoBase?.ver) {
        aplicarModo(filtrosTrade, itemActual ? modoPara(itemActual.item, ajustesTrade.modoPrecio) : ajustesTrade.modoPrecio);
      }
      notificarTrade();
    }
  }

  // Escuchar items copiados emitidos por el núcleo Rust.
  await listen<{ texto: string; origen: string }>('item-copiado', (ev) => {
    procesarItemCopiado(ev.payload.texto);
  });
  await listen<BusquedaDeOverlay>('trade-encontrado', (ev) => {
    void recibirBusquedaOverlay(ev.payload).catch(() => {});
  });

  // Cargar divisas reales, iconos estáticos de divisas y estado de PoB2 en segundo plano.
  void refrescarDivisas().finally(() => {
    if (debeActualizarStashAlInicio(cuentaPoe)) void actualizarStash().catch(() => {});
  });
  void cargarIconos(peticion).then(() => notificarTrade());
  void recargarEstadoPob();
  setInterval(() => void revisarPob().catch(() => {}), REVISAR_POB_MS);
  // Con la ventana a la vista, precios nuevos cada hora: así las alertas de favoritos no se quedan con los del arranque.
  // Oculta, solo si hay favoritos que vigilar.
  let ultimaRenovacion = Date.now();
  const renovarPrecios = () => {
    if (!tocaRenovar(document.hidden, Date.now() - ultimaRenovacion, vigilaFavoritos())) return;
    if (document.hidden) ultimaRenovacion = Date.now();
    void cargarPrecios().catch(() => {});
  };
  setInterval(renovarPrecios, 5 * 60_000);
  document.addEventListener('visibilitychange', renovarPrecios);
  await listen<string>('pob-actualizado', (ev) => {
    if (ev.payload !== 'principal') void recargarEstadoPob().then(leerInfoBuild).catch(() => {});
  });

  return {
    obtenerHistorial: () => historial,
    procesarItemCopiado,
    seleccionarEntradaHistorial,
    revalorarActual: async () => {
      if (itemActual) {
        await valorarYNotificar(itemActual.item, itemActual.hora);
      }
    },
    async listarLigas() {
      const [ninjaL, tradeL] = await Promise.all([
        Ninja.ligas(peticion).catch(() => []),
        Trade.ligas(peticion).catch(() => []),
      ]);
      return ligasElegibles(ninjaL, tradeL);
    },
    elegirLiga(eleccion) {
      guardarLigaElegida(eleccion);
      aplicarAjustesGuardados(); // el evento 'storage' solo llega a las otras ventanas
    },
    abrirUrl: abrirUrlExterna,
    abrirItemEnTrade: async () => {
      const item = itemActual;
      await promesaStatsActual;
      if (!item || item !== itemActual) return true; // ya se ha copiado otro
      const sinMods = busquedaTrade !== null && typeof busquedaTrade === 'object' && 'error' in busquedaTrade && !filtrosTrade.length;
      const url = sinMods ? undefined : calcularEnlaceWebTrade();
      if (url) abrirUrlExterna(url);
      return Boolean(url);
    },
    abrirOferta: async (o, similares) => {
      if (!o.enlace || abriendoOferta) return false;
      void registrarOfertaEnHistorial(o).catch(() => {});
      abriendoOferta = true;
      const { url, vendida } = await asegurarTrade().then((t) => t.paginaOferta(o.enlace!, similares)).catch(() => ({ url: o.enlace!, vendida: false }));
      abriendoOferta = false;
      abrirUrlExterna(url);
      if (vendida) o.vendida = true;
      return vendida;
    },
    obtenerIcono: (item) => resolverIconoItem(item, ninja, iconosCargados()) ?? item.icono,
    obtenerNinja: () => ninja,
    cargarPrecios,
    limpiarItemActual,
    limpiarPrecio,
    limpiarMejora,
    elegirHueco,
    limpiarCrafteo,
    listarBases: listarBasesIncluidas,
    versionBases: versionDatos,
    usarBase,
    calcularCraft,
    fichasGemas,
    entradasExchange: () => entradasExchange(peticion),
    async buscarExchange(b) {
      const [n, t] = await Promise.all([asegurarNinja(), asegurarTrade()]);
      await n.cargarDivisas();
      return buscarExchange(peticion, t.liga, b, n.divisas);
    },
    existenciasStash() {
      const capturas = leerCapturas(ligaTrade || liga);
      return Object.keys(capturas).length ? existenciasDe(capturas, leerNombres()) : undefined;
    },
    asegurarPreciosCrafteo,
    seleccionarBuildPob,
    pegarCodigoPob,
    cargarPlanificador,
    borrarBuildPegada,
    actualizarPob,
    descargarMotorPob,
    leerCalculo,
    guardarCalculo,
    volverPob,
    borrarMotorPob,
    guardarCuentaPoe,
    actualizarStash,
    tienda,
    corregirCasillaStash(pestana, casilla, correccion) {
      const guardada = corregirCasilla(ligaTrade, pestana, casilla, correccion);
      void recalcularStash('correccion').catch(() => {});
      return guardada;
    },
    quitarCapturaStash(pestana) {
      quitarCaptura(ligaTrade, pestana);
      void recalcularStash('correccion').catch(() => {});
    },
    guardarMapasPeligro,
    actualizarAjusteTrade,
    fijarDivisaPorDefecto,
    alternarFiltroTrade,
    anadirFiltroModTrade,
    quitarFiltroModTrade,
    elegirBaseTrade,
    alternarCategoriaTrade,
    alternarRarezaTrade,
    actualizarMinFiltroTrade,
    actualizarMaxFiltroTrade,
    buscarEnTrade,
    buscarParecidasPrecio,
    calcularEnlaceWebTrade,
    buscarBase,
    elegirModoBase,
    buscarHistorialEnTrade,
    huecosMejora,
    leerPersonaje,
    leerImpactoEquipo,
    leerImpactoGema,
    leerOptimizador,
    cambiarHabilidadRapida,
    cambiarLoadout,
    equiparItemsOverride,
    evaluarConjunto,
    simularEquipo,
    guias,
    importarGuia,
    importarGuiaCodigo,
    borrarGuia,
    compararConGuia,
    calcularCambiosGuia,
    buscarPiezaGuia,
    modsPiezaGuia,
    buscarEnGuia,
    modsTrade,
    pseudosTrade,
    catalogoTrade,
    buscarMejora,
    buscarHecho,
  };
}
