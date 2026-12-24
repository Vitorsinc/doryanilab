// Rangos del parche 1.0.1 (notas oficiales: https://pathofexile2.com/community/post/24252) para quien siga con un PoB2 anterior
// a la 0.28, que da los de antes. Los datos incluidos en la app ya son de la 1.0.1. Se puede borrar cuando nadie use la 0.27.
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
