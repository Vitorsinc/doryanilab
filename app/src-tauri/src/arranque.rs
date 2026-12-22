//! «Arrancar con Windows»: una entrada en la clave Run del usuario (no pide permisos de administrador).
//! El registro es la única fuente: no se guarda copia en los ajustes, así que si el usuario lo cambia desde el
//! Administrador de tareas, la app lo ve. El desinstalador de Tauri borra la entrada, que se llama como la app.

use crate::tr;
use tauri::AppHandle;

#[cfg(windows)]
mod imp {
    use windows_sys::Win32::Foundation::{ERROR_FILE_NOT_FOUND, ERROR_SUCCESS};
    use windows_sys::Win32::System::Registry::{
        RegDeleteKeyValueW, RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ, RRF_RT_REG_BINARY, RRF_RT_REG_SZ,
    };

    pub const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    /// Aquí apunta Windows lo que el usuario desactiva en «Aplicaciones de arranque».
    pub const APROBADAS: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";

    fn ancho(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(Some(0)).collect()
    }

    fn error(codigo: u32) -> String {
        std::io::Error::from_raw_os_error(codigo as i32).to_string()
    }

    /// Desactivada por el usuario en Windows: el primer byte del valor es impar (03…); activada, par (02…).
    pub fn desactivada(valor: Option<u8>) -> bool {
        valor.is_some_and(|b| b & 1 == 1)
    }

    fn existe(clave: &str, nombre: &str) -> bool {
        // SAFETY: cadenas terminadas en 0; sin búfer de datos, solo se pregunta si el valor existe.
        unsafe {
            RegGetValueW(HKEY_CURRENT_USER, ancho(clave).as_ptr(), ancho(nombre).as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), std::ptr::null_mut(), std::ptr::null_mut())
                == ERROR_SUCCESS
        }
    }

    fn primer_byte(clave: &str, nombre: &str) -> Option<u8> {
        let mut datos = [0u8; 64];
        let mut largo = datos.len() as u32;
        // SAFETY: `largo` es el tamaño real de `datos`.
        let r = unsafe {
            RegGetValueW(HKEY_CURRENT_USER, ancho(clave).as_ptr(), ancho(nombre).as_ptr(), RRF_RT_REG_BINARY, std::ptr::null_mut(), datos.as_mut_ptr().cast(), &mut largo)
        };
        (r == ERROR_SUCCESS && largo > 0).then_some(datos[0])
    }

    fn borrar(clave: &str, nombre: &str) -> Result<(), String> {
        // SAFETY: cadenas terminadas en 0.
        match unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, ancho(clave).as_ptr(), ancho(nombre).as_ptr()) } {
            ERROR_SUCCESS | ERROR_FILE_NOT_FOUND => Ok(()),
            e => Err(error(e)),
        }
    }

    pub fn activo(run: &str, aprobadas: &str, nombre: &str) -> bool {
        existe(run, nombre) && !desactivada(primer_byte(aprobadas, nombre))
    }

    pub fn activar(run: &str, aprobadas: &str, nombre: &str, exe: &str) -> Result<(), String> {
        // Entre comillas: la ruta de instalación lleva espacios («On my Path»).
        let orden = ancho(&format!("\"{exe}\""));
        // SAFETY: el tamaño va en bytes e incluye el 0 final.
        let r = unsafe {
            RegSetKeyValueW(HKEY_CURRENT_USER, ancho(run).as_ptr(), ancho(nombre).as_ptr(), REG_SZ, orden.as_ptr().cast(), (orden.len() * 2) as u32)
        };
        if r != ERROR_SUCCESS {
            return Err(error(r));
        }
        // Si estaba desactivada desde Windows, la marca la seguiría bloqueando.
        borrar(aprobadas, nombre)
    }

    pub fn desactivar(run: &str, aprobadas: &str, nombre: &str) -> Result<(), String> {
        borrar(run, nombre)?;
        borrar(aprobadas, nombre)
    }
}

#[tauri::command]
pub fn arranque_activo(app: AppHandle) -> bool {
    #[cfg(windows)]
    return imp::activo(imp::RUN, imp::APROBADAS, &app.package_info().name);
    #[cfg(not(windows))]
    {
        let _ = app;
        false
    }
}

#[tauri::command]
pub fn configurar_arranque(app: AppHandle, activo: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        let nombre = &app.package_info().name;
        if !activo {
            return imp::desactivar(imp::RUN, imp::APROBADAS, nombre);
        }
        // El ejecutable de desarrollo no funciona sin el servidor de Vite: no tiene sentido arrancarlo con Windows.
        if cfg!(debug_assertions) {
            return Err(tr!("solo funciona en la app instalada, no en la versión de desarrollo", "it only works in the installed app, not in the development version"));
        }
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        imp::activar(imp::RUN, imp::APROBADAS, nombre, &exe.to_string_lossy())
    }
    #[cfg(not(windows))]
    {
        let _ = (app, activo);
        Err(tr!("solo disponible en Windows", "only available on Windows"))
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::imp;
    use windows_sys::Win32::System::Registry::{RegDeleteTreeW, RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_BINARY, RRF_RT_REG_SZ};

    fn w(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(Some(0)).collect()
    }

    /// Usa claves propias de prueba: no toca el arranque real de Windows.
    #[test]
    fn activa_y_desactiva_el_arranque() {
        let raiz = format!(r"Software\OnMyPathPruebas{}", std::process::id());
        let (run, aprobadas) = (format!(r"{raiz}\Run"), format!(r"{raiz}\Aprobadas"));
        let n = "On my Path";
        assert!(!imp::activo(&run, &aprobadas, n));
        assert!(imp::desactivar(&run, &aprobadas, n).is_ok(), "desactivar sin entrada no es un error");

        imp::activar(&run, &aprobadas, n, r"C:\Con espacios\app.exe").unwrap();
        assert!(imp::activo(&run, &aprobadas, n));
        let mut texto = [0u16; 64];
        let mut largo = 128u32;
        unsafe { RegGetValueW(HKEY_CURRENT_USER, w(&run).as_ptr(), w(n).as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), texto.as_mut_ptr().cast(), &mut largo) };
        assert_eq!(String::from_utf16_lossy(&texto[..largo as usize / 2 - 1]), r#""C:\Con espacios\app.exe""#);

        // Desactivada desde el Administrador de tareas: se ve apagada y al activarla vuelve a funcionar.
        let marca = [3u8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, w(&aprobadas).as_ptr(), w(n).as_ptr(), REG_BINARY, marca.as_ptr().cast(), 12) };
        assert!(!imp::activo(&run, &aprobadas, n));
        imp::activar(&run, &aprobadas, n, r"C:\app.exe").unwrap();
        assert!(imp::activo(&run, &aprobadas, n));

        imp::desactivar(&run, &aprobadas, n).unwrap();
        assert!(!imp::activo(&run, &aprobadas, n));
        unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, w(&raiz).as_ptr()) };
    }
}
