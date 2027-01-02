// Lógica pura de comparación de la build del jugador con una guía de Path of Exile 2.
// Sin dependencias de DOM, HTML ni i18n.
import { plantillaMod } from './item';

export type TipoPasiva = 'ascendencia' | 'clave' | 'notable' | 'joya' | 'atributo' | 'normal';

export interface Pasiva {
  id: string;
  nombre: string;
  tipo: TipoPasiva;
  /** 0 = común; 1-3 = solo con ese set de armas. */
  set: number;
  stats?: string;
  desde?: number;
  hasta?: number;
  nota?: string;
  /** Notable, clave o joya, también las de ascendencia. */
  grande?: boolean;
  icono?: string;
  /** Cuál de los nodos de `Arbol.nodos` es. */
  nodo?: number;
  /** Se coge directamente desde el inicio de la clase o de la ascendencia. */
  conInicio?: boolean;
  /** Si es una opción de un nodo de elección múltiple, el id de ese nodo. */
  opcionDe?: string;
  /** Solo se puede asignar a un set de armas concreto (p. ej. Weapon Mastery). */
  soloSet?: boolean;
}

export interface Gema {
  id: string;
  nombre: string;
  familia?: string;
  grado?: number;
  desde?: number;
  hasta?: number;
  nota?: string;
}

export interface SkillGuia extends Gema {
  /** En la build, el grupo de gemas de PoB2 en el que está. */
  grupo?: number;
  /** La da el equipo o la ascendencia, no una gema puesta por el jugador. */
  deEquipo?: boolean;
  soportes: Gema[];
}

export interface PiezaGuia {
  inventario: string;
  x: number;
  unico?: string;
  texto?: string;
  desde?: number;
  hasta?: number;
  /** Ficha real de la pieza cuando la guía es otro personaje de PoB2. */
  ficha?: FichaItem;
  /** Texto PoB2 completo de la pieza para simular el cambio exacto. */
  raw?: string;
}

/** Metadatos de un mod de PoB2 (prefijo/sufijo/implícito, tier y texto con rangos). */
export interface DetalleModItem {
  afijo?: 'P' | 'S' | 'I' | 'R' | 'E';
  tier?: number;
  rango?: string;
}

/** Lo que enseña la ficha de un item. */
export interface FichaItem {
  nombre?: string;
  base?: string;
  rareza?: string;
  mods?: string[];
  /** Cuántos de `mods`, los primeros, no son explícitos. */
  implicitos?: number;
  /** Tipo de cada línea de `mods` («fractured»…), para su color. */
  tipos?: string[];
  /** Prefijo/sufijo, tier y rango de roll por línea de `mods`. */
  detallesMods?: Array<DetalleModItem | false | null>;
  propiedades?: Array<{ etiqueta: string; valor: string }>;
  requisitos?: string;
  corrupto?: boolean;
}

export interface PiezaMia extends FichaItem {
  hueco: string;
}

export interface RespuestaGuia {
  build: { nivel?: number; ascendencia?: string };
  ascendencia?: string;
  guia: { pasivas: Pasiva[]; skills: SkillGuia[]; equipo: PiezaGuia[] };
  mia: { pasivas: Pasiva[]; skills: SkillGuia[]; equipo: PiezaMia[] };
  desconocidas: string[];
  /** Habilidad de la que es el DPS de la build. */
  principal?: string;
  arbol?: Arbol;
  /** Por nombre: las gemas, con el texto y los colores de PoB2, y los únicos de la guía. Sin nada, Lua manda una lista vacía. */
  fichas?: { gemas: Record<string, string[]>; unicos: Record<string, FichaItem> };
}

/** Radio visual de una joya equipada en el árbol de pasivas (en coordenadas del árbol). */
export interface RadioJoyaArbol {
  x: number;
  y: number;
  outer: number;
  inner?: number;
  nombre?: string;
}

/** El árbol para dibujarlo; el formato de las listas, en `dibujoArbol` de trabajador.lua. */
export interface Arbol {
  nombres: string[];
  nodos: number[];
  lineas: number[];
  /** Conexiones entre las pasivas de la build y de la guía, con el número de su línea. */
  aristas: Array<[string, string, number]>;
  /** Nombre y efectos: `texto` dice, para cada nodo, cuál de `textos` es (desde 1). */
  textos?: string[];
  texto?: number[];
  /** Tipo de cabecera PoE2 de cada nodo (normal, notable, keystone, ascendancy, jewel, oracle*). */
  tipos?: string[];
  /** Radios de las joyas equipadas con área de efecto. */
  radios?: RadioJoyaArbol[];
  fondo?: { imagen: string; radio: number; anillo?: number; angulo?: number };
}

/** La pasiva de la guía (con su set) y el set en que la tiene el jugador. */
export interface CambioSet {
  pasiva: Pasiva;
  mio: number;
}

export interface ComparacionSkill {
  nombre: string;
  /** Posición en la guía: las principales van primero. */
  orden: number;
  estado: 'igual' | 'distinta' | 'falta' | 'sobra';
  /** El grupo de gemas de PoB2, si la build la tiene. */
  grupo?: number;
  nota?: string;
  faltan: Gema[];
  sobran: Gema[];
  cambian: Array<{ mio: Gema; guia: Gema }>;
}

export interface ModGuia {
  texto: string;
  estado: 'igual' | 'menos' | 'falta';
}

export interface ComparacionPieza {
  hueco: string;
  unico?: string;
  /** Base que pide la guía. */
  base?: string;
  mods: ModGuia[];
  /** Lo demás que diga el autor. */
  notas: string[];
  puesta?: PiezaMia;
  /** Solo con único: si el jugador lo lleva equipado en algún hueco. */
  tengo?: boolean;
  /** Ficha exacta de la pieza del personaje de la guía (si la guía es un PoB2). */
  fichaGuia?: FichaItem;
  /** Texto PoB2 completo de la pieza del personaje de la guía. */
  raw?: string;
}

export interface ComparacionGuia {
  nivel: number;
  otraAscendencia: boolean;
  pasivas: {
    total: number;
    iguales: number;
    faltan: Pasiva[];
    sobran: Pasiva[];
    otroSet: CambioSet[];
    masAdelante: number;
  };
  skills: ComparacionSkill[];
  equipo: ComparacionPieza[];
  desconocidas: number;
  siguiente: Siguiente[];
}

/** Una pasiva grande que falta, con lo que cuesta llegar desde lo que ya se tiene. */
export interface PasoPasiva {
  pasiva: Pasiva;
  /** Las que hay que coger, de la primera a ella misma. */
  camino: Pasiva[];
}

/** «Qué hacer ahora»: lo que más acerca a la guía. */
export type Siguiente =
  | { tipo: 'skill'; skill: ComparacionSkill }
  | { tipo: 'pasiva'; paso: PasoPasiva }
  | { tipo: 'equipo'; pieza: ComparacionPieza };

const ORDEN_PASIVA: Readonly<Record<TipoPasiva, number>> = {
  ascendencia: 0,
  clave: 1,
  notable: 2,
  joya: 3,
  normal: 4,
  atributo: 5,
};

const ORDEN_SKILL: Readonly<Record<ComparacionSkill['estado'], number>> = {
  falta: 0,
  distinta: 1,
  igual: 2,
  sobra: 3,
};

const HUECOS_INVENTARIO: ReadonlyMap<string, string> = new Map([
  ['Weapon1', 'Weapon 1'],
  ['Offhand1', 'Weapon 2'],
  ['Weapon2', 'Weapon 1 Swap'],
  ['Offhand2', 'Weapon 2 Swap'],
  ['Weapon3', 'Weapon 1 Set 3'],
  ['Offhand3', 'Weapon 2 Set 3'],
  ['Helm1', 'Helmet'],
  ['BodyArmour1', 'Body Armour'],
  ['Gloves1', 'Gloves'],
  ['Boots1', 'Boots'],
  ['Amulet1', 'Amulet'],
  ['Belt1', 'Belt'],
  ['Ring1', 'Ring 1'],
  ['Ring2', 'Ring 2'],
  ['Ring3', 'Ring 3'],
  ['Trinket1', 'Trinket'],
]);

/** Lua serializa listas vacías como `{}` o las omite. */
function lista<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

function toca(entrada: { desde?: number; hasta?: number }, nivel: number): boolean {
  return (entrada.desde ?? 1) <= nivel && nivel <= (entrada.hasta ?? 100);
}

/**
 * Mobalytics repite al final los nodos de atributo con los que se eligieron alguna vez, también los que la guía ya no usa:
 * el árbol está completo sin ellos y algunos ni siquiera conectan. Si la cola de atributos repite nodos anteriores, no se
 * piden; pero si los tienes, tampoco sobran.
 */
function sinColaDeAtributos(pasivas: readonly Pasiva[]): readonly Pasiva[] {
  let corte = pasivas.length;
  while (corte > 0 && pasivas[corte - 1].tipo === 'atributo') corte--;
  const antes = new Set(pasivas.slice(0, corte).map((p) => p.id));
  return pasivas.slice(corte).some((p) => antes.has(p.id)) ? pasivas.slice(0, corte) : pasivas;
}

/** Deduplica por id: la que dice un set de armas gana a la común, que puede no decirlo por descuido; entre sets, la primera. */
function deduplicarPasivas(pasivas: readonly Pasiva[]): Map<string, Pasiva> {
  const mapa = new Map<string, Pasiva>();
  for (const p of pasivas) {
    const previa = mapa.get(p.id);
    if (!previa || (p.set !== 0 && previa.set === 0)) {
      mapa.set(p.id, p);
    }
  }
  return mapa;
}

function ordenarPasivas(pasivas: Pasiva[]): Pasiva[] {
  return pasivas.sort((a, b) => ORDEN_PASIVA[a.tipo] - ORDEN_PASIVA[b.tipo] || a.nombre.localeCompare(b.nombre));
}

function soportesComunes(a: readonly Gema[], b: readonly Gema[]): number {
  const idsA = new Set(a.map((g) => g.id));
  const vistos = new Set<string>();
  let n = 0;
  for (const g of b) {
    if (idsA.has(g.id) && !vistos.has(g.id)) {
      vistos.add(g.id);
      n++;
    }
  }
  return n;
}

function compararSoportes(
  soportesGuia: readonly Gema[],
  soportesMia: readonly Gema[],
): Pick<ComparacionSkill, 'faltan' | 'sobran' | 'cambian'> {
  const guiaUsado = soportesGuia.map(() => false);
  const miaUsado = soportesMia.map(() => false);

  for (let gi = 0; gi < soportesGuia.length; gi++) {
    const mi = soportesMia.findIndex((m, idx) => !miaUsado[idx] && m.id === soportesGuia[gi].id);
    if (mi >= 0) {
      guiaUsado[gi] = true;
      miaUsado[mi] = true;
    }
  }

  const cambian: Array<{ mio: Gema; guia: Gema }> = [];
  for (let gi = 0; gi < soportesGuia.length; gi++) {
    if (guiaUsado[gi]) continue;
    const fam = soportesGuia[gi].familia;
    if (!fam) continue;
    const mi = soportesMia.findIndex((m, idx) => !miaUsado[idx] && m.familia === fam);
    if (mi >= 0) {
      guiaUsado[gi] = true;
      miaUsado[mi] = true;
      // Uno de más grado que el que pide la guía ya vale.
      if ((soportesMia[mi].grado ?? 0) <= (soportesGuia[gi].grado ?? 0)) cambian.push({ mio: soportesMia[mi], guia: soportesGuia[gi] });
    }
  }

  return {
    faltan: soportesGuia.filter((_, gi) => !guiaUsado[gi]),
    sobran: soportesMia.filter((_, mi) => !miaUsado[mi]),
    cambian,
  };
}

function compararSkills(
  skillsGuia: readonly SkillGuia[],
  skillsMia: readonly SkillGuia[],
  nivel: number,
): ComparacionSkill[] {
  const activasGuia = skillsGuia.filter((s) => toca(s, nivel));
  const usadas = skillsMia.map(() => false);
  const resultado: ComparacionSkill[] = [];

  for (const [orden, sg] of activasGuia.entries()) {
    const soportesGuia = lista<Gema>(sg.soportes).filter((g) => toca(g, nivel));
    let mejorIdx = -1;
    let mejorComunes = -1;
    for (let j = 0; j < skillsMia.length; j++) {
      if (usadas[j] || skillsMia[j].id !== sg.id) continue;
      const comunes = soportesComunes(soportesGuia, lista<Gema>(skillsMia[j].soportes));
      // A igualdad, la gema propia antes que la del equipo: si no, la propia saldría como sobrante.
      if (comunes > mejorComunes || (comunes === mejorComunes && skillsMia[mejorIdx].deEquipo && !skillsMia[j].deEquipo)) {
        mejorComunes = comunes;
        mejorIdx = j;
      }
    }

    const nota = sg.nota ? { nota: sg.nota } : {};
    if (mejorIdx < 0) {
      // De una guía PoB2 también llegan los ataques de sus armas: sin supports, no se piden.
      if (!sg.deEquipo || soportesGuia.length) resultado.push({ nombre: sg.nombre, orden, estado: 'falta', ...nota, faltan: soportesGuia, sobran: [], cambian: [] });
      continue;
    }

    usadas[mejorIdx] = true;
    const { faltan, sobran, cambian } = compararSoportes(soportesGuia, lista<Gema>(skillsMia[mejorIdx].soportes));
    const estado = faltan.length === 0 && sobran.length === 0 && cambian.length === 0 ? 'igual' : 'distinta';
    const { grupo } = skillsMia[mejorIdx];
    resultado.push({ nombre: sg.nombre, orden, estado, ...(grupo ? { grupo } : {}), ...nota, faltan, sobran, cambian });
  }

  for (let j = 0; j < skillsMia.length; j++) {
    if (!usadas[j] && !skillsMia[j].deEquipo) {
      resultado.push({ nombre: skillsMia[j].nombre, orden: activasGuia.length + j, estado: 'sobra', faltan: [], sobran: [], cambian: [] });
    }
  }

  return resultado.sort((a, b) => ORDEN_SKILL[a.estado] - ORDEN_SKILL[b.estado]);
}

function compararEquipo(
  equipoGuia: readonly PiezaGuia[],
  equipoMia: readonly PiezaMia[],
  nivel: number,
): ComparacionPieza[] {
  const puestaPorHueco = new Map<string, PiezaMia>();
  const unicosMios = new Set<string>();
  for (const m of equipoMia) {
    if (!puestaPorHueco.has(m.hueco)) puestaPorHueco.set(m.hueco, m);
    const rareza = m.rareza?.toUpperCase();
    if ((rareza === 'UNIQUE' || rareza === 'RELIC') && m.nombre) {
      unicosMios.add(m.nombre.toLowerCase());
    }
  }

  // Da igual en qué dedo va cada anillo: se comparan como mejor encajen.
  const [a1, a2] = [puestaPorHueco.get('Ring 1'), puestaPorHueco.get('Ring 2')];
  const modsDePieza = (p: PiezaGuia): string[] => (p.ficha
    ? lista<string>(p.ficha.mods).slice(p.ficha.implicitos ?? 0)
    : lineasPieza(p).filter((l) => /\d/.test(l)));
  const anillos = equipoGuia
    .filter((p) => toca(p, nivel) && !p.unico)
    .map((p) => ({ hueco: huecoDeInventario(p.inventario, p.x) ?? p.inventario, pide: modsDePieza(p) }));
  const encajan = (uno?: PiezaMia, dos?: PiezaMia): number => anillos.reduce((n, { hueco, pide }) => {
    const puesta = hueco === 'Ring 1' ? uno : hueco === 'Ring 2' ? dos : undefined;
    return n + (puesta ? compararMods(pide, lista<string>(puesta.mods)).filter((m) => m.estado === 'igual').length : 0);
  }, 0);
  if (a1 && a2 && encajan(a2, a1) > encajan(a1, a2)) puestaPorHueco.set('Ring 1', a2).set('Ring 2', a1);

  const resultado: ComparacionPieza[] = [];
  for (const p of equipoGuia) {
    if (!toca(p, nivel)) continue;
    const unico = p.unico || undefined;
    const fichaGuia = p.ficha;
    const notas = fichaGuia ? [] : lineasPieza(p);
    if (!unico && !fichaGuia && notas.length === 0) continue;

    const hueco = huecoDeInventario(p.inventario, p.x) ?? p.inventario;
    const puesta = puestaPorHueco.get(hueco);
    // Con ficha real (guía de personaje PoB2), la base y los mods explícitos llegan exactos; en un .build, la primera línea sin cifras es la base.
    const base = fichaGuia?.base || (!unico && notas.length && !/\d/.test(notas[0]) ? notas.shift() : undefined);
    const pedidos = fichaGuia
      ? (unico ? [] : lista<string>(fichaGuia.mods).slice(fichaGuia.implicitos ?? 0))
      : (unico ? [] : notas.filter((l) => /\d/.test(l)));
    const mods = unico ? [] : compararMods(pedidos, lista<string>(puesta?.mods));
    resultado.push({
      hueco,
      ...(unico ? { unico } : {}),
      ...(base ? { base } : {}),
      mods,
      notas: unico ? notas : notas.filter((l) => !/\d/.test(l)),
      ...(puesta ? { puesta } : {}),
      ...(unico ? { tengo: unicosMios.has(unico.toLowerCase()) } : {}),
      ...(fichaGuia ? { fichaGuia } : {}),
      ...(p.raw ? { raw: p.raw } : {}),
    });
  }
  return resultado;
}

const claveMod = (linea: string): string => plantillaMod(linea).replace(/^\+/, '').toLowerCase();

/** Valor de una línea: la media de sus cifras, que en «Adds X to Y» es lo que importa. */
function valorLinea(linea: string): number {
  const n = (linea.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  return n.reduce((a, b) => a + b, 0) / (n.length || 1);
}

/** Cada mod que pide la guía frente a los de mi pieza; si lo dan varias líneas (implícito, runa…), se suman. */
export function compararMods(pedidos: readonly string[], mios: readonly string[]): ModGuia[] {
  return pedidos.map((texto) => {
    // Las «Bonded» solo cuentan para quien puede usarlas.
    const lineas = mios.filter((m) => !m.startsWith('Bonded:') && claveMod(m) === claveMod(texto));
    if (!lineas.length) return { texto, estado: 'falta' };
    const llega = lineas.reduce((n, l) => n + valorLinea(l), 0) >= valorLinea(texto);
    return llega ? { texto, estado: 'igual' } : { texto, estado: 'menos' };
  });
}

/**
 * Las pasivas grandes que faltan, de la más barata a la más cara. Cada una cuenta con lo cogido para las anteriores, así
 * que se pueden seguir en orden. Las que no conectan con lo que se tiene no salen.
 */
export function pasosPasivas(tengo: Iterable<string>, faltan: readonly Pasiva[], aristas: ReadonlyArray<readonly [string, string, number?]>, tope: number): PasoPasiva[] {
  const mias = new Set(tengo);
  const pendientes = new Map(faltan.map((p) => [p.id, p]));
  const vecinas = new Map<string, string[]>();
  for (const [a, b] of aristas) {
    vecinas.set(a, [...(vecinas.get(a) ?? []), b]);
    vecinas.set(b, [...(vecinas.get(b) ?? []), a]);
  }
  const pasos: PasoPasiva[] = [];
  while (pasos.length < tope) {
    // A lo ancho desde lo que ya se tiene: la primera grande que aparece es la más cercana.
    const previa = new Map<string, string | null>();
    let frente = [...pendientes.values()].filter((p) => p.conInicio || vecinas.get(p.id)?.some((v) => mias.has(v))).map((p) => p.id);
    for (const id of frente) previa.set(id, null);
    let hallada: Pasiva | undefined;
    while (frente.length && !hallada) {
      hallada = frente.map((id) => pendientes.get(id)!).find((p) => p.grande);
      if (hallada) break;
      const siguiente: string[] = [];
      for (const id of frente) {
        for (const v of vecinas.get(id) ?? []) {
          if (previa.has(v) || !pendientes.has(v)) continue;
          previa.set(v, id);
          siguiente.push(v);
        }
      }
      frente = siguiente;
    }
    if (!hallada) break;
    const camino: Pasiva[] = [];
    for (let id: string | null = hallada.id; id; id = previa.get(id) ?? null) camino.unshift(pendientes.get(id)!);
    pasos.push({ pasiva: hallada, camino });
    for (const p of camino) {
      mias.add(p.id);
      pendientes.delete(p.id);
    }
  }
  return pasos;
}

const modsPendientes = (p: ComparacionPieza): number => p.mods.filter((m) => m.estado !== 'igual').length;

/** Las skills principales, las pasivas más a mano y las piezas a las que más les falta. */
function queHacer(skills: readonly ComparacionSkill[], ascendencia: PasoPasiva[], arbol: PasoPasiva[], equipo: readonly ComparacionPieza[]): Siguiente[] {
  const distintas = skills.filter((s) => s.estado === 'falta' || s.estado === 'distinta').sort((a, b) => a.orden - b.orden);
  const piezas = equipo.filter((p) => (p.unico ? !p.tengo : modsPendientes(p) > 0));
  piezas.sort((a, b) => Number(Boolean(b.unico)) - Number(Boolean(a.unico)) || modsPendientes(b) - modsPendientes(a));
  return [
    ...distintas.slice(0, 3).map((skill) => ({ tipo: 'skill' as const, skill })),
    ...[...ascendencia, ...arbol].map((paso) => ({ tipo: 'pasiva' as const, paso })),
    ...piezas.slice(0, 2).map((pieza) => ({ tipo: 'equipo' as const, pieza })),
  ];
}

/** Traduce inventario y posición (`x`) al nombre de hueco de Path of Building, o `null` si se desconoce. */
export function huecoDeInventario(inventario: string, x: number): string | null {
  const directo = HUECOS_INVENTARIO.get(inventario);
  if (directo) return directo;
  if (inventario === 'Flask1') {
    if (x === 0) return 'Flask 1';
    if (x === 1) return 'Flask 2';
    return x >= 2 ? `Charm ${x - 1}` : null;
  }
  if (inventario === 'Charm1') {
    return x >= 0 ? `Charm ${x + 1}` : null;
  }
  return null;
}

/** Las líneas de una pieza de la guía. Fuera de las armas, el daño añadido es «to Attacks», aunque algunas guías no lo pongan. */
const lineasPieza = (p: { inventario: string; texto?: string }): string[] =>
  limpiarTexto(p.texto ?? '').map((l) => (!p.inventario.startsWith('Weapon') && /^Adds \S+ to \S+ \w+ Damage$/.test(l) ? `${l} to Attacks` : l));

/** Quita marcado del juego (`<etiqueta>{...}` anidado y llaves), separa líneas y elimina numeración inicial. */
export function limpiarTexto(texto: string): string[] {
  let limpio = texto.replace(/\r/g, '');
  let previo: string;
  do {
    previo = limpio;
    limpio = limpio.replace(/<[^<>{}]+>\{/g, '');
  } while (limpio !== previo);
  return limpio
    .replace(/[{}]/g, '')
    .split('\n')
    .map((linea) => linea.trim().replace(/^\d+\.\s+/, '').trim())
    .filter((linea) => linea.length > 0);
}

/** Agrupa pasivas con el mismo nombre, tipo y set (`n` = cuántas), conservando el orden de la primera. */
export function agruparPasivas(p: readonly Pasiva[]): Array<Pasiva & { n: number }> {
  const grupos = new Map<string, Pasiva & { n: number }>();
  for (const pasiva of lista<Pasiva>(p)) {
    const clave = `${pasiva.tipo}\0${pasiva.set}\0${pasiva.nombre}`;
    const actual = grupos.get(clave);
    if (actual) {
      actual.n++;
    } else {
      grupos.set(clave, { ...pasiva, n: 1 });
    }
  }
  return [...grupos.values()];
}

/** Compara la build del jugador con una guía a su nivel actual. */
export function compararGuia(r: RespuestaGuia): ComparacionGuia {
  const nivel = r.build?.nivel ?? 100;
  const ascMia = r.build?.ascendencia;
  const ascGuia = r.ascendencia;
  const otraAscendencia = Boolean(ascMia && ascGuia && ascMia !== ascGuia);

  const todasPasivasGuia = sinColaDeAtributos(lista<Pasiva>(r.guia?.pasivas));
  const dudosas = new Set(lista<Pasiva>(r.guia?.pasivas).slice(todasPasivasGuia.length).map((p) => p.id));
  const guiaPorId = deduplicarPasivas(todasPasivasGuia.filter((p) => toca(p, nivel)));
  const miasPorId = deduplicarPasivas(lista<Pasiva>(r.mia?.pasivas));

  let iguales = 0;
  const faltan: Pasiva[] = [];
  const otroSet: CambioSet[] = [];
  for (const p of guiaPorId.values()) {
    const mia = miasPorId.get(p.id);
    if (!mia) {
      faltan.push(p);
    } else if (mia.set !== p.set && !((p.soloSet || mia.soloSet) && p.set === 0 && mia.set > 0)) {
      otroSet.push({ pasiva: p, mio: mia.set });
    } else {
      iguales++;
    }
  }

  // Si la guía coge un nodo de elección múltiple sin decir con qué opción, vale la que se tenga.
  const conOpcion = new Set(todasPasivasGuia.map((p) => p.opcionDe));
  const opcionLibre = (p: Pasiva): boolean => p.opcionDe !== undefined && guiaPorId.has(p.opcionDe) && !conOpcion.has(p.opcionDe);
  // Si la guía no define ninguna pasiva para un set de armas concreto, las de ese set no sobran.
  const setsGuia = new Set(todasPasivasGuia.map((p) => p.set).filter((s) => s > 0));
  const setLibre = (p: Pasiva): boolean => p.set > 0 && !setsGuia.has(p.set);

  const sobran: Pasiva[] = [];
  for (const m of miasPorId.values()) {
    if (!guiaPorId.has(m.id) && !dudosas.has(m.id) && !opcionLibre(m) && !setLibre(m)) sobran.push(m);
  }

  const futuras = new Set<string>();
  for (const p of todasPasivasGuia) {
    if (p.desde !== undefined && p.desde > nivel && !guiaPorId.has(p.id)) {
      futuras.add(p.id);
    }
  }

  const skills = compararSkills(lista<SkillGuia>(r.guia?.skills), lista<SkillGuia>(r.mia?.skills), nivel);
  const equipo = compararEquipo(lista<PiezaGuia>(r.guia?.equipo), lista<PiezaMia>(r.mia?.equipo), nivel);
  const aristas = lista<[string, string, number]>(r.arbol?.aristas);
  // Los puntos de ascendencia y los del árbol son distintos: cada uno con su camino.
  const pasos = (deAscendencia: boolean, tope: number) =>
    pasosPasivas(miasPorId.keys(), faltan.filter((p) => (p.tipo === 'ascendencia') === deAscendencia), aristas, tope);

  return {
    nivel,
    otraAscendencia,
    pasivas: {
      total: guiaPorId.size,
      iguales,
      faltan: ordenarPasivas(faltan),
      sobran: ordenarPasivas(sobran),
      otroSet,
      masAdelante: futuras.size,
    },
    skills,
    equipo,
    siguiente: queHacer(skills, pasos(true, 1), pasos(false, 3), equipo),
    desconocidas: lista<string>(r.desconocidas).length,
  };
}
