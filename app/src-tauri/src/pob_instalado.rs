//! Pone al día el PoB2 que el usuario tiene instalado, con el botón del aviso de versión.
//!
//! El actualizador de PoB2 solo funciona dentro de su ventana y no guarda copia, así que aquí se hace lo mismo que él
//! (comparar los archivos con `manifest.xml` y bajar los que cambian) con dos añadidos:
//! - Nada se toca hasta tenerlo todo bajado y comprobado, y lo que se cambia se aparta antes en `copia.nueva`.
//! - Si algo falla o la app se cierra a medias, se devuelve todo a su sitio (`recuperar`, también al arrancar).
//!
//! Solo se tocan los archivos de la lista oficial: las builds y los ajustes del usuario no están en ella.

use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::pob::Pob;
use crate::pob_motor::{self as motor, Archivo};
use crate::tr;

const EXE: &str = "Path of Building-PoE2.exe";
const MANIFEST: &str = "manifest.xml";
const LISTA_COPIA: &str = "copia.json";
/// Una actualización que PoB2 bajó por su cuenta y no llegó a aplicar: con la nueva ya puesta, la estropearía.
const PENDIENTES: [&str; 3] = ["Update/opFile.txt", "Update/opFileRuntime.txt", "Update/manifest.xml"];

/// Lo que se apartó de la instalación. Se escribe antes de tocar nada.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
struct Copia {
    de: String,
    a: String,
    carpeta: PathBuf,
    /// Archivos que ya estaban y se cambian o se quitan.
    cambiados: Vec<String>,
    /// Archivos que no estaban.
    nuevos: Vec<String>,
}

/// Dónde se baja y se guarda la copia, dentro de los datos de la app.
struct Sitio(PathBuf);

impl Sitio {
    fn de_la_app() -> Result<Self, String> {
        Ok(Self(motor::destino()?.with_file_name("pob2-instalado")))
    }
    fn bajado(&self) -> PathBuf {
        self.0.join("bajado")
    }
    /// Copia de la última actualización terminada.
    fn copia(&self) -> PathBuf {
        self.0.join("copia")
    }
    /// Copia de un cambio sin terminar: si existe, hay que devolverla.
    fn a_medias(&self) -> PathBuf {
        self.0.join("copia.nueva")
    }
}

fn leer_copia(d: &Path) -> Option<Copia> {
    serde_json::from_slice(&fs::read(d.join(LISTA_COPIA)).ok()?).ok()
}

fn borrar_carpeta(d: &Path) -> io::Result<()> {
    match fs::remove_dir_all(d) {
        Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}

/// Mueve un archivo creando su carpeta. Reintenta si un antivirus o el indexador lo tienen cogido un momento.
fn mover(de: &Path, a: &Path) -> io::Result<()> {
    if let Some(d) = a.parent() {
        fs::create_dir_all(d)?;
    }
    let mut intento = 0;
    loop {
        match fs::rename(de, a) {
            Err(e) if e.kind() == io::ErrorKind::CrossesDevices => {
                fs::copy(de, a)?;
                return fs::remove_file(de);
            }
            Err(e) if matches!(e.raw_os_error(), Some(5 | 32)) && intento < 8 => {
                intento += 1;
                std::thread::sleep(Duration::from_millis(100));
            }
            r => return r,
        }
    }
}

/// Reserva los ejecutables de PoB2: falla si está abierto y, mientras dure, impide que se abra.
fn reservar(dir: &Path) -> Result<Vec<File>, String> {
    let mut v = Vec::new();
    for exe in [EXE, "Update.exe"] {
        let ruta = dir.join(exe);
        if !ruta.is_file() {
            continue;
        }
        let mut opciones = fs::OpenOptions::new();
        opciones.read(true).write(true);
        #[cfg(windows)]
        {
            use std::os::windows::fs::OpenOptionsExt;
            const FILE_SHARE_DELETE: u32 = 4; // para poder apartarlo con la reserva puesta
            opciones.share_mode(FILE_SHARE_DELETE);
        }
        let mut intento = 0;
        v.push(loop {
            match opciones.open(&ruta) {
                Ok(f) => break f,
                Err(e) if e.raw_os_error() == Some(32) && intento >= 5 => {
                    return Err(tr!("Path of Building está abierto. Ciérralo y vuelve a pulsar el botón", "Path of Building is open. Close it and press the button again"));
                }
                Err(e) if e.raw_os_error() == Some(32) => {
                    intento += 1;
                    std::thread::sleep(Duration::from_millis(100));
                }
                Err(e) => return Err(tr!("No se puede escribir en la carpeta de PoB2: {e}", "Can't write to the PoB2 folder: {e}")),
            }
        });
    }
    Ok(v)
}

/// Aparta lo que cambia y pone lo nuevo. El manifest va el último. No deshace: de eso se encarga quien llama.
fn aplicar(copia: &Copia, bajado: &Path, a_medias: &Path) -> io::Result<()> {
    let guardados = a_medias.join("archivos");
    fs::create_dir_all(&guardados)?;
    let mut f = File::create(a_medias.join(LISTA_COPIA))?;
    f.write_all(&serde_json::to_vec(copia)?)?;
    f.sync_all()?;

    let cambiados: HashSet<_> = copia.cambiados.iter().collect();
    let mut rutas: Vec<_> = copia.cambiados.iter().chain(&copia.nuevos).collect();
    rutas.sort_by_key(|r| (r.as_str() == MANIFEST, r.ends_with(".exe")));
    for r in rutas {
        let destino = copia.carpeta.join(r);
        if cambiados.contains(r) {
            mover(&destino, &guardados.join(r))?;
        }
        let nuevo = bajado.join(r);
        if nuevo.is_file() {
            mover(&nuevo, &destino)?;
        }
    }
    Ok(())
}

/// Devuelve a su sitio lo apartado. Se puede repetir si se queda a medias: lo que ya volvió no está en la copia.
fn deshacer(copia: &Copia, a_medias: &Path) -> io::Result<()> {
    let guardados = a_medias.join("archivos");
    for r in &copia.nuevos {
        match fs::remove_file(copia.carpeta.join(r)) {
            Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(e),
            _ => {}
        }
    }
    let mut rutas: Vec<_> = copia.cambiados.iter().collect();
    rutas.sort_by_key(|r| r.as_str() == MANIFEST);
    for r in rutas {
        let guardado = guardados.join(r);
        if guardado.is_file() {
            mover(&guardado, &copia.carpeta.join(r))?;
        }
    }
    borrar_carpeta(a_medias)
}

fn version_en(dir: &Path) -> Option<String> {
    motor::version(&fs::read_to_string(dir.join(MANIFEST)).ok()?)
}

/// Si quedó un cambio a medias, deja PoB2 como estaba.
fn recuperar(sitio: &Sitio) -> Result<(), String> {
    let d = sitio.a_medias();
    if !d.exists() {
        return Ok(());
    }
    let error = |e: io::Error| tr!("No se pudo devolver PoB2 a como estaba: {e}", "Couldn't restore PoB2: {e}");
    // Sin lista no se había tocado nada todavía.
    let Some(copia) = leer_copia(&d) else { return borrar_carpeta(&d).map_err(error) };
    // Con otra versión puesta, PoB2 ya se ha reparado y actualizado solo: devolver lo de antes lo estropearía.
    if version_en(&copia.carpeta).is_some_and(|v| v != copia.de && v != copia.a) {
        return borrar_carpeta(&d).map_err(error);
    }
    let _reserva = reservar(&copia.carpeta)?;
    deshacer(&copia, &d).map_err(error)
}

/// Lo que hay que cambiar en `dir` para dejarlo como dice el manifest publicado.
fn diferencias(dir: &Path, local: &str, publicado: &str) -> Result<(Vec<Archivo>, Vec<String>), String> {
    let todos = motor::todos(publicado)?;
    let siguiente = AtomicUsize::new(0);
    let hilos = std::thread::available_parallelism().map_or(4, |n| n.get().clamp(2, 6));
    let mut bajar: Vec<usize> = std::thread::scope(|s| {
        let tareas: Vec<_> = (0..hilos)
            .map(|_| {
                s.spawn(|| {
                    let mut v = Vec::new();
                    while let Some((i, a)) = Some(siguiente.fetch_add(1, Ordering::Relaxed)).and_then(|i| Some((i, todos.get(i)?))) {
                        if !fs::read(dir.join(&a.nombre)).is_ok_and(|d| motor::coincide(&d, &a.sha1)) {
                            v.push(i);
                        }
                    }
                    v
                })
            })
            .collect();
        tareas.into_iter().flat_map(|t| t.join().unwrap()).collect()
    });
    bajar.sort_unstable();

    // Windows no distingue mayúsculas: un archivo que solo cambia en eso no se borra.
    let quedan: HashSet<_> = todos.iter().map(|a| a.nombre.to_lowercase()).collect();
    let sobran = motor::nombres(local).into_iter().filter(|n| motor::nombre_oficial(n) && !quedan.contains(&n.to_lowercase()));
    let quitar = sobran.chain(PENDIENTES.map(String::from)).filter(|n| dir.join(n).is_file()).collect();
    Ok((bajar.into_iter().map(|i| todos[i].clone()).collect(), quitar))
}

/// Actualiza `dir` a lo publicado en `rama`. Devuelve la versión puesta.
async fn actualizar(
    dir: PathBuf,
    sitio: Sitio,
    pob: Pob,
    rama: &'static str,
    progreso: impl Fn(usize, usize) + Send + Sync + 'static,
) -> Result<String, String> {
    let guardar = |e: io::Error| tr!("No se pudo guardar PoB2: {e}", "Couldn't save PoB2: {e}");
    let local = fs::read_to_string(dir.join(MANIFEST)).map_err(|e| tr!("No se puede leer la versión de tu PoB2: {e}", "Couldn't read your PoB2 version: {e}"))?;
    if motor::rama(&local) != Some("master") {
        return Err(tr!("Tu PoB2 no es la versión normal (beta o de desarrollo): actualízalo desde el propio PoB2", "Your PoB2 isn't the regular version (beta or development): update it from PoB2 itself"));
    }
    recuperar(&sitio)?;
    drop(reservar(&dir)?); // si está abierto, se dice antes de bajar nada

    let cliente = motor::cliente()?;
    let publicado = motor::bajar_manifest(&cliente, rama).await?;
    let sin_version = || tr!("No se pudo leer la versión de PoB2", "Couldn't read the PoB2 version");
    let (de, a) = (motor::version(&local).ok_or_else(sin_version)?, motor::version(&publicado).ok_or_else(sin_version)?);
    if rama == "master" && !motor::es_posterior(&a, &de) {
        return Err(tr!("PoB2 ya está al día ({de})", "PoB2 is already up to date ({de})"));
    }

    let (d, l, p) = (dir.clone(), local, publicado.clone());
    let (bajar, quitar) = tauri::async_runtime::spawn_blocking(move || diferencias(&d, &l, &p)).await.map_err(|e| e.to_string())??;
    let bajado = sitio.bajado();
    fs::create_dir_all(&bajado).map_err(guardar)?;
    motor::bajar_lista(&cliente, rama, bajar.clone(), &bajado, &bajado, progreso).await?;
    fs::write(bajado.join(MANIFEST), motor::manifest_local(&publicado)).map_err(guardar)?;

    let version = a.clone();
    tauri::async_runtime::spawn_blocking(move || {
        pob.parado(|| {
            let _reserva = reservar(&dir)?;
            let (cambiados, nuevos): (Vec<_>, Vec<_>) =
                bajar.into_iter().map(|a| a.nombre).chain([MANIFEST.to_string()]).partition(|n| dir.join(n).is_file());
            // Restos de un intento anterior no deben colarse en el sitio de algo que se quita.
            for q in &quitar {
                let _ = fs::remove_file(bajado.join(q));
            }
            let copia = Copia { de, a, carpeta: dir.clone(), cambiados: cambiados.into_iter().chain(quitar).collect(), nuevos };
            let a_medias = sitio.a_medias();
            if let Err(e) = aplicar(&copia, &bajado, &a_medias) {
                return Err(match deshacer(&copia, &a_medias) {
                    Ok(()) => tr!("No se pudo actualizar PoB2 y se ha dejado como estaba: {e}", "Couldn't update PoB2; it was left as it was: {e}"),
                    Err(f) => tr!(
                        "No se pudo actualizar PoB2 ({e}) ni devolverlo del todo a como estaba ({f}). La copia está guardada: reinicia DoryaniLab con PoB2 cerrado para recuperarlo",
                        "Couldn't update PoB2 ({e}) or fully restore it ({f}). The backup is safe: restart DoryaniLab with PoB2 closed to recover it"
                    ),
                });
            }
            // Ya está puesta. Si la copia no se puede dejar como la última, se queda sin «Volver», no a medias.
            if borrar_carpeta(&sitio.copia()).and_then(|()| mover(&a_medias, &sitio.copia())).is_err() {
                let _ = fs::remove_file(a_medias.join(LISTA_COPIA));
            }
            let _ = borrar_carpeta(&bajado);
            Ok(())
        })
    })
    .await
    .map_err(|e| e.to_string())???;
    Ok(version)
}

/// Copia a la que se puede volver: la de la versión que sigue puesta en esa carpeta.
fn copia_util(sitio: &Sitio, dir: &Path) -> Option<Copia> {
    leer_copia(&sitio.copia()).filter(|c| c.carpeta == dir && version_en(dir).as_deref() == Some(c.a.as_str()))
}

fn volver(sitio: &Sitio, dir: &Path) -> Result<String, String> {
    recuperar(sitio)?;
    let copia = copia_util(sitio, dir).ok_or_else(|| tr!("No hay ninguna versión anterior guardada", "There's no previous version saved"))?;
    let _reserva = reservar(dir)?;
    let error = |e: io::Error| tr!("No se pudo devolver PoB2 a como estaba: {e}", "Couldn't restore PoB2: {e}");
    // Pasa a ser un cambio a medias: si se corta, se termina la próxima vez.
    mover(&sitio.copia(), &sitio.a_medias()).map_err(error)?;
    deshacer(&copia, &sitio.a_medias()).map_err(error)?;
    Ok(copia.de)
}

/// Versión anterior a la que se puede volver con el botón.
pub fn version_anterior() -> Option<String> {
    Some(copia_util(&Sitio::de_la_app().ok()?, &crate::pob::carpeta_instalada()?)?.de)
}

/// Al arrancar la app: termina de recuperar PoB2 si se cortó una actualización.
pub fn preparar(app: &AppHandle) {
    let Ok(sitio) = Sitio::de_la_app() else { return };
    if !sitio.a_medias().exists() {
        return;
    }
    let pob = app.state::<Pob>().inner().clone();
    std::thread::spawn(move || {
        let Ok(_turno) = motor::Turno::tomar() else { return };
        if let Err(e) | Ok(Err(e)) = pob.parado(|| recuperar(&sitio)) {
            eprintln!("{e}");
        }
    });
}

fn instalada() -> Result<PathBuf, String> {
    crate::pob::carpeta_instalada().ok_or_else(|| tr!("No se encuentra Path of Building PoE2 instalado", "No Path of Building PoE2 installation found"))
}

/// Botón «Actualizar PoB2»: devuelve la versión puesta. Avisa del avance con `pob-motor-progreso`.
#[tauri::command]
pub async fn pob_instalado_actualizar(app: AppHandle, pob: tauri::State<'_, Pob>) -> Result<String, String> {
    let _turno = motor::Turno::tomar()?;
    let numero = actualizar(instalada()?, Sitio::de_la_app()?, pob.inner().clone(), "master", motor::avisar_progreso(app)).await?;
    motor::anotar_revisada(&numero);
    Ok(numero)
}

/// Botón «Volver a la X»: devuelve lo que cambió la última actualización.
#[tauri::command]
pub async fn pob_instalado_volver(pob: tauri::State<'_, Pob>) -> Result<String, String> {
    let _turno = motor::Turno::tomar()?;
    let (dir, sitio, pob) = (instalada()?, Sitio::de_la_app()?, pob.inner().clone());
    tauri::async_runtime::spawn_blocking(move || pob.parado(|| volver(&sitio, &dir))).await.map_err(|e| e.to_string())??
}

#[cfg(test)]
mod pruebas {
    use super::*;
    use std::collections::BTreeMap;

    struct Mesa(PathBuf);
    impl Mesa {
        fn nueva(nombre: &str) -> Self {
            let d = std::env::temp_dir().join(format!("omp-instalado-{nombre}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&d);
            let m = Self(d);
            for (r, t) in [("pob/a.lua", "a1"), ("pob/sub/b.lua", "b1"), ("pob/viejo.lua", "v"), ("pob/Builds/mia.xml", "build"), ("pob/Settings.xml", "ajustes")] {
                m.escribir(r, t);
            }
            m.escribir("pob/manifest.xml", &version_xml("1.0"));
            for (r, t) in [("a.lua", "a2"), ("sub/b.lua", "b2"), ("nueva/c.lua", "c2")] {
                m.escribir(&format!("datos/bajado/{r}"), t);
            }
            m.escribir("datos/bajado/manifest.xml", &version_xml("1.1"));
            m
        }
        fn escribir(&self, r: &str, t: &str) {
            let p = self.0.join(r);
            fs::create_dir_all(p.parent().unwrap()).unwrap();
            fs::write(p, t).unwrap();
        }
        fn pob(&self) -> PathBuf {
            self.0.join("pob")
        }
        fn sitio(&self) -> Sitio {
            Sitio(self.0.join("datos"))
        }
        fn copia(&self) -> Copia {
            let v = |l: &[&str]| l.iter().map(|s| s.to_string()).collect();
            Copia { de: "1.0".into(), a: "1.1".into(), carpeta: self.pob(), cambiados: v(&["a.lua", "sub/b.lua", MANIFEST, "viejo.lua"]), nuevos: v(&["nueva/c.lua"]) }
        }
        fn aplicar(&self) -> io::Result<()> {
            aplicar(&self.copia(), &self.sitio().bajado(), &self.sitio().a_medias())
        }
    }
    impl Drop for Mesa {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn version_xml(v: &str) -> String {
        format!("<PoBVersion><Version branch=\"master\" platform=\"win32\" number=\"{v}\"/></PoBVersion>")
    }

    /// Todos los archivos y su contenido.
    fn foto(d: &Path) -> BTreeMap<PathBuf, Vec<u8>> {
        fn andar(d: &Path, base: &Path, v: &mut BTreeMap<PathBuf, Vec<u8>>) {
            for e in fs::read_dir(d).unwrap().flatten() {
                let p = e.path();
                if p.is_dir() {
                    andar(&p, base, v);
                } else {
                    v.insert(p.strip_prefix(base).unwrap().to_path_buf(), fs::read(&p).unwrap());
                }
            }
        }
        let mut v = BTreeMap::new();
        andar(d, d, &mut v);
        v
    }

    #[test]
    fn aplica_y_vuelve_sin_tocar_lo_del_usuario() {
        let m = Mesa::nueva("vuelve");
        let antes = foto(&m.pob());
        m.aplicar().unwrap();
        let ahora = foto(&m.pob());
        assert_eq!(ahora[Path::new("a.lua")], b"a2");
        assert_eq!(ahora[&PathBuf::from("nueva/c.lua")], b"c2");
        assert!(!ahora.contains_key(Path::new("viejo.lua")));
        for mio in ["Builds/mia.xml", "Settings.xml"] {
            assert_eq!(ahora[&PathBuf::from(mio)], antes[&PathBuf::from(mio)]);
        }
        fs::rename(m.sitio().a_medias(), m.sitio().copia()).unwrap();
        assert_eq!(volver(&m.sitio(), &m.pob()).unwrap(), "1.0");
        assert_eq!(foto(&m.pob()), antes);
        assert!(volver(&m.sitio(), &m.pob()).is_err());
    }

    #[test]
    fn un_corte_en_cualquier_punto_se_recupera() {
        // Cada vuelta «se corta» en un archivo distinto: el que falta en lo bajado se sustituye por una carpeta ocupada.
        let antes = foto(&Mesa::nueva("corte").pob());
        for corte in ["a.lua", "sub/b.lua", "nueva/c.lua", MANIFEST] {
            let m = Mesa::nueva("corte");
            let guardado = m.sitio().a_medias().join("archivos").join(corte);
            if corte == "nueva/c.lua" {
                m.escribir("pob/nueva", "un archivo donde va la carpeta");
            } else {
                fs::create_dir_all(guardado.join("ocupada")).unwrap();
            }
            assert!(m.aplicar().is_err(), "{corte}");
            if corte == "nueva/c.lua" {
                fs::remove_file(m.pob().join("nueva")).unwrap();
            }
            recuperar(&m.sitio()).unwrap();
            assert_eq!(foto(&m.pob()), antes, "{corte}");
            assert!(!m.sitio().a_medias().exists());
        }
    }

    #[test]
    fn no_devuelve_lo_de_antes_si_pob2_ya_va_por_otra_version() {
        let m = Mesa::nueva("otra");
        m.aplicar().unwrap();
        m.escribir("pob/manifest.xml", &version_xml("1.2"));
        let antes = foto(&m.pob());
        recuperar(&m.sitio()).unwrap();
        assert_eq!(foto(&m.pob()), antes);
        assert!(!m.sitio().a_medias().exists());
    }

    #[cfg(windows)]
    #[test]
    fn con_pob2_abierto_no_hace_nada_y_mientras_dura_no_se_abre() {
        let m = Mesa::nueva("abierto");
        let exe = m.pob().join(EXE);
        let ping = PathBuf::from(std::env::var_os("SystemRoot").unwrap()).join("System32/PING.EXE");
        fs::copy(ping, &exe).unwrap();
        let abrir = || std::process::Command::new(&exe).args(["-n", "30", "127.0.0.1"]).stdout(std::process::Stdio::null()).spawn();
        let mut hijo = abrir().unwrap();
        assert!(reservar(&m.pob()).is_err());
        hijo.kill().unwrap();
        hijo.wait().unwrap();
        let reserva = reservar(&m.pob()).unwrap();
        assert!(abrir().is_err());
        // Con la reserva puesta se puede apartar.
        mover(&exe, &m.0.join("apartado.exe")).unwrap();
        drop(reserva);
    }

    /// Actualiza y vuelve atrás una copia de PoB2 (nunca la instalación): `OMP_POB2_COPIA=<carpeta> cargo test pob_real -- --ignored --nocapture`
    #[test]
    #[ignore = "usa la red y una copia de PoB2"]
    fn pob_real() {
        let dir = PathBuf::from(std::env::var_os("OMP_POB2_COPIA").expect("OMP_POB2_COPIA"));
        assert_ne!(Some(&dir), crate::pob::carpeta_instalada().as_ref());
        let datos = dir.with_extension("datos");
        let _ = fs::remove_dir_all(&datos);
        let vieja_rama: &'static str = Box::leak(std::env::var("OMP_POB2_VIEJA").unwrap_or("v0.28.0".into()).into_boxed_str());
        let poner = |rama| {
            let t = std::time::Instant::now();
            let v = tauri::async_runtime::block_on(actualizar(dir.clone(), Sitio(datos.clone()), Pob::default(), rama, |_, _| {})).unwrap();
            let c = leer_copia(&Sitio(datos.clone()).copia()).unwrap();
            eprintln!("{rama}: {} -> {v}, {} cambiados, {} nuevos, {:?}", c.de, c.cambiados.len(), c.nuevos.len(), t.elapsed());
        };
        poner(vieja_rama);
        let vieja = foto(&dir);
        poner("master");
        let nueva = foto(&dir);
        assert!(vieja != nueva);
        assert_eq!(volver(&Sitio(datos.clone()), &dir).unwrap(), vieja_rama.trim_start_matches('v'));
        assert!(foto(&dir) == vieja, "volver no lo deja igual");
        poner("master");
        assert!(foto(&dir) == nueva);
        let _ = fs::remove_dir_all(&datos);
    }
}
