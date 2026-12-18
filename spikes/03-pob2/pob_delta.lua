-- Prueba 3: Path of Building PoE2 sin interfaz.
-- Carga una build guardada (.xml de la carpeta Builds de PoB2), equipa un item
-- (texto copiado del juego con Ctrl+C) en un hueco y muestra el cambio de stats.
--
-- Uso (desde la carpeta src de tu instalación de PoB2):
--   luajit <repo>/spikes/03-pob2/pob_delta.lua <build.xml> <item.txt> "<hueco>"
-- Huecos típicos: "Weapon 1", "Weapon 2", "Helmet", "Body Armour", "Gloves",
-- "Boots", "Amulet", "Ring 1", "Ring 2", "Belt".

local buildPath, itemPath, slotName = arg[1], arg[2], arg[3]
if not (buildPath and itemPath and slotName) then
  print("Uso: luajit pob_delta.lua <build.xml> <item.txt> \"<hueco>\"")
  os.exit(2)
end

local function readFile(path)
  local f = assert(io.open(path, "rb"), "no se puede abrir " .. path)
  local data = f:read("*a")
  f:close()
  return data
end

-- PoB espera sus módulos de runtime en el path.
package.path = package.path .. ";../runtime/lua/?.lua;../runtime/lua/?/init.lua"

-- lua-utf8 es un módulo en C que la LuaJIT normal no trae: si falta, se sustituye
-- por funciones de string (suficiente para calcular, como hace poe2-agent).
if not pcall(require, "lua-utf8") then
  package.preload["lua-utf8"] = function()
    return setmetatable({ charpattern = "[%z\1-\127\194-\244][\128-\191]*" }, { __index = string })
  end
end

arg = {}
dofile("HeadlessWrapper.lua")

local buildXml = readFile(buildPath)
local itemText = readFile(itemPath):gsub("\r\n", "\n")

loadBuildFromXML(buildXml, "prueba")
assert(build and build.calcsTab, "la build no se cargó: revisa el .xml")

local item = new("Item", itemText)
assert(item and item.base, "PoB no reconoce el item: revisa el texto copiado")
if item.NormaliseQuality then item:NormaliseQuality() end

local calcFunc, base = build.calcsTab:GetMiscCalculator()
local withItem = calcFunc({ repSlotName = slotName, repItem = item })

local stats = {
  "FullDPS", "TotalDPS", "CombinedDPS", "Life", "EnergyShield", "Mana", "Spirit",
  "Armour", "Evasion", "FireResist", "ColdResist", "LightningResist", "ChaosResist",
  "EffectiveMovementSpeedMod", "TotalEHP",
}

print(("Item: %s (%s) en %s"):format(item.name or "?", item.baseName or "?", slotName))
print(("%-28s %14s %14s %14s"):format("Stat", "Actual", "Con el item", "Cambio"))
local changed = 0
for _, key in ipairs(stats) do
  local a, b = base[key], withItem[key]
  if type(a) == "number" and type(b) == "number" then
    local d = b - a
    if math.abs(d) > 1e-6 then changed = changed + 1 end
    print(("%-28s %14.1f %14.1f %+14.1f"):format(key, a, b, d))
  end
end
print(("\nRESULTADO: OK (%d stats cambian)"):format(changed))
