# Painel de Eventos Cars2You — indicadores medidos

> Fonte única dos números do Painel de Eventos Cars2You
> ([`automations/n8n-sdk/painel-eventos-cars2you/`](../../../../automations/n8n-sdk/painel-eventos-cars2you/README.md)).
> Cada número traz data e como foi medido. Significado das tabelas em
> [`plataforma/dominios.md`](../../plataforma/dominios.md).

## Mensal sem negociações removidas — coleta de 2026-11-25 ~16:45

Coleta local (`coleta_local.py`, 111 consultas, 125 s no banco, nenhuma acima de 10 s) com a
negociação suspensa (8) ou cancelada (10) fora de todas as consultas do mês. Os 11 meses
fechados batem veículo a veículo com o `gera_metas.py --confere` (outro caminho, das linhas cruas):

| mês | veículos | com oferta | vendidos |
|---|---:|---:|---:|
| dez/25 | 2.192 | 1.114 | 853 |
| jan/26 | 2.031 | 1.456 | 1.067 |
| fev/26 | 1.888 | 1.187 | 869 |
| mar/26 | 2.072 | 1.115 | 845 |
| abr/26 | 1.908 | 1.324 | 992 |
| mai/26 | 2.197 | 1.204 | 905 |
| jun/26 | 2.710 | 1.160 | 804 |
| jul/26 | 3.273 | 1.424 | 1.050 |
| ago/26 | 2.826 | 1.343 | 1.008 |
| set/26 | 3.465 | 1.595 | 1.058 |
| out/26 | 4.903 | 1.869 | 1.293 |
| nov/26 (até 25/11) | 4.959 | 1.381 | 827 |

**No ar:** versão `7274585b`, rodada manual **71033** (25/11 17:59–18:02, 2 min 46 s, sem erro): os
11 meses fechados iguais à tabela acima, nov/26 com 4.959 / 1.384 / 836 (o banco andou desde a
coleta), removidos 0 em todos os meses, sem aviso de metas.

Out/26 tinha 4.967 veículos com os removidos (coleta de 19/11): 64 a menos. Hoje, nos eventos
ativos: **2.193** veículos no Mensal contra **2.313** no Diário, que segue com os removidos
(120 removidos no cartão do Diário).

**Feirão de Leves Banco VWFS - 26/11/26** (coleta das 15:50, ainda com removidos; nenhum
removido no grupo): grupo Marketplace × Banco Volkswagen × Leves, meta 73,78% com oferta; 9
finalizados em novembro com 225 de 257 com oferta (87,5%), o ativo com 4 de 149; meta do
evento = (0,7378 × 406 − 225) ÷ 149 = **50,0%**.

## O recorte de 30 dias nos seis canais — 2026-10-28

Medido por conexão direta (`consulta.py --base cars2you`), eventos que alvejam
4, 7, 43, 48, 62 ou 65, não apagados, com fim desde 28/09/2026.

| medida | valor |
|---|---|
| eventos que já abriram (medição das 12:00) | 262: 246 encerrados e 16 abertos. Na coleta das 15:35, 265 |
| eventos agendados, ofertas ainda fechadas (12:00) | 22, com 498 negociações — fora do painel |
| canais com evento | **só 4, 7 e 43** (7: 250 eventos; 4: 79; 43: 14). 48, 62 e 65: nenhum |
| negociações apagadas (`an.deleted_at`) | **0** |
| anúncio apagado com negociação no evento | 0 |
| status das negociações dos encerrados | 11 (sem ofertas) 23.765 · 7: 807 · 14: 668 · 10: 451 · 1: 366 · 2: 350 · 15: 164 · 18: 106 · 3: 90 · 13: 25 · 9: 10 · 8: 1 |

### A LM recria o anúncio a cada feirão

| comitente | negociações | anúncios | veículos | eventos |
|---|---:|---:|---:|---:|
| LM Transportes | 23.495 | 23.495 | **2.781** | 130 |
| os outros 16 | 4.369 | 4.369 | 2.159 | 131 |

Um anúncio por negociação nos dois grupos, mas na LM cada veículo passa em
**8,4 feirões** em 30 dias. Consequência: "veículo" no painel é sempre o
**distinto** (`vehicle_id`); contar negociação ou anúncio multiplicaria a LM.

Comitentes por negociações: LM Transportes 23.495 · Outlet Netcarros 1.360 ·
C6 Bank Lojista 806 · Itaú Unibanco 753 · Banco Volkswagen 737 + 166 (duas
lojas) · GMF 143 · Kovi 112 · Creditas 85 · Scania 60 · e cauda.

### `vehicles.created_at` é o dia da primeira negociação, não o dia em que o carro estreia

Sobre os 4.940 veículos do recorte:

| medida | fora da LM | LM |
|---|---:|---:|
| veículos | 2.159 | 2.781 |
| criados desde 28/09 | 1.788 | 1.930 |
| criados no dia da 1ª negociação da vida | **2.159 (100%)** | 2.777 |
| criados no dia em que abriu o 1º evento deles na janela | **376** | 1.418 |
| já negociados antes de 28/09 | 371 | 851 |

O cadastro acontece quando o evento é montado, dias antes de abrir. Por isso
o painel chama de **novo** o veículo no dia da **estreia** (início das ofertas
do primeiro evento da vida dele), e não no dia do cadastro.

## Volume e pacotes — coleta de 2026-10-28 15:35

`coleta_local.py`, conexão direta, o SQL exato do Montar Consultas.

| | |
|---|---|
| eventos | 265 |
| negociações / veículos | 27.865 / 4.941 |
| pares (negociação, loja) com acesso a anúncio | ~52 mil, em 12 partes de 95 a 110 KB |
| pares (negociação, loja) com lance | 5.215 |
| vendas (oferta vencedora em 2, 3, 7) | 1.251 |
| (loja, canal) com login | 2.307 |
| lojas citadas | 2.306 |
| consultas / tempo no banco | **43 / ~50 s** |
| maior pacote | `negs` ~103 KB em 14 partes (120 KB em 12) |
| HTML | **2.574 KB** |

Com 10 partes de acesso, três passaram de 130 KB (até 133,5): por isso 12.

## O que o painel mostrou — coleta de 2026-10-28 15:35

Conferido contra SQL escrito de novo (`_confere_banco.py`), exato nos dias
fechados.

**Hoje (28/10, até 15:35):** 19 eventos ativos no dia · 1.754 veículos · 10
comitentes · ativos 1.412 (619 com acesso, 66 com oferta) · em análise 5 ·
vendidos 4 (R$ 221.400) · removidos 333 (303 sem ofertas, 30 cancelados).

**20/10 (dia 22, fechado):** 1.851 veículos ativos, 80 novos · com acesso 628
(33,9%) · com oferta 70 (3,8%) · vendidos 43 (2,3%) · lojistas: logaram 811,
acessaram 532, ofertaram 101, compraram 34.

**28/09 (dia 0):** lojistas logaram 762, acessaram 449, ofertaram 72,
compraram 17.

**O período inteiro (28/09 a 28/10):** logaram 2.304 lojas · acessaram 1.705
· ofertaram 776 · compraram 420.

### Oferta vencedora sem loja

3 vendas do recorte (28/09, Marketplace) têm a oferta vencedora com
`buyer_shop_id` nulo — no C6 isso nunca aconteceu (`c6/indicadores.md`). Mais
1 venda com a oferta vencedora de 27/09, antes da janela.

### A carteira comercial na coleta local

Com o literal do Radar (21/09, 1.436 CNPJ em 7 carteiras): **1.080 das 2.306
lojas** do painel casam pelo CNPJ (47%); 1.226 ficam "Não distribuído"; 0 sem
CNPJ. No Radar o casamento é 94% porque as lojas dele são as elegíveis, quase
todas clientes da carteira; aqui entra toda loja que logou.

## Coleta de 2026-11-03 18:13

`coleta_local.py`, conexão direta: 43 consultas, 45,4 s no banco, nenhum
pacote acima de 130 KB. 264 eventos (fim desde 04/10) · 29.574 negociações ·
4.857 veículos · 2.313 lojas · HTML 2.598 KB. Conferido com
`_confere_banco.py 26`: 30/10 fechado exato, e os cartões de hoje iguais ao banco.

**Hoje (03/11, até 18:13):** 26 eventos ativos no dia · 1.620 veículos · 9
comitentes · ativos 1.409 (146 com acesso, 11 com oferta) · **em análise 136,
todos do vendedor** · vendidos 0 · removidos 75 (44 sem ofertas, 31 cancelados).
No dia: 36 novos; 530 com acesso, 135 com oferta. Lojistas: logaram 660,
acessaram 407, ofertaram 90, compraram 0.

**Por comitente hoje** (eventos · veículos · ativos · análise · removidos):
LM Transportes 14 · 1.260 · 1.162 · 68 · 30 — Banco Volkswagen 2 · 130 · 19 ·
67 · 44 — Outlet Netcarros 2 · 95 · 93 · 1 · 1 — C6 Bank Lojista 1 · 75 · 75 —
Banco Volkswagen S.A. 1 · 20 · 20 — Multifrota 1 · 18 — Kovi 1 · 13 — Vamos 2 · 8
— BB Consórcios 1 · 1.

**30/10 (fechado):** 1.679 veículos ativos, 41 novos · com acesso 614 · com
oferta 86 · vendidos 21 · lojistas 754 / 445 / 103 / 20.
**Período (04/10 a 03/11):** ofertaram 765 lojas · compraram 425.

Vendas com a oferta vencedora **sem loja**: **12** na janela (eram 3 em 28/10).

## Os status do cartão, em funil — coleta de 2026-11-06 14:27

Pedido do Thomas, 06/11, em três passos no mesmo dia:
1. Os status viraram sem oferta, com oferta, VMV atingido, vendidos e
   removidos. Removido ficou só com 8 e 10 (suspenso, cancelado), o que o
   Thomas confirmou.
2. "O volume com oferta e com acesso do gráfico não bate com os cartões": o
   cartão de Sem oferta saiu e o gráfico passou a ser acumulado no evento.
3. "Com oferta e VMV atingido devem ser acumulativos em relação aos status
   posteriores": o cartão virou funil.

**O funil.** De cada veículo dos eventos ativos no dia, conta a negociação no
evento mais recente:
- **Com oferta**: teve lance de loja até o dia, ou vendeu até o dia.
- **VMV atingido**: o maior lance chegou ao VMV, ou vendeu.
- **Vendidos** (2, 3, 7, pela data da oferta vencedora) cabe em VMV
  atingido, que cabe em Com oferta.
- **Removidos** (8, 10) é à parte; o removido que teve lance conta também em
  Com oferta.
- Sem oferta, o resto, não tem cartão.

**Por que o 11 saiu do Removido.** Na coleta de 03/11, o 11 ("sem ofertas")
era 44 dos 75 removidos de hoje. Num dia passado, com o status de hoje, ele
virava quase tudo: **1.618 dos 1.862** veículos de 24/10 (dia 20 daquela
coleta) e 1.383 de 1.679 em 30/10 (dia 26).

**Por que o gráfico não batia.** Antes, o gráfico contava o que aconteceu
NAQUELE dia, e o cartão o estado do veículo. Coleta de 06/11, 11:45, dia
05/11:
- **com acesso**: gráfico 311, cartão 531;
- **com lance**: gráfico 11, cartão 21.

Agora o gráfico, a rosca do comitente e o termômetro do evento contam, de
cada veículo ativo no dia, a negociação do evento mais recente ativo nele
(a mesma do cartão), com acesso, lance ou venda **do começo do evento até o
dia**. O lance de antes do piso vem sem bit e conta.

**Cartão = gráfico, em todo dia.** Com oferta e Vendidos do cartão são o
último ponto do gráfico nos 31 dias, com filtro de canal, comitente e
evento (prova). Os números:

| dia | veículos | com acesso | com oferta | VMV atingido | vendidos | removidos |
|---|---:|---:|---:|---:|---:|---:|
| hoje, 06/11 14:27 | 1.738 | 660 | 33 | 1 | 0 | 78 |
| 29/10 | 1.856 | 524 | 86 | 53 | 50 | 102 |

O que ainda é o status de hoje, num dia passado: removido e a fase
(aberto, em análise, encerrado). O banco não guarda o status de cada dia.

**Desempate por id.** Um veículo pode ter duas negociações no mesmo evento,
com o mesmo fim; aí vale a de id maior. O painel desempatava pela ordem de
chegada das partes. Em 29/10, o veículo 454869 tinha duas no evento 24291,
uma com acesso e outra sem, e a conferência dava 525 contra 524. Desde 06/11
o painel ordena as negociações por id.

**Conferido contra o banco** com `_confere_banco.py` (linhas cruas e conta em
Python):
- **29/10 e 15/10 exatos**, todos os campos.
- Hoje anda com o banco: 33 com oferta contra 34 no banco minutos depois.

## A aba Mensal, 12 meses — coleta de 2026-11-06 14:27

Coleta pelo `coleta_local.py`, conexão direta: **70 consultas, 157 s no
banco** (eram 135 s antes; varia com o cache). A mais lenta é a
`mes_loj_p1`, com 17,8 s. Os pacotes do mensal têm ~1 KB por mês, mais
82 KB da lista de eventos dos 12 meses. O HTML tem **2.723 KB**.

Evento com mais de 31 dias de ofertas fica fora. Sem a regra, dezembro/2025
tinha **11.693** veículos e 67 comitentes: o "Anúncios cancelados" (id 266,
de 25/05/2021 a 16/12/2025) tem **10.127** negociações. Com a regra, 2.199.
Nos 12 meses, 9 eventos passam de 60 dias e somam 10.226 negociações.

O mensal usa o mesmo funil e o mesmo acumulado do diário, sobre a negociação
mais recente do veículo no mês:
- com acesso = alguma loja abriu o anúncio naquele evento, a qualquer tempo;
- com oferta e vendidos do gráfico são os do cartão.

| mês | eventos | veículos | novos | com acesso | com oferta | VMV atingido | vendidos | removidos | valor vendido | lojas acessaram / ofertaram / compraram |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 2025-12 | 159 | 2.199 | 1.688 | 2.065 | 1.118 | 993 | 852 | 13 | R$ 63,1 mi | 1.190 / 495 / 267 |
| 2026-01 | 150 | 2.040 | 1.691 | 1.821 | 1.456 | 1.260 | 1.067 | 39 | R$ 79,0 mi | 1.272 / 552 / 313 |
| 2026-02 ⚠ | 134 | 1.888 | 1.620 | 403 | 1.189 | 960 | 869 | 3 | R$ 59,7 mi | 667 / 530 / 269 |
| 2026-03 ⚠ | 167 | 2.094 | 1.693 | 1.123 | 1.131 | 946 | 845 | 25 | R$ 61,5 mi | 1.129 / 550 / 266 |
| 2026-04 | 154 | 1.908 | 1.614 | 1.784 | 1.324 | 1.121 | 992 | 0 | R$ 72,8 mi | 1.345 / 587 / 310 |
| 2026-05 | 173 | 2.197 | 1.813 | 1.962 | 1.204 | 1.045 | 905 | 20 | R$ 67,9 mi | 1.372 / 584 / 314 |
| 2026-06 | 186 | 2.712 | 2.065 | 1.722 | 1.159 | 987 | 803 | 8 | R$ 66,1 mi | 1.465 / 635 / 308 |
| 2026-07 | 249 | 3.287 | 2.348 | 2.474 | 1.423 | 1.220 | 1.050 | 105 | R$ 74,9 mi | 1.522 / 679 / 372 |
| 2026-08 | 184 | 2.850 | 1.945 | 2.295 | 1.340 | 1.251 | 1.008 | 123 | R$ 73,3 mi | 1.567 / 665 / 370 |
| 2026-09 | 242 | 3.483 | 2.491 | 2.643 | 1.595 | 1.205 | 1.059 | 111 | R$ 75,2 mi | 1.578 / 718 / 367 |
| 2026-10 | 268 | 4.967 | 3.700 | 3.446 | 1.870 | 1.447 | 1.324 | 548 | R$ 105,2 mi | 1.716 / 770 / 427 |
| 2026-11 (até 06/11) | 54 | 2.227 | 499 | 1.046 | 322 | 159 | 150 | 112 | R$ 10,0 mi | 882 / 223 / 90 |

⚠ **Fevereiro e março/2026 têm acesso subcontado.** O `access_logs` não tem
linha de 06/02 a 11/03/2026: só 5 dos 28 dias de fevereiro e 20 dos 31 de
março têm registro (`plataforma/dominios.md`). O painel avisa e marca esses
meses no eixo.

Conferido com `_confere_mes.py` (linhas cruas e conta em Python, sem o SQL
do Montar Consultas):
- Na coleta das 11:45, com a regra antiga: out/26, fev/26 e dez/25 exatos.
- Com o funil (14:27): **out/26, abr/26 e jan/26 exatos** em todos os campos
  e nos eventos.

Fevereiro tem lance com preço nulo: o `MAX` ignora, mas ele conta como lance.

Outubro tem 548 removidos, contra 0 a 123 nos outros meses — não investigado.

## As médias da planilha de metas — 2026-11-06

`gera_metas.py` (conexão direta), 12 meses fechados (nov/25 a out/26), eventos
dos seis canais com no máximo 31 dias de ofertas: **2.157 eventos, 123.407
negociações, 25.056 veículos**. Versão de 06/11 à noite (motos em Leves,
teste fora, inativos de ago a out/26 fora — C6 Bank - CSixer e Repasse Itaú):
**39 grupos** (comitente × categoria) no mensal, **40** no diário — na
planilha larga, **24 comitentes** em cada aba. Base
pequena: no mensal, 7 grupos com a meta do comitente e 14 com a da
categoria; no diário, 7 e 15.

| categoria (todos os comitentes, sem teste) | mensal: % com oferta · % vendidos | diário |
|---|---|---|
| Leves (motos inclusive) | 53,9% · 39,9% | 17,9% · 9,2% |
| Pesados | 57,6% · 41,8% | 14,6% · 5,6% |
| Não informada | 14,0% · 7,0% (quase só a LM) | 2,2% · 0,7% | Os valores de cada grupo moram na planilha
`automations/n8n-sdk/painel-eventos-cars2you/metas-painel-eventos.xlsx` (fonte
única deles); aqui, os maiores e a conferência.

**Conferência contra o painel** (coleta de 06/11 14:27): veículos, com oferta e
vendidos de dez/25 a out/26 iguais, mês a mês (out/26: 4.967 / 1.870 / 1.323
no gerador, 1.324 vendidos no painel — o banco andou); dias 15/10 (1.671 /
178 / 76) e 29/10 (1.856 / 86 / 50) iguais.

| grupo | mensal: veículos/mês · % com oferta · % vendidos | diário: veículos/dia · % com oferta · % vendidos |
|---|---|---|
| Itaú Unibanco · Leves | 883 · 56,2% · 45,1% | 61 · 45,4% · 33,6% |
| LM Transportes · Leves | 751 · 37,4% · 17,8% | 294 · 7,9% · 2,3% |
| C6 Bank Lojista · Leves | 253 · 81,7% · 66,1% | 44 · 25,6% · 12,6% |
| Outlet Netcarros · Leves | 202 · 27,7% · 17,3% | 108 · 4,6% · 1,4% |
| Banco Volkswagen · Leves | 162 · 73,8% · 63,6% | 51 · 28,7% · 12,9% |
| Banco Volkswagen S.A. · Pesados | 107 · 79,2% · 65,6% | 19 · 33,0% · 13,3% |
| LM Transportes · Pesados | 102 · 28,8% · 12,5% | 59 · 6,1% · 1,4% |

⚠️ **A média diária fica muito abaixo da mensal** e é assim por construção: o
% do dia conta o veículo em todo dia em que está ativo, desde a abertura, e
o lance chega perto do fim do evento; o do mês olha o veículo uma vez, já com
o status final. Comparar meta diária com o dia e a mensal com o mês, nunca
cruzado.

Na coleta de 20:07, com a planilha da noite, a meta do dia (06/11) deu 11,8%
com oferta e 4,8% vendidos, para 1.776 dos 1.777 veículos ativos (105 com
oferta, 5,9%); a de nov/26, 45,0% e 28,0%, para 2.206 dos 2.264 (os de
comitente de teste ficam sem meta). Por categoria, hoje: Leves 1.568
veículos, meta 11,5% com oferta; Pesados 198, 15,0%; Não informada 10, 1,3%;
Equipamentos 1, sem meta.

## Os status do sistema no Mensal — coleta de 2026-11-17 13:44

Desde 17/11 o Mensal conta o status do sistema da negociação mais recente de
cada veículo no mês (README da pasta). Coleta local (`coleta_local.py`, 70
consultas, 207 s no banco). **Out/26 conferido contra o banco pelas linhas
cruas** (`_confere_mes.py 10`, exato em todo campo); nov/26 bateu em todos os
status, com 2 ofertas e 2 acessos a mais no banco (chegaram durante a conferência).

| mês | veículos | com oferta | ativos (1) | em análise (9 · 13) | vendidos (2+3 · 7) | não vendidos (11 · 14+15 · 18) | removidos (8 · 10) |
|---|---:|---:|---:|---:|---:|---:|---:|
| out/26 | 4.967 | 1.870 | 0 | 13 (6 · 7) | 1.301 (398 · 903) | 3.105 (2.541 · 459 · 105) | 548 (3 · 545) |
| nov/26, até 17/11 13:44 | 3.598 | 949 | 1.712 | 161 (95 · 66) | 505 (180 · 325) | 682 (406 · 265 · 11) | 538 (0 · 538) |

No run 69721 (n8n, 17/11 16:08), nov/26 já estava em 3.667 veículos: 668
ativos, 215 em análise, 515 vendidos, 1.730 não vendidos, 539 removidos — os
eventos que fecharam às 16h passaram de ativos para não vendidos.

⚠️ Na mesma coleta, os 14 pacotes `negs` do Diário passaram de 118 KB (06/11)
para **131 KB**, acima dos ~130 KB já provados no MCP. O run 69721 passou.

## Só eventos fechados no Mensal — run 69842 (n8n, 2026-11-18 12:11)

Desde 18/11 o Mensal só conta evento **fechado**: `events.status = 0` **e**
`finish_date_event` antes de agora (hora de Brasília). Regra no README da pasta.

**Por que as duas condições** (medido na coleta local de 17/11 13:44, 273 eventos
do Diário): dos 258 com o fim já passado, 257 estavam em `status = 0`; o outro
tinha fechado às 11h e seguia em 1 (prorrogação). E um evento já em 0 só fecha
dia 20. Nenhuma das duas sozinha separa os fechados.

Números da rodada manual 69842 (versão `27691b29`, 2min40s, sem erro), tirados
pelo `calculaMes()` do HTML gerado. O valor vendido é a soma das ofertas
vencedoras (o cartão Valor vendido, versão `01e3c4e9`).

| mês | eventos | veículos | com oferta | ativos | em análise | vendidos | não vendidos | removidos | valor vendido |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| dez/25 | 159 | 2.199 | 1.118 | 6 | 4 | 852 | 1.324 | 13 | R$ 63.146.380 |
| jan/26 | 150 | 2.040 | 1.456 | 0 | 0 | 1.067 | 934 | 39 | R$ 78.974.530 |
| fev/26 | 134 | 1.888 | 1.189 | 6 | 8 | 869 | 1.002 | 3 | R$ 59.701.910 |
| mar/26 | 167 | 2.094 | 1.131 | 1 | 5 | 845 | 1.218 | 25 | R$ 61.490.961 |
| abr/26 | 154 | 1.908 | 1.324 | 0 | 3 | 992 | 913 | 0 | R$ 72.842.660 |
| mai/26 | 173 | 2.197 | 1.204 | 0 | 2 | 905 | 1.270 | 20 | R$ 67.916.270 |
| jun/26 | 186 | 2.712 | 1.159 | 0 | 0 | 803 | 1.901 | 8 | R$ 66.086.062 |
| jul/26 | 249 | 3.287 | 1.423 | 20 | 2 | 1.050 | 2.110 | 105 | R$ 74.890.680 |
| ago/26 | 183 | 2.850 | 1.340 | 0 | 5 | 1.008 | 1.714 | 123 | R$ 73.293.410 |
| set/26 | 242 | 3.483 | 1.595 | 0 | 3 | 1.058 | 2.311 | 111 | R$ 75.011.140 |
| out/26 | 268 | 4.967 | 1.869 | 0 | 13 | 1.297 | 3.109 | 548 | R$ 102.852.179 |
| nov/26, até 18/11 12:11 | 134 | 3.619 | 989 | 6 | 226 | 520 | 2.328 | 539 | R$ 37.345.550 |

- **Contra a coleta de 17/11 (recorte antigo):** nov/26 caiu de 1.712 ativos para 6 — eram veículos de
  eventos ainda abertos. Os meses fechados ficaram iguais, salvo ago/26 com **um evento a menos** (184 → 183,
  provavelmente um evento antigo que segue em `status = 1`; não conferido, sem VPN) e out/26 com 4 veículos
  de vendido para não vendido (o banco andou: venda cancelada é o palpite, não medido).
- **Ativos em meses fechados** (jul/26 20, dez/25 6, fev/26 6, nov/26 6): negociação que ficou em `status = 1`
  dentro de evento fechado. Já estavam lá antes do filtro; o filtro não as tira.
- **Não medido:** se todo evento antigo dos 12 meses está em `status = 0` (só o caso de agosto apareceu).

## As metas por aba de mês — 2026-11-17

`gera_metas.py` refeito (README da pasta, seção de 17/11): só Leves e
Pesados, 12 abas (`2025-12` a `2026-11`) com a mesma média dos 12 meses
fechados (nov/25 a out/26 — a mesma janela de 06/11). **24 comitentes**;
**34 metas** no mensal e **35** no diário (comitente × categoria); base
pequena: 3 com a meta do comitente e 14 com a da categoria no mensal, 3 e 15
no diário. Médias das categorias iguais às de 06/11 (acima), exceto Pesados
diário vendidos: **5,5%** (era 5,6%).

Contra a planilha de 06/11, a aba de nov/26 mudou em 32 células, quase todas
no décimo; a maior foi Banco Volkswagen S.A. · Leves, mensal vendidos, 85,1% →
83,3% (o banco andou e a referência do comitente passou a somar só Leves e
Pesados).

**Cobertura** (coleta de 13:44): em nov/26, 3.530 dos 3.598 veículos do mês
têm meta; Equipamentos e Não informada somam 11 veículos (1 e 10), sem meta;
o único comitente sem nenhuma é o de teste. Hoje, todos os 1.674 leves e 119
pesados ativos têm meta. Na página: meta de nov/26 em 45,0% com oferta e
27,8% vendidos; a do dia, 9,7% e 3,3%.

**No n8n** (run 69721, manual, 3 min 49 s): as 12 abas lidas, 1.536 linhas
do Metas (128 por aba), todas com `pairedItem`; 34 metas mensais e 26
diárias por mês na página (o diário só leva os comitentes da janela de 30
dias); nenhum aviso de metas.

## O Mensal por evento — coleta de 2026-11-19 15:38 (local, não foi ao n8n)

Pedido de 19/11 (README da pasta, seção de 19/11): eventos ativos de volta,
filtros de evento, situação e datas, tabela de eventos, meta ajustada, dias
do mês; planilha só com a meta mensal e por whitelabel.

**Volume por mês** (conexão direta, 19/11): out/26, o maior, tem 268 eventos,
350 linhas de evento × comitente × categoria (`mes_ev`, 59 KB, 2,2 s), 882
linhas de dia × evento (`mes_dia`, 70 KB, 5,9 s) e 17.135 pares evento × loja
(`mes_lojd`, três partes de 79 a 93 KB). Nos 12 meses, 139 mil pares evento ×
loja e 2.157 eventos no `mes_eventos` (três partes de ~76 KB). 108 consultas em
136 s no banco (111 com as partes novas do Diário). HTML: **5,4 MB** (era 2,6).

**Os 12 meses sem filtro** batem com o `gera_metas.py --confere` (outro
caminho, das linhas cruas): veículos / com oferta / vendidos.

| mês | eventos | veículos | com oferta | vendidos |
|---|---:|---:|---:|---:|
| dez/25 | 159 | 2.199 | 1.118 | 852 |
| jan/26 | 150 | 2.040 | 1.456 | 1.067 |
| fev/26 | 134 | 1.888 | 1.189 | 869 |
| mar/26 | 167 | 2.094 | 1.131 | 845 |
| abr/26 | 154 | 1.908 | 1.324 | 992 |
| mai/26 | 173 | 2.197 | 1.204 | 905 |
| jun/26 | 186 | 2.712 | 1.159 | 803 |
| jul/26 | 249 | 3.287 | 1.423 | 1.050 |
| ago/26 | 184 | 2.850 | 1.340 | 1.008 |
| set/26 | 242 | 3.483 | 1.595 | 1.058 |
| out/26 | 268 | 4.967 | 1.869 | 1.293 |
| nov/26 (até 19/11 15:38) | 166 | 4.550 | 1.103 | 575 |

**Nov/26 por situação:** 22 eventos ativos e 144 finalizados; 4.550 veículos
= 2.526 de eventos ativos + 2.024 de finalizados. Os 2.526 são os veículos
dos eventos de hoje no cartão do Diário.

**Meta ajustada, nov/26:** meta do mês 44,5% com oferta e 27,4% vendidos,
realizado 24,2% e 12,6% (o mês corrente é parcial). Meta ajustada dos 22
eventos ativos: **37,6%** com oferta e **24,2%** vendidos, sobre 2.520
veículos com meta; 123 veículos (com oferta) e 64 (vendidos) em grupos que
não chegam mais à meta (limitados a 100%). Exemplos: Evento Relâmpago LM
(611 veículos) meta 37,0% → ajustada 34,2% com oferta, 17,6% → 20,3%
vendidos; Feirão de Leves Banco VWFS (86) 73,8% → 51,2% e 63,0% → 38,6%.

**Dias do mês, nov/26:** os 19 dias batem com o Diário dia a dia (veículos,
novos, com acesso, com oferta, vendidos, meta), sem filtro e com canal 43,
comitente, Pesados e um evento. Lojistas ficam abaixo do Diário nos primeiros
dias (01/11: 126 × 138 acessaram) — o Mensal conta só os eventos do mês.

**A planilha de 19/11:** 34 linhas de canal × comitente (24 comitentes), 49
metas; base pequena: 4 com a meta do comitente no canal, 20 com a da categoria
no canal, 2 com a da categoria. Leves 53,9% / 39,9%, Pesados 57,6% / 41,8%
(média dos 12 meses fechados, nov/25 a out/26). Fora por inatividade no canal:
C6 Bank - CSixer (48), C6 Bank Lojista (7), Repasse Itaú (7).

## Meta do evento e tabela de veículos do Mensal — 2026-11-24

A "meta ajustada" da seção acima virou **meta do evento** em 24/11 (mesma conta
de 19/11, por grupo: `(meta × veículos do mês − realizado nos finalizados) ÷
veículos dos ativos`; README da pasta, seção de 24/11).

**Coleta local de 19/11 15:38, planilha só mensal e por whitelabel:** cartão
Vendidos com Ativos marca meta do evento 24,2% · do mês 21,8%. A tabela de
veículos do Mensal tem os mesmos veículos do cartão: nov/26 com 4.550 em Todos,
2.526 em Ativos e 2.024 em Finalizados.

**Run 70725 (n8n, 2026-11-24 12:30, versão `279a3a1f`):** nov/26 com Ativos,
13 eventos e 2.250 veículos (tabela = cartão); Vendidos com meta do evento
20,5% contra 20,8% do mês; etiqueta "Meta do evento dos ativos" 31,5%. HTML
de 5,3 MB.

## Tabela de veículos do Mensal nos 12 meses — coleta local de 2026-11-27 09:50

Uma linha por veículo e evento (README da pasta, seção de 26–27/11). Pela
conexão direta, versão local (não foi ao n8n):

- **147.875 pares** evento × veículo em **2.222 eventos** dos 12 meses,
  **26.773 veículos**, **1.149 lojas compradoras**. Transporte: pares 5,5 MB,
  veículos 4,0 MB; o maior evento sozinho, 37 KB (1.023 veículos).
- Linhas da tabela com **Todos** e sem evento (um veículo por linha, igual ao
  cartão Veículos do mês): dez/25 2.192 · jan 2.031 · fev 1.888 · mar 2.072 ·
  abr 1.908 · mai 2.197 · jun 2.710 · jul 3.273 · ago 2.826 · set 3.465 ·
  out 4.903 · nov/26 (até 27/11) 5.523.
- 257 consultas, 225 s no banco; HTML de 12,4 MB (era 5,5 MB na run 71033).

**Run 71310 (n8n, 2026-11-27 10:17, versão `ea0d18dd`):** sem erro, 4 min 47 s
com as 257 consultas (a 71033 tinha 111).

## Mensal × fechamentos mensais de 2026 (jan–set) — 2026-11-27

`valida_fechamentos.py` (pasta do painel): Qtde Publicadas e Vendas Confirmadas
da aba geral de cada fechamento (`Downloads/Relatórios_de_fechamento_2026`, lida
pelo `consolida.py` da Projeção 2027) contra o cartão do Mensal em Todos, por
comitente (coleta local de 27/11 09:50), e contra o **banco cru** (`SQL_CRU`:
veículos distintos com negociação no evento, por loja do anúncio e mês do fim do
evento; vendidos = negociação em 2, 3 ou 7; todo canal e status). LM e Itaú em
Leves/Pesados pela categoria P; Multifrota e Outlet Netcarros numa linha só.
Fora da conta da planilha: Dealers (BI Dealers e ajustes), IGA, e — pedido do
Thomas em 27/11 — **venda direta e lista da LM e da Creditas** (na aba de
detalhe a coluna ID traz "Venda Direta": venda sem anúncio, que o banco não tem).

- **Jan–set:** publicados planilha 20.599 · painel 21.894 (+6%) · banco 21.893
  (+6%); vendidos planilha 8.642 · painel 8.579 (−1%) · banco 8.498 (−2%).
- **Creditas:** sem a venda direta, os veículos de evento batem **um a um** com
  o painel em todos os meses (casados por anúncio → veículo; 1 a mais no painel
  em fev e em ago).
- **LM Leves:** sem venda direta e lista, os vendidos ficam perto (jan–set). Os
  publicados passam no painel e no banco em **mar** (evento "Lista LM 13/03",
  508 veículos no painel, 14 no fechamento, 492 sem oferta) e em **ago/set**
  (+182 e +313 no painel): veículos de feirões LM Leves/Utilitários do fim do
  mês que terminaram sem oferta ou rejeitados e não estão em fechamento nenhum
  (139 de 143 placas em ago, 203 de 224 em set). Não é estoque nem cadastro
  repetido (mesma placa em outro cadastro: 0 em ago, 13 em set). **A regra do
  fechamento para esses veículos não foi descoberta.**
- **Outros:** Netcarros com o painel e o banco acima o ano todo; Bradesco e BB
  sem nada no banco até jul, Toyota Dealers até jun (iguais depois); GM sem loja
  no banco; Scania jul–set abaixo no banco. Causas não medidas.

**Banco cru → painel, regra a regra (jan–set, todos os comitentes, 27/11):**
aplicando ao banco cru, uma por vez, as regras do painel, a última etapa dá o
cartão **exatamente** em todos os meses (e nas linhas por comitente das tabelas).

| regra do painel | publicados | vendidos |
|---|---:|---:|
| banco cru (mês do fim do evento, tudo) | 22.565 | 8.533 |
| − negociações removidas (8, 10) | −171 | 0 |
| − eventos fora dos 6 canais ou de mais de 31 dias | −187 | −15 |
| + o veículo conta em todo mês em que o evento esteve aberto | +166 | +133 |
| − vendido só se a negociação do evento dono do mês é venda | −3 | −53 |
| **= painel** | **22.370** | **8.598** |

- Fora do painel: 18 eventos com negociação, 12 de mais de 31 dias (os "Em
  preparação LM", 37–42 dias, canal 7) e 14 sem os 6 canais (Itubers e
  ICOLABORADORES no 5, Grupo Vamos 69, Yamaha 70, Maroni 71, Club VIP 68).
- Virada do mês: set +121 publicados no painel (LM Leves +100, o "Feirão LM
  Leves 01/10" de 30/09–01/10 conta em set e out). **Venda em evento que
  atravessa a virada conta como vendida nos dois meses** no painel: 161
  veículos de dez/25→jan a set→out (34 em set→out, 28 em ago→set).
- Dono: veículo vendido num evento e republicado (ou com a venda desfeita) em
  outro evento depois, no mesmo mês, não conta como vendido (mar −20, jun −12,
  quase todo Itaú).

**Corrigido em 27/11 (local, coleta das 14h):** a venda conta só no mês em que
o evento termina. Vendidos jan–set, todos os comitentes: 8.598 → **8.464**
(jan 1.062 · fev 860 · mar 838 · abr 980 · mai 897 · jun 785 · jul 1.038 ·
ago 980 · set 1.024); banco cru 8.533. Publicados não mudam (22.370).

**As regras do painel em SQL (`sql/banco-regras-do-painel.sql`, 27/11):** dá o
painel corrigido em todo mês (2.031/1.062 em jan … 3.465/1.024 em set) e nas 135
linhas mês × comitente da validação (diferença zero). Versão `a5f6f596`
publicada, run 71403 sem erro. Comparáveis jan–set (sem venda direta e lista):
publicados planilha 20.599 · painel 21.894 · banco cru 21.893; vendidos 8.642 ·
8.445 · 8.498.

## Os testes no Mensal (medido em 30/11, sobre a coleta local de 27/11)

Pedido do Thomas em 30/11: "remova os testes". Regra em `montar-consultas.js`
(`EVENTO_REAL`, `NEG_REAL`, `SEM_TESTE`): loja com "teste" no nome sai como
comitente e como lojista; evento com "teste" no nome, ou com negociação só de
comitente de teste, sai inteiro.

- **4 lojas de teste** no recorte: Teste Cars2you v3 - novo (620, o comitente
  dos deploys), Teste Concessionária A (10441), Teste Cars2You V5 (9518) e
  Teste Concessionária C (10445), as duas últimas só como lojistas.
- **24 eventos de teste** nos 12 meses: 8 com "teste" no nome e 16 de deploy
  ("Deploy E2E 04-11 191459", "Atualização 05.02.2026", "Planejado",
  "Treinamento de agendamento"…) só com veículos do 620.
- O que sai do cartão do Mensal (veículos pelo evento dono, sem filtro), com
  oferta, vendidos e valor vendido:

| mês | veículos | com oferta | vendidos | valor vendido | veículos do mês |
|---|---:|---:|---:|---:|---:|
| dez/25 | 6 | 6 | 6 | R$ 753.800 | 2.192 |
| fev/26 | 309 | 10 | 2 | R$ 398.000 | 1.888 |
| abr/26 | 2 | 1 | 1 | R$ 150.200 | 1.908 |
| mai/26 | 1 | 1 | 1 | R$ 503.400 | 2.197 |
| jun/26 | 104 | 5 | 4 | R$ 1.152.200 | 2.710 |
| jul/26 | 29 | 2 | 1 | R$ 105.000 | 3.273 |
| ago/26 | 22 | 9 | 9 | R$ 835.500 | 2.826 |
| set/26 | 9 | 2 | 1 | R$ 100.000 | 3.465 |
| out/26 | 12 | 3 | 3 | R$ 160.300 | 4.903 |
| nov/26 (até 27/11) | 57 | 2 | 2 | R$ 100.200 | 5.633 |

O peso maior é no **valor vendido**: 30 vendas de teste somam R$ 4,26 mi nos 12
meses. Conta feita sobre o `mes_ev` da coleta de 27/11 (antes do corte) e
**confirmada na coleta de 30/11 às 14h25, com as consultas novas**: de dez/25 a
out/26 o cartão caiu exatamente estes veículos, vendidos e valor, e nenhum nome
com "teste" chegou à página.

**Custo das consultas novas (30/11, conexão direta):** isoladas, de 0 a +10%
contra as de 27/11 no mesmo banco (mes_dia_p7 4,27 → 4,14 s; p6 3,54 → 3,78 s;
lojas_p0 3,13 → 3,48 s); a mais pesada é a de novembro, mes_dia_p11, 6,92 s
(5,33 s a antiga, com 816 linhas contra 912 hoje). Na coleta inteira, 383 s e a
mais lenta 11,5 s (mes_dia_p7), contra 225 s e 5,1 s em 27/11: o banco estava
mais lento naquela hora (a mesma consulta, repetida em seguida, levou 4,1 s).
O teto do MCP é ~16 s.

**Treinamento e demonstração também saem (Thomas, 30/11):** 7 eventos nos 12
meses, com comitente de verdade — 23664 "TREINAMENTO _ASSOCIADOS", 23659,
24569 e 24570 "Treinamento_ Associados – …", 24025 e 24055 "Evento Exclusivo
C6 Auto – Treinamento", 24121 "Evento demonstração SETCESP - 08/10/26". O 24569
(Banco Toyota, 6 veículos) terminou em 28/11 14h e segue com status 1: era ele
que punha 2.649 × 2.643 entre os Ativos do Mensal e o Diário. Coleta de 30/11
15h26 com o filtro: 351 s no banco, a mais lenta `mes_dia_p11` com 7,9 s.

Segue parado em status 1 depois do fim, e fica no painel: 23717 "Úlltima Chance
BTB Associados – 14/08/26 - evento cancelado", fim em 13/08.

## A aba Clientes — coleta local de 2026-12-01 (não foi ao n8n)

Coleta pela conexão direta, consultas de 01/12 (`mes_lojd` por evento e comitente, `cli_lojas` nova). Regras no
README da pasta (seção de 01/12). Sem filtro, mês de referência escolhido:

| | out/26 | nov/26 |
|---|---:|---:|
| Novos cadastros (6 canais, sem teste) | 553 | 906 |
| — aprovados (situação 3) | 548 | 807 |
| — abriram anúncio / ofertaram / compraram no mês | 267 / 61 / 24 | 351 / 56 / 28 |
| Reativados (sem acesso nos 6 meses antes) | 131 | 190 |
| — abriram anúncio / ofertaram / compraram | 66 / 16 / 5 | 111 / 25 / 9 |
| Novos + reativados: lances / compras / valor | 976 / 70 / R$ 5.567.500 | 779 / 54 / R$ 4.515.100 |
| Lojistas que abriram anúncio (= Lojistas por mês do Mensal) | 1.714 | 1.868 |
| — deles, a 1ª vez na vida no mês | 353 | 465 |
| Lances no mês (todos) / veículos do Mensal | 21.097 / 4.878 | 19.287 / 5.932 |
| Comitentes com lojista no mês | 16 | 15 |

Novos cadastros por mês, jan a dez/26 (dez só com o dia 1): 181, 144, 166, 213, 191, 316, 430, 327, 394, 553,
906, 52. Novembro é o mês da Fenauto, com o pico de 11/11 nos acessos de novos.

- **O `access_logs` começa em 31/08/2025** (`MIN(created_at)` em 01/12, 3.945.894 linhas até ali). A janela de
  6 meses da reativação e o "1º anúncio aberto" dos primeiros meses não enxergam o que veio antes.
- **6.652 lojas** no `cli_lojas`: cadastradas nos 12 meses, com acesso neles ou com a primeira vez neles.
- **Tempos (01/12):**
  - a passada inteira no `access_logs` por loja e mês leva **22,7 s**, e com corte por `MOD` 14,1 s (é varredura
    inteira); loja a loja pelo índice de `shop_id`, um oitavo das lojas leva 2 s;
  - a compra pelo `offer_actual_id`, sem índice, passou de 2 minutos; pela negociação da própria oferta, 1,1 s;
  - na coleta inteira (293 consultas, 442 s no banco), `cli_lojas` saiu com até 7,6 s por parte e `mes_lojd` com até 6 s;
  - com 3 partes, o `mes_lojd` de out/26 chegava a 128,6 KB; com 5, chega a 84 KB.

## Os consultores na aba Clientes — coleta local de 2026-12-01 (noite, não foi ao n8n)

Medido sobre a coleta local de 01/12 (noite), com a carteira da **cópia local do Radar, de 21/09/2026**
(7 consultores, 1.436 CNPJ). No n8n vale a carteira atual do SharePoint: os números abaixo podem mudar.

- **2.009 lojas** casam com um CNPJ da carteira (todas as whitelabels, sem teste e sem excluídas); **1.892**
  estão nos canais do painel e formam o total da rosca. Há mais lojas que CNPJ porque um CNPJ pode ter loja
  em mais de um canal.
- O `cli_lojas` com a lista dos CNPJ: 12 partes de 577 a 613 lojas, **até 21,7 KB e 2,9 s** por parte.

| Consultor | nov/26: acessaram · ofertaram · compraram | Carteira (lojas) | Carteira com acesso em nov/26 |
|---|---|---|---|
| Bianca | 124 · 79 · 52 | 318 | 39,0% |
| Gabriela | 171 · 99 · 66 | 281 | 60,9% |
| Isabella | 167 · 108 · 72 | 317 | 52,7% |
| Larissa | 163 · 79 · 50 | 327 | 49,8% |
| Patricia | 137 · 77 · 39 | 240 | 57,1% |
| Renata | 111 · 53 · 35 | 297 | 37,4% |
| Rodrigo Azevedo | 40 · 14 · 4 | 112 | 35,7% |
| **Todas as carteiras** | 913 · 509 · 318 | 1.892 | **48,3%** |
| Fora da carteira | 955 · 219 · 106 | — | — |

Em nov/26, **mais da metade dos lojistas que acessaram (955 de 1.868) está fora das carteiras**. Em dez/26,
só com o dia 1: 234 de 1.892 lojas da carteira acessaram (12,4%), e 156 de fora.
