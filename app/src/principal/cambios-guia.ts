// Lo que gana o pierde la build con cada cambio que pide la guía, calculado por PoB2 (`cambioGuia` en trabajador.lua).
import { type ComparacionPieza, type ComparacionSkill, type Gema, type FichaItem, type Pasiva } from '../comparar-guia';
import { LOCAL, tx } from '../i18n';
import { type LineaMejora, marcasContraItem, resumirMejora, type Stats } from '../mejora';
import { simboloVeredictoOverlay } from '../overlay-ui';

/** Un cambio, tal como lo entiende `cambioGuia`. */
export type CambioGuia =
  | { poner?: string[]; quitar?: string[]; mover?: string[]; set: number }
  | { grupo?: number; skill: string; poner_gemas: string[]; quitar_gemas: string[] }
  | { hueco: string; raw: string }
  | { hueco: string; unico: string }
  | { hueco: string; base: string; mods: string[] };

/** Vacío si PoB2 no lo sabe calcular. */
export interface ResultadoCambio {
  base?: Stats;
  despues?: Stats;
  /** Con la que se calcula el DPS, si con ese set de armas no es la principal. */
  habilidad?: string;
  /** La pieza que se ha puesto, si el cambio es de equipo. */
  pieza?: FichaItem;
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

/** Null si ya se lleva o no se sabe qué pieza es. */
export function cambioPieza(p: ComparacionPieza): CambioGuia | null {
  const hueco = p.puesta?.hueco ?? p.hueco;
  if (p.raw) return { hueco, raw: p.raw };
  if (p.unico) return p.tengo ? null : { hueco, unico: p.unico };
  return p.base && p.mods.length ? { hueco, base: p.base, mods: p.mods.map((m) => m.texto) } : null;
}

/** La diferencia de cada mod de la guía con el de la pieza que se lleva, como en Upgrade. `ficha`: la montada por PoB2, para contar también runas e implícitos. */
export function marcasPieza(p: ComparacionPieza, ficha?: FichaItem): string[] {
  const todos = Array.isArray(p.puesta?.mods) ? p.puesta.mods : [];
  const n = ficha?.implicitos ?? 0;
  if (Array.isArray(ficha?.mods) && ficha.mods.length - n === p.mods.length) return marcasContraItem(ficha.mods, todos, n, p.puesta?.implicitos).slice(n);
  const mios = todos.slice(p.puesta?.implicitos ?? 0);
  return marcasContraItem(p.mods.map((m) => m.texto), mios, 0, 0);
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
  const base2 = 'base' in cambio && r.pieza?.base !== cambio.base ? r.pieza?.base : '';
  const detalle = [nota, base2 ? tx`Calculado con la base ${base2}` : '', ...lineas.map((l) => `${l.etiqueta}: ${entero(l.antes)} → ${entero(l.despues)}`), lineas.length || nueva ? '' : tx('No cambia ni el DPS ni el EHP que calcula PoB2')].filter(Boolean).join('\n');
  const simbolo = nueva && !lineas.length ? '' : `<span class="tag ${TONOS[veredicto]} is-sym">${simboloVeredictoOverlay(veredicto)}</span>`;
  return `<span title="${esc(detalle)}">${simbolo}${lineas.map(lineaHtml).join('')}${nueva ? `<span>${esc(nueva)}</span>` : ''}</span>`;
}

const TANDA = 12;

/**
 * Rellena los huecos de `raiz` con lo que calcule PoB2. Va por tandas para no tener PoB2 ocupado mientras se mira un item.
 * `alPoner` se llama con cada hueco relleno. `vigente` deja de serlo cuando la vista se ha vuelto a pintar.
 */
export async function rellenarCambios(
  raiz: HTMLElement, calcular: (c: CambioGuia[]) => Promise<ResultadoCambio[]>, vigente: () => boolean, alPoner?: (el: HTMLElement, r: ResultadoCambio) => void,
): Promise<void> {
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
    tanda.forEach((clave, j) => huecos.get(clave)!.forEach((el) => { 
      el.innerHTML = resultadoHtml(resultados[j], cambios[j], el.dataset.guiaNota);
      if (resultados[j]) alPoner?.(el, resultados[j]);
    }));
  }
}
