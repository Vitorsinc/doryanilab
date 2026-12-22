// Tabla «Probabilidad y coste esperado por método» de Afijos: todo lo que puede dar el mod elegido.
import { tx } from '../i18n';
import { esEsenciaDeRaro, formatearIntentos, formatearProbabilidad } from '../crafteo';
import type { MetodoObjetivo } from '../planificador';

/** Filas que se ven sin pulsar «Ver todos». */
export const FILAS_METODOS = 10;

export interface OpcionesMetodos {
  icono: (moneda: string) => string;
  /** HTML del coste en la divisa que toque. */
  coste: (primaria: number) => string;
  todos: boolean;
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Qué le hace al item el material principal del método. */
export function efectoMetodo(m: Pick<MetodoObjetivo, 'monedas'>): string {
  // En una base normal, primero va el Transmutation y lo que cuenta es lo de después.
  const [primera, segunda] = m.monedas;
  const n = primera === 'Orb of Transmutation' && segunda ? segunda : primera;
  if (/Transmutation$/.test(n)) return tx('Convierte la base normal en mágica con 1 modificador');
  if (/Augmentation$/.test(n)) return tx('Añade 1 modificador al hueco libre del item mágico');
  if (/Regal Orb$/.test(n)) return tx('Convierte el item mágico en raro y añade 1 modificador');
  if (/Alchemy$/.test(n)) return tx('Convierte el item en raro con 4 modificadores nuevos');
  if (/Exalted Orb$/.test(n)) return tx('Añade 1 modificador aleatorio a un hueco libre');
  if (/Chaos Orb$/.test(n)) return tx('Quita 1 mod explícito no fracturado al azar y añade 1 nuevo');
  if (/ (Jawbone|Rib|Collarbone|Cranium)$/.test(n)) return tx('Añade un mod a elegir entre tres; una sola vez por item');
  if (/^Bloodvial /.test(n)) return tx('Cambia un sufijo por un Bloodmark, que queda fijo');
  if (/ (Iron|Hide|Gold|Bloodstone)$/.test(n)) return tx('Cambia los mods marcados por otros del mismo lado, que quedan fijos');
  return esEsenciaDeRaro(n) ? tx('Quita 1 mod al azar y añade el suyo') : tx('Convierte el item mágico en raro y añade el suyo');
}

export function filasMetodosHtml(metodos: MetodoObjetivo[], op: OpcionesMetodos): string {
  const filas = op.todos ? metodos : metodos.slice(0, FILAS_METODOS);
  const html = filas.map((m) => `
    <tr>
      <td class="c-currency" style="font-weight: 600;">
        <span class="item-cell">${[...new Set(m.monedas)].map(op.icono).join('')}<span>${esc(m.nombre)}</span></span>
      </td>
      <td class="c-muted">${esc(efectoMetodo(m))}</td>
      <td class="ta-r num c-mod" style="font-weight: 600;">${esc(formatearProbabilidad(m.prob))}</td>
      <td class="ta-r num">${esc(formatearIntentos(1 / m.prob))}</td>
      <td class="ta-r num" style="color: var(--text-strong);">${m.costeEsperado !== undefined ? op.coste(m.costeEsperado) : '<span class="c-muted">—</span>'}</td>
    </tr>`).join('');
  if (metodos.length <= FILAS_METODOS) return html;
  const boton = op.todos ? tx('Ver menos') : tx`Ver todos (${metodos.length})`;
  return `${html}<tr><td colspan="5" class="ta-c"><button type="button" id="craft-real-todos">${boton}</button></td></tr>`;
}
