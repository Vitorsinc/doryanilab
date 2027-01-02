//! Control de las peticiones al trade de GGG: cuenta todas las de la app, con y sin sesión, y dice cuánto hay que esperar
//! antes de la siguiente para no llegar al límite. Pasarse cuesta un bloqueo de hasta una hora, y se lleva por IP.

use std::collections::HashMap;

use reqwest::header::HeaderMap;
use serde::{Deserialize, Serialize};

/// Un límite: peticiones que caben en un periodo (segundos).
type Ventana = (u64, u64);

const HORAS_6: u64 = 21_600;
/// Margen sobre cada periodo: GGG cuenta cuando le llega la petición, no cuando sale de aquí.
const COLCHON_MS: u64 = 500;

/// Límites por IP sin sesión, los más estrictos (medidos en octubre y diciembre de 2026). Los de las cabeceras los sustituyen.
fn ventanas_ip(grupo: &str) -> &'static [Ventana] {
    match grupo {
        "search" => &[(5, 10), (15, 60), (30, 300), (600, HORAS_6)],
        "fetch" => &[(12, 4), (16, 12), (50, 300), (1000, HORAS_6)],
        _ => &[],
    }
}

/// Límites por cuenta: solo cuentan las peticiones con POESESSID.
fn ventanas_cuenta(grupo: &str) -> &'static [Ventana] {
    match grupo {
        "search" => &[(3, 5)],
        "fetch" => &[(6, 4)],
        _ => &[],
    }
}

/// Peticiones que se usan de cada límite: se dejan algunas libres para la web del trade y PoB2, que gastan de la misma IP.
fn tope(maximo: u64) -> u64 {
    let margen = match maximo {
        0..=1 => 0,
        2..=19 => 1,
        20..=99 => 2,
        _ => 10,
    };
    maximo - margen
}

#[derive(Serialize, Deserialize, Clone, Copy)]
struct Marca {
    /// Cuándo se hizo (ms desde 1970).
    t: u64,
    sesion: bool,
}

/// Lo que se guarda en disco. Las horas van en ms desde 1970 para que sirvan al volver a abrir la app.
#[derive(Serialize, Deserialize, Default)]
pub struct Limites {
    #[serde(default)]
    marcas: HashMap<String, Vec<Marca>>,
    /// Hasta cuándo ha bloqueado GGG cada grupo.
    #[serde(default)]
    bloqueos: HashMap<String, u64>,
    /// Límites leídos de las cabeceras, por grupo: (por IP sin sesión, por cuenta).
    #[serde(skip)]
    leidas: HashMap<String, (Vec<Ventana>, Vec<Ventana>)>,
}

impl Limites {
    /// Lee lo guardado, sin fiarse de horas futuras (si se ha cambiado el reloj, no debe quedar bloqueado para siempre).
    pub fn leer(texto: &str, ahora: u64) -> Self {
        let mut l: Self = serde_json::from_str(texto).unwrap_or_default();
        for m in l.marcas.values_mut() {
            m.retain(|x| x.t <= ahora && ahora - x.t < HORAS_6 * 1000);
        }
        l.bloqueos.retain(|_, hasta| *hasta > ahora && *hasta - ahora <= HORAS_6 * 1000);
        l
    }

    fn ip(&self, grupo: &str) -> Vec<Ventana> {
        self.leidas.get(grupo).map(|l| &l.0).filter(|v| !v.is_empty()).cloned().unwrap_or_else(|| ventanas_ip(grupo).to_vec())
    }

    fn cuenta(&self, grupo: &str) -> Vec<Ventana> {
        self.leidas.get(grupo).map(|l| &l.1).filter(|v| !v.is_empty()).cloned().unwrap_or_else(|| ventanas_cuenta(grupo).to_vec())
    }

    /// Horas de las peticiones que aún cuentan en un periodo, de la más nueva a la más antigua.
    fn dentro(&self, grupo: &str, periodo: u64, solo_sesion: bool, ahora: u64) -> Vec<u64> {
        let desde = ahora.saturating_sub(periodo * 1000 + COLCHON_MS);
        let mut v: Vec<u64> =
            self.marcas.get(grupo).into_iter().flatten().filter(|m| m.t > desde && (m.sesion || !solo_sesion)).map(|m| m.t).collect();
        v.sort_unstable_by(|a, b| b.cmp(a));
        v
    }

    /// Lo que queda del bloqueo de GGG, en ms.
    fn bloqueo(&self, grupo: &str, ahora: u64) -> u64 {
        self.bloqueos.get(grupo).map_or(0, |h| h.saturating_sub(ahora))
    }

    /// Cuánto falta (ms) para poder pedir sin pasarse. 0 = ya.
    pub fn espera(&self, grupo: &str, sesion: bool, ahora: u64) -> u64 {
        let mut espera = self.bloqueo(grupo, ahora);
        let ip = self.ip(grupo).into_iter().map(|v| (v, false));
        let cuenta = self.cuenta(grupo).into_iter().map(|v| (v, true)).filter(|_| sesion);
        for ((maximo, periodo), solo_sesion) in ip.chain(cuenta) {
            let hechas = self.dentro(grupo, periodo, solo_sesion, ahora);
            let tope = tope(maximo) as usize;
            // Hay sitio cuando caduque la que ocupa el último hueco.
            if let Some(t) = tope.checked_sub(1).and_then(|i| hechas.get(i)) {
                espera = espera.max((t + periodo * 1000 + COLCHON_MS).saturating_sub(ahora));
            }
        }
        espera
    }

    /// Apunta una petición si ya se puede hacer. Si no, devuelve cuánto falta (ms).
    pub fn pedir(&mut self, grupo: &str, sesion: bool, ahora: u64) -> Result<(), u64> {
        match self.espera(grupo, sesion, ahora) {
            0 => {
                let m = self.marcas.entry(grupo.to_string()).or_default();
                m.retain(|x| ahora.saturating_sub(x.t) < HORAS_6 * 1000);
                m.push(Marca { t: ahora, sesion });
                Ok(())
            }
            ms => Err(ms),
        }
    }

    /// Pone al día la cuenta con las cabeceras de GGG, que incluyen lo gastado fuera de la app.
    ///
    /// `X-Rate-Limit-Ip: 8:10:60,15:60:120` son reglas `peticiones:periodo:penalización` y
    /// `X-Rate-Limit-Ip-State: 3:10:0,5:60:0` el estado `peticiones:periodo:penalización activa`.
    pub fn respuesta(&mut self, grupo: &str, sesion: bool, cabeceras: &HeaderMap, estado: u16, ahora: u64) {
        let texto = |n: &str| cabeceras.get(n).and_then(|v| v.to_str().ok()).unwrap_or("");
        let mut castigo = match (estado, texto("retry-after").trim().parse::<u64>()) {
            (429, Ok(s)) => s,
            (429, _) => 60,
            _ => 0,
        };
        // La cuenta va antes: lo que añada cuenta también para la IP.
        for regla in ["account", "ip", "client"] {
            let limite = tripletas(texto(&format!("x-rate-limit-{regla}")));
            let gastado = tripletas(texto(&format!("x-rate-limit-{regla}-state")));
            castigo = gastado.iter().map(|x| x.2).fold(castigo, u64::max);
            if regla == "client" {
                continue;
            }
            let de_cuenta = regla == "account";
            // Con sesión, GGG da más margen a la IP. Se usa siempre el de sin sesión, que es el que se puede romper.
            if !limite.is_empty() && (de_cuenta || !sesion) {
                let l = self.leidas.entry(grupo.to_string()).or_default();
                *(if de_cuenta { &mut l.1 } else { &mut l.0 }) = limite.iter().map(|x| (x.0, x.1)).collect();
            }
            self.igualar(grupo, &gastado, de_cuenta, ahora);
        }
        if castigo > 0 {
            let hasta = ahora + castigo * 1000;
            let b = self.bloqueos.entry(grupo.to_string()).or_default();
            *b = hasta.max(*b);
        }
    }

    /// Si GGG cuenta más peticiones que la app, añade las que faltan. Se ponen lo más antiguas que pueden ser: fuera del
    /// periodo anterior, más corto, donde GGG no las ha contado.
    fn igualar(&mut self, grupo: &str, gastado: &[(u64, u64, u64)], sesion: bool, ahora: u64) {
        let mut ventanas: Vec<Ventana> = gastado.iter().map(|x| (x.0, x.1)).collect();
        ventanas.sort_unstable_by_key(|v| v.1);
        let mut anterior = 0;
        for (hechas, periodo) in ventanas {
            let faltan = hechas.min(5000).saturating_sub(self.dentro(grupo, periodo, sesion, ahora).len() as u64);
            let t = if anterior == 0 { ahora } else { ahora.saturating_sub(anterior * 1000 + COLCHON_MS) };
            self.marcas.entry(grupo.to_string()).or_default().extend((0..faltan).map(|_| Marca { t, sesion }));
            anterior = periodo;
        }
    }

    /// true si queda poco en algún periodo de un minuto o más: hay que avisar y no gastar búsquedas que no se hayan pedido.
    /// Los periodos cortos no cuentan: ahí basta con esperar unos segundos.
    pub fn poco(&self, grupo: &str, ahora: u64) -> bool {
        self.ip(grupo).into_iter().filter(|v| v.1 >= 60).any(|(maximo, periodo)| {
            let tope = tope(maximo);
            let libres = tope.saturating_sub(self.dentro(grupo, periodo, false, ahora).len() as u64);
            libres <= (tope / 5).clamp(2, 5)
        })
    }

    /// El límite por IP más apurado: (libres, las que usa la app como mucho, periodo). None si no se ha pedido nada.
    pub fn cupo(&self, grupo: &str, ahora: u64) -> Option<(u64, u64, u64)> {
        self.marcas.get(grupo).filter(|m| !m.is_empty())?;
        self.ip(grupo)
            .into_iter()
            .map(|(maximo, periodo)| {
                let maximo = tope(maximo);
                (maximo.saturating_sub(self.dentro(grupo, periodo, false, ahora).len() as u64), maximo, periodo)
            })
            // Proporción libre más baja, comparada sin dividir.
            .min_by(|a, b| (a.0 * b.1).cmp(&(b.0 * a.1)))
    }
}

fn tripletas(s: &str) -> Vec<(u64, u64, u64)> {
    s.split(',')
        .filter_map(|x| {
            let mut p = x.trim().split(':').map(|n| n.parse::<u64>().ok());
            Some((p.next()??, p.next()??, p.next()??))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const T: u64 = 1_800_000_000_000;

    fn cabeceras(pares: &[(&'static str, &'static str)]) -> HeaderMap {
        let mut h = HeaderMap::new();
        for (n, v) in pares {
            h.insert(*n, v.parse().unwrap());
        }
        h
    }

    /// Hace peticiones lo más rápido que se le deja y devuelve cuándo salió cada una.
    fn seguidas(l: &mut Limites, cuantas: usize, sesion: impl Fn(usize) -> bool) -> Vec<u64> {
        let mut ahora = T;
        (0..cuantas)
            .map(|i| {
                while let Err(ms) = l.pedir("search", sesion(i), ahora) {
                    ahora += ms;
                }
                ahora
            })
            .collect()
    }

    fn maximo_en(horas: &[u64], periodo: u64) -> usize {
        horas.iter().map(|a| horas.iter().filter(|b| *b >= a && **b - a <= periodo * 1000).count()).max().unwrap()
    }

    #[test]
    fn nunca_pasa_de_los_limites_mezclando_con_y_sin_sesion() {
        let h = seguidas(&mut Limites::default(), 200, |i| i % 3 == 0);
        for (maximo, periodo) in [(5, 10), (15, 60), (30, 300)] {
            assert!(maximo_en(&h, periodo) < maximo, "{periodo} s");
        }
        let con_sesion: Vec<u64> = seguidas(&mut Limites::default(), 40, |_| true);
        assert!(maximo_en(&con_sesion, 5) < 3);
    }

    #[test]
    fn las_primeras_salen_sin_esperar() {
        let h = seguidas(&mut Limites::default(), 5, |_| false);
        assert_eq!(h[3], T);
        assert_eq!(h[4], T + 10_500);
    }

    #[test]
    fn el_bloqueo_de_ggg_sobrevive_al_reinicio() {
        let mut l = Limites::default();
        l.respuesta("search", false, &cabeceras(&[("retry-after", "1800")]), 429, T);
        let guardado = serde_json::to_string(&l).unwrap();
        assert_eq!(Limites::leer(&guardado, T + 60_000).espera("search", false, T + 60_000), 1_740_000);
        assert_eq!(Limites::leer(&guardado, T + 1_800_000).espera("search", false, T + 1_800_000), 0);
        assert_eq!(l.espera("fetch", false, T), 0);
        // Con el reloj atrasado un día no se queda bloqueado, y un archivo roto no estorba.
        assert_eq!(Limites::leer(&guardado, T - 86_400_000).espera("search", false, T - 86_400_000), 0);
        assert_eq!(Limites::leer("{roto", T).espera("search", false, T), 0);
    }

    #[test]
    fn la_cuenta_sobrevive_al_reinicio() {
        let mut l = Limites::default();
        for _ in 0..4 {
            l.pedir("search", false, T).unwrap();
        }
        let mut l = Limites::leer(&serde_json::to_string(&l).unwrap(), T + 1000);
        assert_eq!(l.pedir("search", false, T + 1000), Err(9_500));
    }

    #[test]
    fn respeta_un_castigo_activo_aunque_responda_bien() {
        let mut l = Limites::default();
        l.respuesta("search", false, &cabeceras(&[("x-rate-limit-ip", "8:10:60,15:60:120"), ("x-rate-limit-ip-state", "1:10:0,1:60:90")]), 200, T);
        assert_eq!(l.espera("search", false, T), 90_000);
    }

    #[test]
    fn cuenta_lo_que_se_gasta_fuera_de_la_app() {
        let mut l = Limites::default();
        l.pedir("search", true, T).unwrap();
        // Con sesión GGG deja 60 cada 5 min, pero sin ella son 30: con 29 hechas ya no se pide.
        let h = cabeceras(&[
            ("x-rate-limit-ip", "8:10:60,15:60:120,60:300:1800,600:10800:3600"),
            ("x-rate-limit-ip-state", "1:10:0,1:60:0,29:300:0,40:10800:0"),
            ("x-rate-limit-account", "3:5:60"),
            ("x-rate-limit-account-state", "1:5:0"),
        ]);
        l.respuesta("search", true, &h, 200, T);
        assert!(l.espera("search", false, T) > 200_000);
        assert_eq!(l.cupo("search", T), Some((0, 28, 300)));
        // Repetir la misma respuesta no vuelve a sumar.
        let antes = l.marcas["search"].len();
        l.respuesta("search", true, &h, 200, T);
        assert_eq!((antes, l.marcas["search"].len()), (40, 40));
        // Las de fuera eran de hace más de un minuto.
        assert_eq!(l.dentro("search", 60, false, T).len(), 1);
    }

    #[test]
    fn aprende_los_limites_de_un_grupo_que_no_conoce() {
        let mut l = Limites::default();
        l.pedir("exchange", false, T).unwrap();
        l.respuesta("exchange", false, &cabeceras(&[("x-rate-limit-ip", "2:10:60"), ("x-rate-limit-ip-state", "1:10:0")]), 200, T);
        assert_eq!(l.pedir("exchange", false, T), Err(10_500));
    }

    #[test]
    fn avisa_cuando_queda_poco_en_los_periodos_largos() {
        let mut l = Limites::default();
        // 4 seguidas llenan el periodo de 10 s, que se pasa solo: todavía no es poco.
        for _ in 0..4 {
            l.pedir("search", false, T).unwrap();
        }
        assert!(!l.poco("search", T));
        // De las 14 que se usan cada minuto, avisa cuando quedan 2.
        for ahora in [T + 11_000, T + 22_000] {
            for _ in 0..4 {
                l.pedir("search", false, ahora).unwrap();
            }
        }
        assert!(l.poco("search", T + 22_000));
        assert!(!l.poco("search", T + 400_000));
    }

    #[test]
    fn sin_peticiones_no_hay_cupo_que_ensenar() {
        assert_eq!(Limites::default().cupo("search", T), None);
    }
}
