// Mapas › Histórico › Por sesión: cifras del periodo, una fila por sesión y su detalle al desplegarla.
import { tx } from '../i18n';
import type { RangoHistorico } from '../historico-mapas';
import { resumenSesiones, type SesionGuardada } from '../historico-sesiones';
import { formatearDuracion, minutosSegundos, type TipoArea } from '../sesion';

export interface FormatoSesiones {
  local: string;
  escHtml: (s: unknown) => string;
  precioConIcono: (txt: string) => string;
  formatearLoot: (valor: number) => string;
  conSignoLoot: (valor: number) => string;
  claseSigno: (valor: number) => string;
  fmtComma: (v: number, dec?: number) => string;
  /** Pasa un importe a la divisa que se muestra; undefined si no se puede. */
  enActual: (valor: number, primaria: string) => number | undefined;
}

export function htmlSesiones(
  lista: readonly SesionGuardada[],
  rango: RangoHistorico,
  abierta: string | null,
  f: FormatoSesiones,
): string {
  const res = resumenSesiones(lista, f.enActual);
  const conv = (v: number | null | undefined, s: SesionGuardada) => (v === null || v === undefined ? undefined : f.enActual(v, s.primaria));
  const importe = (v: number | undefined) => (v === undefined ? '—' : f.precioConIcono(f.formatearLoot(v)));
  const conSigno = (v: number | undefined) => (v === undefined ? '—' : f.precioConIcono(f.conSignoLoot(v)));
  const signo = (v: number | undefined) => (v === undefined ? 'c-muted' : f.claseSigno(v));
  const kpi = (etiqueta: string, valor: string, cls = '') =>
    `<div class="mapas-hist-kpi"><div class="mapas-hist-kpi-etq">${etiqueta}</div><div class="mapas-hist-kpi-val num ${cls}">${valor}</div></div>`;

  const cifras = lista.length
    ? `<div class="mapas-hist-resumen">${[
        kpi(tx('Sesiones'), String(res.sesiones)),
        kpi(tx('Tiempo jugado'), f.escHtml(formatearDuracion(res.segundos))),
        kpi(tx('Mapas'), String(res.mapas)),
        kpi(tx('Muertes'), String(res.muertes), res.muertes ? 'c-bad' : ''),
        kpi(tx('Loot total'), importe(res.loot ?? undefined)),
        kpi(tx('Beneficio'), conSigno(res.beneficio ?? undefined), signo(res.beneficio ?? undefined)),
      ].join('')}</div>`
    : '';

  const boton = (r: RangoHistorico, etiqueta: string) =>
    `<button type="button" class="${rango === r ? 'is-active' : ''}" data-historico-rango="${r}">${etiqueta}</button>`;
  const controles = `<div class="mapas-hist-controles">
    <div class="mapas-conmutador">${boton('todo', tx('Todo'))}${boton('7d', tx('7 días'))}${boton('hoy', tx('Hoy'))}</div>
    ${lista.length ? `<button type="button" class="btn-link mapas-hist-export" data-historico-exportar>${tx`Exportar CSV`}</button>` : ''}
  </div>`;

  if (!lista.length) {
    return `${controles}<div class="empty-item-box" style="padding: 14px;">${tx`No hay sesiones en este periodo. Se guardan solas a partir del registro del juego.`}</div>`;
  }

  const fecha = (ms: number) => new Date(ms).toLocaleDateString(f.local, { weekday: 'short', day: 'numeric', month: 'short' });
  const hora = (ms: number) => new Date(ms).toLocaleTimeString(f.local, { hour: '2-digit', minute: '2-digit' });
  const tipos: [TipoArea, string][] = [
    ['mapas', tx('Mapas')],
    ['escondite', tx('Escondite')],
    ['ciudad', tx('Ciudades')],
    ['campana', tx('Campaña')],
    ['otros', tx('Otros')],
  ];

  const detalle = (s: SesionGuardada) => {
    const total = (s.finMs - s.inicioMs) / 1000;
    const enMapas = s.mapas.reduce((t, m) => t + m.segundos, 0);
    const datos = [
      ...tipos.filter(([k]) => (s.porTipo[k] ?? 0) >= 60).map(([k, nombre]) => `${nombre} <strong class="num">${f.escHtml(formatearDuracion(s.porTipo[k]))}</strong>`),
      s.mapas.length ? `${tx`Media por mapa`} <strong class="num">${minutosSegundos(enMapas / s.mapas.length)}</strong>` : '',
      s.mapas.length && total >= 360 ? `<strong class="num">${tx`${f.fmtComma(s.mapas.length / (total / 3600), 1)} mapas/h`}</strong>` : '',
      s.liga ? f.escHtml(s.liga) : '',
    ].filter(Boolean).map((d) => `<span>${d}</span>`).join('');
    const mapas = s.mapas.length
      ? `<div class="mapas-sesion-mapas"><table class="poe-table"><thead><tr><th>${tx`Mapa`}</th><th>${tx`Nivel`}</th><th class="ta-r">${tx`Tiempo`}</th><th class="ta-c">${tx`Muertes`}</th><th class="ta-r">${tx`Loot`}</th><th class="ta-r">${tx`Coste`}</th></tr></thead><tbody>${s.mapas.map((m) => `<tr>
          <td>${f.escHtml(m.nombre)}</td>
          <td><span class="tag num">${m.nivel}</span></td>
          <td class="ta-r num">${minutosSegundos(m.segundos)}</td>
          <td class="ta-c num ${m.muertes ? 'c-bad' : 'c-muted'}">${m.muertes}</td>
          <td class="ta-r num">${importe(conv(m.loot, s))}</td>
          <td class="ta-r num">${importe(conv(m.coste, s))}</td>
        </tr>`).join('')}</tbody></table></div>`
      : '';
    return `<tr class="mapas-sesion-detalle"><td colspan="7">
      <div class="mapas-sesion-datos">${datos}<button type="button" class="btn-link c-bad" data-sesion-borrar="${f.escHtml(s.inicio)}">${tx`Quitar del histórico`}</button></div>
      ${mapas}
    </td></tr>`;
  };

  const filas = lista.map((s) => {
    const abre = abierta === s.inicio;
    const neto = conv(s.neto, s);
    const beneficio = conv(s.beneficio, s);
    return `<tr>
      <td><button type="button" class="btn-link mapas-sesion-abrir" data-sesion-abrir="${f.escHtml(s.inicio)}" aria-expanded="${abre}">${abre ? '▾' : '▸'} ${f.escHtml(fecha(s.inicioMs))} <span class="c-muted num">${hora(s.inicioMs)}–${hora(s.finMs)}</span></button></td>
      <td class="ta-r num">${f.escHtml(formatearDuracion((s.finMs - s.inicioMs) / 1000))}</td>
      <td class="ta-r num">${s.mapas.length}</td>
      <td class="ta-c num ${s.muertes ? 'c-bad' : 'c-muted'}">${s.muertes}</td>
      <td class="ta-r num">${importe(conv(s.loot, s))}</td>
      <td class="ta-r num ${signo(neto)}">${conSigno(neto)}</td>
      <td class="ta-r num ${signo(beneficio)}">${conSigno(beneficio)}</td>
    </tr>${abre ? detalle(s) : ''}`;
  }).join('');

  return `${cifras}${controles}<div class="table-wrap"><table class="poe-table"><thead><tr>
    <th>${tx`Sesión`}</th>
    <th class="ta-r">${tx`Duración`}</th>
    <th class="ta-r">${tx`Mapas`}</th>
    <th class="ta-c">${tx`Muertes`}</th>
    <th class="ta-r">${tx`Loot`}</th>
    <th class="ta-r" title="${f.escHtml(tx('Loot menos el coste de los mapas'))}">${tx`Neto`}</th>
    <th class="ta-r" title="${f.escHtml(tx('Diferencia de Patrimonio durante la sesión'))}">${tx`Beneficio`}</th>
  </tr></thead><tbody>${filas}</tbody></table></div>`;
}
