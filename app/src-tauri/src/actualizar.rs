//! Actualizaciones de la app: busca una versión nueva en las releases de GitHub (latest.json firmado)
//! al arrancar y cada media hora, avisa a la interfaz y la instala cuando el usuario lo pide.
//! El instalador se verifica con la clave pública de tauri.conf.json antes de ejecutarse.

use crate::tr;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;

#[derive(Serialize, Clone)]
pub struct Disponible {
    version: String,
    actual: String,
    notas: Option<String>,
}

async fn buscar(app: &AppHandle) -> Result<Option<Disponible>, String> {
    let actualizador = app.updater().map_err(|e| {
        crate::logs::error("rust/actualizar", &format!("Error inicializando actualizador: {e}"));
        e.to_string()
    })?;
    let nueva = actualizador.check().await.map_err(|e| {
        crate::logs::warn("rust/actualizar", &format!("Error comprobando actualización: {e}"));
        e.to_string()
    })?;
    if let Some(u) = &nueva {
        crate::logs::info("rust/actualizar", &format!("Actualización disponible: {} -> {}", u.current_version, u.version));
    }
    Ok(nueva.map(|u| Disponible { version: u.version.clone(), actual: u.current_version.clone(), notas: u.body.clone() }))
}

/// Comprueba al arrancar (tras un minuto, para no competir con el juego) y luego cada media hora.
pub fn vigilar(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(60)).await;
        loop {
            if let Ok(Some(d)) = buscar(&app).await {
                crate::notificar_actualizacion_bandeja(&app, Some(d.version.clone()));
                let _ = app.emit("actualizacion-disponible", d);
            }
            tokio::time::sleep(Duration::from_secs(30 * 60)).await;
        }
    });
}

/// Comprobación manual lanzada desde el menú de la bandeja: actualiza el menú y abre Ajustes.
pub fn comprobar_ahora(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        if let Ok(Some(d)) = buscar(&app).await {
            crate::notificar_actualizacion_bandeja(&app, Some(d.version.clone()));
            let _ = app.emit("actualizacion-disponible", d);
        }
    });
}

/// Comprobación manual desde Ajustes.
#[tauri::command]
pub async fn comprobar_actualizacion(app: AppHandle) -> Result<Option<Disponible>, String> {
    buscar(&app).await
}

/// Descarga, verifica e instala la versión nueva. En Windows el instalador cierra la app y la vuelve a abrir.
#[tauri::command]
pub async fn instalar_actualizacion(app: AppHandle) -> Result<(), String> {
    let actualizador = app.updater().map_err(|e| e.to_string())?;
    let Some(u) = actualizador.check().await.map_err(|e| e.to_string())? else {
        return Err(tr!("No hay ninguna versión nueva", "There is no new version"));
    };
    let app2 = app.clone();
    let mut bajado = 0usize;
    u.download_and_install(
        move |trozo, total| {
            bajado += trozo;
            if let Some(t) = total {
                let _ = app2.emit("actualizacion-progreso", (bajado as f64 / t as f64 * 100.0).round());
            }
        },
        || {},
    )
    .await
    .map_err(|e| {
        crate::logs::error("rust/actualizar", &format!("Error instalando actualización: {e}"));
        e.to_string()
    })?;
    crate::logs::info("rust/actualizar", "Actualización descargada; reiniciando app");
    app.restart();
}
