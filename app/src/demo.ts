// Datos de ejemplo para ver la interfaz en un navegador sin Tauri ni red (npm run web:dev).
// Los precios son inventados.
import { tx } from './i18n';
import type { Peticion } from './red';
import { ANILLO_AVANZADO, ANILLO_RARO, ARMADURA_RARA, EXALTED, MONTANTE_AVANZADO, PRECURSOR_TABLET, UNICO, WAYSTONE_PELIGROSO, WAYSTONE_PRECAUCION, WAYSTONE_SEGURO } from './test/ejemplos';

const LIGA = tx('Liga de ejemplo');

// ?item=arma (montante con DPS y P/S) · ?item=armadura (defensas) · ?item=waystone / ?item=tablet (chequeo de mapa).
const ITEMS: Record<string, string> = {
  raro: ANILLO_RARO, avanzado: ANILLO_AVANZADO, exalted: EXALTED, unico: UNICO, arma: MONTANTE_AVANZADO, armadura: ARMADURA_RARA,
  waystone: WAYSTONE_PELIGROSO, precaucion: WAYSTONE_PRECAUCION, seguro: WAYSTONE_SEGURO, tablet: PRECURSOR_TABLET,
};

export function itemDemo(nombre: string | null): string {
  return ITEMS[nombre ?? 'raro'] ?? ANILLO_RARO;
}

export const httpDemo: Peticion = async (metodo, url) => {
  await new Promise((r) => setTimeout(r, 150));
  const ok = (cuerpo: unknown) => ({ estado: 200, cuerpo, cache: false });
  if (url.endsWith('/economy/leagues')) return ok([{ id: 'demo', name: LIGA }]);
  if (url.endsWith('/trade2/data/leagues')) return ok({ result: [{ id: LIGA, text: LIGA, realm: 'poe2' }] });
  if (url.includes('type=Currency')) {
    return ok({
      core: { primary: 'divine', secondary: 'exalted', rates: { exalted: 400, chaos: 30 }, items: [{ id: 'divine', name: 'Divine Orb' }, { id: 'exalted', name: 'Exalted Orb' }] },
      lines: [{ id: 'divine', primaryValue: 1 }, { id: 'exalted', primaryValue: 0.0025, sparkline: { totalChange: 12.4, data: [0, -3.1, 2.4, 8.9, 5.2, 10.8, 12.4] } }],
    });
  }
  if (url.includes('type=UniqueArmours')) {
    return ok({ lines: [
      { name: 'Tabula Rasa', baseType: 'Simple Robe', primaryValue: 0.6, listingCount: 41, sparkLine: { totalChange: -18.5, data: [0, 6.2, 3.1, -4.8, -10.3, -15.9, -18.5] } },
      { name: 'Tabula Rasa', baseType: 'Simple Robe', primaryValue: 2.5, listingCount: 3, corrupted: true },
    ] });
  }
  if (url.endsWith('/trade2/data/static')) {
    const moneda = (color: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="${color}" stroke="#2a2216" stroke-width="3"/></svg>`)}`;
    return ok({ result: [{ id: 'Currency', label: 'Currency', entries: [
      { id: 'exalted', text: 'Exalted Orb', image: moneda('#dec48e') },
      { id: 'divine', text: 'Divine Orb', image: moneda('#f2cf73') },
      { id: 'chaos', text: 'Chaos Orb', image: moneda('#b7b0c8') },
    ] }] });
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
    const hace = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();
    const muestras = [
      { amount: 150, currency: 'exalted', vendedor: 'ExileOne', status: undefined, mins: 3, ilvl: 79, corrupted: false, name: 'Gale Coil', base: 'Sapphire Ring', mods: ['+24% to Cold Resistance', '+55 to maximum Life', '+16% to Fire Resistance'] },
      { amount: 180, currency: 'exalted', vendedor: 'KalandraFan', status: 'afk', mins: 14, ilvl: 81, corrupted: true, name: 'Blight Band', base: 'Sapphire Ring', mods: ['+20% to Cold Resistance', '+52 to maximum Life', '+18% to Fire Resistance', 'Adds 5 to 9 Physical Damage to Attacks'] },
      { amount: 1, currency: 'divine', vendedor: 'WraeclastShop', status: undefined, mins: 45, ilvl: 82, corrupted: false, name: 'Doom Loop', base: 'Sapphire Ring', mods: ['+28% to Cold Resistance', '+64 to maximum Life', '+22% to Fire Resistance', 'Adds 6 to 11 Physical Damage to Attacks'] },
      { amount: 1, currency: 'divine', vendedor: 'VaalOrNoBalls', status: undefined, mins: 130, ilvl: 80, corrupted: false, name: 'Storm Gyre', base: 'Ruby Ring', mods: ['+58 to maximum Life', '+20% to Fire Resistance', '+14% to Lightning Resistance'] },
      { amount: 1.5, currency: 'divine', vendedor: 'MirageTrader', status: 'dnd', mins: 60 * 19, ilvl: 84, corrupted: false, name: 'Vortex Circle', base: 'Sapphire Ring', mods: ['+29% to Cold Resistance', '+72 to maximum Life', '+26% to Fire Resistance', 'Adds 7 to 13 Physical Damage to Attacks'] },
      { amount: 3, currency: 'divine', vendedor: 'MirrorService', status: null, mins: 60 * 72, ilvl: 86, corrupted: false, name: 'Apocalypse Knot', base: 'Breach Ring', mods: ['+81 to maximum Life', '+34% to Fire Resistance', 'Adds 9 to 15 Physical Damage to Attacks'] },
    ];
    return ok({
      result: muestras.map((m) => ({
        listing: {
          price: { type: '~b/o', amount: m.amount, currency: m.currency },
          indexed: hace(m.mins),
          account: { name: m.vendedor, online: m.status === null ? null : { status: m.status } },
          whisper: `@${m.vendedor} Hi, I would like to buy your ${m.name} ${m.base} listed for ${m.amount} ${m.currency} in ${LIGA}`,
        },
        item: {
          name: m.name,
          icon: m.name === 'Doom Loop' ? `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="9" fill="none" stroke="#6a8fd8" stroke-width="5"/></svg>')}` : undefined,
          implicitMods: m.base.includes('Sapphire') ? ['+12% to Cold Resistance'] : undefined,
          typeLine: m.base,
          baseType: m.base,
          ilvl: m.ilvl,
          corrupted: m.corrupted,
          identified: true,
          explicitMods: m.mods,
        },
      })),
    });
  }
  return { estado: 404, cuerpo: null, cache: false };
};
