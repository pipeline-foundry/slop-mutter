# Builds dist/firefox and dist/chrome packages from the shared
# content.js/content.css/icons plus each browser's manifest, then zips
# both into submission-ready archives under dist\.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$dist = Join-Path $root 'dist'
$firefoxDir = Join-Path $dist 'firefox'
$chromeDir = Join-Path $dist 'chrome'

foreach ($d in @($firefoxDir, $chromeDir)) {
    if (Test-Path $d) { Remove-Item -Recurse -Force $d }
    New-Item -ItemType Directory -Force $d | Out-Null
    # Everything the manifests reference. icons.js is the shared glyph module
    # and fx-engine.js the physics engine; both load before content.js, so a
    # package that omits either ships a manifest pointing at missing files.
    foreach ($f in @('icons.js', 'fx-engine.js', 'content.js', 'content.css',
                     'popup.html', 'popup.css', 'popup.js')) {
        Copy-Item (Join-Path $root $f) (Join-Path $d $f)
    }
    Copy-Item (Join-Path $root 'icons') (Join-Path $d 'icons') -Recurse
}
Copy-Item (Join-Path $root 'manifest.json') (Join-Path $firefoxDir 'manifest.json')
Copy-Item (Join-Path $root 'chrome\manifest.json') (Join-Path $chromeDir 'manifest.json')

# Zip via the .NET API with explicit forward-slash entry names:
# Compress-Archive on Windows writes backslash names (icons\icon.png)
# that AMO's validator rejects as invalid file names.
Add-Type -AssemblyName System.IO.Compression.FileSystem
function New-DeployZip($dir, $zip) {
    if (Test-Path $zip) { Remove-Item -Force $zip }
    $archive = [System.IO.Compression.ZipFile]::Open($zip, 'Create')
    try {
        Get-ChildItem -Recurse -File $dir | ForEach-Object {
            $relative = $_.FullName.Substring($dir.Length + 1) -replace '\\', '/'
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $_.FullName, $relative) | Out-Null
        }
    } finally {
        $archive.Dispose()
    }
}
foreach ($pkg in @(
    @{ Dir = $firefoxDir; Zip = (Join-Path $dist 'slop-mutter-firefox.zip') },
    @{ Dir = $chromeDir;  Zip = (Join-Path $dist 'slop-mutter-chrome.zip') }
)) {
    New-DeployZip $pkg.Dir $pkg.Zip
    $len = (Get-Item $pkg.Zip).Length
    Write-Host "$($pkg.Zip) ($len bytes)"
}
Write-Host 'Build complete.'
