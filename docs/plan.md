# Plan

El plan completo y vivo está en el documento del proyecto:
https://claude.ai/artifact/RCYHc1DGRZAj935QbHd9F5

## Resumen de decisiones (18 de diciembre de 2026)

| Tema | Decisión |
| --- | --- |
| Plataforma | Solo Windows 10/11 |
| App | Tauri 2: Rust para sistema (overlay, atajos, portapapeles, capturas, servidor local, proceso de PoB2) y TypeScript para la lógica del juego |
| Vistas | Overlay + segundo monitor (misma interfaz web servida por una API local HTTP/WebSocket). Móvil más adelante |
| PoB2 | Dependencia opcional instalada por el usuario; se ejecuta sin interfaz (`HeadlessWrapper.lua`) |
| Stash | Capturas por tecla para currency y pestañas especiales; modo opcional de pestañas públicas |
| Licencia | GPL-3.0 (permite reutilizar código MIT y de LazyPoe2) |
| Uso | Personal, preparada para publicarse |

## Fases

0. Pruebas de viabilidad: overlay + tecla + portapapeles, trade2, PoB2 sin interfaz, vías de stash.
1. Precio en overlay y segundo monitor.
2. ¿Me mejora? (delta de PoB2).
3. Tiers y crafteo.
4. Valor del stash.

## Datos y fuentes

- poe.ninja economy API (PoE2), con caché y User-Agent identificable.
- poe2economy, como fuente complementaria de precios e históricos en Mercado y Stash.
- Currency Exchange de GGG (`/api/currency-exchange/poe2`), público, por horas.
- Qué ofrece la API oficial de GGG para PoE2, con sus normas y lo que falta: [api-oficial.md](api-oficial.md).
- Trade oficial (`/api/trade2`), no documentado: una búsqueda por acción del usuario (analizar un item o pulsar Buscar) y respeto estricto de límites.
- Mods, bases y pesos: RePoE PoE2, export de PoB2, [poe2-toolkit](https://github.com/rajtik76/poe2-toolkit); pesos de poe2db.
- Extracción de assets: [poe2-toolkit](https://github.com/rajtik76/poe2-toolkit) ([web](https://poe2-toolkit.rajtik.com/)).
- Herramientas de referencia para consultar: [Sidekick](https://sidekick-poe.github.io/) (herramienta open-source para PoE/PoE2: price check, mapas/waystones y utilidades).

## Ideas anotadas para versiones futuras

- **Overlay para el templo**: mostrar la ayuda o planificación del templo directamente sobre el juego (la lectura automática de la consola ya está implementada).
- **Histórico de sesiones**: poder consultar el historial de sesiones anteriores con su resumen y estadísticas.
- **Revisar la tasación de «Tu Tienda»**: comprobar y afinar cómo se tasan los objetos en Tu Tienda.
- **Ideas inspiradas en Exile-UI** ([Lailloken/Exile-UI](https://github.com/Lailloken/Exile-UI)):
  - *Clone-frames*: clonar zonas de la pantalla del juego (estilo WeakAuras, sin bloquear clics) para recolocar barras, buffs o contadores.
  - *Guía de leveo en overlay*: seguimiento de la campaña paso a paso sobre el juego.
  - *Item-info mejorado*: tooltips compactos para destacar afijos deseados o no deseados al evaluar botín.
  - *Menú contextual de objetos*: acceso rápido por atajo a herramientas y webs de terceros.
  - *Hojas de referencia (cheat sheets) y temporizadores*: paneles informativos rápidos de mecánicas.

## Ideas ya implementadas

- **Comparar con otros personajes** (v0.12.3): importación de builds de PoB2 / poe.ninja / pobb.in / Pastebin (y archivos `.build`) como Guía en *Personaje › Guía* para comparar equipo, skills, árbol y estadísticas (DPS/EHP).
- **Adaptar el menú de Templo al estilo de la app** (v0.12.3): cabecera, submenús y diálogos de Templo unificados con el estilo de DoryaniLab.
- **Gestión de consultas al trade favoritas** (v0.13.0): guardar con nombre y grupo, editar, borrar y abrir en el trade oficial desde Price Check y la estrella del overlay.
- **Rediseño y mejoras de Craft** (v0.13.0): menú simplificado a Planificador y Recetas, árbol visual Blueprint con nombres legibles de mods, modo paso a paso, selector de base siempre visible con iconos, propiedades base e implícitos, buscador de mods en vivo y «Craftear uno igual» unificado dentro del Planificador (accesible también desde Guía).
- **Rediseño de Mapas** (v0.13.0): perfiles guardados de mods a evitar, filtros por peligro/aviso, maldiciones y suelos separados, y aviso cuando la búsqueda del stash se divide en bloques.
- **Total de mapas por sesión** (v0.13.0): resumen de sesión en *Mapas › Histórico* con mapas medidos, tiempo, loot, neto/h, ritmo, filtro «Solo fiables (≥3)» y exportación a CSV.
- **Ajuste para mostrar texto en lugar de iconos de currency** (v0.13.0): modo rendimiento en *Ajustes* para mostrar abreviaturas (`ex`, `ch`, `div`) en lugar de iconos de divisa en la app y el overlay.
- **Creación de regex** (`develop`): generador de expresiones regulares en *Mapas › Regex* para Waystones, Tablets, Vendedores, Stash / Ítems y Reliquias.
- **poe2economy y tablets en Mapas y Mercado** (`develop`): integración de poe2economy y soporte de tablets en Mapas y Mercado.
- **Captura con Windows Graphics Capture (WGC)** (en local, sin publicar): backend opcional seleccionable en *Ajustes › Lectura* con respaldo automático a GDI.
- **Loadouts múltiples en Personaje** (en local, sin publicar): selector con los conjuntos de PoB2 (equipo, skills y árbol) y combinaciones guardadas con nombre.
- **Carrito en mejoras de equipo** (en local, sin publicar): reunir varias piezas, calcular su efecto conjunto en PoB2 y equiparlas a la vez.
- **Inventario de items para equipar y comparar** (en local, sin publicar): inventario propio en Personaje para pegar piezas, filtrarlas, equiparlas o pasarlas al carrito.
