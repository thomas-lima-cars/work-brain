/* Nó Code "Montar Consultas" do workflow Distribuir Carteira (distribuição automática, pedido de 21/12/2026).

   Entra: as linhas da Data Table "Carteira Clientes" ($('Ler Carteira')). Sai: dois itens para o MCP do banco, cada
   um numa linha só (COUNT(*) + JSON_ARRAYAGG, o teto de 50 linhas do MCP):
     lojas   as lojas acompanhadas pela distribuição: Cars2You (WL 7) e Trucks2you (WL 4) cadastradas desde INICIO,
             mais os CNPJ que estão com o Marketing ou foram distribuídos (origem_consultor marketing/distribuicao),
             com a última oferta e o último acesso de cada loja
     ativos  os CNPJ da carteira com acesso nos últimos 6 meses (desempate da distribuição)
   Lojas fora: apagadas, com "teste" no nome e as de comitente (event_shops), como nos painéis.
   Medido em 21/12 pela conexão direta: lojas de um ano de cadastros (2.815) 7,6 s; ativos com 2.303 CNPJ 3,6 s
   (com o piso de id no EXISTS; sem ele, 11,6 s). O MCP corta em ~16 s. */
const INICIO = '__INICIO__';          /* dia em que a distribuição ligou: só cadastro daqui pra frente (Thomas, 21/12) */
const PISO_ACESSO = 2397202;          /* id do access_logs em 21/06/2026: só estreita a busca; a data é que vale */
const DB = 'cars2you_production';
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
const so14 = (x) => { if (/[A-Za-z]/.test(txt(x))) return ''; const d = txt(x).replace(/\D/g, ''); return d && d.length <= 14 ? d.padStart(14, '0') : ''; };
const linhas = $('Ler Carteira').all().map((i) => i.json).filter((r) => r && r.cnpj);

const acompanhados = {};
const daCarteira = {};
linhas.forEach((r) => {
  const c = so14(r.cnpj);
  if (!c) return;
  const o = txt(r.origem_consultor);
  if (o === 'marketing' || o === 'distribuicao') acompanhados[c] = 1;
  else daCarteira[c] = 1;
});
const lista = (o) => Object.keys(o).map((c) => "'" + c + "'").join(',');
const LOJA_OK = "s.deleted_at IS NULL AND s.whitelabel_id IN (4, 7) AND s.name NOT LIKE '%teste%'" +
  " AND s.id NOT IN (SELECT es.shop_id FROM event_shops es WHERE es.shop_id IS NOT NULL)";
const UF = "(SELECT MIN(CASE WHEN CHAR_LENGTH(TRIM(sa.state)) = 2 THEN UPPER(TRIM(sa.state)) END)" +
  " FROM shop_addresses sa WHERE sa.shop_id = s.id AND sa.deleted_at IS NULL)";
const CIDADE = "(SELECT MIN(TRIM(sa.city)) FROM shop_addresses sa WHERE sa.shop_id = s.id AND sa.deleted_at IS NULL)";
const ULT_OFERTA = "(SELECT DATE_FORMAT(MAX(o.created_at), '%Y-%m-%d') FROM offers o" +
  " WHERE o.buyer_shop_id = s.id AND o.deleted_at IS NULL AND o.price > 0)";
const ULT_ACESSO = "(SELECT DATE_FORMAT(MAX(al.created_at), '%Y-%m-%d') FROM access_logs al WHERE al.shop_id = s.id)";
/* cadastros dos últimos 30 dias (nunca antes do início): os mais antigos já estão na tabela e voltam pelo CNPJ */
const quem = "s.created_at >= GREATEST('" + INICIO + "', DATE_SUB(CURDATE(), INTERVAL 30 DAY))" + (Object.keys(acompanhados).length ? ' OR s.cnpj IN (' + lista(acompanhados) + ')' : '');

const sqlLojas = 'SELECT COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(x.id, x.cnpj, x.nome, x.wl, x.cad, x.uf, x.cidade, x.tel, x.uo, x.ua)) AS linhas FROM (' +
  "SELECT s.id, s.cnpj, COALESCE(NULLIF(TRIM(s.corporate_name), ''), s.name) AS nome, s.whitelabel_id AS wl," +
  " DATE_FORMAT(s.created_at, '%Y-%m-%d') AS cad, " + UF + ' AS uf, ' + CIDADE + ' AS cidade, s.whatsapp_number AS tel, ' +
  ULT_OFERTA + ' AS uo, ' + ULT_ACESSO + ' AS ua FROM shops s WHERE ' + LOJA_OK + ' AND (' + quem + ')) x';
const sqlAtivos = Object.keys(daCarteira).length
  ? 'SELECT COUNT(*) AS total, JSON_ARRAYAGG(x.c) AS linhas FROM (SELECT DISTINCT s.cnpj AS c FROM shops s' +
    ' WHERE s.deleted_at IS NULL AND s.cnpj IN (' + lista(daCarteira) + ') AND EXISTS (SELECT 1 FROM access_logs al' +
    ' WHERE al.shop_id = s.id AND al.id > ' + PISO_ACESSO + ' AND al.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH))) x'
  : 'SELECT 0 AS total, JSON_ARRAY() AS linhas';

return [
  { json: { queryName: 'lojas', database: DB, sql: sqlLojas, cols: ['id', 'cnpj', 'nome', 'wl', 'cad', 'uf', 'cidade', 'tel', 'uo', 'ua'], inicio: INICIO } },
  { json: { queryName: 'ativos', database: DB, sql: sqlAtivos, cols: null } }
];
