# Fase 0: pruebas de viabilidad

Scripts pequeños y desechables para comprobar que cada pieza del plan funciona **en tu PC con Windows** antes de escribir el producto.
No se han podido ejecutar en el entorno de desarrollo de Claude porque su red no llega a poe.ninja ni a pathofexile.com.

Requisitos: Node.js 22+ (`node -v`). Para la prueba 3, Path of Building PoE2 instalado y LuaJIT.

| Prueba | Comando | Qué confirma |
| --- | --- | --- |
| 1. Precios | `node spikes/01-precios/precios.mjs` | poe.ninja y el Currency Exchange de GGG responden con datos de la liga actual |
| 2. Trade | `node spikes/02-trade2/trade2.mjs` | Una búsqueda en trade2 funciona sin sesión, y qué límites de peticiones devuelve |
| 3. PoB2 | ver `spikes/03-pob2/README.md` | PoB2 sin interfaz carga una build, equipa un item y da el cambio de stats |
| 4. Overlay | ver `spikes/04-overlay/README.md` | Ventana Tauri transparente sobre el juego con tecla global y portapapeles |

Cada script imprime al final una línea `RESULTADO: OK` o `RESULTADO: FALLO` con el motivo.
