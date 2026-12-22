import { describe, expect, it } from 'vitest';
import { CADUCA_MS, aplicarEvento, leerOferta, lineaDe, quitarCaducados, siguientePaso, type EventoChat, type Trato } from './whispers';

const TEXTO = 'Hi, I would like to buy your Dusk Loop, Sapphire Ring listed for 2 divine in Rise of the Abyssal (stash tab "~b/o 2 "; position: left 4, top 7)';
const oferta = (jugador: string, texto = TEXTO, recibida = true): EventoChat => ({ tipo: 'oferta', recibida, jugador, texto });

describe('leerOferta', () => {
  it('lee objeto, precio, liga y sitio', () => {
    expect(leerOferta(TEXTO)).toEqual({
      objeto: 'Dusk Loop, Sapphire Ring', precio: { cantidad: '2', divisa: 'divine' }, liga: 'Rise of the Abyssal',
      sitio: { pestaña: '~b/o 2 ', columna: 4, fila: 7 },
    });
  });
  it('no confunde un «in» del nombre con la liga', () => {
    expect(leerOferta('Hi, I would like to buy your Fire in the Hole listed for 1.5 exalted in Standard')).toEqual({
      objeto: 'Fire in the Hole', precio: { cantidad: '1.5', divisa: 'exalted' }, liga: 'Standard',
    });
  });
  it('acepta ofertas sin precio, con texto añadido e intercambios', () => {
    expect(leerOferta('Hi, I would like to buy your Grim Ring in Standard (stash tab "a (b)"; position: left 1, top 2) offer 1 div')).toEqual({
      objeto: 'Grim Ring', liga: 'Standard', sitio: { pestaña: 'a (b)', columna: 1, fila: 2 },
    });
    expect(leerOferta("Hi, I'd like to buy your 10 Greater Rune for my 3 Divine Orb in Standard.")).toEqual({
      objeto: '10 Greater Rune', precio: { cantidad: '3', divisa: 'Divine Orb' }, liga: 'Standard',
    });
  });
  it('ignora lo demás', () => {
    expect(leerOferta('hola, ¿sigue a la venta?')).toBeUndefined();
  });
});

describe('aplicarEvento', () => {
  const uno = aplicarEvento([], oferta('Ana'), 1000);
  it('las nuevas van al final y las repetidas no se duplican', () => {
    const dos = aplicarEvento(uno, oferta('Luis', TEXTO, false), 2000);
    expect(dos.map((t) => [t.id, t.tipo, t.jugador])).toEqual([[1, 'venta', 'Ana'], [2, 'compra', 'Luis']]);
    const otra = aplicarEvento(dos, oferta('ana'), 3000);
    expect(otra.map((t) => [t.jugador, t.veces, t.hora])).toEqual([['Ana', 2, 3000], ['Luis', 1, 2000]]);
  });
  it('sigue quién está en tu zona', () => {
    const dentro = aplicarEvento(uno, { tipo: 'presencia', jugador: 'Ana', dentro: true }, 0);
    expect(dentro[0].presente).toBe(true);
    expect(siguientePaso(uno[0])).toBe('invitar');
    expect(siguientePaso(dentro[0])).toBe('comerciar');
    expect(aplicarEvento(dentro, { tipo: 'zona' }, 0)[0].presente).toBe(false);
  });
  it('un mensaje que no es una oferta no crea tarjeta', () => {
    expect(aplicarEvento(uno, oferta('Luis', 'I like to buy your soul'), 0)).toEqual(uno);
  });
  it('caducan', () => {
    expect(quitarCaducados(uno, 1000 + CADUCA_MS - 1)).toHaveLength(1);
    expect(quitarCaducados(uno, 1000 + CADUCA_MS)).toHaveLength(0);
  });
});

it('cada botón envía una sola línea', () => {
  const t = { tipo: 'compra', presente: false } as Trato;
  expect(siguientePaso(t)).toBe('escondite');
  expect(lineaDe('escondite', 'Ana')).toBe('/hideout Ana');
  expect(lineaDe('gracias', 'Ana')).toBe('@Ana thanks!');
  expect(lineaDe('salir', 'Ana')).toBe('/leave');
});
