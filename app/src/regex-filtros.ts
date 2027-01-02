// Generadores de regex para el buscador del stash y vendedores en Path of Exile 2
// (Vendedores, Stash / Ítems y Reliquias del Trial of the Sekhemas).
import { tx } from './i18n';

export type CategoriaVendedor = 'equipo' | 'habilidades' | 'defensa' | 'reciclaje';
export type RarezaStash = 'normal' | 'magic' | 'rare' | 'unique';
export type EstadoCorrupto = 'cualquiera' | 'si' | 'no';

export interface FiltroRegexPredefinido {
  id: string;
  categoria?: CategoriaVendedor;
  etiqueta: () => string;
  regex: string;
}

export interface ResultadoRegex {
  texto: string;
  bloques: string[];
  incluidos: number;
  omitidos: number;
}

export const MODS_VENDEDOR: readonly FiltroRegexPredefinido[] = [
  { id: 'vend-ms', categoria: 'equipo', etiqueta: () => tx('Velocidad de movimiento (botas)'), regex: 'movement speed' },
  { id: 'vend-lvl', categoria: 'habilidades', etiqueta: () => tx('+Nivel a habilidades'), regex: 'level of all' },
  { id: 'vend-spirit', categoria: 'habilidades', etiqueta: () => tx('Espíritu (+Spirit)'), regex: 'to spirit' },
  { id: 'vend-rarity', categoria: 'equipo', etiqueta: () => tx('Rareza de objetos'), regex: 'rarity of items' },
  { id: 'vend-as-cs', categoria: 'habilidades', etiqueta: () => tx('Velocidad de ataque o casteo'), regex: 'attack speed|cast speed' },
  { id: 'vend-life', categoria: 'defensa', etiqueta: () => tx('Vida máxima'), regex: 'maximum life' },
  { id: 'vend-es', categoria: 'defensa', etiqueta: () => tx('Escudo de energía'), regex: 'energy shield' },
  { id: 'vend-res', categoria: 'defensa', etiqueta: () => tx('Resistencias'), regex: 'resistance' },
  { id: 'vend-calidad', categoria: 'reciclaje', etiqueta: () => tx('Con calidad (para reciclar)'), regex: 'quality:' },
  { id: 'vend-huecos', categoria: 'reciclaje', etiqueta: () => tx('Con huecos / sockets (para reciclar)'), regex: 'sockets:' },
  { id: 'vend-superior', categoria: 'reciclaje', etiqueta: () => tx('Objetos Superior'), regex: 'superior' },
];

export const MODS_RELIQUIA: readonly FiltroRegexPredefinido[] = [
  { id: 'rel-honour-res', etiqueta: () => tx('Resistencia al Honor (Honour Resistance)'), regex: 'honour res' },
  { id: 'rel-max-honour', etiqueta: () => tx('Honor máximo (Maximum Honour)'), regex: 'maximum honour' },
  { id: 'rel-ms', etiqueta: () => tx('Velocidad de movimiento'), regex: 'movement speed' },
  { id: 'rel-merchant', etiqueta: () => tx('Opciones extra en Mercader'), regex: 'additional choice' },
  { id: 'rel-water', etiqueta: () => tx('Agua Sagrada (Sacred Water)'), regex: 'sacred water' },
  { id: 'rel-boss', etiqueta: () => tx('Daño contra Jefes'), regex: 'against bosses' },
  { id: 'rel-traps', etiqueta: () => tx('Menos daño de trampas'), regex: 'from traps' },
  { id: 'rel-quant', etiqueta: () => tx('Cantidad de Reliquias'), regex: 'quantity of relics' },
  { id: 'rel-keys', etiqueta: () => tx('Llaves adicionales'), regex: 'additional key' },
  { id: 'rel-fountains', etiqueta: () => tx('Fuentes de agua (Fountains)'), regex: 'fountains' },
  { id: 'rel-reveal', etiqueta: () => tx('Revelar salas adicionales'), regex: 'rooms ahead' },
  { id: 'rel-defences', etiqueta: () => tx('Defensas aumentadas'), regex: 'increased defences' },
];

export interface OpcionesRegexStash {
  rarezas: readonly RarezaStash[];
  ilvlMin: number | null;
  calidad: boolean;
  huecos: boolean;
  corrupto: EstadoCorrupto;
  fracturado: boolean;
  incluir: string;
  excluir: string;
}

/** Limpia y escapa caracteres que romperían las comillas del buscador del juego. */
function limpiarTermino(s: string): string {
  return s.trim().replace(/"/g, '');
}

/** Parte una cadena de términos separados por coma o salto de línea. */
export function partirTerminos(texto: string): string[] {
  return texto
    .split(/[\n,;]+/)
    .map(limpiarTermino)
    .filter(Boolean);
}

/**
 * Empaqueta patrones OR (`a|b`) dentro de bloques de como máximo `maxCaracteres`.
 * Devuelve el primer bloque en `texto` (por compatibilidad) y todos en `bloques`.
 */
export function construirRegexPatrones(
  patrones: readonly string[],
  maxCaracteres = 250,
): ResultadoRegex {
  const limpios = patrones.map(limpiarTermino).filter(Boolean);
  if (!limpios.length) return { texto: '', bloques: [], incluidos: 0, omitidos: 0 };

  const bloques: string[] = [];
  let actual: string[] = [];
  let incluidos = 0;
  let omitidos = 0;

  const formatear = (lista: string[]) => {
    const unido = lista.join('|');
    return /\s/.test(unido) || lista.length > 1 ? `"${unido}"` : unido;
  };

  for (const p of limpios) {
    const solo = formatear([p]);
    if (solo.length > maxCaracteres) {
      omitidos += 1;
      continue;
    }
    const candidato = formatear([...actual, p]);
    if (candidato.length <= maxCaracteres) {
      actual.push(p);
      incluidos += 1;
    } else {
      if (actual.length) bloques.push(formatear(actual));
      actual = [p];
      incluidos += 1;
    }
  }
  if (actual.length) bloques.push(formatear(actual));

  return { texto: bloques[0] ?? '', bloques, incluidos, omitidos };
}

/** Construye la regex para filtros de Vendedores por IDs seleccionados. */
export function construirRegexVendedores(
  ids: readonly string[],
  maxCaracteres = 250,
): ResultadoRegex {
  const set = new Set(ids);
  const patrones = MODS_VENDEDOR.filter((m) => set.has(m.id)).map((m) => m.regex);
  return construirRegexPatrones(patrones, maxCaracteres);
}

/** Construye la regex para filtros de Reliquias por IDs seleccionados. */
export function construirRegexReliquias(
  ids: readonly string[],
  maxCaracteres = 250,
): ResultadoRegex {
  const set = new Set(ids);
  const patrones = MODS_RELIQUIA.filter((m) => set.has(m.id)).map((m) => m.regex);
  return construirRegexPatrones(patrones, maxCaracteres);
}

/**
 * Genera una regex compacta para coincidir con enteros >= `min` (entre 1 y 100).
 * Ej.: 80 -> `([89]\d|100)`, 82 -> `(8[2-9]|9\d|100)`.
 */
export function regexEnteroMinimo(min: number): string {
  const n = Math.max(1, Math.min(100, Math.floor(min)));
  if (n === 100) return '100';
  const partes: string[] = [];
  if (n < 10) {
    partes.push(n === 9 ? '9' : `[${n}-9]`);
    partes.push('[1-9]\\d');
  } else {
    const dec = Math.floor(n / 10);
    const uni = n % 10;
    if (uni === 0) {
      partes.push(dec === 9 ? '9\\d' : `[${dec}-9]\\d`);
    } else {
      partes.push(uni === 9 ? `${dec}9` : `${dec}[${uni}-9]`);
      if (dec < 9) {
        partes.push(dec + 1 === 9 ? '9\\d' : `[${dec + 1}-9]\\d`);
      }
    }
  }
  partes.push('100');
  return partes.length > 1 ? `(${partes.join('|')})` : partes[0];
}

/** Construye la regex combinada de Stash / Ítems respetando `maxCaracteres`. */
export function construirRegexStash(
  op: OpcionesRegexStash,
  maxCaracteres = 250,
): { texto: string; excede: boolean } {
  const partes: string[] = [];

  if (op.rarezas.length === 1) {
    partes.push(`"rarity: ${op.rarezas[0]}"`);
  } else if (op.rarezas.length > 1 && op.rarezas.length < 4) {
    partes.push(`"rarity: (${op.rarezas.join('|')})"`);
  }

  if (op.ilvlMin !== null && Number.isFinite(op.ilvlMin) && op.ilvlMin >= 1) {
    partes.push(`"item level: ${regexEnteroMinimo(op.ilvlMin)}"`);
  }

  if (op.calidad) partes.push('quality:');
  if (op.huecos) partes.push('sockets:');
  if (op.corrupto === 'si') partes.push('corrupted');
  else if (op.corrupto === 'no') partes.push('!corrupted');
  if (op.fracturado) partes.push('fractured');

  const inc = partirTerminos(op.incluir);
  if (inc.length) {
    const unido = inc.join('|');
    partes.push(/\s/.test(unido) || inc.length > 1 ? `"${unido}"` : unido);
  }

  const exc = partirTerminos(op.excluir);
  if (exc.length) {
    const unido = exc.join('|');
    partes.push(`!"${unido}"`);
  }

  const texto = partes.join(' ');
  return { texto, excede: texto.length > maxCaracteres };
}
