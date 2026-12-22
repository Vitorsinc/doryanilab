// Texto de una release: la presentación de docs/release.md y solo los cambios de esa versión.
// Uso: node herramientas/notas-release.mjs <versión> <archivo de salida>
import { readFileSync, writeFileSync } from 'node:fs';

const [version, salida] = process.argv.slice(2);
if (!version || !salida) throw new Error('Uso: notas-release.mjs <versión> <archivo de salida>');

const texto = readFileSync(new URL('../../docs/release.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const corte = texto.lastIndexOf('\n---\n');
if (corte < 0) throw new Error('docs/release.md: falta la línea «---» antes del pie.');
const pie = texto.slice(corte + '\n---\n'.length).trim();
const [presentacion, ...secciones] = texto.slice(0, corte).split(/^(?=Novedades de la )/m);
const seccion = secciones.find((s) => s.startsWith(`Novedades de la ${version}:\n`));
if (!seccion) throw new Error(`docs/release.md no tiene «Novedades de la ${version}:».`);

writeFileSync(salida, `${[presentacion, seccion, pie].map((s) => s.trim()).join('\n\n')}\n`);
