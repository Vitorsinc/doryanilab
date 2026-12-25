//! Atajos con una tecla que el juego también usa (Alt+D con WASD, Ctrl+Q…). `RegisterHotKey` avisa a la app, pero no
//! impide que el juego vea la tecla: el personaje se mueve, el stash se cierra o el item deja de estar bajo el ratón y
//! la copia no llega. Un gancho de teclado se queda con esa pulsación antes que el juego. No envía ninguna tecla.
//! Solo existe con el juego delante, y solo se queda con las combinaciones del usuario: lo demás pasa sin tocarlo ni
//! guardarlo. Los atajos siguen también registrados, así que si el gancho falla funcionan como siempre.

use std::sync::Mutex;

use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{Modifiers, Shortcut};

const CTRL: u8 = 1;
const ALT: u8 = 2;
const SHIFT: u8 = 4;
const WIN: u8 = 8;

#[derive(Clone, Copy, Debug, PartialEq)]
struct Combo {
    vk: u16,
    mods: u8,
}

/// None = se deja solo en `RegisterHotKey`: las teclas sueltas (F8, Esc…) y las que no son letras, números, flechas o
/// espacio. Con Shift como único modificador tampoco: se mantiene pulsado mientras se juega.
fn combo(atajo: &Shortcut) -> Option<Combo> {
    let mut mods = 0;
    for (m, bit) in [(Modifiers::CONTROL, CTRL), (Modifiers::ALT, ALT), (Modifiers::SHIFT, SHIFT), (Modifiers::SUPER, WIN)] {
        if atajo.mods.contains(m) {
            mods |= bit;
        }
    }
    if mods & !SHIFT == 0 {
        return None;
    }
    let codigo = atajo.key.to_string();
    let vk = match codigo.as_str() {
        "Space" => 0x20,
        "ArrowLeft" => 0x25,
        "ArrowUp" => 0x26,
        "ArrowRight" => 0x27,
        "ArrowDown" => 0x28,
        // El código virtual de letras y números es su propio carácter.
        c => match c.strip_prefix("Key").or_else(|| c.strip_prefix("Digit"))?.as_bytes() {
            [b] => u16::from(*b),
            _ => return None,
        },
    };
    Some(Combo { vk, mods })
}

#[derive(Debug, PartialEq)]
enum Paso {
    Dejar,
    Tragar,
    /// Se traga y además es una pulsación nueva del atajo con este índice.
    Pulsado(usize),
}

/// Decide qué hacer con cada tecla. Separado de Windows para poder probarlo.
#[cfg_attr(not(windows), allow(dead_code))]
struct Filtro {
    combos: Vec<Combo>,
    /// Teclas cuya pulsación no ha visto el juego: tampoco debe ver sus repeticiones ni que se sueltan.
    tragadas: Vec<u16>,
}

#[cfg_attr(not(windows), allow(dead_code))]
impl Filtro {
    fn new(combos: Vec<Combo>) -> Self {
        Self { combos, tragadas: Vec::new() }
    }

    fn evento(&mut self, vk: u16, suelta: bool, mods: impl FnOnce() -> u8, en_juego: impl FnOnce() -> bool) -> Paso {
        if let Some(i) = self.tragadas.iter().position(|t| *t == vk) {
            if suelta {
                self.tragadas.swap_remove(i);
            }
            return Paso::Tragar;
        }
        if suelta || !self.combos.iter().any(|c| c.vk == vk) {
            return Paso::Dejar;
        }
        let mods = mods();
        match self.combos.iter().position(|c| *c == Combo { vk, mods }) {
            Some(i) if en_juego() => {
                self.tragadas.push(vk);
                Paso::Pulsado(i)
            }
            _ => Paso::Dejar,
        }
    }
}

/// Gancho en marcha y los atajos con los que se puso.
#[derive(Default)]
pub struct Teclas(Mutex<Option<(Vec<Shortcut>, imp::Gancho)>>);

/// Pone, cambia o quita el gancho según los atajos y si el juego está delante. Se llama desde el hilo principal.
pub fn sincronizar(app: &AppHandle) {
    let (atajos, combos): (Vec<Shortcut>, Vec<Combo>) = if crate::sistema::juego_activo() {
        crate::atajos_en_juego(app).into_iter().filter_map(|a| combo(&a).map(|c| (a, c))).unzip()
    } else {
        Default::default()
    };
    let teclas = app.state::<Teclas>();
    let mut puesto = teclas.0.lock().unwrap();
    if puesto.as_ref().map_or(atajos.is_empty(), |(a, _)| *a == atajos) {
        return;
    }
    *puesto = None;
    if atajos.is_empty() {
        return;
    }
    let (app2, lista) = (app.clone(), atajos.clone());
    let avisar = move |i: usize| {
        let (app3, atajo) = (app2.clone(), lista[i]);
        let _ = app2.run_on_main_thread(move || crate::atajo_pulsado(&app3, &atajo));
    };
    *puesto = imp::Gancho::poner(combos, avisar, crate::sistema::juego_activo).map(|g| (atajos, g));
}

#[cfg(windows)]
mod imp {
    use super::{Combo, Filtro, Paso, ALT, CTRL, SHIFT, WIN};
    use std::cell::RefCell;
    use std::sync::mpsc;
    use std::thread;
    use windows_sys::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::System::Threading::GetCurrentThreadId;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, GetMessageW, PostThreadMessageW, SetWindowsHookExW, UnhookWindowsHookEx, HC_ACTION, KBDLLHOOKSTRUCT, LLKHF_UP, MSG,
        WH_KEYBOARD_LL, WM_QUIT,
    };

    struct Datos {
        filtro: Filtro,
        avisar: Box<dyn Fn(usize)>,
        en_juego: fn() -> bool,
    }

    thread_local! {
        /// Windows llama al gancho en el mismo hilo que lo puso.
        static DATOS: RefCell<Option<Datos>> = const { RefCell::new(None) };
    }

    fn modificadores() -> u8 {
        // SAFETY: GetAsyncKeyState solo lee el estado de una tecla virtual.
        let pulsada = |vk: i32| (unsafe { GetAsyncKeyState(vk) } as u16) & 0x8000 != 0;
        [(0x11, CTRL), (0x12, ALT), (0x10, SHIFT), (0x5B, WIN), (0x5C, WIN)].into_iter().filter(|(vk, _)| pulsada(*vk)).fold(0, |m, (_, bit)| m | bit)
    }

    unsafe extern "system" fn gancho(codigo: i32, w: WPARAM, l: LPARAM) -> LRESULT {
        if codigo == HC_ACTION as i32 {
            // SAFETY: con HC_ACTION, Windows pasa en `l` un KBDLLHOOKSTRUCT válido durante la llamada.
            let t = unsafe { &*(l as *const KBDLLHOOKSTRUCT) };
            let tragar = DATOS.with(|d| {
                let Ok(mut d) = d.try_borrow_mut() else { return false };
                let Some(d) = d.as_mut() else { return false };
                match d.filtro.evento(t.vkCode as u16, t.flags & LLKHF_UP != 0, modificadores, d.en_juego) {
                    Paso::Dejar => false,
                    Paso::Tragar => true,
                    Paso::Pulsado(i) => {
                        (d.avisar)(i);
                        true
                    }
                }
            });
            if tragar {
                return 1;
            }
        }
        // SAFETY: se pasan los mismos argumentos que ha dado Windows.
        unsafe { CallNextHookEx(std::ptr::null_mut(), codigo, w, l) }
    }

    /// Gancho de teclado con su propio hilo; se quita al soltarlo.
    pub struct Gancho(u32);

    impl Gancho {
        /// None si Windows no deja ponerlo.
        pub(super) fn poner(combos: Vec<Combo>, avisar: impl Fn(usize) + Send + 'static, en_juego: fn() -> bool) -> Option<Self> {
            let (tx, rx) = mpsc::channel();
            thread::spawn(move || {
                DATOS.with(|d| *d.borrow_mut() = Some(Datos { filtro: Filtro::new(combos), avisar: Box::new(avisar), en_juego }));
                // SAFETY: el gancho se quita al acabar el hilo que lo pone, que atiende sus mensajes mientras tanto.
                unsafe {
                    let h = SetWindowsHookExW(WH_KEYBOARD_LL, Some(gancho), GetModuleHandleW(std::ptr::null()), 0);
                    // Ponerlo ya crea la cola de mensajes del hilo: el WM_QUIT de `drop` no se pierde.
                    let _ = tx.send((!h.is_null()).then(|| GetCurrentThreadId()));
                    if h.is_null() {
                        return;
                    }
                    let mut m: MSG = std::mem::zeroed();
                    while GetMessageW(&mut m, std::ptr::null_mut(), 0, 0) > 0 {}
                    UnhookWindowsHookEx(h);
                }
            });
            rx.recv().ok().flatten().map(Self)
        }
    }

    impl Drop for Gancho {
        fn drop(&mut self) {
            // SAFETY: solo pide al hilo del gancho que termine.
            unsafe { PostThreadMessageW(self.0, WM_QUIT, 0, 0) };
        }
    }
}

#[cfg(not(windows))]
mod imp {
    pub struct Gancho;

    impl Gancho {
        pub(super) fn poner(_: Vec<super::Combo>, _: impl Fn(usize) + Send + 'static, _: fn() -> bool) -> Option<Self> {
            None
        }
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;

    const D: u16 = 0x44;

    fn de(texto: &str) -> Option<Combo> {
        combo(&texto.parse().unwrap())
    }

    #[test]
    fn solo_las_combinaciones_con_teclas_del_juego() {
        assert_eq!(de("Alt+KeyD"), Some(Combo { vk: D, mods: ALT }));
        assert_eq!(de("Ctrl+Shift+KeyW"), Some(Combo { vk: 0x57, mods: CTRL | SHIFT }));
        assert_eq!(de("Ctrl+Digit1"), Some(Combo { vk: 0x31, mods: CTRL }));
        assert_eq!(de("Alt+ArrowUp"), Some(Combo { vk: 0x26, mods: ALT }));
        for suelta in ["F8", "Escape", "KeyD", "Shift+KeyD", "Ctrl+F5"] {
            assert_eq!(de(suelta), None, "{suelta}");
        }
    }

    #[test]
    fn el_juego_no_ve_el_atajo_ni_cuando_se_suelta() {
        let mut f = Filtro::new(vec![Combo { vk: D, mods: ALT }]);
        assert_eq!(f.evento(D, false, || ALT, || true), Paso::Pulsado(0));
        // Mantenerla no repite el atajo, y soltar Alt antes que la D no la deja pasar.
        assert_eq!(f.evento(D, false, || ALT, || true), Paso::Tragar);
        assert_eq!(f.evento(D, false, || 0, || true), Paso::Tragar);
        assert_eq!(f.evento(D, true, || 0, || true), Paso::Tragar);
        // La siguiente pulsación vuelve a mover al personaje.
        assert_eq!(f.evento(D, false, || 0, || true), Paso::Dejar);
        assert_eq!(f.evento(D, true, || 0, || true), Paso::Dejar);
    }

    #[test]
    fn lo_que_no_es_el_atajo_pasa() {
        let mut f = Filtro::new(vec![Combo { vk: D, mods: ALT }]);
        assert_eq!(f.evento(D, false, || CTRL | ALT, || true), Paso::Dejar);
        assert_eq!(f.evento(0x57, false, || ALT, || true), Paso::Dejar);
        assert_eq!(f.evento(D, false, || ALT, || false), Paso::Dejar);
        // Si ya se andaba con la D antes de pulsar Alt, el juego tiene que ver que se suelta.
        assert_eq!(f.evento(D, true, || ALT, || true), Paso::Dejar);
    }

    /// Con teclas de verdad: qué ve un juego que lee el teclado directamente (Raw Input o GetAsyncKeyState). Pulsa F24
    /// en todo el sistema, así que solo corre en los servidores de GitHub.
    #[cfg(windows)]
    #[test]
    fn el_gancho_oculta_la_tecla_y_registrar_el_atajo_no() {
        use std::sync::atomic::{AtomicU32, Ordering};
        use std::sync::Arc;
        use std::time::{Duration, Instant};
        use windows_sys::Win32::UI::Input::KeyboardAndMouse::*;
        use windows_sys::Win32::UI::Input::{RegisterRawInputDevices, RAWINPUTDEVICE, RIDEV_INPUTSINK};
        use windows_sys::Win32::UI::WindowsAndMessaging::*;

        if std::env::var_os("GITHUB_ACTIONS").is_none() {
            return;
        }
        const F24: u16 = 0x87;

        /// (Raw Input, GetAsyncKeyState, WM_HOTKEY) tras pulsar y soltar F24.
        fn pulsar() -> (bool, bool, bool) {
            let (mut raw, mut atajo) = (false, false);
            let mut enviar = |bandera: u32| {
                let ki = KEYBDINPUT { wVk: F24, wScan: 0, dwFlags: bandera, time: 0, dwExtraInfo: 0 };
                let tecla = INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki } };
                assert_eq!(unsafe { SendInput(1, &tecla, std::mem::size_of::<INPUT>() as i32) }, 1);
                let fin = Instant::now() + Duration::from_millis(300);
                while Instant::now() < fin {
                    unsafe {
                        let mut m: MSG = std::mem::zeroed();
                        while PeekMessageW(&mut m, std::ptr::null_mut(), 0, 0, PM_REMOVE) != 0 {
                            raw |= m.message == WM_INPUT;
                            atajo |= m.message == WM_HOTKEY;
                            DispatchMessageW(&m);
                        }
                    }
                    std::thread::sleep(Duration::from_millis(5));
                }
            };
            enviar(0);
            let abajo = (unsafe { GetAsyncKeyState(F24 as i32) } as u16) & 0x8000 != 0;
            enviar(KEYEVENTF_KEYUP);
            (raw, abajo, atajo)
        }

        let clase: Vec<u16> = "STATIC\0".encode_utf16().collect();
        unsafe {
            let nulo = std::ptr::null_mut;
            let v = CreateWindowExW(0, clase.as_ptr(), clase.as_ptr(), WS_OVERLAPPED, 0, 0, 0, 0, nulo(), nulo(), nulo(), std::ptr::null());
            assert!(!v.is_null());
            let teclado = RAWINPUTDEVICE { usUsagePage: 1, usUsage: 6, dwFlags: RIDEV_INPUTSINK, hwndTarget: v };
            assert_ne!(RegisterRawInputDevices(&teclado, 1, std::mem::size_of::<RAWINPUTDEVICE>() as u32), 0);
            assert_eq!(pulsar(), (true, true, false), "sin atajo");
            assert_ne!(RegisterHotKey(v, 1, MOD_NOREPEAT, F24 as u32), 0);
            assert_eq!(pulsar(), (true, true, true), "con RegisterHotKey el juego sigue viendo la tecla");
            let veces = Arc::new(AtomicU32::new(0));
            let v2 = veces.clone();
            let g = imp::Gancho::poner(vec![Combo { vk: F24, mods: 0 }], move |_| { v2.fetch_add(1, Ordering::SeqCst); }, || true).unwrap();
            assert_eq!(pulsar(), (false, false, false), "con el gancho el juego no la ve");
            assert_eq!(veces.load(Ordering::SeqCst), 1);
            drop(g);
            std::thread::sleep(Duration::from_millis(200));
            assert_eq!(pulsar(), (true, true, true), "al quitarlo todo vuelve a ser como antes");
            UnregisterHotKey(v, 1);
            DestroyWindow(v);
        }
    }
}
