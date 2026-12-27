# Relevo de Claude a Gemini (2026-12-25)

Claude no está disponible por ahora. Gemini coordina y escribe código; Vitor decide. Si este archivo y el tablero se contradicen, vale este. El repo es público: no apuntes aquí claves ni nada privado, y no subas este archivo sin preguntar a Vitor.

## Estado (26-12, 02:00)
- Última versión publicada: **0.12.3** (27-12).
- Qué trae la 0.11.2: balanza de trade para gemas y etiquetas alineadas hasta el borde derecho en el libro de Expedición (Runeshape Combinations), soporte completo de gemas en Price Check, filtros para mods negativos y `{ Enhancement }` como `enchant`, fallback a «Inmediata y en persona» en objetos sin compra inmediata, Ritual multicelda sin trocear objetos, ajuste de 3 px en valores del stash, nuevo icono y banner.
- `develop` y `main` están en el mismo commit en GitHub (`92c56a0`).

## Codex
Codex trabaja también en el repo, con sus reglas en `AGENTS.md`. Lo que aquí se dice a Gemini sobre tablero, git y app de desarrollo vale igual para Codex.

## Primera tarea: poner al día la copia local
**Hecho: la copia local ya está en `develop`. No repetir estos pasos.**

La copia está en la rama `funcion/0.11.0` (ya fusionada), con cambios sin commit. Comparada archivo a archivo con `develop` el 25-12: **todo el código es igual**. Solo cambian el número de versión (`package.json`, `package-lock.json`, `Cargo.toml`, `Cargo.lock`, `tauri.conf.json`), textos más nuevos en `develop` (los dos README, `docs/instalacion.md` y las notas de versión), y lo que solo está en local: `.colab/`, `GEMINI.md` y el vídeo del tráiler con sus subtítulos en `docs/`.

Pide el sí a Vitor y que cierre la app de desarrollo (cambia Rust). En PowerShell, desde la raíz del repo:

1. Comprobar que siguen iguales:
   ```powershell
   git fetch origin
   git diff --stat origin/develop -- app
   foreach ($f in 'app/src-tauri/src/instalacion.rs','app/src-tauri/src/teclas.rs','app/src/trade-tablets.test.ts') { (git hash-object $f) -eq (git rev-parse "origin/develop:$f") }
   ```
   El diff debe enseñar los 5 archivos de versión y, como borrados, esos 3 archivos nuevos (git aún no los sigue); el bucle, tres `True`. Si sale otra cosa, hay trabajo nuevo: para y enséñaselo a Vitor.
2. Guardar todo y pasar a `develop`. Si un paso falla, para:
   ```powershell
   git stash push -u -m "copia local antes de la 0.11.1"
   git switch develop
   git merge --ff-only origin/develop
   ```
3. Recuperar lo que solo estaba en local:
   ```powershell
   git restore --source='stash@{0}' -- .colab/tablero.md GEMINI.md
   git restore --source='stash@{0}^3' -- .colab/relevo.md docs/doryanilab-shorts-en.mp4 docs/doryanilab-shorts-en.srt docs/doryanilab-trailer-es.mp4 docs/doryanilab-trailer-es.srt
   ```
4. `git status` debe enseñar solo esos archivos. Pasa los tests y no borres el stash hasta que Vitor lo diga.

## Cómo trabaja Vitor
- Los cambios se hacen en la copia local y Vitor los ve en vivo con la app de desarrollo. Lo visual lo revisa él: cambia, pasa los tests y avísale.
- **Logs de desarrollo:** el registro detallado (Debug) está activado en la app de desarrollo (`%LOCALAPPDATA%\com.vitorsinc.onmypath\logs\doryanilab.log`) para consultas y depuración futuras.
- **Git, solo cuando lo pida.** Ramas cortas desde `develop`; `main`, solo para versiones (`CONTRIBUTING.md`).
- **App de desarrollo**: siempre puedes reiniciarla si está abierta (también al tocar Rust en `app/src-tauri`, sin preguntar antes), cerrando la instancia previa para no tener dos abiertas a la vez. No puede estar abierta a la vez que la instalada, y cada una guarda sus datos por separado.
- Todo cambio cubre la app **y** el overlay.
- Mira también la app compilada: la 0.9.0 falló solo ahí.
- Estilo: conceptos compactos y organizados. En español se dice «roll», no «tirada». Los tooltips son de 12 px: no cambiar.
- GGG: no mover el ratón ni pulsar teclas en el juego. Las pruebas en el juego las hace Vitor. Las lecturas automáticas se quedan, apagadas por defecto.

## Publicar una versión (solo si la pide Vitor)
1. Sigue «Pasar develop a main» de `CONTRIBUTING.md` y «Actualizaciones» de `docs/instalacion.md`.
2. Notas en `docs/release.md` y `docs/release.en.md`: una línea breve por cambio, solo lo de esa versión, agrupadas por menú o función (todas las de un mismo menú seguidas). Cada línea empieza por el menú o función (`- Price Check: …`, `- Expedición: …`, `- Ritual: …`, `- Mapas: …`), primero lo nuevo y luego los arreglos (`- Ritual: arreglado: …` / `- Ritual: fixed: …`); lo general sin menú va al final con `- General: …` (pedido por Vitor el 2026-12-26).
3. GitHub > Actions > Windows > Run workflow, desde `main`, marcando «Publicar una release».
4. Hay que aprobar el entorno `release`. Vitor autorizó también a Gemini (2026-12-26).

## No tocar
- El identificador interno de Tauri: de él dependen los ajustes y el historial. Tampoco crear otro repo `on-my-path`.
- `D:\source\OnmyPath\abrir-desarrollo.ps1`: no borrar.
- La rama `claude/project-thread-uqqob6`: es la web (https://vitorsinc.github.io/doryanilab/). Se genera con `generador/build.py`, sin perder `googlefd5b0953f87c3ffd.html` ni `.nojekyll`.
- El vídeo del tráiler y sus subtítulos en `docs/`: están sin subir a propósito.

## Sin probar por Vitor
- Client.txt con Epic o el cliente de GGG reales; Documentos o PoB2 en otra carpeta.
- «Base» y precios de raros y únicos con el trade real.
- Texto de waystones en el buscador del stash (¿50 o 250 caracteres?) y beneficio por mapa.
- Moneda del primer altar de Ritual.
- Tarjeta de favoritos en el juego, botón de Ko-fi y ventana de novedades tras actualizar.
- «Tu tienda» con su cuenta.
- Primera actualización real de PoB2 desde la app.

## Pendiente o sin respuesta de Vitor
- Separar «Maldición en jugadores» (Enfeeble, Temporal Chains, Elemental Weakness).
- Mods que no existan en el trade: atenuados en vez de tachados.
- Pasar datos de la app de desarrollo a la instalada.
- Ideas: filtro de botín (la 0.13 propuesta); Ritual coger/reroll/aplazar (necesita capturas); vida total con Strength, como Exiled Exchange 2.
- Anunciar la app: nada enviado ni aprobado. Orden: probar el instalador en un PC limpio, escribir a soporte de GGG, y después foro y Reddit. Los textos los tiene Vitor.
- Craft: faltan Essence of the Sanguar y Bloodbound Essence, porque PoB2 0.28 no las trae.
- `parche.ts` solo sirve a PoB2 anteriores a la 0.28.

**No volver a proponer:** botón de compra (aparcado), experiencia por mapa, historial de ventas, recompensas de campaña (más adelante) ni actualizar dependencias.
