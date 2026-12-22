# Acompanhamento Financeiro (Omie) — indicadores

> Fonte única dos números do painel "Acompanhamento Financeiro" (Contas a Receber do Omie).
> Processo e regras em [`automations/omie-acompanhamento-financeiro/`](../../../../automations/omie-acompanhamento-financeiro/README.md).
> Só agregados: cliente, CNPJ e placa não entram aqui.

## Referência herdada do Everton — rodada de 2026-12-07

Medida pelo Everton no log do `gerar_dashboard.py` (passada no pacote de 07/12, **não refeita por nós**).

| | |
|---:|---|
| Excel "Exibir todas" | 8.993 linhas × 36 colunas, ~3 min de raspagem |
| placas distintas no Excel | 8.642 · no banco 7.754 · no cache 7.495 · fora (Multifrota/teste) 259 · sem cadastro 888 |
| carteira em aberto | **108 títulos · R$ 290.443** (109 · R$ 111.103 em 03/12) |
| ↳ outlier | 1 título de **R$ 176.790** explica a alta; o normal é R$ 1 mil a R$ 2,5 mil por título — **a confirmar com o financeiro** |
| categoria (Leve/Pesado pelo banco) | 104 de 108 |
| comitente (loja anunciante) | 102 de 108 |
| consultor (planilha de carteiras de 21/10) | 96 de 108 |
| funil de recebimento | **1.249 recebidos** no ano, 809 no prazo |
| taxa de cancelamento | **58 taxas · R$ 60.678 em aberto** |

## Nossas rodadas

### 2026-12-09, 15:39 — 1ª raspagem nesta máquina (só a etapa 1)

Excel `contas_a_receber_todas_20261209_153949.xlsx`, conferido com as funções do `gerar_dashboard.py` **sem banco e
sem carteira** (VPN desligada): só os recortes do Excel, sem categoria, comitente nem consultor.

| | 09/12 | 07/12 (Everton) |
|---:|---|---|
| Excel | 9.042 linhas × 36 colunas, cabeçalho na linha 3 conferido | 8.993 × 36 |
| carteira em aberto | **112 títulos · R$ 291.383** (o título de R$ 176.790 segue lá) | 108 · R$ 290.443 |
| funil, recebidos | **1.211** (814 no prazo, 230 D3, 79 D4–D7, 88 D8+) · 46 cancelados | 1.249 (809 no prazo) |
| taxa de cancelamento | **58 · R$ 60.678 em aberto** | 58 · R$ 60.678 |

✅ **Os recebidos não caíram.** O "1.249" de 07/12 é o total de registros do funil na linha de log
(`funil: N regs`), que **inclui os cancelados**. O equivalente em 09/12 é **1.257** (1.211 recebidos + 46
cancelados), ou seja, +8. Comparar sempre `regs` com `regs`.

### 2026-12-09, 15:42 — etapas 2 e 3 com VPN, sem publicar (`roda.ps1 -SoPainel -SemPublicar`)

| | 09/12 | 07/12 (Everton) |
|---:|---|---|
| placas no Excel | 8.694 · no banco 7.806 · no cache 7.545 · fora 261 · **sem cadastro 888** | 8.642 · 7.754 · 7.495 · 259 · 888 |
| categoria (Leve/Pesado) | **108 de 112** | 104 de 108 |
| comitente (anunciante) | **105 de 112** · 18 lojas no cache | 102 de 108 |
| consultor | **95 de 112**, com a planilha de **setembro** (a única nesta máquina) | 96 de 108 (planilha de 21/10) |
| funil | 1.257 regs: no prazo 814 · D3 230 · D4–D7 79 · D8+ 88 · cancelados 46 | 1.249 regs, 809 no prazo |
| taxa de cancelamento | 58: 7 recebidas, 51 atrasadas · gerado R$ 70.628 · recebido R$ 9.668 · aberto R$ 60.678 | 58 · R$ 60.678 aberto |

O banco do brain (host diferente do `10.0.2.163` do pacote) dá as mesmas contagens que a réplica do Everton.
HTML de 463 KB, três abas abertas no navegador sem erro de console.

**Publicado às 16:04** pelo terminal do Thomas (mesmo Excel, mesmos números do log acima; 0 comitente alterado no
cache): `N8N - Acompanhamento financeiro\Acompanhamento Financeiro.html` (462.629 bytes), sobrescrevendo o do Everton.

**Atualização de 10/12, 21:43** (`roda.ps1`, VPN): 8.767 placas no Excel, cache de comitentes 7.545 → 7.630; carteira **96 títulos · R$ 99.743**; funil 1.261 registros; cancelamento 58 taxas. Consultor ainda da planilha de setembro (16 títulos sem). Publicado no SharePoint (autorizado pelo Thomas).

**Atualização de 11/12, 14:17** (`roda.ps1`, VPN, sessão do `.perfil/` reaproveitada sem 2FA; o aviso "rodapé 'registros' não apareceu" saiu e a exportação veio inteira): 8.843 placas no Excel (no banco 7.955 · fora 261 · sem cadastro 888), cache de comitentes 7.630 → 7.710 (0 alterados); carteira **140 títulos · R$ 143.303**; categoria 136 de 140, comitente 134 de 140, **consultor só 75 de 140** (planilha de setembro: os títulos novos são de lojas fora dela); funil 1.263 registros (no prazo 817 · D3 231 · D4–D7 81 · D8+ 88 · cancelados 46); cancelamento 58 taxas · R$ 60.678 em aberto. Publicado no SharePoint (481.771 bytes).

**Republicado em 11/12, 14:27** (`roda.ps1 -SoPainel`, mesmo Excel): consultor agora do `carteira-comercial.json` do n8n (gerado 14:26, 2.045 CNPJ, 7 consultores): **134 de 140** com consultor (75 com a planilha de setembro). Os outros números iguais aos de 14:17.

**Atualização de 17/12, 16:35** (`roda.ps1`, VPN, sessão do `.perfil/` reaproveitada sem 2FA; o aviso "rodapé 'registros' não apareceu" saiu de novo e a exportação veio inteira): 8.973 placas no Excel (no banco 8.086 · fora 261 · sem cadastro 887), cache de comitentes 7.710 → 7.903 (0 alterados); carteira **140 títulos · R$ 547.033**, dos quais **R$ 401.700 num título só** (placa FCK6E87, vendedor Scania, emitido 14/12, vencimento 15/12, "Vence hoje (boleto gerado)"); sem ele, ~R$ 145 mil, no nível de 11/12. Mesmo caso do título de R$ 176.790 de 07/12: confirmar com o financeiro. Categoria 136 de 140, comitente 134 de 140, consultor **135 de 140** (`carteira-comercial.json` de 17/12 06:00, 2.307 CNPJ); funil 1.291 registros (no prazo 838 · D3 236 · D4–D7 81 · D8+ 90 · cancelados 46); cancelamento **66 taxas** (7 recebidas, 59 atrasadas) · gerado R$ 78.548 · aberto R$ 68.598. Publicado no SharePoint (489.307 bytes).
