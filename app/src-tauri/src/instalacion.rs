//! Dónde está instalado Path of Exile 2: el juego abierto, el cliente de GGG, Steam o Epic, en cualquier unidad.
//! Solo lectura: registro de Windows, listas de Steam y Epic, y la ruta del programa de la ventana del juego
//! (la misma que enseña el Administrador de tareas; no se abre su memoria).

use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// Última carpeta vista con el juego abierto: sirve también cuando ya se ha cerrado.
static ABIERTA: Mutex<Option<PathBuf>> = Mutex::new(None);

/// Carpeta del juego si está abierto ahora mismo.
pub(crate) fn carpeta_abierta() -> Option<PathBuf> {
    let carpeta = imp::programa_del_juego()?.parent()?.to_path_buf();
    *ABIERTA.lock().unwrap() = Some(carpeta.clone());
    Some(carpeta)
}

/// Carpetas de instalación posibles de PoE2, sin repetir.
pub(crate) fn candidatos() -> Vec<PathBuf> {
    let mut rutas: Vec<PathBuf> = ABIERTA.lock().unwrap().iter().cloned().collect();
    // El cliente de GGG guarda aquí la carpeta que se eligió al instalarlo.
    rutas.extend(imp::texto_usuario(r"Software\GrindingGearGames\Path of Exile 2", "InstallLocation").map(PathBuf::from));
    for base in [r"C:\Program Files (x86)\Grinding Gear Games", r"C:\Program Files\Grinding Gear Games"] {
        rutas.push(PathBuf::from(base).join("Path of Exile 2"));
    }
    rutas.extend(bibliotecas_steam().into_iter().map(|b| b.join(r"steamapps\common\Path of Exile 2")));
    let datos = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
    rutas.extend(carpetas_epic(&Path::new(&datos).join(r"Epic\EpicGamesLauncher\Data\Manifests")));
    sin_repetir(rutas)
}

/// Bibliotecas de Steam: donde esté instalado Steam y las que lista `steamapps\libraryfolders.vdf`.
pub(crate) fn bibliotecas_steam() -> Vec<PathBuf> {
    let mut raices = vec![PathBuf::from(r"C:\Program Files (x86)\Steam"), PathBuf::from(r"C:\Program Files\Steam")];
    raices.extend(imp::texto_usuario(r"Software\Valve\Steam", "SteamPath").map(PathBuf::from));
    raices.extend(imp::texto_equipo(r"SOFTWARE\WOW6432Node\Valve\Steam", "InstallPath").map(PathBuf::from));
    con_bibliotecas(raices)
}

fn con_bibliotecas(raices: Vec<PathBuf>) -> Vec<PathBuf> {
    let listadas: Vec<PathBuf> = raices
        .iter()
        .filter_map(|r| std::fs::read_to_string(r.join("steamapps").join("libraryfolders.vdf")).ok())
        .flat_map(|vdf| rutas_vdf(&vdf))
        .collect();
    sin_repetir(raices.into_iter().chain(listadas).collect())
}

/// Valores «path» de un `libraryfolders.vdf`.
pub(crate) fn rutas_vdf(vdf: &str) -> Vec<PathBuf> {
    vdf.lines()
        .filter_map(|linea| linea.trim().strip_prefix("\"path\""))
        .map(|resto| resto.trim().trim_matches('"').replace("\\\\", "\\"))
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
        .collect()
}

/// Carpetas de PoE2 según los manifiestos de Epic (un JSON `.item` por juego instalado).
fn carpetas_epic(manifiestos: &Path) -> Vec<PathBuf> {
    let Ok(entradas) = std::fs::read_dir(manifiestos) else { return Vec::new() };
    entradas
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x.eq_ignore_ascii_case("item")))
        .filter_map(|p| serde_json::from_str::<serde_json::Value>(&std::fs::read_to_string(p).ok()?).ok())
        .filter(|m| m["DisplayName"].as_str().is_some_and(|n| n.contains("Path of Exile 2")))
        .filter_map(|m| m["InstallLocation"].as_str().map(PathBuf::from))
        .collect()
}

/// Con barras de Windows y sin repetir: Steam escribe la misma carpeta con otras barras y en minúsculas.
fn sin_repetir(rutas: Vec<PathBuf>) -> Vec<PathBuf> {
    let mut vistas = std::collections::HashSet::new();
    rutas
        .into_iter()
        .map(|r| r.to_string_lossy().replace('/', "\\").trim_end_matches('\\').to_string())
        .filter(|r| !r.is_empty() && vistas.insert(r.to_lowercase()))
        .map(PathBuf::from)
        .collect()
}

#[cfg(windows)]
mod imp {
    use std::path::PathBuf;
    use windows_sys::Win32::Foundation::{CloseHandle, ERROR_SUCCESS};
    use windows_sys::Win32::System::Registry::{RegGetValueW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ};
    use windows_sys::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION};
    use windows_sys::Win32::UI::WindowsAndMessaging::{FindWindowW, GetWindowThreadProcessId};

    fn ancho(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(Some(0)).collect()
    }

    pub fn texto_usuario(clave: &str, nombre: &str) -> Option<String> {
        texto(HKEY_CURRENT_USER, clave, nombre)
    }

    pub fn texto_equipo(clave: &str, nombre: &str) -> Option<String> {
        texto(HKEY_LOCAL_MACHINE, clave, nombre)
    }

    fn texto(raiz: HKEY, clave: &str, nombre: &str) -> Option<String> {
        let mut datos = [0u16; 1024];
        let mut largo = std::mem::size_of_val(&datos) as u32;
        // SAFETY: `largo` son los bytes de `datos`; si el valor no cabe, la llamada falla sin escribir de más.
        let r = unsafe {
            RegGetValueW(raiz, ancho(clave).as_ptr(), ancho(nombre).as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), datos.as_mut_ptr().cast(), &mut largo)
        };
        let t = String::from_utf16_lossy(&datos[..datos.iter().position(|&c| c == 0).unwrap_or(datos.len())]);
        (r == ERROR_SUCCESS && !t.is_empty()).then_some(t)
    }

    /// Ruta del programa de la ventana del juego. El permiso pedido solo deja consultar datos básicos, no leer memoria.
    pub fn programa_del_juego() -> Option<PathBuf> {
        // SAFETY: las cadenas acaban en 0, `largo` son los caracteres de `datos` y el proceso se cierra siempre.
        unsafe {
            let hwnd = FindWindowW(ancho("POEWindowClass").as_ptr(), ancho("Path of Exile 2").as_ptr());
            let mut pid = 0u32;
            if hwnd.is_null() || GetWindowThreadProcessId(hwnd, &mut pid) == 0 {
                return None;
            }
            let proceso = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if proceso.is_null() {
                return None;
            }
            let mut datos = [0u16; 1024];
            let mut largo = datos.len() as u32;
            let bien = QueryFullProcessImageNameW(proceso, 0, datos.as_mut_ptr(), &mut largo) != 0;
            CloseHandle(proceso);
            bien.then(|| PathBuf::from(String::from_utf16_lossy(&datos[..largo as usize])))
        }
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn texto_usuario(_: &str, _: &str) -> Option<String> {
        None
    }
    pub fn texto_equipo(_: &str, _: &str) -> Option<String> {
        None
    }
    pub fn programa_del_juego() -> Option<std::path::PathBuf> {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn carpeta(nombre: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("doryanilab-{nombre}-{}", std::process::id()));
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn steam_en_otra_unidad_y_sus_bibliotecas() {
        let steam = carpeta("steam");
        std::fs::create_dir_all(steam.join("steamapps")).unwrap();
        std::fs::write(steam.join("steamapps").join("libraryfolders.vdf"), "\"0\"\n{\n\t\"path\"\t\t\"E:\\\\Juegos\\\\Steam\"\n}").unwrap();
        assert_eq!(con_bibliotecas(vec![steam.clone()]), vec![steam.clone(), PathBuf::from(r"E:\Juegos\Steam")]);
        std::fs::remove_dir_all(&steam).ok();
    }

    #[test]
    fn epic_solo_da_la_carpeta_de_poe2() {
        let d = carpeta("epic");
        std::fs::write(d.join("a.item"), r#"{"DisplayName":"Path of Exile 2","InstallLocation":"F:\\Epic\\PathOfExile2"}"#).unwrap();
        std::fs::write(d.join("b.item"), r#"{"DisplayName":"Otro juego","InstallLocation":"F:\\Epic\\Otro"}"#).unwrap();
        std::fs::write(d.join("c.item"), "roto").unwrap();
        assert_eq!(carpetas_epic(&d), vec![PathBuf::from(r"F:\Epic\PathOfExile2")]);
        std::fs::remove_dir_all(&d).ok();
    }

    #[test]
    fn la_misma_carpeta_no_se_repite() {
        let r = sin_repetir(vec![r"C:\Program Files (x86)\Steam".into(), "c:/program files (x86)/steam".into(), r"D:\Poe\".into(), "".into()]);
        assert_eq!(r, vec![PathBuf::from(r"C:\Program Files (x86)\Steam"), PathBuf::from(r"D:\Poe")]);
    }

    /// Con el juego abierto: `cargo test juego_abierto -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn juego_abierto() {
        let d = carpeta_abierta().expect("el juego no está abierto");
        println!("{}", d.display());
        assert!(d.join("logs").join("Client.txt").is_file());
        assert!(candidatos().contains(&d));
    }
}
