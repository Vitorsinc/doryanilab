import { describe, expect, it } from 'vitest';
import { Divisas } from './ninja';
import type { Peticion } from './red';
import {
  actualizarHistoricoLiga,
  type AlmacenamientoStash,
  cargarHistoricoStash,
  CLAVE_HISTORICO_STASH,
  consultaCuenta,
  deserializarHistoricoStash,
  type EntradaHistoricoStash,
  leerListados,
  LIMITE_HISTORICO_STASH,
  type ListadoStash,
  obtenerHistoricoLiga,
  registrarHistoricoLiga,
  serieHistoricoStash,
  valorar,
} from './stash';

function crearStorageMemoria(): AlmacenamientoStash & { datos: Map<string, string> } {
  const datos = new Map<string, string>();
  return {
    datos,
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => { datos.set(k, v); },
  };
}

function crearDivisasEjemplo(): Divisas {
  const d = new Divisas();
  d.primaria = 'divine';
  d.secundaria = 'exalted';
  d.tasas.set('divine', 1);
  d.tasas.set('exalted', 250);
  d.tasas.set('chaos', 20);
  return d;
}

describe('consultaCuenta', () => {
  it('genera el JSON esperado por /api/trade2/search/poe2/{liga} recortando espacios', () => {
    expect(consultaCuenta('  Vitor#1234  ')).toEqual({
      query: {
        status: { option: 'any' },
        filters: {
          trade_filters: {
            filters: {
              account: { input: 'Vitor#1234' },
            },
          },
        },
      },
      sort: { price: 'asc' },
    });
  });
});

describe('leerListados', () => {
  it('lee en lotes de 10 estrictamente en serie, reporta progreso y parsea pestaña, pila e icono', async () => {
    const ids = Array.from({ length: 12 }, (_, i) => `id${i + 1}`);
    const llamadas: Array<{ metodo: string; url: string }> = [];
    let enVuelo = 0;
    let maxParalelo = 0;

    const http: Peticion = async (metodo, url) => {
      enVuelo += 1;
      maxParalelo = Math.max(maxParalelo, enVuelo);
      llamadas.push({ metodo, url });
      await Promise.resolve();
      enVuelo -= 1;

      if (metodo === 'POST' && url.includes('/search/poe2/')) {
        return { estado: 200, cuerpo: { id: 'q-abc', result: ids, total: 12 }, cache: false };
      }

      if (url.includes('id1,id2')) {
        return {
          estado: 200,
          cuerpo: {
            result: [
              {
                listing: {
                  account: { name: 'Vitor#1234' },
                  price: { amount: 2, currency: 'divine', type: '~price' },
                  stash: { name: 'Venta — Raros', x: 1, y: 2 },
                  indexed: '2026-12-19T00:30:00Z',
                },
                item: {
                  name: 'Sol Band',
                  typeLine: 'Amethyst Ring',
                  baseType: 'Amethyst Ring',
                  icon: 'https://web.poecdn.com/gen/image/ring.png',
                  ilvl: 81,
                  frameType: 2,
                },
              },
              {
                listing: {
                  account: { name: 'Vitor#1234' },
                  price: { amount: 25, currency: 'exalted', type: '~b/o' },
                  stash: { name: 'Currency', x: 0, y: 0 },
                  indexed: '2026-12-19T00:40:00Z',
                },
                item: {
                  name: '',
                  typeLine: 'Chaos Orb',
                  baseType: 'Chaos Orb',
                  icon: 'https://web.poecdn.com/gen/image/chaos.png',
                  rarity: 'Currency',
                  frameType: 5,
                  stackSize: 10,
                },
              },
              // Listado sin precio: debe omitirse
              {
                listing: {
                  account: { name: 'Vitor#1234' },
                  stash: { name: 'Sin precio', x: 0, y: 0 },
                  indexed: '2026-12-19T00:45:00Z',
                },
                item: { name: 'Sin Precio', typeLine: 'Vaal Mitts', baseType: 'Vaal Mitts', frameType: 2 },
              },
            ],
          },
          cache: false,
        };
      }

      // Segundo lote (id11,id12)
      return {
        estado: 200,
        cuerpo: {
          result: [
            {
              listing: {
                account: { name: 'Vitor#1234' },
                price: { amount: 5, currency: 'chaos', type: '~price' },
                stash: { name: 'Únicos', x: 3, y: 4 },
                indexed: '2026-12-18T22:00:00Z',
              },
              item: {
                name: 'Ingenuity',
                typeLine: 'Utility Belt',
                baseType: 'Utility Belt',
                icon: 'https://web.poecdn.com/gen/image/belt.png',
                ilvl: 82,
                frameType: 3,
              },
            },
          ],
        },
        cache: false,
      };
    };

    const progresos: Array<[number, number]> = [];
    const res = await leerListados(http, 'Conquerors of Wraeclast', 'Vitor#1234', (l, t) => progresos.push([l, t]));

    expect(maxParalelo).toBe(1);
    expect(llamadas).toHaveLength(3);
    expect(llamadas[0].url).toBe('https://www.pathofexile.com/api/trade2/search/poe2/Conquerors%20of%20Wraeclast');
    expect(llamadas[1].url).toBe(`https://www.pathofexile.com/api/trade2/fetch/${ids.slice(0, 10).join(',')}?query=q-abc`);
    expect(llamadas[2].url).toBe('https://www.pathofexile.com/api/trade2/fetch/id11,id12?query=q-abc');
    expect(progresos).toEqual([[0, 12], [10, 12], [12, 12]]);
    expect(res.total).toBe(12);
    expect(res.leidos).toBe(12);
    expect(res.aviso).toBeUndefined();
    expect(res.items).toEqual([
      {
        pestaña: 'Venta — Raros',
        nombre: 'Sol Band',
        base: 'Amethyst Ring',
        icono: 'https://web.poecdn.com/gen/image/ring.png',
        cantidad: 1,
        precio: { cantidad: 2, divisa: 'divine' },
        indexado: '2026-12-19T00:30:00Z',
        rareza: 'rare',
        textoJuego: 'Rarity: Rare\nSol Band\nAmethyst Ring\n--------\nItem Level: 81',
      },
      {
        pestaña: 'Currency',
        nombre: 'Chaos Orb',
        base: 'Chaos Orb',
        icono: 'https://web.poecdn.com/gen/image/chaos.png',
        cantidad: 10,
        precio: { cantidad: 25, divisa: 'exalted' },
        indexado: '2026-12-19T00:40:00Z',
        rareza: 'currency',
      },
      {
        pestaña: 'Únicos',
        nombre: 'Ingenuity',
        base: 'Utility Belt',
        icono: 'https://web.poecdn.com/gen/image/belt.png',
        cantidad: 1,
        precio: { cantidad: 5, divisa: 'chaos' },
        indexado: '2026-12-18T22:00:00Z',
        rareza: 'unique',
        textoJuego: 'Rarity: Unique\nIngenuity\nUtility Belt\n--------\nItem Level: 82',
      },
    ]);
  });

  it('avisa cuando total > 100 de que solo se leen los 100 más baratos', async () => {
    const ids = Array.from({ length: 100 }, (_, i) => `k${i}`);
    let fetchs = 0;
    const http: Peticion = async (metodo) => {
      if (metodo === 'POST') return { estado: 200, cuerpo: { id: 'q100', result: ids, total: 147 }, cache: false };
      fetchs += 1;
      return { estado: 200, cuerpo: { result: [] }, cache: false };
    };

    const res = await leerListados(http, 'Standard', 'Jugador#0001');
    expect(fetchs).toBe(10);
    expect(res.total).toBe(147);
    expect(res.leidos).toBe(100);
    expect(res.aviso).toMatch(/100 más baratos/);
  });

  describe('con más de los que da una búsqueda', () => {
    const montar = (fallaDesc = false) => {
      const leidos: string[] = [];
      const http: Peticion = async (metodo, url, cuerpo) => {
        if (metodo === 'POST') {
          const desc = (cuerpo as { sort: { price: string } }).sort.price === 'desc';
          if (desc && fallaDesc) return { estado: 429, cuerpo: null, cache: false };
          return { estado: 200, cuerpo: desc ? { id: 'qd', result: ['c', 'z', 'y'], total: 9 } : { id: 'qa', result: ['a', 'b', 'c'], total: 9 }, cache: false };
        }
        leidos.push(url.split('/fetch/')[1]);
        return { estado: 200, cuerpo: { result: [] }, cache: false };
      };
      return { leidos, http };
    };

    it('lee también los más caros, sin repetir', async () => {
      const { leidos, http } = montar();
      const res = await leerListados(http, 'Standard', 'Jugador#0001');
      expect(leidos).toEqual(['a,b,c?query=qa', 'z,y?query=qd']);
      expect(res.leidos).toBe(5);
      expect(res.aviso).toMatch(/3 más baratos y los 2 más caros/);
    });

    it('si esa segunda búsqueda falla, vale con los baratos', async () => {
      const { leidos, http } = montar(true);
      const res = await leerListados(http, 'Standard', 'Jugador#0001');
      expect(leidos).toHaveLength(1);
      expect(res.aviso).toMatch(/solo se leen los 3 más baratos/);
    });
  });

  it('se detiene inmediatamente si un fetch devuelve HTTP 429 y muestra el mensaje', async () => {
    const ids = Array.from({ length: 25 }, (_, i) => `x${i}`);
    let llamadasFetch = 0;
    const http: Peticion = async (metodo) => {
      if (metodo === 'POST') return { estado: 200, cuerpo: { id: 'q429', result: ids, total: 25 }, cache: false };
      llamadasFetch += 1;
      if (llamadasFetch === 2) {
        return { estado: 429, cuerpo: { error: { message: 'Rate limit exceeded' } }, cache: false };
      }
      return { estado: 200, cuerpo: { result: [] }, cache: false };
    };

    await expect(leerListados(http, 'Standard', 'Jugador#0001')).rejects.toThrow(/429.*Rate limit exceeded/);
    expect(llamadasFetch).toBe(2);
  });

  it('devuelve lista vacía sin hacer fetch si la cuenta no tiene listados', async () => {
    let llamadas = 0;
    const http: Peticion = async () => {
      llamadas += 1;
      return { estado: 200, cuerpo: { id: 'q0', result: [], total: 0 }, cache: false };
    };

    const res = await leerListados(http, 'Standard', 'SinItems#9999');
    expect(llamadas).toBe(1);
    expect(res).toEqual({ total: 0, leidos: 0, items: [] });
  });
});

describe('valorar', () => {
  it('convierte precios con Divisas.aPrimaria, multiplica pilas y ordena pestañas por valor', () => {
    const divisas = crearDivisasEjemplo();
    const items: ListadoStash[] = [
      {
        pestaña: 'Dump',
        nombre: 'Anillo barato',
        base: 'Ruby Ring',
        cantidad: 1,
        precio: { cantidad: 50, divisa: 'exalted' }, // 0.2 div
        indexado: '2026-12-19T00:00:00Z',
      },
      {
        pestaña: 'Venta',
        nombre: 'Sol Band',
        base: 'Amethyst Ring',
        cantidad: 1,
        precio: { cantidad: 3, divisa: 'divine' }, // 3 div
        indexado: '2026-12-19T00:10:00Z',
      },
      {
        pestaña: 'Currency',
        nombre: 'Chaos Orb',
        base: 'Chaos Orb',
        cantidad: 10,
        precio: { cantidad: 25, divisa: 'exalted' }, // 0.1 * 10 = 1 div
        indexado: '2026-12-19T00:20:00Z',
      },
      {
        pestaña: 'Venta',
        nombre: 'Guantes raros',
        base: 'Vaal Mitts',
        cantidad: 1,
        precio: { cantidad: 10, divisa: 'chaos' }, // 0.5 div
        indexado: '2026-12-19T00:30:00Z',
      },
      {
        pestaña: 'Dump',
        nombre: 'Objeto divisa rara',
        base: 'Heavy Belt',
        cantidad: 1,
        precio: { cantidad: 5, divisa: 'divisa-desconocida' }, // sin valorar
        indexado: '2026-12-19T00:35:00Z',
      },
    ];

    const res = valorar(items, divisas);
    expect(res.divisaPrimaria).toBe('divine');
    expect(res.total).toBeCloseTo(4.7);
    expect(res.sinValorar).toBe(1);
    expect(res.pestañas.map((p) => p.nombre)).toEqual(['Venta', 'Currency', 'Dump']);
    expect(res.pestañas[0].valor).toBeCloseTo(3.5);
    expect(res.pestañas[0].items.map((i) => i.nombre)).toEqual(['Sol Band', 'Guantes raros']);
    expect(res.pestañas[1].valor).toBeCloseTo(1.0);
    expect(res.pestañas[2].valor).toBeCloseTo(0.2);
    expect(res.pestañas[2].sinValorar).toBe(1);
    // No muta los objetos originales
    expect(items[0].valorPrimaria).toBeUndefined();
  });
});

describe('histórico de stash en localStorage', () => {
  it('sustituye el valor del mismo día y conserva días distintos por liga', () => {
    const storage = crearStorageMemoria();

    registrarHistoricoLiga('Conquerors of Wraeclast', 10.5, '2026-12-17T10:00:00.000Z', storage);
    registrarHistoricoLiga('Conquerors of Wraeclast', 12.2, '2026-12-18T09:00:00.000Z', storage);
    registrarHistoricoLiga('Conquerors of Wraeclast', 15.8, '2026-12-18T21:30:00.000Z', storage);
    registrarHistoricoLiga('Standard', 42, '2026-12-18T12:00:00.000Z', storage);

    expect(storage.datos.has(CLAVE_HISTORICO_STASH)).toBe(true);
    expect(CLAVE_HISTORICO_STASH).toBe('onmypath.stash.historico');

    const liga = obtenerHistoricoLiga('Conquerors of Wraeclast', storage);
    expect(liga).toEqual([
      { fecha: '2026-12-17T10:00:00.000Z', total: 10.5 },
      { fecha: '2026-12-18T21:30:00.000Z', total: 15.8 },
    ]);
    expect(obtenerHistoricoLiga('Standard', storage)).toEqual([
      { fecha: '2026-12-18T12:00:00.000Z', total: 42 },
    ]);
    expect(Object.keys(cargarHistoricoStash(storage))).toEqual(['Conquerors of Wraeclast', 'Standard']);
  });

  it('limita el histórico a 365 entradas por liga descartando las más antiguas', () => {
    // El día es el del reloj del PC, no el de UTC: a las 23:30 y a las 0:30 son dos días.
    const noche = new Date(2026, 11, 18, 23, 30).toISOString();
    const madrugada = new Date(2026, 11, 19, 0, 30).toISOString();
    const tarde = new Date(2026, 11, 19, 18, 0).toISOString();
    const dias = [noche, madrugada, tarde].reduce<EntradaHistoricoStash[]>((l, f, i) => actualizarHistoricoLiga(l, i + 1, f), []);
    expect(dias).toEqual([{ fecha: noche, total: 1 }, { fecha: tarde, total: 3 }]);

    let lista: EntradaHistoricoStash[] = [];
    const base = Date.UTC(2025, 0, 1, 12, 0, 0);
    for (let i = 0; i < 380; i++) {
      const fecha = new Date(base + i * 86_400_000).toISOString();
      lista = actualizarHistoricoLiga(lista, i + 1, fecha);
    }
    expect(LIMITE_HISTORICO_STASH).toBe(365);
    expect(lista).toHaveLength(365);
    expect(lista[0].total).toBe(16);
    expect(lista[364].total).toBe(380);
  });

  it('tolera JSON corrupto y genera Serie compatible con grafico.ts', () => {
    expect(deserializarHistoricoStash(null)).toEqual({});
    expect(deserializarHistoricoStash('{roto')).toEqual({});
    expect(deserializarHistoricoStash('[]')).toEqual({});

    expect(serieHistoricoStash([])).toBeUndefined();
    expect(serieHistoricoStash([{ fecha: '2026-12-19T00:00:00Z', total: 12 }])).toEqual({
      datos: [12],
      cambio: 0,
    });
    expect(
      serieHistoricoStash([
        { fecha: '2026-12-17T00:00:00Z', total: 10 },
        { fecha: '2026-12-18T00:00:00Z', total: 12 },
        { fecha: '2026-12-19T00:00:00Z', total: 15 },
      ]),
    ).toEqual({
      datos: [10, 12, 15],
      cambio: 50,
    });
  });
});
