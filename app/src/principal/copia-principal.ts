// Pestaña «Copiar un item» de Craft: guarda el item que se copia, calcula sus dos rutas y sigue al item del juego.
// Es independiente del planificador: ni lee ni cambia su plan.
import { modsDeBase } from '../bases';
import { analizarCrafteo, type EstadoCrafteo } from '../crafteo';
import { tx } from '../i18n';
import { parsearItem, type Item } from '../item';
import { guardarCopia, leerCopia, planDeVisto, type Copia, type PeticionVisto } from '../item-visto';
import { redondear, type Ninja } from '../ninja';
import { coincidePlan, crearCalculadora, formatearEn, iconoDeNinja, peticionPlan } from '../plan-calculo';
import { itemObjetivo } from '../planificador';
import { copiaHtml, mereceComodo, type DatosCopia, type Ruta } from './copia-vista';
import { CLAVE_UNIDAD, type DependenciasPlan } from './plan-principal';
import { esc, esResultadoOk, materialesHtml } from './plan-vista';

export type DependenciasCopia = Omit<DependenciasPlan, 'alCambiar'>;

/** Para la ruta de menos trabajo, cada orbe pesa además esta parte de lo que cuesta la ruta más barata. */
const PESO_ESFUERZO = 1 / 400;

export function crearCopia(raiz: HTMLElement, dep: DependenciasCopia) {
  const storage = dep.storage ?? localStorage;
  const calcular = crearCalculadora();
  const calcularAhora = crearCalculadora();
  const calcularSin = crearCalculadora();
  const abiertos = new Set<string>();
  let copia: Copia | null = null;
  let base: EstadoCrafteo | null = null;
  let rutas: DatosCopia['rutas'] = { minimo: null, comodo: null };
  let actual: EstadoCrafteo | null = null;
  let ultimo: Item | null = null;
  let ahora: DatosCopia['ahora'];
  let compra: DatosCopia['compra'] = { estado: 'libre' };
  let alternativas: DatosCopia['alternativas'];
  let ninja: Ninja | undefined;
  /** Peso de cada orbe en la ruta de menos trabajo. */
  let esfuerzo = 0;
  let seq = 0;
  let seqAhora = 0;
  let seqSin = 0;

  raiz.innerHTML = `<div class="panel">
      <div class="copia-pegar">
        <textarea rows="1" spellcheck="false" placeholder="${tx`Pega aquí el texto del item`}" aria-label="${tx`Pega aquí el texto del item`}"></textarea>
        <button type="button" class="btn btn-sm" data-copia="ultimo" hidden></button>
      </div>
      <p class="rec-nota" data-copia-zona="ayuda">${tx`O pulsa ⚒ en una oferta del trade: verás cómo craftear uno igual, paso a paso, y si te sale mejor comprarlo.`}</p>
      <div class="c-warn" role="alert"></div>
    </div><div data-copia-zona="todo"></div>`;
  const campo = raiz.querySelector('textarea')!;
  const boton = raiz.querySelector<HTMLButtonElement>('[data-copia="ultimo"]')!;
  const aviso = raiz.querySelector('[role="alert"]')!;
  const zona = raiz.querySelector<HTMLElement>('[data-copia-zona="todo"]')!;
  const ayuda = raiz.querySelector<HTMLElement>('[data-copia-zona="ayuda"]')!;

  const datos = (): DatosCopia | null => {
    if (!copia || !base) return null;
    const unidad = storage.getItem(CLAVE_UNIDAD) ?? '';
    return {
      copia, base, rutas, ahora, compra, alternativas, abiertos, unidad,
      elegida: copia.esfuerzo && rutas.comodo ? 'comodo' : 'minimo',
      precioVisto: copia.precio && ninja?.divisas.aPrimaria(copia.precio.cantidad, copia.precio.divisa),
      icono: iconoDeNinja(ninja),
      existencias: dep.existencias?.(),
      formatear: (v) => (ninja ? formatearEn(ninja.divisas, unidad, v) : redondear(v)),
    };
  };

  function pintar(): void {
    const d = datos();
    ayuda.hidden = !!copia;
    zona.innerHTML = d ? copiaHtml(d) : '';
  }

  const guardar = (c: Copia | null): void => {
    copia = c;
    guardarCopia(c, storage);
  };

  /** Qué hacer con el item copiado del juego, si es de la base de la ruta. */
  async function recalcularAhora(): Promise<void> {
    const mio = ++seqAhora;
    const c = actual;
    ahora = undefined;
    if (copia && ninja && c && coincidePlan(copia.plan, c)) {
      ahora = { crafteo: c, resultado: 'calculando' };
      pintar();
      const resultado = await calcularAhora(peticionPlan(c, copia.plan, ninja, { simulaciones: 1, esfuerzo: copia.esfuerzo })).catch((e: unknown) => ({ error: String(e) }));
      if (mio !== seqAhora) return;
      ahora = { crafteo: c, resultado };
    }
    pintar();
  }

  /** Cuánto costaría sin cada uno de los mods. Solo al desplegarlo: es un cálculo por mod. */
  async function calcularRenuncias(): Promise<void> {
    if (!copia || !base || !ninja || alternativas) return;
    const mio = ++seqSin;
    const { plan } = copia;
    const lista: Array<number | undefined> = (alternativas = []);
    const peticion = peticionPlan(base, plan, ninja, { simulaciones: 1 });
    for (let i = 0; i < plan.objetivos.length; i++) {
      const r = await calcularSin({ ...peticion, objetivos: plan.objetivos.filter((_, j) => j !== i) }).catch(() => undefined);
      if (mio !== seqSin) return;
      lista.push(r && !('error' in r) ? r.costeMedio : undefined);
      pintar();
    }
  }

  async function recalcular(): Promise<void> {
    const mio = ++seq;
    seqAhora++;
    seqSin++;
    rutas = { minimo: copia ? 'calculando' : null, comodo: null };
    ahora = undefined;
    alternativas = undefined;
    esfuerzo = 0;
    base = null;
    const item = copia && parsearItem(copia.texto);
    const mods = item && (await modsDeBase(item));
    if (mio !== seq) return;
    if (!copia || !item || !mods) return pintar();
    const { plan } = copia;
    base = analizarCrafteo(item, mods);
    pintar();
    try {
      ninja = await dep.ninja();
      if (mio !== seq) return;
      if (!ninja) throw new Error(tx('Sin precios de poe.ninja: prueba otra vez en unos segundos.'));
      const minimo = await calcular(peticionPlan(base, plan, ninja, { fases: true }));
      if (mio !== seq) return;
      rutas = { minimo, comodo: null };
      if (esResultadoOk(minimo)) {
        rutas.comodo = 'calculando';
        pintar();
        esfuerzo = minimo.costeMedio * PESO_ESFUERZO;
        const comodo = await calcular(peticionPlan(base, plan, ninja, { fases: true, esfuerzo }));
        if (mio !== seq) return;
        rutas.comodo = esResultadoOk(comodo) && mereceComodo(minimo, comodo) ? comodo : null;
        // Los precios cambian: el peso guardado se pone al día, y se quita si ya no hay ruta más cómoda.
        if (copia.esfuerzo) guardar({ ...copia, esfuerzo: rutas.comodo ? esfuerzo : undefined });
      }
    } catch (e) {
      if (mio !== seq) return;
      rutas = { minimo: { error: e instanceof Error ? e.message : String(e) }, comodo: null };
    }
    await recalcularAhora();
    if (mio === seq && abiertos.has('renunciar')) await calcularRenuncias();
  }

  function elegir(ruta: Ruta): void {
    if (!copia || (ruta === 'comodo') === !!copia.esfuerzo || !esResultadoOk(rutas[ruta])) return;
    guardar({ ...copia, esfuerzo: ruta === 'comodo' ? esfuerzo : undefined });
    void recalcularAhora();
  }

  async function buscar(): Promise<void> {
    if (!copia || !base || compra.estado === 'buscando') return;
    const mia: DatosCopia['compra'] = (compra = { estado: 'buscando' });
    pintar();
    let fin: DatosCopia['compra'];
    try {
      fin = { estado: 'lista', ...(await dep.buscarHecho(itemObjetivo(base.item, base.modsPob, copia.plan.objetivos))) };
    } catch (e) {
      fin = { estado: 'error', mensaje: e instanceof Error ? e.message : String(e) };
    }
    if (compra !== mia) return; // se cambió de item mientras buscaba
    compra = fin;
    pintar();
  }

  /** Empieza a copiar ese item. Devuelve el error, si lo hay. */
  async function copiar(p: PeticionVisto): Promise<string | undefined> {
    aviso.textContent = '';
    const r = await planDeVisto(p);
    if ('error' in r) {
      aviso.textContent = r.error;
      return r.error;
    }
    campo.value = '';
    compra = { estado: 'libre' };
    guardar(r);
    void recalcular();
    return undefined;
  }

  campo.addEventListener('input', () => { if (campo.value.trim()) void copiar({ texto: campo.value }); });

  raiz.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-copia], [data-plan="comprar-material"]');
    if (!el) return;
    if (el.dataset.plan) return dep.comprarMaterial?.(el.dataset.moneda!, Number(el.dataset.cantidad));
    switch (el.dataset.copia) {
      case 'ultimo': if (ultimo) void copiar({ texto: ultimo.texto }); break;
      case 'ruta': elegir(el.dataset.ruta as Ruta); break;
      case 'comprar': void buscar(); break;
      case 'enlace': e.preventDefault(); dep.abrirEnlace(el.dataset.url!); break;
      case 'borrar': guardar(null); void recalcular(); break;
      case 'quitar':
        if (!copia) break;
        compra = { estado: 'libre' };
        // Ya no es el item que se vio: lo que pedían por él no sirve para comparar.
        guardar({ ...copia, precio: undefined, plan: { ...copia.plan, objetivos: copia.plan.objetivos.filter((_, i) => i !== Number(el.dataset.i)) } });
        void recalcular();
        break;
    }
  });

  raiz.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.copia === 'unidad') {
      storage.setItem(CLAVE_UNIDAD, el.value);
      pintar();
    }
    if (el.dataset.copia === 'base' && copia) {
      const precioBaseEx = Number(el.value);
      if (!el.value || !(precioBaseEx >= 0)) return pintar();
      guardar({ ...copia, plan: { ...copia.plan, precioBaseEx } });
      void recalcular();
    }
  });

  // «toggle» no burbujea: se escucha en la captura.
  raiz.addEventListener('toggle', (e) => {
    const el = e.target as HTMLDetailsElement;
    const id = el.dataset.copiaPlegado;
    if (!id || el.open === abiertos.has(id)) return;
    if (el.open) abiertos.add(id);
    else abiertos.delete(id);
    if (id === 'renunciar' && el.open) void calcularRenuncias();
  }, true);

  copia = leerCopia(storage);

  return {
    copiar,
    /** Al abrir la pestaña: la copia de la última vez se calcula entonces y no al arrancar. */
    abrir(): void {
      if (copia && !base) void recalcular();
    },
    /** Último item copiado, sea de la base que sea. */
    ponerUltimo(item: Item | null): void {
      ultimo = item;
      boton.hidden = !item || (item.rareza !== 'Rare' && item.rareza !== 'Magic') || !item.mods.length;
      if (item) boton.innerHTML = tx`Usar ${esc(item.nombre)}`;
      boton.title = tx('El último item que copiaste');
    },
    /** Item de Craft analizado: si es de la base que se copia, dice qué toca. */
    mostrar(crafteo: EstadoCrafteo | null): void {
      if (crafteo?.item.texto === actual?.item.texto) return;
      actual = crafteo;
      if (base && ninja) void recalcularAhora();
    },
    /** Se ha leído o corregido una pestaña del stash. */
    actualizarStash(): void {
      const d = datos();
      const hueco = zona.querySelector('[data-copia-zona="materiales"]');
      const r = d?.rutas[d.elegida];
      if (d && hueco && r) hueco.innerHTML = materialesHtml({ ...d, crafteo: d.base, plan: d.copia.plan, resultado: r });
    },
  };
}
