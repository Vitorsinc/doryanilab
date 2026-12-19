# On my Path

Herramienta de escritorio para **Path of Exile 2** (Windows 10/11) que funciona como overlay sobre el juego y como panel en un segundo monitor.

Objetivos:

- **Precios:** currency, únicos y raros (poe.ninja, Currency Exchange de GGG y trade oficial).
- **¿Me mejora?:** comparar un item con lo equipado usando Path of Building 2 (dependencia opcional).
- **Crafteo:** tiers de cada mod, mods posibles y probabilidad/coste con cada currency, esencia y omen.
- **Stash:** valor total del stash (capturas por tecla y, opcionalmente, pestañas públicas).

Estado: **versión de prueba 0.1**: overlay con el precio de un item al copiarlo con Ctrl+C. Instalación y uso en [docs/instalacion.md](docs/instalacion.md); plan en [docs/plan.md](docs/plan.md).

## Estructura

- `app/`: la aplicación (Tauri 2). `app/src-tauri/` es el núcleo en Rust (overlay, portapapeles, atajos, red con caché y límites); `app/src/` la lógica del juego y la interfaz en TypeScript.
- `spikes/`: pruebas de viabilidad de la fase 0.
- `.github/workflows/windows.yml`: compila y prueba en Windows y publica el instalador.

## Reglas que sigue la herramienta

- Una lectura de portapapeles o pantalla por cada pulsación manual de tecla, como exige GGG.
- No lee ni modifica la memoria ni los archivos del juego, no envía entradas al juego.
- Respeta los límites de peticiones (`X-Rate-Limit-*`, `Retry-After`) de los servicios que consulta.

Este producto no está afiliado ni respaldado por Grinding Gear Games de ninguna manera.

## Licencia

GPL-3.0. Ver [LICENSE](LICENSE).
