"""Genera app/src/datos-iconos-gemas.json: nombre de cada gema -> ruta de su icono (sin «Art/2DArt/SkillIcons/»).

Datos de RePoE PoE2 (skill_gems.json). Las imágenes no se incluyen: la app las pide al CDN de poe2db (iconos-gemas.ts).
Uso, desde app/: python herramientas/generar-iconos-gemas.py
"""
import json
import urllib.request
from pathlib import Path

URL = "https://repoe-fork.github.io/poe2/skill_gems.json"
RAIZ = "Art/2DArt/SkillIcons/"

peticion = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
gemas = json.load(urllib.request.urlopen(peticion, timeout=60))
rutas = {}
for g in gemas.values():
    base = g.get("base_item") or {}
    icono = g.get("icon_dds_file") or ""
    nombre = base.get("display_name")
    if nombre and icono.startswith(RAIZ) and (base.get("release_state") == "released" or nombre not in rutas):
        rutas[nombre] = icono[len(RAIZ):].removesuffix(".dds").replace("4k/", "")  # las de 4k no están en el CDN
destino = Path(__file__).resolve().parent.parent / "src" / "datos-iconos-gemas.json"
destino.write_text(json.dumps(dict(sorted(rutas.items())), ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
print(len(rutas), "gemas")
