"""Datos que salen de LazyPoe2 (https://github.com/andyanthoine/LazyPoe2, GPL-3.0; datos del juego © GGG):

- src/datos-pesos.json: con qué frecuencia sale cada mod. PoB2 solo dice si puede salir; los pesos los publica poe2db y no
  son oficiales de GGG.
- src/datos-instilling.json: pasivas que se ponen en un amuleto con tres Liquid Emotions (árbol de pasivas de GGG).
- src/datos-runeforging.json: recetas de Runeforging y sus materiales (poe2db).

    python herramientas/lazypoe2.py <carpeta con el repositorio de LazyPoe2>
"""
import json
import pathlib
import sys

SRC = pathlib.Path(__file__).resolve().parent.parent / 'src'


def leer(ruta: pathlib.Path) -> dict:
    return json.loads(ruta.read_text(encoding='utf-8'))


def pesos(datos: dict) -> dict:
    p = datos['weights']
    bases = leer(SRC / 'datos-bases.json')
    nuestros = {m['id'] for m in bases['mods']}
    nombres = {b['nombre'] for b in bases['bases']}
    paginas = sorted({pag for b, pag in p['bases'].items() if b in nombres})
    indice = {pag: i for i, pag in enumerate(paginas)}
    estimadas = set(p['estimated'])
    return {
        'version': datos['version'],
        'fecha': p['fetchedAt'][:10],
        # Peso habitual de cada mod.
        'mods': {k: v for k, v in sorted(p['mods'].items()) if k in nuestros},
        # Por clase: los que ahí pesan distinto (0 = poe2db no da el peso) y si la clase tiene página propia con pesos.
        'clases': [
            {'nombre': pag, 'propia': pag not in estimadas,
             'mods': {k: v or 0 for k, v in sorted(p['pages'].get(pag, {}).items()) if k in nuestros}}
            for pag in paginas
        ],
        'bases': {b: indice[pag] for b, pag in sorted(p['bases'].items()) if b in nombres},
    }


def instilling(datos: dict) -> dict:
    # [nombre, efecto, las tres emociones en orden, nombre en español (o 0), 1 si no está en el árbol]
    return {
        'version': datos['version'], 'emociones': datos['emotions'],
        'pasivas': [[n, efecto, receta, es, solo] for _, n, efecto, receta, _, es, solo in datos['passives']],
    }


def runeforging(datos: dict) -> dict:
    materiales = sorted({m['name'] for r in datos['recipes'] for m in r['materials']})
    # [base, único (o ''), resultado, [[material, cantidad], …]]. Los minerales dan un único: ya se gastan como material.
    return {
        'version': datos['version'], 'materiales': materiales,
        'recetas': [[r['input'], r['inputUnique'], r['output'], [[materiales.index(m['name']), m['count']] for m in r['materials']]]
                    for r in datos['recipes']],
    }


def escribir(nombre: str, datos: dict) -> None:
    (SRC / nombre).write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(nombre, {k: len(v) for k, v in datos.items() if not isinstance(v, str)})


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    origen = pathlib.Path(sys.argv[1]) / 'src' / 'data'
    escribir('datos-pesos.json', pesos(leer(origen / 'mod-data.json')))
    escribir('datos-instilling.json', instilling(leer(origen / 'instilling.json')))
    escribir('datos-runeforging.json', runeforging(leer(origen / 'runeforging.json')))
