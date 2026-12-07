<#
  Estoque e precificacao: rodada diaria no PC do Thomas (pedido de 03/12/2026).

  Por que no PC e nao no n8n: o n8n Cloud fica fora da VPC e so alcanca a Cars2You pelo MCP; a
  Dealers so responde pela conexao direta, com a VPN ligada (acessos.md). E o laudo e lido aqui
  (PDF e OCR do Windows), o que o n8n nao faz.

  O que faz:
    1. espera a VPN: testa as duas bases a cada 15 min, por ate 12 h;
    2. dados.py      vendas (so os ultimos 60 dias relidos), estoque, futuros e so cadastrados;
       fase1_coleta  so os laudos novos (os ja lidos ficam no indice)          } se falharem, o relatorio
       fase1_ocr     so os laudos escaneados novos                            } sai com os laudos de antes
       producao.py   re-treino, estoque, avaliacao (mes fechado vem do cache)
       monta-relatorio.js
    3. envia o HTML ao workflow Receber Estudos do n8n (automations/n8n-sdk/receber-estudos/), que
       grava em Estudos/estoque-precificacao.html no SharePoint (site N8N). Endereco e token em
       ~/.estudos-n8n.env (URL=..., TOKEN=...), fora do repo.

  Uso:  powershell -NoProfile -ExecutionPolicy Bypass -File roda-diaria.ps1 [-SemEnvio] [-Forcar]
  Log:  dados/rodadas.log (fora do git). Sai com codigo 0 so quando o SharePoint confirmou a gravacao.

  A tarefa dispara as 7h e em todo logon (07/12: depois de um reinicio sem logon, o "rodar quando
  possivel" nao recuperou 05 a 07/12). Se o relatorio do dia ja foi gravado, a rodada sai sem fazer
  nada (codigo 0); -Forcar roda mesmo assim.
#>
param(
  [int]$EsperaMaxHoras = 12,
  [int]$IntervaloMin = 15,
  [switch]$SemEnvio,
  [switch]$Forcar
)

$ErrorActionPreference = 'Continue'
$pasta = $PSScriptRoot
$raiz = (Resolve-Path (Join-Path $pasta '..\..\..')).Path
$cons = Join-Path $pasta '..\conservacao'
New-Item -ItemType Directory -Force (Join-Path $pasta 'dados') | Out-Null
$log = Join-Path $pasta 'dados\rodadas.log'
$html = Join-Path $pasta 'dados\estoque-precificacao.html'
$env:PYTHONIOENCODING = 'utf-8'
$env:PYTHONUTF8 = '1'
$env:PYTHONWARNINGS = 'ignore'

function Write-Log([string]$msg) {
  ('{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $msg) | Out-File -FilePath $log -Append -Encoding utf8
}

function Invoke-Passo([string]$nome, [string]$exe, [string[]]$argumentos) {
  Write-Log ('> ' + $nome)
  $ini = Get-Date
  & $exe @argumentos 2>&1 | ForEach-Object { '    ' + $_ } | Out-File -FilePath $log -Append -Encoding utf8
  $codigo = $LASTEXITCODE
  Write-Log ('  ' + $nome + ': codigo ' + $codigo + ', ' + [int]((Get-Date) - $ini).TotalSeconds + ' s')
  return $codigo
}

function Test-Bases {
  foreach ($b in @('dealers', 'cars2you')) {
    & python (Join-Path $raiz 'automations\bancos\consulta.py') --testar --base $b *> $null
    if ($LASTEXITCODE -ne 0) { return $b }
  }
  return $null
}

Set-Location $raiz
if (-not $SemEnvio -and -not $Forcar -and (Test-Path -LiteralPath $log)) {
  $hoje = '{0:yyyy-MM-dd}' -f (Get-Date)
  if (Select-String -LiteralPath $log -SimpleMatch -Pattern ($hoje + ' ') | Where-Object { $_.Line -like '*OK: SharePoint*' }) {
    Write-Log 'relatorio de hoje ja gravado; nada a fazer (use -Forcar para rodar de novo)'
    exit 0
  }
}
Write-Log '=== rodada diaria'

$cfg = @{}
if (-not $SemEnvio) {
  $envArq = Join-Path $env:USERPROFILE '.estudos-n8n.env'
  if (Test-Path -LiteralPath $envArq) {
    Get-Content -LiteralPath $envArq | Where-Object { $_ -match '^\s*([A-Z_]+)\s*=\s*(.+?)\s*$' } | ForEach-Object { $cfg[$Matches[1]] = $Matches[2] }
  }
  if (-not $cfg['URL'] -or -not $cfg['TOKEN']) {
    Write-Log ('ERRO: faltam URL e TOKEN em ' + $envArq)
    exit 2
  }
}

# 1. espera a VPN
$limite = (Get-Date).AddHours($EsperaMaxHoras)
while ($true) {
  $falhou = Test-Bases
  if (-not $falhou) { Write-Log 'bancos ok (VPN ligada)'; break }
  if ((Get-Date) -ge $limite) {
    Write-Log ('ERRO: a base ' + $falhou + ' nao respondeu em ' + $EsperaMaxHoras + ' h (VPN desligada?). Relatorio nao atualizado.')
    exit 3
  }
  Write-Log ('base ' + $falhou + ' sem resposta (VPN desligada?); nova tentativa em ' + $IntervaloMin + ' min')
  Start-Sleep -Seconds ($IntervaloMin * 60)
}

# 2. pipeline (o 3o item diz se o passo bloqueia: a coleta de laudos nao bloqueia)
$passos = @(
  @('dados.py', 'python', @((Join-Path $pasta 'dados.py')), $true),
  @('fase1_coleta.py (laudos novos)', 'python', @((Join-Path $cons 'fase1_coleta.py'), '--entrada', 'alvo'), $false),
  @('fase1_ocr.py (escaneados novos)', 'python', @((Join-Path $cons 'fase1_ocr.py'), '--entrada', 'alvo'), $false),
  @('producao.py', 'python', @((Join-Path $pasta 'producao.py')), $true),
  @('monta-relatorio.js', 'node', @((Join-Path $pasta 'monta-relatorio.js')), $true)
)
foreach ($p in $passos) {
  $c = Invoke-Passo $p[0] $p[1] $p[2]
  if ($c -ne 0) {
    if ($p[3]) { Write-Log ('ERRO: ' + $p[0] + ' falhou; o relatorio do destino ficou como estava.'); exit 4 }
    Write-Log ('AVISO: ' + $p[0] + ' falhou; o relatorio sai com os laudos lidos ate a rodada anterior.')
  }
}

$arq = Get-Item -LiteralPath $html -ErrorAction SilentlyContinue
if (-not $arq -or $arq.LastWriteTime -lt (Get-Date).AddMinutes(-30)) {
  Write-Log 'ERRO: o HTML nao foi gerado agora; nada enviado.'
  exit 5
}
if ($SemEnvio) { Write-Log ('OK (sem envio): ' + $html + ', ' + [int]($arq.Length / 1KB) + ' KB'); exit 0 }

# 3. envia ao n8n, que grava no SharePoint
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$destino = $cfg['URL'] + '?estudo=estoque-precificacao'
# 2 tentativas: em 04/12 a 1a voltou 500 porque o token do SharePoint na credencial do n8n tinha
# expirado (401 expiredToken); a recusa faz o n8n renovar e a 2a, 30 s depois, gravou.
$r = $null
foreach ($tentativa in 1..2) {
  try {
    $r = Invoke-RestMethod -Method Post -Uri $destino -InFile $html -ContentType 'application/octet-stream' `
      -Headers @{ 'x-estudo-token' = $cfg['TOKEN'] } -TimeoutSec 300 -ErrorAction Stop
    break
  } catch {
    Write-Log ('envio ' + $tentativa + ' falhou: ' + $_.Exception.Message)
    if ($tentativa -eq 2) { Write-Log 'ERRO: o n8n nao gravou nas 2 tentativas.'; exit 6 }
    Start-Sleep -Seconds 30
  }
}
if (-not $r -or -not $r.ok) {
  Write-Log ('ERRO: o n8n nao confirmou a gravacao (token errado, workflow desligado ou estudo fora da lista?). Resposta: ' + ($r | ConvertTo-Json -Compress))
  exit 7
}
Write-Log ('OK: SharePoint ' + $r.caminho + ', ' + [int]($r.gravados / 1KB) + ' KB, ' + $r.gravado_em)
exit 0
