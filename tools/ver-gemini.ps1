# Muestra en vivo, de forma legible, lo que hace Gemini (agy) en una tarea.
# Uso (desde la raíz del repo):
#   powershell -ExecutionPolicy Bypass -File tools\ver-gemini.ps1            # el log de Gemini más reciente
#   powershell -ExecutionPolicy Bypass -File tools\ver-gemini.ps1 -Todos     # todos los logs a la vez
# Los logs los crea Claude al lanzar Gemini con --output-format stream-json en spikes\*\out\ y .colab\logs\

param([switch]$Todos)

$raiz = Split-Path -Parent $PSScriptRoot
$logs = @('spikes', '.colab') | ForEach-Object { Get-ChildItem -Path (Join-Path $raiz $_) -Recurse -Filter 'gemini-*.log' -ErrorAction SilentlyContinue } |
    Sort-Object LastWriteTime -Descending
if (-not $logs) { Write-Host 'No hay logs de Gemini todavia.'; exit }
if (-not $Todos) { $logs = @($logs[0]) }

function Format-Paso($linea, $nombre) {
    try { $e = $linea | ConvertFrom-Json } catch { return }
    $hora = Get-Date -Format 'HH:mm:ss'
    switch ($e.event) {
        'init'   { Write-Host "[$hora] [$nombre] Inicio de la tarea" -ForegroundColor Yellow }
        'result' {
            Write-Host "[$hora] [$nombre] TERMINADO ($([int]$e.duration_seconds) s)" -ForegroundColor Green
            if ($e.response) { Write-Host $e.response }
        }
        'step_update' {
            $s = $e.step_update
            if ($s.step_type -eq 'tool' -and $s.state -eq 'ACTIVE') {
                $p = $s.tool_info.parameters
                $arg = if ($p.Path) { $p.Path -replace '.*on-my-path[\\/]', '' } elseif ($p.TargetFile) { $p.TargetFile -replace '.*on-my-path[\\/]', '' } else { ($p | ConvertTo-Json -Compress -Depth 2) }
                if ($arg.Length -gt 110) { $arg = $arg.Substring(0, 110) + '...' }
                $color = if ($s.tool_name -match 'write|edit|replace|create') { 'Cyan' } else { 'Gray' }
                Write-Host "[$hora] [$nombre] $($s.tool_name): $arg" -ForegroundColor $color
            }
            elseif ($s.step_type -eq 'agent_response' -and $s.state -eq 'DONE') {
                Write-Host "[$hora] [$nombre] Gemini penso/escribio $([int]$s.duration_seconds) s ($($s.usage.output_tokens) tokens)" -ForegroundColor DarkYellow
            }
        }
    }
}

# Muestra lo ya escrito y después sigue en vivo (Ctrl+C para salir).
$jobs = foreach ($log in $logs) {
    $nombre = $log.BaseName -replace '^gemini-', ''
    Get-Content -Path $log.FullName -Encoding UTF8 | ForEach-Object { Format-Paso $_ $nombre }
    @{ Ruta = $log.FullName; Nombre = $nombre; Leidas = (Get-Content $log.FullName -Encoding UTF8).Count }
}
Write-Host '--- siguiendo en vivo (Ctrl+C para salir) ---' -ForegroundColor DarkGray
while ($true) {
    foreach ($j in $jobs) {
        $lineas = @(Get-Content -Path $j.Ruta -Encoding UTF8)
        if ($lineas.Count -gt $j.Leidas) {
            $lineas[$j.Leidas..($lineas.Count - 1)] | ForEach-Object { Format-Paso $_ $j.Nombre }
            $j.Leidas = $lineas.Count
        }
    }
    Start-Sleep -Milliseconds 700
}
