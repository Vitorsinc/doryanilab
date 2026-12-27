// Extracción pura de propiedades del texto que copia PoE2 (cliente en inglés):
// defensas, requisitos, huecos de runa y cálculo de DPS / proyección Q20 de armas.

import { parsearItem } from './item';
import { leerMapa } from './mapas';

interface DatoWaystone {
  etiqueta: string;
  valor: number;
  texto: string;
  filtro?: string;
}

function datosWaystone(texto: string): DatoWaystone[] {
  const item = parsearItem(texto);
  if (!item) return [];
  const { tier, propiedades: p } = leerMapa(item);
  const datos: DatoWaystone[] = [];
  function agregar(etiqueta: string, valor: number | undefined, porcentaje: boolean, filtro?: string) {
    if (valor !== undefined) datos.push({ etiqueta, valor, texto: porcentaje ? `${valor}%` : String(valor), filtro });
  }
  agregar('Waystone Tier', tier, false, 'map_tier');
  agregar('Revives Available', p.revives, false, 'map_revives');
  agregar('Monster Pack Size', p.packSize, true, 'map_packsize');
  agregar('Monster Effectiveness', p.efectividad, true, 'map_magic_monsters');
  agregar('Monster Rarity', p.rarezaMonstruos, true, 'map_rare_monsters');
  agregar('Magic Monsters', p.magicos, true, 'map_magic_monsters');
  agregar('Rare Monsters', p.raros, true, 'map_rare_monsters');
  agregar('Item Rarity', p.rareza, true, 'map_iir');
  agregar('Waystone Drop Chance', p.dropWaystone, true, 'map_bonus');
  agregar('Item Quantity', p.cantidad, true);
  agregar('Delirious', p.delirio, true);
  return datos;
}

export interface PropiedadesArma {
  fisico?: [number, number];
  elemental: Array<[number, number]>;
  caos?: [number, number];
  critico?: number;
  ataquesPorSegundo?: number;
  recarga?: number;
  dps: number;
  dpsFisico: number;
  dpsElemental: number;
  dpsCaos: number;
  dpsFisicoQ20?: number;
  dpsQ20?: number;
}

export interface Propiedades {
  waystone?: DatoWaystone[];
  rareza?: string;
  nivelItem?: number;
  nivelRequerido?: number;
  /** Nivel de la gema ("Level: 20 (Max)" → 20). */
  nivelGema?: number;
  /** Calidad en % ("Quality: +20% (augmented)" → 20). */
  calidad?: number;
  /** Huecos de soporte de una gema ("Sockets: G G G" → 3). */
  huecosGema?: number;
  /** Huecos de runa ("Sockets: S S" → 2). */
  huecosRuna?: number;
  armadura?: number;
  evasion?: number;
  escudoEnergia?: number;
  /** Las defensas a calidad 20, si tiene menos: el trade las compara así. */
  armaduraQ20?: number;
  evasionQ20?: number;
  escudoEnergiaQ20?: number;
  bloqueo?: number;
  espiritu?: number;
  /** Habilidades que concede («Grants Skill: Level 12 Conduit» → «Level 12 Conduit»). */
  habilidades?: string[];
  arma?: PropiedadesArma;
}

export type TipoLineaPropiedad = 'normal' | 'mod' | 'secundario' | 'separador';

export interface LineaPropiedad {
  etiqueta: string;
  valor: string;
  tipo: TipoLineaPropiedad;
  /** Texto secundario en la misma fila, en tenue (p. ej. «actual 87.00» junto al DPS a Q20). */
  extra?: string;
}

export interface OpcionesFormatoPropiedades {
  /** Si es `false`, omite `Item Rarity` (p. ej. en el overlay, donde ya va en la cabecera). Por defecto `true`. */
  incluirRareza?: boolean;
  /** Si es `false`, omite `Item Level` y `Requires Level` (el overlay los pone en la línea bajo el título). */
  incluirNiveles?: boolean;
  /** Con `true`, un item que puede llevar sockets de runa y no tiene muestra «Rune Sockets: 0», para poder filtrarlos. */
  socketsSiempre?: boolean;
}

/** Clases que pueden llevar sockets de runa (las bases con `socketLimit` en PoB2: armas y armaduras, sin carcaj). */
const CLASES_CON_SOCKETS = /^Item Class:\s*(?:Body Armours|Helmets|Gloves|Boots|Shields|Bucklers|Foci|Bows|Crossbows|Wands|Staves|Quarterstaves|Sceptres|Spears|Flails|Daggers|Claws|Talismans|(?:One|Two) Hand (?:Maces|Swords|Axes))\s*$/im;

export function admiteSockets(texto: string): boolean {
  return CLASES_CON_SOCKETS.test(texto);
}

const SEPARADOR = '--------';

export function leerPropiedades(texto: string): Propiedades {
  if (typeof texto !== 'string') return {};
  try {
    return leerPropiedadesInterno(texto);
  } catch {
    return {};
  }
}

function leerPropiedadesInterno(textoCrudo: string): Propiedades {
  const texto = textoCrudo.replace(/\r\n/g, '\n').replace(/[\uFEFF\u200b]/g, '').trim();
  if (!texto) return {};

  const secciones: string[][] = [[]];
  for (const lineaCruda of texto.split('\n')) {
    const linea = lineaCruda.trim();
    if (!linea) continue;
    if (linea === SEPARADOR) {
      secciones.push([]);
    } else {
      secciones[secciones.length - 1].push(linea);
    }
  }
  if (secciones.length < 2) return {};

  const cabecera = secciones[0] ?? [];
  const lineaClase = cabecera.find((l) => /^Item Class:\s*/.test(l));
  const lineaRareza = cabecera.find((l) => /^Rarity:\s*/.test(l));
  // Solo entiende texto de PoE2 en inglés; otros idiomas o texto ajeno devuelven {}.
  if (!lineaClase && !lineaRareza) return {};

  const prop: Propiedades = {};
  if (/^Item Class:\s*Waystones?$/i.test(lineaClase ?? '') || cabecera.some(l => /Waystone \(Tier \d+\)/i.test(l))) {
    prop.waystone = datosWaystone(texto);
  }
  if (lineaRareza) {
    const rareza = lineaRareza.replace(/^Rarity:\s*/, '').trim();
    if (rareza) prop.rareza = rareza;
  }
  const esGema = prop.rareza === 'Gem';
  const esUncut = cabecera.some((l) => /^Uncut (?:Skill|Spirit|Support) Gem\b/i.test(l));

  let fisico: [number, number] | undefined;
  const elemental: Array<[number, number]> = [];
  let caos: [number, number] | undefined;
  let critico: number | undefined;
  let ataquesPorSegundo: number | undefined;
  let recarga: number | undefined;

  for (const sec of secciones.slice(1)) {
    const esRequisitos = sec.some((l) => /^Requirements:$/i.test(l));

    for (const linea of sec) {
      let m: RegExpExecArray | null;

      if ((m = /^Item Level:\s*(\d+)/i.exec(linea))) {
        prop.nivelItem = Number(m[1]);
        continue;
      }

      if ((m = /^Requires:.*\bLevel\s+(\d+)/i.exec(linea))) {
        prop.nivelRequerido = Number(m[1]);
        continue;
      }

      if (esRequisitos && (m = /^Level:\s*(\d+)/i.exec(linea))) {
        prop.nivelRequerido = Number(m[1]);
        continue;
      }

      if (!esRequisitos && esGema && !esUncut && prop.nivelGema === undefined && (m = /^Level:\s*(\d+)/i.exec(linea))) {
        prop.nivelGema = Number(m[1]);
        continue;
      }

      if ((m = /^Grants Skill:\s*(.+)$/i.exec(linea))) {
        (prop.habilidades ??= []).push(m[1].replace(/\([^)]*\)/g, '').trim());
        continue;
      }

      if ((m = /^Quality(?:\s*\([^)]*\))?:\s*\+?(\d+(?:\.\d+)?)%/i.exec(linea))) {
        prop.calidad = Number(m[1]);
        continue;
      }

      if ((m = /^Sockets:\s*(.+)$/i.exec(linea))) {
        if (esGema) {
          const huecos = m[1].match(/[A-Za-z]/g);
          if (huecos && huecos.length > 0) prop.huecosGema = huecos.length;
        } else {
          const runas = m[1].match(/\bS\b/g);
          if (runas && runas.length > 0) prop.huecosRuna = runas.length;
        }
        continue;
      }

      if ((m = /^Armour:\s*(\d+(?:\.\d+)?)/i.exec(linea))) {
        prop.armadura = Number(m[1]);
        continue;
      }

      if ((m = /^Evasion Rating:\s*(\d+(?:\.\d+)?)/i.exec(linea))) {
        prop.evasion = Number(m[1]);
        continue;
      }

      if ((m = /^Energy Shield:\s*(\d+(?:\.\d+)?)/i.exec(linea))) {
        prop.escudoEnergia = Number(m[1]);
        continue;
      }

      if ((m = /^Block Chance:\s*(\d+(?:\.\d+)?)%/i.exec(linea))) {
        prop.bloqueo = Number(m[1]);
        continue;
      }

      if ((m = /^Spirit:\s*(\d+(?:\.\d+)?)/i.exec(linea))) {
        prop.espiritu = Number(m[1]);
        continue;
      }

      if ((m = /^Physical Damage:\s*(.+)$/i.exec(linea))) {
        const rango = extraerRangos(m[1])[0];
        if (rango) fisico = rango;
        continue;
      }

      if ((m = /^(?:Elemental|Fire|Cold|Lightning) Damage:\s*(.+)$/i.exec(linea))) {
        for (const rango of extraerRangos(m[1])) elemental.push(rango);
        continue;
      }

      if ((m = /^Chaos Damage:\s*(.+)$/i.exec(linea))) {
        const rango = extraerRangos(m[1])[0];
        if (rango) caos = rango;
        continue;
      }

      if ((m = /^Critical (?:Hit|Strike) Chance:\s*(\d+(?:\.\d+)?)%/i.exec(linea))) {
        critico = Number(m[1]);
        continue;
      }

      if ((m = /^Attacks per Second:\s*(\d+(?:\.\d+)?)/i.exec(linea))) {
        ataquesPorSegundo = Number(m[1]);
        continue;
      }

      if ((m = /^Reload Time:\s*(\d+(?:\.\d+)?)/i.exec(linea))) {
        recarga = Number(m[1]);
        continue;
      }
    }
  }

  // La calidad multiplica el total, también lo que ya suben los mods locales (comprobado con `extended` de ofertas reales).
  const calidadActual = prop.calidad ?? 0;
  const factorQ20 = 1.2 / (1 + calidadActual / 100);
  // A lo que ya no admite calidad, el trade le deja sus cifras actuales (comprobado con corruptos; el resto, por prudencia).
  const mejorable = calidadActual < 20 && !secciones.some((sec) => sec.some((l) => /^(?:Twice Corrupted|Corrupted|Mirrored|Sanctified|Unmodifiable)$/.test(l)));
  if (mejorable) {
    // El valor copiado viene redondeado: se parte de lo mínimo que puede ser, para que el propio item entre en la búsqueda.
    const aQ20 = (v: number) => Math.max(v, Math.floor((v - 0.5) * factorQ20));
    if (prop.armadura) prop.armaduraQ20 = aQ20(prop.armadura);
    if (prop.evasion) prop.evasionQ20 = aQ20(prop.evasion);
    if (prop.escudoEnergia) prop.escudoEnergiaQ20 = aQ20(prop.escudoEnergia);
  }

  const esArma = !esGema && Boolean(
    fisico ||
    elemental.length > 0 ||
    caos ||
    ataquesPorSegundo !== undefined ||
    recarga !== undefined,
  );

  if (esArma) {
    const aps = ataquesPorSegundo ?? 0;
    const dpsFisicoBruto = fisico ? media(fisico) * aps : 0;
    const dpsElementalBruto = elemental.reduce((acc, r) => acc + media(r), 0) * aps;
    const dpsCaosBruto = caos ? media(caos) * aps : 0;
    const dpsBruto = dpsFisicoBruto + dpsElementalBruto + dpsCaosBruto;

    const arma: PropiedadesArma = {
      elemental,
      dps: redondear2(dpsBruto),
      dpsFisico: redondear2(dpsFisicoBruto),
      dpsElemental: redondear2(dpsElementalBruto),
      dpsCaos: redondear2(dpsCaosBruto),
    };
    if (fisico) arma.fisico = fisico;
    if (caos) arma.caos = caos;
    if (critico !== undefined) arma.critico = critico;
    if (ataquesPorSegundo !== undefined) arma.ataquesPorSegundo = ataquesPorSegundo;
    if (recarga !== undefined) arma.recarga = recarga;

    if (fisico && mejorable && aps > 0) {
      // El mínimo y el máximo con calidad se truncan a entero antes de promediar.
      const dpsFisicoQ20Bruto = ((Math.floor(fisico[0] * factorQ20 + 1e-9) + Math.floor(fisico[1] * factorQ20 + 1e-9)) / 2) * aps;
      const dpsQ20Bruto = dpsBruto - dpsFisicoBruto + dpsFisicoQ20Bruto;
      arma.dpsFisicoQ20 = redondear2(dpsFisicoQ20Bruto);
      arma.dpsQ20 = redondear2(dpsQ20Bruto);
    }

    prop.arma = arma;
  }

  return prop;
}

function extraerRangos(texto: string): Array<[number, number]> {
  const rangos: Array<[number, number]> = [];
  for (const m of texto.matchAll(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/g)) {
    const min = Number(m[1]);
    const max = Number(m[2]);
    if (Number.isFinite(min) && Number.isFinite(max)) rangos.push([min, max]);
  }
  return rangos;
}

function media([min, max]: [number, number]): number {
  return (min + max) / 2;
}

function redondear2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function formatearDecimal2(n: number): string {
  return n.toFixed(2);
}

function esAumentado(texto: string | undefined, patron: RegExp): boolean {
  return Boolean(texto && patron.test(texto));
}

/**
 * Convierte `Propiedades` (de `leerPropiedades`) en líneas centradas estilo tooltip de PoE2
 * (etiquetas en inglés como en el juego) con separadores solo entre bloques presentes.
 * Si se pasa `texto`, detecta líneas con `(augmented)` para marcarlas como `mod` (#8888FF).
 */
export function formatearPropiedades(
  prop: Propiedades,
  texto?: string,
  opciones?: OpcionesFormatoPropiedades,
): LineaPropiedad[] {
  const incluirRareza = opciones?.incluirRareza ?? true;
  const grupoCabecera: LineaPropiedad[] = [];
  if (incluirRareza && prop.rareza) {
    grupoCabecera.push({ etiqueta: 'Item Rarity', valor: prop.rareza, tipo: 'normal' });
  }
  const incluirNiveles = opciones?.incluirNiveles ?? true;
  if (incluirNiveles && prop.nivelItem !== undefined) {
    grupoCabecera.push({ etiqueta: 'Item Level', valor: String(prop.nivelItem), tipo: 'normal' });
  }
  if (incluirNiveles && prop.nivelRequerido !== undefined) {
    grupoCabecera.push({ etiqueta: 'Requires Level', valor: String(prop.nivelRequerido), tipo: 'normal' });
  }

  const grupoRunas: LineaPropiedad[] = [];
  if (prop.huecosRuna !== undefined && prop.huecosRuna > 0) {
    grupoRunas.push({ etiqueta: 'Rune Sockets', valor: String(prop.huecosRuna), tipo: 'normal' });
  } else if (opciones?.socketsSiempre && texto && admiteSockets(texto)) {
    grupoRunas.push({ etiqueta: 'Rune Sockets', valor: '0', tipo: 'normal' });
  }

  const grupoStats: LineaPropiedad[] = (prop.waystone ?? []).map(d => ({
    etiqueta: d.etiqueta, valor: d.texto, tipo: 'normal',
  }));
  const extraQ20 = (v: number | undefined) => (v === undefined ? {} : { extra: `Q20 ${v}` });
  if (prop.nivelGema !== undefined) {
    const tipoNivel: TipoLineaPropiedad = esAumentado(texto, /^\s*Level:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Gem Level', valor: String(prop.nivelGema), tipo: tipoNivel });
  }
  if (prop.huecosGema !== undefined && prop.huecosGema > 0) {
    grupoStats.push({ etiqueta: 'Gem Sockets', valor: String(prop.huecosGema), tipo: 'normal' });
  }
  if (prop.calidad !== undefined && prop.calidad > 0) {
    grupoStats.push({ etiqueta: 'Quality', valor: `+${prop.calidad}%`, tipo: 'mod' });
  }

  if (prop.arma) {
    const { arma } = prop;
    // Con calidad < 20 se muestra como principal el DPS a calidad 20 (como PoE Overlay II) y el actual, en tenue.
    const q20 = (prop.calidad ?? 0) < 20 && arma.dpsQ20 !== undefined && arma.dpsQ20 > 0;
    const sufijo = q20 ? ' (Q20)' : '';
    const dps = q20 ? arma.dpsQ20! : arma.dps;
    const dpsFisico = q20 && arma.dpsFisicoQ20 !== undefined ? arma.dpsFisicoQ20 : arma.dpsFisico;
    if (dps > 0) {
      const linea: LineaPropiedad = { etiqueta: `DPS${sufijo}`, valor: formatearDecimal2(dps), tipo: 'mod' };
      if (q20 && arma.dps > 0) linea.extra = `actual ${formatearDecimal2(arma.dps)}`;
      grupoStats.push(linea);
    }
    if (dpsFisico > 0) {
      grupoStats.push({ etiqueta: `Physical DPS${sufijo}`, valor: formatearDecimal2(dpsFisico), tipo: 'mod' });
    }
    if (arma.dpsElemental > 0) {
      grupoStats.push({ etiqueta: 'Elemental DPS', valor: formatearDecimal2(arma.dpsElemental), tipo: 'mod' });
    }
    if (arma.dpsCaos > 0) {
      grupoStats.push({ etiqueta: 'Chaos DPS', valor: formatearDecimal2(arma.dpsCaos), tipo: 'mod' });
    }
    if (arma.critico !== undefined) {
      const tipoCrit: TipoLineaPropiedad = esAumentado(texto, /^\s*Critical (?:Hit|Strike) Chance:[^\r\n]*\(augmented\)/im)
        ? 'mod'
        : 'normal';
      grupoStats.push({ etiqueta: 'Critical Hit Chance', valor: `${formatearDecimal2(arma.critico)}%`, tipo: tipoCrit });
    }
    if (arma.ataquesPorSegundo !== undefined) {
      const tipoAps: TipoLineaPropiedad = esAumentado(texto, /^\s*Attacks per Second:[^\r\n]*\(augmented\)/im)
        ? 'mod'
        : 'normal';
      grupoStats.push({ etiqueta: 'Attacks per Second', valor: formatearDecimal2(arma.ataquesPorSegundo), tipo: tipoAps });
    }
    if (arma.recarga !== undefined) {
      const tipoRec: TipoLineaPropiedad = esAumentado(texto, /^\s*Reload Time:[^\r\n]*\(augmented\)/im)
        ? 'mod'
        : 'normal';
      grupoStats.push({ etiqueta: 'Reload Time', valor: `${formatearDecimal2(arma.recarga)}s`, tipo: tipoRec });
    }
  }

  if (prop.armadura !== undefined) {
    const tipoArm: TipoLineaPropiedad = esAumentado(texto, /^\s*Armour:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Armour', valor: String(prop.armadura), tipo: tipoArm, ...extraQ20(prop.armaduraQ20) });
  }
  if (prop.evasion !== undefined) {
    const tipoEva: TipoLineaPropiedad = esAumentado(texto, /^\s*Evasion Rating:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Evasion Rating', valor: String(prop.evasion), tipo: tipoEva, ...extraQ20(prop.evasionQ20) });
  }
  if (prop.escudoEnergia !== undefined) {
    const tipoEs: TipoLineaPropiedad = esAumentado(texto, /^\s*Energy Shield:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Energy Shield', valor: String(prop.escudoEnergia), tipo: tipoEs, ...extraQ20(prop.escudoEnergiaQ20) });
  }
  if (prop.bloqueo !== undefined) {
    const tipoBloq: TipoLineaPropiedad = esAumentado(texto, /^\s*Block Chance:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Block chance', valor: `${prop.bloqueo}%`, tipo: tipoBloq });
  }
  if (prop.espiritu !== undefined) {
    const tipoEsp: TipoLineaPropiedad = esAumentado(texto, /^\s*Spirit:[^\r\n]*\(augmented\)/im) ? 'mod' : 'normal';
    grupoStats.push({ etiqueta: 'Spirit', valor: String(prop.espiritu), tipo: tipoEsp });
  }

  const grupoHabilidades = (prop.habilidades ?? []).map((valor): LineaPropiedad => ({ etiqueta: 'Grants Skill', valor, tipo: 'mod' }));

  const grupos = [grupoCabecera, grupoRunas, grupoStats, grupoHabilidades].filter((g) => g.length > 0);
  const lineas: LineaPropiedad[] = [];
  for (let i = 0; i < grupos.length; i++) {
    if (i > 0) lineas.push({ etiqueta: '', valor: '', tipo: 'separador' });
    lineas.push(...grupos[i]);
  }
  return lineas;
}
