# Prueba 4: overlay sobre PoE2

Objetivo: comprobar en Windows que una ventana Tauri transparente aparece **encima de PoE2 en modo ventana sin bordes**, que la tecla global funciona con el juego enfocado y que se lee el portapapeles.

## Requisitos

- Rust (https://rustup.rs) y Node.js 22+.
- WebView2 (ya viene con Windows 10/11 actualizados).

## Ejecutar

```
cd spikes/04-overlay
npm install
npm run dev
```

La primera compilación tarda unos minutos.

## Comprobar

1. PoE2 en **ventana sin bordes** (Opciones > Gráficos).
2. Pasa el ratón por un item y pulsa **Ctrl+C**, luego **Alt+D**.
3. Debe aparecer el panel encima del juego con nombre, base, rareza y el texto del item. **Esc** lo oculta.
4. El panel debe salir en la mitad contraria al item (item en el inventario → panel a la izquierda; item en el stash → a la derecha), sin tapar los orbes ni la barra de habilidades. Al hacer clic en el juego se oculta.
5. Anota: ¿aparece encima del juego? ¿roba el foco? ¿Alt+D llega aunque el juego esté activo?

No se ha podido compilar en el entorno de Claude (es Linux sin WebView). Puede que haga falta algún ajuste la primera vez.
