"""Cascata na ordem da tabela "defeito − descartado, sem não consta" (pedido de 03/12 à noite).

A ordem não é escolhida pelo erro: segue a amplitude de cada detrator medida em
mesmo_modelo.py (dados/mesmo-modelo.json), do maior para o menor. Entram os detratores com
efeito acima de zero no intervalo de 90% e 20+ vendas de cada lado. Cada etapa é medida sobre
o deságio já atualizado pela etapa anterior (incremento = soma do resíduo ÷ (n + K)), com os
três estados: defeito presente (ausente + danificado nos itens), descartado e não consta.

Assertividade nas vendas de 2026: todos os modelos ajustados só com as vendas disputadas até
dez/2025 e cobrados em TODAS as vendas de 2026 com laudo lido (disputadas ou não), e nas
disputadas à parte. Patamar de cada base × mês = mediana do resíduo do próprio mês, por modelo
(a mesma regra do cascata.py).

Modelos: nível 0, aditivo (clusters.py), aditivo + descartado, cascata gulosa (cascata.json,
ordem fixa), cascata da tabela e, como diagnóstico, a cascata da tabela com o veredito na frente.

Saída: dados/cascata-tabela.json (etapas, comparação e, para a página, o deságio sugerido de
cada veículo com o ajuste final em todas as vendas disputadas).
"""
import datetime as dt
import json
import os
import sys
from collections import Counter, defaultdict

import numpy as np
from sklearn.linear_model import Ridge

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cascata as CA  # noqa: E402
import clusters as C  # noqa: E402

DADOS = C.DADOS
CORTE_TREINO = "2026-01"   # ajuste da comparação: meses antes disto
N_REAMOSTRA = 500
MIN_LADO = 20
# de onde sai o deságio sugerido da página: a cascata da tabela erra mais que o aditivo nas
# vendas de 2026; com o veredito na frente, empata com ele (medido em 03/12)
MED_SUG = "tabela_veredito"


def estados_tabela():
    """As etapas do cascata.py, com ausente e danificado somados nos itens."""
    out = {}
    for nome, grupo, f in CA.etapas_candidatas():
        if nome.startswith("Item: "):
            out[nome] = (grupo, lambda l, s, f=f: (lambda e: "defeito presente" if e in ("ausente", "danificado") else e)(f(l, s)))
        else:
            out[nome] = (grupo, f)
    return out


def ordem_tabela():
    mm = json.load(open(os.path.join(DADOS, "mesmo-modelo.json"), encoding="utf-8"))
    lst = []
    for o in mm["detratores"]:
        vs = o.get("defeito_vs_descartado") or []
        ok = [v for v in vs if v["efeito"] - 1.645 * v["ep"] > 0
              and v["n_comparavel"] >= MIN_LADO and v["n_descartado"] >= MIN_LADO]
        if ok:
            lst.append((max(v["efeito"] for v in ok), o["detrator"]))
    fora = [o["detrator"] for o in mm["detratores"] if o.get("defeito_vs_descartado")
            and o["detrator"] not in {n for _, n in lst}]
    lst.sort(key=lambda t: -t[0])
    return [n for _, n in lst], {n: a for a, n in lst}, fora


def linhas(dados, sinais, chave, disputa):
    rows = []
    for b in C.BASES:
        ano_ref = dados[b]["ano"]
        for l in dados[b][chave]:
            sin = sinais[b].get(str(l["veiculo_id"]))
            if not (sin and sin["leg"] and l.get("preco") and l.get("fipe")):
                continue
            if disputa and (l.get("lojas") or 0) < 3:
                continue
            r = l["preco"] / l["fipe"]
            if not C.CORTE[0] <= r <= C.CORTE[1]:
                continue
            ano = int(l["fim"][:4]) if chave == "treino" else ano_ref
            rows.append({"base": b, "l": l, "y": 1 - r, "mes": l["fim"][:7], "sin": sin,
                         "disputada": (l.get("lojas") or 0) >= 3,
                         "cons": C.conservacao(sin, l["situacao"]),
                         "ctrl": C.controles(l, b, sin, ano), "idade": C.idade(l, ano)})
    return rows


def X0(rows):
    return [dict(CA.ctrl0(r), **{"L:" + k: v for k, v in r["cons"].items()}) for r in rows]


def codifica(fns, todas):
    """Estados de cada etapa nas linhas de todos os conjuntos -> códigos comuns."""
    est_nomes, cods = {}, {}
    for n, (_, f) in fns.items():
        vals = {k: [f(r["l"], r["sin"]) for r in rs] for k, rs in todas.items()}
        nomes = sorted({s for v in vals.values() for s in v},
                       key=lambda s: (s == "não consta", s == "descartado", s))
        mapa = {s: i for i, s in enumerate(nomes)}
        est_nomes[n] = nomes
        cods[n] = {k: np.array([mapa[s] for s in v]) for k, v in vals.items()}
    return est_nomes, cods


def ajusta_cascata(res, cods_fit, nests, ordem):
    res = res.copy()
    incs = []
    for e in ordem:
        inc, n = CA.incrementos(res, cods_fit[e], nests[e])
        res -= inc[cods_fit[e]]
        incs.append((inc, n))
    return incs


def aplica(cods_set, ordem, incs):
    tot = 0
    for e, (inc, _) in zip(ordem, incs):
        tot = tot + inc[cods_set[e]]
    return tot


def medidas(sel, y, pred, res0, cls):
    erro = np.abs(y[sel] - pred[sel]) * 100
    sob = {}
    for c in "ABCDE":
        v = res0[sel][cls[sel] == c]
        sob[c] = float(np.median(v)) * 100 if len(v) >= 5 else None
    a = sob["A"] or 0
    sob = {c: (v - a if v is not None else None) for c, v in sob.items()}
    seq = [sob[c] for c in "ABCDE" if sob[c] is not None]
    return {"erro_media": float(np.mean(erro)), "erro_mediana": float(np.median(erro)),
            "ate5": float(np.mean(erro <= 5)) * 100, "ate10": float(np.mean(erro <= 10)) * 100,
            "vies": float(np.mean(y[sel] - pred[sel])) * 100,
            "sobra": sob, "inversoes": sum(1 for p, q in zip(seq, seq[1:]) if q < p),
            "separacao": sob["E"] if sob["E"] is not None else (seq[-1] if seq else None)}


def main():
    t0 = dt.datetime.now()
    dados, sinais = C.carrega()
    treino = linhas(dados, sinais, "treino", True)
    fit = [r for r in treino if r["mes"] < CORTE_TREINO]
    ano = [r for r in linhas(dados, sinais, "vendas_ano", False) if r["mes"] >= CORTE_TREINO]
    print("ajuste da comparação: %d vendas disputadas até %s; teste: %d vendas de 2026 (%d disputadas)" % (
        len(fit), fit[-1]["mes"] if fit else "", len(ano), sum(r["disputada"] for r in ano)), flush=True)

    fns_t = estados_tabela()
    fns_g = {n: (g, f) for n, g, f in CA.etapas_candidatas()}
    ordem_t, amp, fora = ordem_tabela()
    ca = json.load(open(os.path.join(DADOS, "cascata.json"), encoding="utf-8"))
    ordem_g = [e["etapa"] for e in ca["etapas"]]
    ordem_v = ["Veredito do laudo"] + ordem_t
    print("ordem da tabela (%d): %s" % (len(ordem_t), ", ".join(ordem_t)), flush=True)
    print("fora (intervalo no zero, negativo ou poucas vendas): %s" % ", ".join(fora), flush=True)

    conj = {"fit": fit, "ano": ano, "treino": treino}
    en_t, cd_t = codifica({n: fns_t[n] for n in ordem_v}, conj)
    en_g, cd_g = codifica({n: fns_g[n] for n in ordem_g}, conj)
    nest_t = {n: len(v) for n, v in en_t.items()}
    nest_g = {n: len(v) for n, v in en_g.items()}

    y_f = np.array([r["y"] for r in fit])
    y_a = np.array([r["y"] for r in ano])
    Xf, Xa = X0(fit), X0(ano)
    grp_a = np.array(["%s|%s" % (r["base"], r["mes"]) for r in ano])

    # nível 0 e resíduo cruzado do ajuste
    dv0, M0 = CA.ajusta0(Xf)
    m0 = Ridge(alpha=C.ALFA).fit(M0, y_f)
    p0 = CA.prev0(dv0, m0, Xa)
    res_f = CA.residuo_cruzado(Xf, y_f)

    def cascata(ordem, en, cd, nest):
        incs = ajusta_cascata(res_f, {e: cd[e]["fit"] for e in ordem}, nest, ordem)
        soma = aplica({e: cd[e]["ano"] for e in ordem}, ordem, incs)
        return incs, soma

    inc_t, soma_t = cascata(ordem_t, en_t, cd_t, nest_t)
    inc_v, soma_v = cascata(ordem_v, en_t, cd_t, nest_t)
    inc_g, soma_g = cascata(ordem_g, en_g, cd_g, nest_g)

    # aditivo e aditivo + descartado, ajustados no mesmo período
    dva, ma, coefa, bootsa = C.ajusta(fit)
    efa = C.efeitos(coefa, bootsa, fit)
    pred_a = ma.predict(dva.transform([dict(r["ctrl"], **r["cons"]) for r in ano]))
    ix_a = np.array([C.indice(r["cons"], efa)[0] for r in ano])
    fit_d = [dict(r, cons=CA.cons_d(r)) for r in fit]
    ano_d = [dict(r, cons=CA.cons_d(r)) for r in ano]
    dvd, md, coefd, bootsd = C.ajusta(fit_d)
    efd = CA.efeitos_d(coefd, bootsd, fit_d)
    pred_d = md.predict(dvd.transform([dict(r["ctrl"], **r["cons"]) for r in ano_d]))
    ix_d = np.array([C.indice(r["cons"], efd)[0] for r in ano_d])

    MOD = {"nivel0": (p0.copy(), np.array(["A"] * len(ano))),
           "aditivo": (pred_a, CA.classe_arr(ix_a)),
           "aditivo_d": (pred_d, CA.classe_arr(ix_d)),
           "cascata": (p0 + soma_g, CA.classe_arr(soma_g * 100)),
           "tabela": (p0 + soma_t, CA.classe_arr(soma_t * 100)),
           "tabela_veredito": (p0 + soma_v, CA.classe_arr(soma_v * 100))}
    for k, (p, _) in MOD.items():
        p += CA.patamar(y_a - p, grp_a)
    res0 = y_a - MOD["nivel0"][0]
    # previsto de cada modelo em cada venda do ano (ajuste até dez do ano anterior + patamar
    # do mês): a dispersão sugerido × real da página resumida (pedido de 03/12)
    mods_ordem = list(MOD)
    previsto = {"%s|%d" % (r["base"], r["l"]["negociacao_id"]):
                [round(float(MOD[m][0][i]) * 100, 2) for m in mods_ordem] + [MOD["aditivo"][1][i], MOD["tabela_veredito"][1][i]]
                for i, r in enumerate(ano)}

    # curva do erro na ordem da tabela (com e sem veredito), etapa a etapa
    def curva(ordem, incs, cd):
        acc, out = p0.copy(), []
        out.append({"k": 0, "etapa": "Nível 0", "erro_media": CA.mae(y_a - acc, grp_a)})
        for k, (e, (inc, _)) in enumerate(zip(ordem, incs), 1):
            acc = acc + inc[cd[e]["ano"]]
            out.append({"k": k, "etapa": e, "erro_media": CA.mae(y_a - acc, grp_a)})
        return out
    curva_t = curva(ordem_t, inc_t, cd_t)
    curva_v = curva(ordem_v, inc_v, cd_t)

    disp = np.array([r["disputada"] for r in ano])
    conjuntos = {"todas": np.arange(len(ano)), "disputadas": np.where(disp)[0],
                 "nao_disputadas": np.where(~disp)[0]}
    med = {c: {m: medidas(idx, y_a, p, res0, cl) for m, (p, cl) in MOD.items()}
           for c, idx in conjuntos.items()}
    # pares (b, a): intervalo de b − a
    PARES = ([("tabela", m) for m in MOD if m != "tabela"] +
             [("tabela_veredito", m) for m in MOD if m not in ("tabela", "tabela_veredito")] +
             [("cascata", "aditivo"), ("aditivo_d", "aditivo")])
    KS = ("erro_media", "erro_mediana", "ate5", "separacao")
    rng = np.random.default_rng(20261203)
    ic = {}
    for c, idx in conjuntos.items():
        difs = defaultdict(list)
        for _ in range(N_REAMOSTRA):
            s = rng.choice(idx, len(idx))
            mm = {m: medidas(s, y_a, p, res0, cl) for m, (p, cl) in MOD.items()}
            for b, a in PARES:
                for k in KS:
                    if mm[a][k] is not None and mm[b][k] is not None:
                        difs[(b, a, k)].append(mm[b][k] - mm[a][k])
        ic[c] = {"%s-%s" % (b, a): {k: [float(np.percentile(difs[(b, a, k)], 5)),
                                        float(np.percentile(difs[(b, a, k)], 95))]
                                    for k in KS if difs[(b, a, k)]}
                 for b, a in PARES}
    classes = {m: dict(Counter(cl)) for m, (_, cl) in MOD.items()}
    print(json.dumps({"medidas": med, "ic_tabela_menos_outro": ic}, ensure_ascii=False, indent=1,
                     default=float)[:6000], flush=True)

    # ── ajuste final em todas as vendas disputadas, para a página ──
    yt = np.array([r["y"] for r in treino])
    Xt = X0(treino)
    dvf, Mf = CA.ajusta0(Xt)
    mf = Ridge(alpha=C.ALFA).fit(Mf, yt)
    res_t = CA.residuo_cruzado(Xt, yt)

    def etapas_de(ordem, incs):
        return [{"etapa": e, "grupo": fns_t[e][0], "amplitude": amp.get(e),
                 "estados": [{"estado": s, "inc": float(inc[i]) * 100, "n": int(n[i])}
                             for i, s in enumerate(en_t[e])]}
                for e, (inc, n) in zip(ordem, incs)]
    inc_t_fin = ajusta_cascata(res_t, {e: cd_t[e]["treino"] for e in ordem_t}, nest_t, ordem_t)
    # o deságio sugerido da página sai da versão que erra menos em 2026 (com o veredito na frente)
    ordem_s = ordem_v if MED_SUG == "tabela_veredito" else ordem_t
    inc_fin = ajusta_cascata(res_t, {e: cd_t[e]["treino"] for e in ordem_s}, nest_t, ordem_s)
    etapas = etapas_de(ordem_s, inc_fin)
    etapas_t = etapas_de(ordem_t, inc_t_fin)
    ordem_t_fin = ordem_t
    ordem_t = ordem_s
    ult = {b: max(r["mes"] for r in treino if r["base"] == b) for b in C.BASES}
    mapa = {e: {s: i for i, s in enumerate(en_t[e])} for e in ordem_t}
    veics = {}
    for b in C.BASES:
        ano_ref = dados[b]["ano"]
        for chave in ("vendas_ano", "estoque"):
            for l in dados[b][chave]:
                s = sinais[b].get(str(l["veiculo_id"]))
                if not (s and s.get("leg") and l.get("fim")):
                    continue
                cod = [mapa[e].get(fns_t[e][1](l, s), mapa[e].get("não consta", 0)) for e in ordem_t]
                tot = sum(float(inc_fin[j][0][c]) for j, c in enumerate(cod)) * 100
                x0 = dict(C.controles(l, b, s, ano_ref))
                x0.pop("sit_ni", None)
                d0 = float(CA.prev0(dvf, mf, [x0], ult)[0]) * 100
                veics["%s|%d" % (b, l["negociacao_id"])] = [C.classe(tot), round(tot, 1), round(d0, 1),
                                                            round(d0 + tot, 1), cod]
    out = {"gerado": dt.datetime.now().strftime("%Y-%m-%d %H:%M"), "k": CA.K,
           "ajuste_comparacao": {"n": len(fit), "ate": CORTE_TREINO},
           "teste": {"n": len(ano), "disputadas": int(disp.sum()),
                     "meses": [min(r["mes"] for r in ano), max(r["mes"] for r in ano)]},
           "ordem": ordem_t_fin, "fora": fora, "ordem_gulosa": ordem_g, "sugerido": MED_SUG,
           "medidas": med, "ic": ic, "classes": classes,
           "curva": curva_t, "curva_veredito": curva_v,
           "etapas": etapas, "etapas_tabela": etapas_t, "treino_final": len(treino), "veiculos": veics,
           "previsto_ano": {"modelos": mods_ordem, "extra": ["classe_aditivo", "classe_tabela_veredito"],
                            "vendas": previsto}}
    json.dump(out, open(os.path.join(DADOS, "cascata-tabela.json"), "w", encoding="utf-8"),
              ensure_ascii=False, default=float)
    print("etapas %d | veículos %d | %.0f s" % (len(ordem_t), len(veics), (dt.datetime.now() - t0).total_seconds()))


if __name__ == "__main__":
    main()
