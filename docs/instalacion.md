# DoryaniLab: instalar y probar en Windows

Overlay y ventana principal para Path of Exile 2: copia un item con **Ctrl+C** y verás su precio.

## Antes de empezar, en el juego

- **Opciones > Gráficos > Modo de pantalla: Ventana sin bordes** (o pantalla completa en ventana). En pantalla completa exclusiva ningún overlay puede dibujarse encima.
- **Idioma del juego: inglés.** Esta versión solo entiende el texto que copia el cliente en inglés (los precios de poe.ninja y del trade están en inglés).

## Opción A: instalador de la última release (recomendada)

Descarga `DoryaniLab_<versión>_x64-setup.exe` de https://github.com/Vitorsinc/doryanilab/releases/latest y ejecútalo. Se instala solo para tu usuario, sin permisos de administrador. Windows SmartScreen avisará de que el programa no está firmado: **Más información > Ejecutar de todas formas**.

Solo hace falta una vez: a partir de la 0.2 la app se actualiza sola (ver «Actualizaciones»).

## Opción A2: instalador de una compilación concreta

Cada cambio en el repositorio compila la app en un Windows de GitHub y guarda el instalador. Para probar juntos los cambios que aún no se han publicado, usa la rama `develop`.

1. Abre https://github.com/Vitorsinc/doryanilab/actions/workflows/windows.yml?query=branch%3Adevelop (hay que iniciar sesión en GitHub)
2. Entra en la última ejecución en verde y baja hasta **Artifacts**.
3. Descarga **doryanilab-windows** (un .zip) y descomprímelo.
4. Ejecuta `DoryaniLab_<versión>_x64-setup.exe`. Se instala solo para tu usuario, sin permisos de administrador.
5. Windows SmartScreen avisará de que el programa no está firmado: **Más información > Ejecutar de todas formas**.

En el mismo .zip va `doryanilab.exe` suelto, por si prefieres no instalar nada: también funciona con doble clic.

## Opción B: compilar en tu PC

Requisitos (una sola vez):

1. **Visual Studio Build Tools 2022** con la carga de trabajo «Desarrollo para el escritorio con C++»: https://visualstudio.microsoft.com/es/visual-cpp-build-tools/
2. **Rust**: https://rustup.rs (acepta las opciones por defecto).
3. **Node.js 22 o superior**: https://nodejs.org
4. **WebView2**: ya viene con Windows 10/11 actualizados.

Después, en una terminal (PowerShell) dentro de la carpeta del repositorio:

```powershell
cd app
npm ci
npm run dev      # arranca la app en modo desarrollo (la primera vez tarda varios minutos)
npm run build    # o crea el instalador en app\src-tauri\target\release\bundle\nsis\
```

## Actualizaciones

Desde la versión 0.2, la app busca una versión nueva un minuto después de arrancar y luego cada media hora. Si la hay, el panel muestra «Hay una versión nueva» con un botón para instalarla: descarga el instalador, comprueba su firma y se reinicia ya actualizada. También se puede buscar a mano en ⚙ Ajustes > **Comprobar actualizaciones**.

Para publicar una versión nueva: sube el número de versión en `app/package.json`, `app/src-tauri/tauri.conf.json` y `app/src-tauri/Cargo.toml`, y en GitHub > Actions > **Windows** > **Run workflow**, con la rama `main`, marca «Publicar una release». El flujo compila, firma el instalador con la clave guardada en los secretos del entorno `release` (`TAURI_SIGNING_PRIVATE_KEY` y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`) (hay que aprobar la ejecución cuando GitHub lo pida) y publica la release con `latest.json`, que es lo que lee la app.

## Cómo se usa

- Al abrirla se ve la ventana principal y aparece un icono en la bandeja del sistema (junto al reloj). Al cerrar la ventana, la app sigue en la bandeja: al pulsar el icono se vuelve a abrir; con el botón derecho sale el menú, desde donde se cierra la app.
- Para que arranque sola al encender el PC: **Ajustes > Sistema > Arrancar con Windows** (viene desactivado). Así arranca sin ventana, solo en la bandeja.
- Con el juego activo, pon el ratón sobre un item y pulsa **Ctrl+C**. El panel aparece en la mitad de pantalla contraria al item, sin tapar los orbes ni la barra de habilidades.
- **Esc** o la ✕ cierran el panel. Desde la bandeja, «Mostrar el último item» lo vuelve a abrir.
- El panel se queda abierto hasta que lo cierres con Esc o ✕, o copies otro item. Con el botón ⚲ puedes hacer que se oculte solo al apartar el ratón.
- **Rueda** sobre un campo mín/máx sube o baja el número (con **Mayús**, de diez en diez).
- **PoB2:** al guardar la build en Path of Building 2, la app la relee en unos 2 minutos (o al analizar el siguiente item). Para hacerlo al momento: **Ajustes > Builds > ↻**.
- **Qué oferta te mejora más:** con una build elegida, cada oferta del Price Check lleva lo que cambian tu DPS y tu EHP al ponértela, y la lista se puede ordenar por **Mejora** o **Mejora por precio** (el DPS cuenta el doble que el EHP, como en el buscador de PoB2). Lo calcula PoB2 con las ofertas ya descargadas, sin más peticiones al trade. Las ofertas se calculan con calidad 20 % y, si no traen runas o pasiva de amuleto, con las tuyas.
- **Cómo se calcula:** en **Ajustes > Builds > Cómo se calcula** eliges con qué habilidad, contra qué enemigo y en qué situación (rage, cargas, estados tuyos y del enemigo) se calculan el DPS y el EHP. Se parte de lo que trae la build y se guarda aparte para cada una: el archivo de PoB2 no cambia. Vale para Upgrade, el Price Check, Craft, la Guía y Buscar mejora. **Como en la build** quita tus cambios.
- **Buscar mejora:** en **Upgrade**, debajo de la comparación, elige la pieza, si buscas daño o defensa y el precio máximo. Puedes pedir mods que la oferta debe tener (con un mínimo) y mods que no debe tener; cada pieza guarda los suyos. PoB2 prueba qué mods suben más tu build y la app los busca en el trade, para el nivel de tu build. Usa el tipo de ofertas elegido en Ajustes. En las armas busca el mismo tipo que llevas; no busca joyas, frascos ni charms.
- **Guía:** en el menú lateral, elige una de las builds de tu planificador del juego y verás qué pasivas, skills y supports te faltan o te sobran frente a tu build de PoB2, y qué equipo pide. Solo compara lo que toca a tu nivel, si la guía marca niveles. Las lee de `Documentos\My Games\Path of Exile 2\BuildPlanner`, sin cambiar nada. Cada cambio pendiente lleva el DPS y el EHP que ganas o pierdes al hacerlo él solo, con lo elegido en **Cómo se calcula**; cada pieza de equipo se compara con la tuya como en Upgrade, con lo que sube, lo que baja y los mods que pierdes. En las raras se cuentan solo los mods de la guía y tus runas.
- **Waystones malos en el stash:** en **Mapas > Chequeo y filtros**, copia el texto del **Buscador del stash** y pégalo en el buscador del juego: se iluminan los que llevan mods que evitas.
- **Beneficio real por mapa:** en **Mapas**, escribe en **Coste por mapa** lo que te cuestan el waystone y las tablets. La pestaña **Histórico** da la media por mapa o por nivel. Necesita el **Loot por mapa** de **Ajustes > Lectura automática**.
- **Base:** si el item vale como base de crafteo, sale junto a **Rápido** y **Amplio**; al buscar con ella, solo cuentan la base y lo que la hace valiosa.
- **Aviso de favoritos:** cuando uno llega a tu precio objetivo, sale una tarjeta sobre el juego. Se apaga en **Ajustes > General**.
- **Novedades:** en **Ajustes > Sistema** o pulsando el número de versión del pie.
- **Tu tienda:** en **Patrimonio > Tu tienda**, cada anuncio de tus pestañas públicas sale con tu precio, el del mercado, los días que lleva y un consejo: subir, bajar o dejarlo. Pon antes tu cuenta en **Pestañas** y pulsa **Actualizar**. Los únicos y la currency se comparan con poe.ninja; los raros y mágicos, con el trade, y solo al pulsar **Tasar** (una búsqueda cada uno) o **Tasar los raros más caros** (hasta 10). El precio lo cambias tú en el juego.
- **Personaje de poe.ninja o cualquier código de PoB2:** en poe.ninja, abre tu personaje y copia «Import Code for Path of Building»; luego, en **Ajustes > Builds**, pégalo en **Código**, ponle un nombre si quieres y pulsa **Guardar build**. La build queda guardada en la app y elegida, y se indica qué piezas cambian respecto a la anterior. Para actualizarla, pulsa **Actualizar** en **Mis builds** y pega el código nuevo. La app no consulta poe.ninja: solo lee el código que has copiado. Sin PoB2 instalado, **Usar como mi equipo** guarda las piezas para la comparación básica.
- **Archivo `.build` (planificador del juego o poe.ninja):** **Ajustes > Builds > Cargar un archivo .build**. Solo trae ascendencia, pasivas y skills: los items, el nivel y los niveles de las gemas salen de la build activa, así que carga antes el código de tu personaje. Se guarda como una build aparte. Necesita PoB2.
- **Borrar una build cargada:** en **Ajustes > Builds > Mis builds**, pulsa **Borrar** dos veces. Las guardadas en PoB2 salen como **De PoB2**, sin botones: se borran desde PoB2.
- **PoB2 sin instalarlo:** en **Ajustes > Builds**, pulsa **Descargar PoB2** (también sale al pegar un código). La app baja unos 40 MB del repositorio oficial de PoB2 en GitHub, sin su ventana ni sus imágenes, y comprueba cada archivo con la lista oficial. Se guarda en `%APPDATA%\com.vitorsinc.onmypath\motor-pob2` y se borra con **Borrar**. Una vez al día mira si hay versión nueva y te lo dice; no la baja hasta que pulses **Actualizar PoB2**. Si instalas PoB2, se usa el tuyo. Solo trae el árbol de pasivas actual: las builds de versiones anteriores del juego necesitan PoB2 instalado.
- **Actualizar tu PoB2:** si lo tienes instalado y sale una versión nueva, aparece **Actualizar a X** en el pie de la ventana y **Actualizar PoB2** en **Ajustes > Builds**. Cierra antes PoB2. Tus builds y sus ajustes no cambian, y **Volver a la X** recupera la versión anterior.
- **Mercado:** en el menú lateral, precios de poe.ninja por categorías, ordenables por precio, cambio de 7 días o volumen. El buscador mira el nombre y lo que hace el item, en inglés (por ejemplo, «rarity of items found»). Al abrir uno salen su tooltip, su gráfica (desde el inicio de la liga en currency y materiales, de 7 días en los únicos), la alerta de precio y **Trade**, que abre la web del trade con el item puesto.
- **Precios del stash:** el ojo junto al total de una pestaña leída con **F8** oculta o enseña sus precios. El clic también le llega al juego: no lo pulses con un item cogido con el ratón.
- **Ctrl+rueda** sobre el panel cambia la opacidad del fondo; también en ⚙ Ajustes.
- El idioma de la app (español o inglés) se elige en Ajustes, tanto en el panel como en la ventana principal. El juego tiene que seguir en inglés.
- **Comandos de chat:** con el juego delante, **F5** te lleva a tu escondite (`/hideout`). En **Ajustes > Chat** se cambia esa tecla, se asignan otras a salir a la selección de personaje, invitar, comerciar, `/remaining`… y se añaden comandos propios.
- **Tarjetas de compraventa (Beta):** cuando alguien te escribe para comprarte algo, o tú escribes a un vendedor, sale una tarjeta con el objeto, el precio y botones para invitar, comerciar, responder, dar las gracias y expulsar (o ir a su escondite y salir del grupo). Se arrastran por la barra de arriba y se quitan solas a los 30 minutos. La compra inmediata no usa whispers, así que no sale. Se apagan en el mismo sitio.
- El botón ✉ de una oferta del panel envía el whisper al vendedor; si el juego no está delante, solo lo copia.
- La liga se elige en ⚙ Ajustes del overlay o en la ventana principal (Ajustes › General); el cambio vale para las dos. Por defecto se usa la liga actual que indica poe.ninja.

### De dónde sale cada precio

| Item | Fuente | Cuándo se consulta |
| --- | --- | --- |
| Currency, fragmentos, runas, esencias, núcleos de alma, gemas sin tallar, omens… | poe.ninja | Al copiar (datos en caché 15 min) |
| Únicos | poe.ninja, todas sus variantes | Al copiar (caché 15 min) |
| Raros, mágicos y bases | Trade oficial de GGG | Una vez al analizar el item (los mapas, a mano) y al pulsar **Buscar** |

Para los raros, el panel puntúa cada mod de 0 a 5 (lo buscado que suele ser y lo bueno que es el roll en esa base) y marca solo los mejores, entre 2 y 4; la puntuación sale al pasar el ratón por el mod. Los pesos son una estimación propia. Los mágicos y las bases que no están en los datos de la app (frascos, charms, reliquias) salen con todo marcado. El mínimo queda un 10 % por debajo del valor del item (el margen se cambia en Ajustes). La primera búsqueda sale sola; si desmarcas mods o cambias los mínimos, pulsa **Buscar** para repetirla. El precio estimado es la mediana de las 5 ofertas más baratas, y se indica desde cuánto empiezan. En **Ajustes > General > Divisa** eliges con qué divisa se busca y se muestran los precios; el desplegable **Divisa** la cambia solo para ese item.

## Qué comprobar en esta prueba

1. ¿El panel aparece encima del juego en ventana sin bordes?
2. ¿El juego conserva el foco (puedes seguir moviéndote y usando habilidades con el panel abierto)?
3. ¿Funcionan los clics en el panel (casillas, Buscar, ⚙) sin que el juego pierda el foco? Si no, activa en Ajustes «El panel toma el foco».
4. ¿Salen precios de currency, de un único y de un raro? ¿Coinciden más o menos con lo que ves en poe.ninja y en el trade?
5. Si algo no sale bien: ⚙ Ajustes > **Ver el texto copiado**, y pásame ese texto junto con lo que esperabas ver.

## Reglas que sigue

- Lee el portapapeles una sola vez por cada Ctrl+C (o atajo de analizar) que pulsas, y solo con el juego activo. Para saber que has copiado algo mira el contador de cambios del portapapeles de Windows, que no lee su contenido.
- Por defecto se analiza con el Ctrl+C del propio juego. Si eliges otra tecla (Ajustes > Lectura y atajos), solo funciona esa y cada pulsación envía al juego un único Ctrl+C. Si combina Ctrl o Alt con una letra, un número, una flecha o el espacio, el juego no recibe esa tecla: así Alt+D no mueve al personaje si juegas con WASD. Nunca lee su memoria.
- Chat: cada atajo o botón que pulsas envía una sola línea (un comando o un mensaje). Nada se envía solo. Para enviarla se pega desde el portapapeles, que después recupera el texto que tenía.
- `Client.txt`: con las tarjetas activadas se leen las líneas nuevas del registro del juego. Solo se muestran las ofertas de compra; el resto de la conversación se descarta y no se guarda nada.
- «Registrar el loot de cada mapa» está apagado por defecto. Con el atajo de captura lee la pantalla una vez por pulsación. «Al abrir el inventario» la mira sola cada poco mientras juegas: las [normas de GGG](https://www.pathofexile.com/developer/docs) piden una pulsación manual por lectura, así que esa opción queda bajo tu responsabilidad.
- Templo: el atajo de captura lee también el tablero de la consola del templo, una vez por pulsación, y abre el planificador con lo leído. No hay lectura automática.
- poe.ninja: User-Agent identificable y caché de 15 minutos, como pide su documentación.
- Trade: una búsqueda (2 peticiones) por item analizado o pulsación del botón (si repites el mismo item en 5 minutos, se reutiliza el resultado), respetando las cabeceras `X-Rate-Limit-*` y `Retry-After` de GGG.

## Limitaciones conocidas

- Solo cliente en inglés; las tarjetas de compraventa también necesitan que la oferta esté en inglés.
- Los mods que no se encuentran en el trade aparecen tachados y no se usan en la búsqueda.
