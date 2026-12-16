"""Sonda de 14/12/2026: os anúncios do anexo da LM (Resultado cars2you 09-12.xlsx) no banco.

Lê as duas abas do anexo, busca no banco da Cars2You (conexão direta, só leitura, VPN) todas as
negociações desses anúncios, a oferta vencedora, a loja compradora e a transação, e grava
dados/sonda-lm.json (fora do git: tem CNPJ e valores). Não altera nada no banco.

    python automations/n8n-sdk/painel-resultados/sonda_lm.py
"""
import json
import os
import sys
import time

import openpyxl

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "..", "bancos"))
from conexao import conectar  # noqa: E402

ANEXO = os.path.join(AQUI, "dados", "entrada", "Resultado cars2you 09-12.xlsx")
SAIDA = os.path.join(AQUI, "dados", "sonda-lm.json")


def le_anexo():
    wb = openpyxl.load_workbook(ANEXO, data_only=True)
    linhas = []
    for aba, col_id in (("Planilha1", "ID CARS2YOU"), ("CONTRAPROPOSTA", "ID DO ANUNCIO")):
        rows = list(wb[aba].iter_rows(values_only=True))
        hdr = [str(h).strip() if h else "" for h in rows[0]]
        for r in rows[1:]:
            d = dict(zip(hdr, r))
            if d.get(col_id):
                d["_aba"] = aba
                d["_id"] = int(d[col_id])
                linhas.append(d)
    return linhas


SQL_NEG = """
SELECT an.id AS neg, an.advertisement_id AS anuncio, an.event_id AS evento, e.name AS evento_nome,
       DATE_FORMAT(e.finish_date_event, '%%Y-%%m-%%d %%H:%%i') AS evento_fim,
       an.status, an.situation_counterproposal AS sit_contra, an.offer_actual_id AS oferta,
       DATE_FORMAT(an.seller_at, '%%Y-%%m-%%d %%H:%%i') AS seller_at,
       DATE_FORMAT(an.updated_at, '%%Y-%%m-%%d %%H:%%i') AS neg_atualizada,
       o.price AS valor, o.situation AS oferta_sit, o.counter_proposal AS oferta_contra,
       o.buyer_shop_id AS loja, s.cnpj AS cnpj, s.name AS loja_nome,
       a.shop_id AS loja_vendedora, v.plate AS placa
  FROM advertisement_negotiations an
  JOIN advertisements a ON a.id = an.advertisement_id
  LEFT JOIN vehicles v ON v.id = a.vehicle_id
  LEFT JOIN events e ON e.id = an.event_id
  LEFT JOIN offers o ON o.id = an.offer_actual_id AND o.deleted_at IS NULL
  LEFT JOIN shops s ON s.id = o.buyer_shop_id
 WHERE an.deleted_at IS NULL AND an.advertisement_id IN ({ids})
 ORDER BY an.advertisement_id, an.id
"""

SQL_OFERTAS = """
SELECT o.advs_negotiation_id AS neg, o.id AS oferta, o.price AS valor, o.situation, o.counter_proposal,
       o.buyer_shop_id AS loja, DATE_FORMAT(o.created_at, '%%Y-%%m-%%d %%H:%%i') AS criada
  FROM offers o
 WHERE o.deleted_at IS NULL AND o.advertisement_id IN ({ids})
   AND (o.counter_proposal = 1 OR o.id IN (SELECT offer_actual_id FROM advertisement_negotiations
                                           WHERE advertisement_id IN ({ids}) AND offer_actual_id IS NOT NULL))
 ORDER BY o.advs_negotiation_id, o.id
"""

SQL_TRANS = """
SELECT t.id, t.advertisement_id AS anuncio, t.offer_id AS oferta, t.situation,
       DATE_FORMAT(t.created_at, '%%Y-%%m-%%d %%H:%%i') AS criada,
       DATE_FORMAT(t.payment_confirmed_at, '%%Y-%%m-%%d %%H:%%i') AS pagamento_confirmado,
       DATE_FORMAT(t.canceled_at, '%%Y-%%m-%%d %%H:%%i') AS cancelada,
       t.cancellation_reason AS motivo, t.buyer_advertisement_situation AS sit_anuncio_comprador
  FROM transactions t
 WHERE t.deleted_at IS NULL AND t.advertisement_id IN ({ids})
 ORDER BY t.advertisement_id, t.id
"""


def roda(cx, sql):
    t = time.time()
    cur = cx.cursor(dictionary=True)
    cur.execute(sql)
    rows = cur.fetchall()
    cur.close()
    for r in rows:
        for k, v in r.items():
            if hasattr(v, "is_integer") or type(v).__name__ == "Decimal":
                r[k] = float(v)
    return rows, round(time.time() - t, 2)


def main():
    linhas = le_anexo()
    ids = sorted({l["_id"] for l in linhas})
    lista = ",".join(str(i) for i in ids)
    cx = conectar("cars2you")
    neg, t1 = roda(cx, SQL_NEG.format(ids=lista).replace("%%", "%"))
    ofe, t2 = roda(cx, SQL_OFERTAS.format(ids=lista).replace("%%", "%"))
    tra, t3 = roda(cx, SQL_TRANS.format(ids=lista).replace("%%", "%"))
    cx.close()
    anexo = [{k: (v if not hasattr(v, "isoformat") else v.isoformat()) for k, v in l.items()} for l in linhas]
    json.dump({"medido_em": time.strftime("%Y-%m-%d %H:%M"), "tempos_s": [t1, t2, t3],
               "anexo": anexo, "negociacoes": neg, "ofertas": ofe, "transacoes": tra},
              open(SAIDA, "w", encoding="utf-8", newline=chr(10)), ensure_ascii=False, indent=1, default=str)
    print(f"{len(ids)} anuncios | {len(neg)} negociacoes ({t1}s) | {len(ofe)} ofertas ({t2}s) | "
          f"{len(tra)} transacoes ({t3}s) -> {SAIDA}")


if __name__ == "__main__":
    main()
