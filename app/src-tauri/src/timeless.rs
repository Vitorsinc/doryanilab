//! Resolución y ranking de Timeless Jewels de Path of Exile 2 (Heroic Tragedy y Undying Hate).
//!
//! Usa la variante de TinyMT32 del juego y las tablas de notables/sockets embebidas en el binario,
//! sin depender de actualizaciones de PoB2.

use std::collections::{HashMap, HashSet};
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::AppHandle;

use crate::pob::{en_segundo_plano, Pob};
use crate::pob_calculo;

const MAT1: u32 = 0x8f70_11ee;
const MAT2: u32 = 0xfc78_ff1f;
const TMAT: u32 = 0x3793_fdff;

const HEROIC_JSON: &str = include_str!("../data/timeless/heroic-tragedy.json");
const UNDYING_JSON: &str = include_str!("../data/timeless/undying-hate.json");
const TREE_JSON: &str = include_str!("../data/timeless/tree.json");

struct TinyMt32 {
    s: [u32; 4],
}

impl TinyMt32 {
    fn new(keys: &[u32]) -> Self {
        let mut s = [0u32, MAT1, MAT2, TMAT];
        for j in 0..12usize {
            let i = j & 3;
            let next = (j + 1) & 3;
            let far = (j + 2) & 3;
            let prev = (j + 3) & 3;
            if j < 8 {
                let t = s[i] ^ s[next] ^ s[prev];
                let v = (t ^ (t >> 27)).wrapping_mul(1_664_525);
                s[next] = s[next].wrapping_add(v);
                let key = if j == 0 {
                    keys.len() as u32
                } else {
                    keys.get(j - 1).copied().unwrap_or(0)
                };
                s[i] = v.wrapping_add(i as u32).wrapping_add(key);
                s[far] = s[far].wrapping_add(s[i]);
            } else {
                let t = s[i].wrapping_add(s[next]).wrapping_add(s[prev]);
                let v = (t ^ (t >> 27)).wrapping_mul(1_566_083_941);
                s[next] ^= v;
                s[i] = v.wrapping_sub(i as u32);
                s[far] ^= s[i];
            }
        }
        let mut rng = Self { s };
        for _ in 0..8 {
            rng.advance();
        }
        rng
    }

    #[inline]
    fn advance(&mut self) {
        let mut x = (self.s[0] & 0x7fff_ffff) ^ self.s[1] ^ self.s[2];
        let mut y = self.s[3];
        y ^= y << 1;
        x ^= (x >> 1) ^ y;
        let odd = (x & 1) != 0;
        self.s[0] = self.s[1];
        self.s[1] = self.s[2] ^ if odd { MAT1 } else { 0 };
        self.s[2] = y ^ (x << 10) ^ if odd { MAT2 } else { 0 };
        self.s[3] = x;
    }

    #[inline]
    fn word(&mut self) -> u32 {
        self.advance();
        let t = self.s[0].wrapping_add(self.s[2] >> 8);
        self.s[3] ^ t ^ if (t & 1) != 0 { TMAT } else { 0 }
    }

    #[inline]
    fn below(&mut self, n: u32) -> u32 {
        if n <= 1 {
            return 0;
        }
        let n64 = n as u64;
        let range = 1u64 << 32;
        let limit = (range - (range % n64)) as u32;
        loop {
            let v = self.word();
            if limit == 0 || v < limit {
                return v % n;
            }
        }
    }
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct NotablePool {
    pub weight: u32,
    pub id: String,
    pub name: String,
    pub stats: Vec<String>,
}

#[derive(Deserialize, Clone, Debug)]
pub struct FamiliaTimeless {
    pub name: String,
    #[serde(rename = "type")]
    pub tipo: u32,
    pub revision: u32,
    pub min: u32,
    pub max: u32,
    pub notables: Vec<NotablePool>,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct NotableSocket {
    pub id: u32,
    pub name: String,
}

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct SocketTimeless {
    pub id: u32,
    pub index: u32,
    pub notables: Vec<NotableSocket>,
}

#[derive(Deserialize, Clone, Debug)]
struct ArbolTimeless {
    sockets: Vec<SocketTimeless>,
}

struct DatosTimeless {
    familias: HashMap<u32, FamiliaTimeless>,
    pools: HashMap<u32, Vec<NotablePool>>,
    sockets: HashMap<u32, SocketTimeless>,
    sockets_lista: Vec<SocketTimeless>,
}

static DATOS: OnceLock<DatosTimeless> = OnceLock::new();

fn datos() -> &'static DatosTimeless {
    DATOS.get_or_init(|| {
        let heroic: FamiliaTimeless = serde_json::from_str(HEROIC_JSON).expect("heroic-tragedy.json");
        let undying: FamiliaTimeless = serde_json::from_str(UNDYING_JSON).expect("undying-hate.json");
        let arbol: ArbolTimeless = serde_json::from_str(TREE_JSON).expect("tree.json");

        let mut familias = HashMap::new();
        let mut pools = HashMap::new();
        for f in [heroic, undying] {
            let pool: Vec<NotablePool> = f.notables.iter().filter(|n| n.weight > 0).cloned().collect();
            pools.insert(f.tipo, pool);
            familias.insert(f.tipo, f);
        }

        let mut sockets = HashMap::new();
        for s in &arbol.sockets {
            sockets.insert(s.id, s.clone());
        }

        DatosTimeless { familias, pools, sockets, sockets_lista: arbol.sockets }
    })
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct NodoTransformado {
    pub node_id: u32,
    pub nombre_original: String,
    pub nuevo_id: String,
    pub nuevo_nombre: String,
    pub stats: Vec<String>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ResultadoSeed {
    pub seed: u32,
    pub hidden: u32,
    pub tipo: u32,
    pub joya: String,
    pub socket_id: u32,
    pub nodos: Vec<NodoTransformado>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct JoyaDetectada {
    pub tipo: u32,
    pub joya: String,
    pub lider: String,
    pub seed: u32,
    pub min: u32,
    pub max: u32,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SeedRankeada {
    pub seed: u32,
    pub hidden: u32,
    pub score: f64,
    pub nodos: Vec<NodoTransformado>,
}

#[inline]
fn hidden_seed(seed: u32, tipo: u32, revision: u32, socket_index: u32) -> u32 {
    let mut rng = TinyMt32::new(&[seed, tipo, revision, socket_index, 0]);
    (rng.word() & 0xffff) ^ 0x8000
}

#[inline]
fn elegir_notable<'a>(node_id: u32, hidden: u32, pool: &'a [NotablePool]) -> &'a NotablePool {
    let mut rng = TinyMt32::new(&[node_id, hidden, 12345]);
    rng.below(101);
    let mut total = 0u32;
    let mut elegido = &pool[0];
    for entry in pool {
        total += entry.weight;
        if rng.below(total) < entry.weight {
            elegido = entry;
        }
    }
    elegido
}

pub fn resolver_seed(tipo: u32, socket_id: u32, seed: u32) -> Result<ResultadoSeed, String> {
    let d = datos();
    let familia = d.familias.get(&tipo).ok_or_else(|| format!("Tipo de Timeless Jewel no soportado: {tipo}"))?;
    let pool = d.pools.get(&tipo).ok_or_else(|| "Pool vacío".to_string())?;
    let socket = d.sockets.get(&socket_id).ok_or_else(|| format!("Socket desconocido: {socket_id}"))?;
    if seed < familia.min || seed > familia.max {
        return Err(format!("Seed fuera de rango ({}..={}): {seed}", familia.min, familia.max));
    }

    let hidden = hidden_seed(seed, tipo, familia.revision, socket.index);
    let nodos = socket
        .notables
        .iter()
        .map(|n| {
            let e = elegir_notable(n.id, hidden, pool);
            NodoTransformado {
                node_id: n.id,
                nombre_original: n.name.clone(),
                nuevo_id: e.id.clone(),
                nuevo_nombre: e.name.clone(),
                stats: e.stats.clone(),
            }
        })
        .collect();

    Ok(ResultadoSeed {
        seed,
        hidden,
        tipo,
        joya: familia.name.clone(),
        socket_id,
        nodos,
    })
}

/// Detecta si un texto de ítem copiado de PoE 2 corresponde a una Timeless Jewel (Heroic Tragedy o Undying Hate).
pub fn detectar_joya_texto(texto: &str) -> Option<JoyaDetectada> {
    let mut es_heroic = false;
    let mut es_undying = false;
    let mut seed: Option<u32> = None;
    let mut lider = String::new();

    for linea in texto.lines() {
        let l = linea.trim();
        if l.eq_ignore_ascii_case("Heroic Tragedy") {
            es_heroic = true;
        } else if l.eq_ignore_ascii_case("Undying Hate") {
            es_undying = true;
        }

        // Heroic Tragedy: "Remembrancing 1234 songworthy deeds by the line of Vorana"
        if let Some(rest) = l.strip_prefix("Remembrancing ") {
            let partes: Vec<&str> = rest.split_whitespace().collect();
            if let Some(num) = partes.first().and_then(|s| s.parse::<u32>().ok()) {
                seed = Some(num);
                es_heroic = true;
                if let Some(pos) = partes.iter().position(|w| *w == "of") {
                    if let Some(nom) = partes.get(pos + 1) {
                        lider = nom.trim_end_matches('.').to_string();
                    }
                }
            }
        }

        // Undying Hate: "Glorifying the defilement of 12345 souls in tribute to Amanamu"
        if let Some(rest) = l.strip_prefix("Glorifying the defilement of ") {
            let partes: Vec<&str> = rest.split_whitespace().collect();
            if let Some(num) = partes.first().and_then(|s| s.parse::<u32>().ok()) {
                seed = Some(num);
                es_undying = true;
                if let Some(pos) = partes.iter().position(|w| *w == "to") {
                    if let Some(nom) = partes.get(pos + 1) {
                        lider = nom.trim_end_matches('.').to_string();
                    }
                }
            }
        }
    }

    let seed = seed?;
    let tipo = if es_undying {
        7
    } else if es_heroic {
        6
    } else {
        return None;
    };
    let familia = datos().familias.get(&tipo)?;
    if seed < familia.min || seed > familia.max {
        return None;
    }

    Some(JoyaDetectada {
        tipo,
        joya: familia.name.clone(),
        lider,
        seed,
        min: familia.min,
        max: familia.max,
    })
}

pub fn rankear_seeds(
    tipo: u32,
    socket_id: u32,
    nodos_activos: &[u32],
    pesos: &HashMap<String, f64>,
    limite: usize,
) -> Result<Vec<SeedRankeada>, String> {
    let d = datos();
    let familia = d.familias.get(&tipo).ok_or_else(|| format!("Tipo no soportado: {tipo}"))?;
    let pool = d.pools.get(&tipo).ok_or_else(|| "Pool vacío".to_string())?;
    let socket = d.sockets.get(&socket_id).ok_or_else(|| format!("Socket desconocido: {socket_id}"))?;

    let activos: HashSet<u32> = nodos_activos.iter().copied().collect();
    let evaluar_nodos: Vec<&NotableSocket> = if activos.is_empty() {
        socket.notables.iter().collect()
    } else {
        let filtrados: Vec<&NotableSocket> = socket.notables.iter().filter(|n| activos.contains(&n.id)).collect();
        if filtrados.is_empty() {
            socket.notables.iter().collect()
        } else {
            filtrados
        }
    };

    // Precalcula peso por índice del pool para evitar lookups de HashMap dentro del bucle de 30k seeds.
    let pesos_pool: Vec<f64> = pool
        .iter()
        .map(|n| pesos.get(&n.name).or_else(|| pesos.get(&n.id)).copied().unwrap_or(0.0))
        .collect();

    let mut top: Vec<(f64, u32, u32)> = Vec::with_capacity(limite + 1);

    for seed in familia.min..=familia.max {
        let hidden = hidden_seed(seed, tipo, familia.revision, socket.index);
        let mut score = 0.0f64;
        for n in &evaluar_nodos {
            let mut rng = TinyMt32::new(&[n.id, hidden, 12345]);
            rng.below(101);
            let mut total = 0u32;
            let mut elegido_idx = 0usize;
            for (idx, entry) in pool.iter().enumerate() {
                total += entry.weight;
                if rng.below(total) < entry.weight {
                    elegido_idx = idx;
                }
            }
            score += pesos_pool[elegido_idx];
        }

        if top.len() < limite {
            top.push((score, seed, hidden));
            if top.len() == limite {
                top.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
            }
        } else if let Some(ultimo) = top.last() {
            if score > ultimo.0 {
                top.pop();
                top.push((score, seed, hidden));
                top.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
            }
        }
    }

    top.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));

    let salida = top
        .into_iter()
        .map(|(score, seed, hidden)| {
            let nodos = evaluar_nodos
                .iter()
                .map(|n| {
                    let e = elegir_notable(n.id, hidden, pool);
                    NodoTransformado {
                        node_id: n.id,
                        nombre_original: n.name.clone(),
                        nuevo_id: e.id.clone(),
                        nuevo_nombre: e.name.clone(),
                        stats: e.stats.clone(),
                    }
                })
                .collect();
            SeedRankeada { seed, hidden, score, nodos }
        })
        .collect();

    Ok(salida)
}

#[tauri::command]
pub fn timeless_sockets() -> Vec<SocketTimeless> {
    datos().sockets_lista.clone()
}

#[tauri::command]
pub fn timeless_notables(tipo: u32) -> Result<Vec<NotablePool>, String> {
    datos()
        .pools
        .get(&tipo)
        .cloned()
        .ok_or_else(|| format!("Tipo de Timeless Jewel no soportado: {tipo}"))
}

#[tauri::command]
pub fn timeless_detectar(texto: String) -> Option<JoyaDetectada> {
    detectar_joya_texto(&texto)
}

#[tauri::command]
pub fn timeless_resolver(tipo: u32, socket_id: u32, seed: u32) -> Result<ResultadoSeed, String> {
    resolver_seed(tipo, socket_id, seed)
}

#[tauri::command]
pub fn timeless_rankear(
    tipo: u32,
    socket_id: u32,
    nodos_activos: Vec<u32>,
    pesos: HashMap<String, f64>,
    limite: Option<usize>,
) -> Result<Vec<SeedRankeada>, String> {
    let lim = limite.unwrap_or(20).clamp(1, 100);
    rankear_seeds(tipo, socket_id, &nodos_activos, &pesos, lim)
}

/// Calcula con PoB2 el peso (DPS/EHP) de cada notable del pool y rankea las mejores seeds del socket,
/// evaluando luego exactamente el Top N en PoB2.
#[tauri::command]
pub async fn timeless_rankear_build(
    app: AppHandle,
    pob: tauri::State<'_, Pob>,
    build: String,
    tipo: u32,
    socket_id: u32,
    nodos_activos: Vec<u32>,
    prioridad: Option<String>,
    limite: Option<usize>,
) -> Result<Value, String> {
    let pool = datos()
        .pools
        .get(&tipo)
        .ok_or_else(|| format!("Tipo de Timeless Jewel no soportado: {tipo}"))?;
    let prio = prioridad.unwrap_or_else(|| "equilibrado".to_string());
    let lim = limite.unwrap_or(15).clamp(1, 30);

    // Fase 1: pedir a PoB2 el valor de cada notable candidato del pool (una sola pasada).
    let candidatos: Vec<Value> = pool
        .iter()
        .map(|n| json!({ "id": n.id, "name": n.name, "stats": n.stats }))
        .collect();
    let req_pesos = pob_calculo::peticion(
        &app,
        "timeless_pesos",
        &build,
        json!({ "candidatos": candidatos, "prioridad": prio }),
    )?;
    let resp_pesos = en_segundo_plano(pob.inner().clone(), req_pesos).await?;

    let mut pesos: HashMap<String, f64> = HashMap::new();
    if let Some(mapa) = resp_pesos.get("pesos").and_then(|v| v.as_object()) {
        for (k, v) in mapa {
            if let Some(f) = v.as_f64() {
                pesos.insert(k.clone(), f);
            }
        }
    }

    // Ranking instantáneo en Rust sobre todas las seeds (8.000 o 30.900).
    let top = rankear_seeds(tipo, socket_id, &nodos_activos, &pesos, lim)?;

    // Fase 2: evaluación exacta en PoB2 del Top N (aplicando todos los notables del socket a la vez).
    let seeds_payload: Vec<Value> = top
        .iter()
        .map(|s| {
            let stats: Vec<String> = s.nodos.iter().flat_map(|n| n.stats.iter().cloned()).collect();
            let originales: Vec<u32> = s.nodos.iter().map(|n| n.node_id).collect();
            json!({
                "seed": s.seed,
                "hidden": s.hidden,
                "originales": originales,
                "stats": stats,
            })
        })
        .collect();

    let req_eval = pob_calculo::peticion(
        &app,
        "timeless_evaluar",
        &build,
        json!({ "seeds": seeds_payload, "prioridad": prio }),
    )?;
    let resp_eval = en_segundo_plano(pob.inner().clone(), req_eval).await?;

    Ok(json!({
        "tipo": tipo,
        "socketId": socket_id,
        "prioridad": prio,
        "base": resp_eval.get("base").cloned().unwrap_or(Value::Null),
        "resultados": top.iter().enumerate().map(|(i, s)| {
            let ev = resp_eval.get("resultados").and_then(|a| a.get(i)).cloned().unwrap_or(Value::Null);
            json!({
                "seed": s.seed,
                "hidden": s.hidden,
                "scoreRapido": s.score,
                "dpsPct": ev.get("dpsPct").and_then(|v| v.as_f64()).unwrap_or(0.0),
                "ehpPct": ev.get("ehpPct").and_then(|v| v.as_f64()).unwrap_or(0.0),
                "score": ev.get("score").and_then(|v| v.as_f64()).unwrap_or(s.score),
                "nodos": s.nodos,
            })
        }).collect::<Vec<Value>>(),
    }))
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn resuelve_heroic_tragedy_y_undying_hate() {
        let r1 = resolver_seed(6, 26725, 1000).expect("Heroic Tragedy válida");
        assert_eq!(r1.seed, 1000);
        assert_eq!(r1.nodos.len(), 6);
        assert!(r1.nodos.iter().all(|n| !n.nuevo_nombre.is_empty()));

        let r2 = resolver_seed(7, 26725, 12345).expect("Undying Hate válida");
        assert_eq!(r2.seed, 12345);
        assert_eq!(r2.nodos.len(), 6);
        assert!(r2.nodos.iter().all(|n| !n.nuevo_nombre.is_empty()));
    }

    #[test]
    fn detecta_texto_de_timeless_jewels() {
        let heroic = "Rarity: Unique\nHeroic Tragedy\nTimeless Jewel\n--------\nRemembrancing 4321 songworthy deeds by the line of Vorana\nPassives in radius are Conquered by the Kalguur";
        let d = detectar_joya_texto(heroic).expect("debe detectar Heroic Tragedy");
        assert_eq!(d.tipo, 6);
        assert_eq!(d.seed, 4321);
        assert_eq!(d.lider, "Vorana");

        let undying = "Rarity: Unique\nUndying Hate\nTimeless Jewel\n--------\nGlorifying the defilement of 15420 souls in tribute to Amanamu\nPassives in radius are Conquered by the Abyssal";
        let d2 = detectar_joya_texto(undying).expect("debe detectar Undying Hate");
        assert_eq!(d2.tipo, 7);
        assert_eq!(d2.seed, 15420);
        assert_eq!(d2.lider, "Amanamu");
    }

    #[test]
    fn rankea_seeds_rapidamente() {
        let mut pesos = HashMap::new();
        pesos.insert("Scorched Earth".to_string(), 10.0);
        let top = rankear_seeds(6, 26725, &[], &pesos, 5).expect("ranking");
        assert_eq!(top.len(), 5);
        assert!(top[0].score >= top[4].score);
    }
}
