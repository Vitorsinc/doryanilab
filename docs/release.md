Versión de prueba de On my Path: overlay de precios para Path of Exile 2 (Windows 10/11, cliente en inglés).

**Instalar:** descarga `OnMyPath_<versión>_x64-setup.exe` y ejecútalo. Desde la 0.2 la app se actualiza sola. Si Windows SmartScreen avisa (el programa no está firmado): «Más información» > «Ejecutar de todas formas».

**Usar:** PoE2 en ventana sin bordes; Ctrl+C (o tu atajo) sobre un item muestra su precio. Esc cierra el panel; se sale desde el icono de la bandeja.

Guía completa y lista de comprobaciones: [docs/instalacion.md](https://github.com/Vitorsinc/on-my-path/blob/main/docs/instalacion.md).

Novedades de la 0.5.3:
- Stash: F8 en una pestaña de currency o especial muestra el precio sobre cada hueco y la suma a Patrimonio.
- «Leer stash automáticamente» en Ajustes (desactivado por defecto).
- Ritual: menos «?»; los objetos dudosos muestran un rango de precio.

Novedades de la 0.5.2:
- Ritual (Beta): con el altar «FAVOURS» abierto, pulsa F8 o activa «Leer Ritual automáticamente» en Ajustes (desactivado por defecto) para ver el valor estimado de Omens, divisas y únicos sobre la cuadrícula, destacando el más valioso. Incluye motor nativo rápido, ajuste de cuadrícula para 1080p/1440p/4K y super-ultrawide, resolución al pasar el ratón sobre un «?» con aprendizaje local y actualización automática tras hacer reroll, comprar o aplazar.
- Rediseño del panel de Inicio: banda superior única con las métricas de sesión, último item y actividad a la izquierda, favoritos/alertas, mercado a 7 días con pestañas (Subidas, Bajadas y Divisas) y patrimonio en stash a la derecha, adaptado a los 6 temas visuales.
- Overlay: la base del objeto se filtra haciendo clic en el título, y la cabecera añade chips clicables de rareza, tipo de item, iLvl y nivel requerido. Corregidos el recorte del borde inferior y el doble borde en temas distintos de PoE2.
- Ajustes y PoB2: casillas independientes para lectura automática de Expedición y Ritual (Beta), selector desplegable de tema visual junto a la fuente y comparación de propiedades e implícitos de lo equipado también con PoB2.

Novedades de la 0.5.1:
- Expedición: las etiquetas desaparecen al cerrar el libro, cambiar de libro o pasar a otra ventana (antes, con F8, se quedaban 30 segundos). Mientras haya etiquetas, la app mira la zona del libro unas 5 veces por segundo para saberlo, sin guardar ni enviar nada.
- Arreglado: los libros con solo gemas («Skill», «Support») o «Verisium Pile» no mostraban nada.
- Un premio bien leído sin precio en poe.ninja sale como «sin precio»; el «?» queda para lo que no se ha podido leer.
- Arreglado: Esc cierra el libro a la primera con las etiquetas puestas.
- Arreglado: la lectura automática vuelve a leer al cambiar de libro o si algo oculta las etiquetas.
- Las etiquetas salen en columna y del mismo tamaño.
- Arreglado: los libros con una sola combinación no mostraban nada; ahora se leen con el atajo y en automático, aunque el título salga borroso.

Novedades de la 0.5.0:
- Expedición: con el libro «Runeshape Combinations» abierto, pulsa F8 (o tu atajo de captura) y el valor de cada premio aparece escrito junto a su línea, encima del juego. En Ajustes puedes activar «Leer el libro de runas automáticamente» (desactivado por defecto: mira la zona del libro cada segundo mientras juegas, sin enviar nada al juego). Funciona con cualquier resolución. Es nueva: los valores de los únicos son una estimación (mediana de poe.ninja por categoría).
- Planificador de crafteo: puedes marcar hasta 3 «mods a evitar» y el plan los tiene en cuenta; compartir un plan con un código («Compartir» en el planificador). Arreglado un fallo que daba «No hay ninguna ruta razonable» con objetos que ya llevan un mod a evitar.
- Price check: el ajuste «Margen de los mods» vuelve a aplicarse y ahora vale 0 % por defecto (el mínimo de cada mod es el valor exacto del objeto; si tenías el −10 % de antes, se cambia una vez a 0 %).
- «Abrir en el trade» abre la web con todos los mods del objeto: los marcados activados y el resto desactivados.
- Temas visuales para el overlay y la ventana principal, y los mods aumentados por calidad muestran su valor real.

Novedades de la 0.4.1:
- Traps: se reconocen como arma, se comparan con la que llevas puesta, se buscan en su categoría del trade y salen en Craft (datos de PoB2 0.27).
- Joyas en Craft: Ruby, Emerald, Sapphire, Diamond y las Time-Lost, con tiers, emulador y planificador y su límite de 2 prefijos y 2 sufijos. El price check también puntúa sus mods y marca los mejores.
- Iconos para frascos, charms, joyas, reliquias, fragmentos y wombgifts.
- Sin PoB2, la comparación con lo equipado marca también lo que sube y baja en las propiedades (DPS, crítico, defensas, nivel de la habilidad) y en los implícitos.
- Arreglado: con un mod repetido (p. ej. cast speed implícito y explícito) cada línea se compara con la suya, no con la suma.
- Arreglado: los frascos, charms, reliquias y mapas mágicos se buscan en su categoría (o en su tier), no en todo el trade.
- Arreglado: el price check daba 0 ofertas con algunos mods, como el crítico en armas o la velocidad de ataque en guantes. El trade repite esos textos con identificadores distintos y ahora se buscan todos.
- Arreglado: los mods aumentados por la calidad (anillos y amuletos con catalizadores) salen y se buscan con su valor real, el que ves en el juego.
- Price Check: pulsa «Base» para buscar solo la misma base que tu item (p. ej. Breach Ring) en vez de cualquiera de su clase.
- El trade busca «Compra inmediata» por defecto, que suele tener más ofertas. Si usabas «En persona», se cambia una vez al actualizar; puedes volver a elegirlo cuando quieras.
- El historial guarda si cada item era mejora, mixto, igual o peor, con filtros, y al pulsar uno se abre su detalle.
- Price Check más compacto en la ventana principal, con las ofertas a la derecha.
- Mismos nombres en el overlay y en la app: Price Check, Upgrade y Craft.
- Los precios pequeños salen en Exalted, y hay iconos para waystones y tablets.
- Los ajustes del trade del overlay también están en la app.

Novedades de la 0.4.0:
- Diseño nuevo del overlay y de la ventana principal: pestañas Trade, Upgrade y Mapa en el overlay, menú lateral plegable, paleta de comandos con Ctrl+K y conversor rápido Divine ↔ Exalted.
- El overlay busca en el trade solo al analizar un item (los mapas siguen a mano).
- Solo se marcan los mods que más pesan, entre 2 y 4: cada uno tiene una puntuación según lo buscado que suele ser y lo buena que es la tirada. Los pesos son una estimación propia.
- Filtra por sockets, calidad, DPS y defensas pulsando en su propia línea.
- Mínimos y máximos editables: escribe el número o usa la rueda del ratón, las flechas o ▲▼.
- «Divisa del price check» en Ajustes: con qué divisa se busca y se muestran los precios. El precio del trade sale en la moneda más usada por los vendedores, con su equivalencia.
- Path of Building 2: si guardas la build, la comparación se actualiza sola en un par de minutos, y hay un botón para releer los datos al momento.
- Arreglado: imágenes que faltaban en «Mayores subidas» y marcos de rareza que a veces no aparecían.

Novedades de la 0.3.0:
- Planificador de crafteo: elige los mods que quieres y te da el siguiente paso, la ruta, el coste medio y la currency que se gasta, con precios en Chaos, Exalted o Divine. El siguiente paso sale también en el overlay y en Inicio.
- Elige una base en Crafteo sin copiar un item: las bases, mods y esencias van incluidos en la app. Botón «Limpiar» para empezar de cero.
- «Comprarlo hecho»: una búsqueda en el trade para comparar con lo que cuesta craftearlo.
- Emulador de crafteo: aplica orbes y omens uno a uno sobre una base y mira qué sale y cuánto llevas gastado.
- Más omens en el planificador: Alchemy, Coronation, Greater Annulment y Abyssal Echoes.
- «Arrancar con Windows» en Ajustes (desactivado por defecto).
- Captura de la ventana del juego con F8 (todavía no lee la captura).
- Bandeja: un clic abre la ventana principal y el menú lleva directo a cada vista.
- Arreglado: las esencias ya no se ofrecen sobre bases normales.

Las probabilidades de crafteo son estimaciones: GGG no publica los pesos de los mods y se asume el mismo para todos.

Novedades de la 0.2.2:
- El overlay se queda abierto al mover el ratón: sale fijado por defecto y se cierra con Esc o ✕. Con el botón ⚲ puedes volver a que se oculte solo.
- Arreglado: sin fijar, el panel desaparecía antes de poder llegar a él con el ratón.
- Atajo para analizar a tu gusto: Ctrl+C por defecto, o la tecla que elijas en Ajustes > Atajos de teclado (la app envía entonces un Ctrl+C al juego por pulsación).
- La barra de la ventana está integrada en la app.
- Desplegables del trade flotantes, justo bajo su casilla y con los iconos de las divisas: ya no cambian el alto del overlay.
- Sin PoB2, la pieza que copias desde tus huecos de equipo se guarda sola para comparar; si falta, el overlay lo avisa.
- Ctrl+C funciona también mientras te mueves con WASD, y las listas de los ajustes del overlay se leen bien.
- El estado de PoB2, el trade y la versión se ven ahora en el pie de la ventana principal, en todas las pantallas.

Novedades de la 0.2.1:
- Marcos de rareza, fondo y retratos de clase incluidos en la app: ya no hace falta Path of Building 2 para verlos.
- Comparación básica sin PoB2: marca una pieza con «Lo llevo puesto» y los objetos que copies se comparan mod a mod con ella.
- Mods de mapa a evitar: lista rehecha solo con mods reales de Path of Exile 2.
- Actualizaciones: versión en el pie, comprobación cada media hora y desde Ajustes, y aviso para descargar e instalar sin salir de la app.
- Únicos corruptos: se leen bien los mods con valor fijo y el texto de ambientación ya no cuenta como mod.
- Enlaces a poe.ninja corregidos para omens, emociones líquidas, catalizadores, huesos de Abyss y reliquias.

Incluye:
- Overlay de precios: currency, fragmentos, runas, esencias, gemas y únicos con poe.ninja; raros con búsqueda en el trade oficial por mods, precio estimado y confianza.
- ¿Me mejora?: compara el item con lo equipado usando Path of Building 2 (DPS, vida, defensas), con las diferencias de cada mod al estilo de Diablo IV y los mods que perderías.
- Crafteo: tiers estimados, probabilidades y planificador de ruta.
- Ventana principal: inicio con tu personaje y retrato de clase, sesión y mapas leídos de Client.txt, beneficio con Patrimonio, subidas y bajadas de poe.ninja, favoritos con precio objetivo y avisos.
- Mapas: chequeo de waystones y tablets con los mods que quieres evitar.
- Atajos configurables, fuentes a elegir (Exo 2 por defecto) y la ventana principal recuerda en qué pantalla estaba.
- Actualizaciones internas: la app avisa de las versiones nuevas y se instalan con un clic.

Aún no: cliente del juego en otros idiomas.

Arte e iconos de Path of Exile 2 © Grinding Gear Games. On my Path no está afiliado ni respaldado por Grinding Gear Games.
