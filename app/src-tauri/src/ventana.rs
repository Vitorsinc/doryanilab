//! Que la ventana principal vuelva al monitor donde estuvo, aunque la app no llegue a cerrarse bien.
//!
//! tauri-plugin-window-state solo escribe su archivo al salir limpiamente (y la app, al pulsar ✕): con un apagado del PC o un
//! cierre forzado se perdía el último cambio de sitio. Aquí se guarda poco después de moverla o redimensionarla. Además se
//! apunta su monitor en un archivo propio, porque con la ventana maximizada el plugin restaura con la posición anterior, que
//! puede ser de otro monitor (Win+Mayús+flecha).
//!
//! Todo en píxeles físicos: los monitores pueden tener escalas distintas.

use std::path::PathBuf;
use std::sync::mpsc::{self, Receiver};
use std::thread;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::plugin::{Builder, TauriPlugin};
use tauri::{AppHandle, Manager, Monitor, PhysicalPosition, PhysicalSize, RunEvent, Runtime, Window, WindowEvent};
use tauri_plugin_window_state::{AppHandleExt, StateFlags};

const ETIQUETA: &str = "principal";
/// Cuánto debe llevar quieta la ventana antes de guardar.
const QUIETA: Duration = Duration::from_millis(700);
/// Lo que puede sobresalir una ventana sin contar como fuera: Windows le añade unos bordes invisibles para la sombra.
const HOLGURA: i32 = 16;
/// Trozo de barra de título que tiene que verse para poder arrastrar la ventana.
const ASIDERO_ANCHO: i32 = 120;
const ASIDERO_ALTO: i32 = 40;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
struct Rect {
    x: i32,
    y: i32,
    w: i32,
    h: i32,
}

/// Un monitor conectado: todo él (con lo que se le reconoce) y la parte que deja libre la barra de tareas.
#[derive(Clone, Copy, Debug)]
struct Pantalla {
    total: Rect,
    trabajo: Rect,
}

#[derive(Debug, PartialEq)]
enum Ajuste {
    Nada,
    /// Llevar la ventana (sin maximizar) a ese rectángulo y, si estaba maximizada, volver a maximizarla allí.
    Colocar(Rect),
}

/// El rectángulo de tamaño (w, h) centrado en una zona, recortado si no cabe.
fn centrar(w: i32, h: i32, zona: Rect) -> Rect {
    let (w, h) = (w.min(zona.w), h.min(zona.h));
    Rect { x: zona.x + (zona.w - w) / 2, y: zona.y + (zona.h - h) / 2, w, h }
}

fn cabe_entera(v: Rect, m: Rect) -> bool {
    v.x >= m.x - HOLGURA && v.y >= m.y - HOLGURA && v.x + v.w <= m.x + m.w + HOLGURA && v.y + v.h <= m.y + m.h + HOLGURA
}

/// Si en algún monitor queda a la vista barra de título suficiente para agarrarla.
fn alcanzable(v: Rect, pantallas: &[Pantalla]) -> bool {
    pantallas.iter().any(|p| {
        let z = p.trabajo;
        let visible = (v.x + v.w).min(z.x + z.w) - v.x.max(z.x);
        visible >= ASIDERO_ANCHO.min(v.w) && v.y >= z.y - HOLGURA && v.y <= z.y + z.h - ASIDERO_ALTO
    })
}

/// Qué hacer al arrancar, una vez que el plugin ha restaurado. `ventana` es su rectángulo sin maximizar, `actual` el monitor
/// en el que está y `guardado` el monitor donde estaba la última vez.
fn decidir(ventana: Rect, maximizada: bool, guardado: Option<Rect>, pantallas: &[Pantalla], principal: usize, actual: Option<usize>) -> Ajuste {
    let Some(en_principal) = pantallas.get(principal) else { return Ajuste::Nada };
    let conectado = guardado.and_then(|g| pantallas.iter().position(|p| p.total == g));
    let desaparecido = guardado.is_some() && conectado.is_none();
    let destino = if maximizada {
        // Su monitor, si sigue; si ya no está, el principal. Sin monitor apuntado, donde la haya dejado el plugin.
        match conectado.or(desaparecido.then_some(principal)).or(actual.is_none().then_some(principal)) {
            Some(i) if Some(i) != actual => pantallas[i].trabajo,
            _ => return Ajuste::Nada,
        }
    } else if (desaparecido && !pantallas.iter().any(|p| cabe_entera(ventana, p.total))) || !alcanzable(ventana, pantallas) {
        en_principal.trabajo
    } else {
        return Ajuste::Nada;
    };
    Ajuste::Colocar(centrar(ventana.w, ventana.h, destino))
}

fn total(m: &Monitor) -> Rect {
    let (p, t) = (m.position(), m.size());
    Rect { x: p.x, y: p.y, w: t.width as i32, h: t.height as i32 }
}

fn pantalla(m: &Monitor) -> Pantalla {
    let z = m.work_area();
    Pantalla { total: total(m), trabajo: Rect { x: z.position.x, y: z.position.y, w: z.size.width as i32, h: z.size.height as i32 } }
}

fn ruta_monitor<R: Runtime>(app: &AppHandle<R>) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("monitor-principal.json"))
}

fn leer_monitor<R: Runtime>(app: &AppHandle<R>) -> Option<Rect> {
    serde_json::from_str(&std::fs::read_to_string(ruta_monitor(app)?).ok()?).ok()
}

/// Apunta en qué monitor está. Minimizada no: Windows la sitúa fuera de todos.
fn guardar_monitor<R: Runtime>(app: &AppHandle<R>) {
    let Some(v) = app.get_webview_window(ETIQUETA) else { return };
    if v.is_minimized().unwrap_or(true) {
        return;
    }
    let (Ok(Some(m)), Some(ruta)) = (v.current_monitor(), ruta_monitor(app)) else { return };
    if let Some(dir) = ruta.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    if let Ok(json) = serde_json::to_string(&total(&m)) {
        let _ = std::fs::write(ruta, json);
    }
}

/// Guarda sitio, tamaño y monitor. Solo desde el hilo principal: `save_window_state` bloquea el caché del plugin mientras
/// consulta la ventana, y desde otro hilo se puede quedar cruzado con sus eventos `Moved`.
pub fn guardar<R: Runtime>(app: &AppHandle<R>, que: StateFlags) {
    let _ = app.save_window_state(que);
    guardar_monitor(app);
}

/// Espera a que dejen de llegar cambios y entonces guarda, si la ventana está a la vista.
fn guardar_al_parar<R: Runtime>(app: AppHandle<R>, cambios: Receiver<()>, que: StateFlags) {
    while cambios.recv().is_ok() {
        while cambios.recv_timeout(QUIETA).is_ok() {}
        let app2 = app.clone();
        let _ = app.run_on_main_thread(move || {
            let Some(v) = app2.get_webview_window(ETIQUETA) else { return };
            if v.is_visible().unwrap_or(false) && !v.is_minimized().unwrap_or(true) {
                guardar(&app2, que);
            }
        });
    }
}

/// Corrige lo restaurado por el plugin. La ventana sigue oculta: maximizarla así no la enseña.
fn recolocar<R: Runtime>(v: &Window<R>) -> tauri::Result<()> {
    let monitores = v.available_monitors()?;
    let pantallas: Vec<Pantalla> = monitores.iter().map(pantalla).collect();
    let indice = |m: Option<Monitor>| m.and_then(|m| pantallas.iter().position(|p| p.total == total(&m)));
    let principal = indice(v.primary_monitor()?).unwrap_or(0);
    let actual = indice(v.current_monitor()?);
    let (pos, fuera, dentro) = (v.outer_position()?, v.outer_size()?, v.inner_size()?);
    let ventana = Rect { x: pos.x, y: pos.y, w: fuera.width as i32, h: fuera.height as i32 };
    let maximizada = v.is_maximized()?;

    let Ajuste::Colocar(r) = decidir(ventana, maximizada, leer_monitor(v.app_handle()), &pantallas, principal, actual) else {
        return Ok(());
    };
    if maximizada {
        v.unmaximize()?;
    }
    let sitio = PhysicalPosition::new(r.x, r.y);
    let bordes = (fuera.width.saturating_sub(dentro.width), fuera.height.saturating_sub(dentro.height));
    // Primero se mueve (al cambiar de escala Windows la redimensiona), luego se le da el tamaño y se vuelve a situar.
    v.set_position(sitio)?;
    v.set_size(PhysicalSize::new((r.w as u32).saturating_sub(bordes.0), (r.h as u32).saturating_sub(bordes.1)))?;
    v.set_position(sitio)?;
    if maximizada {
        v.maximize()?;
    }
    Ok(())
}

/// Tiene que registrarse después de tauri-plugin-window-state, para actuar sobre lo que ese ya ha restaurado.
pub fn plugin<R: Runtime>(que: StateFlags) -> TauriPlugin<R> {
    Builder::new("ventana-principal")
        .on_window_ready(move |v| {
            if v.label() != ETIQUETA {
                return;
            }
            let _ = recolocar(&v);
            let (avisar, cambios) = mpsc::channel();
            let app = v.app_handle().clone();
            thread::spawn(move || guardar_al_parar(app, cambios, que));
            v.on_window_event(move |e| {
                if matches!(e, WindowEvent::Moved(_) | WindowEvent::Resized(_)) {
                    let _ = avisar.send(());
                }
            });
        })
        // El estado lo guarda ya el plugin al salir; el monitor, aquí.
        .on_event(|app, e| {
            if let RunEvent::Exit = e {
                guardar_monitor(app);
            }
        })
        .build()
}

#[cfg(test)]
mod tests {
    use super::*;

    const fn rect(x: i32, y: i32, w: i32, h: i32) -> Rect {
        Rect { x, y, w, h }
    }

    /// Principal de 2560x1440 y, a su izquierda y algo más arriba, uno de 1920x1080.
    const PRINCIPAL: Pantalla = Pantalla { total: rect(0, 0, 2560, 1440), trabajo: rect(0, 0, 2560, 1380) };
    const OTRO: Pantalla = Pantalla { total: rect(-1920, -200, 1920, 1080), trabajo: rect(-1920, -200, 1920, 1032) };
    const DOS: [Pantalla; 2] = [PRINCIPAL, OTRO];

    #[test]
    fn bien_puesta_no_se_toca() {
        let v = rect(-1700, -150, 1400, 900);
        assert_eq!(decidir(v, false, Some(OTRO.total), &DOS, 0, Some(1)), Ajuste::Nada);
        assert_eq!(decidir(v, false, None, &DOS, 0, Some(1)), Ajuste::Nada);
    }

    #[test]
    fn a_caballo_o_algo_salida_no_se_toca() {
        assert_eq!(decidir(rect(-700, 100, 1400, 700), false, Some(PRINCIPAL.total), &DOS, 0, Some(0)), Ajuste::Nada);
        assert_eq!(decidir(rect(2000, 900, 1400, 900), false, Some(PRINCIPAL.total), &DOS, 0, Some(0)), Ajuste::Nada);
        assert_eq!(decidir(rect(-8, -1, 1296, 1388), false, Some(PRINCIPAL.total), &DOS, 0, Some(0)), Ajuste::Nada);
    }

    #[test]
    fn fuera_de_todo_va_centrada_al_principal() {
        let centrada = Ajuste::Colocar(rect(580, 240, 1400, 900));
        assert_eq!(decidir(rect(5000, 100, 1400, 900), false, None, &DOS, 0, None), centrada);
        // Solo asoma una esquina, o la barra de título queda por encima de la pantalla.
        assert_eq!(decidir(rect(2550, 1370, 1400, 900), false, Some(PRINCIPAL.total), &DOS, 0, Some(0)), centrada);
        assert_eq!(decidir(rect(500, -300, 1400, 900), false, Some(PRINCIPAL.total), &DOS, 0, Some(0)), centrada);
    }

    #[test]
    fn sin_su_monitor_se_ve_entera_en_el_principal() {
        let solo = [PRINCIPAL];
        let centrada = Ajuste::Colocar(rect(580, 240, 1400, 900));
        assert_eq!(decidir(rect(-700, 100, 1400, 900), false, Some(OTRO.total), &solo, 0, Some(0)), centrada);
        // Si el plugin ya la dejó entera dentro, se queda.
        assert_eq!(decidir(rect(100, 100, 1400, 900), false, Some(OTRO.total), &solo, 0, Some(0)), Ajuste::Nada);
    }

    #[test]
    fn la_que_no_cabe_se_recorta() {
        let pequena = [Pantalla { total: rect(0, 0, 1366, 768), trabajo: rect(0, 0, 1366, 728) }];
        let v = rect(-200, -90, 1800, 900);
        assert_eq!(decidir(v, false, Some(OTRO.total), &pequena, 0, Some(0)), Ajuste::Colocar(rect(0, 0, 1366, 728)));
    }

    #[test]
    fn maximizada_vuelve_a_su_monitor() {
        // El plugin la dejó en el principal; la última vez estaba en el otro, con coordenadas negativas.
        let v = rect(375, 139, 1400, 900);
        assert_eq!(decidir(v, true, Some(OTRO.total), &DOS, 0, Some(0)), Ajuste::Colocar(rect(-1660, -134, 1400, 900)));
        assert_eq!(decidir(v, true, Some(PRINCIPAL.total), &DOS, 0, Some(0)), Ajuste::Nada);
        assert_eq!(decidir(v, true, None, &DOS, 0, Some(0)), Ajuste::Nada);
    }

    #[test]
    fn maximizada_sin_su_monitor_va_al_principal() {
        let tres = [PRINCIPAL, Pantalla { total: rect(2560, 0, 1920, 1080), trabajo: rect(2560, 0, 1920, 1032) }];
        let v = rect(2700, 50, 1400, 900);
        assert_eq!(decidir(v, true, Some(OTRO.total), &tres, 0, Some(1)), Ajuste::Colocar(rect(580, 240, 1400, 900)));
        assert_eq!(decidir(v, true, Some(OTRO.total), &tres, 0, Some(0)), Ajuste::Nada);
    }
}
