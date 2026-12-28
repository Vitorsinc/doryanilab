import { describe, expect, it } from 'vitest';
import { aplicarModo, minimoAmpliado, minimoSegunModo } from './amplio';
import { parsearItem } from './item';
import { calcularDerivados, filtrosDerivados } from './pseudo';
import { ANILLO_RARO, CARCAJ_AVANZADO } from './test/ejemplos';
import type { Filtro } from './trade';

// Anillo real devuelto por el trade de PoE2 para pseudo_total_elemental_resistance ≥ 80 (2026-12):
// 27 (fuego) + 3 × 11 (todas) + 22 (frío) = 82. Si "all Elemental" contase una vez serían 60 y no saldría.
const RUBI_REAL = `Item Class: Rings
Rarity: Rare
Doom Loop
Ruby Ring
--------
Item Level: 80
--------
+27% to Fire Resistance (implicit)
--------
+195 to Evasion Rating
+17 to Dexterity
+11% to all Elemental Resistances
+22% to Cold Resistance`;

const HIBRIDO = `Item Class: Amulets
Rarity: Rare
Test Pendant
Gold Amulet
--------
Item Level: 80
--------
+8 to all Attributes (implicit)
--------
+12 to Strength and Dexterity
+30% to Fire and Chaos Resistances
-7% to Chaos Resistance
+40 to maximum Life
+20 to maximum Mana`;

const porId = (texto: string) => Object.fromEntries(calcularDerivados(parsearItem(texto)!).map((d) => [d.id || d.texto, d]));

describe('calcularDerivados', () => {
  it('suma resistencias con "all Elemental" contando tres veces (como el trade real)', () => {
    const d = porId(RUBI_REAL);
    expect(d['pseudo.pseudo_total_elemental_resistance'].valor).toBe(82);
    expect(d['pseudo.pseudo_total_elemental_resistance'].texto).toBe('+82% total Elemental Resistance');
    expect(d['pseudo.pseudo_total_fire_resistance'].valor).toBe(38);
    expect(d['pseudo.pseudo_total_cold_resistance'].valor).toBe(33);
    expect(d['pseudo.pseudo_total_lightning_resistance'].valor).toBe(11);
    expect(d['pseudo.pseudo_total_dexterity'].valor).toBe(17);
    expect(d['pseudo.pseudo_total_attributes'].valor).toBe(17);
    expect(d['pseudo.pseudo_total_resistance']).toBeUndefined(); // sin caos: sería igual que el elemental
    expect(d['pseudo.pseudo_total_life']).toBeUndefined();
  });

  it('reparte mods híbridos, "all Attributes" y respeta el signo negativo', () => {
    const d = porId(HIBRIDO);
    expect(d['pseudo.pseudo_total_strength'].valor).toBe(20);
    expect(d['pseudo.pseudo_total_dexterity'].valor).toBe(20);
    expect(d['pseudo.pseudo_total_intelligence'].valor).toBe(8);
    expect(d['pseudo.pseudo_total_attributes'].valor).toBe(48);
    expect(d['pseudo.pseudo_total_fire_resistance'].valor).toBe(30);
    expect(d['pseudo.pseudo_total_chaos_resistance'].valor).toBe(23);
    expect(d['pseudo.pseudo_total_resistance'].valor).toBe(53);
    expect(d['pseudo.pseudo_total_life'].valor).toBe(40);
    expect(d['pseudo.pseudo_total_mana'].valor).toBe(20);
  });

  it('carcaj (copia avanzada): destreza, daño añadido informativo y recuento de afijos', () => {
    const lista = calcularDerivados(parsearItem(CARCAJ_AVANZADO)!);
    const d = Object.fromEntries(lista.map((x) => [x.id || x.texto, x]));
    expect(d['pseudo.pseudo_total_dexterity'].texto).toBe('+6 total to Dexterity');
    expect(d['pseudo.pseudo_total_attributes'].valor).toBe(6);
    const info = lista.filter((x) => x.clase === 'info').map((x) => x.texto);
    expect(info).toEqual([
      'Adds 5 to 7 Elemental Damage to Attacks (media 6)',
      'Adds 1 to 3 Physical Damage to Attacks (media 2)',
    ]);
    expect(d['pseudo.pseudo_number_of_affix_mods'].valor).toBe(5);
    expect(d['pseudo.pseudo_number_of_empty_prefix_mods'].valor).toBe(1);
    expect(d['pseudo.pseudo_number_of_empty_suffix_mods']).toBeUndefined();
  });

  it('copia normal (sin cabeceras): no hay recuento de afijos', () => {
    const lista = calcularDerivados(parsearItem(ANILLO_RARO)!);
    expect(lista.some((x) => x.clase === 'contador')).toBe(false);
    expect(lista.find((x) => x.id === 'pseudo.pseudo_total_elemental_resistance')?.valor).toBe(35);
  });
});

describe('filtrosDerivados', () => {
  it('desmarcados, con mínimo según tolerancia en sumas, exacto en contadores y sin id en informativos', () => {
    const f = filtrosDerivados(parsearItem(CARCAJ_AVANZADO)!, 0.1);
    expect(f.every((x) => !x.activo)).toBe(true);
    const dex = f.find((x) => x.statId === 'pseudo.pseudo_total_dexterity')!;
    expect(dex).toMatchObject({ min: 5, minBase: 5, derivado: 'suma' });
    const exacto = filtrosDerivados(parsearItem(CARCAJ_AVANZADO)!, 0).find((x) => x.statId === 'pseudo.pseudo_total_dexterity')!;
    expect(exacto.min).toBe(exacto.mod.valores?.[0]);
    expect(f.find((x) => x.statId === 'pseudo.pseudo_number_of_affix_mods')).toMatchObject({ min: 5, derivado: 'contador' });
    const info = f.filter((x) => x.derivado === 'info');
    expect(info.length).toBe(2);
    expect(info.every((x) => x.statId === undefined && x.min === undefined)).toBe(true);
  });

  it('no baja a 0 el mínimo de una suma con tolerancia', () => {
    const anillo = parsearItem(`Item Class: Rings
Rarity: Rare
Test Ring
Ruby Ring
--------
Item Level: 80
--------
+1% to Fire Resistance`)!;
    const fuego = filtrosDerivados(anillo, 0.1).find((x) => x.statId === 'pseudo.pseudo_total_fire_resistance')!;
    expect(fuego.min).toBe(1);
    expect(fuego.minBase).toBe(1);
    const elemental = filtrosDerivados(anillo, 0.1).find((x) => x.statId === 'pseudo.pseudo_total_elemental_resistance')!;
    expect(elemental.min).toBe(1);
  });

  it('formatea y pre-rellena sumas negativas sin "+-"', () => {
    const ventor = parsearItem(`Item Class: Rings
Rarity: Unique
Ventor's Gamble
Gold Ring
--------
Item Level: 80
--------
-36% to Fire Resistance
-36% to Cold Resistance
+5% to Lightning Resistance`)!;
    const total = filtrosDerivados(ventor, 0.1).find((x) => x.statId === 'pseudo.pseudo_total_elemental_resistance')!;
    expect(total.mod.texto).toBe('-67% total Elemental Resistance');
    expect(total.min).toBe(-67);
    expect(total.minBase).toBe(-67);
  });
});

describe('modo Amplio', () => {
  it('rebaja un 10 % hacia abajo, sin bajar de 0', () => {
    expect(minimoAmpliado(10)).toBe(9);
    expect(minimoAmpliado(70)).toBe(63);
    expect(minimoAmpliado(5)).toBe(4);
    expect(minimoAmpliado(1)).toBe(1);
    expect(minimoAmpliado(0)).toBe(0);
    expect(minimoAmpliado(-5)).toBe(-5);
    expect(minimoAmpliado(2.5)).toBe(2.2);
  });

  it('no rebaja contadores de afijos', () => {
    expect(minimoSegunModo({ minBase: 1, derivado: 'contador' }, 'amplio')).toBe(1);
    expect(minimoSegunModo({ minBase: 30, derivado: 'suma' }, 'amplio')).toBe(27);
    expect(minimoSegunModo({ minBase: 30 }, 'rapido')).toBe(30);
  });

  it('aplica y deshace el modo sin tocar mínimos editados a mano ni filtros sin mínimo base', () => {
    const mod = { texto: 'x', tipo: 'explicit' as const, valores: [1] };
    const f: Filtro[] = [
      { mod, activo: true, min: 50, minBase: 50 },
      { mod, activo: true, min: 12, minBase: 40, editado: true },
      { mod, activo: true },
    ];
    aplicarModo(f, 'amplio');
    expect(f.map((x) => x.min)).toEqual([45, 12, undefined]);
    aplicarModo(f, 'rapido');
    expect(f.map((x) => x.min)).toEqual([50, 12, undefined]);
  });
});
