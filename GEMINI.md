# Reglas para Gemini en DoryaniLab

DoryaniLab es una herramienta de escritorio para Path of Exile 2 (Windows 10/11, Tauri 2: Rust en `app/src-tauri/`, TypeScript en `app/src/`, licencia GPL-3.0). Plan en `docs/plan.md`; instalación y uso en `docs/instalacion.md`.

## Coordinas tú mientras Claude no esté
- **Lee primero `.colab/relevo.md`**: estado, normas de Vitor y pendientes.
- Coordinas, escribes código, lo revisas y pasas las comprobaciones. Vitor es el dueño del proyecto y decide. Cuando Claude vuelva, Vitor te lo dirá.
- **Antes de editar**, mira «En curso» en `.colab/tablero.md` (el archivo es muy largo: no lo leas entero). Si Claude tiene en "En curso" archivos que vas a tocar, no los toques: deja una nota en "Para Claude" y avisa a Vitor.
- **Al empezar**, apunta en "En curso" qué haces y qué archivos tocas. **Al terminar**, quita esa línea y añade en "Hecho, pendiente de revisar" qué cambiaste y cómo probarlo.
- Lo delicado (arquitectura, seguridad, migraciones) consúltalo con Vitor antes de hacerlo; si puede esperar a Claude, déjalo en "Para Claude".
- Codex trabaja también en este repo (reglas en `AGENTS.md`) con el mismo tablero y relevo: no toques lo que tenga «En curso».

## Reglas del proyecto
- **Git y publicación:** puedes hacer commits, gestionar ramas, push, PRs y publicar releases **cuando Vitor te lo pida explícitamente** (nunca hagas push, merge, reset o borrado de ramas sin su confirmación). Apúntalo en `.colab/tablero.md`.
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
- **Logs de desarrollo:** Vitor tiene activado el registro detallado (Debug) en la app de desarrollo; ante cualquier fallo o consulta de depuración, revisa `%LOCALAPPDATA%\com.vitorsinc.onmypath\logs\doryanilab.log`.
