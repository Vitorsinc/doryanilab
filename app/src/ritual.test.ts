import { describe, expect, it } from 'vitest';
import {
  codificarBase64,
  correlacionIcono,
  deserializarCacheFirmas,
  identificarCuadricula,
  marcarMejorRitual,
  serializarCacheFirmas,
  tamanoEnCeldas,
  type CandidatoConFirma,
  type CapturaRitual,
  type FirmaIcono,
} from './ritual';

const RES = 16;

/** Crea una firma sintética con un patrón visual distintivo y borde transparente (`alpha = 0`). */
function crearFirma(url: string, cw: number, ch: number, semilla: number): FirmaIcono {
  const w = cw * RES;
  const h = ch * RES;
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      // Margen de 2 px transparente para comprobar que se ignora el fondo de la celda.
      const dentro = x >= 2 && x < w - 2 && y >= 2 && y < h - 2;
      if (!dentro) continue;
      rgba[i] = Math.round(128 + 100 * Math.sin(x * (0.3 + semilla * 0.17) + y * (0.2 + semilla * 0.11)));
      rgba[i + 1] = Math.round(128 + 100 * Math.cos(y * (0.4 + semilla * 0.19) - x * (0.15 + semilla * 0.13)));
      rgba[i + 2] = Math.round(128 + 100 * Math.sin((x - y) * (0.25 + semilla * 0.23) + semilla));
      rgba[i + 3] = 255;
    }
  }
  return { url, cw, ch, w, h, rgba };
}

/** Pinta una firma sobre la rejilla RGB (con tinte de fondo en los transparentes y factor de brillo opcional). */
function pintarEnGrid(
  gridRgb: Uint8Array,
  gridW: number,
  col: number,
  fila: number,
  firma: FirmaIcono,
  brillo = 1,
  fondo: [number, number, number] = [10, 18, 42],
  pintarPilaBlanca = false,
) {
  const x0 = col * RES;
  const y0 = fila * RES;
  for (let py = 0; py < firma.h; py++) {
    for (let px = 0; px < firma.w; px++) {
      const fi = (py * firma.w + px) * 4;
      const gi = ((y0 + py) * gridW + (x0 + px)) * 3;
      if (pintarPilaBlanca && px < 6 && py < 5) {
        gridRgb[gi] = 255;
        gridRgb[gi + 1] = 255;
        gridRgb[gi + 2] = 255;
      } else if (firma.rgba[fi + 3] >= 128) {
        gridRgb[gi] = Math.round(firma.rgba[fi] * brillo);
        gridRgb[gi + 1] = Math.round(firma.rgba[fi + 1] * brillo);
        gridRgb[gi + 2] = Math.round(firma.rgba[fi + 2] * brillo);
      } else {
        gridRgb[gi] = fondo[0];
        gridRgb[gi + 1] = fondo[1];
        gridRgb[gi + 2] = fondo[2];
      }
    }
  }
}

describe('ritual — tamaño en celdas de iconos de poe.ninja', () => {
  it('clasifica correctamente currency, accesorios, frascos, armaduras y armas', () => {
    expect(tamanoEnCeldas(78, 78, 'Ritual')).toEqual([1, 1]);
    expect(tamanoEnCeldas(78, 78, 'Currency')).toEqual([1, 1]);
    expect(tamanoEnCeldas(47, 47, 'UniqueAccessories')).toEqual([1, 1]);
    expect(tamanoEnCeldas(94, 47, 'UniqueAccessories')).toEqual([2, 1]);
    expect(tamanoEnCeldas(47, 94, 'UniqueFlasks')).toEqual([1, 2]);
    expect(tamanoEnCeldas(94, 94, 'UniqueArmours')).toEqual([2, 2]);
    expect(tamanoEnCeldas(94, 141, 'UniqueArmours')).toEqual([2, 3]);
    expect(tamanoEnCeldas(94, 188, 'UniqueWeapons')).toEqual([2, 4]);
    expect(tamanoEnCeldas(47, 141, 'UniqueWeapons')).toEqual([1, 3]);
  });
});

describe('ritual — correlación Z-NCC con máscara alfa', () => {
  it('reconoce iconos oscurecidos, con tinte de fondo y con número de pila en la esquina', () => {
    const gridW = 4 * RES;
    const gridRgb = new Uint8Array(gridW * 4 * RES * 3);
    const omen = crearFirma('omen', 1, 1, 1);
    const otro = crearFirma('otro', 1, 1, 9);

    // Oscurecido al 35 %, fondo rojo/azul y número blanco en la esquina superior izquierda.
    pintarEnGrid(gridRgb, gridW, 1, 1, omen, 0.35, [80, 12, 20], true);

    const scoreOk = correlacionIcono(gridRgb, gridW, 1, 1, RES, omen, true);
    const scoreMal = correlacionIcono(gridRgb, gridW, 1, 1, RES, otro, true);

    expect(scoreOk).toBeGreaterThan(0.95);
    expect(scoreMal).toBeLessThan(0.35);
  });
});

describe('ritual — segmentación e identificación de cuadrícula', () => {
  it('detecta objetos multi-celda y apilados, multiplica la pila y marca el más valioso', () => {
    const cols = 12;
    const filas = 10;
    const gridW = cols * RES;
    const gridH = filas * RES;
    const gridRgb = new Uint8Array(gridW * gridH * 3);
    const ocupadas = new Array<boolean>(cols * filas).fill(false);
    const pilas = new Array<number>(cols * filas).fill(0);

    const casco = crearFirma('https://web.poecdn.com/casco.png', 2, 2, 2);
    const arco = crearFirma('https://web.poecdn.com/arco.png', 2, 4, 5);
    const omen = crearFirma('https://assets.poe.ninja/omen.webp', 1, 1, 8);
    const div = crearFirma('https://assets.poe.ninja/div.webp', 1, 1, 13);

    const marcar = (c: number, f: number, cw: number, ch: number) => {
      for (let dy = 0; dy < ch; dy++) {
        for (let dx = 0; dx < cw; dx++) ocupadas[(f + dy) * cols + (c + dx)] = true;
      }
    };

    // Casco 2×2 en (0, 0) oscurecido (sin Tribute suficiente)
    pintarEnGrid(gridRgb, gridW, 0, 0, casco, 0.4, [15, 25, 60]);
    marcar(0, 0, 2, 2);

    // Arco 2×4 en (2, 0)
    pintarEnGrid(gridRgb, gridW, 2, 0, arco, 1.0, [15, 25, 60]);
    marcar(2, 0, 2, 4);

    // Omen 1×1 en (0, 2)
    pintarEnGrid(gridRgb, gridW, 0, 2, omen, 1.0, [15, 25, 60], true);
    marcar(0, 2, 1, 1);
    pilas[2 * cols + 0] = 1;

    // 3× Divine Orb 1×1 en (1, 2)
    pintarEnGrid(gridRgb, gridW, 1, 2, div, 1.0, [15, 25, 60], true);
    marcar(1, 2, 1, 1);
    pilas[2 * cols + 1] = 3;

    const captura: CapturaRitual = {
      ancho: 1920,
      alto: 1080,
      grid_x: 306,
      grid_y: 266,
      celda: 52.7,
      columnas: cols,
      filas,
      res_celda: RES,
      ocupadas,
      pilas,
      rgb_b64: codificarBase64(gridRgb),
    };

    const candidatos: CandidatoConFirma[] = [
      { nombre: 'Alpha Howl', tipo: 'UniqueArmours', valor: 0.4, icono: casco.url, firma: casco },
      { nombre: 'Widowhail', tipo: 'UniqueWeapons', valor: 0.8, icono: arco.url, firma: arco },
      { nombre: 'Omen of Whittling', tipo: 'Ritual', valor: 1.5, icono: omen.url, firma: omen },
      { nombre: 'Divine Orb', tipo: 'Currency', valor: 1.0, icono: div.url, firma: div },
    ];

    const detectados = identificarCuadricula(captura, candidatos);
    expect(detectados).toHaveLength(4);
    expect(detectados.map((d) => d.nombre)).toEqual(['Alpha Howl', 'Widowhail', 'Omen of Whittling', 'Divine Orb']);

    const divItem = detectados[3];
    expect(divItem.cantidad).toBe(3);
    expect(divItem.valorTotal).toBeCloseTo(3.0, 5);
    expect(marcarMejorRitual(detectados)).toBe(3);
  });

  it('serializa y deserializa la caché de firmas sin pérdida', () => {
    const f = crearFirma('https://assets.poe.ninja/omen.webp', 1, 1, 4);
    const original = new Map<string, FirmaIcono>([[f.url, f]]);
    const restaurado = deserializarCacheFirmas(serializarCacheFirmas(original));
    expect(restaurado.size).toBe(1);
    const rf = restaurado.get(f.url)!;
    expect(rf.cw).toBe(1);
    expect(rf.ch).toBe(1);
    expect(Array.from(rf.rgba)).toEqual(Array.from(f.rgba));
  });
});
