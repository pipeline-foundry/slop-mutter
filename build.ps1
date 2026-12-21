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
    Copy-Item (Join-Path $root 'content.js') (Join-Path $d 'content.js')
    Copy-Item (Join-Path $root 'content.css') (Join-Path $d 'content.css')
    Copy-Item (Join-Path $root 'icons') (Join-Path $d 'icons') -Recurse
}
Copy-Item (Join-Path $root 'manifest.json') (Join-Path $firefoxDir 'manifest.json')
Copy-Item (Join-Path $root 'chrome\manifest.json') (Join-Path $chromeDir 'manifest.json')

foreach ($pkg in @(
    @{ Dir = $firefoxDir; Zip = (Join-Path $dist 'slop-mutter-firefox.zip') },
    @{ Dir = $chromeDir;  Zip = (Join-Path $dist 'slop-mutter-chrome.zip') }
)) {
    if (Test-Path $pkg.Zip) { Remove-Item -Force $pkg.Zip }
    Compress-Archive -Path (Join-Path $pkg.Dir '*') -DestinationPath $pkg.Zip
    $len = (Get-Item $pkg.Zip).Length
    Write-Host "$($pkg.Zip) ($len bytes)"
}
Write-Host 'Build complete.'
