import { describe, expect, it } from 'vitest';
import { buscarMejoras, consultaMejoraSinSesion, gruposDeMods, MAX_MODS, reiniciarLimiteMejora, type RespuestaPesosPob, sinEvitados } from '../buscar-mejora';
import { pseudosCompatibles } from '../pseudo';
import { type ResultadoTrade, Trade } from '../trade';
import { anadirMod, modDeLinea, modsElegidosHtml, piezaPuestaHtml, modsCompatibles, sugerirMods } from './buscar-mejora-vista';

const trade = new Trade(async () => ({ estado: 500, cuerpo: null }) as never, 'L');
trade.indexarStats({ result: [
  { id: 'explicit', entries: [
    { id: 'explicit.vida', text: '# to maximum Life' },
    { id: 'explicit.ms', text: '#% increased Movement Speed' },
    { id: 'explicit.vel', text: '#% increased Attack Speed' },
    { id: 'explicit.vel_local', text: '#% increased Attack Speed (Local)' },
  ] },
  { id: 'fractured', entries: [{ id: 'fractured.vida', text: '# to maximum Life' }] },
  { id: 'pseudo', entries: [
    { id: 'pseudo.vida', text: '+# total maximum Life' },
    { id: 'pseudo.ms', text: '#% increased Movement Speed' },
  ] },
  { id: 'rune', entries: [{ id: 'rune.vida', text: 'Bonded: # to maximum Life' }] },
] });
const ids = (t: string) => trade.idsDeMod(t);
const pesos: RespuestaPesosPob = {
  hueco: 'Ring 1', categoria: 'accessory.ring', suma: 100, build: {},
  mods: [{ id: 'explicit.vida', peso: 1, aporte: 50 }, ...Array.from({ length: 40 }, (_, i) => ({ id: `explicit.m${i}`, peso: 1, aporte: 10 }))],
};
const grupos = gruposDeMods({ conMods: [{ texto: '#% increased Attack Speed', min: 10 }], sinMods: ['# to maximum Life'] }, ids);

describe('mods a tener en cuenta y a evitar', () => {
  it('pide uno de los ids de cada mod y excluye todos los de los evitados', () => {
    expect(grupos).toEqual([
      { type: 'count', value: { min: 1 }, filters: [{ id: 'explicit.vel', value: { min: 10 } }, { id: 'explicit.vel_local', value: { min: 10 } }] },
      { type: 'not', filters: [{ id: 'explicit.vida' }, { id: 'fractured.vida' }] },
    ]);
    expect(gruposDeMods({ conMods: [{ texto: 'Bonded: # to maximum Life', min: 5, max: 20 }] }, ids)[0].filters).toEqual([{ id: 'rune.vida', value: { min: 5, max: 20 } }]);
    expect(gruposDeMods({ conMods: [{ texto: 'Bonded: # to maximum Life', max: 20 }] }, ids)[0].filters).toEqual([{ id: 'rune.vida', value: { max: 20 } }]);
    expect(gruposDeMods({}, ids)).toEqual([]);
    expect(() => gruposDeMods({ sinMods: ['otro'] }, ids)).toThrow('otro');
  });

  it('un mod evitado no cuenta entre los que mejoran', () => {
    expect(sinEvitados(pesos, grupos).mods.some((m) => m.id === 'explicit.vida')).toBe(false);
    expect(sinEvitados(pesos, [])).toBe(pesos);
  });

  it('van detrás de los pesos y dentro del tope de mods, sin rebajarlo para la búsqueda siguiente', async () => {
    reiniciarLimiteMejora();
    const vistas: Array<{ query: { stats: Array<{ type: string; filters: unknown[] }> } }> = [];
    const t = { buscar: async (q: unknown) => { vistas.push(q as never); return { ofertas: [], total: 50, enlace: '' } as unknown as ResultadoTrade; } };
    await buscarMejoras(t, pesos, { estado: 'any', conSesion: true, grupos });
    await buscarMejoras(t, pesos, { estado: 'any', conSesion: true });
    expect(vistas[0].query.stats.map((s) => s.type)).toEqual(['weight', 'count', 'not']);
    expect(vistas[0].query.stats[0].filters).toHaveLength(MAX_MODS - 4);
    expect(vistas[1].query.stats[0].filters).toHaveLength(MAX_MODS);
    expect(consultaMejoraSinSesion(pesos, { estado: 'any', grupos }).query.stats.map((s) => s.type)).toEqual(['count', 'count', 'not']);
  });

  it('sugiere por palabras y mueve el mod de una lista a otra', () => {
    expect(trade.textosMods()).toEqual(['# to maximum Life', '#% increased Movement Speed', '#% increased Attack Speed']);
    expect(sugerirMods(trade.textosMods(), 'speed att')).toEqual(['#% increased Attack Speed']);
    expect(sugerirMods(trade.textosMods(), ' ')).toEqual(['#% increased Attack Speed', '#% increased Movement Speed', '# to maximum Life']);
    const con = anadirMod({ con: [], sin: [] }, 'con', 'a');
    expect(anadirMod(con, 'con', 'a')).toEqual(con);
    expect(anadirMod(con, 'sin', 'a')).toEqual({ con: [], sin: [{ texto: 'a' }] });
  });

  it('pide y evita pseudos, sin repetir los que se escriben como un mod', () => {
    expect(trade.textosPseudo()).toEqual(['+# total maximum Life']);
    expect(ids('#% increased Movement Speed')).toEqual(['explicit.ms']);
    expect(gruposDeMods({ conMods: [{ texto: '+# total maximum Life', min: 80 }] }, ids)).toEqual([
      { type: 'count', value: { min: 1 }, filters: [{ id: 'pseudo.vida', value: { min: 80 } }] },
    ]);
    expect(gruposDeMods({ sinMods: ['+# total maximum Life'] }, ids)).toEqual([{ type: 'not', filters: [{ id: 'pseudo.vida' }] }]);
  });

  it('solo deja los pseudos que valen para la pieza', () => {
    const textos = [
      '+#% total to Cold Resistance', '+#% total Elemental Resistance', '+#% total to all Elemental Resistances', '+# total to Strength', '+# total to Attributes',
      '+# total maximum Energy Shield', '#% total increased maximum Energy Shield', '# Empty Prefix Modifiers', '# uses remaining (Tablets)',
    ];
    expect(pseudosCompatibles(textos, ['+(6-10)% to Fire Resistance', '+(5-8) to Strength', '+(10-20) to maximum Energy Shield', '(10-20)% increased Energy Shield']))
      .toEqual([textos[1], textos[3], textos[4], textos[5], textos[7]]);
    expect(pseudosCompatibles(textos, ['Adds (1-2) to (3-4) Fire Damage'])).toEqual([textos[7]]);
    expect(pseudosCompatibles(textos, [])).toEqual(textos.slice(0, 8));
  });

  it('solo deja los mods que pueden salir en la pieza', () => {
    const textos = ['# to maximum Life', 'Adds # to # Fire Damage', '#% increased Attack Speed', 'Minions have +#% to all Elemental Resistances', '# to maximum Mana'];
    expect(modsCompatibles(textos, [
      '+(100-119) to maximum Life', 'Adds (1-2) to (3-4) Fire Damage', '(5-7)% reduced Attack Speed', 'Minions have +(5-7)% to all Elemental Resistances',
    ])).toEqual(textos.slice(0, 4));
    expect(modsCompatibles(textos, [])).toEqual(textos);
  });

  it('reconoce los mods de runa, los «reduced» y los de varias líneas de la pieza', () => {
    const textos = [...trade.textosMods(true), 'Wind Skills count\nas being boosted by Chilled Ground'];
    expect(modDeLinea(textos, 'Bonded: +20 to maximum Life')).toBe('Bonded: # to maximum Life');
    expect(ids('Bonded: # to maximum Life')).toEqual(['rune.vida']);
    expect(modDeLinea(textos, '10% reduced Attack Speed')).toBe('#% reduced Attack Speed');
    expect(ids('#% reduced Attack Speed')).toEqual(['explicit.vel', 'explicit.vel_local']);
    expect(modDeLinea(textos, '+(80-99) to maximum Life')).toBe('# to maximum Life');
    expect(modDeLinea(['#% chance to Intimidate on kill'], 'Intimidate on kill')).toBe('#% chance to Intimidate on kill');
    const viento = ['Wind Skills count', 'as being boosted by Chilled Ground'];
    expect(modDeLinea(textos, viento[1], viento)).toBe(viento.join('\n'));
    expect(modDeLinea(textos, viento[0], [viento[0], 'as being boosted by Shocked Ground'])).toBeUndefined();
  });

  it('solo los que se piden llevan mínimo y máximo', () => {
    const html = modsElegidosHtml({ con: [{ texto: '# to maximum Life', min: 80, max: 120 }], sin: [{ texto: '# to maximum Mana' }] });
    expect(html.match(/<input/g)).toHaveLength(2);
    expect(html).toContain('value="120"');
    expect(html).toContain('value="80"');
    expect(html.match(/class="plan-objetivo-item/g)).toHaveLength(2);
    expect(modsElegidosHtml({ con: [], sin: [] })).toBe('');
  });

  it('la pieza puesta sale entera y sus mods se reconocen en el trade', () => {
    const html = piezaPuestaHtml({
      rareza: 'RARE', nombre: 'Gale Coil', base: 'Sapphire Ring', tipo: 'Ring', nivel: 80, nImplicitos: 1,
      mods: ['+30% to Cold Resistance', '+85 to maximum Life'], propiedades: {} as never,
    }, 'Ring 1', { con: [{ texto: '# to maximum Life' }], sin: [] });
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    for (const t of ['Gale Coil', 'Sapphire Ring', 'iLvl 80', '+30% to Cold Resistance', '+85 to maximum Life', 'rarity-rare', 'bm-pm-corte']) expect(html).toContain(t);
    expect(piezaPuestaHtml({ nombre: 'Gale Coil', mods: ['+85 to maximum Life'] }, 'Ring 1')).not.toContain('<button');
    expect(piezaPuestaHtml({ rareza: 'RARE', nombre: 'Storm Heart', base: 'Ruby', mods: ['+10% to Fire Resistance'] }, 'Jewel 26725', undefined, 2)).toContain('Equipado en Joya 2');
    expect(modDeLinea(trade.textosMods(), '+85 to maximum Life')).toBe('# to maximum Life');
    expect(modDeLinea(trade.textosMods(), '12% increased Attack Speed')).toBe('#% increased Attack Speed');
    expect(modDeLinea(trade.textosMods(), 'Otra cosa')).toBeUndefined();
  });
});
