# 🧠 Mapa Raiz — Work Brain do Thomas

## Como navegar

| Pasta / arquivo | O que tem | Quando consultar |
|---|---|---|
| `estado-atual.md` (raiz) | **Painel vivo do dia** — frentes quentes, decisões em aberto, cobranças, alertas, compromissos. Mantido pelo `/salve`. | **Sempre no boot** — é o que o `/cerebro` lê pra montar o panorama |
| `context/` | Quem sou: empresa, papel, produtos, stakeholders | **Sempre** — leitura inicial |
| `context/banco-de-dados/` | **Conhecimento acumulado sobre os bancos**, em dois níveis: `plataforma/` (esquema, domínios, acessos, qualidade, receitas de SQL) e `projetos/` (definições, indicadores e palavras-chave de cada estudo) | **Antes de abrir o banco** — a resposta já pode estar escrita. Não ler no boot |
| `subjects/` | **Frentes de trabalho ativas** | Trabalhar numa frente — atualizar histórico, ver decisões |
| `memory/` | Estado vivo: sessions, decisions, inputs (meetings, jira, whatsapp, outlook, dailies) | Retomar contexto recente, detectar contradição |
| `inbox/` | Captura rápida — processar e mover depois | Algo que ainda não tem lugar |
| `automations/` | Automações reais: flows n8n documentados, scripts, estado (JSON), crons | Mexer/debugar uma automação, entender o que roda sozinho |
| `automations/bancos/` | **Acesso direto aos bancos** (Cars2You e Dealers): conexão, runner somente-leitura, gerador de schema | Consultar banco fora do n8n |
| `automations/precificacao/` | O estudo de precificação sobre as duas bases | Mexer no estudo |
| `automations/precificacao/conservacao/` | **Estudo de conservação** (03/12): classe de conservação lida do laudo × faixa de deságio esperada, leves sem moto, só vendas disputadas (3+ lojas), 3 anos, Cars2You e Dealers. Fase 0 feita: 21.391 laudos em PDF (FIPE do veículo como reserva); Fase 1 (coleta e OCR do Windows) em curso. Página `dados/clusters-conservacao.html` (fora do git): classes A–E pelo índice aditivo, vendas de 2026 e estoque contra a faixa, e a **cascata de detratores** (veredito → lataria → lanternas, nível 0 ajustado com o laudo; empata no erro e separa mais as classes, 03/12). Também a amplitude de cada detrator dentro do mesmo modelo (`mesmo_modelo.py`) e a **cascata na ordem dessa tabela** (`cascata_tabela.py`): com o veredito na frente, empata com o aditivo nas vendas de 2026 e dá o **deságio sugerido** da página, com a faixa como detalhe. Página resumida `dados/clusters-resumo.html` (`monta-resumo.js`): clusters + valor sugerido × venda de 2026, dispersão com faixa de ±10% e troca de modelo. Contra o modelo G (`compara_g.py`): nas mesmas vendas, re-treino mensal + patamar só das disputadas + variáveis do G empatam com os 72%. Números em `context/banco-de-dados/projetos/precificacao/indicadores.md` | Mexer no estudo de conservação |
| `automations/precificacao/desagio/` | **Modelo de deságio** (03/12, do zero): gradient boosting treinado nas vendas disputadas com laudo lido (dados do veículo, do anúncio e do laudo; `extrai.py` busca no banco), cobrado em 2026 com re-treino mensal (**70,3% a ±10%** nas disputadas, contra 49,7% do VMV), deságio previsto e valor sugerido do estoque com a faixa provável, e **cluster de conservação** pelo efeito do laudo (deságio − deságio com os defeitos consertados, em 9 blocos por Shapley) com a justificativa por carro. `indicadores_veiculo.py` mede com e sem idade, km, km/ano e UF. Página `dados/desagio.html` (fora do git). **Em produção (03/12): relatório Estoque e precificação** em duas abas (estoque publicado, futuro e só cadastrado com valor sugerido e cluster; avaliação nas vendas dos últimos 6 meses e explicação), `dados.py` → coleta de laudos novos → `producao.py` → `monta-relatorio.js`, tudo incremental; `roda-diaria.ps1` envia ao Receber Estudos (`Estudos/estoque-precificacao.html`); **no ar desde 04/12**: tarefa do Windows às 7h e no logon (desde 07/12) e chave no n8n (versão `630794de`). Números em `context/banco-de-dados/projetos/precificacao/indicadores.md` | Mexer no modelo de deságio do estoque |
| `automations/n8n-sdk/rel-veiculos/` | **Radar de Estoque** — o relatório de veículos em evento × lojas compradoras. A pasta ainda tem o nome antigo. Desde 25/11, **categoria é porta**: categoria 0 zera a aderência do par (run 70911). **Especificação da aderência** para implementar fora (09/12): `especificacao-sistema.md`, só regras e fórmulas | Mexer no Radar |
| `automations/n8n-sdk/painel-eventos-c6/` | **Painel de Eventos C6** — eventos do WL 43 (abertos + 30 dias), veículos, ofertas, rankings de representantes (GN/GP das tabelas de dados do C6, por CNPJ, pelo nome) e de lojas, funil de ativação, acessos por dia e hora, pátios, score de veículo, filtros em gaveta. Workflow `0Ndif0UK2UjTfaIN` (projeto Cars2You), 7 consultas empacotadas em JSON, HTML no SharePoint | Mexer no painel do C6 |
| `automations/n8n-sdk/painel-eventos-fenauto-c6/` | **Eventos Fenauto C6** — cópia do Painel de Eventos C6 **sem representante** (GN/GP, carteira, gerentes) com o C6 à esquerda e a logo da Fenauto no centro do topo, no lugar do título. Mesmo recorte do C6 (WL 43), mas loja nova só com cadastro nos dias do evento; filtro de Data em botões numa linha acima do funil (cadastros, acessos e negociações do dia); ranking de lojas sem pontuação, abaixo dos acessos por hora; logo da Fenauto preta no claro; abre no escuro. Em 09/11: logo **C6 Auto** à esquerda, título no centro, Fenauto à direita, só eventos com "Fenauto" no nome. Em 12/11: novos lojistas pelo grupo (69 e 146), novos e reativados separados, vendidos com a vencedora sem loja e cada veículo contado uma vez; 295 provas. Em 16/11: janela fixa de 09 a 13/11. **Vai ao n8n pela Rotina Fenauto** | Mexer no painel da Fenauto |
| `automations/n8n-sdk/painel-eventos-fenauto-cars2you/` | **Mega Evento Fenauto (Cars2You)** — irmão do Eventos Fenauto C6 com a identidade da Cars2You (`tema.css` sem a camada do C6): logo da Fenauto à esquerda, título e subtítulo à direita, eventos do **C6 e do IGA da semana corrente** (seg a dom, anda sozinha), **filtro de evento em botões** acima da Data, loja nova = cadastro pela campanha da Fenauto (`user_profiles.register_form_value`) num dia do evento. Em 09/11: só eventos com "Fenauto" no nome. Em 12/11: novos pelo grupo de cada operação, novos e reativados separados, vendidos com a vencedora sem loja e cada veículo contado uma vez; 341 provas. Em 16/11: janela fixa de 09 a 13/11. **Vai ao n8n pela Rotina Fenauto**. Números em `context/banco-de-dados/projetos/mega-evento-fenauto/indicadores.md` | Mexer no painel da Fenauto com a cara da Cars2You |
| `automations/n8n-sdk/painel-eventos-fenauto-iga/` | **Mega Evento Fenauto (IGA)** — o Mega Evento Fenauto (Cars2You) com a **identidade do IGA** (`tema.css` + `tema-iga.css`) e **só os eventos do IGA** (os que alvejam o WL 43 ficam fora): logo do IGA à esquerda, título e subtítulo no centro, a logo da Fenauto (com a Cars2You) à direita, botões de tema e de avisos numa linha logo abaixo do cabeçalho. Mesmas regras e cálculo do irmão; em 09/11, só eventos do IGA com "Fenauto" no nome, no mês corrente. Em 11/11 ganhou o cartão de lojistas por região. Em 12/11: novos pelo grupo 148, novos e reativados separados, vendidos com a vencedora sem loja e cada veículo contado uma vez; 323 provas. Em 16/11: janela fixa de 09 a 13/11. **Vai ao n8n pela Rotina Fenauto** | Mexer no painel da Fenauto com a cara do IGA |
| `automations/n8n-sdk/rotina-fenauto/` | **Rotina Fenauto** — os três painéis da Fenauto (Eventos Fenauto C6, Mega Evento Fenauto IGA e Mega Evento Fenauto Cars2You) num workflow só, `9CNN9FjRohxaRUZq` (projeto Cars2You), de hora em hora 9h-18h seg-sáb, publicando em `Fenauto_202611/` (subpastas `C6/` e `IGA/`, o Cars2You na raiz). Sem regra própria: `_divide.js` pega o `n8n/*.js` de cada painel, divide o Montar Painel em três nós (cada um < 56 KB para a API) e troca nomes e pasta; 64 provas de mesmo HTML; **desligada em 16/11**, congelada na semana de 09 a 13/11 (`JANELA_FIXA` nos três painéis, rodada 69497). Em 13/11 a versão publicada passou a ser a `2bc7c481`: a volta dos reativados só nas lojas do grupo, porque a consulta de lojas passava do prazo de ~16 s do MCP. A rodada 69211 saiu sem erro (histórico em `crons.md`). Antes de enviar pelo MCP, **fechar a aba do workflow no editor** | Mexer na rotina, ou depois de mudar um dos três painéis |
| `automations/n8n-sdk/painel-evento-exclusivo-c6/` | **Evento exclusivo C6** (02/12): cópia do Eventos Fenauto C6 com os eventos **24575, 24592 e 24594** pelo id (WL 43, janela fixa de 30/11 a 07/12), loja nova desde **01/12** (grupos 69 e 146, novos e reativados), logo da **Cars2You** no lugar da Fenauto (na tinta do C6) e o título "Evento exclusivo C6". **Workflow `Uz7RWNV8z4S97w5c`** no n8n (projeto Cars2You, Montar Painel dividido em 3 nós), **ativo de hora em hora das 9h às 18h até 07/12 16:00** (fim do 24594; depois para sozinho sem publicar, **despublicar em 08/12**); novos e reativados cortados no minuto do fim do evento; 302 provas; run 72294 ✅ e 72296 ✅ publicaram `Evento Exclusivo C6/evento-exclusivo-c6.html` (site N8N). Números em `context/banco-de-dados/projetos/c6/indicadores.md` | Mexer no painel do evento exclusivo do C6 |
| `automations/n8n-sdk/painel-eventos-cars2you/` | **Painel de Eventos Cars2You** — eventos dos 6 canais (4, 7, 43, 48, 62, 65) já abertos com fim nos últimos 30 dias. Cartões dos eventos ativos no dia por status (ativos, em análise, vendidos, removidos = inativos não vendidos), veículos ativos por dia com os novos (estreia) e a linha do % com acesso/oferta/venda, lojistas por dia (logaram, acessaram, ofertaram, compraram), tabela de veículos. Filtros: whitelabel, comitente, evento, responsável (carteira comercial, por CNPJ) e data. 43 consultas empacotadas, 2,6 MB. Em 03/11: cartões por comitente com rosca do indicador e Δ p.p., lista por evento, indicador no topo; cartões e lista filtram. Em 06/11: status em funil (com oferta ⊃ VMV atingido ⊃ vendidos, removidos à parte, sem cartão de sem oferta), gráfico acumulado no evento (cartão = gráfico em todo dia) e **aba Mensal** com 12 meses (agregados no SQL, 70 consultas). Também em 06/11: **metas** de % com oferta e % vendidos por comitente e categoria (Leves com motos, Pesados, Equipamentos, Não informada), da planilha `metas-painel-eventos.xlsx` (`gera_metas.py`, média dos 12 meses fechados, coluna Meta editável e revisada — teste e inativos de 3 meses fora, grupo de base pequena com a meta do comitente ou da categoria; vai para o SharePoint), nos cartões, no gráfico e nas roscas; **filtro de categoria**, cores dos cartões pela meta, linha do cartão com o indicador de cada dia e a meta como referência, indicador nasce em Com oferta. HTML, 91 provas, conferência contra o banco (dia e mês) e `.wf.ts` prontos; em 16/11, respiro de 16 px entre os visuais; em 17/11, **Mensal com os status do sistema** (Ativos, Em análise, Vendidos, Não vendidos, Removidos, com o Com oferta ao lado) e **metas com uma aba por mês** (`2026-11`, mensal e diária juntas, só Leves e Pesados; o painel usa a aba do mês de referência, mês sem aba usa a anterior) — versão `f5f2c1c8`; em 18/11, **Mensal só com eventos fechados** (status 0 e fim passado), sem o cartão Com oferta e com o **Valor vendido** em cartão próprio (variação contra o mês anterior) — versão `01e3c4e9`; em 19/11, **Mensal por evento** (eventos ativos de volta, filtros de evento e de datas de início e fim, gráficos nos dias do mês; planilha de metas só mensal e **por whitelabel**; 112 provas, HTML de 5,4 MB); em 24/11, **versão `279a3a1f` no ar** com o Mensal por evento, **Diário escondido** e **Eventos: Ativos · Finalizados · Todos** no topo, **meta do evento** (o % que os ativos precisam para o mês fechar na meta) e **tabela de veículos do Mensal com Exportar CSV** (116 provas, run 70725 ✅); em 25/11, **versão `7274585b`**: a negociação removida (8, 10) fora de todas as contas do Mensal, sem o cartão Removidos e sem as linhas Com oferta e Removidos nos cartões por comitente, metas mantidas (117 provas, run 71033 ✅); em 27/11, **versão `a5f6f596`**: tabela de veículos do Mensal nos 12 meses (uma linha por veículo e evento) e **a venda só no mês em que o evento termina** (118 provas, run 71403 ✅); em 30/11, **versão `a0888812`**: testes fora (treinamento e demonstração também), só a meta de vendas, veículos que faltam (▼ -x / coluna Faltam), abre em Vendidos e Todos, sem mês anterior, quarto nó Peças do Texto (124 provas, run 71843 ✅); em 01/12, **aba Clientes** (novos cadastros e reativados, funil, regiões, acessos por dia e hora, coorte, novos vs recorrentes, cartões por comitente, **lojistas por consultor** da carteira comercial com a rosca da carteira e o filtro Consultor, **ranking de lojistas** ordenável, sem texto explicativo fora do glossário) e tabela de eventos fechada — **versão `d29e48f2`**, 15 nós, consultas novas `cli_lojas` (12 partes) e `cli_carteira` (a lista de CNPJ numa consulta só: com ela nas 12 partes, o run 72165 caiu por tempo), 143 provas, run 72175 ✅; **validação contra os fechamentos** em `valida_fechamentos.py` + `sql/` (banco cru e banco com as regras do painel, que dá o painel), xlsx fora do git; **workflow `cRChMwAnLYGRMesM` no n8n** (projeto Cars2You, **ativo, de hora em hora das 9h às 18h**; publica em `Painel de Eventos Cars2You/`), Montar Painel dividido em 3 nós para caber na API (`_divide.js`). Números em `context/banco-de-dados/projetos/painel-eventos-cars2you/indicadores.md` | Mexer no painel de eventos da Cars2You |
| `automations/n8n-sdk/campanha-audiencia-cars2you/` | **Campanha de Audiência Cars2You** (07/12): pontos por lojista de 07/12 a 31/12 (estendido em 09/12) **só na Cars2You (7) e na Trucks2you (4)** (novo cadastro 8, login diário 1 por dia, lance 3 cada, compra 8 cada), comitentes e testes fora. Funil de cadastros, distribuição de pontos, pontos por dia e por origem, tabela de lojistas com contato e **Exportar CSV**. 97 provas, coleta real de 07/12 conferida (`projetos/campanha-audiencia/indicadores.md`). **No ar desde 07/12**: workflow `mu6glw8kZ0hKi5oB` (projeto Cars2You), de hora em hora 9h-18h até 01/01 10:00 (versão `8f477cbb` desde 09/12, run 73451 ✅), publica `Campanha de Audiencia Cars2You/campanha-audiencia-cars2you.html` (site N8N); **despublicar em 01/01** | Mexer na campanha de audiência |
| `automations/n8n-sdk/painel-precificacao/` | **Painel de Precificação** — não vendidos da Cars2You cadastrados nos últimos 30 dias, com o preço do modelo de precificação, faixa, confiança e o **VMV do cliente ao lado**. Filtros em gaveta (whitelabel, comitente, evento, encerramento, modelo). Modelo treinado fora (preditivo/exporta-modelo.py) e avaliado em JS no n8n; diário 7h. Workflow `gzc0zOKMF4vCbXGH` (projeto Cars2You), **inativo**: rodou à mão (61975, 14/10), fuso Brasília; ligar o agendamento espera ok | Mexer no painel de precificação ou re-treinar o modelo |
| `automations/n8n-sdk/carteira-comercial/` | **Quem responde por cada loja** — lê a planilha da área comercial no SharePoint e publica `carteira-comercial.json`, que o Radar consome. Roda 6h, falha alto de propósito | Mexer na carteira, ou quando o Radar disser que a carteira está velha |
| `automations/estudo-vendas-iga/` | **Estudo de Vendas IGA** — HTML estático (sem workflow): conversão, deságio contra o mercado (mesma célula) e compradores que pararam. `extrai.py` → `analise.py` → `monta-estudo.js`. Logo e cores do IGA (`design/tokens/tema-iga.css`). Números em `context/banco-de-dados/projetos/vendas-iga/indicadores.md` | Mexer no estudo do IGA |
| `automations/estudo-republicacoes-dealers/` | **Estudo de Republicações Dealers** (pedido de 18/11) — HTML estático, **atualizado toda segunda 0h por uma tarefa do Windows no PC do Thomas** (o n8n não alcança a Dealers; `roda-semanal.ps1` espera a VPN e envia ao Receber Estudos, que grava em `Estudos/` no SharePoint, desde 23/11): o mesmo carro publicado na Cars2You e na Dealers em 2026, casado por chassi (ou placa) embaralhado no SQL. Ordem (Cars2You → Dealers, Dealers → Cars2You, mesmo dia), intervalo, como saiu da 1ª base, e o resultado em cada uma (ofertas, última oferta, status, venda, % FIPE e Molicar); filtros de categoria (leves/pesados), ordem e comitente unificado. `extrai.py` → `analisa.py` → `monta-estudo.js`, tema escuro, dados fora do git. Números em `context/banco-de-dados/projetos/republicacoes-dealers/indicadores.md` | Mexer no estudo de republicações |
| `automations/omie-acompanhamento-financeiro/` | **Acompanhamento Financeiro (Omie)** — passado pelo Everton em 07/12, **assumido em 09/12** (hand-on no `README.md` da pasta). O Contas a Receber do Omie em três abas (Carteira em aberto, Funil de recebimento por dias úteis de atraso, Taxa de Cancelamento), montado no PC: raspagem com Playwright e perfil persistente (`powerbi@`, 2FA por dispositivo confiável) → loja anunciante por placa no banco (VPN) → HTML copiado para a pasta "Acompanhamento financeiro" do SharePoint (site N8N). `roda.ps1` roda as três etapas com o banco do brain (`~/.omie-db.env`). Manual, sem agendamento. **1ª atualização nossa publicada em 09/12 16:04** (login do `powerbi@` confiável nesta máquina; `roda.ps1` pede `-ExecutionPolicy Bypass` ou as etapas direto pelo Python). Regras: `docs/decisoes-de-negocio.md` (mudar pede ok do Everton ou do Caio). Números em `context/banco-de-dados/projetos/acompanhamento-financeiro/indicadores.md` | Mexer no painel financeiro do Omie ou rodar a atualização |
| `automations/n8n-sdk/receber-estudos/` | **Receber Estudos** — webhook do n8n (`bbbITLpsU9wc9rAR`, projeto Cars2You, desde 23/11) que recebe o HTML de um estudo montado no PC (os que precisam da Dealers) e grava na pasta `Estudos/` do SharePoint (site N8N). Token no cabeçalho, em `~/.estudos-n8n.env`; só estudos de uma lista fixa, com nome fixo | Estudo novo na pasta Estudos, ou a entrega semanal falhou |
| `automations/projecao-vendas-2027/` | **Projeção de vendas 2027** (pedido do Tuunelis, 29/10) — Excel por fórmulas: os fechamentos mensais de 2026 (aba geral + caixa) consolidados na aba Base e a Projeção 2027 (comparação anual por comitente no topo, recolhível; um bloco por comitente no formato da origem, 2026 em cima e 2027 embaixo, premissas % / # / êxito / receita por venda). `monta_projecao.py` gera, recalcular no Excel, `confere_planilha.py` confere. Só Projeção e Base à vista | Mexer na projeção, ou quando chegar fechamento novo |
| `automations/catalogo-relatorios/` | **Catálogo de Relatórios** — os 25 relatórios das automações por operação (Geral, Cars2You, C6, Itaú, LM, BTB, Dealers). Inventário em `relatorios.json`, página gerada do modelo claro por `monta-catalogo.js`. Artifact: claude.ai/artifact/6PcahstRhTsxXVfUm4eXXZ | Relatório novo, parado ou mudou de canal — atualizar o JSON e regerar |
| `automations/n8n-sdk/analise-base-geral/` | **Análise de Base de Clientes, 6 canais** — seletor de canal (Marketplace, Colaboradores C6, C6 Auto, Trucks2you, Lance Fácil BTB e Associados), filtros de período (ano/mês, múltiplo) e de comitente, abas de Raio-X de Compradores e Individual, top 100, coorte por faixa. Workflow `XkRFB5dYc1EFWZkN` no projeto pessoal do Thomas, **ativo, diário 8h** (5 destinatários), 148 consultas (pacotes por pessoa sobre a união dos canais). `coleta_local.py` + `monta_local.js` provam com dado real; `confere_n8n.py` compara o salvo com o local. | Mexer na análise de base, ou conferir um número dela |
| `automations/n8n-sdk/analise-base-c6-lojista/` | **Análise de Base de Clientes, C6 Lojista** — o `Analise_Base_Clientes_C6_Lojista_<data>.html` do WL 43. Workflow `f6Bw2iiuaWECy9Uz` (projeto Cars2You), **ativo, diário 8h**, e-mail para 13 pessoas + WhatsApp para 2, 256 consultas. A pasta é a **cópia** do que roda (04/11): os 4 nós Code em `n8n/`, o resto em `workflow.json`, telefones mascarados; `extrai_do_n8n.py --confere` compara com o n8n | Mexer no relatório de base do C6, ou conferir se o n8n mudou |
| `design/regras-de-layout.md` | 📐 **O que já foi decidido sobre layout** — anatomia do cartão, KPI, gráfico, glossário, tema, tabela | **Antes de ajustar visual de qualquer painel** — a decisão já pode estar tomada |
| `design/kit-de-painel.md` | 📦 **O padrão num arquivo só, para levar para fora** — contrato, esqueleto, regras e o `tema.css` inteiro embutido. Gerado por `monta-kit.js`; quem recebe não precisa deste repo | Compartilhar o padrão com o time ou com outro projeto |
| `design/` | **Identidade e modelos de painel** — marca por produto, paleta por produto, `tema.css` e os dois modelos de dashboard (claro e escuro) | **Antes de montar qualquer HTML** — copiar o modelo, não inventar layout |
| `design/fontes/` | **Fontes embutidas em base64** — hoje só a DM Sans, candidata. A regra 9 não admite requisição de rede, então arquivo de fonte mora aqui e vira `data:` na geração | Trocar a tipografia de um painel |
| `memory/decisions/` | Decisões grandes, com opções consideradas e consequências | Entender por que algo é do jeito que é |
| `.claude/skills/` | Skills (slash commands) | Invocadas via `/<nome>` |
| `modelo-generico/` | **Kit genérico do brain** — este modelo sem nenhum domínio, pronto pra outra pessoa clonar e rodar | Compartilhar o modelo com alguém, ou revisar o desenho do brain em abstrato |
| `modelo-por-projeto/` | **Variante do modelo organizada por projeto/seção** (sem eixo por área): um `.md` que o bot executa pra gerar a estrutura + manual de usuário autônomo | Passar o modelo pra alguém montar sozinho |
| `modelo-local/` | **Variante sem git** — mesma organização por projeto/seção, só pastas locais. A integração com controle de versão fica registrada como pendência no brain gerado | Passar pra quem não usa (ou não quer) git |

## Frentes ativas

```
subjects/
├── _template/          (modelo pra criar nova frente)
├── cars2you/
├── bradesco/
├── c6/
├── itau/
├── lm/
└── outros/             (coringa: o que não se encaixa nas outras)
```

**Estrutura padrão de cada frente:**
- `01-contexto.md` — O que é, regras de negócio, integrações
- `02-stakeholders.md` — Quem pede, decide, executa
- `03-historico.md` — Linha do tempo (base da detecção de contradição)
- `04-cards.md` — Índice de tarefas/cards ativos nessa frente

**Frentes não são fixas** — adicionar/remover/mover conforme o trabalho evolui.

## Como começar uma sessão (workflow padrão)

```
abrir Claude Code dentro do work-brain
/cerebro     ← acorda contexto + últimas 72h
/rotina      ← (manhã) cockpit pessoal do dia
... trabalha ...
/salve       ← (fim) persiste decisões, gaps, commit/push
```

## Skills disponíveis

- `/cerebro` — boot enxuto: pull + context + `estado-atual.md` + git log dos últimos 3 dias. Frentes lidas sob demanda.
- `/rotina` — cockpit pessoal: top do dia, aging, cobranças, pré-filtro silencioso.
- `/salve` — fim de sessão: checa gaps, **regenera `estado-atual.md`**, commit + push.
- `/criar-novo-subject` — cria uma frente de trabalho nova a partir do template.

## Convenções

- **Datas:** `YYYY-MM-DD`
- **Nomes de arquivo:** kebab-case
- **Idioma:** português (Brasil)
- **Commits:** descritivos, em português, no imperativo. Batch via `/salve` (não a cada mudança).

## Regras que valem para o brain inteiro

### Fonte única para número medido
🔴 **Número medido mora em UM arquivo só. Os outros linkam, não repetem.**

Existe por causa de 17/09: a afirmação "a Dealers é um superconjunto com versão
mais nova" foi escrita em **cinco arquivos**. Quando a medição mostrou que
estava errada, corrigir exigiu caçar com `grep` — e bastaria esquecer um para o
brain seguir afirmando o falso.

Onde mora cada coisa:

| assunto | fonte única |
|---|---|
| Números sobre os bancos | `context/banco-de-dados/projetos/<projeto>/indicadores.md` |
| O que é venda, deságio, FIPE | `context/banco-de-dados/projetos/precificacao/definicoes.md` |
| Estado do dia | `estado-atual.md` |
| O que roda sozinho | `automations/crons.md` |
| Cor, fonte, forma de painel | `design/tokens/tema.css` (e a camada de cor do produto, `tema-<produto>.css`) |
| Regra de layout já decidida | `design/regras-de-layout.md` |
| Paleta e logo de um produto | `design/paletas/<produto>.json` e `design/marca/<produto>/` |

**Todo número traz data e como foi medido.** Número sem data não serve — a base
se move.

### Pasta nova entra no mapa
Pasta criada em `automations/` ou `subjects/` ganha linha aqui **no mesmo
`/salve`**. Três pastas ficaram fora do mapa entre 17 e 18/09.

## Privacidade

- Repo **privado**. Nunca commitar credenciais, senhas, tokens.
- Cuidado com PII de clientes e informação sensível — na dúvida, anonimiza ou deixa fora.
