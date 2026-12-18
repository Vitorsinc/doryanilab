// Prueba 1: precios desde poe.ninja (PoE2) y el Currency Exchange público de GGG.
// Uso: node spikes/01-precios/precios.mjs [liga]
import { getJson, result } from '../common.mjs';

const NINJA = 'https://poe.ninja/poe2/api/economy';

async function main() {
  // 1. Liga actual según poe.ninja (la primera de la lista).
  const leagues = await getJson(`${NINJA}/leagues`);
  if (leagues.status !== 200) return result(false, `poe.ninja leagues HTTP ${leagues.status}`);
  const list = Array.isArray(leagues.body) ? leagues.body : leagues.body.leagues ?? leagues.body.items ?? [];
  console.log('Ligas en poe.ninja:', list.map((l) => l.id ?? l.name).join(', '));
  const league = process.argv[2] ?? list[0]?.id ?? list[0]?.name;
  if (!league) return result(false, 'no se encontró ninguna liga en poe.ninja');
  console.log(`Liga usada: ${league}\n`);

  // 2. Currency vía poe.ninja (exchange overview).
  const cur = await getJson(`${NINJA}/exchange/current/overview?league=${encodeURIComponent(league)}&type=Currency`);
  console.log(`poe.ninja Currency: HTTP ${cur.status}`);
  if (cur.status === 200) {
    const lines = cur.body.lines ?? cur.body.items ?? [];
    console.log(`  ${lines.length} líneas. Primeras 5 (estructura cruda, para adaptar el parser):`);
    for (const l of lines.slice(0, 5)) console.log('  ', JSON.stringify(l).slice(0, 200));
  }

  // 3. Únicos vía poe.ninja (stash overview).
  const uniq = await getJson(`${NINJA}/stash/current/item/overview?league=${encodeURIComponent(league)}&type=UniqueArmours`);
  console.log(`\npoe.ninja UniqueArmours: HTTP ${uniq.status}`);
  if (uniq.status === 200) {
    const lines = uniq.body.lines ?? uniq.body.items ?? [];
    console.log(`  ${lines.length} únicos. Primero: ${JSON.stringify(lines[0] ?? {}).slice(0, 200)}`);
  }

  // 4. Currency Exchange oficial de GGG (público, por horas cerradas).
  const ggg = await getJson('https://web.poecdn.com/api/currency-exchange/poe2');
  console.log(`\nGGG Currency Exchange: HTTP ${ggg.status}`);
  if (ggg.status === 200) console.log('  ', JSON.stringify(ggg.body).slice(0, 300));

  const ok = cur.status === 200 && uniq.status === 200;
  result(ok, ok ? `liga ${league}` : 'alguna llamada a poe.ninja falló');
}

main().catch((e) => result(false, e.message));
