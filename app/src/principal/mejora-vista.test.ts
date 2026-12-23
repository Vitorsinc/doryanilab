import { describe, expect, it } from 'vitest';
import { compararBasica, listaComun, modsComparadosHtml } from '../equipado';
import { parsearItem } from '../item';
import { mejorHueco } from '../mejora';
import { etiquetaLineaHtml } from '../ofertas-mejora';
import { avisoMejoraHtml, fichaMejoraHtml, filasDeHuecos, simboloResultadoHtml, tablaCambioHtml } from './mejora-vista';

const anillo = (nombre: string, mods: string[]) => `Item Class: Rings
Rarity: Rare
${nombre}
Sapphire Ring
--------
Item Level: 75
--------
${mods.join('\n')}`;
const item = parsearItem(anillo('Nuevo', ['+60 to maximum Life']))!;
const puesto = anillo('Viejo', ['+40 to maximum Life', '+20 to Dexterity']);

describe('líneas de cambios con símbolo', () => {
  it('DPS, EHP, crítico y ataques por segundo llevan el nombre completo en title', () => {
    for (const [clave, etiqueta, title] of [
      ['DPS', 'DPS de Spark', 'DPS de Spark'], ['TotalEHP', 'EHP', 'Aguante efectivo (EHP)'],
      ['item:critico', 'Prob. de crítico', 'Prob. de crítico'], ['item:aps', 'Ataques por segundo', 'Ataques por segundo'],
    ]) {
      const html = etiquetaLineaHtml({ clave, etiqueta });
      expect(html).toContain(`title="${title}"`);
      expect(html).toContain('<svg');
      expect(html).not.toContain(`>${etiqueta}<`);
    }
  });

  it('las demás estadísticas siguen con texto', () => {
    expect(etiquetaLineaHtml({ clave: 'Life', etiqueta: 'Vida' })).toBe('Vida');
  });
});

describe('pérdidas plegadas en la comparación básica', () => {
  it('van en un desplegable cerrado', () => {
    const html = modsComparadosHtml(item, ['+40 to maximum Life', '+20 to Dexterity']);
    expect(html).toMatch(/<details class="perdidos" data-perdidos><summary class="perdidos-tit">Pierdes de lo equipado: 1 mod<\/summary>/);
    expect(html).toContain('+20 to Dexterity');
  });

  it('la lista se comparte solo si es igual en todos los huecos, sin mirar los title', () => {
    expect(listaComun(['<i title="Anillo 1">x</i>', '<i title="Anillo 2">x</i>'])).toBe('<i>x</i>');
    expect(listaComun(['<i>x</i>', '<i>y</i>'])).toBeNull();
    expect(listaComun(['<i>x</i>', ''])).toBeNull();
    expect(listaComun(['<i>x</i>'])).toBeNull();
  });
});

describe('aviso de Upgrade', () => {
  it('cada estado sin comparación es una sola caja con un solo mensaje', () => {
    const estados = [
      null,
      { estado: 'sin-pob' }, { estado: 'sin-build' }, { estado: 'sin-item' }, { estado: 'no-equipable', item },
      { estado: 'cargando', item, buildNombre: 'Deadeye' }, { estado: 'error', item, buildNombre: 'Deadeye', mensaje: '<fallo>' },
      { estado: 'listo', item, buildNombre: 'Deadeye', build: {}, huecos: [] }, { estado: 'basica', item, huecos: [] },
    ] as const;
    for (const e of estados) expect(avisoMejoraHtml(e as never, 'Ctrl+D')!.match(/empty-item-box/g)).toHaveLength(1);
    expect(avisoMejoraHtml({ estado: 'sin-build' }, 'Ctrl+D')).toContain('id="mejora-btn-ir-ajustes"');
    expect(avisoMejoraHtml(estados[6] as never, 'Ctrl+D')).toContain('&#60;fallo&#62;');
  });

  it('con huecos comparados no hay aviso', () => {
    const huecos = compararBasica(item, { 'Ring 1': puesto });
    expect(avisoMejoraHtml({ estado: 'basica', item, huecos }, 'Ctrl+D')).toBeUndefined();
  });
});

describe('tabla de cambios', () => {
  const linea = (clave: string, sentido = 'mejor') => ({ clave, etiqueta: clave, delta: 1, despues: 2, sentido, unidad: '' });
  const hueco = (huecoOriginal: string, claves: string[]) => ({ hueco: huecoOriginal, huecoOriginal, actual: 'Pieza', veredicto: 'mejora', lineas: claves.map((c) => linea(c)) }) as never;

  it('junta las líneas de los huecos sin repetir y en su orden', () => {
    expect(filasDeHuecos([hueco('Ring 1', ['A', 'C', 'D']), hueco('Ring 2', ['A', 'B', 'C', 'E'])]).map((l) => l.clave)).toEqual(['A', 'B', 'C', 'E', 'D']);
  });

  it('con varios huecos la cabecera elige; con uno no hay nada que pulsar', () => {
    const [a, b] = [hueco('Ring 1', ['A']), hueco('Ring 2', ['B'])];
    const html = tablaCambioHtml([a, b], b, () => '9');
    expect(html.match(/data-mejora-hueco/g)).toHaveLength(2);
    expect(html).toContain('data-mejora-hueco="Ring 2" aria-pressed="true"');
    expect(html.match(/>=</g)).toHaveLength(2);
    expect(html).toContain('title="Después: 9"');
    expect(tablaCambioHtml([a], a)).not.toContain('<button');
    const igual = (propio: boolean) => ({ ...(a as object), lineas: [], propio }) as never;
    expect(tablaCambioHtml([igual(true)], igual(true))).toContain('Es la pieza que ya llevas puesta: no cambia nada.');
    expect(tablaCambioHtml([igual(false)], igual(false))).toContain('Sin cambios apreciables');
  });
});

describe('ficha y resultado', () => {
  it('el resultado es el símbolo del overlay con su nombre', () => {
    const h = mejorHueco(compararBasica(item, { 'Ring 1': puesto }))!;
    const html = simboloResultadoHtml(h);
    expect(html).toContain('>±</span>');
    expect(html).toContain('title="1 sube · 1 baja" aria-label="1 sube · 1 baja"');
  });

  it('la ficha tiene la cabecera por rareza y nada que pulsar', () => {
    const html = fichaMejoraHtml(item);
    expect(html).toContain('item-header rarity-rare');
    expect(html).toContain('Sapphire Ring');
    expect(html).not.toContain('<button');
  });
});
