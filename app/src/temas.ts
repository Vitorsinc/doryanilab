// Temas visuales de la aplicación, compartidos entre el overlay y la ventana principal
// (se guardan en localStorage y la otra ventana los recibe por el evento «storage»).
// El tema por defecto conserva intacta la estética original de Path of Exile 2.
import './temas.css';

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
    id: 'poe2',
    nombre: 'Path of Exile 2',
    descripcion: 'Obsidiana y bronce clásico del juego',
    modo: 'oscuro',
    muestras: ['#0E0A07', '#1C150E', '#C9A04A', '#EDE2CC'],
  },
  {
    id: 'obsidiana',
    nombre: 'Obsidiana',
    descripcion: 'Oscuro minimalista estilo Linear',
    modo: 'oscuro',
    muestras: ['#0B0C0F', '#151820', '#7C8CFF', '#ECEEF2'],
  },
  {
    id: 'nordico',
    nombre: 'Nórdico',
    descripcion: 'Pizarra ártica y azul glaciar',
    modo: 'oscuro',
    muestras: ['#131822', '#1C2434', '#7EC8E3', '#E5ECF4'],
  },
  {
    id: 'esmeralda',
    nombre: 'Bosque Nocturno',
    descripcion: 'Carbón profundo con acento jade',
    modo: 'oscuro',
    muestras: ['#0C1110', '#141E1B', '#4FD198', '#E2ECE7'],
  },
  {
    id: 'papel',
    nombre: 'Alabastro',
    descripcion: 'Claro limpio y luminoso moderno',
    modo: 'claro',
    muestras: ['#F4F6F9', '#FFFFFF', '#4F46E5', '#181C24'],
  },
  {
    id: 'pergamino',
    nombre: 'Pergamino',
    descripcion: 'Claro cálido editorial sin fatiga visual',
    modo: 'claro',
    muestras: ['#F3EDE2', '#FBF8F2', '#9C6624', '#241D16'],
  },
] as const;

export type IdTema = (typeof TEMAS)[number]['id'];

export const CLAVE_TEMA = 'onmypath.tema';
export const TEMA_POR_DEFECTO: IdTema = 'poe2';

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

/** Renderiza las tarjetas visuales del selector de temas para la ventana principal. */
export function renderSelectorTemas(activo: IdTema): string {
  return TEMAS.map((t) => {
    const [bg, panel, acento, texto] = t.muestras;
    const marcado = t.id === activo;
    const etiquetaModo = t.modo === 'claro' ? 'Claro' : 'Oscuro';
    return `<button type="button" class="tema-card${marcado ? ' is-active' : ''}" data-tema-id="${t.id}" aria-pressed="${marcado ? 'true' : 'false'}">
      <div class="tema-preview" style="background:${bg};border-color:${acento}44" aria-hidden="true">
        <div class="tema-preview-bar" style="background:${panel};border-bottom-color:${acento}33">
          <span class="tema-dot" style="background:${acento}"></span>
          <span class="tema-line" style="background:${texto}99"></span>
        </div>
        <div class="tema-preview-body">
          <span class="tema-chip" style="background:${panel};border-color:${acento}66;color:${texto}"></span>
          <span class="tema-chip-sm" style="background:${acento}"></span>
        </div>
      </div>
      <div class="tema-meta">
        <div class="tema-head">
          <span class="tema-nombre">${t.nombre}</span>
          <span class="tema-modo ${t.modo === 'claro' ? 'is-claro' : 'is-oscuro'}">${etiquetaModo}</span>
        </div>
        <span class="tema-desc">${t.descripcion}</span>
      </div>
    </button>`;
  }).join('');
}
