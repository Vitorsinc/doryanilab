import { describe, expect, it } from 'vitest';
import { type LimiteTrade, nivelLimite, textoLimite } from './limite-trade';

const l = (o: Partial<LimiteTrade> = {}): LimiteTrade => ({ restantes: 17, maximo: 28, bloqueado: 0, poco: false, ...o });

describe('límite del trade', () => {
  it('no enseña nada antes de la primera búsqueda', () => {
    expect(textoLimite(null)).toBe('');
    expect(textoLimite(l({ restantes: null, maximo: null }))).toBe('');
  });

  it('avisa cuando queda poco y pide el botón si no ha buscado solo', () => {
    expect(textoLimite(l(), true)).toBe('Trade: 17/28 búsquedas libres');
    expect(textoLimite(l({ restantes: 4, poco: true }), true)).toBe('Trade: 4/28 búsquedas libres · pulsa «Buscar»');
    expect(nivelLimite(l({ restantes: 4, poco: true }))).toBe('warn');
    expect(nivelLimite(l({ restantes: 0 }))).toBe('mal');
  });

  it('en pausa dice cuánto falta', () => {
    expect(textoLimite(l({ bloqueado: 45 }))).toBe('Trade: en pausa 45 s por el límite de GGG');
    expect(nivelLimite(l({ bloqueado: 45 }))).toBe('mal');
  });
});
