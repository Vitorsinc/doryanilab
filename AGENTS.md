# Reglas para Codex en DoryaniLab

DoryaniLab es una herramienta de escritorio para Path of Exile 2 (Windows 10/11, Tauri 2: Rust en `app/src-tauri/`, TypeScript en `app/src/`, licencia GPL-3.0). Vitor es el dueño del proyecto y decide. En el repo también trabajan Claude (`CLAUDE.md`) y Gemini (`GEMINI.md`, desde Antigravity).

## Antes de empezar
- Lee `.colab/relevo.md` (estado, normas de Vitor y pendientes; puede no existir fuera del PC de Vitor) y mira `git status`.
- En `.colab/tablero.md` mira «En curso» y «Para Codex». El archivo es muy largo: no lo leas entero.
- No toques archivos que otro agente tenga «En curso» ni cambios sin commitear que no sean tuyos: deja una nota en «Para Claude» o «Para Gemini» y avisa a Vitor.
- Al empezar, apunta en «En curso» qué haces y qué archivos tocas. Al terminar, quita esa línea y añade en «Hecho, pendiente de revisar» qué cambiaste y cómo probarlo.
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
- `npm run dev` para que Vitor pruebe. No puede haber dos instancias: puedes reiniciar la de desarrollo sin preguntar. Después de cada cambio, déjala abierta y muestra su ventana.

## Notas de versión
`docs/release.md` y `docs/release.en.md`: una línea breve por cambio, solo lo de esa versión, agrupadas por menú. Cada línea empieza por el menú (`- Ritual: …`), primero lo nuevo y luego los arreglos (`- Ritual: arreglado: …` / `- Ritual: fixed: …`); lo general, al final (`- General: …`).
