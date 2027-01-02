// Craft: la opción que lleva una base con variantes. Etiquetas con buscador y alto limitado; al pasar por encima,
// la ficha de PoB2 de la habilidad, y al pulsar se marca la que cuenta al comparar con lo equipado.
import './variantes-vista.css';
import { tx } from '../i18n';
import { elegirVariante, nombreVariante, prefijoComun, varianteElegida } from '../variantes';
import { crearFicha, fichaGemaHtml } from './fichas-guia';

export interface FichasGemas {
  fichas?: Record<string, string[]>;
  colores?: Record<string, number>;
}

export interface OpcionesVariantes {
  icono(nombre: string): string | undefined;
  /** Fichas de PoB2 de esas habilidades; null si no hay PoB2. */
  fichas(nombres: string[]): Promise<FichasGemas | null>;
  /** Ha cambiado la opción marcada. */
  alElegir(): void;
}

/** Desde cuántas opciones hace falta buscador. */
const CON_BUSCADOR = 12;

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function variantesHtml(variantes: readonly string[], elegida: string | undefined, icono: OpcionesVariantes['icono']): string {
  const prefijo = prefijoComun(variantes);
  const resumen = elegida ?? `${prefijo} ${tx`(una de ${variantes.length})`}`.trim();
  const buscador = variantes.length >= CON_BUSCADOR
    ? `<input type="search" class="var-buscar" placeholder="${esc(tx('Buscar habilidad…'))}" aria-label="${esc(tx('Buscar habilidad…'))}">`
    : '';
  const chips = variantes.map((v) => {
    const nombre = nombreVariante(v);
    const url = icono(nombre);
    return `<button type="button" class="var-chip" data-variante="${esc(v)}" aria-pressed="${v === elegida}">${url ? `<img src="${esc(url)}" alt="" loading="lazy" draggable="false">` : ''}<span>${esc(nombre)}</span></button>`;
  }).join('');
  return `<div class="var-cabecera"><span class="c-mod var-resumen">${esc(resumen)}</span>${buscador}</div>
    <div class="var-lista">${chips}</div><div class="var-vacio c-muted" hidden>${esc(tx('Ninguna habilidad coincide.'))}</div>`;
}

export function crearVariantes(caja: HTMLElement, op: OpcionesVariantes): { mostrar(base: string, variantes: readonly string[]): void } {
  const interior = document.createElement('div');
  caja.append(interior);
  const ficha = crearFicha(caja);
  let base = '';
  let variantes: readonly string[] = [];
  let pedidas: Promise<FichasGemas | null> | undefined;
  let sobre: HTMLElement | null = null;
  let espera: ReturnType<typeof setTimeout> | undefined;

  const pintar = (): void => {
    const lista = interior.querySelector('.var-lista');
    const arriba = lista?.scrollTop ?? 0;
    const texto = interior.querySelector<HTMLInputElement>('.var-buscar')?.value ?? '';
    interior.innerHTML = variantesHtml(variantes, varianteElegida(base), op.icono);
    const buscar = interior.querySelector<HTMLInputElement>('.var-buscar');
    if (buscar && texto) {
      buscar.value = texto;
      filtrar(texto);
    }
    const nueva = interior.querySelector('.var-lista');
    if (nueva) nueva.scrollTop = arriba;
  };

  function filtrar(texto: string): void {
    const q = texto.trim().toLowerCase();
    let quedan = 0;
    for (const chip of interior.querySelectorAll<HTMLElement>('.var-chip')) {
      chip.hidden = !chip.textContent!.toLowerCase().includes(q);
      if (!chip.hidden) quedan++;
    }
    interior.querySelector<HTMLElement>('.var-vacio')!.hidden = quedan > 0;
  }

  const aviso = (nombre: string, texto: string): string => fichaGemaHtml(nombre, [nombre, '', texto], op.icono(nombre));

  function ensenar(chip: HTMLElement, html: string): void {
    ficha.cerrar();
    // Si el último clic fue sobre esta misma etiqueta, la primera llamada solo lo olvida.
    if (!ficha.alternar(chip, html)) ficha.alternar(chip, html);
  }

  async function abrir(chip: HTMLElement): Promise<void> {
    const nombre = nombreVariante(chip.dataset.variante!);
    const nombres = variantes.map(nombreVariante);
    const peticion = (pedidas ??= op.fichas(nombres));
    ensenar(chip, aviso(nombre, tx('Cargando ficha…')));
    let html: string;
    try {
      const r = await peticion;
      if (!r && pedidas === peticion) pedidas = undefined;
      const lineas = r?.fichas?.[nombre];
      html = lineas?.length
        ? fichaGemaHtml(nombre, lineas, op.icono(nombre), r!.colores?.[nombre])
        : aviso(nombre, r ? tx('PoB2 no tiene ficha de esta habilidad.') : tx('Para ver la ficha hace falta PoB2: descárgalo en Ajustes > Builds.'));
    } catch (e) {
      if (pedidas === peticion) pedidas = undefined;
      html = aviso(nombre, String(e));
    }
    if (sobre === chip) ensenar(chip, html);
  }

  const chipDe = (e: Event): HTMLElement | null => (e.target as HTMLElement).closest<HTMLElement>('.var-chip');
  const entrar = (e: Event): void => {
    const chip = chipDe(e);
    if (!chip || chip === sobre) return;
    sobre = chip;
    clearTimeout(espera);
    espera = setTimeout(() => void abrir(chip), 150);
  };
  const salir = (e: Event): void => {
    const chip = chipDe(e);
    if (!chip || chip.contains((e as MouseEvent).relatedTarget as Node | null)) return;
    sobre = null;
    clearTimeout(espera);
    ficha.cerrar();
  };
  // Sin red o sin icono en el CDN, la etiqueta se queda solo con el nombre.
  interior.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.remove(); }, true);
  interior.addEventListener('pointerover', entrar);
  interior.addEventListener('focusin', entrar);
  interior.addEventListener('pointerout', salir);
  interior.addEventListener('focusout', salir);
  interior.addEventListener('input', (e) => filtrar((e.target as HTMLInputElement).value));
  interior.addEventListener('click', (e) => {
    const chip = chipDe(e);
    if (!chip) return;
    const linea = chip.dataset.variante!;
    elegirVariante(base, varianteElegida(base) === linea ? undefined : linea);
    sobre = null;
    clearTimeout(espera);
    ficha.cerrar();
    pintar();
    op.alElegir();
  });

  return {
    mostrar(nuevaBase, nuevas) {
      if (nuevaBase === base) return;
      base = nuevaBase;
      variantes = nuevas;
      pedidas = undefined;
      sobre = null;
      clearTimeout(espera);
      ficha.cerrar();
      interior.innerHTML = '';
      pintar();
    },
  };
}
