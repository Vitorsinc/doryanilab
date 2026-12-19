//! Llamadas a Windows: número de secuencia del portapapeles, ventana activa, mostrar el overlay sin
//! quitarle el foco al juego y abrir enlaces en el navegador. En otros sistemas hay versiones vacías
//! para que el proyecto compile (la app solo se distribuye para Windows).

#[cfg(windows)]
mod imp {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::System::DataExchange::GetClipboardSequenceNumber;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowLongPtrW, GetWindowTextW, SetWindowLongPtrW, SetWindowPos, ShowWindow,
        GWL_EXSTYLE, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_SHOWWINDOW, SW_HIDE, SW_SHOWNOACTIVATE,
        SW_SHOWNORMAL, WS_EX_NOACTIVATE,
    };

    /// true si hay pulsada alguna tecla que no sea Ctrl, Alt, Shift, Windows ni C. Sirve para reconocer las
    /// copias que hacen otras herramientas (p. ej. PoE Overlay II copia el item mientras mantienes Alt+E).
    /// Solo consulta el estado del teclado; no envía nada al juego.
    pub fn otra_tecla_pulsada() -> bool {
        const PERMITIDAS: [i32; 12] = [0x10, 0x11, 0x12, 0x14, 0x5B, 0x5C, 0xA0, 0xA1, 0xA2, 0xA3, 0xA4, 0xA5];
        (0x08..=0xFE).filter(|vk| *vk != 0x43 && !PERMITIDAS.contains(vk)).any(|vk| {
            // SAFETY: GetAsyncKeyState solo lee el estado de una tecla virtual.
            (unsafe { GetAsyncKeyState(vk) } as u16) & 0x8000 != 0
        })
    }

    /// Cambia cada vez que algún programa escribe en el portapapeles. Leerlo no lee el portapapeles.
    pub fn secuencia_portapapeles() -> u32 {
        unsafe { GetClipboardSequenceNumber() }
    }

    /// Título de la ventana que tiene el foco (el juego se llama "Path of Exile 2").
    pub fn titulo_ventana_activa() -> String {
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.is_null() {
                return String::new();
            }
            let mut buf = [0u16; 256];
            let n = GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32);
            String::from_utf16_lossy(&buf[..n.max(0) as usize])
        }
    }

    /// Marca la ventana para que nunca se active: los clics funcionan pero el teclado sigue en el juego.
    pub fn no_activar(hwnd: isize, activo: bool) {
        unsafe {
            let h = hwnd as HWND;
            let ex = GetWindowLongPtrW(h, GWL_EXSTYLE);
            let nuevo = if activo { ex | WS_EX_NOACTIVATE as isize } else { ex & !(WS_EX_NOACTIVATE as isize) };
            SetWindowLongPtrW(h, GWL_EXSTYLE, nuevo);
        }
    }

    /// Muestra la ventana encima de todo sin quitarle el foco al juego.
    pub fn mostrar_sin_foco(hwnd: isize) {
        unsafe {
            let h = hwnd as HWND;
            ShowWindow(h, SW_SHOWNOACTIVATE);
            SetWindowPos(h, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW);
        }
    }

    /// Oculta la ventana. Hace falta porque `mostrar_sin_foco` la muestra por fuera de Tauri, que sigue
    /// creyéndola oculta y entonces ignora su propio `hide()`.
    pub fn ocultar(hwnd: isize) {
        unsafe {
            ShowWindow(hwnd as HWND, SW_HIDE);
        }
    }

    pub fn abrir_en_navegador(url: &str) {
        let ancho: Vec<u16> = url.encode_utf16().chain(std::iter::once(0)).collect();
        let verbo: Vec<u16> = "open".encode_utf16().chain(std::iter::once(0)).collect();
        unsafe {
            ShellExecuteW(std::ptr::null_mut(), verbo.as_ptr(), ancho.as_ptr(), std::ptr::null(), std::ptr::null(), SW_SHOWNORMAL);
        }
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn otra_tecla_pulsada() -> bool {
        false
    }
    pub fn secuencia_portapapeles() -> u32 {
        0
    }
    pub fn titulo_ventana_activa() -> String {
        String::new()
    }
    pub fn no_activar(_hwnd: isize, _activo: bool) {}
    pub fn mostrar_sin_foco(_hwnd: isize) {}
    pub fn ocultar(_hwnd: isize) {}
    pub fn abrir_en_navegador(url: &str) {
        let _ = std::process::Command::new("xdg-open").arg(url).spawn();
    }
}

pub use imp::*;

/// true si la ventana activa es el juego.
pub fn juego_activo() -> bool {
    let t = titulo_ventana_activa();
    t == "Path of Exile 2" || t.starts_with("Path of Exile")
}
