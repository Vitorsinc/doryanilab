import { textoCopiado } from './bases';
import { parsearItem } from './item';
import { describe, expect, it, vi } from 'vitest';
import { buscarMejoras, consultaMejora, consultaMejoraSinSesion, precioParaTrade, reiniciarLimiteMejora, type RespuestaPesosPob, sinRepetidas } from './buscar-mejora';
import { iconoPieza } from './principal/buscar-mejora-vista';
import { resumirMejora, type RespuestaDeltaPob } from './mejora';
import { Divisas } from './ninja';
import { calcularOfertas, celdaMejoraHtml, type MejoraOferta, ordenarOfertas, puntosMejora } from './ofertas-mejora';
import { desgloseDps, detalleDps, dpsCompacto, dpsOferta, enlaceOferta, type Oferta, propiedadesOferta, type ResultadoTrade, socketsVacios, engarzadosDe, textoDeJuego, textoParaPob, textoSockets, textoVacios, Trade } from './trade';

const delta = (dps: number, ehp: number): RespuestaDeltaPob => ({
  item: 'x', build: {}, base: { FullDPS: 1000, TotalEHP: 2000 },
  huecos: [{ hueco: 'Ring 1', actual: 'Old Loop', despues: { FullDPS: dps, TotalEHP: ehp } }],
});
const mejora = (dps: number, ehp: number): MejoraOferta => resumirMejora(delta(dps, ehp))[0];
const oferta = (cantidad: number, divisa = 'divine', extra: Partial<Oferta> = {}): Oferta => ({ cantidad, divisa, ...extra });

const divisas = new Divisas();
divisas.tasas.set('exalted', 400);

describe('ordenar ofertas por mejora', () => {
  const ofertas = [oferta(40, 'exalted'), oferta(1), oferta(2), oferta(3), oferta(4)];
  const mejoras = [mejora(990, 2000), mejora(1100, 2000), mejora(1150, 2000), null, mejora(1000, 2200)];

  it('puntúa el DPS entero y la mitad del EHP, como PoB2', () => {
    expect(puntosMejora(mejora(1100, 2200)!)).toBeCloseTo(15);
    expect(puntosMejora(mejora(1100, 2200)!, 'defensa')).toBeCloseTo(10);
    expect(puntosMejora(mejora(1100, 2200)!, 'danio')).toBeCloseTo(10);
  });

  it('por precio, por mejora y por mejora según el precio', () => {
    expect(ordenarOfertas(ofertas, mejoras, 'precio', divisas)).toEqual([0, 1, 2, 3, 4]);
    expect(ordenarOfertas(ofertas, mejoras, 'mejora', divisas)).toEqual([2, 1, 4, 0, 3]);
    // La 1 da 10 puntos por 1 div; la 2, 15 por 2. La barata que empeora no sube por barata.
    expect(ordenarOfertas(ofertas, mejoras, 'rentable', divisas)).toEqual([1, 2, 4, 0, 3]);
  });

  it('las de una búsqueda por pesos también se ordenan por precio', () => {
    expect(ordenarOfertas([oferta(2), oferta(100, 'exalted'), oferta(1)], null, 'precio', divisas)).toEqual([1, 2, 0]);
    expect(ordenarOfertas([oferta(2), oferta(1, 'rara')], null, 'precio', divisas)).toEqual([0, 1]);
  });

  it('enseña DPS y EHP de cada oferta', () => {
    expect(celdaMejoraHtml(mejora(1100, 1900))).toMatch(/sube" title="Daño por segundo \(DPS\): \+10 %[^"]*">.*<\/i> \+10 %.*baja" title="Aguante efectivo \(EHP\): −5,0 %[^"]*">.*<\/i> −5,0 %/s);
    expect(celdaMejoraHtml(null)).toContain('?');
  });
});

describe('calcular las ofertas con PoB2', () => {
  it('no pide las que no traen datos y sigue si falla alguna', async () => {
    const pedir = vi.fn(async (t: string) => {
      if (t === 'malo') throw new Error('no reconoce');
      return delta(1100, 2000);
    });
    const r = await calcularOfertas([oferta(1, 'divine', { textoPob: 'a' }), oferta(1), oferta(1, 'divine', { textoPob: 'malo' })], pedir, () => true);
    expect(pedir).toHaveBeenCalledTimes(2);
    expect(r!.map((m) => m && puntosMejora(m))).toEqual([expect.closeTo(10), null, null]);
  });

  it('da el error si no se puede calcular ninguna y se para si ya no hacen falta', async () => {
    const una = [oferta(1, 'divine', { textoPob: 'a' }), oferta(1, 'divine', { textoPob: 'b' })];
    await expect(calcularOfertas(una, async () => { throw new Error('PoB2 no arrancó'); }, () => true)).rejects.toThrow('no arrancó');
    const pedir = vi.fn(async () => delta(1100, 2000));
    expect(await calcularOfertas(una, pedir, () => false)).toBeUndefined();
    expect(pedir).toHaveBeenCalledTimes(1);
  });
});

describe('item del trade en el formato de PoB2', () => {
  it('lleva propiedades, runas, implícitos y estado, sin el marcado de GGG', () => {
    expect(textoParaPob({
      name: 'Doom Grip', rarity: 'Rare', typeLine: 'Vaal Mitts', ilvl: 80, identified: true, corrupted: true,
      properties: [{ name: '[Quality]', values: [['+20%', 1]] }, { name: '[Armour]', values: [['198', 1]] }, { name: 'Gloves', values: [] }],
      sockets: [{ group: 0 }, { group: 1 }],
      runeMods: ['+14% to [Resistances|Cold Resistance]'],
      implicitMods: [{ description: 'Una\nDos' }],
      explicitMods: [{ description: '+82 to maximum Life' }],
      fracturedMods: ['+10 to [Strength]'],
    })).toBe([
      'Rarity: RARE', 'Doom Grip', 'Vaal Mitts', 'Quality: 20', 'Armour: 198', 'Item Level: 80', 'Sockets: S S', 'Implicits: 3',
      '{enchant}{rune}+14% to Cold Resistance', 'Una', 'Dos', '{fractured}+10 to Strength', '+82 to maximum Life', 'Corrupted',
    ].join('\n'));
  });

  it('sin identificar no se puede calcular', () => {
    expect(textoParaPob({ typeLine: 'Vaal Mitts', identified: false })).toBeUndefined();
  });
});

describe('buscar mejora para un hueco', () => {
  const pesos: RespuestaPesosPob = {
    hueco: 'Ring 1', categoria: 'accessory.ring', suma: 200, build: { nivel: 83 },
    mods: Array.from({ length: 40 }, (_, i) => ({ id: `explicit.stat_${i}`, peso: 10.123456 - i / 10, aporte: 100 - i })),
  };
  const res = (total: number, n: number, suma = 150): ResultadoTrade =>
    ({ total, enlace: 'e', ofertas: Array.from({ length: n }, () => oferta(1, 'divine', { suma })) });
  const minimoDe = (c: unknown) => (c as ReturnType<typeof consultaMejora>).query.stats[0].value.min;
  const modsDe = (c: unknown) => (c as ReturnType<typeof consultaMejora>).query.stats[0].filters.length;

  it('monta la búsqueda ponderada con nivel y precio', () => {
    expect(consultaMejora(pesos, { estado: 'securable', minimo: 100, mods: 1, precio: { max: 400 } })).toEqual({
      query: {
        status: { option: 'securable' },
        stats: [{ type: 'weight', value: { min: 100 }, filters: [{ id: 'explicit.stat_0', value: { weight: 10.123 } }] }],
        filters: {
          type_filters: { filters: { category: { option: 'accessory.ring' }, rarity: { option: 'nonunique' } } },
          req_filters: { filters: { lvl: { max: 83 } } },
          trade_filters: { filters: { price: { max: 400 } } },
        },
      },
      sort: { 'statgroup.0': 'desc' },
    });
  });

  it('una sola búsqueda si todo va bien; otra, menos exigente, si salen muy pocas', async () => {
    const buscar = vi.fn(async (_c: unknown) => res(500, 20));
    await buscarMejoras({ buscar }, pesos, { estado: 'any' });
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(minimoDe(buscar.mock.calls[0][0])).toBe(100);

    const pocas = vi.fn(async (_c: unknown) => res(2, 2));
    await buscarMejoras({ buscar: pocas }, pesos, { estado: 'any' });
    expect(pocas.mock.calls.map(([c]) => minimoDe(c))).toEqual([100, 50]);
  });

  it('si el trade recorta la lista, sube el mínimo', async () => {
    const buscar = vi.fn(async (_c: unknown) => res(300, 20)).mockImplementationOnce(async () => res(10_000, 20, 300));
    await buscarMejoras({ buscar }, pesos, { estado: 'any' });
    expect(buscar.mock.calls.map(([c]) => minimoDe(c))).toEqual([100, 200]);
  });

  it('si la búsqueda es demasiado compleja, quita mods; otros errores se enseñan', async () => {
    reiniciarLimiteMejora();
    await expect(buscarMejoras({ buscar: async () => { throw new Error('Trade: demasiadas peticiones'); } }, pesos, { estado: 'any' })).rejects.toThrow('demasiadas');
    const buscar = vi.fn(async (_c: unknown) => res(300, 20)).mockImplementationOnce(async () => {
      throw new Error('Trade (búsqueda): HTTP 400 · Query is too complex. Logging in will increase this limit');
    });
    await buscarMejoras({ buscar }, pesos, { estado: 'any' });
    expect(buscar.mock.calls.map(([c]) => modsDe(c))).toEqual([32, 16]);
  });

  it('sin sesión o si el trade bloquea weight, cae a consulta por count sin fallar', async () => {
    reiniciarLimiteMejora();
    const sinSesion = vi.fn(async (_c: unknown) => res(120, 20));
    const r = await buscarMejoras({ buscar: sinSesion }, pesos, { estado: 'securable', precio: { max: 400 }, conSesion: false });
    expect(r.sinPonderar).toBe(true);
    expect(sinSesion).toHaveBeenCalledTimes(1);
    expect(sinSesion.mock.calls[0][0]).toEqual(consultaMejoraSinSesion(pesos, { estado: 'securable', precio: { max: 400 }, minimoMods: 3 }));

    const bloqueaWeight = vi.fn(async (c: unknown) => {
      const q = c as { query: { stats: Array<{ type: string }> } };
      if (q.query.stats[0].type === 'weight') throw new Error('HTTP 400 · Query is too complex. Logging in will increase this limit');
      return res(50, 10);
    });
    const r2 = await buscarMejoras({ buscar: bloqueaWeight }, pesos, { estado: 'securable', conSesion: true });
    expect(r2.sinPonderar).toBe(true);
    expect(r2.sesionCaducada).toBe(true);
    expect(bloqueaWeight).toHaveBeenCalledTimes(2);
    expect(r2.ofertas).toHaveLength(10);
    reiniciarLimiteMejora();
  });

  it('nunca pasa de 4 búsquedas, y un rechazo no recorta los mods de la siguiente vez', async () => {
    reiniciarLimiteMejora();
    const rechaza = (mensaje: string) => vi.fn(async (c: unknown) => {
      if ((c as { query: { stats: Array<{ type: string }> } }).query.stats[0].type === 'weight') throw new Error(mensaje);
      return res(0, 0);
    });
    const caducada = rechaza('HTTP 400 · Query is too complex. Logging in will increase this limit');
    expect((await buscarMejoras({ buscar: caducada }, pesos, { estado: 'any', conSesion: true })).sesionCaducada).toBe(true);
    expect(caducada).toHaveBeenCalledTimes(3);
    const compleja = rechaza('HTTP 400 · Query is too complex.');
    expect((await buscarMejoras({ buscar: compleja }, pesos, { estado: 'any', conSesion: true })).sesionCaducada).toBeUndefined();
    expect(compleja).toHaveBeenCalledTimes(4);
    const buscar = vi.fn(async (_c: unknown) => res(300, 20));
    await buscarMejoras({ buscar }, pesos, { estado: 'any', conSesion: true });
    expect(modsDe(buscar.mock.calls[0][0])).toBe(32);
  });

  it('sin pesos pide al menos la mitad de la tirada que valoró PoB2', () => {
    const c = consultaMejoraSinSesion(
      { ...pesos, mods: [{ id: 'a', peso: 2, aporte: 100 }, { id: 'b', peso: -2, aporte: 100 }, { id: 'c', peso: 0, aporte: 0 }] },
      { estado: 'any' },
    );
    expect(c.query.stats[0].filters).toEqual([{ id: 'a', value: { min: 25 } }, { id: 'b' }, { id: 'c' }]);
  });

  it('el POESESSID solo se pide en la búsqueda ponderada', async () => {
    const sesiones: unknown[] = [];
    const t = new Trade(async (m, _u, _c, conSesion) => {
      sesiones.push(conSesion);
      return { estado: 200, cache: false, cuerpo: m === 'POST' ? { id: 'q', total: 500, result: ['a'] } : { result: [{ listing: { price: { amount: 1, currency: 'divine' } } }] } };
    }, 'L');
    await buscarMejoras(t, pesos, { estado: 'any', conSesion: true });
    expect(sesiones).toEqual([true, true]);
    await buscarMejoras(t, pesos, { estado: 'any', conSesion: false });
    await t.buscar({});
    expect(sesiones.slice(2)).toEqual([false, false, false, false]);
  });

  it('si el trade corta la segunda tanda de detalles, valen las ofertas de la primera', async () => {
    const con = (falla: number) => {
      let n = 0;
      return new Trade(async (m) => {
        if (m === 'POST') return { estado: 200, cache: false, cuerpo: { id: 'q', total: 99, result: Array.from({ length: 20 }, (_, i) => `i${i}`) } };
        if (++n === falla) throw new Error('Límite de peticiones del trade: espera 5 s');
        return { estado: 200, cache: false, cuerpo: { result: [{ listing: { price: { amount: 1, currency: 'divine' } } }] } };
      }, 'L');
    };
    expect((await con(2).buscar({}, 20)).ofertas).toHaveLength(1);
    await expect(con(1).buscar({}, 20)).rejects.toThrow('espera 5 s');
  });

  it('la divisa filtra como en Price Check, con o sin precio máximo', () => {
    expect(precioParaTrade({ precioMaximo: 1.5, divisa: 'divine' })).toEqual({ max: 1.5, option: 'divine' });
    expect(precioParaTrade({ precioMaximo: 30, divisa: '' })).toEqual({ max: 30 });
    expect(precioParaTrade({ divisa: 'chaos' })).toEqual({ option: 'chaos' });
    expect(precioParaTrade({ divisa: '' })).toBeUndefined();
    // Sin máximo, primero las baratas: si no, saldrían las más caras del trade.
    expect(consultaMejoraSinSesion(pesos, { estado: 'any', precio: { option: 'chaos' } }).sort).toEqual({ price: 'asc' });
  });

  it('quita anuncios repetidos', () => {
    const a = oferta(1, 'divine', { vendedor: 'v', textoPob: 't' });
    expect(sinRepetidas([a, { ...a }, { ...a, vendedor: 'w' }])).toHaveLength(2);
  });

  it('resuelve la imagen de cada pieza equipada (único o base)', () => {
    expect(iconoPieza('Pandemonium Curtain, Wolfskin Mantle')).toContain('cdn.poe2db.tw');
    expect(iconoPieza("Berek's Grip, Two-Stone Ring", (n) => (n === "Berek's Grip" ? 'https://web.poecdn.com/berek.png' : undefined)))
      .toBe('https://web.poecdn.com/berek.png');
    expect(iconoPieza(undefined)).toBeUndefined();
  });

  it('pide los detalles de 10 en 10 y lee la suma de pesos', async () => {
    const urls: string[] = [];
    const t = new Trade(async (m, url) => {
      if (m === 'POST') return { estado: 200, cache: false, cuerpo: { id: 'q', total: 99, result: Array.from({ length: 30 }, (_, i) => `i${i}`) } };
      urls.push(url);
      return { estado: 200, cache: false, cuerpo: { result: [{ listing: { price: { amount: 1, currency: 'divine' } }, item: { typeLine: 'Ring', pseudoMods: ['Sum: 123.5'] } }] } };
    }, 'L');
    const r = await t.buscar({}, 20);
    expect(urls).toHaveLength(2);
    expect(urls[1]).toContain('/i10,i11,');
    expect(r.ofertas.map((o) => o.suma)).toEqual([123.5, 123.5]);
  });

  it('construye un enlace directo al trade para localizar una oferta concreta', () => {
    const url = enlaceOferta('Conquerors of Wraeclast', {
      vendedor: 'ZelleL#5888',
      baseItem: 'Ancient Cuffs',
      ilvl: 76,
      cantidad: 1,
      divisa: 'divine',
    });
    expect(url).toContain('/trade2/search/poe2/Conquerors%20of%20Wraeclast?q=');
    const q = JSON.parse(decodeURIComponent(url!.split('?q=')[1]));
    expect(q.query.type).toBe('Ancient Cuffs');
    expect(q.query.filters.type_filters.filters.ilvl).toEqual({ min: 76, max: 76 });
    expect(q.query.filters.trade_filters.filters.account).toEqual({ input: 'ZelleL#5888' });
    expect(q.query.filters.trade_filters.filters.price).toEqual({ min: 1, max: 1, option: 'divine' });
    expect(enlaceOferta('Standard', { cantidad: 1, divisa: 'divine' })).toBeUndefined();
  });

  it('al abrir una oferta comprueba que siga a la venta y, si no, abre las parecidas', async () => {
    const enlace = enlaceOferta('L', { vendedor: 'A#1', baseItem: 'Ring', ilvl: 80, cantidad: 1, divisa: 'chaos' })!;
    const cuerpos: unknown[] = [];
    const con = (estado: number, cuerpo: unknown) => new Trade(async (_m, _u, c) => { cuerpos.push(c); return { estado, cache: false, cuerpo }; }, 'L');
    const similares = 'https://www.pathofexile.com/trade2/search/poe2/L/lista';
    expect(await con(200, { id: 'x1', total: 1, result: ['a'] }).paginaOferta(enlace, similares)).toEqual({ url: 'https://www.pathofexile.com/trade2/search/poe2/L/x1', vendida: false });
    expect(cuerpos).toHaveLength(1);
    expect(cuerpos[0]).toMatchObject({ query: { type: 'Ring', filters: { trade_filters: { filters: { account: { input: 'A#1' } } } } } });
    expect(await con(200, { id: 'x2', total: 0, result: [] }).paginaOferta(enlace, similares)).toEqual({ url: similares, vendida: true });
    // Si no se ha podido comprobar, no se da por vendida.
    expect(await con(429, {}).paginaOferta(enlace, similares)).toEqual({ url: enlace, vendida: false });
    const sinRed = new Trade(async () => { throw new Error('red'); }, 'L');
    expect(await sinRed.paginaOferta(enlace, similares)).toEqual({ url: enlace, vendida: false });
  });

  it('cuenta los sockets vacíos con ItemSocket.item y socketedItems, y no inventa si no está claro', () => {
    const libre = { group: 0, type: 'rune' };
    const ocupado = { group: 1, type: 'rune', item: 'rune' };
    expect(socketsVacios({})).toBeUndefined();
    expect(socketsVacios({ sockets: [] })).toBeUndefined();
    expect(socketsVacios({ sockets: [libre, libre] })).toBe(2);
    expect(socketsVacios({ sockets: [libre, ocupado], runeMods: ['+1'] })).toBe(1);
    expect(socketsVacios({ sockets: [ocupado, ocupado], socketedItems: [{}, {}] })).toBe(0);
    expect(socketsVacios({ sockets: [libre, libre], socketedItems: [{ socket: 0 }] })).toBe(1);
    expect(socketsVacios({ sockets: [libre, libre], runeMods: ['20% increased Physical Damage'] })).toBeUndefined();
    expect([textoVacios(undefined), textoVacios(0), textoVacios(1), textoVacios(2)]).toEqual(['', '', '1 vacío', '2 vacíos']);
  });

  it('lee las runas puestas en orden, con su icono de socket si viene', () => {
    const engarzados = engarzadosDe({ socketedItems: [
      { socket: 1, typeLine: '[Rune|Storm Rune]', icon: 'https://web.poecdn.com/a.png' },
      { socket: 0, baseType: 'Iron Rune', icon: 'https://web.poecdn.com/b.png', socketedIcon: 'https://web.poecdn.com/c.png' },
      null, {},
    ] });
    expect(engarzados).toEqual([
      { nombre: 'Iron Rune', icono: 'https://web.poecdn.com/c.png' },
      { nombre: 'Storm Rune', icono: 'https://web.poecdn.com/a.png' },
    ]);
    expect(engarzadosDe({})).toEqual([]);
    expect(textoSockets({ engarzados: engarzados.slice(0, 1), socketsVacios: 1 })).toBe('Iron Rune, 1 vacío');
    expect(textoSockets({})).toBe('');
  });

  it('extrae propiedades base (defensas, DPS, calidad y sockets) de las ofertas del trade', () => {
    expect(propiedadesOferta({
      properties: [
        { name: '[Armour]', values: [['142', 1]] },
        { name: '[Energy Shield|Energy Shield]', values: [['89', 1]] },
        { name: 'Quality', values: [['+20%', 1]] },
      ],
      sockets: [{ group: 0 }, { group: 1 }],
    })).toEqual(['Armour 142', 'ES 89', 'Q +20%', '2S']);

    expect(propiedadesOferta({
      properties: [
        { name: 'Physical Damage', values: [['100-200', 1]] },
        { name: 'Elemental Damage', values: [['50-150', 4]] },
        { name: 'Critical Hit Chance', values: [['8.50%', 1]] },
        { name: 'Attacks per Second', values: [['1.50', 1]] },
      ],
    })).toEqual(['DPS 375', 'Crit 8.50%', 'APS 1.50']);
  });
});

describe('DPS de las ofertas', () => {
  const properties = [
    { name: 'Physical Damage', values: [['100-200', 1]] },
    { name: 'Elemental Damage', values: [['50-150', 4]] },
    { name: 'Attacks per Second', values: [['1.50', 1]] },
  ];

  it('con extended usa el de máxima calidad y guarda el actual', () => {
    const it = { properties, extended: { dps: 451.88, pdps: 345, edps: 106.88 } };
    const dps = dpsOferta(it)!;
    expect(dps).toEqual({ total: 451.88, fisico: 345, elemental: 106.88, actual: 375, maxima: true });
    expect(propiedadesOferta(it)).toEqual(['DPS 452', 'APS 1.50']);
    expect(desgloseDps(dps)).toEqual([{ tipo: 'fisico', valor: 345 }, { tipo: 'elemental', valor: 107 }]);
    expect(detalleDps(dps).split('\n')).toEqual([
      'DPS a máxima calidad: 451,88', 'DPS físico a máxima calidad: 345', 'DPS elemental: 106,88', 'DPS actual: 375',
    ]);
    expect(dpsCompacto(dps)).toBe('DPS 452 (345 fís. · 107 elem.)');
  });

  it('sin extended, o con uno inválido, calcula el actual sin proyectarlo', () => {
    const esperado = { total: 375, fisico: 225, elemental: 150, maxima: false };
    expect(dpsOferta({ properties })).toEqual(esperado);
    for (const extended of [{ dps: '451' }, { dps: Number.NaN }, { dps: 0 }, { dps: Number.POSITIVE_INFINITY }]) {
      expect(dpsOferta({ properties, extended })).toEqual(esperado);
    }
    expect(detalleDps(esperado)).toBe('DPS (con la calidad que tiene): 375');
  });

  it('con un solo tipo de daño no hay reparto', () => {
    const dps = dpsOferta({ properties: [properties[0], properties[2]] })!;
    expect(desgloseDps(dps)).toEqual([]);
    expect(dpsCompacto(dps)).toBe('DPS 225');
    expect(dpsOferta({ properties: [] })).toBeUndefined();
  });
});

describe('copiar una oferta como en el juego', () => {
  const api = {
    name: 'Tempest Nails', typeLine: 'Elegant Wraps', baseType: 'Elegant Wraps', rarity: 'Rare', ilvl: 78, corrupted: true, sockets: [{}, {}],
    properties: [{ name: 'Gloves', values: [] }, { name: '[Evasion|Evasion Rating]', values: [['85', 0]] }, { name: '[Quality]', values: [['+20%', 1]] }],
    requirements: [{ name: 'Level', values: [['70', 0]] }, { name: '[Dexterity|Dex]', values: [['48', 0]] }],
    runeMods: ['+12% to [Resistances|Fire Resistance]'], implicitMods: ['+5 to Spirit'],
    explicitMods: [{ description: '+87 to maximum Life' }], desecratedMods: ['Uno\nDos'],
  };

  it('se lee igual que un item copiado', async () => {
    const texto = await textoCopiado({ textoJuego: textoDeJuego(api), baseItem: 'Elegant Wraps' });
    expect(texto).toContain('Quality: +20%\n--------\nRequires: Level 70, 48 Dex\n--------\nSockets: S S\n--------\nItem Level: 78');
    expect(parsearItem(texto!)).toMatchObject({
      clase: 'Gloves', rareza: 'Rare', nombre: 'Tempest Nails', base: 'Elegant Wraps', nivelItem: 78, corrupto: true,
      mods: [
        { texto: '+12% to Fire Resistance', tipo: 'rune' }, { texto: '+5 to Spirit', tipo: 'implicit' }, { texto: '+87 to maximum Life', tipo: 'explicit' },
        { texto: 'Uno', tipo: 'desecrated' }, { texto: 'Dos', tipo: 'desecrated' },
      ],
    });
  });

  it('sin identificar o sin base conocida no se puede', async () => {
    expect(textoDeJuego({ ...api, identified: false })).toBeUndefined();
    expect(await textoCopiado({ textoJuego: 'x', baseItem: 'No existe' })).toBeUndefined();
  });

  it('extrae nivel, calidad y sockets de una gema del trade sin marcarlos como vacíos', () => {
    const gemaApi = {
      frameType: 4,
      properties: [
        { name: '[Attack], [AoESkill|AoE]', values: [] },
        { name: 'Level', values: [['20 (Max)', 0]] },
        { name: 'Quality', values: [['+20%', 1]] },
        { name: '[Critical|Critical Hit] Chance', values: [['7.00%', 0]] },
      ],
      sockets: [
        { group: 0, type: 'gem' },
        { group: 1, type: 'gem' },
        { group: 2, type: 'gem' },
      ],
      gemSockets: ['W', 'W', 'W'],
    };
    expect(propiedadesOferta(gemaApi)).toEqual(['Lvl 20', 'Q +20%', '3S']);
    expect(socketsVacios(gemaApi)).toBeUndefined();
  });
});
