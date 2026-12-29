# Reglas para Claude en DoryaniLab

DoryaniLab es una herramienta de escritorio para Path of Exile 2 (Windows 10/11, Tauri 2: Rust en `app/src-tauri/`, TypeScript en `app/src/`, licencia GPL-3.0). Plan en `docs/plan.md`; instalación y uso en `docs/instalacion.md`.

## Coordinación
- El trabajo habitual va desde Antigravity con Smart Router; Claude puede intervenir en peticiones puntuales de Vitor.
- **Antes de editar**, lee `.colab/relevo.md` (si existe) y revisa `git status`. No toques cambios sin commitear que no sean tuyos: avisa a Vitor.
- No hace falta usar `.colab/tablero.md`.

## Git
- Commits solo cuando Vitor lo pida: los cambios se acumulan en local y, cuando lo diga, van juntos en una pull request. Nada de una PR por cambio.
- Ramas permanentes: `develop` (pruebas) y `main` (lo publicado; protegida, solo por pull request). Cada tanda de trabajo va en una rama corta salida de `develop` (`funcion/…`, `arreglo/…` o `docs/…`) y entra en `develop`, nunca directamente en `main`.
- A `main` solo se pasa cuando Vitor lo diga, siguiendo «Pasar develop a main» de `CONTRIBUTING.md`. Las releases salen siempre de `main`.
- Las operaciones de git las ejecuta el subagente `rapido`.
- Sin firmas de IA (pedido por Vitor): los commits llevan como autor y committer a Vitor (`-c user.name="Vitor Monteiro" -c user.email=52317866+Vitorsinc@users.noreply.github.com`), sin `Co-Authored-By` ni `Claude-Session`; las pull requests, sin «Generated with Claude Code».

## Textos
- Los textos de la interfaz se escriben en español en el código, envueltos en `tx` (`app/src/i18n.ts`), con su inglés en `app/src/i18n/en.json`; en Rust, con `tr!("español", "inglés")`. `npm test` falla si falta alguno.

## Comprobaciones (en `app/`)
- `npm test`, `npm run typecheck`, y `cargo build` en `app/src-tauri/` si cambia Rust.
- `npm run dev` para que Vitor pruebe; la app no admite dos instancias a la vez (tauri-plugin-single-instance: la segunda se cierra y abre la ventana principal de la primera).
