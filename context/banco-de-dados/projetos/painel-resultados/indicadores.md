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
