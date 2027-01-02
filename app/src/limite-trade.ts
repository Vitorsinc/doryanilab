import { tx } from './i18n';

/** Lo que responde `trade_limites`: las búsquedas que quedan, contando todas las de la app. */
export interface LimiteTrade {
  restantes: number | null;
  maximo: number | null;
  /** Segundos hasta poder buscar otra vez (0 si ya se puede). */
  bloqueado: number;
  /** Queda poco: no se busca solo al analizar un item. */
  poco: boolean;
}

export type NivelLimite = 'ok' | 'warn' | 'mal';

export function nivelLimite(l: LimiteTrade): NivelLimite {
  if (l.bloqueado > 0 || l.restantes === 0) return 'mal';
  return l.poco ? 'warn' : 'ok';
}

/**
 * La línea del overlay, bajo «Buscar». Vacía antes de la primera búsqueda.
 * `sinBuscar`: el item se habría buscado solo y no se ha hecho por quedar poco.
 */
export function textoLimite(l: LimiteTrade | null, sinBuscar = false): string {
  if (!l) return '';
  if (l.bloqueado > 0) return `Trade: ${tx`en pausa ${l.bloqueado} s`} ${tx`por el límite de GGG`}`;
  if (l.restantes === null || l.maximo === null) return '';
  const cupo = `Trade: ${l.restantes}/${l.maximo} ${tx`búsquedas libres`}`;
  return sinBuscar && l.poco ? `${cupo} · ${tx('pulsa «Buscar»')}` : cupo;
}
