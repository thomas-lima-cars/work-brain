# Dashboard C6 Auto x Campanhas

Pedido do Thomas em 2026-12-10: dashboard "semelhante à Análise de Base de Clientes C6" (mesmos gráficos, cards e
filtros, layout padrão C6), com 3 anos de histórico, funil de cadastro/audiência, campanhas em amarelo
(Fenauto e Pós Black Friday) e comparação evento rolando × sem evento. Whitelabel 43 só.

## Abas
Visão Geral da Base (tudo do relatório C6, 3 anos, meses de evento em amarelo) · Funil de Cadastro e Audiência ·
Evolução Diária e Mensal · Campanhas · Com evento × Sem evento · Raio-X de Compradores · Raio-X Individual
(filtros Ano/Mês, busca, ordenação, combo de comprador: iguais ao relatório C6).

## Como rodar (VPN ligada; sem `python -I`, que esconde o mysql-connector)
    python extrai.py --descobre    # eventos do WL 43 (Fenauto, Black Friday, exclusivos) para acertar as datas
    python extrai.py               # dados-brutos.json
    node monta-dashboard.js        # dashboard-c6-eventos.html

## Datas dos eventos: `eventos-especiais.json`
Editável. Dias entre `ini` e `fim` (inclusive) ficam amarelos e valem na comparação. `ids` = events.id do banco.
**Provisório (nota "confirmar"):** Fenauto 2024 (palpite), Fenauto 2026 (09 a 13/11, janela da Rotina Fenauto) e os
inícios dos três eventos Pós Black Friday (24575, 24592, 24594; só os fins estão documentados). Fenauto 2025 vem de
`context/banco-de-dados/projetos/mega-evento-fenauto/indicadores.md`.

## Arquivos
`dashboard.template.html` (editável) segue o sistema de design do work-brain (`design/`): `tokens/tema.css` + `tema-c6.css`
entram na geração, logo do C6 Auto embutida, gráficos em SVG feitos à mão (sem Chart.js, zero rede), abre no tema escuro
com amarelo só para campanha, glossário fechado no fim. `corpo.html` é a versão antiga e pode ser apagada. `_ficticio.js` gera dado INVENTADO só para ver o layout (`_previa-ficticia.html`): nunca publicar.
Os `dados-*.json` e o HTML final têm dado real de cliente e ficam fora do git.

## Estado (2026-12-10)
Rodou com dado real (VPN): 3.673 clientes, 3 anos, 391 eventos do canal. Conferido: compras de nov/2026 (179, R$ 8.050.200)
iguais a uma consulta independente; evento 22231 igual ao documentado em `mega-evento-fenauto/indicadores.md`.
Datas dos eventos acertadas pelo banco (Fenauto 2024 foi 03 a 05/12/2024, não novembro).
Limites: "Lojas" da Fenauto 2024 vem 0 (access_logs sem event_id nesse evento antigo); a Fenauto 2025 só conta o
evento C6 22231 (os eventos IGA da semana não são do canal). Dashboard não enviado a ninguém.


## Filtros globais (2026-12-10)

Barra no topo, valendo em **todas as abas**: Período (preset ou De/Até), Evento (todos os dias, só com evento, só sem evento, grupo ou evento) e Categoria (Todas, Leves, Pesados, Outras).
- Categoria usa `vehicles.category_id` → `categories` (regra em `context/banco-de-dados/plataforma/dominios.md`): Pesados = grupo 2 ou categoria 23; Leves = grupo 10 (motos inclusive); o resto é "Outras". Vale para ofertas, compras, volume, anúncios e eventos; cadastro e acesso não têm categoria.
- Com filtro, logins/ofertantes/compradores da Visão Geral contam quem agiu nos dias escolhidos (tabelas usuário×dia `lgd`/`ofd`/`cpd`); rankings e UF usam o mês inteiro.
- `extrai.py` agora grava também `lgm/ofm/cpm`, `*_dc`, `uo_cat/uc_cat`, `ads_mc`, `uf_cadm/uf_cmc`, `eventos_cat`, `pessoas` e o `rx` por categoria. `_ficticio.js` ainda não gera esses campos: a prévia fictícia está desatualizada.
