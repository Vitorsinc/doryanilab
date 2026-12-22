import { expect, it } from 'vitest';
import { tarjetaHtml } from './tarjetas-vista';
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
