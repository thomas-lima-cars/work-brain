"""Os modelos de conservação contra o modelo preditivo G (72% a ±10%) — pedido de 03/12.

O G (preditivo/modelo-preco.py, 14/10) foi cobrado em 2.007 vendas disputadas de jul–set/2026,
re-treinado todo mês com as vendas anteriores. Aqui:

1. a mesma régua: o G e os 6 modelos (cascata-tabela.json) nas MESMAS vendas do teste do G;
2. a escada da amostra: de "todas as vendas de 2026" até "as vendas do teste do G";
3. onde a diferença nasce, um passo de cada vez, sempre nas mesmas vendas:
   a) re-treino todo mês (o G re-treina; os nossos param em dez/2025);
   b) patamar do mês: a mediana do resíduo do próprio mês (com as não disputadas junto, como na
      página) × só as disputadas × nenhum (o mês que o ajuste não viu usa o último mês da base,
      como o G);
   c) as variáveis que o G tem e os nossos não: UF, canal, vendedor, categoria, faixa de FIPE,
      acabamento (cor, câmbio, combustível, carroceria) e calendário do evento;
4. o caminho inverso: o erro do G por classe de conservação (o laudo acrescenta algo ao G?).

Erro = (previsto − vendido) ÷ vendido, a régua do G. VMV e venda nunca entram como variável.
Saída: dados/compara-g.json e o log na tela.
"""
import json
import os
import sys
from collections import defaultdict

import numpy as np
from sklearn.feature_extraction import DictVectorizer
from sklearn.linear_model import Ridge

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import cascata_tabela as CT  # noqa: E402
import clusters as C  # noqa: E402

PRED = os.path.join(AQUI, "..", "preditivo")
EST = os.path.join(AQUI, "..")
MESES = ["2026-07", "2026-08", "2026-09"]
NOME_ARQ = {"cars2you": "Cars2You", "dealers": "Dealers"}


def medidas(prev, real):
    e = (prev - real) / real
    return {"n": int(len(e)), "erro_mediano": float(np.median(np.abs(e))) * 100,
            "dentro10": float(np.mean(np.abs(e) <= 0.10)) * 100, "vies": float(np.mean(e)) * 100}


def faixa_fipe(f):
    for lim, n in ((30e3, "a <30"), (50e3, "b 30-50"), (70e3, "c 50-70"), (100e3, "d 70-100"),
                   (150e3, "e 100-150"), (250e3, "f 150-250")):
        if f < lim:
            return n
    return "g 250+"


def extras(base, an, ev):
    """As variáveis do G que os nossos não têm (do analitico-amplo e do evento.json)."""
    if an is None:
        return {"g_sem": 1}
    x = {"uf=%s" % (an.get("patio_uf") or "sem"): 1,
         "canal=%s|%s" % (base, an.get("whitelabel_id")): 1,
         "vendedor=%s|%s" % (base, an.get("loja_id")): 1,
         "categoria=%s" % an.get("categoria"): 1,
         "faixa_fipe=%s|%s" % (base, faixa_fipe(an.get("valor_fipe_anuncio") or 0)): 1,
         "cor=%s" % an.get("cor"): 1, "cambio=%s" % an.get("cambio"): 1,
         "combustivel=%s" % an.get("combustivel"): 1, "carroceria=%s" % an.get("carroceria"): 1}
    if ev:
        x["ev_dias=%d" % min(int(ev["dias"]), 7)] = 1
        x["ev_dia_semana=%s" % ev["dia_semana"]] = 1
        x["ev_hora=%s" % ev["hora"]] = 1
    return x


def main():
    dados, sinais = C.carrega()
    treino = CT.linhas(dados, sinais, "treino", True)          # disputadas, laudo lido
    ano_todas = CT.linhas(dados, sinais, "vendas_ano", False)   # 2026, disputadas ou não

    # analítico e calendário do G
    AN, EV = {}, {}
    for b in C.BASES:
        for r in json.load(open(os.path.join(EST, "analitico-amplo-%s.json" % b), encoding="utf-8"))["vendas"]:
            AN[(b, int(r["negociacao_id"]))] = r
    evj = json.load(open(os.path.join(PRED, "evento.json"), encoding="utf-8"))
    for b in C.BASES:
        for k, v in evj.get(NOME_ARQ[b], {}).items():
            EV[(b, int(k))] = v

    # teste do G e o cruzamento com as nossas vendas
    G = json.load(open(os.path.join(PRED, "resultado-modelo.json"), encoding="utf-8"))["veiculos"]
    R = json.load(open(os.path.join(C.DADOS, "clusters.json"), encoding="utf-8"))
    TB = json.load(open(os.path.join(C.DADOS, "cascata-tabela.json"), encoding="utf-8"))["previsto_ano"]
    vei = {(o["b"], str(o["vid"])): o for o in R["veiculos"] if o["t"] == "venda"}
    comum = {}   # (base, neg) -> (g, o, p)
    for g in G:
        o = vei.get((g["b"].lower(), g["id"]))
        p = o and TB["vendas"].get("%s|%d" % (o["b"], o["neg"]))
        if p:
            comum[(o["b"], int(o["neg"]))] = (g, o, p)
    print("teste do G: %d vendas; %d com previsão dos nossos modelos" % (len(G), len(comum)))

    out = {"n_teste_g": len(G), "n_comum": len(comum)}

    # 1) mesma régua
    gg = list(comum.values())
    real = np.array([g["real"] for g, _, _ in gg])
    regua = {"G": medidas(np.array([g["prev"] for g, _, _ in gg]), real)}
    for i, m in enumerate(TB["modelos"]):
        regua[m] = medidas(np.array([o["fipe"] * (1 - p[i] / 100) for _, o, p in gg]), real)
    out["mesma_regua"] = regua
    print("\n1) nas mesmas %d vendas" % len(gg))
    for k, v in regua.items():
        print("  %-16s mediano %4.1f%%  ±10%% %4.1f%%  viés %+4.1f%%" % (k, v["erro_mediano"], v["dentro10"], v["vies"]))

    # 2) escada da amostra (aditivo como publicado)
    ia = TB["modelos"].index("aditivo")
    vendas = []
    for k, p in TB["vendas"].items():
        b, neg = k.split("|")
        vendas.append((b, int(neg), p[ia]))
    lin = {(r["base"], int(r["l"]["negociacao_id"])): r for r in ano_todas}
    esc = []
    def degrau(nome, filtro):
        sel = [(b, n, d) for b, n, d in vendas if (b, n) in lin and filtro(b, n, lin[(b, n)])]
        f = np.array([lin[(b, n)]["l"]["fipe"] for b, n, _ in sel])
        y = np.array([lin[(b, n)]["l"]["preco"] for b, n, _ in sel])
        pr = f * (1 - np.array([d for _, _, d in sel]) / 100)
        m = medidas(pr, y)
        m["degrau"] = nome
        esc.append(m)
    degrau("todas as vendas de 2026 com laudo lido", lambda b, n, r: True)
    degrau("só as disputadas (3+ lojas)", lambda b, n, r: r["disputada"])
    degrau("disputadas de jul–set", lambda b, n, r: r["disputada"] and r["mes"] in MESES)
    degrau("disputadas de jul–set nos modelos do G (top 100)",
           lambda b, n, r: r["disputada"] and r["mes"] in MESES and (b, n) in AN)
    degrau("as vendas do teste do G", lambda b, n, r: (b, n) in comum)
    out["escada_amostra"] = esc
    print("\n2) escada da amostra, aditivo como publicado")
    for m in esc:
        print("  %-52s %6d  ±10%% %4.1f%%  mediano %4.1f%%" % (m["degrau"], m["n"], m["dentro10"], m["erro_mediano"]))

    # 3) re-treino mensal, patamar e variáveis do G (ridge, mesmos controles do aditivo)
    disp_ano = [r for r in ano_todas if r["disputada"]]
    def X(rs, com_extras, laudo=True):
        out_ = []
        for r in rs:
            x = dict(r["ctrl"], **(r["cons"] if laudo else {}))
            if com_extras:
                k = (r["base"], int(r["l"]["negociacao_id"]))
                x.update(extras(r["base"], AN.get(k), EV.get(k)))
            out_.append(x)
        return out_

    def roda(com_extras, patamar, so12=False, laudo=True):
        prev = {}
        for mes in MESES:
            fit = [r for r in treino if r["mes"] < mes]
            if so12:
                a, mm = int(mes[:4]), int(mes[5:])
                ini = "%d-%02d" % (a - 1, mm)
                fit = [r for r in fit if r["mes"] >= ini]
            tst = [r for r in disp_ano if r["mes"] == mes]
            todas_mes = [r for r in ano_todas if r["mes"] == mes]
            dv = DictVectorizer()
            M = dv.fit_transform(X(fit, com_extras, laudo))
            mdl = Ridge(alpha=C.ALFA).fit(M, np.array([r["y"] for r in fit]))
            ult = {b: max(r["mes"] for r in fit if r["base"] == b) for b in C.BASES}

            def pred(rs):
                xs = X(rs, com_extras, laudo)
                for x, r in zip(xs, rs):
                    k = next(k for k in x if k.startswith("base_mes="))
                    if k not in dv.vocabulary_:
                        x.pop(k)
                        x["base_mes=%s|%s" % (r["base"], ult[r["base"]])] = 1
                return mdl.predict(dv.transform(xs))
            p = pred(tst)
            if patamar != "nenhum":
                ref = todas_mes if patamar == "todas" else tst
                pr = pred(ref)
                res = np.array([r["y"] for r in ref]) - pr
                nivel = {b: float(np.median(res[[r["base"] == b for r in ref]])) for b in C.BASES}
                p = p + np.array([nivel[r["base"]] for r in tst])
            for r, v in zip(tst, p):
                prev[(r["base"], int(r["l"]["negociacao_id"]))] = v
        return prev

    def mede(prev, chaves):
        f = np.array([comum[k][1]["fipe"] for k in chaves])
        y = np.array([comum[k][0]["real"] for k in chaves])
        return medidas(f * (1 - np.array([prev[k] for k in chaves])), y)

    VAR = [("re-treino mensal, sem laudo, sem patamar", False, "nenhum", False, False),
           ("re-treino mensal, patamar do mês com todas as vendas (como a página)", False, "todas", False),
           ("re-treino mensal, patamar do mês só das disputadas", False, "disputadas", False),
           ("re-treino mensal, sem patamar do mês (como o G)", False, "nenhum", False),
           ("+ variáveis do G, sem patamar", True, "nenhum", False),
           ("variáveis do G sem o laudo, sem patamar", True, "nenhum", False, False),
           ("+ variáveis do G, só os 12 meses anteriores, sem patamar", True, "nenhum", True),
           ("+ variáveis do G, patamar só das disputadas", True, "disputadas", False)]
    passos = []
    print("\n3) onde a diferença nasce (aditivo em ridge; mesmas vendas)")
    for nome, ex, pat, s12, *lau in VAR:
        pv = roda(ex, pat, s12, lau[0] if lau else True)
        ks = [k for k in comum if k in pv]
        m = mede(pv, ks)
        m["passo"] = nome
        passos.append(m)
        print("  %-62s %5d  ±10%% %4.1f%%  mediano %4.1f%%  viés %+4.1f%%" % (nome, m["n"], m["dentro10"], m["erro_mediano"], m["vies"]))
    out["passos"] = passos

    # 4) o G por classe de conservação (aditivo)
    porc = defaultdict(list)
    for g, o, p in gg:
        porc[o["c"]].append(g)
    out["g_por_classe"] = {}
    print("\n4) o erro do G por classe de conservação")
    for c in sorted(porc):
        gs = porc[c]
        m = medidas(np.array([g["prev"] for g in gs]), np.array([g["real"] for g in gs]))
        out["g_por_classe"][c] = m
        print("  %s %5d  ±10%% %4.1f%%  mediano %4.1f%%  viés %+5.1f%%" % (c, m["n"], m["dentro10"], m["erro_mediano"], m["vies"]))

    json.dump(out, open(os.path.join(C.DADOS, "compara-g.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("\n✓ dados/compara-g.json")


if __name__ == "__main__":
    main()
