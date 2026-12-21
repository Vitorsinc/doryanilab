// Codificación y decodificación de planes de crafteo en un código de texto compartible («OMP1:...»).
import { MAX_EVITAR, MAX_OBJETIVOS, type EvitarPlan, type ObjetivoPlan, type PlanGuardado } from './planificador';

const PREFIJO = 'OMP1:';
const MAX_TEXTO = 120;
const MAX_LONGITUD_CUERPO = 8192;

interface PlanCompacto {
  b: string;
  c: string;
  o: Array<[string, 'P' | 'S', number]>;
  p: number;
  /** Mods a evitar (opcional: los códigos antiguos no lo traen). */
  e?: Array<[string, 'P' | 'S']>;
}

function aBase64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = '';
  for (let i = 0; i < bytes.length; i++) {
    binario += String.fromCharCode(bytes[i]);
  }
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(codificado: string): string | null {
  if (codificado.length === 0 || codificado.length > MAX_LONGITUD_CUERPO) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(codificado)) return null;
  const resto = codificado.length % 4;
  if (resto === 1) return null;
  const relleno = resto === 0 ? '' : '='.repeat(4 - resto);
  const b64 = codificado.replace(/-/g, '+').replace(/_/g, '/') + relleno;
  const binario = atob(b64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) {
    bytes[i] = binario.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** Codifica un plan de crafteo en un texto compacto con prefijo «OMP1:» y base64url sin relleno. */
export function codificarPlan(plan: PlanGuardado): string {
  const compacto: PlanCompacto = {
    b: plan.base,
    c: plan.clase,
    o: plan.objetivos.map((o) => [o.grupo, o.tipo === 'Prefix' ? 'P' : 'S', o.tierMin]),
    p: plan.precioBaseEx,
  };
  if (plan.evitar && plan.evitar.length > 0) {
    compacto.e = plan.evitar.map((v) => [v.grupo, v.tipo === 'Prefix' ? 'P' : 'S']);
  }
  return PREFIJO + aBase64Url(JSON.stringify(compacto));
}

/** Decodifica y valida un código de plan; devuelve null ante cualquier error sin lanzar excepciones. */
export function decodificarPlan(texto: string): PlanGuardado | null {
  try {
    if (typeof texto !== 'string') return null;
    const limpio = texto.trim();
    if (!limpio.startsWith(PREFIJO)) return null;

    const json = deBase64Url(limpio.slice(PREFIJO.length));
    if (json === null) return null;

    const crudo: unknown = JSON.parse(json);
    if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) return null;

    const { b, c, o, p, e } = crudo as Record<string, unknown>;
    if (typeof b !== 'string' || b.trim().length === 0 || b.length > MAX_TEXTO) return null;
    if (typeof c !== 'string' || c.length > MAX_TEXTO) return null;
    if (typeof p !== 'number' || !Number.isFinite(p) || p < 0) return null;
    if (!Array.isArray(o) || o.length === 0 || o.length > MAX_OBJETIVOS) return null;

    const objetivos: ObjetivoPlan[] = [];
    const vistos = new Set<string>();

    for (const item of o) {
      if (!Array.isArray(item) || item.length !== 3) return null;
      const [grupo, tipoCorto, tierMin] = item as unknown[];
      if (typeof grupo !== 'string' || grupo.trim().length === 0 || grupo.length > MAX_TEXTO) return null;
      if (tipoCorto !== 'P' && tipoCorto !== 'S') return null;
      if (typeof tierMin !== 'number' || !Number.isSafeInteger(tierMin) || tierMin < 1) return null;

      const clave = `${tipoCorto}:${grupo}`;
      if (vistos.has(clave)) return null;
      vistos.add(clave);

      objetivos.push({
        grupo,
        tipo: tipoCorto === 'P' ? 'Prefix' : 'Suffix',
        tierMin,
      });
    }

    const evitar: EvitarPlan[] = [];
    if (e !== undefined) {
      if (!Array.isArray(e) || e.length > MAX_EVITAR) return null;
      for (const item of e) {
        if (!Array.isArray(item) || item.length !== 2) return null;
        const [grupo, tipoCorto] = item as unknown[];
        if (typeof grupo !== 'string' || grupo.trim().length === 0 || grupo.length > MAX_TEXTO) return null;
        if (tipoCorto !== 'P' && tipoCorto !== 'S') return null;
        // Un mod no puede ser objetivo y a la vez evitarse, ni repetirse.
        const clave = `${tipoCorto}:${grupo}`;
        if (vistos.has(clave)) return null;
        vistos.add(clave);
        evitar.push({ grupo, tipo: tipoCorto === 'P' ? 'Prefix' : 'Suffix' });
      }
      if (objetivos.length + evitar.length > MAX_OBJETIVOS) return null;
    }

    return {
      base: b,
      clase: c,
      objetivos,
      precioBaseEx: p === 0 ? 0 : p,
      ...(evitar.length > 0 ? { evitar } : {}),
    };
  } catch {
    return null;
  }
}
