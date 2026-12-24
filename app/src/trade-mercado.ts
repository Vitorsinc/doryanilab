// Enlace al trade oficial para un item de «Mercado». Abre la búsqueda en la web: no gasta peticiones de búsqueda.
import type { PrecioNinja } from './ninja';
import type { Peticion } from './red';
import { WEB } from './trade';
import { consultaExchange, enlaceExchange, entradasExchange } from './trade-exchange';

const RAREZAS: Readonly<Record<string, string>> = { normal: 'normal', magic: 'magic', rare: 'rare' };

/** Lo que el trade vende al por mayor va a esa página; el resto (únicos, gemas de linaje, tablets), a la búsqueda de items. */
export async function enlaceTradeMercado(http: Peticion, liga: string, p: PrecioNinja): Promise<string> {
  if (!p.mods && !p.base) {
    // Por el nombre: poe.ninja y el trade no usan siempre el mismo id.
    const entradas = await entradasExchange(http).catch(() => []);
    const quiero = entradas.find((e) => e.texto === p.nombre)?.id;
    if (quiero) {
      const pago = ['divine', 'exalted'].filter((d) => d !== quiero);
      return enlaceExchange(liga, consultaExchange({ quiero, pago, estado: 'securable' }));
    }
  }
  const unico = p.tipo.startsWith('Unique');
  const rareza = unico ? undefined : RAREZAS[(p.variante ?? '').toLowerCase()];
  const query = {
    // «available»: compra inmediata y en persona. Solo con la inmediata, muchas gemas de linaje salen vacías.
    status: { option: 'available' },
    ...(unico ? { name: p.nombre, ...(p.base ? { type: p.base } : {}) } : { type: p.nombre }),
    ...(rareza ? { filters: { type_filters: { filters: { rarity: { option: rareza } } } } } : {}),
  };
  return `${WEB}/${encodeURIComponent(liga)}?q=${encodeURIComponent(JSON.stringify({ query, sort: { price: 'asc' } }))}`;
}
