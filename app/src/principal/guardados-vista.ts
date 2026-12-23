// Pestaña «Guardados» de Crafteo: guardar el plan actual con un nombre y volver a abrir los anteriores.
import { tx } from '../i18n';
import { borrarCrafteo, guardarCrafteo, leerCrafteos, MAX_NOMBRE, renombrarCrafteo, type CrafteoGuardado } from '../crafteos-guardados';
import type { PlanGuardado } from '../planificador';

export interface OpcionesGuardados {
  /** El plan que hay ahora en el planificador, con el nivel de su item. */
  actual: () => { plan: PlanGuardado; nivel?: number } | null;
  abrir: (c: CrafteoGuardado) => void;
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function guardadosHtml(lista: readonly CrafteoGuardado[], actual: PlanGuardado | null): string {
  const filas = lista.map((c) => `<tr data-guardado="${esc(c.nombre)}">
    <td><input type="text" name="nombre" value="${esc(c.nombre)}" maxlength="${MAX_NOMBRE}" aria-label="${tx`Nombre`}"></td>
    <td>${esc(c.plan.base)}</td><td class="num">${c.plan.objetivos.length}</td>
    <td class="ta-r"><button type="button" class="btn btn-sm" data-accion="abrir">${tx`Abrir`}</button>
      <button type="button" class="plan-quitar" data-accion="borrar" title="${tx`Borrar`}" aria-label="${tx`Borrar`}">✕</button></td></tr>`).join('');
  return `${actual
    ? `<form class="rec-filtros"><input type="text" name="nuevo" maxlength="${MAX_NOMBRE}" placeholder="${tx`Nombre para el plan de ${esc(actual.base)}`}" aria-label="${tx`Nombre`}">
      <button type="submit" class="btn btn-sm btn-primary">${tx`Guardar`}</button></form>`
    : `<p class="rec-nota">${tx`Haz un plan en «Planificador» y guárdalo aquí con un nombre.`}</p>`}
    <p class="rec-nota" data-aviso hidden></p>
    ${lista.length ? `<div class="table-wrap"><table class="poe-table"><thead><tr><th>${tx`Nombre`}</th><th>${tx`Base`}</th><th>${tx`Mods`}</th><th></th></tr></thead><tbody>${filas}</tbody></table></div>` : ''}`;
}

export function crearGuardados(hueco: HTMLElement, op: OpcionesGuardados) {
  const pintar = (): void => { hueco.innerHTML = guardadosHtml(leerCrafteos(), op.actual()?.plan ?? null); };
  const avisar = (texto: string): void => {
    const p = hueco.querySelector<HTMLElement>('[data-aviso]')!;
    p.textContent = texto;
    p.hidden = false;
  };
  const nombreDe = (el: Element): string => el.closest<HTMLElement>('[data-guardado]')?.dataset.guardado ?? '';

  hueco.addEventListener('submit', (e) => {
    e.preventDefault();
    const actual = op.actual();
    const nombre = hueco.querySelector<HTMLInputElement>('[name="nuevo"]')!.value;
    if (!actual || !guardarCrafteo(nombre, actual.plan, actual.nivel)) return avisar(tx('Escribe un nombre.'));
    pintar();
  });
  hueco.addEventListener('change', (e) => {
    const campo = e.target as HTMLInputElement;
    if (campo.name !== 'nombre') return;
    const hecho = renombrarCrafteo(nombreDe(campo), campo.value);
    pintar();
    if (!hecho) avisar(tx('Ese nombre está vacío o ya lo tiene otro crafteo.'));
  });
  hueco.addEventListener('click', (e) => {
    const boton = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-accion]');
    if (!boton) return;
    const nombre = nombreDe(boton);
    if (boton.dataset.accion === 'abrir') {
      const c = leerCrafteos().find((x) => x.nombre === nombre);
      if (c) op.abrir(c);
    } else if (boton.dataset.seguro) {
      borrarCrafteo(nombre);
      pintar();
    } else {
      boton.dataset.seguro = '1';
      boton.textContent = tx('¿Borrar?');
      boton.title = tx('Pulsa otra vez para borrarlo');
    }
  });

  return { pintar };
}
