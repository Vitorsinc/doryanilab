import { describe, expect, it, vi } from 'vitest';
import type { ModPob, RespuestaModsPob } from '../crafteo';
import { aplicar, esErrorEmulador, estadoInicial, type EstadoEmulador } from '../emulador';
import { crearEmulador, emuladorHtml, ESPERA_CALCULO_MS, type DatosVistaEmulador } from './emulador-vista';

function mod(
  id: string,
  tipo: 'Prefix' | 'Suffix',
  grupo: string,
  nivel: number,
  lineas: string[],
  peso = 100,
): ModPob {
  return { id, tipo, grupo, afijo: grupo, nivel, peso, lineas, tags: ['ring'] };
}

function crearRespuesta(
  base = 'Sapphire Ring',
  nivelItem = 80,
  extraPool: ModPob[] = [],
): RespuestaModsPob {
  return {
    base,
    tipo: 'Ring',
    rareza: 'Normal',
    nivelItem,
    tags: ['ring'],
    pool: [
      mod('Life1', 'Prefix', 'Life', 75, ['+(70-79) to maximum Life']),
      mod('Life2', 'Prefix', 'Life', 45, ['+(40-49) to maximum Life']),
      mod('Hybrid1', 'Prefix', 'HybridLife', 60, [
        '+(20-29) to maximum Life',
        '+(40-59) to Accuracy Rating',
      ]),
      mod('Mana1', 'Prefix', 'Mana', 50, ['+(50-59) to maximum Mana']),
      mod('Phys1', 'Prefix', 'Phys', 72, ['Adds (8-12) to (16-22) Physical Damage']),
      mod('Fire1', 'Suffix', 'FireRes', 74, ['+(36-41)% to Fire Resistance']),
      mod('Cold1', 'Suffix', 'ColdRes', 55, ['+(30-35)% to Cold Resistance']),
      mod('Light1', 'Suffix', 'LightRes', 35, ['+(20-25)% to Lightning Resistance']),
      ...extraPool,
    ],
    esencias: [],
  };
}

function aplicarOk(
  estado: EstadoEmulador,
  mods: RespuestaModsPob,
  moneda: string,
  omen?: string,
  azar: () => number = () => 0,
): EstadoEmulador {
  const res = aplicar(estado, mods.pool, moneda, omen, azar);
  if (esErrorEmulador(res)) throw new Error(res.error);
  return res;
}

function botonMoneda(html: string, moneda: string): string {
  const regex = new RegExp(`<button[^>]*data-moneda="${moneda}"[^>]*>`);
  const match = regex.exec(html);
  expect(match, `No se encontró el botón de ${moneda}`).not.toBeNull();
  return match![0];
}

interface MockTarget {
  dataset: Record<string, string | undefined>;
  disabled?: boolean;
  value?: string;
  closest: (selector: string) => MockTarget | null;
}

function crearContenedorMock() {
  const listeners = new Map<string, Array<(e: unknown) => void>>();
  const contenedor = {
    innerHTML: '',
    addEventListener(tipo: string, fn: (e: unknown) => void) {
      const lista = listeners.get(tipo) ?? [];
      lista.push(fn);
      listeners.set(tipo, lista);
    },
    contains() {
      return true;
    },
    disparar(tipo: string, dataset: Record<string, string>, extra: { disabled?: boolean; value?: string } = {}) {
      const target: MockTarget = {
        dataset,
        ...extra,
        closest: () => target,
      };
      for (const fn of listeners.get(tipo) ?? []) {
        fn({ target });
      }
    },
  };
  return contenedor;
}

describe('emuladorHtml: estado vacío e item normal inicial', () => {
  it('muestra mensaje vacío cuando no hay base cargada', () => {
    const html = emuladorHtml({ mods: null, estado: null, omen: '' });
    expect(html).toContain('Emulador de crafteo');
    expect(html).toContain('Copia un item o elige una base');
    expect(html).not.toContain('data-emu="orbe"');
  });

  it('pinta item normal, botones habilitados/desactivados, selector de omen y sin gasto', () => {
    const mods = crearRespuesta('Sapphire Ring', 80);
    const estado = estadoInicial(80);
    const html = emuladorHtml({ mods, estado, omen: '' });

    expect(html).toContain('Sapphire Ring');
    expect(html).toContain('Normal');
    expect(html).toContain('iLvl 80');
    expect(html).toContain('Prefijos');
    expect(html).toContain('Sufijos');
    expect(html).toContain('Sin prefijos');
    expect(html).toContain('Sin sufijos');
    expect(html).toContain('data-emu="deshacer" disabled');
    expect(html).toContain('data-emu="reiniciar" disabled');
    expect(html).toContain('Sin gasto todavía.');

    // En Normal solo se pueden usar Transmutation (y sus variantes) y Alchemy
    expect(botonMoneda(html, 'Orb of Transmutation')).not.toContain(' disabled');
    expect(botonMoneda(html, 'Greater Orb of Transmutation')).not.toContain(' disabled');
    expect(botonMoneda(html, 'Perfect Orb of Transmutation')).not.toContain(' disabled');
    expect(botonMoneda(html, 'Orb of Alchemy')).not.toContain(' disabled');
    expect(botonMoneda(html, 'Orb of Augmentation')).toContain(' disabled');
    expect(botonMoneda(html, 'Regal Orb')).toContain(' disabled');
    expect(botonMoneda(html, 'Exalted Orb')).toContain(' disabled');
    expect(botonMoneda(html, 'Chaos Orb')).toContain(' disabled');
    expect(botonMoneda(html, 'Orb of Annulment')).toContain(' disabled');

    // Desplegable de omens válidos (cerrado por defecto, lista al abrirlo)
    expect(html).toContain('data-emu="abrir-desp" data-desp="omen"');
    expect(html).toContain('Sin omen');

    const htmlAbierto = emuladorHtml({
      mods,
      estado,
      omen: '',
      menuAbierto: 'omen',
      icono: (m) => (m === 'Omen of Whittling' ? 'https://web.poecdn.com/whittling.png' : undefined),
    });
    expect(htmlAbierto).toContain('Omen of Sinistral Exaltation');
    expect(htmlAbierto).toContain('Omen of Whittling');
    expect(htmlAbierto).toContain('https://web.poecdn.com/whittling.png');
    expect(htmlAbierto).toContain('Omen of Dextral Coronation');
    expect(htmlAbierto).toContain('Omen of Greater Annulment');
  });

  it('muestra iconos de esencias y materiales en el desplegable abierto y en el botón elegido', () => {
    const mods: RespuestaModsPob = {
      ...crearRespuesta('Sapphire Ring', 80),
      esencias: [
        {
          nombre: 'Greater Essence of Insulation',
          nivel: 3,
          mod: mod('EssFire', 'Suffix', 'FireRes', 1, ['+(31-35)% to Fire Resistance']),
        },
      ],
    };
    const estado = estadoInicial(80);
    const icono = (m: string) =>
      m === 'Greater Essence of Insulation' ? 'https://web.poecdn.com/insulation.png' : undefined;

    const abierto = emuladorHtml({ mods, estado, omen: '', menuAbierto: 'material', icono });
    expect(abierto).toContain('data-emu="elegir-material" data-valor="Greater Essence of Insulation"');
    expect(abierto).toContain('https://web.poecdn.com/insulation.png');
    expect(abierto).toContain('+(31-35)% to Fire Resistance');

    const elegido = emuladorHtml({
      mods,
      estado,
      omen: '',
      material: 'Greater Essence of Insulation',
      icono,
    });
    expect(elegido).toContain('emu-desp-ico');
    expect(elegido).toContain('https://web.poecdn.com/insulation.png');
  });
});

describe('emuladorHtml: item crafteado, tiers, omens, gasto y precios', () => {
  it('separa prefijos y sufijos con su tier, texto híbrido, iconos y coste total', () => {
    const mods = crearRespuesta('Sapphire Ring', 80);
    // Life2 (T2 prefijo), Fire1 (T1 sufijo), Hybrid1 (T1 prefijo con 2 líneas)
    let estado = aplicarOk(estadoInicial(80), mods, 'Orb of Transmutation', undefined, () => 0.13); // Life2 (índice 1)
    estado = aplicarOk(estado, mods, 'Orb of Augmentation', undefined, () => 0); // Fire1
    estado = aplicarOk(estado, mods, 'Regal Orb', 'Omen of Sinistral Coronation', () => 0); // Hybrid1

    const precios: Record<string, number> = {
      'Orb of Transmutation': 0.1,
      'Orb of Augmentation': 0.2,
      'Regal Orb': 1.5,
      'Omen of Sinistral Coronation': 5.0,
    };
    const datos: DatosVistaEmulador = {
      mods,
      estado,
      omen: 'Omen of Dextral Exaltation',
      icono: (m) => (m === 'Regal Orb' ? 'https://web.poecdn.com/regal.png' : undefined),
      precio: (m) => precios[m],
      formatear: (v) => `${v.toFixed(1).replace('.', ',')} ex`,
    };
    const html = emuladorHtml(datos);

    expect(html).toContain('emu-item is-rare');
    expect(html).toContain('Raro');
    expect(html).toContain('2/3');
    expect(html).toContain('1/3');
    expect(html).toContain('>T2</span>');
    expect(html).toContain('is-t1" title="T1 de 1 · nivel 60">T1</span>');
    expect(html).toContain('+(40-49) to maximum Life');
    expect(html).toContain('+(20-29) to maximum Life');
    expect(html).toContain('+(40-59) to Accuracy Rating');
    expect(html).toContain('+(36-41)% to Fire Resistance');

    // Deshacer y Reiniciar habilitados
    expect(html).not.toContain('data-emu="deshacer" disabled');
    expect(html).not.toContain('data-emu="reiniciar" disabled');

    // Exalted marcado con omen activo
    expect(botonMoneda(html, 'Exalted Orb')).toContain('is-con-omen');
    expect(botonMoneda(html, 'Exalted Orb')).not.toContain(' disabled');

    // Gasto acumulado + icono + coste total (0.1 + 0.2 + 1.5 + 5.0 = 6.8 ex)
    expect(html).toContain('https://web.poecdn.com/regal.png');
    expect(html).toContain('Omen of Sinistral Coronation');
    expect(html).toContain('×1');
    expect(html).toContain('5,0 ex');
    expect(html).toContain('Total: 6,8 ex');
  });

  it('omite el coste total cuando no hay precios conocidos y desactiva Exalted si el omen llena su lado', () => {
    const mods = crearRespuesta('Sapphire Ring', 80);
    // 3 prefijos + 1 sufijo con Alchemy (azar=0 elige Life1, Hybrid1, Mana1, Fire1)
    const estado = aplicarOk(estadoInicial(80), mods, 'Orb of Alchemy', undefined, () => 0);

    const html = emuladorHtml({
      mods,
      estado,
      omen: 'Omen of Sinistral Exaltation',
    });

    expect(html).toContain('Orb of Alchemy');
    expect(html).not.toContain('Total:');
    // Prefijos 3/3 -> con Omen of Sinistral Exaltation, Exalted queda desactivado
    expect(botonMoneda(html, 'Exalted Orb')).toContain(' disabled');
    // Pero Chaos Orb sigue habilitado (el omen de Exaltation no le afecta)
    expect(botonMoneda(html, 'Chaos Orb')).not.toContain(' disabled');
  });

  it('escapa todo el HTML dinámico en base, mods, errores, iconos y precios', () => {
    const mods = crearRespuesta('<script>alert(1)</script>', 80, [
      mod('Xss1', 'Prefix', 'Xss', 80, ['+10 to <img src=x onerror=1>'], 99999),
    ]);
    const estado = aplicarOk(estadoInicial(80), mods, 'Orb of Transmutation', undefined, () => 0.99);
    const html = emuladorHtml({
      mods,
      estado,
      omen: '',
      error: 'Fallo <b>grave</b> & "raro"',
      icono: () => 'https://example.test/a.png" onload="alert(1)',
      precio: () => 1,
      formatear: () => '<svg/onload=1>',
    });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<b>grave</b>');
    expect(html).not.toContain('<svg/onload=1>');
    expect(html).toContain('&#60;script&#62;alert(1)&#60;/script&#62;');
    expect(html).toContain('&#60;img src=x onerror=1&#62;');
    expect(html).toContain('Fallo &#60;b&#62;grave&#60;/b&#62; &#38; &#34;raro&#34;');
    expect(html).toContain('&#60;svg/onload=1&#62;');
  });
});

describe('crearEmulador: eventos delegados y persistencia ante misma base/nivel', () => {
  it('aplica orbes, usa omen, deshace, reinicia y NO reinicia si mostrar() recibe misma base y nivel', () => {
    const mock = crearContenedorMock();
    const emu = crearEmulador(mock as unknown as HTMLElement, { azar: () => 0 });
    const mods80 = crearRespuesta('Sapphire Ring', 80);

    emu.mostrar(mods80);
    expect(mock.innerHTML).toContain('Normal');

    // Clic en Transmutation -> Magic con Life1
    mock.disparar('click', { emu: 'orbe', moneda: 'Orb of Transmutation' });
    expect(mock.innerHTML).toContain('Mágico');
    expect(mock.innerHTML).toContain('+(70-79) to maximum Life');

    // Seleccionar Omen of Dextral Coronation y pulsar Regal Orb -> Rare con Fire1
    mock.disparar('click', { emu: 'abrir-desp', desp: 'omen' });
    expect(mock.innerHTML).toContain('Omen of Dextral Coronation');
    mock.disparar('click', { emu: 'elegir-omen', valor: 'Omen of Dextral Coronation' });
    mock.disparar('click', { emu: 'orbe', moneda: 'Regal Orb' });
    expect(mock.innerHTML).toContain('Raro');
    expect(mock.innerHTML).toContain('+(36-41)% to Fire Resistance');
    expect(mock.innerHTML).toContain('Omen of Dextral Coronation');

    // Llamar a mostrar() con OTRA instancia pero misma base y mismo nivel NO reinicia el item
    emu.mostrar(crearRespuesta('Sapphire Ring', 80));
    expect(mock.innerHTML).toContain('Raro');
    expect(mock.innerHTML).toContain('+(36-41)% to Fire Resistance');
    expect(mock.innerHTML).toContain('Omen of Dextral Coronation');

    // Deshacer vuelve a Magic sin el Regal ni el Omen
    mock.disparar('click', { emu: 'deshacer' });
    expect(mock.innerHTML).toContain('Mágico');
    expect(mock.innerHTML).not.toContain('+(36-41)% to Fire Resistance');

    // Reiniciar vuelve a Normal vacío
    mock.disparar('click', { emu: 'reiniciar' });
    expect(mock.innerHTML).toContain('Normal');
    expect(mock.innerHTML).toContain('Sin gasto todavía.');

    // Cambiar de nivel o base SÍ reinicia el item
    mock.disparar('click', { emu: 'orbe', moneda: 'Orb of Transmutation' });
    expect(mock.innerHTML).toContain('Mágico');
    emu.mostrar(crearRespuesta('Sapphire Ring', 82));
    expect(mock.innerHTML).toContain('Normal');
    expect(mock.innerHTML).toContain('iLvl 82');

    mock.disparar('click', { emu: 'orbe', moneda: 'Orb of Transmutation' });
    emu.mostrar(crearRespuesta('Ruby Ring', 82));
    expect(mock.innerHTML).toContain('Normal');
    expect(mock.innerHTML).toContain('Ruby Ring');

    // mostrar(null) vuelve al estado vacío
    emu.mostrar(null);
    expect(mock.innerHTML).toContain('Copia un item o elige una base');
  });
});

describe('comparación con lo equipado', () => {
  const PIEZAS = [
    { hueco: 'Anillo 1', actual: 'Gale Band', mods: ['+52 to maximum Life'] },
    { hueco: 'Anillo 2', actual: 'Doom Loop', mods: ['+90 to maximum Life'] },
  ];

  it('se actualiza con cada orbe, al deshacer y al cambiar de hueco', () => {
    const c = crearContenedorMock();
    const emulador = crearEmulador(c as unknown as HTMLElement, { azar: () => 0 });
    emulador.mostrar(crearRespuesta());
    expect(c.innerHTML).not.toContain('Frente a lo equipado');

    emulador.ponerEquipado(PIEZAS);
    expect(c.innerHTML).toContain('Solo en lo equipado');
    expect(c.innerHTML).toContain('−52');

    c.disparar('click', { emu: 'orbe', moneda: 'Orb of Transmutation' });
    expect(c.innerHTML).toContain('+18 a +27');
    c.disparar('click', { emu: 'hueco', hueco: 'Anillo 2' });
    expect(c.innerHTML).toContain('−20 a −11');
    c.disparar('click', { emu: 'deshacer' });
    expect(c.innerHTML).toContain('−90');
  });

  it('explica cómo guardar la pieza si no hay ninguna', () => {
    const html = emuladorHtml({ mods: crearRespuesta(), estado: estadoInicial(80), omen: '', equipado: [] });
    expect(html).toContain('Lo llevo puesto');
  });

  it('pide a PoB2 el último paso, una vez, y muestra el cambio del personaje', async () => {
    vi.useFakeTimers();
    const calcular = vi.fn(async () => [{
      huecoOriginal: 'Ring 1', hueco: 'Anillo 1', veredicto: 'mejora' as const,
      lineas: [{ clave: 'DPS' as const, etiqueta: 'DPS', antes: 1000, despues: 1100, delta: 100, porcentaje: 10, sentido: 'mejor' as const }],
    }]);
    const c = crearContenedorMock();
    const emulador = crearEmulador(c as unknown as HTMLElement, { azar: () => 0, calcular });
    emulador.mostrar(crearRespuesta());
    emulador.ponerEquipado(PIEZAS);
    c.disparar('click', { emu: 'orbe', moneda: 'Orb of Transmutation' });
    expect(c.innerHTML).toContain('Calculando con PoB2');
    await vi.advanceTimersByTimeAsync(ESPERA_CALCULO_MS);
    expect(calcular.mock.calls).toEqual([[{ base: 'Sapphire Ring', nivel: 80, lineas: ['+(70-79) to maximum Life'] }]]);
    expect(c.innerHTML).toContain('+100,0 (+10,0');
    expect(c.innerHTML).toContain('Mejora');

    // Elegir un omen repinta, pero el item es el mismo.
    c.disparar('click', { emu: 'elegir-omen', valor: '' });
    await vi.advanceTimersByTimeAsync(ESPERA_CALCULO_MS);
    expect(calcular).toHaveBeenCalledTimes(1);

    calcular.mockRejectedValueOnce('sin build');
    c.disparar('click', { emu: 'deshacer' });
    await vi.advanceTimersByTimeAsync(ESPERA_CALCULO_MS);
    expect(c.innerHTML).toContain('sin build');
    vi.useRealTimers();
  });
});
