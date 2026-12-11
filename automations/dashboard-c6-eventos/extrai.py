"""Extrai do banco da Cars2You (conexao direta, VPN) os dados do Dashboard C6 Auto x Eventos.

  python extrai.py --descobre   # lista eventos do WL 43 (Fenauto, Black Friday, exclusivos) p/ acertar eventos-especiais.json
  python extrai.py              # grava dados-brutos.json (fora do git)

Base de clientes = o filtro unificado do Power BI (BI0001) para o whitelabel 43, o
mesmo de automations/n8n-sdk/analise-base-c6-lojista/n8n/montar-queries.js.
Nao roda com `python -I`: o isolamento esconde o mysql-connector instalado no usuario.
"""
import json, sys, time, datetime
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent / "bancos"))
from conexao import conectar  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

WL = 43
hoje = datetime.date.today()
m = hoje.year * 12 + hoje.month - 1 - 36
INI = "%04d-%02d-01" % (m // 12, m % 12 + 1)          # 36 meses para tras, no dia 1

BASE = ("SELECT u.id AS user_id FROM users u INNER JOIN user_whitelabels uw ON uw.user_id = u.id AND uw.whitelabel_id = %d "
        "WHERE u.deleted_at IS NULL AND u.internal_user = 0 AND u.email NOT REGEXP "
        "'(@cars2you|@datapage|@icarros|@itau|@teste|@dnr|@netcarros|@maisquecliente|@dealersclub|@c6bank[.]com)' "
        "AND NOT EXISTS(SELECT 1 FROM user_clients_group ucg0 WHERE ucg0.user_id = u.id AND ucg0.client_group_id = 7)" % WL)
INB = "IN (SELECT user_id FROM (" + BASE + ") bb)"
COMPRA = ("FROM advertisement_negotiations an INNER JOIN offers o ON o.id = an.offer_actual_id "
          "INNER JOIN advertisements a ON a.id = an.advertisement_id WHERE an.status IN (2,3,7)")
UF = ("CASE WHEN UPPER(TRIM(sa.state)) IN ('SP','MG','PR','SC','RJ','GO','RS','BA','MT','DF','CE','MS','ES','PE','PA','SE','AM','MA','RN','PB','AL','PI','RO','TO','AP','AC','RR') "
      "THEN UPPER(TRIM(sa.state)) WHEN UPPER(TRIM(sa.state)) = 'S.P' THEN 'SP' WHEN UPPER(TRIM(sa.state)) = 'RIO DE JANEIRO' THEN 'RJ' "
      "WHEN UPPER(TRIM(sa.state)) = 'MATO GROSSO DO SUL' THEN 'MS' WHEN UPPER(TRIM(sa.state)) LIKE 'ESPIRITO%SANTO%' THEN 'ES' ELSE NULL END")

def dia(v):
    return v.strftime("%Y-%m-%d") if v is not None else ""

def roda(cx, nome, sql, conv=None):
    t = time.time()
    cur = cx.cursor()
    cur.execute(sql)
    linhas = cur.fetchall()
    cur.close()
    if conv:
        linhas = [conv(l) for l in linhas]
    print("  %-16s %7d linhas  %.1fs" % (nome, len(linhas), time.time() - t))
    return linhas

def num(x):
    return float(x) if x is not None else 0

def descobre(cx):
    sql = ("SELECT e.id, e.name, DATE_FORMAT(e.start_date_offer,'%Y-%m-%d %H:%i'), DATE_FORMAT(e.finish_date_event,'%Y-%m-%d %H:%i') "
           "FROM events e WHERE e.deleted_at IS NULL AND e.start_date_offer >= '" + INI + "' "
           "AND EXISTS (SELECT 1 FROM event_whitelabels ew WHERE ew.event_id = e.id AND ew.whitelabel_id = %d) "
           "AND (e.name LIKE '%%fenauto%%' OR e.name LIKE '%%black%%' OR e.name LIKE '%%exclusivo%%' OR e.id IN (24575,24592,24594)) "
           "ORDER BY e.start_date_offer" % WL)
    for r in roda(cx, "eventos", sql):
        print("  ", r)

def main():
    cx = conectar("cars2you")
    if "--descobre" in sys.argv:
        descobre(cx)
        return
    print("janela diaria/mensal a partir de", INI)
    D = {"gerado": hoje.isoformat(), "ini": INI, "wl": WL}

    # uma linha por cliente da base: datas (sem hora) da vida do cliente
    D["usuarios"] = roda(cx, "usuarios", (
        "SELECT u.id, u.created_at, u.situation, ac.pri, ac.ult, of1.pri, of1.ult, cp.pri, cp.ult, cp.n, cp.vol, uf.uf "
        "FROM users u INNER JOIN (" + BASE + ") b ON b.user_id = u.id "
        "LEFT JOIN (SELECT user_id, MIN(created_at) pri, MAX(created_at) ult FROM user_access GROUP BY user_id) ac ON ac.user_id = u.id "
        "LEFT JOIN (SELECT buyer_user_id uid, MIN(created_at) pri, MAX(created_at) ult FROM offers WHERE deleted_at IS NULL GROUP BY buyer_user_id) of1 ON of1.uid = u.id "
        "LEFT JOIN (SELECT o.buyer_user_id uid, MIN(an.finish_date_offer) pri, MAX(an.finish_date_offer) ult, COUNT(DISTINCT an.id) n, SUM(o.price) vol "
        + COMPRA + " GROUP BY o.buyer_user_id) cp ON cp.uid = u.id "
        "LEFT JOIN (SELECT us.user_id, MIN(" + UF + ") uf FROM user_shops us INNER JOIN shop_addresses sa ON sa.shop_id = us.shop_id AND sa.deleted_at IS NULL GROUP BY us.user_id) uf ON uf.user_id = u.id"),
        lambda r: [r[0], dia(r[1]), r[2], dia(r[3]), dia(r[4]), dia(r[5]), dia(r[6]), dia(r[7]), dia(r[8]), int(r[9] or 0), num(r[10]), r[11] or ""])

    f = "'" + INI + "'"
    D["login_d"] = roda(cx, "login_dia", "SELECT DATE(ua.created_at), COUNT(DISTINCT ua.user_id), COUNT(*) FROM user_access ua WHERE ua.user_id " + INB + " AND ua.created_at >= " + f + " GROUP BY 1",
                        lambda r: [dia(r[0]), int(r[1]), int(r[2])])
    D["oferta_d"] = roda(cx, "oferta_dia", "SELECT DATE(o.created_at), COUNT(DISTINCT o.buyer_user_id), COUNT(*) FROM offers o WHERE o.deleted_at IS NULL AND o.buyer_user_id " + INB + " AND o.created_at >= " + f + " GROUP BY 1",
                         lambda r: [dia(r[0]), int(r[1]), int(r[2])])
    D["compra_d"] = roda(cx, "compra_dia", "SELECT DATE(an.finish_date_offer), COUNT(DISTINCT o.buyer_user_id), COUNT(DISTINCT an.id), SUM(o.price) " + COMPRA + " AND o.buyer_user_id " + INB + " AND an.finish_date_offer >= " + f + " GROUP BY 1",
                         lambda r: [dia(r[0]), int(r[1]), int(r[2]), num(r[3])])
    D["login_m"] = roda(cx, "login_mes", "SELECT DATE_FORMAT(ua.created_at,'%Y-%m'), COUNT(DISTINCT ua.user_id) FROM user_access ua WHERE ua.user_id " + INB + " AND ua.created_at >= " + f + " GROUP BY 1", lambda r: [r[0], int(r[1])])
    D["oferta_m"] = roda(cx, "oferta_mes", "SELECT DATE_FORMAT(o.created_at,'%Y-%m'), COUNT(DISTINCT o.buyer_user_id) FROM offers o WHERE o.deleted_at IS NULL AND o.buyer_user_id " + INB + " AND o.created_at >= " + f + " GROUP BY 1", lambda r: [r[0], int(r[1])])
    D["compra_m"] = roda(cx, "compra_mes", "SELECT DATE_FORMAT(an.finish_date_offer,'%Y-%m'), COUNT(DISTINCT o.buyer_user_id) " + COMPRA + " AND o.buyer_user_id " + INB + " AND an.finish_date_offer >= " + f + " GROUP BY 1", lambda r: [r[0], int(r[1])])

    # eventos do WL 43 com o resultado de cada um
    D["eventos"] = roda(cx, "eventos", (
        "SELECT e.id, e.name, DATE_FORMAT(e.start_date_offer,'%Y-%m-%d %H:%i'), DATE_FORMAT(e.finish_date_event,'%Y-%m-%d %H:%i'), e.status, "
        "(SELECT COUNT(*) FROM advertisement_negotiations an WHERE an.event_id = e.id AND an.deleted_at IS NULL), "
        "(SELECT COUNT(*) FROM offers o INNER JOIN advertisement_negotiations an ON an.id = o.advs_negotiation_id AND an.deleted_at IS NULL WHERE an.event_id = e.id AND o.deleted_at IS NULL), "
        "(SELECT COUNT(*) FROM advertisement_negotiations an WHERE an.event_id = e.id AND an.deleted_at IS NULL AND an.status IN (2,3,7)), "
        "(SELECT COALESCE(SUM(o.price),0) FROM advertisement_negotiations an INNER JOIN offers o ON o.id = an.offer_actual_id WHERE an.event_id = e.id AND an.deleted_at IS NULL AND an.status IN (2,3,7)), "
        "(SELECT COUNT(DISTINCT al.shop_id) FROM access_logs al WHERE al.event_id = e.id AND al.whitelabel_id = @WL AND al.shop_id IS NOT NULL AND al.created_at >= e.start_date_offer AND al.created_at <= e.finish_date_event) "
        "FROM events e WHERE e.deleted_at IS NULL AND e.start_date_offer >= " + f +
        " AND EXISTS (SELECT 1 FROM event_whitelabels ew WHERE ew.event_id = e.id AND ew.whitelabel_id = @WL) ORDER BY e.start_date_offer").replace("@WL", str(WL)),
        lambda r: {"id": r[0], "nome": r[1], "ini": r[2], "fim": r[3], "status": r[4], "veic": int(r[5]), "lances": int(r[6]),
                   "vendidos": int(r[7]), "volume": num(r[8]), "lojas": int(r[9])})

    # ── por categoria do veiculo (0 Leves incl. motos · 1 Pesados · 2 outras) e por usuario x mes ──
    # regra da categoria: context/banco-de-dados/plataforma/dominios.md ("Categoria do veiculo")
    VC = "CASE WHEN c.category_group_id = 2 OR c.id = 23 THEN 1 WHEN c.category_group_id = 10 THEN 0 ELSE 2 END"
    JV = "INNER JOIN vehicles v ON v.id = a.vehicle_id LEFT JOIN categories c ON c.id = v.category_id "
    OFR = ("FROM offers o INNER JOIN advertisement_negotiations an ON an.id = o.advs_negotiation_id "
           "INNER JOIN advertisements a ON a.id = an.advertisement_id " + JV)
    CPR = ("FROM advertisement_negotiations an INNER JOIN offers o ON o.id = an.offer_actual_id "
           "INNER JOIN advertisements a ON a.id = an.advertisement_id " + JV)
    ymo = "DATE_FORMAT(o.created_at,'%Y-%m')"
    ymf = "DATE_FORMAT(an.finish_date_offer,'%Y-%m')"
    cpw = "WHERE an.status IN (2,3,7) AND o.buyer_user_id " + INB
    D["lgm"] = roda(cx, "login_user_mes", "SELECT ua.user_id, DATE_FORMAT(ua.created_at,'%Y-%m'), COUNT(DISTINCT DATE(ua.created_at)), COUNT(*) FROM user_access ua WHERE ua.user_id " + INB + " AND ua.created_at >= " + f + " GROUP BY 1, 2",
                    lambda r: [r[0], r[1], int(r[2]), int(r[3])])
    D["ofm"] = roda(cx, "oferta_user_mes", "SELECT o.buyer_user_id, " + ymo + ", " + VC + ", COUNT(*) " + OFR + "WHERE o.deleted_at IS NULL AND o.buyer_user_id " + INB + " AND o.created_at >= " + f + " GROUP BY 1, 2, 3",
                    lambda r: [r[0], r[1], int(r[2]), int(r[3])])
    D["cpm"] = roda(cx, "compra_user_mes", "SELECT o.buyer_user_id, " + ymf + ", " + VC + ", COUNT(DISTINCT an.id), SUM(o.price) " + CPR + cpw + " AND an.finish_date_offer >= " + f + " GROUP BY 1, 2, 3",
                    lambda r: [r[0], r[1], int(r[2]), int(r[3]), num(r[4])])
    # usuario x dia: contagem exata de quem agiu nos dias do recorte (periodo + evento)
    D["lgd"] = roda(cx, "login_user_dia", "SELECT DISTINCT ua.user_id, DATE(ua.created_at) FROM user_access ua WHERE ua.user_id " + INB + " AND ua.created_at >= " + f,
                    lambda r: [r[0], dia(r[1])])
    D["ofd"] = roda(cx, "oferta_user_dia", "SELECT o.buyer_user_id, DATE(o.created_at), " + VC + ", COUNT(*) " + OFR + "WHERE o.deleted_at IS NULL AND o.buyer_user_id " + INB + " AND o.created_at >= " + f + " GROUP BY 1, 2, 3",
                    lambda r: [r[0], dia(r[1]), int(r[2]), int(r[3])])
    D["cpd"] = roda(cx, "compra_user_dia", "SELECT o.buyer_user_id, DATE(an.finish_date_offer), " + VC + ", COUNT(DISTINCT an.id), SUM(o.price) " + CPR + cpw + " AND an.finish_date_offer >= " + f + " GROUP BY 1, 2, 3",
                    lambda r: [r[0], dia(r[1]), int(r[2]), int(r[3]), num(r[4])])
    D["oferta_dc"] = roda(cx, "oferta_dia_cat", "SELECT DATE(o.created_at), " + VC + ", COUNT(DISTINCT o.buyer_user_id), COUNT(*) " + OFR + "WHERE o.deleted_at IS NULL AND o.buyer_user_id " + INB + " AND o.created_at >= " + f + " GROUP BY 1, 2",
                          lambda r: [dia(r[0]), int(r[1]), int(r[2]), int(r[3])])
    D["compra_dc"] = roda(cx, "compra_dia_cat", "SELECT DATE(an.finish_date_offer), " + VC + ", COUNT(DISTINCT o.buyer_user_id), COUNT(DISTINCT an.id), SUM(o.price) " + CPR + cpw + " AND an.finish_date_offer >= " + f + " GROUP BY 1, 2",
                          lambda r: [dia(r[0]), int(r[1]), int(r[2]), int(r[3]), num(r[4])])
    D["uo_cat"] = roda(cx, "user_oferta_cat", "SELECT o.buyer_user_id, " + VC + ", MIN(o.created_at), MAX(o.created_at) " + OFR + "WHERE o.deleted_at IS NULL AND o.buyer_user_id " + INB + " GROUP BY 1, 2",
                       lambda r: [r[0], int(r[1]), dia(r[2]), dia(r[3])])
    D["uc_cat"] = roda(cx, "user_compra_cat", "SELECT o.buyer_user_id, " + VC + ", MIN(an.finish_date_offer), MAX(an.finish_date_offer), COUNT(DISTINCT an.id), SUM(o.price) " + CPR + cpw + " GROUP BY 1, 2",
                       lambda r: [r[0], int(r[1]), dia(r[2]), dia(r[3]), int(r[4]), num(r[5])])
    D["ads_mc"] = roda(cx, "anuncios_mes_cat", (
        "SELECT DATE_FORMAT(an.finish_date_offer,'%Y-%m'), " + VC + ", COUNT(DISTINCT a.vehicle_id), COUNT(DISTINCT a.id), COUNT(o.id), "
        "COUNT(DISTINCT CASE WHEN an.status IN (2,3,7) THEN a.vehicle_id END) "
        "FROM advertisements a INNER JOIN shops s ON s.id = a.shop_id AND s.whitelabel_id = @WL "
        "INNER JOIN advertisement_negotiations an ON an.advertisement_id = a.id " + JV +
        "LEFT JOIN offers o ON o.advertisement_id = a.id AND o.deleted_at IS NULL "
        "WHERE an.finish_date_offer >= " + f + " AND an.status <> 10 GROUP BY 1, 2").replace("@WL", str(WL)),
        lambda r: [r[0], int(r[1]), int(r[2]), int(r[3]), int(r[4]), int(r[5])])
    D["uf_cadm"] = roda(cx, "uf_cadastro_mes", (
        "SELECT COALESCE(ufn.uf_norm,'Não identificada'), DATE_FORMAT(u.created_at,'%Y-%m'), COUNT(DISTINCT u.id) FROM (" + BASE + ") b INNER JOIN users u ON u.id = b.user_id "
        "LEFT JOIN (SELECT DISTINCT us.user_id, " + UF + " AS uf_norm FROM user_shops us INNER JOIN shop_addresses sa ON sa.shop_id = us.shop_id AND sa.deleted_at IS NULL) ufn "
        "ON ufn.user_id = b.user_id AND ufn.uf_norm IS NOT NULL GROUP BY 1, 2"), lambda r: [r[0], r[1], int(r[2])])
    D["uf_cmc"] = roda(cx, "uf_compra_mes_cat", (
        "SELECT COALESCE(ufn2.uf_norm,'Não identificada'), " + ymf + ", " + VC + ", COUNT(DISTINCT an.id), SUM(o.price) " + CPR +
        "LEFT JOIN (SELECT s.id AS shop_id, " + UF + " AS uf_norm FROM shops s INNER JOIN shop_addresses sa ON sa.shop_id = s.id AND sa.deleted_at IS NULL) ufn2 ON ufn2.shop_id = o.buyer_shop_id "
        + cpw + " AND an.finish_date_offer >= " + f + " GROUP BY 1, 2, 3"), lambda r: [r[0], r[1], int(r[2]), int(r[3]), num(r[4])])
    # nome e loja de todo cliente da base (rankings e Raio-X)
    pes = {}
    for uid, nome, loja, cnpj in roda(cx, "pessoas", "SELECT u.id, u.full_name, s.name, s.cnpj FROM users u INNER JOIN (" + BASE + ") b ON b.user_id = u.id LEFT JOIN user_shops us ON us.user_id = u.id LEFT JOIN shops s ON s.id = us.shop_id ORDER BY u.id, us.created_at"):
        pes.setdefault(uid, [nome or str(uid), loja or "", cnpj or ""])
    D["pessoas"] = {str(k): v for k, v in pes.items()}
    # eventos do banco por categoria (lojas continua so no total)
    ids_ev = ",".join(str(e["id"]) for e in D["eventos"])
    ec = {}
    for eid, c_, veic, vend, vol in roda(cx, "evento_cat_veic", "SELECT an.event_id, " + VC + ", COUNT(*), SUM(an.status IN (2,3,7)), SUM(CASE WHEN an.status IN (2,3,7) THEN o.price ELSE 0 END) "
            "FROM advertisement_negotiations an INNER JOIN advertisements a ON a.id = an.advertisement_id " + JV + "LEFT JOIN offers o ON o.id = an.offer_actual_id "
            "WHERE an.deleted_at IS NULL AND an.event_id IN (" + ids_ev + ") GROUP BY 1, 2"):
        ec[(eid, int(c_))] = [int(veic), 0, int(vend or 0), num(vol)]
    for eid, c_, lan in roda(cx, "evento_cat_lances", "SELECT an.event_id, " + VC + ", COUNT(*) " + OFR + "WHERE o.deleted_at IS NULL AND an.deleted_at IS NULL AND an.event_id IN (" + ids_ev + ") GROUP BY 1, 2"):
        ec.setdefault((eid, int(c_)), [0, 0, 0, 0])[1] = int(lan)
    D["eventos_cat"] = [[k[0], k[1]] + v for k, v in ec.items()]

    # Raio-X: agregados por (comprador, mes, categoria[, dimensao]); os filtros rodam no navegador
    rx_base = CPR
    rx_w = cpw + " AND an.finish_date_offer >= " + f
    pre = "SELECT o.buyer_user_id, " + ymf + ", " + VC + ", "
    gb = " GROUP BY 1, 2, 3"
    D["rx"] = {
        "totals": roda(cx, "rx_totais", pre + "COUNT(*), SUM(o.price), SUM(CASE WHEN a.fipe_price>0 THEN o.price ELSE 0 END), SUM(CASE WHEN a.fipe_price>0 THEN a.fipe_price ELSE 0 END), SUM(CASE WHEN a.molicar_price>0 THEN o.price ELSE 0 END), SUM(CASE WHEN a.molicar_price>0 THEN a.molicar_price ELSE 0 END) " + rx_base + rx_w + gb,
                       lambda r: [r[0], r[1], int(r[2]), int(r[3])] + [num(x) for x in r[4:]]),
        "modelo": roda(cx, "rx_modelo", pre + "COALESCE(m.name,'Não informado'), COUNT(*) " + rx_base + "LEFT JOIN models m ON m.id = v.model_id " + rx_w + gb + ", 4",
                       lambda r: [r[0], r[1], int(r[2]), r[3], int(r[4])]),
        "laudo": roda(cx, "rx_laudo", pre + "COALESCE(vpr.situation,'sem_registro'), COUNT(*) " + rx_base + "LEFT JOIN vehicle_precautionary_reports vpr ON vpr.vehicle_id = a.vehicle_id AND vpr.deleted_at IS NULL " + rx_w + gb + ", 4",
                      lambda r: [r[0], r[1], int(r[2]), r[3], int(r[4])]),
        "uf": roda(cx, "rx_uf", pre + "COALESCE(ss.state,'ND'), COUNT(*) " + rx_base + "LEFT JOIN shop_stocks ss ON ss.id = a.shop_stock_id " + rx_w + gb + ", 4",
                   lambda r: [r[0], r[1], int(r[2]), r[3], int(r[4])]),
        "faixa": roda(cx, "rx_faixa", pre + "CASE WHEN o.price < 25000 THEN 'Até R$ 25 mil' WHEN o.price < 50000 THEN 'R$ 25-50 mil' WHEN o.price < 100000 THEN 'R$ 50-100 mil' WHEN o.price < 200000 THEN 'R$ 100-200 mil' ELSE 'Acima de R$ 200 mil' END, COUNT(*) " + rx_base + rx_w + gb + ", 4",
                      lambda r: [r[0], r[1], int(r[2]), r[3], int(r[4])]),
        "partic": roda(cx, "rx_partic", "SELECT buyer_user_id, ym, cat, COUNT(*) FROM (SELECT o.buyer_user_id, DATE_FORMAT(MIN(o.created_at),'%Y-%m') AS ym, " + VC + " AS cat, o.advs_negotiation_id " + OFR + "WHERE o.deleted_at IS NULL AND o.buyer_user_id " + INB + " AND o.created_at >= " + f + " GROUP BY o.buyer_user_id, o.advs_negotiation_id, cat) t GROUP BY 1, 2, 3",
                       lambda r: [r[0], r[1], int(r[2]), int(r[3])]),
    }
    comp = sorted({r[0] for r in D["rx"]["totals"]})
    D["rx"]["buyers"] = [[uid, D["pessoas"].get(str(uid), [str(uid), "", ""])[0], D["pessoas"].get(str(uid), ["", "", ""])[1], D["pessoas"].get(str(uid), ["", "", ""])[2]] for uid in comp]

    (AQUI / "dados-brutos.json").write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("gravado dados-brutos.json")

if __name__ == "__main__":
    main()
