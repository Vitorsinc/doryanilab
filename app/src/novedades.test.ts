import { describe, expect, it } from 'vitest';
import notasEn from '../../docs/release.en.md?raw';
import notasEs from '../../docs/release.md?raw';
import { version } from '../package.json';
import { CLAVE_IDIOMA, CLAVE_NOVEDADES, marcarInstalacionNueva } from './i18n';
import { agruparLineas, analizarNotas, compararVersiones, decidirArranque, lineaHtml, versionesHasta } from './novedades';

const TEXTO = [
  'Presentación.', '- esto no es de ninguna versión', '',
  'Novedades de la 0.10.0:', '- Mercado: nuevo.', '- Otra cosa.', '',
  'Un párrafo suelto.', '- tampoco cuenta', '',
  'Novedades de la 0.9.1:', '- Arreglado: algo.', '',
  'Novedades de la 0.9.0:', '- Primera.', '', '---', '', '- pie',
].join('\n');
const NOTAS = analizarNotas(TEXTO, 'es');
const versiones = (lista: readonly { version: string }[]) => lista.map((n) => n.version);

describe('notas de versión', () => {
  it('lee las secciones y deja fuera presentación, párrafos y pie, también con \\r\\n', () => {
    expect(NOTAS).toEqual([
      { version: '0.10.0', lineas: ['Mercado: nuevo.', 'Otra cosa.'] },
      { version: '0.9.1', lineas: ['Arreglado: algo.'] },
      { version: '0.9.0', lineas: ['Primera.'] },
    ]);
    expect(analizarNotas(TEXTO.replace(/\n/g, '\r\n'), 'es')).toEqual(NOTAS);
  });

  it('compara las versiones por números', () => {
    expect(compararVersiones('0.10.0', '0.9.1')).toBe(1);
    expect(compararVersiones('0.9.1', '0.10.0')).toBe(-1);
    expect(compararVersiones('1.0', '1.0.0')).toBe(0);
  });

  it('no enseña una sección de una versión posterior a la instalada', () => {
    expect(versiones(versionesHasta(NOTAS, '0.9.1'))).toEqual(['0.9.1', '0.9.0']);
  });

  it('marca la zona, pone el código y escapa el HTML', () => {
    expect(lineaHtml('Ajustes > Builds: carga un `.build` <b>')).toBe(
      '<span class="nov-zona">Ajustes &gt; Builds:</span> carga un <code>.build</code> &lt;b&gt;',
    );
    expect(lineaHtml('Sin zona. Luego: algo')).toBe('Sin zona. Luego: algo');
  });

  it('lee encabezados ### Sección y agrupa líneas por menú sin repetir el prefijo', () => {
    const conGrupos = analizarNotas([
      'Novedades de la 0.12.0:',
      '### Personaje',
      '- Primero.',
      '- Segundo.',
      '',
      '### Templo',
      '- Tercero.',
    ].join('\n'), 'es');
    expect(conGrupos).toEqual([
      { version: '0.12.0', lineas: ['Personaje: Primero.', 'Personaje: Segundo.', 'Templo: Tercero.'] },
    ]);
    expect(agruparLineas(conGrupos[0].lineas)).toEqual([
      { titulo: 'Personaje', items: ['Primero.', 'Segundo.'] },
      { titulo: 'Templo', items: ['Tercero.'] },
    ]);
  });
});

describe('qué se enseña al arrancar', () => {
  const caso = (vista: string | null, actual = '0.10.0') => {
    const d = decidirArranque(NOTAS, vista, actual);
    return { mostrar: versiones(d.mostrar), guardar: d.guardar };
  };

  it('nada si ya se vio la actual o una posterior', () => {
    expect(caso('0.10.0')).toEqual({ mostrar: [], guardar: null });
    expect(caso('0.11.0')).toEqual({ mostrar: [], guardar: null });
  });

  it('solo la actual al actualizar desde una versión anterior', () => {
    expect(caso('0.9.0')).toEqual({ mostrar: ['0.10.0'], guardar: '0.10.0' });
    expect(caso('0.9.0', '0.9.1')).toEqual({ mostrar: ['0.9.1'], guardar: '0.9.1' });
  });

  it('solo la actual a quien viene de una versión sin esta función', () => {
    expect(caso(null)).toEqual({ mostrar: ['0.10.0'], guardar: '0.10.0' });
  });

  it('nada en una instalación nueva, pero guarda la actual', () => {
    expect(caso('')).toEqual({ mostrar: [], guardar: '0.10.0' });
  });

  it('reconoce la instalación nueva antes de que se escriba nada', () => {
    const almacen = (datos: Record<string, string>) => {
      marcarInstalacionNueva({ getItem: (k) => datos[k] ?? null, setItem: (k, v) => { datos[k] = v; } });
      return datos[CLAVE_NOVEDADES];
    };
    expect(almacen({})).toBe('');
    expect(almacen({ [CLAVE_IDIOMA]: 'es' })).toBeUndefined();
    expect(almacen({ ajustes: '{}' })).toBeUndefined();
    expect(almacen({ [CLAVE_NOVEDADES]: '0.10.0' })).toBe('0.10.0');
  });
});

describe('docs/release.md y release.en.md', () => {
  const es = analizarNotas(notasEs, 'es');
  const en = analizarNotas(notasEn, 'en');

  it('tienen la versión de package.json', () => {
    expect(versiones(es)).toContain(version);
    expect(versiones(en)).toContain(version);
  });

  it('tienen las mismas versiones y el mismo número de líneas', () => {
    const forma = (notas: typeof es) => notas.map((n) => [n.version, n.lineas.length]);
    expect(forma(en)).toEqual(forma(es));
    expect(es.every((n) => n.lineas.length > 0)).toBe(true);
  });
});
