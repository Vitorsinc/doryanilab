import { describe, expect, it } from 'vitest';
import { Divisas, type PrecioNinja } from './ninja';
import type { AlmacenamientoStash, ListadoStash } from './stash';
import {
  analizarTienda, type Anuncio, CLAVE_TASACIONES, claveAnuncio, guardarTasacion, leerTasaciones, ofertasAjenas, pendientesCaros, precioRedondo,
  type Tasacion,
} from './tienda';

const AHORA = Date.parse('2026-12-24T20:00:00Z');
const haceDias = (n: number) => new Date(AHORA - n * 86_400_000).toISOString();

const divisas = new Divisas();
divisas.tasas = new Map([['divine', 1], ['exalted', 250], ['chaos', 20]]);

const precio = (p: Partial<PrecioNinja>): PrecioNinja => ({ nombre: 'x', tipo: 't', valor: 1, enlace: 'https://poe.ninja/x', ...p });
function ninja(exchange: Record<string, PrecioNinja> = {}, unicos: Record<string, PrecioNinja[]> = {}) {
  return { divisas, buscarExchange: (n: string) => exchange[n], buscarUnico: (n: string) => unicos[n] ?? [] };
}
const listado = (p: Partial<ListadoStash> = {}): ListadoStash => ({
  pestaña: 'Venta', nombre: 'Gale Band', base: 'Sapphire Ring', cantidad: 1, precio: { cantidad: 10, divisa: 'divine' },
  indexado: haceDias(3), rareza: 'rare', textoJuego: 'Rarity: Rare\nGale Band', ...p,
});
const tasacion = (p: Partial<Tasacion> = {}): Tasacion => ({ estimado: 10, confianza: 'alta', vendedores: 9, apartados: 0, enlace: 'w', fecha: haceDias(0), ...p });
const uno = (item: ListadoStash, n = ninja(), t?: Tasacion): Anuncio => analizarTienda([item], n, t ? { [claveAnuncio(item)]: t } : {}, AHORA)[0];
const consejoRaro = (cantidad: number, estimado: number, divisa = 'divine') => uno(listado({ precio: { cantidad, divisa } }), ninja(), tasacion({ estimado })).consejo;

describe('claveAnuncio', () => {
  it('no depende del precio ni de la pestaña, y sí del item', () => {
    expect(claveAnuncio(listado({ precio: { cantidad: 1, divisa: 'chaos' }, pestaña: 'Otra' }))).toBe(claveAnuncio(listado()));
    expect(claveAnuncio(listado({ textoJuego: 'otro' }))).not.toBe(claveAnuncio(listado()));
  });
});

describe('ofertasAjenas', () => {
  it('quita las tuyas sin mirar mayúsculas; sin cuenta no quita nada', () => {
    const ofertas = [{ cantidad: 1, divisa: 'divine', vendedor: 'yo#1234' }, { cantidad: 2, divisa: 'divine', vendedor: 'Otro#1' }, { cantidad: 3, divisa: 'divine' }];
    expect(ofertasAjenas(ofertas, ' Yo#1234 ').map((o) => o.cantidad)).toEqual([2, 3]);
    expect(ofertasAjenas(ofertas, '')).toHaveLength(3);
  });
});

describe('precioRedondo', () => {
  it.each([
    [12.3, 'divine', 12, 'divine'],
    [1.4, 'divine', 350, 'exalted'],
    [0.02, 'divine', 5, 'exalted'],
    [2, 'chaos', 40, 'chaos'],
    [123, 'divine', 125, 'divine'],
    [0.0001, 'exalted', 1, 'exalted'],
    [3, 'desconocida', 3, 'divine'],
  ])('%d div en %s → %d %s', (valor, moneda, cantidad, divisa) => {
    expect(precioRedondo(valor, moneda, divisas)).toEqual({ cantidad, divisa });
  });
});

describe('analizarTienda', () => {
  it('raro: pide tasarlo, o volver a leer si viene de una lectura antigua', () => {
    expect(uno(listado()).consejo).toEqual({ tipo: 'tasar' });
    expect(uno(listado({ textoJuego: undefined })).consejo).toEqual({ tipo: 'releer' });
  });

  it('currency que poe.ninja no tiene: volver a leer no serviría de nada', () => {
    expect(uno(listado({ rareza: 'currency', textoJuego: undefined })).consejo).toEqual({ tipo: 'sin-datos' });
  });

  it('raro tasado: baja, sube o bien, con un precio que se puede poner', () => {
    expect(consejoRaro(20, 12.3)).toEqual({ tipo: 'baja', a: { cantidad: 12, divisa: 'divine' } });
    expect(consejoRaro(5, 12.3)).toEqual({ tipo: 'sube', a: { cantidad: 12, divisa: 'divine' } });
    expect(consejoRaro(11, 10)).toEqual({ tipo: 'bien' });
    expect(consejoRaro(9, 10)).toEqual({ tipo: 'bien' });
  });

  it('si al redondear se queda igual o se pasa al otro lado, está bien', () => {
    expect(consejoRaro(1, 0.003, 'exalted')).toEqual({ tipo: 'bien' });
  });

  it('con pocas ofertas o ninguna, o sin conocer tu divisa, no aconseja', () => {
    expect(uno(listado(), ninja(), tasacion({ confianza: 'baja', estimado: 1 })).consejo).toEqual({ tipo: 'sin-datos' });
    expect(uno(listado(), ninja(), tasacion({ estimado: undefined, vendedores: 0 })).consejo).toEqual({ tipo: 'sin-datos' });
    expect(uno(listado({ precio: { cantidad: 1, divisa: 'rara' } }), ninja(), tasacion()).consejo).toEqual({ tipo: 'sin-datos' });
  });

  it('si todo lo que hay es mejor y más barato, aconseja bajar aunque el precio exacto no se sepa', () => {
    const tope = (estimado: number) => uno(listado(), ninja(), tasacion({ confianza: 'baja', estimado, todas: 'mejores' })).consejo.tipo;
    const tuyo = uno(listado(), ninja()).tuyo!;
    expect(tope(tuyo / 2)).toBe('baja');
    expect(tope(tuyo * 2)).toBe('sin-datos');
  });

  it('único: precio de poe.ninja de la variante con su misma corrupción', () => {
    const n = ninja({}, { Ingenuity: [precio({ valor: 10, ofertas: 50 }), precio({ valor: 4, ofertas: 20, variante: 'corrupto' })] });
    const unico = { nombre: 'Ingenuity', base: 'Utility Belt', rareza: 'unique' as const };
    expect(uno(listado({ ...unico, textoJuego: 'Ingenuity' }), n)).toMatchObject({ fuente: 'unico', mercado: 10, consejo: { tipo: 'bien' } });
    expect(uno(listado({ ...unico, textoJuego: 'Ingenuity\n--------\nCorrupted' }), n)).toMatchObject({ mercado: 4, consejo: { tipo: 'baja', a: { cantidad: 4, divisa: 'divine' } } });
  });

  it('único con menos de 5 ofertas en poe.ninja: enseña el precio pero no aconseja; si no está, se tasa', () => {
    const it0 = listado({ rareza: 'unique', nombre: 'Raro' });
    expect(uno(it0, ninja({}, { Raro: [precio({ valor: 1, ofertas: 4 })] }))).toMatchObject({ mercado: 1, consejo: { tipo: 'sin-datos' } });
    expect(uno(it0)).toMatchObject({ fuente: 'trade', consejo: { tipo: 'tasar' } });
  });

  it('único tasado: manda lo que piden por sus rolls, con el margen del trade', () => {
    const it0 = listado({ rareza: 'unique', nombre: 'Ingenuity', textoJuego: 'Ingenuity' });
    const n = ninja({}, { Ingenuity: [precio({ valor: 10, ofertas: 50 })] });
    expect(uno(it0, n, tasacion({ estimado: 20, rolls: true }))).toMatchObject({ fuente: 'unico', mercado: 20, consejo: { tipo: 'sube', a: { cantidad: 20, divisa: 'divine' } } });
    // 25 % por debajo: dentro del margen de la media, pero no del de la tasación.
    expect(uno(it0, n, tasacion({ estimado: 12.5 })).consejo.tipo).toBe('sube');
    expect(uno(it0, n, tasacion({ estimado: 20, confianza: 'baja' }))).toMatchObject({ mercado: 20, consejo: { tipo: 'sin-datos' } });
    expect(uno(it0, n, tasacion({ estimado: undefined, confianza: 'baja', vendedores: 0 }))).toMatchObject({ mercado: 10, consejo: { tipo: 'sin-datos' } });
    // Aunque poe.ninja tenga pocas ofertas, la tasación basta para aconsejar.
    expect(uno(it0, ninja({}, { Ingenuity: [precio({ valor: 10, ofertas: 2 })] }), tasacion({ estimado: 10 })).consejo).toEqual({ tipo: 'bien' });
    expect(pendientesCaros([uno(it0, n)], 10, AHORA)).toEqual([]);
  });

  it('pila: solo aconseja si vale tanto por unidad como por la pila entera', () => {
    const n = ninja({ 'Chaos Orb': precio({ valor: 0.05 }) });
    const pila = (cantidad: number) => uno(listado({ rareza: 'currency', nombre: 'Chaos Orb', base: 'Chaos Orb', textoJuego: undefined, cantidad: 10, precio: { cantidad, divisa: 'exalted' } }), n);
    expect(pila(250).consejo).toEqual({ tipo: 'baja', a: { cantidad: 125, divisa: 'exalted' } }); // la pila entera vale 125 ex
    expect(pila(5).consejo).toEqual({ tipo: 'sube', a: { cantidad: 13, divisa: 'exalted' } }); // una sola vale 12,5 ex
    expect(pila(60).consejo).toEqual({ tipo: 'pila' });
    expect(pila(60)).toMatchObject({ fuente: 'exchange', mercado: 0.05 });
  });

  it('único sin tasar: no aconseja contra la media si sus rolls lo contradicen', () => {
    const n = ninja({}, { Ingenuity: [precio({ valor: 10, ofertas: 50, mods: { efectos: ['+(40-60) to maximum Life'], posibles: [], propiedades: [], requisitos: '', implicitos: [] } })] });
    const consejo = (vida: number, cantidad: number) => uno(listado({
      rareza: 'unique', nombre: 'Ingenuity', base: 'Utility Belt', precio: { cantidad, divisa: 'divine' },
      textoJuego: `Rarity: Unique\nIngenuity\nUtility Belt\n--------\nItem Level: 80\n--------\n+${vida} to maximum Life`,
    }), n).consejo.tipo;
    expect(consejo(59, 30)).toBe('tasar'); // buen roll y caro: la media no dice que bajes
    expect(consejo(41, 30)).toBe('baja');
    expect(consejo(41, 2)).toBe('tasar'); // mal roll y barato: la media no dice que subas
    expect(consejo(59, 2)).toBe('sube');
    expect(consejo(59, 10)).toBe('bien');
  });

  it('cuenta los días enteros, sin negativos ni fechas rotas', () => {
    expect(uno(listado({ indexado: haceDias(3.9) })).dias).toBe(3);
    expect(uno(listado({ indexado: haceDias(-1) })).dias).toBe(0);
    expect(uno(listado({ indexado: '' })).dias).toBeUndefined();
  });
});

describe('pendientesCaros', () => {
  it('los raros sin tasar en el último día, del más caro al más barato y sin repetir', () => {
    const it = (nombre: string, cantidad: number, p: Partial<ListadoStash> = {}) => listado({ nombre, textoJuego: nombre, precio: { cantidad, divisa: 'divine' }, ...p });
    const items = [it('a', 1), it('b', 5), it('b', 5), it('c', 9), it('d', 7), it('e', 99, { rareza: 'magic' }), it('f', 99, { textoJuego: undefined })];
    const t = { [claveAnuncio(items[3])]: tasacion(), [claveAnuncio(items[4])]: tasacion({ fecha: haceDias(2) }) };
    const lista = analizarTienda(items, ninja(), t, AHORA);
    expect(pendientesCaros(lista, 10, AHORA).map((a) => a.item.nombre)).toEqual(['d', 'b', 'a']);
    expect(pendientesCaros(lista, 1, AHORA)).toHaveLength(1);
  });
});

describe('tasaciones guardadas', () => {
  const memoria = (inicial?: string): AlmacenamientoStash => {
    let v = inicial ?? null;
    return { getItem: (k) => (k === CLAVE_TASACIONES ? v : null), setItem: (_, x) => { v = x; } };
  };

  it('van por liga y las de más de 7 días se olvidan al guardar', () => {
    const a = memoria();
    guardarTasacion('A', 'vieja', tasacion({ fecha: haceDias(8) }), a, AHORA - 5 * 86_400_000);
    expect(Object.keys(leerTasaciones('A', a))).toEqual(['vieja']);
    guardarTasacion('B', 'nueva', tasacion(), a, AHORA);
    expect(leerTasaciones('A', a)).toEqual({});
    expect(leerTasaciones('B', a)).toEqual({ nueva: tasacion() });
  });

  it('aguanta datos rotos', () => {
    expect(leerTasaciones('A', memoria('{no'))).toEqual({});
    expect(leerTasaciones('A', memoria('[1]'))).toEqual({});
    expect(leerTasaciones('A', memoria(JSON.stringify({ A: { x: 3, y: tasacion() } })))).toEqual({ y: tasacion() });
  });
});
