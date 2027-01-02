// Pestaña Craft › Recetas › Forgemarks: probabilidad y coste medio de cada Forgemark para un mod del item.
import { afijosDistintos, formatearIntentos, formatearProbabilidad, notaPesos, type EstadoCrafteo, type ModPob, type TipoAfijoPob } from '../crafteo';
import { costeMedioReforja, probabilidadReforja, type Reforja } from '../forgemarks';
import { tx } from '../i18n';
import { imagenesMonedas, type IconoMoneda } from '../plan-calculo';
import { forjaDeClase, NIVEL_MAX_FORJA_BASE } from '../planificador';
import { conIcono, detalleHtml } from './plan-vista';
import './recetas-vista.css';

export interface OpcionesForgemarks {
  icono: IconoMoneda;
  precio: (nombre: string) => number | undefined;
  formatear: (valor: number) => string;
}

export interface EleccionForgemarks {
  /** Posición del mod marcado entre los del item. */
  marcado: number;
  grupo: string;
  /** Nivel del peor tier que vale; 0 = cualquiera. */
  nivel: number;
  /** Lo que escribe el usuario por el item base. */
  base: string;
  divisa: string;
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DIVISAS = ['Exalted Orb', 'Divine Orb'];
const linea = (m: ModPob): string => m.lineas.join(', ');
/** El mod sin sus números, para nombrar el grupo entero. */
const sinRolls = (m: ModPob): string => linea(m).replace(/\(-?\d[^)]*\)|\d+(\.\d+)?/g, '#');

/** Los afijos del item que se pueden marcar, con su lado. */
export function marcables(c: EstadoCrafteo): Array<{ texto: string; lado: TipoAfijoPob; grupo?: string }> {
  return afijosDistintos(c.emparejados).flatMap((e) => {
    const lado = e.modPob?.tipo ?? (e.afijo === 'prefix' ? 'Prefix' : e.afijo === 'suffix' ? 'Suffix' : undefined);
    const texto = c.emparejados.filter((x) => x === e || (e.hibridoId !== undefined && x.hibridoId === e.hibridoId)).map((x) => x.mod.texto).join(', ');
    return lado ? [{ texto, lado, grupo: e.modPob?.grupo }] : [];
  });
}

const nota = (texto: string, aviso = false): string => `<p class="rec-nota${aviso ? ' c-warn' : ''}">${texto}</p>`;
const opcion = (valor: string | number, texto: string, elegido: string | number): string =>
  `<option value="${esc(valor)}"${valor === elegido ? ' selected' : ''}>${esc(texto)}</option>`;

/** La pantalla entera; ajusta `sel` a lo que de verdad se puede elegir. */
export function forgemarksHtml(c: EstadoCrafteo | null, sel: EleccionForgemarks, op: OpcionesForgemarks): string {
  if (!c) return nota(tx`Copia un item o elige una base para comparar sus Forgemarks.`);
  const forja = forjaDeClase(c.item.clase);
  if (!forja) return nota(tx`Esta clase de item no admite Forgemarks.`);
  if (c.item.corrupto) return nota(tx`El item está corrupto: no se puede reforjar.`, true);
  if (c.emparejados.some((e) => e.mod.tipo === 'fractured')) return nota(tx`El item ya tiene un mod fracturado: no admite Forgemarks.`, true);
  const mods = marcables(c);
  if (!mods.length) return nota(tx`El item no tiene mods que marcar.`);
  if (!(sel.marcado >= 0 && sel.marcado < mods.length)) sel.marcado = 0;
  const marcado = mods[sel.marcado];
  const nivelItem = c.item.nivelItem ?? c.modsPob.nivelItem;
  const reforja: Reforja = {
    pool: c.modsPob.pool, lado: marcado.lado, nivelItem,
    ocupados: new Set(mods.flatMap((m, i) => (i !== sel.marcado && m.grupo ? [m.grupo] : []))),
  };
  // Los mods que pueden salir, cada uno con sus tiers del peor al mejor.
  const grupos = new Map<string, ModPob[]>();
  for (const m of c.modsPob.pool) {
    if (m.tipo !== reforja.lado || m.peso <= 0 || m.nivel > nivelItem || reforja.ocupados.has(m.grupo)) continue;
    grupos.set(m.grupo, [...(grupos.get(m.grupo) ?? []), m].sort((a, b) => a.nivel - b.nivel));
  }
  if (!grupos.size) return nota(tx`Ningún mod puede salir en ese hueco.`);
  if (!grupos.has(sel.grupo)) { sel.grupo = [...grupos.keys()][0]; sel.nivel = 0; }
  const tiers = grupos.get(sel.grupo)!;
  if (!tiers.some((m) => m.nivel === sel.nivel)) sel.nivel = 0;

  const divisa = op.precio(sel.divisa);
  const cantidad = Number(sel.base.replace(',', '.'));
  const base = sel.base.trim() && cantidad >= 0 && divisa !== undefined ? cantidad * divisa : undefined;
  const sinPrecio: string[] = [];
  const filas = forja.marcas.map(([nombre, minimo]) => {
    const titulo = `<td><span class="rec-material">${imagenesMonedas([nombre], op.icono)}<strong>${esc(nombre)}</strong></span>
      <div class="c-muted rec-efecto">${minimo ? tx`Mods de nivel ${minimo} o más` : tx`Cualquier nivel de mod`}</div></td>`;
    if (!minimo && nombre !== 'Raw Bloodstone' && nivelItem > NIVEL_MAX_FORJA_BASE) {
      return `<tr>${titulo}<td colspan="4" class="c-muted">${tx`Solo en items de nivel ${NIVEL_MAX_FORJA_BASE} o menos.`}</td></tr>`;
    }
    const prob = probabilidadReforja(reforja, minimo, sel.grupo, sel.nivel);
    const precio = op.precio(nombre);
    if (precio === undefined) sinPrecio.push(nombre);
    const coste = costeMedioReforja(prob, precio, base);
    const dinero = (v: number | undefined): string => (v === undefined ? '<span class="c-muted">—</span>' : conIcono(op.formatear(v), op.icono));
    return `<tr>${titulo}
      <td class="ta-r num">${formatearProbabilidad(prob)}</td>
      <td class="ta-r num">${prob ? formatearIntentos(1 / prob) : '—'}</td>
      <td class="ta-r num">${dinero(precio)}</td>
      <td class="ta-r num"><strong>${dinero(coste)}</strong></td></tr>`;
  }).join('');

  const desconocidos = mods.some((m, i) => i !== sel.marcado && !m.grupo);
  const pesos = notaPesos(c.modsPob.pesos);
  return `<div class="rec-filtros">
      <select name="marcado" aria-label="${tx`Mod que marcas`}" title="${tx`Mod que marcas`}">${mods.map((m, i) => opcion(i, `${m.lado === 'Prefix' ? 'P' : 'S'} · ${m.texto}`, sel.marcado)).join('')}</select>
      <span class="c-muted">→</span>
      <select name="grupo" aria-label="${tx`Mod que buscas`}" title="${tx`Mod que buscas`}">${[...grupos].map(([g, t]) => opcion(g, sinRolls(t[t.length - 1]), sel.grupo)).join('')}</select>
      <select name="nivel" aria-label="${tx`Tier mínimo`}" title="${tx`Tier mínimo`}">${opcion(0, tx('Cualquier tier'), sel.nivel)}${tiers.slice(1).map((m, i) => opcion(m.nivel, i === tiers.length - 2 ? `T1: ${linea(m)}` : tx`T${tiers.length - 1 - i} o mejor: ${linea(m)}`, sel.nivel)).join('')}</select>
      ${detalleHtml(tx('Cómo funciona'), tx`El Forgemark cambia el mod marcado por otro al azar del mismo lado, que queda fracturado: un solo reforge por item. El grupo del mod quitado puede volver a salir. Aquí se calcula marcando un solo mod. Reglas de webs de la comunidad, sin comprobar en el juego.`)}
    </div>
    <div class="rec-filtros">
      <label for="forgemarks-base">${tx`Coste del item base`}</label>
      <input id="forgemarks-base" type="number" name="base" min="0" step="any" value="${esc(sel.base)}" placeholder="${tx`opcional`}">
      <select name="divisa" aria-label="${tx`Divisa del coste del item base`}">${DIVISAS.map((d) => opcion(d, d, sel.divisa)).join('')}</select>
    </div>
    <div class="table-wrap"><table class="poe-table">
      <thead><tr><th>${tx`Forgemark`}</th><th class="ta-r">${tx`Probabilidad`}</th><th class="ta-r">${tx`Intentos`}</th><th class="ta-r">${tx`Precio`}</th><th class="ta-r">${tx`Coste medio`}</th></tr></thead>
      <tbody>${filas}</tbody></table></div>
    ${nota(`${base !== undefined ? tx`El coste medio incluye el material y un item base por intento.` : tx`El coste medio no incluye el item base: cada intento gasta uno.`} ${tx`Precios de poe.ninja.`} <span class="tag" title="${esc(pesos.nota)}">${esc(pesos.etiqueta)}</span>`)}
    ${sinPrecio.length ? nota(tx`Sin precio en poe.ninja: ${esc(sinPrecio.join(', '))}`, true) : ''}
    ${desconocidos ? nota(tx`Algún mod del item no se reconoce: no se descuenta su grupo de lo que puede salir.`, true) : ''}`;
}

export function crearForgemarks(hueco: HTMLElement, op: OpcionesForgemarks) {
  let crafteo: EstadoCrafteo | null = null;
  const sel: EleccionForgemarks = { marcado: 0, grupo: '', nivel: 0, base: '', divisa: DIVISAS[0] };
  const pintar = (): void => { hueco.innerHTML = forgemarksHtml(crafteo, sel, op); };

  hueco.addEventListener('change', (e) => {
    const campo = e.target as HTMLInputElement | HTMLSelectElement;
    if (campo.name === 'marcado') sel.marcado = Number(campo.value);
    else if (campo.name === 'grupo') sel.grupo = campo.value;
    else if (campo.name === 'nivel') sel.nivel = Number(campo.value);
    else if (campo.name === 'base') sel.base = campo.value;
    else if (campo.name === 'divisa') sel.divisa = campo.value;
    else return;
    pintar();
  });
  pintar();

  return {
    mostrar(nuevo: EstadoCrafteo | null): void {
      if (nuevo?.item.texto !== crafteo?.item.texto) { sel.marcado = 0; sel.grupo = ''; sel.nivel = 0; }
      crafteo = nuevo;
      // Repintar cerraría el desplegable o borraría lo que se está escribiendo.
      if (!hueco.contains(document.activeElement)) pintar();
    },
  };
}
