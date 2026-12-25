# Colaborar en DoryaniLab

Gracias por ayudar. Los cambios entran en `develop`, la rama de pruebas, mediante **pull request**. Cuando @Vitorsinc da por bueno el conjunto, pasa a `main`, de donde salen las releases.

## Cómo enviar un cambio

1. Crea una rama desde `develop` actualizado (`git switch develop && git pull && git switch -c arreglo/filtros-trade`): en el propio repositorio si eres colaborador, o en tu **fork** si no. A `main` no se puede subir directamente.
   - `funcion/…` para algo nuevo, `arreglo/…` para un fallo y `docs/…` para documentación.
   - `develop` y `main` son las únicas ramas permanentes. La tuya se borra sola al fusionarla; para lo siguiente, crea otra.
2. Haz un cambio por pull request. Si es grande, abre antes un issue para comentarlo.
3. Pasa las comprobaciones de abajo.
4. Abre la pull request contra `develop` (GitHub propone `main`: cámbialo) y explica qué cambia, por qué y cómo lo has probado. Si toca la interfaz, añade una captura.

## Pasar develop a main

Solo cuando @Vitorsinc lo decida:

1. Crea una rama `version/X.Y.Z` desde `develop`, sube ahí el número de versión y revisa `docs/release.md`; sus novedades se ven dentro de la app, así que escribe además su inglés, línea a línea, en `docs/release.en.md`.
2. Abre la pull request de esa rama contra `main` y fusiónala con **Create a merge commit** (no squash). No la abras desde `develop`: GitHub borra la rama de origen al fusionar.
3. Publica la release desde `main` (ver «Actualizaciones» en `docs/instalacion.md`).
4. Fusiona `main` en `develop` para que las dos queden iguales.

## Preparar el entorno (Windows 10/11)

Necesitas Visual Studio Build Tools 2022 (C++), Rust (`rustup`), Node.js 22 o posterior y WebView2, que ya viene con Windows.

```powershell
cd app
npm ci
npm run dev       # la app completa (la primera compilación tarda varios minutos)
npm run web:dev   # solo la interfaz en el navegador, con datos de ejemplo: / y /principal.html
```

La app no admite dos copias abiertas: cierra la instalada antes de usar `npm run dev`.

## Comprobaciones antes de enviar

```powershell
cd app
npm run typecheck
npm test
cd src-tauri
cargo test --locked   # si has tocado Rust
```

## Dónde está cada cosa

| Carpeta | Contenido |
| --- | --- |
| `app/src-tauri/src/` | Núcleo en Rust: ventanas, portapapeles, atajos, red, PoB2, `Client.txt` y actualizaciones |
| `app/src/` | Lógica del juego en TypeScript y overlay (`main.ts`) |
| `app/src/principal/` | Ventana principal |
| `docs/` | Instalación, plan y notas de publicación |

Los cambios del price check se aplican tanto al overlay como a la ventana principal.

Los textos de la interfaz se escriben en español en el código, envueltos en `tx` (`app/src/i18n.ts`), con su inglés en `app/src/i18n/en.json`; en Rust, con `tr!("español", "inglés")`. `npm test` falla si falta alguno.

## Reglas que no se negocian

La app cumple la política de herramientas de terceros de Grinding Gear Games. No se aceptan cambios que:

- envíen teclas, clics o macros al juego. Solo hay dos excepciones, siempre a mano: el atajo de analizar (un solo `Ctrl+C` por pulsación) y el chat (una sola línea por cada atajo o botón que pulse el usuario, en `chat.rs`). Nada se envía por un temporizador, por lo que diga `Client.txt` o por lo que se vea en pantalla;
- lean la memoria del juego o modifiquen sus archivos;
- lean el portapapeles sin una acción del usuario (una pulsación, una lectura);
- hagan búsquedas en el trade sin que el usuario las pida, o se salten los límites `X-Rate-Limit-*` y `Retry-After`;
- añadan telemetría o envíen datos del usuario fuera de su PC.

Tampoco subas claves, contraseñas, cookies ni archivos de configuración personales.

## Licencia

El proyecto es GPL-3.0 y lo que aportes se publica con esa misma licencia. Las imágenes de `app/src/arte-poe/` son © Grinding Gear Games y quedan fuera de ella: no añadas más arte del juego sin comentarlo antes.
