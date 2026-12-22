// Materiales de Craft con los datos reales de la app: qué hay para cada base, planificador, Afijos y emulador.
import { describe, expect, it } from 'vitest';
import { claseDeBase, conMateriales, modsDeBase } from './bases';
import { analizarCrafteo, esAleacion, esLiquido, gruposDisponibles, poolCompleto, type RespuestaModsPob } from './crafteo';
import datos from './datos-bases.json';
import { deshacer, esErrorEmulador, type EstadoEmulador, type ModEmulado, type ResultadoAplicar } from './emulador';
import { aplicarMaterial, elegirRevelado, lineasConCalidad, marcar, materialesDe, omensDeMaterial, reforjar, volverARevelar } from './emulador-materiales';
import type { Item } from './item';
import { metodosParaObjetivo, planificar } from './planificador';

const item = (clase: string, base: string, nivelItem = 82): Item => ({ idioma: 'en', clase, rareza: 'Normal', nombre: base, base, nivelItem, corrupto: false, sinIdentificar: false, mods: [], texto: '' }) as unknown as Item;
const modsDe = async (clase: string, base: string, nivel = 82): Promise<RespuestaModsPob> => (await modsDeBase(item(clase, base, nivel)))!;
const azarDe = (semilla: number) => () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const ok = (r: ResultadoAplicar): EstadoEmulador => { if (esErrorEmulador(r)) throw new Error(r.error); return r; };

/** Raro con los primeros prefijos y sufijos del pool. */
function raro(mods: RespuestaModsPob, pref: number, suf: number): EstadoEmulador {
  const elegidos: ModEmulado[] = [];
  for (const [tipo, n] of [['Prefix', pref], ['Suffix', suf]] as const) {
    for (const m of mods.pool) {
      if (elegidos.filter((e) => e.tipo === tipo).length >= n) break;
      if (m.tipo === tipo && m.peso > 0 && m.nivel <= mods.nivelItem && !elegidos.some((e) => e.grupo === m.grupo)) elegidos.push(m as ModEmulado);
    }
  }
  return { rareza: 'Rare', nivelItem: mods.nivelItem, mods: elegidos, gasto: {}, historial: [], tipo: mods.tipo };
}
const material = (mods: RespuestaModsPob, nombre: string) => {
  const m = materialesDe(mods, mods.nivelItem).find((x) => x.nombre === nombre);
  if (!m) throw new Error(`falta ${nombre}`);
  return m;
};

describe('datos de materiales', () => {
  it('están todas las esencias, aleaciones y líquidos', () => {
    const nombres = [...new Set((datos.esencias as unknown as Array<Array<[string]>>).flat().map(([n]) => n))];
    expect(nombres.filter(esAleacion)).toHaveLength(13);
    expect(nombres.filter(esLiquido)).toHaveLength(26);
    expect(nombres.filter((n) => !esAleacion(n) && !esLiquido(n))).toHaveLength(82);
  });

  it('todas las clases salvo garras y las que no admiten tienen esencias', () => {
    const sin = new Set<string>();
    for (const b of datos.bases as unknown as Array<{ tipo: string; subtipo?: string; esencias: number }>) {
      const lista = (datos.esencias as unknown[][])[b.esencias];
      if (!lista?.length) sin.add(claseDeBase(b) ?? b.tipo);
    }
    expect(sin.has('Shields')).toBe(false);
    expect(sin.has('Bucklers')).toBe(false);
    expect(sin.has('Traps')).toBe(false);
  });

  it('completa la respuesta de una versión de PoB2 que no trae los materiales', async () => {
    const real = await modsDe('Rings', 'Ruby Ring');
    const { abyss: _a, sangre: _s, ...vieja } = real;
    const r = (await conMateriales({ ...vieja, esencias: [] }))!;
    expect(r.esencias).toEqual(real.esencias);
    expect(r.abyss).toEqual(real.abyss);
  });
});

describe('Afijos y planificador con los materiales nuevos', () => {
  const precio = (n: string) => (/Perfect|Omen/.test(n) ? 2 : /Fracturing|Eternal|Bloodvial/.test(n) ? 5 : 0.1);
  const c = async () => analizarCrafteo(item('Rings', 'Ruby Ring'), await modsDe('Rings', 'Ruby Ring'));

  it('cada mod exclusivo dice de dónde sale y tiene ruta', async () => {
    const crafteo = await c();
    const grupos = gruposDisponibles(crafteo);
    for (const fuente of ['esencia', 'abyss', 'sangre'] as const) {
      const g = grupos.find((x) => x.fuente === fuente)!;
      expect(g, fuente).toBeDefined();
      const r = planificar(crafteo, [{ grupo: g.grupo, tipo: g.tipo, tierMin: g.totalTiers }], { precio, precioBase: 1, simulaciones: 200 });
      expect('error' in r ? r.error : '').toBe('');
      if ('error' in r) return;
      const usado = r.consumo.map((x) => x.moneda).join();
      expect(usado).toMatch(fuente === 'esencia' ? /Essence|Alloy/ : fuente === 'abyss' ? /Collarbone/ : /Bloodvial/);
      expect(r.costeMedio).toBeLessThan(1000);
    }
  });

  it('sobre una base normal, la tabla ofrece Transmutation más la esencia', async () => {
    const crafteo = await c();
    const mana = gruposDisponibles(crafteo).find((g) => g.grupo === 'IncreasedMana')!;
    const filas = metodosParaObjetivo(crafteo, { grupo: mana.grupo, tipo: mana.tipo, tierMin: mana.totalTiers }, () => undefined);
    const esencia = filas.find((f) => f.nombre === 'Orb of Transmutation + Greater Essence of the Mind')!;
    expect(esencia.prob).toBeGreaterThan(0.9);
    expect(esencia.coste).toBeUndefined();
    expect(filas.every((f) => f.prob > 0 && f.prob <= 1)).toBe(true);
  });

  it('con 4 mods, fracturar abarata la ruta', async () => {
    const crafteo = await c();
    const g = gruposDisponibles(crafteo).filter((x) => !x.fuente);
    const o = [...g.filter((x) => x.tipo === 'Prefix').slice(0, 2), ...g.filter((x) => x.tipo === 'Suffix').slice(0, 2)].map((x) => ({ grupo: x.grupo, tipo: x.tipo, tierMin: 2 }));
    const con = planificar(crafteo, o, { precio, precioBase: 1, simulaciones: 100 });
    const sin = planificar(crafteo, o, { precio: (n) => (n === 'Fracturing Orb' ? undefined : precio(n)), precioBase: 1, simulaciones: 100 });
    if ('error' in con || 'error' in sin) throw new Error('sin ruta');
    expect(con.costeMedio).toBeLessThan(sin.costeMedio);
  }, 60000);
});

describe('emulador: esencias', () => {
  it('una Greater sube a raro y añade el suyo; una Perfect quita uno y respeta los fracturados', async () => {
    const mods = await modsDe('Rings', 'Ruby Ring');
    const magico = { ...raro(mods, 0, 1), rareza: 'Magic' as const };
    const e = ok(aplicarMaterial(magico, mods, material(mods, 'Greater Essence of the Mind'), undefined, azarDe(1)));
    expect(e.rareza).toBe('Rare');
    expect(e.mods).toHaveLength(2);
    expect(e.gasto).toEqual({ 'Greater Essence of the Mind': 1 });
    expect(esErrorEmulador(aplicarMaterial(e, mods, material(mods, 'Greater Essence of the Mind'), undefined, azarDe(1)))).toBe(true);

    const base = raro(mods, 1, 2);
    base.mods[1] = { ...base.mods[1], fijo: true };
    const perfecta = materialesDe(mods, 82).find((m) => m.nombre.startsWith('Perfect Essence'))!;
    for (let i = 1; i < 30; i++) {
      const r = aplicarMaterial(base, mods, perfecta, undefined, azarDe(i * 7919));
      if (esErrorEmulador(r)) continue;
      expect(r.mods).toHaveLength(3);
      expect(r.mods.some((m) => m.fijo)).toBe(true);
    }
  });
});

describe('emulador: huesos de Abyss', () => {
  it('da tres opciones, bloquea lo demás hasta elegir y solo vale una vez', async () => {
    const mods = await modsDe('Rings', 'Ruby Ring');
    const hueso = material(mods, 'Preserved Collarbone');
    const e = ok(aplicarMaterial(raro(mods, 2, 2), mods, hueso, 'Omen of Abyssal Echoes', azarDe(5)));
    expect(e.revelar!.opciones).toHaveLength(3);
    expect(new Set(e.revelar!.opciones.map((m) => m.tipo)).size).toBe(1);
    expect(esErrorEmulador(aplicarMaterial(e, mods, hueso, undefined, azarDe(5)))).toBe(true);
    const otra = volverARevelar(e);
    expect(otra.revelar!.otras).toBeUndefined();
    const fin = elegirRevelado(otra, 1, mods, azarDe(5));
    expect(fin.mods.at(-1)).toMatchObject({ id: otra.revelar!.opciones[1].id, profanado: true });
    expect(fin.revelar).toBeUndefined();
    expect(esErrorEmulador(aplicarMaterial(fin, mods, hueso, undefined, azarDe(5)))).toBe(true);
    expect(deshacer(fin).mods).toHaveLength(4);
  });

  it('con el item lleno quita uno, y el omen de un señor asegura una opción suya', async () => {
    const mods = await modsDe('Rings', 'Ruby Ring');
    const hueso = material(mods, 'Ancient Collarbone');
    const omen = omensDeMaterial(hueso, 'Rings').find((o) => o.tag === 'kurgal_mod')!;
    let probado = 0;
    for (let i = 1; i < 20; i++) {
      const r = aplicarMaterial(raro(mods, 3, 3), mods, hueso, omen.nombre, azarDe(i * 104729));
      if (esErrorEmulador(r)) continue;
      probado++;
      expect(r.mods).toHaveLength(5);
      expect(r.revelar!.opciones.some((m) => m.tags.includes('kurgal_mod'))).toBe(true);
      expect(r.revelar!.opciones.every((m) => m.nivel >= 40)).toBe(true);
    }
    expect(probado).toBeGreaterThan(0);
  });
});

describe('emulador: Putrefaction y flux', () => {
  it('Putrefaction llena el item de mods a elegir y lo corrompe', async () => {
    const mods = await modsDe('Rings', 'Ruby Ring');
    const hueso = material(mods, 'Ancient Collarbone');
    let e = ok(aplicarMaterial(raro(mods, 2, 1), mods, hueso, 'Omen of Putrefaction', azarDe(9)));
    let vueltas = 0;
    for (; e.revelar && vueltas < 10; vueltas++) e = elegirRevelado(e, 0, mods, azarDe(vueltas + 1));
    expect(vueltas).toBe(6);
    expect(e.mods.map((m) => m.tipo)).toEqual(['Prefix', 'Prefix', 'Prefix', 'Suffix', 'Suffix', 'Suffix']);
    expect(new Set(e.mods.map((m) => m.grupo)).size).toBe(6);
    expect(e.mods.every((m) => m.profanado && m.nivel >= 40)).toBe(true);
    expect(e.corrupto).toBe(true);
    expect(esErrorEmulador(aplicarMaterial(e, mods, material(mods, 'Fracturing Orb'), undefined, azarDe(1)))).toBe(true);
    expect(deshacer(e).corrupto).toBeUndefined();
  });

  it('los flux convierten resistencias al rango equivalente', async () => {
    const mods = await modsDe('Rings', 'Ruby Ring');
    const con = (linea: string): EstadoEmulador => ({ ...raro(mods, 1, 0), mods: [[...mods.pool, ...mods.abyss!].find((m) => m.lineas[0] === linea) as ModEmulado] });
    const usar = (linea: string, flux: string) => { const r = aplicarMaterial(con(linea), mods, material(mods, flux), undefined, azarDe(1)); return esErrorEmulador(r) ? r.error : r.mods[0].lineas[0]; };
    expect(usar('+(41-45)% to Fire Resistance', 'Void Flux')).toBe('+(24-27)% to Chaos Resistance');
    expect(usar('+(26-30)% to Cold Resistance', 'Void Flux')).toBe('+(16-19)% to Chaos Resistance');
    expect(usar('+(36-40)% to Cold Resistance', 'Blazing Flux')).toBe('+(36-40)% to Fire Resistance');
    expect(usar('+(13-17)% to Fire and Chaos Resistances', 'Void Flux')).toBe('+(24-27)% to Chaos Resistance');
    expect(usar('+(13-17)% to Fire and Chaos Resistances', 'Chilling Flux')).toBe('+(13-17)% to Cold and Chaos Resistances');
    expect(usar('+(36-40)% to Fire Resistance', 'Blazing Flux')).toMatch(/ninguna resistencia/);
  });
});

describe('emulador: fracturar, forja y catalizadores', () => {
  it('Fracturing Orb pide 4 mods y solo fija uno', async () => {
    const mods = await modsDe('Bows', 'Gemini Bow');
    const orbe = material(mods, 'Fracturing Orb');
    expect(esErrorEmulador(aplicarMaterial(raro(mods, 2, 1), mods, orbe, undefined, azarDe(3)))).toBe(true);
    const e = ok(aplicarMaterial(raro(mods, 2, 2), mods, orbe, undefined, azarDe(3)));
    expect(e.mods.filter((m) => m.fijo)).toHaveLength(1);
    expect(esErrorEmulador(aplicarMaterial(e, mods, orbe, undefined, azarDe(3)))).toBe(true);
    expect(esErrorEmulador(marcar(e, mods, 'Sovereign Iron', 0))).toBe(true);
  });

  it('reforjar cambia los marcados por otros de su lado, fijos y del nivel mínimo', async () => {
    const mods = await modsDe('Bows', 'Gemini Bow');
    expect(materialesDe(mods, 82).some((m) => m.nombre === 'Crimson Iron')).toBe(false);
    let e = raro(mods, 2, 2);
    e = ok(marcar(e, mods, 'Sovereign Iron', 0));
    expect(esErrorEmulador(marcar(e, mods, 'Bloodvial of Komaki', 1))).toBe(true);
    e = ok(marcar(e, mods, 'Bloodvial of Komaki', 2));
    expect(esErrorEmulador(marcar(e, mods, 'Bloodvial of Komaki', 3))).toBe(true);
    const r = ok(reforjar(e, mods, azarDe(11)));
    const fijos = r.mods.filter((m) => m.fijo);
    expect(r.mods).toHaveLength(4);
    expect(fijos.map((m) => m.tipo)).toEqual(['Prefix', 'Suffix']);
    expect(fijos[0].nivel).toBeGreaterThanOrEqual(50);
    expect(mods.sangre!.some((m) => m.id === fijos[1].id)).toBe(true);
    expect(r.gasto).toEqual({ 'Sovereign Iron': 1, 'Bloodvial of Komaki': 1 });
  });

  it('el catalizador sube un 20 % solo los mods de su tipo', async () => {
    const mods = await modsDe('Rings', 'Ruby Ring');
    const vida = mods.pool.find((m) => m.tags.includes('life') && /^\+\(\d+-\d+\) to maximum Life$/.test(m.lineas[0]))!;
    const [, a, b] = /\((\d+)-(\d+)\)/.exec(vida.lineas[0])!;
    expect(lineasConCalidad(vida, 'Flesh Catalyst')[0]).toBe(`+(${Math.floor(+a * 1.2)}-${Math.floor(+b * 1.2)}) to maximum Life`);
    expect(lineasConCalidad(vida, "Xoph's Catalyst")).toEqual(vida.lineas);
    const e = ok(aplicarMaterial(raro(mods, 1, 1), mods, material(mods, 'Flesh Catalyst'), undefined, azarDe(1)));
    expect(e.catalizador).toBe('Flesh Catalyst');
    expect(e.gasto).toEqual({});
  });

  it('un mod de Contempt deja sitio para uno más', async () => {
    const mods = await modsDe('Jewels', 'Sapphire');
    const extra = poolCompleto(mods).find((m) => m.lineas[0] === '+1 Suffix Modifier allowed') as ModEmulado | undefined;
    expect(extra).toBeDefined();
    const e = raro(mods, 1, 2);
    e.mods.push(extra!);
    const r = aplicarMaterial(e, mods, material(mods, 'Preserved Cranium'), undefined, azarDe(2));
    expect(ok(r).mods).toHaveLength(4);
    expect(ok(r).revelar!.opciones[0].tipo).toBe('Suffix');
  });
});
