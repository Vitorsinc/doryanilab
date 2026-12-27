// Fichas (tooltips) de la vista «Guía»: gemas e items, con el aspecto de las del juego.
import { fondoGemaUrl } from '../arte-gemas';
import { marcasPieza } from './cambios-guia';
import type { ComparacionPieza, FichaItem } from '../comparar-guia';
import { adornosDeArte, attrsAdornosArte, rarezaDeArte } from '../arte';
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

export function marco(arte: string, icono: string | undefined, titulo: string, base: string, cuerpo: string, etiqueta = '', attrs = ''): string {
  return `<article class="guia-carta" data-arte="${arte}"${attrs}>${etiqueta ? `<div class="guia-carta-de">${esc(etiqueta)}</div>` : ''}
    <header><strong>${esc(titulo)}</strong>${base ? `<span>${esc(base)}</span>` : ''}</header>
    <div class="guia-carta-cuerpo">${icono ? `<img src="${esc(icono)}" alt="" draggable="false">` : ''}${cuerpo}</div></article>`;
}

function colorDeGema(color: number | undefined, lineas?: readonly string[]): 'str' | 'dex' | 'int' | 'white' {
  if (color === 1) return 'str';
  if (color === 2) return 'dex';
  if (color === 3) return 'int';
  if (color === 4) return 'white';
  // Si no llega el código de color (p. ej. desde Guía), lo inferimos por el atributo dominante en Requisitos.
  const req = (lineas ?? []).find((l) => /\bRequires\b/i.test(l));
  if (req) {
    const tieneStr = /\bStr\b/i.test(req);
    const tieneDex = /\bDex\b/i.test(req);
    const tieneInt = /\bInt\b/i.test(req);
    if (tieneStr && !tieneDex && !tieneInt) return 'str';
    if (tieneDex && !tieneStr && !tieneInt) return 'dex';
    if (tieneInt && !tieneStr && !tieneDex) return 'int';
  }
  return 'white';
}

function claseLineaGema(linea: string, trasSeparador = false): string {
  const s = linea.trim();
  if (/^(?:\^\d)*\^x(?:8888ff|7777ff|9999ff)/i.test(s)) return ' class="is-gem-mod"';
  if (/^(?:\^\d)*\^x(?:baad86|b4a882|c8b896|9a8c6c|d2b48c|88aa88)/i.test(s)) return ' class="is-gem-desc"';
  const limpio = sinColores(s);
  if (trasSeparador && limpio.length > 0 && limpio.length <= 34 && !/[:\d%]/.test(limpio)) {
    return ' class="is-gem-parte"';
  }
  return '';
}

export interface ExtrasFichaGema {
  efectoId?: string;
  origen?: string;
  impactoHtml?: string;
}

/** Las dos primeras líneas de PoB2 son el nombre y el tipo de la gema: van en la cabecera estilo PoE2/PoB2. */
export function fichaGemaHtml(
  nombre: string,
  lineas: readonly string[] | undefined,
  icono?: string,
  color?: number,
  extras?: ExtrasFichaGema,
): string {
  const titulo = lineas?.length ? sinColores(lineas[0]) : nombre;
  const sub = lineas?.length ? sinColores(lineas[1] ?? '') : '';
  const esUnica = Boolean(lineas?.length && (/\^xaf6025/i.test(lineas[0]) || /\b(?:lineage|unique)\b/i.test(sub)));
  const bgAttr = extras?.efectoId && fondoGemaUrl(extras.efectoId) ? ` data-gema-bg="${esc(extras.efectoId)}"` : '';
  const attr = ` data-gema-color="${colorDeGema(color, lineas)}"${esUnica ? ' data-gema-unica="1"' : ''}${bgAttr}`;
  const icoHtml = icono ? `<span class="guia-gem-ico"><img src="${esc(icono)}" alt="" draggable="false"></span>` : '';
  const cabecera = `<header>${icoHtml}<div class="guia-gem-tit"><strong>${esc(titulo)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}</div></header>`;

  if (!lineas?.length) {
    return `<article class="guia-carta" data-arte="gem"${attr}>${cabecera}<div class="guia-carta-cuerpo"><p>${esc(tx('Este PoB2 no da la ficha de esta gema: actualízalo.'))}</p></div></article>`;
  }
  const resto = lineas.slice(2);
  while (resto[0] === '') resto.shift();
  while (resto.at(-1) === '') resto.pop();

  // Primer bloque (tags, Level, Cost, Cast Time, Requires…) alineado a la izquierda junto al arte superior derecho,
  // igual que en los tooltips de PoE2 / PoB2; descripción y mods centrados debajo.
  const corte = resto.indexOf('');
  const bloqueMeta = corte > 0 ? resto.slice(0, corte) : resto;
  const bloqueCuerpo = corte > 0 ? resto.slice(corte + 1) : [];
  const metaHtml = bloqueMeta.length
    ? `<div class="guia-gem-meta">${bloqueMeta.map((l) => `<p${claseLineaGema(l)}>${coloresPob(l)}</p>`).join('')}</div>`
    : '';
  const restoHtml = bloqueCuerpo.length
    ? SEPARADOR + bloqueCuerpo.map((l, idx) => (l ? `<p${claseLineaGema(l, idx === 0 || bloqueCuerpo[idx - 1] === '')}>${coloresPob(l)}</p>` : SEPARADOR)).join('')
    : '';
  const origenHtml = extras?.origen
    ? `${SEPARADOR}<p class="is-gem-origen">${esc(tx`Origen: Uncut ${extras.origen}`)}</p>`
    : '';
  const impactoHtml = extras?.impactoHtml !== undefined
    ? `<div class="guia-gem-impacto" data-gem-impacto>${extras.impactoHtml}</div>`
    : '';
  return `<article class="guia-carta" data-arte="gem"${attr}>${cabecera}<div class="guia-carta-cuerpo">${metaHtml}${restoHtml}${origenHtml}${impactoHtml}</div></article>`;
}

/** `medias`: los números de un único dependen de la tirada, y los que da PoB2 son con tiradas medias. */
export function fichaItemHtml(f: FichaItem, etiqueta: string, icono?: string, medias = false): string {
  const arte = rarezaDeArte(f.rareza === 'RELIC' ? 'foil' : f.rareza ?? '');
  const mods = f.mods ?? [];
  const n = f.implicitos ?? 0;
  const tipos = Array.isArray(f.tipos) ? f.tipos : []; // Lua manda las listas vacías como objeto
  const adornos = attrsAdornosArte(adornosDeArte({ base: f.base, tipos }));
  const lineas = (l: readonly string[], desde: number) => l.flatMap((m, i) => m.split('\n').map((t) => `<p class="is-mod${claseTipo(tipos[desde + i])}">${esc(t)}</p>`)).join('');
  const props = (f.propiedades ?? []).map((p) => `<p><span class="is-tenue">${esc(p.etiqueta)}:</span> ${esc(p.valor)}</p>`).join('');
  return marco(arte, icono, f.nombre ?? f.base ?? '', f.nombre && f.base !== f.nombre ? f.base ?? '' : '', [
    props + (props && medias ? `<p class="is-tenue">${esc(tx('Con rolls medios'))}</p>` : ''),
    f.requisitos ? `<p><span class="is-tenue">${esc(tx('Requiere'))}</span> ${esc(f.requisitos)}</p>` : '',
    lineas(mods.slice(0, n), 0), lineas(mods.slice(n), n),
    f.corrupto ? '<p class="is-corrupto">Corrupted</p>' : '',
  ].filter(Boolean).join(SEPARADOR), etiqueta, adornos);
}

/** Lo que pide la guía para un hueco y, al lado, lo que se lleva puesto. */
export function fichaPiezaHtml(p: ComparacionPieza, unico: FichaItem | undefined, icono: (f: FichaItem) => string | undefined, montada?: FichaItem): string {
  const deGuia = tx`Guía · ${traducirHueco(p.hueco)}`;
  if (p.fichaGuia) {
    const guia = fichaItemHtml(p.fichaGuia, deGuia, icono(p.fichaGuia), false);
    return `<div>${guia}</div>${p.puesta ? `<div>${fichaItemHtml(p.puesta, tx('Llevas puesto'), icono(p.puesta))}</div>` : ''}`;
  }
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
  /** Enseña la ficha junto a `ancla`; si ya era la suya, la cierra. Devuelve true si quedó abierta. */
  alternar(ancla: HTMLElement, html: string): boolean;
  /** Actualiza un bloque interno (p. ej. impacto asíncrono) solo si la ficha sigue abierta para `ancla`. */
  rellenar(ancla: HTMLElement, selector: string, html: string): void;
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
      if (misma) {
        cerrar();
        return false;
      }
      ancla = nueva;
      caja.innerHTML = html;
      for (const el of caja.querySelectorAll<HTMLElement>('[data-gema-bg]')) {
        const url = fondoGemaUrl(el.dataset.gemaBg);
        if (url) el.style.setProperty('--gem-art-bg', `url("${url}")`);
      }
      if (!abierta()) caja.showPopover();
      caja.scrollTop = 0;
      colocar();
      return true;
    },
    rellenar(objetivo, selector, html) {
      if (!abierta() || ancla !== objetivo) return;
      const destino = caja.querySelector<HTMLElement>(selector);
      if (!destino) return;
      destino.innerHTML = html;
      colocar();
    },
  };
}
