// Búsqueda aproximada de ítems raros ("Buscar parecidas", estilo Almost):
// relaja progresivamente el número mínimo de mods (`count`) y sus mínimos,
// y puntúa cada oferta por % de similitud frente a los mods objetivo.
import { parsearItem } from './item';
import type { Filtro, Oferta, ResultadoTrade, Trade } from './trade';

export type ConsultaTrade = ReturnType<Trade['consulta']>;

type StatFiltro = {
  id: string;
  disabled?: boolean;
  value?: { min?: number; max?: number };
};

type GrupoStat = {
  type: string;
  filters: StatFiltro[];
  value?: { min?: number };
};

export type OfertaParecida = Oferta & { similitud: number };

export type ResultadoParecidas = Omit<ResultadoTrade, 'ofertas'> & {
  ofertas: OfertaParecida[];
  intentos: number;
  aproximada: true;
};

export const PASOS_APROXIMADOS = [
  { proporcion: 0.8, factor: 0.9 },
  { proporcion: 0.6, factor: 0.8 },
  { proporcion: 0.5, factor: 0.7 },
] as const;

export interface Paso { proporcion: number; factor: number }

/** Mods activos filtrables (sin propiedades ni derivados), deduplicando bloques multilínea. */
export function modsActivos(filtros: readonly Filtro[]): Filtro[] {
  const vistos = new Set<string>();
  return filtros.filter((f) => {
    if (!f.activo || !f.statId || f.propiedad || f.derivado) return false;
    const clave = f.bloque === undefined ? f.statId : `b:${f.bloque}`;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

/**
 * Construye una copia relajada de la consulta original:
 * mueve los mods activos del grupo `and` a un grupo `count` con `min = max(1, ceil(n * proporcion))`
 * y escala sus mínimos positivos por `factor`. Conserva el resto de filtros (categoría, base, propiedades, etc.).
 * Si `maxMods` está definido, limita los candidatos a los primeros `maxMods` y descarta el resto de mods del `and`
 * para respetar el límite de complejidad del trade sin sesión.
 */
export function consultaRelajada(
  original: ConsultaTrade,
  mods: readonly Filtro[],
  paso: Paso,
  maxMods?: number,
): ConsultaTrade {
  const copia = structuredClone(original);
  const todosIds = new Set(mods.map((f) => f.statId));
  const elegidos = maxMods !== undefined ? mods.slice(0, maxMods) : mods;
  const ids = new Set(elegidos.map((f) => f.statId));
  const grupos = copia.query.stats as GrupoStat[];
  const candidatos: StatFiltro[] = [];
  const fijos: GrupoStat[] = [];

  for (const g of grupos) {
    if (g.type !== 'and') {
      fijos.push(g);
      continue;
    }
    const otros: StatFiltro[] = [];
    for (const f of g.filters) {
      if (f.disabled || !todosIds.has(f.id)) {
        otros.push(f);
        continue;
      }
      if (!ids.has(f.id)) continue;
      if (f.value?.min !== undefined && f.value.min > 0) {
        f.value.min = Math.floor(f.value.min * paso.factor * 100) / 100;
      }
      candidatos.push(f);
    }
    if (otros.length) fijos.push({ ...g, filters: otros });
  }

  if (candidatos.length) {
    fijos.push({
      type: 'count',
      value: { min: Math.max(1, Math.ceil(candidatos.length * paso.proporcion)) },
      filters: candidatos,
    });
  }

  copia.query.stats = fijos;
  return copia;
}

/** Calcula el porcentaje de similitud (0–100) de una oferta frente a los mods objetivo. */
export function similitudOferta(objetivo: readonly Filtro[], oferta: readonly Filtro[]): number {
  if (!objetivo.length) return 0;
  const disponibles = [...oferta];
  let puntos = 0;
  for (const f of objetivo) {
    const ids = new Set([f.statId, ...(f.statAlternativas ?? [])]);
    const i = disponibles.findIndex((o) => o.statId && ids.has(o.statId));
    if (i < 0) continue;
    const [o] = disponibles.splice(i, 1);
    const meta = f.minBase ?? f.min;
    const valor = o.minBase ?? o.min;
    puntos += meta !== undefined && meta > 0 && valor !== undefined
      ? Math.max(0, Math.min(1, valor / meta))
      : 1;
  }
  return Math.round((100 * puntos) / objetivo.length);
}

/** Convierte una `Oferta` del trade en `Filtro[]` para poder comparar sus mods y rolls con el objetivo. */
export function identificarFiltrosOferta(
  trade: Pick<Trade, 'filtros'>,
  oferta: Oferta,
): Filtro[] {
  if (!oferta.mods?.length) return [];
  const nImp = oferta.nImplicitos ?? 0;
  const tipos = oferta.tiposMods ?? [];
  const imp: string[] = [];
  const exp: string[] = [];
  oferta.mods.forEach((linea, i) => {
    const t = tipos[i] ?? (i < nImp ? 'implicit' : 'explicit');
    const suf = t === 'enchant'
      ? ' (enchant)'
      : t === 'rune'
        ? ' (rune)'
        : t === 'implicit'
          ? ' (implicit)'
          : t === 'fractured'
            ? ' (fractured)'
            : t === 'desecrated'
              ? ' (desecrated)'
              : t === 'crafted'
                ? ' (crafted)'
                : '';
    const txt = /\((?:implicit|enchant|rune|fractured|desecrated|crafted)\)$/i.test(linea) ? linea : `${linea}${suf}`;
    if (i < nImp) imp.push(txt);
    else exp.push(txt);
  });
  const bloques = [
    `Item Class: Rings\nRarity: ${oferta.rareza ?? 'Rare'}\n${oferta.nombreItem ?? 'Offer'}\n${oferta.baseItem ?? 'Ring'}`,
    'Item Level: 80',
    ...(imp.length ? [imp.join('\n')] : []),
    ...(exp.length ? [exp.join('\n')] : []),
  ];
  const parsed = parsearItem(`${bloques.join('\n--------\n')}\n`);
  return parsed ? trade.filtros(parsed, 0) : [];
}

const esErrorComplejidad = (e: unknown): boolean => /too complex/i.test(String(e));

/**
 * Ejecuta hasta 3 intentos relajados en el trade, parando al conseguir >= 5 ofertas
 * o si el encargo queda obsoleto (`vigente()` devuelve false).
 * Si el trade rechaza la consulta por complejidad (sin sesión), reduce automáticamente el número de mods.
 */
export async function buscarParecidas(
  original: ConsultaTrade,
  filtros: readonly Filtro[],
  buscar: (consulta: ConsultaTrade) => Promise<ResultadoTrade>,
  identificar: (oferta: Oferta) => Filtro[],
  vigente: () => boolean = () => true,
  pasos: readonly Paso[] = PASOS_APROXIMADOS,
): Promise<ResultadoParecidas | undefined> {
  const objetivo = modsActivos(filtros);
  if (objetivo.length < 2) return undefined;

  let mejor: ResultadoParecidas | undefined;
  const vistas = new Set<string>();
  let intentos = 0;
  let limiteMods: number | undefined;

  for (let i = 0; i < pasos.length; i++) {
    const paso = pasos[i];
    if (!vigente()) return undefined;
    const consulta = consultaRelajada(original, objetivo, paso, limiteMods);
    const clave = JSON.stringify(consulta);
    if (vistas.has(clave)) continue;
    vistas.add(clave);

    let r: ResultadoTrade;
    try {
      r = await buscar(consulta);
    } catch (e) {
      if (esErrorComplejidad(e)) {
        const actuales = limiteMods ?? objetivo.length;
        if (actuales > 2) {
          limiteMods = Math.max(2, Math.min(actuales - 1, Math.floor(actuales * 0.6)));
          i--;
          continue;
        }
      }
      throw e;
    }
    if (!vigente()) return undefined;
    intentos++;

    const ofertas: OfertaParecida[] = r.ofertas
      .map((o) => ({ ...o, similitud: similitudOferta(objetivo, identificar(o)) }))
      .sort((a, b) => b.similitud - a.similitud);

    if (!mejor || ofertas.length > mejor.ofertas.length) {
      mejor = { ...r, ofertas, intentos, aproximada: true };
    }
    if (ofertas.length >= 5) break;
  }

  return mejor ? { ...mejor, intentos, aproximada: true } : undefined;
}
