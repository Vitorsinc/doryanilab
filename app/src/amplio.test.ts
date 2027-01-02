import { describe, expect, it } from 'vitest';
import { aplicarModo, minimoSegunModo, modoGuardado, modoPara } from './amplio';
import type { Filtro } from './trade';

describe('modo Parecidos', () => {
  it('baja los mínimos un 15 %, salvo los exactos y los escritos a mano', () => {
    expect(minimoSegunModo({ minBase: 100 }, 'parecido')).toBe(85);
    expect(minimoSegunModo({ minBase: 1, derivado: 'contador' }, 'parecido')).toBe(1);
    const filtros = [{ minBase: 100, min: 100 }, { minBase: 100, min: 70, editado: true }] as Filtro[];
    expect(aplicarModo(filtros, 'parecido').map((f) => f.min)).toEqual([85, 70]);
  });

  it('solo sirve en raros y mágicos: el resto se busca como en Rápido', () => {
    expect(modoPara({ rareza: 'Rare' }, 'parecido')).toBe('parecido');
    expect(modoPara({ rareza: 'Magic' }, 'parecido')).toBe('parecido');
    expect(modoPara({ rareza: 'Unique' }, 'parecido')).toBe('rapido');
    expect(modoPara({ rareza: 'Unique' }, 'amplio')).toBe('amplio');
  });

  it('el Rápido de antes, que era el valor por defecto, pasa a Parecidos una sola vez', () => {
    expect(modoGuardado({ modoPrecio: 'rapido' })).toBe('parecido');
    expect(modoGuardado({ modoPrecio: 'rapido', parecidoMigrado: true })).toBe('rapido');
    expect(modoGuardado({ modoPrecio: 'amplio' })).toBe('amplio');
    expect(modoGuardado({})).toBe('parecido');
    expect(modoGuardado({ modoPrecio: 'otro' })).toBe('parecido');
  });
});
