// Equipo guardado a mano («Lo llevo puesto») y comparación básica sin Path of Building 2: diferencias de
// propiedades del item (DPS del arma, defensas) y de sus mods. No calcula el DPS ni las defensas del personaje.
import { tx } from './i18n';
import { contarImplicitos, parsearItem, type Item } from './item';
import {
  esEquipableParaPob,
  lineaPerdidaHtml,
  marcaPropiedad,
  marcasContraItem,
  modsPerdidos,
  perdidosPlegadosHtml,
  propiedadesPerdidas,
  todosLosPerdidos,
  traducirHueco,
  type LineaMejora,
  type ResumenHuecoMejora,
  type VeredictoMejora,
} from './mejora';
import { claseMod, claseTipo, type TipoMod, tipoVisible } from './mods-tipo';
import { MARCA_CODIGO } from './pob-codigo';
import { formatearPropiedades, type LineaPropiedad, leerPropiedades, type Propiedades } from './propiedades';

export const CLAVE_EQUIPADO = 'onmypath.equipado';
const EVENTO = 'onmypath:equipado';

/** Hueco (nombre interno de PoB2: «Ring 1», «Weapon 1»…) → texto copiado del juego. */
export type Equipado = Record<string, string>;

const HUECOS_POR_CLASE: ReadonlyArray<[RegExp, string[]]> = [
  [/^Rings$/i, ['Ring 1', 'Ring 2']],
  [/^Amulets$/i, ['Amulet']],
  [/^Belts$/i, ['Belt']],
  [/^Helmets$/i, ['Helmet']],
  [/^Body Armours$/i, ['Body Armour']],
  [/^Gloves$/i, ['Gloves']],
  [/^Boots$/i, ['Boots']],
  [/^(Shields|Bucklers|Quivers|Foci)$/i, ['Weapon 2']],
  [/^(Two Hand .*|Quarterstaves|Staves|Warstaves|Bows|Crossbows|Talismans|Traps)$/i, ['Weapon 1']],
  [/^(One Hand .*|Daggers|Claws|Flails|Spears|Wands|Sceptres)$/i, ['Weapon 1', 'Weapon 2']],
  [/^Life Flasks$/i, ['Flask 1']],
  [/^Mana Flasks$/i, ['Flask 2']],
  [/^Charms$/i, ['Charm 1', 'Charm 2', 'Charm 3']],
];

/** Huecos donde puede ir el item. Vacío si no se equipa en un hueco fijo (joyas, divisas, mapas…). */
export function huecosPosibles(item: Pick<Item, 'idioma' | 'rareza' | 'clase' | 'sinIdentificar'> | null | undefined): string[] {
  if (!item || item.sinIdentificar || !esEquipableParaPob(item)) return [];
  return HUECOS_POR_CLASE.find(([re]) => re.test(item.clase.trim()))?.[1] ?? [];
}

/** Los mismos huecos en los otros sets de armas («Weapon 1» → «Weapon 1 Swap», «Weapon 1 Set 3»). */
const enOtrosSets = (huecos: readonly string[]): string[] =>
  ['Swap', 'Set 3'].flatMap((s) => huecos.filter((h) => h.startsWith('Weapon ')).map((h) => `${h} ${s}`));

/** Huecos que solo dan algunas pasivas: el tercer anillo (Ritualist) y otra arma a dos manos (Giant's Blood). */
const HUECOS_DE_PASIVAS: ReadonlyArray<[RegExp, string]> = [
  [/^Rings$/i, 'Ring 3'],
  [/^Two Hand (Axes|Maces|Swords)$/i, 'Weapon 2'],
];

/** Huecos con los que se compara el item: los suyos, los que dan las pasivas y, si es de arma, los de los tres sets. */
export function huecosComparables(item: Parameters<typeof huecosPosibles>[0]): string[] {
  const propios = huecosPosibles(item);
  if (!item || !propios.length) return [];
  const huecos = [...propios, ...HUECOS_DE_PASIVAS.filter(([re]) => re.test(item.clase.trim())).map(([, h]) => h)];
  return [...huecos, ...enOtrosSets(huecos)];
}

export function leerEquipado(almacen: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Equipado {
  try {
    const o = JSON.parse(almacen?.getItem(CLAVE_EQUIPADO) ?? '{}') as unknown;
    if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
    return Object.fromEntries(Object.entries(o).filter((e): e is [string, string] => typeof e[1] === 'string'));
  } catch {
    return {};
  }
}

/** Guarda (o quita, con `texto` null) la pieza de un hueco y avisa a esta ventana; la otra recibe «storage». */
export function guardarPieza(hueco: string, texto: string | null): void {
  const eq = leerEquipado();
  if (texto === null) delete eq[hueco];
  else eq[hueco] = texto;
  localStorage.setItem(CLAVE_EQUIPADO, JSON.stringify(eq));
  window.dispatchEvent(new Event(EVENTO));
}

/** Sustituye todo el equipo guardado (al pegar un código de PoB2) y avisa igual que `guardarPieza`. */
export function guardarEquipado(equipado: Equipado): void {
  localStorage.setItem(CLAVE_EQUIPADO, JSON.stringify(equipado));
  window.dispatchEvent(new Event(EVENTO));
}

/**
 * Hueco de una pieza copiada desde los huecos de equipo del inventario, según el lado en que estaba el ratón.
 * En charms no se puede saber cuál de los tres es: se deja a mano.
 */
export function huecoPorLado(item: Parameters<typeof huecosPosibles>[0], lado: 'izq' | 'der' | null | undefined): string | undefined {
  if (!lado) return undefined;
  const huecos = huecosPosibles(item);
  if (huecos.length === 1) return huecos[0];
  return huecos.length === 2 ? huecos[lado === 'izq' ? 0 : 1] : undefined;
}

/**
 * Set de armas de una pieza copiada desde el equipo. El inventario enseña un solo set y no se sabe cuál: es el que ya
 * tenga esa pieza o, si no, el que lleve una de su clase. Si ninguno la lleva, el primero.
 */
export function huecoEnSuSet(item: Pick<Item, 'texto' | 'clase'>, hueco: string, equipado: Equipado): string {
  const candidatos = [hueco, ...enOtrosSets([hueco])];
  return candidatos.find((h) => equipado[h] === item.texto)
    ?? candidatos.find((h) => equipado[h] && parsearItem(equipado[h])?.clase === item.clase)
    ?? hueco;
}

/** Si el item se copió desde los huecos de equipo, se guarda solo como lo que llevas puesto. */
export function guardarSiPuesta(item: Item | null, lado: 'izq' | 'der' | null | undefined): void {
  const lugar = huecoPorLado(item, lado);
  if (!item || !lugar) return;
  const equipado = leerEquipado();
  const hueco = huecoEnSuSet(item, lugar, equipado);
  if (equipado[hueco] !== item.texto) guardarPieza(hueco, item.texto);
}

export function alCambiarEquipado(fn: () => void): void {
  window.addEventListener(EVENTO, fn);
  window.addEventListener('storage', (ev) => { if (ev.key === CLAVE_EQUIPADO) fn(); });
}

export function nombrePieza(texto: string): string {
  const it = parsearItem(texto);
  if (!it) return 'Item';
  return it.base && it.base !== it.nombre ? `${it.nombre}, ${it.base}` : it.nombre;
}

const PROPIEDADES: ReadonlyArray<{ id: string; etiqueta: string; valor: (p: Propiedades) => number | undefined; unidad?: '%' }> = [
  { id: 'dps', etiqueta: tx('DPS del arma'), valor: (p) => p.arma?.dps },
  { id: 'dpsFisico', etiqueta: tx('DPS físico'), valor: (p) => p.arma?.dpsFisico },
  { id: 'dpsElemental', etiqueta: tx('DPS elemental'), valor: (p) => p.arma?.dpsElemental },
  { id: 'critico', etiqueta: tx('Prob. de crítico'), valor: (p) => p.arma?.critico, unidad: '%' },
  { id: 'aps', etiqueta: tx('Ataques por segundo'), valor: (p) => p.arma?.ataquesPorSegundo },
  { id: 'armadura', etiqueta: tx('Armadura'), valor: (p) => p.armadura },
  { id: 'evasion', etiqueta: tx('Evasión'), valor: (p) => p.evasion },
  { id: 'escudo', etiqueta: tx('Escudo de energía'), valor: (p) => p.escudoEnergia },
  { id: 'bloqueo', etiqueta: tx('Bloqueo'), valor: (p) => p.bloqueo, unidad: '%' },
  { id: 'espiritu', etiqueta: tx('Espíritu'), valor: (p) => p.espiritu },
];

/** Propiedades que un código de PoB2 no trae: en esas piezas no se comparan. */
const SIN_DATO_EN_CODIGO = new Set(['dps', 'dpsFisico', 'dpsElemental', 'critico', 'aps', 'bloqueo']);

function lineasPropiedades(nuevo: Propiedades, actual: Propiedades, deCodigo: boolean): LineaMejora[] {
  const lineas: LineaMejora[] = [];
  for (const def of PROPIEDADES) {
    if (deCodigo && SIN_DATO_EN_CODIGO.has(def.id)) continue;
    const antes = def.valor(actual) ?? 0;
    const despues = def.valor(nuevo) ?? 0;
    const delta = despues - antes;
    if (Math.abs(delta) < 0.005) continue;
    lineas.push({
      clave: `item:${def.id}`,
      etiqueta: def.etiqueta,
      antes,
      despues,
      delta,
      ...(def.unidad ? { unidad: def.unidad } : antes > 0 ? { porcentaje: (delta / antes) * 100 } : {}),
      sentido: delta > 0 ? 'mejor' : 'peor',
    });
  }
  return lineas;
}

/** Compara el item con las piezas guardadas en sus huecos. Vacío si no hay ninguna guardada. */
export function compararBasica(item: Item, equipado: Equipado): ResumenHuecoMejora[] {
  const mods = item.mods.map((m) => m.texto);
  return huecosComparables(item).flatMap((h): ResumenHuecoMejora[] => {
    const texto = equipado[h];
    const pieza = texto ? parsearItem(texto) : null;
    if (!pieza) return [];
    const modsPieza = pieza.mods.map((m) => m.texto);
    const [n, nPieza] = [contarImplicitos(item.mods), contarImplicitos(pieza.mods)];
    const marcas = marcasContraItem(mods, modsPieza, n, nPieza);
    const suben = modsPieza.length ? marcas.filter((m) => m.includes('"cmp-delta sube"')).length : mods.filter((m) => /\d/.test(m)).length;
    const bajan = marcas.filter((m) => m.includes('"cmp-delta baja"')).length
      + modsPerdidos(mods, { mods: modsPieza, nImplicitos: nPieza }, n).length;
    const lineas = lineasPropiedades(leerPropiedades(item.texto), leerPropiedades(texto), texto.endsWith(MARCA_CODIGO));
    const mejor = suben > 0 || lineas.some((l) => l.delta > 0);
    const peor = bajan > 0 || lineas.some((l) => l.delta < 0);
    const veredicto: VeredictoMejora = mejor && peor ? 'mixto' : mejor ? 'mejora' : peor ? 'empeora' : 'igual';
    return [{
      huecoOriginal: h,
      hueco: traducirHueco(h),
      actual: nombrePieza(texto),
      // Una pieza sin mods también cuenta: todo lo que tenga el item es ganancia (la línea vacía no empareja con nada).
      modsActual: modsPieza.length ? modsPieza : [''],
      nImplicitosActual: nPieza,
      propsActual: formatearPropiedades(leerPropiedades(texto)),
      lineas,
      veredicto,
      ...(pieza.clase === item.clase ? { mismoTipo: true } : {}),
      ...(item.rareza === 'Rare' && pieza.nombre === item.nombre ? { propio: true } : {}),
      basico: { suben, bajan, mismo: pieza.texto === item.texto },
    }];
  });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Etiqueta corta de la comparación básica: cuántos mods suben y bajan, sin dar un veredicto del personaje. */
export function etiquetaBasica(h: ResumenHuecoMejora): string {
  const b = h.basico;
  if (!b) return '';
  if (b.mismo) return tx('Equipado');
  if (!b.suben && !b.bajan) return tx('Mismos mods');
  return [b.suben ? `${b.suben} ${b.suben === 1 ? tx('sube') : tx('suben')}` : '', b.bajan ? `${b.bajan} ${b.bajan === 1 ? tx('baja') : tx('bajan')}` : '']
    .filter(Boolean).join(' · ');
}

/** Lo que se pierde de la pieza equipada, plegado. `soloMods`: entre las líneas no hay propiedades. */
function perdidosEquipadoHtml(filas: readonly string[], soloMods: boolean, recordar = true): string {
  const n = filas.length;
  if (!n) return '';
  return perdidosPlegadosHtml(soloMods ? tx`Pierdes de lo equipado: ${n} mod${n === 1 ? '' : 's'}` : tx`Pierdes de lo equipado: ${n}`, filas.join(''), '', recordar);
}

/** La lista que comparten todos los huecos, sin los `title` (nombran uno solo), o null si cambia de uno a otro. */
export function listaComun(listas: readonly string[]): string | null {
  if (listas.length < 2) return null;
  const [primera, ...otras] = listas.map((l) => l.replace(/ title="[^"]*"/g, ''));
  return primera && otras.every((l) => l === primera) ? primera : null;
}

/** Mods del item con su diferencia y, debajo y plegados, los que se perderían de la pieza guardada. */
export function modsComparadosHtml(item: Item, modsPieza: readonly string[], nPieza?: number): string {
  const mods = item.mods.map((m) => m.texto);
  const n = contarImplicitos(item.mods);
  const marcas = marcasContraItem(mods, modsPieza, n, nPieza);
  return mods.map((m, i) => `<div class="basica-mod${claseMod(item.mods[i])}">${esc(m)}${marcas[i]}</div>`).join('')
    + perdidosEquipadoHtml(modsPerdidos(mods, { mods: [...modsPieza], nImplicitos: nPieza }, n).map(lineaPerdidaHtml), true);
}

/** Propiedades y mods del item con su diferencia y, plegado, lo que se pierde de la pieza de ese hueco (Upgrade con PoB2). */
export function itemFrenteAEquipadoHtml(item: Item, h: ResumenHuecoMejora): string {
  const lineas = formatearPropiedades(leerPropiedades(item.texto), item.texto, { incluirRareza: false, incluirNiveles: false })
    .filter((l) => l.tipo !== 'separador');
  return frenteAEquipadoHtml(lineas, item.mods.map((m) => m.texto), contarImplicitos(item.mods), h, item.mods.map(tipoVisible));
}

export interface OpcionesSeleccionFrente {
  /** Devuelve true si esa propiedad se puede seleccionar para buscar en Trade. Sin ella, las filas no son clicables. */
  esPropSeleccionable?: (etiqueta: string) => boolean;
  /** Claves (`prop:...` / `mod:...`) desmarcadas por el usuario; todas las demás salen marcadas por defecto. */
  desmarcadas?: ReadonlySet<string>;
  /** Si es true, «Pierdes de lo equipado» empieza siempre cerrado y no comparte estado persistido con otras tarjetas. */
  perdidosCerrados?: boolean;
}

/** Lo mismo con las propiedades y los mods ya leídos; `n`: cuántos de los primeros no son explícitos. */
export function frenteAEquipadoHtml(
  lineas: readonly LineaPropiedad[], mods: readonly string[], n: number,
  h: Pick<ResumenHuecoMejora, 'hueco' | 'actual' | 'modsActual' | 'nImplicitosActual' | 'propsActual'>,
  tipos: readonly TipoMod[] = [],
  seleccion?: OpcionesSeleccionFrente,
): string {
  const ref = { hueco: h.hueco, actual: h.actual, mods: h.modsActual ?? [], nImplicitos: h.nImplicitosActual, propiedades: h.propsActual ?? [] };
  const propsPerdidas = h.actual ? propiedadesPerdidas(lineas, ref.propiedades).map((l) => `${l.etiqueta}: ${l.valor}`) : [];
  const perdidos = h.actual ? [...propsPerdidas, ...todosLosPerdidos(mods, ref, n)].map(lineaPerdidaHtml) : [];
  const marcas = marcasContraItem(mods, h.actual ? ref.mods : [], n, ref.nImplicitos);
  const tituloSel = (excluido: boolean) => esc(excluido
    ? tx('Pulsa para volver a incluir en la búsqueda en Trade')
    : tx('Pulsa para tachar y excluir de la búsqueda en Trade'));
  const props = lineas.map((l) => {
    const inner = `<span>${esc(l.etiqueta)}:</span> ${esc(l.valor)}${h.actual ? marcaPropiedad(l, ref) : ''}`;
    if (seleccion?.esPropSeleccionable?.(l.etiqueta)) {
      const clave = `prop:${l.etiqueta}:${l.valor}`;
      const excluido = Boolean(seleccion.desmarcadas?.has(clave));
      return `<div class="frente-prop guia-sel${excluido ? ' is-sin' : ''}" role="button" tabindex="0" data-guia-sel="${esc(clave)}" aria-pressed="${excluido}" title="${tituloSel(excluido)}">${inner}</div>`;
    }
    return `<div class="frente-prop">${inner}</div>`;
  }).join('');
  const filasMods = mods.map((m, i) => {
    const corte = i === n && n > 0 ? ' bm-pm-corte' : '';
    const inner = `${esc(m)}${marcas[i]}`;
    if (seleccion?.esPropSeleccionable) {
      const clave = `mod:${m.trim()}`;
      const excluido = Boolean(seleccion.desmarcadas?.has(clave));
      return `<div class="basica-mod${claseTipo(tipos[i])}${corte} guia-sel${excluido ? ' is-sin' : ''}" role="button" tabindex="0" data-guia-sel="${esc(clave)}" aria-pressed="${excluido}" title="${tituloSel(excluido)}">${inner}</div>`;
    }
    return `<div class="basica-mod${claseTipo(tipos[i])}${corte}">${inner}</div>`;
  }).join('');
  return `<div class="frente">${props}${filasMods}${perdidosEquipadoHtml(perdidos, !propsPerdidas.length, !seleccion?.perdidosCerrados)}</div>`;
}

/** Botones «Lo llevo puesto» (uno por hueco posible), marcando el hueco que ya tiene este item. */
export function botonesEquipar(item: Item, equipado: Equipado): string {
  const huecos = huecosComparables(item);
  if (!huecos.length) return '';
  const botones = huecos.map((h) => {
    const puesto = equipado[h] === item.texto;
    const texto = huecos.length === 1 ? (puesto ? tx('✓ Lo llevo puesto') : tx('Lo llevo puesto')) : `${puesto ? '✓ ' : ''}${traducirHueco(h)}`;
    const titulo = equipado[h] && !puesto ? tx`Sustituye a ${nombrePieza(equipado[h])}` : tx('Guardar como pieza equipada para comparar');
    return `<button type="button" data-equipar="${esc(h)}" title="${esc(titulo)}"${puesto ? ' disabled' : ''}>${esc(texto)}</button>`;
  }).join('');
  return `<div class="equipar">${huecos.length > 1 ? `<span class="equipar-etq">${tx`Lo llevo puesto en:`}</span>` : ''}${botones}</div>`;
}
