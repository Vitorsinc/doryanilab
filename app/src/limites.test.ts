import { describe, expect, it } from 'vitest';
import { limitesHtml, pasoLimite } from './limites';
import type { Filtro } from './trade';

describe('pasoLimite', () => {
  it('sube y baja según el tamaño del valor', () => {
    expect(pasoLimite('9', 10, 1)).toBe(10);
    expect(pasoLimite('9', 10, -1)).toBe(8);
    expect(pasoLimite('120', 150, 1)).toBe(125);
    expect(pasoLimite('1.4', 1.5, 1)).toBe(1.5);
    expect(pasoLimite('1', 1.5, -1)).toBe(0.9);
  });
  it('Mayús da diez pasos y la coma vale como decimal', () => {
    expect(pasoLimite('20', 25, 1, true)).toBe(30);
    expect(pasoLimite('1,4', 1.5, 1)).toBe(1.5);
  });
  it('vacío empieza en el valor del item y un positivo no baja de 0', () => {
    expect(pasoLimite('', 42, 1)).toBe(42);
    expect(pasoLimite('0', 3, -1)).toBe(0);
    expect(pasoLimite('-5', -5, -1)).toBe(-6);
  });
});

describe('limitesHtml', () => {
  const f = { mod: { texto: '+10 to Life', valores: [10], tipo: 'explicit' }, activo: true, min: 9, max: 5, editado: true } as unknown as Filtro;
  it('marca rango imposible y editado, con el atributo de cada ventana', () => {
    const h = limitesHtml(f, 3, 'data-trade-');
    expect(h).toContain('data-trade-min="3"');
    expect(h).toContain('class="min invalido editado"');
    expect(h).toContain('data-base="10"');
    expect(limitesHtml(f, 3)).toContain(' data-max="3"');
    expect(h).not.toContain('class="sep"');
  });
});
