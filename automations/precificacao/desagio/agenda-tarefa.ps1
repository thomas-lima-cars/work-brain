<#
  Registra (ou atualiza) a tarefa do Windows que roda o relatorio Estoque e precificacao
  todo dia as 7h. Rodar uma vez, como o proprio usuario (sem admin):

    powershell -NoProfile -ExecutionPolicy Bypass -File agenda-tarefa.ps1

  - Dispara as 7h e em todo logon do usuario. O logon cobre o PC que reiniciou sem ninguem logar
    (05 a 07/12/2026 ficaram sem rodada: o StartWhenAvailable nao recuperou). O roda-diaria.ps1
    sai sem fazer nada se o relatorio do dia ja foi gravado.
  - So roda com o usuario logado: a VPN e o ambiente do Python sao da sessao dele.
  - O roda-diaria.ps1 espera a VPN por ate 12 h; o limite da tarefa e 13 h.
#>
$nome = 'Estoque e precificacao'
$script = Join-Path $PSScriptRoot 'roda-diaria.ps1'
# conhost --headless: com o Windows Terminal como terminal padrao, o -WindowStyle Hidden nao esconde
# a janela, e fecha-la mata a rodada (07/12/2026: saiu com 0xC000013A no meio da coleta de laudos)
$acao = New-ScheduledTaskAction -Execute 'conhost.exe' `
  -Argument ('--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $script + '"') `
  -WorkingDirectory $PSScriptRoot
$usuario = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$gatilho = @(
  (New-ScheduledTaskTrigger -Daily -At '07:00'),
  (New-ScheduledTaskTrigger -AtLogOn -User $usuario)
)
$config = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Hours 13) -MultipleInstances IgnoreNew
$quem = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $nome -Action $acao -Trigger $gatilho -Settings $config -Principal $quem `
  -Description 'Estoque e precificacao (work-brain), as 7h e no logon (pula se o relatorio do dia ja saiu): dados incrementais das duas bases, laudos novos, modelo de desagio, relatorio HTML, envio ao n8n (Receber Estudos) que grava na pasta Estudos do SharePoint. Espera a VPN por ate 12 h. Log em dados/rodadas.log.' -Force |
  Select-Object TaskName, State
