<div align="center">

<img src="docs/imagenes/banner.jpg" alt="DoryaniLab — Overlay y panel para Path of Exile 2" width="100%" />

<br />
<br />

**Español** · [English](README.en.md)

<br />

<a href="https://github.com/Vitorsinc/doryanilab/releases/latest">
  <img src="https://img.shields.io/github/v/release/Vitorsinc/doryanilab?include_prereleases&style=flat-square&label=Release&color=AF8A4B&labelColor=1A120B" alt="Última release" />
</a>
<a href="https://github.com/Vitorsinc/doryanilab/actions/workflows/windows.yml">
  <img src="https://img.shields.io/github/actions/workflow/status/Vitorsinc/doryanilab/windows.yml?style=flat-square&label=Build%20Windows&labelColor=1A120B" alt="Estado de compilación en Windows" />
</a>
<img src="https://img.shields.io/badge/Plataforma-Windows%2010%2F11-6E5532?style=flat-square&labelColor=1A120B" alt="Windows 10/11" />
<img src="https://img.shields.io/badge/Stack-Tauri%202%20%C2%B7%20Rust%20%C2%B7%20TypeScript-6E5532?style=flat-square&labelColor=1A120B" alt="Tauri 2, Rust y TypeScript" />
<a href="LICENSE">
  <img src="https://img.shields.io/badge/Licencia-GPL--3.0-AF8A4B?style=flat-square&labelColor=1A120B" alt="Licencia GPL-3.0" />
</a>
<a href="https://ko-fi.com/vitorsinc">
  <img src="https://img.shields.io/badge/Ko--fi-vitorsinc-AF8A4B?style=flat-square&logo=kofi&logoColor=white&labelColor=1A120B" alt="Apoyar en Ko-fi" />
</a>

<br />
<br />

**Herramienta de escritorio todo-en-uno para _Path of Exile 2_ (Windows 10/11).**
<br />
Combina un **overlay rápido sobre el juego** con un **panel completo para segundo monitor**: tasación al instante, ficha completa de tu **Personaje** con _Path of Building 2_ y optimizador automático, tu build comparada con una guía, precios del mercado, planificador de crafteo, chequeo de Waystones, planificador del templo Vaal, seguimiento de sesión y valor del stash. En español e inglés.

<br />

[Qué lo hace diferente](#qué-hace-diferente-a-doryanilab) ·
[Características](#características-principales) ·
[Capturas](#capturas-de-la-interfaz) ·
[Instalación](#instalación-rápida) ·
[Cómo se usa](#cómo-se-usa) ·
[Reglas de GGG](#reglas-de-ggg-y-privacidad) ·
[Desarrollo](#arquitectura-y-desarrollo)

</div>

---

## ¿Qué es DoryaniLab?

Al jugar a _Path of Exile 2_, valorar objetos raros, saber si una pieza mejora de verdad tu build, decidir si merece la pena craftearla o revisar los mods peligrosos de un Waystone suele obligar a saltar entre varias aplicaciones y pestañas del navegador.

**DoryaniLab** reúne todo ese flujo en una sola aplicación nativa, ligera y 100 % local, diseñada con una estética sobria fiel al propio juego y cumpliendo de forma estricta la política de herramientas de terceros de Grinding Gear Games:

- **Sin robarte el foco ni tapar el combate:** el overlay aparece en el lado opuesto al cursor al pulsar `Ctrl+C` sobre un objeto y se cierra con `Esc`; si lo prefieres, también puede ocultarse solo al apartar el ratón.
- **Dos vistas sincronizadas:** el overlay compacto encima del juego y una ventana principal para tu segundo monitor (o para consultar entre mapas) que recuerda su posición, tamaño y pantalla.
- **Todo en local y sin telemetría:** tus datos, historial, favoritos y ajustes permanecen en tu PC.

---

## ¿Qué hace diferente a DoryaniLab?

Muchas herramientas de _Path of Exile 2_ se centran solo en consultar precios o en una mecánica concreta. **DoryaniLab** conecta el mercado, el crafteo, tu build real y la pantalla del juego en un mismo flujo:

- **PoB2 integrado en cada objeto, cada oferta y tu ficha de Personaje:** al pulsar `Ctrl+C` sobre un item (sin abrir _Path of Building 2_), calcula al instante el cambio real de **DPS, EHP, vida, defensas y resistencias** en cada hueco compatible. **Evalúa cada listado del trade contra tu build** para ordenar por mejora real o por mejora por precio, incluye **«Buscar mejora»** (también para joyas del árbol) dentro de tu presupuesto, y ofrece un menú completo de **Personaje** con Stats en vivo, inventario real de PoE2 con sockets/runas, Skills, Árbol y **Optimizador automático** que sugiere tus próximos nodos (1–3 puntos) y mejores supports sin necesidad de guía.
- **Tu build comparada con una guía, con impacto real:** carga una guía del planificador del juego (o importa enlaces de `pobb.in` y `pastebin.com`) y te dice exactamente **qué cambiar primero** —soportes, pasivas y piezas— calculando cuánto DPS y EHP te aporta cada cambio, con el árbol de pasivas dibujado con el arte del juego y búsqueda directa en el trade.
- **Planificador de crafteo que decide si comprar o craftear:** no se limita a mostrar tiers y pesos; calcula la ruta más barata para llegar a tus mods, te dice si sale mejor comprarlo hecho, **te enseña por fases cómo craftear un item igual al de una oferta del trade**, incluye emulador (orbes, esencias, omens y huesos de Abyss) y cruza la receta con los materiales que ya tienes en tu stash.
- **Lectura en pantalla de múltiples mecánicas con una sola tecla (`F8`):** muestra precios directamente sobre el juego en **Expedición** (incluyendo combinaciones de runas y valor de gemas), **Ritual**, **Nameless Seer** (Moment of Zen), **pestañas del stash** y tiers en el **Well of Souls**, además de leer tu tablero del **Templo Vaal** para proponer salas.
- **Revisor de «Tu tienda» y beneficio real por mapa:** analiza tus propios anuncios públicos frente al mercado para aconsejarte si subir, bajar o mantener cada precio, y calcula tu beneficio neto por mapa descontando el coste de entrada.
- **Overlay + panel para segundo monitor, 100 % nativo y libre:** construido en **Tauri 2 + Rust** (ligero, sin Overwolf, sin anuncios, sin cuentas ni funciones de pago), en **español e inglés**, con dos vistas sincronizadas que funcionan sin robar el foco al juego.

---

## Características principales

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Price Check</h3>
      <ul>
        <li><strong>Precios al instante (poe.ninja):</strong> currency, fragmentos, runas, esencias, omens, núcleos de alma, gemas y únicos con todas sus variantes, y la tendencia de 7 días.</li>
        <li><strong>Raros, mágicos y bases (trade oficial):</strong> filtros con <code>mín – máx</code>, tier de cada mod, mods derivados (<em>pseudo</em>), DPS y defensas a calidad 20 y Rune Sockets.</li>
        <li><strong>Lo que vale de verdad:</strong> los raros se buscan por totales (resistencias, defensa, DPS) o por mods sueltos, los únicos por tus mejores rolls, y «Base» busca el item como base de crafteo.</li>
        <li><strong>Precio estimado fiable:</strong> con su nivel de confianza, una sola oferta por vendedor y sin las sospechosamente baratas.</li>
        <li><strong>Ofertas comparadas:</strong> cada una mod a mod con tu item y, con una build elegida, cuánto cambia tu DPS y tu EHP. Se ordenan por precio, mejora o mejora por precio.</li>
        <li><strong>Compra al por mayor:</strong> busca currency y materiales en el trade desde la app.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Personaje y Upgrade (Path of Building 2)</h3>
      <ul>
        <li><strong>Ficha completa de Personaje, sin abrir PoB2:</strong> columna fija de <strong>Stats en vivo</strong> (con favoritos, desglose, requisitos y reservas), inventario real de PoE2 con sockets/runas o vista Lista con <code>% DPS / % EHP</code> y detección de <strong>«Pieza más floja»</strong>.</li>
        <li><strong>Skills y Árbol interactivo:</strong> Espíritu disponible/total, impacto <strong>«Si la desactivas»</strong> en el tooltip de cada gema con el arte del juego, y árbol de pasivas con anillos de radio de joyas.</li>
        <li><strong>Optimizador automático sin guía:</strong> calcula tus próximos nodos del árbol (1–3 puntos) y supports alternativos según prioridad (<em>Equilibrado / Daño / Supervivencia</em>).</li>
        <li><strong>Upgrade y Buscar mejora:</strong> deltas en vivo en la columna de Stats al copiar un item y búsqueda en el trade (incluidas joyas del árbol) para encontrar la mayor mejora dentro de tu presupuesto.</li>
        <li><strong>Importación y Cálculo en vivo:</strong> carga builds de PoB2, enlaces de <code>pobb.in</code> / <code>pastebin.com</code>, códigos de poe.ninja o <code>.build</code>, conservando tus condiciones de Cálculo si quieres.</li>
        <li><strong>PoB2 opcional:</strong> si no lo tienes, descarga su motor con un botón; si lo tienes, actualízalo desde la app.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Guía (integrada en Personaje)</h3>
      <ul>
        <li><strong>Tu build frente a una guía:</strong> elige una del planificador del juego desde la cabecera de Personaje y mira qué te falta y qué te sobra en equipo, skills y árbol.</li>
        <li><strong>Qué hacer ahora:</strong> los supports, pasivas y piezas más importantes, con el DPS y el EHP que cambia cada uno.</li>
        <li><strong>Árbol de pasivas:</strong> dibujado con el arte del juego y marcos oficiales, con las diferencias marcadas y salto directo desde la lista.</li>
        <li><strong>Equipo:</strong> qué mods de la guía cumple cada pieza, insignias en el inventario y botón para buscarla en el trade.</li>
        <li><strong>Tooltips:</strong> los de gemas, supports, items y pasivas con el arte oficial, sin salir de la app.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Craft</h3>
      <ul>
        <li><strong>Afijos:</strong> prefijos, sufijos, huecos libres, tiers alcanzables y qué métodos dan el mod que buscas, con probabilidad y coste.</li>
        <li><strong>Planificador:</strong> elige los mods que quieres y calcula la ruta más barata, el siguiente paso y si sale mejor comprarlo hecho.</li>
        <li><strong>Copiar un item:</strong> enseña por fases cómo craftear uno igual que el de una oferta.</li>
        <li><strong>Emulador:</strong> prueba orbes, esencias, omens y huesos de Abyss sin gastar nada.</li>
        <li><strong>Instilling y Runeforging:</strong> recetas con su coste.</li>
        <li><strong>Tus materiales:</strong> indica cuáles del plan tienes en el stash y cuáles te faltan.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Mercado</h3>
      <ul>
        <li><strong>Precios por categorías:</strong> currency, runas, esencias, omens, gemas y únicos, con su cambio y su volumen.</li>
        <li><strong>Gráfica:</strong> desde el inicio de la liga en currency y materiales; de 7 días en únicos.</li>
        <li><strong>Búsqueda por efecto:</strong> escribe un mod y salen los items que lo tienen, con su tooltip.</li>
        <li><strong>Favoritos y alertas:</strong> precio objetivo con aviso en la app y sobre el juego, también en Inicio, junto a las mayores subidas y bajadas.</li>
        <li><strong>Botón Trade:</strong> abre la web del trade con el item ya puesto.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Patrimonio</h3>
      <ul>
        <li><strong>Lectura del stash:</strong> <code>F8</code> en una pestaña de currency o especial pone el precio sobre cada hueco y la suma a tu patrimonio. El ojo junto al total oculta esos precios.</li>
        <li><strong>Pestañas públicas:</strong> también se valoran desde el trade oficial.</li>
        <li><strong>Tu tienda:</strong> compara tus anuncios con el mercado y aconseja subir, bajar o dejar cada precio.</li>
        <li><strong>Evolución:</strong> gráfica con el valor de cada día de la liga.</li>
        <li><strong>Historial:</strong> todo lo que has analizado, agrupado por días.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Mapas y Templo</h3>
      <ul>
        <li><strong>Chequeo de Waystones y Tablets:</strong> al copiarlos, avisa de los mods peligrosos que tú elijas: <strong>Evitar / Precaución / OK</strong>. También te da un texto para el buscador del stash que ilumina los que los llevan.</li>
        <li><strong>Sesión:</strong> mapas por hora, tiempo por mapa, muertes y beneficio, a partir de <code>Client.txt</code>.</li>
        <li><strong>Loot de cada mapa:</strong> compara tu inventario antes y después. Desactivado por defecto.</li>
        <li><strong>Beneficio real:</strong> resta lo que te cuesta cada mapa y compara mapas y niveles en el histórico.</li>
        <li><strong>Templo Vaal:</strong> <code>F8</code> lee tu tablero en el juego y el planificador propone qué salas colocar (incluida estrategia Propia y creador de distribución).</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Sobre el juego</h3>
      <ul>
        <li><strong>Precios en Expedición, Ritual y Nameless Seer:</strong> valor de cada recompensa sobre el juego, con colores según divisa.</li>
        <li><strong>Well of Souls:</strong> el tier de cada opción.</li>
        <li><strong>Chat:</strong> <code>F5</code> te lleva a tu escondite; añade atajos para otros comandos.</li>
        <li><strong>Tarjetas de compraventa (Beta):</strong> invita, comercia y responde a los whispers con un botón.</li>
        <li><strong>A tu gusto:</strong> atajos editables, temas, tipografías y opacidad del overlay.</li>
        <li><strong>Actualizaciones firmadas:</strong> la app avisa y se actualiza con un clic.</li>
      </ul>
    </td>
  </tr>
</table>

---

## Capturas de la interfaz

### Overlay sobre el juego

Se abre junto al objeto al pulsar `Ctrl+C`, sin quitarle el foco al juego:

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/overlay-precio.png" alt="Overlay de Price Check con un anillo raro" width="100%" />
      <br />
      <sub><strong>Price Check:</strong> mods con su tier y la diferencia con lo que llevas, filtros y ofertas del trade con lo que cambian tu build.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/overlay-mapa.png" alt="Overlay con el chequeo de un Waystone" width="100%" />
      <br />
      <sub><strong>Mapa:</strong> veredicto, cifras del Waystone y mods según su riesgo.</sub>
    </td>
  </tr>
</table>

### Lecturas sobre el juego (`F8`)

Muestra el valor de cada recompensa directamente encima de la interfaz del juego con una pulsación:

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-stash.jpg" alt="Lectura de precios sobre una pestaña de Currency del stash" width="100%" />
      <br />
      <sub><strong>Stash:</strong> precio sobre cada hueco de la pestaña y total en Divines (con botón de ojo para ocultarlos).</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-ritual.jpg" alt="Lectura de precios sobre el altar de Ritual" width="100%" />
      <br />
      <sub><strong>Ritual:</strong> precio estimado sobre cada recompensa del altar, destacando en verde las más valiosas.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-expedicion.jpg" alt="Lectura de precios en Runeshape Combinations de Expedición" width="100%" />
      <br />
      <sub><strong>Expedición:</strong> valor de cada combinación de runas alineado junto a la recompensa.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-pozo.jpg" alt="Lectura de tiers en el Well of Souls" width="100%" />
      <br />
      <sub><strong>Well of Souls:</strong> tier exacto junto a cada opción para elegir al instante.</sub>
    </td>
  </tr>
</table>

### Ventana principal

<div align="center">
  <img src="docs/imagenes/es/panel-inicio.png" alt="Vista Inicio de DoryaniLab" width="100%" />
  <sub><strong>Inicio:</strong> personaje, sesión, último item analizado, favoritos y mercado.</sub>
</div>

<br />

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-personaje.png" alt="Vista Personaje: Equipo y Upgrade" width="100%" />
      <br />
      <sub><strong>Personaje · Equipo y Upgrade:</strong> Stats en vivo, inventario real de PoE2 con sockets y runas, joyas del árbol y «Buscar mejora» al lado.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-optimizador.png" alt="Vista Personaje: Optimizador automático" width="100%" />
      <br />
      <sub><strong>Personaje · Optimizador:</strong> calcula con PoB2 tus próximos nodos del árbol (1–3 puntos) y mejores supports sin necesidad de guía.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-skills.png" alt="Vista Personaje: Skills" width="100%" />
      <br />
      <sub><strong>Personaje · Skills:</strong> gemas activas y supports por color de atributo, DPS por habilidad y Espíritu disponible/reservado.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-guia.png" alt="Vista Guía" width="100%" />
      <br />
      <sub><strong>Guía:</strong> qué cambiar primero, con el DPS y el EHP de cada cambio, y el árbol comparado.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-precio.png" alt="Vista Price Check" width="100%" />
      <br />
      <sub><strong>Price Check:</strong> estimación, filtros y ofertas comparadas con tu item y tu build.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-crafteo.png" alt="Vista Craft" width="100%" />
      <br />
      <sub><strong>Craft:</strong> mods actuales con su tier y métodos para conseguir otro.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-mercado.png" alt="Vista Mercado" width="100%" />
      <br />
      <sub><strong>Mercado:</strong> precios por categorías, gráfica desde el inicio de la liga, tooltip y alerta de precio.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-stash.png" alt="Vista Patrimonio" width="100%" />
      <br />
      <sub><strong>Patrimonio:</strong> valor total, evolución y desglose por pestaña.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-templo.png" alt="Vista Templo" width="100%" />
      <br />
      <sub><strong>Templo:</strong> copia tu tablero, o léelo con <code>F8</code>, con estrategia Propia y creador de distribución.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-mapas.png" alt="Vista Mapas" width="100%" />
      <br />
      <sub><strong>Mapas:</strong> último mapa copiado y mods a evitar.</sub>
    </td>
  </tr>
</table>

> _Capturas de la interfaz con una build y ofertas de ejemplo (actualizadas a la 0.12.0)._

---

## Instalación rápida

### Requisitos previos

- **Sistema operativo:** Windows 10 u 11 (64 bits).
- **Configuración de Path of Exile 2:**
  - **Modo de pantalla:** _Ventana sin bordes_ (_Windowed Fullscreen_). En pantalla completa exclusiva Windows no permite dibujar overlays encima.
  - **Idioma del cliente:** **Inglés** _(necesario para interpretar el texto copiado y consultar poe.ninja y el trade oficial)_.
- **Opcional:** [Path of Building Community (PoE2)](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) para activar **Upgrade** y «Buscar mejora»: el que tengas instalado o, si no, su motor descargado con un botón (unos 40 MB) en **Ajustes > Builds**. Desde ahí también se actualiza. Sin PoB2, la app compara los mods con lo que marques como equipado.

### Descargar e instalar (recomendado)

1. Descarga el último instalador `DoryaniLab_<versión>_x64-setup.exe` desde [**GitHub Releases**](https://github.com/Vitorsinc/doryanilab/releases/latest).
2. Ejecútalo. Se instala únicamente para tu usuario (sin permisos de administrador).
3. Si aparece el aviso de Windows SmartScreen porque el ejecutable aún no cuenta con certificado comercial: pulsa **Más información → Ejecutar de todas formas**.
4. A partir de la **v0.2**, la aplicación comprueba actualizaciones firmadas automáticamente y permite instalarlas con un clic.

Para compilaciones de prueba desde Actions o instrucciones detalladas de solución de problemas, consulta la guía completa en [**docs/instalacion.md**](docs/instalacion.md).

---

## Cómo se usa

Al abrir **DoryaniLab** se ve la ventana principal. Al cerrarla, la aplicación sigue en segundo plano con un icono de la máscara de Doryani en la **bandeja del sistema** (junto al reloj), que vuelve a abrirla al pulsarlo; con el botón derecho puedes reabrir el último item, ir directo a Precio, Crafteo, Stash, Mapas o Ajustes, o salir. Si quieres que arranque sola al encender el PC, activa **Ajustes > Sistema > Arrancar con Windows**: así arranca sin ventana, solo con el icono de la bandeja.

### Controles y atajos por defecto

| Acción | Atajo | Notas |
| --- | --- | --- |
| Analizar item / Waystone | `Ctrl + C` | Con el ratón sobre el objeto en PoE2 |
| Analizar con tiers y prefijos/sufijos exactos | `Ctrl + Alt + C` | Copia avanzada del juego |
| Leer la pantalla: stash, templo, Ritual, Expedición… | `F8` | Una lectura por pulsación |
| Ir a tu escondite | `F5` | Envía `/hideout`; se cambia en Ajustes > Chat |
| Cerrar el overlay | `Esc` o botón `✕` | Personalizable en Ajustes |
| Fijar / soltar el overlay | Botón `⚲` | Fijado por defecto; suelto, se oculta al apartar el ratón |
| Ajustar opacidad del fondo | `Ctrl + rueda` | Sobre el overlay o desde Ajustes |
| Abrir ventana principal | Botón `▣` o bandeja | También configurable con atajo global |

### De dónde salen los datos

| Tipo de dato | Fuente | Cuándo se consulta |
| --- | --- | --- |
| Divisas, fragmentos, runas, esencias, omens, gemas y únicos | **poe.ninja** (PoE2) | Al copiar, en Mercado y cada hora con la ventana abierta (caché local de 15 min) |
| Gráfica de Mercado desde el inicio de la liga | **poe2scout** | Al abrir un item en Mercado (caché local de 3 h) |
| Raros, mágicos y bases | **Trade oficial de GGG** (`/api/trade2`) | Una búsqueda al analizar el item (los mapas, a mano) y cada vez que pulsas **Buscar** |
| Comparación con tu build (Upgrade) | **Path of Building 2** local | En segundo plano en tu PC (red solo para descargar su motor o actualizar tu PoB2, del repositorio oficial en GitHub, con aviso de versión nueva una vez al día) |
| Guías con las que comparar tu build | Planificador de builds del juego (`Documentos\My Games\Path of Exile 2\BuildPlanner`) | Al abrir Guía; solo lectura |
| Bases, mods y recetas de Craft | Datos incluidos en la app, de **PoB2** y **poe2db** | Sin conexión |
| Zona actual y registro de sesión / mapas | `logs/Client.txt` local | Solo lectura local del final del archivo |
| Pestañas del stash, templo, Ritual y Expedición | Lectura de la pantalla en tu PC | Al pulsar `F8`, o sola si activas la lectura automática |
| Valor del stash (pestañas públicas) | **Trade oficial de GGG** | Solo al pulsar **Actualizar** manualmente |
| Precio de tus raros en «Tu tienda» | **Trade oficial de GGG** | Una búsqueda por item, solo al pulsar **Tasar** |

---

## Reglas de GGG y privacidad

DoryaniLab está diseñado desde la primera línea de código para cumplir estrictamente las normas de Grinding Gear Games:

- **Una acción manual = una lectura:** solo lee el portapapeles cuando tú pulsas `Ctrl+C` o tu atajo de analizar (con el juego activo). Nunca hace polling continuo del contenido del portapapeles.
- **Lectura de pantalla:** por defecto, una por cada pulsación de `F8`. Las lecturas automáticas vienen desactivadas; las normas de GGG piden una acción manual por lectura, así que activarlas queda bajo tu responsabilidad.
- **Sin automatización en el juego:** ni macros ni clics. Por defecto se analiza con el `Ctrl+C` del propio juego; si eliges otra tecla, cada pulsación envía al juego un único `Ctrl+C`, igual que otras herramientas de precios. En el chat, cada atajo o botón que pulsas envía una sola línea. Nada se envía solo.
- **Sin intrusión:** no lee la memoria del proceso del juego ni modifica ninguno de sus archivos.
- **Respeto a las APIs:** cumple de forma estricta las cabeceras `X-Rate-Limit-*` y `Retry-After` del trade oficial, usa caché local de 15 minutos en poe.ninja y de 3 horas en poe2scout, y envía un `User-Agent` identificable.
- **Privacidad total:** sin cuentas propias, sin analíticas y sin telemetría.

> **Aviso legal:** _DoryaniLab es un proyecto independiente de código abierto y no está afiliado, respaldado ni patrocinado por Grinding Gear Games de ninguna manera. Path of Exile y sus activos son marcas registradas de Grinding Gear Games._

---

## Arquitectura y desarrollo

La aplicación está construida con **Tauri 2** combinando un núcleo nativo ligero en **Rust** con lógica de juego e interfaz modular en **TypeScript**.

### Estructura del repositorio

```text
doryanilab/
├── app/
│   ├── src-tauri/src/        # Núcleo Rust: overlay, portapapeles, atajos, red con caché/límites, PoB2, Client.txt, updater
│   ├── src/                  # Lógica de PoE2 (parser, trade, PoB2, crafteo, mapas, stash) e interfaz del overlay
│   ├── src/principal/        # Vistas y estado de la ventana principal (segundo monitor)
│   ├── public/templo/        # Planificador del templo (Temple Solver)
│   ├── icono/                # Icono vectorial original de la aplicación (SVG)
│   ├── index.html            # Entrada del overlay
│   └── principal.html        # Entrada de la ventana principal
├── docs/                     # Guías de instalación, plan de fases e imágenes
├── spikes/                   # Pruebas de viabilidad técnica iniciales (fase 0)
└── .github/workflows/        # Compilación, tests y publicación firmada para Windows
```

### Compilar y ejecutar en local

Requisitos: **Visual Studio Build Tools 2022** (C++), **Rust** (`rustup`), **Node.js 22+** y **WebView2** (incluido en Windows 10/11).

```powershell
cd app
npm ci
npm run typecheck   # Comprobación de tipos TypeScript
npm test            # Suite de tests unitarios (Vitest)
npm run dev         # Arranca la app Tauri en modo desarrollo
npm run web:dev     # Vista previa web en navegador (overlay en / y panel en /principal.html)
npm run build       # Genera el instalador NSIS en app/src-tauri/target/release/bundle/nsis/
```

Para colaborar, lee [**CONTRIBUTING.md**](CONTRIBUTING.md): los cambios entran en la rama `develop`. Más detalles de planificación y arquitectura en [**docs/plan.md**](docs/plan.md) y notas de publicación en [**docs/release.md**](docs/release.md).

---

## Apoyar el proyecto

DoryaniLab es gratis y lo seguirá siendo, sin funciones de pago. Si te sirve, puedes invitarme a un café en [**Ko-fi**](https://ko-fi.com/vitorsinc).

---

## Licencia y créditos

Distribuido bajo licencia **GNU General Public License v3.0 (GPL-3.0)**. Consulta el archivo [LICENSE](LICENSE) para más detalles. Las imágenes de `app/src/arte-poe/` (marcos de rareza, adornos e ilustraciones), `app/src/arte-gemas/` (iconos y fondos de gemas) y `app/src/arte-arbol/` (árbol de pasivas) son arte de _Path of Exile 2_, © Grinding Gear Games, y no están cubiertas por esa licencia.

Gracias a los proyectos de la comunidad que hacen posible el ecosistema de Path of Exile 2: **Path of Building Community (PoE2)** (MIT, [aviso](app/src-tauri/pob/LICENCIA-POB.md)), **poe.ninja**, **poe2scout** y **RePoE**.

La lectura del inventario para el loot de cada mapa (`app/src-tauri/src/inventario.rs`) adapta partes de [TrueDiv](https://github.com/NatanB4/truediv), de NatanB4 (GPL-3.0-or-later).

Los pesos de los mods, el instilling y las recetas de Runeforging (`app/src/datos-pesos.json`, `datos-instilling.json` y `datos-runeforging.json`) vienen de [LazyPoe2](https://github.com/andyanthoine/LazyPoe2), de andyanthoine (GPL-3.0), con datos de poe2db y del árbol de pasivas de GGG. La lectura del Well of Souls (`app/src/pozo.ts`) adapta parte de su código.

El planificador del templo (`app/public/templo/`) es [Temple Solver](https://github.com/HonorCodes/a-temple-solver), de HonorCodes (MPL-2.0), con los colores y el español de la app en `app/src/templo/`. Sus iconos son arte de _Path of Exile 2_, © Grinding Gear Games.
