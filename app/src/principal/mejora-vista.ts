// Lo que Upgrade pinta en la ventana principal además de las tarjetas: la ficha del item, el aviso de cada estado y el
// símbolo del resultado. Sin DOM.
import { claseDeRareza, partesCabecera } from '../cabecera-item';
import { rarezaDeArte } from '../arte';
import { etiquetaBasica } from '../equipado';
import { tx } from '../i18n';
import type { Item } from '../item';
import { etiquetaHueco, type ResumenHuecoMejora } from '../mejora';
import { simboloVeredictoOverlay } from '../overlay-ui';
import type { EstadoMejoraReal } from './datos';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const TONOS: Record<string, string> = { mejora: 'tag tag-good', empeora: 'tag tag-bad', mixto: 'tag tag-warn' };

/** El resultado de un hueco con el símbolo del overlay (▲▼±=) y su nombre al apuntar. */
export function simboloResultadoHtml(h: ResumenHuecoMejora): string {
  const mismo = Boolean(h.basico?.mismo);
  const nombre = esc(h.basico ? etiquetaBasica(h) : etiquetaHueco(h));
  return `<span class="${(!mismo && TONOS[h.veredicto]) || 'tag'} mejora-simbolo" role="img" title="${nombre}" aria-label="${nombre}">${mismo ? '=' : simboloVeredictoOverlay(h.veredicto)}</span>`;
}

/** Cabecera por rareza del item, como en Price Check pero sin nada que pulsar. `resultado`: HTML que va debajo. */
export function fichaMejoraHtml(item: Item, resultado = ''): string {
  const p = partesCabecera({
    item, conTrade: false, filtros: [], mismaBase: false, filtrarCategoria: false, filtrarRareza: false, atributo: 'data-accion',
  });
  return `<div class="item-header rarity-${claseDeRareza(item.rareza) || 'normal'}"><h2 class="item-name">${p.titulo}</h2>${p.base ? `<div class="item-base">${p.base}</div>` : ''}</div>
    <div class="item-sub">${p.sub}</div>${resultado ? `<div class="mejora-resultado">${resultado}</div>` : ''}`;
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
      return caja(esc(tx('Descarga PoB2 en Ajustes > Path of Building 2 para usar Upgrade.')));
    case 'sin-build':
      return caja(`<div style="margin-bottom: 10px;">${tx`Elige una build de PoB2 en Ajustes para comparar.`}</div>
        <button type="button" class="btn-primary" id="mejora-btn-ir-ajustes">${tx`Elegir build en Ajustes`}</button>`);
    case 'sin-item':
      return caja(`${tx`Pulsa`} <span class="kbd">${esc(tecla)}</span> ${tx`sobre un arma, armadura o accesorio en PoE2.`}`);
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
