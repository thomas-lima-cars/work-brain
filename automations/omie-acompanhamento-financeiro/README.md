# Acompanhamento Financeiro (Omie) — hand-on

> O painel **"Acompanhamento Financeiro"**: o Contas a Receber do Omie em três abas (Carteira em aberto,
> Funil de recebimento, Taxa de Cancelamento), montado no PC e publicado no SharePoint (site N8N, pasta
> "Acompanhamento financeiro").
> **Passado pelo Everton em 07/12/2026 e assumido pelo Thomas em 09/12/2026.** O pacote original segue intacto
> em `OneDrive\Desktop\pacote-omie-acompanhamento-financeiro`. Esta pasta é a cópia viva.
> Números: [`indicadores.md`](../../context/banco-de-dados/projetos/acompanhamento-financeiro/indicadores.md).

## Onde ler o quê

| Arquivo | Para quê |
|---|---|
| **este README** | Estado do hand-on, o que falta nesta máquina, pendências e decisões em aberto |
| [`CLAUDE.md`](CLAUDE.md) | Visão do processo, **regras de ouro**, configuração e rotina (do Everton) |
| [`PASSO-A-PASSO.md`](PASSO-A-PASSO.md) | O mesmo processo para pessoas, com o log esperado de cada etapa |
| [`.claude/skills/omie-contas-receber/SKILL.md`](.claude/skills/omie-contas-receber/SKILL.md) | Seletores do Omie, colunas do Excel, troubleshooting (skill `/omie-contas-receber`) |
| [`docs/decisoes-de-negocio.md`](docs/decisoes-de-negocio.md) | Regras do painel. **Mudar uma pede ok do Everton ou do Caio Ledesma** |
| [`roda.ps1`](roda.ps1) | **Nosso**: as 3 etapas de uma vez (API desde 24/12), com o banco do brain e a checagem da VPN |

## Como funciona (resumo)

1. **Extração:** desde 24/12 pela API (`extrair_api.py`, ~45 s; seção "Versão pela API"). De reserva, a
   **raspagem** (`extrair_contas_receber.py`, ~3 min): Chromium do Playwright com perfil persistente (`.perfil/`)
   entra no Omie com o `powerbi@cars2you.com.br`, abre "Exibir todas" do Contas a Receber e exporta o Excel
   (36 colunas, cabeçalho na linha 3) para `downloads/`. É local porque a API do Omie é paga, o n8n não roda
   navegador e o login tem reCAPTCHA e 2FA.
2. **Comitentes** (`atualizar_comitentes.py`, VPN): placa → `vehicles.shop_id` → `shops.name` no
   `cars2you_production` (veículo mais recente, preferindo não deletado). Multifrota (3192) e testes (620, 111269)
   ficam fora e mostram o texto do Omie. Grava `downloads/comitentes-cache.json`.
3. **Painel** (`gerar_dashboard.py`, ~10 s): lê o Excel, põe categoria do veículo (banco), comitente (cache) e
   consultor (planilha `carteiras-cars2you-*.xlsx`, CNPJ → consultor), grava `saida-real/Acompanhamento Financeiro.html`
   e copia por cima do arquivo na pasta sincronizada do SharePoint.

Recortes principais (detalhe em `docs/decisoes-de-negocio.md`): só 2026 em diante no vencimento **e** na inclusão;
carteira = "Clientes - Serviços Prestados" a vencer ou atrasado, com placa válida; funil = recebidos por **dias
úteis de atraso** (no prazo, D3, D4–D7, D8+; feriados nacionais 2025–2027 no código); taxa de cancelamento =
categoria própria do Omie, com o comitente em texto do Omie.

## No n8n, todo dia às 7h (desde 24/12/2026)

Quem atualiza o painel agora é o workflow `XnmifTKgSSgCplLf` ([`n8n/README.md`](n8n/README.md)), sem PC e sem VPN.
O `roda.ps1` fica de reserva e grava no mesmo arquivo. **Regra ou visual novo tem de mudar nos dois lugares.**

## Versão pela API (24/12/2026)

Mesmo painel e mesmas regras, com a API do Omie no lugar da raspagem: sem navegador, sem login do `powerbi@`,
sem código por e-mail. **É a fonte oficial desde 24/12/2026** (ok do Thomas): o `roda.ps1` usa a API, e a raspagem
ficou de reserva em `roda.ps1 -Raspagem`. O HTML e o endereço do painel não mudaram.

| Arquivo | Papel |
|---|---|
| `omie_api.py` | Cliente da API: só métodos de leitura, em sequência, trava de contagem, uma única espera quando o Omie manda |
| `extrair_api.py` | Títulos, baixas e cadastros → `downloads/api_contas_a_receber_*.xlsx`, no formato do Excel da tela |
| `compara_api.py` | Confere a API contra a raspagem, título a título, só com agregados |
| `roda.ps1` | As três etapas pela API e a publicação; `-SoPainel`, `-SemPublicar` e `-Raspagem` (reserva) |

- **Chave** em `~/.omie-api.env` (`OMIE_APP_KEY`, `OMIE_APP_SECRET`), fora do repo. Ela dá acesso total ao financeiro:
  nunca chamar método que inclui, altera ou exclui.
- **Conta corrente:** o Excel da tela só traz a conta **Omie.CASH**; a API traz todas. O extrator filtra essa conta
  para manter o recorte do painel. Os títulos das outras contas estão medidos no `indicadores.md`.
- **Baixa em outra conta ou anterior a 2026:** o título é consultado um a um no `ListarMovimentos`, cujo `nValPago` vem
  bruto (descontar desconto, somar juros e multa).
- **Valor a receber** desconta o imposto retido (`valor_ir` e afins com `retem_* = S`).
- **Vencido** já é calculado pelo vencimento no painel, como o guia da API pede; a situação do Omie só dá o rótulo.
- Projeto e operação não vêm iguais aos do Excel (o painel não os mostra).

## O que mudou ao trazer para o brain (09/12)

- Código copiado sem alteração. Nos documentos: contatos (Everton até 07/12, Thomas desde 09/12) e a referência
  quebrada da skill (`novo-metodo-seletores.md` → `docs/historico-seletores-2026-10-21.md`).
- **Banco:** em vez de um `.env.db` dentro do repo, o `~/.omie-db.env` (fora do repo), gerado do
  `~/.cars2you-db.env` do brain com os nomes que o pacote espera (`DB_HOST`, `DB_USER`...). O `roda.ps1` aponta
  `OMIE_DB_ENV` para ele. ⚠️ O host do brain **não é** o `10.0.2.163` que o pacote cita (o do Everton é uma
  réplica); o banco é o mesmo `cars2you_production`. Conferir na 1ª rodada se as contagens batem com as de 07/12.
- O `.gitignore` do pacote vale aqui dentro: `.env`, `.env.db`, `.perfil/`, `.venv/`, `downloads/`, `debug/`,
  `saida-real/` ficam fora do git (conferido com `git check-ignore`).

## Ambiente nesta máquina (09/12)

| Item | Estado |
|---|---|
| Python 3.14 | ✅ em `C:\Program Files\Python314` (não onde o CLAUDE.md diz); `py -3.14` funciona |
| `.venv` + dependências + Chromium | ✅ criados em 09/12 (`pip install -r requirements.txt`, `playwright install chromium`). ⚠️ O Chromium instalado pelo Claude ficou **preso no sandbox** (o terminal do Thomas não via o `chrome.exe`); reinstalado no terminal real. Instalar navegador do Playwright **sempre pelo terminal do Thomas** |
| Banco (`~/.omie-db.env`) | ✅ testado em 09/12 15:42 com a VPN: mesmas contagens da réplica do Everton |
| `.env` com a senha do Omie | ✅ gravado em 09/12 (fora do git). ⚠️ A senha passou pelo chat do Claude: **trocar** junto com a troca que o Everton já pedia |
| `.perfil/` (dispositivo confiável) | ✅ 1º login com código feito pelo Thomas em 09/12 15:36; 1ª raspagem 15:39 (`indicadores.md`) |
| Pasta do SharePoint sincronizada | ✅ `C:\Users\thoma\AUTOMAKERS INTERMEDIACOES E NEGOCIOS LTDA\N8N - Acompanhamento financeiro` (o gerador acha sozinho); 1ª publicação nossa em 09/12 16:04 |
| Política de scripts do Windows | ⚠️ bloqueia o `roda.ps1` ("execução de scripts foi desabilitada"). Rodar com `powershell -ExecutionPolicy Bypass -File .\roda.ps1 -SoPainel`, ou as etapas direto pelo `.venv\Scripts\python.exe` com `$env:OMIE_DB_ENV = 'C:\Users\thoma\.omie-db.env'` |
| Onde rodar | ⚠️ **No terminal do Thomas**, não no sandbox do Claude: o que o sandbox grava fora do repo (Chromium, OneDrive) não aparece para o resto do Windows |
| Carteira (consultor) | **Desde 11/12:** o gerador lê primeiro o `carteira-comercial.json` do n8n (Carteira Comercial, diário 6h, `Radar de Estoque/_dados` no site N8N), o mesmo do Radar e do Painel de Eventos Cars2You; procura nas pastas sincronizadas ou em `CARTEIRA_JSON`. Testado em 11/12 com o JSON da rodada 73861: consultor **134 de 140** (75 com a planilha de setembro). Sem o JSON, cai na planilha de setembro de Downloads (reserva). O arquivo chega por `Acompanhamento financeiro/_dados/carteira-comercial.json`, cópia que o mesmo workflow grava desde 11/12 (nó **Publicar Omie**), na pasta que esta máquina já sincroniza |

### Primeira rodada aqui (quando a senha chegar)

1. **Combinar com o Everton** que ele não roda mais: a sessão do `powerbi@` é única (regra de ouro 3).
2. Ligar a VPN (o `.env` já está pronto).
3. **O Thomas roda** (o login usa a senha; o Claude não dispara o login), com a janela visível, sem publicar:
   ```powershell
   $env:OMIE_HEADLESS = "0"; .\roda.ps1 -SemPublicar
   ```
   Quando o Omie pedir o código, pegar no e-mail do `powerbi@`, digitar **na janela**, marcar "Lembrar deste
   dispositivo" e Validar. Quem digita é a pessoa, não o Claude.
4. Conferir o log contra a referência de 07/12 no `indicadores.md` (categoria e comitente > 90%; recebidos do funil
   ≥ 1.249) e anotar a rodada lá.
5. Só então publicar: sincronizar a pasta do SharePoint e rodar `.\roda.ps1 -SoPainel` (reaproveita o Excel).

✅ **Passos 1 a 5 feitos em 09/12** (raspagem 15:39, painel conferido 15:42, publicado 16:04).

Rotina depois (com `powershell -ExecutionPolicy Bypass -File` na frente, pela política de scripts): `.\roda.ps1` (tudo) · `.\roda.ps1 -SoPainel` (VPN ou carteira mudou) · `-SemPublicar` para testar.
Não há agendamento: é manual, como o Everton fazia.

## Pendências herdadas

- 🔴 **Título de R$ 176.790** na carteira de 07/12 (o normal é R$ 1 mil a R$ 2,5 mil): confirmar com o financeiro.
- 🔴 **Senha do `powerbi@` a trocar** (anotado pelo Everton). Trocar derruba a sessão do `.perfil/`: refazer o 1º login.
- Planilha de carteiras velha → ~12 títulos sem consultor.
- Tratar com a área as placas sem cadastro no banco (888 de 8.642 em 07/12) e sem categoria.
- `extrair_contas_receber.py` e `gerar_dashboard.py` têm docstrings velhas (citam o relatório "em aberto" e 31 colunas);
  o código já usa "Exibir todas" com 36.

## Decisões em aberto (do Everton, não implementar sem ok do Everton ou do Caio)

- Filtrar também os títulos "Não cadastrado" (placa fora do banco)?
- Estender o comitente do Omie (texto cru) para o painel todo? Reverteria a regra de 17/11.
- Manter a aba Taxa de Cancelamento publicada no SharePoint? Hoje está.

## Perguntas minhas para o hand-on

- Quem usa o painel e com que frequência ele deve sair? (Define se vale um agendamento no PC, como o Estoque e
  precificação, com o mesmo cuidado de não pedir 2FA.)
- O painel segue o design próprio do Everton ("glassmorphism") ou migra para o `design/tokens/tema.css` do brain?
- Thomas tem acesso à caixa do `powerbi@`, ou quem repassa o código?
