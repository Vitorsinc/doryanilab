"""Genera app/src/datos-textos-mercado.json: qué hace cada objeto del Currency Exchange (tooltips y buscador de Mercado).

Los nombres salen de poe.ninja; los textos, de poe2scout (traen los efectos de cada esencia y runa) y, lo que le falte,
de los datos del juego de RePoE PoE2. Los únicos no van aquí: su texto viene con el precio de poe.ninja.
Uso, desde app/: python herramientas/generar-textos-mercado.py "<liga actual, como en poe.ninja>"
"""
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

if len(sys.argv) != 2:
    sys.exit(__doc__)
LIGA = urllib.parse.quote(sys.argv[1])
NINJA = "https://poe.ninja/poe2/api/economy/exchange/current/overview"
SCOUT = f"https://api.poe2scout.com/poe2/Leagues/{LIGA}"
REPOE = "https://repoe-fork.github.io/poe2"
TIPOS = ["Currency", "Fragments", "Abyss", "UncutGems", "LineageSupportGems", "Essences", "SoulCores", "Idols",
         "Runes", "Ritual", "Expedition", "Delirium", "Breach", "Verisium", "Forgemarks"]


def leer(url):
    peticion = urllib.request.Request(url, headers={"User-Agent": "doryanilab (github.com/Vitorsinc/doryanilab)"})
    with urllib.request.urlopen(peticion, timeout=60) as r:
        return json.load(r)


def limpio(texto):
    """Sin el marcado de GGG: «[Hit|Hits]» es «Hits»."""
    texto = re.sub(r"\[([^\]|]*)\|([^\]]*)\]", r"\2", texto or "")
    return re.sub(r"\s*\n\s*", " ", re.sub(r"\[([^\]]*)\]", r"\1", texto)).strip()


nombres = set()
for tipo in TIPOS:
    d = leer(f"{NINJA}?league={LIGA}&type={tipo}")
    ids = {i["id"]: i["name"] for i in d["items"]}
    nombres |= {ids[linea["id"]] for linea in d["lines"] if linea["id"] in ids}

scout = {}
for categoria in leer(f"{SCOUT}/Items/Categories")["CurrencyCategories"]:
    pagina = paginas = 1
    while pagina <= paginas:
        d = leer(f"{SCOUT}/Currencies/ByCategory?category={categoria['ApiId']}&page={pagina}&perPage=100")
        paginas = d["Pages"]
        for i in d["Items"]:
            m = i.get("ItemMetadata") or {}
            scout[i["Text"]] = ([limpio(e) for e in m.get("effect") or []], limpio(m.get("description")))
        pagina += 1

aumentos = leer(f"{REPOE}/augments.min.json")
gemas = {g["base_item"]["display_name"]: limpio(g.get("support_text"))
         for g in leer(f"{REPOE}/skill_gems.min.json").values() if g.get("base_item")}
repoe = {}
for clave, base in leer(f"{REPOE}/base_items.min.json").items():
    nombre = base.get("name")
    if nombre not in nombres:
        continue
    p = base.get("properties") or {}
    efectos = [limpio(p.get("description"))]
    for c in (aumentos.get(clave) or {}).get("categories", {}).values():
        destino = c["target"] if isinstance(c["target"], str) else ", ".join(c["target"])
        efectos += [f"{limpio(destino)}: {limpio(t)}" for t in c.get("stat_text") or []]
    efectos = [e for e in [*efectos, gemas.get(nombre)] if e]
    # Algunos nombres están repetidos (versiones viejas o de misión): vale la que más cuenta.
    if len("".join(efectos)) >= len("".join(repoe.get(nombre, ([], ""))[0])):
        repoe[nombre] = (efectos, limpio(p.get("directions")))

salida, sin_texto = {}, []
for nombre in sorted(nombres):
    e1, d1 = scout.get(nombre, ([], ""))
    e2, d2 = repoe.get(nombre, ([], ""))
    efectos, uso = [e for e in e1 if e] or e2, d1 or d2
    if efectos or uso:
        salida[nombre] = {**({"efectos": efectos} if efectos else {}), **({"uso": uso} if uso else {})}
    else:
        sin_texto.append(nombre)

destino = Path(__file__).resolve().parent.parent / "src" / "datos-textos-mercado.json"
destino.write_text(json.dumps(salida, ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
print(len(salida), "objetos con texto; sin nada:", sin_texto)
