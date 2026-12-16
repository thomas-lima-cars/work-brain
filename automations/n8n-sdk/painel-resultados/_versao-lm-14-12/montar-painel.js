/* ══════════════════════════════════════════════════════════════════════
   NÓ "Montar Painel" — Painel de Resultados (LM)

   Entra:  $('Juntar Respostas')  o acumulado das respostas da LM (uma linha por anúncio)
           $('Montar Consultas') + $('MCP Consultas')  as negociações dos anúncios no banco
           $('Ler Carteira')      o carteira-comercial.json (consultor por CNPJ)
   Sai:    UM item: { html, resumo }

   A linha da saída é o anexo da LM (todas as colunas) mais o que o sistema diz:
   status da negociação, valor da venda, STATUS DE PAGAMENTO (negociação +
   transação), consultor da carteira, o desfecho e a conferência entre o que a
   LM respondeu e o que está lançado.

   ─── STATUS DE PAGAMENTO (minha, 14/12) ────────────────────────────────
   Cancelada             negociação 18, ou transação com canceled_at
   Pago                  negociação 7, ou transação com payment_confirmed_at
   Em confirmação        negociação 3 (Aguardando Confirmação de Pagamento)
   Aguardando pagamento  negociação 2
   Sem venda             qualquer outro status
   O domínio de transactions.situation não foi decidido (dominios.md): ele não
   entra na regra, só viaja no CSV.

   ─── CONFERÊNCIA (minha, 14/12) ────────────────────────────────────────
   Confere      o sistema está no estado que a resposta da LM pede
   Pendente     a negociação ainda espera alguém (13 ou 9) quando a LM já decidiu
   Divergente   o sistema contradiz a LM (aprovado e não vendido, retirado e
                vendido, valor da contra diferente do da LM na centena)
   Não encontrado  o anúncio da resposta não existe no banco

   Tudo que depende do filtro sai de calcula(), que roda aqui (resumo das
   provas) e no navegador (toString): sem regex, sem barra invertida, sem
   template literal dentro de calcula() e APP().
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

/* NORMNOME:INICIO — cópia idêntica da carteira-comercial/tratar-carteira.js (prova-local.js confere) */
function normNome(s) {
  var t = String(s === null || s === undefined ? '' : s).toUpperCase();
  var de = 'AAAAAAACEEEEIIIINOOOOOOUUUUY';
  var pa = 'ÀÁÂÃÄÅĀÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝ';
  var fora = '';
  for (var i = 0; i < t.length; i++) {
    var p = pa.indexOf(t.charAt(i));
    fora += p >= 0 ? de.charAt(p) : t.charAt(i);
  }
  /* classes negadas em vez de \s e \D: este arquivo e transcrito a mao pro
     n8n como string JSON, e barra invertida e onde o projeto mais erra —
     ha ate um teto de 4 nele, conferido pelo prova-local. */
  fora = fora.replace(/[^A-Z0-9]+/g, ' ');
  /* sufixo societario e ruido de razao social: some dos dois lados ou de
     nenhum. `LT` esta na lista porque a planilha corta a razao social em
     45 caracteres e "LTDA" chega pela metade. */
  fora = ' ' + fora + ' ';
  var lixo = ['LTDA', 'LTD', 'LT', 'ME', 'EPP', 'EIRELI', 'SA', 'S A', 'CIA'];
  for (var j = 0; j < lixo.length; j++) {
    fora = fora.split(' ' + lixo[j] + ' ').join(' ');
  }
  return fora.replace(/[ ]+/g, ' ').trim();
}
/* NORMNOME:FIM */

/* ── 1. ingestão: cada pacote conferido contra o seu total ──────────── */
const ac = $('Juntar Respostas').first().json.acumulado;
const pedidos = $('Montar Consultas').all().map((i) => i.json);
const respostas = $('MCP Consultas').all();
if (respostas.length !== pedidos.length) {
  throw new Error('MCP Consultas devolveu ' + respostas.length + ' respostas para ' + pedidos.length + ' consultas.');
}
const negs = [];
pedidos.forEach((p, i) => {
  const r = respostas[i] ? respostas[i].json : null;
  const sc = r ? (r.structuredContent || r) : null;
  if (!sc || !sc.rows || !sc.columns) throw new Error('A consulta ' + p.queryName + ' nao voltou do MCP: ' + JSON.stringify(r).slice(0, 400));
  const row = sc.rows[0] || [];
  const total = Number(row[sc.columns.indexOf('total')]);
  let linhas = row[sc.columns.indexOf('linhas')];
  if (typeof linhas === 'string') linhas = JSON.parse(linhas);
  if (linhas === null || linhas === undefined) linhas = [];
  if (!Number.isFinite(total) || linhas.length !== total) {
    throw new Error('Pacote incompleto em ' + p.queryName + ': o banco contou ' + total + ' e chegaram ' + linhas.length);
  }
  linhas.forEach((arr) => {
    if (arr.length !== p.cols.length) throw new Error(p.queryName + ': linha com ' + arr.length + ' colunas, esperadas ' + p.cols.length);
    const o = {};
    p.cols.forEach((k, j) => { o[k] = arr[j]; });
    negs.push(o);
  });
});
const META = pedidos[0].meta;
const carteira = $('Ler Carteira').first().json;
if (!carteira || !carteira.cnpj || !Array.isArray(carteira.consultores)) throw new Error('Ler Carteira não trouxe o carteira-comercial.json');
const avisos = [];

/* ── 2. o cruzamento ─────────────────────────────────────────────────── */
const num = (x) => (x === null || x === undefined || x === '' ? null : Number(x));
const txt = (x) => (x === null || x === undefined ? '' : String(x).trim());
const dig = (x) => txt(x).replace(/[^0-9]/g, '');
const ST = { 1: 'Ativo', 2: 'Aguardando pagamento', 3: 'Aguardando confirmação de pagamento', 7: 'Vendido', 8: 'Suspenso',
  9: 'Em análise do comprador', 10: 'Cancelado', 11: 'Sem ofertas', 13: 'Em análise do vendedor', 14: 'Vendedor rejeitou',
  15: 'Comprador rejeitou', 18: 'Venda cancelada' };
const VENDA = [2, 3, 7];

const porAnuncio = {};
negs.forEach((n) => { (porAnuncio[Number(n.anuncio)] = porAnuncio[Number(n.anuncio)] || []).push(n); });
/* a negociação da resposta: a do evento da data respondida; senão a mais nova */
const escolhe = (lista, data) => {
  if (!lista || !lista.length) return null;
  const doDia = lista.filter((n) => txt(n.evento_fim).slice(0, 10) === data);
  const pool = doDia.length ? doDia : lista;
  return pool.slice().sort((a, b) => Number(b.neg) - Number(a.neg))[0];
};
const consultorDe = (cnpj, razao) => {
  if (cnpj && carteira.cnpj[cnpj] !== undefined) return carteira.cnpj[cnpj];
  const n = normNome(razao);
  if (n && carteira.nome && carteira.nome[n] !== undefined) return carteira.nome[n];
  return -1;
};
const centena = (v) => Math.ceil(Math.round(v * 100) / 10000) * 100;
/* o banco grava "Evento Relâmpago LM - 07/12/26"; o anexo, sem a data. A data é
   filtro à parte, então o nome do evento sai sem ela */
const nomeEvento = (s) => {
  const p = txt(s).split(' - ');
  const fim = p[p.length - 1];
  if (p.length > 1 && fim.length === 8 && fim.charAt(2) === '/' && fim.charAt(5) === '/') p.pop();
  return p.join(' - ');
};

let semNeg = 0; let compradorDifere = 0; let datasDiferem = 0;
const linhas = Object.keys(ac.r).map((k) => {
  const x = ac.r[k];
  const n = escolhe(porAnuncio[x.id], x.data);
  const st = n ? num(n.status) : null;
  const venda = VENDA.indexOf(st) >= 0;
  const pago = !!(n && (st === 7 || txt(n.t_pago)));
  const cancel = !!(n && (st === 18 || txt(n.t_cancelada)));
  const pg = !n ? 'Sem venda' : cancel ? 'Cancelada' : pago ? 'Pago' : st === 3 ? 'Em confirmação' : st === 2 ? 'Aguardando pagamento' : 'Sem venda';
  /* comprador no sistema: a loja da vencedora, ou a do lance quando a vencedora é da loja vendedora */
  const lojaVend = n ? num(n.loja_vendedora) : null;
  const vencEhVendedora = n && num(n.loja) !== null && num(n.loja) === lojaVend;
  const cjs = n ? dig(vencEhVendedora ? n.cnpj_comprador : n.cnpj) : '';
  const nomeSis = n ? txt(vencEhVendedora ? n.nome_comprador : n.loja_nome) : '';
  const notas = [];
  if (n && x.cnpj && cjs && cjs.padStart(14, '0') !== x.cnpj) {
    notas.push('Comprador no sistema: ' + nomeSis + ' (CNPJ ' + cjs + '), diferente do anexo.');
    compradorDifere++;
  }
  if (n && x.data && txt(n.evento_fim).slice(0, 10) !== x.data) {
    notas.push('Evento no sistema termina em ' + txt(n.evento_fim).slice(0, 10) + ', não em ' + x.data + '.');
    datasDiferem++;
  }

  let ds; let cf;
  const contras = n ? Number(n.contras || 0) : 0;
  if (!n) { ds = 'Não encontrado'; cf = 'Não encontrado'; semNeg++; } else {
    if (st === 18) ds = 'Venda cancelada';
    else if (venda) ds = x.aprov === 'CONTRA' || x.aprov_final ? 'Vendido na contraproposta' : 'Vendido';
    else if (st === 9) ds = 'Aguardando o comprador';
    else if (st === 13) ds = 'Aguardando a LM no sistema';
    else if (st === 15) ds = 'Recusado pelo comprador';
    else if (st === 14) ds = x.aprov === 'RETIRAR ANUNCIO' && !x.aprov_final ? 'Retirado' : 'Recusado pela LM';
    else ds = ST[st] || ('Status ' + st);
    const espera = st === 13 || st === 9;
    if (x.aprov_final === 'APROVADO') cf = venda || st === 18 ? 'Confere' : espera ? 'Pendente' : 'Divergente';
    else if (x.aprov_final === 'REPROVADO') cf = venda ? 'Divergente' : espera ? 'Pendente' : 'Confere';
    else if (x.aprov === 'APROVADO') cf = venda || st === 18 ? 'Confere' : st === 13 ? 'Pendente' : 'Divergente';
    else if (x.aprov === 'RETIRAR ANUNCIO') cf = venda ? 'Divergente' : st === 13 ? 'Pendente' : 'Confere';
    else cf = st === 13 ? 'Pendente' : 'Confere';
    if (cf === 'Divergente') notas.unshift('A LM respondeu ' + (x.aprov_final || x.aprov) + ' e o sistema está em "' + (ST[st] || st) + '".');
    if (cf === 'Pendente') notas.unshift('A LM já respondeu ' + (x.aprov_final || x.aprov) + ' e a negociação segue em "' + (ST[st] || st) + '".');
    if (x.aprov === 'CONTRA' && x.vcontra !== null && contras > 0 && num(n.contra_sis) !== centena(x.vcontra)) {
      cf = 'Divergente';
      notas.unshift('Contra da LM R$ ' + x.vcontra + ' (R$ ' + centena(x.vcontra) + ' na centena) e no sistema R$ ' + num(n.contra_sis) + '.');
    }
    if (x.aprov === 'CONTRA' && contras === 0 && x.resp_em) notas.push('Nenhuma contraproposta lançada no sistema.');
  }
  return {
    id: x.id, d: x.data, ev: n && txt(n.evento_nome) ? nomeEvento(n.evento_nome) : nomeEvento(x.evento), pl: x.placa, ve: x.veiculo, an: x.ano, fp: x.fipe,
    la: x.lance, rz: x.razao, cj: x.cnpj, em: x.email, ct: x.contato, ps: x.passagens,
    ap: x.aprov, vc: x.vcontra, re: x.resp_em, af: x.aprov_final, rt: x.retorno, rv: x.retorno_valor, vl: x.vcontra_lm, fe: x.final_em,
    st: st, stn: n ? (ST[st] || ('Status ' + st)) : '', pg: pg, vv: n && (venda || st === 18) ? num(n.valor) : null,
    ts: n ? num(n.t_sit) : null, tp: n ? txt(n.t_pago) : '', tc: n ? txt(n.t_cancelada) : '', tm: n ? txt(n.t_motivo) : '',
    cs: n ? num(n.contra_sis) : null, nc: contras, co: consultorDe(x.cnpj || (cjs ? cjs.padStart(14, '0') : ''), x.razao || nomeSis),
    ds: ds, cf: cf, nt: notas
  };
}).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.id - b.id));

if (semNeg) avisos.push(semNeg + ' anúncio(s) da resposta não existem no banco.');
if (compradorDifere) avisos.push(compradorDifere + ' comprador(es) do anexo diferente(s) do sistema.');
if (datasDiferem) avisos.push(datasDiferem + ' anúncio(s) com a data do evento diferente da do sistema.');
const semCons = linhas.filter((l) => l.co < 0).length;

const DADOS = {
  comitente: ac.comitente, agora: META.agora_br, carteira_em: txt(carteira.gerado_em), cons: carteira.consultores,
  arquivos: ac.arquivos, linhas: linhas, avisos: avisos
};

/* ══════════════════════════════════════════════════════════════════════
   calcula(D, F) — a conta inteira para o filtro F = {data, evento, cons}.
   ══════════════════════════════════════════════════════════════════════ */
function calcula(D, F) {
  const L = D.linhas.filter((l) => (!F.data || l.d === F.data) && (!F.evento || l.ev === F.evento) &&
    (F.cons === '' || F.cons === undefined || String(l.co) === String(F.cons)));
  const conta = (f) => L.filter(f).length;
  const soma = (f, v) => L.filter(f).reduce((s, l) => s + (v(l) || 0), 0);
  const venda = (l) => l.st === 2 || l.st === 3 || l.st === 7;
  const aceito = (l) => l.ap === 'APROVADO' || l.ap === 'CONTRA';
  const kpi = {
    resp: L.length, eventos: Object.keys(L.reduce((o, l) => { o[l.ev] = 1; return o; }, {})).length,
    aprovado: conta((l) => l.ap === 'APROVADO'), contra: conta((l) => l.ap === 'CONTRA'), retirar: conta((l) => l.ap === 'RETIRAR ANUNCIO'),
    vendidos: conta(venda), valor: soma(venda, (l) => l.vv), na_contra: conta((l) => venda(l) && l.ds === 'Vendido na contraproposta'),
    pagos: conta((l) => l.pg === 'Pago'), aguardando: conta((l) => l.pg === 'Aguardando pagamento'),
    confirmacao: conta((l) => l.pg === 'Em confirmação'), canceladas: conta((l) => l.pg === 'Cancelada'),
    valor_pago: soma((l) => l.pg === 'Pago', (l) => l.vv), valor_aberto: soma((l) => l.pg === 'Aguardando pagamento' || l.pg === 'Em confirmação', (l) => l.vv),
    divergentes: conta((l) => l.cf === 'Divergente' || l.cf === 'Não encontrado'), pendentes: conta((l) => l.cf === 'Pendente')
  };
  const a1 = L.filter(aceito); const a2 = a1.filter(venda); const a3 = a2.filter((l) => l.pg === 'Pago');
  const funil = [['Respondidos', L.length], ['Aceitos pela LM', a1.length], ['Vendidos', a2.length], ['Pagos', a3.length]];

  const ev = {};
  L.forEach((l) => {
    const o = ev[l.ev] = ev[l.ev] || { ev: l.ev, n: 0, APROVADO: 0, CONTRA: 0, 'RETIRAR ANUNCIO': 0, vend: 0 };
    o.n++; o[l.ap] = (o[l.ap] || 0) + 1; if (venda(l)) o.vend++;
  });
  const porEvento = Object.keys(ev).map((k) => ev[k]).sort((a, b) => b.n - a.n || (a.ev < b.ev ? -1 : 1));

  const DESF = ['Vendido na contraproposta', 'Aguardando o comprador', 'Recusado pelo comprador', 'Recusado pela LM', 'Venda cancelada'];
  const C = L.filter((l) => l.ap === 'CONTRA');
  const contras = DESF.map((d) => ({ rot: d, n: C.filter((l) => l.ds === d).length }));
  const outras = C.length - contras.reduce((s, x) => s + x.n, 0);
  if (outras) contras.push({ rot: 'Outros', n: outras });
  const desfechos = contras.filter((x) => x.n > 0 || x.rot !== 'Venda cancelada');

  const co = {};
  L.filter(venda).forEach((l) => {
    const o = co[l.co] = co[l.co] || { co: l.co, vend: 0, valor: 0, pagos: 0, abertos: 0 };
    o.vend++; o.valor += l.vv || 0;
    if (l.pg === 'Pago') o.pagos++; else o.abertos++;
  });
  const porCons = Object.keys(co).map((k) => co[k]).sort((a, b) => b.vend - a.vend || b.valor - a.valor);
  return { linhas: L, kpi: kpi, funil: funil, porEvento: porEvento, contras: desfechos, porCons: porCons };
}

/* ══════════════════════════════════════════════════════════════════════
   APP(D) — o que roda no navegador. Viaja pelo toString().
   ══════════════════════════════════════════════════════════════════════ */
function APP(D) {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).split('&').join('&amp;').split('<').join('&lt;')
    .split('>').join('&gt;').split('"').join('&quot;');
  const nf = (n, casas) => {
    const c = casas || 0;
    const neg = n < 0;
    const fixo = Math.abs(n).toFixed(c).split('.');
    let int = fixo[0]; let out = '';
    while (int.length > 3) { out = '.' + int.slice(-3) + out; int = int.slice(0, -3); }
    return (neg ? '-' : '') + int + out + (c ? ',' + fixo[1] : '');
  };
  const pc = (x) => nf(100 * x, 1) + '%';
  const brl = (n) => (n === null || n === undefined ? '—' : 'R$ ' + nf(n));
  const brlc = (n) => (n === null || n === undefined ? '' : nf(n, 2));
  const dataBr = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '');
  const dataHoraBr = (s) => (s ? dataBr(s) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '');
  const cnpjFmt = (c) => (c && c.length === 14 ? c.slice(0, 2) + '.' + c.slice(2, 5) + '.' + c.slice(5, 8) + '/' + c.slice(8, 12) + '-' + c.slice(12) : c || '');
  const placaFmt = (p) => (p && p.length === 7 ? p.slice(0, 3) + '-' + p.slice(3) : p || '');
  const nomeCons = (i) => (i >= 0 ? D.cons[i] : 'Sem consultor');
  const RESP = { 'APROVADO': ['Aprovado', 'r-apr'], 'CONTRA': ['Contraproposta', 'r-con'], 'RETIRAR ANUNCIO': ['Retirar anúncio', 'r-ret'] };
  const TAG_PG = { 'Pago': 'ok', 'Aguardando pagamento': 'atencao', 'Em confirmação': 'atencao', 'Cancelada': 'ruim', 'Sem venda': 'nada' };
  const TAG_CF = { 'Confere': 'ok', 'Pendente': 'atencao', 'Divergente': 'ruim', 'Não encontrado': 'ruim' };
  const F = { data: '', evento: '', cons: '' };
  const T = { ap: '', pg: '', cf: '' };
  let R = null;
  let ordem = { k: 'd', dir: -1 };
  let busca = '';
  let mostra = 100;

  /* ── filtros do topo ── */
  const unicos = (f) => Object.keys(D.linhas.reduce((o, l) => { o[f(l)] = 1; return o; }, {}));
  $('#f-data').innerHTML = '<option value="">Todas as datas</option>' +
    unicos((l) => l.d).sort().reverse().map((d) => '<option value="' + d + '">' + dataBr(d) + '</option>').join('');
  $('#f-evento').innerHTML = '<option value="">Todos os eventos</option>' +
    unicos((l) => l.ev).sort().map((e) => '<option value="' + esc(e) + '">' + esc(e) + '</option>').join('');
  $('#f-cons').innerHTML = '<option value="">Todos os consultores</option>' +
    unicos((l) => String(l.co)).map(Number).sort((a, b) => (a < 0 ? 1 : b < 0 ? -1 : a - b))
      .map((c) => '<option value="' + c + '">' + esc(nomeCons(c)) + '</option>').join('');
  [['#f-data', 'data'], ['#f-evento', 'evento'], ['#f-cons', 'cons']].forEach((p) => {
    $(p[0]).addEventListener('change', (ev) => { F[p[1]] = ev.target.value; mostra = 100; render(); });
  });
  [['#t-ap', 'ap'], ['#t-pg', 'pg'], ['#t-cf', 'cf']].forEach((p) => {
    $(p[0]).addEventListener('change', (ev) => { T[p[1]] = ev.target.value; mostra = 100; tabela(); });
  });

  /* ── balão (regra 8b) ── */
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
    const ALT_F = 38; const VAO = 20; const v0 = etapas[0][1] || 0;
    const MIN_F = 3 * 7.4 + 16;
    const larg = etapas.map((f) => MIN_F + (FW - MIN_F) * (v0 ? f[1] / v0 : 0));
    const H = etapas.length * ALT_F + (etapas.length - 1) * VAO;
    const c = COL_ROT + 8 + FW / 2;
    let s = '<svg class="graf funil-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Funil dos veículos respondidos">';
    etapas.forEach((f, i) => {
      const y = i * (ALT_F + VAO); const meio = y + ALT_F / 2 + 4.5;
      const wt = larg[i]; const wb = i < etapas.length - 1 ? larg[i + 1] : Math.max(MIN_F, larg[i] * 0.94);
      const pts = [[c - wt / 2, y], [c + wt / 2, y], [c + wb / 2, y + ALT_F], [c - wb / 2, y + ALT_F]]
        .map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      const pcTot = v0 ? pc(f[1] / v0) : '—';
      const ant = i > 0 ? etapas[i - 1][1] : null;
      const tn = nf(f[1]);
      const cabe = Math.min(wt, wb) >= tn.length * 7.4 + 14;
      s += '<text class="f-rot" x="0" y="' + meio + '">' + esc(f[0]) + '</text>' +
        '<polygon class="f-forma" points="' + pts + '" tabindex="0" data-dica="' +
        esc('<b>' + esc(f[0]) + '</b><br>' + tn + ' veículos · ' + pcTot + ' dos respondidos' +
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

  /* ── colunas com rótulo (desfecho das contrapropostas) ── */
  function colunas(alvo, itens, rotAria) {
    const W = 640; const H = 250; const L = 8; const R = 8; const T = 24; const B = 44;
    const iw = W - L - R; const ih = H - T - B; const n = Math.max(1, itens.length);
    const max = Math.max(1, ...itens.map((x) => x.v));
    const passo = iw / n; const bw = Math.min(64, passo * 0.62);
    let s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(rotAria) + '">';
    itens.forEach((x, i) => {
      const cx = L + passo * (i + 0.5); const h = ih * x.v / max; const y = T + ih - h;
      const pal = x.rot.split(' ');
      const meio = Math.ceil(pal.length / 2);
      s += '<rect class="col-a" x="' + (cx - bw / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + Math.max(0, h).toFixed(1) + '" rx="4"/>' +
        '<rect class="alvo" x="' + (cx - passo / 2).toFixed(1) + '" y="' + T + '" width="' + passo.toFixed(1) + '" height="' + ih +
        '" tabindex="0" data-dica="' + esc(x.dica) + '"/>' +
        '<text class="rotulo" x="' + cx.toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" text-anchor="middle">' + nf(x.v) + '</text>' +
        '<text class="eixo" x="' + cx.toFixed(1) + '" y="' + (H - 25) + '" text-anchor="middle">' + esc(pal.slice(0, meio).join(' ')) + '</text>' +
        '<text class="eixo" x="' + cx.toFixed(1) + '" y="' + (H - 11) + '" text-anchor="middle">' + esc(pal.slice(meio).join(' ')) + '</text>';
    });
    alvo.innerHTML = s + '<line class="base" x1="' + L + '" y1="' + (T + ih) + '" x2="' + (W - R) + '" y2="' + (T + ih) + '"/></svg>';
  }

  /* ── resposta da LM por evento: barra empilhada por linha ── */
  function porEvento(alvo, lista) {
    const max = Math.max(1, ...lista.map((x) => x.n));
    alvo.innerHTML = lista.map((x) => {
      const seg = ['APROVADO', 'CONTRA', 'RETIRAR ANUNCIO'].map((k) => (x[k] ? '<i class="' + RESP[k][1] + '" style="width:' +
        (100 * x[k] / max).toFixed(2) + '%"></i>' : '')).join('');
      const d = '<b>' + esc(x.ev) + '</b><br>' + nf(x.n) + ' veículos respondidos<br>' +
        ['APROVADO', 'CONTRA', 'RETIRAR ANUNCIO'].map((k) => '<span class="amostra ' + RESP[k][1] + '"></span>' + RESP[k][0] + ': ' + nf(x[k] || 0)).join('<br>') +
        '<br>Vendidos até agora: ' + nf(x.vend);
      return '<li tabindex="0" data-dica="' + esc(d) + '"><span class="nome">' + esc(x.ev) + '</span>' +
        '<span class="pilha">' + seg + '</span><span class="val num">' + nf(x.n) + '</span></li>';
    }).join('') || '<li class="dim">Nenhum veículo neste recorte.</li>';
  }

  /* ── vendas por consultor ── */
  function porCons(alvo, lista) {
    const max = Math.max(1, ...lista.map((x) => x.vend));
    alvo.innerHTML = lista.map((x, i) => '<li tabindex="0" data-dica="' + esc('<b>' + esc(nomeCons(x.co)) + '</b><br>' + nf(x.vend) +
      ' vendidos · ' + brl(x.valor) + '<br>Pagos: ' + nf(x.pagos) + ' · Em aberto: ' + nf(x.abertos)) + '">' +
      '<span class="pos num">' + (i + 1) + '</span><span><span class="nome">' + esc(nomeCons(x.co)) + '</span>' +
      '<span class="barra"><i class="pg-ok" style="width:' + (100 * x.pagos / max).toFixed(1) + '%"></i><i class="pg-ab" style="width:' +
      (100 * x.abertos / max).toFixed(1) + '%"></i></span></span><span class="val num">' + nf(x.vend) +
      '<span class="sub dim">' + brl(x.valor) + '</span></span></li>').join('') || '<li class="dim">Nenhuma venda neste recorte.</li>';
  }

  /* ── tabela ── */
  const COLS = [
    { k: 'd', t: 'Evento', v: (x) => x.d + ' ' + x.ev },
    { k: 'pl', t: 'Veículo', v: (x) => x.pl },
    { k: 'rz', t: 'Comprador', v: (x) => (x.rz || '').toLowerCase() },
    { k: 'la', t: 'Lance', n: true, v: (x) => x.la || 0 },
    { k: 'ap', t: 'Resposta da LM', v: (x) => x.ap + (x.af || '') },
    { k: 'stn', t: 'Status no sistema', v: (x) => x.stn },
    { k: 'vv', t: 'Valor da venda', n: true, v: (x) => x.vv || 0 },
    { k: 'pg', t: 'Pagamento', v: (x) => x.pg },
    { k: 'co', t: 'Consultor', v: (x) => nomeCons(x.co) },
    { k: 'cf', t: 'Conferência', v: (x) => x.cf }
  ];
  const casa = (x) => (!T.ap || x.ap === T.ap) && (!T.pg || x.pg === T.pg) && (!T.cf || x.cf === T.cf) &&
    (!busca || [x.pl, x.ve, x.rz, x.cj, x.em, x.ev, x.id, nomeCons(x.co)].join(' ').toLowerCase().indexOf(busca) >= 0);
  function filtradas() {
    const c = COLS.find((x) => x.k === ordem.k);
    return R.linhas.filter(casa).slice().sort((a, b) => {
      const va = c.v(a); const vb = c.v(b);
      return (va < vb ? -1 : va > vb ? 1 : a.id - b.id) * ordem.dir;
    });
  }
  function resposta(x) {
    const r = RESP[x.ap] || [x.ap, ''];
    let s = '<span class="tag ' + r[1] + '">' + esc(r[0]) + '</span>';
    if (x.vc !== null && x.vc !== undefined) s += '<span class="sub dim">Contra ' + brl(x.vc) + '</span>';
    if (x.af) {
      s += '<span class="sub">Final: <b>' + esc(x.af === 'APROVADO' ? 'Aprovado' : 'Reprovado') + '</b></span>' +
        '<span class="sub dim">' + (x.rt === 'ACEITO' ? 'Comprador aceitou' : 'Comprador: ' + brl(x.rv)) + '</span>';
    }
    return s;
  }
  function tabela() {
    const ls = filtradas();
    $('#n-tab').textContent = nf(ls.length) + (ls.length === 1 ? ' veículo' : ' veículos');
    $('#t-cab').innerHTML = '<tr>' + COLS.map((c) => '<th' + (c.n ? ' class="n"' : '') + '><button class="ord' + (ordem.k === c.k ? ' at' : '') +
      '" type="button" data-k="' + c.k + '">' + esc(c.t) + '<span class="seta-ord">' + (ordem.k === c.k ? (ordem.dir > 0 ? '▲' : '▼') : '') +
      '</span></button></th>').join('') + '</tr>';
    $('#t-corpo').innerHTML = ls.slice(0, mostra).map((x) => {
      const nt = x.nt.length ? ' data-dica="' + esc(x.nt.map(esc).join('<br>')) + '" tabindex="0"' : '';
      return '<tr><td><span class="forte">' + dataBr(x.d) + '</span><span class="sub dim">' + esc(x.ev) + '</span></td>' +
        '<td class="sem-quebra"><span class="forte">' + esc(placaFmt(x.pl)) + '</span><span class="sub dim">' + esc(x.ve) + '</span>' +
        '<span class="sub dim">' + esc(x.an || '') + ' · anúncio ' + x.id + '</span></td>' +
        '<td><span>' + esc(x.rz || '—') + '</span><span class="sub dim">' + esc(cnpjFmt(x.cj)) + '</span></td>' +
        '<td class="n">' + brl(x.la) + '</td>' +
        '<td>' + resposta(x) + '</td>' +
        '<td>' + esc(x.stn || '—') + '<span class="sub dim">' + esc(x.ds) + '</span></td>' +
        '<td class="n">' + brl(x.vv) + '</td>' +
        '<td><span class="tag ' + (TAG_PG[x.pg] || '') + '">' + esc(x.pg) + '</span>' + (x.tp ? '<span class="sub dim">' + dataHoraBr(x.tp) + '</span>' : '') + '</td>' +
        '<td class="sem-quebra">' + esc(nomeCons(x.co)) + '</td>' +
        '<td><span class="tag ' + (TAG_CF[x.cf] || '') + '"' + nt + '>' + esc(x.cf) + (x.nt.length ? ' ⓘ' : '') + '</span></td></tr>';
    }).join('') || '<tr><td colspan="' + COLS.length + '" class="dim">Nenhum veículo neste recorte.</td></tr>';
    const resta = ls.length - mostra;
    $('#mais').hidden = resta <= 0;
    $('#mais').textContent = 'Mostrar mais ' + nf(Math.min(100, resta)) + ' de ' + nf(resta);
  }
  $('#t-cab').addEventListener('click', (ev) => {
    const b = ev.target.closest ? ev.target.closest('button[data-k]') : null;
    if (!b) return;
    const k = b.getAttribute('data-k');
    const c = COLS.find((x) => x.k === k);
    if (ordem.k === k) ordem.dir = -ordem.dir; else ordem = { k: k, dir: c.n ? -1 : 1 };
    tabela();
  });
  $('#busca').addEventListener('input', (ev) => { busca = ev.target.value.trim().toLowerCase(); mostra = 100; tabela(); });
  $('#mais').addEventListener('click', () => { mostra += 100; tabela(); });

  /* ── exportar: as colunas do anexo da LM + o que o sistema diz ── */
  $('#exporta').addEventListener('click', () => {
    const cab = ['DATA DO EVENTO', 'EVENTO', 'PLACA', 'VEÍCULO', 'ANO/MODELO', 'FIPE', 'VALOR DO LANCE', 'RAZÃO SOCIAL', 'CNPJ', 'E-MAIL',
      'CONTATO', 'ID CARS2YOU', 'APROVAÇÃO LM', 'VALOR CONTRA', 'PASSAGENS', 'RETORNO CLIENTE', 'VALOR DO RETORNO', 'APROVAÇÃO FINAL LM',
      'Resposta recebida em', 'Status no sistema', 'Valor da venda no sistema', 'Status de pagamento', 'Pagamento confirmado em',
      'Cancelada em', 'Motivo do cancelamento', 'Situação da transação', 'Consultor', 'Desfecho', 'Conferência', 'Observações'];
    const q = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return s.indexOf(';') >= 0 || s.indexOf('"') >= 0 || s.indexOf(String.fromCharCode(10)) >= 0 ? '"' + s.split('"').join('""') + '"' : s;
    };
    const ls = filtradas();
    const linhas = [cab.map(q).join(';')].concat(ls.map((x) => [dataBr(x.d), x.ev, placaFmt(x.pl), x.ve, x.an, brlc(x.fp), brlc(x.la), x.rz,
      cnpjFmt(x.cj), x.em, x.ct, x.id, x.ap, brlc(x.vc), x.ps, x.rt, brlc(x.rv), x.af, dataHoraBr(x.re || x.fe), x.stn, brlc(x.vv), x.pg,
      dataHoraBr(x.tp), dataHoraBr(x.tc), x.tm, x.ts, nomeCons(x.co), x.ds, x.cf, x.nt.join(' ')].map(q).join(';')));
    const conteudo = String.fromCharCode(0xFEFF) + linhas.join(String.fromCharCode(13, 10));
    const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'resultados-' + D.comitente.toLowerCase() + '-' + D.agora.slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  /* ── desenho ── */
  function kpiPe(el, pares) {
    el.innerHTML = pares.map((p) => '<div><dt>' + esc(p[0]) + '</dt><dd class="num">' + p[1] + '</dd></div>').join('');
  }
  function render() {
    R = calcula(D, F);
    const k = R.kpi;
    $('#k-resp').textContent = nf(k.resp);
    kpiPe($('#p-resp'), [['Eventos', nf(k.eventos)], ['Contrapropostas', nf(k.contra)]]);
    $('#k-aprov').textContent = k.resp ? pc(k.aprovado / k.resp) : '—';
    kpiPe($('#p-aprov'), [['Aprovados direto', nf(k.aprovado)], ['Retirados', nf(k.retirar)]]);
    $('#k-vend').textContent = nf(k.vendidos);
    kpiPe($('#p-vend'), [['Valor vendido', brl(k.valor)], ['Na contraproposta', nf(k.na_contra)]]);
    $('#k-pago').textContent = nf(k.pagos);
    kpiPe($('#p-pago'), [['Aguardando', nf(k.aguardando + k.confirmacao)], ['Em aberto', brl(k.valor_aberto)]]);
    $('#n-funil').textContent = nf(k.resp) + ' respondidos';
    funil($('#funil'), R.funil);
    $('#n-ev').textContent = nf(R.porEvento.length) + (R.porEvento.length === 1 ? ' evento' : ' eventos');
    porEvento($('#l-ev'), R.porEvento);
    const nc = R.contras.reduce((s, x) => s + x.n, 0);
    $('#n-contra').textContent = nf(nc) + ' contrapropostas';
    colunas($('#g-contra'), R.contras.map((x) => ({ rot: x.rot, v: x.n,
      dica: '<b>' + esc(x.rot) + '</b><br>' + nf(x.n) + ' veículos' + (nc ? ' · ' + pc(x.n / nc) + ' das contrapropostas' : '') })),
    'Desfecho das contrapropostas');
    $('#n-cons').textContent = nf(k.vendidos) + ' vendidos';
    porCons($('#l-cons'), R.porCons);
    const alerta = k.divergentes + k.pendentes;
    $('#n-conf').textContent = alerta ? nf(k.divergentes) + ' divergentes · ' + nf(k.pendentes) + ' pendentes' : 'tudo confere';
    $('#n-conf').className = 'tag ' + (k.divergentes ? 'ruim' : k.pendentes ? 'atencao' : 'ok');
    tabela();
  }

  /* ── tema: nasce escuro (regra 7) ── */
  const ICO = {
    claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    escuro: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>'
  };
  function tema(t) {
    document.documentElement.dataset.tema = t;
    const alvo = t === 'escuro' ? 'claro' : 'escuro';
    const b = $('#b-tema');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[alvo] + '</svg>';
    b.setAttribute('aria-label', 'Mudar para o tema ' + alvo);
    b.setAttribute('title', 'Tema ' + alvo);
  }
  tema(document.documentElement.dataset.tema || 'escuro');
  $('#b-tema').addEventListener('click', () => tema(document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'));

  const datas = D.linhas.map((l) => l.d).filter(Boolean).sort();
  const ult = D.arquivos.length ? D.arquivos[D.arquivos.length - 1] : null;
  $('#sub').textContent = D.comitente + ' · eventos de ' + dataBr(datas[0]) + (datas[datas.length - 1] !== datas[0] ? ' a ' + dataBr(datas[datas.length - 1]) : '') +
    (ult ? ' · última resposta ' + dataHoraBr(ult.recebido_em) : '');
  $('#gloss-lista').innerHTML = D.glossario.map((g) => '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>').join('');
  $('#gloss-n').textContent = D.glossario.length + ' termos';
  $('#gerado').textContent = dataHoraBr(D.agora);
  $('#carteira').textContent = dataHoraBr(D.carteira_em);
  $('#avisos').textContent = D.avisos.length ? ' · ' + D.avisos.join(' ') : '';
  render();
}

/* ── 3. glossário ─────────────────────────────────────────────────────── */
DADOS.glossario = [
  ['Resposta da LM', 'A coluna APROVAÇÃO LM do anexo que a LM devolve por e-mail depois de cada evento: Aprovado (aceita o lance), ' +
    'Contraproposta (pede outro valor, em VALOR CONTRA) ou Retirar anúncio (recusa e tira do evento).'],
  ['Desfecho da contraproposta', 'A aba CONTRAPROPOSTA dos e-mails seguintes: o retorno do comprador (aceitou ou ofereceu outro valor) ' +
    'e a decisão final da LM (aprovado ou reprovado).'],
  ['Status no sistema', 'O status da negociação do anúncio no banco da Cars2You, no evento da data respondida.'],
  ['Status de pagamento', 'Pago: negociação vendida ou transação com pagamento confirmado. Em confirmação: aguardando confirmação de ' +
    'pagamento. Aguardando pagamento: venda fechada, boleto em aberto. Cancelada: venda cancelada ou transação cancelada. ' +
    'Sem venda: a negociação não virou venda.'],
  ['Valor da venda', 'O valor da oferta vencedora no sistema. Na contraproposta, é o valor acordado (a contra da LM ou a do comprador).'],
  ['Aceitos pela LM', 'Respostas Aprovado ou Contraproposta. O funil segue com os que viraram venda e, desses, os pagos.'],
  ['Conferência', 'Confere: o sistema está como a LM respondeu. Pendente: a LM já respondeu e a negociação ainda espera alguém. ' +
    'Divergente: o sistema contradiz a resposta (aprovado e não vendido, retirado e vendido, valor da contra diferente). ' +
    'O ⓘ mostra o motivo.'],
  ['Valor da contra', 'A LM manda o valor com centavos; o sistema lança arredondado para cima na centena (R$ 44.517,56 vira R$ 44.600). ' +
    'A conferência compara já na centena.'],
  ['Consultor', 'Responsável pela loja compradora na carteira comercial (pelo CNPJ; sem CNPJ, pela razão social).'],
  ['Exportar CSV', 'Baixa as linhas da tabela no recorte atual, com todas as colunas do anexo da LM e as do sistema. Só funciona com o ' +
    'HTML salvo no computador e aberto no navegador.']
];

/* ── 4. o HTML ──────────────────────────────────────────────────────── */
const ICONE = {
  caixa: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  martelo: '<path d="M14 4l6 6"/><path d="M11 7l6 6"/><path d="M12.5 5.5l-6 6 3 3 6-6"/><path d="M8 13l-5 5 2 2 5-5"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5"/><path d="M12 6v2M12 16v2"/>',
  funil: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  troca: '<path d="M7 7h11l-3-3"/><path d="M17 17H6l3 3"/>',
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7"/><path d="M18 14a6 6 0 013.5 6"/>',
  tabela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
  gloss: '<path d="M4 19V5a2 2 0 012-2h13v18H6a2 2 0 01-2-2z"/><path d="M4 19a2 2 0 012-2h13"/>',
  baixar: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>'
};
const chip = (k) => '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONE[k] + '</svg></span>';
const topoCartao = (ic, tit, idN) => '<div class="cartao-topo">' + chip(ic) + '<h2>' + tit + '</h2>' +
  (idN ? '<span class="dir"><span class="tag" id="' + idN + '">—</span></span>' : '') + '</div>';
const kpiCartao = (ic, rot, id) => '<article class="cartao"><div class="cartao-topo">' + chip(ic) + '<span class="kpi-rot">' + rot +
  '</span></div><p class="kpi-val num" id="k-' + id + '">—</p><dl class="kpi-pe" id="p-' + id + '"></dl></article>';
const LEGENDA_RESP = '<div class="legenda">' + [['r-apr', 'Aprovado'], ['r-con', 'Contraproposta'], ['r-ret', 'Retirar anúncio']]
  .map((o) => '<span><span class="amostra ' + o[0] + '"></span>' + o[1] + '</span>').join('') + '</div>';
const LEGENDA_PG = '<div class="legenda">' + [['pg-ok', 'Pagos'], ['pg-ab', 'Em aberto']]
  .map((o) => '<span><span class="amostra ' + o[0] + '"></span>' + o[1] + '</span>').join('') + '</div>';
const opcoes = (lista) => lista.map((o) => '<option value="' + o[0] + '">' + o[1] + '</option>').join('');

const CSS_PAINEL = [
  '[hidden]{display:none!important}',
  '.topo-acoes select.ctrl{width:168px;text-overflow:ellipsis}@media (min-width:1101px){.topo-acoes{flex-wrap:nowrap}}',
  '.marca svg.logo{fill:#3A4552}[data-tema="escuro"] .marca svg.logo{fill:#FFFFFF}',
  /* resposta da LM e pagamento: paleta validada da Campanha de Audiência (dataviz) nos dois temas */
  ':root{--r-apr:#0E7C5A;--r-con:#A05F00;--r-ret:#C2452D;--pg-ab:#2F63C9}',
  '[data-tema="escuro"]{--r-apr:#2EA878;--r-con:#BE9028;--r-ret:#E0705A;--pg-ab:#487DEA}',
  '.r-apr{background:var(--r-apr)}.r-con{background:var(--r-con)}.r-ret{background:var(--r-ret)}',
  '.pg-ok{background:var(--r-apr)}.pg-ab{background:var(--pg-ab)}',
  '.tag.r-apr,.tag.r-con,.tag.r-ret{color:var(--texto)}',
  '.tag.r-apr{background:color-mix(in srgb,var(--r-apr) 22%,transparent)}',
  '.tag.r-con{background:color-mix(in srgb,var(--r-con) 22%,transparent)}',
  '.tag.r-ret{background:color-mix(in srgb,var(--r-ret) 22%,transparent)}',
  '#dica-g{position:fixed;z-index:40;width:max-content;max-width:min(340px,92vw);background:var(--superficie);',
  'color:var(--texto);border:1px solid var(--borda-forte);border-radius:var(--r-p);box-shadow:var(--sombra);',
  'padding:8px 10px;font-size:12px;line-height:1.5;pointer-events:none;font-variant-numeric:tabular-nums}',
  '.legenda{display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:var(--texto-2);margin:-4px 0 12px}',
  '.amostra{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}',
  '.graf .col-a{fill:var(--acento-cheio)}.graf .base{stroke:var(--borda-forte);stroke-width:1}',
  '.graf .alvo{fill:transparent}.graf .alvo:hover,.graf .alvo:focus{fill:var(--acento-veu);outline:none}',
  '.g2 > .cartao{min-width:0}.c-flex{display:flex;flex-direction:column}',
  '.funil-g{flex:1;display:flex;justify-content:center;align-items:center}.funil-svg{max-width:640px}',
  '.funil-svg .f-rot{fill:var(--texto);font-size:13px;font-weight:600}',
  '.funil-svg .f-pc{fill:var(--texto);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}',
  '.funil-svg .f-forma{fill:color-mix(in srgb,var(--acento-cheio) 20%,transparent);stroke:color-mix(in srgb,var(--acento-cheio) 45%,transparent);stroke-width:1;stroke-linejoin:round}',
  '.funil-svg .f-forma:hover,.funil-svg .f-forma:focus{fill:color-mix(in srgb,var(--acento-cheio) 30%,transparent);outline:none}',
  '[data-tema="escuro"] .funil-svg .f-forma{fill:rgba(255,255,255,.09);stroke:rgba(255,255,255,.20)}',
  '[data-tema="escuro"] .funil-svg .f-forma:hover,[data-tema="escuro"] .funil-svg .f-forma:focus{fill:rgba(255,255,255,.15)}',
  '.funil-svg .f-txt{fill:var(--texto);font-size:13px;font-weight:650;font-variant-numeric:tabular-nums;pointer-events:none}',
  '.funil-svg .f-conv{fill:var(--texto-3);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}',
  '.ev{list-style:none;margin:0;padding:0;display:grid;gap:12px}',
  '.ev li{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) auto;gap:12px;align-items:center;border-radius:6px}',
  '.ev li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.ev .nome{font-size:12.5px;line-height:1.3}',
  '.ev .pilha{display:flex;height:12px;border-radius:4px;overflow:hidden;background:var(--acento-veu)}',
  '.ev .pilha i{display:block;height:100%}.ev .val{font-weight:700;font-size:13px;min-width:28px;text-align:right}',
  '.rank li{border-radius:6px}.rank li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.rank .barra{display:flex}.rank .barra i{border-radius:0}.rank .val{text-align:right}',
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
  '.tag[data-dica]{cursor:help}.mais{margin-top:12px}.tag.nada{background:none;color:var(--texto-3);padding:0;font-weight:500}'
].join('');

const dadosJs = JSON.stringify(DADOS).split('<').join(String.fromCharCode(92) + 'u003c');
const html = '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Painel de Resultados · ' + ac.comitente + '</title><style>' + CSS_TEMA + CSS_PAINEL + '</style></head><body>' +
  '<header class="topo"><div class="topo-in">' +
  '<span class="marca">' + LOGO_EXTENSA + LOGO_CURTA + '</span>' +
  '<div class="topo-tit"><h1>Painel de Resultados</h1><p class="sub" id="sub"></p></div>' +
  '<div class="topo-acoes">' +
  '<select class="ctrl" id="f-data" aria-label="Data do evento"></select>' +
  '<select class="ctrl" id="f-evento" aria-label="Evento"></select>' +
  '<select class="ctrl" id="f-cons" aria-label="Consultor"></select>' +
  '<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button>' +
  '</div></div></header><div id="dica-g" hidden></div>' +
  '<main class="area">' +
  '<section class="g4" aria-label="Indicadores">' +
  kpiCartao('caixa', 'Veículos respondidos', 'resp') + kpiCartao('ok', 'Aprovação direta', 'aprov') +
  kpiCartao('martelo', 'Vendidos', 'vend') + kpiCartao('moeda', 'Pagos', 'pago') +
  '</section>' +
  '<section class="g2">' +
  '<article class="cartao c-flex">' + topoCartao('funil', 'Do lance ao pagamento', 'n-funil') + '<div class="funil-g" id="funil"></div></article>' +
  '<article class="cartao">' + topoCartao('cal', 'Resposta da LM por evento', 'n-ev') + LEGENDA_RESP + '<ul class="ev" id="l-ev"></ul></article>' +
  '</section>' +
  '<section class="g2">' +
  '<article class="cartao">' + topoCartao('troca', 'Desfecho das contrapropostas', 'n-contra') + '<div id="g-contra"></div></article>' +
  '<article class="cartao">' + topoCartao('gente', 'Vendas por consultor', 'n-cons') + LEGENDA_PG + '<ol class="rank" id="l-cons"></ol></article>' +
  '</section>' +
  '<section class="cartao">' + topoCartao('tabela', 'Veículos', 'n-tab') +
  '<div class="barra-tab"><input class="ctrl" id="busca" type="search" placeholder="Buscar placa, veículo, comprador, CNPJ, anúncio…" aria-label="Buscar">' +
  '<select class="ctrl" id="t-ap" aria-label="Resposta da LM"><option value="">Todas as respostas</option>' +
  opcoes([['APROVADO', 'Aprovado'], ['CONTRA', 'Contraproposta'], ['RETIRAR ANUNCIO', 'Retirar anúncio']]) + '</select>' +
  '<select class="ctrl" id="t-pg" aria-label="Pagamento"><option value="">Todo pagamento</option>' +
  opcoes([['Pago', 'Pago'], ['Aguardando pagamento', 'Aguardando pagamento'], ['Em confirmação', 'Em confirmação'], ['Cancelada', 'Cancelada'], ['Sem venda', 'Sem venda']]) + '</select>' +
  '<select class="ctrl" id="t-cf" aria-label="Conferência"><option value="">Toda conferência</option>' +
  opcoes([['Divergente', 'Divergente'], ['Pendente', 'Pendente'], ['Confere', 'Confere'], ['Não encontrado', 'Não encontrado']]) + '</select>' +
  '<span class="tag" id="n-conf">—</span>' +
  '<button class="botao" id="exporta" type="button" data-dica="<b>Para baixar o CSV</b>, salve este HTML no computador ' +
  '(no SharePoint, Baixar; ou Ctrl+S) e abra o arquivo salvo no navegador."><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.baixar + '</svg>Exportar CSV</button></div>' +
  '<div class="rolo alto"><table class="dens"><thead id="t-cab"></thead><tbody id="t-corpo"></tbody></table></div>' +
  '<button class="botao mais" id="mais" type="button" hidden></button>' +
  '</section>' +
  '<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
  '<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span>' +
  '</summary><dl id="gloss-lista"></dl></details>' +
  '<p class="rodape">Atualizado em <span id="gerado">—</span> · respostas da LM por e-mail e banco da plataforma Cars2You · ' +
  'carteira comercial de <span id="carteira">—</span><span id="avisos"></span></p>' +
  '</main><script>' + calcula.toString() + APP.toString() + 'APP(' + dadosJs + ');</script></body></html>';

/* ── 5. o resumo, que as provas conferem ─────────────────────────────── */
const todos = calcula(DADOS, { data: '', evento: '', cons: '' });
const conta = (f) => linhas.filter(f).length;
const porChave = (k) => linhas.reduce((o, l) => { o[l[k]] = (o[l[k]] || 0) + 1; return o; }, {});
const resumo = {
  agora: META.agora_br, anuncios: linhas.length, negociacoes: negs.length, kpi: todos.kpi, funil: todos.funil,
  contras: todos.contras, pagamento: porChave('pg'), conferencia: porChave('cf'), desfecho: porChave('ds'),
  sem_consultor: semCons, com_notas: conta((l) => l.nt.length > 0), avisos: avisos, bytes_html: html.length
};
if (CSS_TEMA.length < 5000) throw new Error('CSS do tema nao injetado (rode _aplica-modelo.js)');
if (LOGO_EXTENSA.indexOf('<svg') !== 0 || LOGO_CURTA.indexOf('<svg') !== 0) throw new Error('logos nao injetadas (rode _aplica-modelo.js)');

return [{ json: { html: html, resumo: resumo } }];
