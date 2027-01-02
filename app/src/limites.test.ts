import { describe, expect, it } from 'vitest';
import { limitesHtml, opcionesMargen, pasoLimite, seEscribe } from './limites';
import type { Filtro } from './trade';

describe('opcionesMargen', () => {
  it('sin margen es «0 %», no «−0 %», y conserva los valores guardados', () => {
    const html = opcionesMargen(0.1);
    expect([...html.matchAll(/value="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]])).toEqual([
      ['0', '0 %'], ['0.05', '−5 %'], ['0.1', '−10 %'], ['0.2', '−20 %'], ['0.3', '−30 %'],
    ]);
    expect(html).toContain('value="0.1" selected');
  });
});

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
    expect(pasoLimite('0', -36, -1)).toBe(-1);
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

  it('conserva el signo negativo en data-base para mods negativos e invertidos', () => {
    const neg = { mod: { texto: '-36% to Fire Resistance', valores: [36], tipo: 'explicit' }, activo: false, min: -36, minBase: -36 } as unknown as Filtro;
    const inv = { mod: { texto: '5% reduced Rarity of Items found', valores: [5], tipo: 'explicit' }, activo: false, invertido: true } as unknown as Filtro;
    expect(limitesHtml(neg, 0)).toContain('data-base="-36"');
    expect(limitesHtml(inv, 1)).toContain('data-base="-5"');
  });
});

describe('seEscribe', () => {
  it('pide el teclado en cualquier campo de escribir, como el buscador de mods', () => {
    for (const type of ['text', 'search', 'number']) expect(seEscribe({ tagName: 'INPUT', type })).toBe(true);
    expect(seEscribe({ tagName: 'TEXTAREA' })).toBe(true);
    for (const type of ['checkbox', 'radio', 'range']) expect(seEscribe({ tagName: 'INPUT', type })).toBe(false);
    expect(seEscribe({ tagName: 'BUTTON' })).toBe(false);
    expect(seEscribe(null)).toBe(false);
  });
});
