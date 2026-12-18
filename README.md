# On my Path

Herramienta de escritorio para **Path of Exile 2** (Windows 10/11) que funciona como overlay sobre el juego y como panel en un segundo monitor.

Objetivos:

- **Precios:** currency, únicos y raros (poe.ninja, Currency Exchange de GGG y trade oficial).
- **¿Me mejora?:** comparar un item con lo equipado usando Path of Building 2 (dependencia opcional).
- **Crafteo:** tiers de cada mod, mods posibles y probabilidad/coste con cada currency, esencia y omen.
- **Stash:** valor total del stash (capturas por tecla y, opcionalmente, pestañas públicas).

Estado: **fase 0, pruebas de viabilidad**. Ver [docs/plan.md](docs/plan.md).

## Reglas que sigue la herramienta

- Una lectura de portapapeles o pantalla por cada pulsación manual de tecla, como exige GGG.
- No lee ni modifica la memoria ni los archivos del juego, no envía entradas al juego.
- Respeta los límites de peticiones (`X-Rate-Limit-*`, `Retry-After`) de los servicios que consulta.

Este producto no está afiliado ni respaldado por Grinding Gear Games de ninguna manera.

## Licencia

GPL-3.0. Ver [LICENSE](LICENSE).
