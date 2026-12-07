"""Fase 0 do estudo de conservacao: quantas vendas disputadas de leves tem laudo.

    python automations/precificacao/conservacao/fase0_inventario.py
    python automations/precificacao/conservacao/fase0_inventario.py --base dealers
    python automations/precificacao/conservacao/fase0_inventario.py --sem-head

Nao baixa PDF. Mede, por base e por mes da venda:
  vendas de leves -> com preco e FIPE do anuncio no corte -> disputadas
  (3+ lojas distintas deram lance) -> com laudo -> laudo em PDF,
e a situation do laudo. Mais: o primeiro e o ultimo laudo da tabela, as
categorias que sobraram e, por HEAD numa amostra de links, se o arquivo ainda
responde e quanto pesa (para estimar a coleta da fase 1).

Definicoes de venda, deságio, FIPE e corte: projetos/precificacao/definicoes.md.
Saida em conservacao/dados/ (fora do git: tem id de veiculo e link de laudo).
"""
import datetime as dt
import json
import os
import random
import sys
import urllib.request
from collections import Counter, defaultdict

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "..", "bancos"))
from conexao import conectar  # noqa: E402


def _arg(nome, padrao=None):
    return sys.argv[sys.argv.index(nome) + 1] if nome in sys.argv else padrao


BASES = [_arg("--base")] if _arg("--base") else ["cars2you", "dealers"]
DADOS = os.path.join(AQUI, "dados")

# Janela: 3 anos fechados ate o ultimo mes completo. Literal calculado fora do
# SQL (o banco responde em UTC; o evento e Brasilia).
HOJE = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=3)).date()
FIM = HOJE.replace(day=1) - dt.timedelta(days=1)          # ultimo dia do mes fechado
INI = dt.date(FIM.year - 3, FIM.month, 1) + dt.timedelta(days=32)
INI = INI.replace(day=1)                                   # 36 meses inteiros
JANELA = (" AND an.finish_date_offer >= '%s 00:00:00'"
          " AND an.finish_date_offer <= '%s 23:59:59'" % (INI, FIM))

CORTE = (0.2, 1.2)
DISPUTA_MIN = 3
EXCLUIR = ["Motocicleta", "Caminhao", "Onibus", "Reboque", "Semireboque",
           "Máquina", "Maquina", "Equipamentos"]
SEM_PESADOS = (" AND COALESCE(cat.name, 'Nao informada') NOT IN ('"
               + "', '".join(EXCLUIR) + "')")

ULTIMA = (" INNER JOIN (SELECT a2.vehicle_id AS vid, MAX(an2.id) AS ult"
          " FROM advertisement_negotiations an2"
          " INNER JOIN advertisements a2 ON a2.id = an2.advertisement_id"
          " WHERE an2.deleted_at IS NULL"
          " GROUP BY a2.vehicle_id) u ON u.ult = an.id")

VENDAS = ("SELECT an.id, v.id, DATE_FORMAT(an.finish_date_offer, '%Y-%m'),"
          " COALESCE(cat.name, 'Nao informada'), o.price, a.fipe_price, v.fipe_price"
          " FROM advertisement_negotiations an" + ULTIMA +
          " LEFT JOIN offers o ON o.id = an.offer_actual_id AND o.deleted_at IS NULL"
          " INNER JOIN advertisements a ON a.id = an.advertisement_id"
          " INNER JOIN vehicles v ON v.id = a.vehicle_id"
          " LEFT JOIN categories cat ON cat.id = v.category_id"
          " WHERE an.status IN (2, 3, 7)" + JANELA + SEM_PESADOS)

LOTE = 4000


def lotes(ids):
    ids = sorted(ids)
    for i in range(0, len(ids), LOTE):
        yield ids[i:i + LOTE]


def no_corte(preco, fipe):
    if not preco or not fipe or float(fipe) <= 0 or float(preco) <= 0:
        return False
    r = float(preco) / float(fipe)
    return CORTE[0] <= r <= CORTE[1]


def extensao(url):
    if not url:
        return "(sem link)"
    u = url.split("?", 1)[0].rsplit("/", 1)[-1]
    return u.rsplit(".", 1)[-1].lower()[:8] if "." in u else "(sem extensao)"


def head(url):
    try:
        req = urllib.request.Request(url, method="HEAD")
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, int(r.headers.get("Content-Length") or 0)
    except urllib.error.HTTPError as e:
        return e.code, 0
    except Exception as e:  # noqa: BLE001
        return type(e).__name__, 0


def inventario(base, fazer_head=True):
    t0 = dt.datetime.now()
    cx = conectar(base)
    cur = cx.cursor()

    cur.execute("SELECT MIN(created_at), MAX(created_at), COUNT(*), COUNT(DISTINCT vehicle_id)"
                " FROM vehicle_precautionary_reports WHERE deleted_at IS NULL")
    lmin, lmax, ln, lv = cur.fetchone()
    cur.execute("SELECT DATE_FORMAT(created_at, '%Y-%m'), COUNT(*)"
                " FROM vehicle_precautionary_reports WHERE deleted_at IS NULL"
                " GROUP BY 1 ORDER BY 1")
    laudos_por_mes = {m: int(n) for m, n in cur.fetchall()}

    cur.execute(VENDAS)
    vendas = cur.fetchall()
    print("  %s: %d vendas de leves em %s a %s" % (base, len(vendas), INI, FIM), flush=True)

    negs = [r[0] for r in vendas]
    disputa = {}
    for parte in lotes(negs):
        cur.execute("SELECT advs_negotiation_id, COUNT(*), COUNT(DISTINCT buyer_shop_id)"
                    " FROM offers WHERE deleted_at IS NULL AND advs_negotiation_id IN (%s)"
                    " GROUP BY advs_negotiation_id" % ",".join(map(str, parte)))
        for n, lances, lojas in cur.fetchall():
            disputa[n] = (int(lances), int(lojas))

    vids = {r[1] for r in vendas}
    laudo = {}
    for parte in lotes(vids):
        cur.execute("SELECT vpr.vehicle_id, vpr.situation, vpr.file_url,"
                    " DATE_FORMAT(vpr.created_at, '%%Y-%%m-%%d')"
                    " FROM vehicle_precautionary_reports vpr"
                    " INNER JOIN (SELECT vehicle_id, MAX(id) lid FROM vehicle_precautionary_reports"
                    "              WHERE deleted_at IS NULL AND vehicle_id IN (%s)"
                    "              GROUP BY vehicle_id) l ON l.lid = vpr.id"
                    % ",".join(map(str, parte)))
        for vid, sit, url, criado in cur.fetchall():
            laudo[vid] = (sit or "(vazio)", url, criado)
    cx.close()

    funil = defaultdict(Counter)
    categorias, situacoes, extensoes = Counter(), Counter(), Counter()
    lojas_hist = Counter()
    linhas = []
    for neg, vid, mes, cat, preco, fipe_a, fipe_v in vendas:
        f = funil[mes]
        f["vendas_leves"] += 1
        categorias[cat] += 1
        # FIPE do anuncio; a do veiculo e RESERVA so quando a do anuncio falta
        # (Thomas, 03/12). Anuncio com FIPE fora do corte nao e trocado: seria
        # escolher a FIPE que faz a venda caber.
        if fipe_a and float(fipe_a) > 0:
            fipe, origem = fipe_a, "anuncio"
        else:
            fipe, origem = fipe_v, "veiculo"
        if not no_corte(preco, fipe):
            continue
        f["no_corte"] += 1
        if origem == "veiculo":
            f["so_fipe_veiculo"] += 1
        lances, lojas = disputa.get(neg, (0, 0))
        lojas_hist[min(lojas, 6)] += 1
        if lojas < DISPUTA_MIN:
            continue
        f["disputadas"] += 1
        lau = laudo.get(vid)
        if not lau:
            f["sem_laudo"] += 1
            continue
        sit, url, criado = lau
        f["com_laudo"] += 1
        ext = extensao(url)
        extensoes[ext] += 1
        situacoes[sit] += 1
        f["sit:" + sit] += 1
        if ext == "pdf":
            f["pdf"] += 1
        linhas.append({"negociacao_id": neg, "veiculo_id": vid, "mes": mes,
                       "lojas": lojas, "lances": lances, "situacao": sit,
                       "fipe_origem": origem,
                       "extensao": ext, "laudo_criado": criado, "url": url})

    amostra_head = []
    if fazer_head:
        random.seed(20261203)
        pdfs = [l for l in linhas if l["extensao"] == "pdf" and l["url"]]
        # metade dos mais antigos, metade do resto: o link velho e o que pode ter morrido
        pdfs.sort(key=lambda l: l["laudo_criado"] or "")
        cand = pdfs[:len(pdfs) // 4]
        amostra = (random.sample(cand, min(20, len(cand)))
                   + random.sample(pdfs, min(30, len(pdfs))))
        for l in amostra:
            st, tam = head(l["url"])
            amostra_head.append({"laudo_criado": l["laudo_criado"], "status": st, "bytes": tam})

    os.makedirs(DADOS, exist_ok=True)
    with open(os.path.join(DADOS, "fase0-%s.json" % base), "w", encoding="utf-8",
              newline=chr(10)) as fh:
        json.dump({"base": base, "janela": [str(INI), str(FIM)], "gerado": str(dt.datetime.now()),
                   "disputa_min": DISPUTA_MIN, "corte": CORTE,
                   "laudos_tabela": {"primeiro": str(lmin), "ultimo": str(lmax),
                                     "linhas": int(ln), "veiculos": int(lv),
                                     "por_mes": laudos_por_mes},
                   "funil": {m: dict(c) for m, c in sorted(funil.items())},
                   "categorias": dict(categorias), "situacoes": dict(situacoes),
                   "extensoes": dict(extensoes), "lojas_distintas": dict(lojas_hist),
                   "head": amostra_head, "elegiveis": linhas}, fh, ensure_ascii=False)
    return funil, categorias, situacoes, extensoes, lojas_hist, amostra_head, \
        (lmin, lmax, ln, lv), (dt.datetime.now() - t0).total_seconds()


def mostra(base, res):
    funil, cats, sits, exts, lojas, hd, tab, seg = res
    print("\n=== %s (%.0f s) ===" % (base, seg))
    print("tabela de laudos: %s a %s, %d linhas, %d veiculos" % tab)
    cols = ["vendas_leves", "no_corte", "so_fipe_veiculo", "disputadas", "com_laudo", "pdf"]
    print("mes      " + " ".join("%10s" % c[:10] for c in cols))
    tot = Counter()
    for m in sorted(funil):
        tot.update(funil[m])
        print("%s  " % m + " ".join("%10d" % funil[m][c] for c in cols))
    print("TOTAL    " + " ".join("%10d" % tot[c] for c in cols))
    print("categorias:", cats.most_common())
    print("lojas distintas (6 = 6+), vendas no corte:", sorted(lojas.items()))
    print("situacao do laudo (disputadas):", sits.most_common())
    print("extensao do arquivo:", exts.most_common())
    if hd:
        ok = [h for h in hd if h["status"] == 200]
        mb = [h["bytes"] / 1e6 for h in ok if h["bytes"]]
        print("HEAD: %d de %d responderam 200; status: %s" % (
            len(ok), len(hd), Counter(str(h["status"]) for h in hd).most_common()))
        if mb:
            mb.sort()
            print("tamanho (MB): mediana %.1f, media %.1f, max %.1f" % (
                mb[len(mb) // 2], sum(mb) / len(mb), mb[-1]))


if __name__ == "__main__":
    print("janela %s a %s, disputa >= %d lojas" % (INI, FIM, DISPUTA_MIN))
    for b in BASES:
        mostra(b, inventario(b, fazer_head="--sem-head" not in sys.argv))
