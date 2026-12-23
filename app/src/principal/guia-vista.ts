// Vista «Guía»: la build de PoB2 frente a una de las que hay en el planificador del juego.
import './guia-vista.css';
import {
  agruparPasivas, type ComparacionGuia, compararGuia, type ComparacionPieza, type ComparacionSkill, type Gema, type Pasiva, type RespuestaGuia,
} from '../comparar-guia';
import { tx } from '../i18n';
import { traducirHueco } from '../mejora';

/** Una build del planificador del juego (guias.rs). */
export interface Guia { archivo: string; nombre: string; autor?: string | null }

export interface OpcionesGuia {
  /** Guías del planificador; null si no hay PoB2 o build con la que comparar. */
  guias: () => Promise<Guia[] | null>;
  comparar: (archivo: string) => Promise<RespuestaGuia>;
}

/** Guía está sin terminar: se ve con `npm run dev`, no en la app publicada. Para publicarla, poner `true`. */
export const GUIA_VISIBLE: boolean = import.meta.env.DEV;

const CLAVE = 'onmypath.guia';
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nombres = (g: readonly Gema[]): string => g.map((x) => esc(x.nombre)).join(', ');
const textoSet = (set: number): string => (set ? tx`set ${set}` : tx('todos los sets'));
const MENORES: readonly Pasiva['tipo'][] = ['normal', 'atributo'];

/** Un renglón por pasiva importante y las pequeñas juntas en uno solo, que son muchas y se llaman igual. */
function pasivasHtml(pasivas: readonly Pasiva[]): string {
  const grupos = agruparPasivas(pasivas);
  const ayuda = (p: Pasiva) => esc([p.stats, p.nota].filter(Boolean).join('\n'));
  const set = (p: Pasiva) => (p.set ? ` <span class="guia-set">${esc(textoSet(p.set))}</span>` : '');
  const veces = (n: number) => (n > 1 ? ` ×${n}` : '');
  const grandes = grupos.filter((p) => !MENORES.includes(p.tipo));
  const menores = grupos.filter((p) => MENORES.includes(p.tipo));
  return grandes.map((p) => `<li class="guia-${p.tipo}" title="${ayuda(p)}">${esc(p.nombre)}${veces(p.n)}${set(p)}</li>`).join('')
    + (menores.length ? `<li class="guia-menores">${menores.map((p) => `<span title="${ayuda(p)}">${esc(p.nombre)}${veces(p.n)}${set(p)}</span>`).join(' · ')}</li>` : '');
}

function bloque(titulo: string, n: number, cuerpo: string, abierto = false): string {
  return n ? `<details class="guia-bloque"${abierto ? ' open' : ''}><summary>${esc(titulo)} <strong>${n}</strong></summary><ul>${cuerpo}</ul></details>` : '';
}

function columnaPasivas(c: ComparacionGuia): string {
  const { total, iguales, faltan, sobran, otroSet, masAdelante } = c.pasivas;
  if (!total) return '';
  return columna(tx('Pasivas'), iguales, total, `${bloque(tx('Te faltan'), faltan.length, pasivasHtml(faltan), true)}
    ${bloque(tx('En otro set de armas'), otroSet.length, otroSet.map(({ pasiva, mio }) =>
    `<li title="${esc(pasiva.stats)}">${esc(pasiva.nombre)} <span class="guia-set">${esc(textoSet(mio))} → ${esc(textoSet(pasiva.set))}</span></li>`).join(''))}
    ${bloque(tx('Te sobran'), sobran.length, pasivasHtml(sobran))}
    ${masAdelante ? `<p class="guia-nota">${tx`${masAdelante} más, a niveles superiores al tuyo (${c.nivel})`}</p>` : ''}`);
}

function skillHtml(s: ComparacionSkill): string {
  const cambios = [
    ...s.cambian.map(({ mio, guia }) => `<li>${esc(mio.nombre)} → ${esc(guia.nombre)}</li>`),
    ...(s.faltan.length ? [`<li><span class="guia-mas">+</span> ${nombres(s.faltan)}</li>`] : []),
    ...(s.sobran.length ? [`<li><span class="guia-menos">−</span> ${nombres(s.sobran)}</li>`] : []),
  ].join('');
  return `<li title="${esc(s.nota)}">${esc(s.nombre)}${cambios ? `<ul>${cambios}</ul>` : ''}</li>`;
}

function columnaSkills(c: ComparacionGuia): string {
  const de = (estado: ComparacionSkill['estado']) => c.skills.filter((s) => s.estado === estado);
  const [faltan, distintas, iguales, sobran] = [de('falta'), de('distinta'), de('igual'), de('sobra')];
  const total = c.skills.length - sobran.length;
  if (!total) return '';
  const html = (l: ComparacionSkill[]) => l.map(skillHtml).join('');
  return columna('Skills', iguales.length, total, `${bloque(tx('Te faltan'), faltan.length, html(faltan), true)}
    ${bloque(tx('Con otros supports'), distintas.length, html(distintas), true)}
    ${bloque(tx('Te sobran'), sobran.length, html(sobran))}`);
}

function piezaHtml(p: ComparacionPieza): string {
  const puesta = p.puesta?.nombre ?? p.puesta?.base;
  const marca = p.unico ? `<span class="${p.tengo ? 'guia-mas' : 'guia-menos'}" title="${p.tengo ? tx`Lo llevas` : tx`No lo llevas`}">${p.tengo ? '✓' : '✗'}</span> ` : '';
  const [titulo, ...resto] = p.unico ? [p.unico, ...p.notas] : p.notas;
  const cabecera = `<span class="guia-hueco">${esc(traducirHueco(p.hueco))}</span> ${marca}<span${p.unico ? ' class="guia-unico"' : ''}>${esc(titulo)}</span>`;
  const detalle = [...resto.map((l) => `<li>${esc(l)}</li>`), ...(puesta && !p.tengo ? [`<li class="guia-puesta">${tx`Llevas: ${puesta}`}</li>`] : [])].join('');
  return detalle ? `<details class="guia-pieza"><summary>${cabecera}</summary><ul>${detalle}</ul></details>` : `<div class="guia-pieza">${cabecera}</div>`;
}

function columnaEquipo(c: ComparacionGuia): string {
  if (!c.equipo.length) return '';
  const unicos = c.equipo.filter((p) => p.unico);
  return columna(tx('Equipo'), unicos.filter((p) => p.tengo).length, unicos.length, c.equipo.map(piezaHtml).join(''), tx('únicos'));
}

function columna(titulo: string, iguales: number, total: number, cuerpo: string, de = ''): string {
  const cuenta = total ? `<span class="guia-cuenta${iguales === total ? ' is-todo' : ''}" title="${tx`Coinciden ${iguales} de ${total}`}">${de ? `${esc(de)} ` : ''}${iguales} / ${total}</span>` : '';
  return `<section class="panel guia-col"><h3>${esc(titulo)}${cuenta}</h3>${cuerpo}</section>`;
}

export function comparacionGuiaHtml(c: ComparacionGuia): string {
  const avisos = [
    c.otraAscendencia ? tx('Esta guía es de otra ascendencia.') : '',
    c.desconocidas ? tx`PoB2 no reconoce ${c.desconocidas} pasivas o gemas de esta guía: puede que haya que actualizarlo.` : '',
  ].filter(Boolean);
  return `${avisos.map((a) => `<p class="guia-nota">${esc(a)}</p>`).join('')}
    <div class="guia-cols">${columnaPasivas(c)}${columnaSkills(c)}${columnaEquipo(c)}</div>`;
}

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
    </div>
    <div data-guia="salida" aria-live="polite"></div>`;
  const barra = raiz.querySelector<HTMLElement>('[data-guia="barra"]')!;
  const lista = raiz.querySelector<HTMLSelectElement>('[data-guia="lista"]')!;
  const autor = raiz.querySelector<HTMLElement>('[data-guia="autor"]')!;
  const salida = raiz.querySelector<HTMLElement>('[data-guia="salida"]')!;
  let pintado = '';
  /** Si no ha cambiado nada, no se repinta: así siguen abiertos los plegables. */
  const pintar = (html: string) => {
    if (html !== pintado) salida.innerHTML = html;
    pintado = html;
  };
  const visible = () => raiz.closest('.view-section')?.classList.contains('is-visible') ?? true;

  async function comparar(alElegir = false): Promise<void> {
    const mio = ++seq;
    const guia = guias.find((g) => g.archivo === elegida);
    if (!guia) return;
    autor.textContent = guia.autor ? tx`Guía de ${guia.autor}` : '';
    if (alElegir || !pintado) pintar(`<p class="guia-nota"><span class="trade-spinner" aria-hidden="true"></span> ${tx`Comparando con PoB2…`}</p>`);
    let html: string;
    try {
      html = comparacionGuiaHtml(compararGuia(await op.comparar(guia.archivo)));
    } catch (e) {
      html = `<div class="trade-error-box">${esc(e instanceof Error ? e.message : String(e))}</div>`;
    }
    if (mio === seq) pintar(html);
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

  lista.addEventListener('change', () => {
    elegida = lista.value;
    try {
      localStorage.setItem(CLAVE, elegida);
    } catch {
      /* sin almacenamiento */
    }
    void comparar(true);
  });
  // Al volver del juego puede haber guías nuevas.
  window.addEventListener('focus', () => void actualizar());

  return { actualizar };
}
