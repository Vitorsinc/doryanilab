import { invoke } from '@tauri-apps/api/core';

export type TipoTimeless = 6 | 7;
export type PrioridadTimeless = 'equilibrado' | 'dps' | 'ehp';

export interface NotableSocket {
  id: number;
  name: string;
}

export interface SocketTimeless {
  id: number;
  index: number;
  notables: NotableSocket[];
}

export interface NodoTransformado {
  nodeId: number;
  nombreOriginal: string;
  nuevoId: string;
  nuevoNombre: string;
  stats: string[];
}

export interface ResultadoSeed {
  seed: number;
  hidden: number;
  tipo: TipoTimeless;
  joya: string;
  socketId: number;
  nodos: NodoTransformado[];
}

export interface JoyaDetectada {
  tipo: TipoTimeless;
  joya: string;
  lider: string;
  seed: number;
  min: number;
  max: number;
}

export interface SeedRankeadaBuild {
  seed: number;
  hidden: number;
  scoreRapido: number;
  dpsPct: number;
  ehpPct: number;
  score: number;
  nodos: NodoTransformado[];
}

export interface ResultadoRankingBuild {
  tipo: TipoTimeless;
  socketId: number;
  prioridad: PrioridadTimeless;
  resultados: SeedRankeadaBuild[];
}

export const LIDERES_TIMELESS: Record<TipoTimeless, string[]> = {
  6: ['Medved', 'Olroth', 'Vorana'],
  7: ['Amanamu', 'Ulaman', 'Kurgal', 'Tecrod', 'Kulemak'],
};

/** Detecta si un texto de ítem copiado del juego es una Heroic Tragedy o Undying Hate. */
export function detectarTimelessLocal(texto: string): JoyaDetectada | null {
  let tipo: TipoTimeless | null = null;
  let seed: number | null = null;
  let lider = '';

  for (const linea of texto.split(/\r?\n/)) {
    const l = linea.trim();
    if (/^Heroic Tragedy$/i.test(l)) tipo = 6;
    if (/^Undying Hate$/i.test(l)) tipo = 7;

    const mHeroic = l.match(/^Remembrancing\s+(\d+)\s+songworthy deeds by the line of\s+([A-Za-z]+)/i);
    if (mHeroic) {
      tipo = 6;
      seed = Number(mHeroic[1]);
      lider = mHeroic[2];
    }

    const mUndying = l.match(/^Glorifying the defilement of\s+(\d+)\s+souls in tribute to\s+([A-Za-z]+)/i);
    if (mUndying) {
      tipo = 7;
      seed = Number(mUndying[1]);
      lider = mUndying[2];
    }
  }

  if (!tipo || seed == null || !Number.isInteger(seed)) return null;
  const min = tipo === 6 ? 100 : 79;
  const max = tipo === 6 ? 8000 : 30977;
  if (seed < min || seed > max) return null;

  return {
    tipo,
    joya: tipo === 6 ? 'Heroic Tragedy' : 'Undying Hate',
    lider,
    seed,
    min,
    max,
  };
}

/** Construye la consulta JSON del trade oficial de PoE 2 para buscar una seed exacta (o varias). */
export function queryTradeTimeless(tipo: TipoTimeless, seed: number, lider?: string): Record<string, unknown> {
  const name = tipo === 6 ? 'Heroic Tragedy' : 'Undying Hate';
  const filters: Array<Record<string, unknown>> = [];
  if (lider) {
    filters.push({ id: 'explicit.stat_timeless_leader', value: { option: lider } });
  }
  return {
    query: {
      name,
      type: 'Timeless Jewel',
      status: { option: 'online' },
      stats: [
        {
          type: 'and',
          filters: [
            {
              id: tipo === 6 ? 'explicit.stat_heroic_tragedy_seed' : 'explicit.stat_undying_hate_seed',
              value: { min: seed, max: seed },
            },
            ...filters,
          ],
        },
      ],
    },
    sort: { price: 'asc' },
  };
}

/** URL rápida al trade oficial de PoE 2 con el nombre de la joya preseleccionado. */
export function urlTradeTimeless(liga: string, tipo: TipoTimeless): string {
  const slug = encodeURIComponent(liga || 'Standard');
  const name = tipo === 6 ? 'Heroic Tragedy' : 'Undying Hate';
  return `https://www.pathofexile.com/trade2/search/poe2/${slug}?q=${encodeURIComponent(JSON.stringify({ query: { name, status: { option: 'online' } } }))}`;
}

export async function listarSocketsTimeless(): Promise<SocketTimeless[]> {
  return invoke<SocketTimeless[]>('timeless_sockets');
}

export async function resolverTimelessSeed(
  tipo: TipoTimeless,
  socketId: number,
  seed: number,
): Promise<ResultadoSeed> {
  return invoke<ResultadoSeed>('timeless_resolver', { tipo, socketId, seed });
}

export async function rankearTimelessBuild(params: {
  build: string;
  tipo: TipoTimeless;
  socketId: number;
  nodosActivos: number[];
  prioridad?: PrioridadTimeless;
  limite?: number;
}): Promise<ResultadoRankingBuild> {
  return invoke<ResultadoRankingBuild>('timeless_rankear_build', {
    build: params.build,
    tipo: params.tipo,
    socketId: params.socketId,
    nodosActivos: params.nodosActivos,
    prioridad: params.prioridad ?? 'equilibrado',
    limite: params.limite ?? 15,
  });
}
