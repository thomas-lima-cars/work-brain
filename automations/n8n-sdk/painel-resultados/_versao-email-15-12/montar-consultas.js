/* ══════════════════════════════════════════════════════════════════════
   NÓ "Montar Consultas" — Painel de Resultados (todos os comitentes)

   Entra:  $('Juntar Respostas')  { acumulado: { r: { id: {...} } } }
   Sai:    um item por parte: { queryName, sql, cols, meta }

   Uma consulta por anúncio respondido, em partes de PARTE ids (o MCP corta em
   ~16 s e devolve no máximo 50 linhas: cada parte volta numa linha só, com
   COUNT(*) e JSON_ARRAYAGG, e o Montar Painel confere o pacote contra o total).

   Por anúncio, todas as negociações não apagadas (o Montar Painel escolhe a do
   evento da resposta), com:
     - a oferta vencedora (offer_actual_id), a loja dela e o CNPJ;
     - a loja do comprador quando a vencedora tem a loja vendedora (a
       contraproposta da LM às vezes fica com a loja da própria LM; ver
       dominios.md, "A contraproposta"): o lance mais recente de outra loja;
     - a 1ª contraproposta do vendedor (offers.counter_proposal = 1);
     - a transação da oferta vencedora: situação, pagamento confirmado,
       cancelamento e motivo;
     - o chassi do veículo (confere o arquivo da VWFS, onde o lote tem duas linhas).
   Só leitura. Sem ROW_NUMBER (o validador do MCP recusa).
   ══════════════════════════════════════════════════════════════════════ */

const PARTE = 400;

const DB = 'cars2you_production';
const ac = $('Juntar Respostas').first().json.acumulado;
const ids = Object.keys(ac.r).map(Number).filter((n) => n > 0).sort((a, b) => a - b);
if (!ids.length) throw new Error('Juntar Respostas não trouxe nenhum anúncio');

const agora = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
const COLS = ['anuncio', 'neg', 'status', 'sitc', 'evento', 'evento_nome', 'evento_fim', 'placa', 'oferta', 'valor',
  'loja', 'cnpj', 'loja_nome', 'loja_vendedora', 'loja_comprador', 'cnpj_comprador', 'nome_comprador',
  'contra_sis', 'contras', 't_sit', 't_pago', 't_cancelada', 't_motivo', 'chassi'];

const sql = (lista) =>
  'SELECT COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(' +
  'an.advertisement_id, an.id, an.status, an.situation_counterproposal, an.event_id, e.name, ' +
  "DATE_FORMAT(e.finish_date_event, '%Y-%m-%d %H:%i'), v.plate, an.offer_actual_id, o.price, " +
  'o.buyer_shop_id, s.cnpj, s.name, a.shop_id, ' +
  'oc.buyer_shop_id, sc.cnpj, sc.name, ' +
  '(SELECT o4.price FROM offers o4 WHERE o4.advs_negotiation_id = an.id AND o4.deleted_at IS NULL AND o4.counter_proposal = 1 ORDER BY o4.id LIMIT 1), ' +
  '(SELECT COUNT(*) FROM offers o5 WHERE o5.advs_negotiation_id = an.id AND o5.deleted_at IS NULL AND o5.counter_proposal = 1), ' +
  "t.situation, DATE_FORMAT(t.payment_confirmed_at, '%Y-%m-%d %H:%i'), DATE_FORMAT(t.canceled_at, '%Y-%m-%d %H:%i'), " +
  'LEFT(t.cancellation_reason, 200), v.chassi' +
  ')) AS linhas ' +
  'FROM advertisement_negotiations an ' +
  'JOIN advertisements a ON a.id = an.advertisement_id ' +
  'LEFT JOIN vehicles v ON v.id = a.vehicle_id ' +
  'LEFT JOIN events e ON e.id = an.event_id ' +
  'LEFT JOIN offers o ON o.id = an.offer_actual_id AND o.deleted_at IS NULL ' +
  'LEFT JOIN shops s ON s.id = o.buyer_shop_id ' +
  'LEFT JOIN offers oc ON oc.id = (SELECT o2.id FROM offers o2 WHERE o2.advs_negotiation_id = an.id AND o2.deleted_at IS NULL ' +
  'AND o2.buyer_shop_id IS NOT NULL AND o2.buyer_shop_id <> a.shop_id ORDER BY o2.id DESC LIMIT 1) ' +
  'LEFT JOIN shops sc ON sc.id = oc.buyer_shop_id ' +
  'LEFT JOIN transactions t ON t.id = (SELECT MAX(t2.id) FROM transactions t2 WHERE t2.advertisement_id = an.advertisement_id ' +
  'AND t2.offer_id = an.offer_actual_id AND t2.deleted_at IS NULL) ' +
  'WHERE an.deleted_at IS NULL AND an.advertisement_id IN (' + lista.join(',') + ')';

const itens = [];
for (let i = 0; i < ids.length; i += PARTE) {
  const parte = ids.slice(i, i + PARTE);
  itens.push({ json: {
    queryName: 'negs_' + (itens.length + 1), database: DB, sql: sql(parte), cols: COLS,
    meta: { anuncios: ids.length, agora_br: agora }
  } });
}
return itens;
