// Vista «Guía»: la build de PoB2 frente a una de las que hay en el planificador del juego.
import './guia-vista.css';
import {
  agruparPasivas, type ComparacionGuia, compararGuia, type ComparacionPieza, type ComparacionSkill, type FichaItem, type Gema, type Pasiva,
  type RespuestaGuia, type Siguiente,
} from '../comparar-guia';
import { adornosDeArte, attrsAdornosArte, rarezaDeArte } from '../arte';
import { tx } from '../i18n';
import { iconoBase } from '../iconos-bases';
import { iconoGema, iconoPasiva } from '../iconos-gemas';
import { traducirHueco } from '../mejora';
import { pareceCodigo } from '../pob-codigo';
import { crearMapaArbol, type NodoMapa } from './arbol-guia';
import { type CambioGuia, cambioPasivas, cambioPieza, cambioSkill, huecoCambio, marcasPieza, rellenarCambios, type ResultadoCambio } from './cambios-guia';
import { frenteAEquipadoHtml } from '../equipado';
import { esPropiedadTradeGuia } from '../trade-guia';
import type { TipoMod } from '../mods-tipo';
import type { LineaPropiedad } from '../propiedades';
import { ICO_BALANZA } from '../ico-balanza';
import { crearFicha, fichaGemaHtml, fichaPiezaHtml } from './fichas-guia';

/** Una build del planificador del juego o una guía (`.build` o personaje PoB2 `.xml`) importada en DoryaniLab (guias.rs). */
export interface Guia {
  archivo: string;
  nombre: string;
  autor?: string | null;
  importada?: boolean;
  tipo?: 'planner' | 'pob';
  subtitulo?: string | null;
  mtime?: number;
}

export interface OpcionesGuia {
  /** La build activa; `deCodigo` si se cargó pegando un código, que para ponerse al día necesita otro. */
  build: () => { nombre: string; deCodigo: boolean } | null;
  /** Vuelve a leer la build de PoB2, o la cambia por la de un código nuevo. Devuelven qué ha pasado. */
  releer: () => Promise<string>;
  pegarCodigo: (codigo: string) => Promise<string>;
  /** Guías del planificador; null si no hay PoB2 o build con la que comparar. */
  guias: () => Promise<Guia[] | null>;
  comparar: (archivo: string) => Promise<RespuestaGuia>;
  /** Lo que gana o pierde la build con cada cambio. */
  calcular: (cambios: CambioGuia[]) => Promise<ResultadoCambio[]>;
  /** Abre en la web del trade la búsqueda de una pieza. */
  buscarEnTrade: (pieza: ComparacionPieza) => Promise<void>;
  /** Icono de poe.ninja de un único o de una gema, si está cargado. */
  icono: (nombre: string, rareza: 'Unique' | 'Gem') => string | undefined;
}

const CLAVE = 'onmypath.guia';
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const textoSet = (set: number): string => (set ? tx`set ${set}` : tx('todos los sets'));
const MENORES: readonly Pasiva['tipo'][] = ['normal', 'atributo'];

const img = (url: string | undefined, clase = ''): string => `<span class="guia-ico ${clase}">${url ? `<img src="${esc(url)}" alt="" loading="lazy" draggable="false">` : ''}</span>`;
const puntos = (n: number): string => (n === 1 ? tx('1 punto') : tx`${n} puntos`);
const SOBRE_MAPA = (ids: readonly string[]): string => `data-guia-ids="${esc(ids.join(' '))}"`;

/** Un renglón por pasiva importante y las pequeñas juntas en uno solo, que son muchas y se llaman igual. */
function pasivasHtml(pasivas: readonly Pasiva[], accion: 'poner' | 'quitar'): string {
  const grupos = agruparPasivas(pasivas);
  const suyas = (p: Pasiva) => pasivas.filter((x) => x.nombre === p.nombre && x.tipo === p.tipo && x.set === p.set);
  const ids = (p: Pasiva) => SOBRE_MAPA(suyas(p).map((x) => x.id));
  // Un hueco de joya no dice nada sin la joya, ni un atributo sin elegir cuál.
  const cambio = (p: Pasiva) => (p.tipo === 'joya' || p.tipo === 'atributo' ? '' : huecoCambio(cambioPasivas(suyas(p), accion), accion === 'quitar' ? tx('Si la quitas') : tx('Solo esta pasiva, sin las del camino')));
  const ayuda = (p: Pasiva) => esc([p.stats, p.nota].filter(Boolean).join('\n'));
  const set = (p: Pasiva) => (p.set ? ` <span class="guia-set">${esc(textoSet(p.set))}</span>` : '');
  const veces = (n: number) => (n > 1 ? ` ×${n}` : '');
  const grandes = grupos.filter((p) => !MENORES.includes(p.tipo));
  const menores = grupos.filter((p) => MENORES.includes(p.tipo));
  return grandes.map((p) => `<li class="guia-${p.tipo}"><button type="button" class="guia-ir" ${ids(p)} title="${ayuda(p)}">${img(iconoPasiva(p.icono), 'is-redondo')}<span>${esc(p.nombre)}${veces(p.n)}${set(p)}</span></button>${cambio(p)}</li>`).join('')
    + (menores.length ? `<li class="guia-menores">${menores.map((p) => `<button type="button" class="guia-ir is-texto" ${ids(p)} title="${ayuda(p)}">${esc(p.nombre)}${veces(p.n)}${set(p)}</button>${cambio(p)}`).join(' · ')}</li>` : '');
}

function bloque(clave: string, titulo: string, n: number, cuerpo: string): string {
  return n ? `<details class="guia-bloque" data-guia-plegado="${clave}"><summary>${esc(titulo)} <strong>${n}</strong></summary><ul>${cuerpo}</ul></details>` : '';
}

const cuenta = (iguales: number, total: number): string => (total
  ? `<span class="guia-cuenta${iguales === total ? ' is-todo' : ''}" title="${tx`Coinciden ${iguales} de ${total}`}">${iguales} / ${total}</span>` : '');

export function pasivasListas(c: ComparacionGuia): string {
  const { total, iguales, faltan, sobran, otroSet, masAdelante } = c.pasivas;
  return `<h3>${tx`Pasivas`}${cuenta(iguales, total)}</h3>
    ${bloque('p-faltan', tx('Te faltan'), faltan.length, pasivasHtml(faltan, 'poner'))}
    ${bloque('p-set', tx('En otro set de armas'), otroSet.length, otroSet.map(({ pasiva, mio }) =>
    `<li><button type="button" class="guia-ir" ${SOBRE_MAPA([pasiva.id])} title="${esc(pasiva.stats)}">${img(iconoPasiva(pasiva.icono), 'is-redondo')}<span>${esc(pasiva.nombre)} <span class="guia-set">${esc(textoSet(mio))} → ${esc(textoSet(pasiva.set))}</span></span></button>${huecoCambio(cambioPasivas([pasiva], 'mover'), tx('Si la cambias de set'))}</li>`).join(''))}
    ${bloque('p-sobran', tx('Te sobran'), sobran.length, pasivasHtml(sobran, 'quitar'))}
    ${masAdelante ? `<p class="guia-nota">${tx`${masAdelante} más, a niveles superiores al tuyo (${c.nivel})`}</p>` : ''}`;
}

type Icono = OpcionesGuia['icono'];
const urlGema = (nombre: string, icono: Icono): string | undefined => iconoGema(nombre) ?? icono(nombre, 'Gem');
/** Botón que abre la ficha de una gema o, por su posición en `equipo`, de una pieza. */
const verGema = (nombre: string, dentro: string, clase = ''): string => `<button type="button" class="guia-ver ${clase}" data-guia-gema="${esc(nombre)}" aria-haspopup="dialog">${dentro}</button>`;
const verPieza = (i: number, dentro: string, clase = ''): string => `<button type="button" class="guia-ver ${clase}" data-guia-pieza="${i}" aria-haspopup="dialog">${dentro}</button>`;
const gemaHtml = (g: Pick<Gema, 'nombre'>, icono: Icono): string => verGema(g.nombre, `${img(urlGema(g.nombre, icono))}<span>${esc(g.nombre)}</span>`);

/** Lo que hay que hacer con los supports: primero los cambios, juntando los que sobran con los que faltan. */
export function supportsHtml(s: ComparacionSkill, icono: Icono): string {
  const pares = Math.min(s.faltan.length, s.sobran.length);
  const cambios = [...s.cambian.map(({ mio, guia }) => [mio, guia]), ...s.faltan.slice(0, pares).map((g, i) => [s.sobran[i], g])];
  // Cada support por separado, si la skill ya se tiene y hay más de uno que cambiar: si no, ya lo dice la skill.
  const varios = s.grupo && cambios.length + Math.abs(s.faltan.length - s.sobran.length) > 1;
  const suelto = (de?: Pick<Gema, 'nombre'>, a?: Pick<Gema, 'nombre'>) => (varios ? huecoCambio(cambioSkill(s, { de, a }), tx('Solo este support')) : '');
  return [
    ...cambios.map(([de, a]) => `<li>${gemaHtml(de, icono)}<span class="guia-flecha">→</span>${gemaHtml(a, icono)}${suelto(de, a)}</li>`),
    ...s.faltan.slice(pares).map((g) => `<li><span class="guia-mas">+</span>${gemaHtml(g, icono)}${suelto(undefined, g)}</li>`),
    ...s.sobran.slice(pares).map((g) => `<li><span class="guia-menos">−</span>${gemaHtml(g, icono)}${suelto(g)}</li>`),
  ].join('');
}

export const deltaSkill = (s: ComparacionSkill): string => (s.estado === 'falta' || s.estado === 'distinta' ? huecoCambio(cambioSkill(s), tx('Con todos los supports de la guía')) : '');
export const deltaPieza = (p: ComparacionPieza): string => huecoCambio(
  cambioPieza(p),
  p.raw
    ? tx('Con la pieza exacta del personaje de la guía, frente a lo que llevas')
    : p.unico
      ? tx('Con rolls medios, frente a lo que llevas')
      : tx('Una pieza con los mods que pone la guía y tus runas, frente a lo que llevas'),
);

export const ETIQUETA_SKILL: Record<ComparacionSkill['estado'], string> = { falta: tx('te falta'), distinta: tx('otras supports'), igual: tx('igual'), sobra: tx('te sobra') };

function skillsHtml(c: ComparacionGuia, icono: Icono): string {
  const deGuia = c.skills.filter((s) => s.estado !== 'sobra');
  if (!deGuia.length) return '';
  const tarjetas = c.skills.map((s) => {
    const cambios = supportsHtml(s, icono);
    return `<li class="guia-tarjeta is-${s.estado}"${s.nota ? ` title="${esc(s.nota)}"` : ''}><div class="guia-cab">${verGema(s.nombre, `${img(urlGema(s.nombre, icono), 'is-grande')}<strong>${esc(s.nombre)}</strong>`)}<span class="guia-estado">${ETIQUETA_SKILL[s.estado]}</span></div>${deltaSkill(s)}${cambios ? `<ul class="guia-supports">${cambios}</ul>` : ''}</li>`;
  }).join('');
  return seccion('skills', 'Skills', deGuia.filter((s) => s.estado === 'igual').length, deGuia.length, tarjetas);
}

const LO_TIENES = `<span class="guia-marca v-mejora" title="${tx('Lo tienes')}" aria-label="${tx('Lo tienes')}">✓</span>`;

/** Una pieza de la guía frente a la que se lleva, como en Upgrade: lo que sube, lo que baja y lo que se pierde. `ficha`: la montada por PoB2; sin ella, solo los mods. */
export function frentePiezaHtml(
  p: ComparacionPieza,
  ficha?: FichaItem,
  seleccionable = false,
  desmarcadas?: ReadonlySet<string>,
): string {
  const mia = p.puesta;
  const props = (f?: FichaItem): LineaPropiedad[] => (Array.isArray(f?.propiedades) ? f.propiedades : []).map((l) => ({ ...l, tipo: 'normal' }));
  const lista = (m?: string[]) => (Array.isArray(m) ? m : []);
  const de = ficha ? 0 : mia?.implicitos ?? 0;
  return frenteAEquipadoHtml(
    props(ficha),
    ficha ? lista(ficha.mods) : p.mods.map((m) => m.texto),
    ficha?.implicitos ?? 0,
    {
      hueco: traducirHueco(mia?.hueco ?? p.hueco), actual: mia && (mia.nombre ?? mia.base),
      modsActual: lista(mia?.mods).slice(de), nImplicitosActual: ficha ? mia?.implicitos : 0, propsActual: ficha ? props(mia) : [],
    },
    lista(ficha?.tipos) as TipoMod[],
    seleccionable
      ? { esPropSeleccionable: esPropiedadTradeGuia, desmarcadas, perdidosCerrados: true }
      : { perdidosCerrados: true },
  );
}

function botonTrade(p: ComparacionPieza, i: number): string {
  if (!p.unico && !p.base) return '';
  const ayuda = tx`Buscar ${esc(p.unico ?? traducirHueco(p.hueco))} en el trade`;
  return `<button type="button" class="trade-whisper-btn btn-trade" data-guia-trade="${i}" title="${ayuda}" aria-label="${ayuda}">${ICO_BALANZA}</button>`;
}

function botonCraft(p: ComparacionPieza, i: number): string {
  if (p.unico || (!p.base && !p.fichaGuia?.base)) return '';
  const ayuda = tx('Craftear uno igual');
  return `<button type="button" class="trade-whisper-btn btn-craft" data-guia-craft="${i}" title="${ayuda}" aria-label="${ayuda}">⚒</button>`;
}

function botonParecidas(p: ComparacionPieza, i: number): string {
  if (p.unico || (!p.base && !p.fichaGuia?.base)) return '';
  const ayuda = tx('Buscar parecidas');
  return `<button type="button" class="trade-whisper-btn btn-trade btn-parecidas" data-guia-parecidas="${i}" title="${ayuda}" aria-label="${ayuda}">≈</button>`;
}

function rarezaCssGuia(p: ComparacionPieza, ficha?: FichaItem): { arte: string; cls: string; etiqueta: string } {
  const r = (p.unico ? 'UNIQUE' : (ficha?.rareza ?? 'RARE')).toUpperCase();
  if (r === 'RELIC') return { arte: rarezaDeArte('foil'), cls: 'unique', etiqueta: tx('Único') };
  if (r === 'UNIQUE') return { arte: rarezaDeArte('unique'), cls: 'unique', etiqueta: tx('Único') };
  if (r === 'MAGIC') return { arte: rarezaDeArte('magic'), cls: 'magic', etiqueta: tx('Mágico') };
  if (r === 'NORMAL') return { arte: rarezaDeArte('normal'), cls: 'normal', etiqueta: 'Normal' };
  return { arte: rarezaDeArte('rare'), cls: 'rare', etiqueta: tx('Raro') };
}

function piezaHtml(
  p: ComparacionPieza,
  i: number,
  _icono: Icono,
  desmarcadas?: ReadonlySet<string>,
  fichaUnico?: FichaItem,
): string {
  const mia = p.puesta;
  const fichaRef = p.fichaGuia ?? fichaUnico;
  const { arte, cls: rarityCls, etiqueta: rarezaTxt } = rarezaCssGuia(p, fichaRef);
  const adornos = attrsAdornosArte(adornosDeArte(fichaRef ? { base: fichaRef.base, tipos: fichaRef.tipos } : undefined));
  const titulo = p.unico ?? fichaRef?.nombre ?? p.base ?? traducirHueco(p.hueco);
  const baseCruda = fichaRef?.base ?? p.base ?? '';
  const base = baseCruda && baseCruda !== titulo ? baseCruda : '';
  const marca = p.unico && p.tengo ? LO_TIENES : '';
  const notas = p.notas.map((n) => `<li class="guia-texto">${esc(n)}</li>`).join('');
  const llevas = p.unico && p.tengo && !p.fichaGuia ? '' : `<div class="guia-llevas">${mia ? tx`Llevas: ${mia.nombre ?? mia.base ?? ''}` : tx`No llevas nada`}</div>`;
  const subPartes = [
    rarezaTxt,
    traducirHueco(p.hueco),
    fichaRef?.requisitos ? tx`Requiere ${fichaRef.requisitos}` : '',
    fichaRef?.corrupto ? tx('Corrupto') : '',
  ].filter(Boolean);
  const seleccionable = Boolean(p.unico || p.base);
  const frente = p.fichaGuia
    ? frentePiezaHtml(p, p.fichaGuia, seleccionable, desmarcadas)
    : (p.unico ? '' : frentePiezaHtml(p, undefined, seleccionable, desmarcadas));
  return `<li class="item-card guia-pieza-card" data-arte="${arte}"${adornos} data-guia-card="${i}">
    <div class="upg-rotulo">
      ${marca}
      <button type="button" class="guia-ver guia-rotulo-btn" data-guia-pieza="${i}" aria-haspopup="dialog">${esc(traducirHueco(p.hueco))}</button>
      ${botonCraft(p, i)}
      ${botonTrade(p, i)}
      ${botonParecidas(p, i)}
    </div>
    <div class="item-header rarity-${rarityCls} guia-ver guia-header-click" data-guia-pieza="${i}" aria-haspopup="dialog">
      <h2 class="item-name">${esc(titulo)}</h2>
      ${base ? `<div class="item-base">${esc(base)}</div>` : ''}
    </div>
    <div class="item-header-sub">${subPartes.map(esc).join(' <span class="cab-sub-sep">·</span> ')}</div>
    <div class="ficha-cuerpo">
      <div class="guia-pieza-delta">${deltaPieza(p)}</div>
      <div data-guia-frente>${frente}</div>
      ${notas ? `<ul class="guia-pieza-notas">${notas}</ul>` : ''}
      ${llevas}
      <div data-guia-parecidas-res></div>
    </div>
  </li>`;
}

export function equipoGuiaHtml(
  c: ComparacionGuia,
  icono: Icono,
  desmarcadasPorPieza?: ReadonlyMap<number, ReadonlySet<string>>,
  fichasUnicos?: Record<string, FichaItem>,
): string {
  if (!c.equipo.length) return '';
  const unicos = c.equipo.filter((p) => p.unico);
  const mods = c.equipo.flatMap((p) => p.mods);
  const iguales = unicos.filter((p) => p.tengo).length + mods.filter((m) => m.estado === 'igual').length;
  return seccion(
    'equipo',
    tx('Equipo'),
    iguales,
    unicos.length + mods.length,
    c.equipo.map((p, i) => piezaHtml(p, i, icono, desmarcadasPorPieza?.get(i), p.unico ? fichasUnicos?.[p.unico] : undefined)).join(''),
    'is-equipo',
  );
}

const equipoHtml = equipoGuiaHtml;

function seccion(clave: string, titulo: string, iguales: number, total: number, tarjetas: string, claseLista = ''): string {
  return `<details class="panel guia-seccion" data-guia-plegado="${clave}"><summary>${esc(titulo)}${cuenta(iguales, total)}</summary><ul class="guia-tarjetas${claseLista ? ` ${claseLista}` : ''}">${tarjetas}</ul></details>`;
}

function siguienteHtml(s: Siguiente, icono: Icono, equipo: readonly ComparacionPieza[]): string {
  if (s.tipo === 'skill') {
    const cambios = supportsHtml(s.skill, icono);
    return `<li>${verGema(s.skill.nombre, img(urlGema(s.skill.nombre, icono), 'is-grande'))}<div>${verGema(s.skill.nombre, `<strong>${esc(s.skill.nombre)}</strong>`)} ${s.skill.estado === 'falta' ? tx`Añade esta skill` : tx`Cambia sus supports`}${deltaSkill(s.skill)}${cambios ? `<ul class="guia-supports">${cambios}</ul>` : ''}</div></li>`;
  }
  if (s.tipo === 'pasiva') {
    const { pasiva, camino } = s.paso;
    return `<li>${img(iconoPasiva(pasiva.icono), 'is-grande is-redondo')}<div><button type="button" class="guia-ir" ${SOBRE_MAPA(camino.map((p) => p.id))} title="${esc(tx('Ver en el árbol'))}"><strong>${esc(pasiva.nombre)}</strong></button> ${pasiva.tipo === 'ascendencia' ? tx`${puntos(camino.length)} de ascendencia` : esc(puntos(camino.length))}${pasiva.set ? ` · ${esc(textoSet(pasiva.set))}` : ''}${pasiva.tipo === 'joya' ? '' : huecoCambio(cambioPasivas(camino), tx('Con todas las del camino'))}<div class="guia-stats">${esc(pasiva.stats).replace(/\n/g, '<br>')}</div></div></li>`;
  }
  const p = s.pieza;
  const marcas = marcasPieza(p);
  const faltan = p.mods.flatMap((m, j) => (m.estado === 'igual' ? [] : [`<li>${esc(m.texto)}<span data-guia-marca="${j}">${marcas[j]}</span></li>`]));
  const url = (p.unico && icono(p.unico, 'Unique')) || iconoBase(p.base) || iconoBase(p.puesta?.base, p.puesta?.nombre);
  const i = equipo.indexOf(p);
  return `<li>${verPieza(i, img(url, 'is-grande'))}<div>${verPieza(i, `<strong${p.unico ? ' class="guia-unico"' : ''}>${esc(p.unico ?? traducirHueco(p.hueco))}</strong>`)} ${p.unico
    ? tx`Consíguelo para ${traducirHueco(p.hueco)}` : tx`Busca una con estos mods`}${deltaPieza(p)}${faltan.length ? `<ul>${faltan.join('')}</ul>` : ''}</div></li>`;
}

export function siguientesHtml(c: ComparacionGuia, icono: Icono = () => undefined, principal = ''): string {
  const avisos = [
    c.otraAscendencia ? tx('Esta guía es de otra ascendencia.') : '',
    c.desconocidas ? tx`PoB2 no reconoce ${c.desconocidas} pasivas o gemas de esta guía: puede que haya que actualizarlo.` : '',
  ].filter(Boolean).map((a) => `<p class="guia-nota">${esc(a)}</p>`).join('');
  return `${avisos}<section class="panel guia-ahora"><h3>${tx`Qué hacer ahora`}</h3>${c.siguiente.length
    ? `<ul>${c.siguiente.map((s) => siguienteHtml(s, icono, c.equipo)).join('')}</ul>${principal ? `<p class="guia-nota">${tx`Cada cambio se calcula por separado sobre tu build. El DPS es el de ${esc(principal)}, si no pone otra skill.`}</p>` : ''}` : `<p class="guia-nota">${tx`Tu build ya sigue esta guía.`}</p>`}</section>`;
}

export function comparacionGuiaHtml(c: ComparacionGuia, icono: Icono = () => undefined): string {
  return skillsHtml(c, icono) + equipoHtml(c, icono);
}

/** Las pasivas de la build y las que faltan, con su estado, para el mapa. */
export function nodosMapa(r: RespuestaGuia, c: ComparacionGuia): NodoMapa[] {
  const sobran = new Set(c.pasivas.sobran.map((p) => p.id));
  const otroSet = new Set(c.pasivas.otroSet.map((o) => o.pasiva.id));
  const mias = Array.isArray(r.mia.pasivas) ? r.mia.pasivas : [];
  const nodo = (p: Pasiva, estado: NodoMapa['estado']): NodoMapa[] => (p.nodo === undefined ? [] : [{ ...p, nodo: p.nodo, estado }]);
  return [
    ...mias.flatMap((p) => nodo(p, sobran.has(p.id) ? 'sobra' : otroSet.has(p.id) ? 'set' : 'igual')),
    ...c.pasivas.faltan.flatMap((p) => nodo(p, 'falta')),
  ];
}

const ESTADO_NODO: Record<NodoMapa['estado'], string> = { igual: tx('La tienes'), falta: tx('Te falta'), sobra: tx('Te sobra'), set: tx('En otro set de armas') };

export function crearGuia(raiz: HTMLElement, op: OpcionesGuia) {
  let guias: Guia[] = [];
  let elegida = '';
  let seq = 0;
  let seqLista = 0;
  try {
    elegida = localStorage.getItem(CLAVE) ?? '';
  } catch {
    /* sin almacenamiento */
  }
  raiz.innerHTML = `<div class="guia-barra" data-guia="barra" hidden>
      <select data-guia="lista" aria-label="${tx`Guía del planificador del juego`}" title="${tx`Builds de tu planificador del juego`}"></select>
      <span class="guia-autor" data-guia="autor"></span>
      <span class="guia-mia"><span data-guia="mia"></span> <button type="button" data-guia="actualizar"><span aria-hidden="true">↻</span> ${tx`Actualizar build`}</button></span>
      <form class="guia-codigo" data-guia="codigo" hidden>
        <label>${tx`Código nuevo de poe.ninja, PoB2 o enlace pobb.in/pastebin`} <input type="text" placeholder="${tx`Pega aquí el código o enlace`}" autocomplete="off" spellcheck="false"></label>
        <button type="button" data-guia="cancelar">${tx`Cancelar`}</button>
      </form>
      <p class="guia-nota" data-guia="aviso" role="status" hidden></p>
    </div>
    <div data-guia="ahora" aria-live="polite"></div>
    <section class="panel guia-arbol" data-guia="arbol" hidden>
      <div class="guia-mapa">
        <div class="guia-lienzo" data-guia="mapa"></div>
        <div class="guia-leyenda">${(['igual', 'falta', 'sobra', 'set'] as const).map((e) => `<span class="is-${e}">${ESTADO_NODO[e]}</span>`).join('')}</div>
      </div>
      <div class="guia-listas" data-guia="listas"></div>
    </section>
    <div data-guia="salida"></div>`;
  const barra = raiz.querySelector<HTMLElement>('[data-guia="barra"]')!;
  const lista = raiz.querySelector<HTMLSelectElement>('[data-guia="lista"]')!;
  const autor = raiz.querySelector<HTMLElement>('[data-guia="autor"]')!;
  const salida = raiz.querySelector<HTMLElement>('[data-guia="salida"]')!;
  const ahora = raiz.querySelector<HTMLElement>('[data-guia="ahora"]')!;
  const arbol = raiz.querySelector<HTMLElement>('[data-guia="arbol"]')!;
  const listas = raiz.querySelector<HTMLElement>('[data-guia="listas"]')!;
  const mia = raiz.querySelector<HTMLElement>('[data-guia="mia"]')!;
  const boton = raiz.querySelector<HTMLButtonElement>('[data-guia="actualizar"]')!;
  const formulario = raiz.querySelector<HTMLFormElement>('[data-guia="codigo"]')!;
  const codigo = formulario.querySelector('input')!;
  const aviso = raiz.querySelector<HTMLElement>('[data-guia="aviso"]')!;
  const mapa = crearMapaArbol(raiz.querySelector<HTMLElement>('[data-guia="mapa"]')!, tx('Árbol de pasivas: tu build y la guía'),
    (n) => ESTADO_NODO[n.estado] + (n.set ? ` · ${textoSet(n.set)}` : ''));
  const abiertos = new Set(['p-faltan']);
  const ficha = crearFicha(raiz);
  let actual: { r: RespuestaGuia; c: ComparacionGuia } | undefined;
  let pintado = '';
  /** Las piezas de la guía montadas por PoB2, por su posición en el equipo. */
  const montadas = new Map<number, FichaItem>();
  /** Si no ha cambiado nada, no se repinta: así siguen abiertos los plegables. */
  const pintar = (html: string, r?: RespuestaGuia) => {
    const clave = r ? JSON.stringify([r, html]) : html;
    if (clave === pintado) return;
    pintado = clave;
    const c = r && compararGuia(r);
    actual = r && c ? { r, c } : undefined;
    montadas.clear();
    ficha.cerrar();
    ahora.innerHTML = c ? siguientesHtml(c, op.icono, r.principal) : html;
    salida.innerHTML = c ? comparacionGuiaHtml(c, op.icono) : '';
    arbol.hidden = !c?.pasivas.total;
    if (r && c && !arbol.hidden) {
      listas.innerHTML = pasivasListas(c);
      if (r.arbol) mapa.pintar(r.arbol, nodosMapa(r, c));
    }
    if (c) {
      void rellenarCambios(raiz, op.calcular, () => pintado === clave, (el, { pieza }) => {
        const donde = el.closest('li');
        const i = Number(donde?.querySelector<HTMLElement>('[data-guia-pieza]')?.dataset.guiaPieza);
        if (!pieza || !donde || !c.equipo[i]) return;
        montadas.set(i, pieza);
        const caja = donde.querySelector('[data-guia-frente]');
        if (caja) caja.innerHTML = frentePiezaHtml(c.equipo[i], pieza);
        const marcas = marcasPieza(c.equipo[i], pieza);
        donde.querySelectorAll<HTMLElement>('[data-guia-marca]').forEach((m) => { m.innerHTML = marcas[Number(m.dataset.guiaMarca)]; });
      });
    }
    raiz.querySelectorAll<HTMLDetailsElement>('[data-guia-plegado]').forEach((d) => { d.open = abiertos.has(d.dataset.guiaPlegado!); });
  };
  const visible = () => (raiz.closest('.view-section')?.classList.contains('is-visible') ?? true) && !raiz.closest('.is-subtab-hidden');

  async function comparar(alElegir = false): Promise<void> {
    const mio = ++seq;
    const guia = guias.find((g) => g.archivo === elegida);
    if (!guia) return;
    autor.textContent = guia.autor ? tx`Guía de ${guia.autor}` : '';
    if (alElegir || !pintado) pintar(`<p class="guia-nota"><span class="trade-spinner" aria-hidden="true"></span> ${tx`Comparando con PoB2…`}</p>`);
    try {
      const r = await op.comparar(guia.archivo);
      if (mio === seq) pintar('', r);
    } catch (e) {
      if (mio === seq) pintar(`<div class="trade-error-box">${esc(e instanceof Error ? e.message : String(e))}</div>`);
    }
  }

  /** Relee las guías y compara, solo con la vista abierta: al abrirla se vuelve a llamar. */
  async function actualizar(): Promise<void> {
    if (!visible()) return;
    const mio = ++seqLista;
    let nuevas: Guia[] | null = null;
    try {
      nuevas = await op.guias();
    } catch {
      /* sin núcleo: como sin build */
    }
    if (mio !== seqLista) return;
    const cambian = JSON.stringify(nuevas ?? []) !== JSON.stringify(guias);
    guias = nuevas ?? [];
    barra.hidden = !guias.length;
    mia.textContent = op.build()?.nombre ?? '';
    if (!guias.length) {
      seq++; // una comparación en marcha ya no vale
      return pintar(`<div class="panel guia-vacia">${nuevas
        ? tx`No hay builds en el planificador del juego. Añade una allí y aparecerá aquí.`
        : tx`Elige una build de PoB2 en Ajustes para comparar.`}</div>`);
    }
    if (!guias.some((g) => g.archivo === elegida)) elegida = guias[0].archivo;
    if (cambian) lista.innerHTML = guias.map((g) => `<option value="${esc(g.archivo)}">${esc(g.nombre)}</option>`).join('');
    lista.value = elegida;
    await comparar();
  }

  /** Pone la build al día y compara otra vez; el resultado, o el error, queda escrito en la barra. */
  async function ponerAlDia(tarea: () => Promise<string>): Promise<void> {
    if (boton.disabled) return;
    boton.disabled = codigo.disabled = true;
    boton.classList.add('is-girando');
    aviso.hidden = true;
    try {
      aviso.textContent = await tarea();
      formulario.hidden = true;
      await actualizar();
    } catch (e) {
      aviso.textContent = e instanceof Error ? e.message : String(e);
    } finally {
      aviso.hidden = false;
      codigo.value = '';
      boton.disabled = codigo.disabled = false;
      boton.classList.remove('is-girando');
    }
  }
  const enviarCodigo = (texto: string) => { if (texto.trim()) void ponerAlDia(() => op.pegarCodigo(texto.trim())); };
  boton.addEventListener('click', () => {
    if (!op.build()?.deCodigo) return void ponerAlDia(op.releer);
    aviso.hidden = true;
    formulario.hidden = !formulario.hidden;
    if (!formulario.hidden) codigo.focus();
  });
  raiz.querySelector('[data-guia="cancelar"]')!.addEventListener('click', () => {
    formulario.hidden = true;
    codigo.value = '';
    boton.focus();
  });
  formulario.addEventListener('submit', (e) => {
    e.preventDefault();
    enviarCodigo(codigo.value);
  });
  // Al pegar un código entero no hace falta nada más.
  codigo.addEventListener('paste', (e) => {
    const pegado = e.clipboardData?.getData('text') ?? '';
    if (!pareceCodigo(pegado)) return;
    e.preventDefault();
    enviarCodigo(pegado);
  });

  lista.addEventListener('change', () => {
    elegida = lista.value;
    try {
      localStorage.setItem(CLAVE, elegida);
    } catch {
      /* sin almacenamiento */
    }
    void comparar(true);
  });
  raiz.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.dataset.guiaPlegado) return;
    if (d.open) abiertos.add(d.dataset.guiaPlegado);
    else abiertos.delete(d.dataset.guiaPlegado);
  }, true);
  // Sin conexión o si el CDN no tiene el icono: queda el hueco, no una imagen rota.
  raiz.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.remove(); }, true);
  const iconoItem = (f: FichaItem) => (f.rareza === 'UNIQUE' && f.nombre && op.icono(f.nombre, 'Unique')) || iconoBase(f.base, f.nombre);
  raiz.addEventListener('click', (e) => {
    const trade = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('[data-guia-trade]') : null;
    const pieza = trade && actual?.c.equipo[Number(trade.dataset.guiaTrade)];
    if (trade && pieza) {
      trade.disabled = true; // la primera vez hay que bajar los mods del trade
      void op.buscarEnTrade(pieza).finally(() => { trade.disabled = false; });
      return;
    }
    const ver = e.target instanceof Element ? e.target.closest<HTMLElement>('.guia-ver') : null;
    if (ver && actual) {
      const { r, c } = actual;
      const { guiaGema: gema, guiaPieza } = ver.dataset;
      const pieza = c.equipo[Number(guiaPieza)];
      if (gema) ficha.alternar(ver, fichaGemaHtml(gema, r.fichas?.gemas?.[gema], urlGema(gema, op.icono)));
      else if (pieza) ficha.alternar(ver, fichaPiezaHtml(pieza, pieza.unico ? r.fichas?.unicos?.[pieza.unico] : undefined, iconoItem, montadas.get(Number(ver.dataset.guiaPieza))));
      return;
    }
    const ids = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-guia-ids]')?.dataset.guiaIds : undefined;
    if (!ids) return;
    mapa.destacar(ids.split(' '));
    arbol.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  // Al volver del juego puede haber guías nuevas.
  window.addEventListener('focus', () => void actualizar());

  return { actualizar };
}
