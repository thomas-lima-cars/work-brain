# Status de pagamento manual (teste, 16/12)

> **Substituído em 22/12** pela página servida pelo n8n com login (ver o README do painel, "Estado (22/12)"):
> o status manual passou a ser pela negociação, com o motivo do cancelamento, gravado pelo webhook
> `paineis/resultados-salvar`. O webhook `FF6gfDzfqaoBBCgk` e a cópia `FQcqwXuF1fsOA69J` foram **arquivados em 22/12**;
> a Data Table `WpYmLg5WycbXx6Nk` ficou parada (o conector não apaga tabela). Esta pasta fica como histórico.

Pedido do Thomas (16/12): "crie uma forma de alterar o status de pagamento do painel de resultados, ao inserir o
status à partir da placa ele deve preencher um json no n8n e o campo no html deve atualizar para o status do json,
caso não haja deve olhar para o banco".

## Como funciona

```
Painel (HTML) ── POST placa+status ──► webhook status-pagamento ──► Data Table "Status Pagamento Manual"
Painel (HTML) ◄── GET  {PLACA: {...}} ── webhook status-pagamento ◄── a mesma tabela
Workflow do painel (de hora em hora) ── nó Ler Status Manual ──► o HTML já sai com os lançamentos
```

- **O "JSON no n8n"** é uma Data Table (uma linha por placa: `placa`, `status`, `obs`, `quem`, `alterado_em`),
  servida como JSON pelo GET do webhook. A tabela foi escolhida em vez do static data do workflow porque grava
  linha a linha (dois lançamentos ao mesmo tempo não se apagam) e dá para ver e corrigir na tela do n8n.
- **Regra** (`aplicaManual`, no `montar-painel.js`): o status da placa vale **por cima do banco** na **venda
  aprovada mais recente** da placa e entra em todas as contas (KPIs, funil, por comitente, em aberto, consultor,
  tabela, CSV). Placa sem lançamento fica com o banco. Placa do JSON sem venda no painel fica de fora (aparece na
  linha "sem venda no painel"). **Voltar ao banco** apaga a linha da tabela.
- Pago manual: dias até pagar = da aprovação (ou do fim do evento) até o lançamento. Cancelada manual: dias até
  cancelar idem, motivo do banco se havia, senão "Sem motivo registrado" com a observação.
- **No painel**: cartão "Status de pagamento manual" acima da tabela (placa, status, observação, nome, chave de
  edição). Clicar na placa da tabela preenche o formulário. A célula de pagamento ganha o selo "manual" e o status
  do banco embaixo. Filtro de pagamento "Status manual". O CSV ganha quatro colunas (pagamento no banco, data, quem,
  observação). Ao abrir, o painel relê o GET; sem acesso ao n8n, valem os lançamentos da hora em que o arquivo foi
  gerado.
- **Chaves**: a de **leitura** vai dentro do HTML (o GET não mostra nada além do que o HTML já tem); a de
  **edição** a pessoa digita no painel e não fica no arquivo. Sem a chave certa o n8n responde 200
  `{"message":"Webhook call received"}` e não cria execução; o painel diz "chave de edição errada".
- **Regra 9 (zero requisição de rede)**: este painel passa a ter a exceção, só para o webhook do status manual. Sem
  rede, ele funciona igual e só não grava.
- Como o Exportar CSV, gravar **só funciona com o HTML salvo e aberto no navegador** (o visualizador do SharePoint
  não executa o script ou não deixa sair a requisição).

## Arquivos

| arquivo | o que faz |
|---|---|
| `conferir-pedido.js` | nó **Conferir Pedido** do POST: placa (ABC1234 ou ABC1D23), status da lista ou "Voltar ao banco", nome obrigatório, observação até 200; hora de Brasília |
| `montar-json.js` | nó **Montar JSON** do GET: as linhas da tabela viram `{ ok, lido_em, total, status: { PLACA: { st, em, obs, quem } } }` |
| `resposta.js` | nó **Resposta** do POST: `{ ok, placa, status, obs, quem, em, removido }` |
| `monta_wf.js` | gera `status-manual.wf.ts` (com marcadores); `--envio` gera o `.envio.wf.ts` com as chaves de `~/.status-pagamento-n8n.env` (fora do git) |
| `teste-config.js` · `servidor-teste.js` | servidor **de teste** em `localhost:8778`: o painel + o webhook imitado com os mesmos nós Code; a "tabela" em `teste-dados.json` (fora do git) |

```
node status-manual/monta_wf.js && node _prepara-n8n.js && node prova-local.js
node monta_local.js teste          # saida-teste-status.html (dado real, apontando para o servidor de teste)
# preview "teste-status-pagamento" no .claude/launch.json sobe o servidor-teste.js
```

## Provas (16/12)

- `prova-local.js`: **118 provas** (88 de antes + 30 do status manual: regra por cima do banco, contas, placa
  repetida, placa sem venda, idempotência, volta ao banco, cancelada, marcadores, nós do webhook, `.wf.ts` sem chave,
  `n8n/` = fonte). `n8n/montar-painel.js` com 52 KB (teto 56).
- `status-manual.wf.ts` validado pelo n8n (`validate_workflow`: válido, 9 nós). **Nada criado no n8n.**
- No navegador, com o dado real de 16/12 e o servidor de teste: lançar Pago na RRZ-7B95 (aguardando no banco) →
  célula "Pago · manual · banco: Aguardando pagamento", Vendas pagas 2.352 → 2.353; recarregar a página relê o GET e
  mantém; chave errada → "Chave de edição errada", nada gravado; placa sem venda → recusada no painel; Voltar ao
  banco → 2.352 de novo.

## No n8n (16/12, ok do Thomas: "Pode criar")

| | |
|---|---|
| Data Table | **Status Pagamento Manual** `WpYmLg5WycbXx6Nk` (projeto Cars2You), colunas texto `placa`, `status`, `obs`, `quem`, `alterado_em` |
| Workflow | **Status de Pagamento Manual (teste)** `FF6gfDzfqaoBBCgk` (projeto Cars2You), 9 nós, **publicado**, versão `b27784b1` |
| Endereço | `https://cars2you.app.n8n.cloud/webhook/status-pagamento` (GET `?k=<leitura>`, POST form-urlencoded) |
| Chaves | `~/.status-pagamento-n8n.env` (`URL=`, `LEITURA=`, `EDICAO=`, `TABELA_ID=`), **fora do repo**. Reenviar: `node status-manual/monta_wf.js --envio`, mandar o `.envio.wf.ts` e apagá-lo |

Provas contra o n8n (16/12, execuções 74889 a 74896): GET e POST com chave errada → 200 `{"message":"Webhook call
received"}` sem execução; GET vazio → `total 0`; POST Pago na RRZ7B95 → gravou; POST de novo (Em confirmação) →
**mesma linha** atualizada (upsert, id 1); placa inválida → 500 "Error in workflow"; Voltar ao banco → linha apagada;
Voltar ao banco de placa sem linha → `ok`. CORS: o n8n devolve `Access-Control-Allow-Origin` com a origem do pedido
(`null` para HTML aberto do disco). Painel local apontando para o n8n (`node monta_local.js real`, rota `/real` do
servidor de teste): leu a RRZ7B95 como "Pago · manual" (Vendas pagas 2.353) e, depois do Voltar ao banco, "Reler do
n8n" voltou a 2.352. **A tabela ficou vazia** depois dos testes.

Cuidado: o curl do Git Bash no Windows manda acento fora do UTF-8 ("Em confirmação" chegou quebrado e foi recusado,
execução 74892). O navegador manda UTF-8; no curl, mandar já codificado (`Em%20confirma%C3%A7%C3%A3o`).

**A gravação pelo formulário no navegador contra o n8n não foi feita por mim** (a chave de edição real não é
digitada por mim em página); o mesmo formulário gravou no servidor de teste e o POST real passou pelo curl.

## Falta (pede ok do Thomas)

1. No workflow do painel `BSoBFxGpwc35YF4N`: nó **Ler Status Manual** (Data Table, get, todas as linhas,
   executeOnce, alwaysOutputData) entre Cruzar Resultados e Peças do Tema, e o Montar Painel com `__STATUS_URL__` e
   `__STATUS_LEITURA__` trocados.

## Teste no SharePoint (17/12)

Pedido do Thomas: ver se o webhook funciona com o HTML aberto pelo SharePoint, e o painel de teste **gerado pelo
n8n**, com um ponto de início que pega o status do n8n atualizado sem consultar o banco.

- 1ª subida: o `saida-real-status.html` do PC, por um workflow temporário (`fAhMUqUKN1H6yn5T`, webhook com token),
  desligado e arquivado logo depois.
- **Cópia de teste do painel no n8n: `FQcqwXuF1fsOA69J`** ("TESTE Painel de Resultados (status manual)", projeto
  Cars2You, **sem publicar**, roda à mão), gerada por [`build_teste.py`](build_teste.py) (esqueleto em
  `teste-sharepoint/esqueleto.wf.ts`; o código de cada nó em `teste-sharepoint/codigo/`, fora do git porque o Montar
  Painel leva a URL e a chave de leitura). Dois pontos de início:
  - **Rodar (banco + status)**: a rodada completa; o **Guardar Dados** grava o `dados` do Cruzar Resultados em
    `Painel de Resultados/_dados/painel-resultados-teste-dados.json`.
  - **Só status (sem banco)**: **Ler Dados Guardados** (esse JSON) → Ler Status Manual → Montar Painel. O Montar
    Painel aceita os dados de um ou de outro (`resumo.origem`) e o rodapé mostra "status manual de HH:MM" quando o
    banco é de outra hora. A agenda desse gatilho (a cada 15 min) só vale se o workflow for publicado.
  - Grava em `Painel de Resultados/painel-resultados-teste-status.html`.
- Conferência do código enviado: `resumo.bytes_sem_dados` (o HTML sem os dados, que não depende do banco) tem que dar
  o mesmo que a cadeia local de `teste-sharepoint/codigo/` — **64.989** em 17/12.
- Rodadas: **74911** (banco + status, 18 s, 6.702 negociações, bytes_sem_dados 64.989, 1 status manual aplicado:
  RHB-7C28 Cancelada, lançado pelo Thomas às 00:29) e **74913** (só status, 7 s, sem banco) ✅.

**Para limpar quando o teste acabar:** apagar do SharePoint o `painel-resultados-teste-status.html` e o
`_dados/painel-resultados-teste-dados.json`, e arquivar o `FQcqwXuF1fsOA69J`.

## Resultado no SharePoint e decisão (17/12)

Com o arquivo aberto pelo SharePoint, **os botões não funcionaram** (teste do Thomas): o SharePoint não roda o
JavaScript do HTML para gravar. Decisão: **não aplicar agora a este painel**. O próximo painel interativo nasce
servido pelo n8n com login por conta e páginas liberadas por conta (opção B), desenho em
[`memory/decisions/2026-12-17-acesso-paginas-n8n.md`](../../../../memory/decisions/2026-12-17-acesso-paginas-n8n.md).
