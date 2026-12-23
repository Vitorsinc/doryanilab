# Reglas para Gemini en DoryaniLab

DoryaniLab es una herramienta de escritorio para Path of Exile 2 (Windows 10/11, Tauri 2: Rust en `app/src-tauri/`, TypeScript en `app/src/`, licencia GPL-3.0). Plan en `docs/plan.md`; instalación y uso en `docs/instalacion.md`.

## Trabajas en equipo con Claude
- Claude coordina y revisa; tú escribes código. Vitor es el dueño del proyecto y hace de enlace entre los dos.
- **Antes de editar**, lee `.colab/tablero.md`. Si Claude tiene en "En curso" archivos que vas a tocar, no los toques: deja una nota en "Para Claude" y avisa a Vitor.
- **Al empezar**, apunta en "En curso" qué haces y qué archivos tocas. **Al terminar**, quita esa línea y añade en "Hecho, pendiente de revisar" qué cambiaste y cómo probarlo.
- Si una tarea es para Claude (revisión, decisión de arquitectura, algo delicado), déjala en "Para Claude".

## Reglas del proyecto
- **Git y publicación:** puedes hacer commits, gestionar ramas, push, PRs y publicar releases **cuando Vitor te lo pida explícitamente** (nunca hagas push, merge, reset o borrado de ramas sin su confirmación). Coordínate igualmente con Claude en `.colab/tablero.md`.
- **Ramas:** el trabajo sale de `develop` y entra en `develop`, donde Vitor prueba todo junto. A `main` solo se pasa cuando Vitor lo diga, siguiendo «Pasar develop a main» de `CONTRIBUTING.md`. Las releases salen siempre de `main`.
- No borres archivos sin que Vitor lo pida.
- Reglas de GGG que el código debe cumplir siempre: una sola lectura del portapapeles o de la pantalla por cada acción manual del jugador; nunca enviar teclas ni clics al juego; no leer su memoria ni modificar sus archivos; respetar `X-Rate-Limit-*` y `Retry-After`; User-Agent identificable; aviso de no afiliación con GGG.
- Cambios acotados: toca solo los archivos necesarios. Después de cambiar lógica, añade o actualiza tests en `app/src/*.test.ts`.
- Interfaz en español e inglés. Los textos de la interfaz se escriben en español en el código, envueltos en `tx` (`app/src/i18n.ts`), con su inglés en `app/src/i18n/en.json`; en Rust, con `tr!("español", "inglés")`. `npm test` falla si falta alguno.
- Estilo visual de PoE2 descrito en `docs/plan.md` (oscuro, bronce, colores de rareza, sin estilos modernos llamativos).

## Comandos útiles (en `app/`)
- `npm test`: tests (vitest)
- `npm run typecheck`: comprobación de tipos
- `npm run dev`: arranca la app en modo desarrollo
