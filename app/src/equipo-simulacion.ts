/**
 * Modelo de datos y lógica pura para el Carrito (múltiples candidatos por hueco),
 * el Escenario de equipamiento simulado (con deshacer y restauración por hueco),
 * inferencia de huecos compatibles y formateo de incidencias de compatibilidad.
 */

import type { FichaItem } from './comparar-guia';
import { tx } from './i18n';

export type GravedadIncidencia = 'bloqueante' | 'advertencia' | 'informacion';

export interface IncidenciaEquipo {
  codigo: string;
  gravedad: GravedadIncidencia;
  huecos: string[];
  piezas?: string[];
  habilidad?: string;
  atributo?: string;
  anterior?: number;
  actual?: number;
  requerido?: number;
  preexistente: boolean;
}

export interface AplicacionPieza {
  hueco: string;
  accion: 'equipar' | 'quitar' | string;
  ok: boolean;
  nombre?: string;
  base?: string;
}

export interface PiezaRetirada {
  hueco: string;
  nombre: string;
  motivo: string;
}

export interface ResultadoSimulacionEquipo {
  base: Record<string, number | undefined>;
  despues: Record<string, number | undefined>;
  aplicados: AplicacionPieza[];
  retirados: PiezaRetirada[];
  incidencias: IncidenciaEquipo[];
  completa: boolean;
  habilidad?: string;
}

export type CambioEquipo =
  | {
      accion: 'equipar';
      piezaId: string;
      texto: string;
      nombre: string;
      base?: string;
      rareza?: string;
      origen?: string;
      copiarRunas?: boolean;
    }
  | {
      accion: 'quitar';
    };

export interface EscenarioEquipo {
  cambios: Record<string, CambioEquipo>;
  historial: Array<Record<string, CambioEquipo>>;
}

export interface CandidatoCarrito {
  id: string;
  hueco: string;
  nombre: string;
  base?: string;
  rareza?: string;
  texto: string;
  precio?: number;
  divisa?: string;
  enlace?: string;
  origen: 'trade' | 'inventario' | 'guia' | 'craft' | 'usuario';
  huella: string;
  agregadoEn: number;
}

const CLAVE_CARRITO_V2 = 'onmypath.pjCarrito';
const CLAVE_ESCENARIO = 'onmypath.pjEscenario';
const MAX_HISTORIAL = 20;

export function claveBuildSim(build: string): string {
  return build.trim().toLowerCase();
}

/** Huella normalizada del texto de un ítem para detectar duplicados aunque cambien saltos de línea o espacios. */
export function huellaTextoItem(texto: string): string {
  return texto
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}

const CLASES_NO_EQUIPABLES = [
  'currency',
  'stackable currency',
  'waystone',
  'tablet',
  'skill gem',
  'support gem',
  'spirit gem',
  'uncut',
  'omen',
  'expedition',
  'map fragment',
  'socketable',
  'rune',
  'soul core',
  'life flask',
  'mana flask',
  'charm',
  'jewel',
];

/** Comprueba de forma rápida si un texto copiado parece un ítem equipable en PoE2 (descarta divisas, gemas, texto suelto). */
export function esTextoItemEquipable(texto: string): boolean {
  const limpio = huellaTextoItem(texto);
  if (!limpio) return false;
  const lineas = limpio.split('\n');
  const tieneRarity = lineas.some((l) => /^Rarity:/i.test(l));
  const claseLinea = lineas.find((l) => /^Item Class:/i.test(l));
  if (!tieneRarity && !claseLinea) return false;
  if (claseLinea) {
    const clase = claseLinea.slice('Item Class:'.length).trim().toLowerCase();
    if (CLASES_NO_EQUIPABLES.some((c) => clase.includes(c))) return false;
  }
  return lineas.length >= 2;
}

const MAPA_CLASE_HUECOS: Array<[RegExp, string[]]> = [
  [/\brings?\b/i, ['Ring 1', 'Ring 2', 'Ring 3']],
  [/\bamulets?\b/i, ['Amulet']],
  [/\bbelts?\b/i, ['Belt']],
  [/\bhelmets?\b/i, ['Helmet']],
  [/\bbody armou?rs?\b/i, ['Body Armour']],
  [/\bgloves?\b/i, ['Gloves']],
  [/\bboots?\b/i, ['Boots']],
  [/\b(shields?|bucklers?|quivers?|foci|focus)\b/i, ['Weapon 2', 'Weapon 2 Swap']],
  [/\b(bows?|crossbows?|quarterstaves|staves|two hand|spears?)\b/i, ['Weapon 1', 'Weapon 1 Swap']],
  [/\b(wands?|sceptres?|one hand|daggers?|claws?|flails?|maces?|axes?|swords?)\b/i, ['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap']],
];

/**
 * Sugiere los huecos de PoB2 compatibles a partir del texto del ítem (`Item Class:`).
 * Si se pasa `huecosDisponibles`, filtra para devolver solo huecos presentes en la build.
 */
export function huecosSugeridosDeItem(texto: string, huecosDisponibles?: readonly string[]): string[] {
  const limpio = huellaTextoItem(texto);
  const claseLinea = limpio.split('\n').find((l) => /^Item Class:/i.test(l));
  const clase = claseLinea ? claseLinea.slice('Item Class:'.length).trim() : '';
  let candidatos: string[] = [];
  if (clase) {
    for (const [re, huecos] of MAPA_CLASE_HUECOS) {
      if (re.test(clase)) {
        candidatos = huecos;
        break;
      }
    }
  }
  if (!candidatos.length) return [];
  if (!huecosDisponibles || !huecosDisponibles.length) return candidatos;
  const disp = new Set(huecosDisponibles);
  return candidatos.filter((h) => disp.has(h));
}

/**
 * Elige el hueco destino correcto para una pieza:
 * - Si tiene huecos compatibles conocidos, solo respeta `huecoSelector` cuando también es compatible
 *   (por ejemplo, elegir Ring 1 vs Ring 2), y nunca fuerza un hueco incompatible (como Boots para un anillo).
 * - Si no hay huecos compatibles conocidos, usa los fallbacks disponibles.
 */
export function elegirHuecoDestino(
  compatibles: readonly string[],
  huecoSelector?: string,
  huecoItem?: string,
  huecoActivo?: string,
): string {
  if (compatibles.length > 0) {
    if (huecoSelector && compatibles.includes(huecoSelector)) return huecoSelector;
    if (huecoItem && compatibles.includes(huecoItem)) return huecoItem;
    return compatibles[0];
  }
  return huecoItem || huecoSelector || huecoActivo || '';
}

// ---------- Escenario de equipamiento simulado ----------

export function crearEscenarioVacio(): EscenarioEquipo {
  return { cambios: {}, historial: [] };
}

export function aplicarCambioEscenario(esc: EscenarioEquipo, hueco: string, cambio: CambioEquipo): EscenarioEquipo {
  const previo = { ...esc.cambios };
  const historial = [...esc.historial.slice(-(MAX_HISTORIAL - 1)), previo];
  return {
    cambios: { ...esc.cambios, [hueco]: cambio },
    historial,
  };
}

export function restaurarHuecoEscenario(esc: EscenarioEquipo, hueco: string): EscenarioEquipo {
  if (!(hueco in esc.cambios)) return esc;
  const previo = { ...esc.cambios };
  const siguiente = { ...esc.cambios };
  delete siguiente[hueco];
  return {
    cambios: siguiente,
    historial: [...esc.historial.slice(-(MAX_HISTORIAL - 1)), previo],
  };
}

export function deshacerEscenario(esc: EscenarioEquipo): EscenarioEquipo {
  if (!esc.historial.length) return esc;
  const anterior = esc.historial[esc.historial.length - 1];
  return {
    cambios: { ...anterior },
    historial: esc.historial.slice(0, -1),
  };
}

export function revertirEscenario(): EscenarioEquipo {
  return crearEscenarioVacio();
}

/**
 * Saca del escenario las piezas que PoB2 rechaza en su hueco (p. ej. una prueba guardada con una joya en Botas).
 * Sin entrada en el historial: «Deshacer» no debe devolverlas.
 */
export function quitarIncompatibles(
  esc: EscenarioEquipo,
  incidencias: readonly IncidenciaEquipo[],
): { escenario: EscenarioEquipo; quitadas: IncidenciaEquipo[] } {
  const quitadas = incidencias.filter((i) => i.codigo === 'hueco_incompatible' && i.huecos[0] in esc.cambios);
  if (!quitadas.length) return { escenario: esc, quitadas };
  const fuera = new Set(quitadas.map((i) => i.huecos[0]));
  const limpiar = (c: Record<string, CambioEquipo>) =>
    Object.fromEntries(Object.entries(c).filter(([hueco]) => !fuera.has(hueco)));
  return {
    escenario: { cambios: limpiar(esc.cambios), historial: [] },
    quitadas,
  };
}

export function cambiosParaPob(
  esc: EscenarioEquipo,
): Record<string, { accion: 'equipar' | 'quitar'; texto?: string; copiarRunas?: boolean }> {
  const out: Record<string, { accion: 'equipar' | 'quitar'; texto?: string; copiarRunas?: boolean }> = {};
  for (const [hueco, c] of Object.entries(esc.cambios)) {
    if (c.accion === 'quitar') {
      out[hueco] = { accion: 'quitar' };
    } else {
      out[hueco] = { accion: 'equipar', texto: c.texto, copiarRunas: Boolean(c.copiarRunas) };
    }
  }
  return out;
}

// ---------- Persistencia de Carrito (múltiples candidatos por hueco) y Escenario ----------

function leerMapaLS<T>(clave: string): Record<string, T> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(clave);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function escribirMapaLS<T>(clave: string, mapa: Record<string, T>): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(clave, JSON.stringify(mapa));
    return true;
  } catch {
    return false;
  }
}

function normalizarCandidato(raw: Record<string, unknown>, idx: number): CandidatoCarrito | null {
  const texto = typeof raw.texto === 'string' ? raw.texto : '';
  const nombre = typeof raw.nombre === 'string' ? raw.nombre : '';
  const hueco = typeof raw.hueco === 'string' ? raw.hueco : '';
  if (!texto || !nombre) return null;
  const huella = typeof raw.huella === 'string' && raw.huella ? raw.huella : huellaTextoItem(texto);
  const id = typeof raw.id === 'string' && raw.id ? raw.id : `car-mig-${idx}-${huella.length}`;
  const origenRaw = typeof raw.origen === 'string' ? raw.origen : 'inventario';
  const origen = (['trade', 'inventario', 'guia', 'craft', 'usuario'].includes(origenRaw)
    ? origenRaw
    : 'inventario') as CandidatoCarrito['origen'];
  return {
    id,
    hueco,
    nombre,
    base: typeof raw.base === 'string' ? raw.base : undefined,
    rareza: typeof raw.rareza === 'string' ? raw.rareza : undefined,
    texto,
    precio: typeof raw.precio === 'number' && Number.isFinite(raw.precio) ? raw.precio : undefined,
    divisa: typeof raw.divisa === 'string' ? raw.divisa : undefined,
    enlace: typeof raw.enlace === 'string' ? raw.enlace : undefined,
    origen,
    huella,
    agregadoEn: typeof raw.agregadoEn === 'number' ? raw.agregadoEn : 0,
  };
}

export function cargarCandidatosCarrito(build: string): CandidatoCarrito[] {
  const k = claveBuildSim(build);
  if (!k) return [];
  const lista = leerMapaLS<unknown[]>(CLAVE_CARRITO_V2)[k];
  if (!Array.isArray(lista)) return [];
  const out: CandidatoCarrito[] = [];
  for (let i = 0; i < lista.length; i++) {
    const it = lista[i];
    if (it && typeof it === 'object') {
      const norm = normalizarCandidato(it as Record<string, unknown>, i);
      if (norm) out.push(norm);
    }
  }
  return out;
}

export function guardarCandidatosCarrito(build: string, items: readonly CandidatoCarrito[]): boolean {
  const k = claveBuildSim(build);
  if (!k) return false;
  const mapa = leerMapaLS<CandidatoCarrito[]>(CLAVE_CARRITO_V2);
  if (items.length) mapa[k] = [...items];
  else delete mapa[k];
  return escribirMapaLS(CLAVE_CARRITO_V2, mapa);
}

/**
 * Añade un candidato al carrito SIN sobrescribir otras alternativas del mismo hueco.
 * Si ya existe un candidato idéntico (misma huella y mismo hueco), actualiza su precio/enlace en vez de duplicar.
 */
export function agregarCandidatoCarrito(
  lista: readonly CandidatoCarrito[],
  nuevo: Omit<CandidatoCarrito, 'id' | 'huella' | 'agregadoEn'> & { id?: string },
): CandidatoCarrito[] {
  const huella = huellaTextoItem(nuevo.texto);
  const existente = lista.findIndex((x) => x.huella === huella && x.hueco === nuevo.hueco);
  if (existente >= 0) {
    const copia = [...lista];
    copia[existente] = {
      ...copia[existente],
      precio: nuevo.precio ?? copia[existente].precio,
      divisa: nuevo.divisa ?? copia[existente].divisa,
      enlace: nuevo.enlace ?? copia[existente].enlace,
    };
    return copia;
  }
  const entrada: CandidatoCarrito = {
    ...nuevo,
    id: nuevo.id || `car-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    huella,
    agregadoEn: Date.now(),
  };
  return [entrada, ...lista];
}

export function quitarCandidatoCarrito(lista: readonly CandidatoCarrito[], id: string): CandidatoCarrito[] {
  return lista.filter((x) => x.id !== id);
}

export function resumenCosteCandidatos(items: readonly CandidatoCarrito[]): Array<{ divisa: string; total: number }> {
  const totales = new Map<string, number>();
  for (const it of items) {
    if (typeof it.precio === 'number' && Number.isFinite(it.precio) && it.precio > 0 && it.divisa) {
      totales.set(it.divisa, (totales.get(it.divisa) ?? 0) + it.precio);
    }
  }
  return [...totales.entries()].map(([divisa, total]) => ({ divisa, total }));
}

export function cargarEscenarioPersistido(build: string): EscenarioEquipo {
  const k = claveBuildSim(build);
  if (!k) return crearEscenarioVacio();
  const guardado = leerMapaLS<Record<string, CambioEquipo>>(CLAVE_ESCENARIO)[k];
  if (!guardado || typeof guardado !== 'object') return crearEscenarioVacio();
  return { cambios: { ...guardado }, historial: [] };
}

export function guardarEscenarioPersistido(build: string, esc: EscenarioEquipo): boolean {
  const k = claveBuildSim(build);
  if (!k) return false;
  const mapa = leerMapaLS<Record<string, CambioEquipo>>(CLAVE_ESCENARIO);
  if (Object.keys(esc.cambios).length > 0) mapa[k] = esc.cambios;
  else delete mapa[k];
  return escribirMapaLS(CLAVE_ESCENARIO, mapa);
}

/** Limpia carrito, escenario e inventario de usuario asociados a una build eliminada. */
export function limpiarDatosBuildHerramientas(build: string): void {
  const k = claveBuildSim(build);
  if (!k) return;
  for (const clave of [CLAVE_CARRITO_V2, CLAVE_ESCENARIO, 'onmypath.pjInventario', 'onmypath.pjLoadouts']) {
    const mapa = leerMapaLS<unknown>(clave);
    if (k in mapa) {
      delete mapa[k];
      escribirMapaLS(clave, mapa);
    }
  }
}

// ---------- Incidencias de compatibilidad ----------

const ORDEN_GRAVEDAD: Record<GravedadIncidencia, number> = {
  bloqueante: 0,
  advertencia: 1,
  informacion: 2,
};

export function ordenarIncidencias(incidencias: readonly IncidenciaEquipo[]): IncidenciaEquipo[] {
  return [...incidencias].sort((a, b) => {
    const ga = ORDEN_GRAVEDAD[a.gravedad] ?? 3;
    const gb = ORDEN_GRAVEDAD[b.gravedad] ?? 3;
    if (ga !== gb) return ga - gb;
    if (a.preexistente !== b.preexistente) return a.preexistente ? 1 : -1;
    return 0;
  });
}

export function contarIncidencias(incidencias: readonly IncidenciaEquipo[]): {
  bloqueantes: number;
  advertencias: number;
  info: number;
} {
  let bloqueantes = 0;
  let advertencias = 0;
  let info = 0;
  for (const inc of incidencias) {
    if (inc.gravedad === 'bloqueante') bloqueantes++;
    else if (inc.gravedad === 'advertencia') advertencias++;
    else info++;
  }
  return { bloqueantes, advertencias, info };
}

function nombreResistencia(attr?: string): string {
  switch (attr) {
    case 'Fire': return tx('Fuego');
    case 'Cold': return tx('Frío');
    case 'Lightning': return tx('Rayo');
    case 'Chaos': return tx('Caos');
    default: return attr ?? '';
  }
}

function nombreAtributo(attr?: string): string {
  switch (attr) {
    case 'Str': return tx('Fuerza');
    case 'Dex': return tx('Destreza');
    case 'Int': return tx('Inteligencia');
    default: return attr ?? '';
  }
}

export function formatearIncidencia(
  inc: IncidenciaEquipo,
  traducirHueco: (h: string) => string,
): { titulo: string; detalle: string } {
  const h0 = inc.huecos[0] ? traducirHueco(inc.huecos[0]) : '';
  const h1 = inc.huecos[1] ? traducirHueco(inc.huecos[1]) : '';
  const p0 = inc.piezas?.[0] ?? '';

  switch (inc.codigo) {
    case 'hueco_inexistente':
      return {
        titulo: tx`Hueco no disponible (${h0})`,
        detalle: tx('Este hueco no existe en la build activa.'),
      };
    case 'item_no_reconocido':
      return {
        titulo: tx`Ítem no reconocido en ${h0}`,
        detalle: tx('PoB2 no pudo interpretar el texto de esta pieza.'),
      };
    case 'hueco_incompatible':
      return {
        titulo: tx`Incompatible con ${h0}`,
        detalle: p0 ? tx`${p0} no puede equiparse en ${h0}.` : tx`Esta pieza no encaja en ${h0}.`,
      };
    case 'conflicto_dos_manos':
      return {
        titulo: tx`Conflicto de arma a dos manos (${h0} y ${h1})`,
        detalle: tx('No puedes equipar un arma a dos manos junto con esa mano secundaria.'),
      };
    case 'otra_mano_retirada':
      return {
        titulo: tx`Se retira ${h1} por arma a dos manos`,
        detalle: p0 ? tx`${p0} se ha desequipado automáticamente en la simulación.` : tx('La mano secundaria se ha desequipado en la simulación.'),
      };
    case 'habilidad_inutilizable':
      return {
        titulo: tx('Habilidad principal inutilizable'),
        detalle: inc.habilidad
          ? tx`${inc.habilidad} se queda sin daño con este equipo (arma o habilidad incompatible).`
          : tx('La habilidad principal deja de funcionar con este equipo.'),
      };
    case 'nivel_insuficiente':
      return {
        titulo: tx`Nivel insuficiente (${inc.actual ?? 0}/${inc.requerido ?? 0})`,
        detalle: p0 ? tx`${p0} (${h0}) requiere nivel ${inc.requerido ?? 0}.` : tx`${h0} requiere nivel ${inc.requerido ?? 0}.`,
      };
    case 'atributo_pieza_insuficiente': {
      const attr = nombreAtributo(inc.atributo);
      return {
        titulo: tx`Falta ${attr} para ${h0} (${inc.actual ?? 0}/${inc.requerido ?? 0})`,
        detalle: p0 ? tx`${p0} deja de cumplir su requisito de ${attr}.` : tx`Falta ${attr} para llevar esta pieza.`,
      };
    }
    case 'atributo_insuficiente': {
      const attr = nombreAtributo(inc.atributo);
      return {
        titulo: tx`${attr} insuficiente (${inc.actual ?? 0}/${inc.requerido ?? 0})`,
        detalle: inc.preexistente
          ? tx('Ya faltaba este atributo en la build base.')
          : tx('El conjunto de equipo y gemas requiere más atributos.'),
      };
    }
    case 'espiritu_insuficiente':
      return {
        titulo: tx`Espíritu insuficiente (${inc.actual ?? 0})`,
        detalle: tx('Hay reservas activas que no caben con el espíritu disponible.'),
      };
    case 'res_baja_cap': {
      const res = nombreResistencia(inc.atributo);
      return {
        titulo: tx`Res. ${res} baja a ${inc.actual ?? 0}%`,
        detalle: tx`Queda por debajo del máximo (${inc.requerido ?? 75}%).`,
      };
    }
    case 'res_max_baja': {
      const res = nombreResistencia(inc.atributo);
      return {
        titulo: tx`Máx. res. ${res}: ${inc.anterior ?? 75}% → ${inc.actual ?? 75}%`,
        detalle: tx('Pierdes resistencia máxima respecto a tu build actual.'),
      };
    }
    default:
      return {
        titulo: inc.codigo,
        detalle: h0,
      };
  }
}

const PROPS_CONOCIDAS = new Set([
  'Quality',
  'Armour',
  'Evasion Rating',
  'Energy Shield',
  'Block chance',
  'Physical Damage',
  'Elemental Damage',
  'Chaos Damage',
  'Critical Hit Chance',
  'Attacks per Second',
  'Weapon Range',
  'Spirit',
  'Item Level',
  'Sockets',
]);

/**
 * Convierte texto crudo de un ítem (copiado del juego con Ctrl+C o exportado del XML de PoB2)
 * en una `FichaItem` lista para pintar con `fichaItemHtml`.
 */
export function textoAFichaItem(
  texto: string,
  fallback?: { nombre?: string; base?: string; rareza?: string },
): FichaItem {
  const limpio = texto.replace(/\r\n/g, '\n').trim();
  const lineas = limpio.split('\n').map((l) => l.trim());

  let rareza = fallback?.rareza ?? 'NORMAL';
  const cabecera: string[] = [];
  const propiedades: Array<{ etiqueta: string; valor: string }> = [];
  const requisitosPartes: string[] = [];
  const mods: string[] = [];
  const tipos: string[] = [];
  let nImplicitos = 0;
  let corrupto = false;

  const tieneSeparadores = lineas.some((l) => l.startsWith('--------'));

  const limpiarMod = (l: string): { texto: string; tipo: string } => {
    let tipo = '';
    if (/\{fractured\}|\(fractured\)/i.test(l)) tipo = 'fractured';
    else if (/\{desecrated\}|\(desecrated\)/i.test(l)) tipo = 'desecrated';
    else if (/\{rune\}|\(rune\)/i.test(l)) tipo = 'rune';
    else if (/\{enchant\}|\(enchant\)/i.test(l)) tipo = 'enchant';
    else if (/\{crafted\}|\(crafted\)/i.test(l)) tipo = 'crafted';
    else if (/\(implicit\)/i.test(l)) tipo = 'implicit';
    const txt = l
      .replace(/^(\{[^}]+\})+/g, '')
      .replace(/\s*\((?:implicit|enchant|rune|crafted|fractured|desecrated|augmented)\)\s*$/gi, '')
      .trim();
    return { texto: txt, tipo };
  };

  if (tieneSeparadores) {
    // Formato portapapeles del juego (bloques separados por --------)
    const bloques: string[][] = [];
    let actual: string[] = [];
    for (const l of lineas) {
      if (l.startsWith('--------')) {
        if (actual.length) bloques.push(actual);
        actual = [];
      } else if (l) {
        actual.push(l);
      }
    }
    if (actual.length) bloques.push(actual);

    const b0 = bloques[0] ?? [];
    for (const l of b0) {
      if (/^Item Class:/i.test(l)) continue;
      if (/^Rarity:/i.test(l)) {
        rareza = l.slice('Rarity:'.length).trim().toUpperCase();
      } else {
        cabecera.push(l);
      }
    }

    const implicitos: Array<{ texto: string; tipo: string }> = [];
    const explicitos: Array<{ texto: string; tipo: string }> = [];
    for (let i = 1; i < bloques.length; i++) {
      const bl = bloques[i];
      if (bl.length === 1 && /^Corrupted$/i.test(bl[0])) {
        corrupto = true;
        continue;
      }
      if (bl[0] === 'Requirements:') {
        for (const r of bl.slice(1)) {
          const m = r.match(/^([^:]+):\s*(.+)$/);
          if (m) requisitosPartes.push(`${m[1].trim()} ${m[2].trim()}`);
          else requisitosPartes.push(r);
        }
        continue;
      }
      if (bl.every((l) => /^[^:]+:\s*.+$/.test(l) && PROPS_CONOCIDAS.has(l.split(':')[0].trim()))) {
        for (const p of bl) {
          const idx = p.indexOf(':');
          propiedades.push({ etiqueta: p.slice(0, idx).trim(), valor: p.slice(idx + 1).trim() });
        }
        continue;
      }
      if (bl.length === 1 && /^Note:/i.test(bl[0])) continue;
      // Bloque de mods (implícitos/encantamientos/runas vs explícitos)
      for (const l of bl) {
        if (/^Corrupted$/i.test(l)) {
          corrupto = true;
          continue;
        }
        const m = limpiarMod(l);
        if (!m.texto) continue;
        if (m.tipo === 'implicit' || m.tipo === 'enchant' || m.tipo === 'rune') {
          implicitos.push(m);
        } else {
          explicitos.push(m);
        }
      }
    }
    nImplicitos = implicitos.length;
    for (const m of [...implicitos, ...explicitos]) {
      mods.push(m.texto);
      tipos.push(m.tipo);
    }
  } else {
    // Formato PoB2 XML (`Rarity: ...`, `Implicits: N`, mods con `{tags}`)
    let enMods = false;
    let implicitosPendientes = 0;
    for (const l of lineas) {
      if (!l) continue;
      if (!enMods) {
        if (/^Rarity:/i.test(l)) {
          rareza = l.slice('Rarity:'.length).trim().toUpperCase();
          continue;
        }
        if (/^(Unique ID|Radius|Limited to|Variant|Selected Variant|Has Alt Variant|Crafted|Prefix|Suffix|League|Catalyst|CatalystQuality):/i.test(l)) {
          continue;
        }
        if (/^Implicits:\s*(\d+)/i.test(l)) {
          implicitosPendientes = Number(l.match(/^Implicits:\s*(\d+)/i)?.[1] ?? 0);
          nImplicitos = implicitosPendientes;
          enMods = true;
          continue;
        }
        if (/^LevelReq:\s*(\d+)/i.test(l)) {
          requisitosPartes.push(`Level ${l.match(/^LevelReq:\s*(\d+)/i)?.[1]}`);
          continue;
        }
        const propMatch = l.match(/^([^:]+):\s*(.+)$/);
        if (propMatch && PROPS_CONOCIDAS.has(propMatch[1].trim())) {
          propiedades.push({ etiqueta: propMatch[1].trim(), valor: propMatch[2].trim() });
          continue;
        }
        if (cabecera.length < 2 && !propMatch) {
          cabecera.push(l);
        }
      } else {
        if (/^Corrupted$/i.test(l)) {
          corrupto = true;
          continue;
        }
        const m = limpiarMod(l);
        if (!m.texto) continue;
        if (implicitosPendientes > 0) {
          implicitosPendientes--;
          mods.push(m.texto);
          tipos.push(m.tipo || 'implicit');
        } else {
          mods.push(m.texto);
          tipos.push(m.tipo);
        }
      }
    }
  }

  const nombre = cabecera[0] || fallback?.nombre || fallback?.base || '';
  const base = cabecera[1] || fallback?.base || nombre;
  return {
    nombre,
    base,
    rareza,
    propiedades: propiedades.length ? propiedades : undefined,
    requisitos: requisitosPartes.length ? requisitosPartes.join(', ') : undefined,
    mods: mods.length ? mods : undefined,
    implicitos: nImplicitos || undefined,
    tipos: tipos.length ? tipos : undefined,
    corrupto: corrupto || undefined,
  };
}
