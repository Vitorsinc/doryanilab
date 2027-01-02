// Selector de base en Crafteo: clase, base (con imagen en cada opción) y nivel de item.
import { tx } from '../i18n';
import { claseDeBase, textoDeBase, type BasePob } from '../bases';
import { iconoBase } from '../iconos-bases';
import './base-vista.css';

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function imgBase(nombre: string): string {
  const url = iconoBase(nombre);
  return url ? `<img class="base-ico" src="${esc(url)}" alt="" loading="lazy">` : '';
}

export function crearSelectorBase(contenedor: HTMLElement, usar: (texto: string) => void) {
  let porClase = new Map<string, BasePob[]>();
  let claseActual = '';
  let baseActual = '';

  const aplicar = () => {
    const nivelInput = contenedor.querySelector<HTMLInputElement>('[name="nivel"]');
    const nivel = Math.min(100, Math.max(1, Math.round(Number(nivelInput?.value)) || 82));
    if (claseActual && baseActual) usar(textoDeBase(claseActual, baseActual, nivel));
  };

  function pintarMenuBases(): void {
    const lista = porClase.get(claseActual) ?? [];
    const menu = contenedor.querySelector<HTMLElement>('[data-base-menu]');
    const trigger = contenedor.querySelector<HTMLElement>('[data-base-trigger]');
    if (trigger) {
      trigger.innerHTML = `${imgBase(baseActual)}<span class="base-trigger-txt">${esc(baseActual)}</span><span class="base-caret" aria-hidden="true">▾</span>`;
    }
    if (menu) {
      menu.innerHTML = lista
        .map(
          (b) =>
            `<button type="button" class="base-opcion${b.nombre === baseActual ? ' is-activo' : ''}" data-base-opcion="${esc(b.nombre)}">${imgBase(b.nombre)}<span>${esc(b.nombre)}</span></button>`,
        )
        .join('');
    }
  }

  contenedor.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    if (el.name === 'clase') {
      claseActual = el.value;
      baseActual = porClase.get(claseActual)?.[0]?.nombre ?? '';
      pintarMenuBases();
      aplicar();
      return;
    }
    if (el.name === 'nivel') {
      aplicar();
    }
  });

  contenedor.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const trigger = target.closest<HTMLElement>('[data-base-trigger]');
    if (trigger) {
      const menu = contenedor.querySelector<HTMLElement>('[data-base-menu]');
      if (menu) {
        const abrir = menu.hidden;
        menu.hidden = !abrir;
        trigger.setAttribute('aria-expanded', String(abrir));
      }
      return;
    }
    const opcion = target.closest<HTMLElement>('[data-base-opcion]');
    if (opcion) {
      baseActual = opcion.dataset.baseOpcion ?? '';
      const menu = contenedor.querySelector<HTMLElement>('[data-base-menu]');
      const btn = contenedor.querySelector<HTMLElement>('[data-base-trigger]');
      if (menu) menu.hidden = true;
      btn?.setAttribute('aria-expanded', 'false');
      pintarMenuBases();
      aplicar();
      return;
    }
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
      if ((e.target as HTMLElement | null)?.closest?.('.base-picker')) return;
      const menu = contenedor.querySelector<HTMLElement>('[data-base-menu]');
      const btn = contenedor.querySelector<HTMLElement>('[data-base-trigger]');
      if (menu) menu.hidden = true;
      btn?.setAttribute('aria-expanded', 'false');
    });
  }

  return {
    cargar(bases: BasePob[], version: string): void {
      porClase = new Map();
      // De más a menos nivel: las bases buenas primero.
      for (const b of [...bases].sort((a, z) => (z.nivel ?? 0) - (a.nivel ?? 0) || a.nombre.localeCompare(z.nombre))) {
        const clase = claseDeBase(b);
        if (!clase || porClase.get(clase)?.some((x) => x.nombre === b.nombre)) continue;
        porClase.set(clase, [...(porClase.get(clase) ?? []), b]);
      }
      const clases = [...porClase.keys()].sort();
      contenedor.hidden = clases.length === 0;
      claseActual = clases[0] ?? '';
      baseActual = porClase.get(claseActual)?.[0]?.nombre ?? '';
      contenedor.innerHTML = `<div class="base-campos" title="${tx`Datos del juego: ${esc(version)}`}">
        <label>${tx`Clase`} <select name="clase">${clases.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
        <div class="base-campo-picker">
          <span>${tx`Base`}</span>
          <div class="base-picker">
            <button type="button" class="base-trigger" data-base-trigger aria-expanded="false"></button>
            <div class="base-menu" data-base-menu hidden></div>
          </div>
        </div>
        <label>iLvl <input name="nivel" type="number" min="1" max="100" value="82"></label>
      </div>`;
      pintarMenuBases();
    },
    seleccionar(clase?: string, base?: string, nivel?: number): void {
      if (!porClase.size) return;
      let nuevaClase = clase && porClase.has(clase) ? clase : '';
      let nuevaBase = '';
      if (nuevaClase) {
        const lista = porClase.get(nuevaClase) ?? [];
        const encontrada = base ? lista.find((b) => b.nombre === base) : undefined;
        nuevaBase = encontrada?.nombre ?? lista[0]?.nombre ?? '';
      } else if (base) {
        for (const [c, lista] of porClase) {
          const encontrada = lista.find((b) => b.nombre === base);
          if (encontrada) {
            nuevaClase = c;
            nuevaBase = encontrada.nombre;
            break;
          }
        }
      }
      if (!nuevaClase || !nuevaBase) return;
      claseActual = nuevaClase;
      baseActual = nuevaBase;
      const selClase = contenedor.querySelector<HTMLSelectElement>('select[name="clase"]');
      if (selClase && selClase.value !== claseActual) selClase.value = claseActual;
      const nivelInput = contenedor.querySelector<HTMLInputElement>('input[name="nivel"]');
      if (nivelInput && nivel && Number.isFinite(nivel)) {
        const clamped = String(Math.min(100, Math.max(1, Math.round(nivel))));
        if (nivelInput.value !== clamped) nivelInput.value = clamped;
      }
      pintarMenuBases();
    },
  };
}
