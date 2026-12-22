# Radar de Estoque

> Veículos em evento × lojas compradoras.
>
> **O projeto se chama Radar de Estoque desde 18/09/2026.** "Aderência"
> continua sendo o nome do **indicador** — a coluna da tabela, o score de cada
> par, o corte da barra. Projeto e métrica são coisas diferentes, e há prova
> em `prova-local.js` conferindo as duas separadamente.

Workflow n8n **`8fiTFsjWG9RQinz8`** — **"Radar de Estoque"**, renomeado pelo Thomas na
interface em 18/09/2026. Chamava-se "RELATORIO Veiculos em evento - lojas mais aderentes".
O **id não muda ao renomear**, então nada que aponte para ele quebrou.
Projeto **Cars2You** (`yAo7DiqDfz6XfXyv`, time) desde 2026-09-11 — nasceu no projeto
pessoal do Thomas e foi movido pela interface. O id não muda ao mover.

Para cada veículo em evento, ordena as lojas por **chance de comprar aquele carro**, a
partir do perfil de compra dos últimos 6 meses. E o inverso: clicando numa loja, ordena
os veículos. Saída é um HTML único, com os dados embutidos e um glossário embarcado.

## 🎨 O visual vem do modelo do brain, não daqui

Desde 18/09/2026 a folha de estilo deste relatório é
[`design/tokens/tema.css`](../../../design/tokens/tema.css) — a mesma dos
modelos em `design/modelos/`. Antes ele tinha paleta e componentes só dele
(fundo `#f4f6f9`, cartão de raio 3px, topo azul sólido, cinco KPIs numa faixa
única). Funcionava, e estava sozinho: cada relatório novo reinventava o mesmo
cartão, e contraste corrigido num não chegava no outro.

**Este nó roda dentro do n8n**, onde não existe `require`, `fs` nem pasta do
repo. Então a folha e as quatro artes da marca viajam como literal, injetadas por:

```bash
node automations/n8n-sdk/rel-veiculos/_aplica-modelo.js
node automations/n8n-sdk/rel-veiculos/_prova-modelo.js   # 50 provas
```

🔴 **Não edite o bloco entre `TEMA:INICIO` e `TEMA:FIM` à mão.** Mexa em
`design/tokens/tema.css` e rode o injetor. Cópia que só um humano atualiza
vira cópia desatualizada — normalmente descoberta quando alguém pergunta por
que o relatório ficou com a cor antiga. A prova falha alto se divergirem.

### A ponte, e por que não renomeei nada

O relatório usa 24 classes próprias (`.pg`, `.card`, `.card-h`, `.kpi`,
`.wrap`, `.xk`, `.gl`…) em centenas de lugares, dentro do APP e do esqueleto.
Renomear tudo seria mexer em 86 KB de gerador para não mudar nada na tela — e
cada ponto esquecido viraria um elemento sem estilo.

A `PONTE` faz o contrário: **mantém os nomes e troca o que eles significam.**
Os tokens antigos viram apelido dos novos (`--ac` → `var(--acento)`), e como
`var()` dentro de custom property resolve na hora do uso, o tema escuro passou
a funcionar de graça em tudo que já usava eles.

As regras que esse visual segue (anatomia do cartão, tamanho do KPI, rótulo de
gráfico, lugar do glossário) estão em
[`design/regras-de-layout.md`](../../../design/regras-de-layout.md) — consulte
lá antes de ajustar qualquer coisa de visual aqui.

### O que mudou na tela

| | antes | agora |
|---|---|---|
| Topo | barra azul sólida, título centralizado | superfície **fixa**, título à esquerda |
| Cartão | raio 3px, sem sombra | raio 16px, sombra, vidro no tema escuro |
| KPIs | faixa única com 5 células divididas | 5 cartões soltos, e **menores** |
| Tema | só claro | **claro e escuro**, com botão no topo |
| Logo | ícone 26×26 branco | wordmark, trocado pelo tema |
| Cabeçalho do cartão | só texto | **chip com ícone** à esquerda, contagem à direita |
| Brilho | — | **luz azul no canto** superior esquerdo, no tema escuro |
| Filtros | `flex-wrap`, largura pelo conteúdo | **grade de colunas iguais** |
| Glossário | segunda tela, escondia o relatório | **fim da mesma página**; o botão rola até ele |

**Duas coisas NÃO seguem o modelo, de propósito:**

- **Alinhamento da tabela.** O modelo centraliza porque tem 6 colunas curtas;
  aqui são nove, quase todas número. Número se compara pela direita.
- **Corpo de 13px** em vez de 14px — tabela densa pede mais linha na tela.

O glossário já era uma **tela inteira** aqui, o que é ainda mais separado do
que o modelo pede (cartão próprio, último bloco).

## 🎨 O tema claro virou vidro (2026-09-22)

O visual NÃO é decisão deste relatório — ele vem do modelo do brain, e o que
mudou foi lá: `design/tokens/tema.css`. Aqui só se rodou o injetor:

```bash
node automations/n8n-sdk/rel-veiculos/_aplica-modelo.js
```

O que chegou junto, sem uma linha de CSS escrita nesta pasta:

| antes | agora |
|---|---|
| fundo #F2F3F5 quase neutro | campo #D8E1E9 frio, com clarão no canto |
| cartão branco chapado, borda de 1px | cartão translúcido com degradê, separado por SOMBRA |
| raio 16/12/10 | 22/14/11 |
| texto #14161C (quase preto) | #3A4552 (cinza escuro) |
| acento = azul da marca | acento = o mesmo cinza; o azul foi só pro dado |
| cabeçalho com superfície e linha embaixo | **sem fundo nenhum** — a página passa por ele inteiro |

⚠️ **O `.topo` daqui quase não pegou a mudança, e a lição ficou.** A PONTE
declarava `background:var(--cartao-fundo);background-color:var(--superficie)` e
uma `border-bottom` — e **a PONTE vem depois do TEMA, então ganha no empate de
especificidade**. Apagar o fundo só no `tema.css` não bastava: a barra
continuava branca e **nada acusava**, porque não quebra nada — só não muda.

Hoje a PONTE declara `background:transparent` de propósito, e o `backdrop-filter`
fica: o topo é `sticky`, e sem ele o título passaria por cima de texto nítido
rolando por baixo.

A barra de score continua azul: ela é pintada por `--acento-cheio`, que
guardou o azul da marca de propósito. Numa página sem cor nenhuma, é a única
coisa colorida — e é dado.

## 🧹 A tela enxuta (2026-09-21)

Quatro mudanças, e todas com o mesmo critério: **o que se usa para agir fica
onde se age; o que descreve fica onde se pergunta.**

### 1. O extrato da loja: três blocos, e retrátil

```
┌─ Extrato da loja — FORT AUTOMOVEIS                    #48667   ▾ ─┐
│  ┌─ Resumo ───────────────────────────────┐ ┌─ Categoria ─────┐  │
│  │ SP · Marketplace Cars2You · resp. Não  │ │ Cliente Diamante│  │
│  │ Distribuído                            │ │ última oferta   │  │
│  │ perfil: R$ 53.767 · 2,4 anos · 68.912  │ │ 01/09/2026      │  │
│  │ km · Saveiro (31,0% das ofertas)       │ └─────────────────┘  │
│  │ 187 veículo(s) elegível(is)            │                      │
│  └────────────────────────────────────────┘                      │
│  ┌─ Contato ──────────────────────────────────────────────────┐  │
│  │ crisvit@… (1 de 2) · 1147075376 comercial · 11940… WhatsApp │  │
│  └────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────────┘
```

**O resumo mudou de endereço.** Ele era a caixa `#ctx`, acima das duas tabelas
— a uma tela de distância do extrato que descrevia, e repetindo a linha de
identificação que o extrato já trazia. Agora é **um texto só**, dentro do bloco
a que pertence, à esquerda da categoria. Sem o nome da loja: ele já é o título
do cartão.

⚠️ **`#ctx` continua existindo** — para o **veículo**, que não tem extrato onde
morar. Só o ramo da loja saiu de lá. O smoke clica num carro e exige que a
caixa continue sendo preenchida.

**Retrátil** (`<details open>`), com o mesmo mecanismo do glossário: cabeçalho
inteiro como área de clique, marcador nativo escondido, seta que gira. As
regras de CSS são **as mesmas dos dois** (`.gl,.dobra`) — folha duplicada é um
dos dois blocos apodrecendo calado.

Nasce **aberto**: contato e categoria são o motivo de clicar na loja. O estado
não é guardado entre trocas de loja — o cartão é reescrito inteiro a cada
render, e guardar exigiria uma variável a mais para economizar um clique.

Saíram deste cartão, e ficaram fora:

| saiu | para onde |
|---|---|
| a linha de identificação (confiança, ofertas, lances) | o fator de confiança está na dica de cada par; o resto era ruído |
| deságio médio, ofertas na própria UF, laudo cautelar | perfil da loja; o que dele interessa está na dica de cada linha |
| a tabela de indicadores | virou a **dica** da tabela de baixo |

O rótulo **"Faixa de recência" virou "Categoria do cliente"**, na tela **e no
glossário**: o nome antigo era o do cálculo, não o da coisa — a área comercial
chama de categoria. Termo que aparece na tela e não está no glossário é uma
pergunta que chega por mensagem depois.

#### O "?" das sete categorias

A tela mostra **uma** categoria por loja, e sozinha ela não diz nada: saber que
a loja é "Diamante" só vale sabendo que há sete degraus e que este é o
primeiro. Um `?` ao lado do rótulo abre a lista inteira — **com a categoria
desta loja marcada em azul**, que é o que transforma a lista em resposta.

| | |
|---|---|
| Cliente Diamante | Top — ofertou nos últimos 30 dias |
| **Cliente Ouro** | **Ativo recente — ofertou na janela de 6 meses** |
| Cliente Prata | Risco de churn — já ofertou e acessou nos últimos 90 dias |
| … | (sete no total) |

**Uma fonte só.** O catálogo `CLUSTERS` passou a ser **publicado** em
`DADOS.parametros.clusters`, junto do `status_nome` e pelo mesmo motivo: dele
saem **a dica e a tabela do glossário**. Sem publicar, uma das duas listas
seria copiada à mão — e cópia de catálogo envelhece calada, que é a falha que
este projeto já pagou três vezes.

⚠️ O `?` é **caractere**, não SVG — ao contrário do sol e da lua do botão de
tema. `?` é ASCII e não vira emoji colorido em sistema nenhum.

⚠️ `dicaCategorias` mora no **nível de cima** do APP, não dentro de
`extrato()`. `perfilExtra` e `resumoLoja` são declaradas *dentro* de
`extrato()`, e quem chama a dica é `ligaExtrato`, que é irmã — a primeira
versão morreu com `dicaCategorias is not defined`, e o smoke pegou.

#### O contato empilhava, e a culpa era de um seletor

```css
.xk span{ display:block }   /* ❌ pega os .dim de dentro do contato */
.xk>span{ display:block }   /* ✅ só o rótulo do bloco, que é filho direto */
```

A regra existia para o **rótulo** do bloco ("Contato", "Resumo"). Como era
descendente e não filho, ela pegava também os `<span class='dim'>` que rotulam
cada telefone — e a lista horizontal virava uma coluna:

```
contato@loja.exemplo
(1 de 2)
(71) 9xxxx-xxxx
WhatsApp
```

🔒 As duas metades viraram prova: a folha **tem** que ter `.xk>span` e **não
pode** ter `.xk span{display:block`.

### 2. Os indicadores viraram dica, ao lado do veículo

A tabela de Preço/Idade/Km/Deságio/Modelo/Categoria/Laudo/UF era fixa no alto
do extrato e trazia o perfil da loja e **nada do veículo**. Para usá-la era
preciso guardar "média 264 mil, desvio 69 mil" na cabeça e descer a lista
comparando de memória — e a tabela ficava lá em cima enquanto os carros
rolavam lá embaixo.

Agora ela nasce ao lado da **linha**, ao passar o mouse na coluna
**Componentes**, com a coluna que faltava:

| Indicador | Este veículo | Média da loja | Aderência | Peso | Leitura |
|---|---|---|---|---|---|
| Preço | R$ 251.500 | R$ 264.414 ± R$ 69.399 | 84 | 0,792 | faixa média |
| Km | 60.819 km | 58.845 km ± 33.847 km | 94 | 0,635 | faixa média |
| Deságio | — | 25,7% ± 6,8% | *fora do cálculo* | 0,790 | faixa média |

A coluna **Aderência** é a decodificação do `P 96 · I 83 · K 90` que a célula
mostra em código: **a dica é a legenda da coluna em que ela mora.** Peso e
leitura continuam idênticos aos de antes — descrevem a **loja**, não o par, e
por isso se repetem em todas as linhas dela.

Indicador sem dado aparece como **fora do cálculo**, e não como zero: zero
puxaria a média para baixo e diria uma coisa falsa sobre o par.

### 3. Os pontos de atenção viraram ícone no topo

Eram um cartão vermelho de largura inteira entre os KPIs e as tabelas. O
problema nunca foi o aviso: era ele cobrar a primeira dobra **todo santo dia**
para dizer, quase sempre, o mesmo par de linhas sobre teto e corte.

Agora é um ícone antes da troca de tema, com a contagem no canto. **Nasce
escondido** e só aparece quando há algo — dia limpo, dia sem ícone. O conteúdo
continua chegando inteiro, na dica.

### 4. O título foi para o centro, a 22px

Regra nova do brain, não só daqui: [regra 5 em
`design/regras-de-layout.md`](../../../design/regras-de-layout.md), e está em
`design/tokens/tema.css` — os dois modelos de painel mudaram junto.

O `.topo` virou **grade de três colunas** (`1fr auto 1fr`). Com flex o centro
do título dependeria da largura da logo e de quantas ações houvesse na direita
— bastava o ícone de atenção aparecer para o título escorregar.

### E o balão, que é um só

`#dica` serve o ícone do topo e as trinta linhas da lista. Um balão por alvo,
escondido no HTML, multiplicaria o peso da página por linha — e elas são
reescritas inteiras a cada movimento da barra de aderência.

| decisão | por quê |
|---|---|
| `position:fixed` | a lista mora num `.wrap` com `overflow:auto`; balão absoluto dentro dela é cortado na borda e nasce invisível |
| `pointer-events:none` | o balão nasce por cima do alvo; sem isso ele rouba o mouse, o alvo recebe `mouseleave`, o balão some, o mouse volta — e a tela pisca sozinha |
| `width:max-content` | com largura fixa a coluna Leitura quebrava em quatro linhas por indicador e o balão passava de 450px, saindo pela base da tela |
| abre por hover, foco e clique | só hover deixaria de fora quem abre no telefone e quem navega por teclado |

🔒 **O smoke exercita a dica de verdade**: chama o mesmo `onmouseenter` que o
mouse chamaria, lê o que caiu no balão e exige as seis colunas, sem `undefined`
nem `NaN`. E prova o que **saiu**: se a tabela de indicadores voltar ao
extrato, ou o cartão `#alerta` reaparecer, ele reprova. Remoção não se prova
sozinha — sem isso alguém reabre a tabela "só para conferir" e a partir dali as
duas divergem.

### O glossário: uma margem só, e a largura toda

**Duas correções, e a segunda só apareceu depois da primeira.**

**(a) O alinhamento.** O chip do subtítulo de seção empurrava o **texto** do
subtítulo 44px para dentro, enquanto termo, definição e tabela começavam
colados na borda do cartão: duas verticais diferentes na mesma coluna de
leitura, alternando a cada seção. Agora o chip é a única coisa na margem e todo
o resto nasce na mesma vertical (`.gl dl{padding-left:44px}` = 34 do chip + 10
do intervalo). Medido: título em x=83, termos em x=75 — **8px**, que print
reduzido não mostra e `getBoundingClientRect` mostra.

**(b) A largura.** O cartão tem 1.300px e o texto usava **645** deles — metade
do bloco em branco, tudo encostado à esquerda. Limitar a **linha** continua
certo (linha de 200 caracteres não se lê); errado era limitar deixando o resto
vazio.

```css
.gl dl{ columns:2 34em; column-gap:44px }
.gl dt{ break-inside:avoid; break-after:avoid }
.gl dd{ break-inside:avoid; break-before:avoid }
```

`columns:2 34em` resolve as duas coisas de uma vez: **no máximo** duas colunas,
cada uma com **pelo menos** 34em. Onde não cabem duas, vira uma sozinha — sem
media query, e a medida da linha nunca passa do que se lê.

Os três `break-*` juntos fazem o **verbete inteiro** — termo, definições e
tabela — virar um bloco que a coluna leva junto ou não leva. Com só o
`break-inside` aconteceu isto: o termo "Categoria do cliente" no pé da coluna
da esquerda e a tabela das sete categorias desgarrada na da direita, 300px
abaixo.

## 🔄 A tabela de veículos, invertida e enxuta (2026-09-23)

A linha do veículo tinha dois níveis: nível 1 (colspan) trazia UF, evento e o link do
anúncio; nível 2 trazia o veículo, ano, km, valor, score e a contagem de lojas. Três
mudanças, todas no mesmo lugar:

- **O veículo subiu para o nível 1**, com o farol, o nome e o link do anúncio juntos —
  é o que identifica a linha e convida ao clique. UF e evento desceram para o nível 2,
  como contexto secundário, do jeito que antes era ao contrário.
- **A coluna "Lojas" saiu.** O número de candidatos já aparece no `#ctx` ao clicar no
  veículo, e a tabela de lojas ao lado já mostra quem são — repetir o número aqui era
  ruído, não reforço.
- **A barra de "Melhor score" (e de "Score") ganhou cor por valor.** Não é degradê
  correndo dentro da barra — é **uma cor só**, calculada a partir do próprio número:
  25 e abaixo é o azul claro da marca (`#487DEA`), 75 e acima é o azul escuro (`#1523A0`),
  e entre os dois ela interpola canal a canal. `corScore()`, no APP.

⚠️ **Border e padding trocaram de dono junto com a ordem.** A borda que separa um par de
veículo do próximo tem que ficar na linha de baixo, seja qual for — hoje é `tr.ctxr`, não
mais `tr.dado`. E a propagação de hover/seleção entre as duas linhas só alcança o irmão
**seguinte** em CSS puro (`+`), nunca o anterior — o sentido virou `tr.dado:hover+tr.ctxr`,
espelhando o que já era assim antes (`tr.ctxr:hover+tr.dado`), só que na direção nova.

## 🎯 O extrato da loja: escolher e mandar

Clicar numa loja abre o extrato. Desde 18/09 ele deixou de ser só leitura:

**1. O corte de aderência é do usuário.** Era `LIMIAR = 70`, escolhido por
mim. 70 não tem nada de especial — numa loja de perfil apertado sobra carro
demais, numa de nicho não sobra nenhum. Virou **barra deslizante** de 0 a
100%, ainda nascendo em 70 para ninguém precisar mexer. A lista se redesenha
enquanto arrasta.

**2. Caixa de seleção por veículo**, mais "selecionar todos os visíveis".

A seleção é guardada **por `vehicle_id`**, não por posição na lista — ela
sobrevive a mover a barra e a trocar de filtro. Guardar por posição seria mais
simples e estaria errado: a lista se reordena, e a pessoa perderia a seleção
sem entender por quê.

**3. Botão que gera o texto para o lojista**, com os veículos marcados:

```
Olá, LOCADORA TRIANGULO!

Separamos 2 veículo(s) que combinam com o perfil de compra da sua loja:

1. Volkswagen 9-180 2024
   60.819 km | R$ 251.500 | Caminhao
   Evento: Feirão de oportunidades LM Pesados - 14/09/26
   https://cars2you.com.br/anuncio/veiculo/volkswagen/9-180/...
```

**Texto puro, sem marcação.** O mesmo bloco precisa colar limpo no corpo de um
e-mail e no WhatsApp — `*negrito*` ficaria certo num e errado no outro.

⚠️ **Nada é enviado daqui.** O botão gera e copia; quem manda é a pessoa. O
texto aparece numa caixa editável justamente para ser conferido antes.

O link do anúncio segue a mesma regra dura da tabela: **faltando um pedaço, o
link não entra** — melhor sem link que link que cai em lugar nenhum.

### Detalhes que custaram erro

- A célula da caixa tem `event.stopPropagation()`: sem isso o clique sobe para
  a linha, que tem handler de seleção, e marcar a caixa trocaria a tela. O link
  do anúncio, que entrou nesta tabela em 22/09, para o clique pelo mesmo motivo.
- O texto usa `String.fromCharCode(10)` para quebrar linha, e não `
`: dentro
  da string de JS do nó o escape seria consumido ali e chegaria ao cliente como
  quebra de linha de verdade no meio de um literal. Escapar em dobro resolveria
  e acrescentaria barra invertida, que é o que este arquivo não pode ter.
- `navigator.clipboard` só existe em contexto seguro. Este relatório abre de
  arquivo local e do SharePoint, então há caminho alternativo — e, falhando os
  dois, a mensagem manda usar Ctrl+C em vez de o botão não fazer nada.

## O que entra na base

Uma linha por **veículo**, com o status da **última negociação** dele na janela.

**A ordem importa e é fácil de inverter sem perceber:** primeiro se acha a última
negociação (`MAX(an.id)` agrupado por `vehicle_id`, sem olhar status), *depois* se olha o
status dela. O contrário faria um carro vendido hoje reaparecer como disponível pela
negociação de ontem, que ficou em "Sem Ofertas". Há uma prova travando isso.

Entram cinco dos doze status (domínio completo em
[`dominios.md`](../../../context/banco-de-dados/dominios.md)):

| entra | | fica de fora | |
|---|---|---|---|
| `1` | Ativo — evento aberto | `9`, `13` | há **oferta viva na mesa** |
| `11` | Sem Ofertas | `2`, `3`, `7` | venda |
| `14` | Vendedor Rejeitou | `8`, `10` | suspenso, cancelado |
| `15` | Comprador Rejeitou | | |
| `18` | Venda Cancelada | | |

Os quatro últimos são **sobra**: o carro passou pelo evento e não foi vendido. É o
estoque que faz sentido reofertar, e vem marcado com o nome do status na tela.

### O link do anúncio

Cada veículo leva o link do anúncio na plataforma, no padrão decidido na reunião de 25/08
e conferido caractere por caractere contra os exemplos do Guilherme (o raciocínio inteiro
está em [`lista-lm-propostas.md`](../../n8n-flows/lista-lm-propostas.md)):

```
{host}/anuncio/veiculo/{marca}/{modelo}/{versão}/{uuid}
```

Tudo minúsculo, `encodeURIComponent` em cada trecho (espaço vira `%20`, **não** hífen) e o
uuid **sem hífens**. São quatro pedaços, não um — `advertisements` não tem coluna de URL.

O link aparece nas **duas** tabelas de veículos: a de cima, na linha de contexto, e a
lista selecionável dentro do extrato da loja. A segunda ganhou o link em **22/09** — é a
tabela em que se *age* (é dela que sai o texto copiado para o lojista), e até então era
preciso voltar à tabela de cima e reachar o carro só para abrir o anúncio.

#### O host segue o canal do evento (2026-09-22)

O C6 tem vitrine própria. O mesmo anúncio que o Marketplace serve em `cars2you.com.br`, o
canal C6 serve em `compraveiculos.cars2you.com.br` — **só o host muda, o caminho é
idêntico**.

| canais do evento | host |
|---|---|
| 43 (Canal de vendas C6 Auto) e/ou 48 (Colaboradores C6), e **nada mais** | `compraveiculos.cars2you.com.br` |
| qualquer outra combinação, ou nenhum canal declarado | `cars2you.com.br` |

Por **ID**, não por nome, pela mesma razão do recorte de canais: renomear um whitelabel no
banco quebraria um teste por nome em silêncio.

⚠️ **O evento pode alvejar vários canais**, então "este veículo é do C6" só é verdade
quando **todos** os canais dele são C6. Alvejando C6 **e** um canal não-C6, o anúncio
existe nas duas vitrines e não há resposta única: fica no host padrão, que atende o
público maior, **e o caso vira aviso na tela** — mesma regra do link sem pedaço e do nome
de consultor ambíguo. Quando não dá para decidir, não se inventa: declara-se.

Medido em 2026-09-22 sobre as **17** execuções salvas em disco (`dados-*.json`): **zero**
veículos no caso misto. O ramo existe para quando aparecer, não porque já apareceu.

**Regra dura, herdada da lista LM: faltando um pedaço, o link não é entregue.** Melhor sem
botão que botão que cai em lugar nenhum. Hoje ninguém cai nesse ramo (medido: 1.879 de
1.879 anúncios têm os quatro), mas ele existe para quando cair.

⚠️ **Ter anúncio não é o mesmo que poder receber proposta.** O relatório inclui de
propósito veículo de evento encerrado e de status "Sem Ofertas", então parte dos links
abre anúncio que não aceita mais lance. Aqui isso é o certo — é relatório de aderência,
não lista de compra — e por isso o status aparece ao lado do link.

## 🚦 O farol de oferta (2026-09-23)

Uma bolinha antes do nome do veículo, nas **duas** tabelas (a de cima e a lista
selecionável do extrato da loja) — mesmo critério, mesmo lugar visual do link. Responde
uma pergunta que antes exigia abrir a plataforma: *este carro já recebeu proposta, e ela
chegou no valor mínimo que o vendedor aceita?*

| cor | significa |
|---|---|
| 🔴 vermelho | nenhuma oferta chegou nesta negociação |
| 🟡 amarelo | chegou oferta, mas nenhuma alcançou o VMV |
| 🟢 verde | alguma oferta alcançou o VMV |

Passar o mouse mostra o número de ofertas e os valores — o rótulo vem de
`DADOS.parametros.farol_nome`, publicado pelo mesmo motivo do `status_nome` e do
`clusters`: uma fonte só para a bolinha e para o glossário, não duas listas que podem
divergir.

### De onde vêm os três números

Duas colunas novas na `q_veiculos` (`montar-fase2.js`), correlacionadas por
`advs_negotiation_id` — a FK de `offers` para a **mesma negociação** que a query já
resolve como `an.id`, não o histórico de 6 meses da loja (isso é outra coisa, e já vinha
por `q_ofertas`/`q_perfil`):

```sql
NULLIF(an.min_sale_price, 0) AS vmv,
(SELECT COUNT(*) FROM offers o WHERE o.advs_negotiation_id = an.id
  AND o.deleted_at IS NULL AND o.price > 0) AS qt_ofertas,
(SELECT MAX(o.price) FROM offers o WHERE o.advs_negotiation_id = an.id
  AND o.deleted_at IS NULL AND o.price > 0) AS oferta_max
```

Sem filtro de `offers.situation`: o domínio dela ainda não foi decodificado (é item
pendente no `estado-atual.md`), e contar só "existe oferta com preço" não depende de
entender esse código. `vmv` entra no `GROUP BY` como as demais colunas simples de `an`;
`qt_ofertas` e `oferta_max` não entram — são subquery correlacionada, não coluna de
tabela juntada, e `neg_id` (chave primária de `an`, já no `GROUP BY`) já garante uma
linha por negociação.

⚠️ **VMV pode vir `NULL`** — nem toda negociação tem valor mínimo declarado. Sem ele não
dá para afirmar "atingido": o farol fica **amarelo**, e a dica diz "VMV não informado"
em vez de sugerir um número que não existe. Mesma regra do link sem pedaço e do canal
ambíguo — quando não dá para decidir, declara-se, não se inventa.

🔴 **Não medido ao vivo:** o preenchimento de `min_sale_price` na base — a qualidade do
dado documentada em [`qualidade.md`](../../../context/banco-de-dados/plataforma/qualidade.md)
mede que o VMV é **real** na Cars2You (mediana 0,71× a FIPE), mas não a taxa de
preenchimento. A VPN estava fora do ar quando isto foi escrito (2026-09-23); medir antes
de assumir que a maioria das negociações tem VMV.

O critério mora em `faroDe()` (`montar-html.js`): `!qtOfertas` → vermelho;
`ofertaMax >= vmv` (com os dois não-nulos) → verde; senão amarelo. `>=`, não `>` — uma
oferta que empata com o VMV já é o vendedor aceitando aquele valor.

## A janela de eventos, e a armadilha do fuso

Desde **2026-09-18** o recorte olha para a frente: `PISO_FIXO = ''` (piso na **meia-noite de
hoje**, em Brasília), `HORAS_ADIANTE = 168` e `TETO_FIM_DO_DIA = true` — **os eventos que
encerram nos próximos 7 dias**, do começo de hoje ao fim do sétimo dia. Continua **sem
filtro de `e.status`**.

**Os dois lados fecham em limite de dia, e é pelo mesmo motivo.** Piso às `00:00:00`, teto
às `23:59:59`. Com o teto no relógio da coleta (`agora + 168h`), evento que encerra no
sétimo dia às 20h ficaria de fora hoje e entraria amanhã — o recorte passaria a depender da
hora em que o run roda, que é exatamente o defeito que o piso à meia-noite evita do outro
lado.

🚨 **O eixo do relatório mudou aqui, não é a mesma base menor.** Até 17/09 a janela era
aberta para trás (piso fixo em 09/09, sem teto) e a pergunta era *"o que passou pelo evento
e não vendeu"* — a sobra. Agora é *"o que vai encerrar e ainda dá pra empurrar"*. Medido
sobre o run 50406 **antes** de valer:

| | janela aberta | janela de 7 dias |
|---|---|---|
| eventos | 50 | **18** |
| veículos | 1.221 | **493** |
| pares | 33.503 | **13.195** |
| HTML | 4,98 MB | ~2,2 MB |

Saem os **726 veículos de evento já encerrado, dos quais 723 eram sobra** (717 em *Sem
Ofertas*). Comparar contagem com run anterior a 18/09 não faz sentido.

**Piso na meia-noite, não no instante — e isso vale 51% da base.** No run 50406, às 17:24,
nove eventos tinham encerrado entre 14h e 16h do **mesmo dia**, com **625 veículos**. Com o
piso no relógio, o relatório encolheria conforme a hora em que roda. Quem faz isso é
`INCLUI_ENCERRADOS_HOJE = true`.

**Por que não entrou filtro de `e.status = 1`** (decidido junto, em 18/09): ele não remove
nada que a janela já não remova — **zero** eventos com `status ≠ 1` têm fim no futuro,
medido no 50406 — e o status **atrasa**: aqueles mesmos nove eventos ainda estavam com
`status = 1` horas depois de encerrados. Seria um jeito silencioso de perder evento.

**A cauda longa saiu junto**, e era o efeito colateral da janela sem teto: Mega Feirão da
Virada (fim 12/12), Banco GM, OMNI, VWFS, Apeop, Clube FMP, e um "Em preparação Net Carros"
que terminava em **2027**. Com teto de 7 dias eles não entram mais.

⚠️ **`q_eventos` truncava calada, e ninguém via.** Ela rodava com uma página só, e o teto de
50 linhas do MCP cortava a lista. Na janela aberta havia mais de 50 eventos: o **21746** ("Em
preparação Net Carros") tinha veículo no relatório e **não estava na lista** — some do filtro
de evento da página e do cabeçalho, sem erro nenhum. Corrigido em 18/09: `q_ev_total` virou
gabarito, `q_eventos` ganhou 4 páginas e a fase 2 **mata o run** se faltar página. A janela de
7 dias esconde o sintoma (são ~18 eventos), não a causa.

Os outros modos continuam de pé e provados: `PISO_FIXO = 'AAAA-MM-DD'` prega o piso num dia
e ignora hoje; `HORAS_ADIANTE = 0` faz o teto sumir e volta a janela aberta. E preenchendo
`EVENTOS_IDS` o recorte vira uma lista fixa, as datas não valem, e o cabeçalho passa a
dizer isso em vez de anunciar uma janela que não vale.

⚠️ **O piso e o teto são calculados no nó e viajam como literal.** O banco responde
`NOW()`/`CURDATE()` em UTC mas grava as datas dos eventos em hora de Brasília, então às
21h daqui o banco já aponta para o dia seguinte e "hoje" perde o dia inteiro. Não troque
por `NOW()`. O detalhe está em [`dominios.md`](../../../context/banco-de-dados/dominios.md).

Também **não** há filtro de `e.status`: evento encerrado fica com `status = 0`, e exigir
`1` excluiria justamente o que a janela quer trazer. Quem protege é o status da
negociação — evento cancelado deixa as suas em `10`, que não está na lista.

## Os canais que entram (recorte de 2026-09-11)

A base **não** é a plataforma inteira. Só entram eventos e lojas destes seis whitelabels:

| id | canal |
|---|---|
| 4 | Trucks2you |
| 7 | Marketplace Cars2You |
| 43 | Canal de vendas C6 Auto |
| 48 | Colaboradores C6 |
| 62 | Lance Fácil BTB |
| 65 | Lance Fácil BTB Associados |

**Por id, não por nome** — renomear um canal no banco quebraria um filtro por nome em
silêncio. Os seis ids foram **confirmados pelo Thomas em 2026-09-11**; antes disso, 48 e 65
vinham da documentação do brain, que os declara inferidos, e não apareciam na janela para
conferir pelo dado.

🚨 **Id errado não dá erro de SQL.** `IN (4,7,43,99,62,65)` roda liso e devolve uma base
menor, com um canal faltando — e o relatório fica plausível, que é o pior tipo de defeito.
Por isso a fase 1 pergunta ao banco o nome de cada id (`q_wl_nomes`) e o `Montar HTML`
confere contra o nome esperado, declarando falha na tela se divergir.

O filtro vale em **quatro** lugares, e faltar um não dá erro — dá base errada:

1. `SELECAO` — só entra evento que alveja ao menos um dos seis
2. `q_evento_wl` — o veículo só carrega canais permitidos
3. `q_evwl_total` — o gabarito conta a mesma coisa que a consulta, senão a conferência de
   completude acusa falso positivo
4. `q_lojas_total` **e** `q_lojas` — com o **mesmo** filtro, porque um dimensiona a
   paginação do outro; divergir gera página vazia (que custa um agregado inteiro) ou
   coleta incompleta

`WHITELABELS = []` desliga o recorte.

## A regra de elegibilidade

Hoje, um par (veículo, loja) **só existe** se a loja passa nas **duas travas de acesso do
evento**:

1. **Whitelabel do evento** — `event_whitelabels` é 1:N, então é `loja.whitelabel_id ∈
   conjunto`, não igualdade simples.
2. **Grupo de cliente do evento** (desde 2026-09-23) — `event_client_groups`, também 1:N.
   A loja precisa estar em algum grupo **ativo** que o evento alveja.

A UF deixou de ser trava em 2026-09-11: virou componente com peso no score. O texto
abaixo sobre a UF do pátio continua valendo, porque o componente usa a mesma fonte.

### 🔒 A trava de grupo de cliente (2026-09-23)

Pedido do Thomas, depois de medir que o evento também restringe por grupo. O que o banco
mostrou (significado completo em
[`dominios.md`](../../../context/banco-de-dados/plataforma/dominios.md), números em
[`indicadores.md`](../../../context/banco-de-dados/projetos/radar-de-estoque/indicadores.md)):

- **O grupo mora no usuário, não na loja.** A loja chega nele por `user_shops` →
  `user_clients_group` e herda a união dos grupos de todos os seus usuários.
- **Decisões do Thomas:** a loja herda de **todos** os usuários, sem cortar super-usuário;
  **todo grupo listado dá acesso**, inclusive os de nome "Bloqueio"; grupo **inativo** não
  dá acesso.
- **Evento sem grupo nenhum** fica só com a trava de canal. **Evento com grupos todos
  inativos** não tem loja com acesso. Por isso `q_evento_grupo` traz os pares com a marca
  `ativo`, em vez de filtrar os inativos no SQL: filtrar faria o segundo caso virar o
  primeiro.

Custo e efeito, medidos antes de implementar:

| | |
|---|---|
| pares cortados (recorte de 23/09) | 985.388 → 946.875 (−3,9%) |
| onde pesa | evento 23995: 234 lojas → 1; eventos 24001 e 24008: 944 → 319 |
| chamadas a mais | fase 1: +10 (`q_evgr_total`, `q_evento_grupo` × 8, `q_lojas_grupo_total`); fase 2: +27 (`q_loja_grupos`) |
| tempo a mais, estimado | ~2 min (27 × ~4s na fase 2, ~20s na fase 1) |

🔴 **`q_loja_grupos` não junta `client_groups`, e isso é medido, não descuido.** Com o join
(para filtrar grupo ativo) e com um filtro "só grupos que os eventos alvejam", o banco
começava pelos grupos e refazia o `EXISTS` de oferta para cada par loja × grupo: **20 a
36s por passada**, contra **~4s** sem os dois. Nenhum dos dois decide nada: se o grupo
está ativo vem do lado do evento, e grupo de loja que nenhum evento alveja não casa.

Proteções:
- `q_evento_grupo` é conferida contra `q_evgr_total`; se faltar par, o run para.
- `q_loja_grupos` é conferida contra `q_lojas_grupo_total`; se faltar loja, vira aviso
  nomeado.
- Lista de grupos perto do limite do `GROUP_CONCAT` (1.024 caracteres) vira aviso. A maior
  lista medida tem 93.
- Veículo que tem loja no canal mas nenhuma no grupo fica marcado `grupo_sem_loja`, com
  etiqueta própria. Ele conta no KPI cinza **Sem loja com acesso** (antes "Canal sem loja")
  e **não** em "Sem correspondência".

🚨 **A UF do veículo mudou de fonte em 2026-09-10, e não é cosmético: 68% dos veículos têm
pátio numa UF diferente da UF cadastral de quem vende** (sonda 50068, cobertura de 100%
pelos dois caminhos até `shop_stocks`). Como UF é metade desta regra, a base de pares é
**outra** — comparar um run novo com o 49984 não faz sentido.

Fora disso não existe aderência baixa: **o par não existe**. É por isso que o ranking de
cada veículo é curto — ele só disputa dentro da própria praça e do próprio canal.

## A fórmula

Cinco componentes, cada um com uma **aderência** (0..1) e um **peso** (0..1):

| componente | aderência | peso |
|---|---|---|
| preço, idade, km | `1 / (1 + |valor − média| / desvio)` | `1 / (1 + desvio / média)` ← o CV |
| modelo, categoria | 1 se bate com o item mais ofertado | o % de ofertas da loja naquele item |

```
score = Σ(peso × aderência) / Σ(peso) × confiança
```

### 🚪 Categoria é porta de aderência (2026-11-25, pedido do Thomas)

Se o componente de **categoria vale 0** (o veículo não é da categoria que a loja mais
oferta), a **aderência do par é 0**, e o score também, por melhor que seja o resto. O par
continua existindo e a decomposição mostra o porquê. Sem componente de categoria (loja sem
moda, veículo sem categoria) a regra não se aplica: falta de dado não vira zero. A categoria
**22 "Não informada" NÃO conta como falta de dado**: é uma categoria como as outras e zera
contra toda loja que não a tenha como moda (decisão do Thomas, 25/11, depois de ver 9
Amarok/Fiorino zerados no run 70911). Código em
`pontua()`; quatro provas no `prova-local.js` (seção 4); frase no glossário.

No ar desde o **run 70911** (25/11). Números (a simulação antes e o efeito no run) em
[`indicadores.md`](../../../context/banco-de-dados/projetos/radar-de-estoque/indicadores.md).

O peso sair do coeficiente de variação é o miolo do pedido: **loja de faixa apertada é
previsível**, então acertar o número dela vale muito; loja que compra de tudo tem CV alto
e o peso cai sozinho.

**`confiança = min(1, veículos / 5)`** é adição minha, não estava no pedido — evita que
loja com 1 carro de histórico lidere por sorte. **`CORRESP_MIN = 0` desde 18/09 — o corte está desligado.** Era 50. Desligar mexe menos do
que o nome sugere, e medir antes evitou a surpresa: no run 50406 o mínimo zerava apenas
**10 veículos dos 1.221**, e os pares iam de 33.503 para no máximo **36.409 (+8,7%)**. Quem
corta de verdade é o **`TETO_LOJAS = 30`**: 110.006 pares por run. Se um dia o pedido for
"ver mais loja por veículo", a alavanca é o teto, não este número.

Em troca, o piso passa a ser de quem lê — a **barra deslizante** do extrato, que nasce em
70% — e a cauda dos veículos com poucas lojas boas passa a exibir par de score baixo. O KPI
**Sem correspondência** tende a zero: sobra só quem não tem contraparte possível.

Se voltar a valer: o corte é sobre o **score**, não sobre a aderência bruta, senão passaria
justamente a loja que a confiança existe para segurar.

## As duas fases, e por que existem

O MCP `run_query` tem três limites medidos (ver o [README do SDK](../README.md)): sem
window function, resposta cortada em 50 linhas, deadline de 60s. E `OFFSET` reexecuta o
agregado inteiro — **página vazia custa o mesmo que página cheia**.

A primeira versão chutou 60 páginas para 26 necessárias: 170 chamadas desperdiçadas.
Daí o desenho atual:

| | o que faz |
|---|---|
| **Fase 1** (`montar-fase1.js`) | uma chamada: conta veículos e lojas, resolve os eventos, calcula a janela |
| **Fase 2** (`montar-fase2.js`) | pagina **exatamente** `ceil(n/50)`, nem uma página a mais |
| **Montar HTML** (`montar-html.js`) | ingere, calcula os pares, compara com o gabarito e desenha |

⚠️ Cada nó **reconstrói o seu `META`**. Campo que a fase 1 publica e a fase 2 esquece de
repassar chega `undefined` no fim — em silêncio. Já aconteceu duas vezes; hoje há prova
travando a ponte.

### Seis consultas por loja, não oito (2026-09-23 — uma fusão ficou, a outra não)

`q_lojas`, `q_contato` e `q_cluster` eram **três consultas com a cláusula idêntica**:
`FROM shops s ... WHERE s.deleted_at IS NULL <canal> AND EXISTS (...oferta na janela...)`.
Mesma base, mesma página (`PAG_LOJAS`), três vezes a mesma volta à mesa. Viraram uma
`q_lojas` só, com telefone/e-mail e as duas datas do cluster como colunas a mais.
**Rodou no banco de verdade no run 53385 (23/09): 27 páginas, sem erro.** Ficou.

`q_modelo` e `q_categoria` também eram a mesma função `moda()`, chamada duas vezes
trocando só a coluna — e a tentativa de fundir as duas em `q_moda` (um `LEFT JOIN`
duplo, as duas modas lado a lado) **estourou o prazo do MCP nas 27 páginas, todas**
(`context deadline exceeded`) no mesmo run 53385. O banco não parece compartilhar a
varredura de `offers`/`advertisements`/`vehicles` entre os dois `ganhador()`
independentes — junto, o dobro do trabalho de cada parte sozinha, e isso passou dos
60s. **Revertida na hora**, de volta a duas consultas.

A guarda de cobertura (a que compara `q_moda_lojas` contra o que a moda de fato
cobriu) funcionou como devia: declarou a falha — "cobriu 0 lojas de 1.316" — em vez de
publicar silenciosamente um score sem modelo nem categoria. Mas o efeito é real: **o
relatório publicado às 20:53 de 23/09 saiu sem esses dois componentes do score**, para
todas as lojas, até a próxima execução com a SQL revertida.

| | antes (até 22/09) | tentado (q_moda) | sem a trava de grupo | hoje, com a trava |
|---|---|---|---|---|
| consultas por loja | 8 | 5 | 6 | **7** (+`q_loja_grupos`) |
| chamadas por run (1.316 lojas) | 216 | 135 | 162 | **189** |
| chamadas totais (fase 1 + fase 2) | 255 | ≈174 | ≈203 | **≈240** |

As contagens da coluna "sem a trava" corrigem as da versão anterior desta tabela (156 e
≈180), que tinham usado 26 páginas por consulta no lugar das 27 de 1.316 lojas.

`q_lojas` sozinha já poupa 54 chamadas por run — a fusão de contato e cluster ficou,
provada com dado real. A de modelo e categoria não sobreviveu ao primeiro run.

⚠️ **Não fundida:** `q_ofertas` em `q_uf_laudo`. As duas agrupam pela mesma janela, mas
`q_uf_laudo` tem `INNER JOIN advertisements` que `q_ofertas` não tem — se alguma oferta
apontar pra um anúncio apagado, `qt_ofertas` mudaria de valor sem aviso. Não medido (a
VPN pro banco estava fora do ar); não fundir sem medir. Dado o que aconteceu com a
moda, vale medir com ainda mais cuidado antes de tentar.

### 🛒 Compras da loja: a oferta vencedora, marcada na `q_ofertas` (2026-09-25)

Pedido do Thomas: volume e valor de compra das lojas nos últimos 6 meses. **Não é consulta
nova.** A `q_ofertas` já percorre todas as ofertas da loja na janela, e agora marca qual
delas venceu:

```sql
COUNT(*) AS qt_ofertas, COUNT(anv.id) AS qt_compras,
SUM(CASE WHEN anv.id IS NOT NULL THEN o.price ELSE 0 END) AS vl_compras
... LEFT JOIN advertisement_negotiations anv ON anv.id = o.advs_negotiation_id
      AND anv.offer_actual_id = o.id AND anv.deleted_at IS NULL AND anv.status IN (2,3,7)
```

| decisão | por quê |
|---|---|
| entra pela **PK** (`advs_negotiation_id`, NOT NULL, indexada em `offers`) | `an.offer_actual_id` **não tem índice** — o join pelo outro lado varreria as negociações |
| `LEFT`, não `INNER` | um `INNER` sumiria com toda oferta que não venceu e mudaria `qt_ofertas` |
| venda = 2, 3, 7; valor = `offers.price` da vencedora | a mesma regra de `definicoes.md` |
| **não** confere se é a última negociação do veículo | exigiria `NOT EXISTS` por oferta, o formato que estoura o MCP. Venda que caiu e voltou a evento ainda conta (~2,6% no estudo de 14/09). Declarado no glossário |
| **não entra no score** | é exibição. Prova: os pares saem idênticos com e sem as colunas |

Na tela: a linha `compras 6m: N veículo(s) · R$ X` no resumo do extrato, e a coluna
**Compras 6m** na tabela de lojas (quantidade e valor numa só — duas colunas estouravam a
largura em 1.280px: 696px de tabela numa caixa de 603). Verbete **Compras** no glossário.

Zero chamadas a mais no MCP. Sem VPN em 25/09, **a medição foi o próprio run**: o 53859,
contra o 53827 do mesmo dia. Custou +24s no run inteiro, a `q_ofertas` passou limpa nas 27
páginas, e o `qt_ofertas` não duplicou. Números em
[`radar-de-estoque/indicadores.md`](../../../context/banco-de-dados/projetos/radar-de-estoque/indicadores.md).
O `_mede-compras.sql` fica para a conferência por conexão direta.

## A tela

Duas telas no mesmo arquivo, alternadas pelo botão do cabeçalho:

- **Relatório** — barra de filtros acima de tudo, faixa de seis KPIs, e as duas tabelas
  lado a lado com filtro cruzado. Clicar num veículo reordena as lojas; clicar numa loja
  reordena os veículos e abre o **extrato** dela.
- **Glossário** (`#glossario`) — 17 verbetes. A tabela de status é gerada a partir do
  dicionário publicado no dado, então mudar `STATUS_OK` muda a documentação junto.

**Whitelabel, UF e evento** valem para a página inteira, KPIs inclusive, e os três
dropdowns se recontam entre si. As duas **buscas** só filtram a tabela onde estão.

O que o filtro **não** alcança, e está escrito na tela: o perfil de compra da loja e o
fator de confiança vêm do histórico de 6 meses da loja inteira. Como a aderência é
calculada contra esse perfil, o score de cada par também não muda com o filtro — o filtro
escolhe quais pares aparecem, não os recalcula.

### 🚦 O filtro de farol de oferta (2026-09-23)

Um dropdown a mais na gaveta, com as três cores do farol (ver a seção do farol, acima):
VMV atingido, com oferta mas VMV não atingido, sem oferta.

**Ao contrário do responsável, este é do lado do VEÍCULO — o espelho exato dele.** Um
veículo tem farol; uma loja não. Então, como whitelabel, UF e evento, ele entra no
`passaV` e vale para a **página inteira** (KPIs, as duas tabelas, o extrato), não só numa
tabela. O smoke test prova o espelho: a soma dos veículos ao longo das opções fecha com o
total (todo veículo tem exatamente uma cor, nunca nula), e a soma das lojas é o total
multiplicado pelo número de opções — a tabela de lojas fica parada, porque farol não é
atributo de loja.

O rótulo de cada opção vem de `DADOS.parametros.farol_nome`, a mesma fonte da dica da
bolinha e do glossário — uma lista de três textos, não três listas que podem divergir.

### 👤 O filtro de responsável (2026-09-21)

Um quarto dropdown: o **consultor dono da loja na carteira comercial**. Ele responde
"destas lojas que o carro alcança, quais são minhas?" — a pergunta que transforma o
relatório inteiro numa lista de trabalho de uma pessoa só.

**É o único filtro que age só sobre as lojas.** Whitelabel, UF e evento existem dos dois
lados e entram no `passaV` e no `passaL`. Carteira não: um veículo não tem responsável.
Então ele filtra as lojas e, por consequência, os pares — **a lista de veículos continua
inteira**. Botar o responsável no `passaV` esconderia carro do evento porque nenhuma loja
da carteira o quer, que é o contrário do que o relatório serve. O smoke test prova isso:
a soma dos veículos ao longo das opções tem que ser o total multiplicado pelo número de
opções, e não o total.

Por isso também a contagem ao lado de cada nome conta **lojas**, e não veículos como nos
três de cima. Não há escolha honesta: contar quantos carros "são da Gabriela" só faria
sentido somando os pares dela — número que mudaria com o corte de aderência e não caberia
num rótulo.

#### A carteira não está no banco

Ela é uma **planilha que a área comercial mantém** (`carteiras-cars2you-2026-09.xlsx`:
uma aba por consultor mais a aba `Todos os Clientes`, 1.436 clientes em 7 carteiras). Do
banco vem só o CNPJ da loja. Então a planilha viaja para dentro do nó como literal, igual
ao tema e aos logos:

```bash
python automations/n8n-sdk/rel-veiculos/gera-carteiras.py <planilha.xlsx>
node   automations/n8n-sdk/rel-veiculos/_aplica-carteiras.js
node   automations/n8n-sdk/rel-veiculos/_prova-carteiras.js   # 24 provas
```

🔴 **Não edite o bloco entre `CARTEIRAS:INICIO` e `CARTEIRAS:FIM` à mão.** É cópia, e
cópia que só um humano atualiza desatualiza — aqui de um jeito **mudo**: o consultor que
trocou de carteira continua respondendo pela loja antiga e a tela não tem como saber. Não
dá erro, não dá vazio: dá o nome errado. A prova falha alto se divergirem.

O `gera-carteiras.py` **confere as abas por consultor contra a consolidada** e se recusa a
gerar se não baterem. Divergência entre as duas visões colocaria loja na carteira errada.

#### A chave é o CNPJ, e o nome é só o segundo recurso

`shops.cnpj` casa exato e não discute — por isso o `q_lojas` ganhou `MAX(s.cnpj)`.

O **nome casa 65,2%** (medido em 2026-09-21, com a `normNome` que foi pro nó, contra as
715 lojas do run 50406) e erra dos dois lados: `R2 AUTOMOVEIS CONCEITO` no banco contra
`R2 AUTOMOVEIS CONCEITO COMERCIO E SERVICOS LT` na planilha — que corta a razão social em
45 caracteres, e o "LTDA" chega pela metade. Por isso o nome só vale quando é
**inequívoco**: nome normalizado que na planilha leva a dois consultores fica de fora do
mapa (10 casos). Atribuir a loja ao consultor errado é pior que deixar em
**Não Distribuído** — a mesma regra do link do anúncio, que não entra quando falta um
pedaço.

A normalização é **uma implementação só**: ela mora no `montar-html.js` (bloco
`NORMNOME`), e o `_aplica-carteiras.js` **lê a função de lá** para normalizar as chaves do
mapa. Reimplementá-la no injetor criaria duas versões escritas juntas, que erram juntas — e
a divergência só apareceria como loja sem responsável, sem erro nenhum.

#### A carteira é lida a cada run (2026-09-21)

A planilha muda **toda semana**, e o literal embutido envelhecia em silêncio: consultor
que trocou de carteira seguia respondendo pela loja antiga, e a tela mostrava o nome
errado com a mesma confiança do certo. Desde 21/09 ela é lida a cada execução:

```
Rodar ─┬─ Montar Fase 1 → … → Montar HTML
       └─ Baixar Carteira → Ler Carteira ──┘
```

**`Baixar Carteira`** faz `GET` em `/_api/v2.0/shares/u!<link-em-base64url>/driveItem/content`.
O endpoint `/shares/` resolve um **link de compartilhamento** direto para o arquivo, então
não é preciso saber `driveId` nem `itemId` — e o acesso segue a permissão do próprio link.
É o que torna possível ler de um espaço que a conta de serviço não possui.

**`Ler Carteira`** é um Extract from File (`xlsx`), só na aba `Todos os Clientes`, com
`readAsString` para o CNPJ não virar número e perder zero à esquerda.

⚠️ **As colunas variam por linha.** O Extract from File descarta célula vazia, então a
primeira linha pode não ter `UF` nem `Cidade`. Procurar as colunas obrigatórias em uma
linha só dá falso negativo — o nó varre até achar.

#### 🔴 O nó da carteira fica EM SÉRIE, nunca em ramo paralelo

Ele nasceu como ramo paralelo ao `Montar Fase 1` — parecia certo, porque a carteira não
depende de nada da cadeia. **Não funciona.** Na ordem de execução v1 o n8n roda a cadeia
principal inteira primeiro: medido no run 52930, o `Subir no SharePoint` saiu com índice
**7** e o `Baixar Carteira` com **8**. Quando o `Montar HTML` executa, o nó da carteira
ainda não rodou, e `$('Baixar Carteira')` estoura.

O sintoma foi mudo do jeito certo: o relatório saiu normalmente, com a carteira embutida,
e a origem declarou `[reserva: o no Baixar Carteira nao existe ou nao rodou]`. Foi a
própria reserva que denunciou o defeito — sem ela, o filtro teria ficado desatualizado
sem ninguém saber.

Hoje a ligação é `Rodar → Baixar Carteira → Montar Fase 1 → …`. Isso é seguro porque o
`Montar Fase 1` **não lê `$json`** (zero ocorrências): receber a carteira na entrada não
muda nada para ele. Se um dia ele passar a ler a entrada, esta ligação precisa ser
repensada.

#### O literal não saiu: ele virou a reserva

`resumo.carteira.ao_vivo` diz qual das duas foi usada, e `origem` diz por quê. Isso existe
porque **duas situações muito diferentes dariam telas idênticas**:

- "estas 44 lojas não estão na planilha" — dado
- "a planilha não respondeu e estou com a de quatro dias atrás" — defeito

A leitura ao vivo é **recusada** — e cai na reserva — em quatro casos, cada um com prova
negativa em `prova-local.js`:

| recusa | por quê |
|---|---|
| o nó não existe, não rodou, ou devolveu erro | 403, arquivo movido, credencial revogada |
| faltam `CNPJ` ou `Consultor Responsavel` | planilha reorganizada |
| alguma linha sem consultor | planilha em edição |
| menos CNPJ do que o literal já tem | **leitura truncada** |

A última é a guarda contra o modo de falha mais perigoso: a planilha abre, as colunas
estão certas, e simplesmente sumiu gente. **Carteira truncada é pior que carteira velha** —
a velha ao menos está inteira.

Ela tem um efeito colateral aceito de propósito: se a carteira **encolher de verdade**, a
leitura passa a ser recusada até alguém regenerar o literal. É um incômodo conhecido, e
preferível a aceitar em silêncio uma planilha pela metade.

⚠️ **Onde o arquivo mora, e por que isso é dívida.** Ele está no OneDrive **pessoal** do
Doni, compartilhado com a conta de serviço — decisão do Thomas em 21/09, com a troca de
caminho prevista. É a mesma forma de problema que a decisão de 28/07 desfez: a publicação
depende de uma permissão que qualquer pessoa pode revogar sem saber que quebrou um
relatório. Quando quebrar, **é aqui que se olha** — e a reserva garante que o relatório
sai mesmo assim, dizendo que está com carteira velha. O destino certo é a biblioteca do
site N8N, onde a conta de serviço já escreve todo dia.

#### O que declara que deu errado

`resumo.carteira` publica `por_cnpj`, `por_nome`, `nao_distribuidas` e
`lojas_sem_cnpj_no_banco`. Sem isso, duas situações muito diferentes dão a mesma tela:
"a planilha não tem essa loja" e "**o `Montar Fase 2` não foi transcrito e não veio CNPJ
nenhum**" — nesta segunda, a coluna inteira cai em Não Distribuído e o filtro parece só
estar vazio.

#### Medido: o CNPJ casa 93,9% (run 52810, 2026-09-21)

O primeiro run com o SQL novo respondeu a pergunta que estava aberta:

| | lojas | |
|---|---:|---|
| casaram por **CNPJ** | 695 | 93,9% |
| casaram por **nome** | 1 | 0,1% |
| **Não Distribuído** | 44 | 5,9% |
| total de lojas elegíveis | **740** | |

O run 52794, três horas antes, deu 675 de 720 — **93,8%**. As duas medições
concordam, e a diferença é só a janela de eventos andando: a base de lojas se
move durante o dia, como todo número deste relatório.

E `lojas_sem_cnpj_no_banco` veio **0**: toda loja do relatório tem CNPJ em `shops`, então
o cruzamento não perde ninguém por falta da chave. Contra os **65,2%** que o nome sozinho
alcançaria, o CNPJ vale 28,6 pontos — foi a decisão certa.

O nome resgatou **uma** loja. Ele fica porque o custo é zero e o caso existe (CNPJ trocado
entre matriz e filial), mas não é ele que sustenta o filtro, e não se deve confiar nele
como se fosse rede de segurança.

Distribuição das 720: Isabella 138 · Gabriela 134 · Larissa 125 · Patricia 107 · Renata 84
· Bianca 76 · Rodrigo Azevedo 12 · Não Distribuído 44.

⚠️ **As 44 "Não Distribuído" não são erro do cruzamento** — são lojas que ofertaram nos
últimos 6 meses e não estão na planilha de carteiras. Quem decide se elas deviam estar é a
área comercial, não este relatório.

⚠️ **O CNPJ não entra no array publicado.** Ele é chave de cruzamento, não dado de tela, e
o HTML sobe para o SharePoint. Há prova conferindo isso.

## As ferramentas, e o buraco que cada uma tapa

| script | existe porque |
|---|---|
| `prova-local.js` | 70+ provas da fórmula, da elegibilidade, do corte, do fuso e da ponte entre fases — sem tocar no banco |
| `_smoke_dom.js` | **o JS do navegador viaja como string dentro do nó** — `node --check` nunca olha pra ele. Dois bugs chegaram ao Thomas por essa fresta. Roda o app contra um DOM de mentira e **interage**: percorre os três dropdowns, cruza um com o outro, abre o glossário, clica em limpar |
| `monta_html_de_dados.js` | regera o HTML de um `dados-*.json` já coletado. Mexeu só na tela? segundos, não os 9 min do run. Recorta a seção entre `RENDER:INICIO`/`RENDER:FIM` do próprio nó, então não há cópia paralela pra desatualizar |
| `_extrai_execucao.py` | o nó devolve ~9 MB; resultado desse tamanho não cabe na conversa e o harness salva em arquivo. Materializa `saida-<id>.html` e `dados-<id>.json` |
| `_confere_run.js` | **o código do nó é transcrito à mão pra dentro do n8n.** Um caractere trocado não quebra a sintaxe — envenena os números. Recalcula todos os pares publicados e revalida a elegibilidade |
| `_previa_corte.js` | aplica o corte de correspondência num JSON já coletado, pra ver a tela nova sem gastar um run |
| `monta_html_de_dados.js` | ⚠️ Tudo o que a tela usa tem que morar **dentro** de `RENDER:INICIO`/`RENDER:FIM`. Em 2026-09-11 a `descreveRecorte()` nasceu fora e quebrou a regeneração — o trecho extraído não a enxergava. Se algo estourar aqui, é quase sempre isso |
| `_confere_transcricao.py` | compara **byte a byte** o que está no n8n com o arquivo local. Existe porque em 2026-09-10 as 248 sequências de escape de aspa do `montar-html.js` foram **dobradas em duas transcrições seguidas** — 568 barras invertidas em vez de 320, JS do cliente sem compilar, mesma classe de erro que derrubou a execução 49963. Achar isso depois de um run de nove minutos é caro; achar antes custa uma chamada |
| `build_wf.py` | gera o `.wf.ts` a partir dos `.js` |
| `gera-carteiras.py` | lê a planilha de carteiras da área comercial e escreve `carteiras.json` — só CNPJ, razão social e consultor. Confere as abas por consultor contra a consolidada e **se recusa a gerar** se não baterem |
| `_aplica-carteiras.js` | injeta o mapa no bloco `CARTEIRAS` do nó. Lê a `normNome` **de dentro do próprio alvo**, pra não haver duas normalizações |
| `_prova-carteiras.js` | 24 provas: a cópia bate com a fonte, o mapa tem forma de mapa, a normalização é a mesma dos dois lados, o CNPJ vem antes do nome, e o CNPJ **não** vaza pro HTML |

Ciclo depois de mexer:

```bash
node prova-local.js && node monta_html_de_dados.js dados-<id>.json && node _confere_run.js dados-<id>.json
```

E **depois de sincronizar com o n8n, antes de rodar** — a etapa que faltava:

```bash
python _confere_transcricao.py <dump-do-get_workflow_details.txt>
```

### A marca no cabeçalho

**Quatro artes em SVG**, duas larguras × duas cores, injetadas por
`_aplica-modelo.js` a partir de `design/marca/cars2you/`. Entram como **data
URI**: o relatório é arquivo único, e referenciar arquivo externo quebraria
assim que alguém encaminhasse o HTML.

| | web (≥ 620px) | telefone |
|---|---|---|
| **claro** | `logo-cars2you-preto.svg` | `logo-c2y-preto.svg` |
| **escuro** | `logo-cars2you-branco.svg` | `logo-c2y-branco.svg` |

**Quem troca a arte é o CSS, por largura; quem troca a cor é o APP, com o
tema.** A regra inteira, com o porquê, está em `design/regras-de-layout.md`
(regra 5a) — aqui vale o que é específico do Radar: as duas `<img>` ficam
dentro do `.esq`, que já era o filho único da coluna da esquerda, então a
grade de três colunas não mudou.

⚠️ **O "preto" é `#3A4552`**, o mesmo `--texto` do tema. Desde 22/09 o
cabeçalho **não tem fundo nenhum** — nem cor, nem borda —, então não existe
mais "a cor do cabeçalho" para a marca combinar: ela assenta no campo da
página, como o resto do texto.

#### O que isto substituiu, e por quê importa

Até 21/09 a marca era um **PNG paletizado de 128px** construído à mão por
limiar de luminância — 570 bytes, 760 caracteres de base64 — sobre um
cabeçalho `#1523A0`. Aquilo resolvia um problema real (o `.jpg` original
viraria ~8.300 caracteres transcritos à mão, e base64 longo é exatamente o que
se transcreve errado), e trazia uma cicatriz registrada: a quantização
automática do Pillow escolheu **dois azuis e perdeu o branco**, então a paleta
era construída à mão. Ver `_marca_c2y.py`.

Nada disso é mais necessário: o SVG é vetor, não escadeia em HiDPI nem na
impressão, e o injetor recusa conteúdo com barra invertida ou aspa simples
antes de escrever — a transcrição não depende mais de cuidado.

### Por que o `montar-html.js` não tem mais barra invertida

O JS do navegador viaja como **string** dentro do nó, e o nó viaja pro n8n como **string
JSON transcrita à mão**. Barra invertida é onde este projeto erra. A correção não foi
"transcrever com mais cuidado" — foi tirar o material: elemento de array que emitia aspa
simples de atributo HTML passou a usar **crase** (dentro de template literal a aspa não
precisa de escape), e `·`/`—`/`↗` viraram os caracteres `·`, `—` e `↗`.

Sobraram **4 barras** no arquivo inteiro, que dá para conferir no olho. A prova local mede
isso e falha se subir. Provado equivalente: o HTML gerado antes e depois é idêntico byte a
byte, normalizando só os relógios e essa troca de escape.

Os arquivos `_*.py` são os patches aplicados, um por mudança. Ficam versionados porque
cada um explica **por que** a mudança foi feita — é o registro do raciocínio, não código
que roda de novo.

## A publicação no SharePoint

Dois nós no fim da cadeia: `Montar HTML` → **`Virar Arquivo`** → **`Subir no SharePoint`**.

```
Radar de Estoque/radar-de-estoque-AAAA-MM-DD.html
```

### 🔴 Já foram três nomes — e trocar o nome NÃO move nada

O upload é por **path**, e path **cria** a pasta. Trocar `PASTA`/`PREFIXO` abre
pasta nova e deixa a antiga parada, com tudo que já estava publicado:

| # | pasta | período |
|---|---|---|
| 1 | `Relatorios Aderencia Veiculos` | 11/09 até a correção de acento — eu escrevi em ASCII por hábito de nome de arquivo |
| 2 | `Relatórios Aderência Veículos` | 15/09 em diante |
| 3 | **`Radar de Estoque`** | 🔜 ainda não existe — ver abaixo |

### ✅ RESOLVIDO em 2026-09-21: a pasta nova nasceu (run 52794)

O `Virar Arquivo` foi transcrito e a pasta nasceu. A publicação corrente é
**`Radar de Estoque/radar-de-estoque.html`** — nome fixo, sem data, sobrescrito
a cada run (execução **52810**, 4.761.824 bytes, 12min02, pela conta
`powerbi@cars2you.com.br`).

⚠️ **O arquivo `radar-de-estoque-2026-09-21.html`**, do run 52794, ficou órfão
quando o nome perdeu a data: ele não é sobrescrito, porque o caminho mudou.
Apagar junto com as pastas antigas.

🔜 **Ainda falta, e é operação no SharePoint do time, não do workflow:** apagar as
**duas pastas antigas** e o arquivo de 18/09 que caiu na pasta #2.

O registro do que deu errado fica abaixo, porque a causa vale mais que o conserto.

### O que tinha acontecido (18/09)

A execução **52212** (18/09) publicou na pasta **#2**, não na #3:
`Relatórios Aderência Veículos/relatório-aderência-veículos-2026-09-18.html`.

**Causa:** os `PASTA`/`PREFIXO` novos moram no `virar-arquivo.js`, e esse nó
**não foi transcrito** para o n8n — a lista de nós a transcrever saiu errada,
dizendo que ele não tinha mudado. Os três nós de cálculo foram, o de publicação
não. O run inteiro está correto; só o destino do arquivo está errado.

**O que falta, nesta ordem:**

1. Transcrever o **`Virar Arquivo`** para o n8n (`-Encoding UTF8` no clipboard,
   senão os acentos viram mojibake — medido em 18/09).
2. Rodar de novo. Aí a pasta `Radar de Estoque` nasce.
3. Apagar as **duas pastas antigas** e o arquivo de 18/09 que caiu na #2.

🔴 **O filtro de responsável (21/09) somou dois nós a essa lista:** o
**`Montar Fase 2`** (ganhou `MAX(s.cnpj)` no `q_lojas`) e o **`Montar HTML`**
(o cruzamento, o filtro e o literal da carteira). São três nós no total, e a
ordem importa: sem o Fase 2, o Montar HTML roda sem CNPJ nenhum e a coluna
inteira cai em "Não Distribuído" **sem dar erro** — `resumo.carteira
.lojas_sem_cnpj_no_banco` é o número que denuncia.

⚠️ Conferir com `python _confere_transcricao.py <json-do-workflow>` **antes** de
rodar: ele compara os quatro nós byte a byte, e é o que teria pego isto.

As duas primeiras pastas foram marcadas para **exclusão** pelo Thomas em 18/09 —
o acervo recomeça do zero na pasta nova, e não fica repartido em três.

⚠️ **Se este nome mudar de novo, o problema volta.** A troca só fica completa
quando o conteúdo antigo é movido e a pasta velha, removida — e isso é
operação no SharePoint do time, não coisa que o workflow faça.

Site **N8N**, drive `b!WIoPIE-…`, credencial `AOTm9J6pFcF0DS6g`
(Conta PowerBI/Automações) — a mesma do IGA, do C6 e da Lista LM.

💡 **Endereçado por path, e path CRIA a pasta.**
`PUT /drives/{id}/root:/Pasta/arquivo.html:/content` cria "Pasta" se ela não existir —
medido nos fluxos C6. Dispensa descobrir `folderId` e sobrevive a alguém recriar a pasta.

🔴 **Host tem que ser `automakers.sharepoint.com/sites/N8N/_api/v2.0`.**
`graph.microsoft.com` dá **401 invalid-audience** com essa credencial. Já custou depuração
no IGA e na LM; está escrito na `notes` do nó.

⚠️ **A credencial tem que ser vinculada na interface.** O MCP do n8n não anexa credencial
predefinida em nó HTTP — ele avisa (`were skipped during credential auto-assignment`).
Mesma pendência que o `Listar Relatórios` do IGA e o `Subir no SharePoint` da LM tiveram.

### Por que `Virar Arquivo` é um Code node

🔴 **O `Convert to File` em modo `toBinary` espera base64**, e recebendo HTML em texto puro
gera um arquivo de **14 bytes com `status: success`**. Foi o que aconteceu na Lista LM em
25/08: o anexo saiu quebrado e sem erro nenhum.

Aqui o binário é montado à mão e conferido por duas guardas que **falham de verdade**:

| guarda | pega |
|---|---|
| `html` existe e tem ≥ 100 KB | `Montar HTML` que devolveu erro em vez de relatório |
| o base64 decodifica para os **mesmos bytes** da fonte | conversão que comeu conteúdo |

A segunda não é limiar chutado, é igualdade — e `_prova_virar_arquivo.js` **sabota o
`Buffer`** para provar que ela morde. 18 provas, sem tocar no banco nem no SharePoint.

⚠️ **O nome do arquivo é datado em hora de Brasília**, com o mesmo `FUSO_MIN = -180` do
`Montar Fase 1`. `new Date()` no nó responde em UTC: às 21h daqui o arquivo sairia datado
de amanhã. Três provas travam isso, uma delas exatamente às 23h.

### Um arquivo por dia, e o PUT substitui

Dois runs no mesmo dia geram **um arquivo só**, o do último. É de propósito: a pasta não
acumula lixo de teste. O custo é não haver histórico intradiário — se fizer falta,
acrescentar a hora ao `PREFIXO`.

💡 **Mexendo só na tela?** Desabilite o `Subir no SharePoint` no canvas, ou use o
`monta_html_de_dados.js`, que nem roda o workflow.

### Subir ≠ aparecer embutido numa página

O que estes dois nós entregam é **arquivo na pasta + link**. Renderizar o relatório
*dentro* de uma página do SharePoint é outro problema, e não está resolvido:

- o SharePoint Online moderno **não executa HTML de biblioteca de documentos** — o `.html`
  clicado baixa, não abre. O *custom script* que permitia isso foi aposentado pela
  Microsoft;
- a web part **Incorporar** aceita `<iframe>` de domínio em lista de permissão, não um
  bloco de 4 MB inline.

Para embutir, o HTML precisaria ser **servido** com `Content-Type: text/html` por um
domínio permitido — um `Respond to Webhook` do n8n, ou hospedagem estática.
🚨 **A rota do webhook esbarra em autenticação:** iframe não manda header, então a URL
ficaria pública para quem tivesse o link, com 732 nomes de loja reais dentro. Não fazer sem
decisão explícita do Thomas.

📐 **Medição que decide isso, e só o Thomas pode fazer:** abrir um
`relatorio_evento_IGA_*.html` pelo link do SharePoint. Se abrir no navegador, o tenant
ainda permite render e a conversa muda inteira; se baixar, está confirmado o acima.

## Estado

Última execução: **50106** (2026-09-10), janela aberta desde 09/09. **8min33s.**

| | 49984 (nove eventos) | 50106 (janela aberta) |
|---|---|---|
| eventos | 9 | **50** |
| veículos | 735 | **1.123** |
| lojas elegíveis | 251 | **728** |
| correspondências | 14.507 | **33.718** |
| UFs distintas dos veículos | 2 | **25** |
| veículos sem par | 21 | **259** |
| HTML | 1,4 MB | **3,3 MB** |

Coletados 1.123 de 1.123 esperados — completude fechada. Todos os 1.123 com link.

### "Sem correspondência" são três coisas, não uma

O run 50106 mostrou 259 veículos (23%) sem par, e o relatório declarava isso numa frase
só — "ou não há loja na mesma UF e whitelabel, ou nenhuma passou da correspondência
mínima". São **três populações com causas opostas**:

| causa | o que significa | baixar o corte resolve? |
|---|---|---|
| **canal sem loja** | o evento alveja um **canal de pessoa física** (colaborador, associado, clube). Não existe loja compradora como categoria — o par é impossível por construção. | **não** |
| **grupo sem loja** (desde 23/09) | há loja no canal, mas nenhuma nos grupos de cliente que o evento alveja. Par impossível pela regra de acesso. | **não** |
| **sem loja na UF** | há loja no canal, mas nenhuma na UF do pátio | **não** |
| **cortado pelo mínimo** | havia loja elegível e nenhuma alcançou os 50% | **sim** |

Para o primeiro grupo a frase antiga **enganava**: sugeria que se procurou e não se achou
nada bom, quando a busca era impossível. E quem lia "23% sem correspondência" concluía que
o corte estava alto — mas o corte só alcança o terceiro grupo.

Agora cada veículo publica `elegiveis` (lojas que passaram na regra **antes** do corte) e
`canal_sem_loja`; as falhas declaram as três separadamente; o KPI **sem correspondência**
conta só quem *podia* ter par, e os impossíveis ganham KPI próprio, em cinza — número que
não é culpa de ninguém não deve aparecer em vermelho ao lado dos que são.

🚨 **As duas colunas não são comparáveis.** A UF do veículo mudou de fonte (loja → pátio),
e 68% dos veículos mudam de UF com isso: o salto de 2 para **25 UFs distintas** é essa
mudança aparecendo. Não é "o relatório cresceu"; é outra base de pares.

⚠️ **O HTML foi a 4,1 MB.** Anexo de e-mail desse tamanho é arriscado — mesma questão já
aberta no C6 (que estava em 1,27 MB). **Resolvido em 2026-09-11: o relatório sobe no
SharePoint** (seção abaixo), como o IGA já faz.

**Ressalvas abertas:**

- **Contas internas no ranking.** Porto Seguro, Itaú Unibanco e duas "Teste Cars2you",
  todas em SP/Marketplace. Falta o Thomas confirmar que são internas pra excluir.
- **Duplicidade no catálogo `models`.** Nomes iguais em faixas de id diferentes fazem
  "Strada × Strada" dar aderência zero no componente de modelo. Impacto medido: 4 pares
  em 14.507. Documentado em [`dominios.md`](../../../context/banco-de-dados/dominios.md).

## Exportar o analítico (22/10)

Botão **Exportar analítico** no cabeçalho dos cartões *Veículos* e *Lojas*. Baixa um CSV
(`;`, BOM, vírgula decimal — o Excel pt-BR abre direto) com **o que a tabela mostra naquele
instante**: `linhasV`/`linhasL` são a fonte das telas e das exportações, então filtros de
página, busca e ordem valem para os dois.

- **Lojistas** (`radar-lojistas-AAAA-MM-DD.csv`): loja, UF, whitelabel, responsável, categoria
  do cliente, últimas oferta/acesso, **e-mail, telefone comercial, WhatsApp, telefone
  privativo**, perfil de compra e compras 6m. Com um **veículo selecionado** entram as colunas
  dele (modelo, ano, km, valor, evento, link) e o par com cada loja (aderência, score,
  componentes); sem seleção essas ficam vazias.
- **Veículos** (`radar-veiculos-AAAA-MM-DD.csv`): carro, farol, ofertas, VMV, maior oferta,
  lojas elegíveis. Com uma **loja selecionada** entram a loja e o par.

Contato é PII, mas já estava no HTML publicado — a exportação só o põe em colunas. O CNPJ
segue fora. Provado no navegador com o HTML sintético (`saida-teste-local.html`); **não
transcrito ao n8n** — o nó `Montar HTML` publicado ainda é a versão sem o botão.

**Balão nos dois botões (08/12, pedido do Thomas):** o `title` virou o balão da página (`#dica`), com o que o
botão baixa e o aviso de que, para baixar, é preciso **salvar o HTML no computador e abrir no navegador** (aberto
direto no SharePoint, não baixa). Mesmo texto do botão da Campanha de Audiência. Provas, `_prova-modelo.js` e
tela conferidos no local. O Thomas colou no nó `Montar HTML` (passa do teto da API); os 4 nós **idênticos byte a
byte** (`_confere_transcricao.py`), **versão `a770eb84` publicada** (08/12 14h24). Vale a partir do run das 7h.

**Especificação da aderência (09/12):** [`especificacao-sistema.md`](especificacao-sistema.md), para um time de
desenvolvimento reimplementar o cálculo em qualquer linguagem (também como documento compartilhado,
claude.ai/artifact/5GP5Bq3Mp2niD5D5Zb1RHn). Só regras e fórmulas: nada do n8n, da publicação nem da carteira, que
ficam aqui. Mudou a regra aqui, mudar lá também.

## Quais pares saem por veículo (22/10) — o teto fixo de 30 acabou

Cada veículo publica **todas as lojas com score ≥ 70** (o padrão da barra deslizante do
extrato), **no mínimo as 30 melhores** mesmo abaixo disso, e **no máximo 150** (trava de
segurança, não critério). Constantes `PISO_PUBLICACAO`, `MIN_POR_VEICULO`, `TETO_LOJAS` no
`montar-html.js`; a regra mora em `selecionaPares()`, entre os marcadores `SELECAO:INICIO/FIM`,
e o `prova-local.js` a executa sozinha (8 provas, incluindo a borda 70,0 / 69,9).

**Por que trocar.** Medido no `dados-50406.json` (run de 11/09, `_mede-publicacao.js`): dos
1.004 veículos que batiam no teto, em **84%** a 30ª loja já estava abaixo de 70 — o arquivo
carregava par que ninguém vê por padrão — e em **154** veículos ficava de fora loja com 70 ou
mais. A mediana do score da 30ª loja era 61,6.

**Tamanho.** 97 bytes por par (medido no mesmo arquivo). Pares ≥ 70 no universo: 14,4 mil
(recomputado; o controle bateu 98% com o `acima_do_corte` do run: 140.576 contra 143.509).
Por veículo: p50 = 4, p90 = 38, p99 = 86, **máximo 110** — por isso 150 não corta nada hoje.
Acréscimo sobre o teto fixo: **+3,8 mil pares, ~+0,4 MB (+8%)**, de ~4,8–5,0 MB para
~5,2–5,4 MB. Pior caso da trava: ~1.000 veículos × 150 = 150 mil pares, ~15 MB.

**O que dizer ao ler o próximo run.** `resumo.cortados_pelo_teto` deixou de ser "tudo que o
teto cortou" (era ~110 mil) e passou a ser **só par com score ≥ 70 derrubado pela trava** —
deveria ser 0, e se não for o aviso do topo diz quanto. O que ficou abaixo do piso e além
do mínimo (por desenho) está em `resumo.fora_do_piso`.

⚠️ A estimativa usa o run de 11/09 (corte de 50, antes da trava de grupo). A trava de grupo
tira 4–7% dos pares, então o número real tende a ficar abaixo.

## Filtro de veículo chega à tabela de lojas (22/10)

Com um filtro de **veículo** ativo — **evento**, **farol** ou a **busca de veículo** (que é o
filtro de modelo) —, a tabela de lojas e o KPI **Lojas elegíveis** passam a contar só a loja
com **score ≥ 70 em pelo menos um** dos veículos filtrados. O mínimo é `MIN_LOJA`, lido de
`resumo.piso_publicacao`: é o piso de publicação, **não a barra deslizante** — o arquivo só
garante todos os pares ≥ 70, então um corte mais baixo mostraria lista incompleta.

- Sem filtro de veículo, nada muda (tabela e KPI como antes). Whitelabel e UF sozinhos não
  ligam o modo: já filtram as lojas diretamente.
- No modo agregado a tabela troca a coluna de score por **Melhor score** (entre os filtrados)
  e ganha **Veículos ≥ 70%**; o CSV de lojistas ganha as duas colunas no fim.
- Veículo clicado continua mandando: a tabela mostra os pares dele, como antes.
- A **busca de veículo** agora repinta também lojas e KPI (`oninput`); as outras KPIs
  (Veículos, Sem correspondência, Média) seguem sem a busca, como sempre.
- Provas: o smoke percorre **todos os eventos** conferindo colunas e `KPI = linhas`, e tem
  negativos (sem o corte no KPI ou na tabela, ele falha). O teste do farol mudou de "a tabela
  de lojas fica parada" para "o filtro nunca acrescenta loja".


## 🔴 Perfil das lojas caindo inteiro: ano/modelo acima do ano corrente (18/12)

Os runs 75226 (agendado, 7h) e 75252 (manual) de 18/12 saíram "com sucesso" no n8n, mas **as 31 páginas da
`q_perfil` voltaram com erro do banco**: `Error 1690 (22003): BIGINT UNSIGNED value is out of range in
'(year(curdate()) - nullif(v.model_year,0))'`. `vehicles.model_year` é **UNSIGNED**: um único carro ano/modelo
2027 nas ofertas da janela de 6 meses faz 2026 − 2027 = −1, e o MySQL recusa a página inteira. Como o MCP segue com
`onError: continueRegularOutput`, o Radar publicava **sem preço, idade e km de nenhuma das 1.523 lojas** (só o
aviso `q_perfil: ERRO` na tela). Na 75226, 3 páginas da `q_lojas` também caíram por tempo (`context deadline
exceeded`); na 75252 vieram inteiras.

Correção em `montar-fase2.js` (`IDADE`): `CAST(NULLIF(v.model_year, 0) AS SIGNED)` antes de subtrair. O 2027 vale
idade −1, a mesma conta do Montar HTML do lado do veículo. O nó no n8n (versão `a770eb84`) era idêntico ao local
antes da correção; o novo tem 31.374 bytes, md5 `72b4edb05a81089d66f0c98731250e53` (texto com LF, sem espaços nas pontas).
Desde quando falha não foi medido: a execução de 17/12 é grande demais para o MCP devolver; a 70911 (25/11) estava boa.

**1ª tentativa não bastou (18/12):** a versão `2f49d277` (CAST só no `model_year`) foi publicada e o run manual
**75269** caiu igual nas 31 páginas — `year(curdate()) - cast(... as signed)`: o `YEAR()` também volta sem sinal no
MySQL 8. Corrigido com CAST **nos dois lados** (31.644 bytes, md5 `87ab6d850fa5d5dcbe5489a7d43f6d2d`), **testado no banco
direto antes de enviar** (a expressão antiga reproduz o 1690; a nova dá −1; as 31 páginas da `q_perfil` voltam 1.525
linhas sem erro, a mais lenta em 5,3 s) e **publicado como `c4648340`** (md5 conferido no n8n). Run manual **75275**
terminou ✅ em 25 min, mas o MCP não devolve os dados dele (grande demais): a tela não foi vista daqui.

**Quem disparou:** o único veículo ano/modelo acima de 2026 no banco é o 464283, BYD Dolphin Mini GS 2027
(cadastrado 14/12), com a 1ª oferta em **17/12 15:24** (evento 24694, Feirão de Leves Banco VWFS). O Radar de 17/12
7h rodou antes e saiu bom; só as rodadas de 18/12 caíram. Todo ano isto voltaria em dezembro, com os modelos do ano
seguinte.
Na 75269, 2 páginas caíram por tempo e vieram 1.424 lojas na `q_lojas` (de ~1.523).
