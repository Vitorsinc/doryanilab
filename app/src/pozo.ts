// Well of Souls: las opciones no se pueden copiar, así que se leen de la captura (F8) y se dice el tier de cada una.
// La comparación del texto leído con los mods está adaptada de LazyPoe2 (`src/item/screen-read.ts`, GPL-3.0).
import type { ModPob, RespuestaModsPob } from './crafteo';
import type { EtiquetaRune } from './etiquetas-pos';
import type { LineaOcr } from './runeshape';

/** Un mod con todos sus tiers, del mejor (T1) al peor. */
export interface FamiliaMod { lineas: string[]; tiers: ModPob[] }

export interface OpcionPozo {
  familia: FamiliaMod;
  /** 1 = el mejor. Sin él, los valores leídos no encajan en ningún tier (un número mal leído). */
  tier?: number;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

const PARECIDO_MINIMO = 0.8;
/** Con una sola línea parecida a un mod puede ser cualquier otra ventana del juego. */
const MINIMO_OPCIONES = 2;

const RANGO_TRAS_VALOR = /(\d)\s*\(\s*-?[\d.,]+\s*[-–]\s*-?[\d.,]+\s*\)/g;

/** «(110-134)% increased Physical Damage» → «#% increased physical damage». */
export function esqueleto(texto: string): string {
  return texto
    .toLowerCase()
    .replace(RANGO_TRAS_VALOR, '$1')
    .replace(/[+-]?\(?-?\d+(?:[.,]\d+)?(?:\s*[-–]\s*-?\d+(?:[.,]\d+)?)?\)?/g, '#')
    .replace(/[^a-z#%]+/g, ' ')
    .trim();
}

/** Cifras que el OCR pone donde hay letras: «lncreased», «0f», «Dama5e». */
function limpiarOcr(texto: string): string {
  return texto
    .replace(/\|/g, 'l')
    .replace(/(?<=[A-Za-z])0(?=[A-Za-z])|\b0(?=[a-z])/g, 'o')
    .replace(/(?<=[A-Za-z])1(?=[A-Za-z])|(?<=[A-Za-z])1\b/g, 'l')
    .replace(/(?<=[A-Za-z])5(?=[A-Za-z])/g, 's');
}

/** Valores de una línea leída, en orden. El guion de «10-20» no es un signo. */
export function valoresLeidos(texto: string): number[] {
  return [...texto.replace(RANGO_TRAS_VALOR, '$1').matchAll(/(?<!\d\s*)-?\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.')));
}

/** Un rango por valor: «(10-20)% … +5 to …» → [[10, 20], [5, 5]]. */
export function rangosDe(texto: string): Array<[number, number]> {
  return [...texto.matchAll(/\(\s*(-?[\d.]+)\s*[-–]\s*(-?[\d.]+)\s*\)|(?<![\d)]\s*)-?\d[\d.]*|\d[\d.]*/g)].map((m) => {
    const a = m[1] !== undefined ? Number(m[1]) : Number(m[0]);
    const b = m[2] !== undefined ? Number(m[2]) : a;
    return [Math.min(a, b), Math.max(a, b)];
  });
}

/** 1 = mismo texto, 0 = nada en común (Levenshtein). */
export function parecido(a: string, b: string): number {
  if (a === b) return 1;
  if (!a || !b) return 0;
  let previa = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) fila[j] = Math.min(previa[j] + 1, fila[j - 1] + 1, previa[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previa = fila;
  }
  return 1 - previa[b.length] / Math.max(a.length, b.length);
}

/** Lo que puede salir en el pozo para una base: los mods normales y los de Abyss. */
export function familiasDelPozo(mods: Pick<RespuestaModsPob, 'pool' | 'abyss'>): FamiliaMod[] {
  const familias = new Map<string, FamiliaMod>();
  for (const m of [...mods.pool.filter((x) => x.peso > 0), ...(mods.abyss ?? [])]) {
    const lineas = m.lineas.flatMap((l) => l.split('\n')).map(esqueleto);
    const clave = [m.tipo, m.grupo, ...lineas].join('|');
    const familia = familias.get(clave) ?? { lineas, tiers: [] };
    if (!familia.tiers.some((t) => t.id === m.id)) familia.tiers.push(m);
    familias.set(clave, familia);
  }
  for (const f of familias.values()) f.tiers.sort((a, b) => b.nivel - a.nivel);
  return [...familias.values()];
}

function tierDe(familia: FamiliaMod, valores: number[]): number | undefined {
  const i = familia.tiers.findIndex((t) => {
    const rangos = rangosDe(t.lineas.join('\n'));
    return rangos.length > 0 && rangos.length === valores.length && rangos.every(([min, max], k) => valores[k] >= min && valores[k] <= max);
  });
  return i < 0 ? undefined : i + 1;
}

/**
 * Las líneas de la caja de opciones. El panel sale centrado en lo que deja libre el inventario y escala con el alto de la
 * ventana; medido en capturas de Vitor. Fuera quedan la descripción del item (mods parecidos), el botón CONFIRM y el
 * nombre de la zona «The Well of Souls» junto al minimapa.
 */
export function lineasDeOpciones(lineas: readonly LineaOcr[], ancho: number, alto: number): LineaOcr[] {
  const centro = (ancho - 0.615 * alto) / 2;
  const titulo = lineas.find((l) => {
    const cx = l.x + l.ancho / 2;
    const cy = l.y + l.alto / 2;
    return parecido(esqueleto(l.texto), 'the well of souls') >= 0.7
      && Math.abs(cx - centro) <= 0.25 * alto
      && cy >= 0.14 * alto && cy <= 0.36 * alto;
  });
  const x = titulo ? titulo.x + titulo.ancho / 2 : centro;
  const yMin = titulo ? titulo.y + titulo.alto / 2 + 0.2 * alto : 0.42 * alto;
  const yMax = titulo ? titulo.y + titulo.alto / 2 + 0.48 * alto : 0.76 * alto;
  return lineas.filter((l) => {
    const cy = l.y + l.alto / 2;
    return Math.abs(l.x + l.ancho / 2 - x) <= 0.27 * alto
      && cy >= yMin && cy <= yMax
      && parecido(esqueleto(l.texto), 'confirm') < 0.75;
  });
}

/**
 * Los mods reconocidos, de arriba abajo. Los de dos líneas las necesitan una debajo de la otra. Con `todas`, si queda una
 * línea sin reconocer no se da ninguno: la base no se ha visto y puede ser de otro tipo de item.
 */
export function reconocerOpciones(lineas: readonly LineaOcr[], familias: readonly FamiliaMod[], todas = false): OpcionPozo[] {
  const leidas = [...lineas]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((l) => ({ ...l, texto: limpiarOcr(l.texto), forma: esqueleto(limpiarOcr(l.texto)) }))
    .filter((l) => l.forma.replace(/[^a-z]/g, '').length >= 6);
  const opciones: OpcionPozo[] = [];
  for (let i = 0; i < leidas.length; i++) {
    let mejor: { familia: FamiliaMod; parecido: number } | undefined;
    for (const familia of familias) {
      const n = familia.lineas.length;
      if (i + n > leidas.length) continue;
      const media = familia.lineas.reduce((s, l, k) => s + parecido(leidas[i + k].forma, l), 0) / n;
      if (media < PARECIDO_MINIMO) continue;
      if (!mejor || media > mejor.parecido || (media === mejor.parecido && n > mejor.familia.lineas.length)) mejor = { familia, parecido: media };
    }
    if (!mejor) {
      if (todas) return [];
      continue;
    }
    const partes = leidas.slice(i, i + mejor.familia.lineas.length);
    const x = Math.min(...partes.map((p) => p.x));
    const tier = tierDe(mejor.familia, valoresLeidos(partes.map((p) => p.texto).join('\n')));
    opciones.push({
      familia: mejor.familia, ...(tier ? { tier } : {}),
      x, y: partes[0].y, ancho: Math.max(...partes.map((p) => p.x + p.ancho)) - x, alto: partes[0].alto,
    });
    i += partes.length - 1;
  }
  return opciones.length >= MINIMO_OPCIONES ? opciones : [];
}

/** La base que se ve en la descripción del item del pozo, si no hay duda. */
export function baseEnPantalla(lineas: readonly LineaOcr[], bases: readonly string[]): string | undefined {
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  const leidas = new Set(lineas.map((l) => norm(limpiarOcr(l.texto))));
  const vistas = [...new Set(bases)].filter((b) => leidas.has(norm(b)));
  return vistas.length === 1 ? vistas[0] : undefined;
}

export function etiquetasDelPozo(opciones: readonly OpcionPozo[]): EtiquetaRune[] {
  return opciones.map(({ familia, tier, x, y, ancho, alto }) => ({
    x, y, ancho, alto,
    texto: tier ? `T${tier}/${familia.tiers.length}` : '?',
    estado: tier ? 'ok' : 'desconocido',
    mejor: tier === 1,
  }));
}

/**
 * Cuando no se ha visto la base (sin copiar el item ni pasar el ratón), prueba contra todos los pools de mods y combina
 * las clases compatibles: si todas dan el mismo tier muestra `T5/9`, y si difieren muestra el rango `T5–6`.
 */
export function etiquetasSinBase(
  lineas: readonly LineaOcr[],
  catalogos: readonly (readonly FamiliaMod[])[],
): EtiquetaRune[] {
  const encajes = catalogos.map((f) => reconocerOpciones(lineas, f, true)).filter((ops) => ops.length >= MINIMO_OPCIONES);
  if (!encajes.length) return [];
  const maxOps = Math.max(...encajes.map((e) => e.length));
  const mejores = encajes.filter((e) => e.length === maxOps);
  return mejores[0].map((ref, idx) => {
    const pares = mejores
      .map((ops) => ops[idx])
      .filter((o) => o.tier !== undefined)
      .map((o) => [o.tier!, o.familia.tiers.length] as const);
    if (!pares.length) {
      return { x: ref.x, y: ref.y, ancho: ref.ancho, alto: ref.alto, texto: '?', estado: 'desconocido', mejor: false };
    }
    const tiers = pares.map(([t]) => t);
    const totales = new Set(pares.map(([, n]) => n));
    const min = Math.min(...tiers);
    const max = Math.max(...tiers);
    const texto = min === max
      ? (totales.size === 1 ? `T${min}/${pares[0][1]}` : `T${min}`)
      : `T${min}–${max}`;
    return { x: ref.x, y: ref.y, ancho: ref.ancho, alto: ref.alto, texto, estado: 'ok', mejor: max === 1 };
  });
}

