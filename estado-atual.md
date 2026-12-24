# 📍 Estado Atual — Work Brain do Thomas

> Painel vivo. Mantido pelo `/salve` no fim de cada sessão. Lido pelo `/cerebro` no boot.
> **Última atualização:** 2026-12-24 (tarde, 14h): sessões do app renomeadas pelo assunto e `/salve` com o passo de renomear.
> - **Sessões do app (24/12):** as não arquivadas têm nome `<assunto> - DD/MM` (última atividade). O `/salve` renomeia a sessão no
>   fim (passo 13 da skill); sem `/salve`, ela continua "Cerebro".
> - **Carteira de Clientes (23/12):** regras novas no ar. Entra toda loja da Cars2You e da Trucks2you com acesso em 6 meses;
>   sem oferta e sem contato em 6 meses fica com o Marketing; temperatura e prioridade refeitas todo dia; selo
>   "Distribuição automática". Carga 76311 e 1ª rodada agendada (76315, 5h30) sem erro, `FKW8vjUSekKTiSQ3` em `bc237130`.
>   Página em `e1e3e101`: **histórico da loja**, **gráficos como filtros cruzados**, **CSV só nas contas livres**.
>   Números em `projetos/carteira-clientes/indicadores.md`. Falta ver no ar com conta real.
>   **Manual (PDF) e rascunho do e-mail** em `automations/n8n-sdk/carteira-clientes/manual/`; os dois só no PC (fora do git).
> - ✅ **Painel de Resultados, 24/12, no ar na versão `b9de68cc`** (testado com conta real pelo Thomas): **pagamento e
>   cancelamento separados**, um botão para cada por venda; o cancelamento tem solicitante, segmento, taxa, motivo,
>   descrição e anexos (Data Table **Resultados Cancelamentos** `zLJ22GJJwEQ44Yb1`). Também **histórico de edições manuais**,
>   gráficos como filtros cruzados, filtro Consultor travado nas contas de consultor e CSV só nas contas livres.
>   Volta atrás: `bdb83ce6`.
> - **Painel de Resultados servido pelo n8n (22/12):** `https://cars2you.app.n8n.cloud/webhook/paineis/resultados`, workflow
>   **`Om3430SInoPMtDAz`**, mesmo login, trocar de usuário e senha da Carteira; **status manual de
>   pagamento e de cancelamento** (Cancelada + motivo) numa janela lateral ao clicar na linha, gravado pela negociação nas
>   Data Tables **Resultados Status Manual** `phFALmnseIBwQxXg` e **Resultados Historico** `7K3a7RalWfxA2vCP` com quem e
>   quando. A rodada de hora em hora (9h–18h) só guarda o JSON dos dados (run 75968 ✅, 7.090 negociações); **o
>   `BSoBFxGpwc35YF4N` foi despublicado** (o HTML do SharePoint parou). Página `resultados` liberada em todas as contas (12 desde 22/12). O teste
>   antigo (`FF6gfDzfqaoBBCgk`, `FQcqwXuF1fsOA69J`) foi arquivado. **Tela de login própria nas duas páginas
>   (22/12, Resultados `622bddf9`, Carteira `4df3d9a3`):** recarregar volta ao login; conserta Salvar, Recarregar e Trocar
>   a senha, que voltavam 401 no ar.
> - **Sem sessão, sem dados (22/12, Carteira e Resultados):** Trocar de usuário, Entrar de novo e qualquer 401 trocam a tela
>   por um aviso e voltam à tela de login; a sessão vive só na memória da página. Carteira na versão `4df3d9a3`.
> - **Carteira, 21/12:** filtro Consultor travado nas contas de consultor e troca de senha pela página (usuário à vista e
>   Trocar de usuário). A distribuição automática começou nesse dia; as regras são as de 23/12.
> - **Campanha de Audiência, CSV novo (18/12):** `Nome,E-mail,Telefone,Empresa,Cidade,Estado,Acessos,Ofertas,Compras,Tags`,
>   vírgula, UTF-8 com BOM, uma tag por lojista (`score_comprador`, `score_oferta_sem_compra`, `score_so_acessa`,
>   `score_inativo` = sem acesso há 6 meses, só entre os lojistas da tabela). Versão `b91fbe1e`, run 75316 ✅.
>   **O CSV baixado do SharePoint ainda não foi aberto.**
> - **Carteira de Clientes no n8n (17/12, opção B aplicada):** `https://cars2you.app.n8n.cloud/webhook/paineis/carteira`,
>   login por conta (Data Table **Acesso Paineis** `yYnCUsiEcGeQf8lX`: 7 consultores, Donizeti e admin, **senha
>   provisória igual para todos**), as 2.307 lojas copiadas para a Data Table **Carteira Clientes** (importação única),
>   13 campos de contato editáveis, troca de consultor só pelo Donizeti, 409 em conflito e histórico. Workflow
>   **`WxstHxfcUJzJmp3Y`** publicado (versão atual no alto); execuções de produção não guardadas. Testado sem senha
>   (401 e gravação com acesso fixado); **o login real fica para o Thomas**. Pasta `automations/n8n-sdk/carteira-clientes/`.
> - **Status de pagamento manual pela placa (16–17/12):** substituído em 22/12 pelo status manual da página do n8n (acima);
>   webhook e cópia de teste arquivados. Decisão da opção B em `memory/decisions/2026-12-17-acesso-paginas-n8n.md`.
> - **Dashboard C6 Auto x Campanhas + Power BI do C6 (10 e 11/12):** HTML novo em `automations/dashboard-c6-eventos/`
>   (7 abas, filtros de período/campanha/categoria; "evento especial" virou "campanha"). No Power BI BI0001 C6 Bank: 4 páginas
>   novas, Capa refeita, tabelas de campanha/UF/acessos e **medidas só do C6** (Ticket Médio corrigido; decisão em
>   `memory/decisions/2026-12-11-medidas-bi0001-so-c6.md`). **Êxito fechado em 11/12: conta todas as vendas**
>   dos anúncios (34,9%); Evolução com barras pretas e amarelas na campanha, por barra. Arquivo atual
>   **`Downloads/PAINEL GERENCIAL C6.pbix`**, 🔴 **não publicado** (publicar só com ok do Thomas). Omie atualizado e publicado em 11/12 14:17 e de novo às 14:27 com a carteira nova (consultor em 134 de 140 títulos).
> - **Carteira Comercial alimenta todos (11/12):** o `ksZI8cqSbexqLOre` está ativo (6h, 31 execuções sem erro); o Radar e o
>   Painel de Eventos Cars2You já liam o `carteira-comercial.json`, e o **Omie passou a ler também** (antes, a planilha de
>   setembro). O nó novo **Publicar Omie** copia o JSON em `Acompanhamento financeiro/_dados` (versão `65652ec0`, run 73862 ✅).
> - **Campanha Pós Black Friday estendida (09/12):** a campanha fechou em 07/12, mas o status dos veículos segue
>   atualizado de hora em hora **até 15/12 18:00** (versão `97bcd78b`, run 73565 ✅). 🔴 **Despublicar em 16/12.**
> - **Acompanhamento Financeiro (Omie) assumido (09/12, hand-on):** o painel do Contas a Receber que o Everton
>   passou em 07/12 agora mora em `automations/omie-acompanhamento-financeiro/` (README com estado, pendências e
>   1ª rodada; `roda.ps1` com o banco do brain em `~/.omie-db.env`). **1ª atualização nossa publicada em 09/12 16:04**
>   (login confiável feito, carteira 112 títulos · R$ 291.383, números batem com os de 07/12). A senha do `powerbi@`
>   passou pelo chat: **trocar**. Referência de 07/12 em `projetos/acompanhamento-financeiro/indicadores.md`.
> - **Radar: especificação da aderência (09/12)** para um time de desenvolvimento implementar em qualquer linguagem:
>   `automations/n8n-sdk/rel-veiculos/especificacao-sistema.md` + documento compartilhado (claude.ai/artifact/5GP5Bq3Mp2niD5D5Zb1RHn),
>   só regras e fórmulas, sem nada do modelo atual; zip com os dois nos Downloads. Em 08/12, balão nos dois botões de
>   exportação do Radar, versão `a770eb84` publicada.
> - **Campanha de Audiência Cars2You no ar (07/12, pedido do dia):** pontos por lojista de 07/12 a 31/12 (estendido em 09/12), **só Cars2You (7) e Trucks2you (4)**
>   (novo cadastro 8, login diário 1, lance 3 cada, compra 8 cada; comitentes e testes fora), com funil, distribuição,
>   pontos por dia e tabela de lojistas com contato e CSV. Workflow **`mu6glw8kZ0hKi5oB`** (projeto Cars2You), de hora
>   em hora 9h-18h, run 73032 ✅ já só com 7 e 4; em 08/12 a dica no Exportar CSV (salvar o HTML e abrir no navegador), run 73305 ✅; em 09/12 cabeçalho
>   centralizado e período até o fim do ano, versão `8f477cbb`, run 73451 ✅; em 18/12 o **CSV no formato de importação** (`Nome,E-mail,Telefone,Empresa,Cidade,Estado,Acessos,Ofertas,Compras,Tags`, vírgula, UTF-8 com BOM para os acentos, uma tag score_* por lojista), **versão `b91fbe1e`**, run 75316 ✅. Para sozinho em 01/01 10:00; 🔴 **despublicar em 01/01**.
>   Escolhas minhas a confirmar no README (`automations/n8n-sdk/campanha-audiencia-cars2you/`).
> - **Relatório Estoque e precificação no ar desde 04/12** (`automations/precificacao/desagio/`): o modelo de
>   deságio do zero, estoque publicado, futuro e só cadastrado com valor sugerido, faixa e cluster de conservação,
>   e avaliação nos últimos 6 meses (73,0% a ±10% nas disputadas). O PC monta e o n8n (Receber Estudos, chave
>   `estoque-precificacao`, versão `630794de`) grava em `Estudos/estoque-precificacao.html`. **07/12:** a tarefa
>   perdeu 05 a 07/12 (reinício sem logon). Agora roda às 7h **e no logon**, por `conhost --headless`, e acha o
>   `pdftotext` fora do PATH. Última gravação 07/12 12h32, **com 901 carros sem laudo lido** (os laudos novos
>   falharam antes da correção). 🔴 **Conferir a rodada de 08/12** no `rodadas.log`.
> - **Cluster do Itaú (G1–G17) decifrado em parte (04/12):** Status Itaú do laudo da Plenaver × idade × km/ano
>   alto, com regra trocada entre fev e mar/26, 69% de acerto. Status Itaú no modelo de deságio **não melhora**
>   (07/12). `dominios.md` e `indicadores.md`, seção "Cluster do Itaú".
> - **Estudo de conservação (03/12):** cascata, clusters, contra o modelo G (`automations/precificacao/conservacao/`).
> - **Campanha Pós Black Friday (03/12):** o Evento exclusivo C6 trocou de nome (versão `3eb05683`); as rodadas de 03/12
>   caíram por lentidão do MCP.
>
> Em 02/12:
> - **Evento exclusivo C6, painel novo no ar (02/12):** cópia do Eventos Fenauto C6 com os eventos **24575, 24592 e
>   24594** (WL 43), loja nova desde **01/12** (grupos 69 e 146), logo da Cars2You no lugar da Fenauto. Workflow
>   **`Uz7RWNV8z4S97w5c`** publicado (versão `32692bfe`), **de hora em hora 9h-18h só até 07/12 16:00** (depois para
>   sozinho sem publicar); cadastro depois do fim do evento não conta. Runs 72294 e 72296 ✅. (Estendido em 09/12, ver acima.)
> - Eventos do C6 até 10/01: só 24575, 24592, 24594 e o 24207 "Dezembro" (sem veículo, parece reserva). Datalake no
>   n8n: dá pelo MCP Client, falta o endereço e um token de serviço (sessão `2026-12-02.md`).
>
> Em 01/12:
> - **Painel de Eventos Cars2You, versão `d29e48f2` publicada (01/12, noite), rodada manual 72175 ✅ (8 min 11 s).**
>   **Aba Clientes** nova (pedido de 01/12, mockup aprovado): novos cadastros e reativados do mês, funil, regiões,
>   acessos únicos por dia (clique no dia filtra as horas) e por hora, coorte, ofertas por anúncio, novos vs
>   recorrentes, cartões por comitente em volume; **lojistas por consultor** da carteira comercial com a **rosca da
>   carteira** e o filtro **Consultor** (recorta a rosca, os três de novos vs recorrentes e o ranking); **ranking de
>   lojistas** ordenável; sem texto explicativo fora do glossário. Na aba Eventos, a **tabela de eventos nasce fechada**.
>   A `8ad1b148` (mesma coisa, com a lista de 1.703 CNPJ nas 12 partes do `cli_lojas`) **caiu por tempo no MCP**
>   (run 72165) e nunca rodou sozinha; a lista foi para a consulta `cli_carteira`, uma só. Voltar atrás: `d08d5d8c`.
>   **Metas de dezembro:** aba `2026-12` (cópia de novembro) criada e subida no SharePoint pelo Thomas. 143 provas.
>   Nov/26: 48,3% das lojas das carteiras acessaram, e 955 dos 1.868 lojistas que acessaram estão fora das carteiras.
>
> Em 30/11:
> - **Painel de Eventos Cars2You, versão `a0888812` publicada (30/11), rodada 71843 ✅ (7 min 11 s):** **testes fora**
>   de todas as consultas (loja e evento com "teste"; evento de treinamento e demonstração também), **só a meta de
>   vendas** (no cartão Vendidos, na linha do volume), veículos que faltam como **▼ -x / ▲ +y** nos cartões por
>   comitente e coluna **Faltam** na tabela de eventos, abre em **Vendidos** e em **Todos**, sem o mês anterior nos
>   cartões. Quarto nó **Peças do Texto** (teto de 56 KB). 124 provas. Voltar atrás: `a5f6f596`. Não visto no SharePoint.
>
> Em 27/11:
> - **Painel de Eventos Cars2You, versão `a5f6f596` publicada (27/11):** a **venda conta só no mês em que o evento
>   termina** (antes contava nos dois meses quando o evento atravessava a virada: 161 veículos) e a **tabela de
>   veículos do Mensal tem os 12 meses** (uma linha por veículo e evento; `ea0d18dd`, run 71310). Rodada 71403 ✅.
>   Voltar atrás: `ea0d18dd`. As duas rodadas **não foram vistas no SharePoint** (acesso bloqueado por aqui).
> - **Validação do Mensal contra os fechamentos de 2026** (27 e 30/11): `valida_fechamentos.py` + `sql/` — planilha
>   (sem venda direta e lista), banco cru e banco com as regras do painel (= painel nas 135 linhas). xlsx com Resumo,
>   Comparação e Filtros, fora do git. **Outubro preparado; falta o fechamento de outubro.** Números no `indicadores.md`.
>
> Em 25/11:
> - **Painel de Eventos Cars2You, versão `7274585b` publicada (25/11):** a negociação removida (8, 10) saiu de todas
>   as contas do Mensal; sem o cartão Removidos e sem as linhas Com oferta e Removidos nos cartões por comitente.
>   **Metas mantidas** como estavam (Thomas). Rodada 71033 ✅. Voltar atrás: `279a3a1f`. A meta do evento foi
>   explicada e conferida no Feirão VWFS de 26/11 (`indicadores.md`).
> - **Radar: categoria é porta** (25/11) — categoria 0 zera a aderência; a 22 "Não informada" segue zerando (Thomas).
>   Run 70911 ✅. O Radar **roda às 7h** (run 70877), o que o brain não sabia; a base dobrou: HTML de 11,9 MB.
>
> Em 24/11:
> - **Painel de Eventos Cars2You, versão `279a3a1f` publicada (24/11).** O **Mensal por evento** foi ao ar, com
>   mais o pedido de hoje: **Diário escondido** e, no topo, **Eventos: Ativos · Finalizados · Todos** (nasce em
>   Ativos); **meta do evento** (o % que os ativos precisam para o mês fechar na meta, descontando os finalizados)
>   na tabela de eventos e, com Ativos, nos cartões; **tabela de veículos do Mensal com Exportar CSV**; coluna Fim e
>   ordenação por coluna. Planilha de metas nova (só mensal, por whitelabel) subida pelo Thomas. **Rodada 70725 ✅**
>   conferida no navegador (números no `indicadores.md`). Voltar atrás: `01e3c4e9`.
> - Estudo de Republicações (24/11): **analítico em Excel** (`monta-excel.py`, fora do git), conferido com o HTML.
>
> Em 23/11:
> - **Estudo de Republicações Dealers agora atualiza sozinho, toda segunda 0h (23/11).** O n8n não alcança a
>   Dealers, então o estudo **roda no PC** (tarefa do Windows; espera a VPN por até 12 h) e entrega pelo webhook
>   **Receber Estudos** (`bbbITLpsU9wc9rAR`, publicado com ok), que grava em `Estudos/` no SharePoint (site N8N).
>   1º envio ✅ (1.472 carros); **1ª rodada pela tarefa em 30/11**. No mesmo dia, a página ganhou placa,
>   passagens com dica, Devolvido, Erro operacional, filtro nos cabeçalhos, tempo de venda com boxplot e
>   Venda ÷ FIPE em média.
> - Estudo de Republicações (19/11): tabela de veículos centralizada e com quebra de linha; Por ordem e Por
>   comitente quebram o título quando a tela não comporta.
>
> Em 18/11:
> - **Estudo de Republicações Dealers, novo (18/11).** O mesmo carro publicado na Cars2You e na Dealers em 2026, casado por chassi ou placa embaralhados no SQL: **1.401 carros**, 76% foram da Cars2You para a Dealers (mediana de 20 dias) e a maioria vendeu lá. HTML estático com filtros de categoria, ordem, comitente e período. Pronto e conferido no navegador; **as escolhas do README ainda esperam o ok do Thomas**, e o estudo não foi mandado a ninguém.
>
> Antes, no mesmo dia:
> - **Painel de Eventos Cars2You, versão `01e3c4e9` publicada.** O **Mensal** só conta **evento fechado** (status 0 e fim passado), perdeu o cartão Com oferta e ganhou o **Valor vendido** em cartão próprio, com a variação contra o mês anterior. Run manual 69842 ✅ com o recorte novo (nov/26: 1.712 ativos → 6); o cartão de valor ainda não foi visto no SharePoint.
>
> Em 17/11: **versão `f5f2c1c8`** (run manual 69721 ✅). O **Mensal** voltou aos **status do sistema** (Ativos, Em análise, Vendidos, Não vendidos, Removidos, com o Com oferta ao lado). As **metas** têm **uma aba por mês** (`2026-11`), com a mensal e a diária juntas, só Leves e Pesados; o painel usa a aba do mês de referência. Planilha nova subida no SharePoint.
>
> Antes: em 16/11 a Fenauto foi congelada em 09 a 13/11 e a Rotina Fenauto desligada; o Painel de Eventos Cars2You ganhou 16 px de respiro. Em 13/11 a volta dos reativados passou a olhar só as lojas do grupo (prazo do MCP). Em 12/11 entraram os novos pelo grupo, novos e reativados separados, vendidos com a vencedora sem loja e um veículo só. Em 06/11 o Painel de Eventos Cars2You foi ao ar. Em 29–30/10 a Projeção 2027 ficou pronta, e ainda falta mandar. No Radar, três mudanças de 22–23/10 continuam **sem run**. ⚠️ Vários blocos abaixo são de 30/09.

## 🔹 Frentes quentes agora
- **Acompanhamento Financeiro (Omie)** — 🔥 assumido em 09/12 (passado pelo Everton em 07/12), pasta
  `automations/omie-acompanhamento-financeiro/`, frente `cars2you`. Três abas (Carteira em aberto, Funil de
  recebimento, Taxa de Cancelamento), montado no PC: raspagem Playwright com `.perfil/` → comitente por placa no
  banco (VPN) → HTML na pasta "Acompanhamento financeiro" do SharePoint. Manual. **Publicado por nós em 09/12 16:04**
  (rodar no terminal do Thomas; o `roda.ps1` pede `-ExecutionPolicy Bypass`). Regras do Everton não mudam sem ok
  dele ou do Caio. O banco do brain dá as mesmas contagens da réplica do Everton. Desde 11/12 o consultor vem do
  `carteira-comercial.json` do n8n (a planilha `.xlsx` ficou de reserva).
- **Projeção de vendas 2027** — 🔥 nasceu em 29/10, pedido do **Tuunelis** (ata
  `memory/inputs/meetings/2026-10-29-projecao-2027.md`), pasta `automations/projecao-vendas-2027/`.
  Excel por fórmulas a partir dos 9 fechamentos (jan–set/26, aba geral + caixa): Base consolidada e
  Projeção 2027 — comparação anual por comitente no topo (recolhe até o total) e um bloco por
  comitente no formato da origem, 2026 em cima e 2027 embaixo, premissas % / # / êxito / receita por
  venda. Regras em `memory/decisions/2026-10-29-regras-projecao-2027.md`; números no README.
  ✅ Validada (30/10). **Falta mandar ao Tuunelis** e criar o projeto no Claude com ele e o Mattera.
- **Radar de Estoque** — 🔥 wf `8fiTFsjWG9RQinz8`, pasta `automations/n8n-sdk/rel-veiculos/`.
  ✅ **Run 53433** (23/09, 16min15s), tudo transcrito e conferido byte a byte. Novidades:
  **farol de oferta** (VMV) e o filtro dele; **trava de grupo de cliente** no cruzamento
  (31.275 pares cortados); modelo/categoria de volta depois da fusão que falhou no 53385.
  Tempos por nó e números em `context/banco-de-dados/projetos/radar-de-estoque/indicadores.md`.
  🔴 **O MCP Fase 2 leva ~15 min** (banco a ~4,5s por chamada). O gargalo medido é o
  `ult_acesso` sobre `access_logs` (3,3 mi linhas, sem índice), refeito nas 27 páginas.
  Direção do Thomas: **consultas diretas, processamento no n8n, nada de fundir consulta.**
  ✅ Carteira comercial ao vivo desde 21/09 (39 lojas sem responsável).
  ✅ **25/11: categoria é porta** — categoria 0 zera aderência e score do par; a 22 "Não informada" segue zerando
  (Thomas). Run manual **70911** ✅ (20 min): 2.322 veículos, 87.006 pares, **HTML de 11,9 MB**, **27 pares ≥ 70
  cortados pelo teto** de 150. O Radar tem gatilho às **7h** (run 70877), então as mudanças de 22–23/10 já rodavam.
  ✅ **22–23/10: três mudanças no `Montar HTML`, transcritas e conferidas (4 nós idênticos),
  commit `84545af`:** botão **Exportar analítico** (CSV nas duas tabelas,
  lojistas com e-mail e telefone); **publicação por score** (todos os pares ≥ 70, mínimo 30,
  teto 150 — substituiu o teto fixo de 30); **filtro de veículo** (evento, farol, busca) chega à
  tabela de lojas e ao KPI Lojas elegíveis (≥ 70 em algum veículo filtrado). Estimativa
  +0,4 MB (~5,4 MB). Detalhes e medições no README da pasta.
- **Painel de Eventos Cars2You** — 🔥 **no ar desde 06/11**: wf **`cRChMwAnLYGRMesM`** (projeto
  Cars2You), **ativo de hora em hora, 9h às 18h, todo dia** (fuso Brasília), histórico só de erro;
  publica `Painel de Eventos Cars2You/painel-eventos-cars2you.html` (site N8N; run 68395 ✅). Pasta
  `automations/n8n-sdk/painel-eventos-cars2you/`, frente `cars2you`. 06/11: status em **funil**
  (com oferta ⊃ VMV ⊃ vendidos; removidos 8/10), gráfico **acumulado no evento**, **aba Mensal**
  (12 meses), **metas** de % com oferta e % vendidos por comitente e categoria lidas da planilha
  `Comitente - Metas/metas-painel-eventos.xlsx` (`gera_metas.py`; travada, editável só nas metas),
  **filtro de categoria** (Leves com motos, Pesados, Equipamentos, Não informada), cores pela meta,
  indicador nasce em Com oferta. Montar Painel vai **dividido em 3 nós** (`_divide.js`). 91 provas.
  16/11: 16 px entre os visuais nas abas Diário e Mensal.
  **17/11, versão `f5f2c1c8`:** o **Mensal** conta os **status do sistema** (cinco grupos que somam os veículos,
  sete cartões com Eventos e Com oferta; VMV atingido saiu; o Diário segue no funil). As **metas** têm **uma aba
  por mês** (`AAAA-MM`), mensal e diária juntas, **só Leves e Pesados**; no Diário cada dia usa a aba do mês dele;
  mês sem aba usa a anterior, com aviso. Leitura no n8n: Ler Metas → **Abas das Metas** → Metas (aba pela expressão,
  `pairedItem` provado no run 69721). O glossário mora na Peças do Tema (o Montar Painel passava dos 56 KB).
  Envio em partes: `monta_envio.py`. 103 provas. Números em `projetos/painel-eventos-cars2you/indicadores.md`.
  **18/11, versão `01e3c4e9`:** o **Mensal só conta evento fechado** (`status = 0` e `finish_date_event` passado,
  constante `FECHADO` no Montar Consultas), sem o cartão Com oferta, e com o **Valor vendido** num cartão próprio
  (variação em % e diferença contra o mês anterior; o pé do Vendidos ficou com Aguardando, Vendido e Mês anterior).
  Sete cartões (`.g7`). 104 provas. Run 69842 (versão `27691b29`) com a tabela dos 12 meses no `indicadores.md`.
  **19/11, Mensal por evento** (README da pasta, seção de 19/11): consultas por evento
  (`mes_ev`, `mes_dia`, `mes_lojd` no lugar de `mes_veic` e `mes_loj`; 111 consultas, ~170 s no banco), o recorte
  FECHADO saiu e virou o filtro Total · Ativos · Finalizados, filtros de evento e de datas, tabela de eventos com
  **meta ajustada** ("quanto falta"), gráficos de veículos e lojistas nos **dias do mês** (batem com o Diário dia a
  dia). Planilha `metas-painel-eventos.xlsx` nova: **só a mensal, uma linha por whitelabel e comitente**; o Diário
  usa a mensal; a planilha antiga ainda é lida (vale para todos os canais). HTML de 5,4 MB; os três nós do Montar
  Painel com folga curta (56,5 / 55,9 / 54,6 KB, teto 56 KB).
  **24/11, versão `279a3a1f` no ar** (run 70725 ✅): o Mensal por evento com o Diário escondido, Ativos ·
  Finalizados · Todos no topo, **meta do evento** no lugar da meta ajustada, tabela de veículos do Mensal com
  **Exportar CSV**, coluna Fim e ordenação. `_enxuga.js` tira a indentação: três nós bastam (56,9 / 54,7 / 55,6 KB).
  116 provas.
  **25/11, versão `7274585b` no ar** (run 71033 ✅): a **negociação** removida (8, 10) sai de todas as consultas do
  Mensal (`NEG_DO_EVENTO`, inclusive dono e estreia); o veículo segue pelas outras negociações. Sem o cartão Removidos
  (seis cartões, `.g6`), sem as linhas Com oferta e Removidos nos comitentes, sem a coluna Removidos. O Diário segue
  com removidos. **Metas mantidas** com removidos na base (Thomas). 117 provas.
  **27/11, versão `a5f6f596` no ar** (run 71403 ✅): tabela de veículos do Mensal nos 12 meses (consultas próprias,
  pares em 100 partes, veículos em 45) e a venda só no mês do fim do evento (campo `sv` na tabela). 118 provas.
  Validação contra os fechamentos em `valida_fechamentos.py` (Creditas explicada pela venda direta; LM em parte).
  **30/11, versão `a0888812` no ar** (run 71843 ✅): testes fora (`LOJA_TESTE`, `NEG_REAL`, `EVENTO_REAL` no Montar
  Consultas; pesavam R$ 4,26 mi em 30 vendas, `indicadores.md`), só a meta de vendas (`CAMPO_META`), Faltam e ▼/▲ em
  veículos, abre em Vendidos e Todos. **Quatro nós** no Montar Painel: Tema, Página, **Texto** e Montar Painel. 124 provas.
  **01/12, versão `d29e48f2` no ar** (run 72175 ✅): **aba Clientes** com consultores da carteira, rosca da carteira,
  ranking de lojistas e filtro Consultor; tabela de eventos fechada. **Cinco nós** (mais a Peças da Página 2, o APP em
  duas metades) e duas consultas novas: `cli_lojas` (12 partes, loja a loja pelo índice de `shop_id`) e `cli_carteira`.
- **Rotina Fenauto** — 🧊 **DESLIGADA em 16/11** (Thomas: "cancele as próximas atualizações"). Wf
  **`9CNN9FjRohxaRUZq`**, pasta `automations/n8n-sdk/rotina-fenauto/`. Antes de desligar, os três painéis
  foram congelados em **09 a 13/11** (`JANELA_FIXA` no Montar Consultas: janela até 14/11 00:00 e "agora"
  sexta 23:59) e rodados uma vez à mão: **rodada 69497**, 29 s, os três HTML em `Fenauto_202611/` às 15h16.
  O rascunho é o `5c3ccedb` (md5 dos 15 nós conferido), sem versão ativa. Números da semana fechada em
  `projetos/mega-evento-fenauto/indicadores.md`. **Religar** só com `JANELA_FIXA = null` (ou a semana nova) e ok.
  - O maior nó, `iga/pecas-tema`, tem 55.793 bytes, para um teto de 57.344. O MCP do banco corta em ~16 s.
  - **Antes de enviar pelo MCP, fechar a aba do editor**: em 12/11 um salvamento numa aba antiga desfez 7 nós.
- **Evento exclusivo C6** (`painel-evento-exclusivo-c6/`, frente `c6`, desde 02/12): os eventos 24575, 24592 e 24594
  pelo id, janela fixa 30/11 a 07/12, novos e reativados desde 01/12 cortados no minuto do fim do evento. Workflow
  `Uz7RWNV8z4S97w5c`, ativo 9h-18h até 07/12 16:00 (`FIM_ULTIMO` no Montar Consultas). 302 provas. Em 09/12, parada estendida para 15/12 18h (só status dos veículos; versão `97bcd78b`). **Despublicar em 16/12.**
- **Os três painéis da Fenauto** (fonte da rotina; congelados em 09 a 13/11 desde 16/11; mudou um, rodar o ciclo dele e o da rotina):
  - **Eventos Fenauto C6** (`painel-eventos-fenauto-c6/`, frente `c6`): WL 43, só eventos com
    "Fenauto" no nome, na semana; **logo C6 Auto** (`design/marca/c6-auto/`) à esquerda, título no
    centro, Fenauto à direita, botões abaixo do cabeçalho; sem representante. 295 provas;
  - **Mega Evento Fenauto (IGA)** (`painel-eventos-fenauto-iga/`, frente `itau`): só eventos do
    IGA com "Fenauto" no nome, no **mês corrente**; cartão de lojistas por região. 323 provas;
  - **Mega Evento Fenauto (Cars2You)** (`painel-eventos-fenauto-cars2you/`, frente `c6`): C6 + IGA
    com "Fenauto" no nome, na semana (em 09/11: 24368, 24384, 24377–24379). 341 provas.
  As regras de 12/11 valem para os três (sessão `memory/sessions/2026-11-12.md`):
  - **novos** = loja cadastrada a partir de 10/11 no grupo da operação; **reativados** = loja antiga sem compra nos 6 meses antes de 10/11 que voltou; ficam fora os internos, os testes e as contas do banco;
  - os vendidos contam a venda lançada por usuário interno;
  - um veículo conta uma vez.
  A data de início (`INICIO_CAMPANHA`) e os grupos estão fixos no código: trocar para 2027.
  Números em `projetos/mega-evento-fenauto/indicadores.md` e `projetos/c6/indicadores.md`.
- **design system** — 🔥 `design/tokens/tema.css` é fonte única (produto com cara própria = camada de cor `tema-<produto>.css`, o C6 foi o primeiro); dela saem os dois modelos
  **e** o `kit-de-painel.md`, o arquivo único que vai para o time (68 KB, autossuficiente).
  172 provas. ❓ **A fonte segue em aberto** — `dashboard-teste.html` é o laboratório.
  **26/10: painel novo abre no ESCURO** (regra 7) — o kit ainda diz o contrário, regerar.
  Marca nova: `design/marca/fenauto/` (preta, branca e a **azul guardada**) + `paletas/fenauto.json`.
- **Estudo de Republicações Dealers** — 🔥 nasceu em 18/11, pasta `automations/estudo-republicacoes-dealers/`
  (`extrai.py` → `analisa.py` → `monta-estudo.js`; dados e HTML fora do git). Mesmo carro nas duas bases em
  2026: ordem, intervalo, como saiu da 1ª base e o resultado em cada uma (ofertas, última oferta, status,
  venda, % FIPE e Molicar). Filtros: categoria, ordem, comitente unificado e **período** (pelo dia da
  republicação). Números em `context/banco-de-dados/projetos/republicacoes-dealers/indicadores.md`.
  ❓ **Escolhas minhas a confirmar** (README): ordem pela 1ª publicação de 2026, comitente unificado (revenda
  vira o dono da Dealers), contas de teste fora, FIPE da outra base como reserva, mesmo dia à parte.
  19/11: tabelas com quebra de linha (veículos centralizada; Por ordem e Por comitente quebram o título).
  23/11: placa, passagens, Devolvido, Erro operacional, filtro nos cabeçalhos, boxplot; **semanal na segunda
  0h** pelo PC + Receber Estudos, na pasta `Estudos/` do SharePoint (ver crons.md). ⚠️ placa visível na pasta.
- **bancos (cars2you + dealers)** — 🔥 acesso direto, só leitura. **Depende de VPN.**
  🔴 **O `schema.md` documenta 149 tabelas e o banco tem 193.** Faltam 44 desde 09/09.
  ✅ **18/11: a Dealers ganhou um uso declarado** — o Estudo de Republicações cruza as duas bases.
- **Painel de Precificação** — 🔥 nasceu em 14/10. wf `gzc0zOKMF4vCbXGH` (projeto Cars2You),
  pasta `automations/n8n-sdk/painel-precificacao/`. Não vendidos dos últimos 30 dias: preço do
  **modelo preditivo** (`automations/precificacao/preditivo/`) × VMV do cliente. Execução 61975 ✅
  publicada; fuso em Brasília; **agendamento 7h desligado, espera ok**. VMV = R$ 100.000 tratado
  como provisório (`plataforma/dominios.md`). Re-treino mensal fora do n8n (README da pasta).
- **cars2you** — 🔥 estudo de precificação entregue em quatro páginas, mais duas de laudo (14/10).
  🔴 **O maior efeito de preço vive num campo de TEXTO:** `REPASSE` (35,7%) contra
  `TRADICIONAL` (28,7%) — 7,0 p.p., t = 40,7, maior que km, cluster ou comprador.
  Pendente antigo: Pulso de Eventos (`20LeyMLjrAKeKVeS`), alinhar com Doni.
- **Painel de Eventos C6** — ✅ **publicado** (run 55191, 30/09, 15 s) no wf
  `0Ndif0UK2UjTfaIN`, **projeto Cars2You**. Versão 5: cinco KPIs (com Performance
  financeira), rankings de usuários GP e GN + lojas com primeiro/último acesso, score 0–100,
  filtros Usuário GP/GN. Representantes pelas **tabelas de dados** "Carteira C6 - Lojas" e
  "- Gerentes" (nome no lugar do login). 237 provas. Falta **mandar o link ao C6**.
  Números em `projetos/c6/indicadores.md`; regras no README da pasta.
- **c6 (relatório de base)** — 🔥 **Parado há 18 dias no mesmo ponto: falta um run que termine.**
  Lote 2 pronto e provado. Execução 48693 cancelada após 1h05 — 915 das 1.231 chamadas
  eram do Raio-X, oculto. Workflow `QImk2D4HdzIqHZe9`.
- **Estudo de Vendas IGA** — 🔥 HTML estático (sem n8n), pasta `automations/estudo-vendas-iga/`,
  frente `itau`. **Atualizado em 09/11 até out/26**: êxito 12 meses 46,7%, out/26 33% (menor desde
  dez/24), 53 de 148 recorrentes pararam. A última janela fixa (abr/26 → último mês) anda sozinha.
  Bug corrigido: fim da janela-base "dia 31" zerava as ofertas quando caía em junho.
  Números em `projetos/vendas-iga/indicadores.md`. ❓ Incluir quem parou há mais de 12 meses?
- **Análise de Base de Clientes, 6 canais** — 🔥 **v3 no n8n desde 16/10.** Wf
  `XkRFB5dYc1EFWZkN` (projeto **pessoal** do Thomas), pasta
  `automations/n8n-sdk/analise-base-geral/`. A v2 trouxe o Raio-X e o filtro de período. A v3
  trouxe a coorte por faixa, o top 100 e o filtro de comitente. Números e provas estão no
  README da pasta.
  ✅ **Ativo desde 20/10: diário às 8h** (fuso `America/Sao_Paulo`), e-mail para Thomas, Caio,
  Tuunelis, Everton e Guilherme. ✅ 1ª execução agendada OK em 21/10 (exec `64522`, 6min04s,
  148 chamadas, base total 22553, e-mail enviado sem erro).
- **bradesco** — _(estado a preencher)_

## ⚙️ Rodando em produção (sem demanda ativa minha)
- **Carteira Clientes** (`WxstHxfcUJzJmp3Y`) — não roda sozinho: webhooks com login (abrir = 2 execuções; recarregar, salvar,
  senha e histórico = 1 cada), desde 17/12. Sem alerta: erro aparece só para quem usa a página.
- **Distribuição da carteira** (`FKW8vjUSekKTiSQ3`) — todo dia 5h30, desde 21/12, regras de 23/12. Para sem gravar se mais
  de 100 lojas fossem ao Marketing numa rodada. Sem alerta.
- **Painel de Resultados (página n8n)** (`Om3430SInoPMtDAz`) — de hora em hora das 9h às 18h guarda os dados; a página
  monta na hora com o status manual, desde 22/12. Sem alerta de falha: erro só no histórico de execuções do n8n.
- **Estoque e precificação** — tarefa do Windows no PC (7h e no logon, precisa de VPN) → Receber Estudos →
  `Estudos/estoque-precificacao.html`. **Sem alerta**: falha só no `desagio/dados/rodadas.log`. O 1º envio costuma
  voltar 500 (token do SharePoint vencido) e o 2º grava. Desde 04/12.
- **Análise de Base de Clientes, C6 Lojista** (`f6Bw2iiuaWECy9Uz`) — diário 8h, e-mail (13) +
  WhatsApp (2). Código em `automations/n8n-sdk/analise-base-c6-lojista/` desde 04/11, conferido
  com `extrai_do_n8n.py --confere` (versão `df75b54b…`, coorte em faixas). Falhou 17–19/10
  (MCP, nada saiu) e 26–28/10 (WhatsApp, o e-mail saiu). O `2ECmLRceNEgCCYyb` é legado.
- **Carteira Comercial** (`ksZI8cqSbexqLOre`) — 6h da manhã, ~6s. Publica
  `carteira-comercial.json` (lido pelo Radar, pelo Painel de Eventos Cars2You e, desde 11/12, pelo Omie, com cópia
  em `Acompanhamento financeiro/_dados`). **Falha alto de propósito**: carteira ruim substitui a boa.
- **itau** — operação IGA, 8 workflows 🟩. Evento ~1x/semana, fecha 16h.
  Pendência antiga: readicionar `fernando.tuunelis` no e-mail quando o Gui aprovar.
- **lm** — Lista LM + Proposta LM 🟩. ❓ Sigla "LM" ainda não decifrada.

- **Estudo de Republicações Dealers, semanal** — tarefa do Windows no PC (segunda 0h, precisa de PC ligado,
  login e VPN) → webhook Receber Estudos (`bbbITLpsU9wc9rAR`) → `Estudos/` no SharePoint. **Sem alerta**:
  falha só no `rodadas.log`. Desde 23/11.

## 🧊 Frentes fora do radar
- **outros** — coringa, sem movimento

## 🔥 Decisões em aberto
- **Carteira de Clientes, dados por conta (23/12):** o n8n passa a mandar a cada consultor só a carteira dele? Hoje a página
  leva todas as lojas a toda conta; a trava do consultor e a falta do CSV valem só na tela.
- 🔴 **Carteira de Clientes, D1 (17/12):** o comercial parou de editar a planilha das carteiras? Só com esse ok o
  Carteira Comercial (`ksZI8cqSbexqLOre`) passa a ler a Data Table Carteira Clientes; até lá, o que se edita na página
  não chega ao Radar, ao Painel de Eventos nem ao Omie. O Importar Carteira (`sdjnLRvfqoBjchxg`) não deve rodar de novo.
- 🔴 **Radar passou do tamanho (25/11):** HTML de 11,9 MB e 27 pares ≥ 70 cortados pelo teto de 150, com a base
  dobrada (2.322 veículos). Subir o teto, baixar o mínimo de 30 por veículo ou aceitar?
- 🔵 **Painel Cars2You, 30/11 — escolhas minhas:** "faltaram" em mês passado; ▲ +y verde na meta ou acima nos
  comitentes; os que faltam saíram do cartão Vendidos (ficam no balão); a estreia do veículo olha a vida inteira dele.
- 🔵 **Painel Cars2You, 25/11 — escolha minha:** removido sai pela negociação (o veículo segue pelas outras do mês),
  não pelo veículo. E: com as metas mantidas, o realizado sem removidos fica até ~3 p.p. acima do que a meta mediria.
- 🔴 **Tuunelis recebe o WhatsApp da Análise de Base C6 todo dia** — o comentário do nó diz que
  ele ficaria fora (o Caio aprovou semanal), mas a linha está ativa. Trocar o gatilho, tirar ele
  ou aceitar o diário? E: falha do WhatsApp deve marcar o run como erro se o e-mail saiu?
- 🔵 **Projeção 2027 — mesclas a validar com o Mattera:** "Multifrota - Netcarros" → "Outlet Netcarros"
  e os 5 "Dealers - Venda Direta - Ajuste <mês>" numa linha (aba De-para, oculta).
- 🔵 **Painel de Eventos Cars2You, 18/11 — Valor vendido:** o mês corrente (incompleto) compara com o mês
  anterior inteiro (nov/26 marca ▼ -66%), como os outros cartões. Trocar para o mesmo período do mês anterior?
  E, leitura minha do pedido: o "Mês anterior" (contagem) ficou no Vendidos, como nos outros status.
- 🔵 **Painel de Eventos Cars2You, 17/11 — duas escolhas minhas:** status fora do domínio conta em Não vendidos
  ("outros", com aviso); a referência de base pequena pelo comitente nas metas soma só os leves e pesados dele.
- 🔵 **Painel de Eventos Cars2You — escolhas minhas** (README, marcadas "(minha)"): novo = estreia
  em evento · acessou = abriu anúncio · agendado fora · evento > 31 dias fora do mensal · cortes de
  base pequena das metas (3 meses/30 veículos; 30 dias/100 veículos-dia). E: as fontes mais claras e
  a paleta sem rosa sobem para o `tema.css`?
- 🔵 **Fenauto: os internos saem também dos acessos e dos rankings?** Hoje saem só da contagem de novos, por escolha minha (12/11), e a pergunta ficou sem resposta. E o cartão de regiões do IGA segue contando pelo formulário: deve seguir a regra do grupo?
- 🔵 **Se a Rotina Fenauto voltar: ganha alerta de falha?** Em 13/11 as rodadas caíram das 9h às 13h, e só se soube porque o Thomas abriu o painel.
  E, escolha minha de 16/11: na semana congelada, os vendidos seguem pelo status atual da negociação (venda confirmada depois de sexta conta).
  E, escolhas minhas no Mega Evento IGA: barra Total no laranja do IGA, botão de avisos junto do de tema.
- 🔵 **Estudo IGA: tirar o filtro `n12 > 0`?** Hoje a tabela e o gráfico de compradores só têm
  quem comprou nos últimos 12 meses; nos meses antigos o gráfico conta menos que o total do IGA.
- 🔵 **Representante com CNPJ repartido entre filiais:** fica o mais frequente, empate →
  Sem Representante. Regra minha (35 CNPJs na planilha, nenhum no painel hoje) — confirmar.
- 🔵 **Painel de Eventos C6 ganha cron?** Hoje manual, como o Radar.
- 🔵 **Painel C6 — duas escolhas minhas:** % conversão/VMV do pátio sobre os veículos do
  pátio; % VMV do veículo pela maior oferta. Confirmar.
- 🔴 **Tirar `ult_oferta`/`ult_acesso` de dentro da `q_lojas` (Radar)?** Como subconsulta
  custa ~30s por passada, como consulta direta ~19s. Proposta de 23/09, sem resposta.
- 🔴 **Link precisa virar sublinhado.** O acento do tema claro é cinza escuro, e link
  perdeu a cor que o distinguia do texto. Ninguém tem link em texto corrido hoje.
- 🔵 **Qual fonte?** A DM Sans é a mais parecida com a referência e **não tem algarismos
  tabulares** (medido). A Segoe UI Variable é macia e tabular, mas só existe no Windows 11.
- 🟡 **O cabeçalho do MODELO quebra a 375px** — dois `<select>` ocupam 304 dos 375 e o
  título sai uma palavra por linha. **O modelo viola a própria regra 5c**: mais de três
  controles pedem gaveta, que é o que o Radar faz. Mover ou aceitar?
- 🔵 **A logo azul entra em uso?** Hoje só branco e preto. Ela traz um TERCEIRO valor de
  azul (`#1D279A`) contra `#1523A0` da paleta e `#1E289B` dos PNG antigos.
- 🔴 **`REPASSE`/`TRADICIONAL` deve virar coluna?** Hoje vive no texto livre e carrega o
  maior efeito de preço do estudo. Decisão de modelo de dados.
- 🔴 **O que são as 39 vendas do Agile (004362-1)?** `km NULL`, VMV igual ao preço, até
  R$ 503 mil para FIPE de R$ 28 mil. Não é ruído estatístico.
- 🔵 `schema.md` e `schema-gerado.md` se fundem? · 🔴 **`automations/bancos/` virou nome
  errado** · **As 4 lojas "internas" contam no ranking?** · **Modelo casa por id ou nome?**
- **Onde hospedar os relatórios** · **Skip/Adapta** (Caio, Gui, Daniel) ·
  **Versionar `automations/estado/*.json`?** · **Lance Fácil BTB merece pasta própria?** ·
  **Canal único de alerta de falha dos crons.**

## 📌 Cobranças minhas (preciso agir)
- 🔴 **Commitar `projetos/c6/indicadores.md`:** a análise de 22/12 (venda por ordem de evento do C6, no total e por mês) está
  pronta e só existe neste PC; ficou fora dos commits de 23 e 24/12 por ser de outra sessão.
- 🔴 **Carteira de Clientes (17/12):** entrar com uma conta livre e uma de consultor e testar (selo, filtros, histórico, CSV) · revisar e enviar o
  e-mail com o manual (`manual/email-carteira.eml`: pôr destinatários, trocar "hoje, 23/12", decidir se a linha das
  lojas que foram ao Marketing fica) · mandar o texto de boas-vindas aos
  consultores e ao Donizeti · trocar a senha provisória (fraca e igual para todos; `portal-paginas/gera-conta.js`) ·
  medir as execuções por dia depois de uma semana.
- 🔴 **Painel de Resultados (22/12):** testar no ar com conta real, desde a **tela de login
  própria** de 22/12: a janela de status (lançar, recarregar, voltar ao banco) e a troca de senha · entregar as senhas
  provisórias de `thais.martins`, `ana.luz` e `carlos.mattera` (contas criadas em 22/12, acesso do Donizeti) e apagar o arquivo delas · avisar as contas do endereço · responder as perguntas do
  README (prazo de pagamento, LM fora da plataforma) · apagar as execuções 74342–74350 (anexos da versão dos e-mails) ·
  limpar no SharePoint `painel-resultados-teste-status.html` e `_dados/painel-resultados-teste-dados.json` e, se quiser,
  apagar pela tela a Data Table `WpYmLg5WycbXx6Nk` do teste antigo.
- 🔵 **SAL dos painéis:** 7 cópias antigas de workflow no histórico local do Claude Code (`~/.claude/projects/…/tool-results/`,
  fora do git) podem conter o SAL; decidir se apaga.
- 🔴 **Omie:** combinar com o Everton que ele para de rodar (sessão única) · trocar a senha do `powerbi@` (passou
  pelo chat em 09/12; trocar refaz o 1º login)
- 🔵 **Omie:** confirmar com o financeiro o título de R$ 176.790 da carteira de 07/12 · a senha do `powerbi@` está
  "a trocar" (trocar refaz o 1º login) · quem usa o painel e com que frequência
- 🔴 **08/12: conferir a rodada do Estoque e precificação** (laudos novos lidos, "sem laudo lido" de volta a ~200).
- 🔵 **Relatório Estoque e precificação:** responder se as tabelas dos 26 sinais / 26 itens entram no relatório.
- 🔵 **Cluster do Itaú:** confirmar com o Itaú o que separa G9/G10/G11, G6/G7/G8 e G13/G17; e o viés do modelo nos
  carros do Itaú em Regular 2 e Ruim (+8 e +11%).
- [ ] 🔥 **Campanha de Audiência:** abrir `Campanha de Audiencia Cars2You/campanha-audiencia-cars2you.html` no SharePoint e mandar o link a quem vai usar · baixar o CSV novo (salvar o HTML, abrir no navegador) e conferir acentos e importação na ferramenta (coluna "Nome" não reconhecida = BOM) · 🔴 **01/01: despublicar `mu6glw8kZ0hKi5oB`** (para sozinho às 10h)
- [ ] 🔴 **Quarta 16/12: despublicar a Campanha Pós Black Friday** (`Uz7RWNV8z4S97w5c`) — em 09/12 a parada foi estendida para 15/12 18h só para o status dos veículos andar (versão `97bcd78b`); depois disso ele só dispara à toa
- [ ] Perguntar à operação se o evento **24207 "Evento Exclusivo C6 Auto – Dezembro"** vai ser usado (criado 19/10, vazio)
- [ ] **Segunda 30/11:** conferir a 1ª rodada semanal do Estudo de Republicações (`rodadas.log` e a data
      do arquivo em `Estudos/`). Ligar a VPN de manhã para ela sair
- [ ] Republicar o **catálogo** (artifact 6PcahstRhTsxXVfUm4eXXZ): o `relatorios.json` foi corrigido
      em 04/11 (C6 base diário, e-mail e WhatsApp) e a página só foi regerada no local
- [ ] 🔥 **Mandar a Projeção 2027 ao Tuunelis** (`automations/projecao-vendas-2027/projecao-vendas-2027.xlsx`)
      — o prazo era sexta 30/10; confirmar se já foi
- [ ] Projeção 2027: criar o **projeto no Claude** e compartilhar com Tuunelis e Mattera (pedido da reunião)
- [ ] Projeção 2027: quando chegarem os fechamentos de out–dez/26, rodar `monta_projecao.py` de novo
- [ ] 🔥 **Painel de Eventos Cars2You:** abrir no SharePoint (versão `d29e48f2`, rodada 72175 — daqui o acesso cai
      no Conditional Access): a aba Clientes (consultores, rosca, ranking) e a tabela de eventos fechada; mandar o
      link a quem vai usar
- [ ] Painel de Eventos Cars2You, com VPN: cronometrar a `cli_carteira` no banco direto (no MCP passou; não se sabe
      se a queda da 72165 foi o tamanho do SQL ou o custo da lista)
- [ ] **Arquivos de outra frente sem commit** (não são da sessão de 01/12): `context/banco-de-dados/plataforma/acessos.md`
      (o MCP do datalake), `context/banco-de-dados/README.md`, `context/banco-de-dados/dealersclub/`,
      `context/banco-de-dados/projetos/vendas-dealersclub/` — commitar quando aquela frente fechar
- [ ] **Validação com outubro:** salvar o fechamento de outubro em `Downloads/Relatórios_de_fechamento_2026`, ligar a
      VPN e rodar `valida_fechamentos.py --xlsx` (consultas e script já vão até outubro). **Refazer de todo jeito:**
      o `sql/banco-regras-do-painel.sql` ganhou a regra dos testes em 30/11
- [ ] Validação, LM: veículos sem oferta de ago e set no painel e em nenhum fechamento — perguntar a regra a quem monta
      o fechamento. Não medidos: Bradesco e BB zerados no banco até jul, Toyota Dealers até jun, Netcarros, Scania
- [ ] Painel de Eventos Cars2You, com VPN: qual evento de ago/26 saiu do Mensal com o filtro de fechado (184 → 183)
      e se há outros eventos antigos presos em `status = 1`
- [ ] **Fenauto:** abrir os três arquivos em `Fenauto_202611/` no SharePoint e ver a tela da semana fechada
      (rodada 69497, 16/11 15h16)
- [ ] Fenauto 2027 (ou outra semana): `JANELA_FIXA`, `INICIO_CAMPANHA`, os grupos e `PASTA_RAIZ` no `_divide.js`
- [ ] Estudo IGA: refazer a decomposição pedido × demanda (ficou com o número de 08/10) e mandar o
      HTML atualizado a quem usa
- [ ] Radar: conferir no n8n a configuração do **gatilho das 7h** (run 70877) — não estava no `crons.md`
- [ ] Lista de compradores do **Premium BMW** incompleta em 5 de 8 veículos (30 lojas por carro no
      arquivo). Completar pelo banco com a VPN ligada
- [ ] 🔥 **Ligar o agendamento do Painel de Precificação** (com ok) e rodar para publicar a
      versão com o VMV provisório — o SharePoint ainda mostra a execução 61975
- [ ] Confirmar com quem cadastra que VMV = R$ 100.000 é provisório (maioria C6 Bank Lojista)
- [ ] 🔥 **Mandar o link do Painel C6 ao C6** — `Painel de Eventos C6/painel-eventos-c6.html`, site N8N
- [ ] **Arquivar pela interface** `6o9MSr1CriZ1VUBa` e `53RGtYzUzMoVtxpJ` (versões velhas do
      painel) — o modo automático barra o `archive_workflow`
- [ ] Linhas de teste do Caio nas duas tabelas da carteira C6 ("apagar antes de produção") —
      o painel já as ignora; apagar é com o Caio
- [ ] Atualizar o id do Painel C6 (`0Ndif0UK2UjTfaIN`) no `catalogo-relatorios/relatorios.json`
      (pasta de outra sessão, fora do git)
- [ ] Levar a regra 3b (funil) ao `kit-de-painel.md` do time
- [ ] **Conferir o Radar publicado (run 53433)** — o evento 23995 deve mostrar só 1 loja
- [ ] Ajustar a guarda "sem cron" do `build_wf.py` (confunde "cronológica" com cron)
- [ ] Ver se o **veículo duplicado** do run 53433 se repete (`q_veiculos` não mudou)
- [ ] 🔥 **Fazer o run do C6 terminar** — tirar as 8 queries `rx_*`, desligar
      `onError: continueRegularOutput` no nó MCP, rodar, montar o HTML
- [ ] 🔥 **Apagar no SharePoint** as 2 pastas antigas, o arquivo de 18/09 e o
      `radar-de-estoque-2026-09-21.html`, órfão desde que o nome perdeu a data
- [ ] **Levar as 39 lojas sem responsável ao comercial**
- [ ] **Distribuir o `design/kit-de-painel.md` ao time** — 68 KB, autossuficiente. Antes, regerar
      (`design/monta-kit.js`): ele ainda diz que o claro é o padrão
- [ ] Conferir a transcrição do `tratar-carteira.js` contra o workflow Carteira
      Comercial — só os 4 nós do Radar têm essa prova
- [ ] **Alterações de outra sessão fora do git** (deixadas fora do commit de 25/11): `context/banco-de-dados/README.md`,
      `plataforma/acessos.md`, `banco-de-dados/dealersclub/` e `projetos/vendas-dealersclub/` — revisar e commitar
- [ ] Destino do `WorkBrain.zip` (raiz, de 21/10) e do `context/banco-de-dados/dicionario_bradesco.zip`, soltos fora do git. Os `fenauto_*.html` dos três
      painéis (cópias do `saida-local`, nome real de loja) entraram no `.gitignore` em 09/11
- [ ] Revisar e enviar o `email-precificacao.md` — destinatários em aberto
- [ ] Levar o **VMV-sentinela da Dealers** (`999000` em 98,1%) a quem cuida daquela operação
- [ ] **Estudo de precificação:** multivariado só com o que se sabe antes da venda · `laudo`
      na sonda 10 (rendeu 11,3% na Dealers) · alinhar os analisadores (`grupo` × `codigo_fipe`)
      · levar `REPASSE`/`TRADICIONAL` a quem decide o modelo · `motor nao funciona` numa
      amostra nova (t = 4,1 < 4,8 de Bonferroni) · por que `ipva pago` tem +2,5 p.p. · a
      assinatura do Agile no resto da base
- [ ] Tabela de ativação por safra do C6 · 4 rankings por whitelabel sem solução
- [ ] Decodificar `situation`/`status` de `advertisements`, `offers`, `vehicles`, `shop_stocks`
- [ ] Higiene n8n: arquivar `a6fNNTUYYayehNIn` + os 3 TEMP do C6 + o "Testes"
- [ ] Validar `automations/crons.md` contra o n8n ao vivo
- [ ] Descrever o estado de `bradesco` · esclarecer a sigla **LM** · confirmar os cargos
      em `context/stakeholders.md` · preencher `01-contexto.md` de `itau` e `lm`

## ⏳ Esperando outros
- **Tuunelis** — premissas da projeção 2027 por comitente (ele preenche) · **Mattera** — fechamentos de out–dez/26
- **Thomas** — escolhas do Estudo de Republicações (README) · REPASSE/TRADICIONAL vira coluna? · o que
  são as vendas do Agile? · as 4 lojas do ranking são contas internas? · qual fonte? ·
  a logo azul entra em uso? · o cabeçalho do modelo vai pra gaveta?
- **Gui** — aprovação pra readicionar `fernando.tuunelis` no e-mail do IGA
- **Caio / Gui / Daniel** — avaliação do Skip/Adapta
- **Doni** — alinhamento do formato do Pulso de Eventos

## ⚠️ Alertas críticos
- 🛑 **Nada vai ao n8n sem a aprovação final do Thomas** (28/09) — criar, atualizar ou rodar.
  Preparar local, mostrar a tela, perguntar.
- 🌙 **Painel novo abre no tema ESCURO** (Thomas, 26/10) — `data-tema="escuro"` no gerador.
  Os publicados não mudam sem pedido. Regra 7 de `design/regras-de-layout.md`.
- 🔁 **Nó de tabela de dados (e todo nó de leitura) roda uma vez POR ITEM de entrada.** Em
  série depois da carteira (30.719 itens), o Ler Nomes derrubou o run 55187 por memória.
  `executeOnce: true`. Configuração de nó muda pela `update_workflow`, sem tocar no código.
- ↩️ **`core.autocrlf=true`: o checkout grava CRLF.** Script que compara texto exato (injetor,
  provas) tem que normalizar — a prova do tema caiu só por fim de linha em 28/09. E
  `open(..., "w")` do Python no Windows grava CRLF: usar `newline=chr(10)`.
- 🖥️ **O navegador interno não abre HTML local acima de ~600 KB** — usar o servidor
  `previa-radar` (`.claude/launch.json`, porta 8777), que serve qualquer arquivo do repo.
- 🕐 **`access_logs.created_at` também é hora de Brasília** (medido 28/09). E cruzar cada
  acesso com cada evento por faixa de data passou de 5 min — cortar por `event_id`.
- 📦 **O teto de 50 linhas do MCP tem saída:** `COUNT(*)` + `JSON_ARRAYAGG` numa linha só
  (130 KB provados no run 53605). Antes de montar fase 1/fase 2 paginada, medir se cabe assim.
- 🧪 **"Afirmar antes de medir" é O erro recorrente da semana — três vezes em 22/09, mais
  duas em 23/09.** A fusão `q_moda` foi ao ar sem medir e derrubou o run 53385; estimei
  10 a 13 min para o MCP Fase 2 e foram mais de 15. **Com VPN, medir no banco direto antes.**
- 🧬 **Fundir consultas no MCP pode dobrar o custo em vez de cortar.** Duas agregações
  independentes numa query só não compartilham a varredura. E subconsulta correlacionada
  por loja é mais cara que consulta direta. Cada página `OFFSET` refaz tudo.
- 🔌 **O conector de banco `e34110a1…` NÃO é o cars2you** (tem `removals`, `dispatch`). Para
  o cars2you, usar `automations/bancos/consulta.py`.
- 🔒 **Dado pessoal no histórico do git** (contato de loja, commits antigos do Radar).
- 🚦 **Disparar o Radar pelo MCP é barrado pelo modo automático** (publica no SharePoint).
  Quem dispara é o Thomas, pela interface.
- 🔑 **`git push` liberado em `.claude/settings.local.json`** (`Bash(git push:*)`).
  O arquivo é **ignorado pelo git**, então noutra máquina ele não existe e o push
  volta a pedir prompt. O conteúdo está em `memory/sessions/2026-09-22.md`.
- 📤 **Nó Code grande sobe colado pelo Thomas, não pela API** (87 KB já falhou). Caminho
  provado em 04/11 no C6: ele cola, eu confiro com o script de conferência da pasta.
  **Ou, provado em 06/11 (Painel de Eventos Cars2You, 164 KB):** partir o nó em pedaços ≤ 56 KB
  (`_divide.js`, prova de HTML idêntico), criar o esqueleto e mandar cada pedaço num
  `update_workflow` por subagente, depois md5 dos nós (`_confere_n8n.py`). Mudou nó? `publish_workflow`.
  **Feche a aba do workflow no editor antes**: em 12/11 um salvamento pelo editor desfez 7 nós enviados.
  Cada nó grande custa de 100 a 150 mil tokens; em 12/11 o limite de gasto da organização foi atingido no meio do envio.
- 📦 **Painel de Eventos Cars2You: os 14 pacotes `negs` do Diário chegaram a 140 KB em 19/11** (e veículos a 132 KB).
  As partes subiram para 16 e 8 (maior pacote 123 KB), no ar desde 24/11 (run 70725 passou). Antes, 131 KB, ~130 KB
  provados no MCP; o run 69721 passou. Se o MCP recusar, subir `partes` no Montar Consultas.
- 🔎 **n8n que só guarda erro:** para ver avisos e números de um run bom, rodar manual (fica no histórico). E
  `update_workflow` grava no **rascunho** — a versão ativa segue até o `publish_workflow`.
- ⏱️ **O MCP do banco corta a consulta em ~16 s** ("context deadline exceeded"), mesmo com `timeout` de 60 s
  no nó (Rotina Fenauto, 13/11). O `access_logs` não tem índice por data: filtre por `event_id`, `shop_id` ou
  `user_id`. Passada "desde a data X" cresce a cada dia. `automations/bancos/README.md`.
- 🧮 **O MCP do banco recusa `GROUP BY … WITH ROLLUP`** ("syntax error near 'with'", run 68394):
  um `GROUP BY` por subtotal, unidos por `UNION ALL` (`automations/bancos/README.md`).
  **Não consigo empurrar o `montar-html.js` pelo MCP.** São 236 KB num único
  parâmetro, `setNodeParameter` é tudo-ou-nada, e um envio truncado gravaria um nó
  quebrado por cima do que funciona. O caminho é o Thomas colar e eu conferir.
- 🎨 **`.topo-acoes` do `tema.css` tem `justify-self:end`:** fora da grade do topo, a linha encolhe e
  centraliza. Botão que sair do cabeçalho precisa de `justify-self:stretch` (achado em 05/11).
- 🎨 **A PONTE do Radar vem DEPOIS do TEMA e ganha no empate de especificidade.** Apagar
  uma regra só no `tema.css` pode não chegar no relatório — e não quebra nada, só não
  muda. Aconteceu com o fundo do `.topo`.
- 📚 **Antes de abrir o banco, leia `context/banco-de-dados/README.md`**; número medido tem
  fonte única em `projetos/<projeto>/indicadores.md`. **Guarda do `/salve`:** nada acima de
  1 MB no stage, e conferir o que está sendo APAGADO.
- 🔑 **A credencial da Dealers está em `~/.dealers-dlc.env`, FORA do repo.** Não mover.
- 🚫 **VMV e valor da venda nunca entram no modelo preditivo** — ele existe para ser confrontado
  com eles. Workflow n8n novo nasce em UTC: **acertar o fuso** antes de ligar gatilho de horário.
- 📄 **`node --check` não valida JS de navegador**, e o smoke pode validar o HTML ANTIGO.
- 🕐 **O banco responde em UTC; as datas dos eventos estão em hora de Brasília.** E
  `Date.parse` de texto sem fuso lê como hora local — uma carteira de 12 dias virou 11.
- 📋 **A lista de nós a transcrever sai do `git diff`, NUNCA da memória** — e confira com
  `_confere_transcricao.py` ANTES de rodar.
- 🔒 **Microsoft 365 conecta mas cai em Conditional Access** (`AADSTS53003`).
- 🚨 **A entrega do C6 não saiu, e já são 17 dias.** É avaliação de skill (ata 2026-09-02).
- 🐛 **Bug no relatório de PRODUÇÃO do C6:** 12 barras com `width:30,4%` — vírgula
  decimal é CSS inválido, as barras estão zeradas hoje.
- **Não rodar/ativar `ZIwusfx9IK1Owpg1`** (6 destinatários reais + cron 08h) nem
  `GgjVZlU04wvJzLbK` (`MODO='producao'`, gatilho 08h).

## 📅 Compromissos próximos
- 🌅 **Todo dia útil, ao começar: atualizar o Acompanhamento Financeiro (Omie)** — no seu terminal, com VPN:
  `powershell -ExecutionPolicy Bypass -File .\automations\omie-acompanhamento-financeiro\roda.ps1` (~5 min). A `/rotina`
  abre com esse item enquanto o Excel do dia não existir (pedido de 09/12).
- **07/12 16:00** — fim do 24594 (campanha fechada); status dos veículos segue até **15/12 18:00**; **16/12** despublicar o workflow
