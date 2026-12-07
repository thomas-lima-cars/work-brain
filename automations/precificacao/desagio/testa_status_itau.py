"""O "Status Itaú" do laudo ajuda o modelo de deságio? (pedido de 04/12/2026)

    python automations/precificacao/desagio/testa_status_itau.py      (depois de dados.py)

O laudo da Plenaver para o Itaú traz o campo "Status Itaú" (Ótimo, Bom, Regular 1, Regular 2,
Ruim, Sucata), o eixo de conservação do cluster G1–G17 do Itaú (dominios.md, "Cluster do Itaú").
O modelo de produção não lê esse campo: lê veredito, sinais, itens e lataria.

Teste: a mesma cobrança da produção (producao.py): para cada mês da janela, treino com as vendas
disputadas com laudo antes do dia 1º, previsão das vendas do mês. Três modelos, mesmos parâmetros:
  base     o de produção (com laudo)
  status   + status_itau (ordinal 0–5; vazio fora do laudo da Plenaver)
  idade    + status_itau × faixa de idade do Itaú (até 6, 7 a 11, 12+), a célula da matriz G
Erro = (FIPE × razão prevista − venda) ÷ venda; ±10% é |erro| ≤ 10%.

Saída: dados/teste-status-itau.json e o resumo na tela.
"""
import json
import os
import re
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import producao as P  # noqa: E402

M = P.M
ORD = {"Ótimo": 0, "Bom": 1, "Regular 1": 2, "Regular 2": 3, "Ruim": 4, "Sucata": 5}
RE_ST = re.compile(r"Status Ita[uú]\s+Chassi Remarcado\?.*\n(.*)")
RE_V = re.compile(r"\b(Ótimo|Bom|Regular 1|Regular 2|Ruim|Sucata)\b")


def status(base, vid):
    p = os.path.join(M.CONS, "textos", base, "%s.txt" % vid)
    if not os.path.exists(p):
        return None
    m = RE_ST.search(open(p, encoding="utf-8", errors="replace").read())
    v = RE_V.search(m.group(1)) if m else None
    return ORD[v.group(1)] if v else None


ORIG = M.variaveis
MODO = {"v": "base"}


def variaveis(rows, merc, ref_override=None, com_extras=True, com_laudo=True):
    df = ORIG(rows, merc, ref_override, com_extras, com_laudo)
    if com_laudo and MODO["v"] != "base":
        st = np.array([np.nan if r.get("st_itau") is None else r["st_itau"] for r in rows], dtype=float)
        df["status_itau"] = st
        if MODO["v"] == "idade":
            fx = np.digitize(df["idade"].values, [6.999, 11.999])          # 0: até 6, 1: 7–11, 2: 12+
            df["celula_itau"] = np.where(np.isnan(st), np.nan, st * 3 + fx)
    return df


M.variaveis = variaveis


def main():
    rows, _ = P.carrega()
    n_st = 0
    for r in rows:
        r["st_itau"] = status(r["base"], r["vid"]) if r["sin"] else None
        n_st += r["st_itau"] is not None
    pool = sorted([r for r in rows if r["conj"] == "venda" and r["disputada"] and r["sin"] and r["no_corte"]],
                  key=lambda r: r["ref"])
    merc = M.mercado(pool)
    atual = P.HOJE.strftime("%Y-%m")
    meses = [P.mes_menos(atual, i) for i in range(P.JANELA_MESES, -1, -1)]
    prev = {}
    for mes in meses:
        ref = M.data(mes + "-01")
        tr = [r for r in pool if r["ref"] < ref]
        te = [r for r in rows if r["conj"] == "venda" and r["mes"] == mes and r["fipe"] and r["no_corte"] and r["sin"]]
        for v in ("base", "status", "idade"):
            MODO["v"] = v
            m = M.Modelo(P.PARAMS, True, True).fit(tr, merc)
            for r, p in zip(te, m.razao(m.X(te, merc, ref))):
                prev.setdefault(r["chave"], {})[v] = float(p)
        print("%s: treino %d (%d com Status), vendas %d" % (mes, len(tr), sum(r["st_itau"] is not None for r in tr), len(te)),
              flush=True)
    MODO["v"] = "base"

    te = [r for r in rows if r["chave"] in prev]

    def mede(sel):
        out = {"n": len(sel)}
        for v in ("base", "status", "idade"):
            e = np.array([(r["fipe"] * prev[r["chave"]][v] - r["preco"]) / r["preco"] * 100 for r in sel])
            out[v] = {"dentro10": float((np.abs(e) <= 10).mean() * 100) if len(e) else None,
                      "mediano": float(np.median(np.abs(e))) if len(e) else None,
                      "vies": float(np.median(e)) if len(e) else None}
        return out

    itau = lambda r: (r["ex"] or {}).get("vendedor") == 594 and r["base"] == "cars2you"
    grupos = {
        "disputadas com laudo": [r for r in te if r["disputada"]],
        "todas com laudo": te,
        "Itaú disputadas": [r for r in te if r["disputada"] and itau(r)],
        "Itaú todas": [r for r in te if itau(r)],
        "Itaú com Status, disputadas": [r for r in te if r["disputada"] and itau(r) and r["st_itau"] is not None],
        "fora do Itaú, disputadas": [r for r in te if r["disputada"] and not itau(r)],
    }
    res = {"gerado": P.HOJE.strftime("%Y-%m-%d %H:%M"), "meses": meses, "laudos_com_status": n_st,
           "grupos": {k: mede(v) for k, v in grupos.items()}}
    por_st = {}
    for k, o in ORD.items():
        s = [r for r in grupos["Itaú todas"] if r["st_itau"] == o]
        if len(s) >= 20:
            por_st[k] = mede(s)
    res["itau_por_status"] = por_st
    P.grava(os.path.join(P.DADOS, "teste-status-itau.json"), res)
    print("\nlaudos com Status Itaú lido: %d" % n_st)
    print("%-30s %6s | %-22s | %-22s | %-22s" % ("grupo", "n", "base ±10 / med / viés", "+status", "+status×idade"))
    for k, g in list(res["grupos"].items()) + [("  Itaú " + k, g) for k, g in por_st.items()]:
        f = lambda d: "%5.1f%% %5.2f %+5.1f" % (d["dentro10"], d["mediano"], d["vies"]) if d["dentro10"] is not None else "-"
        print("%-30s %6d | %-22s | %-22s | %-22s" % (k, g["n"], f(g["base"]), f(g["status"]), f(g["idade"])))


if __name__ == "__main__":
    main()
