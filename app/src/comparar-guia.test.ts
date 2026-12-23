import { describe, expect, it } from 'vitest';
import {
  agruparPasivas,
  compararGuia,
  huecoDeInventario,
  limpiarTexto,
  type Gema,
  type Pasiva,
  type RespuestaGuia,
  type SkillGuia,
} from './comparar-guia';

const pasiva = (
  id: string,
  nombre: string,
  tipo: Pasiva['tipo'] = 'normal',
  set = 0,
  extra: Partial<Pasiva> = {},
): Pasiva => ({ id, nombre, tipo, set, ...extra });

const gema = (id: string, nombre: string, extra: Partial<Gema> = {}): Gema => ({ id, nombre, ...extra });

const skill = (id: string, nombre: string, soportes: Gema[] = [], extra: Partial<Gema> = {}): SkillGuia => ({
  id,
  nombre,
  soportes,
  ...extra,
});

const respuestaBase = (parcial: Partial<RespuestaGuia> = {}): RespuestaGuia => ({
  build: {},
  guia: { pasivas: [], skills: [], equipo: [] },
  mia: { pasivas: [], skills: [], equipo: [] },
  desconocidas: [],
  ...parcial,
});

describe('huecoDeInventario', () => {
  it('traduce los huecos conocidos de PoB2, frascos, talismanes y devuelve null en desconocidos', () => {
    expect(huecoDeInventario('Weapon1', 0)).toBe('Weapon 1');
    expect(huecoDeInventario('Offhand1', 0)).toBe('Weapon 2');
    expect(huecoDeInventario('Weapon2', 0)).toBe('Weapon 1 Swap');
    expect(huecoDeInventario('Offhand2', 0)).toBe('Weapon 2 Swap');
    expect(huecoDeInventario('Weapon3', 0)).toBe('Weapon 1 Set 3');
    expect(huecoDeInventario('Offhand3', 0)).toBe('Weapon 2 Set 3');
    expect(huecoDeInventario('Helm1', 0)).toBe('Helmet');
    expect(huecoDeInventario('BodyArmour1', 0)).toBe('Body Armour');
    expect(huecoDeInventario('Gloves1', 0)).toBe('Gloves');
    expect(huecoDeInventario('Boots1', 0)).toBe('Boots');
    expect(huecoDeInventario('Amulet1', 0)).toBe('Amulet');
    expect(huecoDeInventario('Belt1', 0)).toBe('Belt');
    expect(huecoDeInventario('Ring1', 0)).toBe('Ring 1');
    expect(huecoDeInventario('Ring2', 0)).toBe('Ring 2');
    expect(huecoDeInventario('Ring3', 0)).toBe('Ring 3');
    expect(huecoDeInventario('Trinket1', 0)).toBe('Trinket');
    expect(huecoDeInventario('Flask1', 0)).toBe('Flask 1');
    expect(huecoDeInventario('Flask1', 1)).toBe('Flask 2');
    expect(huecoDeInventario('Flask1', 2)).toBe('Charm 1');
    expect(huecoDeInventario('Flask1', 4)).toBe('Charm 3');
    expect(huecoDeInventario('Charm1', 0)).toBe('Charm 1');
    expect(huecoDeInventario('Charm1', 2)).toBe('Charm 3');
    expect(huecoDeInventario('Desconocido', 0)).toBeNull();
    expect(huecoDeInventario('toString', 0)).toBeNull();
  });
});

describe('limpiarTexto', () => {
  it('elimina marcado anidado, llaves sobrantes, \\r, numeración inicial y líneas vacías', () => {
    const entrada =
      '1. <unique>{<corrupted>{Headhunter}}\r\n' +
      '2.  <magic>{+30% <fire>{Fire} Resistance}\r\n' +
      '\r\n   \n' +
      '12. 1.5% Life Regeneration\n' +
      '<default>{Texto {suelto}} > 50';
    expect(limpiarTexto(entrada)).toEqual([
      'Headhunter',
      '+30% Fire Resistance',
      '1.5% Life Regeneration',
      'Texto suelto > 50',
    ]);
    expect(limpiarTexto('')).toEqual([]);
  });
});

describe('agruparPasivas', () => {
  it('agrupa por nombre, tipo y set conservando el orden de la primera aparición', () => {
    const lista = [
      pasiva('1', 'Intelligence', 'atributo', 0),
      pasiva('2', 'Spell Damage', 'normal', 1),
      pasiva('3', 'Intelligence', 'atributo', 0),
      pasiva('4', 'Intelligence', 'atributo', 1),
      pasiva('5', 'Spell Damage', 'normal', 1),
      pasiva('6', 'Intelligence', 'normal', 0),
    ];
    expect(agruparPasivas(lista)).toEqual([
      { ...lista[0], n: 2 },
      { ...lista[1], n: 2 },
      { ...lista[3], n: 1 },
      { ...lista[5], n: 1 },
    ]);
  });
});

describe('compararGuia', () => {
  it('normaliza tablas vacías {} u omitidas de Lua, usa nivel 100 por defecto y cuenta desconocidas', () => {
    const vacioLua = {} as never;
    const res = compararGuia({
      build: {},
      guia: {
        pasivas: vacioLua,
        skills: [skill('spark', 'Spark', vacioLua)],
        equipo: vacioLua,
      },
      mia: {
        pasivas: vacioLua,
        skills: [skill('spark', 'Spark', vacioLua)],
        equipo: vacioLua,
      },
      desconocidas: vacioLua,
    });
    expect(res).toEqual({
      nivel: 100,
      otraAscendencia: false,
      pasivas: { total: 0, iguales: 0, faltan: [], sobran: [], otroSet: [], masAdelante: 0 },
      skills: [{ nombre: 'Spark', estado: 'igual', faltan: [], sobran: [], cambian: [] }],
      equipo: [],
      desconocidas: 0,
    });

    const conDesconocidas = compararGuia(respuestaBase({ desconocidas: ['foo', 'bar'] }));
    expect(conDesconocidas.desconocidas).toBe(2);
  });

  it('detecta otraAscendencia solo cuando ambas existen y son distintas', () => {
    expect(compararGuia(respuestaBase({ build: { ascendencia: 'Invoker' }, ascendencia: 'Stormweaver' })).otraAscendencia).toBe(true);
    expect(compararGuia(respuestaBase({ build: { ascendencia: 'Invoker' }, ascendencia: 'Invoker' })).otraAscendencia).toBe(false);
    expect(compararGuia(respuestaBase({ build: {}, ascendencia: 'Stormweaver' })).otraAscendencia).toBe(false);
    expect(compararGuia(respuestaBase({ build: { ascendencia: 'Invoker' } })).otraAscendencia).toBe(false);
  });

  it('deduplica pasivas repetidas (el set gana a la común; entre sets, la primera), compara sets y ordena faltan/sobran', () => {
    const res = compararGuia(
      respuestaBase({
        guia: {
          pasivas: [
            pasiva('dupComun', 'Set Gana', 'notable', 0),
            pasiva('dupComun', 'Set Gana', 'notable', 1),
            pasiva('dupSets', 'Primer Set', 'notable', 2),
            pasiva('dupSets', 'Primer Set', 'notable', 3),
            pasiva('fAtr', 'Strength', 'atributo', 0),
            pasiva('fNorB', 'Zeta', 'normal', 0),
            pasiva('fNorA', 'Alfa', 'normal', 0),
            pasiva('fJoy', 'Jewel Socket', 'joya', 0),
            pasiva('fNot', 'Notable B', 'notable', 0),
            pasiva('fCla', 'Chaos Inoculation', 'clave', 0),
            pasiva('fAsc', 'Storm', 'ascendencia', 0),
          ],
          skills: [],
          equipo: [],
        },
        mia: {
          pasivas: [
            pasiva('dupComun', 'Set Gana', 'notable', 1),
            pasiva('dupSets', 'Primer Set', 'notable', 1),
            pasiva('sAtr', 'Dexterity', 'atributo', 0),
            pasiva('sNor', 'Armour', 'normal', 0),
            pasiva('sCla', 'Blood Magic', 'clave', 0),
          ],
          skills: [],
          equipo: [],
        },
      }),
    );

    expect(res.pasivas.total).toBe(9);
    expect(res.pasivas.iguales).toBe(1);
    expect(res.pasivas.otroSet).toEqual([{ pasiva: pasiva('dupSets', 'Primer Set', 'notable', 2), mio: 1 }]);
    expect(res.pasivas.faltan.map((p) => p.id)).toEqual([
      'fAsc',
      'fCla',
      'fNot',
      'fJoy',
      'fNorA',
      'fNorB',
      'fAtr',
    ]);
    expect(res.pasivas.sobran.map((p) => p.id)).toEqual(['sCla', 'sNor', 'sAtr']);
  });

  it('quita la cola de atributos que repite nodos anteriores, y solo esa', () => {
    const total = (...pasivas: Pasiva[]) => compararGuia(respuestaBase({ guia: { pasivas, skills: [], equipo: [] } })).pasivas.total;
    const [a, b, viejo] = ['a', 'b', 'viejo'].map((id) => pasiva(id, 'Attribute', 'atributo'));
    const notable = pasiva('n', 'Notable', 'notable');
    expect(total(a, b, notable, a, viejo)).toBe(3);
    expect(total(a, notable, b)).toBe(3); // no repite nada: son de la guía
    const mia = { pasivas: [viejo], skills: [], equipo: [] };
    expect(compararGuia(respuestaBase({ guia: { pasivas: [a, notable, a, viejo], skills: [], equipo: [] }, mia })).pasivas.sobran).toEqual([]);
  });

  it('filtra pasivas, skills, soportes y equipo por nivel y calcula masAdelante por ids distintos', () => {
    const res = compararGuia(
      respuestaBase({
        build: { nivel: 40 },
        guia: {
          pasivas: [
            pasiva('p1', 'Actual', 'notable', 0, { desde: 1, hasta: 50 }),
            pasiva('p1', 'Actual futura', 'notable', 0, { desde: 60 }), // mismo id ya toca ahora -> no suma
            pasiva('p2', 'Pasada', 'normal', 0, { desde: 1, hasta: 30 }),
            pasiva('p3', 'Futura A', 'normal', 0, { desde: 41 }),
            pasiva('p3', 'Futura A dup', 'normal', 0, { desde: 70 }),
            pasiva('p4', 'Futura B', 'notable', 0, { desde: 80 }),
          ],
          skills: [
            skill('s1', 'Spark', [
              gema('g1', 'Pierce', { desde: 1, hasta: 50 }),
              gema('g2', 'Endgame Support', { desde: 65 }),
            ], { desde: 10, hasta: 60, nota: 'Principal' }),
            skill('s2', 'Endgame Skill', [gema('g3', 'Arcane')], { desde: 50 }),
          ],
          equipo: [
            { inventario: 'Helm1', x: 0, texto: 'Vida', desde: 1, hasta: 40 },
            { inventario: 'Boots1', x: 0, unico: 'Wanderlust', desde: 41 },
          ],
        },
      }),
    );

    expect(res.nivel).toBe(40);
    expect(res.pasivas.total).toBe(1);
    expect(res.pasivas.masAdelante).toBe(2);
    expect(res.skills).toEqual([
      {
        nombre: 'Spark',
        estado: 'falta',
        nota: 'Principal',
        faltan: [gema('g1', 'Pierce', { desde: 1, hasta: 50 })],
        sobran: [],
        cambian: [],
      },
    ]);
    expect(res.equipo).toEqual([{ hueco: 'Helmet', notas: ['Vida'] }]);
  });

  it('compara skills con soportes de igual familia/otro grado, dos copias de la misma skill, repetida sobrante y orden', () => {
    const concI = gema('conc_1', 'Concentrated Effect I', { familia: 'conc', grado: 1 });
    const concII = gema('conc_2', 'Concentrated Effect II', { familia: 'conc', grado: 2 });
    const pierce = gema('pierce', 'Pierce');
    const chain = gema('chain', 'Chain');
    const echo = gema('echo', 'Spell Echo');
    const sinFamA = gema('sf_a', 'Sin Familia A');
    const sinFamB = gema('sf_b', 'Sin Familia B');

    const res = compararGuia(
      respuestaBase({
        guia: {
          pasivas: [],
          skills: [
            skill('orb', 'Orb of Storms', [chain]),
            skill('spark', 'Spark', [pierce, concII, sinFamA], { nota: 'DPS' }),
            skill('spark', 'Spark', [echo]),
            skill('curse', 'Conductivity', [chain], { nota: 'Maldición' }),
          ],
          equipo: [],
        },
        mia: {
          pasivas: [],
          skills: [
            skill('spark', 'Spark', [echo]), // encaja con la 2ª copia de la guía
            skill('spark', 'Spark', [pierce, concI, sinFamB]), // encaja con la 1ª copia de la guía
            skill('spark', 'Spark', [chain]), // 3ª copia mía sin pareja -> sobra
            skill('orb', 'Orb of Storms', [chain]),
            skill('extra', 'Blink', [echo]),
          ],
          equipo: [],
        },
      }),
    );

    expect(res.skills).toEqual([
      { nombre: 'Conductivity', estado: 'falta', nota: 'Maldición', faltan: [chain], sobran: [], cambian: [] },
      {
        nombre: 'Spark',
        estado: 'distinta',
        nota: 'DPS',
        faltan: [sinFamA],
        sobran: [sinFamB],
        cambian: [{ mio: concI, guia: concII }],
      },
      { nombre: 'Orb of Storms', estado: 'igual', faltan: [], sobran: [], cambian: [] },
      { nombre: 'Spark', estado: 'igual', faltan: [], sobran: [], cambian: [] },
      { nombre: 'Spark', estado: 'sobra', faltan: [], sobran: [], cambian: [] },
      { nombre: 'Blink', estado: 'sobra', faltan: [], sobran: [], cambian: [] },
    ]);
  });

  it('compara equipo: único en el otro anillo (sin mayúsculas, UNIQUE/RELIC), pieza puesta, fallback de hueco y omite vacías', () => {
    const puestaRing1 = { hueco: 'Ring 1', nombre: 'Polcirkeln', base: 'Sapphire Ring', rareza: 'RARE' };
    const puestaRing2 = { hueco: 'Ring 2', nombre: 'polcirkeln', base: 'Sapphire Ring', rareza: 'UNIQUE' };
    const puestaRelic = { hueco: 'Belt', nombre: 'HEADHUNTER', base: 'Heavy Belt', rareza: 'RELIC' };
    const puestaCasco = { hueco: 'Helmet', nombre: 'Goldrim', base: 'Felt Cap', rareza: 'RARE' };

    const res = compararGuia(
      respuestaBase({
        guia: {
          pasivas: [],
          skills: [],
          equipo: [
            { inventario: 'Gloves1', x: 0 }, // sin único ni texto -> se omite
            { inventario: 'Ring1', x: 0, unico: 'Polcirkeln', texto: '1. <magic>{Chill}' },
            { inventario: 'Belt1', x: 0, unico: 'Headhunter' },
            { inventario: 'Helm1', x: 0, unico: 'Goldrim' }, // mismo nombre pero el mío es RARE -> false
            { inventario: 'SlotRaro', x: 0, texto: 'Resistencia al fuego' }, // inventario desconocido -> fallback
          ],
        },
        mia: {
          pasivas: [],
          skills: [],
          equipo: [puestaRing1, puestaRing2, puestaRelic, puestaCasco],
        },
      }),
    );

    expect(res.equipo).toEqual([
      { hueco: 'Ring 1', unico: 'Polcirkeln', notas: ['Chill'], puesta: puestaRing1, tengo: true },
      { hueco: 'Belt', unico: 'Headhunter', notas: [], puesta: puestaRelic, tengo: true },
      { hueco: 'Helmet', unico: 'Goldrim', notas: [], puesta: puestaCasco, tengo: false },
      { hueco: 'SlotRaro', notas: ['Resistencia al fuego'] },
    ]);
  });
});
