-- Trabajador de Path of Building PoE2 sin interfaz (fase 2, «¿Me mejora?").
-- Lo ejecuta doryanilab.exe --pob-trabajador con la lua51.dll de la instalación de PoB2 del usuario
-- y el directorio de trabajo en esa instalación. Antes se ha ejecutado simplegraphic.lua (stubs de PoB).
-- Basado en HeadlessWrapper.lua de PoB2 (MIT, ver LICENCIA-POB.md).
--
-- Protocolo: una petición JSON por línea en stdin; cada respuesta es una línea en stdout que empieza
-- por "@@OMP " seguida de JSON. Todo lo que imprime PoB va a stderr para no mezclarse.
-- Nunca se llama a main:Shutdown(): así PoB no reescribe el Settings.xml del usuario.

local salida = io.stdout
print = function(...)
  local partes = {}
  for i = 1, select("#", ...) do partes[#partes + 1] = tostring((select(i, ...))) end
  io.stderr:write(table.concat(partes, "\t"), "\n")
end

package.path = "lua/?.lua;lua/?/init.lua;" .. package.path
package.cpath = "./?.dll;" .. package.cpath

function GetVirtualScreenSize() return 1920, 1080 end

__callbackTable__ = {}
function runCallback(name, ...)
  if __callbackTable__[name] then
    return __callbackTable__[name](...)
  elseif __mainObject__ and __mainObject__[name] then
    return __mainObject__[name](__mainObject__, ...)
  end
end

local requireOriginal = require
function require(name)
  -- Sin red: PoB no necesita lcurl para calcular.
  if name == "lcurl.safe" then return end
  return requireOriginal(name)
end

arg = {}
dofile("Launch.lua")
__mainObject__.continuousIntegrationMode = nil
runCallback("OnInit")
runCallback("OnFrame")

local json = require("dkjson")

-- Idioma de los mensajes: lo pone el proceso principal al arrancar este.
local enIngles = os.getenv("OMP_IDIOMA") == "en"
local function tr(es, en) return enIngles and en or es end

local function responder(t)
  salida:write("@@OMP ", json.encode(t), "\n")
  salida:flush()
end

if __mainObject__.promptMsg then
  responder({ error = tr("PoB2 no arrancó: ", "PoB2 didn't start: ") .. tostring(__mainObject__.promptMsg) })
  return
end

local build
local buildCargada -- { ruta, mtime } de la build cargada, para no recargarla en cada item
local ofertas = {} -- ofertas del trade ya calculadas con esta build: el overlay y la ventana principal piden las mismas
local contextos = {} -- calculadora de cada set de armas de esta build (ver contextoSet)

local function leerArchivo(ruta)
  local f, err = io.open(ruta, "rb")
  if not f then error(tr("no se puede abrir la build: ", "couldn't open the build: ") .. tostring(err)) end
  local datos = f:read("*a")
  f:close()
  return datos
end

-- El motor que descarga la app solo trae el árbol de pasivas actual; sin este aviso, PoB2 fallaría con un error interno.
local function comprobarArboles(xml)
  for version in xml:gmatch('<Spec[^>]-treeVersion="([%w_]+)"') do
    local f = io.open("TreeData/" .. version .. "/tree.lua", "r")
    if not f then
      local v = version:gsub("_", ".")
      error(tr("esta build usa el árbol de pasivas de la versión " .. v .. " del juego, y el PoB2 que se está usando no lo trae. Usa una build actual o instala Path of Building PoE2",
        "this build uses the passive tree from game version " .. v .. ", which the PoB2 in use doesn't include. Use a current build or install Path of Building PoE2"), 0)
    end
    f:close()
  end
end

local function cargar(ruta, mtime)
  if buildCargada and buildCargada.ruta == ruta and buildCargada.mtime == mtime then return end
  local xml = leerArchivo(ruta)
  comprobarArboles(xml)
  if GlobalCache and GlobalCache.cachedData and wipeGlobalCache then wipeGlobalCache() end
  local nombre = ruta:match("([^/\\]+)%.xml$") or "build"
  __mainObject__.main:SetMode("BUILD", false, nombre, xml)
  runCallback("OnFrame")
  build = __mainObject__.main.modes["BUILD"]
  if not (build and build.calcsTab) then error(tr("PoB2 no pudo cargar la build", "PoB2 couldn't load the build")) end
  buildCargada = { ruta = ruta, mtime = mtime }
  ofertas = {}
  contextos = {}
end

local STATS = {
  "FullDPS", "CombinedDPS", "TotalDPS", "Life", "EnergyShield", "Mana", "Spirit", "Armour", "Evasion",
  "FireResist", "ColdResist", "LightningResist", "ChaosResist", "TotalEHP", "EffectiveMovementSpeedMod",
  "Str", "Dex", "Int",
}

local function copiarStats(salidaCalc, sinDps)
  local t = {}
  for _, k in ipairs(STATS) do
    if type(salidaCalc[k]) == "number" and not (sinDps and k:find("DPS$")) then t[k] = salidaCalc[k] end
  end
  return t
end

local function infoBuild()
  local spec = build.spec
  return {
    nombre = build.buildName,
    nivel = build.characterLevel,
    clase = spec and spec.curClassName,
    ascendencia = spec and spec.curAscendClassName,
  }
end

-- Cuántos sets de armas tiene la build: 2, o 3 con la pasiva que da otro. 1 si PoB2 es antiguo y no calcula por sets.
local function numeroSets()
  local itemsTab = build.itemsTab
  if not (build.skillsTab.GetSocketGroupWeaponSet and itemsTab.activeItemSet.weaponSet) then return 1 end
  return itemsTab.GetWeaponSetCount and itemsTab:GetWeaponSetCount() or 2
end

-- Un grupo de habilidades se guarda por lo que es y no por su índice: al probar un arma, PoB2 quita y vuelve a añadir los
-- grupos de las habilidades que da el equipo, y los índices se mueven.
local function refGrupo(grupo)
  local gema = grupo and grupo.gemList[1]
  return grupo and { grupo = grupo, source = grupo.source, slot = grupo.slot, skillId = gema and gema.skillId }
end

local function indiceGrupo(ref)
  for i, g in ipairs(build.skillsTab.socketGroupList) do
    if g == ref.grupo then return i end
  end
  for i, g in ipairs(build.skillsTab.socketGroupList) do
    if ref.source and g.source == ref.source and g.slot == ref.slot and g.gemList[1] and g.gemList[1].skillId == ref.skillId then return i end
  end
end

-- Ejecuta `fn` con un set de armas en la mano y una habilidad principal, y deja la build como estaba.
local function conSet(set, ref, fn)
  local itemSet = build.itemsTab.activeItemSet
  local setAntes, refAntes = itemSet.weaponSet, refGrupo(build.skillsTab.socketGroupList[build.mainSocketGroup])
  itemSet.weaponSet = set
  local ok, resultado = pcall(function()
    if ref then
      -- Si el cálculo anterior quitó su grupo, uno con el equipo de la build lo repone.
      if not indiceGrupo(ref) then build.calcsTab.calcs.initEnv(build, "CALCULATOR") end
      build.mainSocketGroup = indiceGrupo(ref) or build.mainSocketGroup
    end
    return fn()
  end)
  itemSet.weaponSet = setAntes
  if refAntes then
    if not indiceGrupo(refAntes) then build.calcsTab.calcs.initEnv(build, "CALCULATOR") end
    build.mainSocketGroup = indiceGrupo(refAntes) or build.mainSocketGroup
  end
  if not ok then error(resultado, 0) end
  return resultado
end

local function dpsHabilidad(stats)
  return math.max(stats.CombinedDPS or 0, stats.TotalDPS or 0)
end

-- PoB2 solo calcula con el set de la habilidad principal: un arma de otro set no cambiaría nada. Aquí cada set se calcula
-- con él en la mano y con la habilidad principal o, si no hace daño con ese set, con la suya que más haga (las que da
-- el equipo y el ataque básico, solo si no hay gemas). El Full DPS solo vale si alguna de sus habilidades usa ese set.
-- `en` ejecuta con ese set puesto; `habilidad`, la usada si no es la principal.
local function contextoSet(set)
  if contextos[set] then return contextos[set] end
  local skillsTab = build.skillsTab
  local principal = refGrupo(skillsTab.socketGroupList[build.mainSocketGroup])

  -- Lo que se usa con este set en la mano (lo que vale para varios sigue al set activo).
  local usan, usaPrincipal, conFull = {}, false, false
  conSet(set, principal, function()
    for i, g in ipairs(skillsTab.socketGroupList) do
      if g.enabled and skillsTab:GetSocketGroupWeaponSet(g) == set then
        if i == build.mainSocketGroup then usaPrincipal = true else usan[#usan + 1] = refGrupo(g) end
        if g.includeInFullDPS then conFull = true end
      end
    end
  end)

  local function probar(ref)
    return conSet(set, ref, function()
      local calc, base = build.calcsTab.calcs.getMiscCalculator(build)
      local g = skillsTab.socketGroupList[build.mainSocketGroup]
      local activa = g and g.displaySkillList and g.displaySkillList[g.mainActiveSkill or 1]
      local efecto = activa and activa.activeEffect and activa.activeEffect.grantedEffect
      return { crudo = calc, base = base, ref = ref, nombre = efecto and efecto.name or g and g.displayLabel }
    end)
  end

  local ctx = (usaPrincipal or #usan == 0) and probar(principal) or nil
  for _, deGema in ipairs({ true, false }) do
    if ctx and dpsHabilidad(ctx.base) > 0 then break end
    for _, ref in ipairs(usan) do
      if (ref.source == nil) == deGema then
        local otro = probar(ref)
        if not ctx or dpsHabilidad(otro.base) > dpsHabilidad(ctx.base) then ctx = otro end
      end
    end
  end

  -- Si ninguna habilidad usa este set, se fuerza: se ven la vida, las resistencias y demás de sus armas, pero no el DPS.
  local forzado = not usaPrincipal and #usan == 0 and set or nil
  if forzado then ctx.base = conSet(set, ctx.ref, function() return ctx.crudo({ weaponSet = forzado }, false) end) end
  ctx.sinDps = forzado ~= nil
  if not conFull then ctx.base.FullDPS = nil end
  ctx.calc = function(cambio)
    cambio.weaponSet = forzado
    return ctx.crudo(cambio, conFull)
  end
  ctx.en = function(fn) return conSet(set, ctx.ref, fn) end
  if ctx.ref ~= principal and not ((ctx.base.FullDPS or 0) > 0) then ctx.habilidad = ctx.nombre end
  contextos[set] = ctx
  return ctx
end

-- Calculadora para un hueco: la de su set si es de arma y la normal de PoB2 en los demás.
local function contextoHueco(nombre)
  local slot = build.itemsTab.slots[nombre]
  if slot and slot.weaponSet and numeroSets() > 1 then return contextoSet(slot.weaponSet) end
  local calc, base = build.calcsTab:GetMiscCalculator()
  return { calc = calc, base = base, en = function(fn) return fn() end }
end

local function piezaDe(hueco)
  local slot = build.itemsTab.slots[hueco]
  return slot, slot and build.itemsTab.items[slot.selItemId or 0]
end

local function huecosValidos(item)
  local itemsTab = build.itemsTab
  local sets = numeroSets()
  local huecos = {}
  local setConArmas = {}
  for _, slot in ipairs(itemsTab.orderedSlots) do
    if slot.weaponSet and not slot.parentSlot and select(2, piezaDe(slot.slotName)) then setConArmas[slot.weaponSet] = true end
  end
  for _, slot in ipairs(itemsTab.orderedSlots) do
    -- Sin joyas del árbol, huecos hijos ni sets sin armas (salvo el primero, si no hay ninguno).
    local set = slot.weaponSet or 1
    local esDeSet = slot.weaponSet or slot.slotName:find("^Weapon %d")
    if not slot.nodeId and not slot.parentSlot
      and (not esDeSet or set <= sets and (setConArmas[set] or set == 1 and not next(setConArmas)))
      and itemsTab:IsItemValidForSlot(item, slot.slotName) then
      huecos[#huecos + 1] = slot.slotName
    end
  end
  return huecos
end

-- Pieza de la otra mano que habría que quitarse para llevar un arma a dos manos en `hueco`. Nada si PoB2 deja llevar las
-- dos cosas (carcaj, Giant's Blood…).
local function otraManoQueSale(item, hueco)
  local otro = hueco:find("^Weapon 1") and hueco:gsub("^Weapon 1", "Weapon 2")
  local info = otro and build.data.weaponTypeInfo[item.base.type]
  if not info or info.oneHand then return end
  local itemsTab = build.itemsTab
  local _, pieza = piezaDe(otro)
  if not pieza then return end
  -- Se le pregunta a PoB2 con el arma ya puesta, sin tocar la build.
  local antes = itemsTab.items[-1]
  itemsTab.items[-1] = item
  local ok, cabe = pcall(itemsTab.IsItemValidForSlot, itemsTab, pieza, otro,
    setmetatable({ [hueco] = { selItemId = -1 } }, { __index = itemsTab.activeItemSet }))
  itemsTab.items[-1] = antes
  if ok and not cabe then return pieza end
end

-- Texto de los mods del item equipado (implícitos, runas, explícitos) para compararlos con el analizado.
local function lineasItem(item)
  local lineas = {}
  local n_imp = 0
  if not item then return lineas, 0 end
  for idx, campo in ipairs({ "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" }) do
    for _, m in ipairs(item[campo] or {}) do
      if type(m) == "table" and type(m.line) == "string" then
        local linea = m.line
        -- m.line puede llevar el rango del mod («+(7-10)%», con la tirada en m.range) y, con catalizadores, el valor base:
        -- se pone el valor que muestra el juego.
        if linea:find("%(%-?[%d%.]+%-%-?[%d%.]+%)") or (m.valueScalar and m.valueScalar ~= 1) then
          local ok, subida = pcall(itemLib.applyRange, linea, m.range or 1, m.valueScalar or 1, m.corruptedRange)
          if ok and type(subida) == "string" then linea = subida end
        end
        lineas[#lineas + 1] = linea
        if idx <= 3 then n_imp = n_imp + 1 end
      end
    end
  end
  return lineas, n_imp
end

-- Propiedades calculadas del item equipado (defensas, DPS, crítico, velocidad, habilidades) para mostrar (+n)/(−n).
local function propiedadesItem(item)
  local props = {}
  if not item then return props end
  local function add(etiqueta, valor)
    props[#props + 1] = { etiqueta = etiqueta, valor = valor, tipo = "normal" }
  end
  if (item.base.weapon or item.base.armour) and (item.quality or 0) > 0 then add("Quality", "+" .. item.quality .. "%") end
  if (item.itemSocketCount or 0) > 0 then add("Rune Sockets", tostring(item.itemSocketCount)) end
  local ad = item.armourData
  if type(ad) == "table" then
    if type(ad.Armour) == "number" and ad.Armour > 0 then add("Armour", tostring(math.floor(ad.Armour + 0.5))) end
    if type(ad.Evasion) == "number" and ad.Evasion > 0 then add("Evasion Rating", tostring(math.floor(ad.Evasion + 0.5))) end
    if type(ad.EnergyShield) == "number" and ad.EnergyShield > 0 then add("Energy Shield", tostring(math.floor(ad.EnergyShield + 0.5))) end
    if type(ad.BlockChance) == "number" and ad.BlockChance > 0 then add("Block chance", tostring(math.floor(ad.BlockChance + 0.5)) .. "%") end
    if type(ad.Spirit) == "number" and ad.Spirit > 0 then add("Spirit", tostring(math.floor(ad.Spirit + 0.5))) end
  end
  local wd = type(item.weaponData) == "table" and item.weaponData[1] or nil
  if type(wd) == "table" then
    if type(wd.TotalDPS) == "number" and wd.TotalDPS > 0 then add("DPS", string.format("%.1f", wd.TotalDPS)) end
    if type(wd.PhysicalDPS) == "number" and wd.PhysicalDPS > 0 then add("Physical DPS", string.format("%.1f", wd.PhysicalDPS)) end
    if type(wd.ElementalDPS) == "number" and wd.ElementalDPS > 0 then add("Elemental DPS", string.format("%.1f", wd.ElementalDPS)) end
    if type(wd.ChaosDPS) == "number" and wd.ChaosDPS > 0 then add("Chaos DPS", string.format("%.1f", wd.ChaosDPS)) end
    if type(wd.CritChance) == "number" and wd.CritChance > 0 then add("Critical Hit Chance", string.format("%.2f%%", wd.CritChance)) end
    if type(wd.AttackRate) == "number" and wd.AttackRate > 0 then add("Attacks per Second", string.format("%.2f", wd.AttackRate)) end
    if type(wd.ReloadTime) == "number" and wd.ReloadTime > 0 then add("Reload Time", string.format("%.2fs", wd.ReloadTime)) end
  end
  if type(item.raw) == "string" then
    for linea in item.raw:gmatch("[^\r\n]+") do
      local skill = linea:match("^Grants Skill:%s*(.+)$")
      if skill then add("Grants Skill", skill) end
    end
  end
  return props
end

-- Lo que se pierde al cambiar dos piezas por una: los mods de las dos (primero los que no son explícitos) y sus
-- propiedades. Con dos armas, las del arma son la media, porque los ataques alternan de mano.
local function sumarPieza(mods, nImp, props, otra)
  local suyos, n = lineasItem(otra)
  local juntos = {}
  for i = 1, nImp do juntos[#juntos + 1] = mods[i] end
  for i = 1, n do juntos[#juntos + 1] = suyos[i] end
  for i = nImp + 1, #mods do juntos[#juntos + 1] = mods[i] end
  for i = n + 1, #suyos do juntos[#juntos + 1] = suyos[i] end
  for _, p in ipairs(propiedadesItem(otra)) do
    local igual
    for _, q in ipairs(props) do if q.etiqueta == p.etiqueta and p.etiqueta ~= "Grants Skill" then igual = q end end
    local mas, a, resto = (igual and igual.valor or ""):match("^(%+?)([%d%.]+)(.*)$")
    local b = p.valor:match("^%+?([%d%.]+)")
    if a and b then
      igual.valor = mas .. string.format(a:find("%.") and "%.2f" or "%.0f", (tonumber(a) + tonumber(b)) / 2) .. resto
    else
      props[#props + 1] = p
    end
  end
  return juntos, nImp + n, props
end

local function leerItem(texto)
  local item = new("Item"):Item((texto:gsub("\r\n", "\n")))
  if not (item and item.base) then error(tr("PoB2 no reconoce el item", "PoB2 doesn't recognize the item")) end
  if item.NormaliseQuality then item:NormaliseQuality() end
  return item
end

-- Item del emulador de crafteo, con tiradas medias y los implícitos de su base. Para comparar en igualdad, lleva la
-- calidad de la pieza que sustituye y, si son del mismo tipo, sus runas y su pasiva de instilling.
local function itemCraft(craft, actual)
  local cabecera = "Rarity: RARE\nCraft\n" .. craft.base .. "\n"
  local base = leerItem(cabecera).base
  local mismoTipo = actual and actual.base and actual.base.type == base.type
  local implicitos = {}
  if mismoTipo then
    for _, m in ipairs(actual.runeModLines or {}) do
      -- Las líneas «Bonded:» las añade PoB2 al reconocer la runa: copiarlas las duplicaría.
      if type(m.line) == "string" and not m.line:find("^Bonded:") then implicitos[#implicitos + 1] = "{enchant}{rune}" .. m.line end
    end
    for _, m in ipairs(actual.enchantModLines or {}) do
      if type(m.line) == "string" and m.line:find("^Allocates ") then implicitos[#implicitos + 1] = "{enchant}" .. m.line end
    end
  end
  for linea in (base.implicit or ""):gmatch("[^\n]+") do implicitos[#implicitos + 1] = "{range:0.5}" .. linea end

  local texto = { cabecera .. "Item Level: " .. craft.nivel }
  if base.weapon or base.armour then
    texto[#texto + 1] = "Quality: " .. (mismoTipo and math.min(actual.quality or 0, 20) or 20)
  end
  local sockets = mismoTipo and actual.itemSocketCount or 0
  if sockets > 0 then texto[#texto + 1] = "Sockets:" .. (" S"):rep(sockets) end
  texto[#texto + 1] = "Implicits: " .. #implicitos
  for _, l in ipairs(implicitos) do texto[#texto + 1] = l end
  for _, l in ipairs(craft.lineas) do texto[#texto + 1] = "{range:0.5}" .. l end
  return leerItem(table.concat(texto, "\n"))
end

-- Oferta del trade tal como quedaría puesta. Como el buscador de PoB2, si no trae runas (o pasiva de instilling, en un
-- amuleto) y se le pueden poner, lleva las de la pieza que sustituye.
local function itemOferta(texto, hueco)
  local item = leerItem(texto)
  local itemsTab = build.itemsTab
  if itemsTab.CopyAnointsAndAugments then
    -- Si la versión de PoB2 lo hace de otra forma, se calcula la oferta sin tocar.
    if not pcall(itemsTab.CopyAnointsAndAugments, itemsTab, item, true, false, hueco) then return leerItem(texto) end
  end
  return item
end

local function delta(peticion)
  local clave = peticion.oferta and ((peticion.huecos and table.concat(peticion.huecos, ",") or "") .. "\n" .. peticion.texto)
  if clave and ofertas[clave] then return ofertas[clave] end
  local item = peticion.craft and itemCraft(peticion.craft) or leerItem(peticion.texto)
  local _, base = build.calcsTab:GetMiscCalculator()
  local huecos = {}
  for _, nombre in ipairs(peticion.huecos or huecosValidos(item)) do
    local slot, actual = piezaDe(nombre)
    local ctx = contextoHueco(nombre)
    local nuevo = peticion.craft and itemCraft(peticion.craft, actual) or peticion.oferta and itemOferta(peticion.texto, nombre) or item
    local despues = ctx.en(function() return ctx.calc({ repSlotName = nombre, repItem = nuevo }) end)
    local mods_act, n_imp = nil, nil
    local props = actual and propiedadesItem(actual) or nil
    if actual then mods_act, n_imp = lineasItem(actual) end
    local otra = otraManoQueSale(item, nombre)
    if otra then mods_act, n_imp, props = sumarPieza(mods_act or {}, n_imp or 0, props or {}, otra) end
    huecos[#huecos + 1] = {
      hueco = nombre,
      set = slot and slot.weaponSet or nil,
      base = copiarStats(ctx.base, ctx.sinDps),
      habilidad = ctx.habilidad,
      actual = actual and otra and actual.name .. " + " .. otra.name or (actual or otra or {}).name,
      dosManos = otra and true or nil,
      mismoTipo = actual and actual.type == item.type or nil,
      mods = mods_act,
      nImplicitos = n_imp,
      propiedades = props,
      despues = copiarStats(despues, ctx.sinDps),
    }
  end
  -- Huecos vacíos en la build (p. ej. un tercer anillo sin desbloquear) solo si no hay otro ocupado en el mismo set.
  local hayOcupado, visibles = {}, {}
  for _, h in ipairs(huecos) do if h.actual then hayOcupado[h.set or 0] = true end end
  for _, h in ipairs(huecos) do if h.actual or not hayOcupado[h.set or 0] then visibles[#visibles + 1] = h end end
  huecos = visibles
  local respuesta = { item = item.name, base = copiarStats(base), huecos = huecos, build = infoBuild() }
  if clave then
    ofertas.n = (ofertas.n or 0) + 1
    if ofertas.n > 200 then ofertas = { n = 1 } end
    ofertas[clave] = respuesta
  end
  return respuesta
end

-- «Buscar mejora»: huecos con equipo para los que se puede buscar. Un arma vacía no dice qué tipo de arma quiere la build.
local HUECOS_MEJORA = {
  "Weapon 1", "Weapon 2", "Weapon 1 Swap", "Weapon 2 Swap", "Weapon 1 Set 3", "Weapon 2 Set 3", "Helmet", "Body Armour", "Gloves", "Boots", "Amulet", "Ring 1", "Ring 2", "Ring 3", "Belt",
}

local function huecosMejora()
  local lista = {}
  local sets = numeroSets()
  for _, hueco in ipairs(HUECOS_MEJORA) do
    local slot, actual = piezaDe(hueco)
    if slot and (slot.weaponSet or 1) <= sets and (actual or not (hueco:find("^Weapon") or hueco == "Ring 3")) then
      local pieza
      if actual then
        local mods, nImplicitos = lineasItem(actual)
        pieza = {
          rareza = actual.rarity, nombre = actual.title or actual.name, base = actual.baseName, tipo = actual.type, nivel = actual.itemLevel,
          corrupto = actual.corrupted and true or nil, mods = mods, nImplicitos = nImplicitos, propiedades = propiedadesItem(actual),
        }
      end
      lista[#lista + 1] = { hueco = hueco, actual = actual and actual.name or nil, pieza = pieza }
    end
  end
  return { huecos = lista, build = infoBuild() }
end

-- Lo que vale cada mod para la build en un hueco, con el generador de búsquedas de PoB2 (TradeQueryGenerator.lua): prueba
-- los mods uno a uno en una pieza vacía. `pesos` = { FullDPS = 1, TotalEHP = 0.5 }. No usa la red.
local function pesosMejora(peticion)
  local slot, actual = piezaDe(peticion.hueco)
  if not slot then error(tr("la build no tiene ese hueco", "the build doesn't have that slot")) end
  local prioridad = {}
  for stat, peso in pairs(peticion.pesos) do prioridad[#prioridad + 1] = { stat = stat, weightMult = peso } end

  local contexto = contextoHueco(peticion.hueco)
  local calcsTab = build.calcsTab
  local calculadora = calcsTab.miscCalculator
  calcsTab.miscCalculator = { contexto.calc, contexto.base } -- la que pide el generador
  local ok, resultado = pcall(contexto.en, function()
    local gen = new("TradeQueryGenerator"):TradeQueryGenerator({ itemsTab = build.itemsTab })
    gen:StartQuery(slot, { statWeights = prioridad, includeCorrupted = false, includeRunes = false })
    local ctx = gen.calcContext
    if not ctx.co then return nil end
    main:ClosePopup()
    while coroutine.status(ctx.co) ~= "dead" do
      local sigue, err = coroutine.resume(ctx.co, gen)
      if not sigue then error(err, 0) end
    end
    -- Lo que suma la pieza puesta, con la misma escala que los pesos.
    local suma = 0
    if actual then
      local prueba = ctx.testItem
      prueba.explicitModLines = {}
      for _, campo in ipairs({ "explicitModLines", "implicitModLines" }) do
        for _, m in ipairs(actual[campo] or {}) do table.insert(prueba.explicitModLines, m) end
      end
      prueba:BuildAndParseRaw()
      local con = ctx.calcFunc({ repSlotName = slot.slotName, repItem = prueba })
      suma = gen.WeightedRatioOutputs(ctx.baseOutput, con, prioridad) * 1000 - ctx.baseStatValue
    end
    local mods = {}
    for _, m in ipairs(gen.modWeights) do mods[#mods + 1] = { id = m.tradeModId, peso = m.weight, aporte = m.meanStatDiff } end
    table.sort(mods, function(a, b) return a.aporte == b.aporte and a.id < b.id or a.aporte > b.aporte end)
    return { categoria = ctx.itemCategoryQueryStr, mods = mods, suma = suma }
  end)
  calcsTab.miscCalculator = calculadora
  if not ok then
    error(tr("esta versión de PoB2 no ha podido calcular qué mods te mejoran: ", "this PoB2 version couldn't work out which mods improve you: ") .. tostring(resultado), 0)
  end
  if not resultado then error(tr("PoB2 no sabe buscar mejoras para ese hueco", "PoB2 can't search upgrades for that slot"), 0) end
  resultado.hueco = peticion.hueco
  resultado.build = infoBuild()
  return resultado
end

-- «Comparar con una guía»: la build y un archivo .build del planificador del juego con los mismos ids y nombres. Aquí solo
-- se traducen los ids; lo que falta y lo que sobra lo decide comparar-guia.ts.
local function desdeHasta(entrada)
  local i = type(entrada.level_interval) == "table" and entrada.level_interval or {}
  return tonumber(i[1]), tonumber(i[2])
end

-- Las entradas pueden ser un id suelto o { id = … }.
local function entradas(lista)
  local t = {}
  for _, e in ipairs(type(lista) == "table" and lista or {}) do
    if type(e) == "string" then e = { id = e } end
    if type(e) == "table" and type(e.id) == "string" then t[#t + 1] = e end
  end
  return t
end

local function datosPasiva(nodo, set)
  local tipo = nodo.ascendancyName and "ascendencia" or nodo.isAttribute and "atributo"
    or ({ Keystone = "clave", Notable = "notable", Socket = "joya" })[nodo.type] or "normal"
  return { id = nodo.stringId, nombre = nodo.dn or nodo.name, tipo = tipo, set = set or 0, stats = nodo.sd and table.concat(nodo.sd, "\n") or nil }
end

local function datosGema(gema)
  return { id = gema.gameId, nombre = gema.name, familia = gema.gemFamily, grado = gema.Tier }
end

local function compararGuia(guia)
  local nodos = build.spec.tree.nodes
  local porId = {}
  for _, nodo in pairs(nodos) do
    if nodo.stringId then porId[nodo.stringId] = nodo end
  end
  if not next(porId) then
    error(tr("el árbol de pasivas de tu build es de una versión antigua: pásala a la actual en PoB2", "your build's passive tree is from an old version: convert it to the current one in PoB2"), 0)
  end

  local desconocidas = {}
  local pasivas, skills, equipo = {}, {}, {}
  for _, e in ipairs(entradas(guia.passives)) do
    if porId[e.id] then
      local p = datosPasiva(porId[e.id], tonumber(e.weapon_set))
      p.desde, p.hasta = desdeHasta(e)
      p.nota = type(e.additional_text) == "string" and e.additional_text or nil
      pasivas[#pasivas + 1] = p
    else
      desconocidas[#desconocidas + 1] = e.id
    end
  end
  local function gemaDe(e)
    local variantes = data.gemsByGameId[e.id]
    local gema = variantes and variantes[next(variantes)]
    if not gema then desconocidas[#desconocidas + 1] = e.id; return end
    local g = datosGema(gema)
    g.desde, g.hasta = desdeHasta(e)
    g.nota = type(e.additional_text) == "string" and e.additional_text or nil
    return g
  end
  for _, e in ipairs(entradas(guia.skills)) do
    local g = gemaDe(e)
    if g then
      g.soportes = {}
      for _, s in ipairs(entradas(e.support_skills)) do g.soportes[#g.soportes + 1] = gemaDe(s) end
      skills[#skills + 1] = g
    end
  end
  for _, e in ipairs(type(guia.inventory_slots) == "table" and guia.inventory_slots or {}) do
    if type(e) == "table" and type(e.inventory_id) == "string" then
      local desde, hasta = desdeHasta(e)
      equipo[#equipo + 1] = {
        inventario = e.inventory_id, x = tonumber(e.slot_x) or 0, desde = desde, hasta = hasta,
        unico = type(e.unique_name) == "string" and e.unique_name or nil,
        texto = type(e.additional_text) == "string" and e.additional_text or nil,
      }
    end
  end

  local mias, misSkills, miEquipo = {}, {}, {}
  for id, nodo in pairs(build.spec.allocNodes) do
    -- El nodo del árbol y no el de la build: uno de atributo ya elegido cambia de nombre.
    local original = nodos[id]
    if original and original.stringId and original.type ~= "ClassStart" and original.type ~= "AscendClassStart" then
      mias[#mias + 1] = datosPasiva(original, nodo.allocMode)
    end
  end
  for _, grupo in ipairs(build.skillsTab.socketGroupList) do
    -- Las habilidades que da el equipo (grupo.source) no son gemas.
    if grupo.enabled and not grupo.source then
      local activas, soportes = {}, {}
      for _, g in ipairs(grupo.gemList) do
        local gema = g.enabled ~= false and g.gemData
        if gema and gema.gameId then
          local destino = gema.grantedEffect and gema.grantedEffect.support and soportes or activas
          destino[#destino + 1] = datosGema(gema)
        end
      end
      for _, a in ipairs(activas) do
        a.soportes = soportes
        misSkills[#misSkills + 1] = a
      end
    end
  end
  for _, slot in ipairs(build.itemsTab.orderedSlots) do
    local _, item = piezaDe(slot.slotName)
    if item and not slot.nodeId and not slot.parentSlot then
      miEquipo[#miEquipo + 1] = { hueco = slot.slotName, nombre = item.title or item.name, base = item.baseName, rareza = item.rarity }
    end
  end
  local ascendencia = type(guia.ascendancy) == "string" and build.spec.tree.internalAscendNameMap and build.spec.tree.internalAscendNameMap[guia.ascendancy]
  return {
    build = infoBuild(),
    ascendencia = ascendencia and ascendencia.ascendClass and ascendencia.ascendClass.name or nil,
    guia = { pasivas = pasivas, skills = skills, equipo = equipo },
    mia = { pasivas = mias, skills = misSkills, equipo = miEquipo },
    desconocidas = desconocidas,
  }
end

-- Carga un .build del planificador del juego sobre la build elegida, con el importador de PoB2. El archivo solo trae
-- ascendencia, pasivas y skills: items, joyas, nivel y config se quedan como estaban, y el nivel y la calidad de cada
-- gema se copian de la misma gema de la build. Devuelve la build resultante; la de partida no se toca.
local function aplicarPlanificador(guia)
  local ok, planificador = pcall(require, "Modules.BuildExportPoE2")
  if not (ok and type(planificador) == "table" and planificador.ImportTree and planificador.ImportSkills) then
    error(tr("este PoB2 todavía no sabe cargar archivos .build: actualízalo", "this PoB2 can't load .build files yet: update it"), 0)
  end
  local treeTab, skillsTab = build.treeTab, build.skillsTab
  local resumen = { pasivas = 0, skills = 0, desconocidas = 0, sueltas = 0, atributos = 0, gemas = 0 }

  if #entradas(guia.passives) > 0 then
    local antes = build.spec
    local spec = new("PassiveSpec"):PassiveSpec(build, antes.treeVersion)
    spec.title = antes.title
    spec:SelectClass(antes.curClassId)
    local desconocidas, sueltas, conAscendencia = planificador.ImportTree(spec, guia)
    resumen.desconocidas, resumen.sueltas = #desconocidas, sueltas
    -- El archivo no dice qué atributo se eligió en cada nodo (salvo en una nota) ni otras elecciones: se copian de la build.
    local ids, sets, elecciones = {}, {}, {}
    for id, nodo in pairs(spec.allocNodes) do
      ids[#ids + 1] = id
      sets[id] = nodo.allocMode
      local propia = antes.allocNodes[id] and antes.hashOverrides[id]
      elecciones[id] = not spec.nodeNotes[id] and propia or spec.hashOverrides[id]
      if nodo.type ~= "ClassStart" and nodo.type ~= "AscendClassStart" then resumen.pasivas = resumen.pasivas + 1 end
      if nodo.isAttribute and not propia and not spec.nodeNotes[id] then resumen.atributos = resumen.atributos + 1 end
      if antes.jewels[id] and antes.jewels[id] > 0 then spec.jewels[id] = antes.jewels[id] end
    end
    local ascendencia = conAscendencia and spec.curAscendClassId or (spec.curClassId == antes.curClassId and antes.curAscendClassId or 0)
    spec:ImportFromNodeList(nil, spec.curClassId, ascendencia, 0, ids, sets, elecciones, {})
    treeTab.specList[treeTab.activeSpec] = spec
    treeTab:SetActiveSpec(treeTab.activeSpec)
  end

  local principal
  local sinNivel = {} -- grupos nuevos con una gema activa que la build no tenía
  if #entradas(guia.skills) > 0 then
    local previas, grupoDe = {}, {}
    for i, grupo in ipairs(skillsTab.socketGroupList) do
      for j, g in ipairs(grupo.gemList) do
        if g.gemId then
          if i == build.mainSocketGroup and not principal then principal = g.gemId end
          previas[g.gemId] = previas[g.gemId] or g
          if j == 1 and not grupo.source then grupoDe[g.gemId] = grupo end
        end
      end
    end
    local nuevo = { socketGroupList = {} }
    resumen.desconocidas = resumen.desconocidas + #planificador.ImportSkills(skillsTab, nuevo, guia)
    for _, grupo in ipairs(nuevo.socketGroupList) do
      for _, g in ipairs(grupo.gemList) do
        local previa = previas[g.gemId]
        if previa then
          for _, k in ipairs({ "level", "quality", "corrupted", "corruptLevel", "enabled", "enableGlobal1", "enableGlobal2", "count" }) do g[k] = previa[k] end
        elseif not (g.gemData and g.gemData.grantedEffect and g.gemData.grantedEffect.support) then
          sinNivel[grupo] = true
        end
      end
      local antes = grupoDe[grupo.gemList[1].gemId]
      if antes then
        for _, k in ipairs({ "set1", "set2", "set3", "enabled", "includeInFullDPS", "mainActiveSkill", "mainActiveSkillCalcs" }) do grupo[k] = antes[k] end
      end
      skillsTab:ProcessSocketGroup(grupo)
    end
    local activo = skillsTab.skillSets[skillsTab.activeSkillSetId]
    activo.socketGroupList = nuevo.socketGroupList
    skillsTab:SetActiveSkillSet(activo.id)
  end

  build.buildFlag = true
  runCallback("OnFrame")
  if #entradas(guia.skills) > 0 then
    -- El archivo también lista las habilidades que dan el árbol y el equipo, y PoB2 acaba de añadir las suyas: sobran.
    local grupos, dadas = skillsTab.socketGroupList, {}
    for _, grupo in ipairs(grupos) do
      if grupo.source and grupo.gemList[1] then dadas[grupo.gemList[1].skillId or 0] = true end
    end
    for i = #grupos, 1, -1 do
      local grupo = grupos[i]
      if not grupo.source then
        if grupo.gemList[1] and dadas[grupo.gemList[1].skillId] then
          table.remove(grupos, i)
        else
          resumen.skills = resumen.skills + 1
          if sinNivel[grupo] then resumen.gemas = resumen.gemas + 1 end
        end
      end
    end
    -- La habilidad principal, la misma que antes si sigue estando.
    build.mainSocketGroup = 1
    for i, grupo in ipairs(grupos) do
      if principal and grupo.gemList[1] and grupo.gemList[1].gemId == principal then build.mainSocketGroup = i; break end
    end
    build.buildFlag = true
    runCallback("OnFrame")
  end
  local xml = build:SaveDB("planificador")
  if not xml then error(tr("PoB2 no pudo guardar la build", "PoB2 couldn't save the build"), 0) end
  return { xml = xml, resumen = resumen }
end

-- Fase 3 (crafteo): mods que pueden salir en la base del item, con su nivel, peso y texto con rangos.
local function lineasMod(mod)
  local t = {}
  for i = 1, #mod do t[#t + 1] = mod[i] end
  return t
end

local function datosMod(id, mod, peso)
  return {
    id = id, tipo = mod.type, grupo = mod.group, afijo = mod.affix, nivel = mod.level or 1,
    peso = peso, lineas = lineasMod(mod), tags = mod.modTags or {},
  }
end

local function modsPosibles(peticion)
  local item = new("Item"):Item((peticion.texto:gsub("\r\n", "\n")))
  if not (item and item.base) then error(tr("PoB2 no reconoce el item", "PoB2 doesn't recognize the item")) end
  local pool = {}
  for id, mod in pairs(item.affixes or {}) do
    if mod.type == "Prefix" or mod.type == "Suffix" then
      local peso = item:GetModSpawnWeight(mod)
      if peso > 0 then pool[#pool + 1] = datosMod(id, mod, peso) end
    end
  end
  local base = item.base
  local claves = { item.type, base.subType, base.subType and (base.subType .. item.type) }
  local esencias = {}
  for _, e in pairs(data.essences or {}) do
    local modId
    for _, k in ipairs(claves) do
      if k and e.mods[k] then modId = e.mods[k]; break end
    end
    local mod = modId and ((item.affixes or {})[modId] or data.itemMods.Item[modId] or data.itemMods.Exclusive[modId])
    if mod then
      esencias[#esencias + 1] = { nombre = e.name, nivel = e.tierLevel, mod = datosMod(modId, mod, 0) }
    end
  end
  local tags = {}
  for k in pairs(base.tags or {}) do tags[#tags + 1] = k end
  return {
    base = item.baseName, tipo = item.type, subtipo = base.subType, rareza = item.rarity,
    nivelItem = item.itemLevel, tags = tags, pool = pool, esencias = esencias,
  }
end

-- Bases del juego: lo usa herramientas/generar-bases.py para generar los datos incluidos en la app.
local function listarBases()
  local bases = {}
  for nombre, base in pairs(data.itemBases) do
    if not base.hidden then
      bases[#bases + 1] = { nombre = base.name or nombre, tipo = base.type, subtipo = base.subType, nivel = base.req and base.req.level or 0 }
    end
  end
  return { bases = bases }
end

for linea in io.lines() do
  local peticion = json.decode(linea)
  local ok, resultado = pcall(function()
    if type(peticion) ~= "table" then error(tr("petición no válida", "invalid request")) end
    if peticion.cmd == "mods" then return modsPosibles(peticion) end
    if peticion.cmd == "bases" then return listarBases() end
    cargar(peticion.build, peticion.mtime)
    if peticion.cmd == "build" then return { build = infoBuild() } end
    if peticion.cmd == "delta" then return delta(peticion) end
    if peticion.cmd == "huecos" then return huecosMejora() end
    if peticion.cmd == "pesos" then return pesosMejora(peticion) end
    if peticion.cmd == "guia" then return compararGuia(peticion.guia) end
    if peticion.cmd == "planificador" then
      -- La build cargada queda cambiada, también si falla a medias: la siguiente petición la vuelve a leer.
      buildCargada = nil
      return aplicarPlanificador(peticion.guia)
    end
    error(tr("orden desconocida: ", "unknown command: ") .. tostring(peticion.cmd))
  end)
  if ok then responder(resultado) else responder({ error = tostring(resultado) }) end
end
