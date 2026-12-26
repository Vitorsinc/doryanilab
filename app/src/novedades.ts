// Notas de versión que se ven dentro de la app. La fuente es docs/release.md (y su inglés, docs/release.en.md):
// aquí se leen sus secciones y se decide qué enseñar al arrancar según la última versión vista.
import notasEs from '../../docs/release.md?raw';
import notasEn from '../../docs/release.en.md?raw';
import { IDIOMA, type Idioma } from './i18n';

export { CLAVE_NOVEDADES } from './i18n';

export interface Novedad {
  readonly version: string;
  readonly lineas: readonly string[];
}

const TITULOS: Record<Idioma, RegExp> = {
  es: /^Novedades de la (\d+(?:\.\d+)*):\s*$/,
  en: /^New in (\d+(?:\.\d+)*):\s*$/,
};

/** Secciones de un archivo de notas. La presentación, el pie (tras el último `---`) y los párrafos sueltos se ignoran. */
export function analizarNotas(texto: string, idioma: Idioma): Novedad[] {
  const todo = texto.replace(/\r\n/g, '\n');
  const corte = todo.lastIndexOf('\n---\n');
  const notas: { version: string; lineas: string[] }[] = [];
  let abierta: { version: string; lineas: string[] } | null = null;
  let grupo: string | null = null;
  for (const linea of (corte < 0 ? todo : todo.slice(0, corte)).split('\n')) {
    const titulo = TITULOS[idioma].exec(linea);
    if (titulo) {
      notas.push((abierta = { version: titulo[1], lineas: [] }));
      grupo = null;
    } else if (abierta && linea.startsWith('### ')) {
      grupo = linea.slice(4).trim() || null;
    } else if (linea.startsWith('- ')) {
      const textoLinea = linea.slice(2).trim();
      abierta?.lineas.push(grupo ? `${grupo}: ${textoLinea}` : textoLinea);
    } else if (linea.trim()) {
      abierta = null;
      grupo = null;
    }
  }
  return notas;
}

export const NOTAS: readonly Novedad[] = analizarNotas(IDIOMA === 'en' ? notasEn : notasEs, IDIOMA);

/** Negativo si `a` es anterior a `b`, número a número: 0.10.0 va después de 0.9.1. */
export function compararVersiones(a: string, b: string): number {
  const x = a.split('.').map((n) => parseInt(n, 10) || 0);
  const y = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

/** De la más nueva a la más vieja, solo hasta la instalada: lo que aún no se ha publicado no se enseña. */
export function versionesHasta(notas: readonly Novedad[], instalada: string): Novedad[] {
  return notas
    .filter((n) => compararVersiones(n.version, instalada) <= 0)
    .sort((a, b) => compararVersiones(b.version, a.version));
}

export interface Arranque {
  /** Versiones para la ventana emergente; vacío si no hay que sacarla. */
  readonly mostrar: readonly Novedad[];
  /** Lo que hay que guardar como última versión vista (si hay ventana, al enseñarla); `null`, nada. */
  readonly guardar: string | null;
}

/**
 * `vista` es lo guardado: `null` si se viene de una versión sin esta función (solo se cuenta la actual)
 * y `''` en una instalación nueva (no se cuenta nada).
 */
export function decidirArranque(notas: readonly Novedad[], vista: string | null, actual: string): Arranque {
  if (vista === '') return { mostrar: [], guardar: actual };
  const hasta = versionesHasta(notas, actual);
  if (vista !== null && /^\d/.test(vista) && compararVersiones(vista, actual) >= 0) {
    return { mostrar: [], guardar: null };
  }
  return { mostrar: hasta.filter((n) => compararVersiones(n.version, actual) === 0), guardar: actual };
}

const escapar = (texto: string): string =>
  texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ZONA_RE = /^([^:;.`«"“]{1,50}):\s+/;

export interface GrupoNovedad {
  readonly titulo: string | null;
  readonly items: readonly string[];
}

/** Agrupa las líneas por sección («Personaje», «Templo»…) sin repetir el prefijo en cada punto. */
export function agruparLineas(lineas: readonly string[]): GrupoNovedad[] {
  const grupos: { titulo: string | null; items: string[] }[] = [];
  const porTitulo = new Map<string, { titulo: string | null; items: string[] }>();
  for (const linea of lineas) {
    const zona = ZONA_RE.exec(linea);
    const titulo = zona ? zona[1] : null;
    const texto = zona ? linea.slice(zona[0].length) : linea;
    const clave = titulo ?? '';
    let g = porTitulo.get(clave);
    if (!g) {
      g = { titulo, items: [] };
      porTitulo.set(clave, g);
      grupos.push(g);
    }
    g.items.push(texto);
  }
  return grupos;
}

/** Texto de un punto en HTML: escapa HTML y formatea código entre acentos graves. */
export function textoHtml(texto: string): string {
  return escapar(texto).replace(/`([^`]+)`/g, '<code>$1</code>');
}

/** Una línea en HTML: la zona del principio («Mercado:») resaltada y lo que va entre acentos graves, como código. */
export function lineaHtml(linea: string): string {
  const zona = ZONA_RE.exec(linea);
  const resto = textoHtml(zona ? linea.slice(zona[0].length) : linea);
  return zona ? `<span class="nov-zona">${escapar(zona[1])}:</span> ${resto}` : resto;
}
