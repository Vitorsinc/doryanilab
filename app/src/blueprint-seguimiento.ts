// Modo «Seguir paso a paso» (Follow-Along) sobre la política MDP del planificador.
// Permite ir marcando en vivo qué roll sale en el juego para consultar siempre la acción óptima
// de menor coste esperado, llevar el gasto acumulado y saber cuándo reiniciar base.
import { tx } from './i18n';
import type { EstadoPlan, ObjetivoPlan, PasoPlan, ResultadoPlan } from './planificador';

export interface EntradaHistorial {
  estado: EstadoPlan;
  accion: string;
  coste: number;
  nota: string;
  basesUsadas: number;
}

export interface SesionSeguimiento {
  actual: EstadoPlan;
  historial: EntradaHistorial[];
  gastoAcumulado: number;
  basesUsadas: number;
}

export interface RamaSeguimiento {
  id: string;
  etiqueta: string;
  tipo: 'exito' | 'neutro' | 'reinicio';
  siguiente: EstadoPlan;
  reiniciaBase?: boolean;
  /** Probabilidad estimada (0..1) si se conoce para esta rama. */
  prob?: number;
  /** Acción recomendada en el estado siguiente (para mostrar «Siguiente: …»). */
  siguienteAccion?: string;
}

export interface NodoRuta {
  clave: string;
  paso: PasoPlan;
  ramas: RamaSeguimiento[];
}

export interface ArbolRuta {
  principales: NodoRuta[];
  ocultos: NodoRuta[];
}

export const ESTADO_NORMAL_INICIAL: EstadoPlan = {
  rareza: 'Normal',
  mascara: 0,
  bloqueados: 0,
  prefijosSobrantes: 0,
  sufijosSobrantes: 0,
  profanado: false,
};

export function claveEstado(e: EstadoPlan): string {
  return `${e.rareza}|${e.mascara}|${e.bloqueados}|${e.prefijosSobrantes}|${e.sufijosSobrantes}|${e.profanado ? 1 : 0}`;
}

export function esObjetivoCompleto(estado: EstadoPlan, numObjetivos: number): boolean {
  if (numObjetivos <= 0) return false;
  const meta = (1 << numObjetivos) - 1;
  return (estado.mascara & meta) === meta;
}

/** Busca el paso óptimo del MDP para el estado actual; si no hay coincidencia exacta, busca el más cercano con misma rareza y máscara. */
export function buscarPasoOptimo(resultado: ResultadoPlan, estado: EstadoPlan): PasoPlan | undefined {
  const clave = claveEstado(estado);
  if (resultado.siguiente && claveEstado(resultado.siguiente.estado) === clave) {
    return resultado.siguiente;
  }
  const exacto = resultado.pasos.find((p) => claveEstado(p.estado) === clave);
  if (exacto) return exacto;

  let mejor: PasoPlan | undefined;
  let menorDist = Infinity;
  for (const p of resultado.pasos) {
    if (p.estado.rareza !== estado.rareza || p.estado.mascara !== estado.mascara) continue;
    const dist =
      Math.abs(p.estado.prefijosSobrantes - estado.prefijosSobrantes) +
      Math.abs(p.estado.sufijosSobrantes - estado.sufijosSobrantes) +
      (p.estado.profanado === estado.profanado ? 0 : 2);
    if (dist < menorDist) {
      menorDist = dist;
      mejor = p;
    }
  }
  return mejor;
}

export function iniciarSeguimiento(resultado: ResultadoPlan): SesionSeguimiento {
  const inicial = resultado.siguiente?.estado ?? resultado.pasos[0]?.estado ?? ESTADO_NORMAL_INICIAL;
  return {
    actual: { ...inicial },
    historial: [],
    gastoAcumulado: 0,
    basesUsadas: 1,
  };
}

function contarAfijos(estado: EstadoPlan, objetivos: readonly ObjetivoPlan[]): { pre: number; suf: number } {
  let pre = estado.prefijosSobrantes;
  let suf = estado.sufijosSobrantes;
  for (let i = 0; i < objetivos.length; i++) {
    if ((estado.mascara & (1 << i)) === 0) continue;
    if (objetivos[i].tipo === 'Prefix') pre++;
    else suf++;
  }
  return { pre, suf };
}

function siguienteRareza(actual: EstadoPlan['rareza'], pre: number, suf: number): EstadoPlan['rareza'] {
  if (actual === 'Rare') return 'Rare';
  if (actual === 'Normal') return pre + suf <= 2 && pre <= 1 && suf <= 1 ? 'Magic' : 'Rare';
  return pre > 1 || suf > 1 ? 'Rare' : 'Magic';
}

/** Genera los botones de resultado posibles para avanzar en modo «Seguir paso a paso». */
export function ramasSeguimiento(
  estado: EstadoPlan,
  objetivos: readonly ObjetivoPlan[],
  maxLado: number,
  paso?: PasoPlan,
  etiquetas?: readonly string[],
): RamaSeguimiento[] {
  if (esObjetivoCompleto(estado, objetivos.length)) return [];

  const ramas: RamaSeguimiento[] = [];
  const { pre, suf } = contarAfijos(estado, objetivos);

  if (paso?.reinicio) {
    ramas.push({
      id: 'reiniciar-optimo',
      etiqueta: tx('Reiniciar con base nueva'),
      tipo: 'reinicio',
      siguiente: { ...ESTADO_NORMAL_INICIAL },
      reiniciaBase: true,
    });
    return ramas;
  }

  for (let i = 0; i < objetivos.length; i++) {
    if ((estado.mascara & (1 << i)) !== 0) continue;
    const obj = objetivos[i];
    const nPre = pre + (obj.tipo === 'Prefix' ? 1 : 0);
    const nSuf = suf + (obj.tipo === 'Suffix' ? 1 : 0);
    if (nPre > maxLado || nSuf > maxLado) continue;
    ramas.push({
      id: `obj-${i}`,
      etiqueta: tx`Salió ${etiquetas?.[i] || obj.grupo} (T${obj.tierMin}+)`,
      tipo: 'exito',
      siguiente: {
        ...estado,
        rareza: siguienteRareza(estado.rareza, nPre, nSuf),
        mascara: estado.mascara | (1 << i),
      },
    });
  }

  if (pre < maxLado) {
    const nPre = pre + 1;
    ramas.push({
      id: 'sobrante-pre',
      etiqueta: tx('Salió otro prefijo'),
      tipo: 'neutro',
      siguiente: {
        ...estado,
        rareza: siguienteRareza(estado.rareza, nPre, suf),
        prefijosSobrantes: estado.prefijosSobrantes + 1,
      },
    });
  }

  if (suf < maxLado) {
    const nSuf = suf + 1;
    ramas.push({
      id: 'sobrante-suf',
      etiqueta: tx('Salió otro sufijo'),
      tipo: 'neutro',
      siguiente: {
        ...estado,
        rareza: siguienteRareza(estado.rareza, pre, nSuf),
        sufijosSobrantes: estado.sufijosSobrantes + 1,
      },
    });
  }

  if (estado.rareza === 'Rare' && estado.prefijosSobrantes > 0) {
    ramas.push({
      id: 'quitar-pre',
      etiqueta: tx('Quité un prefijo sobrante'),
      tipo: 'neutro',
      siguiente: {
        ...estado,
        prefijosSobrantes: estado.prefijosSobrantes - 1,
      },
    });
  }

  if (estado.rareza === 'Rare' && estado.sufijosSobrantes > 0) {
    ramas.push({
      id: 'quitar-suf',
      etiqueta: tx('Quité un sufijo sobrante'),
      tipo: 'neutro',
      siguiente: {
        ...estado,
        sufijosSobrantes: estado.sufijosSobrantes - 1,
      },
    });
  }

  if (estado.rareza !== 'Normal' || estado.mascara !== 0) {
    ramas.push({
      id: 'reiniciar',
      etiqueta: tx('Reiniciar base'),
      tipo: 'reinicio',
      siguiente: { ...ESTADO_NORMAL_INICIAL },
      reiniciaBase: true,
    });
  }

  return ramas;
}

export function aplicarRama(
  sesion: SesionSeguimiento,
  rama: RamaSeguimiento,
  paso?: PasoPlan,
): SesionSeguimiento {
  const coste = paso?.coste ?? 0;
  return {
    actual: { ...rama.siguiente },
    historial: [
      ...sesion.historial,
      {
        estado: { ...sesion.actual },
        accion: paso?.accion ?? rama.etiqueta,
        coste,
        nota: rama.etiqueta,
        basesUsadas: sesion.basesUsadas,
      },
    ],
    gastoAcumulado: sesion.gastoAcumulado + coste,
    basesUsadas: sesion.basesUsadas + (rama.reiniciaBase ? 1 : 0),
  };
}

export function deshacerSeguimiento(sesion: SesionSeguimiento): SesionSeguimiento {
  if (!sesion.historial.length) return sesion;
  const ultima = sesion.historial[sesion.historial.length - 1];
  return {
    actual: { ...ultima.estado },
    historial: sesion.historial.slice(0, -1),
    gastoAcumulado: Math.max(0, sesion.gastoAcumulado - ultima.coste),
    basesUsadas: ultima.basesUsadas,
  };
}

/** Construye los nodos visuales del árbol de ramas (estado → acción → ramas de resultado), separando los principales de los casos raros. */
export function nodosRuta(
  resultado: ResultadoPlan,
  objetivos: readonly ObjetivoPlan[],
  maxLado: number,
  maxPrincipales = 6,
  etiquetas?: readonly string[],
): ArbolRuta {
  const vistos = new Set<string>();
  const todos: NodoRuta[] = [];

  for (const paso of resultado.pasos) {
    const clave = claveEstado(paso.estado);
    if (vistos.has(clave)) continue;
    vistos.add(clave);

    const ramasBase = ramasSeguimiento(paso.estado, objetivos, maxLado, paso, etiquetas);
    const numExitos = ramasBase.filter((r) => r.tipo === 'exito').length;
    const probExito = paso.probObjetivo > 0 && numExitos > 0 ? paso.probObjetivo / numExitos : undefined;
    const numNeutros = ramasBase.filter((r) => r.tipo === 'neutro').length;
    const probNeutro =
      paso.probObjetivo > 0 && paso.probObjetivo < 1 && numNeutros > 0
        ? (1 - paso.probObjetivo) / numNeutros
        : undefined;

    const ramas: RamaSeguimiento[] = ramasBase.map((r) => {
      const completo = esObjetivoCompleto(r.siguiente, objetivos.length);
      const sigPaso = completo ? undefined : buscarPasoOptimo(resultado, r.siguiente);
      return {
        ...r,
        ...(r.tipo === 'exito' && probExito !== undefined ? { prob: probExito } : {}),
        ...(r.tipo === 'neutro' && probNeutro !== undefined ? { prob: probNeutro } : {}),
        siguienteAccion: completo ? tx('¡Hecho!') : sigPaso?.accion,
      };
    });

    todos.push({ clave, paso, ramas });
  }

  return {
    principales: todos.slice(0, maxPrincipales),
    ocultos: todos.slice(maxPrincipales),
  };
}
