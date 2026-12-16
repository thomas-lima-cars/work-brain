# Painel de Resultados (comitentes)

> Projeto iniciado em 2026-12-14. Prompt completo em [`PROMPT-desenvolvimento.md`](PROMPT-desenvolvimento.md).
> Dados reais em `dados/` (fora do git). Números medidos em
> [`context/banco-de-dados/projetos/painel-resultados/indicadores.md`](../../../context/banco-de-dados/projetos/painel-resultados/indicadores.md).

## Estado (14/12)

- **O desenvolvimento usa a LM como base** (Thomas, 14/12), e não mais o C6: o status de aprovação
  é uma coluna do anexo do e-mail, e o exemplo é `dados/entrada/Resultado cars2you 09-12.xlsx`.
- **Saída = colunas do anexo da LM + status de pagamento do sistema** (Thomas, 14/12), com o
  consultor da carteira comercial, como no pedido original.
- **1ª versão local pronta** com o dado real (129 anúncios): `saida-local.html`.
- **O anexo chega pelo Outlook** (Thomas, 14/12: "n8n lê o Outlook"). 82 provas.
- **Workflow `BSoBFxGpwc35YF4N` criado INATIVO** no projeto Cars2You em 14/12 (Thomas: "Sim, criar
  inativo"), "Painel de Resultados LM", 18 nós. Os 8 nós Code foram conferidos contra `n8n/*.js`
  (iguais), e as credenciais estão no lugar: Outlook Power BI/Automações no gatilho, SharePoint
  PowerBI/Automações nos 4 HTTP, MCP Cars2You Readonly. Última versão salva: `f109f147`.
  **Run manual 74311** (14/12, ok do Thomas, gatilho Rodar, 4 s, sucesso): o Ler Acumulado deu 404
  (`itemNotFound`, ainda não há acumulado) e o Juntar Respostas parou quieto, sem publicar. Era o
  esperado. **Segue inativo**: ativar espera o ok.
- **15/12: preparado para todos os comitentes** (Thomas: "Preparar para o n8n"), só local. O mesmo
  workflow passa a ler o resultado de LM, C6, VWFS Leves e Pesados e o arquivo que mandamos
  ao BB e ao Mercado Pago, e publica um painel só (`painel-resultados.html`, acumulado
  `acumulado-resultados.json`). Diferença para o n8n de hoje (`f109f147`): 19 nós em vez de 18
  (entra o **Cruzar Respostas**), o Ler Resposta vira **Ler Planilha** (sem cabeçalho), o gatilho
  vira "Chegou Resultado" e o workflow vira "Painel de Resultados". `painel-resultados.wf.ts`
  validado pelo n8n (19 nós, válido). **122 provas sintéticas** (`prova-local.js`) e **28 com os
  anexos reais** (`prova-real.js`): os números batem com o painel local de 14/12. **Nada foi ao
  n8n**: atualizar o `BSoBFxGpwc35YF4N` espera o ok. A 1ª versão (só LM) está em `_versao-lm-14-12/`.

## Os arquivos

| arquivo | o que faz |
|---|---|
| `juntar-respostas.js` | nó **Juntar Respostas**: acha o cabeçalho e o **layout** de cada anexo (LM, C6, VWFS, o nosso arquivo; outro fica de fora com aviso), normaliza a resposta (Aprovado · Contraproposta · Aguardando o comitente · Recusado · Sem lance; valor desconhecido falha alto) e junta no **acumulado** por id de anúncio. Mais novo vence; o nosso arquivo é resposta **fraca** e não passa por cima da do comitente; na LM, as duas etapas como na 1ª versão |
| `montar-consultas.js` | nó **Montar Consultas**: uma consulta empacotada (`COUNT(*)` + `JSON_ARRAYAGG`) por 400 anúncios: negociação, evento, oferta vencedora, comprador do lance, contraproposta no sistema, a última transação e o chassi |
| `cruzar-respostas.js` | nó **Cruzar Respostas**: a conta. Negociação da resposta, status de pagamento, comprador, consultor e conferência (regras da LM e dos outros abaixo); uma linha por anúncio e o cartão de arquivos (o mais novo do comitente; sem nenhum, o nosso) |
| `montar-painel.js` | nó **Montar Painel**: só o desenho (filtros de comitente, evento e consultor; KPIs, funil, resposta por comitente, respostas recebidas, vendas por consultor, tabela com CSV). No n8n o tema vai num nó à parte (**Peças do Tema**, 16 KB) e sobram 34 KB |
| `dados-do-email.js` | nó **Dados do E-mail**: um item **por anexo .xlsx**, de qualquer nome (anexo em `binary.data`, hora de Brasília), do mais velho para o mais novo. `REMETENTES` vazio aceita qualquer remetente |
| `anexo-de-novo.js` | nó **Anexo de Novo**: reemite o anexo depois do Ler Contraproposta, para o Ler Planilha ler a 1ª aba (em série, sem depender da ordem de ramos) |
| `acumulado-em-arquivo.js` | nó **Acumulado em Arquivo**: o acumulado vira `Painel de Resultados/_dados/acumulado-resultados.json`; na agenda não devolve nada (não grava) |
| `virar-arquivo.js` | nó **Virar Arquivo**: o HTML com BOM em `Painel de Resultados/painel-resultados.html` (cópia da Campanha) |
| `_prepara-n8n.js` · `_enxuga.js` | gravam em `n8n/` os nós sem comentário e dividem o Montar Painel em **Peças do Tema** (16 KB) + **Montar Painel** (34 KB) |
| `build_wf.py` | gera `painel-resultados.wf.ts` (inteiro) e o `.esqueleto.wf.ts` (nós Code com marcador: cria-se o esqueleto e cada nó entra num `update_workflow`) |
| `coleta_local.py` | roda os dois primeiros nós e a consulta com o banco direto (VPN) e grava `dados-local.json`; `--recebido` é a hora do e-mail, `--sem-acumulado` não grava `dados/acumulado.json` |
| `monta_local.js` | da 1ª versão (só LM): regerava `saida-local.html`; não roda mais com o `montar-painel.js` novo |
| `prova-local.js` | 122 provas com dado sintético (cada nó, cada layout, resposta fraca × forte, lote de anexos, agenda, erro do acumulado, `n8n/` = fonte, tamanho dos nós) |
| `exporta_planilhas.py` · `prova-real.js` | a cadeia inteira com os 8 anexos reais (LM de 09/12 e os sete de 14/12), com o MCP imitado pela resposta real da LM e pelo retrato da execução 74350; 28 provas, os números do painel local de 14/12 e o HTML em `dados/painel-resultados-n8n-local.html`. `node prova-real.js n8n` roda os arquivos de `n8n/` |
| `_aplica-modelo.js` · `_roda_no.js` | tema/logos injetados e o `$()` de mentira (cópias da Campanha de Audiência) |
| `sonda_lm.py` | a sonda do anexo contra o banco, de 14/12 |
| `coleta_comitentes.py` | o painel de todos os comitentes da 1ª versão local (14/12): lê os anexos de `dados/entrada/2026-12-14/` e o retrato do banco e grava `dados/comitentes-linhas.json`. Hoje só serve à `prova-real.js` (o comprador dos anexos). O `monta_comitentes.js` saiu em 15/12: o desenho foi para o `montar-painel.js` |

```
node _aplica-modelo.js     # só quando o tema ou a logo mudar
node _prepara-n8n.js && node prova-local.js && python build_wf.py
python exporta_planilhas.py && node prova-real.js && node prova-real.js n8n   # anexos reais
```

A hora `2026-12-09 15:50` é estimada (as contras entraram no sistema às 15:54 de 09/12). No n8n
ela vem do e-mail.

## As regras do painel (minhas, 14/12; mudar pede ok do Thomas)

**Negociação da resposta:** a do anúncio cujo evento termina na data respondida; senão a mais nova.

**Status de pagamento:** `Cancelada` (negociação 18 ou transação cancelada) · `Pago` (7 ou
transação com pagamento confirmado) · `Em confirmação` (3) · `Aguardando pagamento` (2) ·
`Sem venda` (o resto). `transactions.situation` não entra na regra (domínio não decidido); vai no CSV.

**Conferência** (resposta da LM × sistema):

| resposta | Confere | Pendente | Divergente |
|---|---|---|---|
| APROVADO | vendido (2, 3, 7) ou venda cancelada | 13 | o resto |
| RETIRAR ANUNCIO | não vendido | 13 | vendido |
| CONTRA | qualquer status que siga a contra | 13 | contra do sistema ≠ contra da LM na centena |
| desfecho APROVADO | vendido ou cancelada | 13, 9 | o resto |
| desfecho REPROVADO | não vendido | 13, 9 | vendido |

Anúncio sem negociação = `Não encontrado`. O ⓘ da tabela diz o motivo.

**Conferência dos outros comitentes** (15/12, as mesmas do painel local de 14/12):

| resposta | Confere | Pendente | Divergente |
|---|---|---|---|
| Aprovado | vendido (2, 3, 7) ou venda cancelada | 13, 9 | o resto |
| Recusado | não vendido | 13 | vendido |
| Sem lance | 11, 1, 8 ou 10 | — | o resto |
| Aguardando o comitente | — | não vendido | vendido |

Fora da LM, o comprador é o do sistema (o do anexo, quando o sistema não tem), e placa ou chassi
do arquivo diferente do sistema vira observação. O status de pagamento usa a mesma regra para
todos (negociação + transação).

**Comprador:** o do anexo; quando a vencedora no sistema é da própria LM, o do lance (`oc`/`sc`).
Comprador do anexo diferente do sistema vira observação. **Consultor:** `carteira.cnpj`, senão a
razão social pela `normNome` (cópia idêntica da Carteira Comercial, conferida pela prova).

## O painel

Desde 15/12, um painel para todos os comitentes (o da LM sozinha está em `_versao-lm-14-12/`).
Topo: comitente, evento (depende do comitente), consultor e tema; abre no escuro. Quatro KPIs
(veículos no resultado, aprovação direta sobre os com lance, vendidos com valor, pagos com o em
aberto), funil No resultado → Com lance → Aceitos → Vendidos → Pagos, resposta por comitente
(barra empilhada nas cinco respostas), **respostas recebidas** (o arquivo de cada comitente, a
coluna lida e se a resposta é final, parcial ou ainda não veio), vendas por consultor e a tabela
com busca, filtros de resposta / pagamento / conferência e **Exportar CSV** (BOM e `;`, sem e-mail
nem telefone do comprador). Números de 14/12 na fonte única, `indicadores.md`.

## O anexo da LM (`Resultado cars2you 09-12.xlsx`)

Duas abas, cabeçalho na linha 1, autofiltro, nada oculto.

**`Planilha1`, a resposta do evento** (106 linhas, todas de 09/12):

| coluna | o que é |
|---|---|
| DATA DO EVENTO | texto `dd/mm/aaaa` |
| PLACA | sem hífen (`STY2B90`) |
| Veículo · ANO/MODELO | texto; ano `aaaa/aaaa` |
| FIPE | inteiro, 9 vazios |
| VALOR DO LANCE | a oferta vencedora do pregão |
| RAZÃO SOCIAL · CNPJ · E-MAIL · CONTATO | o comprador |
| **ID CARS2YOU** | **id do anúncio** (`advertisements.id`): a chave |
| **APROVAÇÃO LM** | **`APROVADO`, `CONTRA`, `RETIRAR ANUNCIO`** (cabeçalho com espaço no fim) |
| VALOR CONTRA | só nos CONTRA (52 de 52): a contraproposta da LM, com centavos; o sistema arredonda para cima na centena |
| EVENTO | nome do evento |
| PASSAGENS | inteiro |

**`CONTRAPROPOSTA`, o desfecho das contras de eventos anteriores** (23 linhas, de 04 e 07/12):

| coluna | o que é |
|---|---|
| DATA DO EVENTO · PLACA · MODELO · ANO/MODELO · FIPE | como acima |
| VALOR DA CONTRAPROPOSTA LM | já na centena (o valor que foi ao sistema) |
| **RETORNO CLIENTE** | `ACEITO` ou o valor que o comprador ofereceu de volta |
| RAZÃO SOCIAL · CNPJ · E-MAIL | o comprador |
| **APROVAÇÃO LM** | decisão final: `APROVADO` ou `REPROVADO` |
| ID DO ANUNCIO | id do anúncio |
| PASSAGENS | inteiro |

O fluxo que o arquivo descreve: o evento fecha → a LM responde cada veículo (aprova, faz contra ou
retira) → a contra vai ao comprador, que aceita, recusa ou contrapropõe → a LM decide → nos e-mails
seguintes a aba CONTRAPROPOSTA traz o desfecho.

## O que o cruzamento com o banco mostrou

- **O banco já tem a resposta da LM.** APROVADO = status 2, RETIRAR = 14, e cada desfecho da contra
  tem status e `situation_counterproposal` próprios (significado em `dominios.md`, seção "A
  contraproposta"). O anexo serve para **conferir** o sistema e trazer o que só a LM sabe: o valor
  exato da contra, a data da resposta e o motivo implícito ("retirar anúncio").
- **Pagamento:** só existe transação para as vendas, e em 14/12 nenhuma das 42 tinha pagamento
  confirmado (`transactions.situation = 1`). O status de pagamento usa a negociação e as datas da
  transação (regra acima), não a `situation`.
- **Comprador:** em 7 casos a oferta vencedora tem a loja vendedora (LM) no lugar do comprador. O
  painel pega a loja do lance original nesses casos, e o CNPJ do anexo serve de conferência.
- **Eventos Bancos.xlsx não tem aba da LM.** Decidido em 14/12: a saída segue o anexo da LM.

## O workflow (`painel-resultados.wf.ts`, preparado em 15/12 para o `BSoBFxGpwc35YF4N`, que segue inativo na versão só LM)

```
Chegou Resultado (Outlook, a cada 10 min) → Dados do E-mail (um item por .xlsx) → Ler Contraproposta
  → Anexo de Novo → Ler Planilha (sem cabeçalho) → Ler Acumulado → Juntar Respostas
De hora em hora 9h-18h / Rodar → Ler Acumulado → Juntar Respostas
Juntar Respostas → Acumulado em Arquivo → Gravar Acumulado              (só no e-mail; ramo de cima)
Juntar Respostas → Montar Consultas → MCP Consultas → Ler Carteira → Cruzar Respostas
  → Peças do Tema → Montar Painel → Virar Arquivo → Subir no SharePoint
```

- **Todo .xlsx do e-mail entra** e o Juntar decide pelo cabeçalho: os layouts e os valores estão
  no comentário do `juntar-respostas.js`. O cabeçalho é achado nas 10 primeiras linhas, porque na
  VWFS a linha 1 vem vazia e no BB vem "LEVES". Valor de resposta novo num layout conhecido **para o
  workflow** com a lista do que leu (melhor que painel errado); planilha de layout desconhecido
  fica de fora com aviso. Ler Planilha com `onError` continua: anexo quebrado não para o resto.
- **Leves ou Pesados** da VWFS pela maioria do `Tipo de Bem` do arquivo: no evento de pesados de
  12/12 uma Transit veio como LEVE.
- **Não verificado sem rodar no n8n:** a forma da linha do Extract com `headerRow: false`. O Juntar
  aceita `{ row: [...] }` e o objeto de chaves 0, 1, 2…, e falha alto com as chaves que viu se vier
  outra coisa. O 1º run manual tira a dúvida.

- **Caixa lida:** a do gatilho é a da credencial **Microsoft Outlook Power BI/Automações**, a única
  de Outlook no n8n. O e-mail da LM precisa chegar lá: regra no Outlook de quem recebe, que
  encaminha os e-mails da LM com o anexo para a caixa Power BI/Automações. O gatilho só lê: não
  marca como lido, não move, não responde.
- **Duplicidade:** o acumulado é idempotente (mesmo arquivo na mesma hora não muda nada), então o
  e-mail que o gatilho entregar de novo não duplica.
- **A hora que vale** é a de chegada na caixa Power BI/Automações. Encaminhar e-mails antigos para
  montar o histórico: **do mais velho para o mais novo**, porque o mais novo vence.
- **Agenda de hora em hora**, das 9h às 18h, para o status de pagamento andar. Ela não grava o acumulado,
  para não sobrescrever um e-mail que chegue no meio. Até o primeiro e-mail não há acumulado, e a
  agenda para quieta.
- **Extract com `rawData`:** os valores em R$ do anexo são números com formato de moeda; sem o
  valor cru o Extract devolve texto à americana (`44,517.56`). E com `alwaysOutputData`, porque uma
  aba vazia (e-mail só de contraproposta) não pode parar a cadeia.
- **A 1ª aba é a resposta**, lida sem nome (o nome padrão "Planilha1" pode mudar). A aba de
  desfecho tem de se chamar `CONTRAPROPOSTA`. Se a LM trocar a ordem das abas, o Juntar Respostas
  falha alto, com os cabeçalhos que leu.
- Saídas no site N8N: `Painel de Resultados/painel-resultados.html` e
  `Painel de Resultados/_dados/acumulado-resultados.json` (a versão só LM gravaria
  `painel-resultados-lm.html` e `acumulado-lm.json`; nunca gravou).

Para ligar (cada passo com o ok): atualizar o `BSoBFxGpwc35YF4N` com esta versão (esqueleto + um
`update_workflow` por nó Code, todos < 56 KB) → run manual sem e-mail (para quieto no 404) →
encaminhar à caixa Power BI/Automações, do mais velho para o mais novo, o e-mail da LM de 09/12 e
os cinco de 14/12 → conferir o painel publicado contra `dados/painel-resultados-n8n-local.html` →
ativar. Antes de mexer pelo MCP, fechar a aba do workflow no editor.

## Perguntas abertas

1. **"RETIRAR ANUNCIO"** é uma recusa (sai do evento) ou pede outra ação (tirar do ar)? No banco
   ficou como 14, igual à recusa de uma contra; o painel trata como recusa.
2. **Quem recebe o e-mail da LM** e pode criar a regra de encaminhamento para a caixa Power
   BI/Automações (e se vale restringir `REMETENTES` ao domínio da LM).
3. Quem recebe o painel (link do SharePoint) e se vai por e-mail.

## Os anexos dos outros comitentes (e-mails da Thais Martins, 14/12)

Cinco e-mails encaminhados pela Thais Martins em 14/12 (16h53–16h56), lidos pelo workflow
temporário `8WD5d0q1YlYpEWNo` (arquivado em 14/12; as execuções 74342–74350 guardam os anexos e só saem pela tela de execuções do n8n), porque o conector M365 foi barrado pelo Acesso Condicional. Planilhas em
`dados/entrada/2026-12-14/` (fora do git), sondadas em `sonda_anexos.py` e contra o banco pelo MCP
(execução 74350). **Em todos, a chave é `advertisements.id`**: placa e chassi conferem em 100% das
linhas (fora a 2ª linha de bem nos pesados da VWFS).

| comitente (anunciante no banco) | arquivo | quem manda | coluna de aprovação | valores | chave |
|---|---|---|---|---|---|
| **C6** (C6 Bank Lojista) | `Resultado C6 lojistas - 11.12.26_Vendidos.xlsx` | o C6 (resposta ao nosso arquivo) | `STATUS` | `Vendido` (11) = aprovado; `Sem Ofertas` (23) | `LOTE` |
| **VWFS leves** (Banco Volkswagen) | `Resultado_C2Y_1212.xlsx` | VWFS, por gente da LM Mobilidade | `Condicional` | `vendido` (19) = aprovado; `condicional` (12) = ainda sem decisão (resultado parcial); `s/ lance` (43); `negado` = recusado | `Lote` |
| **VWFS pesados** (Banco Volkswagen S.A., Trucks2you) | `Resultado_t2y_1212.xlsx` | idem | `Condicional` | `vendido` (9 lotes), `negado` (1), `s/ lance` (7) | `Lote` (repete: ver abaixo) |
| **Banco do Brasil** (BB Consórcios) | `Resultado Banco do Brasil 11.12.26.xlsx` | nós, para a Dealers (Erica Souza) | ainda sem resposta ("Esse ainda sem resultado", Thais) | `Situação` = `Em análise`; `Contra proposta` vazia | `ID` |
| **Mercado Pago** (MERCADO PAGO) | `Evento Mercado Pago 10.12.26.xlsx` | nós, para a Dealers (gezzus.monteiro) | ainda sem resposta | `Situação` = `Em Analise do Vendedor` / `Sem ofertas` | `ID` |

- **C6:** a resposta volta no nosso próprio layout, com o `STATUS` trocado. Os 11 `Vendido` estão em
  2 ou 3 no sistema (8 aguardando pagamento, 3 em confirmação). Neste lote não houve recusa.
  Ainda falta ver como vem uma recusa.
- **VWFS:** o arquivo do banco tem `Situação` (o que mandamos: `vendido` = lance acima do mínimo,
  `condicional` = abaixo, `s/ lance`) e `Condicional` (a decisão do banco). Também vem `Contrato`
  (contrato do banco). Cruzado com o sistema, os valores batem 1 para 1: `vendido` ↔ 2, `condicional`
  ↔ 13, `s/ lance` ↔ 11, `negado` ↔ 14. Os arquivos `Resultado Parcial/final Banco VWFS …` são
  nossos, refeitos depois da resposta (coluna `Situação`), e não são a resposta do banco.
- **Pesados VWFS, lote repetido:** 22 linhas e 17 lotes. A 2ª linha do mesmo lote é o
  implemento do contrato (mesma placa e `Tipo de Bem` PESADO; o `Chassi` é o número de série ou um
  pedaço do chassi, e só a linha do veículo tem 17 caracteres; corrigido em 15/12). O
  `Vlr.Lance` é dividido entre os dois bens, e a soma por lote dá o `Repasse Banco` (lote 564508:
  242.620,50). Status por lote vem da linha do veículo. Em 14/12 o banco mandou um arquivo com
  `vendido` numa linha e `s/ lance` na outra do mesmo lote, e teve de reenviar: o painel tem de
  avisar lote com status diferente entre as linhas.
- **BB e Mercado Pago** passam pela Dealers (eventos@dealersclub), não pelo comitente direto. O
  formato da resposta ainda não é conhecido. No Mercado Pago, 2 dos 4 em análise já estão em 9
  (análise do comprador, contra lançada) no sistema.
- A Thais falou em 6 e-mails, mas chegaram 5 à caixa Power BI/Automações.

## O anexo do C6 (07.12), visto antes

`dados/entrada/Resultado C6 lojistas - 07.12.26.xlsx` é o arquivo que a Cars2You **manda** ao C6
(aba `BASE`, 30 anúncios: Sem Ofertas 17, Em analise 13; boleto, repasse, laudo), sem coluna de
aprovação. Conferido em 14/12: BOLETO FECHADO = oferta vencedora; REPASSE C6 = boleto − 4,7% −
TX DEALERS (900) − TX CARS2YOU (449), com o 4,7% sobre o boleto sem as taxas (13 de 13); VMV BANCO =
75% da FIPE (30 de 30). Dos 13 em análise, 11 viraram PAGO e 2 REJEITADO na aba C6 Bank da
Eventos Bancos. O C6 entra depois, quando houver um exemplo da resposta dele.
