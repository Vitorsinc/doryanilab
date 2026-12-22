import { describe, expect, it } from 'vitest';
import { Divisas, textoRango } from './ninja';

describe('textoRango', () => {
  const divisas = new Divisas();
  divisas.tasas.set('exalted', 300);

  it('junta la moneda cuando los dos extremos usan la misma', () => {
    expect(textoRango(divisas, 0.01, 0.1)).toBe('3–30 ex');
    expect(textoRango(divisas, 0.01, 2, 'exalted')).toBe('3–600 ex');
  });

  it('da cada extremo en su moneda si son distintas y uno solo si son iguales', () => {
    expect(textoRango(divisas, 0.01, 2)).toBe('3 ex–2 div');
    expect(textoRango(divisas, 0.01, 0.01)).toBe('3 ex');
  });
});
