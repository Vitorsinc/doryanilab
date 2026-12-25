// Clase CSS del color de un mod según su tipo. La usan todas las vistas que enseñan mods; los colores están en mods-tipo.css.
import './mods-tipo.css';
import type { Mod } from './item';

/** `mutated`: los mods de los Vaal Unique. No es un `Mod['tipo']` porque para lo demás son explícitos. */
export type TipoMod = Mod['tipo'] | 'mutated';

const CON_COLOR: ReadonlySet<string> = new Set<TipoMod>(['fractured', 'desecrated', 'crafted', 'enchant', 'rune', 'mutated']);

export const tipoVisible = (m: Pick<Mod, 'tipo' | 'mutado'>): TipoMod => (m.mutado ? 'mutated' : m.tipo);

/** « tm-fractured», para añadir a las clases que ya haya; vacía en los explícitos, los implícitos y si no se sabe el tipo. */
export const claseTipo = (tipo: string | undefined): string => (tipo && CON_COLOR.has(tipo) ? ` tm-${tipo}` : '');
export const claseMod = (m: Pick<Mod, 'tipo' | 'mutado'>): string => claseTipo(tipoVisible(m));
