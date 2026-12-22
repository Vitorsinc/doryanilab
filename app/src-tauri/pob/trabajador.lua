-- Trabajador de Path of Building PoE2 sin interfaz (fase 2, «¿Me mejora?").
-- Lo ejecuta on-my-path.exe --pob-trabajador con la lua51.dll de la instalación de PoB2 del usuario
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
end

local STATS = {
  "FullDPS", "CombinedDPS", "TotalDPS", "Life", "EnergyShield", "Mana", "Spirit", "Armour", "Evasion",
  "FireResist", "ColdResist", "LightningResist", "ChaosResist", "TotalEHP", "EffectiveMovementSpeedMod",
  "Str", "Dex", "Int",
}

local function copiarStats(salidaCalc)
  local t = {}
  for _, k in ipairs(STATS) do
    if type(salidaCalc[k]) == "number" then t[k] = salidaCalc[k] end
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

local function huecosValidos(item)
  local itemsTab = build.itemsTab
  local huecos = {}
  for _, slot in ipairs(itemsTab.orderedSlots) do
    local nombre = slot.slotName
    -- Solo los huecos principales: sin los de cambio de arma («Swap», «Weapon 1 Set 3»), joyas del árbol ni huecos hijos.
    if not slot.nodeId and not slot.parentSlot and not nombre:find("Swap") and not nombre:find(" Set ")
      and itemsTab:IsItemValidForSlot(item, nombre) then
      huecos[#huecos + 1] = nombre
    end
  end
  return huecos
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
        -- Con catalizadores, m.line lleva el valor base: se sube como lo muestra el juego.
        if m.valueScalar and m.valueScalar ~= 1 then
          local ok, subida = pcall(itemLib.applyRange, linea, m.range or 1, m.valueScalar, m.corruptedRange)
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
    if type(wd.PhysicalDPS) == "number" and wd.PhysicalDPS > 0 then add("pDPS", string.format("%.1f", wd.PhysicalDPS)) end
    if type(wd.ElementalDPS) == "number" and wd.ElementalDPS > 0 then add("eDPS", string.format("%.1f", wd.ElementalDPS)) end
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
  local calc, base = build.calcsTab:GetMiscCalculator()
  local itemsTab = build.itemsTab
  local huecos = {}
  for _, nombre in ipairs(peticion.huecos or huecosValidos(item)) do
    local actual = itemsTab.items[itemsTab.slots[nombre] and itemsTab.slots[nombre].selItemId or 0]
    local nuevo = peticion.craft and itemCraft(peticion.craft, actual) or peticion.oferta and itemOferta(peticion.texto, nombre) or item
    local despues = calc({ repSlotName = nombre, repItem = nuevo })
    local mods_act, n_imp = nil, nil
    if actual then mods_act, n_imp = lineasItem(actual) end
    huecos[#huecos + 1] = {
      hueco = nombre,
      actual = actual and actual.name or nil,
      mods = mods_act,
      nImplicitos = n_imp,
      propiedades = actual and propiedadesItem(actual) or nil,
      despues = copiarStats(despues),
    }
  end
  -- Huecos vacíos en la build (p. ej. un tercer anillo sin desbloquear) solo si no hay otro ocupado.
  local ocupados = {}
  for _, h in ipairs(huecos) do if h.actual then ocupados[#ocupados + 1] = h end end
  if #ocupados > 0 then huecos = ocupados end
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
  "Weapon 1", "Weapon 2", "Helmet", "Body Armour", "Gloves", "Boots", "Amulet", "Ring 1", "Ring 2", "Ring 3", "Belt",
}

local function piezaDe(hueco)
  local slot = build.itemsTab.slots[hueco]
  return slot, slot and build.itemsTab.items[slot.selItemId or 0]
end

local function huecosMejora()
  local lista = {}
  for _, hueco in ipairs(HUECOS_MEJORA) do
    local slot, actual = piezaDe(hueco)
    if slot and (actual or not (hueco:find("^Weapon") or hueco == "Ring 3")) then
      lista[#lista + 1] = { hueco = hueco, actual = actual and actual.name or nil }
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

  local ok, resultado = pcall(function()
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
  if not ok then
    error(tr("esta versión de PoB2 no ha podido calcular qué mods te mejoran: ", "this PoB2 version couldn't work out which mods improve you: ") .. tostring(resultado), 0)
  end
  if not resultado then error(tr("PoB2 no sabe buscar mejoras para ese hueco", "PoB2 can't search upgrades for that slot"), 0) end
  resultado.hueco = peticion.hueco
  resultado.build = infoBuild()
  return resultado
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
    error(tr("orden desconocida: ", "unknown command: ") .. tostring(peticion.cmd))
  end)
  if ok then responder(resultado) else responder({ error = tostring(resultado) }) end
end
