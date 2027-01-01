import { describe, expect, it } from 'vitest';
import type { Oferta } from '../trade';
import { metricasOfertas, repartirMods } from './ofertas-mods';
import { tablaOfertasHtml } from './trade-vista';

const mios = ['+20 to maximum Life', '+30 to maximum Life', '+25% to Fire Resistance', 'Purifies on Killing Blow'];
const nMios = 1;
const textos = (mods: readonly string[], indices: number[]) => indices.map((i) => mods[i]);

describe('repartirMods', () => {
  it('pone primero los mods del item, en su orden, y lista lo que se pierde', () => {
    const a = { mods: ['+5 to Spirit', '+40% to Fire Resistance', '+50 to maximum Life'] };
    const b = { mods: ['+10% to Fire Resistance', 'Purifies on Killing Blow'] };
    const r = repartirMods([a, b], mios, nMios);
    expect(textos(a.mods, r[0]!.orden)).toEqual(['+50 to maximum Life', '+40% to Fire Resistance', '+5 to Spirit']);
    expect(textos(b.mods, r[1]!.orden)).toEqual(['+10% to Fire Resistance', 'Purifies on Killing Blow']);
    expect(textos(mios, r[0]!.perdidos)).toEqual(['+20 to maximum Life', 'Purifies on Killing Blow']);
    expect(textos(mios, r[1]!.perdidos)).toEqual(['+20 to maximum Life', '+30 to maximum Life']);
  });

  it('empareja implícito con implícito y explícito con explícito', () => {
    const o = { mods: ['+11 to maximum Life', '+99 to maximum Life'], nImplicitos: 1 };
    const r = repartirMods([o], mios, nMios);
    expect(r[0]!.orden).toEqual([0, 1]);
    expect(textos(mios, r[0]!.perdidos)).toEqual(['+25% to Fire Resistance', 'Purifies on Killing Blow']);
  });

  it('ordena los extras igual en todas las ofertas, con los implícitos delante', () => {
    const a = { mods: ['+5 to Spirit', '+9 to Strength', '10% increased Rarity of Items found', '+1 to Dexterity'], nImplicitos: 1 };
    const b = { mods: ['12% increased Rarity of Items found', '+7 to Strength', '+8 to Spirit'] };
    const r = repartirMods([a, b], mios, nMios);
    expect(textos(a.mods, r[0]!.orden)).toEqual(['+5 to Spirit', '+9 to Strength', '10% increased Rarity of Items found', '+1 to Dexterity']);
    expect(textos(b.mods, r[1]!.orden)).toEqual(['+7 to Strength', '12% increased Rarity of Items found', '+8 to Spirit']);
  });

  it('sin mods propios no hay pérdidas y sin mods la oferta queda en null', () => {
    expect(repartirMods([{ mods: ['+5 to Spirit'] }, {}], [])).toEqual([{ orden: [0], perdidos: [] }, null]);
  });
});

describe('metricasOfertas', () => {
  it('añade el iLvl como columna, antes de la calidad y los sockets', () => {
    const r = metricasOfertas([{ ilvl: 82, propiedades: ['ES 100', 'Q +20%', '2S'] }, {}]);
    expect(r.columnas).toEqual(['ES', 'iLvl', 'Q', 'Sockets']);
    expect(r.valores[0].get('iLvl')).toBe('82');
    expect(r.valores[1].has('iLvl')).toBe(false);
  });

  it('une las métricas de todas las ofertas en un orden estable', () => {
    const r = metricasOfertas([{ propiedades: ['Q +20%', '2S'] }, { propiedades: ['DPS 300', 'APS 1.20', 'Crit 5.00%'] }, {}]);
    expect(r.columnas).toEqual(['DPS', 'Crit', 'APS', 'Q', 'Sockets']);
    expect(r.valores[0].get('Sockets')).toBe('2');
    expect(r.valores[1].get('Crit')).toBe('5.00%');
    expect(r.valores[2].size).toBe(0);
  });
});

describe('tablaOfertasHtml', () => {
  const ofertas: Oferta[] = [
    { cantidad: 2, divisa: 'divine', mods: ['+25 to maximum Life', '<b>x</b>'], propiedades: ['ES 100'] },
    { cantidad: 1, divisa: 'divine', mods: ['+40% to Fire Resistance'] },
  ];
  const html = tablaOfertasHtml({ ofertas, orden: 'precio', whisperCopiado: null, buscados: [], misMods: ['+30 to maximum Life'] });

  it('pinta todos los mods en una lista y las pérdidas en un desplegable cerrado, escapado', () => {
    expect(html.match(/<tbody class="of-bloque/g)).toHaveLength(2);
    expect(html).toContain('(−5)');
    expect(html.match(/<details class="perdidos of-perdidos" data-of-perdidos="[^"]*"><summary/g)).toHaveLength(1);
    expect(html).toContain('Le falta de tu item: 1 mod<');
    expect(html).toContain('(−30)');
    expect(html).not.toContain('<b>x</b>');
    expect(html).not.toContain(' data-perdidos');
  });

  it('pone el precio en la línea del nombre, corrupto junto al item y el iLvl en su columna', () => {
    const h = tablaOfertasHtml({
      ofertas: [{ cantidad: 3, divisa: 'divine', nombreItem: 'Doom Loop', rareza: 'Rare', ilvl: 82, corrupto: true }, { cantidad: 1, divisa: 'divine' }],
      orden: 'precio', whisperCopiado: null, buscados: [], misMods: [],
    });
    expect(h).toMatch(/<div class="of-titulo">\s*<div class="of-nombre-wrap"><span class="trade-item-nombre c-rare"[^>]*>Doom Loop<\/span><span class="trade-tag corrupto"[^>]*>C<\/span><\/div>\s*<span class="of-precio num"><span class="oferta-precio/);
    expect(h).toContain('title="Nivel de objeto: 82"');
    expect(h).toContain('title="Nivel de objeto: —"');
    expect(h).not.toContain('i82');
  });
});

describe('celda de DPS', () => {
  const base = { cantidad: 1, divisa: 'divine', propiedades: ['DPS 452'] };
  const pintar = (dps: Oferta['dps']) => tablaOfertasHtml({ ofertas: [{ ...base, dps }], orden: 'precio', whisperCopiado: null, buscados: [], misMods: [] });

  it('lleva el reparto debajo y las cifras completas en el título', () => {
    const html = pintar({ total: 451.88, fisico: 345, elemental: 106.88, maxima: true });
    expect(html).toContain('452<span class="of-dps-desglose"><span class="of-dps-fisico">345</span> · <span class="of-dps-elemental">107</span></span>');
    expect(html).toContain('DPS a máxima calidad: 451,88');
  });

  it('con un solo tipo de daño no lo repite', () => {
    expect(pintar({ total: 451.88, fisico: 451.88, elemental: 0, maxima: true })).not.toContain('of-dps-desglose');
  });
});
