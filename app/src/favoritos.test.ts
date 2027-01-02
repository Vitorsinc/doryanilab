import { describe, expect, it, vi } from 'vitest';
import { evaluarFavorito, type EstadoFavorito, leerFavoritos, parsearObjetivo, ponerFavorito, quitarFavorito, revisarAvisados, tocaRenovar, vigilaFavoritos } from './favoritos';
import { Ninja } from './ninja';

describe('favoritos', () => {
  it('entiende el precio objetivo', () => {
    expect(parsearObjetivo('0,6 div')).toEqual({ cantidad: 0.6, divisa: 'divine' });
    expect(parsearObjetivo('25 ex')).toEqual({ cantidad: 25, divisa: 'exalted' });
    expect(parsearObjetivo('3')).toEqual({ cantidad: 3, divisa: 'divine' });
    expect(parsearObjetivo('abc')).toBeUndefined();
  });

  it('marca alcanzado cuando el precio está en el objetivo o por debajo (y al revés si sube)', () => {
    const ninja = new Ninja(async () => { throw new Error('sin red'); }, 'Liga');
    ninja.divisas.tasas.set('exalted', 100);
    ninja.indexarUnicos('UniqueRings', { lines: [{ name: 'Anillo', baseType: 'X', primaryValue: 0.5, listingCount: 20 }] });
    expect(evaluarFavorito({ nombre: 'Anillo', cantidad: 60, divisa: 'exalted' }, ninja).alcanzado).toBe(true);
    expect(evaluarFavorito({ nombre: 'Anillo', cantidad: 40, divisa: 'exalted' }, ninja).alcanzado).toBe(false);
    const subeOk = evaluarFavorito({ nombre: 'Anillo', cantidad: 40, divisa: 'exalted', direccion: 'sube' }, ninja);
    expect(subeOk.alcanzado).toBe(true);
    const subePend = evaluarFavorito({ nombre: 'Anillo', cantidad: 60, divisa: 'exalted', direccion: 'sube' }, ninja);
    expect(subePend.alcanzado).toBe(false);
    expect(subePend.distanciaPct).toBeCloseTo(20, 5);
    expect(evaluarFavorito({ nombre: 'No existe', cantidad: 1, divisa: 'divine' }, ninja).actual).toBeUndefined();
  });

  it('sin precio objetivo solo sigue el item: tiene precio actual y nunca alerta', () => {
    const ninja = new Ninja(async () => { throw new Error('sin red'); }, 'Liga');
    ninja.indexarUnicos('UniqueRings', { lines: [{ name: 'Anillo', baseType: 'X', primaryValue: 0.5, listingCount: 20 }] });
    const est = evaluarFavorito({ nombre: 'Anillo' }, ninja);
    expect(est.actual).toBe(0.5);
    expect(est.objetivo).toBeUndefined();
    expect(est.alcanzado).toBe(false);
  });

  it('lee favoritos con y sin objetivo y descarta los incompletos', () => {
    const guardado = JSON.stringify([{ nombre: 'A' }, { nombre: 'B', cantidad: 1, divisa: 'divine' }, { nombre: 'C', cantidad: 1 }]);
    expect(leerFavoritos({ getItem: () => guardado }).map((f) => f.nombre)).toEqual(['A', 'B']);
  });

  it('añade al principio, cambia el objetivo sin duplicar ni mover, y quita', () => {
    const datos = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => datos.set(k, v) });
    ponerFavorito({ nombre: 'A' });
    ponerFavorito({ nombre: 'B' });
    ponerFavorito({ nombre: 'a', cantidad: 3, divisa: 'exalted' });
    expect(leerFavoritos()).toEqual([{ nombre: 'B' }, { nombre: 'a', cantidad: 3, divisa: 'exalted' }]);
    quitarFavorito('b');
    expect(leerFavoritos().map((f) => f.nombre)).toEqual(['a']);
    for (let i = 0; i < 49; i++) expect(ponerFavorito({ nombre: `x${i}` })).toBe(true);
    expect(ponerFavorito({ nombre: 'no cabe' })).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe('avisos de favoritos', () => {
  const estado = (nombre: string, cantidad: number, actual: number | undefined): EstadoFavorito => ({
    favorito: { nombre, cantidad, divisa: 'divine' },
    objetivo: cantidad,
    ...(actual === undefined ? {} : { actual }),
    alcanzado: actual !== undefined && actual <= cantidad,
  });
  /** Encadena revisiones: cada una parte de lo que guardó la anterior. */
  const memoria = () => {
    let guardado: string | null = null;
    return (estados: EstadoFavorito[], liga = 'Liga') => {
      const r = revisarAvisados(guardado, liga, estados);
      guardado = r.guardar;
      return r.nuevos.map((e) => e.favorito.nombre);
    };
  };

  it('avisa una vez y solo vuelve tras salir del objetivo', () => {
    const revisar = memoria();
    expect(revisar([estado('A', 10, 8), estado('B', 10, 12)])).toEqual(['A']);
    expect(revisar([estado('A', 10, 7), estado('B', 10, 9)])).toEqual(['B']);
    expect(revisar([estado('A', 10, 11), estado('B', 10, 9)])).toEqual([]);
    expect(revisar([estado('A', 10, 9), estado('B', 10, 9)])).toEqual(['A']);
  });

  it('un precio desconocido no rearma, y cambiar el objetivo o quitar el favorito sí', () => {
    const revisar = memoria();
    revisar([estado('A', 10, 8)]);
    expect(revisar([estado('A', 10, undefined)])).toEqual([]);
    expect(revisar([estado('A', 10, 8)])).toEqual([]);
    expect(revisar([estado('A', 9, 8)])).toEqual(['A']);
    revisar([]);
    expect(revisar([estado('A', 9, 8)])).toEqual(['A']);
  });

  it('cada liga lleva su cuenta', () => {
    const revisar = memoria();
    expect(revisar([estado('A', 10, 8)], 'Liga')).toEqual(['A']);
    expect(revisar([estado('A', 10, 20)], 'Standard')).toEqual([]);
    expect(revisar([estado('A', 10, 8)], 'Liga')).toEqual([]);
    expect(revisar([estado('A', 10, 8)], 'Standard')).toEqual(['A']);
  });

  it('dice cuáles siguen en su objetivo', () => {
    const r = revisarAvisados(null, 'Liga', [estado('A', 10, 8), estado('B', 10, 12)]);
    expect(r.vigentes).toEqual(['A']);
  });

  it('empieza de cero si lo guardado está corrupto', () => {
    for (const roto of ['{', '[1]', '"x"', 'null', '{"Liga":5}', '{"Liga":null}']) {
      expect(revisarAvisados(roto, 'Liga', [estado('A', 10, 8)]).nuevos).toHaveLength(1);
    }
  });
});

describe('precios con la ventana oculta', () => {
  it('solo para favoritos vigilados y una vez por hora', () => {
    const hora = 60 * 60_000;
    expect(tocaRenovar(false, 0, false)).toBe(true);
    expect(tocaRenovar(true, hora, true)).toBe(true);
    expect(tocaRenovar(true, hora - 1, true)).toBe(false);
    expect(tocaRenovar(true, hora * 5, false)).toBe(false);
  });

  it('vigila si hay algún objetivo y el aviso está encendido', () => {
    const con = (favoritos: unknown, aviso: string | null = null) => ({
      getItem: (k: string) => (k === 'onmypath.favoritos' ? JSON.stringify(favoritos) : aviso),
    });
    const objetivo = { nombre: 'A', cantidad: 1, divisa: 'divine' };
    expect(vigilaFavoritos(con([objetivo]))).toBe(true);
    expect(vigilaFavoritos(con([objetivo], '0'))).toBe(false);
    expect(vigilaFavoritos(con([{ nombre: 'A' }]))).toBe(false);
    expect(vigilaFavoritos(con([]))).toBe(false);
  });
});
