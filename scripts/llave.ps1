# Creates the key that signs Cardomen's updates and puts the private half on the clipboard for GitHub.
# The public half goes into src-tauri\tauri.conf.json.
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

$repo = "renasarenasalt/cardomen"
$config = (Resolve-Path "src-tauri\tauri.conf.json").Path
$keyFile = Join-Path $HOME ".tauri\cardomen.key"
$text = [IO.File]::ReadAllText($config)

if (-not (Test-Path $keyFile)) {
    if ($text -notmatch '"pubkey": ""') {
        Write-Host "Este proyecto ya tiene llave y no esta en esta PC. Copia tu respaldo a $keyFile." -ForegroundColor Red
        exit 1
    }
    if (-not (Test-Path "node_modules\@tauri-apps\cli")) { npm.cmd install }
    New-Item -ItemType Directory -Force (Split-Path $keyFile) | Out-Null
    npx.cmd tauri signer generate --ci -w $keyFile
    if ($LASTEXITCODE -ne 0) { Write-Host "No se pudo crear la llave." -ForegroundColor Red; exit 1 }
}

$public = ([IO.File]::ReadAllText("$keyFile.pub")).Trim()
$text = $text -replace '"pubkey": "[^"]*"', ('"pubkey": "' + $public + '"')
[IO.File]::WriteAllText($config, $text, (New-Object Text.UTF8Encoding $false))

Set-Clipboard -Value ([IO.File]::ReadAllText($keyFile)).Trim()
Start-Process "https://github.com/$repo/settings/secrets/actions/new"
Write-Host ""
Write-Host "Se abrio GitHub en tu navegador. En esa pagina:"
Write-Host "  Name:    TAURI_SIGNING_PRIVATE_KEY"
Write-Host "  Secret:  pega con Ctrl+V"
Write-Host "  Pulsa 'Add secret'."
Write-Host ""
Write-Host "Guarda tambien una copia de $keyFile en un lugar seguro."
Read-Host "Cuando lo hayas guardado, pulsa Enter para borrar la llave del portapapeles"
Set-Clipboard -Value " "
