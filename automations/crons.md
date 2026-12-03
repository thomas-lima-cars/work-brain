# Crons — o que roda automaticamente

> Preenchido em 2026-09-03 a partir do inventário em `n8n-ambiente-cars2you.md` e dos docs
> em `n8n-flows/`. ⚠️ **Não validado contra o n8n ao vivo** — confirmar com
> `search_workflows({ projectId: "yAo7DiqDfz6XfXyv", limit: 200 })` antes de confiar.
>
> O relógio do n8n é **São Paulo**; o banco é **UTC**. Cron em hora de SP, sem conversão.

## Agendados

| Cron | Workflow | Frequência | Gera | Falha → como avisa |
|---|---|---|---|---|
| Radar de Estoque | `8fiTFsjWG9RQinz8` | **~7h** (visto no histórico: execução 70877 em 25/11/2026, modo trigger, 7h00–7h21). **Configuração do gatilho não conferida** — faltava nesta tabela até 25/11 | HTML no SharePoint (ver `n8n-sdk/rel-veiculos/README.md`) | ❓ sem alerta |
| Auditoria de Estoque por Loja | `vxyzWHfrcIR2gdsd` | Diário 08h | HTML por e-mail (Outlook) p/ lista fixa | ❓ sem alerta |
| Gatilho Fim de Evento IGA | `Vx8DTLJmho0OvSKJ` | `0 */10 16-19 * * 1-5` + sáb 12-15h | Dispara Relatório + Remanescentes + Planilha IGA | ❓ sem alerta |
| Gatilho Fim de Evento C6 | `PYCbGrJqV1a0u9hP` | `0 */10 16-23 * * 1-6` | Dispara relatório C6 | ❓ sem alerta |
| Pulso de Eventos no Ar | `20LeyMLjrAKeKVeS` | A cada 2h, 8h-20h, seg-sáb | Status no WhatsApp (Evolution) | ❓ sem alerta |
| IGA — Controle de cadastros diários | `DVpaCz02psdgKb5J` | Diário 08h | E-mail com cadastros do dia anterior | ❓ sem alerta |
| Lance Fácil BTB — cadastros diários | `oJPNgFxQZXQLDa06` | Diário | E-mail | ❓ sem alerta |
| Lance Fácil BTB Associados — cadastros diários | `K8XX09IOxufdhilb` | Diário | E-mail | ❓ sem alerta |
| C6 Lojista — Análise de base de cadastros | `f6Bw2iiuaWECy9Uz` (o `2ECmLRceNEgCCYyb` virou "[Legado]", inativo) | Diário 08h (conferido no n8n em 04/11/2026) | HTML da base do WL 43 por e-mail (13 pessoas) + WhatsApp (2). Código em `n8n-sdk/analise-base-c6-lojista/` | ❓ sem alerta; falha do WhatsApp marca o run como erro mesmo com o e-mail entregue |
| IGA — Análise de base de cadastros | `mgDSyxuO0Mzjkrfy` | Semanal | Análise grupo 10 / loja 594 | ❓ sem alerta |
| Painel de Eventos Cars2You | `cRChMwAnLYGRMesM` (projeto Cars2You) | `0 9-18 * * *` — de hora em hora, 9h às 18h, todo dia (fuso do workflow: America/Sao_Paulo), ativo desde 06/11/2026 | HTML em `Painel de Eventos Cars2You/painel-eventos-cars2you.html` no SharePoint (site N8N), com as metas de `Comitente - Metas/metas-painel-eventos.xlsx`. Código em `n8n-sdk/painel-eventos-cars2you/` | ❓ sem alerta; sem a planilha ou a carteira o painel sai e avisa no resumo do run. Guarda só as execuções com erro (~16 MB cada). Versão publicada em 01/12/2026 (noite): `d29e48f2` (aba Clientes com os consultores da carteira comercial, a rosca da carteira, o filtro Consultor e o ranking de lojistas, sem texto explicativo fora do glossário; tabela de eventos do Mensal nasce fechada; consulta nova `cli_carteira` com a lista de CNPJ, uma só; md5 dos 8 nós Code conferido; run manual 72175 ✅, 8 min 11 s). Antes: `8ad1b148`, 01/12 (noite), a mesma com a lista de CNPJ nas 12 partes do `cli_lojas`: o run manual 72165 caiu por tempo no MCP ("context deadline exceeded") e ela não chegou a rodar sozinha. Antes: `d08d5d8c`, 01/12 (tarde) (clicar num dia em Acessos únicos por dia filtra Acessos por hora; horas por dia no `mes_lojd`; md5 dos 8 nós Code conferido; run manual 72068 ✅, 7 min 55 s). Antes: `270e74d3`, 01/12 (aba Clientes; situação dos eventos na barra; `mes_lojd` por evento e comitente, 5 partes por mês; consulta nova `cli_lojas`, 12 partes; 15 nós, com a Peças da Página 2; md5 dos 8 nós Code conferido; run manual 72053 ✅, 7 min 56 s). Antes: `a0888812`, 30/11 (testes, treinamento e demonstração fora; só a meta de vendas; coluna Faltam; ▼/▲ nos comitentes; cartões sem mês anterior; abre em Vendidos e Todos; 14 nós, com a Peças do Texto; md5 dos 7 nós Code conferido; run manual 71843 ✅, 7 min 11 s). Antes: `a5f6f596`, 27/11 (a venda conta só no mês em que o evento termina; run manual 71403 ✅). Antes: `ea0d18dd`, 27/11 (tabela de veículos do Mensal nos 12 meses, uma linha por veículo e evento; run manual 71310 ✅). Antes: `7274585b`, 25/11 (removidos fora do Mensal, metas mantidas; run manual 71033 ✅). Antes: `279a3a1f`, 24/11 (Mensal por evento, Diário escondido, Ativos · Finalizados · Todos no topo, meta do evento, tabela de veículos com Exportar CSV; metas só mensal e por whitelabel; md5 dos 6 nós Code conferido; run manual 70725 ✅). Antes: `01e3c4e9` (18/11) e `f5f2c1c8` (17/11 (Mensal com os status do sistema; metas com uma aba por mês, só Leves e Pesados; 13 nós — Ler Metas → Abas das Metas → Metas; md5 dos 6 nós Code conferido; run manual 69721 ✅) e `a3751072` (16/11) |
| Rotina Fenauto | `9CNN9FjRohxaRUZq` (projeto Cars2You) | `0 9-18 * * 1-6` — de hora em hora, 9h às 18h, segunda a sábado (fuso do workflow: America/Sao_Paulo). 🔴 **DESLIGADO em 16/11/2026** (Thomas: "cancele as próximas atualizações"): congelado em segunda 09/11 a sexta 13/11 (`JANELA_FIXA` no Montar Consultas dos três painéis, rascunho `5c3ccedb`, md5 dos 15 nós conferido), rodado uma vez à mão (69497, 29 s, os três HTML no SharePoint às 15h16). Religar só com `JANELA_FIXA = null` e ok. **Criado em 09/11/2026; foi ativo até 16/11** (visto pelo `get_workflow_details` em 11/11, versão ativa `e23de4e9`, a de 09/11). Em 11/11 foram publicadas a `07d5ab74` (cartão Lojistas Fenauto 2026 por região no IGA) e, à tarde, a `f6dce23d` (cliente da Fenauto pela campanha da operação nos três painéis, filtro Operação no Cars2You). Em 12/11, a `531eb3d9` (novos lojistas pelo grupo: 148 no IGA, 69 e 146 no C6, mais os antigos sem compra que voltaram; rodada 69057). À tarde, a `9d88057c` (novos e reativados separados; vendidos com a vencedora sem loja; rodada 69102) e, no fim da tarde, a `1b947c86` (um veículo só: o carro em dois eventos conta uma vez; md5 dos 15 nós conferido; rodada manual 69115, 60 s, sem erro). Em 13/11 todas as rodadas até as 13h caíram por tempo no MCP (consulta de lojas do C6 acima de ~16 s), e foi publicada a `2bc7c481` (a volta dos reativados só nas lojas do grupo, nos três Montar Consultas), **a versão ativa** (os 3 nós conferidos por md5 no diff de versões; rodada 69211, 24 s, sem erro) | Os três painéis da Fenauto em `Fenauto_202611/` no SharePoint (site N8N): `C6/eventos-fenauto-c6.html`, `IGA/mega-evento-fenauto-iga.html` e `mega-evento-fenauto.html` na raiz. Código em `n8n-sdk/rotina-fenauto/` | ❓ sem alerta; um painel que falha para os de depois naquela hora |
| Análise de Base de Clientes, 6 canais | `XkRFB5dYc1EFWZkN` | Diário 08h (fuso do workflow: America/Sao_Paulo), ativo desde 20/10/2026 | HTML por e-mail para Thomas, Caio, Tuunelis, Everton e Guilherme (lista em `n8n-sdk/analise-base-geral/gen_wf.py`) | ❓ sem alerta; a trava de contagem aborta sem enviar |
| Evento exclusivo C6 | `Uz7RWNV8z4S97w5c` (projeto Cars2You) | `0 9-18 * * *`: de hora em hora, das 9h às 18h, todo dia (fuso do workflow: America/Sao_Paulo), ativo desde 02/12/2026 (versão `32692bfe`). **Só até 07/12 16:00**, o fim do evento 24594: depois disso o Montar Consultas (`FIM_ULTIMO`) para o fluxo sem publicar. 🔴 **Despublicar em 08/12** | HTML em `Evento Exclusivo C6/evento-exclusivo-c6.html` no SharePoint (site N8N). Código em `n8n-sdk/painel-evento-exclusivo-c6/` | ❓ sem alerta |
| Estudo de Republicações Dealers | **Tarefa do Windows no PC do Thomas** (não é workflow: o n8n não alcança a Dealers) + entrega pelo webhook **Receber Estudos** `bbbITLpsU9wc9rAR` (projeto Cars2You, publicado em 23/11/2026) | Segunda 0h; espera a VPN por até 12 h; com o PC desligado, roda quando ligar. Só roda com o Thomas logado e a VPN ligada. Criada em 23/11/2026, 1ª rodada agendada 30/11 | `Estudos/estudo-republicacoes-dealers.html` no SharePoint (site N8N). Código em `estudo-republicacoes-dealers/` (`roda-semanal.ps1`, `agenda-tarefa.ps1`) e `n8n-sdk/receber-estudos/` | ❌ **sem alerta**: falha só no `rodadas.log` (código de saída por motivo); o arquivo do SharePoint fica o da semana anterior |

## Disparo manual (não agendado, de propósito)

| Workflow | Quem dispara | Quando |
|---|---|---|
| Lista LM (HTML) `8YnGmVUvl6BmrKKb` | Time de montagem | Depois de subir os carros no evento do dia (decisão do Caio, 25/08) |
| Proposta LM (Formulário) `BvqnJZoex3Y7ekL6` | Lojista | Ao dar lance |
| Cockpit Comprador IGA `dgxa0pkeFhQVqJ5X` | Comprador | Via formulário + allowlist |

## Inativos / a arquivar

`Qk9ldFifIWgGWIhr`, `jztu08zVhdkLHPxH`, `BmEuC16mnTEWc2FN` (TEMP C6, **ainda ativos**) e
`RuDVQk6pjR36TMat` (Testes, já inativo). Ver cobrança de higiene em `../estado-atual.md`.

⚠️ `GgjVZlU04wvJzLbK` (cópia da Auditoria, projeto pessoal do Thomas) está **inativa** com
`MODO='producao'` e gatilho 08h. Ativar sem trocar pra `'teste'` duplica o e-mail pra lista completa.

## Débito conhecido

O princípio do README diz "falha silenciosa é proibida", mas **nenhum** dos crons acima tem
alerta de falha documentado. Vale definir um canal único (WhatsApp ou e-mail) pro `onError`.
