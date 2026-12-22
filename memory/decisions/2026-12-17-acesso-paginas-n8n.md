# Decisão — painel interativo servido pelo n8n, com conta por pessoa e páginas liberadas por conta (opção B)

> **Atualização de 22/12/2026:** a janela de login do navegador (Basic Auth com `WWW-Authenticate`) deu lugar a uma tela
> de login própria. Motivo e desenho em `automations/n8n-sdk/portal-paginas/README.md`. As contas e a tabela não mudaram.

**Data:** 2026-12-17 · **Quem decidiu:** Thomas · **Executou:** sessão do status manual do Painel de Resultados

> ✅ **Aplicada em 17/12/2026 na Carteira de Clientes** (workflow `WxstHxfcUJzJmp3Y`, tabela de contas Acesso Paineis
> `yYnCUsiEcGeQf8lX`). Como ficou: `automations/n8n-sdk/portal-paginas/README.md` e `automations/n8n-sdk/carteira-clientes/README.md`.
> Diferenças do desenho abaixo: coluna nova `pode_trocar_consultor`; contas com uma senha provisória igual para todos
> (decisão do Thomas, a trocar); a página chega com os dados dentro (abrir = 1 execução).

## O que se decidiu

"Não vamos aplicar ainda a esse projeto, guarde essas informações com a opção B para ser aplicado ao próximo."

O próximo painel que precisar de **botões que gravam** (ou de acesso restrito por pessoa) nasce servido pelo
**próprio n8n**, com **login por conta** conferido numa **Data Table de usuários** e **páginas liberadas por conta**.
O Painel de Resultados **não muda agora**: segue no SharePoint, e o status manual fica no teste
(`automations/n8n-sdk/painel-resultados/status-manual/`).

## Por que (o que o teste de 16–17/12 mostrou)

- **O SharePoint não roda o JavaScript de um HTML da biblioteca** para gravar: os botões do status manual não
  funcionaram no arquivo aberto por lá (teste do Thomas em 17/12). Ele baixa o arquivo ou mostra uma prévia
  isolada; configuração não resolve. É o mesmo limite do Exportar CSV.
- Servida pelo n8n, a página fica **no mesmo endereço do webhook** que lê e grava: o navegador não barra nada
  (sem CORS), e o painel pode ser montado na hora pelo ponto "Só status", com o status atualizado sem consultar o banco.
- A autenticação pronta do Webhook do n8n (Basic Auth) é **um usuário e uma senha por endereço**: não dá conta
  por pessoa nem página por conta. Por isso a conferência mora no workflow, numa tabela.

## Desenho da opção B (para montar no próximo projeto)

**Tabela de usuários** (Data Table do n8n, ex.: "Acesso Paineis"):

| coluna | o que é |
|---|---|
| `usuario` | login (e-mail ou apelido) |
| `senha_hash` | SHA-256 da senha + sal fixo do projeto (nó Crypto do n8n; nunca a senha pura) |
| `paginas` | lista das páginas liberadas, separadas por vírgula (ex.: `resultados,eventos`), ou `*` |
| `pode_gravar` | `sim`/`não`: substitui a chave de edição do status manual |
| `ativo` | `sim`/`não`: bloquear na hora sem apagar |
| `nome` | o que aparece como "quem gravou" |

**Fluxo da página** (um workflow, um webhook GET por página ou `?p=<pagina>`):

1. Webhook GET **sem** autenticação pronta, `responseMode` = Respond to Webhook.
2. Code lê o cabeçalho `Authorization: Basic …` (usuário:senha em base64).
3. Sem cabeçalho, ou usuário inativo, ou senha errada, ou página fora da lista → **Respond to Webhook 401** com
   `WWW-Authenticate: Basic realm="Paineis Cars2You"`: o navegador abre a caixa de login sozinho.
4. Liberado → entrega o HTML (`Content-Type: text/html; charset=utf-8`): o arquivo da última rodada (leve) ou o
   painel montado na hora pelo caminho "Só status" (dados guardados + status atual, ~7 s no teste).
5. Opcional: uma linha numa tabela de acessos (quem, página, hora).

**Gravação** (o POST do status manual): o navegador já manda o mesmo `Authorization` (mesmo endereço); o webhook
confere `pode_gravar` e usa o `nome` da tabela como "quem". Sai a chave de edição e sai o campo "Seu nome".

**Peças que já existem e se reaproveitam:** o webhook e a Data Table do status manual (`FF6gfDzfqaoBBCgk`,
`WpYmLg5WycbXx6Nk`), o `aplicaManual()` e o cartão do painel, e o par de pontos de início "Banco + status" /
"Só status" da cópia de teste `FQcqwXuF1fsOA69J` (`status-manual/build_teste.py`, dados guardados em
`Painel de Resultados/_dados/`).

## Consequências e cuidados

- **Cada abertura de página é uma execução** no plano do n8n Cloud: conferir o limite antes de abrir para muita
  gente; servir o HTML pronto pesa menos que montar a cada abertura.
- Senha quem troca somos nós (não há tela de troca); para "sair" é preciso fechar o navegador (Basic Auth não tem logout).
- Sem segredo no repo: sal e senhas fora do git (como `~/.status-pagamento-n8n.env`).
- Esforço estimado: ~meio dia dentro do n8n, mais as provas locais.
- Exceção à regra 9 do design (painel sem requisição de rede): a página fala só com o próprio n8n.

## Alternativas consideradas

| opção | por que não agora |
|---|---|
| A. Uma senha (Basic Auth do n8n) por página | Senha compartilhada por grupo; sem conta por pessoa, sem saber quem gravou |
| C. Login Microsoft (OAuth pelo n8n, por grupo do M365) | O mais seguro, mas pede cadastro de aplicativo pela TI e é bem mais trabalhoso |
| Site estático no Azure com login Microsoft (rotas por grupo) | Melhor caminho se o acesso por página virar regra para muitos painéis; depende da TI e de assinatura Azure. Começar pelo B não impede migrar: os painéis são os mesmos HTML |
| Embutir a página do n8n numa página do SharePoint | Soma-se ao B depois, se quiserem ver dentro do SharePoint; pede a TI liberar o domínio do n8n |
| Seguir no SharePoint e "baixar e abrir" | Funciona, mas cada um fica com uma cópia velha e o fluxo é incômodo |
