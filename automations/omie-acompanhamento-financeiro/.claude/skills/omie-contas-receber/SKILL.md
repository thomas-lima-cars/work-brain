---
name: omie-contas-receber
description: Extrai o relatório "Exibir todas" (todas as contas a receber) do Omie via raspagem Playwright e gera o dashboard HTML local "Acompanhamento Financeiro" (3 abas - Carteira em aberto, Funil de recebimento, Taxa de Cancelamento). Inclui login em 2 etapas, 2FA por dispositivo confiável, seletores mapeados e troubleshooting. Acionar para -> "omie", "contas a receber", "extrair omie", "raspagem omie", "relatorio financeiro omie", "dashboard omie", "acompanhamento financeiro", "funil de recebimento".
---

# omie-contas-receber — Raspagem do Omie + Dashboard

Três passos, nesta ordem (**raspagem primeiro, saída depois**):

1. **Raspagem** (`extrair_contas_receber.py`): loga no Omie e exporta o relatório
   **"Exibir todas"** (todas as contas a receber) em Excel → `downloads/`.
2. **Comitentes** (`atualizar_comitentes.py`): placa → loja anunciante no banco (VPN) →
   `downloads/comitentes-cache.json`.
3. **Dashboard** (`gerar_dashboard.py`): lê o Excel e gera o painel HTML local
   **"Acompanhamento Financeiro"** (offline, design da casa) → `saida-real/` + cópia no SharePoint.

Código na raiz desta pasta. Visão geral e setup: `CLAUDE.md`. Guia para pessoas: `PASSO-A-PASSO.md`. Regras de negócio: `docs/decisoes-de-negocio.md`. Estado e pendências do hand-on (09/12): `README.md`.

> **Mudança de fonte (2026-10-21):** o método antigo era o relatório **"Contas a receber em
> aberto"** (Flexmonster + botão "Executar") — estava com a **fonte errada**. A correta é
> **"Exibir todas"** (`li[data-slug="listar-todas-contas-receber"]`). Excel mudou de 31 → **36 colunas**.

**Validado:** raspagem 2026-10-21 (8.246 linhas × 36 colunas, ao vivo). Dashboard evoluído para
2 abas em 2026-10-22; **render validado em browser em 2026-10-28** (2 abas, zero erro de console).
Em **2026-11-06** o Omie mudou o layout e quebrou a navegação do scraper — **reparado** (ver seletores
e troubleshooting); raspagem revalidada (8.558 lin × 36 cols) e dashboard ganhou **analítico de recebidos
+ filtros por cabeçalho (modelo painel Dealers)**.

## Quando usar
- Puxar o Contas a Receber atualizado do Omie e/ou **regerar o dashboard**.
- Diagnosticar quando a extração quebrar (seletores, 2FA, tela em branco).

## ⚠️ Regras de ouro
1. **NUNCA apagar `.perfil/`**. É o perfil persistente do Chromium e guarda a sessão e a
   **confiança do dispositivo** (2FA). Apagar força um novo código por e-mail.
2. **Não fazer logins seguidos em teste.** O 2FA do Omie é **acionado por risco**.
3. **Sessão única:** logar com `powerbi@` em outro lugar pode derrubar a sessão do script.
4. Credenciais só no `.env` (git-ignored). `downloads/`, `saida-real/`, `debug/`, `.perfil/`,
   `.venv/` são git-ignored — têm dados financeiros reais / PII. **Nunca commitar.**
5. **Não burlar reCAPTCHA** nem logar só por HTTP. O caminho suportado é o navegador.
6. O Claude **não digita a senha nem códigos 2FA** no Omie de produção — quem digita é a pessoa que opera o processo.

## Pré-requisitos
- `.venv` com `playwright==1.64.0`, `python-dotenv`, `openpyxl`, `sqlalchemy`, `pymysql` (+ `playwright install chromium`). Roda no Python 3.14.
- `.env` (copiar de `.env.example`): `OMIE_EMAIL`, `OMIE_SENHA`, `OMIE_HEADLESS` (0 = janela visível), `OMIE_SLOWMO`, opcional `OMIE_OTP`.
- `.perfil/` confiável (setup de 2FA feito em 2026-10-20).

---

## Passo 1 — Raspagem ("Exibir todas")

```powershell
.\.venv\Scripts\python.exe extrair_contas_receber.py
```
Saída: `downloads/contas_a_receber_todas_AAAAMMDD_HHMMSS.xlsx`. Exit 0 = sucesso; 1 = falha (screenshot em `debug/`).

### Fluxo e seletores
| Etapa | Seletor / ação |
|---|---|
| E-mail | `#email` → `#btn-continue` |
| Senha | `#current-password` → `#btn-login` (o `hiddenPassword` é **decoy readonly**) |
| 2FA (se pedir) | texto "código de segurança"; marcar **Lembrar deste dispositivo**; botão **Validar** |
| Fechar popups (antes de navegar) | `_fechar_popups_navegacao()` = notificação ("Depois") + card **"Omie Cash"** pelo ✕. **Só ANTES do relatório abrir** — os seletores de ✕/Fechar também casam com o botão Fechar do modal e do diálogo de formato. No export use `_fechar_popups()` (**só-notificação**). |
| Navegar ao **"Exibir todas"** | **(layout novo 06/11)** clique **JS direto** no item oculto `li[data-slug="listar-todas-contas-receber"]` — `page.eval_on_selector(sel, "el => (el.querySelector('a')||el).click()")`. O menu flutuante vem pré-renderizado oculto; abre como **modal**. ⚠️ O **hover do ícone $ da sidebar parou de funcionar** (`a.ui-sidebar-list-link.FIN` fica invisível, w:0/h:0). Esperar o item ficar `attached` com **paciência + reload** (splash de boot). |
| Exportar | clique **JS** em `a[data-option="export"]` (dropdown oculto no body) — **inalterado** no layout novo |
| Formato | `.oReportOptions a.list-group-item` com texto "Planilha do Excel (XLSX)" → captura com `expect_download` — **inalterado** |

Usa `launch_persistent_context(.perfil)` + `--disable-blink-features=AutomationControlled`, viewport 1440×900.

### Estrutura do Excel ("todas" — 36 colunas)
- **Cabeçalho na linha 3; dados da linha 4 em diante; SEM linha de totais** (diferente do método antigo).
- Colunas (1-based) que o dashboard usa: **1** Situação · **2** Nº do Documento (= placa, p/ categoria) ·
  **3** Parcela · **5** Cliente (Nome Fantasia) · **6** Previsão de Recebimento · **7** Último Recebimento ·
  **8** Valor da Conta · **13** Valor Recebido · **14** Valor a Receber · **15** Categoria ·
  **17** Vendedor (= **comitente**: LM, VW, CREDITAS…) · **23** Vencimento · **24** Emissão ·
  **26** Cliente (Razão Social) · **27** CNPJ/CPF · **30** Tags.
- Situações relevantes: `Recebido`, `Cancelado`, `Atrasado(+boleto/+bloqueado)`, `A vencer(+boleto)`, `Vence hoje(boleto)`.
- Categoria do funil/carteira: **"Clientes - Serviços Prestados"**.

### Validar a saída (sem expor dados)
```bash
PYTHONIOENCODING=utf-8 ./.venv/Scripts/python.exe -c "
import openpyxl, glob, os
f = max(glob.glob('downloads/contas_a_receber_todas_*.xlsx'), key=os.path.getmtime)
ws = openpyxl.load_workbook(f, read_only=True).active
print(os.path.basename(f), ws.max_row, 'linhas x', ws.max_column, 'colunas')"
```
Esperado: **36 colunas**, milhares de linhas (ao vivo).

---

## Passo 2 — Cache de comitentes (VPN)

```bash
./.venv/Scripts/python.exe atualizar_comitentes.py     # lê as placas do .xlsx mais recente
```
Resolve `placa → vehicles.shop_id → shops.name` (veículo mais recente, preferindo não-deletado) e mescla em
`downloads/comitentes-cache.json`. Multifrota (3192) e lojas de teste (620, 111269) ficam fora de propósito.
Esperado: "com comitente alterado" ≈ 0. Em máquina nova o cache nasce aqui (não é distribuído).

---

## Passo 3 — Dashboard ("Acompanhamento Financeiro")

```bash
./.venv/Scripts/python.exe gerar_dashboard.py          # usa o .xlsx 'todas' mais recente
```
Saída: `saida-real/Acompanhamento Financeiro.html` (único arquivo, offline, **gitignored — PII**).
Também **copia pro SharePoint** (pasta `Acompanhamento financeiro` sincronizada via OneDrive), sobrescrevendo —
auto-detecta a pasta ou usa `DASHBOARD_SP_DIR`. Setup: clicar **Sincronizar** na pasta do SharePoint web (uma vez).

### Dependências de enriquecimento (degrada se faltar)
- **Réplica do banco** (arquivo `.env.db` nesta pasta; ou `OMIE_DB_ENV` apontando outro): categoria do veículo via
  `placa → vehicles → category_groups` (Leve/Pesado). Sem o banco → categoria = `N/D`.
  ⚠️ O RDS tem **IP privado** (VPC) — só na **VPN corporativa**. Fora da VPN, timeout na 3306 → `N/D`.
- **Planilha de carteiras** `carteiras-cars2you-*.xlsx` em **Downloads** (aba "Todos os Clientes"):
  consultor/"vendedor" via CNPJ. Sem ela → "Sem vendedor".

### O que o dashboard mostra
- **Aba "Carteira em aberto":** recorte **A vencer + Atrasados · Serviços Prestados** (referência 2026-12-07: 108 tít · R$ 290.443).
  KPIs, aging por faixa, cross-filter, filtros rápidos, ranking de clientes, por comitente/consultor/categoria,
  gráfico mensal empilhado por faixa, tabela com placa/CNPJ/status/risco, busca em todas as colunas, export .xlsx.
- **Aba "Funil de recebimento":** **recebidos** de Serviços Prestados por **faixa de ATRASO** em dias úteis ao
  vencimento — **Dentro do prazo** (pago até o vencimento) / **D3** (1–3) / **D4–D7** (4–7) / **D8+** (8+).
  Card único "Funil", filtros **comitente × vendedor cruzados**, gráfico mensal empilhado, e no fim um
  **analítico de casos recebidos** (tabela com cliente/documento/CNPJ/comitente/vendedor/vencimento/últ.
  recebimento/atraso/faixa/valor; busca + export; exclui cancelados).
- **Filtros por cabeçalho (add 2026-11-06, modelo painel Dealers):** as 2 tabelas analíticas têm filtro
  por coluna via fábrica `criaFiltroColuna` — botão em cada `<th>` abre painel (checklist+busca+contagem
  p/ texto; mín/máx p/ número/data), ordenação asc/desc, chips de filtros ativos, botões full-width.
- **Mês/Ano** em 2 níveis (ano→meses, recolher/expandir), compartilhado entre as abas; os gráficos de data reagem
  aos filtros em **X** (só os meses filtrados) e **Y** (reescala). Mês = mês do **vencimento**.
- **Recorte temporal (`ANO_MIN=2026`):** exige 2026+ **no Vencimento E na Inclusão** (col 32, data em
  que o título entrou no Omie). Remove títulos com vencimento 2026 mas incluídos antes de 2026.

---

## 2FA (código por e-mail) e dispositivo confiável
O Omie dispara 2FA por e-mail acionado por risco. O `.perfil/` persistente + "Lembrar deste dispositivo"
tornam o dispositivo confiável; o reuso da sessão **não pede 2FA**.
- **Setup/recuperação:** rodar com `OMIE_HEADLESS=0`, pegar o código na caixa `powerbi@`, digitar **na janela**
  com "Lembrar" marcado e clicar **Validar**. O script segue sozinho (espera até 5 min).

## Troubleshooting
| Sintoma | Causa | O que fazer |
|---|---|---|
| Para em "ACAO MANUAL: digite o codigo" | 2FA pedido (perfil perdeu confiança / logins demais) | Setup acima com `OMIE_HEADLESS=0`. |
| "bounce" / volta pro `/login/` | Tela de 2FA ou sessão derrubada por outro login | Ver screenshot em `debug/`; refazer 2FA ou fechar outros logins do `powerbi@`. |
| Screenshot **em branco** nos passos iniciais | SPA abriu vazio ao reusar a sessão | Já tratado: recarrega até 3×. Se persistir, rodar de novo. |
| Timeout no hover do ícone Finanças (`a.tile__inner[data-id="FIN"]`) | **Layout novo (06/11):** o hover da sidebar não abre mais o flyout | Já tratado: navegação virou **clique JS direto** no `li[data-slug="listar-todas-contas-receber"]`. Não voltar pro hover. |
| Para no passo 2/3: "item não apareceu no DOM" | **Splash de boot** "Ajustando a performance do seu aplicativo privado" ao **reusar a sessão** — o menu oculto monta tarde | Já tratado: espera o item `attached` com paciência + reload (3 rondas). Se persistir, rodar de novo. |
| Formato XLSX não aparece / diálogo não abre | `_fechar_popups` **agressivo** (✕/Fechar) fechando o próprio modal/diálogo de formato — foi o bug de 06/11 | Já tratado: `_fechar_popups` no export é **só-notificação**; o card "Omie Cash" só é fechado por `_fechar_popups_navegacao` **antes** do relatório. Export em si (`a[data-option=export]` → `.oReportOptions`) não mudou. |
| Dashboard com categoria="N/D" | Réplica do banco indisponível — quase sempre **máquina fora da VPN** (RDS tem IP privado `10.0.2.163`, só roteável na VPC) | Conectar a **VPN corporativa** e rodar só o `gerar_dashboard.py` (reusa o xlsx). Confirmar o `.env.db`. |
| Dashboard com "Sem vendedor" | Carteiras ausentes | Baixar `carteiras-cars2you-*.xlsx` para **Downloads**. |

### Remapear seletores (se o Omie mudar a tela)
Abrir o Omie no navegador, pedir pra **pessoa logar** e instalar o gravador de cliques
(`gravar_cliques.py`, reusa `.perfil`) via `javascript_tool`. A pessoa refaz o caminho; preferir
`data-slug`/`data-id` a texto. Ver `docs/historico-seletores-2026-10-21.md`.

## Status
- ✅ Raspagem "Exibir todas" validada (revalidada em 2026-12-07: 8.993 lin × 36 cols, ~3 min).
- ✅ Dashboard de 3 abas + analítico de recebidos + filtros por coluna, publicado no SharePoint.
- Pendências conhecidas: planilha de carteiras desatualizada (21/10) → ~12 títulos sem consultor;
  tratar listas de placas sem cadastro/categoria com a área; senha do `powerbi@` a trocar.
