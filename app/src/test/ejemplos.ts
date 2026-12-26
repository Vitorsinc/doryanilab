// Textos de ejemplo con el formato de Ctrl+C de PoE2 (cliente en inglés), escritos a mano para las pruebas.
export const ANILLO_RARO = `Item Class: Rings
Rarity: Rare
Gale Band
Sapphire Ring
--------
Requires: Level 40
--------
Item Level: 75
--------
+20% to Cold Resistance (implicit)
--------
+52 to maximum Life
+15% to Fire Resistance
Adds 3 to 7 Physical Damage to Attacks
10% reduced Mana Cost of Skills
--------
Corrupted`;

export const ANILLO_AVANZADO = `Item Class: Rings
Rarity: Rare
Gale Band
Sapphire Ring
--------
Item Level: 75
--------
{ Implicit Modifier }
+20(20-30)% to Cold Resistance (implicit)
--------
{ Prefix Modifier "Hale" (Tier: 7) — Life }
+52(40-59) to maximum Life
{ Suffix Modifier "of the Furnace" (Tier: 5) — Elemental, Fire, Resistance }
+15(11-15)% to Fire Resistance`;

// Copia avanzada (Ctrl+Alt+C) real de PoE2: los implícitos NO llevan "(implicit)", solo la cabecera
// "{ Implicit Modifier }" (formato confirmado con los ejemplos reales de Exiled Exchange 2).
export const CARCAJ_AVANZADO = `Item Class: Quivers
Rarity: Rare
Cataclysm Bolt
Broadhead Quiver
--------
Requires: Level 36
--------
Item Level: 67
--------
{ Implicit Modifier — Damage, Physical, Attack }
Adds 1(1-2) to 3(3-4) Physical Damage to Attacks
--------
{ Prefix Modifier "Smoldering" (Tier: 7) — Damage, Elemental, Fire, Attack }
Adds 5(4-6) to 7(7-10) Fire damage to Attacks
{ Prefix Modifier "Fledgling's" (Tier: 3) — Damage, Attack }
32(25-34)% increased Damage with Bow Skills
{ Suffix Modifier "of Flight" (Tier: 3) — Speed }
30(26-32)% increased Projectile Speed
{ Suffix Modifier "of Success" (Tier: 5) — Life }
Gain 9(7-9) Life per enemy killed
{ Suffix Modifier "of the Lynx" (Tier: 8) — Attribute }
+6(5-8) to Dexterity
--------
Can only be equipped if you are wielding a Bow`;

// Arma de dos manos como la de la captura de PoE Overlay II (Chimeric Beak, Montante, ilvl 60). Las cifras de
// daño están elegidas para dar exactamente lo que muestra esa captura: pDPS 370.87, eDPS 47.15, DPS 418.02.
// En PoE2 el daño copiado ya incluye calidad y mods locales (por eso lleva "(augmented)").
export const MONTANTE_RARO = `Item Class: Two Hand Swords
Rarity: Rare
Chimeric Beak
Montante
--------
Quality: +20% (augmented)
Physical Damage: 255-390 (augmented)
Fire Damage: 31-51 (augmented)
Critical Hit Chance: 8.32% (augmented)
Attacks per Second: 1.15
--------
Requires: Level 56, 96 Str, 39 Dex
--------
Sockets: S S
--------
Item Level: 60
--------
36% increased Physical Damage (rune)
17% increased Area of Effect for Attacks (rune)
--------
112% increased Physical Damage
Adds 31 to 51 Fire Damage
+1.32% to Critical Hit Chance
+12 to Strength (fractured)
--------
Fractured Item`;

// Misma arma con la copia avanzada (Ctrl+Alt+C): cabeceras de prefijo/sufijo con tier.
export const MONTANTE_AVANZADO = `Item Class: Two Hand Swords
Rarity: Rare
Chimeric Beak
Montante
--------
Quality: +20% (augmented)
Physical Damage: 255-390 (augmented)
Fire Damage: 31-51 (augmented)
Critical Hit Chance: 8.32% (augmented)
Attacks per Second: 1.15
--------
Requires: Level 56, 96 Str, 39 Dex
--------
Sockets: S S
--------
Item Level: 60
--------
36% increased Physical Damage (rune)
17% increased Area of Effect for Attacks (rune)
--------
{ Prefix Modifier "Tempered" (Tier: 6) — Damage, Physical, Attack }
112(105-119)% increased Physical Damage
{ Prefix Modifier "Smouldering" (Tier: 5) — Damage, Elemental, Fire, Attack }
Adds 31(28-37) to 51(44-56) Fire Damage
{ Suffix Modifier "of Menace" (Tier: 3) — Attack, Critical }
+1.32(1.21-1.40)% to Critical Hit Chance
{ Fractured Suffix Modifier "of the Wrestler" (Tier: 4) — Attribute }
+12(9-12) to Strength (fractured)
--------
Fractured Item`;

// Armadura de cuerpo rara (defensas con calidad aplicada, como las copia el juego).
export const ARMADURA_RARA = `Item Class: Body Armours
Rarity: Rare
Grim Shell
Advanced Chain Mail
--------
Quality: +12% (augmented)
Armour: 612 (augmented)
Energy Shield: 98 (augmented)
--------
Requires: Level 65, 86 Str, 86 Int
--------
Sockets: S S
--------
Item Level: 79
--------
+85 to maximum Life
+38% to Fire Resistance
--------
Corrupted`;

// Escudo con bloqueo.
export const ESCUDO_RARO = `Item Class: Shields
Rarity: Rare
Rune Guard
Crucible Tower Shield
--------
Block chance: 26% (augmented)
Armour: 320 (augmented)
--------
Requires: Level 45, 85 Str
--------
Item Level: 70
--------
+60 to maximum Life`;

export const EXALTED =`Item Class: Stackable Currency
Rarity: Currency
Exalted Orb
--------
Stack Size: 1,234/5,000
--------
Augments a Rare item with a new random modifier
--------
Right click this item then left click a rare item to apply it.`;

export const UNICO = `Item Class: Body Armours
Rarity: Unique
Tabula Rasa
Simple Robe
--------
Item Level: 80
--------
Sockets: S S S S S S
--------
"Unwritten, unbound"`;

export const ESPANOL = `Clase de objeto: Anillos
Rareza: Raro
Banda de vendaval
Anillo de zafiro
--------
Nivel de objeto: 75`;

// Waystone raro T15 con mods peligrosos, un aviso y un mod bueno (formato real de Ctrl+C en PoE2).
export const WAYSTONE_PELIGROSO = `Item Class: Waystones
Rarity: Rare
Blighted Cairn
Waystone (Tier 15)
--------
Waystone Tier: 15
Revives Available: 2
Monster Pack Size: +28% (augmented)
Monster Rarity: +35% (augmented)
Monster Effectiveness: +42% (augmented)
Item Rarity: +95% (augmented)
Waystone Drop Chance: +180% (augmented)
--------
Item Level: 80
--------
Players have 38% less Recovery Rate of Life and Energy Shield
-4% maximum Player Resistances
Monsters deal 18% of Damage as Extra Lightning
Monsters take 35% reduced Extra Damage from Critical Hits
Area contains 16 additional Abysses
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.`;

// Waystone raro T15 con solo avisos (sin peligros por defecto) y copia avanzada.
export const WAYSTONE_PRECAUCION = `Item Class: Waystones
Rarity: Rare
Sunken Bastion
Waystone (Tier 15)
--------
Waystone Tier: 15
Revives Available: 3
Monster Pack Size: +22% (augmented)
Magic Monsters: +30% (augmented)
Item Rarity: +72% (augmented)
--------
Item Level: 80
--------
{ Prefix Modifier "Barricaded" (Tier: 2) — Defences }
Monsters are Armoured
{ Suffix Modifier "of Drought" (Tier: 1) — Flask }
Players gain 38(35-45)% reduced Flask Charges
{ Prefix Modifier "Teeming" (Tier: 2) }
Area contains 15(12-18) additional packs of Ezomyte Monsters
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.`;

// Waystone raro T14 seguro con mods buenos y normales.
export const WAYSTONE_SEGURO = `Item Class: Waystones
Rarity: Rare
Verdant Refuge
Waystone (Tier 14)
--------
Waystone Tier: 14
Revives Available: 4
Monster Pack Size: +19% (augmented)
Magic Monsters: +24% (augmented)
Rare Monsters: +30% (augmented)
Item Rarity: +64% (augmented)
--------
Item Level: 79
--------
Area contains 16 additional packs of Undead
Monsters have 30% increased Accuracy Rating
Monsters have 35% increased Stun Buildup
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.`;

// Precursor Tablet mágico (PoE2 Atlas).
export const PRECURSOR_TABLET = `Item Class: Tablet
Rarity: Magic
Brimming Breach Tablet of the Collector
--------
Adds an Otherworldy Breach to a Map (implicit)
10 uses remaining (implicit)
--------
Item Level: 79
--------
Breaches in Map have 18% increased Pack Size
15% increased Rarity of Items found in Map
--------
Can be used in a Completed Tower on your Atlas to influence surrounding Maps. Tablets are consumed once placed into a Tower.`;

// Copia avanzada real (2026-12-21): los mods de ataque salen con la tirada base y el aumento por calidad en la cabecera.
// En el juego se ven como «Adds 5 to 98 Lightning damage» y «Adds 33 to 51 Cold damage».
export const ANILLO_CALIDAD = `Item Class: Rings
Rarity: Rare
Soul Hold
Breach Ring
--------
Quality (Attack Modifiers): +40% (augmented)
--------
Requires: Level 60
--------
Item Level: 79
--------
{ Implicit Modifier }
+20% to Maximum Quality
--------
{ Prefix Modifier "Electrocuting" (Tier: 1) — Damage, Elemental, Lightning, Attack — 40% Increased }
Adds 4(1-4) to 70(60-71) Lightning damage to Attacks
{ Prefix Modifier "Entombing" (Tier: 1) — Damage, Elemental, Cold, Attack — 40% Increased }
Adds 24(21-24) to 37(32-37) Cold damage to Attacks
{ Prefix Modifier "Coursing" (Tier: 3) — Damage, Elemental, Lightning }
28(23-28)% increased Lightning Damage
{ Suffix Modifier "of the Falcon" (Tier: 5) — Attribute }
+19(17-20) to Dexterity
{ Suffix Modifier "of the Rainbow" (Tier: 1) — Elemental, Fire, Cold, Lightning, Resistance }
+16(15-16)% to all Elemental Resistances
{ Desecrated Suffix Modifier "of the Lightning" (Tier: 2) — Elemental, Lightning, Resistance }
+38(36-40)% to Lightning Resistance`;

// Gemas de PoE2 (habilidad tallada, sin tallar y soporte).
export const GEMA_HABILIDAD = `Item Class: Skill Gems
Rarity: Gem
Conductive Runes
--------
Attack
AoE, Lightning, Duration, Hazard
Level: 20 (Max)
Cost: 81 Ward
Quality: +20% (augmented)
Critical Hit Chance: 7.00%
--------
Requires: Level 90
--------
Sockets: G G G
--------
Spend Runic Ward to create a number of Hazardous Runes in a cone in front of you.
--------
Skills can be managed in the Skills Panel.`;

export const GEMA_SIN_TALLAR = `Item Class: Uncut Skill Gems
Rarity: Currency
Uncut Skill Gem
--------
Level: 19
--------
Right click to engrave a Skill Gem of up to Level 19.`;

export const GEMA_SOPORTE = `Item Class: Support Gems
Rarity: Gem
Brutality I
--------
Support, Physical
Level: 1
Cost Multiplier: 120%
--------
Supports any skill that deals damage.
--------
Place into a Skill's Support Socket to apply its effect.`;
