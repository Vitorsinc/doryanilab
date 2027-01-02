import { describe, expect, it } from 'vitest';
import {
  construirRegexTablets,
  detectarModsValiososTablet,
  filtrarModsTablet,
  idsTabletPorDefecto,
  MODS_TABLET,
  resumenModsTablet,
  tipoTabletDeNombre,
} from './tablets';

describe('tablets', () => {
  it('filtra mods por tipo, valor y texto', () => {
    const altos = filtrarModsTablet('irradiated', 'alto');
    expect(altos.length).toBeGreaterThan(0);
    expect(altos.every((m) => m.valor === 'alto' && m.tipos.includes('irradiated'))).toBe(true);

    const buscados = filtrarModsTablet('overseer', 'todos', 'bosses');
    expect(buscados.length).toBeGreaterThan(0);
  });

  it('construye la regex combinada y la parte en bloques si no cabe', () => {
    const r = construirRegexTablets(['qty-waystones', 'rarity-items', 'rare-monsters'], 250);
    expect(r.texto).toBe('"tems f|r of ra|ones f"');
    expect(r.incluidos).toBe(3);
    expect(r.omitidos).toBe(0);

    const corto = construirRegexTablets(['qty-waystones', 'rarity-items', 'rare-monsters'], 12);
    expect(corto.bloques.length).toBeGreaterThan(1);
    for (const b of corto.bloques) expect(b.length).toBeLessThanOrEqual(12);
    expect(corto.omitidos).toBe(0);
  });

  it('cada regex encuentra su mod y ninguno de otro efecto', () => {
    const texto = (t: string) => t.replace(/\((\d+)-\d+\)/g, '$1').toLowerCase();
    for (const m of MODS_TABLET) {
      const hallados = MODS_TABLET.filter((o) => new RegExp(m.regex, 'i').test(texto(o.texto)));
      expect(hallados, m.id).toContain(m);
      // Los de Overseer «1 additional …» coinciden con su gemelo general, que hace lo mismo.
      if (!m.regex.startsWith('\\d') && m.id !== 'azmeri-extra') expect(hallados, m.id).toHaveLength(1);
    }
  });

  it('cada tipo tiene sus marcados de serie', () => {
    expect(idsTabletPorDefecto('ritual').every((id) => id.startsWith('ritual-'))).toBe(true);
    expect(idsTabletPorDefecto('irradiated')).toContain('qty-waystones');
  });

  it('detecta mods valiosos en las líneas de una tablet', () => {
    const encontrados = detectarModsValiososTablet([
      '35% increased Quantity of Waystones found in Map',
      'Map has 30% increased number of Rare Monsters',
    ]);
    const ids = encontrados.map((m) => m.id);
    expect(ids).toContain('qty-waystones');
    expect(ids).toContain('rare-monsters');
  });

  it('reconoce el tipo de tablet por nombre y resume sus mejores mods incluida Temple Tablet', () => {
    expect(tipoTabletDeNombre('Ritual Tablet')).toBe('ritual');
    expect(tipoTabletDeNombre('Temple Tablet')).toBe('temple');
    expect(tipoTabletDeNombre('Clear Skies')).toBeUndefined();

    const r = resumenModsTablet('temple');
    expect(r.propiosAlto.map((m) => m.id)).toContain('temple-crystal');
    expect(r.generalesAlto.length).toBeGreaterThan(0);
    expect(r.regex.texto).toContain('al crys');
  });
});
