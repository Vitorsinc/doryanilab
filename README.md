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
Overlay rápido sobre el juego + panel sincronizado para segundo monitor. Nativo (**Tauri 2 + Rust**), 100 % local, sin Overwolf, sin anuncios y en español e inglés.

<br />

[Qué lo hace diferente](#qué-hace-diferente-a-doryanilab) ·
[Características](#características) ·
[Capturas](#capturas) ·
[Instalación](#instalación-rápida) ·
[Uso](#controles-y-atajos) ·
[Reglas de GGG](#reglas-de-ggg-y-privacidad) ·
[Desarrollo](#desarrollo)

</div>

---

## ¿Qué hace diferente a DoryaniLab?

- **PoB2 integrado en tiempo real:** calcula DPS y EHP al copiar un item (sin abrir PoB2), puntúa cada oferta del trade contra tu build y busca mejoras en el trade (incluidas joyas del árbol).
- **Personaje + Optimizador automático:** ficha completa con Stats en vivo, inventario real con runas, Skills, Árbol y un **Optimizador sin guía** que sugiere próximos nodos y mejores supports.
- **Comparación con guía:** carga una guía `.build` y prioriza qué cambiar primero según cuánto DPS y EHP real aporta cada cambio.
- **Crafteo inteligente:** calcula la ruta más barata, decide si conviene craftear o comprar hecho, explica cómo replicar una oferta del trade y cruza la receta con tu stash.
- **Lectura in-game con un atajo:** precios y tiers sobre la pantalla en **Stash**, **Ritual**, **Expedición**, **Well of Souls**, **Nameless Seer** y **Templo Vaal**.
- **Tu tienda y beneficio real:** revisa tus propios anuncios públicos frente al mercado y mide tu beneficio neto por mapa.

---

## Características

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Price Check</h3>
      <ul>
        <li><strong>poe.ninja al instante:</strong> currency, runas, esencias, omens, gemas y únicos con tendencia de 7 días.</li>
        <li><strong>Trade oficial:</strong> filtros <code>mín – máx</code>, tiers, totales (<em>pseudo</em>), búsqueda como «Base» y una oferta por vendedor.</li>
        <li><strong>Ofertas evaluadas:</strong> comparadas mod a mod y ordenables por precio, mejora real o mejora por precio.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Personaje y Upgrade (PoB2)</h3>
      <ul>
        <li><strong>Ficha completa:</strong> Stats en vivo, inventario real con sockets/runas o vista Lista con <code>% DPS / % EHP</code> y «Pieza más floja».</li>
        <li><strong>Skills, Árbol y Optimizador:</strong> Espíritu disponible, impacto «Si la desactivas», radio de joyas y próximos nodos/supports sin guía.</li>
        <li><strong>Importación flexible:</strong> PoB2, <code>pobb.in</code>, <code>pastebin.com</code>, poe.ninja o <code>.build</code>. PoB2 es opcional (motor descargable con un clic).</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Guía (en Personaje)</h3>
      <ul>
        <li><strong>Progreso real:</strong> compara equipo, skills y árbol frente a una guía del planificador del juego.</li>
        <li><strong>Qué hacer ahora:</strong> cambios ordenados por DPS y EHP real, con salto directo al árbol y búsqueda en el trade.</li>
        <li><strong>Arte oficial:</strong> árbol de pasivas y tooltips de gemas, pasivas e items con el estilo del juego.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Craft</h3>
      <ul>
        <li><strong>Afijos y planificador:</strong> tiers alcanzables, ruta más barata y si sale mejor comprar hecho.</li>
        <li><strong>Copiar oferta y emulador:</strong> guía por fases para replicar un listado y emulador con orbes, esencias, omens y huesos de Abyss.</li>
        <li><strong>Recetas y stash:</strong> Instilling, Runeforging y qué materiales ya tienes en tu alijo.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Mercado y Patrimonio</h3>
      <ul>
        <li><strong>Mercado:</strong> precios por categoría, gráfica desde el inicio de la liga, búsqueda por efecto y alertas sobre el juego.</li>
        <li><strong>Patrimonio y stash:</strong> lectura in-game de pestañas de currency/especiales, pestañas públicas y evolución diaria.</li>
        <li><strong>Tu tienda:</strong> compara tus anuncios con el mercado y aconseja subir, bajar o mantener el precio.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Mapas, Templo y sobre el juego</h3>
      <ul>
        <li><strong>Waystones y sesión:</strong> aviso de mods peligrosos, texto para el buscador del stash, mapas/hora, muertes y beneficio real.</li>
        <li><strong>Templo Vaal:</strong> lectura del tablero in-game, estrategia Propia y creador de distribución.</li>
        <li><strong>Lectura in-game y utilidades:</strong> Stash, Ritual, Expedición, Well of Souls, Nameless Seer, atajos de chat y tarjetas de compraventa (Beta).</li>
      </ul>
    </td>
  </tr>
</table>

---

## Capturas

### Overlay sobre el juego

Se abre al pulsar `Ctrl+C` sin quitarle el foco al juego:

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/overlay-precio.png" alt="Overlay de Price Check con un anillo raro" width="100%" />
      <br />
      <sub><strong>Price Check:</strong> tiers, filtros y ofertas con impacto en tu build.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/overlay-mapa.png" alt="Overlay con el chequeo de un Waystone" width="100%" />
      <br />
      <sub><strong>Mapa:</strong> veredicto y mods del Waystone según riesgo.</sub>
    </td>
  </tr>
</table>

### Lectura in-game

Precios y tiers directamente sobre la interfaz del juego con tu atajo de captura:

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-stash.jpg" alt="Lectura de precios sobre una pestaña de Currency del stash" width="100%" />
      <br />
      <sub><strong>Stash:</strong> valor por hueco y total en Divines.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-ritual.jpg" alt="Lectura de precios sobre el altar de Ritual" width="100%" />
      <br />
      <sub><strong>Ritual:</strong> precio estimado sobre cada recompensa.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-expedicion.jpg" alt="Lectura de precios en Runeshape Combinations de Expedición" width="100%" />
      <br />
      <sub><strong>Expedición:</strong> valor de cada combinación de runas.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/lectura-pozo.jpg" alt="Lectura de tiers en el Well of Souls" width="100%" />
      <br />
      <sub><strong>Well of Souls:</strong> tier exacto junto a cada opción.</sub>
    </td>
  </tr>
</table>

### Ventana principal

<div align="center">
  <img src="docs/imagenes/es/panel-inicio.png" alt="Vista Inicio de DoryaniLab" width="100%" />
  <sub><strong>Inicio:</strong> personaje, sesión, último item, favoritos y mercado.</sub>
</div>

<br />

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-personaje.png" alt="Vista Personaje: Equipo y Upgrade" width="100%" />
      <br />
      <sub><strong>Personaje · Equipo y Upgrade:</strong> Stats en vivo, inventario con runas, joyas y Buscar mejora.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-optimizador.png" alt="Vista Personaje: Optimizador automático" width="100%" />
      <br />
      <sub><strong>Personaje · Optimizador:</strong> próximos nodos (1–3 puntos) y mejores supports sin guía.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-skills.png" alt="Vista Personaje: Skills" width="100%" />
      <br />
      <sub><strong>Personaje · Skills:</strong> gemas por atributo, DPS y Espíritu disponible.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-guia.png" alt="Vista Guía" width="100%" />
      <br />
      <sub><strong>Guía:</strong> cambios priorizados por DPS/EHP y árbol comparado.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-precio.png" alt="Vista Price Check" width="100%" />
      <br />
      <sub><strong>Price Check:</strong> estimación, filtros y ofertas comparadas.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-crafteo.png" alt="Vista Craft" width="100%" />
      <br />
      <sub><strong>Craft:</strong> mods actuales, tiers y métodos para craftear.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-mercado.png" alt="Vista Mercado" width="100%" />
      <br />
      <sub><strong>Mercado:</strong> categorías, gráfica de liga y alertas de precio.</sub>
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
      <sub><strong>Templo:</strong> tablero leído in-game, estrategia Propia y creador.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/imagenes/es/panel-mapas.png" alt="Vista Mapas" width="100%" />
      <br />
      <sub><strong>Mapas:</strong> chequeo del último Waystone y mods a evitar.</sub>
    </td>
  </tr>
</table>

> _Capturas de la interfaz con una build y ofertas de ejemplo (v0.12.0)._

---

## Instalación rápida

- **Requisitos:** Windows 10/11 (64 bits) · PoE2 en **Ventana sin bordes** e idioma del cliente en **inglés** · _Opcional:_ [Path of Building Community (PoE2)](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) (o descarga su motor desde **Ajustes > Builds**).
- **Instalar:** descarga `DoryaniLab_<versión>_x64-setup.exe` desde [**GitHub Releases**](https://github.com/Vitorsinc/doryanilab/releases/latest) y ejecútalo (sin permisos de administrador). Si aparece SmartScreen: **Más información → Ejecutar de todas formas**.
- **Actualizaciones:** firmadas y automáticas con un clic. Guía detallada en [**docs/instalacion.md**](docs/instalacion.md).

---

## Controles y atajos

Al cerrar la ventana principal, la app sigue en la **bandeja del sistema** (todos los atajos se personalizan en **Ajustes**):

| Acción | Por defecto | Notas |
| --- | --- | --- |
| Analizar item / Waystone | `Ctrl + C` (`Ctrl + Alt + C` avanzado) | Con el ratón sobre el objeto en PoE2 |
| Lectura in-game (stash, Ritual, Expedición, Templo…) | `F8` | Personalizable; una lectura por pulsación |
| Ir al escondite | `F5` | Envía `/hideout`; personalizable en Ajustes > Chat |
| Cerrar / fijar overlay / opacidad | `Esc` · botón `⚲` · `Ctrl + rueda` | El overlay no roba el foco al juego |

---

## Reglas de GGG y privacidad

- **Una acción manual = una lectura:** solo lee portapapeles o pantalla cuando tú pulsas tu atajo (las lecturas automáticas vienen apagadas por defecto).
- **Sin automatización ni intrusión:** nunca envía macros ni clics, no lee la memoria del juego ni modifica sus archivos.
- **Respeto a las APIs:** cumple `X-Rate-Limit-*` y `Retry-After` del trade oficial, usa caché local (poe.ninja 15 min, poe2scout 3 h) y `User-Agent` identificable.
- **100 % local:** sin cuentas, sin analíticas y sin telemetría.

> **Aviso legal:** _DoryaniLab es un proyecto independiente de código abierto y no está afiliado, respaldado ni patrocinado por Grinding Gear Games. Path of Exile y sus activos son marcas registradas de Grinding Gear Games._

---

## Desarrollo

Stack: **Tauri 2** (Rust en `app/src-tauri/src/`, TypeScript en `app/src/`). Requisitos: Visual Studio Build Tools 2022 (C++), Rust, Node.js 22+ y WebView2.

```powershell
cd app
npm ci
npm run typecheck   # Comprobación de tipos
npm test            # Tests unitarios (Vitest)
npm run dev         # App Tauri en desarrollo
npm run build       # Instalador NSIS en app/src-tauri/target/release/bundle/nsis/
```

Guía de contribución en [**CONTRIBUTING.md**](CONTRIBUTING.md) (los cambios entran en `develop`), plan en [**docs/plan.md**](docs/plan.md) y notas de versión en [**docs/release.md**](docs/release.md).

---

## Apoyar, licencia y créditos

DoryaniLab es gratis y de código abierto bajo [**GPL-3.0**](LICENSE), sin funciones de pago. Si te resulta útil, puedes invitarme a un café en [**Ko-fi**](https://ko-fi.com/vitorsinc).

- Arte del juego (`app/src/arte-poe/`, `app/src/arte-gemas/`, `app/src/arte-arbol/`): © Grinding Gear Games (fuera de GPL-3.0).
- Comunidad PoE2: **Path of Building Community (PoE2)** (MIT, [aviso](app/src-tauri/pob/LICENCIA-POB.md)), **poe.ninja**, **poe2scout** y **RePoE**.
- Adaptaciones: [TrueDiv](https://github.com/NatanB4/truediv) (GPL-3.0-or-later, lectura de inventario), [LazyPoe2](https://github.com/andyanthoine/LazyPoe2) (GPL-3.0, pesos/recetas y Well of Souls), [Temple Solver](https://github.com/HonorCodes/a-temple-solver) (MPL-2.0, planificador del templo) y [Almost](https://almost.trade/welcome) (MIT, idea de buscar items parecidos).
