// Lo que comparten el overlay y la ventana principal para usar el planificador: precios, hilo de cálculo
// y el texto del «siguiente paso».
import { IDIOMA, LOCAL, PCT, tx } from './i18n';
import { precioMoneda, type EstadoCrafteo, type RespuestaModsPob } from './crafteo';
import { MONEDAS_EMULADOR, OMENS_EMULADOR, type FamiliaOrbe } from './emulador';
import { materialesDe, OMENS_MATERIALES } from './emulador-materiales';
import { iconosCargados, urlIconoSegura } from './iconos';
import { CDN_BASES } from './iconos-bases';
import { abreviar, redondear, type Ninja } from './ninja';
import { monedasDelPlan, planificar, type FalloPlan, type PeticionPlan, type PlanGuardado, type ResultadoPlan } from './planificador';

type Precios = Pick<Ninja, 'buscarExchange' | 'divisas'>;

/** El plan guardado es para este tipo de base. */
export function coincidePlan(plan: PlanGuardado | null, c: EstadoCrafteo): plan is PlanGuardado {
  return !!plan && plan.objetivos.length > 0 && plan.base === c.modsPob.base && plan.clase === c.item.clase;
}

export function peticionPlan(crafteo: EstadoCrafteo, plan: PlanGuardado, ninja: Precios, extra: Pick<PeticionPlan, 'simulaciones' | 'esfuerzo' | 'fases'> = {}): PeticionPlan {
  const precios: Record<string, number> = {};
  for (const nombre of monedasDelPlan(crafteo.modsPob, crafteo.item.clase)) {
    const precio = precioMoneda(nombre, ninja);
    if (precio !== undefined) precios[nombre] = precio;
  }
  // El precio de la base se guarda en exaltados: la divisa primaria cambia según la liga.
  const precioBase = ninja.divisas.aPrimaria(plan.precioBaseEx, 'exalted') ?? plan.precioBaseEx / 300;
  return { crafteo, objetivos: plan.objetivos, evitar: plan.evitar, precios, precioBase, ...extra };
}

/** Calculadora de un solo plan a la vez: pedir otro cancela el anterior, cuya promesa no llega a resolverse. */
export function crearCalculadora(): (p: PeticionPlan) => Promise<ResultadoPlan | FalloPlan> {
  let hilo: Worker | undefined;
  return (p) => {
    hilo?.terminate();
    if (typeof Worker === 'undefined') {
      return Promise.resolve(planificar(p.crafteo, p.objetivos, { precio: (n) => p.precios[n], precioBase: p.precioBase, evitar: p.evitar, simulaciones: p.simulaciones, esfuerzo: p.esfuerzo, fases: p.fases }));
    }
    const nuevo = (hilo = new Worker(new URL('./plan.worker.ts', import.meta.url), { type: 'module', name: IDIOMA }));
    return new Promise((resolver) => {
      const acabar = (r: ResultadoPlan | FalloPlan) => {
        nuevo.terminate();
        resolver(r);
      };
      nuevo.onmessage = (e: MessageEvent<ResultadoPlan | FalloPlan>) => acabar(e.data);
      nuevo.onerror = (e) => acabar({ error: tx`No se ha podido calcular el plan: ${e.message}` });
      nuevo.postMessage(p);
    });
  };
}

export type IconoMoneda = (nombre: string) => string | undefined;

/** Respaldo para Omens que ya no devuelve /api/trade2/data/static ni poe.ninja (mismo CDN de poe2db usado en iconos-bases.ts). */
const ICONOS_OMEN_RESPALDO: Record<string, string> = {
  'Omen of Greater Annulment': `${CDN_BASES}/Currency/Omens/VoodooOmens1Purple.webp`,
  'Omen of Sinistral Coronation': `${CDN_BASES}/Currency/Omens/VoodooOmens1Green.webp`,
  'Omen of Dextral Coronation': `${CDN_BASES}/Currency/Omens/VoodooOmens2Green.webp`,
  'Omen of Sinistral Alchemy': `${CDN_BASES}/Currency/Omens/VoodooOmens1Red.webp`,
  'Omen of Dextral Alchemy': `${CDN_BASES}/Currency/Omens/VoodooOmens2Red.webp`,
};

function iconoDeStatic(nombre: string): string | undefined {
  const mapa = iconosCargados();
  if (mapa.size === 0) return undefined;
  const buscado = nombre.trim().toLowerCase();
  const directo = mapa.get(buscado);
  if (directo) return urlIconoSegura(directo.url);
  for (const entrada of mapa.values()) {
    if (entrada.texto.trim().toLowerCase() === buscado) return urlIconoSegura(entrada.url);
  }
  return undefined;
}

export const iconoDeNinja = (ninja?: Pick<Ninja, 'icono'>): IconoMoneda => (nombre) =>
  ninja?.icono({ rareza: 'Currency', nombre, base: '' }) ?? iconoDeStatic(nombre) ?? ICONOS_OMEN_RESPALDO[nombre];

export type DescripcionMoneda = (nombre: string) => string | undefined;

const DESC_FAMILIA_ORBE: Record<FamiliaOrbe, string> = {
  transmutation: tx('Convierte un item normal en mágico con 1 mod.'),
  augmentation: tx('Añade 1 mod a un item mágico.'),
  regal: tx('Sube un item mágico a raro añadiendo 1 mod.'),
  exalted: tx('Añade 1 mod a un item raro.'),
  chaos: tx('Quita 1 mod al azar de un item raro y añade otro.'),
  alchemy: tx('Convierte un item normal en raro con 4 mods.'),
  annulment: tx('Quita 1 mod al azar de un item mágico o raro.'),
};

const DESC_EXTRA: Record<string, string> = {
  'Divine Orb': tx('Vuelve a tirar los valores numéricos de los mods.'),
  'Fracturing Orb': tx('Fija 1 mod al azar de un item raro (requiere 4 mods o más).'),
};

/** Qué hace una moneda, omen o material de crafteo (usando la base actual si está disponible). */
export function descripcionMoneda(
  nombre: string,
  modsPob?: RespuestaModsPob,
  nivelItem?: number,
): string | undefined {
  const orbe = MONEDAS_EMULADOR.find((m) => m.nombre === nombre);
  if (orbe) {
    const base = DESC_FAMILIA_ORBE[orbe.familia];
    return orbe.nivelMinimo > 0 ? `${base} (${tx`nivel mín. ${orbe.nivelMinimo}`})` : base;
  }
  const extra = DESC_EXTRA[nombre];
  if (extra) return extra;
  const omen = OMENS_EMULADOR.find((o) => o.nombre === nombre) ?? OMENS_MATERIALES.find((o) => o.nombre === nombre);
  if (omen) return omen.descripcion;
  if (modsPob) {
    const mat = materialesDe(modsPob, nivelItem ?? modsPob.nivelItem).find((m) => m.nombre === nombre);
    if (mat) return mat.detalle;
  }
  return undefined;
}

const escAttr = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Imágenes de las monedas de una acción; las que no tienen icono se omiten (el nombre ya va escrito). */
export function imagenesMonedas(monedas: string[], icono?: IconoMoneda, descripcion?: DescripcionMoneda): string {
  return monedas
    .map((m) => {
      const url = icono?.(m);
      if (!url) return '';
      const desc = descripcion?.(m);
      const tip = desc
        ? ` data-tip-titulo="${escAttr(m)}" data-tip-desc="${escAttr(desc)}" aria-label="${escAttr(`${m}: ${desc}`)}"`
        : '';
      return `<img class="moneda-ico" src="${escAttr(url)}" alt="" draggable="false"${tip}>`;
    })
    .join('');
}

/** Precio en la moneda elegida (id de poe.ninja); '' o sin cambio conocido, la automática. */
export function formatearEn(divisas: Ninja['divisas'], unidad: string, valorPrimaria: number): string {
  const tasa = unidad ? divisas.tasas.get(unidad) : undefined;
  if (!tasa) return divisas.formatear(valorPrimaria);
  const v = valorPrimaria * tasa;
  // Por debajo de 1 (divines), dos cifras significativas: con dos decimales saldría «0».
  const cifra = v > 0 && v < 1 ? v.toLocaleString(LOCAL, { maximumSignificantDigits: 2 }) : redondear(v);
  return `${cifra} ${abreviar(unidad)}`;
}

/** Una línea con qué hacer ahora con este item. */
export function textoSiguiente(r: ResultadoPlan | FalloPlan): string {
  if ('error' in r) return r.error;
  if (r.completo) return tx('Objetivo conseguido');
  const s = r.siguiente!;
  if (s.reinicio) return tx('Siguiente: empezar con otra base');
  const prob = s.probObjetivo >= 0.995 ? tx('seguro') : s.probObjetivo > 0 ? `${Math.max(1, Math.round(s.probObjetivo * 100))}${PCT}` : '';
  return tx`Siguiente: ${s.accion}${prob ? ` (${prob})` : ''}`;
}
