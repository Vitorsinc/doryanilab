// Motor puro de búsqueda de mods estilo PoE2 Trade (sin DOM).
// Soporta búsqueda multitoken independiente del orden por defecto, prefijo `~` transparente,
// normalización de `+`, `#`, `%`, filtrado por tipo/badge, agrupación canónica y resaltado seguro.
import { tx } from './i18n';
import type { EntradaCatalogoStat, TipoStatTrade } from './trade';

export interface OpcionBuscadorMod {
  id: string;
  texto: string;
  grupo: string;
  grupoEtiqueta: string;
  /** Badge visible a la izquierda (vacío para `explicit`, igual que en PoE2 Trade). */
  badge?: string;
  /** Sufijo de clase CSS para el badge (`pseudo`, `implicit`, `fractured`, `crafted`, `enchant`, `augment`, `desecrated`, `prefix`, `suffix`). */
  badgeClase?: string;
  /** Texto adicional buscable (tipo en inglés/español, fuente esencia/abyss/sangre, etc.). */
  palabrasClave?: string;
  /** Texto auxiliar a la derecha (p. ej. "Esencia", "T1–T6", categoría). */
  detalle?: string;
}

export interface ResultadoOpcionMod {
  opcion: OpcionBuscadorMod;
  /** HTML seguro con las coincidencias envueltas en `<strong class="bm-hl">`. */
  textoHtml: string;
}

export interface GrupoResultadoMod {
  grupo: string;
  etiqueta: string;
  items: ResultadoOpcionMod[];
}

export interface ResultadoBusquedaMods {
  grupos: GrupoResultadoMod[];
  tokens: string[];
  total: number;
  mostrados: number;
  truncado: number;
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const sinAcentos = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Normaliza una consulta al estilo PoE2 Trade mejorado:
 * - Acepta prefijo `~` opcional (`~max life` ≡ `max life`).
 * - Divide por espacios en tokens independientes del orden.
 * - Limpia símbolos `+`, `#`, `%` pegados a los bordes para que `+life` o `#% fire` casen igual.
 */
export function parsearConsultaMod(consulta: string): string[] {
  const limpia = consulta.trim().replace(/^~+\s*/, '');
  if (!limpia) return [];
  const brutos = sinAcentos(limpia).split(/\s+/).filter(Boolean);
  const tokens: string[] = [];
  for (const t of brutos) {
    const sinSimbolos = t.replace(/^[+#%]+|[+#%]+$/g, '');
    if (sinSimbolos) tokens.push(sinSimbolos);
    else if (brutos.length === 1) tokens.push(t);
  }
  return tokens;
}

/**
 * Comprueba si un texto (con palabras clave opcionales) casa todos los tokens de una consulta.
 * Útil también para buscadores de listas planas (como Mapas › Regex).
 */
export function coincideTokensMod(texto: string, tokens: readonly string[], extra = ''): boolean {
  if (!tokens.length) return true;
  const base = sinAcentos(extra ? `${texto} ${extra}` : texto);
  return tokens.every((tok) => base.includes(tok));
}

/**
 * Resalta todos los tokens coincidentes dentro de `texto` devolviendo HTML seguro con `<strong class="bm-hl">`.
 * Fusiona rangos solapados para no romper el marcado.
 */
export function resaltarCoincidencias(texto: string, tokens: readonly string[]): string {
  if (!tokens.length || !texto) return esc(texto);
  const lower = sinAcentos(texto);
  // Si el texto tiene diacríticos que cambian longitud al descomponer, mapeamos sobre lower directo sin acentos.
  if (lower.length !== texto.length) {
    return esc(texto);
  }
  const rangos: Array<[number, number]> = [];
  for (const tok of tokens) {
    if (!tok) continue;
    let pos = 0;
    while (pos < lower.length) {
      const idx = lower.indexOf(tok, pos);
      if (idx < 0) break;
      rangos.push([idx, idx + tok.length]);
      pos = idx + tok.length;
    }
  }
  if (!rangos.length) return esc(texto);
  rangos.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const fusionados: Array<[number, number]> = [];
  for (const [ini, fin] of rangos) {
    const ult = fusionados[fusionados.length - 1];
    if (ult && ini <= ult[1]) ult[1] = Math.max(ult[1], fin);
    else fusionados.push([ini, fin]);
  }
  let html = '';
  let cursor = 0;
  for (const [ini, fin] of fusionados) {
    if (ini > cursor) html += esc(texto.slice(cursor, ini));
    html += `<strong class="bm-hl">${esc(texto.slice(ini, fin))}</strong>`;
    cursor = fin;
  }
  if (cursor < texto.length) html += esc(texto.slice(cursor));
  return html;
}

const sinCifras = (t: string): string => t.replace(/^[+#%\s-]+/, '');

/** Puntuación de relevancia dentro de un grupo: menor = mejor (empieza por token / palabra completa / texto más corto). */
function puntuarOpcion(o: OpcionBuscadorMod, tokens: readonly string[]): number {
  const lower = sinAcentos(o.texto);
  let score = o.texto.length;
  for (const tok of tokens) {
    const idx = lower.indexOf(tok);
    if (idx < 0) score += 80; // coincidió solo en palabrasClave/badge
    else if (idx === 0 || /[\s+#%-]/.test(lower[idx - 1])) score -= 20;
  }
  if (tokens.length && lower.includes(tokens.join(' '))) score -= 35;
  return score;
}

/**
 * Busca opciones agrupadas conservando el orden de grupos, ordenando por relevancia dentro de cada grupo
 * cuando hay texto escrito y aplicando un límite de filas visibles.
 */
export function buscarOpcionesMod(
  opciones: readonly OpcionBuscadorMod[],
  consulta: string,
  limite = 150,
): ResultadoBusquedaMods {
  const tokens = parsearConsultaMod(consulta);
  const porGrupo = new Map<string, { etiqueta: string; lista: OpcionBuscadorMod[] }>();

  for (const o of opciones) {
    const extra = `${o.grupo} ${o.grupoEtiqueta} ${o.badge ?? ''} ${o.palabrasClave ?? ''}`;
    if (!coincideTokensMod(o.texto, tokens, extra)) continue;
    let g = porGrupo.get(o.grupo);
    if (!g) {
      g = { etiqueta: o.grupoEtiqueta, lista: [] };
      porGrupo.set(o.grupo, g);
    }
    g.lista.push(o);
  }

  let total = 0;
  let mostrados = 0;
  const grupos: GrupoResultadoMod[] = [];

  for (const [grupo, { etiqueta, lista }] of porGrupo) {
    total += lista.length;
    if (mostrados >= limite) continue;
    const ordenada = tokens.length
      ? [...lista].sort((a, b) => puntuarOpcion(a, tokens) - puntuarOpcion(b, tokens) || a.texto.length - b.texto.length)
      : grupo === 'pseudo'
        ? lista
        : [...lista].sort((a, b) => sinCifras(a.texto).localeCompare(sinCifras(b.texto)));
    const caben = ordenada.slice(0, limite - mostrados);
    mostrados += caben.length;
    grupos.push({
      grupo,
      etiqueta,
      items: caben.map((opcion) => ({
        opcion,
        textoHtml: resaltarCoincidencias(opcion.texto, tokens),
      })),
    });
  }

  return { grupos, tokens, total, mostrados, truncado: Math.max(0, total - mostrados) };
}

export const ETIQUETA_TIPO_TRADE: Record<TipoStatTrade, string> = {
  pseudo: 'Pseudo',
  explicit: 'Explicit',
  implicit: 'Implicit',
  fractured: 'Fractured',
  crafted: 'Crafted',
  enchant: 'Enchant',
  augment: 'Augment',
  desecrated: 'Desecrated',
  sanctum: 'Sanctum',
};

const PALABRAS_TIPO_TRADE: Record<TipoStatTrade, string> = {
  pseudo: 'pseudo total suma',
  explicit: 'explicit explicito',
  implicit: 'implicit implicito',
  fractured: 'fractured fracturado',
  crafted: 'crafted crafteado banco',
  enchant: 'enchant encantamiento allocates',
  augment: 'augment rune runa soul core socket',
  desecrated: 'desecrated profanado abyss',
  sanctum: 'sanctum relic reliquia',
};

/** Convierte el catálogo tipado del trade en opciones listas para el buscador estilo PoE2 Trade. */
export function opcionesDeCatalogoTrade(
  catalogo: readonly EntradaCatalogoStat[],
  excluirClaves?: ReadonlySet<string>,
): OpcionBuscadorMod[] {
  return catalogo
    .filter((e) => !excluirClaves?.has(`${e.tipo}|${e.texto}`) && !excluirClaves?.has(e.texto))
    .map((e) => ({
      id: `${e.tipo}|${e.texto}`,
      texto: e.texto,
      grupo: e.tipo,
      grupoEtiqueta: e.tipo === 'pseudo' ? tx('Totales y recuentos (Pseudo)') : ETIQUETA_TIPO_TRADE[e.tipo],
      // En PoE2 Trade, `explicit` es el tipo por defecto y va sin badge.
      badge: e.tipo === 'explicit' ? undefined : e.tipo,
      badgeClase: e.tipo === 'explicit' ? undefined : e.tipo,
      palabrasClave: PALABRAS_TIPO_TRADE[e.tipo],
    }));
}
