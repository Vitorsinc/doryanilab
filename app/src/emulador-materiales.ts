// Materiales del emulador que no son orbes normales: esencias, aleaciones, líquidos, huesos de Abyss, Fracturing Orb,
// forja y catalizadores. Lógica pura, igual que `emulador.ts`.
import { claseDeBase } from './bases';
import { esAleacion, esEsenciaDeRaro, esLiquido, type EsenciaPob, type ModPob, type RespuestaModsPob, type TipoAfijoPob } from './crafteo';
import {
  candidatosParaAnadir, construirEstadoNuevo, contarLados, cupoLado, elegirPonderado, elegirUniforme, esModEmulado, quitables, quitarMod,
  type EstadoEmulador, type ModEmulado, type ResultadoAplicar, type Revelacion,
} from './emulador';
import { conNivelMinimo } from './forgemarks';
import { PCT, tx } from './i18n';
import { admiteSeñor, forjaDeClase, huesoDeClase, NIVEL_MAX_FORJA_BASE, NIVEL_MIN_SANGRE, OMENS_SEÑOR } from './planificador';

export type FamiliaMaterial = 'esencia' | 'aleacion' | 'liquido' | 'hueso' | 'fractura' | 'forja' | 'catalizador' | 'flux';

export interface MaterialEmulador {
  nombre: string;
  familia: FamiliaMaterial;
  /** Qué da, para verlo antes de usarlo. */
  detalle: string;
  /** Nivel mínimo de los mods que pone. */
  minimo: number;
}

const PUTREFACCION = 'Omen of Putrefaction';

export const OMENS_MATERIALES: ReadonlyArray<{ nombre: string; familia: 'esencia' | 'hueso'; lado?: TipoAfijoPob; tag?: string; descripcion: string }> = [
  { nombre: 'Omen of Sinistral Crystallisation', familia: 'esencia', lado: 'Prefix', descripcion: tx('La esencia Perfect o corrupta solo quita prefijo') },
  { nombre: 'Omen of Dextral Crystallisation', familia: 'esencia', lado: 'Suffix', descripcion: tx('La esencia Perfect o corrupta solo quita sufijo') },
  { nombre: 'Omen of Sinistral Necromancy', familia: 'hueso', lado: 'Prefix', descripcion: tx('El hueso solo añade prefijo') },
  { nombre: 'Omen of Dextral Necromancy', familia: 'hueso', lado: 'Suffix', descripcion: tx('El hueso solo añade sufijo') },
  { nombre: 'Omen of Abyssal Echoes', familia: 'hueso', descripcion: tx('Las opciones del hueso se pueden volver a tirar una vez') },
  { nombre: PUTREFACCION, familia: 'hueso', descripcion: tx('El hueso cambia todos los mods por otros sin revelar y corrompe el item') },
  ...OMENS_SEÑOR.map(([nombre, tag]) => ({ nombre, tag, familia: 'hueso' as const, descripcion: tx('Una de las opciones del hueso es siempre de ese señor de Abyss') })),
];

/** Tipo de cada catalizador y tag de los mods que mejora. */
const CATALIZADORES: ReadonlyArray<[nombre: string, tag: string]> = [
  ['Flesh', 'life'], ['Neural', 'mana'], ['Carapace', 'defences'], ["Uul-Netol's", 'physical'], ["Xoph's", 'fire'], ["Tul's", 'cold'],
  ["Esh's", 'lightning'], ["Chayula's", 'chaos'], ['Reaver', 'attack'], ['Sibilant', 'caster'], ['Skittering', 'speed'], ['Adaptive', 'attribute'],
  ['Necrotic', 'minion'],
];
const TAGS_DEFENSA = ['defences', 'armour', 'evasion', 'energy_shield'];
/** Calidad máxima con catalizadores, en tanto por uno. */
const CALIDAD = 0.2;
/** Un Sanguar solo mejora mods de items de hasta este nivel. */
const NIVEL_MAX_MEJORA = 35;
const MARCA_DE_ABYSS = 'AbyssTargetMod';

/** Cada flux y la resistencia en la que convierte otra. */
const FLUX: Record<string, string> = { 'Blazing Flux': 'Fire', 'Chilling Flux': 'Cold', 'Crackling Flux': 'Lightning', 'Void Flux': 'Chaos' };
/** Equivalencia de rangos de elemental a caos con Void Flux (poe2db, 22-12-2026). */
const A_CAOS: Record<string, string> = {
  '6-10': '4-7', '11-15': '8-11', '16-20': '12-15', '21-25': '16-19', '26-30': '16-19', '31-35': '20-23', '36-40': '20-23', '41-45': '24-27', '5-7': '4-5',
};

const nombreCatalizador = (corto: string, clase: string): string => `${clase === 'Jewels' ? 'Refined ' : ''}${corto} Catalyst`;

const claseDe = (mods: RespuestaModsPob): string => claseDeBase(mods) ?? '';

/** Lo que se puede usar en esta base con su nivel de item. */
export function materialesDe(mods: RespuestaModsPob, nivelItem: number): MaterialEmulador[] {
  const clase = claseDe(mods);
  const lista: MaterialEmulador[] = [];
  const porNombre = new Map<string, EsenciaPob[]>();
  for (const e of mods.esencias) porNombre.set(e.nombre, [...(porNombre.get(e.nombre) ?? []), e]);
  for (const [nombre, v] of porNombre) {
    lista.push({
      nombre, familia: esAleacion(nombre) ? 'aleacion' : esLiquido(nombre) ? 'liquido' : 'esencia', minimo: 0,
      detalle: [...new Set(v.map((e) => e.mod.lineas.join(' · ')))].join(tx(' o ')),
    });
  }
  const orden = (n: string) => n.replace(/^(Lesser|Greater|Perfect|Diluted|Concentrated) /, '');
  const rango = (n: string) => ['Lesser', '', 'Greater', 'Perfect'].indexOf(/^(Lesser|Greater|Perfect) /.exec(n)?.[1] ?? '');
  lista.sort((a, b) => orden(a.nombre).localeCompare(orden(b.nombre)) || rango(a.nombre) - rango(b.nombre));

  const hueso = huesoDeClase(clase);
  if (hueso) {
    const tipos: Array<[string, number, string]> = hueso === 'Cranium' ? [['Preserved', 0, '']]
      : [...(nivelItem <= 64 ? [['Gnawed', 0, ''] as [string, number, string]] : []), ['Preserved', 0, ''], ['Ancient', 40, tx('mods de nivel 40 o más')]];
    for (const [t, minimo, detalle] of tipos) lista.push({ nombre: `${t} ${hueso}`, familia: 'hueso', minimo, detalle: detalle || tx('un mod a elegir entre tres') });
  }
  if (hueso) lista.push({ nombre: 'Fracturing Orb', familia: 'fractura', minimo: 0, detalle: tx('fija un mod al azar; pide 4 mods o más') });

  const forja = forjaDeClase(clase);
  for (const [nombre, minimo] of forja?.marcas ?? []) {
    if (minimo === 0 && nombre !== 'Raw Bloodstone' && nivelItem > NIVEL_MAX_FORJA_BASE) continue;
    lista.push({ nombre, familia: 'forja', minimo, detalle: minimo ? tx`cambia el mod marcado por otro de nivel ${minimo} o más` : tx('cambia el mod marcado por otro') });
  }
  if (forja?.mejora && nivelItem <= NIVEL_MAX_MEJORA) lista.push({ nombre: forja.mejora, familia: 'forja', minimo: 0, detalle: tx('sube un tier el mod marcado') });
  if (nivelItem >= NIVEL_MIN_SANGRE && mods.sangre?.length) {
    for (const nombre of forja?.sangre ?? []) lista.push({ nombre, familia: 'forja', minimo: 0, detalle: tx('cambia el sufijo marcado por un Bloodmark') });
  }
  if (/^(Rings|Amulets|Jewels)$/.test(clase)) {
    for (const [corto, tag] of CATALIZADORES) {
      const tags = tagsDeCatalizador(tag);
      if (mods.pool.some((m) => m.tags.some((t) => tags.includes(t)))) {
        lista.push({ nombre: nombreCatalizador(corto, clase), familia: 'catalizador', minimo: 0, detalle: tx`+20${PCT} a los mods de tipo ${tag}` });
      }
    }
  }
  if (mods.pool.some((m) => m.peso > 0 && lineaConFlux(m.lineas, 'Void Flux'))) {
    for (const [nombre, el] of Object.entries(FLUX)) lista.push({ nombre, familia: 'flux', minimo: 0, detalle: tx`convierte otra resistencia en ${el} Resistance` });
  }
  return lista;
}

export const omensDeMaterial = (m: MaterialEmulador | undefined, clase: string) => OMENS_MATERIALES.filter((o) =>
  m && (m.familia === 'hueso' ? o.familia === 'hueso' && (!o.tag || admiteSeñor(clase)) : o.familia === 'esencia' && esEsenciaDeRaro(m.nombre) && /^(esencia|aleacion|liquido)$/.test(m.familia)));

const cabe = (estado: EstadoEmulador, mods: readonly ModEmulado[], m: ModEmulado): boolean => {
  const { prefijos, sufijos } = contarLados(mods);
  return !mods.some((x) => x.grupo === m.grupo) && (m.tipo === 'Prefix' ? prefijos : sufijos) < cupoLado('Rare', estado.tipo, mods, m.tipo);
};

/** Aplica un material que no necesita elegir un mod del item. */
export function aplicarMaterial(estado: EstadoEmulador, mods: RespuestaModsPob, material: MaterialEmulador, omen: string | undefined, azar: () => number): ResultadoAplicar {
  if (estado.revelar) return { error: tx('Elige antes una de las opciones del mod profanado') };
  if (estado.corrupto) return { error: tx('El item está corrupto: no admite más crafteo') };
  const infoOmen = omen ? omensDeMaterial(material, claseDe(mods)).find((o) => o.nombre === omen) : undefined;
  switch (material.familia) {
    case 'esencia': case 'aleacion': case 'liquido': return aplicarEsencia(estado, mods, material.nombre, infoOmen, azar);
    case 'hueso': return profanar(estado, mods, material, infoOmen, azar);
    case 'flux': return aplicarFlux(estado, mods, material.nombre, azar);
    case 'fractura': return fracturar(estado, material.nombre, azar);
    case 'catalizador': {
      if (estado.catalizador === material.nombre) return { error: tx('Ese catalizador ya está al máximo') };
      return { ...construirEstadoNuevo(estado, estado.rareza, estado.mods.slice(), ''), catalizador: material.nombre };
    }
    case 'forja': return { error: tx('Marca un mod del item y luego pulsa Reforjar') };
  }
}

/** Texto del mod después del flux, o undefined si no es una resistencia que cambie. */
function lineaConFlux(lineas: readonly string[], flux: string): string | undefined {
  const m = lineas.length === 1 ? /^(.*\+)(\(?)([\d-]+)(\)?% to )(Maximum )?(Fire|Cold|Lightning)( and Chaos)? (Resistances?)$/.exec(lineas[0]) : null;
  const a = FLUX[flux];
  if (!m || m[6] === a || m[1].includes('Minions')) return undefined;
  const [, antes, abre, rango, cierra, maximo = '', , yCaos = '', final] = m;
  if (a !== 'Chaos') return `${antes}${abre}${rango}${cierra}${maximo}${a}${yCaos} ${final}`;
  // El mod doble de fuego y caos pasa a ser el mejor de caos.
  const nuevo = maximo ? rango : yCaos ? '24-27' : A_CAOS[rango];
  return nuevo && `${antes}${abre}${nuevo}${cierra}${maximo}Chaos Resistance`;
}

function aplicarFlux(estado: EstadoEmulador, mods: RespuestaModsPob, nombre: string, azar: () => number): ResultadoAplicar {
  if (estado.rareza === 'Normal') return { error: tx`${nombre} solo se puede usar en items mágicos o raros` };
  const conocidos = [...mods.pool, ...mods.esencias.map((e) => e.mod), ...(mods.abyss ?? [])].filter(esModEmulado);
  const cambios: Array<[ModEmulado, ModEmulado]> = [];
  for (const m of quitables(estado.mods)) {
    const linea = lineaConFlux(m.lineas, nombre);
    const nuevo = linea && conocidos.find((x) => x.tipo === m.tipo && x.lineas.length === 1 && x.lineas[0] === linea);
    // No se conoce qué pasa si el item ya tiene esa resistencia: se trata como cualquier grupo repetido.
    if (nuevo && !estado.mods.some((x) => x !== m && x.grupo === nuevo.grupo)) cambios.push([m, { ...nuevo, ...(m.profanado ? { profanado: true } : {}) }]);
  }
  if (!cambios.length) return { error: tx('El item no tiene ninguna resistencia que se pueda convertir') };
  const [viejo, nuevo] = elegirUniforme(cambios, azar);
  return construirEstadoNuevo(estado, estado.rareza, estado.mods.map((m) => (m === viejo ? nuevo : m)), nombre);
}

type OmenMaterial = (typeof OMENS_MATERIALES)[number];

function aplicarEsencia(estado: EstadoEmulador, mods: RespuestaModsPob, nombre: string, omen: OmenMaterial | undefined, azar: () => number): ResultadoAplicar {
  const variantes = mods.esencias.filter((e) => e.nombre === nombre).map((e) => e.mod).filter(esModEmulado);
  const posibles = (lista: readonly ModEmulado[]) => variantes.filter((v) => cabe(estado, lista, v));
  if (!esEsenciaDeRaro(nombre)) {
    if (estado.rareza !== 'Magic') return { error: tx`${nombre} solo se puede usar en items mágicos` };
    const opciones = posibles(estado.mods);
    if (!opciones.length) return { error: tx('El item ya tiene un mod de ese grupo') };
    return construirEstadoNuevo(estado, 'Rare', [...estado.mods, { ...elegirUniforme(opciones, azar) }], nombre);
  }
  if (estado.rareza !== 'Rare') return { error: tx`${nombre} solo se puede usar en items raros` };
  const candidatos = quitables(estado.mods).filter((m) => !omen?.lado || m.tipo === omen.lado);
  if (!candidatos.length) return { error: tx('El item no tiene mods para quitar') };
  // Quita uno al azar: si con alguno no quedaría sitio para el suyo, hace falta el omen del lado lleno.
  if (candidatos.some((m) => !posibles(quitarMod(estado.mods, m)).length)) {
    return { error: tx('El mod de la esencia podría no caber: libera un hueco de su lado o usa un Omen of Crystallisation') };
  }
  const restantes = quitarMod(estado.mods, elegirUniforme(candidatos, azar));
  return construirEstadoNuevo(estado, 'Rare', [...restantes, { ...elegirUniforme(posibles(restantes), azar) }], nombre, omen?.nombre);
}

/** Tres opciones distintas del mismo lado, con el mismo reparto que un orbe. */
function sacarOpciones(estado: EstadoEmulador, base: readonly ModEmulado[], pool: readonly ModPob[], minimo: number, lado: TipoAfijoPob, azar: () => number, primera?: ModEmulado): ModEmulado[] {
  const opciones = primera ? [primera] : [];
  while (opciones.length < 3) {
    const cands = candidatosParaAnadir(base, 'Rare', estado, pool, minimo, lado).filter((m) => !opciones.some((o) => o.grupo === m.grupo));
    if (!cands.length) break;
    opciones.push(elegirPonderado(cands, azar));
  }
  return opciones;
}

function profanar(estado: EstadoEmulador, mods: RespuestaModsPob, { nombre, minimo }: MaterialEmulador, omen: OmenMaterial | undefined, azar: () => number): ResultadoAplicar {
  if (estado.rareza !== 'Rare') return { error: tx`${nombre} solo se puede usar en items raros` };
  if (estado.mods.some((m) => m.profanado)) return { error: tx('El item ya tiene un mod profanado') };
  const abyss = mods.abyss ?? [];
  let base = estado.mods.slice();
  let pool: ModPob[] = [...mods.pool, ...abyss];
  let lado = omen?.lado;
  if (omen?.nombre === PUTREFACCION) {
    base = base.filter((m) => m.fijo);
    const { prefijos, sufijos } = contarLados(base);
    const lados = [
      ...Array<TipoAfijoPob>(Math.max(0, cupoLado('Rare', estado.tipo, base, 'Prefix') - prefijos)).fill('Prefix'),
      ...Array<TipoAfijoPob>(Math.max(0, cupoLado('Rare', estado.tipo, base, 'Suffix') - sufijos)).fill('Suffix'),
    ];
    return revelarSiguiente({ ...construirEstadoNuevo(estado, 'Rare', base, nombre, omen.nombre), corrupto: true }, mods, lados, minimo, azar);
  }
  const marca = base.find((m) => m.grupo === MARCA_DE_ABYSS && !m.fijo);
  if (marca) {
    // Con la marca de Essence of the Abyss, el hueso la sustituye por un mod de Abyss de su lado.
    if (lado && lado !== marca.tipo) return { error: tx('La marca de Abyss está en el otro lado: quita el omen') };
    base = quitarMod(base, marca);
    pool = abyss;
    lado = marca.tipo;
  } else if (!candidatosParaAnadir(base, 'Rare', estado, pool, minimo).length) {
    const candidatos = quitables(base).filter((m) => !lado || m.tipo === lado);
    if (!candidatos.length) return { error: tx('El item no tiene mods para quitar') };
    base = quitarMod(base, elegirUniforme(candidatos, azar));
  }
  const candidatos = candidatosParaAnadir(base, 'Rare', estado, pool, minimo, lado);
  if (!candidatos.length) return { error: tx('No hay hueco para el mod del hueso en ese lado') };
  let primera: ModEmulado | undefined;
  if (omen?.tag) {
    const suyos = candidatos.filter((m) => m.tags.includes(omen.tag!));
    if (!suyos.length) return { error: tx('Ese señor de Abyss no tiene mods para el hueco libre de este item') };
    primera = elegirPonderado(suyos, azar);
  }
  lado ??= (primera ?? elegirPonderado(candidatos, azar)).tipo;
  const sacar = () => sacarOpciones(estado, base, pool, minimo, lado!, azar, primera);
  const revelar: Revelacion = { opciones: sacar() };
  if (omen?.nombre === 'Omen of Abyssal Echoes') revelar.otras = sacar();
  return { ...construirEstadoNuevo(estado, 'Rare', base, nombre, omen?.nombre), revelar };
}

/** Putrefaction: pasa al siguiente mod sin revelar; los que ya no tienen opciones se saltan. */
function revelarSiguiente(estado: EstadoEmulador, mods: RespuestaModsPob, lados: TipoAfijoPob[], minimo: number, azar: () => number): EstadoEmulador {
  const pool = [...mods.pool, ...(mods.abyss ?? [])];
  for (let i = 0; i < lados.length; i++) {
    const opciones = sacarOpciones(estado, estado.mods, pool, minimo, lados[i], azar);
    if (opciones.length) return { ...estado, revelar: { opciones, quedan: lados.slice(i + 1), minimo } };
  }
  return estado;
}

/** Se queda con una de las opciones reveladas. */
export function elegirRevelado(estado: EstadoEmulador, indice: number, mods: RespuestaModsPob, azar: () => number): EstadoEmulador {
  const elegido = estado.revelar?.opciones[indice];
  if (!elegido) return estado;
  const { revelar, ...resto } = estado;
  const nuevo: EstadoEmulador = { ...resto, mods: [...estado.mods, { ...elegido, profanado: true }] };
  return revelar?.quedan?.length ? revelarSiguiente(nuevo, mods, revelar.quedan, revelar.minimo ?? 0, azar) : nuevo;
}

/** Abyssal Echoes: cambia las opciones por las de la segunda tirada. */
export function volverARevelar(estado: EstadoEmulador): EstadoEmulador {
  return estado.revelar?.otras ? { ...estado, revelar: { opciones: estado.revelar.otras } } : estado;
}

function fracturar(estado: EstadoEmulador, nombre: string, azar: () => number): ResultadoAplicar {
  if (estado.rareza !== 'Rare') return { error: tx`${nombre} solo se puede usar en items raros` };
  if (estado.mods.length < 4) return { error: tx('Fracturing Orb necesita un item con 4 mods o más') };
  if (estado.mods.some((m) => m.fijo)) return { error: tx('El item ya tiene un mod fracturado') };
  const elegido = elegirUniforme(estado.mods, azar);
  return construirEstadoNuevo(estado, 'Rare', estado.mods.map((m) => (m === elegido ? { ...m, fijo: true } : m)), nombre);
}

// ------------------------------------------------------------------ forja

const esSangre = (n: string): boolean => n.startsWith('Bloodvial ');
const esMejora = (n: string): boolean => n.startsWith('Sanguar ');

/** Tier siguiente del mismo grupo que admite el nivel de item. */
function tierSiguiente(estado: EstadoEmulador, mods: RespuestaModsPob, m: ModEmulado): ModEmulado | undefined {
  return mods.pool.filter(esModEmulado)
    .filter((x) => x.grupo === m.grupo && x.tipo === m.tipo && x.peso > 0 && x.nivel > m.nivel && x.nivel <= estado.nivelItem)
    .sort((a, b) => a.nivel - b.nivel)[0];
}

/** Por qué no se puede marcar ese mod con ese material; vacío si se puede. */
export function motivoSinMarcar(estado: EstadoEmulador, mods: RespuestaModsPob, material: string, indice: number): string {
  const m = estado.mods[indice];
  if (!m || estado.revelar) return tx('Elige antes una de las opciones del mod profanado');
  if (estado.corrupto) return tx('El item está corrupto: no admite más crafteo');
  if (estado.rareza !== 'Rare') return tx`${material} solo se puede usar en items raros`;
  if (estado.mods.some((x) => x.fijo)) return tx('El item ya tiene un mod fracturado');
  if (m.marca) return tx('Ese mod ya está marcado');
  if (esSangre(material) && m.tipo !== 'Suffix') return tx('Los Bloodmarks son sufijos: marca un sufijo');
  if (esSangre(material) && estado.mods.some((x) => x.marca && esSangre(x.marca))) return tx('Solo cabe un Bloodmark por item');
  if (esMejora(material) && !tierSiguiente(estado, mods, m)) return tx('Ese mod no tiene un tier mejor para este nivel de item');
  return '';
}

export function marcar(estado: EstadoEmulador, mods: RespuestaModsPob, material: string, indice: number): ResultadoAplicar {
  const error = motivoSinMarcar(estado, mods, material, indice);
  if (error) return { error };
  return construirEstadoNuevo(estado, estado.rareza, estado.mods.map((m, i) => (i === indice ? { ...m, marca: material } : m)), material);
}

/** Cambia a la vez todos los mods marcados; los nuevos quedan fijos. */
export function reforjar(estado: EstadoEmulador, mods: RespuestaModsPob, azar: () => number): ResultadoAplicar {
  if (estado.revelar) return { error: tx('Elige antes una de las opciones del mod profanado') };
  const marcados = estado.mods.filter((m) => m.marca);
  if (!marcados.length) return { error: tx('No hay ningún mod marcado') };
  const minimos = new Map(forjaDeClase(claseDe(mods))?.marcas ?? []);
  let lista = estado.mods.filter((m) => !m.marca);
  // Las mejoras primero: su grupo ya está decidido.
  for (const m of [...marcados].sort((a, b) => Number(esMejora(b.marca!)) - Number(esMejora(a.marca!)))) {
    const marca = m.marca!;
    let nuevo: ModEmulado | undefined;
    if (esMejora(marca)) nuevo = tierSiguiente(estado, mods, m);
    else {
      const pool = esSangre(marca) ? (mods.sangre ?? []) : conNivelMinimo(mods.pool, minimos.get(marca) ?? 0, estado.nivelItem);
      const cands = candidatosParaAnadir(lista, 'Rare', estado, pool, 0, m.tipo);
      if (cands.length) nuevo = elegirPonderado(cands, azar);
    }
    if (!nuevo) return { error: tx('No hay mods disponibles en el pool para añadir') };
    lista = [...lista, { ...nuevo, fijo: true }];
  }
  return construirEstadoNuevo(estado, 'Rare', lista, '');
}

// ------------------------------------------------------------------ catalizadores

const tagsDeCatalizador = (tag: string): string[] => (tag === 'defences' ? TAGS_DEFENSA : [tag]);

/** Líneas del mod con la calidad del catalizador ya sumada. */
export function lineasConCalidad(m: ModPob, catalizador?: string): string[] {
  const corto = catalizador?.replace(/^Refined /, '').replace(/ Catalyst$/, '');
  const tag = CATALIZADORES.find(([n]) => n === corto)?.[1];
  if (!tag || !m.tags.some((t) => tagsDeCatalizador(tag).includes(t))) return m.lineas;
  // Como en el juego, los enteros se redondean hacia abajo.
  return m.lineas.map((l) => l.replace(/\d+(?:\.\d+)?/g, (n) => {
    const v = Number(n) * (1 + CALIDAD) + 1e-9;
    return n.includes('.') ? String(Math.floor(v * 100) / 100) : String(Math.floor(v));
  }));
}
