import { describe, expect, it } from 'vitest';
import { actualizarBase, ajustarBase, calcularBeneficio, formatearDuracion, mapasMedidos, minutosSegundos, muertesPersonaje, resumirSesion, siguienteBase, tipoArea } from './sesion';

describe('sesión desde Client.txt', () => {
  it('clasifica las áreas', () => {
    expect(tipoArea('HideoutShoreline')).toBe('escondite');
    expect(tipoArea('G1_town')).toBe('ciudad');
    expect(tipoArea('G_Endgame_Town')).toBe('ciudad');
    expect(tipoArea('MapMausoleum')).toBe('mapas');
    expect(tipoArea('IncursionTemple')).toBe('mapas');
    expect(tipoArea('G2_4_1')).toBe('campana');
    expect(tipoArea('Conquerors_Docks')).toBe('campana');
    expect(tipoArea('Conquerors_Castle_Karui')).toBe('mapas');
    expect(tipoArea('ChayulaLeague_Tower')).toBe('mapas');
  });

  it('reparte el tiempo entre áreas y cuenta mapas distintos', () => {
    const r = resumirSesion({
      archivo: 'x',
      modificado_hace: 99_999,
      sesion: {
        inicio: '2026/12/19 00:00:00',
        fin: '2026/12/19 01:00:00',
        areas: [
          { hora: '2026/12/19 00:00:00', area: 'HideoutShoreline', nivel: 65, semilla: 1 },
          { hora: '2026/12/19 00:10:00', area: 'MapMausoleum', nivel: 69, semilla: 7 },
          { hora: '2026/12/19 00:30:00', area: 'HideoutShoreline', nivel: 65, semilla: 1 },
          { hora: '2026/12/19 00:35:00', area: 'MapMausoleum', nivel: 69, semilla: 7 },
          { hora: '2026/12/19 00:50:00', area: 'G_Endgame_Town', nivel: 65, semilla: 1 },
        ],
        muertes: [{ hora: '2026/12/19 00:20:00', nombre: 'Yo' }],
      },
    })!;
    expect(r.enCurso).toBe(false);
    expect(r.totalS).toBe(3600);
    expect(r.porTipo.escondite).toBe(15 * 60);
    expect(r.porTipo.mapas).toBe(35 * 60);
    expect(r.porTipo.ciudad).toBe(10 * 60);
    expect(r.mapas).toBe(1);
    expect(r.muertes).toBe(1);
  });

  it('si el juego sigue abierto la sesión llega hasta ahora', () => {
    const ahora = new Date(2026, 11, 19, 2, 0, 0).getTime();
    const r = resumirSesion(
      { archivo: 'x', modificado_hace: 5, sesion: { inicio: '2026/12/19 01:00:00', fin: '2026/12/19 01:30:00', areas: [], muertes: [] } },
      ahora,
    )!;
    expect(r.enCurso).toBe(true);
    expect(r.totalS).toBe(3600);
  });

  it('cuenta solo las muertes del nombre más repetido', () => {
    expect(muertesPersonaje([{ nombre: 'A' }, { nombre: 'B' }, { nombre: 'A' }])).toBe(2);
    expect(muertesPersonaje([])).toBe(0);
  });

  it('formatea duraciones', () => {
    expect(formatearDuracion(25 * 60)).toBe('25 min');
    expect(formatearDuracion(145 * 60)).toBe('2 h 25 min');
  });
});

describe('beneficio con Patrimonio', () => {
  it('fija el punto de partida en la primera lectura de la sesión y lo conserva', () => {
    const b1 = actualizarBase(null, 'S1', 'Liga', 10, '2026-12-19T00:00:00.000Z');
    expect(b1.total).toBe(10);
    expect(actualizarBase(b1, 'S1', 'Liga', 15, '2026-12-19T01:00:00.000Z')).toBe(b1);
    expect(actualizarBase(b1, 'S2', 'Liga', 15, '2026-12-19T01:00:00.000Z').total).toBe(15);
  });

  it('calcula beneficio y ritmo por hora', () => {
    const base = { inicio: 'S1', liga: 'Liga', total: 10, fecha: '2026-12-19T00:00:00.000Z' };
    const r = calcularBeneficio(base, 'S1', 'Liga', 13, Date.parse('2026-12-19T02:00:00.000Z'));
    expect(r.valor).toBe(3);
    expect(r.porHora).toBe(1.5);
    expect(calcularBeneficio(base, 'S2', 'Liga', 13, 0).valor).toBeNull();
  });

  it('reinicia la base y evita mezclar monedas si cambia la divisa primaria', () => {
    const baseChaos = actualizarBase(null, 'S1', 'Liga', 2500, '2026-12-19T00:00:00.000Z', 'chaos');
    expect(calcularBeneficio(baseChaos, 'S1', 'Liga', 127, Date.parse('2026-12-19T02:00:00.000Z'), 'divine').valor).toBeNull();
    const baseDiv = actualizarBase(baseChaos, 'S1', 'Liga', 127, '2026-12-19T02:00:00.000Z', 'divine');
    expect(baseDiv).toMatchObject({ total: 127, primaria: 'divine' });
    // Base antigua sin primaria: tampoco se mezcla con una lectura que ya declara primaria.
    const baseAntigua = { inicio: 'S1', liga: 'Liga', total: 2500, fecha: '2026-12-19T00:00:00.000Z' };
    expect(calcularBeneficio(baseAntigua, 'S1', 'Liga', 127, Date.parse('2026-12-19T02:00:00.000Z'), 'divine').valor).toBeNull();
  });
});

describe('mapas de la sesión', () => {
  it('agrupa por mapa (área + semilla) con su tiempo y muertes', async () => {
    const { mapasDeSesion, nombreArea } = await import('./sesion');
    expect(nombreArea('MapWaywardIsle')).toBe('Wayward Isle');
    const mapas = mapasDeSesion({
      archivo: 'x',
      modificado_hace: 99_999,
      sesion: {
        inicio: '2026/12/19 00:00:00',
        fin: '2026/12/19 01:00:00',
        areas: [
          { hora: '2026/12/19 00:00:00', area: 'MapMausoleum', nivel: 69, semilla: 7 },
          { hora: '2026/12/19 00:10:00', area: 'HideoutShoreline', nivel: 65, semilla: 1 },
          { hora: '2026/12/19 00:12:00', area: 'MapMausoleum', nivel: 69, semilla: 7 },
          { hora: '2026/12/19 00:20:00', area: 'MapSavanna', nivel: 70, semilla: 9 },
        ],
        muertes: [{ hora: '2026/12/19 00:05:00', nombre: 'Yo' }],
      },
    });
    expect(mapas.map((m) => [m.nombre, m.segundos / 60, m.muertes])).toEqual([
      ['Mausoleum', 18, 1],
      ['Savanna', 40, 0],
    ]);
  });

  it('usa el nombre del juego e incluye logbooks, Hive y jefe de Ritual, pero no las zonas dentro de un mapa', async () => {
    const { mapasDeSesion, resumirSesion } = await import('./sesion');
    const zona = (min: string, area: string, nombre?: string) => ({ hora: `2026/12/19 00:${min}:00`, area, nivel: 80, semilla: 1, nombre });
    const estado = {
      archivo: 'x',
      modificado_hace: 99_999,
      sesion: {
        inicio: '2026/12/19 00:00:00',
        fin: '2026/12/19 01:00:00',
        areas: [
          zona('00', 'MapCavernCity', 'Sacred Reservoir'),
          zona('05', 'Abyss_Depths1', 'Abyssal Depths'),
          zona('10', 'MapCavernCity', ''),
          zona('20', 'ExpeditionLogBook_Reef', 'Bleached Shoals'),
          zona('30', 'RitualLeagueBoss', 'Crux of Nothingness'),
          zona('40', 'ChayulaLeague_Tower', 'Hive Fortress'),
          zona('50', 'MapMesa', ''),
        ],
        muertes: [],
      },
    };
    const nombres = ['Sacred Reservoir', 'Bleached Shoals', 'Crux of Nothingness', 'Hive Fortress', 'Mesa'];
    expect(mapasDeSesion(estado).map((m) => m.nombre)).toEqual(nombres);
    expect(resumirSesion(estado)!.mapas).toBe(nombres.length);
  });
});

describe('ajustarBase', () => {
  const base = { inicio: '2026/12/19 00:00:00', liga: 'L', total: 100, fecha: '2026-12-19T00:05:00.000Z' };
  const inicio = Date.parse('2026-12-19T00:00:00.000Z');
  const antes = (valor: number, hora: string) => ({ valor, fecha: `2026-12-${hora}:00.000Z` });

  it('lo leído por primera vez en la sesión no es beneficio', () => {
    expect(ajustarBase(base, [{ valor: 40 }], inicio).total).toBe(140);
    expect(ajustarBase(base, [{ antes: antes(30, '18T20:00'), valor: 40 }], inicio).total).toBe(110);
  });

  it('lo que cambia entre dos lecturas de la sesión sí lo es', () => {
    expect(ajustarBase(base, [{ antes: antes(30, '19T00:10'), valor: 40 }], inicio)).toBe(base);
  });

  it('corregir un hueco o quitar una pestaña no cambia el beneficio', () => {
    expect(ajustarBase(base, [{ antes: antes(30, '19T00:10'), valor: 0, ajeno: true }], inicio).total).toBe(70);
  });
});

describe('siguienteBase', () => {
  const inicio = '2026/12/19 10:00:00';
  const fechaLocal = (h: number, m: number) => new Date(2026, 11, 19, h, m, 0).toISOString();

  it('ignora lecturas anteriores al inicio de la sesión sin marcarlas como procesadas', () => {
    const r = siguienteBase(null, {
      inicio,
      liga: 'L',
      total: 100,
      fecha: fechaLocal(9, 55),
      cambios: [{ valor: 100 }],
    });
    expect(r).toEqual({ base: null, procesada: false });
  });

  it('marca como procesada la primera lectura y evita reaplicar cambios en refrescos posteriores', () => {
    const cambios = [{ valor: 20 }];
    const r1 = siguienteBase(null, { inicio, liga: 'L', total: 100, fecha: fechaLocal(10, 5), cambios });
    expect(r1.procesada).toBe(true);
    expect(r1.base?.total).toBe(100);

    // En un refresco posterior ya sin cambios pendientes, la base no se mueve.
    const r2 = siguienteBase(r1.base, { inicio, liga: 'L', total: 100, fecha: fechaLocal(10, 5) });
    expect(r2.procesada).toBe(true);
    expect(r2.base).toBe(r1.base);
  });

  it('ajusta la base una sola vez cuando entra una pestaña nueva en una lectura posterior', () => {
    const base = { inicio, liga: 'L', total: 100, fecha: fechaLocal(10, 5) };
    const r1 = siguienteBase(base, { inicio, liga: 'L', total: 115, fecha: fechaLocal(10, 20), cambios: [{ valor: 15 }] });
    expect(r1.procesada).toBe(true);
    expect(r1.base?.total).toBe(115);

    const r2 = siguienteBase(r1.base, { inicio, liga: 'L', total: 115, fecha: fechaLocal(10, 20) });
    expect(r2.base?.total).toBe(115);
  });
});

describe('mapasMedidos', () => {
  it('deja fuera los mapas anteriores a la primera lectura y los posteriores a la última', () => {
    const base = { inicio: '', liga: '', total: 0, fecha: '2026-12-23T10:00:00.000Z' };
    const mapas = ['09:30', '10:05', '10:20', '10:45'].map((h) => ({ inicioMs: Date.parse(`2026-12-23T${h}:00.000Z`) }));
    expect(mapasMedidos(mapas, base, Date.parse('2026-12-23T10:30:00.000Z'))).toEqual(mapas.slice(1, 3));
  });
});

describe('minutosSegundos', () => {
  it('redondea antes de separar minutos y segundos', () => {
    expect(minutosSegundos(258)).toBe('4m 18s');
    expect(minutosSegundos(59.6)).toBe('1m 00s');
    expect(minutosSegundos(0)).toBe('0m 00s');
  });
});
