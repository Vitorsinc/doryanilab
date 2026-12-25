import { describe, expect, it } from 'vitest';
import { cambioDeLiga, conservarSoloApp } from './ajustes-compartidos';

describe('conservarSoloApp', () => {
  it('no pisa la cuenta guardada con una copia vieja', () => {
    const memoria = { ligaTrade: 'Standard', cuentaPoe: 'Vieja#1' };
    expect(conservarSoloApp(memoria, JSON.stringify({ cuentaPoe: 'Nueva#2', ligaTrade: 'Otra' })))
      .toEqual({ ligaTrade: 'Standard', cuentaPoe: 'Nueva#2' });
  });

  it('conserva el límite del buscador del stash, que solo cambia la app', () => {
    expect(conservarSoloApp({ opacidad: 1 }, JSON.stringify({ limiteBuscadorStash: 250 })))
      .toEqual({ opacidad: 1, limiteBuscadorStash: 250 });
  });

  it('deja la memoria tal cual si no hay nada guardado o el JSON está roto', () => {
    expect(conservarSoloApp({ opacidad: 1 }, null)).toEqual({ opacidad: 1 });
    expect(conservarSoloApp({ opacidad: 1 }, '{roto')).toEqual({ opacidad: 1 });
  });
});

describe('cambioDeLiga', () => {
  const actual = { ligaNinja: 'A', ligaTrade: 'A' };

  it('devuelve solo lo que cambia', () => {
    expect(cambioDeLiga(actual, { ligaNinja: 'B', ligaTrade: 'B' })).toEqual({ ligaNinja: 'B', ligaTrade: 'B' });
    expect(cambioDeLiga(actual, { ligaNinja: 'A', ligaTrade: 'B' })).toEqual({ ligaTrade: 'B' });
  });

  it('ignora lo igual, lo vacío y lo que no es texto', () => {
    expect(cambioDeLiga(actual, { ligaNinja: 'A', ligaTrade: '' })).toBeNull();
    expect(cambioDeLiga(actual, { ligaNinja: 3 })).toBeNull();
  });
});
