Versión de prueba de DoryaniLab: overlay de precios para Path of Exile 2 (Windows 10/11, juego en inglés; la app, en español o inglés).

**Instalar:** descarga `DoryaniLab_<versión>_x64-setup.exe` y ejecútalo. Desde la 0.2 la app se actualiza sola. Si Windows SmartScreen avisa (el programa no está firmado): «Más información» > «Ejecutar de todas formas».

**Usar:** PoE2 en ventana sin bordes; Ctrl+C (o tu atajo) sobre un item muestra su precio. Esc cierra el panel; se sale desde el icono de la bandeja.

Guía completa y lista de comprobaciones: [docs/instalacion.md](https://github.com/Vitorsinc/doryanilab/blob/main/docs/instalacion.md).

Novedades de la 0.14.0:
### Personaje
- Prueba piezas sin tocar tu build: «Equipar» recalcula con PoB2 y enseña la diferencia en las estadísticas.
- Carrito de mejoras: junta varias piezas y calcula el cambio de todas a la vez.
- Inventario propio para guardar piezas copiadas del juego y probarlas cuando quieras.
- Loadouts: cambia entre combinaciones de equipo, skills y árbol, y guárdalas con nombre.
- Avisos al probar una pieza: requisitos, Spirit, resistencias y huecos incompatibles.
- Las piezas de la Guía se buscan igual que en «Buscar mejora», con sus mods editables.

### Price Check
- Modo «Parecidos» para raros y mágicos: compara con items algo mejores y peores que el tuyo, y da un precio, un rango probable y la confianza.
- Buscador para añadir mods compatibles a la búsqueda, a incluir o a evitar, en la app y el overlay.
- Aviso cuando quedan pocas búsquedas del trade: en ese caso ya no se busca solo al copiar un item.
- Aviso si una pieza te hace perder el cap de una resistencia.
- Si el trade rechaza una búsqueda por compleja, se repite con tu POESESSID, si lo has guardado.
- Arreglado: ya se puede escribir en el buscador de mods y en el resto de campos del overlay.
- Arreglado: los precios del overlay ya no se salen de su columna y todas las monedas llevan su icono.

### Craft
- Forgemarks, en Recetas: compara normal, Greater y Perfect por probabilidad, intentos y coste medio.
- En las bases con variantes eliges cuál quieres, con la ficha de cada habilidad.
- Los materiales Greater y Perfect ya cuentan los mods que no llegan a su nivel mínimo, con su tier más alto.
- Arreglado: Recetas ya no sale vacía, y vuelven Instilling y Runeforging.

### Mapas
- Generador de regex para Waystones, Tablets, vendedores, stash y reliquias.
- Histórico por sesión: duración, mapas, muertes, loot y beneficio.

### Mercado
- Gráfica interactiva con precio y volumen, rango de fechas y media de 7 días.
- Pulso del mercado y filtros rápidos: subiendo, bajando, solo líquidos y con alerta.
- Las alertas de precio también avisan cuando sube.
- Mejores mods de cada tipo de Tablet, con su regex para copiar.
- Cambio de 24 horas y liquidez de POE 2 Economy, que también sirve de respaldo si poe.ninja no responde.

### Tu tienda
- Usa la tasación nueva y enseña las ofertas parecidas de otros vendedores.
- Lee tus anuncios con tu POESESSID, si lo has guardado: el trade puede pedir sesión para buscar por cuenta.

### Expedición
- El precio consultado de una gema se guarda una hora, aunque cierres la app.
- Arreglado: las gemas de nombre largo ya no salen con «?».

### Ajustes
- Nuevo método de captura opcional (WGC), que lee el juego sin el overlay y mejora con HDR.
- Se ve mejor si tu POESESSID está guardado o ha caducado.

### General
- Arreglado: el botón de cerrar ya no se sale en ventanas estrechas y Personaje se ve bien sin build.
- Arreglado: la app consume menos en reposo.

Novedades de la 0.13.0:
### Craft
- Menú simplificado a Planificador y Recetas, con árbol visual Blueprint y modo paso a paso.
- «Craftear uno igual» unificado dentro del Planificador y accesible también desde Guía.
- Selector de base siempre visible con iconos, propiedades base e implícitos, y buscador de mods en vivo.
- El menú de Craft solo muestra objetos crafteables y se retira el panel obsoleto «Cómo conseguir un mod».

### Mapas
- Perfiles guardados de mods a evitar, filtros por peligro/aviso, maldiciones y suelos separados, y aviso cuando la búsqueda del stash se divide en bloques.
- Histórico renovado con resumen de sesión (mapas medidos, tiempo, loot, neto/h y ritmo), filtro «Solo fiables (≥3)», borrado de mapas individuales y exportación a CSV.

### Templo
- Planificador actualizado con mejoras en las rutas Snake y Rush, mensajes de captura más claros y mejor soporte para recompensas del Arquitecto.

### Price Check
- Consultas favoritas para guardar y reutilizar búsquedas en el trade.
- Arreglado: cálculo de precios con divisas secundarias, mínimos con tolerancia y reintentos con poe.ninja.

### Inicio
- Buscador de Currency y únicos en Favoritos con iconos.
- Arreglado: el beneficio de la sesión ya no se descuadra al cambiar de divisa primaria.

### Ritual
- Arreglado: mejor detección de objetos multicelda sin marco y esquinas parciales.

### Ajustes
- Modo rendimiento: muestra abreviaturas (`ex`, `ch`, `div`) en lugar de iconos de divisa en la app y el overlay.

### General
- Menú de la bandeja renovado con iconos, acceso rápido al último item, «Más vistas», interruptores de lectura automática y aviso de actualización disponible.
- Identificador de la app actualizado a `com.doryanilab.app`, con copia automática de los datos anteriores al arrancar.

Novedades de la 0.12.3:
### Personaje
- Importa otro personaje (PoB2, poe.ninja, pobb.in o pastebin) o un archivo `.build` como guía para comparar equipo, skills y pasivas desde un único panel con dos pestañas (Mi personaje y Guía para comparar).
- En las tarjetas de Guía, pulsa cualquier mod o propiedad para tacharlo y excluirlo de la búsqueda en el trade.
- La subpestaña «Equipo y Upgrade» pasa a llamarse «Mi Equipo», con títulos más compactos y «Pierdes de lo equipado» cerrado por defecto en Guía.

### Templo
- Lectura automática opcional de la consola del templo (apagada por defecto en Ajustes > Lectura), incluyendo cartas de Xipocado y casillas resaltadas.
- Cabecera, submenús y diálogos adaptados al estilo del panel, con acceso directo a Guía rápida y Ajustes.

### Ritual
- Arreglado: las armaduras doradas de varias celdas ya no generan falsas esquinas interiores ni etiquetas sueltas.

### Expedición
- Arreglado: en libros con una sola combinación ya no salen «?» falsos fuera del borde por el tooltip abierto.

### Inicio
- Arreglado: el beneficio de la sesión ya no bajaba con cada refresco automático ni al volver a la ventana.

Novedades de la 0.12.2:
### Historial
- Los items que consultas en el trade (al abrir una oferta o al terminar una búsqueda en Price Check y en el overlay) quedan guardados con su precio.

### Ajustes
- Atajos: «Analizar item» admite Shift + tecla.

### Expedición
- Las etiquetas de precio del libro van en una sola fila, más grandes y con el decimal abreviado.

Novedades de la 0.12.1:
### Price Check
- Filtros de estado: «Modificable» (marcado por defecto en objetos limpios), «Fracturado» y «Único Vaal cultivado» / «No único Vaal cultivado».
- Chips «Doble corrupto» y «Santificado» en la cabecera del objeto.
- Empareja más mods con el trade: valores negativos (como la Deflexión de Atziri's Step) e inversiones del tipo «increased/reduced» o «more/less».

### Stash
- Pasa el ratón (o pulsa Ctrl+C) sobre un hueco en «?» de Currency para leer su tooltip y aprender qué es.
- Arreglado: los shards de currency ya no salen inflados por precios anómalos de poe.ninja.

### Personaje
- Cabecera compacta con avatar, nivel, ascendencia y datos de tu build.

### Ritual
- Arreglado: las armas finas 1×4 y los objetos de varias celdas con fondo rojo (como Screamcatcher) se reconocen bien.

### Ajustes
- Sistema > Diagnóstico: registro detallado, «Copiar informe» y «Abrir carpeta» para ayudar a resolver fallos.

Novedades de la 0.12.0:
### Personaje
- Menú nuevo con Stats en vivo a la izquierda, inventario real de PoE2 con sockets y runas, Skills, Árbol, Guía y Cálculo en un solo sitio.
- Vista Lista en Equipo con el aporte de DPS/EHP de cada pieza y aviso de cuál es tu pieza más floja.
- Optimizador automático sin guía que sugiere tus próximos nodos del árbol y mejores supports.
- En Skills verás tu Espíritu disponible y qué pasa si desactivas cada gema; en Árbol, el radio de tus joyas.
- Busca mejoras en el trade también para las joyas de tu árbol e importa builds desde enlaces de `pobb.in` y `pastebin.com`.

### Nameless Seer
- Lectura de precios en pantalla (`F8` o automática opcional) para el vendedor de Moment of Zen.

### Templo
- Actualizado con estrategia Propia y creador de distribución.

### Price Check
- Empareja mods que omiten «100% chance to …» en el texto del objeto.

### Expedición
- Arreglado: lectura del libro cuando tiene pocas filas y limpieza de caracteres sueltos del borde.

### Ritual
- Arreglado: los objetos grandes junto a armas marrones ya no parten su marco.

### Stash
- Arreglado: alineación de precios en la pestaña Essences y centrado de las etiquetas.

### General
- Arte oficial de PoE2 en tarjetas y gemas (Abyss, Vaal, Fractured, Runeforged) y colores por divisa en las lecturas de pantalla.

Novedades de la 0.11.3:
- Price Check: filtro por nivel de habilidad otorgada (`Grants Skill: Level …`) en cetros, bastones y varitas.
- Price Check: «Corrupto» con mayúscula y pulsable en la cabecera para filtrar solo objetos corruptos.
- Price Check: la ficha del ojo del trade adopta el estilo de tarjeta del item, centrada y con el detalle de mejora desplegable.
- Price Check: mods centrados simétricamente en el overlay y en la ventana principal, y nuevos iconos en el pie del overlay.
- Price Check: arreglado: las reliquias (`Relics`) emparejan sus mods contra el grupo `sanctum` del trade y ya no salen tachadas.
- Price Check: arreglado: en charms, reliquias, logbooks y otros objetos ya no salen descripciones de uso como si fueran mods, y `Twice Corrupted` marca el objeto como corrupto.
- Price Check: arreglado: los logbooks, trial coins e inscribed ultimatums mágicos filtran por su categoría en el trade.
- Price Check: arreglado: emparejamiento de mods con `+#` en mitad de frase (runas `Bonded`, etc.) y antónimos `slower`/`shorter`.
- Upgrade: arreglado: el propio objeto equipado ya no sale en «Comparar con» ni en la pestaña Upgrade.

Novedades de la 0.11.2:
- Expedición: en el libro de Runeshape Combinations, las gemas muestran una balanza para consultar su precio en el trade con un clic y recalcular la mejor fila.
- Expedición: las etiquetas de precio del libro ocupan el hueco hasta el borde derecho y siguen visibles aunque se abra el tooltip.
- Price Check: soporte completo para gemas (habilidad, espíritu, meta, soporte, sin tallar y lineage) con filtros de nivel, engarces y calidad.
- Nuevo icono de la aplicación y banner actualizado.
- Arreglado: en Ritual, los objetos grandes de varias celdas ya no se trocean en varios precios falsos y se pueden consultar desde cualquiera de sus celdas.
- Arreglado: en Price Check ya se pueden seleccionar y filtrar mods con valores negativos (como en Ventor's Gamble).
- Arreglado: los mods `{ Enhancement }` (como `Allocates …` en amuletos instilados) se muestran y consultan como `enchant`.
- Arreglado: en objetos sin compra inmediata en el trade (gemas sin tallar, divisas, omens…), la consulta pasa automáticamente a «Inmediata y en persona».
- Arreglado: los precios de las celdas del stash quedan mejor centrados verticalmente.

Novedades de la 0.11.1:
- Mapas: busca en los mods a evitar por su nombre o por el texto del juego, también en los ajustes del overlay.
- Mapas: «Desmarcar todos» quita de una vez todos los mods a evitar.
- Arreglado: la app no encontraba el registro del juego (Client.txt) si el juego o Steam estaban en otra unidad o carpeta.
- Arreglado: no salían las builds ni los filtros si la carpeta Documentos estaba en otra unidad.
- Arreglado: no se encontraba un Path of Building 2 portable o en otra carpeta. Si es portable, ábrelo una vez con DoryaniLab en marcha.
- Arreglado: al jugar con WASD, un atajo con una tecla de movimiento (Alt+D…) movía al personaje y no abría Price Check.
- Arreglado: en Price Check salían tachados mods que el trade sí tiene, como los usos y los cofres raros de las tablets.

Novedades de la 0.11.0:
- Mapas: copia un texto para el buscador del stash que ilumina los waystones con los mods que evitas.
- Mapas: pon lo que te cuestan el waystone y las tablets y verás el beneficio real de cada mapa.
- Mapas > Histórico: beneficio medio por mapa o por nivel en toda la liga.
- Price Check: los raros se buscan por totales (resistencias, defensa y DPS); en Ajustes puedes volver a mods sueltos.
- Price Check: los únicos se buscan por tus mejores rolls, también al tasar en Tu tienda.
- Price Check: «Base», junto a Rápido y Amplio, busca el item como base de crafteo; el item level mínimo se cambia en Ajustes.
- Price Check: un «?» explica cómo se calcula la estimación de mercado.
- Favoritos: aviso sobre el juego cuando uno llega a tu precio objetivo; se apaga en Ajustes.
- Mercado: el cambio de estos días se mide en la moneda del precio.
- Mercado: el buscador ya no mira el lore de los únicos.
- Cada mod sale en el color de su tipo (fractured, desecrated, crafted…) en toda la app.
- Las ayudas al pasar el ratón tienen el estilo de la app.
- Ajustes > Lectura automática: se explica mejor qué lee cada opción.
- Novedades dentro de la app: salen una vez al actualizar y quedan en Ajustes > Sistema.
- Enlace para apoyar el proyecto en Ko-fi, en el pie.
- Arreglado: Ritual mostraba los precios en divines hasta que copiabas un item.

Novedades de la 0.10.0:
- Patrimonio > Tu tienda, vista nueva: tus anuncios frente al precio del mercado, con el consejo de subir, bajar o dejar el precio.
- Tu tienda: los raros se tasan en el trade solo cuando pulsas el botón, uno a uno o los 10 más caros.
- Patrimonio: si tienes muchos anuncios, ahora se leen también los más caros.
- Arreglado: iconos enormes y huecos descolocados en Inicio y otras vistas desde la 0.9.0.

Novedades de la 0.9.1:
- Guía > Equipo: cada pieza se compara con la que llevas como en Upgrade: lo que sube, lo que baja y los mods que pierdes.
- Guía > Equipo: el DPS y el EHP son los de cambiar la pieza entera, con tus runas.

Novedades de la 0.9.0:
- Mercado, menú nuevo: precios de todo por categorías, con buscador, tooltips y gráfica desde el inicio de la liga.
- Mercado: favoritos y alertas de precio, compartidos con Inicio.
- Guía, menú nuevo: compara tu build con una del planificador del juego: árbol, skills y equipo.
- Guía: el DPS y el EHP que ganas o pierdes con cada cambio, y un botón para buscar cada pieza en el trade.
- PoB2: actualízalo desde la app, con copia para volver a la versión anterior.
- Ajustes > Builds > Cómo se calcula: elige la habilidad, el enemigo y las condiciones de cada build.
- Stash: un ojo junto al total oculta los precios de esa pestaña.
- Overlay: el precio va en su propio apartado, con su confianza.
- Overlay: los únicos ya no se buscan solos en el trade; pulsa «Buscar» si quieres ofertas.
- Craft: el botón solo sale en los items que se pueden craftear.
- Mapas: la sesión usa el nombre real de cada mapa y cuenta logbooks, castillos y otros que faltaban.
- Los botones que llevan al trade son iguales en toda la app.
- La ventana principal vuelve al monitor donde la dejaste.
- Los escaneos de Ritual, Well of Souls, Stash y loot por mapa dejan de estar en beta.

Novedades de la 0.8.2:
- Buscar mejora: pide o evita también totales (pseudo), como las resistencias, según la pieza.
- Buscar mejora: copia una oferta y compárala arriba con lo que llevas.
- Buscar mejora: la papelera quita de golpe todos los mods elegidos.
- Upgrade: un botón abre el item copiado en la web del trade.
- Trade: la app frena antes de llegar al límite de búsquedas de GGG, para evitar bloqueos.
- Ajustes > Builds: la build activa se elige pulsándola en la lista.
- Ajustes > Builds: qué significan el DPS, el EHP y los símbolos de mejora.
- Craft: bases, mods y recetas del parche 1.0.1.
- Templo: ruta Snake renovada; se puede desactivar en los ajustes del Templo.
- Los precios que tapa el tooltip del juego se ocultan también en Expedición, Ritual y Well of Souls.
- Los precios sobre el juego ya no llevan sombra.
- Arreglado: Craft no daba todos los materiales de escudos y quarterstaves con Path of Building 2 0.28.
- Arreglado: el stash no leía algunas cantidades cuando el dibujo del icono tocaba el número.
- Arreglado: el overlay saltaba al pasar el ratón por los ojos de las ofertas.

Novedades de la 0.8.1:
- Stash: las pestañas de Currency y Essence se leen con el diseño del parche 1.0.1.
- Stash: los huecos libres de Currency se reconocen por su icono; si uno no se reconoce, lo eliges en una lista con iconos.
- Stash: los precios que tapa el tooltip del juego se ocultan mientras está abierto.
- Mods de anillos y amuletos con los rangos y probabilidades del parche 1.0.1.
- Buscar mejora: un solo selector con Añadir y Evitar, y mínimo y máximo para cada mod.
- Buscar mejora: el + y el − de tu pieza añaden el mod directamente a la búsqueda.
- Upgrade: títulos «Item copiado» y «Pieza equipada», y aviso si son la misma pieza.
- Ajustes > Builds: añade tu personaje con el código de poe.ninja, y actualiza o borra las builds guardadas.
- Ajustes > Builds: carga un `.build` del planificador del juego con los items de tu build.
- Ajustes > Builds: «Mis builds» enseña también las de PoB2 y marca la activa.
- Ajustes > Sistema: pasos para encontrar tu POESESSID.
- Craft: el botón «Evitar» explica por qué está apagado.
- Los mismos símbolos de mejora y empeora en toda la app, y el nombre del item en el color de su rareza.
- Menú: Patrimonio enseña su valor total e Historial ya no lleva número.
- Arreglado: los precios sobre los huecos libres de Currency parpadeaban.
- Arreglado: las piezas de builds de poe.ninja salían con el rango del mod en vez de su valor.

Novedades de la 0.8.0:
- Templo: planificador del templo Vaal; F8 en el juego lee tu tablero y lo abre en la app (Beta).
- Tema nuevo «Doryani», que es el predeterminado; si ya elegiste otro, se conserva.
- Icono nuevo de la app, y los mismos símbolos en el menú y en las pestañas del overlay.
- Upgrade en una sola página: item copiado, pieza puesta y cambios lado a lado, con todos los huecos en una tabla.
- Buscar mejora: elige qué mods pedir y cuáles evitar, en una lista con los que puede llevar la pieza.
- Buscar mejora: usa las mismas divisas que Price Check.
- Price Check: el precio estimado cuenta una sola oferta por vendedor y aparta las sospechosamente baratas.
- La liga se elige también en la app, en Ajustes > General, y vale para el overlay.
- Craft: cabecera única con el item, y Afijos y Planificador en columnas.
- Mapas: aviso cuando el mapa está sin identificar y beneficio por hora igual que en Inicio.
- Patrimonio: gráfica con el valor de cada día, y columnas de unidad y total.
- Patrimonio: puedes corregir un nombre que pusiste a mano.
- Historial: items agrupados por día y filtros con su número.
- Ajustes: cinco pestañas más claras, con buscador, y pestaña «Lectura» en el overlay.
- La build de PoB2 cargada se ve en la barra superior.
- Aviso cuando hay una versión nueva de Path of Building 2.
- Precios sobre el stash, Ritual y Expedición con el icono de la divisa.
- Arreglado: el histórico de Patrimonio cambiaba de día a una hora equivocada.
- Arreglado: una lectura del stash podía guardarse en otra liga o cuenta si cambiabas a mitad.
- Arreglado: el número de Historial no salía en el menú.
- Arreglado: los mapas sin identificar salían como seguros.

Novedades de la 0.7.0:
- La app pasa a llamarse DoryaniLab. Al actualizar sustituye a On my Path y conserva tus ajustes, tu historial y el arranque con Windows. Si la tenías anclada a la barra de tareas, vuelve a anclarla.
- Price Check: ficha del item como la del overlay, con base, rareza, clase y niveles que se pulsan para filtrar.
- Ofertas del trade: el precio va junto al item, cada propiedad en su columna y lo que perderías, en un desplegable.
- Price Check: los mínimos de DPS y defensas se calculan a calidad 20.
- Price Check: filtro de Rune Sockets, y cada oferta enseña sus sockets vacíos y las runas puestas.
- Price Check: los únicos sin identificar se buscan por su base.
- Upgrade: al comparar un item se ve también lo que pierdes de lo equipado.
- Inicio: cabecera con tu ascendencia, sesión de hoy más clara y favoritos con precio objetivo opcional.
- Precios con el icono de la divisa en lugar de la sigla.
- Iconos nuevos en el menú, desplegables con un estilo común y tu fuente en toda la app.
- Al abrir la app se ve la ventana principal; al arrancar con Windows, se queda en la bandeja.
- El POESESSID solo se envía en las búsquedas de «Buscar mejora» que lo necesitan, y se avisa si ha caducado.
- Mercado ya no enseña precios de ejemplo mientras carga.
- Chat: avisa si un comando no se ha enviado y conserva las imágenes y archivos que tuvieras copiados.
- Arreglado: «Mostrar el último item» no abría el overlay.
- Arreglado: Ritual podía aprender un icono equivocado.

Novedades de la 0.6.0:
- La app también está en inglés: se elige en Ajustes > Idioma.
- Stash: F8 en una pestaña de currency o especial muestra el precio sobre cada hueco y la suma a Patrimonio.
- «Leer stash automáticamente» en Ajustes (desactivado por defecto).
- Mapas (Beta): loot de cada mapa comparando tu inventario antes y después; se activa en Mapas o en Ajustes.
- Craft: todas las esencias, aleaciones, líquidos, huesos de Abyss, Fracturing Orb, forja, catalizadores y flux.
- Ritual: menos «?»; los objetos dudosos muestran un rango de precio.
- Craft: probabilidades con los pesos que publica poe2db.
- Craft: instilling de amuletos y recetas de Runeforging, con su coste.
- Craft: guarda varios crafteos con nombre.
- Craft: compara el item del emulador, y el que copias, con lo que llevas puesto; con PoB2, también tu DPS y defensas.
- Price Check: compra al por mayor en el trade.
- Craft › Copiar un item: ⚒ en una oferta (o pegar un item) enseña por fases cómo craftear uno igual, el siguiente orbe y si sale mejor comprarlo.
- Craft: qué materiales del plan tienes en el stash y cuáles te faltan, con botón para comprarlos.
- Arreglado: algunos planes de Craft daban un coste más bajo del real y no elegían la mejor ruta.
- Well of Souls (Beta): tier de cada opción, con F8 o en automático.
- Chat: F5 para ir a tu escondite y atajos para otros comandos, en Ajustes > Chat.
- Tarjetas (Beta) para gestionar las compras y ventas por whisper.
- Pega el código de tu personaje de poe.ninja, o cualquier código de PoB2, para usarlo como build.
- Price Check: cuánto mejora tu build cada oferta del trade, y orden por mejora o por mejora según el precio (con PoB2).
- Price Check del overlay: caben más ofertas a la vez y la referencia de poe.ninja va debajo de «Buscar».
- Upgrade: «Buscar mejora» encuentra en el trade lo que más sube tu build en la pieza que elijas (con PoB2).
- «Buscar mejora» funciona sin iniciar sesión; con tu POESESSID (opcional, se guarda cifrado) usa los pesos exactos.
- Price Check en dos columnas, Upgrade con pestañas y botón para limpiar cada vista.
- Ofertas del trade: propiedades base, vista del objeto fija al pulsar el ojo y botón para abrir cada oferta (si ya se vendió, abre las parecidas).
- Conversor rápido con Chaos y botón para quitar el item activo.
- Ajustes: pestañas arriba, buscador y nueva sección «Lectura de pantalla».
- Las armas se comparan con las de su mismo set (también el tercero del Master at Arms); con «Comparar con» eliges otro.
- Un arma a dos manos se compara con las dos piezas que sustituye.
- Upgrade sin instalar PoB2: la app descarga su motor con un botón, en Ajustes > Path of Building 2.

Novedades de la 0.5.2:
- Ritual (Beta): valor de Omens, divisas y únicos sobre el altar, con F8 o en automático.
- Panel de Inicio rediseñado.
- Overlay: filtra por base, rareza, tipo, iLvl y nivel requerido desde la cabecera.
- Ajustes: lectura automática de Expedición y Ritual por separado, y selector de tema.
- PoB2: la comparación incluye también propiedades e implícitos.
- Arreglado: borde inferior recortado y doble borde en algunos temas.

Novedades de la 0.5.1:
- Expedición: las etiquetas se quitan al cerrar o cambiar de libro o de ventana.
- Expedición: «sin precio» si poe.ninja no lo tiene; «?» solo si no se pudo leer.
- Expedición: etiquetas en columna y del mismo tamaño.
- Arreglado: libros de gemas, de «Verisium Pile» o con una sola combinación no mostraban nada.
- Arreglado: Esc cierra el libro a la primera.
- Arreglado: la lectura automática se repite al cambiar de libro.

Novedades de la 0.5.0:
- Expedición: valor de cada premio del libro de runas, con F8 o en automático (los únicos son una estimación).
- Crafteo: hasta 3 «mods a evitar» y planes que se comparten con un código.
- Price check: «Margen de los mods» vuelve a aplicarse, ahora con 0 % por defecto.
- «Abrir en el trade» lleva todos los mods del objeto.
- Temas visuales para el overlay y la ventana principal.
- Arreglado: el planificador no encontraba ruta si el objeto ya tenía un mod a evitar.
- Arreglado: los mods aumentados por calidad muestran su valor real.

Novedades de la 0.4.1:
- Traps: comparación, trade y crafteo.
- Joyas en Craft y en el price check.
- Price check: botón «Base» para buscar solo la misma base.
- El trade busca «Compra inmediata» por defecto.
- Historial: filtros por resultado y detalle de cada item.
- Comparación sin PoB2: incluye propiedades e implícitos.
- Price check más compacto en la ventana principal.
- Mismos nombres en el overlay y en la app: Price Check, Upgrade y Craft.
- Precios pequeños en Exalted y más iconos.
- Ajustes del trade también en la app.
- Arreglado: comparación de mods repetidos.
- Arreglado: frascos, charms, reliquias y mapas mágicos se buscan en su categoría.
- Arreglado: algunos mods daban 0 ofertas.
- Arreglado: valor real de los mods aumentados por catalizadores.

Novedades de la 0.4.0:
- Diseño nuevo del overlay y de la ventana principal.
- Paleta de comandos (Ctrl+K) y conversor Divine ↔ Exalted.
- El overlay busca en el trade al analizar un item.
- Solo se marcan los 2–4 mods que más pesan.
- Filtros por sockets, calidad, DPS y defensas.
- Mínimos y máximos editables.
- Divisa del price check a elegir en Ajustes.
- PoB2: la comparación se actualiza sola al guardar la build.
- Arreglado: imágenes y marcos de rareza que faltaban.

Novedades de la 0.3.0:
- Planificador de crafteo: siguiente paso, ruta y coste medio.
- Emulador de crafteo: aplica orbes y omens uno a uno.
- Crafteo desde una base, sin copiar un item.
- «Comprarlo hecho»: compara con el precio del trade.
- Más omens en el planificador.
- Opción «Arrancar con Windows».
- Captura del juego con F8 (todavía no la lee).
- La bandeja abre la ventana y cada vista.
- Arreglado: las esencias ya no se ofrecen sobre bases normales.

Las probabilidades de crafteo son estimaciones: GGG no publica los pesos de los mods y se asume el mismo para todos.

Novedades de la 0.2.2:
- El overlay se queda abierto al mover el ratón; ⚲ lo cambia.
- Atajo para analizar configurable.
- Barra de la ventana integrada en la app.
- Desplegables del trade flotantes.
- Sin PoB2, tus piezas equipadas se guardan al copiarlas.
- Estado de PoB2, trade y versión en el pie de la ventana.
- Arreglado: el panel desaparecía antes de llegar con el ratón.
- Arreglado: Ctrl+C mientras te mueves con WASD.
- Arreglado: listas de ajustes que se leían mal.

Novedades de la 0.2.1:
- Marcos, fondo y retratos incluidos, sin necesidad de PoB2.
- Comparación básica sin PoB2 con «Lo llevo puesto».
- Mods de mapa a evitar: solo mods reales de PoE2.
- Actualizaciones desde la propia app.
- Arreglado: lectura de únicos corruptos.
- Arreglado: enlaces a poe.ninja.

---

Arte e iconos de Path of Exile 2 © Grinding Gear Games. DoryaniLab no está afiliado ni respaldado por Grinding Gear Games.
