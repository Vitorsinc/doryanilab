/**
 * Extrae datos oficiales directamente del servidor de parches de GGG usando @poe2-toolkit
 * (MIT; datos del juego © GGG) para completar lo que PoB2 aún no incluye en `src/datos-bases.json`.
 *
 * Uso:
 *   node herramientas/poe2-toolkit.mjs [--cache <carpeta>]
 *
 * Qué hace:
 * 1. Consulta el parche actual en GGG y exporta/cachea las tablas necesarias en `<cache>/tables/English`.
 * 2. Añade a `src/datos-bases.json` las esencias oficiales del GGPK que falten (p. ej. Essence of the Sanguar,
 *    Bloodbound Essence) y sus mods con textos y rangos oficiales.
 * 3. Comprueba si GGG ya publica `spawnWeights` reales (> 1) en el cliente (actualmente PoE2 solo incluye 0/1,
 *    por lo que `src/datos-pesos.json` sigue viniendo de LazyPoe2/poe2db).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentPatch } from '@poe2-toolkit/patch-version';
import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { buildMods, GGPK_COLUMNS as MOD_COLS } from '@poe2-toolkit/mod-extractor';
import { buildItems, GGPK_COLUMNS as ITEM_COLS } from '@poe2-toolkit/item-extractor';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(__dirname, '..', 'src');
const BASES_PATH = path.join(SRC, 'datos-bases.json');
const ICONOS_BASES_PATH = path.join(SRC, 'datos-iconos-bases.json');

/** Mapeo de nombres de ItemClasses en el GGPK a los `tipo` que usa DoryaniLab en datos-bases.json. */
const CLASE_GGPK_A_TIPO = {
  'One Hand Swords': 'One Hand Sword',
  'One Hand Axes': 'One Hand Axe',
  'One Hand Maces': 'One Hand Mace',
  'Two Hand Swords': 'Two Hand Sword',
  'Two Hand Axes': 'Two Hand Axe',
  'Two Hand Maces': 'Two Hand Mace',
  Spears: 'Spear',
  Bows: 'Bow',
  Quarterstaves: 'Warstaff',
  Daggers: 'Dagger',
  Crossbows: 'Crossbow',
  Flails: 'Flail',
  Talismans: 'Talisman',
  Traps: 'Trap',
  Claws: 'Claw',
  Staves: 'Staff',
  Wands: 'Wand',
  Sceptres: 'Sceptre',
  Helmets: 'Helmet',
  'Body Armours': 'Body Armour',
  Gloves: 'Gloves',
  Boots: 'Boots',
  Shields: 'Shield',
  Foci: 'Focus',
  Bucklers: 'Buckler',
  Quivers: 'Quiver',
  Amulets: 'Amulet',
  Rings: 'Ring',
  Belts: 'Belt',
};

function parseArgs(argv) {
  const idx = argv.indexOf('--cache');
  const cacheRoot =
    idx >= 0 && argv[idx + 1]
      ? path.resolve(argv[idx + 1])
      : path.join(os.tmpdir(), 'doryanilab-poe2-toolkit');
  return { cacheRoot };
}

function convertirMod(id, m) {
  const tipo = m.generationType === 'Prefix' || m.generationType === 'Suffix' ? m.generationType : 'Suffix';
  return {
    afijo: m.name ?? '',
    grupo: m.group ?? id,
    id,
    lineas: (m.stats ?? []).map((s) => s.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean),
    nivel: m.level ?? 1,
    peso: 1,
    tags: [],
    tipo,
  };
}

async function main() {
  const { cacheRoot } = parseArgs(process.argv.slice(2));
  const cacheDir = path.join(cacheRoot, '.cache');
  const tablesDir = path.join(cacheRoot, 'tables', 'English');

  const patch = await currentPatch();
  console.log(`Parche oficial GGG: ${patch}`);
  console.log(`Caché: ${cacheRoot}`);

  const exp = await exportTables({
    patch,
    tables: [...MOD_COLS, ...ITEM_COLS, 'Essences', 'EssenceMods'],
    tablesDir,
    cacheDir,
  });
  if (exp.decoded.length) console.log(`Tablas decodificadas: ${exp.decoded.length}`);

  const source = await createCdnSource({ patch, tablesDir, cacheDir });
  const modData = await buildMods(source);
  const itemData = await buildItems(source);

  // Comprobar si GGG ya incluye pesos reales (> 1) en el GGPK
  const pesosDistintos = new Set();
  for (const m of Object.values(modData)) {
    for (const sw of m.spawnWeights ?? []) pesosDistintos.add(sw.weight);
  }
  const pesosReales = [...pesosDistintos].filter((w) => w > 1);
  if (pesosReales.length === 0) {
    console.log('Pesos GGPK: GGG sigue usando solo 0/1 en el cliente; se mantiene src/datos-pesos.json.');
  } else {
    console.log(`Pesos GGPK: encontrados ${pesosReales.length} valores > 1 (${pesosReales.slice(0, 8).join(', ')}...).`);
  }

  // Cargar tablas de esencias del GGPK
  const essences = JSON.parse(fs.readFileSync(path.join(tablesDir, 'Essences.json'), 'utf8'));
  const essenceMods = JSON.parse(fs.readFileSync(path.join(tablesDir, 'EssenceMods.json'), 'utf8'));
  const baseTypes = JSON.parse(fs.readFileSync(path.join(tablesDir, 'BaseItemTypes.json'), 'utf8'));
  const modsTbl = JSON.parse(fs.readFileSync(path.join(tablesDir, 'Mods.json'), 'utf8'));
  const cats = JSON.parse(fs.readFileSync(path.join(tablesDir, 'EssenceTargetItemCategories.json'), 'utf8'));
  const itemClasses = JSON.parse(fs.readFileSync(path.join(tablesDir, 'ItemClasses.json'), 'utf8'));

  // Cargar datos-bases.json
  const datos = JSON.parse(fs.readFileSync(BASES_PATH, 'utf8'));
  const modIndicePorId = new Map(datos.mods.map((m, i) => [m.id, i]));
  const esenciasExistentes = new Set(datos.esencias.flat().map((e) => e[0]));

  // Recopilar esencias faltantes por tipo de base
  const porTipo = new Map();
  let modsNuevos = 0;
  const esenciasNuevas = [];

  for (const e of essences) {
    const b = baseTypes[e.BaseItemType];
    if (!b?.Name || esenciasExistentes.has(b.Name)) continue;
    const rows = essenceMods.filter((r) => r.Essence === e._index);
    if (!rows.length) continue;

    const dropLevel = e.DropLevel?.[0] ?? 1;
    let anadida = false;

    for (const r of rows) {
      const mRow = modsTbl[r.Mod];
      if (!mRow?.Id) continue;
      const mObj = modData[mRow.Id];
      if (!mObj || !(mObj.stats?.length > 0)) continue;

      let modIdx = modIndicePorId.get(mRow.Id);
      if (modIdx === undefined) {
        modIdx = datos.mods.length;
        datos.mods.push(convertirMod(mRow.Id, mObj));
        modIndicePorId.set(mRow.Id, modIdx);
        modsNuevos++;
      }

      const tipos = (cats[r.TargetItemCategory]?.ItemClasses ?? [])
        .map((ci) => CLASE_GGPK_A_TIPO[itemClasses[ci]?.Name])
        .filter(Boolean);

      for (const tipo of tipos) {
        if (!porTipo.has(tipo)) porTipo.set(tipo, []);
        porTipo.get(tipo).push([b.Name, dropLevel, modIdx]);
        anadida = true;
      }
    }

    if (anadida) esenciasNuevas.push(b.Name);
  }

  if (esenciasNuevas.length === 0) {
    console.log('Sin esencias nuevas que añadir a src/datos-bases.json.');
  } else {
    // Reconstruir los pools deduplicados de `datos.esencias`
    const clavePool = (lista) => JSON.stringify(lista);
    const poolsMap = new Map();
    const nuevosPools = [];

    for (const base of datos.bases) {
      const extras = porTipo.get(base.tipo);
      const actual = datos.esencias[base.esencias] ?? [];
      const combinada = extras ? [...actual, ...extras] : actual;
      if (extras) {
        combinada.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[2] - b[2]));
      }
      const clave = clavePool(combinada);
      let idx = poolsMap.get(clave);
      if (idx === undefined) {
        idx = nuevosPools.length;
        nuevosPools.push(combinada);
        poolsMap.set(clave, idx);
      }
      base.esencias = idx;
    }

    datos.esencias = nuevosPools;
    fs.writeFileSync(BASES_PATH, JSON.stringify(datos) + '\n', 'utf8');
    console.log(`Actualizado src/datos-bases.json: +${esenciasNuevas.length} esencias (${esenciasNuevas.join(', ')}), +${modsNuevos} mods.`);
  }

  // Completar iconos faltantes en src/datos-iconos-bases.json (bases y objetos del mercado desde el GGPK)
  const iconos = JSON.parse(fs.readFileSync(ICONOS_BASES_PATH, 'utf8'));
  const iconosNuevos = [];
  const nombresIcono = new Set([
    ...datos.bases.map((b) => b.nombre),
    ...Object.keys(itemData),
  ]);
  for (const nombre of nombresIcono) {
    if (!nombre || iconos[nombre]) continue;
    const ruta = itemData[nombre]?.icon;
    if (!ruta || !ruta.startsWith('Art/2DItems/')) continue;
    iconos[nombre] = ruta.slice('Art/2DItems/'.length).replace(/\.dds$/i, '');
    iconosNuevos.push(nombre);
  }
  if (iconosNuevos.length === 0) {
    console.log('Sin iconos nuevos que añadir a src/datos-iconos-bases.json.');
  } else {
    const ordenado = Object.fromEntries(Object.entries(iconos).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    fs.writeFileSync(ICONOS_BASES_PATH, JSON.stringify(ordenado) + '\n', 'utf8');
    console.log(`Actualizado src/datos-iconos-bases.json: +${iconosNuevos.length} iconos.`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
