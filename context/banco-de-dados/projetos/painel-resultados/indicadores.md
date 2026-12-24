# Painel de Resultados — indicadores medidos

> Fonte única dos números do projeto `automations/n8n-sdk/painel-resultados/`. Todo número com
> data e método. O significado das colunas de contraproposta mora em
> [`plataforma/dominios.md`](../../plataforma/dominios.md), seção "A contraproposta".

## LM, e-mail de 09/12/2026 (medido em 14/12/2026)

**Método:** anexo `Resultado cars2you 09-12.xlsx` lido com openpyxl; os ids de anúncio das duas
abas buscados no banco da Cars2You por conexão direta (`sonda_lm.py`: negociações, ofertas
vencedoras e de contraproposta, transações; três consultas, 0,3 a 0,4 s cada).

### O anexo

| aba | linhas | eventos | resposta da LM |
|---|---:|---|---|
| Planilha1 | 106 | 09/12 (7 eventos LM: Relâmpago 48, Feirão Leves laudo aprovado 20, Utilitários 13, Leves laudo com apontamento 12, Pesados 7, Leves laudo rejeitado 4, Avariados 2) | CONTRA 52 · APROVADO 27 · RETIRAR ANUNCIO 27 |
| CONTRAPROPOSTA | 23 | 04/12 (9) e 07/12 (14) | APROVADO 7 · REPROVADO 16; retorno do comprador: ACEITO 4, outro valor 19 |

Nenhum anúncio aparece nas duas abas.

### O anexo contra o banco

| | casou |
|---|---:|
| anúncio encontrado no banco | 129 de 129 |
| placa | 129 de 129 |
| data do evento (fim do evento = data do anexo) | 129 de 129 |
| CNPJ do comprador | 122 de 129 (os 7 restantes têm a loja vendedora na oferta vencedora; `dominios.md`) |
| VALOR DO LANCE = oferta vencedora | 54 de 106 (os 52 que não batem são os CONTRA: a vencedora passou a ser a contraproposta) |
| VALOR CONTRA = contraproposta no banco arredondada para cima na centena | 52 de 52 |

**Resposta da LM × status da negociação no banco** (o banco já reflete a resposta em todas):

| aba | resposta | banco | casos |
|---|---|---|---:|
| Planilha1 | APROVADO | 2 Aguardando Pagamento | 27 |
| Planilha1 | RETIRAR ANUNCIO | 14 Vendedor Rejeitou | 27 |
| Planilha1 | CONTRA | 15 Comprador Rejeitou | 18 |
| Planilha1 | CONTRA | 14 Vendedor Rejeitou (o comprador contrapropôs e a LM recusou) | 15 |
| Planilha1 | CONTRA | 9 Em Análise Comprador (contra sem resposta) | 11 |
| Planilha1 | CONTRA | 2 Aguardando Pagamento (aceita ou acordada) | 8 |
| CONTRAPROPOSTA | APROVADO | 2 Aguardando Pagamento | 7 |
| CONTRAPROPOSTA | REPROVADO | 14 Vendedor Rejeitou | 16 |

Pagamento: as 42 vendas (status 2) têm transação `situation = 1`, nenhuma com pagamento
confirmado ou cancelamento em 14/12.

Na contraproposta, o comprador que respondeu com outro valor ofereceu de 81,5% a 96,2% da contra
da LM (19 casos); a LM aprovou 3 desses. A contra da LM ficou de 45% a 74% da FIPE (mediana 68%) e
de 103% a 187% do lance (mediana 117%), nos 52 CONTRA de 09/12.

## O painel com o anexo de 09/12 (medido em 14/12)

Medido por `automations/n8n-sdk/painel-resultados/monta_local.js` sobre a coleta de 14/12
(`coleta_local.py --recebido "2026-12-09 15:50"`, banco direto, carteira das 06:00 de 14/12).

| indicador | valor |
|---|---:|
| anúncios respondidos (resposta + desfecho da contra) | 129 (7 eventos) |
| aprovação direta | 27 (20,9%) · contraproposta 75 · retirar 27 |
| aceitos pela LM (aprovado ou contra) | 102 |
| vendidos (negociação 2, 3 ou 7) | 42 · R$ 3.311.800 · 15 na contraproposta |
| pagos | 0 (as 42 aguardando pagamento) |
| conferência resposta × sistema | 129 conferem · 0 pendentes · 0 divergentes |
| desfecho | Vendido 27 · Vendido na contraproposta 15 · Recusado pela LM 31 · Retirado 27 · Recusado pelo comprador 18 · Aguardando o comprador 11 |
| compradores sem consultor na carteira | 6 de 129 |
| comprador do anexo diferente do sistema | 0 (os 7 com a vencedora da LM casam pelo comprador do lance) |

## Os 6 comitentes, painel local de 14/12

Medido por `automations/n8n-sdk/painel-resultados/coleta_comitentes.py` + `monta_comitentes.js`, com
os anexos encaminhados pela Thais em 14/12, o banco da execução 74350 (MCP, 14/12 ~17:36) para
C6, VWFS, BB e Mercado Pago, a coleta da LM de 14/12 15:39 e a carteira das 06:00 de 14/12.
Pagamento fora da LM só pelo status da negociação (sem transação).

| comitente | no resultado | aprovado | aguardando o comitente | recusado | sem lance | vendidos (R$) | conferência |
|---|---:|---:|---:|---:|---:|---|---|
| LM | 129 | 27 (+75 contra) | 0 | 27 | 0 | 42 · 3.311.800 | 129 conferem |
| VWFS Leves | 74 | 19 | 12 | 0 | 43 | 19 · 987.800 | 62 conferem · 12 pendentes |
| C6 | 34 | 11 | 0 | 0 | 23 | 11 · 356.800 | 34 conferem |
| VWFS Pesados | 17 | 9 | 0 | 1 | 7 | 9 · 2.937.600 | 17 conferem |
| Mercado Pago | 12 | 0 | 4 | 0 | 8 | 0 | 8 conferem · 4 pendentes |
| Banco do Brasil | 2 | 0 | 2 | 0 | 0 | 0 | 2 pendentes |
| **total** | **268** | **66** | **18** | **28** | **81** | **81 · 7.594.000** | 0 divergentes · 18 pendentes |

Pagos: 0 (as 81 vendas aguardando pagamento ou em confirmação). Vendas sem consultor na carteira: 7 de 81.

## Só o banco, todos os comitentes (medido em 16/12/2026, 00:25)

**Método:** `automations/n8n-sdk/painel-resultados/coleta_local.py` (as 13 consultas do Montar
Consultas pela conexão direta: 1,7 s a dos eventos e de 0,5 a 0,8 s cada parte das negociações, pacotes
de 83 a 98 KB, 8,9 s no total) + `monta_local.js`, carteira das 06:00 de 15/12. Recorte: eventos
encerrados de 17/09 a 15/12/2026 (90 dias), sem lojas e eventos de teste. Regras no README da pasta.

| indicador | valor |
|---|---:|
| eventos · comitentes (com negociação) | 725 · 23 |
| negociações · sem lance | 96.894 · 87.864 (a LM sozinha recria o anúncio a cada feirão) |
| com lance | 6.771 |
| aprovados (as três formas) | 3.969 (58,6%): Aprovado 2.872 · na contraproposta 212 · automática 885 |
| aguardando o comitente · contra com o comprador | 173 · 6 |
| recusado pelo comitente · contra recusada pelo comprador | 1.900 · 721 |
| tempo mediano de aprovação (fim do evento → `seller_at`) | 24,6 h |
| pagas | 2.352 · R$ 165.707.729 · mediana de 1,3 dia da aprovação ao pagamento |
| em aberto (aguardando ou em confirmação) | 1.053 · R$ 90.762.630, **819 da LM** (sem baixa) |
| canceladas | 564 (14,2% das aprovadas) · R$ 36.003.414 · 134 depois de pagas |
| vendas sem consultor na carteira | 77 · vendas sem loja compradora: 75 |

Em aberto por tempo desde a aprovação: até 2 dias 62 · 3 a 5 dias 46 · 6 a 10 dias 166 · 11 a 30 dias
221 · mais de 30 dias 558 (480 deles da LM).

**Motivos do cancelamento** (agrupados por palavra): Falta de pagamento 252 · Pedido do comitente 135 ·
Desistência do comprador 79 · Sem motivo registrado 39 · Pedido do comercial 35 · Veículo ou
documentação 15 · Outro 9.

**Por comitente** (20 negociações com lance ou mais):

| comitente | com lance | aprovação | aguardando o comitente | tempo mediano de aprovação (h) | vendas | pagas | em aberto | canceladas |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| LM (sem baixa) | 2963 | 31,9% | 96 | 24,8 | 945 | 0 | 819 | 126 |
| VWFS Leves | 1183 | 72,4% | 28 | 25,4 | 856 | 690 | 77 | 89 |
| C6 | 880 | 85,1% | 11 | 42,5 | 749 | 607 | 12 | 130 |
| Itaú | 866 | 98,2% | 0 | — (automática) | 850 | 683 | 0 | 167 |
| VWFS Pesados | 264 | 83,3% | 0 | 23,9 | 220 | 175 | 25 | 20 |
| Outlet Netcarros | 174 | 57,5% | 22 | 10 | 100 | 15 | 72 | 13 |
| Creditas Ltda | 156 | 97,4% | 0 | 1,9 | 152 | 135 | 8 | 9 |
| Scania Banco S.A. | 97 | 51,5% | 3 | 51 | 50 | 22 | 23 | 5 |
| GMF SERVIÇOS DE MOBILIDADE LTDA | 48 | 0,0% | 0 | — | 0 | 0 | 0 | 0 |
| Banco Toyota | 32 | 62,5% | 0 | 14,1 | 20 | 6 | 12 | 2 |
| Kinto Brasil | 26 | 80,8% | 0 | 167,1 | 21 | 15 | 3 | 3 |
| Kovi tecnologia | 25 | 4,0% | 0 | 119,2 | 1 | 1 | 0 | 0 |

A LM não confirma pagamento no sistema (`dominios.md`, "transactions.situation"): as 819 em aberto não
são atraso. Outlet Netcarros e Scania têm muitas em aberto há mais de 30 dias, mas também têm pagas:
conferir com a operação se é atraso de verdade.

## Primeira rodada da página do n8n (medido em 22/12/2026, 01:07)

Run manual 75968 do workflow `Om3430SInoPMtDAz` (mesmas consultas e regras de 16/12, pelo MCP): 22 s do
início ao fim, **7.090 negociações com lance** nos eventos encerrados nos últimos 90 dias (eram 6.771 em
16/12), guardadas em `Painel de Resultados/_dados/painel-resultados-dados.json` com 2,0 MB (2.023.637 bytes).

## Taxa da transação nas vendas (medido em 24/12/2026, banco, eventos dos últimos 90 dias)

Em 4.037 vendas: 976 com taxa do comprador, 2.294 só com a do comitente, 767 sem nenhuma (756 são do C6, que
não tem taxa no banco). A do comprador (`buyer_applicability_price`) é fixa, R$ 990 ou R$ 2.500, e quase só da
LM; a do comitente (`seller_applicability_price`) é 1% da venda na regra mais comum. Adicional e desconto da taxa: zero em todas.
Segmento pela categoria do veículo: 2 vendas sem categoria (Itaú).
