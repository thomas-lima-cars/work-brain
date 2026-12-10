# Roda o Acompanhamento Financeiro nesta maquina (work-brain), nas 3 etapas do pacote.
#
#   .\roda.ps1                 raspagem + comitentes + painel (publica no SharePoint)
#   .\roda.ps1 -SoPainel       pula a raspagem: comitentes + painel com o ultimo Excel
#   .\roda.ps1 -SemPublicar    gera so em saida-real/, sem copiar para o SharePoint
#
# O banco vem de ~/.omie-db.env (gerado de ~/.cars2you-db.env, fora do repo), a menos que
# OMIE_DB_ENV ja esteja definido. Precisa de VPN. Nao rodar a raspagem varias vezes seguidas:
# o Omie pede 2FA quando ve risco (CLAUDE.md, regras de ouro).
param([switch]$SoPainel, [switch]$SemPublicar)

Set-Location $PSScriptRoot
$py = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { Write-Error 'Falta o .venv: ver README.md, "Ambiente nesta maquina".'; exit 2 }
if (-not $env:OMIE_DB_ENV) { $env:OMIE_DB_ENV = Join-Path $HOME '.omie-db.env' }
if (-not (Test-Path $env:OMIE_DB_ENV)) { Write-Error "Falta o arquivo do banco: $($env:OMIE_DB_ENV)"; exit 2 }
if ($SemPublicar) { $env:DASHBOARD_SKIP_SP = '1' }
$env:PYTHONIOENCODING = 'utf-8'

$hostDb = ((Get-Content $env:OMIE_DB_ENV | Where-Object { $_ -match '^DB_HOST=' }) -replace '^DB_HOST=', '').Trim()
$portaDb = ((Get-Content $env:OMIE_DB_ENV | Where-Object { $_ -match '^DB_PORT=' }) -replace '^DB_PORT=', '').Trim()
if (-not $portaDb) { $portaDb = 3306 }
$vpn = (Test-NetConnection $hostDb -Port $portaDb -WarningAction SilentlyContinue).TcpTestSucceeded
if (-not $vpn) { Write-Warning 'Banco fora de alcance: ligue a VPN e rode de novo.'; exit 3 }

if (-not $SoPainel) {
    & $py extrair_contas_receber.py
    if ($LASTEXITCODE -ne 0) { Write-Warning 'Raspagem falhou: capturas em debug/.'; exit $LASTEXITCODE }
}
& $py atualizar_comitentes.py
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& $py gerar_dashboard.py
exit $LASTEXITCODE
