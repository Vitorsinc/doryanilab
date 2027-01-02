// Ajustes › Builds › «Cómo se calcula»: habilidad, enemigo y situación con los que PoB2 calcula la build activa.
// Las opciones y sus valores los da PoB2 (`opcionesCalculo` en trabajador.lua); aquí se guarda solo lo que se cambia.
import { LOCAL, tx } from '../i18n';
import { dpsDe, type Stats } from '../mejora';

const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cifra = (n: number): string => Math.round(n).toLocaleString(LOCAL);

export type ValorConfig = boolean | number | string;

export interface AjustesCalculo {
  habilidad?: string;
  /** Su nombre, para decir cuál era si la build deja de tenerla. */
  nombre?: string;
  /** Variante / parte de la habilidad principal (1-indexed). */
  parte?: number;
  config?: Record<string, ValorConfig>;
  /** Loadout activo en PoB2 (ItemSet, SkillSet y TreeSpec). */
  itemSet?: number;
  skillSet?: number;
  treeSpec?: number;
  /** Piezas equipadas temporalmente desde inventario o carrito (hueco -> texto del ítem). */
  itemsOverride?: Record<string, string>;
}

export interface OpcionesCalculo {
  habilidades: { clave: string; nombre: string; dps: number }[];
  /** La que se usa ahora. */
  habilidad?: string;
  /** `original`: lo que trae la build. `visible`: PoB2 ve que cambia algo en ella. */
  config: { var: string; valor: ValorConfig; original: ValorConfig; visible: boolean }[];
  /** Lo demás que la build trae puesto en la pestaña Config de PoB2, con su texto. */
  otras: string[];
  original: { habilidad?: string; nombre?: string; fullDps?: boolean; stats: Stats };
  /** La habilidad elegida ya no está en la build. */
  perdida?: boolean;
  stats: Stats;
  ajustes: AjustesCalculo;
}

const ENEMIGOS: readonly (readonly [string, string])[] = [
  ['None', tx('Enemigo normal')],
  ['Boss', tx('Jefe')],
  ['Pinnacle', tx('Jefe Pinnacle')],
  ['Uber', tx('Jefe Uber Pinnacle')],
];

/** Nombre del tipo de enemigo de PoB2. */
export const nombreEnemigo = (id: string | undefined): string => ENEMIGOS.find(([v]) => v === id)?.[1] ?? '';

const TU: Record<string, string> = {
  usePowerCharges: 'Power Charges',
  useFrenzyCharges: 'Frenzy Charges',
  useEnduranceCharges: 'Endurance Charges',
  conditionMoving: tx('En movimiento'),
  conditionFullLife: 'Full Life',
  conditionLowLife: 'Low Life',
  conditionLowMana: 'Low Mana',
  conditionFullEnergyShield: 'Full Energy Shield',
  conditionHitRecently: tx('Has golpeado hace poco'),
  conditionCritRecently: tx('Has dado un crítico hace poco'),
  conditionKilledRecently: tx('Has matado hace poco'),
  conditionBeenHitRecently: tx('Te han golpeado hace poco'),
  conditionBlockedRecently: tx('Has bloqueado hace poco'),
};
const ENEMIGO: Record<string, string> = {
  conditionEnemyFullLife: 'Full Life',
  conditionEnemyLowLife: 'Low Life',
  conditionEnemyArmourBroken: 'Armour Broken',
  conditionEnemyCursed: 'Cursed',
  conditionEnemyStunned: 'Stunned',
  conditionEnemyHeavyStunned: 'Heavy Stunned',
  conditionEnemyBleeding: 'Bleeding',
  conditionEnemyPoisoned: 'Poisoned',
  conditionEnemyIgnited: 'Ignited',
  conditionEnemyChilled: 'Chilled',
  conditionEnemyFrozen: 'Frozen',
  conditionEnemyShocked: 'Shocked',
  conditionEnemyElectrocuted: 'Electrocuted',
  conditionEnemyMaimed: 'Maimed',
  conditionEnemyBlinded: 'Blinded',
  conditionEnemyIntimidated: 'Intimidated',
};
const NUMEROS: Record<string, string> = {
  multiplierRage: 'Rage',
  multiplierNearbyEnemies: tx('Enemigos cerca'),
};

/** Ajustes con una opción cambiada. Lo que queda como en la build no se guarda. */
export function conConfig(o: OpcionesCalculo, variable: string, valor: ValorConfig): AjustesCalculo {
  const config = { ...o.ajustes.config };
  if (o.config.find((c) => c.var === variable)?.original === valor) delete config[variable];
  else config[variable] = valor;
  return { ...o.ajustes, config };
}

/** Ajustes con otra habilidad; vacía, la de la build. */
export function conHabilidad(o: OpcionesCalculo, clave: string): AjustesCalculo {
  const { habilidad: _h, nombre: _n, ...resto } = o.ajustes;
  if (!clave) return resto;
  return { ...resto, habilidad: clave, nombre: o.habilidades.find((h) => h.clave === clave)?.nombre };
}

export const hayCambios = (a: AjustesCalculo): boolean => Boolean(a.habilidad) || Boolean(a.parte) || Object.keys(a.config ?? {}).length > 0;

/** `calculando`: se está rehaciendo el cálculo con el último cambio; las cifras son las de antes. */
export function renderCalculo(o: OpcionesCalculo, estado: { calculando?: boolean; error?: string } = {}): string {
  const propia = o.original.fullDps ? 'Full DPS' : o.original.nombre ?? '';
  const elegida = o.perdida ? '' : o.ajustes.habilidad ?? '';
  const habilidades = [...o.habilidades].sort((a, b) => b.dps - a.dps)
    // La de la build ya es la primera opción, salvo que mande su Full DPS.
    .filter((h) => o.original.fullDps || h.clave !== o.original.habilidad || h.clave === elegida)
    .map((h) => `<option value="${esc(h.clave)}"${h.clave === elegida ? ' selected' : ''}>${esc(h.nombre)} · ${cifra(h.dps)} DPS</option>`)
    .join('');
  const fila = (id: string, etiqueta: string, control: string) => `<div class="setting-row"><label for="${id}">${etiqueta}</label>${control}</div>`;

  // Lo que no cambia nada en esta build no se enseña, salvo que esté puesto o cambiado.
  const cambiada = (v: string) => o.ajustes.config?.[v] !== undefined;
  const alCaso = o.config.filter((c) => c.visible || cambiada(c.var));
  const enemigo = o.config.find((c) => c.var === 'enemyIsBoss');
  const numeros = alCaso.filter((c) => NUMEROS[c.var]).map((c) =>
    fila(`calculo-${c.var}`, NUMEROS[c.var], `<input type="number" class="num" id="calculo-${c.var}" data-calculo-numero="${c.var}" min="0" max="999" step="1" value="${esc(c.valor)}">`)).join('');
  const chips = (titulo: string, textos: Record<string, string>) => {
    const html = alCaso.filter((c) => textos[c.var]).map((c) =>
      `<button type="button" class="chip" data-calculo-chip="${c.var}" aria-pressed="${c.valor === true}"><span class="chip-dot" aria-hidden="true"></span>${esc(textos[c.var])}</button>`).join('');
    return html && `<div class="calculo-grupo" role="group" aria-label="${titulo}"><span class="setting-desc">${titulo}</span><div class="chip-row">${html}</div></div>`;
  };

  const cambios = hayCambios(o.ajustes) && !o.perdida || Object.keys(o.ajustes.config ?? {}).length > 0;
  const par = (nombre: string, ahora: number, antes: number) =>
    `<span>${nombre} <strong class="num">${cifra(ahora)}</strong>${cambios && cifra(ahora) !== cifra(antes) ? ` <span class="c-muted">${tx`(en la build, ${cifra(antes)})`}</span>` : ''}</span>`;
  const estadoHtml = estado.error
    ? `<span class="c-bad" role="alert">${esc(estado.error)}</span>`
    : estado.calculando
      ? `<span class="trade-loading-state"><span class="trade-spinner" aria-hidden="true"></span><span>${tx`Calculando con PoB2…`}</span></span>`
      : `${par('DPS', dpsDe(o.stats), dpsDe(o.original.stats))}${par('EHP', o.stats.TotalEHP ?? 0, o.original.stats.TotalEHP ?? 0)}`;

  return `${o.perdida ? `<p class="setting-desc aj-nota c-warn">${tx`La build ya no tiene ${esc(o.ajustes.nombre ?? '')}: se usa su habilidad.`}</p>` : ''}
    ${fila('calculo-habilidad', tx('Habilidad'), `<select id="calculo-habilidad"><option value="">${esc(tx`${propia} (la de la build)`)}</option>${habilidades}</select>`)}
    ${enemigo ? fila('calculo-enemigo', tx('Enemigo'), `<select id="calculo-enemigo">${ENEMIGOS.map(([v, t]) => `<option value="${v}"${v === enemigo.valor ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`) : ''}
    ${numeros}
    ${chips(tx('Tú'), TU)}
    ${chips(tx('El enemigo'), ENEMIGO)}
    ${o.otras.length ? `<p class="setting-desc aj-nota">${tx`La build trae además:`} ${esc(o.otras.join(' · '))}</p>` : ''}
    <div class="calculo-pie"><div class="calculo-cifras" role="status">${estadoHtml}</div><button type="button" data-calculo-restaurar${hayCambios(o.ajustes) ? '' : ' disabled'}>${tx`Como en la build`}</button></div>`;
}

export interface DepCalculo {
  leer: () => Promise<OpcionesCalculo | null>;
  guardar: (a: AjustesCalculo) => Promise<void>;
}

/** Rellena el panel. `actualizar` lo vuelve a leer: otra build, otro PoB2 u otros ajustes. */
export function crearCalculo(panel: HTMLElement, cuerpo: HTMLElement, dep: DepCalculo): { actualizar(): Promise<void> } {
  let datos: OpcionesCalculo | null = null;
  let mio = 0;

  const pintar = (estado: { calculando?: boolean; error?: string } = {}): void => {
    panel.hidden = !datos && !estado.error;
    const activo = cuerpo.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
    const selector = activo?.id ? `#${activo.id}` : activo?.dataset.calculoChip ? `[data-calculo-chip="${activo.dataset.calculoChip}"]` : '';
    cuerpo.innerHTML = datos ? renderCalculo(datos, estado) : `<p class="setting-desc aj-nota c-bad" role="alert">${esc(estado.error)}</p>`;
    if (selector) cuerpo.querySelector<HTMLElement>(selector)?.focus();
  };

  async function actualizar(): Promise<void> {
    const turno = ++mio;
    try {
      const nuevos = await dep.leer();
      if (turno !== mio) return;
      datos = nuevos;
      pintar();
    } catch (e) {
      if (turno !== mio) return;
      datos = null;
      pintar({ error: String(e) });
    }
  }

  function cambiar(ajustes: AjustesCalculo): void {
    if (!datos) return;
    // Se ve ya lo elegido y otro cambio seguido parte de él; las cifras llegan con el cálculo.
    datos = {
      ...datos, ajustes, perdida: datos.perdida && Boolean(ajustes.habilidad),
      config: datos.config.map((c) => ({ ...c, valor: ajustes.config?.[c.var] ?? c.original })),
    };
    mio++;
    pintar({ calculando: true });
    const turno = mio;
    // Guardar avisa del cambio y quien lo recibe llama a `actualizar`.
    dep.guardar(ajustes).catch((e) => { if (turno === mio) pintar({ error: String(e) }); });
  }

  cuerpo.addEventListener('change', (e) => {
    if (!datos) return;
    const c = e.target as HTMLInputElement | HTMLSelectElement;
    if (c.id === 'calculo-habilidad') cambiar(conHabilidad(datos, c.value));
    else if (c.id === 'calculo-enemigo') cambiar(conConfig(datos, 'enemyIsBoss', c.value));
    else if (c.dataset.calculoNumero) cambiar(conConfig(datos, c.dataset.calculoNumero, Math.min(999, Math.max(0, Math.round(Number(c.value) || 0)))));
  });
  cuerpo.addEventListener('click', (e) => {
    const boton = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!datos || !boton) return;
    if (boton.dataset.calculoChip) cambiar(conConfig(datos, boton.dataset.calculoChip, boton.getAttribute('aria-pressed') !== 'true'));
    else if (boton.hasAttribute('data-calculo-restaurar')) {
      const preservado: AjustesCalculo = {};
      if (datos.ajustes.itemSet !== undefined) preservado.itemSet = datos.ajustes.itemSet;
      if (datos.ajustes.skillSet !== undefined) preservado.skillSet = datos.ajustes.skillSet;
      if (datos.ajustes.treeSpec !== undefined) preservado.treeSpec = datos.ajustes.treeSpec;
      if (datos.ajustes.itemsOverride && Object.keys(datos.ajustes.itemsOverride).length > 0) {
        preservado.itemsOverride = datos.ajustes.itemsOverride;
      }
      cambiar(preservado);
    }
  });

  return { actualizar };
}
