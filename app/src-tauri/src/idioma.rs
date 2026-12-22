//! Idioma de los textos que salen del núcleo: menú de la bandeja y mensajes de error. Lo elige la interfaz.

use std::sync::atomic::{AtomicBool, Ordering};

/// Variable de entorno con la que el proceso hijo de PoB2 recibe el idioma (`trabajador.lua` también la lee).
pub const VARIABLE: &str = "OMP_IDIOMA";

static INGLES: AtomicBool = AtomicBool::new(false);

pub fn en_ingles() -> bool {
    INGLES.load(Ordering::Relaxed)
}

/// Código del idioma actual, el mismo que usa la interfaz.
pub fn codigo() -> &'static str {
    if en_ingles() { "en" } else { "es" }
}

/// Fija el idioma y devuelve true si ha cambiado. Cualquier código que no sea «en» es español.
pub fn fijar(idioma: &str) -> bool {
    let ingles = idioma == "en";
    INGLES.swap(ingles, Ordering::Relaxed) != ingles
}

/// Texto en el idioma elegido, con el formato de `format!`: `tr!("Error de red: {e}", "Network error: {e}")`.
#[macro_export]
macro_rules! tr {
    ($es:literal, $en:literal $(, $($arg:tt)*)?) => {
        if $crate::idioma::en_ingles() { format!($en $(, $($arg)*)?) } else { format!($es $(, $($arg)*)?) }
    };
}
