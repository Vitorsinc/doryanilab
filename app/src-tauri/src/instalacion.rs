//! Dónde están Path of Exile 2, Path of Building 2 y la carpeta Documentos, en cualquier unidad.
//! Solo lectura: registro de Windows, listas de Steam y Epic, y la ruta de los programas del juego y de PoB2
//! (la misma que enseña el Administrador de tareas; no se abre su memoria).

use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use tauri::{AppHandle, Manager};

pub(crate) const EXE_POB2: &str = "Path of Building-PoE2.exe";

/// Archivo donde se recuerda la carpeta de un PoB2 portable: no deja rastro en Windows y solo se ve si está abierto.
static RECUERDO_POB2: OnceLock<PathBuf> = OnceLock::new();

/// Se llama una vez, al arrancar la app.
pub fn preparar(app: &AppHandle) {
    if let Ok(d) = app.path().app_data_dir() {
        let _ = RECUERDO_POB2.set(d.join("carpeta-pob2.txt"));
    }
}

/// PoB2 fuera de su carpeta habitual: la que apuntó su instalador, la recordada o la del que está abierto.
pub(crate) fn pob2_en_otra_carpeta() -> Option<PathBuf> {
    let instalada = imp::texto_usuario(r"Software\Microsoft\Windows\CurrentVersion\Uninstall\Path of Building Community (PoE2)", "InstallLocation");
    let recordada = || std::fs::read_to_string(RECUERDO_POB2.get()?).ok();
    if let Some(d) = instalada.and_then(|t| carpeta_de_pob2(&t)).or_else(|| carpeta_de_pob2(&recordada()?)) {
        return Some(d);
    }
    let abierta = imp::programa_abierto(EXE_POB2)?;
    let dir = carpeta_de_pob2(&abierta.parent()?.to_string_lossy())?;
    if let Some(archivo) = RECUERDO_POB2.get() {
        let _ = std::fs::create_dir_all(archivo.parent()?);
        let _ = std::fs::write(archivo, dir.to_string_lossy().as_bytes());
    }
    Some(dir)
}

/// La carpeta (a veces entre comillas) si de verdad tiene un PoB2 completo.
fn carpeta_de_pob2(texto: &str) -> Option<PathBuf> {
    let dir = PathBuf::from(texto.trim().trim_matches('"'));
    (dir.is_absolute() && dir.join(EXE_POB2).is_file() && dir.join("manifest.xml").is_file()).then_some(dir)
}

/// Carpetas Documentos posibles: la que dice Windows (aunque se haya movido) y las habituales.
pub(crate) fn documentos() -> Vec<PathBuf> {
    // Windows guarda la ruta con variables («%USERPROFILE%\Documents»), que ya llegan resueltas.
    let mut v: Vec<PathBuf> =
        imp::texto_usuario(r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders", "Personal").map(PathBuf::from).into_iter().collect();
    for var in ["USERPROFILE", "OneDrive", "OneDriveConsumer"] {
        if let Ok(base) = std::env::var(var) {
            v.extend(["Documents", "Documentos"].map(|d| PathBuf::from(&base).join(d)));
        }
    }
    sin_repetir(v)
}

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
pub(crate) fn sin_repetir(rutas: Vec<PathBuf>) -> Vec<PathBuf> {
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
    use windows_sys::Win32::Foundation::{CloseHandle, ERROR_SUCCESS, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS};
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

    /// Ruta del programa de la ventana del juego.
    pub fn programa_del_juego() -> Option<PathBuf> {
        let mut pid = 0u32;
        // SAFETY: las cadenas acaban en 0; si no hay ventana no se pregunta por ella.
        unsafe {
            let hwnd = FindWindowW(ancho("POEWindowClass").as_ptr(), ancho("Path of Exile 2").as_ptr());
            if hwnd.is_null() || GetWindowThreadProcessId(hwnd, &mut pid) == 0 {
                return None;
            }
        }
        ruta_del_proceso(pid)
    }

    /// Ruta del programa abierto con ese nombre de archivo.
    pub fn programa_abierto(exe: &str) -> Option<PathBuf> {
        // SAFETY: `dwSize` dice el tamaño de la estructura, como pide Windows, y la lista se cierra siempre.
        let pid = unsafe {
            let lista = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if lista == INVALID_HANDLE_VALUE {
                return None;
            }
            let mut p: PROCESSENTRY32W = std::mem::zeroed();
            p.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
            let mut hay = Process32FirstW(lista, &mut p) != 0;
            let mut pid = None;
            while hay && pid.is_none() {
                let fin = p.szExeFile.iter().position(|&c| c == 0).unwrap_or(p.szExeFile.len());
                if String::from_utf16_lossy(&p.szExeFile[..fin]).eq_ignore_ascii_case(exe) {
                    pid = Some(p.th32ProcessID);
                }
                hay = Process32NextW(lista, &mut p) != 0;
            }
            CloseHandle(lista);
            pid
        };
        ruta_del_proceso(pid?)
    }

    /// El permiso pedido solo deja consultar datos básicos del programa, no leer su memoria.
    fn ruta_del_proceso(pid: u32) -> Option<PathBuf> {
        // SAFETY: `largo` son los caracteres de `datos` y el proceso se cierra siempre.
        unsafe {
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
    pub fn programa_abierto(_: &str) -> Option<std::path::PathBuf> {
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

    #[test]
    fn pob2_en_otra_carpeta_tiene_que_estar_completo() {
        let d = carpeta("pob2");
        std::fs::write(d.join(EXE_POB2), "").unwrap();
        assert_eq!(carpeta_de_pob2(&d.to_string_lossy()), None);
        std::fs::write(d.join("manifest.xml"), "").unwrap();
        assert_eq!(carpeta_de_pob2(&format!("\"{}\"", d.display())), Some(d.clone()));
        assert_eq!(carpeta_de_pob2(""), None);
        std::fs::remove_dir_all(&d).ok();
    }

    #[cfg(windows)]
    #[test]
    fn encuentra_un_programa_abierto_por_su_nombre() {
        let yo = std::env::current_exe().unwrap();
        let ruta = imp::programa_abierto(&yo.file_name().unwrap().to_string_lossy()).unwrap();
        assert_eq!(ruta.file_name(), yo.file_name());
        assert_eq!(imp::programa_abierto("no-existe-doryanilab.exe"), None);
    }

    #[cfg(windows)]
    #[test]
    fn documentos_llega_con_las_variables_resueltas() {
        let d = documentos();
        assert!(d[0].is_absolute() && !d[0].to_string_lossy().contains('%'), "{d:?}");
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
