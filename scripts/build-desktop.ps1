param([switch]$SkipInstall)
$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

if (-not $SkipInstall) {
  Push-Location desktop
  npm install
  Pop-Location
}

$env:REACT_APP_BACKEND_URL = 'http://127.0.0.1:8013'
Push-Location frontend
corepack yarn build
Pop-Location

python -m pip install pyinstaller
Remove-Item -Recurse -Force desktop/backend-dist, desktop/build -ErrorAction SilentlyContinue
python -m PyInstaller --clean --noconfirm desktop/UltraStudioBackend.spec --distpath desktop/backend-dist --workpath desktop/build

Push-Location desktop
npm run dist
Pop-Location
Write-Host 'Desktop installer created in desktop/dist.'
