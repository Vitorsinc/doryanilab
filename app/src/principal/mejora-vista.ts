// Lo que Upgrade pinta en la ventana principal además de las tarjetas: la ficha del item, el aviso de cada estado y el
// símbolo del resultado. Sin DOM.
import { claseDeRareza, partesCabecera } from '../cabecera-item';
import { rarezaDeArte } from '../arte';
import { etiquetaBasica } from '../equipado';
import { tx } from '../i18n';
import type { Item } from '../item';
import { etiquetaHueco, formatearValorLinea, type LineaMejora, nombreHuecoComparado, type ResumenHuecoMejora } from '../mejora';
import { etiquetaLineaHtml } from '../ofertas-mejora';
import { simboloVeredictoOverlay } from '../overlay-ui';
import type { EstadoMejoraReal } from './datos';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const TONOS: Record<string, string> = { mejora: 'tag tag-good', empeora: 'tag tag-bad', mixto: 'tag tag-warn' };

/** El resultado de un hueco con el símbolo del overlay (▲▼±=) y su nombre al apuntar. */
export function simboloResultadoHtml(h: ResumenHuecoMejora): string {
  const mismo = Boolean(h.basico?.mismo);
  const nombre = esc(h.basico ? etiquetaBasica(h) : etiquetaHueco(h));
  return `<span class="${(!mismo && TONOS[h.veredicto]) || 'tag tag-igual'} is-sym mejora-simbolo" role="img" title="${nombre}" aria-label="${nombre}">${mismo ? '=' : simboloVeredictoOverlay(h.veredicto)}</span>`;
}

/** Cabecera por rareza del item, como en Price Check pero sin nada que pulsar. `resultado`: HTML que va debajo; `cuerpo`: sus propiedades y mods. */
export function fichaMejoraHtml(item: Item, resultado = '', cuerpo = ''): string {
  const p = partesCabecera({
    item, conTrade: false, filtros: [], mismaBase: false, filtrarCategoria: false, filtrarRareza: false, atributo: 'data-accion',
  });
  return `<div class="item-header rarity-${claseDeRareza(item.rareza) || 'normal'}"><h2 class="item-name">${p.titulo}</h2>${p.base ? `<div class="item-base">${p.base}</div>` : ''}</div>
    <div class="item-sub">${p.sub}</div>${resultado ? `<div class="mejora-resultado">${resultado}</div>` : ''}${cuerpo ? `<div class="ficha-cuerpo">${cuerpo}</div>` : ''}`;
}

/** Las líneas de todos los huecos sin repetir y en su orden: la que falta en uno va detrás de la anterior del suyo. */
export function filasDeHuecos(huecos: readonly ResumenHuecoMejora[]): LineaMejora[] {
  const filas: LineaMejora[] = [];
  for (const h of huecos) {
    let tras = -1;
    for (const l of h.lineas) {
      const i = filas.findIndex((f) => f.clave === l.clave && f.etiqueta === l.etiqueta);
      if (i < 0) filas.splice(++tras, 0, l);
      else tras = i;
    }
  }
  return filas;
}

/**
 * Lo que cambia, con una columna por hueco. Con varios, la cabecera de cada uno lo elige para el resto de la página.
 * `despues`: el valor final de una línea; sin él (comparación básica) solo va el cambio.
 */
export function tablaCambioHtml(huecos: readonly ResumenHuecoMejora[], activo: ResumenHuecoMejora, despues?: (l: LineaMejora) => string): string {
  const varios = huecos.length > 1;
  const clase = (h: ResumenHuecoMejora) => (varios && h === activo ? ' is-activa' : '');
  const cabeceras = huecos.map((h) => {
    const dentro = `<span class="upg-hueco"><span>${esc(nombreHuecoComparado(h, huecos))}</span>${simboloResultadoHtml(h)}</span><span class="upg-pieza" title="${esc(h.actual ?? '')}">${esc(h.actual ?? tx('vacío'))}</span>`;
    return `<th class="upg-th${clase(h)}">${varios
      ? `<button type="button" data-mejora-hueco="${esc(h.huecoOriginal)}" aria-pressed="${h === activo}">${dentro}</button>` : dentro}</th>`;
  }).join('');
  const filas = filasDeHuecos(huecos).map((f) => `<tr><td>${etiquetaLineaHtml(f)}</td>${huecos.map((h) => {
    const l = h.lineas.find((x) => x.clave === f.clave && x.etiqueta === f.etiqueta);
    if (!l) return `<td class="ta-r c-muted${clase(h)}">=${despues ? '<span class="upg-despues"></span>' : ''}</td>`;
    const final = despues ? esc(despues(l)) : '';
    return `<td class="ta-r num${clase(h)}"${final ? ` title="${tx`Después`}: ${final}"` : ''}><span class="upg-cambio ${l.sentido === 'mejor' ? 'c-good' : 'c-bad'}">${esc(formatearValorLinea(l))}</span>${final ? `<span class="upg-despues c-muted">${final}</span>` : ''}</td>`;
  }).join('')}</tr>`).join('');
  const nota = !activo.propio ? (filas ? '' : tx('Sin cambios apreciables'))
    : filas ? tx('Es la pieza que ya llevas puesta: esto es lo que ha cambiado desde que se guardó la build.') : tx('Es la pieza que ya llevas puesta: no cambia nada.');
  return `<div class="panel upg-cambios${varios ? '' : ' upg-uno'}"><table class="poe-table upg-tabla"><thead><tr><th class="upg-titulo">${despues ? tx`Cambio en tu build` : tx`Cambio`}</th>${cabeceras}</tr></thead><tbody>${filas}${nota
    && `<tr><td colspan="${1 + huecos.length}" class="ta-c c-muted upg-nota">${nota}</td></tr>`}</tbody></table></div>`;
}

export const arteDeFicha = (item: Item): string => rarezaDeArte(item.rareza);

/** La única caja de un estado sin comparación que enseñar; undefined cuando hay huecos comparados. */
export function avisoMejoraHtml(m: EstadoMejoraReal | null | undefined, tecla: string): string | undefined {
  const caja = (contenido: string, clase = '') => `<div class="panel empty-item-box${clase}">${contenido}</div>`;
  const espera = (texto: string) =>
    caja(`<span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${esc(texto)}</span></span>`);
  if (!m) return espera(tx('Comprobando instalación de PoB2…'));
  switch (m.estado) {
    case 'sin-pob':
      return caja(esc(tx('Descarga PoB2 en Ajustes > Builds para usar Upgrade.')));
    case 'sin-build':
      return caja(`<div style="margin-bottom: 10px;">${tx`Elige una build de PoB2 en Ajustes para comparar.`}</div>
        <button type="button" class="btn-primary" id="mejora-btn-ir-ajustes">${tx`Elegir build en Ajustes`}</button>`);
    case 'sin-item':
      return caja(`${tx`Pulsa`} <span class="kbd">${esc(tecla)}</span> ${tx`sobre un arma, armadura o accesorio en PoE2.`}`, ' mejora-aviso-linea');
    case 'no-equipable':
      return caja(tx`Este objeto no se puede equipar.`);
    case 'cargando':
      return espera(tx`Calculando con PoB2 sobre «${m.buildNombre}»…`);
    case 'error':
      return caja(esc(m.mensaje), ' mejora-error-txt');
    case 'basica':
      return m.huecos.length ? undefined : caja(tx`Copia en el juego lo que llevas puesto y guárdalo: los demás items se compararán con ello.`);
    case 'listo':
      return m.huecos.length ? undefined : caja(tx`No encaja en ningún hueco principal de la build.`);
  }
}
