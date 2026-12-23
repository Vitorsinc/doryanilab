// Campo «qué objeto es» de un hueco del stash: objetos que pueden ir en él y su lista desplegable con iconos.
import pestanas from '../../src-tauri/datos/stash/pestanas.json';
import { esc } from './plan-vista';
import { tx } from '../i18n';

export interface ObjetoStash { nombre: string; tipo: string; icono?: string }

type Hueco = [x: number, y: number, lado: number, tipo: string, objeto: string | null];
const PESTANAS = pestanas as unknown as { id: string; huecos: Hueco[] }[];
const clave = (nombre: string) => nombre.toLowerCase();
/** Objetos que tienen su hueco en alguna pestaña: el juego los guarda ahí. */
const conHueco = (huecos: Hueco[]) => new Set(huecos.flatMap((h) => (h[4] ? [clave(h[4])] : [])));
const HUECOS = PESTANAS.flatMap((p) => p.huecos);
const CON_HUECO = conHueco(HUECOS);
const CON_HUECO_SEGURO = conHueco(HUECOS.filter((h) => h[3] === 'fijo'));
/** Van al final en los huecos libres: son muchas y es raro dejarlas ahí. */
const GEMAS = ['UncutGems', 'LineageSupportGems'];

/**
 * Objetos que pueden ir en un hueco: los que no tienen sitio propio y, si el hueco es de una pestaña concreta, solo los de
 * sus mismos tipos.
 */
export function objetosParaHueco<T extends ObjetoStash>(pestana: string, casilla: string, objetos: T[]): T[] {
  const huecos = PESTANAS.find((p) => p.id === pestana)?.huecos ?? [];
  const tipo = huecos.find((h) => `${h[0]},${h[1]}` === casilla)?.[3];
  const libre = tipo === undefined || tipo === 'libre';
  const sinSitio = objetos.filter((o) => !(libre ? CON_HUECO : CON_HUECO_SEGURO).has(clave(o.nombre)));
  const enOrden = (a: T, b: T) =>
    GEMAS.indexOf(a.tipo) - GEMAS.indexOf(b.tipo) || a.nombre.localeCompare(b.nombre, 'en', { numeric: true });
  if (libre) return sinSitio.sort(enOrden);
  const nombres = conHueco(huecos);
  const tipos = new Set(objetos.filter((o) => nombres.has(clave(o.nombre))).map((o) => o.tipo));
  return sinSitio.filter((o) => tipos.has(o.tipo)).sort(enOrden);
}

/** Los que contienen todas las palabras escritas: primero los del hueco y después cualquier otro. */
export function buscarObjetos<T extends ObjetoStash>(texto: string, delHueco: T[], todos: T[]): T[] {
  const palabras = clave(texto).split(/\s+/).filter(Boolean);
  if (!palabras.length) return delHueco;
  const coincide = (o: T) => palabras.every((p) => clave(o.nombre).includes(p));
  const propios = delHueco.filter(coincide);
  const vistos = new Set(propios.map((o) => o.nombre));
  return [...propios, ...todos.filter((o) => !vistos.has(o.nombre) && coincide(o))];
}

export interface FuenteObjetos {
  todos: () => ObjetoStash[];
  /** Pestaña abierta («currency»…). */
  pestana: () => string;
  /** Objetos reconocidos por su dibujo en ese hueco, si hay varios. */
  posibles: (casilla: string) => string[];
  icono: (o: { nombre: string; icono?: string }) => string;
}

/** Hace funcionar los campos `.stash-objeto` que haya dentro de `raiz`, también los que se pinten después. */
export function iniciarCampoObjeto(raiz: HTMLElement, fuente: FuenteObjetos): void {
  const menu = document.createElement('div');
  menu.className = 'desp-menu stash-objeto-menu';
  menu.id = 'stash-objeto-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', tx('Objeto'));
  menu.setAttribute('popover', 'manual'); // por encima de todo: la tabla tiene scroll y lo recortaría
  document.body.append(menu);
  let campo: HTMLInputElement | null = null;
  let marcada = -1;

  const opciones = () => [...menu.querySelectorAll<HTMLElement>('.desp-op')];
  const objetoDe = (nombre: string) => fuente.todos().find((o) => clave(o.nombre) === clave(nombre.trim()));

  const cerrar = () => {
    if (!campo) return;
    campo.setAttribute('aria-expanded', 'false');
    campo.removeAttribute('aria-activedescendant');
    campo = null;
    if (menu.isConnected) menu.hidePopover();
  };

  const ponerIcono = (entrada: HTMLInputElement) => {
    const objeto = objetoDe(entrada.value);
    entrada.closest('.stash-objeto')!.querySelector('.stash-objeto-ico')!.innerHTML = objeto ? fuente.icono(objeto) : '';
  };

  const marcar = (i: number) => {
    const ops = opciones();
    ops[marcada]?.classList.remove('is-foco');
    marcada = ops.length ? (i + ops.length) % ops.length : -1;
    const op = ops[marcada];
    if (!op) return;
    op.classList.add('is-foco');
    op.scrollIntoView({ block: 'nearest' });
    campo?.setAttribute('aria-activedescendant', op.id);
  };

  const colocar = () => {
    if (!campo) return;
    const caja = campo.getBoundingClientRect();
    const abajo = window.innerHeight - caja.bottom - 10;
    const arriba = caja.top - 10;
    const haciaArriba = abajo < 200 && arriba > abajo;
    menu.style.left = `${caja.left}px`;
    menu.style.width = `${caja.width}px`;
    menu.style.maxHeight = `${Math.min(320, haciaArriba ? arriba : abajo)}px`;
    menu.style.top = haciaArriba ? 'auto' : `${caja.bottom + 3}px`;
    menu.style.bottom = haciaArriba ? `${window.innerHeight - caja.top + 3}px` : 'auto';
  };

  /** Sin `texto` salen todos los del hueco, aunque el campo ya tenga un nombre puesto. */
  const abrir = (entrada: HTMLInputElement, texto = '') => {
    const casilla = entrada.closest<HTMLElement>('[data-casilla]')!.dataset.casilla!;
    const todos = fuente.todos();
    const posibles = fuente.posibles(casilla).flatMap((n) => objetoDe(n) ?? []);
    const delHueco = posibles.length > 1 ? posibles : objetosParaHueco(fuente.pestana(), casilla, todos);
    const lista = buscarObjetos(texto, delHueco, todos);
    const actual = clave(entrada.value.trim());
    menu.innerHTML = lista.length
      ? lista.map((o, i) => `<button type="button" class="desp-op" role="option" id="stash-objeto-${i}" tabindex="-1" aria-selected="${clave(o.nombre) === actual}" data-objeto="${esc(o.nombre)}">${fuente.icono(o)}<span class="desp-op-txt">${esc(o.nombre)}</span></button>`).join('')
      : `<div class="stash-objeto-nada">${esc(todos.length ? tx('Ningún objeto con ese nombre. Escríbelo en inglés.') : tx('Cargando precios…'))}</div>`;
    campo = entrada;
    marcada = -1;
    entrada.setAttribute('aria-expanded', 'true');
    entrada.removeAttribute('aria-activedescendant');
    colocar();
    if (!menu.matches(':popover-open')) menu.showPopover();
    menu.scrollTop = 0;
    if (texto) marcar(0);
    else menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };

  const elegir = (nombre: string) => {
    const entrada = campo;
    if (!entrada) return;
    entrada.value = nombre;
    entrada.select(); // escribir otra cosa lo sustituye
    ponerIcono(entrada);
    cerrar();
  };

  const entradaDe = (e: Event) => (e.target as Element).closest?.<HTMLInputElement>('.stash-objeto input') ?? null;
  raiz.addEventListener('focusin', (e) => {
    const entrada = entradaDe(e);
    if (entrada) abrir(entrada);
  });
  raiz.addEventListener('focusout', (e) => {
    if (entradaDe(e)) cerrar();
  });
  raiz.addEventListener('click', (e) => {
    const entrada = entradaDe(e);
    if (entrada && entrada !== campo) abrir(entrada);
  });
  raiz.addEventListener('input', (e) => {
    const entrada = entradaDe(e);
    if (!entrada) return;
    ponerIcono(entrada);
    abrir(entrada, entrada.value);
  });
  raiz.addEventListener('keydown', (e) => {
    const entrada = entradaDe(e);
    if (!entrada) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (campo) marcar(e.key === 'ArrowDown' ? marcada + 1 : Math.max(marcada, 0) - 1);
      else abrir(entrada);
    } else if (e.key === 'Enter' && campo && marcada >= 0) {
      e.preventDefault(); // elige; con la lista cerrada, Enter guarda
      elegir(opciones()[marcada].dataset.objeto!);
    } else if (e.key === 'Escape' && campo) {
      e.stopPropagation();
      cerrar();
    }
  });
  // Sin quitarle el foco al campo: al perderlo se cierra la lista.
  menu.addEventListener('mousedown', (e) => e.preventDefault());
  menu.addEventListener('click', (e) => {
    const op = (e.target as Element).closest<HTMLElement>('[data-objeto]');
    if (op) elegir(op.dataset.objeto!);
  });
  window.addEventListener('resize', cerrar);
  document.addEventListener('scroll', (e) => {
    if (e.target !== menu) colocar();
  }, true);
}
