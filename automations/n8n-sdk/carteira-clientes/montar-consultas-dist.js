/* Nó Code "Montar Consultas" do workflow Distribuir Carteira (21/12/2026; regras de 23/12/2026).

   Entra: as linhas da Data Table "Carteira Clientes" ($('Ler Carteira')). Sai: quatro itens para o MCP do banco, cada
   um numa linha só (COUNT(*) + JSON_ARRAYAGG, o teto de 50 linhas do MCP):
     lojas    as lojas da plataforma (WLS) com acesso nos últimos 6 meses ou cadastro nos últimos 30 dias, mais TODAS as
              lojas dos CNPJ da carteira (qualquer canal, apagada também: o histórico de compra conta)
     acessos  o último acesso de cada loja
     ofertas  a última oferta de cada loja, nos últimos 6 meses e no histórico
     compras  por loja: veículos comprados, volume, primeira e última compra (última negociação do veículo em 2, 3 ou 7,
              valor da oferta vencedora — projetos/precificacao/definicoes.md)
   ok = 0 marca a loja que não pode ENTRAR na carteira: apagada, com "teste" ou "Cars2you Automatizado" (robô de teste) no nome, ou comitente (event_shops). */
const WLS = __WLS__;                  /* os canais que contam como "a plataforma" */
const DB = 'cars2you_production';
/*__DATAS__*/
/*__BASICO__*/
const so14 = (x) => { if (/[A-Za-z]/.test(txt(x))) return ''; const d = txt(x).replace(/\D/g, ''); return d && d.length <= 14 ? d.padStart(14, '0') : ''; };
const hoje = '__HOJE__'.length === 10 ? '__HOJE__' : agoraBr().slice(0, 10);
const corte = mesesAntes(hoje, 6), corteCad = diasAntes(hoje, 30);

const daCarteira = {};
$('Ler Carteira').all().map((i) => i.json).forEach((r) => { const c = r && so14(r.cnpj); if (c) daCarteira[c] = 1; });
const lista = Object.keys(daCarteira).map((c) => "'" + c + "'").join(',');
const LOJA_OK = "s.deleted_at IS NULL AND CONCAT(s.name, ' ', IFNULL(s.corporate_name, '')) NOT LIKE '%teste%' AND CONCAT(s.name, ' ', IFNULL(s.corporate_name, '')) NOT LIKE '%cars2you automatizado%'" +
  " AND NOT EXISTS (SELECT 1 FROM event_shops es WHERE es.shop_id = s.id)";
const UF = "(SELECT MIN(CASE WHEN CHAR_LENGTH(TRIM(sa.state)) = 2 THEN UPPER(TRIM(sa.state)) END)" +
  " FROM shop_addresses sa WHERE sa.shop_id = s.id AND sa.deleted_at IS NULL)";
const CIDADE = "(SELECT MIN(TRIM(sa.city)) FROM shop_addresses sa WHERE sa.shop_id = s.id AND sa.deleted_at IS NULL)";
const DIA = (c) => "DATE_FORMAT(" + c + ", '%Y-%m-%d')";
/* último acesso pelo MAIOR id de cada loja: o índice (shop_id) resolve sem ler a tabela inteira. Nunca em LEFT JOIN a
   partir de shops: sem índice na tabela derivada, a consulta passa de minutos (medido em 23/12) */
const ACESSO = "(SELECT shop_id, MAX(id) AS mid FROM access_logs WHERE shop_id IS NOT NULL GROUP BY shop_id) m INNER JOIN access_logs al ON al.id = m.mid";
const NA_PLATAFORMA = "s1.whitelabel_id IN (" + WLS.join(', ') + ") AND s1.deleted_at IS NULL";
const QUEM = "SELECT s1.id FROM " + ACESSO + " INNER JOIN shops s1 ON s1.id = m.shop_id WHERE " + NA_PLATAFORMA + " AND al.created_at >= '" + corte + "'" +
  " UNION SELECT s1.id FROM shops s1 WHERE " + NA_PLATAFORMA + " AND s1.created_at >= '" + corteCad + "'" +
  (lista ? ' UNION SELECT s1.id FROM shops s1 WHERE s1.cnpj IN (' + lista + ')' : '');

const pacote = (cols, sub) => 'SELECT /*+ MAX_EXECUTION_TIME(45000) */ COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(' + cols.map((c) => 'x.' + c).join(', ') + ')) AS linhas FROM (' + sub + ') x';
const COLS = {
  lojas: ['id', 'cnpj', 'nome', 'wl', 'cad', 'uf', 'cidade', 'tel', 'ok'],
  acessos: ['id', 'ua'],
  ofertas: ['id', 'uo'],
  compras: ['id', 'n', 'vol', 'pc', 'uc']
};
const SQL = {
  lojas: "SELECT s.id, s.cnpj, COALESCE(NULLIF(TRIM(s.corporate_name), ''), s.name) AS nome, s.whitelabel_id AS wl, " + DIA('s.created_at') + ' AS cad, ' +
    UF + ' AS uf, ' + CIDADE + ' AS cidade, s.whatsapp_number AS tel, IF(' + LOJA_OK + ', 1, 0) AS ok' +
    ' FROM (' + QUEM + ') q STRAIGHT_JOIN shops s ON s.id = q.id',
  acessos: 'SELECT m.shop_id AS id, ' + DIA('al.created_at') + ' AS ua FROM ' + ACESSO,
  /* a última oferta pelo MAIOR id (índice buyer_shop_id); se ela foi apagada ou veio sem valor, procura a última válida */
  ofertas: 'SELECT m.id, ' + DIA('IF(o.deleted_at IS NULL AND o.price > 0, o.created_at, (SELECT MAX(o3.created_at) FROM offers o3' +
    ' WHERE o3.buyer_shop_id = m.id AND o3.deleted_at IS NULL AND o3.price > 0))') + ' AS uo' +
    ' FROM (SELECT buyer_shop_id AS id, MAX(id) AS mid FROM offers WHERE buyer_shop_id IS NOT NULL GROUP BY buyer_shop_id) m INNER JOIN offers o ON o.id = m.mid',
  compras: 'SELECT o.buyer_shop_id AS id, COUNT(*) AS n, ROUND(SUM(o.price)) AS vol, ' + DIA('MIN(o.created_at)') + ' AS pc, ' + DIA('MAX(o.created_at)') + ' AS uc' +
    ' FROM advertisement_negotiations an INNER JOIN advertisements ad ON ad.id = an.advertisement_id' +
    ' INNER JOIN offers o ON o.id = an.offer_actual_id AND o.deleted_at IS NULL' +
    ' WHERE an.status IN (2, 3, 7) AND an.deleted_at IS NULL AND o.buyer_shop_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM advertisements a2' +
    ' INNER JOIN advertisement_negotiations n2 ON n2.advertisement_id = a2.id WHERE a2.vehicle_id = ad.vehicle_id AND n2.deleted_at IS NULL AND n2.id > an.id)' +
    ' GROUP BY o.buyer_shop_id'
};
return Object.keys(SQL).map((k) => ({ json: { queryName: k, database: DB, sql: pacote(COLS[k], SQL[k]), cols: COLS[k], hoje: hoje } }));
