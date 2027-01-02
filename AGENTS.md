# Reglas para Codex en DoryaniLab

DoryaniLab es una herramienta de escritorio para Path of Exile 2 (Windows 10/11, Tauri 2: Rust en `app/src-tauri/`, TypeScript en `app/src/`, licencia GPL-3.0). Vitor es el dueño del proyecto y decide. Coordina Claude desde Claude Code (`CLAUDE.md`); Gemini (`GEMINI.md`) ayuda sobre todo con lecturas largas.

## Antes de empezar
- **Si el encargo te llega de Claude**, haz solo lo que pide, toca solo los archivos indicados, no arranques la app y no llames a otras IAs. Termina con qué cambiaste, qué comprobaste y qué queda pendiente.
- Lee `.colab/relevo.md` (estado, normas de Vitor y pendientes; puede no existir fuera del PC de Vitor) y mira `git status`.
- No hace falta usar `.colab/tablero.md`: Smart Router ya no se usa. No toques cambios sin commitear que no sean tuyos: avisa a Vitor.
- Lo delicado (arquitectura, seguridad, migraciones) consúltalo con Vitor antes de hacerlo.

## Git
- Commits, ramas, push, pull requests y releases, **solo cuando Vitor lo pida**. No hagas merge, reset ni borres ramas sin su confirmación.
- El trabajo sale de `develop` en ramas cortas (`funcion/…`, `arreglo/…`, `docs/…`) y vuelve a `develop`. A `main` solo cuando Vitor lo diga («Pasar develop a main» en `CONTRIBUTING.md`). Las releases salen de `main`.
- **Ningún asistente aparece como contributor:** sin `Co-Authored-By` ni `Claude-Session`, sin autor ni committer del asistente, y las pull requests sin «Generated with». Autor y committer, Vitor: `git -c user.name="Vitor Monteiro" -c user.email=52317866+Vitorsinc@users.noreply.github.com`.
- No borres archivos sin que Vitor lo pida. El repo es público: nada de claves ni datos privados.

## Juego y normas de GGG
- No muevas el ratón ni pulses teclas dentro del juego desde ninguna herramienta: las pruebas en el juego las hace Vitor.
- El código debe cumplir «Reglas que no se negocian» de `CONTRIBUTING.md`.

## Código
- Cambios acotados; si cambia la lógica, añade o actualiza tests en `app/src/*.test.ts`.
- Interfaz en español e inglés: en el código se escribe en español, envuelto en `tx` (`app/src/i18n.ts`), con su inglés en `app/src/i18n/en.json`; en Rust, `tr!("español", "inglés")`.
- Los cambios del price check van al overlay y a la ventana principal.
- Estilo visual en `docs/plan.md`: compacto y organizado.

## Comprobaciones (en `app/`)
- `npm test`, `npm run typecheck`, y `cargo test --locked` en `app/src-tauri/` si cambia Rust.
- `npm run dev` para que Vitor pruebe. No puede haber dos instancias: puedes reiniciar la de desarrollo sin preguntar. Después de cada cambio, déjala abierta y muestra su ventana (salvo en encargos de Claude).

## Notas de versión
`docs/release.md` y `docs/release.en.md`: una línea breve por cambio, solo lo de esa versión, agrupadas por menú. Cada línea empieza por el menú (`- Ritual: …`), primero lo nuevo y luego los arreglos (`- Ritual: arreglado: …` / `- Ritual: fixed: …`); lo general, al final (`- General: …`).

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
