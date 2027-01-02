// Lógica y persistencia de Loadouts, Carrito de mejoras e Inventario propio para la vista Personaje.
import { tx } from '../i18n';
import type { StatsPersonaje } from './personaje-vista';

export interface OpcionSetPob {
  id: number;
  nombre: string;
}

export interface DatosLoadoutsPob {
  itemSets: OpcionSetPob[];
  skillSets: OpcionSetPob[];
  treeSpecs: OpcionSetPob[];
  activeItemSet: number;
  activeSkillSet: number;
  activeSpec: number;
}

export interface LoadoutPreset {
  id: string;
  nombre: string;
  itemSet?: number;
  skillSet?: number;
  treeSpec?: number;
}

export interface ItemInventario {
  id: string;
  nombre: string;
  base: string;
  rareza: string;
  tipo?: string;
  hueco?: string;
  huecos?: string[];
  texto: string;
  origen?: 'pob' | 'usuario';
}

export interface ItemCarrito {
  hueco: string;
  nombre: string;
  base?: string;
  rareza?: string;
  texto: string;
  precio?: number;
  divisa?: string;
  urlTrade?: string;
  origen: 'trade' | 'inventario' | 'guia';
}

export interface ResultadoConjuntoPob {
  base: StatsPersonaje;
  despues: StatsPersonaje;
  aplicados: number;
}

const CLAVE_LOADOUTS = 'onmypath.pjLoadouts';
const CLAVE_CARRITO = 'onmypath.pjCarrito';
const CLAVE_INVENTARIO = 'onmypath.pjInventario';

function claveBuild(build: string): string {
  return build.trim().toLowerCase();
}

function leerMapa<T>(clave: string): Record<string, T> {
  try {
    const raw = localStorage.getItem(clave);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function escribirMapa<T>(clave: string, mapa: Record<string, T>): void {
  try {
    localStorage.setItem(clave, JSON.stringify(mapa));
  } catch {
    // Ignorar errores de cuota de almacenamiento.
  }
}

// ---------- Loadouts ----------

export function cargarPresetsLoadout(build: string): LoadoutPreset[] {
  const k = claveBuild(build);
  if (!k) return [];
  const lista = leerMapa<LoadoutPreset[]>(CLAVE_LOADOUTS)[k];
  return Array.isArray(lista) ? lista : [];
}

export function guardarPresetsLoadout(build: string, presets: LoadoutPreset[]): void {
  const k = claveBuild(build);
  if (!k) return;
  const mapa = leerMapa<LoadoutPreset[]>(CLAVE_LOADOUTS);
  if (presets.length) mapa[k] = presets;
  else delete mapa[k];
  escribirMapa(CLAVE_LOADOUTS, mapa);
}

export function crearPresetLoadout(
  presets: readonly LoadoutPreset[],
  nombre: string,
  sel: { itemSet?: number; skillSet?: number; treeSpec?: number },
): LoadoutPreset[] {
  const limpio = nombre.trim().slice(0, 40);
  if (!limpio) return [...presets];
  const id = `lo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return [...presets, { id, nombre: limpio, ...sel }];
}

export function eliminarPresetLoadout(presets: readonly LoadoutPreset[], id: string): LoadoutPreset[] {
  if (presets.length <= 1) return [...presets];
  return presets.filter((p) => p.id !== id);
}

export function renombrarPresetLoadout(presets: readonly LoadoutPreset[], id: string, nombre: string): LoadoutPreset[] {
  const limpio = nombre.trim().slice(0, 40);
  if (!limpio) return [...presets];
  return presets.map((p) => (p.id === id ? { ...p, nombre: limpio } : p));
}

export function duplicarPresetLoadout(presets: readonly LoadoutPreset[], id: string): LoadoutPreset[] {
  const orig = presets.find((p) => p.id === id);
  if (!orig) return [...presets];
  const copiaId = `lo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const nombre = `${orig.nombre} (${tx('copia')})`.slice(0, 40);
  return [...presets, { ...orig, id: copiaId, nombre }];
}

export function actualizarPresetLoadout(
  presets: readonly LoadoutPreset[],
  id: string,
  cambios: Partial<Pick<LoadoutPreset, 'itemSet' | 'skillSet' | 'treeSpec'>>,
): LoadoutPreset[] {
  return presets.map((p) => (p.id === id ? { ...p, ...cambios } : p));
}

export function asegurarLoadoutsIniciales(
  presets: readonly LoadoutPreset[],
  lo: DatosLoadoutsPob,
): LoadoutPreset[] {
  if (presets.length > 0) return [...presets];
  return [
    {
      id: 'default',
      nombre: 'Default',
      itemSet: lo.activeItemSet,
      skillSet: lo.activeSkillSet,
      treeSpec: lo.activeSpec,
    },
  ];
}

// ---------- Carrito de mejoras ----------

export function cargarCarrito(build: string): ItemCarrito[] {
  const k = claveBuild(build);
  if (!k) return [];
  const lista = leerMapa<ItemCarrito[]>(CLAVE_CARRITO)[k];
  return Array.isArray(lista) ? lista : [];
}

export function guardarCarrito(build: string, items: ItemCarrito[]): void {
  const k = claveBuild(build);
  if (!k) return;
  const mapa = leerMapa<ItemCarrito[]>(CLAVE_CARRITO);
  if (items.length) mapa[k] = items;
  else delete mapa[k];
  escribirMapa(CLAVE_CARRITO, mapa);
}

export function agregarAlCarrito(items: readonly ItemCarrito[], nuevo: ItemCarrito): ItemCarrito[] {
  const sinHueco = items.filter((i) => i.hueco !== nuevo.hueco);
  return [...sinHueco, nuevo];
}

export function quitarDelCarrito(items: readonly ItemCarrito[], hueco: string): ItemCarrito[] {
  return items.filter((i) => i.hueco !== hueco);
}

export function resumenCosteCarrito(items: readonly ItemCarrito[]): Array<{ divisa: string; total: number }> {
  const totales = new Map<string, number>();
  for (const it of items) {
    if (typeof it.precio === 'number' && Number.isFinite(it.precio) && it.precio > 0 && it.divisa) {
      totales.set(it.divisa, (totales.get(it.divisa) ?? 0) + it.precio);
    }
  }
  return [...totales.entries()].map(([divisa, total]) => ({ divisa, total }));
}

export function alertasConjunto(r: ResultadoConjuntoPob): string[] {
  const alertas: string[] = [];
  const d = r.despues;
  const b = r.base;
  const res: Array<[string, number | undefined, number | undefined, number | undefined]> = [
    [tx('Fuego'), d.FireResist, d.FireResistMax ?? 75, b.FireResist],
    [tx('Frío'), d.ColdResist, d.ColdResistMax ?? 75, b.ColdResist],
    [tx('Rayo'), d.LightningResist, d.LightningResistMax ?? 75, b.LightningResist],
  ];
  for (const [nombre, valor, max, antes] of res) {
    if (valor !== undefined && max !== undefined && valor < max && (antes === undefined || valor < antes)) {
      alertas.push(tx`Res. ${nombre} baja a ${Math.round(valor)}%`);
    }
  }
  const attrs: Array<[string, number | undefined, number | undefined]> = [
    ['Str', d.Str, d.ReqStr],
    ['Dex', d.Dex, d.ReqDex],
    ['Int', d.Int, d.ReqInt],
  ];
  for (const [nombre, val, req] of attrs) {
    if (val !== undefined && req !== undefined && val < req) {
      alertas.push(tx`Falta ${nombre} (${Math.round(val)}/${Math.round(req)})`);
    }
  }
  if (d.SpiritUnreserved !== undefined && d.SpiritUnreserved < 0) {
    alertas.push(tx`Espíritu insuficiente (${Math.round(d.SpiritUnreserved)})`);
  }
  return alertas;
}

// ---------- Inventario propio ----------

export function cargarInventarioUsuario(build: string): ItemInventario[] {
  const k = claveBuild(build);
  if (!k) return [];
  const lista = leerMapa<ItemInventario[]>(CLAVE_INVENTARIO)[k];
  return Array.isArray(lista) ? lista : [];
}

export function guardarInventarioUsuario(build: string, items: ItemInventario[]): void {
  const k = claveBuild(build);
  if (!k) return;
  const mapa = leerMapa<ItemInventario[]>(CLAVE_INVENTARIO);
  if (items.length) mapa[k] = items;
  else delete mapa[k];
  escribirMapa(CLAVE_INVENTARIO, mapa);
}

export function parsearTextoItemInventario(texto: string, hueco?: string): ItemInventario | null {
  const limpio = texto.replace(/\r\n/g, '\n').trim();
  if (!limpio) return null;
  const lineas = limpio.split('\n').map((l) => l.trim()).filter(Boolean);
  let rareza = 'NORMAL';
  let tipo = '';
  const cuerpo: string[] = [];
  for (const l of lineas) {
    if (l.startsWith('--------')) break;
    if (l.startsWith('Item Class:')) {
      tipo = l.slice('Item Class:'.length).trim();
    } else if (l.startsWith('Rarity:')) {
      rareza = l.slice('Rarity:'.length).trim().toUpperCase();
    } else {
      cuerpo.push(l);
    }
  }
  if (!cuerpo.length) return null;
  const nombre = cuerpo[0];
  const base = cuerpo.length > 1 ? cuerpo[1] : cuerpo[0];
  return {
    id: `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    nombre,
    base,
    rareza,
    tipo: tipo || undefined,
    hueco,
    texto: limpio,
    origen: 'usuario',
  };
}

export function agregarAlInventario(items: readonly ItemInventario[], nuevo: ItemInventario): ItemInventario[] {
  if (items.some((i) => i.texto === nuevo.texto)) return [...items];
  return [nuevo, ...items];
}

export function eliminarDelInventario(items: readonly ItemInventario[], id: string): ItemInventario[] {
  return items.filter((i) => i.id !== id);
}

export function combinarInventario(
  usuario: readonly ItemInventario[],
  buildItems: readonly ItemInventario[] | undefined,
): ItemInventario[] {
  const vistos = new Set<string>();
  const out: ItemInventario[] = [];
  for (const it of usuario) {
    if (!vistos.has(it.texto)) {
      vistos.add(it.texto);
      out.push({ ...it, origen: 'usuario' });
    }
  }
  for (const it of buildItems ?? []) {
    if (!vistos.has(it.texto)) {
      vistos.add(it.texto);
      out.push({ ...it, origen: 'pob' });
    }
  }
  return out;
}

