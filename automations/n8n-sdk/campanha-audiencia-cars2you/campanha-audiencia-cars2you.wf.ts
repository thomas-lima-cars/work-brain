import { workflow, node, trigger, newCredential, expr } from '@n8n/workflow-sdk';

const rodar = trigger({
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: { name: 'Rodar', position: [0, 0] }
});

/* a agenda (Thomas, 07/12: "n8n de hora em hora"): das 9h as 18h, como os
   outros paineis; o fim da campanha mora no Montar Consultas (TRAVA) */
const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'De hora em hora, 9h às 18h',
    position: [0, -208],
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 9-18 * * *' }] } }
  }
});

const consultas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar Consultas',
    position: [224, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const WLS = [4, 7];
const INI = '2026-12-07 00:00:00';
const FIM = '2027-01-01 00:00:00';
const TRAVA = '2027-01-01 10:00';
const STATUS_VENDA = [2, 3, 7];
const FUSO_MIN = -180;
const DB = 'cars2you_production';
const AL_ID_PISO = 3994888;
const OF_ID_PISO = 2111170;
const pad = (n) => String(n).padStart(2, '0');
const agora = new Date(Date.now() + FUSO_MIN * 60000);
const AGORA_BR = agora.getUTCFullYear() + '-' + pad(agora.getUTCMonth() + 1) + '-' + pad(agora.getUTCDate()) +
  ' ' + pad(agora.getUTCHours()) + ':' + pad(agora.getUTCMinutes());
if (AGORA_BR >= TRAVA) return [];
const LISTA_WL = WLS.join(',');
const DIAS = Math.round((Date.parse(FIM.replace(' ', 'T') + 'Z') - Date.parse(INI.replace(' ', 'T') + 'Z')) / 86400000);
if (DIAS > 30) throw new Error('a campanha passou de 30 dias: a mascara de dias estoura (bit 31 e o sinal)');
const LOJA_OK = (s) => s + ".deleted_at IS NULL AND " + s + ".whitelabel_id IN (" + LISTA_WL + ")" +
  " AND " + s + ".name NOT LIKE '%teste%'" +
  " AND " + s + ".id NOT IN (SELECT es.shop_id FROM event_shops es WHERE es.shop_id IS NOT NULL)";
const LOJA_TESTE = "SELECT st.id FROM shops st WHERE st.name LIKE '%teste%'";
const NEG_REAL = (an) => an + ".advertisement_id NOT IN (SELECT ta.id FROM advertisements ta WHERE ta.shop_id IN (" + LOJA_TESTE + "))";
const EVENTO_REAL = (e) => " AND IFNULL(" + e + ".name, '') NOT LIKE '%teste%' AND IFNULL(" + e + ".name, '') NOT LIKE '%treinamento%'" +
  " AND IFNULL(" + e + ".name, '') NOT LIKE '%demonstra%'";
const NA_JANELA = (col) => col + " >= '" + INI + "' AND " + col + " < '" + FIM + "'";
const DIA = (col) => "DATEDIFF(" + col + ", '" + INI + "')";
const ACESSOS = "access_logs al WHERE al.id > " + AL_ID_PISO + " AND al.shop_id IS NOT NULL AND " + NA_JANELA('al.created_at');
const LANCES = "offers o" +
  " INNER JOIN advertisement_negotiations an ON an.id = o.advs_negotiation_id AND an.deleted_at IS NULL AND " + NEG_REAL('an') +
  " LEFT JOIN events e ON e.id = an.event_id" +
  " WHERE o.deleted_at IS NULL AND o.price > 0 AND o.buyer_shop_id IS NOT NULL" +
  (OF_ID_PISO ? " AND o.id > " + OF_ID_PISO : "") + " AND " + NA_JANELA('o.created_at') + EVENTO_REAL('e');
const COMPRA = "(an.offer_actual_id = o.id AND an.status IN (" + STATUS_VENDA.join(',') + "))";
const TABELAS = [];
TABELAS.push({
  nome: 'acessos',
  de: " FROM (SELECT al.shop_id AS id, BIT_OR(1 << " + DIA('al.created_at') + ") AS dm," +
      " DATE_FORMAT(MAX(al.created_at), '%Y-%m-%d %H:%i') AS ult FROM " + ACESSOS + " GROUP BY al.shop_id) x" +
      " INNER JOIN shops s ON s.id = x.id AND " + LOJA_OK('s'),
  cols: [['id', 'x.id'], ['dm', 'x.dm'], ['ult', 'x.ult']]
});
TABELAS.push({
  nome: 'lances',
  de: " FROM (SELECT o.buyer_shop_id AS id, " + DIA('o.created_at') + " AS d, COUNT(*) AS n," +
      " SUM(IF(" + COMPRA + ", 1, 0)) AS c, ROUND(SUM(IF(" + COMPRA + ", o.price, 0))) AS v" +
      " FROM " + LANCES + " GROUP BY o.buyer_shop_id, " + DIA('o.created_at') + ") x" +
      " INNER JOIN shops s ON s.id = x.id AND " + LOJA_OK('s'),
  cols: [['id', 'x.id'], ['d', 'x.d'], ['n', 'x.n'], ['c', 'x.c'], ['v', 'x.v']]
});
const USUARIO_EXTERNO = "u.deleted_at IS NULL AND TRIM(IFNULL(u.email, '')) <> '' AND IFNULL(u.internal_user, 0) = 0" +
  " AND u.email NOT LIKE '%@cars2you.com.br' AND u.email NOT LIKE '%@itau%' AND u.email NOT LIKE '%@c6bank%'" +
  " AND u.email NOT LIKE '%@lmseminovos.com.br' AND u.email NOT LIKE '%teste%'";
const MAX_LOJAS_USUARIO = 10;
const CNPJ_NORM = (c) => "NULLIF(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(IFNULL(" + c + ", '')), '.', ''), '/', ''), '-', ''), ' ', ''), '')";
const USUARIO_LOJAS = "(SELECT us.user_id AS user_id, COUNT(DISTINCT us.shop_id) AS nl, COUNT(DISTINCT " + CNPJ_NORM('sx.cnpj') + ") AS nc" +
  " FROM user_shops us INNER JOIN users u ON u.id = us.user_id LEFT JOIN shops sx ON sx.id = us.shop_id" +
  " WHERE " + USUARIO_EXTERNO + " GROUP BY us.user_id)";
const USUARIO_ACESSO = "(SELECT al.user_id AS user_id, MAX(al.created_at) AS ult FROM access_logs al WHERE al.id > " + AL_ID_PISO +
  " AND al.user_id IS NOT NULL AND " + NA_JANELA('al.created_at') + " GROUP BY al.user_id)";
const CHAVE = "CONCAT(IF(uv.nc <= 1, '1', '0'), IFNULL(DATE_FORMAT(ua.ult, '%Y%m%d%H%i%s'), '00000000000000'), LPAD(9999999999 - us.user_id, 10, '0'))";
const CONTATO = "(SELECT us.shop_id AS shop_id, COUNT(DISTINCT us.user_id) AS qt, MAX(" + CHAVE + ") AS chave" +
  " FROM user_shops us INNER JOIN " + USUARIO_LOJAS + " uv ON uv.user_id = us.user_id AND uv.nl <= " + MAX_LOJAS_USUARIO +
  " LEFT JOIN " + USUARIO_ACESSO + " ua ON ua.user_id = us.user_id GROUP BY us.shop_id)";
const CONTATO_ID = "9999999999 - CAST(SUBSTRING(ct.chave, 16) AS UNSIGNED)";
const UF_CASE = "CASE WHEN UPPER(TRIM(sa.state)) IN ('SP','MG','PR','SC','RJ','GO','RS','BA','MT','DF','CE','MS','ES','PE','PA','SE','AM','MA','RN','PB','AL','PI','RO','TO','AP','AC','RR')" +
  " THEN UPPER(TRIM(sa.state)) WHEN UPPER(TRIM(sa.state)) = 'S.P' THEN 'SP'" +
  " WHEN UPPER(TRIM(sa.state)) = 'RIO DE JANEIRO' THEN 'RJ' WHEN UPPER(TRIM(sa.state)) = 'MATO GROSSO DO SUL' THEN 'MS'" +
  " WHEN UPPER(TRIM(sa.state)) LIKE 'ESPIRITO%SANTO%' THEN 'ES' ELSE NULL END";
TABELAS.push({
  nome: 'lojas',
  de: " FROM shops s" +
      " LEFT JOIN whitelabels w ON w.id = s.whitelabel_id" +
      " LEFT JOIN " + CONTATO + " ct ON ct.shop_id = s.id" +
      " LEFT JOIN users cu ON cu.id = " + CONTATO_ID +
      " LEFT JOIN (SELECT up.user_id AS user_id, MAX(up.phone) AS phone FROM user_profiles up WHERE up.deleted_at IS NULL" +
      " AND TRIM(IFNULL(up.phone, '')) <> '' GROUP BY up.user_id) cp ON cp.user_id = cu.id" +
      " WHERE " + LOJA_OK('s') + " AND (" + NA_JANELA('s.created_at') +
      " OR s.id IN (SELECT al.shop_id FROM " + ACESSOS + ")" +
      " OR s.id IN (SELECT o.buyer_shop_id FROM " + LANCES + "))",
  cols: [
    ['id', 's.id'], ['nome', 's.name'], ['razao', 's.corporate_name'], ['cnpj', 's.cnpj'],
    ['wl', 's.whitelabel_id'], ['canal', 'w.name'],
    ['cad', "DATE_FORMAT(s.created_at, '%Y-%m-%d %H:%i')"], ['sit', 's.situation'],
    ['uf', '(SELECT MIN(' + UF_CASE + ') FROM shop_addresses sa WHERE sa.shop_id = s.id AND sa.deleted_at IS NULL)'],
    ['cidade', '(SELECT MIN(TRIM(sa.city)) FROM shop_addresses sa WHERE sa.shop_id = s.id AND sa.deleted_at IS NULL)'],
    ['tel', 's.comercial_number'], ['zap', 's.whatsapp_number'], ['email_loja', 's.comercial_email'],
    ['contato', 'cu.full_name'], ['email', 'cu.email'], ['tel_contato', 'cp.phone'], ['usuarios', 'ct.qt']
  ]
});
const meta = { ini: INI, fim: FIM, trava: TRAVA, agora_br: AGORA_BR, dias: DIAS, wls: WLS, status_venda: STATUS_VENDA,
  al_id_piso: AL_ID_PISO, of_id_piso: OF_ID_PISO };
return TABELAS.map((t, i) => {
  const sql = "SELECT COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(" + t.cols.map((c) => c[1]).join(', ') + ")) AS linhas" + t.de;
  const u = sql.toUpperCase();
  if (u.indexOf('OVER (') >= 0 || u.indexOf('OVER(') >= 0) throw new Error('funcao de janela em ' + t.nome + ' (o MCP rejeita)');
  if (u.indexOf('WITH ROLLUP') >= 0) throw new Error('WITH ROLLUP em ' + t.nome + ' (o MCP rejeita)');
  return { json: { queryName: t.nome, tabela: t.nome, database: DB, sql: sql, cols: t.cols.map((c) => c[0]), idx: i, meta: meta } };
});
` }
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
    position: [672, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const CSS_TEMA = [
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
const LOGO_EXTENSA = '<svg viewBox="0 0 933 168" class="logo logo-extensa" role="img" aria-label="Cars2You" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xml:space="preserve" overflow="hidden"><defs><clipPath id="c2y-recorte"><rect x="20" y="14" width="933" height="168"/></clipPath></defs><g clip-path="url(#c2y-recorte)" transform="translate(-20 -14)"><path d="M540.418 63.9703 540.418 38.9851 465.463 38.9851 465.463 14 540.418 14 540.418 38.9851 565.403 38.9851 565.403 63.9703 540.418 63.9703ZM465.463 138.926 465.463 88.9554 490.448 88.9554 490.448 113.941 565.403 113.941 565.403 138.926 465.463 138.926ZM490.448 88.9554 490.448 63.9703 540.418 63.9703 540.418 88.9554 490.448 88.9554Z"/><path d="M319.749 43.3825 314.752 64.0702C310.355 61.7716 303.959 60.5723 298.862 60.5723 285.57 60.5723 276.075 69.9667 276.075 86.257L276.075 138.926 255.188 138.926 255.188 43.1826 275.875 43.1826 275.875 53.9762C282.172 44.8816 291.966 40.6841 303.659 40.6841 315.352 40.6841 314.952 41.4836 319.749 43.3825Z"/><path d="M404.199 67.1684C398.402 63.5705 386.51 58.9732 374.617 58.9732 362.724 58.9732 356.527 63.5705 356.527 70.3665 356.527 77.1624 363.523 78.9613 372.318 80.2606L382.212 81.7597C403.1 84.7579 415.492 93.6526 415.492 110.043 415.492 126.433 399.502 141.324 371.918 141.324 344.335 141.324 344.834 139.425 330.843 129.032L340.537 113.341C347.433 118.638 356.527 123.135 372.118 123.135 387.709 123.135 393.905 118.638 393.905 111.442 393.905 104.246 388.708 102.447 377.315 100.848L367.321 99.5491C346.134 96.6508 334.84 86.8566 334.84 71.4658 334.84 56.075 350.031 40.7841 374.417 40.7841 398.802 40.7841 403.3 44.4819 413.194 50.8781L404.199 67.1684Z"/><path d="M644.656 182 621.47 182 655.749 121.736 613.275 45.6811 636.761 45.6811 667.542 100.648 697.225 45.6811 720.211 45.6811 644.656 182Z"/><path d="M952.772 100.848C952.772 131.33 930.786 143.923 908.399 143.923 886.012 143.923 864.025 131.33 864.025 100.848L864.025 45.6811 885.013 45.6811 885.013 98.9494C885.013 117.438 895.307 124.234 908.399 124.234 921.491 124.234 931.785 117.438 931.785 98.9494L931.785 45.6811 952.772 45.6811 952.772 100.848Z"/><path d="M106.376 55.975 92.9842 70.2665C86.2882 63.9703 79.1924 60.3724 69.9979 60.3724 53.9075 60.3724 41.7148 72.9649 41.7148 91.0541 41.7148 109.143 53.9075 121.736 69.9979 121.736 86.0883 121.736 87.3876 117.438 93.4839 111.742L106.376 126.133C97.6814 136.227 84.8891 141.424 70.5976 141.424 40.1157 141.424 20.2275 119.737 20.2275 91.0541 20.2275 62.3712 40.1157 40.6841 70.5976 40.6841 101.079 40.6841 97.8813 45.881 106.376 55.975Z"/><path d="M221.908 138.926 201.02 138.926 201.02 127.432C194.424 135.927 184.53 141.424 170.938 141.424 144.154 141.424 123.066 120.337 123.066 91.0541 123.066 61.7716 144.154 40.6841 170.938 40.6841 197.722 40.6841 194.424 46.2808 201.02 54.7757L201.02 43.1826 221.908 43.1826 221.908 138.926ZM144.554 91.0541C144.554 107.844 155.447 121.736 173.436 121.736 191.426 121.736 202.319 108.544 202.319 91.0541 202.319 73.5645 190.726 60.3724 173.436 60.3724 156.147 60.3724 144.554 74.2641 144.554 91.0541Z"/><path d="M835.143 93.5527C835.143 122.236 813.156 143.923 783.573 143.923 753.991 143.923 732.104 122.236 732.104 93.5527 732.104 64.8697 753.991 43.1826 783.573 43.1826 813.156 43.1826 835.143 64.8697 835.143 93.5527ZM753.591 93.5527C753.591 111.642 766.483 124.234 783.573 124.234 800.663 124.234 813.655 111.642 813.655 93.5527 813.655 75.4634 800.663 62.8709 783.573 62.8709 766.483 62.8709 753.591 75.4634 753.591 93.5527Z"/></g></svg>';
const LOGO_CURTA = '<svg viewBox="0 0 990 454" class="logo logo-curta" role="img" aria-label="Cars2You" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xml:space="preserve" overflow="hidden"><g transform="translate(96 -197)"><path d="M219.78 138.258 185.583 175.273C168.521 158.969 150.376 149.642 126.952 149.642 85.8876 149.642 54.8003 182.25 54.8003 229.179 54.8003 276.108 85.8876 308.716 126.952 308.716 150.448 308.716 171.341 297.553 186.885 282.791L219.78 320.099C197.585 346.245 164.98 359.758 128.47 359.758 50.7517 359.684 0 303.501 0 229.179 0 154.856 50.7517 98.6001 128.542 98.6001 164.98 98.6001 198.163 112.04 219.851 138.258L219.78 138.258Z" transform="matrix(1 0 0 1.00131 -96 197)"/><path d="M532.291 143.822 532.291 71.87 342.436 71.87 342.436 0 532.291 0 532.291 71.9516 595.599 71.9516 595.599 143.903 532.291 143.903 532.291 143.822ZM342.436 359.676 342.436 215.855 405.744 215.855 405.744 287.806 595.599 287.806 595.599 359.758 342.436 359.758 342.436 359.676ZM405.673 215.773 405.673 143.822 532.218 143.822 532.218 215.773 405.673 215.773Z" transform="matrix(1 0 0 1.00131 -96 197)"/><path d="M796.971 453.029 737.768 453.029 825.344 296.331 716.85 98.6001 776.851 98.6001 855.451 241.52 931.303 98.6001 990 98.6001 796.971 453.029Z" transform="matrix(1 0 0 1.00131 -96 197)"/></g></svg>';
const PONTOS = { cad: 8, log: 1, lan: 3, com: 8 };
const pedidos = $('Montar Consultas').all().map((i) => i.json);
const respostas = $('MCP Consultas').all();
if (respostas.length !== pedidos.length) {
  throw new Error('MCP Consultas devolveu ' + respostas.length + ' respostas para ' + pedidos.length +
    ' consultas. Sem par um a um nao da para saber qual e qual.');
}
const T = {};
pedidos.forEach((p, i) => {
  const r = respostas[i] ? respostas[i].json : null;
  const sc = r ? (r.structuredContent || r) : null;
  if (!sc || !sc.rows || !sc.columns) {
    throw new Error('A consulta ' + p.queryName + ' nao voltou do MCP: ' + JSON.stringify(r).slice(0, 400));
  }
  const row = sc.rows[0] || [];
  const total = Number(row[sc.columns.indexOf('total')]);
  let linhas = row[sc.columns.indexOf('linhas')];
  if (typeof linhas === 'string') linhas = JSON.parse(linhas);
  if (linhas === null || linhas === undefined) linhas = [];
  if (!Number.isFinite(total) || linhas.length !== total) {
    throw new Error('Pacote incompleto em ' + p.queryName + ': o banco contou ' + total + ' linhas e chegaram ' +
      linhas.length + '. Publicar meia tabela e pior que nao publicar.');
  }
  T[p.queryName] = linhas.map((arr) => {
    if (arr.length !== p.cols.length) throw new Error(p.queryName + ': linha com ' + arr.length + ' colunas, esperadas ' + p.cols.length);
    const o = {};
    p.cols.forEach((k, j) => { o[k] = arr[j]; });
    return o;
  });
});
['acessos', 'lances', 'lojas'].forEach((k) => {
  if (!T[k]) throw new Error('A consulta ' + k + ' nao veio do Montar Consultas');
});
const META = pedidos[0].meta;
const avisos = [];
const num = (x) => (x === null || x === undefined || x === '' ? 0 : Number(x));
const txt = (x) => (x === null || x === undefined ? '' : String(x).trim());
const diaDe = (dataHora) => {
  if (!dataHora) return -1;
  const a = Date.parse(String(dataHora).slice(0, 10) + 'T00:00:00Z');
  const b = Date.parse(META.ini.slice(0, 10) + 'T00:00:00Z');
  return Math.round((a - b) / 86400000);
};
const porId = {};
const lojas = T.lojas.map((l) => {
  const cd = diaDe(l.cad);
  const o = {
    i: num(l.id), n: txt(l.nome) || ('Loja ' + l.id), r: txt(l.razao), j: txt(l.cnpj), w: num(l.wl), c: txt(l.cad),
    cd: cd >= 0 && cd < META.dias ? cd : -1, s: l.sit === null || l.sit === undefined ? null : num(l.sit),
    u: txt(l.uf), ci: txt(l.cidade), t: txt(l.tel), z: txt(l.zap), el: txt(l.email_loja),
    ct: txt(l.contato), e: txt(l.email), tc: txt(l.tel_contato), q: num(l.usuarios), dm: 0, ul: '', ld: []
  };
  porId[o.i] = o;
  return o;
});
const canais = {};
T.lojas.forEach((l) => { canais[num(l.wl)] = txt(l.canal) || ('Canal ' + l.wl); });
const garante = (id, de) => {
  if (porId[id]) return porId[id];
  const o = { i: id, n: 'Loja ' + id, r: '', j: '', w: 0, c: '', cd: -1, s: null, u: '', ci: '', t: '', z: '', el: '',
    ct: '', e: '', tc: '', q: 0, dm: 0, ul: '', ld: [] };
  porId[id] = o;
  lojas.push(o);
  avisos.push('A loja ' + id + ' veio em ' + de + ' e não na consulta de lojas: entrou sem dados de cadastro.');
  return o;
};
T.acessos.forEach((a) => {
  const o = garante(num(a.id), 'acessos');
  o.dm = num(a.dm);
  o.ul = txt(a.ult);
});
T.lances.forEach((a) => {
  const o = garante(num(a.id), 'lances');
  const d = num(a.d);
  if (d < 0 || d >= META.dias) throw new Error('lance fora da janela da campanha: loja ' + a.id + ', dia ' + d);
  o.ld.push([d, num(a.n), num(a.c), num(a.v)]);
});
lojas.sort((a, b) => a.i - b.i);
const semContato = lojas.filter((l) => !l.e && !l.el).length;
if (semContato) avisos.push(semContato + ' lojista(s) sem e-mail de contato (nem do usuário externo nem da loja).');
const hojeIdx = Math.min(META.dias - 1, Math.max(0, diaDe(META.agora_br)));
const DADOS = {
  ini: META.ini.slice(0, 10), fim: META.fim.slice(0, 10), dias: META.dias, hoje: hojeIdx, agora: META.agora_br,
  pts: PONTOS, n_canais: META.wls.length, canais: Object.keys(canais).map((k) => [Number(k), canais[k]]).sort((a, b) => a[0] - b[0]),
  lojas: lojas, avisos: avisos
};
function calcula(D, F) {
  const P = D.pts;
  const bits = (m) => { let n = 0; let x = m; while (x > 0) { n += x % 2; x = Math.floor(x / 2); } return n; };
  const temDia = (m, d) => Math.floor(m / Math.pow(2, d)) % 2 === 1;
  const noCanal = D.lojas.filter((l) => !F.wl || String(l.w) === String(F.wl));
  const linhas = [];
  noCanal.forEach((l) => {
    const novo = l.cd >= 0;
    if (F.tipo === 'novo' && !novo) return;
    if (F.tipo === 'base' && novo) return;
    let lan = 0; let com = 0; let val = 0;
    l.ld.forEach((x) => { lan += x[1]; com += x[2]; val += x[3]; });
    const dias = bits(l.dm);
    const p = { cad: novo ? P.cad : 0, log: dias * P.log, lan: lan * P.lan, com: com * P.com };
    p.tot = p.cad + p.log + p.lan + p.com;
    const tag = com > 0 ? 'score_comprador' : lan > 0 ? 'score_oferta_sem_compra' : dias > 0 ? 'score_so_acessa' : 'score_inativo';
    linhas.push({ l: l, novo: novo, dias: dias, lan: lan, com: com, val: val, p: p, tag: tag });
  });
  linhas.sort((a, b) => b.p.tot - a.p.tot || b.com - a.com || b.lan - a.lan || b.dias - a.dias ||
    (a.l.n < b.l.n ? -1 : a.l.n > b.l.n ? 1 : a.l.i - b.l.i));
  linhas.forEach((x, k) => { x.pos = k + 1; });
  const soma = (f) => linhas.reduce((s, x) => s + f(x), 0);
  const tots = linhas.map((x) => x.p.tot).sort((a, b) => a - b);
  const mediana = !tots.length ? 0 : tots.length % 2 ? tots[(tots.length - 1) / 2] : (tots[tots.length / 2 - 1] + tots[tots.length / 2]) / 2;
  const origem = { cad: soma((x) => x.p.cad), log: soma((x) => x.p.log), lan: soma((x) => x.p.lan), com: soma((x) => x.p.com) };
  const kpi = {
    lojistas: linhas.length, novos: linhas.filter((x) => x.novo).length, base: linhas.filter((x) => !x.novo).length,
    pontos: origem.cad + origem.log + origem.lan + origem.com,
    media: linhas.length ? (origem.cad + origem.log + origem.lan + origem.com) / linhas.length : 0, mediana: mediana,
    dias_login: soma((x) => x.dias), logaram: linhas.filter((x) => x.dias > 0).length,
    lances: soma((x) => x.lan), ofertantes: linhas.filter((x) => x.lan > 0).length,
    compras: soma((x) => x.com), compradores: linhas.filter((x) => x.com > 0).length, valor: soma((x) => x.val)
  };
  const e1 = noCanal.filter((l) => l.cd >= 0);
  const e2 = e1.filter((l) => l.s === 3);
  const e3 = e2.filter((l) => l.dm > 0);
  const e4 = e3.filter((l) => l.ld.some((x) => x[1] > 0));
  const e5 = e4.filter((l) => l.ld.some((x) => x[2] > 0));
  const funil = [['Novos cadastros', e1.length], ['Aprovados', e2.length], ['Logaram', e3.length],
    ['Deram lance', e4.length], ['Compraram', e5.length]];
  const FAIXAS = [[1, 5], [6, 10], [11, 20], [21, 50], [51, 100], [101, Infinity]];
  const faixas = FAIXAS.map((f) => {
    const dentro = linhas.filter((x) => x.p.tot >= f[0] && x.p.tot <= f[1]);
    return { rot: f[1] === Infinity ? f[0] + '+' : f[0] + '–' + f[1], n: dentro.length,
      pts: dentro.reduce((s, x) => s + x.p.tot, 0) };
  });
  const dia = [];
  for (let d = 0; d <= D.hoje; d++) dia.push({ d: d, cad: 0, log: 0, lan: 0, com: 0, lojas: 0 });
  linhas.forEach((x) => {
    const l = x.l;
    const ativo = {};
    if (x.novo && l.cd <= D.hoje) { dia[l.cd].cad += P.cad; ativo[l.cd] = 1; }
    for (let d = 0; d <= D.hoje; d++) if (temDia(l.dm, d)) { dia[d].log += P.log; ativo[d] = 1; }
    l.ld.forEach((y) => { if (y[0] <= D.hoje) { dia[y[0]].lan += y[1] * P.lan; dia[y[0]].com += y[2] * P.com; ativo[y[0]] = 1; } });
    Object.keys(ativo).forEach((d) => { dia[Number(d)].lojas += 1; });
  });
  return { linhas: linhas, kpi: kpi, origem: origem, funil: funil, faixas: faixas, dia: dia };
}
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
  const brl = (n) => 'R$ ' + nf(n);
  const dataBr = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '');
  const dataHoraBr = (s) => (s ? dataBr(s) + ' ' + s.slice(11, 16) : '');
  const diaRot = (d) => {
    const t = new Date(Date.parse(D.ini + 'T12:00:00Z') + d * 86400000);
    return String(t.getUTCDate()).padStart(2, '0') + '/' + String(t.getUTCMonth() + 1).padStart(2, '0');
  };
  const ORIGENS = [['cad', 'Novo cadastro'], ['log', 'Login diário'], ['lan', 'Lances'], ['com', 'Compras']];
  const nomeCanal = {};
  D.canais.forEach((c) => { nomeCanal[c[0]] = c[1]; });
  const F = { wl: '', tipo: '' };
  let R = null;
  let ordem = { k: 'pos', dir: 1 };
  let busca = '';
  let mostra = 100;
  $('#f-canal').innerHTML = '<option value="">Todos os canais</option>' +
    D.canais.map((c) => '<option value="' + c[0] + '">' + esc(c[1]) + '</option>').join('');
  $('#f-canal').addEventListener('change', (ev) => { F.wl = ev.target.value; mostra = 100; render(); });
  $('#f-tipo').addEventListener('change', (ev) => { F.tipo = ev.target.value; mostra = 100; render(); });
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
  function funil(alvo, etapas) {
    const W = 640; const COL_ROT = 120; const COL_PC = 60; const FW = W - COL_ROT - COL_PC - 16;
    const ALT_F = 38; const VAO = 20; const v0 = etapas[0][1] || 0;
    const MIN_F = 3 * 7.4 + 16;
    const larg = etapas.map((f) => MIN_F + (FW - MIN_F) * (v0 ? f[1] / v0 : 0));
    const H = etapas.length * ALT_F + (etapas.length - 1) * VAO;
    const c = COL_ROT + 8 + FW / 2;
    let s = '<svg class="graf funil-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Funil dos novos cadastros">';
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
        esc('<b>' + esc(f[0]) + '</b><br>' + tn + ' lojistas · ' + pcTot + ' dos novos cadastros' +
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
  function colunas(alvo, itens, rotAria) {
    const W = 640; const H = 250; const L = 8; const R = 8; const T = 24; const B = 30;
    const iw = W - L - R; const ih = H - T - B; const n = itens.length;
    const max = Math.max(1, ...itens.map((x) => x.v));
    const passo = iw / n; const bw = Math.min(64, passo * 0.62);
    let s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(rotAria) + '">';
    itens.forEach((x, i) => {
      const cx = L + passo * (i + 0.5); const h = ih * x.v / max; const y = T + ih - h;
      s += '<rect class="col-a" x="' + (cx - bw / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + Math.max(0, h).toFixed(1) + '" rx="4"/>' +
        '<rect class="alvo" x="' + (cx - passo / 2).toFixed(1) + '" y="' + T + '" width="' + passo.toFixed(1) + '" height="' + ih +
        '" tabindex="0" data-dica="' + esc(x.dica) + '"/>' +
        '<text class="rotulo" x="' + cx.toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" text-anchor="middle">' + nf(x.v) + '</text>' +
        '<text class="eixo" x="' + cx.toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle">' + esc(x.rot) + '</text>';
    });
    alvo.innerHTML = s + '<line class="base" x1="' + L + '" y1="' + (T + ih) + '" x2="' + (W - R) + '" y2="' + (T + ih) + '"/></svg>';
  }
  function empilhadas(alvo, dias) {
    const W = 800; const H = 270; const L = 46; const R = 8; const T = 12; const B = 30;
    const iw = W - L - R; const ih = H - T - B;
    const total = (x) => x.cad + x.log + x.lan + x.com;
    const max = Math.max(1, ...dias.map(total));
    const passo = iw / Math.max(D.dias, 1); const bw = Math.max(4, passo * 0.64);
    let s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Pontos por dia, por origem">';
    for (let g = 0; g <= 3; g++) {
      const v = max * g / 3; const y = T + ih - ih * g / 3;
      s += '<line class="linha-grade" x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '"/>' +
        '<text class="eixo" x="' + (L - 8) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + nf(Math.round(v)) + '</text>';
    }
    dias.forEach((x) => {
      const cx = L + passo * (x.d + 0.5);
      let y = T + ih;
      ORIGENS.forEach((o) => {
        const h = ih * x[o[0]] / max;
        if (h <= 0) return;
        const hh = Math.max(0.5, h - 1);
        y -= h;
        s += '<rect class="o-' + o[0] + '" x="' + (cx - bw / 2).toFixed(1) + '" y="' + (y + 1).toFixed(1) + '" width="' + bw.toFixed(1) +
          '" height="' + hh.toFixed(1) + '"/>';
      });
      const t = total(x);
      s += '<rect class="alvo" x="' + (cx - passo / 2).toFixed(1) + '" y="' + T + '" width="' + passo.toFixed(1) + '" height="' + ih +
        '" tabindex="0" data-dica="' + esc('<b>' + diaRot(x.d) + '</b> · ' + nf(t) + ' pts · ' + nf(x.lojas) + ' lojistas<br>' +
        ORIGENS.map((o) => '<span class="amostra o-' + o[0] + '"></span>' + o[1] + ': ' + nf(x[o[0]])).join('<br>')) + '"/>';
    });
    for (let d = 0; d < D.dias; d++) {
      if (d % 2 && D.dias > 14) continue;
      s += '<text class="eixo' + (d === D.hoje ? ' forte' : '') + '" x="' + (L + passo * (d + 0.5)).toFixed(1) + '" y="' + (H - 9) +
        '" text-anchor="middle">' + diaRot(d) + '</text>';
    }
    alvo.innerHTML = s + '</svg>';
  }
  function origens(alvo, o) {
    const tot = o.cad + o.log + o.lan + o.com;
    const max = Math.max(1, o.cad, o.log, o.lan, o.com);
    alvo.innerHTML = ORIGENS.map((x) => '<li><span class="amostra o-' + x[0] + '"></span><span><span class="nome">' + x[1] +
      ' <span class="dim">· ' + D.pts[x[0]] + (D.pts[x[0]] === 1 ? ' pt' : ' pts') + '</span></span><span class="barra"><i class="o-' + x[0] +
      '" style="width:' + (100 * o[x[0]] / max).toFixed(1) + '%"></i></span></span>' +
      '<span class="val num">' + nf(o[x[0]]) + '<span class="sub dim">' + (tot ? pc(o[x[0]] / tot) : '—') + '</span></span></li>').join('');
  }
  const COLS = [
    { k: 'pos', t: '#', n: true, v: (x) => x.pos },
    { k: 'nome', t: 'Lojista', v: (x) => x.l.n.toLowerCase() },
    { k: 'canal', t: 'Canal', v: (x) => (nomeCanal[x.l.w] || '').toLowerCase() },
    { k: 'uf', t: 'UF', v: (x) => x.l.u },
    { k: 'tipo', t: 'Tipo', v: (x) => (x.novo ? 0 : 1) },
    { k: 'contato', t: 'Contato', v: (x) => (x.l.ct || x.l.e || '').toLowerCase() },
    { k: 'dias', t: 'Dias de login', n: true, v: (x) => x.dias },
    { k: 'lan', t: 'Lances', n: true, v: (x) => x.lan },
    { k: 'com', t: 'Compras', n: true, v: (x) => x.com },
    { k: 'tot', t: 'Pontos', n: true, v: (x) => x.p.tot }
  ];
  const casa = (x) => {
    if (!busca) return true;
    const l = x.l;
    return [l.n, l.r, l.j, l.ct, l.e, l.el, l.ci, l.u, nomeCanal[l.w]].join(' ').toLowerCase().indexOf(busca) >= 0;
  };
  function filtradas() {
    const c = COLS.find((x) => x.k === ordem.k);
    return R.linhas.filter(casa).slice().sort((a, b) => {
      const va = c.v(a); const vb = c.v(b);
      return (va < vb ? -1 : va > vb ? 1 : a.pos - b.pos) * ordem.dir;
    });
  }
  function tabela() {
    const ls = filtradas();
    $('#n-tab').textContent = nf(ls.length) + (ls.length === 1 ? ' lojista' : ' lojistas');
    $('#t-cab').innerHTML = '<tr>' + COLS.map((c) => '<th' + (c.n ? ' class="n"' : '') + '><button class="ord' + (ordem.k === c.k ? ' at' : '') +
      '" type="button" data-k="' + c.k + '">' + esc(c.t) + '<span class="seta-ord">' + (ordem.k === c.k ? (ordem.dir > 0 ? '▲' : '▼') : '') +
      '</span></button></th>').join('') + '</tr>';
    $('#t-corpo').innerHTML = ls.slice(0, mostra).map((x) => {
      const l = x.l;
      const tel = l.tc || l.z || l.t;
      const pts = '<b>' + nf(x.p.tot) + ' pts</b><br>' + ORIGENS.map((o) => o[1] + ': ' + nf(x.p[o[0]])).join('<br>');
      return '<tr><td class="n dim">' + x.pos + '</td>' +
        '<td><span class="forte">' + esc(l.n) + '</span><span class="sub dim">' + esc([l.r && l.r !== l.n ? l.r : '', l.j].filter(Boolean).join(' · ')) + '</span></td>' +
        '<td class="sem-quebra">' + esc(nomeCanal[l.w] || '—') + '</td>' +
        '<td>' + esc(l.u || '—') + '</td>' +
        '<td>' + (x.novo ? '<span class="tag novo">Novo cadastro</span>' : '<span class="dim">Base</span>') + '</td>' +
        '<td>' + (l.ct ? esc(l.ct) : '<span class="dim">—</span>') + '<span class="sub dim">' + esc(l.e || l.el) + '</span>' +
        '<span class="sub dim">' + esc(tel) + '</span></td>' +
        '<td class="n">' + nf(x.dias) + '</td><td class="n">' + nf(x.lan) + '</td><td class="n">' + nf(x.com) + '</td>' +
        '<td class="n forte"><span tabindex="0" data-dica="' + esc(pts) + '">' + nf(x.p.tot) + '</span></td></tr>';
    }).join('') || '<tr><td colspan="' + COLS.length + '" class="dim">Nenhum lojista neste recorte.</td></tr>';
    const resta = ls.length - mostra;
    $('#mais').hidden = resta <= 0;
    $('#mais').textContent = 'Mostrar mais ' + nf(Math.min(100, resta)) + ' de ' + nf(resta);
  }
  $('#t-cab').addEventListener('click', (ev) => {
    const b = ev.target.closest ? ev.target.closest('button[data-k]') : null;
    if (!b) return;
    const k = b.getAttribute('data-k');
    const c = COLS.find((x) => x.k === k);
    if (ordem.k === k) ordem.dir = -ordem.dir; else ordem = { k: k, dir: c.n && k !== 'pos' ? -1 : 1 };
    tabela();
  });
  $('#busca').addEventListener('input', (ev) => { busca = ev.target.value.trim().toLowerCase(); mostra = 100; tabela(); });
  $('#mais').addEventListener('click', () => { mostra += 100; tabela(); });
  $('#exporta').addEventListener('click', () => {
    const cab = ['Nome', 'E-mail', 'Telefone', 'Empresa', 'Cidade', 'Estado', 'Acessos', 'Ofertas', 'Compras', 'Tags'];
    const q = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      const precisa = [',', '"', String.fromCharCode(10), String.fromCharCode(13)].some((c) => s.indexOf(c) >= 0);
      return precisa ? '"' + s.split('"').join('""') + '"' : s;
    };
    const ls = filtradas();
    const linhas = [cab.join(',')].concat(ls.map((x) => {
      const l = x.l;
      return [l.ct || l.n, l.e || l.el, l.tc || l.z || l.t, l.n, l.ci, l.u, x.dias, x.lan, x.com, x.tag].map(q).join(',');
    }));
    const conteudo = String.fromCharCode(0xFEFF) + linhas.join(String.fromCharCode(13, 10));
    const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'campanha-audiencia-cars2you-' + D.agora.slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  function kpiPe(el, pares) {
    el.innerHTML = pares.map((p) => '<div><dt>' + esc(p[0]) + '</dt><dd class="num">' + p[1] + '</dd></div>').join('');
  }
  function render() {
    R = calcula(D, F);
    const k = R.kpi;
    $('#k-lojistas').textContent = nf(k.lojistas);
    kpiPe($('#p-lojistas'), [['Novos cadastros', nf(k.novos)], ['Já cadastrados', nf(k.base)]]);
    $('#k-pontos').textContent = nf(k.pontos);
    kpiPe($('#p-pontos'), [['Média por lojista', nf(k.media, 1)], ['Mediana', nf(k.mediana, k.mediana % 1 ? 1 : 0)]]);
    $('#k-login').textContent = nf(k.dias_login);
    kpiPe($('#p-login'), [['Lojistas que logaram', nf(k.logaram)], ['Dias por lojista', k.logaram ? nf(k.dias_login / k.logaram, 1) : '—']]);
    $('#k-lances').textContent = nf(k.lances);
    kpiPe($('#p-lances'), [['Lojistas com lance', nf(k.ofertantes)], ['Compras', nf(k.compras) + ' · ' + nf(k.compradores) + ' lojas']]);
    $('#n-funil').textContent = nf(R.funil[0][1]) + ' cadastros';
    funil($('#funil'), R.funil);
    $('#n-faixas').textContent = nf(k.lojistas) + ' lojistas';
    colunas($('#g-faixas'), R.faixas.map((f) => ({ rot: f.rot + ' pts', v: f.n,
      dica: '<b>' + f.rot + ' pontos</b><br>' + nf(f.n) + ' lojistas' + (k.lojistas ? ' · ' + pc(f.n / k.lojistas) : '') +
        '<br>' + nf(f.pts) + ' pts somados' })), 'Lojistas por faixa de pontos');
    $('#n-dia').textContent = nf(k.pontos) + ' pts até ' + diaRot(D.hoje);
    empilhadas($('#g-dia'), R.dia);
    origens($('#l-origem'), R.origem);
    tabela();
  }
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
  $('#sub').textContent = 'Cars2You · ' + D.n_canais + ' canais · ' + dataBr(D.ini) + ' a ' +
    dataBr(new Date(Date.parse(D.fim + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10)) + ' · dia ' + (D.hoje + 1) + ' de ' + D.dias;
  $('#gloss-lista').innerHTML = D.glossario.map((g) => '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>').join('');
  $('#gloss-n').textContent = D.glossario.length + ' termos';
  $('#gerado').textContent = dataHoraBr(D.agora);
  $('#avisos').textContent = D.avisos.length ? ' · ' + D.avisos.join(' ') : '';
  render();
}
DADOS.glossario = [
  ['Campanha', 'De 07/12/2026 00:00 a 31/12/2026 23:59, nos canais Marketplace Cars2You (7) e Trucks2you (4); ' +
    'os demais canais (C6, BTB) ficam fora. Só conta o que acontece dentro desse período.'],
  ['Lojista', 'Loja de um dos dois canais que se cadastrou, acessou a plataforma ou deu lance na campanha. Ficam fora as lojas de teste ' +
    '("teste" no nome) e as donas de evento (comitentes, como bancos e frotistas), que acessam para operar e não para comprar.'],
  ['Pontos', 'Novo cadastro na campanha: 8 pts. Login diário: 1 pt por dia com acesso à plataforma (vários acessos no mesmo dia valem 1). ' +
    'Lance: 3 pts cada. Compra: 8 pts cada.'],
  ['Novo cadastro', 'Loja cadastrada na plataforma dentro da campanha (data de cadastro da loja). As outras são a "Base".'],
  ['Login diário', 'Dia em que a loja tem qualquer acesso registrado na plataforma (a tela de boas-vindas depois do login, a vitrine, ' +
    'um evento ou um anúncio).'],
  ['Lance', 'Oferta com valor, não apagada, numa negociação de verdade (anúncio de loja de teste e evento de teste, treinamento ou ' +
    'demonstração ficam fora). Cada lance conta, inclusive vários no mesmo veículo.'],
  ['Compra', 'Lance da campanha que é o vencedor da negociação, com a negociação em venda (aguardando pagamento, aguardando ' +
    'confirmação ou vendido). Conta no dia do lance; venda cancelada depois deixa de contar.'],
  ['Funil de cadastros', 'Só os novos cadastros do canal escolhido. Aprovados = loja em situação operante (3) hoje; depois, as aprovadas ' +
    'que logaram, dessas as que deram lance, e dessas as que compraram, dentro da campanha. O filtro de tipo não muda o funil.'],
  ['Contato', 'Entre os usuários da loja com e-mail, o exclusivo do CNPJ (todas as lojas dele têm esse CNPJ); empate, o de acesso mais ' +
    'recente na campanha. Internos ficam fora: Cars2You, Itaú, C6, LM Seminovos e quem está ligado a mais de 10 lojas. Telefone do ' +
    'perfil dele; sem esse telefone, o WhatsApp ou o telefone comercial da loja.'],
  ['Exportar CSV', 'Baixa todas as linhas da tabela no recorte atual (filtros e busca), separadas por vírgula, para importar: Nome (o contato; ' +
    'sem contato, o nome da loja), E-mail, Telefone, Empresa, Cidade, Estado, Acessos (dias com login na campanha), Ofertas (lances), ' +
    'Compras e Tags. Cada lojista leva uma tag, na ordem: score_comprador (comprou), score_oferta_sem_compra (deu lance e não comprou), ' +
    'score_so_acessa (só acessou) e score_inativo (sem acesso nos últimos 6 meses; na tabela, o novo cadastro que nunca entrou). Só funciona com o HTML salvo no computador e aberto no navegador; aberto direto no SharePoint, não baixa.'],
  ['Atualização', 'De hora em hora, das 9h às 18h. Os números de hoje são parciais.']
];
const ICONE = {
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7"/><path d="M18 14a6 6 0 013.5 6"/>',
  estrela: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  login: '<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/>',
  martelo: '<path d="M14 4l6 6"/><path d="M11 7l6 6"/><path d="M12.5 5.5l-6 6 3 3 6-6"/><path d="M8 13l-5 5 2 2 5-5"/>',
  funil: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  barras: '<path d="M3 3v18h18"/><path d="M8 17V11"/><path d="M13 17V7"/><path d="M18 17v-4"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  pizza: '<path d="M12 3a9 9 0 109 9h-9z"/><path d="M15 3.5A9 9 0 0120.5 9H15z"/>',
  tabela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
  gloss: '<path d="M4 19V5a2 2 0 012-2h13v18H6a2 2 0 01-2-2z"/><path d="M4 19a2 2 0 012-2h13"/>',
  baixar: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>'
};
const chip = (k) => '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONE[k] + '</svg></span>';
const topoCartao = (ic, tit, idN) => '<div class="cartao-topo">' + chip(ic) + '<h2>' + tit + '</h2>' +
  (idN ? '<span class="dir"><span class="tag" id="' + idN + '">—</span></span>' : '') + '</div>';
const kpiCartao = (ic, rot, id) => '<article class="cartao"><div class="cartao-topo">' + chip(ic) + '<span class="kpi-rot">' + rot +
  '</span></div><p class="kpi-val num" id="k-' + id + '">—</p><dl class="kpi-pe" id="p-' + id + '"></dl></article>';
const LEGENDA = '<div class="legenda">' + [['cad', 'Novo cadastro'], ['log', 'Login diário'], ['lan', 'Lances'], ['com', 'Compras']]
  .map((o) => '<span><span class="amostra o-' + o[0] + '"></span>' + o[1] + '</span>').join('') + '</div>';
const CSS_PAINEL = [
  '[hidden]{display:none!important}',
  '.marca svg.logo{fill:#3A4552}[data-tema="escuro"] .marca svg.logo{fill:#FFFFFF}',
  ':root{--o-cad:#C2452D;--o-log:#2F63C9;--o-lan:#A05F00;--o-com:#0E7C5A}',
  '[data-tema="escuro"]{--o-cad:#E0705A;--o-log:#487DEA;--o-lan:#BE9028;--o-com:#2EA878}',
  '.o-cad{fill:var(--o-cad);background:var(--o-cad)}.o-log{fill:var(--o-log);background:var(--o-log)}',
  '.o-lan{fill:var(--o-lan);background:var(--o-lan)}.o-com{fill:var(--o-com);background:var(--o-com)}',
  '#dica-g{position:fixed;z-index:40;width:max-content;max-width:min(320px,92vw);background:var(--superficie);',
  'color:var(--texto);border:1px solid var(--borda-forte);border-radius:var(--r-p);box-shadow:var(--sombra);',
  'padding:8px 10px;font-size:12px;line-height:1.5;pointer-events:none;font-variant-numeric:tabular-nums}',
  '.legenda{display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:var(--texto-2);margin:-4px 0 8px}',
  '.amostra{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}',
  '.graf .col-a{fill:var(--acento-cheio)}.graf .base{stroke:var(--borda-forte);stroke-width:1}',
  '.graf .alvo{fill:transparent}.graf .alvo:hover,.graf .alvo:focus{fill:var(--acento-veu);outline:none}',
  '.graf .eixo.forte{fill:var(--texto);font-weight:700}',
  '.g21{display:grid;gap:var(--gap);grid-template-columns:minmax(0,2fr) minmax(0,1fr)}',
  '@media (max-width:1100px){.g21{grid-template-columns:1fr}}',
  '.g2 > .cartao,.g21 > .cartao{min-width:0}',
  '.c-flex{display:flex;flex-direction:column}',
  '.funil-g{flex:1;display:flex;justify-content:center;align-items:center}',
  '.funil-svg{max-width:640px}',
  '.funil-svg .f-rot{fill:var(--texto);font-size:13px;font-weight:600}',
  '.funil-svg .f-pc{fill:var(--texto);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}',
  '.funil-svg .f-forma{fill:color-mix(in srgb,var(--acento-cheio) 20%,transparent);stroke:color-mix(in srgb,var(--acento-cheio) 45%,transparent);stroke-width:1;stroke-linejoin:round}',
  '.funil-svg .f-forma:hover,.funil-svg .f-forma:focus{fill:color-mix(in srgb,var(--acento-cheio) 30%,transparent);outline:none}',
  '[data-tema="escuro"] .funil-svg .f-forma{fill:rgba(255,255,255,.09);stroke:rgba(255,255,255,.20)}',
  '[data-tema="escuro"] .funil-svg .f-forma:hover,[data-tema="escuro"] .funil-svg .f-forma:focus{fill:rgba(255,255,255,.15)}',
  '.funil-svg .f-txt{fill:var(--texto);font-size:13px;font-weight:650;font-variant-numeric:tabular-nums;pointer-events:none}',
  '.funil-svg .f-conv{fill:var(--texto-3);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}',
  '.orig{list-style:none;margin:0;padding:0;display:grid;gap:16px}',
  '.orig li{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center}',
  '.orig .nome{display:block;font-size:13px;font-weight:600;margin-bottom:6px}',
  '.orig .barra{display:block;height:8px;border-radius:4px;background:var(--acento-veu);overflow:hidden}',
  '.orig .barra i{display:block;height:100%;border-radius:4px}',
  '.orig .val{text-align:right;font-weight:700;font-size:13px}',
  '.barra-tab{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:-2px 0 12px}',
  '.barra-tab input{flex:1;min-width:200px}',
  '.botao{display:inline-flex;align-items:center;gap:6px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;',
  'padding:7px 12px;border-radius:var(--r-p);border:1px solid var(--borda-forte);background:var(--superficie-2);color:var(--texto)}',
  '.botao:hover{border-color:var(--acento)}.botao svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
  '.rolo.alto{max-height:640px;overflow:auto}',
  'table.dens thead th{text-align:center;position:sticky;top:0;background:var(--superficie);z-index:1}',
  'table.dens td{vertical-align:top}table.dens td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}table.dens th.n{white-space:nowrap}',
  'table.dens .forte{font-weight:700}table.dens td.sem-quebra{white-space:nowrap}',
  'button.ord{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;display:inline-flex;gap:4px;align-items:center;white-space:nowrap}',
  'button.ord.at{color:var(--texto)}button.ord:focus-visible{outline:2px solid var(--acento);outline-offset:2px}',
  '.seta-ord{font-size:9px;min-width:8px}',
  '.dim{color:var(--texto-3)}.sub{display:block;font-size:11px}',
  '.tag.novo{background:color-mix(in srgb,var(--o-cad) 18%,transparent);color:var(--texto)}',
  '.mais{margin-top:12px}'
].join('');
const dadosJs = JSON.stringify(DADOS).split('<').join(String.fromCharCode(92) + 'u003c');
const html = '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Campanha de Audiência Cars2You</title><style>' + CSS_TEMA + CSS_PAINEL + '</style></head><body>' +
  '<header class="topo"><div class="topo-in">' +
  '<span class="marca">' + LOGO_EXTENSA + LOGO_CURTA + '</span>' +
  '<div class="topo-tit"><h1>Campanha de Audiência</h1><p class="sub" id="sub"></p></div>' +
  '<div class="topo-acoes">' +
  '<select class="ctrl" id="f-canal" aria-label="Canal"></select>' +
  '<select class="ctrl" id="f-tipo" aria-label="Tipo de lojista"><option value="">Todos os lojistas</option>' +
  '<option value="novo">Novos cadastros</option><option value="base">Base (já cadastrados)</option></select>' +
  '<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button>' +
  '</div></div></header><div id="dica-g" hidden></div>' +
  '<main class="area">' +
  '<section class="g4" aria-label="Indicadores">' +
  kpiCartao('gente', 'Lojistas pontuando', 'lojistas') + kpiCartao('estrela', 'Pontos distribuídos', 'pontos') +
  kpiCartao('login', 'Dias de login', 'login') + kpiCartao('martelo', 'Lances', 'lances') +
  '</section>' +
  '<section class="g2">' +
  '<article class="cartao c-flex">' + topoCartao('funil', 'Funil de cadastros', 'n-funil') + '<div class="funil-g" id="funil"></div></article>' +
  '<article class="cartao">' + topoCartao('barras', 'Distribuição de pontos', 'n-faixas') +
  '<div id="g-faixas" data-rot="Lojistas por faixa de pontos"></div></article>' +
  '</section>' +
  '<section class="g21">' +
  '<article class="cartao">' + topoCartao('cal', 'Pontos por dia', 'n-dia') + LEGENDA + '<div id="g-dia"></div></article>' +
  '<article class="cartao">' + topoCartao('pizza', 'De onde vêm os pontos', '') + '<ul class="orig" id="l-origem"></ul></article>' +
  '</section>' +
  '<section class="cartao">' + topoCartao('tabela', 'Lojistas', 'n-tab') +
  '<div class="barra-tab"><input class="ctrl" id="busca" type="search" placeholder="Buscar lojista, CNPJ, contato, cidade…" aria-label="Buscar">' +
  '<button class="botao" id="exporta" type="button" data-dica="<b>Para baixar o CSV</b>, salve este HTML no computador ' +
  '(no SharePoint, Baixar; ou Ctrl+S) e abra o arquivo salvo no navegador. Aberto direto no SharePoint, o botão não baixa."><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.baixar + '</svg>Exportar CSV</button></div>' +
  '<div class="rolo alto"><table class="dens"><thead id="t-cab"></thead><tbody id="t-corpo"></tbody></table></div>' +
  '<button class="botao mais" id="mais" type="button" hidden></button>' +
  '</section>' +
  '<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
  '<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span>' +
  '</summary><dl id="gloss-lista"></dl></details>' +
  '<p class="rodape">Atualizado em <span id="gerado">—</span> · banco da plataforma Cars2You<span id="avisos"></span></p>' +
  '</main><script>' + calcula.toString() + APP.toString() + 'APP(' + dadosJs + ');</script></body></html>';
const todos = calcula(DADOS, { wl: '', tipo: '' });
const resumo = {
  janela: [META.ini, META.fim], agora: META.agora_br, hoje: hojeIdx,
  consultas: { acessos: T.acessos.length, lances: T.lances.length, lojas: T.lojas.length },
  kpi: todos.kpi, origem: todos.origem, funil: todos.funil, faixas: todos.faixas,
  top: todos.linhas.slice(0, 5).map((x) => ({ id: x.l.i, pontos: x.p.tot, dias: x.dias, lances: x.lan, compras: x.com, novo: x.novo })),
  avisos: avisos, bytes_html: html.length
};
if (CSS_TEMA.length < 5000) throw new Error('CSS do tema nao injetado (rode _aplica-modelo.js)');
if (LOGO_EXTENSA.indexOf('<svg') !== 0 || LOGO_CURTA.indexOf('<svg') !== 0) throw new Error('logos nao injetadas (rode _aplica-modelo.js)');
return [{ json: { html: html, resumo: resumo } }];
` }
  }
});

const arquivo = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Virar Arquivo',
    position: [896, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const FUSO_MIN = -180;
const PASTA = 'Campanha de Audiencia Cars2You';
const PREFIXO = 'campanha-audiencia-cars2you';
const MIN_BYTES = 40 * 1024;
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
    position: [1120, 0],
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

export default workflow('campanha-audiencia-cars2you', 'Campanha de Audiência Cars2You')
  .add(rodar)
  .to(consultas)
  .to(mcp)
  .to(painel)
  .to(arquivo)
  .to(subir)
  .add(agenda)
  .to(consultas);
