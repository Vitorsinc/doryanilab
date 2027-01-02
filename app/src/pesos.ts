// Qué mods salen marcados al analizar un item, como PoE Overlay II: cada mod tiene una puntuación de 0 a 5 y solo se
// marcan los mejores. Puntuación = peso del mod (cuánto suele buscarse, tabla propia) × lo buena que es la tirada
// frente a la mejor posible en esa base. Ni GGG ni PoB2 publican pesos de demanda: la tabla es una estimación.
// Los mods que suman a lo mismo (resistencias, defensas de la pieza, daño del arma) compiten juntos y se marca su total.
import { COMA, tx } from './i18n';
import { modsDeBase } from './bases';
import type { ModPob } from './crafteo';
import { type Item, type Mod, valorMod } from './item';
import type { PrecioNinja } from './ninja';
import { aporteDe, plantillasDeTotal } from './pseudo';
import { tiradasDeUnico, varia } from './rolls-unico';
import { type BusquedaPrecios, leerBusquedaPrecios } from './busqueda-precios';
import type { Filtro } from './trade';

/** Desde esta puntuación un mod se marca solo. */
export const CORTE = 2.5;
/** Con más mods a la vez casi nunca hay ofertas parecidas; con menos de dos se buscaría casi a ciegas. */
export const MAXIMO_MARCADOS = 4;
export const MINIMO_MARCADOS = 2;
/** En un único solo se marcan rolls que lo distinguen de los demás, y pocos. */
const MAXIMO_UNICO = 3;
const POSICION_MINIMA = 0.25;
const PESO_MINIMO_UNICO = 2;
/** Las defensas de la propia pieza en un único: lo que cambia entre dos iguales. */
const PESO_DEFENSA_UNICO = 3.5;
const PESO_NORMAL = 2.5;
/** Calidad supuesta para un mod que no está en los datos de la base (p. ej. los exclusivos de Desecrated). */
const CALIDAD_DESCONOCIDA = 0.7;

/** Desde qué parte del DPS total se busca por el DPS de un solo tipo. */
const PARTE_DOMINANTE = 0.75;

const TIPOS = new Set<Mod['tipo']>(['explicit', 'fractured', 'desecrated']);
const ARMADURAS = /^(Body Armours|Boots|Gloves|Helmets|Shields|Bucklers|Foci)$/i;
const DEFENSA = '(armour|evasion|evasion rating|energy shield|maximum energy shield)';
/** Suben las defensas del propio item: ya cuentan en Armour, Evasion Rating o Energy Shield. */
const DEFENSA_LOCAL = new RegExp(`^(# to ${DEFENSA}|#% increased ${DEFENSA}(,? (and )?${DEFENSA})*)$`);
const MARCIALES = /^(Bows|Crossbows|Quarterstaves|Spears|Flails|Daggers|Claws|Talismans|(One|Two) Hand (Maces|Swords|Axes))$/i;
/** En un único, lo que no hace mejor al item cuanto más alto sale. */
const PERJUDICIAL = /^-|\b(reduced|less)\b|damage taken|requirements/i;

/** Peso (0-5) por plantilla en minúsculas y sin signo. Vale la primera que encaja. */
const PESOS: ReadonlyArray<readonly [RegExp, number]> = [
  [/to level of all .*skills/, 5],
  [/^#% increased movement speed$/, 5],
  [/^(# to|#% increased) maximum life$/, 5],
  [/^(# to|#% increased) spirit$/, 5],
  [/to (all )?maximum (elemental|fire|cold|lightning|chaos) resistances?$/, 5],
  [/when forking$/, 2.5],
  [/additional (projectile|arrow|bolt)|an additional (projectile|arrow|bolt)/, 5],
  [/^#% to all elemental resistances$/, 4.5],
  [/^#% increased (attack|cast) speed$/, 4.5],
  [/^#% increased physical damage$/, 4.5],
  [/^gain #% of damage as extra/, 4.5],
  [/rarity of items found/, 4.5],
  [/^#% to chaos resistance$/, 4],
  [/critical (hit chance|damage bonus|spell damage bonus)/, 4],
  [/^adds # to # physical damage/, 4],
  [/^#% (increased|more) spell damage$/, 4],
  [/^(# to|#% increased) maximum energy shield$/, 4],
  [/^#% to (fire|cold|lightning) resistance$/, 3.5],
  [/^adds # to # (fire|cold|lightning|chaos) damage/, 3.5],
  [/^#% increased (elemental|fire|cold|lightning|chaos) damage/, 3.5],
  [/^leech(es)? #%/, 3.5],
  [/^# to all attributes$/, 3.5],
  [/^allies in your presence/, 3.5],
  [/^#% increased mana regeneration rate$/, 3],
  [/^minions /, 3],
  [/^#% of armour also applies|^gain deflection/, 3],
  [/^# to (strength|dexterity|intelligence)$/, 2],
  [/^# life regeneration|recouped|per enem|when you kill/, 1.5],
  [/flask|charm/, 1.5],
  [/stun threshold|thorns|duration (of .* )?on you|presence area/, 1],
  [/light radius|attribute requirements|quantity of gold/, 0.5],
];

const plantilla = (texto: string) =>
  texto.replace(/[+-]?\d+(?:\.\d+)?/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();

export function pesoMod(texto: string, clase: string): number {
  // Joyas Time-Lost: cuenta el mod que dan a las pasivas del radio.
  const p = plantilla(texto).replace(/^(small|notable) passive skills in radius also grant /, '');
  if (ARMADURAS.test(clase) && DEFENSA_LOCAL.test(p)) return 1.5;
  return PESOS.find(([re]) => re.test(p))?.[1] ?? PESO_NORMAL;
}

/** Mejor valor posible de cada mod en la base, por plantilla. */
function mejoresTiradas(pool: readonly ModPob[]): Map<string, number> {
  const mejores = new Map<string, number>();
  for (const m of pool) {
    if (m.peso <= 0) continue; // solo los que salen al craftear
    for (const linea of m.lineas) {
      const texto = linea.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, '$2');
      const valores = (texto.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
      const v = valorMod({ texto, tipo: 'explicit', valores });
      const clave = plantilla(texto);
      if (v !== undefined && v > (mejores.get(clave) ?? 0)) mejores.set(clave, v);
    }
  }
  return mejores;
}

/** Lo que aporta un item, por conceptos: con esto se compara con otro (comparar-ofertas.ts). */
export interface PuntosItem {
  /** Puntos de cada mod, o de los que valen uno por otro (las resistencias elementales). */
  mods: Map<string, number>;
  /** Puntos de los mods que ya cuentan en las defensas de la armadura o en el DPS del arma. */
  propios: number;
}

export function puntosDeItem(item: Pick<Item, 'clase' | 'mods'>, pool: readonly ModPob[]): PuntosItem {
  const mejores = mejoresTiradas(pool);
  const mods = new Map<string, number>();
  let propios = 0;
  for (const m of item.mods) {
    if (!TIPOS.has(m.tipo) && m.tipo !== 'crafted') continue;
    const clave = plantilla(m.texto);
    const mejor = mejores.get(clave.replace(/^[+-]/, '')) ?? mejores.get(clave);
    const valor = valorMod(m);
    const calidad = (mejor && valor !== undefined ? Math.min(1, Math.abs(valor) / mejor) : CALIDAD_DESCONOCIDA) ** 0.7;
    const puntos = pesoMod(m.texto, item.clase) * calidad * (/^-/.test(m.texto.trim()) ? -1 : 1);
    if (propiedadesQueSube(m.texto, item.clase).length) { propios += puntos; continue; }
    const aportes = aporteDe(m.texto);
    const concepto = aportes.length === 1 && ['fire', 'cold', 'lightning'].includes(aportes[0]) ? 'resistencia elemental' : clave;
    mods.set(concepto, (mods.get(concepto) ?? 0) + puntos);
  }
  return { mods, propios };
}

/** Ids de las propiedades de la pieza que sube un mod local: las defensas de una armadura o el DPS de un arma marcial. */
function propiedadesQueSube(texto: string, clase: string): string[] {
  const p = plantilla(texto);
  if (ARMADURAS.test(clase) && DEFENSA_LOCAL.test(p)) {
    return ([['ar', 'armour'], ['ev', 'evasion'], ['es', 'energy shield']] as const).filter(([, t]) => p.includes(t)).map(([id]) => id);
  }
  if (!MARCIALES.test(clase)) return [];
  if (p === '#% increased attack speed') return ['dps', 'pdps', 'edps'];
  if (p === '#% increased physical damage') return ['dps', 'pdps'];
  const tipo = /^adds # to # (physical|fire|cold|lightning|chaos) damage$/.exec(p)?.[1];
  return !tipo ? [] : tipo === 'physical' ? ['dps', 'pdps'] : tipo === 'chaos' ? ['dps'] : ['dps', 'edps'];
}

interface Grupo {
  tipo: 'resistencias' | 'defensas' | 'dps';
  /** Mods que quedan cubiertos: no se marcan. */
  mods: Filtro[];
  /** Lo que se marca en su lugar. */
  totales: Filtro[];
}

/** Junta los candidatos que suman a un mismo total, si el filtro de ese total está en la lista. */
function agrupar(filtros: readonly Filtro[], candidatos: readonly Filtro[], clase: string): Grupo[] {
  const grupos: Grupo[] = [];

  const aportes = (f: Filtro) => aporteDe(f.mod.texto);
  const elemental = (f: Filtro) => aportes(f).some((c) => c === 'fire' || c === 'cold' || c === 'lightning');
  const caos = (f: Filtro) => aportes(f).includes('chaos');
  const resistencias = candidatos.filter(elemental);
  if (resistencias.length && filtros.filter((f) => !f.derivado && !f.propiedad && elemental(f)).length >= 2) {
    const conCaos = resistencias.some(caos);
    const id = conCaos ? 'pseudo.pseudo_total_resistance' : 'pseudo.pseudo_total_elemental_resistance';
    const total = filtros.find((f) => f.derivado && f.statId === id && f.min !== undefined && f.min > 0);
    if (total) grupos.push({ tipo: 'resistencias', mods: candidatos.filter((f) => elemental(f) || (conCaos && caos(f))), totales: [total] });
  }

  const propiedad = (id: string) => filtros.find((f) => f.propiedad?.id === id && f.min !== undefined);
  const sube = (f: Filtro) => propiedadesQueSube(f.mod.texto, clase);
  if (ARMADURAS.test(clase)) {
    const mods = candidatos.filter((f) => sube(f).some(propiedad));
    const totales = ['ar', 'ev', 'es'].filter((id) => mods.some((f) => sube(f).includes(id))).flatMap((id) => propiedad(id) ?? []);
    if (mods.length) grupos.push({ tipo: 'defensas', mods, totales });
  } else {
    const mods = candidatos.filter((f) => sube(f).length);
    const [dps, fisico, elem] = ['dps', 'pdps', 'edps'].map(propiedad);
    const parte = (f?: Filtro) => (f && dps ? f.mod.valores[0] / dps.mod.valores[0] : 0);
    const total = parte(fisico) >= PARTE_DOMINANTE ? fisico : parte(elem) >= PARTE_DOMINANTE ? elem : dps;
    if (mods.length && total) grupos.push({ tipo: 'dps', mods, totales: [total] });
  }
  return grupos;
}

/** Lo que compite por marcarse: un mod suelto o el total de un grupo. */
interface Unidad { tipo: Grupo['tipo'] | 'mod'; mods: Filtro[]; filtros: Filtro[]; puntos: number }

/** Puntúa cada grupo (y guarda la puntuación en su total) y deja sueltos los mods que no están en ninguno. */
function unidades(filtros: readonly Filtro[], candidatos: readonly Filtro[], clase: string, busqueda: BusquedaPrecios, puntuar: (g: Grupo) => number): Unidad[] {
  const grupos = busqueda === 'totales' ? agrupar(filtros, candidatos, clase) : [];
  const cubiertos = new Set(grupos.flatMap((g) => g.mods));
  return [
    ...candidatos.filter((f) => !cubiertos.has(f)).map((f): Unidad => ({ tipo: 'mod', mods: [f], filtros: [f], puntos: f.puntuacion! })),
    ...grupos.map((g): Unidad => {
      const puntos = redondear1(Math.min(5, puntuar(g)));
      for (const f of g.totales) f.puntuacion = puntos;
      return { tipo: g.tipo, mods: g.mods, filtros: g.totales, puntos };
    }),
  ];
}

/** Marca de mayor a menor puntuación hasta `maximo` filtros. Un grupo que no cabe entero se queda sin marcar. */
function marcarMejores(lista: Unidad[], maximo: number, vale: (u: Unidad, marcadas: readonly Unidad[]) => boolean): void {
  const marcadas: Unidad[] = [];
  let n = 0;
  for (const u of [...lista].sort((a, b) => b.puntos - a.puntos)) {
    if (n + u.filtros.length > maximo || !vale(u, marcadas)) continue;
    for (const f of u.filtros) f.activo = true;
    n += u.filtros.length;
    marcadas.push(u);
  }
}

const redondear1 = (n: number) => Math.round(n * 10) / 10;
/** El primero cuenta entero y los demás, `resto` cada uno. */
const mejorYResto = (valores: number[], mejor: number, resto: number): number => {
  const [primero, ...otros] = [...valores].sort((a, b) => b - a);
  return mejor * primero + resto * otros.reduce((a, b) => a + b, 0);
};

/**
 * Deja marcados solo los mods con mejor puntuación (y la guarda en cada filtro). Modifica la lista y la devuelve.
 * Sin datos de la base (frascos, mapas, mágicos…) no se puede puntuar la tirada: se queda como estaba. En los únicos marca
 * sus mejores rolls; `variantes` son las de poe.ninja, por si el texto no trae los rangos. `busqueda`: si los mods que suman
 * a un total se cambian por él; sale de Ajustes.
 */
export function marcarPorPeso(
  filtros: Filtro[], item: Item, pool: readonly ModPob[] | undefined, variantes: readonly PrecioNinja[] = [], busqueda = leerBusquedaPrecios(),
): Filtro[] {
  if (item.rareza === 'Unique') return marcarRolls(filtros, item, variantes, busqueda);
  if (!pool?.length) return filtros;
  const mejores = mejoresTiradas(pool);
  const candidatos = filtros.filter((f) => f.statId && !f.derivado && !f.propiedad && TIPOS.has(f.mod.tipo));
  const calidades = new Map<Filtro, number>();
  for (const f of candidatos) {
    const mejor = mejores.get(plantilla(f.mod.texto));
    // Sin el aumento por calidad: se puntúa la tirada, y los mejores valores de la base tampoco lo llevan.
    const valor = valorMod(f.mod.textoBase ? { ...f.mod, valores: (f.mod.textoBase.match(/\d+(?:\.\d+)?/g) ?? []).map(Number) } : f.mod);
    // Exponente < 1: una tirada media vale más de la mitad que una perfecta.
    const calidad = (mejor && valor !== undefined ? Math.min(1, Math.abs(valor) / mejor) : CALIDAD_DESCONOCIDA) ** 0.7;
    calidades.set(f, calidad);
    f.puntuacion = redondear1(pesoMod(f.mod.texto, item.clase) * calidad);
    f.activo = false;
  }
  const lista = unidades(filtros, candidatos, item.clase, busqueda, (g) => (g.tipo === 'defensas'
    ? mejorYResto(g.mods.map((f) => calidades.get(f)!), 2.5, 1.5)
    : mejorYResto(g.mods.map((f) => f.puntuacion!), 1, 0.3)));
  // El mínimo es para no buscar a ciegas: con el DPS marcado ya no lo es.
  marcarMejores(lista, MAXIMO_MARCADOS, (u, marcadas) => u.puntos >= CORTE
    || (marcadas.reduce((n, m) => n + m.filtros.length, 0) < MINIMO_MARCADOS && !marcadas.some((m) => m.tipo === 'dps')));
  return filtros;
}

/** Marca los rolls altos de un único y guarda la tirada de cada mod. Con rolls malos no marca nada: vale lo que el más barato. */
function marcarRolls(filtros: Filtro[], item: Item, variantes: readonly PrecioNinja[], busqueda: BusquedaPrecios): Filtro[] {
  const tiradas = tiradasDeUnico(item, variantes);
  for (const f of filtros) {
    const t = tiradas.get(f.mod);
    if (t) f.tirada = t;
  }
  const peso = (f: Filtro) => (propiedadesQueSube(f.mod.texto, item.clase).length && ARMADURAS.test(item.clase)
    ? PESO_DEFENSA_UNICO : pesoMod(f.mod.texto, item.clase));
  const candidatos = filtros.filter((f) => f.tirada && varia(f.tirada) && f.statId && f.min !== undefined
    && f.mod.tipo === 'explicit' && !PERJUDICIAL.test(f.mod.texto));
  for (const f of candidatos) f.puntuacion = redondear1(peso(f) * f.tirada!.pos ** 0.7);
  const lista = unidades(filtros, candidatos, item.clase, busqueda, (g) => mejorYResto(g.mods.map((f) => f.puntuacion!), 1, 0.3));
  marcarMejores(lista, MAXIMO_UNICO, (u) => u.mods.some((f) => f.tirada!.pos >= POSICION_MINIMA && peso(f) >= PESO_MINIMO_UNICO));
  return filtros;
}

/** Total que ha elegido la app en lugar de sus mods: va con los mods del item y no en el plegable de los derivados. */
export const esTotalElegido = (f: Filtro): boolean => f.derivado !== undefined && f.puntuacion !== undefined;

/** Lo que se resalta en las ofertas: por cada filtro marcado, los textos de los mods que cuentan para él. */
export function modsBuscados(filtros: readonly Filtro[], item: Pick<Item, 'mods' | 'clase'>): string[][] {
  return filtros.filter((f) => f.activo).map((f) => {
    const { propiedad } = f;
    if (propiedad) return item.mods.map((m) => m.texto).filter((t) => propiedadesQueSube(t, item.clase).includes(propiedad.id));
    return f.derivado ? plantillasDeTotal(f.statTexto ?? '') : [f.mod.texto];
  }).filter((textos) => textos.length);
}

/** Mods posibles en la base del item, para puntuarlo; undefined si no está en los datos de la app. */
export async function poolParaPesos(item: Item): Promise<readonly ModPob[] | undefined> {
  return (await modsDeBase(item).catch(() => undefined))?.pool;
}

/** Nombre en el juego de cada tipo de mod: el color solo no lo dice. */
const NOMBRE_TIPO: Partial<Record<Mod['tipo'], string>> = {
  implicit: 'Implicit', rune: 'Rune', enchant: 'Enchant', desecrated: 'Desecrated', fractured: 'Fractured', crafted: 'Crafted',
};

/** Texto de ayuda de un filtro, con su tipo, su puntuación y su roll si los tiene. */
export function ayudaFiltro(f: Filtro): string {
  const tipo = f.derivado || f.propiedad ? undefined : f.mod.mutado ? 'Mutated' : NOMBRE_TIPO[f.mod.tipo];
  return tipo ? `${tipo}\n${ayudaSinTipo(f)}` : ayudaSinTipo(f);
}

function ayudaSinTipo(f: Filtro): string {
  const cifra = (n: number) => String(Math.round(n * 100) / 100).replace('.', COMA);
  const stat = f.statTexto ?? tx('No encontrado en el trade');
  const conPuntos = f.puntuacion === undefined ? stat : tx`${stat}\nPuntuación: ${f.puntuacion.toFixed(1).replace('.', COMA)} de 5`;
  return f.tirada
    ? `${conPuntos}\n${tx`Roll: ${Math.round(f.tirada.pos * 100)} % del rango (${cifra(f.tirada.min)}–${cifra(f.tirada.max)})`}`
    : conPuntos;
}
