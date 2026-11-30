-- Banco cru: publicados e vendidos por comitente e mês, SEM as regras do painel.
-- Painel de Eventos Cars2You · validação contra os fechamentos de 2026 (Thomas, 27/11).
--
--   mes        mês em que o evento TERMINA (finish_date_event)
--   comitente  a loja do anúncio (shops.name)
--   parte      P = pesados (grupo de categoria 2 ou categoria 23), L = o resto
--   publicados veículos distintos com negociação no evento
--   vendidos   veículos distintos com negociação em status de venda (2, 3, 7)
--
-- Sem filtro de canal, de duração do evento nem de status (as removidas 8 e 10 entram).
SELECT DATE_FORMAT(e.finish_date_event, '%Y-%m') AS mes,
       TRIM(s.name) AS comitente,
       IF(cg.category_group_id = 2 OR v.category_id = 23, 'P', 'L') AS parte,
       COUNT(DISTINCT a.vehicle_id) AS publicados,
       COUNT(DISTINCT IF(an.status IN (2, 3, 7), a.vehicle_id, NULL)) AS vendidos
FROM advertisement_negotiations an
INNER JOIN events e ON e.id = an.event_id AND e.deleted_at IS NULL
INNER JOIN advertisements a ON a.id = an.advertisement_id
INNER JOIN shops s ON s.id = a.shop_id
INNER JOIN vehicles v ON v.id = a.vehicle_id
LEFT JOIN categories cg ON cg.id = v.category_id
WHERE an.deleted_at IS NULL
  AND e.finish_date_event >= '2026-01-01' AND e.finish_date_event < '2026-11-01'
GROUP BY 1, 2, 3
ORDER BY 1, 4 DESC;
