import { beforeEach, describe, expect, it } from 'vitest';
import { type BusquedaPreparada, buscarPrecio, consultaParecidos, compararOfertas, guardarAcierto, leerAcierto, medirAcierto } from './comparar-ofertas';
import type { ModPob } from './crafteo';
import { parsearItem } from './item';
import { Divisas } from './ninja';
import { puntosDeItem } from './pesos';
import type { Oferta } from './trade';

const pool = [
  '+(10-150) to maximum Life', '+(5-45)% to Fire Resistance', '+(5-45)% to Cold Resistance', '(5-30)% increased Rarity of Items found',
  '(10-100)% increased Energy Shield',
].map((linea) => ({ peso: 1, lineas: [linea] }) as unknown as ModPob);
const anillo = (...mods: string[]) => `Rarity: Rare\nGrim Turn\nRuby Ring\n--------\nItem Level: 80\n--------\n${mods.join('\n')}`;
const mio = parsearItem(`Item Class: Rings\n${anillo('+100 to maximum Life', '+30% to Fire Resistance', '20% increased Rarity of Items found')}`)!;
const oferta = (...mods: string[]): Oferta => ({ cantidad: 1, divisa: 'divine', textoJuego: anillo(...mods) });
const comparar = (...mods: string[]) => compararOfertas(mio, pool, [oferta(...mods)])[0];

describe('compararOfertas', () => {
  it('un item igual no tiene diferencia y se parece al 100 %', () => {
    expect(comparar('+100 to maximum Life', '+30% to Fire Resistance', '20% increased Rarity of Items found'))
      .toMatchObject({ diferencia: 0, similitud: 100 });
  });

  it('con mejores rolls sale por encima y con un mod menos, por debajo', () => {
    expect(comparar('+140 to maximum Life', '+30% to Fire Resistance', '20% increased Rarity of Items found').diferencia).toBeGreaterThan(0.5);
    const peor = comparar('+100 to maximum Life', '+30% to Fire Resistance');
    expect(peor.diferencia).toBeLessThan(-2);
    expect(peor.similitud).toBeLessThan(80);
  });

  it('cuenta también los mods que tú no tienes', () => {
    expect(comparar('+100 to maximum Life', '+30% to Fire Resistance', '20% increased Rarity of Items found', '+40% to Cold Resistance').diferencia).toBeGreaterThan(2);
  });

  it('una resistencia elemental vale por otra', () => {
    expect(comparar('+100 to maximum Life', '+30% to Cold Resistance', '20% increased Rarity of Items found')).toMatchObject({ diferencia: 0, similitud: 100 });
  });

  it('en una armadura compara la defensa total, no el mod que la sube', () => {
    const casco = (es: number, mod: string) => `Rarity: Rare\nGrim Crown\nHood\n--------\nEnergy Shield: ${es}\n--------\nItem Level: 80\n--------\n+100 to maximum Life\n${mod}`;
    const it1 = parsearItem(`Item Class: Helmets\n${casco(200, '80% increased Energy Shield')}`)!;
    const con = (es: number, mod: string) => compararOfertas(it1, pool, [{ cantidad: 1, divisa: 'divine', textoJuego: casco(es, mod) }])[0].diferencia!;
    expect(con(200, '60% increased Energy Shield')).toBe(0);
    expect(con(300, '80% increased Energy Shield')).toBeGreaterThan(0);
  });

  it('a una oferta sin tu mejor mod se le resta más de lo que ese mod vale', () => {
    // Life es tu mejor mod: sin él se resta más que los puntos que vale.
    const sinVida = comparar('+30% to Fire Resistance', '20% increased Rarity of Items found').similitud!;
    const vida = puntosDeItem(mio, pool).mods.get('# to maximum life')!;
    const total = [...puntosDeItem(mio, pool).mods.values()].reduce((a, b) => a + b, 0);
    expect(sinVida).toBeLessThan(Math.round((100 * (total - vida)) / total) - 10);
    expect(sinVida).toBeGreaterThanOrEqual(0);
  });

  it('sin datos de la base, sin texto o en un único no toca las ofertas', () => {
    const o = oferta('+100 to maximum Life');
    expect(compararOfertas(mio, undefined, [o])[0]).toEqual(o);
    expect(compararOfertas({ ...mio, rareza: 'Unique' }, pool, [o])[0]).toEqual(o);
    expect(compararOfertas(mio, pool, [{ cantidad: 1, divisa: 'divine' }])[0]).toEqual({ cantidad: 1, divisa: 'divine' });
  });
});

describe('consultaParecidos', () => {
  const con = (ids: string[], disabled: string[] = []) => ({
    query: { stats: [{ type: 'and', filters: [...ids.map((id) => ({ id, value: { min: 1 }, disabled: false })), ...disabled.map((id) => ({ id, disabled: true }))] }] }, sort: { price: 'asc' },
  });

  it('con tres mods o más deja que falte uno', () => {
    expect(consultaParecidos(con(['a', 'b', 'c'], ['z'])).query.stats).toEqual([
      { type: 'and', filters: [{ id: 'z', disabled: true }] },
      { type: 'count', value: { min: 2 }, filters: con(['a', 'b', 'c']).query.stats[0].filters },
    ]);
  });

  it('con dos mods los pide los dos', () => {
    expect(consultaParecidos(con(['a', 'b']))).toEqual(con(['a', 'b']));
  });
});

describe('acierto', () => {
  const almacen = new Map<string, string>();
  const st = { getItem: (k: string) => almacen.get(k) ?? null, setItem: (k: string, v: string) => void almacen.set(k, v) };
  beforeEach(() => almacen.clear());
  const divisas = new Divisas();
  divisas.tasas = new Map([['divine', 1]]);
  /** Precio que sigue de verdad a la diferencia: ×1,3 por punto. */
  const mercado = [-3, -2, -1, 0, 1, 2, 3, 4].map((d, i): Oferta => ({ cantidad: 1.3 ** d, divisa: 'divine', vendedor: `v${i}`, diferencia: d, similitud: 80 }));

  it('calcula cada anuncio con los demás y falla menos que sin corregir', () => {
    const { calculado, simple } = medirAcierto(mercado, divisas)!;
    expect(calculado).toHaveLength(8);
    const suma = (l: number[]) => l.reduce((a, b) => a + b, 0);
    expect(suma(calculado)).toBeLessThan(suma(simple) / 3);
  });

  it('con pocas ofertas no mide', () => {
    expect(medirAcierto(mercado.slice(0, 5), divisas)).toBeUndefined();
  });

  it('guarda las últimas y da cuánto se desvía la mitad', () => {
    expect(leerAcierto(st)).toBeUndefined();
    guardarAcierto({ calculado: Array(50).fill(Math.log(1.5)), simple: Array(50).fill(Math.log(2)) }, st);
    expect(leerAcierto(st)).toMatchObject({ anuncios: 50 });
    expect(leerAcierto(st)!.calculado).toBeCloseTo(1.5);
    expect(leerAcierto(st)!.simple).toBeCloseTo(2);
    guardarAcierto({ calculado: Array(900).fill(0), simple: Array(900).fill(0) }, st);
    expect(leerAcierto(st)!.anuncios).toBe(500);
  });
});

describe('buscarPrecio con una búsqueda demasiado compleja', () => {
  const compleja = new Error('Trade (búsqueda): HTTP 400 · Query is too complex. Please reduce the amount of filters used. Logging in will increase this limit.');
  const preparada = (): BusquedaPreparada => {
    const c = { query: { stats: [{ type: 'count', value: { min: 3 }, filters: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] }] } };
    return { consulta: c, consultaWeb: structuredClone(c), modo: 'parecido' };
  };
  /** Un trade que solo admite la consulta si `vale` dice que sí; apunta cada intento. */
  const trade = (vale: (tipo: string, conSesion: boolean) => boolean) => {
    const intentos: Array<{ tipo: string; conSesion: boolean }> = [];
    return {
      intentos,
      async buscar(consulta: unknown, _cuantas?: unknown, _web?: unknown, conSesion = false) {
        const tipo = (consulta as BusquedaPreparada['consulta'] & { query: { stats: Array<{ type: string }> } }).query.stats[0].type;
        intentos.push({ tipo, conSesion });
        if (!vale(tipo, conSesion)) throw compleja;
        return { total: 0, ofertas: [], enlace: '' };
      },
    };
  };

  it('sin rechazo no usa la sesión ni pregunta por ella', async () => {
    const t = trade(() => true);
    let preguntas = 0;
    await buscarPrecio(t, mio, preparada(), pool, async () => { preguntas++; return true; });
    expect(t.intentos).toEqual([{ tipo: 'count', conSesion: false }]);
    expect(preguntas).toBe(0);
  });

  it('con POESESSID guardado repite la misma búsqueda con la sesión', async () => {
    const t = trade((_tipo, conSesion) => conSesion);
    await buscarPrecio(t, mio, preparada(), pool, async () => true);
    expect(t.intentos).toEqual([{ tipo: 'count', conSesion: false }, { tipo: 'count', conSesion: true }]);
  });

  it('si con la sesión sigue siendo compleja, exige todos los mods', async () => {
    const t = trade((tipo) => tipo === 'and');
    await buscarPrecio(t, mio, preparada(), pool, async () => true);
    expect(t.intentos).toEqual([{ tipo: 'count', conSesion: false }, { tipo: 'count', conSesion: true }, { tipo: 'and', conSesion: true }]);
  });

  it('sin sesión no repite la misma búsqueda', async () => {
    const t = trade((tipo) => tipo === 'and');
    await buscarPrecio(t, mio, preparada(), pool, async () => false);
    expect(t.intentos).toEqual([{ tipo: 'count', conSesion: false }, { tipo: 'and', conSesion: false }]);
  });

  it('en «Rápido» también prueba con la sesión', async () => {
    const t = trade((_tipo, conSesion) => conSesion);
    await buscarPrecio(t, mio, { ...preparada(), modo: 'rapido' }, pool, async () => true);
    expect(t.intentos.map((i) => i.conSesion)).toEqual([false, true]);
  });
});
