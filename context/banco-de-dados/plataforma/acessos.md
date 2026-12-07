# Como chegar nos bancos — e o que cada caminho permite

> Existem **dois caminhos**, com garantias diferentes. Escolher errado custa
> tempo: a sonda do estudo de precificação foi paginada em 96 chamadas porque
> nasceu no caminho que corta em 50 linhas.

## Os dois caminhos

| | MCP (dentro do n8n) | Conexão direta (Python) |
|---|---|---|
| Onde roda | nó `MCP Exec` de um workflow | `automations/bancos/` |
| Endpoint | `mcp-cars2you-readonly.cars2you.com.br/sse` | RDS, por host |
| Bases | **só Cars2You** | Cars2You e Dealers |
| Parâmetros | `{sql, database}` — **não tem campo de host** | host, porta, schema |
| Teto de linhas | **50 por chamada, silencioso** | nenhum |
| Função de janela | **rejeitada pelo validador** | permitida |
| `information_schema` | **bloqueado** | acessível |
| Prazo | 60s | 30s de conexão |
| Para quê | o que roda em **produção** | **análise** |

Os dois convivem. O MCP não é inferior — é o que está integrado aos workflows
que rodam sozinhos. A conexão direta é para investigar.

## Conexão direta

```bash
python automations/bancos/consulta.py --testar --base cars2you
python automations/bancos/consulta.py "SELECT ..." --base dealers --limite 50
python automations/bancos/consulta.py --arquivo x.sql --base cars2you --json saida.json
```

| base | schema | usuário | credencial |
|---|---|---|---|
| `cars2you` | `cars2you_production` | `bi_read_cars2you` | `~/.cars2you-db.env` |
| `dealers` | `wl_dlc_prd` | `bi_read_wl_dlc_prd` | `~/.dealers-dlc.env` |

MySQL **8.4.8** nos dois.

### As credenciais nunca moram no repo

Três barreiras, porque `.gitignore` sozinho não segura — um `git add -f` ou um
rename derruba:

1. `.gitignore` cobre os arquivos de credencial
2. **`conexao.py` recusa** ler credencial de dentro do repo
3. A senha nunca é impressa, **nem dentro de mensagem de erro** — o
   `mysql-connector` às vezes ecoa a senha na exceção

Prefixo de variável diferente por base (`C2Y_`, `DLC_`) para um arquivo não
poder ser usado no lugar do outro por engano.

### Só leitura

O runner aceita `SELECT`, `SHOW`, `DESCRIBE`, `EXPLAIN` e `WITH`. Barra
multi-statement e seis padrões que fazem estrago **dentro** de um `SELECT`:
`INTO OUTFILE`, `FOR UPDATE`, `LOCK IN SHARE`, `LOAD_FILE()`, `BENCHMARK()`,
`SLEEP()`. A sessão ainda entra em `TRANSACTION READ ONLY`.

**Não existe lista de palavras proibidas**, de propósito: procurar
`update`/`create` soltos barra `updated_at` e `created_at` — que aparecem em
quase todo SELECT do padrão Laravel — e mesmo assim não pega `INTO OUTFILE`.
Prova: 17 casos em `automations/bancos/_prova_guarda.py`.

## ⚠️ Armadilhas de acesso

- 🔌 **Depende de VPN.** Os hosts resolvem para IP privado. Em 18/09 as duas
  bases caíram **ao mesmo tempo** e voltaram juntas. **Se as duas falham
  juntas, é rede — não perca tempo investigando o host.**
- 🕐 **A primeira conexão do dia pode estourar o prazo** e a seguinte fechar em
  2s. O socket cru conecta em 0,3s: é o handshake do connector em conexão fria.
  Por isso o timeout é 30s, não 20.
- 🕐 **O banco responde em UTC; os eventos são horário de Brasília.** Recorte de
  data tem que ser calculado fora do SQL e ir como **literal**.

## Terceiro caminho: o MCP do datalake (`mcp-datalake-cars2you`)

Conector do claude.ai, testado em **2026-11-24**. Lê o **Gold do Datalake**
(Athena, atualizado de hora em hora), não o MySQL. Não roda no n8n.

| | |
|---|---|
| Verticais | `cars2you`, `dealersclub` (WL Dealersclub), `bradesco` (VEIC). Uma por consulta, nunca somadas |
| Conjuntos | `vendas`, `estoque` (foto do último refresh), `negociacoes`, `vendas_mensal`, `desempenho_regiao`, `vehicle_pricing_summary` |
| Consulta | estruturada (colunas, filtros, agrupamento, métricas), **sem SQL livre**, até 1.000 linhas |
| Venda | desde set/2025: uma linha por `transactions` não cancelada (`transacao_id` = `transactions.id`). Até ago/2025: toda negociação com status 7 e oferta vencedora (`transacao_id` = −`advertisement_negotiations.id`). Sem lojas com "teste" no nome. **Não** é a definição de [`definicoes.md`](../projetos/precificacao/definicoes.md) (última negociação 2/3/7) — ver a conferência de 01/12 |
| Data da venda | `transactions.created_at`; até ago/2025, `advertisement_negotiations.finish_date_offer`. **No mesmo relógio do MySQL** (UTC) |
| Valor da venda | `offers.price` da oferta vencedora (`transactions.offer_id`; antes, `offer_actual_id`), igual ao do brain. Conferido ao centavo em 01/12 |
| FIPE | `vehicles.fipe_price` (`fipe_origem = plataforma`), **não** a do anúncio que o brain usa. Desde nov/2026 o lake completa a que falta pela API da CorrectData (`api_correctdata`) |
| Preço errado | `excluir_fora_referencia` (padrão `true`) tira preço fora de 30%–200% da FIPE/Molicar |
| Margem líquida | igual à bruta: taxas e descontos chegam zerados da origem |

### Conferência contra o MySQL da Cars2You (2026-11-24)

Medido casando `transacao_id` com `transactions.id` (contagem e soma de ids
por faixa, depois a lista de ids nas faixas que não fecharam), conexão direta,
`canceled_at IS NULL`, sem tirar preço fora de referência:

| mês | MySQL | datalake | diferença |
|---|---:|---:|---|
| set/2026 (desde 19/09 14h) | 412 | 188 | o Gold só tem vendas **a partir de 25/09 12h**: de 19 a 24/09 há uma só (id 14565) e faltam 224 |
| out/2026 | 1.234 | 1.231 | 3 da loja 620 "Teste Cars2you v3 - novo": exclusão de loja de teste, correta |
| nov/2026 (até 24/11 12:59 UTC) | 796 | 777 | 2 da loja de teste 620 e **17 do Itaú (loja 594) perdidas**: ids 16965 a 16981, 12/11 das 16h00 às 16h19, nunca atualizadas |

- Onde o conjunto bate, bate também o valor: ids 15051 a 15499 têm 387 vendas
  e R$ 30.086.900 nos dois lados.
- Transação com a oferta apagada (`offers.deleted_at`) **entra** no datalake
  (3 em out, 3 em nov).
- Atraso: a última venda do Gold era de 12:59:51; o MySQL já tinha 7 depois.
- ✅ **Resolvido até 27/11:** as 17 do Itaú (ids 16965 a 16981) estão no
  lake. O buraco de 19 a 24/09/2026 também foi preenchido: setembro/2026 passou
  de 188 para 1.036 vendas.
- O lake ficou parado de ~13h UTC de 24/11 até pelo menos 19h08 UTC do mesmo
  dia.

### Conferência contra o MySQL da Cars2You (2026-12-01)

Vertical `cars2you`, jan/2024 a 01/12/2026, mês a mês, **contagem e soma das
ids** dos dois lados, com `excluir_fora_referencia=false`. Onde não fechou,
lista de ids. **Lojas de teste (nome com "teste", vendedora ou compradora)
fora do MySQL também**, como o lake faz. Resultado: **29.032 vendas no lake
contra 29.053 no MySQL: 21 a menos** — 1 de atraso e 20 de 2024 sem causa.

**Desde set/2025 (`transactions` não cancelada, `created_at`):** sem as lojas
de teste, **os 15 meses de set/2025 a nov/2026 batem exatos** (contagem e soma
das ids; 14.494 vendas). Depois de 27/11, dia a dia: 27/11 65, 28/11 13,
29/11 0, 30/11 81, iguais nos dois lados. Em 01/12 o lake tinha 11 de 12: a
de 12:38 UTC (id 17757) ainda não tinha entrado (atraso de carga, não perda).
As lojas de teste que o lake tira e a 620 não cobria: 10441, 10445, 110546,
111269, 113247 (8 transações). As 17 do Itaú de 12/11 estão lá.

**Até ago/2025 (negociação):** a regra que reproduz o lake, achada casando as
ids de jan/2024, é `status = 7`, não deletada, **com `offer_actual_id`**
(as 14 sem oferta vencedora de jan/2024, Itaú e Multifrota, ficam fora), sem
loja de teste, **qualquer negociação e não só a última do veículo**, datada
por `finish_date_offer`. Com ela, 16 de 20 meses batem exatos (contagem e
soma). Faltam **20 negociações entre abr e jul/2024**, das lojas 594 (8),
9034 (5: ids 123709 a 123713) e 9830 (7; inclui 117707 e 128803). Os
veículos delas não estão no lake em vertical nenhuma, e no MySQL nada as
separa das vizinhas que entraram (mesmo evento, mesma carga de 31/08/2025).
Causa não achada; 0,07% do período.

**Valor da venda e % sobre a FIPE** (mesma conferência, jan/2024 a nov/2026,
sem lojas de teste no MySQL). % FIPE = soma do valor ÷ soma da FIPE, só nas
vendas com FIPE.

| | MySQL | lake |
|---|---:|---:|
| vendas | 29.041 | 29.021 |
| valor vendido | R$ 1.888,15 mi | R$ 1.887,38 mi |
| % FIPE (FIPE do veículo) | 72,5% | 72,5% |
| vendas com FIPE | 77% | 77% |
| % FIPE do brain (FIPE do anúncio) | 72,4% | — |
| vendas com FIPE do anúncio | 84% | — |

- **O valor bate ao centavo em 31 de 35 meses.** A diferença, R$ 772.900,
  são as 20 negociações de abr a jul/2024 que faltam no lake.
- **A FIPE do lake é a do veículo**, e bate ao centavo com
  `vehicles.fipe_price` em todo mês sem venda faltando. Em nov/2026 o lake
  dá 70,0% porque soma 195 vendas com FIPE da CorrectData; só com a da
  plataforma, 69,2%, igual ao MySQL.
- **A FIPE do veículo falta muito desde nov/2025:** cobre 48% a 69% das
  vendas por mês, contra 86% a 100% da FIPE do anúncio. Antes de nov/2025,
  a do veículo cobria mais (80% a 99%), salvo dez/2024 (52%).
- **O % FIPE quase não muda com a fonte:** entre 0 e 2 p.p. por mês, e
  72,5% contra 72,4% no total. Muda a amostra, não a média.

Consequências:
- **Regra diferente da do brain:** o lake aceita negociação que não é a
  última do veículo (ex.: 106674, vendida e revendida) e só status 7 com
  oferta; o brain aceita 2/3/7 só na última. Em 2024, pela regra do brain
  (por `finish_date_offer`, sem a 620): 6.846; o lake: 6.818.
- **Nov/2024 baixo é da origem:** as ids das negociações saltam de 147.524
  para 300.009 nesse mês. Os dois lados têm 78.
- **Emenda set/2025:** o lake não tem venda de 31/08 a 04/09/2025 na
  Cars2You: a negociação para em 30/08 e a transação começa em 02/09 (as
  primeiras são de lojas de teste).

### Cobertura do lake (2026-11-27 ~13h40 UTC, só o lake)

Contado no `vendas_mensal` e conferido no `vendas` (o total de 2024 a 2026
fecha igual nas três verticais), sem preço fora de referência. Substitui as
medições de 24/11 e da manhã de 27/11: na mesma manhã o lake ganhou as vendas
antigas da Cars2You e da Dealersclub.

| vertical | 2024 | 2025 | 2026 (até 27/11) | total |
|---|---:|---:|---:|---:|
| Cars2You | 6.813 | 11.177 | 10.875 | 28.865 |
| WL Dealersclub | 3.257 | 6.228 | 14.019 | 23.504 |
| VEIC Bradesco | 42.873 | 40.677 | 37.192 | 120.742 |

- **Duas fontes de venda** (coluna `origem_venda` do `vendas`): até
  30/08/2025 é `negociacao` (a negociação vendida, `transacao_id` negativo,
  sem taxas); de set/2025 em diante é `transacao` (`transactions`, que só
  começa em 02/09/2025). No Bradesco é tudo `leilao`.
- **Emenda em set/2025:** a Cars2You não tem venda de 31/08 a 04/09/2025; a
  Dealersclub não tem de 31/08 a 24/09/2025 (set/2025 = 1 venda). Buraco da
  troca de fonte, não queda de venda.
- **Nov/2024 baixo na origem:** Cars2You 78 e Dealersclub 108 no lake. No
  MySQL, as vendas pela regra do brain com negociação criada em nov/2024 são
  102 (todos os WLs, contra 579-643 nos meses vizinhos). A queda está na
  origem, não no lake. Causa não investigada.
- Fora de referência desde 2024 (fora da tabela): Cars2You 40,
  Dealersclub 96, Bradesco 9.767 (7,5%).

Mês a mês: rodar o `vendas_mensal` de novo.
