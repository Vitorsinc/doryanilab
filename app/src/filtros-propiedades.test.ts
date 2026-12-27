import { describe, expect, it } from 'vitest';
import { aplicarModo } from './amplio';
import { alternarFiltroConExclusion, botonesEstadoHtml, filtroDeLinea, filtrosEstadoItem, filtrosPropiedades } from './filtros-propiedades';
import { parsearItem } from './item';
import { admiteSockets, formatearPropiedades, leerPropiedades } from './propiedades';
import { filtrosDePropiedades, Trade } from './trade';
import { ANILLO_RARO, ARMADURA_RARA, CARCAJ_AVANZADO, ESCUDO_RARO, GEMA_HABILIDAD, MONTANTE_AVANZADO, MONTANTE_RARO, WAYSTONE_PELIGROSO } from './test/ejemplos';

/** Arma copiada con el mínimo necesario para el DPS. */
const arma = (fisico: string, elemental: string, aps: string) => `Item Class: Two Hand Swords
Rarity: Rare
X
Montante
--------
Physical Damage: ${fisico} (augmented)
${elemental}
Attacks per Second: ${aps}
--------
Item Level: 65`;

describe('DPS de armas (fórmula: media del daño × APS, redondeo a 2 decimales)', () => {
  it('reproduce la captura de PoE Overlay II (Chimeric Beak): 418.02 / 370.87 / 47.15', () => {
    const p = leerPropiedades(MONTANTE_RARO);
    expect(p).toMatchObject({ rareza: 'Rare', nivelItem: 60, nivelRequerido: 56, calidad: 20, huecosRuna: 2 });
    expect(p.arma).toMatchObject({ dps: 418.02, dpsFisico: 370.87, dpsElemental: 47.15, critico: 8.32, ataquesPorSegundo: 1.15 });
    expect(p.arma?.dpsQ20).toBeUndefined(); // ya está a calidad 20
    expect(leerPropiedades(MONTANTE_AVANZADO).arma).toMatchObject({ dps: 418.02, dpsFisico: 370.87, dpsElemental: 47.15 });
  });

  it('coincide con el dps/pdps/edps que devuelve el trade real (extended) para dos montantes', () => {
    // Ghoul Bane Montante: [Physical] Damage 279-430, Fire Damage 14-24, APS 1.15 → trade: 429.53 / 407.67 / 21.85
    expect(leerPropiedades(arma('279-430', 'Fire Damage: 14-24 (augmented)', '1.15')).arma)
      .toMatchObject({ dps: 429.53, dpsFisico: 407.67, dpsElemental: 21.85 });
    // Corpse Skewer Regalia Longsword: 191-316, Lightning 2-56, APS 1.25 → trade: 353.13 / 316.88 / 36.25
    expect(leerPropiedades(arma('191-316', 'Lightning Damage: 2-56 (augmented)', '1.25')).arma)
      .toMatchObject({ dps: 353.13, dpsFisico: 316.88, dpsElemental: 36.25 });
  });

  it('lee defensas y bloqueo de armaduras y escudos', () => {
    expect(leerPropiedades(ARMADURA_RARA)).toMatchObject({ calidad: 12, armadura: 612, escudoEnergia: 98, nivelRequerido: 65, huecosRuna: 2, nivelItem: 79 });
    expect(leerPropiedades(ARMADURA_RARA).arma).toBeUndefined();
    expect(leerPropiedades(ESCUDO_RARO)).toMatchObject({ bloqueo: 26, armadura: 320, nivelRequerido: 45 });
  });
});

describe('filtrosPropiedades', () => {
  it('arma: filas en el orden del tooltip, desmarcadas, con el mínimo = valor del item', () => {
    const f = filtrosPropiedades(leerPropiedades(MONTANTE_RARO));
    expect(f.map((x) => [x.mod.texto, x.propiedad?.grupo, x.propiedad?.id, x.min, x.max, x.activo])).toEqual([
      ['Item Level: 60', 'type_filters', 'ilvl', 60, undefined, false],
      ['Requires Level: 56', 'req_filters', 'lvl', undefined, 56, false],
      ['Rune Sockets: 2', 'equipment_filters', 'rune_sockets', 2, undefined, false],
      ['Quality: +20%', 'type_filters', 'quality', 20, undefined, false],
      ['DPS: 418.02', 'equipment_filters', 'dps', 418, undefined, false],
      ['Physical DPS: 370.87', 'equipment_filters', 'pdps', 370, undefined, false],
      ['Elemental DPS: 47.15', 'equipment_filters', 'edps', 47, undefined, false],
      ['Critical Hit Chance: 8.32%', 'equipment_filters', 'crit', 8.32, undefined, false],
      ['Attacks per Second: 1.15', 'equipment_filters', 'aps', 1.15, undefined, false],
    ]);
    expect(f.every((x) => x.statId === undefined)).toBe(true); // no van en query.stats
  });

  it('armadura y escudo: solo las propiedades que existen', () => {
    expect(filtrosPropiedades(leerPropiedades(ARMADURA_RARA)).map((x) => x.propiedad?.id))
      .toEqual(['ilvl', 'lvl', 'rune_sockets', 'quality', 'ar', 'es']);
    expect(filtrosPropiedades(leerPropiedades(ESCUDO_RARO)).map((x) => x.propiedad?.id))
      .toEqual(['ilvl', 'lvl', 'ar', 'block']);
    expect(filtrosPropiedades({})).toEqual([]);
  });

  it('el mínimo de DPS y defensas es el valor a calidad 20, que es con el que compara el trade', () => {
    const minimos = (texto: string) => Object.fromEntries(filtrosPropiedades(leerPropiedades(texto)).map((x) => [x.propiedad!.id, x.min]));
    // Ofertas reales del trade (2026-12-23), con lo que da `extended`: ev 317 y es 103; pdps 157.5.
    const chaqueta = (final = '') => `Item Class: Body Armours\nRarity: Rare\nX\nY\n--------\nEvasion Rating: 264 (augmented)\nEnergy Shield: 86 (augmented)\n--------\nItem Level: 70${final}`;
    expect(minimos(chaqueta())).toMatchObject({ ev: 316, es: 102 });
    expect(minimos(arma('84-139', 'Quality: +6% (augmented)', '1.25'))).toMatchObject({ dps: 157, pdps: 157 });
    // A un corrupto el trade le deja sus cifras.
    expect(minimos(chaqueta('\n--------\nCorrupted'))).toMatchObject({ ev: 264, es: 86 });
    expect(minimos(ARMADURA_RARA)).toMatchObject({ ar: 612, es: 98 });
  });

  it('único sin identificar: se busca por su base, no como si fuera un nombre', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    const item = parsearItem('Item Class: Rings\nRarity: Unique\nSapphire Ring\n--------\nItem Level: 70\n--------\nUnidentified')!;
    const { query } = t.consulta(item, [], { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
    expect(query.name).toBeUndefined();
    expect(query.type).toBe('Sapphire Ring');
    expect(query.filters.type_filters.filters.rarity).toEqual({ option: 'unique' });
    expect(query.filters.misc_filters.filters).toEqual({ identified: { option: 'false' } });
  });

  it('sockets: se pueden pedir aunque el item no tenga, solo si su clase los admite', () => {
    const escudo = parsearItem(ESCUDO_RARO)!;
    const f = filtrosPropiedades(leerPropiedades(ESCUDO_RARO), admiteSockets(ESCUDO_RARO)).find((x) => x.propiedad?.id === 'rune_sockets')!;
    expect(f).toMatchObject({ min: 1, minBase: 1, activo: false });
    expect(f.mod.texto).toBe('Rune Sockets: 0');
    const lineas = formatearPropiedades(leerPropiedades(ESCUDO_RARO), ESCUDO_RARO, { socketsSiempre: true });
    expect(lineas.filter((l) => l.etiqueta === 'Rune Sockets').map((l) => l.valor)).toEqual(['0']);
    expect(filtroDeLinea('Rune Sockets', [f])).toBe(0);
    f.activo = true;
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    const c = t.consulta(escudo, aplicarModo([f], 'amplio'), { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
    expect(c.query.filters.equipment_filters.filters).toEqual({ rune_sockets: { min: 1 } });
    // Con sockets, igual que antes; carcaj y anillos no los admiten.
    expect(filtrosPropiedades(leerPropiedades(MONTANTE_RARO), true).find((x) => x.propiedad?.id === 'rune_sockets')!.min).toBe(2);
    expect([MONTANTE_RARO, ARMADURA_RARA, CARCAJ_AVANZADO, ANILLO_RARO].map(admiteSockets)).toEqual([true, true, false, false]);
  });

  it('modo Amplio: rebaja DPS, crítico, APS y defensas un 10 %, pero no sockets, calidad ni niveles', () => {
    const f = aplicarModo(filtrosPropiedades(leerPropiedades(MONTANTE_RARO)), 'amplio');
    const por = Object.fromEntries(f.map((x) => [x.propiedad!.id, [x.min, x.max]]));
    expect(por).toEqual({
      ilvl: [60, undefined], lvl: [undefined, 56], rune_sockets: [2, undefined], quality: [20, undefined],
      dps: [376, undefined], pdps: [333, undefined], edps: [42, undefined], crit: [7.4, undefined], aps: [1, undefined],
    });
    aplicarModo(f, 'rapido');
    expect(f.find((x) => x.propiedad!.id === 'dps')!.min).toBe(418);
  });
});

describe('consulta del trade con filtros de propiedades', () => {
  const trade = () => new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');

  it('desmarcadas no cambian la consulta', () => {
    const t = trade();
    const item = parsearItem(MONTANTE_RARO)!;
    const sin = t.consulta(item, [], { estado: 'online', mismaBase: false });
    const con = t.consulta(item, filtrosPropiedades(leerPropiedades(item.texto)), { estado: 'online', mismaBase: false });
    expect(con).toEqual(sin);
  });

  it('activas van en filters.<grupo>.filters.<id> (estructura verificada con el trade real)', () => {
    const t = trade();
    const item = parsearItem(MONTANTE_RARO)!;
    const f = filtrosPropiedades(leerPropiedades(item.texto));
    for (const x of f) x.activo = true;
    f.find((x) => x.propiedad!.id === 'pdps')!.max = 500;
    const c = t.consulta(item, f, { estado: 'online', mismaBase: false }) as { query: Record<string, any> };
    expect(c.query.stats[0].filters).toEqual([]);
    expect(c.query.filters).toEqual({
      type_filters: { filters: { rarity: { option: 'nonunique' }, category: { option: 'weapon.twosword' }, ilvl: { min: 60 }, quality: { min: 20 } } },
      req_filters: { filters: { lvl: { max: 56 } } },
      equipment_filters: {
        filters: {
          rune_sockets: { min: 2 }, dps: { min: 418 }, pdps: { min: 370, max: 500 }, edps: { min: 47 }, crit: { min: 8.32 }, aps: { min: 1.15 },
        },
      },
    });
  });

  it('una fila activa sin límites no se envía', () => {
    const f = filtrosPropiedades(leerPropiedades(ESCUDO_RARO));
    for (const x of f) { x.activo = true; x.min = undefined; x.max = undefined; }
    expect(filtrosDePropiedades(f)).toEqual({});
  });

  it('gema tallada: activa nivel ≥ 19, sockets ≥ 3 y calidad ≥ 16, y los envía en misc_filters/type_filters sin rarity ni category', () => {
    const t = trade();
    const gema = parsearItem(GEMA_HABILIDAD)!;
    const f = filtrosPropiedades(leerPropiedades(GEMA_HABILIDAD));
    expect(f.map((x) => [x.propiedad?.grupo, x.propiedad?.id, x.min, x.max, x.activo])).toEqual([
      ['req_filters', 'lvl', undefined, 90, false],
      ['misc_filters', 'gem_level', 20, undefined, true],
      ['misc_filters', 'gem_sockets', 3, undefined, true],
      ['type_filters', 'quality', 20, undefined, true],
    ]);
    // Amplio no rebaja ninguno de los filtros exactos de gema.
    aplicarModo(f, 'amplio');
    expect(f.filter((x) => x.activo).map((x) => [x.propiedad!.id, x.min])).toEqual([
      ['gem_level', 20],
      ['gem_sockets', 3],
      ['quality', 20],
    ]);
    const c = t.consulta(gema, f, { estado: 'securable', mismaBase: false }) as { query: Record<string, any> };
    expect(c.query.type).toBe('Conductive Runes');
    expect(c.query.filters.type_filters.filters).toEqual({ quality: { min: 20 } });
    expect(c.query.filters.misc_filters.filters).toEqual({ gem_level: { min: 20 }, gem_sockets: { min: 3 } });

    const baja = GEMA_HABILIDAD
      .replace('Level: 20 (Max)', 'Level: 12')
      .replace('Sockets: G G G', 'Sockets: G G')
      .replace('Quality: +20% (augmented)', 'Quality: +10% (augmented)');
    const fb = filtrosPropiedades(leerPropiedades(baja));
    expect(fb.map((x) => [x.propiedad?.id, x.activo])).toEqual([
      ['lvl', false],
      ['gem_level', false],
      ['gem_sockets', false],
      ['quality', false],
    ]);
  });
});

describe('parser: afijos, fracturado y líneas que no son mods', () => {
  it('copia avanzada: P/S y tier por mod; "Fractured Item" no es un mod', () => {
    const item = parsearItem(MONTANTE_AVANZADO)!;
    expect(item.fracturado).toBe(true);
    expect(item.mods.map((m) => [m.texto, m.tipo, m.afijo, m.tier])).toEqual([
      ['36% increased Physical Damage', 'rune', undefined, undefined],
      ['17% increased Area of Effect for Attacks', 'rune', undefined, undefined],
      ['112% increased Physical Damage', 'explicit', 'prefix', 6],
      ['Adds 31 to 51 Fire Damage', 'explicit', 'prefix', 5],
      ['+1.32% to Critical Hit Chance', 'explicit', 'suffix', 3],
      ['+12 to Strength', 'fractured', 'suffix', 4],
    ]);
    expect(parsearItem(MONTANTE_RARO)!.mods.some((m) => /Fractured Item/.test(m.texto))).toBe(false);
  });

  it('cada línea de propiedades encuentra su filtro, también el DPS a calidad 20', () => {
    for (const texto of [ARMADURA_RARA, ESCUDO_RARO, MONTANTE_RARO]) {
      const prop = leerPropiedades(texto);
      const filtros = filtrosPropiedades(prop);
      const lineas = formatearPropiedades(prop, texto, { incluirRareza: false })
        .filter((l) => l.tipo !== 'separador' && !['Chaos DPS', 'Reload Time'].includes(l.etiqueta));
      const indices = lineas.map((l) => filtroDeLinea(l.etiqueta, filtros));
      expect(indices).not.toContain(-1);
      expect(new Set(indices).size).toBe(filtros.length);
    }
    const filtros = filtrosPropiedades(leerPropiedades(MONTANTE_RARO));
    expect(filtroDeLinea('DPS (Q20)', filtros)).toBe(filtroDeLinea('DPS', filtros));
    expect(filtroDeLinea('Chaos DPS', filtros)).toBe(-1);
  });

  it('si el item es corrupto, añade filtro opcional misc_filters.corrupted = true', () => {
    const f = filtrosPropiedades(leerPropiedades(MONTANTE_RARO), false, true);
    const idx = filtroDeLinea('Corrupted', f);
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(f[idx].activo).toBe(false);
    expect(filtrosDePropiedades(f)).toEqual({});
    f[idx].activo = true;
    expect(filtrosDePropiedades(f)).toEqual({
      misc_filters: { filters: { corrupted: { option: 'true' } } },
    });
  });

  it('"Can only be equipped if you are wielding a Bow" es un requisito, no un mod', () => {
    const item = parsearItem(CARCAJ_AVANZADO)!;
    expect(item.mods.some((m) => /Can only be equipped/.test(m.texto))).toBe(false);
    expect(item.fracturado).toBeUndefined();
  });

  it('Grants Skill con nivel se filtra como stat del grupo skill y conserva el nivel en modo amplio', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    t.indexarStats({
      result: [{
        id: 'skill',
        entries: [
          { id: 'skill.malice', text: 'Grants Skill: Level # Malice', type: 'skill' },
          { id: 'skill.lightning_bolt', text: 'Grants Skill: Level # Lightning Bolt', type: 'skill' },
          { id: 'skill.unique_breach_lightning_bolt', text: 'Grants Skill: Level # Lightning Bolt', type: 'skill' },
        ],
      }],
    });
    const cetro = parsearItem(`Item Class: Sceptres
Rarity: Rare
Brimstone Rod
Omen Sceptre
--------
Spirit: 100
--------
Requires: Level 72, 133 Int
--------
Item Level: 80
--------
Grants Skill: Level 18 Malice
Grants Skill: Shrapnel Trap
--------
+20 to Intelligence`)!;

    const f = filtrosPropiedades(leerPropiedades(cetro.texto), false, false, (v) => t.emparejarHabilidad(v));
    const idx = filtroDeLinea('Grants Skill', f, 'Level 18 Malice');
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(filtroDeLinea('Grants Skill', f, 'Shrapnel Trap')).toBe(-1);
    expect(f[idx]).toMatchObject({
      statId: 'skill.malice',
      min: 18,
      minBase: 18,
      activo: false,
      propiedad: { grupo: 'skill', id: 'skill.malice', exacto: true },
    });
    expect(aplicarModo(f, 'amplio')[idx].min).toBe(18);

    f[idx].activo = true;
    expect(filtrosDePropiedades(f)).toEqual({});
    const consulta = t.consulta(cetro, f, { estado: 'securable', mismaBase: false }) as unknown as {
      query: { stats: Array<{ type: string; filters: Array<{ id: string; value?: { min?: number } }> }> };
    };
    expect(consulta.query.stats[0].filters).toEqual([{ id: 'skill.malice', value: { min: 18 }, disabled: false }]);

    // Habilidad con dos ids en el trade: genera grupo count para encontrar cualquiera de ellos.
    const dup = t.emparejarHabilidad('Level 19 Lightning Bolt');
    expect(dup).toEqual({
      statId: 'skill.lightning_bolt',
      alternativas: ['skill.unique_breach_lightning_bolt'],
      statTexto: 'Grants Skill: Level # Lightning Bolt',
      nivel: 19,
    });
  });

  it('filtrosEstadoItem: No Único Vaal cultivado / Único Vaal cultivado y Modificable', () => {
    const t = new Trade(async () => ({ estado: 200, cuerpo: {}, cache: false }), 'Liga');
    const unico = parsearItem(`Item Class: Boots
Rarity: Unique
Atziri's Step
Cinched Boots
--------
Item Level: 79
--------
30% increased Movement Speed`)!;
    const fUnico = filtrosEstadoItem(unico);
    expect(fUnico.map((x) => [x.mod.texto, x.propiedad?.id, x.activo])).toEqual([
      ['No Único Vaal cultivado', 'mutated', false],
      ['Modificable', 'modifiable', true],
    ]);
    fUnico[0].activo = true;
    const q1 = t.consulta(unico, fUnico, { estado: 'securable', mismaBase: false }) as { query: Record<string, any> };
    expect(q1.query.filters.misc_filters.filters).toEqual({
      mutated: { option: 'false' },
      corrupted: { option: 'false' },
      mirrored: { option: 'false' },
      sanctified: { option: 'false' },
    });
    expect(botonesEstadoHtml(fUnico, 'data-accion')).toContain('data-accion="alternar-filtro"');

    // Único Vaal cultivado (con mod mutado y Corrupted): mutated = true y Modificable desmarcado por defecto.
    const cultivado = parsearItem(`Item Class: Boots
Rarity: Unique
Atziri's Step
Cinched Boots
--------
Item Level: 79
--------
30% increased Movement Speed (mutated)
--------
Corrupted`)!;
    const fCult = [
      ...filtrosPropiedades(leerPropiedades(cultivado.texto), false, cultivado.corrupto),
      ...filtrosEstadoItem(cultivado),
    ];
    const iMut = fCult.findIndex((x) => x.propiedad?.id === 'mutated');
    const iMod = fCult.findIndex((x) => x.propiedad?.id === 'modifiable');
    const iCor = fCult.findIndex((x) => x.propiedad?.id === 'corrupted');
    expect(fCult[iMut].mod.texto).toBe('Único Vaal cultivado');
    expect(fCult[iMut].propiedad?.opcion).toBe('true');
    expect(fCult[iMod].activo).toBe(false);
    alternarFiltroConExclusion(fCult, iCor, true);
    expect(fCult[iCor].activo).toBe(true);
    alternarFiltroConExclusion(fCult, iMod, true);
    expect(fCult[iMod].activo).toBe(true);
    expect(fCult[iCor].activo).toBe(false);

    // Raro limpio: Modificable marcado; fracturado limpio: ambos; corrupto/espejado: desmarcado; gemas y currency: ninguno.
    expect(filtrosEstadoItem(parsearItem(ESCUDO_RARO)!).map((x) => [x.propiedad?.id, x.activo])).toEqual([['modifiable', true]]);
    expect(filtrosEstadoItem(parsearItem(MONTANTE_RARO)!).map((x) => [x.propiedad?.id, x.activo])).toEqual([['fractured_item', false], ['modifiable', true]]);
    expect(filtrosEstadoItem(parsearItem(ANILLO_RARO)!).map((x) => [x.propiedad?.id, x.activo])).toEqual([['modifiable', false]]);
    const espejado = parsearItem(`${ESCUDO_RARO}\n--------\nMirrored`)!;
    expect(filtrosEstadoItem(espejado).map((x) => [x.propiedad?.id, x.activo])).toEqual([['modifiable', false]]);
    expect(filtrosEstadoItem(parsearItem(GEMA_HABILIDAD)!)).toEqual([]);

    // Fracturado, Doble corrupto y Santificado: crean sus filtros misc_filters y se excluyen con Modificable.
    const especial = parsearItem(`${MONTANTE_RARO}\n--------\nFractured Item\nTwice Corrupted\nSanctified`)!;
    expect(especial).toMatchObject({ fracturado: true, corrupto: true, dobleCorrupto: true, santificado: true });
    const fEsp = filtrosEstadoItem(especial);
    const iFrac = fEsp.findIndex((x) => x.propiedad?.id === 'fractured_item');
    const iDoble = fEsp.findIndex((x) => x.propiedad?.id === 'twice_corrupted');
    const iSant = fEsp.findIndex((x) => x.propiedad?.id === 'sanctified');
    const iModEsp = fEsp.findIndex((x) => x.propiedad?.id === 'modifiable');
    expect([iFrac, iDoble, iSant, iModEsp].every((n) => n >= 0)).toBe(true);
    expect(fEsp[iModEsp].activo).toBe(false);
    alternarFiltroConExclusion(fEsp, iFrac, true);
    alternarFiltroConExclusion(fEsp, iDoble, true);
    alternarFiltroConExclusion(fEsp, iSant, true);
    const qEsp = t.consulta(especial, fEsp, { estado: 'securable', mismaBase: false }) as { query: Record<string, any> };
    expect(qEsp.query.filters.misc_filters.filters).toEqual({
      fractured_item: { option: 'true' },
      twice_corrupted: { option: 'true' },
      sanctified: { option: 'true' },
    });
    alternarFiltroConExclusion(fEsp, iModEsp, true);
    expect(fEsp[iModEsp].activo).toBe(true);
    expect(fEsp[iDoble].activo).toBe(false);
    expect(fEsp[iSant].activo).toBe(false);
    expect(fEsp[iFrac].activo).toBe(true); // Fracturado sigue compatible con Modificable
  });
});

it('env?a solo las propiedades marcadas del waystone al trade', () => {
  const prop = leerPropiedades(WAYSTONE_PELIGROSO);
  const filas = formatearPropiedades(prop, WAYSTONE_PELIGROSO, { incluirRareza: false });
  const filtros = filtrosPropiedades(prop);
  expect(filtrosDePropiedades(filtros)).toEqual({});
  for (const etiqueta of ['Item Rarity', 'Monster Rarity', 'Monster Pack Size', 'Waystone Drop Chance']) {
    expect(filas.some(f => f.etiqueta === etiqueta)).toBe(true);
    filtros[filtroDeLinea(etiqueta, filtros)].activo = true;
  }
  expect(filtrosDePropiedades(filtros)).toEqual({ map_filters: { filters: {
    map_iir: { min: 95 }, map_rare_monsters: { min: 35 },
    map_packsize: { min: 28 }, map_bonus: { min: 180 },
  } } });
});
