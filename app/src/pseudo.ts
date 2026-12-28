// Mods derivados (pseudo) estilo PoE Overlay II: totales que no son una línea literal del item sino la suma
// de varias (resistencias, atributos, vida...). El trade de PoE2 los filtra con ids "pseudo.pseudo_*"
// (grupo "Pseudo" de /api/trade2/data/stats). Verificado con el trade real (2026-12):
// - pseudo_total_elemental_resistance = fuego + frío + rayo, y "+X% to all Elemental Resistances" cuenta 3 veces.
// - Las sumas ponderadas (grupo "weight") dan "Query is too complex" sin sesión iniciada, así que la suma de
//   daño añadido a ataques (no tiene pseudo en PoE2) solo se muestra como información.
import { tx } from './i18n';
import type { Item, Mod } from './item';
import { plantillaMod } from './item';
import type { Filtro } from './trade';

export interface Derivado {
  /** Id del trade ("pseudo.pseudo_..."); vacío si solo es informativo. */
  id: string;
  /** Texto mostrado, con el valor ya puesto (en inglés, como los mods del juego). */
  texto: string;
  /** Texto de la estadística en el trade. */
  statTexto: string;
  valor: number;
  clase: 'suma' | 'contador' | 'info';
}

type Clave = 'fire' | 'cold' | 'lightning' | 'chaos' | 'str' | 'dex' | 'int' | 'life' | 'mana' | 'ms';

/** Qué aporta cada plantilla de mod (sin el "+" inicial, en minúsculas) a cada total. */
const APORTES: Record<string, Clave[]> = {
  '#% to fire resistance': ['fire'],
  '#% to cold resistance': ['cold'],
  '#% to lightning resistance': ['lightning'],
  '#% to chaos resistance': ['chaos'],
  '#% to all elemental resistances': ['fire', 'cold', 'lightning'],
  '#% to fire and cold resistances': ['fire', 'cold'],
  '#% to fire and lightning resistances': ['fire', 'lightning'],
  '#% to cold and lightning resistances': ['cold', 'lightning'],
  '#% to fire and chaos resistances': ['fire', 'chaos'],
  '#% to cold and chaos resistances': ['cold', 'chaos'],
  '#% to lightning and chaos resistances': ['lightning', 'chaos'],
  '# to strength': ['str'],
  '# to dexterity': ['dex'],
  '# to intelligence': ['int'],
  '# to all attributes': ['str', 'dex', 'int'],
  '# to strength and dexterity': ['str', 'dex'],
  '# to strength and intelligence': ['str', 'int'],
  '# to dexterity and intelligence': ['dex', 'int'],
  '# to maximum life': ['life'],
  '# to maximum mana': ['mana'],
  '#% increased movement speed': ['ms'],
};

/** A qué totales aporta un mod; vacío si a ninguno. */
export const aporteDe = (texto: string): readonly Clave[] => APORTES[plantillaMod(texto).replace(/^[+-]/, '').toLowerCase()] ?? [];

/** Lo que hace falta que pueda salir en la pieza para cada total del trade: basta con uno. Se mira lo que aporta cada mod. */
const TOTALES: Record<string, Clave[]> = {
  '+#% total to fire resistance': ['fire'],
  '+#% total to cold resistance': ['cold'],
  '+#% total to lightning resistance': ['lightning'],
  '+#% total to chaos resistance': ['chaos'],
  '+#% total elemental resistance': ['fire', 'cold', 'lightning'],
  '# total elemental resistances': ['fire', 'cold', 'lightning'],
  '+#% total resistance': ['fire', 'cold', 'lightning', 'chaos'],
  '# total resistances': ['fire', 'cold', 'lightning', 'chaos'],
  '+# total to strength': ['str'],
  '+# total to dexterity': ['dex'],
  '+# total to intelligence': ['int'],
  '+# total to attributes': ['str', 'dex', 'int'],
  '+# total maximum life': ['life'],
  '+# total maximum mana': ['mana'],
};
/** Plantillas de los mods que suman a un total, por el texto de su estadística en el trade. */
export function plantillasDeTotal(statTexto: string): string[] {
  const claves = TOTALES[statTexto.toLowerCase()] ?? [];
  return Object.keys(APORTES).filter((p) => APORTES[p].some((c) => claves.includes(c)));
}

/** Totales que solo suma un mod concreto. El «increased» de Energy Shield es el global: el local de las armaduras no cuenta (comprobado en trade2 el 2026-12-24). */
const TOTALES_DE_UN_MOD: Record<string, string> = {
  '+#% total to all elemental resistances': '#% to all elemental resistances',
  '+# total to all attributes': '# to all attributes',
  '+# total maximum energy shield': '# to maximum energy shield',
  '#% total increased maximum energy shield': '#% increased maximum energy shield',
};

/**
 * Los pseudos del trade que tienen sentido en una pieza, por las líneas de los mods que puede llevar su base. Los recuentos de
 * modificadores valen para todas. Sin líneas (base desconocida), todos.
 */
export function pseudosCompatibles(textos: readonly string[], lineas: readonly string[]): string[] {
  const plantillas = new Set(lineas.flatMap((l) => l.split('\n')).map((l) =>
    plantillaMod(l.replace(/\(-?[\d.]+-(-?[\d.]+)\)/g, '$1')).replace(/^[+-]/, '').toLowerCase()));
  const claves = new Set([...plantillas].flatMap((p) => APORTES[p] ?? []));
  return textos.filter((t) => {
    const clave = t.toLowerCase();
    if (clave.includes('(tablets)')) return false;
    if (!lineas.length) return true;
    const mod = TOTALES_DE_UN_MOD[clave];
    if (mod) return plantillas.has(mod);
    return TOTALES[clave]?.some((c) => claves.has(c)) ?? / modifiers$/.test(clave);
  });
}

/** Pseudo-stats que se calculan, en el orden en que se muestran. Ids y textos tal cual vienen del trade. */
const SUMAS: Array<{ id: string; stat: string; valor: (t: Record<Clave, number>) => number; mostrar: (t: Record<Clave, number>) => boolean }> = [
  { id: 'pseudo.pseudo_total_elemental_resistance', stat: '+#% total Elemental Resistance', valor: (t) => t.fire + t.cold + t.lightning, mostrar: (t) => t.fire + t.cold + t.lightning !== 0 },
  { id: 'pseudo.pseudo_total_resistance', stat: '+#% total Resistance', valor: (t) => t.fire + t.cold + t.lightning + t.chaos, mostrar: (t) => t.chaos !== 0 && t.fire + t.cold + t.lightning !== 0 },
  { id: 'pseudo.pseudo_total_fire_resistance', stat: '+#% total to Fire Resistance', valor: (t) => t.fire, mostrar: (t) => t.fire !== 0 },
  { id: 'pseudo.pseudo_total_cold_resistance', stat: '+#% total to Cold Resistance', valor: (t) => t.cold, mostrar: (t) => t.cold !== 0 },
  { id: 'pseudo.pseudo_total_lightning_resistance', stat: '+#% total to Lightning Resistance', valor: (t) => t.lightning, mostrar: (t) => t.lightning !== 0 },
  { id: 'pseudo.pseudo_total_chaos_resistance', stat: '+#% total to Chaos Resistance', valor: (t) => t.chaos, mostrar: (t) => t.chaos !== 0 },
  { id: 'pseudo.pseudo_total_attributes', stat: '+# total to Attributes', valor: (t) => t.str + t.dex + t.int, mostrar: (t) => t.str + t.dex + t.int !== 0 },
  { id: 'pseudo.pseudo_total_strength', stat: '+# total to Strength', valor: (t) => t.str, mostrar: (t) => t.str !== 0 },
  { id: 'pseudo.pseudo_total_dexterity', stat: '+# total to Dexterity', valor: (t) => t.dex, mostrar: (t) => t.dex !== 0 },
  { id: 'pseudo.pseudo_total_intelligence', stat: '+# total to Intelligence', valor: (t) => t.int, mostrar: (t) => t.int !== 0 },
  { id: 'pseudo.pseudo_total_life', stat: '+# total maximum Life', valor: (t) => t.life, mostrar: (t) => t.life !== 0 },
  { id: 'pseudo.pseudo_total_mana', stat: '+# total maximum Mana', valor: (t) => t.mana, mostrar: (t) => t.mana !== 0 },
  { id: 'pseudo.pseudo_increased_movement_speed', stat: '#% increased Movement Speed', valor: (t) => t.ms, mostrar: (t) => t.ms !== 0 },
];

const DANO_ATAQUE = /^adds # to # (fire|cold|lightning|physical|chaos) damage to attacks$/;

/** Valor con signo del primer número del mod ("-10% to Chaos Resistance" → -10). */
function valorConSigno(mod: Mod): number | undefined {
  const v = mod.valores[0];
  if (v === undefined) return undefined;
  return /^\s*-/.test(mod.texto) ? -v : v;
}

const redondear1 = (n: number) => Math.round(n * 10) / 10;
const conValor = (stat: string, v: number) => {
  const n = redondear1(v);
  return n < 0 ? stat.replace('+#', String(n)).replace('#', String(n)) : stat.replace('#', String(n));
};

/** Calcula los mods derivados de un item a partir de todas sus líneas (implícitos, runas, encantamientos incluidos). */
export function calcularDerivados(item: Item): Derivado[] {
  const t: Record<Clave, number> = { fire: 0, cold: 0, lightning: 0, chaos: 0, str: 0, dex: 0, int: 0, life: 0, mana: 0, ms: 0 };
  const dano = { elemental: { min: 0, max: 0, lineas: 0 }, physical: { min: 0, max: 0, lineas: 0 } };
  for (const mod of item.mods) {
    const plantilla = plantillaMod(mod.texto).replace(/^[+-]/, '').toLowerCase();
    const claves = APORTES[plantilla];
    const v = valorConSigno(mod);
    if (claves && v !== undefined) for (const c of claves) t[c] += v;
    const d = DANO_ATAQUE.exec(plantilla);
    if (d && mod.valores.length >= 2) {
      const grupo = d[1] === 'physical' ? dano.physical : d[1] === 'chaos' ? undefined : dano.elemental;
      if (grupo) { grupo.min += mod.valores[0]; grupo.max += mod.valores[1]; grupo.lineas++; }
    }
  }

  const salida: Derivado[] = [];
  for (const s of SUMAS) {
    if (!s.mostrar(t)) continue;
    const valor = s.valor(t);
    salida.push({ id: s.id, texto: conValor(s.stat, valor), statTexto: s.stat, valor, clase: 'suma' });
  }
  // Suma de daño añadido a ataques: sin pseudo en PoE2 y sin suma ponderada anónima → solo información.
  for (const [nombre, d] of [['Elemental', dano.elemental], ['Physical', dano.physical]] as const) {
    if (!d.lineas) continue;
    salida.push({
      id: '', texto: `Adds ${d.min} to ${d.max} ${nombre} Damage to Attacks (${tx('media')} ${redondear1((d.min + d.max) / 2)})`,
      statTexto: tx('Suma calculada: el trade no permite filtrar sumas de daño sin iniciar sesión'), valor: (d.min + d.max) / 2, clase: 'info',
    });
  }
  salida.push(...contadores(item));
  return salida;
}

/** Recuento de afijos (solo con la copia avanzada, que dice si cada mod es prefijo o sufijo). */
function contadores(item: Item): Derivado[] {
  const limite = item.rareza === 'Rare' ? 3 : item.rareza === 'Magic' ? 1 : 0;
  if (!limite || item.sinIdentificar) return [];
  const afijos = item.mods.filter((m) => m.tipo === 'explicit' || m.tipo === 'fractured' || m.tipo === 'desecrated' || m.tipo === 'crafted');
  // Un afijo puede tener varias líneas (la cabecera va en la primera): se cuentan cabeceras, no líneas.
  const conAfijo = afijos.filter((m) => m.afijo);
  if (!conAfijo.length) return []; // copia normal (Ctrl+C): no se sabe qué es prefijo y qué sufijo
  const prefijos = conAfijo.filter((m) => m.afijo === 'prefix').length;
  const sufijos = conAfijo.filter((m) => m.afijo === 'suffix').length;
  const salida: Derivado[] = [
    { id: 'pseudo.pseudo_number_of_affix_mods', texto: `${prefijos + sufijos} Modifiers`, statTexto: '# Modifiers', valor: prefijos + sufijos, clase: 'contador' },
  ];
  const libresP = Math.max(0, limite - prefijos);
  const libresS = Math.max(0, limite - sufijos);
  if (libresP) salida.push({ id: 'pseudo.pseudo_number_of_empty_prefix_mods', texto: `${libresP} Empty Prefix Modifiers`, statTexto: '# Empty Prefix Modifiers', valor: libresP, clase: 'contador' });
  if (libresS) salida.push({ id: 'pseudo.pseudo_number_of_empty_suffix_mods', texto: `${libresS} Empty Suffix Modifiers`, statTexto: '# Empty Suffix Modifiers', valor: libresS, clase: 'contador' });
  return salida;
}

/**
 * Filtros del trade para los mods derivados. Desmarcados por defecto: no cambian la búsqueda salvo que el
 * usuario los active. Mínimo de las sumas = valor exacto con tolerancia 0, o valor × (1 − tolerancia) a la baja, como los mods
 * normales (sin bajar de 1 los enteros); los contadores usan el valor exacto; los informativos no llevan id ni límites.
 */
export function filtrosDerivados(item: Item, tolerancia: number): Filtro[] {
  return calcularDerivados(item).map((d) => {
    const min = d.clase === 'info' ? undefined
      : d.clase === 'contador' ? d.valor
      : d.valor > 0 && tolerancia > 0 ? (d.valor >= 1 ? Math.max(1, Math.floor(d.valor * (1 - tolerancia))) : Math.floor(d.valor * (1 - tolerancia) * 100) / 100)
      : d.valor !== 0 ? d.valor : undefined;
    const mod: Mod = { texto: d.texto, tipo: 'explicit', valores: [d.valor] };
    return {
      mod,
      statId: d.id || undefined,
      statTexto: d.statTexto,
      min,
      minBase: min,
      activo: false,
      derivado: d.clase,
    };
  });
}
