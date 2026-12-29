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
- Currency Exchange de GGG (`/api/currency-exchange/poe2`), público, por horas.
- Qué ofrece la API oficial de GGG para PoE2, con sus normas y lo que falta: [api-oficial.md](api-oficial.md).
- Trade oficial (`/api/trade2`), no documentado: una búsqueda por acción del usuario (analizar un item o pulsar Buscar) y respeto estricto de límites.
- Mods, bases y pesos: RePoE PoE2, export de PoB2, [poe2-toolkit](https://github.com/rajtik76/poe2-toolkit); pesos de poe2db.
- Extracción de assets: [poe2-toolkit](https://github.com/rajtik76/poe2-toolkit) ([web](https://poe2-toolkit.rajtik.com/)).
- Herramientas de referencia para consultar: [Sidekick](https://sidekick-poe.github.io/) (herramienta open-source para PoE/PoE2: price check, mapas/waystones y utilidades).

## Ideas anotadas para versiones futuras

- **Loadouts múltiples en Personaje**: selector de loadouts (p. ej. *Mapping* / *Bossing* / *Leveling*) con conjuntos independientes de equipo, skills, árbol y cálculo dentro de una misma build de PoB2.
- **Creación de regex**: generador de expresiones regulares (p. ej. para filtrar waystones, mapas, vendedores o el stash).
- **Overlay para el templo**: mostrar la ayuda o planificación del templo directamente sobre el juego (la lectura automática de la consola ya está implementada).
- **Mejorar y planificar mejor Craft**: rediseñar y ampliar la planificación de crafteo en la app.
- **Mejora y planificación del menú Mapas**: rediseñar y mejorar las funciones y el flujo del menú Mapas.
- **Total de mapas por sesión**: mostrar el contador total de mapas completados en la sesión actual.
- **Histórico de sesiones**: poder consultar el historial de sesiones anteriores con su resumen y estadísticas.
- **Revisar la tasación de «Tu Tienda»**: comprobar y afinar cómo se tasan los objetos en Tu Tienda.
- **Carrito en mejoras de equipo**: poder seleccionar varios items a mejorar a la vez (estilo «añadir al carrito») para comparar o planificar el cambio conjunto.
- **Inventario de items para equipar y comparar**: poder guardar distintos items en un inventario propio (al estilo de la lista de items de PoB2) para ir equipándolos y comparándolos entre sí.
- **Ideas inspiradas en Exile-UI** ([Lailloken/Exile-UI](https://github.com/Lailloken/Exile-UI)):
  - *Clone-frames*: clonar zonas de la pantalla del juego (estilo WeakAuras, sin bloquear clics) para recolocar barras, buffs o contadores.
  - *Guía de leveo en overlay*: seguimiento de la campaña paso a paso sobre el juego.
  - *Item-info mejorado*: tooltips compactos para destacar afijos deseados o no deseados al evaluar botín.
  - *Menú contextual de objetos*: acceso rápido por atajo a herramientas y webs de terceros.
  - *Hojas de referencia (cheat sheets) y temporizadores*: paneles informativos rápidos de mecánicas.
- **Ajuste para mostrar texto en lugar de iconos de currency**: opción en Ajustes para usar el nombre/texto de la currency en vez de su icono.
- **Captura de pantalla con Windows Graphics Capture (WGC)**: valorar añadir WGC como backend opcional (con GDI como respaldo) para reducir el coste de CPU en lecturas automáticas, capturar directamente el `HWND` del juego sin ver nuestro overlay y mejorar la compatibilidad con HDR.

## Ideas ya implementadas

- **Comparar con otros personajes** (v0.12.3): importación de builds de PoB2 / poe.ninja / pobb.in / Pastebin (y archivos `.build`) como Guía en *Personaje › Guía* para comparar equipo, skills, árbol y estadísticas (DPS/EHP).
- **Adaptar el menú de Templo al estilo de la app** (v0.12.3): cabecera, submenús y diálogos de Templo unificados con el estilo de DoryaniLab.
- **Gestión de consultas al trade favoritas** (`develop`): guardar con nombre y grupo, editar, borrar y abrir en el trade oficial desde Price Check y la estrella del overlay.
