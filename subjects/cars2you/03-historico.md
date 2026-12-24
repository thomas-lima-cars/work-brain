# Cars2You — Histórico

> Linha do tempo. Base pra detectar contradição entre o que foi dito antes e agora.

## 2026-09-03
- Frente criada no onboarding do work-brain.
- Classificada como frente **quente**.

## 2026-09-03 (tarde)
- Segue **quente**, agora com conteúdo: a frente concentra a camada de automação e
  relatórios que serve todas as outras, além dos whitelabels próprios 4 (Trucks2you) e
  7 (Marketplace Cars2You).
- **Importado o ambiente n8n inteiro** pro brain: 25 workflows inventariados, 6 credenciais,
  9 crons, procedimento de cópia de workflow via MCP. Ver `automations/`.
- Pendente meu: **Pulso de Eventos no Ar** (`20LeyMLjrAKeKVeS`) — encurtar a mensagem e
  pôr bolinha colorida no início. Alinhar com o **Doni**.
- Governança em aberto (ata 02/09): onde hospedar os relatórios (hoje na cloud/máquina do
  Caio), inventário + nomenclatura + status, e medir uso por time — marketing hoje não usa.
- **Débito estrutural:** nenhum dos 9 crons tem alerta de falha, contra o próprio princípio
  "falha silenciosa é proibida".

## 2026-09-09

- **Esquema do banco importado pro brain.** 144 tabelas, 1.474 colunas, 239 FKs, em
  `context/banco-de-dados/`. Fundido de duas fontes (o `.txt` e o diagrama) porque nenhuma
  bastava: 49 colunas de 4 tabelas só existem numa delas, e a coluna "Referenciada por"
  não existe em nenhuma — foi derivada invertendo as FKs. **Consultar antes de escrever SQL.**
- **Documentados os limites do MCP `run_query`** (`automations/n8n-sdk/README.md`), que
  eram conhecimento tribal: sem window function, resposta cortada em **50 linhas**, deadline
  de 60s. Explica o `RX_PAGE = 50` que existia sem justificativa no código antigo.
- **Dois relatórios novos**, ambos no padrão de duas fases (conta primeiro, pagina o exato):
  - `lojas-ofertas` (`LZL3mxfbMIz4avyx`) — perfil de compra das 1.300 lojas em 6 meses.
  - `rel-veiculos` (`8fiTFsjWG9RQinz8`) — aderência veículo × loja para eventos fechando
    nas próximas 48h. Execução 49846: 366 veículos, 613 lojas, 60.295 pares, 8,4 min.
- **Domínio de `advertisement_negotiations.status` decodificado** por medição, não por
  suposição: `1` = em aberto, `2/3/7` = vendido. Sem esse filtro a contagem de disponíveis
  inflava ~5%. Ver `context/banco-de-dados/dominios.md`.
- **Duas armadilhas de dados achadas de quebra**, na mesma página: o catálogo `models` tem
  nomes duplicados em duas faixas de id (Amarok, Fiorino, Strada), e somar por whitelabel
  infla 1,17× porque `event_whitelabels` é 1:N.
- Aberto: 4 lojas com cara de conta interna (Porto Seguro, Itaú Unibanco, dois "Teste
  Cars2you") aparecem no ranking de compra com perfil real. Esperando o Thomas confirmar.

## 2026-09-10 (madrugada)

- **A base do `rel-veiculos` mudou de regra**, a pedido do Thomas: uma linha por
  **veículo**, com o status da **última negociação** dele — não uma linha por negociação.
  Os feirões LM são diários e reciclam estoque, então contar por negociação duplicava
  carro. A ordem importa: acha a última negociação primeiro, olha o status **depois**.
- **Correspondência mínima de 50%.** Par abaixo disso deixa de existir no relatório.
  Tira 77% dos pares e derruba o arquivo de 4,5 MB para 1,4 MB.
- **Duas armadilhas do banco documentadas** em `context/banco-de-dados/dominios.md`:
  o relógio responde em **UTC** enquanto as datas dos eventos estão em **hora de
  Brasília** (às 21h daqui o banco já virou o dia), e evento encerrado fica com
  `events.status = 0` — exigir `status = 1` exclui por construção o que já fechou.
- **Rodado para os nove eventos que encerraram em 09/09:** 735 veículos que sobraram,
  praticamente todos em "Sem Ofertas". É o estoque para reoferta, com o ranking de
  lojas de perfil parecido para cada um.
- **A tela foi refeita**: layout claro em cartões, filtros de whitelabel, UF e evento
  valendo na página inteira (KPIs inclusive), e um **glossário** em tela própria com 17
  verbetes. O que o filtro não alcança está escrito na tela — o perfil da loja vem do
  histórico de 6 meses dela inteira, então o score não muda com o filtro.
- Pendente: `EVENTOS_IDS` segue preenchido no nó (volta para a janela de 48h esvaziando
  a lista), e as 4 contas com cara de interna continuam no ranking sem confirmação.

## 2026-09-10 (tarde/noite)

- **A UF do veículo mudou de fonte: passou a ser a do PÁTIO** (`shop_stocks`), não a do
  endereço da loja vendedora. Medido antes de valer (sonda 50068): cobertura de 100%
  pelos dois caminhos e **68% dos veículos em UF diferente** da UF cadastral de quem
  vende. Como UF é metade da regra de elegibilidade, isso não reordena o ranking — refaz
  quem pode casar com quem. Os veículos passaram de 2 para **25 UFs distintas**.
- **Link do anúncio na base**, no padrão já decidido em 25/08 e conferido contra os
  exemplos do Gui: `cars2you.com.br/anuncio/veiculo/{marca}/{modelo}/{versão}/{uuid}`.
  Regra dura herdada da lista LM: faltando um pedaço, não entrega link.
- **Janela aberta**: piso fixo em 09/09 e teto nenhum, cobrindo "finalizados a partir do
  dia 09 mais os não finalizados". `EVENTOS_IDS` esvaziado.
- **Status da documentação não existe.** O `information_schema` é bloqueado pelo MCP
  (limite novo, medido) — contornado com `SELECT *` numa linha, que revela as colunas
  pelo cabeçalho. `advertisement_negotiations` tem 37 colunas, todas de preço, oferta,
  prazo e disputa. Fechado pelo lado da negociação; se existe, está em outro lugar.
- **As barras invertidas foram eliminadas na raiz.** As 248 sequências de escape de aspa
  do `montar-html.js` foram dobradas em **duas** transcrições seguidas — o JS do cliente
  nem compilava. A correção não foi "ter mais cuidado": foi trocar o material (crase nos
  elementos de array, `·`/`—`/`↗` como caractere). De 320 barras para 4. E nasceu o
  `_confere_transcricao.py`, que compara o nó com o arquivo local byte a byte.
- **Bug pré-existente exposto:** a `leitura()` da fase 2 tinha `return` dentro do laço e
  lia só a página 0. Com nove eventos os 71 pares de whitelabel cabiam em 50 linhas;
  com 47 eventos sumiam 21 pares, em silêncio.
- Run **50106**: 50 eventos, 1.123 veículos, 728 lojas, 33.718 correspondências.

## 2026-09-11

- **Base restrita a seis whitelabels**, por pedido e com ids confirmados pelo Thomas:
  4 (Trucks2you), 7 (Marketplace), 43 (C6 Auto), 48 (Colaboradores C6), 62 (Lance Fácil
  BTB), 65 (BTB Associados). O filtro vale em quatro lugares; faltar um não dá erro, dá
  base errada. Como id trocado roda liso e só devolve base menor, a fase 1 pergunta ao
  banco o nome de cada id e o relatório confere contra o esperado.
- **Identidade visual**: cabeçalho em #1523A0 com a logo, o tom nos detalhes, título
  centralizado. A logo entra como PNG de duas cores de 570 bytes (o .jpg original viraria
  8.300 caracteres de base64 transcritos à mão) — o fundo dela é #1523A0 medido pixel a
  pixel, então encaixa sem emenda.
- **Acentuação e maiúsculas** em todo o texto visível, KPI de correspondências removido,
  "Quem pode casar com quem" virou **Regras de elegibilidade**.
- **"Sem correspondência" deixou de ser um balde só.** São três causas com decisões
  opostas: canal sem loja compradora (impossível por construção), sem loja na UF, e
  cortado pelo mínimo de 50% — só o último responde ao limiar. No run 50106 eram ~108 /
  ~52 / ~99; com o recorte de canal, o primeiro grupo zerou.
- **Dois truncamentos silenciosos achados e corrigidos**, ambos consequência do recorte
  de canal: as quatro consultas de perfil varriam o universo inteiro com paginação do
  universo filtrado (1.300 = 26 × 50, três lojas sem perfil), e as duas de moda passaram
  a ter folga com conferência de cobertura por loja distinta.
- Pendências que seguem: distribuição do HTML (foi a ~4 MB), as 4 contas com cara de
  interna, e o corte de 50% — 133 veículos mudariam se ele baixasse.

## 2026-09-14/15 — Estudo de precificação: o que move o deságio

Nasceu de um pedido de `SELECT` em `vehicles` e virou um estudo com 13 sondas
(execuções 51069 a 51368) e quatro páginas em
`automations/n8n-sdk/precificacao/`. Deságio = 1 − venda/FIPE.

**O recorte mudou duas vezes**, e cada mudança destravou medida:
- de **código FIPE** para **modelo** (marca + nome normalizados, porque `models`
  reparte o mesmo modelo em ≥50 nomes com ids diferentes);
- e depois para os **20 modelos mais vendidos, sem motos e pesados** — 4.582
  vendas, 50,4% da base elegível.

Com código FIPE, idade rendia 2,6 p.p. de amplitude porque o ano quase não varia
dentro do grupo. Por modelo, virou **9,2 p.p.**, e quilometragem foi de 7,4 para
**15,0 p.p.**, monótona de ponta a ponta.

🔴 **O maior efeito do estudo inteiro está num campo de texto.** `REPASSE`
(1.045 vendas, 35,7% de deságio) contra `TRADICIONAL` (1.123, 28,7%) — **7,0
p.p., t = 40,7**, maior que quilometragem, cluster ou comprador. Não descreve o
veículo: **classifica a operação**. É uma coluna vivendo dentro do `TEXT` de
`vehicles.description`, digitado à mão. Enquanto estiver ali, fica invisível
para qualquer relatório que não tokenize o campo.

🔴 **O status da documentação também está lá dentro** — `Documento Pronto` contra
`DOCUMENTO EM REGULARIZAÇÃO`, 4,3 p.p. Em 13/09 a resposta tinha sido "esse
campo não existe no banco"; existia, em texto.

**Ranking das colunas** (R² controlado por modelo): comprador 41,6% · km 18,1% ·
cluster 18,1% · versão 13,1% · código FIPE 12,5% · pátio 9,7%. Atributo de
catálogo — marca, categoria, carroceria — colapsa para ~zero sob controle.

**Definições que precisaram ser decididas, não supostas:** venda é a **última**
linha válida de `advertisement_negotiations` em status 2/3/7 (correção do
Thomas; a definição anterior inflava 2,6%); valor é `offers.price` via
`offer_actual_id`; "última" sai por `MAX(an.id)` e não por data, porque
`finish_date_offer` tem registro em 1969 e em 2030.

**Qualidade de dado:** o código **Agile 004362-1** tem 39 de 44 vendas com `km
NULL`, `ano_modelo 2010` e **VMV igual ao preço de venda** — até R$ 503 mil para
FIPE de R$ 28 mil. Não são lances fora da curva; são registros de outra natureza
dentro da base de vendas. E o **VMV foi reabilitado**: 91% são plausíveis, com
moda em 0,5–0,8× a FIPE, o que **sustenta a regra "VMV = FIPE × 0,75"** da doc
do C6, nunca antes conferida — o problema é uma cauda de 7,6% acima de 3×.
Confirmado também que **34% das vendas fecham abaixo do VMV**.

Pendências: levar REPASSE/TRADICIONAL a quem decide o modelo de dados; confirmar
`motor nao funciona` (t = 4,1, abaixo do corte de Bonferroni); entender por que
`ipva pago` aparece com **mais** deságio; e um modelo multivariado, já que km,
idade e versão andam juntas.

## 2026-09-17 — o estudo rodado numa segunda base, e um defeito no schema

O estudo de precificação foi replicado na base da **Dealers** (`wl_dlc_prd`),
com as mesmas definições, sobre 4.771 vendas. Serviu de teste de validade
externa — e o resultado tem consequência direta para o que foi entregue aqui.

🔴 **`REPASSE`/`TRADICIONAL` não existe na Dealers.** Zero ocorrências. O maior
efeito do estudo da Cars2You (7,0 p.p., t = 40,7) é **específico desta
operação**, não propriedade da plataforma. Isso não invalida o achado — reforça
que é uma classificação comercial da Cars2You vivendo num `TEXT`, e que a
decisão de virar coluna é daqui, não do produto.

✅ **O status da documentação replica:** 3,0 p.p. lá contra 4,3 p.p. aqui.
É o único achado de texto que sobrevive à troca de base.

**O que a comparação expôs no método:** os dois analisadores do estudo usam
controles diferentes — `no-analisar.js` (que gerou o ranking publicado)
controla por `grupo`, e `analisa-drivers.js` controla por `codigo_fipe`.
Comparar um com o número publicado do outro faz a diferença de controle
aparecer como achado. Os dois lados foram recalculados com o mesmo script.

**Defeito corrigido no `context/banco-de-dados/`:** o `schema.md` tinha 4 nomes
de tabela truncados desde a importação de 09/09 (`oauth_access_toke` e outros
três). O banco vivo da Dealers, que roda a mesma plataforma, permitiu confirmar
e corrigir. As 1.474 colunas foram auditadas: nenhuma truncada.

Pendência nova: **incluir `laudo` na sonda 10** — a coluna rendeu 11,3% de R²
controlado na Dealers e não tem contraparte aqui porque não é extraída.

## 2026-09-18 — conexão direta ao banco, e o schema que estava incompleto

A Cars2You ganhou **acesso direto ao banco** (`bi_read_cars2you`, somente
leitura), pelo mesmo caminho aberto para a Dealers em 17/09. Módulo multi-base
em `automations/bancos/`. Não substitui o MCP — aquele segue sendo o caminho do
que roda em produção no n8n; este é para análise, sem teto de 50 linhas, sem
paginação e com `information_schema`.

🔴 **O que isso revelou primeiro: `context/banco-de-dados/schema.md` documenta
149 tabelas e o banco tem 193.** Faltam 44, desde a importação de 09/09 —
WhatsApp nativo, automação de loja, `vozis_*`, `communication_*`,
`pickup_authorizations`, `advertisement_request_status_logs`. Lista em
[`tabelas-nao-documentadas.md`](../../context/banco-de-dados/tabelas-nao-documentadas.md).
Não é erro do cruzamento: as fontes exportadas à mão já vieram incompletas.
**O caminho agora é gerar o schema do banco, não importar.**

✅ **A ressalva 2 de 09/09 fechou.** As colunas que o diagrama colapsou em
"N more..." foram lidas direto: são **79** em 4 tabelas, não 49 —
[`colunas-ocultas.md`](../../context/banco-de-dados/colunas-ocultas.md).

✅ **Correção do que eu afirmei em 17/09.** Escrevi que a Dealers era um
superconjunto com versão mais nova. **Não é.** Os dois bancos têm 193 tabelas,
192 em comum, e das 192 só `notifications` difere em coluna (2 a mais na
Cars2You). 2.075 colunas contra 2.074.

**Entrega:** `painel-precificacao.html` — as duas análises num arquivo, com
seletor de base, sobre **9.367 vendas** (Cars2You 4.596 + Dealers 4.771),
deságio médio 30,4%. A extração da Cars2You foi refeita com `v.description` e o
laudo, que a sonda 10 não trazia.

Pendência nova: **o modelo multivariado só pode usar o que se sabe ANTES da
venda.** O fator isolado mais forte medido é quem compra — e isso só se conhece
depois. Um modelo que use o comprador acerta no histórico e é inútil para
precificar.

## 2026-09-18 (noite)
- **O Radar de Estoque mudou de pergunta.** A janela de eventos deixou de olhar para trás
  ("tudo que encerrou desde 09/09, mais o que não encerrou" — o assunto era a **sobra**) e
  passou a olhar para a frente: **os eventos que encerram nos próximos 7 dias**, com piso
  à meia-noite de hoje e teto às 23:59:59 do sétimo dia. **Não é a mesma base menor: é
  outra pergunta** — comparar contagem com run anterior a 18/09 não faz sentido.
  Medido antes de executar, sobre o run 50406: saem 726 dos 1.221 veículos, 723 deles sobra.
- **A correspondência mínima foi desligada** (`CORRESP_MIN` de 50 para 0). Efeito pequeno e
  medido: o mínimo zerava só 10 veículos de 1.221. **Quem corta é o `TETO_LOJAS = 30`** —
  986.559 pares ficaram fora dele na execução 52212. O piso passou a ser do usuário, na
  barra deslizante do extrato.
- **Sem filtro de `e.status`**, decidido junto: ele não remove nada que a janela já não
  remova, e o status **atrasa** — nove eventos do 50406 seguiam com `status = 1` horas
  depois de encerrados. Confiar nele seria perder evento em silêncio.
- **Workflow `8fiTFsjWG9RQinz8` renomeado para "Radar de Estoque"** na interface do n8n.
  O id não muda ao renomear. A pasta do repo segue `automations/n8n-sdk/rel-veiculos/`.
- **Execução 52212** ✅ 11min39s — 25 eventos, 1.096 veículos, 32.880 pares, 4,89 MB.
  Seis dos 25 eventos já tinham encerrado no próprio dia e continuaram na base graças ao
  piso à meia-noite: é a decisão se pagando no primeiro run.
- 🔴 **Bloqueio aberto:** a execução publicou na pasta **antiga**
  (`Relatórios Aderência Veículos`) porque o nó `Virar Arquivo` não foi transcrito — a
  lista de nós que passei estava errada. A pasta `Radar de Estoque` ainda não existe.
  Thomas corrige na **segunda, 21/09**.
- Defeito corrigido de passagem: `q_eventos` truncava em 50 linhas sem avisar, e um evento
  com veículo no relatório não aparecia no filtro da página.

## 2026-09-23
- **Radar de Estoque ganhou o farol de oferta** (sem oferta / VMV não atingido / VMV
  atingido) e o filtro por ele. A tabela de veículos ficou mais enxuta e a barra de score
  passou a ter uma cor por valor.
- **Uma fusão de consultas derrubou um run publicado.** Juntar `q_modelo` e `q_categoria`
  estourou o prazo do MCP nas 27 páginas (run 53385), e o relatório saiu sem esses dois
  componentes do score. Revertida no mesmo dia. A outra fusão (contato e cluster dentro de
  `q_lojas`) ficou.
- **Trava de grupo de cliente no cruzamento:** além do whitelabel, a loja precisa estar num
  grupo ativo que o evento alveja (`event_client_groups`, grupo herdado dos usuários).
  **Run 53433** ✅ 16min15s: 1.032 veículos, 31 eventos, **31.275 pares cortados pela
  trava**, modelo e categoria de volta em 1.316 lojas. Números em
  `context/banco-de-dados/projetos/radar-de-estoque/indicadores.md`.
- Direção do Thomas para o banco do Radar: consultas diretas, processamento no n8n.

## 2026-10-14
- **Modelo preditivo de preço** (`automations/precificacao/preditivo/`): prevê venda/FIPE só com o
  que se sabe antes do leilão. VMV e valor da venda ficam fora, de propósito: o modelo existe para
  ser confrontado com eles. Treino só em vendas disputadas. Números em
  `context/banco-de-dados/projetos/precificacao/indicadores.md`.
- **Laudos cautelares** lidos em PDF e analisados item a item. Viraram duas abas do painel do estudo.
- **Painel de Precificação** no n8n (`gzc0zOKMF4vCbXGH`, projeto Cars2You): não vendidos dos
  últimos 30 dias, preço do modelo × VMV do cliente. Execução 61975 ✅. Fuso em Brasília,
  **agendamento ainda desligado**.
- VMV de R$ 100.000 identificado como valor provisório de cadastro (`plataforma/dominios.md`).

## 2026-10-22
- **Radar de Estoque:** botão Exportar analítico nas tabelas de veículos e lojas; publicação por
  score (≥ 70, mínimo 30, teto 150) no lugar do teto fixo de 30; filtro de veículo chega à tabela
  de lojas e ao KPI Lojas elegíveis. Transcrito ao n8n e conferido (commit `84545af`); run pendente.
  Detalhes em `automations/n8n-sdk/rel-veiculos/README.md`.

## 2026-10-28
- **Painel de Eventos Cars2You** (pedido do Thomas): eventos dos 6 canais já abertos com fim nos
  últimos 30 dias — cartões dos eventos ativos no dia por status (removidos = inativos não
  vendidos), veículos ativos por dia com os novos e o % com acesso/oferta/venda, lojistas por dia,
  tabela de veículos, filtros de whitelabel, comitente, evento, responsável (carteira comercial) e
  data. Pasta `automations/n8n-sdk/painel-eventos-cars2you/`. Local: HTML, 46 provas, conferido
  contra o banco (dias fechados exatos). **Workflow não criado** — Thomas vai revisar a tela e as
  escolhas antes. Números em `context/banco-de-dados/projetos/painel-eventos-cars2you/indicadores.md`.
- Medido: a LM recria o anúncio a cada feirão; `vehicles.created_at` é o dia da 1ª negociação, não
  da estreia; oferta vencedora sem loja existe no Marketplace (`plataforma/dominios.md`).

## 2026-10-29/30
- **Projeção de vendas 2027** (pedido do Tuunelis em reunião, ata
  `memory/inputs/meetings/2026-10-29-projecao-2027.md`): os 9 fechamentos de 2026 (jan–set, aba
  geral + caixa) consolidados e a projeção 2027 em Excel por fórmulas — mesmo mês de 2026 ×
  premissas por comitente (% e # de publicados, êxito, receita por venda). Pasta
  `automations/projecao-vendas-2027/`; regras em `memory/decisions/2026-10-29-regras-projecao-2027.md`.
  Validada; falta mandar ao Tuunelis.

## 2026-11-03
- **Painel de Eventos Cars2You — rodada de layout com o Thomas.** Coleta nova de 03/11 18:13
  (conferida contra o banco). Entraram: cartões por comitente que filtram (3 por linha; rosca do
  indicador + área dos últimos 7 dias à esquerda, 60%; status à direita; "x de y · Δ p.p." numa
  linha; luz e cor dos gráficos verde/vermelha pela diferença contra o dia anterior), lista por
  evento retrátil abaixo deles (abre ao escolher comitente; termômetro de largura fixa com a mesma
  luz), indicador e Todos/Novos no topo. Lojistas por dia sem o Logaram, com rótulo em pílula
  transparente. Sem rosa/vinho; fontes mais claras no escuro. Modo lista dos comitentes feito e
  descartado. 57 provas. **Workflow ainda não criado.**

## 2026-11-06
- **Painel de Eventos Cars2You no ar.** Status do cartão em funil, gráfico acumulado no evento,
  aba Mensal (12 meses), **metas** de % com oferta e % vendidos por comitente e categoria (planilha
  `Comitente - Metas/metas-painel-eventos.xlsx` no site N8N, gerada por `gera_metas.py`), filtro
  de categoria e cores pela meta. Workflow **`cRChMwAnLYGRMesM`** (projeto Cars2You): run 68395
  publicou `Painel de Eventos Cars2You/painel-eventos-cars2you.html`; **ativo de hora em hora,
  9h às 18h**, histórico só de erro. Detalhes no README da pasta e em
  `memory/sessions/2026-11-06.md`.

## 2026-11-16
- **Painel de Eventos Cars2You:** respiro de 16 px entre os visuais nas abas Diário e Mensal (antes colados). Versão `a3751072` publicada.

## 2026-11-17
- **Painel de Eventos Cars2You, aba Mensal:** os status voltaram a ser os do sistema, incluindo Em análise —
  Ativos, Em análise, Vendidos, Não vendidos e Removidos, somando os veículos do mês, com o Com oferta ao lado
  (pedido do Thomas). O VMV atingido saiu do Mensal; o Diário segue no funil de 06/11.
- **Metas:** a planilha passou a ter uma aba por mês (`2026-11`), com a meta mensal e a diária juntas, só
  Leves e Pesados; o painel usa a aba do mês de referência (no Diário, a do mês de cada dia) e, sem aba,
  a anterior. Planilha subida pelo Thomas; versão `f5f2c1c8` publicada; run manual 69721 ✅. Detalhes no
  README da pasta e em `memory/sessions/2026-11-17.md`.

## 2026-11-18
- **Painel de Eventos Cars2You, aba Mensal** (pedidos do Thomas): o cartão Com oferta saiu (o indicador segue
  no gráfico e nos comitentes) e o Mensal passou a contar **só evento fechado** — `status = 0` e o fim já passado.
  Versão `27691b29`; run manual 69842 ✅ (nov/26: 1.712 ativos → 6). Depois, o **valor das vendas** saiu do pé
  do Vendidos para um cartão próprio, **Valor vendido**, com a variação em % e a diferença contra o mês anterior:
  versão `01e3c4e9` publicada. O Diário não mudou. Números em
  `context/banco-de-dados/projetos/painel-eventos-cars2you/indicadores.md`; detalhes no README da pasta e em
  `memory/sessions/2026-11-18.md`.
- **Estudo de Republicações Dealers** (pedido do Thomas, frente nova): o mesmo carro publicado na Cars2You e
  na Dealers em 2026, casado por chassi (ou placa) embaralhado no SQL. 1.401 carros; a maioria foi da Cars2You
  para a Dealers e vendeu lá. HTML estático em `automations/estudo-republicacoes-dealers/` com filtros de
  categoria, ordem, comitente e período; sem as tabelas lado a lado e de status final, tabela de veículos
  enxuta (pedido da noite). Números em `context/banco-de-dados/projetos/republicacoes-dealers/indicadores.md`.

## 2026-11-19
- **Estudo de Republicações Dealers:** a tabela de veículos centraliza o conteúdo e quebra linha no comitente
  e no modelo (o texto aparece inteiro); as tabelas Por ordem e Por comitente quebram o título da coluna quando
  a tela não comporta (pedidos do Thomas). HTML regerado, não reenviado a ninguém.
- **Painel de Eventos Cars2You, Mensal por evento** (pedido do Thomas): tabela de eventos do mês com **meta
  ajustada** ("quanto falta": o que os ativos precisam fazer para o mês fechar na meta, compensando os
  finalizados); **eventos ativos de volta**, com o filtro Total · Ativos · Finalizados; filtros de evento e de
  datas de início e fim; gráficos de veículos e lojistas também nos **dias do mês** de referência. Planilha de
  metas **só mensal e por whitelabel** (a diária saiu; o Diário usa a mensal). Consultas por evento (`mes_ev`,
  `mes_dia`, `mes_lojd`), 111 no total, HTML de 5,4 MB, 112 provas, conferência contra o banco ok. **Pronto no
  local e não enviado ao n8n**: em 23/11 o Thomas viu a tela e pediu para guardar e voltar depois. Detalhes no
  README da pasta (seção de 19/11); números em `context/banco-de-dados/projetos/painel-eventos-cars2you/indicadores.md`.

## 2026-11-23 (tarde e noite)

- **Estudo de Republicações Dealers**, rodada de pedidos do Thomas: tabela de veículos virou resumo (Placa,
  Comitente, Modelo, Passagens, Ano, Cat., 1ª publicação, Interv., Status, Vendido, Devolvido, Erro op.) com
  **filtro em cada cabeçalho**; a dica (Modelo ou Passagens) é uma tabela com uma linha por passagem e os dias
  publicados em cada banco; flags **Devolvido** (voltou à 1ª base) e **Erro operacional** (ativo nas duas ao
  mesmo tempo, ou republicado com a outra base vendida ou em análise); publicações agendadas fora; tabela Por
  ordem no formato da Por comitente; cartão de **Tempo de venda** e **boxplot** na dica dos cartões de prazo
  (medianas); **Venda ÷ FIPE em média**. Placa no HTML: exceção declarada no `qualidade.md`.
- **Atualização semanal do estudo**: o Thomas pediu n8n, segunda 0h, saída numa pasta de estudos no
  SharePoint. O n8n Cloud **não alcança a Dealers** (fora da VPC; o MCP só tem a Cars2You), então o estudo
  **roda no PC do Thomas** (tarefa do Windows, segunda 0h, espera a VPN por até 12 h) e entrega pelo webhook
  **Receber Estudos** (`bbbITLpsU9wc9rAR`, projeto Cars2You, publicado com ok), que grava em
  `Documentos Compartilhados/Estudos/` (site N8N). Primeiro envio em 23/11 ✅; a primeira rodada pela tarefa
  é 30/11. Sem alerta de falha. Números em `context/banco-de-dados/projetos/republicacoes-dealers/indicadores.md`.


### 2026-11-24 — Painel de Eventos Cars2You: Mensal por evento no ar
- Retomado o Mensal por evento (guardado em 23/11) e publicado na versão **`279a3a1f`** do wf `cRChMwAnLYGRMesM`,
  com o pedido de hoje: **Diário escondido**, **Eventos: Ativos · Finalizados · Todos** no topo (nasce em Ativos),
  **meta do evento** (o % que os ativos precisam para o mês fechar na meta, descontando os finalizados; substituiu a
  meta ajustada por evento da manhã), **tabela de veículos do Mensal com Exportar CSV**, coluna Fim e ordenação.
- O Thomas confirmou as quatro escolhas "(minha)" de 19/11 e subiu a planilha de metas nova (só mensal, por
  whitelabel) em `Comitente - Metas/`. Rodada 70725 ✅ (números no `indicadores.md` do projeto). Voltar atrás: `01e3c4e9`.

### 2026-11-25 — Radar com a categoria como porta; Painel de Eventos Cars2You sem removidos no Mensal
- **Radar de Estoque:** categoria 0 zera a aderência e o score do par (pedido do Thomas); a categoria 22 "Não
  informada" segue zerando (decisão dele). Run manual 70911 ✅ com os 4 nós conferidos byte a byte. O run mostrou a base
  dobrada (2.322 veículos, HTML de 11,9 MB, 27 pares ≥ 70 cortados pelo teto). Números no `indicadores.md` do Radar.
- **Painel de Eventos Cars2You:** a negociação removida (8, 10) saiu de todas as contas do Mensal; saíram o cartão
  Removidos e as linhas Com oferta e Removidos dos cartões por comitente; metas mantidas como estavam (decisão dele).
  Versão **`7274585b`** publicada, rodada 71033 ✅. Voltar atrás: `279a3a1f`.

### 2026-11-26/27 — Painel de Eventos Cars2You: tabela nos 12 meses, venda só no mês do fim, validação
- **Tabela de veículos do Mensal nos 12 meses** (pedido do Thomas; uma linha por veículo e evento, escolha dele).
  Versão **`ea0d18dd`**, rodada 71310 ✅.
- **Validação do Mensal contra os fechamentos de 2026** (jan–set, por mês × comitente): planilha sem venda direta e
  lista (LM e Creditas), painel, banco com as regras do painel e banco cru. As regras em SQL dão o painel nas 135
  linhas. Creditas explicada pela venda direta; LM em parte (venda direta, lista e o evento "Lista LM 13/03").
- Achado na validação: a venda em evento que atravessa a virada contava nos dois meses. Thomas: "Sim, corrigir" →
  **a venda conta só no mês em que o evento termina**, versão **`a5f6f596`**, rodada 71403 ✅. Voltar atrás: `ea0d18dd`.
- Números no `indicadores.md` do projeto.

### 2026-11-30 — Validação enxuta
- xlsx da validação só com planilha, banco cru e banco com filtros, mais a aba Filtros (pedido do Thomas). Outubro
  preparado nas consultas; falta o fechamento de outubro.

### 2026-11-30 — Painel sem testes, só meta de vendas (versão `a0888812`)
- Testes fora de todas as consultas (loja e evento com "teste"; evento de treinamento e demonstração também).
- Veículos que faltam para a meta: ▼ -x / ▲ +y nos cartões por comitente e coluna Faltam na tabela de eventos.
- Só a meta de vendas; painel abre em Vendidos e em Todos; sem o mês anterior nos cartões.
- Quarto nó Peças do Texto (teto de 56 KB). Publicada `a0888812`, rodada 71843 ✅. Voltar atrás: `a5f6f596`.

### 2026-12-01 — Aba Clientes, consultores e ranking (versão `d29e48f2`)
- Pedido do Thomas: aba Clientes com novos cadastros e reativações, visuais do Mega Evento Fenauto IGA e da Análise de
  Base; mockup aprovado; no ar na `270e74d3` (run 72053) e, com o clique no dia filtrando as horas, na `d08d5d8c` (run 72068).
- Metas de dezembro: aba `2026-12` copiada de novembro, subida no SharePoint pelo Thomas.
- À noite: lojistas por consultor da carteira comercial, rosca da carteira com acesso, filtro Consultor, ranking de
  lojistas ordenável, sem texto explicativo fora do glossário, tabela de eventos nasce fechada.
- A `8ad1b148` caiu por tempo no MCP (run 72165) com a lista de CNPJ nas 12 partes do `cli_lojas`; a lista foi para a
  consulta `cli_carteira`, publicada a `d29e48f2`, run 72175 ✅. Voltar atrás: `d08d5d8c`.

## 2026-12-09
- **Acompanhamento Financeiro (Omie) assumido** do Everton (passado em 07/12): `automations/omie-acompanhamento-financeiro/`. Roda no PC do Thomas, manual, toda manhã de dia útil (raspagem do Contas a Receber → comitente pelo banco → HTML no SharePoint, pasta "Acompanhamento financeiro" do site N8N). 1ª atualização nossa publicada em 09/12 16:04. Regras de negócio mudam só com ok do Everton ou do Caio Ledesma.

## 2026-12-11
- **Omie passa a ler a Carteira Comercial do n8n:** o consultor vem do `carteira-comercial.json` (antes, a planilha de setembro; ela ficou de reserva). O workflow `ksZI8cqSbexqLOre` ganhou o nó Publicar Omie, que copia o JSON em `Acompanhamento financeiro/_dados` (versão `65652ec0`, run 73862 ✅). Consultor resolvido em 134 de 140 títulos (eram 75). Radar e Painel de Eventos Cars2You já liam o JSON.

## 2026-12-17
- **Carteira de Clientes no n8n (opção B aplicada pela 1ª vez):** página `https://cars2you.app.n8n.cloud/webhook/paineis/carteira` com login por conta (Data Table Acesso Paineis: 7 consultores, Donizeti e admin, senha provisória), as 2.307 lojas copiadas da planilha para a Data Table Carteira Clientes, 13 campos de contato editáveis, troca de consultor só pelo Donizeti, conflito de versão e histórico. Workflow `WxstHxfcUJzJmp3Y` publicado. A Carteira Comercial ainda lê a planilha até o comercial confirmar que parou de editá-la (D1). Pasta `automations/n8n-sdk/carteira-clientes/`.


## 2026-12-18
- **Campanha de Audiência, CSV no formato de importação** (pedido do Thomas): `Nome,E-mail,Telefone,Empresa,Cidade,Estado,Acessos,Ofertas,Compras,Tags`, vírgula, uma tag por lojista (`score_comprador` → `score_oferta_sem_compra` → `score_so_acessa` → `score_inativo`). Inativo = sem acesso nos últimos 6 meses, só entre os lojistas da tabela (a base inativa de fora da campanha não entra, Thomas). Publicado sem BOM (`fb1d7284`, run 75309); os acentos abriram trocados e o BOM voltou no mesmo dia (`b91fbe1e`, run 75316).

## 2026-12-23
- **Carteira de Clientes, regras novas** (pedido do Thomas): entra toda loja da Cars2You e da Trucks2you com acesso em 6 meses; sem oferta e sem contato em 6 meses vai ao Marketing; com oferta fica com o consultor que tem ou, sem ele, com o do segmento com menos lojas; temperatura, potencial e prioridade refeitos todo dia. Substitui a regra de 21/12 (volta ao Marketing por falta de acesso). Números em `context/banco-de-dados/projetos/carteira-clientes/indicadores.md`.
- **Página:** histórico da loja, gráficos como filtros cruzados e CSV fora das contas de consultor (versão `e1e3e101`). A planilha antiga segue alimentando Radar, Painel de Eventos e Omie (D1 aberto).
- **Manual de uso em PDF e rascunho do e-mail** aos usuários da carteira prontos (pedido do Thomas); em 24/12, ainda não enviado.

## 2026-12-24
- **Painel de Resultados, pagamento e cancelamento separados** (pedido do Thomas): um botão para cada por venda, Data Table própria para o cancelamento, sete motivos e anexos. Também no dia: gráficos como filtros cruzados e histórico de edições manuais. No ar na versão `b9de68cc`, testado por ele com conta real.

## 2026-12-24 (tarde) — Acompanhamento Financeiro (Omie) automático

- A fonte passou da raspagem para a **API do Omie**, com o mesmo painel, e a atualização foi para o **n8n, todo dia às 7h**
  (`XnmifTKgSSgCplLf`). Contradiz a premissa de 07/12 de que o processo tinha de ser local. O PC ficou de reserva.
  Ver `automations/omie-acompanhamento-financeiro/n8n/README.md`.
