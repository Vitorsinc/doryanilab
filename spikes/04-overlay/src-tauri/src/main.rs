// Prueba 4: overlay transparente sobre PoE2.
// Flujo: el usuario pulsa Ctrl+C sobre un item en el juego y después Alt+D.
// Alt+D lee el portapapeles UNA vez (una lectura por pulsación manual, como exige GGG),
// muestra la ventana y le envía el texto. La app no envía teclas al juego.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, Position, WebviewWindow};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// Coloca el panel en la mitad de pantalla contraria al cursor (el item que se acaba de copiar),
/// centrado en vertical dentro de la zona libre del HUD: deja libre la franja superior (8 %)
/// y la inferior (22 %), donde están los orbes de vida y maná, la barra de habilidades y los frascos.
fn colocar_junto_al_hud(app: &AppHandle, ventana: &WebviewWindow) {
    let Ok(cursor) = app.cursor_position() else { return };
    let Ok(Some(monitor)) = app.monitor_from_point(cursor.x, cursor.y) else { return };
    let (mx, my) = (monitor.position().x as f64, monitor.position().y as f64);
    let (mw, mh) = (monitor.size().width as f64, monitor.size().height as f64);
    let Ok(tam) = ventana.outer_size() else { return };
    let (w, h) = (tam.width as f64, tam.height as f64);

    let margen = mw * 0.02;
    let en_mitad_derecha = cursor.x - mx > mw / 2.0;
    let x = if en_mitad_derecha {
        // Item en el inventario: panel en la mitad izquierda, pegado al centro.
        mx + mw / 2.0 - w - margen
    } else {
        // Item en el stash o un vendedor: panel en la mitad derecha, pegado al centro.
        mx + mw / 2.0 + margen
    };
    let (zona_arriba, zona_abajo) = (my + mh * 0.08, my + mh * 0.78);
    let y = (cursor.y - h / 2.0).clamp(zona_arriba, (zona_abajo - h).max(zona_arriba));
    let _ = ventana.set_position(Position::Physical(PhysicalPosition::new(x as i32, y as i32)));
}

#[tauri::command]
fn ocultar(window: tauri::WebviewWindow) {
    let _ = window.hide();
}

fn main() {
    let atajo = Shortcut::new(Some(Modifiers::ALT), Code::KeyD);

    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if shortcut == &atajo && event.state() == ShortcutState::Pressed {
                        let texto = app.clipboard().read_text().unwrap_or_default();
                        if let Some(ventana) = app.get_webview_window("overlay") {
                            colocar_junto_al_hud(app, &ventana);
                            let _ = ventana.show();
                            let _ = ventana.set_focus();
                        }
                        let _ = app.emit("item-copiado", texto);
                    }
                })
                .build(),
        )
        .setup(move |app| {
            app.global_shortcut().register(atajo)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![ocultar])
        .run(tauri::generate_context!())
        .expect("error al arrancar la prueba del overlay");
}
