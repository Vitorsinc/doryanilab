import { describe, expect, it } from 'vitest';
import {
  aplicarRama,
  buscarPasoOptimo,
  deshacerSeguimiento,
  esObjetivoCompleto,
  ESTADO_NORMAL_INICIAL,
  iniciarSeguimiento,
  nodosRuta,
  ramasSeguimiento,
} from './blueprint-seguimiento';
import type { ObjetivoPlan, PasoPlan, ResultadoPlan } from './planificador';

const OBJETIVOS: ObjetivoPlan[] = [
  { grupo: 'IncreasedLife', tipo: 'Prefix', tierMin: 2 },
  { grupo: 'LightningResistance', tipo: 'Suffix', tierMin: 2 },
];

const PASO_INICIAL: PasoPlan = {
  estado: ESTADO_NORMAL_INICIAL,
  usos: 1,
  accion: 'Orb of Transmutation',
  monedas: ['Orb of Transmutation'],
  coste: 0.1,
  probObjetivo: 0.08,
  reinicio: false,
};

const PASO_MAGICO: PasoPlan = {
  estado: { rareza: 'Magic', mascara: 1, bloqueados: 0, prefijosSobrantes: 0, sufijosSobrantes: 0, profanado: false },
  usos: 1,
  accion: 'Orb of Augmentation',
  monedas: ['Orb of Augmentation'],
  coste: 0.2,
  probObjetivo: 0.06,
  reinicio: false,
};

const PASO_REINICIO: PasoPlan = {
  estado: { rareza: 'Magic', mascara: 0, bloqueados: 0, prefijosSobrantes: 1, sufijosSobrantes: 0, profanado: false },
  usos: 1,
  accion: 'Empezar con otra base',
  monedas: [],
  coste: 5,
  probObjetivo: 0,
  reinicio: true,
};

const RESULTADO: ResultadoPlan = {
  costeMedio: 42,
  consumo: [],
  pasos: [PASO_INICIAL, PASO_MAGICO, PASO_REINICIO],
  siguiente: PASO_INICIAL,
  completo: false,
  aproximado: false,
  sinPrecio: [],
};

describe('blueprint-seguimiento', () => {
  it('inicia desde el estado recomendado y encuentra el paso óptimo', () => {
    const sesion = iniciarSeguimiento(RESULTADO);
    expect(sesion.actual).toEqual(ESTADO_NORMAL_INICIAL);
    expect(sesion.basesUsadas).toBe(1);
    expect(buscarPasoOptimo(RESULTADO, sesion.actual)?.accion).toBe('Orb of Transmutation');
  });

  it('avanza al acertar un objetivo, acumula gasto y permite deshacer', () => {
    let sesion = iniciarSeguimiento(RESULTADO);
    const ramas = ramasSeguimiento(sesion.actual, OBJETIVOS, 3, PASO_INICIAL);
    const ramaVida = ramas.find((r) => r.id === 'obj-0');
    expect(ramaVida).toBeDefined();

    sesion = aplicarRama(sesion, ramaVida!, PASO_INICIAL);
    expect(sesion.actual.rareza).toBe('Magic');
    expect(sesion.actual.mascara).toBe(1);
    expect(sesion.gastoAcumulado).toBeCloseTo(0.1);
    expect(buscarPasoOptimo(RESULTADO, sesion.actual)?.accion).toBe('Orb of Augmentation');

    const deshecha = deshacerSeguimiento(sesion);
    expect(deshecha.actual).toEqual(ESTADO_NORMAL_INICIAL);
    expect(deshecha.gastoAcumulado).toBe(0);
    expect(deshecha.historial).toHaveLength(0);
  });

  it('cuando el paso óptimo pide reiniciar, ofrece reiniciar base e incrementa basesUsadas', () => {
    let sesion = iniciarSeguimiento(RESULTADO);
    const ramas1 = ramasSeguimiento(sesion.actual, OBJETIVOS, 3, PASO_INICIAL);
    const otroPre = ramas1.find((r) => r.id === 'sobrante-pre')!;
    sesion = aplicarRama(sesion, otroPre, PASO_INICIAL);

    const paso = buscarPasoOptimo(RESULTADO, sesion.actual);
    expect(paso?.reinicio).toBe(true);

    const ramas2 = ramasSeguimiento(sesion.actual, OBJETIVOS, 3, paso);
    expect(ramas2).toHaveLength(1);
    expect(ramas2[0].reiniciaBase).toBe(true);

    sesion = aplicarRama(sesion, ramas2[0], paso);
    expect(sesion.actual).toEqual(ESTADO_NORMAL_INICIAL);
    expect(sesion.basesUsadas).toBe(2);
    expect(sesion.gastoAcumulado).toBeCloseTo(5.1);
  });

  it('detecta cuando todos los objetivos están completados', () => {
    expect(esObjetivoCompleto({ ...ESTADO_NORMAL_INICIAL, mascara: 0b11 }, 2)).toBe(true);
    expect(esObjetivoCompleto({ ...ESTADO_NORMAL_INICIAL, mascara: 0b01 }, 2)).toBe(false);
  });

  it('construye nodos visuales del árbol con probabilidades y acción siguiente', () => {
    const arbol = nodosRuta(RESULTADO, OBJETIVOS, 3, 2);
    expect(arbol.principales).toHaveLength(2);
    expect(arbol.ocultos).toHaveLength(1);
    const inicial = arbol.principales[0];
    const ramaExito = inicial.ramas.find((r) => r.id === 'obj-0');
    expect(ramaExito?.prob).toBeCloseTo(0.04);
    expect(ramaExito?.siguienteAccion).toBe('Orb of Augmentation');
  });
});
