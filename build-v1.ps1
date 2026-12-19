# Cutbox — script de build V1 portable (Windows).
# Produit Cutbox-V1-win/ prêt à zipper pour GitHub Releases.
# Usage :  powershell -ExecutionPolicy Bypass -File .\build-v1.ps1

$ErrorActionPreference = 'Stop'
$racine = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $racine

Write-Host "==> Build frontend (Vite)" -ForegroundColor Cyan
npm run build

Write-Host "==> Build Cutbox.exe release (Tauri)" -ForegroundColor Cyan
cargo build --release --manifest-path src-tauri/Cargo.toml

$sortie = Join-Path $racine 'Cutbox-V1-win'
if (Test-Path $sortie) { Remove-Item -Recurse -Force $sortie }

Write-Host "==> Assemblage du dossier portable" -ForegroundColor Cyan
New-Item -ItemType Directory -Path $sortie, "$sortie\bin", "$sortie\modeles-ia", "$sortie\cache", "$sortie\projets", "$sortie\charte" | Out-Null

Copy-Item "src-tauri\target\release\cutbox.exe" "$sortie\Cutbox.exe"
if (Test-Path 'bin') { Copy-Item 'bin\*' "$sortie\bin\" -Recurse -ErrorAction SilentlyContinue }
# ffplay.exe n'est pas utile
Remove-Item "$sortie\bin\ffplay.exe" -ErrorAction SilentlyContinue
if (Test-Path 'charte') { Copy-Item 'charte\*' "$sortie\charte\" -Recurse -ErrorAction SilentlyContinue }
if (Test-Path 'LISEZ-MOI.md') { Copy-Item 'LISEZ-MOI.md' "$sortie\LISEZ-MOI.md" }

Write-Host "==> Compression ZIP" -ForegroundColor Cyan
$zip = Join-Path $racine 'Cutbox-V1-win.zip'
if (Test-Path $zip) { Remove-Item $zip }
Compress-Archive -Path "$sortie\*" -DestinationPath $zip -CompressionLevel Optimal

$taille = [math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host "`n✓ Prêt : $zip ($taille Mo)" -ForegroundColor Green
Write-Host "  Uploade ce .zip dans Releases sur GitHub." -ForegroundColor Green
