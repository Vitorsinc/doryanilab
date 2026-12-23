// Cambios del parche 1.0.1 (notas oficiales: https://pathofexile2.com/community/post/24252) que PoB2 y poe2db aún no
// traen. Solo tocan lo que siga con los datos anteriores, así que dejan de hacer algo al actualizarse la fuente.
// Se puede borrar entero cuando datos-bases.json y datos-pesos.json salgan ya de la 1.0.1.
import type { ModPob } from './crafteo';

const ANILLO: ReadonlyArray<[antes: string, ahora: string]> = [['8-12', '12-14'], ['13-17', '15-18'], ['18-22', '19-23'], ['23-28', '24-28']];
const AMULETO: ReadonlyArray<[antes: string, ahora: string]> = [
  ['9-14', '14-18'], ['15-20', '19-23'], ['21-26', '24-28'], ['27-32', '29-34'], ['33-38', '35-41'], ['39-45', '42-48'],
];

const RANGOS = new Map<string, [antes: string, ahora: string]>();
const apuntar = (id: string, dano: string, tiers: ReadonlyArray<[string, string]>) => tiers.forEach(([antes, ahora], i) =>
  RANGOS.set(`${id}${i + 1}`, [`(${antes})% increased ${dano} Damage`, `(${ahora})% increased ${dano} Damage`]));
for (const e of ['Fire', 'Cold', 'Lightning', 'Chaos']) apuntar(`${e}DamagePercent`, e, ANILLO);
apuntar('SpellDamage', 'Spell', AMULETO);

/** El mod con el rango de la 1.0.1; el mismo si no cambia o si la fuente ya lo trae. */
export function conRango101(m: ModPob): ModPob {
  const r = RANGOS.get(m.id);
  return r && m.lineas.length === 1 && m.lineas[0] === r[0] ? { ...m, lineas: [r[1]] } : m;
}

/** Versión del juego de los pesos a los que les falta la 1.0.1. */
const PESOS_ANTERIORES = '1.0.0.5.3';

/**
 * Por cuánto se multiplica el peso conocido de un mod en su clase («Rings», «Amulets»). Cast Speed también sube un 25 %,
 * pero poe2db no publica su peso en joyería: se queda con el estimado.
 */
export function factorPeso101(version: string, clase: string | undefined, id: string): number {
  if (version !== PESOS_ANTERIORES) return 1;
  if (clase === 'Rings' && /^(Fire|Cold|Lightning|Chaos)DamagePercent\d+$/.test(id)) return 1.5;
  if ((clase === 'Rings' || clase === 'Amulets') && /^LifeRegeneration\d+_*$/.test(id)) return 0.8;
  return 1;
}
