// Lógica pura del emulador de crafteo de Path of Exile 2 (sin DOM ni dependencias de Tauri).
// Permite aplicar orbes y omens uno a uno sobre un item virtual con resultados aleatorios
// proporcionales al peso de cada mod del pool y deshacer pasos anteriores.
import { tx } from './i18n';
import { maxAfijosPorLado, type ModPob, type TipoAfijoPob } from './crafteo';

export type RarezaEmulador = 'Normal' | 'Magic' | 'Rare';
export type ModEmulado = ModPob & {
  tipo: TipoAfijoPob;
  /** Fracturado: ya no se puede quitar ni cambiar. */
  fijo?: boolean;
  /** Puesto con un hueso de Abyss: solo puede haber uno. */
  profanado?: boolean;
  /** Forgemark, Bloodvial o Sanguar con el que está marcado para la próxima reforja. */
  marca?: string;
};

/** Mod profanado sin revelar: hay que elegir una de sus opciones antes de seguir. */
export interface Revelacion {
  opciones: ModEmulado[];
  /** Con Omen of Abyssal Echoes se pueden volver a tirar una vez; aquí van las siguientes. */
  otras?: ModEmulado[];
  /** Con Omen of Putrefaction, lados de los mods que quedan por revelar después de este. */
  quedan?: TipoAfijoPob[];
  /** Nivel mínimo de los mods del hueso usado. */
  minimo?: number;
}

export type FamiliaOrbe =
  | 'transmutation'
  | 'augmentation'
  | 'regal'
  | 'exalted'
  | 'chaos'
  | 'alchemy'
  | 'annulment';

export interface SnapshotEmulador {
  rareza: RarezaEmulador;
  nivelItem: number;
  mods: ModEmulado[];
  gasto: Record<string, number>;
  revelar?: Revelacion;
  /** Catalizador puesto: sube los valores de los mods con ese tag. */
  catalizador?: string;
  /** Corrupto: ya no admite más crafteo. */
  corrupto?: boolean;
}

export interface EstadoEmulador extends SnapshotEmulador {
  historial: SnapshotEmulador[];
  /** Tipo de la base en PoB2: las joyas raras admiten menos mods. */
  tipo?: string;
}

export type ResultadoAplicar = EstadoEmulador | { error: string };

export interface InfoMonedaEmulador {
  nombre: string;
  familia: FamiliaOrbe;
  variante: 'base' | 'Greater' | 'Perfect';
  nivelMinimo: number;
}

export interface InfoOmenEmulador {
  nombre: string;
  familia: FamiliaOrbe;
  efecto: 'sinistral' | 'dextral' | 'greater' | 'whittling' | 'homogenising' | 'light';
  lado?: TipoAfijoPob;
  descripcion: string;
}

export const MONEDAS_EMULADOR: readonly InfoMonedaEmulador[] = [
  { nombre: 'Orb of Transmutation', familia: 'transmutation', variante: 'base', nivelMinimo: 0 },
  { nombre: 'Greater Orb of Transmutation', familia: 'transmutation', variante: 'Greater', nivelMinimo: 44 },
  { nombre: 'Perfect Orb of Transmutation', familia: 'transmutation', variante: 'Perfect', nivelMinimo: 70 },
  { nombre: 'Orb of Augmentation', familia: 'augmentation', variante: 'base', nivelMinimo: 0 },
  { nombre: 'Greater Orb of Augmentation', familia: 'augmentation', variante: 'Greater', nivelMinimo: 44 },
  { nombre: 'Perfect Orb of Augmentation', familia: 'augmentation', variante: 'Perfect', nivelMinimo: 70 },
  { nombre: 'Regal Orb', familia: 'regal', variante: 'base', nivelMinimo: 0 },
  { nombre: 'Greater Regal Orb', familia: 'regal', variante: 'Greater', nivelMinimo: 35 },
  { nombre: 'Perfect Regal Orb', familia: 'regal', variante: 'Perfect', nivelMinimo: 50 },
  { nombre: 'Exalted Orb', familia: 'exalted', variante: 'base', nivelMinimo: 0 },
  { nombre: 'Greater Exalted Orb', familia: 'exalted', variante: 'Greater', nivelMinimo: 35 },
  { nombre: 'Perfect Exalted Orb', familia: 'exalted', variante: 'Perfect', nivelMinimo: 50 },
  { nombre: 'Chaos Orb', familia: 'chaos', variante: 'base', nivelMinimo: 0 },
  { nombre: 'Greater Chaos Orb', familia: 'chaos', variante: 'Greater', nivelMinimo: 35 },
  { nombre: 'Perfect Chaos Orb', familia: 'chaos', variante: 'Perfect', nivelMinimo: 50 },
  { nombre: 'Orb of Alchemy', familia: 'alchemy', variante: 'base', nivelMinimo: 0 },
  { nombre: 'Orb of Annulment', familia: 'annulment', variante: 'base', nivelMinimo: 0 },
];

export const OMENS_EMULADOR: readonly InfoOmenEmulador[] = [
  {
    nombre: 'Omen of Sinistral Exaltation',
    familia: 'exalted',
    efecto: 'sinistral',
    lado: 'Prefix',
    descripcion: tx('Exalted solo añade prefijo'),
  },
  {
    nombre: 'Omen of Dextral Exaltation',
    familia: 'exalted',
    efecto: 'dextral',
    lado: 'Suffix',
    descripcion: tx('Exalted solo añade sufijo'),
  },
  {
    nombre: 'Omen of Greater Exaltation',
    familia: 'exalted',
    efecto: 'greater',
    descripcion: tx('Exalted añade 2 mods'),
  },
  {
    nombre: 'Omen of Sinistral Erasure',
    familia: 'chaos',
    efecto: 'sinistral',
    lado: 'Prefix',
    descripcion: tx('Chaos solo quita prefijo'),
  },
  {
    nombre: 'Omen of Dextral Erasure',
    familia: 'chaos',
    efecto: 'dextral',
    lado: 'Suffix',
    descripcion: tx('Chaos solo quita sufijo'),
  },
  {
    nombre: 'Omen of Whittling',
    familia: 'chaos',
    efecto: 'whittling',
    descripcion: tx('Chaos quita el mod de menor nivel'),
  },
  {
    nombre: 'Omen of Sinistral Annulment',
    familia: 'annulment',
    efecto: 'sinistral',
    lado: 'Prefix',
    descripcion: tx('Annulment solo quita prefijo'),
  },
  {
    nombre: 'Omen of Dextral Annulment',
    familia: 'annulment',
    efecto: 'dextral',
    lado: 'Suffix',
    descripcion: tx('Annulment solo quita sufijo'),
  },
  {
    nombre: 'Omen of Greater Annulment',
    familia: 'annulment',
    efecto: 'greater',
    descripcion: tx('Annulment quita 2 mods'),
  },
  {
    nombre: 'Omen of Sinistral Coronation',
    familia: 'regal',
    efecto: 'sinistral',
    lado: 'Prefix',
    descripcion: tx('Regal solo añade prefijo'),
  },
  {
    nombre: 'Omen of Dextral Coronation',
    familia: 'regal',
    efecto: 'dextral',
    lado: 'Suffix',
    descripcion: tx('Regal solo añade sufijo'),
  },
  {
    nombre: 'Omen of Homogenising Exaltation',
    familia: 'exalted',
    efecto: 'homogenising',
    descripcion: tx('Exalted añade un mod del mismo tipo que otro del item'),
  },
  {
    nombre: 'Omen of Homogenising Coronation',
    familia: 'regal',
    efecto: 'homogenising',
    descripcion: tx('Regal añade un mod del mismo tipo que otro del item'),
  },
  {
    nombre: 'Omen of Light',
    familia: 'annulment',
    efecto: 'light',
    descripcion: tx('Annulment solo quita el mod profanado'),
  },
  {
    nombre: 'Omen of Sinistral Alchemy',
    familia: 'alchemy',
    efecto: 'sinistral',
    lado: 'Prefix',
    descripcion: tx('Alchemy pone todos los prefijos que quepan'),
  },
  {
    nombre: 'Omen of Dextral Alchemy',
    familia: 'alchemy',
    efecto: 'dextral',
    lado: 'Suffix',
    descripcion: tx('Alchemy pone todos los sufijos que quepan'),
  },
];

const MAPA_MONEDAS = new Map<string, InfoMonedaEmulador>(
  MONEDAS_EMULADOR.map((m) => [m.nombre, m]),
);

const MAPA_OMENS = new Map<string, InfoOmenEmulador>(
  OMENS_EMULADOR.map((o) => [o.nombre, o]),
);

/** Devuelve true si el resultado de aplicar() es un error. */
export function esErrorEmulador(r: ResultadoAplicar): r is { error: string } {
  return 'error' in r;
}

/** Devuelve los omens compatibles con una moneda dada. */
export function omensParaMoneda(moneda: string): InfoOmenEmulador[] {
  const info = MAPA_MONEDAS.get(moneda);
  if (!info) return [];
  return OMENS_EMULADOR.filter((o) => o.familia === info.familia);
}

/** True si el omen indicado puede usarse junto con la moneda indicada. */
export function esOmenCompatible(moneda: string, omen?: string): boolean {
  const limpio = omen?.trim();
  if (!limpio) return true;
  const infoM = MAPA_MONEDAS.get(moneda);
  const infoO = MAPA_OMENS.get(limpio);
  return Boolean(infoM && infoO && infoM.familia === infoO.familia);
}

/** Crea el estado inicial de un item normal vacío al nivel indicado. */
export function estadoInicial(nivelItem: number, tipo?: string): EstadoEmulador {
  return {
    rareza: 'Normal',
    nivelItem,
    mods: [],
    gasto: {},
    historial: [],
    tipo,
  };
}

/** Deshace el último paso aplicado. Si no hay historial, devuelve el estado sin cambios. */
export function deshacer(estado: EstadoEmulador): EstadoEmulador {
  if (estado.historial.length === 0) return estado;
  const anterior = estado.historial[estado.historial.length - 1];
  return {
    ...anterior,
    mods: anterior.mods.slice(),
    gasto: { ...anterior.gasto },
    historial: estado.historial.slice(0, -1),
    tipo: estado.tipo,
  };
}

/** Calcula el tier (1 = mejor a este ilvl) y el total de tiers disponibles del grupo del mod. */
export function tierDeMod(
  pool: readonly ModPob[],
  mod: ModEmulado,
  nivelItem: number,
): { tier: number; total: number } {
  const unicos = new Map<string, ModPob>();
  for (const m of pool) {
    if (
      m.grupo === mod.grupo &&
      m.tipo === mod.tipo &&
      m.peso > 0 &&
      (m.nivel <= nivelItem || m.id === mod.id)
    ) {
      if (!unicos.has(m.id)) unicos.set(m.id, m);
    }
  }
  if (!unicos.has(mod.id)) unicos.set(mod.id, mod);
  const ordenados = [...unicos.values()].sort(
    (a, b) => b.nivel - a.nivel || b.id.localeCompare(a.id),
  );
  const idx = ordenados.findIndex((m) => m.id === mod.id);
  return {
    tier: idx >= 0 ? idx + 1 : 1,
    total: Math.max(1, ordenados.length),
  };
}

export function esModEmulado(m: ModPob): m is ModEmulado {
  return m.tipo === 'Prefix' || m.tipo === 'Suffix';
}

function normalizarAzar(valor: number): number {
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  if (valor >= 1) return 1 - Number.EPSILON;
  return valor;
}

export function contarLados(mods: readonly ModEmulado[]): { prefijos: number; sufijos: number } {
  let prefijos = 0;
  let sufijos = 0;
  for (const m of mods) {
    if (m.tipo === 'Prefix') prefijos++;
    else sufijos++;
  }
  return { prefijos, sufijos };
}

const TAG_DE_ORIGEN = /_mod$/;

/** Comparte tipo (vida, fuego, ataque…) con algún mod del item. */
function mismoTipo(mods: readonly ModEmulado[]): (m: ModPob) => boolean {
  const tags = new Set(mods.flatMap((m) => m.tags).filter((t) => !TAG_DE_ORIGEN.test(t)));
  return (m) => m.tags.some((t) => tags.has(t));
}

/** Prefijos o sufijos que admite el item. Un mod de Delirium puede dar uno más. */
export function cupoLado(rareza: RarezaEmulador, tipo: string | undefined, mods: readonly ModEmulado[], lado: TipoAfijoPob): number {
  let max = maxAfijosPorLado(rareza, tipo);
  if (max === 0) return 0;
  for (const m of mods) {
    for (const l of m.lineas) {
      const extra = /^\+(\d+) (Prefix|Suffix) Modifiers? allowed$/.exec(l);
      if (extra && extra[2] === lado) max += Number(extra[1]);
    }
  }
  return max;
}

const huecosLibres = (e: EstadoEmulador): number =>
  cupoLado(e.rareza, e.tipo, e.mods, 'Prefix') + cupoLado(e.rareza, e.tipo, e.mods, 'Suffix') - e.mods.length;

export const quitables = (mods: readonly ModEmulado[]): ModEmulado[] => mods.filter((m) => !m.fijo);

export function candidatosParaAnadir(
  mods: readonly ModEmulado[],
  rareza: RarezaEmulador,
  { nivelItem, tipo }: Pick<EstadoEmulador, 'nivelItem' | 'tipo'>,
  pool: readonly ModPob[],
  nivelMinimo: number,
  lado?: TipoAfijoPob,
): ModEmulado[] {
  const { prefijos, sufijos } = contarLados(mods);
  const hayPref = prefijos < cupoLado(rareza, tipo, mods, 'Prefix') && lado !== 'Suffix';
  const haySuf = sufijos < cupoLado(rareza, tipo, mods, 'Suffix') && lado !== 'Prefix';
  if (!hayPref && !haySuf) return [];

  const grupos = new Set(mods.map((m) => m.grupo));
  const salida: ModEmulado[] = [];
  for (const m of pool) {
    if (!esModEmulado(m)) continue;
    if (m.peso <= 0 || m.nivel > nivelItem || m.nivel < nivelMinimo) continue;
    if (grupos.has(m.grupo)) continue;
    if (m.tipo === 'Prefix' && !hayPref) continue;
    if (m.tipo === 'Suffix' && !haySuf) continue;
    salida.push(m);
  }
  return salida;
}

export function elegirPonderado(candidatos: readonly ModEmulado[], azar: () => number): ModEmulado {
  let total = 0;
  for (const c of candidatos) total += c.peso;
  const objetivo = normalizarAzar(azar()) * total;
  let acum = 0;
  for (const c of candidatos) {
    acum += c.peso;
    if (objetivo < acum) return c;
  }
  return candidatos[candidatos.length - 1];
}

export function elegirUniforme<T>(elementos: readonly T[], azar: () => number): T {
  const idx = Math.floor(normalizarAzar(azar()) * elementos.length);
  return elementos[Math.min(elementos.length - 1, Math.max(0, idx))];
}

export function quitarMod(mods: readonly ModEmulado[], objetivo: ModEmulado): ModEmulado[] {
  const idx = mods.indexOf(objetivo);
  if (idx < 0) return mods.slice();
  return [...mods.slice(0, idx), ...mods.slice(idx + 1)];
}

function removibles(
  todos: readonly ModEmulado[],
  omen?: InfoOmenEmulador,
): { lista: ModEmulado[]; error?: string } {
  const mods = quitables(todos);
  if (omen?.efecto === 'light') {
    const profanados = mods.filter((m) => m.profanado);
    return profanados.length > 0 ? { lista: profanados } : { lista: [], error: tx('El item no tiene ningún mod profanado') };
  }
  if (todos.length > 0 && mods.length === 0) return { lista: [], error: tx('Todos los mods del item están fracturados') };
  if (mods.length === 0) return { lista: [], error: tx('El item no tiene mods para quitar') };
  if (omen?.efecto === 'sinistral') {
    const prefijos = mods.filter((m) => m.tipo === 'Prefix');
    return prefijos.length > 0
      ? { lista: prefijos }
      : { lista: [], error: tx('El item no tiene prefijos para quitar') };
  }
  if (omen?.efecto === 'dextral') {
    const sufijos = mods.filter((m) => m.tipo === 'Suffix');
    return sufijos.length > 0
      ? { lista: sufijos }
      : { lista: [], error: tx('El item no tiene sufijos para quitar') };
  }
  if (omen?.efecto === 'whittling') {
    let minNivel = Infinity;
    for (const m of mods) {
      if (m.nivel < minNivel) minNivel = m.nivel;
    }
    return { lista: mods.filter((m) => m.nivel === minNivel) };
  }
  return { lista: mods.slice() };
}

function errorSinCandidatos(
  mods: readonly ModEmulado[],
  rareza: RarezaEmulador,
  { nivelItem, tipo }: Pick<EstadoEmulador, 'nivelItem' | 'tipo'>,
  nivelMinimo: number,
  lado?: TipoAfijoPob,
): string {
  const { prefijos, sufijos } = contarLados(mods);
  const sinPrefijos = prefijos >= cupoLado(rareza, tipo, mods, 'Prefix');
  const sinSufijos = sufijos >= cupoLado(rareza, tipo, mods, 'Suffix');
  if (lado === 'Prefix' && sinPrefijos) return tx('No quedan huecos de prefijo libres');
  if (lado === 'Suffix' && sinSufijos) return tx('No quedan huecos de sufijo libres');
  if (sinPrefijos && sinSufijos) {
    return rareza === 'Magic'
      ? tx('El item mágico ya tiene el máximo de mods')
      : tx('El item raro ya tiene el máximo de mods');
  }
  if (nivelMinimo > nivelItem) {
    return tx`El nivel del item (${nivelItem}) es inferior al mínimo del orbe (${nivelMinimo})`;
  }
  return tx('No hay mods disponibles en el pool para añadir');
}

export function construirEstadoNuevo(
  estado: EstadoEmulador,
  rareza: RarezaEmulador,
  mods: ModEmulado[],
  moneda: string,
  omen?: string,
): EstadoEmulador {
  const { historial: _h, tipo: _t, ...actual } = estado;
  const snapshot: SnapshotEmulador = { ...actual, mods: estado.mods.slice(), gasto: { ...estado.gasto } };
  const gasto: Record<string, number> = { ...estado.gasto };
  if (moneda) gasto[moneda] = (gasto[moneda] ?? 0) + 1;
  if (omen) gasto[omen] = (gasto[omen] ?? 0) + 1;
  return {
    rareza,
    nivelItem: estado.nivelItem,
    mods,
    gasto,
    historial: [...estado.historial, snapshot],
    tipo: estado.tipo,
    ...(estado.catalizador ? { catalizador: estado.catalizador } : {}),
  };
}

/**
 * Aplica una moneda (y opcionalmente un omen compatible) sobre el estado actual.
 * No muta el estado original ni contabiliza gasto si la operación devuelve error.
 */
export function aplicar(
  estado: EstadoEmulador,
  pool: readonly ModPob[],
  moneda: string,
  omen?: string,
  azar: () => number = Math.random,
): ResultadoAplicar {
  const infoMoneda = MAPA_MONEDAS.get(moneda);
  if (!infoMoneda) return { error: tx`Moneda no reconocida: ${moneda}` };

  const omenLimpio = omen?.trim() || undefined;
  let infoOmen: InfoOmenEmulador | undefined;
  if (omenLimpio) {
    infoOmen = MAPA_OMENS.get(omenLimpio);
    if (!infoOmen) return { error: tx`Omen no reconocido: ${omenLimpio}` };
    if (infoOmen.familia !== infoMoneda.familia) {
      return { error: tx`${omenLimpio} no se puede usar con ${moneda}` };
    }
  }

  if (estado.revelar) return { error: tx('Elige antes una de las opciones del mod profanado') };
  if (estado.corrupto) return { error: tx('El item está corrupto: no admite más crafteo') };

  const { familia, nivelMinimo } = infoMoneda;
  if (infoOmen?.efecto === 'homogenising') {
    if (estado.mods.length === 0) return { error: tx('El item no tiene mods con los que comparar el tipo') };
    pool = pool.filter(mismoTipo(estado.mods));
  }

  if (familia === 'transmutation') {
    if (estado.rareza !== 'Normal') {
      return { error: tx`${moneda} solo se puede usar en items normales` };
    }
    const cands = candidatosParaAnadir([], 'Magic', estado, pool, nivelMinimo);
    if (cands.length === 0) {
      return { error: errorSinCandidatos([], 'Magic', estado, nivelMinimo) };
    }
    const nuevo = elegirPonderado(cands, azar);
    return construirEstadoNuevo(estado, 'Magic', [nuevo], moneda, omenLimpio);
  }

  if (familia === 'augmentation') {
    if (estado.rareza !== 'Magic') {
      return { error: tx`${moneda} solo se puede usar en items mágicos` };
    }
    const cands = candidatosParaAnadir(estado.mods, 'Magic', estado, pool, nivelMinimo);
    if (cands.length === 0) {
      return { error: errorSinCandidatos(estado.mods, 'Magic', estado, nivelMinimo) };
    }
    const nuevo = elegirPonderado(cands, azar);
    return construirEstadoNuevo(estado, 'Magic', [...estado.mods, nuevo], moneda, omenLimpio);
  }

  if (familia === 'regal') {
    if (estado.rareza !== 'Magic') {
      return { error: tx`${moneda} solo se puede usar en items mágicos` };
    }
    const lado = infoOmen?.lado;
    const cands = candidatosParaAnadir(estado.mods, 'Rare', estado, pool, nivelMinimo, lado);
    if (cands.length === 0) {
      return { error: errorSinCandidatos(estado.mods, 'Rare', estado, nivelMinimo, lado) };
    }
    const nuevo = elegirPonderado(cands, azar);
    return construirEstadoNuevo(estado, 'Rare', [...estado.mods, nuevo], moneda, omenLimpio);
  }

  if (familia === 'exalted') {
    if (estado.rareza !== 'Rare') {
      return { error: tx`${moneda} solo se puede usar en items raros` };
    }
    if (infoOmen?.efecto === 'greater') {
      if (huecosLibres(estado) < 2) {
        return { error: tx('Se necesitan al menos 2 huecos libres para Omen of Greater Exaltation') };
      }
      const cands1 = candidatosParaAnadir(estado.mods, 'Rare', estado, pool, nivelMinimo);
      if (cands1.length === 0) {
        return { error: errorSinCandidatos(estado.mods, 'Rare', estado, nivelMinimo) };
      }
      const mod1 = elegirPonderado(cands1, azar);
      const tras1 = [...estado.mods, mod1];
      const cands2 = candidatosParaAnadir(tras1, 'Rare', estado, pool, nivelMinimo);
      if (cands2.length === 0) {
        return { error: tx('No hay suficientes mods disponibles para añadir 2 con Omen of Greater Exaltation') };
      }
      const mod2 = elegirPonderado(cands2, azar);
      return construirEstadoNuevo(estado, 'Rare', [...tras1, mod2], moneda, omenLimpio);
    }

    const lado = infoOmen?.lado;
    const cands = candidatosParaAnadir(estado.mods, 'Rare', estado, pool, nivelMinimo, lado);
    if (cands.length === 0) {
      return { error: errorSinCandidatos(estado.mods, 'Rare', estado, nivelMinimo, lado) };
    }
    const nuevo = elegirPonderado(cands, azar);
    return construirEstadoNuevo(estado, 'Rare', [...estado.mods, nuevo], moneda, omenLimpio);
  }

  if (familia === 'chaos') {
    if (estado.rareza !== 'Rare') {
      return { error: tx`${moneda} solo se puede usar en items raros` };
    }
    const { lista: posibles, error } = removibles(estado.mods, infoOmen);
    if (error || posibles.length === 0) {
      return { error: error ?? tx('El item no tiene mods para quitar') };
    }
    const quitado = posibles.length === 1 ? posibles[0] : elegirUniforme(posibles, azar);
    const restantes = quitarMod(estado.mods, quitado);
    const cands = candidatosParaAnadir(restantes, 'Rare', estado, pool, nivelMinimo);
    if (cands.length === 0) {
      return { error: errorSinCandidatos(restantes, 'Rare', estado, nivelMinimo) };
    }
    const nuevo = elegirPonderado(cands, azar);
    return construirEstadoNuevo(estado, 'Rare', [...restantes, nuevo], moneda, omenLimpio);
  }

  if (familia === 'alchemy') {
    if (estado.rareza !== 'Normal' && estado.rareza !== 'Magic') {
      return { error: tx('Orb of Alchemy solo se puede usar en items normales o mágicos') };
    }
    const modsNuevos: ModEmulado[] = [];
    for (let i = 0; i < 4; i++) {
      // Con omen se llena primero su lado y el resto va al otro.
      let cands = candidatosParaAnadir(modsNuevos, 'Rare', estado, pool, 0, infoOmen?.lado);
      if (cands.length === 0 && infoOmen) cands = candidatosParaAnadir(modsNuevos, 'Rare', estado, pool, 0);
      if (cands.length === 0) break;
      modsNuevos.push(elegirPonderado(cands, azar));
    }
    if (modsNuevos.length === 0) {
      return { error: tx('No hay mods disponibles en el pool para añadir') };
    }
    return construirEstadoNuevo(estado, 'Rare', modsNuevos, moneda, omenLimpio);
  }

  // familia === 'annulment'
  if (estado.rareza !== 'Magic' && estado.rareza !== 'Rare') {
    return { error: tx('Orb of Annulment solo se puede usar en items mágicos o raros') };
  }
  const { lista: posibles, error } = removibles(estado.mods, infoOmen);
  if (error || posibles.length === 0) return { error: error ?? tx('El item no tiene mods para quitar') };
  if (infoOmen?.efecto === 'greater') {
    if (posibles.length < 2) {
      return { error: tx('Se necesitan al menos 2 mods para Omen of Greater Annulment') };
    }
    const q1 = elegirUniforme(posibles, azar);
    const q2 = elegirUniforme(quitarMod(posibles, q1), azar);
    return construirEstadoNuevo(estado, estado.rareza, quitarMod(quitarMod(estado.mods, q1), q2), moneda, omenLimpio);
  }
  const quitado = elegirUniforme(posibles, azar);
  return construirEstadoNuevo(estado, estado.rareza, quitarMod(estado.mods, quitado), moneda, omenLimpio);
}

/** Comprueba de forma determinista si una moneda (y omen opcional) puede aplicarse sobre el estado. */
export function puedeAplicar(
  estado: EstadoEmulador,
  pool: readonly ModPob[],
  moneda: string,
  omen?: string,
): boolean {
  const infoMoneda = MAPA_MONEDAS.get(moneda);
  if (!infoMoneda) return false;
  const omenLimpio = omen?.trim() || undefined;
  let infoOmen: InfoOmenEmulador | undefined;
  if (omenLimpio) {
    infoOmen = MAPA_OMENS.get(omenLimpio);
    if (!infoOmen || infoOmen.familia !== infoMoneda.familia) return false;
  }

  if (estado.revelar || estado.corrupto) return false;

  const { familia, nivelMinimo } = infoMoneda;
  if (infoOmen?.efecto === 'homogenising') pool = pool.filter(mismoTipo(estado.mods));

  if (familia === 'transmutation') {
    return (
      estado.rareza === 'Normal' &&
      candidatosParaAnadir([], 'Magic', estado, pool, nivelMinimo).length > 0
    );
  }
  if (familia === 'augmentation') {
    return (
      estado.rareza === 'Magic' &&
      candidatosParaAnadir(estado.mods, 'Magic', estado, pool, nivelMinimo).length > 0
    );
  }
  if (familia === 'regal') {
    return (
      estado.rareza === 'Magic' &&
      candidatosParaAnadir(estado.mods, 'Rare', estado, pool, nivelMinimo, infoOmen?.lado).length > 0
    );
  }
  if (familia === 'exalted') {
    if (estado.rareza !== 'Rare') return false;
    if (infoOmen?.efecto === 'greater') {
      if (huecosLibres(estado) < 2) return false;
      const cands1 = candidatosParaAnadir(estado.mods, 'Rare', estado, pool, nivelMinimo);
      for (const m1 of cands1) {
        if (candidatosParaAnadir([...estado.mods, m1], 'Rare', estado, pool, nivelMinimo).length > 0) {
          return true;
        }
      }
      return false;
    }
    return (
      candidatosParaAnadir(estado.mods, 'Rare', estado, pool, nivelMinimo, infoOmen?.lado).length > 0
    );
  }
  if (familia === 'chaos') {
    if (estado.rareza !== 'Rare') return false;
    const { lista: posibles, error } = removibles(estado.mods, infoOmen);
    if (error || posibles.length === 0) return false;
    return posibles.some(
      (rem) =>
        candidatosParaAnadir(quitarMod(estado.mods, rem), 'Rare', estado, pool, nivelMinimo).length > 0,
    );
  }
  if (familia === 'alchemy') {
    return (
      (estado.rareza === 'Normal' || estado.rareza === 'Magic') &&
      candidatosParaAnadir([], 'Rare', estado, pool, 0).length > 0
    );
  }

  // annulment
  if (estado.rareza !== 'Magic' && estado.rareza !== 'Rare') return false;
  return removibles(estado.mods, infoOmen).lista.length >= (infoOmen?.efecto === 'greater' ? 2 : 1);
}
