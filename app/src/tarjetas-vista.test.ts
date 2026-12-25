import { expect, it } from 'vitest';
import { envejecerAvisos, favoritosHtml, ponerAvisos, tarjetaHtml, VIDA_AVISO_MS } from './tarjetas-vista';
import { aplicarEvento } from './whispers';

const [t] = aplicarEvento([], {
  tipo: 'oferta', recibida: true, jugador: 'Ana',
  texto: 'Hi, I would like to buy your <img onerror=x> listed for 2 divine in Standard (stash tab "<b>"; position: left 4, top 7)',
}, 0);

it('escapa lo que escribe otro jugador y resalta el paso que toca', () => {
  const html = tarjetaHtml(t, 120_000, ['Sold <i>'], new Map(), { abierta: true });
  expect(html).not.toMatch(/<img|<b>|<i>/);
  expect(html).toContain('columna 4, fila 7');
  expect(html).toContain('2 min');
  expect(html).toMatch(/is-paso" data-accion="invitar"/);
  expect(html).toContain('data-respuesta="0"');
});
it('sin respuestas rápidas no hay botón de responder', () => {
  expect(tarjetaHtml(t, 0, [], new Map())).not.toContain('data-accion="respuesta"');
});

const aviso = (nombre: string, icono?: string) => ({ liga: 'Liga', nombre, precio: '12 ex', objetivo: '≤ 15 ex', icono });

it('el aviso de favorito lleva precio y objetivo con su icono, y escapa lo demás', () => {
  const html = favoritosHtml([aviso('<b>x', 'https://malo.example/a.png')], () => 'data:image/png;base64,AA');
  expect(html).not.toMatch(/<b>x|malo\.example/);
  expect(html.match(/class="moneda"/g)).toHaveLength(2);
  expect(html).toContain('objetivo ≤');
  expect(favoritosHtml([aviso('A', 'https://assets.poe.ninja/a.png')])).toContain('src="https://assets.poe.ninja/a.png"');
});
it('enseña como mucho tres avisos y cuenta el resto', () => {
  const html = favoritosHtml(['A', 'B', 'C', 'D', 'E'].map((n) => aviso(n)));
  expect(html.match(/data-cerrar-favorito/g)).toHaveLength(3);
  expect(html).toContain('y 2 más');
});
it('los avisos caducan por tiempo a la vista y se quitan al dejar el objetivo o cambiar de liga', () => {
  const dos = ponerAvisos([], { liga: 'Liga', nuevos: [aviso('A'), aviso('B')], vigentes: ['A', 'B'] });
  expect(envejecerAvisos(dos, VIDA_AVISO_MS - 1)).toHaveLength(2);
  expect(envejecerAvisos(envejecerAvisos(dos, VIDA_AVISO_MS - 1), 1)).toEqual([]);
  expect(ponerAvisos(dos, { liga: 'Liga', nuevos: [], vigentes: ['B'] }).map((a) => a.nombre)).toEqual(['B']);
  expect(ponerAvisos(dos, { liga: 'Otra', nuevos: [], vigentes: ['A'] })).toEqual([]);
});
