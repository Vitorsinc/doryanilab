"""Genera src/datos-bases.json (bases, mods, esencias y demás materiales) con los datos de Path of Building 2.

Solo lo ejecuta quien mantiene la app, tras cada parche del juego: la app usa el JSON incluido y no
necesita PoB2 para elegir una base. Requiere PoB2 instalado y `cargo build` en src-tauri.

    npm run datos:bases

Dice qué bases entran y salen respecto al JSON anterior; la versión de PoB2 queda dentro del JSON.
"""
import json
import os
import pathlib
import re
import subprocess

import materiales

APP = pathlib.Path(__file__).resolve().parent.parent
EXE = APP / 'src-tauri' / 'target' / 'debug' / 'doryanilab.exe'

# Los mismos tipos que sabe traducir src/bases.ts.
TIPOS = {
    'Amulet', 'Belt', 'Body Armour', 'Boots', 'Bow', 'Claw', 'Crossbow', 'Dagger', 'Flail', 'Focus', 'Gloves',
    'Helmet', 'Jewel', 'One Hand Axe', 'One Hand Mace', 'One Hand Sword', 'Quiver', 'Ring', 'Sceptre', 'Spear',
    'Targe', 'Crest Shield', 'Tower Shield', 'Buckler', 'Staff', 'Quarterstaff', 'Talisman', 'Trap',
    'Two Hand Axe', 'Two Hand Mace', 'Two Hand Sword', 'Wand',
}

# PoB2 oculta las bases que solo usan los únicos («Runemastered …», «Runic Fork»…), pero estas también salen en raros
# (comprobado en el trade el 2026-12-21).
OCULTAS_CON_RAROS = [
    {'nombre': 'Runemastered Grasping Mail', 'tipo': 'Body Armour', 'subtipo': 'Armour/Evasion/Energy Shield', 'nivel': 65},
]


def pedir(peticiones):
    entrada = ''.join(json.dumps(p) + '\n' for p in peticiones)
    salida = subprocess.run([str(EXE), '--pob-trabajador'], input=entrada.encode(), capture_output=True, timeout=300).stdout
    return [json.loads(l[6:]) for l in salida.decode('utf-8', 'replace').splitlines() if l.startswith('@@OMP ')]


def carpeta_pob():
    return pathlib.Path(os.environ['APPDATA']) / 'Path of Building Community (PoE2)'


def version_pob():
    registro = carpeta_pob() / 'changelog.txt'
    primera = registro.read_text(encoding='utf-8', errors='replace').splitlines()[0]
    m = re.match(r'VERSION\[([^\]]+)\]\[([^\]]+)\]', primera)
    return f'{m[1]} ({m[2]})' if m else 'desconocida'


def leer_propiedades_bases(raiz_pob: pathlib.Path):
    """Extrae implícitos y propiedades base (armas/armaduras) de Data/Bases/*.lua de PoB2."""
    carpeta = raiz_pob / 'Data' / 'Bases'
    if not carpeta.exists():
        return {}
    extra = {}
    for archivo in carpeta.glob('*.lua'):
        texto = archivo.read_text(encoding='utf-8', errors='replace')
        for bloque in re.split(r'\nitemBases\[', texto)[1:]:
            m_nom = re.search(r'name\s*=\s*"([^"]+)"', bloque)
            if not m_nom:
                continue
            nombre = m_nom.group(1)
            info = {}
            m_imp = re.search(r'implicit\s*=\s*"((?:[^"\\]|\\.)*)"', bloque)
            if m_imp:
                imp = m_imp.group(1).replace('\\n', '\n').replace('\\"', '"').strip()
                if imp:
                    info['implicito'] = imp
            props = []
            m_wpn = re.search(r'weapon\s*=\s*\{([^}]+)\}', bloque)
            if m_wpn:
                w = m_wpn.group(1)
                pmin = re.search(r'PhysicalMin\s*=\s*([\d.]+)', w)
                pmax = re.search(r'PhysicalMax\s*=\s*([\d.]+)', w)
                if pmin and pmax:
                    props.append(f'Physical Damage: {pmin.group(1)}-{pmax.group(1)}')
                crit = re.search(r'CritChanceBase\s*=\s*([\d.]+)', w)
                if crit:
                    props.append(f'Crit: {crit.group(1)}%')
                aps = re.search(r'AttackRateBase\s*=\s*([\d.]+)', w)
                if aps:
                    props.append(f'APS: {aps.group(1)}')
            m_arm = re.search(r'armour\s*=\s*\{([^}]+)\}', bloque)
            if m_arm:
                a = m_arm.group(1)
                for clave, etiq in (('Armour', 'Armour'), ('Evasion', 'Evasion'), ('EnergyShield', 'Energy Shield'), ('BlockChance', 'Block')):
                    mv = re.search(rf'{clave}\s*=\s*([\d.]+)', a)
                    if mv and float(mv.group(1)) > 0:
                        props.append(f'{etiq}: {mv.group(1)}{"%" if clave == "BlockChance" else ""}')
            if props:
                info['props'] = props
            if info:
                extra[nombre] = info
    return extra


def main():
    bases = {}
    for b in pedir([{'cmd': 'bases'}])[0]['bases'] + OCULTAS_CON_RAROS:
        if b['tipo'] in TIPOS:
            bases.setdefault(b['nombre'], b)
    nombres = sorted(bases)
    textos = [f'Item Class: x\nRarity: Normal\n{n}\n--------\nItem Level: 100\n' for n in nombres]
    respuestas = pedir([{'cmd': 'mods', 'texto': t} for t in textos])
    assert len(respuestas) == len(nombres), (len(respuestas), len(nombres))

    # Los mods y las listas se repiten entre bases: se guardan una vez y cada base apunta por índice.
    def indice(tabla, valor):
        clave = json.dumps(valor, sort_keys=True, ensure_ascii=False)
        return tabla.setdefault(clave, len(tabla))

    props_bases = leer_propiedades_bases(carpeta_pob())
    mods, pools, listas_esencias, salida = {}, {}, {}, []
    for nombre, r in zip(nombres, respuestas):
        if 'error' in r or r.get('base') != nombre or not r['pool']:
            continue
        pool = [indice(mods, m) for m in sorted(r['pool'], key=lambda m: m['id'])]
        esencias = [[e['nombre'], e['nivel'], indice(mods, e['mod'])] for e in sorted(r['esencias'], key=lambda e: e['nombre'])]
        b = bases[nombre]
        extra = props_bases.get(nombre, {})
        salida.append({
            'nombre': nombre, 'tipo': b['tipo'], **({'subtipo': b['subtipo']} if b.get('subtipo') else {}),
            'nivel': b['nivel'], 'tags': sorted(r['tags']),
            **({'props': extra['props']} if extra.get('props') else {}),
            **({'implicito': extra['implicito']} if extra.get('implicito') else {}),
            'pool': indice(pools, pool), 'esencias': indice(listas_esencias, esencias),
        })

    datos = {
        'version': version_pob(),
        'mods': [json.loads(k) for k in mods],
        'pools': [json.loads(k) for k in pools],
        'esencias': [json.loads(k) for k in listas_esencias],
        'bases': salida,
    }
    materiales.ampliar(datos, carpeta_pob())
    destino = APP / 'src' / 'datos-bases.json'
    antes = {b['nombre'] for b in json.loads(destino.read_text(encoding='utf-8'))['bases']} if destino.exists() else set()
    destino.write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(salida), 'bases,', len(datos['mods']), 'mods,', destino.stat().st_size // 1024, 'KB;',
          'descartadas', len(nombres) - len(salida))
    ahora = {b['nombre'] for b in salida}
    print('PoB2', datos['version'])
    for titulo, lista in (('Nuevas', ahora - antes), ('Quitadas', antes - ahora)):
        print(f'{titulo}: {len(lista)}', ', '.join(sorted(lista)[:40]))


if __name__ == '__main__':
    main()
