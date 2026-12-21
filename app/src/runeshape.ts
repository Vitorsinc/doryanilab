// Expedición (libro «Runeshape Combinations»): interpreta las líneas del OCR de pantalla,
// agrupa la columna de premios y estima su valor usando los precios ya descargados de poe.ninja.
// Lógica pura, sin DOM ni Tauri.
import { claseDeBase, listarBasesIncluidas } from './bases';

export interface LineaOcr {
  texto: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface CapturaTexto {
  ancho: number;
  alto: number;
  lineas: LineaOcr[];
}

export type PremioRuneshape =
  | { tipo: 'moneda'; nombre: string; cantidad: number }
  | { tipo: 'unico'; categoria: string }
  | { tipo: 'desconocido' };

export interface FilaRuneshape {
  texto: string;
  premio: PremioRuneshape;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface UnicoFuente {
  nombre?: string;
  base?: string;
  valor: number;
}

export interface FuenteRuneshape {
  buscarExchange(nombre: string): { valor: number; nombre?: string } | undefined;
  /** Lista de nombres conocidos (como `Ninja.nombresConocidos()`) para tolerar pequeños fallos de OCR. */
  nombresConocidos?(): readonly string[];
  todosLosUnicos(): readonly UnicoFuente[];
}

export interface ValorFila {
  valor: number;
  detalle?: string;
}

export interface MapaBasesRuneshape {
  /** Base normalizada (minúsculas) → clase del objeto en el juego (p. ej. "rusted greathelm" → "Helmets"). */
  clasePorBase: ReadonlyMap<string, string>;
  /** Categoría o clase normalizada → clase del objeto en el juego (p. ej. "helmet" → "Helmets"). */
  clasePorCategoria: ReadonlyMap<string, string>;
}

/** Tolerancia horizontal para considerar que dos líneas comparten el mismo borde derecho (1,5 % del ancho en 16:9). */
const TOLERANCIA_BORDE_DERECHO = 0.015;
const MIN_FILAS_COLUMNA = 2;
const MIN_UNICOS_MEDIANA = 3;
const MAX_DISTANCIA_NOMBRE = 2;

const CATEGORIAS_NORMALIZADAS: Readonly<Record<string, string>> = {
  helmet: 'Helmet',
  helmets: 'Helmet',
  gloves: 'Gloves',
  glove: 'Gloves',
  boots: 'Boots',
  boot: 'Boots',
  'body armour': 'Body Armour',
  'body armours': 'Body Armour',
  'body armor': 'Body Armour',
  'body armors': 'Body Armour',
};

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Corrige errores habituales del OCR en los prefijos de cantidad («IX» → «1x», «ZX» → «2x», etc.). */
export function corregirTextoOcr(texto: string): string {
  // Primero las cantidades («IX» → «1x»): la limpieza de basura de abajo se comería un «|» inicial.
  let limpio = texto
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[Il1|!][xX](?=\s+)/, '1x')
    .replace(/^[zZ][xX](?=\s+)/, '2x')
    .replace(/^(\d+)X(?=\s+)/, '$1x');
  if (/^\d+x\s/.test(limpio)) return limpio;
  // Basura delante («• Unique Helmet», «a Unique Helmet»): símbolos sueltos o una sola letra antes de la palabra.
  limpio = limpio.replace(/^[^A-Za-z0-9]+/, '').replace(/^[A-Za-z]\s+(?=[A-Za-z]{3})/, '');
  // «Unigue», «Uniaue», «Unlque»…: la primera o segunda palabra a una letra de distancia de «Unique».
  return limpio.replace(/^(Rare\s+)?([A-Za-z]{6})(?=\s)/i, (m, rare: string | undefined, palabra: string) =>
    distanciaEdicion(palabra.toLowerCase(), 'unique') === 1 ? `${rare ?? ''}Unique` : m);
}

/** Normaliza la categoría tolerando una letra mal leída por el OCR («Cloves» → «Gloves»). */
function categoriaAproximada(raw: string): string {
  const n = norm(raw);
  const exacta = CATEGORIAS_NORMALIZADAS[n];
  if (exacta) return exacta;
  for (const [clave, valor] of Object.entries(CATEGORIAS_NORMALIZADAS)) {
    if (clave.length >= 5 && distanciaEdicion(n, clave) <= 1) return valor;
  }
  return raw;
}

/** Interpreta el texto ya corregido de una fila del libro de Runeshape. */
export function parsearPremio(texto: string): PremioRuneshape {
  const limpio = texto.trim();
  if (!limpio) return { tipo: 'desconocido' };

  const moneda = /^(\d+)x\s+(.+)$/i.exec(limpio);
  if (moneda) {
    const cantidad = Number(moneda[1]);
    const nombre = moneda[2].trim();
    if (Number.isFinite(cantidad) && cantidad > 0 && nombre) {
      return { tipo: 'moneda', nombre, cantidad };
    }
  }

  if (/^(?:Rare\s+)?Unique\s+Item$/i.test(limpio)) {
    return { tipo: 'unico', categoria: 'Cualquiera' };
  }

  const unico = /^(?:Rare\s+)?Unique\s+(.+)$/i.exec(limpio);
  if (unico) {
    const raw = unico[1].trim();
    if (raw) {
      const categoria = categoriaAproximada(raw);
      return { tipo: 'unico', categoria };
    }
  }

  return { tipo: 'desconocido' };
}

/**
 * Extrae las filas de premios del libro: elige el grupo más numeroso de líneas alineadas por el borde
 * derecho (`x + ancho`, tolerancia del 1,5 % del ancho de la captura) que contenga al menos un premio
 * reconocible, descarta si hay menos de 2 líneas y devuelve las filas ordenadas de arriba abajo por `y`.
 */
export function leerFilas(captura: CapturaTexto): FilaRuneshape[] {
  if (captura.ancho <= 0 || captura.lineas.length < MIN_FILAS_COLUMNA) return [];

  interface Entrada {
    texto: string;
    premio: PremioRuneshape;
    x: number;
    y: number;
    ancho: number;
    alto: number;
    der: number;
  }

  const entradas: Entrada[] = [];
  for (const l of captura.lineas) {
    const texto = corregirTextoOcr(l.texto);
    if (!texto) continue;
    entradas.push({
      texto,
      premio: parsearPremio(texto),
      x: l.x,
      y: l.y,
      ancho: l.ancho,
      alto: l.alto,
      der: l.x + l.ancho,
    });
  }
  if (entradas.length < MIN_FILAS_COLUMNA) return [];

  entradas.sort((a, b) => a.der - b.der);
  // El interfaz escala con el alto: se mide con el ancho que tendría la captura en 16:9, no con el real (panorámicos).
  const tol = ((captura.alto * 16) / 9) * TOLERANCIA_BORDE_DERECHO;

  let mejor: Entrada[] = [];
  let mejorReconocidos = 0;
  let mejorDispersion = Infinity;

  let j = 0;
  for (let i = 0; i < entradas.length; i++) {
    while (j < entradas.length && entradas[j].der - entradas[i].der <= tol) j++;
    const longitud = j - i;
    if (longitud < MIN_FILAS_COLUMNA) continue;

    let reconocidos = 0;
    for (let k = i; k < j; k++) {
      if (entradas[k].premio.tipo !== 'desconocido') reconocidos++;
    }
    if (reconocidos === 0) continue;

    const dispersion = entradas[j - 1].der - entradas[i].der;
    const esMejor =
      longitud > mejor.length ||
      (longitud === mejor.length && reconocidos > mejorReconocidos) ||
      (longitud === mejor.length && reconocidos === mejorReconocidos && dispersion < mejorDispersion);

    if (esMejor) {
      mejor = entradas.slice(i, j);
      mejorReconocidos = reconocidos;
      mejorDispersion = dispersion;
    }
  }

  if (mejor.length < MIN_FILAS_COLUMNA) return [];

  return mejor
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map(({ texto, premio, x, y, ancho, alto }) => ({ texto, premio, x, y, ancho, alto }));
}

/** Distancia de edición (Levenshtein) entre dos cadenas. */
export function distanciaEdicion(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const costo = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + costo);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

let mapaBasesCache: Promise<MapaBasesRuneshape> | undefined;

/**
 * Carga y cachea la relación base → clase de objeto a partir de `datos-bases.json` reutilizando `bases.ts`.
 * No se importa el JSON de forma estática para mantenerlo fuera del paquete inicial del overlay.
 */
export function cargarMapaBases(): Promise<MapaBasesRuneshape> {
  mapaBasesCache ??= listarBasesIncluidas().then((bases) => {
    const clasePorBase = new Map<string, string>();
    const clasePorCategoria = new Map<string, string>();
    for (const b of bases) {
      const clase = claseDeBase(b);
      if (!clase) continue;
      clasePorBase.set(norm(b.nombre), clase);
      clasePorCategoria.set(norm(clase), clase);
      const claseTipo = claseDeBase({ tipo: b.tipo });
      if (claseTipo) clasePorCategoria.set(norm(b.tipo), claseTipo);
    }
    // Subtipos que en PoE2 tienen clase propia distinta de su tipo en PoB2.
    clasePorCategoria.set('quarterstaff', 'Quarterstaves');
    clasePorCategoria.set('buckler', 'Bucklers');
    return { clasePorBase, clasePorCategoria };
  });
  return mapaBasesCache;
}

function mediana(valores: readonly number[]): number | null {
  if (valores.length < MIN_UNICOS_MEDIANA) return null;
  const ordenados = valores.slice().sort((a, b) => a - b);
  const mitad = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 1
    ? ordenados[mitad]
    : (ordenados[mitad - 1] + ordenados[mitad]) / 2;
}

function buscarMoneda(
  nombre: string,
  fuente: FuenteRuneshape,
): { valor: number; nombreEncontrado?: string } | null {
  const exacto = fuente.buscarExchange(nombre);
  if (exacto && Number.isFinite(exacto.valor) && exacto.valor > 0) {
    return { valor: exacto.valor };
  }

  const candidatos = fuente.nombresConocidos?.();
  if (!candidatos?.length) return null;

  const objetivo = norm(nombre);
  let mejorDist = MAX_DISTANCIA_NOMBRE + 1;
  let mejorRes: { valor: number; nombreEncontrado: string } | null = null;

  for (const c of candidatos) {
    const d = distanciaEdicion(objetivo, norm(c));
    if (d > MAX_DISTANCIA_NOMBRE || d >= mejorDist) continue;
    const p = fuente.buscarExchange(c);
    if (!p || !Number.isFinite(p.valor) || p.valor <= 0) continue;
    mejorDist = d;
    mejorRes = { valor: p.valor, nombreEncontrado: p.nombre ?? c };
  }

  return mejorRes;
}

function valorarFilaConMapa(
  fila: FilaRuneshape,
  fuente: FuenteRuneshape,
  mapa: MapaBasesRuneshape,
): ValorFila | null {
  const { premio } = fila;
  if (premio.tipo === 'desconocido') return null;

  if (premio.tipo === 'moneda') {
    const encontrado = buscarMoneda(premio.nombre, fuente);
    if (!encontrado) return null;
    return {
      valor: encontrado.valor * premio.cantidad,
      ...(encontrado.nombreEncontrado ? { detalle: encontrado.nombreEncontrado } : {}),
    };
  }

  const unicos = fuente.todosLosUnicos();
  if (premio.categoria === 'Cualquiera') {
    const precios = unicos
      .map((u) => u.valor)
      .filter((v) => Number.isFinite(v) && v > 0);
    const med = mediana(precios);
    return med === null ? null : { valor: med, detalle: `mediana de ${precios.length} únicos` };
  }

  const claseObjetivo = mapa.clasePorCategoria.get(norm(premio.categoria));
  if (!claseObjetivo) return null;

  const precios: number[] = [];
  for (const u of unicos) {
    if (!u.base || !Number.isFinite(u.valor) || u.valor <= 0) continue;
    if (mapa.clasePorBase.get(norm(u.base)) === claseObjetivo) {
      precios.push(u.valor);
    }
  }

  const med = mediana(precios);
  return med === null ? null : { valor: med, detalle: `mediana de ${precios.length} únicos` };
}

/** Valora una sola fila en la divisa primaria de poe.ninja (o `null` si no hay datos suficientes). */
export async function valorarFila(
  fila: FilaRuneshape,
  fuente: FuenteRuneshape,
  mapaBases?: MapaBasesRuneshape,
): Promise<ValorFila | null> {
  const mapa = mapaBases ?? await cargarMapaBases();
  return valorarFilaConMapa(fila, fuente, mapa);
}

/** Valora todas las filas en orden, devolviendo un valor en la divisa primaria o `null` por cada una. */
export async function valorarFilas(
  filas: readonly FilaRuneshape[],
  fuente: FuenteRuneshape,
  mapaBases?: MapaBasesRuneshape,
): Promise<Array<ValorFila | null>> {
  if (!filas.length) return [];
  const mapa = mapaBases ?? await cargarMapaBases();
  return filas.map((f) => valorarFilaConMapa(f, fuente, mapa));
}

/** Índice de la fila con mayor valor estimado, o `-1` si ninguna fila tiene valor. */
export function marcarMejor(valores: ReadonlyArray<ValorFila | null>): number {
  let mejorIdx = -1;
  let mejorVal = -Infinity;
  for (let i = 0; i < valores.length; i++) {
    const v = valores[i];
    if (v !== null && Number.isFinite(v.valor) && v.valor > mejorVal) {
      mejorVal = v.valor;
      mejorIdx = i;
    }
  }
  return mejorIdx;
}
