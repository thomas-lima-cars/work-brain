/* ══════════════════════════════════════════════════════════════════════
   NÓ "Montar Painel" — Painel de Resultados (só o banco, desde 16/12)

   Entra:  $('Cruzar Resultados')  { dados: { agora, janela_dias, carteira_em, eventos, linhas, sem_baixa, avisos } }
           ou $('Ler Dados Guardados') { dados } — o JSON que a rodada completa guardou (ponto de início
                                    "Só status", 17/12: remonta com o status do n8n sem ir ao banco)
           $('Peças do Tema')      o CSS do tema e as logos (no repo, o bloco TEMA..LOGOS abaixo)
   Sai:    UM item: { html, resumo }

   Só desenho: a conta de cada negociação (aprovação, pagamento, motivo do cancelamento, consultor)
   já veio pronta do Cruzar Resultados. Tudo que depende do filtro sai de calcula(), que roda aqui
   (resumo das provas) e no navegador (toString): sem regex, sem barra invertida, sem template
   literal dentro de calcula() e APP().

   Três perguntas, uma por linha de cartões: o comitente aprovou? (aprovação por comitente e o
   tempo), o comprador pagou? (pagamento por comitente e há quanto tempo está em aberto), por
   que caiu? (motivos do cancelamento) — mais o funil, o consultor e a tabela com CSV.
   ══════════════════════════════════════════════════════════════════════ */

/* TEMA:INICIO */
const CSS_TEMA = [
  ':root{--marca-azul:       #1523A0;--marca-azul-claro: #487DEA;--marca-cinza:      #E4E6E6;',
  '--marca-vinho:      #6F4047;--marca-vermelho:   #7F1112;--d-verde:          #0E7C55;',
  '--d-verde-vivo:     #35C08A;--d-vermelho-vivo:  #EF5B60;--r-g: 22px;--r-m: 14px;--r-p: 11px;',
  '--gap: 16px;--topo-h: 68px;',
  '--fonte: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,"Helvetica Neue", Arial, "Noto Sans", sans-serif;',
  '}:root,[data-tema="claro"]{color-scheme: light;--fundo:          #D8E1E9;',
  '--fundo-veu:      radial-gradient(420px 300px at 0% -14%,rgba(255,255,255,.72), transparent 70%),radial-gradient(1200px 900px at 100% 100%,rgba(128,155,178,.50), transparent 66%);',
  '--superficie:     #FAFCFD;--superficie-2:   #EDF1F5;--borda:          #E3E9EE;',
  '--borda-forte:    #C9D4DD;--texto:          #3A4552;--texto-2:        #55626F;',
  '--texto-3:        #6F7D89;--acento:         #3A4552;--acento-cheio:   var(--marca-azul-claro);',
  '--acento-veu:     rgba(58,69,82,.07);--positivo:       #0C6E4B;',
  '--negativo:       var(--marca-vermelho);--atencao:        var(--marca-vinho);',
  '--grade:          rgba(23,33,43,.06);',
  '--sombra:         0 1px 1px  rgba(23,33,43,.03),0 6px 16px rgba(23,33,43,.05),0 18px 44px rgba(23,33,43,.07),inset 0 1px 0 rgba(255,255,255,.85);',
  '--cartao-borda:   1px solid rgba(255,255,255,.72);',
  '--cartao-fundo:   linear-gradient(155deg, rgba(255,255,255,.82) 0%,rgba(255,255,255,.95) 58%);',
  '--cartao-blur:    blur(18px) saturate(115%);',
  '--brilho:         radial-gradient(420px 260px at 0% 0%,rgba(86,112,138,.13), transparent 72%);}',
  '[data-tema="escuro"]{color-scheme: dark;--fundo:          #0B0D12;',
  '--fundo-veu:      radial-gradient(900px 500px at 8% -8%,rgba(72,125,234,.20), transparent 62%),radial-gradient(800px 500px at 96% 4%,rgba(111,64,71,.16), transparent 60%);',
  '--superficie:     #12151D;--superficie-2:   #171B25;--borda:          rgba(255,255,255,.09);',
  '--borda-forte:    rgba(255,255,255,.16);--texto:          #EDEFF5;--texto-2:        #A4ABBF;',
  '--texto-3:        #6E7589;--acento:         var(--marca-azul-claro);',
  '--acento-cheio:   var(--marca-azul-claro);--acento-veu:     rgba(72,125,234,.18);',
  '--positivo:       var(--d-verde-vivo);--negativo:       var(--d-vermelho-vivo);',
  '--atencao:        #C98A92;--grade:          rgba(255,255,255,.07);',
  '--sombra:         0 1px 1px rgba(0,0,0,.4), 0 16px 40px rgba(0,0,0,.45);',
  '--cartao-borda:   1px solid rgba(255,255,255,.08);',
  '--cartao-fundo:   linear-gradient(158deg, rgba(255,255,255,.075),rgba(255,255,255,.025));',
  '--cartao-blur:    blur(16px) saturate(140%);',
  '--brilho:         radial-gradient(420px 180px at 0% 0%,rgba(72,125,234,.16), transparent 70%);}',
  '*,*::before,*::after{ box-sizing:border-box }html{ -webkit-text-size-adjust:100% }body{margin:0;',
  'font-family:var(--fonte);font-size:14px;line-height:1.45;color:var(--texto);',
  'background-color:var(--fundo);background-image:var(--fundo-veu);background-attachment:fixed;',
  'background-repeat:no-repeat;-webkit-font-smoothing:antialiased;}h1,h2,h3{ margin:0;',
  ' font-weight:650; letter-spacing:-.01em }p{ margin:0 }.num{ font-variant-numeric:tabular-nums;',
  ' font-feature-settings:"tnum" 1 }.topo{position:sticky; top:0; z-index:30;',
  'background:transparent;backdrop-filter:var(--cartao-blur);',
  '-webkit-backdrop-filter:var(--cartao-blur);}.topo-in{max-width:1680px; margin:0 auto;',
  'min-height:var(--topo-h);padding:10px 20px;display:grid; grid-template-columns:1fr auto 1fr;',
  'align-items:center; gap:16px;}.marca{ justify-self:start; min-width:0; display:block;',
  ' line-height:0 }.logo{ height:26px; width:auto; display:block; flex:none }.logo-curta{',
  ' display:none }.topo-tit{ text-align:center; min-width:0 }.topo-tit h1{ font-size:22px;',
  ' letter-spacing:-.01em }.topo-tit .sub{ font-size:12.5px; color:var(--texto-2); margin-top:1px }',
  '.topo-acoes{ display:flex; align-items:center; justify-content:flex-end;gap:8px; flex-wrap:wrap;',
  ' justify-self:end }:root:not([data-tema="escuro"]) .ctrl{background:rgba(255,255,255,.55);',
  'border-color:rgba(255,255,255,.7);',
  'box-shadow:inset 0 1px 2px rgba(23,33,43,.06),0 1px 0 rgba(255,255,255,.9);}',
  ':root:not([data-tema="escuro"]) .chip{background:var(--acento);color:#FFFFFF;}',
  ':root:not([data-tema="escuro"]) .g4 .cartao{',
  'box-shadow:0 1px 1px rgba(23,33,43,.03),0 4px 12px rgba(23,33,43,.05),inset 0 1px 0 rgba(255,255,255,.85);',
  '}.ctrl{font:inherit; font-size:13px; color:var(--texto);background:var(--superficie-2);',
  'border:1px solid var(--borda);border-radius:var(--r-p);padding:7px 11px;cursor:pointer;',
  'transition:border-color .15s, background .15s;}.ctrl:hover{ border-color:var(--borda-forte) }',
  '.ctrl:focus-visible{ outline:2px solid var(--acento); outline-offset:1px }select.ctrl{',
  ' padding-right:26px }.ctrl.so-icone{ padding:7px; display:inline-flex; align-items:center }',
  '.ctrl.so-icone svg{ width:16px; height:16px; display:block; stroke:currentColor;fill:none;',
  ' stroke-width:1.9; stroke-linecap:round;stroke-linejoin:round }.area{max-width:1680px;',
  ' margin:0 auto;padding:var(--gap) 20px 48px;display:flex; flex-direction:column; gap:var(--gap);',
  '}.g4{ display:grid; gap:var(--gap); grid-template-columns:repeat(4,1fr) }.g2{ display:grid;',
  ' gap:var(--gap); grid-template-columns:2fr 1fr }@media (max-width:1100px){.g4{',
  ' grid-template-columns:repeat(2,1fr) }.g2{ grid-template-columns:1fr }}@media (max-width:620px){',
  '.g4{ grid-template-columns:1fr }.area{ padding:12px 12px 40px }.topo-in{ padding:10px 12px;',
  ' grid-template-columns:auto 1fr auto; gap:8px }.logo-extensa{ display:none }.logo-curta{',
  ' display:block; height:22px }.topo-tit h1{ font-size:16px }}.cartao{position:relative;',
  'background:var(--cartao-fundo);border:var(--cartao-borda);border-radius:var(--r-g);',
  'box-shadow:var(--sombra);backdrop-filter:var(--cartao-blur);',
  '-webkit-backdrop-filter:var(--cartao-blur);padding:18px;overflow:hidden;}.cartao::before{',
  'content:""; position:absolute; inset:0;background:var(--brilho);pointer-events:none;}',
  '.cartao > *{ position:relative }.cartao-topo{display:flex; align-items:center; gap:10px;',
  'margin-bottom:14px;}.cartao-topo h2{ font-size:14.5px; font-weight:650 }.cartao-topo .dir{',
  ' margin-left:auto; display:flex; gap:6px; align-items:center }.chip{flex:none; width:34px;',
  ' height:34px; border-radius:50%;display:grid; place-items:center;background:var(--acento-veu);',
  'color:var(--acento);}.chip svg{ width:17px; height:17px; stroke:currentColor; fill:none;',
  'stroke-width:1.9; stroke-linecap:round; stroke-linejoin:round }.g4 .cartao{ padding:13px 14px }',
  '.g4 .cartao-topo{ margin-bottom:6px; gap:8px }.g4 .chip{ width:26px; height:26px }.g4 .chip svg{',
  ' width:14px; height:14px }.kpi-rot{ font-size:12.5px; color:var(--texto-2); font-weight:500 }',
  '.kpi-val{font-size:23px; line-height:1.15; font-weight:700; letter-spacing:-.015em;',
  'margin:4px 0 2px;}.kpi-delta{ font-size:11.5px; font-weight:600; display:inline-flex; gap:4px;',
  'align-items:center }.sobe{ color:var(--positivo) } .desce{ color:var(--negativo) }.neutro{',
  ' color:var(--texto-3) }.kpi-pe{display:flex; gap:16px;margin-top:9px; padding-top:8px;',
  'border-top:1px solid var(--borda);}.kpi-pe div{ min-width:0 }.kpi-pe dt{ font-size:11px;',
  ' color:var(--texto-3); white-space:nowrap;overflow:hidden; text-overflow:ellipsis }.kpi-pe dd{',
  ' margin:1px 0 0; font-size:13.5px; font-weight:650 }.graf{ width:100%; height:auto;',
  ' display:block; overflow:visible }.graf .eixo{ font-size:10.5px; fill:var(--texto-3) }',
  '.graf .linha-grade{ stroke:var(--grade); stroke-width:1 }.graf .serie{ fill:none;',
  ' stroke:var(--acento-cheio); stroke-width:2.25;stroke-linecap:round; stroke-linejoin:round }',
  '.graf .area-serie{ fill:url(#veu-serie); stroke:none }.graf .ponto{ fill:var(--acento-cheio) }',
  '.graf .rotulo{ font-size:11px; font-weight:650; fill:var(--texto);',
  'font-variant-numeric:tabular-nums }.rank{ list-style:none; margin:0; padding:0; display:flex;',
  'flex-direction:column; gap:11px }.rank li{ display:grid; grid-template-columns:22px 1fr auto;',
  ' gap:10px;align-items:center }.rank .pos{ font-size:12px; color:var(--texto-3);',
  ' text-align:right }.rank .nome{ display:block; font-size:13px; overflow:hidden;',
  'text-overflow:ellipsis; white-space:nowrap }.rank .barra{ display:block; height:5px;',
  ' border-radius:3px;background:var(--acento-veu); margin-top:5px; overflow:hidden }',
  '.rank .barra i{ display:block; height:100%; border-radius:3px;background:var(--acento-cheio) }',
  '.rank .val{ font-size:13px; font-weight:650 }.rolo{ overflow-x:auto; margin:0 -18px -18px;',
  ' padding:0 18px 18px }table{ width:100%; border-collapse:collapse; font-size:13px }thead th{',
  'position:sticky; top:0;background:var(--superficie-2);color:var(--texto-2); font-weight:600;',
  ' font-size:12px;text-align:center; white-space:nowrap;padding:9px 10px;',
  'border-bottom:1px solid var(--borda);}tbody td{ padding:9px 10px; text-align:center;',
  'border-bottom:1px solid var(--borda) }tbody td:first-child, thead th:first-child{',
  ' text-align:left }tbody tr:last-child td{ border-bottom:none }tbody tr:hover td{',
  ' background:var(--acento-veu) }.tag{display:inline-block; font-size:11.5px; font-weight:600;',
  'padding:2px 8px; border-radius:999px;background:var(--acento-veu); color:var(--acento);}.tag.ok{',
  ' background:color-mix(in srgb, var(--positivo) 16%, transparent);color:var(--positivo) }',
  '.tag.ruim{ background:color-mix(in srgb, var(--negativo) 16%, transparent);',
  'color:var(--negativo) }.tag.atencao{',
  ' background:color-mix(in srgb, var(--atencao) 18%, transparent);color:var(--atencao) }.rodape{',
  ' color:var(--texto-3); font-size:12px; padding:4px 2px 0 }.rodape a{ color:var(--acento) }',
  '.gloss{ padding:0 }.gloss > summary{cursor:pointer; padding:18px; margin:0;list-style:none;',
  'border-radius:var(--r-g);}.gloss > summary::-webkit-details-marker{ display:none }',
  '.gloss > summary:focus-visible{ outline:2px solid var(--acento); outline-offset:-2px }',
  '.gloss .seta{ color:var(--texto-3); font-size:11px; transition:transform .15s }',
  '.gloss[open] > summary{ border-radius:var(--r-g) var(--r-g) 0 0 }.gloss[open] .seta{',
  ' transform:rotate(180deg) }.gloss dl{margin:0; padding:0 18px 18px;display:grid;',
  ' grid-template-columns:auto 1fr; gap:9px 18px;font-size:12.5px;}.gloss dt{ font-weight:650;',
  ' white-space:nowrap }.gloss dd{ margin:0; color:var(--texto-2) }@media (max-width:620px){',
  '.gloss dl{ grid-template-columns:1fr; gap:2px 0 }.gloss dt{ white-space:normal; margin-top:8px }',
  '.gloss dt:first-child{ margin-top:0 }}@media print{body{ background:#fff; color:#000 }.topo{',
  ' position:static }.topo-acoes{ display:none }.cartao{ box-shadow:none; border:1px solid #ccc;',
  ' backdrop-filter:none;break-inside:avoid }.cartao::before{ display:none }}',
  '@media (prefers-reduced-motion:reduce){*{ transition:none !important;',
  ' animation:none !important }}'
].join('');
/* TEMA:FIM */
/* LOGOS:INICIO */
const LOGO_EXTENSA = '<svg viewBox="0 0 933 168" class="logo logo-extensa" role="img" aria-label="Cars2You" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xml:space="preserve" overflow="hidden"><defs><clipPath id="c2y-recorte"><rect x="20" y="14" width="933" height="168"/></clipPath></defs><g clip-path="url(#c2y-recorte)" transform="translate(-20 -14)"><path d="M540.418 63.9703 540.418 38.9851 465.463 38.9851 465.463 14 540.418 14 540.418 38.9851 565.403 38.9851 565.403 63.9703 540.418 63.9703ZM465.463 138.926 465.463 88.9554 490.448 88.9554 490.448 113.941 565.403 113.941 565.403 138.926 465.463 138.926ZM490.448 88.9554 490.448 63.9703 540.418 63.9703 540.418 88.9554 490.448 88.9554Z"/><path d="M319.749 43.3825 314.752 64.0702C310.355 61.7716 303.959 60.5723 298.862 60.5723 285.57 60.5723 276.075 69.9667 276.075 86.257L276.075 138.926 255.188 138.926 255.188 43.1826 275.875 43.1826 275.875 53.9762C282.172 44.8816 291.966 40.6841 303.659 40.6841 315.352 40.6841 314.952 41.4836 319.749 43.3825Z"/><path d="M404.199 67.1684C398.402 63.5705 386.51 58.9732 374.617 58.9732 362.724 58.9732 356.527 63.5705 356.527 70.3665 356.527 77.1624 363.523 78.9613 372.318 80.2606L382.212 81.7597C403.1 84.7579 415.492 93.6526 415.492 110.043 415.492 126.433 399.502 141.324 371.918 141.324 344.335 141.324 344.834 139.425 330.843 129.032L340.537 113.341C347.433 118.638 356.527 123.135 372.118 123.135 387.709 123.135 393.905 118.638 393.905 111.442 393.905 104.246 388.708 102.447 377.315 100.848L367.321 99.5491C346.134 96.6508 334.84 86.8566 334.84 71.4658 334.84 56.075 350.031 40.7841 374.417 40.7841 398.802 40.7841 403.3 44.4819 413.194 50.8781L404.199 67.1684Z"/><path d="M644.656 182 621.47 182 655.749 121.736 613.275 45.6811 636.761 45.6811 667.542 100.648 697.225 45.6811 720.211 45.6811 644.656 182Z"/><path d="M952.772 100.848C952.772 131.33 930.786 143.923 908.399 143.923 886.012 143.923 864.025 131.33 864.025 100.848L864.025 45.6811 885.013 45.6811 885.013 98.9494C885.013 117.438 895.307 124.234 908.399 124.234 921.491 124.234 931.785 117.438 931.785 98.9494L931.785 45.6811 952.772 45.6811 952.772 100.848Z"/><path d="M106.376 55.975 92.9842 70.2665C86.2882 63.9703 79.1924 60.3724 69.9979 60.3724 53.9075 60.3724 41.7148 72.9649 41.7148 91.0541 41.7148 109.143 53.9075 121.736 69.9979 121.736 86.0883 121.736 87.3876 117.438 93.4839 111.742L106.376 126.133C97.6814 136.227 84.8891 141.424 70.5976 141.424 40.1157 141.424 20.2275 119.737 20.2275 91.0541 20.2275 62.3712 40.1157 40.6841 70.5976 40.6841 101.079 40.6841 97.8813 45.881 106.376 55.975Z"/><path d="M221.908 138.926 201.02 138.926 201.02 127.432C194.424 135.927 184.53 141.424 170.938 141.424 144.154 141.424 123.066 120.337 123.066 91.0541 123.066 61.7716 144.154 40.6841 170.938 40.6841 197.722 40.6841 194.424 46.2808 201.02 54.7757L201.02 43.1826 221.908 43.1826 221.908 138.926ZM144.554 91.0541C144.554 107.844 155.447 121.736 173.436 121.736 191.426 121.736 202.319 108.544 202.319 91.0541 202.319 73.5645 190.726 60.3724 173.436 60.3724 156.147 60.3724 144.554 74.2641 144.554 91.0541Z"/><path d="M835.143 93.5527C835.143 122.236 813.156 143.923 783.573 143.923 753.991 143.923 732.104 122.236 732.104 93.5527 732.104 64.8697 753.991 43.1826 783.573 43.1826 813.156 43.1826 835.143 64.8697 835.143 93.5527ZM753.591 93.5527C753.591 111.642 766.483 124.234 783.573 124.234 800.663 124.234 813.655 111.642 813.655 93.5527 813.655 75.4634 800.663 62.8709 783.573 62.8709 766.483 62.8709 753.591 75.4634 753.591 93.5527Z"/></g></svg>';
const LOGO_CURTA = '<svg viewBox="0 0 990 454" class="logo logo-curta" role="img" aria-label="Cars2You" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xml:space="preserve" overflow="hidden"><g transform="translate(96 -197)"><path d="M219.78 138.258 185.583 175.273C168.521 158.969 150.376 149.642 126.952 149.642 85.8876 149.642 54.8003 182.25 54.8003 229.179 54.8003 276.108 85.8876 308.716 126.952 308.716 150.448 308.716 171.341 297.553 186.885 282.791L219.78 320.099C197.585 346.245 164.98 359.758 128.47 359.758 50.7517 359.684 0 303.501 0 229.179 0 154.856 50.7517 98.6001 128.542 98.6001 164.98 98.6001 198.163 112.04 219.851 138.258L219.78 138.258Z" transform="matrix(1 0 0 1.00131 -96 197)"/><path d="M532.291 143.822 532.291 71.87 342.436 71.87 342.436 0 532.291 0 532.291 71.9516 595.599 71.9516 595.599 143.903 532.291 143.903 532.291 143.822ZM342.436 359.676 342.436 215.855 405.744 215.855 405.744 287.806 595.599 287.806 595.599 359.758 342.436 359.758 342.436 359.676ZM405.673 215.773 405.673 143.822 532.218 143.822 532.218 215.773 405.673 215.773Z" transform="matrix(1 0 0 1.00131 -96 197)"/><path d="M796.971 453.029 737.768 453.029 825.344 296.331 716.85 98.6001 776.851 98.6001 855.451 241.52 931.303 98.6001 990 98.6001 796.971 453.029Z" transform="matrix(1 0 0 1.00131 -96 197)"/></g></svg>';
/* LOGOS:FIM */

let DADOS = null;
let origemDados = 'Cruzar Resultados';
try { DADOS = $('Cruzar Resultados').first().json.dados; } catch (e) { DADOS = null; }
if (!DADOS) {
  origemDados = 'Ler Dados Guardados';
  try { DADOS = $('Ler Dados Guardados').first().json.dados; } catch (e) { DADOS = null; }
}
if (!DADOS || !Array.isArray(DADOS.linhas) || !Array.isArray(DADOS.eventos)) throw new Error(origemDados + ' não trouxe as linhas do painel');
DADOS.status_em = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).split('T').join(' ');

/* o JSON guardado antes de 24/12 traz os nomes antigos de dois motivos */
const MOTIVO_NOVO = { 'Falta de pagamento': 'Falta de pagamento do cliente', 'Outro': 'Outros' };
DADOS.linhas.forEach((l) => { if (MOTIVO_NOVO[l.mc]) l.mc = MOTIVO_NOVO[l.mc]; });

/* ── o que se lança à mão, em duas Data Tables desde 24/12 (uma linha por negociação em cada) ──────────
   Resultados Status Manual (o pagamento: neg, pagamento, obs, quem, alterado_em) e Resultados Cancelamentos
   (o pedido de cancelamento: data, solicitante, segmento, taxa, motivo, descrição e anexos). Valem por cima
   do banco. Aqui entra o que as tabelas têm na hora em que a página abre; as gravações vão aos webhooks
   paineis/resultados-salvar e paineis/resultados-cancelar, que devolvem o registro novo. Pagamento vazio = volta
   ao banco; cancelamento com ativo diferente de sim = desfeito. A conta vem do Conferir Acesso. */
const lerNo = (nome) => { try { return $(nome).all().map((i) => i.json); } catch (e) { return []; } };
const s0 = (x) => String(x === null || x === undefined ? '' : x).trim();
DADOS.manual = {};
lerNo('Ler Status Manual').forEach((r) => {
  const neg = s0(r && r.neg); const pg = s0(r && r.pagamento);
  if (neg && pg) DADOS.manual[neg] = { pg: pg, em: s0(r.alterado_em), obs: s0(r.obs), quem: s0(r.quem) };
});
DADOS.cancel = {};
lerNo('Ler Cancelamentos').forEach((r) => {
  const neg = s0(r && r.neg);
  if (!neg || s0(r.ativo) !== 'sim') return;
  let ax = [];
  try { ax = JSON.parse(s0(r.anexos) || '[]'); } catch (e) { ax = []; }
  DADOS.cancel[neg] = { dt: s0(r.data_solicitacao), so: s0(r.solicitante), sg: s0(r.segmento), tx: s0(r.valor_taxa) === '' ? null : Number(r.valor_taxa),
    mo: s0(r.motivo), ds: s0(r.descricao), ax: ax.map((a) => ({ id: a.id, nome: a.nome, tam: a.tam })), quem: s0(r.quem), em: s0(r.alterado_em) };
});
let contaEu = null;
try { contaEu = $('Conferir Acesso (Página)').first().json; } catch (e) { contaEu = null; }
DADOS.eu = { usuario: String((contaEu && contaEu.usuario) || ''), nome: String((contaEu && contaEu.nome) || ''),
  pode_gravar: !!(contaEu && contaEu.pode_gravar), pode_trocar_consultor: !!(contaEu && contaEu.pode_trocar_consultor),
  consultor: String((contaEu && contaEu.consultor) || '') };
aplicaManual(DADOS);

/* ══════════════════════════════════════════════════════════════════════
   aplicaManual(D) — o que foi lançado à mão por cima do banco, na negociação pelo id: o pagamento
   (D.manual = { NEG: { pg, em, obs, quem } } → l.mn) e o cancelamento (D.cancel = { NEG: { dt, so, sg, tx,
   mo, ds, ax, quem, em } } → l.cx). Roda aqui e no navegador (toString), a cada gravação: antes de aplicar,
   devolve a cada linha o que veio do banco (l.bd). Só vale em venda aprovada (com pagamento no banco); a
   negociação sem venda, ou que saiu do painel, vai para D.manual_fora.
   Pago à mão: dias até pagar = do aprovado (ou do fim do evento) até o lançamento. Aguardando ou em
   confirmação: dias em aberto até a hora do painel. O cancelamento lançado vence o pagamento lançado: a
   venda vira Cancelada, com o motivo e a descrição dele e os dias até a data da solicitação (se o banco já
   dizia Cancelada, valem os dias do banco).
   ══════════════════════════════════════════════════════════════════════ */
function aplicaManual(D) {
  const PGS = ['Pago', 'Em confirmação', 'Aguardando pagamento'];
  const CAMPOS = ['pg', 'dp', 'da', 'dc', 'mc', 'mt', 'cp'];
  const ms = (s) => {
    const t = String(s || '');
    if (t.length < 16) return null;
    return Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1, Number(t.slice(8, 10)), Number(t.slice(11, 13)), Number(t.slice(14, 16)));
  };
  const dias = (a, b) => (a === null || b === null ? null : Math.round((b - a) / 864000) / 100);
  const fim = {};
  D.eventos.forEach((e) => { fim[e.ev] = e.d; });
  const porId = {};
  D.linhas.forEach((l) => {
    if (l.bd) { CAMPOS.forEach((k) => { l[k] = l.bd[k]; }); delete l.bd; delete l.mn; delete l.cx; }
    porId[String(l.id)] = l;
  });
  const M = D.manual || {};
  const X = D.cancel || {};
  const fora = [];
  Object.keys(Object.assign({}, M, X)).forEach((neg) => {
    const m = M[neg] && PGS.indexOf(M[neg].pg) >= 0 ? M[neg] : null;
    const c = X[neg] || null;
    if (!m && !c) return;
    const l = porId[neg];
    if (!l || !l.pg) { fora.push(neg); return; }
    l.bd = {};
    CAMPOS.forEach((k) => { l.bd[k] = l[k]; });
    const f = ms(fim[l.ev]);
    const base = f === null ? null : f + (l.ha !== null && l.ha !== undefined ? l.ha * 3600000 : 0);
    if (m) {
      l.mn = { pg: m.pg, em: m.em || '', obs: m.obs || '', quem: m.quem || '' };
      if (m.pg !== l.bd.pg) {
        l.pg = m.pg; l.dp = null; l.da = null; l.dc = null; l.mc = ''; l.mt = ''; l.cp = 0;
        if (m.pg === 'Pago') l.dp = dias(base, ms(m.em)); else l.da = dias(base, ms(D.agora));
      }
    }
    if (c) {
      l.cx = c;
      const paga = l.pg === 'Pago';
      if (l.pg !== 'Cancelada') {
        const d = l.bd.pg === 'Cancelada' ? l.bd.dc : dias(base, ms(c.dt + ' 23:59'));
        l.pg = 'Cancelada'; l.dp = null; l.da = null; l.dc = d === null ? null : Math.max(0, d); l.cp = paga || l.bd.cp ? 1 : 0;
      }
      l.mc = c.mo; l.mt = c.ds || '';
    }
  });
  D.manual_fora = fora.sort();
  return D;
}

/* ══════════════════════════════════════════════════════════════════════
   calcula(D, F) — a conta inteira para o filtro F = {cm, mes, ev, cn, ap, pg, mc, fx, et}. Vazio ou
   ausente = sem filtro. cn '__sem__' = sem consultor; pg também aceita 'Sem venda', 'Pagamento manual' e
   'Cancelamento lançado';
   fx = faixa de tempo em aberto; et = etapa do funil (Aprovados, Não cancelados, Pagos).
   ══════════════════════════════════════════════════════════════════════ */
function calcula(D, F) {
  const AP = ['Aprovado', 'Aprovado na contraproposta', 'Aprovação automática', 'Aguardando o comitente',
    'Contraproposta com o comprador', 'Recusado pelo comitente', 'Contra recusada pelo comprador', 'Em andamento'];
  const PG = ['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada'];
  /* os sete da janela de cancelamento e os que só o banco tem (agrupados do texto da operação) */
  const MO = ['Falta de pagamento do cliente', 'Desistência do comprador', 'Comitente retirou a placa', 'Veículo com problema não informado',
    'Erro no anúncio', 'Duplicidade', 'Outros'];
  const MC = MO.slice(0, 6).concat(['Pedido do comitente', 'Pedido do comercial', 'Veículo ou documentação', 'Outros', 'Sem motivo registrado']);
  const FX = [['Até 2 dias', 0, 2], ['3 a 5 dias', 2, 5], ['6 a 10 dias', 5, 10], ['11 a 30 dias', 10, 30], ['Mais de 30 dias', 30, 1e9]];
  if (!D.evMap) {
    D.evMap = {};
    D.eventos.forEach((e) => { D.evMap[e.ev] = e; });
  }
  const E = D.evMap;
  const evOk = (ev, cm) => {
    const e = E[ev];
    return !!e && (!F.mes || e.d.slice(0, 7) === F.mes) && (!F.ev || String(ev) === F.ev) && (!F.cm || cm === F.cm);
  };
  const aprovado = (l) => l.ap === 'Aprovado' || l.ap === 'Aprovado na contraproposta' || l.ap === 'Aprovação automática';
  const aberto = (l) => l.pg === 'Aguardando pagamento' || l.pg === 'Em confirmação';
  const naFaixa = (l, f) => l.da !== null && (l.da > f[1] && l.da <= f[2] || (f[1] === 0 && l.da <= 0));
  const fxF = F.fx ? FX.find((f) => f[0] === F.fx) : null;
  const cnF = F.cn === '__sem__' ? '' : F.cn;
  const passa = (l) => (!F.cn || l.cn === cnF) && (!F.ap || l.ap === F.ap) &&
    (!F.pg || (F.pg === 'Sem venda' ? !l.pg : F.pg === 'Pagamento manual' ? !!l.mn : F.pg === 'Cancelamento lançado' ? !!l.cx : l.pg === F.pg)) &&
    (!F.mc || l.mc === F.mc) && (!fxF || (aprovado(l) && aberto(l) && naFaixa(l, fxF))) &&
    (!F.et || (aprovado(l) && (F.et === 'Aprovados' || (F.et === 'Pagos' ? l.pg === 'Pago' : l.pg !== 'Cancelada'))));
  /* filtro que olha a negociação: o veículo sem lance não tem negociação, então sai da conta */
  const porNeg = !!(F.cn || F.ap || F.pg || F.mc || F.fx || F.et);
  const L = D.linhas.filter((l) => evOk(l.ev, l.cm) && passa(l));
  const EV = porNeg ? L : D.eventos.filter((e) => evOk(e.ev, e.cm));
  const conta = (lista, f) => lista.filter(f).length;
  const soma = (lista, f) => lista.filter(f).reduce((s, l) => s + (l.vl || 0), 0);
  const mediana = (arr) => {
    const a = arr.filter((x) => x !== null && x !== undefined).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  };
  const A = L.filter(aprovado);
  const semBaixa = (l) => D.sem_baixa.indexOf(l.cm) >= 0;
  const kpi = {
    lance: L.length, eventos: Object.keys(EV.reduce((o, e) => { o[e.ev] = 1; return o; }, {})).length,
    sem_lance: porNeg ? null : EV.reduce((s, e) => s + e.sl, 0),
    aprovados: A.length, aguardando: conta(L, (l) => l.ap === 'Aguardando o comitente'),
    recusados: conta(L, (l) => l.ap === 'Recusado pelo comitente'),
    horas_aprovar: mediana(L.map((l) => l.ha)),
    pagos: conta(A, (l) => l.pg === 'Pago'), valor_pago: soma(A, (l) => l.pg === 'Pago'),
    abertos: conta(A, aberto), valor_aberto: soma(A, aberto),
    abertos_sem_baixa: conta(A, (l) => aberto(l) && semBaixa(l)),
    dias_pagar: mediana(A.map((l) => l.dp)),
    canceladas: conta(A, (l) => l.pg === 'Cancelada'), valor_cancelado: soma(A, (l) => l.pg === 'Cancelada'),
    canc_depois_pago: conta(A, (l) => l.cp === 1), valor_aprovado: soma(A, () => true)
  };
  const naoCanc = A.filter((l) => l.pg !== 'Cancelada');
  const funil = [['Com lance', L.length], ['Aprovados', A.length], ['Não cancelados', naoCanc.length],
    ['Pagos', naoCanc.filter((l) => l.pg === 'Pago').length]];

  /* por comitente: aprovação, tempo de aprovação, pagamento */
  const cm = {};
  L.forEach((l) => {
    const o = cm[l.cm] = cm[l.cm] || { cm: l.cm, n: 0, ap: {}, pg: {}, vendas: 0, ha: [], dp: [], da: [] };
    o.n++; o.ap[l.ap] = (o.ap[l.ap] || 0) + 1;
    if (l.ha !== null) o.ha.push(l.ha);
    if (l.pg) {
      o.vendas++; o.pg[l.pg] = (o.pg[l.pg] || 0) + 1;
      if (l.dp !== null) o.dp.push(l.dp);
      if (l.da !== null) o.da.push(l.da);
    }
  });
  const porCm = Object.keys(cm).map((k) => {
    const o = cm[k];
    o.aprovados = (o.ap['Aprovado'] || 0) + (o.ap['Aprovado na contraproposta'] || 0) + (o.ap['Aprovação automática'] || 0);
    o.med_ha = mediana(o.ha); o.med_dp = mediana(o.dp); o.med_da = mediana(o.da);
    o.sem_baixa = D.sem_baixa.indexOf(k) >= 0;
    delete o.ha; delete o.dp; delete o.da;
    return o;
  }).sort((a, b) => b.n - a.n || (a.cm < b.cm ? -1 : 1));

  /* vendas em aberto por tempo (desde a aprovação) */
  const ab = A.filter(aberto);
  const faixas = FX.map((f) => {
    const ls = ab.filter((l) => naFaixa(l, f));
    return { fx: f[0], n: ls.length, valor: ls.reduce((s, l) => s + (l.vl || 0), 0), sem_baixa: ls.filter(semBaixa).length };
  });

  /* motivos do cancelamento */
  const C = A.filter((l) => l.pg === 'Cancelada');
  const motivos = MC.map((m) => {
    const ls = C.filter((l) => l.mc === m);
    const ex = {};
    ls.forEach((l) => { if (l.mt) ex[l.mt] = (ex[l.mt] || 0) + 1; });
    const exemplos = Object.keys(ex).sort((a, b) => ex[b] - ex[a]).slice(0, 4).map((t) => [t, ex[t]]);
    return { mc: m, n: ls.length, valor: ls.reduce((s, l) => s + (l.vl || 0), 0), dias: mediana(ls.map((l) => l.dc)), exemplos: exemplos };
  }).filter((m) => m.n > 0).sort((a, b) => b.n - a.n);

  /* vendas por consultor */
  const co = {};
  A.forEach((l) => {
    const o = co[l.cn] = co[l.cn] || { cn: l.cn, vendas: 0, valor: 0, pagos: 0, abertos: 0, canceladas: 0 };
    o.vendas++; o.valor += l.vl || 0;
    if (l.pg === 'Pago') o.pagos++; else if (l.pg === 'Cancelada') o.canceladas++; else o.abertos++;
  });
  const porCons = Object.keys(co).map((k) => co[k]).sort((a, b) => (a.cn === '') - (b.cn === '') || b.vendas - a.vendas || b.valor - a.valor);
  return { linhas: L, kpi: kpi, funil: funil, porCm: porCm, faixas: faixas, motivos: motivos, porCons: porCons, AP: AP, PG: PG, MC: MC, MO: MO };
}

/* APP:INICIO */
/* ══════════════════════════════════════════════════════════════════════
   APP(D) — o que roda no navegador. Viaja pelo toString().
   ══════════════════════════════════════════════════════════════════════ */
function APP(D) {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).split('&').join('&amp;').split('<').join('&lt;')
    .split('>').join('&gt;').split('"').join('&quot;');
  const nf = (n, casas) => {
    const c = casas || 0; const neg = n < 0;
    const fixo = Math.abs(n).toFixed(c).split('.');
    let int = fixo[0]; let out = '';
    while (int.length > 3) { out = '.' + int.slice(-3) + out; int = int.slice(0, -3); }
    return (neg ? '-' : '') + int + out + (c ? ',' + fixo[1] : '');
  };
  const pc = (x) => nf(100 * x, 1) + '%';
  const pcDe = (a, b) => (b ? pc(a / b) : '—');
  const brl = (n) => (n === null || n === undefined ? '—' : 'R$ ' + nf(n));
  const brlc = (n) => (n === null || n === undefined ? '' : nf(n, 2));
  const dataBr = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '');
  const dataHoraBr = (s) => (s ? dataBr(s) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '');
  const cnpjFmt = (c) => (c && c.length === 14 ? c.slice(0, 2) + '.' + c.slice(2, 5) + '.' + c.slice(5, 8) + '/' + c.slice(8, 12) + '-' + c.slice(12) : c || '');
  const placaFmt = (p) => (p && p.length === 7 ? p.slice(0, 3) + '-' + p.slice(3) : p || '');
  const nomeCons = (c) => c || 'Sem consultor';
  const tempoH = (h) => (h === null || h === undefined ? '—' : h < 0 ? 'antes do fim' : h < 48 ? nf(h, 0) + ' h' : nf(h / 24, 1) + ' dias');
  const tempoD = (d) => (d === null || d === undefined ? '—' : d < 1 ? 'no mesmo dia' : nf(d, d < 10 ? 1 : 0) + (d < 2 ? ' dia' : ' dias'));
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const mesNome = (m) => MESES[Number(m.slice(5, 7)) - 1] + '/' + m.slice(2, 4);
  const CL_AP = { 'Aprovado': 'a-apr', 'Aprovado na contraproposta': 'a-con', 'Aprovação automática': 'a-aut', 'Aguardando o comitente': 'a-agu',
    'Contraproposta com o comprador': 'a-cco', 'Recusado pelo comitente': 'a-rec', 'Contra recusada pelo comprador': 'a-crc', 'Em andamento': 'a-and' };
  const CL_PG = { 'Pago': 'p-pag', 'Em confirmação': 'p-con', 'Aguardando pagamento': 'p-agu', 'Cancelada': 'p-can' };
  /* os mesmos filtros nos seletores e nos gráficos: valem para a página inteira (24/12) */
  const F = { cm: '', mes: '', ev: '', cn: '', ap: '', pg: '', mc: '', fx: '', et: '' };
  const SEL = { cm: '#f-cm', mes: '#f-mes', ev: '#f-ev', cn: '#f-cn', ap: '#t-ap', pg: '#t-pg', mc: '#t-mc' };
  const ROT = { cm: 'Comitente', mes: 'Mês', ev: 'Evento', cn: 'Consultor', ap: 'Aprovação', pg: 'Pagamento', mc: 'Motivo', fx: 'Em aberto', et: 'Etapa' };
  const SEM = '__sem__';
  /* conta de consultor (consultor preenchido e sem troca de consultor): filtro travado na carteira dela e sem CSV,
     como na Carteira de Clientes. Donizeti e admin veem todas. */
  const trava = () => (D.eu.consultor && !D.eu.pode_trocar_consultor ? D.eu.consultor : '');
  let R = null; let ordem = { k: 'd', dir: -1 }; let busca = ''; let mostra = 100;
  const EV = {};
  D.eventos.forEach((e) => { EV[e.ev] = e; });
  D.manual = D.manual || {}; D.cancel = D.cancel || {};
  aplicaManual(D);

  /* ── filtros do topo ── */
  const unicos = (lista, f) => Object.keys(lista.reduce((o, l) => { o[f(l)] = 1; return o; }, {}));
  $('#f-cm').innerHTML = '<option value="">Todos os comitentes</option>' +
    unicos(D.eventos, (e) => e.cm).sort().map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
  $('#f-mes').innerHTML = '<option value="">Últimos ' + D.janela_dias + ' dias</option>' +
    unicos(D.eventos, (e) => e.d.slice(0, 7)).sort().reverse().map((m) => '<option value="' + m + '">' + mesNome(m) + '</option>').join('');
  function opcoesEvento() {
    const es = D.eventos.filter((e) => (!F.cm || e.cm === F.cm) && (!F.mes || e.d.slice(0, 7) === F.mes));
    const vis = {};
    const ls = es.filter((e) => { if (vis[e.ev]) return false; vis[e.ev] = 1; return true; })
      .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.ev - a.ev));
    if (F.ev && !vis[F.ev]) F.ev = '';
    $('#f-ev').innerHTML = '<option value="">Todos os eventos</option>' + ls.map((e) =>
      '<option value="' + e.ev + '"' + (String(e.ev) === F.ev ? ' selected' : '') + '>' + dataBr(e.d).slice(0, 5) + ' · ' + esc(e.en) + '</option>').join('');
  }
  opcoesEvento();
  const consultores = unicos(D.linhas.filter((l) => l.rz || l.cj), (l) => l.cn).sort((a, b) => (a === '') - (b === '') || (a < b ? -1 : 1));
  if (trava()) {
    F.cn = trava();
    $('#f-cn').innerHTML = '<option value="' + esc(F.cn) + '">' + esc(F.cn) + '</option>';
    $('#f-cn').disabled = true; $('#f-cn').title = 'Travado na sua carteira';
    $('#exporta').remove();
  } else {
    $('#f-cn').innerHTML = '<option value="">Todos os consultores</option>' + consultores
      .map((c) => '<option value="' + esc(c || SEM) + '">' + esc(nomeCons(c)) + '</option>').join('');
    if (D.eu.consultor && consultores.indexOf(D.eu.consultor) >= 0) F.cn = D.eu.consultor;
  }
  function muda(k, v) {
    if (k === 'cn' && trava()) return;
    F[k] = v;
    if (k === 'cm' || k === 'mes') opcoesEvento();
    mostra = 100;
  }
  Object.keys(SEL).forEach((k) => { $(SEL[k]).addEventListener('change', (e) => { muda(k, e.target.value); render(); }); });

  /* ── filtros cruzados (como na Carteira, 23/12): clicar num gráfico filtra os outros, os indicadores e a tabela;
     clicar de novo solta. O gráfico clicado ignora o próprio filtro e apaga as outras opções. ── */
  function nomeFiltro(k) {
    if (k === 'mes') return mesNome(F.mes);
    if (k === 'ev') return EV[F.ev] ? dataBr(EV[F.ev].d).slice(0, 5) + ' · ' + EV[F.ev].en : F.ev;
    if (k === 'cn') return F.cn === SEM ? nomeCons('') : F.cn;
    return F[k];
  }
  function etiquetas() {
    const at = Object.keys(F).filter((k) => F[k] && !(k === 'cn' && trava()));
    $('#ativos').innerHTML = at.length ? at.map((k) => '<button type="button" class="ativo" data-tira="' + k + '" title="Tirar este filtro">' +
      esc(ROT[k] + ': ' + nomeFiltro(k)) + ' <span aria-hidden="true">×</span></button>').join('') +
      '<button type="button" class="link" data-tira="tudo">Limpar filtros</button>' : 'Clique nos gráficos para filtrar.';
    Object.keys(SEL).forEach((k) => { $(SEL[k]).value = F[k]; });
  }
  /* a conta de um gráfico sem os filtros que ele mesmo controla */
  function semOs(ks) {
    const tira = ks.filter((k) => F[k] && !(k === 'cn' && trava()));
    if (!tira.length) return R;
    const G = Object.assign({}, F);
    tira.forEach((k) => { G[k] = ''; });
    return calcula(D, G);
  }
  /* atributos de um item clicável; val vazio = item que não filtra */
  function atr(k, val) {
    if (!val || (k === 'cn' && trava())) return ' tabindex="0"';
    return ' role="button" tabindex="0" aria-pressed="' + (F[k] === val) + '" data-filtro="' + k + '" data-valor="' + esc(val) + '"';
  }
  const apagado = (k, val) => (F[k] && F[k] !== val && !(k === 'cn' && trava()) ? ' class="apagado"' : '');
  function cruzar(ev) {
    if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
    const a = ev.target.closest ? ev.target.closest('[data-filtro]') : null;
    if (!a) return;
    ev.preventDefault();
    const k = a.getAttribute('data-filtro'); const val = a.getAttribute('data-valor');
    const seg = ev.target.closest('[data-seg]');
    if (seg) {
      /* pedaço da barra: o comitente e a situação juntos */
      const k2 = seg.getAttribute('data-seg'); const v2 = seg.getAttribute('data-cat');
      const ja = F[k] === val && F[k2] === v2;
      muda(k, ja ? '' : val); muda(k2, ja ? '' : v2);
    } else muda(k, F[k] === val ? '' : val);
    const alvo = a.closest('[id]').id;
    render();
    const volta = Array.prototype.find.call(document.querySelectorAll('[data-filtro]'), (x) => x.getAttribute('data-filtro') === k &&
      x.getAttribute('data-valor') === val && x.closest('[id]').id === alvo);
    if (volta) volta.focus({ preventScroll: true });
  }
  ['#l-ap', '#l-pg', '#g-ap', '#g-pg', '#funil', '#l-ab', '#l-mc', '#l-cons'].forEach((s) => {
    $(s).addEventListener('click', cruzar); $(s).addEventListener('keydown', cruzar);
  });
  $('#ativos').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tira]');
    if (!b) return;
    const k = b.getAttribute('data-tira');
    (k === 'tudo' ? Object.keys(F) : [k]).forEach((x) => { if (F[x]) muda(x, ''); });
    render();
  });

  /* ── balão (regra 8b) ── */
  const dica = $('#dica-g');
  function mostraDica(alvo, html) {
    dica.innerHTML = html; dica.hidden = false;
    const r = alvo.getBoundingClientRect(); const w = dica.offsetWidth;
    let x = r.left + r.width / 2 - w / 2; x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
    let y = r.top - dica.offsetHeight - 8; if (y < 8) y = r.bottom + 8;
    dica.style.left = x + 'px'; dica.style.top = y + 'px';
  }
  ['mouseover', 'focusin'].forEach((t) => document.addEventListener(t, (ev) => {
    const a = ev.target.closest ? ev.target.closest('[data-dica]') : null;
    if (a) mostraDica(a, a.getAttribute('data-dica'));
  }));
  ['mouseout', 'focusout'].forEach((t) => document.addEventListener(t, (ev) => {
    const a = ev.target.closest ? ev.target.closest('[data-dica]') : null;
    if (a) dica.hidden = true;
  }));
  window.addEventListener('scroll', () => { dica.hidden = true; }, { passive: true });

  /* ── funil (regra 3b) ── */
  function funil(alvo, etapas) {
    const W = 640; const COL_ROT = 130; const COL_PC = 60; const FW = W - COL_ROT - COL_PC - 16;
    const ALT_F = 34; const VAO = 18; const v0 = etapas[0][1] || 0; const MIN_F = 3 * 7.4 + 16;
    const larg = etapas.map((f) => MIN_F + (FW - MIN_F) * (v0 ? f[1] / v0 : 0));
    const H = etapas.length * ALT_F + (etapas.length - 1) * VAO; const c = COL_ROT + 8 + FW / 2;
    let s = '<svg class="graf funil-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Funil do lance ao pagamento">';
    etapas.forEach((f, i) => {
      const y = i * (ALT_F + VAO); const meio = y + ALT_F / 2 + 4.5;
      const wt = larg[i]; const wb = i < etapas.length - 1 ? larg[i + 1] : Math.max(MIN_F, larg[i] * 0.94);
      const pts = [[c - wt / 2, y], [c + wt / 2, y], [c + wb / 2, y + ALT_F], [c - wb / 2, y + ALT_F]]
        .map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      const pcTot = v0 ? pc(f[1] / v0) : '—'; const ant = i > 0 ? etapas[i - 1][1] : null; const tn = nf(f[1]);
      const cabe = Math.min(wt, wb) >= tn.length * 7.4 + 14;
      s += '<text class="f-rot" x="0" y="' + meio + '">' + esc(f[0]) + '</text>' +
        '<polygon class="f-forma' + (F.et === f[0] ? ' sel' : F.et ? ' apagado' : '') + '" points="' + pts + '"' + atr('et', i ? f[0] : '') + ' aria-label="' + esc(f[0] + ': ' + tn) + '" data-dica="' +
        esc('<b>' + esc(f[0]) + '</b><br>' + tn + ' veículos · ' + pcTot + ' dos com lance' +
          (i ? '<br>' + (ant ? pc(f[1] / ant) : '—') + ' da etapa anterior' : '')) + '"/>' +
        (cabe ? '<text class="f-txt" x="' + c + '" y="' + meio + '" text-anchor="middle">' + tn + '</text>'
          : '<text class="f-txt" x="' + (c + Math.max(wt, wb) / 2 + 6).toFixed(1) + '" y="' + meio + '">' + tn + '</text>') +
        '<text class="f-pc" x="' + W + '" y="' + meio + '" text-anchor="end">' + pcTot + '</text>';
      if (i < etapas.length - 1) {
        s += '<text class="f-conv" x="' + c + '" y="' + (y + ALT_F + VAO / 2 + 4) + '" text-anchor="middle">↓ ' +
          (etapas[i][1] ? pc(etapas[i + 1][1] / etapas[i][1]) : '—') + '</text>';
      }
    });
    alvo.innerHTML = s + '</svg>';
  }

  /* ── barra empilhada por comitente (aprovação ou pagamento) ── */
  function pilhas(alvo, lista, cats, cls, chave, total, dicaExtra, valorTxt) {
    const ls = lista.filter((x) => x[total] > 0);
    const cor = cats.indexOf(F[chave]) >= 0 ? F[chave] : '';
    alvo.innerHTML = ls.map((x) => {
      const seg = cats.map((k) => (x[chave][k] ? '<i class="' + cls[k] + (cor && cor !== k ? ' fraco' : '') + '" data-seg="' + chave + '" data-cat="' + esc(k) + '" style="width:' +
        (100 * x[chave][k] / x[total]).toFixed(2) + '%"></i>' : '')).join('');
      const d = '<b>' + esc(x.cm) + '</b><br>' + cats.filter((k) => x[chave][k]).map((k) => '<span class="amostra ' + cls[k] + '"></span>' + k + ': ' +
        nf(x[chave][k]) + ' (' + pc(x[chave][k] / x[total]) + ')').join('<br>') + dicaExtra(x);
      return '<li' + apagado('cm', x.cm) + atr('cm', x.cm) + ' data-dica="' + esc(d) + '"><span class="nome">' + esc(x.cm) + (x.sem_baixa && chave === 'pg' ? ' <span class="tag atencao mini">sem baixa</span>' : '') +
        '<span class="sub dim">' + nf(x[total]) + (chave === 'pg' ? (x[total] === 1 ? ' venda' : ' vendas') : ' com lance') + '</span>' +
        '</span><span class="pilha">' + seg + '</span><span class="val num">' + valorTxt(x) + '</span></li>';
    }).join('') || '<li class="dim">Nenhum veículo neste recorte.</li>';
  }

  /* ── lista com barra (faixas de tempo, motivos, consultores) ── */
  function barras(alvo, itens, vazio, k) {
    const max = Math.max(1, ...itens.map((x) => x.n));
    alvo.innerHTML = itens.map((x, i) => '<li' + apagado(k, x.val) + atr(k, x.val) + ' data-dica="' + esc(x.dica) + '">' +
      '<span class="pos num">' + (x.pos === false ? '' : i + 1) + '</span><span><span class="nome">' + esc(x.nome) + '</span>' +
      '<span class="barra">' + (x.segs || [['', x.n]]).map((s) => '<i class="' + s[0] + '" style="width:' + (100 * s[1] / max).toFixed(1) + '%"></i>').join('') +
      '</span></span><span class="val num">' + nf(x.n) + '<span class="sub dim">' + esc(x.sub) + '</span></span></li>').join('') ||
      '<li class="dim">' + vazio + '</li>';
  }

  /* ── tabela ── */
  const COLS = [
    { k: 'd', t: 'Evento', v: (x) => EV[x.ev].d + ' ' + x.cm + ' ' + x.ev },
    { k: 'pl', t: 'Veículo', v: (x) => x.pl },
    { k: 'rz', t: 'Comprador', v: (x) => (x.rz || '').toLowerCase() },
    { k: 'vl', t: 'Oferta vencedora', n: true, v: (x) => x.vl || 0 },
    { k: 'ap', t: 'Aprovação', v: (x) => x.ap },
    { k: 'pg', t: 'Pagamento', v: (x) => x.pg || '~' },
    { k: 'mc', t: 'Cancelamento', v: (x) => x.mc || '~' },
    { k: 'cn', t: 'Consultor', v: (x) => (x.cn || '~') }
  ];
  const casa = (x) => (!busca || [x.pl, x.ve, x.rz, x.cj, EV[x.ev].en, x.cm, x.id, x.an, x.mt, nomeCons(x.cn), x.mn ? x.mn.obs + ' ' + x.mn.quem : '', x.cx ? x.cx.so + ' ' + x.cx.quem : '']
      .join(' ').toLowerCase().indexOf(busca) >= 0);
  function filtradas() {
    const c = COLS.find((x) => x.k === ordem.k);
    return R.linhas.filter(casa).slice().sort((a, b) => {
      const va = c.v(a); const vb = c.v(b);
      return (va < vb ? -1 : va > vb ? 1 : a.id - b.id) * ordem.dir;
    });
  }
  const ST = { 1: 'Ativo', 2: 'Aguardando pagamento', 3: 'Aguardando confirmação de pagamento', 7: 'Vendido', 8: 'Suspenso',
    9: 'Em análise do comprador', 13: 'Em análise do vendedor', 14: 'Vendedor rejeitou', 15: 'Comprador rejeitou', 18: 'Venda cancelada' };
  const anexosTxt = (n) => nf(n) + (n === 1 ? ' anexo' : ' anexos');
  function pagamentoCel(x) {
    if (!x.pg) return '<span class="dim">—</span>';
    let sub = '';
    if (x.pg === 'Pago') sub = x.dp !== null ? 'em ' + tempoD(x.dp) : 'sem data de pagamento';
    else if (x.pg === 'Cancelada') sub = x.cp ? 'depois de paga' : x.dc !== null ? 'em ' + tempoD(x.dc) : '';
    else sub = x.da !== null ? 'há ' + tempoD(x.da) : '';
    const botao = '<button class="botao mini" type="button" data-abre="pg">Pagamento</button>';
    if (x.mn) {
      const d = '<b>Pagamento manual</b><br>' + esc(x.mn.pg) + ' · ' + esc(dataHoraBr(x.mn.em)) +
        (x.mn.quem ? ' · ' + esc(x.mn.quem) : '') + (x.mn.obs ? '<br>' + esc(x.mn.obs) : '') + '<br>No banco: ' + esc(x.bd.pg);
      return '<span class="tag ' + CL_PG[x.pg] + '" tabindex="0" data-dica="' + esc(d) + '">' + esc(x.pg) + '</span>' +
        '<span class="tag mini manual">manual</span><span class="sub dim">' + esc(sub ? sub + ' · ' : '') + 'banco: ' + esc(x.bd.pg) + '</span>' + botao;
    }
    return '<span class="tag ' + CL_PG[x.pg] + '">' + esc(x.pg) + '</span><span class="sub dim">' + esc(sub) + '</span>' + botao;
  }
  function cancelamentoCel(x) {
    if (!x.pg) return '<span class="dim">—</span>';
    const botao = '<button class="botao mini" type="button" data-abre="cx">Cancelamento</button>';
    if (!x.cx) return (x.mc ? '<span>' + esc(x.mc) + '</span><span class="sub dim">' + esc(x.mt) + '</span>' : '<span class="dim">—</span><br>') + botao;
    const c = x.cx;
    const d = '<b>Cancelamento lançado</b><br>' + esc(dataHoraBr(c.em)) + (c.quem ? ' · ' + esc(c.quem) : '') +
      (c.ds ? '<br>' + esc(c.ds.length > 200 ? c.ds.slice(0, 200) + '…' : c.ds) : '') +
      (c.ax.length ? '<br>' + c.ax.map((a) => esc(a.nome)).join('<br>') : '') + '<br>No banco: ' + esc(x.bd.pg) + (x.bd.mc ? ' · ' + esc(x.bd.mc) : '');
    return '<span tabindex="0" class="com-dica" data-dica="' + esc(d) + '">' + esc(c.mo) + '</span><span class="tag mini manual">manual</span>' +
      '<span class="sub dim">pedido em ' + esc(dataBr(c.dt)) + ' · ' + esc(c.so) + (c.ax.length ? ' · ' + anexosTxt(c.ax.length) : '') + '</span>' + botao;
  }
  function tabela() {
    const ls = filtradas();
    $('#n-tab').textContent = nf(ls.length) + (ls.length === 1 ? ' negociação' : ' negociações');
    $('#t-cab').innerHTML = '<tr>' + COLS.map((c) => '<th' + (c.n ? ' class="n"' : '') + '><button class="ord' + (ordem.k === c.k ? ' at' : '') +
      '" type="button" data-k="' + c.k + '">' + esc(c.t) + '<span class="seta-ord">' + (ordem.k === c.k ? (ordem.dir > 0 ? '▲' : '▼') : '') +
      '</span></button></th>').join('') + '</tr>';
    $('#t-corpo').innerHTML = ls.slice(0, mostra).map((x) => {
      const e = EV[x.ev];
      return '<tr data-id="' + esc(x.id) + '"><td><span class="forte sem-quebra">' + esc(x.cm) + '</span><span class="sub dim">' + dataBr(e.d).slice(0, 5) + ' · ' + esc(e.en) + '</span></td>' +
        '<td class="sem-quebra">' +
        '<span class="forte">' + esc(placaFmt(x.pl)) + '</span><span class="sub dim">' + esc(x.ve) + '</span>' +
        '<span class="sub dim">anúncio ' + x.an + '</span></td>' +
        '<td><span>' + esc(x.rz || '—') + '</span><span class="sub dim">' + esc(cnpjFmt(x.cj)) + '</span></td>' +
        '<td class="n">' + brl(x.vl) + '</td>' +
        '<td><span class="tag ' + CL_AP[x.ap] + '">' + esc(x.ap) + '</span><span class="sub dim">' +
        esc(x.ha !== null ? 'em ' + tempoH(x.ha) : (ST[x.st] || '')) + '</span></td>' +
        '<td>' + pagamentoCel(x) + '</td>' +
        '<td>' + cancelamentoCel(x) + '</td>' +
        '<td class="sem-quebra">' + (x.rz || x.cj ? esc(nomeCons(x.cn)) : '<span class="dim">—</span>') + '</td></tr>';
    }).join('') || '<tr><td colspan="' + COLS.length + '" class="dim">Nenhuma negociação neste recorte.</td></tr>';
    const resta = ls.length - mostra;
    $('#mais').hidden = resta <= 0;
    $('#mais').textContent = 'Mostrar mais ' + nf(Math.min(100, resta)) + ' de ' + nf(resta);
  }
  $('#t-cab').addEventListener('click', (ev) => {
    const b = ev.target.closest ? ev.target.closest('button[data-k]') : null;
    if (!b) return;
    const k = b.getAttribute('data-k'); const c = COLS.find((x) => x.k === k);
    if (ordem.k === k) ordem.dir = -ordem.dir; else ordem = { k: k, dir: c.n ? -1 : 1 };
    tabela();
  });
  $('#busca').addEventListener('input', (ev) => { busca = ev.target.value.trim().toLowerCase(); mostra = 100; tabela(); });
  $('#mais').addEventListener('click', () => { mostra += 100; tabela(); });

  /* ── exportar ── */
  if (!trava()) $('#exporta').addEventListener('click', () => {
    const cab = ['Comitente', 'Data do evento', 'Evento', 'Negociação', 'Anúncio', 'Placa', 'Veículo', 'Comprador', 'CNPJ', 'Consultor',
      'Oferta vencedora', 'Status no sistema', 'Aprovação', 'Horas até aprovar', 'Pagamento', 'Dias até pagar', 'Dias em aberto',
      'Dias até cancelar', 'Cancelada depois de paga', 'Motivo do cancelamento', 'Motivo registrado',
      'Pagamento no banco', 'Motivo no banco', 'Pagamento manual em', 'Pagamento manual por', 'Observação do pagamento manual',
      'Cancelamento: data da solicitação', 'Cancelamento: solicitante', 'Segmento', 'Valor da taxa', 'Cancelamento: descrição', 'Cancelamento: anexos',
      'Cancelamento lançado em', 'Cancelamento lançado por'];
    const q = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return s.indexOf(';') >= 0 || s.indexOf('"') >= 0 || s.indexOf(String.fromCharCode(10)) >= 0 ? '"' + s.split('"').join('""') + '"' : s;
    };
    const dec = (n) => (n === null || n === undefined ? '' : nf(n, 1));
    const ls = filtradas();
    const out = [cab.map(q).join(';')].concat(ls.map((x) => [x.cm, dataHoraBr(EV[x.ev].d), EV[x.ev].en, x.id, x.an, placaFmt(x.pl), x.ve,
      x.rz, cnpjFmt(x.cj), x.rz || x.cj ? nomeCons(x.cn) : '', brlc(x.vl), ST[x.st] || x.st, x.ap, dec(x.ha), x.pg, dec(x.dp), dec(x.da),
      dec(x.dc), x.pg === 'Cancelada' ? (x.cp ? 'Sim' : 'Não') : '', x.mc, x.mt,
      x.bd ? x.bd.pg : x.pg, x.bd ? x.bd.mc : x.mc, x.mn ? dataHoraBr(x.mn.em) : '', x.mn ? x.mn.quem : '', x.mn ? x.mn.obs : ''].concat(x.cx
      ? [dataBr(x.cx.dt), x.cx.so, x.cx.sg, brlc(x.cx.tx), x.cx.ds, x.cx.ax.map((a) => a.nome).join(', '), dataHoraBr(x.cx.em), x.cx.quem]
      : ['', '', x.sg || '', brlc(taxaBanco(x)), '', '', '', '']).map(q).join(';')));
    const url = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + out.join(String.fromCharCode(13, 10))], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'resultados-comitentes-' + D.agora.slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  /* ── as duas janelas da venda (24/12), cada uma com o seu botão na linha da tabela: Pagamento (POST ./resultados-salvar)
     e Cancelamento (POST ./resultados-cancelar, com os anexos). O n8n guarda cada uma na sua Data Table e o histórico
     das duas com a data e o usuário. ── */
  let aberta = null; let tempo = null; let janela = '';
  let anexos = { ficam: [], novos: [] }; let antesCx = '';
  function veu(sim) { $('#veu').hidden = !sim; }
  function fechaJanelas() {
    if (tempo) { painelTempo(false); return; }
    if (!$('#edicao') || !podeSair()) return;
    $('#edicao').className = 'edicao'; $('#cancelar').className = 'edicao'; $('#senha').className = 'senha'; veu(false); aberta = null;
  }
  /* ── histórico das edições manuais da negociação (24/12): POST ./resultados-historico, só quando alguém abre. Fechar
     (Esc, ×, fora) volta à janela da negociação, com o que estava digitado ── */
  function painelTempo(abre) {
    $('#tempo').className = abre ? 'tempo aberta' : 'tempo';
    if (!abre) { tempo = null; if (aberta) $(janela === 'cx' ? '#cx-tempo' : '#ed-tempo').focus({ preventScroll: true }); }
  }
  function mudou(antes, depois) {
    if (antes === depois) return esc(depois || '—');
    return '<span class="dim">' + esc(antes || '—') + ' →</span><br>' + esc(depois || '—');
  }
  function historico() {
    const l = aberta;
    if (!l) return;
    const pedido = tempo = { neg: String(l.id) };
    const base = placaFmt(l.pl) + ' · negociação ' + l.id;
    const aviso = (t, tipo) => { $('#tp-msg').textContent = t; $('#tp-msg').className = 'msg ' + tipo; };
    $('#tp-sub').textContent = base; $('#tp-tab').hidden = true; aviso('Buscando o histórico…', 'dim');
    painelTempo(true); $('#fecha-tempo').focus({ preventScroll: true });
    fetch('./resultados-historico', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' }, body: JSON.stringify({ neg: pedido.neg })
    }).then((res) => {
      if (res.status === 401) { sairDaTela('Sua sessão terminou. Entre de novo com o seu usuário e a sua senha.', false); return null; }
      if (!res.ok) throw new Error('erro ' + res.status);
      return res.json();
    }).then((j) => {
      if (!j || tempo !== pedido) return; /* fechou, ou abriu outra, enquanto buscava */
      const n = j.itens.length;
      $('#tp-sub').textContent = base + ' · ' + nf(n) + (n === 1 ? ' edição' : ' edições');
      $('#tp-corpo').innerHTML = j.itens.map((h) => '<tr><td class="sem-quebra">' + esc(dataHoraBr(h.em)) + '</td><td>' + esc(h.quem || '—') +
        '</td><td class="sem-quebra">' + esc(h.acao) + '</td><td>' + mudou(h.pg_antes, h.pg) + '</td><td>' + mudou(h.mc_antes, h.mc) + '</td><td>' +
        esc(h.obs || '—') + '</td></tr>').join('');
      $('#tp-tab').hidden = !n;
      aviso(n ? '' : 'Nenhuma edição manual nesta negociação.', 'dim');
    }).catch((e) => {
      if (tempo === pedido) aviso('Não foi possível buscar o histórico (' + e.message + '). Tente de novo.', 'neg');
    });
  }
  function msgEd(t, tipo) { const m = $('#ed-msg'); m.textContent = t; m.className = 'msg' + (tipo ? ' ' + tipo : ''); }
  function bancoPg(l) { return l.bd ? l.bd.pg : l.pg; }
  function bancoMc(l) { return l.bd ? l.bd.mc : l.mc; }
  function infoLinha(rot, val) { return '<div><dt>' + esc(rot) + '</dt><dd>' + val + '</dd></div>'; }
  function motivoBanco(l) {
    const mt = l.bd ? l.bd.mt : l.mt;
    return bancoPg(l) !== 'Cancelada' ? '' : infoLinha('Motivo no banco', esc(bancoMc(l) || 'Sem motivo registrado') + (mt ? '<br><span class="dim">' + esc(mt) + '</span>' : ''));
  }
  function infoVenda(l) {
    return infoLinha('Veículo', esc(placaFmt(l.pl)) + (l.ve ? ' · ' + esc(l.ve) : '')) +
      infoLinha('Anúncio', esc(l.an) + ' · negociação ' + esc(l.id)) +
      infoLinha('Comitente', esc(l.cm)) +
      infoLinha('Comprador', esc(l.rz || '—') + (l.cj ? '<br><span class="dim">' + esc(cnpjFmt(l.cj)) + '</span>' : '')) +
      infoLinha('Consultor responsável', l.rz || l.cj ? esc(nomeCons(l.cn)) : '—') +
      infoLinha('Valor da venda', brl(l.vl)) +
      infoLinha('Evento', esc(dataBr(EV[l.ev].d)) + ' · ' + esc(EV[l.ev].en));
  }
  function envia(rota, corpo) {
    return fetch('./resultados-' + rota, {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' }, body: JSON.stringify(corpo)
    }).then((res) => res.text().then((t) => { let j = null; try { j = JSON.parse(t); } catch (x) { j = null; } return { st: res.status, j: j || {} }; }));
  }
  function gravou(j, onde) {
    if (j.registro) D[onde][String(j.neg)] = j.registro; else delete D[onde][String(j.neg)];
    aplicaManual(D); render();
    aberta = D.linhas.find((y) => String(y.id) === String(j.neg)) || aberta;
  }
  function abre(id, qual) {
    const l = D.linhas.find((x) => String(x.id) === String(id));
    if (!l || !l.pg) return;
    $('#senha').className = 'senha'; $('#edicao').className = 'edicao'; $('#cancelar').className = 'edicao';
    aberta = l; janela = qual;
    if (qual === 'cx') { msgCx(''); desenhaCancelamento(); } else { msgEd(''); desenhaJanela(); }
    $(qual === 'cx' ? '#cancelar' : '#edicao').className = 'edicao aberta'; veu(true);
    setTimeout(() => { $(qual === 'cx' ? '#cx-data' : '#ed-pg').focus(); }, 50);
  }

  /* ── pagamento ── */
  function desenhaJanela() {
    const l = aberta;
    $('#ed-info').innerHTML = infoVenda(l) +
      infoLinha('Aprovação', esc(l.ap) + (l.ha !== null ? ' · em ' + esc(tempoH(l.ha)) : '')) +
      infoLinha('Status no sistema', esc(ST[l.st] || l.st)) +
      infoLinha('Pagamento no banco', esc(bancoPg(l))) + motivoBanco(l);
    $('#ed-voltar').hidden = !l.mn;
    $('#ed-pg').innerHTML = '<option value="">Do banco: ' + esc(bancoPg(l)) + '</option>' +
      R.PG.filter((p) => p !== 'Cancelada').map((p) => '<option value="' + esc(p) + '">' + esc(p) + '</option>').join('');
    $('#ed-pg').value = l.mn ? l.mn.pg : '';
    $('#ed-obs').value = l.mn ? l.mn.obs : '';
    $('#ed-aviso').hidden = !l.cx;
    const ro = !D.eu.pode_gravar;
    ['#ed-pg', '#ed-obs', '#ed-salvar', '#ed-voltar'].forEach((s) => { $(s).disabled = ro; });
    $('#ed-ro').hidden = !ro;
    $('#ed-hist').textContent = l.mn ? 'Último pagamento manual: ' + dataHoraBr(l.mn.em) + (l.mn.quem ? ' por ' + l.mn.quem : '') + '.' : '';
  }
  function grava(voltar) {
    const l = aberta;
    if (!l) return;
    const pg = voltar ? '' : $('#ed-pg').value;
    const obs = voltar ? '' : $('#ed-obs').value.trim();
    if (!pg && !l.mn) { msgEd('Nada a gravar: escolha um pagamento diferente do banco.', 'neg'); return; }
    if (obs.length > 200) { msgEd('A observação passa de 200 caracteres.', 'neg'); return; }
    ['#ed-salvar', '#ed-voltar'].forEach((s) => { $(s).disabled = true; });
    msgEd('Gravando no n8n…');
    envia('salvar', { neg: String(l.id), placa: l.pl, comitente: l.cm, pagamento: pg, obs: obs, voltar: !pg, pg_banco: bancoPg(l) })
      .then((x) => {
        const j = x.j;
        if (x.st === 200 && j.ok) {
          gravou(j, 'manual');
          if (janela === 'pg' && aberta && String(aberta.id) === String(j.neg)) {
            desenhaJanela(); msgEd(j.registro ? 'Gravado às ' + dataHoraBr(j.registro.em).slice(11) + '.' : 'Voltou ao banco.', 'pos');
          }
        } else if (x.st === 401) sairDaTela('Sua sessão terminou e nada foi gravado. Entre de novo com o seu usuário e a sua senha.', false);
        else msgEd(j.mensagem || ('O n8n não gravou (erro ' + x.st + ').'), 'neg');
      })
      .catch(() => msgEd('Sem conexão com o n8n. Nada foi gravado; tente de novo.', 'neg'))
      .then(() => { if (D.eu.pode_gravar && $('#ed-salvar')) ['#ed-salvar', '#ed-voltar'].forEach((s) => { $(s).disabled = false; }); });
  }

  /* ── cancelamento ── */
  const TIPOS = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'eml', 'msg'];
  const MB = 1024 * 1024;
  let gravandoCx = false;
  function msgCx(t, tipo) { const m = $('#cx-msg'); m.textContent = t; m.className = 'msg' + (tipo ? ' ' + tipo : ''); }
  const tamTxt = (n) => (n >= MB ? nf(n / MB, 1) + ' MB' : nf(Math.max(1, Math.round(n / 1024))) + ' KB');
  /* "1.234,56" e "1234.56" → 1234.56; vazio → ''; o que não é número → NaN */
  function lerValor(s) {
    let t = String(s || '').split('R$').join('').split(' ').join('').trim();
    if (!t) return '';
    if (t.indexOf(',') >= 0 || /^[0-9]{1,3}([.][0-9]{3})+$/.test(t)) t = t.split('.').join('').replace(',', '.');
    return /^[0-9]+([.][0-9]{1,2})?$/.test(t) ? Number(t) : NaN;
  }
  /* a do comprador; sem ela, a do comitente */
  function taxaBanco(l) { return l.tx !== null && l.tx !== undefined ? l.tx : l.tv; }
  function fotoCx() {
    return JSON.stringify([['#cx-data', '#cx-so', '#cx-sg', '#cx-tx', '#cx-mo', '#cx-ds'].map((s) => $(s).value), anexos.ficam.map((a) => a.id), anexos.novos.map((a) => a.nome)]);
  }
  function podeSair() {
    if (janela !== 'cx' || $('#cancelar').className.indexOf('aberta') < 0) return true;
    if (gravandoCx) { msgCx('Gravando no n8n… espere terminar.'); return false; }
    return !D.eu.pode_gravar || fotoCx() === antesCx || window.confirm('O cancelamento tem alterações que não foram salvas. Fechar mesmo assim?');
  }
  function mostraDescricao() {
    const outros = $('#cx-mo').value === 'Outros';
    $('#cx-ds-rot').textContent = outros ? 'Descrição (obrigatória)' : 'Descrição';
    $('#cx-ds').placeholder = outros ? 'Descreva o motivo…' : 'Detalhes do pedido…';
  }
  function desenhaAnexos() {
    const ro = !D.eu.pode_gravar;
    $('#cx-lista').innerHTML = anexos.ficam.map((a) => '<li><button class="link" type="button" data-baixa="' + esc(a.id) + '">' + esc(a.nome) + '</button> <span class="dim">' +
      tamTxt(a.tam) + '</span>' + (ro ? '' : '<button class="fechar" type="button" data-tira-anexo="' + esc(a.id) + '" aria-label="Tirar ' + esc(a.nome) + '">×</button>') + '</li>').join('') +
      anexos.novos.map((a, i) => '<li><span>' + esc(a.nome) + '</span> <span class="dim">' + tamTxt(a.arq.size) + ' · novo</span>' +
        '<button class="fechar" type="button" data-tira-novo="' + i + '" aria-label="Tirar ' + esc(a.nome) + '">×</button></li>').join('');
  }
  function juntaArquivos(lista) {
    const erros = [];
    Array.prototype.forEach.call(lista, (f) => {
      const ext = f.name.indexOf('.') > 0 ? f.name.split('.').pop().toLowerCase() : '';
      const soma = anexos.novos.reduce((s, a) => s + a.arq.size, 0);
      if (TIPOS.indexOf(ext) < 0) erros.push(f.name + ': só PDF, imagem (PNG, JPG, GIF, WEBP) ou e-mail (EML, MSG).');
      else if (!f.size) erros.push(f.name + ': o arquivo está vazio.');
      else if (soma + f.size > 8 * MB) erros.push(f.name + ': os anexos novos passam de 8 MB por gravação.');
      else if (anexos.ficam.length + anexos.novos.length >= 10) erros.push(f.name + ': são até 10 anexos.');
      else anexos.novos.push({ nome: f.name, arq: f });
    });
    msgCx(erros.join(' '), 'neg'); desenhaAnexos();
  }
  function hoje() { return new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); }
  function desenhaCancelamento() {
    const l = aberta; const c = l.cx;
    $('#cx-info').innerHTML = infoVenda(l) + infoLinha('Pagamento no banco', esc(bancoPg(l))) + motivoBanco(l);
    $('#cx-mo').innerHTML = '<option value="">Escolha o motivo</option>' + R.MO.map((m) => '<option value="' + esc(m) + '">' + esc(m === 'Outros' ? 'Outros (descreva)' : m) + '</option>').join('');
    $('#cx-data').max = hoje();
    $('#cx-data').value = c ? c.dt : hoje();
    $('#cx-so').value = c ? c.so : '';
    $('#cx-sg').value = c ? c.sg : l.sg || '';
    const tx = c ? c.tx : taxaBanco(l);
    const lados = [['comprador', l.tx], ['comitente', l.tv]].filter((x) => x[1] !== null && x[1] !== undefined);
    $('#cx-tx-banco').textContent = lados.length ? 'No banco: ' + lados.map((x) => x[0] + ' R$ ' + brlc(x[1])).join(' · ') : 'Sem taxa no banco';
    $('#cx-tx').value = tx === null || tx === undefined ? '' : brlc(tx);
    $('#cx-mo').value = c ? c.mo : '';
    $('#cx-ds').value = c ? c.ds : '';
    anexos = { ficam: c ? c.ax.slice() : [], novos: [] };
    mostraDescricao(); desenhaAnexos();
    const ro = !D.eu.pode_gravar;
    ['#cx-data', '#cx-so', '#cx-sg', '#cx-tx', '#cx-mo', '#cx-ds', '#cx-arq', '#cx-salvar', '#cx-desfazer'].forEach((s) => { $(s).disabled = ro; });
    $('#cx-ro').hidden = !ro; $('#cx-solta').hidden = ro; $('#cx-desfazer').hidden = !c;
    $('#cx-salvar').textContent = c ? 'Salvar alterações' : 'Registrar cancelamento';
    $('#cx-hist').textContent = c ? 'Último lançamento: ' + dataHoraBr(c.em) + (c.quem ? ' por ' + c.quem : '') + '.' : '';
    antesCx = fotoCx();
  }
  function lerArquivo(a) {
    return new Promise((ok, erro) => {
      const l = new FileReader();
      l.onload = () => ok({ nome: a.nome, b64: String(l.result).split(',').pop() });
      l.onerror = () => erro(new Error('leitura')); l.readAsDataURL(a.arq);
    });
  }
  function mandaCancelamento(corpoP, feito) {
    gravandoCx = true;
    ['#cx-salvar', '#cx-desfazer'].forEach((s) => { $(s).disabled = true; });
    msgCx('Gravando no n8n…');
    corpoP.then((corpo) => envia('cancelar', corpo)).then((x) => {
      const j = x.j;
      gravandoCx = false;
      if (x.st === 200 && j.ok) { gravou(j, 'cancel'); desenhaCancelamento(); msgCx(feito(j), 'pos'); }
      else if (x.st === 401) sairDaTela('Sua sessão terminou e nada foi gravado. Entre de novo com o seu usuário e a sua senha.', false);
      else msgCx(j.mensagem || ('O n8n não gravou (erro ' + x.st + ').'), 'neg');
    }).catch((e) => msgCx(e && e.message === 'leitura' ? 'Não foi possível ler um dos anexos. Nada foi gravado.'
      : 'Sem conexão com o n8n. Reabra a página para ver se o cancelamento foi gravado antes de tentar de novo.', 'neg'))
      .then(() => { gravandoCx = false; if (D.eu.pode_gravar && $('#cx-salvar')) ['#cx-salvar', '#cx-desfazer'].forEach((s) => { $(s).disabled = false; }); });
  }
  function gravaCancelamento() {
    const l = aberta; const v = (s) => $(s).value.trim();
    const falta = (s, t) => { msgCx(t, 'neg'); $(s).focus(); };
    const taxa = lerValor(v('#cx-tx'));
    if (!v('#cx-data') || v('#cx-data') > hoje()) return falta('#cx-data', 'Informe a data da solicitação, até hoje.');
    if (!v('#cx-so')) return falta('#cx-so', 'Informe o solicitante.');
    if (!v('#cx-sg')) return falta('#cx-sg', 'Escolha o segmento.');
    if (taxa !== taxa) return falta('#cx-tx', 'Valor da taxa inválido. Use o formato 1.234,56.');
    if (!v('#cx-mo')) return falta('#cx-mo', 'Escolha o motivo do cancelamento.');
    if (v('#cx-mo') === 'Outros' && !v('#cx-ds')) return falta('#cx-ds', 'No motivo Outros, descreva o que aconteceu.');
    const corpo = { neg: String(l.id), placa: l.pl, veiculo: l.ve, anuncio: String(l.an), comitente: l.cm, comprador: l.rz, cnpj: l.cj,
      consultor: l.rz || l.cj ? nomeCons(l.cn) : '', valor: l.vl, data: v('#cx-data'), solicitante: v('#cx-so'), segmento: v('#cx-sg'), taxa: taxa,
      motivo: v('#cx-mo'), descricao: v('#cx-ds'), manter: anexos.ficam.map((a) => a.id), pg_antes: l.pg, mc_antes: l.mc };
    mandaCancelamento(Promise.all(anexos.novos.map(lerArquivo)).then((n) => { corpo.novos = n; return corpo; }),
      (j) => 'Gravado às ' + dataHoraBr(j.registro.em).slice(11) + (j.registro.ax.length ? ', com ' + anexosTxt(j.registro.ax.length) : '') + '.');
  }
  function desfazCancelamento() {
    const l = aberta;
    if (!window.confirm('Desfazer o cancelamento lançado? A venda volta ao que era antes dele.')) return;
    const pg = l.mn ? l.mn.pg : l.bd.pg;
    mandaCancelamento(Promise.resolve({ neg: String(l.id), desfazer: true, pg_depois: pg, mc_depois: pg === 'Cancelada' ? l.bd.mc : '' }),
      () => 'Cancelamento desfeito.');
  }
  function baixaAnexo(id) {
    const a = anexos.ficam.find((x) => x.id === id); const neg = String(aberta.id);
    if (!a) return;
    msgCx('Baixando ' + a.nome + '…');
    fetch('./resultados-anexo', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' }, body: JSON.stringify({ neg: neg, id: id })
    }).then((res) => {
      if (res.status === 401) { sairDaTela('Sua sessão terminou. Entre de novo com o seu usuário e a sua senha.', false); return null; }
      if (!res.ok) throw new Error('erro ' + res.status);
      return res.blob();
    }).then((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b); const k = document.createElement('a');
      k.href = url; k.download = a.nome; document.body.appendChild(k); k.click(); k.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000); msgCx('');
    }).catch((e) => msgCx('Não foi possível baixar o anexo (' + e.message + ').', 'neg'));
  }
  $('#t-corpo').addEventListener('click', (ev) => {
    const b = ev.target.closest ? ev.target.closest('[data-abre]') : null;
    if (b) abre(b.closest('tr').getAttribute('data-id'), b.getAttribute('data-abre'));
  });
  $('#ed-salvar').addEventListener('click', () => grava(false));
  $('#ed-voltar').addEventListener('click', () => grava(true));
  ['#ed-fechar', '#fecha-edicao', '#cx-fechar', '#fecha-cancelar'].forEach((s) => { $(s).addEventListener('click', fechaJanelas); });
  ['#ed-tempo', '#cx-tempo'].forEach((s) => { $(s).addEventListener('click', historico); });
  $('#fecha-tempo').addEventListener('click', () => painelTempo(false));
  $('#cx-mo').addEventListener('change', mostraDescricao);
  $('#cx-salvar').addEventListener('click', gravaCancelamento);
  $('#cx-desfazer').addEventListener('click', desfazCancelamento);
  $('#cx-arq').addEventListener('change', (ev) => { juntaArquivos(ev.target.files); ev.target.value = ''; });
  $('#cx-lista').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const baixa = b.getAttribute('data-baixa'); const tira = b.getAttribute('data-tira-anexo'); const novo = b.getAttribute('data-tira-novo');
    if (baixa) { baixaAnexo(baixa); return; }
    if (tira) anexos.ficam = anexos.ficam.filter((a) => a.id !== tira);
    if (novo !== null) anexos.novos.splice(Number(novo), 1);
    desenhaAnexos();
  });
  ['dragover', 'dragleave', 'drop'].forEach((t) => $('#cx-solta').addEventListener(t, (ev) => {
    ev.preventDefault(); $('#cx-solta').className = t === 'dragover' ? 'solta sobre' : 'solta';
    if (t === 'drop' && D.eu.pode_gravar) juntaArquivos(ev.dataTransfer.files);
  }));

  /* ── a conta: nome no topo, trocar a senha (POST ./resultados-senha) e trocar de usuário (como na Carteira) ── */
  const REGRAS_SENHA = {
    tam: (n) => n.length >= 8 && n.length <= 64,
    mix: (n) => /[A-Za-zÀ-ÿ]/.test(n) && /[0-9]/.test(n),
    usu: (n) => !!n && n.toLowerCase().indexOf(String(D.eu.usuario || '').toLowerCase()) < 0,
    dif: (n, a) => !!n && n !== a,
    igual: (n, a, c) => !!n && n === c
  };
  function regrasSenha() {
    const a = $('#s-atual').value; const n = $('#s-nova').value; const c = $('#s-confirma').value; let tudo = !!a;
    Array.prototype.forEach.call(document.querySelectorAll('#s-regras li'), (li) => {
      const ok = REGRAS_SENHA[li.getAttribute('data-r')](n, a, c);
      li.className = ok ? 'ok' : ''; if (!ok) tudo = false;
    });
    return tudo;
  }
  function msgSenha(t, cls) { $('#s-msg').textContent = t; $('#s-msg').className = 'msg' + (cls ? ' ' + cls : ''); }
  function mostrarSenhas(sim) {
    ['#s-atual', '#s-nova', '#s-confirma'].forEach((s) => { $(s).type = sim ? 'text' : 'password'; });
    $('#s-mostrar').checked = sim;
  }
  function painelSenha(abre) {
    if (abre) {
      $('#edicao').className = 'edicao'; $('#cancelar').className = 'edicao'; aberta = null;
      $('#senha-form').reset(); $('#s-usuario').value = D.eu.usuario || '';
      $('#senha-form').hidden = false; $('#s-feito').hidden = true; msgSenha('');
      mostrarSenhas(false); regrasSenha();
    }
    $('#senha').className = abre ? 'senha aberta' : 'senha'; veu(abre);
    if (abre) setTimeout(() => { $('#s-atual').focus(); }, 50);
  }
  function trocarSenha(e) {
    e.preventDefault();
    const a = $('#s-atual').value; const n = $('#s-nova').value; const c = $('#s-confirma').value;
    if (!a) { msgSenha('Digite a senha atual.', 'neg'); return; }
    if (n !== n.trim()) { msgSenha('A senha nova não pode começar nem terminar com espaço.', 'neg'); return; }
    if (!regrasSenha()) { msgSenha('A senha nova ainda não cumpre as regras marcadas com ○.', 'neg'); return; }
    const b = $('#s-salvar');
    b.disabled = true; b.textContent = 'Trocando…'; msgSenha('');
    fetch('./resultados-senha', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' }, body: JSON.stringify({ atual: a, nova: n, confirma: c })
    }).then((res) => res.text().then((t) => { let j = null; try { j = JSON.parse(t); } catch (x) { j = null; } return { st: res.status, j: j }; }))
      .then((x) => {
        const j = x.j || {};
        if (x.st === 200 && j.ok) { $('#senha-form').reset(); $('#senha-form').hidden = true; $('#s-feito').hidden = false; }
        else if (x.st === 401) sairDaTela('Sua sessão terminou e a senha não foi trocada. Entre de novo com o seu usuário e a sua senha.', false);
        else msgSenha(j.mensagem || ('Não foi possível trocar a senha (erro ' + x.st + ').'), 'neg');
      })
      .catch(() => msgSenha('Sem conexão com o n8n. A senha não foi trocada; tente de novo.', 'neg'))
      .then(() => { b.disabled = false; b.textContent = 'Trocar a senha'; });
  }
  /* trocar de usuário: o login só existe na memória (window.__AUTH__); recarregar volta à tela de login */
  function trocarUsuario() { sairDaTela('Saindo…', true); }
  /* Sem sessão, nada de dado na tela (22/12): antes de sair (Trocar de usuário, Entrar de novo) ou quando o n8n
     responde 401, a página troca todo o conteúdo por um aviso, esvazia os dados e esquece o login. */
  function sairDaTela(texto, recarregar) {
    window.__AUTH__ = null;
    D.linhas = []; D.eventos = []; D.manual = {}; D.cancel = {}; D.eu = { usuario: '', nome: '', pode_gravar: false, consultor: '' };
    document.title = 'Painel de Resultados';
    document.body.innerHTML = '<main class="saida"><h1>Painel de Resultados</h1><p class="dim">' + texto + '</p>' +
      (recarregar ? '' : '<p><button class="botao prim" type="button" id="sair-entrar">Entrar</button></p>') + '</main>';
    const b = document.getElementById('sair-entrar');
    if (b) b.addEventListener('click', () => { location.replace(location.pathname); });
    if (recarregar) location.replace(location.pathname);
  }
  $('#quem').textContent = D.eu.nome || D.eu.usuario || '';
  $('#b-senha').addEventListener('click', () => painelSenha(true));
  $('#fecha-senha').addEventListener('click', () => painelSenha(false));
  $('#s-cancelar').addEventListener('click', () => painelSenha(false));
  $('#s-mostrar').addEventListener('change', () => mostrarSenhas($('#s-mostrar').checked));
  ['#s-atual', '#s-nova', '#s-confirma'].forEach((s) => { $(s).addEventListener('input', regrasSenha); });
  $('#senha-form').addEventListener('submit', trocarSenha);
  $('#s-entrar').addEventListener('click', () => { sairDaTela('Entrando de novo…', true); });
  $('#s-trocar').addEventListener('click', trocarUsuario);
  /* voltar pelo histórico também cai no login */
  window.addEventListener('pageshow', (ev) => { if (ev.persisted) sairDaTela('Saindo…', true); });
  $('#veu').addEventListener('click', fechaJanelas);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fechaJanelas(); });

  /* ── desenho ── */
  function kpiPe(el, pares) {
    el.innerHTML = pares.map((p) => '<div><dt>' + esc(p[0]) + '</dt><dd class="num">' + p[1] + '</dd></div>').join('');
  }
  function render() {
    R = calcula(D, F);
    const k = R.kpi;
    dica.hidden = true;
    etiquetas();
    [['#g-ap', 'ap'], ['#g-pg', 'pg']].forEach((g) => {
      Array.prototype.forEach.call(document.querySelectorAll(g[0] + ' [data-valor]'), (b) => {
        const val = b.getAttribute('data-valor');
        b.setAttribute('aria-pressed', String(F[g[1]] === val)); b.className = apagado(g[1], val) ? 'apagado' : '';
      });
    });
    const catPg = R.PG.indexOf(F.pg) >= 0 ? ['cm', 'pg'] : ['cm'];
    $('#k-lance').textContent = nf(k.lance);
    kpiPe($('#p-lance'), [['Eventos', nf(k.eventos)], ['Sem lance', k.sem_lance === null ? '—' : nf(k.sem_lance)]]);
    $('#k-aprov').textContent = pcDe(k.aprovados, k.lance);
    kpiPe($('#p-aprov'), [['Aguardando o comitente', nf(k.aguardando)], ['Tempo mediano', tempoH(k.horas_aprovar)]]);
    $('#k-pago').textContent = nf(k.pagos);
    kpiPe($('#p-pago'), [['Em aberto', nf(k.abertos)], ['Valor em aberto', brl(k.valor_aberto)]]);
    $('#k-canc').textContent = pcDe(k.canceladas, k.aprovados);
    kpiPe($('#p-canc'), [['Canceladas', nf(k.canceladas)], ['Valor cancelado', brl(k.valor_cancelado)]]);
    $('#n-funil').textContent = nf(k.lance) + ' com lance';
    funil($('#funil'), semOs(['et']).funil);

    $('#n-ap').textContent = nf(k.aprovados) + ' aprovados';
    pilhas($('#l-ap'), semOs(['cm', 'ap']).porCm, R.AP, CL_AP, 'ap', 'n', (x) => '<br>Aprovados: ' + nf(x.aprovados) + ' de ' + nf(x.n) + ' com lance (' + pc(x.aprovados / x.n) + ')' +
      '<br>Tempo mediano de aprovação: ' + tempoH(x.med_ha), (x) => pc(x.aprovados / x.n));

    const vend = semOs(catPg).porCm.filter((x) => x.vendas > 0);
    $('#n-pg').textContent = nf(k.aprovados) + ' aprovados';
    pilhas($('#l-pg'), vend, R.PG, CL_PG, 'pg', 'vendas', (x) => '<br>Mediana até pagar: ' + tempoD(x.med_dp) +
      (x.med_da !== null ? '<br>Mediana em aberto: ' + tempoD(x.med_da) : '') +
      (x.sem_baixa ? '<br><b>Sem baixa de pagamento no sistema</b>: as vendas ficam em aberto mesmo pagas.' : ''),
      (x) => pc((x.pg['Pago'] || 0) / x.vendas));

    $('#n-ab').textContent = nf(k.abertos) + ' em aberto';
    barras($('#l-ab'), semOs(['fx']).faixas.map((f) => ({ nome: f.fx, val: f.fx, n: f.n, pos: false, sub: brl(f.valor),
      segs: [['p-agu', f.n - f.sem_baixa], ['p-sb', f.sem_baixa]],
      dica: '<b>' + f.fx + ' desde a aprovação</b><br>' + nf(f.n) + ' vendas · ' + brl(f.valor) +
        (f.sem_baixa ? '<br>' + nf(f.sem_baixa) + ' de comitente sem baixa de pagamento no sistema' : '') })), 'Nenhuma venda em aberto.', 'fx');

    $('#n-mc').textContent = nf(k.canceladas) + ' canceladas';
    const RM = semOs(['mc']);
    barras($('#l-mc'), RM.motivos.map((m) => ({ nome: m.mc, val: m.mc, n: m.n, sub: brl(m.valor), segs: [['p-can', m.n]],
      dica: '<b>' + esc(m.mc) + '</b><br>' + nf(m.n) + ' vendas · ' + brl(m.valor) + ' · ' + pcDe(m.n, RM.kpi.canceladas) + ' das canceladas' +
        '<br>Mediana até cancelar: ' + tempoD(m.dias) +
        (m.exemplos.length ? '<br>' + m.exemplos.map((e) => '“' + esc(e[0]) + '” ' + nf(e[1])).join('<br>') : '') })), 'Nenhuma venda cancelada.', 'mc');

    $('#n-cons').textContent = nf(k.aprovados) + ' vendas';
    barras($('#l-cons'), semOs(['cn']).porCons.map((x) => ({ nome: nomeCons(x.cn), val: x.cn || SEM, n: x.vendas, sub: brl(x.valor),
      segs: [['p-pag', x.pagos], ['p-agu', x.abertos], ['p-can', x.canceladas]],
      dica: '<b>' + esc(nomeCons(x.cn)) + '</b><br>' + nf(x.vendas) + ' vendas · ' + brl(x.valor) + '<br>Pagas: ' + nf(x.pagos) +
        ' · Em aberto: ' + nf(x.abertos) + ' · Canceladas: ' + nf(x.canceladas) })), 'Nenhuma venda neste recorte.', 'cn');
    tabela();
  }

  /* ── tema: nasce escuro (regra 7) ── */
  const ICO = {
    claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    escuro: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>'
  };
  function tema(t) {
    document.documentElement.dataset.tema = t;
    const alvo = t === 'escuro' ? 'claro' : 'escuro'; const b = $('#b-tema');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[alvo] + '</svg>';
    b.setAttribute('aria-label', 'Mudar para o tema ' + alvo); b.setAttribute('title', 'Tema ' + alvo);
  }
  tema(document.documentElement.dataset.tema || 'escuro');
  $('#b-tema').addEventListener('click', () => tema(document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'));

  const datas = D.eventos.map((e) => e.d).sort();
  $('#sub').textContent = nf(unicos(D.eventos, (e) => e.cm).length) + ' comitentes · eventos encerrados de ' +
    dataBr(datas[0]).slice(0, 5) + ' a ' + dataBr(datas[datas.length - 1]);
  $('#gloss-lista').innerHTML = D.glossario.map((g) => '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>').join('');
  $('#gloss-n').textContent = D.glossario.length + ' termos';
  $('#gerado').textContent = dataHoraBr(D.agora) + (D.status_em ? ' · lançamentos manuais lidos em ' + dataHoraBr(D.status_em) : '');
  $('#carteira').textContent = dataHoraBr(D.carteira_em);
  $('#avisos').textContent = D.avisos.length ? ' · ' + D.avisos.join(' ') : '';
  render();
}
const APP_TXT = APP.toString();
/* APP:FIM */

/* ── glossário ── */
DADOS.glossario = [
  ['Recorte', 'As negociações dos eventos encerrados nos últimos ' + DADOS.janela_dias + ' dias, de todos os comitentes (a loja que anuncia), ' +
    'sem lojas e eventos de teste. Tudo vem do banco da plataforma Cars2You.'],
  ['Com lance', 'Negociação que recebeu oferta: vendida, cancelada depois de vendida, em análise do comitente ou do comprador, ' +
    'recusada pelo comitente ou pelo comprador. Sem lance é a que terminou sem oferta; só aparece contada.'],
  ['Aprovado', 'O comitente aprovou a oferta vencedora no sistema (há hora de aprovação).'],
  ['Aprovado na contraproposta', 'A venda saiu depois de contraproposta: o comitente pediu outro valor e o comprador aceitou, ou o ' +
    'comprador contrapropôs e o comitente aceitou.'],
  ['Aprovação automática', 'A venda fechou sem análise do comitente, porque a oferta atingiu o valor mínimo de venda (VMV). É como o Itaú vende.'],
  ['Aguardando o comitente', 'A negociação está em análise do vendedor: o comitente ainda não respondeu.'],
  ['Contraproposta com o comprador', 'O comitente fez contraproposta e o comprador ainda não respondeu.'],
  ['Recusado pelo comitente', 'O comitente rejeitou a oferta (ou a contraproposta do comprador).'],
  ['Contra recusada pelo comprador', 'O comitente fez contraproposta e o comprador recusou ou deixou passar.'],
  ['Aprovação', 'Aprovados (as três formas) sobre os com lance.'],
  ['Tempo de aprovação', 'Do fim do evento até a hora em que o comitente aprovou, em horas (mediana). Recusa não tem hora no sistema.'],
  ['Pagamento', 'Das vendas aprovadas. Pago: pagamento confirmado. Em confirmação: o comprador mandou o comprovante. Aguardando ' +
    'pagamento: venda fechada, sem pagamento. Cancelada: a venda caiu depois de fechada.'],
  ['Sem baixa', 'Comitente que não confirma pagamento no sistema: 20 vendas ou mais encerradas há mais de 15 dias e nenhuma paga. As ' +
    'vendas dele ficam em aberto mesmo depois de pagas, e o tempo em aberto não é atraso.'],
  ['Em aberto', 'Vendas aguardando pagamento ou em confirmação, contadas desde a aprovação.'],
  ['Cancelamento', 'Canceladas sobre as vendas aprovadas. Depois de paga: a venda tinha pagamento confirmado e caiu.'],
  ['Motivo do cancelamento', 'O motivo que a operação registra ao cancelar, agrupado por palavra: Falta de pagamento do cliente, ' +
    'Desistência do comprador, Pedido do comitente, Pedido do comercial, Veículo ou documentação, Outros. O texto original fica na tabela e no CSV. ' +
    'No cancelamento lançado à mão, o motivo é o escolhido na janela: esses dois primeiros, Comitente retirou a placa, Veículo com problema não ' +
    'informado, Erro no anúncio, Duplicidade ou Outros, com a descrição.'],
  ['Consultor', 'Responsável pela loja compradora na carteira comercial (pelo CNPJ; sem CNPJ, pela razão social).'],
  ['Filtrar pelos gráficos', 'Clicar num comitente, numa etapa do funil, numa faixa de tempo, num motivo ou num consultor filtra os ' +
    'indicadores, os outros gráficos e a tabela. Num pedaço da barra, filtra o comitente e a situação juntos; na legenda de aprovação ' +
    'e de pagamento, só a situação. O gráfico clicado continua mostrando as outras opções, apagadas. Clicar de novo solta. Os seletores ' +
    'da tabela também valem para a página inteira.'],
  ['Consultor travado', 'Na conta de um consultor, o filtro Consultor fica travado na carteira dele; as outras contas veem todas.'],
  ['Exportar CSV', 'Baixa as linhas da tabela no recorte atual, com o pagamento e o cancelamento lançados à mão e o que o banco dizia. Só nas contas que veem todas as carteiras.'],
  ['Pagamento manual', 'O botão Pagamento, na linha da tabela. Vale por cima do banco só naquela venda e entra em todas as contas; sem ' +
    'lançamento, vale o banco. Voltar ao banco desfaz.'],
  ['Cancelamento lançado', 'O botão Cancelamento, na linha da tabela: data da solicitação, solicitante, segmento, valor da taxa, motivo, descrição ' +
    'e anexos. A venda passa a contar como cancelada no painel, mesmo que o pagamento diga outra coisa; o sistema da Cars2You não muda. ' +
    'Desfazer cancelamento devolve o que havia antes.'],
  ['Segmento', 'Cars2You ou Trucks2you. Vem preenchido pela categoria do veículo (pesados, Trucks2you; leves, Cars2You) e pode ser trocado.'],
  ['Valor da taxa', 'Vem preenchido com a taxa do comprador na transação ou, sem ela, com a do comitente, e pode ser corrigido. A janela mostra as duas ' +
    'do banco; o C6 não tem taxa no banco.'],
  ['Anexos', 'PDF, imagem ou e-mail (EML, MSG), até 8 MB por gravação e 10 por cancelamento. Ficam na pasta do painel no SharePoint; tirar um ' +
    'anexo da lista não apaga o arquivo de lá.'],
  ['Histórico de edições manuais', 'O botão Histórico, nas janelas de Pagamento e de Cancelamento: cada lançamento, alteração e volta ao banco dos dois, ' +
    'do mais novo para o mais antigo, com quem fez, quando, o antes e o depois e a observação.'],
  ['Banco e lançamentos manuais', 'Os números do banco são da última rodada (de hora em hora, das 9h às 18h); o que foi lançado à mão é lido na ' +
    'hora em que a página abre. Abrir, gravar, baixar um anexo, ver o histórico e trocar a senha contam uma execução do n8n cada.'],
  ['Trocar a senha e de usuário', 'O botão da chave, no topo. Pede a senha atual e a nova duas vezes; depois o navegador pede o login ' +
    'de novo. Trocar de usuário, na mesma janela, faz o navegador esquecer o login e pedir outro.']
];

/* ── o HTML ── */
const ICONE = {
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  martelo: '<path d="M14 4l6 6"/><path d="M11 7l6 6"/><path d="M12.5 5.5l-6 6 3 3 6-6"/><path d="M8 13l-5 5 2 2 5-5"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5"/><path d="M12 6v2M12 16v2"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  funil: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7"/><path d="M18 14a6 6 0 013.5 6"/>',
  tabela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
  gloss: '<path d="M4 19V5a2 2 0 012-2h13v18H6a2 2 0 01-2-2z"/><path d="M4 19a2 2 0 012-2h13"/>',
  baixar: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>',
  lapis: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
  hist: '<path d="M3 12a9 9 0 109-9 9 9 0 00-7 3.3L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  chave: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20 3"/><path d="M16 7l3 3"/><path d="M18 5l2 2"/>'
};
const chip = (k) => '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONE[k] + '</svg></span>';
const topoCartao = (ic, tit, idN) => '<div class="cartao-topo">' + chip(ic) + '<h2>' + tit + '</h2>' +
  (idN ? '<span class="dir"><span class="tag" id="' + idN + '">—</span></span>' : '') + '</div>';
const kpiCartao = (ic, rot, id) => '<article class="cartao"><div class="cartao-topo">' + chip(ic) + '<span class="kpi-rot">' + rot +
  '</span></div><p class="kpi-val num" id="k-' + id + '">—</p><dl class="kpi-pe" id="p-' + id + '"></dl></article>';
const CSS_PAINEL = [
  '[hidden]{display:none!important}',
  '.topo-acoes select.ctrl{width:160px;text-overflow:ellipsis}@media (min-width:1101px){.topo-acoes{flex-wrap:nowrap}}',
  '.marca svg.logo{fill:#3A4552}[data-tema="escuro"] .marca svg.logo{fill:#FFFFFF}',
  /* aprovação e pagamento: paleta da Campanha de Audiência (dataviz) nos dois temas, mais três tons */
  ':root{--a-apr:#0E7C5A;--a-con:#A05F00;--a-aut:#5FA88A;--a-agu:#2F63C9;--a-cco:#7A6BC0;--a-rec:#C2452D;--a-crc:#8E4A5A;--a-and:#AEB6C0;--p-sb:#9DB3DC}',
  '[data-tema="escuro"]{--a-apr:#2EA878;--a-con:#BE9028;--a-aut:#86D2B0;--a-agu:#487DEA;--a-cco:#A99BE6;--a-rec:#E0705A;--a-crc:#C98A92;--a-and:rgba(255,255,255,.26);--p-sb:rgba(72,125,234,.38)}',
  '.a-apr,.p-pag{background:var(--a-apr)}.a-con{background:var(--a-con)}.a-aut{background:var(--a-aut)}.a-agu,.p-agu{background:var(--a-agu)}',
  '.a-cco,.p-con{background:var(--a-cco)}.a-rec,.p-can{background:var(--a-rec)}.a-crc{background:var(--a-crc)}.a-and{background:var(--a-and)}.p-sb{background:var(--p-sb)}',
  '.tag.a-apr,.tag.a-con,.tag.a-aut,.tag.a-agu,.tag.a-cco,.tag.a-rec,.tag.a-crc,.tag.a-and,.tag.p-pag,.tag.p-con,.tag.p-agu,.tag.p-can{color:var(--texto)}',
  '.tag.a-apr,.tag.p-pag{background:color-mix(in srgb,var(--a-apr) 22%,transparent)}',
  '.tag.a-con{background:color-mix(in srgb,var(--a-con) 22%,transparent)}.tag.a-aut{background:color-mix(in srgb,var(--a-aut) 26%,transparent)}',
  '.tag.a-agu,.tag.p-agu{background:color-mix(in srgb,var(--a-agu) 22%,transparent)}.tag.a-cco,.tag.p-con{background:color-mix(in srgb,var(--a-cco) 24%,transparent)}',
  '.tag.a-rec,.tag.p-can{background:color-mix(in srgb,var(--a-rec) 22%,transparent)}.tag.a-crc{background:color-mix(in srgb,var(--a-crc) 24%,transparent)}',
  '.tag.a-and{background:color-mix(in srgb,var(--a-and) 35%,transparent)}.tag.mini{font-size:10px;padding:1px 6px;vertical-align:1px}',
  '#dica-g{position:fixed;z-index:40;width:max-content;max-width:min(360px,92vw);background:var(--superficie);',
  'color:var(--texto);border:1px solid var(--borda-forte);border-radius:var(--r-p);box-shadow:var(--sombra);',
  'padding:8px 10px;font-size:12px;line-height:1.5;pointer-events:none;font-variant-numeric:tabular-nums}',
  '.legenda{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--texto-2);margin:-4px 0 12px}',
  '.amostra{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}',
  '.g2 > .cartao{min-width:0}.g2e{display:grid;gap:var(--gap);grid-template-columns:1fr 1fr}@media (max-width:1100px){.g2e{grid-template-columns:1fr}}',
  '.c-flex{display:flex;flex-direction:column}',
  '.funil-g{flex:1;display:flex;justify-content:center;align-items:center}.funil-svg{max-width:640px}',
  '.funil-svg .f-rot{fill:var(--texto);font-size:13px;font-weight:600}',
  '.funil-svg .f-pc{fill:var(--texto);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}',
  '.funil-svg .f-forma{fill:color-mix(in srgb,var(--acento-cheio) 20%,transparent);stroke:color-mix(in srgb,var(--acento-cheio) 45%,transparent);stroke-width:1;stroke-linejoin:round}',
  '.funil-svg .f-forma:hover,.funil-svg .f-forma:focus{fill:color-mix(in srgb,var(--acento-cheio) 30%,transparent);outline:none}',
  '[data-tema="escuro"] .funil-svg .f-forma{fill:rgba(255,255,255,.09);stroke:rgba(255,255,255,.20)}',
  '[data-tema="escuro"] .funil-svg .f-forma:hover,[data-tema="escuro"] .funil-svg .f-forma:focus{fill:rgba(255,255,255,.15)}',
  '.funil-svg .f-txt{fill:var(--texto);font-size:13px;font-weight:650;font-variant-numeric:tabular-nums;pointer-events:none}',
  '.funil-svg .f-conv{fill:var(--texto-3);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}',
  '.ev{list-style:none;margin:0;padding:0 4px 0 0;display:grid;gap:10px;max-height:460px;overflow:auto}',
  '.ev li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) 52px;gap:12px;align-items:center;border-radius:6px}',
  '.ev li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.ev .nome{font-size:12.5px;line-height:1.3}',
  '.ev .pilha{display:flex;height:12px;border-radius:4px;overflow:hidden;background:var(--acento-veu)}',
  '.ev .pilha i{display:block;height:100%}.ev .val{font-weight:700;font-size:13px;text-align:right}',
  '.rank li{border-radius:6px}.rank li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.rank .barra{display:flex}.rank .barra i{border-radius:0}',
  '.rank .barra .p-pag{background:var(--a-apr)}.rank .barra .p-agu{background:var(--a-agu)}.rank .barra .p-can{background:var(--a-rec)}.rank .barra .p-sb{background:var(--p-sb)}',
  '.rank .val{text-align:right}.rank.alto{max-height:420px;overflow:auto;padding-right:4px}',
  '.barra-tab{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:-2px 0 12px}',
  '.barra-tab input{flex:1;min-width:220px}.barra-tab select{min-width:170px}',
  '.botao{display:inline-flex;align-items:center;gap:6px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;',
  'padding:7px 12px;border-radius:var(--r-p);border:1px solid var(--borda-forte);background:var(--superficie-2);color:var(--texto)}',
  '.botao:hover{border-color:var(--acento)}.botao svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
  '.rolo.alto{max-height:680px;overflow:auto}',
  'table.dens thead th{text-align:center;position:sticky;top:0;background:var(--superficie);z-index:1}',
  'table.dens td{vertical-align:top;text-align:left}table.dens td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
  'table.dens th.n{white-space:nowrap}table.dens .forte{font-weight:700}table.dens td.sem-quebra{white-space:nowrap}',
  'button.ord{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;display:inline-flex;gap:4px;align-items:center;white-space:nowrap}',
  'button.ord.at{color:var(--texto)}button.ord:focus-visible{outline:2px solid var(--acento);outline-offset:2px}',
  '.seta-ord{font-size:9px;min-width:8px}.dim{color:var(--texto-3)}.sub{display:block;font-size:11px;margin-top:2px}',
  '.tag[data-dica]{cursor:help}.mais{margin-top:12px}',
  '.tag.manual{margin-left:6px;background:transparent;border:1px dashed var(--borda-forte);color:var(--texto-2)}',
  '.botao.mini{margin-top:6px;padding:3px 9px;font-size:11.5px}.com-dica{cursor:help}#t-corpo tr:hover td{background:var(--acento-veu)}',
  '.dica-campo{font-weight:400;font-size:11px;color:var(--texto-3)}.anexos{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:12.5px;font-weight:400;color:var(--texto)}.anexos li{display:flex;gap:8px;align-items:center;min-width:0}',
  '.anexos li > :first-child{overflow-wrap:anywhere;text-align:left}.anexos li .dim{white-space:nowrap}',
  '.solta{position:relative;display:block;padding:14px;border:1px dashed var(--borda-forte);border-radius:var(--r-p);text-align:center;cursor:pointer;font-weight:400}',
  '.solta:hover,.solta.sobre,.solta:focus-within{border-color:var(--acento);background:var(--acento-veu);color:var(--texto)}.solta input{position:absolute;inset:0;opacity:0;cursor:pointer}',
  '.botao.prim{background:var(--acento-cheio);border-color:var(--acento-cheio);color:#fff}.botao:disabled{opacity:.55;cursor:default}',
  '.quem{white-space:nowrap}.topo-acoes{gap:8px}',
  '.edicao,.senha{position:fixed;top:0;bottom:0;right:0;z-index:43;overflow:auto;padding:14px;background:var(--fundo);visibility:hidden;transition:transform .18s ease,visibility .18s}',
  '.edicao{width:min(620px,100vw);transform:translateX(102%)}.senha{width:min(420px,100vw);transform:translateX(102%)}',
  '.edicao.aberta,.senha.aberta{transform:none;visibility:visible}.veu{position:fixed;inset:0;z-index:42;background:rgba(4,6,12,.45)}',
  '.fechar{margin-left:auto;background:none;border:0;padding:0 4px;font-size:22px;line-height:1;color:var(--texto-3);cursor:pointer}.fechar:hover{color:var(--texto)}',
  '.ed-info{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px 14px;margin:0 0 14px;font-size:12.5px}',
  '.ed-info div{min-width:0}.ed-info dt{font-size:11px;color:var(--texto-3);font-weight:600}.ed-info dd{margin:2px 0 0;overflow-wrap:anywhere}',
  '.ed-form{display:grid;gap:12px;grid-template-columns:1fr 1fr}.ed-form .largo{grid-column:1/-1}',
  '.ed-form textarea{min-height:84px;resize:vertical;font:inherit}.ed-form .ctrl:disabled,.ed-form textarea:disabled{opacity:.7}',
  '.fg{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--texto-2);font-weight:600}.fg .ctrl,.fg input,.fg select,.fg textarea{width:100%}',
  '.fg input[readonly]{opacity:.8;cursor:default}',
  '.ed-acoes{display:flex;gap:10px;align-items:center;margin-top:16px;flex-wrap:wrap}.msg{font-size:12.5px}.msg.pos{color:var(--positivo)}.msg.neg{color:var(--negativo)}',
  '.tempo{position:fixed;top:0;bottom:0;right:0;z-index:44;overflow:auto;padding:14px;background:var(--fundo);width:min(820px,100vw);transform:translateX(102%);visibility:hidden;transition:transform .18s ease,visibility .18s}',
  '.tempo.aberta{transform:none;visibility:visible}.tp-sub{margin:-4px 0 12px;font-size:12px;color:var(--texto-2)}table.tp-tab{width:100%}table.dens.tp-tab th{text-align:left}.tp-tab td{overflow-wrap:break-word}.tp-tab td:last-child{overflow-wrap:anywhere}',
  '.ed-hist,.ed-aviso{font-size:11.5px;color:var(--texto-3);margin-top:8px}',
  '.senha-form{display:grid;gap:12px}.s-mostrar{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--texto-2)}',
  '.s-regras{margin:0;padding:0;list-style:none;display:grid;gap:4px;font-size:12px;color:var(--texto-3)}',
  '.s-regras li::before{content:"○";display:inline-block;width:16px}.s-regras li.ok{color:var(--positivo)}.s-regras li.ok::before{content:"✓"}',
  '.s-feito{display:grid;gap:10px;font-size:13px}.s-trocar{margin:-6px 0 0;font-size:12px}',
  '.saida{max-width:560px;margin:18vh auto 0;padding:0 24px}.saida h1{font-size:20px;margin:0 0 12px}.saida p{margin:0 0 16px;line-height:1.5}',
  '.link{background:none;border:0;padding:0;font:inherit;color:var(--acento);text-decoration:underline;cursor:pointer}.link:disabled{opacity:.6;cursor:wait}',
  '.ativos{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-height:30px;font-size:12px;color:var(--texto-3)}',
  '.ativo{display:inline-flex;gap:6px;align-items:center;font:inherit;font-weight:600;color:var(--texto);background:var(--acento-veu);border:1px solid var(--borda-forte);border-radius:999px;padding:4px 10px;cursor:pointer}',
  '.ativo:hover{border-color:var(--acento)}[data-filtro]{cursor:pointer}li[data-filtro]:hover .nome{text-decoration:underline;text-decoration-style:dotted}',
  '.apagado{opacity:.35}.apagado:hover{opacity:.7}.pilha i.fraco{opacity:.25}.pilha i[data-seg]:hover{filter:brightness(1.2)}',
  '.funil-svg .f-forma.sel{stroke:var(--acento);stroke-width:2}.funil-svg .f-forma[data-filtro]:focus-visible{stroke:var(--acento);stroke-width:2}',
  '.legenda button{font:inherit;color:inherit;background:none;border:0;padding:0;border-radius:4px}.legenda button:hover{color:var(--texto);text-decoration:underline;text-decoration-style:dotted}',
  '.legenda button:focus-visible{outline:2px solid var(--acento);outline-offset:2px}.legenda [aria-pressed="true"]{color:var(--texto);font-weight:700}',
  '@media (max-width:700px){.ed-form{grid-template-columns:1fr}.quem{display:none}}',
  '@media (prefers-reduced-motion:reduce){.edicao,.senha,.tempo{transition:none}}'
].join('');

const legenda = (pares) => '<div class="legenda">' + pares.map((o) => '<span><span class="amostra ' + o[0] + '"></span>' + o[1] + '</span>').join('') + '</div>';
/* legenda que filtra a situação (e o caminho do teclado para os pedaços da barra) */
const legendaFiltro = (id, k, pares) => '<div class="legenda" id="' + id + '">' + pares.map((o) => '<button type="button" aria-pressed="false" data-filtro="' + k +
  '" data-valor="' + o[1] + '"><span class="amostra ' + o[0] + '"></span>' + o[1] + '</button>').join('') + '</div>';
const opcoes = (lista) => lista.map((o) => '<option value="' + o + '">' + o + '</option>').join('');
const AP_LEG = [['a-apr', 'Aprovado'], ['a-con', 'Aprovado na contraproposta'], ['a-aut', 'Aprovação automática'], ['a-agu', 'Aguardando o comitente'],
  ['a-cco', 'Contraproposta com o comprador'], ['a-rec', 'Recusado pelo comitente'], ['a-crc', 'Contra recusada pelo comprador'], ['a-and', 'Em andamento']];
const PG_LEG = [['p-pag', 'Pago'], ['p-con', 'Em confirmação'], ['p-agu', 'Aguardando pagamento'], ['p-can', 'Cancelada']];

/* a janela lateral da negociação e a da conta (mesmo formato da Carteira de Clientes) */
const fecharX = (id) => '<button class="fechar" id="' + id + '" type="button" aria-label="Fechar">×</button>';
const JANELA = '<aside id="edicao" class="edicao" role="dialog" aria-label="Pagamento"><div class="cartao">' +
  '<div class="cartao-topo">' + chip('lapis') + '<h2>Pagamento</h2>' + fecharX('fecha-edicao') + '</div>' +
  '<dl class="ed-info" id="ed-info"></dl>' +
  '<div class="ed-form" id="ed-form">' +
  '<label class="fg">Pagamento<select class="ctrl" id="ed-pg"></select></label>' +
  '<label class="fg largo">Observação<textarea class="ctrl" id="ed-obs" maxlength="200" placeholder="Opcional: comprovante, combinado, quem pediu…"></textarea></label>' +
  '</div>' +
  '<p class="ed-aviso" id="ed-aviso" hidden>Esta venda tem cancelamento lançado, que vale por cima do pagamento. O pagamento gravado aqui só aparece se ele for desfeito.</p>' +
  '<div class="ed-acoes"><button class="botao prim" id="ed-salvar" type="button">Salvar</button>' +
  '<button class="botao" id="ed-voltar" type="button">Voltar ao banco</button>' +
  '<button class="botao" id="ed-fechar" type="button">Fechar</button>' +
  '<button class="botao" id="ed-tempo" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.hist + '</svg>Histórico</button>' +
  '<span class="msg dim" id="ed-ro" hidden>Sua conta só lê esta página.</span><span class="msg" id="ed-msg" role="status"></span></div>' +
  '<p class="ed-hist" id="ed-hist"></p>' +
  '</div></aside>' +
  '<aside id="cancelar" class="edicao" role="dialog" aria-label="Cancelamento"><div class="cartao">' +
  '<div class="cartao-topo">' + chip('x') + '<h2>Cancelamento</h2>' + fecharX('fecha-cancelar') + '</div>' +
  '<dl class="ed-info" id="cx-info"></dl>' +
  '<div class="ed-form">' +
  '<label class="fg">Data da solicitação<input class="ctrl" id="cx-data" type="date"></label>' +
  '<label class="fg">Solicitante<input class="ctrl" id="cx-so" type="text" maxlength="80" autocomplete="off" placeholder="Quem pediu o cancelamento"></label>' +
  '<label class="fg">Segmento<select class="ctrl" id="cx-sg"><option value="">Escolha o segmento</option>' + opcoes(['Cars2You', 'Trucks2you']) + '</select></label>' +
  '<label class="fg">Valor da taxa (R$)<input class="ctrl" id="cx-tx" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00"><span class="dica-campo" id="cx-tx-banco"></span></label>' +
  '<label class="fg largo">Motivo<select class="ctrl" id="cx-mo"></select></label>' +
  '<label class="fg largo"><span id="cx-ds-rot">Descrição</span><textarea class="ctrl" id="cx-ds" maxlength="1000"></textarea></label>' +
  '<div class="fg largo"><span>Anexos</span><ul class="anexos" id="cx-lista"></ul>' +
  '<label class="solta" id="cx-solta"><input id="cx-arq" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.eml,.msg">' +
  'Clique ou arraste PDF, imagem ou e-mail (EML, MSG), até 8 MB</label></div>' +
  '</div>' +
  '<div class="ed-acoes"><button class="botao prim" id="cx-salvar" type="button">Registrar cancelamento</button>' +
  '<button class="botao" id="cx-desfazer" type="button">Desfazer cancelamento</button>' +
  '<button class="botao" id="cx-fechar" type="button">Fechar</button>' +
  '<button class="botao" id="cx-tempo" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.hist + '</svg>Histórico</button>' +
  '<span class="msg dim" id="cx-ro" hidden>Sua conta só lê esta página.</span><span class="msg" id="cx-msg" role="status"></span></div>' +
  '<p class="ed-hist" id="cx-hist"></p>' +
  '</div></aside>' +
  '<aside id="tempo" class="tempo" role="dialog" aria-label="Histórico de edições manuais"><div class="cartao">' +
  '<div class="cartao-topo">' + chip('hist') + '<h2>Histórico de edições manuais</h2>' + fecharX('fecha-tempo') + '</div>' +
  '<p class="tp-sub" id="tp-sub"></p>' +
  '<div class="rolo"><table class="dens tp-tab" id="tp-tab" hidden><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Pagamento</th>' +
  '<th>Motivo do cancelamento</th><th>Observação</th></tr></thead><tbody id="tp-corpo"></tbody></table></div>' +
  '<p class="msg" id="tp-msg" role="status"></p></div></aside>';
const SENHA = '<aside id="senha" class="senha" aria-label="Trocar a senha"><div class="cartao">' +
  '<div class="cartao-topo">' + chip('chave') + '<h2>Trocar a senha</h2>' + fecharX('fecha-senha') + '</div>' +
  '<form class="senha-form" id="senha-form" autocomplete="on" novalidate>' +
  '<label class="fg">Usuário<input class="ctrl" id="s-usuario" type="text" name="username" autocomplete="username" readonly tabindex="-1"></label>' +
  '<p class="s-trocar dim">Não é você? <button class="link" id="s-trocar" type="button">Trocar de usuário</button></p>' +
  '<label class="fg">Senha atual<input class="ctrl" id="s-atual" type="password" autocomplete="current-password" maxlength="64" required></label>' +
  '<label class="fg">Senha nova<input class="ctrl" id="s-nova" type="password" autocomplete="new-password" maxlength="64" required></label>' +
  '<label class="fg">Repita a senha nova<input class="ctrl" id="s-confirma" type="password" autocomplete="new-password" maxlength="64" required></label>' +
  '<label class="s-mostrar"><input type="checkbox" id="s-mostrar"> Mostrar as senhas</label>' +
  '<ul class="s-regras" id="s-regras">' +
  '<li data-r="tam">De 8 a 64 caracteres</li><li data-r="mix">Letras e números</li>' +
  '<li data-r="usu">Sem o seu usuário</li><li data-r="dif">Diferente da atual</li><li data-r="igual">As duas senhas novas iguais</li></ul>' +
  '<div class="ed-acoes"><button class="botao prim" id="s-salvar" type="submit">Trocar a senha</button>' +
  '<button class="botao" id="s-cancelar" type="button">Fechar</button></div>' +
  '<p class="msg" id="s-msg" role="status"></p>' +
  '</form>' +
  '<div class="s-feito" id="s-feito" hidden><p class="msg pos">Senha trocada.</p>' +
  '<p class="dim">Entre de novo com o seu usuário e a senha nova.</p>' +
  '<div class="ed-acoes"><button class="botao prim" id="s-entrar" type="button">Entrar de novo</button></div></div>' +
  '</div></aside>';

const dadosJs = JSON.stringify(DADOS).split('<').join(String.fromCharCode(92) + 'u003c');
const html = '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Painel de Resultados · Comitentes</title><style>' + CSS_TEMA + CSS_PAINEL + '</style></head><body>' +
  '<header class="topo"><div class="topo-in">' +
  '<span class="marca">' + LOGO_EXTENSA + LOGO_CURTA + '</span>' +
  '<div class="topo-tit"><h1>Painel de Resultados</h1><p class="sub"><span id="sub"></span> · <span class="quem" id="quem"></span></p></div>' +
  '<div class="topo-acoes">' +
  '<select class="ctrl" id="f-cm" aria-label="Comitente"></select>' +
  '<select class="ctrl" id="f-mes" aria-label="Mês do fim do evento"></select>' +
  '<select class="ctrl" id="f-ev" aria-label="Evento"></select>' +
  '<select class="ctrl" id="f-cn" aria-label="Consultor"></select>' +
  '<button class="ctrl so-icone" id="b-senha" type="button" aria-label="Trocar a senha" title="Trocar a sua senha ou de usuário">' +
  '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.chave + '</svg></button>' +
  '<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button>' +
  '</div></div></header><div id="dica-g" hidden></div><div class="veu" id="veu" hidden></div>' +
  JANELA + SENHA +
  '<main class="area"><div class="ativos" id="ativos" aria-label="Filtros ativos"></div>' +
  '<section class="g4" aria-label="Indicadores">' +
  kpiCartao('martelo', 'Veículos com lance', 'lance') + kpiCartao('ok', 'Aprovação do comitente', 'aprov') +
  kpiCartao('moeda', 'Vendas pagas', 'pago') + kpiCartao('x', 'Cancelamento', 'canc') +
  '</section>' +
  '<section class="g2e">' +
  '<article class="cartao">' + topoCartao('ok', 'Aprovação por comitente', 'n-ap') + legendaFiltro('g-ap', 'ap', AP_LEG) + '<ul class="ev" id="l-ap"></ul></article>' +
  '<article class="cartao c-flex">' + topoCartao('funil', 'Do lance ao pagamento', 'n-funil') + '<div class="funil-g" id="funil"></div></article>' +
  '</section>' +
  '<section class="g2e">' +
  '<article class="cartao">' + topoCartao('moeda', 'Pagamento por comitente', 'n-pg') + legendaFiltro('g-pg', 'pg', PG_LEG) + '<ul class="ev" id="l-pg"></ul></article>' +
  '<article class="cartao">' + topoCartao('relogio', 'Em aberto há quanto tempo', 'n-ab') +
  legenda([['p-agu', 'Aguardando ou em confirmação'], ['p-sb', 'Comitente sem baixa']]) + '<ol class="rank" id="l-ab"></ol></article>' +
  '</section>' +
  '<section class="g2e">' +
  '<article class="cartao">' + topoCartao('x', 'Motivos do cancelamento', 'n-mc') + '<ol class="rank alto" id="l-mc"></ol></article>' +
  '<article class="cartao">' + topoCartao('gente', 'Vendas por consultor', 'n-cons') +
  legenda([['p-pag', 'Pagas'], ['p-agu', 'Em aberto'], ['p-can', 'Canceladas']]) + '<ol class="rank alto" id="l-cons"></ol></article>' +
  '</section>' +
  '<section class="cartao">' + topoCartao('tabela', 'Negociações', 'n-tab') +
  '<div class="barra-tab"><input class="ctrl" id="busca" type="search" placeholder="Buscar placa, veículo, comprador, CNPJ, evento, anúncio, motivo…" aria-label="Buscar">' +
  '<select class="ctrl" id="t-ap" aria-label="Aprovação"><option value="">Toda aprovação</option>' + opcoes(AP_LEG.map((x) => x[1])) + '</select>' +
  '<select class="ctrl" id="t-pg" aria-label="Pagamento"><option value="">Todo pagamento</option>' +
  opcoes(['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada', 'Sem venda', 'Pagamento manual', 'Cancelamento lançado']) + '</select>' +
  '<select class="ctrl" id="t-mc" aria-label="Motivo do cancelamento"><option value="">Todo motivo</option>' +
  opcoes(calcula({ eventos: [], linhas: [], sem_baixa: [] }, {}).MC) + '</select>' +
  '<button class="botao" id="exporta" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.baixar + '</svg>Exportar CSV</button></div>' +
  '<div class="rolo alto"><table class="dens"><thead id="t-cab"></thead><tbody id="t-corpo"></tbody></table></div>' +
  '<button class="botao mais" id="mais" type="button" hidden></button>' +
  '</section>' +
  '<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
  '<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span>' +
  '</summary><dl id="gloss-lista"></dl></details>' +
  '<p class="rodape">Atualizado em <span id="gerado">—</span> · banco da plataforma Cars2You · ' +
  'carteira comercial de <span id="carteira">—</span><span id="avisos"></span></p>' +
  '</main><script>' + aplicaManual.toString() + calcula.toString() + APP_TXT + 'APP(' + dadosJs + ');</script></body></html>';


/* ── o resumo, que as provas conferem ────────────────────────────────── */
const todos = calcula(DADOS, { cm: '', mes: '', ev: '', cn: '' });
delete DADOS.evMap;
const resumo = { agora: DADOS.agora, origem: origemDados, status_em: DADOS.status_em, negociacoes: DADOS.linhas.length, kpi: todos.kpi, funil: todos.funil,
  por_comitente: todos.porCm, faixas: todos.faixas, motivos: todos.motivos.map((m) => [m.mc, m.n, m.valor]),
  sem_baixa: DADOS.sem_baixa, avisos: DADOS.avisos, bytes_html: html.length, bytes_sem_dados: html.length - dadosJs.length,
  manual: { lancados: Object.keys(DADOS.manual).length, aplicados: DADOS.linhas.filter((l) => l.mn).length,
    cancelamentos: DADOS.linhas.filter((l) => l.cx).length, fora: DADOS.manual_fora },
  eu: DADOS.eu };
if (CSS_TEMA.length < 5000) throw new Error('CSS do tema nao injetado (rode _aplica-modelo.js)');
if (LOGO_EXTENSA.indexOf('<svg') !== 0 || LOGO_CURTA.indexOf('<svg') !== 0) throw new Error('logos nao injetadas (rode _aplica-modelo.js)');

return [{ json: { html: html, resumo: resumo } }];
