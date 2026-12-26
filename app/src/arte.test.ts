import { describe, expect, it } from 'vitest';
import retratosClase from './datos-retratos-clase.json';
import {
  RAREZAS_ARTE,
  adornosDeArte,
  attrsAdornosArte,
  claseDeAscendencia,
  esBaseRunica,
  limpiarUrlArte,
  rarezaDeArte,
  urlArte,
} from './arte';
import retratos from './datos-retratos-clase.json';

describe('claseDeAscendencia', () => {
  it('conoce la clase de todo lo que tiene ilustración, y la lámina existe', () => {
    for (const [nombre, [lamina]] of Object.entries(retratosClase)) {
      expect(claseDeAscendencia(nombre), nombre).toBe(lamina);
      expect(urlArte(`background-${lamina}`), nombre).not.toBeNull();
    }
  });

  it('mapea todas las ascendencias conocidas de PoE2 a su clase base', () => {
    expect(claseDeAscendencia('Deadeye')).toBe('ranger');
    expect(claseDeAscendencia('Pathfinder')).toBe('ranger');

    expect(claseDeAscendencia('Titan')).toBe('warrior');
    expect(claseDeAscendencia('Warbringer')).toBe('warrior');
    expect(claseDeAscendencia('Smith of Kitava')).toBe('warrior');

    expect(claseDeAscendencia('Stormweaver')).toBe('sorceress');
    expect(claseDeAscendencia('Chronomancer')).toBe('sorceress');

    expect(claseDeAscendencia('Invoker')).toBe('monk');
    expect(claseDeAscendencia('Acolyte of Chayula')).toBe('monk');

    expect(claseDeAscendencia('Witchhunter')).toBe('mercenary');
    expect(claseDeAscendencia('Gemling Legionnaire')).toBe('mercenary');
    expect(claseDeAscendencia('Tactician')).toBe('mercenary');

    expect(claseDeAscendencia('Infernalist')).toBe('witch');
    expect(claseDeAscendencia('Blood Mage')).toBe('witch');
    expect(claseDeAscendencia('Lich')).toBe('witch');

    expect(claseDeAscendencia('Amazon')).toBe('huntress');
    expect(claseDeAscendencia('Ritualist')).toBe('huntress');

    expect(claseDeAscendencia('Oracle')).toBe('druid');
    expect(claseDeAscendencia('Shaman')).toBe('druid');
  });

  it('tolera mayúsculas, minúsculas y espacios sobrantes', () => {
    expect(claseDeAscendencia('  deadeye  ')).toBe('ranger');
    expect(claseDeAscendencia('SMITH   OF   KITAVA')).toBe('warrior');
    expect(claseDeAscendencia('acolyte of chayula')).toBe('monk');
  });

  it('devuelve la propia clase si ya recibe el nombre de una clase base', () => {
    expect(claseDeAscendencia('Ranger')).toBe('ranger');
    expect(claseDeAscendencia('druid')).toBe('druid');
    expect(claseDeAscendencia('Duelist')).toBe('duelist');
    expect(claseDeAscendencia('Huntress')).toBe('huntress');
    expect(claseDeAscendencia('Mercenary')).toBe('mercenary');
    expect(claseDeAscendencia('Monk')).toBe('monk');
    expect(claseDeAscendencia('Shadow')).toBe('shadow');
    expect(claseDeAscendencia('Sorceress')).toBe('sorceress');
    expect(claseDeAscendencia('Warrior')).toBe('warrior');
    expect(claseDeAscendencia('Witch')).toBe('witch');
  });

  it('devuelve null para nombres desconocidos o vacíos', () => {
    expect(claseDeAscendencia('')).toBeNull();
    expect(claseDeAscendencia('   ')).toBeNull();
    expect(claseDeAscendencia('Ascendencia inventada')).toBeNull();
  });
});

describe('rarezaDeArte', () => {
  it('mapea las rarezas del parser a las claves de arte de PoB2', () => {
    expect(rarezaDeArte('Normal')).toBe('white');
    expect(rarezaDeArte('Magic')).toBe('magic');
    expect(rarezaDeArte('Rare')).toBe('rare');
    expect(rarezaDeArte('Unique')).toBe('unique');
    expect(rarezaDeArte('Gem')).toBe('gem');
    expect(rarezaDeArte('Currency')).toBe('white');
    expect(rarezaDeArte('Otra')).toBe('white');
  });
});

describe('arte incluido en la app', () => {
  it('trae los marcos y separadores de todas las rarezas sin ?import', () => {
    for (const r of RAREZAS_ARTE) {
      for (const n of [`itemsheader${r}left`, `itemsheader${r}middle`, `itemsheader${r}right`, `itemsseparator${r}`]) {
        const u = urlArte(n);
        expect(u, n).toBeTruthy();
        expect(u, n).not.toContain('?import');
      }
    }
  });

  it('trae la lámina de cada retrato y el fondo sin ?import', () => {
    expect(urlArte('background')).toBeTruthy();
    for (const [lamina] of Object.values(retratos)) {
      const u = urlArte(`background-${lamina}`);
      expect(u, String(lamina)).toBeTruthy();
      expect(u, String(lamina)).not.toContain('?import');
    }
    expect(urlArte('no-existe')).toBeNull();
  });

  it('trae los símbolos de influencia, fondo Abyss, marcos rúnicos y arte de tooltips de gemas', () => {
    for (const n of [
      'veileditemsymbol',
      'vaalitemicon',
      'fractureditemsymbol',
      'hovermodbgabyss',
      'gemhovertitle',
      'gemhovertitleunique',
      'gemhoverimageempty',
      'gemhovermodbg',
      'skillpanelskilliconframe',
    ]) {
      expect(urlArte(n), n).toBeTruthy();
    }
    for (const r of ['white', 'magic', 'rare', 'unique', 'foil']) {
      for (const p of ['left', 'middle', 'right']) {
        expect(urlArte(`runicitemsheader${r}${p}`), `runicitemsheader${r}${p}`).toBeTruthy();
      }
    }
    for (const t of ['normal', 'notable', 'keystone', 'ascendancy', 'jewel', 'oraclenormal', 'oraclenotable', 'oraclekeystone']) {
      for (const p of ['left', 'middle', 'right']) {
        expect(urlArte(`${t}passiveheader${p}`), `${t}passiveheader${p}`).toBeTruthy();
      }
    }
    for (const s of ['icon_helmet', 'icon_weapon', 'icon_body_armour', 'icon_jewel', 'ShadedOuterRing', 'ShadedInnerRing']) {
      expect(urlArte(s), s).toBeTruthy();
    }
  });

  it('detecta adornos de cabecera Abyss/Desecrated, Vaal/Mutated, Fractured y Runic', () => {
    expect(esBaseRunica('Runeforged Greatsword')).toBe(true);
    expect(esBaseRunica('Runemastered Plate')).toBe(true);
    expect(esBaseRunica("Runefather's Helm")).toBe(true);
    expect(esBaseRunica('Heavy Belt')).toBe(false);

    expect(adornosDeArte({ mods: [{ tipo: 'desecrated' }] })).toEqual({ infL: 'desecrated', infR: 'desecrated' });
    expect(adornosDeArte({ tipos: ['mutated'] })).toEqual({ infL: 'mutated', infR: 'mutated' });
    expect(adornosDeArte({ fracturado: true })).toEqual({ infL: 'fractured', infR: 'fractured' });
    expect(adornosDeArte({ base: 'Runeforged Bow', tipos: ['desecrated', 'fractured'] })).toEqual({
      infL: 'desecrated',
      infR: 'fractured',
      runic: true,
    });
    expect(attrsAdornosArte({ infL: 'desecrated', infR: 'desecrated', runic: true })).toBe(
      ' data-inf-l="desecrated" data-inf-r="desecrated" data-runic="1"',
    );
  });

  it('limpiarUrlArte quita ?import en URLs normales y respeta data: URIs', () => {
    expect(limpiarUrlArte('/src/arte-poe/background-ranger.webp?import')).toBe('/src/arte-poe/background-ranger.webp');
    expect(limpiarUrlArte('/src/arte-poe/a.png?import&v=1')).toBe('/src/arte-poe/a.png?v=1');
    expect(limpiarUrlArte('/src/arte-poe/a.png?v=1&import')).toBe('/src/arte-poe/a.png?v=1');
    expect(limpiarUrlArte('data:image/png;base64,abc')).toBe('data:image/png;base64,abc');
  });
});
