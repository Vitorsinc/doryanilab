// Bases con un implícito a elegir entre varios (amuletos que dan una habilidad). PoB2 las escribe como una línea
// «{variant:N}…» por opción: el item lleva solo una. Se separa aquí y no al generar datos-bases.json.

export interface Implicito {
  /** Las líneas que lleva siempre la base. */
  fijos: string[];
  /** Las opciones, de las que el item lleva una. */
  variantes: string[];
}

const ETIQUETAS = /\{[^}]*\}/g;

export function partirImplicito(implicito: string | undefined): Implicito {
  const fijos: string[] = [];
  const variantes: string[] = [];
  for (const linea of (implicito ?? '').split('\n')) {
    const texto = linea.replace(ETIQUETAS, '').trim();
    if (texto) (/\{variant:/.test(linea) ? variantes : fijos).push(texto);
  }
  return { fijos, variantes };
}

const HABILIDAD = /^Grants Skill: Level (\([\d-]+\)|\d+) (.+)$/;

/** «Arctic Armour» de «Grants Skill: Level (1-20) Arctic Armour»; la línea entera si es otra cosa. */
export const nombreVariante = (linea: string): string => HABILIDAD.exec(linea)?.[2] ?? linea;

/** Lo que comparten todas las opciones («Grants Skill: Level (1-20)»), o vacío. */
export function prefijoComun(variantes: readonly string[]): string {
  const niveles = new Set(variantes.map((v) => HABILIDAD.exec(v)?.[1]));
  const [nivel] = niveles;
  return niveles.size === 1 && nivel ? `Grants Skill: Level ${nivel}` : '';
}

const elegidas = new Map<string, string>();

/** La opción marcada en Craft para esa base; cuenta al comparar el item con lo equipado. */
export const varianteElegida = (base: string): string | undefined => elegidas.get(base);

export function elegirVariante(base: string, linea: string | undefined): void {
  if (linea) elegidas.set(base, linea);
  else elegidas.delete(base);
}
