"""Dados do relatório de estoque e precificação, com atualização incremental (pedido de 03/12/2026).

    python automations/precificacao/desagio/dados.py          (precisa de VPN)
    python automations/precificacao/desagio/dados.py --tudo   (refaz o cache de vendas do zero)

Grava, por base:
  dados/vendas-<base>.json    vendas de leves (última negociação em 2, 3 ou 7) dos últimos 37 meses
                              pela data de fim da oferta: o treino (as disputadas) e a avaliação
                              (as dos últimos 6 meses). CACHE: cada rodada só relê os últimos 60
                              dias (venda nova, venda que mudou de status ou caiu) e a extração do
                              veículo só roda para negociação nova.
  dados/estoque-<base>.json   o estoque de agora, inteiro a cada rodada:
                                publicado  última negociação ativa (1), oferta já começou e não acabou
                                futuro     última negociação ativa (1), oferta ainda não começou
                                cadastrado veículo sem negociação nenhuma, cadastrado nos últimos
                                           180 dias (os mais antigos sem negociação são resíduo:
                                           17 mil na Cars2You em 03/12)
  dados/veiculo-<base>.json   dados do veículo e do anúncio (extrai.coleta), cache por negociação
  ../conservacao/dados/alvo-<base>.json   laudos que a coleta precisa ler (laudos.py)

Relógio: o banco grava as datas dos eventos em Brasília; "agora" é a hora de Brasília.
VMV viaja só para o confronto; nunca vira variável (modelo.py derruba se vier).
"""
import datetime as dt
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "..", "bancos"))
sys.path.insert(0, os.path.join(AQUI, "..", "conservacao"))
sys.path.insert(0, AQUI)
from conexao import conectar  # noqa: E402
from fase0_inventario import ULTIMA, SEM_PESADOS, lotes  # noqa: E402
from clusters_dados import CAMPOS, JUNTA, linha, completa, laudos, num  # noqa: E402
import extrai  # noqa: E402

DADOS = os.path.join(AQUI, "dados")
AGORA = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=3)).replace(tzinfo=None)
MESES_VENDAS = 37
RELE_DIAS = 60
CADASTRO_DIAS = 180


def ler(p, padrao):
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else padrao


def grava(p, obj):
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False)
    os.replace(tmp, p)


def vendas(cur, nome, tudo):
    p = os.path.join(DADOS, "vendas-%s.json" % nome)
    cache = {} if tudo else {str(l["negociacao_id"]): l for l in ler(p, {"vendas": []})["vendas"]}
    ini_total = (AGORA - dt.timedelta(days=31 * MESES_VENDAS)).strftime("%Y-%m-01 00:00:00")
    ini = ini_total if not cache else (AGORA - dt.timedelta(days=RELE_DIAS)).strftime("%Y-%m-%d 00:00:00")
    cur.execute(CAMPOS + ULTIMA + JUNTA +
                " WHERE an.status IN (2, 3, 7) AND an.finish_date_offer >= '%s'"
                " AND an.finish_date_offer <= '%s'" % (ini, AGORA.strftime("%Y-%m-%d %H:%M:%S")) + SEM_PESADOS)
    novas = completa(cur, [linha(r) for r in cur.fetchall()])
    # o que estava no cache dentro da janela relida e não voltou deixou de ser venda
    caiu = [k for k, l in cache.items() if l["fim"] and l["fim"] >= ini[:16]]
    for k in caiu:
        cache.pop(k)
    for l in novas:
        cache[str(l["negociacao_id"])] = l
    cache = {k: l for k, l in cache.items() if l["fim"] and l["fim"] >= ini_total[:16]}
    grava(p, {"base": nome, "gerado": AGORA.strftime("%Y-%m-%d %H:%M"), "vendas": list(cache.values())})
    print("  %s: %d vendas no cache (%d relidas desde %s, %d saíram da janela relida)" % (
        nome, len(cache), len(novas), ini[:10], len(caiu) - sum(1 for l in novas if str(l["negociacao_id"]) in caiu)), flush=True)
    return list(cache.values())


def estoque(cur, nome):
    agora = AGORA.strftime("%Y-%m-%d %H:%M:%S")
    cur.execute(CAMPOS.replace("SELECT an.id,", "SELECT an.start_date_offer, an.id,") + ULTIMA + JUNTA +
                " WHERE an.status = 1 AND an.finish_date_offer >= '%s'" % agora + SEM_PESADOS)
    pub = []
    for r in cur.fetchall():
        l = linha(r[1:])
        l["ini"] = r[0].strftime("%Y-%m-%d %H:%M") if r[0] else None
        l["situacao_estoque"] = "futuro" if r[0] and r[0] > AGORA else "publicado"
        pub.append(l)
    pub = completa(cur, pub)
    # só cadastrados: veículo sem negociação, cadastrado nos últimos 180 dias
    cur.execute("SELECT v.id, v.created_at, COALESCE(cat.name, 'Nao informada'),"
                " UPPER(TRIM(COALESCE(b.name, ''))), UPPER(TRIM(COALESCE(m.name, ''))),"
                " v.model_year, v.km, v.fipe_price,"
                " (SELECT a.fipe_price FROM advertisements a WHERE a.vehicle_id = v.id AND a.deleted_at IS NULL"
                "  ORDER BY a.id DESC LIMIT 1)"
                " FROM vehicles v"
                " LEFT JOIN categories cat ON cat.id = v.category_id"
                " LEFT JOIN brands b ON b.id = v.brand_id"
                " LEFT JOIN models m ON m.id = v.model_id"
                " WHERE v.deleted_at IS NULL AND v.created_at >= '%s'"
                " AND NOT EXISTS (SELECT 1 FROM advertisement_negotiations an"
                "   INNER JOIN advertisements a ON a.id = an.advertisement_id"
                "   WHERE a.vehicle_id = v.id AND an.deleted_at IS NULL)" % (
                    (AGORA - dt.timedelta(days=CADASTRO_DIAS)).strftime("%Y-%m-%d %H:%M:%S")) + SEM_PESADOS)
    cad = []
    for vid, criado, cat, marca, modelo, ano_m, km, fv, fa in cur.fetchall():
        fa, fv = num(fa), num(fv)
        fipe, origem = (fa, "anuncio") if fa and fa > 0 else (fv, "veiculo") if fv and fv > 0 else (None, "")
        cad.append({"negociacao_id": -int(vid), "veiculo_id": int(vid), "status": None, "fim": None,
                    "ini": None, "evento_id": None, "categoria": cat, "marca": marca, "modelo": modelo,
                    "ano_modelo": int(ano_m) if ano_m else None, "km": num(km), "preco": None,
                    "fipe": fipe, "fipe_origem": origem, "vmv": None, "lances": 0, "lojas": 0,
                    "maior_oferta": None, "situacao_estoque": "cadastrado",
                    "cadastro": criado.strftime("%Y-%m-%d") if criado else None})
    la = laudos(cur, {l["veiculo_id"] for l in cad})
    for l in cad:
        l["situacao"], l["url"] = la.get(l["veiculo_id"], (None, None))
    est = pub + cad
    grava(os.path.join(DADOS, "estoque-%s.json" % nome),
          {"base": nome, "gerado": AGORA.strftime("%Y-%m-%d %H:%M"), "estoque": est})
    print("  %s: estoque %d publicados, %d futuros, %d só cadastrados" % (
        nome, sum(1 for l in pub if l["situacao_estoque"] == "publicado"),
        sum(1 for l in pub if l["situacao_estoque"] == "futuro"), len(cad)), flush=True)
    return est


def veiculo(cur, nome, vend, est):
    p = os.path.join(DADOS, "veiculo-%s.json" % nome)
    cache = ler(p, {"negociacoes": {}})["negociacoes"]
    # venda: só a negociação nova; estoque: sempre de novo (evento e histórico mudam)
    # ("loja" entrou em 03/12: a entrada antiga sem ele é relida uma vez)
    negs_v = {l["negociacao_id"] for l in vend if "loja" not in cache.get(str(l["negociacao_id"]), {})}
    negs_e = {l["negociacao_id"] for l in est if l["negociacao_id"] > 0}
    novo = extrai.coleta(cur, negs_v | negs_e) if (negs_v | negs_e) else {}
    vids = {l["veiculo_id"] for l in est if l["negociacao_id"] < 0}
    cad = extrai.coleta_veiculos(cur, vids) if vids else {}
    for k, o in novo.items():
        cache[str(k)] = o
    for vid, o in cad.items():
        cache[str(-vid)] = o
    vivos = {str(l["negociacao_id"]) for l in vend + est}
    cache = {k: o for k, o in cache.items() if k in vivos}
    grava(p, {"base": nome, "gerado": AGORA.strftime("%Y-%m-%d %H:%M"), "negociacoes": cache})
    print("  %s: dados do veículo de %d negociações novas de venda, %d do estoque, %d só cadastrados" % (
        nome, len(negs_v), len(negs_e), len(cad)), flush=True)


def alvo(nome, vend, est):
    """Laudos que a coleta precisa ler, com link: o estoque primeiro, depois as vendas disputadas
    (treino) e as dos últimos 13 meses (avaliação e calibração da faixa). Venda antiga não
    disputada não serve para nada e fica fora (eram 9,7 mil laudos na Cars2You em 03/12)."""
    from fase0_inventario import extensao
    corte = (AGORA - dt.timedelta(days=31 * 13)).strftime("%Y-%m-01")
    out = {}
    for l in est + [l for l in vend if (l.get("lojas") or 0) >= 3 or (l["fim"] or "") >= corte]:
        if l.get("url") and l["veiculo_id"] not in out:
            out[l["veiculo_id"]] = {"negociacao_id": l["negociacao_id"], "veiculo_id": l["veiculo_id"],
                                    "url": l["url"], "extensao": extensao(l["url"])}
    grava(os.path.join(AQUI, "..", "conservacao", "dados", "alvo-%s.json" % nome), {"elegiveis": list(out.values())})


def base(nome, tudo):
    assert not any(p in extrai.SQL.lower() for p in extrai.PII)
    cx = conectar(nome)
    cur = cx.cursor()
    vend = vendas(cur, nome, tudo)
    est = estoque(cur, nome)
    veiculo(cur, nome, vend, est)
    cx.close()
    alvo(nome, vend, est)


if __name__ == "__main__":
    os.makedirs(DADOS, exist_ok=True)
    t0 = dt.datetime.now()
    for b in ([sys.argv[sys.argv.index("--base") + 1]] if "--base" in sys.argv else ["cars2you", "dealers"]):
        base(b, "--tudo" in sys.argv)
    print("ok dados.py em %.0f s" % (dt.datetime.now() - t0).total_seconds(), flush=True)
