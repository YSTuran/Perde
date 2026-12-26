param(
    [Parameter(Mandatory)]
    [ValidatePattern('^v[0-9]+\.[0-9]+\.[0-9]+$')]
    [string]$Tag
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$version = $Tag.Substring(1)
$commit = git -C $repo rev-parse --verify "refs/tags/${Tag}^{commit}"
if ($LASTEXITCODE -ne 0) { throw "Tag not found: $Tag" }
$epoch = git -C $repo show -s --format=%ct $commit
if ($LASTEXITCODE -ne 0) { throw "Cannot read the tag timestamp." }

$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$work = Join-Path $tempRoot ('perde-release-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
try {
    $source = Join-Path $work 'src'
    $snapshot = Join-Path $work 'source.zip'
    git -C $repo archive --format=zip "--output=$snapshot" $commit
    if ($LASTEXITCODE -ne 0) { throw 'Could not export the tagged source.' }
    [IO.Compression.ZipFile]::ExtractToDirectory($snapshot, $source)
    Push-Location -LiteralPath $source
    try {
        npm.cmd ci --include=dev --prefer-offline --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
        npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
    } finally { Pop-Location }

    $dist = Join-Path $source 'dist'
    $manifest = Get-Content -LiteralPath (Join-Path $dist 'manifest.json') -Raw | ConvertFrom-Json
    if ($manifest.version -cne $version) { throw 'Manifest and tag versions differ.' }

    $name = "perde-$version.zip"
    $archive = Join-Path $work $name
    $zip = [IO.Compression.ZipFile]::Open($archive, 'Create')
    try {
        $timestamp = [DateTimeOffset]::FromUnixTimeSeconds([long]$epoch)
        $files = Get-ChildItem -LiteralPath $dist -Recurse -File | Sort-Object FullName
        foreach ($file in $files) {
            $path = [IO.Path]::GetRelativePath($dist, $file.FullName).Replace('\', '/')
            $entry = $zip.CreateEntry($path)
            $entry.LastWriteTime = $timestamp
            $inputFile = $file.OpenRead()
            try {
                $stream = $entry.Open()
                try { $inputFile.CopyTo($stream) } finally { $stream.Dispose() }
            } finally { $inputFile.Dispose() }
        }
    } finally { $zip.Dispose() }

    $outDir = Join-Path $repo 'releases'
    [IO.Directory]::CreateDirectory($outDir) | Out-Null
    $dest = Join-Path $outDir $name
    $digest = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
    if (Test-Path -LiteralPath $dest) {
        if ((Get-FileHash -LiteralPath $dest).Hash -ne $digest) { throw "Different archive already exists: $dest" }
    } else {
        [IO.File]::Move($archive, $dest)
    }
    Write-Output "$Tag ($commit) -> $dest"
    Write-Output "SHA256 $digest"
} finally {
    $resolved = (Resolve-Path -LiteralPath $work).Path
    if ([IO.Path]::GetRelativePath($tempRoot, $resolved) -match '^perde-release-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $resolved -Force -Recurse
    }
}
