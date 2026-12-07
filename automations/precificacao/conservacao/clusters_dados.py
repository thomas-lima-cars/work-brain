"""Dados dos clusters de conservacao: treino, vendas do ano e estoque.

    python automations/precificacao/conservacao/clusters_dados.py      (precisa de VPN)

Grava dados/clusters-base-<base>.json com tres listas:
  treino      as vendas disputadas da Fase 0 (fase0-<base>.json), com preco, FIPE,
              ano-modelo, km, marca e modelo
  vendas_ano  todas as vendas de leves do ano corrente (ultima negociacao 2, 3
              ou 7, fim da oferta de 01/01 ate hoje), disputadas ou nao
  estoque     veiculos disponiveis: ultima negociacao em status 1 (Ativo) com a
              oferta ainda aberta (finish_date_offer >= agora), leves
e grava dados/alvo-<base>.json no formato da Fase 0 ({"elegiveis": [...]}),
com os laudos das vendas do ano e do estoque, para a coleta
(fase1_coleta.py --entrada alvo).

VMV (an.min_sale_price) e o valor da venda viajam so para o CONFRONTO; nunca
viram variavel do indice (regra do projeto, 14/10).
"""
import datetime as dt
import json
import os
import sys
from collections import Counter

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "..", "bancos"))
sys.path.insert(0, AQUI)
from conexao import conectar  # noqa: E402
from fase0_inventario import EXCLUIR, ULTIMA, SEM_PESADOS, extensao, lotes  # noqa: E402

DADOS = os.path.join(AQUI, "dados")
AGORA = dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=3)   # Brasilia
ANO = AGORA.year

CAMPOS = ("SELECT an.id, v.id, an.status, an.finish_date_offer, an.event_id,"
          " COALESCE(cat.name, 'Nao informada'),"
          " UPPER(TRIM(COALESCE(b.name, ''))), UPPER(TRIM(COALESCE(m.name, ''))),"
          " v.model_year, v.km, o.price, a.fipe_price, v.fipe_price, an.min_sale_price"
          " FROM advertisement_negotiations an")
JUNTA = (" LEFT JOIN offers o ON o.id = an.offer_actual_id AND o.deleted_at IS NULL"
         " INNER JOIN advertisements a ON a.id = an.advertisement_id"
         " INNER JOIN vehicles v ON v.id = a.vehicle_id"
         " LEFT JOIN categories cat ON cat.id = v.category_id"
         " LEFT JOIN brands b ON b.id = v.brand_id"
         " LEFT JOIN models m ON m.id = v.model_id")


def num(x):
    return float(x) if x is not None else None


def linha(r):
    neg, vid, st, fim, ev, cat, marca, modelo, ano_m, km, preco, fa, fv, vmv = r
    fa, fv = num(fa), num(fv)
    if fa and fa > 0:
        fipe, origem = fa, "anuncio"
    elif fv and fv > 0:
        fipe, origem = fv, "veiculo"
    else:
        fipe, origem = None, ""
    return {"negociacao_id": int(neg), "veiculo_id": int(vid), "status": int(st),
            "fim": fim.strftime("%Y-%m-%d %H:%M") if fim else None, "evento_id": ev,
            "categoria": cat, "marca": marca, "modelo": modelo,
            "ano_modelo": int(ano_m) if ano_m else None, "km": num(km),
            "preco": num(preco), "fipe": fipe, "fipe_origem": origem, "vmv": num(vmv)}


def disputa(cur, negs):
    out = {}
    for parte in lotes(negs):
        cur.execute("SELECT advs_negotiation_id, COUNT(*), COUNT(DISTINCT buyer_shop_id), MAX(price)"
                    " FROM offers WHERE deleted_at IS NULL AND advs_negotiation_id IN (%s)"
                    " GROUP BY advs_negotiation_id" % ",".join(map(str, parte)))
        for n, lances, lojas, maior in cur.fetchall():
            out[n] = (int(lances), int(lojas), num(maior))
    return out


def laudos(cur, vids):
    out = {}
    for parte in lotes(vids):
        cur.execute("SELECT vpr.vehicle_id, vpr.situation, vpr.file_url"
                    " FROM vehicle_precautionary_reports vpr"
                    " INNER JOIN (SELECT vehicle_id, MAX(id) lid FROM vehicle_precautionary_reports"
                    "              WHERE deleted_at IS NULL AND vehicle_id IN (%s)"
                    "              GROUP BY vehicle_id) l ON l.lid = vpr.id"
                    % ",".join(map(str, parte)))
        for vid, sit, url in cur.fetchall():
            out[vid] = (sit or "(vazio)", url)
    return out


def completa(cur, lista):
    d = disputa(cur, [l["negociacao_id"] for l in lista])
    la = laudos(cur, {l["veiculo_id"] for l in lista})
    for l in lista:
        lances, lojas, maior = d.get(l["negociacao_id"], (0, 0, None))
        sit, url = la.get(l["veiculo_id"], (None, None))
        l.update(lances=lances, lojas=lojas, maior_oferta=maior, situacao=sit, url=url)
    return lista


def base(nome):
    cx = conectar(nome)
    cur = cx.cursor()
    f0 = json.load(open(os.path.join(DADOS, "fase0-%s.json" % nome), encoding="utf-8"))
    negs = [e["negociacao_id"] for e in f0["elegiveis"]]
    treino = []
    for parte in lotes(negs):
        cur.execute(CAMPOS + JUNTA + " WHERE an.id IN (%s)" % ",".join(map(str, parte)))
        treino += [linha(r) for r in cur.fetchall()]
    treino = completa(cur, treino)

    cur.execute(CAMPOS + ULTIMA + JUNTA +
                " WHERE an.status IN (2, 3, 7)"
                " AND an.finish_date_offer >= '%d-01-01 00:00:00'"
                " AND an.finish_date_offer <= '%s'" % (ANO, AGORA.strftime("%Y-%m-%d %H:%M:%S"))
                + SEM_PESADOS)
    vendas = completa(cur, [linha(r) for r in cur.fetchall()])

    cur.execute(CAMPOS + ULTIMA + JUNTA +
                " WHERE an.status = 1 AND an.finish_date_offer >= '%s'"
                % AGORA.strftime("%Y-%m-%d %H:%M:%S") + SEM_PESADOS)
    estoque = completa(cur, [linha(r) for r in cur.fetchall()])
    cx.close()

    with open(os.path.join(DADOS, "clusters-base-%s.json" % nome), "w", encoding="utf-8") as fh:
        json.dump({"base": nome, "gerado": AGORA.strftime("%Y-%m-%d %H:%M"), "ano": ANO,
                   "excluidas": EXCLUIR, "treino": treino, "vendas_ano": vendas,
                   "estoque": estoque}, fh, ensure_ascii=False)
    alvo = {}
    for l in vendas + estoque:
        if l["url"]:
            alvo[l["veiculo_id"]] = {"negociacao_id": l["negociacao_id"],
                                     "veiculo_id": l["veiculo_id"], "url": l["url"],
                                     "extensao": extensao(l["url"])}
    with open(os.path.join(DADOS, "alvo-%s.json" % nome), "w", encoding="utf-8") as fh:
        json.dump({"elegiveis": list(alvo.values())}, fh)
    print("%s: treino %d | vendas %d (%d com laudo, %d disputadas) | estoque %d (%d com laudo)"
          % (nome, len(treino), len(vendas), sum(1 for l in vendas if l["url"]),
             sum(1 for l in vendas if l["lojas"] >= 3), len(estoque),
             sum(1 for l in estoque if l["url"])), flush=True)
    print("   extensoes do alvo:", Counter(a["extensao"] for a in alvo.values()).most_common(5))


if __name__ == "__main__":
    for b in ([sys.argv[sys.argv.index("--base") + 1]] if "--base" in sys.argv
              else ["cars2you", "dealers"]):
        base(b)
