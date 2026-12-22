// Pestañas «Instilling» y «Runeforging» de Crafteo: buscador de recetas con sus materiales y lo que cuestan.
import { tx } from '../i18n';
import type { Item } from '../item';
import { imagenesMonedas, type IconoMoneda } from '../plan-calculo';
import {
  buscarForja, buscarPasivas, cargarRecetas, costeMateriales, forjaDelItem, materialesDePasiva, otrosOrdenes, pasivasDelItem,
  type Material, type Pasiva, type RecetaForja, type Recetas,
} from '../recetas';
import './recetas-vista.css';

export interface OpcionesRecetas {
  icono: IconoMoneda;
  precio: (nombre: string) => number | undefined;
  formatear: (valor: number) => string;
  /** Carga los precios de poe.ninja si aún no están. */
  preparar: () => Promise<void>;
}

/** Filas que se pintan: con más, buscar es más rápido que bajar. */
export const MAXIMO_FILAS = 40;

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const materialHtml = (m: Material, op: OpcionesRecetas): string =>
  `<span class="rec-material">${imagenesMonedas([m.nombre], op.icono)}${m.cantidad > 1 ? `<b class="num">${m.cantidad}×</b> ` : ''}${esc(m.nombre)}</span>`;

function costeHtml(materiales: Material[], op: OpcionesRecetas): string {
  const { total, sinPrecio } = costeMateriales(materiales, op.precio);
  return total !== undefined
    ? `<strong class="num">${esc(op.formatear(total))}</strong>`
    : `<span class="c-muted" title="${tx`Sin precio en poe.ninja: ${esc(sinPrecio.join(', '))}`}">${tx`sin precio`}</span>`;
}

const masHtml = (n: number): string => (n > MAXIMO_FILAS ? `<p class="rec-nota">${tx`Hay ${n - MAXIMO_FILAS} más: escribe algo para acotar.`}</p>` : '');

function filaPasiva(p: Pasiva, op: OpcionesRecetas): string {
  const es = p.nombreEs !== p.nombre ? ` <span class="c-muted">${esc(p.nombreEs)}</span>` : '';
  return `<tr>
    <td><strong>${esc(p.nombre)}</strong>${es}${p.exclusiva ? ` <span class="tag" title="${tx`No está en el árbol de pasivas`}">${tx`solo amuleto`}</span>` : ''}
      <div class="c-mod rec-efecto">${p.efecto.split('\n').map(esc).join('<br>')}</div></td>
    <td><ol class="rec-orden">${p.emociones.map((e) => `<li>${materialHtml({ nombre: e, cantidad: 1 }, op)}</li>`).join('')}</ol></td>
    <td class="ta-r">${costeHtml(materialesDePasiva(p), op)}</td>
  </tr>`;
}

const tablaPasivas = (filas: string): string => `<div class="table-wrap"><table class="poe-table">
  <thead><tr><th>${tx`Pasiva`}</th><th>${tx`Emociones, en este orden`}</th><th class="ta-r">${tx`Coste`}</th></tr></thead><tbody>${filas}</tbody></table></div>`;

export interface FiltroPasivas { texto: string; emociones: string[]; baratas: boolean }

export function instillingHtml(r: Recetas, f: FiltroPasivas, item: Item | null, op: OpcionesRecetas): string {
  const puestas = item?.clase === 'Amulets' ? pasivasDelItem(item, r.pasivas) : [];
  let lista = buscarPasivas(r.pasivas, f.texto, f.emociones);
  if (f.baratas) {
    const coste = new Map(lista.map((p) => [p, costeMateriales(materialesDePasiva(p), op.precio).total ?? Infinity]));
    lista = lista.sort((a, b) => { const x = coste.get(a)!, y = coste.get(b)!; return x === y ? 0 : x - y; });
  }
  const otras = lista.length ? [] : otrosOrdenes(r.pasivas, f.emociones);
  return `${puestas.length ? `<p class="rec-nota">${tx`El amuleto copiado ya lleva ${esc(puestas.map((p) => p.nombre).join(', '))}. Lo normal es que la nueva la sustituya, pero GGG no lo confirma.`}</p>` : ''}
    ${lista.length ? tablaPasivas(lista.slice(0, MAXIMO_FILAS).map((p) => filaPasiva(p, op)).join('')) : `<p class="rec-nota">${tx`Ninguna pasiva coincide.`}</p>`}
    ${otras.length ? `<p class="rec-nota">${tx`Con esas emociones en otro orden:`}</p>${tablaPasivas(otras.map((p) => filaPasiva(p, op)).join(''))}` : ''}
    ${masHtml(lista.length)}`;
}

const filaForja = (r: RecetaForja, op: OpcionesRecetas): string => `<tr>
  <td>${r.unico ? `<strong class="c-unique">${esc(r.unico)}</strong> <span class="c-muted">${esc(r.base)}</span>` : `<strong>${esc(r.base)}</strong>`}</td>
  <td>${esc(r.resultado)}</td>
  <td><div class="rec-materiales">${r.materiales.map((m) => materialHtml(m, op)).join('')}</div></td>
  <td class="ta-r">${costeHtml(r.materiales, op)}</td>
</tr>`;

const tablaForja = (lista: RecetaForja[], op: OpcionesRecetas): string => `<div class="table-wrap"><table class="poe-table">
  <thead><tr><th>${tx`Item`}</th><th>${tx`Resultado`}</th><th>${tx`Materiales`}</th><th class="ta-r">${tx`Coste`}</th></tr></thead>
  <tbody>${lista.map((r) => filaForja(r, op)).join('')}</tbody></table></div>`;

export function forjaHtml(r: Recetas, texto: string, item: Item | null, op: OpcionesRecetas): string {
  const suyas = texto.trim() ? [] : forjaDelItem(item, r.forja);
  if (suyas.length) {
    const aviso = item?.corrupto ? `<p class="rec-nota c-warn">${tx`El item copiado está corrupto: no se puede mejorar.`}</p>` : '';
    return `<p class="rec-nota">${tx`Para el item copiado. Escribe arriba para buscar otro.`}</p>${aviso}${tablaForja(suyas, op)}`;
  }
  const lista = buscarForja(r.forja, texto);
  return lista.length ? tablaForja(lista.slice(0, MAXIMO_FILAS), op) + masHtml(lista.length) : `<p class="rec-nota">${tx`Ninguna receta coincide.`}</p>`;
}

export function crearRecetas(huecos: { instilling: HTMLElement; forja: HTMLElement }, op: OpcionesRecetas) {
  let recetas: Recetas | null = null;
  let item: Item | null = null;
  let pedido = false;
  const lista = (hueco: HTMLElement) => hueco.querySelector<HTMLElement>('[data-rec="lista"]');

  function pintar(): void {
    if (!recetas) return;
    const campo = (nombre: string) => huecos.instilling.querySelector<HTMLInputElement>(`[name="${nombre}"]`)!;
    lista(huecos.instilling)!.innerHTML = instillingHtml(recetas, {
      texto: campo('texto').value, emociones: [0, 1, 2].map((i) => campo(`emocion${i}`).value), baratas: campo('baratas').checked,
    }, item, op);
    lista(huecos.forja)!.innerHTML = forjaHtml(recetas, huecos.forja.querySelector<HTMLInputElement>('[name="texto"]')!.value, item, op);
  }

  function montar(r: Recetas): void {
    const opciones = r.emociones.map((e) => `<option>${esc(e)}</option>`).join('');
    huecos.instilling.innerHTML = `<div class="panel-title">${tx`Instilling de amuletos`}</div>
      <p class="rec-nota">${tx`Tres Liquid Emotions ponen una pasiva en un amuleto. El orden importa: con otro sale otra pasiva, o ninguna.`}</p>
      <div class="rec-filtros">
        <input type="search" name="texto" placeholder="${tx`Pasiva o efecto`}" aria-label="${tx`Pasiva o efecto`}">
        ${[0, 1, 2].map((i) => `<select name="emocion${i}" aria-label="${tx`Emoción ${i + 1}`}"><option value="">${tx`Emoción ${i + 1}`}</option>${opciones}</select>`).join('')}
        <label><input type="checkbox" name="baratas"> ${tx`Más baratas primero`}</label>
      </div><div data-rec="lista"></div>`;
    huecos.forja.innerHTML = `<div class="panel-title">Runeforging</div>
      <p class="rec-nota">${tx`Mejora la base de un item con Verisium. Hay que tener la mejora desbloqueada en el juego, y aquí no se calculan las propiedades finales. Recetas de poe2db.`}</p>
      <div class="rec-filtros"><input type="search" name="texto" placeholder="${tx`Base o único`}" aria-label="${tx`Base o único`}"></div>
      <div data-rec="lista"></div>`;
    for (const h of [huecos.instilling, huecos.forja]) {
      h.addEventListener('input', pintar);
    }
  }

  return {
    /** Al abrir una de las dos pestañas: carga datos y precios la primera vez. */
    async abrir(): Promise<void> {
      if (pedido) return;
      pedido = true;
      try {
        const r = await cargarRecetas();
        montar(r);
        recetas = r;
        pintar();
        await op.preparar();
        pintar();
      } catch (e) {
        pedido = false;
        huecos.instilling.textContent = huecos.forja.textContent = tx`No se han podido cargar las recetas: ${String(e)}`;
      }
    },
    /** Item copiado: se usa para enseñar primero lo suyo. */
    mostrar(nuevo: Item | null): void {
      item = nuevo;
      pintar();
    },
  };
}
