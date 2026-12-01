-- Banco com as REGRAS DO PAINEL: publicados e vendidos por comitente e mês, a mesma
-- conta do cartão do Mensal (Todos, sem filtro) do Painel de Eventos Cars2You.
-- Validação contra os fechamentos de 2026 (Thomas, 27/11). Sem funções de janela.
--
-- As regras, na ordem em que entram:
--   1. evento: não excluído, anunciado em ao menos um dos 6 canais (4, 7, 43, 48, 62, 65)
--      e com no máximo 31 dias entre o início das ofertas e o fim
--   2. negociação: não excluída e não removida (status 8 suspensa e 10 cancelada ficam fora)
--   3. o veículo é do mês em TODO mês em que o evento esteve aberto
--      (início das ofertas antes do fim do mês e fim do evento depois do início do mês)
--   4. um veículo conta uma vez por mês, pelo EVENTO DONO: a negociação de evento que
--      termina por último no mês (fim do evento ao minuto; empate, a negociação de id maior).
--      O comitente e a categoria são os do dono
--   5. vendido = o status da negociação dona é de venda (2, 3, 7) E o evento dela termina
--      dentro do mês (a venda conta só no mês em que o evento termina, desde 27/11)
--   6. os testes fora (desde 30/11): evento com "teste", "treinamento" ou "demonstra" no
--      nome e negociação de anúncio
--      de loja com "teste" no nome (o evento só com elas some junto)
--
--   parte  P = pesados (grupo de categoria 2 ou categoria 23), L = o resto
--
-- Os meses ficam na lista "m" abaixo: para outro período, trocar as linhas e o recorte
-- de datas do "n" (fim >= primeiro mês, início < fim do último mês).
SELECT d.mes,
       TRIM(s.name) AS comitente,
       IF(cg.category_group_id = 2 OR v.category_id = 23, 'P', 'L') AS parte,
       COUNT(*) AS publicados,
       SUM(an.status IN (2, 3, 7) AND e.finish_date_event < d.fim) AS vendidos
FROM (
    SELECT m.mes, m.fim, n.v,
           SUBSTRING_INDEX(MAX(CONCAT(DATE_FORMAT(n.fim_evento, '%Y%m%d%H%i'), LPAD(n.nid, 10, '0'), '|', n.nid)), '|', -1) AS nid
    FROM (
        SELECT '2026-01' AS mes, '2026-01-01 00:00:00' AS ini, '2026-02-01 00:00:00' AS fim
        UNION ALL SELECT '2026-02', '2026-02-01 00:00:00', '2026-03-01 00:00:00'
        UNION ALL SELECT '2026-03', '2026-03-01 00:00:00', '2026-04-01 00:00:00'
        UNION ALL SELECT '2026-04', '2026-04-01 00:00:00', '2026-05-01 00:00:00'
        UNION ALL SELECT '2026-05', '2026-05-01 00:00:00', '2026-06-01 00:00:00'
        UNION ALL SELECT '2026-06', '2026-06-01 00:00:00', '2026-07-01 00:00:00'
        UNION ALL SELECT '2026-07', '2026-07-01 00:00:00', '2026-08-01 00:00:00'
        UNION ALL SELECT '2026-08', '2026-08-01 00:00:00', '2026-09-01 00:00:00'
        UNION ALL SELECT '2026-09', '2026-09-01 00:00:00', '2026-10-01 00:00:00'
        UNION ALL SELECT '2026-10', '2026-10-01 00:00:00', '2026-11-01 00:00:00'
    ) m
    INNER JOIN (
        SELECT an.id AS nid, a.vehicle_id AS v, e.start_date_offer AS ini_evento, e.finish_date_event AS fim_evento
        FROM advertisement_negotiations an
        INNER JOIN events e ON e.id = an.event_id AND e.deleted_at IS NULL
        INNER JOIN advertisements a ON a.id = an.advertisement_id
        WHERE an.deleted_at IS NULL
          AND an.status NOT IN (8, 10)
          AND IFNULL(e.name, '') NOT LIKE '%teste%'
          AND IFNULL(e.name, '') NOT LIKE '%treinamento%'
          AND IFNULL(e.name, '') NOT LIKE '%demonstra%'
          AND an.advertisement_id NOT IN (SELECT ta.id FROM advertisements ta WHERE ta.shop_id IN
                                          (SELECT st.id FROM shops st WHERE st.name LIKE '%teste%'))
          AND DATEDIFF(e.finish_date_event, e.start_date_offer) <= 31
          AND EXISTS (SELECT 1 FROM event_whitelabels ew
                      WHERE ew.event_id = e.id AND ew.whitelabel_id IN (4, 7, 43, 48, 62, 65))
          AND e.finish_date_event >= '2026-01-01' AND e.start_date_offer < '2026-11-01'
    ) n ON n.ini_evento < m.fim AND n.fim_evento >= m.ini
    GROUP BY m.mes, m.fim, n.v
) d
INNER JOIN advertisement_negotiations an ON an.id = d.nid
INNER JOIN events e ON e.id = an.event_id
INNER JOIN advertisements a ON a.id = an.advertisement_id
INNER JOIN shops s ON s.id = a.shop_id
INNER JOIN vehicles v ON v.id = a.vehicle_id
LEFT JOIN categories cg ON cg.id = v.category_id
GROUP BY 1, 2, 3
ORDER BY 1, 4 DESC;
