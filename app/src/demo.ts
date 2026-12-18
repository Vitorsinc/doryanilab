// Datos de ejemplo para ver la interfaz en un navegador sin Tauri ni red (npm run web:dev).
// Los precios son inventados.
import type { Peticion } from './red';
import { ANILLO_AVANZADO, ANILLO_RARO, EXALTED, UNICO } from './test/ejemplos';

const ITEMS: Record<string, string> = { raro: ANILLO_RARO, avanzado: ANILLO_AVANZADO, exalted: EXALTED, unico: UNICO };

export function itemDemo(nombre: string | null): string {
  return ITEMS[nombre ?? 'raro'] ?? ANILLO_RARO;
}

export const httpDemo: Peticion = async (metodo, url) => {
  await new Promise((r) => setTimeout(r, 150));
  const ok = (cuerpo: unknown) => ({ estado: 200, cuerpo, cache: false });
  if (url.endsWith('/economy/leagues')) return ok([{ id: 'demo', name: 'Liga de ejemplo' }]);
  if (url.endsWith('/trade2/data/leagues')) return ok({ result: [{ id: 'Liga de ejemplo', text: 'Liga de ejemplo', realm: 'poe2' }] });
  if (url.includes('type=Currency')) {
    return ok({
      core: { primary: 'divine', secondary: 'exalted', rates: { exalted: 400, chaos: 30 }, items: [{ id: 'divine', name: 'Divine Orb' }, { id: 'exalted', name: 'Exalted Orb' }] },
      lines: [{ id: 'divine', primaryValue: 1 }, { id: 'exalted', primaryValue: 0.0025 }],
    });
  }
  if (url.includes('type=UniqueArmours')) {
    return ok({ lines: [
      { name: 'Tabula Rasa', baseType: 'Simple Robe', primaryValue: 0.6, listingCount: 41 },
      { name: 'Tabula Rasa', baseType: 'Simple Robe', primaryValue: 2.5, listingCount: 3, corrupted: true },
    ] });
  }
  if (url.endsWith('/trade2/data/stats')) {
    return ok({ result: [
      { id: 'explicit', entries: [
        { id: 'explicit.life', text: '+# to maximum Life' }, { id: 'explicit.fire', text: '+#% to Fire Resistance' },
        { id: 'explicit.adds', text: 'Adds # to # Physical Damage to Attacks' }, { id: 'explicit.mana', text: '#% increased Mana Cost of Skills' },
      ] },
      { id: 'implicit', entries: [{ id: 'implicit.cold', text: '+#% to Cold Resistance' }] },
    ] });
  }
  if (metodo === 'POST') return ok({ id: 'demo', result: ['a', 'b', 'c', 'd', 'e', 'f'], total: 37 });
  if (url.includes('/trade2/fetch/')) {
    const precios = [[150, 'exalted'], [180, 'exalted'], [1, 'divine'], [1, 'divine'], [1.5, 'divine'], [3, 'divine']] as const;
    return ok({ result: precios.map(([amount, currency]) => ({ listing: { price: { amount, currency } } })) });
  }
  return { estado: 404, cuerpo: null, cache: false };
};
