// Temas visuales de la aplicación, compartidos entre el overlay y la ventana principal
// (se guardan en localStorage y la otra ventana los recibe por el evento «storage»).
// El tema por defecto es «doryani»; «poe2» conserva intacta la estética original de Path of Exile 2.
import { tx } from './i18n';
import './temas.css';
import './boton-trade.css';
import './scroll.css';

export type ModoTema = 'oscuro' | 'claro';

export interface DefinicionTema {
  readonly id: IdTema;
  readonly nombre: string;
  readonly descripcion: string;
  readonly modo: ModoTema;
  /** Colores de vista previa [fondo, panel, acento, texto] para las tarjetas del selector. */
  readonly muestras: readonly [string, string, string, string];
}

export const TEMAS = [
  {
    id: 'doryani',
    nombre: 'Doryani',
    descripcion: tx('Oro vaal, plumas turquesa y gema roja'),
    modo: 'oscuro',
    muestras: ['#0E1215', '#D5C98D', '#469E97', '#D9D2BF'],
  },
  {
    id: 'poe2',
    nombre: 'Path of Exile 2',
    descripcion: tx('Obsidiana y bronce clásico del juego'),
    modo: 'oscuro',
    muestras: ['#0E0A07', '#1C150E', '#C9A04A', '#EDE2CC'],
  },
  {
    id: 'obsidiana',
    nombre: tx('Obsidiana'),
    descripcion: tx('Oscuro minimalista estilo Linear'),
    modo: 'oscuro',
    muestras: ['#0B0C0F', '#151820', '#7C8CFF', '#ECEEF2'],
  },
  {
    id: 'nordico',
    nombre: tx('Nórdico'),
    descripcion: tx('Pizarra ártica y azul glaciar'),
    modo: 'oscuro',
    muestras: ['#131822', '#1C2434', '#7EC8E3', '#E5ECF4'],
  },
  {
    id: 'esmeralda',
    nombre: tx('Bosque Nocturno'),
    descripcion: tx('Carbón profundo con acento jade'),
    modo: 'oscuro',
    muestras: ['#0C1110', '#141E1B', '#4FD198', '#E2ECE7'],
  },
  {
    id: 'papel',
    nombre: tx('Alabastro'),
    descripcion: tx('Claro limpio y luminoso moderno'),
    modo: 'claro',
    muestras: ['#F4F6F9', '#FFFFFF', '#4F46E5', '#181C24'],
  },
  {
    id: 'pergamino',
    nombre: tx('Pergamino'),
    descripcion: tx('Claro cálido editorial sin fatiga visual'),
    modo: 'claro',
    muestras: ['#F3EDE2', '#FBF8F2', '#9C6624', '#241D16'],
  },
] as const;

export type IdTema = (typeof TEMAS)[number]['id'];

export const CLAVE_TEMA = 'onmypath.tema';
export const TEMA_POR_DEFECTO: IdTema = 'doryani';

export function esTema(v: unknown): v is IdTema {
  return TEMAS.some((t) => t.id === v);
}

export function definicionTema(id: IdTema): DefinicionTema {
  return TEMAS.find((t) => t.id === id) ?? TEMAS[0];
}

export function leerTema(almacen: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): IdTema {
  try {
    const v = almacen?.getItem(CLAVE_TEMA);
    return esTema(v) ? v : TEMA_POR_DEFECTO;
  } catch {
    return TEMA_POR_DEFECTO;
  }
}

export function aplicarTema(id: IdTema): void {
  const def = definicionTema(id);
  const root = document.documentElement;
  root.dataset.tema = def.id;
  root.dataset.modoTema = def.modo;
}

export function guardarTema(id: IdTema): void {
  try {
    localStorage.setItem(CLAVE_TEMA, id);
  } catch {
    /* sin almacenamiento: solo se aplica en esta ventana */
  }
  aplicarTema(id);
}

/** Aplica el tema guardado y sincroniza cambios realizados desde la otra ventana. */
export function iniciarTema(alCambiar?: (id: IdTema) => void): void {
  aplicarTema(leerTema());
  window.addEventListener('storage', (ev) => {
    if (ev.key !== CLAVE_TEMA) return;
    const id = esTema(ev.newValue) ? ev.newValue : TEMA_POR_DEFECTO;
    aplicarTema(id);
    alCambiar?.(id);
  });
}

/** Renderiza las tarjetas compactas del selector de temas para la ventana principal. */
export function renderSelectorTemas(activo: IdTema): string {
  return TEMAS.map((t) => {
    const [bg, panel, acento] = t.muestras;
    const marcado = t.id === activo;
    return `<button type="button" class="tema-card${marcado ? ' is-active' : ''}" data-tema-id="${t.id}" aria-pressed="${marcado ? 'true' : 'false'}" title="${t.descripcion}">
      <span class="tema-swatch" style="background:${bg};border-color:${acento}66" aria-hidden="true">
        <span class="tema-swatch-panel" style="background:${panel}"></span>
        <span class="tema-swatch-accent" style="background:${acento}"></span>
      </span>
      <span class="tema-nombre">${t.nombre}</span>
    </button>`;
  }).join('');
}
