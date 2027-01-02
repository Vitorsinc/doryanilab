import { describe, expect, it } from 'vitest';
import {
  agregarAlCarrito,
  agregarAlInventario,
  alertasConjunto,
  combinarInventario,
  crearPresetLoadout,
  duplicarPresetLoadout,
  eliminarDelInventario,
  eliminarPresetLoadout,
  parsearTextoItemInventario,
  quitarDelCarrito,
  renombrarPresetLoadout,
  resumenCosteCarrito,
} from './personaje-herramientas';

describe('personaje-herramientas', () => {
  it('crea, renombra, duplica y elimina presets de loadout sin borrar el único', () => {
    let lista = crearPresetLoadout([], 'Bossing', { itemSet: 2, skillSet: 2, treeSpec: 1 });
    expect(lista).toHaveLength(1);
    expect(lista[0].nombre).toBe('Bossing');
    expect(eliminarPresetLoadout(lista, lista[0].id)).toHaveLength(1);
    lista = renombrarPresetLoadout(lista, lista[0].id, 'Mapping');
    expect(lista[0].nombre).toBe('Mapping');
    lista = duplicarPresetLoadout(lista, lista[0].id);
    expect(lista).toHaveLength(2);
    expect(eliminarPresetLoadout(lista, lista[1].id)).toHaveLength(1);
  });

  it('mantiene un solo ítem por hueco en el carrito y suma costes por divisa', () => {
    let carrito = agregarAlCarrito([], {
      hueco: 'Ring 1',
      nombre: 'Anillo A',
      texto: 'Rarity: Rare\nAnillo A\nRuby Ring',
      precio: 2,
      divisa: 'divine',
      origen: 'trade',
    });
    carrito = agregarAlCarrito(carrito, {
      hueco: 'Ring 1',
      nombre: 'Anillo B',
      texto: 'Rarity: Rare\nAnillo B\nRuby Ring',
      precio: 3,
      divisa: 'divine',
      origen: 'trade',
    });
    carrito = agregarAlCarrito(carrito, {
      hueco: 'Amulet',
      nombre: 'Amuleto',
      texto: 'Rarity: Rare\nAmuleto\nSolar Amulet',
      precio: 50,
      divisa: 'exalted',
      origen: 'trade',
    });
    expect(carrito).toHaveLength(2);
    expect(carrito.find((i) => i.hueco === 'Ring 1')?.nombre).toBe('Anillo B');
    expect(resumenCosteCarrito(carrito)).toEqual([
      { divisa: 'divine', total: 3 },
      { divisa: 'exalted', total: 50 },
    ]);
    expect(quitarDelCarrito(carrito, 'Amulet')).toHaveLength(1);
  });

  it('detecta alertas de resistencias, atributos y espíritu en evaluación conjunta', () => {
    const alertas = alertasConjunto({
      aplicados: 2,
      base: { FireResist: 75, ColdResist: 75, LightningResist: 75, Str: 100, ReqStr: 90, SpiritUnreserved: 20 },
      despues: { FireResist: 62, FireResistMax: 75, ColdResist: 75, LightningResist: 75, Str: 80, ReqStr: 90, SpiritUnreserved: -10 },
    });
    expect(alertas).toEqual([
      'Res. Fuego baja a 62%',
      'Falta Str (80/90)',
      'Espíritu insuficiente (-10)',
    ]);
  });

  it('parsea texto de ítem para inventario y evita duplicados al combinar', () => {
    const item = parsearTextoItemInventario('Item Class: Rings\nRarity: Rare\nStorm Coil\nRuby Ring\n--------\n+40 to Life', 'Ring 1');
    expect(item).not.toBeNull();
    expect(item?.nombre).toBe('Storm Coil');
    expect(item?.base).toBe('Ruby Ring');
    expect(item?.rareza).toBe('RARE');
    const inv = agregarAlInventario([], item!);
    expect(agregarAlInventario(inv, item!)).toHaveLength(1);
    const combinado = combinarInventario(inv, [
      { id: 'pob:1', nombre: 'Storm Coil', base: 'Ruby Ring', rareza: 'RARE', texto: item!.texto },
      { id: 'pob:2', nombre: 'Otro', base: 'Gold Ring', rareza: 'RARE', texto: 'Rarity: Rare\nOtro\nGold Ring' },
    ]);
    expect(combinado).toHaveLength(2);
    expect(eliminarDelInventario(inv, item!.id)).toHaveLength(0);
  });
});

