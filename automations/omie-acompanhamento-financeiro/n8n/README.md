# Acompanhamento Financeiro no n8n

**No ar desde 24/12/2026** (ok do Thomas): workflow [`XnmifTKgSSgCplLf`](https://cars2you.app.n8n.cloud/workflow/XnmifTKgSSgCplLf),
projeto Cars2You, versão `d3ad697a`. A execução manual 76820 levou 3 min 14 s e publicou às 17:40; o arquivo publicado
é igual ao painel do PC nas três abas. Execuções com sucesso não são guardadas (têm dado financeiro). Sem alerta de falha:
o sinal é a data "gerado em" da página.

Todo dia às 7h (a carteira comercial sai às 6h): lê o Omie pela API, uma chamada por vez → placas no banco →
`carteira-comercial.json` e `modelo-painel.html` do SharePoint → grava por cima de
`Acompanhamento financeiro/Acompanhamento Financeiro.html`. Qualquer falha para antes de publicar e o painel anterior fica.

- `planejar.js`, `chamada.js`, `guardar-pagina.js`, `preparar-dados.js`, `montar-painel.js`: os nós Code.
- `build_wf.js` gera `acompanhamento-financeiro.wf.ts` (14 nós; esqueleto validado pelo n8n em 24/12).
- `gera_modelo.py` tira o visual do `gerar_dashboard.py` para `modelo-painel.html`, que mora em
  `Acompanhamento financeiro/_dados/`. Mudou o visual: gerar e subir de novo. Mudou **regra**: mudar no Python e nos nós.
- Chave do Omie: credencial `Omie Cars2you` do n8n (Custom Auth, do Caio). Nunca no código.

Depois de mexer: `confere_n8n.py` compara os nós do n8n com os arquivos daqui.

Provas: `node prova-local.js` (ao vivo, só leitura, ~90 s; `--guardado` repete sem chamar o Omie), depois
`compara_painel.py` contra o painel do PC; `node prova-falhas.js` (10 casos).
Em 24/12: 100 chamadas, 11,2 MB, painel igual ao do PC nas três abas; faltam só 7 campos que a página não usa.
