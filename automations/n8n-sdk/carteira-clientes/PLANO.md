# Plano — Carteira de Clientes no n8n (acesso por usuário + dashboard editável)

> Escrito em 2026-12-17. Pedido do Thomas, no mesmo dia:
> "Crie uma tabela de usuários, vamos usar isso para gerenciar quem pode enxergar páginas de relatórios no n8n.
> Crie uma cópia da base de carteiras no n8n, utilize essa cópia para criar uma dashboard em html, todos os dados
> devem ser lidos do n8n via webhook, assim como, na tabela de lojistas deve ser possível editar os campos [13
> campos], além da opção de alterar o consultor limitada a alguns usuários."
>
> É a **primeira aplicação da opção B** (`memory/decisions/2026-12-17-acesso-paginas-n8n.md`): a página é servida
> pelo próprio n8n, o login é por conta e as contas ficam numa Data Table.

**Como usar este arquivo:** uma parte por sessão, na ordem. Abra o Claude Code no `work-brain`, rode `/cerebro`
e cole o **prompt** da parte. Cada prompt é autossuficiente. Ao fim de cada parte, `/salve`.
As decisões já vêm tomadas (seção 1) e só mudam se o Thomas disser. Nada vai ao n8n sem o ok final dele.

## Estado em 17/12/2026 — Partes 1 a 6 feitas (pedido do Thomas: "faça até o fim da parte 6")

| parte | situação |
|---|---|
| 1 | ✅ Acesso Paineis `yYnCUsiEcGeQf8lX` com 9 contas: 7 consultores, donizeti (troca consultor) e admin (`*`). Senha provisória igual para todos, decidida pelo Thomas no lugar das senhas aleatórias de D14 |
| 2 | ✅ Login provado no PC (25 provas) e direto no workflow da carteira: **a página "olá" de teste não foi criada** |
| 3 | ✅ Carteira Clientes `4BhRj8bWFZyaPG9N` (2.307 lojas, 74923) e Carteira Historico `xRliizI7yGUqb7N0`; Importar Carteira `sdjnLRvfqoBjchxg` inativo |
| 4 e 5 | ✅ Workflow Carteira Clientes `WxstHxfcUJzJmp3Y` publicado (versão `9a9be0ad`), os três webhooks; 57 provas; testes no n8n de 74925 a 74931 |
| 6 | ✅ contas, documentação (READMEs, crons, mapa, catálogo, decisão, indicadores) e texto de boas-vindas. ⏳ **D1 em aberto**: o Carteira Comercial (`ksZI8cqSbexqLOre`) segue lendo a planilha até o comercial confirmar que parou de editá-la. ⏳ Medir as execuções por dia depois de uma semana de uso |

Como ficou: `README.md` desta pasta e `../portal-paginas/README.md`.

---

## 0. Visão geral

```
                 ┌──────────── workflow "Carteira Clientes" (projeto Cars2You) ────────────┐
navegador ──GET──► /webhook/paineis/carteira          → Conferir Acesso → HTML COM os dados dentro  (abrir)
   │       ──GET──► /webhook/paineis/carteira-dados   → Conferir Acesso → só o JSON                  (Recarregar)
   │       ─POST──► /webhook/paineis/carteira-salvar  → Conferir Acesso → valida → grava + histórico (Salvar)
   │                        │                                   │
   │               Data Table "Acesso Paineis"        Data Table "Carteira Clientes"
   │               (usuários, senha_hash,             (cópia da planilha, 1 linha por loja)
   │                páginas, permissões)              Data Table "Carteira Historico"
   └── caixa de login do navegador (Basic Auth, 401 + WWW-Authenticate)
```

**Custo por ação (D17):** abrir = **1 execução** (mais 1 do 401 na primeira abertura com o navegador recém-aberto) ·
Recarregar = 1 · Salvar uma loja, com quantos campos forem = 1. Os dados são lidos do n8n pelo webhook nos três
casos: ao abrir, vêm dentro da própria resposta do webhook, e não num segundo pedido.

| parte | o que entrega | depende de | vai ao n8n? |
|---|---|---|---|
| **1** | Tabela de usuários + gerador de senha/hash + 1ª conta | — | sim (Data Table + linhas) |
| **2** | Login compartilhado (`conferir-acesso.js`) provado numa página "olá" de teste | 1 | sim (workflow de teste) |
| **3** | Cópia da carteira numa Data Table (importação única) + histórico | — (pode correr junto da 2) | sim (2 tabelas + workflow de importação) |
| **4** | Workflow Carteira Clientes: webhooks de dados (Recarregar) e de gravação | 1, 2, 3 | sim (webhooks) |
| **5** | Dashboard HTML (local primeiro) e o webhook da página, que entrega o HTML com os dados | 4 | sim (3º webhook) |
| **6** | Abrir para as pessoas, documentar, ligar a Carteira Comercial à tabela nova | 5 | sim |

Pastas: `automations/n8n-sdk/portal-paginas/` (o login compartilhado e o gerador de contas, reaproveitados por esta
e pelas próximas páginas) e `automations/n8n-sdk/carteira-clientes/` (este plano, importação, webhooks e dashboard).
**Cada página com dados mora no seu próprio workflow**, com endereços fixos: assim a página e os dados saem na mesma
execução, e não há endereço variável (`:pagina`) disputando com os fixos.

---

## 1. Decisões já tomadas (padrões; o Thomas muda se quiser)

| # | decisão | padrão adotado | por quê |
|---|---|---|---|
| D1 | Quem é a fonte da carteira depois da cópia | **A Data Table vira a fonte.** Importação **única** da planilha do SharePoint. Depois dela o comercial edita pelo painel, e a planilha fica congelada como arquivo histórico | Duas fontes editáveis divergem em dias. ⚠️ **Confirmar com o comercial antes da Parte 6** |
| D2 | Quem vê o quê | Quem tem a página `carteira` vê **a carteira inteira**. Se o usuário tiver `consultor` preenchido, o filtro Consultor **nasce** nele (pode trocar) | Simples; restringir por consultor fica para depois, se pedirem |
| D3 | Quem edita os 13 campos | `pode_gravar = sim` | Regra da opção B |
| D4 | Quem troca o consultor | `pode_trocar_consultor = sim` (coluna nova, além do desenho da opção B) | Pedido: "limitada a alguns usuários" |
| D5 | Opções de consultor | Os consultores distintos da tabela + "Sem consultor" | Evita nome digitado errado |
| D6 | Chave da loja | `cnpj` com 14 dígitos. Linha sem CNPJ válido ganha `SEM-CNPJ-<n>` e é listada no relatório da importação. CNPJ repetido em duas abas fica com a **primeira** e entra no relatório | Mesma chave do `carteira-comercial.json` |
| D7 | Edição simultânea | Cada linha tem `versao` (número). O POST manda a versão lida; se mudou, o servidor responde **409** e o painel recarrega a linha e avisa "alterado por X às HH:MM" | Ninguém apaga a edição do outro sem ver |
| D8 | Auditoria | Toda gravação vira uma linha em **Carteira Historico** (`cnpj`, `campo`, `antes`, `depois`, `quem`, `em`) | A troca de consultor é restrita: precisa de rastro |
| D9 | Datas | Texto `AAAA-MM-DD` na tabela (nunca tipo data), hora de Brasília em `alterado_em` | Alerta do brain: o banco e o n8n respondem em UTC |
| D10 | Listas dos campos | Seção 2 abaixo. Importação **não perde texto**: só junta grafias do mesmo valor (caixa, acento, "Whatsapp/Ligação" = "WhatsApp / Ligação"). Valor fora da lista fica como está e aparece no painel como "(fora da lista)" | A planilha tem texto livre bagunçado (telefone digitado em "Cadastro Confere", data em "Proxima Acao") |
| D11 | Onde mora o HTML servido | **Dentro do workflow** (nós de peças, ≤ 56 KB cada, `_divide.js`), não no SharePoint | Abrir a página não depende do token do SharePoint (que costuma voltar 500 na 1ª chamada) |
| D12 | Tema | **Escuro** ao abrir, `design/tokens/tema.css`, modelo `design/modelos/dashboard-escuro.html` | Regra 7 |
| D13 | Regra 9 (offline) | Exceção declarada: a página só fala com o próprio n8n (mesmo endereço) | Sem isso não há leitura nem gravação |
| D14 | Senhas | Geradas por script (16 caracteres), gravadas **só** em `~/.paineis-n8n-senhas.txt` (fora do repo, nunca no chat). Na tabela vai o SHA-256 de `sal + senha`; o sal em `~/.paineis-n8n.env` e numa credencial/variável do n8n | Regra de privacidade; o Claude não deve ver a senha |
| D15 | Log de acesso | **Desligado** no começo (cada linha é uma execução a mais); o histórico de edição basta | Custo por execução no n8n Cloud |
| D16 | Endereços | Todos sob `/webhook/paineis/…`, fixos (um por página e ação), sem `:pagina` | O navegador reenvia o login sozinho para endereços da mesma pasta |
| D17 | Abrir com 1 execução | O webhook da página lê a carteira e entrega o HTML **com os dados dentro** (marcador `__DADOS__` trocado na hora). O `carteira-dados` serve só ao Recarregar. Depois de salvar, a resposta do POST traz a linha nova: nada de recarregar tudo | Cada chamada de webhook é uma execução da cota do n8n Cloud (17/12: Starter 2.500/mês, Pro 10.000/mês, preços públicos). Duas chamadas por abertura dobravam o gasto de abrir |

## 2. Os campos

**Somente leitura** (vêm da planilha): Prioridade, Razao Social, CNPJ, UF, Cidade, Telefone, Contato, Temperatura,
Potencial, Score, Ultima Compra, Meses sem comprar, Veiculos, Volume Total (R$), Ticket Medio (R$), Veiculos/mes,
Volume Medio Mensal (R$), Perfil de Produto, Perfil Predominante, % Seminovos, % Usados Jovens, % Usados Maduros,
% Usados Velhos, Compra Caminhao, Compra Implemento, Compra Onibus, Compra Equip./Guindaste, Compra Leves Tambem,
1a Compra, Relacionamento (meses), Origem da Carteira, Segmento, Observacao. Mais `carteira` = `leves` (abas
Bianca, Gabriela, Isabella, Larissa, Renata) ou `pesados` (Patricia e a aba de pesados que estiver no lugar de
Rodrigo Azevedo, hoje Vitor); coluna que a aba não tem fica vazia.

**Editáveis** (13 + consultor). Listas tiradas dos valores preenchidos na cópia de 22/10 (1.603 linhas); refazer
a contagem na importação (Parte 3):

| campo (planilha) | coluna na tabela | controle | opções |
|---|---|---|---|
| Data do Ultimo Contato | `data_ultimo_contato` | data | — |
| Canal | `canal` | lista | WhatsApp · Ligação · WhatsApp e Ligação · Lista · E-mail · Visita · Outro |
| Falei Com | `falei_com` | texto (80) | — |
| Resultado do Contato | `resultado_contato` | lista | Atendeu · Não atendeu · Aguardando retorno · Retornar depois · Número errado · Venda concretizada · Atento à plataforma · Outro |
| O Que o Cliente Procura | `o_que_procura` | texto com sugestões (200) | Oportunidades Banco e LM · Oportunidades LM · Oportunidades Banco · Leves · Pesados · Leves e utilitários |
| Motivo de Nao Comprar | `motivo_nao_comprar` | lista | Ainda avaliando · Preço acima do esperado · Comprando no concorrente · Não tem o perfil que procura · Problema de pós-venda anterior · Sem capital no momento · Não está comprando no momento · Já está comprando · Outro |
| Feedback do Cliente | `feedback_cliente` | texto longo (500) | — |
| Pendencia Financeira | `pendencia_financeira` | lista | Não · Sim - em aberto · Sim - documentação · Sim - placa a pagar |
| Detalhe da Pendencia | `detalhe_pendencia` | texto (200) | — |
| Proxima Acao | `proxima_acao` | texto com sugestões (200) | Fomentar ofertas para os eventos ativos · Apresentar eventos vigentes · Acompanhar a trajetória · Tentar novo contato · Efetuar a compra |
| Data da Proxima Acao | `data_proxima_acao` | data | — |
| Situacao do Cliente | `situacao_cliente` | lista | A trabalhar · Em contato · Em negociação · Comprou · Sem retorno · Sem interesse |
| Cadastro Confere | `cadastro_confere` | lista | Sim · Telefone errado · Sem telefone · Outro dado errado |
| Consultor Responsavel | `consultor` | lista (só `pode_trocar_consultor`) | D5 |

"Venda concretizada LM", "… Banco VW" etc. **não** são achatados na importação (D10): ficam como estão, "(fora da
lista)", e a pessoa escolhe o valor novo quando editar.

Colunas de controle: `versao` (número), `alterado_em`, `alterado_por`, `importado_em`, `aba_origem`.

---

## Parte 1 — Tabela de usuários

**Entrega:** Data Table **Acesso Paineis** no projeto Cars2You, script que gera senha + hash, 1ª conta (Thomas).

Colunas (todas texto): `usuario` (e-mail minúsculo), `nome`, `senha_hash`, `paginas` (`carteira,…` ou `*`),
`pode_gravar` (`sim`/`nao`), `pode_trocar_consultor` (`sim`/`nao`), `consultor` (nome igual ao da carteira, ou
vazio), `ativo` (`sim`/`nao`), `criado_em`, `obs`.

**Pronto quando:** a tabela existe com a linha do Thomas (`paginas=*`, tudo `sim`); o script gera hash idêntico ao
que o nó Crypto do n8n gera para a mesma entrada (prova com senha de teste); nenhuma senha ou sal no repo.

```text
PROMPT — PARTE 1 (tabela de usuários)

Leia automations/n8n-sdk/carteira-clientes/PLANO.md (seções 0, 1 e "Parte 1") e
memory/decisions/2026-12-17-acesso-paginas-n8n.md. Vamos fazer só a Parte 1.

1. Crie a pasta automations/n8n-sdk/portal-paginas/ com:
   - gera-conta.js: recebe usuário, nome e permissões; gera senha aleatória de 16 caracteres; calcula
     senha_hash = SHA-256 hex de (SAL + senha), com o SAL lido de ~/.paineis-n8n.env (crie o arquivo com um sal
     aleatório se não existir); grava "usuario;senha" em ~/.paineis-n8n-senhas.txt (fora do repo) SEM imprimir a
     senha no terminal; imprime só a linha pronta para a Data Table (sem a senha).
   - Opção --teste: usa sal e senha fixos de teste e imprime o hash, para comparar com o n8n.
   - README.md da pasta: o que é, colunas da tabela, como criar/bloquear conta, onde ficam sal e senhas.
2. Mostre-me as colunas e a linha da minha conta antes de criar qualquer coisa no n8n. Depois do meu ok:
   - get_user_preferences do n8n; criar a Data Table "Acesso Paineis" (projeto Cars2You), todas as colunas texto;
   - inserir a minha linha (paginas=*, pode_gravar=sim, pode_trocar_consultor=sim, ativo=sim).
3. Guarde o sal também no n8n de um jeito que o workflow leia sem ele aparecer no código (variável ou credencial;
   veja o que o plano do n8n permite e me diga qual escolheu).
4. Prova: com a opção --teste, o hash do script tem que bater com o de um nó Crypto (SHA256, hex) num workflow de
   teste rodado à mão, ou com test_workflow com dado fixo. Registre o resultado no README.
5. Atualize mapa.md (linha da pasta portal-paginas) e automations/crons.md se algo agendado surgir (não deve).
Não escreva nenhuma senha real no chat, no repo ou no n8n além do hash.
```

---

## Parte 2 — Login compartilhado, provado numa página de teste

**Entrega:** o nó **Conferir Acesso** (Code, arquivo `portal-paginas/conferir-acesso.js`), que toda página com
login vai usar, e o workflow de teste **Página Olá (teste)** (projeto Cars2You), que prova o login com dois
endereços fixos: `paineis/ola` (página, com os dados do usuário já dentro, como fará a carteira) e
`paineis/ola-dados` (só o JSON, como fará o Recarregar).

Fluxo: Webhook GET fixo (sem autenticação pronta, responde pelo nó Respond to Webhook) → ler a linha do usuário em
Acesso Paineis → Crypto SHA-256 de `sal + senha` → **Conferir Acesso** → liberado: HTML (ou JSON); negado: 401 com
`WWW-Authenticate: Basic realm="Paineis Cars2You"` e corpo curto ("Acesso negado"). A página `ola` mostra
"Olá, <nome>" e as permissões, que vieram dentro da resposta, e tem um botão Recarregar que busca o `ola-dados`.

**Pronto quando:** sem login → caixa do navegador; senha errada → 401 de novo; usuário `ativo=nao` → 401; página
fora de `paginas` → 403 "Sem acesso a esta página"; login certo → página **numa execução só** (conferir no histórico
do n8n); o Recarregar leva o cabeçalho `Authorization` sozinho (provar no navegador, aba de rede) e gasta 1 execução.

```text
PROMPT — PARTE 2 (login compartilhado)

Leia automations/n8n-sdk/carteira-clientes/PLANO.md (seções 0, 1 e "Parte 2"),
automations/n8n-sdk/portal-paginas/README.md e memory/decisions/2026-12-17-acesso-paginas-n8n.md.
A Parte 1 já está feita (Data Table "Acesso Paineis" e o sal no n8n). Vamos fazer só a Parte 2.

1. Em automations/n8n-sdk/portal-paginas/:
   - conferir-acesso.js: nó Code que recebe os cabeçalhos do webhook, a linha do usuário e o hash calculado, e
     devolve { liberado, status (200/401/403), usuario, nome, pode_gravar, pode_trocar_consultor, consultor }.
     Regras: sem cabeçalho Basic → 401; usuário inexistente, ativo≠sim ou hash diferente → 401 (mesma mensagem,
     sem dizer qual falhou); página fora de "paginas" (aceita "*") → 403. Comparação de hash em tempo constante.
   - ola.wf.ts gerado por script (padrão dos outros painéis), com dois Webhooks GET de endereço FIXO,
     "paineis/ola" e "paineis/ola-dados" (nada de ":pagina"), Respond to Webhook com 401 + WWW-Authenticate:
     Basic realm="Paineis Cars2You", 403, ou a resposta. O "ola" entrega o HTML com os dados do usuário trocados
     no marcador __DADOS__ (Content-Type text/html; charset=utf-8), numa execução só; o "ola-dados" entrega o
     mesmo JSON, para o botão Recarregar. É o molde de toda página com login (D16, D17).
   - prova-local.js com as provas do conferir-acesso (sem cabeçalho, base64 quebrado, senha errada, inativo,
     página fora, "*", acento no nome) e servidor-teste.js em localhost imitando o webhook com os MESMOS arquivos
     de nó (padrão de painel-resultados/status-manual/servidor-teste.js), com entrada em .claude/launch.json.
2. Prove tudo no servidor de teste pelo navegador interno, inclusive o Recarregar levando Authorization.
3. validate_workflow no .wf.ts. Mostre-me o resultado e peça o ok. Depois do ok: criar o workflow, publicar,
   e testar contra o n8n de verdade com curl (sem senha → 401; conta de teste criada pelo gera-conta.js com
   paginas=ola → 200; conta com outra página → 403). Conte no histórico do n8n quantas execuções saíram de cada
   ação: abrir (esperado 1, mais 1 do 401 da primeira vez) e Recarregar (1). Apague a conta de teste no fim ou
   marque ativo=nao.
4. Registre no README: endereços, id do workflow, versão, provas, e as execuções medidas por ação.
   Atualize automations/crons.md (webhook sempre ligado) e mapa.md.
```

---

## Parte 3 — Cópia da carteira no n8n

**Entrega:** Data Tables **Carteira Clientes** (colunas da seção 2, todas texto menos `versao`) e **Carteira
Historico** (`cnpj`, `campo`, `antes`, `depois`, `quem`, `em`); workflow **Importar Carteira** (gatilho manual) que
lê a planilha do SharePoint pelo mesmo caminho do Carteira Comercial (`ksZI8cqSbexqLOre`), lê **todas as abas de
consultor**, normaliza (D6, D10) e grava. Relatório da importação (linhas por aba, sem CNPJ, CNPJ repetido, valores
fora da lista por campo).

**Pronto quando:** a contagem da tabela bate com o `carteira-comercial.json` do mesmo dia (por consultor; em 16/12
eram 2.307 CNPJ) ou a diferença está explicada linha a linha no relatório; rodar de novo **não duplica** (upsert pelo
`cnpj`) e **não apaga edição** (ver passo 4 do prompt).

```text
PROMPT — PARTE 3 (cópia da carteira)

Leia automations/n8n-sdk/carteira-clientes/PLANO.md (seções 1, 2 e "Parte 3") e
automations/n8n-sdk/carteira-comercial/README.md + tratar-carteira.js (como o n8n já lê a planilha).
Vamos fazer só a Parte 3.

1. Descubra no workflow ksZI8cqSbexqLOre (get_workflow_details, só leitura) como a planilha é baixada e lida.
   O Importar Carteira usa o mesmo download, mas lê TODAS as abas de consultor (a "Todos os Clientes" só dá
   CNPJ/consultor). Aba de consultor = toda aba que não seja "Todos os Clientes"; carteira = pesados se a aba tiver
   a coluna "Compra Caminhao", senão leves.
2. Em automations/n8n-sdk/carteira-clientes/:
   - normalizar-carteira.js (nó Code): cabeçalhos da planilha → colunas da seção 2; CNPJ só dígitos (D6);
     datas em AAAA-MM-DD (data do Excel em número também); junta só grafias do mesmo valor (D10), nunca troca o
     sentido; consultor = nome da aba; versao=1; importado_em em hora de Brasília. Devolve as linhas e um relatório.
   - prova-local.js com casos: CNPJ com máscara, sem CNPJ, repetido entre abas, data como número do Excel,
     "Whatsapp/Ligação" → "WhatsApp e Ligação", "Venda concretizada LM" mantido, telefone em Cadastro Confere
     mantido, aba de pesados com colunas próprias.
   - Teste local com a planilha de reserva Downloads/carteiras-cars2you-2026-09(1).xlsx (de 22/10, só para
     provar o código; dado real fora do git).
3. Mostre-me: as colunas das duas tabelas, o relatório da importação local e o .wf.ts validado. Depois do ok:
   criar as duas Data Tables (projeto Cars2You) e o workflow Importar Carteira (manual, sem agenda), rodar uma vez.
4. Rodar de novo tem que ser seguro: upsert pelo cnpj; linha com versao > 1 (já editada no painel) NÃO tem os
   13 campos nem o consultor sobrescritos, só os de leitura. Prove rodando a importação duas vezes.
5. Confira contra o carteira-comercial.json do dia (contagem por consultor) e registre os números em
   context/banco-de-dados/projetos/carteira-clientes/indicadores.md (fonte única, com data e como foi medido).
   README da pasta com ids das tabelas, do workflow e como reimportar. Atualize mapa.md.
```

---

## Parte 4 — Workflow Carteira Clientes: dados e gravação

**Entrega:** workflow **Carteira Clientes** (o mesmo que, na Parte 5, ganha o webhook da página) com dois
webhooks, os dois passando pelo mesmo `conferir-acesso.js` (cópia byte a byte, provada):

- **GET `paineis/carteira-dados`** (usado pelo Recarregar) → `{ ok, lido_em, eu: { nome, pode_gravar,
  pode_trocar_consultor, consultor }, listas: { canal: [...], ... , consultores: [...] }, campos: [...],
  linhas: [[...], ...] }` (linhas em arrays na ordem de `campos`, para encolher o JSON). O nó **Montar Dados** que
  gera este JSON é o mesmo que a Parte 5 usa para pôr os dados dentro da página: um nó, duas saídas.
- **POST `paineis/carteira-salvar`** (JSON) `{ cnpj, versao, mudancas: { campo: valor } }` → valida: usuário com
  `pode_gravar`; só campos editáveis; `consultor` só com `pode_trocar_consultor` (senão 403); lista fechada aceita
  só valor da lista ou vazio (o valor antigo "fora da lista" pode ficar); data válida; tamanhos da seção 2;
  `versao` igual à da tabela (senão 409 com a linha atual). Grava a linha (versao+1, alterado_em, alterado_por =
  `nome` da conta) e uma linha de histórico por campo mudado. Responde a linha nova, que o painel aplica sem
  recarregar a carteira (D17).

**Pronto quando:** provas locais de cada recusa (403, 409, 400 com o motivo) e de gravação; contra o n8n: ler,
gravar um campo numa loja de teste, ver o histórico, voltar o valor.

```text
PROMPT — PARTE 4 (dados e gravação da carteira)

Leia automations/n8n-sdk/carteira-clientes/PLANO.md (seções 0, 1, 2 e "Parte 4"), os READMEs de
portal-paginas/ e carteira-clientes/. Partes 1 a 3 feitas. Vamos fazer só a Parte 4.

1. Em automations/n8n-sdk/carteira-clientes/:
   - listas.js: as listas da seção 2 do plano (uma fonte só; o painel e o workflow leem daqui).
   - montar-dados.js (GET; escrito para ser reaproveitado pelo webhook da página na Parte 5) e
     validar-salvar.js + gravar-resposta.js (POST), como nós Code.
   - carteira.wf.ts gerado por script, workflow "Carteira Clientes": Webhook GET e POST de endereço fixo em
     "paineis/carteira-dados" e "paineis/carteira-salvar", Respond to Webhook, leitura do usuário em Acesso
     Paineis + Crypto + conferir-acesso.js (o mesmo arquivo da Parte 2, prova de que é idêntico), Data Table
     get/upsert, histórico. O script já deve prever o 3º webhook (página) que a Parte 5 acrescenta.
   - prova-local.js: recusas (sem login, sem pode_gravar, consultor sem permissão, campo não editável, valor fora
     da lista, data inválida, texto longo demais, versão velha → 409) e gravação (versao+1, histórico por campo,
     valor "fora da lista" antigo preservado quando não mexido).
   - servidor-teste.js imitando os dois webhooks com os mesmos nós e uma "tabela" em arquivo fora do git.
2. Meça o tamanho do JSON do GET com a carteira inteira (meta: < 1,5 MB) e o tempo do Data Table get no n8n.
3. validate_workflow, mostre-me e peça o ok. Depois do ok: criar, publicar e testar com curl contra o n8n
   (conta de teste com pode_gravar; mudar o feedback_cliente de UMA loja combinada comigo, conferir o histórico
   e voltar o valor). Cuidado com acento no curl do Git Bash (mandar UTF-8 codificado).
4. README com endereços, ids, versão, formato do JSON e provas; crons.md e mapa.md.
```

---

## Parte 5 — Dashboard HTML

**Entrega:** `carteira-clientes/montar-pagina.js` (gera o HTML com o marcador `__DADOS__` no lugar dos dados) e o
3º webhook do workflow Carteira Clientes, **GET `paineis/carteira`**: confere o acesso, lê a carteira, passa pelo
mesmo Montar Dados da Parte 4, troca o `__DADOS__` pelo JSON e entrega o HTML. **Abrir = 1 execução** (D17).
O Recarregar busca o `carteira-dados`; salvar aplica a linha devolvida pelo POST.

Conteúdo (modelo escuro, `tema.css`, regras de layout; ler `design/regras-de-layout.md` antes):

- **Topo:** título "Carteira de Clientes", "lido às HH:MM", nome do usuário, botão Recarregar (gasta 1 execução:
  a dica do botão diz isso; nada de recarga automática por tempo), tema.
- **Filtros** (gaveta, regra 5c): Consultor (nasce no do usuário, D2), Carteira (leves/pesados), UF, Temperatura,
  Prioridade, Situação, Próxima ação (vencida / hoje / 7 dias / sem data), busca por nome ou CNPJ.
- **KPIs:** lojas · contatadas nos últimos 30 dias (%) · próximas ações vencidas · em negociação · com pendência
  financeira · cadastro a corrigir.
- **Gráficos:** lojas por consultor (barras, com o contatado em 30 dias), situação do cliente (funil, regra 3b),
  temperatura × prioridade (tabela de calor), contatos por semana (a partir de `data_ultimo_contato`).
- **Tabela de lojistas:** colunas principais (prioridade, razão social, cidade/UF, consultor, temperatura, último
  contato, situação, próxima ação e data), ordenável, com paginação. Clicar na linha abre a **gaveta de edição**
  com os 13 campos nos controles da seção 2 e, para quem pode, o Consultor. Botão Salvar → POST; sucesso atualiza a
  linha e os KPIs sem recarregar; 409 mostra quem mudou e recarrega a linha; sem `pode_gravar` a gaveta abre só
  para leitura. Ao lado, o histórico da loja (opcional nesta parte: pode ficar para a 6).
- **Exportar CSV** da tabela filtrada (aqui funciona, a página é servida pelo n8n).

**Pronto quando:** provas de layout rodando no navegador (regra 12) com dado de teste e com a cópia real local;
editar, salvar, ver o 409 e o modo só leitura no servidor de teste; depois, no n8n de verdade, com a conta do
Thomas, e o histórico de execuções mostrando 1 por abertura, 1 por Recarregar e 1 por gravação.

```text
PROMPT — PARTE 5 (dashboard)

Leia automations/n8n-sdk/carteira-clientes/PLANO.md (seções 0, 1, 2 e "Parte 5"), design/regras-de-layout.md,
design/modelos/dashboard-escuro.html e os READMEs de portal-paginas/ e carteira-clientes/.
Partes 1 a 4 feitas. Vamos fazer só a Parte 5.

1. montar-pagina.js gera o HTML (tema escuro, tema.css embutido) com o marcador __DADOS__ onde entra o JSON do
   Montar Dados. Ao abrir, a página usa os dados que vieram dentro dela (nenhum fetch). O botão Recarregar faz
   fetch de ./carteira-dados (mesma pasta, leva o login sozinho); salvar faz POST em ./carteira-salvar e aplica a
   linha devolvida. Listas e permissões vêm do JSON (nada fixo no HTML). Monte tudo que a seção "Parte 5" lista.
   Mockup primeiro: mostre-me a tela com dado de teste no servidor-teste antes de fechar os detalhes.
2. prova-local.js: filtros, KPIs, gaveta (campos certos, listas, consultor só para quem pode, só leitura sem
   pode_gravar), salvar (sucesso, 400, 403, 409), Recarregar, CSV, e que abrir não faz nenhum pedido de rede.
   Provas de layout no navegador (regra 12), inclusive 375 px.
3. Divida o HTML em peças ≤ 56 KB (padrão _divide.js) e acrescente ao carteira.wf.ts o 3º webhook, GET fixo
   "paineis/carteira": Conferir Acesso → Data Table get → Montar Dados → troca do __DADOS__ → Respond com o HTML.
4. Peça o ok. Depois do ok: atualizar o workflow Carteira Clientes, publicar, abrir
   https://cars2you.app.n8n.cloud/webhook/paineis/carteira no navegador interno (eu faço o login), conferir
   leitura e uma gravação combinada comigo, e contar as execuções de abrir, Recarregar e salvar.
5. README, mapa.md, regras de layout novas (se houver) em design/regras-de-layout.md.
```

---

## Parte 6 — Abrir para as pessoas e fechar o circuito

**Entrega:** contas das pessoas, aviso de uso, documentação, e a Carteira Comercial lendo a tabela nova (D1).

```text
PROMPT — PARTE 6 (abrir e fechar o circuito)

Leia automations/n8n-sdk/carteira-clientes/PLANO.md (seção 1 e "Parte 6") e os READMEs de portal-paginas/,
carteira-clientes/ e carteira-comercial/. Partes 1 a 5 feitas. Vamos fazer só a Parte 6.

1. Contas: peça-me a lista (nome, e-mail, consultor, pode_gravar, pode_trocar_consultor). Gere com o
   gera-conta.js (senhas só em ~/.paineis-n8n-senhas.txt) e, com meu ok, insira na Acesso Paineis.
   Escreva um texto curto de boas-vindas (endereço, como entrar, que a senha é pessoal) para eu mandar.
2. D1: confirme comigo que o comercial parou de editar a planilha. Com o ok, mude o Carteira Comercial
   (ksZI8cqSbexqLOre) para montar o carteira-comercial.json a partir da Data Table "Carteira Clientes"
   (cnpj → consultor, nome → consultor), mantendo as guardas que falham alto. Prove que o JSON novo dá a mesma
   contagem por consultor que o de antes no mesmo dia (Radar, Painel de Eventos e Omie leem dele).
3. Meça as execuções por dia no n8n depois de uma semana de uso e registre (custo da opção B).
4. Atualize: catalogo-relatorios/relatorios.json, automations/crons.md, mapa.md, estado-atual.md (via /salve),
   e a decisão da opção B com "aplicada em <data> na Carteira de Clientes".
```

---

## Riscos conhecidos

- **Basic Auth não tem "sair"**: fecha o navegador. Senha quem troca é o Thomas (gera-conta.js de novo).
- **Força bruta**: o webhook não limita tentativas. Senha de 16 caracteres aleatórios reduz o risco; se preocupar,
  somar um contador de falhas por usuário na Acesso Paineis.
- **Custo** (D17): abrir = 1 execução (+1 do 401 na primeira abertura com o navegador recém-aberto), Recarregar = 1,
  salvar uma loja = 1. **O grosso é salvar**: 10 pessoas que abrem 3 vezes por dia e salvam 20 contatos dão perto de
  5.100 execuções por mês em 22 dias úteis (estimativa de 17/12, sem medição). Antes da Parte 6, ver o plano e o uso
  em Settings → Usage and plan no n8n; a Parte 6 mede o uso real depois de uma semana.
- **Fechar a aba do workflow no editor antes de enviar pelo MCP** (em 12/11 um salvamento antigo desfez 7 nós).
- **Dado pessoal**: telefone e contato de loja ficam no n8n e no navegador de quem tem acesso; nada disso no git.
