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
- Mods, bases y pesos: RePoE PoE2, export de PoB2, poe2-toolkit; pesos de poe2db.

## Ideas anotadas para versiones futuras

- **Loadouts múltiples en Personaje**: selector de loadouts (p. ej. *Mapping* / *Bossing* / *Leveling*) con conjuntos independientes de equipo, skills, árbol y cálculo dentro de una misma build de PoB2.
- **Comparar con otros personajes**: importar la build de otro personaje (código de PoB2, Pastebin, pobb.in, etc.) para comparar equipo, skills, árbol y estadísticas con el tuyo.
- **Creación de regex**: generador de expresiones regulares (p. ej. para filtrar waystones, mapas, vendedores o el stash).
