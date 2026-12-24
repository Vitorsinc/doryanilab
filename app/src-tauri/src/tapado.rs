//! Qué precios quedan encima de un tooltip del juego, en el libro de runas, el altar de Ritual y el Well of Souls. El
//! stash tiene su propia comprobación (`stash.rs`), que además compara con lo leído.
//!
//! Se guarda cómo se veía la ventana antes de pintar los precios y se compara con lo que se ve ahora alrededor de cada
//! uno. Nuestras etiquetas salen en la captura: lo que cae en ellas no se mira.

/// x, y, ancho y alto en píxeles de la ventana del juego.
pub type Caja = (i32, i32, i32, i32);
type Punto = (i32, i32);

/// Un precio pintado y el objeto o la línea de texto a la que pertenece.
#[derive(serde::Deserialize, Clone, Debug)]
pub struct Pintada {
    pub hueco: String,
    pub etiqueta: Caja,
    pub objeto: Caja,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Lectura {
    /// Los precios se salen por el borde derecho del libro, justo donde el juego abre el tooltip de la fila.
    Libro,
    /// Objetos en una rejilla, con el precio en el borde de abajo.
    Ritual,
    /// Opciones sobre un panel oscuro, con el tier a la derecha del texto.
    Pozo,
}

/// Trozo de la ventana del juego. `canales`: 3 (RGB) o 4 (BGRA).
pub struct Imagen {
    pub zona: Caja,
    pub canales: usize,
    pub pixeles: Vec<u8>,
}

/// Los tamaños en píxeles están medidos con el juego a 1440 de alto.
const ALTO_REF: f32 = 1440.0;
/// Cambio de color a partir del cual un punto ya no enseña lo mismo.
const PUNTO_QUIETO: u8 = 4;
/// Lo mismo en el altar de Ritual, donde el fondo azul de los objetos es bastante más claro que un tooltip.
const PUNTO_OBJETO: u8 = 9;
/// Borde derecho del libro: no varía entre capturas y es lo primero que tapa el tooltip.
const BORDE_LIBRO: (i32, i32) = (776, 785);
const MARGEN_ETIQUETA: i32 = 2;
const PUNTOS_MIN: usize = 5;

impl Imagen {
    fn punto(&self, (x, y): Punto) -> Option<[u8; 3]> {
        let (x, y) = (x - self.zona.0, y - self.zona.1);
        if x < 0 || y < 0 || x >= self.zona.2 || y >= self.zona.3 {
            return None;
        }
        let i = (y as usize * self.zona.2 as usize + x as usize) * self.canales;
        self.pixeles.get(i..i + 3).map(|p| [p[0], p[1], p[2]])
    }

    /// Con el ratón lejos de lo que abre tooltips, lo que se ve ahora es lo normal, menos donde están nuestras etiquetas.
    pub fn renovar(&mut self, ahora: &Imagen, etiquetas: &[Pintada]) {
        if self.canales != ahora.canales {
            return;
        }
        let c = self.canales;
        for y in ahora.zona.1.max(self.zona.1)..(ahora.zona.1 + ahora.zona.3).min(self.zona.1 + self.zona.3) {
            for x in ahora.zona.0.max(self.zona.0)..(ahora.zona.0 + ahora.zona.2).min(self.zona.0 + self.zona.2) {
                if en_etiqueta(etiquetas, (x, y)) {
                    continue;
                }
                let de = ((y - ahora.zona.1) as usize * ahora.zona.2 as usize + (x - ahora.zona.0) as usize) * c;
                let a = ((y - self.zona.1) as usize * self.zona.2 as usize + (x - self.zona.0) as usize) * c;
                if let (Some(d), Some(o)) = (self.pixeles.get_mut(a..a + c), ahora.pixeles.get(de..de + c)) {
                    d.copy_from_slice(o);
                }
            }
        }
    }
}

fn dentro((x, y, w, h): Caja, (px, py): Punto) -> bool {
    (x..x + w).contains(&px) && (y..y + h).contains(&py)
}

fn en_etiqueta(etiquetas: &[Pintada], (px, py): Punto) -> bool {
    etiquetas.iter().any(|p| {
        let (x, y, w, h) = p.etiqueta;
        (x - MARGEN_ETIQUETA..x + w + MARGEN_ETIQUETA).contains(&px) && (y - MARGEN_ETIQUETA..y + h + MARGEN_ETIQUETA).contains(&py)
    })
}

/// Puntos que se vigilan de un precio, en grupos: basta con que uno cambie más que la parte indicada.
fn puntos(lectura: Lectura, alto: i32, p: &Pintada) -> Vec<(Vec<Punto>, f32)> {
    let esc = |v: i32| (v as f32 * alto as f32 / ALTO_REF).round() as i32;
    let (ex, ey, ew, eh) = p.etiqueta;
    match lectura {
        Lectura::Libro => {
            let (x0, x1) = (esc(BORDE_LIBRO.0), esc(BORDE_LIBRO.1));
            if ex + ew <= x0 {
                return Vec::new();
            }
            let filas = (1..=4).flat_map(|k| [ey - MARGEN_ETIQUETA - esc(3 * k), ey + eh + MARGEN_ETIQUETA + esc(3 * k)]);
            vec![(filas.flat_map(|y| (0..4).map(move |k| (x0 + (x1 - x0) * k / 3, y))).collect(), 0.2)]
        }
        Lectura::Ritual => {
            let (x, y, w, h) = p.objeto;
            let lado = w.min(h);
            let d = esc(4).max(2);
            // Justo por fuera del objeto, porque el precio ocupa todo el ancho de una celda. Y solo cerca del precio: en una
            // pieza grande da igual que se tape la otra punta.
            let (x0, x1) = ((x - d).max(ex - esc(14)), (x + w - 1 + d).min(ex + ew + esc(14)));
            let abajo = (0..12).map(|k| (x0 + (x1 - x0) * k / 11, y + h - 1 + d));
            let lados = (0..6).flat_map(|k| {
                let py = y + h - 1 + d - lado * 4 * k / 50;
                [(x0, py), (x1, py)]
            });
            let centro = (0..3).flat_map(|f| (1..9).map(move |c| (x0 + (x1 - x0) * c / 9, y + h - lado * (56 - 6 * f) / 100))).collect();
            vec![(abajo.chain(lados).collect(), 0.2), (centro, 0.6)]
        }
        Lectura::Pozo => {
            let d = esc(5).max(3);
            let (x0, y0, w, h) = (ex - d, ey - d, ew + 2 * d, eh + 2 * d);
            vec![((0..8).flat_map(|k| {
                let (px, py) = (x0 + w * k / 7, y0 + h * k / 7);
                [(px, y0), (px, y0 + h), (x0, py), (x0 + w, py)]
            }).collect(), 0.4)]
        }
    }
}

/// true si el ratón está donde nada abre un tooltip que llegue a los precios. `rejilla`: la del altar de Ritual.
pub fn lejos(lectura: Lectura, (ancho, alto): (i32, i32), etiquetas: &[Pintada], rejilla: Option<Caja>, (x, _): Punto) -> bool {
    let esc = |v: i32| (v as f32 * alto as f32 / ALTO_REF).round() as i32;
    // El inventario, abierto a la derecha, también tiene tooltips.
    if x < 0 || x >= ancho - esc(870) {
        return false;
    }
    let (Some(x0), Some(x1)) = (etiquetas.iter().map(|p| p.objeto.0).min(), etiquetas.iter().map(|p| p.objeto.0 + p.objeto.2).max()) else {
        return false;
    };
    match lectura {
        Lectura::Libro => x > esc(BORDE_LIBRO.1 + 20),
        Lectura::Ritual => rejilla.is_some_and(|(gx, _, gw, _)| x < gx - esc(140) || x > gx + gw + esc(140)),
        Lectura::Pozo => (x - (x0 + x1) / 2).abs() > esc(380),
    }
}

/// Zona que hay que capturar para saber si algo tapa los precios, dentro de una ventana de `ancho` × `alto`.
pub fn zona_vigilada(lectura: Lectura, ancho: i32, alto: i32, etiquetas: &[Pintada]) -> Option<Caja> {
    let todos: Vec<Punto> = etiquetas.iter().flat_map(|p| puntos(lectura, alto, p)).flat_map(|g| g.0).collect();
    let (x0, y0) = (todos.iter().map(|p| p.0).min()?.max(0), todos.iter().map(|p| p.1).min()?.max(0));
    let (x1, y1) = (todos.iter().map(|p| p.0).max()?.min(ancho - 1), todos.iter().map(|p| p.1).max()?.min(alto - 1));
    (x1 >= x0 && y1 >= y0).then_some((x0, y0, x1 - x0 + 1, y1 - y0 + 1))
}

/// Precios que ahora tapa un tooltip. El del objeto que está bajo el ratón se queda: el juego lo resalta, pero no lo tapa.
pub fn tapados(lectura: Lectura, alto: i32, etiquetas: &[Pintada], antes: &Imagen, ahora: &Imagen, raton: Option<Punto>) -> Vec<String> {
    let cambia = |a: [u8; 3], b: [u8; 3]| match lectura {
        // Al pasar el ratón la opción se aclara; un tooltip oscurece el panel.
        Lectura::Pozo => a.iter().map(|&v| v as i32).sum::<i32>() - b.iter().map(|&v| v as i32).sum::<i32>() > 3 * PUNTO_QUIETO as i32,
        Lectura::Ritual => a.iter().zip(b).any(|(a, b)| a.abs_diff(b) > PUNTO_OBJETO),
        Lectura::Libro => a.iter().zip(b).any(|(a, b)| a.abs_diff(b) > PUNTO_QUIETO),
    };
    // El juego aclara el objeto que está bajo el ratón, y un poco alrededor: lo que cambia ahí no es un tooltip.
    let borde = (6 * alto / ALTO_REF as i32).max(3);
    let resaltado = etiquetas
        .iter()
        .map(|p| p.objeto)
        .find(|o| lectura == Lectura::Ritual && raton.is_some_and(|r| dentro(*o, r)))
        .map(|(x, y, w, h)| (x - borde, y - borde, w + 2 * borde, h + 2 * borde));
    etiquetas
        .iter()
        .filter(|p| {
            !(lectura == Lectura::Ritual && raton.is_some_and(|r| dentro(p.objeto, r)))
                && puntos(lectura, alto, p).into_iter().any(|(grupo, parte)| {
                    let vistos: Vec<bool> = grupo
                        .into_iter()
                        .filter(|q| !en_etiqueta(etiquetas, *q) && !resaltado.is_some_and(|o| dentro(o, *q)))
                        .filter_map(|q| Some(cambia(antes.punto(q)?, ahora.punto(q)?)))
                        .collect();
                    vistos.len() >= PUNTOS_MIN && vistos.iter().filter(|v| **v).count() as f32 > vistos.len() as f32 * parte
                })
        })
        .map(|p| p.hueco.clone())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const W: i32 = 1200;
    const H: i32 = 1440;

    fn lienzo(color: u8) -> Imagen {
        Imagen { zona: (0, 0, W, H), canales: 3, pixeles: vec![color; (W * H * 3) as usize] }
    }

    fn rellenar(im: &mut Imagen, (x, y, w, h): Caja, color: u8) {
        for f in y..y + h {
            im.pixeles[((f * W + x) * 3) as usize..((f * W + x + w) * 3) as usize].fill(color);
        }
    }

    fn pintada(hueco: &str, etiqueta: Caja, objeto: Caja) -> Pintada {
        Pintada { hueco: hueco.into(), etiqueta, objeto }
    }

    /// Lo que se ve con nuestros precios puestos y, encima del juego pero debajo de ellos, un tooltip.
    fn con(base: &Imagen, tooltip: Option<Caja>, etiquetas: &[Pintada]) -> Imagen {
        let mut im = Imagen { zona: base.zona, canales: 3, pixeles: base.pixeles.clone() };
        if let Some(t) = tooltip {
            rellenar(&mut im, t, 3);
        }
        etiquetas.iter().for_each(|p| rellenar(&mut im, p.etiqueta, 230));
        im
    }

    #[test]
    fn libro_quita_los_precios_de_las_filas_que_tapa_el_tooltip() {
        let filas: Vec<_> = (0..8).map(|i| pintada(&format!("fila-{i}"), (727, 210 + 63 * i, 75, 28), (450, 213 + 63 * i, 265, 22))).collect();
        let base = lienzo(70);
        let ver = |t| tapados(Lectura::Libro, H, &filas, &base, &con(&base, t, &filas), None);
        assert!(ver(None).is_empty());
        assert_eq!(ver(Some((776, 140, 420, 180))), ["fila-0", "fila-1"]);
        // Un precio corto que no llega al borde del libro no estorba.
        let corta = [pintada("fila-0", (700, 210, 60, 28), (400, 213, 290, 22))];
        assert!(tapados(Lectura::Libro, H, &corta, &base, &con(&base, Some((776, 140, 420, 200)), &corta), None).is_empty());
        let z = zona_vigilada(Lectura::Libro, W, H, &filas).unwrap();
        assert!(z.2 <= 12 && z.1 < 210 && z.1 + z.3 > 210 + 63 * 7 + 28, "{z:?}");
    }

    #[test]
    fn ritual_quita_los_precios_tapados_menos_el_del_objeto_senalado() {
        let base = lienzo(30);
        let celda = |c: i32, f: i32, w: i32, h: i32| (300 + 70 * c, 350 + 70 * f, 70 * w, 70 * h);
        let de = |id: &str, o: Caja| pintada(id, (o.0 + o.2 / 2 - 28, o.1 + o.3 - 20, 56, 18), o);
        let items = [de("0,0", celda(0, 0, 1, 1)), de("1,0", celda(1, 0, 2, 3)), de("3,0", celda(3, 0, 1, 1)), de("3,1", celda(3, 1, 1, 1))];
        let ver = |t, r| tapados(Lectura::Ritual, H, &items, &base, &con(&base, t, &items), r);
        assert!(ver(None, None).is_empty());
        // Solo la mitad de arriba de la pieza grande: su precio sigue a la vista.
        assert_eq!(ver(Some((290, 340, 210, 90)), None), ["0,0"]);
        // El tooltip pisa los precios solo con su borde.
        assert_eq!(ver(Some((500, 408, 300, 300)), None), ["3,0", "3,1"]);
        assert_eq!(ver(Some((500, 408, 300, 300)), Some((530, 450))), ["3,0"]);
    }

    #[test]
    fn pozo_distingue_el_tooltip_de_la_opcion_resaltada() {
        let base = lienzo(20);
        let opciones: Vec<_> = (0..3).map(|i| pintada(&format!("opcion-{i}"), (980, 700 + 108 * i, 60, 28), (700, 703 + 108 * i, 270, 22))).collect();
        let mut resaltada = con(&base, None, &[]);
        rellenar(&mut resaltada, (500, 660, 690, 100), 45);
        let ver = |b: &Imagen, t| tapados(Lectura::Pozo, H, &opciones, &base, &con(b, t, &opciones), None);
        assert!(ver(&base, None).is_empty());
        assert!(ver(&resaltada, None).is_empty());
        assert_eq!(ver(&base, Some((600, 760, 590, 120))), ["opcion-1"]);
    }

    #[test]
    fn solo_se_renueva_la_referencia_con_el_raton_lejos() {
        let filas = [pintada("fila-0", (727, 210, 75, 28), (450, 213, 265, 22))];
        let en = |l, x| lejos(l, (2560, H), &filas, Some((300, 350, 840, 700)), (x, 600));
        assert!(!en(Lectura::Libro, 500) && en(Lectura::Libro, 1200) && !en(Lectura::Libro, 2000));
        assert!(!en(Lectura::Ritual, 1250) && en(Lectura::Ritual, 1300) && en(Lectura::Ritual, 100));
        assert!(!en(Lectura::Pozo, 800) && en(Lectura::Pozo, 1000) && !en(Lectura::Pozo, -5));
    }

    #[test]
    fn la_referencia_se_renueva_sin_copiar_nuestras_etiquetas() {
        let items = [pintada("0,0", (307, 400, 56, 18), (300, 350, 70, 70))];
        let limpia = lienzo(30);
        // Leído con un tooltip encima: al quitarse parece que hay algo, hasta que se renueva.
        let mut antes = con(&limpia, Some((290, 340, 100, 100)), &[]);
        let ahora = con(&limpia, None, &items);
        assert_eq!(tapados(Lectura::Ritual, H, &items, &antes, &ahora, None), ["0,0"]);
        antes.renovar(&ahora, &items);
        assert!(tapados(Lectura::Ritual, H, &items, &antes, &ahora, None).is_empty());
        assert_eq!(antes.punto((330, 410)), Some([3; 3]));
        // Lo que queda fuera de lo capturado no cuenta.
        assert_eq!(antes.punto((-1, 5)), None);
        assert_eq!(antes.punto((W, 5)), None);
    }
}
