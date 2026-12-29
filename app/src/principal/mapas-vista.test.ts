import { describe, expect, it } from 'vitest';
import { ordenarFilasSesion, ordenarGruposHistorico, type FilaMapaSesion } from './mapas-vista';
import type { GrupoMapas } from '../historico-mapas';

const grupo = (g: string, extra: Partial<GrupoMapas> = {}): GrupoMapas => ({
  grupo: g,
  medidos: 3,
  segundos: 200,
  muertes: 0,
  loot: 2,
  conCoste: 3,
  coste: 0.5,
  neto: 1.5,
  netoHora: 27,
  lootHora: 36,
  sinSumar: 0,
  fiable: true,
  ...extra,
});

describe('mapas-vista ordenación', () => {
  it('ordena grupos del histórico por neto/h, muertes y nombre o nivel', () => {
    const lista = [
      grupo('Crypt', { muertes: 2, netoHora: 10 }),
      grupo('Augury', { muertes: 0, netoHora: 25 }),
      grupo('Mire', { muertes: 1, netoHora: null }),
    ];
    expect(ordenarGruposHistorico(lista, { col: 'netoHora', dir: 'desc' }).map((g) => g.grupo)).toEqual(['Augury', 'Crypt', 'Mire']);
    expect(ordenarGruposHistorico(lista, { col: 'muertes', dir: 'desc' }).map((g) => g.grupo)).toEqual(['Crypt', 'Mire', 'Augury']);
    expect(ordenarGruposHistorico(lista, { col: 'grupo', dir: 'asc' }).map((g) => g.grupo)).toEqual(['Augury', 'Crypt', 'Mire']);

    const porNivel = [grupo('80'), grupo('79'), grupo('81')];
    expect(ordenarGruposHistorico(porNivel, { col: 'grupo', dir: 'asc' }).map((g) => g.grupo)).toEqual(['79', '80', '81']);
  });

  it('ordena filas de sesión por tiempo, loot y neto', () => {
    const filas: FilaMapaSesion[] = [
      { mapa: { clave: 'a#1', area: 'a', nombre: 'A', nivel: 79, inicioMs: 100, segundos: 300, muertes: 1 }, loot: { valor: 2, mapas: ['a#1'], objetos: [], dudosos: 0, sinIdentificar: 0 }, coste: 1, neto: 1 },
      { mapa: { clave: 'b#2', area: 'b', nombre: 'B', nivel: 80, inicioMs: 200, segundos: 180, muertes: 0 }, loot: { valor: 5, mapas: ['b#2'], objetos: [], dudosos: 0, sinIdentificar: 0 }, coste: 1, neto: 4 },
    ];
    expect(ordenarFilasSesion(filas, { col: 'tiempo', dir: 'asc' }).map((f) => f.mapa.clave)).toEqual(['b#2', 'a#1']);
    expect(ordenarFilasSesion(filas, { col: 'neto', dir: 'desc' }).map((f) => f.mapa.clave)).toEqual(['b#2', 'a#1']);
  });
});
