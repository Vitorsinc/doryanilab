// Loot de cada mapa: lo que hay de más en el inventario al volver respecto a como estaba al salir. El núcleo lee el
// inventario en el escondite o la ciudad (inventario.rs) y aquí se guardan la primera y la última lectura de cada visita.
import { claveMapa, tipoArea, type DatosSesion, type EventoArea } from './sesion';

export const CLAVE_LOOT = 'onmypath.loot';
/** Visitas al escondite que se conservan. */
const MAX_VISITAS = 80;

export type ModoLoot = 'no' | 'tecla' | 'auto';

export function leerModoLoot(v: unknown): ModoLoot {
  return v === 'tecla' || v === 'auto' ? v : 'no';
}

/** Lo que manda el núcleo en `inventario-leido`. */
export interface InventarioLeido {
  zona: EventoArea;
  objetos: { nombre: string; tipo: string; valor: number; cantidad: number | null; dudoso: boolean }[];
  sin_identificar: number;
}

export interface ObjetoLoot {
  nombre: string;
  tipo: string;
  cantidad: number;
  /** Precio de una unidad, en la divisa primaria de poe.ninja, cuando se leyó. */
  valor: number;
}

/** Contenido del inventario en un momento. */
export interface FotoInventario {
  fecha: string;
  objetos: ObjetoLoot[];
  /** Objetos con un número que no se entiende («tipo|nombre»): no se pueden comparar. */
  ilegibles: string[];
  /** Objetos que pueden ser varios con precios muy distintos. */
  dudosos: number;
  /** Casillas con algo sin precio o que no se reconoce (equipo raro). */
  sinIdentificar: number;
}

interface Visita {
  primera: FotoInventario;
  ultima: FotoInventario;
}

export interface RegistroLoot {
  liga: string;
  /** Por la hora a la que se entró en la zona, según el registro del juego. */
  visitas: Record<string, Visita>;
}

export interface LootMapa {
  valor: number;
  /** De más a menos valor. */
  objetos: ObjetoLoot[];
  /** Objetos nuevos que no se suman: precio dudoso o cantidad ilegible. */
  dudosos: number;
  sinIdentificar: number;
  /** Mapas a los que corresponde: más de uno si entre ellos no se abrió el inventario. */
  mapas: string[];
}

export interface LootSesion {
  /** Por mapa (`claveMapa`). Si cubre varios, está en el último. */
  porMapa: Map<string, LootMapa>;
  total: number;
  /** Mapas con loot medido. */
  cubiertos: Set<string>;
  ultimaLectura: string | null;
}

type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

function almacenPorDefecto(): Almacen | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}

const claveObjeto = (o: { nombre: string; tipo: string }) => `${o.tipo}|${o.nombre}`;

export function fotoDe(lectura: InventarioLeido, fecha: Date = new Date()): FotoInventario {
  const suma = new Map<string, ObjetoLoot>();
  const ilegibles = new Set<string>();
  let dudosos = 0;
  for (const { nombre, tipo, valor, cantidad, dudoso } of lectura.objetos) {
    const clave = claveObjeto({ nombre, tipo });
    if (dudoso) dudosos++;
    else if (cantidad === null) ilegibles.add(clave);
    else suma.set(clave, { nombre, tipo, valor, cantidad: (suma.get(clave)?.cantidad ?? 0) + cantidad });
  }
  return { fecha: fecha.toISOString(), objetos: [...suma.values()], ilegibles: [...ilegibles], dudosos, sinIdentificar: lectura.sin_identificar };
}

/** Sin `liga`, el registro guardado sea de la que sea. */
export function leerRegistroLoot(liga?: string, almacen = almacenPorDefecto()): RegistroLoot {
  try {
    const o = JSON.parse(almacen?.getItem(CLAVE_LOOT) ?? 'null') as RegistroLoot | null;
    if (o && (liga === undefined || o.liga === liga) && o.visitas && typeof o.visitas === 'object') return o;
  } catch {
    // Valor no válido: se empieza de cero.
  }
  return { liga: liga ?? '', visitas: {} };
}

/** Guarda una lectura. En cada visita solo importan la primera (la vuelta del mapa) y la última (la salida al siguiente). */
export function guardarInventario(liga: string, lectura: InventarioLeido, fecha: Date = new Date(), almacen = almacenPorDefecto()): void {
  const registro = leerRegistroLoot(liga, almacen);
  const foto = fotoDe(lectura, fecha);
  const { hora } = lectura.zona;
  registro.visitas[hora] = { primera: registro.visitas[hora]?.primera ?? foto, ultima: foto };
  // «2026/12/22 10:15:00» se ordena bien como texto.
  const horas = Object.keys(registro.visitas).sort().slice(-MAX_VISITAS);
  registro.visitas = Object.fromEntries(horas.map((h) => [h, registro.visitas[h]]));
  try {
    almacen?.setItem(CLAVE_LOOT, JSON.stringify(registro));
  } catch {
    // Sin espacio: se pierde esta lectura, no la app.
  }
}

/** Lo que hay de más en `despues`, con los precios de ese momento. */
export function compararInventarios(antes: FotoInventario, despues: FotoInventario): Omit<LootMapa, 'mapas'> {
  const previas = new Map(antes.objetos.map((o) => [claveObjeto(o), o.cantidad]));
  const ilegibles = new Set([...antes.ilegibles, ...despues.ilegibles]);
  const objetos = despues.objetos
    .filter((o) => !ilegibles.has(claveObjeto(o)))
    .map((o) => ({ ...o, cantidad: o.cantidad - (previas.get(claveObjeto(o)) ?? 0) }))
    .filter((o) => o.cantidad > 0);
  return {
    ...resumir(objetos),
    dudosos: Math.max(0, despues.dudosos - antes.dudosos) + ilegibles.size,
    sinIdentificar: Math.max(0, despues.sinIdentificar - antes.sinIdentificar),
  };
}

function resumir(objetos: ObjetoLoot[]): { valor: number; objetos: ObjetoLoot[] } {
  const total = (o: ObjetoLoot) => o.valor * o.cantidad;
  return { valor: objetos.reduce((s, o) => s + total(o), 0), objetos: objetos.sort((a, b) => total(b) - total(a)) };
}

function sumar(a: LootMapa | undefined, b: LootMapa): LootMapa {
  if (!a) return b;
  const objetos = new Map<string, ObjetoLoot>();
  for (const o of [...a.objetos, ...b.objetos]) {
    const previo = objetos.get(claveObjeto(o));
    const cantidad = (previo?.cantidad ?? 0) + o.cantidad;
    // Precio medio, para que el detalle sume lo mismo que el total.
    const valor = ((previo?.cantidad ?? 0) * (previo?.valor ?? 0) + o.cantidad * o.valor) / cantidad;
    objetos.set(claveObjeto(o), { ...o, cantidad, valor });
  }
  return {
    ...resumir([...objetos.values()]),
    dudosos: a.dudosos + b.dudosos,
    sinIdentificar: a.sinIdentificar + b.sinIdentificar,
    mapas: [...new Set([...a.mapas, ...b.mapas])],
  };
}

/** Loot de los mapas de la sesión. Los que no tienen una lectura antes y otra después no aparecen. */
export function lootDeSesion(sesion: DatosSesion, registro: RegistroLoot): LootSesion {
  const porMapa = new Map<string, LootMapa>();
  let antes: FotoInventario | null = null;
  let pendientes: string[] = [];
  let ultimaLectura: string | null = null;
  for (const ev of sesion.areas) {
    const tipo = tipoArea(ev.area);
    if (tipo === 'escondite' || tipo === 'ciudad') {
      const visita = registro.visitas[ev.hora];
      if (!visita) continue;
      if (antes && pendientes.length) {
        const mapa = pendientes[pendientes.length - 1];
        porMapa.set(mapa, sumar(porMapa.get(mapa), { ...compararInventarios(antes, visita.primera), mapas: pendientes }));
      }
      antes = visita.ultima;
      pendientes = [];
      ultimaLectura = visita.ultima.fecha;
    } else if (tipo === 'mapas' && /^Map/i.test(ev.area)) {
      const clave = claveMapa(ev);
      pendientes = [...pendientes.filter((p) => p !== clave), clave];
    } else if (!pendientes.length) {
      // Campaña u otra zona sin pasar por un mapa: lo que se recoja ahí no es loot del siguiente.
      antes = null;
    }
  }
  const lista = [...porMapa.values()];
  return {
    porMapa,
    total: lista.reduce((s, l) => s + l.valor, 0),
    cubiertos: new Set(lista.flatMap((l) => l.mapas)),
    ultimaLectura,
  };
}

/** Loot por hora dentro de los mapas medidos. null si suman muy poco tiempo. */
export function lootPorHora(loot: LootSesion, mapas: readonly { clave: string; segundos: number }[]): number | null {
  const segundos = mapas.filter((m) => loot.cubiertos.has(m.clave)).reduce((s, m) => s + m.segundos, 0);
  return segundos >= 60 ? loot.total / (segundos / 3600) : null;
}
