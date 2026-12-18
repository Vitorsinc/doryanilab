// Extracción pura de propiedades del texto que copia PoE2 (cliente en inglés):
// defensas, requisitos, huecos de runa y cálculo de DPS / proyección Q20 de armas.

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
  rareza?: string;
  nivelItem?: number;
  nivelRequerido?: number;
  /** Calidad en % ("Quality: +20% (augmented)" → 20). */
  calidad?: number;
  /** Huecos de runa ("Sockets: S S" → 2). */
  huecosRuna?: number;
  armadura?: number;
  evasion?: number;
  escudoEnergia?: number;
  bloqueo?: number;
  espiritu?: number;
  arma?: PropiedadesArma;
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
  const texto = textoCrudo.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '').trim();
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
  if (lineaRareza) {
    const rareza = lineaRareza.replace(/^Rarity:\s*/, '').trim();
    if (rareza) prop.rareza = rareza;
  }

  let fisico: [number, number] | undefined;
  const elemental: Array<[number, number]> = [];
  let caos: [number, number] | undefined;
  let critico: number | undefined;
  let ataquesPorSegundo: number | undefined;
  let recarga: number | undefined;
  let incFisicoLocal = 0;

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

      if ((m = /^Quality(?:\s*\([^)]*\))?:\s*\+?(\d+(?:\.\d+)?)%/i.exec(linea))) {
        prop.calidad = Number(m[1]);
        continue;
      }

      if ((m = /^Sockets:\s*(.+)$/i.exec(linea))) {
        const runas = m[1].match(/\bS\b/g);
        if (runas && runas.length > 0) prop.huecosRuna = runas.length;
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

      const modLimpio = limpiarModLocal(linea);
      if ((m = /^(\d+(?:\.\d+)?)% increased Physical Damage$/.exec(modLimpio))) {
        incFisicoLocal += Number(m[1]);
      }
    }
  }

  const esArma = Boolean(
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

    const calidadActual = prop.calidad ?? 0;
    if (fisico && calidadActual < 20 && aps > 0) {
      const factorQ20 = (1 + (incFisicoLocal + 20) / 100) / (1 + (incFisicoLocal + calidadActual) / 100);
      const dpsFisicoQ20Bruto = dpsFisicoBruto * factorQ20;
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

function limpiarModLocal(linea: string): string {
  return linea
    .trim()
    .replace(/\s+—\s+Unscalable Value$/i, '')
    .replace(/\s*\((?:implicit|rune|enchant|desecrated|fractured|crafted)\)$/i, '')
    .replace(/(\d+(?:\.\d+)?)\(\s*-?\d+(?:\.\d+)?\s*-\s*-?\d+(?:\.\d+)?\s*\)/g, '$1')
    .trim();
}

function media([min, max]: [number, number]): number {
  return (min + max) / 2;
}

function redondear2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
