# Omie → Acompanhamento Financeiro (Cars2You)

> Leia este arquivo inteiro antes de qualquer ação nesta pasta.
> Passado do Everton (time de dados) em 2026-12-07. O playbook operacional detalhado está em
> `.claude/skills/omie-contas-receber/SKILL.md` (skill `/omie-contas-receber`).
> **No work-brain (desde 09/12/2026):** estado, pendências e como rodar nesta máquina em `README.md`.

> **Desde 24/12/2026 quem atualiza o painel é o n8n, todo dia às 7h** (`n8n/README.md`); rodar no PC é reserva.
>
> **Fonte oficial desde 24/12/2026: a API do Omie** (`roda.ps1` → `extrair_api.py`). O que este arquivo diz sobre
> navegador, login e 2FA vale só para a raspagem, que ficou de reserva (`roda.ps1 -Raspagem`). A chave da API fica em
> `~/.omie-api.env`, dá acesso total ao financeiro e só pode ser usada com métodos de leitura.

## O que é

Processo local que atualiza o painel HTML **"Acompanhamento Financeiro"** da Cars2You a partir do
**Contas a Receber do Omie** (ERP financeiro). São 3 comandos, nesta ordem, em ~5 minutos:

1. `extrair_contas_receber.py` — abre o Omie num Chromium (Playwright), exporta o relatório
   **"Exibir todas"** (todas as contas a receber) e salva o Excel em `downloads/`. ~3 min.
2. `atualizar_comitentes.py` — lê as placas do Excel e busca no banco `cars2you_production` qual loja
   anunciou cada veículo (= comitente). Grava `downloads/comitentes-cache.json`. Precisa de VPN.
3. `gerar_dashboard.py` — lê o Excel, cruza com banco, cache e planilha de carteiras, gera
   `saida-real/Acompanhamento Financeiro.html` e copia para a pasta do SharePoint sincronizada.

O painel tem 3 abas: **Carteira em aberto**, **Funil de recebimento** e **Taxa de Cancelamento**.

Por que é local e não no n8n/API: a API do Omie é paga; o n8n é cloud e não roda navegador; o login tem
reCAPTCHA + 2FA. O caminho suportado é o navegador automatizado com perfil persistente.

## Regras de ouro (não negociáveis)

1. **Claude NÃO digita a senha do Omie nem códigos 2FA.** As credenciais ficam só no `.env`; quem
   digita código de segurança na janela é a pessoa.
2. **Nunca apagar a pasta `.perfil/`.** É o perfil do Chromium com a sessão e a confiança do
   dispositivo (2FA). Sem ela, o Omie volta a pedir código por e-mail.
3. **Sessão única do `powerbi@`:** só uma máquina deve rodar a raspagem por vez. Logar com esse
   usuário em outro lugar (inclusive na máquina do Everton) pode derrubar a sessão do script.
4. **Não rodar a raspagem várias vezes seguidas "pra testar".** O 2FA do Omie é acionado por risco.
5. **Não burlar reCAPTCHA** nem tentar logar por HTTP puro.
6. **Dados financeiros e PII:** `downloads/`, `saida-real/`, `debug/`, `.env`, `.env.db` e `.perfil/`
   nunca vão para Git, chat, e-mail ou ferramenta externa. O `.gitignore` já cobre.
7. Prefira **gerar e conferir** antes de divulgar: o gerador sobrescreve o HTML do SharePoint,
   que outras pessoas abrem.

## Primeira configuração (uma vez por máquina)

Pré-requisitos: Windows, **Python 3.14** (o real em `%LOCALAPPDATA%\Programs\Python\Python314\`,
não o atalho da Microsoft Store), **VPN corporativa**, OneDrive da empresa.

```powershell
# na raiz desta pasta
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m playwright install chromium
copy .env.example .env          # preencher OMIE_SENHA (recebida por canal seguro)
copy .env.db.example .env.db    # preencher acesso de leitura ao banco
```

Depois:

- **SharePoint:** abrir no navegador a pasta `sites/N8N › Documentos Compartilhados › Acompanhamento financeiro`
  e clicar **Sincronizar**. O OneDrive cria uma pasta local com "Acompanhamento financeiro" no nome; o
  gerador acha sozinho (ou defina `DASHBOARD_SP_DIR` com o caminho).
- **Carteira (CNPJ do cliente → consultor responsável):** desde 11/12/2026 vem do `carteira-comercial.json`
  que o n8n (Carteira Comercial, todo dia às 6h) publica em `Radar de Estoque/_dados` e copia em
  `Acompanhamento financeiro/_dados` (nó Publicar Omie), dentro da pasta do painel já sincronizada; o gerador
  acha sozinho (ou `CARTEIRA_JSON`).
  Sem o JSON, cai na `carteiras-cars2you-*.xlsx` mais recente em `Downloads` (ou `CARTEIRAS_PATH`).
- **1º login / 2FA:** rodar a raspagem com janela visível (`$env:OMIE_HEADLESS="0"`). O Omie vai pedir
  um código de 6 dígitos enviado para a caixa **`powerbi@cars2you.com.br`** — a pessoa precisa de acesso
  a essa caixa (ou de alguém que repasse o código). Digitar **na janela do Chromium**, com
  **"Lembrar deste dispositivo"** marcado, e clicar **Validar**. O script espera até 5 min e segue.
  A partir daí o `.perfil/` fica confiável e não pede mais código.

## Rodar (rotina)

```powershell
Test-NetConnection 10.0.2.163 -Port 3306      # VPN: deve dar TcpTestSucceeded = True
.\.venv\Scripts\python.exe extrair_contas_receber.py
.\.venv\Scripts\python.exe atualizar_comitentes.py
.\.venv\Scripts\python.exe gerar_dashboard.py
```

Variáveis úteis: `OMIE_HEADLESS=0` (janela visível), `OMIE_SLOWMO=400` (ações mais lentas, para
apresentar), `DASHBOARD_SKIP_SP=1` (gera só local, sem publicar), `DASHBOARD_SP_DIR`, `CARTEIRAS_PATH`,
`OMIE_DB_ENV` (caminho alternativo do arquivo do banco).

Atalhos: se só a VPN ou a planilha de carteiras mudou, rode **só a etapa 3** (reaproveita o Excel).
Se a VPN estava desligada, rode **etapas 2 e 3**.

## Como validar (sem expor dados)

- Raspagem: última linha `SUCESSO: ...contas_a_receber_todas_AAAAMMDD_HHMMSS.xlsx`. O arquivo tem
  **36 colunas** e alguns milhares de linhas (~9.000 em dez/2026). O aviso
  "rodape 'registros' nao apareceu no prazo; seguindo" é normal.
- Gerador: categoria e comitente devem resolver **> 90%** dos títulos da carteira; consultor cai quando
  a planilha de carteiras está velha.
- Compare com a rodada anterior antes de divulgar. Referência de 2026-12-07: carteira **108 títulos ·
  R$ 290.443** (inflada por 1 título de R$ 176.790, a confirmar com o financeiro); funil **1.249
  recebidos** (809 no prazo); taxa de cancelamento **58 · R$ 60.678 em aberto**.
- Ao reportar números no chat, use agregados. Não liste clientes, CNPJs ou placas.

## Regras de negócio

Ver `docs/decisoes-de-negocio.md` (recortes da carteira, faixas do funil, quem é o comitente,
exceções). **Não mude essas regras sem OK do Everton / Caio Ledesma (PO do time de dados).**

## Mapa dos arquivos

| Arquivo | Papel |
|---|---|
| `extrair_contas_receber.py` | Raspagem Playwright (login, menu, "Exibir todas", export XLSX) |
| `atualizar_comitentes.py` | Placa → loja anunciante (banco) → `downloads/comitentes-cache.json` |
| `gerar_dashboard.py` | Gera o HTML (3 abas, offline, JS puro) e publica no SharePoint |
| `gravar_cliques.py` | Gravador de cliques para remapear seletores se o Omie mudar a tela |
| `PASSO-A-PASSO.md` | Guia para pessoas (o mesmo processo, sem jargão) |
| `.claude/skills/omie-contas-receber/SKILL.md` | Playbook técnico: seletores, estrutura do Excel, troubleshooting |
| `docs/decisoes-de-negocio.md` | Regras de negócio do painel |
| `docs/historico-seletores-2026-10-21.md` | Mapeamento original dos seletores (histórico; o vigente está na skill) |
| `.env.example` / `.env.db.example` | Modelos de credenciais (os reais nunca saem da máquina) |

Pastas criadas na execução (gitignored): `.venv/`, `.perfil/`, `downloads/`, `debug/`, `saida-real/`.

## Contatos

- **Everton** (Analista de Dados) — dono do processo até 07/12/2026; dúvidas de código e de regra.
- **Caio Ledesma** (PO do time de dados) — prioriza e decide mudanças.
- **Thomas** (Product Owner) — assumiu o processo em 09/12/2026 (hand-on em `README.md`); acesso ao banco / VPN.
