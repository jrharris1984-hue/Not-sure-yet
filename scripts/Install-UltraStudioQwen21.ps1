param(
    [string]$ModelsRoot = 'G:\Comfy.ui\models',
    [string]$ComfyUIUrl = 'http://127.0.0.1:8188',
    [string]$StudioUrl = 'http://127.0.0.1:3013',
    [switch]$SkipStudioRegistration
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ComfyUIUrl = $ComfyUIUrl.TrimEnd('/')
$StudioUrl = $StudioUrl.TrimEnd('/')
$ModelsRoot = [IO.Path]::GetFullPath($ModelsRoot)

function Get-HuggingFaceModelFile {
    param([string]$Path)
    $repo = Invoke-RestMethod -Uri 'https://huggingface.co/api/models/Comfy-Org/Qwen-Image-2.1?blobs=true'
    $file = $repo.siblings | Where-Object { $_.rfilename -eq $Path } | Select-Object -First 1
    if (-not $file -or -not $file.lfs.sha256 -or -not $file.size -or -not $repo.sha) {
        throw "Hugging Face did not return verifiable metadata for $Path. No file was installed."
    }
    $encodedPath = ($Path.Split('/') | ForEach-Object { [Uri]::EscapeDataString($_) }) -join '/'
    return [pscustomobject]@{
        Path = $Path
        Name = [IO.Path]::GetFileName($Path)
        Bytes = [long]$file.size
        Sha256 = [string]$file.lfs.sha256
        Url = "https://huggingface.co/Comfy-Org/Qwen-Image-2.1/resolve/$($repo.sha)/$encodedPath"
    }
}

function Test-VerifiedModelFile {
    param([string]$Path, [long]$Bytes, [string]$Sha256)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $false }
    $item = Get-Item -LiteralPath $Path
    if ($item.Length -ne $Bytes) { return $false }
    Write-Host "Checking SHA-256: $Path (may take a few minutes)"
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -eq $Sha256
}

function Install-VerifiedModelFile {
    param([pscustomobject]$Model, [string]$Folder)
    New-Item -ItemType Directory -Path $Folder -Force | Out-Null
    $destination = Join-Path $Folder $Model.Name
    if (Test-VerifiedModelFile -Path $destination -Bytes $Model.Bytes -Sha256 $Model.Sha256) {
        Write-Host "Already installed and verified: $destination" -ForegroundColor Green
        return
    }

    if ((Test-Path -LiteralPath $destination -PathType Leaf)) {
        $quarantine = "$destination.unverified-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
        Move-Item -LiteralPath $destination -Destination $quarantine
        Write-Warning "Existing file did not match the official SHA-256 and was preserved as $quarantine"
    }

    $partial = "$destination.part"
    if ((Test-Path -LiteralPath $partial -PathType Leaf) -and (Get-Item -LiteralPath $partial).Length -gt $Model.Bytes) {
        $quarantine = "$partial.unverified-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
        Move-Item -LiteralPath $partial -Destination $quarantine
        Write-Warning "Oversized partial download was preserved as $quarantine"
    }

    Write-Host "Downloading $($Model.Name) ($([math]::Round($Model.Bytes / 1GB, 2)) GB). An interrupted download can be resumed by running this script again." -ForegroundColor Cyan
    & curl.exe --fail --location --retry 5 --retry-delay 3 --continue-at - --output $partial $Model.Url
    if ($LASTEXITCODE -ne 0 -and -not (Test-Path -LiteralPath $partial -PathType Leaf)) {
        throw "Download failed for $($Model.Name)."
    }
    if (-not (Test-VerifiedModelFile -Path $partial -Bytes $Model.Bytes -Sha256 $Model.Sha256)) {
        throw "Download did not pass size and SHA-256 verification. The partial file is preserved at $partial; run the script again to resume."
    }
    Move-Item -LiteralPath $partial -Destination $destination
    Write-Host "Installed and verified: $destination" -ForegroundColor Green
}

function Get-ComfyNodeInfo {
    param([string]$NodeName)
    try { return Invoke-RestMethod -Uri "$ComfyUIUrl/object_info/$NodeName" -TimeoutSec 20 }
    catch { return $null }
}

if (-not (Get-Command curl.exe -ErrorAction SilentlyContinue)) { throw 'curl.exe was not found. Use Windows 10/11 with its built-in curl.exe.' }
if (-not (Test-Path -LiteralPath $ModelsRoot -PathType Container)) {
    New-Item -ItemType Directory -Path $ModelsRoot -Force | Out-Null
}

try { Invoke-RestMethod -Uri "$ComfyUIUrl/system_stats" -TimeoutSec 8 | Out-Null }
catch { throw "ComfyUI is not responding at $ComfyUIUrl. Start ComfyUI, then rerun this script." }

$files = @(
    (Get-HuggingFaceModelFile 'diffusion_models/qwen_image_2.1_turbo_int8_convrot.safetensors'),
    (Get-HuggingFaceModelFile 'text_encoders/qwen3vl_8b_int8_convrot.safetensors'),
    (Get-HuggingFaceModelFile 'vae/qwen_image_2.1_vae_bf16.safetensors')
)
$folderByType = @{ diffusion_models = 'diffusion_models'; text_encoders = 'text_encoders'; vae = 'vae' }
$neededBytes = [long](($files | Where-Object { -not (Test-Path -LiteralPath (Join-Path (Join-Path $ModelsRoot $folderByType[$_.Path.Split('/')[0]]) $_.Name)) } | Measure-Object -Property Bytes -Sum).Sum)
$driveRoot = [IO.Path]::GetPathRoot($ModelsRoot)
$drive = [IO.DriveInfo]::new($driveRoot)
if ($drive.AvailableFreeSpace -lt ($neededBytes + 2GB)) {
    throw "Not enough free disk space on $driveRoot. Required for missing files plus 2 GB working space: $([math]::Round(($neededBytes + 2GB) / 1GB, 2)) GB; available: $([math]::Round($drive.AvailableFreeSpace / 1GB, 2)) GB."
}

foreach ($file in $files) {
    $folderName = $folderByType[$file.Path.Split('/')[0]]
    Install-VerifiedModelFile -Model $file -Folder (Join-Path $ModelsRoot $folderName)
}

$requiredNodes = @('UNETLoader','CLIPLoader','VAELoader','TextEncodeQwenImage21','EmptyLatentImage','RandomNoise','KSamplerSelect','ManualSigmas','CFGGuider','SamplerCustomAdvanced','VAEDecode','SaveImage')
$missingNodes = @($requiredNodes | Where-Object { -not (Get-ComfyNodeInfo $_) })
if ($missingNodes.Count -gt 0) {
    throw "The models are installed, but this ComfyUI version is missing required Qwen 2.1 nodes: $($missingNodes -join ', '). Update ComfyUI, restart it, then rerun this script."
}

$availableModels = @{
    diffusion_models = [string](Get-ComfyNodeInfo 'UNETLoader' | ConvertTo-Json -Depth 20 -Compress)
    text_encoders = [string](Get-ComfyNodeInfo 'CLIPLoader' | ConvertTo-Json -Depth 20 -Compress)
    vae = [string](Get-ComfyNodeInfo 'VAELoader' | ConvertTo-Json -Depth 20 -Compress)
}
foreach ($file in $files) {
    $folderName = $folderByType[$file.Path.Split('/')[0]]
    if ($availableModels[$folderName] -notlike "*$($file.Name)*") {
        throw "ComfyUI is running but has not indexed $($file.Name). Restart ComfyUI so it scans the new model files, then rerun this script."
    }
}

$workflowPath = Join-Path $PSScriptRoot '..\backend\seed_workflows\qwen_image_21_turbo_t2i.json'
$workflowPath = [IO.Path]::GetFullPath($workflowPath)
if (-not (Test-Path -LiteralPath $workflowPath -PathType Leaf)) { throw "Bundled Studio workflow graph is missing: $workflowPath" }
$graph = Get-Content -LiteralPath $workflowPath -Raw | ConvertFrom-Json
$graphJson = $graph | ConvertTo-Json -Depth 100 -Compress

if (-not $SkipStudioRegistration) {
    $health = $null
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        try {
            $candidate = Invoke-RestMethod -Uri "$StudioUrl/api/health" -TimeoutSec 5
            if ($candidate.ok -and $candidate.mongo) { $health = $candidate; break }
        } catch {}
        Start-Sleep -Seconds 3
    }
    if (-not $health) { throw "Ultra Studio is not healthy at $StudioUrl. Start the Studio 3 production stack, then rerun this script." }
    $payload = @{
        id = 'qwen-image-2.1-turbo-t2i'
        name = 'Qwen Image 2.1 Turbo · Text to Image'
        kind = 'image'
        json_str = $graphJson
        positive_node_id = '4'
        negative_node_id = ''
        notes = 'Official Qwen Image 2.1 Turbo INT8 ConvRot model. Fixed 8-step schedule, Euler, CFG 1. Start at 1024 × 1024. Prompt enhancer omitted.'
    } | ConvertTo-Json -Depth 100
    $registered = Invoke-RestMethod -Uri "$StudioUrl/api/workflows" -Method Post -ContentType 'application/json' -Body ([Text.Encoding]::UTF8.GetBytes($payload)) -TimeoutSec 30
    Write-Host "Registered in Ultra Studio: $($registered.name) (id: $($registered.id))" -ForegroundColor Green
}

Write-Host ''
Write-Host 'Qwen Image 2.1 Turbo setup is complete.' -ForegroundColor Green
Write-Host "Models: $ModelsRoot"
Write-Host "Studio: $StudioUrl"
Write-Host 'Refresh the workflow library in Ultra Studio and choose “Qwen Image 2.1 Turbo · Text to Image”.'
Write-Host 'The optional prompt-enhancer encoder was intentionally skipped. It adds another ~8.8 GB download and is not required for generation.'
