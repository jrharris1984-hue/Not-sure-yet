param([string]$DataDir = "$env:LOCALAPPDATA\UltraStudio\data")
$ErrorActionPreference = 'Stop'

function Find-Ollama {
  $candidates = @(
    "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe",
    "$env:ProgramFiles\Ollama\ollama.exe"
  )
  return $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}

$ollama = Find-Ollama
if (-not $ollama -and (Get-Command winget -ErrorAction SilentlyContinue)) {
  winget install --id Ollama.Ollama --exact --accept-source-agreements --accept-package-agreements
  $ollama = Find-Ollama
}
if ($ollama) { Start-Process -FilePath $ollama -ArgumentList 'serve' -WindowStyle Hidden }

$comfy = "$env:LOCALAPPDATA\Programs\Comfy Desktop\Comfy Desktop.exe"
if (-not (Test-Path -LiteralPath $comfy) -and (Get-Command winget -ErrorAction SilentlyContinue)) {
  Write-Host 'Comfy Desktop was not found. Install it from the official ComfyUI desktop installer, then run Ultra Studio again.'
} elseif (Test-Path -LiteralPath $comfy) {
  Start-Process -FilePath $comfy -WindowStyle Hidden
}

New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
Write-Host 'Ultra Studio local services configured.'
