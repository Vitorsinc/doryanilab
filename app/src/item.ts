// Parser del texto que copia PoE2 con Ctrl+C (o Ctrl+Alt+C, copia avanzada).
// Solo entiende el cliente en inglés; con otro idioma devuelve idioma = 'otro'.

export type Rareza = 'Normal' | 'Magic' | 'Rare' | 'Unique' | 'Currency' | 'Gem' | 'Otra';

export interface Mod {
  /** Texto tal como sale en el juego, sin rangos de la copia avanzada ni la etiqueta final. */
  texto: string;
  tipo: 'explicit' | 'implicit' | 'rune' | 'enchant' | 'desecrated' | 'fractured' | 'crafted';
  /** Números del mod (p. ej. "Adds 3 to 7" → [3, 7]). */
  valores: number[];
  /** Tier, si viene de la copia avanzada (Ctrl+Alt+C). */
  tier?: number;
  afijo?: 'prefix' | 'suffix';
  /** Mod mutado de un Vaal Unique. Para buscar y puntuar es un explícito más; solo cambia su color. */
  mutado?: boolean;
  /** % que la calidad del item (catalizadores) sube este mod: «— 40% Increased» en la cabecera de la copia avanzada. */
  aumento?: number;
  /** Texto con la tirada sin ese aumento, para compararla con los rangos de los tiers. Solo si hay `aumento`. */
  textoBase?: string;
}

export interface Item {
  idioma: 'en' | 'otro';
  clase: string;
  rareza: Rareza;
  /** Nombre visible: para raros y únicos el nombre propio, para el resto la línea de nombre. */
  nombre: string;
  /** Tipo base (vacío si no se puede saber, p. ej. un mágico). */
  base: string;
  nivelItem?: number;
  cantidad?: number;
  corrupto: boolean;
  /** Lleva «Twice Corrupted» en el texto copiado (además de `corrupto: true`). */
  dobleCorrupto?: boolean;
  /** Lleva «Sanctified» en el texto copiado. */
  santificado?: boolean;
  sinIdentificar: boolean;
  /** Lleva la marca "Fractured Item" al final del texto copiado. */
  fracturado?: boolean;
  /** Lleva la marca "Desecrated" (Abyss) en el texto copiado. */
  desecrated?: boolean;
  mods: Mod[];
  texto: string;
}

const SEPARADOR = '--------';
const SUFIJOS_TIPO: Array<[RegExp, Mod['tipo']]> = [
  [/\s*\(implicit\)$/, 'implicit'],
  [/\s*\(rune\)$/, 'rune'],
  [/\s*\(enchant\)$/, 'enchant'],
  [/\s*\(desecrated\)$/, 'desecrated'],
  [/\s*\(fractured\)$/, 'fractured'],
  [/\s*\(crafted\)$/, 'crafted'],
];

/**
 * Líneas que nunca son mods aunque estén en una sección de mods: marcas de estado ("Fractured Item",
 * "Twice Corrupted"), requisitos ("Can only be equipped…") y textos de ayuda/uso de cada clase
 * ("Used automatically…" en charms, "Right click…" en frascos, "Place this item…" en reliquias, etc.).
 */
const NO_MOD = /^(Corrupted|Twice Corrupted|Unidentified|Mirrored|Split|Unmodifiable|Sanctified|Desecrated$|Fractured Item$|Note:|Requires|Required to\b|Item Level:|Stack Size:|Sockets:|Quality|Level:|Charm Slots:|Spirit:|Armour:|Evasion|Energy Shield:|Physical Damage:|Elemental Damage:|Critical|Attacks per Second:|Reload Time:|Block chance:|Waystone Tier:|Place into|Place this item\b|Right click|Shift click|Can be|Can only be|Travel to|Used automatically\b|Take this item\b|Drop this item\b|Consumed via\b|Consume at least\b|Open a Reliquary portal\b|Bring (?:this )?(?:to|proof)\b|Waystones can only|Tablets are consumed)/i;

export function esTextoDePoe(texto: string): boolean {
  const t = texto.replace(/^\uFEFF/, '').trimStart();
  return /^[^\n:]{2,40}:\s*[^\n]+\n[^\n:]{2,30}:\s*[^\n]+\n/.test(t.replace(/\r\n/g, '\n')) && t.includes(SEPARADOR);
}

export function parsearItem(textoCrudo: string): Item | null {
  const texto = textoCrudo.replace(/\r\n/g, '\n').replace(/[\uFEFF\u200b]/g, '').trim();
  if (!texto.includes(SEPARADOR)) return null;
  const secciones = texto.split(`\n${SEPARADOR}`).map((s) => s.split('\n').map((l) => l.trim()).filter(Boolean));
  const cabecera = secciones[0] ?? [];

  const lineaClase = cabecera.find((l) => l.startsWith('Item Class:'));
  const lineaRareza = cabecera.findIndex((l) => l.startsWith('Rarity:'));
  if (!lineaClase || lineaRareza < 0) {
    // Copia de otro idioma: dos líneas "Clave: valor" al principio, pero no en inglés.
    if (esTextoDePoe(texto)) return vacio(texto, 'otro');
    return null;
  }

  const clase = lineaClase.replace('Item Class:', '').trim();
  const rarezaTxt = cabecera[lineaRareza].replace('Rarity:', '').trim();
  const rareza: Rareza = (['Normal', 'Magic', 'Rare', 'Unique', 'Currency', 'Gem'] as const).find((r) => r === rarezaTxt) ?? 'Otra';
  const nombres = cabecera.slice(lineaRareza + 1);

  const item: Item = {
    idioma: 'en',
    clase,
    rareza,
    nombre: nombres[0] ?? '',
    base: '',
    corrupto: false,
    sinIdentificar: false,
    mods: [],
    texto,
  };
  if ((rareza === 'Rare' || rareza === 'Unique') && nombres.length >= 2) item.base = nombres[1];
  else if (rareza === 'Normal' || rareza === 'Currency' || rareza === 'Gem') item.base = nombres[0] ?? '';
  if (rareza === 'Normal') item.base = item.nombre.replace(/^Superior /, '');

  let nivelGema: number | undefined;
  for (const sec of secciones.slice(1)) {
    const esRequisitos = sec.some((l) => /^Requirements:$/i.test(l));
    for (const l of sec) {
      if (l === 'Corrupted' || l === 'Twice Corrupted') item.corrupto = true;
      if (l === 'Twice Corrupted') item.dobleCorrupto = true;
      if (l === 'Sanctified') item.santificado = true;
      if (l === 'Unidentified') item.sinIdentificar = true;
      if (l === 'Fractured Item') item.fracturado = true;
      if (l === 'Desecrated') item.desecrated = true;
      const nivel = /^Item Level:\s*(\d+)/.exec(l);
      if (nivel) item.nivelItem = Number(nivel[1]);
      if (!esRequisitos && nivelGema === undefined) {
        const gema = /^(?:Gem )?Level:\s*(\d+)/i.exec(l);
        if (gema) nivelGema = Number(gema[1]);
      }
      const pila = /^Stack Size:\s*([\d,.\s]+)\//.exec(l);
      if (pila) item.cantidad = Number(pila[1].replace(/[,.\s]/g, ''));
    }
  }
  if (nivelGema !== undefined && /^Uncut (?:Skill|Spirit|Support) Gem$/i.test(item.nombre)) {
    item.nombre = `${item.nombre} (Level ${nivelGema})`;
    item.base = item.nombre;
  }

  // Mods: solo tienen sentido en items equipables (no currency ni gemas).
  if (rareza === 'Normal' || rareza === 'Magic' || rareza === 'Rare' || rareza === 'Unique') {
    item.mods = extraerMods(secciones.slice(1), rareza);
  }
  return item;
}

function vacio(texto: string, idioma: Item['idioma']): Item {
  return { idioma, clase: '', rareza: 'Otra', nombre: '', base: '', corrupto: false, sinIdentificar: false, mods: [], texto };
}

function extraerMods(secciones: string[][], rareza: Rareza): Mod[] {
  const mods: Mod[] = [];
  let pasadoNivel = false;
  const sinIdentificar = secciones.some((sec) => sec.includes('Unidentified'));
  // En la copia avanzada todos los mods llevan cabecera «{ … }» en su sección.
  const avanzada = secciones.some((sec) => sec.some((l) => /^\{.*\}$/.test(l)));
  let explicitosVistos = false;
  for (const sec of secciones) {
    if (sec.some((l) => l.startsWith('Item Level:'))) {
      pasadoNivel = true;
      continue;
    }
    if (!pasadoNivel) continue;
    // En la copia avanzada toda sección de mods lleva cabecera «{ … }» (salvo runas/implícitos con sufijo), así que
    // las secciones sin cabecera son descripciones de uso o ambientación. En copia normal, los únicos llevan la
    // ambientación en su propia sección detrás de los explícitos (o sola si no está identificado).
    const esAmbientacion = (avanzada || (rareza === 'Unique' && (explicitosVistos || sinIdentificar)))
      && !sec.some((l) => /^\{.*\}$/.test(l));
    let pendiente: Pick<Mod, 'tier' | 'afijo'> = {};
    let aumento = 0;
    // En la copia avanzada de PoE2 los implícitos NO llevan "(implicit)": solo la cabecera
    // "{ Implicit Modifier }" dice qué son. El tipo de la cabecera vale para todas sus líneas.
    let tipoBloque: Mod['tipo'] | undefined;
    let mutadoBloque = false;
    for (const linea of sec) {
      if (/^\{.*\}$/.test(linea)) {
        // Copia avanzada: { Prefix Modifier "Hale" (Tier: 7) — Life }
        const tipo = /^\{\s*(?:(?:Fractured|Desecrated|Crafted)\s+)?(Prefix|Suffix)/i.exec(linea)?.[1]?.toLowerCase();
        const tier = /\((?:Tier|Rank):\s*(\d+)\)/i.exec(linea)?.[1];
        pendiente = {
          afijo: tipo === 'prefix' ? 'prefix' : tipo === 'suffix' ? 'suffix' : undefined,
          tier: tier ? Number(tier) : undefined,
        };
        tipoBloque = tipoDeCabecera(linea);
        mutadoBloque = /^\{\s*(?:Vaal Unique|Mutated)\b/i.test(linea);
        aumento = Number(/—\s*(\d+(?:\.\d+)?)% Increased\s*\}$/i.exec(linea)?.[1] ?? 0);
        continue;
      }
      if (NO_MOD.test(linea) || linea.includes(': ')) continue;
      const mod = leerMod(linea);
      if (!mod) continue;
      if (rareza === 'Unique' && mod.valores.length === 0 && /^["“]/.test(linea)) continue;
      if (esAmbientacion && mod.tipo === 'explicit') continue;
      // El sufijo de la línea ("(implicit)", "(rune)"...) manda; si no hay, el de la cabecera.
      if (mod.tipo === 'explicit' && tipoBloque) mod.tipo = tipoBloque;
      Object.assign(mod, pendiente);
      if (mutadoBloque) mod.mutado = true;
      pendiente = {};
      mods.push(aumento && !/—\s+Unscalable Value$/i.test(linea) ? conAumento(mod, aumento) : mod);
    }
    if (mods.some((m) => m.tipo === 'explicit')) explicitosVistos = true;
  }
  return mods;
}

/** Valor subido por la calidad como lo muestra el juego: sin redondear hacia arriba (con decimales, a dos cifras). */
export function subirValor(valor: number, aumento: number): number {
  const escala = Number.isInteger(valor) ? 1 : 100;
  return Math.floor((valor * escala * (100 + aumento)) / 100 + 1e-6) / escala;
}

/** La copia avanzada trae la tirada base; aquí queda el valor real del item, el que muestra el juego y busca el trade. */
function conAumento(mod: Mod, aumento: number): Mod {
  const texto = mod.texto.replace(/\d+(?:\.\d+)?/g, (n) => String(subirValor(Number(n), aumento)));
  return { ...mod, texto, valores: mod.valores.map((v) => subirValor(v, aumento)), aumento, textoBase: mod.texto };
}

/** Tipo de mod según la cabecera de la copia avanzada ("{ Implicit Modifier — Attack }", "{ Fractured Prefix Modifier ... }"). */
export function tipoDeCabecera(cabecera: string): Mod['tipo'] {
  const c = cabecera.replace(/^\{\s*/, '');
  if (/^Implicit Modifier/i.test(c)) return 'implicit';
  if (/^Corrupted (Implicit|Modifier)|^(?:Enchant|Enhancement)/i.test(c)) return 'enchant';
  if (/^Rune/i.test(c)) return 'rune';
  if (/^Fractured/i.test(c)) return 'fractured';
  if (/^Desecrated/i.test(c)) return 'desecrated';
  if (/^Crafted/i.test(c)) return 'crafted';
  return 'explicit';
}

export function leerMod(lineaOriginal: string): Mod | null {
  // Copia avanzada: algunas líneas acaban en " — Unscalable Value" (no es parte del mod).
  let linea = lineaOriginal.trim().replace(/\s+—\s+Unscalable Value$/i, '');
  const mutado = /\s*\(mutated\)$/.test(linea);
  if (mutado) linea = linea.replace(/\s*\(mutated\)$/, '');
  let tipo: Mod['tipo'] = 'explicit';
  for (const [re, t] of SUFIJOS_TIPO) {
    if (re.test(linea)) {
      tipo = t;
      linea = linea.replace(re, '');
      break;
    }
  }
  // Copia avanzada: "+52(40-60) to maximum Life" → "+52 to maximum Life". Con un solo número cuando el valor
  // base es fijo y la corrupción lo ha cambiado: "23(20)% increased Movement Speed" → "23% increased…".
  linea = linea.replace(/(\d+(?:\.\d+)?)\(\s*[+-]?\d+(?:\.\d+)?(?:\s*[-–]\s*[+-]?\d+(?:\.\d+)?)?\s*\)/g, '$1');
  // Copia avanzada: los mods de elección acaban en "(...)": "Grants Lesser Entropy Affinity(...)".
  linea = linea.replace(/\s*\((?:\.{2,}|…)\)/g, '');
  if (!linea || linea.length > 200) return null;
  const valores = [...linea.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  return { texto: linea, tipo, valores, ...(mutado ? { mutado } : {}) };
}

/** Cuántos de los primeros mods no son explícitos (el juego copia antes encantamientos, runas e implícitos). */
export function contarImplicitos(mods: readonly Mod[]): number {
  const i = mods.findIndex((m) => m.tipo !== 'implicit' && m.tipo !== 'rune' && m.tipo !== 'enchant');
  return i < 0 ? mods.length : i;
}

/** Texto del mod en el formato de las estadísticas del trade: números sustituidos por "#". */
export function plantillaMod(texto: string): string {
  return texto.replace(/\d+(?:\.\d+)?/g, '#').replace(/\s+/g, ' ').trim();
}

/** Valor representativo de un mod para filtrar en el trade: la media si hay un rango "Adds X to Y". */
export function valorMod(mod: Mod): number | undefined {
  if (mod.valores.length === 0) return undefined;
  if (/Adds # to #/.test(plantillaMod(mod.texto)) && mod.valores.length >= 2) return (mod.valores[0] + mod.valores[1]) / 2;
  return mod.valores[0];
}
