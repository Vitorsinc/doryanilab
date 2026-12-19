// Prueba 2: una búsqueda en el trade oficial de PoE2 (trade2) sin iniciar sesión.
// Hace exactamente 2 peticiones (search + fetch) y muestra los límites que devuelve GGG.
// Uso: node spikes/02-trade2/trade2.mjs "<liga>" ["<nombre de base>"]
import { getJson, rateLimitHeaders, result } from '../common.mjs';

const BASE = 'https://www.pathofexile.com/api/trade2';

async function main() {
  const league = process.argv[2];
  const type = process.argv[3] ?? 'Sapphire Ring';
  if (!league) {
    const l = await getJson(`${BASE}/data/leagues`);
    console.log(`Ligas trade2 (HTTP ${l.status}):`, JSON.stringify(l.body).slice(0, 400));
    return result(false, 'falta la liga: pásala como primer argumento, p. ej. "Conquerors of Wraeclast"');
  }

  const query = {
    query: { status: { option: 'online' }, type, stats: [{ type: 'and', filters: [] }] },
    sort: { price: 'asc' },
  };
  const search = await getJson(`${BASE}/search/poe2/${encodeURIComponent(league)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(query),
  });
  console.log(`search: HTTP ${search.status}`);
  console.log('límites:', rateLimitHeaders(search.headers));
  if (search.status !== 200) {
    console.log('respuesta:', JSON.stringify(search.body).slice(0, 400));
    return result(false, `search HTTP ${search.status}`);
  }
  const { id, result: ids = [], total } = search.body;
  console.log(`id de búsqueda ${id}, ${total} resultados. Enlace: https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(league)}/${id}`);
  if (ids.length === 0) return result(true, 'búsqueda OK pero sin resultados');

  const fetched = await getJson(`${BASE}/fetch/${ids.slice(0, 3).join(',')}?query=${id}`);
  console.log(`\nfetch: HTTP ${fetched.status}`);
  console.log('límites:', rateLimitHeaders(fetched.headers));
  for (const r of fetched.body.result ?? []) {
    const p = r.listing?.price;
    console.log(`  ${r.item?.name || ''} ${r.item?.typeLine} - ${p ? `${p.amount} ${p.currency}` : 'sin precio'}`);
  }
  result(fetched.status === 200, `${total} resultados`);
}

main().catch((e) => result(false, e.message));
