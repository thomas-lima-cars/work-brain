const WLS = [4, 7];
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
