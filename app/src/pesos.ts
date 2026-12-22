// Qué mods salen marcados al analizar un item, como PoE Overlay II: cada mod tiene una puntuación de 0 a 5 y solo se
// marcan los mejores. Puntuación = peso del mod (cuánto suele buscarse, tabla propia) × lo buena que es la tirada
// frente a la mejor posible en esa base. Ni GGG ni PoB2 publican pesos de demanda: la tabla es una estimación.
import { COMA, tx } from './i18n';
import { modsDeBase } from './bases';
import type { ModPob } from './crafteo';
import { type Item, type Mod, valorMod } from './item';
import type { Filtro } from './trade';

/** Desde esta puntuación un mod se marca solo. */
export const CORTE = 2.5;
/** Con más mods a la vez casi nunca hay ofertas parecidas; con menos de dos se buscaría casi a ciegas. */
export const MAXIMO_MARCADOS = 4;
export const MINIMO_MARCADOS = 2;
const PESO_NORMAL = 2.5;
/** Calidad supuesta para un mod que no está en los datos de la base (p. ej. los exclusivos de Desecrated). */
const CALIDAD_DESCONOCIDA = 0.7;

const TIPOS = new Set<Mod['tipo']>(['explicit', 'fractured', 'desecrated']);
const ARMADURAS = /^(Body Armours|Boots|Gloves|Helmets|Shields|Bucklers|Foci)$/i;
const DEFENSA = '(armour|evasion|evasion rating|energy shield|maximum energy shield)';
/** Suben las defensas del propio item: ya cuentan en Armour, Evasion Rating o Energy Shield. */
const DEFENSA_LOCAL = new RegExp(`^(# to ${DEFENSA}|#% increased ${DEFENSA}(,? (and )?${DEFENSA})*)$`);

/** Peso (0-5) por plantilla en minúsculas y sin signo. Vale la primera que encaja. */
const PESOS: ReadonlyArray<readonly [RegExp, number]> = [
  [/to level of all .*skills/, 5],
  [/^#% increased movement speed$/, 5],
  [/^(# to|#% increased) maximum life$/, 5],
  [/^(# to|#% increased) spirit$/, 5],
  [/to (all )?maximum (elemental|fire|cold|lightning|chaos) resistances?$/, 5],
  [/when forking$/, 2.5],
  [/additional (projectile|arrow|bolt)|an additional (projectile|arrow|bolt)/, 5],
  [/^#% to all elemental resistances$/, 4.5],
  [/^#% increased (attack|cast) speed$/, 4.5],
  [/^#% increased physical damage$/, 4.5],
  [/^gain #% of damage as extra/, 4.5],
  [/rarity of items found/, 4.5],
  [/^#% to chaos resistance$/, 4],
  [/critical (hit chance|damage bonus|spell damage bonus)/, 4],
  [/^adds # to # physical damage/, 4],
  [/^#% (increased|more) spell damage$/, 4],
  [/^(# to|#% increased) maximum energy shield$/, 4],
  [/^#% to (fire|cold|lightning) resistance$/, 3.5],
  [/^adds # to # (fire|cold|lightning|chaos) damage/, 3.5],
  [/^#% increased (elemental|fire|cold|lightning|chaos) damage/, 3.5],
  [/^leech(es)? #%/, 3.5],
  [/^# to all attributes$/, 3.5],
  [/^allies in your presence/, 3.5],
  [/^#% increased mana regeneration rate$/, 3],
  [/^minions /, 3],
  [/^#% of armour also applies|^gain deflection/, 3],
  [/^# to (strength|dexterity|intelligence)$/, 2],
  [/^# life regeneration|recouped|per enem|when you kill/, 1.5],
  [/flask|charm/, 1.5],
  [/stun threshold|thorns|duration (of .* )?on you|presence area/, 1],
  [/light radius|attribute requirements|quantity of gold/, 0.5],
];

const plantilla = (texto: string) =>
  texto.replace(/[+-]?\d+(?:\.\d+)?/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();

export function pesoMod(texto: string, clase: string): number {
  // Joyas Time-Lost: cuenta el mod que dan a las pasivas del radio.
  const p = plantilla(texto).replace(/^(small|notable) passive skills in radius also grant /, '');
  if (ARMADURAS.test(clase) && DEFENSA_LOCAL.test(p)) return 1.5;
  return PESOS.find(([re]) => re.test(p))?.[1] ?? PESO_NORMAL;
}

/** Mejor valor posible de cada mod en la base, por plantilla. */
function mejoresTiradas(pool: readonly ModPob[]): Map<string, number> {
  const mejores = new Map<string, number>();
  for (const m of pool) {
    if (m.peso <= 0) continue; // solo los que salen al craftear
    for (const linea of m.lineas) {
      const texto = linea.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, '$2');
      const valores = (texto.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
      const v = valorMod({ texto, tipo: 'explicit', valores });
      const clave = plantilla(texto);
      if (v !== undefined && v > (mejores.get(clave) ?? 0)) mejores.set(clave, v);
    }
  }
  return mejores;
}

/**
 * Deja marcados solo los mods con mejor puntuación (y la guarda en cada filtro). Modifica la lista y la devuelve.
 * Sin datos de la base (frascos, mapas, mágicos…) no se puede puntuar la tirada: se queda como estaba.
 */
export function marcarPorPeso(filtros: Filtro[], item: Pick<Item, 'clase' | 'rareza'>, pool: readonly ModPob[] | undefined): Filtro[] {
  if (!pool?.length || item.rareza === 'Unique') return filtros;
  const mejores = mejoresTiradas(pool);
  const candidatos = filtros.filter((f) => f.statId && !f.derivado && !f.propiedad && TIPOS.has(f.mod.tipo));
  for (const f of candidatos) {
    const mejor = mejores.get(plantilla(f.mod.texto));
    // Sin el aumento por calidad: se puntúa la tirada, y los mejores valores de la base tampoco lo llevan.
    const valor = valorMod(f.mod.textoBase ? { ...f.mod, valores: (f.mod.textoBase.match(/\d+(?:\.\d+)?/g) ?? []).map(Number) } : f.mod);
    const calidad = mejor && valor !== undefined ? Math.min(1, Math.abs(valor) / mejor) : CALIDAD_DESCONOCIDA;
    // Exponente < 1: una tirada media vale más de la mitad que una perfecta.
    f.puntuacion = Math.round(pesoMod(f.mod.texto, item.clase) * calidad ** 0.7 * 10) / 10;
  }
  [...candidatos]
    .sort((a, b) => b.puntuacion! - a.puntuacion!)
    .forEach((f, i) => { f.activo = i < MINIMO_MARCADOS || (i < MAXIMO_MARCADOS && f.puntuacion! >= CORTE); });
  return filtros;
}

/** Mods posibles en la base del item, para puntuarlo; undefined si no está en los datos de la app. */
export async function poolParaPesos(item: Item): Promise<readonly ModPob[] | undefined> {
  return (await modsDeBase(item).catch(() => undefined))?.pool;
}

/** Texto de ayuda de un filtro, con su puntuación si la tiene. */
export function ayudaFiltro(f: Filtro): string {
  const stat = f.statTexto ?? tx('No encontrado en el trade');
  return f.puntuacion === undefined ? stat : tx`${stat}\nPuntuación: ${f.puntuacion.toFixed(1).replace('.', COMA)} de 5`;
}
