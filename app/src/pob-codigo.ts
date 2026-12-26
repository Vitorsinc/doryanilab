// Equipo de una build de PoB2 pegada como código (la lee y la guarda pob_codigo.rs): pasa sus piezas al texto que
// copiaría el juego, para usarlas como «Lo llevo puesto» en la comparación básica sin PoB2.
import type { Equipado } from './equipado';
import { claseDeBase, listarBasesIncluidas, type BasePob } from './bases';
import { subirValor } from './item';

export interface BuildPegada {
  nombre: string;
  ruta: string;
  xml: string;
  /** La build que estaba elegida antes de pegar esta. */
  anterior?: string | null;
}

/** Lo que se ha usado de un `.build` del planificador (`aplicarPlanificador` en trabajador.lua). */
export interface BuildPlanificador {
  nombre: string;
  ruta: string;
  resumen: {
    pasivas: number;
    skills: number;
    /** Pasivas o gemas que PoB2 no conoce, y pasivas sin conexión con el inicio: no se han cargado. */
    desconocidas: number;
    sueltas: number;
    /** Nodos de atributo y gemas que la build no tenía: el archivo no dice cuál se eligió ni a qué nivel están. */
    atributos: number;
    gemas: number;
  };
}

/** ¿Lo que se pega es un enlace de pobb.in o pastebin.com? */
export const esEnlaceBuild = (texto: string): boolean => {
  const s = texto.trim();
  return /^(?:https?:\/\/)?(?:www\.)?(?:pobb\.in\/[A-Za-z0-9_-]+(?:\/raw)?\/?|pastebin\.com\/(?:raw\/)?[A-Za-z0-9_-]+\/?)$/i.test(s);
};

/** ¿Lo que se pega en la casilla es un código entero o un enlace de pobb.in/pastebin y no un nombre? */
export const pareceCodigo = (texto: string): boolean => esEnlaceBuild(texto) || /^e[\w\-+/=]{200,}$/.test(texto.replace(/\s/g, ''));

/**
 * Marca del texto de una pieza sacada de un código. PoB2 no guarda el daño, el crítico ni el bloqueo del item (los
 * calcula), así que `compararBasica` no los compara: no son cero, es que no se saben.
 */
export const MARCA_CODIGO = 'Source: Path of Building code';

const HUECOS = [
  'Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap', 'Weapon 1 Set 3', 'Weapon 2 Set 3', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt',
  'Flask 1', 'Flask 2', 'Charm 1', 'Charm 2', 'Charm 3',
];

/** Etiquetas de mod que sube cada catalizador (`catalystTags` de Item.lua en PoB2). */
const CATALIZADORES: Record<string, string[]> = {
  Flesh: ['life'], Neural: ['mana'], Carapace: ['defences', 'armour', 'evasion', 'energy_shield'], "Uul-Netol's": ['physical'],
  "Xoph's": ['fire'], "Tul's": ['cold'], "Esh's": ['lightning'], "Chayula's": ['chaos'], Reaver: ['attack'], Sibilant: ['caster'],
  Skittering: ['speed'], Adaptive: ['attribute'], Necrotic: ['minion'],
};

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const desescapar = (s: string): string =>
  s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (todo, dec?: string, hex?: string, nombre?: string) => {
    if (nombre) return ENTIDADES[nombre] ?? todo;
    const n = dec ? parseInt(dec, 10) : parseInt(hex!, 16);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : todo;
  });

function atributos(etiqueta: string): Record<string, string> {
  return Object.fromEntries([...etiqueta.matchAll(/([\w:]+)="([^"]*)"/g)].map((m) => [m[1], desescapar(m[2])]));
}

/** «+(80-99) to maximum Life» con tirada 0,1 → «+82 to maximum Life». */
function aplicarTirada(linea: string, tiradas: number[]): string {
  let i = 0;
  return linea.replace(/([+-]?)\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, signo: string, a: string, b: string) => {
    const t = tiradas[i++] ?? tiradas[0] ?? 0.5;
    const escala = a.includes('.') || b.includes('.') ? 100 : 1;
    const v = Math.round((Number(a) + t * (Number(b) - Number(a))) * escala + 1e-6) / escala;
    return v < 0 && signo === '+' ? String(v) : `${signo}${v}`;
  });
}

interface LineaPob { texto: string; etiquetas: Map<string, string> }

function leerLinea(linea: string): LineaPob {
  const etiquetas = new Map<string, string>();
  const texto = linea.replace(/^(?:\{[^{}]*\})+/, (todas) => {
    for (const [, nombre, valor] of todas.matchAll(/\{(\w+)(?::([^}]*))?\}/g)) etiquetas.set(nombre, valor ?? '');
    return '';
  });
  return { texto: texto.trim(), etiquetas };
}

/** El juego enseña en una sola línea los mods que dan lo mismo (vida pura e híbrida); PoB2 los guarda separados. */
function sumarIguales(lineas: readonly string[]): string[] {
  const NUMERO = /\d+(?:\.\d+)?/g;
  const porPlantilla = new Map<string, { linea: string; valores: number[] }>();
  for (const linea of lineas) {
    const valores = (linea.match(NUMERO) ?? []).map(Number);
    const sumable = valores.length > 0 && !/ \(\w+\)$|\b(?:more|less)\b/.test(linea);
    const plantilla = sumable ? linea.replace(NUMERO, '#') : `${porPlantilla.size} ${linea}`;
    const previa = porPlantilla.get(plantilla);
    if (previa) previa.valores = previa.valores.map((v, i) => Math.round((v + valores[i]) * 100) / 100);
    else porPlantilla.set(plantilla, { linea, valores });
  }
  return [...porPlantilla.values()].map(({ linea, valores }) => {
    let i = 0;
    return linea.replace(NUMERO, () => String(valores[i++]));
  });
}

const lista = (v: string | undefined): string[] => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);

function baseDe(rareza: string, nombres: string[], bases: ReadonlyMap<string, BasePob>): { nombre: string; base: string; clase: string } | undefined {
  const conTitulo = rareza === 'Rare' || rareza === 'Unique';
  const nombre = nombres[0] ?? '';
  const linea = (conTitulo ? nombres[1] : nombre) ?? '';
  const frasco = /\b(Life|Mana) Flask\b/.exec(linea);
  if (frasco) return { nombre, base: linea, clase: `${frasco[1]} Flasks` };
  if (/\bCharm\b/.test(linea)) return { nombre, base: linea, clase: 'Charms' };
  let base = bases.get(linea);
  if (!base) {
    // Mágico: «Prefijo Base of Sufijo». Vale la base más larga que aparezca entera.
    for (const b of bases.values()) {
      if (b.nombre.length > (base?.nombre.length ?? 0) && ` ${linea} `.includes(` ${b.nombre} `)) base = b;
    }
  }
  const clase = base && claseDeBase(base);
  return base && clase ? { nombre, base: base.nombre, clase } : undefined;
}

/** Texto como el del juego de un `<Item>` de PoB2, o undefined si no se reconoce la base. */
export function textoDePieza(crudo: string, bases: ReadonlyMap<string, BasePob>, variante?: string): string | undefined {
  const lineas = crudo.split('\n').map((l) => l.trim()).filter(Boolean);
  const mayus = /^Rarity: (\w+)/.exec(lineas[0] ?? '')?.[1];
  const rareza = mayus === 'RELIC' ? 'Unique' : mayus && mayus[0] + mayus.slice(1).toLowerCase();
  if (!rareza) return undefined;
  const pieza = baseDe(rareza, lineas.slice(1, 3), bases);
  const corte = lineas.findIndex((l) => /^Implicits: \d+$/.test(l));
  if (!pieza || corte < 0) return undefined;

  const ficha = lineas.slice(1, corte);
  const dato = (clave: string) => ficha.find((l) => l.startsWith(`${clave}: `))?.slice(clave.length + 2);
  const elegidas = new Set([variante, ...ficha.map((l) => /^Selected (?:Alt )?Variant(?: \w+)?: (\d+)$/.exec(l)?.[1])].filter(Boolean));
  const grupos = new Map(ficha.flatMap((l) => {
    const m = /^Selected Variant Group: (\d+)=(\d+)$/.exec(l);
    return m ? [[m[1], m[2]] as const] : [];
  }));
  const version = dato('Selected Version');
  const activa = ({ etiquetas: e }: LineaPob): boolean => {
    if (e.has('disabled')) return false;
    if (e.has('version') && version && !lista(e.get('version')).includes(version)) return false;
    if (!e.has('variant')) return true;
    const variantes = lista(e.get('variant'));
    return e.has('group') ? lista(e.get('group')).some((g) => variantes.includes(grupos.get(g) ?? '')) : variantes.some((v) => elegidas.has(v));
  };

  const suben = CATALIZADORES[dato('Catalyst') ?? ''] ?? [];
  const calidadCatalizador = Number(dato('CatalystQuality') ?? 20);
  const nImplicitos = Number(/\d+/.exec(lineas[corte])![0]);
  const implicitos: string[] = [];
  const explicitos: string[] = [];
  let corrupto = false;
  lineas.slice(corte + 1).forEach((l, i) => {
    if (/^(?:Twice )?Corrupted$/.test(l)) {
      corrupto = true;
      return;
    }
    if (/^(?:Mirrored|Sanctified|Unidentified|Split)$/.test(l)) return;
    const linea = leerLinea(l);
    const e = linea.etiquetas;
    if (!linea.texto || !activa(linea)) return;
    let texto = aplicarTirada(linea.texto, lista(e.get('range')).map(Number));
    if (!e.has('unscalable') && !e.has('rune') && lista(e.get('tags')).some((t) => suben.includes(t))) {
      texto = texto.replace(/\d+(?:\.\d+)?/g, (n) => String(subirValor(Number(n), calidadCatalizador)));
    }
    const tipo = ['rune', 'enchant', 'fractured', 'desecrated', 'crafted'].find((t) => e.has(t)) ?? (i < nImplicitos ? 'implicit' : '');
    (i < nImplicitos ? implicitos : explicitos).push(tipo ? `${texto} (${tipo})` : texto);
  });

  const positivo = (clave: string) => (Number(dato(clave)) > 0 ? dato(clave) : undefined);
  const calidad = positivo('Quality');
  const propiedades = [
    calidad && `Quality: +${calidad}%`,
    positivo('Armour') && `Armour: ${dato('Armour')}`,
    positivo('Evasion') && `Evasion Rating: ${dato('Evasion')}`,
    positivo('Energy Shield') && `Energy Shield: ${dato('Energy Shield')}`,
    positivo('Spirit') && `Spirit: ${dato('Spirit')}`,
  ].filter((l): l is string => Boolean(l));
  const titulo = pieza.nombre === pieza.base || rareza === 'Magic' || rareza === 'Normal' ? [pieza.nombre] : [pieza.nombre, pieza.base];
  return [
    [`Item Class: ${pieza.clase}`, `Rarity: ${rareza}`, ...titulo],
    propiedades,
    positivo('LevelReq') ? [`Requires: Level ${dato('LevelReq')}`] : [],
    dato('Sockets') ? [`Sockets: ${dato('Sockets')}`] : [],
    [`Item Level: ${dato('Item Level') ?? '?'}`],
    implicitos,
    sumarIguales(explicitos),
    corrupto ? ['Corrupted'] : [],
    [MARCA_CODIGO],
  ].filter((s) => s.length).map((s) => s.join('\n')).join('\n--------\n');
}

/** Las piezas que lleva puestas la build, por hueco, como las guarda PoB2. */
function piezasDeXml(xml: string): Map<string, { crudo: string; variante?: string }> {
  const [, atrs = '', cuerpo = ''] = /<Items\b([^>]*)>([\s\S]*?)<\/Items>/.exec(xml) ?? [];
  const items = new Map<string, { crudo: string; variante?: string }>();
  for (const [, a, dentro] of cuerpo.matchAll(/<Item\b([^>]*)>([\s\S]*?)<\/Item>/g)) {
    const at = atributos(a);
    if (at.id) items.set(at.id, { crudo: desescapar(dentro.replace(/<[^>]*>/g, '\n')), variante: at.variant });
  }
  const conjuntos = [...cuerpo.matchAll(/<ItemSet\b([^>]*)>([\s\S]*?)<\/ItemSet>/g)];
  const activo = atributos(atrs).activeItemSet;
  const conjunto = conjuntos.find((c) => atributos(c[1]).id === activo) ?? conjuntos[0];

  const puestas = new Map<string, { crudo: string; variante?: string }>();
  for (const [, a] of (conjunto?.[2] ?? cuerpo).matchAll(/<Slot\b([^>]*?)\/?>/g)) {
    const { name, itemId } = atributos(a);
    const item = items.get(itemId ?? '');
    if (item && HUECOS.includes(name)) puestas.set(name, item);
  }
  return puestas;
}

/** Huecos cuya pieza no es la misma en las dos builds (también los que se llenan o se vacían). */
export function huecosCambiados(antes: string, ahora: string): string[] {
  const [a, b] = [antes, ahora].map((xml) => new Map([...piezasDeXml(xml)].map(([hueco, p]) =>
    [hueco, p.crudo.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('Unique ID: ')).join('\n')])));
  return HUECOS.filter((h) => a.get(h) !== b.get(h));
}

/** Piezas equipadas de la build, por hueco. `omitidas`: huecos ocupados cuya base no reconoce la app. */
export function equipoDeXml(xml: string, bases: readonly BasePob[]): { equipado: Equipado; omitidas: string[] } {
  const porNombre = new Map(bases.map((b) => [b.nombre, b]));
  const equipado: Equipado = {};
  const omitidas: string[] = [];
  for (const [name, item] of piezasDeXml(xml)) {
    const texto = textoDePieza(item.crudo, porNombre, item.variante);
    if (texto) equipado[name] = texto;
    else omitidas.push(name);
  }
  return { equipado, omitidas };
}

export async function equipoDeBuild(xml: string): Promise<{ equipado: Equipado; omitidas: string[] }> {
  return equipoDeXml(xml, await listarBasesIncluidas());
}
