"""Materiales de crafteo que no son orbes: esencias, aleaciones de Verisium, líquidos para joyas, mods exclusivos de
Abyss y de Bloodmark. Se leen como texto de los datos de Path of Building 2 (carpeta Data), sin ejecutar PoB2.

`generar-bases.py` llama a `ampliar` al terminar. También se puede ampliar el JSON que ya existe:

    python herramientas/materiales.py "C:/…/Path of Building Community (PoE2)"

PoB2 no trae qué mod da cada aleación: la tabla ALEACIONES sale de poe2db (2026-12-22) y hay que repasarla a mano
cuando un parche las cambie.
"""
import json
import pathlib
import re
import sys

ARMAS_CUERPO = ['One Hand Sword', 'One Hand Axe', 'One Hand Mace', 'Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace',
                'Spear', 'Bow', 'Warstaff', 'Dagger', 'Crossbow', 'Flail', 'Talisman', 'Trap', 'Claw']
CONJURO = ['Staff', 'Wand']
ARMAS = ARMAS_CUERPO + CONJURO + ['Sceptre']
ARMADURA = ['Helmet', 'Body Armour', 'Gloves', 'Boots', 'Shield', 'Focus']


def _a(clases, *mods):
    return {c: list(mods) for c in clases}


ALEACIONES = {
    'Runic Alloy': {**_a(['Ring'], 'AlloyMaximumRunicWard1'), **_a(['Amulet'], 'AlloyMaximumRunicWardPercent1'),
                    **_a(['Belt'], 'AlloyRunicWardRechargeRate1')},
    'Adaptive Alloy': {**_a(['Staff'], 'AlloyDamageAsExtraFireTwoHandWhileMissingRunicWard1'),
                       **_a(['Wand'], 'AlloyDamageAsExtraFireWhileMissingRunicWard1'),
                       **_a(['Sceptre'], 'AlloyPuppetMasterOnCommand1'),
                       **_a(['Gloves'], 'AlloyAttackSpeedIfMissingWardRecently1')},
    'Protective Alloy': {**_a(['Belt'], 'AlloyRecoverRunicWardOnCharmUse1'), **_a(ARMAS, 'AlloyMaximumRunicWardWeapon1'),
                         **_a(['Shield'], 'AlloyRunicWardOnBlock1')},
    'Expansive Alloy': {**_a(['Gloves'], 'AlloyRemnantPickupRange1'), **_a(['Body Armour'], 'AlloyPresenceAreaOfEffect1'),
                        **_a(['Helmet'], 'AlloyManaCostEfficiency1'), **_a(['Boots'], 'AlloyTemporaryMinionSkillLimit1')},
    'Swift Alloy': {**_a(['Gloves'], 'AlloyCastSpeedGloves1'), **_a(['Ring'], 'AlloyAttackSpeedRing1'),
                    **_a(['Shield', 'Focus'], 'AlloyTotemPlacementSpeed1')},
    'Cyclonic Alloy': {**_a(['Body Armour'], 'AlloyReducedSlowPotency1'), **_a(['Boots'], 'AlloySkillEffectDuration1'),
                       **_a(['Gloves'], 'AlloyDamagingAilmentDuration1'), **_a(['Helmet'], 'AlloyArchonDuration1')},
    'Prismatic Alloy': {**_a(['Gloves'], 'AlloyElementalPenetration1'), **_a(ARMAS_CUERPO, 'AlloyAilmentMagnitude1'),
                        **_a(CONJURO + ['Focus'], 'AlloyExposureEffect1'),
                        **_a(['Sceptre'], 'AlloyMinionDamagingAilmentMagnitude1')},
    'Mystic Alloy': {**_a(['Helmet'], 'AlloySpellAreaOfEffect1'), **_a(['Gloves'], 'AlloyAttackAreaOfEffect1'),
                     **_a(['Boots'], 'AlloySpiritOnBoots1'), **_a(['Quiver'], 'AlloyChanceToChain1'),
                     **_a(CONJURO + ['Sceptre'], 'AlloyMaximumElementalInfusions1')},
    'Sovereign Alloy': {**_a(ARMAS, 'AlloyEffectOfSocketedAugments1'), **_a(ARMADURA, 'AlloyLocalWardIncreasePercent1'),
                        **_a(['Ring', 'Amulet', 'Belt'], 'AlloyEffectOfResistanceMods1')},
    'Celestial Alloy': {**_a(CONJURO, 'AlloySpellLevelManaHybrid1'), **_a(ARMAS_CUERPO, 'AlloyAccuracyCritChanceHybrid1')},
    'Transcendent Alloy': {**_a(['Staff'], 'AlloyCastSpeedDamageAsExtraColdHybrid1'),
                           **_a(['Focus', 'Wand'], 'AlloyCastSpeedDamageAsExtraColdHybridOneHand1'),
                           **_a(ARMAS_CUERPO, 'AlloyAttributeIncreasedLocalPhysicalDamageHybrid1')},
    "The Runebinder's Alloy": {**_a(['Staff'], 'AlloyNaturesArchon1'), **_a(['Wand'], 'AlloyElementalSkillLimit1'),
                               **_a(['Sceptre'], 'AlloyPuppeteerStacks1'), **_a(['Crossbow'], 'AlloyBallistaLimit1'),
                               **_a(['Bow'], 'AlloyMarkEffect')},
    "The Runefather's Alloy": {**_a(['One Hand Mace', 'Two Hand Mace'], 'AlloyRetainGlory1'),
                               **_a(['Warstaff'], 'AlloyBellLimit1'), **_a(['Spear'], 'AlloyMeleeStrikeRange1'),
                               **_a(['Talisman'], 'AlloyLightningDamageIgnites1')},
}

# Mods que PoB2 no describe (texto de poe2db).
SIN_DATOS = {
    'AlloyPuppetMasterOnCommand1': {
        'tipo': 'Prefix', 'afijo': 'Verisium', 'grupo': 'AlloyPuppetMasterOnCommand', 'nivel': 25, 'pesos': [], 'tags': ['minion'],
        'lineas': ['(30-50)% Surpassing Chance to gain a Puppet Master stack whenever you use a Command Skill']},
    'EssenceGrantedPassive': {
        'tipo': 'Prefix', 'afijo': 'of the Essence', 'grupo': 'EssenceGrantedPassive', 'nivel': 1, 'pesos': [], 'tags': [],
        'lineas': ['Allocates a random Notable Passive Skill']},
}

ATRIBUTOS = ('Strength', 'Dexterity', 'Intelligence')


def _cadenas(t):
    return re.findall(r'"((?:[^"\\]|\\.)*)"', t)


def leer_mods(archivo):
    """Los mods de un Data/Mod*.lua: una entrada por línea, con sus pesos por tag."""
    mods = {}
    for linea in archivo.read_text(encoding='utf-8').splitlines():
        m = re.match(r'\s*\["([^"]+)"\] = \{ (.*)$', linea)
        if not m:
            continue
        cuerpo = m[2]
        cabeza = re.match(r'(?:type = "(\w+)", )?affix = "([^"]*)", ((?:"(?:[^"\\]|\\.)*", )*)', cuerpo)
        grupo = re.search(r'\bgroup = "([^"]+)"', cuerpo)
        if not cabeza or not grupo:
            continue
        lista = lambda k: (re.search(r'\b' + k + r' = \{([^}]*)\}', cuerpo) or [None, ''])[1]
        claves, valores = _cadenas(lista('weightKey')), re.findall(r'-?\d+(?:\.\d+)?', lista('weightVal'))
        nodo = re.search(r'nodeType = (\d)', cuerpo)
        lineas = [t.replace('\\n', '\n').replace('\\"', '"') for t in _cadenas(cabeza[3])]
        if nodo and lineas and ('JewelRadius' in m[1] or 'AbyssModRadiusJewel' in m[1]):
            lineas[0] = ('Small' if nodo[1] == '1' else 'Notable') + ' Passive Skills in Radius also grant ' + lineas[0]
        mods[m[1]] = {
            'tipo': cabeza[1], 'afijo': cabeza[2], 'grupo': grupo[1],
            'nivel': int((re.search(r'\blevel = (\d+)', cuerpo) or [0, 1])[1]),
            'pesos': list(zip(claves, map(float, valores))), 'tags': _cadenas(lista('modTags')), 'lineas': lineas,
        }
    return mods


def peso(mod, tags):
    """Como Item:GetModSpawnWeight de PoB2: vale el primer tag de la lista que tenga la base."""
    return next((v for k, v in mod['pesos'] if k in tags), 0)


def leer_esencias(archivo):
    salida = []
    for linea in archivo.read_text(encoding='utf-8').splitlines():
        m = re.search(r'name = "([^"]+)", type = "([^"]+)", tierLevel = (\d+), mods = \{(.*)', linea)
        if m:
            salida.append((m[1], m[2], int(m[3]), dict(re.findall(r'\["([^"]+)"\] = "([^"]+)"', m[4]))))
    return salida


def leer_liquidos(archivo):
    salida = []
    for linea in archivo.read_text(encoding='utf-8').splitlines():
        m = re.search(r'name = "([^"]+)", radiusJewel = (\w+), tierLevel = (\d+), mods = \{(.*)', linea)
        if m:
            colores = {c: re.findall(r'\["(?:Prefix|Suffix)"\] = "([^"]+)"', t) for c, t in re.findall(r'\["(Ruby|Sapphire|Emerald|Diamond)"\] = \{([^}]*)\}', m[4])}
            salida.append((m[1], m[2] == 'true', int(m[3]), colores))
    return salida


ESCUDOS = {'Targe': 'Targe', 'Buckler': 'Buckler', 'Crest Shield': 'CrestShield', 'Tower Shield': 'TowerShield'}


def clave_esencia(base):
    """Clase de la base tal como la nombra Data/Essence.lua."""
    return {**ESCUDOS, 'Trap': 'TrapTool', 'Quarterstaff': 'Warstaff'}.get(base['tipo'], base['tipo'])


def clave_aleacion(base):
    """Clase de la base en ALEACIONES: ahí todos los escudos son uno."""
    return 'Shield' if base['tipo'] in ESCUDOS else 'Warstaff' if base['tipo'] == 'Quarterstaff' else base['tipo']


def ampliar(datos, carpeta):
    """Rehace las esencias de cada base y añade aleaciones, líquidos, mods de Abyss y de Bloodmark."""
    d = pathlib.Path(carpeta) / 'Data'
    item, exclusivos = leer_mods(d / 'ModItem.lua'), leer_mods(d / 'ModItemExclusive.lua')
    joya, abyss, sangre = leer_mods(d / 'ModJewel.lua'), leer_mods(d / 'ModVeiled.lua'), leer_mods(d / 'ModBloodmarked.lua')
    esencias, liquidos = leer_esencias(d / 'Essence.lua'), leer_liquidos(d / 'LiquidEmotions.lua')
    todos = {**SIN_DATOS, **exclusivos, **joya, **item}
    señores = {'ulaman_mod', 'amanamu_mod', 'kurgal_mod', 'unveiled_mod'}

    # Solo se conservan los mods que usa algún pool: los de esencias se vuelven a añadir.
    viejos, mods, donde = datos['mods'], [], {}

    def indice(m):
        k = json.dumps(m, sort_keys=True, ensure_ascii=False)
        if k not in donde:
            donde[k] = len(mods)
            mods.append(m)
        return donde[k]

    def de(ident, p=0, tabla=todos):
        m = tabla[ident]
        return {'id': ident, 'tipo': m['tipo'], 'grupo': m['grupo'], 'afijo': m['afijo'], 'nivel': m['nivel'],
                'peso': int(p) if p == int(p) else p, 'lineas': m['lineas'], 'tags': m['tags']}

    pools = [[indice(viejos[i]) for i in p] for p in datos['pools']]
    listas = {'esencias': {}, 'abyss': {}, 'sangre': {}}

    def lista(cual, valor):
        k = json.dumps(valor, ensure_ascii=False)
        return listas[cual].setdefault(k, len(listas[cual]))

    faltan = set()
    for b in datos['bases']:
        tags, clave = set(b['tags']), clave_esencia(b)
        pool = [viejos[i] for i in datos['pools'][b['pool']]]
        propias = []

        def anadir(nombre, nivel, ids):
            for i in ids:
                if i in todos and todos[i]['tipo']:
                    propias.append([nombre, nivel, indice(de(i))])
                else:
                    faltan.add((nombre, i))

        for nombre, _, nivel, por_clase in esencias:
            if nombre == 'Essence of the Abyss':
                if b['tipo'] not in ('Jewel', 'Claw', 'Trap'):
                    anadir(nombre, nivel, ['EssenceAbyssPrefix', 'EssenceAbyssSuffix'])
                continue
            ident = por_clase.get(clave)
            if not ident:
                continue
            if ident.startswith('EssenceDisplay'):
                # PoB2 da un texto genérico: se busca en el pool de la base el mod real con esos números.
                rango = re.search(r'\([^)]*\)%?', exclusivos[ident]['lineas'][0])[0]
                if ident == 'EssenceDisplayAttributes5':
                    anadir(nombre, nivel, [f'EssencePercent{a}1' for a in ATRIBUTOS])
                    continue
                if 'Attributes' in ident:
                    anadir(nombre, nivel, [i for a in ATRIBUTOS for i, m in item.items() if m['lineas'] == [f'+{rango} to {a}'] and re.fullmatch(a + r'\d+', i)])
                    continue
                hallados = [m for m in pool if len(m['lineas']) == 1 and re.fullmatch(re.escape(rango) + r' increased (?:Armour|Evasion Rating|Energy Shield|Armour and Evasion|Armour and Energy Shield|Evasion and Energy Shield|Armour, Evasion and Energy Shield)', m['lineas'][0])]
                if hallados:
                    propias.extend([nombre, nivel, indice({**m, 'peso': 0})] for m in hallados)
                else:
                    faltan.add((nombre, b['tipo'] + '/' + str(b.get('subtipo'))))
                continue
            anadir(nombre, nivel, [ident])

        for nombre, por_clase in ALEACIONES.items():
            for i in por_clase.get(clave_aleacion(b), []):
                anadir(nombre, todos[i]['nivel'] if i in todos else 1, [i])

        if b['tipo'] == 'Jewel':
            color = next((c for c in ('Ruby', 'Sapphire', 'Emerald', 'Diamond') if c in b['nombre']), None)
            for nombre, radio, nivel, colores in liquidos:
                if color and radio == ('Radius' in (b.get('subtipo') or '')):
                    anadir(nombre, nivel, colores.get(color, []))

        b['esencias'] = lista('esencias', sorted(propias, key=lambda e: (e[0], e[2])))
        b['abyss'] = lista('abyss', [indice(de(i, peso(m, tags), abyss)) for i, m in sorted(abyss.items())
                                     if m['tipo'] and señores & set(m['tags']) and peso(m, tags) > 0])
        b['sangre'] = lista('sangre', [indice(de(i, peso(m, tags), sangre)) for i, m in sorted(sangre.items()) if m['tipo'] and peso(m, tags) > 0])

    datos.update(mods=mods, pools=pools, **{k: [json.loads(x) for x in v] for k, v in listas.items()})
    for f in sorted(faltan, key=str):
        print('Sin datos en PoB2:', *f)
    return datos


if __name__ == '__main__':
    destino = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'datos-bases.json'
    datos = ampliar(json.loads(destino.read_text(encoding='utf-8')), sys.argv[1])
    destino.write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(len(datos['bases']), 'bases,', len(datos['mods']), 'mods,', destino.stat().st_size // 1024, 'KB')
