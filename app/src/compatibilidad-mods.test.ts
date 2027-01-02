import { describe, expect, it } from 'vitest';
import { filtrarCatalogoCompatible } from './compatibilidad-mods';
import type { EntradaCatalogoStat } from './trade';

const CATALOGO: EntradaCatalogoStat[] = [
  { id: 'pseudo.life', ids: ['pseudo.life'], texto: '+# total maximum Life', tipo: 'pseudo' },
  { id: 'pseudo.fire', ids: ['pseudo.fire'], texto: '+#% total to Fire Resistance', tipo: 'pseudo' },
  { id: 'pseudo.empty_p', ids: ['pseudo.empty_p'], texto: '# Empty Prefix Modifiers', tipo: 'pseudo' },
  { id: 'exp.life', ids: ['exp.life'], texto: '# to maximum Life', tipo: 'explicit' },
  { id: 'exp.spell', ids: ['exp.spell'], texto: '#% increased Spell Damage', tipo: 'explicit' },
  { id: 'imp.fire', ids: ['imp.fire'], texto: '#% to Fire Resistance', tipo: 'implicit' },
  { id: 'imp.cold', ids: ['imp.cold'], texto: '#% to Cold Resistance', tipo: 'implicit' },
  { id: 'enc.alloc', ids: ['enc.alloc'], texto: 'Allocates Doomsayer', tipo: 'enchant' },
  { id: 'aug.rune', ids: ['aug.rune'], texto: 'Adds # to # Lightning Damage', tipo: 'augment' },
  { id: 'des.abyss', ids: ['des.abyss'], texto: '#% to Chaos Resistance', tipo: 'desecrated' },
  { id: 'san.honour', ids: ['san.honour'], texto: '#% increased maximum Honour', tipo: 'sanctum' },
];

describe('compatibilidad-mods', () => {
  it('filtra solo mods compatibles con la base/clase seleccionada', () => {
    const res = filtrarCatalogoCompatible(CATALOGO, {
      base: 'Ruby Ring',
      clase: 'Rings',
      lineasPool: ['+(40-49) to maximum Life'],
      lineasAbyss: ['+(15-20)% to Chaos Resistance'],
      lineasImplicitos: ['+(20-30)% to Fire Resistance'],
      admiteSockets: false,
    });

    expect(res.filtrado).toBe(true);
    const ids = res.compatibles.map((c) => c.id);
    expect(ids).toContain('pseudo.life');
    expect(ids).toContain('pseudo.fire'); // viene del implícito
    expect(ids).toContain('pseudo.empty_p');
    expect(ids).toContain('exp.life');
    expect(ids).toContain('imp.fire');
    expect(ids).toContain('des.abyss');
    // No compatibles con Ruby Ring:
    expect(ids).not.toContain('exp.spell');
    expect(ids).not.toContain('imp.cold');
    expect(ids).not.toContain('enc.alloc');
    expect(ids).not.toContain('aug.rune');
    expect(ids).not.toContain('san.honour');
  });

  it('permite Allocates en Amulets y augments cuando admiteSockets=true', () => {
    const amu = filtrarCatalogoCompatible(CATALOGO, {
      clase: 'Amulets',
      lineasPool: ['+(40-49) to maximum Life'],
      admiteSockets: false,
    });
    expect(amu.compatibles.map((c) => c.id)).toContain('enc.alloc');
    expect(amu.compatibles.map((c) => c.id)).not.toContain('aug.rune');

    const casco = filtrarCatalogoCompatible(CATALOGO, {
      clase: 'Helmets',
      lineasPool: ['+(40-49) to maximum Life'],
      admiteSockets: true,
    });
    expect(casco.compatibles.map((c) => c.id)).toContain('aug.rune');
    expect(casco.compatibles.map((c) => c.id)).not.toContain('enc.alloc');
  });

  it('siempre conserva mods propios del ítem aunque no estén en el pool', () => {
    const res = filtrarCatalogoCompatible(CATALOGO, {
      base: 'Ruby Ring',
      clase: 'Rings',
      lineasPool: ['+(40-49) to maximum Life'],
      modsPropios: [{ texto: '25% increased Spell Damage', tipo: 'explicit' }],
    });
    expect(res.compatibles.map((c) => c.id)).toContain('exp.spell');
  });
});
