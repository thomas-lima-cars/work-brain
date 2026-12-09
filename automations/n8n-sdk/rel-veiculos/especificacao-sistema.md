# Radar de Estoque — especificação da aderência

O Radar ordena, para cada veículo em evento, as lojas compradoras pela **aderência** do
veículo ao perfil de compra de cada loja nos últimos 6 meses. Ele também faz o inverso:
para uma loja, ordena os veículos.

Este documento define as regras e as fórmulas para chegar a esse número. Ele não fixa
linguagem, tela nem arquitetura. As funções vêm como pseudocódigo neutro, e o SQL de
referência é MySQL 8.

**Convenções**
- "nulo" é ausência de dado. Um componente sem dado fica fora da conta; ele não vale zero.
- Toda data e hora é de **Brasília** (America/Sao_Paulo, UTC−3, sem horário de verão).
- O banco é o `cars2you_production`. Toda tabela tem exclusão lógica: toda leitura filtra
  `deleted_at IS NULL`, salvo onde se diz.

---

## 1. Visão geral

1. Recortar os veículos: a última negociação de cada veículo, em evento que encerra nos
   próximos 7 dias (§4).
2. Recortar as lojas: as que deram lance nos últimos 6 meses (§5).
3. Formar os pares (veículo, loja) que passam nas travas de acesso do evento (§6).
4. Montar o perfil de compra de cada loja (§7).
5. Derivar os atributos do veículo usados na fórmula (§8).
6. Calcular a aderência, a confiança e o score de cada par (§9).
7. Ordenar os pares pelo score (§10).

| termo | definição |
|---|---|
| par | (veículo, loja) que passou nas travas de acesso do evento do veículo |
| componente | uma das oito dimensões comparadas: preço, idade, km, deságio, modelo, categoria, laudo, UF |
| aderência | média ponderada dos componentes do par, de 0 a 100: quanto o veículo cai no perfil da loja |
| confiança | fator de 0 a 1 que desconta loja com pouco histórico |
| score | aderência × confiança; é o número que ordena |

---

## 2. Parâmetros

Recomenda-se que sejam configuração. Os valores abaixo são os padrões.

| parâmetro | padrão | o que faz |
|---|---|---|
| `WHITELABELS` | `[4, 7, 43, 48, 62, 65]` | canais que entram, para eventos e para lojas. 4 Trucks2you, 7 Marketplace Cars2You, 43 Canal de vendas C6 Auto, 48 Colaboradores C6, 62 Lance Fácil BTB, 65 Lance Fácil BTB Associados |
| `STATUS_OK` | `[1, 11, 14, 15, 18]` | status da última negociação que deixam o veículo entrar (§4.3) |
| `HORAS_ADIANTE` | `168` | alcance da janela de eventos (7 dias) |
| `MESES_HISTORICO` | `6` | janela do perfil de compra da loja |
| `CONFIANCA_MIN` | `5` | veículos de histórico a partir dos quais a confiança é 1 |
| `DESAGIO_MIN` / `DESAGIO_MAX` | `-100` / `95` | deságio fora desse intervalo é outlier e vira nulo |

---

## 3. Fontes de dados

| tabela | colunas | para quê |
|---|---|---|
| `events` | `id`, `finish_date_event` | recorte por data de fim |
| `event_whitelabels` | `event_id`, `whitelabel_id` | canais do evento (1:N) |
| `event_client_groups` | `event_id`, `client_group_id` | grupos do evento (1:N) |
| `client_groups` | `id`, `status` | grupo ativo ou não |
| `advertisement_negotiations` | `id`, `event_id`, `advertisement_id`, `status`, `value_actual` | negociação do veículo no evento |
| `advertisements` | `id`, `vehicle_id`, `shop_stock_id`, `fipe_price` | anúncio, FIPE, pátio |
| `vehicles` | `id`, `model_id`, `category_id`, `model_year`, `km`, `shop_stock_id` | o veículo |
| `shop_stocks` | `id`, `state` | UF do pátio do veículo |
| `vehicle_precautionary_reports` | `vehicle_id`, `situation` | laudo cautelar |
| `offers` | `id`, `buyer_shop_id`, `advertisement_id`, `price`, `created_at` | lances da loja |
| `shops` | `id`, `whitelabel_id` | a loja compradora |
| `shop_addresses` | `shop_id`, `state` | UF cadastral da loja |
| `user_shops`, `users`, `user_clients_group` | `shop_id`, `user_id`, `client_group_id` | grupos da loja, via usuários |

**Regras do banco que mudam o resultado**

- `NOW()` e `CURDATE()` respondem em UTC, mas `events.finish_date_event` e
  `offers.created_at` estão gravados em hora de Brasília. As datas de recorte são
  calculadas fora do SQL, em Brasília, e vão como parâmetro.
- `events.status` atrasa: o evento segue `1` por horas depois do fim. O recorte não usa
  essa coluna.
- A UF do veículo é a do **pátio** (`shop_stocks`), não a do endereço da loja vendedora.
- `vehicle_precautionary_reports.situation = 'nao_informado'` é laudo sem veredito. É
  diferente de não ter laudo.
- A FIPE vem do anúncio (`advertisements.fipe_price`), não do veículo.
- O grupo de cliente mora no **usuário**, não na loja.

---

## 4. Universo de veículos

### 4.1 Janela de eventos

```
agora   = instante atual em Brasília
hoje    = data(agora)
piso    = hoje 00:00:00                         -- evento que encerrou hoje continua até a meia-noite
teto    = data(agora + HORAS_ADIANTE) 23:59:59  -- o teto fecha no fim do dia alcançado
```

```sql
e.deleted_at IS NULL
AND e.finish_date_event BETWEEN :piso AND :teto
AND EXISTS (SELECT 1 FROM event_whitelabels ew
            WHERE ew.event_id = e.id AND ew.whitelabel_id IN (:WHITELABELS))
```

- O piso é a meia-noite de hoje, não o instante: um evento que encerrou às 14h segue na
  base até o dia virar.
- O teto é o fim do dia. Sem isso, o resultado mudaria conforme a hora em que o cálculo roda.

### 4.2 Uma linha por veículo: a última negociação

Primeiro acha-se a **última negociação** de cada veículo nos eventos da janela, **sem
olhar status**. Só depois se olha o status dela. Na ordem inversa, um carro vendido hoje
reapareceria pela negociação de ontem que ficou "Sem Ofertas".

```sql
SELECT a.vehicle_id, MAX(an.id) AS neg_id          -- "última" = maior an.id
FROM advertisement_negotiations an
JOIN events e         ON e.id = an.event_id AND <filtro da janela>
JOIN advertisements a ON a.id = an.advertisement_id AND a.deleted_at IS NULL
WHERE an.deleted_at IS NULL
GROUP BY a.vehicle_id
```

O veículo entra se a negociação escolhida tem `status IN STATUS_OK` e o veículo existe
(`vehicles.deleted_at IS NULL`). Se o mesmo veículo vier mais de uma vez, vale uma linha
só.

### 4.3 Status da última negociação

| status | nome | entra? | por quê |
|---:|---|---|---|
| 1 | Ativo | sim | em evento aberto |
| 11 | Sem Ofertas | sim | passou pelo evento e não vendeu |
| 14 | Vendedor Rejeitou | sim | idem |
| 15 | Comprador Rejeitou | sim | idem |
| 18 | Venda Cancelada | sim | idem |
| 9, 13 | Em Análise Comprador / Vendedor | não | há oferta viva |
| 2, 3, 7 | Aguardando Pagamento / Confirmação / Vendido | não | vendido |
| 8, 10 | Suspenso / Cancelado | não | fora do ar |

### 4.4 Dados do veículo

| campo | origem | regra |
|---|---|---|
| `evento_id` | `an.event_id` | dá os canais e os grupos do evento (§6) |
| `valor` | `an.value_actual` | 0 → nulo |
| `fipe` | `a.fipe_price` | 0 → nulo |
| `model_id` | `v.model_id` | comparado por id |
| `category_id` | `v.category_id` | comparado por id |
| `model_year` | `v.model_year` | 0 → nulo |
| `km` | `v.km` | 0 → nulo |
| `tem_laudo`, `situation` | `vehicle_precautionary_reports` | `LEFT JOIN`: veículo sem laudo não pode sumir; `tem_laudo` = a linha existe |
| `uf` | `shop_stocks.state` via `COALESCE(a.shop_stock_id, v.shop_stock_id)` | `normalizarUf` (§7.6) |

---

## 5. Universo de lojas

```sql
s.deleted_at IS NULL
AND s.whitelabel_id IN (:WHITELABELS)
AND EXISTS (SELECT 1 FROM offers o
            WHERE o.buyer_shop_id = s.id AND <janela de ofertas>)
```

A loja também precisa ter `qt_veiculos > 0` no perfil (§7.3).

- **"Loja" é a que deu o lance:** `offers.buyer_shop_id`.
- **Janela de ofertas**, a mesma em todas as consultas de loja:
  ```sql
  o.deleted_at IS NULL AND o.price > 0 AND o.created_at >= :data_ini
  ```
  com `data_ini` = `hoje − MESES_HISTORICO meses`, no mesmo dia do mês. Se esse dia não
  existe no mês de destino, usa-se o último dia desse mês. Divergir esse filtro entre as
  consultas faz linhas sumirem sem erro.

---

## 6. Elegibilidade do par

Um par **só existe** se a loja passa nas duas travas de acesso do evento do veículo. Fora
delas não há aderência baixa: o par não existe.

### 6.1 Trava de canal

```
loja.whitelabel_id ∈ (canais do evento ∩ WHITELABELS)
```

O evento pode alvejar vários canais. A regra é pertencer a um conjunto, não igualdade.

### 6.2 Trava de grupo de cliente

A loja herda a **união** dos grupos de **todos** os seus usuários vivos:

```sql
SELECT us.shop_id, ucg.client_group_id
FROM user_shops us
JOIN users u ON u.id = us.user_id AND u.deleted_at IS NULL
JOIN user_clients_group ucg ON ucg.user_id = us.user_id
```

Um grupo do evento só dá acesso se estiver ativo: existe em `client_groups`, com
`deleted_at IS NULL` e `status = 1`. **Todo grupo listado no evento dá acesso**, qualquer
que seja o nome.

```
passaTravaGrupo(evento, loja):
  se o evento não lista grupo nenhum:          verdadeiro       -- só vale a trava de canal
  ativos = grupos ativos do evento
  se ativos vazio:                             falso            -- nenhuma loja tem acesso
  retorna (grupos da loja ∩ ativos) não vazio
```

"Evento sem grupo" e "evento com todos os grupos inativos" **não** são a mesma coisa.

### 6.3 O que não é trava

- **UF:** é componente do score (§9). Um carro de SP aparece para uma loja de MG, com o
  componente de UF pesando contra.
- **Score mínimo:** não há corte de score para o par existir.

---

## 7. Perfil de compra da loja

Tudo é calculado sobre as ofertas da loja na janela de ofertas (§5), com uma linha por
loja.

### 7.1 Volume

```
qt_ofertas = quantidade de ofertas da loja na janela
```

`qt_ofertas` é o denominador de `pct_modelo` e de `pct_categoria` (§7.7).

### 7.2 A base do perfil numérico

A base é a **última oferta de cada par (loja, veículo)** na janela, a de maior `o.id`:

```sql
SELECT o.buyer_shop_id AS shop_id, a.vehicle_id, MAX(o.id) AS offer_id
FROM offers o
JOIN advertisements a ON a.id = o.advertisement_id AND a.deleted_at IS NULL
WHERE <janela de ofertas>
GROUP BY o.buyer_shop_id, a.vehicle_id
```

### 7.3 Perfil numérico

Sobre a base da §7.2, por loja. `ult` é a oferta, `v` o veículo e `aq` o anúncio da
oferta.

| campo | regra |
|---|---|
| `qt_veiculos` | quantidade de linhas: veículos distintos ofertados |
| `preco_medio`, `preco_desvio` | média e desvio de `ult.price` |
| `idade_media`, `idade_desvio` | sobre `ano_corrente − v.model_year`, com `model_year` 0 → nulo |
| `km_medio`, `km_desvio` | sobre `v.km`, com 0 → nulo |
| `desagio_medio`, `desagio_desvio` | sobre `100 × (1 − ult.price / aq.fipe_price)`, só com `aq.fipe_price > 0` e o valor dentro de [`DESAGIO_MIN`, `DESAGIO_MAX`] |

- O desvio é **amostral** (`STDDEV_SAMP`). Com um valor só, o desvio é nulo.
- Médias e desvios são arredondados em 2 casas; os de km, em 0.
- Nulos ficam fora da média e do desvio.
- `ano_corrente` é o ano de hoje em Brasília.

### 7.4 UF e laudo

Por loja, sobre as ofertas da janela cujo anúncio existe:

| campo | regra |
|---|---|
| `ofertas_base` | quantidade dessas ofertas |
| `ofertas_mesma_uf` | ofertas cujo veículo está num pátio da mesma UF da loja (ambas por `normalizarUf`; pátio não identificado não conta) |
| `laudo_aprovado` | `situation = 'aprovado'` |
| `laudo_apontamento` | `situation = 'aprovado_com_apontamento'` |
| `laudo_reprovado` | `situation = 'reprovado'` |
| `laudo_nao_informado` | `situation = 'nao_informado'` |
| `laudo_vazio` | laudo existe com `situation` vazio, nulo ou desconhecido |
| `laudo_ausente` | veículo sem linha de laudo |

Os seis baldes de laudo somam `ofertas_base`. A UF da loja entra por uma tabela derivada
com uma linha por loja, para não duplicar ofertas.

### 7.5 Moda de modelo e de categoria

Para cada loja, o item (modelo ou categoria) com mais ofertas na janela. Só contam
ofertas cujo anúncio e veículo existem e cujo item não é nulo. Em empate, vale o
**menor id**.

```sql
-- AG: ofertas por (loja, item)
SELECT o.buyer_shop_id AS shop_id, v.<campo> AS item_id, COUNT(*) AS n
FROM offers o
JOIN advertisements a ON a.id = o.advertisement_id AND a.deleted_at IS NULL
JOIN vehicles v       ON v.id = a.vehicle_id AND v.deleted_at IS NULL
WHERE <janela de ofertas> AND v.<campo> IS NOT NULL
GROUP BY o.buyer_shop_id, v.<campo>

-- moda: uma linha por loja
SELECT ag.shop_id, MIN(ag.item_id) AS item_id, MAX(ag.n) AS n
FROM AG ag
JOIN (SELECT shop_id, MAX(n) AS mx FROM AG GROUP BY shop_id) top
  ON top.shop_id = ag.shop_id AND ag.n = top.mx
GROUP BY ag.shop_id
```

### 7.6 Moda de laudo e UF da loja

**Moda de laudo:** o balde da §7.4 com mais ofertas. Em empate, vale o primeiro nesta
ordem: `aprovado`, `apontamento`, `reprovado`, `nao_informado`, `vazio`, `ausente`. Loja
sem `ofertas_base` não tem moda.

**UF da loja:** `shop_addresses.state` passada por `normalizarUf`:

```
normalizarUf(texto):
  t = maiúsculas(apara(texto))
  se t é uma das 27 siglas:            t
  se t = 'S.P':                        'SP'
  se t = 'RIO DE JANEIRO':             'RJ'
  se t = 'MATO GROSSO DO SUL':         'MS'
  se t começa com 'ESPIRITO' e contém 'SANTO':  'ES'
  senão:                               'Não identificada'
```

A mesma função normaliza a UF do pátio do veículo (§4.4).

### 7.7 Derivados da loja

| campo | regra |
|---|---|
| `confianca` | `min(1, qt_veiculos / CONFIANCA_MIN)` |
| `pct_modelo` | `n da moda de modelo / qt_ofertas`; 0 se faltar |
| `pct_categoria` | `n da moda de categoria / qt_ofertas`; 0 se faltar |
| `pct_laudo` | `n da moda de laudo / ofertas_base`; 0 se faltar |
| `p_uf` | `ofertas_mesma_uf / ofertas_base`; 0 se `ofertas_base = 0` |
| `p_preco`, `p_idade`, `p_km`, `p_desagio` | `pesoNum(média, desvio)` de cada um (§9.1) |

Os denominadores são diferentes: `pct_modelo` e `pct_categoria` usam `qt_ofertas`, e
`pct_laudo` e `p_uf` usam `ofertas_base`.

---

## 8. Atributos do veículo usados na fórmula

| campo | regra |
|---|---|
| `idade` | `ano_corrente − model_year`; nulo se `model_year` for nulo |
| `desagio` | `desagioDe(valor, fipe)`, abaixo |
| `laudo` | `laudoChave(tem_laudo, situation)`, abaixo |
| `uf` | UF do pátio, normalizada (§4.4) |
| `model_id`, `category_id`, `valor`, `km` | como coletados (§4.4) |

```
desagioDe(valor, fipe):
  se valor nulo ou fipe nula ou fipe <= 0: nulo
  d = 100 × (1 − valor / fipe)
  se d < DESAGIO_MIN ou d > DESAGIO_MAX: nulo
  retorna d com 2 casas

laudoChave(temLaudo, situation):
  se não temLaudo (sem linha de laudo):       'ausente'
  se situation nulo ou vazio:                 'vazio'
  'aprovado_com_apontamento'               →  'apontamento'
  'aprovado' | 'reprovado' | 'nao_informado' → ele mesmo
  qualquer outro texto                     →  'vazio'
```

---

## 9. A fórmula

Cada par tem até oito componentes. Cada componente tem uma **aderência** `a ∈ [0, 1]` e um
**peso** `p ∈ [0, 1]`.

### 9.1 Componente numérico (preço, idade, km, deságio)

```
adNum(x, media, desvio):
  se x nulo ou media nula ou media = 0: nulo
  se desvio > 0: 1 / (1 + |x − media| / desvio)
  senão:         1 / (1 + |x − media| / media)

pesoNum(media, desvio):
  se media nula ou media <= 0: 0
  se desvio nulo ou desvio < 0: 0
  senão: 1 / (1 + desvio / media)      -- inverso de (1 + coeficiente de variação)
```

A aderência cai com a distância à média da loja, medida em desvios. O peso premia a loja
previsível: se ela compra numa faixa apertada, acertar o número dela vale muito. Se
compra de tudo, o coeficiente de variação é alto e o peso cai sozinho.

### 9.2 Componente qualitativo (modelo, categoria, laudo, UF)

`a = 1` se o veículo bate com a moda da loja, `0` se não. O peso `p` é a fatia das
ofertas da loja nessa moda.

### 9.3 Os oito componentes

| # | chave | aderência `a` | peso `p` | entra quando |
|---|---|---|---|---|
| 1 | `preco` | `adNum(v.valor, l.preco_medio, l.preco_desvio)` | `l.p_preco` | `a` não nulo e `p > 0` |
| 2 | `idade` | `adNum(v.idade, l.idade_media, l.idade_desvio)` | `l.p_idade` | `a` não nulo e `p > 0` |
| 3 | `km` | `adNum(v.km, l.km_medio, l.km_desvio)` | `l.p_km` | `a` não nulo e `p > 0` |
| 4 | `modelo` | `v.model_id = l.modelo_id ? 1 : 0` | `l.pct_modelo` | `p > 0` e `v.model_id` não nulo |
| 5 | `categoria` | `v.category_id = l.categoria_id ? 1 : 0` | `l.pct_categoria` | `p > 0` e `v.category_id` não nulo |
| 6 | `desagio` | `adNum(v.desagio, l.desagio_medio, l.desagio_desvio)` | `l.p_desagio` | `a` não nulo e `p > 0` |
| 7 | `laudo` | `v.laudo = l.laudo_moda ? 1 : 0` | `l.pct_laudo` | `p > 0` e a loja tem moda de laudo |
| 8 | `uf` | `v.uf = l.uf ? 1 : 0` | `l.p_uf` | `p > 0` |

Um componente que não entra fica fora da soma: ele não conta como zero. O volume de
ofertas da loja não entra na fórmula.

### 9.4 Combinação

```
pontua(v, l):
  comps = componentes que entram (§9.3)
  se comps vazio: retorna nulo                       -- o par fica sem score
  somaP  = Σ p
  somaPA = Σ p × a
  det    = { chave: arredonda(a × 100) }              -- inteiros de 0 a 100, por componente
  se det.categoria = 0:                              -- categoria é porta (§9.5)
    retorna { aderencia: 0, score: 0, det }
  aderencia = 100 × somaPA / somaP                    -- 0 a 100
  score     = aderencia × l.confianca                 -- 0 a 100
  retorna { aderencia, score, det }
```

```latex
\text{aderência} = 100 \cdot \frac{\sum_i p_i \, a_i}{\sum_i p_i}
\qquad
\text{confiança} = \min\left(1, \frac{\text{qt\_veiculos}}{\text{CONFIANCA\_MIN}}\right)
\qquad
\text{score} = \text{aderência} \cdot \text{confiança}
```

`det` guarda a aderência de cada componente e explica o número.

### 9.5 Categoria é porta

- Se o componente de **categoria vale 0**, a **aderência e o score do par são 0**, por
  melhor que seja o resto. Isso acontece quando o veículo não é da categoria que a loja
  mais oferta.
- O par **continua existindo**, com o `det` completo mostrando o porquê.
- **Sem componente de categoria**, a regra não se aplica, porque falta de dado não vira
  zero. É o caso de loja sem moda de categoria ou de veículo sem `category_id`.
- A categoria 22, "Não informada", é uma categoria como as outras. Ela zera o par contra
  toda loja cuja moda não seja 22.

### 9.6 Arredondamento

- `det`: inteiro mais próximo, com meio para cima.
- Score: guardado em **décimos inteiros** (`arredonda(score × 10)`) e exibido com uma
  casa. A ordenação usa os décimos.

### 9.7 Exemplo de cálculo

**Loja:**
- `qt_veiculos` 8, então a confiança é 1
- preço 80.000 ± 16.000
- idade 6 ± 2
- km 90.000 ± 30.000
- deságio 20 ± 5
- moda de modelo 501, com `pct_modelo` 0,25
- moda de categoria 2, com `pct_categoria` 0,90
- moda de laudo `aprovado`, com `pct_laudo` 0,60
- UF SP, com `p_uf` 0,70

**Veículo:**
- modelo 777, categoria 2
- valor 88.000, FIPE 110.000, então o deságio é 20,00
- 5 anos, 120.000 km
- laudo `apontamento`, pátio em MG

| componente | conta | `a` | `p` | `p × a` | `det` |
|---|---|---:|---:|---:|---:|
| preço | \|88.000 − 80.000\| / 16.000 = 0,5 | 0,666667 | 0,833333 | 0,555556 | 67 |
| idade | \|5 − 6\| / 2 = 0,5 | 0,666667 | 0,750000 | 0,500000 | 67 |
| km | \|120.000 − 90.000\| / 30.000 = 1 | 0,500000 | 0,750000 | 0,375000 | 50 |
| modelo | 777 ≠ 501 | 0 | 0,250000 | 0 | 0 |
| categoria | 2 = 2 | 1 | 0,900000 | 0,900000 | 100 |
| deságio | \|20 − 20\| / 5 = 0 | 1 | 0,800000 | 0,800000 | 100 |
| laudo | apontamento ≠ aprovado | 0 | 0,600000 | 0 | 0 |
| UF | MG ≠ SP | 0 | 0,700000 | 0 | 0 |
| **soma** | | | **5,583333** | **3,130556** | |

- O peso do preço, por exemplo, é 1 / (1 + 16.000 / 80.000) = 0,833333.
- Aderência = 100 × 3,130556 / 5,583333 = **56,07**.
- Score = 56,07 × 1 = **56,07**, guardado como 561 décimos e exibido como 56,1.
- Se a loja tivesse 3 veículos de histórico, a confiança seria 0,6. O score seria 33,64,
  guardado como 336 e exibido como 33,6.
- Se o veículo fosse da categoria 5, o componente de categoria valeria 0. A aderência e o
  score seriam 0, com o mesmo `det` e `categoria: 0`.

---

## 10. Ordenação

- **Por veículo:** as lojas dos seus pares, por score decrescente.
- **Por loja:** os veículos dos seus pares, por score decrescente.
- **Empate:** `shop_id` crescente, ou `vehicle_id` crescente na visão da loja.
- Um par sem score (`pontua` nulo) não entra na ordenação.

---

## 11. Funções

As funções de domínio são **puras** e dá para testá-las sem banco.

### 11.1 Coleta

| função | saída | seção |
|---|---|---|
| `calcularJanela(agora)` | `{hoje, piso, teto, data_ini, ano_corrente}` | §4.1, §5 |
| `buscarVeiculos(janela)` | veículos com os campos da §4.4 | §4 |
| `buscarCanaisDosEventos(eventos)` | `evento_id → set(whitelabel_id)` | §6.1 |
| `buscarGruposDosEventos(eventos)` | `evento_id → { lista_grupos: bool, ativos: set }` | §6.2 |
| `buscarLojas(janela)` | lojas com `whitelabel_id` e UF | §5, §7.6 |
| `buscarGruposDasLojas(janela)` | `shop_id → set(grupo_id)` | §6.2 |
| `buscarVolume(janela)` | `shop_id → qt_ofertas` | §7.1 |
| `buscarPerfilNumerico(janela)` | `shop_id → {qt_veiculos, médias, desvios}` | §7.2, §7.3 |
| `buscarUfELaudo(janela)` | `shop_id → {ofertas_base, ofertas_mesma_uf, 6 baldes}` | §7.4 |
| `buscarModa(campo, janela)` | `shop_id → {item_id, n}` | §7.5 |

### 11.2 Domínio

```
normalizarUf(texto?) → sigla | 'Não identificada'                   -- §7.6
desagioDe(valor?, fipe?) → dec?                                     -- §8
laudoChave(temLaudo, situation?) → 'aprovado' | 'apontamento' | 'reprovado'
                         | 'nao_informado' | 'vazio' | 'ausente'    -- §8
modaLaudo(baldes) → {chave?, n}                                     -- §7.6
adNum(x?, media?, desvio?) → dec? em [0, 1]                         -- §9.1
pesoNum(media?, desvio?) → dec em [0, 1]                            -- §9.1
montarLoja(dados da loja) → Loja | nulo                             -- §7.7; nulo se qt_veiculos = 0
montarVeiculo(linha, ano_corrente) → Veiculo                        -- §8
passaTravaCanal(veiculo, loja) → bool                               -- §6.1
passaTravaGrupo(evento, loja) → bool                                -- §6.2
pontua(veiculo, loja) → {aderencia, score, det} | nulo              -- §9
```

### 11.3 Orquestração

```
calcularRadar(agora):
  janela   = calcularJanela(agora)
  lojas    = [montarLoja(...)] sem nulos
  veiculos = [montarVeiculo(...)], um por vehicle_id
  para cada veículo v:
    para cada loja l com passaTravaCanal(v, l) e passaTravaGrupo(evento de v, l):
      r = pontua(v, l)
      se r não nulo: grava par (v, l, r.aderencia, arredonda(r.score × 10), r.det)
  retorna pares
```

O custo cresce com veículos × lojas dos canais do evento. Para cada veículo, basta
percorrer as lojas dos canais do seu evento.

---

## 12. Casos de borda

| caso | regra |
|---|---|
| veículo com várias negociações na janela | vale a de maior `an.id`, escolhida **antes** de olhar o status |
| última negociação em 9 ou 13 | o veículo sai, mesmo com negociação anterior em 11 |
| `value_actual` nulo ou 0 | sem componente de preço e sem deságio |
| `km` 0 | nulo: sem componente de km |
| `model_year` nulo ou 0 | sem componente de idade |
| FIPE nula ou ≤ 0, ou deságio fora de [−100, 95] | sem componente de deságio |
| loja com 1 veículo de histórico | desvios nulos, pesos numéricos 0, componentes numéricos fora; confiança 0,2 |
| desvio 0 com média > 0 | peso 1; a aderência usa a média como escala |
| deságio médio da loja ≤ 0 (loja paga acima da FIPE) | peso 0: o componente de deságio fica fora |
| par sem nenhum componente | `pontua` nulo: o par fica sem score |
| categoria do veículo ≠ moda da loja | aderência e score 0; o par existe |
| veículo sem `category_id` ou loja sem moda de categoria | a porta da categoria não se aplica |
| empate na moda de modelo ou de categoria | menor id |
| empate na moda de laudo | ordem fixa: aprovado, apontamento, reprovado, nao_informado, vazio, ausente |
| veículo sem linha de laudo | `'ausente'`, diferente de `'nao_informado'` |
| veículo e loja com UF `'Não identificada'` | contam como a mesma UF (`a = 1`) |
| loja que nunca ofertou no próprio estado | `p_uf = 0`: o componente de UF fica fora, e a loja é indiferente à UF |
| evento sem canal da lista | nenhuma loja elegível |
| evento com grupos, todos inativos | nenhuma loja elegível |

---

## 13. Pontos em aberto

1. **Contas internas e de teste** (Porto Seguro, Itaú Unibanco, "Teste Cars2you"): saem
   do universo de lojas? Hoje a regra não exclui nenhuma.
2. **Categoria e modelo por id.** O catálogo tem ids diferentes com o mesmo nome:
   Automovel 2 e 9, Caminhao 5 e 23, e modelos duplicados. Pela regra da porta, o
   par zera. Comparar por id ou por nome?
3. **Loja que paga acima da FIPE** perde o componente de deságio (§12). É o desejado?
4. **UF "Não identificada" casando com "Não identificada":** deveria contar como falta de
   dado?
5. **`offers.situation`** não está decodificado. Toda oferta com preço conta.
