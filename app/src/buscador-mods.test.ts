import { describe, expect, it } from 'vitest';
import {
  buscarOpcionesMod,
  opcionesDeCatalogoTrade,
  parsearConsultaMod,
  resaltarCoincidencias,
} from './buscador-mods';
import type { EntradaCatalogoStat } from './trade';

const CATALOGO: EntradaCatalogoStat[] = [
  { id: 'pseudo.life', ids: ['pseudo.life'], texto: '+# total maximum Life', tipo: 'pseudo' },
  { id: 'pseudo.fire', ids: ['pseudo.fire'], texto: '+#% total to Fire Resistance', tipo: 'pseudo' },
  { id: 'explicit.life', ids: ['explicit.life'], texto: '# to maximum Life', tipo: 'explicit' },
  { id: 'explicit.fire_atk', ids: ['explicit.fire_atk'], texto: 'Adds # to # Fire Damage to Attacks', tipo: 'explicit' },
  { id: 'implicit.fire', ids: ['implicit.fire'], texto: '#% to Fire Resistance', tipo: 'implicit' },
  { id: 'enchant.alloc', ids: ['enchant.alloc'], texto: 'Allocates Doomsayer', tipo: 'enchant' },
  { id: 'desecrated.chaos', ids: ['desecrated.chaos'], texto: '#% to Chaos Resistance', tipo: 'desecrated' },
];

describe('buscador-mods', () => {
  it('soporta multitoken por defecto y prefijo ~ transparente', () => {
    expect(parsearConsultaMod('max life')).toEqual(['max', 'life']);
    expect(parsearConsultaMod('~max life')).toEqual(['max', 'life']);
    expect(parsearConsultaMod('+#% fire res')).toEqual(['fire', 'res']);
  });

  it('encuentra mods independientemente del orden de tokens y con ~', () => {
    const ops = opcionesDeCatalogoTrade(CATALOGO);
    const r1 = buscarOpcionesMod(ops, 'life max');
    const r2 = buscarOpcionesMod(ops, '~max life');
    expect(r1.total).toBe(2);
    expect(r2.total).toBe(2);
    expect(r1.grupos.map((g) => g.grupo)).toEqual(['pseudo', 'explicit']);
    expect(r1.grupos[1].items[0].opcion.texto).toBe('# to maximum Life');
  });

  it('permite filtrar por tipo de mod (pseudo, implicit, enchant, desecrated)', () => {
    const ops = opcionesDeCatalogoTrade(CATALOGO);
    const pseudo = buscarOpcionesMod(ops, 'pseudo life');
    expect(pseudo.total).toBe(1);
    expect(pseudo.grupos[0].grupo).toBe('pseudo');

    const enchant = buscarOpcionesMod(ops, '~enchant allocates');
    expect(enchant.total).toBe(1);
    expect(enchant.grupos[0].items[0].opcion.badge).toBe('enchant');
  });

  it('omite el badge en explicit pero lo incluye en el resto', () => {
    const ops = opcionesDeCatalogoTrade(CATALOGO);
    expect(ops.find((o) => o.grupo === 'explicit')?.badge).toBeUndefined();
    expect(ops.find((o) => o.grupo === 'pseudo')?.badge).toBe('pseudo');
    expect(ops.find((o) => o.grupo === 'implicit')?.badge).toBe('implicit');
  });

  it('resalta múltiples tokens escapando HTML', () => {
    const html = resaltarCoincidencias('Adds # to # Fire <Damage> to Attacks', ['adds', 'fire']);
    expect(html).toBe('<strong class="bm-hl">Adds</strong> # to # <strong class="bm-hl">Fire</strong> &#60;Damage&#62; to Attacks');
  });
});
