# Novo método de extração — "Listar todas as contas a receber"

> Mapeado em 2026-10-21 com o gravador de cliques (`gravar_cliques.py`, reusando `.perfil`).
> **Substitui** o método antigo (relatório "Contas a receber em aberto" + Flexmonster + botão "Executar"),
> que estava com a **fonte errada**. A fonte correta é **"Exibir todas"** (todas as contas a receber).

## Caminho (4 cliques)

| # | Ação | Elemento capturado | Seletor sugerido (Playwright) |
|---|---|---|---|
| 1 | Abrir **Finanças** | `a.tile__inner.tile__inner-redesign` (tile da home), texto "Finanças" | `#tiles-redesign a.tile__inner-redesign` com texto "Finanças" (fallback: ícone `a.ui-sidebar-list-link.FIN`) |
| 2 | **Exibir todas** | `li[data-slug="listar-todas-contas-receber"]`, texto "Exibir todas" | `li[data-slug="listar-todas-contas-receber"]` ✅ (seletor estável) |
| 3 | **Exportar** | `ul.dropdown-menu > li:nth-of-type(2) > a`, texto "Exportar" | `ul.dropdown-menu li a` com texto "Exportar" |
| 4 | **Planilha do Excel (XLSX)** | `div.oReportOptions.list-group a.list-group-item`, texto "Planilha do Excel (XLSX)" | `.oReportOptions a.list-group-item` com texto "Planilha do Excel (XLSX)" |

- URL base autenticada: `https://app.omie.com.br/gestao/cars2you-34c3o80f/` (o menu muda para `#FIN` após o passo 1).
- O relatório **"Exibir todas"** carrega **sem** botão "Executar".
- A exportação **não** é Flexmonster: é um menu `dropdown` → diálogo `oReportOptions` com os formatos.

## Pendências

- **O que abre o `ul.dropdown-menu` do passo 3** não foi capturado como clique (provável hover/toolbar) — confirmar ao automatizar.
- **Estrutura do novo Excel** ("todas") ainda não mapeada — precisa de uma amostra pra ajustar o `gerar_dashboard.py`
  (colunas, linha de totais, se há coluna de situação paga/aberta etc.). O layout provavelmente difere das 31 colunas do "em aberto".
- Tratar o **download** (expect_download → salvar em `downloads/`) ao portar para o `extrair_contas_receber.py`.
