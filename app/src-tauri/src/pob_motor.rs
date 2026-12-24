//! Motor de Path of Building 2 descargado por la app, para quien no lo tiene instalado.
//!
//! Solo se baja al pulsar el botón, del repositorio oficial de PoB2 (licencia MIT) y de la misma forma que su propio
//! actualizador: `manifest.xml` lista cada archivo con su SHA-1 y se rechaza el que no coincida. No se bajan ni su
//! ventana ni sus imágenes: solo el código Lua, el árbol de pasivas actual, LuaJIT (`lua51.dll`) y `lua-utf8.dll`.
//! Queda en la carpeta de datos de la app. Si el usuario tiene PoB2 instalado, se usa el suyo (y lo actualiza
//! pob_instalado.rs con estas mismas piezas).

use crate::pob::Pob;
use crate::tr;
use std::collections::VecDeque;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde::Serialize;
use sha1::{Digest, Sha1};
use tauri::{AppHandle, Emitter, Manager};

const ORIGEN: &str = "https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/";
const RAMA: &str = "master";
const EN_PARALELO: usize = 12;
const INTENTOS: u32 = 3;
/// Los del motor no pasan de unos 4 MB, pero una instalación completa lleva fondos del árbol de más de 32.
const MAX_ARCHIVO: usize = 256 * 1024 * 1024;
/// Cada cuánto se mira si hay versión nueva.
const REVISAR: Duration = Duration::from_secs(24 * 3600);
/// Si falló la red (p. ej., la app arranca con Windows antes que la conexión), se reintenta antes.
const REINTENTAR: Duration = Duration::from_secs(15 * 60);

static CARPETA: OnceLock<PathBuf> = OnceLock::new();
static DESCARGANDO: AtomicBool = AtomicBool::new(false);
/// Última consulta y la versión publicada (nada si no se pudo leer).
static REVISADA: Mutex<Option<(Instant, Option<String>)>> = Mutex::new(None);

/// Fija dónde se guarda el motor. Se llama una vez, al arrancar la app.
pub fn preparar(app: &AppHandle) {
    if let Ok(d) = app.path().app_data_dir() {
        let _ = CARPETA.set(d.join("motor-pob2"));
    }
}

/// Carpeta del motor descargado, si está completo (el manifest se escribe al final).
pub fn carpeta() -> Option<PathBuf> {
    CARPETA.get().filter(|d| d.join("manifest.xml").is_file() && d.join("lua51.dll").is_file()).cloned()
}

#[derive(Clone, Debug, PartialEq)]
pub struct Archivo {
    pub nombre: String,
    /// Ruta dentro del repositorio (`src/…`, `runtime/…`).
    remoto: String,
    pub sha1: String,
}

fn atributo<'a>(etiqueta: &'a str, nombre: &str) -> Option<&'a str> {
    let inicio = etiqueta.find(&format!(" {nombre}=\""))? + nombre.len() + 3;
    let valor = &etiqueta[inicio..];
    Some(&valor[..valor.find('"')?])
}

fn etiquetas<'a>(xml: &'a str, nombre: &str) -> Vec<&'a str> {
    xml.split(&format!("<{nombre}")).skip(1).filter(|r| r.starts_with(' ')).filter_map(|r| r.find('>').map(|f| &r[..f])).collect()
}

/// Rama de una instalación: solo la apunta el manifest local.
pub fn rama(xml: &str) -> Option<&str> {
    atributo(etiquetas(xml, "Version").first()?, "branch")
}

pub fn version(xml: &str) -> Option<String> {
    let v = atributo(etiquetas(xml, "Version").first()?, "number")?;
    (!v.is_empty() && v.len() < 20 && v.chars().all(|c| c.is_ascii_alphanumeric() || ".-".contains(c))).then(|| v.to_string())
}

/// Solo rutas relativas y sencillas: el manifest viene de la red y no puede escribir fuera de la carpeta.
fn nombre_seguro(n: &str) -> bool {
    n.split('/').all(|p| !p.is_empty() && !p.starts_with('.') && !p.ends_with(['.', ' ']))
        && n.chars().all(|c| c.is_ascii_alphanumeric() || "/._-+()' ".contains(c))
}

/// «1_0» → (1, 0), para elegir el árbol más reciente.
fn version_arbol(nombre: &str) -> Option<(u32, u32)> {
    let (a, b) = nombre.strip_prefix("TreeData/")?.strip_suffix("/tree.lua")?.split_once('_')?;
    Some((a.parse().ok()?, b.parse().ok()?))
}

fn error_formato() -> String {
    tr!("La lista de archivos de PoB2 ha cambiado de formato: hace falta actualizar la app", "PoB2's file list has changed format: the app needs an update")
}

fn sha1_valido(s: &str) -> bool {
    s.len() == 40 && s.chars().all(|c| c.is_ascii_hexdigit())
}

/// Un archivo del programa: ruta segura y que no sea de las que PoB2 usa para lo del usuario o para actualizarse.
pub fn nombre_oficial(n: &str) -> bool {
    let raiz = n.split('/').next().unwrap_or_default().to_lowercase();
    nombre_seguro(n) && !["builds", "settings.xml", "manifest.xml", "update"].contains(&raiz.as_str())
}

/// Nombres de todos los archivos de un manifest.
pub fn nombres(xml: &str) -> Vec<String> {
    etiquetas(xml, "File").into_iter().filter_map(|e| Some(atributo(e, "name")?.replace("{space}", " "))).collect()
}

/// Todos los archivos de una instalación de Windows. Error si algo no es como se espera: aquí no vale saltárselo.
pub fn todos(xml: &str) -> Result<Vec<Archivo>, String> {
    let de_windows = |e: &str| atributo(e, "platform").is_none_or(|p| p == "win32");
    let raiz = |parte: &str| match parte {
        "program" | "tree" => Some("src/"),
        "runtime" => Some("runtime/"),
        "default" => Some(""),
        _ => None,
    };
    for e in etiquetas(xml, "Source").into_iter().filter(|e| de_windows(e)) {
        let esperada = atributo(e, "part").and_then(raiz).map(|r| format!("{ORIGEN}{{branch}}/{r}"));
        if esperada.is_none() || atributo(e, "url") != esperada.as_deref() {
            return Err(error_formato());
        }
    }
    let v = etiquetas(xml, "File")
        .into_iter()
        .filter(|e| de_windows(e))
        .map(|e| {
            let nombre = atributo(e, "name")?.replace("{space}", " ");
            let sha1 = atributo(e, "sha1").filter(|s| sha1_valido(s))?.to_ascii_lowercase();
            let remoto = format!("{}{nombre}", raiz(atributo(e, "part")?)?);
            nombre_oficial(&nombre).then_some(Archivo { nombre, remoto, sha1 })
        })
        .collect::<Option<Vec<_>>>()
        .ok_or_else(error_formato)?;
    // Una lista cortada borraría media instalación.
    if ["Launch.lua", "Modules/Main.lua", "lua51.dll", "Path of Building-PoE2.exe"].iter().all(|n| v.iter().any(|a| a.nombre == *n)) {
        Ok(v)
    } else {
        Err(error_formato())
    }
}

/// Lo que hace falta para calcular, sacado del manifest.
fn necesarios(xml: &str) -> Result<Vec<Archivo>, String> {
    let todos: Vec<(String, &str, &str)> = etiquetas(xml, "File")
        .into_iter()
        .filter_map(|e| Some((atributo(e, "name")?.replace("{space}", " "), atributo(e, "part")?, atributo(e, "sha1")?)))
        .collect();
    let arbol = todos.iter().filter_map(|(n, ..)| version_arbol(n)).max();
    let mut v = Vec::new();
    for (nombre, parte, sha1) in todos {
        let hace_falta = match parte {
            "program" => nombre.ends_with(".lua"),
            "runtime" => nombre.ends_with(".lua") || nombre == "lua51.dll" || nombre == "lua-utf8.dll",
            "tree" => arbol.is_some() && version_arbol(&nombre) == arbol,
            _ => nombre == "LICENSE.md",
        };
        if !hace_falta {
            continue;
        }
        if !nombre_seguro(&nombre) || !sha1_valido(sha1) {
            return Err(error_formato());
        }
        let raiz = match parte {
            "program" | "tree" => "src/",
            "runtime" => "runtime/",
            _ => "",
        };
        v.push(Archivo { remoto: format!("{raiz}{nombre}"), sha1: sha1.to_ascii_lowercase(), nombre });
    }
    let tiene = |n: &str| v.iter().any(|a| a.nombre == n);
    if arbol.is_none() || !["Launch.lua", "Modules/Main.lua", "lua51.dll", "lua-utf8.dll", "LICENSE.md"].iter().all(|n| tiene(n)) {
        return Err(error_formato());
    }
    Ok(v)
}

/// El SHA-1 del manifest se calculó con finales de línea de Windows; en el repositorio son `\n`. PoB2 acepta ambos.
pub fn coincide(datos: &[u8], sha1: &str) -> bool {
    let hex = |d: &[u8]| Sha1::digest(d).iter().map(|b| format!("{b:02x}")).collect::<String>();
    if hex(datos) == sha1 {
        return true;
    }
    let mut crlf = Vec::with_capacity(datos.len() + datos.len() / 32);
    for &b in datos {
        if b == b'\n' {
            crlf.push(b'\r');
        }
        crlf.push(b);
    }
    hex(&crlf) == sha1
}

/// Marca el manifest como el de una instalación: sin rama ni plataforma, PoB2 cree que está en su repositorio y entra en
/// modo de desarrollo.
pub fn manifest_local(xml: &str) -> String {
    xml.replacen("<Version ", "<Version branch=\"master\" platform=\"win32\" ", 1)
}

pub fn cliente() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent(crate::red::USER_AGENT)
        .https_only(true)
        .connect_timeout(Duration::from_secs(15))
        // Sin datos durante un rato se da por perdida; un archivo grande con mala conexión puede tardar minutos.
        .read_timeout(Duration::from_secs(30))
        .timeout(Duration::from_secs(15 * 60))
        .build()
        .map_err(|e| e.to_string())
}

async fn bajar(cliente: &reqwest::Client, rama: &str, remoto: &str) -> Result<Vec<u8>, String> {
    let url = format!("{ORIGEN}{rama}/{}", remoto.replace(' ', "%20"));
    let mut ultimo = String::new();
    for intento in 0..INTENTOS {
        if intento > 0 {
            tokio::time::sleep(Duration::from_secs(u64::from(intento) * 2)).await;
        }
        let r = async {
            let resp = cliente.get(&url).send().await?.error_for_status()?;
            resp.bytes().await
        };
        match r.await {
            Ok(b) if b.len() <= MAX_ARCHIVO => return Ok(b.to_vec()),
            Ok(_) => ultimo = tr!("archivo demasiado grande", "file too large"),
            Err(e) => ultimo = e.without_url().to_string(),
        }
    }
    Err(tr!("No se pudo descargar PoB2 ({remoto}): {ultimo}", "Couldn't download PoB2 ({remoto}): {ultimo}"))
}

pub async fn bajar_manifest(cliente: &reqwest::Client, rama: &str) -> Result<String, String> {
    String::from_utf8(bajar(cliente, rama, "manifest.xml").await?).map_err(|e| e.to_string())
}

/// Deja un archivo en `nueva`: el que ya hubiera bien bajado (de un intento a medias o de la versión anterior) o el de la red.
async fn colocar(cliente: &reqwest::Client, rama: &str, a: &Archivo, nueva: &Path, anterior: &Path) -> Result<(), String> {
    let destino = nueva.join(&a.nombre);
    if std::fs::read(&destino).is_ok_and(|d| coincide(&d, &a.sha1)) {
        return Ok(());
    }
    let datos = match std::fs::read(anterior.join(&a.nombre)) {
        Ok(d) if coincide(&d, &a.sha1) => d,
        _ => {
            let d = bajar(cliente, rama, &a.remoto).await?;
            if !coincide(&d, &a.sha1) {
                return Err(tr!(
                    "Un archivo de PoB2 no coincide con su lista oficial ({}). No se ha instalado nada: prueba dentro de unos minutos",
                    "A PoB2 file doesn't match its official list ({}). Nothing was installed: try again in a few minutes",
                    a.nombre
                ));
            }
            d
        }
    };
    let error = |e: std::io::Error| tr!("No se pudo guardar PoB2: {e}", "Couldn't save PoB2: {e}");
    if let Some(d) = destino.parent() {
        std::fs::create_dir_all(d).map_err(error)?;
    }
    std::fs::write(&destino, datos).map_err(error)
}

/// Baja y comprueba todo en `nueva`. El manifest se escribe el último: sin él, la carpeta no vale.
async fn descargar_en(nueva: &Path, anterior: &Path, progreso: impl Fn(usize, usize) + Send + Sync + 'static) -> Result<String, String> {
    let cliente = cliente()?;
    let xml = bajar_manifest(&cliente, RAMA).await?;
    let numero = version(&xml).ok_or_else(|| tr!("No se pudo leer la versión de PoB2", "Couldn't read the PoB2 version"))?;
    bajar_lista(&cliente, RAMA, necesarios(&xml)?, nueva, anterior, progreso).await?;
    std::fs::write(nueva.join("manifest.xml"), manifest_local(&xml)).map_err(|e| tr!("No se pudo guardar PoB2: {e}", "Couldn't save PoB2: {e}"))?;
    Ok(numero)
}

/// Deja en `nueva` todos los archivos de la lista, comprobados. Al primer fallo, para.
pub async fn bajar_lista(
    cliente: &reqwest::Client,
    rama: &'static str,
    lista: Vec<Archivo>,
    nueva: &Path,
    anterior: &Path,
    progreso: impl Fn(usize, usize) + Send + Sync + 'static,
) -> Result<(), String> {
    let total = lista.len();
    let cola = Arc::new(Mutex::new(VecDeque::from(lista)));
    let hechos = Arc::new(AtomicUsize::new(0));
    let progreso = Arc::new(progreso);
    let fallo: Arc<Mutex<Option<String>>> = Arc::default();
    let tareas: Vec<_> = (0..EN_PARALELO)
        .map(|_| {
            let (cola, hechos, progreso, fallo, cliente) = (cola.clone(), hechos.clone(), progreso.clone(), fallo.clone(), cliente.clone());
            let (nueva, anterior) = (nueva.to_path_buf(), anterior.to_path_buf());
            tauri::async_runtime::spawn(async move {
                loop {
                    let Some(a) = cola.lock().unwrap().pop_front() else { break };
                    if let Err(e) = colocar(&cliente, rama, &a, &nueva, &anterior).await {
                        // Los demás paran en cuanto acaben el suyo.
                        cola.lock().unwrap().clear();
                        fallo.lock().unwrap().get_or_insert(e);
                        break;
                    }
                    progreso(hechos.fetch_add(1, Ordering::Relaxed) + 1, total);
                }
            })
        })
        .collect();
    for t in tareas {
        t.await.map_err(|e| e.to_string())?;
    }
    if let Some(e) = fallo.lock().unwrap().take() {
        return Err(e);
    }
    Ok(())
}

/// Pone la carpeta nueva en el sitio de la anterior; si no se puede, deja la que había.
fn sustituir(nueva: &Path, actual: &Path) -> std::io::Result<()> {
    let vieja = actual.with_extension("viejo");
    if vieja.exists() {
        std::fs::remove_dir_all(&vieja)?;
    }
    if actual.exists() {
        std::fs::rename(actual, &vieja)?;
    }
    if let Err(e) = std::fs::rename(nueva, actual) {
        if vieja.exists() {
            let _ = std::fs::rename(&vieja, actual);
        }
        return Err(e);
    }
    let _ = std::fs::remove_dir_all(vieja);
    Ok(())
}

/// Una sola descarga a la vez; se libera también si falla.
pub struct Turno;

impl Turno {
    pub fn tomar() -> Result<Self, String> {
        if DESCARGANDO.swap(true, Ordering::SeqCst) {
            return Err(tr!("PoB2 ya se está descargando", "PoB2 is already downloading"));
        }
        Ok(Self)
    }
}

impl Drop for Turno {
    fn drop(&mut self) {
        DESCARGANDO.store(false, Ordering::SeqCst);
    }
}

#[derive(Serialize, Clone)]
struct Progreso {
    hechos: usize,
    total: usize,
}

/// Avisa a la ventana del avance de una descarga, sin mandar un aviso por archivo.
pub fn avisar_progreso(app: AppHandle) -> impl Fn(usize, usize) + Send + Sync + 'static {
    move |hechos, total| {
        if hechos % 10 == 0 || hechos == total {
            let _ = app.emit("pob-motor-progreso", Progreso { hechos, total });
        }
    }
}

/// Apunta la versión publicada que se acaba de leer, para no volver a preguntar.
pub fn anotar_revisada(numero: &str) {
    *REVISADA.lock().unwrap() = Some((Instant::now(), Some(numero.to_string())));
}

pub fn destino() -> Result<PathBuf, String> {
    CARPETA.get().cloned().ok_or_else(|| tr!("No se encuentra la carpeta de datos de la app", "Couldn't find the app data folder"))
}

/// Botón «Descargar PoB2» (y «Actualizar»): devuelve la versión instalada. Avisa del avance con `pob-motor-progreso`.
#[tauri::command]
pub async fn pob_motor_descargar(app: AppHandle, pob: tauri::State<'_, Pob>) -> Result<String, String> {
    let _turno = Turno::tomar()?;
    let actual = destino()?;
    let nueva = actual.with_extension("nuevo");
    let numero = descargar_en(&nueva, &actual, avisar_progreso(app)).await?;
    let pob = pob.inner().clone();
    tauri::async_runtime::spawn_blocking(move || pob.parado(|| sustituir(&nueva, &actual)))
        .await
        .map_err(|e| e.to_string())??
        .map_err(|e| tr!("No se pudo guardar PoB2: {e}", "Couldn't save PoB2: {e}"))?;
    anotar_revisada(&numero);
    Ok(numero)
}

/// Borra el motor descargado y lo que quede de una descarga a medias. El PoB2 instalado por el usuario no se toca.
#[tauri::command]
pub async fn pob_motor_borrar(pob: tauri::State<'_, Pob>) -> Result<(), String> {
    let _turno = Turno::tomar()?;
    let actual = destino()?;
    let pob = pob.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        pob.parado(|| {
            for d in [actual.with_extension("nuevo"), actual.with_extension("viejo"), actual] {
                if d.exists() {
                    std::fs::remove_dir_all(d)?;
                }
            }
            Ok::<_, std::io::Error>(())
        })
    })
    .await
    .map_err(|e| e.to_string())??
    .map_err(|e| tr!("No se pudo borrar PoB2: {e}", "Couldn't delete PoB2: {e}"))
}

/// `a` es posterior a `b`, número a número («0.27.0» > «0.9.1»). Un PoB2 en beta, más nuevo que el publicado, no avisa.
pub fn es_posterior(a: &str, b: &str) -> bool {
    let numeros = |v: &str| v.split(|c: char| !c.is_ascii_digit()).map(|n| n.parse().unwrap_or(0)).collect::<Vec<u32>>();
    numeros(a) > numeros(b)
}

/// Versión nueva disponible para el PoB2 que se usa (instalado o descargado por la app), o nada. Pregunta como mucho una
/// vez al día y no descarga nada más. Error si no se pudo comprobar, para no decir que está al día sin saberlo.
#[tauri::command]
pub async fn pob_motor_novedad() -> Result<Option<String>, String> {
    let instalada = crate::pob::carpeta_pob2()
        .and_then(|d| std::fs::read_to_string(d.join("manifest.xml")).ok())
        .and_then(|xml| version(&xml))
        .ok_or("sin versión de PoB2")?;
    let vista = REVISADA.lock().unwrap().clone().filter(|(t, v)| t.elapsed() < if v.is_some() { REVISAR } else { REINTENTAR }).map(|(_, v)| v);
    let ultima = match vista {
        Some(v) => v,
        None => {
            let leida = async { version(&bajar_manifest(&cliente().ok()?, RAMA).await.ok()?) }.await;
            *REVISADA.lock().unwrap() = Some((Instant::now(), leida.clone()));
            leida
        }
    };
    let ultima = ultima.ok_or("sin respuesta del repositorio de PoB2")?;
    Ok(es_posterior(&ultima, &instalada).then_some(ultima))
}

#[cfg(test)]
mod pruebas {
    use super::*;

    const HASH: &str = "3ee2f36bbf435ab9022d2d367e4ee073b2dab38a";

    fn manifest(extra: &str) -> String {
        let f = |n: &str, p: &str| format!("\t<File name=\"{n}\" part=\"{p}\" sha1=\"{HASH}\" />\n");
        let archivos: String = [
            ("LICENSE.md", "default"), ("help.txt", "default"), ("Launch.lua", "program"), ("Modules/Main.lua", "program"), ("Assets/a.png", "program"),
            ("lua51.dll", "runtime"), ("lua-utf8.dll", "runtime"), ("SimpleGraphic.dll", "runtime"), ("lua/xml.lua", "runtime"),
            ("Path{space}of{space}Building-PoE2.exe", "runtime"), ("TreeData/0_5/tree.lua", "tree"), ("TreeData/1_0/tree.lua", "tree"), ("TreeData/1_0/x.png", "tree"),
        ]
        .iter()
        .map(|(n, p)| f(n, p))
        .collect();
        format!("<?xml version='1.0' encoding='UTF-8'?>\n<PoBVersion>\n\t<Version number=\"0.27.0\" />\n{archivos}{extra}</PoBVersion>\n")
    }

    #[test]
    fn elige_solo_lo_necesario() {
        let nombres: Vec<_> = necesarios(&manifest("")).unwrap().into_iter().map(|a| a.remoto).collect();
        assert_eq!(
            nombres,
            ["LICENSE.md", "src/Launch.lua", "src/Modules/Main.lua", "runtime/lua51.dll", "runtime/lua-utf8.dll", "runtime/lua/xml.lua", "src/TreeData/1_0/tree.lua"]
        );
        assert!(necesarios("<PoBVersion></PoBVersion>").is_err());
    }

    #[test]
    fn no_acepta_rutas_fuera_de_la_carpeta() {
        for malo in ["../fuera.lua", "a/../../b.lua", "/raiz.lua", "C:/x.lua", "a\\b.lua", "a//b.lua", "a./b.lua"] {
            let linea = format!("<File name=\"{malo}\" part=\"program\" sha1=\"{HASH}\" />");
            assert!(necesarios(&manifest(&linea)).is_err(), "{malo}");
        }
        assert!(necesarios(&manifest("<File name=\"b.lua\" part=\"program\" sha1=\"123\" />")).is_err());
    }

    #[test]
    fn todos_los_de_una_instalacion() {
        let v = todos(&manifest("<File name=\"x.so\" part=\"runtime\" platform=\"linux\" />")).unwrap();
        assert_eq!(v.len(), 13);
        assert!(v.iter().any(|a| a.nombre == "Path of Building-PoE2.exe" && a.remoto == "runtime/Path of Building-PoE2.exe"));
        assert!(todos(&manifest("").replace("Launch.lua", "Otro.lua")).is_err());
        for (nombre, parte) in [("Builds/mia.xml", "program"), ("settings.xml", "default"), ("Update/opFile.txt", "program"), ("../x.lua", "program"), ("x.lua", "otra")] {
            assert!(todos(&manifest(&format!("<File name=\"{nombre}\" part=\"{parte}\" sha1=\"{HASH}\" />"))).is_err(), "{nombre}");
        }
        assert!(todos(&manifest("<Source part=\"program\" url=\"https://example.com/{branch}/src/\" />")).is_err());
        assert!(todos(&manifest(&format!("<Source part=\"program\" url=\"{ORIGEN}{{branch}}/src/\" />"))).is_ok());
    }

    #[test]
    fn version_y_manifest_instalado() {
        let xml = manifest("");
        assert_eq!(version(&xml).as_deref(), Some("0.27.0"));
        let local = manifest_local(&xml);
        assert!(local.contains("<Version branch=\"master\" platform=\"win32\" number=\"0.27.0\" />"));
        assert_eq!(version(&local), version(&xml));
        assert_eq!((rama(&local), rama(&xml)), (Some("master"), None));
        assert_eq!(version("<Version number=\"<script>\" />"), None);
    }

    #[test]
    fn solo_avisa_de_versiones_posteriores() {
        assert!(es_posterior("0.27.0", "0.26.0"));
        assert!(es_posterior("0.10.0", "0.9.1"));
        assert!(es_posterior("1.0.0", "0.27.0"));
        assert!(!es_posterior("0.27.0", "0.27.0"));
        assert!(!es_posterior("0.26.0", "0.27.0"));
    }

    #[test]
    fn comprueba_el_sha1_con_los_dos_finales_de_linea() {
        // SHA-1 de «a\r\nb\r\n».
        let sha = Sha1::digest(b"a\r\nb\r\n").iter().map(|b| format!("{b:02x}")).collect::<String>();
        assert!(coincide(b"a\r\nb\r\n", &sha));
        assert!(coincide(b"a\nb\n", &sha));
        assert!(!coincide(b"a\nc\n", &sha));
    }

    #[test]
    fn sustituye_la_carpeta_entera() {
        let base = std::env::temp_dir().join(format!("omp-motor-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&base);
        let (actual, nueva) = (base.join("motor-pob2"), base.join("motor-pob2.nuevo"));
        for (d, archivo) in [(&actual, "antes.lua"), (&nueva, "ahora.lua")] {
            std::fs::create_dir_all(d).unwrap();
            std::fs::write(d.join(archivo), "x").unwrap();
        }
        sustituir(&nueva, &actual).unwrap();
        assert!(actual.join("ahora.lua").exists() && !actual.join("antes.lua").exists());
        assert_eq!(std::fs::read_dir(&base).unwrap().count(), 1);
        // Sin carpeta nueva no se pierde la que había.
        assert!(sustituir(&nueva, &actual).is_err());
        assert!(actual.join("ahora.lua").exists());
        let _ = std::fs::remove_dir_all(base);
    }

    /// Descarga real y, en Windows, un cálculo de verdad con el binario ya compilado (`cargo build`).
    /// `cargo test motor_real -- --ignored --nocapture`
    #[test]
    #[ignore = "usa la red"]
    fn motor_real() {
        let base = std::env::temp_dir().join(format!("omp-motor-real-{}", std::process::id()));
        let dir = base.join("motor");
        let numero = tauri::async_runtime::block_on(descargar_en(&dir, &base.join("nada"), |h, t| {
            if h % 200 == 0 || h == t {
                eprintln!("{h}/{t}");
            }
        }))
        .unwrap();
        eprintln!("PoB2 {numero} en {}", dir.display());
        #[cfg(windows)]
        calcular(&dir, &base);
        let _ = std::fs::remove_dir_all(base);
    }

    #[cfg(windows)]
    fn calcular(dir: &Path, base: &Path) {
        use serde_json::{json, Value};
        use std::io::Write;
        use std::process::{Command, Stdio};

        let build = base.join("build.xml");
        std::fs::write(
            &build,
            r#"<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
	<Build level="83" targetVersion="0_1" className="Ranger" ascendClassName="None" mainSocketGroup="1" viewMode="TREE"/>
	<Items activeItemSet="1">
		<Item id="1">
Rarity: RARE
Test Nails
Detailed Mitts
Armour: 198
Item Level: 50
Quality: 10
Sockets: S
Implicits: 1
{enchant}{rune}+14% to Cold Resistance
+82 to maximum Life
		</Item>
		<Item id="2">
Rarity: RARE
Test Bow 2
Dualstring Bow
Item Level: 80
Implicits: 0
100% increased Physical Damage
		</Item>
		<Item id="3">
Rarity: RARE
Test Bow 3
Dualstring Bow
Item Level: 80
Implicits: 0
20% increased Physical Damage
		</Item>
		<ItemSet id="1"><Slot itemId="1" name="Gloves"/><Slot itemId="2" name="Weapon 1"/><Slot itemId="3" name="Weapon 1 Swap"/></ItemSet>
	</Items>
</PathOfBuilding2>"#,
        )
        .unwrap();
        let ruta = build.to_string_lossy();
        let guantes = "Item Class: Gloves\nRarity: Rare\nTest Grip\nDetailed Mitts\n--------\nArmour: 150\n--------\nItem Level: 70\n--------\n+120 to maximum Life\n+30% to Fire Resistance";
        // La prueba está en alguna subcarpeta de target/debug (depende de la versión de cargo) y la app, en target/debug.
        let prueba = std::env::current_exe().unwrap();
        let exe = prueba.ancestors().skip(1).map(|d| d.join("doryanilab.exe")).find(|e| e.is_file()).expect("falta cargo build");
        let mut hijo = Command::new(&exe)
            .arg(crate::pob::ARG_TRABAJADOR)
            .env(crate::pob::VARIABLE_CARPETA, dir)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let mut entrada = hijo.stdin.take().unwrap();
        for p in [
            json!({ "cmd": "delta", "build": ruta, "mtime": 1, "texto": guantes }),
            json!({ "cmd": "mods", "texto": guantes }),
            json!({ "cmd": "delta", "build": ruta, "mtime": 1, "craft": { "base": "Detailed Mitts", "nivel": 80, "lineas": ["+(100-120) to maximum Life", "+(20-30)% to Fire Resistance"] } }),
            json!({ "cmd": "delta", "build": ruta, "mtime": 1, "craft": { "base": "Sapphire Ring", "nivel": 80, "lineas": ["+(100-120) to maximum Life"] } }),
            json!({ "cmd": "delta", "oferta": true, "huecos": ["Gloves"], "build": ruta, "mtime": 1, "texto": "Rarity: RARE\nTrade Grip\nDetailed Mitts\nItem Level: 80\nSockets: S\nImplicits: 0\n+100 to maximum Life" }),
            json!({ "cmd": "huecos", "build": ruta, "mtime": 1 }),
            json!({ "cmd": "pesos", "build": ruta, "mtime": 1, "hueco": "Gloves", "pesos": { "FullDPS": 1.0, "TotalEHP": 0.5 } }),
            json!({ "cmd": "delta", "build": ruta, "mtime": 1, "texto": "Item Class: Bows\nRarity: Rare\nTest String\nDualstring Bow\n--------\nItem Level: 80\n--------\n60% increased Physical Damage" }),
        ] {
            writeln!(entrada, "{p}").unwrap();
        }
        drop(entrada);
        let salida = String::from_utf8_lossy(&hijo.wait_with_output().unwrap().stdout).into_owned();
        let resp: Vec<Value> = salida.lines().filter_map(|l| l.strip_prefix("@@OMP ")).map(|l| serde_json::from_str(l).unwrap()).collect();
        for r in &resp {
            eprintln!("{}", r.to_string().chars().take(900).collect::<String>());
        }
        assert_eq!(resp.len(), 8, "{salida}");
        let (antes, despues) = (&resp[0]["base"], &resp[0]["huecos"][0]["despues"]);
        assert_eq!(resp[0]["huecos"][0]["hueco"], "Gloves");
        assert_eq!(despues["Life"].as_f64().unwrap() - antes["Life"].as_f64().unwrap(), 38.0);
        assert_eq!(despues["FireResist"].as_f64().unwrap() - antes["FireResist"].as_f64().unwrap(), 30.0);
        assert!(!resp[1]["pool"].as_array().unwrap().is_empty());

        // Item del emulador: tiradas medias, con la runa y la calidad de los guantes puestos.
        let cambio = |r: &Value, stat: &str| r["huecos"][0]["despues"][stat].as_f64().unwrap() - r["base"][stat].as_f64().unwrap();
        assert_eq!(cambio(&resp[2], "Life"), 28.0);
        assert_eq!(cambio(&resp[2], "FireResist"), 25.0);
        assert_eq!(cambio(&resp[2], "ColdResist"), 0.0);
        assert_eq!(cambio(&resp[2], "Armour"), 0.0);
        // En un hueco vacío cuenta también el implícito de la base (+20-30 % a frío).
        assert_eq!(resp[3]["huecos"][0]["hueco"], "Ring 1");
        assert_eq!(cambio(&resp[3], "Life"), 110.0);
        assert_eq!(cambio(&resp[3], "ColdResist"), 25.0);

        // Oferta del trade con el engarce vacío: se queda la runa de los guantes puestos.
        assert_eq!(cambio(&resp[4], "Life"), 18.0);
        assert_eq!(cambio(&resp[4], "ColdResist"), 0.0);
        // «Buscar mejora»: huecos sin armas vacías, y pesos con los ids del trade.
        let huecos: Vec<&str> = resp[5]["huecos"].as_array().unwrap().iter().map(|h| h["hueco"].as_str().unwrap()).collect();
        assert!(huecos.contains(&"Gloves") && huecos.contains(&"Ring 1") && !huecos.contains(&"Weapon 2"), "{huecos:?}");
        assert!(huecos.contains(&"Weapon 1") && huecos.contains(&"Weapon 1 Swap"), "{huecos:?}");
        assert_eq!(resp[6]["categoria"], "armour.gloves");
        let vida = resp[6]["mods"].as_array().unwrap().iter().find(|m| m["id"] == "explicit.stat_3299347043");
        assert!(vida.is_some_and(|m| m["peso"].as_f64().unwrap() > 0.0));

        // Un arma se compara con la de cada set, con ese set en la mano: peor que la del primero y mejor que la del segundo.
        let armas = resp[7]["huecos"].as_array().unwrap();
        assert_eq!(armas.iter().map(|h| h["hueco"].as_str().unwrap()).collect::<Vec<_>>(), ["Weapon 1", "Weapon 1 Swap"]);
        let dps = |h: &Value, cuando: &str| h[cuando]["CombinedDPS"].as_f64().unwrap();
        assert!(dps(&armas[0], "despues") < dps(&armas[0], "base"), "{armas:?}");
        assert!(dps(&armas[1], "despues") > dps(&armas[1], "base"), "{armas:?}");
    }
}
