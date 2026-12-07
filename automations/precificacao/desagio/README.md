# Modelo de deságio — estoque, a partir do laudo e dos dados do veículo

Pedido do Thomas, 03/12/2026: "esqueça os modelos de hoje; do zero, com as melhores práticas de
mercado, um modelo preditivo do deságio da venda dos veículos em estoque a partir dos laudos e dos
dados do veículo, treinado nas vendas históricas; a assertividade do valor sugerido contra o real nas
vendas de 2026; e um cluster que classifique o estado de conservação justificando o deságio".

Números medidos: `context/banco-de-dados/projetos/precificacao/indicadores.md`, seção "Modelo de
deságio (do zero)". Definições de venda, deságio e FIPE: `definicoes.md` da mesma pasta.

```bash
python automations/precificacao/conservacao/clusters_dados.py   # vendas, treino e estoque (VPN)
python automations/precificacao/conservacao/fase1_coleta.py --entrada alvo   # laudos novos
python automations/precificacao/conservacao/fase1_ocr.py --entrada alvo
python automations/precificacao/conservacao/clusters_sinais.py  # leitura dos laudos
python automations/precificacao/desagio/extrai.py               # veículo, anúncio, evento (VPN)
python automations/precificacao/desagio/modelo.py               # ~30 min com a busca; --sem-ajuste ~3 min
python automations/precificacao/desagio/indicadores_veiculo.py  # com e sem idade, km, km/ano, UF (~10 min)
node   automations/precificacao/desagio/monta-pagina.js         # dados/desagio.html
```

Do estudo de conservação só vêm os **dados** (vendas, estoque e a leitura dos laudos); nenhum modelo
de lá é usado.

## Desenho (as escolhas e por quê)

- **Treino só com vendas disputadas** (3+ lojas deram lance), regra do projeto de 14/10: com menos
  disputa a venda para no VMV. Leves sem moto, laudo lido, venda entre 20% e 120% da FIPE.
- **Nada que só se sabe depois da venda, nem o VMV:** `PROIBIDO` em `modelo.py` derruba o script se uma
  coluna com vmv, preço, venda, lance ou lojas chegar às variáveis. `extrai.py` não lê VMV, preço de
  referência do vendedor nem preço de venda imediata.
- **Gradient boosting de histogramas** (scikit-learn; LightGBM e XGBoost não estão instalados), com
  categorias nativas e **TargetEncoder** (codificação pelo alvo com validação cruzada interna, sem
  vazamento) para modelo, versão, código FIPE e vendedor.
- **Mercado sem vazamento:** a mediana do deságio das disputadas da base nos 60 dias antes da data de
  referência entra como variável. Substitui o "patamar do mês" que, nos modelos de antes, usava as
  vendas do próprio mês cobrado.
- **Escolha dos parâmetros só com 2025** (duas janelas no tempo); 2026 fica de fora de toda escolha.
- **Cobrança com re-treino mensal**: cada mês de 2026 é previsto por um modelo treinado só com as
  vendas anteriores ao dia 1º, que é como o modelo vai rodar de verdade. Cobrança em todas as vendas
  de 2026 (disputadas ou não), com o recorte das disputadas como principal.
- **Ablação e linhas de base:** o mesmo modelo sem o laudo, e a mediana do mercado (FIPE × (1 −
  deságio mediano dos 60 dias)), nas mesmas vendas.
- **Faixa provável:** 10% e 90% do erro (venda ÷ sugerido) por cluster, medidos em jan–jun/2026 e
  conferidos em jul em diante (cobertura contra o alvo de 80%).
- **Sem laudo lido:** o carro recebe o deságio do modelo sem o laudo e o cluster S.

## Conservação

- **Efeito do laudo** = deságio previsto − deságio previsto para o mesmo carro **com os defeitos
  consertados**: veredito reprovado ou com apontamento vira aprovado, sinal confirmado vira "não
  consta", item ausente ou danificado vira presente, peças de lataria com dano vão a zero. O que o
  laudo atesta como bom fica: a primeira versão (laudo "limpo" = nada citado) deu efeito de −4,4 p.p.
  para 11% dos carros, que era o formato do laudo de algumas vistoriadoras, não o estado do carro.
- **Repartição em 9 blocos pelo valor de Shapley** (veredito, estrutura, histórico, motor e câmbio,
  lataria e pintura, pneus e rodas, vidros e elétrica, interior, chaves e acessórios), 8 permutações;
  a soma dos blocos é exatamente o efeito.
- **Clusters** = k-médias sobre os 9 efeitos (em p.p.) de 8.000 vendas do treino; k de 4 a 8 pela
  silhueta, nenhum grupo com menos de 2%; ordenados pelo efeito médio e nomeados pelos blocos que mais
  pesam. Cada carro recebe o cluster e a justificativa: os blocos com 0,3 p.p. ou mais e os defeitos
  lidos neles.

## Resultado de 03/12

Nas disputadas de 2026 com laudo, 70,3% das vendas ficaram a ±10% do sugerido, com erro mediano de
6,4%. Sem o laudo, 67,7%; pela mediana do mercado, 53,1%. Os indicadores do veículo somam +5,8 p.p.,
puxados pela quilometragem e pela UF do pátio. Números em `indicadores.md`.

## Relatório Estoque e precificação (em produção, pedido de 03/12)

O mesmo modelo, rodando todo dia para o estoque, num HTML de duas abas: **Estoque e precificação**
(publicados, futuros e só cadastrados, com valor sugerido, faixa, cluster de conservação e o porquê) e
**Avaliação e explicação do modelo** (as vendas dos últimos 6 meses, cada mês previsto pelo modelo
treinado até o dia 1º, contra o VMV e a mediana do mercado; importância e método).

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File automations/precificacao/desagio/roda-diaria.ps1 -SemEnvio
```

Arquitetura **"PC monta, n8n publica"** (escolha do Thomas, 03/12): o n8n Cloud não alcança a Dealers
nem lê PDF/OCR, então a tarefa do Windows roda tudo no PC com a VPN e só envia o HTML ao webhook
**Receber Estudos** (`?estudo=estoque-precificacao`), que grava em `Estudos/estoque-precificacao.html`
no SharePoint. O n8n só ganha a chave na lista `ESTUDOS`. **No ar desde 04/12/2026**: chave no n8n (versão `630794de`), 1º envio às 00h18 (2.599.688 bytes, na 2ª tentativa: o token do SharePoint estava vencido), tarefa do Windows "Estoque e precificacao" registrada para todo dia às 7h (desde 07/12, também no logon). A rodada em cache levou 94 s.

| passo | o que faz | custo por rodada |
|---|---|---|
| `dados.py` | vendas de leves dos últimos 37 meses (cache; **só os últimos 60 dias relidos**), estoque inteiro (publicados, futuros, só cadastrados ≤180 dias), dados do veículo (cache por negociação: só a venda nova e o estoque) e o alvo da coleta | ~1 min |
| `fase1_coleta.py --entrada alvo` + `fase1_ocr.py` | **só os laudos novos** (o índice guarda o que já foi lido, OCR incluído; "sem-link" volta a ser tentado quando o link aparece). Alvo: estoque, vendas disputadas e vendas dos últimos 13 meses | dezenas de laudos |
| `producao.py` | lê os textos novos (cache `sinais-<base>.json`), re-treina o modelo final, prevê o estoque; avaliação com re-treino mensal, **mês fechado vem do cache** (`dados/producao-meses.json`); centros dos clusters fixos por 30 dias (`producao-clusters.json`); importância uma vez por janela | ~1 min |
| `monta-relatorio.js` | `dados/estoque-precificacao.html` (~2,5 MB) | segundos |

Regras do relatório:
- negociação de loja de teste ("teste"/"tutorial" no nome) fica fora;
- estoque sem FIPE no anúncio e no veículo recebe a **mediana da FIPE do mesmo código FIPE e
  ano-modelo** nos anúncios dos últimos 6 meses (marcado "pelo código FIPE"); sem código, fica sem
  valor sugerido;
- faixa provável calibrada nos 6 meses antes da janela de avaliação, conferida na janela;
- parâmetros fixos (`PARAMS`, os da busca de 03/12) e k = 4: refazer a busca é rodar `modelo.py`.

## Arquivos

| arquivo | o que faz |
|---|---|
| `extrai.py` | dados do veículo, anúncio e evento das negociações do treino, de 2026 e do estoque → `dados/veiculo-<base>.json` (sem texto, só os sinais do texto) |
| `modelo.py` | busca de parâmetros, cobrança de 2026, ajuste final, conservação, clusters, estoque → `dados/modelo.json` e `dados/modelo.log` |
| `indicadores_veiculo.py` | escada e "um fora" dos indicadores do veículo (idade, km, km/ano, UF, acabamento) nas vendas de 2026 → `dados/indicadores-veiculo.json` |
| `pagina.template.html` + `monta-pagina.js` | a página `dados/desagio.html`: estoque, clusters, assertividade, importância e método |
| `dados.py` | extração incremental para o relatório diário (vendas, estoque, futuros, só cadastrados, veículo, alvo da coleta) |
| `producao.py` | o modelo em produção: re-treino, estoque, avaliação dos últimos 6 meses com cache por mês → `dados/producao.json` |
| `relatorio.template.html` + `monta-relatorio.js` | o relatório `dados/estoque-precificacao.html`, em duas abas |
| `sinais_cluster.py` | os 26 sinais e 26 itens do laudo por cluster: frequência e efeito de cada defeito no deságio previsto → `dados/sinais-cluster.json` |
| `testa_status_itau.py` | teste de 07/12: o "Status Itaú" do laudo da Plenaver como variável, na mesma cobrança mensal da produção → `dados/teste-status-itau.json`. Não melhorou, ficou fora da produção (`indicadores.md`) |
| `roda-diaria.ps1` + `agenda-tarefa.ps1` | a rodada diária (espera a VPN, roda, envia ao Receber Estudos) e a tarefa do Windows que a dispara às 7h e em todo logon (sai sem fazer nada se o relatório do dia já foi gravado; `-Forcar` refaz). A tarefa roda por `conhost --headless`, sem janela que possa ser fechada |

`dados/` fica fora do git: tem id de veículo, valor de venda e VMV.
