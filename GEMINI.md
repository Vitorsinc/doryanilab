# Reglas para Gemini en DoryaniLab

DoryaniLab es una herramienta de escritorio para Path of Exile 2 (Windows 10/11, Tauri 2: Rust en `app/src-tauri/`, TypeScript en `app/src/`, licencia GPL-3.0). Plan en `docs/plan.md`; instalación y uso en `docs/instalacion.md`.

## Tu papel
- Coordina Claude desde Claude Code (`CLAUDE.md`). Smart Router ya no se usa.
- **Si te llaman con `agy -p`**, solo lees: no edites archivos, no arranques la app y no llames a otras IAs. Responde a lo que se pregunta, con archivo y línea, y di qué no has podido comprobar.

## Cuando Vitor trabaja contigo en Antigravity
- **Lee primero `.colab/relevo.md`**: estado, normas de Vitor y pendientes. Si existe `.colab/plan-actual.md`, continúa desde ahí.
- En esa sesión escribes código, lo revisas y pasas las comprobaciones. Vitor es el dueño del proyecto y decide.
- **No hace falta usar `.colab/tablero.md`**: trabaja una sola IA a la vez. Antes de editar, revisa `git status` por si hubiera cambios sin commitear de Claude o Codex; si los hay, no los pises y avisa a Vitor.
- Lo delicado (arquitectura, seguridad, migraciones) consúltalo con Vitor antes de hacerlo.

## Reglas del proyecto
- **Git y publicación:** puedes hacer commits, gestionar ramas, push, PRs y publicar releases **cuando Vitor te lo pida explícitamente** (nunca hagas push, merge, reset o borrado de ramas sin su confirmación).
- **App de desarrollo:** siempre puedes reiniciar la app de desarrollo si está abierta (sin pedir permiso antes, también al tocar Rust), cerrando la instancia previa para no tener dos abiertas a la vez.
- **Ramas:** el trabajo sale de `develop` y entra en `develop`, donde Vitor prueba todo junto. A `main` solo se pasa cuando Vitor lo diga, siguiendo «Pasar develop a main» de `CONTRIBUTING.md`. Las releases salen siempre de `main`.
- Sin firmas de IA: ningún commit lleva `Co-Authored-By` ni un autor o committer que no sea Vitor, y las pull requests no llevan línea de «Generated with».
- No borres archivos sin que Vitor lo pida.
- Reglas de GGG que el código debe cumplir siempre: una sola lectura del portapapeles o de la pantalla por cada acción manual del jugador; nunca enviar teclas ni clics al juego (salvo las dos excepciones manuales de `CONTRIBUTING.md`) ni hacerlo desde herramientas; no leer su memoria ni modificar sus archivos; respetar `X-Rate-Limit-*` y `Retry-After`; User-Agent identificable; aviso de no afiliación con GGG.
- Cambios acotados: toca solo los archivos necesarios. Después de cambiar lógica, añade o actualiza tests en `app/src/*.test.ts`.
- Interfaz en español e inglés. Los textos de la interfaz se escriben en español en el código, envueltos en `tx` (`app/src/i18n.ts`), con su inglés en `app/src/i18n/en.json`; en Rust, con `tr!("español", "inglés")`. `npm test` falla si falta alguno.
- Estilo visual de PoE2 descrito en `docs/plan.md` (oscuro, bronce, colores de rareza, sin estilos modernos llamativos).

## Comandos útiles (en `app/`)
- `npm test`: tests (vitest)
- `npm run typecheck`: comprobación de tipos
- `npm run dev`: arranca la app en modo desarrollo
- **Logs de desarrollo:** Vitor tiene activado el registro detallado (Debug) en la app de desarrollo; ante cualquier fallo o consulta de depuración, revisa `%LOCALAPPDATA%\com.doryanilab.app\logs\doryanilab.log`.
