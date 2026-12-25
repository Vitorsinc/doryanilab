import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Ninja } from '../ninja';
import type { ListadoStash } from '../stash';
import type { Tasacion } from '../tienda';
import { crearTienda } from './tienda-datos';

const raro = (n: number): ListadoStash => ({
  pestaña: 'Venta', nombre: `Raro ${n}`, base: 'Sapphire Ring', cantidad: 1, precio: { cantidad: n, divisa: 'divine' },
  indexado: '2026-12-20T00:00:00Z', rareza: 'rare', textoJuego: `Rarity: Rare\nRaro ${n}\nSapphire Ring`,
});
const tasacion = (): Tasacion => ({ estimado: 1, confianza: 'alta', vendedores: 9, apartados: 0, enlace: 'x', fecha: new Date().toISOString() });

function montar(cuantos: number, tasar: (i: ListadoStash) => Promise<Tasacion>) {
  const lectura = { liga: 'Liga', cuenta: 'Yo#1', items: Array.from({ length: cuantos }, (_, i) => raro(i + 1)) };
  const ninja = new Ninja(async () => ({ estado: 404, cuerpo: null, cache: false }), 'Liga');
  return { lectura, tienda: crearTienda({ lectura: () => lectura, ninja: () => ninja, tasar, alCambiar: () => {} }) };
}

describe('crearTienda', () => {
  beforeEach(() => {
    const datos = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, v); } });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('no busca nada hasta que se pide', () => {
    const tasar = vi.fn(async () => tasacion());
    const { tienda } = montar(3, tasar);
    expect(tienda.estado().anuncios.map((a) => a.consejo.tipo)).toEqual(['tasar', 'tasar', 'tasar']);
    expect(tasar).not.toHaveBeenCalled();
  });

  it('tasa los 10 más caros de uno en uno', async () => {
    let enVuelo = 0;
    let maximo = 0;
    const pedidos: string[] = [];
    const { tienda } = montar(12, async (i) => {
      maximo = Math.max(maximo, ++enVuelo);
      pedidos.push(i.nombre);
      await Promise.resolve();
      enVuelo--;
      return tasacion();
    });
    await tienda.tasarCaros();
    expect(maximo).toBe(1);
    expect(pedidos).toHaveLength(10);
    expect(pedidos[0]).toBe('Raro 12');
    expect(tienda.estado().progreso).toBeUndefined();
    expect(tienda.estado().anuncios.filter((a) => a.tasacion)).toHaveLength(10);
  });

  it('para en el primer fallo y conserva lo ya tasado', async () => {
    let n = 0;
    const { tienda } = montar(5, async () => {
      if (++n === 3) throw new Error('espera 60 s');
      return tasacion();
    });
    await tienda.tasarCaros();
    expect(n).toBe(3);
    expect(tienda.estado().error).toBe('espera 60 s');
    expect(tienda.estado().anuncios.filter((a) => a.tasacion)).toHaveLength(2);
  });

  it('se puede parar, y un cambio de cuenta también la corta', async () => {
    let n = 0;
    const m = montar(5, async () => { if (++n === 2) m.tienda.parar(); return tasacion(); });
    await m.tienda.tasarCaros();
    expect(n).toBe(2);
    const o = montar(5, async () => { n++; o.lectura.cuenta = 'Otra#2'; return tasacion(); });
    n = 0;
    localStorage.setItem('onmypath.tienda.tasaciones', '{}');
    await o.tienda.tasarCaros();
    expect(n).toBe(1);
  });

  it('una sola búsqueda a la vez', async () => {
    let soltar = (): void => {};
    const tasar = vi.fn(() => new Promise<Tasacion>((r) => { soltar = () => r(tasacion()); }));
    const { tienda } = montar(2, tasar);
    const [a, b] = tienda.estado().anuncios;
    const primera = tienda.tasar(a.clave);
    await tienda.tasar(b.clave);
    await tienda.tasarCaros();
    expect(tasar).toHaveBeenCalledTimes(1);
    soltar();
    await primera;
  });
});
