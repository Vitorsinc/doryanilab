import { describe, expect, it } from 'vitest';
import {
  agruparPasivas,
  compararGuia,
  compararMods,
  huecoDeInventario,
  limpiarTexto,
  pasosPasivas,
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
  it('fuera de las armas, el daño añadido es «to Attacks»', () => {
    const pieza = (inventario: string) => ({ inventario, x: 0, texto: 'Base\n1. Adds 13 to 23 Physical Damage' });
    const { equipo } = compararGuia(respuestaBase({
      guia: { pasivas: [], skills: [], equipo: [pieza('Weapon1'), pieza('Gloves1')] },
      mia: { pasivas: [], skills: [], equipo: [{ hueco: 'Gloves', mods: ['Adds 14 to 24 Physical Damage to Attacks'] }] },
    }));
    expect(equipo.map((p) => p.mods)).toEqual([
      [{ texto: 'Adds 13 to 23 Physical Damage', estado: 'falta' }],
      [{ texto: 'Adds 13 to 23 Physical Damage to Attacks', estado: 'igual' }],
    ]);
  });

  it('conserva fichaGuia y raw y empareja anillos cuando la guía es otro personaje PoB2', () => {
    const { equipo } = compararGuia(respuestaBase({
      guia: {
        pasivas: [],
        skills: [],
        equipo: [
          {
            inventario: 'Helmet',
            x: 0,
            ficha: {
              nombre: 'Demon Crown',
              base: 'Expert Felt Cap',
              rareza: 'RARE',
              implicitos: 1,
              mods: ['+12% to Fire Resistance', '+110 to maximum Life', '+35% to Cold Resistance'],
            },
            raw: 'Rarity: RARE\nDemon Crown\nExpert Felt Cap',
          },
          {
            inventario: 'Ring 1',
            x: 0,
            ficha: { base: 'Ruby Ring', rareza: 'RARE', implicitos: 0, mods: ['+40% to Cold Resistance'] },
            raw: 'Rarity: RARE\nRing A\nRuby Ring',
          },
          {
            inventario: 'Ring 2',
            x: 0,
            ficha: { base: 'Sapphire Ring', rareza: 'RARE', implicitos: 0, mods: ['+40% to Lightning Resistance'] },
            raw: 'Rarity: RARE\nRing B\nSapphire Ring',
          },
        ],
      },
      mia: {
        pasivas: [],
        skills: [],
        equipo: [
          { hueco: 'Helmet', nombre: 'Mi Casco', base: 'Expert Felt Cap', mods: ['+90 to maximum Life'] },
          { hueco: 'Ring 1', nombre: 'Mi Rayo', base: 'Topaz Ring', mods: ['+42% to Lightning Resistance'] },
          { hueco: 'Ring 2', nombre: 'Mi Frío', base: 'Sapphire Ring', mods: ['+45% to Cold Resistance'] },
        ],
      },
    }));
    const casco = equipo.find((p) => p.hueco === 'Helmet')!;
    expect(casco.base).toBe('Expert Felt Cap');
    expect(casco.fichaGuia?.nombre).toBe('Demon Crown');
    expect(casco.raw).toContain('Demon Crown');
    expect(casco.mods).toEqual([
      { texto: '+110 to maximum Life', estado: 'menos' },
      { texto: '+35% to Cold Resistance', estado: 'falta' },
    ]);
    // Anillos cruzados automáticamente para maximizar coincidencias
    expect(equipo.find((p) => p.hueco === 'Ring 1')?.puesta?.nombre).toBe('Mi Frío');
    expect(equipo.find((p) => p.hueco === 'Ring 2')?.puesta?.nombre).toBe('Mi Rayo');
  });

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
      skills: [{ nombre: 'Spark', orden: 0, estado: 'igual', faltan: [], sobran: [], cambian: [] }],
      equipo: [],
      desconocidas: 0,
      siguiente: [],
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

  it('de un nodo de elección múltiple sin opción en la guía, vale la que se tenga', () => {
    const padre = pasiva('padre', 'Traditions of Combat', 'ascendencia');
    const a = pasiva('a', 'Karui Artefacts', 'ascendencia', 0, { opcionDe: 'padre' });
    const b = pasiva('b', 'Vaal Artefacts', 'ascendencia', 0, { opcionDe: 'padre' });
    const comparar = (guia: Pasiva[], mias: Pasiva[], nivel?: number) => compararGuia(respuestaBase({
      build: { nivel },
      guia: { pasivas: guia, skills: [], equipo: [] },
      mia: { pasivas: mias, skills: [], equipo: [] },
    })).pasivas;

    expect(comparar([padre], [padre, a])).toMatchObject({ total: 1, iguales: 1, faltan: [], sobran: [] });
    expect(comparar([padre, b], [padre, a])).toMatchObject({ total: 2, iguales: 1, faltan: [b], sobran: [a] });
    expect(comparar([padre, b], [padre, b])).toMatchObject({ total: 2, iguales: 2, faltan: [], sobran: [] });
    // Sin el nodo padre en la guía, sobran los dos.
    expect(comparar([], [padre, a]).sobran).toHaveLength(2);
    // Si la guía ya dice qué opción quiere, aunque sea para más adelante, otra distinta sobra.
    expect(comparar([padre, { ...b, desde: 50 }], [padre, a], 40).sobran).toEqual([a]);
  });

  it('de una pasiva solo de set de armas sin set en la guía, vale cualquier set; si dice set, lo comprueba', () => {
    const comparar = (guia: Pasiva[], mias: Pasiva[]) => compararGuia(respuestaBase({
      guia: { pasivas: guia, skills: [], equipo: [] },
      mia: { pasivas: mias, skills: [], equipo: [] },
    })).pasivas;

    const wmGuia = pasiva('wm', 'Weapon Mastery: Determination', 'ascendencia', 0, { soloSet: true });
    const wmMia3 = pasiva('wm', 'Weapon Mastery: Determination', 'ascendencia', 3, { soloSet: true });
    expect(comparar([wmGuia], [wmMia3])).toMatchObject({ total: 1, iguales: 1, otroSet: [], sobran: [] });

    const wmGuiaSet1 = pasiva('wm', 'Weapon Mastery: Determination', 'ascendencia', 1, { soloSet: true });
    expect(comparar([wmGuiaSet1], [wmMia3])).toMatchObject({
      total: 1,
      iguales: 0,
      otroSet: [{ pasiva: wmGuiaSet1, mio: 3 }],
    });
    expect(comparar([wmGuiaSet1], [pasiva('wm', 'Weapon Mastery: Determination', 'ascendencia', 1, { soloSet: true })]))
      .toMatchObject({ total: 1, iguales: 1, otroSet: [] });

    // Una pasiva normal sin set en la guía sí sigue marcando otroSet si la llevas en un set.
    const normalGuia = pasiva('n', 'Normal', 'normal', 0);
    const normalMia1 = pasiva('n', 'Normal', 'normal', 1);
    expect(comparar([normalGuia], [normalMia1])).toMatchObject({
      total: 1,
      iguales: 0,
      otroSet: [{ pasiva: normalGuia, mio: 1 }],
    });
  });

  it('si la guía no define pasivas para un set de armas, las de ese set no sobran; si lo define, sí se comparan', () => {
    const comparar = (guia: Pasiva[], mias: Pasiva[]) => compararGuia(respuestaBase({
      guia: { pasivas: guia, skills: [], equipo: [] },
      mia: { pasivas: mias, skills: [], equipo: [] },
    })).pasivas;

    const gSet1 = pasiva('g1', 'Ataque', 'notable', 1);
    const miaSet3 = pasiva('m3', 'Parry', 'notable', 3);
    const miaSet1Extra = pasiva('m1', 'Extra Set 1', 'notable', 1);
    const miaComunExtra = pasiva('m0', 'Extra Común', 'notable', 0);

    // La guía solo define set 1: las del set 3 no sobran, pero sí las extra de set 1 y las comunes.
    expect(comparar([gSet1], [gSet1, miaSet3, miaSet1Extra, miaComunExtra]).sobran.map((p) => p.id))
      .toEqual(['m0', 'm1']);

    // Si la guía también define alguna pasiva de set 3, las extra de set 3 sí sobran.
    const gSet3 = pasiva('g3', 'Otro Parry', 'notable', 3);
    expect(comparar([gSet1, gSet3], [gSet1, gSet3, miaSet3]).sobran.map((p) => p.id))
      .toEqual(['m3']);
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
        orden: 0,
        estado: 'falta',
        nota: 'Principal',
        faltan: [gema('g1', 'Pierce', { desde: 1, hasta: 50 })],
        sobran: [],
        cambian: [],
      },
    ]);
    expect(res.equipo).toEqual([{ hueco: 'Helmet', base: 'Vida', mods: [], notas: [] }]);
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
      { nombre: 'Conductivity', orden: 3, estado: 'falta', nota: 'Maldición', faltan: [chain], sobran: [], cambian: [] },
      {
        nombre: 'Spark',
        orden: 1,
        estado: 'distinta',
        nota: 'DPS',
        faltan: [sinFamA],
        sobran: [sinFamB],
        cambian: [{ mio: concI, guia: concII }],
      },
      { nombre: 'Orb of Storms', orden: 0, estado: 'igual', faltan: [], sobran: [], cambian: [] },
      { nombre: 'Spark', orden: 2, estado: 'igual', faltan: [], sobran: [], cambian: [] },
      { nombre: 'Spark', orden: 6, estado: 'sobra', faltan: [], sobran: [], cambian: [] },
      { nombre: 'Blink', orden: 8, estado: 'sobra', faltan: [], sobran: [], cambian: [] },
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
      { hueco: 'Ring 1', unico: 'Polcirkeln', mods: [], notas: ['Chill'], puesta: puestaRing1, tengo: true },
      { hueco: 'Belt', unico: 'Headhunter', mods: [], notas: [], puesta: puestaRelic, tengo: true },
      { hueco: 'Helmet', unico: 'Goldrim', mods: [], notas: [], puesta: puestaCasco, tengo: false },
      { hueco: 'SlotRaro', base: 'Resistencia al fuego', mods: [], notas: [] },
    ]);
  });
});

describe('compararMods', () => {
  it('marca lo que se tiene, lo que se queda corto y lo que falta', () => {
    const mios = ['+80 to maximum Life', '+18% to Cold Resistance', '+12% to Cold Resistance', 'Adds 6 to 14 Physical Damage', 'Bonded: +5% to Fire Resistance'];
    expect(compararMods(['+100 to maximum Life', '30% to Cold Resistance', 'Adds 5 to 10 Physical Damage', '+5% to Fire Resistance'], mios)).toEqual([
      { texto: '+100 to maximum Life', estado: 'menos' },
      { texto: '30% to Cold Resistance', estado: 'igual' }, // implícito y explícito se suman
      { texto: 'Adds 5 to 10 Physical Damage', estado: 'igual' },
      { texto: '+5% to Fire Resistance', estado: 'falta' }, // «Bonded» no cuenta
    ]);
  });

  it('separa la base y las notas del autor de los mods', () => {
    const [pieza] = compararGuia(respuestaBase({
      guia: { pasivas: [], skills: [], equipo: [{ inventario: 'Helm1', x: 0, texto: 'Warrior Greathelm\n1. +100 to maximum Life\n2. Any resistances' }] },
    })).equipo;
    expect(pieza).toMatchObject({ base: 'Warrior Greathelm', mods: [{ texto: '+100 to maximum Life', estado: 'falta' }], notas: ['Any resistances'] });
  });
});

describe('compararGuia con equipo y gemas propios', () => {
  it('cruza los anillos si encajan mejor en el otro dedo', () => {
    const [vida, fuego] = ['+50 to maximum Life', '+20% to Fire Resistance'];
    const { equipo } = compararGuia(respuestaBase({
      guia: { pasivas: [], skills: [], equipo: [{ inventario: 'Ring1', x: 0, texto: `1. ${vida}` }, { inventario: 'Ring2', x: 0, texto: `1. ${fuego}` }] },
      mia: { pasivas: [], skills: [], equipo: [{ hueco: 'Ring 1', nombre: 'A', mods: [fuego] }, { hueco: 'Ring 2', nombre: 'B', mods: [vida] }] },
    }));
    expect(equipo.map((p) => [p.puesta?.nombre, p.mods[0].estado])).toEqual([['B', 'igual'], ['A', 'igual']]);
  });

  it('no manda bajar de grado un support', () => {
    const de = (grado: number) => skill('s', 'S', [gema(`rage${grado}`, `Rage ${grado}`, { familia: 'rage', grado })]);
    const estado = (guia: number, mio: number) => compararGuia(respuestaBase({
      guia: { pasivas: [], skills: [de(guia)], equipo: [] }, mia: { pasivas: [], skills: [de(mio)], equipo: [] },
    })).skills[0].estado;
    expect([estado(1, 2), estado(3, 2)]).toEqual(['igual', 'distinta']);
  });
});

describe('pasosPasivas', () => {
  const p = (id: string, extra: Partial<Pasiva> = {}) => pasiva(id, id, 'normal', 0, extra);
  const ids = (pasos: ReturnType<typeof pasosPasivas>) => pasos.map((x) => x.camino.map((n) => n.id));

  it('va de la más cercana a la más lejana y reutiliza lo cogido', () => {
    // a (mía) - b - c(grande) - d - e(grande) ; a - f - g - h(grande); suelta no conecta
    const faltan = [p('h', { grande: true }), p('g'), p('f'), p('e', { grande: true }), p('d'), p('c', { grande: true }), p('b'), p('suelta', { grande: true })];
    const aristas: Array<[string, string]> = [['a', 'b'], ['b', 'c'], ['c', 'd'], ['e', 'd'], ['a', 'f'], ['f', 'g'], ['g', 'h']];
    expect(ids(pasosPasivas(['a'], faltan, aristas, 9))).toEqual([['b', 'c'], ['d', 'e'], ['f', 'g', 'h']]);
    expect(ids(pasosPasivas(['a'], faltan, aristas, 1))).toEqual([['b', 'c']]);
  });

  it('puede empezar en el inicio de la clase', () => {
    expect(ids(pasosPasivas([], [p('x', { conInicio: true }), p('y', { grande: true })], [['x', 'y']], 3))).toEqual([['x', 'y']]);
  });
});

describe('compararGuia con habilidades del equipo y ascendencia', () => {
  const rabia = gema('rage', 'Rage');
  const deEquipo = (id: string, soportes: Gema[] = [], grupo?: number): SkillGuia => ({ ...skill(id, id, soportes), deEquipo: true, ...(grupo ? { grupo } : {}) });
  const comparar = (guia: SkillGuia[], mia: SkillGuia[]) => compararGuia(respuestaBase({
    guia: { pasivas: [], skills: guia, equipo: [] }, mia: { pasivas: [], skills: mia, equipo: [] },
  })).skills;

  it('cuenta como tenida la que está en la guía, con sus supports y su grupo', () => {
    expect(comparar([skill('arena', 'arena')], [deEquipo('arena', [], 3)])).toEqual([
      { nombre: 'arena', orden: 0, estado: 'igual', grupo: 3, faltan: [], sobran: [], cambian: [] },
    ]);
    expect(comparar([skill('arena', 'arena', [rabia])], [deEquipo('arena', [], 3)])).toMatchObject([{ estado: 'distinta', grupo: 3, faltan: [rabia] }]);
  });

  it('no marca como sobrante la que la guía no pide', () => {
    expect(comparar([], [deEquipo('slash'), deEquipo('parry', [rabia])])).toEqual([]);
  });

  it('a igualdad de supports empareja antes la gema propia', () => {
    expect(comparar([skill('s', 's')], [deEquipo('s', [], 1), { ...skill('s', 's'), grupo: 2 }])).toMatchObject([{ estado: 'igual', grupo: 2 }]);
  });

  it('de la guía PoB2, lo del equipo que no se tiene solo se pide si lleva supports', () => {
    expect(comparar([deEquipo('slash'), deEquipo('arena', [rabia])], [])).toMatchObject([{ nombre: 'arena', estado: 'falta' }]);
    expect(comparar([deEquipo('slash')], [deEquipo('slash')])).toMatchObject([{ estado: 'igual' }]);
  });
});
