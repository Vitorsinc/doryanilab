import { describe, expect, it } from 'vitest';
import {
  MemoriaRitual,
  codificarBase64,
  correlacionIcono,
  deserializarCacheFirmas,
  grupoOmenDeUrl,
  identificarCuadricula,
  marcarMejorRitual,
  mejoresRitual,
  serializarCacheFirmas,
  tamanoEnCeldas,
  type CandidatoConFirma,
  type CapturaRitual,
  type FirmaIcono,
} from './ritual';

const RES = 24;

/** Crea una firma sintética con un patrón visual distintivo y borde transparente (`alpha = 0`). */
function crearFirma(url: string, cw: number, ch: number, semilla: number): FirmaIcono {
  const w = cw * RES;
  const h = ch * RES;
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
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

/** Pinta una firma sobre la rejilla RGB (con escala opcional para simular el 0,78× de PoE2 en Omens/Currency). */
function pintarEnGrid(
  gridRgb: Uint8Array,
  gridW: number,
  col: number,
  fila: number,
  firma: FirmaIcono,
  brillo = 1,
  fondo: [number, number, number] = [10, 18, 42],
  pintarPilaBlanca = false,
  escala = 1,
  enGris = false,
) {
  const x0 = col * RES;
  const y0 = fila * RES;
  const ox = firma.w * (1 - escala) * 0.5;
  const oy = firma.h * (1 - escala) * 0.5;
  for (let py = 0; py < firma.h; py++) {
    for (let px = 0; px < firma.w; px++) {
      const gi = ((y0 + py) * gridW + (x0 + px)) * 3;
      if (pintarPilaBlanca && px < 7 && py < 6) {
        gridRgb[gi] = 255;
        gridRgb[gi + 1] = 255;
        gridRgb[gi + 2] = 255;
        continue;
      }
      const sx = Math.round((px - ox) / escala);
      const sy = Math.round((py - oy) / escala);
      if (sx >= 0 && sx < firma.w && sy >= 0 && sy < firma.h) {
        const fi = (sy * firma.w + sx) * 4;
        if (firma.rgba[fi + 3] >= 128) {
          let r = firma.rgba[fi] * brillo;
          let g = firma.rgba[fi + 1] * brillo;
          let b = firma.rgba[fi + 2] * brillo;
          if (enGris) {
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            r = g = b = lum;
          }
          gridRgb[gi] = Math.round(r);
          gridRgb[gi + 1] = Math.round(g);
          gridRgb[gi + 2] = Math.round(b);
          continue;
        }
      }
      gridRgb[gi] = fondo[0];
      gridRgb[gi + 1] = fondo[1];
      gridRgb[gi + 2] = fondo[2];
    }
  }
}

describe('ritual — tamaño en celdas y grupos de Omens', () => {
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

  it('agrupa Omens con el mismo modelo 3D (voodooomens1/2/3)', () => {
    expect(grupoOmenDeUrl('https://assets.poe.ninja/poe2/items/omen/voodooomens1blue.webp')).toBe('voodooomens1');
    expect(grupoOmenDeUrl('https://assets.poe.ninja/poe2/items/omen/voodooomens1dark.webp')).toBe('voodooomens1');
    expect(grupoOmenDeUrl('https://assets.poe.ninja/poe2/items/omen/omengamblenogoldcost.webp')).toBeNull();
  });
});

describe('ritual — correlación gris + Sobel + penalización cromática', () => {
  it('reconoce iconos oscurecidos, con tinte de fondo y con número de pila en la esquina', () => {
    const gridW = 4 * RES;
    const gridRgb = new Uint8Array(gridW * 4 * RES * 3);
    const omen = crearFirma('omen', 1, 1, 1);
    const otro = crearFirma('otro', 1, 1, 9);

    pintarEnGrid(gridRgb, gridW, 1, 1, omen, 0.35, [80, 12, 20], true);

    const scoreOk = correlacionIcono(gridRgb, gridW, 1, 1, RES, omen);
    const scoreMal = correlacionIcono(gridRgb, gridW, 1, 1, RES, otro);

    expect(scoreOk).toBeGreaterThan(0.85);
    expect(scoreMal).toBeLessThan(0.35);
  });

  it('distingue Omens en color del mismo modelo 3D y recupera su precio al ponerse grises mediante MemoriaRitual', () => {
    const cols = 3;
    const filas = 3;
    const gridW = cols * RES;
    const azul = crearFirma('https://assets.poe.ninja/poe2/items/omen/voodooomens1blue.webp', 1, 1, 3);
    const oscuro: FirmaIcono = { ...azul, url: 'https://assets.poe.ninja/poe2/items/omen/voodooomens1dark.webp', rgba: new Uint8Array(azul.rgba) };
    for (let i = 0; i < azul.rgba.length; i += 4) {
      if (azul.rgba[i + 3] < 200) continue;
      const y = Math.round(0.299 * azul.rgba[i] + 0.587 * azul.rgba[i + 1] + 0.114 * azul.rgba[i + 2]);
      azul.rgba[i] = Math.round(y * 0.25);
      azul.rgba[i + 1] = Math.round(y * 0.75);
      azul.rgba[i + 2] = Math.min(255, Math.round(y * 1.45));
      oscuro.rgba[i] = Math.round(y * 0.75);
      oscuro.rgba[i + 1] = Math.round(y * 0.75);
      oscuro.rgba[i + 2] = Math.round(y * 0.75);
    }
    const candidatos: CandidatoConFirma[] = [
      { nombre: 'Omen of Refreshment', tipo: 'Ritual', valor: 0.002, icono: azul.url, firma: azul },
      { nombre: 'Omen of Whittling', tipo: 'Ritual', valor: 3.81, icono: oscuro.url, firma: oscuro },
    ];
    const ocupadas = new Array<boolean>(cols * filas).fill(false);
    ocupadas[1 * cols + 1] = true;
    const memoria = new MemoriaRitual();

    // Fotograma 1 (con Tribute): Omen of Refreshment dibujado al 78 % de la casilla en color azul.
    const rgbColor = new Uint8Array(gridW * filas * RES * 3);
    pintarEnGrid(rgbColor, gridW, 1, 1, azul, 1.0, [10, 18, 42], true, 0.78, false);
    const capColor: CapturaRitual = {
      ancho: 1920, alto: 1080, grid_x: 306, grid_y: 266, celda: 52.7,
      columnas: cols, filas, res_celda: RES, ocupadas,
      pilas: new Array<number>(cols * filas).fill(0),
      rgb_b64: codificarBase64(rgbColor),
    };
    const r1 = memoria.aplicar(capColor, identificarCuadricula(capColor, candidatos));
    expect(r1).toHaveLength(1);
    expect(r1[0].nombre).toBe('Omen of Refreshment');
    expect(r1[0].valorMaxAmbiguo).toBeUndefined();

    // Fotograma 2 (0 Tribute): el mismo Omen pasa a escala de grises -> sin memoria sería ambiguo, con memoria mantiene Refreshment.
    const rgbGris = new Uint8Array(gridW * filas * RES * 3);
    pintarEnGrid(rgbGris, gridW, 1, 1, azul, 0.55, [10, 18, 42], true, 0.78, true);
    const capGris: CapturaRitual = { ...capColor, rgb_b64: codificarBase64(rgbGris) };
    const sinMemoria = identificarCuadricula(capGris, candidatos);
    expect(sinMemoria[0].valorMaxAmbiguo).toBeCloseTo(3.81, 2);

    const conMemoria = memoria.aplicar(capGris, sinMemoria);
    expect(conMemoria[0].nombre).toBe('Omen of Refreshment');
    expect(conMemoria[0].valorMaxAmbiguo).toBeUndefined();
    expect(conMemoria[0].valorTotal).toBeCloseTo(0.002, 4);

    // Resolución desde el tooltip al pasar el ratón sobre una casilla incierta sin memoria previa.
    const memNueva = new MemoriaRitual();
    const resuelto = memNueva.resolverPorTooltip(capGris, sinMemoria, 1, 1, ['OMEN OF WHITTLING', 'Stack Size: 1/10'], candidatos);
    expect(resuelto).not.toBeNull();
    expect(resuelto![0].nombre).toBe('Omen of Whittling');
    expect(resuelto![0].valorMaxAmbiguo).toBeUndefined();
    expect(resuelto![0].valorTotal).toBeCloseTo(3.81, 2);
  });
});

describe('ritual — segmentación e identificación de cuadrícula', () => {
  it('detecta objetos multi-celda y apilados, multiplica la pila y marca todos los empatados', () => {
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

    pintarEnGrid(gridRgb, gridW, 0, 0, casco, 0.4, [15, 25, 60]);
    marcar(0, 0, 2, 2);

    pintarEnGrid(gridRgb, gridW, 2, 0, arco, 1.0, [15, 25, 60]);
    marcar(2, 0, 2, 4);

    pintarEnGrid(gridRgb, gridW, 0, 2, omen, 1.0, [15, 25, 60], true, 0.78);
    marcar(0, 2, 1, 1);
    pilas[2 * cols + 0] = 1;

    pintarEnGrid(gridRgb, gridW, 1, 2, div, 1.0, [15, 25, 60], true, 0.78);
    marcar(1, 2, 1, 1);
    pilas[2 * cols + 1] = 3;

    const captura: CapturaRitual = {
      ancho: 1920, alto: 1080, grid_x: 306, grid_y: 266, celda: 52.7,
      columnas: cols, filas, res_celda: RES, ocupadas, pilas,
      rgb_b64: codificarBase64(gridRgb),
    };

    const candidatos: CandidatoConFirma[] = [
      { nombre: 'Alpha Howl', tipo: 'UniqueArmours', valor: 0.4, icono: casco.url, firma: casco },
      { nombre: 'Widowhail', tipo: 'UniqueWeapons', valor: 0.8, icono: arco.url, firma: arco },
      { nombre: 'Omen of Gambling', tipo: 'Ritual', valor: 1.5, icono: omen.url, firma: omen },
      { nombre: 'Divine Orb', tipo: 'Currency', valor: 1.0, icono: div.url, firma: div },
    ];

    const detectados = identificarCuadricula(captura, candidatos);
    expect(detectados).toHaveLength(4);
    expect(detectados.map((d) => d.nombre)).toEqual(['Alpha Howl', 'Widowhail', 'Omen of Gambling', 'Divine Orb']);

    const divItem = detectados[3];
    expect(divItem.cantidad).toBe(3);
    expect(divItem.valorTotal).toBeCloseTo(3.0, 5);
    expect(marcarMejorRitual(detectados)).toBe(3);
    expect([...mejoresRitual([...detectados, { ...divItem, col: 4 }])]).toEqual([3, 4]);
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
