# Datos del juego incluidos en la app

`src/datos-bases.json` lleva las bases, mods y esencias que usa «Elegir base» en Crafteo, para no depender de
PoB2 en el equipo de quien usa la app. Salen de Path of Building PoE2 (MIT; datos del juego © GGG).

## Actualizar tras un parche del juego

1. Actualiza Path of Building 2 (suele tardar algunos días en incluir lo nuevo).
2. En `app/`: `npm run datos:bases`. Muestra las bases nuevas y quitadas.
3. `npm test` y `npm run typecheck`.
4. Los usuarios reciben los datos con la siguiente versión de la app.

Una clase de objeto nueva hay que añadirla además en `src/bases.ts` y en `TIPOS` de `generar-bases.py`.

Las esencias completas, las aleaciones, los líquidos de joya y los mods de Abyss y de Bloodmark los añade
`materiales.py`, que lee los archivos de datos de PoB2 como texto. También se puede lanzar solo:
`python herramientas/materiales.py <carpeta de PoB2 con Data/>`. Qué mod da cada aleación en cada clase no viene en
PoB2: es la tabla `ALEACIONES` de ese archivo, copiada de poe2db el 22-12-2026, y hay que repasarla a mano tras un
parche.

Los pesos de los mods (`src/datos-pesos.json`), el instilling (`src/datos-instilling.json`) y el Runeforging
(`src/datos-runeforging.json`) salen de [LazyPoe2](https://github.com/andyanthoine/LazyPoe2) (GPL-3.0), que los toma de
poe2db y del árbol de pasivas de GGG. Para actualizarlos, con una copia de su repositorio:
`python herramientas/lazypoe2.py <carpeta de LazyPoe2>`. Los pesos no son oficiales. Las recetas de Runeforging llevan
alguna rareza de poe2db (resultados iguales a la base): se dejan como vienen.

`src/parche.ts` corrige a mano los rangos y pesos de la 1.0.1 mientras PoB2 y poe2db no la traigan. Cuando los dos archivos
de datos salgan ya de la 1.0.1, se borra junto con su test y sus dos usos en `src/bases.ts`.

Otros datos incluidos que también cambian con los parches: `src/datos-iconos-bases.json` (iconos).
