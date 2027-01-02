// Expedición (libro «Runeshape Combinations»): interpreta las líneas del OCR de pantalla,
// agrupa la columna de premios y estima su valor usando los precios ya descargados de poe.ninja.
// Lógica pura, sin DOM ni Tauri.
import { tx } from './i18n';
import { LOCAL } from './i18n';
import { claseDeBase, listarBasesIncluidas } from './bases';
import { abreviar, Divisas, type Ninja } from './ninja';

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
  /** Gemas de habilidad o soporte («Skill: X», «Skill Level 20: X», «Support: X»): se pueden consultar en trade2. */
  | { tipo: 'gema'; nombre: string; nivel?: number }
  /** Montones de Verisium u otros premios no comerciables. */
  | { tipo: 'otro'; nombre: string }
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
/** Título del libro, que el OCR lee torcido («QuEhape Combiwat10W6», «Ruweshape CoJiwaüows '»). */
const TITULO = /hape.*(?:omb|\bco)/i;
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

  // «Skill: X», «Skill Level 20: X» y «Support: X»; el OCR lee «Sklll», «Leve1», «2O» y a veces pierde los dos puntos.
  const gema = /^(?:Sk[il1|]{3}|Support)(?:\s+Leve[l1i|]\s+([0-9Oo]+))?\b[^A-Za-z0-9]*(.+)$/i.exec(limpio);
  if (gema) {
    const nombre = gema[2].trim();
    const n = gema[1] ? Number(gema[1].replace(/[Oo]/g, '0')) : NaN;
    const nivel = Number.isInteger(n) && n >= 1 && n <= 40 ? n : undefined;
    if (nombre) return { tipo: 'gema', nombre, ...(nivel !== undefined ? { nivel } : {}) };
  }
  // El icono de la última runa puede tapar «Skill»: queda «Level 20: X», o restos como «ill Level 20: X».
  const sinSkill = /^.{0,10}?eve[l1i|]\s*([0-9Oo]{1,2})\s*[:;.]\s*(.+)$/i.exec(limpio);
  if (sinSkill) {
    const nivel = Number(sinSkill[1].replace(/[Oo]/g, '0'));
    return { tipo: 'gema', nombre: sinSkill[2].trim(), ...(nivel >= 1 && nivel <= 40 ? { nivel } : {}) };
  }
  if (/^Verisium\s+P[il1|]{2}e\b/i.test(limpio)) return { tipo: 'otro', nombre: 'Verisium Pile' };

  return { tipo: 'desconocido' };
}

/** Une los trozos de una misma fila que el OCR separa («Sklll» + «• : Conductive Runes»). */
function unirTrozos(lineas: readonly LineaOcr[]): LineaOcr[] {
  const salida: LineaOcr[] = [];
  for (const l of [...lineas].sort((a, b) => a.x - b.x)) {
    const previa = salida.find((p) => {
      const alto = Math.max(p.alto, l.alto);
      return Math.abs(p.y + p.alto / 2 - l.y - l.alto / 2) < alto / 2 && l.x - (p.x + p.ancho) < alto;
    });
    if (!previa) { salida.push({ ...l }); continue; }
    const der = Math.max(previa.x + previa.ancho, l.x + l.ancho);
    const abajo = Math.max(previa.y + previa.alto, l.y + l.alto);
    previa.texto += ` ${l.texto}`;
    previa.y = Math.min(previa.y, l.y);
    previa.ancho = der - previa.x;
    previa.alto = abajo - previa.y;
  }
  return salida;
}

/** Quita la letra suelta o puntuación que deja el borde del libro al final («Verisium Pile B:», «1x Chilling Flux 'Q.») y encoge la caja en proporción. */
function sinRestoFinal(l: LineaOcr): LineaOcr {
  // I, V, X pueden ser un número romano («Close Combat II»).
  const texto = l.texto.replace(/(?<=[a-z])\s+(?:[^A-Za-z0-9)]*[A-HJ-UWYZa-z][^A-Za-z0-9)]*|[^A-Za-z0-9)]+)$/, '');
  return texto === l.texto ? l : { ...l, texto, ancho: Math.round((l.ancho * texto.length) / l.texto.length) };
}

/**
 * Extrae las filas de premios del libro: elige el grupo más numeroso de líneas alineadas por el borde
 * derecho (`x + ancho`, tolerancia del 1,5 % del ancho de la captura) que contenga al menos un premio
 * reconocible (o sea de un libro con el título a la vista: así un premio nuevo sale como «?»), descarta si hay menos de 2 líneas y devuelve las filas ordenadas de arriba abajo por `y`.
 */
export function leerFilas(captura: CapturaTexto): FilaRuneshape[] {
  if (captura.ancho <= 0 || captura.lineas.length < 1) return [];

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
  const conTitulo = captura.lineas.some((l) => TITULO.test(l.texto));
  // El libro termina en ~0,545 × alto; en capturas completas del juego, un grupo de líneas desconocidas más a la
  // derecha (p. ej. un tooltip abierto junto al libro y cortado en 0,62 × alto) está fuera del libro.
  const limiteDer = captura.alto > 0 && captura.ancho >= captura.alto * 1.3 ? captura.alto * 0.55 : Infinity;
  for (const l of unirTrozos(captura.lineas).map(sinRestoFinal)) {
    if (TITULO.test(l.texto)) continue;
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
  if (entradas.length < 1) return [];

  entradas.sort((a, b) => a.der - b.der);
  // El interfaz escala con el alto: se mide con el ancho que tendría la captura en 16:9, no con el real (panorámicos).
  const tol = ((captura.alto * 16) / 9) * TOLERANCIA_BORDE_DERECHO;
  const hayReconocidos = entradas.some((e) => e.premio.tipo !== 'desconocido');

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
    if (reconocidos === 0 && !(conTitulo && !hayReconocidos && longitud >= 3 && entradas[j - 1].der <= limiteDer)) continue;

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

  if (mejor.length < MIN_FILAS_COLUMNA) {
    // Un libro con una sola combinación: no hay columna que alinear, vale la única línea que sea un premio reconocible.
    const reconocidas = entradas.filter((e) => e.premio.tipo !== 'desconocido');
    mejor = reconocidas.length === 1 ? reconocidas : [];
  }
  if (mejor.length === 0) return [];

  return mejor
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map(({ texto, premio, x, y, ancho, alto }) => ({ texto, premio, x, y, ancho, alto }));
}

/**
 * Cajas para colocar las etiquetas: el OCR mide cada línea según sus letras, así que se igualan el borde derecho y el
 * alto (la mediana) para que salgan en columna y del mismo tamaño.
 */
export function cajasAlineadas(filas: readonly FilaRuneshape[]): Array<Pick<FilaRuneshape, 'x' | 'y' | 'ancho' | 'alto'>> {
  if (!filas.length) return [];
  const central = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
  const derecha = central(filas.map((f) => f.x + f.ancho));
  const alto = central(filas.map((f) => f.alto));
  return filas.map((f) => ({ x: f.x, y: Math.round(f.y + (f.alto - alto) / 2), ancho: derecha - f.x, alto }));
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

  if (premio.tipo === 'gema') {
    if (premio.nivel === undefined) {
      const precio = fuente.buscarExchange(premio.nombre);
      if (precio && precio.valor > 0) return { valor: precio.valor };
    }
    return null;
  }

  if (premio.tipo === 'otro') {
    const precio = fuente.buscarExchange(premio.nombre);
    return precio && precio.valor > 0 ? { valor: precio.valor } : null;
  }

  const unicos = fuente.todosLosUnicos();
  if (premio.categoria === 'Cualquiera') {
    const precios = unicos
      .map((u) => u.valor)
      .filter((v) => Number.isFinite(v) && v > 0);
    const med = mediana(precios);
    return med === null ? null : { valor: med, detalle: tx`mediana de ${precios.length} únicos` };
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
  return med === null ? null : { valor: med, detalle: tx`mediana de ${precios.length} únicos` };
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

/**
 * Resuelve el nombre leído por OCR al `type` exacto del catálogo de gemas de `trade2`.
 * Primero busca coincidencia exacta sin distinguir mayúsculas; si no, admite hasta distancia de edición 2.
 */
export function resolverNombreGema(nombre: string, conocidas: readonly string[]): string {
  const limpio = nombre.trim();
  if (!conocidas.length || !limpio) return limpio;
  const objetivo = norm(limpio);
  for (const c of conocidas) {
    if (norm(c) === objetivo) return c;
  }
  let mejorDist = MAX_DISTANCIA_NOMBRE + 1;
  let mejor = limpio;
  for (const c of conocidas) {
    const d = distanciaEdicion(objetivo, norm(c));
    if (d <= MAX_DISTANCIA_NOMBRE && d < mejorDist) {
      mejorDist = d;
      mejor = c;
    }
  }
  return mejor;
}

/** Consulta `trade2` para una gema del libro de Expedición (sin categoría ni filtro de divisa). */
export function consultaGemaRuneshape(
  tipo: string,
  nivel: number | undefined,
  opciones: { estado: string; tiempo?: string },
) {
  const misc: Record<string, unknown> = { corrupted: { option: 'false' } };
  if (nivel !== undefined && nivel > 0) misc.gem_level = { min: nivel };
  const filters: Record<string, unknown> = {
    misc_filters: { filters: misc },
    ...(opciones.tiempo ? { trade_filters: { filters: { indexed: { option: opciones.tiempo } } } } : {}),
  };
  return {
    query: { status: { option: opciones.estado }, type: tipo, filters },
    sort: { price: 'asc' },
  };
}

/**
 * Redondeo compacto para las etiquetas del libro de Expedición: como mucho 1 decimal, y si la parte decimal
 * llega a ,9 (p. ej. 0,9 / 4,92 / 0,86) se redondea hacia arriba al siguiente entero.
 */
export function redondearLibro(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 999.5) {
    const miles = n / 1000;
    const d1 = Math.round(miles * 10) / 10;
    const v = miles >= 9.95 || Math.round((d1 % 1) * 10) === 9 ? Math.ceil(d1) : d1;
    return `${v.toLocaleString(LOCAL)}k`;
  }
  if (n >= 100) return Math.round(n).toLocaleString(LOCAL);
  const d1 = Math.round(n * 10) / 10;
  if (d1 === 0) return Number(n.toFixed(2)).toLocaleString(LOCAL);
  const v = Math.round((d1 % 1) * 10) === 9 ? Math.ceil(d1) : d1;
  return v.toLocaleString(LOCAL);
}

/** Formatea un precio del libro de Expedición usando la misma divisa que `precioEn`, pero con `redondearLibro`. */
export function formatearPrecioLibro(divisas: Divisas, valorPrimaria: number, moneda?: string): string {
  const tasa = moneda === divisas.primaria ? 1 : divisas.tasas.get(moneda ?? '');
  if (moneda && tasa) {
    return `${redondearLibro(valorPrimaria * tasa)} ${abreviar(moneda)}`;
  }
  const sec = divisas.tasas.get(divisas.menor);
  if (valorPrimaria < 1 && sec) {
    return `${redondearLibro(valorPrimaria * sec)} ${abreviar(divisas.menor)}`;
  }
  return `${redondearLibro(valorPrimaria)} ${abreviar(divisas.primaria)}`;
}

/**
 * Copia `ninja.divisas` añadiendo las tasas de monedas que están en el exchange (regal, transmute, alch, etc.)
 * sin mutar `ninja.divisas.tasas`, porque `Divisas.indexarValores` espera solo las de `core.rates`.
 */
export function divisasConExchange(ninja: Pick<Ninja, 'divisas' | 'buscarExchange'>): Divisas {
  const copia = new Divisas();
  copia.primaria = ninja.divisas.primaria;
  copia.secundaria = ninja.divisas.secundaria;
  copia.nombres = new Map(ninja.divisas.nombres);
  copia.tasas = new Map(ninja.divisas.tasas);
  for (const [id, nombre] of copia.nombres) {
    if (copia.tasas.has(id)) continue;
    const p = ninja.buscarExchange(nombre);
    if (p && Number.isFinite(p.valor) && p.valor > 0) copia.tasas.set(id, 1 / p.valor);
  }
  return copia;
}
