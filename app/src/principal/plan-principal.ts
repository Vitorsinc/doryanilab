// Planificador de la ventana principal: guarda el plan, calcula al cambiar de item y busca cuánto cuesta hecho.
import { tx } from '../i18n';
import type { EstadoCrafteo } from '../crafteo';
import type { Item } from '../item';
import { redondear, type Ninja } from '../ninja';
import { coincidePlan, crearCalculadora, formatearEn, iconoDeNinja, imagenesMonedas, peticionPlan, textoSiguiente } from '../plan-calculo';
import { CLAVE_PLAN, guardarPlan, itemObjetivo, leerPlan, type PeticionPlan, type PlanGuardado } from '../planificador';
import type { Existencias } from '../stash-materiales';
import { alternativasHtml, conectarPlan, materialesHtml, planHtml, type DatosPlan } from './plan-vista';

export interface DependenciasPlan {
  /** Precios de poe.ninja ya cargados. */
  ninja: () => Promise<Ninja | undefined>;
  buscarHecho: (objetivo: Item) => Promise<{ precio?: number; total: number; enlace: string; sinReconocer: number }>;
  /** Lo que hay en el stash leído; undefined si no se ha leído ninguna pestaña. */
  existencias?: () => Existencias | undefined;
  /** Abre la compra al por mayor de un material y lo busca. */
  comprarMaterial?: (moneda: string, cantidad: number) => void;
  abrirEnlace: (url: string) => void;
  /** Cambió el «siguiente paso»: para repintar Inicio. */
  alCambiar: () => void;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
}

const CLAVE_UNIDAD = 'onmypath.plan.moneda';
/** Con menos mods no hay de qué prescindir. */
const MIN_ALTERNATIVAS = 3;

export function crearPlanPrincipal(contenedor: HTMLElement, dep: DependenciasPlan) {
  const storage = dep.storage ?? localStorage;
  const calcular = crearCalculadora();
  const calcularSin = crearCalculadora();
  let crafteo: EstadoCrafteo | null = null;
  let resultado: DatosPlan['resultado'] = null;
  let compra: DatosPlan['compra'] = { estado: 'libre' };
  let alternativas: DatosPlan['alternativas'];
  let ninja: Ninja | undefined;
  let clave: string | undefined;
  let seq = 0;

  /** Lo que pedían por el item visto, en la divisa primaria. */
  const precioVisto = (plan: PlanGuardado | null): number | undefined => {
    const p = plan?.visto?.precio;
    return p && ninja?.divisas.aPrimaria(p.cantidad, p.divisa);
  };

  const datos = (): DatosPlan | null => {
    const plan = leerPlan(storage);
    return crafteo && {
      crafteo,
      plan,
      resultado,
      compra,
      alternativas,
      precioVisto: precioVisto(plan),
      icono: iconoDeNinja(ninja),
      existencias: dep.existencias?.(),
      unidad: storage.getItem(CLAVE_UNIDAD) ?? '',
      formatear: (v) => (ninja ? formatearEn(ninja.divisas, storage.getItem(CLAVE_UNIDAD) ?? '', v) : redondear(v)),
    };
  };

  /** Cambia solo una zona: así no se pierde lo elegido en los desplegables. */
  function pintarZona(nombre: string, html: (d: DatosPlan) => string) {
    const d = datos();
    const zona = contenedor.querySelector(`[data-plan-zona="${nombre}"]`);
    if (d && zona) zona.innerHTML = html(d);
  }

  /** Desde una base limpia, cuánto costaría sin cada uno de los mods: dice cuál es el que encarece el crafteo. */
  async function calcularAlternativas(peticion: PeticionPlan, mio: number) {
    const { objetivos } = peticion;
    if (peticion.crafteo.item.rareza !== 'Normal' || objetivos.length < MIN_ALTERNATIVAS) return;
    alternativas = { costes: [], total: objetivos.length };
    pintarZona('alternativas', alternativasHtml);
    for (let i = 0; i < objetivos.length; i++) {
      const r = await calcularSin({ ...peticion, objetivos: objetivos.filter((_, j) => j !== i), simulaciones: 1 }).catch(() => undefined);
      if (mio !== seq) return;
      alternativas.costes.push(r && !('error' in r) ? r.costeMedio : undefined);
      pintarZona('alternativas', alternativasHtml);
    }
  }

  function pintar() {
    const d = datos();
    contenedor.hidden = !d || d.crafteo.item.corrupto;
    contenedor.innerHTML = d && !contenedor.hidden ? planHtml(d) : '';
  }

  async function recalcular() {
    const mio = ++seq;
    const plan = leerPlan(storage);
    const activo = crafteo && coincidePlan(plan, crafteo);
    resultado = activo ? 'calculando' : null;
    alternativas = undefined;
    pintar();
    dep.alCambiar();
    if (!activo) return;
    let peticion: PeticionPlan | undefined;
    try {
      ninja = await dep.ninja();
      if (mio !== seq) return;
      if (!ninja) throw new Error(tx('Sin precios de poe.ninja: prueba otra vez en unos segundos.'));
      peticion = peticionPlan(crafteo!, plan!, ninja);
      const r = await calcular(peticion);
      if (mio !== seq) return;
      resultado = r;
    } catch (e) {
      if (mio !== seq) return;
      resultado = { error: e instanceof Error ? e.message : String(e) };
    }
    pintar();
    dep.alCambiar();
    if (peticion) await calcularAlternativas(peticion, mio);
  }

  async function comprarHecho() {
    const plan = leerPlan(storage);
    if (!crafteo || !coincidePlan(plan, crafteo) || compra.estado === 'buscando') return;
    const busqueda: DatosPlan['compra'] = (compra = { estado: 'buscando' });
    pintar();
    let fin: DatosPlan['compra'];
    try {
      fin = { estado: 'lista', ...(await dep.buscarHecho(itemObjetivo(crafteo.item, crafteo.modsPob, plan.objetivos))) };
    } catch (e) {
      fin = { estado: 'error', mensaje: e instanceof Error ? e.message : String(e) };
    }
    if (compra !== busqueda) return; // cambió el item o el plan mientras buscaba
    compra = fin;
    pintar();
  }

  conectarPlan(contenedor, {
    datos,
    cambiarPlan: (plan) => {
      guardarPlan(plan, storage);
      compra = { estado: 'libre' };
      void recalcular();
    },
    cambiarUnidad: (unidad) => {
      storage.setItem(CLAVE_UNIDAD, unidad);
      pintar();
    },
    comprarHecho: () => void comprarHecho(),
    comprarMaterial: (moneda, cantidad) => dep.comprarMaterial?.(moneda, cantidad),
    abrirEnlace: dep.abrirEnlace,
  });

  return {
    /** Item nuevo (o ninguno). El mismo item repetido no recalcula ni pierde lo elegido en los desplegables. */
    mostrar(nuevo: EstadoCrafteo | null): void {
      const nueva = nuevo ? `${nuevo.item.texto}|${storage.getItem(CLAVE_PLAN) ?? ''}` : '';
      if (nueva === clave) return;
      clave = nueva;
      crafteo = nuevo;
      compra = { estado: 'libre' };
      void recalcular();
    },
    /** Se ha leído o corregido una pestaña del stash. */
    actualizarStash(): void {
      pintarZona('materiales', materialesHtml);
    },
    /** Qué hacer ahora con el item mostrado, o '' si no hay plan para él. */
    siguiente(): string {
      return resultado && resultado !== 'calculando' ? textoSiguiente(resultado) : '';
    },
    /** HTML con la imagen de la currency de ese paso, o ''. */
    imagenSiguiente(): string {
      if (!resultado || resultado === 'calculando' || 'error' in resultado) return '';
      return imagenesMonedas(resultado.siguiente?.monedas ?? [], iconoDeNinja(ninja));
    },
  };
}
