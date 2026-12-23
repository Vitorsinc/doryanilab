// Lógica pura de comparación de la build del jugador con una guía de Path of Exile 2.
// Sin dependencias de DOM, HTML ni i18n.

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
  soportes: Gema[];
}

export interface PiezaGuia {
  inventario: string;
  x: number;
  unico?: string;
  texto?: string;
  desde?: number;
  hasta?: number;
}

export interface PiezaMia {
  hueco: string;
  nombre?: string;
  base?: string;
  rareza?: string;
}

export interface RespuestaGuia {
  build: { nivel?: number; ascendencia?: string };
  ascendencia?: string;
  guia: { pasivas: Pasiva[]; skills: SkillGuia[]; equipo: PiezaGuia[] };
  mia: { pasivas: Pasiva[]; skills: SkillGuia[]; equipo: PiezaMia[] };
  desconocidas: string[];
}

/** La pasiva de la guía (con su set) y el set en que la tiene el jugador. */
export interface CambioSet {
  pasiva: Pasiva;
  mio: number;
}

export interface ComparacionSkill {
  nombre: string;
  estado: 'igual' | 'distinta' | 'falta' | 'sobra';
  nota?: string;
  faltan: Gema[];
  sobran: Gema[];
  cambian: Array<{ mio: Gema; guia: Gema }>;
}

export interface ComparacionPieza {
  hueco: string;
  unico?: string;
  notas: string[];
  puesta?: PiezaMia;
  /** Solo con único: si el jugador lo lleva equipado en algún hueco. */
  tengo?: boolean;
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
}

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
      cambian.push({ mio: soportesMia[mi], guia: soportesGuia[gi] });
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

  for (const sg of activasGuia) {
    const soportesGuia = lista<Gema>(sg.soportes).filter((g) => toca(g, nivel));
    let mejorIdx = -1;
    let mejorComunes = -1;
    for (let j = 0; j < skillsMia.length; j++) {
      if (usadas[j] || skillsMia[j].id !== sg.id) continue;
      const comunes = soportesComunes(soportesGuia, lista<Gema>(skillsMia[j].soportes));
      if (comunes > mejorComunes) {
        mejorComunes = comunes;
        mejorIdx = j;
      }
    }

    const nota = sg.nota ? { nota: sg.nota } : {};
    if (mejorIdx < 0) {
      resultado.push({ nombre: sg.nombre, estado: 'falta', ...nota, faltan: soportesGuia, sobran: [], cambian: [] });
      continue;
    }

    usadas[mejorIdx] = true;
    const { faltan, sobran, cambian } = compararSoportes(soportesGuia, lista<Gema>(skillsMia[mejorIdx].soportes));
    const estado = faltan.length === 0 && sobran.length === 0 && cambian.length === 0 ? 'igual' : 'distinta';
    resultado.push({ nombre: sg.nombre, estado, ...nota, faltan, sobran, cambian });
  }

  for (let j = 0; j < skillsMia.length; j++) {
    if (!usadas[j]) {
      resultado.push({ nombre: skillsMia[j].nombre, estado: 'sobra', faltan: [], sobran: [], cambian: [] });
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

  const resultado: ComparacionPieza[] = [];
  for (const p of equipoGuia) {
    if (!toca(p, nivel)) continue;
    const unico = p.unico || undefined;
    const notas = limpiarTexto(p.texto ?? '');
    if (!unico && notas.length === 0) continue;

    const hueco = huecoDeInventario(p.inventario, p.x) ?? p.inventario;
    const puesta = puestaPorHueco.get(hueco);
    resultado.push({
      hueco,
      ...(unico ? { unico } : {}),
      notas,
      ...(puesta ? { puesta } : {}),
      ...(unico ? { tengo: unicosMios.has(unico.toLowerCase()) } : {}),
    });
  }
  return resultado;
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
    } else if (mia.set !== p.set) {
      otroSet.push({ pasiva: p, mio: mia.set });
    } else {
      iguales++;
    }
  }

  const sobran: Pasiva[] = [];
  for (const m of miasPorId.values()) {
    if (!guiaPorId.has(m.id) && !dudosas.has(m.id)) sobran.push(m);
  }

  const futuras = new Set<string>();
  for (const p of todasPasivasGuia) {
    if (p.desde !== undefined && p.desde > nivel && !guiaPorId.has(p.id)) {
      futuras.add(p.id);
    }
  }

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
    skills: compararSkills(lista<SkillGuia>(r.guia?.skills), lista<SkillGuia>(r.mia?.skills), nivel),
    equipo: compararEquipo(lista<PiezaGuia>(r.guia?.equipo), lista<PiezaMia>(r.mia?.equipo), nivel),
    desconocidas: lista<string>(r.desconocidas).length,
  };
}
