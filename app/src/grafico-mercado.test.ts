import { describe, expect, it } from 'vitest';
import { construirGraficoMercado, estadisticasSerie, filtrarPorRango, mediaMovil, type PuntoMercado } from './grafico-mercado';

const serieDias = (n: number, base = 100): PuntoMercado[] =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10);
    return { dia: d, total: base + i * 2, volumen: 500 + i * 10 };
  });

describe('filtrarPorRango', () => {
  it('recorta correctamente a 7d, 30d y liga', () => {
    const datos = serieDias(60);
    expect(filtrarPorRango(datos, '7d')).toHaveLength(8);
    expect(filtrarPorRango(datos, '30d')).toHaveLength(31);
    expect(filtrarPorRango(datos, 'liga')).toHaveLength(60);
  });

  it('deduplica días repetidos y ordena cronológicamente', () => {
    const out = filtrarPorRango([
      { dia: '2026-12-03', total: 30 },
      { dia: '2026-12-01', total: 10 },
      { dia: '2026-12-01', total: 15 },
      { dia: '2026-12-02', total: 20 },
    ], 'liga');
    expect(out.map((p) => [p.dia, p.total])).toEqual([
      ['2026-12-01', 15],
      ['2026-12-02', 20],
      ['2026-12-03', 30],
    ]);
  });
});

describe('mediaMovil y estadisticasSerie', () => {
  it('calcula media móvil simple adaptándose a los primeros puntos', () => {
    expect(mediaMovil([10, 20, 30, 40], 3)).toEqual([10, 15, 20, 30]);
  });

  it('calcula estadísticas básicas de la serie', () => {
    const s = estadisticasSerie([
      { dia: '2026-12-01', total: 100, volumen: 20 },
      { dia: '2026-12-02', total: 80, volumen: 30 },
      { dia: '2026-12-03', total: 120, volumen: 50 },
    ])!;
    expect(s.min).toBe(80);
    expect(s.max).toBe(120);
    expect(s.cambioPct).toBeCloseTo(20, 5);
    expect(s.volumenTotal).toBe(100);
    expect(s.volumenUltimo).toBe(50);
  });
});

describe('construirGraficoMercado', () => {
  it('genera SVG con precio, barras de volumen, objetivo y media móvil opcional', () => {
    const { html, puntos } = construirGraficoMercado({
      puntos: serieDias(14),
      rango: 'liga',
      formatearPrecio: (v) => `${v} ex`,
      objetivo: { valor: 110, etiqueta: '≤ 110 ex', direccion: 'baja' },
      mostrarMedia7: true,
    });
    expect(puntos).toHaveLength(14);
    expect(html).toContain('class="mg-wrap sube"');
    expect(html).toContain('class="mg-vol-bar"');
    expect(html).toContain('class="mg-objetivo"');
    expect(html).toContain('class="mg-ma7"');
    expect(html).toContain('class="mg-cross"');
  });

  it('devuelve vacío si no hay puntos válidos', () => {
    const res = construirGraficoMercado({
      puntos: [],
      rango: '7d',
      formatearPrecio: (v) => `${v} ex`,
    });
    expect(res.html).toBe('');
    expect(res.puntos).toEqual([]);
  });
});
