# Prueba 3: PoB2 sin interfaz

Objetivo: comprobar que podemos usar **tu instalación de Path of Building PoE2** para calcular cuánto cambian tus stats al equipar un item, sin abrir PoB.

## Pasos

1. Instala LuaJIT 2.1 para Windows y comprueba que `luajit -v` funciona en la terminal.
2. Abre PoB2, carga tu build y guárdala. Las builds guardadas están en la carpeta `Builds` de PoB2 (suele ser `Documentos\Path of Building (PoE2)\Builds`) como archivos `.xml`.
3. En el juego, pasa el ratón por un item y pulsa Ctrl+C. Pega el texto en un archivo, por ejemplo `item.txt`.
4. Abre una terminal en la carpeta `src` de tu instalación de PoB2 y ejecuta:

```
luajit C:\ruta\a\on-my-path\spikes\03-pob2\pob_delta.lua "C:\ruta\a\mi-build.xml" "C:\ruta\a\item.txt" "Ring 1" "Ring 2"
```

Con un solo hueco compara contra ese; con dos (anillos, armas) muestra una columna por hueco.

## Qué esperar

Una tabla con DPS, vida, ES, resistencias, etc., antes y después, y `RESULTADO: OK`.

Esta prueba **no se ha podido ejecutar todavía**: el entorno de Claude no puede descargar PoB2. Es probable que haga falta ajustar rutas o algún módulo de Lua la primera vez; el error que salga es justo lo que queremos averiguar en la fase 0.
