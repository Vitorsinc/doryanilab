//! «¿Me mejora?»: Path of Building PoE2 sin interfaz, usando la instalación del usuario.
//!
//! La app se relanza a sí misma como proceso hijo (`doryanilab.exe --pob-trabajador`). Ese proceso carga
//! la `lua51.dll` (LuaJIT) de la instalación de PoB2, se sitúa en su carpeta y ejecuta `pob/simplegraphic.lua`
//! y `pob/trabajador.lua`. Así PoB2 no corre dentro del proceso principal (si falla, solo cae el hijo) y no
//! hace falta distribuir ningún runtime: todo lo pone la instalación de PoB2 del usuario.
//!
//! Protocolo con el hijo: una petición JSON por línea en stdin; la respuesta es la primera línea de stdout
//! que empieza por `@@OMP `. Lo que PoB imprime va a stderr, que se descarta.
//!
//! No se toca nada del juego. De PoB2 solo se leen sus scripts y las builds `.xml` que elija el usuario.

use crate::{pob_calculo, tr};
use std::ffi::{c_char, c_int, c_void, CStr};
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::UNIX_EPOCH;

use serde::Serialize;
use serde_json::{json, Value};
use tauri::AppHandle;

pub const ARG_TRABAJADOR: &str = "--pob-trabajador";
const PREFIJO: &str = "@@OMP ";
const SIMPLEGRAPHIC: &str = include_str!("../pob/simplegraphic.lua");
const TRABAJADOR: &str = include_str!("../pob/trabajador.lua");

/// Con ella el proceso principal le dice al hijo qué PoB2 usar.
pub const VARIABLE_CARPETA: &str = "OMP_POB2";

/// PoB2 que se usa: el instalado por el usuario o, si no hay, el motor descargado por la app (pob_motor.rs).
pub fn carpeta_pob2() -> Option<PathBuf> {
    carpeta_instalada().or_else(crate::pob_motor::carpeta)
}

/// Devuelve la carpeta de Path of Building 2 si existe y contiene el ejecutable o `manifest.xml`.
pub(crate) fn carpeta_instalada() -> Option<PathBuf> {
    let habitual = std::env::var("APPDATA").ok().map(|d| PathBuf::from(d).join("Path of Building Community (PoE2)"));
    habitual
        .filter(|dir| dir.join(crate::instalacion::EXE_POB2).is_file() || dir.join("manifest.xml").is_file())
        .or_else(crate::instalacion::pob2_en_otra_carpeta)
}

// ---------- Proceso hijo ----------

/// Punto de entrada del proceso hijo. No vuelve si todo va bien: atiende peticiones hasta que se cierre stdin.
pub fn ejecutar_trabajador() {
    crate::idioma::fijar(&std::env::var(crate::idioma::VARIABLE).unwrap_or_default());
    if let Err(e) = trabajador() {
        println!("{PREFIJO}{}", json!({ "error": e }));
    }
}

type LuaState = *mut c_void;

fn trabajador() -> Result<(), String> {
    let dir = std::env::var_os(VARIABLE_CARPETA).map(PathBuf::from).or_else(carpeta_pob2).ok_or_else(|| tr!("No se encuentra Path of Building PoE2 instalado", "No Path of Building PoE2 installation found"))?;
    std::env::set_current_dir(&dir).map_err(|e| tr!("No se puede abrir la carpeta de PoB2: {e}", "Couldn't open the PoB2 folder: {e}"))?;
    // SAFETY: cargamos la LuaJIT que trae PoB2 y llamamos a su API C estándar de Lua 5.1 con las firmas
    // documentadas. El estado de Lua solo se usa en este hilo.
    unsafe {
        let lib = libloading::Library::new(dir.join("lua51.dll")).map_err(|e| tr!("No se puede cargar lua51.dll de PoB2: {e}", "Couldn't load PoB2's lua51.dll: {e}"))?;
        let nuevo: libloading::Symbol<unsafe extern "C" fn() -> LuaState> = simbolo(&lib, b"luaL_newstate\0")?;
        let abrir: libloading::Symbol<unsafe extern "C" fn(LuaState)> = simbolo(&lib, b"luaL_openlibs\0")?;
        let cargar: libloading::Symbol<unsafe extern "C" fn(LuaState, *const c_char, usize, *const c_char) -> c_int> =
            simbolo(&lib, b"luaL_loadbuffer\0")?;
        let llamar: libloading::Symbol<unsafe extern "C" fn(LuaState, c_int, c_int, c_int) -> c_int> = simbolo(&lib, b"lua_pcall\0")?;
        let texto: libloading::Symbol<unsafe extern "C" fn(LuaState, c_int, *mut usize) -> *const c_char> =
            simbolo(&lib, b"lua_tolstring\0")?;

        let l = nuevo();
        if l.is_null() {
            return Err(tr!("LuaJIT no pudo crear el estado", "LuaJIT couldn't create its state"));
        }
        abrir(l);
        for (nombre, codigo) in [("@simplegraphic.lua\0", SIMPLEGRAPHIC), ("@trabajador.lua\0", TRABAJADOR)] {
            let r = cargar(l, codigo.as_ptr().cast(), codigo.len(), nombre.as_ptr().cast());
            if r != 0 || llamar(l, 0, 0, 0) != 0 {
                let p = texto(l, -1, std::ptr::null_mut());
                let msg = if p.is_null() { tr!("error desconocido", "unknown error") } else { CStr::from_ptr(p).to_string_lossy().into_owned() };
                return Err(format!("PoB2: {msg}"));
            }
        }
        // No se cierra el estado ni se descarga la DLL: el proceso termina aquí.
        std::mem::forget(lib);
    }
    Ok(())
}

unsafe fn simbolo<'a, T>(lib: &'a libloading::Library, nombre: &[u8]) -> Result<libloading::Symbol<'a, T>, String> {
    lib.get(nombre).map_err(|e| tr!("lua51.dll de PoB2 sin {}: {e}", "PoB2's lua51.dll has no {}: {e}", String::from_utf8_lossy(&nombre[..nombre.len() - 1])))
}

// ---------- Proceso principal ----------

struct Proceso {
    hijo: Child,
    entrada: ChildStdin,
    salida: BufReader<ChildStdout>,
}

impl Drop for Proceso {
    fn drop(&mut self) {
        let _ = self.hijo.kill();
        let _ = self.hijo.wait();
    }
}

/// Estado gestionado por Tauri: el proceso hijo de PoB2, arrancado la primera vez que hace falta.
#[derive(Default, Clone)]
pub struct Pob(Arc<Mutex<Option<Proceso>>>);

fn arrancar() -> Result<Proceso, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut cmd = Command::new(exe);
    cmd.env(crate::idioma::VARIABLE, crate::idioma::codigo());
    if let Some(dir) = carpeta_pob2() {
        cmd.env(VARIABLE_CARPETA, dir);
    }
    cmd.arg(ARG_TRABAJADOR).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let mut hijo = cmd.spawn().map_err(|e| tr!("No se pudo arrancar PoB2: {e}", "Couldn't start PoB2: {e}"))?;
    let entrada = hijo.stdin.take().ok_or_else(|| tr!("sin stdin", "no stdin"))?;
    let salida = BufReader::new(hijo.stdout.take().ok_or_else(|| tr!("sin stdout", "no stdout"))?);
    Ok(Proceso { hijo, entrada, salida })
}

fn pedir(p: &mut Proceso, peticion: &Value) -> Result<Value, String> {
    let op = peticion.get("op").and_then(|v| v.as_str()).unwrap_or("?");
    crate::logs::debug("rust/pob", &format!("Petición PoB2: {op}"));
    writeln!(p.entrada, "{peticion}").and_then(|_| p.entrada.flush()).map_err(|e| {
        crate::logs::error("rust/pob", &format!("PoB2 no responde ({op}): {e}"));
        tr!("PoB2 no responde: {e}", "PoB2 is not responding: {e}")
    })?;
    let mut linea = String::new();
    loop {
        linea.clear();
        let n = p.salida.read_line(&mut linea).map_err(|e| {
            crate::logs::error("rust/pob", &format!("Error leyendo salida de PoB2 ({op}): {e}"));
            format!("PoB2: {e}")
        })?;
        if n == 0 {
            crate::logs::error("rust/pob", &format!("PoB2 se cerró sin responder ({op})"));
            return Err(tr!("PoB2 se cerró sin responder", "PoB2 closed without responding"));
        }
        if let Some(resto) = linea.trim_end().strip_prefix(PREFIJO) {
            return serde_json::from_str(resto).map_err(|e| {
                crate::logs::error("rust/pob", &format!("Respuesta JSON inválida de PoB2 ({op}): {e}"));
                tr!("Respuesta de PoB2 no válida: {e}", "Invalid response from PoB2: {e}")
            });
        }
    }
}

impl Pob {
    /// Cierra el proceso hijo: la siguiente petición arranca otro.
    pub fn cerrar(&self) {
        if let Ok(mut guard) = self.0.lock() {
            *guard = None;
        }
    }

    /// Ejecuta `f` con el proceso hijo cerrado y sin que pueda arrancar otro: así se puede cambiar la carpeta de PoB2.
    pub fn parado<T>(&self, f: impl FnOnce() -> T) -> Result<T, String> {
        let mut guard = self.0.lock().map_err(|_| tr!("PoB2 bloqueado", "PoB2 is locked"))?;
        *guard = None;
        Ok(f())
    }

    fn peticion(&self, peticion: Value) -> Result<Value, String> {
        let mut guard = self.0.lock().map_err(|_| tr!("PoB2 bloqueado", "PoB2 is locked"))?;
        if guard.is_none() {
            *guard = Some(arrancar()?);
        }
        let resultado = pedir(guard.as_mut().unwrap(), &peticion);
        match resultado {
            // Si el hijo murió o se desincronizó, se descarta y se arranca otro en la próxima petición.
            Err(e) => {
                *guard = None;
                Err(e)
            }
            Ok(v) => match v.get("error").and_then(Value::as_str) {
                Some(msg) => {
                    if ["PoB2 no arrancó", "No se", "PoB2 didn't start", "Couldn't", "No Path of Building"].iter().any(|p| msg.starts_with(p)) {
                        *guard = None;
                    }
                    Err(msg.to_string())
                }
                None => Ok(v),
            },
        }
    }
}

// ---------- Builds ----------

/// Carpetas donde PoB2 guarda las builds: la de Documentos, la de un PoB2 portable y la que se elija en sus opciones.
pub(crate) fn carpetas_builds() -> Vec<PathBuf> {
    let bases = crate::instalacion::documentos().into_iter().map(|d| d.join("Path of Building (PoE2)")).chain(carpeta_pob2());
    let mut v = Vec::new();
    for base in bases {
        v.push(base.join("Builds"));
        v.extend(std::fs::read_to_string(base.join("Settings.xml")).ok().and_then(|xml| carpeta_elegida(&xml)));
    }
    v.retain(|d| d.is_dir());
    crate::instalacion::sin_repetir(v)
}

/// «Build save path» de las opciones de PoB2 (`buildPath` en Settings.xml); solo está si se cambió.
fn carpeta_elegida(xml: &str) -> Option<PathBuf> {
    let resto = xml.split_once("buildPath=\"")?.1;
    let valor = resto[..resto.find('"')?].replace("&apos;", "'").replace("&quot;", "\"").replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&");
    let ruta = PathBuf::from(valor.trim());
    ruta.is_absolute().then_some(ruta)
}

#[cfg(test)]
mod pruebas_carpetas {
    use super::*;

    #[test]
    fn carpeta_de_builds_elegida_en_pob2() {
        let xml = r#"<PathOfBuilding2><Misc betaTest="false" buildPath="D:/Mis builds/L&apos;arc &amp; co/"/></PathOfBuilding2>"#;
        assert_eq!(carpeta_elegida(xml), Some(PathBuf::from("D:/Mis builds/L'arc & co/")));
        assert_eq!(carpeta_elegida("<Misc betaTest=\"false\"/>"), None);
        assert_eq!(carpeta_elegida("<Misc buildPath=\"\"/>"), None);
    }
}

#[derive(Serialize)]
pub struct BuildPob {
    nombre: String,
    ruta: String,
    modificada: u64,
    /// Pegada en la app como código (pob_codigo.rs), no guardada desde PoB2.
    pegada: bool,
}

pub(crate) fn segundos(ruta: &Path) -> u64 {
    std::fs::metadata(ruta)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |d| d.as_secs())
}

fn listar(dir: &Path, prefijo: &str, profundidad: u8, pegada: bool, v: &mut Vec<BuildPob>) {
    let Ok(entradas) = std::fs::read_dir(dir) else { return };
    for e in entradas.flatten() {
        let ruta = e.path();
        let nombre = e.file_name().to_string_lossy().into_owned();
        if ruta.is_dir() && profundidad > 0 {
            listar(&ruta, &format!("{prefijo}{nombre}/"), profundidad - 1, pegada, v);
        } else if ruta.extension().is_some_and(|x| x.eq_ignore_ascii_case("xml")) {
            let nombre = format!("{prefijo}{}", nombre.trim_end_matches(".xml"));
            v.push(BuildPob { nombre, modificada: segundos(&ruta), ruta: ruta.to_string_lossy().into_owned(), pegada });
        }
    }
}

/// Solo se aceptan builds `.xml` dentro de las carpetas de builds de PoB2 o de la de builds pegadas.
pub(crate) fn ruta_valida(app: &AppHandle, ruta: &str) -> Result<PathBuf, String> {
    let p = std::fs::canonicalize(ruta).map_err(|_| tr!("La build ya no existe", "The build no longer exists"))?;
    let dentro = carpetas_builds().into_iter().chain(crate::pob_codigo::carpeta(app)).filter_map(|d| std::fs::canonicalize(d).ok()).any(|d| p.starts_with(d));
    if dentro && p.extension().is_some_and(|x| x.eq_ignore_ascii_case("xml")) {
        Ok(p)
    } else {
        Err(tr!("Esa build no está en la carpeta de builds de PoB2", "That build isn't in the PoB2 builds folder"))
    }
}

// ---------- Comandos ----------

/// PoB2 tarda (unos 2 s la primera vez): se le pregunta fuera del hilo de la interfaz.
pub(crate) async fn en_segundo_plano(pob: Pob, peticion: Value) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || pob.peticion(peticion)).await.map_err(|e| e.to_string())?
}

#[derive(Serialize)]
pub struct EstadoPob {
    /// Hay PoB2 para calcular, instalado por el usuario o descargado por la app.
    instalado: bool,
    /// El que se usa es el descargado por la app.
    propio: bool,
    /// Versión de PoB2 según su manifest.xml («0.26.0»).
    version: Option<String>,
    /// Versión anterior del PoB2 instalado a la que se puede volver tras actualizarlo desde la app.
    volver: Option<String>,
    /// Cambia al guardar cómo se calcula una build (pob_calculo.rs).
    calculo: u64,
    builds: Vec<BuildPob>,
}

/// Lee `<Version ... number="X">` del manifest.xml de PoB2.
fn version_pob2() -> Option<String> {
    let texto = std::fs::read_to_string(carpeta_pob2()?.join("manifest.xml")).ok()?;
    let etiqueta = &texto[texto.find("<Version")?..];
    let etiqueta = &etiqueta[..etiqueta.find('>')?];
    let resto = &etiqueta[etiqueta.find("number=\"")? + 8..];
    Some(resto[..resto.find('"')?].to_string())
}

#[tauri::command]
pub fn pob_estado(app: AppHandle) -> EstadoPob {
    let mut builds = Vec::new();
    for d in carpetas_builds() {
        listar(&d, "", 2, false, &mut builds);
    }
    if let Some(d) = crate::pob_codigo::carpeta(&app) {
        listar(&d, "", 0, true, &mut builds);
    }
    builds.sort_by(|a, b| b.modificada.cmp(&a.modificada));
    EstadoPob { instalado: carpeta_pob2().is_some(), propio: carpeta_instalada().is_none() && crate::pob_motor::carpeta().is_some(), version: version_pob2(), volver: crate::pob_instalado::version_anterior(), calculo: pob_calculo::revision(&app), builds }
}

/// Carga la build (si no lo estaba) y devuelve su nombre, clase y nivel. Sirve también para precalentar PoB2.
#[tauri::command]
pub async fn pob_build(app: AppHandle, pob: tauri::State<'_, Pob>, build: String) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "build", &build, Value::Null)?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Cierra el proceso de PoB2: la siguiente petición lo arranca de nuevo y relee la build y los datos de PoB2.
#[tauri::command]
pub async fn pob_reiniciar(pob: tauri::State<'_, Pob>) -> Result<(), String> {
    let pob = pob.inner().clone();
    // Puede esperar a que acabe un cálculo en marcha.
    tauri::async_runtime::spawn_blocking(move || {
        *pob.0.lock().map_err(|_| tr!("PoB2 bloqueado", "PoB2 is locked"))? = None;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Stats de la build antes y después de equipar el item en cada hueco donde cabe.
#[tauri::command]
pub async fn pob_delta(app: AppHandle, pob: tauri::State<'_, Pob>, build: String, texto: String) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "delta", &build, json!({ "texto": texto }))?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Como `pob_delta`, con una oferta del trade (texto en el formato de PoB2). `huecos`: solo esos; sin ellos, donde quepa.
#[tauri::command]
pub async fn pob_delta_trade(app: AppHandle, pob: tauri::State<'_, Pob>, build: String, texto: String, huecos: Option<Vec<String>>) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "delta", &build, json!({ "oferta": true, "texto": texto, "huecos": huecos }))?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Huecos de la build para los que se puede buscar una mejora, con la pieza puesta en cada uno.
#[tauri::command]
pub async fn pob_huecos(app: AppHandle, pob: tauri::State<'_, Pob>, build: String) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "huecos", &build, Value::Null)?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Ficha completa del personaje de la build activa (stats, equipo, skills y árbol de pasivas).
#[tauri::command]
pub async fn pob_personaje(app: AppHandle, pob: tauri::State<'_, Pob>, build: String) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "personaje", &build, Value::Null)?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Aportación de cada pieza equipada («Si te quitas esta pieza») y pieza más floja del set activo.
#[tauri::command]
pub async fn pob_impacto_equipo(app: AppHandle, pob: tauri::State<'_, Pob>, build: String) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "impacto_equipo", &build, Value::Null)?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Impacto «Si desactivas esta gema» para el tooltip de una gema concreta.
#[tauri::command]
pub async fn pob_impacto_gema(app: AppHandle, pob: tauri::State<'_, Pob>, build: String, grupo: u32, gema: u32) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "impacto_gema", &build, json!({ "grupo": grupo, "gema": gema }))?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Fichas de gemas por nombre, para las habilidades que puede dar una base. No necesita build.
#[tauri::command]
pub async fn pob_fichas_gema(pob: tauri::State<'_, Pob>, nombres: Vec<String>) -> Result<Value, String> {
    en_segundo_plano(pob.inner().clone(), json!({ "cmd": "fichas_gema", "nombres": nombres })).await
}

/// Optimizador automático sin guía: próximos nodos del árbol (1–3 puntos) y gemas de soporte alternativas.
#[tauri::command]
pub async fn pob_optimizador(app: AppHandle, pob: tauri::State<'_, Pob>, build: String, prioridad: String) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "optimizador", &build, json!({ "prioridad": prioridad }))?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Evalúa en PoB2 un conjunto de piezas a la vez (carrito de mejoras) sobre la build base limpia.
#[tauri::command]
pub async fn pob_evaluar_conjunto(
    app: AppHandle,
    pob: tauri::State<'_, Pob>,
    build: String,
    huecos: std::collections::BTreeMap<String, String>,
) -> Result<Value, String> {
    let peticion = pob_calculo::peticion_base(&app, "evaluar_conjunto", &build, json!({ "huecos": huecos }))?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Cambio de equipamiento para simular en PoB2 (equipar una pieza o quitar la actual).
#[derive(Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CambioSimulacion {
    pub accion: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub texto: Option<String>,
    #[serde(default)]
    pub copiar_runas: bool,
}

/// Simula un escenario completo de equipamiento sobre la build base limpia sin alterar los ajustes persistentes.
#[tauri::command]
pub async fn pob_simular_equipo(
    app: AppHandle,
    pob: tauri::State<'_, Pob>,
    build: String,
    cambios: std::collections::BTreeMap<String, CambioSimulacion>,
    set_armas: Option<u32>,
) -> Result<Value, String> {
    let peticion = pob_calculo::peticion_base(
        &app,
        "simular_equipo",
        &build,
        json!({ "cambios": cambios, "setArmas": set_armas }),
    )?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Cuánto vale cada mod del trade para la build en un hueco. `pesos`: lo que importa cada estadística de PoB2.
#[tauri::command]
pub async fn pob_pesos(app: AppHandle, pob: tauri::State<'_, Pob>, build: String, hueco: String, pesos: std::collections::BTreeMap<String, f64>) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "pesos", &build, json!({ "hueco": hueco, "pesos": pesos }))?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Item virtual del emulador de crafteo: su base y sus mods, con los rangos de cada tier.
#[derive(Serialize, serde::Deserialize)]
pub struct CraftPob {
    base: String,
    nivel: u32,
    lineas: Vec<String>,
    /// El implícito elegido, en las bases que dan uno de varios.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    variante: Option<String>,
}

/// Como `pob_delta`, con el item del emulador en vez de uno copiado del juego.
#[tauri::command]
pub async fn pob_craft(app: AppHandle, pob: tauri::State<'_, Pob>, build: String, craft: CraftPob) -> Result<Value, String> {
    let peticion = pob_calculo::peticion(&app, "delta", &build, json!({ "craft": craft }))?;
    en_segundo_plano(pob.inner().clone(), peticion).await
}

/// Fase 3 (crafteo): mods que pueden salir en la base del item (nivel, peso, texto con rangos) y esencias
/// aplicables. No necesita build. Ojo: en PoE2 los pesos de los datos del juego son 1/0, no los reales.
#[tauri::command]
pub async fn pob_mods(pob: tauri::State<'_, Pob>, texto: String) -> Result<Value, String> {
    en_segundo_plano(pob.inner().clone(), json!({ "cmd": "mods", "texto": texto })).await
}
