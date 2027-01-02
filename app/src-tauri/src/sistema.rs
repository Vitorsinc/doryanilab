//! Llamadas a Windows: número de secuencia del portapapeles, ventana activa, mostrar el overlay sin
//! quitarle el foco al juego y abrir enlaces en el navegador. En otros sistemas hay versiones vacías
//! para que el proyecto compile (la app solo se distribuye para Windows).

#[cfg(windows)]
mod imp {
    use windows_sys::Win32::Foundation::{LocalFree, HWND, POINT, RECT};
    use windows_sys::Win32::Security::Cryptography::{CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB};
    use windows_sys::Win32::Graphics::Gdi::{
        BitBlt, ClientToScreen, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, ReleaseDC, SelectObject, BITMAPINFO,
        BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, SRCCOPY,
    };
    use windows_sys::Win32::System::Diagnostics::Debug::MessageBeep;
    use windows_sys::Win32::System::DataExchange::GetClipboardSequenceNumber;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, MapVirtualKeyW, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, MAPVK_VK_TO_VSC,
    };
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetAncestor, GetClassNameW, GetClientRect, GetCursorPos, GetForegroundWindow, GetSystemMetrics, GetWindowLongPtrW, WindowFromPoint, GA_ROOT, SM_SWAPBUTTON, GetWindowTextW, SetForegroundWindow, SetWindowLongPtrW, SetWindowPos, ShowWindow,
        GWL_EXSTYLE, HWND_TOPMOST, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SWP_SHOWWINDOW, SW_HIDE, SW_SHOWNOACTIVATE,
        SW_SHOWNORMAL, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TRANSPARENT,
    };

    /// true si hay pulsada alguna tecla que delate una copia hecha por otra herramienta (p. ej. PoE Overlay II copia
    /// el item mientras mantienes Alt+E). Solo consulta el estado del teclado; no envía nada al juego.
    pub fn otra_tecla_pulsada() -> bool {
        // SAFETY: GetAsyncKeyState solo lee el estado de una tecla virtual.
        let pulsada = |vk: i32| (unsafe { GetAsyncKeyState(vk) } as u16) & 0x8000 != 0;
        let con_alt = pulsada(0x12);
        (0x08..=0xFE).any(|vk| super::tecla_ajena(vk, con_alt) && pulsada(vk))
    }

    fn tecla(vk: u16, soltar: bool) -> INPUT {
        // SAFETY: MapVirtualKeyW solo traduce un código de tecla.
        let scan = unsafe { MapVirtualKeyW(vk as u32, MAPVK_VK_TO_VSC) } as u16;
        let ki = KEYBDINPUT { wVk: vk, wScan: scan, dwFlags: if soltar { KEYEVENTF_KEYUP } else { 0 }, time: 0, dwExtraInfo: 0 };
        INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki } }
    }

    /// Envía UN Ctrl+C a la ventana activa (quien llama comprueba que es el juego). Se tienen en cuenta los
    /// modificadores que el usuario mantiene por su atajo: Ctrl no se repite ni se suelta, Shift se suelta porque
    /// cambiaría la copia, y con Alt el juego hace su copia avanzada, que la app también entiende.
    pub fn enviar_copia() {
        const SHIFTS: [u16; 2] = [0xA0, 0xA1];
        const CTRL: u16 = 0x11;
        const C: u16 = 0x43;
        // SAFETY: GetAsyncKeyState solo lee el estado de una tecla virtual.
        let pulsada = |vk: u16| (unsafe { GetAsyncKeyState(vk as i32) } as u16) & 0x8000 != 0;
        let mut teclas: Vec<INPUT> = SHIFTS.into_iter().filter(|vk| pulsada(*vk)).map(|vk| tecla(vk, true)).collect();
        let con_ctrl = pulsada(CTRL);
        if !con_ctrl {
            teclas.push(tecla(CTRL, false));
        }
        teclas.push(tecla(C, false));
        teclas.push(tecla(C, true));
        if !con_ctrl {
            teclas.push(tecla(CTRL, true));
        }
        // SAFETY: puntero y longitud corresponden al vector, que vive durante la llamada.
        unsafe {
            SendInput(teclas.len() as u32, teclas.as_ptr(), std::mem::size_of::<INPUT>() as i32);
        }
    }

    /// Abre el chat del juego, pega el portapapeles y lo envía. Todo va en una sola llamada para que ninguna tecla que
    /// el usuario mantenga (moverse con WASD…) se cuele en medio. `limpiar`: borra antes el prefijo de canal que el chat
    /// deja escrito; los comandos y los whispers lo sustituyen solos.
    pub fn pegar_en_chat(limpiar: bool) {
        const MODIFICADORES: [u16; 8] = [0xA0, 0xA1, 0xA2, 0xA3, 0xA4, 0xA5, 0x5B, 0x5C];
        const CTRL: u16 = 0x11;
        const INTRO: u16 = 0x0D;
        const A: u16 = 0x41;
        const V: u16 = 0x56;
        // Los modificadores del atajo cambiarían el significado de Intro (Ctrl+Intro responde al último whisper).
        // SAFETY: GetAsyncKeyState solo lee el estado de una tecla virtual.
        let pulsada = |vk: u16| (unsafe { GetAsyncKeyState(vk as i32) } as u16) & 0x8000 != 0;
        let mut teclas: Vec<INPUT> = MODIFICADORES.into_iter().filter(|vk| pulsada(*vk)).map(|vk| tecla(vk, true)).collect();
        let pulsacion = |vk| [tecla(vk, false), tecla(vk, true)];
        teclas.extend(pulsacion(INTRO));
        teclas.push(tecla(CTRL, false));
        if limpiar {
            teclas.extend(pulsacion(A));
        }
        teclas.extend(pulsacion(V));
        teclas.push(tecla(CTRL, true));
        teclas.extend(pulsacion(INTRO));
        // SAFETY: puntero y longitud corresponden al vector, que vive durante la llamada.
        unsafe {
            SendInput(teclas.len() as u32, teclas.as_ptr(), std::mem::size_of::<INPUT>() as i32);
        }
    }

    /// Cambia cada vez que algún programa escribe en el portapapeles. Leerlo no lee el portapapeles.
    /// Aviso sonoro del sistema: confirma la captura sin tapar el juego con una ventana.
    pub fn pitido() {
        unsafe { MessageBeep(0x40) };
    }

    /// Copia una zona de la pantalla en píxeles RGB (3 bytes por píxel, de arriba abajo).
    pub fn capturar(x: i32, y: i32, ancho: i32, alto: i32) -> Option<Vec<u8>> {
        Some(capturar_bgra(x, y, ancho, alto)?.chunks_exact(4).flat_map(|p| [p[2], p[1], p[0]]).collect())
    }

    /// Como `capturar`, pero con los píxeles como los da Windows (azul, verde, rojo y un byte sin uso): es más rápido.
    /// Si el usuario activó WGC, intenta capturar primero el HWND activo sin el overlay y hace respaldo automático a GDI.
    pub fn capturar_bgra(x: i32, y: i32, ancho: i32, alto: i32) -> Option<Vec<u8>> {
        if ancho <= 0 || alto <= 0 || ancho > 16384 || alto > 16384 {
            return None;
        }
        if crate::sistema::usar_wgc() {
            let hwnd = ventana_activa();
            if let Some(bgra) = crate::captura_wgc::capturar_ventana_bgra(hwnd, x, y, ancho, alto) {
                return Some(bgra);
            }
        }
        capturar_bgra_gdi(x, y, ancho, alto)
    }

    fn capturar_bgra_gdi(x: i32, y: i32, ancho: i32, alto: i32) -> Option<Vec<u8>> {
        let mut bgra = vec![0u8; ancho as usize * alto as usize * 4];
        let lineas = unsafe {
            let pantalla = GetDC(std::ptr::null_mut());
            if pantalla.is_null() {
                return None;
            }
            let memoria = CreateCompatibleDC(pantalla);
            let mapa = CreateCompatibleBitmap(pantalla, ancho, alto);
            let anterior = SelectObject(memoria, mapa);
            let copiado = BitBlt(memoria, 0, 0, ancho, alto, pantalla, x, y, SRCCOPY) != 0;
            // GetDIBits exige que el mapa de bits no esté seleccionado.
            SelectObject(memoria, anterior);
            let mut info: BITMAPINFO = std::mem::zeroed();
            info.bmiHeader = BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: ancho,
                biHeight: -alto, // negativo: la primera fila es la de arriba
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB,
                ..std::mem::zeroed()
            };
            let lineas = if copiado {
                GetDIBits(memoria, mapa, 0, alto as u32, bgra.as_mut_ptr().cast(), &mut info, DIB_RGB_COLORS)
            } else {
                0
            };
            DeleteObject(mapa);
            DeleteDC(memoria);
            ReleaseDC(std::ptr::null_mut(), pantalla);
            lineas
        };
        (lineas == alto).then_some(bgra)
    }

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

    /// Clase de la ventana que tiene el foco: dice de qué programa es aunque el título engañe.
    pub fn clase_ventana_activa() -> String {
        // SAFETY: el búfer y su longitud corresponden; si la ventana ya no existe, la llamada devuelve 0.
        unsafe {
            let mut buf = [0u16; 128];
            let n = GetClassNameW(GetForegroundWindow(), buf.as_mut_ptr(), buf.len() as i32);
            String::from_utf16_lossy(&buf[..n.max(0) as usize])
        }
    }

    /// Zona de juego (x, y, ancho, alto en px físicos) de la ventana activa.
    pub fn rect_ventana_activa() -> Option<(i32, i32, i32, i32)> {
        unsafe {
            let hwnd = GetForegroundWindow();
            let mut r = RECT { left: 0, top: 0, right: 0, bottom: 0 };
            let mut p = POINT { x: 0, y: 0 };
            if hwnd.is_null() || GetClientRect(hwnd, &mut r) == 0 || ClientToScreen(hwnd, &mut p) == 0 {
                return None;
            }
            (r.right > 0 && r.bottom > 0).then_some((p.x, p.y, r.right, r.bottom))
        }
    }

    pub fn ventana_activa() -> isize {
        // SAFETY: sin parámetros; devuelve 0 si no hay ventana activa.
        unsafe { GetForegroundWindow() as isize }
    }

    /// Le da el teclado a una ventana. Windows solo lo permite si ahora lo tiene la app.
    pub fn activar(hwnd: isize) {
        // SAFETY: si la ventana ya no existe, la llamada solo falla.
        unsafe {
            SetForegroundWindow(hwnd as HWND);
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

    /// Deja pasar los clics a la ventana de debajo o los atrapa sin tocar los demás estilos de la ventana. Hace falta
    /// en la capa de etiquetas: `set_ignore_cursor_events` de Tauri rehace los estilos desde sus banderas y la oculta,
    /// porque se enseñó con `mostrar_sin_foco` y Tauri sigue creyéndola oculta.
    pub fn ignorar_raton(hwnd: isize, ignorar: bool) {
        unsafe {
            let h = hwnd as HWND;
            let ex = GetWindowLongPtrW(h, GWL_EXSTYLE);
            let capa = (WS_EX_TRANSPARENT | WS_EX_LAYERED) as isize;
            let nuevo = if ignorar { ex | capa } else { ex & !capa };
            SetWindowLongPtrW(h, GWL_EXSTYLE, nuevo);
            // Los estilos extendidos como WS_EX_TRANSPARENT no se aplican hasta rehacer el marco.
            SetWindowPos(h, std::ptr::null_mut(), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
        }
    }

    /// Posición del ratón en la pantalla, en píxeles físicos.
    pub fn raton() -> Option<(i32, i32)> {
        let mut p = POINT { x: 0, y: 0 };
        // SAFETY: solo escribe en `p`.
        (unsafe { GetCursorPos(&mut p) } != 0).then_some((p.x, p.y))
    }

    /// Ventana raíz que hay en ese punto de la pantalla (0 si ninguna).
    pub fn ventana_en((x, y): (i32, i32)) -> isize {
        // SAFETY: solo consulta qué ventana hay en ese punto.
        unsafe { GetAncestor(WindowFromPoint(POINT { x, y }), GA_ROOT) as isize }
    }

    /// true si en ese punto se ve la ventana activa: no la tapa otra que reciba clics.
    pub fn se_ve_la_activa(punto: (i32, i32)) -> bool {
        ventana_en(punto) == ventana_activa()
    }

    /// true mientras se mantiene pulsado el botón principal del ratón (el derecho, si el usuario los tiene cambiados).
    pub fn boton_principal() -> bool {
        // SAFETY: solo lee el estado del ratón.
        unsafe {
            let vk = if GetSystemMetrics(SM_SWAPBUTTON) != 0 { 0x02 } else { 0x01 };
            (GetAsyncKeyState(vk) as u16) & 0x8000 != 0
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

    /// Cifra unos datos con la cuenta de Windows del usuario (DPAPI): solo se descifran con esa misma cuenta.
    pub fn cifrar(datos: &[u8]) -> Option<Vec<u8>> {
        dpapi(datos, true)
    }

    /// Lo contrario de `cifrar`. None si los datos están dañados o los cifró otra cuenta.
    pub fn descifrar(datos: &[u8]) -> Option<Vec<u8>> {
        dpapi(datos, false)
    }

    fn dpapi(datos: &[u8], cifrar: bool) -> Option<Vec<u8>> {
        let entrada = CRYPT_INTEGER_BLOB { cbData: datos.len().try_into().ok()?, pbData: datos.as_ptr().cast_mut() };
        let mut salida = CRYPT_INTEGER_BLOB { cbData: 0, pbData: std::ptr::null_mut() };
        // SAFETY: `entrada` apunta a `datos`, que Windows solo lee. `salida` la reserva Windows: se copia y se libera una vez.
        unsafe {
            let bien = if cifrar {
                CryptProtectData(&entrada, std::ptr::null(), std::ptr::null(), std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut salida)
            } else {
                CryptUnprotectData(&entrada, std::ptr::null_mut(), std::ptr::null(), std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut salida)
            };
            if bien == 0 || salida.pbData.is_null() {
                return None;
            }
            let copia = std::slice::from_raw_parts(salida.pbData, salida.cbData as usize).to_vec();
            LocalFree(salida.pbData.cast());
            Some(copia)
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
    pub fn enviar_copia() {}
    pub fn pegar_en_chat(_limpiar: bool) {}
    pub fn otra_tecla_pulsada() -> bool {
        false
    }
    pub fn secuencia_portapapeles() -> u32 {
        0
    }
    pub fn titulo_ventana_activa() -> String {
        String::new()
    }
    pub fn clase_ventana_activa() -> String {
        String::new()
    }
    pub fn rect_ventana_activa() -> Option<(i32, i32, i32, i32)> {
        None
    }
    pub fn no_activar(_hwnd: isize, _activo: bool) {}
    pub fn ignorar_raton(_hwnd: isize, _ignorar: bool) {}
    pub fn ventana_activa() -> isize {
        0
    }
    pub fn activar(_hwnd: isize) {}
    pub fn raton() -> Option<(i32, i32)> {
        None
    }
    pub fn ventana_en(_punto: (i32, i32)) -> isize {
        0
    }
    pub fn se_ve_la_activa(_punto: (i32, i32)) -> bool {
        false
    }
    pub fn boton_principal() -> bool {
        false
    }
    pub fn mostrar_sin_foco(_hwnd: isize) {}
    pub fn ocultar(_hwnd: isize) {}
    pub fn abrir_en_navegador(url: &str) {
        let _ = std::process::Command::new("xdg-open").arg(url).spawn();
    }
    pub fn pitido() {}
    pub fn cifrar(_datos: &[u8]) -> Option<Vec<u8>> {
        None
    }
    pub fn descifrar(_datos: &[u8]) -> Option<Vec<u8>> {
        None
    }
    pub fn capturar_bgra(_x: i32, _y: i32, _ancho: i32, _alto: i32) -> Option<Vec<u8>> {
        None
    }
    pub fn capturar(_x: i32, _y: i32, _ancho: i32, _alto: i32) -> Option<Vec<u8>> {
        None
    }
}

pub use imp::*;

static USAR_WGC: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

pub fn set_usar_wgc(activo: bool) {
    USAR_WGC.store(activo, std::sync::atomic::Ordering::Relaxed);
}

pub fn usar_wgc() -> bool {
    USAR_WGC.load(std::sync::atomic::Ordering::Relaxed)
}

/// Teclas que no forman parte de un Ctrl+C hecho a mano: todas menos los modificadores, la C y WASD, que se mantienen
/// para moverse. Con Alt, WASD sí cuentan: es el atajo de otra herramienta (Alt+D…).
#[cfg_attr(not(windows), allow(dead_code))]
fn tecla_ajena(vk: i32, con_alt: bool) -> bool {
    const PERMITIDAS: [i32; 13] = [0x10, 0x11, 0x12, 0x14, 0x43, 0x5B, 0x5C, 0xA0, 0xA1, 0xA2, 0xA3, 0xA4, 0xA5];
    const WASD: [i32; 4] = [0x57, 0x41, 0x53, 0x44];
    !PERMITIDAS.contains(&vk) && (con_alt || !WASD.contains(&vk))
}

/// true si la ventana activa es el juego.
pub fn juego_activo() -> bool {
    let titulo = titulo_ventana_activa();
    titulo.starts_with("Path of Exile") && es_el_juego(&titulo, &clase_ventana_activa())
}

/// Un navegador («Path of Exile 2 - Google Chrome») o la carpeta «Path of Exile 2» de Documentos no son el juego.
/// GeForce NOW sí: añade su nombre al título.
fn es_el_juego(titulo: &str, clase: &str) -> bool {
    const OTROS_PROGRAMAS: [&str; 3] = ["CabinetWClass", "Chrome_WidgetWin_1", "MozillaWindowClass"];
    let titulo = titulo.trim();
    let resto = titulo.strip_prefix("Path of Exile 2").or_else(|| titulo.strip_prefix("Path of Exile"));
    resto.is_some_and(|r| r.is_empty() || (r.ends_with("GeForce NOW") && !r.contains(" - "))) && !OTROS_PROGRAMAS.contains(&clase)
}

/// Zona de juego si el juego es la ventana activa.
pub fn rect_juego_activo() -> Option<(i32, i32, i32, i32)> {
    if juego_activo() {
        rect_ventana_activa()
    } else {
        None
    }
}

#[cfg(test)]
mod pruebas {
    use super::{es_el_juego, tecla_ajena};

    #[test]
    fn solo_el_juego_cuenta_como_juego() {
        const JUEGO: &str = "POEWindowClass";
        assert!(es_el_juego("Path of Exile 2", JUEGO));
        assert!(es_el_juego("Path of Exile", JUEGO));
        assert!(es_el_juego("Path of Exile 2 on GeForce NOW", "CEFCLIENT"));
        assert!(!es_el_juego("Path of Exile 2 - Google Chrome", "Chrome_WidgetWin_1"));
        assert!(!es_el_juego("Path of Exile 2 on GeForce NOW - Google Chrome", "Chrome_WidgetWin_1"));
        assert!(!es_el_juego("Path of Exile 2 Wiki — Mozilla Firefox", "MozillaWindowClass"));
        assert!(!es_el_juego("Path of Exile 2", "CabinetWClass"));
        assert!(!es_el_juego("Path of Building", JUEGO));
    }

    #[test]
    fn moverse_con_wasd_no_parece_otra_herramienta() {
        for vk in [0x57, 0x41, 0x53, 0x44] {
            assert!(!tecla_ajena(vk, false));
            assert!(tecla_ajena(vk, true));
        }
        assert!(!tecla_ajena(0x43, false) && !tecla_ajena(0x11, false));
        assert!(tecla_ajena(0x45, false)); // E
    }
}
