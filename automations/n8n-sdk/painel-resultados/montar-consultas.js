/* ══════════════════════════════════════════════════════════════════════
   NÓ "Montar Consultas" — Painel de Resultados (só o banco, desde 16/12)

   Entra:  nada (o gatilho de agenda ou o Rodar)
   Sai:    um item por consulta: { queryName, database, sql, cols, meta }

   Desde 16/12 (Thomas: "olhar somente para o banco, não vamos precisar das
   planilhas dos e-mails") o painel não lê anexo: o universo são as
   negociações dos eventos ENCERRADOS nos últimos JANELA_DIAS dias, de todo
   comitente (a loja que anuncia, a.shop_id), fora as lojas e os eventos de
   teste. A aprovação, o pagamento e o cancelamento saem do banco
   (dominios.md: "Onde está a aprovação do comitente" e "transactions.situation").

   Duas famílias de consulta, cada uma numa linha só (COUNT(*) + JSON_ARRAYAGG:
   o MCP devolve no máximo 50 linhas e corta em ~16 s; o Cruzar confere cada
   pacote contra o seu total):

   eventos   uma linha por (evento, comitente): nome, fim, quantas negociações,
             quantas sem oferta (11), canceladas (10) e com lance. O "sem lance"
             da LM passa de 40 mil negociações em 45 dias: vai só contado.
   negs_k    o detalhe das negociações com lance (status 2, 3, 7, 9, 13, 14,
             15, 18, ou 1 e 8 com oferta vencedora), em PARTES pedaços pelo
             resto do id da negociação: o status, a contraproposta, a hora da
             aprovação (seller_at), a oferta vencedora e o comprador, o veículo
             e a última transação da vencedora (situação, pagamento confirmado,
             cancelamento e motivo).

   As datas do banco estão em hora de Brasília e o NOW() em UTC (medido em
   16/12: seller_at e payment_confirmed_at têm pico entre 8h e 18h), então o
   "agora" é NOW() - 3 h. Só leitura. Sem ROW_NUMBER (o validador do MCP recusa).
   ══════════════════════════════════════════════════════════════════════ */

const JANELA_DIAS = 90;
const PARTES = 12;
const DB = 'cars2you_production';

const AGORA = 'NOW() - INTERVAL 3 HOUR';
const LOJA_TESTE = "SELECT st.id FROM shops st WHERE st.name LIKE '%teste%'";
/* o 266 "Anúncios cancelados" é um balde, não um evento (dominios.md) */
const RECORTE =
  ' FROM advertisement_negotiations an' +
  ' JOIN advertisements a ON a.id = an.advertisement_id' +
  ' JOIN events e ON e.id = an.event_id AND e.deleted_at IS NULL' +
  ' WHERE an.deleted_at IS NULL' +
  ' AND e.finish_date_event >= DATE(' + AGORA + ') - INTERVAL ' + JANELA_DIAS + ' DAY' +
  ' AND e.finish_date_event < ' + AGORA +
  ' AND e.id <> 266' +
  " AND IFNULL(e.name, '') NOT LIKE '%teste%' AND IFNULL(e.name, '') NOT LIKE '%treinamento%'" +
  " AND IFNULL(e.name, '') NOT LIKE '%demonstra%'" +
  ' AND a.shop_id NOT IN (' + LOJA_TESTE + ')';
const COM_LANCE = '(an.status IN (2, 3, 7, 9, 13, 14, 15, 18) OR (an.status IN (1, 8) AND an.offer_actual_id IS NOT NULL))';
const DATA = (col) => "DATE_FORMAT(" + col + ", '%Y-%m-%d %H:%i')";

const COLS_EV = ['ev', 'nome', 'fim', 'cm', 'cm_nome', 'n', 's11', 's10', 'lance'];
const sqlEventos =
  'SELECT COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(x.ev, x.nome, x.fim, x.cm, x.cm_nome, x.n, x.s11, x.s10, x.lance)) AS linhas FROM (' +
  'SELECT an.event_id AS ev, e.name AS nome, ' + DATA('e.finish_date_event') + ' AS fim, a.shop_id AS cm, s.name AS cm_nome, ' +
  'COUNT(*) AS n, SUM(an.status = 11) AS s11, SUM(an.status = 10) AS s10, SUM(' + COM_LANCE + ') AS lance' +
  RECORTE.replace(' WHERE ', ' JOIN shops s ON s.id = a.shop_id WHERE ') +
  ' GROUP BY an.event_id, e.name, e.finish_date_event, a.shop_id, s.name) x';

/* o comprador: a loja da oferta vencedora; quando ela é a própria loja vendedora (a
   contraproposta da LM às vezes fica assim) ou não tem loja, a do lance mais recente de outra loja */
const TROCA = '(o.buyer_shop_id IS NULL OR o.buyer_shop_id = a.shop_id)';
/* 24/12, para a janela de cancelamento: as duas taxas da transação e a categoria do veículo, P pesados / L leves (a regra do Painel de
   Eventos Cars2You). Medido em 24/12: a do comprador (fixa, 990 ou 2.500) quase só na LM; a do comitente (1% da venda) nos outros; no C6, nenhuma */
const CATEGORIA = "CASE WHEN cat.category_group_id = 2 OR v.category_id = 23 THEN 'P' WHEN cat.category_group_id = 10 THEN 'L' ELSE '' END";
const COLS_NEG = ['neg', 'anuncio', 'ev', 'cm', 'st', 'sitc', 'aprovado_em', 'contras', 'valor',
  'loja', 'cnpj', 'loja_nome', 'placa', 'veiculo', 't_sit', 't_pago', 't_cancelada', 't_motivo', 't_taxa_comprador', 't_taxa_comitente', 'cat'];
const sqlNegs = (k) =>
  'SELECT COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(' +
  'an.id, an.advertisement_id, an.event_id, a.shop_id, an.status, an.situation_counterproposal, ' + DATA('an.seller_at') + ', ' +
  '(SELECT COUNT(*) FROM offers o5 WHERE o5.advs_negotiation_id = an.id AND o5.deleted_at IS NULL AND o5.counter_proposal = 1), ' +
  'o.price, IF(' + TROCA + ', oc.buyer_shop_id, o.buyer_shop_id), IF(' + TROCA + ', sc.cnpj, s.cnpj), IF(' + TROCA + ', sc.name, s.name), ' +
  "v.plate, TRIM(CONCAT(IFNULL(b.name, ''), ' ', IFNULL(m.name, ''))), " +
  't.situation, ' + DATA('t.payment_confirmed_at') + ', ' + DATA('t.canceled_at') + ', LEFT(t.cancellation_reason, 120), t.buyer_applicability_price, t.seller_applicability_price, ' + CATEGORIA +
  ')) AS linhas' +
  RECORTE.replace(' WHERE ',
    ' LEFT JOIN vehicles v ON v.id = a.vehicle_id' +
    ' LEFT JOIN brands b ON b.id = v.brand_id' +
    ' LEFT JOIN categories cat ON cat.id = v.category_id' +
    ' LEFT JOIN models m ON m.id = v.model_id' +
    ' LEFT JOIN offers o ON o.id = an.offer_actual_id AND o.deleted_at IS NULL' +
    ' LEFT JOIN shops s ON s.id = o.buyer_shop_id' +
    ' LEFT JOIN offers oc ON oc.id = (SELECT o2.id FROM offers o2 WHERE o2.advs_negotiation_id = an.id AND o2.deleted_at IS NULL' +
    ' AND o2.buyer_shop_id IS NOT NULL AND o2.buyer_shop_id <> a.shop_id ORDER BY o2.id DESC LIMIT 1)' +
    ' LEFT JOIN shops sc ON sc.id = oc.buyer_shop_id' +
    ' LEFT JOIN transactions t ON t.id = (SELECT MAX(t2.id) FROM transactions t2 WHERE t2.advertisement_id = an.advertisement_id' +
    ' AND t2.offer_id = an.offer_actual_id AND t2.deleted_at IS NULL)' +
    ' WHERE ') +
  ' AND ' + COM_LANCE + ' AND MOD(an.id, ' + PARTES + ') = ' + k;

const agora = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
const meta = { agora_br: agora, janela_dias: JANELA_DIAS, partes: PARTES };
const itens = [{ json: { queryName: 'eventos', database: DB, sql: sqlEventos, cols: COLS_EV, meta: meta } }];
for (let k = 0; k < PARTES; k++) {
  itens.push({ json: { queryName: 'negs_' + (k + 1), database: DB, sql: sqlNegs(k), cols: COLS_NEG, meta: meta } });
}
return itens;
