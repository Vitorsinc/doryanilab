// Guía de modificadores de Precursor Tablets y generador de regex corta para el buscador del stash.
import datos from './datos-tablets.json';
import { construirRegexPatrones, type ResultadoRegex } from './regex-filtros';

export type TipoTablet = 'irradiated' | 'ritual' | 'delirium' | 'breach' | 'expedition' | 'overseer' | 'abyss' | 'temple';
export type ValorModTablet = 'alto' | 'medio' | 'bajo';
export type AfijoTablet = 'prefix' | 'suffix' | 'any';

export interface ModTablet {
  id: string;
  tipos: TipoTablet[];
  afijo: AfijoTablet;
  texto: string;
  regex: string;
  valor: ValorModTablet;
}

export const TIPOS_TABLET: readonly { id: TipoTablet; nombre: string }[] = datos.tipos as { id: TipoTablet; nombre: string }[];
export const MODS_TABLET: readonly ModTablet[] = datos.mods as ModTablet[];

/** Filtra mods de tablet por tipo, nivel mínimo de valor y texto libre. */
export function filtrarModsTablet(
  tipo: TipoTablet,
  valor: ValorModTablet | 'todos' = 'todos',
  busqueda = '',
): ModTablet[] {
  const q = busqueda.trim().toLowerCase();
  return MODS_TABLET.filter((m) => {
    if (!m.tipos.includes(tipo)) return false;
    if (valor !== 'todos' && m.valor !== valor) return false;
    if (q && !m.texto.toLowerCase().includes(q) && !m.regex.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** Los marcados de serie: los de más valor propios del tipo; en las Irradiated, que no tienen propios, los generales. */
export function idsTabletPorDefecto(tipo: TipoTablet): string[] {
  const altos = filtrarModsTablet(tipo, 'alto');
  const propios = altos.filter((m) => m.tipos.length === 1);
  return (propios.length ? propios : altos).map((m) => m.id);
}

/** Regex de los mods marcados, partida en bloques si no cabe en el buscador del stash. */
export function construirRegexTablets(ids: readonly string[], maxCaracteres = 250): ResultadoRegex {
  const set = new Set(ids);
  return construirRegexPatrones(MODS_TABLET.filter((m) => set.has(m.id)).map((m) => m.regex), maxCaracteres);
}

/** Identifica el tipo de Precursor Tablet a partir de su nombre en el mercado («Ritual Tablet», «Temple Tablet»…). */
export function tipoTabletDeNombre(nombre: string): TipoTablet | undefined {
  const n = nombre.trim().toLowerCase();
  if (!n.includes('tablet')) return undefined;
  return TIPOS_TABLET.find((t) => n.includes(t.id) || n.includes(t.nombre.toLowerCase()))?.id;
}

export interface ResumenModsTablet {
  tipo: TipoTablet;
  propiosAlto: ModTablet[];
  generalesAlto: ModTablet[];
  propiosMedio: ModTablet[];
  generalesMedio: ModTablet[];
  totalAlto: number;
  regex: ResultadoRegex;
}

/** Agrupa los mods más valiosos de una Precursor Tablet y construye su regex recomendada para el stash. */
export function resumenModsTablet(tipo: TipoTablet, maxCaracteres = 250): ResumenModsTablet {
  const altos = filtrarModsTablet(tipo, 'alto');
  const medios = filtrarModsTablet(tipo, 'medio');
  const propiosAlto = altos.filter((m) => m.tipos.length === 1);
  const generalesAlto = altos.filter((m) => m.tipos.length > 1);
  const propiosMedio = medios.filter((m) => m.tipos.length === 1);
  const generalesMedio = medios.filter((m) => m.tipos.length > 1);
  return {
    tipo,
    propiosAlto,
    generalesAlto,
    propiosMedio,
    generalesMedio,
    totalAlto: altos.length,
    regex: construirRegexTablets(idsTabletPorDefecto(tipo), maxCaracteres),
  };
}

/** Detecta qué mods de alto/medio valor coinciden con las líneas de texto de una tablet copiada. */
export function detectarModsValiososTablet(lineas: readonly string[]): ModTablet[] {
  const texto = lineas.join('\n').toLowerCase();
  if (!texto) return [];
  return MODS_TABLET.filter((m) => {
    if (m.valor === 'bajo') return false;
    try {
      return new RegExp(m.regex, 'im').test(texto);
    } catch {
      return texto.includes(m.regex.toLowerCase());
    }
  });
}
