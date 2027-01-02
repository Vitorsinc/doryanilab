# Reglas para Claude en DoryaniLab

DoryaniLab es una herramienta de escritorio para Path of Exile 2 (Windows 10/11, Tauri 2: Rust en `app/src-tauri/`, TypeScript en `app/src/`, licencia GPL-3.0). Plan en `docs/plan.md`; instalación y uso en `docs/instalacion.md`.

## Coordinación
- Coordinas tú desde Claude Code: planificas, escribes lo delicado y revisas todo antes de darlo por terminado. Vitor es el dueño del proyecto y decide. Smart Router ya no se usa.
- Explica a Vitor en español claro, sin jerga: qué cambia, qué impacto tiene y qué opciones hay.
- Lo delicado (arquitectura, seguridad, migraciones) consúltalo con Vitor antes de hacerlo.
- **Antes de editar**, lee `.colab/relevo.md` (si existe) y revisa `git status`. No toques cambios sin commitear que no sean tuyos: avisa a Vitor.
- No hace falta usar `.colab/tablero.md`. Es muy largo: no lo leas entero.
- Si queda trabajo a medias, o Vitor va a seguir con otra IA, deja en `.colab/plan-actual.md` el objetivo, lo hecho, lo que falta y cómo comprobarlo.

## Reparto con Codex y Gemini
- **Tú:** planes, arquitectura, seguridad, lo que toca varias partes a la vez y la revisión final. Haz tú también los cambios pequeños (menos de unas 50 líneas): delegarlos cuesta más.
- **Codex** (`/codex:rescue`, o pidiéndolo al plugin): tareas cerradas, tests y fallos que se resisten. Dale objetivo, archivos que puede tocar, qué no debe cambiar y qué comprobación debe pasar. Para una segunda opinión sin cambios, `/codex:review`.
- **Gemini** (solo lectura): muchos archivos, logs o documentación larga. Desde la raíz del repo:
  `agy -p "<pregunta concreta>. Solo lectura, no llames a otras IAs. Responde en máx. 30 líneas, citando archivo y línea." --mode plan`
- No edites los archivos que Codex tenga entre manos hasta que termine.
- No releas lo que ya resumió otro: comprueba solo los puntos en los que te vayas a apoyar y, si hubo cambios, el diff.
- Si un encargo falla, no lo repitas igual: acótalo una vez o hazlo tú.
- Nunca incluyas en un encargo claves, `.env`, datos personales ni archivos de otros proyectos.

## Git
- Commits solo cuando Vitor lo pida: los cambios se acumulan en local y, cuando lo diga, van juntos en una pull request. Nada de una PR por cambio.
- Ramas permanentes: `develop` (pruebas) y `main` (lo publicado; protegida, solo por pull request). Cada tanda de trabajo va en una rama corta salida de `develop` (`funcion/…`, `arreglo/…` o `docs/…`) y entra en `develop`, nunca directamente en `main`.
- A `main` solo se pasa cuando Vitor lo diga, siguiendo «Pasar develop a main» de `CONTRIBUTING.md`. Las releases salen siempre de `main`.
- Las operaciones de git las ejecuta el subagente `rapido`.
- Sin firmas de IA (pedido por Vitor): los commits llevan como autor y committer a Vitor (`-c user.name="Vitor Monteiro" -c user.email=52317866+Vitorsinc@users.noreply.github.com`), sin `Co-Authored-By` ni `Claude-Session`; las pull requests, sin «Generated with Claude Code».

## Juego y normas de GGG
- Ninguna herramienta mueve el ratón ni pulsa teclas dentro del juego: las pruebas en el juego las hace Vitor.
- El código cumple siempre «Reglas que no se negocian» de `CONTRIBUTING.md`.

## Código
- Cambios acotados; si cambia la lógica, añade o actualiza tests en `app/src/*.test.ts`. No actualices dependencias ni borres archivos sin que Vitor lo pida.
- Los cambios del price check van al overlay y a la ventana principal.

## Textos
- Los textos de la interfaz se escriben en español en el código, envueltos en `tx` (`app/src/i18n.ts`), con su inglés en `app/src/i18n/en.json`; en Rust, con `tr!("español", "inglés")`. `npm test` falla si falta alguno.

## Comprobaciones (en `app/`)
- `npm test`, `npm run typecheck`, y `cargo test --locked` en `app/src-tauri/` si cambia Rust.
- `npm run dev` para que Vitor pruebe; la app no admite dos instancias a la vez (tauri-plugin-single-instance: la segunda se cierra y abre la ventana principal de la primera).

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
