import { describe, expect, it } from 'vitest';
import {
  borrarSesion,
  recuperarSesiones,
  registrarSesion,
  resumenSesiones,
  sesionesDeRango,
  type SesionGuardada,
  type ValoresSesion,
} from './historico-sesiones';
import type { MapaGuardado } from './historico-mapas';
import type { LootSesion } from './loot';
import type { DatosSesion } from './sesion';

const hora = (min: number) => `2026/12/30 10:${String(min).padStart(2, '0')}:00`;
const area = (min: number, id: string, semilla = 1) => ({ hora: hora(min), area: id, nivel: 79, semilla });
const datos: DatosSesion = {
  inicio: hora(0),
  fin: hora(20),
  areas: [area(0, 'HideoutShoreline'), area(2, 'MapMausoleum'), area(10, 'HideoutShoreline')],
  muertes: [{ hora: hora(5), nombre: 'Yo' }],
};
const sinValores: ValoresSesion = { liga: '', primaria: '', loot: null, costeDe: () => undefined, beneficio: null };
const clave = 'MapMausoleum#1';
const loot: LootSesion = {
  porMapa: new Map([[clave, { valor: 10, objetos: [], dudosos: 0, sinIdentificar: 0, mapas: [clave] }]]),
  total: 10,
  cubiertos: new Set([clave]),
  ultimaLectura: null,
};
const medida: ValoresSesion = { liga: 'Liga', primaria: 'divine', loot, costeDe: () => 3, beneficio: 4 };

describe('registrarSesion', () => {
  it('guarda tiempos, mapas, muertes y dinero', () => {
    const [s] = registrarSesion([], datos, medida);
    expect(s.porTipo.mapas).toBe(480);
    expect(s.mapas).toEqual([{ clave, nombre: 'Mausoleum', nivel: 79, segundos: 480, muertes: 1, loot: 10, coste: 3 }]);
    expect([s.muertes, s.loot, s.neto, s.beneficio]).toEqual([1, 10, 7, 4]);
  });

  it('no pierde lo medido al releer la sesión sin valores, ni escribe de más', () => {
    const lista = registrarSesion([], datos, medida);
    const releida = registrarSesion(lista, datos, sinValores);
    expect(releida).toBe(lista);
  });

  it('actualiza los tiempos sin duplicar la sesión', () => {
    const lista = registrarSesion([], datos, medida);
    const [s, ...resto] = registrarSesion(lista, { ...datos, fin: hora(30) }, sinValores);
    expect(resto).toEqual([]);
    expect(s.finMs - s.inicioMs).toBe(30 * 60_000);
    expect(s.loot).toBe(10);
  });

  it('ignora abrir el juego y cerrarlo', () => {
    expect(registrarSesion([], { inicio: hora(0), fin: hora(2), areas: [], muertes: [] }, sinValores)).toEqual([]);
  });

  it('una sesión quitada no vuelve a salir del registro', () => {
    const lista = borrarSesion(registrarSesion([], datos, medida), datos.inicio);
    expect(recuperarSesiones(lista, [datos], [])).toBe(lista);
    expect(sesionesDeRango(lista, 'todo')).toEqual([]);
  });
});

describe('recuperarSesiones', () => {
  it('trae el loot y el coste que ya guardaba el histórico de mapas', () => {
    const historico: MapaGuardado[] = [{
      liga: 'Liga', primaria: 'divine', clave, area: 'MapMausoleum', nombre: 'Mausoleum', nivel: 79, inicioMs: 0, coste: 2,
      sesiones: { [datos.inicio]: { segundos: 480, muertes: 1, loot: { valor: 9, sinSumar: 0, mapas: [clave] } } },
    }];
    const [s] = recuperarSesiones([], [datos], historico);
    expect([s.liga, s.loot, s.neto, s.beneficio]).toEqual(['Liga', 9, 7, null]);
  });
});

describe('resumenSesiones', () => {
  it('no suma importes que no se pueden convertir', () => {
    const lista: SesionGuardada[] = registrarSesion([], datos, medida);
    expect(resumenSesiones(lista, () => undefined).loot).toBeNull();
    expect(resumenSesiones(lista, (v) => v * 2)).toMatchObject({ sesiones: 1, mapas: 1, muertes: 1, loot: 20, beneficio: 8 });
  });
});
