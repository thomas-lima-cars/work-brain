# Passo a passo — atualizar o "Acompanhamento Financeiro"

O painel é atualizado em 3 comandos, nesta ordem, em cerca de 5 minutos. O resultado é um único arquivo
HTML que substitui o anterior na pasta do SharePoint.

1. **Raspagem do Omie**: um navegador automatizado entra no Omie e exporta o relatório "Exibir todas"
   (todas as contas a receber) em Excel. Cerca de 3 minutos.
2. **Cache de comitentes**: lê as placas desse Excel e busca no banco da Cars2You qual loja anunciou cada
   veículo. Menos de 1 minuto.
3. **Dashboard**: lê o Excel, cruza com o banco e com a planilha de carteiras, grava o HTML e copia para o
   SharePoint. Cerca de 10 segundos.

Todos os comandos rodam no PowerShell, **na raiz desta pasta**. A configuração inicial (uma vez por
máquina) está no `CLAUDE.md`, seção "Primeira configuração".

## Antes de começar

| Item | Para que serve | Se faltar |
| --- | --- | --- |
| VPN corporativa ligada | O banco só é alcançável pela VPN | Etapa 2 falha; no painel, categoria "N/D" e comitente com o texto do Omie |
| Pasta `.perfil/` | Guarda a sessão do Omie e a confiança do dispositivo | O Omie pede código de segurança por e-mail |
| Arquivo `.env` | Usuário e senha do Omie (`powerbi@`) | A raspagem não loga |
| Arquivo `.env.db` | Acesso de leitura ao banco | Etapa 2 falha; categoria "N/D" |
| Planilha `carteiras-cars2you-*.xlsx` em Downloads | Liga cada cliente (CNPJ) ao consultor | Títulos com "Sem vendedor" |
| Pasta do SharePoint sincronizada no OneDrive | Destino do painel | O HTML fica só em `saida-real/` |

Confirme a VPN (deve responder `TcpTestSucceeded : True`):

```powershell
Test-NetConnection 10.0.2.163 -Port 3306
```

## Etapa 1 — Raspagem do Omie

```powershell
.\.venv\Scripts\python.exe extrair_contas_receber.py
```

Para mostrar a janela numa apresentação, rode antes (deixa o navegador visível e põe 0,4 s entre as ações):

```powershell
$env:OMIE_HEADLESS = "0"; $env:OMIE_SLOWMO = "400"
```

| Passo no terminal | O que acontece | Tempo (07/12/2026) |
| --- | --- | --- |
| 1/5 Abrindo Omie | O navegador abre com a sessão salva e entra sem pedir senha nem código | 15 s |
| 2/5 e 3/5 Abrindo "Exibir todas" | Fecha avisos da tela inicial e abre o relatório de todas as contas a receber | 15 s |
| 4/5 Aguardando o relatório | O Omie carrega a grade com todos os títulos; é o passo mais longo | 1 min 30 s |
| 5/5 Exportar | Clica em Exportar, escolhe "Planilha do Excel (XLSX)" e espera o download | 1 min |

O aviso "rodape 'registros' nao apareceu no prazo; seguindo" é normal. Terminou bem quando a última linha é
`SUCESSO:` com o caminho do `contas_a_receber_todas_AAAAMMDD_HHMMSS.xlsx`. O arquivo deve ter 36 colunas e
alguns milhares de linhas; muito menos linhas indica relatório exportado antes de carregar.

**Se o Omie pedir código de segurança:** pegue os 6 dígitos na caixa do `powerbi@`, digite na janela aberta
com "Lembrar deste dispositivo" marcado e clique em Validar. O script espera até 5 minutos e continua.

## Etapa 2 — Cache de comitentes (VPN)

```powershell
.\.venv\Scripts\python.exe atualizar_comitentes.py
```

Saída esperada (exemplo de 07/12/2026):

```
8642 placas distintas
no banco: 7754 placas · no cache: 7495 · fora (Multifrota/teste): 259 · sem cadastro: 888
cache: 7599 -> 7599 placas (0 com comitente alterado)
```

- **sem cadastro**: placas que não existem no banco; o comitente delas fica como está no Omie.
- **fora (Multifrota/teste)**: ficam fora do cache de propósito.
- **com comitente alterado**: deve ser 0 ou perto disso; número alto merece conferência.

Na primeira execução numa máquina nova o cache é criado do zero ("cache: 0 -> ...").

## Etapa 3 — Gerar o dashboard e publicar

```powershell
.\.venv\Scripts\python.exe gerar_dashboard.py
```

| Linha do log | O que significa | Resultado em 07/12/2026 |
| --- | --- | --- |
| `títulos · total a receber` | Tamanho da carteira em aberto (a vencer e atrasados, serviços prestados, 2026+) | 108 títulos · R$ 290.443 |
| `categoria do veiculo` | Títulos com categoria Leve ou Pesado pelo banco | 104 de 108 |
| `comitente (anunciante em sistema)` | Títulos que acharam a loja no cache da etapa 2 | 102 de 108 |
| `carteira: usando ...` | Qual planilha de carteiras foi usada | a de 21/10 |
| `consultor` | Títulos com consultor pela planilha de carteiras | 96 de 108 |
| `funil` | Recebidos no ano, por faixa de atraso | 1.249 (809 no prazo) |
| `cancelamento` | Taxas de cancelamento e o valor em aberto | 58 · R$ 60.678 em aberto |
| `SharePoint (OneDrive) ->` | Caminho da cópia publicada | pasta "... - Acompanhamento financeiro" |

O arquivo fica em `saida-real/Acompanhamento Financeiro.html` e na pasta sincronizada do SharePoint; o
OneDrive envia para a nuvem em seguida. Para gerar sem publicar: `$env:DASHBOARD_SKIP_SP = "1"`.

Se só a planilha de carteiras ou a VPN mudou, rode só esta etapa: ela reaproveita o Excel já baixado.

## Conferência dos números

Compare o log da etapa 3 com o da atualização anterior antes de divulgar.

- **Carteira:** a quantidade costuma variar pouco. Em 07/12 eram 108 títulos (109 em 03/12), mas o valor
  subiu de R$ 111.103 para R$ 290.443 por causa de um único título de R$ 176.790. Valores fora do padrão
  dos serviços (em geral R$ 1 mil a R$ 2,5 mil por título) devem ser confirmados com o financeiro.
- **Categoria e comitente:** acima de 90% dos títulos. Queda forte = VPN desligada.
- **Consultor:** cai quando a planilha de carteiras está velha.
- **Funil:** o total de recebidos só cresce ao longo do ano. Se diminuir, a raspagem veio incompleta: rode a
  etapa 1 de novo.

Por fim, abra o painel pelo link do SharePoint e confira se a carteira mostra o mesmo total do log.

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| Para em "ACAO MANUAL: digite o codigo" | O Omie pediu código de segurança (2FA) | Digitar o código do e-mail `powerbi@` na janela, com "Lembrar" marcado, e Validar |
| Volta para a tela de login | Sessão derrubada por outro login do `powerbi@` | Fechar o outro acesso e rodar de novo |
| Para no passo 2 ou 3: "item não apareceu" | O Omie demorou a carregar a tela inicial | Rodar de novo (o script já recarrega até 3 vezes) |
| Timeout na etapa 2 | VPN desligada | Ligar a VPN e rodar as etapas 2 e 3 |
| Categoria "N/D" no painel | Banco fora de alcance | Ligar a VPN e rodar só a etapa 3 |
| Muitos "Sem vendedor" | Planilha de carteiras ausente ou antiga | Baixar a nova para Downloads e rodar só a etapa 3 |

Quando a raspagem falha, o script salva capturas de tela em `debug/` com o passo em que parou.

## Regras de segurança

- **Nunca apagar a pasta `.perfil/`.**
- **Não rodar a raspagem várias vezes seguidas para testar** (o Omie pede 2FA quando vê risco).
- **Não logar com o `powerbi@` em outro lugar** enquanto a raspagem roda: a sessão é única.
- `downloads/`, `saida-real/`, `debug/`, `.env` e `.env.db` têm dados financeiros e credenciais: não
  compartilhar nem versionar.
