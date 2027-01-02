// Planificador de crafteo: de una base (o de un item a medias) a los mods objetivo por la ruta de menor coste esperado.
//
// El item se resume en un estado pequeño: rareza, qué objetivos tiene ya, cuántos prefijos y sufijos sobrantes lleva
// y si ya está profanado (hueso de Abyss). Cada orbe, esencia, hueso u omen es una acción con su precio y sus
// resultados posibles. Se busca la política de menor coste esperado (proceso de decisión de Markov) y se simula
// para dar el rango típico y cuánta currency se gasta. Todo son estimaciones: GGG no publica los pesos reales.
import { conNivelMinimo } from './forgemarks';
import { tx } from './i18n';
import {
  afijosDistintos,
  esEsenciaDeRaro,
  maxAfijosPorLado,
  poolCompleto,
  saleANivel,
  type EsenciaPob,
  type EstadoCrafteo,
  type ModPob,
  type RespuestaModsPob,
  type TipoAfijoPob,
} from './crafteo';
import type { Item, Mod } from './item';

export interface ObjetivoPlan {
  grupo: string;
  tipo: TipoAfijoPob;
  /** Peor tier aceptable (1 = solo el mejor). */
  tierMin: number;
}

/** Mod que el item final no debe llevar (se quita si sale). */
export interface EvitarPlan {
  grupo: string;
  tipo: TipoAfijoPob;
}

export interface EstadoPlan {
  rareza: 'Normal' | 'Magic' | 'Rare';
  /** Objetivos conseguidos, un bit por objetivo. */
  mascara: number;
  /** Un bit por objetivo cuyo grupo ya está ocupado por un tier peor y, después, uno por mod a evitar presente (cuentan como sobrante). */
  bloqueados: number;
  prefijosSobrantes: number;
  sufijosSobrantes: number;
  profanado: boolean;
}

export interface PasoPlan {
  estado: EstadoPlan;
  /** Veces que se aplica este paso, de media, en un crafteo completo. */
  usos: number;
  accion: string;
  monedas: string[];
  /** Coste de una aplicación, en la divisa primaria. */
  coste: number;
  /** Probabilidad de acercarse: conseguir algún objetivo nuevo con esta aplicación. */
  probObjetivo: number;
  /** true si el paso es tirar el item y empezar con otra base. */
  reinicio: boolean;
}

/** Un material dentro de una fase y cuándo toca. */
export interface AccionFase {
  accion: string;
  monedas: string[];
  /** Veces que se usa en un crafteo completo, de media. */
  usos: number;
  /** Coste de una aplicación, en la divisa primaria. */
  coste: number;
  /** true si solo se usa sobre la base normal. */
  normal: boolean;
  /** Con qué objetivos ya puestos se usa (un bit por objetivo), si no vale para todos los de la fase. */
  mascaras?: number[];
  /** Huecos libres con los que se usa: mínimo y máximo. */
  huecos: [number, number];
}

/** Un tramo de la ruta: todos los estados con los mismos objetivos conseguidos (y la misma rareza). */
export interface FasePlan {
  /** Qué estados abarca (ver `numeroFase`). */
  claves: number[];
  rareza: 'Magic' | 'Rare';
  /** true si lleva un mod fracturado. */
  fijado: boolean;
  /** Objetivos que hay que llevar para pasar a la siguiente. */
  meta: number;
  /** true si casi siempre se sale de ella fracturando un mod. */
  fija: boolean;
  /** Veces que se llega a esta fase en un crafteo completo, y lo que se gasta en ella (en la primera, con las bases). */
  entradas: number;
  coste: number;
  /** De las veces que se sale de la fase: a otra más avanzada, a tirar la base o a una anterior (la más frecuente, por su posición). */
  exito: number;
  aBase: number;
  atras?: { fase: number; prob: number };
  /** De la más usada a la menos. */
  acciones: AccionFase[];
}

export interface ResultadoPlan {
  costeMedio: number;
  /** El rango y las cifras de bases solo existen si la simulación ha podido completar suficientes crafteos. */
  p25?: number;
  p75?: number;
  /** Probabilidad de acabar con la primera base, sin empezar de nuevo. */
  probSinReiniciar?: number;
  basesMedias?: number;
  /** `necesarios`: unidades que bastan en 3 de cada 4 crafteos; 0 si casi nunca hace falta. */
  consumo: Array<{ moneda: string; usos: number; coste: number; necesarios: number }>;
  pasos: PasoPlan[];
  /** La ruta agrupada por lo que se lleva conseguido, si se ha pedido. */
  fases?: FasePlan[];
  /** Acción recomendada para el estado actual del item. */
  siguiente?: PasoPlan;
  /** true si el item ya cumple todos los objetivos. */
  completo: boolean;
  /** true con muchos objetivos: no se cuenta que un tier peor recién salido bloquee su mod (cifras algo optimistas). */
  aproximado: boolean;
  /** Monedas sin precio en poe.ninja, que no se han podido usar. */
  sinPrecio: string[];
}

export type FalloPlan = { error: string };

export const MAX_OBJETIVOS = 6;
export const MAX_EVITAR = 3;
/** Con más objetivos, seguir los bloqueos de cada uno multiplica los estados y el cálculo tarda medio minuto. */
const MAX_CON_BLOQUEOS = 4;
export const NOTA_PLAN =
  tx('De los mods de Abyss y los Bloodmarks nadie publica el peso: se asume el mismo para todos. Con Omen of Whittling se supone que los mods sobrantes son de nivel alto.');
/** Con más objetivos no se modela la forja, que multiplica los estados. */
const MAX_CON_FORJA = 2;

/** Hueso de Abyss que admite la clase del item (copia en inglés del juego). */
export function huesoDeClase(clase: string): 'Jawbone' | 'Rib' | 'Collarbone' | 'Cranium' | undefined {
  if (clase === 'Jewels') return 'Cranium';
  if (/^(Rings|Amulets|Belts)$/.test(clase)) return 'Collarbone';
  if (/^(Body Armours|Helmets|Gloves|Boots|Shields|Bucklers|Foci)$/.test(clase)) return 'Rib';
  if (/^(Bows|Crossbows|Wands|Staves|Quarterstaves|Sceptres|One Hand Maces|Two Hand Maces|Spears|Flails|Quivers|Talismans|Traps|One Hand Swords|Two Hand Swords|One Hand Axes|Two Hand Axes|Daggers|Claws)$/.test(clase)) return 'Jawbone';
  return undefined;
}

/** Material de forja de la clase: el Forgemark normal (solo hasta iLvl 64), el Greater, el Perfect y los Bloodvials. */
export function forjaDeClase(clase: string): { marcas: Array<[nombre: string, minimo: number]>; sangre: string[]; mejora?: string } | undefined {
  if (clase === 'Jewels') return { marcas: [['Raw Bloodstone', 0]], sangre: [] };
  if (/^(Rings|Amulets)$/.test(clase)) {
    return { marcas: [['Vermilion Gold', 0], ['Auric Gold', 35], ['Eternal Gold', 50]], sangre: ['Bloodvial of Rithva', ...(clase === 'Amulets' ? ['Bloodvial of Sevira'] : [])], mejora: 'Sanguar Oil' };
  }
  const h = huesoDeClase(clase);
  if (h === 'Jawbone') return { marcas: [['Crimson Iron', 0], ['Sanguine Iron', 35], ['Sovereign Iron', 50]], sangre: clase === 'Quivers' ? [] : ['Bloodvial of Komaki'], mejora: 'Sanguar Resin' };
  if (h === 'Rib' || clase === 'Belts') return { marcas: [['Scarlet Hide', 0], ['Incurable Hide', 35], ['Undying Hide', 50]], sangre: [clase === 'Belts' ? 'Bloodvial of Sevira' : 'Bloodvial of Eldra'], mejora: 'Sanguar Thread' };
  return undefined;
}

/** El Forgemark normal no se puede poner en items de más nivel; los Bloodmarks piden al menos 65. */
export const NIVEL_MAX_FORJA_BASE = 64;
export const NIVEL_MIN_SANGRE = 65;

/** Omens que garantizan un mod de un señor de Abyss (armas y joyería), con el tag de sus mods. */
export const OMENS_SEÑOR: ReadonlyArray<[omen: string, tag: string]> = [
  ['Omen of the Sovereign', 'ulaman_mod'], ['Omen of the Liege', 'amanamu_mod'], ['Omen of the Blackblooded', 'kurgal_mod'],
];
export const admiteSeñor = (clase: string): boolean => /^(Jawbone|Collarbone)$/.test(huesoDeClase(clase) ?? '');

// ------------------------------------------------------------------ pesos

interface Pesos {
  /** Peso de los tiers aceptables de cada objetivo. */
  w: number[];
  /** Peso total del grupo de cada objetivo (aceptables o no). */
  grupo: number[];
  /** Peso de prefijos y sufijos que no son de ningún grupo objetivo, y cuántos grupos son. */
  pref: number;
  suf: number;
  gPref: number;
  gSuf: number;
  /** Peso total del grupo de cada mod a evitar. */
  ev: number[];
}

function calcularPesos(pool: ModPob[], objetivos: ObjetivoPlan[], aceptados: Set<string>[], ilvl: number, minimo: number, evitar: EvitarPlan[]): Pesos {
  const p: Pesos = { w: objetivos.map(() => 0), grupo: objetivos.map(() => 0), pref: 0, suf: 0, gPref: 0, gSuf: 0, ev: evitar.map(() => 0) };
  const gp = new Set<string>();
  const gs = new Set<string>();
  for (const m of pool) {
    if (m.peso <= 0 || m.nivel > ilvl || m.nivel < minimo) continue;
    const i = objetivos.findIndex((o) => o.grupo === m.grupo && o.tipo === m.tipo);
    if (i >= 0) {
      p.grupo[i] += m.peso;
      if (aceptados[i].has(m.id)) p.w[i] += m.peso;
      continue;
    }
    const j = evitar.findIndex((o) => o.grupo === m.grupo && o.tipo === m.tipo);
    if (j >= 0) {
      p.ev[j] += m.peso;
    } else if (m.tipo === 'Prefix') {
      p.pref += m.peso;
      gp.add(m.grupo);
    } else if (m.tipo === 'Suffix') {
      p.suf += m.peso;
      gs.add(m.grupo);
    }
  }
  p.gPref = gp.size;
  p.gSuf = gs.size;
  return p;
}

/** Tiers de un grupo disponibles a este nivel, del mejor (T1) al peor. Con `poolCompleto`, también los que no salen con orbes. */
export function tiersObjetivo(pool: ModPob[], o: Pick<ObjetivoPlan, 'grupo' | 'tipo'>, ilvl: number): ModPob[] {
  const vistos = new Map<string, ModPob>();
  for (const m of pool) if (m.grupo === o.grupo && m.tipo === o.tipo && (m.peso > 0 || m.fuente) && saleANivel(m, ilvl)) vistos.set(m.id, m);
  return [...vistos.values()].sort((a, b) => b.nivel - a.nivel || b.id.localeCompare(a.id));
}

// ------------------------------------------------------------------ modelo

type Lado = 'Prefix' | 'Suffix' | undefined;
/** Resultado: pares [estado, probabilidad]. */
type Dist = Map<number, number>;
/** Reparto de niveles de un mod: pares [nivel, probabilidad]. */
type Reparto = Array<[number, number]>;

interface Accion {
  nombre: string;
  monedas: string[];
  coste: number;
  /** Lo que cuesta de verdad: `coste` puede llevar además el esfuerzo de usarla. */
  real: number;
  aplicar: (s: number) => Dist | undefined;
}

interface Opcion { a: number; coste: number; real: number; s: Int32Array; p: Float64Array; propio: number }

const N = 0, M = 1, R = 2;

interface Fijos { mascara: number; pref: number; suf: number; bloqueo: number }
const SIN_FIJOS: Fijos = { mascara: 0, pref: 0, suf: 0, bloqueo: 0 };

class Modelo {
  readonly k: number;
  /** Objetivos más mods a evitar: bits de `b`. */
  readonly total: number;
  readonly lleno: number;
  readonly mascPref: number;
  readonly mascSuf: number;
  /** Lo mismo con los mods a evitar (bits k en adelante), para `b`. */
  readonly mascPrefB: number;
  readonly mascSufB: number;
  readonly mascEv: number;
  acciones: Accion[] = [];
  opciones = new Map<number, Opcion[]>();
  /** Mods fracturados de cada estado: `f` es la posición en esta tabla y 0, los del item al empezar. */
  private readonly tablaFijos: Fijos[];
  private readonly numFijos = new Map<string, number>();
  private readonly tam: number;

  constructor(
    readonly objetivos: ObjetivoPlan[],
    /** Mods fracturados (no se pueden quitar): objetivos ya fijados y sobrantes fijos por lado. */
    fijos: Fijos,
    readonly evitar: EvitarPlan[] = [],
    /** Prefijos (y sufijos) que admite el item de raro: 3, o 2 en joyas. */
    readonly maxRaro = 3,
  ) {
    this.k = objetivos.length;
    this.total = this.k + evitar.length;
    this.lleno = (1 << this.k) - 1;
    this.mascPref = objetivos.reduce((a, o, i) => (o.tipo === 'Prefix' ? a | (1 << i) : a), 0);
    this.mascSuf = this.lleno & ~this.mascPref;
    const todos = (1 << this.total) - 1;
    this.mascPrefB = evitar.reduce((a, o, j) => (o.tipo === 'Prefix' ? a | (1 << (this.k + j)) : a), this.mascPref);
    this.mascSufB = todos & ~this.mascPrefB;
    this.mascEv = todos & ~this.lleno;
    this.tam = 3 * (this.lleno + 1) * (1 << this.total) * 32;
    this.tablaFijos = [fijos];
    this.numFijos.set(claveFijos(fijos), 0);
  }

  fijosDe(s: number): Fijos {
    return this.tablaFijos[Math.floor(s / this.tam)];
  }

  /** El mismo estado con otros mods fracturados. */
  conFijos(s: number, fijos: Fijos): number {
    const clave = claveFijos(fijos);
    let f = this.numFijos.get(clave);
    if (f === undefined) {
      f = this.tablaFijos.push(fijos) - 1;
      this.numFijos.set(clave, f);
    }
    return (s % this.tam) + f * this.tam;
  }

  /** Conseguidos todos los objetivos y ninguno de los mods a evitar presente. */
  terminado(s: number): boolean {
    const [, m, , , , b] = this.leer(s);
    return m === this.lleno && !(b & this.mascEv);
  }

  id(r: number, m: number, jp: number, js: number, d: number, b: number, f = 0): number {
    const nm = this.lleno + 1, nb = 1 << this.total;
    return ((((((r * nm + m) * nb + b) * 4 + jp) * 4 + js) << 1) | d) + f * this.tam;
  }

  leer(s: number): [r: number, m: number, jp: number, js: number, d: number, b: number, f: number] {
    const nm = this.lleno + 1, nb = 1 << this.total;
    const f = Math.floor(s / this.tam);
    s -= f * this.tam;
    const d = s & 1;
    let x = s >> 1;
    const js = x % 4; x = (x - js) / 4;
    const jp = x % 4; x = (x - jp) / 4;
    const b = x % nb; x = (x - b) / nb;
    const m = x % nm;
    return [(x - m) / nm, m, jp, js, d, b, f];
  }

  /** Añade un mod al azar. Solo del lado indicado si hay omen; `opciones` = entre cuántos se puede elegir. */
  anadir(s: number, pesos: Pesos, lado?: Lado, opciones = 1): Dist | undefined {
    const [r, m, jp, js, d, b, f] = this.leer(s);
    const max = r === R ? this.maxRaro : r === M ? 1 : 0;
    const hayP = bits(m & this.mascPref) + jp < max && lado !== 'Suffix';
    const hayS = bits(m & this.mascSuf) + js < max && lado !== 'Prefix';
    if (!hayP && !hayS) return undefined;
    // Cada sobrante ajeno ocupa un grupo: se descuenta el peso medio de un grupo de su lado.
    const ajenosP = jp - bits(b & this.mascPrefB), ajenosS = js - bits(b & this.mascSufB);
    const restoP = hayP ? Math.max(0, pesos.pref * (1 - (pesos.gPref ? ajenosP / pesos.gPref : 0))) : 0;
    const restoS = hayS ? Math.max(0, pesos.suf * (1 - (pesos.gSuf ? ajenosS / pesos.gSuf : 0))) : 0;
    const libres: Array<{ i: number; w: number; malo: number; pref: boolean }> = [];
    let totalP = restoP, totalS = restoS;
    for (let i = 0; i < this.k; i++) {
      if ((m | b) & (1 << i)) continue;
      const pref = (this.mascPref & (1 << i)) !== 0;
      if (pref ? !hayP : !hayS) continue;
      if (pref) totalP += pesos.grupo[i]; else totalS += pesos.grupo[i];
      libres.push({ i, w: pesos.w[i], malo: pesos.grupo[i] - pesos.w[i], pref });
    }
    // Un mod a evitar puede salir como cualquier otro: ocupa un hueco y hay que quitarlo.
    for (let j = 0; j < this.evitar.length; j++) {
      const bit = 1 << (this.k + j);
      if (b & bit) continue;
      const pref = (this.mascPrefB & bit) !== 0;
      if (pref ? !hayP : !hayS) continue;
      if (pref) totalP += pesos.ev[j]; else totalS += pesos.ev[j];
      libres.push({ i: this.k + j, w: 0, malo: pesos.ev[j], pref });
    }
    const total = totalP + totalS;
    if (total <= 0) return undefined;
    const dist: Dist = new Map();
    for (const pref of [true, false]) {
      const tl = pref ? totalP : totalS;
      if (tl <= 0) continue;
      const pLado = tl / total;
      const sobrante = (b2: number) => (pref ? this.id(r, m, jp + 1, js, d, b2, f) : this.id(r, m, jp, js + 1, d, b2, f));
      const suyos = libres.filter((l) => l.pref === pref).sort((a, c) => a.w - c.w);
      let acum = 0;
      let resto = 1;
      for (const l of suyos) {
        if (l.w <= 0) continue;
        // Con varias opciones se elige el objetivo más raro de los que salgan.
        const f0 = acum / tl, f1 = (acum + l.w) / tl;
        const p = (1 - f0) ** opciones - (1 - f1) ** opciones;
        acum += l.w;
        resto -= p;
        sumar(dist, this.id(r, m | (1 << l.i), jp, js, d, b, f), pLado * p);
      }
      // Un objetivo que sale en un tier peor bloquea su grupo. Con varias opciones se elige otro mod antes que ese.
      if (opciones === 1) {
        for (const l of suyos) {
          if (l.malo <= 0 || (l.i < this.k && this.k > MAX_CON_BLOQUEOS)) continue;
          resto -= l.malo / tl;
          sumar(dist, sobrante(b | (1 << l.i)), (pLado * l.malo) / tl);
        }
      }
      if (resto > 1e-12) sumar(dist, sobrante(b), pLado * resto);
    }
    return dist;
  }

  /** Quita un mod al azar (nunca los fracturados). */
  quitar(s: number, lado?: Lado): Dist | undefined {
    const [r, m, jp, js, d, b, f] = this.leer(s);
    const fijos = this.fijosDe(s);
    const quitables: Array<[number, number]> = [];
    for (let i = 0; i < this.k; i++) {
      const bit = 1 << i;
      if (!(m & bit) || fijos.mascara & bit) continue;
      const pref = (this.mascPref & bit) !== 0;
      if (lado && (lado === 'Prefix') !== pref) continue;
      quitables.push([this.id(r, m & ~bit, jp, js, d, b, f), 1]);
    }
    for (const pref of [true, false]) {
      if (lado && (lado === 'Prefix') !== pref) continue;
      let n = pref ? jp - fijos.pref : js - fijos.suf;
      const menos = (b2: number) => (pref ? this.id(r, m, jp - 1, js, d, b2, f) : this.id(r, m, jp, js - 1, d, b2, f));
      const suLado = b & (pref ? this.mascPrefB : this.mascSufB) & ~fijos.bloqueo;
      for (let i = 0; i < this.total && n > 0; i++) {
        if (!(suLado & (1 << i))) continue;
        quitables.push([menos(b & ~(1 << i)), 1]);
        n--;
      }
      if (n > 0) quitables.push([menos(b), n]);
    }
    const total = quitables.reduce((a, [, x]) => a + x, 0);
    if (total === 0) return undefined;
    const dist: Dist = new Map();
    for (const [e, x] of quitables) sumar(dist, e, x / total);
    return dist;
  }

  /** Lleva fracturado algo que no se puede quitar y que impide el resultado: solo queda tirar la base. */
  perdido(s: number): boolean {
    const f = this.fijosDe(s);
    return f.bloqueo !== 0 || f.pref + bits(this.mascPref) > this.maxRaro || f.suf + bits(this.mascSuf) > this.maxRaro;
  }

  conRareza(s: number, r: number): number {
    const [, m, jp, js, d, b, f] = this.leer(s);
    return this.id(r, m, jp, js, d, b, f);
  }

  /** Omen of Whittling: quita el mod de menor nivel. `niveles` da el reparto de niveles de cada objetivo y de un sobrante. */
  quitarMenor(s: number, niveles: { objetivo: Reparto[]; pref: Reparto; suf: Reparto }): Dist | undefined {
    const [r, m, jp, js, d, b, f] = this.leer(s);
    const fijos = this.fijosDe(s);
    const grupos: Array<{ n: number; niveles: Reparto; s: number }> = [];
    for (let i = 0; i < this.k; i++) {
      const bit = 1 << i;
      if (m & bit && !(fijos.mascara & bit)) grupos.push({ n: 1, niveles: niveles.objetivo[i], s: this.id(r, m & ~bit, jp, js, d, b, f) });
    }
    for (const pref of [true, false]) {
      let n = pref ? jp - fijos.pref : js - fijos.suf;
      const suyo = pref ? niveles.pref : niveles.suf;
      const menos = (b2: number) => (pref ? this.id(r, m, jp - 1, js, d, b2, f) : this.id(r, m, jp, js - 1, d, b2, f));
      const suLado = b & (pref ? this.mascPrefB : this.mascSufB) & ~fijos.bloqueo;
      for (let i = 0; i < this.total && n > 0; i++) {
        if (!(suLado & (1 << i))) continue;
        grupos.push({ n: 1, niveles: suyo, s: menos(b & ~(1 << i)) });
        n--;
      }
      if (n > 0) grupos.push({ n, niveles: suyo, s: menos(b) });
    }
    if (!grupos.length) return undefined;
    // Probabilidad de que cada mod sea el de menor nivel; los empates se reparten a medias.
    const porEncima = (x: Reparto, l: number) => { let p = 0; for (const [n, q] of x) p += n > l ? q : n === l ? q / 2 : 0; return p; };
    const pesos = grupos.map((g, i) => g.n * g.niveles.reduce((a, [l, p]) => a + p * grupos.reduce((x, o, j) => x * porEncima(o.niveles, l) ** (o.n - (i === j ? 1 : 0)), 1), 0));
    const total = pesos.reduce((a, x) => a + x, 0);
    if (total <= 0) return undefined;
    const dist: Dist = new Map();
    grupos.forEach((g, i) => sumar(dist, g.s, pesos[i] / total));
    return dist;
  }

  /** Encadena: aplica `f` a cada resultado. Si en alguno no se puede, ese resultado se queda como está. */
  luego(dist: Dist | undefined, f: (s: number) => Dist | undefined): Dist | undefined {
    if (!dist) return undefined;
    const salida: Dist = new Map();
    for (const [s, p] of dist) {
      const sig = f(s);
      if (!sig) sumar(salida, s, p);
      else for (const [s2, p2] of sig) sumar(salida, s2, p * p2);
    }
    return salida;
  }

  opcionesDe(s: number): Opcion[] {
    let lista = this.opciones.get(s);
    if (lista) return lista;
    lista = [];
    if (!this.terminado(s) && !this.perdido(s)) {
      this.acciones.forEach((accion, a) => {
        const dist = accion.aplicar(s);
        if (!dist) return;
        const propio = dist.get(s) ?? 0;
        if (propio > 1 - 1e-9) return;
        const otros = [...dist].filter(([e]) => e !== s);
        lista!.push({
          a, coste: accion.coste, real: accion.real, propio,
          s: Int32Array.from(otros.map(([e]) => e)),
          p: Float64Array.from(otros.map(([, p]) => p)),
        });
      });
    }
    this.opciones.set(s, lista);
    return lista;
  }

  alcanzables(inicio: number): number[] {
    const vistos = new Set([inicio]);
    const cola = [inicio];
    for (let i = 0; i < cola.length; i++) {
      for (const o of this.opcionesDe(cola[i])) for (const e of o.s) if (!vistos.has(e)) { vistos.add(e); cola.push(e); }
    }
    return cola;
  }
}

const claveFijos = (x: Fijos): string => `${x.mascara}|${x.pref}|${x.suf}|${x.bloqueo}`;

function bits(x: number): number {
  let n = 0;
  for (; x; x &= x - 1) n++;
  return n;
}

function sumar(d: Dist, s: number, p: number) {
  if (p > 0) d.set(s, (d.get(s) ?? 0) + p);
}

// ------------------------------------------------------------------ resolución

/** Los estados alcanzables y sus opciones en vectores planos: se recorren miles de veces. */
interface Grafo {
  estados: number[];
  pos: Map<number, number>;
  hecho: Uint8Array;
  /** Opciones del estado i: de opDe[i] a opDe[i + 1]. */
  opDe: Int32Array;
  coste: Float64Array;
  /** El coste sin el esfuerzo. */
  real: Float64Array;
  /** Probabilidad de salir del estado con esa opción. */
  sale: Float64Array;
  /** Resultados de la opción o: de resDe[o] a resDe[o + 1]. */
  resDe: Int32Array;
  resP: Float64Array;
  resI: Int32Array;
  /** Orden de recorrido: primero los estados más cerca del final. */
  orden: Int32Array;
  /**
   * Tramos de `orden` entre los que no se vuelve atrás (fracturar, profanar y subir de rareza no se deshacen): cada uno
   * se resuelve entero antes de pasar al siguiente.
   */
  capas: Array<[desde: number, hasta: number]>;
}

function grafo(mod: Modelo, estados: number[]): Grafo {
  const pos = new Map(estados.map((s, i) => [s, i]));
  const conseguidos = estados.map((s) => mod.leer(s)[1]);
  const hecho = Uint8Array.from(estados, (s) => (mod.terminado(s) ? 1 : 0));
  const opDe = new Int32Array(estados.length + 1);
  const coste: number[] = [], real: number[] = [], sale: number[] = [], resDe: number[] = [0], resP: number[] = [], resI: number[] = [];
  estados.forEach((s, i) => {
    for (const o of mod.opcionesDe(s)) {
      coste.push(o.coste);
      real.push(o.real);
      sale.push(1 - o.propio);
      for (let j = 0; j < o.s.length; j++) { resP.push(o.p[j]); resI.push(pos.get(o.s[j])!); }
      resDe.push(resP.length);
    }
    opDe[i + 1] = coste.length;
  });
  const capa = estados.map((s) => { const [r, , , , d, , f] = mod.leer(s); return (f ? 0 : 1) * 1e6 + f * 10 + (R - r) * 2 + (1 - d); });
  const orden = Int32Array.from(estados.map((_, i) => i).sort((a, b) => capa[a] - capa[b] || bits(conseguidos[b]) - bits(conseguidos[a])));
  const capas: Grafo['capas'] = [];
  for (let k = 0, desde = 0; k < orden.length; k++) {
    if (k + 1 < orden.length && capa[orden[k + 1]] === capa[orden[k]]) continue;
    capas.push([desde, k + 1]);
    desde = k + 1;
  }
  return {
    estados, pos, hecho, opDe, orden, capas,
    coste: Float64Array.from(coste), real: Float64Array.from(real), sale: Float64Array.from(sale),
    resDe: Int32Array.from(resDe), resP: Float64Array.from(resP), resI: Int32Array.from(resI),
  };
}

/**
 * Coste mínimo desde cada estado si empezar de nuevo cuesta `reinicio`. Escribe la opción elegida en `pol`
 * (número de opción dentro del grafo, o -1 para empezar con otra base) y parte de los valores de `v`.
 */
function resolver(g: Grafo, reinicio: number, sinReinicio: number, v: Float64Array, pol: Int32Array): void {
  const fijo = g.pos.get(sinReinicio) ?? -1;
  // Los estados terminados valen 0 desde el principio: si no, la primera vuelta no ve ningún cambio y se para.
  for (let i = 0; i < v.length; i++) if (g.hecho[i]) v[i] = 0;
  for (const [desde, hasta] of g.capas) for (let vuelta = 0; vuelta < 3000; vuelta++) {
    let cambio = 0;
    for (let k = desde; k < hasta; k++) {
      const i = g.orden[k];
      if (g.hecho[i]) { v[i] = 0; continue; }
      let mejor = i === fijo ? Infinity : reinicio;
      let cual = -1;
      for (let o = g.opDe[i]; o < g.opDe[i + 1]; o++) {
        let c = g.coste[o];
        for (let j = g.resDe[o]; j < g.resDe[o + 1]; j++) c += g.resP[j] * v[g.resI[j]];
        c /= g.sale[o];
        if (c < mejor - 1e-12) { mejor = c; cual = o; }
      }
      if (mejor === Infinity) mejor = reinicio;
      const dif = Math.abs(mejor - v[i]) / Math.max(1e-9, mejor);
      if (dif > cambio) cambio = dif;
      v[i] = mejor;
      pol[i] = cual;
    }
    if (cambio < 1e-5) break;
    // Entre dos búsquedas de la mejor opción, varias vueltas baratas con la ya elegida: se llega antes al mismo sitio.
    for (let extra = 0; extra < 20; extra++) {
      let mueve = 0;
      for (let k = desde; k < hasta; k++) {
        const i = g.orden[k], o = pol[i];
        if (g.hecho[i] || o < 0) continue;
        let c = g.coste[o];
        for (let j = g.resDe[o]; j < g.resDe[o + 1]; j++) c += g.resP[j] * v[g.resI[j]];
        c /= g.sale[o];
        const dif = Math.abs(c - v[i]) / Math.max(1e-9, c);
        if (dif > mueve) mueve = dif;
        v[i] = c;
      }
      if (mueve < 1e-6) break;
    }
  }
}

/** Para una política fija: coste hasta acabar o reiniciar (`c`) y probabilidad de reiniciar (`q`) de cada estado. */
function evaluar(g: Grafo, pol: Int32Array, c: Float64Array, q: Float64Array): void {
  for (let i = 0; i < pol.length; i++) if (g.hecho[i] || pol[i] < 0) { c[i] = 0; q[i] = g.hecho[i] ? 0 : 1; }
  for (const [desde, hasta] of g.capas) for (let vuelta = 0; vuelta < 20000; vuelta++) {
    let cambio = 0;
    for (let k = desde; k < hasta; k++) {
      const i = g.orden[k];
      const o = pol[i];
      if (g.hecho[i] || o < 0) continue;
      let nc = g.coste[o], nq = 0;
      for (let j = g.resDe[o]; j < g.resDe[o + 1]; j++) { nc += g.resP[j] * c[g.resI[j]]; nq += g.resP[j] * q[g.resI[j]]; }
      nc /= g.sale[o]; nq /= g.sale[o];
      const dif = Math.max(Math.abs(nc - c[i]) / Math.max(1e-9, nc), Math.abs(nq - q[i]));
      if (dif > cambio) cambio = dif;
      c[i] = nc; q[i] = nq;
    }
    if (cambio < 1e-7) break;
  }
}

/** Coste esperado desde una base nueva, contando que se puede tirar y empezar otra vez. */
function costeDesdeBase(mod: Modelo, base: number, precioBase: number): { coste: number; g: Grafo; pol: Int32Array; v: Float64Array } | undefined {
  const g = grafo(mod, mod.alcanzables(base));
  if (!g.hecho.includes(1)) return undefined;
  const i = g.pos.get(base)!;
  const n = g.estados.length;
  const v = new Float64Array(n), c = new Float64Array(n), q = new Float64Array(n);
  const pol = new Int32Array(n);
  // Iteración de políticas sobre el coste de reiniciar: cada política se evalúa exacta y se vuelve a optimizar.
  // Se empieza con un reinicio barato y se sube hasta que cuadre con lo que sale: con uno carísimo, los estados sin
  // salida (un hueso ya gastado sin suerte) se quedarían dando vueltas con orbes baratos en vez de tirar la base.
  let total = Math.max(precioBase, g.coste.reduce((a, x) => (x > 0 && x < a ? x : a), 1), 1e-6) * 10;
  for (; total < SIN_RUTA; total *= 10) {
    resolver(g, total + precioBase, base, v, pol);
    evaluar(g, pol, c, q);
    if (q[i] <= 1 - 1e-9 && (c[i] + q[i] * precioBase) / (1 - q[i]) <= total * 10) break;
  }
  total = Math.min(total, SIN_RUTA);
  const elegida = new Int32Array(n);
  let hay = false;
  for (let vuelta = 0; vuelta < 30; vuelta++) {
    resolver(g, total + precioBase, base, v, pol);
    evaluar(g, pol, c, q);
    if (q[i] > 1 - 1e-9) break;
    const nuevo = (c[i] + q[i] * precioBase) / (1 - q[i]);
    const mejora = total - nuevo;
    // El primer total es un tanteo, no lo que cuesta ninguna ruta: puede quedarse corto y hay que cambiarlo siempre.
    const primera = !hay;
    if (primera || mejora > 0) { elegida.set(pol); hay = true; total = nuevo; }
    if (!primera && mejora <= 1e-3 * total) break;
  }
  return hay ? { coste: total, g, pol: elegida, v } : undefined;
}

/** Política: la opción (número dentro del grafo) elegida en cada estado. */
interface Politica { g: Grafo; pol: Int32Array<ArrayBufferLike> }

/** Opción elegida para el estado, como índice en `opcionesDe`; -1 = empezar con otra base. */
function opcion({ g, pol }: Politica, s: number): number {
  const i = g.pos.get(s);
  return i === undefined || pol[i] < 0 ? -1 : pol[i] - g.opDe[i];
}

interface Visita { m: Modelo; s: number; o: number; n: number }

/**
 * Número de fase por lo conseguido, de la primera a la última. El mágico con dos objetivos es raro y va con el de uno; con
 * un mod fracturado solo se separa el último objetivo, porque hasta ahí se hace siempre lo mismo.
 */
function numeroFase(rareza: number, conseguidos: number, fijado: boolean, total: number): number {
  if (rareza !== R) return Math.min(conseguidos, 1);
  return fijado ? 200 + (conseguidos >= total - 1 ? 1 : 0) : 100 + conseguidos;
}

const hayFijos = (f: Fijos): boolean => claveFijos(f) !== claveFijos(SIN_FIJOS);

/** Del menor al mayor valor, sin los que apenas salen. */
function rangoHabitual(usos: Map<number, number>): [number, number] {
  const total = [...usos.values()].reduce((a, x) => a + x, 0);
  const buenos = [...usos].filter(([, n]) => n >= 0.05 * total).map(([x]) => x);
  return [Math.min(...buenos), Math.max(...buenos)];
}

/**
 * Agrupa los estados por los que pasa la simulación. De cada fase salen sus materiales y, con las probabilidades exactas
 * de cada paso, cuántas veces se avanza, se vuelve atrás o se tira la base.
 */
function agruparFases(mod: Modelo, politica: Politica, visitas: Visita[], crafteos: number, precioBase: number): FasePlan[] {
  interface Uso { x: Opcion; n: number; normal: number; mascaras: Map<number, number>; huecos: Map<number, number> }
  interface Grupo { coste: number; mascaras: Map<number, number>; usos: Map<number, Uso>; salidas: Map<number, number> }
  const BASE = -1, FIN = Infinity;
  const mas = (m: Map<number, number>, k: number, n: number) => m.set(k, (m.get(k) ?? 0) + n);
  const numero = (s: number) => { const [r, m] = mod.leer(s); return numeroFase(r, bits(m), hayFijos(mod.fijosDe(s)), mod.k); };
  // Una fase de raro en la que apenas se gasta se une a la anterior: sola, estorba.
  const gasto = new Map<number, number>();
  for (const v of visitas) mas(gasto, v.o < 0 ? 0 : numero(v.s), v.n * (v.o < 0 ? precioBase : mod.opcionesDe(v.s)[v.o].real));
  const total = [...gasto.values()].reduce((a, x) => a + x, 0);
  const une = new Map<number, number>();
  for (const f of [...gasto.keys()].sort((a, b) => a - b)) {
    const previa = Math.max(...[...une.values()].filter((x) => x >= 100));
    une.set(f, f > 100 && f < 200 && previa > 0 && gasto.get(f)! < 0.05 * total ? previa : f);
  }
  // Y si en la primera de raro ya se intenta fijar un mod sin gastar casi nada, va con la siguiente, que hace lo mismo.
  const fijan = new Set(visitas.filter((v) => v.o >= 0 && mod.acciones[mod.opcionesDe(v.s)[v.o].a].nombre.startsWith('Fracturing Orb')).map((v) => une.get(numero(v.s))));
  const [r1, r2] = [...new Set(une.values())].filter((f) => f >= 100 && f < 200).sort((a, b) => a - b);
  if (r2 && fijan.has(r1) && fijan.has(r2) && gasto.get(r1)! < 0.05 * total) for (const [f, x] of une) if (x === r1) une.set(f, r2);
  const fase = (s: number) => { const f = numero(s); return une.get(f) ?? f; };
  const grupos = new Map<number, Grupo>();
  const grupo = (f: number) => {
    let g = grupos.get(f);
    if (!g) grupos.set(f, (g = { coste: 0, mascaras: new Map(), usos: new Map(), salidas: new Map() }));
    return g;
  };
  for (const v of visitas) {
    if (v.o < 0) { grupo(0).coste += v.n * precioBase; continue; }
    const f = fase(v.s);
    const g = grupo(f);
    const x = mod.opcionesDe(v.s)[v.o];
    const [r, m, jp, js] = mod.leer(v.s);
    g.coste += v.n * x.real;
    mas(g.mascaras, m, v.n);
    let u = g.usos.get(x.a);
    if (!u) g.usos.set(x.a, (u = { x, n: 0, normal: 0, mascaras: new Map(), huecos: new Map() }));
    u.n += v.n;
    if (r === N) u.normal += v.n;
    mas(u.mascaras, m, v.n);
    mas(u.huecos, (r === R ? 2 * mod.maxRaro : 2) - bits(m) - jp - js, v.n);
    x.s.forEach((e, i) => {
      const destino = mod.terminado(e) ? FIN : opcion(politica, e) < 0 ? BASE : fase(e);
      if (destino !== f) mas(g.salidas, destino, v.n * x.p[i]);
    });
  }
  const entradas = (f: number) => {
    let n = f === 0 ? crafteos : 0;
    for (const g of grupos.values()) n += (g.salidas.get(f) ?? 0) + (f === 0 ? (g.salidas.get(BASE) ?? 0) : 0);
    return n / Math.max(1, crafteos);
  };
  const orden = [...grupos.keys()].sort((a, b) => a - b);
  return orden.map((f) => {
    const g = grupos.get(f)!;
    const salidas = [...g.salidas];
    const salen = salidas.reduce((a, [, n]) => a + n, 0) || 1;
    const atras = new Map<number, number>();
    for (const [d, n] of salidas) if (d !== BASE && d < f) mas(atras, Math.max(0, orden.filter((o) => o <= d).length - 1), n / salen);
    const [peor] = [...atras].sort((a, b) => b[1] - a[1]);
    const habituales = [...g.mascaras].filter(([, n]) => n >= 0.03 * [...g.mascaras.values()].reduce((a, x) => a + x, 0)).map(([m]) => m);
    return {
      claves: [...une].filter(([, x]) => x === f).map(([x]) => x),
      rareza: f >= 100 ? 'Rare' : 'Magic', fijado: f >= 200,
      meta: f === 200 ? mod.k - 1 : f === 201 ? mod.k : Math.min(mod.k, Math.max(...[...une].filter(([, x]) => x === f).map(([x]) => x % 100)) + 1),
      fija: f < 200 && salidas.reduce((a, [d, n]) => (d >= 200 && d !== FIN ? a + n : a), 0) > 0.5 * salidas.reduce((a, [d, n]) => (d > f ? a + n : a), 0),
      entradas: entradas(f), coste: g.coste / Math.max(1, crafteos),
      exito: salidas.reduce((a, [d, n]) => (d > f ? a + n : a), 0) / salen,
      aBase: (g.salidas.get(BASE) ?? 0) / salen,
      ...(peor ? { atras: { fase: peor[0], prob: peor[1] } } : {}),
      acciones: [...g.usos.values()].sort((a, b) => Number(b.normal > 0.95 * b.n) - Number(a.normal > 0.95 * a.n) || b.n - a.n).map((u) => {
        const mascaras = [...u.mascaras].filter(([m, n]) => n >= 0.03 * u.n && habituales.includes(m)).map(([m]) => m).sort((a, b) => a - b);
        const a = mod.acciones[u.x.a];
        return {
          accion: a.nombre, monedas: a.monedas, usos: u.n / Math.max(1, crafteos), coste: a.real, normal: u.normal > 0.95 * u.n,
          ...(mascaras.length && mascaras.length < habituales.length ? { mascaras } : {}), huecos: rangoHabitual(u.huecos),
        };
      }),
    };
  });
}

/** La fase en la que está un item, por su posición; -1 si la ruta no pasa por ahí. */
export function faseDe(fases: readonly FasePlan[], c: EstadoCrafteo, objetivos: ObjetivoPlan[]): number {
  const { estado, fijos } = estadoDeItem(c, objetivos);
  const clave = numeroFase(estado.rareza === 'Rare' ? R : M, bits(estado.mascara), hayFijos(fijos), objetivos.length);
  return fases.findIndex((f) => f.claves.includes(clave));
}

/** Generador reproducible: el mismo plan da siempre las mismas cifras. */
function aleatorio(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ acciones del juego

interface Contexto {
  mods: RespuestaModsPob;
  clase: string;
  ilvl: number;
  objetivos: ObjetivoPlan[];
  aceptados: Set<string>[];
  evitar: EvitarPlan[];
  /** Precio de una moneda en la divisa primaria, o undefined si no se conoce. */
  precio: (nombre: string) => number | undefined;
  /** Lo que cuenta de más cada orbe al elegir la ruta. */
  esfuerzo?: number;
}

/** Orbes, esencias y huesos que hay que usar a mano; los omens se activan aparte y no cuentan. */
const manipulaciones = (monedas: readonly string[]): number => monedas.filter((m) => !m.startsWith('Omen of ')).length;

/**
 * Acciones posibles con su precio. Para la ruta basta la esencia más barata de cada objetivo y no valen las que no
 * tienen precio; con `todas`, para enseñarlas en una tabla, entran todas y las que no tienen precio llevan coste NaN.
 */
function crearAcciones(mod: Modelo, ctx: Contexto, todas = false): string[] {
  const sinPrecio = new Set<string>();
  const cachePesos = new Map<number, Pesos>();
  const pesos = (minimo: number) => {
    let p = cachePesos.get(minimo);
    if (!p) cachePesos.set(minimo, (p = calcularPesos(ctx.mods.pool, ctx.objetivos, ctx.aceptados, ctx.ilvl, minimo, ctx.evitar)));
    return p;
  };
  const poner = (nombre: string, monedas: string[], aplicar: Accion['aplicar']) => {
    let coste = 0;
    for (const m of monedas) {
      const c = ctx.precio(m);
      if (c === undefined) {
        sinPrecio.add(m);
        if (!todas) return;
        coste = NaN;
      } else coste += c;
    }
    mod.acciones.push({ nombre, monedas, coste: coste + (ctx.esfuerzo ?? 0) * manipulaciones(monedas), real: coste, aplicar });
  };
  const si = (rareza: number, f: (s: number) => Dist | undefined) => (s: number) => (mod.leer(s)[0] === rareza ? f(s) : undefined);
  const LADOS = [['Sinistral', 'Prefix'], ['Dextral', 'Suffix']] as const;

  // Nivel mínimo de mod de las versiones Greater y Perfect.
  const bajos: Array<[string, number]> = [['', 0], ['Greater ', 44], ['Perfect ', 70]];
  const altos: Array<[string, number]> = [['', 0], ['Greater ', 35], ['Perfect ', 50]];

  for (const [v, min] of bajos) {
    if (min > ctx.ilvl) continue;
    poner(`${v}Orb of Transmutation`, [`${v}Orb of Transmutation`], si(N, (s) => mod.anadir(mod.conRareza(s, M), pesos(min))));
    poner(`${v}Orb of Augmentation`, [`${v}Orb of Augmentation`], si(M, (s) => mod.anadir(s, pesos(min))));
  }
  poner('Orb of Alchemy', ['Orb of Alchemy'], si(N, (s) => {
    let d: Dist | undefined = new Map([[mod.conRareza(s, R), 1]]);
    for (let i = 0; i < 4; i++) d = mod.luego(d, (e) => mod.anadir(e, pesos(0)));
    return d;
  }));

  // Con omen, la alquimia llena un lado y el resto de los 4 mods va al otro.
  for (const [o, lado] of LADOS) {
    const otro: Lado = lado === 'Prefix' ? 'Suffix' : 'Prefix';
    poner(`Orb of Alchemy + Omen of ${o} Alchemy`, ['Orb of Alchemy', `Omen of ${o} Alchemy`], si(N, (s) => {
      let d: Dist | undefined = new Map([[mod.conRareza(s, R), 1]]);
      for (let i = 0; i < 4; i++) d = mod.luego(d, (e) => mod.anadir(e, pesos(0), i < mod.maxRaro ? lado : otro));
      return d;
    }));
  }

  const niveles = perezoso(() => {
    const pool = ctx.mods.pool.filter((m) => m.peso > 0 && m.nivel <= ctx.ilvl);
    // Los sobrantes suelen venir de orbes Greater o Perfect: suponerles un nivel alto da cifras prudentes.
    const lado = (t: TipoAfijoPob) => {
      const suyos = pool.filter((m) => m.tipo === t);
      const altos = suyos.filter((m) => m.nivel >= 50);
      return reparto(altos.length ? altos : suyos);
    };
    return {
      objetivo: ctx.objetivos.map((o, i) => reparto(tiersObjetivo(poolCompleto(ctx.mods), o, ctx.ilvl).filter((m) => ctx.aceptados[i].has(m.id)))),
      pref: lado('Prefix'), suf: lado('Suffix'),
    };
  });

  for (const [v, min] of altos) {
    if (min > ctx.ilvl) continue;
    const ex = `${v}Exalted Orb`, ch = `${v}Chaos Orb`, p = pesos(min);
    poner(`${v}Regal Orb`, [`${v}Regal Orb`], si(M, (s) => mod.anadir(mod.conRareza(s, R), p)));
    poner(ex, [ex], si(R, (s) => mod.anadir(s, p)));
    poner(`${ex} + Omen of Greater Exaltation`, [ex, 'Omen of Greater Exaltation'], si(R, (s) => mod.luego(mod.anadir(s, p), (e) => mod.anadir(e, p))));
    poner(ch, [ch], si(R, (s) => mod.luego(mod.quitar(s), (e) => mod.anadir(e, p))));
    poner(`${ch} + Omen of Whittling`, [ch, 'Omen of Whittling'], si(R, (s) => mod.luego(mod.quitarMenor(s, niveles()), (e) => mod.anadir(e, p))));
    for (const [o, lado] of LADOS) {
      poner(`${v}Regal Orb + Omen of ${o} Coronation`, [`${v}Regal Orb`, `Omen of ${o} Coronation`], si(M, (s) => mod.anadir(mod.conRareza(s, R), p, lado)));
      poner(`${ex} + Omen of ${o} Exaltation`, [ex, `Omen of ${o} Exaltation`], si(R, (s) => mod.anadir(s, p, lado)));
      poner(`${ch} + Omen of ${o} Erasure`, [ch, `Omen of ${o} Erasure`], si(R, (s) => mod.luego(mod.quitar(s, lado), (e) => mod.anadir(e, p))));
    }
  }

  // Annulment también funciona sobre mágicos; con un omen, solo quita de un lado.
  poner('Orb of Annulment', ['Orb of Annulment'], (s) => (mod.leer(s)[0] === N ? undefined : mod.quitar(s)));
  poner('Orb of Annulment + Omen of Greater Annulment', ['Orb of Annulment', 'Omen of Greater Annulment'],
    si(R, (s) => mod.luego(mod.quitar(s), (e) => mod.quitar(e))));
  for (const [o, lado] of LADOS) {
    poner(`Orb of Annulment + Omen of ${o} Annulment`, ['Orb of Annulment', `Omen of ${o} Annulment`], si(R, (s) => mod.quitar(s, lado)));
  }

  // Esencias, aleaciones y líquidos que dan un objetivo en un tier aceptable.
  const porNombre = new Map<string, EsenciaPob[]>();
  for (const e of ctx.mods.esencias) porNombre.set(e.nombre, [...(porNombre.get(e.nombre) ?? []), e]);
  const pool = poolCompleto(ctx.mods);
  const peores = ctx.objetivos.map((o) => {
    const tiers = tiersObjetivo(pool, o, ctx.ilvl);
    return tiers[Math.min(o.tierMin, tiers.length) - 1];
  });
  /** Añade el mod de la esencia. Si puede dar varios, uno al azar de los que caben. */
  const garantizar = (variantes: EsenciaPob[], s: number): Dist | undefined => {
    const [r, m, jp, js, d, b, f] = mod.leer(s);
    const salidas: number[] = [];
    for (const { mod: v } of variantes) {
      const mismo = (o: { grupo: string; tipo: TipoAfijoPob }) => o.grupo === v.grupo && (!v.tipo || o.tipo === v.tipo);
      const i = ctx.objetivos.findIndex(mismo);
      const j = ctx.evitar.findIndex(mismo);
      const bit = i >= 0 ? 1 << i : j >= 0 ? 1 << (mod.k + j) : 0;
      if ((i >= 0 && m & bit) || b & bit) continue;
      const pref = (i >= 0 ? ctx.objetivos[i].tipo : v.tipo) === 'Prefix';
      if ((pref ? bits(m & mod.mascPref) + jp : bits(m & mod.mascSuf) + js) >= mod.maxRaro) continue;
      if (i >= 0 && daObjetivo({ mod: v }, ctx.objetivos[i], peores[i])) salidas.push(mod.id(r, m | bit, jp, js, d, b, f));
      else salidas.push(mod.id(r, m, jp + (pref ? 1 : 0), js + (pref ? 0 : 1), d, b | bit, f));
    }
    if (!salidas.length) return undefined;
    const dist: Dist = new Map();
    for (const e of salidas) sumar(dist, e, 1 / salidas.length);
    return dist;
  };
  const elegidas = new Map<string, EsenciaPob[]>();
  ctx.objetivos.forEach((obj, i) => {
    const validas = [...porNombre].filter(([, v]) => v.some((e) => daObjetivo(e, obj, peores[i])));
    for (const deRaro of [false, true]) {
      const suyas = validas.filter(([n]) => esEsenciaDeRaro(n) === deRaro);
      if (todas) {
        for (const [n, v] of suyas) elegidas.set(n, v);
        continue;
      }
      const conPrecio = suyas.filter(([n]) => { const c = ctx.precio(n); if (c === undefined) sinPrecio.add(n); return c !== undefined; });
      // Si da uno de varios mods, hacen falta más de media.
      const [barata] = conPrecio.sort(([a, x], [b, y]) => ctx.precio(a)! * x.length - ctx.precio(b)! * y.length);
      if (barata) elegidas.set(barata[0], barata[1]);
    }
  });
  for (const [nombre, variantes] of elegidas) {
    if (!esEsenciaDeRaro(nombre)) {
      poner(nombre, [nombre], si(M, (s) => garantizar(variantes, mod.conRareza(s, R))));
      continue;
    }
    // Necesita hueco de su tipo después de quitar: si su lado está lleno, hace falta el omen de ese lado.
    const usar = (s: number, lado?: Lado) => {
      const quitado = mod.quitar(s, lado);
      if (!quitado || [...quitado.keys()].some((e) => !garantizar(variantes, e))) return undefined;
      return mod.luego(quitado, (e) => garantizar(variantes, e));
    };
    poner(nombre, [nombre], si(R, (s) => usar(s)));
    for (const [o, lado] of LADOS) {
      poner(`${nombre} + Omen of ${o} Crystallisation`, [nombre, `Omen of ${o} Crystallisation`], si(R, (s) => usar(s, lado)));
    }
  }

  // Huesos de Abyss: añaden un mod a elegir entre tres, una sola vez por item. Con el item lleno, antes quitan uno.
  const hueso = huesoDeClase(ctx.clase);
  if (hueso) {
    const abyss = ctx.mods.abyss ?? [];
    const calcular = (lista: ModPob[], min: number) => calcularPesos(lista, ctx.objetivos, ctx.aceptados, ctx.ilvl, min, ctx.evitar);
    const señores = OMENS_SEÑOR.filter(([, tag]) => admiteSeñor(ctx.clase) && abyss.some((m) => m.tags.includes(tag) && ctx.aceptados.some((a) => a.has(m.id))));
    // Para joyas solo existe Preserved Cranium.
    const tipos: Array<[string, number]> = hueso === 'Cranium' ? [['Preserved', 0]] : [...(ctx.ilvl <= 64 ? [['Gnawed', 0] as [string, number]] : []), ['Preserved', 0], ['Ancient', 40]];
    for (const [t, min] of tipos) {
      const nombre = `${t} ${hueso}`;
      const pesosHueso = calcular([...ctx.mods.pool, ...abyss], min);
      const normal = (e: number, lado?: Lado) => mod.anadir(e, pesosHueso, lado, 3);
      const profanar = (s: number, lado?: Lado, revelar = normal): Dist | undefined => {
        const [, m, jp, js, d] = mod.leer(s);
        if (d) return undefined;
        const lleno = bits(m) + jp + js >= 2 * mod.maxRaro;
        const marcar = (e: number) => { const [r2, m2, jp2, js2, , b2, f2] = mod.leer(e); return mod.id(r2, m2, jp2, js2, 1, b2, f2); };
        const base: Dist | undefined = lleno ? mod.quitar(s, lado) : new Map([[s, 1]]);
        if (!base) return undefined;
        const salida: Dist = new Map();
        for (const [e, p] of base) {
          const sig = revelar(e, lado);
          if (!sig) return undefined;
          for (const [e2, p2] of sig) sumar(salida, marcar(e2), p * p2);
        }
        return salida;
      };
      poner(nombre, [nombre], si(R, (s) => profanar(s)));
      // El omen se cobra en cada intento, aunque las primeras opciones ya sirvan: cifra prudente.
      poner(`${nombre} + Omen of Abyssal Echoes`, [nombre, 'Omen of Abyssal Echoes'], si(R, (s) => profanar(s, undefined, (e) => {
        const sig = normal(e);
        return sig && volverATirar(mod, e, sig);
      })));
      for (const [o, lado] of LADOS) {
        poner(`${nombre} + Omen of ${o} Necromancy`, [nombre, `Omen of ${o} Necromancy`], si(R, (s) => profanar(s, lado)));
      }
      for (const [omen, tag] of señores) {
        const suyos = calcular(abyss.filter((m) => m.tags.includes(tag)), min);
        // Una de las tres opciones es del señor; si no es el objetivo, quedan las otras dos.
        poner(`${nombre} + ${omen}`, [nombre, omen], si(R, (s) => profanar(s, undefined, (e) => {
          const primera = mod.anadir(e, suyos);
          const resto = mod.anadir(e, pesosHueso, undefined, 2);
          if (!primera || !resto) return undefined;
          const antes = mod.leer(e)[1];
          const salida: Dist = new Map();
          for (const [x, p] of primera) {
            if (mod.leer(x)[1] !== antes) sumar(salida, x, p);
            else for (const [y, q] of resto) sumar(salida, y, p * q);
          }
          return salida;
        })));
      }
    }
  }

  // Fracturing Orb y forja: dejan mods fijos. Solo si el item no tiene ya alguno.
  {
    const libre = (s: number) => claveFijos(mod.fijosDe(s)) === claveFijos(SIN_FIJOS);
    poner('Fracturing Orb', ['Fracturing Orb'], si(R, (s) => {
      const [, m, jp, js, , b] = mod.leer(s);
      const n = bits(m) + jp + js;
      if (n < 4 || (!m && !todas) || !libre(s)) return undefined;
      const dist: Dist = new Map();
      for (let i = 0; i < mod.k; i++) if (m & (1 << i)) sumar(dist, mod.conFijos(s, { ...SIN_FIJOS, mascara: 1 << i }), 1 / n);
      for (const pref of [true, false]) {
        const lado = pref ? { pref: 1 } : { suf: 1 };
        const suyos = b & (pref ? mod.mascPrefB : mod.mascSufB);
        for (let i = 0; i < mod.total; i++) if (suyos & (1 << i)) sumar(dist, mod.conFijos(s, { ...SIN_FIJOS, ...lado, bloqueo: 1 << i }), 1 / n);
        sumar(dist, mod.conFijos(s, { ...SIN_FIJOS, ...lado }), ((pref ? jp : js) - bits(suyos)) / n);
      }
      return dist;
    }));

    const forja = mod.total <= MAX_CON_FORJA ? forjaDeClase(ctx.clase) : undefined;
    // Se marcan los sobrantes de un lado o todos: al reforjar, cada uno pasa a ser otro mod de su lado, ya fracturado.
    const reforjar = (s: number, np: number, ns: number, nuevo: (e: number, lado: TipoAfijoPob) => Dist | undefined): Dist | undefined => {
      const [r, m, jp, js, d, b, f] = mod.leer(s);
      if (!libre(s) || (np && np !== jp) || (ns && ns !== js)) return undefined;
      const quita = (np ? mod.mascPrefB : 0) | (ns ? mod.mascSufB : 0);
      let dist: Dist | undefined = new Map([[mod.id(r, m, jp - np, js - ns, d, b & ~quita, f), 1]]);
      for (let i = 0; i < np + ns; i++) dist = mod.luego(dist, (e) => nuevo(e, i < np ? 'Prefix' : 'Suffix'));
      if (!dist) return undefined;
      const salida: Dist = new Map();
      for (const [e, p] of dist) {
        const [, m2, jp2, js2, , b2] = mod.leer(e);
        sumar(salida, mod.conFijos(e, { mascara: m2 & ~m, pref: np ? jp2 : 0, suf: ns ? js2 : 0, bloqueo: b2 & quita }), p);
      }
      return salida;
    };
    for (const [nombre, min] of forja?.marcas ?? []) {
      if (min > ctx.ilvl || (min === 0 && nombre !== 'Raw Bloodstone' && ctx.ilvl > NIVEL_MAX_FORJA_BASE)) continue;
      const p = calcularPesos(conNivelMinimo(ctx.mods.pool, min, ctx.ilvl), ctx.objetivos, ctx.aceptados, ctx.ilvl, 0, ctx.evitar);
      for (let np = 0; np <= mod.maxRaro; np++) {
        for (let ns = np ? 0 : 1; ns <= mod.maxRaro; ns++) {
          poner(np + ns === 1 ? nombre : `${np + ns}× ${nombre}`, Array<string>(np + ns).fill(nombre), si(R, (s) => reforjar(s, np, ns, (e, lado) => mod.anadir(e, p, lado))));
        }
      }
    }
    // Un Bloodmark ocupa el sitio de un sufijo sobrante. Solo interesa si algún objetivo sale de ahí.
    const sangre = ctx.mods.sangre ?? [];
    if (ctx.ilvl >= NIVEL_MIN_SANGRE && sangre.some((m) => ctx.aceptados.some((a) => a.has(m.id)))) {
      const p = calcularPesos(sangre, ctx.objetivos, ctx.aceptados, ctx.ilvl, 0, ctx.evitar);
      for (const vial of forja?.sangre ?? []) {
        poner(vial, [vial], si(R, (s) => {
          const [r, m, jp, js, d, b, f] = mod.leer(s);
          if (!libre(s) || js < 1) return undefined;
          const malos = b & mod.mascSufB;
          const dist = mod.anadir(mod.id(r, m, jp, js - 1, d, b & ~(malos & -malos), f), p, 'Suffix');
          if (!dist) return undefined;
          const salida: Dist = new Map();
          for (const [e, q] of dist) {
            const [, m2, , js2, , b2] = mod.leer(e);
            const nueva = m2 & ~m;
            sumar(salida, mod.conFijos(e, { ...SIN_FIJOS, mascara: nueva, suf: nueva || js2 < js ? 0 : 1, bloqueo: b2 & ~b }), q);
          }
          return salida;
        }));
      }
    }
  }
  return [...sinPrecio];
}

function perezoso<T>(f: () => T): () => T {
  let v: T | undefined;
  return () => (v ??= f());
}

function reparto(mods: ModPob[]): Reparto {
  const pesos = new Map<number, number>();
  for (const m of mods) pesos.set(m.nivel, (pesos.get(m.nivel) ?? 0) + (m.peso || 1));
  const total = [...pesos.values()].reduce((a, x) => a + x, 0);
  return [...pesos].map(([n, p]) => [n, p / total]);
}

/** Abyssal Echoes: si las opciones reveladas no traen ningún objetivo nuevo, se vuelven a tirar una vez. */
function volverATirar(mod: Modelo, desde: number, dist: Dist): Dist {
  const antes = mod.leer(desde)[1];
  const fallo = [...dist].filter(([e]) => mod.leer(e)[1] === antes);
  const pFallo = fallo.reduce((a, [, p]) => a + p, 0);
  const salida: Dist = new Map();
  for (const [e, p] of dist) sumar(salida, e, mod.leer(e)[1] === antes ? pFallo * p : p * (1 + pFallo));
  return salida;
}

function daObjetivo(e: Pick<EsenciaPob, 'mod'>, o: ObjetivoPlan, peor?: ModPob): boolean {
  return e.mod.grupo === o.grupo && (!e.mod.tipo || e.mod.tipo === o.tipo) && (!peor || e.mod.id === peor.id || e.mod.nivel >= peor.nivel);
}

// ------------------------------------------------------------------ entrada pública

const SIN_RUTA = 1e12;
/** Tope de tiradas simuladas en total: con objetivos casi imposibles la simulación no puede colgar la app. */
const MAX_TIRADAS = 3_000_000;

/** Todo lo que el plan puede llegar a gastar en este item: para pedir sus precios antes de calcular. */
export function monedasDelPlan(mods: RespuestaModsPob, clase: string): string[] {
  const orbes = ['Orb of Transmutation', 'Orb of Augmentation', 'Regal Orb', 'Exalted Orb', 'Chaos Orb']
    .flatMap((o) => [o, `Greater ${o}`, `Perfect ${o}`]);
  const omens = ['Sinistral', 'Dextral'].flatMap((l) => ['Alchemy', 'Coronation', 'Exaltation', 'Annulment', 'Erasure', 'Crystallisation', 'Necromancy'].map((x) => `Omen of ${l} ${x}`));
  const hueso = huesoDeClase(clase);
  const forja = forjaDeClase(clase);
  const huesos = hueso === 'Cranium' ? ['Preserved Cranium'] : hueso ? ['Gnawed', 'Preserved', 'Ancient'].map((t) => `${t} ${hueso}`) : [];
  return [...orbes, 'Orb of Alchemy', 'Orb of Annulment', 'Omen of Greater Exaltation', 'Omen of Greater Annulment', 'Omen of Abyssal Echoes', 'Omen of Whittling', 'Fracturing Orb',
    ...(admiteSeñor(clase) ? OMENS_SEÑOR.map(([o]) => o) : []), ...(forja ? [...forja.marcas.map(([m]) => m), ...forja.sangre] : []), ...omens, ...huesos, ...new Set(mods.esencias.map((e) => e.nombre))];
}

/** Estado del item respecto a los objetivos, con lo que lleva fracturado aparte. */
export function estadoDeItem(c: EstadoCrafteo, objetivos: ObjetivoPlan[], evitar: EvitarPlan[] = []): { estado: EstadoPlan; fijos: Fijos } {
  const estado: EstadoPlan = {
    rareza: c.item.rareza === 'Rare' ? 'Rare' : c.item.rareza === 'Magic' ? 'Magic' : 'Normal',
    mascara: 0, bloqueados: 0, prefijosSobrantes: 0, sufijosSobrantes: 0, profanado: false,
  };
  const fijos = { mascara: 0, pref: 0, suf: 0, bloqueo: 0 };
  const ilvl = c.item.nivelItem ?? c.modsPob.nivelItem;
  const sinLado: boolean[] = [];
  for (const e of afijosDistintos(c.emparejados)) {
    const fijo = e.mod.tipo === 'fractured';
    if (e.mod.tipo === 'desecrated') estado.profanado = true;
    const i = objetivos.findIndex((o) => {
      if (e.modPob?.grupo !== o.grupo || e.modPob.tipo !== o.tipo) return false;
      const tiers = tiersObjetivo(poolCompleto(c.modsPob), o, ilvl);
      const peor = tiers[Math.min(o.tierMin, tiers.length) - 1];
      return !peor || e.modPob.nivel >= peor.nivel;
    });
    if (i >= 0 && !(estado.mascara & (1 << i))) {
      estado.mascara |= 1 << i;
      if (fijo) fijos.mascara |= 1 << i;
      continue;
    }
    const g = objetivos.findIndex((o) => e.modPob?.grupo === o.grupo && e.modPob.tipo === o.tipo);
    if (g >= 0 && !(estado.mascara & (1 << g))) {
      estado.bloqueados |= 1 << g;
      if (fijo) fijos.bloqueo |= 1 << g;
    }
    const v = evitar.findIndex((o) => e.modPob?.grupo === o.grupo && e.modPob.tipo === o.tipo);
    if (v >= 0) {
      estado.bloqueados |= 1 << (objetivos.length + v);
      if (fijo) fijos.bloqueo |= 1 << (objetivos.length + v);
    }
    if (e.afijo === 'prefix') {
      estado.prefijosSobrantes++;
      if (fijo) fijos.pref++;
    } else if (e.afijo === 'suffix') {
      estado.sufijosSobrantes++;
      if (fijo) fijos.suf++;
    } else sinLado.push(fijo);
  }
  // Mods que no se reconocen: ocupan hueco en el lado con más sitio.
  const del = (t: TipoAfijoPob) => objetivos.filter((o, i) => o.tipo === t && estado.mascara & (1 << i)).length;
  for (const fijo of sinLado) {
    if (del('Prefix') + estado.prefijosSobrantes <= del('Suffix') + estado.sufijosSobrantes) {
      estado.prefijosSobrantes++; if (fijo) fijos.pref++;
    } else { estado.sufijosSobrantes++; if (fijo) fijos.suf++; }
  }
  const tope = Math.max(1, maxAfijosPorLado(estado.rareza, c.item.clase));
  estado.prefijosSobrantes = Math.min(estado.prefijosSobrantes, Math.max(0, tope - del('Prefix')));
  estado.sufijosSobrantes = Math.min(estado.sufijosSobrantes, Math.max(0, tope - del('Suffix')));
  return { estado, fijos };
}

/** Un material que puede dar el mod buscado aplicándolo ahora al item. */
export interface MetodoObjetivo {
  nombre: string;
  monedas: string[];
  /** Probabilidad de conseguirlo con una aplicación. */
  prob: number;
  /** Precio de una aplicación y coste medio hasta conseguirlo; sin precio en poe.ninja, no están. */
  coste?: number;
  costeEsperado?: number;
}

/** Todo lo que puede dar el mod objetivo en el estado actual del item, de lo más barato a lo más caro. */
export function metodosParaObjetivo(c: EstadoCrafteo, objetivo: ObjetivoPlan, precio: (nombre: string) => number | undefined): MetodoObjetivo[] {
  if (c.item.corrupto) return [];
  const ilvl = c.item.nivelItem ?? c.modsPob.nivelItem;
  const tiers = tiersObjetivo(poolCompleto(c.modsPob), objetivo, ilvl);
  if (!tiers.length) return [];
  const { estado, fijos } = estadoDeItem(c, [objetivo]);
  const mod = new Modelo([objetivo], fijos, [], maxAfijosPorLado('Rare', c.item.clase));
  crearAcciones(mod, {
    mods: c.modsPob, clase: c.item.clase, ilvl, objetivos: [objetivo], evitar: [], precio,
    aceptados: [new Set(tiers.slice(0, Math.max(1, objetivo.tierMin)).map((m) => m.id))],
  }, true);
  const s = mod.id(estado.rareza === 'Rare' ? R : estado.rareza === 'Magic' ? M : N, estado.mascara, estado.prefijosSobrantes, estado.sufijosSobrantes, estado.profanado ? 1 : 0, estado.bloqueados);
  const filas: MetodoObjetivo[] = [];
  const poner = (nombre: string, monedas: string[], dist: Dist | undefined, coste: number) => {
    let prob = 0;
    for (const [e, p] of dist ?? []) if (mod.terminado(e)) prob += p;
    if (prob <= 0) return;
    prob = Math.min(1, prob);
    filas.push({ nombre, monedas, prob, ...(Number.isNaN(coste) ? {} : { coste, costeEsperado: coste / prob }) });
  };
  for (const a of mod.acciones) poner(a.nombre, a.monedas, a.aplicar(s), a.coste);
  // Sobre una base normal, las esencias necesitan antes un Transmutation.
  const trans = estado.rareza === 'Normal' ? mod.acciones.find((a) => a.nombre === 'Orb of Transmutation') : undefined;
  const nombres = new Set(c.modsPob.esencias.map((e) => e.nombre));
  if (trans) {
    for (const a of mod.acciones) {
      if (!nombres.has(a.nombre) || esEsenciaDeRaro(a.nombre)) continue;
      poner(`${trans.nombre} + ${a.nombre}`, [...trans.monedas, ...a.monedas], mod.luego(trans.aplicar(s), a.aplicar), trans.coste + a.coste);
    }
  }
  return filas.sort((a, b) => (a.costeEsperado ?? Infinity) - (b.costeEsperado ?? Infinity) || b.prob - a.prob);
}

/** Lo que se le pasa al hilo de cálculo: igual que `planificar`, con los precios ya resueltos. */
export interface PeticionPlan {
  crafteo: EstadoCrafteo;
  objetivos: ObjetivoPlan[];
  evitar?: EvitarPlan[];
  precios: Record<string, number>;
  precioBase: number;
  simulaciones?: number;
  esfuerzo?: number;
  fases?: boolean;
}

export interface OpcionesPlan {
  precio: (nombre: string) => number | undefined;
  /** Precio de otra base igual, en la divisa primaria. */
  precioBase: number;
  simulaciones?: number;
  /** Mods que el item final no debe llevar. */
  evitar?: EvitarPlan[];
  /** Lo que cuenta de más cada orbe y cada base al elegir la ruta, para gastar menos. No se suma al coste. */
  esfuerzo?: number;
  /** Desde una base normal, agrupa la ruta en fases. */
  fases?: boolean;
}

export function planificar(c: EstadoCrafteo, objetivos: ObjetivoPlan[], op: OpcionesPlan): ResultadoPlan | FalloPlan {
  if (c.item.corrupto) return { error: tx('El item está corrupto: no admite crafteo.') };
  if (objetivos.length === 0) return { error: tx('Añade al menos un mod objetivo.') };
  if (objetivos.length > MAX_OBJETIVOS) return { error: tx`Máximo ${MAX_OBJETIVOS} mods objetivo.` };
  if (new Set(objetivos.map((o) => `${o.tipo}:${o.grupo}`)).size < objetivos.length) return { error: tx('Hay un mod objetivo repetido.') };
  const maxRaro = maxAfijosPorLado('Rare', c.item.clase);
  if (objetivos.filter((o) => o.tipo === 'Prefix').length > maxRaro || objetivos.filter((o) => o.tipo === 'Suffix').length > maxRaro) {
    return { error: tx`${maxRaro === 2 ? tx('Una joya rara') : tx('Un item raro')} admite como máximo ${maxRaro} prefijos y ${maxRaro} sufijos.` };
  }
  const evitar = op.evitar ?? [];
  if (evitar.length > MAX_EVITAR) return { error: tx`Máximo ${MAX_EVITAR} mods a evitar.` };
  if (objetivos.length + evitar.length > MAX_OBJETIVOS) return { error: tx`Entre objetivos y mods a evitar, máximo ${MAX_OBJETIVOS}.` };
  if (evitar.some((x, j) => objetivos.some((o) => o.grupo === x.grupo && o.tipo === x.tipo) || evitar.findIndex((y) => y.grupo === x.grupo && y.tipo === x.tipo) !== j)) {
    return { error: tx('Un mod no puede ser a la vez objetivo y a evitar, ni estar repetido.') };
  }
  const ilvl = c.item.nivelItem ?? c.modsPob.nivelItem;
  const aceptados: Set<string>[] = [];
  for (const o of objetivos) {
    const tiers = tiersObjetivo(poolCompleto(c.modsPob), o, ilvl);
    if (!tiers.length) return { error: tx('Alguno de los mods no puede salir en esta base con su nivel de item.') };
    aceptados.push(new Set(tiers.slice(0, Math.max(1, o.tierMin)).map((m) => m.id)));
  }
  const ctx: Contexto = { mods: c.modsPob, clase: c.item.clase, ilvl, objetivos, aceptados, evitar, precio: op.precio, esfuerzo: op.esfuerzo };
  const costeBase = op.precioBase + (op.esfuerzo ?? 0);
  const { estado, fijos } = estadoDeItem(c, objetivos, evitar);

  // Desde una base nueva (sin mods fracturados).
  const nuevo = new Modelo(objetivos, { mascara: 0, pref: 0, suf: 0, bloqueo: 0 }, evitar, maxRaro);
  const sinPrecio = crearAcciones(nuevo, ctx);
  const base = nuevo.id(N, 0, 0, 0, 0, 0);
  const desdeBase = costeDesdeBase(nuevo, base, costeBase);

  // Desde el item tal como está: tirarlo cuesta otra base más todo el crafteo desde cero.
  const sinFijos = !fijos.mascara && !fijos.pref && !fijos.suf;
  const id = (m: Modelo) => m.id(estado.rareza === 'Rare' ? R : estado.rareza === 'Magic' ? M : N, estado.mascara, estado.prefijosSobrantes, estado.sufijosSobrantes, estado.profanado ? 1 : 0, estado.bloqueados);
  // Si por el estado actual también se pasa desde una base nueva, ya está casi todo calculado.
  const yaVisto = sinFijos && desdeBase?.g.pos.has(id(nuevo)) ? desdeBase : undefined;
  const actual = yaVisto ? nuevo : new Modelo(objetivos, fijos, evitar, maxRaro);
  if (!yaVisto) crearAcciones(actual, ctx);
  const inicio = id(actual);
  const completo = actual.terminado(inicio);
  const g = yaVisto?.g ?? grafo(actual, actual.alcanzables(inicio));
  if (!desdeBase && !g.hecho.includes(1)) {
    return { error: sinPrecio.length > 20 ? tx('Faltan los precios de poe.ninja: espera a que carguen y prueba otra vez.') : tx('No hay ninguna ruta que consiga todos esos mods.') };
  }
  const reinicio = desdeBase ? desdeBase.coste + costeBase : SIN_RUTA;
  const v = yaVisto?.v ?? new Float64Array(g.estados.length).fill(desdeBase ? 0 : SIN_RUTA);
  const polActual = new Int32Array(g.estados.length);
  resolver(g, reinicio, desdeBase && inicio !== base ? -1 : inicio, v, polActual);
  let costeMedio = completo ? 0 : v[g.pos.get(inicio)!];
  if (costeMedio >= SIN_RUTA / 100) return { error: tx('No hay ninguna ruta razonable para conseguir todos esos mods.') };
  if (op.esfuerzo && !completo) {
    // La ruta se eligió contando el esfuerzo: su coste es otro.
    const real = (de: Politica, s: number) => {
      const c = new Float64Array(de.g.estados.length), q = new Float64Array(de.g.estados.length);
      evaluar({ ...de.g, coste: de.g.real }, de.pol, c, q);
      return { c: c[de.g.pos.get(s)!], q: q[de.g.pos.get(s)!] };
    };
    const b = desdeBase && real(desdeBase, base);
    const otra = b ? (b.c + b.q * op.precioBase) / (1 - b.q) + op.precioBase : 0;
    const i = real({ g, pol: polActual }, inicio);
    costeMedio = i.c + i.q * otra;
  }

  // Simulación: rango típico, consumo y pasos más usados. El coste medio sale del cálculo exacto, no de aquí.
  const azar = aleatorio(20261219);
  const n = op.simulaciones ?? 2000;
  const totales: number[] = [];
  const consumo = new Map<string, number[]>();
  const visitas = new Map<string, Visita>();
  let bases = 0, sinReiniciar = 0, presupuesto = MAX_TIRADAS;
  while (totales.length < n && presupuesto > 0) {
    let m = actual, s = inicio, pol: Politica = { g, pol: polActual }, coste = 0, reinicios = 0;
    const gasto: string[][] = [];
    for (; presupuesto > 0 && !m.terminado(s); presupuesto--) {
      const o = opcion(pol, s);
      // Sin mods fracturados, el mismo estado es el mismo paso en el item actual y en una base nueva.
      const clave = `${sinFijos || m === nuevo ? '' : 'a'}|${s}|${o}`;
      const visita = visitas.get(clave) ?? { m, s, o, n: 0 };
      visita.n++;
      visitas.set(clave, visita);
      if (o < 0) {
        if (!desdeBase) break;
        coste += op.precioBase; reinicios++;
        m = nuevo; s = base; pol = desdeBase;
        continue;
      }
      const opc = m.opcionesDe(s)[o];
      coste += opc.real;
      gasto.push(m.acciones[opc.a].monedas);
      let x = azar() - opc.propio;
      if (x < 0) continue;
      let j = 0;
      while (j < opc.p.length - 1 && (x -= opc.p[j]) >= 0) j++;
      s = opc.s[j];
    }
    if (!m.terminado(s)) break; // presupuesto agotado a medias: ese crafteo no cuenta
    totales.push(coste);
    const gastado = new Map<string, number>();
    for (const monedas of gasto) for (const mon of monedas) gastado.set(mon, (gastado.get(mon) ?? 0) + 1);
    for (const [mon, usos] of gastado) {
      const veces = consumo.get(mon);
      if (veces) veces.push(usos);
      else consumo.set(mon, [usos]);
    }
    bases += reinicios;
    if (!reinicios) sinReiniciar++;
  }
  totales.sort((a, b) => a - b);
  const hechos = totales.length;

  const describir = (m: Modelo, s: number, o: number, usos: number): PasoPlan => {
    const [r, mascara, jp, js, d, b] = m.leer(s);
    const e: EstadoPlan = { rareza: r === R ? 'Rare' : r === M ? 'Magic' : 'Normal', mascara, bloqueados: b, prefijosSobrantes: jp, sufijosSobrantes: js, profanado: d === 1 };
    if (o < 0) return { estado: e, usos, accion: tx('Empezar con otra base'), monedas: [], coste: op.precioBase, probObjetivo: 0, reinicio: true };
    const opc = m.opcionesDe(s)[o];
    const a = m.acciones[opc.a];
    let prob = 0;
    const quedan = bits(b & m.mascEv);
    opc.s.forEach((x, j) => { const [, mx, , , , bx] = m.leer(x); if (bits(mx) > bits(mascara) || bits(bx & m.mascEv) < quedan) prob += opc.p[j]; });
    return { estado: e, usos, accion: a.nombre, monedas: a.monedas, coste: a.real, probObjetivo: prob, reinicio: false };
  };
  // Se juntan los estados que se leen igual (solo cambia qué grupo está bloqueado) y se muestran los más usados.
  const juntos = new Map<string, PasoPlan>();
  for (const x of visitas.values()) {
    const p = describir(x.m, x.s, x.o, x.n / Math.max(1, hechos));
    const e = p.estado;
    const clave = `${e.rareza}|${e.mascara}|${e.prefijosSobrantes}|${e.sufijosSobrantes}|${e.profanado}|${p.accion}`;
    const previo = juntos.get(clave);
    if (!previo) juntos.set(clave, p);
    else {
      previo.probObjetivo = (previo.probObjetivo * previo.usos + p.probObjetivo * p.usos) / (previo.usos + p.usos);
      previo.usos += p.usos;
    }
  }
  const pasos = [...juntos.values()]
    .sort((a, b) => b.usos - a.usos)
    .slice(0, 8)
    .sort((a, b) => RANGO[a.estado.rareza] - RANGO[b.estado.rareza] || bits(a.estado.mascara) - bits(b.estado.mascara) || b.usos - a.usos);

  const fiable = hechos >= Math.min(n, 100);
  return {
    costeMedio,
    ...(fiable
      ? {
          p25: totales[Math.floor(hechos * 0.25)],
          p75: totales[Math.floor(hechos * 0.75)],
          probSinReiniciar: sinReiniciar / hechos,
          basesMedias: bases / hechos,
        }
      : {}),
    consumo: fiable ? [...consumo].map(([moneda, veces]) => {
      const usos = veces.reduce((s, x) => s + x, 0) / hechos;
      // Los crafteos que no la gastan cuentan como 0 y van delante.
      const necesarios = veces.sort((a, b) => a - b)[Math.floor(hechos * 0.75) - (hechos - veces.length)] ?? 0;
      return { moneda, usos, coste: usos * (op.precio(moneda) ?? 0), necesarios };
    }).sort((a, b) => b.coste - a.coste) : [],
    pasos,
    ...(completo ? {} : { siguiente: describir(actual, inicio, opcion({ g, pol: polActual }, inicio), 1) }),
    ...(op.fases && desdeBase && inicio === base ? { fases: agruparFases(nuevo, desdeBase, [...visitas.values()], hechos, op.precioBase) } : {}),
    completo,
    aproximado: objetivos.length > MAX_CON_BLOQUEOS,
    sinPrecio,
  };
}

const RANGO = { Normal: 0, Magic: 1, Rare: 2 } as const;

/** Texto del estado: «Raro con 2 de 3 objetivos y 1 prefijo sobrante». */
export function textoEstado(e: EstadoPlan, total: number): string {
  const r = e.rareza === 'Rare' ? tx('Raro') : e.rareza === 'Magic' ? tx('Mágico') : tx('Base normal');
  if (e.rareza === 'Normal') return r;
  const sobra = [
    e.prefijosSobrantes ? `${e.prefijosSobrantes} ${e.prefijosSobrantes === 1 ? tx('prefijo') : tx('prefijos')}` : '',
    e.sufijosSobrantes ? `${e.sufijosSobrantes} ${e.sufijosSobrantes === 1 ? tx('sufijo') : tx('sufijos')}` : '',
  ].filter(Boolean).join(tx(' y '));
  return tx`${r} con ${bits(e.mascara)} de ${total} objetivos${sobra ? ` ${tx`y de sobra ${sobra}`}` : ''}`;
}

/** Item ficticio con los objetivos en su peor tirada aceptable, para buscar en el trade cuánto cuesta hecho. */
export function itemObjetivo(item: Item, mods: RespuestaModsPob, objetivos: ObjetivoPlan[]): Item {
  const ilvl = item.nivelItem ?? mods.nivelItem;
  const lista: Mod[] = [];
  for (const o of objetivos) {
    const tiers = tiersObjetivo(poolCompleto(mods), o, ilvl);
    const peor = tiers[Math.min(o.tierMin, tiers.length) - 1];
    for (const linea of peor?.lineas ?? []) {
      const texto = linea.replace(/\((-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)\)/g, '$1');
      lista.push({ texto, tipo: 'explicit', valores: (texto.match(/\d+(?:\.\d+)?/g) ?? []).map(Number), afijo: o.tipo === 'Prefix' ? 'prefix' : 'suffix' });
    }
  }
  return { ...item, base: mods.base, rareza: 'Rare', corrupto: false, mods: lista, texto: '' };
}

// ------------------------------------------------------------------ plan guardado (compartido por overlay y ventana principal)

export interface PlanGuardado {
  base: string;
  clase: string;
  objetivos: ObjetivoPlan[];
  /** Mods que el item final no debe llevar. */
  evitar?: EvitarPlan[];
  /** Precio de otra base, en exaltados. */
  precioBaseEx: number;
}

export const CLAVE_PLAN = 'onmypath.plan';

export function leerPlan(storage: Pick<Storage, 'getItem'> = localStorage): PlanGuardado | null {
  try {
    return validarPlan(JSON.parse(storage.getItem(CLAVE_PLAN) ?? 'null'));
  } catch {
    return null;
  }
}

/** Un plan leído del disco, sin lo que no tenga la forma esperada. */
export function validarPlan(leido: unknown): PlanGuardado | null {
  const p = leido as PlanGuardado | null;
  if (!p || typeof p.base !== 'string' || !Array.isArray(p.objetivos)) return null;
  const objetivos = p.objetivos.filter((o) => o && typeof o.grupo === 'string' && (o.tipo === 'Prefix' || o.tipo === 'Suffix') && o.tierMin >= 1).slice(0, MAX_OBJETIVOS);
  const evitar = (Array.isArray(p.evitar) ? p.evitar : []).filter((o) => o && typeof o.grupo === 'string' && (o.tipo === 'Prefix' || o.tipo === 'Suffix')).slice(0, MAX_EVITAR);
  return { base: p.base, clase: String(p.clase ?? ''), objetivos, ...(evitar.length ? { evitar } : {}), precioBaseEx: Number.isFinite(p.precioBaseEx) && p.precioBaseEx >= 0 ? p.precioBaseEx : 1 };
}

export function guardarPlan(p: PlanGuardado | null, storage: Pick<Storage, 'setItem' | 'removeItem'> = localStorage): void {
  if (p && p.objetivos.length) storage.setItem(CLAVE_PLAN, JSON.stringify(p));
  else storage.removeItem(CLAVE_PLAN);
}
