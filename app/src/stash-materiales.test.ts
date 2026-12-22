import { describe, expect, it, vi } from 'vitest';
import { analizarCrafteo, type RespuestaModsPob } from './crafteo';
import { modsDeBase } from './bases';
import type { Item } from './item';
import { planificar, type ResultadoPlan } from './planificador';
import { conectarPlan, materialesHtml, type DatosPlan } from './principal/plan-vista';
import { guardarLectura, leerCapturas, type CapturasLiga, type CasillaStash } from './stash-capturas';
import { existenciasDe, materialDelPlan } from './stash-materiales';
import anillo from './test/pob-mods-anillo.json';

const SIN_NOMBRES = { huecos: {}, iconos: [] };
const casilla = (id: string, objeto: string | null, cantidad: number | null, extra: Partial<CasillaStash> = {}): CasillaStash =>
  ({ id, tipo: 'fijo', objeto, cantidad, aproximada: false, icono: null, ...extra });
const pestana = (casillas: CasillaStash[], fecha = '2026-12-22T10:00:00.000Z', tapadas?: string[]) => ({ nombre: 'x', fecha, casillas, ...(tapadas ? { tapadas } : {}) });

describe('existenciasDe', () => {
  it('distingue no tener nada de no haber leído la pestaña', () => {
    const e = existenciasDe({ currency: pestana([casilla('40,463', 'Exalted Orb', 7)]) }, SIN_NOMBRES);
    expect(e('Exalted Orb')).toMatchObject({ cantidad: 7, dudosa: false });
    expect(e('Chaos Orb')).toMatchObject({ cantidad: 0, dudosa: false });
    expect(e('Chaos Orb').sinLeer).toBeUndefined();
    expect(e('Essence of the Body')).toMatchObject({ cantidad: 0, sinLeer: 'Essence' });
  });

  it('suma lo que hay en otras pestañas y da la fecha más antigua', () => {
    const capturas: CapturasLiga = {
      currency: pestana([casilla('40,463', 'Exalted Orb', 7)], '2026-12-22T10:00:00.000Z'),
      ritual: pestana([casilla('9,9', 'Exalted Orb', 5, { aproximada: true })], '2026-12-20T10:00:00.000Z'),
    };
    expect(existenciasDe(capturas, SIN_NOMBRES)('exalted orb')).toMatchObject({ cantidad: 12, aproximada: true, fecha: '2026-12-20T10:00:00.000Z' });
  });

  it('una cantidad ilegible, un hueco tapado o un material sin hueco conocido quedan en duda', () => {
    const e = existenciasDe({ currency: pestana([casilla('40,463', 'Exalted Orb', null)], undefined, ['40,553']) }, SIN_NOMBRES);
    expect(e('Exalted Orb').dudosa).toBe(true);
    expect(e('Chaos Orb').dudosa).toBe(true);
    expect(e('Vermilion Gold')).toMatchObject({ dudosa: true, sinHueco: true });
  });

  it('la lectura apunta los huecos tapados hasta que se ven', () => {
    const datos = new Map<string, string>();
    const a = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) };
    const leer = (visible: boolean) => guardarLectura('L', {
      ancho: 2560, alto: 1440, pestana: 'currency', nombre: 'Currency',
      casillas: [{ ...casilla('40,553', 'Chaos Orb', visible ? 0 : null), x: 0, y: 0, lado: 1, visible }],
    }, new Date(), a);
    leer(false);
    leer(false);
    expect(leerCapturas('L', a).currency.tapadas).toEqual(['40,553']);
    leer(true);
    expect(leerCapturas('L', a).currency.tapadas).toBeUndefined();
    leer(false); // ya se vio vacío
    expect(leerCapturas('L', a).currency.tapadas).toBeUndefined();
  });
});

describe('materialDelPlan', () => {
  it('si ya hay bastante da igual que falte algo por leer', () => {
    const e = existenciasDe({ ritual: pestana([casilla('9,9', 'Exalted Orb', 5)]) }, SIN_NOMBRES);
    expect(materialDelPlan('Exalted Orb', 5, e)).toMatchObject({ falta: 0, seguro: true });
    expect(materialDelPlan('Exalted Orb', 8, e)).toMatchObject({ falta: 3, seguro: false });
  });
});

const resp = anillo as unknown as RespuestaModsPob;
const item: Item = { idioma: 'en', clase: 'Rings', rareza: 'Normal', nombre: resp.base, base: resp.base, nivelItem: 82, corrupto: false, sinIdentificar: false, mods: [], texto: 'anillo' };
const crafteo = analizarCrafteo(item, resp);
const objetivos = [{ grupo: 'FireResistance', tipo: 'Suffix' as const, tierMin: 3 }];

it('el plan dice cuántas unidades bastan en 3 de cada 4 crafteos', () => {
  const r = planificar(crafteo, objetivos, { precio: () => 0.001, precioBase: 0.01 }) as ResultadoPlan;
  expect(r.consumo.length).toBeGreaterThan(0);
  for (const c of r.consumo) {
    expect(Number.isInteger(c.necesarios)).toBe(true);
    // Lo que se gasta en menos de 1 de cada 4 crafteos no hace falta tenerlo.
    if (c.usos < 0.25) expect(c.necesarios).toBe(0);
  }
  // El primer paso se da siempre.
  for (const m of r.siguiente!.monedas) expect(r.consumo.find((c) => c.moneda === m)!.necesarios).toBeGreaterThanOrEqual(1);
});

it('el coste medio cuadra con lo que sale al simular la ruta aunque el tanteo inicial se quede corto', async () => {
  const mods = (await modsDeBase({ base: 'Sapphire Ring', nivelItem: 82, rareza: 'Normal' }))!;
  const c = analizarCrafteo({ ...item, nombre: 'Sapphire Ring', base: 'Sapphire Ring' }, mods);
  const metas = [
    { grupo: 'IncreasedLife', tipo: 'Prefix' as const, tierMin: 3 },
    { grupo: 'AllResistances', tipo: 'Suffix' as const, tierMin: 3 },
    { grupo: 'ChaosResistance', tipo: 'Suffix' as const, tierMin: 3 },
  ];
  const precio = (n: string) => (/Perfect/.test(n) ? 15 : /Greater|Omen/.test(n) ? 6 : /Essence/.test(n) ? 3 : 0.9);
  const r = planificar(c, metas, { precio, precioBase: 1 }) as ResultadoPlan;
  const simulado = r.consumo.reduce((s, x) => s + x.coste, 0) + r.basesMedias!;
  expect(Math.abs(simulado / r.costeMedio - 1)).toBeLessThan(0.1);
});

describe('panel del planificador', () => {
  const consumo = [
    { moneda: 'Exalted Orb', usos: 10, coste: 20, necesarios: 14 },
    { moneda: 'Chaos Orb', usos: 2, coste: 8, necesarios: 3 },
    { moneda: 'Essence of the Body', usos: 1, coste: 5, necesarios: 1 },
  ];
  const datos = (capturas?: CapturasLiga): DatosPlan => ({
    crafteo, plan: { base: resp.base, clase: 'Rings', objetivos, precioBaseEx: 1 }, compra: { estado: 'libre' }, formatear: (v) => `${v} ex`,
    resultado: { costeMedio: 33, consumo, pasos: [], completo: false, aproximado: false, sinPrecio: [] },
    ...(capturas ? { existencias: existenciasDe(capturas, SIN_NOMBRES) } : {}),
  });

  it('cuenta el coste de lo que falta y deja fuera lo que no se sabe', () => {
    const html = materialesHtml(datos({ currency: pestana([casilla('40,463', 'Exalted Orb', 4), casilla('40,553', 'Chaos Orb', 3)]) }));
    expect(html).toContain('Tienes 4 de 14');
    expect(html).toContain('data-moneda="Exalted Orb" data-cantidad="10"');
    expect(html).toContain('Tienes 3 de 3');
    expect(html).not.toContain('data-moneda="Chaos Orb"');
    expect(html).toContain('falta leer la pestaña Essence');
    expect(html).toContain('20 ex</strong>'); // 10 exalted a 2
    expect(html).toContain('Sin contar 1 material');
  });

  it('sin ninguna lectura dice cómo hacerla', () => {
    const html = materialesHtml(datos());
    expect(html).toContain('tecla de captura (F8)');
    expect(html).toContain('Necesitas 14');
    expect(html).not.toContain('Te falta por comprar');
  });

  it('el botón manda el material y la cantidad', () => {
    let clic: (e: unknown) => void = () => {};
    const contenedor = { contains: () => true, addEventListener: (t: string, f: typeof clic) => { if (t === 'click') clic = f; } };
    const comprarMaterial = vi.fn();
    conectarPlan(contenedor as never, { datos: () => null, cambiarPlan: () => {}, cambiarUnidad: () => {}, comprarHecho: () => {}, comprarMaterial, abrirEnlace: () => {} });
    clic({ target: { closest: () => ({ dataset: { plan: 'comprar-material', moneda: 'Exalted Orb', cantidad: '10' } }) }, preventDefault() {} });
    expect(comprarMaterial).toHaveBeenCalledWith('Exalted Orb', 10);
  });
});
