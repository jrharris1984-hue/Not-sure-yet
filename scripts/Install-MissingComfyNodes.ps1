[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateScript({ Test-Path -LiteralPath $_ -PathType Leaf })]
    [string]$WorkflowPath,

    [string]$ComfyRoot = 'G:\ComfyUI',
    [string]$ComfyUrl = 'http://127.0.0.1:8188',

    # Read-only by default. Add -Install to download packages from the Comfy Registry.
    [switch]$Install,

    # Optional Registry IDs for custom nodes that cannot be inferred from the workflow.
    [string[]]$RegistryPackage = @(),

    [ValidateRange(5, 120)]
    [int]$TimeoutSeconds = 20
)

$ErrorActionPreference = 'Stop'

# Known node-class to Registry-ID mappings. These override stale or incorrect
# cnr_id metadata saved inside some older workflow JSON files.
$knownNodePackages = @{
    'Power Lora Loader (rgthree)'       = 'rgthree-comfy'
    'Fast Groups Bypasser (rgthree)'    = 'rgthree-comfy'
    'Image Color Match'                 = 'was-node-suite-comfyui'
    'ImpactWildcardProcessor'           = 'comfyui-impact-pack'
    'Seed Generator (Image Saver)'      = 'comfyui-image-saver'
}

$knownUiOnlyNodes = @('Reroute', 'Note', 'MarkdownNote')

$knownPackageFolders = @{
    'rgthree-comfy'             = @('rgthree-comfy', 'rgthree-comfy-main')
    'was-node-suite-comfyui'    = @('was-node-suite-comfyui', 'was-node-suite-comfyui-main')
    'comfyui-impact-pack'       = @('ComfyUI-Impact-Pack', 'ComfyUI-Impact-Pack-main')
    'comfyui-image-saver'       = @('ComfyUI-Image-Saver', 'ComfyUI-Image-Saver-main')
}

function Get-WorkflowNodeRecords {
    param([object]$Document)

    $records = New-Object System.Collections.Generic.List[object]

    function Add-NodesFromContainer {
        param([object]$Container)
        if ($null -eq $Container) { return }
        foreach ($node in @($Container)) {
            if ($null -eq $node) { continue }
            $type = [string]$node.type
            $props = $node.properties
            $nodeName = $type
            if ($type -match '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$') {
                $savedName = [string]$props.'Node name for S&R'
                # UUID node types with no class-name property are embedded
                # subgraph instances; their actual nodes are in definitions.
                if ([string]::IsNullOrWhiteSpace($savedName)) { continue }
                $nodeName = $savedName
            }
            if ([string]::IsNullOrWhiteSpace($nodeName)) { continue }

            $records.Add([pscustomobject]@{
                Id = [string]$node.id
                Name = $nodeName
                Type = $type
                PackageHint = [string]$props.cnr_id
            })

        }
    }

    Add-NodesFromContainer -Container $Document.nodes
    foreach ($subgraph in @($Document.definitions.subgraphs)) {
        if ($null -ne $subgraph) { Add-NodesFromContainer -Container $subgraph.nodes }
    }

    # Keep one record per executable/custom node class.
    $records | Group-Object Name | ForEach-Object { $_.Group[0] }
}

function Test-ObjectInfoHasNode {
    param([object]$ObjectInfo, [string]$NodeName)
    if ($null -eq $ObjectInfo -or [string]::IsNullOrWhiteSpace($NodeName)) { return $false }
    return $null -ne $ObjectInfo.PSObject.Properties[$NodeName]
}

function Find-InstalledPackageFolder {
    param([string]$PackageId, [string]$CustomNodesPath)
    $candidateNames = @()
    if ($knownPackageFolders.ContainsKey($PackageId)) { $candidateNames = $knownPackageFolders[$PackageId] }
    if (-not (Test-Path -LiteralPath $CustomNodesPath -PathType Container)) { return $null }

    foreach ($candidate in $candidateNames) {
        $candidatePath = Join-Path $CustomNodesPath $candidate
        if (Test-Path -LiteralPath $candidatePath -PathType Container) { return $candidatePath }

        $disabledPath = Join-Path $CustomNodesPath ($candidate + '.disabled')
        if (Test-Path -LiteralPath $disabledPath -PathType Container) { return $disabledPath }

        $managerDisabledPath = Join-Path (Join-Path $CustomNodesPath '.disabled') $candidate
        if (Test-Path -LiteralPath $managerDisabledPath -PathType Container) { return $managerDisabledPath }
    }
    return $null
}

try {
    $resolvedWorkflow = (Resolve-Path -LiteralPath $WorkflowPath).Path
    $workflow = Get-Content -LiteralPath $resolvedWorkflow -Raw -Encoding UTF8 | ConvertFrom-Json
}
catch {
    Write-Error "Could not read workflow JSON '$WorkflowPath': $($_.Exception.Message)"
    exit 1
}

$workflowNodes = @(Get-WorkflowNodeRecords -Document $workflow)
if ($workflowNodes.Count -eq 0) {
    Write-Error 'No nodes were found in the workflow JSON.'
    exit 1
}

Write-Host 'ComfyUI workflow node check' -ForegroundColor Cyan
Write-Host "Workflow:  $resolvedWorkflow"
Write-Host "ComfyUI:   $ComfyUrl"
Write-Host "Comfy root: $ComfyRoot"
Write-Host "Nodes in workflow: $($workflowNodes.Count)"
Write-Host ''

try {
    $objectInfo = Invoke-RestMethod -Method Get -Uri "$($ComfyUrl.TrimEnd('/'))/object_info" -TimeoutSec $TimeoutSeconds
}
catch {
    Write-Error "Cannot reach ComfyUI's /object_info endpoint at '$ComfyUrl'. Start ComfyUI and retry. Details: $($_.Exception.Message)"
    exit 1
}

# comfy-cli --here treats ComfyRoot as the workspace and installs into its ComfyUI child.
# Support direct ComfyUI roots too, where main.py is in ComfyRoot itself.
$comfyWorkspacePath = Join-Path $ComfyRoot 'ComfyUI'
if (Test-Path -LiteralPath (Join-Path $ComfyRoot 'main.py') -PathType Leaf) {
    $comfyWorkspacePath = $ComfyRoot
}
$customNodesPath = Join-Path $comfyWorkspacePath 'custom_nodes'
$missingList = New-Object System.Collections.Generic.List[object]
foreach ($node in $workflowNodes) {
    if ($knownUiOnlyNodes -contains $node.Name) { continue }

    # Fast Groups Bypasser is a frontend extension, so it is checked by its
    # custom-node folder rather than /object_info (which lists server nodes).
    if ($node.Name -eq 'Fast Groups Bypasser (rgthree)') {
        if (-not (Find-InstalledPackageFolder -PackageId 'rgthree-comfy' -CustomNodesPath $customNodesPath)) {
            $missingList.Add($node)
        }
        continue
    }

    if (-not (Test-ObjectInfoHasNode -ObjectInfo $objectInfo -NodeName $node.Name)) {
        $missingList.Add($node)
    }
}
$missingNodes = $missingList.ToArray()
if ($missingNodes.Count -eq 0) {
    Write-Host 'All executable node classes in this workflow are available in the connected ComfyUI.' -ForegroundColor Green
    Write-Host 'This does not check models, LoRAs, VAE/text-encoder files, or custom frontend-only buttons.'
    exit 0
}

$packageByNode = @{}
$unmappedNodes = New-Object System.Collections.Generic.List[object]
foreach ($node in $missingNodes) {
    $packageId = $null
    if ($knownNodePackages.ContainsKey($node.Name)) {
        $packageId = $knownNodePackages[$node.Name]
    }
    elseif (-not [string]::IsNullOrWhiteSpace($node.PackageHint) -and $node.PackageHint -ne 'comfy-core') {
        $packageId = $node.PackageHint
    }

    if ($packageId) {
        if (-not $packageByNode.ContainsKey($node.Name)) { $packageByNode[$node.Name] = $packageId }
    }
    else {
        $unmappedNodes.Add($node)
    }
}

$packageCandidates = @($packageByNode.Values) + @($RegistryPackage)
$neededPackages = @($packageCandidates | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Sort-Object -Unique)
Write-Host 'Missing node classes:' -ForegroundColor Yellow
$missingNodes | Sort-Object Name | ForEach-Object {
    $pkg = $packageByNode[$_.Name]
    if ($pkg) { Write-Host "  $($_.Name)  ->  $pkg" }
    else { Write-Host "  $($_.Name)  ->  package not identified" }
}

if ($RegistryPackage.Count -gt 0) {
    Write-Host "Additional requested Registry packages: $($RegistryPackage -join ', ')"
}

if (-not $Install) {
    Write-Host ''
    Write-Host 'No files were changed. Review the packages above, then rerun with -Install to download the identified packages.' -ForegroundColor Cyan
    if ($unmappedNodes.Count -gt 0) {
        Write-Host 'For any unmapped class, find its Registry ID in ComfyUI Manager and pass it with -RegistryPackage <id>.' -ForegroundColor Yellow
    }
    exit 0
}

if ($neededPackages.Count -eq 0) {
    Write-Error 'No Registry packages could be identified. Nothing was downloaded.'
    exit 2
}

if (-not (Test-Path -LiteralPath $ComfyRoot -PathType Container)) {
    Write-Error "ComfyUI root '$ComfyRoot' does not exist. Pass the folder that contains the ComfyUI workspace."
    exit 1
}

$comfyCommand = Get-Command 'comfy' -ErrorAction SilentlyContinue
if ($null -eq $comfyCommand) {
    Write-Error 'The Comfy CLI command was not found. Install comfy-cli in a Python environment on PATH, or add its Scripts folder to PATH, then retry.'
    Write-Host 'Official CLI install guide: https://github.com/Comfy-Org/comfy-cli'
    exit 1
}

$installQueue = New-Object System.Collections.Generic.List[string]
foreach ($packageId in $neededPackages) {
    $folder = Find-InstalledPackageFolder -PackageId $packageId -CustomNodesPath $customNodesPath
    if ($folder) {
        Write-Warning "Package '$packageId' already has a folder at '$folder'. It may be failing to load; this script will not overwrite or reinstall it. Check the ComfyUI startup log."
    }
    else {
        $installQueue.Add($packageId)
    }
}

if ($installQueue.Count -eq 0) {
    Write-Host 'No package downloads were needed. Restart ComfyUI and inspect its startup log for the missing classes.' -ForegroundColor Yellow
    exit 0
}

Write-Host ''
Write-Host 'The following Registry packages will be installed:' -ForegroundColor Cyan
$installQueue | ForEach-Object { Write-Host "  $_" }
Write-Host 'Registry installs execute each package installer inside your ComfyUI environment.' -ForegroundColor Yellow

$failedPackages = New-Object System.Collections.Generic.List[string]
Push-Location $ComfyRoot
try {
    foreach ($packageId in $installQueue) {
        Write-Host "Installing $packageId ..." -ForegroundColor Cyan
        & $comfyCommand.Source --here node registry-install $packageId
        if ($LASTEXITCODE -ne 0) {
            $failedPackages.Add($packageId)
            Write-Warning "Comfy CLI failed installing '$packageId' with exit code $LASTEXITCODE."
        }
    }
}
finally {
    Pop-Location
}

Write-Host ''
if ($failedPackages.Count -gt 0) {
    Write-Host "Install failed for: $($failedPackages -join ', ')" -ForegroundColor Red
    exit 1
}

Write-Host 'Install commands completed.' -ForegroundColor Green
Write-Host 'Restart ComfyUI, then rerun this script without -Install to confirm node availability.'
Write-Host 'This script does not install the workflow’s checkpoint, text encoder, VAE, or LoRAs.'
