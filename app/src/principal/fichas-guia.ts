// Fichas (tooltips) de la vista «Guía»: gemas e items, con el aspecto de las del juego.
import { marcasPieza } from './cambios-guia';
import type { ComparacionPieza, FichaItem } from '../comparar-guia';
import { rarezaDeArte } from '../arte';
import { tx } from '../i18n';
import { claseTipo } from '../mods-tipo';
import { traducirHueco } from '../mejora';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Texto de PoB2 a HTML: «^x8888FF» y «^7» cambian el color de lo que sigue. */
export function coloresPob(linea: string): string {
  let color = '';
  return linea.trim().split(/(\^x[0-9a-fA-F]{6}|\^\d)/).map((t) => {
    if (/^\^x[0-9a-fA-F]{6}$/.test(t)) color = `#${t.slice(2)}`;
    else if (/^\^\d$/.test(t)) color = '';
    else if (t) return color ? `<span style="color:${color}">${esc(t)}</span>` : esc(t);
    return '';
  }).join('');
}

const sinColores = (linea: string): string => linea.replace(/\^x[0-9a-fA-F]{6}|\^\d/g, '').trim();
const SEPARADOR = '<hr>';

export function marco(arte: string, icono: string | undefined, titulo: string, base: string, cuerpo: string, etiqueta = ''): string {
  return `<article class="guia-carta" data-arte="${arte}">${etiqueta ? `<div class="guia-carta-de">${esc(etiqueta)}</div>` : ''}
    <header><strong>${esc(titulo)}</strong>${base ? `<span>${esc(base)}</span>` : ''}</header>
    <div class="guia-carta-cuerpo">${icono ? `<img src="${esc(icono)}" alt="" draggable="false">` : ''}${cuerpo}</div></article>`;
}

/** Las dos primeras líneas de PoB2 son el nombre y el tipo de la gema: van en la cabecera. */
export function fichaGemaHtml(nombre: string, lineas: readonly string[] | undefined, icono?: string): string {
  if (!lineas?.length) return marco('gem', icono, nombre, '', `<p>${esc(tx('Este PoB2 no da la ficha de esta gema: actualízalo.'))}</p>`);
  const resto = lineas.slice(2);
  while (resto[0] === '') resto.shift();
  while (resto.at(-1) === '') resto.pop();
  return marco('gem', icono, sinColores(lineas[0]), sinColores(lineas[1] ?? ''), resto.map((l) => (l ? `<p>${coloresPob(l)}</p>` : SEPARADOR)).join(''));
}

/** `medias`: los números de un único dependen de la tirada, y los que da PoB2 son con tiradas medias. */
function fichaItemHtml(f: FichaItem, etiqueta: string, icono?: string, medias = false): string {
  const arte = rarezaDeArte(f.rareza === 'RELIC' ? 'foil' : f.rareza ?? '');
  const mods = f.mods ?? [];
  const n = f.implicitos ?? 0;
  const tipos = Array.isArray(f.tipos) ? f.tipos : []; // Lua manda las listas vacías como objeto
  const lineas = (l: readonly string[], desde: number) => l.flatMap((m, i) => m.split('\n').map((t) => `<p class="is-mod${claseTipo(tipos[desde + i])}">${esc(t)}</p>`)).join('');
  const props = (f.propiedades ?? []).map((p) => `<p><span class="is-tenue">${esc(p.etiqueta)}:</span> ${esc(p.valor)}</p>`).join('');
  return marco(arte, icono, f.nombre ?? f.base ?? '', f.nombre && f.base !== f.nombre ? f.base ?? '' : '', [
    props + (props && medias ? `<p class="is-tenue">${esc(tx('Con rolls medios'))}</p>` : ''),
    f.requisitos ? `<p><span class="is-tenue">${esc(tx('Requiere'))}</span> ${esc(f.requisitos)}</p>` : '',
    lineas(mods.slice(0, n), 0), lineas(mods.slice(n), n),
    f.corrupto ? '<p class="is-corrupto">Corrupted</p>' : '',
  ].filter(Boolean).join(SEPARADOR), etiqueta);
}

/** Lo que pide la guía para un hueco y, al lado, lo que se lleva puesto. */
export function fichaPiezaHtml(p: ComparacionPieza, unico: FichaItem | undefined, icono: (f: FichaItem) => string | undefined, montada?: FichaItem): string {
  const deGuia = tx`Guía · ${traducirHueco(p.hueco)}`;
  const marcas = marcasPieza(p, montada);
  const mods = p.mods.map((m, i) => `<p class="is-mod">${esc(m.texto)}${marcas[i]}</p>`).join('');
  const notas = p.notas.map((n) => `<p class="is-tenue">${esc(n)}</p>`).join('');
  const pedida: FichaItem = unico ?? { nombre: p.unico, base: p.base, rareza: p.unico ? 'UNIQUE' : 'RARE' };
  const guia = unico
    ? fichaItemHtml(unico, deGuia, icono(unico), true) + (mods || notas ? `<div class="guia-carta-notas">${mods}${notas}</div>` : '')
    : marco(p.unico ? 'unique' : 'rare', icono(pedida), p.unico ?? p.base ?? traducirHueco(p.hueco), '', [mods, notas].filter(Boolean).join(SEPARADOR), deGuia);
  return `<div>${guia}</div>${p.puesta ? `<div>${fichaItemHtml(p.puesta, tx('Llevas puesto'), icono(p.puesta))}</div>` : ''}`;
}

export interface Ficha {
  /** Enseña la ficha junto a `ancla`; si ya era la suya, la cierra. */
  alternar(ancla: HTMLElement, html: string): void;
  cerrar(): void;
}

/** Una sola ficha a la vez, por encima de todo. Se cierra con Esc, al pulsar fuera o al desplazar la página. */
export function crearFicha(raiz: HTMLElement): Ficha {
  const caja = document.createElement('div');
  caja.className = 'guia-ficha';
  caja.setAttribute('popover', 'auto');
  caja.setAttribute('role', 'dialog');
  caja.setAttribute('aria-label', tx('Ficha'));
  raiz.append(caja);
  let ancla: HTMLElement | null = null;
  let previa: HTMLElement | null = null;
  const abierta = () => caja.matches(':popover-open');
  const cerrar = () => { if (abierta()) caja.hidePopover(); };
  // Pulsar fuera la cierra antes del clic: se apunta de quién era para que el mismo botón no la vuelva a abrir.
  window.addEventListener('pointerdown', () => { previa = abierta() ? ancla : null; }, true);
  window.addEventListener('scroll', (e) => { if (!(e.target instanceof Node && caja.contains(e.target))) cerrar(); }, true);
  window.addEventListener('resize', cerrar);
  /** Al lado del botón: a la derecha, o a la izquierda si no cabe; y siempre entera en la ventana. */
  function colocar(): void {
    if (!ancla) return;
    const a = ancla.getBoundingClientRect();
    const [w, h, margen] = [caja.offsetWidth, caja.offsetHeight, 8];
    let x = a.right + margen;
    if (x + w > innerWidth - margen) x = a.left - w - margen;
    if (x < margen) x = Math.max(margen, innerWidth - w - margen);
    caja.style.left = `${Math.round(x)}px`;
    caja.style.top = `${Math.round(Math.max(margen, Math.min(a.top, innerHeight - h - margen)))}px`;
  }
  caja.addEventListener('load', colocar, true); // con la imagen, la ficha crece
  caja.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.remove(); }, true);

  return {
    cerrar,
    alternar(nueva, html) {
      const misma = previa === nueva || (abierta() && ancla === nueva);
      previa = null;
      if (misma) return cerrar();
      ancla = nueva;
      caja.innerHTML = html;
      if (!abierta()) caja.showPopover();
      caja.scrollTop = 0;
      colocar();
    },
  };
}
