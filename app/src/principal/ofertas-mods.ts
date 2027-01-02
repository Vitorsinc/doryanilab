// Cómo se reparten los mods y las propiedades de las ofertas del trade para poder compararlas. Sin DOM.
import { emparejarLineas, plantillaMod } from '../mejora';
import type { Oferta } from '../trade';

export interface RepartoOferta {
  /** Índices de todos los mods de la oferta, en el orden en que se pintan. */
  orden: number[];
  /** Índices en `misMods` de los que la oferta no tiene, en el orden del item. */
  perdidos: number[];
}

/**
 * Implícitos antes que explícitos y, en cada grupo, primero los que el item también tiene (en el orden del item) y
 * después los demás: los que se repiten en más ofertas primero y luego por plantilla. Las habilidades concedidas no
 * cuentan como pérdida (salen en las propiedades). null si la oferta no trae mods (sin identificar).
 */
export function repartirMods(
  ofertas: readonly Pick<Oferta, 'mods' | 'nImplicitos'>[],
  misMods: readonly string[],
  nMios?: number,
): Array<RepartoOferta | null> {
  const veces = new Map<string, number>();
  const emparejadas = ofertas.map((o) => {
    const mods = o.mods ?? [];
    if (!mods.length) return null;
    const n = o.nImplicitos ?? 0;
    const pareja = emparejarLineas(mods, misMods, n, nMios);
    const lineas = mods.map((texto, i) => ({ i, implicito: i < n, mio: pareja[i], plantilla: plantillaMod(texto) }));
    const extras = lineas.filter((x) => x.mio < 0);
    for (const clave of new Set(extras.map((x) => `${x.implicito}|${x.plantilla}`))) veces.set(clave, (veces.get(clave) ?? 0) + 1);
    return lineas;
  });
  return emparejadas.map((lineas) => {
    if (!lineas) return null;
    const cuantas = (x: { implicito: boolean; plantilla: string }) => veces.get(`${x.implicito}|${x.plantilla}`)!;
    const tengo = new Set(lineas.map((x) => x.mio));
    const orden = [...lineas].sort((a, b) =>
      Number(b.implicito) - Number(a.implicito)
      || Number(a.mio < 0) - Number(b.mio < 0)
      || (a.mio >= 0 ? a.mio - b.mio : cuantas(b) - cuantas(a) || a.plantilla.localeCompare(b.plantilla))
      || a.i - b.i);
    return {
      orden: orden.map((x) => x.i),
      perdidos: misMods.flatMap((m, j) => (m && !tengo.has(j) && !/^Grants Skill:/.test(m) ? [j] : [])),
    };
  });
}

/** Orden de las columnas de propiedades (las etiquetas de `propiedadesOferta`); las desconocidas van detrás. */
const ORDEN_METRICAS = ['DPS', 'Crit', 'APS', 'Armour', 'Evasion', 'ES', 'Block', 'Spirit', 'Charms', 'iLvl', 'Lvl', 'Q', 'Sockets'];

export interface MetricasOfertas {
  columnas: string[];
  /** Por posición en `ofertas`: valor de cada columna que tiene. */
  valores: Array<Map<string, string>>;
}

/**
 * «Armour 123» → columna Armour; «2S» → columna Sockets. Lo que no tenga esa forma va a una columna sin nombre (`''`),
 * al final, para no perderlo.
 */
export function metricasOfertas(ofertas: readonly Pick<Oferta, 'propiedades' | 'ilvl'>[]): MetricasOfertas {
  const valores = ofertas.map((o) => {
    const fila = new Map<string, string>();
    if (o.ilvl) fila.set('iLvl', String(o.ilvl));
    for (const p of o.propiedades ?? []) {
      const sockets = /^(\d+)S$/.exec(p);
      const par = /^(.+) (\S+)$/.exec(p);
      const [etiqueta, valor] = sockets ? ['Sockets', sockets[1]] : par ? [par[1], par[2]] : ['', p];
      const previo = fila.get(etiqueta);
      fila.set(etiqueta, previo === undefined ? valor : `${previo} ${valor}`);
    }
    return fila;
  });
  const puesto = (e: string) => {
    const i = ORDEN_METRICAS.indexOf(e);
    return i >= 0 ? i : e ? ORDEN_METRICAS.length : ORDEN_METRICAS.length + 1;
  };
  const columnas = [...new Set(valores.flatMap((f) => [...f.keys()]))].sort((a, b) => puesto(a) - puesto(b) || a.localeCompare(b));
  return { columnas, valores };
}
