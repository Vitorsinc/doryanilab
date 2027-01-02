// Gráfica bursátil en SVG puro para el detalle de Mercado: precio con relleno degradado,
// barras de volumen en la base, línea de apertura, objetivo opcional, media móvil 7d y crosshair interactivo.
import { formatearCambio, tendencia } from './grafico';
import { LOCAL, tx } from './i18n';
import { redondear, redondearCorto } from './ninja';

export type RangoGrafico = '7d' | '30d' | 'liga';

export interface PuntoMercado {
  dia: string;
  total: number;
  volumen?: number;
}

export interface ObjetivoGrafico {
  valor: number;
  etiqueta: string;
  direccion?: 'baja' | 'sube';
}

export interface OpcionesGraficoMercado {
  puntos: readonly PuntoMercado[];
  rango: RangoGrafico;
  formatearPrecio: (valor: number) => string;
  precioHtml?: (texto: string) => string;
  formatearFecha?: (dia: string) => string;
  objetivo?: ObjetivoGrafico;
  mostrarMedia7?: boolean;
  nota?: string;
  idGradiente?: string;
}

export interface EstadisticasSerie {
  primero: number;
  ultimo: number;
  min: number;
  max: number;
  cambioPct: number;
  cambioAbs: number;
  volumenTotal: number;
  volumenUltimo?: number;
}

export interface PuntoCrosshair {
  x: number;
  y: number;
  dia: string;
  fecha: string;
  precioHtml: string;
  cambioHtml: string;
  volumenTxt: string;
}

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const r = (n: number): number => Number(n.toFixed(1));

export function fechaCortaDia(dia: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dia);
  return m ? `${m[3]}/${m[2]}` : dia;
}

export function cifraEje(v: number): string {
  if (!Number.isFinite(v)) return '0';
  if (v !== 0 && Math.abs(v) < 0.1) {
    return Number(v.toPrecision(2)).toLocaleString(LOCAL, { maximumFractionDigits: 6 });
  }
  if (Math.abs(v) >= 1000) return redondearCorto(v);
  return redondear(v);
}

/** Deduplica por día, ordena cronológicamente y recorta según el rango temporal elegido. */
export function filtrarPorRango(puntos: readonly PuntoMercado[], rango: RangoGrafico): PuntoMercado[] {
  const porDia = new Map<string, PuntoMercado>();
  for (const p of puntos) {
    if (!Number.isFinite(p.total) || !Number.isFinite(Date.parse(p.dia))) continue;
    porDia.set(p.dia, {
      dia: p.dia,
      total: p.total,
      ...(typeof p.volumen === 'number' && Number.isFinite(p.volumen) && p.volumen >= 0 ? { volumen: p.volumen } : {}),
    });
  }
  const ordenados = [...porDia.values()].sort((a, b) => a.dia.localeCompare(b.dia));
  if (ordenados.length <= 2 || rango === 'liga') return ordenados;
  const diasVentana = rango === '7d' ? 7 : 30;
  const ultimoT = Date.parse(ordenados[ordenados.length - 1].dia);
  const corte = ultimoT - diasVentana * 86_400_000;
  const filtrados = ordenados.filter((p) => Date.parse(p.dia) >= corte);
  return filtrados.length >= 2 ? filtrados : ordenados.slice(-Math.min(ordenados.length, diasVentana + 1));
}

/** Media móvil simple de `ventana` días (se adapta en los primeros puntos). */
export function mediaMovil(valores: readonly number[], ventana = 7): number[] {
  const out: number[] = [];
  let suma = 0;
  for (let i = 0; i < valores.length; i++) {
    suma += valores[i];
    if (i >= ventana) suma -= valores[i - ventana];
    const n = Math.min(i + 1, ventana);
    out.push(suma / n);
  }
  return out;
}

export function estadisticasSerie(puntos: readonly PuntoMercado[]): EstadisticasSerie | undefined {
  if (!puntos.length) return undefined;
  const primero = puntos[0].total;
  const ultimo = puntos[puntos.length - 1].total;
  let min = Infinity;
  let max = -Infinity;
  let volumenTotal = 0;
  for (const p of puntos) {
    if (p.total < min) min = p.total;
    if (p.total > max) max = p.total;
    if (p.volumen) volumenTotal += p.volumen;
  }
  const cambioAbs = ultimo - primero;
  const cambioPct = primero > 0 ? (cambioAbs / primero) * 100 : 0;
  return {
    primero,
    ultimo,
    min,
    max,
    cambioPct,
    cambioAbs,
    volumenTotal,
    ...(puntos[puntos.length - 1].volumen !== undefined ? { volumenUltimo: puntos[puntos.length - 1].volumen } : {}),
  };
}

function marcasEjeY(minVal: number, maxVal: number, cantidad = 4): number[] {
  const rango = maxVal - minVal || Math.abs(maxVal) * 0.2 || 1;
  const bruto = rango / Math.max(2, cantidad - 1);
  const base = 10 ** Math.floor(Math.log10(bruto));
  const paso = base * ([1, 2, 2.5, 5, 10].find((m) => m * base >= bruto) ?? 10);
  const marcas: number[] = [];
  const inicio = Math.max(0, Math.ceil(minVal / paso));
  for (let k = inicio; k * paso <= maxVal + paso * 0.001; k++) {
    const v = Number((k * paso).toPrecision(10));
    if (v >= minVal - paso * 0.001 && v <= maxVal + paso * 0.001) marcas.push(v);
  }
  return marcas;
}

/**
 * Construye el HTML completo de la gráfica bursátil:
 * cabecera de lectura fija (actualizable por crosshair) + SVG responsive con precio, área degradada,
 * barras de volumen en la base, línea de apertura, objetivo opcional y media móvil 7d opcional.
 */
export function construirGraficoMercado(o: OpcionesGraficoMercado): {
  html: string;
  puntos: PuntoCrosshair[];
  stats: EstadisticasSerie | undefined;
} {
  const serie = filtrarPorRango(o.puntos, o.rango);
  const stats = estadisticasSerie(serie);
  if (!serie.length || !stats) {
    return { html: '', puntos: [], stats: undefined };
  }

  const fmtFecha = o.formatearFecha ?? fechaCortaDia;
  const fmtHtml = o.precioHtml ?? ((t: string) => esc(t));
  const dir = serie.length >= 2 ? tendencia(stats.cambioPct) : 'igual';
  const tieneVolumen = serie.some((p) => (p.volumen ?? 0) > 0);
  const gradId = o.idGradiente ?? 'mg-grad';

  // Dimensiones internas del SVG (panorámico y compacto al ancho completo del panel).
  const W = 900;
  const H = tieneVolumen ? 175 : 150;
  const padL = 58;
  const padR = 14;
  const padT = 14;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const volH = tieneVolumen ? 34 : 0;
  const volGap = tieneVolumen ? 8 : 0;
  const priceH = plotH - volH - volGap;
  const priceBottom = padT + priceH;
  const plotBottom = padT + plotH;

  // Escala Y de precios (incluye objetivo si no está absurdamente lejos para no aplastar la curva).
  let minY = stats.min;
  let maxY = stats.max;
  const obj = o.objetivo;
  const mostrarObjEnRango = Boolean(
    obj && Number.isFinite(obj.valor) && obj.valor > 0
      && obj.valor >= stats.min * 0.45 && obj.valor <= stats.max * 1.8,
  );
  if (mostrarObjEnRango && obj) {
    minY = Math.min(minY, obj.valor);
    maxY = Math.max(maxY, obj.valor);
  }
  const span = maxY - minY || Math.abs(maxY) * 0.25 || 1;
  const yMin = Math.max(0, minY - span * 0.12);
  const yMax = maxY + span * 0.12;
  const ySpan = yMax - yMin || 1;

  const yDe = (v: number): number => padT + (1 - (v - yMin) / ySpan) * priceH;

  const tiempos = serie.map((p) => Date.parse(p.dia));
  const t0 = tiempos[0];
  const tSpan = tiempos[tiempos.length - 1] - t0;
  const xDe = (i: number): number => (tSpan > 0 ? padL + ((tiempos[i] - t0) / tSpan) * plotW : padL + plotW / 2);

  const coords = serie.map((p, i) => ({ x: r(xDe(i)), y: r(yDe(p.total)) }));
  const lineaPts = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const areaPts = `${coords[0].x},${r(priceBottom)} ${lineaPts} ${coords[coords.length - 1].x},${r(priceBottom)}`;

  // Rejilla Y
  const marcas = marcasEjeY(yMin, yMax, 4);
  const gridHtml = marcas
    .map((m) => {
      const yy = r(yDe(m));
      return `<line class="mg-grid" x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}"/>`
        + `<text class="mg-ejey" x="${padL - 8}" y="${yy}" dy="0.32em" text-anchor="end">${esc(cifraEje(m))}</text>`;
    })
    .join('');

  // Línea sutil de apertura del periodo (valor del primer día de la ventana).
  const yInicio = r(yDe(stats.primero));
  const refInicioHtml = serie.length >= 2
    ? `<line class="mg-ref-inicio" x1="${padL}" y1="${yInicio}" x2="${W - padR}" y2="${yInicio}"/>`
    : '';

  // Línea de objetivo / alerta
  let objHtml = '';
  if (obj && Number.isFinite(obj.valor) && obj.valor > 0) {
    const yObjBruto = yDe(obj.valor);
    const clamped = yObjBruto < padT || yObjBruto > priceBottom;
    const yObj = r(Math.max(padT + 2, Math.min(priceBottom - 2, yObjBruto)));
    const flecha = clamped ? (yObjBruto < padT ? '↑ ' : '↓ ') : '';
    const clsDir = obj.direccion === 'sube' ? ' is-sube' : '';
    const textoObj = `${flecha}${obj.etiqueta}`;
    objHtml = `<g class="mg-objetivo${clsDir}">`
      + `<line x1="${padL}" y1="${yObj}" x2="${W - padR}" y2="${yObj}"/>`
      + `<text x="${W - padR - 4}" y="${yObj - 4}" text-anchor="end">${esc(textoObj)}</text>`
      + `</g>`;
  }

  // Media móvil 7d opcional
  let ma7Html = '';
  if (o.mostrarMedia7 && serie.length >= 4) {
    const ma = mediaMovil(serie.map((p) => p.total), 7);
    const maPts = ma.map((v, i) => `${coords[i].x},${r(yDe(v))}`).join(' ');
    ma7Html = `<polyline class="mg-ma7" points="${maPts}"/>`;
  }

  // Barras de volumen en la base
  let volHtml = '';
  if (tieneVolumen) {
    const maxVol = serie.reduce((m, p) => Math.max(m, p.volumen ?? 0), 0);
    const anchoBarra = Math.max(2, Math.min(12, (plotW / Math.max(serie.length, 1)) * 0.58));
    if (maxVol > 0) {
      volHtml = `<g class="mg-vol">${serie
        .map((p, i) => {
          const v = p.volumen ?? 0;
          if (v <= 0) return '';
          const h = Math.max(2, (v / maxVol) * volH);
          const bx = r(coords[i].x - anchoBarra / 2);
          const by = r(plotBottom - h);
          return `<rect class="mg-vol-bar" data-mg-bar="${i}" x="${bx}" y="${by}" width="${r(anchoBarra)}" height="${r(h)}" rx="1"/>`;
        })
        .join('')}</g>`;
    }
  }

  // Etiquetas eje X (máximo 6 fechas bien separadas).
  const n = serie.length;
  const maxEtq = Math.min(n, 6);
  const idxsX = new Set<number>([0, n - 1]);
  if (maxEtq > 2) {
    for (let k = 1; k < maxEtq - 1; k++) {
      idxsX.add(Math.round((k * (n - 1)) / (maxEtq - 1)));
    }
  }
  const ejeXHtml = [...idxsX]
    .sort((a, b) => a - b)
    .map((i, pos, arr) => {
      const anchor = pos === 0 ? 'start' : pos === arr.length - 1 ? 'end' : 'middle';
      return `<text class="mg-ejex" x="${coords[i].x}" y="${H - 6}" text-anchor="${anchor}">${esc(fmtFecha(serie[i].dia))}</text>`;
    })
    .join('');

  // Puntos para el crosshair interactivo
  const puntosCross: PuntoCrosshair[] = serie.map((p, i) => {
    const base = i > 0 ? serie[i - 1].total : p.total;
    const difPct = i > 0 && base > 0 ? ((p.total - base) / base) * 100 : 0;
    const cls = i > 0 ? tendencia(difPct) : 'igual';
    const cambioHtml = i > 0
      ? `<span class="mer-cambio ${cls}">${esc(formatearCambio(difPct))}</span>`
      : '';
    return {
      x: coords[i].x,
      y: coords[i].y,
      dia: p.dia,
      fecha: fmtFecha(p.dia),
      precioHtml: fmtHtml(o.formatearPrecio(p.total)),
      cambioHtml,
      volumenTxt: p.volumen !== undefined && p.volumen > 0 ? `${redondearCorto(p.volumen)} u.` : '',
    };
  });

  const ult = coords[coords.length - 1];
  const ultCross = puntosCross[puntosCross.length - 1];
  const cambioPeriodoHtml = serie.length >= 2
    ? `<span class="mer-cambio ${dir}">${esc(formatearCambio(stats.cambioPct))}</span>`
    : '';
  const resumenMin = fmtHtml(o.formatearPrecio(stats.min));
  const resumenMax = fmtHtml(o.formatearPrecio(stats.max));
  const volDefecto = ultCross.volumenTxt ? ` · ${tx('Vol.')} ${esc(ultCross.volumenTxt)}` : '';

  const html = `<div class="mg-wrap ${dir}" data-mg-w="${W}" data-mg-h="${H}" data-mg-puntos="${esc(JSON.stringify(puntosCross))}"${o.nota ? ` title="${esc(o.nota)}"` : ''}>
    <div class="mg-cab">
      <div class="mg-lectura" data-mg-lectura data-mg-defecto="${esc(
        `<span class="mg-lec-fecha c-muted">${esc(ultCross.fecha)}</span>`
        + `<span class="mg-lec-precio num">${ultCross.precioHtml}</span>`
        + `${cambioPeriodoHtml}`
        + `<span class="mg-lec-vol c-muted num">${volDefecto}</span>`,
      )}">
        <span class="mg-lec-fecha c-muted">${esc(ultCross.fecha)}</span>
        <span class="mg-lec-precio num">${ultCross.precioHtml}</span>
        ${cambioPeriodoHtml}
        <span class="mg-lec-vol c-muted num">${volDefecto}</span>
      </div>
      <div class="mg-extremos c-muted num">
        <span>${esc(tx('Mín'))} ${resumenMin}</span>
        <span>${esc(tx('Máx'))} ${resumenMax}</span>
      </div>
    </div>
    <svg class="mg-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(`${fmtFecha(serie[0].dia)} – ${ultCross.fecha}: ${o.formatearPrecio(stats.ultimo)} (${formatearCambio(stats.cambioPct)})`)}">
      <defs>
        <linearGradient id="${esc(gradId)}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="currentColor" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="currentColor" stop-opacity="0.01"/>
        </linearGradient>
      </defs>
      ${gridHtml}
      ${refInicioHtml}
      ${volHtml}
      <polygon class="mg-area" points="${areaPts}" fill="url(#${esc(gradId)})"/>
      ${ma7Html}
      <polyline class="mg-linea" points="${lineaPts}"/>
      ${objHtml}
      <circle class="mg-dot-ult" cx="${ult.x}" cy="${ult.y}" r="3.5"/>
      <g class="mg-cross" data-mg-cross hidden>
        <line class="mg-cross-x" x1="${ult.x}" y1="${padT}" x2="${ult.x}" y2="${plotBottom}"/>
        <line class="mg-cross-y" x1="${padL}" y1="${ult.y}" x2="${W - padR}" y2="${ult.y}"/>
        <circle class="mg-dot-hover" cx="${ult.x}" cy="${ult.y}" r="4.5"/>
      </g>
      ${ejeXHtml}
    </svg>
  </div>`;

  return { html, puntos: puntosCross, stats };
}
