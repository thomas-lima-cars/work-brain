# Roda o Acompanhamento Financeiro nesta maquina (work-brain).
#
#   .\roda.ps1                 API do Omie + comitentes + painel (publica no SharePoint)
#   .\roda.ps1 -SoPainel       pula a extracao: comitentes + painel com o ultimo arquivo
#   .\roda.ps1 -SemPublicar    gera so em saida-real/, sem copiar para o SharePoint
#   .\roda.ps1 -Raspagem       RESERVA: pega o Excel pelo navegador (login do powerbi@), se a API falhar
#
# Desde 24/12/2026 a fonte oficial e a API (chave em ~/.omie-api.env). O banco vem de
# ~/.omie-db.env, a menos que OMIE_DB_ENV ja esteja definido. Os dois ficam fora do repo.
# Precisa de VPN. A raspagem nao pode rodar varias vezes seguidas: o Omie pede 2FA quando
# ve risco (CLAUDE.md, regras de ouro).
param([switch]$SoPainel, [switch]$SemPublicar, [switch]$Raspagem)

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

if ($Raspagem) { $extrator = 'extrair_contas_receber.py'; $padrao = 'contas_a_receber_todas_*.xlsx' }
else { $extrator = 'extrair_api.py'; $padrao = 'api_contas_a_receber_*.xlsx' }

if (-not $SoPainel) {
    & $py $extrator
    if ($LASTEXITCODE -ne 0) { Write-Warning "$extrator falhou: nada foi publicado."; exit $LASTEXITCODE }
}
$xlsx = Get-ChildItem downloads -Filter $padrao | Sort-Object Name | Select-Object -Last 1
if (-not $xlsx) { Write-Warning "Nenhum $padrao em downloads/."; exit 4 }
& $py atualizar_comitentes.py $xlsx.FullName
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& $py gerar_dashboard.py $xlsx.FullName
exit $LASTEXITCODE
