# C6 — Histórico

> Linha do tempo. Base pra detectar contradição entre o que foi dito antes e agora.

## 2026-09-03
- Frente criada no onboarding do work-brain.
- Classificada como **parada** (fora do radar).

## 2026-09-03 (tarde)
- ⚠️ **Reclassificada: parada → quente.** A classificação de "parada" do onboarding
  estava errada — veio de falta de informação, não de ausência de trabalho.
- **Prazo sexta 04/09:** evoluir o relatório C6 para **100% da base**, com visão de
  safra/coorte (total do recorte + quantos já alugaram / já compraram / nunca alugaram)
  e a dinâmica de botão/dashboard que já existe. Dupla: Thomas + Everton.
  É **avaliação de skill** — se não sair, a diretoria busca gente externa.
- Base técnica candidata: `ehsqQo6hiPDRf58I` (Relatório de Evento C6 Lojistas) e
  `2ECmLRceNEgCCYyb` (Análise de base de cadastros).
- Escopo mapeado: Evento Exclusivo C6 Auto, shop 104754, whitelabels 43 e 48.
  Evento quase diário (16 em ~1 mês), fecha 16h **ou** 20h — janela diferente do IGA.
- Higiene pendente: 3 workflows `TEMP` do C6 ainda **ativos** a arquivar.
- Fonte: `memory/inputs/meetings/2026-09-02-squad-de-relatorios.md` e
  `automations/n8n-ambiente-cars2you.md`.

## 2026-09-03 (noite)
- **Importado o protótipo do Everton** → `automations/prototipo-safra/`. O trabalho da entrega
  de 04/09 **já está começado**, não começa do zero.
- **Verifiquei que é reproduzível:** rodei o `build_proto.py` num diretório limpo e o MD5 do HTML
  gerado bate com o de referência. Sem banco, sem n8n, sem internet.
- **Dados validados por dois caminhos independentes:** o volume do WL43
  (`R$ 146.746.209,69`) nos JSONs do protótipo é idêntico ao campo `volume` do nó `Montar HTML`
  da execução 48290 do workflow original.
- **Pronto:** bloco "Safra de Cadastro" (coorte por mês de cadastro, KPIs+Situação+Funil reativos),
  seletor de 58 whitelabels com cross-filter bidirecional, Recência WL-reativa.
- **Falta:** UF, Top 10 (×4), Destaques, Evolução (9 gráficos).
- ⚠️ **Correção à leitura de ontem:** as 11 execuções com erro da cópia `ZIwusfx9IK1Owpg1`
  **não eram cópia quebrada** — são o padrão *swap-run-restore*, em que o erro no `Anexar HTML`
  é esperado. O n8n é a única ponte pro banco (Cloud fora da VPC).
- 🔥 **Decisão em aberto:** continuar client-side (4 seções) ou portar pro n8n
  (parametrizar `whitelabel_id`). O próprio autor recomenda reavaliar; minha leitura é que
  portar sai mais barato.
- ❓ **`aluguel` não existe em nenhum artefato** — nem workflow, nem skill do Gui, nem protótipo.
  É metade da pergunta da ata e segue sem fonte.

## 2026-09-04 (madrugada)
- **Camada de dados portada pra multi-whitelabel.** A base do relatório sai de
  `whitelabel_id = 43` fixo (2.921 clientes) pra plataforma inteira: **29.010**,
  sem duplicar quem está em vários whitelabels.
- Sandbox próprio **`0pUtqToo0zNNibQT`** (projeto pessoal do Thomas, inativo, nó de
  e-mail desabilitado). Produção e a cópia do Everton não foram tocadas.
- **Validado contra produção** (execução 48437): R$ 2.505.966.430,56, 2.108 compradores,
  78 safras. Quatro invariantes internas fecham.
- **Filtro de safra (Ano/Mês) funciona** — recalcula 18 valores ao vivo. Testado local.
- ⚠️ **Filtro de whitelabel ainda não funciona**: o dado por WL não existe. Falta 1 query
  (coorte por whitelabel, 516 linhas, 11 páginas) — já provada pelo protótipo.
- Decisão do Thomas: **manter os 58 whitelabels** no seletor, inclusive os vazios.
- Descoberto que o `Montar HTML` de 87 KB **não passa pela API do MCP**. Levou à
  arquitetura B (adaptadores + injetor), que deixa o gerador intocado pra sempre.
- Três timeouts no caminho, todos em queries que ficaram caras ao perder o filtro de WL.
- **03h15 — arquitetura B validada no n8n** (execução **48480**, 13min21s). Os 9 nós rodam:
  adaptadores entregam `kpi`/`situacao` sintetizados da coorte, o `Montar HTML` consome sem
  saber que algo mudou, e o injetor acrescenta os filtros. **Filtro de safra funcionando.**
- ❌ **`coorte_wl` estourou o deadline** (execução 48476, 67s) — 4º timeout da noite.
  Agrupar por whitelabel sobre a tabela derivada `BEXT` é caro: derivada não tem índice, então
  o join com `user_whitelabels` materializa os 29 mil usuários. A coorte simples escapa porque
  agrupa direto por `ym`, sem join novo.
  **Revertido pro lote 1d.** O seletor de WL fica presente e desabilitado.
- 💡 **Hipótese pra próxima sessão:** paginar `coorte_wl` **por whitelabel** em vez de por
  `OFFSET` (o OFFSET recalcula tudo e descarta). Complicação conhecida: o WL 7 sozinho tem 78
  meses, estourando o teto de 50 linhas de uma fatia por WL — precisa de sub-paginação.
  **NÃO chutar**: dois dos quatro timeouts de hoje vieram de hipótese tratada como conclusão.
- **05h00 — ✅ SELETOR DE WHITELABEL FUNCIONANDO** (execução **48492**, 13min32s).
  Dropdown com os 58 whitelabels, 516 linhas por WL. Recorte do WL43 reproduz produção:
  **2.922 clientes / 240 compradores**. O relatório antigo virou uma fatia do novo.
- **Correção (lote 1f):** `coorte_wl` fatiada por **ano de cadastro** em vez de `LIMIT/OFFSET`.
  O recorte entra como `u.created_at >= 'YYYY-01-01'` **dentro do `BEXT`**, coluna indexada —
  cada consulta monta 1/7 da base. Escolhido por medição (`mede_shards.py`): fatiar por faixa
  de `whitelabel_id` daria 59% das linhas numa fatia só, e filtraria depois do `BEXT` montado.
- 💡 **Padrão validado pro nível 2.** As 18 queries restantes têm a mesma forma e o mesmo
  risco; agora existe precedente medido em vez de tentativa a 14 min cada.
- **Escopo atual do filtro:** 18 valores (8 KPIs + 6 Situação + 4 Funil), por WL **e** por safra.
  Faltam 9 seções — Evolução (9 gráficos), UF, 4 Top 10, Destaques, Recência, 2 abas de Raio-X.

## 2026-09-04 (dia inteiro)
- **Lote 2 construído e provado localmente**: filtro de whitelabel alcançando a página
  inteira. 15 queries `_wl` novas; as 27 globais seguem **byte-a-byte** intactas.
- **Gerador NOVO, escrito do zero** (decisão do Thomas; eu recomendei reaproveitar o de
  produção e registrei a ressalva). Reativo por desenho, 4 partes em `gerador/`, nó
  principal em **27 KB** contra 87 KB. Layout e os 12 gráficos extraídos do relatório
  anterior — não reinventados. **21 de 24 medidas reagem ao filtro**, testado em navegador.
- **Recorte nos 6 whitelabels** (43, 48, 62, 65, 7, 4), aplicado no SQL e não no cliente:
  "Todos" tem de ser a UNIÃO, e somar os recortes contaria duas vezes quem está em dois.
- Ajustes pedidos: abas de Raio-X ocultas (flag, nada apagado), Funil removido, "Base de
  clientes" → "Clientes na base", 6 rótulos de Situação trocados pelas etapas do cadastro,
  rótulos de dados nos 12 gráficos, filtro de ano/mês alcançando os gráficos.
- 💡 **Padrão medido (execuções 48644 e 48645, idênticas):** juntar a base-por-whitelabel
  direto contra `advertisement_negotiations` estoura o deadline em QUALQUER variação —
  com shard, sem shard, com ou sem a derivada de UF. **Pré-agregar por chave pequena e só
  então encostar em `user_whitelabels` passa.** É o mesmo padrão `PC` da coorte.
- ❌ **Execução 48693 cancelada após 1h05.** Duas causas, ambas de desenho meu:
  74% das 1.231 chamadas eram do Raio-X, que estava oculto na tela mas não fora da fila;
  e o `onError: continuar` fez cada timeout queimar 15s em vez de derrubar o run e apontar
  o culpado. Nada foi salvo — `runData` vazio.
- 🐛 **Bug achado no relatório de PRODUÇÃO:** as 12 barras de recência saem com
  `width:30,4%` — vírgula decimal é CSS inválido. As barras estão zeradas hoje.
- Pedido novo, adiado a pedido: **tabela de ativação por safra** (% que logou/ofertou/
  comprou dentro de 30-60-90-180 dias do cadastro). Queries e sonda prontas.

## 2026-09-24
- **Projeto novo: Painel de Eventos C6** — separado do relatório de base/coorte (que segue
  parado). Monitora os eventos do canal: publicados, com/sem oferta, vendidos, arremates por
  loja, ranking de lojas e de gestores, lojas novas. Workflow **`VelPJDX8USP9WIeT`** (pessoal),
  código em `automations/n8n-sdk/painel-eventos-c6/`.
- **Decisões do Thomas:** recorte = eventos que alvejam o **WL 43**, abertos + encerrados nos
  últimos 30 dias; arremate = **venda confirmada** (2, 3, 7); loja nova = cadastro do WL 43 na
  janela do evento; pontuação = **1 por veículo ofertado + 10 por arremate**; layout do modelo
  com os azuis trocados por cinza base `#242424`, logos do C6 (preta no claro, branca no
  escuro).
- **Consultar o mínimo:** 5 consultas, cada uma devolvendo a tabela inteira numa linha
  (`JSON_ARRAYAGG`) — sem paginação. Run 53605 em segundos; números em
  `context/banco-de-dados/projetos/c6/indicadores.md`.
- **Medido no caminho** (em `dominios.md`): `offers.created_at` está em hora de Brasília; a
  maior parte dos lances cai **depois** do fim oficial (prorrogação); em toda venda do C6 a
  oferta vencedora é a maior; nenhuma loja do WL 43 tem key account.
- 🔴 **Pendência:** gestor da conta vazio no canal inteiro — o ranking de gestores espera o
  campo ser preenchido ou outra fonte.
- 🔵 A primeira publicação no SharePoint fica com o Thomas (nó ligado, run de validação feito
  com ele desligado).
- **Tarde — o responsável virou representante comercial.** Sai o key account (vazio no canal),
  entra o `USUARIO_GP` da planilha `LojasAtivas_C6.xlsx`, cruzada pelo CNPJ; sem CNPJ na
  planilha ou sem representante → "Sem Representante". A planilha é lida do SharePoint a cada
  run (`Painel de Eventos C6/_dados/`). CNPJ com mais de um representante (filiais) fica com o
  mais frequente; empate → Sem Representante — decisão minha, a revisar se o Thomas preferir
  outra regra. Upload desligado até o run de validação com a planilha.

## 2026-09-28/29
- **Painel de Eventos C6, versão 3** — pedido grande do Thomas, feito em rodadas e conferido
  no navegador a cada uma. Saíram placa, chassi, laudo, deságio, a tabela de eventos e as
  tabelas de lojas. Entraram: KPIs com barra (anúncios acessados, com ofertas, vendidos com
  valor na linha, engajamento dos novos), rankings ordenáveis (representantes antes das lojas),
  **funil de ativação** dos novos (cadastrados → aprovados → logaram → acessaram → ofertaram →
  compraram), acessos únicos por dia e por hora (total × novos, clique no dia filtra a hora),
  pátios, **score do veículo**, e uma **gaveta de filtros** (evento, lojistas, coluna GN/GP,
  representante, data, pátio, status).
- **Decisões do Thomas:** pontuação só para loja nova (10/arremate + 1/dia com acesso);
  acesso só conta no **período do filtro** (menor início → maior fim); score = lojas que abriram
  o anúncio × 1 + lances × 5 + 10 se VMV atingido; aprovada = `situation = 3`; participações
  ÷ ofertantes; rankings só com loja nova (representantes) e só com acesso (lojas); padrões
  **Todos lojistas** e **Usuário GN**; escuro com detalhes **#FFC000**, sem degradê; funil
  cinza no escuro. O padrão de funil virou a regra 3b do design.
- **Escolhas minhas, a confirmar:** % do pátio sobre os veículos do pátio; % VMV pela maior
  oferta.
- **Medido:** `access_logs` em hora de Brasília; rotas (`/bem-vindo` = logou; anúncio sempre
  com `event_id`); um anúncio com 575 acessos de uma loja só → o score conta lojas. Números em
  `context/banco-de-dados/projetos/c6/indicadores.md`.
- **n8n:** workflow novo **`53RGtYzUzMoVtxpJ`**, idêntico byte a byte ao local, upload ligado.
  `VelPJDX8USP9WIeT` e `8051egvfncc3unuT` arquivados. O run 54794 caiu com 404: a planilha
  `LojasAtivas_C6.xlsx` ainda não está no SharePoint — **nada publicado**.
- Regra nova do Thomas: **nada vai ao n8n sem a aprovação final dele**.

## 2026-09-30
- **Painel de Eventos C6 publicado** — run 55191, workflow **`0Ndif0UK2UjTfaIN`**, no projeto
  **Cars2You** do n8n (é onde moram as tabelas que ele lê). 732 KB em
  `Painel de Eventos C6/painel-eventos-c6.html`, site N8N.
- **Representantes saíram da planilha** e passaram a vir de duas **tabelas de dados do n8n**:
  "Carteira C6 - Lojas" (CNPJ, GN, GP) e "Carteira C6 - Gerentes" (o nome de cada usuário). A
  tela mostra o nome, não o login. Linha sem `Base_Data` de data é ignorada — a tabela tem uma
  linha de teste do Caio que daria representante a um CNPJ real.
- **Versão 5, pedidos do Thomas:** score com VMV peso 100 e escala 0–100 sobre o maior da
  coleta; cartão **Performance financeira** (vendido ÷ VMV de todos os publicados; arremate ÷
  FIPE e ÷ VMV); valor fora do cartão Vendidos; Novos lojistas com acessaram/ofertaram/
  compraram; rankings de **usuários GP e GN** lado a lado e o de lojas na linha inteira, com
  GP, GN, primeiro e último acesso; filtros **Usuário GP** e **Usuário GN** no lugar do botão
  GN/GP e do Representante; % FIPE nos veículos; "% C/ VMV atingido" no pátio.
- **Escolhas do Thomas nas dúvidas:** score sobre o maior da coleta (fixo); % FIPE só de quem
  vendeu; Resultado com GP e GN; Performance financeira logo depois de Vendidos. **Minha:** uma
  casa decimal no score.
- **Erro corrigido:** o run 55187 caiu por memória — nó de tabela de dados roda uma vez por item
  de entrada; `executeOnce` resolveu.
- Falta: mandar o link ao C6; arquivar `6o9MSr1CriZ1VUBa` e `53RGtYzUzMoVtxpJ` (o modo
  automático barra o arquivamento).

## 2026-10-26
- **Nasceu o Eventos Fenauto C6** (`automations/n8n-sdk/painel-eventos-fenauto-c6/`): cópia
  do Painel de Eventos C6, mesmo recorte (WL 43), **sem representante** — saíram GN, GP, a
  carteira, a tabela de gerentes, os dois rankings e os dois filtros deles, e o CNPJ da
  consulta. Seis nós, nenhuma tabela de dados.
- **Pedidos do Thomas, na ordem em que vieram:** logo do C6 sozinha à esquerda e a da
  **Fenauto no centro do topo**, no lugar do título e do subtítulo; **loja nova só com
  cadastro num dos dias do evento** (no painel todo, confirmado); **pontuação fora** do
  ranking; ranking de lojas embaixo dos acessos por hora; o **filtro de Data** saiu da gaveta
  e virou botões numa linha própria acima do funil (cadastros, acessos e negociações do dia);
  logo da Fenauto **preta** no claro, com a azul guardada; o painel **abre no escuro**.
- **Duas versões descartadas no caminho:** Fenauto à esquerda do C6 com um fio entre as duas;
  botões de dia de **cadastro** dentro do cartão do funil, cortando só o funil.
- Logo da Fenauto vetorizada do PNG (`design/marca/fenauto/`), inline no HTML para o nó não
  passar de 105 KB. Números da coleta de 26/10 em
  [`indicadores.md`](../../context/banco-de-dados/projetos/c6/indicadores.md).
- 231 provas, `.wf.ts` pronto. **Workflow não criado no n8n** — o Thomas disse "ainda não".
- **Regra nova para todos os projetos:** painel novo abre no tema escuro
  ([decisão](../../memory/decisions/2026-10-26-tema-escuro-padrao.md)).

## 2026-11-03
- **Mega Evento Fenauto (Cars2You)** — irmão do Eventos Fenauto C6 com a identidade da Cars2You
  (`tema.css` sem a camada do C6), logo da Fenauto à esquerda, título no centro. Recorte: eventos
  do **C6 e do IGA** da semana corrente (seg a dom, anda sozinha), teto de 31 dias. Loja nova =
  cadastro pela **campanha da Fenauto** (`user_profiles.register_form_value`) num dia do evento.
  Filtro de evento em botões acima da Data. Pasta `automations/n8n-sdk/painel-eventos-fenauto-cars2you/`,
  273 provas, `.wf.ts` pronto — **workflow não criado**. Feito numa sessão de manhã que não passou
  pelo `/salve`; salvo junto com a da tarde.

## 2026-11-04
- **Análise de Base de Clientes do C6 Lojista trazida para o repo:** o workflow que gera o
  `Analise_Base_Clientes_C6_Lojista_<data>.html` é o **`f6Bw2iiuaWECy9Uz`**, diário às 8h
  (não semanal, e não o `2ECmLRceNEgCCYyb`, que virou legado). Cópia conferida em
  `automations/n8n-sdk/analise-base-c6-lojista/`. Falhas no mês: 17–19/10 (servidor MCP,
  521, nada saiu) e 26–28/10 (Evolution API, 500, o e-mail saiu e o WhatsApp não).
- **Velocidade de Ativação por Coorte em faixas exclusivas** (até 30d · 31–60 · 61–90 ·
  91–180), como na análise dos 6 canais. Provado com o dado do run 68010, colado no n8n pelo
  Thomas e conferido (versão `df75b54b…`). Primeiro run com ela: 05/11, 8h.
- Achado: o comentário do nó de WhatsApp diz que o Tuunelis está fora, e o código o inclui.

## 2026-11-09
- **Eventos Fenauto C6**: logo **C6 Auto** (`design/marca/c6-auto/`), C6 à esquerda, título no
  centro, Fenauto à direita; só eventos do WL 43 com "Fenauto" no nome, na semana.
- **Mega Evento Fenauto (Cars2You)**: só eventos do C6 e do IGA com "Fenauto" no nome.
- Os três painéis da Fenauto foram para a **Rotina Fenauto** (`9CNN9FjRohxaRUZq`, projeto
  Cars2You, de hora em hora 9h–18h seg–sáb, `Fenauto_202611/`). Criada e conferida por md5;
  **inativa**, o run de teste e a ativação esperam o Thomas.

## 2026-11-11
- A **Rotina Fenauto** apareceu **ativa** no n8n (versão `e23de4e9`). No mesmo dia foram publicadas a `07d5ab74` e a `f6dce23d`.
- A `f6dce23d` trouxe a regra do cliente da Fenauto pela campanha de cada operação ("Fenauto 2026 C6" e "Fenauto 2026 IGA") e o filtro Operação no Cars2You. A campanha do C6 não tinha nenhum perfil.

## 2026-11-12
- **Novos lojistas pelo grupo** (pedido do Thomas), nos três painéis da Fenauto. Substitui a regra do formulário.
  - No C6, valem os grupos 69 e 146 ("Parceiros C6 - Geral" e "- Exclusivo SP"). Não existe grupo Fenauto do C6.
  - Ficam fora os usuários internos, os de teste e os do banco, filtrados pelo e-mail.
  - Publicado na versão `531eb3d9`.
- Na mesma tarde, **novos e reativados separados**, cada um com seu cartão, com série própria nos gráficos e com selo e filtro no ranking.
- **Vendidos passa a contar a venda cuja oferta vencedora não tem loja** (lançada por usuário interno, por exemplo a 516768). Publicado na `9d88057c`.
- **Um veículo só:** o carro que volta em outro evento conta uma vez e ocupa uma linha só na tabela. Publicado na `1b947c86`, rodada 69115.
- Em 12/11, o C6 tinha 7 novos e 76 reativados, e 106 veículos para 120 negociações. Fonte: `projetos/mega-evento-fenauto/indicadores.md`.
- Um salvamento pelo editor do n8n desfez um envio feito pelo MCP. Lição: fechar a aba do workflow antes de enviar.

## 2026-11-13
- **As rodadas da Rotina Fenauto caíram desde a manhã** (69187 a 69209). A consulta de lojas do C6 passou do prazo do MCP, de ~16 s ("context deadline exceeded"). A volta dos reativados lia o `access_logs` inteiro desde 10/11, e essa passada cresce a cada dia.
- **Correção:** a volta passou a olhar só as lojas do grupo, pelo índice de `shop_id`. Resultado igual linha a linha, e a consulta de lojas caiu de 19 s para 5 a 9 s. Valeu para os três painéis da Fenauto. Publicado na `2bc7c481`; a rodada 69211 levou 24 s, sem erro. Detalhes em `automations/n8n-sdk/rotina-fenauto/README.md`.
- Republicação conferida: o 24384 tem 93 veículos, 14 vindos do 24368. Fonte: `projetos/mega-evento-fenauto/indicadores.md`.

## 2026-11-16
- **Fenauto congelada na semana do evento e Rotina Fenauto desligada** (pedido do Thomas). Os três painéis mostram só segunda 09/11 a sexta 13/11 (`JANELA_FIXA`), rodada 69497 publicada às 15h16; não há mais atualização de hora em hora. Números em `projetos/mega-evento-fenauto/indicadores.md`.

## 2026-12-02
- **Eventos do C6 até 10/01:** só quatro, todos do WL 43: 24575 (02/12), 24592 (04/12), 24594 (07/12, sem veículo) e 24207 ("Dezembro", 31/12, sem veículo, parece reserva). Nenhum depois de 07/12 criado ainda; a operação cria um a cada 2 ou 3 dias.
- **Novo painel "Evento exclusivo C6"** (`automations/n8n-sdk/painel-evento-exclusivo-c6/`). É uma cópia do Eventos Fenauto C6 com os eventos 24575, 24592 e 24594 pelo id, loja nova desde 01/12 (grupos 69 e 146) e a logo da Cars2You no lugar da Fenauto.
- No n8n, o workflow é o `Uz7RWNV8z4S97w5c`, publicado. Roda de hora em hora, das 9h às 18h, só até 07/12 16:00, quando termina o 24594.
- Cadastros depois do fim do evento não contam: o corte é no minuto do fim. Runs 72294 e 72296 ✅.
- **Despublicar em 08/12.**
- 01/12 teve pico de cadastro no WL 43, com 92 lojas. Números em `projetos/c6/indicadores.md`.

## 2026-12-09
- **Campanha Pós Black Friday** (`Uz7RWNV8z4S97w5c`): campanha encerrada em 07/12 16:00, mas, a pedido do Thomas, o status dos veículos segue atualizado de hora em hora até **15/12 18:00** (`FIM_ULTIMO`; eventos, janela e novos/reativados inalterados). Versão `97bcd78b`, run 73565 ✅. **Despublicar em 16/12.**

## 2026-12-10/11
- **Dashboard "Base de Clientes e Campanhas"** (`automations/dashboard-c6-eventos/`): WL 43, 3 anos, campanhas em amarelo, comparação com × sem campanha, filtros de período/campanha/categoria em 7 abas. Datas das campanhas conferidas no banco (Fenauto 2024 03–05/12, 2025 19–21/11, 2026 09–13/11; Pós Black Friday 24575/24592/24594).
- **Power BI BI0001 C6 Bank:** 4 páginas novas (Visão Geral, Raio-X de Compradores, Raio-X Individual, Evolução e Campanhas), tabelas de campanha, UF/Região e acessos por dia, e medidas limitadas ao C6 (`memory/decisions/2026-12-11-medidas-bi0001-so-c6.md`). Ticket Médio tinha erro e foi corrigido. Arquivo atual `final3.pbix` em Downloads, ainda sem publicar.
- **11/12 (tarde), Êxito de Vendas fechado:** conta todas as vendas dos anúncios, seja quem for o comprador (Thomas); o Êxito de Veículos também. Medida `Total Vendas (todos os compradores)`; o resto segue só C6. Total 34,9% (era 34,0%; 2026: 30,5%). Números em `projetos/c6/indicadores.md`.
- **11/12 (tarde), Evolução:** barras pretas fora de campanha e amarelas com campanha, no mês e no dia (medida `Cor campanha`). A cor não chegava às barras dos 4 gráficos "por mês" (faltava o seletor por ponto); corrigido no `final4.pbix`. O arquivo atual passou a ser **`Downloads/PAINEL GERENCIAL C6.pbix`** (salvo pelo Thomas às 16:10), ainda sem publicar.

