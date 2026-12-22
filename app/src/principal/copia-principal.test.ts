import { describe, expect, it, vi } from 'vitest';
import { analizarCrafteo } from '../crafteo';
import { modsDeBase } from '../bases';
import { parsearItem } from '../item';
import { CLAVE_COPIA, leerCopia } from '../item-visto';
import { CLAVE_PLAN, faseDe, planificar } from '../planificador';
import { Divisas } from '../ninja';
import { crearCopia } from './copia-principal';
import { nombreCorto } from './copia-vista';

const TEXTO = 'Item Class: Rings\nRarity: Rare\nDoom Loop\nSapphire Ring\n--------\nItem Level: 80\n--------\n+25% to Cold Resistance (implicit)\n--------\n+85 to maximum Life\n+35% to Fire Resistance\n+30% to Lightning Resistance\n7% increased Nonsense\n--------\nNote: ~b/o 2 divine\n';
const BASE = 'Item Class: Rings\nRarity: Normal\nSapphire Ring\n--------\nItem Level: 80\n--------\n+25% to Cold Resistance (implicit)\n';
const MAGICO = 'Item Class: Rings\nRarity: Magic\nHale Sapphire Ring\n--------\nItem Level: 80\n--------\n+25% to Cold Resistance (implicit)\n--------\n+85 to maximum Life\n';
const PRECIO = (n: string): number => (/Perfect|Fracturing|Omen/.test(n) ? 0.2 : /Greater/.test(n) ? 0.02 : /Transm|Augm/.test(n) ? 0.0005 : 0.01);

const analizar = async (texto: string) => {
  const item = parsearItem(texto)!;
  // De un mágico el texto no da la base suelta: en la app la pone PoB2.
  const base = item.base || /\w+ Ring(?=\n)/.exec(texto)![0];
  return analizarCrafteo(item, (await modsDeBase({ ...item, base }))!);
};

function montar(guardado = new Map<string, string>()) {
  const escuchas: Record<string, (e: unknown) => void> = {};
  const pieza = () => ({ innerHTML: '', textContent: '', value: '', hidden: false, addEventListener() {}, querySelector: () => null });
  const zona = pieza(), boton = pieza(), aviso = pieza(), campo = pieza();
  const raiz = {
    innerHTML: '', addEventListener: (t: string, f: (e: unknown) => void) => { escuchas[t] = f; },
    querySelector: (q: string) => (q.includes('todo') ? zona : q.includes('ultimo') ? boton : q === 'textarea' ? campo : aviso),
  };
  const divisas = new Divisas();
  divisas.tasas.set('exalted', 400);
  const buscarHecho = vi.fn(async () => ({ precio: 1, total: 7, enlace: 'https://x', sinReconocer: 0 }));
  const vista = crearCopia(raiz as never, {
    ninja: async () => ({ divisas, buscarExchange: (n: string) => ({ valor: PRECIO(n) }), icono: () => undefined }) as never,
    buscarHecho, abrirEnlace: () => {},
    storage: { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => void guardado.set(k, v), removeItem: (k) => void guardado.delete(k) },
  });
  const pulsar = (dataset: Record<string, string>) => escuchas.click({ target: { closest: () => ({ dataset }) }, preventDefault() {} });
  return { vista, zona, aviso, guardado, pulsar, buscarHecho };
}

describe('copiar un item', () => {
  it('enseña la ruta por fases y lo que piden, sin tocar el plan del planificador', async () => {
    const { vista, zona, guardado } = montar(new Map([[CLAVE_PLAN, 'el mío']]));
    expect(await vista.copiar({ texto: TEXTO })).toBeUndefined();
    await vi.waitFor(() => expect(zona.innerHTML).toContain('La ruta entera, en'), 20_000);
    expect(zona.innerHTML).toContain('Consigue uno de los 3 mods');
    expect(zona.innerHTML.split('copia-ahora-que')[1].split('</div>')[0]).toContain('Orb of Transmutation');
    expect(zona.innerHTML).toContain('Empieza con un Sapphire Ring normal de nivel 80');
    expect(zona.innerHTML).toContain('No entra en la ruta: 7% increased Nonsense');
    expect(zona.innerHTML).toContain('Lo que piden por el que viste');
    expect(zona.innerHTML).not.toContain('NaN');
    expect(guardado.get(CLAVE_PLAN)).toBe('el mío');
    expect(leerCopia({ getItem: (k) => guardado.get(k) ?? null })?.nombre).toBe('Doom Loop');
  }, 30_000);

  it('sigue al item copiado del juego y dice en qué fase está; si es de otra base, no', async () => {
    const { vista, zona } = montar();
    await vista.copiar({ texto: TEXTO });
    await vi.waitFor(() => expect(zona.innerHTML).toContain('La ruta entera, en'), 20_000);
    vista.mostrar(await analizar(MAGICO));
    await vi.waitFor(() => expect(zona.innerHTML).toContain('Estás en la fase 2.'), 20_000);
    expect(zona.innerHTML.match(/is-hecho/g)).toHaveLength(1);
    vista.mostrar(await analizar(MAGICO.replaceAll('Sapphire Ring', 'Ruby Ring')));
    await vi.waitFor(() => expect(zona.innerHTML).toContain('Para empezar'), 20_000);
  }, 60_000);

  it('al quitar un mod recalcula sin él y deja de comparar con el que se vio', async () => {
    const { vista, zona, guardado, pulsar } = montar();
    await vista.copiar({ texto: TEXTO });
    await vi.waitFor(() => expect(zona.innerHTML).toContain('La ruta entera, en'), 20_000);
    pulsar({ copia: 'quitar', i: '0' });
    await vi.waitFor(() => expect(zona.innerHTML).toContain('Consigue uno de los 2 mods'), 20_000);
    expect(zona.innerHTML).toContain('No se sabe cuánto piden por él');
    pulsar({ copia: 'borrar' });
    expect(guardado.has(CLAVE_COPIA)).toBe(false);
    await vi.waitFor(() => expect(zona.innerHTML).toBe(''));
  }, 60_000);

  it('avisa si lo pegado no es un item', async () => {
    const { vista, aviso } = montar();
    expect(await vista.copiar({ texto: 'hola' })).toBeTruthy();
    expect(aviso.textContent).toBeTruthy();
  });

  it('deja solo el nombre de cada mod', () => {
    expect(nombreCorto('+(80-99) to maximum Life')).toBe('maximum Life');
    expect(nombreCorto('+(36-40)% to Fire Resistance')).toBe('Fire Resistance');
    expect(nombreCorto('Adds (14-15) to (22-24) Cold damage to Attacks')).toBe('Cold damage to Attacks');
    expect(nombreCorto('(10-12)% increased Cast Speed')).toBe('increased Cast Speed');
  });
});

describe('fases de la ruta', () => {
  const objetivos = [
    { grupo: 'IncreasedLife', tipo: 'Prefix' as const, tierMin: 3 }, { grupo: 'FireResistance', tipo: 'Suffix' as const, tierMin: 3 },
    { grupo: 'LightningResistance', tipo: 'Suffix' as const, tierMin: 3 },
  ];

  it('las fases suman el coste medio y cubren los estados del item', async () => {
    const base = await analizar(BASE);
    const r = planificar(base, objetivos, { precio: PRECIO, precioBase: 0.0025, fases: true });
    if ('error' in r) throw new Error(r.error);
    const fases = r.fases!;
    expect(fases.length).toBeGreaterThan(1);
    expect(fases.length).toBeLessThan(8);
    const suma = fases.reduce((a, f) => a + f.coste, 0);
    expect(Math.abs(suma / r.costeMedio - 1)).toBeLessThan(0.1);
    for (const f of fases) expect(f.exito + f.aBase + (f.atras?.prob ?? 0)).toBeLessThanOrEqual(1 + 1e-9);
    expect(faseDe(fases, base, objetivos)).toBe(0);
    expect(faseDe(fases, await analizar(MAGICO), objetivos)).toBe(1);
  });

  it('con esfuerzo gasta menos bases, y el coste que da no lo incluye', async () => {
    const base = await analizar(BASE);
    const op = { precio: PRECIO, precioBase: 0.0025 };
    const barata = planificar(base, objetivos, op);
    if ('error' in barata) throw new Error(barata.error);
    const comoda = planificar(base, objetivos, { ...op, esfuerzo: barata.costeMedio / 100 });
    if ('error' in comoda) throw new Error(comoda.error);
    expect(comoda.basesMedias!).toBeLessThan(barata.basesMedias!);
    expect(comoda.costeMedio).toBeGreaterThanOrEqual(barata.costeMedio * (1 - 1e-3));
    const simulado = comoda.consumo.reduce((a, c) => a + c.coste, 0) + comoda.basesMedias! * op.precioBase;
    expect(Math.abs(simulado / comoda.costeMedio - 1)).toBeLessThan(0.1);
  });
});
