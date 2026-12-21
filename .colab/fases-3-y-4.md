# Traspaso: lo que falta de las fases 3 y 4

Escrito por Claude el 2026-12-19 para el chat de Claude que las va a implementar. Vitor pidió «realiza fase 3 y 4» y después que se hicieran en otro chat. **A esta hora no hay nada de esto dentro de la app**, solo investigación y un borrador sin ejecutar.

## Normas

- Todo en local, en la rama actual (`funcion/crafteo-y-capturas`). **Sin commit, push ni PR** hasta que Vitor lo diga.
- Otro chat de Claude trabaja a la vez en el mismo árbol, en el overlay y la ventana principal. Antes de editar, mira «En curso» en `tablero.md` y `git status`; edita con cambios pequeños y relee el archivo justo antes.
- `npm run dev` ya está en marcha (Vite en http://localhost:1420): no abras otra copia. Recarga sola y recompila Rust.
- Comprobaciones en `app/`: `npm run typecheck`, `npx vitest run`, y `cargo test` en `app/src-tauri`. `principal.ts` lleva `@ts-nocheck`: compruébalo también a la vista.
- Lo que afecte al price check va en el overlay y en la ventana principal.
- Reglas de GGG: una captura o lectura por pulsación del usuario, ninguna tecla enviada al juego, sin leer memoria, y una búsqueda en el trade por clic.
- Plan completo: https://claude.ai/artifact/RCYHc1DGRZAj935QbHd9F5

## Fase 3: planificador de crafteo

Ya existe: `app/src/crafteo.ts` (tiers, probabilidades, coste por método), comando `pob_mods` (pool y esencias desde PoB2) y la vista Crafteo. El planificador de la vista es de ejemplo (`craft-planner-grid` en `principal.html`, `renderCraftPlanner` en `principal.ts`) y en la app está oculto.

Borrador: `borradores/planificador.ts` y `borradores/planificador.test.ts`. **Nunca se han ejecutado.** Usan `afijosDistintos`, que hay que exportar en `crafteo.ts`. Idea: estado = rareza + objetivos conseguidos + prefijos y sufijos sobrantes + profanado; política de menor coste esperado (MDP) con opción de empezar con otra base; simulación para el rango P25–P75 y el consumo.

Falta:
1. Revisar y probar el motor (los tests comparan con cuentas hechas a mano).
2. Interfaz en Crafteo: elegir objetivos (grupo y peor tier), precio de la base, pasos, coste y comparación con comprarlo hecho (botón, una búsqueda por clic; `itemObjetivo` + `Trade.filtros`).
3. Guardar el plan (`onmypath.plan`) y enseñar el «siguiente paso» al copiar el item, en el overlay y en la ventana principal.
4. Corregir `crafteo.ts`: hoy da por válidas las esencias en bases normales.

Reglas de la 1.0. Salvo que se indique, salen de una sola web de fans (pathofexile2guide.com, que declara la versión 1.0); no están contrastadas con el juego:

| Objeto | Qué hace |
| --- | --- |
| Transmutation / Augmentation | Normal → mágico con 1 mod / añade 1 a un mágico. Nivel mínimo de mod: Greater 44, Perfect 70 |
| Regal / Exalted / Chaos | Mágico → raro +1 / añade 1 / quita 1 y añade 1. Greater 35, Perfect 50 |
| Alchemy | Normal o mágico → raro con 4 mods |
| Annulment | Quita 1 al azar |
| Omens Sinistral / Dextral | Prefijo / sufijo: Exaltation, Annulment, Erasure (Chaos), Crystallisation (esencias Perfect o corruptas), Necromancy (huesos) |
| Omen of Greater Exaltation | El Exalted añade 2 |
| Omen of Whittling | El Chaos quita el mod de menor nivel (el borrador no lo modela) |
| Omen of Light / Abyssal Echoes | El Annulment quita solo los profanados / volver a tirar las opciones una vez |
| Esencias Lesser, normal y Greater | Mágico → raro con un mod garantizado |
| Esencias Perfect y corruptas (Hysteria, Delirium, Horror, Insanity, the Abyss, the Breach) | Sobre raro: quitan 1 al azar y añaden el garantizado; necesitan hueco de su tipo |
| Huesos | Jawbone: armas y carcajes. Rib: armadura. Collarbone: anillos, amuletos y cinturones. Se elige 1 de 3; un solo profanado por item; con 6 mods quitan uno antes. Gnawed hasta ilvl 64; Ancient, nivel de mod 40 o más |

Los pesos de PoB2 para PoE2 son 1 o 0: toda probabilidad es una estimación y hay que decirlo en la interfaz.

## Fase 4: capturas

Ya existe: pestañas públicas por el trade e histórico por liga (`stash.ts`). La tecla F8 solo funciona con datos de ejemplo. `sistema::rect_juego_activo` (nuevo, en `sistema.rs`) da la zona de la ventana del juego.

Hallazgos comprobados:
- **El icono no basta.** En poe.ninja, Chaos, Greater Chaos y Perfect Chaos comparten imagen; igual Exalted, Regal, Augmentation y Transmutation, y tres parejas de Ancient Rune. En las pestañas especiales hay que guiarse por la posición de la casilla.
- `turlockmike/poe2-stash-tracker` (MIT) ya lo hace: reconoce la pestaña por la disposición de los marcos y lee las cantidades con plantillas de dígitos. Trae disposiciones de 13 pestañas con nombres (`assets/layout_*.json`), marcos y `digits.pkl`, calibrado a 2560×1440 con la interfaz al 100 %. Se puede portar a Rust citando la licencia.
- `iulicafarafrica/PathOfExpedition2` (MIT): lee el panel de runas de Expedición con el OCR de Windows. Escanea cada 3 s; aquí tiene que ser una lectura por pulsación.
- `poe2-vibetools/poe2-currency-overlay` (GPL-3.0): otro lector de pestañas, a 1920×1080. Su `STASH-NETWORTH-HANDOFF.md` explica qué funciona, y en `dev/dialog-captures/` hay capturas reales que sirven para probar.
- `digits.pkl` es un pickle de terceros: no lo cargues sin más, porque puede ejecutar código. Extrae los datos con un lector restringido o genera las plantillas de nuevo.
- En este PC no hay capturas del juego. Sin ellas no se puede dar por probado: hay que pedírselas a Vitor (pestañas, tablero de Ritual y panel de Expedición, con su resolución).

Falta:
1. Captura por tecla configurable (`configurar_atajos` y `atajos.ts`; por defecto F8, sin romper los atajos ya guardados), una por pulsación, con el overlay oculto al capturar.
2. Pestañas de currency y especiales: reconocer, leer cantidades, valorar con poe.ninja y dejar corregir a mano lo dudoso. Guardar por liga sin sumar dos veces lo que ya sale por las pestañas públicas.
3. Escáner de Ritual (iconos en cuadrícula): precio sobre cada casilla y las mejores resaltadas; «?» cuando no sea seguro.
4. Escáner de Expedición (OCR de Windows) con precio por recompensa.

## Al terminar

Deja una línea en «Hecho, pendiente de revisar» del tablero y dile a Vitor qué se ha probado y qué no.
