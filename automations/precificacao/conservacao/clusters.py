"""Indice de conservacao, classes A-E, faixa de desagio e classificacao do ano e do estoque.

    python automations/precificacao/conservacao/clusters.py            # tudo
    python automations/precificacao/conservacao/clusters.py --so-treino # so o ajuste e a validacao

Entrada: dados/clusters-base-<base>.json (clusters_dados.py) e dados/sinais-<base>.json
(clusters_sinais.py). Saida: dados/clusters.json, que monta-clusters.js le.

Metodo (README, fases 3 a 6, versao 1):
 1. Treino = vendas disputadas (3+ lojas) de leves dos 36 meses, com laudo lido.
    Desagio = 1 - venda/FIPE (FIPE do anuncio; a do veiculo como reserva), corte 0,20-1,20.
 2. Ridge do desagio sobre CONTROLES (base x mes, idade, km, marca/modelo, vistoriadora
    x base, laudo por OCR, origem da FIPE, situacao nao informada) e SINAIS DE CONSERVACAO
    (situacao do laudo, sinais e lataria de laudo_sinais, itens danificados/ausentes de
    laudo_itens). O efeito de cada sinal e em p.p. de desagio, descontados os controles.
 3. Reamostragem (bootstrap, 40x): so entra no indice o sinal cujo efeito ficou acima de
    zero em pelo menos 95% das reamostragens. Indice = soma dos efeitos dos sinais presentes.
 4. Classes A-E por corte fixo do indice. Faixa de desagio = p25-p75 das vendas disputadas
    dos ultimos 12 meses fechados na celula base x classe x idade x km (n >= 30; senao
    celula mais grossa).
 5. Validacao fora do tempo: ajusta ate 3 meses antes do fim, mede nos 3 ultimos meses o
    desagio que sobra depois dos controles, por classe.
VMV e valor de venda nunca entram como variavel (regra do projeto, 14/10).
"""
import datetime as dt
import json
import os
import sys
from collections import Counter, defaultdict

import numpy as np
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import Ridge

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, ".."))
import laudo_sinais  # noqa: E402

DADOS = os.path.join(AQUI, "dados")
BASES = ("cars2you", "dealers")
NOME_BASE = {"cars2you": "Cars2You", "dealers": "Dealers"}
CORTE = (0.2, 1.2)
ALFA = 2.0
N_BOOT = 40
GRUPO = {s["rotulo"]: s["grupo"] for s in laudo_sinais.S}
PROIBIDO = ("vmv", "preco", "maior_oferta", "lances", "lojas")

# corte do indice (p.p. de desagio); decidido olhando a distribuicao do treino
CORTES = [("A", 0.0), ("B", 1.0), ("C", 3.0), ("D", 6.0), ("E", 10.0)]
CLASSE_NOME = {"A": "Sem ressalva", "B": "Ressalva leve", "C": "Desgaste visível",
               "D": "Dano relevante", "E": "Dano grave"}
SIT_NOME = {"aprovado": "Aprovado", "aprovado_com_apontamento": "Aprovado com apontamento",
            "reprovado": "Reprovado", "nao_informado": "Não informado"}


def faixa_idade(i):
    if i is None:
        return "sem ano"
    return "0 a 3 anos" if i <= 3 else "4 a 6 anos" if i <= 6 else "7 a 10 anos" if i <= 10 else "11+ anos"


def faixa_km(k):
    if k is None or k <= 0:
        return "sem km"
    return ("até 40 mil" if k < 40000 else "40 a 80 mil" if k < 80000
            else "80 a 120 mil" if k < 120000 else "120 mil+")


def idade(l, ano_ref):
    return max(ano_ref - l["ano_modelo"], 0) if l.get("ano_modelo") and l["ano_modelo"] > 1950 else None


def conservacao(sin, sit):
    """Sinais de conservacao presentes no laudo (o que pode entrar no indice)."""
    x = {}
    if sit in ("aprovado_com_apontamento", "reprovado"):
        x["sit:" + sit] = 1
    if sin and sin["leg"]:
        for s in sin["s"]:
            x["s:" + s] = 1
        lat = laudo_sinais.faixa_lataria(sin["lat"])
        if lat[0] in "bcde":
            x["lat:" + lat] = 1
        for it, e in sin["i"].items():
            if e in ("danificado", "ausente"):
                x["i:%s:%s" % (it, e)] = 1
    return x


def controles(l, base, sin, ano_ref):
    i = idade(l, ano_ref)
    k = l.get("km")
    x = {"base_mes=%s|%s" % (base, l["fim"][:7]): 1,
         "idade=%s" % ("sem" if i is None else min(i, 16)): 1,
         "km=%s" % ("sem" if not k else min(int(k // 10000), 20)): 1,
         "modelo=%s|%s %s" % (base, l["marca"], l["modelo"]): 1,
         "vist=%s|%s" % (base, sin.get("vist", "")): 1,
         "fonte=%s" % sin.get("fonte", "pdf"): 1,
         "fipe=%s" % l["fipe_origem"]: 1}
    if l["situacao"] in ("nao_informado", "(vazio)", None):
        x["sit_ni"] = 1
    return x


def carrega():
    dados, sinais = {}, {}
    for b in BASES:
        dados[b] = json.load(open(os.path.join(DADOS, "clusters-base-%s.json" % b), encoding="utf-8"))
        sinais[b] = json.load(open(os.path.join(DADOS, "sinais-%s.json" % b), encoding="utf-8"))
    return dados, sinais


def treino_linhas(dados, sinais):
    rows = []
    for b in BASES:
        for l in dados[b]["treino"]:
            sin = sinais[b].get(str(l["veiculo_id"]))
            if not (sin and sin["leg"] and l["preco"] and l["fipe"] and l["lojas"] >= 3):
                continue
            r = l["preco"] / l["fipe"]
            if not CORTE[0] <= r <= CORTE[1]:
                continue
            ano = int(l["fim"][:4])
            rows.append({"base": b, "l": l, "y": 1 - r, "mes": l["fim"][:7],
                         "cons": conservacao(sin, l["situacao"]),
                         "ctrl": controles(l, b, sin, ano), "idade": idade(l, ano)})
    return rows


def ajusta(rows, frac=None, seed=None):
    X = [dict(r["ctrl"], **r["cons"]) for r in rows]
    for x in X:
        assert not any(p in k.lower() for k in x for p in PROIBIDO), "variavel proibida"
    dv = DictVectorizer()
    M = dv.fit_transform(X)
    y = np.array([r["y"] for r in rows])
    m = Ridge(alpha=ALFA).fit(M, y)
    coef = dict(zip(dv.feature_names_, m.coef_))
    boots = defaultdict(list)
    if N_BOOT:
        rng = np.random.default_rng(20261203)
        for _ in range(N_BOOT):
            idx = rng.integers(0, len(rows), len(rows))
            mb = Ridge(alpha=ALFA).fit(M[idx], y[idx])
            for n, c in zip(dv.feature_names_, mb.coef_):
                if ":" in n:
                    boots[n].append(c)
    return dv, m, coef, boots


def efeitos(coef, boots, rows):
    prev = Counter(k for r in rows for k in r["cons"])
    out = {}
    for n, c in coef.items():
        if ":" not in n or "=" in n:
            continue
        bs = np.array(boots.get(n, [c]))
        out[n] = {"efeito": float(c) * 100, "p5": float(np.percentile(bs, 5)) * 100,
                  "p95": float(np.percentile(bs, 95)) * 100,
                  "acima_zero": float((bs > 0).mean()), "n": prev[n],
                  "entra": bool((bs > 0).mean() >= 0.95 and c > 0 and prev[n] >= 20)}
    return out


def indice(cons, ef):
    parts = [(k, ef[k]["efeito"]) for k in cons if k in ef and ef[k]["entra"]]
    return sum(v for _, v in parts), sorted(parts, key=lambda p: -p[1])


def classe(ix):
    c = "A"
    for nome, corte in CORTES:
        if ix >= corte:
            c = nome
    return c if ix > 0 else "A"


def rotulo(k):
    tipo, resto = k.split(":", 1)
    if tipo == "sit":
        return "Laudo " + SIT_NOME[resto].lower()
    if tipo == "s":
        return resto
    if tipo == "lat":
        return "Lataria com dano: " + resto[2:]
    item, est = resto.rsplit(":", 1)
    return "%s %s" % (item, est)


def grupo(k):
    tipo, resto = k.split(":", 1)
    if tipo == "sit":
        return "Veredito do laudo"
    if tipo == "s":
        return GRUPO.get(resto, "Conservação")
    if tipo == "lat":
        return "Conservação"
    it = resto.rsplit(":", 1)[0]
    return ("Funcionamento" if "funcionamento" in it.lower() or it in
            ("Ar-condicionado", "Vidros elétricos", "Bateria") else "Itens e acessórios")


def validacao(rows):
    meses = sorted({r["mes"] for r in rows})
    teste = set(meses[-3:])
    tr = [r for r in rows if r["mes"] not in teste]
    te = [r for r in rows if r["mes"] in teste]
    dv, m, coef, boots = ajusta(tr)
    ef = efeitos(coef, boots, tr)
    # o que sobra depois dos controles: y - previsao sem os sinais de conservacao.
    # Mes novo nao tem coeficiente: o patamar do mes vem da media do proprio mes no
    # teste (so desloca todos igual, nao muda a comparacao entre classes)
    X = dv.transform([r["ctrl"] for r in te])
    base_prev = m.predict(X)
    res = np.array([r["y"] for r in te]) - base_prev
    por_mes = defaultdict(list)
    for r, v in zip(te, res):
        por_mes[(r["base"], r["mes"])].append(v)
    nivel = {k: np.median(v) for k, v in por_mes.items()}
    out = defaultdict(list)
    for r, v in zip(te, res):
        ix, _ = indice(r["cons"], ef)
        out[classe(ix)].append(((v - nivel[(r["base"], r["mes"])]) * 100, ix))
    va = [x for x, _ in out["A"]]
    ia = [i for _, i in out["A"]]
    a = np.median(va) if va else 0
    tab = []
    for c, _ in CORTES:
        v = [x for x, _ in out.get(c, [])]
        ix = [i for _, i in out.get(c, [])]
        tab.append({"classe": c, "n": len(v),
                    "sobra_mediana": float(np.median(v) - a) if v else None,
                    "sobra_media": float(np.mean(v) - np.mean(va)) if v and va else None,
                    "indice_medio": float(np.mean(ix) - np.mean(ia)) if v and ia else None})
    return {"meses_teste": sorted(teste), "n_treino": len(tr), "n_teste": len(te), "classes": tab}


def pct(v, q):
    return float(np.percentile(v, q))


def faixas(rows, ef, fim_mes):
    ini = (dt.date(int(fim_mes[:4]), int(fim_mes[5:7]), 1) - dt.timedelta(days=335)).strftime("%Y-%m")
    cel = defaultdict(list)
    for r in rows:
        if r["mes"] < ini or r["mes"] > fim_mes:
            continue
        ix, _ = indice(r["cons"], ef)
        c = classe(ix)
        fi, fk = faixa_idade(r["idade"]), faixa_km(r["l"]["km"])
        y = r["y"] * 100
        for chave in ((r["base"], c, fi, fk), (r["base"], c, fi), (r["base"], c), (r["base"],),
                      (r["base"], "*", fi, fk), (r["base"], "*", fi)):
            cel[chave].append(y)
    tab = {}
    for k, v in cel.items():
        if len(v) >= 30:
            tab["|".join(k)] = {"n": len(v), "media": float(np.mean(v)), "p10": pct(v, 10), "p25": pct(v, 25),
                                "p50": pct(v, 50), "p75": pct(v, 75), "p90": pct(v, 90)}
    return ini, tab


def acha_faixa(tab, base, c, fi, fk):
    for k in ((base, c, fi, fk), (base, c, fi), (base, c), (base,)):
        f = tab.get("|".join(k))
        if f:
            return f, len(k)
    return None, 0


def posicao(v, pr):
    """pr = precos esperados [p10, p25, p50, p75, p90]; faixa = p25 a p75."""
    if v < pr[0]:
        return "muito abaixo"
    if v < pr[1]:
        return "abaixo"
    if v <= pr[3]:
        return "na faixa"
    if v <= pr[4]:
        return "acima"
    return "muito acima"


def classifica(l, base, sin, ef, tab, ano_ref, tipo):
    i = idade(l, ano_ref)
    fi, fk = faixa_idade(i), faixa_km(l.get("km"))
    leg = bool(sin and sin.get("leg"))
    cons = conservacao(sin, l.get("situacao")) if (leg or l.get("situacao")) else {}
    if leg:
        ix, parts = indice(cons, ef)
        c = classe(ix)
        f, nivel = acha_faixa(tab, base, c, fi, fk)
    else:
        ix, parts, c = None, [], "S"
        f, nivel = None, 0
        for k in ((base, "*", fi, fk), (base, "*", fi), (base,)):
            if "|".join(k) in tab:
                f, nivel = tab["|".join(k)], len(k)
                break
    out = {"t": tipo, "b": base, "neg": l["negociacao_id"], "vid": l["veiculo_id"],
           "ev": l.get("evento_id"), "fim": (l.get("fim") or "")[:10],
           "mm": ("%s %s" % (l["marca"], l["modelo"])).strip(), "ano": l.get("ano_modelo"),
           "km": l.get("km"), "fi": fi, "fk": fk, "sit": SIT_NOME.get(l.get("situacao"), "Sem laudo"
                                                                    if not l.get("url") else "—"),
           "c": c, "ix": None if ix is None else round(ix, 1),
           "mot": [[rotulo(k), round(v, 1), grupo(k)] for k, v in parts[:4]],
           "per": (grupo(parts[0][0]) if parts else ("Sem ressalva" if leg else "")),
           "fonte": (sin or {}).get("fonte", "") if leg else "",
           "lojas": l.get("lojas", 0), "fipe": l.get("fipe"), "fo": l.get("fipe_origem")}
    if f:
        out["d"] = [round(f[q], 1) for q in ("p10", "p25", "p50", "p75", "p90")]
        out["dm"] = round(f["media"], 1)   # deságio médio da célula (pedido de 03/12)
        out["dn"] = f["n"]
        out["niv"] = nivel
    if f and l.get("fipe"):
        fipe = l["fipe"]
        # preco esperado: desagio maior = preco menor (p90 do desagio -> p10 do preco)
        out["pr"] = [round(fipe * (1 - f[q] / 100)) for q in ("p90", "p75", "p50", "p25", "p10")]
    if tipo == "venda":
        out["venda"] = l.get("preco")
        if l.get("preco") and l.get("fipe"):
            out["dr"] = round((1 - l["preco"] / l["fipe"]) * 100, 1)
        if out.get("pr") and l.get("preco") and CORTE[0] <= l["preco"] / l["fipe"] <= CORTE[1]:
            p = l["preco"]
            out["pos"] = posicao(p, out["pr"])
            out["delta"] = round(p - out["pr"][2])
    else:
        vmv = l.get("vmv")
        # VMV acima de 2x a FIPE e de mentira (a Dealers grava 999.000): fica como sem VMV
        out["vmv"] = vmv if vmv and (not l.get("fipe") or vmv <= 2 * l["fipe"]) else None
        no_corte = lambda x: bool(x and l.get("fipe") and CORTE[0] <= x / l["fipe"] <= CORTE[1])
        out["vmv_bruto"] = vmv
        out["of"] = l.get("maior_oferta")
        if out.get("pr") and no_corte(out["vmv"]):
            out["pos"] = posicao(out["vmv"], out["pr"])
            out["delta"] = round(out["vmv"] - out["pr"][2])
        if out.get("pr") and no_corte(out["of"]):
            out["pos_of"] = posicao(out["of"], out["pr"])
    return out


def justificativa(rows, ef, tab, val):
    por = defaultdict(list)
    for r in rows:
        ix, parts = indice(r["cons"], ef)
        por[classe(ix)].append((r, ix, parts))
    tot = len(rows)
    prev_geral = Counter(k for r in rows for k in r["cons"])
    out = []
    for c, corte in CORTES:
        lst = por.get(c, [])
        if not lst:
            continue
        n = len(lst)
        prev = Counter(k for r, _, _ in lst for k in r["cons"] if k in ef and ef[k]["entra"])
        sinais = []
        for k, q in prev.most_common():
            sinais.append({"sinal": rotulo(k), "grupo": grupo(k), "pct": q / n * 100,
                           "pct_geral": prev_geral[k] / tot * 100, "efeito": ef[k]["efeito"]})
        perfis = Counter((grupo(p[0][0]) if p else "Sem ressalva") for _, _, p in lst)
        sit = Counter(r["l"]["situacao"] for r, _, _ in lst)
        ys = [r["y"] * 100 for r, _, _ in lst]
        nsin = [sum(1 for k in r["cons"] if k in ef and ef[k]["entra"]) for r, _, _ in lst]
        prox = [x for x, _ in CORTES]
        teto = CORTES[prox.index(c) + 1][1] if prox.index(c) + 1 < len(CORTES) else None
        out.append({"classe": c, "nome": CLASSE_NOME[c], "de": corte, "ate": teto, "n": n,
                    "pct": n / tot * 100, "ix_med": float(np.median([x for _, x, _ in lst])),
                    "d": [pct(ys, 25), pct(ys, 50), pct(ys, 75)], "media": float(np.mean(ys)),
                    "sit": {SIT_NOME.get(k, "Não informado"): v / n * 100 for k, v in sit.most_common()},
                    "perfis": {k: v / n * 100 for k, v in perfis.most_common()},
                    "sinais_medianos": float(np.median(nsin)),
                    "sinais": sinais[:8],
                    "base": {NOME_BASE[b]: sum(1 for r, _, _ in lst if r["base"] == b) for b in BASES}})
    return out


def main():
    dados, sinais = carrega()
    rows = treino_linhas(dados, sinais)
    print("treino: %d vendas disputadas com laudo lido (%s)" % (
        len(rows), dict(Counter(r["base"] for r in rows))), flush=True)
    dv, m, coef, boots = ajusta(rows)
    ef = efeitos(coef, boots, rows)
    entra = sorted(((k, v) for k, v in ef.items() if v["entra"]), key=lambda kv: -kv[1]["efeito"])
    print("sinais no indice: %d de %d" % (len(entra), len(ef)))
    for k, v in entra:
        print("  %+5.1f p.p. [%+.1f, %+.1f]  n=%5d  %s" % (v["efeito"], v["p5"], v["p95"], v["n"], k))
    ixs = np.array([indice(r["cons"], ef)[0] for r in rows])
    print("indice: zero em %.0f%%; percentis 50/70/80/90/95: %s" % (
        (ixs <= 0).mean() * 100, [round(pct(ixs, q), 1) for q in (50, 70, 80, 90, 95)]))
    print("classes no treino:", sorted(Counter(classe(x) for x in ixs).items()))
    val = validacao(rows)
    print("validacao fora do tempo", val["meses_teste"], val["classes"])
    if "--so-treino" in sys.argv:
        return
    fim_mes = max(r["mes"] for r in rows)
    ini, tab = faixas(rows, ef, fim_mes)
    veics = []
    for b in BASES:
        ano = dados[b]["ano"]
        for tipo, chave in (("venda", "vendas_ano"), ("estoque", "estoque")):
            for l in dados[b][chave]:
                veics.append(classifica(l, b, sinais[b].get(str(l["veiculo_id"])), ef, tab, ano, tipo))
    just = justificativa(rows, ef, tab, val)
    # faixas por base x classe x idade x km, para a tabela de referencia
    ref = {k: v for k, v in tab.items()}
    efs = [{"sinal": rotulo(k), "chave": k, "grupo": grupo(k), **v} for k, v in
           sorted(ef.items(), key=lambda kv: -kv[1]["efeito"])]
    gerado = dt.datetime.now().strftime("%Y-%m-%d %H:%M")
    saida = {"gerado": gerado, "ano": dados["cars2you"]["ano"],
             "treino": {"n": len(rows), "por_base": dict(Counter(NOME_BASE[r["base"]] for r in rows)),
                        "meses": [min(r["mes"] for r in rows), fim_mes], "faixas_desde": ini},
             "cortes": CORTES, "classes": just, "efeitos": efs, "faixas": ref,
             "validacao": val, "veiculos": veics,
             "extraidos": dados["cars2you"]["gerado"]}
    json.dump(saida, open(os.path.join(DADOS, "clusters.json"), "w", encoding="utf-8"),
              ensure_ascii=False)
    print("veiculos classificados:", Counter((v["t"], v["c"]) for v in veics))


if __name__ == "__main__":
    main()
