# Páginas do BI0001 C6 Bank (Power BI) — gerador

`gera_paginas_pbi.py` escreve, à mão, em JSON (PBIR), as 4 páginas novas do relatório **BI0001 - GERENCIAL C6 Bank**
(Visão Geral, Raio-X de Compradores, Raio-X Individual, Evolução e Campanhas), no padrão das páginas antigas
(1920×1080, menu lateral de imagem + botões de navegação, cartões `#FCFBFC` raio 13). Também refaz a Capa, amplia as
imagens do menu para 9 itens (com o destaque da página atual) e coloca os botões novos nas 4 páginas antigas.

    python gera_paginas_pbi.py <pbix-original.pbix> <saida.pbix> [<pbix-com-o-modelo.pbix>]

- 1º argumento: o `.pbix` **original** (só as 4 páginas antigas). É dele que sai o `Report/`.
- 3º argumento (opcional): um `.pbix` salvo pelo Desktop com o modelo atual; só o `DataModel` dele entra no arquivo.
- Precisa de Pillow. **Sem `python -I`** (esconde o pacote do usuário).
- Remove o `SecurityBindings` do pacote: sem isso o Desktop recusa ("arquivo corrompido"). Ele recria ao salvar.
- Texto de botão de ação só aparece quando gravado com `"selector": {"id": "default"}`.
- O modelo (tabelas `CAMPANHAS`, `CAMPANHA_DIAS`, `USUARIOS_UF`, `ACESSOS_DIA`, colunas de Calendario, medidas) é
  feito no Desktop pelo MCP `powerbi-modeling-mcp`; o gerador só aponta para os nomes. Decisões em
  `memory/decisions/2026-12-11-medidas-bi0001-so-c6.md`.
