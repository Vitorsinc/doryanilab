// Pestaña «Copiar un item» de Craft: cómo conseguir un item visto, con la ruta en fases, el siguiente orbe y lo que cuesta comprarlo.
import { PCT, tx } from '../i18n';
import './copia-vista.css';
import { formatearProbabilidad, poolCompleto, type EstadoCrafteo } from '../crafteo';
import type { Copia } from '../item-visto';
import { descripcionMoneda, imagenesMonedas, type DescripcionMoneda, type IconoMoneda } from '../plan-calculo';
import { estadoDeItem, faseDe, tiersObjetivo, type AccionFase, type FalloPlan, type FasePlan, type ObjetivoPlan, type ResultadoPlan } from '../planificador';
import type { Existencias } from '../stash-materiales';
import { conIcono, esc, esResultadoOk, ilvlDe, materialesHtml, pasoHtml, selectorUnidad, type Compra } from './plan-vista';

export type Ruta = 'minimo' | 'comodo';
type Calculo = ResultadoPlan | FalloPlan | 'calculando' | null;

export interface DatosCopia {
  copia: Copia;
  /** La base limpia de la que parte la ruta. */
  base: EstadoCrafteo;
  rutas: Record<Ruta, Calculo>;
  elegida: Ruta;
  /** El item copiado del juego, si es de esa base, y lo que toca hacer con él. */
  ahora?: { crafteo: EstadoCrafteo; resultado: Calculo };
  /** Lo que pedían por el item, en la divisa primaria. */
  precioVisto?: number;
  compra: Compra;
  /** Coste sin cada mod, según se calculan; undefined en el que no tiene ruta. */
  alternativas?: Array<number | undefined>;
  /** Apartados desplegados. */
  abiertos: ReadonlySet<string>;
  formatear: (valorPrimaria: number) => string;
  icono?: IconoMoneda;
  existencias?: Existencias;
  unidad?: string;
}

/** Parte de un material que tiene que llevarse una fase para salir en ella. */
const USO_MINIMO = 0.05;
const MAX_ACCIONES = 4;

/** «2.2» no dice nada: enteros y, desde 100, dos cifras. */
export const redondo = (n: number): number => (n < 100 ? Math.round(n) : Number(n.toPrecision(2)));

/** Orbes, esencias y huesos que se usan de media, sin los omens. */
export const orbesDe = (r: ResultadoPlan): number => r.consumo.reduce((a, c) => (c.moneda.startsWith('Omen of ') ? a : a + c.usos), 0);

/** La ruta de menos trabajo solo interesa si quita de verdad bastante. */
export function mereceComodo(minimo: ResultadoPlan, comodo: ResultadoPlan): boolean {
  if (minimo.basesMedias === undefined || comodo.basesMedias === undefined) return false;
  return comodo.basesMedias + orbesDe(comodo) <= 0.7 * (minimo.basesMedias + orbesDe(minimo));
}

/** «+(80-99) to maximum Life» → «maximum Life». */
export function nombreCorto(linea: string): string {
  const n = String.raw`[+-]?(?:\([^)]*\d[^)]*\)|\d+(?:\.\d+)?)%?`;
  return linea.replace(new RegExp(String.raw`^(?:Adds )?${n}(?: to ${n})?(?: to)? `), '');
}

function tierDe(d: DatosCopia, o: ObjetivoPlan) {
  const tiers = tiersObjetivo(poolCompleto(d.base.modsPob), o, ilvlDe(d.base));
  return tiers[Math.min(o.tierMin, tiers.length) - 1];
}
const lineaDe = (d: DatosCopia, o: ObjetivoPlan): string => tierDe(d, o)?.lineas.join(' / ') ?? o.grupo;
const cortoDe = (d: DatosCopia, o: ObjetivoPlan): string => (tierDe(d, o)?.lineas ?? [o.grupo]).map(nombreCorto).join(' / ');

const describe = (d: DatosCopia): DescripcionMoneda => (m) => descripcionMoneda(m, d.base.modsPob, ilvlDe(d.base));
const espera = (): string => `<span class="plan-calculando c-muted"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Calculando…`}</span></span>`;

const nombreAccion = (d: DatosCopia, a: { accion: string; monedas: string[] }): string =>
  `<strong class="copia-moneda">${imagenesMonedas(a.monedas, d.icono, describe(d))}${esc(a.accion)}</strong>`;

// ------------------------------------------------------------------ cómo conseguirlo

function rutaHtml(d: DatosCopia, ruta: Ruta, barato: boolean): string {
  const r = d.rutas[ruta];
  const titulo = ruta === 'minimo' ? tx('Gastar lo mínimo') : tx('Menos trabajo');
  let cuerpo: string;
  let precio = '';
  if (!esResultadoOk(r)) cuerpo = r && r !== 'calculando' ? `<span class="c-bad">${esc(r.error)}</span>` : espera();
  else {
    precio = conIcono(d.formatear(r.costeMedio), d.icono);
    const bases = r.basesMedias === undefined ? undefined : redondo(r.basesMedias + 1);
    cuerpo = bases === undefined
      ? `<span class="c-warn">${tx`Demasiado improbable para dar un rango.`}</span>`
      : `<span class="c-muted">${tx`3 de cada 4 veces, menos de ${conIcono(d.formatear(r.p75!), d.icono)}`}</span>
        <span>${tx`Bases: <b>${bases}</b> · Orbes: <b>${redondo(orbesDe(r))}</b>`}</span>`;
  }
  return `<button type="button" class="copia-opcion" data-copia="ruta" data-ruta="${ruta}" aria-pressed="${d.elegida === ruta}">
    <span class="copia-opcion-cab"><b>${titulo}</b><span class="cost-big num">${precio}</span></span>
    ${cuerpo}${barato ? `<span class="c-good">${tx`Lo más barato`}</span>` : ''}</button>`;
}

function comprarHtml(d: DatosCopia, precio: number | undefined, barato: boolean): string {
  const c = d.compra;
  const buscado = c.estado === 'lista';
  let nota = d.precioVisto !== undefined ? tx('Lo que piden por el que viste') : tx('No se sabe cuánto piden por él');
  if (c.estado === 'buscando') nota = tx('Buscando…');
  else if (c.estado === 'error') nota = c.mensaje;
  else if (buscado) nota = c.precio === undefined ? tx('Nadie vende uno igual ahora') : `${c.total} ${c.total === 1 ? tx('oferta') : tx('ofertas')}`;
  return `<div class="copia-opcion">
    <span class="copia-opcion-cab"><b>${tx`Comprarlo hecho`}</b><span class="cost-big num">${precio === undefined ? '—' : conIcono(d.formatear(precio), d.icono)}</span></span>
    <span class="${c.estado === 'error' ? 'c-bad' : 'c-muted'}">${esc(nota)}</span>
    <span class="copia-comprar">${barato ? `<span class="c-good">${tx`Lo más barato`}</span>` : ''}
      ${buscado && c.enlace ? `<a href="#" class="ninja-link" data-copia="enlace" data-url="${esc(c.enlace)}">${tx`abrir en el trade`}</a>` : ''}
      <button type="button" class="btn btn-sm" data-copia="comprar"${c.estado === 'buscando' ? ' disabled' : ''}>${tx`Buscar en el trade`}</button></span></div>`;
}

function opcionesHtml(d: DatosCopia): string {
  const { minimo, comodo } = d.rutas;
  const precio = d.compra.estado === 'lista' && d.compra.precio !== undefined ? d.compra.precio : d.precioVisto;
  const coste = esResultadoOk(minimo) ? minimo.costeMedio : undefined;
  const comparable = coste !== undefined && precio !== undefined;
  return `<div class="copia-opciones">
    ${rutaHtml(d, 'minimo', comparable && coste < precio)}
    ${comodo && esResultadoOk(minimo) ? rutaHtml(d, 'comodo', false) : ''}
    ${comprarHtml(d, precio, comparable && precio <= coste)}</div>`;
}

// ------------------------------------------------------------------ qué hacer ahora

function modsHtml(d: DatosCopia): string {
  const puestos = d.ahora ? estadoDeItem(d.ahora.crafteo, d.copia.plan.objetivos).estado.mascara : 0;
  return `<ul class="copia-mods">${d.copia.plan.objetivos.map((o, i) => {
    const hecho = (puestos & (1 << i)) !== 0;
    return `<li class="${hecho ? 'is-hecho' : ''}"><span class="afijo ${o.tipo === 'Prefix' ? 'prefix' : 'suffix'}">${o.tipo === 'Prefix' ? 'P' : 'S'}</span>
      <span>${esc(lineaDe(d, o))}</span>${o.tierMin > 1 ? `<small class="c-muted">${tx`o mejor`}</small>` : ''}${hecho ? `<span class="c-good" title="${tx`Ya lo lleva`}">✓</span>` : ''}</li>`;
  }).join('')}</ul>`;
}

function ahoraHtml(d: DatosCopia, fases: FasePlan[], fase: number): string {
  const r = d.ahora?.resultado;
  let titulo: string;
  let nota = '';
  if (!d.ahora) {
    const primera = fases[0]?.acciones[0];
    if (!primera) return '';
    titulo = tx`Usa ${nombreAccion(d, primera)}`;
    nota = tx`Empieza con un ${esc(d.base.item.base)} normal de nivel ${ilvlDe(d.base)}. Después de cada orbe cópialo con Ctrl+C: aquí y en el overlay sale el siguiente.`;
  } else if (!esResultadoOk(r ?? null)) {
    titulo = r && r !== 'calculando' ? `<span class="c-bad">${esc((r as FalloPlan).error)}</span>` : espera();
  } else {
    const res = r as ResultadoPlan;
    const s = res.siguiente;
    if (res.completo || !s) titulo = `<span class="c-good">${tx`Ya lo tienes: lleva todos los mods`}</span>`;
    else if (s.reinicio) {
      titulo = tx('Coge otra base');
      nota = tx('Seguir con este item sale más caro que empezar de nuevo.');
    } else {
      titulo = tx`Usa ${nombreAccion(d, s)}`;
      if (s.probObjetivo >= 0.995) nota = tx('Pone seguro otro de los mods.');
      else if (s.probObjetivo > 0) nota = tx`Otro de los mods sale el ${esc(formatearProbabilidad(s.probObjetivo))} de las veces.`;
      else if (s.accion.startsWith('Fracturing Orb')) nota = tx('Fija para siempre uno de los mods que lleva, al azar.');
      else if (s.accion.startsWith('Orb of Annulment')) nota = tx('Quita un mod para hacer sitio.');
    }
    if (fase >= 0 && !res.completo) nota += ` ${tx`Estás en la fase ${fase + 1}.`}`;
  }
  return `<div class="copia-ahora"><div class="plan-subtitulo">${d.ahora ? tx`Ahora, con el item que has copiado` : tx`Para empezar`}</div>
    <div class="copia-ahora-que">${titulo}</div>${nota ? `<div class="c-muted">${nota.trim()}</div>` : ''}</div>`;
}

// ------------------------------------------------------------------ las fases

const ordinal = (n: number): string => [tx('Busca el primer mod'), tx('Busca el segundo mod'), tx('Busca el tercer mod'), tx('Busca el cuarto mod'), tx('Busca el quinto mod')][n - 1];

function tituloFase(f: FasePlan, i: number, total: number): string {
  if (f.fija) return tx('Fija un mod con un Fracturing Orb');
  if (f.fijado) return f.meta >= total ? tx('Con ese mod fijo, remata con el último') : tx('Con ese mod fijo, busca los demás');
  if (f.rareza === 'Magic' && i > 0) {
    const usos = f.acciones.reduce((a, x) => a + x.usos, 0);
    return f.acciones.reduce((a, x) => (/Essence/.test(x.accion) ? a + x.usos : a), 0) > 0.4 * usos ? tx('Asegura otro mod con una esencia') : tx('Súbelo a raro');
  }
  if (total === 1) return tx('Consigue el mod');
  if (i === 0) return tx`Consigue uno de los ${total} mods`;
  return f.meta >= total ? tx('Remata con el último mod') : ordinal(f.meta);
}

/** Cuándo se usa un material: con qué mods puestos y con cuántos huecos. */
function cuando(d: DatosCopia, a: AccionFase): string {
  if (a.normal) return tx('en la base normal');
  const partes: string[] = [];
  if (a.mascaras && a.mascaras.length <= 2) {
    const { objetivos } = d.copia.plan;
    const nombres = (falta: boolean) => a.mascaras!
      .map((m) => objetivos.filter((_, i) => !(m & (1 << i)) === falta).map((o) => cortoDe(d, o)).join(' + ')).filter(Boolean).map(esc).join(tx(' o '));
    // Con tres o más mods, si solo queda uno se dice cuál falta: es más corto.
    const queda1 = objetivos.length > 2 && a.mascaras.every((m) => objetivos.filter((_, i) => !(m & (1 << i))).length === 1);
    const cuales = nombres(queda1);
    if (cuales) partes.push(queda1 ? tx`si solo falta ${cuales}` : tx`si lleva ${cuales}`);
  }
  const [min, max] = a.huecos;
  if (max === 0) partes.push(tx('sin huecos libres'));
  else if (min === max) partes.push(min === 1 ? tx('con 1 hueco libre') : tx`con ${min} huecos libres`);
  else partes.push(min === 0 ? (max === 1 ? tx('con 1 hueco libre o ninguno') : tx`con ${max} huecos libres o menos`) : tx`con ${min} a ${max} huecos libres`);
  return partes.join(', ');
}

function siFalla(f: FasePlan, i: number): string {
  const falla = 1 - f.exito;
  if (falla < 0.005) return `<span class="c-good">${tx`No falla.`}</span>`;
  const base = f.aBase / falla;
  const atras = f.atras && f.atras.prob / falla >= 0.1 ? f.atras : undefined;
  if (!atras) return i === 0 ? (f.exito < 0.5 ? tx('Coge otra base. Es lo normal: pasa muchas veces.') : tx('Coge otra base.')) : tx('Coge otra base y vuelve a la fase 1.');
  const vuelve = tx`Vuelve a la fase ${atras.fase + 1} con el mismo item.`;
  if (base < 0.1) return vuelve;
  return base >= 0.5
    ? tx`Casi siempre, coge otra base y vuelve a la fase 1. A veces basta con volver a la fase ${atras.fase + 1}.`
    : tx`Casi siempre, vuelve a la fase ${atras.fase + 1} con el mismo item. A veces hay que coger otra base.`;
}

function saleCada(f: FasePlan, i: number): string {
  if (f.exito >= 0.995) return tx('Sale siempre');
  if (f.exito >= 0.5) return tx`Sale el ${Math.round(f.exito * 100)}${PCT} de las veces`;
  const n = Math.max(2, Math.round(1 / f.exito));
  return i === 0 ? tx`Sale en 1 de cada ${n} bases` : tx`Sale 1 de cada ${n} veces`;
}

function faseHtml(d: DatosCopia, f: FasePlan, i: number, aqui: boolean, total: number): string {
  const n = d.copia.plan.objetivos.length;
  const usos = f.acciones.reduce((a, x) => a + x.usos, 0);
  const suyas = f.acciones.filter((a, j) => j === 0 || a.usos >= USO_MINIMO * usos).slice(0, MAX_ACCIONES);
  // El que da nombre a la fase sale siempre, aunque se use una sola vez.
  const fractura = f.fija && !suyas.some((a) => a.accion.startsWith('Fracturing Orb')) && f.acciones.find((a) => a.accion.startsWith('Fracturing Orb'));
  if (fractura) suyas.splice(MAX_ACCIONES - 1, 1, fractura);
  const otras = f.acciones.length - suyas.length;
  const hasta = f.fija ? tx('que fije uno de los tuyos') : i === 0 && n > 1 ? tx`que salga cualquiera de los ${n}` : f.rareza === 'Magic' && i > 0 ? tx('que sea raro') : tx`que lleve ${f.meta} de los ${n}`;
  return `<li class="copia-fase${aqui ? ' is-aqui' : ''}"${aqui ? ' aria-current="step"' : ''}>
    <span class="copia-fase-num num">${i + 1}</span>
    <div class="copia-fase-cuerpo">
      <h3>${tituloFase(f, i, n)}${aqui ? ` <span class="tag tag-warn">${tx`Estás aquí`}</span>` : ''}</h3>
      <dl><dt>${tx`Usa`}</dt><dd>${suyas.map((a) => `<div>${nombreAccion(d, a)} <span class="c-muted">${cuando(d, a)}</span></div>`).join('')}${
        otras > 0 ? `<div class="c-muted">${otras === 1 ? tx('Pocas veces, otro material: te lo dice al copiar el item.') : tx`Pocas veces, otros ${otras} materiales: te lo dice al copiar el item.`}</div>` : ''}</dd>
      <dt>${tx`Hasta`}</dt><dd>${hasta}</dd>
      <dt>${tx`Si falla`}</dt><dd>${siFalla(f, i)}</dd></dl>
    </div>
    <div class="copia-fase-coste"><span class="cost-big num">${conIcono(d.formatear(f.coste), d.icono)}</span>
      <span class="copia-barra" aria-hidden="true"><i style="width:${Math.round((100 * f.coste) / (total || 1))}${'%'}"></i></span>
      <span class="c-muted">${saleCada(f, i)}</span></div>
  </li>`;
}

// ------------------------------------------------------------------ apartados plegados

function renunciarHtml(d: DatosCopia, r: ResultadoPlan): string {
  const { objetivos } = d.copia.plan;
  const a = d.alternativas ?? [];
  const minimo = esResultadoOk(d.rutas.minimo) ? d.rutas.minimo.costeMedio : r.costeMedio;
  const filas = a.flatMap((coste, i) => (coste === undefined ? [] : [{ coste, i }])).sort((x, y) => x.coste - y.coste).map(({ coste, i }) => {
    const baja = Math.round((1 - coste / minimo) * 100);
    return `<li><span>${tx`Sin ${esc(lineaDe(d, objetivos[i]))}`}</span>
      <span class="num">${conIcono(d.formatear(coste), d.icono)}${baja > 0 ? ` <span class="c-good">−${baja}${PCT}</span>` : ''}</span>
      <button type="button" class="btn btn-sm" data-copia="quitar" data-i="${i}">${tx`Quitar`}</button></li>`;
  }).join('');
  return `<ul class="copia-renuncias">${filas}</ul>${a.length < objetivos.length ? espera() : ''}`;
}

const plegado = (d: DatosCopia, id: string, titulo: string, html: string): string =>
  `<details class="copia-plegado" data-copia-plegado="${id}"${d.abiertos.has(id) ? ' open' : ''}><summary>${titulo}</summary>${html}</details>`;

function plegadosHtml(d: DatosCopia, r: ResultadoPlan): string {
  const { copia, base, formatear, icono, existencias } = d;
  const n = copia.plan.objetivos.length;
  const materiales = materialesHtml({ crafteo: base, plan: copia.plan, resultado: r, formatear, icono, existencias, compra: { estado: 'libre' } });
  return `${materiales ? plegado(d, 'materiales', tx('Lista de la compra'), `<div data-copia-zona="materiales">${materiales}</div>`) : ''}
    ${n >= 2 ? plegado(d, 'renunciar', tx('Cuánto baja si renuncias a un mod'), renunciarHtml(d, r)) : ''}
    ${r.pasos.length ? plegado(d, 'pasos', tx('Los casos que más se repiten'), `<ol class="step-list">${r.pasos.map((p, i) => pasoHtml(p, i, n, formatear, icono, describe(d))).join('')}</ol>`) : ''}`;
}

/** Todo lo que va debajo del campo para pegar un item. */
export function copiaHtml(d: DatosCopia): string {
  const { copia } = d;
  const r = d.rutas[d.elegida];
  const listo = esResultadoOk(r) ? r : null;
  const fases = listo?.fases ?? [];
  const fase = d.ahora && fases.length ? faseDe(fases, d.ahora.crafteo, copia.plan.objetivos) : -1;
  const total = fases.reduce((a, f) => a + f.coste, 0);
  const avisos = [
    copia.fuera?.length ? tx`No entra en la ruta: ${copia.fuera.map(esc).join(' · ')}` : '',
    listo?.sinPrecio.length ? tx`Sin precio en poe.ninja: ${listo.sinPrecio.slice(0, 4).map(esc).join(', ')}${listo.sinPrecio.length > 4 ? '…' : ''}` : '',
    listo?.aproximado ? tx('Con 5 o 6 mods las cifras son algo optimistas') : '',
  ].filter(Boolean);
  return `<div class="panel">
      <div class="panel-title"><span>${esc(copia.nombre)}</span><span class="panel-title-right">${selectorUnidad(d.unidad).replace('data-plan=', 'data-copia=')}
        <button type="button" class="btn btn-sm" data-copia="borrar">${tx`Borrar`}</button></span></div>
      ${modsHtml(d)}
      ${avisos.map((a) => `<div class="plan-aviso c-warn">${a}</div>`).join('')}
      <div class="copia-pregunta"><span class="plan-subtitulo">${tx`¿Cómo lo quieres conseguir?`}</span>
        <label class="plan-campo-base"><span>${tx`Precio de otra base (ex)`}</span><input type="number" min="0" step="any" data-copia="base" value="${esc(copia.plan.precioBaseEx)}"></label></div>
      ${opcionesHtml(d)}
    </div>
    ${listo ? `<div class="panel">${ahoraHtml(d, fases, fase)}
      ${fases.length ? `<div class="plan-subtitulo">${fases.length === 1 ? tx('La ruta entera, en 1 fase') : tx`La ruta entera, en ${fases.length} fases`}</div>
      <ol class="copia-fases">${fases.map((f, i) => faseHtml(d, f, i, i === fase, total)).join('')}</ol>` : ''}
      ${plegadosHtml(d, listo)}
      <p class="rec-nota">${tx`Son medias estimadas: GGG no publica las probabilidades reales.`}</p></div>` : ''}`;
}
