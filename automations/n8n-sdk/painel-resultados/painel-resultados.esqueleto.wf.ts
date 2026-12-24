import { workflow, node, trigger, ifElse, expr, newCredential } from '@n8n/workflow-sdk';

/* Painel de Resultados (22/12): a rodada de hora em hora guarda os dados do banco num JSON no SharePoint; a página é
   servida pelo n8n com login por conta (Data Table Acesso Paineis), o pagamento manual e o cancelamento em duas Data
   Tables, com histórico, e a troca de senha. Gerado por painel-resultados/monta_wf.js. Não editar à mão. */

const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'De hora em hora, 9h às 18h',
    position: [0, 0],
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 9-18 * * *' }] } }
  }
});

const rodar = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Rodar', position: [0, 224] } });

const consultas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Montar Consultas",
    position: [224,0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const mcp = node({
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {
    name: 'MCP Consultas',
    position: [448, 0],
    parameters: {
      serverTransport: 'sse',
      endpointUrl: 'https://mcp-cars2you-readonly.cars2you.com.br/sse',
      authentication: 'bearerAuth',
      tool: { __rl: true, mode: 'id', value: 'run_query', cachedResultName: 'run_query' },
      inputMode: 'json',
      jsonInput: expr("{{ JSON.stringify({ sql: $json.sql, database: $json.database }) }}"),
      options: { timeout: 60000 }
    },
    credentials: { httpBearerAuth: newCredential('MCP Cars2You Readonly - BD SQL', 'Cc8CxzVDwvA3EysZ') }
  }
});

const carteira = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: "Ler Carteira",
    position: [672,0],
    executeOnce: true,
    parameters: {
      method: "GET",
      url: "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Radar%20de%20Estoque/_dados/carteira-comercial.json:/content",
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const cruzar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Cruzar Resultados",
    position: [896,0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const guardar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Guardar Dados",
    position: [1120,0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const subirDados = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: "Subir Dados",
    position: [1344,0],
    parameters: {
      method: "PUT",
      url: expr("{{ \"https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/\" + $json.caminho + \":/content\" }}"),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      sendBody: true,
      contentType: 'binaryData',
      inputDataFieldName: 'data',
      options: { timeout: 180000 }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const whLogin = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Login",
    position: [0,336],
    parameters: { httpMethod: "GET", path: "paineis/resultados", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const telaDeLogin = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Tela de Login",
    position: [224,336],
    parameters: { respondWith: 'text', responseBody: "<!doctype html>\n<html lang=\"pt-BR\" data-tema=\"escuro\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"robots\" content=\"noindex\">\n<title>Painel de Resultados · Entrar</title>\n<style>:root{\n--marca-azul:       #1523A0;\n--marca-azul-claro: #487DEA;\n--marca-cinza:      #E4E6E6;\n--marca-vinho:      #6F4047;\n--marca-vermelho:   #7F1112;\n--d-verde:          #0E7C55;\n--d-verde-vivo:     #35C08A;\n--d-vermelho-vivo:  #EF5B60;\n--r-g: 22px;\n--r-m: 14px;\n--r-p: 11px;\n--gap: 16px;\n--topo-h: 68px;\n--fonte: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto,\n\"Helvetica Neue\", Arial, \"Noto Sans\", sans-serif;\n}\n:root,\n[data-tema=\"claro\"]{\ncolor-scheme: light;\n--fundo:          #D8E1E9;\n--fundo-veu:      radial-gradient(420px 300px at 0% -14%,\nrgba(255,255,255,.72), transparent 70%),\nradial-gradient(1200px 900px at 100% 100%,\nrgba(128,155,178,.50), transparent 66%);\n--superficie:     #FAFCFD;\n--superficie-2:   #EDF1F5;\n--borda:          #E3E9EE;\n--borda-forte:    #C9D4DD;\n--texto:          #3A4552;\n--texto-2:        #55626F;\n--texto-3:        #6F7D89;\n--acento:         #3A4552;\n--acento-cheio:   var(--marca-azul-claro);\n--acento-veu:     rgba(58,69,82,.07);\n--positivo:       #0C6E4B;\n--negativo:       var(--marca-vermelho);\n--atencao:        var(--marca-vinho);\n--grade:          rgba(23,33,43,.06);\n--sombra:         0 1px 1px  rgba(23,33,43,.03),\n0 6px 16px rgba(23,33,43,.05),\n0 18px 44px rgba(23,33,43,.07),\ninset 0 1px 0 rgba(255,255,255,.85);\n--cartao-borda:   1px solid rgba(255,255,255,.72);\n--cartao-fundo:   linear-gradient(155deg, rgba(255,255,255,.82) 0%,\nrgba(255,255,255,.95) 58%);\n--cartao-blur:    blur(18px) saturate(115%);\n--brilho:         radial-gradient(420px 260px at 0% 0%,\nrgba(86,112,138,.13), transparent 72%);\n}\n[data-tema=\"escuro\"]{\ncolor-scheme: dark;\n--fundo:          #0B0D12;\n--fundo-veu:      radial-gradient(900px 500px at 8% -8%,\nrgba(72,125,234,.20), transparent 62%),\nradial-gradient(800px 500px at 96% 4%,\nrgba(111,64,71,.16), transparent 60%);\n--superficie:     #12151D;\n--superficie-2:   #171B25;\n--borda:          rgba(255,255,255,.09);\n--borda-forte:    rgba(255,255,255,.16);\n--texto:          #EDEFF5;\n--texto-2:        #A4ABBF;\n--texto-3:        #6E7589;\n--acento:         var(--marca-azul-claro);\n--acento-cheio:   var(--marca-azul-claro);\n--acento-veu:     rgba(72,125,234,.18);\n--positivo:       var(--d-verde-vivo);\n--negativo:       var(--d-vermelho-vivo);\n--atencao:        #C98A92;\n--grade:          rgba(255,255,255,.07);\n--sombra:         0 1px 1px rgba(0,0,0,.4), 0 16px 40px rgba(0,0,0,.45);\n--cartao-borda:   1px solid rgba(255,255,255,.08);\n--cartao-fundo:   linear-gradient(158deg, rgba(255,255,255,.075),\nrgba(255,255,255,.025));\n--cartao-blur:    blur(16px) saturate(140%);\n--brilho:         radial-gradient(420px 180px at 0% 0%,\nrgba(72,125,234,.16), transparent 70%);\n}\n*,*::before,*::after{ box-sizing:border-box }\nhtml{ -webkit-text-size-adjust:100% }\nbody{\nmargin:0;\nfont-family:var(--fonte);\nfont-size:14px;\nline-height:1.45;\ncolor:var(--texto);\nbackground-color:var(--fundo);\nbackground-image:var(--fundo-veu);\nbackground-attachment:fixed;\nbackground-repeat:no-repeat;\n-webkit-font-smoothing:antialiased;\n}\nh1,h2,h3{ margin:0; font-weight:650; letter-spacing:-.01em }\np{ margin:0 }\n.num{ font-variant-numeric:tabular-nums; font-feature-settings:\"tnum\" 1 }\n.topo{\nposition:sticky; top:0; z-index:30;\nbackground:transparent;\nbackdrop-filter:var(--cartao-blur);\n-webkit-backdrop-filter:var(--cartao-blur);\n}\n.topo-in{\nmax-width:1680px; margin:0 auto;\nmin-height:var(--topo-h);\npadding:10px 20px;\ndisplay:grid; grid-template-columns:1fr auto 1fr;\nalign-items:center; gap:16px;\n}\n.marca{ justify-self:start; min-width:0; display:block; line-height:0 }\n.logo{ height:26px; width:auto; display:block; flex:none }\n.logo-curta{ display:none }\n.topo-tit{ text-align:center; min-width:0 }\n.topo-tit h1{ font-size:22px; letter-spacing:-.01em }\n.topo-tit .sub{ font-size:12.5px; color:var(--texto-2); margin-top:1px }\n.topo-acoes{ display:flex; align-items:center; justify-content:flex-end;\ngap:8px; flex-wrap:wrap; justify-self:end }\n:root:not([data-tema=\"escuro\"]) .ctrl{\nbackground:rgba(255,255,255,.55);\nborder-color:rgba(255,255,255,.7);\nbox-shadow:inset 0 1px 2px rgba(23,33,43,.06),\n0 1px 0 rgba(255,255,255,.9);\n}\n:root:not([data-tema=\"escuro\"]) .chip{\nbackground:var(--acento);\ncolor:#FFFFFF;\n}\n:root:not([data-tema=\"escuro\"]) .g4 .cartao{\nbox-shadow:0 1px 1px rgba(23,33,43,.03),\n0 4px 12px rgba(23,33,43,.05),\ninset 0 1px 0 rgba(255,255,255,.85);\n}\n.ctrl{\nfont:inherit; font-size:13px; color:var(--texto);\nbackground:var(--superficie-2);\nborder:1px solid var(--borda);\nborder-radius:var(--r-p);\npadding:7px 11px;\ncursor:pointer;\ntransition:border-color .15s, background .15s;\n}\n.ctrl:hover{ border-color:var(--borda-forte) }\n.ctrl:focus-visible{ outline:2px solid var(--acento); outline-offset:1px }\nselect.ctrl{ padding-right:26px }\n.ctrl.so-icone{ padding:7px; display:inline-flex; align-items:center }\n.ctrl.so-icone svg{ width:16px; height:16px; display:block; stroke:currentColor;\nfill:none; stroke-width:1.9; stroke-linecap:round;\nstroke-linejoin:round }\n.area{\nmax-width:1680px; margin:0 auto;\npadding:var(--gap) 20px 48px;\ndisplay:flex; flex-direction:column; gap:var(--gap);\n}\n.g4{ display:grid; gap:var(--gap); grid-template-columns:repeat(4,1fr) }\n.g2{ display:grid; gap:var(--gap); grid-template-columns:2fr 1fr }\n@media (max-width:1100px){\n.g4{ grid-template-columns:repeat(2,1fr) }\n.g2{ grid-template-columns:1fr }\n}\n@media (max-width:620px){\n.g4{ grid-template-columns:1fr }\n.area{ padding:12px 12px 40px }\n.topo-in{ padding:10px 12px; grid-template-columns:auto 1fr auto; gap:8px }\n.logo-extensa{ display:none }\n.logo-curta{ display:block; height:22px }\n.topo-tit h1{ font-size:16px }\n}\n.cartao{\nposition:relative;\nbackground:var(--cartao-fundo);\nborder:var(--cartao-borda);\nborder-radius:var(--r-g);\nbox-shadow:var(--sombra);\nbackdrop-filter:var(--cartao-blur);\n-webkit-backdrop-filter:var(--cartao-blur);\npadding:18px;\noverflow:hidden;\n}\n.cartao::before{\ncontent:\"\"; position:absolute; inset:0;\nbackground:var(--brilho);\npointer-events:none;\n}\n.cartao > *{ position:relative }\n.cartao-topo{\ndisplay:flex; align-items:center; gap:10px;\nmargin-bottom:14px;\n}\n.cartao-topo h2{ font-size:14.5px; font-weight:650 }\n.cartao-topo .dir{ margin-left:auto; display:flex; gap:6px; align-items:center }\n.chip{\nflex:none; width:34px; height:34px; border-radius:50%;\ndisplay:grid; place-items:center;\nbackground:var(--acento-veu);\ncolor:var(--acento);\n}\n.chip svg{ width:17px; height:17px; stroke:currentColor; fill:none;\nstroke-width:1.9; stroke-linecap:round; stroke-linejoin:round }\n.g4 .cartao{ padding:13px 14px }\n.g4 .cartao-topo{ margin-bottom:6px; gap:8px }\n.g4 .chip{ width:26px; height:26px }\n.g4 .chip svg{ width:14px; height:14px }\n.kpi-rot{ font-size:12.5px; color:var(--texto-2); font-weight:500 }\n.kpi-val{\nfont-size:23px; line-height:1.15; font-weight:700; letter-spacing:-.015em;\nmargin:4px 0 2px;\n}\n.kpi-delta{ font-size:11.5px; font-weight:600; display:inline-flex; gap:4px;\nalign-items:center }\n.sobe{ color:var(--positivo) } .desce{ color:var(--negativo) }\n.neutro{ color:var(--texto-3) }\n.kpi-pe{\ndisplay:flex; gap:16px;\nmargin-top:9px; padding-top:8px;\nborder-top:1px solid var(--borda);\n}\n.kpi-pe div{ min-width:0 }\n.kpi-pe dt{ font-size:11px; color:var(--texto-3); white-space:nowrap;\noverflow:hidden; text-overflow:ellipsis }\n.kpi-pe dd{ margin:1px 0 0; font-size:13.5px; font-weight:650 }\n.graf{ width:100%; height:auto; display:block; overflow:visible }\n.graf .eixo{ font-size:10.5px; fill:var(--texto-3) }\n.graf .linha-grade{ stroke:var(--grade); stroke-width:1 }\n.graf .serie{ fill:none; stroke:var(--acento-cheio); stroke-width:2.25;\nstroke-linecap:round; stroke-linejoin:round }\n.graf .area-serie{ fill:url(#veu-serie); stroke:none }\n.graf .ponto{ fill:var(--acento-cheio) }\n.graf .rotulo{ font-size:11px; font-weight:650; fill:var(--texto);\nfont-variant-numeric:tabular-nums }\n.rank{ list-style:none; margin:0; padding:0; display:flex;\nflex-direction:column; gap:11px }\n.rank li{ display:grid; grid-template-columns:22px 1fr auto; gap:10px;\nalign-items:center }\n.rank .pos{ font-size:12px; color:var(--texto-3); text-align:right }\n.rank .nome{ display:block; font-size:13px; overflow:hidden;\ntext-overflow:ellipsis; white-space:nowrap }\n.rank .barra{ display:block; height:5px; border-radius:3px;\nbackground:var(--acento-veu); margin-top:5px; overflow:hidden }\n.rank .barra i{ display:block; height:100%; border-radius:3px;\nbackground:var(--acento-cheio) }\n.rank .val{ font-size:13px; font-weight:650 }\n.rolo{ overflow-x:auto; margin:0 -18px -18px; padding:0 18px 18px }\ntable{ width:100%; border-collapse:collapse; font-size:13px }\nthead th{\nposition:sticky; top:0;\nbackground:var(--superficie-2);\ncolor:var(--texto-2); font-weight:600; font-size:12px;\ntext-align:center; white-space:nowrap;\npadding:9px 10px;\nborder-bottom:1px solid var(--borda);\n}\ntbody td{ padding:9px 10px; text-align:center;\nborder-bottom:1px solid var(--borda) }\ntbody td:first-child, thead th:first-child{ text-align:left }\ntbody tr:last-child td{ border-bottom:none }\ntbody tr:hover td{ background:var(--acento-veu) }\n.tag{\ndisplay:inline-block; font-size:11.5px; font-weight:600;\npadding:2px 8px; border-radius:999px;\nbackground:var(--acento-veu); color:var(--acento);\n}\n.tag.ok{ background:color-mix(in srgb, var(--positivo) 16%, transparent);\ncolor:var(--positivo) }\n.tag.ruim{ background:color-mix(in srgb, var(--negativo) 16%, transparent);\ncolor:var(--negativo) }\n.tag.atencao{ background:color-mix(in srgb, var(--atencao) 18%, transparent);\ncolor:var(--atencao) }\n.rodape{ color:var(--texto-3); font-size:12px; padding:4px 2px 0 }\n.rodape a{ color:var(--acento) }\n.gloss{ padding:0 }\n.gloss > summary{\ncursor:pointer; padding:18px; margin:0;\nlist-style:none;\nborder-radius:var(--r-g);\n}\n.gloss > summary::-webkit-details-marker{ display:none }\n.gloss > summary:focus-visible{ outline:2px solid var(--acento); outline-offset:-2px }\n.gloss .seta{ color:var(--texto-3); font-size:11px; transition:transform .15s }\n.gloss[open] > summary{ border-radius:var(--r-g) var(--r-g) 0 0 }\n.gloss[open] .seta{ transform:rotate(180deg) }\n.gloss dl{\nmargin:0; padding:0 18px 18px;\ndisplay:grid; grid-template-columns:auto 1fr; gap:9px 18px;\nfont-size:12.5px;\n}\n.gloss dt{ font-weight:650; white-space:nowrap }\n.gloss dd{ margin:0; color:var(--texto-2) }\n@media (max-width:620px){\n.gloss dl{ grid-template-columns:1fr; gap:2px 0 }\n.gloss dt{ white-space:normal; margin-top:8px }\n.gloss dt:first-child{ margin-top:0 }\n}\n@media print{\nbody{ background:#fff; color:#000 }\n.topo{ position:static }\n.topo-acoes{ display:none }\n.cartao{ box-shadow:none; border:1px solid #ccc; backdrop-filter:none;\nbreak-inside:avoid }\n.cartao::before{ display:none }\n}\n@media (prefers-reduced-motion:reduce){\n*{ transition:none !important; animation:none !important }\n}\n.entrada{min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box}\n.entrada form{width:100%;max-width:360px;box-sizing:border-box;padding:28px;display:flex;flex-direction:column;gap:14px}\n.entrada .logo{height:26px;width:auto;align-self:flex-start}\n.entrada h1{font-size:18px;margin:6px 0 0}\n.entrada label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;color:var(--texto-2)}\n.entrada .ctrl{width:100%;box-sizing:border-box;font-size:14px;padding:9px 10px}\n.entrada button{font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;padding:10px 14px;border-radius:8px;\nborder:1px solid var(--acento-cheio);background:var(--acento-cheio);color:#fff}\n.entrada button:focus-visible{outline:2px solid var(--acento);outline-offset:2px}\n.entrada button:disabled{opacity:.6;cursor:default}\n.entrada .msg{margin:0;min-height:18px;font-size:12.5px;line-height:1.45;color:var(--negativo)}\n</style>\n</head>\n<body>\n<main class=\"entrada\"><form class=\"cartao\" id=\"login\" autocomplete=\"on\" novalidate><img class=\"logo\" src=\"data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgOTMzIDE2OCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiIHhtbDpzcGFjZT0icHJlc2VydmUiIG92ZXJmbG93PSJoaWRkZW4iPjxkZWZzPjxjbGlwUGF0aCBpZD0iY2xpcDAiPjxyZWN0IHg9IjIwIiB5PSIxNCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiLz48L2NsaXBQYXRoPjwvZGVmcz48ZyBjbGlwLXBhdGg9InVybCgjY2xpcDApIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMjAgLTE0KSI+PHBhdGggZD0iTTU0MC40MTggNjMuOTcwMyA1NDAuNDE4IDM4Ljk4NTEgNDY1LjQ2MyAzOC45ODUxIDQ2NS40NjMgMTQgNTQwLjQxOCAxNCA1NDAuNDE4IDM4Ljk4NTEgNTY1LjQwMyAzOC45ODUxIDU2NS40MDMgNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDNaTTQ2NS40NjMgMTM4LjkyNiA0NjUuNDYzIDg4Ljk1NTQgNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggMTEzLjk0MSA1NjUuNDAzIDExMy45NDEgNTY1LjQwMyAxMzguOTI2IDQ2NS40NjMgMTM4LjkyNlpNNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDMgNTQwLjQxOCA4OC45NTU0IDQ5MC40NDggODguOTU1NFoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMzE5Ljc0OSA0My4zODI1IDMxNC43NTIgNjQuMDcwMkMzMTAuMzU1IDYxLjc3MTYgMzAzLjk1OSA2MC41NzIzIDI5OC44NjIgNjAuNTcyMyAyODUuNTcgNjAuNTcyMyAyNzYuMDc1IDY5Ljk2NjcgMjc2LjA3NSA4Ni4yNTdMMjc2LjA3NSAxMzguOTI2IDI1NS4xODggMTM4LjkyNiAyNTUuMTg4IDQzLjE4MjYgMjc1Ljg3NSA0My4xODI2IDI3NS44NzUgNTMuOTc2MkMyODIuMTcyIDQ0Ljg4MTYgMjkxLjk2NiA0MC42ODQxIDMwMy42NTkgNDAuNjg0MSAzMTUuMzUyIDQwLjY4NDEgMzE0Ljk1MiA0MS40ODM2IDMxOS43NDkgNDMuMzgyNVoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNNDA0LjE5OSA2Ny4xNjg0QzM5OC40MDIgNjMuNTcwNSAzODYuNTEgNTguOTczMiAzNzQuNjE3IDU4Ljk3MzIgMzYyLjcyNCA1OC45NzMyIDM1Ni41MjcgNjMuNTcwNSAzNTYuNTI3IDcwLjM2NjUgMzU2LjUyNyA3Ny4xNjI0IDM2My41MjMgNzguOTYxMyAzNzIuMzE4IDgwLjI2MDZMMzgyLjIxMiA4MS43NTk3QzQwMy4xIDg0Ljc1NzkgNDE1LjQ5MiA5My42NTI2IDQxNS40OTIgMTEwLjA0MyA0MTUuNDkyIDEyNi40MzMgMzk5LjUwMiAxNDEuMzI0IDM3MS45MTggMTQxLjMyNCAzNDQuMzM1IDE0MS4zMjQgMzQ0LjgzNCAxMzkuNDI1IDMzMC44NDMgMTI5LjAzMkwzNDAuNTM3IDExMy4zNDFDMzQ3LjQzMyAxMTguNjM4IDM1Ni41MjcgMTIzLjEzNSAzNzIuMTE4IDEyMy4xMzUgMzg3LjcwOSAxMjMuMTM1IDM5My45MDUgMTE4LjYzOCAzOTMuOTA1IDExMS40NDIgMzkzLjkwNSAxMDQuMjQ2IDM4OC43MDggMTAyLjQ0NyAzNzcuMzE1IDEwMC44NDhMMzY3LjMyMSA5OS41NDkxQzM0Ni4xMzQgOTYuNjUwOCAzMzQuODQgODYuODU2NiAzMzQuODQgNzEuNDY1OCAzMzQuODQgNTYuMDc1IDM1MC4wMzEgNDAuNzg0MSAzNzQuNDE3IDQwLjc4NDEgMzk4LjgwMiA0MC43ODQxIDQwMy4zIDQ0LjQ4MTkgNDEzLjE5NCA1MC44NzgxTDQwNC4xOTkgNjcuMTY4NFoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNNjQ0LjY1NiAxODIgNjIxLjQ3IDE4MiA2NTUuNzQ5IDEyMS43MzYgNjEzLjI3NSA0NS42ODExIDYzNi43NjEgNDUuNjgxMSA2NjcuNTQyIDEwMC42NDggNjk3LjIyNSA0NS42ODExIDcyMC4yMTEgNDUuNjgxMSA2NDQuNjU2IDE4MloiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNOTUyLjc3MiAxMDAuODQ4Qzk1Mi43NzIgMTMxLjMzIDkzMC43ODYgMTQzLjkyMyA5MDguMzk5IDE0My45MjMgODg2LjAxMiAxNDMuOTIzIDg2NC4wMjUgMTMxLjMzIDg2NC4wMjUgMTAwLjg0OEw4NjQuMDI1IDQ1LjY4MTEgODg1LjAxMyA0NS42ODExIDg4NS4wMTMgOTguOTQ5NEM4ODUuMDEzIDExNy40MzggODk1LjMwNyAxMjQuMjM0IDkwOC4zOTkgMTI0LjIzNCA5MjEuNDkxIDEyNC4yMzQgOTMxLjc4NSAxMTcuNDM4IDkzMS43ODUgOTguOTQ5NEw5MzEuNzg1IDQ1LjY4MTEgOTUyLjc3MiA0NS42ODExIDk1Mi43NzIgMTAwLjg0OFoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMTA2LjM3NiA1NS45NzUgOTIuOTg0MiA3MC4yNjY1Qzg2LjI4ODIgNjMuOTcwMyA3OS4xOTI0IDYwLjM3MjQgNjkuOTk3OSA2MC4zNzI0IDUzLjkwNzUgNjAuMzcyNCA0MS43MTQ4IDcyLjk2NDkgNDEuNzE0OCA5MS4wNTQxIDQxLjcxNDggMTA5LjE0MyA1My45MDc1IDEyMS43MzYgNjkuOTk3OSAxMjEuNzM2IDg2LjA4ODMgMTIxLjczNiA4Ny4zODc2IDExNy40MzggOTMuNDgzOSAxMTEuNzQyTDEwNi4zNzYgMTI2LjEzM0M5Ny42ODE0IDEzNi4yMjcgODQuODg5MSAxNDEuNDI0IDcwLjU5NzYgMTQxLjQyNCA0MC4xMTU3IDE0MS40MjQgMjAuMjI3NSAxMTkuNzM3IDIwLjIyNzUgOTEuMDU0MSAyMC4yMjc1IDYyLjM3MTIgNDAuMTE1NyA0MC42ODQxIDcwLjU5NzYgNDAuNjg0MSAxMDEuMDc5IDQwLjY4NDEgOTcuODgxMyA0NS44ODEgMTA2LjM3NiA1NS45NzVaIiBmaWxsPSIjRkZGRkZGIi8+PHBhdGggZD0iTTIyMS45MDggMTM4LjkyNiAyMDEuMDIgMTM4LjkyNiAyMDEuMDIgMTI3LjQzMkMxOTQuNDI0IDEzNS45MjcgMTg0LjUzIDE0MS40MjQgMTcwLjkzOCAxNDEuNDI0IDE0NC4xNTQgMTQxLjQyNCAxMjMuMDY2IDEyMC4zMzcgMTIzLjA2NiA5MS4wNTQxIDEyMy4wNjYgNjEuNzcxNiAxNDQuMTU0IDQwLjY4NDEgMTcwLjkzOCA0MC42ODQxIDE5Ny43MjIgNDAuNjg0MSAxOTQuNDI0IDQ2LjI4MDggMjAxLjAyIDU0Ljc3NTdMMjAxLjAyIDQzLjE4MjYgMjIxLjkwOCA0My4xODI2IDIyMS45MDggMTM4LjkyNlpNMTQ0LjU1NCA5MS4wNTQxQzE0NC41NTQgMTA3Ljg0NCAxNTUuNDQ3IDEyMS43MzYgMTczLjQzNiAxMjEuNzM2IDE5MS40MjYgMTIxLjczNiAyMDIuMzE5IDEwOC41NDQgMjAyLjMxOSA5MS4wNTQxIDIwMi4zMTkgNzMuNTY0NSAxOTAuNzI2IDYwLjM3MjQgMTczLjQzNiA2MC4zNzI0IDE1Ni4xNDcgNjAuMzcyNCAxNDQuNTU0IDc0LjI2NDEgMTQ0LjU1NCA5MS4wNTQxWiIgZmlsbD0iI0ZGRkZGRiIvPjxwYXRoIGQ9Ik04MzUuMTQzIDkzLjU1MjdDODM1LjE0MyAxMjIuMjM2IDgxMy4xNTYgMTQzLjkyMyA3ODMuNTczIDE0My45MjMgNzUzLjk5MSAxNDMuOTIzIDczMi4xMDQgMTIyLjIzNiA3MzIuMTA0IDkzLjU1MjcgNzMyLjEwNCA2NC44Njk3IDc1My45OTEgNDMuMTgyNiA3ODMuNTczIDQzLjE4MjYgODEzLjE1NiA0My4xODI2IDgzNS4xNDMgNjQuODY5NyA4MzUuMTQzIDkzLjU1MjdaTTc1My41OTEgOTMuNTUyN0M3NTMuNTkxIDExMS42NDIgNzY2LjQ4MyAxMjQuMjM0IDc4My41NzMgMTI0LjIzNCA4MDAuNjYzIDEyNC4yMzQgODEzLjY1NSAxMTEuNjQyIDgxMy42NTUgOTMuNTUyNyA4MTMuNjU1IDc1LjQ2MzQgODAwLjY2MyA2Mi44NzA5IDc4My41NzMgNjIuODcwOSA3NjYuNDgzIDYyLjg3MDkgNzUzLjU5MSA3NS40NjM0IDc1My41OTEgOTMuNTUyN1oiIGZpbGw9IiNGRkZGRkYiLz48L2c+PC9zdmc+\" alt=\"Cars2You\"><h1>Painel de Resultados</h1><label>Usuário<input class=\"ctrl\" id=\"l-usuario\" name=\"username\" type=\"text\" autocomplete=\"username\" autocapitalize=\"none\" spellcheck=\"false\" required></label><label>Senha<input class=\"ctrl\" id=\"l-senha\" name=\"password\" type=\"password\" autocomplete=\"current-password\" maxlength=\"64\" required></label><button id=\"l-entrar\" type=\"submit\">Entrar</button><p class=\"msg\" id=\"l-msg\" role=\"alert\"></p></form></main>\n<script>(function LOGIN(ABRIR) {\n  var f = document.getElementById('login');\n  var u = document.getElementById('l-usuario');\n  var s = document.getElementById('l-senha');\n  var b = document.getElementById('l-entrar');\n  var m = document.getElementById('l-msg');\n  function erro(t) { m.textContent = t; b.disabled = false; b.textContent = 'Entrar'; }\n  window.__AUTH__ = null;\n  /* voltar pelo histórico não pode trazer a tela com a senha digitada */\n  window.addEventListener('pageshow', function () { s.value = ''; });\n  f.addEventListener('submit', function (e) {\n    e.preventDefault();\n    var usuario = u.value.trim();\n    if (!usuario || !s.value) { erro('Preencha o usuário e a senha.'); return; }\n    var auth = 'Basic ' + btoa(unescape(encodeURIComponent(usuario + ':' + s.value)));\n    b.disabled = true; b.textContent = 'Entrando…'; m.textContent = '';\n    fetch(ABRIR, { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { Authorization: auth } })\n      .then(function (r) { return r.text().then(function (t) { return { st: r.status, t: t }; }); })\n      .then(function (x) {\n        if (x.st === 200 && /^\\s*<!doctype html/i.test(x.t)) {\n          window.__AUTH__ = auth;\n          document.open(); document.write(x.t); document.close();\n          return;\n        }\n        var j = null; try { j = JSON.parse(x.t); } catch (z) { j = null; }\n        s.value = ''; s.focus();\n        erro(x.st === 401 ? 'Usuário ou senha incorretos.' : x.st === 403 ? 'A sua conta não tem acesso a esta página.' :\n          (j && j.mensagem) || ('O n8n não abriu a página (erro ' + x.st + '). Tente de novo.'));\n      })\n      .catch(function () { erro('Sem conexão com o n8n. Tente de novo.'); });\n  });\n  u.focus();\n})(\"./resultados-abrir\");</script>\n</body>\n</html>\n", options: { responseCode: 200, responseHeaders: { entries: [{ name: "Content-Type", value: "text/html; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }, { name: "X-Frame-Options", value: "DENY" }] }, enableStreaming: false } }
  }
});

const whPag = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Página",
    position: [0,560],
    parameters: { httpMethod: "POST", path: "paineis/resultados-abrir", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const usuPag = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Usuarios (Página)",
    position: [224,560],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const confPag = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Conferir Acesso (Página)",
    position: [448,560],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const libPag = ifElse({
  version: 2.2,
  config: {
    name: "Liberado? (Página)",
    position: [672,560],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.liberado }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const lerGuardados = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: "Ler Dados Guardados",
    position: [896,464],
    executeOnce: true,
    parameters: {
      method: "GET",
      url: "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Painel%20de%20Resultados/_dados/painel-resultados-dados.json:/content",
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const statusPag = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Status Manual",
    position: [1120,464],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "phFALmnseIBwQxXg", cachedResultName: "Resultados Status Manual" }, returnAll: true }
  }
});

const cancelPag = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Cancelamentos",
    position: [1232,272],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "zLJ22GJJwEQ44Yb1", cachedResultName: "Resultados Cancelamentos" }, returnAll: true }
  }
});

const tema = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Peças do Tema",
    position: [1344,464],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const navegador = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Peças do Navegador",
    position: [1568,464],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const painel = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Montar Painel",
    position: [1792,464],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const respPag = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Página",
    position: [2016,464],
    parameters: { respondWith: 'text', responseBody: "={{ $json.html }}", options: { responseCode: 200, responseHeaders: { entries: [{ name: "Content-Type", value: "text/html; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }, { name: "X-Frame-Options", value: "DENY" }] }, enableStreaming: false } }
  }
});

const negPag = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Negado (Página)",
    position: [896,656],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const whSalvar = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Salvar",
    position: [0,1000],
    parameters: { httpMethod: "POST", path: "paineis/resultados-salvar", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const usuSalvar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Usuarios (Salvar)",
    position: [224,1000],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const confSalvar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Conferir Acesso (Salvar)",
    position: [448,1000],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const libSalvar = ifElse({
  version: 2.2,
  config: {
    name: "Liberado? (Salvar)",
    position: [672,1000],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.liberado }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const linhaSalvar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Ler Linha (Salvar)',
    position: [896, 904],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "phFALmnseIBwQxXg", cachedResultName: "Resultados Status Manual" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr("{{ String((($('Webhook Salvar').first().json.body || {}).neg) || '-') }}") }] },
      returnAll: true
    }
  }
});

const validar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Validar Status",
    position: [1120,904],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const gravarSe = ifElse({
  version: 2.2,
  config: {
    name: "Gravar?",
    position: [1344,904],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.acao }}"), operator: { type: 'string', operation: 'equals' }, rightValue: "gravar" }],
        combinator: 'and'
      }
    }
  }
});

const soReg = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só o Registro",
    position: [1568,808],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const gravarStatus = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar Status',
    position: [1792, 808],
    parameters: {
      resource: 'row', operation: 'upsert', dataTableId: { __rl: true, mode: 'id', value: "phFALmnseIBwQxXg", cachedResultName: "Resultados Status Manual" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr("{{ $json.neg }}") }] },
      columns: {
        mappingMode: 'defineBelow',
        value: { neg: expr("{{ $json.neg }}"), placa: expr("{{ $json.placa }}"), comitente: expr("{{ $json.comitente }}"), pagamento: expr("{{ $json.pagamento }}"), motivo: expr("{{ $json.motivo }}"), obs: expr("{{ $json.obs }}"), quem: expr("{{ $json.quem }}"), usuario: expr("{{ $json.usuario }}"), alterado_em: expr("{{ $json.alterado_em }}") },
        matchingColumns: [],
        schema: [
          { id: "neg", displayName: "neg", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "placa", displayName: "placa", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "comitente", displayName: "comitente", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "pagamento", displayName: "pagamento", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "motivo", displayName: "motivo", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "obs", displayName: "obs", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "quem", displayName: "quem", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "usuario", displayName: "usuario", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "alterado_em", displayName: "alterado_em", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }
        ]
      }
    }
  }
});

const soHist = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só o Histórico",
    position: [2016,808],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const insHist = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir Histórico',
    position: [2240, 808],
    parameters: {
      resource: 'row', operation: 'insert', dataTableId: { __rl: true, mode: 'id', value: "7K3a7RalWfxA2vCP", cachedResultName: "Resultados Historico" },
      columns: {
        mappingMode: 'defineBelow',
        value: { neg: expr("{{ $json.neg }}"), placa: expr("{{ $json.placa }}"), comitente: expr("{{ $json.comitente }}"), acao: expr("{{ $json.acao }}"), pagamento_antes: expr("{{ $json.pagamento_antes }}"), pagamento: expr("{{ $json.pagamento }}"), motivo_antes: expr("{{ $json.motivo_antes }}"), motivo: expr("{{ $json.motivo }}"), obs: expr("{{ $json.obs }}"), quem: expr("{{ $json.quem }}"), usuario: expr("{{ $json.usuario }}"), em: expr("{{ $json.em }}") },
        matchingColumns: [],
        schema: [
          { id: "neg", displayName: "neg", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "placa", displayName: "placa", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "comitente", displayName: "comitente", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "acao", displayName: "acao", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "pagamento_antes", displayName: "pagamento_antes", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "pagamento", displayName: "pagamento", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "motivo_antes", displayName: "motivo_antes", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "motivo", displayName: "motivo", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "obs", displayName: "obs", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "quem", displayName: "quem", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "usuario", displayName: "usuario", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "em", displayName: "em", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }
        ]
      }
    }
  }
});

const respSalvo = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Salvo",
    position: [2464,808],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($('Validar Status').first().json.resposta) }}", options: { responseCode: 200, responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const respValidar = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Validação",
    position: [1568,1000],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($json.resposta) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const negSalvar = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Negado (Salvar)",
    position: [896,1096],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const whSenha = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Senha",
    position: [0,1440],
    parameters: { httpMethod: "POST", path: "paineis/resultados-senha", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const usuSenha = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Usuarios (Senha)",
    position: [224,1440],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const confSenha = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Conferir Acesso (Senha)",
    position: [448,1440],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const libSenha = ifElse({
  version: 2.2,
  config: {
    name: "Liberado? (Senha)",
    position: [672,1440],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.liberado }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const validarSenha = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Validar Senha",
    position: [896,1344],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const trocarSe = ifElse({
  version: 2.2,
  config: {
    name: "Trocar?",
    position: [1120,1344],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.acao }}"), operator: { type: 'string', operation: 'equals' }, rightValue: "gravar" }],
        combinator: 'and'
      }
    }
  }
});

const soHash = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só o Hash",
    position: [1344,1248],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const gravarSenha = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar Senha',
    position: [1568, 1248],
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'update', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'usuario', condition: 'eq', keyValue: expr("{{ $('Validar Senha').first().json.usuario }}") }] },
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }
    }
  }
});

const trocou = ifElse({
  version: 2.2,
  config: {
    name: "Trocou?",
    position: [1792,1248],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ !!$json.id }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const respSenha = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Senha",
    position: [2016,1152],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($('Validar Senha').first().json.resposta) }}", options: { responseCode: 200, responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const respSenhaErro = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Senha Não Gravada",
    position: [2016,1344],
    parameters: { respondWith: 'text', responseBody: "{\"ok\":false,\"mensagem\":\"A senha não foi gravada. Tente de novo; se repetir, avise o admin.\"}", options: { responseCode: 500, responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const respSenhaVal = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Validação (Senha)",
    position: [1344,1440],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($json.resposta) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const negSenha = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Negado (Senha)",
    position: [896,1536],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const whHist = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Histórico",
    position: [0,1880],
    parameters: { httpMethod: "POST", path: "paineis/resultados-historico", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const usuHist = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Usuarios (Histórico)",
    position: [224,1880],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const confHist = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Conferir Acesso (Histórico)",
    position: [448,1880],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const libHist = ifElse({
  version: 2.2,
  config: {
    name: "Liberado? (Histórico)",
    position: [672,1880],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.liberado }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const lerHist = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Ler Histórico',
    position: [896, 1784],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "7K3a7RalWfxA2vCP", cachedResultName: "Resultados Historico" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr("{{ String((($('Webhook Histórico').first().json.body || {}).neg) || '-') }}") }] },
      returnAll: true
    }
  }
});

const montHist = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Montar Histórico",
    position: [1120,1784],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const respHist = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Histórico",
    position: [1344,1784],
    parameters: { respondWith: 'text', responseBody: "={{ $json.corpo }}", options: { responseCode: 200, responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const negHist = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Negado (Histórico)",
    position: [896,1976],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const whCanc = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Cancelar",
    position: [0,2320],
    parameters: { httpMethod: "POST", path: "paineis/resultados-cancelar", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const usuCanc = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Usuarios (Cancelar)",
    position: [224,2320],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const confCanc = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Conferir Acesso (Cancelar)",
    position: [448,2320],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const libCanc = ifElse({
  version: 2.2,
  config: {
    name: "Liberado? (Cancelar)",
    position: [672,2320],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.liberado }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const linhaCanc = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Linha (Cancelar)",
    position: [896,2224],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "zLJ22GJJwEQ44Yb1", cachedResultName: "Resultados Cancelamentos" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr("{{ String((($('Webhook Cancelar').first().json.body || {}).neg) || '-') }}") }] },
      returnAll: true
    }
  }
});

const validarCanc = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Validar Cancelamento",
    position: [1120,2224],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const gravarCanc = ifElse({
  version: 2.2,
  config: {
    name: "Gravar Cancelamento?",
    position: [1344,2224],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.acao }}"), operator: { type: 'string', operation: 'equals' }, rightValue: "gravar" }],
        combinator: 'and'
      }
    }
  }
});

const temAnexo = ifElse({
  version: 2.2,
  config: {
    name: "Com Anexo?",
    position: [1568,2128],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.arquivos.length > 0 }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const separar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Separar Anexos",
    position: [1792,2032],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const subirAnexo = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: "Subir Anexo",
    position: [2016,2032],
    parameters: {
      method: "PUT",
      url: expr("{{ \"https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/\" + $json.caminho + \":/content\" }}"),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      sendBody: true,
      contentType: 'binaryData',
      inputDataFieldName: 'data',
      options: { timeout: 60000 }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const soCanc = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só o Cancelamento",
    position: [2240,2128],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const gravarLinhaCanc = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar Cancelamento',
    position: [2464, 2128],
    parameters: {
      resource: 'row', operation: 'upsert', dataTableId: { __rl: true, mode: 'id', value: "zLJ22GJJwEQ44Yb1", cachedResultName: "Resultados Cancelamentos" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr("{{ $json.neg }}") }] },
      columns: {
        mappingMode: 'defineBelow',
        value: { neg: expr("{{ $json.neg }}"), placa: expr("{{ $json.placa }}"), veiculo: expr("{{ $json.veiculo }}"), anuncio: expr("{{ $json.anuncio }}"), comitente: expr("{{ $json.comitente }}"), comprador: expr("{{ $json.comprador }}"), cnpj: expr("{{ $json.cnpj }}"), consultor: expr("{{ $json.consultor }}"), valor_venda: expr("{{ $json.valor_venda }}"), data_solicitacao: expr("{{ $json.data_solicitacao }}"), solicitante: expr("{{ $json.solicitante }}"), segmento: expr("{{ $json.segmento }}"), valor_taxa: expr("{{ $json.valor_taxa }}"), motivo: expr("{{ $json.motivo }}"), descricao: expr("{{ $json.descricao }}"), anexos: expr("{{ $json.anexos }}"), ativo: expr("{{ $json.ativo }}"), quem: expr("{{ $json.quem }}"), usuario: expr("{{ $json.usuario }}"), alterado_em: expr("{{ $json.alterado_em }}") },
        matchingColumns: [],
        schema: [
          { id: "neg", displayName: "neg", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "placa", displayName: "placa", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "veiculo", displayName: "veiculo", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "anuncio", displayName: "anuncio", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "comitente", displayName: "comitente", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "comprador", displayName: "comprador", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "cnpj", displayName: "cnpj", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "consultor", displayName: "consultor", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "valor_venda", displayName: "valor_venda", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "data_solicitacao", displayName: "data_solicitacao", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "solicitante", displayName: "solicitante", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "segmento", displayName: "segmento", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "valor_taxa", displayName: "valor_taxa", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "motivo", displayName: "motivo", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "descricao", displayName: "descricao", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "anexos", displayName: "anexos", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "ativo", displayName: "ativo", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "quem", displayName: "quem", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "usuario", displayName: "usuario", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "alterado_em", displayName: "alterado_em", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }
        ]
      }
    }
  }
});

const soHistCanc = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só o Histórico (Cancelar)",
    position: [2688,2128],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const insHistCanc = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir Histórico (Cancelar)',
    position: [2912, 2128],
    parameters: {
      resource: 'row', operation: 'insert', dataTableId: { __rl: true, mode: 'id', value: "7K3a7RalWfxA2vCP", cachedResultName: "Resultados Historico" },
      columns: {
        mappingMode: 'defineBelow',
        value: { neg: expr("{{ $json.neg }}"), placa: expr("{{ $json.placa }}"), comitente: expr("{{ $json.comitente }}"), acao: expr("{{ $json.acao }}"), pagamento_antes: expr("{{ $json.pagamento_antes }}"), pagamento: expr("{{ $json.pagamento }}"), motivo_antes: expr("{{ $json.motivo_antes }}"), motivo: expr("{{ $json.motivo }}"), obs: expr("{{ $json.obs }}"), quem: expr("{{ $json.quem }}"), usuario: expr("{{ $json.usuario }}"), em: expr("{{ $json.em }}") },
        matchingColumns: [],
        schema: [
          { id: "neg", displayName: "neg", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "placa", displayName: "placa", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "comitente", displayName: "comitente", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "acao", displayName: "acao", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "pagamento_antes", displayName: "pagamento_antes", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "pagamento", displayName: "pagamento", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "motivo_antes", displayName: "motivo_antes", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "motivo", displayName: "motivo", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "obs", displayName: "obs", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "quem", displayName: "quem", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "usuario", displayName: "usuario", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "em", displayName: "em", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }
        ]
      }
    }
  }
});

const respCanc = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Cancelado",
    position: [3136,2128],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($('Validar Cancelamento').first().json.resposta) }}", options: { responseCode: 200, responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const respCancVal = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Validação (Cancelar)",
    position: [1568,2320],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($json.resposta) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const negCanc = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Negado (Cancelar)",
    position: [896,2416],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const whAnexo = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Anexo",
    position: [0,2760],
    parameters: { httpMethod: "POST", path: "paineis/resultados-anexo", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const usuAnexo = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Usuarios (Anexo)",
    position: [224,2760],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const confAnexo = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Conferir Acesso (Anexo)",
    position: [448,2760],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const libAnexo = ifElse({
  version: 2.2,
  config: {
    name: "Liberado? (Anexo)",
    position: [672,2760],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.liberado }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const linhaAnexo = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Linha (Anexo)",
    position: [896,2664],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "zLJ22GJJwEQ44Yb1", cachedResultName: "Resultados Cancelamentos" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr("{{ String((($('Webhook Anexo').first().json.body || {}).neg) || '-') }}") }] },
      returnAll: true
    }
  }
});

const acharAnexo = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Achar Anexo",
    position: [1120,2664],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const achouAnexo = ifElse({
  version: 2.2,
  config: {
    name: "Achou o Anexo?",
    position: [1344,2664],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.achou }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const baixarAnexo = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: "Baixar Anexo",
    position: [1568,2568],
    executeOnce: true,
    parameters: {
      method: "GET",
      url: expr("{{ \"https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/\" + $json.caminho + \":/content\" }}"),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'file', outputPropertyName: 'data' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const respAnexo = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: 'Responder Anexo',
    position: [1792, 2568],
    parameters: { respondWith: 'binary', responseDataSource: 'set', inputFieldName: 'data', options: { responseCode: 200, responseHeaders: { entries: [
      { name: 'Content-Type', value: 'application/octet-stream' }, { name: 'Content-Disposition', value: 'attachment' },
      { name: 'X-Content-Type-Options', value: 'nosniff' }, { name: 'Cache-Control', value: 'no-store' }] } } }
  }
});

const semAnexo = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Anexo Não Encontrado",
    position: [1568,2760],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const negAnexo = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Negado (Anexo)",
    position: [896,2856],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

export default workflow('painel-resultados', 'Painel de Resultados')
  .add(agenda).to(consultas).to(mcp).to(carteira).to(cruzar).to(guardar).to(subirDados)
  .add(rodar).to(consultas)
  .add(whLogin).to(telaDeLogin)
  .add(whPag).to(usuPag).to(confPag).to(libPag
    .onTrue(lerGuardados.to(statusPag.to(cancelPag.to(tema.to(navegador.to(painel.to(respPag)))))))
    .onFalse(negPag))
  .add(whSalvar).to(usuSalvar).to(confSalvar).to(libSalvar
    .onTrue(linhaSalvar.to(validar.to(gravarSe
      .onTrue(soReg.to(gravarStatus.to(soHist.to(insHist.to(respSalvo)))))
      .onFalse(respValidar))))
    .onFalse(negSalvar))
  .add(whSenha).to(usuSenha).to(confSenha).to(libSenha
    .onTrue(validarSenha.to(trocarSe
      .onTrue(soHash.to(gravarSenha.to(trocou.onTrue(respSenha).onFalse(respSenhaErro))))
      .onFalse(respSenhaVal)))
    .onFalse(negSenha))
  .add(whHist).to(usuHist).to(confHist).to(libHist.onTrue(lerHist.to(montHist.to(respHist))).onFalse(negHist))
  .add(whCanc).to(usuCanc).to(confCanc).to(libCanc
    .onTrue(linhaCanc.to(validarCanc.to(gravarCanc
      .onTrue(temAnexo
        .onTrue(separar.to(subirAnexo.to(soCanc)))
        .onFalse(soCanc))
      .onFalse(respCancVal))))
    .onFalse(negCanc))
  .add(soCanc).to(gravarLinhaCanc).to(soHistCanc).to(insHistCanc).to(respCanc)
  .add(whAnexo).to(usuAnexo).to(confAnexo).to(libAnexo
    .onTrue(linhaAnexo.to(acharAnexo.to(achouAnexo.onTrue(baixarAnexo.to(respAnexo)).onFalse(semAnexo))))
    .onFalse(negAnexo));
