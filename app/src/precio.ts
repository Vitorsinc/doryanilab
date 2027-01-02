// Decide de dónde sale el precio de un item: poe.ninja (currency, fragmentos, runas, gemas... y únicos)
// o el trade oficial (raros, mágicos y bases normales).
import { COMA, tx } from './i18n';
import type { ModoPrecio } from './amplio';
import type { Item } from './item';
import { type Divisas, monedaMasUsada, type Ninja, type PrecioNinja } from './ninja';
import type { Filtro, Oferta } from './trade';

export type Valoracion =
  | { tipo: 'exchange'; precio: PrecioNinja; total?: number }
  | { tipo: 'unico'; variantes: PrecioNinja[] }
  | { tipo: 'trade' }
  | { tipo: 'sin-precio'; motivo: string };

export async function valorar(item: Item, ninja: Ninja): Promise<Valoracion> {
  if (item.idioma !== 'en') {
    return { tipo: 'sin-precio', motivo: tx('Solo se entiende el juego en inglés por ahora (Opciones > Idioma).') };
  }

  if (item.rareza === 'Unique') {
    if (item.sinIdentificar && !item.base) return { tipo: 'trade' };
    await ninja.cargarUnicos();
    const variantes = ninja.buscarUnico(item.nombre, item.base);
    return variantes.length ? { tipo: 'unico', variantes } : { tipo: 'trade' };
  }

  if (item.rareza === 'Currency' || item.rareza === 'Gem' || item.rareza === 'Otra' || item.rareza === 'Normal') {
    await ninja.cargarExchange();
    const precio = ninja.buscarExchange(item.nombre) ?? ninja.buscarExchange(item.base);
    if (precio) return { tipo: 'exchange', precio, total: item.cantidad && item.cantidad > 1 ? precio.valor * item.cantidad : undefined };
    if (item.rareza === 'Normal' || item.rareza === 'Gem' || /^Uncut (?:Skill|Spirit|Support) Gem\b/i.test(item.nombre)) return { tipo: 'trade' };
    return { tipo: 'sin-precio', motivo: tx('poe.ninja no tiene este objeto en la liga elegida.') };
  }

  return { tipo: 'trade' };
}

/**
 * Si al copiar el item se busca solo en el trade. Los únicos no: su precio lo da poe.ninja, y cada búsqueda gasta del
 * límite del trade. Los mapas tampoco: se copian muchos seguidos para mirar sus mods. En los dos se busca con el botón.
 */
export function buscaSola(item: Pick<Item, 'rareza'>, mapa: boolean): boolean {
  return item.rareza !== 'Unique' && !mapa;
}

/** Aviso de un único del que poe.ninja no da precio. */
export const avisoUnicoSinPrecio = (): string =>
  tx('poe.ninja no tiene precio para este único. Pulsa «Buscar» para ver ofertas en el trade.');

/** Es un único y se busca con alguna de sus tiradas: el precio es el de los que se le parecen, no el de todos. */
export function buscaRolls(item: Pick<Item, 'rareza'>, filtros: readonly Filtro[]): boolean {
  return item.rareza === 'Unique' && filtros.some((f) => f.activo && Boolean(f.statId || (f.propiedad && !f.propiedad.exacto)));
}

/** Lo que se dice cuando la búsqueda no encuentra nada. */
export function textoSinOfertas(conRolls: boolean, modo: ModoPrecio): string {
  if (conRolls) return tx('Nadie vende uno con rolls como los tuyos: desmarca alguno.');
  return modo !== 'rapido'
    ? tx('No hay ofertas parecidas: prueba con menos mods o mínimos más bajos.')
    : tx('No hay ofertas parecidas: prueba el modo Amplio o con menos mods.');
}

export interface ResumenOfertas {
  /** Precio más bajo de cada vendedor en la divisa primaria, de menor a mayor, sin los apartados (solo los convertibles). */
  valores: number[];
  minimo?: number;
  /** Mediana de los 5 vendedores más baratos. */
  estimado?: number;
  confianza: 'alta' | 'media' | 'baja';
  /** Vendedores que no cuentan porque piden muchísimo menos que los demás. */
  apartados: number;
  /** Moneda más usada por los vendedores: en ella se enseñan los precios del resumen. */
  moneda?: string;
  /** El precio sale de corregir cada oferta por lo que tiene de más o de menos que tu item (comparar-ofertas.ts). */
  comparadas?: true;
  /** Entre qué precios está seguramente tu item, con las ofertas ya corregidas. */
  rango?: [number, number];
  /** Todas las ofertas son claramente mejores (o peores) que tu item: el precio es solo un tope (o un suelo). */
  todas?: 'mejores' | 'peores';
}

/** Salto de precio desde el que los vendedores de abajo son sospechosos (precio fijado o error al escribirlo). */
const SALTO_SOSPECHOSO = 2.5;
/** Cuánto se separan los 5 más baratos (el mayor entre el menor): hasta aquí coinciden, y desde aquí no dicen nada. */
const DISPERSION_ALTA = 2;
const DISPERSION_MEDIA = 4;

/**
 * Cuántos de los más baratos (0, 1 o 2) hay que apartar: los que quedan muy por debajo del siguiente cuando los tres
 * que van detrás sí coinciden entre ellos. Si detrás no hay acuerdo no se aparta nada, porque no se sabe cuál es el precio.
 */
function contarSospechosos(valores: readonly number[]): number {
  for (const n of [1, 2]) {
    if (valores.length < n + 3) break;
    if (valores[n] > SALTO_SOSPECHOSO * valores[n - 1] && valores[n + 2] <= DISPERSION_ALTA * valores[n]) return n;
  }
  return 0;
}

const DIA_MS = 86_400_000;
/** Días que lleva puesto un anuncio; undefined si no se sabe. */
function diasPuesto(o: Oferta, ahora: number): number | undefined {
  const t = o.hace ? Date.parse(o.hace) : NaN;
  return Number.isFinite(t) ? Math.max(0, (ahora - t) / DIA_MS) : undefined;
}

/** Mediana de una lista, o undefined si está vacía. */
const mediana = (l: readonly number[]): number | undefined => (l.length ? [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) / 2)] : undefined);

/** Desde estos días de mediana los anuncios son viejos: lo bien puesto de precio ya se ha vendido. */
const DIAS_RECIENTE = 7;
const DIAS_VIEJO = 14;

export interface Comparable { precio: number; diferencia: number; peso: number }

/** Subida de precio (en logaritmo) por punto de diferencia de la que se parte, y el tope. */
const PENDIENTE = 0.26;
const PENDIENTE_MAXIMA = 0.9;
/** Cuánto pesa la de partida frente a lo que digan las ofertas. */
const FIRMEZA = 29;
const VARIANZA = 0.25;
/** Las ofertas piden algo más de lo que se acaba pagando: se toma algo menos que la mitad. */
const CORTE_ESTIMADO = 0.4;

/**
 * Precio de un item a partir de otros parecidos. Lo que sube el precio por cada punto se aprende de las propias ofertas,
 * partiendo de un valor prudente; con ello cada precio se lleva a lo que pedirían por un item como el tuyo, y se toma el del
 * medio dando más peso a las que más se parecen. Los valores salen de un mercado simulado (31-12-2026), no de ventas reales.
 */
export function estimarComparando(lista: readonly Comparable[]): { estimado: number; rango: [number, number] } {
  const n = lista.length;
  const y = lista.map((c) => Math.log(c.precio));
  const [mx, my] = [lista.reduce((s, c) => s + c.diferencia, 0) / n, y.reduce((s, v) => s + v, 0) / n];
  let [xy, xx] = [0, 0];
  lista.forEach((c, i) => { xy += (c.diferencia - mx) * (y[i] - my); xx += (c.diferencia - mx) ** 2; });
  const pendiente = Math.min(PENDIENTE_MAXIMA, Math.max(0, (xy / VARIANZA + FIRMEZA * PENDIENTE) / (xx / VARIANZA + FIRMEZA)));
  const corregidos = lista.map((c, i) => ({ v: y[i] - pendiente * c.diferencia, peso: c.peso })).sort((a, b) => a.v - b.v);
  const total = corregidos.reduce((s, c) => s + c.peso, 0);
  const cuantil = (q: number): number => {
    let acumulado = 0;
    let antes: { v: number; p: number } | undefined;
    for (const c of corregidos) {
      const p = (acumulado + c.peso / 2) / total;
      if (p >= q) return Math.exp(antes ? antes.v + ((c.v - antes.v) * (q - antes.p)) / (p - antes.p) : c.v);
      antes = { v: c.v, p };
      acumulado += c.peso;
    }
    return Math.exp(antes!.v);
  };
  return { estimado: cuantil(CORTE_ESTIMADO), rango: [cuantil(0.1), cuantil(0.75)] };
}

/** Lo que cuenta una oferta: más cuanto más se parece y menos tiempo lleva puesta. */
export const pesoOferta = (o: Oferta, ahora: number): number =>
  Math.max(0.05, (o.similitud ?? 50) / 100) ** 2 / (1 + (diasPuesto(o, ahora) ?? DIAS_RECIENTE) / 7);

/** Puntos de diferencia desde los que una oferta es claramente mejor o peor. */
const DIFERENCIA_CLARA = 0.5;
const MINIMO_COMPARADAS = 3;

function compararPrecios(usados: ReadonlyArray<{ oferta: Oferta; valor: number }>, ahora: number): Pick<ResumenOfertas, 'estimado' | 'rango' | 'todas' | 'confianza' | 'comparadas'> | undefined {
  const lista = usados.filter((o) => o.oferta.diferencia !== undefined);
  if (lista.length < MINIMO_COMPARADAS) return undefined;
  let { estimado, rango } = estimarComparando(lista.map(({ oferta, valor }) => ({ precio: valor, diferencia: oferta.diferencia!, peso: pesoOferta(oferta, ahora) })));
  const diferencias = lista.map((o) => o.oferta.diferencia!);
  const todas = Math.min(...diferencias) > DIFERENCIA_CLARA ? 'mejores' : Math.max(...diferencias) < -DIFERENCIA_CLARA ? 'peores' : undefined;
  // Nadie paga por el tuyo más de lo que cuesta uno mejor.
  if (todas === 'mejores') {
    const tope = Math.min(...lista.map((o) => o.valor));
    estimado = Math.min(estimado, tope);
    rango = [Math.min(rango[0], tope), Math.min(rango[1], tope)];
  }
  const parecido = mediana(lista.map((o) => o.oferta.similitud ?? 0))!;
  const dias = mediana(lista.flatMap((o) => diasPuesto(o.oferta, ahora) ?? []));
  const dispersion = rango[1] / rango[0];
  const confianza = todas ? 'baja'
    : lista.length >= 8 && dispersion <= DISPERSION_ALTA && parecido >= 60 && (dias ?? 0) <= DIAS_RECIENTE ? 'alta'
    : lista.length >= 5 && dispersion <= DISPERSION_MEDIA && parecido >= 40 ? 'media'
    : 'baja';
  return { estimado, rango, confianza, comparadas: true, ...(todas ? { todas } : {}) };
}

/** Un precio por vendedor y sin cebos, como hace PathOfProfit (MIT): diez anuncios de la misma persona son una sola opinión. */
export function resumirOfertas(ofertas: Oferta[], divisas: Divisas, ahora = Date.now()): ResumenOfertas {
  const vistos = new Set<string>();
  const porVendedor = ofertas
    .map((oferta) => ({ oferta, valor: divisas.aPrimaria(oferta.cantidad, oferta.divisa) }))
    .filter((o): o is { oferta: Oferta; valor: number } => o.valor !== undefined && o.valor > 0)
    .sort((a, b) => a.valor - b.valor)
    .filter(({ oferta: { vendedor } }) => {
      if (!vendedor) return true; // sin nombre no se sabe si es el mismo
      if (vistos.has(vendedor)) return false;
      vistos.add(vendedor);
      return true;
    });
  const comparadas = compararPrecios(porVendedor, ahora);
  if (comparadas) {
    const valores = porVendedor.map((o) => o.valor);
    return { valores, minimo: valores[0], apartados: 0, moneda: monedaMasUsada(porVendedor.map((o) => o.oferta), divisas), ...comparadas };
  }
  const apartados = contarSospechosos(porVendedor.map((o) => o.valor));
  const usados = porVendedor.slice(apartados);
  const valores = usados.map((o) => o.valor);
  const baratas = valores.slice(0, 5);
  const estimado = baratas.length ? baratas[Math.floor((baratas.length - 1) / 2)] : undefined;
  const dispersion = baratas.length ? baratas[baratas.length - 1] / baratas[0] : Infinity;
  const viejas = (mediana(usados.slice(0, 5).flatMap((o) => diasPuesto(o.oferta, ahora) ?? [])) ?? 0) > DIAS_VIEJO;
  const confianza =
    valores.length >= 8 && dispersion <= DISPERSION_ALTA && !viejas ? 'alta'
    : valores.length >= 3 && dispersion <= DISPERSION_MEDIA ? 'media'
    : 'baja';
  return { valores, minimo: valores[0], estimado, confianza, apartados, moneda: monedaMasUsada(usados.map((o) => o.oferta), divisas) };
}

/** Cómo sale la «Estimación de mercado», en llano, según la fuente. Las cifras son las de `resumirOfertas`. */
export function ayudaEstimacion(fuente: 'trade' | 'parecidos' | 'unico' | 'ninja', acierto?: { anuncios: number; calculado: number; simple: number }): string {
  if (fuente === 'ninja') return tx('Precio de poe.ninja en tu liga. No sale de anuncios sueltos, así que no lleva rango ni confianza.');
  if (fuente === 'unico') {
    return [
      tx('Precio medio de poe.ninja en tu liga para la variante más habitual. No cuenta los rolls.'),
      tx('Para el precio con tus rolls, pulsa «Buscar»: sale en las ofertas del trade.'),
    ].join('\n\n');
  }
  if (fuente === 'parecidos') {
    const veces = (n: number) => n.toFixed(1).replace('.', COMA);
    return [
      tx('Precio: se miran 10 ofertas parecidas, de baratas a caras, y cada una se corrige por lo que tiene de más o de menos que tu item. Cuentan más las más parecidas y las recientes.'),
      tx('Rango: entre qué precios cae la mayoría de esas ofertas ya corregidas.'),
      tx('Confianza alta: 8 vendedores o más, parecidos al tuyo, con anuncios de esta semana y precios que coinciden. Baja: pocos, distintos, o todos mejores o peores que el tuyo.'),
      // Con pocos anuncios la cifra baila.
      ...(acierto && acierto.anuncios >= 50
        ? [tx`Acierto con tus búsquedas: la mitad de los ${acierto.anuncios} últimos anuncios piden como mucho ${veces(acierto.calculado)} veces más o menos de lo calculado (sin corregir, ${veces(acierto.simple)}). Es lo que se pide, no lo que se paga.`]
        : []),
    ].join('\n\n');
  }
  return [
    tx('Precio: se miran las 10 ofertas más baratas, una por vendedor, y se toma el precio de en medio de los 5 vendedores más baratos.'),
    tx('Rango: de la más barata a la más cara de esas ofertas, no de todos los anuncios.'),
    tx('Confianza alta: 8 vendedores o más, y entre los 5 más baratos el mayor no pasa del doble del menor. Media: 3 o más, y no pasa de 4 veces. Baja: el resto.'),
    tx('Si 1 o 2 ofertas piden muchísimo menos que las demás, no se cuentan.'),
  ].join('\n\n');
}

/** Aviso cuando no hay ofertas a los dos lados de tu item y el precio es solo un límite; vacío si las hay. */
export function textoTodas({ todas }: Pick<ResumenOfertas, 'todas'>): string {
  if (todas === 'mejores') return tx('Todas las ofertas son mejores que la tuya: vale menos');
  return todas === 'peores' ? tx('Todas las ofertas son peores que la tuya: puede valer más') : '';
}

/** Aviso de los vendedores apartados, para que se entienda por qué hay ofertas por debajo del precio; vacío si no hay. */
export function textoApartados(n: number): string {
  if (!n) return '';
  return n === 1 ? tx('1 oferta sospechosamente barata sin contar') : tx`${n} ofertas sospechosamente baratas sin contar`;
}

/** Aviso cuando la estimación por rolls se apoya en pocos vendedores o en precios que no coinciden; vacío si es de fiar. */
export function avisoPocosRolls({ valores: { length: n }, confianza }: Pick<ResumenOfertas, 'valores' | 'confianza'>): string {
  if (n >= 3 && confianza !== 'baja') return '';
  if (n >= 3) return tx`Los ${n} vendedores con rolls como los tuyos piden precios muy distintos: tómalo como orientación`;
  return n === 1
    ? tx('Solo 1 vendedor con rolls como los tuyos: tómalo como orientación')
    : tx`Solo ${n} vendedores con rolls como los tuyos: tómalo como orientación`;
}
