import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  _reiniciarLoggerParaTests,
  formatearDetalle,
  iniciarLogger,
  logDebug,
  logError,
  logInfo,
  logWarn,
  vaciarLogs,
  type EntradaLog,
} from './logger';

afterEach(() => {
  _reiniciarLoggerParaTests();
  vi.useRealTimers();
});

describe('logger', () => {
  it('agrupa entradas info/warn/debug en un lote y prefija el origen', async () => {
    vi.useFakeTimers();
    const enviados: EntradaLog[][] = [];
    iniciarLogger('overlay', {
      capturarGlobales: false,
      enviar: async (lote) => {
        enviados.push(lote);
      },
    });

    logInfo('trade', 'Búsqueda iniciada');
    logWarn('trade', 'Rate limit cercano', { espera: 5 });
    logDebug('ocr', 'Ventana capturada');
    expect(enviados).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(450);
    expect(enviados).toHaveLength(1);
    expect(enviados[0]).toEqual([
      { nivel: 'info', modulo: 'overlay/trade', mensaje: 'Búsqueda iniciada' },
      { nivel: 'warn', modulo: 'overlay/trade', mensaje: 'Rate limit cercano: {"espera":5}' },
      { nivel: 'debug', modulo: 'overlay/ocr', mensaje: 'Ventana capturada' },
    ]);
  });

  it('envía errores inmediatamente sin esperar al temporizador', async () => {
    vi.useFakeTimers();
    const enviados: EntradaLog[][] = [];
    iniciarLogger('app', {
      capturarGlobales: false,
      enviar: async (lote) => {
        enviados.push(lote);
      },
    });

    logError('pob', 'Falló el cálculo', new Error('lua boom'));
    await Promise.resolve();
    expect(enviados).toHaveLength(1);
    expect(enviados[0][0].nivel).toBe('error');
    expect(enviados[0][0].modulo).toBe('app/pob');
    expect(enviados[0][0].mensaje).toContain('Falló el cálculo: Error: lua boom');
  });

  it('no falla si el enviador rechaza la promesa', async () => {
    iniciarLogger('app', {
      capturarGlobales: false,
      enviar: async () => {
        throw new Error('ipc caído');
      },
    });

    logInfo('red', 'prueba');
    await expect(vaciarLogs()).resolves.toBeUndefined();
  });

  it('formatea detalles de Error, objetos y cadenas largas acotadas', () => {
    expect(formatearDetalle(undefined)).toBe('');
    expect(formatearDetalle('texto   con\nsaltos')).toBe('texto con saltos');
    expect(formatearDetalle(new TypeError('dato nulo'))).toContain('TypeError: dato nulo');
    expect(formatearDetalle('x'.repeat(1200)).endsWith('…')).toBe(true);
  });
});
