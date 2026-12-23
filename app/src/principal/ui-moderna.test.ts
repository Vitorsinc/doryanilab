import { describe, expect, it } from 'vitest';
import {
  clasePuntoRareza,
  type ComandoPaleta,
  convertirDivAEx,
  convertirDivisas,
  convertirExADiv,
  extraerTasaDivEx,
  filasQueCoinciden,
  filtrarComandos,
  simboloVeredicto,
} from './ui-moderna';

describe('ui-moderna: conversor de divisas', () => {
  it('convierte Divine a Exalted con 1 decimal y evita valores inválidos', () => {
    expect(convertirDivAEx(1, 277.5)).toBe(277.5);
    expect(convertirDivAEx(2.5, 277.5)).toBe(693.8);
    expect(convertirDivAEx(0, 277.5)).toBe(0);
    expect(convertirDivAEx(-1, 277.5)).toBe(0);
    expect(convertirDivAEx(1, 0)).toBe(0);
  });

  it('convierte Exalted a Divine con 2 decimales', () => {
    expect(convertirExADiv(277.5, 277.5)).toBe(1);
    expect(convertirExADiv(100, 250)).toBe(0.4);
    expect(convertirExADiv(-10, 250)).toBe(0);
    expect(convertirExADiv(100, Number.NaN)).toBe(0);
  });

  it('extrae la tasa desde el texto de la barra superior con coma o punto', () => {
    expect(extraerTasaDivEx('1 div = 277,5 ex')).toBe(277.5);
    expect(extraerTasaDivEx('1 div = 312.4 ex')).toBe(312.4);
    expect(extraerTasaDivEx('sin datos', 200)).toBe(200);
    expect(extraerTasaDivEx(null, 250)).toBe(250);
  });

  it('convierte entre Divine, Exalted y Chaos desde cualquiera de los tres campos', () => {
    expect(convertirDivisas('div', 2, 300, 30)).toEqual({ div: 2, ex: 600, chaos: 60 });
    expect(convertirDivisas('ex', 150, 300, 30)).toEqual({ div: 0.5, ex: 150, chaos: 15 });
    expect(convertirDivisas('chaos', 60, 300, 30)).toEqual({ div: 2, ex: 600, chaos: 60 });
    expect(convertirDivisas('chaos', 30, 0, 30)).toEqual({ div: 1, ex: null, chaos: 30 });
    expect(convertirDivisas('div', Number.NaN, 300, 30)).toEqual({ div: null, ex: null, chaos: null });
  });
});

describe('ui-moderna: paleta de comandos', () => {
  const muestra: ComandoPaleta[] = [
    { id: '1', titulo: 'Ir a Precio y tasación', categoria: 'Item activo', palabrasClave: 'trade ofertas', ejecutar: () => {} },
    { id: '2', titulo: 'Crafteo › Planificador de ruta', categoria: 'Crafteo', palabrasClave: 'plan pasos coste', ejecutar: () => {} },
    { id: '3', titulo: 'Ajustes › Path of Building 2', categoria: 'Ajustes', palabrasClave: 'pob build xml', ejecutar: () => {} },
  ];

  it('devuelve todos los comandos si la búsqueda está vacía', () => {
    expect(filtrarComandos(muestra, '')).toHaveLength(3);
    expect(filtrarComandos(muestra, '   ')).toHaveLength(3);
  });

  it('filtra ignorando mayúsculas, tildes y combinando varias palabras', () => {
    expect(filtrarComandos(muestra, 'tasacion').map((c) => c.id)).toEqual(['1']);
    expect(filtrarComandos(muestra, 'crafteo pasos').map((c) => c.id)).toEqual(['2']);
    expect(filtrarComandos(muestra, 'pob ajustes').map((c) => c.id)).toEqual(['3']);
    expect(filtrarComandos(muestra, 'inexistente')).toEqual([]);
  });
});

describe('ui-moderna: clase de rareza para la píldora superior', () => {
  it('mapea rarezas en inglés y español a su clase visual', () => {
    expect(clasePuntoRareza('rare')).toBe('r-rare');
    expect(clasePuntoRareza('Único')).toBe('r-unique');
    expect(clasePuntoRareza('rarity-magic')).toBe('r-magic');
    expect(clasePuntoRareza('gem')).toBe('r-gem');
    expect(clasePuntoRareza('currency')).toBe('r-currency');
    expect(clasePuntoRareza('white')).toBe('r-normal');
  });
});

describe('ui-moderna: símbolo del veredicto', () => {
  it('distingue mejora, empeora, mixto e igual, y no pone nada mientras no hay resultado', () => {
    expect(simboloVeredicto('Mejora')).toEqual({ simbolo: '▲', tono: 'is-good' });
    expect(simboloVeredicto('Empeora')).toEqual({ simbolo: '▼', tono: 'is-bad' });
    expect(simboloVeredicto('Mixto')).toEqual({ simbolo: '±', tono: 'is-warn' });
    expect(simboloVeredicto('Igual')).toEqual({ simbolo: '=', tono: 'is-igual' });
    expect(simboloVeredicto('—')).toBeUndefined();
    expect(simboloVeredicto('Calculando…')).toBeUndefined();
  });
});

describe('ui-moderna: buscador de Ajustes', () => {
  const panel = {
    titulo: 'Atajos de teclado',
    suelto: 'Cuándo funciona cada uno. Una captura por pulsación',
    filas: ['Analizar item', 'Sesión del trade  Para anularla, cierra\n sesión', 'Capturar la pantalla'],
  };

  it('no distingue acentos ni mayúsculas, ni en lo escrito ni en lo buscado', () => {
    expect(filasQueCoinciden(panel, 'sesion')).toEqual([false, true, false]);
    expect(filasQueCoinciden(panel, 'ANÁLIZAR')).toEqual([true, false, false]);
    expect(filasQueCoinciden(panel, 'cierra sesión')).toEqual([false, true, false]);
  });

  it('enseña todas las filas si coincide el nombre del panel o su texto común', () => {
    expect(filasQueCoinciden(panel, 'atajos')).toEqual([true, true, true]);
    expect(filasQueCoinciden(panel, 'pulsacion')).toEqual([true, true, true]);
  });

  it('descarta el panel que no coincide y enseña el que no tiene filas', () => {
    expect(filasQueCoinciden(panel, 'zzz')).toBeNull();
    expect(filasQueCoinciden({ titulo: 'Archivos', suelto: 'Buscando…', filas: [] }, 'archivos')).toEqual([]);
  });
});
