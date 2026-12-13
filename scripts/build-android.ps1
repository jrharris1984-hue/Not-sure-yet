param([string]$TailscaleStudioUrl = 'http://100.89.192.127:3013/create')
$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location (Join-Path $RepoRoot 'mobile')

$configPath = Join-Path (Get-Location) 'capacitor.config.ts'
$config = Get-Content -LiteralPath $configPath -Raw
$config = [regex]::Replace($config, "url: '[^']+'", "url: '$TailscaleStudioUrl'")
Set-Content -LiteralPath $configPath -Value $config -Encoding utf8

npm install
if (-not (Test-Path (Join-Path (Get-Location) 'android'))) { npx cap add android }
npx cap sync android
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
Set-Location (Join-Path (Get-Location) 'android')
& .\gradlew.bat assembleDebug
Write-Host "APK created at $((Join-Path (Get-Location) 'app\build\outputs\apk\debug\app-debug.apk'))"
