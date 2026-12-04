[CmdletBinding()]
param(
    [string]$ComfyOutputDir = 'G:\Comfy.ui\output',
    [switch]$RollbackToTest
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$testCompose = Join-Path $repoRoot 'docker-compose.studio3-test.yml'
$productionCompose = Join-Path $repoRoot 'docker-compose.studio3-production.yml'
$expectedMongoVolume = 'ultra-studio3-test_studio3_test_mongo'
$expectedRenderVolume = 'ultra-studio3-test_studio3_test_renders'

function Invoke-Docker {
    param([Parameter(Mandatory)][string[]]$DockerArgs)
    & docker @DockerArgs
    if ($LASTEXITCODE -ne 0) {
        throw "Docker command failed (exit $LASTEXITCODE): docker $($DockerArgs -join ' ')"
    }
}

function Test-DockerVolume {
    param([Parameter(Mandatory)][string]$Name)
    & docker volume inspect $Name *> $null
    return $LASTEXITCODE -eq 0
}

if (-not (Test-Path $ComfyOutputDir -PathType Container)) {
    throw "ComfyUI output folder not found: $ComfyOutputDir"
}
if (-not (Test-Path $testCompose -PathType Leaf) -or -not (Test-Path $productionCompose -PathType Leaf)) {
    throw 'Run this script from the updated Not-sure-yet repository after pulling main.'
}
try { Invoke-Docker @('info') } catch { throw 'Docker Desktop must be running before promotion.' }

$mongoVolume = if ($env:STUDIO3_MONGO_VOLUME) { $env:STUDIO3_MONGO_VOLUME } else { $expectedMongoVolume }
$renderVolume = if ($env:STUDIO3_RENDER_VOLUME) { $env:STUDIO3_RENDER_VOLUME } else { $expectedRenderVolume }
foreach ($volume in @($mongoVolume, $renderVolume)) {
    if (-not (Test-DockerVolume $volume)) {
        throw "Required existing Studio 3 data volume is missing: $volume. Promotion stopped without creating an empty database."
    }
}

$env:COMFYUI_HOST_OUTPUT_DIR = (Resolve-Path $ComfyOutputDir).Path
$env:STUDIO3_MONGO_VOLUME = $mongoVolume
$env:STUDIO3_RENDER_VOLUME = $renderVolume
$env:STUDIO3_DB_NAME = if ($env:STUDIO3_DB_NAME) { $env:STUDIO3_DB_NAME } else { 'ultra_studio3_test' }

Push-Location $repoRoot
try {
    if ($RollbackToTest) {
        Invoke-Docker @('compose', '-p', 'ultra-studio3', '-f', $productionCompose, 'down')
        Invoke-Docker @('compose', '-p', 'ultra-studio3-test', '-f', $testCompose, 'up', '-d', '--build')
        Write-Host 'Test stack restored. Data volumes were preserved.'
        return
    }

    $backupRoot = Join-Path $repoRoot 'backups\ultra-studio3-production'
    $backupPath = Join-Path $backupRoot (Get-Date -Format 'yyyyMMdd-HHmmss')
    New-Item -ItemType Directory -Force -Path $backupPath | Out-Null

    # Stop the test containers cleanly before taking a byte-for-byte volume backup.
    Invoke-Docker @('compose', '-p', 'ultra-studio3-test', '-f', $testCompose, 'down')
    try {
        Invoke-Docker @('run', '--rm', '--volume', "${mongoVolume}:/source:ro", '--volume', "${backupPath}:/backup", 'alpine:3.22', 'sh', '-lc', 'tar -czf /backup/mongo-data.tar.gz -C /source .')
        Invoke-Docker @('run', '--rm', '--volume', "${renderVolume}:/source:ro", '--volume', "${backupPath}:/backup", 'alpine:3.22', 'sh', '-lc', 'tar -czf /backup/render-data.tar.gz -C /source .')
        foreach ($archive in @('mongo-data.tar.gz', 'render-data.tar.gz')) {
            $archivePath = Join-Path $backupPath $archive
            if (-not (Test-Path $archivePath -PathType Leaf) -or (Get-Item $archivePath).Length -eq 0) {
                throw "Backup verification failed: $archivePath"
            }
        }
    } catch {
        & docker compose -p ultra-studio3-test -f $testCompose up -d --build
        throw "Volume backup failed; the test stack was restarted. No volumes were deleted. $($_.Exception.Message)"
    }
    Write-Host "Verified MongoDB and render-volume backups: $backupPath"

    try {
        Invoke-Docker @('compose', '-p', 'ultra-studio3', '-f', $productionCompose, 'config', '--quiet')
        Invoke-Docker @('compose', '-p', 'ultra-studio3', '-f', $productionCompose, 'up', '-d', '--build')

        $ready = $false
        for ($attempt = 0; $attempt -lt 36; $attempt++) {
            try {
                $front = Invoke-RestMethod -Uri 'http://127.0.0.1:3013/healthz' -TimeoutSec 5
                $api = Invoke-RestMethod -Uri 'http://127.0.0.1:3013/api/health' -TimeoutSec 5
                if ($front -eq 'ok' -and $api.ok -and $api.mongo) { $ready = $true; break }
                Start-Sleep -Seconds 5
            } catch { Start-Sleep -Seconds 5 }
        }
        if (-not $ready) { throw 'Production health checks did not pass at http://127.0.0.1:3013.' }
        Write-Host 'Production app and MongoDB health checks passed at http://127.0.0.1:3013.'
        Write-Host 'The old Studio containers and their data were left untouched. Verify the app from your phone before removing legacy containers.'
    } catch {
        Write-Warning "Production smoke check failed: $($_.Exception.Message)"
        & docker compose -p ultra-studio3 -f $productionCompose down
        & docker compose -p ultra-studio3-test -f $testCompose up -d --build
        throw 'Production stack was stopped and the Studio 3 test stack was restarted. Both data volumes and the verified backup were preserved.'
    }
} finally {
    Pop-Location
}
