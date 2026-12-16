# Prompt de desenvolvimento — Painel de Resultados (comitentes)

> Escrito em 2026-12-14, no início do projeto. Cole este arquivo inteiro numa sessão do Claude Code
> aberta no `work-brain` (depois do `/cerebro`). Ele é autossuficiente: diz o que construir, de onde
> vem cada dado, o que já está decidido no brain e o que ainda precisa de resposta do Thomas.

> 🔁 **Mudança de 14/12 (Thomas): o desenvolvimento começa pela LM, não pelo C6.** O exemplo é
> `dados/entrada/Resultado cars2you 09-12.xlsx` (colunas `APROVAÇÃO LM` = APROVADO / CONTRA /
> RETIRAR ANUNCIO, `VALOR CONTRA`, `ID CARS2YOU` = id do anúncio, e uma aba CONTRAPROPOSTA com o
> desfecho das contras). Perfil, cruzamento com o banco e perguntas no `README.md`; números em
> `context/banco-de-dados/projetos/painel-resultados/indicadores.md`. Onde este prompt diz "C6",
> leia "LM" (loja vendedora 9830, whitelabel 7), e a chave é o **id do anúncio**, não placa + data.
> As colunas de saída da LM estão em aberto (a Eventos Bancos não tem aba da LM). O resto da
> arquitetura vale como está.

---

## 1. O que é

Um **painel em HTML, gerado por um workflow do n8n**, que mostra o resultado das vendas de cada
comitente cruzando duas fontes:

1. **A resposta do comitente**: um Excel que ele manda por e-mail depois de cada evento, dizendo se
   **aprova ou não** a oferta vencedora de cada veículo (coluna "condicional").
2. **O banco da Cars2You**: a venda (oferta vencedora, loja compradora, usuário) e o **status de
   pagamento**, mais o consultor da **carteira comercial** (`carteira-comercial.json`, atualizado
   todo dia às 6h pelo n8n).

A saída tem duas partes: o **painel** (HTML no SharePoint) e o **relatório exportável** (tabela com
todas as colunas da aba **C6 Bank** da planilha operacional `Downloads/Eventos Bancos.xlsx` mais o
status de aprovação do comitente).

**Fase 1: só o C6** (whitelabel 43). A estrutura nasce preparada para os outros comitentes (GM,
Bradesco, Banco VW, Creditas, Toyota, Mercado Pago, Kinto, Kovi, Banco do Brasil, Scania…, que são as
outras abas da mesma planilha), mas nenhum deles entra agora.

Pasta do projeto: `automations/n8n-sdk/painel-resultados/` (este arquivo é o primeiro). Frente: `c6`.

---

## 2. Antes de escrever código, leia

| o quê | por quê |
|---|---|
| `context/banco-de-dados/README.md` | qual arquivo responde a qual pergunta do banco |
| `context/banco-de-dados/plataforma/dominios.md`, seções `advertisement_negotiations.status` e `transactions.situation` | o status de pagamento vem daqui |
| `context/banco-de-dados/projetos/precificacao/definicoes.md`, seções "Venda" e "Valor da venda" | a definição de venda (última negociação 2/3/7) e de valor (`offers.price` por `offer_actual_id`) são **fonte única**: use as mesmas |
| `context/banco-de-dados/plataforma/acessos.md` + `automations/bancos/README.md` | conexão direta (VPN) para provar local; limites do MCP |
| `automations/n8n-sdk/carteira-comercial/README.md` | formato do `carteira-comercial.json` e a regra da `normNome`, que **tem que ser idêntica** em quem consome |
| `automations/n8n-sdk/painel-evento-exclusivo-c6/` (`montar-consultas.js`, `_divide.js`, `_confere_n8n.py`, `build_wf.py`) | o irmão mais próximo: WL 43, vendidos com a vencedora, divisão do Montar Painel em nós ≤ 56 KB, conferência por md5 |
| `automations/n8n-sdk/painel-eventos-cars2you/` | padrão da tabela com **Exportar CSV**, cartões por comitente, filtros |
| `design/regras-de-layout.md`, `design/tokens/tema.css`, `design/tokens/tema-c6.css`, `design/marca/c6-auto/` | layout decidido, cores e logo; **copiar o modelo, não inventar layout** |
| `estado-atual.md`, seção "Alertas críticos" | limites do MCP (~16 s por consulta, 50 linhas), nó de leitura roda por item (`executeOnce`), fuso, CRLF |

---

## 3. Entrada: o e-mail do comitente

### 3.1 O exemplo para desenvolver

- **Assunto:** `Resultado Evento Cars2you C6 lojistas - 07.12.26`
- **De:** `thais.martins@cars2you.com.br` · **Para:** Thomas
- **Anexo:** Excel com, no mínimo, **data do leilão**, **chassi ou placa** e **"condicional"** (o
  status de aprovação do comitente sobre a oferta).

✅ **Atualização de 14/12: o anexo foi perfilado** (`README.md` da pasta). Ele é o arquivo que a
Cars2You **manda** ao C6 (30 anúncios, status Sem Ofertas / Em analise, boleto, repasse, laudo) e
**não tem a coluna "condicional"**. A origem da aprovação do comitente está em aberto (README,
"Pergunta aberta"). O texto abaixo é de antes do perfil.

🔴 **O anexo ainda não foi visto.** O conector do Microsoft 365 cai no Conditional Access
(`AADSTS53003`, de novo em 14/12). **Passo zero:** pedir ao Thomas que salve o anexo em
`automations/n8n-sdk/painel-resultados/dados/entrada/` (pasta fora do git, ver §9) e **perfilar
antes de supor**: abas, linha do cabeçalho, nome exato das colunas, tipos (data como texto
`dd/mm`, `dd.mm`, `dd/mm/aa` ou data do Excel; placa com e sem hífen), **valores distintos da coluna
"condicional"**, linhas vazias e linhas de total. O que sair daí vai para o README da pasta, e é
isso que define o normalizador, não esta descrição.

Ao ler, normalize o cabeçalho (sem acento, minúsculo, sem espaço sobrando) e procure as colunas
por **sinônimos** (`data do leilão` / `data` / `evento data`; `placa`; `chassi`; `condicional` /
`status` / `aprovação`). Coluna obrigatória que faltar **falha alto** com mensagem dizendo qual,
mesma filosofia da Carteira Comercial: arquivo ruim não pode virar painel errado sem aviso.

### 3.2 Como o arquivo chega ao n8n (a regra de e-mail vem depois)

O Thomas vai criar uma regra no Outlook. Antes de escolher o gatilho, **conferir no n8n**
(`list_credentials`, só leitura) se existe credencial Microsoft Outlook com leitura de e-mail:

| caminho | quando | como |
|---|---|---|
| **A. n8n lê o e-mail** | existe credencial Outlook com `Mail.Read` | regra do Outlook move os e-mails do comitente para uma pasta (ex.: `Resultados Comitentes/C6`); o n8n lê essa pasta (Outlook Trigger, ou agenda + "Get many messages" filtrando por remetente e assunto `Resultado Evento*C6*`) e baixa o anexo |
| **B. o anexo vai para o SharePoint** | não existe, ou o Conditional Access também barra o n8n | um fluxo do Power Automate (ou a regra + OneDrive) grava o anexo em `Painel de Resultados/_entrada/C6/` no site N8N; o n8n lê a pasta com a **credencial do SharePoint que já funciona** no Radar e nos painéis |

Recomendação: **B**, se A não estiver pronto. Reaproveita uma credencial provada e deixa o
arquivo bruto guardado no SharePoint (auditável). A decisão é do Thomas (§10).

### 3.3 Histórico e repetição

Cada e-mail traz **um evento**. O painel mostra **todos os eventos acumulados**:

- Guardar cada resposta processada num acumulado (`Painel de Resultados/_dados/respostas-c6.json`
  ou tabela de dados do n8n), com a chave **veículo + data do leilão** e a origem (id do e-mail ou
  nome do arquivo, data de recebimento).
- **Idempotente:** reprocessar o mesmo e-mail não duplica nada. Resposta nova para o mesmo veículo e
  evento **substitui** a anterior e guarda a data da troca.
- Para o desenvolvimento, carregar os eventos de dezembro que já existem (o de 07.12 e, se o Thomas
  tiver, os anteriores) como carga inicial.

---

## 4. O cruzamento com o banco

### 4.1 Do arquivo ao veículo

1. **Placa** normalizada: maiúscula, sem hífen e sem espaço (`EKX-5I75` → `EKX5I75`). **Chassi**:
   17 caracteres, maiúsculo. Se vierem os dois, chassi ganha. Se o valor não parecer placa nem
   chassi, a linha vai para "não identificado", com o valor original.
2. Veículo → anúncio(s) → negociação **no evento do C6 daquela data**: evento com
   `event_whitelabels.whitelabel_id = 43` e data de fim (ou início) igual à data do leilão. O mesmo
   carro volta em vários eventos (a planilha tem 952 linhas e 811 placas distintas), então **a data
   é parte da chave**, não detalhe.
3. Na negociação daquele evento: `offer_actual_id` → `offers` (valor, loja e usuário vencedores) →
   `shops` (razão social, CNPJ) e `users` (nome, e-mail, celular).
4. Placa que bate com **mais de um** evento na mesma data, ou com **nenhum**, fica marcada
   (`ambíguo` / `não encontrado no banco`). Nada de escolher em silêncio.

Nas consultas, filtre por **lista de ids** (veículo, anúncio, evento), nunca por varredura de
data: o MCP corta em ~16 s e o `access_logs` nem índice por data tem. Para passar das 50 linhas,
`COUNT(*)` + `JSON_ARRAYAGG` numa linha só (provado em 130 KB). **Com VPN, meça no banco direto
antes de levar ao MCP.**

### 4.2 Status de pagamento

A base é `advertisement_negotiations.status` (domínio documentado em `dominios.md`):

| status | leitura no painel |
|---:|---|
| 7 Vendido | **Pago** |
| 3 Aguardando Confirmação de Pagamento | **Pagamento em confirmação** |
| 2 Aguardando Pagamento | **Aguardando pagamento** |
| 18 Venda Cancelada | **Venda cancelada** |
| 14 Vendedor Rejeitou | **Comitente rejeitou** (no sistema) |
| 15 Comprador Rejeitou | **Comprador desistiu** |
| 13 Em Análise Vendedor | **Em análise do comitente** |
| 9 Em Análise Comprador | **Em análise do comprador** |
| 10 Cancelado, 11 Sem Ofertas, 1 Ativo, 8 Suspenso | como no domínio |

**Complemento possível:** `transactions` (por `advertisement_id` + `offer_id`) tem `situation`,
`payment_confirmed_at`, `canceled_at` e `cancellation_reason`. 🚨 O domínio de
`transactions.situation` **não foi decidido** (três valores, sonda 50346). Antes de usar, **medir**
contra a planilha (§7) e levar ao Thomas. O motivo de cancelamento que a operação digita na planilha
("CANCELAMENTO FALTA DE PAGAMENTO", "DECLINIO CLIENTE", "RENAJUD"…) pode estar em
`cancellation_reason`: medir antes de prometer.

### 4.3 Consultor

`carteira-comercial.json` (SharePoint, `Radar de Estoque/_dados/`), lido **uma vez** por
execução (`executeOnce: true`; nó de leitura roda por item). Busca pelo **CNPJ da loja compradora**
(só dígitos); sem CNPJ, pelo nome com a **mesma `normNome`** da Carteira Comercial (copiar, com
prova byte a byte, como o Radar faz). Sem consultor = "Sem consultor", contado e visível.
Carteira com mais de 1 dia **avisa na tela** (como o Radar).

---

## 5. A saída

### 5.1 Relatório (tabela + exportação)

Todas as colunas da aba **C6 Bank** de `Eventos Bancos.xlsx` (perfilada em 14/12: 952 linhas, eventos
de 11/04 a 11/12/2026), na mesma ordem, mais as colunas novas no fim:

| coluna da planilha | de onde vem no painel |
|---|---|
| Evento / DATA | `events.name` |
| EVENTO DATA | data do evento (Brasília), `dd/mm/aaaa` |
| PLACA | `vehicles` (formato com hífen, como na planilha) |
| LOTE | **id do anúncio** (`advertisements.id`; na planilha é único por linha) |
| MODELO | modelo do veículo |
| STATUS | status de pagamento do banco (§4.2) |
| Oferta | `offers.price` da vencedora, em R$ |
| BOLETO FECHADO | ❓ sem fonte conhecida no banco: investigar em `transactions` (arquivos de boleto, `payment_confirmed_at`); se não houver, sai vazio e o Thomas decide |
| CANAL | ❓ na planilha é um nome de pessoa em 115 de 952 linhas: perguntar o que é antes de procurar |
| EMAIL · Telefone | usuário da oferta vencedora (`users`) |
| Razão Social · CNPJ | loja compradora (`shops`) |
| Consultor | carteira comercial (§4.3) |
| OBS | ❓ anotação manual da operação ("PRAZO MÁXIMO 09/12", "COBREI 05/10"): não existe no banco; prazo máximo pode ser calculado se o Thomas der a regra |
| **Aprovação do comitente** *(nova)* | coluna "condicional" do e-mail, no valor original e no normalizado |
| **Data da resposta** *(nova)* | data do e-mail |
| **Situação do cruzamento** *(nova)* | §5.2 |

Quando outros comitentes entrarem, as colunas que só existem em outras abas (Marca, Versão, Ano,
Pátio/Estoque, Taxa, Total do boleto, Nome do usuário, Coleta, FIPE, Molicar…) entram como colunas
opcionais por comitente. **Não agora.**

Exportação: botão **Exportar CSV** na tabela (padrão do Painel de Eventos Cars2You e da Campanha de
Audiência: separador `;`, BOM UTF-8, abre direto no Excel). Opcional, se o Thomas quiser: o n8n
grava também um `.xlsx` ao lado do HTML.

### 5.2 Situação do cruzamento (o coração do painel)

Cada veículo cai em uma situação. Os valores da coluna "condicional" só serão conhecidos depois do
passo zero; a tabela abaixo assume **aprovado / reprovado / sem resposta**:

| comitente | banco | situação | leitura |
|---|---|---|---|
| aprovou | Pago | ✅ Concluído | — |
| aprovou | Aguardando / em confirmação | 🟡 Cobrar pagamento | ação da operação |
| aprovou | cancelado / desistiu | 🔴 Aprovado e não pago | perda |
| aprovou | em análise do comitente (13) | 🟠 Atualizar no sistema | a aprovação não foi lançada |
| reprovou | rejeitou (14) | ✅ Reprovação lançada | — |
| reprovou | Pago / aguardando | 🔴 Divergência grave | vendido sem aprovação |
| sem resposta | vendido no evento | ⚪ Sem retorno do comitente | o banco tem venda que o arquivo não cita |
| no arquivo | não achado no banco | ⚫ Não identificado | placa/chassi/data não casam |

### 5.3 Painel

- **Tema escuro** por padrão (`data-tema="escuro"`, regra 7), identidade do C6 (`tema-c6.css`, logo
  C6 Auto preta no claro e branca no escuro). Modelo e regras de `design/`.
- **Cartões:** veículos respondidos · aprovados pelo comitente (% de aprovação) · pagos · aguardando
  pagamento · aprovados e não pagos · divergências · valor aprovado · valor pago.
- **Funil:** com oferta → aprovado pelo comitente → pagamento lançado → pago.
- **Por evento** (data do leilão): aprovação e pagamento lado a lado, na ordem do tempo.
- **Por consultor:** aprovados, pagos, pendentes (a cobrança é dele).
- **Tabela** (§5.1) com filtro nos cabeçalhos, ordenação e Exportar CSV; a tabela de divergências
  abre primeiro, ou um filtro "Só o que pede ação".
- **Filtros:** comitente (só C6 por enquanto, mas já existe), evento/data, consultor, aprovação do
  comitente, status de pagamento, situação do cruzamento.
- **Glossário** com cada status e cada situação. Nada de texto explicativo fora dele.
- Rodapé com a hora da última rodada, a data do último e-mail processado e a idade da carteira.
- HTML **autossuficiente**: sem requisição de rede, fontes e logo embutidas.

---

## 6. Arquitetura no n8n

Workflow novo no **projeto Cars2You**, fuso `America/Sao_Paulo` (**nasce em UTC: acertar antes de
ligar gatilho**). Nome sugerido: `Painel de Resultados - C6`.

```
Gatilho (pasta do e-mail ou do SharePoint, §3.2) ─┐
Agenda (ex.: de hora em hora 9h-18h, para o status de pagamento andar) ─┤
                                                  ▼
Baixar anexo(s) novo(s) → Extract from File → Normalizar Respostas (Code, falha alto)
  → Ler Acumulado (SharePoint, executeOnce) → Juntar Respostas (Code, idempotente) → Gravar Acumulado
  → Montar Consultas (Code: SQL por lista de ids) → MCP banco → Ler Carteira (executeOnce)
  → Cruzar (Code) → Peças do Tema / Página / Montar Painel (Code, cada nó ≤ 56 KB, `_divide.js`)
  → Virar Arquivo → Publicar (SharePoint, site N8N, `Painel de Resultados/C6/painel-resultados-c6.html`)
```

- O gatilho de agenda recalcula o painel mesmo sem e-mail novo, porque o **pagamento muda depois
  da resposta**. Agenda e horário são decisão do Thomas (§10).
- **Configuração por comitente** num objeto só no Montar Consultas (`COMITENTES = { c6: { wl: 43,
  remetente, assunto, sinonimos, pasta } }`): o segundo comitente entra por configuração, não por cópia
  do workflow.
- Erro de arquivo (coluna faltando, zero linhas casadas) **falha o run** e não publica: o painel
  anterior fica no ar.

---

## 7. Como desenvolver (o jeito do brain)

1. **Passo zero** (§3.1): perfilar o anexo real e escrever no README o que ele é.
2. **Local primeiro, com VPN:** `coleta_local.py` (consultas pelo `automations/bancos/consulta.py`,
   só leitura) → `dados-local.json` → `monta_local.js` → `saida-local.html`. Os nós Code do n8n
   são **os mesmos arquivos** que o local executa (padrão do `painel-evento-exclusivo-c6`).
3. **Provas** (`prova-local.js`): normalização de placa e chassi, sinônimos de cabeçalho, as oito
   situações do §5.2, idempotência (mesmo arquivo duas vezes = mesmo acumulado), troca de resposta,
   `normNome` idêntica à da Carteira, HTML sem requisição de rede, cada nó ≤ 56 KB.
4. **Validação contra a planilha operacional:** cruzar a aba C6 Bank de `Eventos Bancos.xlsx` (por
   LOTE = id do anúncio, que é único) com o banco e medir **quanto o STATUS do banco bate com o
   STATUS digitado pela operação** (PAGO, FALTA DE PAGAMENTO, Vendedor Rejeitou, os ~20 tipos de
   CANCELAMENTO). Tabela de concordância por status; divergências listadas. É isso que diz se o banco
   basta ou se `transactions` precisa entrar. Resultado em
   `context/banco-de-dados/projetos/painel-resultados/indicadores.md` (fonte única, com data e
   método).
5. Mostrar a tela ao Thomas (servidor `previa-radar`, porta 8777, para HTML acima de ~600 KB).
6. **n8n só com aprovação final do Thomas**: criar, atualizar, rodar e publicar. Esqueleto pelo
   SDK, nós grandes divididos e enviados um a um, **aba do workflow fechada no editor**, md5 dos nós
   conferido (`_confere_n8n.py`), `publish_workflow` no fim.
7. Depois de ativo: linha em `automations/crons.md`, linha no `mapa.md`, frente `c6` no
   `03-historico.md`, item no catálogo de relatórios.

---

## 8. O que NÃO fazer

- Não supor nomes de coluna nem valores de "condicional" antes de ver o anexo.
- Não inventar regra para BOLETO FECHADO, CANAL e OBS: perguntar.
- Não usar `transactions.situation` sem medir e sem o Thomas decidir o domínio.
- Não recalcular "venda" com outra definição: `definicoes.md` é a fonte.
- Não colocar VMV de cliente, placa ou contato de loja em commit.
- Não ativar gatilho nem publicar sem ok.

---

## 9. Privacidade

O anexo e o resultado têm **e-mail, telefone, CNPJ e placa** de lojistas. Ficam em
`automations/n8n-sdk/painel-resultados/dados/` e `saida-local.html`, **fora do git** (`.gitignore`
na criação da pasta). Provas usam dado sintético. O HTML publicado vai para o SharePoint interno,
como os outros painéis.

---

## 10. Decisões que esperam o Thomas

1. **Gatilho:** caminho A (n8n lê o Outlook) ou B (anexo no SharePoint), depois de checar a credencial.
2. **Agenda de recálculo:** de hora em hora 9h-18h? Só quando chegar e-mail?
3. **Placa na tela:** a planilha operacional tem placa; em 28/09 a regra para o painel do C6 foi
   "oculte todas as placas e chassis". Aqui fica na tabela e no CSV, só no CSV, ou não aparece?
4. **BOLETO FECHADO, CANAL, OBS:** o que são e se entram (vazios, calculados ou fora).
5. **Valores da coluna "condicional"** e o que cada um significa (depois do passo zero).
6. **Quem recebe:** só o painel no SharePoint, ou também e-mail com o link ou o `.xlsx` a cada
   resposta processada?
7. **Pasta no SharePoint:** `Painel de Resultados/C6/` está bom?
