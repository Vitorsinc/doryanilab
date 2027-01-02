// Motor de tasación: el único sitio donde se pone precio a un item. Lo llaman el overlay, Price Check, «Tu tienda» y Craft, y
// sirve igual para cualquier parte nueva. No pinta nada ni sabe quién lo llama.
//
//   const { estimado, rango, confianza } = await tasar(item, { ninja, trade });
//
// Currency, gemas, bases conocidas y únicos salen de poe.ninja sin gastar búsquedas. El resto, del trade, con una búsqueda por
// llamada: por eso se llama siempre desde algo que el usuario ha pulsado o copiado, nunca en bucle.
import { aplicarModo, modoPara, type ModoPrecio } from './amplio';
import { type BusquedaPreparada, buscarPrecio, guardarAcierto, medirAcierto, prepararBusqueda } from './comparar-ofertas';
import type { ModPob } from './crafteo';
import { filtrosEstadoItem, filtrosPropiedades } from './filtros-propiedades';
import type { Item } from './item';
import type { Ninja, PrecioNinja } from './ninja';
import { ajustarFiltrosUnico } from './overlay-ui';
import { marcarPorPeso, poolParaPesos } from './pesos';
import { type ResumenOfertas, resumirOfertas, valorar } from './precio';
import { admiteSockets, leerPropiedades } from './propiedades';
import { filtrosDerivados } from './pseudo';
import { variantesParaRolls } from './rolls-unico';
import { divisasConExchange } from './runeshape';
import type { Filtro, Oferta, ResultadoTrade, Trade } from './trade';

export interface Fuentes { ninja: Ninja; trade: Trade }

/** Cómo se busca en el trade; por defecto, lo que mejor tasa. */
export type AjustesTasar = Parameters<Trade['consulta']>[2] & { modoPrecio: ModoPrecio; tolerancia: number };
const AJUSTES: AjustesTasar = { estado: 'securable', mismaBase: false, filtrarCategoria: true, filtrarRareza: false, divisa: '', tiempo: '', modoPrecio: 'parecido', tolerancia: 0 };

/** Con qué se decide qué mods importan en un item y cuánto. */
export interface DatosItem { pool?: readonly ModPob[]; variantes?: readonly PrecioNinja[] }

export async function datosParaTasar(item: Item, ninja: () => Promise<Pick<Ninja, 'cargarUnicos' | 'buscarUnico'>>): Promise<DatosItem> {
  const [pool, variantes] = await Promise.all([poolParaPesos(item), variantesParaRolls(item, ninja)]);
  return { pool, variantes };
}

/** Todas las filas del item: mods, totales (desmarcados), propiedades (desmarcadas) y estado, con los mínimos del modo elegido. */
export function crearFiltrosItem(
  trade: Pick<Trade, 'filtros'> & Partial<Pick<Trade, 'emparejarHabilidad'>>,
  item: Item,
  ajustes: { tolerancia: number; modoPrecio: ModoPrecio },
): Filtro[] {
  const lista = [
    ...ajustarFiltrosUnico(trade.filtros(item, ajustes.tolerancia), item.rareza === 'Unique'),
    ...filtrosDerivados(item, ajustes.tolerancia),
    ...filtrosPropiedades(
      leerPropiedades(item.texto),
      admiteSockets(item.texto),
      item.corrupto,
      trade.emparejarHabilidad ? (v) => trade.emparejarHabilidad!(v) : undefined,
    ),
    ...filtrosEstadoItem(item),
  ];
  return aplicarModo(lista, modoPara(item, ajustes.modoPrecio));
}

/** Las filas del item con lo que más vale ya marcado. */
export const filtrosMarcados = (
  trade: Parameters<typeof crearFiltrosItem>[0], item: Item, ajustes: { tolerancia: number; modoPrecio: ModoPrecio }, { pool, variantes }: DatosItem,
): Filtro[] => marcarPorPeso(crearFiltrosItem(trade, item, ajustes), item, pool, variantes);

export interface OpcionesTasar {
  /** `auto`: poe.ninja si lo tiene y, si no, el trade. `trade`: siempre el trade (un único con sus rolls, por ejemplo). */
  fuente?: 'auto' | 'trade';
  ajustes?: Partial<AjustesTasar>;
  /** Lo que ya tenga preparado quien llama, para no repetirlo: los datos del item, sus filas o la consulta entera. */
  datos?: DatosItem;
  filtros?: Filtro[];
  consulta?: BusquedaPreparada;
  /** Ofertas que no deben contar, como las del propio usuario. */
  excluir?: (o: Oferta) => boolean;
  /** Con `false` no se corrige nada: es lo que cuesta comprar uno que cumpla los mínimos. */
  comparar?: boolean;
}

export interface Tasado extends Partial<ResumenOfertas> {
  fuente: 'ninja' | 'trade';
  /** Lo encontrado en el trade, con cada oferta ya comparada con el item, y lo que se buscó. */
  resultado?: ResultadoTrade;
  filtros?: Filtro[];
  /** Por qué no hay precio. */
  motivo?: string;
}

export async function tasar(item: Item, { ninja, trade }: Fuentes, op: OpcionesTasar = {}): Promise<Tasado> {
  await ninja.cargarDivisas();
  if (op.fuente !== 'trade') {
    const v = await valorar(item, ninja);
    if (v.tipo === 'exchange') return { fuente: 'ninja', estimado: v.precio.valor };
    if (v.tipo === 'unico') return { fuente: 'ninja', estimado: v.variantes[0].valor };
    if (v.tipo === 'sin-precio') return { fuente: 'ninja', motivo: v.motivo };
  }
  const ajustes = { ...AJUSTES, ...op.ajustes };
  const [datos] = await Promise.all([op.datos ?? datosParaTasar(item, async () => ninja), trade.cargarStats()]);
  const filtros = op.filtros ?? filtrosMarcados(trade, item, ajustes, datos);
  const consulta = op.consulta ?? prepararBusqueda(trade, item, filtros, ajustes);
  const encontrado = await buscarPrecio(trade, item, consulta, op.comparar === false ? undefined : datos.pool);
  const resultado = op.excluir ? { ...encontrado, ofertas: encontrado.ofertas.filter((o) => !op.excluir!(o)) } : encontrado;
  const divisas = divisasConExchange(ninja);
  guardarAcierto(medirAcierto(resultado.ofertas, divisas));
  return { fuente: 'trade', ...resumirOfertas(resultado.ofertas, divisas), resultado, filtros };
}
