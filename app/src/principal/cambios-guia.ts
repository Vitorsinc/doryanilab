// Lo que gana o pierde la build con cada cambio que pide la guía, calculado por PoB2 (`cambioGuia` en trabajador.lua).
import { type ComparacionPieza, type ComparacionSkill, type Gema, type Pasiva, SEPARADOR_MIO } from '../comparar-guia';
import { LOCAL, tx } from '../i18n';
import { type LineaMejora, resumirMejora, type Stats } from '../mejora';
import { simboloVeredictoOverlay } from '../overlay-ui';

/** Un cambio, tal como lo entiende `cambioGuia`. */
export type CambioGuia =
  | { poner?: string[]; quitar?: string[]; mover?: string[]; set: number }
  | { grupo?: number; skill: string; poner_gemas: string[]; quitar_gemas: string[] }
  | { hueco: string; unico: string }
  | { hueco: string; base: string; mods: string[]; faltan: string[]; quitar: string[] };

/** Vacío si PoB2 no lo sabe calcular. */
export interface ResultadoCambio {
  base?: Stats;
  despues?: Stats;
  /** Con la que se calcula el DPS, si con ese set de armas no es la principal. */
  habilidad?: string;
  /** DPS de la propia skill que se cambia, cuando a la principal no le afecta. Sin `antes`, es una skill nueva. */
  propio?: { antes?: number; despues: number };
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nombres = (g: readonly Pick<Gema, 'nombre'>[]): string[] => g.map((x) => x.nombre);

export const cambioPasivas = (p: readonly Pasiva[], accion: 'poner' | 'quitar' | 'mover' = 'poner'): CambioGuia => ({ [accion]: p.map((x) => x.id), set: p.at(-1)?.set ?? 0 });

/** Todos los supports de una skill; con `solo`, un cambio suelto de los suyos. */
export function cambioSkill(s: ComparacionSkill, solo?: { de?: Pick<Gema, 'nombre'>; a?: Pick<Gema, 'nombre'> }): CambioGuia {
  const [quitar, poner] = solo
    ? [solo.de ? [solo.de] : [], solo.a ? [solo.a] : []]
    : [[...s.sobran, ...s.cambian.map((c) => c.mio)], [...s.faltan, ...s.cambian.map((c) => c.guia)]];
  return { ...(s.grupo ? { grupo: s.grupo } : {}), skill: s.nombre, poner_gemas: nombres(poner), quitar_gemas: nombres(quitar) };
}

/** Null si no hay nada que calcular: ya se lleva, es un frasco o un talismán (PoB2 no los da por usados) o faltan datos. */
export function cambioPieza(p: ComparacionPieza): CambioGuia | null {
  if (/^(Flask|Charm)/.test(p.hueco)) return null;
  const hueco = p.puesta?.hueco ?? p.hueco;
  if (p.unico) return p.tengo ? null : { hueco, unico: p.unico };
  const base = p.base ?? p.puesta?.base;
  const faltan = p.mods.filter((m) => m.estado !== 'igual');
  if (!base || !faltan.length) return null;
  return { hueco, base, mods: p.mods.map((m) => m.texto), faltan: faltan.map((m) => m.texto), quitar: faltan.flatMap((m) => m.mio?.split(SEPARADOR_MIO) ?? []) };
}

/** Hueco donde saldrá el resultado de un cambio. `nota`: qué se está contando, al pasar el ratón. */
export const huecoCambio = (c: CambioGuia | null, nota = ''): string => (c ? ` <span class="guia-delta" data-guia-cambio="${esc(JSON.stringify(c))}" data-guia-nota="${esc(nota)}"></span>` : '');

const TONOS: Record<string, string> = { mejora: 'tag-good', empeora: 'tag-bad', mixto: 'tag-warn', igual: 'tag-igual' };
const entero = (n: number): string => Math.round(n).toLocaleString(LOCAL);
const conSigno = (n: number): string => n.toLocaleString(LOCAL, { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'always' }).replace('-', '−');

function lineaHtml(l: LineaMejora): string {
  const cambio = l.porcentaje === undefined ? `${l.delta > 0 ? '+' : '−'}${entero(Math.abs(l.delta))}` : `${conSigno(l.porcentaje)} %`;
  return `<span class="${l.sentido === 'mejor' ? 'is-sube' : 'is-baja'}">${esc(l.etiqueta)} ${cambio}</span>`;
}

/** El símbolo del resultado con el DPS y el EHP, los que cambien. Vacío si no se ha podido calcular. */
export function resultadoHtml(r: ResultadoCambio | undefined, cambio: CambioGuia, nota = ''): string {
  if (!r?.base || !r.despues) return '';
  const { propio } = r;
  const skill = 'skill' in cambio ? cambio.skill : '';
  let [base, despues, habilidad] = [r.base, r.despues, r.habilidad];
  if (propio?.antes !== undefined) {
    const con = (s: Stats, dps: number): Stats => ({ ...s, FullDPS: 0, TotalDPS: 0, CombinedDPS: dps });
    [base, despues, habilidad] = [con(base, propio.antes), con(despues, propio.despues), skill];
  }
  const [{ lineas: todas }] = resumirMejora({ item: '', build: {} as never, base, huecos: [{ hueco: '', despues, habilidad }] });
  // Por debajo de una décima saldría «+0,0 %».
  const lineas = todas.filter((l) => (l.clave === 'DPS' || l.clave === 'TotalEHP') && (l.porcentaje === undefined || Math.abs(l.porcentaje) >= 0.05));
  const veredicto = !lineas.length ? 'igual' : lineas.every((l) => l.delta > 0) ? 'mejora' : lineas.every((l) => l.delta < 0) ? 'empeora' : 'mixto';
  const nueva = propio && propio.antes === undefined ? tx`${skill} hace ${entero(propio.despues)} de DPS` : '';
  const detalle = [nota, ...lineas.map((l) => `${l.etiqueta}: ${entero(l.antes)} → ${entero(l.despues)}`), lineas.length || nueva ? '' : tx('No cambia ni el DPS ni el EHP que calcula PoB2')].filter(Boolean).join('\n');
  const simbolo = nueva && !lineas.length ? '' : `<span class="tag ${TONOS[veredicto]} is-sym">${simboloVeredictoOverlay(veredicto)}</span>`;
  return `<span title="${esc(detalle)}">${simbolo}${lineas.map(lineaHtml).join('')}${nueva ? `<span>${esc(nueva)}</span>` : ''}</span>`;
}

const TANDA = 12;

/**
 * Rellena los huecos de `raiz` con lo que calcule PoB2. Va por tandas para no tener PoB2 ocupado mientras se mira un item.
 * `vigente` deja de serlo cuando la vista se ha vuelto a pintar.
 */
export async function rellenarCambios(raiz: HTMLElement, calcular: (c: CambioGuia[]) => Promise<ResultadoCambio[]>, vigente: () => boolean): Promise<void> {
  const huecos = new Map<string, HTMLElement[]>();
  for (const el of raiz.querySelectorAll<HTMLElement>('[data-guia-cambio]')) {
    const clave = el.dataset.guiaCambio!;
    huecos.set(clave, [...(huecos.get(clave) ?? []), el]);
  }
  const claves = [...huecos.keys()];
  for (let i = 0; i < claves.length && vigente(); i += TANDA) {
    const tanda = claves.slice(i, i + TANDA);
    const cambios = tanda.map((c) => JSON.parse(c) as CambioGuia);
    let resultados: ResultadoCambio[];
    try {
      resultados = await calcular(cambios);
    } catch {
      return; // la comparación sirve igual sin las cifras
    }
    if (!vigente()) return;
    tanda.forEach((clave, j) => huecos.get(clave)!.forEach((el) => { el.innerHTML = resultadoHtml(resultados[j], cambios[j], el.dataset.guiaNota); }));
  }
}
