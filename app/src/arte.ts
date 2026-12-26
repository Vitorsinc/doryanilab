// Arte de Path of Exile 2 (© Grinding Gear Games) incluido en la app, en src/arte-poe: marcos de título y
// separadores por rareza e ilustraciones de clase. No hace falta tener Path of Building 2 instalado.
import type { Rareza } from './item';

export type RarezaArte = 'white' | 'magic' | 'rare' | 'unique' | 'gem' | 'foil';
export type InfluenciaArte = 'desecrated' | 'mutated' | 'fractured';

export interface AdornosArte {
  /** Símbolos de influencia en los extremos izquierdo y derecho de la cabecera. */
  infL?: InfluenciaArte;
  infR?: InfluenciaArte;
  /** Base Runeforged / Runemastered / Runefather's (cabecera rúnica azul). */
  runic?: boolean;
}

export interface FuenteAdornosArte {
  base?: string;
  fracturado?: boolean;
  desecrated?: boolean;
  mutado?: boolean;
  mods?: readonly (string | { tipo?: string; mutado?: boolean })[];
  tipos?: readonly string[];
  tiposImplicitos?: readonly string[];
}

export type ClasePoe2 =
  | 'druid'
  | 'duelist'
  | 'huntress'
  | 'mercenary'
  | 'monk'
  | 'ranger'
  | 'shadow'
  | 'sorceress'
  | 'warrior'
  | 'witch';

export const RAREZAS_ARTE: readonly RarezaArte[] = ['white', 'magic', 'rare', 'unique', 'gem', 'foil'];
const RAREZAS_RUNICAS: readonly Exclude<RarezaArte, 'gem'>[] = ['white', 'magic', 'rare', 'unique', 'foil'];
const INFLUENCIAS_ARTE: Readonly<Record<InfluenciaArte, string>> = {
  desecrated: 'veileditemsymbol',
  mutated: 'vaalitemicon',
  fractured: 'fractureditemsymbol',
};

const CLASES_BASE: ReadonlySet<string> = new Set<ClasePoe2>([
  'druid',
  'duelist',
  'huntress',
  'mercenary',
  'monk',
  'ranger',
  'shadow',
  'sorceress',
  'warrior',
  'witch',
]);

const ASCENDENCIA_A_CLASE: Readonly<Record<string, ClasePoe2>> = {
  deadeye: 'ranger',
  pathfinder: 'ranger',
  titan: 'warrior',
  warbringer: 'warrior',
  'master at arms': 'duelist',
  knight: 'duelist',
  assassin: 'shadow',
  infiltrator: 'shadow',
  'smith of kitava': 'warrior',
  stormweaver: 'sorceress',
  chronomancer: 'sorceress',
  'disciple of varashta': 'sorceress',
  invoker: 'monk',
  'martial artist': 'monk',
  'acolyte of chayula': 'monk',
  witchhunter: 'mercenary',
  'gemling legionnaire': 'mercenary',
  tactician: 'mercenary',
  infernalist: 'witch',
  'blood mage': 'witch',
  lich: 'witch',
  'abyssal lich': 'witch',
  amazon: 'huntress',
  'spirit walker': 'huntress',
  ritualist: 'huntress',
  oracle: 'druid',
  shaman: 'druid',
};

// Los marcos, separadores y símbolos de influencia van incrustados como data: URI
// para que no dependan de peticiones HTTP ni del fallo de `?import` en Vite 8 con HMR (overlay y app).
// Los anillos grandes de radio de joya van por URL (solo se usan en el canvas del Árbol).
const marcos = import.meta.glob<string>(
  ['./arte-poe/*.png', '!./arte-poe/ring.png', '!./arte-poe/small_ring.png', '!./arte-poe/Shaded*.png'],
  { eager: true, query: '?inline', import: 'default' },
);
const fondos = import.meta.glob<string>(
  ['./arte-poe/background*.webp', './arte-poe/ring.png', './arte-poe/small_ring.png', './arte-poe/Shaded*.png'],
  { eager: true, query: '?url', import: 'default' },
);

/** Quita el parámetro `?import` que Vite 8 puede dejar en desarrollo en URLs de `import.meta.glob`. */
export function limpiarUrlArte(url: string): string {
  if (url.startsWith('data:')) return url;
  return url.replace(/([?&])import(?=&|$)/, '$1').replace(/\?&/, '?').replace(/&{2,}/g, '&').replace(/[?&]$/, '');
}

const ARTE: ReadonlyMap<string, string> = new Map(
  [...Object.entries(marcos), ...Object.entries(fondos)].map(([ruta, url]) => [
    ruta.replace(/^.*\/|\.\w+$/g, ''),
    limpiarUrlArte(url),
  ]),
);

/** URL de una imagen incluida, por su nombre sin extensión; `null` si no existe. */
export function urlArte(nombre: string): string | null {
  return ARTE.get(nombre) ?? null;
}

/** Convierte una rareza del parser (o de CSS) al nombre de sus imágenes. */
export function rarezaDeArte(rareza: Rareza | string): RarezaArte {
  switch (String(rareza).toLowerCase()) {
    case 'magic':
      return 'magic';
    case 'rare':
      return 'rare';
    case 'unique':
      return 'unique';
    case 'gem':
      return 'gem';
    case 'foil':
      return 'foil';
    case 'normal':
    case 'currency':
    case 'otra':
    default:
      return 'white';
  }
}

/** Detecta bases Runeforged / Runemastered / Runefather's que usan cabecera rúnica azul en PoE2. */
export function esBaseRunica(base?: string): boolean {
  return /^(?:Runeforged|Runemastered|Runefather's)\s+/i.test((base ?? '').trim());
}

/**
 * Calcula los adornos visuales de la cabecera de un item (Abyss/Desecrated, Vaal/Mutated, Fractured y Runic)
 * a partir de cualquier ficha o item parseado. Si hay una influencia se muestra en ambos lados; si hay dos, una a cada lado.
 */
export function adornosDeArte(fuente?: FuenteAdornosArte | null): AdornosArte {
  if (!fuente) return {};
  const tipos = [
    ...(Array.isArray(fuente.tipos) ? fuente.tipos : []),
    ...(Array.isArray(fuente.tiposImplicitos) ? fuente.tiposImplicitos : []),
  ];
  const mods = Array.isArray(fuente.mods)
    ? fuente.mods.filter((m): m is { tipo?: string; mutado?: boolean } => typeof m === 'object' && m !== null)
    : [];
  const esDesecrated = Boolean(fuente.desecrated)
    || tipos.includes('desecrated')
    || mods.some((m) => m.tipo === 'desecrated');
  const esMutated = Boolean(fuente.mutado)
    || tipos.includes('mutated')
    || mods.some((m) => Boolean(m.mutado) || m.tipo === 'mutated');
  const esFractured = Boolean(fuente.fracturado)
    || tipos.includes('fractured')
    || mods.some((m) => m.tipo === 'fractured');

  const lista: InfluenciaArte[] = [];
  if (esDesecrated) lista.push('desecrated');
  if (esMutated) lista.push('mutated');
  if (esFractured) lista.push('fractured');

  const out: AdornosArte = {};
  if (lista.length === 1) {
    out.infL = lista[0];
    out.infR = lista[0];
  } else if (lista.length >= 2) {
    out.infL = lista[0];
    out.infR = lista[1];
  }
  if (esBaseRunica(fuente.base)) out.runic = true;
  return out;
}

/** Atributos HTML (` data-inf-l="…" data-inf-r="…" data-runic="1"`) listos para insertar en una etiqueta. */
export function attrsAdornosArte(adornos: AdornosArte): string {
  let out = '';
  if (adornos.infL) out += ` data-inf-l="${adornos.infL}"`;
  if (adornos.infR) out += ` data-inf-r="${adornos.infR}"`;
  if (adornos.runic) out += ' data-runic="1"';
  return out;
}

/** Aplica (o limpia) los atributos de adornos de cabecera sobre un elemento existente. */
export function aplicarAdornosArte(el: HTMLElement | null | undefined, adornos?: AdornosArte | null): void {
  if (!el) return;
  if (adornos?.infL) el.dataset.infL = adornos.infL; else delete el.dataset.infL;
  if (adornos?.infR) el.dataset.infR = adornos.infR; else delete el.dataset.infR;
  if (adornos?.runic) el.dataset.runic = '1'; else delete el.dataset.runic;
}

/** Pone los marcos, separadores y símbolos de influencia como variables CSS y activa `.arte-item` en `<html>`. */
export function aplicarArteRarezas(): void {
  const root = document.documentElement;
  for (const r of RAREZAS_ARTE) {
    root.style.setProperty(`--hdr-${r}-l`, `url("${urlArte(`itemsheader${r}left`)}")`);
    root.style.setProperty(`--hdr-${r}-m`, `url("${urlArte(`itemsheader${r}middle`)}")`);
    root.style.setProperty(`--hdr-${r}-r`, `url("${urlArte(`itemsheader${r}right`)}")`);
    root.style.setProperty(`--sep-${r}`, `url("${urlArte(`itemsseparator${r}`)}")`);
  }
  for (const r of RAREZAS_RUNICAS) {
    root.style.setProperty(`--hdr-runic-${r}-l`, `url("${urlArte(`runicitemsheader${r}left`)}")`);
    root.style.setProperty(`--hdr-runic-${r}-m`, `url("${urlArte(`runicitemsheader${r}middle`)}")`);
    root.style.setProperty(`--hdr-runic-${r}-r`, `url("${urlArte(`runicitemsheader${r}right`)}")`);
  }
  for (const [clave, img] of Object.entries(INFLUENCIAS_ARTE)) {
    const url = urlArte(img);
    if (url) root.style.setProperty(`--inf-${clave}`, `url("${url}")`);
  }
  const abyssBg = urlArte('hovermodbgabyss');
  if (abyssBg) root.style.setProperty('--mod-bg-abyss', `url("${abyssBg}")`);
  for (const [varCss, img] of [
    ['--gem-hdr-bg', 'gemhovertitle'],
    ['--gem-hdr-unique-bg', 'gemhovertitleunique'],
    ['--gem-icon-frame', 'skillpanelskilliconframe'],
    ['--gem-art-bg', 'gemhoverimageempty'],
    ['--gem-mod-bg', 'gemhovermodbg'],
  ] as const) {
    const url = urlArte(img);
    if (url) root.style.setProperty(varCss, `url("${url}")`);
  }
  for (const tipo of ['normal', 'notable', 'keystone', 'ascendancy', 'jewel', 'oraclenormal', 'oraclenotable', 'oraclekeystone'] as const) {
    for (const lado of ['left', 'middle', 'right'] as const) {
      const url = urlArte(`${tipo}passiveheader${lado}`);
      if (url) root.style.setProperty(`--pas-${tipo}-${lado[0]}`, `url("${url}")`);
    }
  }
  root.classList.add('arte-item');
}

/** Devuelve la clase base de PoE2 a partir del nombre de una ascendencia o de la propia clase base. */
export function claseDeAscendencia(nombre: string): ClasePoe2 | null {
  const normalizado = nombre.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalizado) return null;
  if (normalizado in ASCENDENCIA_A_CLASE) return ASCENDENCIA_A_CLASE[normalizado];
  if (CLASES_BASE.has(normalizado)) return normalizado as ClasePoe2;
  return null;
}
