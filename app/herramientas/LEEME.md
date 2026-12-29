# Datos del juego incluidos en la app

`src/datos-bases.json` lleva las bases, mods y esencias que usa «Elegir base» en Crafteo, para no depender de
PoB2 en el equipo de quien usa la app. Salen de Path of Building PoE2 (MIT; datos del juego © GGG).

## Actualizar tras un parche del juego

1. Actualiza Path of Building 2 (suele tardar algunos días en incluir lo nuevo).
2. En `app/`: `npm run datos:bases`. Muestra las bases nuevas y quitadas.
3. En `app/`: `npm run datos:toolkit` para completar desde el servidor oficial de parches de GGG (`@poe2-toolkit`) las esencias y mods que PoB2 aún no traiga.
4. `npm test` y `npm run typecheck`.
5. Los usuarios reciben los datos con la siguiente versión de la app.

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

`src/parche.ts` pone los rangos de la 1.0.1 a los mods que da un PoB2 anterior a la 0.28. Los datos incluidos ya los traen.

Los tooltips y el buscador de Mercado usan `src/datos-textos-mercado.json` para lo que se cambia en el Currency Exchange
(los únicos traen su texto con el precio). Hay que regenerarlo en cada liga, cuando poe.ninja ya tenga precios:
`python herramientas/generar-textos-mercado.py "<liga>"`. Un objeto que no esté ahí sale sin tooltip y se busca solo por
el nombre.

Otros datos incluidos que también cambian con los parches: `src/datos-iconos-bases.json` (iconos).
