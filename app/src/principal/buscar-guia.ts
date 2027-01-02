// La búsqueda en el trade de una pieza de la guía: el mismo panel que «Buscar mejora» de Mi equipo, con sus mods ya puestos.
import type { ModPedido, OpcionesMejora } from '../buscar-mejora';
import type { ComparacionPieza } from '../comparar-guia';
import { tx } from '../i18n';
import { traducirHueco } from '../mejora';
import { crearBuscarMejora, type FaseMejora, type ModsHueco, type OpcionesBuscarMejora, type ResultadoMejora } from './buscar-mejora-vista';

export interface OpcionesBuscarGuia
  extends Pick<OpcionesBuscarMejora, 'mods' | 'pseudos' | 'catalogo' | 'modsBase' | 'divisas' | 'icono' | 'abrirEnlace' | 'abrirOferta' | 'craftear' | 'alCarrito'> {
  /** Los mods de la pieza, con sus mínimos. No busca en el trade. */
  modsDePieza: (pieza: ComparacionPieza) => Promise<ModPedido[]>;
  buscar: (pieza: ComparacionPieza, o: OpcionesMejora, alAvanzar: (fase: FaseMejora) => void) => Promise<ResultadoMejora>;
  error: (e: unknown) => void;
}

/** Las líneas de la ficha que salen en la lista y las que ahora no se piden. */
export function clavesExcluidas(iniciales: readonly ModPedido[], mods: ModsHueco): Set<string> {
  const pedidas = new Set(mods.con.filter((m) => !m.desactivado).map((m) => m.clave));
  return new Set(iniciales.flatMap((m) => (m.clave && !pedidas.has(m.clave) ? [m.clave] : [])));
}

/** Pide o deja de pedir el mod de una línea de la ficha; si se había quitado de la lista, vuelve. */
export function alternarClave(iniciales: readonly ModPedido[], mods: ModsHueco, clave: string, pedir: boolean): ModsHueco {
  if (mods.con.some((m) => m.clave === clave)) {
    return { ...mods, con: mods.con.map((m) => (m.clave === clave ? { ...m, desactivado: !pedir } : m)) };
  }
  const inicial = iniciales.find((m) => m.clave === clave);
  return inicial && pedir ? { ...mods, con: [...mods.con, { ...inicial }] } : mods;
}

export function crearBuscarGuia(raiz: HTMLElement, op: OpcionesBuscarGuia) {
  let pieza: ComparacionPieza | null = null;
  let iniciales: ModPedido[] = [];
  let fallida = false;
  let alExcluir: (pieza: ComparacionPieza, propias: string[], excluidas: Set<string>) => void = () => {};
  const vista = crearBuscarMejora(raiz, {
    ...op,
    ficha: document.createElement('div'),
    selectorExterno: true,
    recordarMods: false,
    idBuscador: 'bm-mod-guia',
    titulo: tx('Buscar en el trade'),
    nota: tx('Salen ofertas que cumplen la mayoría de los mods a incluir, con sus mínimos.'),
    huecos: async () => (pieza ? [{ hueco: pieza.hueco, actual: pieza.base }] : []),
    buscar: (o, alAvanzar) => op.buscar(pieza!, o, alAvanzar),
    alCambiarMods: (_hueco, mods) => {
      if (pieza && iniciales.length) alExcluir(pieza, iniciales.flatMap((m) => m.clave ?? []), clavesExcluidas(iniciales, mods));
    },
  });

  return {
    alExcluir(cb: typeof alExcluir): void {
      alExcluir = cb;
    },
    /** Pone el panel con la pieza; con la misma de antes se queda como estaba, ofertas incluidas. */
    async mostrar(nueva: ComparacionPieza, desmarcadas?: ReadonlySet<string>): Promise<void> {
      if (nueva === pieza && !fallida) return;
      pieza = nueva;
      fallida = false;
      iniciales = [];
      raiz.setAttribute('aria-label', traducirHueco(nueva.hueco));
      vista.ponerMods(nueva.hueco, { con: [], sin: [] });
      await vista.actualizar();
      try {
        const mods = await op.modsDePieza(nueva);
        if (pieza !== nueva) return;
        iniciales = mods;
        vista.ponerMods(nueva.hueco, { con: mods.map((m) => ({ ...m, ...(m.clave && desmarcadas?.has(m.clave) ? { desactivado: true } : {}) })), sin: [] });
      } catch (e) {
        if (pieza === nueva) fallida = true;
        op.error(e);
      }
    },
    /** La línea de la ficha se ha tachado o destachado. */
    alternar(clave: string, pedir: boolean): void {
      if (pieza) vista.ponerMods(pieza.hueco, alternarClave(iniciales, vista.modsDe(pieza.hueco), clave, pedir));
    },
  };
}

export type BuscarGuia = ReturnType<typeof crearBuscarGuia>;
