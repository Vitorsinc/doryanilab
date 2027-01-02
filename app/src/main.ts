// Interfaz del overlay. Recibe el texto del item desde el núcleo (evento "item-copiado"),
// lo analiza, busca el precio y lo pinta con el estilo de los tooltips de PoE2.
import { ICO_BALANZA } from './ico-balanza';
import { abrirConsultas } from './consultas-favoritas';
import { buscarParecidas, identificarFiltrosOferta } from './busqueda-aproximada';
import { CLAVE_BUSQUEDA_PRECIOS, opcionesBusquedaPrecios, puedeBuscarParecidas } from './busqueda-precios';
import { baseParaCraftear, baseSegunFiltros, busquedaVisible, consultaBase, type EstadoBase, filtrosDeBase, guardarNivelBase, leerNivelBase } from './base-crafteo';
import { claseMod, claseTipo } from './mods-tipo';
import { cabeceraBaseHtml, modoBase, precioBaseHtml } from './base-vista';
import { CacheGemas } from './cache-gemas';
import { origenPrecioHtml, precioCortoHtml, precioResumenHtml } from './origen-precio';
import { IDIOMA, LOCAL, cambiarIdioma, esIdioma, opcionesIdioma, seguirIdioma, tx } from './i18n';
import { cambioDeLiga, conservarSoloApp } from './ajustes-compartidos';
import './estilo.css';
import './derivados.css';
import './propiedades.css';
import './mejora.css';
import './ofertas-mejora.css';
import { alCambiarEquipado, botonesEquipar, guardarSiPuesta, compararBasica, etiquetaBasica, guardarPieza, huecosPosibles, leerEquipado, modsComparadosHtml } from './equipado';
import './crafteo.css';
import './mapas.css';
import './overlay-ui.css';
import {
  etiquetaAfijoTier,
  ICO_OV_AJUSTES,
  ICO_OV_CERRAR,
  ICO_OV_FIJAR,
  ICO_OV_PRINCIPAL,
  resolverTabOverlay,
  simboloVeredictoOverlay,
  tabInicialOverlay,
  TABS_AJUSTES_OVERLAY,
  tabsDisponiblesOverlay,
  type TabAjustesOverlay,
  type TabOverlay,
} from './overlay-ui';
import { FUENTES, guardarFuente, iniciarFuente, leerFuente, esFuente } from './fuentes';
import { iniciarLogger } from './logger';
import { esTema, guardarTema, iniciarTema, leerTema, TEMAS } from './temas';
import { invoke } from '@tauri-apps/api/core';
import { getVersion } from '@tauri-apps/api/app';
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { ACCIONES_ATAJO, enviarAtajos, formatearAtajo, leerAtajos, teclaAnalizar } from './atajos';
import { aplicarModo, minimoSegunModo, modoGuardado, modoPara, type ModoPrecio } from './amplio';
import { compararOfertas, prepararBusqueda } from './comparar-ofertas';
import { type DatosItem, datosParaTasar, filtrosMarcados, tasar } from './motor-tasacion';
import { contarImplicitos, type Item, parsearItem, valorMod } from './item';
import { adornosDeArte, aplicarArteRarezas, attrsAdornosArte, rarezaDeArte } from './arte';
import { formatearCambio, preciosDeSerie, svgSparkline, tendencia, textoDias, textoVentana } from './grafico';
import { modsCoincidentes } from './comparar';
import {
  analizarCrafteo,
  esCrafteable,
  sePuedeAbrirEnCraft,
  gruposDisponibles,
  resumenHuecosTexto,
  tituloTierEstimado,
  type EstadoCrafteo,
  type RespuestaModsPob,
} from './crafteo';
import { iniciarDesplegables, medidaHtml } from './desplegables';
import { cerrarAyuda, iniciarAyudas } from './ayudas';
import { cargarIconos, iconosCargados, urlIconoSegura } from './iconos';
import { peticionDeOferta, sePuedeCraftear } from './item-visto';
import {
  esMapa,
  etiquetaVeredictoMapa,
  evaluarMapa,
  formatearPropiedadesMapa,
  idsPeligroPorDefecto,
  leerLimiteBuscador,
  leerMapa,
  normalizarMapasPeligro,
  PATRONES_MAPA_DEFECTO,
  patronesDeMod,
  buscarModsMapa,
  modsDePatron,
  patronesEvitables,
  resumenEvaluacionMapa,
  simboloVeredictoMapa,
  textosBuscadorStash,
} from './mapas';
import { detectarModsValiososTablet } from './tablets';
import {
  esEquipableParaPob,
  conHuecoElegido,
  esHuecoPropio,
  etiquetaHueco,
  mejorHueco,
  marcaPropiedad,
  marcasEquipado,
  perdidosHtml,
  referenciaEquipado,
  avisoCapHtml,
  formatearValorLinea,
  resumirMejora,
  nombreHuecoComparado,
  selectorHuecoHtml,
  cambiosPob,
  REVISAR_POB_MS,
  type EstadoPob,
  type RespuestaDeltaPob,
  type ResumenHuecoMejora,
  faltanEnOfertaHtml,
  marcasContraItem,
} from './mejora';
import { abreviar, type Liga, Ninja, monedaPreferida, precioEn, type PrecioNinja, redondear, textoRango } from './ninja';
import {
  cajasAlineadas,
  consultaGemaRuneshape,
  divisasConExchange,
  formatearPrecioLibro,
  leerFilas,
  marcarMejor,
  resolverNombreGema,
  valorarFilas,
  type CapturaTexto,
  type FilaRuneshape,
  type ValorFila,
} from './runeshape';
import {
  RES_CELDA_DEFECTO,
  codificarBase64,
  construirCatalogoInventario,
  construirCatalogoRitual,
  deserializarCacheFirmas,
  extraerFirmaDesdeDataUrl,
  serializarCacheFirmas,
  type FirmaIcono,
} from './ritual';
import { guardarInventario, leerModoLoot, type InventarioLeido, type ModoLoot } from './loot';
import {
  corregirCasilla,
  etiquetaDePanel,
  etiquetasDeLectura,
  guardarLectura,
  leerCapturas,
  leerNombres,
  type CapturaStash,
  guardarPosibles,
  type LecturaStash,
  nombreDeCasilla,
  objetoDeTooltip,
  valorarCaptura,
} from './stash-capturas';
import { baseEnPantalla, etiquetasDelPozo, etiquetasSinBase, familiasDelPozo, lineasDeOpciones, reconocerOpciones, type FamiliaMod } from './pozo';
import type { EtiquetaRune, PayloadEtiquetas } from './etiquetas-pos';
import { iniciarLimites, limitesHtml, opcionesMargen } from './limites';
import { cargarHistorial } from './principal/historial';
import {
  calcularOfertas, celdaMejoraHtml, detalleMejoraHtml, esOrdenOfertas, etiquetaLineaHtml, guardarOrdenOfertas, leerOrdenOfertas, type MejoraOferta, ordenarOfertas,
  selectorOrdenHtml,
} from './ofertas-mejora';
import {
  avisoPocosRolls, avisoUnicoSinPrecio, buscaRolls, buscaSola, type ResumenOfertas, resumirOfertas, textoApartados, textoSinOfertas, textoTodas,
  type Valoracion, valorar,
} from './precio';
import { aplicarModoRendimiento, cantidadHtml, precioHtml as precioConMoneda, restaurarSigla, urlMonedaTrade } from './precio-html';
import { formatearPropiedades, leerPropiedades } from './propiedades';
import { claseDeRareza, partesCabecera, tituloOferta } from './cabecera-item';
import { conMateriales, listarBasesIncluidas, modsDeBase, poolsUnicosDelPozo } from './bases';
import { ayudaFiltro, esTotalElegido, modsBuscados } from './pesos';
import { alternarFiltroConExclusion, botonesEstadoHtml, filtroDeLinea } from './filtros-propiedades';
import { opcionesDeCatalogoTrade } from './buscador-mods';
import { crearBuscadorMods } from './buscador-mods-ui';
import { cargarContextoCompatibilidad, filtrarCatalogoCompatible } from './compatibilidad-mods';
import { peticion, type Peticion } from './red';
import { type LimiteTrade, nivelLimite, textoLimite } from './limite-trade';
import { type BusquedaDeOverlay, BusquedasRecientes, dpsCompacto, estadoParaItem, type Filtro, haceCuanto, type LigaTrade, type Oferta, parsearLimite, rangoInvalido, type ResultadoTrade, sinRepetirBusquedas, textoSockets, Trade } from './trade';

interface Ajustes {
  ligaNinja: string;
  ligaTrade: string;
  opacidad: number;
  soloJuego: boolean;
  tomarFoco: boolean;
  fijado: boolean;
  fijadoMigrado?: boolean;
  estadoMigrado?: boolean;
  toleranciaMigrada?: boolean;
  parecidoMigrado?: boolean;
  /** No abrir el panel con copias de otras herramientas (p. ej. PoE Overlay II con Alt+E). */
  tolerancia: number;
  /** Opción `status` del trade2: ids verificados contra la API (un id desconocido da "Unknown status type"). */
  estado: EstadoTrade;
  mismaBase: boolean;
  /** Mínimos de los filtros: 'parecido' = algo más bajos y puede faltar un mod; 'rapido' = sugeridos; 'amplio' = un 10 % más bajos (más ofertas). */
  modoPrecio: ModoPrecio;
  /** Divisa del precio en el trade ('' = Exalted Orb Equivalent) y antigüedad del anuncio ('' = cualquiera). */
  divisa: string;
  tiempo: string;
  /** Ruta de la build de Path of Building PoE2 usada en «¿Me mejora?» ('' = ninguna). */
  buildPob: string;
  /** Ids de mods de mapa marcados para evitar en Waystones y Tablets. */
  mapasPeligro: string[];
  /** Lectura automática del libro «Runeshape Combinations» de Expedición (apagada por defecto). */
  lecturaLibroAutomatica: boolean;
  /** Lectura automática del altar de Ritual («FAVOURS», apagada por defecto). */
  lecturaRitualAutomatica: boolean;
  /** Lectura automática del vendedor de Moment of Zen (Nameless Seer, apagada por defecto). */
  lecturaVendedorAutomatica: boolean;
  /** Lectura automática del Well of Souls (apagada por defecto). */
  lecturaPozoAutomatica: boolean;
  /** Lectura automática de la consola del templo (apagada por defecto). */
  lecturaTemploAutomatica: boolean;
  /** Lectura automática de las pestañas del stash con huecos fijos (apagada por defecto). */
  lecturaStashAutomatica: boolean;
  /** Lectura del inventario para el loot de cada mapa: apagada, con el atajo de captura o automática. */
  lecturaInventario: ModoLoot;
  /** Sustituye los iconos de divisa por abreviaturas (ex, c, div) para aligerar el renderizado. */
  modoRendimiento: boolean;
}

const POR_DEFECTO: Ajustes = {
  ligaNinja: '', ligaTrade: '', opacidad: 0.94, soloJuego: true, tomarFoco: false, fijado: true,
  tolerancia: 0, estado: 'securable', mismaBase: false, modoPrecio: 'parecido', divisa: '', tiempo: '', buildPob: '',
  mapasPeligro: idsPeligroPorDefecto(), lecturaLibroAutomatica: false, lecturaRitualAutomatica: false, lecturaVendedorAutomatica: false, lecturaPozoAutomatica: false, lecturaTemploAutomatica: false, lecturaStashAutomatica: false,
  lecturaInventario: 'no', modoRendimiento: false,
};

type EstadoTrade = 'available' | 'securable' | 'onlineleague' | 'online' | 'any';
const ESTADOS_TRADE: Array<[EstadoTrade, string]> = [
  ['available', tx('Compra inmediata y en persona')],
  ['securable', tx('Compra inmediata')],
  ['onlineleague', tx('En persona (conectado en la liga)')],
  ['online', tx('En persona (conectado)')],
  ['any', tx('Cualquiera')],
];
const ESTADOS_CORTOS: Record<EstadoTrade, string> = {
  available: tx('Inmediata y en persona'),
  securable: tx('Compra inmediata'),
  onlineleague: tx('En persona (liga)'),
  online: tx('En persona'),
  any: tx('Cualquiera'),
};
// Ids de /api/trade2/data/filters (trade_filters.price e indexed), comprobados 2026-12-19. [valor, corto, largo]
const DIVISAS_TRADE: Array<[string, string, string]> = [
  ['', 'Exalted equiv.', 'Exalted Orb Equivalent'],
  ['exalted_divine', tx('Exalted o Divine'), 'Exalted or Divine Orbs'],
  ['exalted', 'Exalted Orb', 'Exalted Orb'],
  ['chaos', 'Chaos Orb', 'Chaos Orb'],
  ['divine', 'Divine Orb', 'Divine Orb'],
  ['annul', 'Annulment', 'Orb of Annulment'],
  ['regal', 'Regal Orb', 'Regal Orb'],
  ['vaal', 'Vaal Orb', 'Vaal Orb'],
  ['alch', 'Alchemy', 'Orb of Alchemy'],
  ['aug', 'Augmentation', 'Orb of Augmentation'],
  ['transmute', 'Transmutation', 'Orb of Transmutation'],
  ['mirror', 'Mirror', 'Mirror of Kalandra'],
];
const TIEMPOS_TRADE: Array<[string, string, string]> = [
  ['', tx('Cualquiera'), tx('Cualquiera')],
  ['1hour', tx('1 hora'), tx('1 hora')],
  ['3hours', tx('3 horas'), tx('3 horas')],
  ['12hours', tx('12 horas'), tx('12 horas')],
  ['1day', tx('1 día'), tx('1 día')],
  ['3days', tx('3 días'), tx('3 días')],
  ['1week', tx('1 semana'), tx('1 semana')],
  ['2weeks', tx('2 semanas'), tx('2 semanas')],
  ['1month', tx('1 mes'), tx('1 mes')],
  ['2months', tx('2 meses'), tx('2 meses')],
];
const MODOS_PRECIO: Array<[ModoPrecio, string, string]> = [
  ['parecido', tx('Parecidos'), tx('Busca también items algo peores y mejores que el tuyo (mínimos un 15 % más bajos y puede faltar un mod) y corrige su precio por las diferencias')],
  ['rapido', tx('Rápido'), tx('Mínimos sugeridos: ofertas más parecidas a tu item')],
  ['amplio', tx('Amplio'), tx('Baja un 10 % cada mínimo sugerido: más ofertas. No cambia los que escribiste a mano')],
];

const esTauri = '__TAURI_INTERNALS__' in window;
let http: Peticion = peticion;
const guardados = JSON.parse(localStorage.getItem('ajustes') ?? '{}') as Partial<Ajustes>;
// Desde la 0.2.2 el panel sale fijado por defecto. Quien venía de antes tiene guardado el «false» de entonces: se
// activa una vez y, a partir de ahí, se respeta lo que elija.
if (!guardados.fijadoMigrado) guardados.fijado = true;
// Desde la 0.4.1 se busca «Compra inmediata» por defecto: el «En persona» de antes se cambia una sola vez.
if (!guardados.estadoMigrado && guardados.estado === 'online') guardados.estado = 'securable';
// El «Margen de los mods» por defecto pasa de −10 % a 0 % (mínimo = valor del objeto): el 0,1 de antes, que era el
// valor por defecto y no una elección, se cambia una sola vez. Cualquier otro margen elegido se respeta.
if (!guardados.toleranciaMigrada && guardados.tolerancia === 0.1) guardados.tolerancia = 0;
let ajustes: Ajustes = { ...POR_DEFECTO, ...guardados, modoPrecio: modoGuardado(guardados), fijadoMigrado: true, estadoMigrado: true, toleranciaMigrada: true, parecidoMigrado: true };
ajustes.mapasPeligro = normalizarMapasPeligro(ajustes.mapasPeligro);
ajustes.lecturaLibroAutomatica = guardados.lecturaLibroAutomatica === true;
ajustes.lecturaRitualAutomatica = guardados.lecturaRitualAutomatica === true;
ajustes.lecturaVendedorAutomatica = guardados.lecturaVendedorAutomatica === true;
ajustes.lecturaPozoAutomatica = guardados.lecturaPozoAutomatica === true;
ajustes.lecturaTemploAutomatica = guardados.lecturaTemploAutomatica === true;
ajustes.lecturaStashAutomatica = guardados.lecturaStashAutomatica === true;
ajustes.lecturaInventario = leerModoLoot(guardados.lecturaInventario);
ajustes.modoRendimiento = guardados.modoRendimiento === true;
let ninja: Ninja | undefined;
let trade: Trade | undefined;
let ligasNinja: Liga[] = [];
let ligasTrade: LigaTrade[] = [];

// Estado de lo que se está mostrando.
let item: Item | null = null;
let textoCrudo = '';
let valoracion: Valoracion | 'cargando' | { error: string } = 'cargando';
let filtros: Filtro[] = [];
let busqueda: ResultadoTrade | 'buscando' | { error: string } | null = null;
/** Lo que PoB2 dice de cada oferta de la lista; null sin PoB2 o sin calcular. */
let ofertasPob: { estado: 'calculando' | 'listo' | { error: string }; mejoras: MejoraOferta[] | null } | null = null;
let whisperCopiado: number | null = null;
/** Texto del buscador del stash recién copiado, para confirmarlo en su botón. */
let stashCopiado: string | null = null;
/** El último whisper se envió al juego (true) o solo se copió. */
let whisperEnviado = false;
let baseItem: boolean | null = null; // buscar solo con la misma base, cambiado para este item
let usarCategoriaItem = true; // filtrar por tipo/categoría del item (p. ej. Gloves); clic en la cabecera para alternar
/** Segunda búsqueda, como base para craftear; null si el item no la merece. */
let comoBase: EstadoBase | null = null;
let usarRarezaItem = false; // filtrar por rareza exacta (Normal/Magic/Rare); apagado = cualquier no-único
let divisaItem: string | null = null; // divisa cambiada solo para este item; la de siempre se elige en Ajustes
let vista: 'item' | 'ajustes' = 'item';
let tabOverlay: TabOverlay = 'trade';
let tabAjustes: TabAjustesOverlay = 'general';
/** Lo escrito en el buscador de «Mods a evitar». */
let busquedaModsMapa = '';
// Actualización: versión nueva disponible, progreso de la descarga o mensaje del último intento.
let actualizacion: { version?: string; progreso?: number; mensaje?: string } = {};
let verTexto = false;
let verDerivados = false; // sección plegable de mods derivados (pseudo)
let verPropiedades = false; // sección plegable de filtros de propiedades (DPS, defensas...)
type MenuTrade = 'divisa' | 'estado' | 'tiempo';
let menuAbierto: MenuTrade | null = null; // desplegable abierto en la barra del trade
let estadoPob: EstadoPob | null = null;
let actualizandoPob = ''; // texto del botón «Actualizar PoB2» mientras trabaja o acaba de terminar
let mejora: ResumenHuecoMejora[] | 'cargando' | { error: string } | null = null;
/** Hueco con el que el usuario quiere comparar el item actual; null, el que decida la app. */
let huecoElegido: string | null = null;
let seqMejora = 0; // descarta respuestas de pob_delta de items anteriores
let huecosExpandidos = new Set<number>(); // columnas de «¿Me mejora?» con "ver N más" desplegado
let crafteo: EstadoCrafteo | 'cargando' | { error: string } | null = null;
let seqCrafteo = 0; // descarta respuestas de pob_mods de items anteriores
let verCrafteo = false; // sección plegable «▸ Crafteo» (cerrada por defecto)
let craftGrupo = '';
let craftTierMin = 1;
let seqRuneshape = 0; // descarta respuestas de capturas anteriores de Expedición
let vecesOcultas = 0; // para no pintar los precios de una pestaña del stash que ya se ha cerrado

const app = document.getElementById('app')!;
aplicarArteRarezas();
// Tema y fuente elegidos en Ajustes (compartidos con la ventana principal); si se cambian allí, se repinta aquí.
document.documentElement.lang = IDIOMA;
iniciarLogger('overlay');
seguirIdioma();
if (esTauri) void invoke('configurar_idioma', { idioma: IDIOMA }).catch(() => {});
iniciarTema(() => pintar());
iniciarFuente(() => pintar());
iniciarDesplegables();
iniciarAyudas();
let version = '0.2.0';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function guardar() {
  localStorage.setItem('ajustes', JSON.stringify(conservarSoloApp(ajustes, localStorage.getItem('ajustes'))));
  aplicarModoRendimiento();
  document.documentElement.style.setProperty('--opacidad', String(ajustes.opacidad));
  // El panel nunca más alto que la pantalla (o 900 px con su relleno exterior de 12 px): lo que sobre se desplaza dentro.
  document.documentElement.style.setProperty('--alto-max', `${Math.min(886, screen.availHeight - 36)}px`);
  if (esTauri) {
    void invoke('configurar', { soloJuego: ajustes.soloJuego, tomarFoco: ajustes.tomarFoco, fijado: ajustes.fijado });
  }
}

async function prepararLigas() {
  if (!ligasNinja.length) {
    try { ligasNinja = await Ninja.ligas(http); } catch (e) { console.warn(e); }
  }
  if (!ligasTrade.length) {
    try { ligasTrade = await Trade.ligas(http); } catch (e) { console.warn(e); }
  }
  if (!ajustes.ligaNinja && ligasNinja[0]) ajustes.ligaNinja = ligasNinja[0].name;
  if (!ajustes.ligaTrade) {
    const mismo = ligasTrade.find((l) => l.id === ajustes.ligaNinja || l.text === ajustes.ligaNinja);
    const normal = ligasTrade.find((l) => !/Hardcore|HC|SSF|Standard/i.test(l.id));
    ajustes.ligaTrade = (mismo ?? normal ?? ligasTrade[0])?.id ?? ajustes.ligaNinja;
  }
  guardar();
  if (!ninja || ninja.liga !== ajustes.ligaNinja) ninja = new Ninja(http, ajustes.ligaNinja);
  if (!trade || trade.liga !== ajustes.ligaTrade) trade = new Trade(http, ajustes.ligaTrade);
}

/** La liga de `ajustes` ha cambiado (aquí o en la ventana principal): nada de la anterior sigue valiendo. */
function aplicarCambioLiga(): void {
  ninja = undefined;
  trade = undefined;
  cargaIndiceRitual = null;
  indiceRitualDesde = 0;
  divisasRitual = null;
  cargaIndiceLoot = null;
  runeshapeActivo = null;
  seqBusqueda++; // una búsqueda en curso es de la liga anterior
  busqueda = null;
  if (comoBase) comoBase = { ...comoBase, busqueda: null };
  ofertasPob = null;
  void prepararLigas().then(() => { if (vista === 'ajustes') pintar(); });
  if (esTauri) aplicarModoLoot();
}

async function cargarEstadoPob() {
  if (!esTauri) return;
  try {
    estadoPob = await invoke<EstadoPob>('pob_estado');
  } catch {
    estadoPob = { instalado: false, builds: [] };
  }
}

/** Repite la comparación del item en pantalla con la build recién leída. */
function recalcularConPob() {
  if (item && esEquipableParaPob(item)) void calcularMejora(item);
  else if (vista === 'ajustes') pintar();
}

/** Cada pocos minutos: si la build se ha guardado de nuevo en PoB2, se rehace la comparación. */
async function revisarPob() {
  const antes = estadoPob;
  await cargarEstadoPob();
  const c = cambiosPob(antes, estadoPob!, ajustes.buildPob);
  if (c.build) recalcularConPob();
  else if (c.lista && vista === 'ajustes') pintar();
}

/** Botón «Actualizar PoB2»: relee la build aunque no parezca haber cambiado. */
async function actualizarPob() {
  actualizandoPob = tx('Actualizando…');
  pintar();
  try {
    await invoke('pob_reiniciar');
    await cargarEstadoPob();
    if (usaPob()) await invoke('pob_build', { build: ajustes.buildPob });
    void emit('pob-actualizado', 'overlay').catch(() => {});
    if (item && esEquipableParaPob(item)) void calcularMejora(item);
    actualizandoPob = estadoPob?.instalado ? tx('Actualizado ✓') : tx('PoB2 no detectado');
  } catch (e) {
    actualizandoPob = tx`Error: ${String(e)}`;
  }
  pintar();
  setTimeout(() => { actualizandoPob = ''; if (vista === 'ajustes') pintar(); }, 4000);
}

/** Hay build de PoB2 elegida y PoB2 está instalado. Si no, se usa la comparación básica con el equipo guardado. */
function usaPob(): boolean {
  return esTauri && Boolean(ajustes.buildPob) && estadoPob?.instalado !== false;
}

/** Comparación básica (sin PoB2) con las piezas guardadas con «Lo llevo puesto». */
function mejoraBasica(actual: Item | null): ResumenHuecoMejora[] | null {
  return actual && huecosPosibles(actual).length ? conHuecoElegido(compararBasica(actual, leerEquipado()), huecoElegido) : null;
}

let seqOfertas = 0;

/** Calcula con PoB2 las ofertas que ya se ven. No hace peticiones al trade. */
async function calcularOfertasPob(): Promise<void> {
  const mio = ++seqOfertas;
  const [actual, b] = [item, busqueda];
  ofertasPob = null;
  if (!usaPob() || !esEquipableParaPob(actual) || !b || typeof b !== 'object' || !('ofertas' in b) || !b.ofertas.length) return;
  ofertasPob = { estado: 'calculando', mejoras: null };
  pintar();
  if (mejora === 'cargando') return; // falta saber con qué hueco se compara: calcularMejora vuelve a llamar
  // Las ofertas se miden en el mismo hueco que el item: si no, cada una saldría contra el set de armas más flojo.
  const ref = Array.isArray(mejora) ? mejorHueco(mejora) : undefined;
  const huecos = ref ? [ref.huecoOriginal] : null;
  const vigente = () => mio === seqOfertas && item === actual && busqueda === b;
  try {
    const mejoras = await calcularOfertas(b.ofertas, (texto) => invoke<RespuestaDeltaPob>('pob_delta_trade', { build: ajustes.buildPob, texto, huecos }), vigente);
    if (!mejoras) return;
    ofertasPob = { estado: 'listo', mejoras };
  } catch (e) {
    if (!vigente()) return;
    ofertasPob = { estado: { error: String(e) }, mejoras: null };
  }
  pintar();
}

async function calcularMejora(actual: Item | null) {
  const mio = ++seqMejora;
  huecosExpandidos = new Set();
  if (!usaPob() || !esEquipableParaPob(actual)) {
    mejora = usaPob() ? null : mejoraBasica(actual);
    if (!usaPob()) { seqOfertas++; ofertasPob = null; } // se ha quitado la build
    pintar();
    return;
  }
  mejora = 'cargando';
  try {
    const resp = await invoke<RespuestaDeltaPob>('pob_delta', { build: ajustes.buildPob, texto: actual!.texto });
    if (mio !== seqMejora || item !== actual) return;
    mejora = conHuecoElegido(resumirMejora(resp, actual), huecoElegido);
  } catch (e) {
    if (mio !== seqMejora || item !== actual) return;
    mejora = { error: String(e) };
  }
  pintar();
  void calcularOfertasPob(); // si ya hay ofertas: la build o PoB2 pueden haber cambiado
}

async function cargarCrafteo(actual: Item | null) {
  const mio = ++seqCrafteo;
  if (!esTauri || !esCrafteable(actual)) {
    crafteo = null;
    return;
  }
  crafteo = 'cargando';
  try {
    const resp = await conMateriales(await invoke<RespuestaModsPob>('pob_mods', { texto: actual!.texto }));
    if (mio !== seqCrafteo || item !== actual) return;
    const estado = analizarCrafteo(actual!, resp);
    crafteo = estado;
    const grupos = gruposDisponibles(estado);
    const primero = grupos[0];
    craftGrupo = primero?.grupo ?? '';
    craftTierMin = primero ? Math.min(2, primero.totalTiers) : 1;
    if (verCrafteo) void prepararLigas().then(() => ninja?.cargarExchange()).then(pintar);
  } catch (e) {
    if (mio !== seqCrafteo || item !== actual) return;
    crafteo = { error: String(e) };
  }
  pintar();
}

async function procesar(texto: string) {
  document.querySelector<HTMLDialogElement>('dialog.consultas-trade')?.close();
  textoCrudo = texto;
  item = parsearItem(texto);
  basePozo = undefined;
  vista = 'item';
  tabOverlay = tabInicialOverlay(Boolean(item && esMapa(item)));
  busqueda = null;
  comoBase = null;
  seqBusqueda++;
  divisaItem = null;
  baseItem = null;
  usarCategoriaItem = true;
  usarRarezaItem = false;
  whisperCopiado = null;
  menuAbierto = null;
  filtros = [];
  valoracion = 'cargando';
  huecoElegido = null;
  seqMejora++;
  huecosExpandidos = new Set();
  const debeMejora = usaPob() && esEquipableParaPob(item);
  mejora = debeMejora ? 'cargando' : usaPob() ? null : mejoraBasica(item);
  seqCrafteo++;
  verCrafteo = false;
  craftGrupo = '';
  craftTierMin = 1;
  const debeCrafteo = esTauri && esCrafteable(item);
  crafteo = debeCrafteo ? 'cargando' : null;
  pintar();
  if (!item) return;
  if (debeMejora) void calcularMejora(item);
  if (debeCrafteo) void cargarCrafteo(item);
  const copiado = item;
  void baseParaCraftear(copiado).then((base) => {
    if (!base || item !== copiado) return;
    comoBase = { base, busqueda: null };
    pintar();
  }).catch(() => {});
  try {
    await prepararLigas();
    const actual = item;
    const v = await valorar(actual, ninja!);
    if (item !== actual) return; // llegó otro item mientras tanto
    valoracion = v;
    if (v.tipo === 'trade' || v.tipo === 'unico') {
      try {
        await Promise.all([trade!.cargarStats(), ninja!.cargarDivisas(), cargarIconos(http)]);
        if (item !== actual) return;
        const nuevos = await crearFiltros(actual);
        if (item !== actual) return;
        filtros = segunModo(nuevos, actual);
        sinBuscarSolo = false;
        if (filtros === nuevos && buscaSola(actual, esMapa(actual))) {
          // Con pocas búsquedas libres no se gasta una sin pedirla: queda el botón «Buscar».
          await refrescarLimite();
          if (item !== actual) return;
          if (!limiteTrade?.poco && !limiteTrade?.bloqueado) return void buscarEnTrade(true);
          sinBuscarSolo = true;
        }
      } catch (e) {
        if (item !== actual) return;
        filtros = [];
        busqueda = { error: String(e) };
      }
    } else if (v.tipo === 'exchange') {
      await Promise.all([ninja!.cargarDivisas(), cargarIconos(http)]);
    }
  } catch (e) {
    valoracion = { error: String(e) };
  }
  pintar();
}

function emitirEtiquetas(payload: PayloadEtiquetas) {
  if (!esTauri) return;
  const monedas: Record<string, string> = {};
  for (const nombre of ['Divine Orb', 'Exalted Orb', 'Chaos Orb', 'Mirror of Kalandra']) {
    const url = urlMonedaTrade(nombre);
    if (url) monedas[nombre] = url;
  }
  void emit('runeshape-etiquetas', { ...payload, monedas } satisfies PayloadEtiquetas).catch(() => {});
}

const cacheGemasRuneshape = new CacheGemas();

interface RuneshapeActivo {
  seq: number;
  ocultas: number;
  ancho: number;
  alto: number;
  filas: FilaRuneshape[];
  cajas: Array<Pick<FilaRuneshape, 'x' | 'y' | 'ancho' | 'alto'>>;
  valores: Array<ValorFila | null>;
  buscando: Set<number>;
  sinOfertas: Set<number>;
}

let runeshapeActivo: RuneshapeActivo | null = null;

function normGema(nombre: string): string {
  return nombre.toLowerCase().replace(/\s+/g, ' ').trim();
}

function claveCacheGema(nombre: string, nivel?: number): string {
  return `${ajustes.ligaTrade}|${ajustes.estado}|${ajustes.tiempo}|${normGema(nombre)}|${nivel ?? 0}`;
}

function pintarRuneshapeActivo(est: RuneshapeActivo): void {
  if (!ninja) return;
  const mejorIdx = marcarMejor(est.valores);
  const moneda = monedaPreferida(ajustes.divisa);
  const etiquetas: EtiquetaRune[] = est.filas.map((f, i) => {
    if (est.buscando.has(i)) {
      return {
        ...est.cajas[i],
        hueco: `fila-${i}`,
        modo: 'libro',
        texto: '…',
        estado: 'cargando',
        mejor: false,
      };
    }
    const v = est.valores[i];
    if (v !== null) {
      const corto = formatearPrecioLibro(ninja!.divisas, v.valor, moneda);
      return {
        ...est.cajas[i],
        hueco: `fila-${i}`,
        modo: 'libro',
        texto: f.premio.tipo === 'unico' ? `≈ ${corto}` : corto,
        estado: 'ok',
        mejor: i === mejorIdx,
      };
    }
    if (f.premio.tipo === 'gema' && !est.sinOfertas.has(i)) {
      return {
        ...est.cajas[i],
        hueco: `fila-${i}`,
        modo: 'libro',
        texto: '',
        estado: 'consultar',
        mejor: false,
      };
    }
    return {
      ...est.cajas[i],
      hueco: `fila-${i}`,
      modo: 'libro',
      // «?» = no se ha entendido la fila; si se ha leído bien pero poe.ninja no da su precio, se dice.
      texto: f.premio.tipo === 'desconocido' ? '?' : tx('sin precio'),
      estado: 'desconocido',
      mejor: false,
    };
  });
  emitirEtiquetas({ ancho: est.ancho, alto: est.alto, etiquetas });
}

async function consultarGemaRuneshape(hueco: string): Promise<void> {
  const m = /^fila-(\d+)$/.exec(hueco);
  const est = runeshapeActivo;
  if (!m || !est || est.seq !== seqRuneshape || est.ocultas !== vecesOcultas) return;
  const idx = Number(m[1]);
  const fila = est.filas[idx];
  if (!fila || fila.premio.tipo !== 'gema' || est.valores[idx] !== null || est.buscando.has(idx)) return;
  const premio = fila.premio;
  const objetivoNorm = normGema(premio.nombre);
  const indices: number[] = [];
  for (let i = 0; i < est.filas.length; i++) {
    const p = est.filas[i].premio;
    if (p.tipo === 'gema' && normGema(p.nombre) === objetivoNorm && p.nivel === premio.nivel && est.valores[i] === null) {
      indices.push(i);
    }
  }
  for (const i of indices) est.buscando.add(i);
  pintarRuneshapeActivo(est);
  try {
    await prepararLigas();
    await ninja!.cargarExchange();
    const conocidas = await trade!.tiposGemas().catch(() => []);
    const tipo = resolverNombreGema(premio.nombre, conocidas);
    const consulta = consultaGemaRuneshape(tipo, premio.nivel, { estado: ajustes.estado, tiempo: ajustes.tiempo });
    const res = await sinRepetirBusquedas(trade!, recientes).buscar(consulta, 10);
    const resumen = resumirOfertas(res.ofertas, divisasConExchange(ninja!));
    const valor = resumen.estimado ?? null;
    cacheGemasRuneshape.guardar(claveCacheGema(premio.nombre, premio.nivel), valor);
    cacheGemasRuneshape.guardar(claveCacheGema(tipo, premio.nivel), valor);
    for (const i of indices) {
      est.buscando.delete(i);
      if (valor !== null) est.valores[i] = { valor };
      else est.sinOfertas.add(i);
    }
  } catch {
    for (const i of indices) est.buscando.delete(i);
  }
  if (runeshapeActivo === est && est.seq === seqRuneshape && est.ocultas === vecesOcultas) {
    pintarRuneshapeActivo(est);
  }
}

async function procesarRuneshape(captura: CapturaTexto) {
  const mio = ++seqRuneshape;
  const ocultas = vecesOcultas;
  runeshapeActivo = null;
  const filas = leerFilas(captura);
  const cajas = cajasAlineadas(filas);
  const cargando: EtiquetaRune[] = filas.map((_, i) => ({
    ...cajas[i],
    hueco: `fila-${i}`,
    modo: 'libro',
    texto: '…',
    estado: 'cargando',
    mejor: false,
  }));
  emitirEtiquetas({ ancho: captura.ancho, alto: captura.alto, etiquetas: cargando });
  if (!filas.length) return;
  try {
    await prepararLigas();
    if (mio !== seqRuneshape) return;
    const necesitaExchange = filas.some((f) => f.premio.tipo === 'moneda' || f.premio.tipo === 'gema' || f.premio.tipo === 'otro');
    const necesitaUnicos = filas.some((f) => f.premio.tipo === 'unico');
    await Promise.all([
      necesitaExchange ? ninja!.cargarExchange() : ninja!.cargarDivisas(),
      necesitaUnicos ? ninja!.cargarUnicos() : Promise.resolve(),
    ]);
    if (mio !== seqRuneshape) return;
    const valores = await valorarFilas(filas, ninja!);
    if (mio !== seqRuneshape) return;
    const sinOfertas = new Set<number>();
    for (let i = 0; i < filas.length; i++) {
      const p = filas[i].premio;
      if (p.tipo !== 'gema' || valores[i] !== null) continue;
      const guardado = cacheGemasRuneshape.leer(claveCacheGema(p.nombre, p.nivel));
      if (guardado === undefined) continue;
      if (guardado !== null) valores[i] = { valor: guardado };
      else sinOfertas.add(i);
    }
    const est: RuneshapeActivo = {
      seq: mio,
      ocultas,
      ancho: captura.ancho,
      alto: captura.alto,
      filas,
      cajas,
      valores,
      buscando: new Set(),
      sinOfertas,
    };
    runeshapeActivo = est;
    pintarRuneshapeActivo(est);
  } catch {
    if (mio !== seqRuneshape) return;
    const desconocidas: EtiquetaRune[] = filas.map((_, i) => ({
      ...cajas[i],
      hueco: `fila-${i}`,
      modo: 'libro',
      texto: '?',
      estado: 'desconocido',
      mejor: false,
    }));
    emitirEtiquetas({ ancho: captura.ancho, alto: captura.alto, etiquetas: desconocidas });
  }
}

/** Base vista en el pozo al pasar el ratón por el item; vale hasta que se copia otro. */
let basePozo: string | undefined;
let familiasPozoCache: FamiliaMod[][] | undefined;

async function familiasUnicasDelPozo(): Promise<FamiliaMod[][]> {
  if (!familiasPozoCache) {
    familiasPozoCache = (await poolsUnicosDelPozo()).map(familiasDelPozo);
  }
  return familiasPozoCache;
}

/** Well of Souls: tier de cada opción leída, junto a su línea. Si no se reconocen al menos dos, no se enseña nada. */
async function procesarPozo(captura: CapturaTexto) {
  const mio = ++seqRuneshape;
  runeshapeActivo = null;
  const lineas = lineasDeOpciones(captura.lineas, captura.ancho, captura.alto);
  if (!lineas.length) return;
  const vista = baseEnPantalla(captura.lineas, (await listarBasesIncluidas()).map((b) => b.nombre));
  if (vista) basePozo = vista;
  const base = basePozo ?? item?.base;
  const mods = base ? await modsDeBase({ base, nivelItem: 100, rareza: 'Rare' }) : undefined;
  const opciones = mods ? reconocerOpciones(lineas, familiasDelPozo(mods), !vista) : [];
  let etiquetas: EtiquetaRune[] = opciones.length ? etiquetasDelPozo(opciones) : [];
  let zonas: Array<[number, number, number, number]> = opciones.map((o) => [o.x, o.y, o.ancho, o.alto]);
  if (!etiquetas.length && !vista) {
    const inferidas = etiquetasSinBase(lineas, await familiasUnicasDelPozo());
    if (inferidas.length) {
      etiquetas = inferidas;
      zonas = inferidas.map((e) => [e.x, e.y, e.ancho, e.alto]);
    }
  }
  if (!etiquetas.length || mio !== seqRuneshape) return;
  const puesta = await invoke<boolean>('mostrar_etiquetas_pozo', { ancho: captura.ancho, alto: captura.alto, zonas });
  etiquetas = etiquetas.map((e, i) => ({ ...e, hueco: `opcion-${i}` }));
  if (puesta && mio === seqRuneshape) emitirEtiquetas({ ancho: captura.ancho, alto: captura.alto, etiquetas });
}

interface ItemRitualRust {
  col: number;
  fila: number;
  cw: number;
  ch: number;
  nombre: string;
  tipo: string;
  valor_unitario: number;
  cantidad: number;
  valor_total: number;
  incierto: boolean;
  /** Si es incierto, entre qué valores está. */
  valor_min: number;
  valor_max: number;
  puntuacion: number;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

interface ResultadoRitualRust {
  ancho: number;
  alto: number;
  indice_listo: boolean;
  items: ItemRitualRust[];
}

let firmasRitual: Map<string, FirmaIcono> | null = null;
let cargaIndiceRitual: Promise<ResultadoRitualRust | null> | null = null;
/** Cuándo se cargaron los precios del índice de Ritual. */
let indiceRitualDesde = 0;
/** Cambio entre divisas con el que se cargó el índice: `ninja` no lo tiene hasta que se copia un item. */
let divisasRitual: Ninja['divisas'] | null = null;

function emitirEtiquetasRitual(res: ResultadoRitualRust) {
  if (!ninja) return;
  let maximo = 0;
  for (const it of res.items) {
    if (!it.incierto && it.valor_total > maximo) maximo = it.valor_total;
  }
  const tol = maximo * 1e-6;
  const moneda = monedaPreferida(ajustes.divisa);
  const divisas = divisasRitual ?? ninja.divisas;
  const etiquetas: EtiquetaRune[] = res.items.map((it) => ({
    hueco: `${it.col},${it.fila}`,
    x: it.x,
    y: it.y,
    ancho: it.ancho,
    alto: it.alto,
    texto: it.incierto
      ? textoRango(divisas, it.valor_min, it.valor_max, moneda)
      : precioEn(divisas, it.valor_total, moneda).texto,
    estado: it.incierto ? 'desconocido' : 'ok',
    mejor: !it.incierto && maximo > 0 && maximo - it.valor_total <= tol,
    modo: 'celda',
  }));
  emitirEtiquetas({ ancho: res.ancho, alto: res.alto, etiquetas });
}

async function asegurarFirmasRitual(catalogo: ReturnType<typeof construirCatalogoRitual>, resCelda: number): Promise<Map<string, FirmaIcono>> {
  if (!firmasRitual) {
    const guardadas = await invoke<string>('ritual_leer_cache').then(deserializarCacheFirmas, () => new Map<string, FirmaIcono>());
    firmasRitual ??= guardadas; // Ritual y el loot pueden pedirlas a la vez
  }
  const faltantes = catalogo.filter((c) => {
    const f = firmasRitual!.get(c.icono);
    return !f || f.w !== f.cw * resCelda || f.h !== f.ch * resCelda;
  });
  if (!faltantes.length) return firmasRitual;

  // Deduplica por URL (varios ítems pueden compartir icono) y descarga en lotes moderados.
  const porUrl = new Map<string, string>();
  for (const c of faltantes) if (!porUrl.has(c.icono)) porUrl.set(c.icono, c.tipo);
  const lista = [...porUrl.entries()];
  let nuevas = 0;
  for (let i = 0; i < lista.length; i += 8) {
    await Promise.all(
      lista.slice(i, i + 8).map(async ([url, tipo]) => {
        try {
          const dataUrl = await invoke<string>('ritual_icono', { url });
          const firma = await extraerFirmaDesdeDataUrl(dataUrl, url, tipo, resCelda);
          if (firma) {
            firmasRitual!.set(url, firma);
            nuevas++;
          }
        } catch {
          // icono inaccesible: se omite sin bloquear el resto
        }
      }),
    );
  }
  if (nuevas > 0) {
    void invoke('ritual_guardar_cache', { contenido: serializarCacheFirmas(firmasRitual) }).catch(() => {});
  }
  return firmasRitual;
}

/** Entradas del índice de iconos de Rust para los objetos de un catálogo. */
async function entradasDeIndice(catalogo: ReturnType<typeof construirCatalogoRitual>) {
  const firmas = await asegurarFirmasRitual(catalogo, RES_CELDA_DEFECTO);
  return catalogo.flatMap((c) => {
    const f = firmas.get(c.icono);
    return f ? [{ nombre: c.nombre, tipo: c.tipo, valor: c.valor, icono: c.icono, cw: f.cw, ch: f.ch, rgba_b64: codificarBase64(f.rgba) }] : [];
  });
}

/** Los precios de Ritual y del loot salen de sus índices: se renuevan cada tanto. */
const VIGENCIA_INDICE = 60 * 60 * 1000;
/** Espera para volver a pedirlos si no han llegado. */
const REINTENTO_INDICE = 5 * 60 * 1000;

/** Carga el catálogo + firmas en el motor nativo de Rust (y devuelve el resultado si había escena pendiente). */
function prepararIndiceRitual(): Promise<ResultadoRitualRust | null> {
  if (cargaIndiceRitual) return cargaIndiceRitual;
  let esta: Promise<ResultadoRitualRust | null> | null = null;
  esta = (async () => {
    try {
      await prepararLigas();
      // Aparte del del price check, que conserva los precios con los que se cargó.
      const precios = new Ninja(http, ninja!.liga);
      await Promise.all([precios.cargarExchange(), precios.cargarUnicos()]);
      const entradas = await entradasDeIndice(construirCatalogoRitual(precios));
      if (cargaIndiceRitual !== esta) return null; // mientras tanto se ha cambiado de liga
      if (!entradas.length) {
        cargaIndiceRitual = null; // poe.ninja no responde: sigue el índice que hubiera y se reintenta en el próximo altar
        return null;
      }
      if (precios.divisas.tasas.size > 1) divisasRitual = precios.divisas;
      const r = await invoke<ResultadoRitualRust | null>('ritual_cargar_indice', { entradas });
      indiceRitualDesde = Date.now();
      return r;
    } catch {
      if (cargaIndiceRitual === esta) cargaIndiceRitual = null;
      return null;
    }
  })();
  cargaIndiceRitual = esta;
  return esta;
}

/** Con el índice caducado, el altar se enseña con los precios que hay y se corrige al llegar los nuevos. */
async function renovarIndiceRitual(mio: number): Promise<void> {
  if (Date.now() - indiceRitualDesde < VIGENCIA_INDICE) return;
  const ocultas = vecesOcultas;
  indiceRitualDesde = Date.now() - VIGENCIA_INDICE + REINTENTO_INDICE; // si falla, no se repite en cada lectura
  cargaIndiceRitual = null;
  const resuelto = await prepararIndiceRitual();
  if (resuelto?.indice_listo && mio === seqRuneshape && ocultas === vecesOcultas) emitirEtiquetasRitual(resuelto);
}

let cargaIndiceLoot: { desde: number; lista?: Promise<void> } | null = null;

/** Iconos y precios con los que Rust reconoce el inventario y los huecos libres del stash. La primera vez descarga los que falten. */
function prepararIndiceLoot(): Promise<void> {
  if (cargaIndiceLoot && Date.now() - cargaIndiceLoot.desde < VIGENCIA_INDICE) return cargaIndiceLoot.lista ?? Promise.resolve();
  const esta: { desde: number; lista?: Promise<void> } = { desde: Date.now() };
  cargaIndiceLoot = esta;
  esta.lista = (async () => {
    try {
      await prepararLigas();
      // Aparte del del price check, que conserva los precios con los que se cargó.
      const precios = new Ninja(http, ninja!.liga);
      await Promise.all([precios.cargarExchange(), precios.cargarUnicos()]);
      const entradas = await entradasDeIndice(construirCatalogoInventario(precios));
      if (cargaIndiceLoot !== esta) return; // mientras tanto se ha cambiado de liga
      if (!entradas.length) {
        cargaIndiceLoot = null; // poe.ninja no responde: se reintenta en la próxima lectura
        return;
      }
      await invoke('inventario_cargar_indice', { entradas });
    } catch {
      if (cargaIndiceLoot === esta) cargaIndiceLoot = null;
    }
  })();
  return esta.lista;
}

/** Pasa al núcleo el modo de lectura del inventario y, si hace falta, prepara los iconos con tiempo. */
function aplicarModoLoot(): void {
  void invoke('configurar_lectura_inventario', { modo: ajustes.lecturaInventario }).catch(() => {});
  if (ajustes.lecturaInventario !== 'no') void prepararIndiceLoot();
}

async function procesarRitualResuelto(res: ResultadoRitualRust) {
  const mio = ++seqRuneshape;
  runeshapeActivo = null;
  if (!res.indice_listo) {
    emitirEtiquetas({
      ancho: res.ancho,
      alto: res.alto,
      etiquetas: [
        {
          x: Math.round(res.ancho * 0.16),
          y: Math.round(res.alto * 0.25),
          ancho: Math.round(res.alto * 0.58),
          alto: Math.round(res.alto * 0.05),
          texto: tx('Preparando Ritual…'),
          estado: 'cargando',
          mejor: false,
          modo: 'celda',
        },
      ],
    });
    const resuelto = await prepararIndiceRitual();
    if (mio !== seqRuneshape || !resuelto) return;
    emitirEtiquetasRitual(resuelto);
    return;
  }
  if (!ninja || !divisasRitual) {
    // El índice de Rust sigue ahí si se recarga el overlay, pero el cambio de divisas no.
    await prepararLigas();
    if (!divisasRitual) await ninja!.cargarDivisas();
    if (mio !== seqRuneshape) return;
  }
  emitirEtiquetasRitual(res);
  void renovarIndiceRitual(mio);
}

const ESPERA_RECONOCER = 600;

let stashActivo: { liga: string; lectura: LecturaStash; captura: CapturaStash; mio: number; ocultas: number } | null = null;

function pintarPreciosStash(estado: { liga: string; lectura: LecturaStash; captura: CapturaStash }) {
  if (!ninja) return;
  const moneda = monedaPreferida(ajustes.divisa);
  const valorada = valorarCaptura(estado.lectura.pestana, estado.captura, leerNombres(), ninja);
  emitirEtiquetas({
    ancho: estado.lectura.ancho,
    alto: estado.lectura.alto,
    etiquetas: etiquetasDeLectura(estado.lectura, valorada, (v) => precioEn(ninja!.divisas, v, moneda).texto),
  });
  const pendientes = valorada.items
    .filter((i) => i.casilla?.falta.includes('nombre'))
    .map((i) => i.casilla!.id);
  void invoke('stash_pendientes', { ids: pendientes }).catch(() => {});
}

/** Pestaña del stash leída de la pantalla: la guarda para Patrimonio y escribe el precio sobre cada hueco. */
async function procesarStash(lectura: LecturaStash) {
  const mio = ++seqRuneshape;
  runeshapeActivo = null;
  stashActivo = null;
  const ocultas = vecesOcultas;
  const { ancho, alto } = lectura;
  if (!ninja?.todosLosExchange().length) {
    emitirEtiquetas({ ancho, alto, etiquetas: [etiquetaDePanel(lectura, tx`${lectura.nombre}: buscando precios…`, 'cargando')] });
  }
  await prepararLigas();
  // Se guarda aunque ya haya otra lectura en marcha: puede ser de otra pestaña.
  const liga = ajustes.ligaTrade || ajustes.ligaNinja;
  const captura = guardarLectura(liga, lectura);
  const reconocida = reconocerHuecos(liga, lectura.pestana, captura);
  await ninja!.cargarExchange();
  if (mio !== seqRuneshape || ocultas !== vecesOcultas) return;
  if (!ninja!.todosLosExchange().length) {
    emitirEtiquetas({ ancho, alto, etiquetas: [etiquetaDePanel(lectura, tx`${lectura.nombre}: poe.ninja no responde`, 'desconocido')] });
    ninja = undefined; // para volver a intentarlo en la próxima lectura
    return;
  }
  const pintarPrecios = (c: CapturaStash) => {
    stashActivo = { liga, lectura, captura: c, mio, ocultas };
    pintarPreciosStash(stashActivo);
  };
  // Reconocer es cosa de milisegundos salvo si hay que descargar iconos: se espera un poco para no enseñar un «?» que cambia.
  const completa = await Promise.race([reconocida, new Promise<null>((r) => setTimeout(() => r(null), ESPERA_RECONOCER))]);
  if (mio !== seqRuneshape || ocultas !== vecesOcultas) return;
  pintarPrecios(completa ?? captura);
  if (completa !== null) return;
  const tarde = await reconocida;
  if (tarde && mio === seqRuneshape && ocultas === vecesOcultas) pintarPrecios(tarde);
}

/** Resuelve un hueco variable «?» del stash a partir del tooltip leído al pasar el ratón (o de Ctrl+C). */
function resolverTooltipStash(payload: { pestana: string; id: string; lineas: string[] }) {
  const activo = stashActivo;
  if (!activo || !ninja || activo.lectura.pestana !== payload.pestana) return;
  if (activo.mio !== seqRuneshape || activo.ocultas !== vecesOcultas) return;
  const casilla = activo.captura.casillas.find((c) => c.id === payload.id);
  if (!casilla || casilla.tipo === 'fijo') return;
  if (nombreDeCasilla(payload.pestana, casilla, leerNombres())) return;
  const catalogo = ninja.todosLosExchange().map((p) => p.nombre);
  const nombre = (casilla.posibles?.length ? objetoDeTooltip(payload.lineas, casilla.posibles) : undefined)
    ?? objetoDeTooltip(payload.lineas, catalogo);
  if (!nombre) return;
  if (!corregirCasilla(activo.liga, payload.pestana, payload.id, { nombre })) return;
  activo.captura = leerCapturas(activo.liga)[payload.pestana] ?? activo.captura;
  pintarPreciosStash(activo);
}

/** Busca por su imagen qué objeto hay en los huecos sin objeto fijo. Devuelve la lectura completada si ha reconocido alguno. */
async function reconocerHuecos(liga: string, pestana: string, captura: CapturaStash): Promise<CapturaStash | undefined> {
  const nombres = leerNombres();
  const huecos = captura.casillas.filter((c) => c.imagen && !c.posibles && !nombreDeCasilla(pestana, c, nombres));
  if (!huecos.length) return undefined;
  try {
    await prepararIndiceLoot();
    const posibles = await invoke<string[][]>('stash_identificar', { imagenes: huecos.map((c) => c.imagen) });
    if (!posibles.some((p) => p.length)) return undefined;
    return guardarPosibles(liga, pestana, captura.fecha, new Map(huecos.map((c, i) => [c.id, posibles[i]])));
  } catch {
    return undefined; // se quedan por completar a mano
  }
}

// Búsqueda del item al analizarlo: espera un momento por si se copian varios seguidos (solo se busca el último) y, si se
// repite el mismo item con los mismos filtros, reutiliza el resultado en vez de gastar otra petición del cupo de GGG.
const ESPERA_BUSQUEDA = 300;

let limiteTrade: LimiteTrade | null = null;
let sinBuscarSolo = false; // el item visible no se ha buscado solo por quedar pocas búsquedas

const htmlLimite = (): string => {
  const texto = textoLimite(limiteTrade, sinBuscarSolo && !busqueda);
  return `<div class="limite-trade ${limiteTrade ? nivelLimite(limiteTrade) : ''}" data-limite-trade ${texto ? '' : 'hidden'}>${esc(texto)}</div>`;
};

/** Pone al día la línea y el botón «Buscar» sin repintar el panel. */
async function refrescarLimite(): Promise<void> {
  if (!esTauri) return;
  try {
    limiteTrade = await invoke<LimiteTrade>('trade_limites');
  } catch {
    return; // sin núcleo: se deja como esté
  }
  const linea = app.querySelector<HTMLElement>('[data-limite-trade]');
  if (!linea) return;
  linea.outerHTML = htmlLimite();
  const boton = app.querySelector<HTMLButtonElement>('button[data-accion="buscar"]');
  if (boton) boton.disabled = limiteTrade.bloqueado > 0 || busquedaVisible(busqueda, comoBase) === 'buscando';
}

if (esTauri) setInterval(() => { if (app.querySelector('[data-limite-trade]')) void refrescarLimite(); }, 1000);
const recientes = new BusquedasRecientes();
let seqBusqueda = 0; // descarta respuestas de items o búsquedas anteriores

/** `automatica`: la que sale sola al analizar un item. El botón Buscar siempre pregunta de nuevo al trade. */
async function buscarEnTrade(automatica = false) {
  if (!item || !trade || !ninja) return;
  const mio = ++seqBusqueda;
  const [actual, t] = [item, trade];
  busqueda = 'buscando';
  elegirModoBase(false);
  ofertasPob = null;
  whisperCopiado = null;
  menuAbierto = null;
  pintar();
  let resultado: ResultadoTrade | { error: string };
  try {
    await Promise.all([ninja.cargarDivisas(), cargarIconos(http)]);
    if (automatica) await new Promise((r) => setTimeout(r, ESPERA_BUSQUEDA));
    if (mio !== seqBusqueda) return;
    const elegido = { divisa: divisaItem ?? ajustes.divisa, mismaBase: Boolean(baseItem ?? ajustes.mismaBase), filtrarCategoria: usarCategoriaItem, filtrarRareza: usarRarezaItem };
    const usados = structuredClone(filtros); // se pueden tocar mientras se busca
    const preparada = prepararBusqueda(t, actual, filtros, { ...ajustes, ...elegido });
    // Con el item en la clave: las ofertas llevan puesto cuánto se parecen a él.
    const clave = `${t.liga}|${JSON.stringify(preparada.consulta)}|${actual.texto}`;
    const guardado = automatica ? recientes.leer(clave) : undefined;
    resultado = guardado ?? (await tasar(actual, { ninja, trade: t }, { fuente: 'trade', consulta: preparada, filtros, datos: pesosDeItem.get(actual) })).resultado!;
    recientes.guardar(clave, resultado, guardado !== undefined);
    // La ventana principal enseña el mismo resultado, con los mismos filtros, sin repetir la búsqueda.
    if (esTauri && mio === seqBusqueda) {
      void emit('trade-encontrado', { texto: actual.texto, resultado, filtros: usados, elegido } satisfies BusquedaDeOverlay).catch(() => {});
    }
  } catch (e) {
    resultado = { error: String(e) };
  }
  if (mio !== seqBusqueda) return;
  busqueda = resultado;
  pintar();
  void calcularOfertasPob();
}

/** Busca ofertas parecidas relajando mods y mínimos cuando la búsqueda exacta de un raro da 0 resultados. */
async function buscarParecidasEnTrade() {
  if (!item || !trade || !ninja) return;
  const mio = ++seqBusqueda;
  const [actual, t] = [item, trade];
  const usados = structuredClone(filtros);
  const elegido = { divisa: divisaItem ?? ajustes.divisa, mismaBase: Boolean(baseItem ?? ajustes.mismaBase), filtrarCategoria: usarCategoriaItem, filtrarRareza: usarRarezaItem };
  busqueda = 'buscando';
  elegirModoBase(false);
  ofertasPob = null;
  whisperCopiado = null;
  menuAbierto = null;
  pintar();
  let resultado: ResultadoTrade | { error: string };
  try {
    await Promise.all([ninja.cargarDivisas(), cargarIconos(http)]);
    if (mio !== seqBusqueda) return;
    const consulta = t.consulta(actual, usados, { ...ajustes, ...elegido });
    const res = await buscarParecidas(
      consulta,
      usados,
      (c) => t.buscar(c),
      (o) => identificarFiltrosOferta(t, o),
      () => mio === seqBusqueda,
    );
    if (mio !== seqBusqueda) return;
    resultado = res ? { ...res, ofertas: compararOfertas(actual, pesosDeItem.get(actual)?.pool, res.ofertas) } : { total: 0, ofertas: [], enlace: t.enlaceWeb(consulta), aproximada: true };
    if (esTauri && mio === seqBusqueda) {
      void emit('trade-encontrado', { texto: actual.texto, resultado, filtros: usados, elegido } satisfies BusquedaDeOverlay).catch(() => {});
    }
  } catch (e) {
    resultado = { error: String(e) };
  }
  if (mio !== seqBusqueda) return;
  busqueda = resultado;
  pintar();
  void calcularOfertasPob();
}

/** Las ofertas que hay en la lista: a sus posiciones se refieren los botones de cada fila. */
function listaVisible(): ResultadoTrade | null {
  const b = busquedaVisible(busqueda, comoBase);
  return b && typeof b === 'object' && 'ofertas' in b ? b : null;
}

/**
 * «Base» marca solo lo que busca; al volver a Rápido o Amplio se marca otra vez lo que sale solo según Ajustes. Sin filas
 * todavía (se están cargando los mods del trade), las prepara quien las carga.
 */
function elegirModoBase(ver: boolean): void {
  if (!comoBase || Boolean(comoBase.ver) === ver) return;
  comoBase = { ...comoBase, ver };
  if (!item || !trade || !filtros.length) return;
  filtros = segunModo(filtrosAutomaticos(item), item);
}

/** Las filas recién creadas del item, o las de «Base» si está elegida. */
const segunModo = (nuevos: Filtro[], it: Item): Filtro[] =>
  (comoBase?.ver && trade ? filtrosDeBase(trade, it, comoBase.base, nuevos) : nuevos);

/** Busca el item solo como base, con lo que haya marcado. Va aparte de la búsqueda normal. */
async function buscarBase() {
  if (!item || !trade || !ninja || !comoBase || comoBase.busqueda === 'buscando') return;
  const [actual, t, n] = [item, trade, ninja];
  elegirModoBase(true);
  let usados = structuredClone(filtros); // se pueden tocar mientras se busca
  const estado: EstadoBase = { ...comoBase, busqueda: 'buscando', buscada: baseSegunFiltros(comoBase.base, usados) };
  comoBase = estado;
  whisperCopiado = null;
  ocultarTooltip();
  pintar();
  let resultado: EstadoBase['busqueda'];
  try {
    await Promise.all([t.cargarStats(), n.cargarDivisas(), cargarIconos(http)]);
    if (!usados.length) usados = filtrosDeBase(t, actual, estado.base, await crearFiltros(actual));
    const consulta = consultaBase(t, actual, estado.base.base, usados, { ...ajustes, divisa: divisaItem ?? ajustes.divisa });
    resultado = await sinRepetirBusquedas(t, recientes).buscar(consulta);
  } catch (e) {
    resultado = { error: e instanceof Error ? e.message : String(e) };
  }
  // Si mientras tanto se ha elegido Rápido o Amplio, el precio llega igual pero la lista sigue siendo la normal.
  if (comoBase?.base !== estado.base || comoBase.busqueda !== 'buscando') return;
  comoBase = { ...comoBase, busqueda: resultado };
  pintar();
}

function abrir(url: string) {
  if (esTauri) void invoke('abrir_url', { url });
  else window.open(url, '_blank');
}

let abriendoOferta = false;

/** Abre una oferta en el trade o, si ya se ha vendido, las parecidas; en ese caso queda marcada en la lista. */
async function abrirOferta(idx: number) {
  const lista = listaVisible();
  if (abriendoOferta || !trade || !lista) return;
  const o = lista.ofertas[idx];
  if (!o?.enlace) return;
  abriendoOferta = true;
  const { url, vendida } = await trade.paginaOferta(o.enlace, lista.enlace);
  abriendoOferta = false;
  abrir(url);
  if (vendida) {
    o.vendida = true;
    if (listaVisible() === lista) pintar();
  }
}

/** Filtros del item: mods emparejados + derivados y propiedades, con lo que más vale marcado y los mínimos del modo elegido. */
async function crearFiltros(it: Item): Promise<Filtro[]> {
  pesosDeItem.set(it, await datosParaTasar(it, async () => ninja!));
  return filtrosAutomaticos(it);
}

/** Con qué se decide qué sale marcado en cada item, ya cargado: así se puede volver a marcar al momento. */
const pesosDeItem = new WeakMap<Item, DatosItem>();

const filtrosAutomaticos = (it: Item): Filtro[] => filtrosMarcados(trade!, it, ajustes, pesosDeItem.get(it) ?? {});

// ---------- Pintado ----------

function cabecera(): string {
  if (!item) {
    return `<div class="top" data-tauri-drag-region><h1>DoryaniLab</h1><div class="sub">${
      textoCrudo ? tx('El portapapeles no contiene un item de PoE2') : tx`Pasa el ratón por un item y pulsa ${esc(teclaAnalizar())}`
    }</div></div>`;
  }
  const clase = claseDeRareza(item.rareza);
  const partes = partesCabecera({
    item: { ...item, texto: textoCrudo },
    conTrade: valoracion !== 'cargando' && 'tipo' in valoracion && (valoracion.tipo === 'trade' || valoracion.tipo === 'unico'),
    filtros,
    mismaBase: Boolean(comoBase?.ver || (baseItem ?? ajustes.mismaBase)),
    filtrarCategoria: usarCategoriaItem,
    filtrarRareza: usarRarezaItem && !comoBase?.ver,
    atributo: 'data-accion',
  });
  const arte = rarezaDeArte(item.rareza);
  const adornos = attrsAdornosArte(adornosDeArte(item));
  return `<div class="top ${clase} arte-${arte}"${adornos} data-tauri-drag-region><div class="cab-banda"><h1>${partes.titulo}</h1>${partes.base ? `<div class="base">${partes.base}</div>` : ''}</div><div class="sub">${partes.sub}</div></div>`;
}

/** Pestañas disponibles para el item actual y su barra compacta con badges en vivo. */
function tabsActivasOverlay(): TabOverlay[] {
  if (!item) return ['trade'];
  const esUnMapa = esMapa(item);
  const tieneMejora = usaPob()
    ? Boolean(ajustes.buildPob && esEquipableParaPob(item) && mejora !== null)
    : Boolean(Array.isArray(mejora) || huecosPosibles(item).length);
  return tabsDisponiblesOverlay({ esUnMapa, tieneMejora });
}

function tieneAccesoCrafteoOverlay(): boolean {
  return Boolean(sePuedeAbrirEnCraft(item) && (crafteo !== null || !esTauri));
}

function badgeTradeOverlay(): string {
  if (!ninja) return '';
  if (busqueda && typeof busqueda === 'object' && 'ofertas' in busqueda) {
    const divisas = divisasConExchange(ninja);
    const r = resumirOfertas(busqueda.ofertas, divisas);
    if (r.estimado !== undefined) return `<span class="ov-tab-badge is-gold">${precioConMoneda(precioEn(divisas, r.estimado, r.moneda).texto)}</span>`;
    return `<span class="ov-tab-badge">${busqueda.total}</span>`;
  }
  if (busqueda === 'buscando') return '<span class="ov-tab-badge">…</span>';
  if (valoracion && typeof valoracion === 'object' && 'tipo' in valoracion) {
    if (valoracion.tipo === 'exchange') return `<span class="ov-tab-badge is-gold">${precioConMoneda(ninja.divisas.formatear(valoracion.precio.valor))}</span>`;
    if (valoracion.tipo === 'unico' && valoracion.variantes[0]) return `<span class="ov-tab-badge is-gold">${precioConMoneda(ninja.divisas.formatear(valoracion.variantes[0].valor))}</span>`;
  }
  return '';
}

function badgeMejoraOverlay(): string {
  if (!item) return '';
  if (usaPob()) {
    if (mejora === 'cargando') return '<span class="ov-tab-badge">…</span>';
    if (mejora && 'error' in mejora) return `<span class="ov-tab-badge is-sym v-empeora" title="${tx`Error de PoB2`}">✕</span>`;
    if (Array.isArray(mejora) && mejora.length) {
      const m = mejorHueco(mejora)!;
      return `<span class="ov-tab-badge is-sym v-${m.veredicto}" title="${esc(etiquetaHueco(m))}">${simboloVeredictoOverlay(m.veredicto)}</span>`;
    }
    return '';
  }
  if (Array.isArray(mejora)) {
    const m = mejorHueco(mejora);
    if (!m) return '';
    if (m.basico?.mismo) return `<span class="ov-tab-badge is-sym v-igual" title="${tx`Equipado`}">=</span>`;
    return `<span class="ov-tab-badge is-sym v-${m.veredicto}" title="${esc(etiquetaBasica(m))}">${simboloVeredictoOverlay(m.veredicto)}</span>`;
  }
  return '';
}

function badgeCrafteoOverlay(): string {
  if (crafteo === 'cargando') return '<span class="ov-tab-badge">…</span>';
  if (crafteo && typeof crafteo === 'object' && 'huecos' in crafteo) {
    const h = crafteo.huecos;
    return `<span class="ov-tab-badge">${h.prefijosOcupados}P/${h.sufijosOcupados}S</span>`;
  }
  return '';
}

function badgeMapaOverlay(): string {
  if (!item || !esMapa(item)) return '';
  const ev = evaluarMapa(leerMapa(item), PATRONES_MAPA_DEFECTO, ajustes.mapasPeligro);
  const palabra = esc(etiquetaVeredictoMapa(ev.veredicto));
  return `<span class="ov-tab-badge is-sym v-${ev.veredicto}" title="${palabra}" aria-label="${palabra}">${simboloVeredictoMapa(ev.veredicto)}</span>`;
}

/** Iconos de las pestañas: los mismos que en el menú de la ventana principal. */
const iconoTab = (trazos: string): string => `<svg class="ov-ico-tab" viewBox="0 0 24 24" aria-hidden="true">${trazos}</svg>`;
const ICONOS_TAB: Record<TabOverlay | 'crafteo', string> = {
  mapa: iconoTab('<path fill-rule="evenodd" d="M7.6 1.5H15.4L19.2 5.3V17.2L15.4 21H7.6L3.2 16.6V5.9ZM10.4 4.2V8.4L6.6 11.3L10.4 14.2V18.4H12.2V14.2L16 11.3L12.2 8.4V4.2ZM11.3 9.4L13.2 11.3L11.3 13.2L9.4 11.3Z"/><path opacity=".55" d="M15.4 1.5H17L21.6 6.1V17.8L16.9 22.5H9.2L7.6 21H15.4L19.2 17.2V5.3Z"/>'),
  trade: iconoTab('<path d="M12 1.5L14.6 4.2L12 6.8L9.4 4.2ZM3 7.8H21V9.8H13.1V18.8H17L19 21.8H5L7 18.8H10.9V9.8H3Z"/><path opacity=".55" d="M5.5 9.8L2.2 14.8H8.8ZM18.5 9.8L15.2 14.8H21.8Z"/><path d="M1.8 15.2H9.2L7.5 17.6H3.5ZM14.8 15.2H22.2L20.5 17.6H16.5Z"/>'),
  mejora: iconoTab('<path d="M7.5 1.2L11.2 5.6L9.2 10.2H7.5ZM5.8 10.2H9.2V12.2H12.8L11.4 14.4H9V19L10.6 20.8L7.5 23L4.4 20.8L6 19V14.4H3.6L2.2 12.2H5.8Z"/><path opacity=".55" d="M7.5 1.2L3.8 5.6L5.8 10.2H7.5ZM7.5 3.8L9.1 5.8L7.5 7.8L5.9 5.8Z"/><path d="M18.6 3L22.8 7.6V10.8L18.6 6.2L14.4 10.8V7.6ZM18.6 9.4L22.8 14V17.2L18.6 12.6L14.4 17.2V14Z"/>'),
  crafteo: iconoTab('<path d="M12 1.8L16.2 7.5L12 13.2L7.8 7.5Z"/><path opacity=".55" d="M12 4.4L14.1 7.5L12 10.6L9.9 7.5ZM3.8 6.8L5.3 8.3L3.8 9.8L2.3 8.3ZM20.2 6.8L21.7 8.3L20.2 9.8L18.7 8.3Z"/><path d="M3 14.8H21L19.2 17.8H21.8V21.8H2.2V17.8H4.8Z"/><path opacity=".55" d="M6.5 17.8H17.5L16.2 19.8H7.8Z"/>'),
};

function barraTabsOverlay(disponibles: readonly TabOverlay[], activa: TabOverlay): string {
  const conCrafteo = tieneAccesoCrafteoOverlay();
  if (disponibles.length <= 1 && !conCrafteo) return '';
  const defs: Record<TabOverlay, { etiqueta: string; badge: () => string }> = {
    mapa: { etiqueta: tx('Mapa'), badge: badgeMapaOverlay },
    trade: { etiqueta: 'Price Check', badge: badgeTradeOverlay },
    mejora: { etiqueta: 'Upgrade', badge: badgeMejoraOverlay },
  };
  const tabsHtml = disponibles.map((id) => {
    const d = defs[id];
    const on = id === activa;
    return `<button type="button" class="ov-tab${on ? ' activo' : ''}" role="tab" aria-selected="${on}" data-ov-tab="${id}">${ICONOS_TAB[id]}<span>${d.etiqueta}</span>${d.badge()}</button>`;
  }).join('');
  const resumenCraft = crafteo && typeof crafteo === 'object' && 'huecos' in crafteo
    ? ` · ${resumenHuecosTexto(crafteo.huecos)}`
    : '';
  const accesoCraft = conCrafteo
    ? `<button type="button" class="ov-tab-link" data-accion="crafteo" title="${tx`Abrir Craft con este item${esc(resumenCraft)}`}">${ICONOS_TAB.crafteo}<span>Craft</span>${badgeCrafteoOverlay()}<span class="ov-tab-arrow" aria-hidden="true">›</span></button>`
    : '';
  return `<div class="ov-tabs" role="tablist" aria-label="${tx`Vistas del item`}">${tabsHtml}${accesoCraft}</div>`;
}

/** Texto(s) con los mods marcados para pegar en el buscador del stash. El límite lo elige la ventana principal. */
function botonesCopiarStash(): string {
  let limite: unknown;
  try { limite = JSON.parse(localStorage.getItem('ajustes') ?? '{}')?.limiteBuscadorStash; } catch { limite = undefined; }
  const textos = textosBuscadorStash(ajustes.mapasPeligro, leerLimiteBuscador(limite));
  return textos.map((t, i) => {
    const parte = textos.length > 1 ? ` ${i + 1}/${textos.length}` : '';
    const rotulo = stashCopiado === t ? tx('Copiado') : tx('Copiar para el stash');
    return `<button type="button" class="mapa-copiar" data-copiar-stash="${esc(t)}" title="${esc(t)}">${rotulo}${parte}</button>`;
  }).join('');
}

/** Sección «Mapa» para Waystones y Precursor Tablets: veredicto, cifras y mods coloreados. */
function seccionMapa(): string {
  if (!item || !esMapa(item)) return '';
  const mapa = leerMapa(item);
  const ev = evaluarMapa(mapa, PATRONES_MAPA_DEFECTO, ajustes.mapasPeligro);
  const cifras = formatearPropiedadesMapa(mapa);
  const resumen = resumenEvaluacionMapa(ev);
  const cifrasHtml = cifras.length
    ? `<div class="mapa-cifras">${cifras.map((c) => `<span class="mapa-cifra"><span class="mapa-cifra-etq">${esc(c.etiqueta)}</span><span class="mapa-cifra-val">${esc(c.valor)}</span></span>`).join('')}</div>`
    : '';
  const esTablet = /tablet/i.test(item.base ?? '') || /tablet/i.test(item.clase ?? '');
  const modsValiososTablet = esTablet ? detectarModsValiososTablet(ev.mods.map((m) => m.texto)) : [];
  const modsHtml = ev.mods.length
    ? `<div class="mapa-mods">${ev.mods.map((m) => {
      const evitables = patronesDeMod(m.texto);
      const ids = evitables.map((p) => p.id);
      const esValioso = modsValiososTablet.some((mv) => new RegExp(mv.regex, 'i').test(m.texto));
      const ayudaBase = m.patrones.map((p) => p.etiqueta).join(' · ') || evitables.map((p) => p.etiqueta).join(' · ');
      const ayuda = ids.length
        ? `${ayudaBase ? `${ayudaBase} · ` : ''}${m.nivel === 'peligro' ? tx('Clic para quitar de Mods a evitar') : tx('Clic para añadir a Mods a evitar')}`
        : esValioso ? tx('Mod valioso de Tablet') : ayudaBase;
      const attrs = ids.length ? ` data-toggle-mod-mapa="${esc(ids.join(','))}" role="button" tabindex="0"` : '';
      const estrella = esValioso ? '<span class="mapa-mod-estrella" aria-hidden="true">★</span> ' : '';
      return `<div class="mapa-mod n-${m.nivel}${ids.length ? ' es-clicable' : ''}"${attrs}${ayuda ? ` title="${esc(ayuda)}"` : ''}>${estrella}${esc(m.texto)}</div>`;
    }).join('')}</div>`
    : `<div class="mapa-vacio">${item.sinIdentificar ? tx('Identifica el mapa para ver sus mods.') : tx('Sin mods de mapa.')}</div>`;
  return `<div class="sec mapa">
    <div class="mapa-cab">
      <span class="mapa-veredicto v-${ev.veredicto}">${esc(etiquetaVeredictoMapa(ev.veredicto))}</span>
      ${resumen ? `<span class="mapa-conteos">${esc(resumen)}</span>` : ''}
      ${botonesCopiarStash()}
    </div>
    ${cifrasHtml}
    ${modsHtml}
  </div><div class="sep" aria-hidden="true"></div>`;
}

/** Propiedades del item que se ven en el bloque de arriba (sin rareza ni niveles, ya visibles en la cabecera). */
function lineasDePropiedades() {
  return formatearPropiedades(leerPropiedades(textoCrudo), textoCrudo, { incluirRareza: false, incluirNiveles: false, socketsSiempre: filtroDeLinea('Rune Sockets', filtros) >= 0 });
}

/** Bloque de propiedades y DPS del item copiado. */
function propiedadesHtml(): string {
  if (!item) return '';
  const lineas = lineasDePropiedades();
  const ref = referenciaEquipado(Array.isArray(mejora) ? mejora : null);
  if (!lineas.length) return '';
  // Cada línea es su propio filtro, como los mods: clic para marcarla y mín/máx a la derecha.
  const filas = lineas
    .filter((l) => l.tipo !== 'separador')
    .map((l) => {
      const extra = l.extra ? ` <span class="prop-extra">(${esc(l.extra)})</span>` : '';
      const texto = `<span class="prop-etq">${esc(l.etiqueta)}: </span><span class="prop-val${l.tipo === 'mod' ? ' prop-mod' : ''}">${esc(l.valor)}</span>${extra}${marcaPropiedad(l, ref)}`;
      const i = filtroDeLinea(l.etiqueta, filtros, l.valor);
      return i >= 0
        ? filaFiltro(filtros[i], i, texto)
        : `<tr class="mod-fila no-filtrable"><td class="col-tier"></td><td class="col-mod"><span class="mod-pill">${texto}</span></td><td class="col-lim"></td></tr>`;
    })
    .join('');
  return `<div class="sec props"><table>${filas}</table></div><div class="sep" aria-hidden="true"></div>`;
}

/** Vista de la pestaña «Upgrade» dentro del cuerpo del overlay. */
function vistaMejoraOverlay(): string {
  if (!item) return '';
  if (usaPob()) {
    if (mejora === 'cargando') return `<div class="sec"><div class="cargando">${tx`Calculando impacto en tu build de PoB2…`}</div></div>`;
    if (mejora && 'error' in mejora) return `<div class="sec"><div class="error">${esc(mejora.error)}</div></div>`;
    if (!Array.isArray(mejora) || mejora.length === 0) {
      return `<div class="sec"><div class="nota">${tx`Este item no encaja en ningún hueco de la build activa.`}</div></div>`;
    }
    return `<div class="sec ov-mejora-vista">${detalleMejora()}</div>`;
  }
  const actual = item;
  const otrosBasicos = Array.isArray(mejora) ? mejora.filter((h) => !esHuecoPropio(h)) : [];
  const cols = otrosBasicos.length
    ? otrosBasicos.map((h) => `<div class="mejora-col">
        <div class="mejora-col-cab">
          <span class="mejora-hueco">${esc(nombreHuecoComparado(h, Array.isArray(mejora) ? mejora : otrosBasicos))}</span>
          <span class="mejora-badge is-sym v-${h.veredicto}" title="${esc(etiquetaBasica(h))}" aria-label="${esc(etiquetaBasica(h))}">${simboloVeredictoOverlay(h.veredicto)}</span>
        </div>
        <div class="mejora-actual" title="${esc(h.actual)}">${esc(h.actual)}</div>
        <div class="mejora-lineas">${h.lineas.map((l) =>
          `<div class="mejora-linea ${l.sentido}"><span class="mejora-etq">${etiquetaLineaHtml(l)}</span><span class="mejora-val">${esc(formatearValorLinea(l))}</span></div>`).join('')}</div>
        ${modsComparadosHtml(actual, h.modsActual ?? [], h.nImplicitosActual)}
      </div>`).join('')
    : Array.isArray(mejora) && mejora.length
      ? `<div class="nota">${tx`Es la pieza que ya llevas puesta: no cambia nada.`}</div>`
      : `<div class="nota">${tx`Copia lo que llevas puesto y guárdalo aquí: los demás items se compararán con ello.`}</div>`;
  return `<div class="sec ov-mejora-vista">
    <div class="mejora-cols">${cols}</div>
    ${botonesEquipar(actual, leerEquipado())}
  </div>`;
}

/** Sin PoB2 y sin pieza guardada para ese hueco: se dice a la vista qué falta para poder comparar. */
function avisoSinEquipado(): string {
  if (usaPob() || !item || !Array.isArray(mejora) || mejora.length || !huecosPosibles(item).length) return '';
  return `<div class="sin-equipado"><div>${tx`Para comparar, analiza con`} <b>${esc(teclaAnalizar())}</b> ${tx`la pieza que llevas puesta. Si esta es la que llevas:`}</div>
    ${botonesEquipar(item, leerEquipado())}</div>`;
}

function detalleMejora(): string {
  if (!mejora || mejora === 'cargando' || 'error' in mejora) return '';
  const otros = mejora.filter((h) => !esHuecoPropio(h));
  if (!otros.length) return `<div class="nota">${tx`Es la pieza que ya llevas puesta: no cambia nada.`}</div>`;
  const cols = otros.map((h, idx) => {
    const expandido = huecosExpandidos.has(idx);
    // Un cap perdido se ve sin tener que desplegar.
    const plegadas = h.lineas.filter((l, i) => i < 6 || l.capPerdido);
    const visibles = expandido ? h.lineas : plegadas;
    const sobran = h.lineas.length - plegadas.length;
    const filas = visibles.length
      ? visibles.map((l) => `<div class="mejora-linea ${l.sentido}"><span class="mejora-etq">${etiquetaLineaHtml(l)}</span><span class="mejora-val">${avisoCapHtml(l)}${esc(formatearValorLinea(l))}</span></div>`).join('')
      : `<div class="mejora-vacio">${tx`Sin cambios apreciables`}</div>`;
    const botonMas = sobran > 0
      ? `<button type="button" class="mejora-mas" data-mejora-mas="${idx}">${expandido ? tx('▾ ver menos') : tx`▸ ver ${sobran} más`}</button>`
      : '';
    const actualHtml = h.actual ? `<div class="mejora-actual" title="${esc(h.actual)}">${esc(h.actual)}</div>` : '';
    return `<div class="mejora-col">
      <div class="mejora-col-cab">
        <span class="mejora-hueco">${esc(nombreHuecoComparado(h, mejora as readonly typeof h[]))}</span>
        <span class="mejora-badge is-sym v-${h.veredicto}" title="${esc(etiquetaHueco(h))}" aria-label="${esc(etiquetaHueco(h))}">${simboloVeredictoOverlay(h.veredicto)}</span>
      </div>
      ${actualHtml}
      <div class="mejora-lineas">${filas}</div>
      ${botonMas}
    </div>`;
  }).join('');
  return `<div class="mejora-cols">${cols}</div>`;
}

/** Gráfico de los últimos días con el cambio coloreado y mín/máx en el tooltip. Vacío si poe.ninja no trae serie. */
function tendenciaHtml(p: PrecioNinja): string {
  const s = ninja!.divisas.serieEn(p, monedaPreferida(ajustes.divisa));
  if (!s) return '';
  const fmt = (v: number) => precioEn(ninja!.divisas, v, s.moneda).texto;
  const precios = preciosDeSerie(s, p.valor);
  const rango = precios.length ? ` ${tx`· mín ${fmt(Math.min(...precios))} · máx ${fmt(Math.max(...precios))}`}` : '';
  const etiqueta = `${textoVentana(s, ninja!.divisas.nombres)}: ${formatearCambio(s.cambio)}${rango}`;
  const flecha = ({ sube: '▲', baja: '▼', igual: '■' })[tendencia(s.cambio)];
  return `<div class="tendencia ${tendencia(s.cambio)}" title="${esc(etiqueta)}">${svgSparkline(s, etiqueta)}
    <span class="cambio">${flecha} ${formatearCambio(s.cambio)}</span><span class="ventana">${textoDias(s.dias ?? 7)}</span></div>`;
}

/** Formatea un valor de poe.ninja en la moneda natural (div/ex) junto con su icono real de divisa. */
function precioNinjaHtml(valorPrimaria: number): string {
  const d = ninja!.divisas;
  const habitual = valorPrimaria < 1 && d.tasas.get(d.menor) ? d.menor : d.primaria;
  const elegida = monedaPreferida(ajustes.divisa);
  const idMoneda = elegida && d.tasas.get(elegida) ? elegida : habitual;
  const cantidad = valorPrimaria * (idMoneda === d.primaria ? 1 : d.tasas.get(idMoneda)!);
  const url = urlIconoSegura(iconosCargados().get(idMoneda)?.url);
  const nombre = iconosCargados().get(idMoneda)?.texto ?? d.nombres.get(idMoneda) ?? idMoneda;
  return `<span class="oferta-precio ${claseDivisa(idMoneda)}">${cantidadHtml(redondear(cantidad), abreviar(idMoneda), nombre, url)}</span>`;
}

/** Precio de poe.ninja de un único, en el apartado Precio, con el mismo formato que la estimación del trade. */
function bandaNinjaUnico(variantes: PrecioNinja[]): string {
  const p = variantes[0];
  if (!p) return '';
  const s = ninja!.divisas.serieEn(p, monedaPreferida(ajustes.divisa));
  const fmt = (v: number) => precioEn(ninja!.divisas, v, monedaPreferida(ajustes.divisa)).texto;
  let tend = '';
  if (s) {
    const precios = preciosDeSerie(s, p.valor);
    const enSerie = (v: number) => precioEn(ninja!.divisas, v, s.moneda).texto;
    const rango = precios.length ? ` ${tx`· mín ${enSerie(Math.min(...precios))} · máx ${enSerie(Math.max(...precios))}`}` : '';
    const etq = `${textoVentana(s, ninja!.divisas.nombres)}: ${formatearCambio(s.cambio)}${rango}`;
    const dir = tendencia(s.cambio);
    const flecha = ({ sube: '▲', baja: '▼', igual: '■' })[dir];
    tend = `<span class="ov-ninja-tend ${dir}" title="${esc(etq)}">${svgSparkline(s, etq)}<span>${flecha} ${formatearCambio(s.cambio)}</span></span>`;
  }
  const otras = variantes.slice(1, 3)
    .map((o) => `${o.variante ?? o.base ?? tx('variante')}: ${fmt(o.valor)}`)
    .join(' · ');
  const precio = precioEn(ninja!.divisas, p.valor, monedaPreferida(ajustes.divisa));
  return `<div class="resumen-trade"${otras ? ` title="${esc(otras)}"` : ''}>
    <span class="precio-mini">${origenPrecioHtml('ninja')}${precioCortoHtml(precio)}</span>
    ${tend}
    <span class="enlace-trade">${p.ofertas ? tx`${p.ofertas.toLocaleString(LOCAL)} ofertas ·` : ''} <a data-url="${esc(p.enlace)}">poe.ninja ↗</a></span>
  </div>`;
}

function seccionPrecio(): string {
  if (!item) return '';
  const fmt = (v: number) => precioEn(ninja!.divisas, v, monedaPreferida(ajustes.divisa)).texto;
  if (valoracion === 'cargando') return `<div class="sec"><div class="cargando">${tx`Buscando precio…`}</div></div>`;
  if ('error' in valoracion) return `<div class="sec"><div class="error">${esc(valoracion.error)}</div></div>`;
  const v = valoracion;
  switch (v.tipo) {
    case 'sin-precio':
      return `<div class="sec"><h2>${tx`Precio`}</h2><div class="nota">${esc(v.motivo)}</div></div>`;
    case 'exchange':
      return `<div class="sec"><h2>${tx`Precio · poe.ninja`}</h2>
        <div class="precio"><b>${precioNinjaHtml(v.precio.valor)}</b><span class="rango">${tx`cada uno`}</span></div>
        ${tendenciaHtml(v.precio)}
        ${v.total ? `<div class="nota">${tx`Pila de ${item.cantidad?.toLocaleString(LOCAL)}:`} <i>${precioConMoneda(fmt(v.total))}</i></div>` : ''}
        <div class="nota">${esc(v.precio.tipo)} · <a data-url="${esc(v.precio.enlace)}">${tx`ver en poe.ninja`}</a></div>
        <div class="acciones"><button class="btn-trade" data-accion="a-trade" title="${tx`Ver ofertas en el trade`}">${ICO_BALANZA}${tx`Trade`}</button></div></div>`;
    case 'unico':
      return seccionTrade(bandaNinjaUnico(v.variantes));
    case 'trade':
      return seccionTrade(item.rareza === 'Unique' && !busqueda ? `<div class="nota">${esc(avisoUnicoSinPrecio())}</div>` : '');
  }
}

/** Fila de un filtro estilo PoE Overlay: [P1/S3] | [Mod centrado clicable con resaltado] | [mín–máx]. */
function filaFiltro(f: Filtro, i: number, contenido?: string): string {
  const emp = !f.derivado && !f.propiedad && crafteo && typeof crafteo === 'object' && 'emparejados' in crafteo
    ? crafteo.emparejados.find((e) => e.mod === f.mod)
    : undefined;
  const afijoTipo = f.mod.afijo ?? emp?.afijo;
  const tierVal = f.mod.tier ?? emp?.tier;
  const codigo = etiquetaAfijoTier(afijoTipo, tierVal);
  const titulos = [
    afijoTipo ? `${afijoTipo === 'prefix' ? tx('Prefijo') : tx('Sufijo')}${f.mod.afijo ? '' : tx(' estimado')}` : '',
    emp && tierVal !== undefined ? tituloTierEstimado(emp) : '',
  ].filter(Boolean).join(' · ');
  let colIzq = '';
  if (f.derivado) {
    colIzq = `<span class="sigma" title="${f.derivado === 'info' ? tx('Calculado (solo información)') : tx('Mod derivado: total calculado')}">${f.derivado === 'contador' ? '#' : 'Σ'}</span>`;
  } else if (codigo) {
    const cls = `mod-codigo${afijoTipo ? ` ${afijoTipo}` : ''}${tierVal === 1 ? ' t1' : ''}`;
    colIzq = `<span class="${cls}"${titulos ? ` title="${esc(titulos)}"` : ''}>${esc(codigo)}</span>`;
  }
  const filtrable = Boolean(f.statId || f.propiedad);
  const clase = `mod ${f.mod.tipo} ${f.propiedad ? 'propiedad' : f.derivado ? `derivado ${f.derivado}` : f.statId ? claseMod(f.mod) : 'sin-stat'}`;
  const admiteLim = filtrable && !f.excluir && (f.min !== undefined || f.max !== undefined || valorMod(f.mod) !== undefined || (f.anadido && f.mod.texto.includes('#')));
  const limites = admiteLim ? limitesHtml(f, i) : '';
  // Comparación con lo equipado (PoB2), solo en mods del item (no en propiedades ni derivados).
  const cmp = f.propiedad || f.derivado || f.anadido ? { antes: '', despues: '' } : marcasEquipado(f.mod.texto, referenciaEquipado(Array.isArray(mejora) ? mejora : null), item?.mods.map((m) => m.texto), item?.mods.indexOf(f.mod), contarImplicitos(item?.mods ?? []));
  const badgeExtra = f.anadido && f.tipoStat && f.tipoStat !== 'explicit' && !claseTipo(f.mod.tipo)
    ? `<i class="bmod-badge bmod-badge-${esc(f.tipoStat)}">${esc(f.tipoStat)}</i>`
    : '';
  const pillExcluir = f.excluir ? `<span class="tag tag-bad trade-not-pill">${tx`Evitar`}</span>` : '';
  const btnQuitar = f.anadido
    ? `<button type="button" class="trade-quitar-mod" data-quitar-filtro="${i}" title="${esc(tx('Quitar'))}" aria-label="${esc(tx('Quitar'))}">×</button>`
    : '';
  return `<tr class="mod-fila${filtrable ? '' : ' no-filtrable'}${f.excluir ? ' is-excluir' : ''}"><td class="col-tier">${colIzq}</td><td class="col-mod"><label class="fila"><input type="checkbox" class="ov-chk-oculta" data-filtro="${i}" ${f.activo ? 'checked' : ''} ${filtrable ? '' : 'disabled'}><span class="mod-pill">${pillExcluir}${badgeExtra}${cmp.antes}${contenido ?? `<span class="${clase}" title="${esc(ayudaFiltro(f))}">${esc(f.mod.texto)}</span>`}${cmp.despues}</span></label></td><td class="col-lim r">${limites}${btnQuitar}</td></tr>`;
}

/** Selector Rápido / Amplio estilo PoE2 con rombos (◈ / ◇): cambia los mínimos sugeridos no editados a mano. */
function selectorModo(): string {
  if (!comoBase && !filtros.some((f) => f.minBase !== undefined && !f.propiedad?.exacto && f.derivado !== 'contador')) return '';
  const modos = [...MODOS_PRECIO.filter(([m]) => !item || modoPara(item, m) === m), ...(comoBase ? [modoBase(comoBase)] : [])];
  const elegido = comoBase?.ver ? 'base' : item ? modoPara(item, ajustes.modoPrecio) : ajustes.modoPrecio;
  return `<div class="modo-precio-wrap"><div class="modo-precio" role="radiogroup" aria-label="${tx`Mínimos de la búsqueda`}">${modos.map(([m, t, ayuda]) =>
    `<label title="${esc(ayuda)}"><input type="radio" name="modo-precio" data-modo="${m}" ${elegido === m ? 'checked' : ''}><span class="modo-rombo" aria-hidden="true"></span><span>${esc(t)}</span></label>`).join('')}</div></div>`;
}

/** Un desplegable propio de la barra del trade: botón con la opción elegida y, si está abierto, su menú. */
/** Iconos de divisa (trade2 /data/static) para una opción del desplegable Divisa. '' = equivalente en Exalted. */
function iconosDivisa(v: string): string {
  if (ajustes.modoRendimiento) return '';
  const ids = v === '' ? ['exalted'] : v === 'exalted_divine' ? ['exalted', 'divine'] : [v];
  return ids.map((id) => urlIconoSegura(iconosCargados().get(id)?.url))
    .map((u) => (u ? `<img class="desp-ico" src="${esc(u)}" alt="" draggable="false">` : '')).join('');
}

function desplegable(id: MenuTrade, etiqueta: string, opciones: Array<[string, string, string]>, actual: string,
  icono?: (v: string) => string): string {
  const abierto = menuAbierto === id;
  const elegida = opciones.find(([v]) => v === actual) ?? opciones[0];
  const ops = opciones.map(([v, corto, largo]) => {
    const sel = v === elegida[0];
    return `<button type="button" class="desp-op${sel ? ' activo' : ''}" role="option" aria-selected="${sel}" title="${esc(largo)}" data-opcion="${id}" data-valor="${esc(v)}">
      <span class="desp-op-txt">${icono ? icono(v) : ''}<span>${esc(corto)}</span></span>
    </button>`;
  }).join('');
  return `<div class="desp">
    <span class="desp-etq">${esc(etiqueta)}</span>
    <button type="button" class="desp-btn desp-${id}${abierto ? ' abierto' : ''}" data-menu="${id}"
      aria-haspopup="listbox" aria-expanded="${abierto}" title="${esc(etiqueta)}: ${esc(elegida[2])}">
      ${icono ? icono(elegida[0]) : ''}<span class="desp-txt">${esc(elegida[1])}</span><span class="desp-chev" aria-hidden="true">${abierto ? '˄' : '˅'}</span>
    </button>
    ${medidaHtml(opciones.map(([, corto]) => corto), Boolean(icono))}
    ${abierto ? `<div class="desp-menu menu-${id}" role="listbox" aria-label="${esc(etiqueta)}">${ops}</div>` : ''}
  </div>`;
}

/** Barra compacta de desplegables propios encima de «Buscar» (estilo PoE Overlay II). */
function barraTrade(): string {
  const estados = ESTADOS_TRADE.map(([v, t]): [string, string, string] => [v, ESTADOS_CORTOS[v], t]);
  const partes = [
    desplegable('divisa', tx('Divisa'), DIVISAS_TRADE, divisaItem ?? ajustes.divisa, iconosDivisa),
    desplegable('estado', tx('Ofertas'), estados, item ? estadoParaItem(item, ajustes.estado) : ajustes.estado),
    desplegable('tiempo', tx('Listado'), TIEMPOS_TRADE, ajustes.tiempo),
  ];
  return `<div class="barra-trade">
    <div class="barra-desplegables">${partes.join('')}</div>
  </div>`;
}

/** Etiqueta de confianza de la estimación, la misma que en Price Check. */
function confianzaHtml(confianza: ResumenOfertas['confianza']): string {
  const texto = { alta: tx('Confianza: Alta'), media: tx('Confianza: Media'), baja: tx('Confianza: Baja') }[confianza];
  return `<span class="tag confianza-${confianza}">${texto}</span>`;
}

/** Mods para filtrar, precio y botón «Buscar» con sus ofertas, cada cosa en su apartado. `referencia`: precio o aviso de poe.ninja. */
function seccionTrade(referencia = ''): string {
  if (!item) return '';
  const propias = filtros.map((f, i) => ((f.derivado && !esTotalElegido(f)) || f.propiedad ? '' : filaFiltro(f, i))).join('');
  const plegados = filtros.filter((f) => f.derivado && !esTotalElegido(f));
  const derivados = filtros.map((f, i) => (plegados.includes(f) ? filaFiltro(f, i) : '')).join('');
  // Las propiedades de arriba (defensas/DPS) y los niveles de la cabecera (iLvl / Req. lvl) ya se filtran allí.
  const plegableProp = '';
  const nDerivados = plegados.length;
  const nActivos = plegados.filter((f) => f.activo).length;
  const plegable = nDerivados
    ? `<button type="button" class="plegar" data-accion="derivados" aria-expanded="${verDerivados}">${verDerivados ? tx('▾ Ocultar mods derivados') : tx`▸ Mostrar ${nDerivados} ${nDerivados === 1 ? tx('mod derivado') : tx('mods derivados')}`}${nActivos ? ` ${tx`· ${nActivos} activo${nActivos > 1 ? 's' : ''}`}` : ''}</button>
       ${verDerivados ? `<table class="derivados">${derivados}</table>` : ''}`
    : '';
  const filas = propias;

  let estimacion = ''; // va en el apartado Precio
  let resultado = ''; // va debajo de «Buscar»
  if (busqueda === 'buscando') estimacion = `<div class="cargando">${tx`Buscando en el trade…`}</div>`;
  else if (busqueda && 'error' in busqueda) resultado = `<div class="error">${esc(busqueda.error)}</div>`;
  else if (busqueda) {
    const divisas = divisasConExchange(ninja!);
    const r = resumirOfertas(busqueda.ofertas, divisas);
    const conRolls = buscaRolls(item, filtros);
    const enlace = `<span class="enlace-trade">${tx`${busqueda.total.toLocaleString(LOCAL)} ofertas ·`} <a data-url="${esc(busqueda.enlace)}">${tx`abrir trade`} ⚖</a></span>`;
    if (r.estimado !== undefined) {
      estimacion = `<div class="resumen-trade">
          <span class="precio-mini">${item.rareza === 'Unique' ? origenPrecioHtml(conRolls ? 'rolls' : 'todos') : ''}${precioResumenHtml(r, divisas)}</span>
          ${confianzaHtml(r.confianza)}
          ${enlace}
        </div>${[conRolls ? avisoPocosRolls(r) : '', textoTodas(r), textoApartados(r.apartados)].filter(Boolean).map((t) => `<div class="nota">${t}</div>`).join('')}`;
    } else if (busqueda.total) {
      resultado = `<div class="resumen-trade">${enlace}</div>`;
    } else {
      const btnParecidas = puedeBuscarParecidas(item, filtros, busqueda)
        ? ` <button class="btn-trade" data-accion="buscar-parecidas">${tx('Buscar parecidas')}</button>`
        : '';
      resultado = `<div class="nota">${textoSinOfertas(conRolls, ajustes.modoPrecio)} <a data-url="${esc(busqueda.enlace)}">${tx`abrir en el trade`}</a>${btnParecidas}</div>`;
    }
    if (busqueda.aproximada && busqueda.ofertas.length) {
      resultado = `<div class="nota">${tx('Búsqueda aproximada. Los precios son orientativos.')}</div>` + resultado;
    }
    const orden = ofertasPob ? selectorOrdenHtml(leerOrdenOfertas(), ofertasPob.estado, 'data-orden-ofertas') : '';
    resultado += `${orden}${listaOfertas(busqueda.ofertas)}`;
  }
  if (comoBase?.ver) {
    const b = comoBase.busqueda;
    resultado = cabeceraBaseHtml(comoBase, filtros)
      + (b && typeof b === 'object' && 'ofertas' in b ? listaOfertas(b.ofertas, null) : '');
  }
  const separador = '<div class="sep" aria-hidden="true"></div>';
  const deBase = precioBaseHtml(comoBase, ninja ? divisasConExchange(ninja) : undefined, 'data-url', confianzaHtml);
  const precio = referencia || estimacion || deBase
    ? `<div class="sec ov-precio">${referencia}${estimacion}${deBase}</div>${separador}`
    : '';
  const cuerpoMods = [
    filas ? `<table>${filas}</table>` : filtros.some((f) => f.propiedad) ? '' : `<div class="nota">${tx`Sin mods para filtrar: se buscará por tipo de objeto.`}</div>`,
    item && item.rareza !== 'Currency' && trade ? `<div class="trade-add-mod ov-add-mod" data-ov-buscador-host></div>` : '',
    selectorHuecoHtml(Array.isArray(mejora) ? mejora : null),
    perdidosHtml(item.mods.map((m) => m.texto), referenciaEquipado(Array.isArray(mejora) ? mejora : null), contarImplicitos(item.mods)),
    plegable,
    botonesEstadoHtml(filtros, 'data-accion'),
    plegableProp,
  ].join('').trim();

  return `${cuerpoMods ? `<div class="sec">${cuerpoMods}</div>${separador}` : ''}${precio}<div class="sec">
    ${barraTrade()}
    <div class="acciones fila-buscar">${selectorModo()}<button data-accion="favoritas" title="${tx('Consultas favoritas')}" aria-label="${tx('Consultas favoritas')}">☆</button><button data-accion="buscar" ${limiteTrade?.bloqueado || busquedaVisible(busqueda, comoBase) === 'buscando' ? 'disabled' : ''}>${tx`Buscar`}</button></div>
    ${htmlLimite()}
    ${resultado ? `<div style="margin-top:6px">${resultado}</div>` : ''}</div>`;
}

function claseDivisa(divisa: string): string {
  if (divisa === 'divine' || divisa === 'exalted' || divisa === 'chaos' || divisa === 'mirror') return `div-${divisa}`;
  return '';
}

const OJO = '<svg viewBox="0 0 24 14" width="16" height="10" aria-hidden="true"><path d="M1 7C4 2.5 8 1 12 1s8 1.5 11 6c-3 4.500-7 6-11 6S4 11.500 1 7Z" fill="none" stroke="currentColor" stroke-width="1.500"/><circle cx="12" cy="7" r="3.200" fill="currentColor"/></svg>';

/** Cantidad + icono de la divisa (con el nombre en el tooltip); si no hay icono, cantidad + texto. */
function precioHtml(o: Oferta): string {
  const info = iconosCargados().get(o.divisa);
  const nombre = info?.texto ?? ninja?.divisas.nombres.get(o.divisa) ?? o.divisa;
  const url = urlIconoSegura(info?.url);
  const cuerpo = cantidadHtml(redondear(o.cantidad), abreviar(o.divisa), nombre, url);
  return `<span class="oferta-precio ${claseDivisa(o.divisa)}" title="${esc(`${redondear(o.cantidad)} × ${nombre}`)}">${cuerpo}</span>`;
}

// ---------- Tarjeta lateral del objeto (ojo) ----------
// Va en su propia ventana (ficha.ts), así el panel no se mueve ni cambia de tamaño bajo el ratón.

/** Lo que tarda en irse la ficha al salir del ojo: pasando de un ojo a otro no desaparece. */
const ESPERA_FICHA_MS = 90;
let fichaAbierta = false;
let ojoActual: number | null = null;
let ojoFijado: number | null = null;
let quitarFichaEn: ReturnType<typeof setTimeout> | undefined;

function ponerFicha(html: string) {
  fichaAbierta = html !== '';
  if (esTauri) { void invoke('mostrar_ficha', { html, interactivo: ojoFijado !== null }); return; }
  // Vista previa en el navegador: no hay más ventanas, se pinta en la misma página.
  document.querySelector('.tip-item')?.remove();
  if (html) document.body.insertAdjacentHTML('beforeend', `<div class="tip-item junto-al-panel">${html}</div>`);
}

function sincronizarOjoFijado() {
  for (const el of app.querySelectorAll<HTMLElement>('[data-ojo]')) {
    const activo = ojoFijado !== null && Number(el.dataset.ojo) === ojoFijado;
    el.classList.toggle('fijado', activo);
    el.title = activo ? tx('Quitar vista fija') : tx('Ver el objeto (clic para fijar)');
  }
}

function ocultarTooltip(desfijar = true) {
  if (!desfijar && ojoFijado !== null) return;
  ojoActual = null;
  ojoFijado = null;
  sincronizarOjoFijado();
  clearTimeout(quitarFichaEn);
  if (fichaAbierta) ponerFicha('');
}

function propiedadesOfertaHtml(o: Oferta): string {
  const lineas = o.textoJuego
    ? formatearPropiedades(leerPropiedades(o.textoJuego), o.textoJuego, { incluirRareza: false, incluirNiveles: false })
      .filter((l) => l.tipo !== 'separador')
    : [];
  if (lineas.length) {
    return `<div class="tip-props">${lineas.map((l) => {
      const extra = l.extra ? ` <span class="prop-extra">(${esc(l.extra)})</span>` : '';
      return `<div class="prop-linea"><span class="prop-etq">${esc(l.etiqueta)}: </span><span class="prop-val${l.tipo === 'mod' ? ' prop-mod' : ''}">${esc(l.valor)}</span>${extra}</div>`;
    }).join('')}</div><div class="tip-sep"></div>`;
  }
  if (!o.propiedades?.length) return '';
  return `<div class="tip-datos">${o.propiedades.map((p) => esc(o.dps && p.startsWith('DPS ') ? dpsCompacto(o.dps) : /^\d+S$/.test(p) && textoSockets(o) ? `${p} (${textoSockets(o)})` : p)).join(' · ')}</div><div class="tip-sep"></div>`;
}

function mostrarTooltip(idx: number, forzar = false) {
  const o = listaVisible()?.ofertas[idx];
  if (!o) return;
  const deBase = Boolean(comoBase?.ver);
  clearTimeout(quitarFichaEn);
  if (!forzar && ojoActual === idx) return;
  ojoActual = idx;
  const n = o.nImplicitos ?? 0;
  const mods = o.mods ?? [];
  const buscados = item && !deBase ? modsBuscados(filtros, item) : [];
  const coinc = modsCoincidentes(mods, buscados.flat());
  // Diferencias con el item del price check: verde si la oferta tiene más, rojo si tiene menos.
  const misMods = deBase ? [] : item?.mods.map((m) => m.texto) ?? [];
  const nMios = deBase ? 0 : contarImplicitos(item?.mods ?? []);
  const marcas = deBase ? mods.map(() => '') : marcasContraItem(mods, misMods, n, nMios);
  const linea = (m: string, i: number) => `<div class="mod ${i < n ? 'implicit' : ''}${claseTipo(o.tiposMods?.[i])} ${coinc[i] ? 'coincide' : ''}">${esc(m)}${marcas[i]}</div>`;
  const implicitos = mods.slice(0, n).map((m, i) => linea(m, i)).join('');
  const explicitos = mods.slice(n).map((m, i) => linea(m, i + n)).join('');
  // Siempre la de la oferta, nunca la del item consultado: pueden ser distintas.
  const rareza = o.rareza ?? 'Normal';
  const titulo = tituloOferta(o, rareza);
  const datos = [
    o.ilvl ? esc(tx`iLvl ${o.ilvl}`) : '',
    o.corrupto ? `<span class="is-corrupto">${esc(tx('Corrupto'))}</span>` : '',
    o.sinIdentificar ? esc(tx('Sin identificar')) : '',
  ].filter(Boolean).join(' <span class="cab-sub-sep">·</span> ');
  const adornosOferta = attrsAdornosArte(adornosDeArte({ base: o.baseItem, tipos: o.tiposMods }));
  ponerFicha(`<div class="top ${claseDeRareza(rareza)} arte-${rarezaDeArte(rareza)}"${adornosOferta}><div class="cab-banda"><h1>${esc(titulo.nombre)}</h1>${titulo.base ? `<div class="base">${esc(titulo.base)}</div>` : ''}</div>${datos ? `<div class="sub">${datos}</div>` : ''}</div>
    ${propiedadesOfertaHtml(o)}
    ${implicitos}${implicitos && explicitos ? '<div class="tip-sep"></div>' : ''}${explicitos}
    ${!implicitos && !explicitos ? `<div class="dim">${tx`Sin mods`}</div>` : ''}
    ${faltanEnOfertaHtml(mods, misMods, undefined, n, nMios)}
    ${detalleMejoraHtml(deBase ? undefined : ofertasPob?.mejoras?.[idx])}`);
}

function listaOfertas(ofertas: Oferta[], mejoras = ofertasPob?.mejoras): string {
  if (!ofertas.length) return '';
  const filas = ordenarOfertas(ofertas, mejoras, leerOrdenOfertas(), ninja ? divisasConExchange(ninja) : undefined).map((i) => {
    const o = ofertas[i];
    const pila = o.cantidadPila ? `<span class="tag pila">×${o.cantidadPila}</span>` : '';
    const badgesGema: string[] = [];
    if (o.rareza === 'Gem' && o.propiedades?.length) {
      for (const p of o.propiedades) {
        const lvl = /^Lvl (\d+)$/.exec(p);
        if (lvl) badgesGema.push(`<span class="ilvl" title="${tx('Nivel de gema')}">L${lvl[1]}</span>`);
        else if (/^\d+S$/.test(p)) badgesGema.push(`<span class="ilvl" title="${tx('Sockets de gema')}">${esc(p)}</span>`);
        else if (p.startsWith('Q ')) badgesGema.push(`<span class="ilvl" title="${tx('Calidad')}">${esc(p.slice(2))}</span>`);
      }
    }
    const badges = [
      ...badgesGema,
      o.ilvl ? `<span class="ilvl">i${o.ilvl}</span>` : '',
      o.corrupto ? `<span class="tag corrupto" title="${tx`Corrupto`}">C</span>` : '',
      o.sinIdentificar ? `<span class="tag sin-id" title="${tx`Sin identificar`}">?</span>` : '',
      o.vendida ? `<span class="tag vendida" title="${tx`Ya no está a la venta a ese precio: se han abierto las parecidas`}">${tx`vendida`}</span>` : '',
    ].filter(Boolean).join(' ');
    const estado = o.estado ?? 'online';
    const estadoTitulo = { online: tx('Conectado'), afk: 'AFK', dnd: tx('No molestar'), offline: tx('Desconectado') }[estado];
    // Los mods se ven con el ojo (tarjeta al pasar el ratón); la fila ya no se despliega.
    const whisper = o.whisper
      ? `<span class="whisper" data-whisper="${i}" title="${whisperCopiado !== i ? tx('Enviar whisper al vendedor') : whisperEnviado ? tx('Whisper enviado') : tx('Whisper copiado')}">${whisperCopiado === i ? '✓' : '✉'}</span>`
      : '';
    const abrir = o.enlace
      ? `<span class="whisper btn-trade" data-abrir-oferta="${i}" title="${tx`Abrir esta oferta en el trade`}">${ICO_BALANZA}</span>`
      : '';
    const craftear = sePuedeCraftear(o) ? `<span class="whisper" data-craftear="${i}" title="${tx`Craftear uno igual`}">⚒</span>` : '';

    return `<tr class="oferta-fila${o.vendida ? ' vendida' : ''}">
      <td class="col-precio">${o.similitud === undefined ? '' : `<span class="dim" title="${tx`Cuánto se parece a tu item`}">${o.similitud}% · </span>`}${precioHtml(o)}${pila}</td>
      <td class="col-info">${badges || '<span class="dim">—</span>'}</td>
      ${mejoras ? `<td class="col-mejora">${celdaMejoraHtml(mejoras[i])}</td>` : ''}
      <td class="col-hace r">${esc(haceCuanto(o.hace))}</td>
      <td class="col-vendedor" title="${esc(o.vendedor ?? '')}"><span class="punto ${estado}" title="${estadoTitulo}"></span><span class="vendedor-txt">${esc(o.vendedor ?? '—')}</span></td>
      <td class="col-ojo"><span class="col-ojo-acciones">${whisper}${abrir}${craftear}<span class="ojo${ojoFijado === i ? ' fijado' : ''}" data-ojo="${i}" title="${ojoFijado === i ? tx('Quitar vista fija') : tx('Ver el objeto (clic para fijar)')}">${OJO}</span></span></td>
    </tr>`;
  }).join('');

  return `<div class="resultados">
    <table class="tabla-ofertas${mejoras ? ' con-mejora' : ''}">
      <thead><tr><th class="col-precio">${tx`Precio`}</th><th class="col-info">Item</th>${mejoras ? `<th class="col-mejora">Build</th>` : ''}<th class="col-hace r">${tx`Hace`}</th><th class="col-vendedor">${tx`Vendedor`}</th><th class="col-ojo"></th></tr></thead>
      <tbody>${filas}</tbody>
    </table>
  </div>`;
}

function checksMapaHtml(): string {
  const activos = new Set(ajustes.mapasPeligro);
  return buscarModsMapa(busquedaModsMapa).map(({ patron: p, lineas }) =>
    `<label class="mapa-check" title="${esc(modsDePatron(p).join('\n'))}"><span class="mapa-check-izq"><input type="checkbox" data-mapa-peligro="${esc(p.id)}" ${activos.has(p.id) ? 'checked' : ''}><span class="mapa-check-nivel n-${p.nivel}" aria-hidden="true"></span><span>${esc(p.etiqueta)}${lineas.map((l) => `<small class="mapa-check-linea">${esc(l)}</small>`).join('')}</span></span><span class="mapa-check-cat">${esc(p.categoria)}</span></label>`,
  ).join('') || `<div class="nota">${tx`Ningún mod coincide.`}</div>`;
}

function seccionAjustes(): string {
  const opcionesNinja = ligasNinja.map((l) => `<option value="${esc(l.name)}" ${l.name === ajustes.ligaNinja ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
  const opcionesTrade = ligasTrade.map((l) => `<option value="${esc(l.id)}" ${l.id === ajustes.ligaTrade ? 'selected' : ''}>${esc(l.text ?? l.id)}</option>`).join('');
  const buildsPob = estadoPob?.builds ?? [];
  const faltaBuildActual = Boolean(ajustes.buildPob) && !buildsPob.some((b) => b.ruta === ajustes.buildPob);
  const nombreFallback = ajustes.buildPob.split(/[/\\]/).pop()?.replace(/\.xml$/i, '') ?? ajustes.buildPob;
  const opcionesPob = [
    `<option value="" ${!ajustes.buildPob ? 'selected' : ''}>${tx`Ninguna`}</option>`,
    ...(faltaBuildActual ? [`<option value="${esc(ajustes.buildPob)}" selected>${esc(nombreFallback)}</option>`] : []),
    ...buildsPob.map((b) => `<option value="${esc(b.ruta)}" ${b.ruta === ajustes.buildPob ? 'selected' : ''}>${esc(b.nombre)}</option>`),
  ].join('');
  const notaPob = estadoPob && !estadoPob.instalado
    ? `<div class="nota mejora-nota">${tx`PoB2 no detectado (es opcional): los items se comparan con lo que guardes con «Lo llevo puesto»`}</div>`
    : '';
  const check = (k: keyof Ajustes, txt: string, detalle = '') => `<label><span>${txt}${detalle && ` <span class="ov-aj-det">${detalle}</span>`}</span><input type="checkbox" data-ajuste="${k}" ${ajustes[k] ? 'checked' : ''}></label>`;
  const patronesMapa = patronesEvitables();
  const activosMapa = new Set(ajustes.mapasPeligro);
  const tabsHtml = `<div class="ov-aj-tabs" role="tablist" aria-label="${tx`Secciones de ajustes`}">${TABS_AJUSTES_OVERLAY.map((t) =>
    `<button type="button" class="ov-tab${tabAjustes === t.id ? ' activo' : ''}" role="tab" aria-selected="${tabAjustes === t.id}" data-ov-aj-tab="${t.id}">${t.etiqueta}</button>`).join('')}</div>`;

  let bloque = '';
  if (tabAjustes === 'general') {
    bloque = `<div class="ajustes-bloque">
      <div class="ov-aj-build">
        <label>${tx`Build de PoB2`}<select data-ajuste="buildPob">${opcionesPob}</select></label>
        <button type="button" data-accion="actualizar-pob" title="${tx`Vuelve a leer la build de PoB2. Se hace solo cada 2 minutos si la guardas en PoB2`}" aria-label="${tx`Actualizar PoB2`}" ${actualizandoPob ? 'disabled' : ''}>↻</button>
      </div>
      ${actualizandoPob ? `<div class="nota mejora-nota" role="status">${esc(actualizandoPob)}</div>` : notaPob}
      <label>${tx`Idioma`}<select data-idioma-sel>${opcionesIdioma()}</select></label>
      <label>${tx`Tema`}<select data-tema-sel>
        ${TEMAS.map((t) => `<option value="${t.id}" ${leerTema() === t.id ? 'selected' : ''}>${t.nombre} (${t.modo === 'claro' ? tx('Claro') : tx('Oscuro')})</option>`).join('')}</select></label>
      <label>${tx`Fuente`}<select data-fuente-sel>
        ${FUENTES.map((f) => `<option value="${f.id}" ${leerFuente() === f.id ? 'selected' : ''}>${f.nombre}</option>`).join('')}</select></label>
      <label>${tx`Opacidad del fondo`} <input type="range" min="0.4" max="1" step="0.02" value="${ajustes.opacidad}" data-ajuste="opacidad"></label>
      ${check('soloJuego', tx('Solo con el juego activo'))}
      ${check('fijado', tx('Mantener el panel abierto al mover el ratón'))}
      ${check('tomarFoco', tx('El panel toma el foco (si los clics no funcionan)'))}
      ${check('modoRendimiento', tx('Modo rendimiento'), tx('Muestra abreviaturas (ex, c, div) en lugar de iconos de divisa.'))}
      <div class="nota">${tx`Arrastra por la cabecera para mover el panel; se recuerda por monitor`}</div>
      <div class="acciones">
        <button data-accion="restablecer-posicion">${tx`Restablecer posición`}</button>
        <button data-accion="buscar-actualizacion">${tx`Actualizaciones`}</button>
      </div>
    </div>`;
  } else if (tabAjustes === 'lectura') {
    const comboCaptura = leerAtajos(ajustes as unknown as Record<string, unknown>).atajoCaptura;
    const teclaCaptura = comboCaptura ? formatearAtajo(comboCaptura) : tx('el atajo de captura');
    const modos: Array<[ModoLoot, string]> = [['no', tx('No')], ['tecla', tx('Con el atajo de captura')], ['auto', tx('Al abrir el inventario')]];
    bloque = `<div class="ajustes-bloque">
      <div class="nota mejora-nota ov-aj-nota">${tx`Se lee sola al abrir su ventana en el juego. Sin marcar, pulsa ${esc(teclaCaptura)} con ella abierta. Solo lee la pantalla.`}</div>
      ${check('lecturaLibroAutomatica', tx('Expedición'), tx('Precio de cada recompensa del libro de runas.'))}
      ${check('lecturaRitualAutomatica', 'Ritual', tx('Precio de cada recompensa del altar.'))}
      ${check('lecturaVendedorAutomatica', 'Nameless Seer', tx('Precio de cada único del vendedor en Moment of Zen.'))}
      ${check('lecturaPozoAutomatica', 'Well of Souls', tx('Tier de cada mod que te da a elegir.'))}
      ${check('lecturaTemploAutomatica', tx('Templo'), tx('Lee la consola del templo en el planificador al abrirla.'))}
      ${check('lecturaStashAutomatica', 'Stash', tx('Precio de cada hueco y total de la pestaña, en Currency y las especiales.'))}
      <label title="${tx`Compara tu inventario de antes y después: ábrelo en el escondite o la ciudad al volver y antes de salir.`}"><span>${tx`Loot por mapa`} <span class="ov-aj-det">${tx`Lo que has ganado en cada mapa y su precio.`}</span></span><select data-ajuste="lecturaInventario">
        ${modos.map(([v, t]) => `<option value="${v}" ${ajustes.lecturaInventario === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>`;
  } else if (tabAjustes === 'trade') {
    bloque = `<div class="ajustes-bloque">
      <label>${tx`Liga (poe.ninja)`}<select data-ajuste="ligaNinja">${opcionesNinja || `<option>${esc(ajustes.ligaNinja || tx('sin conexión'))}</option>`}</select></label>
      <label>${tx`Liga (trade)`}<select data-ajuste="ligaTrade">${opcionesTrade || `<option>${esc(ajustes.ligaTrade || tx('sin conexión'))}</option>`}</select></label>
      <label title="${tx`Con la que se busca y se muestran los precios. En cada item la puedes cambiar sin tocar este ajuste`}">${tx`Divisa por defecto`}<select data-ajuste="divisa">
        ${DIVISAS_TRADE.map(([v, , t]) => `<option value="${v}" ${ajustes.divisa === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>${tx`Ofertas del trade`}<select data-ajuste="estado">
        ${ESTADOS_TRADE.map(([v, t]) => `<option value="${v}" ${ajustes.estado === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>${tx`Margen de los mods`}<select data-ajuste="tolerancia">
        ${opcionesMargen(ajustes.tolerancia)}</select></label>
      <label title="${tx`Totales: resistencias, defensa y DPS sumados. Mods sueltos: cada mod por separado.`}">${tx`Buscar precios por`}<select data-busqueda-precios>
        ${opcionesBusquedaPrecios()}</select></label>
      <label title="${tx`Desde qué item level se ofrece «Base», para vender el item como base de crafteo`}">${tx`Item level mínimo de una base`}<input type="number" class="num-corto" min="1" max="100" data-nivel-base value="${leerNivelBase()}"></label>
    </div>`;
  } else if (tabAjustes === 'mapas') {
    bloque = `<div class="ajustes-bloque">
      <div class="mapa-checks-pie">
        <span>${tx`Mods a evitar (${activosMapa.size}/${patronesMapa.length})`}</span>
        <button type="button" class="mapa-ninguno" data-accion="ninguno-mapas-peligro" title="${tx`Desmarca todos los mods`}">${tx`Desmarcar todos`}</button>
        <button type="button" data-accion="reset-mapas-peligro" title="${tx`Vuelve a marcar los que vienen de serie`}">${tx`Por defecto`}</button>
      </div>
      <input type="search" class="mapa-buscar" data-mapa-buscar value="${esc(busquedaModsMapa)}" placeholder="${tx`Buscar mod`}" aria-label="${tx`Buscar en los mods de mapa a evitar`}" autocomplete="off" spellcheck="false">
      <div class="mapa-checks">${checksMapaHtml()}</div>
    </div>`;
  } else {
    bloque = `<div class="ajustes-bloque">
      ${atajosHtml()}
      <div class="acciones"><button data-accion="principal">${tx`Editar en la ventana principal`}</button><button data-accion="ver-texto">${tx`${verTexto ? tx('Ocultar') : tx('Ver')} texto copiado`}</button></div>
      ${verTexto ? `<pre class="crudo">${esc(textoCrudo || tx('(vacío)'))}</pre>` : ''}
    </div>`;
  }

  return `<div class="top" data-tauri-drag-region><h1>${tx`Ajustes`}</h1><div class="sub">${tx`DoryaniLab ${esc(version)}`}</div></div>
    ${tabsHtml}
    <div class="sec ajustes">
      ${bloque}
      <div class="acciones"><button data-accion="volver">${tx`Volver al item`}</button></div>
    </div>`;
}

function avisoActualizacion(): string {
  const a = actualizacion;
  if (a.progreso !== undefined) return `<div class="aviso">${tx`Descargando la versión ${esc(a.version)}… ${a.progreso} %`}</div>`;
  if (a.version) return `<div class="aviso">${tx`Hay una versión nueva:`} <b>${esc(a.version)}</b> <button data-accion="actualizar">${tx`Instalar`}</button></div>`;
  if (a.mensaje && vista === 'ajustes') return `<div class="aviso">${esc(a.mensaje)}</div>`;
  return '';
}

async function comprobarActualizacion() {
  if (!esTauri) return;
  actualizacion = { mensaje: tx('Buscando actualizaciones…') };
  pintar();
  try {
    const d = await invoke<{ version: string } | null>('comprobar_actualizacion');
    actualizacion = d ? { version: d.version } : { mensaje: tx('Tienes la última versión.') };
  } catch (e) {
    actualizacion = { mensaje: tx`No se pudo comprobar: ${String(e)}` };
  }
  pintar();
}

async function instalarActualizacion() {
  actualizacion = { ...actualizacion, progreso: 0 };
  pintar();
  try {
    await invoke('instalar_actualizacion'); // la app se reinicia sola al terminar
  } catch (e) {
    actualizacion = { mensaje: tx`No se pudo actualizar: ${String(e)}` };
    pintar();
  }
}

/** Atajos en Ajustes del overlay: solo se muestran; se editan en la ventana principal (allí hay foco de teclado). */
function atajosHtml(): string {
  const a = leerAtajos(ajustes as unknown as Record<string, unknown>);
  const filas = ACCIONES_ATAJO.map(({ clave, etiqueta, ayuda }) =>
    `<div class="ov-aj-atajo${a[clave] ? '' : ' is-vacio'}" title="${esc(ayuda)}"><span>${esc(etiqueta)}</span><span class="kbd">${esc(formatearAtajo(a[clave]))}</span></div>`).join('');
  return `<div class="ov-aj-atajos">${filas}</div>`;
}

function pintar() {
  // Si llega un dato mientras se escribe en un campo mín/máx, el repintado no puede comerse lo escrito.
  const campo = document.activeElement instanceof HTMLInputElement && document.activeElement.closest('.campo-lim') ? document.activeElement : null;
  const escrito = campo && { sel: campo.dataset.min ? `[data-min="${campo.dataset.min}"]` : `[data-max="${campo.dataset.max}"]`, valor: campo.value, item };
  pintarPanel();
  if (escrito && escrito.item === item) {
    const nuevo = app.querySelector<HTMLInputElement>(escrito.sel);
    if (nuevo) {
      nuevo.focus();
      nuevo.value = escrito.valor;
      nuevo.setSelectionRange(escrito.valor.length, escrito.valor.length);
    }
  }
}

function pintarPanel() {
  // Sin item copiado (p. ej. tras recargar la página con el panel abierto) no se enseña el panel vacío.
  if (vista !== 'ajustes' && !item && !textoCrudo) { void invoke('ocultar').catch(() => {}); }
  // La cabecera y las pestañas van fuera de la zona con scroll: así el fondo llega a los bordes y las pestañas quedan fijas.
  const disponibles = tabsActivasOverlay();
  const activa = resolverTabOverlay(tabOverlay, disponibles);
  tabOverlay = activa;
  const ojoSigueValido =
    ojoFijado !== null
    && vista !== 'ajustes'
    && activa !== 'mapa'
    && activa !== 'mejora'
    && Boolean(listaVisible()?.ofertas[ojoFijado]);
  if (ojoSigueValido && ojoFijado !== null) mostrarTooltip(ojoFijado, true);
  else ocultarTooltip();
  const cab = vista === 'ajustes' ? '' : `<div class="ov-cab">${cabecera()}${barraTabsOverlay(disponibles, activa)}</div>`;
  let cuerpo = '';
  if (vista === 'ajustes') {
    cuerpo = seccionAjustes();
  } else if (activa === 'mapa') {
    cuerpo = seccionMapa();
  } else if (activa === 'mejora') {
    cuerpo = vistaMejoraOverlay();
  } else {
    cuerpo = `${avisoSinEquipado()}${propiedadesHtml()}${seccionPrecio()}`;
  }
  app.innerHTML = `<div class="ov">${cab}<div class="ov-cuerpo">${cuerpo}</div>${avisoActualizacion()}
    <div class="foot"><span>${tx`${esc(teclaAnalizar())} sobre un item · ${esc(formatearAtajo(leerAtajos(ajustes as unknown as Record<string, unknown>).atajoCerrar))} cierra`}</span>
      <span class="iconos">
        <button data-accion="principal" title="${tx`Abrir la ventana principal`}" aria-label="${tx`Abrir la ventana principal`}">${ICO_OV_PRINCIPAL}</button>
        <button data-accion="fijar" class="${ajustes.fijado ? 'on' : ''}" title="${ajustes.fijado ? tx('Fijado: no se oculta al mover el ratón') : tx('Sin fijar: se oculta al apartar el ratón')}" aria-label="${tx`Fijar panel`}">${ICO_OV_FIJAR}</button>
        <button data-accion="ajustes" class="${vista === 'ajustes' ? 'on' : ''}" title="${tx`Ajustes`}" aria-label="${tx`Ajustes`}">${ICO_OV_AJUSTES}</button>
        <button data-accion="cerrar" title="${tx`Ocultar`}" aria-label="${tx`Ocultar`}">${ICO_OV_CERRAR}</button>
      </span></div></div>`;
  colocarMenu();
  const hostOv = app.querySelector<HTMLElement>('[data-ov-buscador-host]');
  if (hostOv && item && trade) {
    const itemRef = item;
    const tradeRef = trade;
    const buscadorOv = crearBuscadorMods({
      placeholder: tx('+ Añadir filtro de mod compatible…'),
      ariaLabel: tx('Añadir filtro de mod'),
      permiteVerTodos: true,
      obtenerOpciones: async (verTodos) => {
        await tradeRef.cargarStats();
        const cat = tradeRef.catalogoStats();
        const ctx = verTodos
          ? {}
          : await cargarContextoCompatibilidad({ base: itemRef.base, clase: itemRef.clase, texto: itemRef.texto, mods: itemRef.mods });
        const lista = verTodos ? cat : filtrarCatalogoCompatible(cat, ctx).compatibles;
        const puestos = new Set(filtros.map((f) => f.statTexto).filter(Boolean) as string[]);
        return opcionesDeCatalogoTrade(lista, puestos);
      },
      alElegir: (op) => {
        const stat = tradeRef.catalogoStats().find((s) => `${s.tipo}|${s.texto}` === op.id);
        if (!stat) return;
        const tipoMod = stat.tipo === 'augment'
          ? 'rune'
          : stat.tipo === 'implicit' || stat.tipo === 'fractured' || stat.tipo === 'desecrated' || stat.tipo === 'crafted' || stat.tipo === 'enchant'
            ? stat.tipo
            : 'explicit';
        filtros.push({
          mod: { texto: stat.texto, tipo: tipoMod, valores: [] },
          statId: stat.id,
          ...(stat.ids.length > 1 ? { statAlternativas: stat.ids.slice(1) } : {}),
          statTexto: stat.texto,
          activo: true,
          anadido: true,
          tipoStat: stat.tipo,
        });
        pintarSinMover();
      },
    });
    hostOv.append(buscadorOv.elemento);
  }
}

/** Repinta sin perder la posición de desplazamiento del cuerpo (abrir o elegir en un desplegable). */
function pintarSinMover() {
  const antes = app.querySelector('.ov-cuerpo')?.scrollTop ?? 0;
  pintar();
  const cuerpo = app.querySelector('.ov-cuerpo');
  if (cuerpo) cuerpo.scrollTop = antes;
  colocarMenu();
}

let ventanaCrecida = false; // la ventana sobresale por debajo del panel para que quepa un menú

/**
 * Coloca el menú abierto justo debajo de su botón, flotando: el panel no cambia de alto. Si el menú pasa del borde del
 * panel, la ventana (transparente) crece hacia abajo mientras está abierto, sin moverse, y vuelve a su alto al cerrarlo.
 */
function colocarMenu() {
  const menu = app.querySelector<HTMLElement>('.desp-menu');
  const btn = app.querySelector<HTMLElement>('.desp-btn.abierto');
  const altoPanel = Math.ceil(app.getBoundingClientRect().height) + 2;
  if (!menu || !btn) {
    if (ventanaCrecida && esTauri) void invoke('ajustar_menu', { alto: altoPanel });
    ventanaCrecida = false;
    return;
  }
  const b = btn.getBoundingClientRect();
  const arriba = b.bottom + 2;
  // Tan ancho como su texto más largo, y como mínimo como el botón; sin salirse del panel por la derecha.
  menu.style.minWidth = `${b.width}px`;
  const tope = app.getBoundingClientRect().right - 6;
  menu.style.left = `${Math.max(6, Math.min(b.left, tope - menu.offsetWidth))}px`;
  menu.style.top = `${arriba}px`;
  if (!esTauri) return;
  const necesario = Math.ceil(arriba + Math.min(236, menu.scrollHeight + 2) + 10);
  ventanaCrecida = true;
  // El núcleo devuelve el alto que ha podido dar (hasta el borde de la pantalla): si falta sitio, el menú se desplaza.
  void invoke<number>('ajustar_menu', { alto: Math.max(altoPanel, necesario) }).then((alto) => {
    if (menu.isConnected) menu.style.maxHeight = `${Math.max(60, Math.min(236, alto - arriba - 6))}px`;
  });
}

// ---------- Eventos ----------

/** Cierra el desplegable abierto en la barra del trade sin repintar todo el panel (no roba foco ni pierde clics). */
function cerrarMenu() {
  if (!menuAbierto) return;
  menuAbierto = null;
  const btn = app.querySelector<HTMLButtonElement>('.desp-btn.abierto');
  if (btn) {
    btn.classList.remove('abierto');
    btn.setAttribute('aria-expanded', 'false');
    const chev = btn.querySelector('.desp-chev');
    if (chev) chev.textContent = '˅';
  }
  app.querySelector('.desp-menu')?.remove();
  colocarMenu();
}

app.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  const ovTab = el.closest('[data-ov-tab]')?.getAttribute('data-ov-tab') as TabOverlay | null | undefined;
  if (ovTab) {
    cerrarMenu();
    tabOverlay = ovTab;
    return pintar();
  }
  const ovAjTab = el.closest('[data-ov-aj-tab]')?.getAttribute('data-ov-aj-tab') as TabAjustesOverlay | null | undefined;
  if (ovAjTab) {
    tabAjustes = ovAjTab;
    return pintar();
  }
  const menu = el.closest('[data-menu]')?.getAttribute('data-menu') as MenuTrade | null | undefined;
  if (menu) {
    e.stopPropagation();
    menuAbierto = menuAbierto === menu ? null : menu;
    return pintarSinMover();
  }
  const opcion = el.closest<HTMLElement>('[data-opcion]');
  if (opcion) {
    e.stopPropagation();
    const valor = opcion.dataset.valor ?? '';
    const cual = opcion.dataset.opcion as MenuTrade;
    menuAbierto = null;
    if (cual === 'divisa' && DIVISAS_TRADE.some(([v]) => v === valor)) divisaItem = valor;
    else if (cual === 'tiempo' && TIEMPOS_TRADE.some(([v]) => v === valor)) ajustes.tiempo = valor;
    else if (cual === 'estado' && valor in ESTADOS_CORTOS) ajustes.estado = valor as EstadoTrade;
    guardar();
    return pintarSinMover();
  }
  if (menuAbierto && !el.closest('.barra-trade')) cerrarMenu();
  const quitarFiltro = el.closest<HTMLElement>('[data-quitar-filtro]');
  if (quitarFiltro) {
    e.preventDefault();
    const idx = Number(quitarFiltro.dataset.quitarFiltro);
    if (filtros[idx]?.anadido) {
      filtros.splice(idx, 1);
      return pintarSinMover();
    }
  }
  const mejoraMas = el.closest('[data-mejora-mas]')?.getAttribute('data-mejora-mas');
  if (mejoraMas !== null && mejoraMas !== undefined) {
    const idx = Number(mejoraMas);
    if (huecosExpandidos.has(idx)) huecosExpandidos.delete(idx); else huecosExpandidos.add(idx);
    return pintar();
  }
  const compararCon = el.closest('[data-comparar-con]')?.getAttribute('data-comparar-con');
  if (compararCon && Array.isArray(mejora)) {
    huecoElegido = compararCon;
    mejora = conHuecoElegido(mejora, huecoElegido);
    pintar();
    if (usaPob()) void calcularOfertasPob();
    return;
  }
  const hueco = el.closest('[data-equipar]')?.getAttribute('data-equipar');
  if (hueco && item) return guardarPieza(hueco, item.texto);
  const url = el.closest('[data-url]')?.getAttribute('data-url');
  if (url) return abrir(url);
  const ofertaIdx = el.closest('[data-abrir-oferta]')?.getAttribute('data-abrir-oferta');
  if (ofertaIdx) return void abrirOferta(Number(ofertaIdx));
  const craftear = el.closest('[data-craftear]')?.getAttribute('data-craftear');
  if (craftear) {
    const o = listaVisible()?.ofertas[Number(craftear)];
    const visto = o && peticionDeOferta(o);
    if (!visto) return;
    // Como «Crafteo ›», pero con la oferta para «Copiar un item».
    localStorage.setItem('onmypath.irA', JSON.stringify({ vista: 'crafteo', t: Date.now(), visto }));
    if (esTauri) void invoke('abrir_principal');
    return;
  }
  const ojoEl = el.closest<HTMLElement>('[data-ojo]');
  if (ojoEl) {
    const idx = Number(ojoEl.dataset.ojo);
    if (ojoFijado === idx) {
      ocultarTooltip();
    } else {
      ojoFijado = idx;
      mostrarTooltip(idx, true);
      sincronizarOjoFijado();
    }
    return;
  }
  const whisperIdx = el.closest('[data-whisper]')?.getAttribute('data-whisper');
  if (whisperIdx !== null && whisperIdx !== undefined) {
    const idx = Number(whisperIdx);
    const w = listaVisible()?.ofertas[idx]?.whisper;
    if (w) {
      const hecho = (enviado: boolean) => {
        whisperCopiado = idx;
        whisperEnviado = enviado;
        pintar();
        setTimeout(() => { if (whisperCopiado === idx) { whisperCopiado = null; pintar(); } }, 1500);
      };
      const copiar = () => navigator.clipboard?.writeText(w).then(() => hecho(false));
      // Con el juego delante, el clic lo envía al vendedor; si no, se copia para pegarlo a mano.
      if (esTauri && w.startsWith('@')) void invoke('chat_enviar', { linea: w }).then(() => hecho(true), copiar);
      else void copiar();
    }
    return;
  }
  const toggleModMapa = el.closest('[data-toggle-mod-mapa]')?.getAttribute('data-toggle-mod-mapa');
  if (toggleModMapa) {
    const ids = toggleModMapa.split(',').filter(Boolean);
    const set = new Set(ajustes.mapasPeligro);
    const todosActivos = ids.every((id) => set.has(id));
    for (const id of ids) {
      if (todosActivos) set.delete(id);
      else set.add(id);
    }
    ajustes.mapasPeligro = [...set];
    guardar();
    return pintarSinMover();
  }
  const textoStash = el.closest('[data-copiar-stash]')?.getAttribute('data-copiar-stash');
  if (textoStash) {
    // No es un item (el núcleo lo descarta): copiarlo no abre ni cambia el panel.
    void navigator.clipboard?.writeText(textoStash).then(() => {
      stashCopiado = textoStash;
      pintar();
      setTimeout(() => { if (stashCopiado === textoStash) { stashCopiado = null; pintar(); } }, 1500);
    });
    return;
  }
  const orden = el.closest('[data-orden-ofertas]')?.getAttribute('data-orden-ofertas');
  if (esOrdenOfertas(orden)) { guardarOrdenOfertas(orden); return pintar(); }
  const accion = el.closest('[data-accion]')?.getAttribute('data-accion');
  // En «Base» siempre se busca esa base: la clase y la rareza del item no cuentan.
  if (comoBase?.ver && (accion === 'alternar-base' || accion === 'alternar-rareza' || accion === 'alternar-categoria')) return;
  switch (accion) {
    case 'buscar': return void (comoBase?.ver ? buscarBase() : buscarEnTrade());
    case 'buscar-parecidas': return void buscarParecidasEnTrade();
    case 'favoritas': {
      const teclado = esTauri ? (activo: boolean) => void invoke('usar_teclado', { activo }) : undefined;
      if (!item || !trade) return abrirConsultas(abrir, undefined, teclado);
      const opciones = { ...ajustes, divisa: divisaItem ?? ajustes.divisa, web: true };
      const consulta = comoBase?.ver
        ? consultaBase(trade, item, comoBase.base.base, filtros, opciones)
        : trade.consulta(item, filtros, {
            ...opciones, mismaBase: Boolean(baseItem ?? ajustes.mismaBase),
            filtrarCategoria: usarCategoriaItem, filtrarRareza: usarRarezaItem,
          });
      return abrirConsultas(abrir, { nombre: item.nombre || item.base, url: trade.enlaceWeb(consulta) }, teclado);
    }
    case 'alternar-base': baseItem = !(baseItem ?? ajustes.mismaBase); return pintar();
    case 'alternar-rareza': usarRarezaItem = !usarRarezaItem; return pintar();
    case 'alternar-categoria': {
      const baseActiva = Boolean(baseItem ?? ajustes.mismaBase);
      if (baseActiva) {
        baseItem = false;
        usarCategoriaItem = true;
      } else {
        usarCategoriaItem = !usarCategoriaItem;
      }
      return pintar();
    }
    case 'alternar-filtro': {
      const idx = Number(el.closest('[data-accion]')?.getAttribute('data-idx'));
      if (Number.isInteger(idx) && filtros[idx]) alternarFiltroConExclusion(filtros, idx, !filtros[idx].activo);
      return pintar();
    }
    case 'derivados': verDerivados = !verDerivados; return pintar();
    case 'propiedades': verPropiedades = !verPropiedades; return pintar();
    case 'ninguno-mapas-peligro': ajustes.mapasPeligro = []; guardar(); return pintar();
    case 'reset-mapas-peligro': ajustes.mapasPeligro = idsPeligroPorDefecto(); guardar(); return pintar();
    case 'a-trade':
      valoracion = { tipo: 'trade' };
      busqueda = null;
      whisperCopiado = null;
      {
        const actual = item;
        void trade?.cargarStats().then(async () => {
          if (!actual || item !== actual) return;
          const nuevos = await crearFiltros(actual);
          if (item !== actual) return;
          filtros = nuevos;
          return buscarEnTrade(true);
        }).catch((e) => { busqueda = { error: String(e) }; pintar(); });
      }
      return pintar();
    case 'ajustes':
      vista = vista === 'ajustes' ? 'item' : 'ajustes';
      void Promise.all([prepararLigas(), cargarEstadoPob()]).then(pintar);
      return pintar();
    case 'volver': vista = 'item'; return pintar();
    case 'actualizar': return void instalarActualizacion();
    case 'buscar-actualizacion': return void comprobarActualizacion();
    case 'actualizar-pob': if (esTauri && !actualizandoPob) void actualizarPob(); return;
    case 'restablecer-posicion': if (esTauri) void invoke('restablecer_posicion'); return;
    case 'ver-texto': verTexto = !verTexto; return pintar();
    case 'principal': if (esTauri) void invoke('abrir_principal'); return;
    case 'crafteo':
      // La ventana principal escucha esta clave (evento storage) y cambia a la vista Crafteo con el item actual.
      localStorage.setItem('onmypath.irA', JSON.stringify({ vista: 'crafteo', t: Date.now() }));
      if (esTauri) void invoke('abrir_principal');
      return;
    case 'fijar': ajustes.fijado = !ajustes.fijado; guardar(); return pintar();
    case 'cerrar': ocultarTooltip(); if (esTauri) void invoke('ocultar'); return;
  }
});

// Ojo: al pasar el ratón enseña el objeto; al hacer clic lo fija. Delegado en #app porque la lista se repinta entera.
app.addEventListener('mouseover', (e) => {
  if (ojoFijado !== null) return;
  const ojo = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-ojo]') : null;
  if (ojo) mostrarTooltip(Number(ojo.dataset.ojo));
});
app.addEventListener('mouseout', (e) => {
  const ojo = e.target instanceof Element ? e.target.closest('[data-ojo]') : null;
  if (ojo && !(e.relatedTarget instanceof Node && ojo.contains(e.relatedTarget))) {
    clearTimeout(quitarFichaEn);
    quitarFichaEn = setTimeout(() => ocultarTooltip(false), ESPERA_FICHA_MS);
  }
});
app.addEventListener('mouseleave', () => ocultarTooltip(false));
// Si un icono no carga, se vuelve al texto de la divisa.
app.addEventListener('error', (e) => {
  const img = e.target;
  if (img instanceof HTMLImageElement) restaurarSigla(img);
}, true);

// Arrastre desde cualquier elemento hijo de la cabecera (el atributo nativo solo actúa sobre el nodo exacto).
app.addEventListener('mousedown', (e) => {
  if (!esTauri || e.button !== 0) return;
  const el = e.target instanceof Element ? e.target : null;
  if (!el || !el.closest('[data-tauri-drag-region]')) return;
  if (el.closest('button, a, input, select, summary, .mejora-tag')) return;
  if (!el.hasAttribute('data-tauri-drag-region')) {
    void getCurrentWindow().startDragging();
  }
});

/** Marca en rojo los dos campos de la fila si el mínimo supera al máximo (sin repintar, para no perder el foco). */
function marcarLimites(el: HTMLInputElement, f: Filtro) {
  const mal = rangoInvalido(f);
  el.closest('.limites')?.querySelectorAll('input').forEach((x) => x.classList.toggle('invalido', mal));
  el.closest('.limites')?.toggleAttribute('title', mal);
}

/** Poner un límite a mano marca también la fila: si no, ese valor no contaría al buscar. */
function activarAlEditar(el: HTMLInputElement, f: Filtro, valor: number | undefined) {
  if (valor === undefined || f.activo) return;
  f.activo = true;
  const casilla = el.closest('tr')?.querySelector<HTMLInputElement>('[data-filtro]');
  if (casilla) casilla.checked = true;
}

// El panel no coge el teclado para no quitárselo al juego: solo mientras se escribe en un campo.
iniciarLimites(app, esTauri ? (activo) => invoke('usar_teclado', { activo }) : undefined);

app.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.hasAttribute('data-idioma-sel')) {
    if (esIdioma(el.value)) cambiarIdioma(el.value);
    return;
  }
  if (el.hasAttribute('data-tema-sel')) {
    if (esTema(el.value)) guardarTema(el.value);
    return;
  }
  if (el.hasAttribute('data-fuente-sel')) {
    if (esFuente(el.value)) guardarFuente(el.value);
    return;
  }
  if (el.dataset.craft === 'grupo') {
    craftGrupo = el.value;
    if (crafteo && typeof crafteo === 'object' && 'emparejados' in crafteo) {
      const g = gruposDisponibles(crafteo).find((x) => x.grupo === craftGrupo);
      craftTierMin = g ? Math.min(craftTierMin, g.totalTiers) : 1;
    }
    return pintar();
  }
  if (el.dataset.craft === 'tier') {
    craftTierMin = Math.max(1, Number(el.value) || 1);
    return pintar();
  }
  if (el.dataset.mapaPeligro) {
    const id = el.dataset.mapaPeligro;
    const set = new Set(ajustes.mapasPeligro);
    if (el.checked) set.add(id); else set.delete(id);
    ajustes.mapasPeligro = [...set];
    guardar();
    return pintarSinMover();
  }
  if (el.dataset.modo && comoBase) {
    elegirModoBase(el.dataset.modo === 'base');
    whisperCopiado = null;
    ocultarTooltip();
    if (comoBase.ver) return pintar();
  }
  if (el.dataset.modo === 'parecido' || el.dataset.modo === 'rapido' || el.dataset.modo === 'amplio') {
    ajustes.modoPrecio = el.dataset.modo;
    guardar();
    aplicarModo(filtros, ajustes.modoPrecio);
    return pintar();
  }
  if (el.hasAttribute('data-misma-base')) baseItem = el.checked;
  if (el.dataset.filtro) filtros[Number(el.dataset.filtro)].activo = el.checked;
  if (el.dataset.min) {
    const f = filtros[Number(el.dataset.min)];
    f.min = parsearLimite(el.value);
    // A mano: el selector Rápido/Amplio ya no lo toca (salvo que coincida con lo que pondría el modo).
    f.editado = f.min !== minimoSegunModo(f, item ? modoPara(item, ajustes.modoPrecio) : ajustes.modoPrecio);
    el.classList.toggle('editado', f.editado);
    marcarLimites(el, f);
    activarAlEditar(el, f, f.min);
  }
  if (el.dataset.max) {
    const f = filtros[Number(el.dataset.max)];
    f.max = parsearLimite(el.value);
    marcarLimites(el, f);
    activarAlEditar(el, f, f.max);
  }
  if (el.hasAttribute('data-nivel-base')) el.value = String(guardarNivelBase(el.value));
  if (el.hasAttribute('data-busqueda-precios')) localStorage.setItem(CLAVE_BUSQUEDA_PRECIOS, el.value);
  const k = el.dataset.ajuste as keyof Ajustes | undefined;
  if (!k) return;
  const valor = el.type === 'checkbox' ? el.checked : ['opacidad', 'tolerancia'].includes(k) ? Number(el.value) : el.value;
  (ajustes as unknown as Record<string, unknown>)[k] = valor;
  if (k === 'ligaNinja' || k === 'ligaTrade') aplicarCambioLiga();
  if (k === 'divisa') divisaItem = null;
  if (k === 'mismaBase') baseItem = null;
  if (k === 'lecturaLibroAutomatica' && esTauri) {
    void invoke('configurar_lectura_libro', { automatica: ajustes.lecturaLibroAutomatica }).catch(() => {});
  }
  if (k === 'lecturaRitualAutomatica' && esTauri) {
    void invoke('configurar_lectura_ritual', { automatica: ajustes.lecturaRitualAutomatica }).catch(() => {});
    if (ajustes.lecturaRitualAutomatica) void prepararIndiceRitual();
  }
  if (k === 'lecturaVendedorAutomatica' && esTauri) {
    void invoke('configurar_lectura_vendedor', { automatica: ajustes.lecturaVendedorAutomatica }).catch(() => {});
    if (ajustes.lecturaVendedorAutomatica) void prepararIndiceRitual();
  }
  if (k === 'lecturaPozoAutomatica' && esTauri) {
    void invoke('configurar_lectura_pozo', { automatica: ajustes.lecturaPozoAutomatica }).catch(() => {});
  }
  if (k === 'lecturaTemploAutomatica' && esTauri) {
    void invoke('configurar_lectura_templo', { automatica: ajustes.lecturaTemploAutomatica }).catch(() => {});
  }
  if (k === 'lecturaStashAutomatica' && esTauri) {
    void invoke('configurar_lectura_stash', { automatica: ajustes.lecturaStashAutomatica }).catch(() => {});
  }
  if (k === 'lecturaInventario') {
    ajustes.lecturaInventario = leerModoLoot(valor);
    if (esTauri) aplicarModoLoot();
  }
  if (k === 'buildPob') {
    if (item && esEquipableParaPob(item)) void calcularMejora(item);
    else {
      seqMejora++;
      mejora = null;
      if (esTauri && ajustes.buildPob) void invoke('pob_build', { build: ajustes.buildPob }).catch(() => {});
    }
  }
  guardar();
});

app.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.mapaBuscar !== undefined) {
    busquedaModsMapa = el.value;
    app.querySelector('.mapa-checks')!.innerHTML = checksMapaHtml(); // sin repintar el panel: se perdería el foco
  }
  if (el.dataset.ajuste === 'opacidad') document.documentElement.style.setProperty('--opacidad', el.value);
});

// Ctrl+rueda cambia la opacidad (funciona aunque el panel no tenga el foco).
app.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  ajustes.opacidad = Math.min(1, Math.max(0.4, Math.round((ajustes.opacidad + (e.deltaY < 0 ? 0.04 : -0.04)) * 100) / 100));
  guardar();
}, { passive: false });

// El menú flotante sigue a su botón al desplazar el cuerpo, y se cierra si el botón deja de verse.
app.addEventListener('scroll', (e) => {
  const cuerpo = e.target as HTMLElement;
  const btn = app.querySelector('.desp-btn.abierto');
  if (!btn || !cuerpo.classList.contains('ov-cuerpo')) return;
  const b = btn.getBoundingClientRect();
  const c = cuerpo.getBoundingClientRect();
  if (b.top < c.top || b.bottom > c.bottom + 1) cerrarMenu(); else colocarMenu();
}, true);

document.addEventListener('click', (e) => {
  if (menuAbierto && !(e.target instanceof Element && e.target.closest('.barra-trade'))) cerrarMenu();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (ojoFijado !== null) { ocultarTooltip(); return; }
  if (menuAbierto) { cerrarMenu(); return; }
  if (esTauri) void invoke('ocultar');
});
window.addEventListener('blur', () => { if (esTauri && ajustes.tomarFoco && !ajustes.fijado) void invoke('ocultar'); });

// La ventana mide lo mismo que el panel: así no hay zonas transparentes que capturen clics del juego.
new ResizeObserver(() => {
  if (esTauri) void invoke('ajustar_alto', { alto: Math.ceil(app.getBoundingClientRect().height) + 2 });
  if (menuAbierto) colocarMenu();
}).observe(app);

// Pieza guardada o quitada (aquí o en la ventana principal): se repite la comparación básica.
alCambiarEquipado(() => { if (item && !usaPob()) void calcularMejora(item); });

async function arrancar() {
  guardar();
  pintar();
  if (esTauri) {
    void cargarEstadoPob();
    setInterval(() => void revisarPob(), REVISAR_POB_MS);
    void listen<string>('pob-actualizado', (ev) => {
      if (ev.payload !== 'overlay') void cargarEstadoPob().then(recalcularConPob);
    });
    // Iconos de divisa para el desplegable (también se usan en los precios): una sola petición, en caché 6 h.
    void cargarIconos(http).then(() => { if (item) pintar(); });
    // Atajos globales guardados (Esc por defecto): el núcleo arranca con Esc y aquí se aplican los del usuario.
    void enviarAtajos(invoke, leerAtajos(ajustes as unknown as Record<string, unknown>)).catch(() => {});
    // El núcleo arranca siempre con las lecturas automáticas apagadas: se aplican los valores guardados.
    void invoke('configurar_lectura_libro', { automatica: ajustes.lecturaLibroAutomatica }).catch(() => {});
    void invoke('configurar_lectura_ritual', { automatica: ajustes.lecturaRitualAutomatica }).catch(() => {});
    void invoke('configurar_lectura_vendedor', { automatica: ajustes.lecturaVendedorAutomatica }).catch(() => {});
    void invoke('configurar_lectura_pozo', { automatica: ajustes.lecturaPozoAutomatica }).catch(() => {});
    void invoke('configurar_lectura_templo', { automatica: ajustes.lecturaTemploAutomatica }).catch(() => {});
    void invoke('configurar_lectura_stash', { automatica: ajustes.lecturaStashAutomatica }).catch(() => {});
    setTimeout(aplicarModoLoot, 3000);
    // Precalienta el motor nativo de Ritual/Nameless Seer en segundo plano si alguna lectura automática está activada.
    if (ajustes.lecturaRitualAutomatica || ajustes.lecturaVendedorAutomatica) {
      setTimeout(() => { void prepararIndiceRitual(); }, 2500);
    }
    // Precalienta PoB2 (~3 s la primera vez) para que el primer item no espere.
    if (ajustes.buildPob) void invoke('pob_build', { build: ajustes.buildPob }).catch(() => {});
    // «Mostrar el último item» también funciona recién abierta la app, con el último del historial.
    const ultimo = cargarHistorial()[0]?.texto;
    if (ultimo) void invoke('recordar_item', { texto: ultimo }).catch(() => {});
    window.addEventListener('storage', (ev) => {
      if (ev.key !== 'ajustes') return;
      try {
        const nuevos = JSON.parse(ev.newValue ?? '{}') as Partial<Ajustes>;
        let repintar = false;
        // Opacidad cambiada desde los Ajustes de la ventana principal.
        if (typeof nuevos.opacidad === 'number' && nuevos.opacidad !== ajustes.opacidad) {
          ajustes.opacidad = Math.min(1, Math.max(0.4, nuevos.opacidad));
          document.documentElement.style.setProperty('--opacidad', String(ajustes.opacidad));
          repintar = vista === 'ajustes';
        }
        // Modo rendimiento cambiado desde los Ajustes de la ventana principal.
        if (typeof nuevos.modoRendimiento === 'boolean' && nuevos.modoRendimiento !== ajustes.modoRendimiento) {
          ajustes.modoRendimiento = nuevos.modoRendimiento;
          aplicarModoRendimiento();
          repintar = true;
        }
        // Divisa por defecto cambiada en la ventana principal.
        if (typeof nuevos.divisa === 'string' && nuevos.divisa !== ajustes.divisa && DIVISAS_TRADE.some(([v]) => v === nuevos.divisa)) {
          ajustes.divisa = nuevos.divisa;
          divisaItem = null;
          repintar = true;
        }
        // Resto de ajustes del trade cambiados allí: se usan en la próxima búsqueda y el próximo guardar() no los pisa.
        if (ESTADOS_TRADE.some(([v]) => v === nuevos.estado)) ajustes.estado = nuevos.estado!;
        if (TIEMPOS_TRADE.some(([v]) => v === nuevos.tiempo)) ajustes.tiempo = nuevos.tiempo!;
        if (nuevos.modoPrecio) ajustes.modoPrecio = modoGuardado(nuevos);
        if (typeof nuevos.tolerancia === 'number' && nuevos.tolerancia >= 0 && nuevos.tolerancia <= 1) ajustes.tolerancia = nuevos.tolerancia;
        if (typeof nuevos.mismaBase === 'boolean') ajustes.mismaBase = nuevos.mismaBase;
        ajustes.lecturaLibroAutomatica = nuevos.lecturaLibroAutomatica === true;
        ajustes.lecturaRitualAutomatica = nuevos.lecturaRitualAutomatica === true;
        const nuevoVendedor = nuevos.lecturaVendedorAutomatica === true;
        if (nuevoVendedor && !ajustes.lecturaVendedorAutomatica) void prepararIndiceRitual();
        ajustes.lecturaVendedorAutomatica = nuevoVendedor;
        ajustes.lecturaPozoAutomatica = nuevos.lecturaPozoAutomatica === true;
        ajustes.lecturaTemploAutomatica = nuevos.lecturaTemploAutomatica === true;
        ajustes.lecturaStashAutomatica = nuevos.lecturaStashAutomatica === true;
        const modoLoot = leerModoLoot(nuevos.lecturaInventario);
        if (modoLoot !== ajustes.lecturaInventario) {
          ajustes.lecturaInventario = modoLoot;
          aplicarModoLoot();
        }
        // Atajos cambiados en la ventana principal: sin copiarlos aquí, el próximo guardar() los perdería.
        Object.assign(ajustes, leerAtajos(nuevos as Record<string, unknown>));
        if (vista === 'ajustes') repintar = true;
        const nuevaBuild = typeof nuevos.buildPob === 'string' ? nuevos.buildPob : '';
        if (nuevaBuild !== ajustes.buildPob) {
          ajustes.buildPob = nuevaBuild;
          if (item && esEquipableParaPob(item)) void calcularMejora(item);
          else mejora = null;
          repintar = true;
        }
        const nuevosMapas = normalizarMapasPeligro(nuevos.mapasPeligro);
        if (nuevosMapas.join('|') !== ajustes.mapasPeligro.join('|')) {
          ajustes.mapasPeligro = nuevosMapas;
          repintar = true;
        }
        const liga = cambioDeLiga(ajustes, nuevos);
        if (liga) {
          Object.assign(ajustes, liga);
          aplicarCambioLiga();
          repintar = true;
        }
        if (repintar) pintar();
      } catch { /* ignorar JSON inválido */ }
    });
    await listen<{ texto: string; origen: string; puesto?: 'izq' | 'der' | null }>('item-copiado', (e) => {
      cerrarAyuda(); // la ventana se mueve: la última posición del ratón ya no vale
      void procesar(e.payload.texto);
      guardarSiPuesta(item, e.payload.puesto);
      if (item?.nombre) {
        void invoke('ritual_aprender', { nombre: item.nombre }).catch(() => {});
        void invoke('stash_aprender', { nombre: item.nombre }).catch(() => {});
      }
    });
    await listen<CapturaTexto>('runeshape-leido', (e) => {
      void procesarRuneshape(e.payload);
    });
    await listen<CapturaTexto>('pozo-leido', (e) => {
      void procesarPozo(e.payload).catch(() => {});
    });
    await listen<ResultadoRitualRust>('ritual-resuelto', (e) => {
      void procesarRitualResuelto(e.payload);
    });
    await listen('etiquetas-ocultas', () => { vecesOcultas++; runeshapeActivo = null; stashActivo = null; });
    await listen<string>('boton-etiqueta-pulsado', (e) => {
      void consultarGemaRuneshape(e.payload);
    });
    await listen<LecturaStash>('stash-leido', (e) => {
      void procesarStash(e.payload);
    });
    await listen<{ pestana: string; id: string; lineas: string[] }>('stash-tooltip', (e) => {
      resolverTooltipStash(e.payload);
    });
    await listen('inventario-sin-indice', () => { void prepararIndiceLoot(); });
    await listen<InventarioLeido>('inventario-leido', (e) => {
      // Con prepararLigas la liga ya está decidida aunque sea la primera lectura.
      void prepararLigas().then(() => {
        guardarInventario(ajustes.ligaTrade || ajustes.ligaNinja, e.payload);
        void prepararIndiceLoot();
      });
    });
    await listen<{ version: string }>('actualizacion-disponible', (e) => {
      // Se repite cada media hora: si ya se avisó de esa versión o se está descargando, no se repinta nada.
      if (actualizacion.progreso !== undefined || actualizacion.version === e.payload.version) return;
      actualizacion = { version: e.payload.version };
      pintar();
    });
    await listen<number>('actualizacion-progreso', (e) => { actualizacion = { ...actualizacion, progreso: e.payload }; pintar(); });
    version = await getVersion();
  } else {
    // Vista previa en el navegador (npm run web:dev): datos de ejemplo, sin red.
    const demo = await import('./demo');
    http = demo.httpDemo;
    void cargarIconos(http).then(() => { if (item) pintar(); });
    void procesar(demo.itemDemo(new URLSearchParams(location.search).get('item')));
  }
}
void arrancar();
