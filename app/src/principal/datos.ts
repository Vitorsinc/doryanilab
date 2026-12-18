// Capa de datos reales para la ventana principal (Tauri):
// escucha "item-copiado", parsea y valora con poe.ninja, mantiene el historial en localStorage
// y obtiene las divisas reales de la liga configurada en el overlay.
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { formatearCambio } from '../grafico';
import { cargarIconos, type IconoDivisa, iconosCargados, urlIconoSegura } from '../iconos';
import { type Item, type Mod, parsearItem, type Rareza } from '../item';
import { Ninja, redondear } from '../ninja';
import { type Valoracion, valorar } from '../precio';
import { leerPropiedades, type Propiedades } from '../propiedades';
import { peticion } from '../red';
import {
  actualizarIconoHistorial,
  actualizarPrecioHistorial,
  anadirAlHistorial,
  cargarHistorial,
  type EntradaHistorial,
  formatearHora,
  guardarHistorial,
} from './historial';

export const esTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export type RarezaCss = 'normal' | 'magic' | 'rare' | 'unique' | 'currency' | 'gem';

export interface ModVista {
  text: string;
  tier?: number;
  kind: 'P' | 'S' | 'I' | 'U' | 'E';
}

export type TipoLineaPropiedad = 'normal' | 'mod' | 'secundario' | 'separador';

export interface LineaPropiedad {
  etiqueta: string;
  valor: string;
  tipo: TipoLineaPropiedad;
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

export interface CallbacksPrincipal {
  alCambiarItem: (item: ItemVistaReal | null) => void;
  alCambiarHistorial: (lista: EntradaHistorial[]) => void;
  alCambiarDivisas: (tasas: TasasDivisasReales) => void;
  alCambiarLiga: (liga: string) => void;
}

export interface ControladorPrincipal {
  obtenerHistorial: () => EntradaHistorial[];
  seleccionarEntradaHistorial: (indice: number) => void;
  revalorarActual: () => Promise<void>;
  abrirUrl: (url: string) => void;
  obtenerIcono: (item: Pick<Item, 'rareza' | 'nombre' | 'base'> & { icono?: string }) => string | undefined;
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
  Magic: 'Mágico',
  Rare: 'Raro',
  Unique: 'Único',
  Currency: 'Divisa',
  Gem: 'Gema',
  Otra: 'Objeto',
};

export function rarezaACss(r: Rareza): RarezaCss {
  return RAREZA_CSS[r] ?? 'normal';
}

/** Lee la liga guardada por el overlay en localStorage ("ajustes"). */
export function leerLigaOverlay(): string {
  try {
    const raw = localStorage.getItem('ajustes');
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

function formatearDecimal2(n: number): string {
  return n.toFixed(2);
}

function esAumentado(texto: string | undefined, patron: RegExp): boolean {
  return Boolean(texto && patron.test(texto));
}

/**
 * Convierte `Propiedades` (de `leerPropiedades`) en líneas centradas estilo tooltip de PoE2
 * (etiquetas en inglés como en el juego) con separadores de rareza solo entre bloques presentes.
 * Si se pasa `texto`, detecta líneas con `(augmented)` para marcarlas como `mod` (#8888FF).
 */
export function formatearPropiedades(prop: Propiedades, texto?: string): LineaPropiedad[] {
  const grupoCabecera: LineaPropiedad[] = [];
  if (prop.rareza) {
    grupoCabecera.push({ etiqueta: 'Item Rarity', valor: prop.rareza, tipo: 'normal' });
  }
  if (prop.nivelItem !== undefined) {
    grupoCabecera.push({ etiqueta: 'Item Level', valor: String(prop.nivelItem), tipo: 'normal' });
  }
  if (prop.nivelRequerido !== undefined) {
    grupoCabecera.push({ etiqueta: 'Requires Level', valor: String(prop.nivelRequerido), tipo: 'normal' });
  }

  const grupoRunas: LineaPropiedad[] = [];
  if (prop.huecosRuna !== undefined && prop.huecosRuna > 0) {
    grupoRunas.push({ etiqueta: 'Rune Sockets', valor: String(prop.huecosRuna), tipo: 'normal' });
  }

  const grupoStats: LineaPropiedad[] = [];
  if (prop.calidad !== undefined && prop.calidad > 0) {
    grupoStats.push({ etiqueta: 'Quality', valor: `+${prop.calidad}%`, tipo: 'mod' });
  }

  if (prop.arma) {
    const { arma } = prop;
    if (arma.dps > 0) {
      grupoStats.push({ etiqueta: 'DPS', valor: formatearDecimal2(arma.dps), tipo: 'mod' });
    }
    if (arma.dpsFisico > 0) {
      grupoStats.push({ etiqueta: 'Physical DPS', valor: formatearDecimal2(arma.dpsFisico), tipo: 'mod' });
    }
    if (arma.dpsElemental > 0) {
      grupoStats.push({ etiqueta: 'Elemental DPS', valor: formatearDecimal2(arma.dpsElemental), tipo: 'mod' });
    }
    if (arma.dpsCaos > 0) {
      grupoStats.push({ etiqueta: 'Chaos DPS', valor: formatearDecimal2(arma.dpsCaos), tipo: 'mod' });
    }
    if ((prop.calidad ?? 0) < 20 && arma.dpsQ20 !== undefined && arma.dpsQ20 > 0) {
      grupoStats.push({ etiqueta: 'DPS a Q20', valor: formatearDecimal2(arma.dpsQ20), tipo: 'secundario' });
    }
    if (arma.critico !== undefined) {
      const tipoCrit: TipoLineaPropiedad = esAumentado(texto, /^\s*Critical (?:Hit|Strike) Chance:[^\r\n]*\(augmented\)/im)
        ? 'mod'
        : 'normal';
      grupoStats.push({ etiqueta: 'Critical Hit Chance', valor: `${formatearDecimal2(arma.critico)}%`, tipo: tipoCrit });
    }
    if (arma.ataquesPorSegundo !== undefined) {
      const tipoAps: TipoLineaPropiedad = esAumentado(texto, /^\s*Attacks per Second:[^\r\n]*\(augmented\)/im)
        ? 'mod'
        : 'normal';
      grupoStats.push({ etiqueta: 'Attacks per Second', valor: formatearDecimal2(arma.ataquesPorSegundo), tipo: tipoAps });
    }
    if (arma.recarga !== undefined) {
      const tipoRec: TipoLineaPropiedad = esAumentado(texto, /^\s*Reload Time:[^\r\n]*\(augmented\)/im)
        ? 'mod'
        : 'normal';
      grupoStats.push({ etiqueta: 'Reload Time', valor: `${formatearDecimal2(arma.recarga)}s`, tipo: tipoRec });
    }
  }

  if (prop.armadura !== undefined) {
    const tipoArm: TipoLineaPropiedad = esAumentado(texto, /^\s*Armour:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Armour', valor: String(prop.armadura), tipo: tipoArm });
  }
  if (prop.evasion !== undefined) {
    const tipoEva: TipoLineaPropiedad = esAumentado(texto, /^\s*Evasion Rating:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Evasion Rating', valor: String(prop.evasion), tipo: tipoEva });
  }
  if (prop.escudoEnergia !== undefined) {
    const tipoEs: TipoLineaPropiedad = esAumentado(texto, /^\s*Energy Shield:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Energy Shield', valor: String(prop.escudoEnergia), tipo: tipoEs });
  }
  if (prop.bloqueo !== undefined) {
    const tipoBloq: TipoLineaPropiedad = esAumentado(texto, /^\s*Block Chance:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Block chance', valor: `${prop.bloqueo}%`, tipo: tipoBloq });
  }
  if (prop.espiritu !== undefined) {
    const tipoEsp: TipoLineaPropiedad = esAumentado(texto, /^\s*Spirit:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Spirit', valor: String(prop.espiritu), tipo: tipoEsp });
  }

  const grupos = [grupoCabecera, grupoRunas, grupoStats].filter((g) => g.length > 0);
  const lineas: LineaPropiedad[] = [];
  for (let i = 0; i < grupos.length; i++) {
    if (i > 0) lineas.push({ etiqueta: '', valor: '', tipo: 'separador' });
    lineas.push(...grupos[i]);
  }
  return lineas;
}

export function construirItemVista(
  item: Item,
  hora: string,
  estadoPrecio: ItemVistaReal['estadoPrecio'],
  precioTexto: string,
  precioDetalle: string,
  extra: Partial<Pick<ItemVistaReal, 'precioTotal' | 'enlaceNinja' | 'variantes' | 'confianza' | 'confCls' | 'iconoUrl'>> & {
    ambientacionNinja?: string;
  } = {},
): ItemVistaReal {
  const props: string[] = [];
  const cabecera = [RAREZA_ES[item.rareza], item.clase].filter(Boolean).join(' · ');
  if (cabecera) props.push(cabecera);
  const detalles: string[] = [];
  if (item.nivelItem !== undefined) detalles.push(`Nivel de objeto: ${item.nivelItem}`);
  if (item.cantidad !== undefined && item.cantidad > 1) detalles.push(`Cantidad: ${item.cantidad.toLocaleString('es-ES')}`);
  if (item.corrupto) detalles.push('Corrupto');
  if (item.sinIdentificar) detalles.push('Sin identificar');
  if (detalles.length) props.push(detalles.join(' · '));

  const propiedades = leerPropiedades(item.texto);
  const lineasPropiedades = formatearPropiedades(propiedades, item.texto);
  const { ambientacion, mods: modsReales } = extraerAmbientacion(item, extra.ambientacionNinja);
  const implicitos: string[] = [];
  const mods: ModVista[] = [];
  for (const m of modsReales) {
    if (m.tipo === 'implicit' || m.tipo === 'enchant' || m.tipo === 'rune') {
      implicitos.push(m.texto);
    } else {
      const kind: ModVista['kind'] =
        m.afijo === 'prefix' ? 'P' : m.afijo === 'suffix' ? 'S' : item.rareza === 'Unique' ? 'U' : 'E';
      mods.push({ text: m.texto, tier: m.tier, kind });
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
  const fmt = (val: number) => ninja.divisas.formatear(val);
  switch (v.tipo) {
    case 'exchange': {
      const precio = fmt(v.precio.valor);
      return {
        estadoPrecio: 'listo',
        precioTexto: precio,
        precioDetalle: `${v.precio.tipo} · poe.ninja`,
        precioGuardar: precio,
        precioTotal: v.total && item.cantidad ? `Pila de ${item.cantidad.toLocaleString('es-ES')}: ${fmt(v.total)}` : undefined,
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
        precioDetalle: `${principal.variante ?? 'variante más habitual'} · ${principal.ofertas ?? '?'} ofertas · poe.ninja`,
        precioGuardar: precio,
        enlaceNinja: principal.enlace,
        variantes: otras.slice(0, 4).map((o) => ({
          etiqueta: o.variante ?? o.base ?? 'Otra variante',
          precio: fmt(o.valor),
        })),
        confianza: 'poe.ninja',
        confCls: 'tag tag-good',
      };
    }
    case 'trade': {
      const texto = item.rareza === 'Rare'
        ? 'Precio del raro: usa Buscar en el trade del overlay'
        : 'Precio en el trade: usa Buscar en el trade del overlay';
      return {
        estadoPrecio: 'trade-raro',
        precioTexto: texto,
        precioDetalle: 'La búsqueda en el trade oficial está disponible desde el overlay.',
        confianza: 'Trade oficial',
        confCls: 'tag tag-warn',
      };
    }
    case 'sin-precio':
      return {
        estadoPrecio: 'sin-precio',
        precioTexto: 'Sin precio',
        precioDetalle: v.motivo,
        confianza: 'Sin datos',
        confCls: 'tag',
      };
  }
}

function extraerCambio(ninja: Ninja, nombre: string): { delta: string; dir: 'good' | 'bad' | 'muted' } {
  const serie = ninja.buscarExchange(nombre)?.serie;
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
    const c = extraerCambio(ninja, 'Exalted Orb');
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
    const c = extraerCambio(ninja, 'Chaos Orb');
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
    const c = extraerCambio(ninja, 'Mirror of Kalandra');
    filas.push({
      from: 'Mirror of Kalandra',
      to: 'Divine Orb',
      label: `1 mirror = ${redondear(mirror.valor)} div`,
      sub: 'Referencia liga',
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
  let ninja: Ninja | undefined;
  let historial = cargarHistorial();
  let itemActual: { item: Item; hora: string } | null = null;
  let secuencia = 0;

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
    }
    if (!ninja || ninja.liga !== liga) {
      ninja = new Ninja(peticion, liga);
    }
    return ninja;
  }

  async function refrescarDivisas(): Promise<void> {
    try {
      const n = await asegurarNinja();
      await n.cargarDivisas();
      cb.alCambiarDivisas(construirTasasDivisas(n));
      if (historial.length > 0) cb.alCambiarHistorial(historial);
    } catch (e) {
      console.warn('No se pudieron cargar las divisas de poe.ninja:', e);
    }
  }

  async function valorarYNotificar(item: Item, hora: string): Promise<void> {
    const mio = ++secuencia;
    itemActual = { item, hora };
    const iconoInicial = resolverIconoItem(item, ninja, iconosCargados());
    cb.alCambiarItem(
      construirItemVista(item, hora, 'cargando', 'Buscando precio…', 'Consultando poe.ninja…', {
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
        historial = actualizarPrecioHistorial(historial, item.texto, r.precioGuardar);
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
        construirItemVista(item, hora, 'error', 'Error al valorar', String(e), {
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
    void valorarYNotificar(item, hora);
  }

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
          construirItemVista(item, entrada.hora, 'listo', entrada.precio ?? '—', 'Último precio guardado en el historial · poe.ninja', {
            confianza: 'Historial',
            confCls: 'tag tag-good',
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
    const iconoUrl = resolverIconoItem(item, ninja, iconosCargados()) ?? entrada.icono;
    const ambNinja = ninja?.ambientacion(item);
    if (entrada.precio) {
      cb.alCambiarItem(
        construirItemVista(item, entrada.hora, 'listo', entrada.precio, 'Último precio guardado en el historial · poe.ninja', {
          confianza: 'Historial',
          confCls: 'tag tag-good',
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
          'Precio del raro: usa Buscar en el trade del overlay',
          'La búsqueda en el trade oficial está disponible desde el overlay.',
          { confianza: 'Trade oficial', confCls: 'tag tag-warn', iconoUrl },
        ),
      );
    } else {
      void valorarYNotificar(item, entrada.hora);
    }
  }

  // Emitir estado inicial (liga, historial y último item si existe).
  if (liga) cb.alCambiarLiga(liga);
  cb.alCambiarHistorial(historial);
  if (historial.length > 0) {
    seleccionarEntradaHistorial(0);
  } else {
    cb.alCambiarItem(null);
  }

  // Escuchar cambios de ajustes del overlay en otra ventana (mismo origen localStorage).
  window.addEventListener('storage', (ev) => {
    if (ev.key !== 'ajustes') return;
    const nuevaLiga = leerLigaOverlay();
    if (nuevaLiga && nuevaLiga !== liga) {
      liga = nuevaLiga;
      ninja = undefined;
      cb.alCambiarLiga(liga);
      void refrescarDivisas();
    }
  });

  // Escuchar items copiados emitidos por el núcleo Rust.
  await listen<{ texto: string; origen: string }>('item-copiado', (ev) => {
    procesarItemCopiado(ev.payload.texto);
  });

  // Cargar divisas reales e iconos estáticos de divisas en segundo plano.
  void refrescarDivisas();
  void cargarIconos(peticion);

  return {
    obtenerHistorial: () => historial,
    seleccionarEntradaHistorial,
    revalorarActual: async () => {
      if (itemActual) {
        await valorarYNotificar(itemActual.item, itemActual.hora);
      }
    },
    abrirUrl: abrirUrlExterna,
    obtenerIcono: (item) => resolverIconoItem(item, ninja, iconosCargados()) ?? item.icono,
  };
}
