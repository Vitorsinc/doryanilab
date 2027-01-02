import { describe, expect, it } from 'vitest';
import { parsearItem } from './item';
import { tasar } from './motor-tasacion';
import { Divisas, type Ninja } from './ninja';
import { Trade } from './trade';

const STATS = ['# to maximum Life', '#% to Chaos Resistance', '#% increased Rarity of Items found', '#% increased Cast Speed'];
const MODS = ['+100 to maximum Life', '+17% to Chaos Resistance', '13% increased Rarity of Items found', '15% increased Cast Speed'];
const anillo = parsearItem(`Item Class: Rings\nRarity: Rare\nGrim Turn\nRuby Ring\n--------\nItem Level: 80\n--------\n${MODS.join('\n')}`)!;

function montar(vendedor = (i: number) => `v${i}`) {
  const busquedas: string[] = [];
  const trade = new Trade(async (metodo: string, url: string, cuerpo?: unknown) => {
    const bien = (c: unknown) => ({ estado: 200, cuerpo: c, cache: false });
    if (url.includes('data/stats')) return bien({ result: [{ id: 'explicit', entries: STATS.map((text, i) => ({ id: `explicit.${i}`, text, type: 'explicit' })) }] });
    if (metodo === 'POST') { busquedas.push(JSON.stringify(cuerpo)); return bien({ id: 'x', total: 10, result: Array.from({ length: 10 }, (_, i) => `${i}`) }); }
    return bien({ result: /fetch\/([^?]+)/.exec(url)![1].split(',').map((id) => ({
      listing: { price: { amount: 10 + Number(id), currency: 'divine' }, account: { name: vendedor(Number(id)) }, indexed: new Date().toISOString() },
      item: { name: 'Doom Loop', typeLine: 'Ruby Ring', baseType: 'Ruby Ring', rarity: 'Rare', ilvl: 80, identified: true, explicitMods: MODS.map((description) => ({ description, mods: [] })) },
    })) });
  }, 'Liga');
  const divisas = new Divisas();
  divisas.primaria = 'divine';
  divisas.tasas = new Map([['divine', 1]]);
  const ninja = {
    divisas,
    cargarDivisas: async () => {}, cargarExchange: async () => {}, cargarUnicos: async () => {},
    buscarExchange: (n: string) => (n === 'Chaos Orb' ? { nombre: n, valor: 0.02, enlace: 'https://poe.ninja/x' } : undefined),
    buscarUnico: () => [{ nombre: 'Headhunter', valor: 90, enlace: 'https://poe.ninja/y' }],
  } as unknown as Ninja;
  return { fuentes: { ninja, trade }, busquedas };
}

describe('motor de tasación', () => {
  it('basta con el item: prepara los mods, busca una vez, compara y da precio, rango y confianza', async () => {
    const { fuentes, busquedas } = montar();
    const r = await tasar(anillo, fuentes);
    expect(busquedas).toHaveLength(1);
    expect(busquedas[0]).toContain('"count"');
    expect(r.fuente).toBe('trade');
    expect(r.estimado).toBeGreaterThan(10);
    expect(r.estimado).toBeLessThan(19);
    expect(r.rango).toHaveLength(2);
    expect(r.confianza).toBe('alta');
    expect(r.resultado!.ofertas[0].similitud).toBe(100);
  });

  it('puede dejar fuera ofertas, como las tuyas', async () => {
    const { fuentes } = montar((i) => (i < 5 ? 'yo' : `v${i}`));
    const r = await tasar(anillo, fuentes, { excluir: (o) => o.vendedor === 'yo' });
    expect(r.resultado!.ofertas).toHaveLength(5);
    expect(r.estimado).toBeGreaterThanOrEqual(15);
  });

  it('la currency y los únicos salen de poe.ninja, sin gastar búsquedas', async () => {
    const { fuentes, busquedas } = montar();
    const moneda = parsearItem('Item Class: Stackable Currency\nRarity: Currency\nChaos Orb\n--------\nStack Size: 5/20')!;
    expect(await tasar(moneda, fuentes)).toMatchObject({ fuente: 'ninja', estimado: 0.02 });
    const unico = parsearItem('Item Class: Belts\nRarity: Unique\nHeadhunter\nHeavy Belt\n--------\nItem Level: 80\n--------\n+55 to maximum Life')!;
    expect(await tasar(unico, fuentes)).toMatchObject({ fuente: 'ninja', estimado: 90 });
    expect(busquedas).toHaveLength(0);
    expect((await tasar(unico, fuentes, { fuente: 'trade' })).fuente).toBe('trade');
    expect(busquedas).toHaveLength(1);
  });

  it('en modo exacto no corrige: lo que cuesta comprar uno que cumpla', async () => {
    const { fuentes, busquedas } = montar();
    const r = await tasar(anillo, fuentes, { ajustes: { modoPrecio: 'rapido' }, comparar: false });
    expect(busquedas[0]).not.toContain('"count"');
    expect(r).toMatchObject({ estimado: 12 });
    expect(r.rango).toBeUndefined();
  });
});
