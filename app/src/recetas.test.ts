import { beforeAll, describe, expect, it } from 'vitest';
import { parsearItem } from './item';
import { buscarForja, buscarPasivas, cargarRecetas, costeMateriales, forjaDelItem, materialesDePasiva, otrosOrdenes, pasivasDelItem, type Recetas } from './recetas';

let r: Recetas;
beforeAll(async () => { r = await cargarRecetas(); });

const amuleto = (linea: string) => parsearItem(`Item Class: Amulets\nRarity: Rare\nBlood Choker\nGold Amulet\n--------\nItem Level: 80\n--------\n${linea}\n--------\n+30 to maximum Life\n`)!;
const item = (rareza: string, nombre: string, base = '') => ({ rareza, nombre, base }) as Parameters<typeof forjaDelItem>[0];

describe('recetas de Craft', () => {
  it('trae las pasivas con tres emociones y las recetas con materiales', () => {
    expect(r.pasivas).toHaveLength(963);
    expect(r.pasivas.every((p) => p.nombre && p.emociones.length === 3 && p.emociones.every(Boolean))).toBe(true);
    // Un orden, una pasiva.
    expect(new Set(r.pasivas.map((p) => p.emociones.join('|'))).size).toBe(963);
    expect(r.forja).toHaveLength(780);
    expect(r.forja.every((f) => f.base && f.resultado && f.materiales.length && f.materiales.every((m) => m.nombre && m.cantidad > 0))).toBe(true);
  });

  it('busca pasivas por nombre, también en español y sin tildes, y por efecto', () => {
    const p = r.pasivas.find((x) => /[áéíóú]/.test(x.nombreEs))!;
    expect(buscarPasivas(r.pasivas, p.nombre.toUpperCase())[0].nombre).toBe(p.nombre);
    expect(buscarPasivas(r.pasivas, p.nombreEs.normalize('NFD').replace(/\p{M}/gu, ''))).toContain(p);
    expect(buscarPasivas(r.pasivas, p.efecto.split('\n')[0])).toContain(p);
    expect(buscarPasivas(r.pasivas, 'zzzz')).toEqual([]);
  });

  it('las emociones se buscan en su sitio, y con otro orden se dice qué saldría', () => {
    const p = r.pasivas.find((x) => new Set(x.emociones).size === 3)!;
    expect(buscarPasivas(r.pasivas, '', p.emociones)).toEqual([p]);
    expect(buscarPasivas(r.pasivas, '', ['', p.emociones[1], '']).every((x) => x.emociones[1] === p.emociones[1])).toBe(true);
    const otras = otrosOrdenes(r.pasivas, p.emociones);
    expect(otras).not.toContain(p);
    expect(otras.every((x) => [...x.emociones].sort().join() === [...p.emociones].sort().join())).toBe(true);
    expect(otrosOrdenes(r.pasivas, [p.emociones[0], '', ''])).toEqual([]);
  });

  it('reconoce la pasiva que ya lleva el amuleto', () => {
    const { nombre } = r.pasivas[10];
    expect(pasivasDelItem(amuleto(`Allocates ${nombre} (enchant)`), r.pasivas).map((p) => p.nombre)).toEqual([nombre]);
    expect(pasivasDelItem(amuleto('+5 to Strength (implicit)'), r.pasivas)).toEqual([]);
  });

  it('para un único solo salen sus recetas; para los demás, las de la base', () => {
    const unico = r.forja.find((f) => f.unico)!;
    expect(forjaDelItem(item('Unique', unico.unico, unico.base), r.forja)).toContain(unico);
    expect(forjaDelItem(item('Unique', 'No existe', unico.base), r.forja)).toEqual([]);
    const normal = r.forja.find((f) => !f.unico)!;
    expect(forjaDelItem(item('Rare', 'Blood Shell', normal.base), r.forja).every((f) => !f.unico && f.base === normal.base)).toBe(true);
    expect(buscarForja(r.forja, unico.unico)).toContain(unico);
  });

  it('suma el coste con las repetidas y no da total si falta un precio', () => {
    const p = { ...r.pasivas[0], emociones: ['A', 'B', 'A'] };
    expect(materialesDePasiva(p)).toEqual([{ nombre: 'A', cantidad: 2 }, { nombre: 'B', cantidad: 1 }]);
    expect(costeMateriales(materialesDePasiva(p), (n) => (n === 'A' ? 2 : 5))).toEqual({ total: 9, sinPrecio: [] });
    expect(costeMateriales(materialesDePasiva(p), (n) => (n === 'A' ? 2 : undefined))).toEqual({ sinPrecio: ['B'] });
  });
});
