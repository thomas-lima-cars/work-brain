# Painel de Eventos Cars2You

> Os eventos da Cars2You como um todo, nos seis canais principais: o que
> está ativo hoje e em que status, quantos veículos estiveram ativos a cada
> dia (e quantos estrearam), quanto deles teve acesso, oferta e venda, quantos
> lojistas logaram, acessaram, ofertaram e compraram, e a tabela de veículos.

Pedido do Thomas em **28/10/2026**. Nasceu do Painel de Eventos C6: mesmo jeito
de empacotar consulta, mesma gaveta, mesma tabela ordenável. O recorte e a tela
são outros.

**Estado em 2026-11-19:** o **Mensal por evento** (seção de 19/11, abaixo) está pronto **no local**, com 112
provas, e **não foi ao n8n**: espera o ok do Thomas. A versão no ar segue a `01e3c4e9`.

**Estado em 2026-11-17:** versão **`f5f2c1c8`** publicada (Mensal com os status do sistema; metas com uma aba por mês, só Leves e Pesados — ver as seções de 17/11), 13 nós; run manual **69721** ✅ (3 min 49 s). Planilha nova subida pelo Thomas em `Comitente - Metas/`. Antes, a `a3751072` (16/11).

**Estado em 2026-11-06 (noite):** **no ar no n8n** — workflow
**`cRChMwAnLYGRMesM`** no projeto **Cars2You**, raiz, **ativo**: **de hora em
hora, das 9h às 18h, todo dia** (`0 9-18 * * *`, fuso America/Sao_Paulo; pedido
do Thomas em 06/11), e o gatilho manual para rodada avulsa. O histórico do
n8n guarda **só as execuções com erro** (cada run tem ~16 MB, as respostas
das 70 consultas; Thomas, 06/11) — run com sucesso não fica para inspecionar. Run **68395** (06/11 21:43, 2 min 40 s):
sucesso, publicou `Painel de Eventos Cars2You/painel-eventos-cars2you.html`
(2,8 MB) no site N8N, com as metas da planilha (39 no mensal, 32 no diário —
o diário só leva os comitentes da janela de 30 dias). O run 68394 parou no
banco: o MCP recusa `WITH ROLLUP` (corrigido). Status do cartão em funil,
gráfico acumulado no evento, aba Mensal de 12 meses, metas por comitente e
categoria, filtro de categoria. 91 provas.

```
Rodar → Peças do Tema → Peças da Página → Ler Carteira → Ler Metas Mensais → Metas Mensais
      → Ler Metas Diárias → Metas Diárias → Montar Consultas → MCP Consultas → Montar Painel
      → Virar Arquivo → Subir no SharePoint
```

**Como foi ao n8n** (06/11): o workflow inteiro tem 164 KB (~97 mil tokens),
e nenhuma chamada da API o carrega de uma vez sem trocar caractere. Então:
`_divide.js` parte o Montar Painel em três nós; cria-se o **esqueleto**
(`.esqueleto.wf.ts`, 24 KB) com `create_workflow_from_code`; cada nó grande
entra num `update_workflow` (`n8n/_envio/*.json`); e `_confere_n8n.py` confere
o md5 dos 5 nós Code contra `n8n/*.js` (idênticos em 06/11). **Mudou um nó?**
Regerar, mandar só o `_envio` dele por `update_workflow` e conferir o md5.

Publicaria em `Painel de Eventos Cars2You/painel-eventos-cars2you.html` no
site N8N. Gatilho manual (cron só com o ok).

## O pedido, e onde cada parte está

| pedido | na tela |
|---|---|
| Cartões dos eventos ativos no dia, com veículos por status; **em 06/11 os status viraram com oferta, VMV atingido, vendidos e removidos, em funil, e o cartão de sem oferta saiu** | cinco cartões: **Eventos ativos** (veículos e comitentes), **Com oferta** e **VMV atingido** (abertos, em análise, encerrados), **Vendidos** (aguardando pagamento, vendido, valor), **Removidos** (cancelados, suspensos). Vendidos ⊂ VMV atingido ⊂ Com oferta; sem oferta (o resto) não tem cartão |
| **Aba com o painel mensal, 12 meses** (06/11) | abas **Diário · Mensal** no canto direito do cabeçalho (06/11: no lugar do botão de tema, que desceu para o canto direito da barra do indicador, com Indicador e Veículos à esquerda; o ícone de avisos saiu da página, e os avisos seguem só no resumo do run). O Mensal é o espelho do diário em meses: **sete cartões** do mês escolhido (desde 17/11: Eventos, Com oferta e os cinco status do sistema — Ativos, Em análise, Vendidos, Não vendidos, Removidos —, com as partes e o mês anterior no pé), cartões por comitente (rosca do mês, área dos 12 meses, Δ contra o mês anterior, clique filtra), **Veículos ativos por mês** (já em evento antes + novos no mês, linha do indicador) e **Lojistas por mês**. Sem lista de eventos e sem tabela de veículos. Filtros próprios na gaveta: whitelabel, comitente e mês |
| Cartões de infográfico por comitente, com os indicadores do dia, abaixo dos big numbers, servindo de filtro (03/11) | **um cartão por comitente com evento ativo no dia**, **três por linha**, do maior para o menor: nome e eventos em cima; **parte dos gráficos (60% da largura)**: o nome do indicador centralizado em cima, sem rótulo embaixo de cada gráfico; uma **rosca com o % do indicador** no centro e, ao lado, **um gráfico de área dos últimos 7 dias**, um ponto por dia, com a **meta tracejada** como referência (06/11), e centralizados embaixo o "x de y" e a **diferença em p.p. para o dia anterior** (▲ ▼, sem cor desde 06/11); **parte da tabela (40%)**: a tabela de status (veículos, ativos, em análise, vendidos, removidos); no pé, o valor vendido. **A luz do cartão** (o véu do canto, o `--brilho` do tema) fica **verde na meta ou acima e vermelha abaixo** (06/11; antes, pela diferença para ontem), e **a rosca e a área ganham a mesma cor**; sem meta, a luz normal e os gráficos em azul. **Clique filtra** o painel inteiro pelo comitente (o mesmo filtro da gaveta), clique de novo solta; o escolhido fica com contorno e os outros apagados. No telefone viram uma fileira que corre de lado |
| Lista por evento abaixo (03/11) | **Retrátil** (o `<details>` é o cartão, como o glossário): **nasce fechada**, abre ao escolher um comitente e fecha ao soltá-lo, ou abre e fecha no clique do título — quem abriu ou fechou com a mão manda até o comitente mudar de novo. **Eventos ativos hoje**: uma linha por evento ativo no dia — nome, comitente e fim; os mesmos status; termômetro do indicador com o Δ p.p., **coluna de largura fixa** (barra, % e diferença alinhados em toda linha; o "vs ontem" mora só no cabeçalho) e **a mesma luz dos cartões por linha** (verde subiu, vermelha caiu), com **o termômetro na mesma cor**. **Clique filtra pelo evento.** Segue o comitente escolhido (com a LM marcada, só os 14 eventos dela). Evento aberto sem veículo aparece com zeros, para bater com o big number |
| Barras de veículos ativos por dia, separando os novos, com a linha do % com acesso, oferta e venda | **Veículos ativos por dia**: barra empilhada (já em evento + novos do dia), linha do indicador com eixo próprio à direita |
| Botões do KPI à esquerda, novos/todos à direita; depois, **filtros de indicador no topo** (03/11) | `Com acesso · Com oferta · Vendidos` numa barra **no topo da página**, antes dos big numbers: valem para a rosca, a lista de eventos e a linha do gráfico. **`Todos · Novos` subiu também** (03/11), à direita na mesma barra: com Novos, a rosca, o termômetro e o gráfico contam só os veículos que estrearam no dia |
| Tabela de veículos como a do painel de eventos | um veículo por linha: farol, link do anúncio, ano, km, estreia, evento mais recente e comitente, acessos, ofertas, maior oferta, FIPE, % FIPE, VMV, % VMV, resultado e comprador. Busca e "mostrar mais" de 100 em 100 |
| Curva de lojistas que logaram, acessaram, ofertaram e compraram por dia; depois **sem o Logaram, com rótulos** (03/11) | **Lojistas por dia**, três linhas — acessaram (branco), ofertaram (azul), compraram (verde) — e o total do período embaixo. Logaram saiu da tela (o cálculo segue, as provas usam). **Rótulo em cada ponto**: pílula com o fundo transparente (28%) na cor da linha, sem contorno, número na cor do texto (AA nos dois temas, de 4,99 a 11,63:1); com rótulo, sem eixo Y. Rótulos do mesmo dia que encostariam são afastados na vertical (31 dias: 93 rótulos, 0 sobrepostos). Se o rótulo não cabe no espaço de um dia (telefone com 31 dias), volta o eixo e o valor fica no balão |
| Filtros: whitelabel, comitente, evento, responsável da carteira comercial, data | gaveta, nessa ordem. Data = De / Até |
| **Meta diária e mensal do % com oferta e do % vendidos**, numa planilha com a média mensal numa aba e a diária noutra, **por comitente e categoria** (06/11) | Ver **As metas**, abaixo. Na tela: linha "Meta X% · Δ p.p." e traço no trilho dos cartões **Com oferta** e **Vendidos** (diário e mensal); **linha tracejada** no gráfico de veículos ativos (dia e mês) com o indicador Com oferta ou Vendidos; **traço na rosca** e "· meta X%" no cartão de cada comitente. Com acesso não tem meta |

## As regras

As marcadas **(minha)** são escolhas minhas, a confirmar com o Thomas.

| | |
|---|---|
| **Recorte** | Eventos que alvejam os canais 4, 7, 43, 48, 62 ou 65, **já abriram as ofertas** e terminam a partir de 30 dias atrás (os encerrados recentes e os ativos). O agendado fica de fora **(minha)**. Em 28/10 só 4, 7 e 43 tinham evento |
| **Veículo ativo no dia** | Veículo **distinto** com negociação num evento aberto no dia, do dia do início das ofertas ao dia do fim. O carro da LM que sai de um feirão às 16h e entra no seguinte às 18h conta uma vez |
| **Novo no dia** **(minha)** | O dia em que o veículo **estreou**: o início das ofertas do primeiro evento da vida dele, em qualquer canal. O pedido diz "cadastrados no dia"; o motivo da troca está abaixo |
| **Status nos cartões** (06/11) | Os veículos dos eventos ativos no dia, pela negociação no evento **mais recente**, em **funil** (Thomas: "Com oferta e VMV atingido acumulativos em relação aos status posteriores"): **Com oferta** = teve lance até o dia ou vendeu até ele; **VMV atingido** = maior lance ≥ VMV ou vendeu; **Vendidos** (2, 3, 7, pela data da oferta vencedora) cabe em VMV, que cabe em Com oferta; **Removidos** = 8, 10 (suspenso, cancelado), à parte — confirmado pelo Thomas em 06/11. **Sem oferta não tem cartão** (pedido do Thomas, 06/11). Com oferta e Vendidos do cartão = o último ponto do gráfico, em todo dia (prova). Num dia passado, removido e a fase (aberto, em análise, encerrado) são os de hoje. O 11 ("sem ofertas") não é Removido: num dia passado ele é o status de quase todo carro de evento já fechado (1.618 de 1.862 em 24/10, coleta de 03/11) |
| **Gráfico, rosca e termômetro** (06/11) | **Acumulados no evento**: de cada veículo ativo no dia, a negociação do evento mais recente ativo nele (a do cartão) e se ela teve acesso, lance ou venda do começo do evento até o dia. Venda conta como lance. Antes era o que aconteceu NO dia, e não batia com o cartão (05/11: 311 × 531 com acesso, 11 × 21 com lance). Desempate de evento com o mesmo fim: o id maior — as negociações são ordenadas por id na entrada |
| **Cartões por comitente** (03/11) | A mesma conta dos cartões do topo (`cartoes()` no `calcula`, uma função só), uma vez por comitente: o cartão do comitente é, por construção, o topo com aquele comitente filtrado — a prova confere campo a campo, hoje, num dia passado e com filtro de canal. Seguem canal, evento e data; **ignoram o próprio filtro de comitente**, para o escolhido não sumir com os outros |
| **Rosca, termômetro e Δ p.p.** (03/11) | O indicador do topo no dia, para os veículos do comitente ou do evento **ativos no dia** (a base pode ser maior que a coluna Ativos, que é o status agora): é a conta do gráfico com o comitente ou o evento filtrado, no dia e no dia anterior — a prova confere campo a campo em quatro recortes. Δ = % do dia − % do dia anterior, em pontos percentuais; sem veículo ativo num dos dois dias, "—". O modelo em lista no lugar dos cartões foi feito e descartado no mesmo dia: ficaram os cartões |
| **Cartões num dia passado** | Com Até antes de hoje, os cartões mostram os eventos ativos naquele dia com o status **de hoje** — o banco não guarda o status de cada dia |
| **Mensal: recorte** (06/11) | O mês corrente (até agora) e os 11 anteriores. Evento dos seis canais, já aberto, **ativo em algum dia do mês**. **Evento com mais de 31 dias de ofertas fica fora (minha)**: é depósito, não evento — "Anúncios cancelados" (id 266, de 2021 a 16/12/2025, 10.127 negociações) sozinho levava dezembro de 2,2 mil para 11,7 mil veículos |
| **Mensal: veículo, novo e status** | Veículo distinto com negociação num evento ativo no mês. Novo no mês = estreou no mês (nenhuma negociação em evento aberto antes do mês, de qualquer canal). Status e comitente: os da negociação no evento mais recente do mês — nos meses fechados, é o desfecho. **Desde 17/11 os status do mês são os do sistema** (Thomas: "volte os status para os status do veículo do sistema, incluindo o que está em análise"), em cinco grupos que não se cruzam e somam os veículos: **Ativos** (1), **Em análise** (9 comprador, 13 vendedor), **Vendidos** (2 e 3 aguardando pagamento, 7 vendido, valor), **Não vendidos** (11 sem ofertas, 14 e 15 rejeitados, 18 venda cancelada, e status fora do domínio como "outros", com aviso), **Removidos** (8 suspenso, 10 cancelado). **Com oferta** (teve lance ou vendeu) fica num cartão ao lado, com a meta (escolha do Thomas, 17/11). O VMV atingido saiu do mensal. O diário segue no funil de 06/11 |
| **Mensal: % e lojistas** | % com acesso / oferta / venda: dos veículos ativos no mês, **acumulado no evento** como no diário — a negociação mais recente do mês teve anúncio aberto, lance ou venda; com oferta e vendidos são os do cartão (06/11; antes era só o que aconteceu dentro do mês). Lojistas: lojas distintas no mês |
| **Mensal: filtros** | Whitelabel e comitente recortam veículos e lojas; Mês escolhe o mês dos cartões (os gráficos mostram sempre os 12). Canal: um veículo entra no canal se esteve num evento dele no mês, e conta pela negociação mais recente dele no mês, mesmo que seja de outro canal **(minha)**. Não há filtro de evento, responsável nem data |
| **% com acesso / oferta / venda** | Dos veículos ativos no dia, quantos tiveram o anúncio aberto por alguma loja, receberam lance ou venderam **naquele dia**. Venda pela data da oferta vencedora |
| **Logou** | Qualquer linha de `access_logs` da loja no canal (`dominios.md`, rota `/bem-vindo` e afins) |
| **Acessou** **(minha)** | Abriu algum **anúncio** dos eventos filtrados. Entrar só na página do evento não conta |
| **Comprou** | Tem a oferta vencedora de uma venda (2, 3, 7), no dia dela. Oferta vencedora sem loja (existe no Marketplace) conta como venda do veículo e fica fora dos lojistas |
| **Responsável** | O consultor da carteira comercial, pelo **CNPJ** da loja (o nome não entra: o Radar mediu que ele resgata 0,1%). Recorta as **lojas**, nunca os veículos, como no Radar |

### Os filtros

| filtro | recorta | não mexe em |
|---|---|---|
| Whitelabel | eventos que alvejam o canal, e o **logou** naquele canal | — |
| Comitente, Evento | as negociações, e tudo que nasce delas | o "logaram" (login não é de evento) |
| Responsável | acessos, ofertas, vendas e logins das lojas da carteira | cartões e barras (veículo não tem responsável) |
| Data (De, Até) | os **dias** dos gráficos e da tabela; os cartões mostram o dia do Até | — |

A Data corta **dias**, não negociações: a loja que abriu no dia D o anúncio de
um evento que só abre em D+1 acessou em D com período de um dia ou de trinta.
A primeira versão cortava as negociações e dava "acessaram em 20/10" = 487
com De = Até = 20/10 contra 532 no período inteiro — o `_confere_banco.py`
pegou.

### Por que "novo" é a estreia, e não `vehicles.created_at`

Medido em 28/10 (números em
[`indicadores.md`](../../../context/banco-de-dados/projetos/painel-eventos-cars2you/indicadores.md)):

- `vehicles.created_at` é o dia da **primeira negociação** do veículo (4.936
  de 4.940) — o cadastro acontece quando o evento é montado, **dias antes** de
  ele abrir. Fora da LM, dos 2.159 veículos, só 376 foram cadastrados no
  mesmo dia em que abriu o primeiro evento deles na janela. Com o cadastro, a maior parte dos "novos"
  não estaria ativa no dia em que é nova, e a barra de novos não caberia
  dentro da barra de ativos.
- O anúncio também não serve: a **LM recria o anúncio a cada feirão** (23.495
  anúncios de 2.781 veículos em 30 dias). Por ele, todo carro da LM seria
  novo todo dia.

Se o Thomas quiser o cadastro mesmo assim, o dado já vem (`cadastro` na
consulta de veículos): trocar `estreia` por `cadastro` no Montar Painel.

## As metas

Pedido do Thomas em 06/11: meta diária e mensal do % de veículos com oferta e
do % vendidos, por comitente e **categoria**. Escolhas dele, na mesma
conversa: a planilha é **editável** (nasce com a média e uma coluna Meta), mora
no **SharePoint**, as categorias são **Leves, Pesados, Motos** (mais o que o
banco tem fora delas) e a média é dos **12 meses fechados**. Na rodada
seguinte (06/11): **motos em Leves** e **comitente inativo nos últimos 3
meses fora da planilha**.

| | |
|---|---|
| **A planilha** | `metas-painel-eventos.xlsx`, gerada por `gera_metas.py` (VPN, ~10 s). Duas abas, **Média mensal** e **Média diária**, uma linha por comitente, **a categoria vira coluna** (06/11). Desenho (06/11): **linha 1 e coluna A são margem**; na **linha 2**, **% Com Oferta** (D2:G2) e **% Vendido** (H2:K2) **mesclados**; na **linha 3**, ID comitente, Comitente e as quatro categorias duas vezes (Leves, Pesados, Equipamentos, Não informada); os dados da linha 4. Célula vazia = o comitente não teve veículo da categoria nos 12 meses: sem meta. **Células das metas pintadas** no tom claro da medida (verde com oferta, azul vendido; o cabeçalho no tom cheio), **sem linhas internas** — só o contorno do bloco — e sem linhas de grade. O nome da categoria se repete, e a Tabela do Excel não aceita nome repetido: é um intervalo formatado com **filtro** |
| **A trava** (06/11) | A aba é **protegida, sem senha** (Revisar › Desproteger planilha abre): só o **valor das metas** fica destravado, e mais **100 linhas vazias formatadas no fim**, inteiras destravadas, para **comitente novo** (ID, nome e metas). **Inserir linha** e **filtrar** ficam liberados; formatar, apagar coluna e mexer no cabeçalho, no ID e no nome dos existentes, não. Linha inserida no meio herda o ID e o nome travados da de cima: comitente novo vai nas linhas do fim. **Validação**: meta só de 0% a 100%, ID só inteiro |
| **Como o n8n lê** (06/11) | **Sem cabeçalho** (`headerRow: false`): cada item é `{ row: [células da área usada] }`. O Montar Painel **acha a linha do "ID comitente"**, tira a categoria de cada coluna dela e a medida da linha de cima (a mesclada só tem valor na primeira célula, e vale até a próxima). Margem a mais, coluna movida ou linha nova no fim não quebram a leitura; aba sem a linha do ID ou sem as medidas avisa e sai sem meta |
| **Comitente inativo** (06/11) | Sem veículo em evento nos **3 últimos meses fechados** (ago a out/26): fora da planilha. Em 06/11, C6 Bank - CSixer e Repasse Itaú. Ele continua nas médias de categoria (são do comportamento da categoria nos 12 meses) |
| **A Meta, revisada** (Thomas, 06/11: "Sim, revise") | **Comitente de teste** (nome com "teste": Teste Cars2you v3, Teste Concessionária A) **fica fora** — da planilha e das médias de categoria; os veículos dele saem sem meta. **Grupo com base pequena** — mensal: menos de 3 meses com veículo ou menos de 30 veículos somados; diário: menos de 30 dias ou menos de 100 veículos-dia — leva a média do **comitente** (todas as categorias dele), se a base dele bastar, senão a da **categoria** (todos os comitentes). Com 1 mês e 1 veículo a média é 0% ou 100%: sorteio, não meta. Comitente antes de categoria porque em Não informada a categoria é quase só a LM (14% com oferta no mês) e o Itaú, com 57% nela, levaria 14%. Nos grupos com base, Meta = média |
| **Onde mora** | `Comitente - Metas/metas-painel-eventos.xlsx`, na raiz do site N8N (subida pelo Thomas em 06/11). Mudou a meta? Edita a planilha lá; o próximo run lê |
| **Média mensal** | O % do mês da aba Mensal (veículo ativo no mês, negociação mais recente, com oferta = lance ou venda, vendido = 2, 3, 7), média simples dos meses em que o grupo teve veículo |
| **Média diária** | O % do dia do Diário (acumulado no evento, até o fim do dia), média simples dos dias em que o grupo teve veículo |
| **Grupo** | Comitente da negociação escolhida × categoria do veículo. Evento com no máximo 31 dias de ofertas nas duas médias (o corte do Mensal; o Diário de hoje não tem nenhum mais longo) |
| **Categoria** (medida em 06/11) | `categories` + `category_groups`: **Pesados** = grupo 2 e o "Caminhao" 23 (que caiu no grupo 1); **Leves** = o grupo 10, **motos inclusive** (Automóvel, Utilitário, Motocicleta — "agrupe motos em leves", 06/11); **Equipamentos** = grupo 8; o resto, **Não informada**. O mesmo `CASE` em `gera_metas.py` e `montar-consultas.js` (`CATEGORIA`) |
| **Meta de um recorte** | A média das metas **dos veículos** dele: cada veículo leva a meta do seu comitente e categoria. Então o total, um canal, um evento ou um comitente com duas categorias têm meta própria, e ela muda com o perfil dos veículos do dia (por isso a linha do gráfico não é reta). Mensal: cada grupo do `mes_veic` pesa pelos veículos dele |
| **Sem meta** | Veículo de comitente ou categoria fora da planilha (os de teste e os inativos) fica fora da média; o balão do cartão e do gráfico diz "meta de X dos Y veículos". Em 06/11 20:07, 1.776 de 1.777 hoje e 2.206 de 2.264 em nov/26 |
| **Filtro de categoria** (06/11) | Na gaveta, depois do comitente, nas duas abas: Leves (motos inclusive), Pesados, Equipamentos, Não informada. Recorta as negociações pelo veículo — cartões, comitentes, lista de eventos, gráficos, lojistas do dia e tabela —, e a meta acompanha (é a dos veículos que ficam). O evento da gaveta só lista os que têm veículo da categoria. No Mensal, eventos e lojistas do mês vêm do banco sem categoria e não a seguem; a página avisa embaixo dos lojistas |
| **Cores** (06/11: "olhar para a meta") | A luz do cartão do comitente, a cor da rosca e da linha, e a cor da linha da lista de eventos: **verde** com o indicador do dia (ou do mês) **na meta ou acima**, **vermelha abaixo**; sem meta (Com acesso, ou grupo fora da planilha), a cor normal. A diferença para o dia anterior fica com a seta e sem cor |
| **Linha do cartão** (06/11) | **O indicador de cada dia** nos últimos 7 dias ("a linha deve ser o indicador por dia"; por umas horas foi a média móvel de 7 dias), e a **linha de referência é a meta** ("deve ser = meta", 06/11): reta, tracejada, na mesma meta do título do cartão e do traço da rosca. A rosca continua o dia. No Mensal, a linha são os 12 meses com a meta de cada mês |
| **Indicador padrão** (06/11) | **Com oferta** — o que tem meta |
| **Planilha ausente ou ilegível** | O painel sai sem a meta daquele recorte e avisa no resumo do run — também se a aba vier fora do desenho (sem a linha do ID comitente, as categorias e as medidas em cima). Lê fração (0,25), "25%", "25,5" e 25 (= 25%); meta ilegível, ou só uma das duas de uma categoria, fica sem meta e conta no aviso |
| **No n8n** | O Extract From File lê **uma aba** e não devolve o arquivo: a planilha é baixada duas vezes (`Ler Metas Mensais`, `Ler Metas Diárias`), em série antes das consultas, como a carteira. `executeOnce` no segundo download; `onError` + `alwaysOutputData` nos quatro, para a cadeia seguir sem a planilha |
| **Conferência** (06/11; a planilha larga foi convertida da longa sem VPN — mesmas metas, conferidas no painel: hoje 11,8% / 4,8%, nov/26 45,0% / 28,0% — e o `gera_metas.py` novo testado com dado de mentira; **rodar de novo com VPN antes de subir**) | O gerador refaz o painel: os totais de 11 meses (dez/25 a out/26) e dos dias 15/10 e 29/10 batem com o painel, exceto 1 vendido a mais no painel em out/26 (coleta das 14:27, o banco andou) |

### 17/11 — uma aba por mês, só Leves e Pesados

Pedido do Thomas: "Mantenha somente as categorias leves e pesados; inclua a
meta mensal e diária nas mesmas abas, inclua uma aba por mês com ano e mês;
no painel a meta deve refletir a meta do mês de referência". Escolhas dele,
na mesma conversa: as abas nascem com **a mesma média** (a dos 12 meses
fechados); **mês sem aba usa a mais recente anterior**, com aviso;
Equipamentos e Não informada **só ficam sem meta** (seguem no filtro e nos
números); a aba se chama **`2026-11`**. Vale por cima do que a tabela acima
diz das abas e das categorias.

| | |
|---|---|
| **A planilha** | Uma aba por mês dos 12 do Mensal (`2025-12` a `2026-11` em 17/11). Linha 2: **Meta mensal** e **Meta diária** mesclados; linha 3: % Com Oferta e % Vendido mesclados; linha 4: ID comitente, Comitente e Leves, Pesados quatro vezes; dados da 5. Divisa entre o mensal e o diário; o resto do desenho (trava, 100 linhas novas, validação, cores) é o de 06/11. **Mês novo**: copiar a última aba e renomear (Mover ou copiar), ou rodar o `gera_metas.py` de novo |
| **Mês de referência** | No Mensal, cada mês usa a aba dele (cartões, linha do gráfico, rosca e área dos comitentes). No Diário, **cada dia usa a aba do mês do dia** — a janela de 31 dias pega dois meses. `D.metas.mes[m]` e `D.metas.dia[m]` são um mapa por mês; `D.metas.abas[m]` diz de que aba veio |
| **No n8n** | `Ler Metas` (um download) → **`Abas das Metas`** (Code, `abas-metas.js`: um item por mês, com o arquivo e `json.aba`) → **`Metas`** (Extract From File, a aba pela expressão `{{ $json.aba }}`, uma vez por item). O Montar Painel sabe de que aba veio cada linha pelo **`pairedItem`**; aba que não existe vira item de erro (onError continua) e conta como mês sem aba. ✅ **Provado no run 69721** (17/11): toda linha do Metas veio com `pairedItem`, cada mês com a sua aba, nenhum aviso de metas (números em `indicadores.md`) |
| **Só Leves e Pesados** | O leitor só aceita essas duas colunas. A referência de base pequena pelo comitente passou a somar só os veículos leves e pesados dele **(minha)**. Quantos ficam sem meta: `indicadores.md`, "As metas por aba de mês" |
| **O envio** | `python monta_envio.py` grava em `n8n/_envio/` as operações de quatro `update_workflow`: `ops-1-estrutura.json` (renomeia Ler Metas Mensais → Ler Metas e Metas Mensais → Metas, a aba pela expressão, tira os dois nós diários, põe o Abas das Metas, religa, troca o Montar Consultas; 18,5 KB), `ops-2` Peças do Tema (51,6 KB), `ops-3` Peças da Página (47,4 KB), `ops-4` Montar Painel (48,2 KB). Renomear mantém a credencial do SharePoint e o `executeOnce` do download. Em 17/11 a simulação das quatro sobre a cópia do workflow no ar (versão `a3751072`, igual ao commit) deu 13 nós, a cadeia nova e o md5 dos 6 nós Code igual a `n8n/*.js`. O n8n grava no rascunho; a versão ativa roda até o `publish_workflow`. Ordem: os quatro envios → `_confere_n8n.py` → o Thomas sobe a planilha nova → publicar. Voltar atrás: `restore_workflow_version` para a `a3751072` |
| **O glossário** | Virou texto com marcas (`{canais}`, `{dias}`, `{dias_max}`) e vai na **Peças do Tema**: sem isso o Montar Painel passava dos 56 KB da API (58,5 KB). Nós: Peças do Tema 52 KB, Peças da Página 47 KB, Montar Painel 48 KB |

⚠️ **O mês corrente fica abaixo da meta mensal até fechar**: a meta é do mês
inteiro e o mês corrente é parcial (o mesmo vale para o Δ contra o mês
anterior).

## As consultas

Cada uma devolve **uma linha só** (`COUNT(*)` + `JSON_ARRAYAGG`), como no
Painel C6: o teto de 50 linhas do MCP não corta nada, e pacote menor que o
total derruba o run. As tabelas grandes saem **em partes** pelo resto do id,
cada pacote abaixo dos ~130 KB que o MCP já provou passar. Parte que faltar
derruba o run.

| tabela | partes | o que traz |
|---|---:|---|
| `canais`, `eventos`, `comitentes` | 1 | nomes e datas |
| `negs` | 14 | uma linha por negociação: evento, veículo, comitente, status, VMV, FIPE |
| `veiculos` | 7 | marca, modelo, versão, ano, km, cadastro, **estreia**, uuid do anúncio mais recente, **categoria** (L, P, M, E, N) |
| `vendas` | 1 | a oferta vencedora das vendas: loja, valor, quando |
| `ofertas` | 3 | (negociação, loja): lances, maior lance, **máscara dos dias** |
| `acessos` | 12 | (negociação, loja) com a máscara dos dias em que abriu o anúncio |
| `logins` | 1 | (loja, canal) com a máscara dos dias com acesso ao canal |
| `lojas` | 2 | nome, canal e **CNPJ** — o CNPJ vira responsável no nó e não chega ao HTML |
| `mes_ev` | 12, **uma por mês** | **desde 19/11**, no lugar do `mes_veic`: por (evento, comitente, categoria), dois blocos — `o_` os veículos **do evento** e `d_` os de que o evento é o **dono** no mês (a negociação mais recente do veículo no mês). Em cada um: veículos, novos, com acesso / oferta / venda acumulados no evento (e dos novos), uma contagem por status do sistema (`s1` a `s18` e `sx`), valor. A soma do `d_` é a contagem distinta |
| `mes_dia` | 12, uma por mês | **19/11**: o mesmo por dia do mês (`k` = dia − 1), com o dono do dia (o evento mais recente entre os ativos no dia) — o gráfico dia a dia |
| `mes_lojd` | **36**, três por mês | **19/11**, no lugar do `mes_loj`: por evento, `"loja.acessou.ofertou.comprou"` com as máscaras dos dias do mês em base 36 (bit k = dia k + 1). A página junta as lojas de qualquer conjunto de eventos |
| `mes_eventos` | **3** | os eventos dos 12 meses: **nome, status**, abre, fecha, canais e comitentes (~76 KB cada parte) |
| `mes_dias_acesso` | 1 | dias com registro no `access_logs` por mês — o buraco de 06/02 a 11/03/2026 vira aviso |
| `mes_comitentes` | 1 | os comitentes dos 12 meses |

**111 chamadas desde 19/11** (eram 70; ~136 s no banco na coleta de 19/11, nenhuma acima de 6 s;
o maior pacote novo tem 93 KB). Em 06/11 eram 70 e ~135–157 s, e 43 e ~50 s antes do
mensal. Nenhuma passa de 18 s, abaixo dos 60 s do MCP. ⚠️ O `mes_loj` usa
`GROUP BY ... WITH ROLLUP`: a conexão direta aceita, **o validador do MCP não
foi testado** — se recusar, trocar por `UNION ALL` de três `GROUP BY`. A máscara de dias (bit k =
k dias depois do piso) é o que deixa a página contar "no dia" com qualquer
filtro sem levar o acesso cru: são 31 dias, bits 0 a 30, que cabem no inteiro
de 32 bits do JavaScript. `DIAS` acima de 30 é recusado no Montar Consultas.

## A carteira comercial

O nó `Ler Carteira` lê `Radar de Estoque/_dados/carteira-comercial.json`, o
arquivo que o workflow **Carteira Comercial** (`ksZI8cqSbexqLOre`) publica às
6h e que o Radar já consome. Em série, antes das consultas (lição do Radar,
run 52930).

| situação | o painel |
|---|---|
| veio, com ≥ 500 CNPJ | filtro de responsável, pelo CNPJ |
| não veio, fora do formato, ou truncada (< 500) | sai **sem o filtro** de responsável, com aviso. Todo mundo em "Não distribuído" seria tela plausível e errada; derrubar o painel por um filtro, caro demais |
| mais de 7 dias | sai e avisa a idade |

⚠️ O brain registra (22/10) que a Carteira Comercial aparece `active: false`
no n8n. Se estiver mesmo parada, este painel vai avisar "carteira de N dias".

Localmente não há SharePoint: o `coleta_local.py` usa o literal do Radar
(`CARTEIRAS` em `rel-veiculos/montar-html.js`, de 21/09), e por isso a tela
local mostra o aviso de 37 dias.

## Design

Tema do brain (`design/tokens/tema.css`), sem camada de produto — é da própria
Cars2You. Logo extensa e curta, preta no claro e branca no escuro. **Abre no
escuro** (regra 7). Três cores derivadas, que o `tema.css` não tem, medidas no
`design/_contraste.js` contra o pior plano (AA de traço, 3,0):

| token | claro | escuro | para quê |
|---|---|---|---|
| `--serie-2` | `#748290` (3,19 no canto do cartão) | `#646E86` (3,18 no cartão) | barra "já em evento" |
| `--farol-abaixo` | `#946200` (4,25) | `#E3B341` (9,38) | farol de oferta abaixo do VMV |

**Sem rosa nem vinho (Thomas, 03/11).** O `--atencao` do `tema.css` (vinho
no claro, rosa `#C98A92` no escuro) é redefinido no painel para o amarelo do
farol, e nada desenha com ele de propósito. A linha do indicador usa
`--texto` (branca no escuro). Lojistas: Logaram `--texto-3` (cinza),
**Acessaram `--texto` (branco no escuro, grafite no claro)**, **Ofertaram
`--acento-cheio` (azul)**, Compraram `--positivo` (verde). Varredura no
navegador, nos dois temas, de toda cor computada: nenhum rosa ou vinho.

**Fontes mais claras no escuro (Thomas, 03/11)**, só neste painel — o
`tema.css` segue igual. Medidas sobre o cartão `#12151D`:

| token | era | ficou |
|---|---|---|
| `--texto` | `#EDEFF5` | `#F3F5FA` (16,7:1) |
| `--texto-2` | `#A4ABBF` (8,0:1) | `#C0C6D4` (10,7:1) |
| `--texto-3` | `#6E7589` (**4,0:1, abaixo de AA**) | `#8E95A8` (6,1:1) |

Os gráficos são séries de até 31 dias com duas medidas no mesmo desenho: a
exceção da regra 3 — eixo com grade, sem rótulo em cada ponto, valor de cada
dia no balão. O SVG é desenhado na **largura real da caixa** (viewBox em
pixels), para o texto do eixo sair legível também no telefone.

## Ciclo

```bash
python coleta_local.py               # coleta real (VPN) + carteira local → dados-local.json
python gera_metas.py                 # a planilha de metas (VPN) → metas-painel-eventos.xlsx
python le_metas.py                   # a planilha como o n8n lê → metas-local.json
node _aplica-modelo.js               # tema + logos para dentro do Montar Painel
for f in montar-consultas.js abas-metas.js montar-painel.js virar-arquivo.js; do node _enxuga.js $f; done
node _divide.js                      # o Montar Painel em 3 nós para o n8n
node prova-local.js                  # 89 provas
python _confere_banco.py 22          # o dia 22 da janela contra SQL escrito de novo (VPN)
python _confere_mes.py 10            # o mês 10 (0 = o mais antigo) pelas linhas cruas (VPN)
python _confere_mes.py 11 at         # só os eventos ativos (fin = finalizados), desde 19/11
node monta_local.js                  # saida-local.html
python build_wf.py                   # painel-eventos-cars2you.wf.ts
```

Para ver: `previa-radar` em `.claude/launch.json`, em
`http://localhost:8777/automations/n8n-sdk/painel-eventos-cars2you/saida-local.html`
(2,6 MB: o navegador interno não abre o arquivo direto).

**Nada vai ao n8n sem a aprovação final do Thomas.**

| arquivo | o que é |
|---|---|
| `montar-consultas.js`, `abas-metas.js`, `montar-painel.js`, `virar-arquivo.js` | os nós Code, **com** comentário — a fonte (o `abas-metas.js` desde 17/11) |
| `n8n/*.js` | os mesmos sem comentário de bloco (`_enxuga.js`). Derivado: não editar |
| `_aplica-modelo.js` | injeta `tema.css` e as quatro logos da Cars2You |
| `_roda_no.js`, `_enxuga.js` | iguais aos do Painel C6 |
| `coleta_local.py` | roda o SQL exato do Montar Consultas pela conexão direta e mede cada pacote; avisa o que passar de 130 KB |
| `monta_local.js` | regera a tela sem n8n e sem banco |
| `gera_metas.py` | a planilha de metas: médias mensal e diária dos 12 meses fechados por comitente e categoria, das linhas cruas (VPN). `--confere` imprime os totais de cada mês e de dois dias, para bater com o painel |
| `metas-painel-eventos.xlsx` | a planilha gerada — a que sobe para o SharePoint |
| `le_metas.py` | lê a planilha (ou outra, como a baixada do SharePoint) como o Extract From File e grava `metas-local.json`, que os scripts locais passam como os nós de metas (`nosLocais` no `_roda_no.js`) |
| `prova-local.js` | 89 provas — a linha do cartão = os dias do gráfico filtrado; as quatro categorias somam o total (dia, cartões e mês); o filtro só deixa veículos dela; o indicador nasce em Com oferta. As 11 das metas: a revisão (sem teste, Meta = média só no grupo com base, origem em toda linha), planilha inteira na página no comitente e categoria certos, toda categoria válida, meta do dia e do mês refeitas do cru, rosca = gráfico filtrado, sem planilha sai com aviso, leitura de "25%" / "25,5" / 25 e linha ilegível, os blocos na página. As demais: as 13 do mensal: 12 meses seguidos, uma consulta por mês, evento de mais de 31 dias fora, status somando em todo mês, soma do cru, comitentes e canais somando, cartão do comitente = mês filtrado, eventos e lojistas refeitos, o que derruba o run e o aviso do access_logs. As demais: fonte (sem barra invertida, blocos injetados iguais ao injetor, enxuto = original), consultas (uma por parte, pacote único, sem NOW), o que derruba o run (pacote cortado, parte faltando, resposta a menos), carteira ausente/com erro/truncada/velha, HTML (escuro, offline, CNPJ que não vaza, ordem dos blocos e da gaveta, glossário), e as contas refeitas do cru sem máscara: ativos e novos de cada dia, cartões, responsável repartindo as lojas, De = Até, evento, canal e comitente, tabela |
| `_confere_mes.py` | um mês do mensal pelas linhas cruas (negociação, lances, acessos) e a conta em Python, sem o SQL do Montar Consultas, contra o `calculaMes()` da página. Em 06/11: out/26, fev/26 e dez/25 exatos |
| `_confere_banco.py` | o dia escolhido e o período contra SQL de contagem distinta, escrito de novo, sem máscara e sem o `calcula()`; os cartões de hoje por um terceiro caminho |
| `_divide.js` | divide o Montar Painel enxuto em **Peças do Tema** (CSS, logos, ícones), **Peças da Página** (a função APP) e **Montar Painel** (o resto, que lê as duas pelo nome), cada um abaixo de 56 KB. Por quê: o workflow inteiro tem 164 KB (~97 mil tokens) e nenhuma chamada da API do n8n o carrega de uma vez sem trocar caractere (06/11, a primeira tentativa parou aí). A prova exige o mesmo HTML e resumo do nó inteiro |
| `build_wf.py` | gera o `.wf.ts` (13 nós, sem cron, sem e-mail), o **esqueleto** (`.esqueleto.wf.ts`, os três nós grandes com um marcador — é o que se cria) e `n8n/_envio/*.json` (o jsCode de cada nó grande em JSON, para o `update_workflow`) |
| `_confere_n8n.py` | confere por md5 o código dos 5 nós Code do n8n contra `n8n/*.js` (a resposta do `get_workflow_details` salva em arquivo) |

`dados-*.json` e `saida-*.html` ficam fora do git (`.gitignore`): têm nome real
de loja.

## Pendências

- ✅ (06/11) **Workflow criado e rodado** — `cRChMwAnLYGRMesM`, projeto
  Cars2You. O MCP **recusou o `WITH ROLLUP`** do `mes_loj` (run 68394,
  "syntax error near 'with'"); virou quatro `GROUP BY` unidos, e o Montar
  Consultas recusa `WITH ROLLUP` desde a montagem. No run 68395 os lojistas
  de dez/25 a out/26 saíram **idênticos** aos da coleta local com o ROLLUP.
- ✅ (06/11) Agendado: de hora em hora, 9h às 18h, todo dia (`crons.md`).
- ✅ (06/11) Planilha subida pelo Thomas em `Comitente - Metas/` no site
  N8N — sem ela o painel sai sem meta (e avisa). ✅ No run 68395 o Extract From File sem cabeçalho
  entregou `{ row: [...] }` por linha e o % como fração, como o painel lê.
- ✅ (06/11) `gera_metas.py` rodado com VPN no desenho final: as metas são
  iguais, uma a uma, às da planilha montada sem banco.
- ✅ (06/11) Coluna Meta revisada: comitentes de teste fora, grupo de base
  pequena com a meta do comitente ou da categoria (ver **As metas**). Os
  cortes de base pequena (3 meses / 30 veículos; 30 dias / 100 veículos-dia)
  são **(minha)**.
- ✅ (06/11) Removido = só 8 e 10, o 11 virou sem oferta — **confirmado pelo
  Thomas em 06/11**.
- ❓ (06/11) Evento de mais de 31 dias fora do mensal (minha) · o mês dos cartões nasce no corrente,
  parcial, e o Δ compara com o mês anterior inteiro · com filtro de canal, o
  mensal conta o veículo pela negociação mais recente dele no mês, mesmo de
  outro canal (minha).
- ✅ (06/11) O indicador "Com oferta" e o cartão "Com oferta" agora são a
  mesma conta (funil e gráfico acumulado).
- ❓ Confirmar as escolhas marcadas **(minha)**: novo = estreia; acessou =
  abriu anúncio; agendado fora do recorte.

- 🔵 Os canais 48, 62 e 65 não tinham evento em 28/10: aparecem no filtro só
  pelo login.

## 01/12 — a aba Clientes

Pedido do Thomas: "Vamos incluir uma aba de Clientes no painel de eventos cars2you. A página deve ter novos
cadastros no mês e reativações (não acessaram nos últimos 6 meses), quantos acessaram, ofertaram e compraram".
Os visuais vêm de dois projetos:
- do Mega Evento Fenauto IGA: o funil de ativação, os lojistas por região e os acessos únicos por dia e por hora;
- da Análise de Base: a velocidade de ativação, as ofertas por anúncio e os novos vs recorrentes.

Mockup aprovado no mesmo dia (`mockup-aba-clientes.html`, números ilustrativos), com três pedidos no caminho:
- os filtros iguais aos da aba Eventos;
- a situação dos eventos (Ativos · Finalizados · Todos) na barra, antes de Veículos;
- cartões de resumo por comitente com os mini-gráficos em **volume**, contando todo lojista que acessou.

| | |
|---|---|
| **Abas** | **Eventos · Clientes** no cabeçalho; a página nasce em Eventos (o Mensal de sempre). A barra de baixo: Indicador · **Eventos** (a situação, que desceu do cabeçalho) · Veículos, na aba Eventos; Indicador (Acessaram · Ofertaram · Compraram) · Eventos · **Clientes** (Todos · Novos · Reativados), na aba Clientes. A gaveta é a mesma, e o estado dos filtros é um só para as duas abas |
| **Novo cadastro** | loja cadastrada no mês (`shops.created_at`), num dos seis canais, sem "teste" no nome |
| **Reativado** | loja cadastrada antes do mês, com acesso à plataforma no mês (qualquer linha do `access_logs`, de qualquer canal) e em nenhum dos 6 meses anteriores |
| **Acessou / ofertou / comprou** | o `mes_lojd`, a regra dos Lojistas por mês: abriu anúncio, deu lance ou tem a oferta vencedora nos eventos do mês que passam nos filtros |
| **Comitente** | pelo ANÚNCIO: a loja conta para o comitente cujo anúncio abriu (o `mes_lojd` passou a vir por evento e comitente). O Mensal da aba Eventos segue juntando pelo evento, e a conta dele não muda (prova) |
| **Categoria** | não recorta lojistas, como no Mensal; a nota da página avisa |
| **Cartões por comitente** | volume (Thomas): a rosca tem no centro os lojistas que acessaram (ou ofertaram, ou compraram) nos anúncios do comitente, e o arco é a parte dele no total do painel no mês; a linha tem o mesmo volume nos 12 meses; embaixo, a diferença em lojistas contra o mês anterior. Ordem pelo indicador. **(minha)**: o arco como parte do total; a tabela com Novos e Reativados entre os que acessaram |
| **Funil** | só os novos cadastros: cadastrados → aprovados (situação 3) → acessaram → ofertaram → compraram |
| **Regiões** | novos e reativados pela UF do endereço do cadastro (`shop_addresses`, a normalização da Análise de Base), um pedaço por UF; segue o botão Clientes |
| **Por dia e por hora** | lojas distintas que abriram anúncio no dia, e em cada hora do dia ao longo do mês. **(minha)**: o total vira linha com eixo próprio (com ~400 lojas por dia, as barras de novos e reativados sumiriam), e "por hora" conta lojistas, não cliques — o `mes_lojd` leva a máscara das horas por loja |
| **Clique no dia** (01/12, tarde) | Thomas: "clicar no acessos únicos no mês deve filtrar acessos por hora". O dia clicado fica destacado e o gráfico por hora mostra só ele; clicar de novo (ou trocar o mês) solta. Para isso o `mes_lojd` leva as horas de cada dia com acesso ("h1-h2-...", na ordem dos dias), não mais uma máscara do mês: o maior pacote foi de 84 para 90,5 KB, nas mesmas 5 partes. Os cartões, o gráfico por dia e o resto da aba não mudam com o dia (prova) |
| **Velocidade de ativação** | os novos cadastros de cada mês e a faixa (até 30, 31–60, 61–90, 91–180 dias) da 1ª vez que abriram anúncio, deram lance e compraram — em qualquer evento; * = a coorte não completou a faixa |
| **Ofertas por anúncio** | os veículos e os vendidos do Mensal e todos os lances do mês nos eventos do recorte, por veículo |
| **Novos vs recorrentes** | lojistas que acessaram, ofertaram e compraram no mês, separados pela 1ª vez na vida |
| ⚠️ **access_logs** | começa em **31/08/2025** (medido em 01/12) e não tem 06/02 a 11/03/2026: a reativação (6 meses para trás) e o "1º anúncio aberto" dos primeiros meses podem sair a mais. A página avisa |

**As consultas** (medidas em 01/12, conexão direta):
- `cli_lojas` é nova, em 12 partes pelo id da loja, uma linha por loja em base 36 (canal, cadastro, situação, UF,
  máscara dos meses com acesso desde 6 meses antes do 1º mês, 1º anúncio, 1º lance e 1ª compra).
  - O acesso vai loja a loja pelo índice de `shop_id`: a passada inteira no `access_logs` leva 22,7 s, acima do prazo de ~16 s do MCP.
  - A compra vai pela negociação da própria oferta: `offer_actual_id` não tem índice, e pelo join direto passava de 2 minutos.
  - Resultado: ~550 lojas e ~17 KB por parte, até 6,3 s.
- `mes_lojd` passou a vir por evento E comitente, com a máscara das horas, os lances, as compras e o valor.
  - Subiu para 5 partes por mês: com 3, out/26 chegava a 128,6 KB.
  - Com 5, até 84 KB e 6 s.

**Os nós**: o APP passou de 74 KB. São cinco nós agora:
- **Peças do Tema**;
- **Peças da Página** e **Peças da Página 2**, cada uma com metade do TEXTO do APP dentro de um comentário de bloco;
- **Peças do Texto**: glossário, avisos, o texto da `calculaCli` e o `CORPO`, que é o HTML estático (ele saiu do Montar Painel);
- **Montar Painel**.

O `_divide.js` faz a divisão, e a prova "dividido" exige o mesmo HTML. A `calculaCli` roda só na página. O resumo
do nó não a chama; as provas a tiram do `<script>`, como as outras.

**No ar** com o ok do Thomas ("Pode mandar", "Publicar e rodar"):
- **Envio:** os 6 envios de `n8n/_envio/` foram ao rascunho, um por subagente, em série. O `_confere_n8n.py` deu md5 idêntico nos 8 nós Code, com 15 nós.
- **Versão:** `270e74d3` publicada em 01/12.
- **Rodada manual:** 72053, sem erro, das 14h19 às 14h27 (7 min 56 s).
- **Provas:** 125 de 136. As 11 que falham não são da aba: 10 vêm da virada para dezembro (sem a aba `2026-12` das metas e com o mês corrente no 1º dia) e 1 é do Diário escondido (1 veículo de diferença entre consultas de horários diferentes).
- **Voltar atrás:** `restore_workflow_version` para a `a0888812`.

**Tarde de 01/12, o clique no dia:** com o ok do Thomas ("Mandar, publicar e rodar").
- **Envio:** 5 nós (Montar Consultas, Peças do Tema, Peças da Página, Peças da Página 2 e Peças do Texto), um por subagente, em série. md5 idêntico nos 8 nós Code.
- **Versão:** `d08d5d8c` publicada.
- **Rodada manual:** 72068, sem erro (7 min 55 s).
- **Voltar atrás:** `270e74d3`.

### Noite de 01/12 — os consultores da carteira

Thomas: "os consultores que são os responsáveis na base de carteira do sharepoint. Inclua acima dos últimos 3 gráficos a quantidade de lojistas com acessos, ofertas e vendas por consultor e à sua direita um gráfico de rosca com o % de acessos vs total de lojistas (das carteiras). O gráfico de consultores deve filtrar esse gráfico de rosca e os 3 gráficos abaixo. Adicione também os consultores nos filtros".

| Parte | Como ficou |
|---|---|
| **Consultor** | o mesmo `carteira-comercial.json` do Radar e do Diário (o Ler Carteira), pelo CNPJ da loja. O Montar Consultas lê a carteira e põe os ~1.436 CNPJ dela no `cli_lojas` (`IF(cnpj IN (...), cnpj, NULL)`, ~26 KB de SQL por parte); a loja da carteira entra mesmo sem ação nos 12 meses. O Montar Painel troca o CNPJ pelo índice do consultor: **o CNPJ não chega à página** (prova) |
| **Lojistas por consultor** | uma linha por consultor, três barras (acessaram, ofertaram, compraram) no mês de referência, com os filtros da aba e o botão Clientes, do maior para o menor no Indicador. **(minha)**: "Fora da carteira" sai da escala e vira uma linha de texto embaixo, também clicável — em nov/26 são 955 lojas fora contra 40 a 171 por consultor, e achatava as barras |
| **Carteira com acesso** | a rosca: lojas da carteira (do consultor escolhido, ou de todas) que abriram anúncio nos eventos do recorte no mês, sobre **todas as lojas da carteira nos canais do painel**, com ou sem ação. **(minha)**: conta lojas (shops), não CNPJ, como o resto da aba; não segue o botão Clientes (é a carteira inteira). Fora da carteira: sem total, a rosca mostra "—" |
| **Filtro** | o clique num consultor e o filtro **Consultor** da gaveta são o mesmo estado (`FM.resp`). **(minha)**: recorta só a rosca e os três de novos vs recorrentes, como o pedido diz; os cartões, comitentes, funil, regiões, dias e horas não mudam (prova). O filtro só aparece na aba Clientes |

**Ranking e sem texto explicativo** (mesma noite). Thomas: "Remova os textos explicativos fora do glossário e inclua uma tabela de ranking lojistas com colunas ordenáveis".
- **Textos fora da aba Clientes:** a nota dos cartões por comitente e o "clique para filtrar", as instruções no gráfico por hora, a nota da coorte, o subtítulo "Da Análise de Base", a dica da legenda dos consultores, a nota da rosca e as notas do fim (categoria e registro de acessos). O que diziam foi para o glossário (Aba Clientes, Velocidade de ativação, Carteira com acesso). **(minha)**: só a aba Clientes; a aba Eventos e a nota da gaveta ficam. Os balões (passar o mouse) continuam.
- **Ranking de lojistas:** no fim da aba, a tabela ordenável do Mensal (clique no título ordena, de novo inverte, 100 por vez). Uma linha por loja que abriu anúncio, deu lance ou comprou no mês: #, Lojista, Cliente (novo cadastro, reativado ou traço), Consultor, Canal, UF, Dias com acesso, Lances, Compras, Valor comprado. **(minha)**: # é a posição pelo valor comprado (depois compras, lances, dias); segue os filtros, o botão Clientes e o consultor escolhido. O nome da loja veio para o `cli_lojas` em coluna própria (até 34,1 KB e 4,5 s por parte); a loja sem linha lá leva o nome das compradoras ou "loja id".

**Tabela de eventos fechada** (mesma noite). Thomas: "tabela de eventos deve nascer fechada". O `<details>` da tabela de eventos do Mensal perdeu o `open`; abre no clique do cabeçalho.

**Envio e queda por tempo (rodada 72165).** Com o ok do Thomas ("depois pode mandar, publicar e rodar"):
- os 6 nós foram ao n8n, um por subagente, em série, com md5 idêntico nos 8 nós Code; publicada a versão `8ad1b148`;
- a rodada manual **72165 caiu** no MCP Consultas, na `cli_lojas_p0`, com "query failed: context deadline exceeded" (~16 s);
- a causa provável é a lista da carteira dentro das 12 partes do `cli_lojas`: com a carteira do SharePoint (1.703 CNPJ, gerada em 01/12 às 6h), cada parte tinha ~31 KB de SQL. A mesma consulta, sem a lista, passou nas rodadas 72053 e 72068. Não deu para cronometrar o SQL do n8n no banco: a VPN caiu.

**A correção (local):** a lista vai numa consulta só, a `cli_carteira` (id, canal e CNPJ das lojas da carteira, ~2 mil linhas, ~54 KB), e o `cli_lojas` volta ao da manhã, só com o nome a mais (SQL de 2,1 KB por parte). O Montar Painel junta as duas pelo id da loja; a loja da carteira sem linha no `cli_lojas` entra com o canal e o consultor (conta no total da carteira). Os números dos consultores ficaram iguais aos da versão com a lista. Mudam 2 nós (Montar Consultas e Montar Painel).

**No ar** com o ok do Thomas ("Mandar e rodar"): os 2 nós por subagente, md5 idêntico nos 8 nós Code; o rascunho rodou à mão antes de publicar, **run manual 72175 ✅** (8 min 11 s); publicada a **`d29e48f2`**. Voltar atrás: `d08d5d8c` (sem consultores nem ranking). A `cli_carteira` ainda não foi cronometrada no banco direto (a VPN caiu); no MCP passou dentro do prazo.

**Estado:** local, coleta real de 01/12 (noite): 141 de 143 provas, as 2 de sempre. O `cli_lojas` com a lista saiu com até 21,7 KB e 2,9 s por parte. Números em `context/banco-de-dados/projetos/painel-eventos-cars2you/indicadores.md`. Falta o ok do Thomas para o envio (6 nós em `n8n/_envio/`).

## 19/11 — o Mensal por evento

Pedido do Thomas: "Mudanças na visão mensal do painel de eventos cars2you:
adicione a tabela de eventos semelhante a visão diária; volte os eventos
ativos; adicione filtros de whitelabel, evento, data inicio e fim do evento,
Eventos Ativos vs total. Adicione uma meta ajustada por evento = meta do mês
com compensação dos eventos finalizados; adicione uma visão diária dos
gráficos de veículos ativos e lojistas limitado ao mês de referencia mas
respeitando os demais filtros. Nas planilha de metas: remova as metas diárias
e adicione uma coluna de whitelabel antes do id do comitente." Escolhas dele,
na mesma conversa: a meta ajustada é **"quanto falta"**; a situação tem **três
botões** (Total, Ativos, Finalizados); as datas são **dois filtros** (início e
fim, cada um com De e Até); a meta é **por whitelabel** (o mesmo comitente pode
ter meta diferente em cada canal). Vale por cima do que as seções de 06/11,
17/11 e 18/11 dizem do Mensal e das metas.

| | |
|---|---|
| **Eventos ativos de volta** | O recorte `FECHADO` de 18/11 saiu de todas as consultas. Finalizado = `status 0` **e** fim passado, decidido no Montar Painel com o "agora" da coleta, e virou o filtro **Eventos: Total · Ativos · Finalizados** (nasce em Total). Em nov/26 (coleta de 19/11 15h38): 4.550 veículos = 2.526 de eventos ativos + 2.024 de finalizados, e os 2.526 são os do cartão de hoje do Diário |
| **O veículo e os filtros de evento** | Sem evento escolhido, cada veículo conta pelo evento **dono** dele no mês (a negociação mais recente) — canal, situação e datas escolhem os eventos, e o veículo entra se o dono passa. **Com um evento escolhido**, contam os veículos **do evento** (cada um pela negociação dele no evento) — a linha da tabela. O canal mudou de regra **(minha)**: antes o veículo entrava no canal se tinha estado nele no mês; agora, pelo canal do evento dono |
| **Filtros na gaveta** | Whitelabel, Comitente, Categoria, **Mês de referência**, **Evento** (os do mês que passam nos outros filtros), **Eventos** (Total, Ativos, Finalizados), **Início do evento** De/Até e **Fim do evento** De/Até (campos de data, do primeiro dos 12 meses a hoje) |
| **Tabela de eventos** | Abaixo dos cartões por comitente, **aberta**: um evento por linha, ativo em algum dia do mês de referência — nome, comitentes, início a fim, ativo/finalizado; Veículos, Ativos, Em análise, Vendidos, Não vendidos, Removidos; o termômetro do indicador do topo com o traço e o texto da **meta do mês**; e a **Meta ajustada**. Luz verde/vermelha pela meta, como no Diário. Clique filtra pelo evento, de novo solta. Ignora o próprio filtro de evento e segue os outros; ativos primeiro, depois do maior para o menor |
| **Meta ajustada** ("quanto falta") | Por grupo — **os canais do evento, o comitente e a categoria**, o grão da planilha —, com os veículos do mês pelo dono: `(meta × veículos do mês − realizado nos finalizados) ÷ veículos dos ativos`, entre 0% e 100% (abaixo de 0, a meta está garantida; acima de 100%, não dá mais: fica 100% com ⚠ e a contagem no balão). A do evento é a média dos grupos dos veículos dele, pesada pelos veículos; no topo da tabela, a dos eventos ativos da lista. Evento finalizado não tem. Segue o indicador (com oferta ou vendidos); com acesso não tem meta. **Os filtros não mexem nela** (é do grupo inteiro) — só escolhem os eventos que a mostram. Prova: com a ajustada, realizado + ajustada × ativos = meta × todos, em cada grupo |
| **Dias do mês** | Os dois gráficos ganham os botões **12 meses · Dias do mês**: os dias do mês de referência (até hoje no corrente), com todos os filtros. Veículo ativo no dia e o acumulado no evento até o dia, como no Diário. **Prova: em nov/26 os 19 dias batem com o Diário dia a dia** — sem filtro e com canal, comitente, categoria e evento, meta inclusive. Os **lojistas** são os dos eventos do mês: quem abriu no dia o anúncio de um evento que fechou no mês anterior conta no Diário e não aqui (01/11: 138 × 126) |
| **Lojistas** | Do `mes_lojd`: as máscaras de cada evento juntadas por loja — seguem canal, evento, situação, datas e comitente (pelos eventos dele); não seguem a categoria. Mesmo recorte do `mes_loj` antigo (eventos ativos no mês, ação dentro do mês); a igualdade com ele não foi medida |
| **A planilha** | Uma aba por mês, **só a Meta mensal**; linha 4: **Whitelabel** (`"7 - Marketplace"`, lista dos seis), ID comitente, Comitente, Leves, Pesados × 2. Uma linha por canal e comitente, **a média de cada linha só dos eventos daquele canal**; evento de dois canais (507 dos 2.166 dos 12 meses, quase todos 4 + 7) conta o veículo nos dois. Base pequena: comitente no canal → categoria no canal → categoria **(minha, a ordem)**. Inativo nos 3 últimos meses fechados sai por canal (C6 Bank - CSixer no 48, C6 Bank Lojista e Repasse Itaú no 7). Gerada em 19/11: 34 linhas de 24 comitentes, 49 metas; Leves 53,9% / 39,9%, Pesados 57,6% / 41,8% |
| **A meta na tela** | O veículo leva a meta do canal do evento dele; evento de mais de um canal, a **média dos canais que têm meta** **(minha)**. O **Diário passou a usar a meta mensal** do mês de cada dia (a diária saiu). A planilha de 17/11 (sem a coluna) **ainda é lida**: vale para todos os canais e avisa — o painel não quebra se subir antes da planilha nova |
| **Medido** | Os 12 meses do Mensal sem filtro batem, veículo a veículo, com o `gera_metas.py --confere` (dez/25: 2.199 / 1.118 / 852; out/26: 4.967 / 1.869 / 1.293), que refaz a conta das linhas cruas por outro caminho. `_confere_mes.py` (coleta de 19/11, 111 consultas em 168 s, nenhum pacote acima de 123 KB): out/26 e mar/26 exatos, nov/26 finalizados exato; nov/26 ativos com os mesmos veículos e eventos e alguns status andando (eventos abertos: 1.013 × 971 ativos minutos depois) |
| **Tamanho** | HTML de 2,6 para **5,4 MB** — o grosso são os 139 mil pares evento × loja dos 12 meses. Montar Painel enxuto 56,5 KB (teto 56 KB da API: 57.344 bytes) depois de levar o dicionário dos avisos (`TEXTO_AVISO`) para a **Peças da Página** (`_divide.js`); Página 55,9 KB, Tema 54,6 KB. **Folga curta nos três** |
| **Diário** | Não muda de tela. As partes de `negs` (14 → 16) e `veiculos` (7 → 8) subiram: com a base de hoje os pacotes passavam de 130 KB (140 e 132 KB) |
| **Provas** | 112 (eram 104): as do Mensal e das metas refeitas no desenho novo, mais Total = Ativos + Finalizados, dias = Diário, evento escolhido = linha da tabela, meta ajustada refeita do cru, situação e datas, evento de dois canais, a planilha antiga lida para todos os canais |
| **Envio** | `python monta_envio.py`: quatro `update_workflow` de um nó cada (Montar Consultas 21 KB, Peças do Tema 54 KB, Peças da Página 56 KB, Montar Painel 57 KB), sem mudar a estrutura. Antes de publicar, o Thomas sobe a planilha nova em `Comitente - Metas/`. **Não enviado** — espera o ok. Voltar atrás: `restore_workflow_version` para a `01e3c4e9` |
| **24/11: a nota do buraco** | Visto na tela em 23/11: a nota do access_logs (fev e mar/26) aparecia também nos **Dias do mês**, onde não se aplica. Agora cada gráfico segue a sua escala: nos 12 meses, os meses com buraco; nos dias, só quando o próprio mês de referência tem buraco (mar/26: "20 de 31 dias"). Conferido no navegador: nov e out/26 sem nota nos dias, mar/26 com. A prova da situação dos eventos passou a usar o "agora" da coleta (o de hoje marcava o KOVI de 20/11 como finalizado). 112 provas. Peças da Página 56.295 bytes — **folga de 1 KB** para o teto |
| **24/11: coluna Fim e ordenação** | Pedido do Thomas: "adicione uma coluna com a data do fim do evento na tabela de eventos, e permita a ordenação por colunas". **Fim** (dd/mm/aa hh:mm) logo depois do nome. Todo título de coluna ordena: clique ordena, de novo inverte; número começa do maior, nome e fim do menor; vazio vai para o fim; o empate fica na ordem de sempre (ativos primeiro, depois veículos), que é a de quando nada foi clicado. O termômetro ordena pelo % do indicador; a Meta ajustada, pela do evento. Conferido no navegador (as dez colunas, as duas direções, filtro pelo evento com a ordem mantida). Abaixo de 900 px o cabeçalho some (layout de celular) e a tabela fica na ordem de sempre. **Tamanho:** a Peças da Página passou do teto, e o `TEXTO_AVISO` foi dela para a **Peças do Tema** (`_divide.js`; o Montar Painel lê `PECAS.TEXTO_AVISO`). Tema 56.933, Página 55.781, Montar Painel 57.056 bytes — **folga total ~2,3 KB**; a próxima mudança grande pede um quarto nó. 112 provas |
| **24/11: escolhas confirmadas** | O Thomas confirmou ("podem ficar") as quatro marcadas "(minha)" nesta seção: o veículo conta pelo evento dono no mês (o canal também); evento de dois canais leva a média das metas; base pequena = comitente no canal → categoria no canal → categoria; lojistas do Mensal só nos eventos do mês |
| **24/11: a meta ajustada de cada evento** | Pedido do Thomas: "na tabela de eventos inclua a meta ajustada compensando os eventos anteriores no mês". Escolhas dele: **anterior = o evento do mesmo grupo que terminou antes deste abrir** (os concorrentes dividem o que falta), e a nova entra **no lugar** da coluna. Por grupo, com os donos do mês: `(meta × veículos do mês − realizado nos anteriores) ÷ (veículos do mês − veículos dos anteriores)`, entre 0% e 100%; a do evento é a média dos grupos dele, pesada pelos veículos. O primeiro evento do mês leva a meta do mês; o **finalizado também tem a sua**. A etiqueta do topo ("Meta ajustada dos ativos") segue com a conta de 19/11, a do grupo hoje. Em nov/26 (coleta de 19/11): 163 de 166 eventos com meta ajustada; os LM de 18–19/11 com 34,4% para uma meta de 37,4% (os anteriores passaram da meta), enquanto a etiqueta marca 37,6% (ela desconta também os finalizados que correram junto). Prova refeita do cru por outro caminho: a compensação fecha em cada evento × grupo, sem anterior = meta do mês, a do topo e os filtros. 112 provas. **Montar Painel 57.086 bytes: folga de 258 bytes** (a Peças do Tema tem 2,4 KB livres, se precisar mudar algo de lugar) |
| **24/11: Diário escondido, situação no topo** | Pedido do Thomas: "oculte a página diário, substitua o filtro de navegação pela opção eventos ativos, finalizados" — e, na resposta, "não existe novo, é ativo/finalizado/todos". As abas Diário/Mensal saíram do topo; no lugar, **Eventos: Ativos · Finalizados · Todos**, nascendo em **Ativos** (o "Total" virou "Todos" e saiu da gaveta). Não é filtro da gaveta: não conta no número da aba nem sai no Limpar. O Diário segue no HTML, escondido (`trocaAba('dia')` o traz de volta), e os termos só dele saem do glossário da página (`SO_DIARIO`). No celular o rótulo "Eventos" some para o título caber. A regra de canal, situação e datas virou uma função só, `evPassaF`, usada pelo `calculaMes`, pela tabela de veículos e pelo filtro de evento |
| **24/11: meta do evento** | Pedido do Thomas: "além da meta mensal teremos a meta do evento, que é o % que temos que atingir no evento para atingir a meta mensal considerando o volume e as vendas dos eventos finalizados; deve aparecer ao selecionar eventos ativos e na tabela de eventos". É a conta de 19/11 (a da etiqueta), por grupo: `(meta × veículos do mês − realizado nos finalizados) ÷ veículos dos ativos`, entre 0% e 100%. **Substitui a meta ajustada da manhã** (a compensação só pelos que terminaram antes de cada evento abrir saiu). Onde aparece: **tabela de eventos** (coluna Meta do evento, verde com o evento na meta do evento ou acima, vermelha abaixo; finalizado com traço; etiqueta "Meta do evento dos ativos"); **com Ativos**, no cartão Vendidos ("Meta do evento 24,2% · do mês 21,8%" em nov/26, coleta de 19/11) e nos cartões por comitente (título, traço da rosca, reta da área e luz). O gráfico de veículos ativos segue com a meta do mês. Conta só os veículos já em eventos do mês: evento que abre depois muda a meta dos ativos. Prova refeita do cru: a conta fecha a meta do mês em cada grupo, cartões, comitentes, tabela e etiqueta, finalizado sem meta, Ativos = Todos e os filtros não a mudam |
| **24/11: tabela de veículos do Mensal, com Exportar** | Pedido do Thomas: "inclua a tabela de veículos semelhante ao diário com opção de exportar". O Mensal só tem contagens; o veículo um a um vem do **dado do Diário (31 dias)**: `calculaVeicMes` roda o `calcula` nos dias do mês de referência dentro da janela e filtra com as regras do Mensal (sem evento, o veículo pelo dono no período, se o evento dele passa em canal, situação e datas; com evento, os veículos dele; comitente pela negociação, categoria pelo veículo). Os eventos e comitentes das duas listas casam pelo id (`D.ev_mes`, `D.com_mes`). Mesmas colunas, busca e ordenação do Diário; **Exportar CSV** baixa todas as linhas do recorte (com a busca, na ordem da tabela) em CSV para o Excel (`;`, vírgula decimal, BOM). Mês corrente inteiro; o anterior só a parte dentro da janela (nota na tabela); os mais antigos sem tabela. **Prova: a tabela tem os mesmos veículos do cartão do mês** em Todos, Ativos, Finalizados, canal, comitente, categoria, evento e data (nov/26: 4.550 em Todos, 2.526 em Ativos, 2.024 em Finalizados) |
| **24/11: tamanho** | O `_enxuga.js` passou a tirar também a **indentação** (~8 KB nos três nós; sem crase nos nós, nenhum texto atravessa linha). Com tudo acima, três nós seguem bastando: Tema 56.873, Página 54.678, Montar Painel 55.613 bytes (teto 57.344). 116 provas |
| **24/11: enviado ao rascunho** | Com o ok do Thomas ("pode mandar"), os 6 nós Code foram ao n8n por `update_workflow`: os 4 de `n8n/_envio/` e mais Abas das Metas e Virar Arquivo, que só perderam a indentação. `_confere_n8n.py`: **md5 idêntico nos 6**. Versão **`279a3a1f` publicada** em 24/11, depois de o Thomas subir a planilha de metas nova (só mensal, por whitelabel) em `Comitente - Metas/`. **Rodada 70725 (à mão, 24/11 12:30) sem erro**: HTML de 5,3 MB no SharePoint, sem aviso de metas (planilha nova lida); na página, Ativos de nov/26 com 13 eventos e 2.250 veículos (tabela = cartão), Vendidos com meta do evento 20,5% contra 20,8% do mês, etiqueta 31,5%, sem erro no console. O workflow só guarda execução com erro (`saveDataSuccessExecution: none`): rodada de hora em hora que deu certo não aparece na lista. Voltar atrás: `restore_workflow_version` para a `01e3c4e9` |
| **25/11: removidos fora do Mensal** | Pedido do Thomas: "retire os veículos removidos e remova a quantidade com oferta dos cartões do mensal". Escolhas dele: os removidos **saem das contas** (não só da tela); as **metas ficam como estão** (Thomas, 25/11: "mantenha as metas como estão"), então a planilha e o `gera_metas.py` seguem com os removidos na base — o realizado do Mensal, sem eles, sai um pouco acima do que a mesma meta mediria com eles. Regra: a **negociação** suspensa (8) ou cancelada (10) não existe para o mês, em todas as consultas do mês (`mes_ev`, `mes_dia`, `mes_lojd`, a escolha do dono e a estreia, `NEG_DO_EVENTO` no Montar Consultas); o veículo segue pelas outras negociações dele no mês e só some se todas foram removidas. **(minha)**: a 1ª versão tirava o veículo quando a última negociação do mês era removida e deixava os dias incoerentes com o mês (novos 3.019 nos dias contra 2.613 no mês); cortar a negociação fecha mês, dias, eventos e lojas. Tela: saiu o cartão Removidos (seis cartões, `.g6`, três por linha abaixo de 1.600 px), as linhas **Com oferta** e **Removidos** dos cartões por comitente (a quantidade segue embaixo da rosca), a coluna Removidos da tabela de eventos; a tabela de veículos do mês usa o Diário com `sem_rem` (a mais recente das negociações não removidas). O **Diário não mudou** (segue com removidos). Medido e descartado: o `gera_metas.py` com o mesmo corte daria metas de 0 a +3 p.p. (Banco Volkswagen S.A. Leves 92,3% → 95,4% com oferta) e tiraria a linha 65 · Banco Toyota (108442); os 11 meses fechados bateram veículo a veículo com o painel. 117 provas. Com o ok do Thomas ("pode enviar"), os 4 nós Code (Montar Consultas, Peças do Tema, Peças da Página, Montar Painel) foram ao rascunho por `update_workflow`, um por subagente; `_confere_n8n.py`: **md5 idêntico nos 6 nós Code**. Versão **`7274585b` publicada** em 25/11 ("publicar e rodar"); rodada manual 71033. Voltar atrás: `restore_workflow_version` para a `279a3a1f` |
| **26–27/11: tabela de veículos do Mensal nos 12 meses** | Pedido do Thomas: "na tabela de veículos não tem os veículos anteriores a 27/10, adicione todos para quando selecionar os últimos meses". Escolha dele: **uma linha por veículo e evento**. A tabela deixou o dado do Diário (31 dias) e passou a ter consultas próprias no Montar Consultas: **`mes_pares`** (de cada evento × veículo dos 12 meses, a negociação mais recente no evento sem as removidas — a mesma do `o_` do `mes_ev` —, com comitente, status, VMV, FIPE, lojas que abriram o anúncio no evento, lances, lojas que deram lance, maior lance, compradora e valor; base 36, uma linha por evento, 100 partes por `e.id`), **`mes_veics`** (os veículos desses pares, as colunas do Diário, 45 partes) e **`mes_lojas`** (nomes das compradoras). O Montar Painel escolhe o **dono de cada mês** com a regra do cartão (fim do evento, depois o id da negociação, que não vai para o HTML) e confere: pares por evento-mês = `o_[0]` e donos = `d_[0]` (aviso `mes_par_difere`). Na página, `calculaVeicMes` lê `D.mes.pv`/`veics`/`lojas`: **sem evento**, um veículo por linha com os números do **evento dono**; **com evento**, os veículos dele com os números dele — e agora também com canal, situação e datas (`evPassaF`), como o cartão. Todo mês tem tabela, o corrente também; a nota passou a ser a do buraco do access_logs (fev e mar/26). `D.ev_mes` e `D.com_mes` saíram. **(minhas)**: os números da linha sem evento são os do dono (antes somavam as negociações do período); o mês corrente também usa o dado novo. **Partes** (medido em 27/11): pares por evento com 60 partes chegavam a 135 KB (os eventos grandes caem juntos; o maior sozinho tem 37 KB); cortar pelo veículo iguala as partes mas cada uma leva ~3,5 s (passa por todos os eventos) contra 0,4 s, então ficou por evento com **100 partes, maior 100,3 KB**; veículos com 30 partes iam a 137 KB, **45 partes, maior 91,8 KB**. **257 consultas** (eram 111), 225 s no banco pela conexão direta, a mais lenta 5,1 s. **HTML 12,4 MB** (era 5,5). Nós: Tema 57.255, Página 56.346 (a `calculaVeicMes` foi para ela pelo `_divide.js`), Montar Painel 56.494 bytes — **a folga do Tema é de 89 bytes**. Provas novas: nos 12 meses a tabela fecha com o cartão (veículos, vendidos, com oferta, com acesso, valor) em vários recortes; com evento, com o cartão de cada evento em três meses; sem evento nenhum veículo repete, nenhum removido. **117 provas**. Visto no navegador: dez/25 2.192 veículos, fev/26 1.888 com a nota de acessos (5 de 28 dias), ago/26 2.826. Com o ok do Thomas ("pode mandar", 27/11), os 4 nós Code (Montar Consultas, Peças do Tema, Peças da Página, Montar Painel) foram ao **rascunho** por `update_workflow`, um por subagente, em série; `_confere_n8n.py`: **md5 idêntico nos 6 nós Code**. Com o ok dele ("publicar e rodar"), versão **`ea0d18dd` publicada** em 27/11; **rodada manual 71310 sem erro** (10:17–10:22, 4 min 47 s, com as 257 consultas). O HTML não foi conferido no SharePoint nesta sessão (o conector do Microsoft 365 foi barrado pelo acesso condicional da empresa). Voltar atrás: `restore_workflow_version` para a `7274585b` |
| **27/11: a venda só no mês em que o evento termina** | Achado na validação contra os fechamentos (banco cru × painel, `indicadores.md`): a venda em evento que atravessa a virada do mês contava como vendida **nos dois meses** (161 veículos de dez/25→jan a set→out). Pedido do Thomas: "Sim, corrigir" (contar a venda só no mês em que o evento termina). No mês de antes, o evento ainda estava aberto quando o mês fechou: o vendido conta como **Ativo** (status 1), sem valor nem comprador; o **com oferta segue** com ele (`sto`, o status de verdade). Onde: `mes_ev` (status efetivo e `dp` = evento termina depois do mês), `mes_dia` (`fvk` só com o fim no mês; `fvo` para o com oferta), `mes_lojd` (comprou só no mês do fim; oferta vencedora de antes do mês conta no dia 1) e a `calculaVeicMes` (campo `sv`). **(minha)**: os publicados seguem contando em todo mês em que o evento esteve aberto, e o lojista que comprou também muda de mês. Vendidos jan–set (todos os comitentes, coleta de 27/11): 8.598 → **8.464**; banco cru 8.533 (a diferença que sobra são removidas, canais e o evento dono); set = banco cru (1.024). Prova nova: evento na virada sem vendido nem valor antes do mês do fim, no cartão e na tabela. **118 provas**. Página 56.478 bytes. Com o ok do Thomas ("Publicar e rodar"), Montar Consultas e Peças da Página foram ao rascunho; `_confere_n8n.py`: md5 idêntico nos 6 nós Code; versão **`a5f6f596` publicada**, **rodada manual 71403 sem erro** (14:59–15:04). Voltar atrás: `restore_workflow_version` para a `ea0d18dd` |
| **27/11: validação contra os fechamentos** | `valida_fechamentos.py <pasta> --xlsx validacao-fechamentos-2026.xlsx` (fora do git): por mês × comitente, planilha (sem venda direta e lista da LM e da Creditas), **banco cru** (`sql/banco-cru.sql`) e **banco com filtros** (as regras do painel, `sql/banco-regras-do-painel.sql`), com as diferenças contra a planilha em fórmula, numa tabela só (aba Comparação), um Resumo por mês (SUMIFS na tabela) e a aba **Filtros** (o que cada fonte conta e o que saiu da planilha por mês). Desde 30/11 o painel não vai ao xlsx: é igual ao banco com filtros, e o script confere. As consultas são lidas dos arquivos. O banco com as regras dá o painel em todas as 135 linhas de jan–set. Números em `indicadores.md` |
| **30/11: os testes fora** | Pedido do Thomas: "remova os testes". **Loja de teste** = nome com "teste" (a regra do `gera_metas.py` e da Fenauto): sai como **comitente** (a negociação do anúncio dela não existe, `NEG_REAL`) e como **lojista** (acesso, lance, login e a lista de lojas, `SEM_TESTE`). **Evento de teste** = nome com "teste" ou com negociação e nenhuma de comitente de verdade (`EVENTO_REAL`): os deploys do 620. **Treinamento e demonstração também** (Thomas, 30/11: "Sim, tirar também"), pelo nome do evento ("treinamento", "demonstra"): 7 eventos nos 12 meses, de comitente de verdade (Associados, C6 Auto, SETCESP); o nome de LOJA não entra nessa regra ("S ROCHA TREINAMENTOS" compra e segue). Vale no Diário e no Mensal, em toda consulta; a estreia do veículo (`e2`, `an2`) segue olhando a vida inteira dele **(minha)**, e a venda a loja de teste seguiria venda (nenhuma nos 12 meses). O `sql/banco-regras-do-painel.sql` ganhou a mesma regra. Quanto pesava: `indicadores.md` (30/11) — o grosso no valor vendido, R$ 4,26 mi em 30 vendas de teste. **Coleta de 30/11 14h25** com as consultas novas: nenhum nome com "teste" na página, a queda de dez/25 a out/26 igual à estimada, e o custo isolado de 0 a +10% (a mais pesada, `mes_dia_p11`, 6,9 s; teto do MCP ~16 s; números no `indicadores.md`) |
| **30/11: os veículos que faltam para a meta** | Pedido do Thomas: "inclua ao lado da meta nos cartões e tabela de eventos a quantidade de veículos que faltam pra atingir a meta". `falta(x, m, n)` = meta × base − realizado, para cima; 0 vira "na meta". **Cartão Vendidos** (e Com oferta no Diário): "Meta 30,6% · faltam 781 veículos · ▼ …", contra a meta que o cartão mostra (do mês, ou do evento com Ativos). **Cartões por comitente**: "meta 37,0% · faltam 593" no título. **Tabela de eventos**: coluna **Faltam** depois da Meta do evento, ordenável, contra a meta do evento sobre todos os veículos do evento (finalizado, "—"). Mês ou dia passado: "faltaram" **(minha)**. A grade da tabela tinha uma coluna sobrando desde 25/11 (o termômetro caía numa estreita): agora são dez, e o título da coluna quebra linha ("Não vendidos" estourava em 1.100 px). Glossário: Faltam e os testes no Evento no mensal. Provas: o realizado mais os que faltam chega à meta e com um a menos não chega, em nov e out, Todos e Ativos, eventos e comitentes |
| **30/11: quarto nó, a Peças do Texto** | Com as duas mudanças os nós passavam do teto (Tema 57.698, Página 57.408 para 57.344). O `_aplica-modelo.js` compacta mais o tema (sem espaço depois de `:` `;` `,` `{`; 682 bytes) e o `_divide.js` faz **quatro** nós: **Peças do Texto** (glossário e textos dos avisos, 16,4 KB) entre a Peças da Página e o Ler Carteira, e a `calculaVeicMes` foi da Página para o Tema (`VEIC`). Tema 42.322 · Página 55.713 · Texto 16.410 · Montar Painel 56.553 bytes. `build_wf.py` (14 nós), `_confere_n8n.py` (7 nós Code) e `monta_envio.py` (`ops-1-estrutura.json`: tira Página → Carteira, põe o nó e religa; depois Montar Consultas, Tema, Página e Montar Painel). **122 provas, 122 ok** com a coleta de 30/11 15h26. Duas provas antigas dependiam da hora e da janela e foram refeitas: "Ativos do mês corrente = Diário de hoje" passou a contar só os eventos de hoje que não fecharam (o Outlet Netcarros fechou às 13h e o cartão do Diário conta pelo dia), e "dias do mês × Diário" pula o acumulado nos dias com evento aberto antes do piso do Diário (os feirões LM de 30/10 18h, com o piso em 31/10). A prova do dado leu errado o nome do evento do Diário (`e[0]` num objeto) até a correção do mesmo dia. Conferido no navegador a 1.600, 1.100 e 375 px. **Enviado ao rascunho** com o ok do Thomas ("Pode mandar", 30/11), com todas as mudanças de 30/11 abaixo: os 5 envios de `n8n/_envio/`, um por subagente, em série; `_confere_n8n.py`: **md5 idêntico nos 7 nós Code**, 14 nós, Peças da Página → Peças do Texto → Ler Carteira. Com o ok dele ("Publicar e rodar"), versão **`a0888812` publicada** em 30/11; **rodada manual 71843 sem erro** (16h19–16h26, 7 min 11 s — mais lenta que os ~5 min de 27/11, como a coleta local). O HTML não foi visto no SharePoint (acesso condicional). Voltar atrás: `restore_workflow_version` para a `a5f6f596` |
| **30/11: só a meta de vendas, acima da barra** | Pedido do Thomas: "coloque a meta e diferença acima da barra alinhado à direita do cartão Vendidos, remova a meta de ofertas, vamos trabalhar somente com meta de vendas por enquanto". **Cartão Vendidos** (Mensal e Diário): o percentual e a linha da meta (meta, faltam, ▲▼ p.p., do mês) dividem uma linha (`.kpi-linha`) antes da barra, a meta à direita; no cartão estreito ela desce para a linha de baixo, ainda à direita e acima da barra. **Meta de com oferta fora da tela**: `CAMPO_META = { venda: 'mv' }` — com o indicador Com oferta, nada de meta (cartão Com oferta do Diário, rosca, reta, luz, linha do gráfico, Meta do evento e Faltam); com Vendidos, tudo como antes. A conta da meta de com oferta segue no `calculaMes` e na planilha (volta com `oferta: 'mo'`). 123 provas. **Ajuste no mesmo dia** (Thomas: "abrir em Vendidos; coloque na mesma altura do KPI sem o texto, somente indicador, Meta acima, com a mesma fonte do volume e diferença abaixo com a fonte do percentual"): o **indicador nasce em Vendidos**; o cartão Vendidos tem o volume à esquerda e a **meta à direita na mesma linha e na mesma fonte** (`.kpi-duo`), e embaixo o percentual à esquerda e a **diferença em p.p. à direita**; o nome da meta (do evento ou do mês), os que faltam, a meta do mês e a cobertura ficam no balão **(minha: os que faltam saíram do cartão, seguem nos cartões por comitente e na tabela)**. Conferido a 1.600 e 375 px |
| **30/11: sem o mês anterior, Todos no topo, rótulo "meta"** | Pedido do Thomas: "retire o mês anterior dos cartões de bignumbers e mantenha a opção Todos em eventos como padrão, adicione apenas o texto meta na meta de vendidos". O **Mês anterior** saiu do pé dos cartões do Mensal (Ativos, Em análise, Vendidos, Valor vendido e Não vendidos); o Ativos ficou sem pé. **(minha)**: no Valor vendido ficam a variação em % e a Diferença em reais contra o mês anterior — só o valor dele saiu. A situação **Eventos nasce em Todos** (era Ativos desde 24/11): com Todos, o cartão Vendidos mostra a meta do mês; com Ativos, a meta do evento. A meta do cartão Vendidos ganhou o rótulo **"meta"** pequeno, na fonte do percentual, antes do número. 123 provas; conferido a 1.600 px |
| **30/11: a meta dos cartões por comitente, enxuta e à esquerda** | Pedido do Thomas: "ajuste o texto da meta dos cartões de comitentes somente com as informações necessárias alinhado à esquerda". A linha acima da rosca e da área era "% vendidos · meta do evento 17,4% · faltam 350", centralizada; agora é **"meta 17,6% · faltam 351"**, à esquerda, alinhada com o nome do comitente, o número em destaque. **(minha)**: saiu o nome do indicador (está no topo e na nota acima dos cartões) e o "do evento"/"do mês" foi para o balão; com Com acesso ou Com oferta (sem meta) a linha fica vazia e guarda a altura. 123 provas; conferido a 1.600 px |
| **30/11: ▼ -x no lugar de "faltam x"** | Pedido do Thomas: "substitua o texto faltam x por ▼ -x com regra de cor". Nos cartões por comitente: **"meta 17,6% · ▼ -351"** em vermelho quando faltam veículos; **(minha)** na meta ou acima, **"▲ +y"** em verde com os veículos acima dela ("▲ +0" exatamente na meta). Mesma conta do `falta()` (`difVeic`); o balão diz "faltam 351 veículos (▼ faltam, ▲ acima da meta)". O cartão Vendidos e a coluna Faltam da tabela não mudaram. Visto: nov/26 todos em vermelho; set/26 6 de 18 em verde, jan/26 6 de 8. 124 provas |

## 18/11 (tarde) — Valor vendido em cartão próprio no Mensal

Pedido do Thomas: "Transfira o valor das vendas e comparação com o mês
anterior para outro cartão no painel mensal".

| | |
|---|---|
| **Cartões** | Sete: o **Valor vendido** entra depois do Vendidos (grade `.g7`: 7 na linha, depois 4 + 3, 2, 1). O número grande é a soma das ofertas vencedoras do mês; embaixo, a variação em % contra o mês anterior (▲ verde, ▼ vermelho), a diferença em reais e o valor do mês anterior. O pé do Vendidos perdeu o Valor e manteve Aguardando, Vendido e Mês anterior (contagem), como os outros status. O Diário não muda |
| **Provas** | 104, a dos cartões agora com sete, o `km-vr` e sem o `km-vd-rs`. Tela conferida a 1800 px (sete na linha, nada cortado) e a 1024 px (quatro) |
| **Envio** | Três nós (Peças do Tema, Peças da Página, Montar Painel); o Montar Consultas não mudou. md5 dos 6 nós Code conferido, versão **`01e3c4e9`** publicada em 18/11. Voltar atrás: `restore_workflow_version` para a `27691b29` |

## 18/11 — Mensal sem o cartão Com oferta e só com eventos fechados

Pedido do Thomas: "Na visão mensal do painel de eventos remova o cartão do
veículos com ofertas, e mantenha somente eventos fechados na análise".
Vale por cima do que as seções de 06/11 e 17/11 dizem do Mensal.

| | |
|---|---|
| **Cartões** | Seis: Eventos, Ativos, Em análise, Vendidos, Não vendidos, Removidos (grade `.g6`: 6 na linha, depois 3 + 3, 2, 1). O Com oferta saiu do topo; o indicador Com oferta segue no gráfico, na rosca e na linha de status dos cartões por comitente, com a meta |
| **Evento fechado** | `events.status = 0` **e** `finish_date_event` antes de agora (hora de Brasília), as duas coisas, em toda consulta do Mensal (`mes_veic`, `mes_loj`, `mes_eventos`, `mes_comitentes`; constante `FECHADO` no Montar Consultas). Nenhuma das duas condições sozinha separa os fechados (medição e números do run 69842 em `context/banco-de-dados/projetos/painel-eventos-cars2you/indicadores.md`). O mês corrente mostra só os eventos que já fecharam. **O Diário não muda** |
| **Provas** | 104 (a nova: o recorte em toda consulta do mensal e em nenhuma do diário). `_confere_mes.py` usa o mesmo recorte |
| **Medido** | Run manual 69842 (18/11 12:11, versão `27691b29`, sem erro): nov/26 caiu de 1.712 ativos para 6; tabela dos 12 meses no `indicadores.md`. Não medido (sem VPN): se todo evento antigo dos 12 meses está em `status = 0` |
| **Envio** | `python monta_envio.py`: quatro `update_workflow` de um nó cada (Montar Consultas 17 KB, Peças do Tema 52 KB, Peças da Página 47 KB, Montar Painel 48 KB), sem mudar a estrutura. Versão **`27691b29`** publicada (md5 dos 6 nós Code conferido). Voltar atrás: `restore_workflow_version` para a `f5f2c1c8` |

## 16/11 — respiro entre os visuais

As abas Diário e Mensal (`#v-dia`, `#v-mes`) eram blocos e não repassavam o `gap` da página: os visuais
saíam colados (0 px). Viraram coluna flex com `gap:var(--gap)` (16 px), medido na tela nas duas abas.
Mudou só o Peças do Tema; versão **`a3751072`** publicada, md5 dos 5 nós Code conferido. 91 provas.
