// Idioma de la interfaz. El español es el texto original, escrito en el propio código; el inglés sale de `i18n/en.json`,
// donde la clave es el texto en español con {0}, {1}… en lugar de los valores.
//
//   tx('Sin precio')                     tx`Pila de ${n}: ${total}`
//
// El idioma se decide al cargar la ventana y no cambia hasta que se recarga: así también valen los textos constantes.
import en from './i18n/en.json';

export type Idioma = 'es' | 'en';

export const IDIOMAS: readonly { readonly id: Idioma; readonly nombre: string }[] = [
  { id: 'es', nombre: 'Español' },
  { id: 'en', nombre: 'English' },
];

export const CLAVE_IDIOMA = 'onmypath.idioma';
/** Última versión cuyas novedades se han visto (la usa `novedades.ts`; está aquí para no importar en círculo). */
export const CLAVE_NOVEDADES = 'onmypath.novedadesVistas';

/**
 * En una instalación nueva no hay novedades que contar: se deja vacía la versión vista. Hay que mirarlo antes de
 * que se guarde nada, porque el overlay escribe 'ajustes' al arrancar.
 */
export function marcarInstalacionNueva(almacen: Pick<Storage, 'getItem' | 'setItem'>): void {
  if ([CLAVE_IDIOMA, 'ajustes', CLAVE_NOVEDADES].every((c) => almacen.getItem(c) === null)) {
    almacen.setItem(CLAVE_NOVEDADES, '');
  }
}

export function esIdioma(v: unknown): v is Idioma {
  return v === 'es' || v === 'en';
}

/** Idioma guardado. La primera vez: español si la app ya se usaba (solo existía en español); si no, el de Windows. */
export function leerIdioma(
  almacen: Pick<Storage, 'getItem'>,
  idiomaSistema: string,
): Idioma {
  const guardado = almacen.getItem(CLAVE_IDIOMA);
  if (esIdioma(guardado)) return guardado;
  if (almacen.getItem('ajustes') !== null) return 'es';
  return /^es\b/i.test(idiomaSistema) ? 'es' : 'en';
}

function idiomaInicial(): Idioma {
  if (typeof window === 'undefined') {
    // En un worker no hay localStorage: quien lo crea le pasa el idioma como nombre. En las pruebas, español.
    const nombre = (globalThis as { name?: unknown }).name;
    return esIdioma(nombre) ? nombre : 'es';
  }
  try {
    marcarInstalacionNueva(localStorage);
    const idioma = leerIdioma(localStorage, navigator.language);
    localStorage.setItem(CLAVE_IDIOMA, idioma);
    return idioma;
  } catch {
    return 'es';
  }
}

export const IDIOMA: Idioma = idiomaInicial();

/** Formato de cifras y fechas del idioma elegido. */
export const LOCAL = IDIOMA === 'en' ? 'en-US' : 'es-ES';
export const COMA = IDIOMA === 'en' ? '.' : ',';
export const MILES = IDIOMA === 'en' ? ',' : '.';
export const PCT = IDIOMA === 'en' ? '%' : ' %';

/** «2026-12-22» → «22/12» en español, «Dec 22» en inglés. Otros textos se devuelven igual. */
export function fechaCorta(iso: string): string {
  return formatearFecha(iso, ([, m, d]) => `${d}/${m}`, { month: 'short', day: 'numeric' });
}

/** «2026-12-22» → «22/12/2026» en español, «Dec 22, 2026» en inglés. */
export function fechaLarga(iso: string): string {
  return formatearFecha(iso, ([a, m, d]) => `${d}/${m}/${a}`, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatearFecha(iso: string, enEspañol: (partes: string[]) => string, opciones: Intl.DateTimeFormatOptions): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  if (IDIOMA === 'es') return enEspañol(m.slice(1));
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(LOCAL, opciones);
}

const DICCIONARIO = en as Readonly<Record<string, string>>;

/** Clave del diccionario: espacios seguidos y saltos de línea cuentan como un solo espacio. */
export function claveTexto(partes: readonly string[]): string {
  return partes.map((p, i) => (i ? `{${i - 1}}` : '') + p).join('').replace(/\s+/g, ' ').trim();
}

/** Traduce con un diccionario; sin traducción, devuelve el original. Conserva los espacios de los extremos. */
export function traducir(
  diccionario: Readonly<Record<string, string>>,
  partes: readonly string[],
  valores: readonly unknown[] = [],
): string {
  const original = partes.map((p, i) => (i ? String(valores[i - 1]) : '') + p).join('');
  const clave = claveTexto(partes);
  if (!Object.hasOwn(diccionario, clave)) return original;
  const texto = diccionario[clave].replace(/\{(\d+)\}/g, (_, i) => String(valores[Number(i)]));
  const antes = /^\s*/.exec(partes[0])![0];
  const despues = partes.length === 1 && !partes[0].trim() ? '' : /\s*$/.exec(partes[partes.length - 1])![0];
  return antes + texto + despues;
}

/** Texto de la interfaz en el idioma elegido. Como función, `tx('…')`, o como plantilla, tx`… ${valor} …`. */
export function tx(texto: string | TemplateStringsArray, ...valores: readonly unknown[]): string {
  const partes = typeof texto === 'string' ? [texto] : texto;
  if (IDIOMA === 'es') return partes.map((p, i) => (i ? String(valores[i - 1]) : '') + p).join('');
  return traducir(DICCIONARIO, partes, valores);
}

/** Número de un texto ya formateado: «1.303,5» en español o «1,303.5» en inglés. */
export function leerNumero(texto: string): number {
  return Number(texto.replaceAll(MILES, '').replace(COMA, '.'));
}

/** Atributos del HTML que ve o escucha el usuario. */
export const ATRIBUTOS_VISIBLES = ['title', 'placeholder', 'aria-label', 'alt', 'data-currency-text'] as const;

/** Traduce el HTML fijo de la página. Debe ejecutarse antes de que la interfaz lo lea o lo modifique. */
export function traducirPagina(raiz: HTMLElement = document.body): void {
  document.documentElement.lang = IDIOMA;
  if (IDIOMA === 'es') return;
  const nodos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  while (nodos.nextNode()) {
    const nodo = nodos.currentNode as Text;
    // Las cifras sueltas («5,8», «96 %») no están en el diccionario: solo cambian de formato.
    if (/^\s*[+-]?\d+(?:,\d+)?(?: %)?\s*$/.test(nodo.data)) nodo.data = nodo.data.replace(',', COMA).replace(' %', PCT);
    else if (nodo.data.trim()) nodo.data = tx(nodo.data);
  }
  for (const atributo of ATRIBUTOS_VISIBLES) {
    raiz.querySelectorAll(`[${atributo}]`).forEach((el) => el.setAttribute(atributo, tx(el.getAttribute(atributo)!)));
  }
}

/** Guarda el idioma y recarga esta ventana; la otra se recarga sola al recibir el cambio (`seguirIdioma`). */
export function cambiarIdioma(idioma: Idioma): void {
  if (idioma === IDIOMA) return;
  localStorage.setItem(CLAVE_IDIOMA, idioma);
  location.reload();
}

export function seguirIdioma(): void {
  window.addEventListener('storage', (ev) => {
    if (ev.key === CLAVE_IDIOMA && esIdioma(ev.newValue) && ev.newValue !== IDIOMA) location.reload();
  });
}

export function opcionesIdioma(): string {
  return IDIOMAS.map((i) => `<option value="${i.id}"${i.id === IDIOMA ? ' selected' : ''}>${i.nombre}</option>`).join('');
}
