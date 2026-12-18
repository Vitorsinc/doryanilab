// Prueba 4: overlay transparente sobre PoE2.
// Flujo: el usuario pulsa Ctrl+C sobre un item en el juego y después Alt+D.
// Alt+D lee el portapapeles UNA vez (una lectura por pulsación manual, como exige GGG),
// muestra la ventana y le envía el texto. La app no envía teclas al juego.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Emitter, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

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
