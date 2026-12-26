import { describe, expect, it } from 'vitest';
import { compararBasica } from './equipado';
import { parsearItem } from './item';
import { equipoDeBuild, huecosCambiados, MARCA_CODIGO, pareceCodigo } from './pob-codigo';
import { leerPropiedades } from './propiedades';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
	<Build level="83" className="Duelist" ascendClassName="Master at Arms"/>
	<Items activeItemSet="2" weaponSet="1">
		<Item id="1">
			Rarity: RARE
Morbid Hunger
Holy Longsword
Crafted: true
Prefix: {range:1,0.9375}LocalAddedColdDamageTwoHand6
Item Level: 79
Quality: 20
Sockets: S S
Rune: Greater Iron Rune
LevelReq: 75
Implicits: 3
{enchant}{rune}36% increased Physical Damage
{enchant}{rune}Bonded: 40% increased effect of Fully Broken Armour
Purifies on Killing Blow
{tags:elemental_damage,damage}{prefix}{desecrated}Adds 71 to 128 Fire Damage
{tags:attack,speed}{suffix}{range:0.5}(23-25)% increased Attack Speed
Corrupted
			<ModRange id="3" range="0.5"/>
		</Item>
		<Item id="2">
			Rarity: UNIQUE
Berek&apos;s Grip
Two-Stone Ring
Item Level: 79
Catalyst: Tul's
CatalystQuality: 20
Implicits: 1
{tags:cold}{range:1}+(12-16)% to Cold and Lightning Resistances
{tags:attribute}{range:1}+(10-20) to Dexterity and Intelligence
{variant:2}+99 to maximum Life
		</Item>
		<Item id="3">
			Rarity: RARE
Hate Nails
Detailed Mitts
Armour: 198
Item Level: 50
Implicits: 0
{range:0.5}+(11-19) to maximum Life
{range:0.105263}+(80-99) to maximum Life
		</Item>
		<Item id="4">
			Rarity: MAGIC
Bubbling Ultimate Life Flask of the Constant
Item Level: 61
Implicits: 0
{range:0.142857}(23-30)% increased Charges gained
		</Item>
		<Item id="5">
			Rarity: RARE
Algo Nuevo
Base Que No Existe
Item Level: 61
Implicits: 0
		</Item>
		<Item id="6">
			Rarity: MAGIC
Sturdy Detailed Mitts of Skill
Implicits: 0
+5 to Dexterity
		</Item>
		<ItemSet id="1"><Slot itemId="6" name="Gloves"/></ItemSet>
		<ItemSet id="2">
			<Slot itemId="1" itemPbURL="" name="Weapon 1"/>
			<Slot itemId="6" name="Weapon 1 Swap"/>
			<Slot itemId="0" name="Weapon 2"/>
			<Slot itemId="2" name="Ring 1"/>
			<Slot itemId="3" name="Gloves"/>
			<Slot active="true" itemId="4" name="Flask 1"/>
			<Slot itemId="5" name="Boots"/>
		</ItemSet>
	</Items>
</PathOfBuilding2>`;

describe('equipo de un código de PoB2', () => {
  it('saca las piezas del conjunto activo, en su hueco', async () => {
    const { equipado, omitidas } = await equipoDeBuild(XML);
    expect(Object.keys(equipado).sort()).toEqual(['Flask 1', 'Gloves', 'Ring 1', 'Weapon 1', 'Weapon 1 Swap']);
    expect(omitidas).toEqual(['Boots']);
    const otro = await equipoDeBuild(XML.replace('activeItemSet="2"', 'activeItemSet="1"'));
    expect(parsearItem(otro.equipado.Gloves)).toMatchObject({ clase: 'Gloves', rareza: 'Magic', nombre: 'Sturdy Detailed Mitts of Skill' });
  });

  it('las convierte en items que entiende la app, con las tiradas resueltas', async () => {
    const { equipado } = await equipoDeBuild(XML);
    const espada = parsearItem(equipado['Weapon 1'])!;
    expect(espada).toMatchObject({ clase: 'Two Hand Swords', nombre: 'Morbid Hunger', base: 'Holy Longsword', nivelItem: 79, corrupto: true });
    expect(espada.mods.map((m) => [m.texto, m.tipo])).toEqual([
      ['36% increased Physical Damage', 'rune'],
      ['Purifies on Killing Blow', 'implicit'],
      ['Adds 71 to 128 Fire Damage', 'desecrated'],
      ['24% increased Attack Speed', 'explicit'],
    ]);
    expect(leerPropiedades(equipado['Weapon 1'])).toMatchObject({ calidad: 20, huecosRuna: 2, nivelRequerido: 75 });
    expect(parsearItem(equipado.Gloves)!.mods.map((m) => m.texto)).toEqual(['+97 to maximum Life']); // híbrido y puro, en una línea como en el juego
    expect(leerPropiedades(equipado.Gloves).armadura).toBe(198);
  });

  it('aplica el catalizador y descarta los mods de otras variantes', async () => {
    const anillo = parsearItem((await equipoDeBuild(XML)).equipado['Ring 1'])!;
    expect(anillo.nombre).toBe("Berek's Grip");
    expect(anillo.mods.map((m) => m.texto)).toEqual(['+19% to Cold and Lightning Resistances', '+20 to Dexterity and Intelligence']);
  });

  it('no inventa una subida de DPS: el código no trae el daño del arma', async () => {
    const { equipado } = await equipoDeBuild(XML);
    expect(equipado['Weapon 1'].endsWith(MARCA_CODIGO)).toBe(true);
    const nueva = parsearItem(`Item Class: Two Hand Swords
Rarity: Rare
Otra
Holy Longsword
--------
Physical Damage: 100-200
Critical Hit Chance: 5.00%
Attacks per Second: 1.50
--------
Item Level: 79
--------
30% increased Attack Speed`)!;
    const [h] = compararBasica(nueva, equipado);
    expect(h.actual).toBe('Morbid Hunger, Holy Longsword');
    expect(h.lineas).toEqual([]);
    expect(h.basico).toMatchObject({ suben: 1 });
  });

  it('no falla con una build sin equipo', async () => {
    expect(await equipoDeBuild('<PathOfBuilding2><Build level="1"/></PathOfBuilding2>')).toEqual({ equipado: {}, omitidas: [] });
  });
});

describe('pegar otra vez la build', () => {
  const build = (arma: string, anillo: string, id = 'a') => `<PathOfBuilding2><Items activeItemSet="1">
    <Item id="1">Rarity: RARE\n${arma}\nHoly Longsword\nUnique ID: ${id}\nImplicits: 0</Item>
    <Item id="2">Rarity: RARE\n${anillo}\nPrismatic Ring\nImplicits: 0</Item>
    <ItemSet id="1"><Slot itemId="1" name="Weapon 1"/><Slot itemId="2" name="Ring 1"/><Slot itemId="0" name="Belt"/></ItemSet>
  </Items></PathOfBuilding2>`;

  it('dice qué huecos cambian', () => {
    expect(huecosCambiados(build('Uno', 'Aro'), build('Dos', 'Aro'))).toEqual(['Weapon 1']);
    expect(huecosCambiados(build('Uno', 'Aro'), build('Uno', 'Aro', 'b'))).toEqual([]);
    expect(huecosCambiados(build('Uno', 'Aro').replace('itemId="2"', 'itemId="0"'), build('Uno', 'Aro'))).toEqual(['Ring 1']);
  });

  it('distingue un código o enlace de pobb.in/pastebin de un nombre', () => {
    expect(pareceCodigo(`eNrt${'aB3_-'.repeat(60)}\n`)).toBe(true);
    expect(pareceCodigo('https://pobb.in/AbC123_-xyz')).toBe(true);
    expect(pareceCodigo('https://pastebin.com/raw/xYz7890a')).toBe(true);
    expect(pareceCodigo('pobb.in/AbC123')).toBe(true);
    expect(pareceCodigo('Mi arquera')).toBe(false);
    expect(pareceCodigo('https://poe.ninja/poe2/builds')).toBe(false);
  });
});
