# Domínios e armadilhas — medidos no banco, não supostos

> Complemento do [`schema.md`](schema.md). Lá estão as colunas e os tipos; aqui está o que
> os valores **significam** e onde a leitura ingênua erra. Tudo nesta página foi medido
> por consulta, com a execução anotada. Nada foi inferido do nome da coluna.
>
> **Última medição:** 2026-09-23

## `advertisement_negotiations.status`

**Domínio completo, informado pelo Thomas em 2026-09-09.** Antes disto só se
sabia, por medição, que `1` era o disponível e que `2/3/7` apareciam em
negociação fechada — o resto era buraco.

| status | significado | leitura para relatório |
|---:|---|---|
| **1** | Ativo | **disponível** — é o que o relatório de aderência usa |
| 2 | Aguardando Pagamento | vendido, em liquidação |
| 3 | Aguardando Confirmação de Pagamento | vendido, em liquidação |
| **7** | Vendido | vendido |
| 8 | Suspenso | fora do ar |
| 9 | Em Análise Comprador | negociação viva |
| 10 | Cancelado | morto |
| **11** | **Sem Ofertas** | **sobrou do evento: ninguém deu lance** |
| 13 | Em Análise Vendedor | negociação viva — há oferta na mesa |
| 14 | Vendedor Rejeitou | sobrou: o vendedor recusou a oferta |
| 15 | Comprador Rejeitou | sobrou: o comprador desistiu |
| 18 | Venda Cancelada | sobrou: a venda caiu depois de fechada |

**A distinção que importa** ao montar base de "veículo ainda disponível":

- `1` é o único estado *dentro* de evento aberto.
- `11`, `14`, `15` e `18` são **sobra**: o veículo passou pelo evento e não
  foi vendido. É o candidato natural a reoferta.
- `9` e `13` **não** são sobra — existe oferta em análise. Tratar como
  disponível seria ranquear loja para carro que já tem negócio na mesa.
- `2`, `3` e `7` são venda; `10` e `18` diferem: `10` cancela a negociação,
  `18` cancela uma venda que já tinha fechado.

⚠️ Medição de 2026-09-09 nos eventos ativos daquele momento: `1` = 908
negociações, e o resto somava 17. Os estados de sobra só aparecem em volume
**depois** que o evento fecha.

## Eventos encerrados: `events.status` vira 0

Medido na sonda 49961. Os nove eventos que encerraram em 2026-09-09 (Bradesco,
cinco feirões LM, C6 Auto, Outlet Netcarros e Venda Direta IGA) estão **todos**
com `events.status = 0`, nenhum deletado, somando 846 negociações — e **zero**
delas em `status = 1`.

Duas consequências para quem monta recorte de evento:

1. `e.status = 1` significa **evento aberto**. Filtrar por ele exclui, por
   construção, tudo que já encerrou. É o mesmo `0` do "Preparação Repasse".
2. Ampliar a janela de datas **não basta** para trazer evento encerrado de
   volta: mesmo sem o filtro de status do evento, `an.status = 1` devolve
   zero. Para ver a sobra é preciso aceitar `11`, `14`, `15` e `18`.

No evento C6 Auto de 09/09, as 29 negociações ficaram em `11` (22 veículos,
sem ofertas) e `13` (7, em análise do vendedor).

## ⚠️ O relógio do banco está em UTC; as datas dos eventos, em Brasília

**Medido na sonda `a6fNNTUYYayehNIn`, execução 49954.** A consulta
`SELECT NOW(), CURDATE()` devolveu:

```
agora = 2026-09-10 01:51:56     hoje = 2026-09-10
```

...quando em São Paulo eram **22:51 do dia 9**. Mas `events.finish_date_event`
guarda hora **local**, sem fuso: o evento "Venda Direta IGA" fecha
`2026-09-10 16:00`, e o IGA fecha às 16h de Brasília. Os nomes dos eventos
("— 10/09/26") também batem com a data da coluna, não com a UTC.

**Consequência:** comparar `finish_date_event` com `NOW()` compara maçã com
laranja, e o recorte fica 3 horas adiantado. Das 21h à meia-noite de Brasília,
`CURDATE()` já aponta para o dia seguinte — então "eventos de hoje" perde o
dia inteiro, em silêncio.

Foi exatamente assim que um pedido de "incluir os eventos que encerraram
hoje" voltou vazio: a janela abria na meia-noite errada.

**O jeito que funciona:** calcular o piso e o teto fora do SQL, em hora de
Brasília, e mandá-los como literal:

```sql
AND e.finish_date_event >= '2026-09-09 00:00:00'
AND e.finish_date_event <= '2026-09-11 22:54:00'
```

Ver `automations/n8n-sdk/rel-veiculos/montar-fase1.js`, que faz a aritmética
sobre o epoch e lê com `getUTC*` — assim o fuso do processo (também UTC) não
interfere.

✅ **`offers.created_at` também está em Brasília** — medido em 2026-09-24 por
conexão direta: `NOW()` devolveu **17:22**, a oferta mais recente do banco
estava gravada às **14:22**, e o relógio local marcava 14:22. Oferta e evento
estão no mesmo fuso, então "a última oferta antes do evento" é comparação
direta de `offers.created_at < events.start_date_offer`, sem ajuste.

✅ **`access_logs.created_at` e `user_access.created_at` também** — medido em
2026-09-28 por conexão direta: `NOW()` devolveu 02:08 do dia 29, o último
acesso estava às **23:08 do dia 28**, e o relógio local marcava 23:08.

⚠️ Não sei se **todas** as colunas de data do banco seguem essa convenção. O
que está medido é `events.finish_date_event`, `events.start_date_display`,
`offers.created_at`, `access_logs.created_at` e `user_access.created_at`. `shops.created_at` é gravado pela mesma aplicação e
presumivelmente segue a mesma regra, mas **não foi medido**. Para outras
tabelas, medir antes de comparar com `NOW()`.

## A maior parte dos lances cai DEPOIS do fim oficial do evento

Medido em 2026-09-24 nos 17 eventos C6 Auto com fim desde 20/08. Em todos
os encerrados há oferta com `created_at > finish_date_event` — no 23957,
**408 dos 506 lances** —, e em nenhum passa de 3 horas depois do fim. É a
**prorrogação**: o pregão estende enquanto há disputa no fim.

Consequência: "evento encerrado" não é "`agora > finish_date_event`". Durante
a prorrogação o evento passou do horário e ainda recebe lance, e as
negociações seguem em `status = 1`. O Painel de Eventos C6 chama esse estado
de **Encerrando**. Nenhuma oferta aparece **antes** de `start_date_offer`.

## O desfecho de uma negociação do C6

Medido em 2026-09-24 sobre os 55 eventos C6 Auto com fim desde 01/06 (números
em [`projetos/c6/indicadores.md`](../projetos/c6/indicadores.md)):

- Em **toda** venda (2, 3, 7) a oferta vencedora (`offer_actual_id`) é a de
  **maior valor** da negociação, e existe transação para ela.
- `14` (Vendedor rejeitou) **guarda** o `offer_actual_id` em quase todos os
  casos, sem transação: houve vencedor do pregão e o vendedor recusou. Quem
  conta "vencedor do pregão" pega esses; quem conta "venda" não.
- `18` (Venda cancelada) tem `offer_actual_id` **e** transação: a venda
  chegou a ser transacionada e caiu depois.
- `11` nunca tem oferta vencedora. `1` pode ter (poucos casos).
- Em nenhum lance do C6 o `buyer_shop_id` é nulo: todo comprador do canal é
  loja.

## Quem responde por uma loja em `shops`

Medido em 2026-09-24 por conexão direta, `information_schema` e contagem.

`shops` tem **50 colunas** (o diagrama mostrava 37). **Não existe coluna de
quem cadastrou a loja** — há `created_at`, sem autor. O único rastro de autor
é `deleted_by` (FK para `users`), que diz quem **apagou**.

As FKs de `shops` para `users` são quatro:

| coluna | o que é |
|---|---|
| `key_account_id` | o key account da loja — o usuário tem o papel **"Key Account"** (`roles.id = 24`, via `model_has_roles`) |
| `business_consultant_id` | consultor comercial |
| `business_consultant_2_id` | segundo consultor |
| `deleted_by` | quem apagou a loja |

`users` não tem coluna de tipo: o papel mora no Spatie (`roles` +
`model_has_roles`).

🔴 **`key_account_id` é quase vazio.** Das 23.282 lojas, **19.797 (85%)** não
têm key account, e as preenchidas estão em só dois canais — Marketplace
Cars2You (7) e Trucks2you (4), com 21 key accounts distintos. Um deles
concentra 2.269 lojas; "Master" (id 1) e "Suporte Cars2You" aparecem como key
account de 34 lojas cada, com cara de conta de sistema. No canal C6 (43), zero.

## O catálogo `models` tem nomes duplicados em duas faixas de id

Encontrado ao conferir a execução **49846** do relatório de aderência: veículo "Strada" e
loja cujo modelo mais ofertado é "Strada", casando por id, davam **zero**.

| modelo | ids encontrados |
|---|---|
| Amarok | 1089 e 2000000427 |
| Fiorino | 893 e 2000000460 |
| Strada | 601 e 2000000428 |

A faixa `2000000xxx` tem cara de catálogo importado de outra fonte, convivendo com o
original. **Consequência prática:** comparar modelo por `model_id` devolve "não bate" para
carros que são o mesmo modelo. Comparar por nome resolve esses casos, mas junta versões
que talvez devessem ficar separadas — não há resposta óbvia, é decisão de negócio.

Tamanho medido: **8 de 60.295 pares** naquele relatório (0,01%), valendo ~12 pontos de
score cada. Irrelevante no agregado, mas é duplicação real de catálogo.

⚠️ Os três só apareceram porque estavam entre os veículos daquele relatório. **O catálogo
inteiro não foi varrido** — pode haver muito mais. `categories` não apresentou o problema.

## Somar por whitelabel infla o número

`event_whitelabels` é 1:N — um evento alveja vários whitelabels, e o mesmo veículo conta
em cada um. Medido em 2026-09-09: a soma por whitelabel deu **305** contra **261** veículos
reais. Inflação de **1,17×**.

O sintoma é visível a olho nu quando aparece: Banco GM, Apeop, Clube FMP e Canal de vendas
Omni mostravam **exatamente 21 veículos, 3 eventos, 1 loja** cada — o mesmo lote de 21
carros de uma loja só, exposto em quatro canais.

**Regra:** para total de veículos, conte sem fatiar por whitelabel. A fatia por whitelabel
serve para ler distribuição, nunca para somar.

## A UF do veículo é a do PÁTIO, não a do endereço da loja

**Medido na sonda `a6fNNTUYYayehNIn`, execução 50068** (2026-09-10), sobre 1.879
negociações de eventos que encerram a partir de 09/09.

O carro não está no escritório da loja: está num **pátio**, que é o que
`shop_stocks` guarda — "estoques de uma loja, que podem ser locais físicos
diferentes", com `state` e `city` próprios. Há dois caminhos até ele,
`advertisements.shop_stock_id` e `vehicles.shop_stock_id`, e **os dois estão
preenchidos em 100% dos casos** (1.879 de 1.879, com UF preenchida em todos).

| Medida | Valor |
|---|---|
| negociações na janela | 1.879 |
| pátio pelo anúncio / pelo veículo | 1.879 / 1.879 |
| pátio com UF | 1.879 |
| **UF do pátio ≠ UF do endereço da loja** | **1.278 (68%)** |

🚨 **68% divergem.** Como a elegibilidade exige mesma UF, trocar a fonte não é
cosmético: **refaz quem pode casar com quem**. Relatório que use a UF da loja
vendedora está respondendo sobre outra praça.

As 25 UFs do pátio já vêm como sigla limpa de duas letras, sem vazios — SP 970
(em 40 pátios), MG 147, BA 146, RJ 110, PR 98, MT 62, GO 55, RS 49, CE 37, e
cauda. Normalizar (`UF_CASE`) é desnecessário ali; a validação contra a lista
das 27 vale como guarda contra sujeira futura, não como caminho.

## A UF do endereço da loja: `shop_addresses.state`

**Medido em 2026-11-11** (conexão direta, `automations/bancos/consulta.py`), para o cartão
Lojistas por região do Mega Evento Fenauto (IGA).

- **Uma linha viva por loja**: 22.553 lojas com endereço, nenhuma com dois (nem com duas UFs).
  O `MIN(...)` por loja das consultas nunca desempata. 40 das 22.593 lojas vivas não têm endereço.
- **Quase sempre sigla limpa**: as 27 siglas somam 22.537 endereços. Fora delas, só
  `S.P` (5), `RIO DE JANEIRO` (1), `MATO GROSSO DO SUL` (1), `ESPIRITO- SANTO` (1), vazio (6)
  e `********` (2).
- **A normalização da Análise de Base (`UF_CASE`, `analise-base-geral/montar-queries.js`)
  cobre todos os casos**: as quatro grafias viram sigla; vazio e asteriscos viram nulo
  ("Não identificada").
- É o endereço do **cadastro da loja** (o do CNPJ) — não confundir com a UF do pátio
  (seção acima): 68% divergem.

## A contraproposta: `advertisement_negotiations.situation_counterproposal` e `offers.counter_proposal`

Medido em **2026-12-14** (conexão direta, `automations/n8n-sdk/painel-resultados/sonda_lm.py`):
os 129 anúncios do e-mail de resultado da LM de 09/12 (eventos LM de 04, 07 e 09/12), cruzados com
a resposta que a LM escreveu no anexo (APROVADO, CONTRA, RETIRAR ANUNCIO, e na aba de
contraproposta o retorno do comprador e a decisão final). **A leitura abaixo é inferida desse
cruzamento, sem exceção nas 129 linhas, e não informada por quem fez o sistema.**

| `situation_counterproposal` | leitura | `an.status` junto | casos |
|---:|---|---|---:|
| 1 | contraproposta do vendedor **esperando o comprador** | 9 Em Análise Comprador | 11 |
| 3 | o vendedor **aprovou** a oferta do comprador (direta ou a contra da contra) | 2 Aguardando Pagamento | 33 |
| 4 | o comprador **aceitou** a contraproposta do vendedor | 2 Aguardando Pagamento | 9 |
| 5 | o vendedor **rejeitou** (a oferta ou a contra do comprador) | 14 Vendedor Rejeitou | 58 |
| 6 | o comprador **rejeitou** a contraproposta do vendedor | 15 Comprador Rejeitou | 18 |

- A contraproposta do vendedor vira uma linha em `offers` com `counter_proposal = 1`, e o valor é
  o da LM **arredondado para cima na centena** (52 de 52: R$ 44.517,56 → R$ 44.600). Quando o
  comprador responde com outro valor, nasce uma segunda oferta `counter_proposal = 1`, e se a LM
  aprova é ela que vira o `offer_actual_id` (19 de 19 na aba de contraproposta).
- Em 7 das 129 negociações, a oferta vencedora tem `buyer_shop_id` = **a própria loja vendedora**
  (9830, LM Transportes), e o anexo traz o CNPJ do comprador de verdade. Para saber quem comprou,
  não basta a loja da `offer_actual_id`: quando ela é a vendedora, buscar a loja no lance
  original do comprador.
- `transactions` existe só para as vendas (status 2): **42 linhas, todas `situation = 1`**, sem
  `payment_confirmed_at` nem `canceled_at`, a 5 dias do evento mais antigo. Reforça a hipótese
  de `1` = criada, sem pagamento confirmado. O domínio de `transactions.situation` continua
  sem decisão.
- A LM **recria o anúncio a cada evento**: uma negociação por anúncio nos 129, então o id do
  anúncio do anexo já identifica o evento.

## Onde está a aprovação do comitente (vendedor)

Medido em **2026-12-15** (conexão direta), nos 268 anúncios do Painel de Resultados (LM, C6, VWFS,
BB e Mercado Pago, eventos de 04 a 12/12) e em todas as negociações com fim de ofertas em 2026.
**Leitura inferida do cruzamento, não informada por quem fez o sistema.** Não existe coluna
"aprovado" na negociação: os `approved` do esquema são de catálogo (`accessories`, `bodyworks`,
`brands`, `models`, `versions`).

A decisão do vendedor está em três lugares, que andam juntos sem exceção nos 268:

| `an.status` | `situation_counterproposal` | `offers.situation` da `offer_actual_id` | `an.seller_at` | leitura |
|---|---:|---:|---|---|
| 13 Em Análise Vendedor | vazio ou 2 | 1 | vazio | esperando o comitente |
| 2 / 3 / 7 (venda) | 3 | 4 | preenchido | **aprovou** a oferta |
| 2 / 3 / 7 (venda) | 4 | 4 | preenchido | o comprador aceitou a contra do vendedor |
| 9 Em Análise Comprador | 1 | 1 | vazio | contra do vendedor esperando o comprador |
| 14 Vendedor Rejeitou | 5 | 3 | vazio | **recusou** |
| 15 Comprador Rejeitou | 6 | 3 | vazio | o comprador recusou a contra |
| 11 Sem Ofertas | vazio | sem oferta | vazio | sem lance |

- **`advertisement_negotiations.seller_at`** (uma das 5 colunas ocultas) é a **hora em que a venda
  fechou pelo vendedor**: preenchida em 93 de 93 vendas do painel e em 0 das 61 recusas. Nas
  vendas, de 24 h a 6 dias depois do fim das ofertas (mediana de 49 h). Em 2026: 1.912 de 1.943
  em status 2, 552 de 556 em 3, 5.166 de 8.950 em 7 (a venda antiga não tem), 1.096 de 2.092 em
  18, e quase nunca nos outros. **A recusa não tem hora** nessa tabela.
- **`offers.situation`** (de cada oferta): `1` em análise, `2` superada por outro lance (1.230 das
  1.530 ofertas desses anúncios), `3` recusada, `4` aceita. `5` a `8` são raros (32 desde 01/11),
  sem leitura.
- **`situation_counterproposal = 2`** apareceu uma vez, com status 13: provavelmente a contra do
  comprador esperando o vendedor (não confirmado).
- **`advertisement_negotiations.reason`** **não** é motivo de aprovação ou recusa. Nos anúncios
  do painel é o registro de reativação ("Reativar: <valor ou texto>. por <nome> (<id>) em <data>"),
  e em 2026 está cheio no status 10 Cancelado (7.134 de 7.684). Leva nome de funcionário: não
  copiar para relatório.

## As 5 colunas ocultas de `advertisement_negotiations`

O diagrama do banco documenta 32 colunas; a tabela tem **37**. Como o
`information_schema` é bloqueado pelo MCP (ver `automations/n8n-sdk/README.md`),
saíram por `SELECT *` numa linha, na execução 50069. As cinco que faltavam:

`close_seller_analysis_even_if_vmv_reached`, `receive_proposal_above_from_realtime`,
`show_client_name`, `reason`, `seller_at`.

🔴 **Não existe status de documentação aqui.** As 37 colunas são todas de preço,
oferta, prazo e disputa. Somado ao fato de que toda coluna `document` do esquema
documentado é CPF/CNPJ, o caso está fechado por esse lado.

`advertisements` tem **12** colunas e **nenhuma de URL** — o link do anúncio tem
que ser composto (padrão em `automations/n8n-flows/lista-lm-propostas.md`).
`whitelabels` tem **43**, incluindo `url`, `configurated_url`, `url_webapp` e
`authorized_domains`: o domínio de cada canal existe, se um dia o link precisar
levar o lojista ao canal dele em vez do marketplace.

## `vehicle_precautionary_reports.situation` — o laudo cautelar

Medido na sonda **50346** (2026-09-11). VARCHAR, cinco valores, legíveis:

| situation | laudos | leitura |
|---|---:|---|
| `nao_informado` | 69.580 | laudo existe mas não traz resultado — **é a maioria, 78%** |
| `aprovado` | 10.922 | limpo |
| `aprovado_com_apontamento` | 4.619 | passou com ressalva |
| `reprovado` | 2.995 | não passou |
| *(vazio ou nulo)* | 850 | |

⚠️ **`nao_informado` não é ausência de laudo — é laudo sem veredito.** São
coisas diferentes e as duas existem: 95,8% dos veículos ofertados têm linha em
`vehicle_precautionary_reports`, mas quase quatro em cada cinco dessas linhas
não dizem o resultado. Qualquer "% por status de laudo" que trate
`nao_informado` como "sem laudo" mistura as duas e mente.

Uma linha por veículo: `n` e `COUNT(DISTINCT vehicle_id)` batem nos cinco
valores, então não há histórico de laudos por veículo — é o estado atual.

## `transactions.buyer_applicability_price` / `seller_applicability_price` — as taxas da venda

A do comprador e a do comitente (quem paga está em `fee_applicabilities.charge_from`). Nem toda venda tem as duas, e o C6
não tem nenhuma. Números em `projetos/painel-resultados/indicadores.md` (24/12/2026).

## `transactions.situation` — a compra

Medido na sonda **50346**. Só **três** valores, e o significado **não** foi
decidido:

| situation | transações | lojas compradoras |
|---:|---:|---:|
| 2 | 9.183 | 808 |
| 1 | 2.411 | 644 |
| 3 | 1.861 | 435 |

Não confundir com `advertisement_negotiations.status`, que tem 12 valores e
significado documentado. São tabelas diferentes com colunas homônimas.

🚨 **Antes de usar "comprou" em qualquer regra, decidir quais desses três
contam.** A diferença é grande: 808 lojas no valor 2 contra 435 no valor 3.

### Decifrado em 2026-12-16 (conexão direta, Painel de Resultados)

Cruzando a última transação da oferta vencedora (`offer_id = offer_actual_id`) com o status da
negociação, nas vendas (2, 3, 7, 18) dos eventos encerrados de 01/09 a 16/12/2026:

| `situation` | leitura | junto de `an.status` | casos |
|---:|---|---|---:|
| 1 | **em aberto** (sem pagamento confirmado) | 2 (922) e 3 (248) | 1.183 |
| 2 | **paga / concluída** | 7 (2.703 de 2.716) | 2.705 |
| 3 | **cancelada** | 18 (645 de 651) | 657 |

- `payment_confirmed_at` vem em 2.333 das 2.716 vendas em 7: **369 vendidas sem a data**. Para "pago",
  usar status 7 **ou** `situation = 2`, não só a data.
- Cancelada **depois de paga**: 134 em 18 com `payment_confirmed_at` e `canceled_at`.
- 8 negociações em 2 com a transação em 3 (cancelada sem a negociação ir a 18). E 10 sem transação.
- **`cancellation_reason`** é uma lista fixa do sistema ("Falta de fluxo financeiro" 321, "Solicitação do
  vendedor" 243, "Divergência entre o veículo e o laudo apresentado" 13, "Compra do veículo sem considerar
  sua localização" 5) mais **"Outro: <texto livre>"** (desde 06/2026). O painel agrupa por palavra
  (`painel-resultados/cruzar-resultados.js`).
- 🔴 **A LM não dá baixa de pagamento no sistema.** Em 2026 as vendas da LM (loja 9830) ficam em 2 ou 3
  com a transação em 1, e só mudam quando são canceladas (18). Desde agosto nenhuma chegou a 7. "Em
  aberto" na LM não é inadimplência.
- `seller_at`, `payment_confirmed_at` e `canceled_at` estão em **hora de Brasília** (pico entre 8h e 18h,
  medido em 16/12), como `finish_date_event`. O `NOW()` do banco é UTC: "agora" = `NOW() - INTERVAL 3 HOUR`.
- **Venda sem `seller_at`** = aprovação sem o vendedor: oferta acima do VMV numa negociação que não pede
  análise do vendedor. É o **Itaú inteiro** (682 vendas em 90 dias, nenhuma com `seller_at`) e parte do C6.
- Tempo de aprovação (`seller_at` − fim do evento), mediana em 90 dias: 25 h no geral; LM 25 h, VWFS Leves
  25 h, C6 42 h, Scania 51 h. Números em `projetos/painel-resultados/indicadores.md`.

## ⏳ Três tabelas só têm cerca de UM ANO de histórico — mas `offers` não

Medido na sonda **50346**, e é a descoberta que mais restringe o que dá pra
prometer:

| tabela | registro mais antigo |
|---|---|
| `access_logs` | 2025-08-31 |
| `vehicle_precautionary_reports` | 2025-08-31 |
| `transactions` | 2025-09-02 |

A coincidência de duas tabelas começarem no **mesmo dia** aponta migração ou
política de retenção, não início de operação — `user_access` vai a 2022 para as
mesmas lojas.

### `vehicle_precautionary_reports`: a data é a da migração, o laudo é mais velho

Medido em **2026-12-03** (Fase 0 do estudo de conservação, conexão direta): o
laudo dos veículos vendidos **antes** da migração está na tabela, com
`created_at` no dia da migração. Na Cars2You, as vendas disputadas de leves de
dez/2023 a ago/2025 têm laudo em 52% a 95% dos casos, conforme o mês (quase todos criados em
2025-08-31); na Dealers (tabela começa em **2025-09-02**), em praticamente 100%.
Consequência: **`created_at` do laudo não diz quando o carro foi vistoriado**, e
o histórico de laudos vai além de um ano. Laudos de vendas desde out/2025 foram
criados antes da venda ou no mesmo mês (4.682 de 4.683 na Cars2You, 7.816 de
7.816 na Dealers). Números em
[`precificacao/indicadores.md`](../projetos/precificacao/indicadores.md).

### `access_logs` tem um buraco de 34 dias: 06/02 a 11/03/2026

Medido em **2026-11-06** (conexão direta, `COUNT(DISTINCT DATE(created_at))`
por mês): fevereiro/2026 tem registro em **5 dias** (01 a 05/02) e março em
**20** (12 a 31/03). Entre 06/02 e 11/03 não há **nenhuma** linha. Os dias
vizinhos têm 10 a 19 mil linhas. Os demais meses, de dez/2025 a out/2026, estão
completos.

Consequência: todo "acessou" ou "com acesso" de fevereiro e março/2026 sai
**subcontado**. No Painel de Eventos Cars2You (aba Mensal), fevereiro mostra 16%
dos veículos com acesso, contra ~90% nos outros meses. O painel conta os dias
com registro por mês e avisa o mês incompleto. A causa (falha de gravação,
expurgo) não foi apurada.

⚠️ **Corrigido em 2026-09-11 (sonda 50347): isto vale para essas três
tabelas, NÃO para o banco todo.** `offers` começa em **2020-06-24**, com
749.109 ofertas. A generalização anterior ("o banco só tem um ano") estava
errada e mudava uma conclusão prática:

| pergunta | verificável? |
|---|---|
| "nunca **ofertou**" | ✅ sim — `offers` cobre 6 anos |
| "nunca **acessou**" | ❌ não — só "não desde 31/08/2025" |
| "nunca **comprou**" | ❌ não — `transactions` só desde 02/09/2025 |

🚨 Qualquer segmentação com faixa "nunca acessou" está medindo "não nos
últimos 12 meses" e precisa dizer isso na tela, senão promete uma certeza que
o dado não tem.

`user_access` (via `user_shops`) alcança 2022 e é a saída quando a pergunta
for mesmo "nunca". Custa um join a mais e não tem `shop_id` direto.

## Contato de loja: o e-mail praticamente não existe

Medido na sonda **50346**, nas 1.298 lojas com oferta nos últimos 6 meses dos
seis canais:

| coluna de `shops` | preenchida |
|---|---:|
| `comercial_number` | 1.029 (79,3%) |
| `whatsapp_number` | 1.026 (79,0%) |
| `privative_number` | 116 (8,9%) |
| `comercial_email` | **75 (5,8%)** |
| `privative_email` | **62 (4,8%)** |

⚠️ Telefone é coluna utilizável; **e-mail em `shops` não é**.

✅ **O e-mail existe — em `users`, via `user_shops`** (medido na sonda 50347):

| medida | valor |
|---|---:|
| lojas da base com usuário vinculado | 1.291 de 1.298 |
| lojas com pelo menos um e-mail | **1.291 (99,5%)** |
| usuários vinculados | 1.534 |
| usuários com e-mail | 1.534 (100%) |

**5,8% em `shops` contra 99,5% em `users`.** A fonte do e-mail de loja é
`users`, sem dúvida.

⚠️ 1,19 usuário por loja — a maioria tem um só, mas parte tem vários, então
"o e-mail da loja" exige regra de desempate. `user_shops.function` **não
serve**: está nulo em 15.994 dos 20.634 vínculos. Usar **menor `user_id`**,
pelo mesmo motivo que a moda usa `MIN(item_id)`: é determinístico entre runs.

🔴 **`privative_*` é contato pessoal, não da empresa.** Em relatório que vai
pro SharePoint do time, o defensável é `comercial_*` e `whatsapp_number`.

## `advertisements.fipe_price` é a coluna de FIPE que está preenchida

Medido na sonda **50346**, sobre as 104.305 ofertas da janela de 6 meses:

| coluna | preenchida |
|---|---:|
| `versions.code_fipe` | 89.944 (86,2%) |
| `advertisements.fipe_price` | 89.327 (85,6%) |
| `vehicles.fipe_price` | 66.514 (63,8%) |

**Não existe tabela de preço FIPE por código.** `code_fipe` é só o código; o
valor vive denormalizado nas outras duas, e elas divergem entre si em 633
ofertas. Para cálculo de deságio, usar `advertisements.fipe_price` — é a do
anúncio, tem 22 pontos a mais de cobertura, e é contemporânea da oferta.

🚨 **Há lixo nos extremos.** Deságio calculado sobre a última oferta vai de
**−1.586%** a **+94%**: existe oferta 16 vezes acima da FIPE registrada. Média
simples por loja é destruída por um caso desses — qualquer agregação precisa
de corte de outlier declarado.

## `shops.situation` — seis valores, e só um opera

Medido na sonda **50347**, nas 21.188 lojas dos seis canais:

| situation | lojas | com oferta em 6M |
|---:|---:|---:|
| **3** | 17.250 | **1.285** |
| 1 | 3.419 | 0 |
| 2 | 442 | 0 |
| 5 | 37 | 5 |
| 6 | 24 | 8 |
| 4 | 16 | 0 |

`3` é o estado operante: 99% das lojas que ofertam estão nele. `1`, `2` e `4`
somam **3.877 lojas com zero oferta** — provavelmente cadastro em andamento ou
encerrado. `5` e `6` são residuais mas **ofertam**, então não são inócuos.

⚠️ "Lojas ativas" não tem definição única no banco. Se a intenção for
`situation = 3`, dizer isso explicitamente — e lembrar que 13 lojas da base
(5 + 8) ficariam de fora.

## `user_shops.function` — medido, e não serve para escolher contato

Medido na sonda **50347**. 13 valores em 20.634 vínculos, mas **15.994 (77%)
são `NULL`**. Curiosidade útil: a função `23` tem 958 vínculos e apenas **9**
usuários com e-mail, contra quase 100% nas outras — é outro tipo de usuário.

Conclusão prática: **não dá para usar `function` como "este é o contato da
loja"**. Para escolher um e-mail entre vários, usar menor `user_id`.

## Segmentação de loja por recência: a base avaliada não segmenta

Medido na sonda **50347** com a regra de sete faixas do Thomas, trocando
"comprou" por "ofertou".

| # | categoria | na base (1.298) | no universo (21.188) |
|---:|---|---:|---:|
| 1 | Diamante — ofertou ≤ 30d | 665 (51,2%) | 665 (3,1%) |
| 2 | Ouro — ofertou ≤ 6 meses | 617 (47,5%) | 617 (2,9%) |
| 3 | Prata — já ofertou, acessou ≤ 90d | 9 | 379 |
| 4 | Recuperação — já ofertou, sem acesso | 7 | 1.343 |
| 5 | Lead Quente — acessou, nunca ofertou | 0 | 1.432 |
| 6 | Lead Morno — sem acesso, nunca ofertou | 0 | 1.417 |
| 7 | Lead Frio — nunca acessou nem ofertou | 0 | 15.335 (72,4%) |

🚨 **Na base do relatório a segmentação é degenerada: 98,8% cai em 1 ou 2.**
E é por construção — a base *é* "lojas que ofertaram nos últimos 6 meses",
então nenhuma pode ser "nunca ofertou". Um campo com dois valores possíveis
não segmenta nada.

⚠️ As 16 lojas em 3 e 4 **não são exceção real**: são artefato de unidade. A
base usa 6 meses de calendário (184 dias nesta janela) e a faixa 2 usa
`INTERVAL 180 DAY`. Os 4 dias de diferença produzem as 16. Ao implementar,
usar a **mesma** definição nos dois lugares.

Os sete só existem sobre o universo inteiro de lojas — é lá que a
segmentação tem para onde variar.

## `event_shops` — o DONO do evento, não quem pode comprar

Medido em **2026-09-23** por conexão direta (`consulta.py --base cars2you`).

| medida | valor |
|---|---|
| linhas | 4.785 |
| eventos com registro | 4.759 (de 8.341 não apagados) |
| lojas distintas | 81 |
| lojas por evento | 1 em 4.736 eventos; 2 a 4 em só 23 |
| primeiro registro | 2025-08-31 (mesma data de corte de `access_logs`) |

**É a loja que vende no evento — o comitente.** Em 4.323 dos 4.785 pares
(90%) a loja é quem anuncia veículo naquele evento (`advertisements.shop_id`);
em só 61 ela deu lance. Nos 31 eventos do recorte do Radar em 23/09 a
coincidência foi total: um registro por evento e nenhum veículo de outro
vendedor. São os nomes conhecidos (LM Transportes, Outlet Netcarros, Banco
Volkswagen, C6 Bank Lojista, Itaú, Scania, Bradesco, Vamos, Addiante…).

Conclusão prática: **não serve como trava de loja compradora.** Para quem
pode comprar, ver a seção abaixo. Para o vendedor de um veículo,
`advertisements.shop_id` já responde, e vale também para evento anterior a
2025-08-31, onde `event_shops` não existe.

## Quem pode ver um evento: whitelabel E grupo de cliente

Medido em **2026-09-23** por conexão direta, sobre os 31 eventos com fim entre
23/09 e 30/09 nos canais do Radar (4, 7, 43, 48, 62, 65).

Duas travas, as duas por evento:

| trava | tabela do evento | como a loja chega nela |
|---|---|---|
| canal | `event_whitelabels` | `shops.whitelabel_id` — direto |
| grupo | `event_client_groups` | **pelo usuário**: `user_shops` → `user_clients_group` |

🔴 **O grupo mora no USUÁRIO, não na loja.** Não existe `shops.client_group_id`.
Uma loja "está" num grupo quando algum usuário dela está. Por isso uma loja
herda a união dos grupos de todos os seus usuários: média de **7,97 grupos por
loja**, máximo de 131, e só 7 de 1.316 lojas sem grupo nenhum.

**`event_client_groups` não tem coluna de tipo.** Todo grupo listado entra da
mesma forma, sem marcação de "permite" ou "bloqueia". Mesmo assim, há grupos
com nome de bloqueio sendo alvejados: "Bloqueio Banco" (id 102) em 19 dos 31
eventos, "PJ Bloqueado LM" (109) em 9. O significado desses nomes não foi
confirmado.

**Todo evento do recorte tinha grupo** (4 com um, 27 com vários, até 8). Os
grupos mais alvejados são largos: "Marketplace Cars2you" (11) cobre 898 das
1.316 lojas da base, "Marketplace Cars2you sem CNAE" (50) cobre 600, "iCarros
PJ" (5) cobre 565.

⚠️ **Grupo inativo ainda é alvejado.** `client_groups.status = 0` em "Base
compradora LM" (92, 10 eventos) e "VD Itaú - Feirão IGA" (130, 2 eventos).

⚠️ **Super-usuários contaminam o vínculo loja → grupo.** Distribuição de
usuários por quantidade de lojas vinculadas:

| lojas por usuário | usuários | com e-mail @cars2you.com.br |
|---|---:|---:|
| 1 | 16.992 | 68 |
| 2-3 | 337 | 38 |
| 4-10 | 72 | 12 |
| 11-20 | 23 | 10 |
| 21-50 | 22 | 6 |
| 51+ | 14 | 7 |

O maior está em 354 lojas; o 52370 está em 328 lojas com 14 grupos. Quem passa
de 10 lojas é conta interna ou de assessoria, não comprador, e leva todos os
seus grupos para centenas de lojas. Para medir "a loja está no grupo", decidir
se esses usuários contam.

### Os grupos da Fenauto 2026 (medido em 2026-11-12)

| id | nome | status | usuários | quem alveja |
|---:|---|---|---:|---|
| 148 | VD Itaú - Fenauto 2026 | ativo | 188 | os três eventos do IGA 24377-24379 (só ele) |
| 69 | Parceiros C6 - Geral | ativo | 3.707 | os eventos do C6 24368 e 24384 (com o 146) |
| 146 | Parceiros C6 - Exclusivo SP | ativo | 1.708 | idem |
| 149 | Fenauto 2026 | **inativo** | 0 | ninguém (criado em 06/11) |

**Não existe grupo da Fenauto do C6.** Os eventos C6 da Fenauto alvejam os grupos
largos de parceiros. O equivalente do 148 em anos anteriores é o 133 "VD Itaú -
Fenauto 2025" (375 usuários). Os 188 do 148 entraram no grupo de 29/10 a 12/11,
151 deles em 11/11.

⚠️ **O 148 tem 15 usuários @cars2you.com.br e 6 @itau-unibanco.com.br.** Três
dos internos estão ligados a 198, 305 e 331 lojas: sem tirá-los, "a loja está no
grupo" vira 992 lojas em vez de 163. Os painéis da Fenauto (12/11) filtram
usuário por e-mail: fora `@cars2you.com.br`, `@itau%`, `@c6bank%` e `%teste%`.

## `access_logs` não tem índice (shop_id, created_at)

Medido em **2026-09-23**: 3,3 milhões de linhas, 1,07 GB. Os índices com
`shop_id` são `(shop_id)` sozinho e `(advertisement_id, event_id, shop_id,
user_id)`. `MAX(created_at) ... GROUP BY shop_id` varre o índice inteiro
(`EXPLAIN`: `type=index`, 3.332.592 linhas) e leva **~14s por passada** pela
VPN.

No MCP, onde cada página `OFFSET` refaz o agregado inteiro, isso se multiplica
pelo número de páginas. Com 27 páginas são ~6 minutos só para a data do último
acesso. Para comparação, o mesmo agregado sobre `offers` (740 mil linhas, todo
o histórico) leva ~5s.

✅ **O atalho (23/12/2026):** o último acesso sai do MAIOR `id` por loja, que o índice `(shop_id)` resolve sozinho:
`(SELECT shop_id, MAX(id) mid FROM access_logs GROUP BY shop_id) m INNER JOIN access_logs al ON al.id = m.mid`, ~3 s para
as 6.691 lojas. Partir dele (`INNER JOIN shops`); em `LEFT JOIN` a partir de `shops` a consulta passa de 7 minutos.

## `access_logs.route` — o que cada acesso é

Medido em **2026-09-28** por conexão direta, nos acessos do WL 43 desde
29/08 (34.767 acessos, 556 lojas, 3 sem loja).

| rota | o que é | `advertisement_id` / `event_id` |
|---|---|---|
| `/bem-vindo` | a tela depois do login — 10.475 acessos, 532 lojas | vazios |
| `/anuncios/veiculos` (com ou sem `?event=…`) | a vitrine | vazios, **mesmo com o evento na URL** |
| `/evento/{id}` | a página do evento | só `event_id` |
| `/anuncio/veiculo/{marca}/{modelo}/…` | o anúncio | **os dois**, sempre |

Conclusões práticas:
- **"Logou" = qualquer linha de `access_logs` da loja no WL.** O `/bem-vindo`
  sozinho pega 96% das lojas que aparecem.
- **"Acessou um anúncio" = linha com `advertisement_id`.** Nenhum acesso a
  anúncio veio sem `event_id` na janela (0 de 14.619), então dá para saber de
  qual evento veio o acesso ao carro.
- 🚨 **Acesso bruto engana.** Um anúncio teve 575 acessos de **uma loja só**.
  Para medir interesse, contar **lojas distintas**, não linhas.
- O índice `idx_access_logs_whitelabel_adv_event` começa por
  `whitelabel_id`: filtrar por WL + data varre ~1,46 milhão de linhas e leva
  **~4s**. Cruzar cada acesso com o intervalo de cada evento por `BETWEEN`
  (join por faixa de data) passou de **5 minutos** e foi abandonado. Cortar
  pelo `event_id` (igualdade) leva 3s.

## Não existe código de loja de parceiro no banco — a chave é o CNPJ

Medido em **2026-10-02** por conexão direta, sobre as 3.202 lojas do WL 43
(C6), contra a carteira de representantes do C6 (`Cod_Loja`, tabela de dados
"Carteira C6 - Lojas" no n8n).

Nenhuma coluna guarda o código de loja do parceiro:

| candidata | o que tem |
|---|---|
| `shops.customer_information` (varchar 20) | uma **configuração**: `codigo_nome` (2.302 lojas) ou `codigo` (122) — não é código |
| `shops.observation` | vazia nas 3.202 |
| `shop_integrations.integration_id` | vazio no WL 43 |
| `users.code` (via `user_shops`) | em 98 lojas; 20 valores batem com **algum** `Cod_Loja` da carteira e **nenhum** com o do mesmo CNPJ — coincidência de número curto |
| `registration_logs.notification_message` | 435 do WL 43, até 43 caracteres, sem código |
| `whitelabel_leads`, `sale_networks`, `business_units`, `wallets` | nenhuma coluna de código |

Nenhuma coluna em todo o banco tem nome com `code`/`codigo`/`external`/
`store`/`loja` que sirva (busca no `information_schema`).

**O cruzamento por CNPJ quase não sofre com a duplicação da carteira:** dos
101 CNPJs repetidos na carteira (640 linhas, filiais de um mesmo CNPJ), só
**1** é de loja do WL 43 — o próprio "C6 Bank Lojista" (36 linhas, 17 GPs
diferentes). No banco, 44 CNPJs estão em mais de uma loja do WL 43 (3.202
lojas, 3.150 CNPJs) e herdam o mesmo representante.

## VMV de R$ 100.000 é provisório (`advertisement_negotiations.min_sale_price`)

Medido em **2026-10-14** comparando duas coletas do Painel de Precificação
(conexão direta e execução 61975 do n8n), com horas de diferença, sobre os
carros não vendidos cadastrados em 30 dias:

| | coleta local | execução 61975 |
|---|---:|---:|
| VMV = 100.000,00 exato | 91 | 31 |

Os 60 que saíram do 100.000 passaram a valores como 27.900, 21.100, 17.700 —
o VMV real. É o valor **mais repetido** da base (o seguinte, 64.000, aparece
22 vezes). Dos 31 restantes, 26 são do **C6 Bank Lojista**. Leitura: o carro é
cadastrado com 100.000 e o VMV de verdade entra depois.

Consequência: VMV = 100.000 **não é o pedido do cliente**. Comparado ao preço
do modelo, aparece como "VMV mais de 100% acima" e polui o confronto.
⚠️ Não confirmado com quem cadastra — é inferência do padrão.

## O veículo, o anúncio e a negociação: quem é estável

Medido em **2026-10-28** por conexão direta, sobre as 27.864 negociações dos
eventos dos seis canais com fim nos últimos 30 dias (números em
[`projetos/painel-eventos-cars2you/indicadores.md`](../projetos/painel-eventos-cars2you/indicadores.md)).

| | o que é | estável entre eventos? |
|---|---|---|
| `vehicles.id` | o carro | **sim** — a chave de "veículo distinto" |
| `advertisements.id` | o anúncio | **não na LM**: um anúncio novo a cada feirão (23.495 anúncios de 2.781 veículos em 30 dias). Fora da LM, também um por negociação nessa janela |
| `advertisement_negotiations.id` | o carro naquele evento | não — uma por evento |

- 🔴 **`vehicles.created_at` é o dia da primeira negociação do carro**, não o
  dia em que ele estreia em evento: 4.936 de 4.940 veículos foram criados no
  mesmo dia da primeira negociação da vida, e o evento é montado dias antes
  de abrir. Para "veículo novo no dia", usar o início das ofertas do
  primeiro evento (`MIN(events.start_date_offer)` sobre as negociações do
  veículo).
- Contar anúncio ou negociação como "veículo" multiplica a LM por ~8 em 30
  dias.
- **Republicar é abrir uma negociação nova no evento seguinte**, com
  `event_id` dele. A negociação do evento anterior fica como está (status 11,
  sem apagar). Visto em **2026-11-13** no IGA da Fenauto: o 24378 fechou em
  12/11 às 16h, e as 10 negociações dos carros que voltaram no 24379 foram
  criadas no mesmo dia às 18h09. Assim, quem conta as negociações de um evento
  já pega os republicados, mas só depois que eles são gravados. Números em
  [`projetos/mega-evento-fenauto/indicadores.md`](../projetos/mega-evento-fenauto/indicadores.md).

## Oferta vencedora sem loja existe fora do C6

Medido em **2026-10-28**: 3 vendas (status 2 e 7) do Marketplace com a oferta
vencedora (`offer_actual_id`) de `buyer_shop_id` **nulo**, não apagada. No C6
nunca aconteceu (seção acima, "O desfecho de uma negociação do C6"). Quem
conta "lojas que compraram" perde essas vendas; quem conta "veículos
vendidos", não deve perder.

Medido em **2026-11-12**: a vencedora sem loja é **lançada por usuário
interno**. A oferta 2094662, da negociação 516768 (evento 24377 do IGA, vendida,
status 7), tem `buyer_user_id` 211313, um usuário @cars2you.com.br sem nenhuma
`user_shops`. É venda registrada à mão: a negociação está vendida, mas não se
sabe a loja compradora. Em 2026 (ofertas não apagadas, `created_at` de
01/01/2026 em diante) há **918 ofertas sem loja**, e **93** delas são
vencedoras de negociação em status 2, 3 ou 7. Os painéis da Fenauto contam essa
venda nos vendidos e no valor vendido, e não nos compradores (12/11).

## `user_profiles.register_form` — a campanha do cadastro

Medido em **2026-11-03**. Mora no **perfil do usuário**, não na loja: a loja
"veio da campanha" quando algum usuário dela (`user_shops`) tem o perfil.

| `register_form` | perfis | |
|---|---:|---|
| vazio | 58.355 | o grosso, sem formulário |
| `padrao` | 6.739 | 2 valores |
| `null` (o texto) | 4.565 | 3 valores |
| **`campanha`** | **557** | 14 valores em `register_form_value`, desde 10/2023 |
| `teste` | 1 | |

Em `campanha`, o `register_form_value` é o nome da campanha ou da pessoa que
cadastrou: "Fenauto 2025 IGA" (227, de 19 a 24/11/2025), "Outlet NetCarros"
(110), "Evento C6 Exclusivo SP" (98, 06 a 16/10/2026), "Club 50" (41), dois
"VD IGA - <região>" e oito com nome de consultor.

- **A data do perfil não é a da loja.** Das 226 lojas da Fenauto 2025, 11
  existiam antes (2020 a 2023, uma em 09/2025): o usuário novo entrou numa
  loja antiga.
- O `LIKE` é sem caixa (a colação acha "Fenauto" com `'%fenauto%'`).
- Em 03/11/2026 **não há perfil da Fenauto de 2026**. Uma campanha nova com
  outro nome no formulário não é achada por `'%fenauto%'`.
- **Em 11/11/2026 chegou a campanha de 2026: "Fenauto 2026 IGA"**, mesmo formato
  da de 2025 ("Fenauto <ano> IGA"). No 1º dia da feira: 18 perfis de 18 lojas, de
  09:30 a 12:37, nenhuma loja apagada. Separar as duas pede o ano no `LIKE`
  (`'%fenauto 2026%'`) — é o que o cartão de regiões do Mega Evento Fenauto (IGA) faz.

## O evento 266 "Anúncios cancelados" é um balde, não um evento

Aberto de **2021-05-25 a 2025-12-16**, whitelabel 7, 10.127 negociações (7.676
de vendedores do IGA), status 0. Quem recorta evento "aberto num período"
pega ele em qualquer janela até dez/2025. Medido em 2026-11-03; o Mega
Evento Fenauto corta evento com mais de 31 dias de duração por causa dele.

## Categoria do veículo: `categories` e `category_groups`

Medido em **2026-11-06** (conexão direta), para as metas do Painel de
Eventos Cars2You. `vehicles.category_id` → `categories.category_group_id` →
`category_groups`.

| grupo | categorias (id) |
|---|---|
| 10 Leves | 1 Veiculos, 2 e 9 Automovel, **6 Motocicleta**, 8 Utilitario |
| 2 Pesados | 3 Cavalo Mecânico, 5 Caminhao, 7 Onibus, 10 Semireboque, 14 Pesados, 16 Chassi, 18 e 24 Guindaste, 19 Cavalo mecânico com implemento, 20 Máquina, 21 Reboque, 13 "asdasd" |
| 8 Equipamentos | 4 Ferroviários, 17 Equipamentos |
| 11 Não informada | 22 Não informada |
| 1 "Grupo de categorias" | 11 zzTeste, 15 Particular, **23 Caminhao** |
| 6 "zGrupo Categoria" | 12 Categoria |

⚠️ **Moto está no grupo Leves** e há um **segundo "Caminhao" (23) fora de
Pesados**: agrupar só por `category_group_id` erra os dois. Nomes repetidos
(Automovel 2 e 9, Guindaste 18 e 24): agrupar por id, nunca por nome.

Nos eventos dos seis canais com fim desde 01/11/2025 (veículos distintos):
Automovel 21.217 · Utilitario 6.096 · **Não informada 4.964** · Caminhao (5)
1.993 · Motocicleta 363 · Reboque 214 · Semireboque 176 · Equipamentos 40 ·
Onibus 23. O resto não aparece.

A regra usada no painel (o `CASE` de `gera_metas.py` e `montar-consultas.js`):
Pesados = grupo 2 ou categoria 23; Leves = grupo 10, **motos inclusive**
(pedido do Thomas, 06/11 — numa primeira versão Motos era à parte);
Equipamentos = grupo 8; o resto (inclusive sem categoria) = Não informada.

**Na Dealers, a moto tem grupo próprio** (medido em **2026-11-18**, conexão direta):
categoria 6 Motocicleta → grupo **12 "Motos"**, que a Cars2You não tem. Os ids de
categoria são os mesmos nas duas bases (a Dealers não tem 1, 2, 3, 23 e 24). Quem
aplica a regra acima na Dealers precisa pôr o grupo 12 (ou a categoria 6) em Leves.

## Comitente: o mesmo dono tem nome diferente em cada base

Medido em **2026-11-18** nos 1.401 carros publicados nas duas bases em 2026
(Estudo de Republicações Dealers). `shops.name` do vendedor não bate entre a
Cars2You e a Dealers: "C6 Bank Lojista" e "C6 Bank" ↔ "BANCO C6 S.A.", "Banco
Volkswagen" e "Banco Volkswagen S.A." ↔ "BANCO VOLKSWAGEN S.A.", "GMF SERVIÇOS DE
MOBILIDADE LTDA" ↔ "GMF SERVICOS DE MOBILIDADE LTDA.", "BB Consórcios" ↔ "Banco do
Brasil". Cruzar por comitente pede um nome unificado (a tabela `DONOS` de
`automations/estudo-republicacoes-dealers/analisa.py`).

E **a Cars2You publica carro de outros donos por canal de revenda**: o mesmo carro
que na Dealers é do C6, do Banco Volkswagen ou do Mercado Pago aparece na Cars2You
como **Outlet Netcarros**; o que na Dealers é do Bradesco, do Banco GM ou do
Santander aparece como **Multifrota**. O dono é o da Dealers.

## Ainda sem decodificar

- `situation` e `status` de `advertisements`, `offers`, `vehicles`, `shop_stocks`
- o que significam os grupos de cliente com nome de bloqueio ("Bloqueio
  Banco", "PJ Bloqueado LM") quando aparecem em `event_client_groups`
- `events.situation` — aparece como 1, 3 e 4 nos eventos observados; o 4 sai
  em evento encerrado e no "Preparação Repasse", mas não foi confirmado.
  **Observado em 02/12/2026 (eventos do WL 43, 10/11 a 31/12, conexão direta):**
  os 8 já encerrados estão em 4; o que fecha hoje às 16h está em 3; o aberto a
  ofertas (02/12 18h → 04/12) em 1; os dois futuros sem veículo nenhum em 6
  (um criado na véspera, outro um placeholder de outubro). Leitura provável:
  6 = em preparação, 1 = em andamento, 3 = fechando ou em apuração (o de
  hoje), 4 = finalizado.
  Não confirmado com quem cadastra

## Veículo só cadastrado (sem negociação) e estoque sem FIPE — 2026-12-03

Medido para o relatório Estoque e precificação (`automations/precificacao/desagio/dados.py`), Cars2You,
leves sem moto, com `deleted_at IS NULL`:

- **Veículo sem nenhuma negociação** (`NOT EXISTS` em `advertisement_negotiations` via
  `advertisements.vehicle_id`): ~17 mil no total, quase tudo resíduo antigo. Cadastrados nos últimos
  180 dias: 144, e **121 deles são de loja de teste** (nome da loja do veículo, `vehicles.shop_id`,
  com "teste" ou "tutorial"): sobram 23. Na Dealers, 5 (3 sem teste).
- **Negociação de loja de teste**: 249 na Cars2You e 54 na Dealers entre vendas de 37 meses e estoque.
  O filtro é o nome da loja do anúncio (`advertisements.shop_id` → `shops.name`).
- **Estoque sem FIPE** (nem `advertisements.fipe_price` nem `vehicles.fipe_price`): 345 de 2.516
  (13,7%), concentrados em LM Transportes (126) e Banco C6 (65). Como não há tabela de preço FIPE,
  169 se recuperam pela mediana da FIPE do **mesmo `versions.code_fipe` e ano-modelo** em anúncios dos
  últimos 6 meses (no mesmo código e ano a FIPE varia ~2%, razão máx/mín mediana 1,024); os outros
  149 não têm nem código FIPE.

## Cluster do Itaú (`vehicles.cluster_id`, grupos G1–G17) — 2026-12-04

Engenharia reversa, sem documento do Itaú: **não é número do laudo nem faixa de preço; é uma matriz de
conservação × idade**, com uma terceira divisão que o banco e o laudo não explicam.

- **Onde mora:** `vehicles.cluster_id` → `clusters` (30 linhas: C1–C6, MT, M, Não informado, A, B,
  G1–G17, P, Avariado, este criado em 05/02/2026). Nos veículos da loja 594 (Itaú Unibanco) desde
  05/2025 vale G1–G17. Só leves, nenhuma moto.
- **Eixo 1, conservação:** o campo **"Status Itaú"** do laudo da Plenaver (Ótimo, Bom, Regular 1,
  Regular 2, Ruim, Sucata; linha abaixo de "Histórico de leilão / Status Itaú / Chassi Remarcado?").
  Laudo de outra vistoriadora (Auto 100%, Capital) não traz o campo. O laudo **não** traz o nome do
  grupo nem nota numérica; os 72 itens do "Estado do veículo" quase não acrescentam nada depois do Status.
- **Eixo 2, idade** (ano do cadastro − ano-modelo): até 6 anos, 7 a 11, 12 ou mais.
- **Eixo 3, km por ano alto:** carro de até 6 anos com mais de ~40 mil km/ano vai para G4 (Bom) ou G5
  (Regular 1).
- **Matriz atual (cadastro desde mar/2026):**

  | Status Itaú | até 6 anos | 7 a 11 | 12+ |
  |---|---|---|---|
  | Ótimo | G1 | G1 / G6 | G6 |
  | Bom | G1 (G4 se km/ano alto) | G6 | G6 |
  | Regular 1 | G9 / G10 / G11 (G5 se km/ano alto) | G6 / G7 / G8 / G14 | G12 |
  | Regular 2 | G11 (G15 aos 6) | G15 | G13 / G17 |
  | Ruim | — | G17 (G15 até 8) | G17 |

- **A regra mudou entre fev e mar/2026**, quando o Avariado foi criado: G3 e G16 deixam de ser usados,
  G2 quase some, e G1, G6, G15 e G17 absorvem os grupos vizinhos. Antes, Ótimo e Bom novos se dividiam
  em G1/G2/G3, Bom de 7+ anos ia para G7, Regular 2 de 7 a 11 anos para G14/G15, e Ruim para G16/G17.
- **Sem explicação:** dentro de Regular 1 (G9/G10/G11 e G6/G7/G8) e de Regular 2 velho (G13/G17), nem
  km, valor, marca, modelo, carroceria, UF, mês, nem os itens do laudo separam bem. Pode ser critério do
  Itaú fora dos dados (lote, origem) ou laudo refeito depois da classificação.
- **O VMV acompanha o grupo:** o VMV da 1ª negociação ÷ FIPE cai de 0,83 (G1) a 0,53 (G17), mas
  varia ±0,08 dentro do grupo. Não é um percentual fixo por grupo.

Números em `projetos/precificacao/indicadores.md`, seção "Cluster do Itaú".
