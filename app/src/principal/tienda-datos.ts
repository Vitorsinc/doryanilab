// «Tu tienda»: junta los anuncios leídos con sus tasaciones y busca en el trade lo que se pide.
// Solo gasta búsquedas al pulsar un botón, una detrás de otra, y para en cuanto una falla.
import type { ListadoStash } from '../stash';
import { analizarTienda, type Anuncio, guardarTasacion, leerTasaciones, pendientesCaros, type Tasacion } from '../tienda';
import type { Ninja } from '../ninja';

export interface EstadoTienda {
  anuncios: Anuncio[];
  /** Claves que se están buscando ahora mismo. */
  buscando: string[];
  /** Avance de «tasar los más caros». */
  progreso?: { hechos: number; total: number };
  /** Tasaciones que han fallado, por clave. */
  errores: Record<string, string>;
  /** Lo que ha cortado la tanda, si algo la ha cortado. */
  error?: string;
}

export interface OpcionesTienda {
  /** Anuncios de la última lectura; también dice de qué liga y cuenta son. */
  lectura: () => { liga: string; cuenta: string; items: readonly ListadoStash[] };
  ninja: () => Ninja | undefined;
  /** Busca en el trade lo parecido a ese item. Una búsqueda por llamada. */
  tasar: (item: ListadoStash, liga: string, cuenta: string) => Promise<Tasacion>;
  alCambiar: () => void;
}

const mensaje = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export function crearTienda(op: OpcionesTienda) {
  let buscando: string | null = null;
  let progreso: EstadoTienda['progreso'];
  let error: string | undefined;
  let parar = false;
  let errores: Record<string, string> = {};

  const analizar = (): Anuncio[] => {
    const ninja = op.ninja();
    const { liga, items } = op.lectura();
    return ninja ? analizarTienda(items, ninja, leerTasaciones(liga)) : [];
  };

  /** Devuelve si ha ido bien. Lo que tarda se apunta en la liga y la cuenta con las que empezó. */
  async function tasarUno(a: Anuncio): Promise<boolean> {
    const { liga, cuenta } = op.lectura();
    buscando = a.clave;
    delete errores[a.clave];
    op.alCambiar();
    try {
      guardarTasacion(liga, a.clave, await op.tasar(a.item, liga, cuenta));
      return true;
    } catch (e) {
      errores[a.clave] = mensaje(e);
      return false;
    } finally {
      buscando = null;
      op.alCambiar();
    }
  }

  return {
    estado: (): EstadoTienda => ({
      anuncios: analizar(),
      buscando: buscando ? [buscando] : [],
      errores: { ...errores },
      ...(progreso ? { progreso: { ...progreso } } : {}),
      ...(error ? { error } : {}),
    }),

    async tasar(clave: string): Promise<void> {
      if (buscando || progreso) return;
      const a = analizar().find((x) => x.clave === clave);
      if (!a) return;
      error = undefined;
      await tasarUno(a);
    },

    async tasarCaros(): Promise<void> {
      if (buscando || progreso) return;
      const lista = pendientesCaros(analizar());
      if (!lista.length) return;
      const { liga, cuenta } = op.lectura();
      parar = false;
      error = undefined;
      errores = {};
      progreso = { hechos: 0, total: lista.length };
      try {
        for (const a of lista) {
          const ahora = op.lectura();
          if (parar || ahora.liga !== liga || ahora.cuenta !== cuenta) break;
          if (!(await tasarUno(a))) {
            error = errores[a.clave];
            break; // casi siempre es el límite de GGG: seguir solo lo empeora
          }
          progreso = { hechos: progreso.hechos + 1, total: lista.length };
        }
      } finally {
        progreso = undefined;
        op.alCambiar();
      }
    },

    parar(): void {
      parar = true;
    },
  };
}
