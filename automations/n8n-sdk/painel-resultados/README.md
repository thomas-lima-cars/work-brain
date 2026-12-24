# Painel de Resultados (comitentes)

> Projeto iniciado em 2026-12-14. Pedido original em [`PROMPT-desenvolvimento.md`](PROMPT-desenvolvimento.md)
> (de antes da mudança de 16/12). Números medidos em
> [`context/banco-de-dados/projetos/painel-resultados/indicadores.md`](../../../context/banco-de-dados/projetos/painel-resultados/indicadores.md);
> o que cada coluna do banco significa em `context/banco-de-dados/plataforma/dominios.md` (seções "Onde está a
> aprovação do comitente", "A contraproposta" e "transactions.situation").

## Pagamento e cancelamento separados (24/12): no ar na versão `b9de68cc`

Pedido do Thomas em 24/12. Cada venda tem dois botões na tabela, cada um com a sua janela e a sua Data Table; clicar na linha não abre mais nada.

- **Pagamento** (POST `paineis/resultados-salvar`, Data Table Resultados Status Manual): Pago, Em confirmação ou Aguardando pagamento.
  Cancelada saiu da lista e a coluna `motivo` fica vazia.
- **Cancelamento** (POST `paineis/resultados-cancelar`, Data Table nova **Resultados Cancelamentos**, colunas em `COLS_CANCEL` do `monta_wf.js`,
  todas texto): veículo, anúncio, comitente, comprador, consultor e valor da venda vêm da negociação; data da solicitação, solicitante,
  segmento, taxa, motivo, descrição e anexos se preenchem. Obrigatórios: data (até hoje), solicitante, segmento e motivo; Outros pede a descrição.
- **Motivos:** Falta de pagamento do cliente, Desistência do comprador, Comitente retirou a placa, Veículo com problema não informado, Erro no
  anúncio, Duplicidade, Outros. Os do banco seguem agrupados por palavra; dois mudaram de nome para casar com a lista (Falta de pagamento → Falta de
  pagamento do cliente, Outro → Outros).
- **Efeito:** o cancelamento lançado vence o pagamento lançado e a venda conta como Cancelada só no painel. Desfazer (`ativo` = nao) devolve o que havia.
- **Segmento** sugerido pela categoria do veículo (pesados Trucks2you, leves Cars2You). **Taxa** sugerida = a do comprador
  (`buyer_applicability_price`) ou, sem ela, a do comitente (`seller_applicability_price`); a janela mostra as duas. Conferido no banco em 24/12.
- **Anexos** (PDF, PNG, JPG, GIF, WEBP, EML, MSG; 8 MB por gravação, 10 por negociação; tipo conferido pelo começo do arquivo) em
  `Painel de Resultados/_dados/cancelamentos/<negociação>/` no SharePoint: quem acessa a pasta do site N8N vê os arquivos. O arquivo sobe antes da
  linha. Baixar: POST `paineis/resultados-anexo`, só o que está na linha. Tirar da lista não apaga do SharePoint.
- **Histórico** único, na Resultados Historico, com as edições das duas janelas.

**Provas:** 197 em `prova-local.js` e 61 no Edge (`prova-filtros.py`). O caminho real do n8n (SharePoint, Data Table e tamanho do pedido) só se prova lá.

**Publicado em 24/12** (ok do Thomas: "VPN ligada, publique"): versão `b9de68cc`, 85 nós (29 novos), 23 de 23 nós Code iguais aos do repo;
Data Table Resultados Cancelamentos `zLJ22GJJwEQ44Yb1`. Sem login, as cinco rotas dão 401. **Testado no ar com conta real pelo Thomas em 24/12** ("Testei, funcionou"). Volta atrás: `bdb83ce6` (os cancelamentos lançados somem da tela, mas ficam na Data Table).

## Histórico de edições manuais (24/12), no ar na versão `bdb83ce6`

- Botão **Histórico** na janela da negociação, como na Carteira: cada lançamento, alteração e volta ao banco daquela
  negociação, do mais novo para o mais antigo, com quando, quem, ação, pagamento e motivo (antes → depois) e observação.
- Lê a Data Table **Resultados Historico**, gravada desde 22/12; a gravação não mudou. Endereço novo, POST
  `paineis/resultados-historico` `{neg}` (`montar-historico.js`), com o mesmo login; 1 execução por abertura.
- Toda conta com a página `resultados` vê o histórico, inclusive a que só lê.
- Publicado em 24/12 (ok do Thomas: "Publicar"): 56 nós, 8 novos, os 16 nós Code iguais aos do repo. 155 provas e 35
  checagens no Edge; no ar, sem login, o endereço novo dá 401. Falta ver com conta real. Volta atrás: `6bb6e761`.

## Gráficos como filtros (24/12), no ar desde a versão `6bb6e761`

- **Pedido de 24/12** (Thomas): os gráficos funcionando como filtros e o login igual ao da Carteira. Só mudaram os nós
  Peças do Navegador e Montar Painel; os 7 nós Code desta pasta conferidos por md5 antes de publicar. Volta atrás: `622bddf9`.
- **Gráficos como filtros cruzados**: comitente, etapa do funil, faixa de em aberto, motivo e consultor filtram os
  indicadores, os outros gráficos e a tabela; num pedaço da barra, comitente + situação; na legenda, só a situação.
  O gráfico clicado mantém as outras opções, apagadas. Clicar de novo solta; etiquetas no topo e Limpar filtros.
- **Os seletores da tabela** (aprovação, pagamento, motivo) agora valem para a página inteira. A opção Sem consultor
  passou a filtrar (antes não filtrava).
- **Conta como na Carteira**: filtro Consultor travado nas contas com `consultor` e sem `pode_trocar_consultor`; Exportar
  CSV só nas outras. **A trava é só da página**: o HTML ainda leva todas as linhas a toda conta, como na Carteira.
- **Provas**: 149 (`prova-local.js`) e 29 checagens no Edge (`prova-filtros.py`). No ar, sem login: a tela de login
  responde 200 e abrir, salvar e senha dão 401. Falta: entrar com conta real; tema claro e celular não conferidos.

## Estado (22/12): servido pelo n8n, com login e status manual

- **Pedido de 22/12** (Thomas): o painel com a mesma tabela de usuários da Carteira e as mesmas opções (login,
  trocar de usuário, trocar a senha), o **status de pagamento manual** como no teste e o **status de cancelamento
  manual**, gravados em Data Table do n8n **com a data e o usuário**, num formulário em **janela lateral que abre
  ao clicar na linha da tabela**, como na Carteira. Respostas: cancelamento = Cancelada + motivo (os 7 grupos);
  todas as contas veem; grava quem tem `pode_gravar`; **o HTML do SharePoint para**, só o n8n.
- **No ar desde 22/12** (ok do Thomas: "Pode montar"): workflow **`Om3430SInoPMtDAz`** "Painel de Resultados (página n8n)" (projeto Cars2You), versão `fa885dae` publicada, 46 nós, código dos 14 nós Code conferido por md5. Data Tables **Resultados Status Manual** `phFALmnseIBwQxXg` e **Resultados Historico** `7K3a7RalWfxA2vCP`; página `resultados` liberada nas 8 contas (workflow temporário `S63jWWMJeSc66YmD`, run 75967, arquivado). **Run manual 75968 ✅** (22 s) guardou o JSON; sem login os três endereços dão 401. O `BSoBFxGpwc35YF4N` foi **despublicado** (o HTML do SharePoint parou). Login e Trocar de usuário testados pelo Thomas no Chrome em 22/12: funcionou.
- **Provado no PC**: 136 provas (`prova-local.js`), servidor de teste com o dado real de 16/12
  (`servidor-teste.js`, `teste-resultados` no launch.json, porta 5683), conferido no navegador em 22/12: janela,
  Cancelada + motivo, só o motivo numa cancelada do banco, Voltar ao banco, conta que só lê (403), conta sem a
  página (403), troca de senha. `monta_wf.js` gera o workflow (46 nós, 14 Code).
- **Sem sessão, sem dados (22/12, pedido do Thomas):** Trocar de usuário, Entrar de novo e qualquer 401 (gravar, trocar
  a senha) trocam a tela por um aviso (`sairDaTela`) antes de recarregar, porque no Chrome e no Edge a janela de login
  abre por cima da página antiga. Só o Negado (Página) leva `WWW-Authenticate`; gravar e senha devolvem 401 limpo. A
  Carteira ganhou o mesmo. 138 provas. **No ar na versão `e9d5b7d7`** (22/12, conferida por md5).
- **Tela de login própria, no ar na versão `622bddf9`** (22/12, pedido do Thomas: recarregar deve abrir o login; 48 nós, md5 conferido): o GET
  `paineis/resultados` devolve só a tela de login e a página sai do POST `paineis/resultados-abrir`. Conserta também o
  Salvar e o Trocar a senha, que antes voltavam 401 (motivo em `../portal-paginas/README.md`). 140 provas.
- **Endereço**: `https://cars2you.app.n8n.cloud/webhook/paineis/resultados` (login do navegador, o mesmo da
  Carteira: quem entrou numa entra na outra).

### Como fica

```
De hora em hora 9h-18h / Rodar → Montar Consultas → MCP Consultas → Ler Carteira → Cruzar Resultados
  → Guardar Dados → Subir Dados        (JSON em Painel de Resultados/_dados/painel-resultados-dados.json)
GET  paineis/resultados         Ler Usuarios → Conferir Acesso → Liberado? → Ler Dados Guardados
                                → Ler Status Manual → Peças do Tema → Peças do Navegador → Montar Painel → HTML
POST paineis/resultados-salvar  Ler Usuarios → Conferir Acesso → Liberado? → Ler Linha (pelo neg)
                                → Validar Status → Gravar? → Gravar Status (upsert pelo neg)
                                → Inserir Histórico → { ok, neg, registro }
POST paineis/resultados-senha   a troca de senha da Carteira (portal-paginas/trocar-senha.js)
```

- **Data Table "Resultados Status Manual"** (`phFALmnseIBwQxXg`): `neg`, `placa`, `comitente`, `pagamento`, `motivo`,
  `obs`, `quem`, `usuario`, `alterado_em`. Uma linha por negociação; pagamento e motivo vazios = segue o banco
  (o Voltar ao banco grava assim, sem apagar).
- **Data Table "Resultados Historico"** (`7K3a7RalWfxA2vCP`): `neg`, `placa`, `comitente`, `acao` (lançou, alterou, voltou
  ao banco), `pagamento_antes`, `pagamento`, `motivo_antes`, `motivo`, `obs`, `quem`, `usuario`, `em`. O antes é
  o manual anterior ou `banco: X`.
- **Regras do status manual**: vale por cima do banco **pela negociação** (não mais pela placa), só em venda
  aprovada. Pagamento: Pago, Em confirmação, Aguardando pagamento ou Cancelada (vazio = do banco). Motivo: os 7
  grupos, só com a venda cancelada (à mão ou no banco: corrige o motivo de uma cancelada do banco). Cancelada à
  mão sem motivo = Sem motivo registrado. Dias até pagar e até cancelar contados até o lançamento. Quem e
  quando vêm da conta e do relógio do n8n (Brasília), não do navegador. Observação até 200 caracteres.
- **Execuções**: abrir = 1, salvar = 1, trocar a senha = 1, mais as 10 da rodada de hora em hora.

## Estado anterior (16/12)

- **Desde 16/12 o painel só olha o banco** (Thomas: "refaça o painel de resultados para olhar somente para o
  banco, não vamos precisar das planilhas dos e-mails, inclua análise do status de aprovação, status de
  pagamento e cancelamento"). Saíram o gatilho do Outlook, a leitura dos anexos, o acumulado e a conferência
  resposta × sistema. A versão que lia os e-mails (19 nós, 122 + 28 provas, nunca foi ao n8n) está em
  [`_versao-email-15-12/`](_versao-email-15-12/); a 1ª, só LM, em [`_versao-lm-14-12/`](_versao-lm-14-12/).
- **Pronto só no PC**: 88 provas sintéticas (`prova-local.js`), painel real em `saida-local.html` (fora do git,
  1,9 MB, conferido no navegador em 16/12), cadeia de `n8n/` com o mesmo HTML. `painel-resultados.wf.ts`
  com 10 nós; o esqueleto foi validado pelo n8n (válido, 10 nós).
- **No ar desde 16/12** (ok do Thomas: "Atualizar no n8n", "Rodar à mão", "Ativar a agenda"): `BSoBFxGpwc35YF4N`
  renomeado para "Painel de Resultados", com os 10 nós desta versão (versão `376ae79d`, publicada), **ativo, de hora
  em hora das 9h às 18h**. Os 5 nós Code foram
  conferidos contra `n8n/` (iguais). **Run manual 74615 ✅** (16/12 00:44, 17 s): publicou
  `Painel de Resultados/painel-resultados.html` no site N8N (1,9 MB) com as mesmas 6.771 negociações e a mesma
  classificação da cadeia local, e o mesmo código de navegador.

- **Status de pagamento manual (16/12, teste, só no PC)**: lançar o status pela placa no próprio painel, gravado
  numa Data Table do n8n por um webhook e usado por cima do banco; sem lançamento, vale o banco. Tudo em
  [`status-manual/`](status-manual/README.md). 118 provas. No n8n desde 16/12: Data Table `WpYmLg5WycbXx6Nk` e
  webhook `FF6gfDzfqaoBBCgk` publicado e testado; o painel publicado ainda não usa (falta o nó Ler Status Manual).

## O recorte

As negociações dos **eventos encerrados nos últimos 90 dias** (`JANELA_DIAS`, pelo fim do evento), de **todo
comitente** (a loja que anuncia, `advertisements.shop_id`), sem lojas com "teste" no nome, sem eventos de
teste, treinamento ou demonstração, e sem o balde 266. Quem tem lance vem linha a linha; quem terminou sem
oferta (11) só contado, por evento e comitente (a LM recria o anúncio a cada feirão: 87 mil sem lance em 90
dias). Nomes curtos no painel para LM, C6, VWFS Leves e Pesados, Banco do Brasil, Mercado Pago, Itaú e Banco
Toyota (três lojas num nome); os outros pelo nome da loja.

## As regras (minhas, 16/12; mudar pede ok do Thomas)

**Aprovação do comitente** (pela negociação; `dominios.md`):

| painel | banco |
|---|---|
| Aprovado | venda (2, 3, 7) ou venda cancelada (18), com `seller_at` e sem contraproposta |
| Aprovado na contraproposta | idem, com contraproposta lançada (`offers.counter_proposal`) ou `situation_counterproposal = 4` |
| Aprovação automática | venda sem `seller_at`: a oferta passou do VMV e a negociação não pedia análise do vendedor (o Itaú inteiro, parte do C6) |
| Aguardando o comitente | 13 |
| Contraproposta com o comprador | 9 |
| Recusado pelo comitente | 14 |
| Contra recusada pelo comprador | 15 (inclui a contra que expirou: `situation_counterproposal` ainda 1) |
| Em andamento | 1 ou 8 com oferta vencedora |

Aprovação = as três primeiras sobre os com lance. **Tempo de aprovação** = `seller_at` − fim do evento (as
duas em hora de Brasília), só nas aprovadas com hora. A recusa não tem hora no sistema.

**Pagamento** (das aprovadas; última transação da oferta vencedora): `Cancelada` se negociação 18, transação
3 ou `canceled_at` · `Pago` se 7, transação 2 ou `payment_confirmed_at` · `Em confirmação` se 3 · senão
`Aguardando pagamento`. Dias até pagar = pagamento − aprovação; dias em aberto = agora − aprovação (sem
aprovação, a partir do fim do evento). Faixas de em aberto: até 2, 3 a 5, 6 a 10, 11 a 30, mais de 30 dias.

**Sem baixa de pagamento**: comitente com 20 vendas ou mais encerradas há mais de 15 dias e nenhuma paga.
Hoje só a LM. O painel marca no cartão de pagamento e nas faixas de em aberto, porque ali "em aberto" não é
atraso.

**Cancelamento**: canceladas sobre as aprovadas; "depois de paga" quando havia `payment_confirmed_at`. O
motivo (`transactions.cancellation_reason`, lista do sistema + "Outro: texto") agrupado por palavra, nesta
ordem: Falta de pagamento (pag, prazo, fluxo financeiro, sem recurso, cobrança, boleto, verba) · Pedido do
comercial · Pedido do comitente (vendedor, banco, comitente, nome do comitente) · Desistência do comprador
(declínio, desistiu, não reconhece, não responde, comprou errado) · Veículo ou documentação (laudo,
localização, veículo, avaria, documento, Renajud, sinistro, placa) · Outro · Sem motivo registrado. O texto
original vai na tabela e no CSV (sem o "Outro: ").

**Comprador**: a loja da oferta vencedora; quando é a própria loja vendedora (a contra da LM) ou não tem loja,
a do lance mais recente de outra loja. **Consultor**: `carteira.cnpj`, senão a razão social pela `normNome`
(cópia idêntica da Carteira Comercial, conferida pela prova).

## O painel

Topo: comitente, mês (do fim do evento), evento (depende dos dois), consultor e tema; abre no escuro. Quatro
KPIs (veículos com lance e sem lance, aprovação do comitente com o aguardando e o tempo mediano, vendas pagas
com o em aberto, cancelamento com o valor). Aprovação por comitente (barra 100% nas oito situações, com o
tempo no balão) e o funil Com lance → Aprovados → Não cancelados → Pagos. Pagamento por comitente (barra 100%,
selo "sem baixa") e em aberto há quanto tempo. Motivos do cancelamento (com exemplos do texto no balão) e
vendas por consultor (pagas, em aberto, canceladas). Tabela com busca, filtros de aprovação, pagamento e
motivo, e **Exportar CSV** (BOM e `;`, sem e-mail nem telefone do comprador). Glossário.

## Os arquivos

| arquivo | o que faz |
|---|---|
| `montar-consultas.js` | nó **Montar Consultas**: `eventos` (uma linha por evento e comitente, com o sem lance contado) e `negs_1..12` (as negociações com lance, em 12 partes pelo resto do id): status, contraproposta, `seller_at`, vencedora e comprador, veículo, última transação. Cada uma volta numa linha (`COUNT(*)` + `JSON_ARRAYAGG`) |
| `cruzar-resultados.js` | nó **Cruzar Resultados**: confere cada pacote contra o total e faz a conta das regras acima; uma linha por negociação com lance, mais `sem_baixa` e os avisos |
| `montar-painel.js` | nó **Montar Painel**: o desenho, o status manual por cima do banco (`aplicaManual`), a janela lateral e a senha. No n8n vai em três nós: **Peças do Tema** (16 KB), **Peças do Navegador** (a função `APP`, 31 KB) e o Montar Painel (32 KB) |
| `guardar-dados.js` | nó **Guardar Dados**: o resultado do Cruzar Resultados em JSON, para `Painel de Resultados/_dados/painel-resultados-dados.json` |
| `validar-status.js` | nó **Validar Status**: confere a gravação (conta, listas, motivo só com cancelada, 200 caracteres) e monta a linha, o histórico e a resposta |
| `_prepara-n8n.js` · `_enxuga.js` | gravam em `n8n/` os nós sem comentário e separam as Peças do Tema e do Navegador |
| `monta_wf.js` | gera `painel-resultados.wf.ts` (inteiro, sem o sal) e o `.esqueleto.wf.ts`; `--envio` grava `painel-resultados.envio-ops.json` com o sal (fora do git, apagar depois) |
| `servidor-teste.js` | os três webhooks no PC (contas de teste, senha 1234; Data Tables em `dados/teste-*.json`) |
| `coleta_local.py` | roda o Montar Consultas no banco direto (VPN), com o tempo e o tamanho de cada pacote, e grava `dados-local.json` com a carteira |
| `monta_local.js` | `dados-local.json` → `saida-local.html` (`n8n` como argumento: com os arquivos de `n8n/`) |
| `montar-historico.js` | nó **Montar Histórico**: as edições manuais de uma negociação, da mais nova para a mais antiga |
| `prova-filtros.py` | 35 checagens no Edge, com o histórico de edições: cada gráfico filtra pelo número que mostra, soltar, limpar, conta travada, CSV, F5 volta ao login (porta 5696; uma pasta como argumento guarda as telas) |
| `prova-local.js` | 155 provas com dado sintético (consultas, cada regra, cada motivo, falhas altas, filtros, HTML, status manual, Validar Status, `n8n/` = fonte, workflow gerado, tamanho dos nós) |
| `_aplica-modelo.js` · `_roda_no.js` | tema/logos injetados e o `$()` de mentira |

```
node _aplica-modelo.js     # só quando o tema ou a logo mudar
node _prepara-n8n.js && node monta_wf.js && node prova-local.js
python prova-filtros.py    # os filtros no Edge
node servidor-teste.js --como bianca     # a página no PC: http://localhost:5683/webhook/paineis/resultados
python coleta_local.py && node monta_local.js && node monta_local.js n8n     # dado real, com VPN
```

## O workflow de 16/12 (`BSoBFxGpwc35YF4N`, despublicado em 22/12)

```
De hora em hora 9h-18h / Rodar → Montar Consultas → MCP Consultas (13 consultas) → Ler Carteira (uma vez)
  → Cruzar Resultados → Peças do Tema → Montar Painel → Virar Arquivo → Subir no SharePoint
```

Saída no site N8N: `Painel de Resultados/painel-resultados.html`. Nada de acumulado.

Atualizado em 16/12 por `update_workflow` (estrutura + Montar Consultas, Cruzar Resultados e Virar Arquivo
numa chamada; Montar Painel em outra; Peças do Tema já era igual). Run manual 74615 ✅ conferido contra a cadeia
local (`saida-n8n-74615.html`, fora do git). Publicado e ativo desde 16/12.

## Perguntas abertas

1. **Janela de 90 dias e todos os comitentes** estão bons, ou o painel deve se limitar aos comitentes que
   aprovam (sem Itaú, que é automático)?
2. **Prazo de pagamento**: existe um prazo combinado (as faixas hoje são só tempo)? Com ele, "em aberto" vira
   "atrasado".
3. **LM sem baixa**: a LM recebe fora da plataforma? Se sim, o pagamento dela pode vir de outro lugar.
4. ~~Quem recebe o painel~~: desde 22/12, toda conta da Acesso Paineis (página `resultados`).
