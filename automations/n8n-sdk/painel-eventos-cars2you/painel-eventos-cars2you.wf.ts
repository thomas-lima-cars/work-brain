import { workflow, node, trigger, newCredential, expr } from '@n8n/workflow-sdk';

const rodar = trigger({
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: { name: 'Rodar', position: [0, 0] }
});

/* a agenda (Thomas, 06/11: "de hora em hora das 9h as 18h"): todo dia, no
   minuto 0, das 9h as 18h -- 10 runs. O fuso do workflow e America/Sao_Paulo
   (setWorkflowSettings, no n8n). O Rodar fica para rodada avulsa */
const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'De hora em hora, 9h às 18h',
    position: [0, -208],
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 9-18 * * *' }] } }
  }
});

/* o Montar Painel dividido (ver build_wf.py): as pecas grandes vem antes */
const pecasTema = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Peças do Tema',
    position: [224, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const CSS_TEMA = [
':root{--marca-azul:#1523A0;--marca-azul-claro:#487DEA;--marca-cinza:#E4E6E6;',
'--marca-vinho:#6F4047;--marca-vermelho:#7F1112;--d-verde:#0E7C55;--d-verde-vivo:#35C08A;',
'--d-vermelho-vivo:#EF5B60;--r-g:22px;--r-m:14px;--r-p:11px;--gap:16px;--topo-h:68px;',
'--fonte:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif}',
':root,[data-tema="claro"]{color-scheme:light;--fundo:#D8E1E9;',
'--fundo-veu:radial-gradient(420px 300px at 0% -14%,rgba(255,255,255,.72),transparent 70%),radial-gradient(1200px 900px at 100% 100%,rgba(128,155,178,.50),transparent 66%);',
'--superficie:#FAFCFD;--superficie-2:#EDF1F5;--borda:#E3E9EE;--borda-forte:#C9D4DD;',
'--texto:#3A4552;--texto-2:#55626F;--texto-3:#6F7D89;--acento:#3A4552;',
'--acento-cheio:var(--marca-azul-claro);--acento-veu:rgba(58,69,82,.07);--positivo:#0C6E4B;',
'--negativo:var(--marca-vermelho);--atencao:var(--marca-vinho);--grade:rgba(23,33,43,.06);',
'--sombra:0 1px 1px rgba(23,33,43,.03),0 6px 16px rgba(23,33,43,.05),0 18px 44px rgba(23,33,43,.07),inset 0 1px 0 rgba(255,255,255,.85);',
'--cartao-borda:1px solid rgba(255,255,255,.72);',
'--cartao-fundo:linear-gradient(155deg,rgba(255,255,255,.82) 0%,rgba(255,255,255,.95) 58%);',
'--cartao-blur:blur(18px) saturate(115%);',
'--brilho:radial-gradient(420px 260px at 0% 0%,rgba(86,112,138,.13),transparent 72%)}',
'[data-tema="escuro"]{color-scheme:dark;--fundo:#0B0D12;',
'--fundo-veu:radial-gradient(900px 500px at 8% -8%,rgba(72,125,234,.20),transparent 62%),radial-gradient(800px 500px at 96% 4%,rgba(111,64,71,.16),transparent 60%);',
'--superficie:#12151D;--superficie-2:#171B25;--borda:rgba(255,255,255,.09);',
'--borda-forte:rgba(255,255,255,.16);--texto:#EDEFF5;--texto-2:#A4ABBF;--texto-3:#6E7589;',
'--acento:var(--marca-azul-claro);--acento-cheio:var(--marca-azul-claro);',
'--acento-veu:rgba(72,125,234,.18);--positivo:var(--d-verde-vivo);',
'--negativo:var(--d-vermelho-vivo);--atencao:#C98A92;--grade:rgba(255,255,255,.07);',
'--sombra:0 1px 1px rgba(0,0,0,.4),0 16px 40px rgba(0,0,0,.45);',
'--cartao-borda:1px solid rgba(255,255,255,.08);',
'--cartao-fundo:linear-gradient(158deg,rgba(255,255,255,.075),rgba(255,255,255,.025));',
'--cartao-blur:blur(16px) saturate(140%);',
'--brilho:radial-gradient(420px 180px at 0% 0%,rgba(72,125,234,.16),transparent 70%)}',
'*,*::before,*::after{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;',
'font-family:var(--fonte);font-size:14px;line-height:1.45;color:var(--texto);',
'background-color:var(--fundo);background-image:var(--fundo-veu);background-attachment:fixed;',
'background-repeat:no-repeat;-webkit-font-smoothing:antialiased}h1,h2,h3{margin:0;',
'font-weight:650;letter-spacing:-.01em}p{margin:0}.num{font-variant-numeric:tabular-nums;',
'font-feature-settings:"tnum" 1}.topo{position:sticky;top:0;z-index:30;background:transparent;',
'backdrop-filter:var(--cartao-blur);-webkit-backdrop-filter:var(--cartao-blur)}.topo-in{',
'max-width:1680px;margin:0 auto;min-height:var(--topo-h);padding:10px 20px;display:grid;',
'grid-template-columns:1fr auto 1fr;align-items:center;gap:16px}.marca{justify-self:start;',
'min-width:0;display:block;line-height:0}.logo{height:26px;width:auto;display:block;flex:none}',
'.logo-curta{display:none}.topo-tit{text-align:center;min-width:0}.topo-tit h1{font-size:22px;',
'letter-spacing:-.01em}.topo-tit .sub{font-size:12.5px;color:var(--texto-2);margin-top:1px}',
'.topo-acoes{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;',
'justify-self:end}:root:not([data-tema="escuro"]) .ctrl{background:rgba(255,255,255,.55);',
'border-color:rgba(255,255,255,.7);',
'box-shadow:inset 0 1px 2px rgba(23,33,43,.06),0 1px 0 rgba(255,255,255,.9)}',
':root:not([data-tema="escuro"]) .chip{background:var(--acento);color:#FFFFFF}',
':root:not([data-tema="escuro"]) .g4 .cartao{',
'box-shadow:0 1px 1px rgba(23,33,43,.03),0 4px 12px rgba(23,33,43,.05),inset 0 1px 0 rgba(255,255,255,.85)}',
'.ctrl{font:inherit;font-size:13px;color:var(--texto);background:var(--superficie-2);',
'border:1px solid var(--borda);border-radius:var(--r-p);padding:7px 11px;cursor:pointer;',
'transition:border-color .15s,background .15s}.ctrl:hover{border-color:var(--borda-forte)}',
'.ctrl:focus-visible{outline:2px solid var(--acento);outline-offset:1px}select.ctrl{',
'padding-right:26px}.ctrl.so-icone{padding:7px;display:inline-flex;align-items:center}',
'.ctrl.so-icone svg{width:16px;height:16px;display:block;stroke:currentColor;fill:none;',
'stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.area{max-width:1680px;',
'margin:0 auto;padding:var(--gap) 20px 48px;display:flex;flex-direction:column;gap:var(--gap)}',
'.g4{display:grid;gap:var(--gap);grid-template-columns:repeat(4,1fr)}.g2{display:grid;',
'gap:var(--gap);grid-template-columns:2fr 1fr}@media (max-width:1100px){.g4{',
'grid-template-columns:repeat(2,1fr)}.g2{grid-template-columns:1fr}}@media (max-width:620px){.g4{',
'grid-template-columns:1fr}.area{padding:12px 12px 40px}.topo-in{padding:10px 12px;',
'grid-template-columns:auto 1fr auto;gap:8px}.logo-extensa{display:none}.logo-curta{',
'display:block;height:22px}.topo-tit h1{font-size:16px}}.cartao{position:relative;',
'background:var(--cartao-fundo);border:var(--cartao-borda);border-radius:var(--r-g);',
'box-shadow:var(--sombra);backdrop-filter:var(--cartao-blur);',
'-webkit-backdrop-filter:var(--cartao-blur);padding:18px;overflow:hidden}.cartao::before{',
'content:"";position:absolute;inset:0;background:var(--brilho);pointer-events:none}.cartao > *{',
'position:relative}.cartao-topo{display:flex;align-items:center;gap:10px;margin-bottom:14px}',
'.cartao-topo h2{font-size:14.5px;font-weight:650}.cartao-topo .dir{margin-left:auto;',
'display:flex;gap:6px;align-items:center}.chip{flex:none;width:34px;height:34px;',
'border-radius:50%;display:grid;place-items:center;background:var(--acento-veu);',
'color:var(--acento)}.chip svg{width:17px;height:17px;stroke:currentColor;fill:none;',
'stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.g4 .cartao{padding:13px 14px}',
'.g4 .cartao-topo{margin-bottom:6px;gap:8px}.g4 .chip{width:26px;height:26px}.g4 .chip svg{',
'width:14px;height:14px}.kpi-rot{font-size:12.5px;color:var(--texto-2);font-weight:500}.kpi-val{',
'font-size:23px;line-height:1.15;font-weight:700;letter-spacing:-.015em;margin:4px 0 2px}',
'.kpi-delta{font-size:11.5px;font-weight:600;display:inline-flex;gap:4px;align-items:center}',
'.sobe{color:var(--positivo)} .desce{color:var(--negativo)}.neutro{color:var(--texto-3)}.kpi-pe{',
'display:flex;gap:16px;margin-top:9px;padding-top:8px;border-top:1px solid var(--borda)}',
'.kpi-pe div{min-width:0}.kpi-pe dt{font-size:11px;color:var(--texto-3);white-space:nowrap;',
'overflow:hidden;text-overflow:ellipsis}.kpi-pe dd{margin:1px 0 0;font-size:13.5px;',
'font-weight:650}.graf{width:100%;height:auto;display:block;overflow:visible}.graf .eixo{',
'font-size:10.5px;fill:var(--texto-3)}.graf .linha-grade{stroke:var(--grade);stroke-width:1}',
'.graf .serie{fill:none;stroke:var(--acento-cheio);stroke-width:2.25;stroke-linecap:round;',
'stroke-linejoin:round}.graf .area-serie{fill:url(#veu-serie);stroke:none}.graf .ponto{',
'fill:var(--acento-cheio)}.graf .rotulo{font-size:11px;font-weight:650;fill:var(--texto);',
'font-variant-numeric:tabular-nums}.rank{list-style:none;margin:0;padding:0;display:flex;',
'flex-direction:column;gap:11px}.rank li{display:grid;grid-template-columns:22px 1fr auto;',
'gap:10px;align-items:center}.rank .pos{font-size:12px;color:var(--texto-3);text-align:right}',
'.rank .nome{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;',
'white-space:nowrap}.rank .barra{display:block;height:5px;border-radius:3px;',
'background:var(--acento-veu);margin-top:5px;overflow:hidden}.rank .barra i{display:block;',
'height:100%;border-radius:3px;background:var(--acento-cheio)}.rank .val{font-size:13px;',
'font-weight:650}.rolo{overflow-x:auto;margin:0 -18px -18px;padding:0 18px 18px}table{width:100%;',
'border-collapse:collapse;font-size:13px}thead th{position:sticky;top:0;',
'background:var(--superficie-2);color:var(--texto-2);font-weight:600;font-size:12px;',
'text-align:center;white-space:nowrap;padding:9px 10px;border-bottom:1px solid var(--borda)}',
'tbody td{padding:9px 10px;text-align:center;border-bottom:1px solid var(--borda)}',
'tbody td:first-child,thead th:first-child{text-align:left}tbody tr:last-child td{',
'border-bottom:none}tbody tr:hover td{background:var(--acento-veu)}.tag{display:inline-block;',
'font-size:11.5px;font-weight:600;padding:2px 8px;border-radius:999px;',
'background:var(--acento-veu);color:var(--acento)}.tag.ok{',
'background:color-mix(in srgb,var(--positivo) 16%,transparent);color:var(--positivo)}.tag.ruim{',
'background:color-mix(in srgb,var(--negativo) 16%,transparent);color:var(--negativo)}',
'.tag.atencao{background:color-mix(in srgb,var(--atencao) 18%,transparent);color:var(--atencao)}',
'.rodape{color:var(--texto-3);font-size:12px;padding:4px 2px 0}.rodape a{color:var(--acento)}',
'.gloss{padding:0}.gloss > summary{cursor:pointer;padding:18px;margin:0;list-style:none;',
'border-radius:var(--r-g)}.gloss > summary::-webkit-details-marker{display:none}',
'.gloss > summary:focus-visible{outline:2px solid var(--acento);outline-offset:-2px}.gloss .seta{',
'color:var(--texto-3);font-size:11px;transition:transform .15s}.gloss[open] > summary{',
'border-radius:var(--r-g) var(--r-g) 0 0}.gloss[open] .seta{transform:rotate(180deg)}.gloss dl{',
'margin:0;padding:0 18px 18px;display:grid;grid-template-columns:auto 1fr;gap:9px 18px;',
'font-size:12.5px}.gloss dt{font-weight:650;white-space:nowrap}.gloss dd{margin:0;',
'color:var(--texto-2)}@media (max-width:620px){.gloss dl{grid-template-columns:1fr;gap:2px 0}',
'.gloss dt{white-space:normal;margin-top:8px}.gloss dt:first-child{margin-top:0}}@media print{',
'body{background:#fff;color:#000}.topo{position:static}.topo-acoes{display:none}.cartao{',
'box-shadow:none;border:1px solid #ccc;backdrop-filter:none;break-inside:avoid}.cartao::before{',
'display:none}}@media (prefers-reduced-motion:reduce){*{transition:none !important;',
'animation:none !important}}'
].join('');
const LOGO = {"claro":{"extensa":"data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgOTMzIDE2OCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiIHhtbDpzcGFjZT0icHJlc2VydmUiIG92ZXJmbG93PSJoaWRkZW4iPjxkZWZzPjxjbGlwUGF0aCBpZD0iY2xpcDAiPjxyZWN0IHg9IjIwIiB5PSIxNCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiLz48L2NsaXBQYXRoPjwvZGVmcz48ZyBjbGlwLXBhdGg9InVybCgjY2xpcDApIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMjAgLTE0KSI+PHBhdGggZD0iTTU0MC40MTggNjMuOTcwMyA1NDAuNDE4IDM4Ljk4NTEgNDY1LjQ2MyAzOC45ODUxIDQ2NS40NjMgMTQgNTQwLjQxOCAxNCA1NDAuNDE4IDM4Ljk4NTEgNTY1LjQwMyAzOC45ODUxIDU2NS40MDMgNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDNaTTQ2NS40NjMgMTM4LjkyNiA0NjUuNDYzIDg4Ljk1NTQgNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggMTEzLjk0MSA1NjUuNDAzIDExMy45NDEgNTY1LjQwMyAxMzguOTI2IDQ2NS40NjMgMTM4LjkyNlpNNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDMgNTQwLjQxOCA4OC45NTU0IDQ5MC40NDggODguOTU1NFoiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNMzE5Ljc0OSA0My4zODI1IDMxNC43NTIgNjQuMDcwMkMzMTAuMzU1IDYxLjc3MTYgMzAzLjk1OSA2MC41NzIzIDI5OC44NjIgNjAuNTcyMyAyODUuNTcgNjAuNTcyMyAyNzYuMDc1IDY5Ljk2NjcgMjc2LjA3NSA4Ni4yNTdMMjc2LjA3NSAxMzguOTI2IDI1NS4xODggMTM4LjkyNiAyNTUuMTg4IDQzLjE4MjYgMjc1Ljg3NSA0My4xODI2IDI3NS44NzUgNTMuOTc2MkMyODIuMTcyIDQ0Ljg4MTYgMjkxLjk2NiA0MC42ODQxIDMwMy42NTkgNDAuNjg0MSAzMTUuMzUyIDQwLjY4NDEgMzE0Ljk1MiA0MS40ODM2IDMxOS43NDkgNDMuMzgyNVoiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNNDA0LjE5OSA2Ny4xNjg0QzM5OC40MDIgNjMuNTcwNSAzODYuNTEgNTguOTczMiAzNzQuNjE3IDU4Ljk3MzIgMzYyLjcyNCA1OC45NzMyIDM1Ni41MjcgNjMuNTcwNSAzNTYuNTI3IDcwLjM2NjUgMzU2LjUyNyA3Ny4xNjI0IDM2My41MjMgNzguOTYxMyAzNzIuMzE4IDgwLjI2MDZMMzgyLjIxMiA4MS43NTk3QzQwMy4xIDg0Ljc1NzkgNDE1LjQ5MiA5My42NTI2IDQxNS40OTIgMTEwLjA0MyA0MTUuNDkyIDEyNi40MzMgMzk5LjUwMiAxNDEuMzI0IDM3MS45MTggMTQxLjMyNCAzNDQuMzM1IDE0MS4zMjQgMzQ0LjgzNCAxMzkuNDI1IDMzMC44NDMgMTI5LjAzMkwzNDAuNTM3IDExMy4zNDFDMzQ3LjQzMyAxMTguNjM4IDM1Ni41MjcgMTIzLjEzNSAzNzIuMTE4IDEyMy4xMzUgMzg3LjcwOSAxMjMuMTM1IDM5My45MDUgMTE4LjYzOCAzOTMuOTA1IDExMS40NDIgMzkzLjkwNSAxMDQuMjQ2IDM4OC43MDggMTAyLjQ0NyAzNzcuMzE1IDEwMC44NDhMMzY3LjMyMSA5OS41NDkxQzM0Ni4xMzQgOTYuNjUwOCAzMzQuODQgODYuODU2NiAzMzQuODQgNzEuNDY1OCAzMzQuODQgNTYuMDc1IDM1MC4wMzEgNDAuNzg0MSAzNzQuNDE3IDQwLjc4NDEgMzk4LjgwMiA0MC43ODQxIDQwMy4zIDQ0LjQ4MTkgNDEzLjE5NCA1MC44NzgxTDQwNC4xOTkgNjcuMTY4NFoiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNNjQ0LjY1NiAxODIgNjIxLjQ3IDE4MiA2NTUuNzQ5IDEyMS43MzYgNjEzLjI3NSA0NS42ODExIDYzNi43NjEgNDUuNjgxMSA2NjcuNTQyIDEwMC42NDggNjk3LjIyNSA0NS42ODExIDcyMC4yMTEgNDUuNjgxMSA2NDQuNjU2IDE4MloiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNOTUyLjc3MiAxMDAuODQ4Qzk1Mi43NzIgMTMxLjMzIDkzMC43ODYgMTQzLjkyMyA5MDguMzk5IDE0My45MjMgODg2LjAxMiAxNDMuOTIzIDg2NC4wMjUgMTMxLjMzIDg2NC4wMjUgMTAwLjg0OEw4NjQuMDI1IDQ1LjY4MTEgODg1LjAxMyA0NS42ODExIDg4NS4wMTMgOTguOTQ5NEM4ODUuMDEzIDExNy40MzggODk1LjMwNyAxMjQuMjM0IDkwOC4zOTkgMTI0LjIzNCA5MjEuNDkxIDEyNC4yMzQgOTMxLjc4NSAxMTcuNDM4IDkzMS43ODUgOTguOTQ5NEw5MzEuNzg1IDQ1LjY4MTEgOTUyLjc3MiA0NS42ODExIDk1Mi43NzIgMTAwLjg0OFoiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNMTA2LjM3NiA1NS45NzUgOTIuOTg0MiA3MC4yNjY1Qzg2LjI4ODIgNjMuOTcwMyA3OS4xOTI0IDYwLjM3MjQgNjkuOTk3OSA2MC4zNzI0IDUzLjkwNzUgNjAuMzcyNCA0MS43MTQ4IDcyLjk2NDkgNDEuNzE0OCA5MS4wNTQxIDQxLjcxNDggMTA5LjE0MyA1My45MDc1IDEyMS43MzYgNjkuOTk3OSAxMjEuNzM2IDg2LjA4ODMgMTIxLjczNiA4Ny4zODc2IDExNy40MzggOTMuNDgzOSAxMTEuNzQyTDEwNi4zNzYgMTI2LjEzM0M5Ny42ODE0IDEzNi4yMjcgODQuODg5MSAxNDEuNDI0IDcwLjU5NzYgMTQxLjQyNCA0MC4xMTU3IDE0MS40MjQgMjAuMjI3NSAxMTkuNzM3IDIwLjIyNzUgOTEuMDU0MSAyMC4yMjc1IDYyLjM3MTIgNDAuMTE1NyA0MC42ODQxIDcwLjU5NzYgNDAuNjg0MSAxMDEuMDc5IDQwLjY4NDEgOTcuODgxMyA0NS44ODEgMTA2LjM3NiA1NS45NzVaIiBmaWxsPSIjM0E0NTUyIi8+PHBhdGggZD0iTTIyMS45MDggMTM4LjkyNiAyMDEuMDIgMTM4LjkyNiAyMDEuMDIgMTI3LjQzMkMxOTQuNDI0IDEzNS45MjcgMTg0LjUzIDE0MS40MjQgMTcwLjkzOCAxNDEuNDI0IDE0NC4xNTQgMTQxLjQyNCAxMjMuMDY2IDEyMC4zMzcgMTIzLjA2NiA5MS4wNTQxIDEyMy4wNjYgNjEuNzcxNiAxNDQuMTU0IDQwLjY4NDEgMTcwLjkzOCA0MC42ODQxIDE5Ny43MjIgNDAuNjg0MSAxOTQuNDI0IDQ2LjI4MDggMjAxLjAyIDU0Ljc3NTdMMjAxLjAyIDQzLjE4MjYgMjIxLjkwOCA0My4xODI2IDIyMS45MDggMTM4LjkyNlpNMTQ0LjU1NCA5MS4wNTQxQzE0NC41NTQgMTA3Ljg0NCAxNTUuNDQ3IDEyMS43MzYgMTczLjQzNiAxMjEuNzM2IDE5MS40MjYgMTIxLjczNiAyMDIuMzE5IDEwOC41NDQgMjAyLjMxOSA5MS4wNTQxIDIwMi4zMTkgNzMuNTY0NSAxOTAuNzI2IDYwLjM3MjQgMTczLjQzNiA2MC4zNzI0IDE1Ni4xNDcgNjAuMzcyNCAxNDQuNTU0IDc0LjI2NDEgMTQ0LjU1NCA5MS4wNTQxWiIgZmlsbD0iIzNBNDU1MiIvPjxwYXRoIGQ9Ik04MzUuMTQzIDkzLjU1MjdDODM1LjE0MyAxMjIuMjM2IDgxMy4xNTYgMTQzLjkyMyA3ODMuNTczIDE0My45MjMgNzUzLjk5MSAxNDMuOTIzIDczMi4xMDQgMTIyLjIzNiA3MzIuMTA0IDkzLjU1MjcgNzMyLjEwNCA2NC44Njk3IDc1My45OTEgNDMuMTgyNiA3ODMuNTczIDQzLjE4MjYgODEzLjE1NiA0My4xODI2IDgzNS4xNDMgNjQuODY5NyA4MzUuMTQzIDkzLjU1MjdaTTc1My41OTEgOTMuNTUyN0M3NTMuNTkxIDExMS42NDIgNzY2LjQ4MyAxMjQuMjM0IDc4My41NzMgMTI0LjIzNCA4MDAuNjYzIDEyNC4yMzQgODEzLjY1NSAxMTEuNjQyIDgxMy42NTUgOTMuNTUyNyA4MTMuNjU1IDc1LjQ2MzQgODAwLjY2MyA2Mi44NzA5IDc4My41NzMgNjIuODcwOSA3NjYuNDgzIDYyLjg3MDkgNzUzLjU5MSA3NS40NjM0IDc1My41OTEgOTMuNTUyN1oiIGZpbGw9IiMzQTQ1NTIiLz48L2c+PC9zdmc+","curta":"data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgOTkwIDQ1NCIgd2lkdGg9Ijk5MCIgaGVpZ2h0PSI0NTQiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiIHhtbDpzcGFjZT0icHJlc2VydmUiIG92ZXJmbG93PSJoaWRkZW4iPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDk2IC0xOTcpIj48cGF0aCBkPSJNMjE5Ljc4IDEzOC4yNTggMTg1LjU4MyAxNzUuMjczQzE2OC41MjEgMTU4Ljk2OSAxNTAuMzc2IDE0OS42NDIgMTI2Ljk1MiAxNDkuNjQyIDg1Ljg4NzYgMTQ5LjY0MiA1NC44MDAzIDE4Mi4yNSA1NC44MDAzIDIyOS4xNzkgNTQuODAwMyAyNzYuMTA4IDg1Ljg4NzYgMzA4LjcxNiAxMjYuOTUyIDMwOC43MTYgMTUwLjQ0OCAzMDguNzE2IDE3MS4zNDEgMjk3LjU1MyAxODYuODg1IDI4Mi43OTFMMjE5Ljc4IDMyMC4wOTlDMTk3LjU4NSAzNDYuMjQ1IDE2NC45OCAzNTkuNzU4IDEyOC40NyAzNTkuNzU4IDUwLjc1MTcgMzU5LjY4NCAwIDMwMy41MDEgMCAyMjkuMTc5IDAgMTU0Ljg1NiA1MC43NTE3IDk4LjYwMDEgMTI4LjU0MiA5OC42MDAxIDE2NC45OCA5OC42MDAxIDE5OC4xNjMgMTEyLjA0IDIxOS44NTEgMTM4LjI1OEwyMTkuNzggMTM4LjI1OFoiIGZpbGw9IiMzQTQ1NTIiIHRyYW5zZm9ybT0ibWF0cml4KDEgMCAwIDEuMDAxMzEgLTk2IDE5NykiLz48cGF0aCBkPSJNNTMyLjI5MSAxNDMuODIyIDUzMi4yOTEgNzEuODcgMzQyLjQzNiA3MS44NyAzNDIuNDM2IDAgNTMyLjI5MSAwIDUzMi4yOTEgNzEuOTUxNiA1OTUuNTk5IDcxLjk1MTYgNTk1LjU5OSAxNDMuOTAzIDUzMi4yOTEgMTQzLjkwMyA1MzIuMjkxIDE0My44MjJaTTM0Mi40MzYgMzU5LjY3NiAzNDIuNDM2IDIxNS44NTUgNDA1Ljc0NCAyMTUuODU1IDQwNS43NDQgMjg3LjgwNiA1OTUuNTk5IDI4Ny44MDYgNTk1LjU5OSAzNTkuNzU4IDM0Mi40MzYgMzU5Ljc1OCAzNDIuNDM2IDM1OS42NzZaTTQwNS42NzMgMjE1Ljc3MyA0MDUuNjczIDE0My44MjIgNTMyLjIxOCAxNDMuODIyIDUzMi4yMTggMjE1Ljc3MyA0MDUuNjczIDIxNS43NzNaIiBmaWxsPSIjM0E0NTUyIiB0cmFuc2Zvcm09Im1hdHJpeCgxIDAgMCAxLjAwMTMxIC05NiAxOTcpIi8+PHBhdGggZD0iTTc5Ni45NzEgNDUzLjAyOSA3MzcuNzY4IDQ1My4wMjkgODI1LjM0NCAyOTYuMzMxIDcxNi44NSA5OC42MDAxIDc3Ni44NTEgOTguNjAwMSA4NTUuNDUxIDI0MS41MiA5MzEuMzAzIDk4LjYwMDEgOTkwIDk4LjYwMDEgNzk2Ljk3MSA0NTMuMDI5WiIgZmlsbD0iIzNBNDU1MiIgdHJhbnNmb3JtPSJtYXRyaXgoMSAwIDAgMS4wMDEzMSAtOTYgMTk3KSIvPjwvZz48L3N2Zz4="},"escuro":{"extensa":"data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgOTMzIDE2OCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiIHhtbDpzcGFjZT0icHJlc2VydmUiIG92ZXJmbG93PSJoaWRkZW4iPjxkZWZzPjxjbGlwUGF0aCBpZD0iY2xpcDAiPjxyZWN0IHg9IjIwIiB5PSIxNCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiLz48L2NsaXBQYXRoPjwvZGVmcz48ZyBjbGlwLXBhdGg9InVybCgjY2xpcDApIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMjAgLTE0KSI+PHBhdGggZD0iTTU0MC40MTggNjMuOTcwMyA1NDAuNDE4IDM4Ljk4NTEgNDY1LjQ2MyAzOC45ODUxIDQ2NS40NjMgMTQgNTQwLjQxOCAxNCA1NDAuNDE4IDM4Ljk4NTEgNTY1LjQwMyAzOC45ODUxIDU2NS40MDMgNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDNaTTQ2NS40NjMgMTM4LjkyNiA0NjUuNDYzIDg4Ljk1NTQgNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggMTEzLjk0MSA1NjUuNDAzIDExMy45NDEgNTY1LjQwMyAxMzguOTI2IDQ2NS40NjMgMTM4LjkyNlpNNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDMgNTQwLjQxOCA4OC45NTU0IDQ5MC40NDggODguOTU1NFoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMzE5Ljc0OSA0My4zODI1IDMxNC43NTIgNjQuMDcwMkMzMTAuMzU1IDYxLjc3MTYgMzAzLjk1OSA2MC41NzIzIDI5OC44NjIgNjAuNTcyMyAyODUuNTcgNjAuNTcyMyAyNzYuMDc1IDY5Ljk2NjcgMjc2LjA3NSA4Ni4yNTdMMjc2LjA3NSAxMzguOTI2IDI1NS4xODggMTM4LjkyNiAyNTUuMTg4IDQzLjE4MjYgMjc1Ljg3NSA0My4xODI2IDI3NS44NzUgNTMuOTc2MkMyODIuMTcyIDQ0Ljg4MTYgMjkxLjk2NiA0MC42ODQxIDMwMy42NTkgNDAuNjg0MSAzMTUuMzUyIDQwLjY4NDEgMzE0Ljk1MiA0MS40ODM2IDMxOS43NDkgNDMuMzgyNVoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNNDA0LjE5OSA2Ny4xNjg0QzM5OC40MDIgNjMuNTcwNSAzODYuNTEgNTguOTczMiAzNzQuNjE3IDU4Ljk3MzIgMzYyLjcyNCA1OC45NzMyIDM1Ni41MjcgNjMuNTcwNSAzNTYuNTI3IDcwLjM2NjUgMzU2LjUyNyA3Ny4xNjI0IDM2My41MjMgNzguOTYxMyAzNzIuMzE4IDgwLjI2MDZMMzgyLjIxMiA4MS43NTk3QzQwMy4xIDg0Ljc1NzkgNDE1LjQ5MiA5My42NTI2IDQxNS40OTIgMTEwLjA0MyA0MTUuNDkyIDEyNi40MzMgMzk5LjUwMiAxNDEuMzI0IDM3MS45MTggMTQxLjMyNCAzNDQuMzM1IDE0MS4zMjQgMzQ0LjgzNCAxMzkuNDI1IDMzMC44NDMgMTI5LjAzMkwzNDAuNTM3IDExMy4zNDFDMzQ3LjQzMyAxMTguNjM4IDM1Ni41MjcgMTIzLjEzNSAzNzIuMTE4IDEyMy4xMzUgMzg3LjcwOSAxMjMuMTM1IDM5My45MDUgMTE4LjYzOCAzOTMuOTA1IDExMS40NDIgMzkzLjkwNSAxMDQuMjQ2IDM4OC43MDggMTAyLjQ0NyAzNzcuMzE1IDEwMC44NDhMMzY3LjMyMSA5OS41NDkxQzM0Ni4xMzQgOTYuNjUwOCAzMzQuODQgODYuODU2NiAzMzQuODQgNzEuNDY1OCAzMzQuODQgNTYuMDc1IDM1MC4wMzEgNDAuNzg0MSAzNzQuNDE3IDQwLjc4NDEgMzk4LjgwMiA0MC43ODQxIDQwMy4zIDQ0LjQ4MTkgNDEzLjE5NCA1MC44NzgxTDQwNC4xOTkgNjcuMTY4NFoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNNjQ0LjY1NiAxODIgNjIxLjQ3IDE4MiA2NTUuNzQ5IDEyMS43MzYgNjEzLjI3NSA0NS42ODExIDYzNi43NjEgNDUuNjgxMSA2NjcuNTQyIDEwMC42NDggNjk3LjIyNSA0NS42ODExIDcyMC4yMTEgNDUuNjgxMSA2NDQuNjU2IDE4MloiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNOTUyLjc3MiAxMDAuODQ4Qzk1Mi43NzIgMTMxLjMzIDkzMC43ODYgMTQzLjkyMyA5MDguMzk5IDE0My45MjMgODg2LjAxMiAxNDMuOTIzIDg2NC4wMjUgMTMxLjMzIDg2NC4wMjUgMTAwLjg0OEw4NjQuMDI1IDQ1LjY4MTEgODg1LjAxMyA0NS42ODExIDg4NS4wMTMgOTguOTQ5NEM4ODUuMDEzIDExNy40MzggODk1LjMwNyAxMjQuMjM0IDkwOC4zOTkgMTI0LjIzNCA5MjEuNDkxIDEyNC4yMzQgOTMxLjc4NSAxMTcuNDM4IDkzMS43ODUgOTguOTQ5NEw5MzEuNzg1IDQ1LjY4MTEgOTUyLjc3MiA0NS42ODExIDk1Mi43NzIgMTAwLjg0OFoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMTA2LjM3NiA1NS45NzUgOTIuOTg0MiA3MC4yNjY1Qzg2LjI4ODIgNjMuOTcwMyA3OS4xOTI0IDYwLjM3MjQgNjkuOTk3OSA2MC4zNzI0IDUzLjkwNzUgNjAuMzcyNCA0MS43MTQ4IDcyLjk2NDkgNDEuNzE0OCA5MS4wNTQxIDQxLjcxNDggMTA5LjE0MyA1My45MDc1IDEyMS43MzYgNjkuOTk3OSAxMjEuNzM2IDg2LjA4ODMgMTIxLjczNiA4Ny4zODc2IDExNy40MzggOTMuNDgzOSAxMTEuNzQyTDEwNi4zNzYgMTI2LjEzM0M5Ny42ODE0IDEzNi4yMjcgODQuODg5MSAxNDEuNDI0IDcwLjU5NzYgMTQxLjQyNCA0MC4xMTU3IDE0MS40MjQgMjAuMjI3NSAxMTkuNzM3IDIwLjIyNzUgOTEuMDU0MSAyMC4yMjc1IDYyLjM3MTIgNDAuMTE1NyA0MC42ODQxIDcwLjU5NzYgNDAuNjg0MSAxMDEuMDc5IDQwLjY4NDEgOTcuODgxMyA0NS44ODEgMTA2LjM3NiA1NS45NzVaIiBmaWxsPSIjRkZGRkZGIi8+PHBhdGggZD0iTTIyMS45MDggMTM4LjkyNiAyMDEuMDIgMTM4LjkyNiAyMDEuMDIgMTI3LjQzMkMxOTQuNDI0IDEzNS45MjcgMTg0LjUzIDE0MS40MjQgMTcwLjkzOCAxNDEuNDI0IDE0NC4xNTQgMTQxLjQyNCAxMjMuMDY2IDEyMC4zMzcgMTIzLjA2NiA5MS4wNTQxIDEyMy4wNjYgNjEuNzcxNiAxNDQuMTU0IDQwLjY4NDEgMTcwLjkzOCA0MC42ODQxIDE5Ny43MjIgNDAuNjg0MSAxOTQuNDI0IDQ2LjI4MDggMjAxLjAyIDU0Ljc3NTdMMjAxLjAyIDQzLjE4MjYgMjIxLjkwOCA0My4xODI2IDIyMS45MDggMTM4LjkyNlpNMTQ0LjU1NCA5MS4wNTQxQzE0NC41NTQgMTA3Ljg0NCAxNTUuNDQ3IDEyMS43MzYgMTczLjQzNiAxMjEuNzM2IDE5MS40MjYgMTIxLjczNiAyMDIuMzE5IDEwOC41NDQgMjAyLjMxOSA5MS4wNTQxIDIwMi4zMTkgNzMuNTY0NSAxOTAuNzI2IDYwLjM3MjQgMTczLjQzNiA2MC4zNzI0IDE1Ni4xNDcgNjAuMzcyNCAxNDQuNTU0IDc0LjI2NDEgMTQ0LjU1NCA5MS4wNTQxWiIgZmlsbD0iI0ZGRkZGRiIvPjxwYXRoIGQ9Ik04MzUuMTQzIDkzLjU1MjdDODM1LjE0MyAxMjIuMjM2IDgxMy4xNTYgMTQzLjkyMyA3ODMuNTczIDE0My45MjMgNzUzLjk5MSAxNDMuOTIzIDczMi4xMDQgMTIyLjIzNiA3MzIuMTA0IDkzLjU1MjcgNzMyLjEwNCA2NC44Njk3IDc1My45OTEgNDMuMTgyNiA3ODMuNTczIDQzLjE4MjYgODEzLjE1NiA0My4xODI2IDgzNS4xNDMgNjQuODY5NyA4MzUuMTQzIDkzLjU1MjdaTTc1My41OTEgOTMuNTUyN0M3NTMuNTkxIDExMS42NDIgNzY2LjQ4MyAxMjQuMjM0IDc4My41NzMgMTI0LjIzNCA4MDAuNjYzIDEyNC4yMzQgODEzLjY1NSAxMTEuNjQyIDgxMy42NTUgOTMuNTUyNyA4MTMuNjU1IDc1LjQ2MzQgODAwLjY2MyA2Mi44NzA5IDc4My41NzMgNjIuODcwOSA3NjYuNDgzIDYyLjg3MDkgNzUzLjU5MSA3NS40NjM0IDc1My41OTEgOTMuNTUyN1oiIGZpbGw9IiNGRkZGRkYiLz48L2c+PC9zdmc+","curta":"data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgOTkwIDQ1NCIgd2lkdGg9Ijk5MCIgaGVpZ2h0PSI0NTQiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiIHhtbDpzcGFjZT0icHJlc2VydmUiIG92ZXJmbG93PSJoaWRkZW4iPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDk2IC0xOTcpIj48cGF0aCBkPSJNMjE5Ljc4IDEzOC4yNTggMTg1LjU4MyAxNzUuMjczQzE2OC41MjEgMTU4Ljk2OSAxNTAuMzc2IDE0OS42NDIgMTI2Ljk1MiAxNDkuNjQyIDg1Ljg4NzYgMTQ5LjY0MiA1NC44MDAzIDE4Mi4yNSA1NC44MDAzIDIyOS4xNzkgNTQuODAwMyAyNzYuMTA4IDg1Ljg4NzYgMzA4LjcxNiAxMjYuOTUyIDMwOC43MTYgMTUwLjQ0OCAzMDguNzE2IDE3MS4zNDEgMjk3LjU1MyAxODYuODg1IDI4Mi43OTFMMjE5Ljc4IDMyMC4wOTlDMTk3LjU4NSAzNDYuMjQ1IDE2NC45OCAzNTkuNzU4IDEyOC40NyAzNTkuNzU4IDUwLjc1MTcgMzU5LjY4NCAwIDMwMy41MDEgMCAyMjkuMTc5IDAgMTU0Ljg1NiA1MC43NTE3IDk4LjYwMDEgMTI4LjU0MiA5OC42MDAxIDE2NC45OCA5OC42MDAxIDE5OC4xNjMgMTEyLjA0IDIxOS44NTEgMTM4LjI1OEwyMTkuNzggMTM4LjI1OFoiIGZpbGw9IiNGRkZGRkYiIHRyYW5zZm9ybT0ibWF0cml4KDEgMCAwIDEuMDAxMzEgLTk2IDE5NykiLz48cGF0aCBkPSJNNTMyLjI5MSAxNDMuODIyIDUzMi4yOTEgNzEuODcgMzQyLjQzNiA3MS44NyAzNDIuNDM2IDAgNTMyLjI5MSAwIDUzMi4yOTEgNzEuOTUxNiA1OTUuNTk5IDcxLjk1MTYgNTk1LjU5OSAxNDMuOTAzIDUzMi4yOTEgMTQzLjkwMyA1MzIuMjkxIDE0My44MjJaTTM0Mi40MzYgMzU5LjY3NiAzNDIuNDM2IDIxNS44NTUgNDA1Ljc0NCAyMTUuODU1IDQwNS43NDQgMjg3LjgwNiA1OTUuNTk5IDI4Ny44MDYgNTk1LjU5OSAzNTkuNzU4IDM0Mi40MzYgMzU5Ljc1OCAzNDIuNDM2IDM1OS42NzZaTTQwNS42NzMgMjE1Ljc3MyA0MDUuNjczIDE0My44MjIgNTMyLjIxOCAxNDMuODIyIDUzMi4yMTggMjE1Ljc3MyA0MDUuNjczIDIxNS43NzNaIiBmaWxsPSIjRkZGRkZGIiB0cmFuc2Zvcm09Im1hdHJpeCgxIDAgMCAxLjAwMTMxIC05NiAxOTcpIi8+PHBhdGggZD0iTTc5Ni45NzEgNDUzLjAyOSA3MzcuNzY4IDQ1My4wMjkgODI1LjM0NCAyOTYuMzMxIDcxNi44NSA5OC42MDAxIDc3Ni44NTEgOTguNjAwMSA4NTUuNDUxIDI0MS41MiA5MzEuMzAzIDk4LjYwMDEgOTkwIDk4LjYwMDEgNzk2Ljk3MSA0NTMuMDI5WiIgZmlsbD0iI0ZGRkZGRiIgdHJhbnNmb3JtPSJtYXRyaXgoMSAwIDAgMS4wMDEzMSAtOTYgMTk3KSIvPjwvZz48L3N2Zz4="}};
const CSS_PAINEL = [
':root{--serie-2:#748290;--farol-abaixo:#946200}',
'[data-tema="escuro"]{--serie-2:#646E86;--farol-abaixo:#E3B341}',
':root,[data-tema="escuro"]{--atencao:var(--farol-abaixo)}',
'[data-tema="escuro"]{--texto:#F3F5FA;--texto-2:#C0C6D4;--texto-3:#8E95A8}',
'[hidden]{display:none!important}',
'#dica-lk{position:fixed;z-index:50;left:50%;bottom:20px;transform:translateX(-50%);width:max-content;max-width:min(640px,92vw);',
'background:var(--superficie);border:1px solid var(--borda);border-radius:10px;padding:10px 14px;box-shadow:0 6px 24px rgba(0,0,0,.18);font-size:13px}',
'#dica-lk .lk-url{display:block;margin-top:4px;word-break:break-all;user-select:all}',
'#dica-g{position:fixed;z-index:40;width:max-content;max-width:min(320px,92vw);background:var(--superficie);',
'color:var(--texto);border:1px solid var(--borda-forte);border-radius:var(--r-p);box-shadow:var(--sombra);',
'padding:8px 10px;font-size:12px;line-height:1.5;pointer-events:none;font-variant-numeric:tabular-nums}',
'.kpi-pc{display:flex;flex-direction:column;gap:5px;margin-top:2px}',
'.kpi-pc .txt{font-size:11.5px;font-weight:600;color:var(--texto-2)}',
'.trilho{display:block;height:6px;border-radius:3px;background:var(--acento-veu);overflow:hidden;min-width:40px}',
'.trilho i{display:block;height:100%;border-radius:3px;background:var(--acento-cheio)}',
'.trilho{position:relative}.trilho .marca-meta{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--texto)}',
'.meta-txt{font-size:11.5px;color:var(--texto-2)}.meta-txt b{color:var(--texto)}',
'.kpi-linha{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px}.kpi-linha .meta-txt{margin-left:auto;text-align:right;font-weight:600}',
'.kpi-duo{display:flex;align-items:baseline;gap:10px}.kpi-duo .kpi-meta{margin-left:auto;text-align:right}.kpi-meta[hidden]{display:none}',
'.kpi-meta-rot{font-size:11.5px;font-weight:600;letter-spacing:0;color:var(--texto-2);margin-right:6px}',
'.g4.g5{grid-template-columns:repeat(5,minmax(0,1fr))}',
'@media (max-width:1400px){.g4.g5{grid-template-columns:repeat(3,minmax(0,1fr))}}',
'@media (max-width:900px){.g4.g5{grid-template-columns:repeat(2,minmax(0,1fr))}}',
'@media (max-width:620px){.g4.g5{grid-template-columns:1fr}}',
'.g4.g6{grid-template-columns:repeat(6,minmax(0,1fr))}',
'@media (max-width:1600px){.g4.g6{grid-template-columns:repeat(3,minmax(0,1fr))}}',
'@media (max-width:900px){.g4.g6{grid-template-columns:repeat(2,minmax(0,1fr))}}',
'@media (max-width:620px){.g4.g6{grid-template-columns:1fr}}',
'.kpi-pe div[hidden]{display:none}',
'.g4.g6 .kpi-pe{flex-wrap:wrap;gap:6px 14px}',
'#v-dia,#v-mes{display:flex;flex-direction:column;gap:var(--gap)}',
'.barra-ind{display:flex;justify-content:flex-start;align-items:center;gap:8px 16px;flex-wrap:wrap}',
'.barra-ind .canto-tema{margin-left:auto}',
'.grupo-ind{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap}',
'.rot-ind{font-size:12px;font-weight:600;color:var(--texto-2)}.nota-ind{font-size:12px;color:var(--texto-2)}',
'.barra-comit{display:flex;justify-content:space-between;align-items:center;gap:6px 14px;flex-wrap:wrap;margin:0 0 10px}',
'.rot-comit,.nota-comit{font-size:12px;font-weight:600;color:var(--texto-2)}.nota-comit{font-weight:500}',
'.g-comit{display:grid;gap:var(--gap);grid-template-columns:repeat(3,minmax(0,1fr))}',
'@media (max-width:1100px){.g-comit{grid-template-columns:repeat(2,minmax(0,1fr))}}',
'button.cartao.comit{font:inherit;color:inherit;text-align:left;cursor:pointer;width:100%;display:flex;flex-direction:column;',
'gap:10px;padding:13px 14px;transition:opacity .15s ease}',
'button.cartao.comit > span{display:block}',
'button.cartao.comit:hover{border-color:var(--borda-forte)}',
'button.cartao.comit:focus-visible{outline:2px solid var(--acento);outline-offset:2px}',
'button.cartao.comit[aria-pressed="true"]{outline:2px solid var(--acento-cheio);outline-offset:-1px}',
'button.cartao.comit.apagado{opacity:.5}button.cartao.comit.apagado:hover{opacity:.85}',
'button.cartao.comit > .comit-topo{display:flex;align-items:center;gap:8px}',
'.comit-nome{font-size:12.5px;font-weight:650;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.comit-topo .tag{margin-left:auto;flex:none}',
'.mini.m-rosca{flex:1 1 0;max-width:110px}',
'.rosca{width:100%;height:auto;display:block}',
'.rosca .r-fundo{fill:none;stroke:var(--acento-veu);stroke-width:6}',
'.rosca .r-arco{fill:none;stroke:var(--acento-cheio);stroke-width:6;stroke-linecap:round}',
'.rosca .r-meta{stroke:var(--texto);stroke-width:2;stroke-linecap:round}',
'.semana .s-meta{fill:none;stroke:var(--texto-2);stroke-width:1.25;stroke-dasharray:3 3}',
'.pp{color:var(--texto-2)}',
'.rosca .r-pc{font-size:14px;font-weight:700;fill:var(--texto);font-variant-numeric:tabular-nums}',
'button.cartao.comit > .comit-meio{display:grid;grid-template-columns:3fr 2fr;gap:14px;align-items:center}',
'.comit-graf{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0}',
'.comit-minis{display:flex;align-items:flex-end;justify-content:center;gap:6px;width:100%}',
'.mini{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}',
'.comit-ind{font-size:11.5px;font-weight:600;color:var(--texto-2);text-align:left;align-self:stretch;white-space:nowrap;min-height:1.5em}.comit-ind b{color:var(--texto)}',
'button.cartao.comit.luz-sobe{--brilho:radial-gradient(420px 220px at 0% 0%,color-mix(in srgb,var(--positivo) 24%,transparent),transparent 72%)}',
'button.cartao.comit.luz-desce{--brilho:radial-gradient(420px 220px at 0% 0%,color-mix(in srgb,var(--negativo) 24%,transparent),transparent 72%)}',
'.mini.m-sem{flex:1 1 0;max-width:150px}',
'.semana{width:100%;height:auto;display:block;overflow:visible}',
'.semana .s-base{stroke:var(--borda-forte);stroke-width:1}',
'.semana .s-area{fill:var(--acento-cheio);fill-opacity:.22;stroke:none}',
'.semana .s-linha{fill:none;stroke:var(--acento-cheio);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}',
'.semana .s-hoje{fill:var(--acento-cheio);stroke:var(--superficie);stroke-width:1.5}',
'.semana .s-alvo{fill:transparent}.semana .s-alvo:hover{fill:var(--acento-veu)}',
'.comit-num{display:flex;align-items:baseline;justify-content:center;gap:5px;white-space:nowrap;font-size:11.5px;color:var(--texto-2)}',
'.comit-num .sep{color:var(--texto-3)}',
'.comit-num b{font-size:12.5px;color:var(--texto);font-weight:650}',
'.comit-st{min-width:0;display:grid;gap:4px;font-size:12px;color:var(--texto-2)}',
'.comit-st > span{display:flex;justify-content:space-between;gap:8px;white-space:nowrap}',
'.comit-st b{color:var(--texto);font-weight:650}',
'.comit-st .tot{color:var(--texto);font-weight:600;border-bottom:1px solid var(--borda);padding-bottom:4px;margin-bottom:1px}',
'.comit-rodape{font-size:11px;color:var(--texto-3);border-top:1px solid var(--borda);padding-top:7px}',
'.comit-rodape b{color:var(--texto-2);font-weight:650}',
'.lin{display:grid;grid-template-columns:minmax(200px,2.6fr) repeat(5,minmax(62px,.7fr)) minmax(250px,2.6fr);',
'gap:12px;align-items:center;padding:9px 10px}',
'.lin .n{text-align:right;font-variant-numeric:tabular-nums}',
'.lin.cab{font-size:11.5px;font-weight:600;color:var(--texto-3);border-bottom:1px solid var(--borda);padding-top:0}',
'button.lin{font:inherit;color:inherit;text-align:left;width:100%;background:none;border:0;border-bottom:1px solid var(--borda);',
'cursor:pointer;border-radius:0;transition:opacity .15s ease}',
'button.lin:last-child{border-bottom:0}',
'button.lin:hover{background-color:var(--acento-veu)}',
'button.lin:focus-visible{outline:2px solid var(--acento);outline-offset:-2px}',
'button.lin.marcada{background-color:var(--acento-veu);box-shadow:inset 3px 0 0 var(--acento-cheio)}',
'button.lin.luz-sobe{background-image:radial-gradient(320px 70px at 0% 50%,color-mix(in srgb,var(--positivo) 22%,transparent),transparent 75%)}',
'button.lin.luz-desce{background-image:radial-gradient(320px 70px at 0% 50%,color-mix(in srgb,var(--negativo) 22%,transparent),transparent 75%)}',
'button.comit.luz-sobe .r-arco,button.comit.luz-sobe .s-linha{stroke:var(--positivo)}',
'button.comit.luz-sobe .s-area,button.comit.luz-sobe .s-hoje{fill:var(--positivo)}',
'button.comit.luz-desce .r-arco,button.comit.luz-desce .s-linha{stroke:var(--negativo)}',
'button.comit.luz-desce .s-area,button.comit.luz-desce .s-hoje{fill:var(--negativo)}',
'button.lin.luz-sobe .termo .trilho i{background:var(--positivo)}',
'button.lin.luz-desce .termo .trilho i{background:var(--negativo)}',
'button.lin.apagado{opacity:.5}button.lin.apagado:hover{opacity:.85}',
'.c-nome{min-width:0}.c-nome b{display:block;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.termo{display:grid;grid-template-columns:minmax(60px,1fr) 52px 84px;align-items:center;gap:10px;min-width:0}',
'.termo .trilho{height:8px;border-radius:4px;min-width:0}',
'.termo .pc{font-weight:700;text-align:right}.termo .de{font-size:11px;white-space:nowrap;text-align:right}',
'.lista-ev .clique{font-size:11.5px}',
'.lista-ev > .rolo-ev{padding:0 18px 12px}',
'.lin.lin-m{grid-template-columns:minmax(180px,2.2fr) minmax(92px,.8fr) repeat(5,minmax(50px,.6fr)) minmax(200px,2fr) minmax(80px,.8fr) minmax(56px,.6fr)}',
'.lin.cab .n button.ord{flex-direction:row-reverse}.lin.cab button.ord{text-align:inherit;white-space:normal}',
'.lin-m .aj{white-space:nowrap}.lin-m .aj b{font-weight:700}',
'.tag-aj{background:var(--acento-veu);color:var(--texto)}',
'@media(max-width:600px){.topo-acoes .rot-ind{display:none}}',
'[data-tema="escuro"] input.ctrl[type="date"]{color-scheme:dark}',
'input.ctrl[type="date"]{width:100%;min-width:0}',
'@media (max-width:900px){.rolo-ev .cab{display:none}',
'.lin,.lin.lin-m{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 10px}',
'.lin .c-nome,.lin .termo{grid-column:1 / -1}.lin .termo{order:-1}.lin .c-nome{order:-2}',
'.lin .n{text-align:left;font-weight:650}.lin .n::before{content:attr(data-r);display:block;font-size:10.5px;font-weight:500;color:var(--texto-3)}}',
'@media (max-width:620px){.g-comit{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:86%;',
'overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}.g-comit > .comit{scroll-snap-align:start}',
'button.cartao.comit > .comit-meio{grid-template-columns:1fr}}',
'.seg{display:inline-flex;padding:2px;gap:2px;border-radius:var(--r-p);background:var(--superficie-2);border:1px solid var(--borda)}',
'.seg button{font:inherit;font-size:12px;font-weight:600;color:var(--texto-2);background:transparent;border:0;',
'border-radius:8px;padding:5px 10px;cursor:pointer}',
'.seg button[aria-pressed="true"]{background:var(--acento);color:var(--superficie)}',
'.seg button:focus-visible{outline:2px solid var(--acento);outline-offset:1px}',
'.cartao-topo{flex-wrap:wrap}',
'button.ord{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;display:inline-flex;gap:4px;',
'align-items:center;white-space:nowrap;text-align:inherit}',
'button.ord.at{color:var(--texto)}button.ord:focus-visible{outline:2px solid var(--acento);outline-offset:2px}',
'.seta-ord{font-size:9px;min-width:8px}th.n button.ord{flex-direction:row-reverse}',
'.rolo.alto{max-height:640px;overflow:auto}',
'table.dens thead th{text-align:left}table.dens tbody td{text-align:left}',
'table.dens td.n,table.dens th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
'table.dens a{color:var(--texto);text-decoration:underline;text-underline-offset:2px}',
'.dim{color:var(--texto-3)}.sub{display:block;font-size:11px}',
'.farol{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;vertical-align:1px}',
'.farol.sem{background:var(--negativo)}.farol.abaixo{background:var(--farol-abaixo)}.farol.atingiu{background:var(--positivo)}',
'td.c-vmv{min-width:110px}.vmv{display:inline-flex;align-items:center;gap:8px;justify-content:flex-end;width:100%}',
'.vmv .trilho{width:56px;flex:none}.vmv.ok .trilho i{background:var(--positivo)}',
'.mais{display:block;margin:12px auto 0}',
'.busca{max-width:260px}',
'.legenda{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--texto-2);margin:0 0 8px}',
'.amostra{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}',
'.amostra.traco{height:3px;border-radius:2px;vertical-align:2px;width:14px}',
'.graf .serie-a,.amostra.serie-a{fill:var(--acento-cheio);background:var(--acento-cheio)}',
'.graf .serie-b,.amostra.serie-b{fill:var(--serie-2);background:var(--serie-2)}',
'.graf .linha-kpi{fill:none;stroke:var(--texto);stroke-width:2.25;stroke-linejoin:round;stroke-linecap:round}',
'.graf .ponto-kpi{fill:var(--texto)}.amostra.linha-kpi{background:var(--texto)}',
'.graf .linha-meta{fill:none;stroke:var(--texto-2);stroke-width:1.75;stroke-dasharray:5 4;stroke-linecap:round}',
'.amostra.linha-meta{background:repeating-linear-gradient(90deg,var(--texto-2) 0 5px,transparent 5px 8px)}',
'.graf .eixo-p{fill:var(--texto-2)}',
'.graf .linha-grade.forte{stroke:var(--borda-forte)}',
'.graf .linha{fill:none;stroke-width:2.25;stroke-linejoin:round;stroke-linecap:round}',
'.graf .rot-p text{font-size:10.5px;font-weight:700;fill:var(--texto);font-variant-numeric:tabular-nums;pointer-events:none}',
'.graf .rot-p rect{pointer-events:none;fill-opacity:.28;stroke:none}',
'.graf .rot-p.s-ac rect{fill:var(--texto)}.graf .rot-p.s-of rect{fill:var(--acento-cheio)}.graf .rot-p.s-co rect{fill:var(--positivo)}',
'.graf .linha.s-ac{stroke:var(--texto)}.graf .ponto.s-ac,.amostra.s-ac{fill:var(--texto);background:var(--texto)}',
'.graf .linha.s-of{stroke:var(--acento-cheio)}.graf .ponto.s-of,.amostra.s-of{fill:var(--acento-cheio);background:var(--acento-cheio)}',
'.graf .linha.s-co{stroke:var(--positivo)}.graf .ponto.s-co,.amostra.s-co{fill:var(--positivo);background:var(--positivo)}',
'.graf .alvo{fill:transparent;cursor:default}.graf .alvo:hover,.graf .alvo:focus{fill:var(--acento-veu);outline:none}',
'.caixa-g{width:100%;min-height:280px}.caixa-g > svg{display:block;width:100%;height:auto}',
'.tot{display:flex;gap:18px;flex-wrap:wrap;font-size:12px;color:var(--texto-2);margin-top:10px}',
'.tot b{color:var(--texto);font-weight:650;margin-left:4px}',
'.aba{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:41;display:flex;flex-direction:column;',
'align-items:center;gap:6px;padding:14px 7px;border-radius:0 var(--r-m) var(--r-m) 0;border:var(--cartao-borda);',
'border-left:0;background:var(--superficie);color:var(--texto);box-shadow:var(--sombra);cursor:pointer;font:inherit}',
'.aba:hover{color:var(--acento);border-color:var(--borda-forte)}',
'.aba svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round}',
'.aba .rot{writing-mode:vertical-rl;font-size:11.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}',
'.aba .n{min-width:18px;height:18px;border-radius:9px;background:var(--acento);color:var(--superficie);',
'font-size:11px;font-weight:700;line-height:18px;text-align:center}',
'.gaveta{position:fixed;left:0;top:0;bottom:0;z-index:42;width:min(380px,92vw);overflow:auto;padding:14px;',
'transform:translateX(-102%);transition:transform .18s ease;background:var(--fundo)}',
'.gaveta.aberta{transform:none}',
'.veu{position:fixed;inset:0;z-index:41;background:rgba(4,6,12,.45)}',
'.fechar{margin-left:auto;background:none;border:0;padding:0 4px;font-size:20px;line-height:1;color:var(--texto-3);cursor:pointer}',
'.fechar:hover{color:var(--texto)}',
'.filtros{display:grid;gap:12px;grid-template-columns:1fr}',
'.fg label,.fg .rot-fg{display:block;font-size:12px;font-weight:600;color:var(--texto-2);margin-bottom:4px}',
'.fg select,.fg button{width:100%}',
'.fg2{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
'.nota{font-size:12px;color:var(--texto-2);margin-top:14px;line-height:1.5}',
'.nota-ac{font-size:12px;color:var(--texto-2);margin:10px 0 0;line-height:1.5}',
'.aviso-txt{color:var(--farol-abaixo)}',
'.area{padding-left:52px}',
'@media(max-width:620px){.area{padding-left:12px}.aba{top:auto;bottom:16px;transform:none;flex-direction:row}',
'.aba .rot{writing-mode:horizontal-tb}.busca{max-width:none;width:100%}}',
':root{--reat:#00937F}[data-tema="escuro"]{--reat:#3CC7B4}',
'.bc-nov{fill:var(--acento-cheio)}.bc-rea{fill:var(--reat)}.bc-cin{fill:var(--serie-2)}.bc-ven{fill:var(--positivo)}',
'.bc-sel{fill:var(--acento-veu);fill-opacity:.55}',
'.amostra.bc-nov{background:var(--acento-cheio)}.amostra.bc-rea{background:var(--reat)}.amostra.bc-cin{background:var(--serie-2)}.amostra.bc-ven{background:var(--positivo)}',
'.rot-b{fill:var(--texto);font-size:10.5px;font-weight:650;font-variant-numeric:tabular-nums}',
'#g-dia-c .alvo{cursor:pointer}',
'#v-cli{display:flex;flex-direction:column;gap:var(--gap)}#v-cli[hidden]{display:none}',
'.g2i{display:grid;gap:var(--gap);grid-template-columns:repeat(2,minmax(0,1fr))}',
'.g3c{display:grid;gap:var(--gap);grid-template-columns:repeat(3,minmax(0,1fr))}',
'@media(max-width:1100px){.g3c{grid-template-columns:1fr}}@media(max-width:900px){.g2i{grid-template-columns:1fr}}',
'.g-cons{display:grid;gap:var(--gap);grid-template-columns:minmax(0,2fr) minmax(0,1fr)}.g-cons[hidden]{display:none}',
'@media(max-width:900px){.g-cons{grid-template-columns:1fr}}',
'.cons-lista{display:flex;flex-direction:column;gap:4px}',
'button.cons-linha{display:grid;grid-template-columns:150px minmax(0,1fr);column-gap:12px;align-items:center;width:100%;padding:6px 8px;border:1px solid transparent;border-radius:8px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}',
'button.cons-linha:hover,button.cons-linha:focus-visible{background:var(--acento-veu);outline:none}',
'button.cons-linha.sel{border-color:var(--acento-cheio);background:var(--acento-veu)}button.cons-linha.apaga{opacity:.45}',
'button.cons-fora{margin-top:6px;padding:8px;border:1px dashed var(--borda);border-radius:8px;background:none;color:var(--texto-2);font:inherit;font-size:12.5px;text-align:left;cursor:pointer}',
'button.cons-fora b{color:var(--texto);margin-right:4px}button.cons-fora .num{color:var(--texto);font-weight:650}',
'button.cons-fora:hover,button.cons-fora:focus-visible{background:var(--acento-veu);outline:none}button.cons-fora.sel{border-style:solid;border-color:var(--acento-cheio)}button.cons-fora.apaga{opacity:.45}',
'.cons-nome{font-size:13px;font-weight:600;color:var(--texto);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
'.cons-barras{display:flex;flex-direction:column;gap:2px}.cons-b{display:grid;grid-template-columns:minmax(0,1fr) 48px;align-items:center;column-gap:8px}',
'.cons-t{display:block;min-width:0}.cons-f{display:block;height:8px;min-width:2px;border-radius:0 3px 3px 0}',
'.cons-f.s-ac{background:var(--texto)}.cons-f.s-of{background:var(--acento-cheio)}.cons-f.s-co{background:var(--positivo)}',
'.cons-b b{font-size:11.5px;font-weight:650;color:var(--texto-2);text-align:right}',
'.cart-quem{margin:0 0 6px;text-align:center;font-size:13px;font-weight:650;color:var(--texto)}',
'.cart-g{flex:1;display:flex;align-items:center;justify-content:center}.rosca.rosca-g{width:min(100%,190px)}',
'.rosca-g .r-fundo,.rosca-g .r-arco{stroke-width:12}.rosca-g .r-pc{font-size:22px}',
'.cart-num{display:flex;justify-content:center;gap:22px;margin-top:10px;font-size:12px;color:var(--texto-2);text-align:center}',
'.cart-num b{display:block;font-size:17px;font-weight:700;color:var(--texto)}',
'.c-flex{display:flex;flex-direction:column}.funil-g{flex:1;display:flex;justify-content:center;align-items:center}',
'.funil-svg{max-width:640px}.funil-svg .f-rot{fill:var(--texto);font-size:13px;font-weight:600}',
'.funil-svg .f-pc{fill:var(--texto);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}',
'.funil-svg .f-forma{fill:color-mix(in srgb,var(--acento-cheio) 20%,transparent);stroke:color-mix(in srgb,var(--acento-cheio) 45%,transparent);stroke-width:1;stroke-linejoin:round}',
'[data-tema="escuro"] .funil-svg .f-forma{fill:rgba(255,255,255,.09);stroke:rgba(255,255,255,.2)}',
'.funil-svg .f-forma:hover,.funil-svg .f-forma:focus{fill:color-mix(in srgb,var(--acento-cheio) 30%,transparent);outline:none}',
'.funil-svg .f-txt{fill:var(--texto);font-size:13px;font-weight:650;font-variant-numeric:tabular-nums;pointer-events:none}',
'.funil-svg .f-conv{fill:var(--texto-3);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}',
'.reg-lista{flex:1;display:flex;flex-direction:column;justify-content:center;gap:12px}',
'.reg-linha{display:grid;grid-template-columns:112px minmax(0,1fr) auto;column-gap:10px;row-gap:5px;align-items:center}',
'.reg-nome{font-size:13px;font-weight:600;color:var(--texto)}.reg-trilho{display:block;min-width:0}',
'.reg-barra{display:flex;gap:2px;height:22px;min-width:3px}',
'.reg-seg{flex-basis:0;min-width:3px;background:var(--acento-cheio);display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap;font-size:11px;font-weight:700;color:var(--superficie);cursor:default}',
'.reg-barra > .reg-seg:last-child{border-radius:0 4px 4px 0}.reg-seg:hover,.reg-seg:focus{filter:brightness(1.12);outline:none}',
'.reg-val{font-size:13px;color:var(--texto);text-align:right;white-space:nowrap}.reg-val .dim{font-size:12px}',
'.reg-leg{grid-column:2 / 4;display:flex;flex-wrap:wrap;gap:3px 12px;font-size:11.5px;color:var(--texto-2)}',
'.reg-uf{white-space:nowrap}.reg-uf b{color:var(--texto);font-weight:650}',
'.coorte{overflow-x:auto}.coorte table{min-width:860px}.coorte th.grp{border-left:1px solid var(--borda)}',
'.coorte td.ini,.coorte th.ini{border-left:1px solid var(--borda)}.coorte td{font-variant-numeric:tabular-nums}',
'.coorte td.n,.coorte th.n{text-align:right}.coorte td.z{color:var(--texto-3)}.coorte tr.sel td{background:var(--acento-veu)}',
'.ast{color:var(--farol-abaixo);font-weight:700}',
'.comit-st .lin-nr{border-top:1px solid var(--borda);padding-top:3px}',
'.sub-sec{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--texto-2);margin:8px 2px -4px}',
'.sub-sec .dim{text-transform:none;letter-spacing:0;font-weight:500;margin-left:8px}',
'@media (prefers-reduced-motion:reduce){.gaveta{transition:none}}'
].join('');
const ICONE = {
evento: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
veiculo: '<path d="M3 13l2-5a2 2 0 012-1h10a2 2 0 012 1l2 5v5h-3M6 18H3v-5h18"/><circle cx="7.5" cy="16.5" r="1.5"/><circle cx="16.5" cy="16.5" r="1.5"/>',
relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
vendido: '<path d="M20 6L9 17l-5-5"/>',
removido: '<circle cx="12" cy="12" r="9"/><path d="M8 8l8 8M16 8l-8 8"/>',
naovendido: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
oferta: '<path d="M12 3v18M17 7H9.5a3 3 0 000 6h5a3 3 0 010 6H6"/>',
alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
filtros: '<path d="M3 5h18M6 12h12M10 19h4"/>',
gloss: '<path d="M4 19V5a2 2 0 012-2h13v18H6a2 2 0 01-2-2z"/><path d="M4 19a2 2 0 012-2h13"/>',
volta: '<path d="M3 12a9 9 0 103-6.7L3 8"/><path d="M3 3v5h5"/>',
funil: '<path d="M3 4h18l-7 9v6l-4 2v-8z"/>',
mapa: '<path d="M12 21s-7-6.1-7-11a7 7 0 0114 0c0 4.9-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
raio: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'
};
function calculaVeicMes(D, F) {
F = F || {};
const M = D.mes;
const vazio = (x) => x === undefined || x === null || x === '';
const ref = vazio(F.mes) ? M.meses.length - 1 : Number(F.mes);
const o = { ref: ref, linhas: [] };
if (!M._pv) M._pv = [];
const pares = (e) => M._pv[e] || (M._pv[e] = M.pv[e] ? M.pv[e].split(',').map((s) => s.split('.').map((x) => (x === '' ? null : parseInt(x, 36)))) : []);
const noMes = (e) => M.eventos[e][3] <= ref && ref <= M.eventos[e][4];
const ev = vazio(F.ev) ? -1 : Number(F.ev);
const c = vazio(F.comit) ? -1 : Number(F.comit);
const nEv = {};
M.eventos.forEach((e, i) => { if (noMes(i)) pares(i).forEach((r) => { nEv[r[0]] = (nEv[r[0]] || 0) + 1; }); });
M.eventos.forEach((e, i) => {
if (!noMes(i) || (ev >= 0 && i !== ev) || !evPassaF(e, F)) return;
pares(i).forEach((r) => {
if (ev < 0 && !((r[11] >> ref) & 1)) return;
if ((c >= 0 && r[1] !== c) || (!vazio(F.cat) && M.veics[r[0]][7] !== F.cat)) return;
const vv = M.veics[r[0]];
const sv = String(e[2]).slice(0, 7) > M.meses[ref] && [2, 3, 7].indexOf(r[2]) >= 0;
const vend = !sv && r[9] !== null;
let farol = 'sem';
if (r[8] !== null) farol = r[3] !== null && r[8] >= r[3] ? 'atingiu' : 'abaixo';
o.linhas.push({
m: 1, v: r[0], nome: [vv[0], vv[1], vv[2]].filter((x) => x).join(' ') || '(sem modelo)',
ev: i, n_ev: nEv[r[0]], comit: r[1], status: sv ? 1 : r[2],
acessos: r[5], lances: r[6], ofertantes: r[7], maior: r[8], vmv: r[3], fipe: r[4],
pvmv: r[8] !== null && r[3] ? r[8] / r[3] : null,
pfipe: r[8] !== null && r[4] ? r[8] / r[4] : null,
vendido: vend, sv: sv, comprador: sv ? null : r[9], venda: sv ? null : r[10], estreia: vv[5], farol: farol
});
});
});
return o;
}
return [{ json: { CSS_TEMA: CSS_TEMA, LOGO: LOGO, CSS_PAINEL: CSS_PAINEL, ICONE: ICONE, VEIC: calculaVeicMes.toString() } }];
` }
  }
});

const pecasPagina = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Peças da Página',
    position: [448, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `function TXT() {/*function APP(D, LOGO) {
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s === null || s === undefined ? '' : s)
.split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split('"').join('&quot;');
const nf = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('pt-BR'));
const rs = (n) => (n === null || n === undefined ? '—' : 'R$ ' + Math.round(n).toLocaleString('pt-BR'));
const pc = (x) => (x === null || x === undefined ? '—' : (100 * x).toFixed(1).replace('.', ',') + '%');
const pc0 = (x) => (x === null || x === undefined ? '—' : Math.round(100 * x) + '%');
const dt = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(2, 4) + ' ' + s.slice(11, 16) : '—');
const P0 = Date.UTC(Number(D.piso_dia.slice(0, 4)), Number(D.piso_dia.slice(5, 7)) - 1, Number(D.piso_dia.slice(8, 10)));
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dataDia = (d) => new Date(P0 + d * 86400000);
const rotDia = (d) => { const x = dataDia(d); return String(x.getUTCDate()).padStart(2, '0') + '/' + String(x.getUTCMonth() + 1).padStart(2, '0'); };
const rotDiaLongo = (d) => SEMANA[dataDia(d).getUTCDay()] + ' ' + rotDia(d);
const FAROL = { sem: 'Sem oferta', abaixo: 'Oferta abaixo do VMV', atingiu: 'VMV atingido' };
const KPI = {
acesso: { nome: 'Com acesso', linha: '% com acesso' },
oferta: { nome: 'Com oferta', linha: '% com oferta' },
venda: { nome: 'Vendidos', linha: '% vendidos' }
};
const tagStatus = (st) => {
const nome = D.status_nome[st] || ('status ' + st);
let cls = '';
if ([2, 3, 7].indexOf(st) >= 0) cls = 'ok';
else if (st === 11 || st === 10 || st === 8) cls = 'ruim';
else if ([14, 15, 18].indexOf(st) >= 0) cls = 'atencao';
return '<span class="tag ' + cls + '">' + esc(nome) + '</span>';
};
const trilho = (x, m) => '<span class="trilho" aria-hidden="true"><i style="width:' +
(x === null ? 0 : Math.max(0, Math.min(100, 100 * x))).toFixed(1) + '%"></i>' +
(m === null || m === undefined ? '' : '<b class="marca-meta" style="left:' + Math.max(0, Math.min(99, 100 * m)).toFixed(1) + '%"></b>') + '</span>';
const vvDe = (r) => (r.m ? D.mes.veics : D.veics)[r.v];
const evNome = (r) => (r.m ? D.mes.eventos[r.ev][0] : D.eventos[r.ev].nome);
const comNome = (r) => (r.comit < 0 ? '' : (r.m ? D.mes.comitentes : D.comitentes)[r.comit]);
const linkDe = (r) => {
const vv = vvDe(r);
const partes = [vv[0], vv[1], vv[2]].map((x) => String(x || '').trim());
if (!vv[6] || partes.some((p) => !p)) return null;
const wls = r.m ? D.mes.eventos[r.ev][5] : D.eventos[r.ev].wls;
const soC6 = wls.length > 0 && wls.every((w) => D.vitrine_c6.indexOf(w) >= 0);
return (soC6 ? 'https://compraveiculos.cars2you.com.br' : 'https://cars2you.com.br') +
'/anuncio/veiculo/' + partes.map((p) => encodeURIComponent(p.toLowerCase())).join('/') + '/' + vv[6];
};
const F = { wl: '', comit: '', cat: '', ev: '', resp: '', de: '', ate: '' };
const FILTROS = ['wl', 'comit', 'cat', 'ev', 'resp', 'de', 'ate'];
const CATEGORIAS = [['L', 'Leves (motos inclusive)'], ['P', 'Pesados'], ['E', 'Equipamentos'], ['N', 'Não informada']];
const EV_CATS = D.eventos.map(() => ({}));
D.negs.forEach((n) => { EV_CATS[n[0]][D.veics[n[1]][7]] = 1; });
const FM = { wl: '', comit: '', cat: '', mes: '', ev: '', resp: '', sit: '', ini_de: '', ini_ate: '', fim_de: '', fim_ate: '' };
const FILTROS_M = ['wl', 'comit', 'cat', 'mes', 'ev', 'resp', 'ini_de', 'ini_ate', 'fim_de', 'fim_ate'];
const DATAS_M = [['f-m-ini-de', 'ini_de'], ['f-m-ini-ate', 'ini_ate'], ['f-m-fim-de', 'fim_de'], ['f-m-fim-ate', 'fim_ate']];
const EV_CATS_M = D.mes.eventos.map(() => ({}));
D.mes.ev.forEach((r) => { EV_CATS_M[r[1]][r[3]] = 1; });
const VIS_M = { at: 'mes', lj: 'mes' };
let aba = 'dia';
let kpi = 'venda';
let modo = 'todos';
let busca = '';
const PASSO = 100;
const ordem = { veic: { k: 'lances', dir: -1 }, 'veic-m': { k: 'lances', dir: -1 }, 'lj-c': { k: 'pos', dir: 1 } };
const TABELAS = {};
function tabela(id, cols, linhas) {
const lim = TABELAS[id] ? TABELAS[id].lim : PASSO;
TABELAS[id] = { cols: cols, linhas: linhas, lim: lim };
desenhaTabela(id);
}
function ordena(id) {
const t = TABELAS[id];
const o = ordem[id];
const col = t.cols.find((c) => c.k === o.k) || t.cols[0];
const val = (r) => (col.v ? col.v(r) : r[col.k]);
const idx = t.linhas.map((r, i) => [r, i]);
idx.sort((a, b) => {
const x = val(a[0]);
const y = val(b[0]);
const vx = x === null || x === undefined;
const vy = y === null || y === undefined;
if (vx || vy) return vx === vy ? a[1] - b[1] : (vx ? 1 : -1);
if (x === y) return a[1] - b[1];
if (typeof x === 'string') return o.dir * x.localeCompare(y);
return o.dir * (x < y ? -1 : 1);
});
return idx;
}
function desenhaTabela(id) {
const t = TABELAS[id];
const o = ordem[id];
const idx = ordena(id);
$('#th-' + id).innerHTML = t.cols.map((c) => {
const at = c.k === o.k;
return '<th class="' + (c.n ? 'n' : '') + '"' + (at ? ' aria-sort="' + (o.dir > 0 ? 'ascending' : 'descending') + '"' : '') + '>' +
'<button type="button" class="ord' + (at ? ' at' : '') + '" data-t="' + id + '" data-k="' + c.k + '">' +
esc(c.t) + '<span class="seta-ord" aria-hidden="true">' + (at ? (o.dir > 0 ? '▲' : '▼') : '') + '</span></button></th>';
}).join('');
const vis = idx.slice(0, t.lim);
$('#tb-' + id).innerHTML = vis.length
? vis.map((p) => '<tr>' + t.cols.map((c) => '<td class="' + (c.n ? 'n' : '') + (c.cls ? ' ' + c.cls : '') + '">' +
(c.h ? c.h(p[0]) : esc(p[0][c.k])) + '</td>').join('') + '</tr>').join('')
: '<tr><td colspan="' + t.cols.length + '" class="dim">Nada neste recorte.</td></tr>';
const resta = idx.length - vis.length;
const b = $('#mais-' + id);
b.hidden = resta <= 0;
b.textContent = 'Mostrar mais ' + nf(Math.min(PASSO, resta)) + ' · ' + nf(vis.length) + ' de ' + nf(idx.length);
}
document.addEventListener('click', (ev) => {
const b = ev.target.closest('button.ord[data-t]');
if (!b) return;
const id = b.getAttribute('data-t');
const k = b.getAttribute('data-k');
const t = TABELAS[id];
const c = t.cols.find((x) => x.k === k);
if (ordem[id].k === k) ordem[id].dir = -ordem[id].dir;
else { ordem[id].k = k; ordem[id].dir = c.n && !c.asc ? -1 : 1; }
desenhaTabela(id);
});
['veic', 'veic-m', 'lj-c'].forEach((id) => $('#mais-' + id).addEventListener('click', () => {
TABELAS[id].lim += PASSO;
desenhaTabela(id);
}));
const dica = $('#dica-g');
function mostraDica(alvo, html) {
dica.innerHTML = html;
dica.hidden = false;
const r = alvo.getBoundingClientRect();
const w = dica.offsetWidth;
let x = r.left + r.width / 2 - w / 2;
x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
let y = r.top - dica.offsetHeight - 8;
if (y < 8) y = r.bottom + 8;
dica.style.left = x + 'px';
dica.style.top = y + 'px';
}
const escondeDica = () => { dica.hidden = true; };
['mouseover', 'focusin'].forEach((tipo) => document.addEventListener(tipo, (ev) => {
const a = ev.target.closest ? ev.target.closest('[data-dica]') : null;
if (a) mostraDica(a, a.getAttribute('data-dica'));
}));
['mouseout', 'focusout'].forEach((tipo) => document.addEventListener(tipo, (ev) => {
const a = ev.target.closest ? ev.target.closest('[data-dica]') : null;
if (a) escondeDica();
}));
window.addEventListener('scroll', escondeDica, { passive: true });
const ALT_G = 280;
const passoRedondo = (topo) => {
const p = Math.pow(10, Math.floor(Math.log(Math.max(1, topo)) / Math.LN10)) / 10;
return Math.max(1, [1, 2, 5, 10, 20, 50].map((m) => m * p).find((c) => topo / c <= 5) || p * 100);
};
const largura = (alvo) => Math.max(300, Math.round(alvo.getBoundingClientRect().width) || 960);
const eixoX = (s, grupos, esq, slot, base, ALT) => {
const cadaX = Math.max(1, Math.ceil(grupos.length / Math.max(1, Math.floor(slot * grupos.length / 44))));
grupos.forEach((g, i) => {
if (i % cadaX === 0) {
s.push('<text class="eixo" x="' + (esq + i * slot + slot / 2).toFixed(1) + '" y="' + (ALT - 6) + '" text-anchor="middle">' + esc(g.rot) + '</text>');
}
});
s.push('<line class="linha-grade forte" x1="' + esq + '" x2="' + (esq + slot * grupos.length).toFixed(1) + '" y1="' + base + '" y2="' + base + '"/>');
};
function combo(alvo, grupos) {
const W = largura(alvo);
const n = grupos.length;
if (!n) { alvo.innerHTML = '<p class="dim">Nenhum dia no período.</p>'; return; }
const esq = 44;
const dir = 44;
const topo = 12;
const base = ALT_G - 24;
const slot = (W - esq - dir) / n;
const barra = Math.max(3, Math.min(28, slot * 0.62));
const topoV = Math.max(1, Math.max.apply(null, grupos.map((g) => g.a + g.b)));
const passo = passoRedondo(topoV);
const topoN = Math.ceil(topoV / passo) * passo;
const maxP = Math.max(0.005, Math.max.apply(null, grupos.map((g) => Math.max(g.p === null ? 0 : g.p,
g.m === null || g.m === undefined ? 0 : g.m))) * 1.08);
const passoP = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25].find((p) => Math.ceil(maxP / p) <= 5) || 0.25;
const marcasP = Math.max(2, Math.ceil(maxP / passoP));
const topoP = Math.min(1, passoP * marcasP);
const hN = (v) => (base - topo) * v / topoN;
const yP = (p) => base - (base - topo) * p / topoP;
const s = ['<svg class="graf" viewBox="0 0 ' + W + ' ' + ALT_G + '" width="' + W + '" height="' + ALT_G + '" role="img" aria-label="' + esc(alvo.getAttribute('data-rot')) + '">'];
for (let v = passo; v <= topoN; v += passo) {
const y = base - hN(v);
s.push('<line class="linha-grade" x1="' + esq + '" x2="' + (W - dir) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>' +
'<text class="eixo" x="' + (esq - 6) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + nf(v) + '</text>');
}
for (let p = passoP; p <= topoP + 1e-9; p += passoP) {
s.push('<text class="eixo eixo-p" x="' + (W - dir + 6) + '" y="' + (yP(p) + 3.5).toFixed(1) + '">' + pc0(p) + '</text>');
}
s.push('<text class="eixo" x="' + (esq - 6) + '" y="' + (base + 3.5) + '" text-anchor="end">0</text>');
eixoX(s, grupos, esq, slot, base, ALT_G);
const pontos = [];
grupos.forEach((g, i) => {
const x0 = esq + i * slot;
const x = x0 + (slot - barra) / 2;
const ha = hN(g.a);
const hb = hN(g.b);
const r = Math.min(3, barra / 2);
if (ha > 0) s.push('<rect class="serie-b" x="' + x.toFixed(1) + '" y="' + (base - ha).toFixed(1) + '" width="' + barra.toFixed(1) + '" height="' + ha.toFixed(1) + '"' + (hb > 0 ? '' : ' rx="' + r + '"') + '/>');
if (hb > 0) s.push('<rect class="serie-a" x="' + x.toFixed(1) + '" y="' + (base - ha - hb).toFixed(1) + '" width="' + barra.toFixed(1) + '" height="' + hb.toFixed(1) + '" rx="' + r + '"/>');
if (g.p !== null) pontos.push([x0 + slot / 2, yP(g.p)]);
else pontos.push(null);
});
let d = '';
pontos.forEach((p, i) => {
if (!p) return;
d += (i && pontos[i - 1] ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
});
const temM = (g) => g && g.m !== null && g.m !== undefined;
let dm = '';
grupos.forEach((g, i) => {
if (!temM(g)) return;
const x = esq + i * slot + slot / 2;
const y = yP(g.m).toFixed(1);
dm += (temM(grupos[i - 1]) ? 'L' + x.toFixed(1) : 'M' + (x - slot * 0.35).toFixed(1)) + ' ' + y;
if (!temM(grupos[i + 1])) dm += 'L' + (x + slot * 0.35).toFixed(1) + ' ' + y;
});
if (dm) s.push('<path class="linha-meta" d="' + dm + '"/>');
if (d) s.push('<path class="linha-kpi" d="' + d + '"/>');
pontos.forEach((p) => { if (p) s.push('<circle class="ponto-kpi" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3"/>'); });
grupos.forEach((g, i) => {
s.push('<rect class="alvo" x="' + (esq + i * slot).toFixed(1) + '" y="' + topo + '" width="' + slot.toFixed(1) + '" height="' + (base - topo + 22) +
'" tabindex="0" data-dica="' + esc(g.dica) + '"/>');
});
alvo.innerHTML = s.join('') + '</svg>';
}
function linhas(alvo, grupos, series) {
const W = largura(alvo);
const n = grupos.length;
if (!n) { alvo.innerHTML = '<p class="dim">Nenhum dia no período.</p>'; return; }
const ALT_R = 15;
const largRot = (v) => String(nf(v)).length * 6.4 + 10;
const maiorRot = Math.max.apply(null, grupos.map((g) => Math.max.apply(null, series.map((se) => largRot(g[se.k])))));
const comRotulo = (W - 16) / n >= maiorRot + 2;
const esq = comRotulo ? 8 : 44;
const dir = comRotulo ? 8 : 12;
const topo = comRotulo ? ALT_R + 8 : 12;
const base = ALT_G - 24;
const slot = (W - esq - dir) / n;
const topoV = Math.max(1, Math.max.apply(null, grupos.map((g) => Math.max.apply(null, series.map((se) => g[se.k])))));
const passo = passoRedondo(topoV);
const topoN = comRotulo ? topoV : Math.ceil(topoV / passo) * passo;
const y = (v) => base - (base - topo) * v / topoN;
const s = ['<svg class="graf" viewBox="0 0 ' + W + ' ' + ALT_G + '" width="' + W + '" height="' + ALT_G + '" role="img" aria-label="' + esc(alvo.getAttribute('data-rot')) + '">'];
if (!comRotulo) {
for (let v = passo; v <= topoN; v += passo) {
s.push('<line class="linha-grade" x1="' + esq + '" x2="' + (W - dir) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/>' +
'<text class="eixo" x="' + (esq - 6) + '" y="' + (y(v) + 3.5).toFixed(1) + '" text-anchor="end">' + nf(v) + '</text>');
}
s.push('<text class="eixo" x="' + (esq - 6) + '" y="' + (base + 3.5) + '" text-anchor="end">0</text>');
}
eixoX(s, grupos, esq, slot, base, ALT_G);
series.forEach((se) => {
const pts = grupos.map((g, i) => [esq + i * slot + slot / 2, y(g[se.k])]);
s.push('<path class="linha ' + se.cls + '" d="' + pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('') + '"/>');
if (n <= 45) pts.forEach((p) => s.push('<circle class="ponto ' + se.cls + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.5"/>'));
});
if (comRotulo) {
grupos.forEach((g, i) => {
const x = esq + i * slot + slot / 2;
const rs = series.map((se) => ({ se: se, v: g[se.k], c: y(g[se.k]) - ALT_R / 2 - 4 }))
.sort((p, q) => p.c - q.c);
rs.forEach((r, j) => {
r.c = Math.max(r.c, ALT_R / 2 + 1);
if (j && r.c - rs[j - 1].c < ALT_R + 1) r.c = rs[j - 1].c + ALT_R + 1;
});
const sobra = rs.length ? rs[rs.length - 1].c + ALT_R / 2 - base : 0;
if (sobra > 0) rs.forEach((r) => { r.c -= sobra; });
rs.forEach((r) => {
const w = largRot(r.v);
s.push('<g class="rot-p ' + r.se.cls + '"><rect x="' + (x - w / 2).toFixed(1) + '" y="' + (r.c - ALT_R / 2).toFixed(1) + '" width="' + w.toFixed(1) +
'" height="' + ALT_R + '" rx="4"/><text x="' + x.toFixed(1) + '" y="' + (r.c + 3.6).toFixed(1) + '" text-anchor="middle">' + nf(r.v) + '</text></g>');
});
});
}
grupos.forEach((g, i) => {
const txt = '<b>' + esc(g.longo) + '</b>' + series.map((se) => '<br><span class="amostra ' + se.cls + '"></span>' +
esc(se.nome) + ': ' + nf(g[se.k])).join('');
s.push('<rect class="alvo" x="' + (esq + i * slot).toFixed(1) + '" y="0" width="' + slot.toFixed(1) + '" height="' + (base + 22) +
'" tabindex="0" data-dica="' + esc(txt) + '"/>');
});
alvo.innerHTML = s.join('') + '</svg>';
}
function opcoes(id, lista, rotTodos, atual) {
const el = $('#' + id);
el.innerHTML = '<option value="">' + esc(rotTodos) + '</option>' + lista.map((o) =>
'<option value="' + esc(o[0]) + '"' + (o[0] === atual ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('');
el.value = lista.some((o) => o[0] === atual) ? atual : '';
return el.value;
}
const estado = (e) => (D.agora < e.ini ? 'agendado' : D.agora <= e.fim ? 'em andamento' : 'encerrado');
function montaFiltros() {
F.wl = opcoes('f-wl', D.canais.map((c) => [String(c[0]), c[1] + ' (' + c[0] + ')']), 'Todos os canais', F.wl);
F.comit = opcoes('f-comit', D.comitentes.map((c, i) => [String(i), c]), 'Todos os comitentes', F.comit);
F.cat = opcoes('f-cat', CATEGORIAS, 'Todas as categorias', F.cat);
const evs = [];
D.eventos.forEach((e, i) => {
if (F.wl && e.wls.indexOf(Number(F.wl)) < 0) return;
if (F.comit !== '' && e.comits.indexOf(Number(F.comit)) < 0) return;
if (F.cat !== '' && !EV_CATS[i][F.cat]) return;
evs.push([String(i), e.nome + ' · ' + estado(e)]);
});
F.ev = opcoes('f-ev', evs, 'Todos os eventos (' + nf(evs.length) + ')', F.ev);
F.resp = opcoes('f-resp', D.consultores.map((c, i) => [String(i), c]).concat([['nd', 'Não distribuído']]), 'Todos os responsáveis', F.resp);
$('#f-resp').closest('.fg').hidden = !D.consultores.length;
const dias = [];
for (let d = 0; d <= D.hoje; d++) dias.push([String(d), rotDiaLongo(d)]);
F.de = opcoes('f-de', dias, 'Desde ' + rotDia(0), F.de);
F.ate = opcoes('f-ate', dias.slice().reverse(), 'Até hoje (' + rotDia(D.hoje) + ')', F.ate);
}
function contaFiltros() {
const n = aba !== 'dia' ? FILTROS_M.filter((k) => FM[k] !== '' && (k !== 'resp' || aba === 'cli')).length : FILTROS.filter((k) => F[k] !== '').length;
const b = $('#aba-n');
b.textContent = n ? String(n) : '';
b.hidden = !n;
}
function gaveta(abre) {
$('#gaveta').className = abre ? 'gaveta aberta' : 'gaveta';
$('#veu').hidden = !abre;
$('#aba').setAttribute('aria-expanded', abre ? 'true' : 'false');
}
$('#aba').addEventListener('click', () => gaveta($('#gaveta').className.indexOf('aberta') < 0));
$('#fecha').addEventListener('click', () => gaveta(false));
$('#veu').addEventListener('click', () => gaveta(false));
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') gaveta(false); });
[['f-wl', 'wl'], ['f-comit', 'comit'], ['f-cat', 'cat'], ['f-ev', 'ev'], ['f-resp', 'resp'], ['f-de', 'de'], ['f-ate', 'ate']].forEach((p) => {
$('#' + p[0]).addEventListener('change', (ev) => {
F[p[1]] = ev.target.value;
if (p[1] === 'wl' || p[1] === 'comit' || p[1] === 'cat') montaFiltros();
if (TABELAS.veic) TABELAS.veic.lim = PASSO;
render();
});
});
$('#limpar').addEventListener('click', () => {
if (aba !== 'dia') {
FILTROS_M.forEach((k) => { FM[k] = ''; });
montaFiltrosMes();
renderAba();
return;
}
FILTROS.forEach((k) => { F[k] = ''; });
montaFiltros();
if (TABELAS.veic) TABELAS.veic.lim = PASSO;
render();
});
[['f-m-wl', 'wl'], ['f-m-comit', 'comit'], ['f-m-cat', 'cat'], ['f-m-mes', 'mes'], ['f-m-ev', 'ev'], ['f-m-resp', 'resp']].concat(DATAS_M).forEach((p) => {
$('#' + p[0]).addEventListener('change', (ev) => {
FM[p[1]] = ev.target.value;
if (p[1] !== 'ev' && p[1] !== 'resp') montaFiltrosMes();
renderAba();
});
});
$('#seg-sit').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-v]');
if (!b) return;
FM.sit = b.getAttribute('data-v');
montaFiltrosMes();
renderAba();
});
[['seg-vis-at', 'at'], ['seg-vis-lj', 'lj']].forEach((p) => {
$('#' + p[0]).addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-v]');
if (!b) return;
VIS_M[p[1]] = b.getAttribute('data-v');
alterna(p[0], VIS_M[p[1]]);
renderMes();
});
});
function alterna(id, valor) {
document.querySelectorAll('#' + id + ' button').forEach((b) =>
b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === valor)));
}
$('#seg-kpi').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-v]');
if (!b) return;
kpi = b.getAttribute('data-v');
alterna('seg-kpi', kpi);
redesenhaIndicador();
});
$('#seg-modo').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-v]');
if (!b) return;
modo = b.getAttribute('data-v');
alterna('seg-modo', modo);
redesenhaIndicador();
});
let esperaBusca = null;
let buscaM = '';
[['busca', 'veic'], ['busca-m', 'veic-m']].forEach((p) => $('#' + p[0]).addEventListener('input', (ev) => {
clearTimeout(esperaBusca);
esperaBusca = setTimeout(() => {
const q = ev.target.value.trim().toLowerCase();
if (TABELAS[p[1]]) TABELAS[p[1]].lim = PASSO;
if (p[1] === 'veic') { busca = q; desenhaVeiculos(); } else { buscaM = q; desenhaVeicMes(); }
}, 160);
}));
let R = null;
function desenhaAtivos() {
const novos = modo === 'novos';
const grupos = R.dias.map((g) => {
const base = novos ? g.novos : g.ativos;
const hit = novos ? g[kpi + '_n'] : g[kpi];
const linhaDia = (k2, nome) => {
const h = novos ? g[k2 + '_n'] : g[k2];
return '<br>' + esc(nome) + ': ' + nf(h) + ' (' + (base ? pc(h / base) : '—') + ')';
};
const m = metaDe(g);
return {
rot: rotDia(g.d),
a: novos ? 0 : g.ativos - g.novos,
b: g.novos,
p: base ? hit / base : null,
m: m,
dica: '<b>' + esc(rotDiaLongo(g.d)) + '</b><br>' +
(novos ? '' : '<span class="amostra serie-b"></span>Veículos ativos: ' + nf(g.ativos) + '<br>') +
'<span class="amostra serie-a"></span>Novos: ' + nf(g.novos) +
linhaDia('acesso', 'Com acesso') + linhaDia('oferta', 'Com oferta') + linhaDia('venda', 'Vendidos') +
(m === null ? '' : '<br><span class="amostra traco linha-meta"></span>Meta do ' + esc(KPI[kpi].linha) + ': ' + pc(m) +
(notaCobertura(g) ? '<br><span class="dim">' + esc(notaCobertura(g)) + '</span>' : ''))
};
});
$('#leg-meta').hidden = !grupos.some((g) => g.m !== null);
$('#leg-a').hidden = novos;
$('#leg-linha').textContent = KPI[kpi].linha + (novos ? ' dos novos' : '');
combo($('#g-ativos'), grupos);
}
const STATUS_C = [['veiculos', 'Veículos'], ['com_oferta', 'Com oferta'],
['vmv', 'VMV atingido'], ['vendidos', 'Vendidos'], ['removidos', 'Removidos']];
const STATUS_C_MES = [['veiculos', 'Veículos'], ['st_ativo', 'Ativos'],
['analise', 'Em análise'], ['vendidos', 'Vendidos'], ['nao_vendidos', 'Não vendidos']];
const baseDe = (g) => (g ? (modo === 'novos' ? g.novos : g.ativos) : 0);
const acertoDe = (g) => (g ? (modo === 'novos' ? g[kpi + '_n'] : g[kpi]) : 0);
const pctDe = (g) => (baseDe(g) ? acertoDe(g) / baseDe(g) : null);
const CAMPO_META = { venda: 'mv' };
const metaDe = (g, k, todos) => {
const c = CAMPO_META[k || kpi];
if (!g || !c) return null;
const f = !todos && modo === 'novos' ? '_n' : '';
return g['mt' + f] ? g[c + f] / g['mt' + f] : null;
};
const notaCobertura = (g, todos) => {
const f = !todos && modo === 'novos' ? '_n' : '';
const base = f ? g.novos : g.ativos;
return g['mt' + f] < base ? 'meta de ' + nf(g['mt' + f]) + ' dos ' + nf(base) + ' veículos — os outros não têm meta na planilha' : '';
};
const contraMeta = (x, m) => {
if (x === null || m === null) return '';
const d = Math.round(1000 * (x - m)) / 10;
const cls = d > 0 ? 'sobe' : d < 0 ? 'desce' : 'dim';
return '<span class="' + cls + '">' + (d > 0 ? '▲ +' : d < 0 ? '▼ ' : '') + d.toFixed(1).replace('.', ',') + ' p.p.</span>';
};
let passado = false;
const falta = (x, m, n) => (x === null || m === null || !n ? null : Math.max(0, Math.ceil((m - x) * n - 1e-6)));
const difVeic = (x, m, n) => {
if (x === null || m === null || !n) return '';
const f = falta(x, m, n);
const y = f ? -f : Math.floor((x - m) * n + 1e-6);
return '<span class="' + (y < 0 ? 'desce">▼ -' : 'sobe">▲ +') + nf(Math.abs(y)) + '</span>';
};
const txtFalta = (f, curto) => (f === null ? '' : !f ? 'na meta' : (f > 1 ? (passado ? 'faltaram ' : 'faltam ') : passado ? 'faltou ' : 'falta ') +
nf(f) + (curto ? '' : f > 1 ? ' veículos' : ' veículo'));
const rotIndicador = () => KPI[kpi].linha + (modo === 'novos' ? ' dos novos' : '');
const quandoRef = () => (R.ate === D.hoje ? 'hoje' : 'em ' + rotDia(R.ate));
const contraAnt = () => (R.ate === D.hoje ? 'ontem' : rotDia(R.ate - 1));
const difPP = (c) => {
const a = pctDe(c.dia);
const b = pctDe(c.dia_ant);
return a === null || b === null ? null : Math.round(1000 * (a - b)) / 10;
};
const delta = (c, curto) => {
const vs = curto ? '' : '<span class="dim"> vs ' + contraAnt() + '</span>';
const d = difPP(c);
if (d === null) return '<span class="dim">—</span>' + vs;
const t = (d > 0 ? '+' : '') + d.toFixed(1).replace('.', ',') + ' p.p.';
return '<span class="pp">' + (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + t + '</span>' + vs;
};
const luzMeta = (g) => {
const x = pctDe(g);
const m = metaDe(g);
return x === null || m === null ? '' : x >= m ? ' luz-sobe' : ' luz-desce';
};
const areaSemana = (hist, rotLongo, meta) => {
rotLongo = rotLongo || ((g) => rotDiaLongo(g.d));
const W = 98;
const H = 80;
const topo = 6;
const base = H - 3;
const n = hist.length;
const passo = (W - 8) / (n - 1);
const vals = hist.map((g) => (g ? pctDe(g) : null));
const temMeta = meta !== null && meta !== undefined;
const max = Math.max(0.05, Math.max.apply(null, vals.concat([temMeta ? meta : 0]).map((v) => (v === null ? 0 : v))) * 1.05);
const xDe = (i) => 4 + i * passo;
const yDe = (v) => base - (base - topo) * v / max;
let s = '<svg class="semana" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
'<line class="s-base" x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '"/>';
const trechos = [];
let atual = [];
vals.forEach((v, i) => {
if (v === null) { if (atual.length) trechos.push(atual); atual = []; return; }
atual.push([xDe(i), yDe(v)]);
});
if (atual.length) trechos.push(atual);
if (temMeta) s += '<line class="s-meta" x1="0" x2="' + W + '" y1="' + yDe(meta).toFixed(1) + '" y2="' + yDe(meta).toFixed(1) + '"/>';
trechos.forEach((t) => {
const linha = t.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
if (t.length > 1) {
s += '<path class="s-area" d="' + linha + 'L' + t[t.length - 1][0].toFixed(1) + ' ' + base + 'L' + t[0][0].toFixed(1) + ' ' + base + 'Z"/>' +
'<path class="s-linha" d="' + linha + '"/>';
}
});
const ult = vals[n - 1];
if (ult !== null) s += '<circle class="s-hoje" cx="' + xDe(n - 1).toFixed(1) + '" cy="' + yDe(ult).toFixed(1) + '" r="3"/>';
hist.forEach((g, i) => {
const v = vals[i];
const dica = g ? '<b>' + esc(rotLongo(g)) + '</b><br>' + esc(rotIndicador()) + ': ' + (v === null ? '—' : pc(v)) +
'<br>' + nf(acertoDe(g)) + ' de ' + nf(baseDe(g)) + (modo === 'novos' ? ' novos' : ' veículos') +
(temMeta ? '<br>Meta: ' + pc(meta) : '') : 'antes da janela';
s += '<rect class="s-alvo" x="' + (xDe(i) - passo / 2).toFixed(1) + '" y="0" width="' + passo.toFixed(1) + '" height="' + H + '" data-dica="' + esc(dica) + '"/>';
});
return s + '</svg>';
};
const rosca = (x, m) => {
const raio = 36;
const volta = 2 * Math.PI * raio;
const arco = x === null ? 0 : Math.max(0, Math.min(1, x)) * volta;
return '<svg class="rosca" viewBox="0 0 88 88" aria-hidden="true">' +
'<circle class="r-fundo" cx="44" cy="44" r="' + raio + '"/>' +
(arco > 0 ? '<circle class="r-arco" cx="44" cy="44" r="' + raio + '" stroke-dasharray="' + arco.toFixed(2) + ' ' +
volta.toFixed(2) + '" transform="rotate(-90 44 44)"/>' : '') +
(m === null || m === undefined ? '' : (() => {
const a = 2 * Math.PI * Math.max(0, Math.min(1, m));
const px = (r) => (44 + r * Math.sin(a)).toFixed(1);
const py = (r) => (44 - r * Math.cos(a)).toFixed(1);
return '<line class="r-meta" x1="' + px(raio - 6) + '" y1="' + py(raio - 6) + '" x2="' + px(raio + 6) + '" y2="' + py(raio + 6) + '"/>';
})()) +
'<text class="r-pc" x="44" y="49" text-anchor="middle">' + (x === null ? '—' : pc(x)) + '</text></svg>';
};
function desenhaComitentes() {
const lista = R.por_comit;
$('#comit-rot').textContent = 'Comitentes com evento ativo ' + quandoRef() + ' · clique para filtrar';
$('#comit-nota').textContent = rotIndicador() + ': ' + quandoRef() + ' na rosca, os últimos 7 dias na linha (meta tracejada), a diferença para ' +
contraAnt() + ' · verde na meta ou acima, vermelho abaixo';
const sel = F.comit === '' ? null : Number(F.comit);
$('#g-comit').innerHTML = lista.length ? lista.map((c) => cartaoComit(c, D.comitentes[c.comit], sel, 'data-c', null))
.join('') : '<p class="dim">Nenhum comitente com evento ativo neste dia.</p>';
}
function cartaoComit(c, nome, sel, attr, rotLongo, stc, me) {
const ST = stc || STATUS_C;
const marcado = sel === c.comit;
const x = pctDe(c.dia);
const ev = me !== undefined;
const m = ev ? me : metaDe(c.dia);
const f = falta(x, m, baseDe(c.dia));
const luz = !ev ? luzMeta(c.dia) : x === null || m === null ? '' : x >= m ? ' luz-sobe' : ' luz-desce';
return '<button type="button" class="cartao comit' + luz + (sel !== null && !marcado ? ' apagado' : '') + '" ' + attr + '="' + c.comit + '"' +
' aria-pressed="' + marcado + '" aria-label="' + esc((marcado ? 'Tirar o filtro do comitente ' : 'Filtrar pelo comitente ') + nome) + '">' +
'<span class="comit-topo"><span class="comit-nome">' + esc(nome) + '</span>' +
'<span class="tag">' + nf(c.eventos) + (c.eventos === 1 ? ' evento' : ' eventos') + '</span></span>' +
'<span class="comit-meio"><span class="comit-graf"><span class="comit-ind"' +
(m === null ? '>' : ' title="' + esc((ev ? 'Meta do evento' : 'Meta do mês') + ' · ' + rotIndicador() + (f === null ? '' : ' · ' + txtFalta(f) + ' (▼ faltam, ▲ acima da meta)')) +
'">meta <b class="num">' + pc(m) + '</b>' + (f === null ? '' : ' · ' + difVeic(x, m, baseDe(c.dia)))) + '</span><span class="comit-minis">' +
'<span class="mini m-rosca">' + rosca(x, m) + '</span>' +
'<span class="mini m-sem">' + areaSemana(c.hist, rotLongo, m) + '</span></span>' +
'<span class="comit-num"><b class="num">' + nf(acertoDe(c.dia)) + ' de ' + nf(baseDe(c.dia)) +
(modo === 'novos' ? ' novos' : '') + '</b><span class="sep">·</span><span>' + delta(c, true) + '</span></span></span>' +
'<span class="comit-st">' + ST.map((s) => '<span' + (s[0] === 'veiculos' ? ' class="tot"' : '') + '>' + s[1] +
'<b class="num">' + nf(c[s[0]]) + '</b></span>').join('') + '</span></span>' +
(c.valor ? '<span class="comit-rodape">Vendido <b class="num">' + rs(c.valor) + '</b></span>' : '') +
'</button>';
}
$('#g-comit').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-c]');
if (!b) return;
const c = b.getAttribute('data-c');
F.comit = F.comit === c ? '' : c;
montaFiltros();
if (TABELAS.veic) TABELAS.veic.lim = PASSO;
render();
});
function desenhaEventos() {
const lista = R.por_evento;
$('#ev-rot').textContent = 'Eventos ativos ' + quandoRef();
$('#n-evlista').textContent = nf(lista.length) + (lista.length === 1 ? ' evento' : ' eventos');
$('#cab-ev').innerHTML = '<span>Evento</span>' + STATUS_C.map((s) => '<span class="n">' + s[1] + '</span>').join('') +
'<span>' + esc(rotIndicador() + ' ' + quandoRef() + ' · vs ' + contraAnt()) + '</span>';
const sel = F.ev === '' ? null : Number(F.ev);
$('#g-ev').innerHTML = lista.length ? lista.map((c) => {
const e = D.eventos[c.ev];
const marcado = sel === c.ev;
const x = pctDe(c.dia);
const m = metaDe(c.dia);
const luz = luzMeta(c.dia);
return '<button type="button" class="lin' + luz + (marcado ? ' marcada' : '') + (sel !== null && !marcado ? ' apagado' : '') + '" data-e="' + c.ev + '"' +
' aria-pressed="' + marcado + '" aria-label="' + esc((marcado ? 'Tirar o filtro do evento ' : 'Filtrar pelo evento ') + e.nome) + '">' +
'<span class="c-nome"><b title="' + esc(e.nome) + '">' + esc(e.nome) + '</b><span class="dim sub">' +
esc(e.comits.map((j) => D.comitentes[j]).join(', ')) + ' · até ' + dt(e.fim) + '</span></span>' +
STATUS_C.map((s) => '<span class="n num" data-r="' + s[1] + '">' + nf(c[s[0]]) + '</span>').join('') +
'<span class="termo">' + trilho(x, m) + '<span class="pc num">' + (x === null ? '—' : pc(x)) + '</span>' +
'<span class="de">' + delta(c, true) + '</span></span>' +
'</button>';
}).join('') : '<p class="dim">Nenhum evento ativo neste dia.</p>';
}
const dobra = $('#dobra-ev');
let evMao = false;
let ultComit = '';
let esperado = null;
dobra.addEventListener('toggle', () => {
if (esperado !== null && dobra.open === esperado) { esperado = null; return; }
esperado = null;
evMao = dobra.open;
});
function dobraEventos() {
if (F.comit === ultComit) return;
ultComit = F.comit;
const quer = F.comit !== '' || evMao;
if (dobra.open !== quer) { esperado = quer; dobra.open = quer; }
}
$('#g-ev').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-e]');
if (!b) return;
const e = b.getAttribute('data-e');
F.ev = F.ev === e ? '' : e;
montaFiltros();
if (TABELAS.veic) TABELAS.veic.lim = PASSO;
render();
});
const filtraBusca = (lst, q) => (q
? lst.filter((r) => (r.nome + ' ' + evNome(r) + ' ' + comNome(r)).toLowerCase().indexOf(q) >= 0)
: lst);
const nVeic = (n) => nf(n) + (n === 1 ? ' veículo' : ' veículos');
function desenhaVeiculos() {
const linhasV = filtraBusca(R.veiculos, busca);
$('#n-veic').textContent = nVeic(linhasV.length);
tabela('veic', colsVeic(), linhasV);
}
const colsVeic = () => [
{ k: 'nome', t: 'Veículo', h: (r) => {
const vv = vvDe(r);
const lk = linkDe(r);
return '<span class="farol ' + r.farol + '" title="' + FAROL[r.farol] + '"></span>' +
(lk ? '<a href="' + esc(lk) + '" target="_blank" rel="noopener">' + esc(r.nome) + ' ↗</a>' : esc(r.nome)) +
'<span class="dim sub">' + [vv[3], vv[4] !== null ? nf(vv[4]) + ' km' : null, estDe(r) ? 'estreia ' + estDe(r) : null]
.filter((x) => x !== null && x !== '').join(' · ') + '</span>';
} },
{ k: 'evento', t: 'Evento', v: evNome, h: (r) => esc(evNome(r)) +
'<span class="dim sub">' + esc(comNome(r) || '—') +
(r.n_ev > 1 ? ' · ' + r.n_ev + ' eventos no ' + (r.m ? 'mês' : 'período') : '') + '</span>' },
{ k: 'acessos', t: 'Acessos', n: true, h: (r) => nf(r.acessos) },
{ k: 'lances', t: 'Ofertas', n: true, h: (r) => nf(r.lances) + (r.ofertantes ? '<span class="dim sub">' + nf(r.ofertantes) + (r.ofertantes === 1 ? ' loja' : ' lojas') + '</span>' : '') },
{ k: 'maior', t: 'Maior oferta', n: true, h: (r) => rs(r.maior) },
{ k: 'fipe', t: 'FIPE', n: true, h: (r) => rs(r.fipe) },
{ k: 'pfipe', t: '% FIPE', n: true, cls: 'c-vmv', h: (r) => (r.pfipe === null ? '<span class="dim">—</span>'
: '<span class="vmv">' + trilho(r.pfipe) + '<span class="num">' + pc0(r.pfipe) + '</span></span>') },
{ k: 'vmv', t: 'VMV', n: true, h: (r) => rs(r.vmv) },
{ k: 'pvmv', t: '% VMV', n: true, cls: 'c-vmv', h: (r) => (r.pvmv === null ? '<span class="dim">—</span>'
: '<span class="vmv' + (r.pvmv >= 1 ? ' ok' : '') + '">' + trilho(r.pvmv) + '<span class="num">' + pc0(r.pvmv) + '</span></span>') },
{ k: 'status', t: 'Resultado', v: (r) => D.status_nome[r.status] || '', h: (r) => tagStatus(r.status) +
(r.comprador !== null ? '<span class="dim sub">' + esc(compradorDe(r)) +
' · ' + rs(r.venda) + '</span>' : '') }
];
const compradorDe = (r) => (r.comprador === null ? '' : r.comprador < 0 ? 'comprador sem loja' : r.m ? D.mes.lojas[r.comprador] : D.lojas[r.comprador][0]);
const estDe = (r) => {
if (!r.m) return r.estreia >= 0 ? rotDia(r.estreia) : 'antes de ' + rotDia(0);
if (r.estreia === null) return '';
const x = dataDia(r.estreia).toISOString();
return x.slice(8, 10) + '/' + x.slice(5, 7) + '/' + x.slice(2, 4);
};
let RVM = null;
function desenhaVeicMes() {
const l = filtraBusca(RVM.linhas, buscaM);
$('#tit-veic-m').textContent = 'Veículos em ' + rotMesLongo(RM.ref);
$('#n-veic-m').textContent = nVeic(l.length);
const da = D.mes.dias_acesso[RM.ref];
const nota = da[0] < da[1] ? 'O registro de acessos tem ' + da[0] + ' de ' + da[1] + ' dias neste mês: a coluna Acessos sai subcontada.' : '';
$('#nota-veic-m').textContent = nota;
$('#nota-veic-m').hidden = !nota;
tabela('veic-m', colsVeic(), l);
}
$('#exporta-m').addEventListener('click', () => {
const t = TABELAS['veic-m'];
if (!t) return;
const num = (x) => (x === null || x === undefined ? '' : String(Math.round(x)));
const dia = (d) => { const x = dataDia(d).toISOString(); return x.slice(8, 10) + '/' + x.slice(5, 7) + '/' + x.slice(0, 4); };
const cel = (x) => {
const s = x === null || x === undefined ? '' : String(x);
return s.indexOf('"') >= 0 || s.indexOf(';') >= 0 || s.indexOf(String.fromCharCode(10)) >= 0 ? '"' + s.split('"').join('""') + '"' : s;
};
const cab = ['Veículo', 'Ano', 'Km', 'Estreia', 'Evento', 'Fim do evento', 'Comitente', 'Eventos no mês', 'Acessos', 'Ofertas', 'Lojas que ofertaram',
'Maior oferta', 'FIPE', '% FIPE', 'VMV', '% VMV', 'Farol', 'Resultado', 'Comprador', 'Valor da venda', 'Link do anúncio'];
const linhasCsv = ordena('veic-m').map((p) => {
const r = p[0];
const vv = D.mes.veics[r.v];
const e = D.mes.eventos[r.ev];
return [r.nome, vv[3], num(vv[4]), r.estreia === null ? '' : dia(r.estreia), e[0], dt(e[2]),
comNome(r), r.n_ev, r.acessos, r.lances, r.ofertantes, num(r.maior), num(r.fipe),
r.pfipe === null ? '' : pc(r.pfipe), num(r.vmv), r.pvmv === null ? '' : pc(r.pvmv), FAROL[r.farol],
D.status_nome[r.status] || '', compradorDe(r), num(r.venda), linkDe(r) || ''];
});
const txt = [cab].concat(linhasCsv).map((l) => l.map(cel).join(';')).join(String.fromCharCode(13, 10));
const a = document.createElement('a');
a.href = URL.createObjectURL(new Blob([String.fromCharCode(65279) + txt], { type: 'text/csv;charset=utf-8' }));
a.download = 'veiculos-' + MESES_D[RM.ref] + '-' + { at: 'ativos', fin: 'finalizados', '': 'todos' }[FM.sit] + '.csv';
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
function metaCartao(id, x, m, g, me, n) {
const el = $('#' + id + '-meta');
const ev = me !== undefined && me !== null;
const alvo = ev ? me : m;
const f = falta(x, alvo, n);
const mv = $('#' + id + '-mv');
el.hidden = alvo === null;
mv.hidden = alvo === null;
mv.innerHTML = alvo === null ? '' : '<span class="kpi-meta-rot">meta</span>' + pc(alvo);
el.innerHTML = alvo === null ? '' : contraMeta(x, alvo);
const dica = alvo === null ? '' : (ev ? 'Meta do evento ' : 'Meta ') + pc(alvo) + (f === null ? '' : ' · ' + txtFalta(f)) +
(ev && m !== null ? ' · do mês ' + pc(m) : '') + (notaCobertura(g, true) ? ' · ' + notaCobertura(g, true) : '');
el.title = dica;
mv.title = dica;
$('#' + id + '-bar').innerHTML = trilho(x, alvo);
}
function render() {
contaFiltros();
R = calcula(D, F);
passado = R.ate !== D.hoje;
const k = R.kpi;
const pcBar = (idTxt, idBar, x, rot) => {
$(idTxt).textContent = x === null ? '—' : pc(x) + ' ' + rot;
$(idBar).innerHTML = trilho(x);
};
const hoje = R.ate === D.hoje;
$('#k-ev-rot').textContent = hoje ? 'Eventos ativos hoje' : 'Eventos ativos em ' + rotDia(R.ate);
$('#k-ev').textContent = nf(k.eventos);
$('#k-ev-dia').textContent = rotDiaLongo(R.ate) + (hoje ? ' · até ' + D.agora.slice(11, 16) : '');
$('#k-ev-veic').textContent = nf(k.veiculos);
$('#k-ev-com').textContent = nf(k.comitentes);
const sobre = (x) => (k.veiculos ? x / k.veiculos : null);
[['co', 'com_oferta', [['ab', 'co_abertos'], ['an', 'co_analise'], ['en', 'co_encerrados']]],
['vm', 'vmv', [['ab', 'vm_abertos'], ['an', 'vm_analise'], ['en', 'vm_encerrados']]],
['vd', 'vendidos', [['ag', 'aguardando'], ['vd', 'vendido']]],
['rm', 'removidos', [['can', 'rem_cancelado'], ['sus', 'rem_suspenso']]]].forEach((s) => {
$('#k-' + s[0]).textContent = nf(k[s[1]]);
pcBar('#k-' + s[0] + '-pc', '#k-' + s[0] + '-bar', sobre(k[s[1]]), 'dos veículos');
s[2].forEach((p) => { $('#k-' + s[0] + '-' + p[0]).textContent = nf(k[p[1]]); });
});
$('#k-vd-rs').textContent = rs(k.valor);
const gRef = R.dias[R.dias.length - 1];
metaCartao('k-co', sobre(k.com_oferta), metaDe(gRef, 'oferta', true), gRef, null, k.veiculos);
metaCartao('k-vd', sobre(k.vendidos), metaDe(gRef, 'venda', true), gRef, null, k.veiculos);
desenhaComitentes();
desenhaEventos();
dobraEventos();
$('#n-ativos').textContent = nf(R.veiculos_periodo) + ' veículos no período';
desenhaAtivos();
$('#n-lojistas').textContent = nf(R.tot_lojistas.acessaram) + ' lojas acessaram';
linhas($('#g-lojistas'), R.lojistas.map((g) => Object.assign({ rot: rotDia(g.d), longo: rotDiaLongo(g.d) }, g)), [
{ k: 'acessaram', nome: 'Acessaram', cls: 's-ac' },
{ k: 'ofertaram', nome: 'Ofertaram', cls: 's-of' },
{ k: 'compraram', nome: 'Compraram', cls: 's-co' }
]);
$('#tot-lojistas').innerHTML = [['Acessaram', 'acessaram'], ['Ofertaram', 'ofertaram'], ['Compraram', 'compraram']]
.map((p) => '<span>' + p[0] + ' no período <b class="num">' + nf(R.tot_lojistas[p[1]]) + '</b></span>').join('');
desenhaVeiculos();
}
const NOME_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const ABREV_MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_D = D.mes.meses;
const ULT_M = MESES_D.length - 1;
const parcial = (m) => m === ULT_M ? ' (até ' + D.agora.slice(8, 10) + '/' + D.agora.slice(5, 7) + ')' : '';
const rotMes = (m) => ABREV_MES[Number(MESES_D[m].slice(5, 7)) - 1] + '/' + MESES_D[m].slice(2, 4);
const rotMesLongo = (m) => NOME_MES[Number(MESES_D[m].slice(5, 7)) - 1] + ' de ' + MESES_D[m].slice(0, 4) + parcial(m);
let RM = null;
const acIncompleto = (m) => D.mes.dias_acesso[m][0] < D.mes.dias_acesso[m][1];
const rotMesEixo = (m) => rotMes(m) + (acIncompleto(m) ? ' ⚠' : '');
const notaAc = (m) => (acIncompleto(m) ? 'acesso registrado em ' + D.mes.dias_acesso[m][0] + ' de ' + D.mes.dias_acesso[m][1] + ' dias' : '');
function montaFiltrosMes() {
FM.wl = opcoes('f-m-wl', D.canais.map((c) => [String(c[0]), c[1] + ' (' + c[0] + ')']), 'Todos os canais', FM.wl);
*/}
const t = TXT.toString();
return [{ json: { APP: t.slice(t.indexOf('/*') + 2, t.lastIndexOf('*/')) } }];
` }
  }
});

const pecasPagina2 = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Peças da Página 2',
    position: [504, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `function TXT() {/*FM.comit = opcoes('f-m-comit', D.mes.comitentes.map((c, i) => [String(i), c]), 'Todos os comitentes', FM.comit);
FM.cat = opcoes('f-m-cat', CATEGORIAS, 'Todas as categorias', FM.cat);
const ms = MESES_D.map((r, m) => [String(m), rotMesLongo(m)]).reverse();
FM.mes = opcoes('f-m-mes', ms.slice(1), 'Mês corrente (' + rotMesLongo(ULT_M) + ')', FM.mes);
const ref = FM.mes === '' ? ULT_M : Number(FM.mes);
const evs = [];
D.mes.eventos.forEach((e, i) => {
if (e[3] > ref || e[4] < ref || !evPassaFM(e)) return;
if (FM.comit !== '' && e[6].indexOf(Number(FM.comit)) < 0) return;
if (FM.cat !== '' && !EV_CATS_M[i][FM.cat]) return;
evs.push([String(i), e[0] + ' · ' + (e[7] ? 'finalizado' : 'ativo')]);
});
FM.ev = opcoes('f-m-ev', evs, 'Todos os eventos (' + nf(evs.length) + ')', FM.ev);
FM.resp = opcoes('f-m-resp', D.consultores.map((c, i) => [String(i), c]).concat([['nd', 'Fora da carteira']]), 'Todos os consultores', FM.resp);
DATAS_M.forEach((q) => { $('#' + q[0]).value = FM[q[1]]; });
alterna('seg-sit', FM.sit);
}
const evPassaFM = (e) => evPassaF(e, FM);
DATAS_M.forEach((q) => { $('#' + q[0]).min = MESES_D[0] + '-01'; $('#' + q[0]).max = D.agora.slice(0, 10); });
const dataDiaM = (k) => new Date(Date.UTC(Number(MESES_D[RM.ref].slice(0, 4)), Number(MESES_D[RM.ref].slice(5, 7)) - 1, k + 1));
const rotDiaM = (k) => String(k + 1).padStart(2, '0') + '/' + MESES_D[RM.ref].slice(5, 7);
const rotDiaMLongo = (k) => SEMANA[dataDiaM(k).getUTCDay()] + ' ' + rotDiaM(k);
function barraM(g, rot, longo, nota) {
const novos = modo === 'novos';
const base = novos ? g.novos : g.ativos;
const hit = novos ? g[kpi + '_n'] : g[kpi];
const linhaM = (k2, nome) => {
const h = novos ? g[k2 + '_n'] : g[k2];
return '<br>' + esc(nome) + ': ' + nf(h) + ' (' + (base ? pc(h / base) : '—') + ')';
};
const mt = metaDe(g);
return {
rot: rot,
a: novos ? 0 : g.ativos - g.novos,
b: g.novos,
p: base ? hit / base : null,
m: mt,
dica: '<b>' + esc(longo) + '</b><br>' +
(novos ? '' : '<span class="amostra serie-b"></span>Veículos ativos: ' + nf(g.ativos) + '<br>') +
'<span class="amostra serie-a"></span>Novos: ' + nf(g.novos) +
linhaM('acesso', 'Com acesso') + linhaM('oferta', 'Com oferta') + linhaM('venda', 'Vendidos') +
(mt === null ? '' : '<br><span class="amostra traco linha-meta"></span>Meta do ' + esc(KPI[kpi].linha) + ': ' + pc(mt) +
(notaCobertura(g) ? '<br><span class="dim">' + esc(notaCobertura(g)) + '</span>' : '')) +
(nota ? '<br><span class="aviso-txt">⚠ ' + esc(nota) + ': com acesso a menos</span>' : '')
};
}
function desenhaMes() {
const novos = modo === 'novos';
const porDia = VIS_M.at === 'dia';
const grupos = porDia
? RM.dias.map((g) => barraM(g, rotDiaM(g.k), rotDiaMLongo(g.k), ''))
: RM.meses.map((g) => barraM(g, rotMesEixo(g.m), rotMesLongo(g.m), acIncompleto(g.m) ? notaAc(g.m) : ''));
$('#tit-at-m').textContent = porDia ? 'Veículos ativos por dia em ' + rotMes(RM.ref) : 'Veículos ativos por mês';
$('#leg-a-m').firstChild.nextSibling.textContent = porDia ? 'Já em evento' : 'Já em evento antes';
$('#leg-b-m').lastChild.textContent = porDia ? 'Novos no dia' : 'Novos no mês';
$('#n-ativos-m').textContent = porDia ? nf(RM.dias.length) + ' dias' : '12 meses';
$('#leg-meta-m').hidden = !grupos.some((g) => g.m !== null);
$('#leg-a-m').hidden = novos;
$('#leg-linha-m').textContent = KPI[kpi].linha + (novos ? ' dos novos' : '');
combo($('#g-ativos-m'), grupos);
desenhaEventosMes();
const sel = FM.comit === '' ? null : Number(FM.comit);
$('#comit-rot-m').textContent = 'Comitentes com evento em ' + rotMesLongo(RM.ref) + ' · clique para filtrar';
const comEv = FM.sit === 'at';
$('#comit-nota-m').textContent = rotIndicador() + ': o mês na rosca, os 12 meses até ele na linha (meta ' + (comEv ? 'do evento ' : '') + 'tracejada), e a diferença para ' +
(RM.ref > 0 ? rotMesLongo(RM.ref - 1) : 'o mês anterior') + ' · verde na meta ou acima, vermelho abaixo';
$('#g-comit-m').innerHTML = RM.por_comit.length
? RM.por_comit.map((c) => cartaoComit(c, D.mes.comitentes[c.comit], sel, 'data-cm', (g) => rotMesLongo(g.m), STATUS_C_MES,
comEv ? (CAMPO_META[kpi] ? c.meta_ev[kpi] : null) : undefined)).join('')
: '<p class="dim">Nenhum comitente com evento neste mês.</p>';
}
function renderMes() {
contaFiltros();
RM = calculaMes(D, FM);
passado = RM.ref !== ULT_M;
const k = RM.kpi;
const a = RM.ant;
const sobre = (x) => (k.veiculos ? x / k.veiculos : null);
$('#km-ev-rot').textContent = 'Eventos em ' + rotMes(RM.ref);
$('#km-ev').textContent = nf(k.eventos);
$('#km-ev-mes').textContent = rotMesLongo(RM.ref);
$('#km-ev-veic').textContent = nf(k.veiculos);
$('#km-ev-com').textContent = nf(k.comitentes);
[['at', 'st_ativo'], ['an', 'analise'], ['vd', 'vendidos'], ['nv', 'nao_vendidos']].forEach((s) => {
$('#km-' + s[0]).textContent = nf(k[s[1]]);
const x = sobre(k[s[1]]);
$('#km-' + s[0] + '-pc').textContent = x === null ? '—' : pc(x) + ' dos veículos';
$('#km-' + s[0] + '-bar').innerHTML = trilho(x);
});
$('#km-vr').textContent = rs(k.valor);
const dv = a ? k.valor - a.valor : null;
const pv = a && a.valor ? dv / a.valor : null;
$('#km-vr-pc').innerHTML = pv === null ? (a ? 'sem venda em ' + rotMes(RM.ref - 1) : '—')
: '<span class="' + (pv > 0 ? 'sobe' : pv < 0 ? 'desce' : 'dim') + '">' + (pv > 0 ? '▲ +' : pv < 0 ? '▼ ' : '') +
pc(pv) + '</span> sobre ' + rotMes(RM.ref - 1);
$('#km-vr-dif').textContent = dv === null ? '—' : (dv > 0 ? '+' : dv < 0 ? '−' : '') + rs(Math.abs(dv));
[['an-comp', 'an_comprador'], ['an-vend', 'an_vendedor'], ['vd-ag', 'aguardando'], ['vd-vd', 'vendido'],
['nv-sem', 'sem_ofertas'], ['nv-rej', 'rejeitados'], ['nv-vc', 'venda_cancelada'], ['nv-out', 'outros']].forEach((s) => { $('#km-' + s[0]).textContent = nf(k[s[1]]); });
$('#km-nv-out').parentNode.hidden = !k.outros;
metaCartao('km-vd', sobre(k.vendidos), metaDe(k, 'venda', true), k, FM.sit === 'at' ? RM.meta_ev.venda : null, k.veiculos);
desenhaMes();
RVM = calculaVeicMes(D, FM);
if (TABELAS['veic-m']) TABELAS['veic-m'].lim = PASSO;
desenhaVeicMes();
const inc = MESES_D.map((r, m) => (acIncompleto(m) && m !== ULT_M ? rotMes(m) + ' (' + notaAc(m) + ')' : null)).filter((x) => x);
const txtIncMes = inc.length ? '⚠ O registro de acessos tem buraco em ' + inc.join(', ') + ': nesses meses, com acesso e lojistas que acessaram saem a menos.' : '';
const txtIncDia = acIncompleto(RM.ref) && RM.ref !== ULT_M
? '⚠ O registro de acessos tem buraco em ' + rotMes(RM.ref) + ' (' + notaAc(RM.ref) + '): nos dias sem registro, com acesso e lojistas que acessaram saem a menos.' : '';
const txtInc = (dia) => (dia ? txtIncDia : txtIncMes);
const txtAt = txtInc(VIS_M.at === 'dia');
$('#nota-ac-m').textContent = txtAt;
$('#nota-ac-m').hidden = !txtAt;
const txtLj = txtInc(VIS_M.lj === 'dia');
const txtCat = FM.cat ? 'Os lojistas não seguem o filtro de categoria: a loja age no evento, não na categoria do veículo.' : '';
$('#nota-ac-lm').textContent = [txtLj, txtCat].filter((x) => x).join(' ');
$('#nota-ac-lm').hidden = !txtLj && !txtCat;
const ljDia = VIS_M.lj === 'dia';
$('#tit-lj-m').textContent = ljDia ? 'Lojistas por dia em ' + rotMes(RM.ref) : 'Lojistas por mês';
linhas($('#g-lojistas-m'), ljDia
? RM.lojistas_dias.map((g) => Object.assign({ rot: rotDiaM(g.k), longo: rotDiaMLongo(g.k) }, g))
: RM.meses.map((g) => Object.assign({ rot: rotMesEixo(g.m),
longo: rotMesLongo(g.m) + (acIncompleto(g.m) ? ' · ⚠ ' + notaAc(g.m) : '') }, g.lojistas)), [
{ k: 'acessaram', nome: 'Acessaram', cls: 's-ac' },
{ k: 'ofertaram', nome: 'Ofertaram', cls: 's-of' },
{ k: 'compraram', nome: 'Compraram', cls: 's-co' }
]);
$('#n-lojistas-m').textContent = nf(k.lojistas.acessaram) + ' lojas acessaram em ' + rotMes(RM.ref);
$('#tot-lojistas-m').innerHTML = [['Acessaram', 'acessaram'], ['Ofertaram', 'ofertaram'], ['Compraram', 'compraram']]
.map((p) => '<span>' + p[0] + ' em ' + esc(rotMes(RM.ref)) + ' <b class="num">' + nf(k.lojistas[p[1]]) + '</b></span>').join('');
}
const STATUS_EV_M = [['veiculos', 'Veículos'], ['st_ativo', 'Ativos'], ['analise', 'Em análise'], ['vendidos', 'Vendidos'],
['nao_vendidos', 'Não vendidos']];
const dataCurta = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '—');
const ordEvM = { k: '', dir: 1 };
function desenhaEventosMes() {
const E = D.mes.eventos;
const k = CAMPO_META[kpi] ? kpi : null;
const cols = [['nome', 'Evento'], ['fim', 'Fim']].concat(STATUS_EV_M.map((q) => [q[0], q[1], 1]),
[['ind', rotIndicador() + ' no mês · meta do mês'], ['aj', 'Meta do evento', 1], ['fa', 'Faltam', 1]]);
const fa = (c) => (k && c.meta_ev[k] !== null ? falta(c.veiculos ? c[k] / c.veiculos : null, c.meta_ev[k], c.veiculos) : null);
const val = (c, q) => (q === 'nome' ? E[c.ev][0] : q === 'fim' ? E[c.ev][2] || null : q === 'ind' ? pctDe(c)
: q === 'aj' ? (k ? c.meta_ev[k] : null) : q === 'fa' ? fa(c) : c[q]);
const o = ordEvM;
const lista = !o.k ? RM.eventos : RM.eventos.map((c, i) => [c, i]).sort((a, b) => {
const x = val(a[0], o.k);
const y = val(b[0], o.k);
if (x === null || y === null || x === y) return x === y ? a[1] - b[1] : x === null ? 1 : -1;
return o.dir * (typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y);
}).map((p) => p[0]);
const sel = FM.ev === '' ? null : Number(FM.ev);
$('#ev-rot-m').textContent = (FM.sit === 'at' ? 'Eventos ativos' : FM.sit === 'fin' ? 'Eventos finalizados' : 'Eventos') +
' em ' + rotMesLongo(RM.ref);
$('#n-evlista-m').textContent = nf(lista.length) + (lista.length === 1 ? ' evento' : ' eventos');
const ML = RM.meta_ev_lista;
const ma = k ? ML[k] : null;
const tagAj = $('#aj-m');
tagAj.hidden = ma === null;
tagAj.textContent = ma === null ? '' : 'Meta do evento dos ativos: ' + pc(ma);
tagAj.title = ma === null ? '' : 'Média pesada pelos veículos dos eventos ativos da lista' +
(ML.fora[k] ? '; ' + nf(ML.fora[k]) + ' veículo(s) em grupos que não chegam mais à meta do mês (limitada a 100%)' : '');
$('#cab-ev-m').innerHTML = cols.map((q) => {
const at = q[0] === o.k;
return '<span' + (q[2] || q[0] === 'fim' ? ' class="n"' : '') + '><button type="button" class="ord' + (at ? ' at' : '') + '" data-ok="' + q[0] +
'" aria-label="Ordenar por ' + esc(q[1]) + '">' + esc(q[1]) + '<span class="seta-ord" aria-hidden="true">' + (at ? (o.dir > 0 ? '▲' : '▼') : '') + '</span></button></span>';
}).join('');
$('#g-ev-m').innerHTML = lista.length ? lista.map((c) => {
const e = E[c.ev];
const marcado = sel === c.ev;
const x = pctDe(c);
const m = metaDe(c);
let aj = '<span class="dim">—</span>';
if (k && c.meta_ev[k] !== null) {
const lim = c[k === 'oferta' ? 'lim_of' : 'lim_ve'];
aj = '<b class="' + (x === null ? '' : x >= c.meta_ev[k] ? 'sobe' : 'desce') + '">' + pc(c.meta_ev[k]) + '</b>' +
(lim ? ' <span class="aviso-txt" title="' + esc(nf(lim) + ' veículo(s) em grupos que, com os finalizados, já não chegam à meta do mês: a meta do evento deles ficou em 100%') + '">⚠</span>' : '');
}
return '<button type="button" class="lin lin-m' + luzMeta(c) + (marcado ? ' marcada' : '') + (sel !== null && !marcado ? ' apagado' : '') +
'" data-em="' + c.ev + '" aria-pressed="' + marcado + '" aria-label="' + esc((marcado ? 'Tirar o filtro do evento ' : 'Filtrar pelo evento ') + e[0]) + '">' +
'<span class="c-nome"><b title="' + esc(e[0]) + '">' + esc(e[0]) + '</b><span class="dim sub">' +
esc(e[6].map((j) => D.mes.comitentes[j]).join(', ') + ' · ' + dataCurta(e[1]) + ' a ' + dataCurta(e[2]) + ' · ' + (e[7] ? 'finalizado' : 'ativo')) +
'</span></span>' +
'<span class="n num" data-r="Fim">' + esc(dt(e[2])) + '</span>' +
STATUS_EV_M.map((q) => '<span class="n num" data-r="' + q[1] + '">' + nf(c[q[0]]) + '</span>').join('') +
'<span class="termo">' + trilho(x, m) + '<span class="pc num">' + (x === null ? '—' : pc(x)) + '</span>' +
'<span class="de">' + (m === null ? '' : 'meta ' + pc(m)) + '</span></span>' +
'<span class="n num aj" data-r="Meta do evento">' + aj + '</span>' +
'<span class="n num" data-r="Faltam">' + (k && c.meta_ev[k] !== null ? nf(fa(c)) : '<span class="dim">—</span>') + '</span>' +
'</button>';
}).join('') : '<p class="dim">' + (FM.sit === 'at' && RM.ref !== ULT_M ? 'Nenhum evento ativo em ' + rotMesLongo(RM.ref) + ': evento ativo só no mês corrente.'
: 'Nenhum evento neste mês com estes filtros.') + '</p>';
}
$('#cab-ev-m').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-ok]');
if (!b) return;
const q = b.getAttribute('data-ok');
if (ordEvM.k === q) ordEvM.dir = -ordEvM.dir;
else { ordEvM.k = q; ordEvM.dir = ['nome', 'fim'].indexOf(q) < 0 ? -1 : 1; }
desenhaEventosMes();
});
$('#g-ev-m').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-em]');
if (!b) return;
const e = b.getAttribute('data-em');
FM.ev = FM.ev === e ? '' : e;
montaFiltrosMes();
renderMes();
});
$('#g-comit-m').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-cm]');
if (!b) return;
const c = b.getAttribute('data-cm');
FM.comit = FM.comit === c ? '' : c;
montaFiltrosMes();
renderMes();
});
const FC = { grupo: 'todos', ind: 'acesso', dia: '', diaMes: '' };
let RC = null;
const IND_C = { acesso: ['ac', 'acessaram', 'Acessaram'], oferta: ['of', 'ofertaram', 'Ofertaram'], compra: ['co', 'compraram', 'Compraram'] };
const GRUPO_C = { todos: 'lojistas', novos: 'lojistas novos', reat: 'lojistas reativados' };
const pcV = (a, b) => (b ? pc(a / b) : '—');
function barrasL(alvo, grupos, o) {
const W = largura(alvo);
const n = grupos.length;
if (!n) { alvo.innerHTML = '<p class="dim">Nada neste recorte.</p>'; return; }
const ALT = o.alt || 260;
const esq = 44;
const dir = o.linha ? 48 : 12;
const topo = o.rotulos ? 18 : 12;
const base = ALT - 24;
const slot = (W - esq - dir) / n;
const ns = o.series.length;
const larg = Math.max(2, Math.min(o.empilha ? 30 : 16 * ns, slot * 0.72));
const topoV = Math.max(1, Math.max.apply(null, grupos.map((g) => (o.empilha ? g.v.reduce((a, b) => a + b, 0) : Math.max.apply(null, g.v)))));
const passo = passoRedondo(topoV);
const topoN = Math.ceil(topoV / passo) * passo;
const h = (v) => (base - topo) * v / topoN;
const s = ['<svg class="graf" viewBox="0 0 ' + W + ' ' + ALT + '" width="' + W + '" height="' + ALT + '" role="img" aria-label="' + esc(alvo.getAttribute('data-rot') || '') + '">'];
if (o.sel !== undefined && o.sel !== null) s.push('<rect class="bc-sel" x="' + (esq + o.sel * slot).toFixed(1) + '" y="' + topo + '" width="' + slot.toFixed(1) + '" height="' + (base - topo) + '" rx="4"/>');
for (let v = passo; v <= topoN; v += passo) {
const y = base - h(v);
s.push('<line class="linha-grade" x1="' + esq + '" x2="' + (W - dir) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>' +
'<text class="eixo" x="' + (esq - 6) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + nf(v) + '</text>');
}
s.push('<text class="eixo" x="' + (esq - 6) + '" y="' + (base + 3.5) + '" text-anchor="end">0</text>');
eixoX(s, grupos, esq, slot, base, ALT);
grupos.forEach((g, i) => {
const x0 = esq + i * slot + (slot - larg) / 2;
let acum = 0;
g.v.forEach((v, k) => {
const hv = h(v);
if (hv <= 0) return;
const w = o.empilha ? larg : larg / ns;
const x = o.empilha ? x0 : x0 + w * k;
const y = base - h(acum) - hv;
s.push('<rect class="' + o.series[k] + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(1, w - (o.empilha ? 0 : 1)).toFixed(1) +
'" height="' + hv.toFixed(1) + '" rx="' + Math.min(2, w / 2).toFixed(1) + '"/>');
if (o.rotulos && !o.empilha && w >= 15) s.push('<text class="rot-b" x="' + (x + w / 2).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="middle">' + nf(v) + '</text>');
if (o.empilha) acum += v;
});
});
if (o.linha) {
const vals = grupos.map((g) => g.l);
const mx = Math.max(o.linha.dec ? 0.1 : 1, Math.max.apply(null, vals.map((v) => v || 0)) * 1.1);
const pl = o.linha.dec ? ([0.5, 1, 2, 2.5, 5, 10, 20, 50].find((p) => mx / p <= 5) || 100) : passoRedondo(mx);
const tl = Math.ceil(mx / pl) * pl;
const yl = (v) => base - (base - topo) * v / tl;
for (let v = pl; v <= tl + 1e-9; v += pl) {
s.push('<text class="eixo eixo-p" x="' + (W - dir + 6) + '" y="' + (yl(v) + 3.5).toFixed(1) + '">' + (o.linha.dec ? v.toLocaleString('pt-BR') : nf(v)) + '</text>');
}
let d = '';
grupos.forEach((g, i) => {
if (g.l === null || g.l === undefined) return;
d += (d ? 'L' : 'M') + (esq + i * slot + slot / 2).toFixed(1) + ' ' + yl(g.l).toFixed(1);
});
if (d) s.push('<path class="linha-kpi" d="' + d + '"/>');
grupos.forEach((g, i) => {
if (g.l === null || g.l === undefined) return;
s.push('<circle class="ponto-kpi" cx="' + (esq + i * slot + slot / 2).toFixed(1) + '" cy="' + yl(g.l).toFixed(1) + '" r="' + (n > 24 ? 2.5 : 3) + '"/>');
});
}
grupos.forEach((g, i) => {
s.push('<rect class="alvo" x="' + (esq + i * slot).toFixed(1) + '" y="' + topo + '" width="' + slot.toFixed(1) + '" height="' + (base - topo + 22) +
'" tabindex="0" data-i="' + i + '" data-dica="' + esc(g.dica) + '"/>');
});
alvo.innerHTML = s.join('') + '</svg>';
}
function funilCli(alvo, etapas) {
const W = 640;
const HL = 38;
const G = 20;
const x0 = 128;
const x1 = 572;
const larg = x1 - x0;
const c = (x0 + x1) / 2;
const base = etapas[0][1];
const wd = (v) => (base ? 46 + (larg - 46) * Math.sqrt(Math.min(1, v / base)) : 46);
const s = ['<svg class="graf funil-svg" viewBox="0 0 ' + W + ' ' + (etapas.length * (HL + G) - G) + '" role="img" aria-label="Funil de ativação dos novos cadastros">'];
etapas.forEach((e, i) => {
const yT = i * (HL + G);
const wT = i ? wd(etapas[i - 1][1]) : larg;
const wB = i ? wd(e[1]) : larg;
const pts = [[c - wT / 2, yT], [c + wT / 2, yT], [c + wB / 2, yT + HL], [c - wB / 2, yT + HL]];
const dica = '<b>' + e[0] + '</b><br>' + nf(e[1]) + ' lojas · ' + pcV(e[1], base) + ' dos cadastrados' +
(i ? '<br>' + pcV(e[1], etapas[i - 1][1]) + ' da etapa anterior' : '');
s.push('<text class="f-rot" x="0" y="' + (yT + 23.5) + '">' + e[0] + '</text>' +
'<polygon class="f-forma" tabindex="0" points="' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" data-dica="' + esc(dica) + '"/>' +
'<text class="f-txt" x="' + c + '" y="' + (yT + 23.5) + '" text-anchor="middle">' + nf(e[1]) + '</text>' +
'<text class="f-pc" x="' + W + '" y="' + (yT + 23.5) + '" text-anchor="end">' + (base ? Math.round(100 * e[1] / base) + '%' : '—') + '</text>');
if (i < etapas.length - 1) s.push('<text class="f-conv" x="' + c + '" y="' + (yT + HL + 14) + '" text-anchor="middle">↓ ' + pcV(etapas[i + 1][1], e[1]) + '</text>');
});
alvo.innerHTML = s.join('') + '</svg>';
}
const NOME_UF = { SP: 'São Paulo', MG: 'Minas Gerais', RJ: 'Rio de Janeiro', ES: 'Espírito Santo', PR: 'Paraná', SC: 'Santa Catarina',
RS: 'Rio Grande do Sul', BA: 'Bahia', PE: 'Pernambuco', CE: 'Ceará', MA: 'Maranhão', PB: 'Paraíba', RN: 'Rio Grande do Norte',
AL: 'Alagoas', PI: 'Piauí', SE: 'Sergipe', GO: 'Goiás', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', DF: 'Distrito Federal',
PA: 'Pará', AM: 'Amazonas', TO: 'Tocantins', RO: 'Rondônia', AP: 'Amapá', AC: 'Acre', RR: 'Roraima' };
function regioesCli(alvo, lista) {
const soma = lista.reduce((a, g) => a + g.t, 0);
const max = Math.max(1, Math.max.apply(null, lista.map((g) => g.t)));
$('#n-reg-c').textContent = nf(soma) + ' lojistas · ' + nf(lista.reduce((a, g) => a + g.ufs.filter((x) => x.uf !== '—').length, 0)) + ' UFs';
alvo.innerHTML = lista.length ? lista.map((g) => '<div class="reg-linha"><span class="reg-nome">' + esc(g.reg) + '</span>' +
'<span class="reg-trilho"><span class="reg-barra" style="width:' + (100 * g.t / max).toFixed(2) + '%">' +
g.ufs.map((x) => {
const t = x.n + x.r;
const d = '<b>' + esc(x.uf === '—' ? 'Sem UF no cadastro' : x.uf + ' · ' + (NOME_UF[x.uf] || x.uf)) + '</b><br>' + nf(t) + ' lojistas · ' + pcV(t, soma) + ' do total' +
'<br>Novos: ' + nf(x.n) + ' · Reativados: ' + nf(x.r) + '<br>Acessaram: ' + nf(x.ac) + ' · Ofertaram: ' + nf(x.of) + ' · Compraram: ' + nf(x.co);
return '<span class="reg-seg" style="flex-grow:' + t + '" tabindex="0" data-dica="' + esc(d) + '">' + (t / g.t > 0.12 ? esc(x.uf) : '') + '</span>';
}).join('') + '</span></span>' +
'<span class="reg-val num"><b>' + nf(g.t) + '</b> <span class="dim">' + (soma ? Math.round(100 * g.t / soma) + '%' : '') + '</span></span>' +
'<span class="reg-leg">' + g.ufs.map((x) => '<span class="reg-uf">' + esc(x.uf) + ' <b class="num">' + nf(x.n + x.r) + '</b></span>').join('') + '</span></div>').join('')
: '<p class="dim">Nenhum novo cadastro nem reativação neste recorte.</p>';
}
function coorteCli(alvo, lista) {
const FX = ['até 30d', '31–60d', '61–90d', '91–180d'];
const cab = '<thead><tr><th rowspan="2">Mês do cadastro</th><th rowspan="2" class="n">Cadastrados</th>' +
['Abriram anúncio', 'Ofertaram', 'Compraram'].map((g) => '<th colspan="4" class="grp">' + g + ' pela 1ª vez</th>').join('') + '</tr><tr>' +
[0, 1, 2].map(() => FX.map((f, k) => '<th class="n' + (k ? '' : ' ini') + '">' + f + '</th>').join('')).join('') + '</tr></thead>';
alvo.innerHTML = '<table>' + cab + '<tbody>' + lista.slice().reverse().map((g) => '<tr' + (g.m === RC.ref ? ' class="sel"' : '') + '><td>' + esc(rotMes(g.m)) + '</td>' +
'<td class="n">' + nf(g.cad) + '</td>' + g.f.map((fx) => fx.map((v, k) => '<td class="n' + (k ? '' : ' ini') + (v ? '' : ' z') + '">' + nf(v) +
(g.inc[k] ? '<span class="ast">*</span>' : '') + '</td>').join('')).join('') + '</tr>').join('') + '</tbody></table>';
}
const roscaV = (v, tot) => {
const raio = 36;
const volta = 2 * Math.PI * raio;
const arco = tot ? Math.max(0, Math.min(1, v / tot)) * volta : 0;
return '<svg class="rosca" viewBox="0 0 88 88" aria-hidden="true"><circle class="r-fundo" cx="44" cy="44" r="' + raio + '"/>' +
(arco > 0 ? '<circle class="r-arco" cx="44" cy="44" r="' + raio + '" stroke-dasharray="' + arco.toFixed(2) + ' ' + volta.toFixed(2) +
'" transform="rotate(-90 44 44)"/>' : '') + '<text class="r-pc" x="44" y="49" text-anchor="middle">' + nf(v) + '</text></svg>';
};
const areaV = (hist, k, nome) => {
const W = 98;
const H = 80;
const base = H - 3;
const n = hist.length;
const passo = (W - 8) / (n - 1);
const vals = hist.map((g) => (g ? g[k] : null));
const max = Math.max(1, Math.max.apply(null, vals.map((v) => v || 0))) * 1.1;
const xDe = (i) => 4 + i * passo;
const yDe = (v) => base - (base - 6) * v / max;
let s = '<svg class="semana" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><line class="s-base" x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '"/>';
const pts = [];
vals.forEach((v, i) => { if (v !== null) pts.push([xDe(i), yDe(v)]); });
if (pts.length > 1) {
const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
s += '<path class="s-area" d="' + d + 'L' + pts[pts.length - 1][0].toFixed(1) + ' ' + base + 'L' + pts[0][0].toFixed(1) + ' ' + base + 'Z"/><path class="s-linha" d="' + d + '"/>';
}
if (vals[n - 1] !== null) s += '<circle class="s-hoje" cx="' + xDe(n - 1).toFixed(1) + '" cy="' + yDe(vals[n - 1]).toFixed(1) + '" r="3"/>';
hist.forEach((g, i) => {
const dica = g ? '<b>' + esc(rotMesLongo(g.m)) + '</b><br>' + nf(g[k]) + ' ' + esc(nome) : 'antes dos 12 meses';
s += '<rect class="s-alvo" x="' + (xDe(i) - passo / 2).toFixed(1) + '" y="0" width="' + passo.toFixed(1) + '" height="' + H + '" data-dica="' + esc(dica) + '"/>';
});
return s + '</svg>';
};
function cartaoCli(c, sel) {
const ind = IND_C[FC.ind];
const k = ind[0];
const g = GRUPO_C[FC.grupo];
const v = c[k];
const tot = RC.total[RC.ref][k];
const ant = RC.ref > 0 && c.hist[10] ? c.hist[10][k] : null;
const dv = ant === null ? null : v - ant;
const marcado = sel === c.comit;
const nome = D.mes.comitentes[c.comit];
return '<button type="button" class="cartao comit' + (sel !== null && !marcado ? ' apagado' : '') + '" data-cc="' + c.comit + '"' +
' aria-pressed="' + marcado + '" aria-label="' + esc((marcado ? 'Tirar o filtro do comitente ' : 'Filtrar pelo comitente ') + nome) + '">' +
'<span class="comit-topo"><span class="comit-nome">' + esc(nome) + '</span><span class="tag">' + nf(c.eventos) + (c.eventos === 1 ? ' evento' : ' eventos') + '</span></span>' +
'<span class="comit-meio"><span class="comit-graf"><span class="comit-ind">' + esc(g) + ' que acessaram <b class="num">' + nf(c.ac) + '</b></span>' +
'<span class="comit-minis"><span class="mini m-rosca" data-dica="' + esc('<b>' + esc(nome) + '</b><br>' + nf(v) + ' ' + g + ' ' + ind[1] + '<br>' +
pcV(v, tot) + ' dos ' + nf(tot) + ' do painel em ' + rotMes(RC.ref)) + '">' + roscaV(v, tot) + '</span>' +
'<span class="mini m-sem">' + areaV(c.hist, k, g + ' ' + ind[1]) + '</span></span>' +
'<span class="comit-num"><b class="num">' + nf(v) + ' ' + ind[1] + '</b><span class="sep">·</span><span>' +
(dv === null ? '<span class="dim">—</span>' : '<span class="pp">' + (dv > 0 ? '▲ +' : dv < 0 ? '▼ −' : '') + nf(Math.abs(dv)) + ' vs mês anterior</span>') + '</span></span></span>' +
'<span class="comit-st"><span class="tot">Acessaram<b class="num">' + nf(c.ac) + '</b></span><span>Ofertaram<b class="num">' + nf(c.of) + '</b></span>' +
'<span>Compraram<b class="num">' + nf(c.co) + '</b></span>' +
(FC.grupo === 'todos' ? '<span class="lin-nr">Novos<b class="num">' + nf(c.nov) + '</b></span><span>Reativados<b class="num">' + nf(c.rea) + '</b></span>' : '') +
'</span></span>' + (c.valor ? '<span class="comit-rodape">Comprado <b class="num">' + rs(c.valor) + '</b></span>' : '') + '</button>';
}
function renderCli() {
contaFiltros();
if (FC.dia !== '' && FC.diaMes !== FM.mes) FC.dia = '';
RC = calculaCli(D, Object.assign({}, FM, FC));
const k = RC.kpi;
const ref = RC.ref;
const um = (id, v) => { $('#' + id).textContent = v; };
um('kc-nov', nf(k.novos));
um('kc-nov-pc', k.novos ? pc(k.n_ac / k.novos) + ' abriram anúncio' : 'nenhum cadastro em ' + rotMes(ref));
$('#kc-nov-bar').innerHTML = trilho(k.novos ? k.n_ac / k.novos : null);
um('kc-nov-ac', nf(k.n_ac)); um('kc-nov-of', nf(k.n_of)); um('kc-nov-co', nf(k.n_co));
um('kc-rea', nf(k.reat));
um('kc-rea-pc', k.reat ? pc(k.r_ac / k.reat) + ' abriram anúncio' : 'nenhuma reativação em ' + rotMes(ref));
$('#kc-rea-bar').innerHTML = trilho(k.reat ? k.r_ac / k.reat : null);
um('kc-rea-ac', nf(k.r_ac)); um('kc-rea-of', nf(k.r_of)); um('kc-rea-co', nf(k.r_co));
const nr = k.novos + k.reat;
um('kc-of', nf(k.nr_of));
um('kc-of-pc', nr ? pc(k.nr_of / nr) + ' dos novos e reativados' : '—');
$('#kc-of-bar').innerHTML = trilho(nr ? k.nr_of / nr : null);
um('kc-of-l', nf(k.nr_lances)); um('kc-of-ll', k.nr_of ? (k.nr_lances / k.nr_of).toFixed(1).replace('.', ',') : '—');
um('kc-co', nf(k.nr_co));
um('kc-co-pc', nr ? pc(k.nr_co / nr) + ' dos novos e reativados' : '—');
$('#kc-co-bar').innerHTML = trilho(nr ? k.nr_co / nr : null);
um('kc-co-v', nf(k.nr_compras)); um('kc-co-r', rs(k.nr_valor));
const ind = IND_C[FC.ind];
const g = GRUPO_C[FC.grupo];
const sel = FM.comit === '' ? null : Number(FM.comit);
um('comit-rot-c', 'Comitentes com evento em ' + rotMesLongo(ref));
const lista = RC.por_comit.slice().sort((a, b) => b[ind[0]] - a[ind[0]] || b.ac - a.ac || a.comit - b.comit);
$('#g-comit-c').innerHTML = lista.length ? lista.map((c) => cartaoCli(c, sel)).join('') : '<p class="dim">Nenhum comitente com lojista neste recorte.</p>';
funilCli($('#funil-c'), RC.funil);
um('n-funil-c', nf(k.novos) + ' cadastros em ' + rotMes(ref));
regioesCli($('#g-reg-c'), RC.regioes);
const soN = FC.grupo !== 'reat';
const soR = FC.grupo !== 'novos';
const serie = (x) => [soN ? x.nov : 0, soR ? x.rea : 0];
barrasL($('#g-dia-c'), RC.dias.map((x) => ({ rot: rotDiaM2(x.k), v: serie(x), l: x.tot,
dica: '<b>' + esc(rotDiaMLongo2(x.k)) + '</b><br>Total: ' + nf(x.tot) + ' lojistas<br><span class="amostra bc-nov"></span>Novos: ' + nf(x.nov) +
'<br><span class="amostra bc-rea"></span>Reativados: ' + nf(x.rea) + '<br><span class="dim">' +
(RC.dia === x.k ? 'clique para ver o mês inteiro nas horas' : 'clique para ver as horas deste dia') + '</span>' })),
{ series: ['bc-nov', 'bc-rea'], linha: {}, rotulos: true, sel: RC.dia >= 0 ? RC.dia : null });
um('n-dia-c', nf(RC.meses[ref].ac) + ' lojistas em ' + rotMes(ref));
barrasL($('#g-hora-c'), RC.horas.map((x) => ({ rot: x.h + 'h', v: serie(x), l: x.tot,
dica: '<b>' + x.h + 'h às ' + x.h + 'h59' + (RC.dia >= 0 ? ' · ' + esc(rotDiaMLongo2(RC.dia)) : '') + '</b><br>Total: ' + nf(x.tot) +
' lojistas<br><span class="amostra bc-nov"></span>Novos: ' + nf(x.nov) + '<br><span class="amostra bc-rea"></span>Reativados: ' + nf(x.rea) })),
{ series: ['bc-nov', 'bc-rea'], linha: {} });
um('n-hora-c', RC.dia >= 0 ? rotDiaMLongo2(RC.dia) : rotMes(ref));
coorteCli($('#coorte-c'), RC.coorte);
um('n-coorte-c', nf(RC.coorte.reduce((t, g) => t + g.cad, 0)) + ' cadastros em 12 meses');
um('n-ofan-c', 'veículos dos eventos');
['g-nr-ac-c', 'g-nr-of-c', 'g-nr-co-c'].forEach((x) => um(x + '-n', GRUPO_C[FC.grupo] + (FM.resp === '' ? '' : ' · ' + nomeCons(FM.resp))));
barrasL($('#g-ofan-c'), RC.meses.map((x, m) => ({ rot: rotMesEixo(m), v: [x.veiculos, x.vendidos], l: x.veiculos ? x.lances_todos / x.veiculos : null,
dica: '<b>' + esc(rotMesLongo(m)) + '</b><br><span class="amostra bc-cin"></span>Veículos: ' + nf(x.veiculos) + '<br><span class="amostra bc-ven"></span>Vendidos: ' +
nf(x.vendidos) + ' (' + pcV(x.vendidos, x.veiculos) + ')<br>Lances: ' + nf(x.lances_todos) + '<br>Lances por veículo: ' +
(x.veiculos ? (x.lances_todos / x.veiculos).toFixed(2).replace('.', ',') : '—') })), { series: ['bc-cin', 'bc-ven'], linha: { dec: true }, sel: ref });
[['ac', 'ac1', 'g-nr-ac-c', 'Abriram anúncio', 'abriu o 1º anúncio'], ['of', 'of1', 'g-nr-of-c', 'Ofertaram', 'deu o 1º lance'],
['co', 'co1', 'g-nr-co-c', 'Compraram', 'fez a 1ª compra']].forEach((p) => {
barrasL($('#' + p[2]), RC.meses_r.map((x, m) => ({ rot: rotMes(m).slice(0, 3), v: [x[p[1]], x[p[0]] - x[p[1]]],
dica: '<b>' + esc(rotMesLongo(m)) + '</b><br>' + p[3] + ': ' + nf(x[p[0]]) + '<br><span class="amostra bc-nov"></span>Novos (' + p[4] + ' no mês): ' +
nf(x[p[1]]) + ' (' + pcV(x[p[1]], x[p[0]]) + ')<br><span class="amostra bc-cin"></span>Recorrentes: ' + nf(x[p[0]] - x[p[1]]) })),
{ series: ['bc-nov', 'bc-cin'], empilha: true, sel: ref, alt: 220 });
});
consultCli();
rankingCli();
}
const NOME_TIPO = { n: 'Novo cadastro', r: 'Reativado', '': '—' };
const NOME_CANAL = {};
D.canais.forEach((c) => { NOME_CANAL[c[0]] = c[1]; });
const COLS_LJ = [
{ k: 'pos', t: '#', n: 1, asc: 1, h: (r) => nf(r.pos) },
{ k: 'nome', t: 'Lojista' },
{ k: 'tipo', t: 'Cliente' },
{ k: 'cons', t: 'Consultor' },
{ k: 'canal', t: 'Canal' },
{ k: 'uf', t: 'UF' },
{ k: 'dias', t: 'Dias com acesso', n: 1, h: (r) => nf(r.dias) },
{ k: 'lances', t: 'Lances', n: 1, h: (r) => nf(r.lances) },
{ k: 'compras', t: 'Compras', n: 1, h: (r) => nf(r.compras) },
{ k: 'valor', t: 'Valor comprado', n: 1, h: (r) => (r.valor ? rs(r.valor) : '—') }
];
function rankingCli() {
const nomes = D.mes.cli.nomes || [];
const linhas = RC.ranking.map((x) => ({ pos: x.pos, nome: nomes[x.l] || '—', tipo: NOME_TIPO[x.tipo], cons: D.consultores.length ? nomeCons(x.resp) : '—',
canal: NOME_CANAL[x.wl] || '—', uf: x.uf || '—', dias: x.dias, lances: x.lances, compras: x.compras, valor: x.valor }));
tabela('lj-c', COLS_LJ, linhas);
um2('n-lj-c', nf(linhas.length) + ' lojistas em ' + rotMes(RC.ref));
}
const nomeCons = (k) => (k === 'nd' || k === -1 ? 'Fora da carteira' : D.consultores[Number(k)] || ('consultor ' + k));
const roscaP = (p, rot) => {
const raio = 52;
const volta = 2 * Math.PI * raio;
const arco = p === null ? 0 : Math.max(0, Math.min(1, p)) * volta;
return '<svg class="rosca rosca-g" viewBox="0 0 128 128" role="img" aria-label="' + esc(rot) + '"><circle class="r-fundo" cx="64" cy="64" r="' + raio + '"/>' +
(arco > 0 ? '<circle class="r-arco" cx="64" cy="64" r="' + raio + '" stroke-dasharray="' + arco.toFixed(2) + ' ' + volta.toFixed(2) +
'" transform="rotate(-90 64 64)"/>' : '') + '<text class="r-pc" x="64" y="72" text-anchor="middle">' + (p === null ? '—' : pc(p)) + '</text></svg>';
};
const um2 = (id, v) => { $('#' + id).textContent = v; };
function consultCli() {
const tem = D.consultores.length > 0;
$('#sec-cons-c').hidden = !tem;
if (!tem) return;
const ind = IND_C[FC.ind][0];
const sel = FM.resp;
const chave = (c) => (c.r < 0 ? 'nd' : String(c.r));
const lista = RC.consult.filter((c) => c.r >= 0).sort((a, b) => b[ind] - a[ind] || b.ac - a.ac || a.r - b.r);
const max = Math.max(1, Math.max.apply(null, lista.map((c) => Math.max(c.ac, c.of, c.co))));
const barra = (v, cls) => '<span class="cons-b"><span class="cons-t"><span class="cons-f ' + cls + '" style="width:' + (100 * v / max).toFixed(2) + '%"></span></span>' +
'<b class="num">' + nf(v) + '</b></span>';
const fora = RC.consult.filter((c) => c.r < 0)[0] || { r: -1, ac: 0, of: 0, co: 0 };
const tot = lista.reduce((t, c) => t + c.ac, 0);
um2('n-cons-c', nf(tot) + ' ' + GRUPO_C[FC.grupo] + ' das carteiras acessaram em ' + rotMes(RC.ref));
$('#g-cons-c').innerHTML = lista.map((c) => {
const k = chave(c);
const dica = '<b>' + esc(nomeCons(k)) + '</b> · ' + esc(rotMesLongo(RC.ref)) + '<br><span class="amostra s-ac"></span>Acessaram: ' + nf(c.ac) +
'<br><span class="amostra s-of"></span>Ofertaram: ' + nf(c.of) + ' (' + pcV(c.of, c.ac) + ' de quem acessou)<br><span class="amostra s-co"></span>Compraram: ' + nf(c.co) +
(c.r >= 0 ? '<br>Lojistas na carteira: ' + nf(c.cart) : '') + '<br><span class="dim">' + (sel === k ? 'clique para ver todos' : 'clique para filtrar a rosca e os gráficos de baixo') + '</span>';
return '<button type="button" class="cons-linha' + (sel === k ? ' sel' : sel !== '' ? ' apaga' : '') + '" data-cons="' + k + '" aria-pressed="' + (sel === k ? 'true' : 'false') +
'" data-dica="' + esc(dica) + '"><span class="cons-nome">' + esc(nomeCons(k)) + '</span><span class="cons-barras">' +
barra(c.ac, 's-ac') + barra(c.of, 's-of') + barra(c.co, 's-co') + '</span></button>';
}).join('') +
'<button type="button" class="cons-fora' + (sel === 'nd' ? ' sel' : sel !== '' ? ' apaga' : '') + '" data-cons="nd" aria-pressed="' + (sel === 'nd' ? 'true' : 'false') +
'" title="' + (sel === 'nd' ? 'Clique para ver todos' : 'Clique para filtrar os gráficos de baixo pelas lojas fora da carteira') + '"><b>Fora da carteira</b> ' +
'<span class="num">' + nf(fora.ac) + '</span> acessaram · <span class="num">' + nf(fora.of) + '</span> ofertaram · <span class="num">' + nf(fora.co) +
'</span> compraram</button>';
const cs = RC.consult.filter((c) => c.r >= 0);
const alvo = sel === '' ? cs : cs.filter((c) => String(c.r) === sel);
const cart = alvo.reduce((t, c) => t + c.cart, 0);
const ac = alvo.reduce((t, c) => t + c.cart_ac, 0);
um2('t-cart-c', sel === '' ? 'Todas as carteiras' : nomeCons(sel));
um2('n-cart-c', rotMes(RC.ref));
if (sel === 'nd') {
$('#g-cart-c').innerHTML = roscaP(null, 'Fora da carteira: sem total para comparar');
$('#v-cart-c').innerHTML = '<span>Acessaram<b class="num">' + nf(fora.ac) + '</b></span>';
return;
}
const p = cart ? ac / cart : null;
$('#g-cart-c').innerHTML = roscaP(p, pcV(ac, cart) + ' dos lojistas da carteira acessaram');
$('#v-cart-c').innerHTML = '<span>Acessaram<b class="num">' + nf(ac) + '</b></span><span>Sem acesso<b class="num">' + nf(cart - ac) + '</b></span>' +
'<span>Na carteira<b class="num">' + nf(cart) + '</b></span>';
}
$('#g-cons-c').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-cons]');
if (!b) return;
const k = b.getAttribute('data-cons');
FM.resp = FM.resp === k ? '' : k;
montaFiltrosMes();
renderCli();
});
const rotDiaM2 = (k) => String(k + 1).padStart(2, '0') + '/' + MESES_D[RC.ref].slice(5, 7);
const rotDiaMLongo2 = (k) => SEMANA[new Date(Date.UTC(Number(MESES_D[RC.ref].slice(0, 4)), Number(MESES_D[RC.ref].slice(5, 7)) - 1, k + 1)).getUTCDay()] + ' ' + rotDiaM2(k);
const escolheDia = (ev) => {
const r = ev.target.closest ? ev.target.closest('rect.alvo[data-i]') : null;
if (!r) return;
const k = r.getAttribute('data-i');
FC.dia = FC.dia === k ? '' : k;
FC.diaMes = FM.mes;
renderCli();
};
$('#g-dia-c').addEventListener('click', escolheDia);
$('#g-dia-c').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') escolheDia(ev); });
$('#g-comit-c').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-cc]');
if (!b) return;
const c = b.getAttribute('data-cc');
FM.comit = FM.comit === c ? '' : c;
montaFiltrosMes();
renderCli();
});
[['seg-kpi-c', 'ind'], ['seg-cli', 'grupo']].forEach((p) => {
$('#' + p[0]).addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-v]');
if (!b) return;
FC[p[1]] = b.getAttribute('data-v');
alterna(p[0], FC[p[1]]);
renderCli();
});
});
const renderAba = () => (aba === 'cli' ? renderCli() : renderMes());
$('#seg-aba').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-v]');
if (!b) return;
trocaAba(b.getAttribute('data-v'));
});
function trocaAba(a2) {
aba = a2;
alterna('seg-aba', aba);
const cli = aba === 'cli';
$('#v-dia').hidden = aba !== 'dia';
$('#v-mes').hidden = aba !== 'mes';
$('#v-cli').hidden = !cli;
$('#fil-dia').hidden = aba !== 'dia';
$('#fil-mes').hidden = aba === 'dia';
$('#g-kpi').hidden = cli;
$('#g-modo').hidden = cli;
$('#g-kpi-c').hidden = !cli;
$('#g-cli').hidden = !cli;
$('#f-m-resp').closest('.fg').hidden = !cli || !D.consultores.length;
if (aba === 'mes') renderMes(); else if (cli) renderCli(); else render();
}
function redesenhaIndicador() {
if (aba === 'mes') { desenhaMes(); return; }
desenhaAtivos();
desenhaComitentes();
desenhaEventos();
}
let esperaLk = null;
document.addEventListener('click', (ev) => {
const a = ev.target.closest ? ev.target.closest('a[target="_blank"]') : null;
if (!a) return;
ev.preventDefault();
const url = a.href;
let w = null;
try { w = window.open(url, '_blank'); if (w) w.opener = null; } catch (e) { w = null; }
if (w) return;
let copiou = false;
try {
const t = document.createElement('textarea');
t.value = url;
t.style.position = 'fixed';
t.style.opacity = '0';
document.body.appendChild(t);
t.select();
copiou = document.execCommand('copy');
document.body.removeChild(t);
} catch (e) { copiou = false; }
const cx = $('#dica-lk');
cx.innerHTML = '<b>' + (copiou ? 'Link copiado' : 'O navegador bloqueou a abertura') + '</b>' +
'<span class="dim sub">Abra uma nova aba e cole o endereço:</span><span class="lk-url"></span>';
cx.querySelector('.lk-url').textContent = url;
cx.hidden = false;
clearTimeout(esperaLk);
esperaLk = setTimeout(() => { cx.hidden = true; }, 12000);
});
let espera = null;
let largAnt = window.innerWidth;
window.addEventListener('resize', () => {
if (window.innerWidth === largAnt) return;
largAnt = window.innerWidth;
clearTimeout(espera);
espera = setTimeout(() => { if (aba === 'mes') renderMes(); else if (aba === 'cli') renderCli(); else { desenhaAtivos(); render(); } }, 150);
});
$('#gloss-lista').innerHTML = D.glossario.map((g) =>
'<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>').join('');
$('#gloss-n').textContent = D.glossario.length + ' termos';
$('#gerado').textContent = dt(D.agora);
$('#base').textContent = nf(D.eventos.length) + ' eventos dos canais ' + D.canais.map((c) => c[0]).join(', ') +
' com fim desde ' + rotDia(0) + '/' + D.piso_dia.slice(0, 4) +
(D.carteira_em ? ' · carteira comercial de ' + D.carteira_em.slice(8, 10) + '/' + D.carteira_em.slice(5, 7) + '/' + D.carteira_em.slice(0, 4) : '');
const ICO = {
claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
escuro: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>'
};
function tema(t) {
document.documentElement.dataset.tema = t;
$('#logo').src = LOGO[t].extensa;
$('#logo-curta').src = LOGO[t].curta;
const alvo = t === 'escuro' ? 'claro' : 'escuro';
const b = $('#b-tema');
b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[alvo] + '</svg>';
b.setAttribute('aria-label', 'Mudar para o tema ' + alvo);
b.setAttribute('title', 'Tema ' + alvo);
}
tema(document.documentElement.dataset.tema || 'escuro');
$('#b-tema').addEventListener('click', () =>
tema(document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'));
gaveta(false);
montaFiltros();
montaFiltrosMes();
trocaAba('mes');
}*/}
const t = TXT.toString();
return [{ json: { APP: t.slice(t.indexOf('/*') + 2, t.lastIndexOf('*/')) } }];
` }
  }
});

const pecasTexto = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Peças do Texto',
    position: [560, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const ICONE = $('Peças do Tema').first().json.ICONE;
const GLOSSARIO_TXT = [
['Evento no painel', 'Evento que alveja algum dos canais {canais}, que já abriu as ofertas e termina a partir de {dias} dias atrás: os ativos e os encerrados recentes. Agendado, com as ofertas ainda fechadas, não entra.'],
['Filtros', 'Na aba lateral. Whitelabel, comitente, categoria, mês de referência, evento e as datas de início e de fim do evento. Whitelabel e as datas, com a situação do topo, escolhem os eventos; comitente e categoria recortam os veículos; evento mostra os veículos do evento escolhido. Categoria: Leves (motos inclusive), Pesados, Equipamentos ou Não informada, a do cadastro do veículo; os lojistas não a seguem.'],
['Comitente', 'A loja que anuncia o veículo no evento — o banco, a locadora ou a frota que está vendendo.'],
['Responsável', 'O consultor comercial dono da loja na carteira comercial, pelo CNPJ. Recorta as lojas: acessos, ofertas e vendas de quem é da carteira dele. Os veículos não têm responsável, então os cartões e as barras de veículos ativos não mudam com ele. Não distribuído: loja fora da carteira.'],
['Data', 'De e Até escolhem os dias dos dois gráficos e da tabela de veículos. Os cartões mostram os eventos ativos no dia do Até — hoje, sem filtro.'],
['Eventos ativos', 'Eventos abertos no dia: do dia do início das ofertas ao dia do fim. Embaixo, os veículos distintos desses eventos e os comitentes deles.'],
['Status nos cartões', 'De cada veículo dos eventos ativos no dia, vale a negociação no evento mais recente. Os status formam um funil: Com oferta conta todo veículo que recebeu lance até o dia, inclusive os que depois atingiram o VMV, venderam ou foram removidos; VMV atingido conta os que alcançaram o VMV e os vendidos; Vendidos cabe em VMV atingido, que cabe em Com oferta. Removidos fica à parte. O mesmo carro num feirão que fecha e noutro que abre no mesmo dia conta uma vez. O percentual é sobre os veículos dos eventos ativos. Num dia passado, lances e vendas contam só até aquele dia — Com oferta e Vendidos são os do gráfico no mesmo dia —, mas removido e a fase (aberto, em análise, encerrado) são os de hoje: o banco não guarda o status de cada dia.'],
['Indicador e Todos/Novos', 'Os botões no topo da página. Indicador: com acesso, com oferta ou vendidos. Veículos: todos ou só os novos do dia. Valem juntos para a rosca dos cartões, o termômetro da lista de eventos e o gráfico de veículos ativos por dia — os três mostram a mesma conta: dos veículos ativos no dia (com Novos, dos que estrearam no dia), quantos já tiveram o anúncio aberto, receberam lance ou foram vendidos no evento, do começo dele até aquele dia.'],
['Cartões por comitente', 'Logo abaixo dos números do dia, três por linha, um cartão por comitente com evento ativo no dia. À esquerda, sob o nome do indicador, dois gráficos do indicador do topo para os veículos do comitente: a rosca, com o percentual do dia no centro, e a linha dos últimos 7 dias, um ponto por dia (preenchimento transparente embaixo, o ponto de hoje marcado, o valor de cada dia no balão), com a linha de referência tracejada na meta — a mesma do título do cartão e do traço da rosca. Embaixo deles, na mesma linha, quantos de quantos e a diferença em pontos percentuais (p.p.) para o dia anterior, com a seta e sem cor. À direita, os status: veículos dos eventos ativos, com oferta, VMV atingido, vendidos e removidos. A base da rosca são os veículos ativos no dia. A luz do cartão, no canto, e a cor dos dois gráficos olham para a META: verdes com o indicador do dia na meta ou acima, vermelhas abaixo; sem meta (Com acesso, ou comitente fora da planilha), azul. A mesma cor vale para cada linha da lista de eventos. Clicar num cartão filtra o painel inteiro por aquele comitente; clicar de novo tira o filtro. Os cartões seguem os outros filtros (canal, evento, responsável, data), mas não o de comitente: o escolhido fica marcado e os demais, apagados.'],
['Lista de eventos', 'Abaixo dos cartões, uma linha por evento ativo no dia: os mesmos status e o termômetro do indicador do topo, com a diferença em p.p. para o dia anterior; a linha acende verde quando o indicador subiu e vermelha quando caiu, e o termômetro ganha a mesma cor, como os cartões. Clicar numa linha filtra pelo evento; clicar de novo tira. Ela segue o comitente escolhido: com um cartão marcado, só os eventos dele. Nasce fechada; abre ao escolher um comitente ou ao clicar no título.'],
['Com oferta', 'Recebeu lance de alguma loja até o dia, ou foi vendido — em qualquer status: inclui os que atingiram o VMV, os vendidos e os removidos que tinham lance. Hoje, é o mesmo número do gráfico com o indicador Com oferta. Abertos: ainda recebendo lance. Em análise: a decisão está com o comprador ou com o vendedor. Encerrados: o resto (rejeitados, vendidos, removidos, fechados).'],
['VMV atingido', 'O maior lance alcançou o valor mínimo de venda (VMV), ou o veículo foi vendido — em qualquer status. Abertos, em análise e encerrados como em Com oferta.'],
['Vendidos', 'Aguardando pagamento, aguardando confirmação de pagamento ou vendido. O valor é a soma das ofertas vencedoras.'],
['Removidos', 'Tirados do evento sem chegar à venda: cancelados ou suspensos. Os que tinham lance contam também em Com oferta.'],
['Meta', 'Do % vendidos (a meta do % com oferta não aparece por enquanto), por whitelabel, comitente e categoria — só Leves (motos inclusive) e Pesados; Equipamentos e Não informada não têm meta —, da planilha de metas no SharePoint, que tem uma aba por mês (2026-11) com a meta mensal. O veículo leva a meta do whitelabel do evento dele; evento de mais de um whitelabel leva a média das metas deles. Vale a meta do mês de referência: no Mensal, a aba de cada mês; no Diário, a meta mensal do mês de cada dia. A meta de um recorte é a média das metas dos veículos dele. Com acesso e com oferta não mostram meta.'],
['Veículos ativos por dia', 'Veículos distintos com negociação num evento aberto no dia. A barra separa os que já estavam em evento dos novos do dia.'],
['Novo', 'Veículo que estreou no dia: o dia de início das ofertas do primeiro evento da vida dele, em qualquer canal. O carro que volta num feirão seguinte não é novo de novo. Na tabela, a data da estreia fica embaixo do veículo.'],
['% com acesso, com oferta, vendidos', 'A linha do gráfico, escolhida nos botões do indicador, no topo da página: dos veículos ativos no dia, quantos já tiveram o anúncio aberto por alguma loja, receberam lance ou foram vendidos (pela data da oferta vencedora) no evento, do começo dele até aquele dia — a negociação do evento mais recente ativo no dia, a mesma dos cartões. Vendido conta como com oferta. No dia de hoje, com oferta e vendidos fecham com os cartões. Com Novos, a conta é só dos novos do dia.'],
['Lojistas por dia', 'Lojas distintas por dia, com o número de cada dia no ponto. Acessaram: abriram algum anúncio dos eventos filtrados. Ofertaram: deram lance. Compraram: têm a oferta vencedora de uma venda, no dia dela. Embaixo, as lojas distintas do período inteiro.'],
['Acessos (tabela)', 'Lojas distintas que abriram o anúncio do veículo no período. Uma loja que abriu dez vezes conta uma.'],
['Ofertas', 'Lances nas negociações do veículo no período e, embaixo, quantas lojas deram lance.'],
['Maior oferta', 'O maior lance do veículo nas negociações do período.'],
['% FIPE e % VMV', 'A maior oferta dividida pela FIPE do anúncio e pelo valor mínimo de venda (VMV) que o comitente aceita. 100% ou mais no VMV = VMV atingido.'],
['Evento e resultado', 'Na tabela, o evento mais recente do veículo no período e o status da negociação nele. Quando vendeu, a loja compradora e o valor.'],
['Farol', 'A bolinha antes do veículo. Vermelho: sem oferta. Amarelo: há oferta, mas nenhuma chegou ao VMV (ou o VMV não foi informado). Verde: alguma oferta alcançou o VMV.'],
['Link do anúncio', 'Abre o anúncio mais recente do veículo — na vitrine do C6 quando o evento é só dos canais do C6, no cars2you.com.br nos demais.'],
['Visão Mensal', 'O painel mostra os últimos 12 meses: o mês corrente, até hoje, e os 11 anteriores. Os cartões com os status do sistema, os cartões por comitente, a tabela de eventos do mês, os dois gráficos (em meses ou nos dias do mês de referência) e a tabela de veículos do mês. A visão diária ficou escondida em 24/11.'],
['Evento no mensal', 'O mesmo recorte de canais, ativo em algum dia do mês, aberto ou já finalizado. Evento com mais de {dias_max} dias de ofertas fica fora: é depósito de anúncios, não evento. Os testes ficam fora: loja com "teste" no nome, como comitente ou lojista, e evento com "teste", "treinamento" ou "demonstração" no nome, ou só com veículos de comitente de teste.'],
['Situação do evento', 'Os botões Eventos, no canto do topo: Ativos, Finalizados ou Todos (o painel abre nele). Finalizado: o sistema encerrou o evento e o horário de fim já passou — as duas coisas. Ativo: o resto (aberto, em prorrogação ou ainda não encerrado). Com Ativos, cada veículo conta se o evento mais recente dele no mês ainda está ativo, e a meta dos cartões passa a ser a meta do evento. Num mês fechado não há evento ativo.'],
['Início e fim do evento', 'Dois filtros de data no Mensal, cada um com De e Até: o dia em que o evento abriu as ofertas e o dia em que termina. Escolhem os eventos; o veículo conta pelo evento mais recente dele no mês.'],
['Veículo no mês', 'Veículo distinto com negociação num evento ativo no mês. Novo no mês: estreou no mês. O status é o da negociação no evento mais recente dele no mês — o dono dele no mês —; nos meses fechados, é o desfecho. Se essa negociação foi removida (suspensa ou cancelada), o veículo sai do mês. O comitente é o dessa negociação. Com um evento escolhido, contam os veículos do evento, cada um pela negociação dele no evento.'],
['Status no mês', 'Os status do sistema, da negociação mais recente de cada veículo no mês. Os cinco grupos não se cruzam e somam os veículos do mês. Ativos: negociação ativa, ainda recebendo lance. Em análise: a oferta está na mesa, com o comprador ou com o vendedor. Vendidos: aguardando pagamento, aguardando confirmação de pagamento ou vendido. Não vendidos: o evento passou e não vendeu — sem ofertas, vendedor ou comprador rejeitou, ou a venda foi cancelada depois de fechada. Os removidos (suspensos ou cancelados) não entram no Mensal: não contam nos veículos, nos percentuais, nos gráficos, nos lojistas, nas tabelas nem nas metas.'],
['Valor vendido', 'No mensal, cartão próprio ao lado dos Vendidos: a soma das ofertas vencedoras dos veículos vendidos no mês. Embaixo, a variação em % e a diferença em reais contra o mês anterior.'],
['% no mês', 'Dos veículos ativos no mês, quantos já tiveram o anúncio aberto, receberam lance ou foram vendidos no evento — a negociação do evento mais recente dele no mês, como nos cartões. Vendidos é o mesmo número do cartão do mês.'],
['Cartões por comitente no mês', 'Como no diário, para o mês escolhido no filtro Mês: a rosca é o indicador no mês, a área mostra os 12 meses até ele e a diferença em p.p. é contra o mês anterior. À direita, os veículos e os status do sistema; a quantidade do indicador fica embaixo da rosca ("44 de 1.800").'],
['Lojistas por mês', 'Lojas distintas que abriram anúncio, deram lance ou compraram nos eventos do recorte — no mês, ou em cada dia do mês de referência. Uma loja ativa no mês inteiro conta uma vez. Seguem canal, evento, situação, datas e comitente (pelos eventos do comitente); não seguem a categoria. Embaixo, os números do mês escolhido.'],
['Tabela de eventos do mês', 'Abaixo dos cartões por comitente, uma linha por evento ativo em algum dia do mês de referência: o fim do evento, os veículos e os status do sistema, o termômetro do indicador do topo com a meta do mês, e a meta do evento — verde quando o evento já está nela ou acima, vermelha abaixo; no finalizado, traço. Clicar no título de uma coluna ordena por ela; de novo, inverte. Clicar numa linha filtra pelo evento; clicar de novo solta.'],
['Meta do evento', 'O % que os eventos ativos precisam atingir para o mês fechar na meta, considerando o volume do mês e o que os eventos finalizados já fizeram: (meta do mês × veículos do mês − realizado nos finalizados) ÷ veículos dos eventos ativos, entre 0% e 100% — 0% quando a meta do mês já está garantida, 100% com aviso quando não dá mais para chegar. É calculada por whitelabel, comitente e categoria, com cada veículo pelo evento mais recente dele no mês; a de um evento, de um comitente ou dos cartões é a média dos grupos dos veículos ativos deles. Os filtros não a mudam. Conta só os veículos que já estão em eventos do mês: um evento que abre depois muda a meta dos ativos. Aparece na tabela de eventos e, com Ativos, nos cartões. Só com o indicador Vendidos.'],
['Faltam', 'Quantos veículos ainda precisam ser vendidos para chegar à meta: meta × veículos − realizado, arredondado para cima. Nos cartões, ao lado da meta que eles mostram; na tabela de eventos, contra a meta do evento. Num mês fechado, faltaram.'],
['Dias do mês', 'Os botões 12 meses e Dias do mês nos dois gráficos do Mensal: os dias do mês de referência (até hoje no mês corrente), com os mesmos filtros. Veículo ativo no dia e o percentual acumulado no evento até o dia, como no Diário. Os lojistas são os dos eventos do mês: quem abriu no dia o anúncio de um evento que fechou no mês anterior conta no Diário e não aqui.'],
['Tabela de veículos do mês', 'No fim da página, um veículo por linha, como a tabela de veículos do Diário, com os mesmos filtros do painel: sem evento escolhido, cada veículo vem pelo evento mais recente dele no mês; com um evento, os veículos dele, cada um pela negociação naquele evento. Os doze meses têm a tabela. Acessos, ofertas, maior oferta e resultado são os do evento da linha. Exportar CSV baixa as linhas da tabela — todas, com a busca e na ordem escolhida — num arquivo que abre no Excel.'],
['Aba Clientes', 'Os lojistas dos canais {canais} no mês de referência: os novos cadastros, os reativados e o que fizeram nos eventos do painel, com os mesmos filtros da aba Eventos (a gaveta e Ativos, Finalizados ou Todos). Lojas com "teste" no nome ficam fora. A categoria não recorta lojistas: a loja age no evento, não na categoria do veículo (as ofertas por anúncio contam os veículos da categoria e todos os lances). O registro de acessos começa em 31/08/2025 e não tem os dias de 06/02 a 11/03/2026: nos primeiros meses e perto desse buraco, reativados e novos de acesso podem sair a mais.'],
['Novo cadastro', 'Loja cadastrada no mês de referência, pelo canal do cadastro. O Whitelabel da gaveta recorta também o canal da loja.'],
['Reativado', 'Loja cadastrada antes do mês que acessou a plataforma no mês e não tinha acessado nos 6 meses anteriores (qualquer acesso, de qualquer canal). O registro de acessos começa em 31/08/2025 e não tem os dias de 06/02 a 11/03/2026: nos primeiros meses e nos que olham para esse buraco, a reativação pode sair a mais.'],
['Acessaram, ofertaram, compraram', 'Na aba Clientes: abriram anúncio, deram lance ou têm a oferta vencedora de uma venda nos eventos do mês que passam nos filtros — a regra dos Lojistas por mês. Comitente recorta pelo anúncio: a loja conta para o comitente cujo anúncio abriu. A categoria não recorta lojistas.'],
['Indicador e Clientes', 'Os botões da aba Clientes. Indicador: acessaram, ofertaram ou compraram, em volume de lojistas, nos cartões por comitente. Clientes: todos os lojistas, só os novos cadastros ou só os reativados do mês; vale para os cartões por comitente, as regiões, os acessos por dia e por hora e os novos vs recorrentes.'],
['Cartões por comitente (Clientes)', 'Um por comitente com lojista no mês, do maior para o menor no indicador. A rosca mostra quantos lojistas acessaram (ou ofertaram, ou compraram) nos anúncios do comitente, e o arco é a parte dele no total do painel no mês; a linha, o mesmo volume nos 12 meses; embaixo, a diferença em lojistas contra o mês anterior. À direita, acessaram, ofertaram, compraram e, deles, quantos são novos e reativados. Uma loja conta em todo comitente cujo anúncio abriu: os cartões não somam o total. Clicar filtra a aba pelo comitente.'],
['Funil de ativação', 'Os novos cadastros do mês, etapa por etapa: cadastrados, aprovados (a situação de loja operante), abriram anúncio, deram lance e compraram nos eventos do mês. À direita, o percentual sobre os cadastrados; entre as faixas, a passagem de uma etapa para a seguinte.'],
['Novos e reativados por região', 'Os novos cadastros e os reativados do mês pela UF do endereço do cadastro da loja. Uma barra por região, um pedaço por UF; o balão separa novos e reativados e diz quantos acessaram, ofertaram e compraram. Sem UF válida no cadastro: Não identificada.'],
['Acessos únicos por dia e por hora', 'Lojas distintas que abriram anúncio nos eventos do recorte em cada dia do mês, e em cada hora do dia ao longo do mês (hora de Brasília). A linha é o total de lojistas, no eixo da direita; as barras, os novos cadastros e os reativados do mês entre eles. Clicar num dia do gráfico por dia mostra nas horas só aquele dia; clicar de novo volta ao mês inteiro.'],
['Velocidade de ativação', 'Os novos cadastros de cada um dos 12 meses e em que faixa de dias, contada do cadastro, a loja abriu o primeiro anúncio, deu o primeiro lance e fez a primeira compra — em qualquer evento, não só nos do painel. As faixas são exclusivas. Asterisco: a coorte ainda não completou a faixa, o número só pode subir. Não muda com comitente, evento, datas nem situação.'],
['Média de ofertas por anúncio', 'Por mês, os veículos dos eventos do recorte (os do Mensal, cada um uma vez no mês), os vendidos e os lances por veículo: todos os lances dados no mês nos eventos do recorte, divididos pelos veículos.'],
['Lojistas por consultor', 'Na aba Clientes, os lojistas de cada consultor da carteira comercial (a planilha da área comercial no SharePoint, pelo CNPJ da loja) que abriram anúncio, deram lance e compraram nos eventos do mês, com os mesmos filtros e o botão Clientes. Fora da carteira: loja sem consultor. Clicar num consultor (ou escolher Consultor na gaveta) recorta a rosca da carteira, os três gráficos de novos vs recorrentes e o ranking de lojistas; clicar de novo solta.'],
['Carteira com acesso', 'O % das lojas da carteira (do consultor escolhido, ou de todas) que abriram anúncio nos eventos do recorte no mês de referência. O total é toda loja da carteira nos canais do painel, com ou sem ação nos 12 meses (o Whitelabel da gaveta recorta o canal da loja). Não segue o botão Clientes. Fora da carteira não tem total: a rosca mostra um traço.'],
['Ranking de lojistas', 'Na aba Clientes, cada loja que abriu anúncio, deu lance ou comprou nos eventos do mês de referência, com os filtros da aba, o botão Clientes e o consultor escolhido. A posição (#) é pelo valor comprado, depois compras, lances e dias com acesso. Clique no título de uma coluna para ordenar por ela; clique de novo para inverter. Cliente: novo cadastro ou reativado no mês (traço para as demais). Dias com acesso: dias do mês em que a loja abriu algum anúncio. Lances, compras e valor comprado: nos eventos do recorte.'],
['Novos vs recorrentes', 'Por mês, os lojistas que abriram anúncio, deram lance e compraram, separados em novos (a primeira vez na vida foi naquele mês) e recorrentes (já tinham feito antes). É outro "novo" que o do novo cadastro. O primeiro anúncio aberto só enxerga a partir de 31/08/2025.']
];
const TEXTO_AVISO = {
evento_fim_antes: 'evento(s) com fim antes do início das ofertas',
veiculo_sem_estreia: 'veículo(s) sem data de estreia — nunca contam como novos',
neg_sem_evento: 'negociação(ões) fora dos eventos do recorte',
neg_sem_veiculo: 'negociação(ões) sem o veículo na consulta de veículos',
neg_sem_comitente: 'negociação(ões) de comitente fora da lista de comitentes',
oferta_sem_neg: 'oferta(s) de negociação fora do recorte',
oferta_sem_loja: 'oferta(s) de loja fora da tabela de lojas',
acesso_sem_neg: 'acesso(s) de negociação fora do recorte',
acesso_sem_loja: 'acesso(s) de loja fora da tabela de lojas',
venda_sem_neg: 'venda(s) de negociação fora do recorte',
venda_sem_loja: 'venda(s) de loja fora da tabela de lojas',
venda_sem_loja_compradora: 'venda(s) com a oferta vencedora sem loja — contam como venda do veículo, fora dos lojistas que compraram',
venda_fora_da_janela: 'venda(s) com a oferta vencedora fora dos 31 dias — não entram nos gráficos',
login_sem_loja: 'loja(s) com acesso ao canal fora da tabela de lojas',
mes_comitente_fora: 'linha(s) do mensal com comitente fora da lista de comitentes dos 12 meses',
mes_sem_canal: 'evento(s) do mensal sem canal — não aparecem com filtro de canal',
mes_ev_fora: 'linha(s) do mensal de evento fora da lista de eventos dos 12 meses',
metas_sem_canal: 'aba(s) da planilha de metas sem a coluna Whitelabel — a meta vale para todos os canais',
veiculo_sem_categoria: 'veículo(s) com categoria fora da lista — contam como Não informada',
mes_sem_categoria: 'linha(s) do mensal com categoria fora da lista — contam como Não informada',
mes_status_fora: 'veículo(s)-mês do mensal com status fora do domínio conhecido — contam em Não vendidos, como "outros"',
mes_par_sem_veiculo: 'veículo(s) da tabela do mensal fora da consulta de veículos — ficam fora da tabela',
mes_par_difere: 'evento(s)-mês com a tabela de veículos do mensal diferente do cartão (as consultas rodam em momentos diferentes)',
cli_loja_repetida: 'loja(s) repetida(s) na consulta de lojas da aba Clientes — vale a primeira'
};
function calculaCli(D, F) {
F = F || {};
const M = D.mes;
const C = M.cli;
const N = M.meses.length;
const vazio = (x) => x === undefined || x === null || x === '';
const ref = vazio(F.mes) ? N - 1 : Number(F.mes);
const comit = vazio(F.comit) ? -1 : Number(F.comit);
const ev = vazio(F.ev) ? -1 : Number(F.ev);
const wl = vazio(F.wl) ? 0 : Number(F.wl);
const grupo = vazio(F.grupo) ? 'todos' : String(F.grupo);
const resp = vazio(F.resp) ? '' : String(F.resp);
const diaSel = vazio(F.dia) ? -1 : Number(F.dia);
const E = M.eventos;
const DIA = 86400000;
const U0 = Date.UTC(Number(C.dia0.slice(0, 4)), Number(C.dia0.slice(5, 7)) - 1, Number(C.dia0.slice(8, 10)));
const diaDe = (a, mm, d) => Math.round((Date.UTC(a, mm - 1, d) - U0) / DIA);
const INI = M.meses.map((r) => diaDe(Number(r.slice(0, 4)), Number(r.slice(5, 7)), 1));
const ult = M.meses[N - 1];
INI.push(diaDe(Number(ult.slice(0, 4)), Number(ult.slice(5, 7)) + 1, 1));
const HOJE = diaDe(Number(D.agora.slice(0, 4)), Number(D.agora.slice(5, 7)), Number(D.agora.slice(8, 10)));
const mesDoDia = (d) => {
if (d === null || d < INI[0]) return -1;
for (let m = 0; m < N; m++) if (d < INI[m + 1]) return m;
return N;
};
const base = Number(C.base);
const desloc = (Number(M.meses[0].slice(0, 4)) * 12 + Number(M.meses[0].slice(5, 7))) - (Math.floor(base / 100) * 12 + base % 100);
if (!M._cli) {
const NL = C.lojas.length;
const L = { wl: [], cad: [], sit: [], uf: [], novoM: [], reat: [], faM: [], foM: [], fcM: [], resp: [], pnl: [] };
const b = (x) => (x === '' || x === undefined ? null : parseInt(x, 36));
for (let l = 0; l < NL; l++) {
const q = String(C.lojas[l] || '').split('.');
if (q.length < 8) {
L.wl.push(0); L.cad.push(null); L.sit.push(0); L.uf.push(''); L.novoM.push(-9); L.reat.push(0);
L.faM.push(-9); L.foM.push(-9); L.fcM.push(-9); L.resp.push(-1); L.pnl.push(false);
continue;
}
const w = Number(q[0]) || 0;
const cad = b(q[1]);
const am = b(q[4]) || 0;
const doPainel = M.wls.indexOf(w) >= 0;
const cadM = cad === null ? -1 : mesDoDia(cad);
let reat = 0;
for (let m = 0; m < N; m++) {
const k = m + desloc;
const voltou = ((am >>> k) & 1) === 1 && ((am >>> (k - 6)) & 63) === 0;
if (doPainel && voltou && (cad === null || cad < INI[m])) reat |= 1 << m;
}
L.wl.push(w); L.cad.push(cad); L.sit.push(Number(q[2]) || 0); L.uf.push(q[3] || '');
L.novoM.push(doPainel && cadM >= 0 && cadM < N ? cadM : -9);
L.reat.push(reat);
L.resp.push(q[8] === undefined || q[8] === '' ? -1 : Number(q[8]));
L.pnl.push(doPainel);
[['faM', 5], ['foM', 6], ['fcM', 7]].forEach((p) => { const d = b(q[p[1]]); L[p[0]].push(d === null ? -9 : mesDoDia(d)); });
}
const loj = M.lojd.map((lst) => lst.map((x) => {
const a = [];
const hh = [];
String(x[2]).split(',').forEach((t) => {
if (!t) return;
const q = t.split('.');
a.push(parseInt(q[0], 36), parseInt(q[1] || '0', 36), hh.length);
String(q[2] || '').split('-').forEach((h) => { if (h) hh.push(parseInt(h, 36)); });
for (let j = 3; j < 8; j++) a.push(parseInt(q[j] || '0', 36));
});
return [x[0], x[1], a, hh];
}));
M._cli = { L: L, loj: loj };
}
const L = M._cli.L;
const LOJ = M._cli.loj;
const evBase = E.map((e) => evPassaF(e, F));
const evOk = E.map((e, i) => evBase[i] && (ev < 0 || i === ev));
const wlOk = (l) => !wl || L.wl[l] === wl;
const ehNovo = (l, m) => L.novoM[l] === m && wlOk(l);
const ehReat = (l, m) => ((L.reat[l] >>> m) & 1) === 1 && wlOk(l);
const noGrupo = (l, m) => grupo === 'todos' || (grupo === 'novos' ? ehNovo(l, m) : ehReat(l, m));
const respOk = (l) => resp === '' || (resp === 'nd' ? L.resp[l] < 0 : L.resp[l] === Number(resp));
const junta = (m, pega) => {
const u = {};
LOJ[m].forEach((x) => {
if (!evOk[x[0]] || !pega(x[1])) return;
const a = x[2];
const hh = x[3];
for (let j = 0; j < a.length; j += 8) {
const o = u[a[j]] || (u[a[j]] = [0, null, 0, 0, 0, 0, 0]);
const mac = a[j + 1];
if (mac) {
if (!o[1]) { o[1] = []; for (let d = 0; d < 31; d++) o[1].push(0); }
let k = a[j + 2];
for (let d = 0; d < 31; d++) if (((mac >>> d) & 1) === 1) o[1][d] |= hh[k++] || 0;
}
o[0] |= mac; o[2] |= a[j + 3]; o[3] |= a[j + 4];
o[4] += a[j + 5]; o[5] += a[j + 6]; o[6] += a[j + 7];
}
});
return u;
};
const conta = (u, m, comGrupo, pega) => {
const r = { ac: 0, of: 0, co: 0, lances: 0, compras: 0, valor: 0, nov: 0, rea: 0, ac1: 0, of1: 0, co1: 0 };
Object.keys(u).forEach((k) => {
const l = Number(k);
if (comGrupo && !noGrupo(l, m)) return;
if (pega && !pega(l)) return;
const o = u[k];
if (o[0]) { r.ac++; if (ehNovo(l, m)) r.nov++; if (ehReat(l, m)) r.rea++; if (L.faM[l] === m) r.ac1++; }
if (o[2]) { r.of++; if (L.foM[l] === m) r.of1++; }
if (o[3]) { r.co++; if (L.fcM[l] === m) r.co1++; }
r.lances += o[4]; r.compras += o[5]; r.valor += o[6];
});
return r;
};
const doComit = (c) => comit < 0 || c === comit;
const UNI = [];
const meses = [];
const total = [];
const mesesR = [];
const Rm = calculaMes(D, F);
for (let m = 0; m < N; m++) {
const u = junta(m, doComit);
UNI.push(u);
const r = conta(u, m, true);
const todos = conta(u, m, false);
r.lances_todos = todos.lances;
r.veiculos = Rm.meses[m].veiculos;
r.vendidos = Rm.meses[m].vendidos;
meses.push(r);
mesesR.push(resp === '' ? r : conta(u, m, true, respOk));
total.push(comit < 0 ? r : conta(junta(m, () => true), m, true));
}
const u = UNI[ref];
const tem = (l, i) => !!(u[l] && u[l][i]);
const kpi = { novos: 0, aprovados: 0, n_ac: 0, n_of: 0, n_co: 0, reat: 0, r_ac: 0, r_of: 0, r_co: 0,
nr_of: 0, nr_co: 0, nr_lances: 0, nr_compras: 0, nr_valor: 0 };
const REGIAO = { SP: 'Sudeste', MG: 'Sudeste', RJ: 'Sudeste', ES: 'Sudeste', PR: 'Sul', SC: 'Sul', RS: 'Sul',
BA: 'Nordeste', PE: 'Nordeste', CE: 'Nordeste', MA: 'Nordeste', PB: 'Nordeste', RN: 'Nordeste', AL: 'Nordeste', PI: 'Nordeste', SE: 'Nordeste',
GO: 'Centro-Oeste', MT: 'Centro-Oeste', MS: 'Centro-Oeste', DF: 'Centro-Oeste',
PA: 'Norte', AM: 'Norte', TO: 'Norte', RO: 'Norte', AP: 'Norte', AC: 'Norte', RR: 'Norte' };
const reg = {};
for (let l = 0; l < L.wl.length; l++) {
const nv = ehNovo(l, ref);
const rt = ehReat(l, ref);
if (!nv && !rt) continue;
const ac = tem(l, 0);
const of = tem(l, 2);
const co = tem(l, 3);
if (nv) {
kpi.novos++; if (L.sit[l] === 3) kpi.aprovados++;
if (ac) kpi.n_ac++; if (of) kpi.n_of++; if (co) kpi.n_co++;
} else {
kpi.reat++;
if (ac) kpi.r_ac++; if (of) kpi.r_of++; if (co) kpi.r_co++;
}
if (of) kpi.nr_of++;
if (co) kpi.nr_co++;
if (u[l]) { kpi.nr_lances += u[l][4]; kpi.nr_compras += u[l][5]; kpi.nr_valor += u[l][6]; }
if ((grupo === 'novos' && !nv) || (grupo === 'reat' && !rt)) continue;
const uf = L.uf[l] || '';
const rg = REGIAO[uf] || 'Não identificada';
const g = reg[rg] || (reg[rg] = { reg: rg, t: 0, ufs: {} });
const x = g.ufs[uf || '—'] || (g.ufs[uf || '—'] = { uf: uf || '—', n: 0, r: 0, ac: 0, of: 0, co: 0 });
g.t++;
if (nv) x.n++; else x.r++;
if (ac) x.ac++; if (of) x.of++; if (co) x.co++;
}
const regioes = Object.keys(reg).map((k) => {
const g = reg[k];
return { reg: g.reg, t: g.t, ufs: Object.keys(g.ufs).map((q) => g.ufs[q]).sort((a, b) => (b.n + b.r) - (a.n + a.r) || (a.uf < b.uf ? -1 : 1)) };
}).sort((a, b) => (a.reg === 'Não identificada') - (b.reg === 'Não identificada') || b.t - a.t);
const funil = [['Cadastrados', kpi.novos], ['Aprovados', kpi.aprovados], ['Acessaram', kpi.n_ac], ['Ofertaram', kpi.n_of], ['Compraram', kpi.n_co]];
const nDias = Number(String(M.ult[ref] || '').slice(8, 10)) || 0;
const dias = [];
for (let k = 0; k < nDias; k++) dias.push({ k: k, tot: 0, nov: 0, rea: 0 });
const horas = [];
for (let h = 0; h < 24; h++) horas.push({ h: h, tot: 0, nov: 0, rea: 0 });
Object.keys(u).forEach((k) => {
const l = Number(k);
const o = u[k];
if (!o[0]) return;
const nv = ehNovo(l, ref) && grupo !== 'reat';
const rt = ehReat(l, ref) && grupo !== 'novos';
for (let d = 0; d < nDias; d++) {
if (((o[0] >>> d) & 1) === 0) continue;
dias[d].tot++; if (nv) dias[d].nov++; if (rt) dias[d].rea++;
}
let hm = 0;
if (diaSel >= 0) hm = o[1] ? o[1][diaSel] : 0;
else if (o[1]) o[1].forEach((x) => { hm |= x; });
for (let h = 0; h < 24; h++) {
if (((hm >>> h) & 1) === 0) continue;
horas[h].tot++; if (nv) horas[h].nov++; if (rt) horas[h].rea++;
}
});
const porC = {};
for (let m = 0; m <= ref; m++) {
const linhasC = {};
LOJ[m].forEach((x) => { if (x[1] >= 0 && evOk[x[0]]) (linhasC[x[1]] = linhasC[x[1]] || []).push(x); });
Object.keys(linhasC).forEach((c) => {
const uc = {};
linhasC[c].forEach((x) => {
const a = x[2];
for (let j = 0; j < a.length; j += 8) {
const o = uc[a[j]] || (uc[a[j]] = [0, null, 0, 0, 0, 0, 0]);
o[0] |= a[j + 1]; o[2] |= a[j + 3]; o[3] |= a[j + 4]; o[6] += a[j + 7];
}
});
(porC[c] = porC[c] || [])[m] = conta(uc, m, true);
});
}
const porComit = Object.keys(porC).map(Number).filter((c) => {
const r = porC[c][ref];
return r && (r.ac || r.of || r.co);
}).map((c) => {
let eventos = 0;
E.forEach((e, i) => { if (evOk[i] && e[3] <= ref && e[4] >= ref && e[6].indexOf(c) >= 0) eventos++; });
const hist = [];
for (let j = 11; j >= 0; j--) {
const m = ref - j;
hist.push(m < 0 ? null : Object.assign({ m: m }, porC[c][m] || conta({}, m, true)));
}
return Object.assign({ comit: c, eventos: eventos, hist: hist }, porC[c][ref]);
});
const LIM = [30, 60, 90, 180];
const coorte = M.meses.map((r, m) => ({ m: m, cad: 0, f: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
inc: LIM.map((x) => HOJE - (Math.min(INI[m + 1], HOJE + 1) - 1) < x) }));
for (let l = 0; l < L.wl.length; l++) {
const m = L.novoM[l];
if (m < 0 || m >= N || !wlOk(l)) continue;
const g = coorte[m];
g.cad++;
const q = String(C.lojas[l]).split('.');
[5, 6, 7].forEach((p, i) => {
if (q[p] === '' || q[p] === undefined) return;
const dd = parseInt(q[p], 36) - L.cad[l];
const fx = dd <= 30 ? 0 : dd <= 60 ? 1 : dd <= 90 ? 2 : dd <= 180 ? 3 : -1;
if (fx >= 0) g.f[i][fx]++;
});
}
const NC = (D.consultores || []).length;
const consult = [];
for (let i = 0; i <= NC; i++) consult.push({ r: i < NC ? i : -1, ac: 0, of: 0, co: 0, cart: 0, cart_ac: 0 });
const ci = (l) => (L.resp[l] >= 0 && L.resp[l] < NC ? L.resp[l] : NC);
Object.keys(u).forEach((k) => {
const l = Number(k);
if (!noGrupo(l, ref)) return;
const o = u[k];
const c = consult[ci(l)];
if (o[0]) c.ac++;
if (o[2]) c.of++;
if (o[3]) c.co++;
});
for (let l = 0; l < L.wl.length; l++) {
if (L.resp[l] < 0 || L.resp[l] >= NC || !L.pnl[l] || !wlOk(l)) continue;
const c = consult[L.resp[l]];
c.cart++;
if (u[l] && u[l][0]) c.cart_ac++;
}
const ranking = [];
Object.keys(u).forEach((k) => {
const l = Number(k);
const o = u[k];
if (!(o[0] || o[2] || o[3]) || !noGrupo(l, ref) || !respOk(l)) return;
let dias = 0;
for (let d = 0; d < 31; d++) if (((o[0] >>> d) & 1) === 1) dias++;
ranking.push({ l: l, wl: L.wl[l], uf: L.uf[l], resp: L.resp[l], tipo: ehNovo(l, ref) ? 'n' : ehReat(l, ref) ? 'r' : '',
dias: dias, lances: o[4], compras: o[5], valor: o[6] });
});
ranking.sort((a, b) => b.valor - a.valor || b.compras - a.compras || b.lances - a.lances || b.dias - a.dias || a.l - b.l);
ranking.forEach((x, i) => { x.pos = i + 1; });
return { ref: ref, dia: diaSel >= 0 && diaSel < nDias ? diaSel : -1, kpi: kpi, funil: funil, regioes: regioes, dias: dias, horas: horas, meses: meses, total: total,
meses_r: mesesR, consult: consult, ranking: ranking, por_comit: porComit, coorte: coorte, dias_acesso: M.dias_acesso };
}
const chip = (k) => '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONE[k] + '</svg></span>';
const kpiCard = (ic, rot, idVal, meio, pe, idRot) =>
'<article class="cartao"><div class="cartao-topo">' + chip(ic) + '<span class="kpi-rot"' + (idRot ? ' id="' + idRot + '"' : '') + '>' + rot + '</span></div>' +
(meio.indexOf('id="' + idVal + '-meta"') >= 0 ? '<div class="kpi-duo"><p class="kpi-val num" id="' + idVal + '">—</p>' +
'<p class="kpi-val num kpi-meta" id="' + idVal + '-mv" hidden></p></div>' : '<p class="kpi-val num" id="' + idVal + '">—</p>') + meio +
'<dl class="kpi-pe">' + pe.map((p) => '<div><dt>' + p[0] + '</dt><dd class="num" id="' + p[1] + '">—</dd></div>').join('') +
'</dl></article>';
const meioPc = (idTxt, idBar, idMeta) => '<div class="kpi-pc">' + (idMeta ? '<div class="kpi-linha">' : '') +
'<span class="txt num" id="' + idTxt + '">—</span>' +
(idMeta ? '<span class="meta-txt" id="' + idMeta + '" hidden></span></div>' : '') + '<span id="' + idBar + '"></span></div>';
const topoCartao = (ic, titulo, idN, extra) => '<div class="cartao-topo">' + chip(ic) + '<h2>' + titulo + '</h2>' +
'<span class="dir">' + (extra || '') + '<span class="tag" id="' + idN + '">—</span></span></div>';
const seg = (id, rot, opcoes, ativo) => '<span class="seg" id="' + id + '" role="group" aria-label="' + rot + '">' +
opcoes.map((o) => '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (o[0] === ativo) + '">' + o[1] + '</button>').join('') +
'</span>';
const filtro = (id, rotulo) => '<div class="fg"><label for="' + id + '">' + rotulo + '</label>' +
'<select class="ctrl" id="' + id + '"></select></div>';
const data = (id, rotulo) => '<div class="fg"><label for="' + id + '">' + rotulo + '</label>' +
'<input class="ctrl" type="date" id="' + id + '"></div>';
const CORPO =
'<header class="topo"><div class="topo-in">' +
'<span class="marca"><img class="logo logo-extensa" id="logo" src="" alt="Cars2You">' +
'<img class="logo logo-curta" id="logo-curta" src="" alt="Cars2You"></span>' +
'<div class="topo-tit"><h1>Painel de Eventos</h1></div>' +
'<div class="topo-acoes"><span class="grupo-ind">' +
seg('seg-aba', 'Aba', [['mes', 'Eventos'], ['cli', 'Clientes']], 'mes') + '</span>' +
'</div></div></header><div id="dica-g" hidden></div><div id="dica-lk" hidden></div>' +
'<button id="aba" class="aba" type="button" aria-expanded="false" aria-controls="gaveta">' +
'<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.filtros + '</svg><span class="rot">Filtros</span>' +
'<span class="n" id="aba-n" hidden></span></button>' +
'<div id="veu" class="veu" hidden></div>' +
'<aside id="gaveta" class="gaveta" aria-label="Filtros"><div class="cartao">' +
'<div class="cartao-topo">' + chip('filtros') + '<h2>Filtros</h2>' +
'<button id="fecha" class="fechar" type="button" aria-label="Fechar filtros">×</button></div>' +
'<div class="filtros" id="fil-dia" hidden>' +
filtro('f-wl', 'Whitelabel') +
filtro('f-comit', 'Comitente') +
filtro('f-cat', 'Categoria') +
filtro('f-ev', 'Evento') +
filtro('f-resp', 'Responsável da carteira comercial') +
'<div class="fg2">' + filtro('f-de', 'Data: de') + filtro('f-ate', 'até') + '</div>' +
'<p class="nota"><b>Whitelabel</b>, <b>comitente</b> e <b>evento</b> recortam os veículos, e tudo que nasce deles acompanha. ' +
'<b>Responsável</b> recorta as lojas: os cartões e as barras de veículos não mudam com ele. ' +
'<b>Data</b> escolhe os dias dos gráficos e da tabela; os cartões mostram o dia do Até.</p>' +
'</div>' +
'<div class="filtros" id="fil-mes">' +
filtro('f-m-wl', 'Whitelabel') +
filtro('f-m-comit', 'Comitente') +
filtro('f-m-cat', 'Categoria') +
filtro('f-m-mes', 'Mês de referência') +
filtro('f-m-ev', 'Evento') +
filtro('f-m-resp', 'Consultor (carteira comercial)') +
'<div class="fg2">' + data('f-m-ini-de', 'Início do evento: de') + data('f-m-ini-ate', 'até') + '</div>' +
'<div class="fg2">' + data('f-m-fim-de', 'Fim do evento: de') + data('f-m-fim-ate', 'até') + '</div>' +
'<p class="nota"><b>Whitelabel</b> e as <b>datas</b>, com a situação escolhida no topo (Ativos, Finalizados ou Todos), escolhem os eventos: cada veículo conta pelo evento mais recente dele no mês. ' +
'<b>Evento</b> mostra os veículos do evento escolhido. <b>Comitente</b> e <b>categoria</b> recortam os veículos. <b>Mês de referência</b> escolhe o mês dos cartões, ' +
'das tabelas e dos gráficos dia a dia. Finalizado = o sistema encerrou o evento e o fim já passou.</p>' +
'</div>' +
'<div class="filtros"><div class="fg"><button class="ctrl" id="limpar" type="button">Limpar filtros</button></div></div>' +
'</div></aside>' +
'<main class="area">' +
'<div class="barra-ind"><span class="grupo-ind" id="g-kpi"><span class="rot-ind" id="seg-kpi-rot">Indicador</span>' +
seg('seg-kpi', 'Indicador', [['acesso', 'Com acesso'], ['oferta', 'Com oferta'], ['venda', 'Vendidos']], 'venda') + '</span>' +
'<span class="grupo-ind" id="g-kpi-c" hidden><span class="rot-ind">Indicador</span>' +
seg('seg-kpi-c', 'Indicador dos clientes', [['acesso', 'Acessaram'], ['oferta', 'Ofertaram'], ['compra', 'Compraram']], 'acesso') + '</span>' +
'<span class="grupo-ind"><span class="rot-ind">Eventos</span>' +
seg('seg-sit', 'Situação dos eventos', [['at', 'Ativos'], ['fin', 'Finalizados'], ['', 'Todos']], '') + '</span>' +
'<span class="grupo-ind" id="g-modo"><span class="rot-ind" id="seg-modo-rot">Veículos</span>' +
seg('seg-modo', 'Veículos', [['todos', 'Todos'], ['novos', 'Novos']], 'todos') + '</span>' +
'<span class="grupo-ind" id="g-cli" hidden><span class="rot-ind">Clientes</span>' +
seg('seg-cli', 'Clientes', [['todos', 'Todos'], ['novos', 'Novos'], ['reat', 'Reativados']], 'todos') + '</span>' +
'<span class="grupo-ind canto-tema">' +
'<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button></span></div>' +
'<div id="v-dia" hidden>' +
'<section class="g4 g5" aria-label="Eventos ativos no dia">' +
kpiCard('evento', 'Eventos ativos hoje', 'k-ev', '<div class="kpi-pc"><span class="txt" id="k-ev-dia">—</span></div>',
[['Veículos', 'k-ev-veic'], ['Comitentes', 'k-ev-com']], 'k-ev-rot') +
kpiCard('oferta', 'Com oferta', 'k-co', meioPc('k-co-pc', 'k-co-bar', 'k-co-meta'),
[['Abertos', 'k-co-ab'], ['Em análise', 'k-co-an'], ['Encerrados', 'k-co-en']]) +
kpiCard('alvo', 'VMV atingido', 'k-vm', meioPc('k-vm-pc', 'k-vm-bar'),
[['Abertos', 'k-vm-ab'], ['Em análise', 'k-vm-an'], ['Encerrados', 'k-vm-en']]) +
kpiCard('vendido', 'Vendidos', 'k-vd', meioPc('k-vd-pc', 'k-vd-bar', 'k-vd-meta'),
[['Aguardando pgto.', 'k-vd-ag'], ['Vendido', 'k-vd-vd'], ['Valor', 'k-vd-rs']]) +
kpiCard('removido', 'Removidos', 'k-rm', meioPc('k-rm-pc', 'k-rm-bar'),
[['Cancelados', 'k-rm-can'], ['Suspensos', 'k-rm-sus']]) +
'</section>' +
'<section class="comitentes" aria-labelledby="comit-rot">' +
'<div class="barra-comit"><span class="rot-comit" id="comit-rot">Comitentes com evento ativo hoje</span>' +
'<span class="nota-comit" id="comit-nota"></span></div>' +
'<div class="g-comit" id="g-comit"></div></section>' +
'<details class="cartao gloss lista-ev" id="dobra-ev"><summary class="cartao-topo">' + chip('evento') + '<h2 id="ev-rot">Eventos ativos hoje</h2>' +
'<span class="dir"><span class="dim clique">clique numa linha para filtrar</span><span class="tag" id="n-evlista">—</span>' +
'<span class="seta" aria-hidden="true">▾</span></span></summary>' +
'<div class="rolo-ev"><div class="lin cab" id="cab-ev"></div><div id="g-ev"></div></div></details>' +
'<article class="cartao">' + topoCartao('grafico', 'Veículos ativos por dia', 'n-ativos') +
'<div class="legenda"><span id="leg-a"><span class="amostra serie-b"></span>Já em evento</span>' +
'<span><span class="amostra serie-a"></span>Novos no dia</span>' +
'<span><span class="amostra traco linha-kpi"></span><span id="leg-linha">% com oferta</span> (eixo da direita)</span>' +
'<span id="leg-meta" hidden><span class="amostra traco linha-meta"></span>Meta</span></div>' +
'<div class="caixa-g" id="g-ativos" data-rot="Veículos ativos por dia, já em evento e novos, com o percentual do indicador escolhido"></div></article>' +
'<article class="cartao">' + topoCartao('pessoa', 'Lojistas por dia', 'n-lojistas') +
'<div class="legenda">' +
'<span><span class="amostra traco s-ac"></span>Acessaram</span>' +
'<span><span class="amostra traco s-of"></span>Ofertaram</span>' +
'<span><span class="amostra traco s-co"></span>Compraram</span></div>' +
'<div class="caixa-g" id="g-lojistas" data-rot="Lojas distintas por dia que acessaram, ofertaram e compraram"></div>' +
'<div class="tot" id="tot-lojistas"></div></article>' +
'<section class="cartao">' + topoCartao('lista', 'Veículos', 'n-veic',
'<input class="ctrl busca" id="busca" type="search" placeholder="Buscar veículo, evento ou comitente" aria-label="Buscar veículo, evento ou comitente">') +
'<div class="rolo alto"><table class="dens"><thead><tr id="th-veic"></tr></thead><tbody id="tb-veic"></tbody></table></div>' +
'<button class="ctrl mais" id="mais-veic" type="button" hidden></button></section>' +
'</div>' +
'<div id="v-mes">' +
'<section class="g4 g6" aria-label="Eventos e status no mês">' +
kpiCard('evento', 'Eventos no mês', 'km-ev', '<div class="kpi-pc"><span class="txt" id="km-ev-mes">—</span></div>',
[['Veículos', 'km-ev-veic'], ['Comitentes', 'km-ev-com']], 'km-ev-rot') +
kpiCard('veiculo', 'Ativos', 'km-at', meioPc('km-at-pc', 'km-at-bar'), []) +
kpiCard('relogio', 'Em análise', 'km-an', meioPc('km-an-pc', 'km-an-bar'),
[['Comprador', 'km-an-comp'], ['Vendedor', 'km-an-vend']]) +
kpiCard('vendido', 'Vendidos', 'km-vd', meioPc('km-vd-pc', 'km-vd-bar', 'km-vd-meta'),
[['Aguardando pgto.', 'km-vd-ag'], ['Vendido', 'km-vd-vd']]) +
kpiCard('oferta', 'Valor vendido', 'km-vr', '<div class="kpi-pc"><span class="txt num" id="km-vr-pc">—</span></div>',
[['Diferença', 'km-vr-dif']]) +
kpiCard('naovendido', 'Não vendidos', 'km-nv', meioPc('km-nv-pc', 'km-nv-bar'),
[['Sem ofertas', 'km-nv-sem'], ['Rejeitados', 'km-nv-rej'], ['Venda cancelada', 'km-nv-vc'], ['Outros', 'km-nv-out']]) +
'</section>' +
'<section class="comitentes" aria-labelledby="comit-rot-m">' +
'<div class="barra-comit"><span class="rot-comit" id="comit-rot-m">Comitentes com evento no mês</span>' +
'<span class="nota-comit" id="comit-nota-m"></span></div>' +
'<div class="g-comit" id="g-comit-m"></div></section>' +
'<details class="cartao gloss lista-ev" id="dobra-ev-m"><summary class="cartao-topo">' + chip('evento') + '<h2 id="ev-rot-m">Eventos no mês</h2>' +
'<span class="dir"><span class="tag tag-aj" id="aj-m" hidden></span><span class="dim clique">clique numa linha para filtrar</span><span class="tag" id="n-evlista-m">—</span>' +
'<span class="seta" aria-hidden="true">▾</span></span></summary>' +
'<div class="rolo-ev"><div class="lin lin-m cab" id="cab-ev-m"></div><div id="g-ev-m"></div></div></details>' +
'<article class="cartao">' + topoCartao('grafico', '<span id="tit-at-m">Veículos ativos por mês</span>', 'n-ativos-m',
seg('seg-vis-at', 'Escala do gráfico', [['mes', '12 meses'], ['dia', 'Dias do mês']], 'mes')) +
'<div class="legenda"><span id="leg-a-m"><span class="amostra serie-b"></span>Já em evento antes</span>' +
'<span id="leg-b-m"><span class="amostra serie-a"></span>Novos no mês</span>' +
'<span><span class="amostra traco linha-kpi"></span><span id="leg-linha-m">% com oferta</span> (eixo da direita)</span>' +
'<span id="leg-meta-m" hidden><span class="amostra traco linha-meta"></span>Meta</span></div>' +
'<div class="caixa-g" id="g-ativos-m" data-rot="Veículos ativos por mês, já em evento e novos, com o percentual do indicador escolhido"></div>' +
'<p class="nota-ac" id="nota-ac-m" hidden></p></article>' +
'<article class="cartao">' + topoCartao('pessoa', '<span id="tit-lj-m">Lojistas por mês</span>', 'n-lojistas-m',
seg('seg-vis-lj', 'Escala do gráfico', [['mes', '12 meses'], ['dia', 'Dias do mês']], 'mes')) +
'<div class="legenda">' +
'<span><span class="amostra traco s-ac"></span>Acessaram</span>' +
'<span><span class="amostra traco s-of"></span>Ofertaram</span>' +
'<span><span class="amostra traco s-co"></span>Compraram</span></div>' +
'<div class="caixa-g" id="g-lojistas-m" data-rot="Lojas distintas por mês que acessaram, ofertaram e compraram"></div>' +
'<div class="tot" id="tot-lojistas-m"></div><p class="nota-ac" id="nota-ac-lm" hidden></p></article>' +
'<section class="cartao">' + topoCartao('lista', '<span id="tit-veic-m">Veículos</span>', 'n-veic-m',
'<input class="ctrl busca" id="busca-m" type="search" placeholder="Buscar veículo, evento ou comitente" aria-label="Buscar veículo, evento ou comitente">' +
'<button class="ctrl" id="exporta-m" type="button" title="Baixa as linhas da tabela (com a busca, na ordem dela) num CSV que abre no Excel">Exportar CSV</button>') +
'<p class="nota-ac" id="nota-veic-m" hidden></p>' +
'<div class="rolo alto"><table class="dens"><thead><tr id="th-veic-m"></tr></thead><tbody id="tb-veic-m"></tbody></table></div>' +
'<button class="ctrl mais" id="mais-veic-m" type="button" hidden></button></section>' +
'</div>' +
'<div id="v-cli" hidden>' +
'<section class="g4" aria-label="Clientes no mês">' +
kpiCard('pessoa', 'Novos cadastros', 'kc-nov', meioPc('kc-nov-pc', 'kc-nov-bar'),
[['Acessaram', 'kc-nov-ac'], ['Ofertaram', 'kc-nov-of'], ['Compraram', 'kc-nov-co']]) +
kpiCard('volta', 'Reativados', 'kc-rea', meioPc('kc-rea-pc', 'kc-rea-bar'),
[['Acessaram', 'kc-rea-ac'], ['Ofertaram', 'kc-rea-of'], ['Compraram', 'kc-rea-co']]) +
kpiCard('oferta', 'Ofertaram (novos + reativados)', 'kc-of', meioPc('kc-of-pc', 'kc-of-bar'),
[['Lances', 'kc-of-l'], ['Lances por lojista', 'kc-of-ll']]) +
kpiCard('vendido', 'Compraram (novos + reativados)', 'kc-co', meioPc('kc-co-pc', 'kc-co-bar'),
[['Veículos', 'kc-co-v'], ['Valor comprado', 'kc-co-r']]) +
'</section>' +
'<section class="comitentes" aria-labelledby="comit-rot-c">' +
'<div class="barra-comit"><span class="rot-comit" id="comit-rot-c">Comitentes</span></div>' +
'<div class="g-comit" id="g-comit-c"></div></section>' +
'<section class="g2i">' +
'<article class="cartao c-flex">' + topoCartao('funil', 'Funil de ativação dos novos cadastros', 'n-funil-c') + '<div class="funil-g" id="funil-c"></div></article>' +
'<article class="cartao c-flex">' + topoCartao('mapa', 'Novos e reativados por região', 'n-reg-c') + '<div class="reg-lista" id="g-reg-c"></div></article>' +
'</section>' +
'<article class="cartao">' + topoCartao('grafico', 'Acessos únicos por dia', 'n-dia-c') +
'<div class="legenda"><span><span class="amostra traco linha-kpi"></span>Total de lojistas (eixo da direita)</span>' +
'<span><span class="amostra bc-nov"></span>Novos</span><span><span class="amostra bc-rea"></span>Reativados</span></div>' +
'<div class="caixa-g" id="g-dia-c" data-rot="Lojistas que abriram anúncio por dia: novos e reativados nas barras, o total na linha"></div></article>' +
'<article class="cartao">' + topoCartao('relogio', 'Acessos por hora', 'n-hora-c') +
'<div class="legenda"><span><span class="amostra traco linha-kpi"></span>Total de lojistas (eixo da direita)</span>' +
'<span><span class="amostra bc-nov"></span>Novos</span><span><span class="amostra bc-rea"></span>Reativados</span></div>' +
'<div class="caixa-g" id="g-hora-c" data-rot="Lojistas que abriram anúncio em cada hora do dia, no mês"></div></article>' +
'<article class="cartao">' + topoCartao('raio', 'Velocidade de ativação por coorte', 'n-coorte-c') +
'<div class="coorte" id="coorte-c"></div></article>' +
'<article class="cartao">' + topoCartao('oferta', 'Média de ofertas por anúncio', 'n-ofan-c') +
'<div class="legenda"><span><span class="amostra bc-cin"></span>Veículos</span><span><span class="amostra bc-ven"></span>Vendidos</span>' +
'<span><span class="amostra traco linha-kpi"></span>Lances por veículo (eixo da direita)</span></div>' +
'<div class="caixa-g" id="g-ofan-c" data-rot="Veículos e vendidos por mês, com os lances por veículo"></div></article>' +
'<section class="g-cons" id="sec-cons-c">' +
'<article class="cartao">' + topoCartao('pessoa', 'Lojistas por consultor', 'n-cons-c') +
'<div class="legenda"><span><span class="amostra s-ac"></span>Acessaram</span><span><span class="amostra s-of"></span>Ofertaram</span>' +
'<span><span class="amostra s-co"></span>Compraram</span></div>' +
'<div class="cons-lista" id="g-cons-c"></div></article>' +
'<article class="cartao c-flex">' + topoCartao('alvo', 'Carteira com acesso', 'n-cart-c') +
'<p class="cart-quem" id="t-cart-c"></p><div class="cart-g" id="g-cart-c"></div><div class="cart-num" id="v-cart-c"></div></article>' +
'</section>' +
'<section class="g3c">' +
[['g-nr-ac-c', 'Acessos — novos vs recorrentes', 'Novos (1º anúncio)'], ['g-nr-of-c', 'Ofertas — novos vs recorrentes', 'Novos (1º lance)'],
['g-nr-co-c', 'Compras — novos vs recorrentes', 'Novos (1ª compra)']].map((p) => '<article class="cartao">' + topoCartao('pessoa', p[1], p[0] + '-n') +
'<div class="legenda"><span><span class="amostra bc-nov"></span>' + p[2] + '</span><span><span class="amostra bc-cin"></span>Recorrentes</span></div>' +
'<div class="caixa-g" id="' + p[0] + '" data-rot="' + p[1] + ', por mês"></div></article>').join('') +
'</section>' +
'<section class="cartao">' + topoCartao('lista', 'Ranking de lojistas', 'n-lj-c') +
'<div class="rolo alto"><table class="dens"><thead><tr id="th-lj-c"></tr></thead><tbody id="tb-lj-c"></tbody></table></div>' +
'<button class="ctrl mais" id="mais-lj-c" type="button" hidden></button></section>' +
'</div>' +
'<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
'<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span>' +
'</summary><dl id="gloss-lista"></dl></details>' +
'<p class="rodape">Atualizado em <span id="gerado">—</span> · <span id="base"></span></p>' +
'';
return [{ json: { GLOSSARIO_TXT: GLOSSARIO_TXT, TEXTO_AVISO: TEXTO_AVISO, CLI: calculaCli.toString(), CORPO: CORPO } }];
` }
  }
});

/* a carteira comercial, EM SERIE e antes das consultas (ver build_wf.py) */
const carteira = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Ler Carteira',
    position: [672, 0],
    onError: 'continueRegularOutput',
    parameters: {
      method: 'GET',
      url: 'https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Radar%20de%20Estoque/_dados/carteira-comercial.json:/content',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

/* as metas, em serie: um download, um item por aba de mes, um Extract por item (ver build_wf.py) */
const lerMetas = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Ler Metas',
    position: [896, 0],
    onError: 'continueRegularOutput',
    executeOnce: true,
    parameters: {
      method: 'GET',
      url: 'https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Comitente%20-%20Metas/metas-painel-eventos.xlsx:/content',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'file' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const abasMetas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Abas das Metas',
    position: [1120, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const FUSO_MIN = -180;
const MESES = 12;
const agora = new Date(Date.now() + FUSO_MIN * 60000);
const pad = (n) => String(n).padStart(2, '0');
const arq = $input.first();
const binario = arq && arq.binary && arq.binary.data ? arq.binary : null;
const itens = [];
for (let k = MESES - 1; k >= 0; k--) {
const a = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - k, 1));
const aba = a.getUTCFullYear() + '-' + pad(a.getUTCMonth() + 1);
itens.push(binario ? { json: { aba: aba }, binary: binario } : { json: { aba: aba, sem_arquivo: true } });
}
return itens;
` }
  }
});

const metas = node({
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.2,
  config: {
    name: 'Metas',
    position: [1344, 0],
    onError: 'continueRegularOutput',
    alwaysOutputData: true,
    parameters: { operation: 'xlsx', binaryPropertyName: 'data', options: { headerRow: false, sheetName: expr('{{ $json.aba }}') } }
  }
});

const consultas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar Consultas',
    position: [1792, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const WLS = [4, 7, 43, 48, 62, 65];
const DIAS = 30;
const STATUS_VENDA = [2, 3, 7];
const STATUS_SISTEMA = [1, 2, 3, 7, 8, 9, 10, 11, 13, 14, 15, 18];
const FUSO_MIN = -180;
const DB = 'cars2you_production';
if (DIAS > 30) throw new Error('DIAS acima de 30 estoura a mascara de dias (bit 31 e o sinal)');
const pad = (n) => String(n).padStart(2, '0');
const dataDe = (d) => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
const agora = new Date(Date.now() + FUSO_MIN * 60000);
const AGORA_BR = dataDe(agora) + ' ' + pad(agora.getUTCHours()) + ':' + pad(agora.getUTCMinutes());
const PISO_DIA = dataDe(new Date(agora.getTime() - DIAS * 86400000));
const PISO = PISO_DIA + ' 00:00:00';
const LISTA_WL = WLS.join(',');
const LOJA_TESTE = "SELECT st.id FROM shops st WHERE st.name LIKE '%teste%'";
const SEM_TESTE = (col) => col + " NOT IN (" + LOJA_TESTE + ")";
const NEG_REAL = (an) => an + ".advertisement_id NOT IN (SELECT ta.id FROM advertisements ta WHERE ta.shop_id IN (" + LOJA_TESTE + "))";
const EVENTO_REAL = " AND IFNULL(e.name, '') NOT LIKE '%teste%' AND IFNULL(e.name, '') NOT LIKE '%treinamento%'" +
" AND IFNULL(e.name, '') NOT LIKE '%demonstra%'" +
" AND NOT (EXISTS (SELECT 1 FROM advertisement_negotiations nt WHERE nt.event_id = e.id AND nt.deleted_at IS NULL)" +
" AND NOT EXISTS (SELECT 1 FROM advertisement_negotiations nt WHERE nt.event_id = e.id AND nt.deleted_at IS NULL AND " + NEG_REAL('nt') + "))";
const EVENTO =
" e.deleted_at IS NULL AND e.finish_date_event >= '" + PISO + "'" +
" AND e.start_date_offer <= '" + AGORA_BR + "'" +
" AND EXISTS (SELECT 1 FROM event_whitelabels ew" +
" WHERE ew.event_id = e.id AND ew.whitelabel_id IN (" + LISTA_WL + "))" + EVENTO_REAL;
const NEGS =
" FROM advertisement_negotiations an" +
" INNER JOIN events e ON e.id = an.event_id AND" + EVENTO +
" INNER JOIN advertisements a ON a.id = an.advertisement_id" +
" WHERE an.deleted_at IS NULL AND " + NEG_REAL('an');
const CATEGORIA = (v, c) => "CASE" +
" WHEN " + c + ".category_group_id = 2 OR " + v + ".category_id = 23 THEN 'P'" +
" WHEN " + c + ".category_group_id = 10 THEN 'L' WHEN " + c + ".category_group_id = 8 THEN 'E' ELSE 'N' END";
const COLS_VEIC = [
['veic', 'v.id'],
['marca', 'b.name'],
['modelo', 'm.name'],
['versao', 'ver.name'],
['ano', 'v.model_year'],
['km', 'NULLIF(v.km, 0)'],
['cadastro', "DATE_FORMAT(v.created_at, '%Y-%m-%d %H:%i')"],
['estreia', "DATE_FORMAT((SELECT MIN(e2.start_date_offer) FROM advertisements a2" +
" INNER JOIN advertisement_negotiations an2 ON an2.advertisement_id = a2.id AND an2.deleted_at IS NULL" +
" INNER JOIN events e2 ON e2.id = an2.event_id AND e2.deleted_at IS NULL" +
" WHERE a2.vehicle_id = v.id), '%Y-%m-%d %H:%i')"],
['uuid', "(SELECT a3.uuid FROM advertisements a3 WHERE a3.vehicle_id = v.id ORDER BY a3.id DESC LIMIT 1)"],
['cat', CATEGORIA('v', 'cg')]
];
const CATALOGOS = " INNER JOIN vehicles v ON v.id = x.vid" +
" LEFT JOIN brands b ON b.id = v.brand_id" +
" LEFT JOIN models m ON m.id = v.model_id" +
" LEFT JOIN versions ver ON ver.id = v.version_id" +
" LEFT JOIN categories cg ON cg.id = v.category_id";
const DIA = (col) => "DATEDIFF(" + col + ", '" + PISO_DIA + "')";
const BIT = (col) => "IF(" + col + " >= '" + PISO + "', 1 << " + DIA(col) + ", 0)";
const DATA = (col) => "DATE_FORMAT(" + col + ", '%Y-%m-%d %H:%i')";
const TABELAS = [
{
nome: 'canais',
de: " FROM whitelabels w WHERE w.id IN (" + LISTA_WL + ")",
cols: [['id', 'w.id'], ['nome', 'w.name']]
},
{
nome: 'eventos',
de: " FROM events e WHERE" + EVENTO,
cols: [
['id', 'e.id'],
['nome', 'e.name'],
['status', 'e.status'],
['ini', DATA('e.start_date_offer')],
['fim', DATA('e.finish_date_event')],
['wls', "(SELECT GROUP_CONCAT(ew2.whitelabel_id ORDER BY ew2.whitelabel_id)" +
" FROM event_whitelabels ew2 WHERE ew2.event_id = e.id AND ew2.whitelabel_id IN (" + LISTA_WL + "))"]
]
},
{
nome: 'negs',
partes: 16,
de: NEGS + " AND PARTE",
parte: 'an.id',
cols: [
['neg', 'an.id'],
['ev', 'an.event_id'],
['veic', 'a.vehicle_id'],
['comit', 'a.shop_id'],
['status', 'an.status'],
['vmv', 'NULLIF(an.min_sale_price, 0)'],
['fipe', 'NULLIF(a.fipe_price, 0)']
]
},
{
nome: 'veiculos',
partes: 8,
de: " FROM (SELECT DISTINCT a.vehicle_id AS vid" + NEGS + ") x" + CATALOGOS + " WHERE PARTE",
parte: 'x.vid',
cols: COLS_VEIC
},
{
nome: 'vendas',
de: " FROM advertisement_negotiations an" +
" INNER JOIN events e ON e.id = an.event_id AND" + EVENTO +
" INNER JOIN offers o ON o.id = an.offer_actual_id" +
" WHERE an.deleted_at IS NULL AND " + NEG_REAL('an') + " AND an.status IN (" + STATUS_VENDA.join(',') + ")",
cols: [
['neg', 'an.id'],
['loja', 'o.buyer_shop_id'],
['valor', 'o.price'],
['quando', DATA('o.created_at')]
]
},
{
nome: 'ofertas',
partes: 3,
de: " FROM (SELECT o.advs_negotiation_id AS neg, o.buyer_shop_id AS loja, COUNT(*) AS n," +
" MAX(o.price) AS maior, BIT_OR(" + BIT('o.created_at') + ") AS dias" +
" FROM offers o INNER JOIN advertisement_negotiations an ON an.id = o.advs_negotiation_id AND an.deleted_at IS NULL AND " + NEG_REAL('an') +
" INNER JOIN events e ON e.id = an.event_id AND" + EVENTO +
" WHERE o.deleted_at IS NULL AND o.buyer_shop_id IS NOT NULL AND " + SEM_TESTE('o.buyer_shop_id') + " AND PARTE" +
" GROUP BY o.advs_negotiation_id, o.buyer_shop_id) x",
parte: 'o.advs_negotiation_id',
cols: [['neg', 'x.neg'], ['loja', 'x.loja'], ['n', 'x.n'], ['maior', 'x.maior'], ['dias', 'x.dias']]
},
{
nome: 'acessos',
partes: 12,
de: " FROM (SELECT an.id AS neg, al.shop_id AS loja, BIT_OR(" + BIT('al.created_at') + ") AS dias" +
" FROM events e INNER JOIN advertisement_negotiations an ON an.event_id = e.id AND an.deleted_at IS NULL AND " + NEG_REAL('an') +
" INNER JOIN access_logs al ON al.advertisement_id = an.advertisement_id AND al.event_id = e.id" +
" AND al.shop_id IS NOT NULL AND " + SEM_TESTE('al.shop_id') + " AND al.created_at >= '" + PISO + "'" +
" WHERE" + EVENTO + " AND PARTE GROUP BY an.id, al.shop_id) x",
parte: 'an.id',
cols: [['neg', 'x.neg'], ['loja', 'x.loja'], ['dias', 'x.dias']]
},
{
nome: 'logins',
de: " FROM (SELECT al.shop_id AS loja, al.whitelabel_id AS wl, BIT_OR(" + BIT('al.created_at') + ") AS dias" +
" FROM access_logs al WHERE al.whitelabel_id IN (" + LISTA_WL + ")" +
" AND al.created_at >= '" + PISO + "' AND al.shop_id IS NOT NULL AND " + SEM_TESTE('al.shop_id') +
" GROUP BY al.shop_id, al.whitelabel_id) x",
cols: [['loja', 'x.loja'], ['wl', 'x.wl'], ['dias', 'x.dias']]
},
{
nome: 'lojas',
partes: 2,
de: " FROM (SELECT al.shop_id AS id FROM access_logs al WHERE al.whitelabel_id IN (" + LISTA_WL + ")" +
" AND al.created_at >= '" + PISO + "' AND al.shop_id IS NOT NULL" +
" UNION SELECT al2.shop_id AS id FROM events e INNER JOIN access_logs al2 ON al2.event_id = e.id" +
" AND al2.shop_id IS NOT NULL AND al2.created_at >= '" + PISO + "' WHERE" + EVENTO +
" UNION SELECT o.buyer_shop_id AS id FROM offers o INNER JOIN advertisement_negotiations an ON an.id = o.advs_negotiation_id" +
" AND an.deleted_at IS NULL INNER JOIN events e ON e.id = an.event_id AND" + EVENTO +
" WHERE o.deleted_at IS NULL AND o.buyer_shop_id IS NOT NULL) ids" +
" INNER JOIN shops s ON s.id = ids.id WHERE " + SEM_TESTE('s.id') + " AND PARTE",
parte: 's.id',
cols: [['id', 's.id'], ['nome', 's.name'], ['wl', 's.whitelabel_id'], ['cnpj', 's.cnpj']]
},
{
nome: 'comitentes',
de: " FROM shops s WHERE s.id IN (SELECT a.shop_id" + NEGS + ")",
cols: [['id', 's.id'], ['nome', 's.name']]
}
];
const MESES = 12;
const DIAS_MAX_EVENTO = 31;
const PARTES_LOJD = 5;
const PARTES_EVENTOS = 3;
const MES = [];
for (let k = MESES - 1; k >= 0; k--) {
const a = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - k, 1));
const b = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - k + 1, 1));
const ult = k === 0 ? dataDe(agora) : dataDe(new Date(b.getTime() - 86400000));
MES.push({ rot: dataDe(a).slice(0, 7), ini: dataDe(a) + ' 00:00:00', fim: dataDe(b) + ' 00:00:00', dia0: dataDe(a), ult: ult });
}
const MES_PISO = MES[0].ini;
const BIT_WL = "(1 << (FIELD(ew.whitelabel_id, " + LISTA_WL + ") - 1))";
const EVENTO_MES = (m) =>
" e.deleted_at IS NULL AND e.start_date_offer < '" + m.fim + "' AND e.finish_date_event >= '" + m.ini + "'" +
" AND e.start_date_offer <= '" + AGORA_BR + "' AND DATEDIFF(e.finish_date_event, e.start_date_offer) <= " + DIAS_MAX_EVENTO +
" AND EXISTS (SELECT 1 FROM event_whitelabels ew WHERE ew.event_id = e.id AND ew.whitelabel_id IN (" + LISTA_WL + "))" + EVENTO_REAL;
const VENDA_IN = STATUS_VENDA.join(',');
const STATUS_REMOVIDO = [8, 10];
const NAO_REMOVIDO = (col) => col + " NOT IN (" + STATUS_REMOVIDO.join(',') + ")";
const NEG_DO_EVENTO = " INNER JOIN advertisement_negotiations an ON an.event_id = e.id AND an.deleted_at IS NULL AND " + NAO_REMOVIDO('an.status') +
" AND " + NEG_REAL('an');
const LANCE = "o.deleted_at IS NULL AND o.buyer_shop_id IS NOT NULL AND " + SEM_TESTE('o.buyer_shop_id');
const ACESSO = "al.shop_id IS NOT NULL AND " + SEM_TESTE('al.shop_id');
const CHAVE = "CONCAT(DATE_FORMAT(n.fim, '%Y%m%d%H%i'), LPAD(n.nid, 10, '0'))";
const ULT_ID = (col) => "SUBSTRING_INDEX(MAX(CONCAT(LPAD(n.nid, 10, '0'), '|', IFNULL(" + col + ", ''))), '|', -1)";
const K0 = (m) => "DATEDIFF(GREATEST(DATE(e.start_date_offer), '" + m.dia0 + "'), '" + m.dia0 + "')";
const K1 = (m) => "DATEDIFF(LEAST(DATE(e.finish_date_event), '" + m.ult + "'), '" + m.dia0 + "')";
const NEG_LEVE = (m) => "SELECT an.id AS nid, an.event_id AS eid, a.vehicle_id AS v, e.finish_date_event AS fim," +
" " + K0(m) + " AS k0, " + K1(m) + " AS k1" +
" FROM events e" + NEG_DO_EVENTO +
" INNER JOIN advertisements a ON a.id = an.advertisement_id WHERE" + EVENTO_MES(m);
const NOVO = (m, col) => "NOT EXISTS (SELECT 1 FROM advertisements a2 INNER JOIN advertisement_negotiations an2 ON an2.advertisement_id = a2.id" +
" AND an2.deleted_at IS NULL" + " AND " + NAO_REMOVIDO('an2.status') + " INNER JOIN events e2 ON e2.id = an2.event_id AND e2.deleted_at IS NULL" +
" WHERE a2.vehicle_id = " + col + " AND e2.start_date_offer < '" + m.ini + "')";
const DIAS_MES = (() => {
const u = [];
for (let k = 0; k <= 30; k++) u.push('SELECT ' + k + ' AS k');
return '(' + u.join(' UNION ALL ') + ')';
})();
const BLOCO_EV = (p, w) => {
const e = (c) => (w === '1' ? c : '(' + w + ' AND ' + c + ')');
const vend = "o.st IN (" + VENDA_IN + ")";
const co = "(o.sto IN (" + VENDA_IN + ") OR o.tl = '1')";
const ac = "o.ac = '1'";
return [
[p + 'veic', 'SUM(' + w + ')'],
[p + 'novos', 'SUM(' + e('d.novo') + ')'],
[p + 'ac', 'SUM(' + e(ac) + ')'],
[p + 'of', 'SUM(' + e(co) + ')'],
[p + 've', 'SUM(' + e(vend) + ')'],
[p + 'ac_n', 'SUM(' + e('d.novo AND ' + ac) + ')'],
[p + 'of_n', 'SUM(' + e('d.novo AND ' + co) + ')'],
[p + 've_n', 'SUM(' + e('d.novo AND ' + vend) + ')']
].concat(STATUS_SISTEMA.map((s) => [p + 's' + s, 'SUM(' + e('o.st = ' + s) + ')']), [
[p + 'sx', 'SUM(' + e('o.st NOT IN (' + STATUS_SISTEMA.join(',') + ')') + ')'],
[p + 'valor', 'SUM(IF(' + e(vend + " AND o.pv <> ''") + ', o.pv + 0, 0))']
]);
};
const COLS_EV = BLOCO_EV('o_', '1').concat(BLOCO_EV('d_', '(o.eid = d.de)'));
const deMesEv = (m) => {
const neg = "SELECT an.id AS nid, an.event_id AS eid, a.vehicle_id AS v, a.shop_id AS c, an.status AS st, " + CATEGORIA('vc', 'cg') + " AS cat," +
" IF(e.finish_date_event >= '" + m.fim + "', 1, 0) AS dp," +
" EXISTS (SELECT 1 FROM offers o WHERE o.advs_negotiation_id = an.id AND " + LANCE + ") AS tl," +
" (SELECT o.price FROM offers o WHERE o.id = an.offer_actual_id AND an.status IN (" + VENDA_IN + ")) AS pv," +
" EXISTS (SELECT 1 FROM access_logs al WHERE al.advertisement_id = an.advertisement_id AND al.event_id = e.id" +
" AND " + ACESSO + ") AS ac" +
" FROM events e" + NEG_DO_EVENTO +
" INNER JOIN advertisements a ON a.id = an.advertisement_id" +
" INNER JOIN vehicles vc ON vc.id = a.vehicle_id LEFT JOIN categories cg ON cg.id = vc.category_id WHERE" + EVENTO_MES(m);
const own = "SELECT n.eid, n.v, " + ULT_ID('n.c') + " AS c, IF(MAX(n.dp) = 1 AND " + ULT_ID('n.st') + " IN (" + VENDA_IN + "), '1', " +
ULT_ID('n.st') + ") AS st, " + ULT_ID('n.st') + " AS sto, " + ULT_ID('n.tl') + " AS tl, " +
ULT_ID('n.pv') + " AS pv, " + ULT_ID('n.ac') + " AS ac, MAX(n.cat) AS cat FROM (" + neg + ") n GROUP BY n.eid, n.v";
const dono = "SELECT n.v, SUBSTRING_INDEX(MAX(CONCAT(" + CHAVE + ", '|', n.eid)), '|', -1) AS de, " + NOVO(m, 'n.v') + " AS novo" +
" FROM (" + NEG_LEVE(m) + ") n GROUP BY n.v";
return " FROM (SELECT o.eid, o.c, o.cat, " + COLS_EV.map((c) => c[1] + ' AS ' + c[0]).join(', ') +
" FROM (" + own + ") o INNER JOIN (" + dono + ") d ON d.v = o.v GROUP BY o.eid, o.c, o.cat) g";
};
const BLOCO_DIA = (p, w) => {
const e = (c) => (w === '1' ? c : '(' + w + ' AND ' + c + ')');
const ate = (col) => "(" + col + " <> '' AND " + col + " + 0 <= dd.k)";
const ve = ate('o.fvk');
const of = "(" + ate('o.fvo') + " OR " + ate('o.flk') + ")";
const ac = ate('o.fak');
const nv = "s.ek = dd.k";
return [
[p + 'veic', 'SUM(' + w + ')'],
[p + 'novos', 'SUM(' + e(nv) + ')'],
[p + 'ac', 'SUM(' + e(ac) + ')'],
[p + 'of', 'SUM(' + e(of) + ')'],
[p + 've', 'SUM(' + e(ve) + ')'],
[p + 'ac_n', 'SUM(' + e(nv + ' AND ' + ac) + ')'],
[p + 'of_n', 'SUM(' + e(nv + ' AND ' + of) + ')'],
[p + 've_n', 'SUM(' + e(nv + ' AND ' + ve) + ')']
];
};
const COLS_DIA = BLOCO_DIA('o_', '1').concat(BLOCO_DIA('d_', '(o.eid = d.de)'));
const deMesDia = (m) => {
const desde = (col) => "DATEDIFF(" + col + ", '" + m.dia0 + "')";
const neg = "SELECT an.id AS nid, an.event_id AS eid, a.vehicle_id AS v, a.shop_id AS c, " + CATEGORIA('vc', 'cg') + " AS cat," +
" " + K0(m) + " AS k0, " + K1(m) + " AS k1," +
" " + desde("(SELECT MIN(al.created_at) FROM access_logs al WHERE al.advertisement_id = an.advertisement_id AND al.event_id = e.id" +
" AND " + ACESSO + ")") + " AS fak," +
" " + desde("(SELECT MIN(o.created_at) FROM offers o WHERE o.advs_negotiation_id = an.id AND " + LANCE + ")") + " AS flk," +
" IF(an.status IN (" + VENDA_IN + "), " + desde("(SELECT o.created_at FROM offers o WHERE o.id = an.offer_actual_id)") + ", NULL) AS fvo," +
" IF(an.status IN (" + VENDA_IN + ") AND e.finish_date_event < '" + m.fim + "', " +
desde("(SELECT o.created_at FROM offers o WHERE o.id = an.offer_actual_id)") + ", NULL) AS fvk" +
" FROM events e" + NEG_DO_EVENTO +
" INNER JOIN advertisements a ON a.id = an.advertisement_id" +
" INNER JOIN vehicles vc ON vc.id = a.vehicle_id LEFT JOIN categories cg ON cg.id = vc.category_id WHERE" + EVENTO_MES(m);
const own = "SELECT n.eid, n.v, " + ULT_ID('n.c') + " AS c, " + ULT_ID('n.fak') + " AS fak, " + ULT_ID('n.flk') + " AS flk, " +
ULT_ID('n.fvk') + " AS fvk, " + ULT_ID('n.fvo') + " AS fvo, MAX(n.cat) AS cat, MIN(n.k0) AS k0, MAX(n.k1) AS k1 FROM (" + neg + ") n GROUP BY n.eid, n.v";
const dono = "SELECT n.v, dd.k, SUBSTRING_INDEX(MAX(CONCAT(" + CHAVE + ", '|', n.eid)), '|', -1) AS de" +
" FROM (" + NEG_LEVE(m) + ") n INNER JOIN " + DIAS_MES + " dd ON dd.k BETWEEN n.k0 AND n.k1 GROUP BY n.v, dd.k";
const est = "SELECT x.v, DATEDIFF((SELECT MIN(e2.start_date_offer) FROM advertisements a2" +
" INNER JOIN advertisement_negotiations an2 ON an2.advertisement_id = a2.id AND an2.deleted_at IS NULL" + " AND " + NAO_REMOVIDO('an2.status') +
" INNER JOIN events e2 ON e2.id = an2.event_id AND e2.deleted_at IS NULL WHERE a2.vehicle_id = x.v), '" + m.dia0 + "') AS ek" +
" FROM (SELECT DISTINCT n.v FROM (" + NEG_LEVE(m) + ") n) x";
return " FROM (SELECT dd.k, o.eid, o.c, o.cat, " + COLS_DIA.map((c) => c[1] + ' AS ' + c[0]).join(', ') +
" FROM (" + own + ") o INNER JOIN " + DIAS_MES + " dd ON dd.k BETWEEN o.k0 AND o.k1" +
" INNER JOIN (" + dono + ") d ON d.v = o.v AND d.k = dd.k" +
" INNER JOIN (" + est + ") s ON s.v = o.v GROUP BY dd.k, o.eid, o.c, o.cat) g";
};
const deMesLojd = (m, p) => {
const noMes = (col) => col + " >= '" + m.ini + "' AND " + col + " < '" + m.fim + "'";
const bitDia = (col) => "(1 << (DAY(" + col + ") - 1))";
const evs = "SELECT e.id, e.finish_date_event AS fim FROM events e WHERE" + EVENTO_MES(m) + " AND MOD(e.id, " + PARTES_LOJD + ") = " + p;
const base = " FROM (" + evs + ") ev INNER JOIN advertisement_negotiations an ON an.event_id = ev.id AND an.deleted_at IS NULL" +
" AND " + NAO_REMOVIDO('an.status') + " AND " + NEG_REAL('an') +
" INNER JOIN advertisements ad ON ad.id = an.advertisement_id";
const acoes = "SELECT 1 AS t, al.shop_id AS l, ev.id AS eid, ad.shop_id AS c, " + bitDia('al.created_at') + " AS b," +
" (1 << HOUR(al.created_at)) AS h, 0 AS v" + base +
" INNER JOIN access_logs al ON al.advertisement_id = an.advertisement_id AND al.event_id = ev.id AND " + ACESSO +
" AND " + noMes('al.created_at') +
" UNION ALL SELECT 2, o.buyer_shop_id, ev.id, ad.shop_id, " + bitDia('o.created_at') + ", 0, 0" + base +
" INNER JOIN offers o ON o.advs_negotiation_id = an.id AND " + LANCE + " AND " + noMes('o.created_at') +
" UNION ALL SELECT 4, o.buyer_shop_id, ev.id, ad.shop_id, " + bitDia("GREATEST(o.created_at, '" + m.ini + "')") + ", 0, ROUND(o.price)" + base +
" AND an.status IN (" + VENDA_IN + ")" +
" INNER JOIN offers o ON o.id = an.offer_actual_id AND o.buyer_shop_id IS NOT NULL AND " + SEM_TESTE('o.buyer_shop_id') + " AND o.created_at < '" + m.fim + "'" +
" AND ev.fim < '" + m.fim + "'";
const b36 = (c) => "LOWER(CONV(" + c + ", 10, 36))";
const porDia = "SELECT x.eid, x.c, x.l, x.b, BIT_OR(IF(x.t = 1, x.b, 0)) AS mac, BIT_OR(x.h) AS hd, BIT_OR(IF(x.t = 2, x.b, 0)) AS mof," +
" BIT_OR(IF(x.t = 4, x.b, 0)) AS mco, SUM(x.t = 2) AS nl, SUM(x.t = 4) AS nc, SUM(x.v) AS vl FROM (" + acoes + ") x GROUP BY x.eid, x.c, x.l, x.b";
const pares = "SELECT g.eid, g.c, g.l, BIT_OR(g.mac) AS mac, GROUP_CONCAT(IF(g.mac > 0, " + b36('g.hd') + ", NULL) ORDER BY g.b SEPARATOR '-') AS hrs," +
" BIT_OR(g.mof) AS mof, BIT_OR(g.mco) AS mco, SUM(g.nl) AS nl, SUM(g.nc) AS nc, SUM(g.vl) AS vl FROM (" + porDia + ") g GROUP BY g.eid, g.c, g.l";
const txt = "CONCAT(p.l, '.', " + b36('p.mac') + ", '.', IFNULL(p.hrs, ''), IF(p.mof > 0 OR p.mco > 0, CONCAT('.', " + b36('p.mof') +
", '.', " + b36('p.mco') + ", '.', " + b36('p.nl') + ", '.', " + b36('p.nc') + ", '.', " + b36('p.vl') + "), ''))";
return " FROM (SELECT p.eid, p.c, JSON_ARRAYAGG(" + txt + ") AS ls FROM (" + pares + ") p GROUP BY p.eid, p.c) g";
};
TABELAS.push(
{
nome: 'mes_ev',
meses: true,
deMes: deMesEv,
cols: [['eid', 'g.eid'], ['c', 'g.c'], ['cat', 'g.cat']].concat(COLS_EV.map((c) => [c[0], 'g.' + c[0]]))
},
{
nome: 'mes_dia',
meses: true,
deMes: deMesDia,
cols: [['k', 'g.k'], ['eid', 'g.eid'], ['c', 'g.c'], ['cat', 'g.cat']].concat(COLS_DIA.map((c) => [c[0], 'g.' + c[0]]))
},
{
nome: 'mes_lojd',
meses: true,
partesMes: PARTES_LOJD,
deMes: deMesLojd,
cols: [['eid', 'g.eid'], ['c', 'g.c'], ['ls', 'g.ls']]
},
{
nome: 'mes_eventos',
partes: PARTES_EVENTOS,
parte: 'e.id',
de: " FROM (SELECT e.id, e.name AS nome, e.status AS st, " + DATA('e.start_date_offer') + " AS ini, " + DATA('e.finish_date_event') + " AS fim," +
" (SELECT BIT_OR(" + BIT_WL + ") FROM event_whitelabels ew WHERE ew.event_id = e.id AND ew.whitelabel_id IN (" + LISTA_WL + ")) AS wm," +
" (SELECT GROUP_CONCAT(DISTINCT a.shop_id) FROM advertisement_negotiations an INNER JOIN advertisements a ON a.id = an.advertisement_id" +
" WHERE an.event_id = e.id AND an.deleted_at IS NULL AND " + NEG_REAL('an') + ") AS cs" +
" FROM events e WHERE e.deleted_at IS NULL AND e.finish_date_event >= '" + MES_PISO + "' AND e.start_date_offer <= '" + AGORA_BR + "'" +
" AND DATEDIFF(e.finish_date_event, e.start_date_offer) <= " + DIAS_MAX_EVENTO +
" AND EXISTS (SELECT 1 FROM event_whitelabels ew WHERE ew.event_id = e.id AND ew.whitelabel_id IN (" + LISTA_WL + "))" + EVENTO_REAL +
" AND PARTE) g",
cols: [['id', 'g.id'], ['nome', 'g.nome'], ['st', 'g.st'], ['ini', 'g.ini'], ['fim', 'g.fim'], ['wm', 'g.wm'], ['cs', 'g.cs']]
},
{
nome: 'mes_dias_acesso',
de: " FROM (SELECT DATE_FORMAT(al.created_at, '%Y-%m') AS m, COUNT(DISTINCT DATE(al.created_at)) AS dias" +
" FROM access_logs al WHERE al.created_at >= '" + MES_PISO + "' GROUP BY m) g",
cols: [['mes', 'g.m'], ['dias', 'g.dias']]
},
{
nome: 'mes_comitentes',
de: " FROM shops s WHERE s.id IN (SELECT a.shop_id FROM events e INNER JOIN advertisement_negotiations an ON an.event_id = e.id" +
" AND an.deleted_at IS NULL AND " + NEG_REAL('an') + " INNER JOIN advertisements a ON a.id = an.advertisement_id" +
" WHERE e.deleted_at IS NULL AND e.finish_date_event >= '" + MES_PISO + "' AND e.start_date_offer <= '" + AGORA_BR + "'" +
" AND DATEDIFF(e.finish_date_event, e.start_date_offer) <= " + DIAS_MAX_EVENTO +
" AND EXISTS (SELECT 1 FROM event_whitelabels ew WHERE ew.event_id = e.id AND ew.whitelabel_id IN (" + LISTA_WL + "))" + EVENTO_REAL + ")",
cols: [['id', 's.id'], ['nome', 's.name']]
}
);
const PARTES_PARES = 100;
const PARTES_VEICS = 45;
const EVENTO_ANO = " e.deleted_at IS NULL AND e.finish_date_event >= '" + MES_PISO + "' AND e.start_date_offer <= '" + AGORA_BR + "'" +
" AND DATEDIFF(e.finish_date_event, e.start_date_offer) <= " + DIAS_MAX_EVENTO +
" AND EXISTS (SELECT 1 FROM event_whitelabels ew WHERE ew.event_id = e.id AND ew.whitelabel_id IN (" + LISTA_WL + "))" + EVENTO_REAL;
const B36 = (x) => "IFNULL(LOWER(CONV(ROUND(" + x + "), 10, 36)), '')";
const LANCE_DA = (n) => " FROM offers o WHERE o.advs_negotiation_id = " + n + " AND " + LANCE;
const VENDEU = (col) => "IF(an.status IN (" + VENDA_IN + "), (SELECT " + col + " FROM offers o WHERE o.id = an.offer_actual_id), NULL)";
const PAR_CAMPOS = [
'x.v', 'x.nid', 'a.shop_id', 'an.status', 'NULLIF(an.min_sale_price, 0)', 'NULLIF(a.fipe_price, 0)',
"(SELECT COUNT(DISTINCT al.shop_id) FROM access_logs al WHERE al.advertisement_id = an.advertisement_id AND al.event_id = x.eid" +
" AND " + ACESSO + ")",
'(SELECT COUNT(*)' + LANCE_DA('x.nid') + ')',
'(SELECT COUNT(DISTINCT o.buyer_shop_id)' + LANCE_DA('x.nid') + ')',
'(SELECT MAX(o.price)' + LANCE_DA('x.nid') + ')',
VENDEU('o.buyer_shop_id'),
VENDEU('o.price')
];
const deMesPares = () => {
const par = "SELECT e.id AS eid, a.vehicle_id AS v, MAX(an.id) AS nid FROM events e" + NEG_DO_EVENTO +
" INNER JOIN advertisements a ON a.id = an.advertisement_id WHERE" + EVENTO_ANO + " AND PARTE GROUP BY e.id, a.vehicle_id";
return " FROM (SELECT x.eid, JSON_ARRAYAGG(CONCAT_WS('.', " + PAR_CAMPOS.map(B36).join(', ') + ")) AS ls" +
" FROM (" + par + ") x INNER JOIN advertisement_negotiations an ON an.id = x.nid" +
" INNER JOIN advertisements a ON a.id = an.advertisement_id GROUP BY x.eid) g";
};
TABELAS.push(
{
nome: 'mes_pares',
partes: PARTES_PARES,
parte: 'e.id',
de: deMesPares(),
cols: [['eid', 'g.eid'], ['ls', 'g.ls']]
},
{
nome: 'mes_veics',
partes: PARTES_VEICS,
parte: 'x.vid',
de: " FROM (SELECT DISTINCT a.vehicle_id AS vid FROM events e" + NEG_DO_EVENTO +
" INNER JOIN advertisements a ON a.id = an.advertisement_id WHERE" + EVENTO_ANO + ") x" + CATALOGOS + " WHERE PARTE",
cols: COLS_VEIC
},
{
nome: 'mes_lojas',
de: " FROM shops s WHERE s.id IN (SELECT o.buyer_shop_id FROM events e" + NEG_DO_EVENTO +
" INNER JOIN offers o ON o.id = an.offer_actual_id WHERE" + EVENTO_ANO + " AND an.status IN (" + VENDA_IN + "))",
cols: [['id', 's.id'], ['nome', 's.name']]
}
);
const PARTES_CLI = 12;
const DIA0 = '2020-01-01';
const D36 = (col) => "IFNULL(LOWER(CONV(DATEDIFF(" + col + ", '" + DIA0 + "'), 10, 36)), '')";
const MES_BASE = (() => {
const a = new Date(Date.UTC(Number(MES[0].ini.slice(0, 4)), Number(MES[0].ini.slice(5, 7)) - 1 - 6, 1));
return a.getUTCFullYear() * 100 + a.getUTCMonth() + 1;
})();
const UF_CASE = "CASE WHEN UPPER(TRIM(sa.state)) IN ('SP','MG','PR','SC','RJ','GO','RS','BA','MT','DF','CE','MS','ES','PE','PA','SE','AM','MA','RN','PB','AL','PI','RO','TO','AP','AC','RR')" +
" THEN UPPER(TRIM(sa.state)) WHEN UPPER(TRIM(sa.state)) = 'S.P' THEN 'SP'" +
" WHEN UPPER(TRIM(sa.state)) = 'RIO DE JANEIRO' THEN 'RJ' WHEN UPPER(TRIM(sa.state)) = 'MATO GROSSO DO SUL' THEN 'MS'" +
" WHEN UPPER(TRIM(sa.state)) LIKE 'ESPIRITO%SANTO%' THEN 'ES' ELSE NULL END";
const CART_CNPJ = (() => {
let it = [];
try { it = $('Ler Carteira').all(); } catch (e) { return []; }
const j = it.length ? it[0].json : null;
const c = j ? (j.carteira || j) : null;
if (!c || !c.cnpj || typeof c.cnpj !== 'object') return [];
const so = (x) => String(x).split('').filter((ch) => ch >= '0' && ch <= '9').join('');
const u = {};
Object.keys(c.cnpj).forEach((k) => { const d = so(k); if (d && d.length <= 14) u[d.padStart(14, '0')] = 1; });
return Object.keys(u).sort();
})();
const CNPJ_DIG = "LPAD(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(s.cnpj), '.', ''), '/', ''), '-', ''), ' ', ''), 14, '0')";
TABELAS.push({
nome: 'cli_carteira',
de: " FROM (SELECT s.id AS id, s.whitelabel_id AS wl, " + CNPJ_DIG + " AS cc FROM shops s WHERE s.deleted_at IS NULL AND s.name NOT LIKE '%teste%'" +
" AND s.cnpj IS NOT NULL AND " + (CART_CNPJ.length ? CNPJ_DIG + " IN (" + CART_CNPJ.map((x) => "'" + x + "'").join(',') + ")" : "1 = 0") + ") k",
cols: [['id', 'k.id'], ['wl', 'k.wl'], ['cc', 'k.cc']]
});
const CLI_LOJA = "SELECT s.id, s.name AS nome, s.whitelabel_id AS wl, s.created_at AS cad, s.situation AS sit," +
" (SELECT MIN(" + UF_CASE + ") FROM shop_addresses sa WHERE sa.shop_id = s.id AND sa.deleted_at IS NULL) AS uf," +
" (SELECT CONCAT(LOWER(CONV(BIT_OR(IF(PERIOD_DIFF(DATE_FORMAT(al.created_at, '%Y%m'), " + MES_BASE + ") >= 0," +
" 1 << PERIOD_DIFF(DATE_FORMAT(al.created_at, '%Y%m'), " + MES_BASE + "), 0)), 10, 36)), '.'," +
" IFNULL(LOWER(CONV(MIN(IF(al.advertisement_id IS NOT NULL AND al.event_id IS NOT NULL, DATEDIFF(al.created_at, '" + DIA0 + "'), NULL)), 10, 36)), ''))" +
" FROM access_logs al WHERE al.shop_id = s.id) AS ma," +
" (SELECT MIN(o.created_at) FROM offers o WHERE o.buyer_shop_id = s.id AND o.deleted_at IS NULL) AS fo," +
" (SELECT MIN(o.created_at) FROM offers o INNER JOIN advertisement_negotiations an ON an.id = o.advs_negotiation_id" +
" AND an.offer_actual_id = o.id AND an.deleted_at IS NULL AND an.status IN (" + VENDA_IN + ") AND " + NEG_REAL('an') +
" WHERE o.buyer_shop_id = s.id AND o.deleted_at IS NULL) AS fc" +
" FROM shops s WHERE s.deleted_at IS NULL AND s.name NOT LIKE '%teste%' AND PARTE";
TABELAS.push({
nome: 'cli_lojas',
partes: PARTES_CLI,
parte: 's.id',
de: " FROM (SELECT CONCAT_WS('.', LOWER(CONV(x.id, 10, 36)), IFNULL(x.wl, ''), " + D36('x.cad') + ", IFNULL(x.sit, ''), IFNULL(x.uf, '')," +
" IFNULL(x.ma, '0.'), " + D36('x.fo') + ", " + D36('x.fc') + ") AS t, x.nome AS n" +
" FROM (" + CLI_LOJA + ") x WHERE x.cad >= '" + MES_PISO + "' OR CONV(SUBSTRING_INDEX(IFNULL(x.ma, '0.'), '.', 1), 36, 10) + 0 >= 64 OR x.fo >= '" + MES_PISO + "' OR x.fc >= '" + MES_PISO + "') z",
cols: [['t', 'z.t'], ['n', 'z.n']]
});
function temJanela(sql) {
const u = String(sql).toUpperCase();
return u.indexOf('OVER (') >= 0 || u.indexOf('OVER(') >= 0;
}
const PARTES = {};
const itens = [];
TABELAS.forEach((t) => {
const pm = t.partesMes || 1;
const n = t.meses ? MESES * pm : (t.partes || 1);
PARTES[t.nome] = n;
for (let p = 0; p < n; p++) {
const mi = Math.floor(p / pm);
const de = t.meses ? t.deMes(MES[mi], p % pm) : n > 1 ? t.de.split('PARTE').join('MOD(' + t.parte + ', ' + n + ') = ' + p) : t.de;
if (de.indexOf('PARTE') >= 0) throw new Error(t.nome + ': PARTE sobrou numa tabela de uma parte so');
const cols = t.meses ? [['m', String(mi)]].concat(t.cols) : t.cols;
const sql = "SELECT COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(" +
cols.map((c) => c[1]).join(', ') + ")) AS linhas" + de;
if (temJanela(sql)) throw new Error('funcao de janela em ' + t.nome + ' (o MCP rejeita)');
if (sql.toUpperCase().indexOf('WITH ROLLUP') >= 0) throw new Error('WITH ROLLUP em ' + t.nome + ' (o MCP rejeita: run 68394)');
itens.push({
json: {
queryName: n > 1 ? t.nome + '_p' + p : t.nome,
tabela: t.nome,
database: DB,
sql: sql,
cols: cols.map((c) => c[0]),
idx: itens.length,
meta: { wls: WLS, dias: DIAS, piso: PISO, piso_dia: PISO_DIA, agora_br: AGORA_BR, partes: PARTES,
meses: MES.map((m) => m.rot), meses_ult: MES.map((m) => m.ult), dias_max_evento: DIAS_MAX_EVENTO,
mes_base: MES_BASE, dia0_cli: DIA0 }
}
});
}
});
return itens;
` }
  }
});

const mcp = node({
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {
    name: 'MCP Consultas',
    position: [2016, 0],
    parameters: {
      serverTransport: 'sse',
      endpointUrl: 'https://mcp-cars2you-readonly.cars2you.com.br/sse',
      authentication: 'bearerAuth',
      tool: { __rl: true, mode: 'id', value: 'run_query', cachedResultName: 'run_query' },
      inputMode: 'json',
      jsonInput: expr('{{ JSON.stringify({ sql: $json.sql, database: $json.database }) }}'),
      options: { timeout: 60000 }
    },
    credentials: { httpBearerAuth: newCredential('MCP Cars2You Readonly - BD SQL', 'Cc8CxzVDwvA3EysZ') }
  }
});

const painel = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar Painel',
    position: [2240, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const PECAS = $('Peças do Tema').first().json;
const PTXT = $('Peças do Texto').first().json;
const CSS_TEMA = PECAS.CSS_TEMA;
const LOGO = PECAS.LOGO;
const WL_VITRINE_C6 = [43, 48];
const MIN_CNPJ_CARTEIRA = 500;
const STATUS_NOME = {
1: 'Ativo', 2: 'Aguardando pagamento', 3: 'Aguardando confirmação de pagamento',
7: 'Vendido', 8: 'Suspenso', 9: 'Em análise do comprador', 10: 'Cancelado',
11: 'Sem ofertas', 13: 'Em análise do vendedor', 14: 'Vendedor rejeitou',
15: 'Comprador rejeitou', 18: 'Venda cancelada'
};
const pedidos = $('Montar Consultas').all().map((i) => i.json);
const respostas = $('MCP Consultas').all();
if (respostas.length !== pedidos.length) {
throw new Error('MCP Consultas devolveu ' + respostas.length + ' respostas para ' +
pedidos.length + ' consultas. Sem par um a um nao da para saber qual e qual.');
}
const T = {};
const vistas = {};
pedidos.forEach((p, i) => {
const r = respostas[i] ? respostas[i].json : null;
const sc = r ? (r.structuredContent || r) : null;
if (!sc || !sc.rows || !sc.columns) {
throw new Error('A consulta ' + p.queryName + ' nao voltou do MCP: ' +
JSON.stringify(r).slice(0, 400));
}
const row = sc.rows[0] || [];
const total = Number(row[sc.columns.indexOf('total')]);
let linhas = row[sc.columns.indexOf('linhas')];
if (typeof linhas === 'string') linhas = JSON.parse(linhas);
if (linhas === null || linhas === undefined) linhas = [];
if (!Number.isFinite(total) || linhas.length !== total) {
throw new Error('Pacote incompleto em ' + p.queryName + ': o banco contou ' + total +
' linhas e chegaram ' + linhas.length + '. Publicar meia tabela e pior que nao publicar.');
}
if (!T[p.tabela]) T[p.tabela] = [];
vistas[p.tabela] = (vistas[p.tabela] || 0) + 1;
linhas.forEach((arr) => {
if (arr.length !== p.cols.length) {
throw new Error(p.queryName + ': linha com ' + arr.length + ' colunas, esperadas ' + p.cols.length);
}
const o = {};
p.cols.forEach((k, j) => { o[k] = arr[j]; });
T[p.tabela].push(o);
});
});
const META = pedidos[0].meta;
Object.keys(META.partes).forEach((k) => {
if (vistas[k] !== META.partes[k]) {
throw new Error('A tabela ' + k + ' chegou em ' + (vistas[k] || 0) + ' parte(s), esperadas ' + META.partes[k]);
}
});
const num = (x) => (x === null || x === undefined || x === '' ? null : Number(x));
const avisos = [];
const conta = {};
const marca = (chave) => { conta[chave] = (conta[chave] || 0) + 1; };
const CARTEIRA_VELHA_DIAS = 7;
const itCart = $('Ler Carteira').all();
const cj = itCart.length ? itCart[0].json : null;
let CART = cj ? (cj.carteira || cj) : null;
let semCarteira = '';
if (!CART || !Array.isArray(CART.consultores) || !CART.consultores.length ||
!CART.cnpj || typeof CART.cnpj !== 'object') {
semCarteira = 'a carteira comercial não veio (ou veio fora do formato): sem o filtro de responsável';
}
const soDigitos = (s) => {
let o = '';
const t = String(s === null || s === undefined ? '' : s);
for (let i = 0; i < t.length; i++) if (t[i] >= '0' && t[i] <= '9') o += t[i];
return o;
};
const cnpj14 = (s) => { const d = soDigitos(s); return d ? d.padStart(14, '0') : ''; };
let respPorCnpj = {};
if (!semCarteira) {
Object.keys(CART.cnpj).forEach((k) => {
const i = Number(CART.cnpj[k]);
if (i >= 0 && i < CART.consultores.length) respPorCnpj[cnpj14(k)] = i;
else semCarteira = 'a carteira comercial aponta CNPJ para consultor inexistente: sem o filtro de responsável';
});
}
if (!semCarteira && Object.keys(respPorCnpj).length < MIN_CNPJ_CARTEIRA) {
semCarteira = 'a carteira comercial veio com ' + Object.keys(respPorCnpj).length + ' CNPJ, abaixo do piso de ' +
MIN_CNPJ_CARTEIRA + ' (leitura truncada): sem o filtro de responsável';
}
if (semCarteira) {
respPorCnpj = {};
CART = { consultores: [], cnpj: {}, gerado_em: '' };
}
const CATS = ['L', 'P', 'E', 'N'];
const CAT_DE = { 'leves': 'L', 'pesados': 'P' };
const avisoMeta = [];
const lerNo = (nome) => { try { return $(nome).all(); } catch (e) { return []; } };
const pctMeta = (x) => {
if (x === null || x === undefined || x === '') return null;
let n = x;
if (typeof x !== 'number') {
const t = String(x).trim();
n = Number(t.split('%').join('').split(' ').join('').split(',').join('.'));
if (t.indexOf('%') >= 0) n = n / 100;
}
if (!isFinite(n)) return null;
if (n > 1) n = n / 100;
return n >= 0 && n <= 1 ? n : null;
};
const txtM = (x) => String(x === null || x === undefined ? '' : x).trim();
const canalDe = (x) => {
const t = txtM(x);
let d = '';
for (let i = 0; i < t.length && t[i] >= '0' && t[i] <= '9'; i++) d += t[i];
return d ? Number(d) : null;
};
const lerAba = (aba, linhas) => {
const vazia = (x) => txtM(x) === '';
const h = linhas.findIndex((r) => r.some((x) => txtM(x) === 'ID comitente'));
const cab = h >= 0 ? linhas[h] : [];
const cId = cab.findIndex((x) => txtM(x) === 'ID comitente');
const cWl = cab.findIndex((x) => txtM(x).toLowerCase() === 'whitelabel');
const cols = [];
let medida = '';
let periodo = '';
for (let j = cId + 1; h > 0 && j < cab.length; j++) {
const p = txtM((linhas[h - 2] || [])[j]).toLowerCase();
if (p) periodo = p;
const m = txtM((linhas[h - 1] || [])[j]).toLowerCase();
if (m) medida = m;
const c = CAT_DE[txtM(cab[j]).toLowerCase()];
const k = medida.indexOf('oferta') >= 0 ? 0 : medida.indexOf('vend') >= 0 ? 1 : -1;
const diaria = periodo.indexOf('diári') >= 0 || periodo.indexOf('diari') >= 0;
if (c && k >= 0 && !diaria) cols.push([j, c, k]);
}
const out = { mes: {} };
if (!cols.length) {
avisoMeta.push('a aba ' + aba + ' da planilha de metas veio fora do formato (sem a linha do ID comitente com Leves e Pesados e, em cima, % Com Oferta e % Vendido): sem meta nesse mês');
return null;
}
if (cWl < 0) marca('metas_sem_canal');
let ruins = 0;
linhas.slice(h + 1).forEach((r) => {
const id = num(r[cId]);
const wl = cWl < 0 ? 0 : canalDe(r[cWl]);
const par = {};
cols.forEach((x) => {
if (vazia(r[x[0]])) return;
if (!par[x[1]]) par[x[1]] = [undefined, undefined];
par[x[1]][x[2]] = pctMeta(r[x[0]]);
});
Object.keys(par).forEach((cat) => {
const of = par[cat][0];
const ve = par[cat][1];
if (id === null || wl === null || of === null || of === undefined || ve === null || ve === undefined) { ruins++; return; }
out.mes[wl + '|' + id + '|' + cat] = [of, ve];
});
});
if (ruins) avisoMeta.push(ruins + ' meta(s) da aba ' + aba + ' da planilha sem o ID do comitente ou o whitelabel, ilegíveis ou só com uma das duas: ficam sem meta');
return out;
};
const abasPedidas = lerNo('Abas das Metas').map((i) => txtM((i.json || {}).aba));
const linhasDaAba = {};
let semPar = 0;
lerNo('Metas').forEach((i) => {
const p = Array.isArray(i.pairedItem) ? i.pairedItem[0] : i.pairedItem;
const k = typeof p === 'number' ? p : p && typeof p === 'object' ? p.item : undefined;
const aba = abasPedidas[k];
const linha = i.json && Array.isArray(i.json.row);
if (!aba) { if (linha) semPar++; return; }
if (linha) (linhasDaAba[aba] = linhasDaAba[aba] || []).push(i.json.row);
});
if (semPar) avisoMeta.push(semPar + ' linha(s) da planilha de metas sem a aba de origem (pairedItem): ficam fora');
const metaDaAba = {};
Object.keys(linhasDaAba).forEach((aba) => {
const m = lerAba(aba, linhasDaAba[aba]);
if (m) metaDaAba[aba] = m;
});
const abasLidas = Object.keys(metaDaAba).sort();
const ABA_DO_MES = META.meses.map((r) => (metaDaAba[r] ? r : abasLidas.filter((a) => a < r).pop() || ''));
if (!abasLidas.length) {
avisoMeta.push('a planilha de metas não veio, ou nenhuma aba dos 12 meses (' + META.meses[0] + ' a ' +
META.meses[META.meses.length - 1] + ') foi lida: sem meta');
} else {
const emprestadas = META.meses.map((r, m) => (ABA_DO_MES[m] && ABA_DO_MES[m] !== r ? r + ' usa ' + ABA_DO_MES[m] : null)).filter((x) => x);
const sem = META.meses.filter((r, m) => !ABA_DO_MES[m]);
if (emprestadas.length) avisoMeta.push('planilha de metas sem a aba do mês: ' + emprestadas.join(', ') + ' (a mais recente anterior)');
if (sem.length) avisoMeta.push('planilha de metas sem aba para ' + sem.join(', ') + ' nem anterior: sem meta nesse(s) mês(es)');
}
const reindexa = (m, idx) => {
const o = {};
Object.keys(m).forEach((k) => {
const p = k.split('|');
const i = idx[Number(p[1])];
if (i !== undefined) o[p[0] + '|' + i + '|' + p[2]] = m[k];
});
return o;
};
const metasPorMes = (idx) => ABA_DO_MES.map((a) => (a ? reindexa(metaDaAba[a].mes, idx) : {}));
const PISO_DIA = META.piso_dia;
const utcDe = (s) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
const P0 = utcDe(PISO_DIA);
const diaIdx = (s) => (s ? Math.round((utcDe(s) - P0) / 86400000) : null);
const HOJE = diaIdx(META.agora_br);
if (HOJE !== META.dias) throw new Error('o dia de hoje (' + HOJE + ') nao e o ultimo da janela (' + META.dias + ')');
const eventos = T.eventos.map((e) => {
const d0 = Math.max(0, diaIdx(e.ini));
let d1 = Math.min(HOJE, diaIdx(e.fim));
if (d1 < d0) { marca('evento_fim_antes'); d1 = d0; }
return {
id: num(e.id), nome: e.nome, ini: e.ini, fim: e.fim, d0: d0, d1: d1,
wls: String(e.wls || '').split(',').filter((x) => x !== '').map(Number), comits: []
};
}).sort((a, b) => (a.fim < b.fim ? 1 : a.fim > b.fim ? -1 : b.id - a.id));
const evIdx = {};
eventos.forEach((e, i) => { evIdx[e.id] = i; });
const comitentes = T.comitentes.map((c) => ({ id: num(c.id), nome: String(c.nome || '').trim() || ('loja ' + c.id) }))
.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const comIdx = {};
comitentes.forEach((c, i) => { comIdx[c.id] = i; });
const cartConta = { por_cnpj: 0, nao_distribuidas: 0, sem_cnpj: 0 };
const lojas = T.lojas.map((l) => {
const c = cnpj14(l.cnpj);
let resp = -1;
if (!c) cartConta.sem_cnpj++;
else if (respPorCnpj[c] !== undefined) { resp = respPorCnpj[c]; cartConta.por_cnpj++; }
else cartConta.nao_distribuidas++;
return { id: num(l.id), linha: [String(l.nome || '').trim() || ('loja ' + l.id), num(l.wl), resp] };
});
const lojaIdx = {};
lojas.forEach((l, i) => { lojaIdx[l.id] = i; });
const veics = T.veiculos.map((v) => {
let est = diaIdx(v.estreia);
if (est === null) { marca('veiculo_sem_estreia'); est = -1; }
if (est < 0) est = -1;
let cat = String(v.cat || '');
if (CATS.indexOf(cat) < 0) { marca('veiculo_sem_categoria'); cat = 'N'; }
return { id: num(v.veic), linha: [v.marca || '', v.modelo || '', v.versao || '', num(v.ano), num(v.km), est,
String(v.uuid || '').split('-').join(''), cat] };
});
const veicIdx = {};
veics.forEach((v, i) => { veicIdx[v.id] = i; });
const negs = [];
const negIdx = {};
T.negs.slice().sort((a, b) => num(a.neg) - num(b.neg)).forEach((r) => {
const e = evIdx[num(r.ev)];
const v = veicIdx[num(r.veic)];
if (e === undefined) { marca('neg_sem_evento'); return; }
if (v === undefined) { marca('neg_sem_veiculo'); return; }
let c = comIdx[num(r.comit)];
if (c === undefined) { marca('neg_sem_comitente'); c = -1; }
if (c >= 0 && eventos[e].comits.indexOf(c) < 0) eventos[e].comits.push(c);
negIdx[num(r.neg)] = negs.length;
negs.push([e, v, c, num(r.status), num(r.vmv), num(r.fipe)]);
});
const daLoja = (rotulo, id) => {
const l = lojaIdx[num(id)];
if (l === undefined) marca(rotulo);
return l;
};
const ofertas = [];
T.ofertas.forEach((o) => {
const n = negIdx[num(o.neg)];
if (n === undefined) { marca('oferta_sem_neg'); return; }
const l = daLoja('oferta_sem_loja', o.loja);
if (l === undefined) return;
ofertas.push([n, l, num(o.n), num(o.maior), num(o.dias)]);
});
const acessos = [];
T.acessos.forEach((a) => {
const n = negIdx[num(a.neg)];
if (n === undefined) { marca('acesso_sem_neg'); return; }
const l = daLoja('acesso_sem_loja', a.loja);
if (l === undefined) return;
acessos.push([n, l, num(a.dias)]);
});
const vendas = [];
T.vendas.forEach((s) => {
const n = negIdx[num(s.neg)];
if (n === undefined) { marca('venda_sem_neg'); return; }
let l = -1;
if (num(s.loja) === null) marca('venda_sem_loja_compradora');
else {
l = daLoja('venda_sem_loja', s.loja);
if (l === undefined) return;
}
const d = diaIdx(s.quando);
if (d === null || d < 0 || d > HOJE) marca('venda_fora_da_janela');
vendas.push([n, l, num(s.valor), d === null ? -1 : d]);
});
const logins = [];
T.logins.forEach((g) => {
const l = daLoja('login_sem_loja', g.loja);
if (l === undefined) return;
logins.push([l, num(g.wl), num(g.dias)]);
});
const MESES = META.meses || [];
if (MESES.length !== 12) throw new Error('o Montar Consultas mandou ' + MESES.length + ' meses, esperados 12');
const comMes = T.mes_comitentes.map((c) => ({ id: num(c.id), nome: String(c.nome || '').trim() || ('loja ' + c.id) }))
.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const comMesIdx = {};
comMes.forEach((c, i) => { comMesIdx[c.id] = i; });
const comDoMes = (id) => {
const i = comMesIdx[num(id)];
if (i === undefined) { marca('mes_comitente_fora'); return -1; }
return i;
};
const STATUS_MES = [1, 2, 3, 7, 8, 9, 10, 11, 13, 14, 15, 18];
const mesDe = (s) => MESES.indexOf(String(s || '').slice(0, 7));
const evMes = T.mes_eventos.map((e) => {
let a = mesDe(e.ini);
let b = mesDe(e.fim);
if (a < 0) a = String(e.ini) < MESES[0] ? 0 : MESES.length - 1;
if (b < 0) b = String(e.fim) < MESES[0] ? 0 : MESES.length - 1;
const wm = num(e.wm) || 0;
if (!wm) marca('mes_sem_canal');
const cs = String(e.cs || '').split(',').filter((x) => x !== '').map((x) => comDoMes(x)).filter((x) => x >= 0);
return { id: num(e.id), nome: String(e.nome || '').trim() || ('evento ' + e.id), ini: String(e.ini || ''), fim: String(e.fim || ''),
a: a, b: b, wls: META.wls.filter((w, i) => ((wm >> i) & 1) === 1), cs: cs,
fin: num(e.st) === 0 && String(e.fim || '') < META.agora_br ? 1 : 0 };
}).sort((x, y) => (x.fim < y.fim ? 1 : x.fim > y.fim ? -1 : y.id - x.id));
const evMesIdx = {};
evMes.forEach((e, i) => { evMesIdx[e.id] = i; });
const evDoMes = (id, rotulo) => {
const i = evMesIdx[num(id)];
if (i === undefined) { marca(rotulo); return -1; }
return i;
};
const catDe = (x) => {
const c = String(x || '');
if (CATS.indexOf(c) < 0) { marca('mes_sem_categoria'); return 'N'; }
return c;
};
const POS_VENDA = [2, 3, 7].map((x) => STATUS_MES.indexOf(x));
const blocoEv = (g, p, rot) => {
const st = STATUS_MES.map((x) => num(g[p + 's' + x])).concat([num(g[p + 'sx'])]);
const b = [num(g[p + 'veic']), num(g[p + 'novos']), num(g[p + 'ac']), num(g[p + 'of']), num(g[p + 've']),
num(g[p + 'ac_n']), num(g[p + 'of_n']), num(g[p + 've_n']), st, Math.round(num(g[p + 'valor']) || 0)];
const soma = st.reduce((t, x) => t + x, 0);
const vend = POS_VENDA.reduce((t, i) => t + st[i], 0);
if (soma !== b[0] || vend !== b[4] || b[3] < b[4] || b[3] > b[0] || b[1] > b[0] || b[2] > b[0]) {
throw new Error('mes_ev: no mes ' + MESES[num(g.m)] + ' os status nao fecham (' + rot + ': veiculos ' + b[0] + ', soma dos status ' + soma +
', vendidos ' + b[4] + ' x status de venda ' + vend + ', com oferta ' + b[3] + ', evento ' + g.eid + ', comitente ' + g.c + ')');
}
return b;
};
const mesEv = [];
T.mes_ev.forEach((g) => {
const e = evDoMes(g.eid, 'mes_ev_fora');
if (e < 0) return;
const o = blocoEv(g, 'o_', 'do evento');
const d = blocoEv(g, 'd_', 'do dono');
if (d[0] > o[0]) throw new Error('mes_ev: o evento ' + g.eid + ' e dono de mais veiculos do que tem (' + d[0] + ' x ' + o[0] + ')');
if (d[8][STATUS_MES.length]) conta.mes_status_fora = (conta.mes_status_fora || 0) + d[8][STATUS_MES.length];
mesEv.push([num(g.m), e, comDoMes(g.c), catDe(g.cat), o, d]);
});
const blocoDia = (g, p) => ['veic', 'novos', 'ac', 'of', 've', 'ac_n', 'of_n', 've_n'].map((k) => num(g[p + k]));
const mesDia = [];
T.mes_dia.forEach((g) => {
const e = evDoMes(g.eid, 'mes_ev_fora');
if (e < 0) return;
const o = blocoDia(g, 'o_');
const d = blocoDia(g, 'd_');
[o, d].forEach((b) => {
if (b[1] > b[0] || b[3] > b[0] || b[4] > b[3] || b[2] > b[0] || b[7] > b[6] || b[6] > b[1]) {
throw new Error('mes_dia: contas que nao fecham no mes ' + MESES[num(g.m)] + ', dia ' + (num(g.k) + 1) + ', evento ' + g.eid);
}
});
if (d[0] > o[0]) throw new Error('mes_dia: o evento ' + g.eid + ' e dono de mais veiculos do que tem no dia ' + (num(g.k) + 1));
mesDia.push([num(g.m), num(g.k), e, comDoMes(g.c), catDe(g.cat), o, d]);
});
const lojaMesIdx = {};
let nLojasMes = 0;
let paresLoj = 0;
const liDe = (id) => {
let li = lojaMesIdx[id];
if (li === undefined) { li = nLojasMes++; lojaMesIdx[id] = li; }
return li;
};
const mesLojd = MESES.map(() => []);
T.mes_lojd.forEach((r) => {
const e = evDoMes(r.eid, 'mes_ev_fora');
if (e < 0) return;
let ls = r.ls;
if (typeof ls === 'string') ls = JSON.parse(ls);
const partes = (ls || []).map((x) => {
const q = String(x).split('.');
if (q.length !== 3 && q.length !== 8) throw new Error('mes_lojd: loja com ' + q.length + ' campos (esperados 3 ou 8): ' + x);
q[0] = liDe(Number(q[0])).toString(36);
return q.join('.');
});
paresLoj += partes.length;
mesLojd[num(r.m)].push([e, num(r.c) === null ? -1 : comDoMes(r.c), partes.join(',')]);
});
const cliLojas = [];
const cliVistas = {};
const cliCart = { lojas: 0, cnpj_sem_consultor: 0, so_carteira: 0 };
const consDaLoja = {};
const wlDaLoja = {};
T.cli_carteira.forEach((r) => {
const i = respPorCnpj[cnpj14(r.cc)];
if (i === undefined) { cliCart.cnpj_sem_consultor++; return; }
consDaLoja[num(r.id)] = i;
wlDaLoja[num(r.id)] = num(r.wl);
});
const cliNomes = [];
T.cli_lojas.forEach((r) => {
const q = String(r.t || '').split('.');
if (q.length !== 9) throw new Error('cli_lojas: linha com ' + q.length + ' campos (esperados 9): ' + r.t);
const id = parseInt(q[0], 36);
if (cliVistas[id]) { marca('cli_loja_repetida'); return; }
cliVistas[id] = 1;
const cons = consDaLoja[id] === undefined ? '' : String(consDaLoja[id]);
if (cons) cliCart.lojas++;
cliLojas[liDe(id)] = q.slice(1, 9).join('.') + '.' + cons;
cliNomes[liDe(id)] = String(r.n || '').trim() || ('loja ' + id);
});
Object.keys(consDaLoja).forEach((id) => {
if (cliVistas[id]) return;
cliVistas[id] = 1;
cliCart.lojas++;
cliCart.so_carteira++;
cliLojas[liDe(Number(id))] = [wlDaLoja[id] === null ? '' : wlDaLoja[id], '', '', '', '', '', '', '', consDaLoja[id]].join('.');
});
for (let i = 0; i < nLojasMes; i++) if (cliLojas[i] === undefined) cliLojas[i] = '';
const diasAc = {};
T.mes_dias_acesso.forEach((r) => { diasAc[String(r.mes)] = num(r.dias); });
const mesDiasAcesso = MESES.map((r, m) => {
const ano = Number(r.slice(0, 4));
const mm = Number(r.slice(5, 7));
const total = m === MESES.length - 1 ? Number(META.agora_br.slice(8, 10)) : new Date(Date.UTC(ano, mm, 0)).getUTCDate();
return [diasAc[r] || 0, total];
});
const ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const incompletos = [];
mesDiasAcesso.forEach((x, m) => {
if (x[0] < x[1]) incompletos.push(ABREV[Number(MESES[m].slice(5, 7)) - 1] + '/' + MESES[m].slice(2, 4) + ' (' + x[0] + ' de ' + x[1] + ' dias)');
});
const mesVeics = [];
const mvIdx = {};
T.mes_veics.forEach((v) => {
let cat = String(v.cat || '');
if (CATS.indexOf(cat) < 0) { marca('mes_sem_categoria'); cat = 'N'; }
mvIdx[num(v.veic)] = mesVeics.length;
mesVeics.push([v.marca || '', v.modelo || '', v.versao || '', num(v.ano), num(v.km), diaIdx(v.estreia), String(v.uuid || '').split('-').join(''), cat]);
});
const mesLojas = [];
const mlIdx = {};
T.mes_lojas.forEach((l) => { mlIdx[num(l.id)] = mesLojas.length; mesLojas.push(String(l.nome || '').trim() || ('loja ' + l.id)); });
Object.keys(lojaMesIdx).forEach((id) => {
const li = lojaMesIdx[id];
if (cliNomes[li] !== undefined) return;
cliNomes[li] = mlIdx[id] !== undefined ? mesLojas[mlIdx[id]] : 'loja ' + id;
});
const b36 = (x) => (x === '' || x === undefined ? null : parseInt(x, 36));
const mesPares = evMes.map(() => []);
const paresDoVeic = {};
T.mes_pares.forEach((r) => {
const e = evDoMes(r.eid, 'mes_ev_fora');
if (e < 0) return;
let ls = r.ls;
if (typeof ls === 'string') ls = JSON.parse(ls);
(ls || []).forEach((x) => {
const q = String(x).split('.').map(b36);
const v = mvIdx[q[0]];
if (v === undefined) { marca('mes_par_sem_veiculo'); return; }
const vend = [2, 3, 7].indexOf(q[3]) >= 0;
let comp = null;
if (vend && q[10] !== null) {
comp = mlIdx[q[10]];
if (comp === undefined) { marca('venda_sem_loja'); comp = -1; }
} else if (vend) comp = -1;
const p = [v, q[2] === null ? -1 : comDoMes(q[2]), q[3], q[4], q[5], q[6], q[7], q[8], q[9], comp, vend ? q[11] : null, 0];
mesPares[e].push(p);
(paresDoVeic[v] = paresDoVeic[v] || []).push([e, q[1], p]);
});
});
Object.keys(paresDoVeic).forEach((v) => {
const ps = paresDoVeic[v];
for (let m = 0; m < MESES.length; m++) {
let u = null;
ps.forEach((x) => {
const ev = evMes[x[0]];
if (ev.a > m || ev.b < m) return;
if (!u || ev.fim > evMes[u[0]].fim || (ev.fim === evMes[u[0]].fim && x[1] > u[1])) u = x;
});
if (u) u[2][11] |= 1 << m;
}
});
const somaEv = {};
mesEv.forEach((r) => {
const k = r[0] + '|' + r[1];
const s = somaEv[k] || (somaEv[k] = [0, 0]);
s[0] += r[4][0]; s[1] += r[5][0];
});
evMes.forEach((ev, e) => {
for (let m = ev.a; m <= ev.b; m++) {
const s = somaEv[m + '|' + e] || [0, 0];
const d = mesPares[e].filter((p) => (p[11] >> m) & 1).length;
if (s[0] !== mesPares[e].length || s[1] !== d) marca('mes_par_difere');
}
});
const mesPv = mesPares.map((ps) => ps.map((p) => p.map((x) => (x === null ? '' : x.toString(36))).join('.')).join(','));
const TEXTO_AVISO = PTXT.TEXTO_AVISO;
Object.keys(conta).forEach((k) => avisos.push(conta[k] + ' ' + (TEXTO_AVISO[k] || k)));
if (incompletos.length) {
avisos.push('mensal: o registro de acessos (access_logs) não cobre o mês inteiro em ' + incompletos.join(', ') +
' — com acesso e lojistas que acessaram saem subcontados nesses meses');
}
avisoMeta.forEach((a) => avisos.push(a));
if (semCarteira) avisos.push(semCarteira);
else if (CART.gerado_em) {
const g = String(CART.gerado_em);
const idade = HOJE - diaIdx(g);
if (idade > CARTEIRA_VELHA_DIAS) {
avisos.push('carteira comercial de ' + g.slice(8, 10) + '/' + g.slice(5, 7) + '/' + g.slice(0, 4) + ', com ' + idade +
' dias: o responsável de cada loja pode estar desatualizado');
}
}
const DADOS = {
agora: META.agora_br, piso_dia: PISO_DIA, hoje: HOJE,
canais: T.canais.map((c) => [num(c.id), c.nome]).sort((a, b) => a[0] - b[0]),
eventos: eventos.map((e) => ({ nome: e.nome, ini: e.ini, fim: e.fim, d0: e.d0, d1: e.d1, wls: e.wls, comits: e.comits })),
comitentes: comitentes.map((c) => c.nome),
consultores: CART.consultores,
carteira_em: String(CART.gerado_em || '').slice(0, 10),
veics: veics.map((v) => v.linha),
negs: negs, ofertas: ofertas, acessos: acessos, vendas: vendas, logins: logins,
lojas: lojas.map((l) => l.linha),
status_nome: STATUS_NOME, vitrine_c6: WL_VITRINE_C6,
mes: { meses: MESES, ult: META.meses_ult, wls: META.wls, comitentes: comMes.map((c) => c.nome), status: STATUS_MES,
eventos: evMes.map((e) => [e.nome, e.ini, e.fim, e.a, e.b, e.wls, e.cs, e.fin]),
ev: mesEv, dia: mesDia, lojd: mesLojd, n_lojas: nLojasMes,
pv: mesPv, veics: mesVeics, lojas: mesLojas,
dias_max_evento: META.dias_max_evento, dias_acesso: mesDiasAcesso,
cli: { lojas: cliLojas, nomes: cliNomes, base: META.mes_base, dia0: META.dia0_cli } },
metas: { dia: metasPorMes(comIdx), mes: metasPorMes(comMesIdx), abas: ABA_DO_MES }
};
function calcula(D, F) {
F = F || {};
const ST_VENDA = [2, 3, 7];
const ST_ANALISE = [9, 13];
const ST_REMOVIDO = [8, 10];
const vazio = (x) => x === undefined || x === null || x === '';
let de = vazio(F.de) ? 0 : Number(F.de);
let ate = vazio(F.ate) ? D.hoje : Number(F.ate);
if (de > ate) { const t = de; de = ate; ate = t; }
const faixa = (a, b) => { let m = 0; for (let d = a; d <= b; d++) m |= (1 << d); return m; };
const bit = (m, d) => ((m >>> d) & 1) === 1;
const per = faixa(de, ate);
const wl = vazio(F.wl) ? 0 : Number(F.wl);
const comit = vazio(F.comit) ? -1 : Number(F.comit);
const ev = vazio(F.ev) ? -1 : Number(F.ev);
const resp = vazio(F.resp) ? '' : String(F.resp);
const cat = vazio(F.cat) ? '' : String(F.cat);
if (!D._ix) {
const ix = { of: [], ac: [], ven: [] };
ix.evCats = D.eventos.map(() => ({}));
D.negs.forEach((n) => { ix.evCats[n[0]][D.veics[n[1]][7]] = 1; });
D.negs.forEach(() => { ix.of.push([]); ix.ac.push([]); ix.ven.push(null); });
D.ofertas.forEach((o) => ix.of[o[0]].push(o));
D.acessos.forEach((a) => ix.ac[a[0]].push(a));
D.vendas.forEach((s) => { ix.ven[s[0]] = s; });
ix.evMask = D.eventos.map((e) => faixa(e.d0, e.d1));
D._ix = ix;
}
const X = D._ix;
const catOk = (n) => cat === '' || D.veics[n[1]][7] === cat;
const evCatOk = (i) => cat === '' || X.evCats[i][cat] === 1;
const evOk = D.eventos.map((e, i) => (!wl || e.wls.indexOf(wl) >= 0) && (ev < 0 || i === ev) &&
(comit < 0 || e.comits.indexOf(comit) >= 0) && evCatOk(i));
const lojaOk = D.lojas.map((l) => resp === '' || (resp === 'nd' ? l[2] < 0 : l[2] === Number(resp)));
const nOk = (n) => evOk[n[0]] && (comit < 0 || n[2] === comit) && catOk(n) && !(F.sem_rem && (n[3] === 8 || n[3] === 10));
const NV = D.veics.length;
const NL = D.lojas.length;
const zeros = (k) => { const a = []; for (let i = 0; i < k; i++) a.push(0); return a; };
const vAt = zeros(NV);
const vNegs = [];
const lLog = zeros(NL);
const lAc = zeros(NL);
const lOf = zeros(NL);
const lCo = zeros(NL);
D.negs.forEach((n, i) => {
if (!nOk(n)) return;
const m = X.evMask[n[0]] & per;
const v = n[1];
if (m) {
vAt[v] |= m;
if (!vNegs[v]) vNegs[v] = [];
vNegs[v].push(i);
}
X.ac[i].forEach((a) => { if (lojaOk[a[1]]) lAc[a[1]] |= a[2] & per; });
X.of[i].forEach((o) => { if (lojaOk[o[1]]) lOf[o[1]] |= o[4] & per; });
const s = X.ven[i];
if (s && s[3] >= 0 && s[1] >= 0 && lojaOk[s[1]]) lCo[s[1]] |= (1 << s[3]) & per;
});
D.logins.forEach((g) => { if (lojaOk[g[0]] && (!wl || g[1] === wl)) lLog[g[0]] |= g[2] & per; });
const ultimaNoDia = (lista, d) => {
let u = -1;
lista.forEach((i) => {
const e = D.negs[i][0];
if (!bit(X.evMask[e], d)) return;
if (u < 0) { u = i; return; }
const a = D.eventos[e].fim;
const b = D.eventos[D.negs[u][0]].fim;
if (a > b || (a === b && i > u)) u = i;
});
return u;
};
const acumulado = (i, d) => {
const m = faixa(0, d);
const s = X.ven[i];
const ve = !!s && s[3] <= d && (s[1] < 0 ? resp === '' : lojaOk[s[1]]);
return {
ac: X.ac[i].some((a) => lojaOk[a[1]] && (a[2] & m) !== 0),
of: ve || X.of[i].some((o) => lojaOk[o[1]] && (!o[4] || (o[4] & m) !== 0)),
ve: ve
};
};
const metaDia = D.metas ? D.metas.dia : [];
const P0M = Date.UTC(Number(D.piso_dia.slice(0, 4)), Number(D.piso_dia.slice(5, 7)) - 1, Number(D.piso_dia.slice(8, 10)));
const mesDoDia = {};
const metaNoDia = (d) => {
if (mesDoDia[d] === undefined) mesDoDia[d] = D.mes.meses.indexOf(new Date(P0M + d * 86400000).toISOString().slice(0, 7));
return metaDia[mesDoDia[d]] || {};
};
const metaVeic = (mp, wls, c, ct) => {
let n = 0;
let o = 0;
let v = 0;
wls.forEach((w) => { const x = mp[w + '|' + c + '|' + ct]; if (x) { n++; o += x[0]; v += x[1]; } });
return n ? [o / n, v / n] : (mp['0|' + c + '|' + ct] || null);
};
const somaMeta = (g, i, v, nv, d) => {
const mm = metaVeic(metaNoDia(d), D.eventos[D.negs[i][0]].wls, D.negs[i][2], D.veics[v][7]);
if (!mm) return;
g.mt++; g.mo += mm[0]; g.mv += mm[1];
if (nv) { g.mt_n++; g.mo_n += mm[0]; g.mv_n += mm[1]; }
};
const zeraMeta = (g) => Object.assign(g, { mt: 0, mo: 0, mv: 0, mt_n: 0, mo_n: 0, mv_n: 0 });
const dias = [];
for (let d = de; d <= ate; d++) {
dias.push(zeraMeta({ d: d, ativos: 0, novos: 0, acesso: 0, oferta: 0, venda: 0, acesso_n: 0, oferta_n: 0, venda_n: 0 }));
}
let noPeriodo = 0;
for (let v = 0; v < NV; v++) {
if (!vAt[v]) continue;
noPeriodo++;
const est = D.veics[v][5];
for (let d = de; d <= ate; d++) {
if (!bit(vAt[v], d)) continue;
const g = dias[d - de];
const nv = est === d;
const i = ultimaNoDia(vNegs[v], d);
const p = acumulado(i, d);
somaMeta(g, i, v, nv, d);
g.ativos++;
if (nv) g.novos++;
if (p.ac) { g.acesso++; if (nv) g.acesso_n++; }
if (p.of) { g.oferta++; if (nv) g.oferta_n++; }
if (p.ve) { g.venda++; if (nv) g.venda_n++; }
}
}
const lojistas = dias.map((g) => ({ d: g.d, logaram: 0, acessaram: 0, ofertaram: 0, compraram: 0 }));
const totLoj = { logaram: 0, acessaram: 0, ofertaram: 0, compraram: 0 };
[['logaram', lLog], ['acessaram', lAc], ['ofertaram', lOf], ['compraram', lCo]].forEach((p) => {
p[1].forEach((m) => {
if (!m) return;
totLoj[p[0]]++;
for (let d = de; d <= ate; d++) if (bit(m, d)) lojistas[d - de][p[0]]++;
});
});
const ref = ate;
const ativoNoRef = (e) => e.d0 <= ref && ref <= e.d1;
const cartoes = (evAtivo, passa) => {
let nEv = 0;
D.eventos.forEach((e, i) => { if (evAtivo(e, i)) nEv++; });
const melhor = {};
D.negs.forEach((n, i) => {
if (!evAtivo(D.eventos[n[0]], n[0]) || !passa(n)) return;
const j = melhor[n[1]];
if (j === undefined) { melhor[n[1]] = i; return; }
const a = D.eventos[n[0]].fim;
const b = D.eventos[D.negs[j][0]].fim;
if (a > b || (a === b && i > j)) melhor[n[1]] = i;
});
const ateRef = faixa(0, ref);
const c = {
ref: ref, eventos: nEv, veiculos: 0, comitentes: 0, sem_oferta: 0,
com_oferta: 0, co_abertos: 0, co_analise: 0, co_encerrados: 0,
vmv: 0, vm_abertos: 0, vm_analise: 0, vm_encerrados: 0,
vendidos: 0, aguardando: 0, vendido: 0, valor: 0,
removidos: 0, rem_cancelado: 0, rem_suspenso: 0
};
const comRef = {};
Object.keys(melhor).forEach((v) => {
const i = melhor[v];
const n = D.negs[i];
const st = n[3];
c.veiculos++;
if (n[2] >= 0) comRef[n[2]] = 1;
const vendeu = ST_VENDA.indexOf(st) >= 0 && (!X.ven[i] || X.ven[i][3] <= ref);
if (vendeu) {
c.vendidos++;
if (st === 7) c.vendido++; else c.aguardando++;
if (X.ven[i]) c.valor += X.ven[i][2];
}
if (ST_REMOVIDO.indexOf(st) >= 0) {
c.removidos++;
if (st === 10) c.rem_cancelado++; else c.rem_suspenso++;
}
let maior = null;
X.of[i].forEach((o) => {
if (o[4] && !(o[4] & ateRef)) return;
if (maior === null || o[3] > maior) maior = o[3];
});
const fase = st === 1 ? 'abertos' : ST_ANALISE.indexOf(st) >= 0 ? 'analise' : 'encerrados';
if (maior === null && !vendeu) { c.sem_oferta++; return; }
c.com_oferta++;
c['co_' + fase]++;
if (vendeu || (n[4] !== null && maior >= n[4])) {
c.vmv++;
c['vm_' + fase]++;
}
});
c.comitentes = Object.keys(comRef).length;
return c;
};
const k = cartoes((e, i) => evOk[i] && ativoNoRef(e), nOk);
const evOkSemCom = D.eventos.map((e, i) => (!wl || e.wls.indexOf(wl) >= 0) && (ev < 0 || i === ev) && evCatOk(i));
const comHoje = {};
D.eventos.forEach((e, i) => { if (evOkSemCom[i] && ativoNoRef(e)) e.comits.forEach((c) => { comHoje[c] = 1; }); });
const porComit = Object.keys(comHoje).map(Number).map((c) => Object.assign({ comit: c },
cartoes((e, i) => evOkSemCom[i] && ativoNoRef(e) && e.comits.indexOf(c) >= 0, (n) => n[2] === c && catOk(n))))
.filter((c) => c.veiculos > 0)
.sort((a, b) => b.veiculos - a.veiculos || a.comit - b.comit);
const evListaOk = D.eventos.map((e, i) => ativoNoRef(e) && (!wl || e.wls.indexOf(wl) >= 0) &&
(comit < 0 || e.comits.indexOf(comit) >= 0) && evCatOk(i));
const doComit = (n) => (comit < 0 || n[2] === comit) && catOk(n);
const porEvento = [];
evListaOk.forEach((ok, i) => {
if (!ok) return;
porEvento.push(Object.assign({ ev: i }, cartoes((e, j) => j === i, doComit)));
});
porEvento.sort((a, b) => b.veiculos - a.veiculos || (D.eventos[a.ev].fim < D.eventos[b.ev].fim ? -1 : 1));
const vazioDia = () => zeraMeta({ ativos: 0, novos: 0, acesso: 0, oferta: 0, venda: 0, acesso_n: 0, oferta_n: 0, venda_n: 0 });
const indicadorDia = (grupoDe, d) => {
const out = {};
if (d < 0) return out;
const pv = {};
D.negs.forEach((n, i) => {
if (!bit(X.evMask[n[0]], d)) return;
const g = grupoDe(n);
if (g === null) return;
const kk = g + '|' + n[1];
if (!pv[kk]) { pv[kk] = { g: g, v: n[1], l: [i] }; return; }
pv[kk].l.push(i);
});
Object.keys(pv).forEach((kk) => {
const i = ultimaNoDia(pv[kk].l, d);
const p = Object.assign(pv[kk], acumulado(i, d));
const g = out[p.g] || (out[p.g] = vazioDia());
const nv = D.veics[p.v][5] === d;
somaMeta(g, i, p.v, nv, d);
g.ativos++;
if (nv) g.novos++;
if (p.ac) { g.acesso++; if (nv) g.acesso_n++; }
if (p.of) { g.oferta++; if (nv) g.oferta_n++; }
if (p.ve) { g.venda++; if (nv) g.venda_n++; }
});
return out;
};
const grupoComit = (n) => (n[2] >= 0 && comHoje[n[2]] && evOkSemCom[n[0]] && catOk(n) ? n[2] : null);
const grupoEvento = (n) => (evListaOk[n[0]] && doComit(n) ? n[0] : null);
const SEMANA = 7;
const semana = [];
for (let j = SEMANA - 1; j >= 0; j--) semana.push({ d: ref - j, g: indicadorDia(grupoComit, ref - j) });
porComit.forEach((c) => {
c.hist = semana.map((s) => (s.d < 0 ? null : Object.assign({ d: s.d }, s.g[c.comit] || vazioDia())));
c.dia = c.hist[SEMANA - 1];
c.dia_ant = c.hist[SEMANA - 2];
});
const evHoje = indicadorDia(grupoEvento, ref);
const evAnt = indicadorDia(grupoEvento, ref - 1);
porEvento.forEach((c) => {
c.dia = evHoje[c.ev] || vazioDia();
c.dia_ant = ref > 0 ? (evAnt[c.ev] || vazioDia()) : null;
});
const veiculos = [];
for (let v = 0; v < NV; v++) {
const ns = vNegs[v];
if (!ns) continue;
let ult = ns[0];
ns.forEach((i) => {
const a = D.eventos[D.negs[i][0]].fim;
const b = D.eventos[D.negs[ult][0]].fim;
if (a > b || (a === b && i > ult)) ult = i;
});
const quemAc = {};
const quemOf = {};
let lances = 0;
let maior = null;
const evs = {};
ns.forEach((i) => {
evs[D.negs[i][0]] = 1;
X.ac[i].forEach((a) => { if (lojaOk[a[1]] && (a[2] & per)) quemAc[a[1]] = 1; });
X.of[i].forEach((o) => {
if (!lojaOk[o[1]]) return;
quemOf[o[1]] = 1;
lances += o[2];
if (maior === null || o[3] > maior) maior = o[3];
});
});
const n = D.negs[ult];
const vmv = n[4];
const fipe = n[5];
const s = X.ven[ult];
let farol = 'sem';
if (maior !== null) farol = vmv !== null && maior >= vmv ? 'atingiu' : 'abaixo';
const vv = D.veics[v];
veiculos.push({
v: v, nome: [vv[0], vv[1], vv[2]].filter((x) => x).join(' ') || '(sem modelo)',
ev: n[0], n_ev: Object.keys(evs).length, comit: n[2], status: n[3],
acessos: Object.keys(quemAc).length, lances: lances, ofertantes: Object.keys(quemOf).length,
maior: maior, vmv: vmv, fipe: fipe,
pvmv: maior !== null && vmv ? maior / vmv : null,
pfipe: maior !== null && fipe ? maior / fipe : null,
vendido: ST_VENDA.indexOf(n[3]) >= 0,
comprador: s && ST_VENDA.indexOf(n[3]) >= 0 ? s[1] : null,
venda: s && ST_VENDA.indexOf(n[3]) >= 0 ? s[2] : null,
estreia: vv[5], farol: farol
});
}
return { de: de, ate: ate, kpi: k, por_comit: porComit, por_evento: porEvento, dias: dias, lojistas: lojistas, tot_lojistas: totLoj,
veiculos_periodo: noPeriodo, veiculos: veiculos };
}
function calculaMes(D, F) {
F = F || {};
const M = D.mes;
const N = M.meses.length;
const vazio = (x) => x === undefined || x === null || x === '';
const ref = vazio(F.mes) ? N - 1 : Number(F.mes);
const comit = vazio(F.comit) ? -1 : Number(F.comit);
const cat = vazio(F.cat) ? '' : String(F.cat);
const ev = vazio(F.ev) ? -1 : Number(F.ev);
const GRUPO_ST = { st_ativo: [1], an_comprador: [9], an_vendedor: [13], aguardando: [2, 3], vendido: [7],
sem_ofertas: [11], rejeitados: [14, 15], venda_cancelada: [18], suspensos: [8], cancelados: [10] };
const CAMPOS_ST = Object.keys(GRUPO_ST).concat(['outros', 'analise', 'vendidos', 'nao_vendidos', 'removidos']);
const POS_ST = {};
Object.keys(GRUPO_ST).forEach((k) => { POS_ST[k] = GRUPO_ST[k].map((x) => M.status.indexOf(x)); });
const zero = (m) => {
const o = { m: m, rot: M.meses[m], veiculos: 0, ativos: 0, novos: 0, acesso: 0, oferta: 0, venda: 0,
acesso_n: 0, oferta_n: 0, venda_n: 0, com_oferta: 0, valor: 0,
eventos: 0, comitentes: 0, mt: 0, mo: 0, mv: 0, mt_n: 0, mo_n: 0, mv_n: 0 };
CAMPOS_ST.forEach((k) => { o[k] = 0; });
return o;
};
const metaMes = D.metas ? D.metas.mes : [];
const metaVeic = (mp, wls, c, ct) => {
if (!mp) return null;
let n = 0;
let o = 0;
let v = 0;
wls.forEach((w) => { const x = mp[w + '|' + c + '|' + ct]; if (x) { n++; o += x[0]; v += x[1]; } });
return n ? [o / n, v / n] : (mp['0|' + c + '|' + ct] || null);
};
const E = M.eventos;
if (!M._ix) {
const ix = { cats: E.map(() => ({})), loj: [] };
M.ev.forEach((r) => { ix.cats[r[1]][r[3]] = 1; });
ix.loj = M.lojd.map((lst) => lst.map((x) => {
const out = [];
String(x[2]).split(',').forEach((t) => {
if (!t) return;
const q = t.split('.');
out.push(parseInt(q[0], 36), parseInt(q[1] || '0', 36), parseInt(q[3] || '0', 36), parseInt(q[4] || '0', 36));
});
return [x[0], out];
}));
M._ix = ix;
}
const X = M._ix;
const serie = () => M.meses.map((r, m) => zero(m));
const soma = (o, b, mm) => {
o.veiculos += b[0]; o.ativos += b[0]; o.novos += b[1];
o.acesso += b[2]; o.oferta += b[3]; o.venda += b[4];
o.acesso_n += b[5]; o.oferta_n += b[6]; o.venda_n += b[7];
o.com_oferta += b[3];
const st = b[8];
Object.keys(POS_ST).forEach((k) => { POS_ST[k].forEach((q) => { o[k] += st[q]; }); });
o.outros += st[M.status.length];
o.analise = o.an_comprador + o.an_vendedor;
o.vendidos = o.aguardando + o.vendido;
o.nao_vendidos = o.sem_ofertas + o.rejeitados + o.venda_cancelada + o.outros;
o.removidos = o.suspensos + o.cancelados;
o.valor += b[9];
if (mm) {
o.mt += b[0]; o.mo += b[0] * mm[0]; o.mv += b[0] * mm[1];
o.mt_n += b[1]; o.mo_n += b[1] * mm[0]; o.mv_n += b[1] * mm[1];
}
};
const evBase = E.map((e) => evPassaF(e, F));
const evPassa = E.map((e, i) => evBase[i] && (ev < 0 || i === ev));
const evCatOk = (i) => cat === '' || X.cats[i][cat] === 1;
const evComOk = (i) => comit < 0 || E[i][6].indexOf(comit) >= 0;
const BL = ev >= 0 ? 4 : 5;
const aj = {};
M.ev.forEach((r) => {
if (r[0] !== ref) return;
const b = r[5];
if (!b[0]) return;
const k = E[r[1]][5].join(',') + '|' + r[2] + '|' + r[3];
const g = aj[k] || (aj[k] = { n: 0, at: 0, of: 0, ve: 0, mm: metaVeic(metaMes[ref], E[r[1]][5], r[2], r[3]) });
g.n += b[0];
if (E[r[1]][7]) { g.of += b[3]; g.ve += b[4]; } else g.at += b[0];
});
const lim01 = (x) => ({ x: Math.max(0, Math.min(1, x)), cru: x });
Object.keys(aj).forEach((k) => {
const g = aj[k];
const f = (q, real) => (g.mm && g.at ? lim01((g.mm[q] * g.n - real) / g.at) : null);
g.aj_of = f(0, g.of);
g.aj_ve = f(1, g.ve);
});
const grupoDe = (r) => aj[E[r[1]][5].join(',') + '|' + r[2] + '|' + r[3]];
const somaEv = (a, g, n) => { if (g && g.aj_of) { a[0] += g.aj_of.x * n; a[1] += g.aj_ve.x * n; a[2] += n; } };
const metaEv = (a) => ({ oferta: a[2] ? a[0] / a[2] : null, venda: a[2] ? a[1] / a[2] : null });
const evTot = [0, 0, 0];
const evC = {};
const meses = serie();
const porC = {};
const comNoMes = meses.map(() => ({}));
M.ev.forEach((r) => {
if (!evPassa[r[1]] || (cat && r[3] !== cat)) return;
const b = r[BL];
if (!b[0]) return;
const m = r[0];
const c = r[2];
const mm = metaVeic(metaMes[m], E[r[1]][5], c, r[3]);
const g = m === ref && !E[r[1]][7] ? grupoDe(r) : null;
if (c >= 0) {
soma((porC[c] || (porC[c] = serie()))[m], b, mm);
somaEv(evC[c] || (evC[c] = [0, 0, 0]), g, b[0]);
}
if (comit >= 0 && c !== comit) return;
soma(meses[m], b, mm);
somaEv(evTot, g, b[0]);
if (c >= 0) comNoMes[m][c] = 1;
});
meses.forEach((o, m) => { o.comitentes = Object.keys(comNoMes[m]).length; });
E.forEach((e, i) => {
if (!evPassa[i] || !evCatOk(i)) return;
for (let m = e[3]; m <= e[4]; m++) {
if (evComOk(i)) meses[m].eventos++;
e[6].forEach((c) => { if (porC[c]) porC[c][m].eventos++; });
}
});
const NL = M.n_lojas || 0;
const mAc = new Int32Array(NL);
const mOf = new Int32Array(NL);
const mCo = new Int32Array(NL);
const nDias = Number(String(M.ult[ref] || '').slice(8, 10)) || 0;
const lojistasDias = [];
for (let k = 0; k < nDias; k++) lojistasDias.push({ k: k, acessaram: 0, ofertaram: 0, compraram: 0 });
meses.forEach((o, m) => {
const tocadas = [];
X.loj[m].forEach((x) => {
const i = x[0];
if (!evPassa[i] || !evComOk(i)) return;
const a = x[1];
for (let j = 0; j < a.length; j += 4) {
const l = a[j];
if (!mAc[l] && !mOf[l] && !mCo[l]) tocadas.push(l);
mAc[l] |= a[j + 1]; mOf[l] |= a[j + 2]; mCo[l] |= a[j + 3];
}
});
const t = { acessaram: 0, ofertaram: 0, compraram: 0 };
tocadas.forEach((l) => {
if (mAc[l]) t.acessaram++;
if (mOf[l]) t.ofertaram++;
if (mCo[l]) t.compraram++;
if (m === ref) {
for (let k = 0; k < nDias; k++) {
if ((mAc[l] >>> k) & 1) lojistasDias[k].acessaram++;
if ((mOf[l] >>> k) & 1) lojistasDias[k].ofertaram++;
if ((mCo[l] >>> k) & 1) lojistasDias[k].compraram++;
}
}
mAc[l] = 0; mOf[l] = 0; mCo[l] = 0;
});
o.lojistas = t;
});
const HIST = 12;
const porComit = Object.keys(porC).map(Number).filter((c) => porC[c][ref].veiculos > 0).map((c) => {
const hist = [];
for (let j = HIST - 1; j >= 0; j--) hist.push(ref - j >= 0 ? porC[c][ref - j] : null);
return Object.assign({ comit: c }, porC[c][ref], { meta_ev: metaEv(evC[c] || [0, 0, 0]), hist: hist, dia: porC[c][ref], dia_ant: ref > 0 ? porC[c][ref - 1] : null });
}).sort((a, b) => b.veiculos - a.veiculos || a.comit - b.comit);
const dias = [];
for (let k = 0; k < nDias; k++) {
dias.push({ k: k, ativos: 0, novos: 0, acesso: 0, oferta: 0, venda: 0, acesso_n: 0, oferta_n: 0, venda_n: 0,
mt: 0, mo: 0, mv: 0, mt_n: 0, mo_n: 0, mv_n: 0 });
}
const BLD = ev >= 0 ? 5 : 6;
M.dia.forEach((r) => {
if (r[0] !== ref || !evPassa[r[2]] || (cat && r[4] !== cat) || (comit >= 0 && r[3] !== comit)) return;
const b = r[BLD];
const g = dias[r[1]];
if (!b[0] || !g) return;
g.ativos += b[0]; g.novos += b[1]; g.acesso += b[2]; g.oferta += b[3]; g.venda += b[4];
g.acesso_n += b[5]; g.oferta_n += b[6]; g.venda_n += b[7];
const mm = metaVeic(metaMes[ref], E[r[2]][5], r[3], r[4]);
if (mm) {
g.mt += b[0]; g.mo += b[0] * mm[0]; g.mv += b[0] * mm[1];
g.mt_n += b[1]; g.mo_n += b[1] * mm[0]; g.mv_n += b[1] * mm[1];
}
});
const eventos = [];
const evLista = [0, 0, 0];
const fora = [0, 0];
E.forEach((e, i) => {
if (e[3] > ref || e[4] < ref || !evBase[i] || !evComOk(i) || !evCatOk(i)) return;
eventos.push(Object.assign(zero(ref), { ev: i, fin: e[7], me: [0, 0, 0], lim_of: 0, lim_ve: 0 }));
});
const linhaEv = {};
eventos.forEach((o, j) => { linhaEv[o.ev] = j; });
M.ev.forEach((r) => {
const j = linhaEv[r[1]];
if (r[0] !== ref || j === undefined || (cat && r[3] !== cat) || (comit >= 0 && r[2] !== comit)) return;
const o = eventos[j];
const b = r[4];
if (!b[0]) return;
soma(o, b, metaVeic(metaMes[ref], E[r[1]][5], r[2], r[3]));
const g = o.fin ? null : grupoDe(r);
somaEv(o.me, g, b[0]);
somaEv(evLista, g, b[0]);
if (g && g.aj_of) {
if (g.aj_of.cru > 1) { o.lim_of += b[0]; fora[0] += b[0]; }
if (g.aj_ve.cru > 1) { o.lim_ve += b[0]; fora[1] += b[0]; }
}
});
eventos.forEach((o) => { o.meta_ev = metaEv(o.me); });
eventos.sort((a, b) => a.fin - b.fin || b.veiculos - a.veiculos || (E[a.ev][2] < E[b.ev][2] ? 1 : -1));
return { ref: ref, meses: meses, kpi: meses[ref], ant: ref > 0 ? meses[ref - 1] : null, por_comit: porComit,
dias: dias, lojistas_dias: lojistasDias, eventos: eventos, meta_ev: metaEv(evTot),
meta_ev_lista: Object.assign(metaEv(evLista), { veic: evLista[2], fora: { oferta: fora[0], venda: fora[1] } }) };
}
function evPassaF(e, F) {
const v = (k) => (F[k] === undefined || F[k] === null ? '' : String(F[k]));
if (v('wl') && e[5].indexOf(Number(v('wl'))) < 0) return false;
if ((v('sit') === 'at' && e[7]) || (v('sit') === 'fin' && !e[7])) return false;
const di = e[1].slice(0, 10);
const df = e[2].slice(0, 10);
const d = (k) => v(k).slice(0, 10);
return !((d('ini_de') && di < d('ini_de')) || (d('ini_ate') && di > d('ini_ate')) || (d('fim_de') && df < d('fim_de')) || (d('fim_ate') && df > d('fim_ate')));
}
const GLOSSARIO_TXT = PTXT.GLOSSARIO_TXT;
const nomesCanais = DADOS.canais.map((c) => c[1] + ' (' + c[0] + ')').join(', ');
const SO_DIARIO = ['Responsável', 'Data', 'Eventos ativos', 'Status nos cartões', 'Lista de eventos', 'Com oferta', 'VMV atingido',
'Veículos ativos por dia', '% com acesso, com oferta, vendidos', 'Lojistas por dia'];
DADOS.glossario = GLOSSARIO_TXT.filter((par) => SO_DIARIO.indexOf(par[0]) < 0).map((par) => par.map((t) => t.split('{canais}').join(nomesCanais)
.split('{dias_max}').join(String(META.dias_max_evento)).split('{dias}').join(String(META.dias))));
const CSS_PAINEL = PECAS.CSS_PAINEL;
const ICONE = PECAS.ICONE;
const CORPO = PTXT.CORPO;
const dadosJs = JSON.stringify(DADOS).split('<').join(String.fromCharCode(92) + 'u003c');
const logoJs = JSON.stringify(LOGO);
const html = '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><meta charset="utf-8">' +
'<meta name="viewport" content="width=device-width, initial-scale=1">' +
'<title>Painel de Eventos — Cars2You</title><style>' + CSS_TEMA + CSS_PAINEL + '</style></head><body>' +
CORPO +
'</main><script>' +
calcula.toString() + calculaMes.toString() + evPassaF.toString() + PECAS.VEIC + PTXT.CLI + $('Peças da Página').first().json.APP + $('Peças da Página 2').first().json.APP +
'APP(' + dadosJs + ',' + logoJs + ');' +
'</script></body></html>';
const todos = calcula(DADOS, {});
const resumo = {
eventos: eventos.length, negociacoes: negs.length, veiculos: veics.length,
ofertas: ofertas.length, acessos: acessos.length, vendas: vendas.length, logins: logins.length,
lojas: lojas.length, comitentes: comitentes.length,
carteira: { consultores: CART.consultores.length, cnpj: Object.keys(respPorCnpj).length, gerado_em: CART.gerado_em,
sem_carteira: semCarteira, lojas: cartConta, cli: cliCart },
kpi: todos.kpi,
veiculos_periodo: todos.veiculos_periodo,
hoje: todos.dias[todos.dias.length - 1],
lojistas_hoje: todos.lojistas[todos.lojistas.length - 1],
tot_lojistas: todos.tot_lojistas,
meses: calculaMes(DADOS, {}).meses.map((g) => ({ mes: g.rot, eventos: g.eventos, veiculos: g.veiculos, novos: g.novos,
acesso: g.acesso, oferta: g.oferta, venda: g.venda, com_oferta: g.com_oferta, ativos: g.st_ativo, analise: g.analise,
vendidos: g.vendidos, nao_vendidos: g.nao_vendidos, removidos: g.removidos, outros: g.outros, valor: g.valor,
comitentes: g.comitentes, lojistas: g.lojistas })),
avisos: avisos,
bytes_html: html.length
};
if (CSS_TEMA.length < 5000) throw new Error('CSS do tema nao injetado (rode _aplica-modelo.js)');
if (!LOGO.claro || !LOGO.escuro || !LOGO.claro.extensa || !LOGO.escuro.curta) throw new Error('logos nao injetadas (rode _aplica-modelo.js)');
return [{ json: { html: html, resumo: resumo } }];
` }
  }
});

const arquivo = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Virar Arquivo',
    position: [2464, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const FUSO_MIN = -180;
const PASTA = 'Painel de Eventos Cars2You';
const PREFIXO = 'painel-eventos-cars2you';
const MIN_BYTES = 500 * 1024;
const fonte = $input.first().json;
const html = fonte.html;
if (typeof html !== 'string') {
throw new Error('Virar Arquivo: o Montar Painel nao entregou "html" como texto (veio ' + typeof html + ').');
}
const BOM = String.fromCharCode(0xFEFF);
const comBom = html.indexOf(BOM) === 0 ? html : BOM + html;
const bytesHtml = Buffer.byteLength(html, 'utf8');
const bytesFonte = Buffer.byteLength(comBom, 'utf8');
if (bytesHtml < MIN_BYTES) {
throw new Error('Virar Arquivo: o HTML tem ' + bytesHtml + ' bytes, abaixo do piso de ' + MIN_BYTES +
'. Melhor falhar do que publicar painel vazio.');
}
const b64 = Buffer.from(comBom, 'utf8').toString('base64');
const bytesVolta = Buffer.from(b64, 'base64').length;
if (bytesVolta !== bytesFonte) {
throw new Error('Virar Arquivo: o base64 voltou com ' + bytesVolta + ' bytes e a fonte tem ' +
bytesFonte + '. A conversao comeu conteudo.');
}
const agora = new Date(Date.now() + FUSO_MIN * 60000);
const nomeArquivo = PREFIXO + '.html';
const caminho = [PASTA, nomeArquivo].map((p) => encodeURIComponent(p)).join('/');
return [{
json: {
pasta: PASTA, nomeArquivo: nomeArquivo, caminho: caminho, bytes: bytesFonte,
gerado_em: agora.toISOString().slice(0, 16).replace('T', ' '),
resumo: fonte.resumo
},
binary: {
data: { data: b64, mimeType: 'text/html; charset=utf-8', fileName: nomeArquivo, fileExtension: 'html' }
}
}];
` }
  }
});

const subir = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Subir no SharePoint',
    position: [2688, 0],
    parameters: {
      method: 'PUT',
      url: expr('{{ "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/" + $json.caminho + ":/content" }}'),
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

export default workflow('painel-eventos-cars2you', 'Painel de Eventos Cars2You')
  .add(rodar)
  .to(pecasTema)
  .to(pecasPagina)
  .to(pecasPagina2)
  .to(pecasTexto)
  .to(carteira)
  .to(lerMetas)
  .to(abasMetas)
  .to(metas)
  .to(consultas)
  .to(mcp)
  .to(painel)
  .to(arquivo)
  .to(subir)
  .add(agenda)
  .to(pecasTema);
