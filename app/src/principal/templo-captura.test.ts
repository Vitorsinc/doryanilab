import { describe, expect, it } from 'vitest';
import { firmaCartasTemplo, firmaEstadoTemplo, recompensasTemplo, resaltadasTemplo } from './templo-captura';

describe('firmaEstadoTemplo', () => {
  it('devuelve cadena vacía si no hay tablero', () => {
    expect(firmaEstadoTemplo(null)).toBe('');
    expect(firmaEstadoTemplo({})).toBe('');
    expect(firmaEstadoTemplo({ board: null })).toBe('');
  });

  it('distingue cambios en tablero, cartas o medallones e ignora campos visuales extra', () => {
    const base = { board: [['entry']], hand: { items: ['guardhouse'] }, inventory: ['lock'] };
    const mismoConRuido = { ...base, geometry: { x: 10 }, width: 2560 };
    const otraCarta = { ...base, hand: { items: ['guardhouse', 'path'] } };
    expect(firmaEstadoTemplo(base)).toBe(firmaEstadoTemplo(mismoConRuido));
    expect(firmaEstadoTemplo(base)).not.toBe(firmaEstadoTemplo(otraCarta));
  });
});

describe('firmaCartasTemplo', () => {
  it('detecta cuándo cambian las Room Cards entre turnos', () => {
    expect(firmaCartasTemplo({ hand: { items: [] } })).toBe('');
    const turno1 = firmaCartasTemplo({ hand: { items: [{ id: 'guardhouse' }, { id: 'path' }] } });
    const turno2 = firmaCartasTemplo({ hand: { items: [{ id: 'vault' }, { id: 'vault' }] } });
    expect(turno1).not.toBe('');
    expect(turno1).not.toBe(turno2);
  });
});

describe('recompensasTemplo y resaltadasTemplo', () => {
  it('extrae las cartas restringidas de Xipocado y las casillas verdes resaltadas', () => {
    expect(recompensasTemplo(null)).toEqual([]);
    expect(recompensasTemplo({ rewards: ['uniques', 'reward', 'gems'] })).toEqual(['uniques', 'reward', 'gems']);
    expect(resaltadasTemplo(null)).toEqual([]);
    expect(resaltadasTemplo({ highlighted: [42, 52, -1, 99] })).toEqual([42, 52]);
  });
});
