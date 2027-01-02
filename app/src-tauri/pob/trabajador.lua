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
local buildCargada -- { ruta, mtime, ajustes } de la build cargada, para no recargarla en cada item
local deLaBuild -- lo que traía la build antes de aplicar los ajustes de la app (ver aplicarAjustes)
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

local aplicarAjustes -- más abajo: necesita copiarStats

local function cargar(ruta, mtime, ajustes)
  if buildCargada and buildCargada.ruta == ruta and buildCargada.mtime == mtime and buildCargada.ajustes == ajustes then return end
  buildCargada = nil
  local xml = leerArchivo(ruta)
  comprobarArboles(xml)
  if GlobalCache and GlobalCache.cachedData and wipeGlobalCache then wipeGlobalCache() end
  local nombre = ruta:match("([^/\\]+)%.xml$") or "build"
  __mainObject__.main:SetMode("BUILD", false, nombre, xml)
  runCallback("OnFrame")
  build = __mainObject__.main.modes["BUILD"]
  if not (build and build.calcsTab) then error(tr("PoB2 no pudo cargar la build", "PoB2 couldn't load the build")) end
  aplicarAjustes(ajustes and json.decode(ajustes) or {})
  buildCargada = { ruta = ruta, mtime = mtime, ajustes = ajustes }
  ofertas = {}
  contextos = {}
end

local STATS = {
  "FullDPS", "CombinedDPS", "TotalDPS", "Life", "EnergyShield", "Mana", "Spirit", "Armour", "Evasion",
  "FireResist", "ColdResist", "LightningResist", "ChaosResist", "TotalEHP", "EffectiveMovementSpeedMod",
  "Str", "Dex", "Int",
  "FireResistMax", "ColdResistMax", "LightningResistMax", "ChaosResistMax",
}

local STATS_PERSONAJE = {
  "FullDPS", "CombinedDPS", "TotalDPS", "HitDPS", "ReservationDPS", "TotalDotDPS", "AverageDamage", "AverageHit",
  "Speed", "HitChance", "CritChance", "CritMultiplier",
  "IgniteDPS", "BleedDPS", "PoisonDPS",
  "ManaCost", "LifeCost", "SpiritCost",
  "TotalEHP", "Life", "LifeUnreserved", "LifeReservedPercent", "LifeRegenRecovery", "LifeLeechGainRate", "Spec:LifeInc",
  "EnergyShield", "EnergyShieldRegenRecovery", "EnergyShieldRecharge", "Spec:EnergyShieldInc",
  "Mana", "ManaUnreserved", "ManaReservedPercent", "ManaRegenRecovery",
  "Spirit", "SpiritUnreserved", "SpiritReserved", "SpiritReservedPercent",
  "Armour", "PhysicalDamageReduction", "Spec:ArmourInc",
  "Evasion", "EvadeChance", "MeleeEvadeChance", "Spec:EvasionInc",
  "BlockChance", "SpellBlockChance",
  "EffectiveMovementSpeedMod", "PresenceRadiusMetres",
  "FireResist", "FireResistOverCap", "FireResistMax",
  "ColdResist", "ColdResistOverCap", "ColdResistMax",
  "LightningResist", "LightningResistOverCap", "LightningResistMax",
  "ChaosResist", "ChaosResistOverCap", "ChaosResistMax",
  "Str", "Dex", "Int", "ReqStr", "ReqDex", "ReqInt",
  "PowerChargesMax", "FrenzyChargesMax", "EnduranceChargesMax",
  "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken", "LightningMaximumHitTaken", "ChaosMaximumHitTaken",
}

local function copiarStats(salidaCalc, sinDps, lista)
  local t = {}
  for _, k in ipairs(lista or STATS) do
    if type(salidaCalc[k]) == "number" and not (sinDps and k:find("DPS$")) then t[k] = salidaCalc[k] end
  end
  return t
end

-- «Cómo se calcula»: lo que en PoB2 se elige en su ventana (habilidad principal y pestaña Config). La app lo guarda por
-- build y llega con cada petición; el archivo de la build no se toca. Solo se admiten estas opciones de Config.
local CONFIG = {
  "enemyIsBoss", "multiplierRage", "multiplierNearbyEnemies",
  "usePowerCharges", "useFrenzyCharges", "useEnduranceCharges",
  "conditionMoving", "conditionFullLife", "conditionLowLife", "conditionLowMana", "conditionFullEnergyShield",
  "conditionHitRecently", "conditionCritRecently", "conditionKilledRecently", "conditionBeenHitRecently", "conditionBlockedRecently",
  "conditionEnemyFullLife", "conditionEnemyLowLife", "conditionEnemyArmourBroken", "conditionEnemyCursed",
  "conditionEnemyStunned", "conditionEnemyHeavyStunned", "conditionEnemyBleeding", "conditionEnemyPoisoned",
  "conditionEnemyIgnited", "conditionEnemyChilled", "conditionEnemyFrozen", "conditionEnemyShocked", "conditionEnemyElectrocuted",
  "conditionEnemyMaimed", "conditionEnemyBlinded", "conditionEnemyIntimidated",
}
local opcionesConfig -- var -> su definición en PoB2 (las que esta versión tenga)

local function definicion(var)
  if not opcionesConfig then
    opcionesConfig = {}
    for _, o in ipairs(require("Modules.ConfigOptions")) do if o.var then opcionesConfig[o.var] = o end end
  end
  return opcionesConfig[var]
end

local function valorConfig(var)
  local tab, tipo = build.configTab, definicion(var).type
  local v = tab.configSets[tab.activeConfigSetId].input[var]
  if v == nil then
    local defecto = tab.defaultState[var]
    if tipo == "check" then return defecto == true elseif tipo == "list" then return defecto else return 0 end
  end
  return v
end

local function valorValido(def, v)
  if def.type == "check" then return type(v) == "boolean" end
  if def.type == "list" then
    for _, o in ipairs(def.list) do if o.val == v then return true end end
    return false
  end
  return type(v) == "number" and v >= 0 and v <= 999 and v == math.floor(v)
end

-- Habilidades activas de la build. La clave es la habilidad y qué copia es: los índices cambian al actualizar la build.
local function habilidades()
  local lista, veces = {}, {}
  for i, g in ipairs(build.skillsTab.socketGroupList) do
    if g.enabled then
      for j, s in ipairs(g.displaySkillList or {}) do
        local efecto = s.activeEffect and s.activeEffect.grantedEffect
        if efecto then
          local id = efecto.id or efecto.name
          veces[id] = (veces[id] or 0) + 1
          lista[#lista + 1] = { grupo = i, activa = j, clave = id .. "#" .. veces[id], nombre = efecto.name }
        end
      end
    end
  end
  return lista
end

local function habilidadPuesta(lista)
  local g = build.skillsTab.socketGroupList[build.mainSocketGroup]
  for _, h in ipairs(lista) do
    if h.grupo == build.mainSocketGroup and h.activa == (g.mainActiveSkill or 1) then return h end
  end
end

local function recalcular()
  build.configTab:BuildModList()
  build.buildFlag = true
  runCallback("OnFrame")
end

aplicarAjustes = function(ajustes)
  local cambia = false
  -- Loadout activo: ItemSet, SkillSet y TreeSpec de PoB2.
  if type(ajustes.itemSet) == "number" and build.itemsTab and build.itemsTab.itemSets and build.itemsTab.itemSets[ajustes.itemSet] then
    if build.itemsTab.activeItemSetId ~= ajustes.itemSet then
      pcall(function() build.itemsTab:SetActiveItemSet(ajustes.itemSet) end)
      cambia = true
    end
  end
  if type(ajustes.skillSet) == "number" and build.skillsTab and build.skillsTab.skillSets and build.skillsTab.skillSets[ajustes.skillSet] then
    if build.skillsTab.activeSkillSetId ~= ajustes.skillSet then
      pcall(function() build.skillsTab:SetActiveSkillSet(ajustes.skillSet) end)
      cambia = true
    end
  end
  if type(ajustes.treeSpec) == "number" and build.treeTab and build.treeTab.specList and build.treeTab.specList[ajustes.treeSpec] then
    if build.treeTab.activeSpec ~= ajustes.treeSpec then
      pcall(function() build.treeTab:SetActiveSpec(ajustes.treeSpec) end)
      cambia = true
    end
  end
  -- Piezas equipadas temporalmente desde el inventario propio o el carrito.
  if type(ajustes.itemsOverride) == "table" and build.itemsTab then
    for hueco, texto in pairs(ajustes.itemsOverride) do
      if type(texto) == "string" and texto ~= "" then
        local slot = build.itemsTab.slots and build.itemsTab.slots[hueco]
        if slot then
          local okItem, item = pcall(function() return new("Item", texto) end)
          -- Una prueba antigua puede traer una pieza que no encaja (una joya en Botas): no se equipa.
          if okItem and item and item.base and build.itemsTab:IsItemValidForSlot(item, hueco) then
            pcall(function()
              build.itemsTab:AddItem(item, true)
              slot:SetSelItemId(item.id)
            end)
            cambia = true
          end
        end
      end
    end
  end
  if cambia then recalcular() end

  local puesta = habilidadPuesta(habilidades())
  local salidaCalc = build.calcsTab.mainOutput or {}
  deLaBuild = { habilidad = puesta and puesta.clave, nombre = puesta and puesta.nombre, stats = copiarStats(salidaCalc), config = {} }
  deLaBuild.fullDps = (salidaCalc.FullDPS or 0) > 0 or nil
  local input = build.configTab.configSets[build.configTab.activeConfigSetId].input
  cambia = false
  for _, var in ipairs(CONFIG) do
    local def = definicion(var)
    if def then
      deLaBuild.config[var] = valorConfig(var)
      local v = ajustes.config and ajustes.config[var]
      if v ~= nil and valorValido(def, v) and v ~= deLaBuild.config[var] then
        input[var] = v
        cambia = true
      end
    end
  end
  if ajustes.habilidad then
    local elegida
    for _, h in ipairs(habilidades()) do if h.clave == ajustes.habilidad then elegida = h end end
    deLaBuild.perdida = not elegida or nil
    if elegida then
      build.mainSocketGroup = elegida.grupo
      build.skillsTab.socketGroupList[elegida.grupo].mainActiveSkill = elegida.activa
      -- Con el Full DPS de PoB2 mandaría su suma y no la habilidad elegida.
      for _, g in ipairs(build.skillsTab.socketGroupList) do g.includeInFullDPS = false end
      cambia = true
    end
  end
  if type(ajustes.parte) == "number" and ajustes.parte >= 1 then
    local g = build.skillsTab.socketGroupList[build.mainSocketGroup]
    local activa = g and g.displaySkillList and g.displaySkillList[g.mainActiveSkill or 1]
    local ae = activa and activa.activeEffect
    if ae and ae.grantedEffect and type(ae.grantedEffect.parts) == "table" and ae.grantedEffect.parts[ajustes.parte] and ae.srcInstance then
      ae.srcInstance.skillPart = ajustes.parte
      cambia = true
    end
  end
  if cambia then recalcular() end
end

-- Lo que enseña Ajustes › Builds › Cómo se calcula.
local function opcionesCalculo()
  local lista = habilidades()
  local puesta = habilidadPuesta(lista)
  local grupos = build.skillsTab.socketGroupList
  local antes = build.mainSocketGroup
  local vistas = {}
  for _, h in ipairs(lista) do
    local g = grupos[h.grupo]
    local activaAntes = g.mainActiveSkill
    build.mainSocketGroup, g.mainActiveSkill = h.grupo, h.activa
    local ok, stats = pcall(function() return select(2, build.calcsTab.calcs.getMiscCalculator(build)) end)
    g.mainActiveSkill = activaAntes
    stats = ok and stats or {}
    local dps = (stats.CombinedDPS or 0) > 0 and stats.CombinedDPS or stats.TotalDPS or 0 -- como `dpsDe` en mejora.ts
    if dps > 0 or puesta and h.clave == puesta.clave then vistas[#vistas + 1] = { clave = h.clave, nombre = h.nombre, dps = dps } end
  end
  build.mainSocketGroup = antes
  recalcular() -- las pruebas cambian el entorno del que salen las opciones que vienen al caso

  local tab = build.configTab
  local config, conocidas = {}, {}
  for _, var in ipairs(CONFIG) do
    conocidas[var] = true
    if definicion(var) then
      local control = tab.varControls[var]
      local ok, visible = pcall(function() return control:IsShown() end)
      config[#config + 1] = { var = var, valor = valorConfig(var), original = deLaBuild.config[var], visible = not ok or visible and true or false }
    end
  end
  -- Lo demás que la build trae puesto en Config, con el texto de PoB2.
  local otras = {}
  local juego = tab.configSets[tab.activeConfigSetId]
  for var, v in pairs(juego.input) do
    local def = not conocidas[var] and definicion(var)
    if def and def.label and v and v ~= 0 and v ~= "" and v ~= tab.defaultState[var] then
      local texto = def.label:gsub("%^x%x%x%x%x%x%x", ""):gsub("%^%d", ""):gsub("[:?]%s*$", "")
      otras[#otras + 1] = v == true and texto or texto .. ": " .. tostring(v)
    end
  end
  table.sort(otras)
  return {
    habilidades = vistas, habilidad = puesta and puesta.clave, config = config, otras = otras,
    original = { habilidad = deLaBuild.habilidad, nombre = deLaBuild.nombre, fullDps = deLaBuild.fullDps, stats = deLaBuild.stats },
    perdida = deLaBuild.perdida, stats = copiarStats(build.calcsTab.mainOutput),
  }
end

local function infoBuild()
  local spec = build.spec
  local puesta = habilidadPuesta(habilidades())
  return {
    habilidad = puesta and puesta.nombre,
    enemigo = definicion("enemyIsBoss") and valorConfig("enemyIsBoss"),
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

-- m.line puede llevar el rango del mod («+(7-10)%», con la tirada en m.range) y, con catalizadores, el valor base:
-- se da el valor que muestra el juego.
local function textoMod(m)
  if m.line:find("%(%-?[%d%.]+%-%-?[%d%.]+%)") or (m.valueScalar and m.valueScalar ~= 1) then
    local ok, subida = pcall(itemLib.applyRange, m.line, m.range or 1, m.valueScalar or 1, m.corruptedRange)
    if ok and type(subida) == "string" then return subida end
  end
  return m.line
end

-- Texto de los mods del item equipado (implícitos, runas, explícitos) para compararlos con el analizado.
local function lineasItem(item)
  local lineas, tipos = {}, {} -- el tipo de cada línea es para su color
  local n_imp = 0
  if not item then return lineas, 0, tipos end
  for idx, campo in ipairs({ "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" }) do
    for _, m in ipairs(item[campo] or {}) do
      if type(m) == "table" and type(m.line) == "string" then
        lineas[#lineas + 1] = textoMod(m)
        tipos[#lineas] = ({ "enchant", "rune", "implicit" })[idx]
          or m.mutated and "mutated" or m.fractured and "fractured" or m.desecrated and "desecrated" or m.crafted and "crafted" or "explicit"
        if idx <= 3 then n_imp = n_imp + 1 end
      end
    end
  end
  return lineas, n_imp, tipos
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
  for linea in (base.implicit or ""):gmatch("[^\n]+") do
    -- Las líneas «{variant:N}» son alternativas: solo entra la que se haya elegido en Craft.
    local sinEtiquetas = linea:gsub("%b{}", "")
    if not linea:find("{variant:", 1, true) or sinEtiquetas == craft.variante then
      implicitos[#implicitos + 1] = "{range:0.5}" .. sinEtiquetas
    end
  end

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

-- Metadatos de cada mod de un item (Prefijo/Sufijo, Tier, texto con rangos) sacados de `item.raw` y `explicitModLines`.
local function detallesModsItem(item, nMods)
  if not item or nMods <= 0 then return nil end
  local porTexto = {}
  if type(item.raw) == "string" then
    local afijo, tier
    for linea in item.raw:gmatch("[^\r\n]+") do
      local cab = linea:match("^%{%s*(.-)%s*%}$")
      if cab then
        if cab:find("Prefix", 1, true) then afijo = "P"
        elseif cab:find("Suffix", 1, true) then afijo = "S"
        elseif cab:find("Implicit", 1, true) then afijo = "I"
        else afijo = nil end
        tier = tonumber(cab:match("Tier:%s*(%d+)"))
      elseif afijo or tier then
        local limpia = linea:gsub("%b{}", ""):gsub("%(%d+%.?%d*%-%d+%.?%d*%)", ""):gsub("^%s+", ""):gsub("%s+$", "")
        local rango = linea:find("%(%d+%.?%d*%-%d+%.?%d*%)") and linea:gsub("%b{}", ""):gsub("^%s+", ""):gsub("%s+$", "") or nil
        if limpia ~= "" then porTexto[limpia] = { afijo = afijo, tier = tier, rango = rango } end
      end
    end
  end
  local detalles, alguno = {}, false
  local idx = 0
  for iCampo, campo in ipairs({ "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" }) do
    for _, m in ipairs(item[campo] or {}) do
      if type(m) == "table" and type(m.line) == "string" then
        idx = idx + 1
        local t = textoMod(m)
        local limpia = t:gsub("%(%d+%.?%d*%-%d+%.?%d*%)", ""):gsub("^%s+", ""):gsub("%s+$", "")
        local meta = porTexto[limpia]
        local d = {}
        if iCampo == 1 then d.afijo = "E"
        elseif iCampo == 2 then d.afijo = "R"
        elseif iCampo == 3 then d.afijo = "I"
        elseif meta and meta.afijo then d.afijo = meta.afijo end
        if meta and meta.tier then d.tier = meta.tier end
        if m.line:find("%(%d+%.?%d*%-%d+%.?%d*%)") then d.rango = m.line
        elseif meta and meta.rango then d.rango = meta.rango end
        if d.afijo or d.tier or d.rango then
          detalles[idx] = d
          alguno = true
        else
          detalles[idx] = false
        end
      end
    end
  end
  return alguno and detalles or nil
end

local function datosPieza(actual)
  if not actual then return nil end
  local mods, nImplicitos, tipos = lineasItem(actual)
  return {
    rareza = actual.rarity, nombre = actual.title or actual.name, base = actual.baseName, tipo = actual.type, nivel = actual.itemLevel,
    corrupto = actual.corrupted and true or nil, mods = mods, nImplicitos = nImplicitos, tipos = tipos,
    detallesMods = detallesModsItem(actual, #mods),
    propiedades = propiedadesItem(actual),
  }
end

local function huecosMejora()
  local lista = {}
  local sets = numeroSets()
  for _, hueco in ipairs(HUECOS_MEJORA) do
    local slot, actual = piezaDe(hueco)
    if slot and (slot.weaponSet or 1) <= sets and (actual or not (hueco:find("^Weapon") or hueco == "Ring 3")) then
      lista[#lista + 1] = { hueco = hueco, actual = actual and actual.name or nil, pieza = datosPieza(actual) }
    end
  end
  -- Huecos de joyas asignados en el árbol (ocupados y vacíos), en el orden de PoB2.
  -- En modo sin interfaz `ItemsTab:Draw()` no corre, así que `UpdateSockets()` nunca marca `slot.inactive`.
  if build.itemsTab.UpdateSockets then build.itemsTab:UpdateSockets() end
  local alloc = build.spec and build.spec.allocNodes or {}
  local activos = {}
  for nodeId in pairs(build.itemsTab.sockets or {}) do
    if alloc[nodeId] then activos[#activos + 1] = nodeId end
  end
  table.sort(activos)
  for i, nodeId in ipairs(activos) do
    local hueco = "Jewel " .. tostring(nodeId)
    local slot, actual = piezaDe(hueco)
    if slot then
      lista[#lista + 1] = { hueco = hueco, indice = i, actual = actual and actual.name or nil, pieza = datosPieza(actual) }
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
    local tipoJoya = actual and actual.baseName and actual.baseName:find("^Time%-Lost") and "Radius" or "Base"
    gen:StartQuery(slot, { statWeights = prioridad, includeCorrupted = false, includeRunes = false, jewelType = tipoJoya })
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
  local conInicio, opcionDe
  for _, id in ipairs(nodo.linkedId or {}) do
    local otro = build.spec.tree.nodes[id]
    if otro and (otro.type == "ClassStart" or otro.type == "AscendClassStart") then conInicio = true end
    -- Una opción de un nodo de elección múltiple cuelga de él.
    if nodo.isMultipleChoiceOption and otro and otro.isMultipleChoice then opcionDe = otro.stringId end
  end
  return {
    id = nodo.stringId, nombre = nodo.dn or nodo.name, tipo = tipo, set = set or 0, stats = nodo.sd and table.concat(nodo.sd, "\n") or nil,
    grande = (nodo.type == "Notable" or nodo.type == "Keystone" or nodo.type == "Socket") or nil,
    icono = nodo.icon, conInicio = conInicio, opcionDe = opcionDe,
    soloSet = nodo.isOnlyWeaponSet or nil,
  }
end

-- Las recompensas de la campaña (Uhtred's Boon, Gemrot Skull…) están en el árbol, pero no se eligen: no se comparan.
local function esRecompensa(nodo)
  return nodo.icon and nodo.icon:lower():find("bonusicons", 1, true) ~= nil
end

-- Para dibujar el árbol como en el juego (principal/arbol-guia.ts). Los nodos van seguidos, de 7 en 7: x, y, radio del
-- icono, radio del marco, icono, marco y marco cogido, estos tres como posición en `nombres` (0 si no hay). Las líneas,
-- también de 7 en 7: x1, y1, x2, y2, 1 si es un arco, y el centro del arco. La ascendencia (`ascend`) va en el centro,
-- como en el juego, y no en el borde donde la pone PoB2; las demás no salen.
-- Apunta en `usadas[id]` el nodo que le toca a cada pasiva de la build y de la guía.
local function dibujoArbol(usadas, clase, ascend)
  local tree = build.spec.tree
  local nombres, indices = {}, {}
  local function indice(nombre)
    if type(nombre) ~= "string" then return 0 end
    if not indices[nombre] then
      nombres[#nombres + 1] = nombre
      indices[nombre] = #nombres
    end
    return indices[nombre]
  end
  local function entero(v) return math.floor(v + 0.5) end
  local function meter(lista, ...)
    for _, v in ipairs({ ... }) do lista[#lista + 1] = v end
  end
  local fondoAscend = ascend and ascend.background
  local function vale(n)
    if not (n and n.x and n.group and n.stringId) or n.type == "OnlyImage" or n.type == "Mastery" or n.type == "ClassStart" or esRecompensa(n) then return false end
    -- Hay nodos sueltos, sin conexión con nada, que el juego tampoco enseña.
    if not n.ascendancyName then return #(n.linkedId or {}) > 0 or usadas[n.stringId] ~= nil end
    local suya = tree.ascendNameMap[n.ascendancyName]
    return fondoAscend ~= nil and suya ~= nil and suya.ascendClass == ascend
  end
  local function lugar(n)
    if n.ascendancyName then return n.x - fondoAscend.x, n.y - fondoAscend.y end
    return n.x, n.y
  end

  local lista, lineas, aristas, total = {}, {}, {}, 0
  -- Nombre y efectos de cada nodo: `texto` dice cuál de `textos` le toca, que muchos se repiten.
  local textos, texto, indiceTexto, tipos = {}, {}, {}, {}
  local function tipoCabeceraNodo(n)
    local esOraculo = n.onlyAllocateByOracle == true or (type(n.icon) == "string" and n.icon:lower():find("oracle", 1, true) ~= nil)
    if n.ascendancyName then return "ascendancy" end
    if n.type == "Keystone" then return esOraculo and "oraclekeystone" or "keystone" end
    if n.type == "Notable" then return esOraculo and "oraclenotable" or "notable" end
    if n.type == "Socket" then return "jewel" end
    return esOraculo and "oraclenormal" or "normal"
  end
  for _, n in pairs(tree.nodes) do
    if vale(n) then
      local x, y = lugar(n)
      if n.type ~= "AscendClassStart" then
        local medida = n.targetSize or {}
        local marco = n.nodeOverlay or tree.nodeOverlay[n.type] or {}
        local rIcono = medida.width or 37
        meter(lista, entero(x), entero(y), rIcono, medida.overlay and medida.overlay.width or rIcono, indice(n.icon), indice(marco.unalloc), indice(marco.alloc))
        if usadas[n.stringId] then usadas[n.stringId].nodo = total end
        local t = (n.dn or n.name or "") .. (n.sd and #n.sd > 0 and "\n" .. table.concat(n.sd, "\n") or "")
        if not indiceTexto[t] then
          textos[#textos + 1] = t
          indiceTexto[t] = #textos
        end
        texto[#texto + 1] = indiceTexto[t]
        tipos[#tipos + 1] = tipoCabeceraNodo(n)
        total = total + 1
      end
      for _, c in ipairs(n.connections or {}) do
        local otro = tree.nodes[c.id]
        if otro ~= n and vale(otro) and otro.ascendancyName == n.ascendancyName then
          local x2, y2 = lugar(otro)
          local arco, cx, cy = 0, 0, 0
          local r = c.orbit ~= 0 and tree.orbitRadii[math.abs(c.orbit) + 1]
          local dx, dy = x2 - x, y2 - y
          local d = math.sqrt(dx * dx + dy * dy)
          if r and d > 0 and d < r * 2 then
            local perp = math.sqrt(r * r - d * d / 4) * (c.orbit > 0 and 1 or -1)
            arco, cx, cy = 1, x + dx / 2 + perp * dy / d, y + dy / 2 - perp * dx / d
          elseif c.orbit == 0 and n.g == otro.g and n.o == otro.o and n.o > 0 then
            arco, cx, cy = 1, n.group.x + x - n.x, n.group.y + y - n.y
          end
          if usadas[n.stringId] and usadas[otro.stringId] then aristas[#aristas + 1] = { n.stringId, otro.stringId, #lineas / 7 } end
          meter(lineas, entero(x), entero(y), entero(x2), entero(y2), arco, entero(cx), entero(cy))
        end
      end
    end
  end

  local radios = {}
  pcall(function()
    local spec = build.spec
    local mult = (data.gameConstants and data.gameConstants["PassiveTreeJewelDistanceMultiplier"]) or 1
    for nodeId, itemId in pairs(spec.jewels or {}) do
      if itemId and itemId > 0 and spec.allocNodes[nodeId] then
        local jewel = build.itemsTab.items[itemId]
        local nodo = tree.nodes[nodeId]
        if jewel and nodo and jewel.jewelRadiusIndex then
          local radIdx = spec.GetJewelRadiusIndex and spec:GetJewelRadiusIndex(jewel) or jewel.jewelRadiusIndex
          local radData = build.data and build.data.jewelRadius and build.data.jewelRadius[radIdx]
          if radData and radData.outer then
            local outer = entero(radData.outer * mult)
            local inner = radData.inner and radData.inner > 0 and entero(radData.inner * mult * 1.06) or 0
            if jewel.title == "From Nothing" and jewel.jewelData and jewel.jewelData.fromNothingKeystones then
              for ksName in pairs(jewel.jewelData.fromNothingKeystones) do
                local ks = tree.keystoneMap and tree.keystoneMap[ksName]
                if ks and ks.x and ks.y then
                  radios[#radios + 1] = { x = entero(ks.x), y = entero(ks.y), outer = outer, inner = 150, nombre = jewel.title }
                end
              end
            elseif nodo.x and nodo.y then
              local nx, ny = lugar(nodo)
              radios[#radios + 1] = { x = entero(nx), y = entero(ny), outer = outer, inner = inner, nombre = jewel.title or jewel.name or jewel.baseName }
            end
          end
        end
      end
    end
  end)

  local fondo
  local inicio = clase and clase.startNodeId and tree.nodes[clase.startNodeId]
  if clase and clase.background then
    local b = clase.background
    fondo = {
      imagen = (fondoAscend or b).image, radio = b.width, anillo = b.bg and b.bg.width or nil,
      angulo = inicio and inicio.x and math.pi / 2 + math.atan2(inicio.y - b.y, inicio.x - b.x) or nil,
    }
  end
  return {
    nombres = nombres, nodos = lista, lineas = lineas, aristas = aristas, fondo = fondo,
    textos = textos, texto = texto, tipos = tipos, radios = #radios > 0 and radios or nil,
  }
end

-- Una gema que la build no tiene, al nivel más alto que puede usar el personaje y sin calidad.
local function gemaNueva(gema)
  local nivel = 1
  for n, datos in pairs(gema.grantedEffect.levels) do
    if n > nivel and n <= (gema.naturalMaxLevel or 20) and (datos.levelRequirement or 0) <= build.characterLevel then nivel = n end
  end
  return {
    level = nivel, quality = 0, count = 1, enabled = true, enableGlobal1 = true, enableGlobal2 = true, corruptLevel = 0,
    nameSpec = gema.name, gemId = gema.id, skillId = gema.grantedEffectId, gemData = gema,
  }
end

-- Ficha de una gema, redactada por PoB2: sus líneas con los códigos de color de PoB («^7», «^x8888FF»); «» es un separador.
-- `instancia` es la gema de la build; sin ella, al nivel más alto que puede usar el personaje. nil si PoB2 no la da.
local function fichaGema(gema, instancia)
  instancia = instancia or gemaNueva(gema)
  local lineas = {}
  local tooltip = {
    AddLine = function(_, _, texto)
      texto = tostring(texto)
      local color = texto:match("^%s*(%^x%x%x%x%x%x%x)") or ""
      for l in (texto .. "\n"):gmatch("(.-)\n") do
        -- A los supports les pone un «Cast Time: Instant» que el juego no enseña.
        if l ~= "" and not (gema.grantedEffect.support and l:find("Cast Time:", 1, true)) then lineas[#lineas + 1] = l:find("^%s*%^") and l or color .. l end
      end
    end,
    AddSeparator = function() if #lineas > 0 and lineas[#lineas] ~= "" then lineas[#lineas + 1] = "" end end,
  }
  local principal = __mainObject__.main
  local avisos = principal.notSupportedModTooltips
  principal.notSupportedModTooltips = false
  local ok, err = pcall(function() LoadModule("Classes/GemTooltip").AddGemTooltip(tooltip, build, instancia) end)
  principal.notSupportedModTooltips = avisos
  if not ok then
    print("sin ficha de " .. tostring(gema.name) .. ": " .. tostring(err))
    return nil
  end
  -- En rojo van los efectos que PoB2 no calcula: aquí son texto como los demás.
  for i, l in ipairs(lineas) do
    if l:sub(1, #colorCodes.UNSUPPORTED) == colorCodes.UNSUPPORTED then lineas[i] = colorCodes.MAGIC .. l:sub(#colorCodes.UNSUPPORTED + 1) end
  end
  return lineas
end

-- Fichas de gemas por nombre, al nivel 20 y sin calidad: las habilidades que puede dar una base.
local function fichasPorNombre(nombres)
  if not build then
    -- La ficha la redacta PoB2 con una build delante: vale una vacía, y la siguiente petición carga la suya.
    __mainObject__.main:SetMode("BUILD", false, "ficha")
    runCallback("OnFrame")
    build = __mainObject__.main.modes["BUILD"]
    buildCargada = nil
  end
  local porNombre = {}
  for _, gema in pairs(data.gems) do porNombre[gema.name] = gema end
  local fichas, colores = {}, {}
  for _, nombre in ipairs(nombres or {}) do
    local gema = porNombre[nombre]
    if gema and gema.grantedEffect then
      local instancia = gemaNueva(gema)
      instancia.level = gema.naturalMaxLevel or 20
      fichas[nombre] = fichaGema(gema, instancia)
      colores[nombre] = gema.grantedEffect.color
    end
  end
  return { fichas = fichas, colores = colores }
end

-- Lo que lleva la ficha de un item: propiedades, requisitos y mods, con cuántos no son explícitos.
local function fichaItem(item, mods, nImp, tipos)
  local req = item.requirements or {}
  local requisitos = {}
  if (req.level or 0) > 1 then requisitos[1] = "Level " .. req.level end
  for _, a in ipairs({ "str", "dex", "int" }) do
    local n = req[a .. "Mod"] or req[a] or 0
    if n > 0 then requisitos[#requisitos + 1] = math.floor(n) .. " " .. a:sub(1, 1):upper() .. a:sub(2) end
  end
  return {
    nombre = item.title or item.name, base = item.baseName, rareza = item.rarity, mods = mods, implicitos = nImp, tipos = tipos,
    detallesMods = detallesModsItem(item, #(mods or {})),
    propiedades = propiedadesItem(item), requisitos = #requisitos > 0 and table.concat(requisitos, ", ") or nil, corrupto = item.corrupted or nil,
  }
end

-- Un único por su nombre, con tiradas medias. nil si PoB2 no lo conoce.
local function itemUnico(nombre)
  for _, lista in pairs(data.uniques) do
    for _, raw in pairs(lista) do
      if type(raw) == "string" and raw:match("^%s*([^\r\n]+)") == nombre then
        local ok, item = pcall(function() return new("Item"):Item(raw, "UNIQUE", true) end)
        if ok and item.base then return item end
      end
    end
  end
end

-- Su ficha lleva el rango de cada mod en vez de una tirada.
local function fichaUnico(nombre)
  local ok, ficha = pcall(function()
    local item = itemUnico(nombre)
    if not item then return nil end
    local mods, nImp = {}, 0
    for i, campo in ipairs({ "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" }) do
      for _, m in ipairs(item[campo] or {}) do
        if m.line and m.line ~= "" and item:CheckModLineVariant(m) then
          mods[#mods + 1] = m.line
          if i <= 3 then nImp = nImp + 1 end
        end
      end
    end
    item.quality = 0 -- PoB2 le pone la suya por defecto
    item:BuildModList()
    return fichaItem(item, mods, nImp)
  end)
  return ok and ficha or nil
end

local function datosGema(gema)
  return { id = gema.gameId, nombre = gema.name, familia = gema.gemFamily, grado = gema.Tier }
end

-- La habilidad de la que es el DPS de la build.
local function nombrePrincipal()
  local g = build.skillsTab.socketGroupList[build.mainSocketGroup]
  local activa = g and g.displaySkillList and g.displaySkillList[g.mainActiveSkill or 1]
  local efecto = activa and activa.activeEffect and activa.activeEffect.grantedEffect
  return efecto and efecto.name or nil
end

-- La gema de una habilidad otorgada sin gemData: por su efecto o, si no, por su nombre.
local function gemaDeEfecto(g)
  local efecto = g.grantedEffect
  local porEfecto = efecto and data.gemForSkill and data.gemForSkill[efecto]
  if porEfecto and data.gems[porEfecto] and data.gems[porEfecto].gameId then return data.gems[porEfecto] end
  local id = g.skillId or efecto and efecto.id
  local porNombre
  for _, gema in pairs(data.gems) do
    if gema.gameId then
      if id and gema.grantedEffectId == id then return gema end
      if efecto and gema.name == efecto.name then porNombre = gema end
    end
  end
  return porNombre
end

-- Las activas de un grupo, cada una con los supports del grupo. Las que da el equipo o la ascendencia (grupo.source)
-- van marcadas con deEquipo. `ver` recibe cada gema que sale, con su instancia.
local function skillsDeGrupo(grupo, ver)
  local activas, soportes = {}, {}
  if not grupo.enabled then return activas end
  for _, g in ipairs(grupo.gemList) do
    if g.enabled ~= false then
      local gema, instancia = g.gemData, g
      if not gema and grupo.source then
        gema = gemaDeEfecto(g)
        if gema then
          instancia = gemaNueva(gema)
          instancia.level = g.level or instancia.level
        end
      end
      if gema and gema.gameId then
        local destino = gema.grantedEffect and gema.grantedEffect.support and soportes or activas
        destino[#destino + 1] = datosGema(gema)
        ver(gema, instancia)
      end
    end
  end
  for _, a in ipairs(activas) do
    a.soportes = soportes
    a.deEquipo = grupo.source ~= nil or nil
  end
  return activas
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
  local gemas = {} -- las que salen, por nombre: { gema, instancia de la build si la lleva }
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
    gemas[gema.name] = gemas[gema.name] or { gema = gema }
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
    if original and original.stringId and not esRecompensa(original) and original.type ~= "ClassStart" and original.type ~= "AscendClassStart" then
      mias[#mias + 1] = datosPasiva(original, nodo.allocMode)
    end
  end
  for i, grupo in ipairs(build.skillsTab.socketGroupList) do
    local activas = skillsDeGrupo(grupo, function(gema, g)
      if not (gemas[gema.name] and gemas[gema.name].mia) then gemas[gema.name] = { gema = gema, mia = g } end
    end)
    for _, a in ipairs(activas) do
      a.grupo = i
      misSkills[#misSkills + 1] = a
    end
  end
  for _, slot in ipairs(build.itemsTab.orderedSlots) do
    local _, item = piezaDe(slot.slotName)
    if item and not slot.nodeId and not slot.parentSlot then
      local ficha = fichaItem(item, lineasItem(item))
      ficha.hueco = slot.slotName
      miEquipo[#miEquipo + 1] = ficha
    end
  end
  local usadas = {}
  for _, lista in ipairs({ pasivas, mias }) do
    for _, p in ipairs(lista) do usadas[p.id] = usadas[p.id] or {} end
  end
  local ascendencia = type(guia.ascendancy) == "string" and build.spec.tree.internalAscendNameMap and build.spec.tree.internalAscendNameMap[guia.ascendancy]
  -- La de la guía; si no dice cuál es, la mía.
  local clase = build.spec.tree.classes[build.spec.curClassId]
  local ascend = ascendencia and ascendencia.ascendClass or (build.spec.curAscendClassId ~= 0 and clase and clase.classes[build.spec.curAscendClassId]) or nil
  local arbol = dibujoArbol(usadas, ascendencia and ascendencia.class or clase, ascend)
  for _, lista in ipairs({ pasivas, mias }) do
    for _, p in ipairs(lista) do p.nodo = usadas[p.id].nodo end
  end
  local fichas = { gemas = {}, unicos = {} }
  for nombre, g in pairs(gemas) do fichas.gemas[nombre] = fichaGema(g.gema, g.mia) end
  for _, p in ipairs(equipo) do
    if p.unico and not fichas.unicos[p.unico] then fichas.unicos[p.unico] = fichaUnico(p.unico) end
  end
  local _, base = build.calcsTab:GetMiscCalculator()
  return {
    fichas = fichas,
    principal = nombrePrincipal(),
    base = copiarStats(base), ajustes = buildCargada.ajustes, -- si algo cambia, los cambios ya calculados (cambioGuia) no valen
    build = infoBuild(),
    ascendencia = ascendencia and ascendencia.ascendClass and ascendencia.ascendClass.name or nil,
    guia = { pasivas = pasivas, skills = skills, equipo = equipo },
    mia = { pasivas = mias, skills = misSkills, equipo = miEquipo },
    desconocidas = desconocidas,
    arbol = arbol,
  }
end

-- Compara la build activa con otro personaje de PoB2 (XML) importado como guía:
-- extrae pasivas, skills y equipo reales (con su ficha y raw exactos) de la guía y vuelve a cargar la build del jugador.
local function compararGuiaPob(peticion)
  cargar(peticion.guia_ruta, peticion.guia_mtime, nil)
  local nodosGuia = build.spec.tree.nodes
  local guiaClase = build.spec.tree.classes[build.spec.curClassId]
  local guiaAscName = build.spec.curAscendClassId ~= 0 and guiaClase and guiaClase.classes[build.spec.curAscendClassId] and guiaClase.classes[build.spec.curAscendClassId].name or nil

  local pasivasRaw, skills, equipo = {}, {}, {}
  local fichasGemasGuia = {}
  for id, nodo in pairs(build.spec.allocNodes) do
    local original = nodosGuia[id]
    if original and original.stringId and not esRecompensa(original) and original.type ~= "ClassStart" and original.type ~= "AscendClassStart" then
      pasivasRaw[#pasivasRaw + 1] = { id = original.stringId, set = nodo.allocMode }
    end
  end
  for _, grupo in ipairs(build.skillsTab.socketGroupList) do
    local activas = skillsDeGrupo(grupo, function(gema, g)
      if not fichasGemasGuia[gema.name] then fichasGemasGuia[gema.name] = fichaGema(gema, g) end
    end)
    for _, a in ipairs(activas) do skills[#skills + 1] = a end
  end
  for _, slot in ipairs(build.itemsTab.orderedSlots) do
    local _, item = piezaDe(slot.slotName)
    if item and not slot.nodeId and not slot.parentSlot then
      local mods, nImp, tipos = lineasItem(item)
      local ficha = fichaItem(item, mods, nImp, tipos)
      local okRaw, raw = pcall(function() return item:BuildRaw() end)
      raw = (okRaw and type(raw) == "string" and raw ~= "") and raw or item.raw
      local esUnico = item.rarity == "UNIQUE" or item.rarity == "RELIC"
      local texto
      if not esUnico then
        local lineas = { item.baseName or "" }
        for k = (nImp or 0) + 1, #mods do lineas[#lineas + 1] = mods[k] end
        texto = table.concat(lineas, "\n")
      end
      equipo[#equipo + 1] = {
        inventario = slot.slotName,
        x = 0,
        unico = esUnico and (item.title or item.name) or nil,
        texto = texto,
        ficha = ficha,
        raw = raw,
      }
    end
  end

  cargar(peticion.build, peticion.mtime, peticion.ajustes)
  local nodos = build.spec.tree.nodes
  local porId = {}
  for _, nodo in pairs(nodos) do
    if nodo.stringId then porId[nodo.stringId] = nodo end
  end
  if not next(porId) then
    error(tr("el árbol de pasivas de tu build es de una versión antigua: pásala a la actual en PoB2", "your build's passive tree is from an old version: convert it to the current one in PoB2"), 0)
  end

  local desconocidas, pasivas = {}, {}
  for _, e in ipairs(pasivasRaw) do
    if porId[e.id] then
      pasivas[#pasivas + 1] = datosPasiva(porId[e.id], e.set)
    else
      desconocidas[#desconocidas + 1] = e.id
    end
  end

  local gemas = {}
  local mias, misSkills, miEquipo = {}, {}, {}
  for id, nodo in pairs(build.spec.allocNodes) do
    local original = nodos[id]
    if original and original.stringId and not esRecompensa(original) and original.type ~= "ClassStart" and original.type ~= "AscendClassStart" then
      mias[#mias + 1] = datosPasiva(original, nodo.allocMode)
    end
  end
  for i, grupo in ipairs(build.skillsTab.socketGroupList) do
    local activas = skillsDeGrupo(grupo, function(gema, g)
      if not (gemas[gema.name] and gemas[gema.name].mia) then gemas[gema.name] = { gema = gema, mia = g } end
    end)
    for _, a in ipairs(activas) do
      a.grupo = i
      misSkills[#misSkills + 1] = a
    end
  end
  for _, slot in ipairs(build.itemsTab.orderedSlots) do
    local _, item = piezaDe(slot.slotName)
    if item and not slot.nodeId and not slot.parentSlot then
      local ficha = fichaItem(item, lineasItem(item))
      ficha.hueco = slot.slotName
      miEquipo[#miEquipo + 1] = ficha
    end
  end

  local usadas = {}
  for _, lista in ipairs({ pasivas, mias }) do
    for _, p in ipairs(lista) do usadas[p.id] = usadas[p.id] or {} end
  end
  local clase = build.spec.tree.classes[build.spec.curClassId]
  local ascendClase, ascend = clase, (build.spec.curAscendClassId ~= 0 and clase and clase.classes[build.spec.curAscendClassId]) or nil
  if guiaAscName then
    for _, c in pairs(build.spec.tree.classes) do
      for _, a in pairs(c.classes or {}) do
        if a.name == guiaAscName then ascendClase, ascend = c, a; break end
      end
    end
  end
  local arbol = dibujoArbol(usadas, ascendClase, ascend)
  for _, lista in ipairs({ pasivas, mias }) do
    for _, p in ipairs(lista) do p.nodo = usadas[p.id].nodo end
  end

  local fichas = { gemas = {}, unicos = {} }
  for nombre, lineas in pairs(fichasGemasGuia) do fichas.gemas[nombre] = lineas end
  for nombre, g in pairs(gemas) do fichas.gemas[nombre] = fichaGema(g.gema, g.mia) end
  for _, p in ipairs(equipo) do
    if p.unico and not fichas.unicos[p.unico] then fichas.unicos[p.unico] = p.ficha or fichaUnico(p.unico) end
  end
  local _, base = build.calcsTab:GetMiscCalculator()
  return {
    fichas = fichas,
    principal = nombrePrincipal(),
    base = copiarStats(base), ajustes = buildCargada.ajustes,
    build = infoBuild(),
    ascendencia = guiaAscName,
    guia = { pasivas = pasivas, skills = skills, equipo = equipo },
    mia = { pasivas = mias, skills = misSkills, equipo = miEquipo },
    desconocidas = desconocidas,
    arbol = arbol,
  }
end

-- La base de la guía solo dice el tipo de pieza: suele ser la de nivel 1. Se usa la que se lleva, si es del mismo tipo y mejor;
-- si es de otro, la mejor de las suyas que puede usar el personaje.
local function baseGuia(nombre, actual)
  local base = leerItem("Rarity: RARE\nCraft\n" .. nombre .. "\n").base
  if not (base.weapon or base.armour) then return nombre end
  local function nivel(b) return b.req and b.req.level or 0 end
  local function igual(b) return b.type == base.type and b.subType == base.subType end
  if actual and actual.base and igual(actual.base) then
    return nivel(actual.base) > nivel(base) and actual.baseName or nombre
  end
  local mejor, n = nombre, nivel(base)
  local forjada = itemLib.getRuneforgedPrefix or function() end -- esas no salen del suelo
  for clave, b in pairs(data.itemBases) do
    local otro, suyo = b.name or clave, nivel(b)
    if not b.hidden and not forjada(otro) and igual(b) and suyo <= build.characterLevel and (suyo > n or suyo == n and mejor ~= nombre and otro < mejor) then
      mejor, n = otro, suyo
    end
  end
  return mejor
end

-- Lo que gana o pierde la build con uno de los cambios que pide la guía, hecho él solo. No deja la build tocada.
-- `cambio` (comparar-guia.ts, CambioGuia) es uno de estos:
--   { poner = {ids}, quitar = {ids}, set = n }: pasivas. `set`: el de armas con el que se cogen.
--   { mover = {ids}, set = n }: pasivas que se tienen, a otro set de armas.
--   { grupo = i, skill = nombre, poner_gemas = {nombres}, quitar_gemas = {nombres} }: supports de una skill. Sin `grupo`, la skill es nueva.
--   { hueco = h, unico = nombre }: un único.
--   { hueco = h, base = nombre, mods = {líneas} }: una pieza con esos mods y las runas de la que se lleva.
-- Con las piezas devuelve además `pieza`, su ficha, para compararla con la que se lleva.
local function cambioGuia(cambio)
  local function hacer(ctx, fn)
    local despues = ctx.en(fn)
    return { base = copiarStats(ctx.base, ctx.sinDps), despues = copiarStats(despues, ctx.sinDps), habilidad = ctx.habilidad }
  end

  if cambio.hueco then
    local slot, actual = piezaDe(cambio.hueco)
    if not slot then return {} end
    local item
    if cambio.raw then
      local okRaw, leido = pcall(leerItem, cambio.raw)
      if not okRaw or not leido then return {} end
      item = leido
    elseif cambio.unico then
      item = itemUnico(cambio.unico)
      if not item then return {} end
      if item.base.weapon or item.base.armour then item.quality = 20 end
      item = itemOferta(item:BuildRaw(), cambio.hueco)
    else
      item = itemCraft({ base = baseGuia(cambio.base, actual), nivel = 80, lineas = cambio.mods }, actual)
    end
    local pieza = fichaItem(item, lineasItem(item))
    if cambio.hueco:find("^Flask") or cambio.hueco:find("^Charm") then return { pieza = pieza } end -- PoB2 no los da por usados
    local ctx = contextoHueco(cambio.hueco)
    local r = hacer(ctx, function() return ctx.calc({ repSlotName = cambio.hueco, repItem = item }) end)
    r.pieza = pieza
    return r
  end

  if cambio.poner or cambio.quitar or cambio.mover then
    local porId = {}
    for _, n in pairs(build.spec.nodes) do if n.stringId then porId[n.stringId] = n end end
    local set = cambio.set or 0
    local poner, quitar, antes = {}, {}, {}
    for _, lista in ipairs({ cambio.poner or {}, cambio.mover or {} }) do
      for _, id in ipairs(lista) do
        local n = porId[id]
        if n then
          antes[n] = n.allocMode or false
          poner[n] = true
        end
      end
    end
    for _, id in ipairs(cambio.quitar or {}) do if porId[id] then quitar[porId[id]] = true end end
    -- Al mover, cuenta el set de la habilidad principal: es donde se gana o se pierde.
    local ctx = not cambio.mover and set > 0 and numeroSets() > 1 and contextoSet(set) or contextoHueco("")
    for n in pairs(antes) do n.allocMode = set end
    local ok, r = pcall(hacer, ctx, function() return ctx.calc({ addNodes = poner, removeNodes = quitar }) end)
    for n, modo in pairs(antes) do n.allocMode = modo or nil end
    if not ok then error(r, 0) end
    return r
  end

  local skillsTab = build.skillsTab
  local grupos = skillsTab.socketGroupList
  local porNombre, mias = {}, {}
  for _, g in pairs(data.gems) do porNombre[g.name] = porNombre[g.name] or g end
  -- PoB2 apunta en cada gema con qué nivel la calculó, y las fichas lo enseñan: se deja como estaba.
  local vistas = {}
  for _, grupo in ipairs(grupos) do
    for _, g in ipairs(grupo.gemList) do
      vistas[g] = g.displayEffect or false
      if g.gemData then mias[g.gemData.name] = mias[g.gemData.name] or g end
    end
  end
  local function instancia(nombre)
    if not porNombre[nombre] then return nil end
    local nueva = gemaNueva(porNombre[nombre])
    local mia = mias[nombre]
    if mia then
      for _, k in ipairs({ "level", "quality", "corrupted", "corruptLevel" }) do nueva[k] = mia[k] end
    end
    return nueva
  end

  local i, grupo = cambio.grupo, grupos[cambio.grupo or 0]
  local lista = {}
  if grupo then
    local fuera = {}
    for _, nombre in ipairs(cambio.quitar_gemas or {}) do fuera[nombre] = true end
    for _, g in ipairs(grupo.gemList) do
      if not (g.gemData and fuera[g.gemData.name]) then lista[#lista + 1] = g end
    end
  else
    i = #grupos + 1
    lista[1] = instancia(cambio.skill)
    if not lista[1] then return {} end
  end
  for _, nombre in ipairs(cambio.poner_gemas or {}) do lista[#lista + 1] = instancia(nombre) end

  local nuevo = {}
  for k, v in pairs(grupo or { label = "", enabled = true, set1 = true, set2 = true, set3 = true, mainActiveSkill = 1, mainActiveSkillCalcs = 1 }) do nuevo[k] = v end
  nuevo.gemList = lista
  nuevo.displaySkillList, nuevo.displayGemList = nil, nil
  local function conCambio(fn)
    grupos[i] = nuevo
    local ok, r = pcall(function()
      skillsTab:ProcessSocketGroup(nuevo)
      return fn()
    end)
    grupos[i] = grupo
    for g, efecto in pairs(vistas) do g.displayEffect = efecto or nil end
    if not ok then error(r, 0) end
    return r
  end

  local ctx = contextoHueco("")
  local r = hacer(ctx, function() return conCambio(function() return ctx.calc({}) end) end)
  local function dps(t) return (t.FullDPS or 0) > 0 and t.FullDPS or dpsHabilidad(t) end
  if i ~= build.mainSocketGroup and math.abs(dps(r.despues) - dps(r.base)) < 0.5 then
    -- La habilidad principal no lo nota: lo que cambia es el daño de esta skill, si hace.
    local propia = grupo and copiarStats(ctx.calc({ mainSocketGroup = i }, false)) or nil
    local otra = conCambio(function() return copiarStats(ctx.calc({ mainSocketGroup = i }, false)) end)
    if dpsHabilidad(otra) > 0 or propia and dpsHabilidad(propia) > 0 then
      r.propio = { antes = propia and dpsHabilidad(propia) or nil, despues = dpsHabilidad(otra) }
    end
  end
  return r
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

-- Vista «Personaje»: resumen completo de la build activa (stats, equipo, skills y árbol de pasivas).
local HUECOS_PERSONAJE = {
  "Weapon 1", "Weapon 2", "Weapon 1 Swap", "Weapon 2 Swap", "Weapon 1 Set 3", "Weapon 2 Set 3",
  "Helmet", "Amulet", "Body Armour", "Gloves", "Boots", "Ring 1", "Ring 2", "Ring 3", "Belt",
  "Flask 1", "Flask 2", "Charm 1", "Charm 2", "Charm 3",
}

local function socketsYRunas(item)
  if not item then return nil, nil end
  local n = tonumber(item.itemSocketCount) or 0
  local runas = {}
  if type(item.runes) == "table" and #item.runes > 0 then
    for _, r in ipairs(item.runes) do
      runas[#runas + 1] = (type(r) == "string" and r ~= "" and r ~= "None") and r or ""
    end
  elseif type(item.raw) == "string" then
    for linea in item.raw:gmatch("[^\r\n]+") do
      local r = linea:match("^Rune:%s*(.+)$")
      if r and r ~= "" then
        runas[#runas + 1] = (r == "None") and "" or r
      end
    end
  end
  if n < #runas then n = #runas end
  local alguna = false
  for _, r in ipairs(runas) do
    if r ~= "" then alguna = true; break end
  end
  return n > 0 and n or nil, alguna and runas or nil
end

local function personaje()
  local salidaCalc = build.calcsTab.mainOutput or {}
  local stats = copiarStats(salidaCalc, false, STATS_PERSONAJE)
  local sets = numeroSets()
  local setActivo = build.itemsTab.activeItemSet and build.itemsTab.activeItemSet.weaponSet or 1

  -- Equipo: huecos principales, frascos, amuletos (charms) y huecos de joyas asignados en el árbol.
  local equipo = {}
  for _, hueco in ipairs(HUECOS_PERSONAJE) do
    local slot, actual = piezaDe(hueco)
    if slot and (slot.weaponSet or 1) <= sets then
      local esRing3 = hueco == "Ring 3"
      if actual or not (esRing3 and slot.inactive) then
        local pieza
        if actual then
          pieza = fichaItem(actual, lineasItem(actual))
          pieza.nivel = actual.itemLevel
          pieza.tipo = actual.type
          local sockets, runas = socketsYRunas(actual)
          pieza.sockets = sockets
          pieza.runas = runas
        end
        local buscable = not hueco:find("^Flask") and not hueco:find("^Charm")
          and (actual ~= nil or not (hueco:find("^Weapon") or esRing3))
        equipo[#equipo + 1] = {
          hueco = hueco,
          set = slot.weaponSet or nil,
          buscable = buscable or nil,
          pieza = pieza,
        }
      end
    end
  end
  if build.itemsTab.UpdateSockets then build.itemsTab:UpdateSockets() end
  local alloc = build.spec and build.spec.allocNodes or {}
  local joyaIds = {}
  for nodeId in pairs(build.itemsTab.sockets or {}) do
    if alloc[nodeId] then joyaIds[#joyaIds + 1] = nodeId end
  end
  table.sort(joyaIds)
  for i, nodeId in ipairs(joyaIds) do
    local hueco = "Jewel " .. tostring(nodeId)
    local slot, actual = piezaDe(hueco)
    if slot then
      local pieza
      if actual then
        pieza = fichaItem(actual, lineasItem(actual))
        pieza.nivel = actual.itemLevel
        pieza.tipo = actual.type
      end
      equipo[#equipo + 1] = {
        hueco = hueco,
        joya = i,
        buscable = true,
        pieza = pieza,
      }
    end
  end

  -- Skills: grupos de gemas (activas y soportes) con nivel, calidad, estado, DPS y fichas de PoB2.
  local grupos = build.skillsTab.socketGroupList or {}
  local skills, fichasGemas = {}, {}
  local antesMain = build.mainSocketGroup
  local calculoAlgo = false
  for i, grupo in ipairs(grupos) do
    local gemas = {}
    local tieneActiva = false
    for _, g in ipairs(grupo.gemList or {}) do
      local gema = g.gemData
      local efecto = gema and gema.grantedEffect or g.grantedEffect
      local nombre = (gema and gema.name) or (efecto and efecto.name) or g.nameSpec
      if nombre and nombre ~= "" then
        local soporte = efecto and efecto.support == true or false
        if not soporte and g.enabled ~= false then tieneActiva = true end
        local nivel = g.level or 1
        local calidad = g.quality or 0
        local claveFicha
        if gema then
          claveFicha = nombre .. "#" .. tostring(nivel) .. "#" .. tostring(calidad)
          if fichasGemas[claveFicha] == nil then
            fichasGemas[claveFicha] = fichaGema(gema, g) or false
          end
        end
        gemas[#gemas + 1] = {
          nombre = nombre,
          soporte = soporte or nil,
          nivel = nivel,
          calidad = calidad > 0 and calidad or nil,
          activa = g.enabled ~= false,
          corrupto = (g.corrupted == true or (g.corruptLevel or 0) > 0) or nil,
          color = efecto and efecto.color or nil,
          efectoId = efecto and efecto.id or nil,
          iconoRuta = efecto and efecto.icon or nil,
          origen = (gema and gema.tier and gema.tier > 0) and ((gema.gemType or (soporte and "Support" or "Skill")) .. " Tier " .. tostring(gema.tier)) or nil,
          ficha = (claveFicha and fichasGemas[claveFicha] ~= false) and claveFicha or nil,
        }
      end
    end
    if #gemas > 0 then
      local dpsGrupo
      if grupo.enabled ~= false and tieneActiva then
        local activaAntes = grupo.mainActiveSkill
        build.mainSocketGroup = i
        grupo.mainActiveSkill = activaAntes or 1
        local okDps, st = pcall(function() return select(2, build.calcsTab.calcs.getMiscCalculator(build)) end)
        grupo.mainActiveSkill = activaAntes
        calculoAlgo = true
        if okDps and type(st) == "table" then
          local d = (st.CombinedDPS or 0) > 0 and st.CombinedDPS or (st.TotalDPS or 0)
          if d > 0 then dpsGrupo = d end
        end
      end
      local setsGrupo = {}
      if grupo.set1 ~= false then setsGrupo[#setsGrupo + 1] = 1 end
      if sets >= 2 and grupo.set2 ~= false then setsGrupo[#setsGrupo + 1] = 2 end
      if sets >= 3 and grupo.set3 ~= false then setsGrupo[#setsGrupo + 1] = 3 end
      skills[#skills + 1] = {
        indice = i,
        etiqueta = (type(grupo.label) == "string" and grupo.label ~= "") and grupo.label or nil,
        activa = grupo.enabled ~= false,
        principal = i == antesMain or nil,
        fullDps = grupo.includeInFullDPS == true or nil,
        deEquipo = grupo.source ~= nil or nil,
        hueco = grupo.slot,
        sets = setsGrupo,
        dps = dpsGrupo,
        gemas = gemas,
      }
    end
  end
  if calculoAlgo then
    build.mainSocketGroup = antesMain
    recalcular()
  end
  for k, v in pairs(fichasGemas) do
    if v == false then fichasGemas[k] = nil end
  end

  -- Árbol de pasivas: reutiliza dibujoArbol (el mismo formato que la vista Guía).
  local pasivas, usadas = {}, {}
  local puntos = { total = 0, ascendencia = 0, set1 = 0, set2 = 0 }
  local arbol
  local nodos = build.spec and build.spec.tree and build.spec.tree.nodes or {}
  for id, nodo in pairs(alloc) do
    local original = nodos[id]
    if original and original.stringId and not esRecompensa(original) and original.type ~= "ClassStart" and original.type ~= "AscendClassStart" then
      local p = datosPasiva(original, nodo.allocMode)
      pasivas[#pasivas + 1] = p
      usadas[p.id] = usadas[p.id] or {}
      if p.tipo == "ascendencia" then
        puntos.ascendencia = puntos.ascendencia + 1
      else
        puntos.total = puntos.total + 1
        if p.set == 1 then puntos.set1 = puntos.set1 + 1
        elseif p.set == 2 then puntos.set2 = puntos.set2 + 1 end
      end
    end
  end
  if #pasivas > 0 then
    local okArbol, a = pcall(function()
      local clase = build.spec.tree.classes[build.spec.curClassId]
      local ascend = build.spec.curAscendClassId ~= 0 and clase and clase.classes[build.spec.curAscendClassId] or nil
      return dibujoArbol(usadas, clase, ascend)
    end)
    if okArbol and a then
      arbol = a
      for _, p in ipairs(pasivas) do p.nodo = usadas[p.id] and usadas[p.id].nodo or nil end
    end
  end

  -- Habilidad principal, lista de habilidades activas y partes/variantes (p. ej. Sand-Enhanced / Blood-Enhanced).
  local listaHabs = habilidades()
  local puestaHab = habilidadPuesta(listaHabs)
  local habsResumen = {}
  for _, h in ipairs(listaHabs) do
    habsResumen[#habsResumen + 1] = { clave = h.clave, nombre = h.nombre }
  end
  local partes, parteActiva
  local gMain = build.skillsTab.socketGroupList[build.mainSocketGroup]
  local actMain = gMain and gMain.displaySkillList and gMain.displaySkillList[gMain.mainActiveSkill or 1]
  local aeMain = actMain and actMain.activeEffect
  if aeMain and aeMain.grantedEffect and type(aeMain.grantedEffect.parts) == "table" and #aeMain.grantedEffect.parts > 1 then
    partes = {}
    for _, pt in ipairs(aeMain.grantedEffect.parts) do
      partes[#partes + 1] = pt.name or ""
    end
    parteActiva = (aeMain.srcInstance and aeMain.srcInstance.skillPart) or 1
  end

  -- Loadouts nativos de PoB2 (ItemSets, SkillSets, TreeSpecs).
  local itemSets, skillSets, treeSpecs = {}, {}, {}
  if build.itemsTab and build.itemsTab.itemSetOrderList then
    for _, id in ipairs(build.itemsTab.itemSetOrderList) do
      local s = build.itemsTab.itemSets and build.itemsTab.itemSets[id]
      if s then itemSets[#itemSets + 1] = { id = id, nombre = (s.title and s.title ~= "" and s.title) or ("Set " .. tostring(id)) } end
    end
  end
  if build.skillsTab and build.skillsTab.skillSetOrderList then
    for _, id in ipairs(build.skillsTab.skillSetOrderList) do
      local s = build.skillsTab.skillSets and build.skillsTab.skillSets[id]
      if s then skillSets[#skillSets + 1] = { id = id, nombre = (s.title and s.title ~= "" and s.title) or ("Set " .. tostring(id)) } end
    end
  end
  if build.treeTab and build.treeTab.specList then
    for id, s in ipairs(build.treeTab.specList) do
      if s then treeSpecs[#treeSpecs + 1] = { id = id, nombre = (s.title and s.title ~= "" and s.title) or ("Tree " .. tostring(id)) } end
    end
  end

  -- Ítems no equipados presentes en el XML de la build (para el inventario propio).
  -- Excluye todo lo equipado (equipo activo, todos los slots y joyas engarzadas en el árbol)
  -- y cualquier tipo que no sea equipamiento equipable (joyas, frascos, charms).
  local equipadosIds = {}
  if build.itemsTab and build.itemsTab.activeItemSet then
    for _, slotData in pairs(build.itemsTab.activeItemSet) do
      if type(slotData) == "table" and slotData.selItemId and slotData.selItemId ~= 0 then
        equipadosIds[slotData.selItemId] = true
      end
    end
  end
  if build.itemsTab and build.itemsTab.slots then
    for _, slot in pairs(build.itemsTab.slots) do
      if type(slot) == "table" and slot.selItemId and slot.selItemId ~= 0 then
        equipadosIds[slot.selItemId] = true
      end
    end
  end
  if build.treeTab and build.treeTab.specList then
    local specActiva = build.treeTab.specList[build.treeTab.activeSpec or 1]
    if specActiva and type(specActiva.jewels) == "table" then
      for _, jId in pairs(specActiva.jewels) do
        if type(jId) == "number" and jId ~= 0 then equipadosIds[jId] = true end
      end
    end
  end

  local inventarioBuild = {}
  if build.itemsTab and build.itemsTab.itemOrderList then
    for _, id in ipairs(build.itemsTab.itemOrderList) do
      local it = build.itemsTab.items and build.itemsTab.items[id]
      if it and not equipadosIds[id] and it.raw and it.raw ~= "" then
        local tipoLow = tostring(it.type or ""):lower()
        local esNoEquipo = tipoLow:find("jewel", 1, true)
          or tipoLow:find("flask", 1, true)
          or tipoLow:find("charm", 1, true)
          or tipoLow:find("tincture", 1, true)
        if not esNoEquipo then
          local hv = huecosValidos(it)
          if #hv > 0 then
            inventarioBuild[#inventarioBuild + 1] = {
              id = "pob:" .. tostring(id),
              nombre = it.title or it.name or it.baseName or "",
              base = it.baseName or "",
              rareza = it.rarity or "NORMAL",
              tipo = it.type or "",
              hueco = hv[1],
              huecos = hv,
              texto = it.raw,
            }
          end
        end
      end
    end
  end

  return {
    build = infoBuild(),
    principal = nombrePrincipal(),
    habilidad = puestaHab and puestaHab.clave or nil,
    habilidades = habsResumen,
    partes = partes,
    parte = parteActiva,
    fullDps = (salidaCalc.FullDPS or 0) > 0 or nil,
    stats = stats,
    sets = sets,
    setActivo = setActivo,
    equipo = equipo,
    skills = skills,
    fichasGemas = fichasGemas,
    pasivas = pasivas,
    puntos = puntos,
    arbol = arbol,
    loadouts = {
      itemSets = itemSets,
      skillSets = skillSets,
      treeSpecs = treeSpecs,
      activeItemSet = build.itemsTab and build.itemsTab.activeItemSetId or 1,
      activeSkillSet = build.skillsTab and build.skillsTab.activeSkillSetId or 1,
      activeSpec = build.treeTab and build.treeTab.activeSpec or 1,
    },
    inventarioBuild = inventarioBuild,
  }
end

-- Helper de DPS y puntuación para impacto por pieza y optimizador.
local function valorDps(st)
  if not st then return 0 end
  return (st.FullDPS or 0) > 0 and st.FullDPS or ((st.CombinedDPS or 0) > 0 and st.CombinedDPS or (st.TotalDPS or 0))
end

local function pctCambio(antes, despues)
  if not antes or antes <= 0 then return 0 end
  return ((despues - antes) / antes) * 100
end

-- Impacto «Si te quitas esta pieza» para cada hueco equipado del set activo + identificación de la pieza más floja.
local function impactoEquipo()
  local setActivo = build.itemsTab.activeItemSet and build.itemsTab.activeItemSet.weaponSet or 1
  local ctx = contextoHueco("")
  local base = copiarStats(ctx.base, false, STATS_PERSONAJE)
  local dpsBase = valorDps(base)
  local ehpBase = base.TotalEHP or 0
  local huecos = {}
  local masFloja, menorScore
  for _, hueco in ipairs(HUECOS_PERSONAJE) do
    if not hueco:find("^Flask") and not hueco:find("^Charm") then
      local slot, actual = piezaDe(hueco)
      local setSlot = slot and slot.weaponSet or nil
      if actual and (not setSlot or setSlot == setActivo) then
        local c = contextoHueco(hueco)
        local ok, st = pcall(function() return c.en(function() return c.calc({ repSlotName = hueco, repItem = nil }) end) end)
        if ok and st then
          local despues = copiarStats(st, false, STATS_PERSONAJE)
          local dpsSin = valorDps(despues)
          local ehpSin = despues.TotalEHP or 0
          -- Aportación positiva de llevar la pieza puesta (% de DPS / EHP que se perdería al quitarla).
          local aporteDps = dpsBase > 0 and ((dpsBase - dpsSin) / dpsBase) * 100 or 0
          local aporteEhp = ehpBase > 0 and ((ehpBase - ehpSin) / ehpBase) * 100 or 0
          local score = math.max(0, aporteDps) * 0.65 + math.max(0, aporteEhp) * 0.35
          huecos[#huecos + 1] = {
            hueco = hueco,
            nombre = actual.title or actual.name or actual.baseName,
            base = actual.baseName,
            rareza = actual.rarity,
            aporteDps = aporteDps,
            aporteEhp = aporteEhp,
            sin = despues,
          }
          if menorScore == nil or score < menorScore then
            menorScore = score
            masFloja = hueco
          end
        end
      end
    end
  end
  return { base = base, huecos = huecos, masFloja = masFloja }
end

-- Impacto «Si desactivas esta gema» para cualquier gema de un grupo en Skills.
local function impactoGema(peticion)
  local grupos = build.skillsTab.socketGroupList or {}
  local grupo = grupos[peticion.grupo or 0]
  if not grupo then return {} end
  local gema = (grupo.gemList or {})[peticion.gema or 0]
  if not gema or gema.enabled == false then return {} end
  local ctx = contextoHueco("")
  local base = copiarStats(ctx.base, false, STATS_PERSONAJE)
  local antes = gema.enabled
  gema.enabled = false
  local ok, st = pcall(function()
    build.skillsTab:ProcessSocketGroup(grupo)
    return ctx.calc({})
  end)
  gema.enabled = antes
  pcall(function() build.skillsTab:ProcessSocketGroup(grupo) end)
  if not ok or not st then return {} end
  return { base = base, despues = copiarStats(st, false, STATS_PERSONAJE) }
end

-- Optimizador automático sin guía (tipo Solved Exile Lab): próximos nodos del árbol (1–3 puntos) + supports alternativos.
local function optimizador(peticion)
  local prio = peticion.prioridad or "equilibrado"
  local wDps = prio == "dano" and 1.0 or (prio == "defensa" and 0.15 or 0.6)
  local wEhp = prio == "defensa" and 1.0 or (prio == "dano" and 0.15 or 0.4)
  local ctx = contextoHueco("")
  local base = copiarStats(ctx.base, false, STATS_PERSONAJE)
  local dpsBase = valorDps(base)
  local ehpBase = base.TotalEHP or 0

  -- 1) Próximos nodos del árbol: BFS desde los nodos asignados hasta 3 saltos.
  local pasivasOut = {}
  pcall(function()
    local spec = build.spec
    local tree = spec.tree
    local alloc = spec.allocNodes or {}
    local ascendActiva = spec.curAscendClassId ~= 0 and tree.classes[spec.curClassId] and tree.classes[spec.curClassId].classes[spec.curAscendClassId]
    local nombreAsc = ascendActiva and ascendActiva.name or nil
    local dist, padre, cola = {}, {}, {}
    for id in pairs(alloc) do
      dist[id] = 0
      cola[#cola + 1] = id
    end
    local cabeza = 1
    while cabeza <= #cola do
      local actualId = cola[cabeza]
      cabeza = cabeza + 1
      local d = dist[actualId]
      if d < 3 then
        local n = tree.nodes[actualId]
        for _, linkId in ipairs((n and n.linkedId) or {}) do
          if dist[linkId] == nil then
            local otro = tree.nodes[linkId]
            if otro and otro.stringId and otro.type ~= "ClassStart" and otro.type ~= "AscendClassStart" and otro.type ~= "OnlyImage" and otro.type ~= "Mastery" and not esRecompensa(otro) then
              if not otro.ascendancyName or otro.ascendancyName == nombreAsc then
                dist[linkId] = d + 1
                padre[linkId] = actualId
                cola[#cola + 1] = linkId
              end
            end
          end
        end
      end
    end

    -- Candidatos: notables, keystones y huecos de joya a 1–3 puntos (priorizando los más cercanos).
    local candidatos = {}
    for id, d in pairs(dist) do
      if d >= 1 and d <= 3 then
        local n = tree.nodes[id]
        if n and (n.type == "Notable" or n.type == "Keystone" or n.type == "Socket") then
          candidatos[#candidatos + 1] = { id = id, nodo = n, puntos = d }
        end
      end
    end
    table.sort(candidatos, function(a, b)
      if a.puntos ~= b.puntos then return a.puntos < b.puntos end
      return (a.nodo.dn or "") < (b.nodo.dn or "")
    end)

    local limite = math.min(#candidatos, 40)
    for i = 1, limite do
      local cand = candidatos[i]
      local poner, cur = {}, cand.id
      while cur and dist[cur] and dist[cur] > 0 do
        poner[tree.nodes[cur]] = true
        cur = padre[cur]
      end
      local ok, st = pcall(function() return ctx.calc({ addNodes = poner }) end)
      if ok and st then
        local dpsPct = pctCambio(dpsBase, valorDps(st))
        local ehpPct = pctCambio(ehpBase, st.TotalEHP or 0)
        local score = (wDps * dpsPct + wEhp * ehpPct) / cand.puntos
        if score > 0.05 then
          pasivasOut[#pasivasOut + 1] = {
            id = cand.nodo.stringId,
            nombre = cand.nodo.dn or cand.nodo.name,
            tipo = cand.nodo.ascendancyName and "ascendencia" or (cand.nodo.type == "Keystone" and "clave" or (cand.nodo.type == "Socket" and "joya" or "notable")),
            puntos = cand.puntos,
            dpsPct = dpsPct,
            ehpPct = ehpPct,
            score = score,
            vida = (st.Life or 0) - (base.Life or 0),
            es = (st.EnergyShield or 0) - (base.EnergyShield or 0),
            stats = cand.nodo.sd and table.concat(cand.nodo.sd, "\n") or nil,
          }
        end
      end
    end
    table.sort(pasivasOut, function(a, b) return a.score > b.score end)
    while #pasivasOut > 12 do table.remove(pasivasOut) end
  end)

  -- 2) Soportes alternativos para la skill principal.
  local supportsOut = {}
  pcall(function()
    local skillsTab = build.skillsTab
    local grupo = skillsTab.socketGroupList[build.mainSocketGroup]
    if not grupo then return end
    local yaPuestas = {}
    local activas = 0
    for _, g in ipairs(grupo.gemList or {}) do
      if g.gemData then
        yaPuestas[g.gemData.name] = true
        if g.gemData.grantedEffect and not g.gemData.grantedEffect.support then activas = activas + 1 end
      end
    end
    if activas == 0 then return end
    local activa = grupo.displaySkillList and grupo.displaySkillList[grupo.mainActiveSkill or 1]
    if not activa then return end

    local candidatos = {}
    for _, gema in pairs(data.gems or {}) do
      local ef = gema.grantedEffect
      if ef and ef.support and not yaPuestas[gema.name] and not gema.name:find("Awakened", 1, true) then
        local okSup, puede = pcall(function() return calcLib.canGrantedEffectSupportActiveSkill(ef, activa) end)
        if okSup and puede then candidatos[#candidatos + 1] = gema end
      end
    end
    table.sort(candidatos, function(a, b) return a.name < b.name end)

    local origList = grupo.gemList
    local limite = math.min(#candidatos, 65)
    for i = 1, limite do
      local gema = candidatos[i]
      local nueva = gemaNueva(gema)
      local lista = {}
      for _, g in ipairs(origList) do lista[#lista + 1] = g end
      lista[#lista + 1] = nueva
      grupo.gemList = lista
      local ok, st = pcall(function()
        skillsTab:ProcessSocketGroup(grupo)
        return ctx.calc({})
      end)
      grupo.gemList = origList
      if ok and st then
        local dpsPct = pctCambio(dpsBase, valorDps(st))
        local ehpPct = pctCambio(ehpBase, st.TotalEHP or 0)
        local score = wDps * dpsPct + wEhp * ehpPct
        if score > 0.2 then
          supportsOut[#supportsOut + 1] = {
            nombre = gema.name,
            color = gema.grantedEffect and gema.grantedEffect.color or nil,
            iconoRuta = gema.grantedEffect and gema.grantedEffect.icon or nil,
            dpsPct = dpsPct,
            ehpPct = ehpPct,
            score = score,
            _gema = gema,
            _nueva = nueva,
          }
        end
      end
    end
    pcall(function() skillsTab:ProcessSocketGroup(grupo) end)
    table.sort(supportsOut, function(a, b) return a.score > b.score end)
    while #supportsOut > 10 do table.remove(supportsOut) end
    -- Ficha completa y resumen de efectos solo para los 10 supports recomendados.
    for _, sup in ipairs(supportsOut) do
      local gema, nueva = sup._gema, sup._nueva
      sup._gema, sup._nueva = nil, nil
      local lineas = gema and fichaGema(gema, nueva) or nil
      if lineas then
        sup.ficha = lineas
        local resumen = {}
        for _, l in ipairs(lineas) do
          if l:sub(1, #colorCodes.MAGIC) == colorCodes.MAGIC then
            local limpia = l:gsub("%^x%x%x%x%x%x%x", ""):gsub("%^%d", ""):gsub("^%s+", ""):gsub("%s+$", "")
            if limpia ~= "" then resumen[#resumen + 1] = limpia end
          end
        end
        if #resumen > 0 then sup.stats = table.concat(resumen, "\n") end
      end
      if not sup.stats and gema and gema.grantedEffect and gema.grantedEffect.description then
        sup.stats = gema.grantedEffect.description
      end
    end
  end)

  return { prioridad = prio, base = base, pasivas = pasivasOut, supports = supportsOut }
end

-- Simula un conjunto de cambios de equipo (equipar/quitar) sobre la build base limpia,
-- validando huecos, 2H+offhand, requisitos en cascada, habilidad principal, espíritu y resistencias,
-- y restaurando siempre el estado original de PoB2 al terminar.
local function simularEquipo(peticion)
  local cambios = type(peticion.cambios) == "table" and peticion.cambios or {}
  local setArmas = type(peticion.setArmas) == "number" and peticion.setArmas or nil
  local itemsTab = build.itemsTab
  local nivel = build.characterLevel or 1

  local function leerSalidaActual()
    if setArmas and setArmas >= 1 and numeroSets() > 1 then
      local out = conSet(setArmas, nil, function()
        recalcular()
        return build.calcsTab.mainOutput or {}
      end)
      return out
    end
    return build.calcsTab.mainOutput or {}
  end

  local salidaBase = leerSalidaActual()
  local base = copiarStats(salidaBase, false, STATS_PERSONAJE)
  local habilidadBase = nombrePrincipal()
  local dpsBase = valorDps(salidaBase)

  -- Snapshot de todos los huecos actuales para restauración garantizada.
  local prevSel = {}
  if itemsTab and itemsTab.slots then
    for sName, slot in pairs(itemsTab.slots) do
      prevSel[sName] = slot.selItemId or 0
    end
  end
  local tempIds = {}
  local tempIdSet = {}

  local aplicados = {}
  local retirados = {}
  local incidencias = {}
  local huboBloqueoEntrada = false
  local modificoAlgo = false

  local okSim, errSim = pcall(function()
    -- Orden determinista: primero quitar, luego equipar.
    local orden = {}
    for hueco, c in pairs(cambios) do
      if type(hueco) == "string" and type(c) == "table" then
        orden[#orden + 1] = { hueco = hueco, cambio = c }
      end
    end
    table.sort(orden, function(a, b)
      local pa = a.cambio.accion == "quitar" and 0 or 1
      local pb = b.cambio.accion == "quitar" and 0 or 1
      if pa ~= pb then return pa < pb end
      return a.hueco < b.hueco
    end)

    for _, entrada in ipairs(orden) do
      local hueco = entrada.hueco
      local c = entrada.cambio
      local slot = itemsTab and itemsTab.slots and itemsTab.slots[hueco]
      if not slot then
        huboBloqueoEntrada = true
        incidencias[#incidencias + 1] = {
          codigo = "hueco_inexistente",
          gravedad = "bloqueante",
          huecos = { hueco },
          preexistente = false,
        }
      elseif c.accion == "quitar" then
        local _, prevItem = piezaDe(hueco)
        if prevItem then
          retirados[#retirados + 1] = {
            hueco = hueco,
            nombre = prevItem.title or prevItem.name or prevItem.baseName or "",
            motivo = "usuario",
          }
        end
        pcall(function() slot:SetSelItemId(0) end)
        modificoAlgo = true
        aplicados[#aplicados + 1] = { hueco = hueco, accion = "quitar", ok = true }
      elseif c.accion == "equipar" and type(c.texto) == "string" and c.texto ~= "" then
        local okItem, item = pcall(function()
          return c.copiarRunas and itemOferta(c.texto, hueco) or leerItem(c.texto)
        end)
        if not okItem or not item or not item.base then
          huboBloqueoEntrada = true
          incidencias[#incidencias + 1] = {
            codigo = "item_no_reconocido",
            gravedad = "bloqueante",
            huecos = { hueco },
            preexistente = false,
          }
        elseif not itemsTab:IsItemValidForSlot(item, hueco) then
          huboBloqueoEntrada = true
          incidencias[#incidencias + 1] = {
            codigo = "hueco_incompatible",
            gravedad = "bloqueante",
            huecos = { hueco },
            piezas = { item.title or item.name or item.baseName or "" },
            preexistente = false,
          }
        else
          -- Comprobar conflicto de arma 2H con mano secundaria.
          local otra = otraManoQueSale(item, hueco)
          local otroHueco = hueco:find("^Weapon 1") and hueco:gsub("^Weapon 1", "Weapon 2") or nil
          if otra and otroHueco then
            local cambioOtro = cambios[otroHueco]
            if cambioOtro and cambioOtro.accion == "equipar" then
              huboBloqueoEntrada = true
              incidencias[#incidencias + 1] = {
                codigo = "conflicto_dos_manos",
                gravedad = "bloqueante",
                huecos = { hueco, otroHueco },
                piezas = { item.title or item.name or item.baseName or "", otra.title or otra.name or otra.baseName or "" },
                preexistente = false,
              }
            elseif not (cambioOtro and cambioOtro.accion == "quitar") then
              local slotOtro = itemsTab.slots[otroHueco]
              if slotOtro then
                pcall(function() slotOtro:SetSelItemId(0) end)
                retirados[#retirados + 1] = {
                  hueco = otroHueco,
                  nombre = otra.title or otra.name or otra.baseName or "",
                  motivo = "dos_manos",
                }
                incidencias[#incidencias + 1] = {
                  codigo = "otra_mano_retirada",
                  gravedad = "advertencia",
                  huecos = { hueco, otroHueco },
                  piezas = { otra.title or otra.name or otra.baseName or "" },
                  preexistente = false,
                }
              end
            end
          end

          itemsTab:AddItem(item, true)
          if item.id then
            tempIds[#tempIds + 1] = item.id
            tempIdSet[item.id] = true
            slot:SetSelItemId(item.id)
            modificoAlgo = true
            aplicados[#aplicados + 1] = {
              hueco = hueco,
              accion = "equipar",
              ok = true,
              nombre = item.title or item.name or item.baseName or "",
              base = item.baseName or "",
            }
          end
        end
      end
    end

    if modificoAlgo then
      contextos = {}
      recalcular()
    end
  end)

  local despues = base
  if okSim and modificoAlgo then
    local salidaDespues = leerSalidaActual()
    despues = copiarStats(salidaDespues, false, STATS_PERSONAJE)
    local dpsDespues = valorDps(salidaDespues)

    -- 1. Habilidad principal inutilizable tras el cambio.
    if dpsBase > 0 and dpsDespues <= 0 then
      incidencias[#incidencias + 1] = {
        codigo = "habilidad_inutilizable",
        gravedad = "bloqueante",
        huecos = {},
        habilidad = habilidadBase,
        anterior = dpsBase,
        actual = dpsDespues,
        preexistente = false,
      }
    end

    -- 2. Requisitos de nivel y atributos de TODAS las piezas equipadas (detecta cascada).
    if itemsTab and itemsTab.slots then
      local strAct = despues.Str or 0
      local dexAct = despues.Dex or 0
      local intAct = despues.Int or 0
      for sName, slot in pairs(itemsTab.slots) do
        if not slot.nodeId and not slot.parentSlot and slot.selItemId and slot.selItemId ~= 0 then
          local it = itemsTab.items and itemsTab.items[slot.selItemId]
          local req = it and it.requirements
          if req then
            local nombreIt = it.title or it.name or it.baseName or sName
            if type(req.level) == "number" and req.level > nivel then
              incidencias[#incidencias + 1] = {
                codigo = "nivel_insuficiente",
                gravedad = "bloqueante",
                huecos = { sName },
                piezas = { nombreIt },
                actual = nivel,
                requerido = req.level,
                preexistente = not tempIdSet[slot.selItemId],
              }
            end
            local attrsPieza = {
              { "Str", strAct, req.str },
              { "Dex", dexAct, req.dex },
              { "Int", intAct, req.int },
            }
            for _, ap in ipairs(attrsPieza) do
              if type(ap[3]) == "number" and ap[3] > ap[2] then
                incidencias[#incidencias + 1] = {
                  codigo = "atributo_pieza_insuficiente",
                  gravedad = "bloqueante",
                  huecos = { sName },
                  piezas = { nombreIt },
                  atributo = ap[1],
                  actual = math.floor(ap[2]),
                  requerido = math.ceil(ap[3]),
                  preexistente = (base[ap[1]] or 0) < ap[3],
                }
              end
            end
          end
        end
      end
    end

    -- 3. Requisitos agregados de atributos (incluye gemas y habilidades).
    local attrsAgg = {
      { "Str", despues.Str, despues.ReqStr, base.Str, base.ReqStr },
      { "Dex", despues.Dex, despues.ReqDex, base.Dex, base.ReqDex },
      { "Int", despues.Int, despues.ReqInt, base.Int, base.ReqInt },
    }
    for _, a in ipairs(attrsAgg) do
      if type(a[2]) == "number" and type(a[3]) == "number" and a[2] < a[3] then
        local pre = type(a[4]) == "number" and type(a[5]) == "number" and a[4] < a[5] or false
        incidencias[#incidencias + 1] = {
          codigo = "atributo_insuficiente",
          gravedad = "bloqueante",
          huecos = {},
          atributo = a[1],
          anterior = a[4] and math.floor(a[4]) or nil,
          actual = math.floor(a[2]),
          requerido = math.ceil(a[3]),
          preexistente = pre,
        }
      end
    end

    -- 4. Espíritu insuficiente.
    if type(despues.SpiritUnreserved) == "number" and despues.SpiritUnreserved < 0 then
      local pre = type(base.SpiritUnreserved) == "number" and base.SpiritUnreserved < 0 or false
      incidencias[#incidencias + 1] = {
        codigo = "espiritu_insuficiente",
        gravedad = "advertencia",
        huecos = {},
        anterior = base.SpiritUnreserved and math.floor(base.SpiritUnreserved) or nil,
        actual = math.floor(despues.SpiritUnreserved),
        requerido = 0,
        preexistente = pre,
      }
    end

    -- 5. Resistencias elementales y caos (cap y bajada de máximo).
    local resLista = {
      { "Fire", "FireResist", "FireResistMax" },
      { "Cold", "ColdResist", "ColdResistMax" },
      { "Lightning", "LightningResist", "LightningResistMax" },
      { "Chaos", "ChaosResist", "ChaosResistMax" },
    }
    for _, r in ipairs(resLista) do
      local attr, kVal, kMax = r[1], r[2], r[3]
      local vD = despues[kVal]
      local vB = base[kVal]
      local mD = despues[kMax] or 75
      local mB = base[kMax] or 75
      if type(vD) == "number" and vD < mD and (vB == nil or vD < vB) then
        incidencias[#incidencias + 1] = {
          codigo = "res_baja_cap",
          gravedad = "advertencia",
          huecos = {},
          atributo = attr,
          anterior = vB and math.floor(vB + 0.5) or nil,
          actual = math.floor(vD + 0.5),
          requerido = math.floor(mD + 0.5),
          preexistente = type(vB) == "number" and vB < mB or false,
        }
      end
      if type(mD) == "number" and type(mB) == "number" and mD < mB then
        incidencias[#incidencias + 1] = {
          codigo = "res_max_baja",
          gravedad = "advertencia",
          huecos = {},
          atributo = attr,
          anterior = math.floor(mB + 0.5),
          actual = math.floor(mD + 0.5),
          preexistente = false,
        }
      end
    end
  end

  -- Restauración garantizada del estado original de la build en PoB2.
  local okRest = pcall(function()
    if itemsTab and itemsTab.slots then
      for sName, prevId in pairs(prevSel) do
        local slot = itemsTab.slots[sName]
        if slot and (slot.selItemId or 0) ~= prevId then
          slot:SetSelItemId(prevId)
        end
      end
    end
    if #tempIds > 0 and itemsTab then
      for _, tid in ipairs(tempIds) do
        if itemsTab.items then itemsTab.items[tid] = nil end
      end
      if itemsTab.itemOrderList then
        local nuevaLista = {}
        for _, id in ipairs(itemsTab.itemOrderList) do
          if not tempIdSet[id] then nuevaLista[#nuevaLista + 1] = id end
        end
        itemsTab.itemOrderList = nuevaLista
      end
    end
    if modificoAlgo then
      contextos = {}
      recalcular()
    end
  end)
  if not okRest then
    -- Si la restauración fallase, forzamos recarga limpia en la siguiente petición.
    buildCargada = nil
  end

  if not okSim then
    error(tostring(errSim))
  end

  return {
    base = base,
    despues = despues,
    aplicados = aplicados,
    retirados = retirados,
    incidencias = incidencias,
    completa = not huboBloqueoEntrada,
    habilidad = habilidadBase,
  }
end

-- Compatibilidad con la orden previa evaluar_conjunto: delega en simularEquipo.
local function evaluarConjunto(peticion)
  local huecos = type(peticion.huecos) == "table" and peticion.huecos or {}
  local cambios = {}
  for hueco, texto in pairs(huecos) do
    if type(texto) == "string" and texto ~= "" then
      cambios[hueco] = { accion = "equipar", texto = texto }
    end
  end
  local res = simularEquipo({ cambios = cambios, setArmas = peticion.setArmas })
  return {
    base = res.base,
    despues = res.despues,
    aplicados = #res.aplicados,
    retirados = res.retirados,
    incidencias = res.incidencias,
    completa = res.completa,
    habilidad = res.habilidad,
  }
end

-- Calcula el peso (score) de cada notable candidato de una Timeless Jewel sobre la build activa.
local function puntuarTimeless(prio, dpsPct, ehpPct)
  if prio == "dps" then return dpsPct
  elseif prio == "ehp" then return ehpPct
  else return dpsPct * 0.6 + ehpPct * 0.4 end
end

local function conModsTemporales(stats, quitarIds, fn)
  local cfg = build and build.configTab
  local prev = cfg and cfg.input and cfg.input.customMods or ""
  local extra = type(stats) == "table" and table.concat(stats, "\n") or ""
  if cfg and cfg.input and extra ~= "" then
    cfg.input.customMods = (prev ~= "" and (prev .. "\n") or "") .. extra
    pcall(function() cfg:BuildModList() end)
  end
  local quitar = nil
  if type(quitarIds) == "table" and #quitarIds > 0 and build.spec and build.spec.nodes then
    quitar = {}
    for _, nid in ipairs(quitarIds) do
      local nodo = build.spec.nodes[tonumber(nid)] or build.spec.nodes[tostring(nid)]
      if nodo and build.spec.allocNodes and build.spec.allocNodes[nodo.id] then
        quitar[nodo] = true
      end
    end
  end
  local ok, res = pcall(fn, quitar)
  if cfg and cfg.input and extra ~= "" then
    cfg.input.customMods = prev
    pcall(function() cfg:BuildModList() end)
  end
  if not ok then return nil end
  return res
end

local function timelessPesos(peticion)
  local prio = peticion.prioridad or "equilibrado"
  local candidatos = type(peticion.candidatos) == "table" and peticion.candidatos or {}
  local ctx = contextoHueco("")
  local dpsBase = valorDps(ctx.base)
  local ehpBase = ctx.base.TotalEHP or 0
  local pesos = {}
  for _, c in ipairs(candidatos) do
    if type(c) == "table" and type(c.name) == "string" and type(c.stats) == "table" and #c.stats > 0 then
      local st = conModsTemporales(c.stats, nil, function() return ctx.calc({}) end)
      if st then
        local dpsPct = pctCambio(dpsBase, valorDps(st))
        local ehpPct = pctCambio(ehpBase, st.TotalEHP or 0)
        pesos[c.name] = puntuarTimeless(prio, dpsPct, ehpPct)
      else
        pesos[c.name] = 0
      end
    end
  end
  return { prioridad = prio, pesos = pesos }
end

local function timelessEvaluar(peticion)
  local prio = peticion.prioridad or "equilibrado"
  local seeds = type(peticion.seeds) == "table" and peticion.seeds or {}
  local ctx = contextoHueco("")
  local base = copiarStats(ctx.base, false, STATS_PERSONAJE)
  local dpsBase = valorDps(ctx.base)
  local ehpBase = ctx.base.TotalEHP or 0
  local resultados = {}
  for i, s in ipairs(seeds) do
    local st = conModsTemporales(s.stats, s.originales, function(quitar)
      if quitar and next(quitar) ~= nil then
        return ctx.calc({ removeNodes = quitar })
      end
      return ctx.calc({})
    end)
    if st then
      local dpsPct = pctCambio(dpsBase, valorDps(st))
      local ehpPct = pctCambio(ehpBase, st.TotalEHP or 0)
      resultados[i] = {
        seed = s.seed,
        dpsPct = dpsPct,
        ehpPct = ehpPct,
        score = puntuarTimeless(prio, dpsPct, ehpPct),
      }
    else
      resultados[i] = { seed = s.seed, dpsPct = 0, ehpPct = 0, score = 0 }
    end
  end
  return { base = base, resultados = resultados }
end

for linea in io.lines() do
  local peticion = json.decode(linea)
  local ok, resultado = pcall(function()
    if type(peticion) ~= "table" then error(tr("petición no válida", "invalid request")) end
    if peticion.cmd == "mods" then return modsPosibles(peticion) end
    if peticion.cmd == "bases" then return listarBases() end
    if peticion.cmd == "fichas_gema" then return fichasPorNombre(peticion.nombres) end
    if peticion.cmd == "guia_pob" then return compararGuiaPob(peticion) end
    cargar(peticion.build, peticion.mtime, peticion.ajustes)
    if peticion.cmd == "build" then return { build = infoBuild() } end
    if peticion.cmd == "calculo" then return opcionesCalculo() end
    if peticion.cmd == "personaje" then return personaje() end
    if peticion.cmd == "impacto_equipo" then return impactoEquipo() end
    if peticion.cmd == "impacto_gema" then return impactoGema(peticion) end
    if peticion.cmd == "optimizador" then return optimizador(peticion) end
    if peticion.cmd == "evaluar_conjunto" then return evaluarConjunto(peticion) end
    if peticion.cmd == "simular_equipo" then return simularEquipo(peticion) end
    if peticion.cmd == "timeless_pesos" then return timelessPesos(peticion) end
    if peticion.cmd == "timeless_evaluar" then return timelessEvaluar(peticion) end
    if peticion.cmd == "delta" then return delta(peticion) end
    if peticion.cmd == "huecos" then return huecosMejora() end
    if peticion.cmd == "pesos" then return pesosMejora(peticion) end
    if peticion.cmd == "guia" then return compararGuia(peticion.guia) end
    if peticion.cmd == "guia_cambios" then
      local lista = {}
      for i, cambio in ipairs(peticion.cambios) do
        -- Uno que falle no deja sin los demás.
        local bien, r = pcall(cambioGuia, cambio)
        if not bien then print("cambio de la guía sin calcular: " .. tostring(r)) end
        lista[i] = bien and r or {}
      end
      return { cambios = lista }
    end
    if peticion.cmd == "planificador" then
      -- La build cargada queda cambiada, también si falla a medias: la siguiente petición la vuelve a leer.
      buildCargada = nil
      return aplicarPlanificador(peticion.guia)
    end
    error(tr("orden desconocida: ", "unknown command: ") .. tostring(peticion.cmd))
  end)
  if ok then responder(resultado) else responder({ error = tostring(resultado) }) end
end
