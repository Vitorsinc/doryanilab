// Precios de gemas del libro de Expedición consultados en el trade, guardados para no repetir la consulta.

/** Una hora: más o menos cada cuánto cambia poe.ninja los precios. */
export const VIGENCIA_GEMA_TRADE = 60 * 60_000;
const CLAVE = 'omp-gemas-trade';

type Almacen = Pick<Storage, 'getItem' | 'setItem'>;
/** `valor` null: se consultó y no había ofertas. */
type Guardada = { t: number; valor: number | null };

export class CacheGemas {
  constructor(private readonly almacen: Almacen = localStorage) {}

  private todas(): Record<string, Guardada> {
    try {
      return JSON.parse(this.almacen.getItem(CLAVE) ?? '{}') ?? {};
    } catch {
      return {};
    }
  }

  private memoria?: Map<string, Guardada>;

  private lista(): Map<string, Guardada> {
    return (this.memoria ??= new Map(Object.entries(this.todas())));
  }

  leer(clave: string, ahora = Date.now()): number | null | undefined {
    const g = this.lista().get(clave);
    return g && ahora - g.t < VIGENCIA_GEMA_TRADE ? g.valor : undefined;
  }

  guardar(clave: string, valor: number | null, ahora = Date.now()): void {
    const lista = this.lista();
    lista.set(clave, { t: ahora, valor });
    for (const [k, g] of lista) {
      if (ahora - g.t >= VIGENCIA_GEMA_TRADE) lista.delete(k);
    }
    try {
      this.almacen.setItem(CLAVE, JSON.stringify(Object.fromEntries(lista)));
    } catch {
      // Sin sitio en el almacén: vale mientras la app siga abierta.
    }
  }
}
