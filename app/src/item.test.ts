import { describe, expect, it } from 'vitest';
import { esTextoDePoe, leerMod, parsearItem, plantillaMod, tipoDeCabecera, valorMod } from './item';
import { ANILLO_AVANZADO, ANILLO_RARO, CARCAJ_AVANZADO, ESPANOL, EXALTED, GEMA_HABILIDAD, GEMA_SIN_TALLAR, UNICO } from './test/ejemplos';

describe('parsearItem', () => {
  it('lee la cabecera y los mods de un raro', () => {
    const it_ = parsearItem(ANILLO_RARO)!;
    expect(it_).toMatchObject({ idioma: 'en', clase: 'Rings', rareza: 'Rare', nombre: 'Gale Band', base: 'Sapphire Ring', nivelItem: 75, corrupto: true });
    expect(it_.mods.map((m) => [m.tipo, m.texto])).toEqual([
      ['implicit', '+20% to Cold Resistance'],
      ['explicit', '+52 to maximum Life'],
      ['explicit', '+15% to Fire Resistance'],
      ['explicit', 'Adds 3 to 7 Physical Damage to Attacks'],
      ['explicit', '10% reduced Mana Cost of Skills'],
    ]);
  });

  it('acepta finales de línea de Windows', () => {
    expect(parsearItem(ANILLO_RARO.replace(/\n/g, '\r\n'))!.mods).toHaveLength(5);
  });

  it('entiende la copia avanzada (tiers y rangos)', () => {
    const it_ = parsearItem(ANILLO_AVANZADO)!;
    expect(it_.mods.map((m) => [m.texto, m.tier, m.afijo])).toEqual([
      ['+20% to Cold Resistance', undefined, undefined],
      ['+52 to maximum Life', 7, 'prefix'],
      ['+15% to Fire Resistance', 5, 'suffix'],
    ]);
  });

  it('copia avanzada de PoE2: el implícito se reconoce por la cabecera, sin "(implicit)"', () => {
    const it_ = parsearItem(CARCAJ_AVANZADO)!;
    expect(it_.mods.slice(0, 3).map((m) => [m.tipo, m.texto, m.tier])).toEqual([
      ['implicit', 'Adds 1 to 3 Physical Damage to Attacks', undefined],
      ['explicit', 'Adds 5 to 7 Fire damage to Attacks', 7],
      ['explicit', '32% increased Damage with Bow Skills', 3],
    ]);
    // "Can only be equipped if you are wielding a Bow" es un requisito del carcaj, no un mod.
    expect(it_.mods.at(-1)).toMatchObject({ tipo: 'explicit', texto: '+6 to Dexterity', afijo: 'suffix', tier: 8 });
    expect(it_.mods.some((m) => m.texto.startsWith('Can only be equipped'))).toBe(false);
  });

  it('tipo según la cabecera y "Unscalable Value"', () => {
    expect(tipoDeCabecera('{ Implicit Modifier }')).toBe('implicit');
    expect(tipoDeCabecera('{ Enhancement }')).toBe('enchant');
    expect(tipoDeCabecera('{ Fractured Prefix Modifier "Hale" (Tier: 2) }')).toBe('fractured');
    expect(tipoDeCabecera('{ Desecrated Suffix Modifier "of X" (Tier: 1) }')).toBe('desecrated');
    expect(tipoDeCabecera('{ Unique Modifier — Life }')).toBe('explicit');
    expect(leerMod('Used when you are affected by a Slow — Unscalable Value')?.texto).toBe('Used when you are affected by a Slow');
  });

  it('lee currency con cantidad', () => {
    expect(parsearItem(EXALTED)).toMatchObject({ rareza: 'Currency', nombre: 'Exalted Orb', base: 'Exalted Orb', cantidad: 1234, mods: [] });
  });

  it('lee únicos', () => {
    expect(parsearItem(UNICO)).toMatchObject({ rareza: 'Unique', nombre: 'Tabula Rasa', base: 'Simple Robe' });
  });

  it('reconoce un cliente en otro idioma', () => {
    expect(parsearItem(ESPANOL)?.idioma).toBe('otro');
    expect(esTextoDePoe(ESPANOL)).toBe(true);
  });

  it('ignora texto que no es de PoE', () => {
    expect(parsearItem('hola mundo')).toBeNull();
  });
});

describe('plantillas', () => {
  it('cambia números por #', () => {
    expect(plantillaMod('Adds 3 to 7 Physical Damage to Attacks')).toBe('Adds # to # Physical Damage to Attacks');
    expect(plantillaMod('+15% to Fire Resistance')).toBe('+#% to Fire Resistance');
  });
  it('usa la media en los rangos de daño', () => {
    expect(valorMod({ texto: 'Adds 3 to 7 Physical Damage to Attacks', tipo: 'explicit', valores: [3, 7] })).toBe(5);
  });
});

describe('único corrupto con valores base fijos (Wanderlust)', () => {
  const avanzada = `Item Class: Boots
Rarity: Unique
Wanderlust
Wrapped Sandals
--------
Energy Shield: 42 (augmented)
--------
Requires: Level 11
--------
Sockets: S
--------
Item Level: 80
--------
{ Unique Modifier — Speed }
23(20)% increased Movement Speed
{ Unique Modifier — Energy Shield }
+20(15-25) to maximum Energy Shield
{ Unique Modifier — Attribute }
+4(5) to Dexterity
{ Unique Modifier }
Your speed is unaffected by Slows
--------
All the world is my home.
--------
Corrupted`;
  const esperados = ['23% increased Movement Speed', '+20 to maximum Energy Shield', '+4 to Dexterity', 'Your speed is unaffected by Slows'];

  it('quita el valor base entre paréntesis y la ambientación (copia avanzada)', () => {
    const it = parsearItem(avanzada)!;
    expect(it.mods.map((m) => m.texto)).toEqual(esperados);
    expect(it.mods[0].valores).toEqual([23]);
    expect(it.corrupto).toBe(true);
  });

  it('igual con la copia normal', () => {
    const normal = avanzada.replace(/^\{.*\}\n/gm, '').replace(/(\d)\([\d-]+\)/g, '$1');
    expect(parsearItem(normal)!.mods.map((m) => m.texto)).toEqual(esperados);
  });

  it('sin identificar, la ambientación no cuenta como mod', () => {
    const t = avanzada.replace(/--------\n\{ Unique Modifier — Speed[\s\S]*?by Slows\n/, '').replace('--------\nCorrupted', '--------\nUnidentified');
    expect(parsearItem(t)!.mods).toEqual([]);
  });
});

describe('joya única con mods de elección (Pale Sovereign\'s Demand)', () => {
  const texto = (cab: string) => `Item Class: Jewels
Rarity: Unique
Pale Sovereign's Demand
Diamond
--------
Limited to: 1
--------
Item Level: 82
--------
${cab}Grants Lesser Entropy Affinity(...)
${cab}Grants Moderate Lancing Affinity(...)
--------
Her endeavours to halt the Waking Decay demanded blood,
and the nations fell over themselves to answer her call.
Each offering was a new thread to unravel the Flaw of Flesh,
though treading new ground does result in some failures...
--------
Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.
--------
Corrupted`;

  it.each([['avanzada', '{ Unique Modifier }\n'], ['avanzada implícita', '{ Implicit Modifier }\n'], ['normal', '']])('copia %s: solo los mods, sin «(...)»', (_n, cab) => {
    expect(parsearItem(texto(cab))!.mods.map((m) => m.texto)).toEqual(['Grants Lesser Entropy Affinity', 'Grants Moderate Lancing Affinity']);
  });
});

describe('gemas de PoE2', () => {
  it('lee una gema de habilidad tallada y elimina ZWSP', () => {
    const it_ = parsearItem(`\u200b${GEMA_HABILIDAD}`)!;
    expect(it_).toMatchObject({ idioma: 'en', clase: 'Skill Gems', rareza: 'Gem', nombre: 'Conductive Runes', base: 'Conductive Runes', mods: [] });
  });

  it('añade el nivel a una gema sin tallar sin duplicarlo', () => {
    expect(parsearItem(GEMA_SIN_TALLAR)).toMatchObject({
      rareza: 'Currency',
      nombre: 'Uncut Skill Gem (Level 19)',
      base: 'Uncut Skill Gem (Level 19)',
    });
    const yaConNivel = GEMA_SIN_TALLAR.replace('Uncut Skill Gem\n', 'Uncut Skill Gem (Level 19)\n');
    expect(parsearItem(yaConNivel)).toMatchObject({
      nombre: 'Uncut Skill Gem (Level 19)',
      base: 'Uncut Skill Gem (Level 19)',
    });
  });

  it('no confunde el nivel requerido ni el Item Level con el nivel de una gema sin tallar', () => {
    const soloReq = `Item Class: Uncut Skill Gems\nRarity: Currency\nUncut Skill Gem\n--------\nRequirements:\nLevel: 10\n--------\nItem Level: 75`;
    expect(parsearItem(soloReq)?.nombre).toBe('Uncut Skill Gem');
  });
});

describe('Distorted Amulet con { Enhancement }', () => {
  it('clasifica los Allocates bajo { Enhancement } como enchant y el implícito aparte', () => {
    const amuleto = `Item Class: Amulets
Rarity: Normal
Distorted Amulet
--------
Item Level: 73
--------
{ Enhancement }
Allocates Ngamahu's Scorching
{ Enhancement }
Allocates One with the River
--------
{ Implicit Modifier }
-1 Suffix Modifier allowed`;
    const it_ = parsearItem(amuleto)!;
    expect(it_.mods.map((m) => [m.tipo, m.texto])).toEqual([
      ['enchant', "Allocates Ngamahu's Scorching"],
      ['enchant', 'Allocates One with the River'],
      ['implicit', '-1 Suffix Modifier allowed'],
    ]);
  });
});

describe('descripciones de uso y marcas que no son mods', () => {
  it('charm (copia normal y avanzada): ignora "Used automatically..." pero conserva "Used when..."', () => {
    const charmAvanzado = `Item Class: Charms
Rarity: Magic
Mistbound Thawing Charm of the Apprentice
--------
Lasts 3.00 Seconds
Consumes 67 (augmented) of 80 Charges on use
Currently has 80 Charges
Grants Immunity to Freeze
--------
Requires: Level 20
--------
Item Level: 38
--------
{ Implicit Modifier }
Used when you become Frozen — Unscalable Value
--------
{ Prefix Modifier "Mistbound" (Tier: 6) — Mana }
Recover 70(61-80) Mana when Used
{ Suffix Modifier "of the Apprentice" (Tier: 6) }
16(15-17)% reduced Charges per use
--------
Used automatically when condition is met. Can only hold charges while in belt. Refill at Wells or by killing monsters.`;

    const charmNormal = charmAvanzado
      .replace(/^\{.*\}\n/gm, '')
      .replace(' — Unscalable Value', ' (implicit)')
      .replace(/(\d+)\([\d-]+\)/g, '$1');

    for (const texto of [charmAvanzado, charmNormal]) {
      const it_ = parsearItem(texto)!;
      expect(it_.mods.map((m) => [m.tipo, m.texto])).toEqual([
        ['implicit', 'Used when you become Frozen'],
        ['explicit', 'Recover 70 Mana when Used'],
        ['explicit', '16% reduced Charges per use'],
      ]);
    }
  });

  it('ignora descripciones de reliquias, logbooks, llaves y marcas como Twice Corrupted', () => {
    const relic = `Item Class: Relics
Rarity: Magic
Dekhara's Urn Relic
--------
Item Level: 53
--------
Gain 45 Sacred Water at the start of the Trial
--------
Place this item on the Relic Altar at the start of the Trial of the Sekhemas`;
    expect(parsearItem(relic)!.mods.map((m) => m.texto)).toEqual([
      'Gain 45 Sacred Water at the start of the Trial',
    ]);

    const logbook = `Item Class: Expedition Logbooks
Rarity: Rare
Lost Chronicle
Expedition Logbook
--------
Item Level: 80
--------
Area contains 20% increased number of Runic Monster Markers
--------
Consumed via the Atlas at a Logbook Expedition node.
Take this item to Dannig in your Hideout to open portals to an expedition.`;
    expect(parsearItem(logbook)!.mods.map((m) => m.texto)).toEqual([
      'Area contains 20% increased number of Runic Monster Markers',
    ]);

    const dobleCorrupto = `Item Class: Rings
Rarity: Rare
Doom Loop
Sapphire Ring
--------
Item Level: 80
--------
+50 to maximum Life
--------
Twice Corrupted`;
    const it_ = parsearItem(dobleCorrupto)!;
    expect(it_.corrupto).toBe(true);
    expect(it_.mods.map((m) => m.texto)).toEqual(['+50 to maximum Life']);
  });
});