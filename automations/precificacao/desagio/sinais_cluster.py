"""Os 26 sinais e 26 itens do laudo, cluster a cluster (pedido de 04/12/2026).

    python automations/precificacao/desagio/sinais_cluster.py     (depois de producao.py)

Carros: as vendas da janela de avaliação (últimos 6 meses) com laudo lido, disputadas ou não.
Cluster: o mesmo do relatório (Shapley dos 9 blocos no modelo final + centros de
dados/producao-clusters.json).

Para cada sinal (confirmado / descartado / não consta) e item (presente / ausente / danificado /
não consta): a frequência em cada cluster e o EFEITO no deságio previsto = deságio previsto −
deságio previsto com só aquele defeito consertado (sinal confirmado → não consta; item ausente ou
danificado → presente), em p.p., médio nos carros que têm o defeito. Modelo final de hoje.

Saída: dados/sinais-cluster.json
"""
import json
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import producao as P  # noqa: E402

M = P.M


def main():
    rows, _ = P.carrega()
    pool = sorted([r for r in rows if r["conj"] == "venda" and r["disputada"] and r["sin"] and r["no_corte"]],
                  key=lambda r: r["ref"])
    merc = M.mercado(pool)
    ini = P.mes_menos(P.HOJE.strftime("%Y-%m"), P.JANELA_MESES)
    alvo = [r for r in rows if r["conj"] == "venda" and r["sin"] and r["fipe"] and r["no_corte"] and r["mes"] >= ini]
    final = M.Modelo(P.PARAMS, True, True).fit(pool, merc)
    cent = json.load(open(os.path.join(P.DADOS, "producao-clusters.json"), encoding="utf-8"))
    X = final.X(alvo, merc)
    d_full, _, cb = M.shapley_blocos(final, X)
    cl = np.array(P.classifica(cent, cb * 100))
    letras = [c["cluster"] for c in cent["clusters"]]
    nomes = {c["cluster"]: c["nome"] for c in cent["clusters"]}
    n_cl = {k: int((cl == k).sum()) for k in letras}

    def efeito(col, ruim, conserta):
        """p.p. de deságio que o defeito soma, nos carros que o têm (geral e por cluster)."""
        tem = X[col].isin(ruim).values if X[col].dtype == object else np.isin(X[col].values, ruim)
        if not tem.any():
            return None, {}
        Xc = X[tem].copy()
        Xc[col] = conserta
        ef = (d_full[tem] - (1 - final.razao(Xc))) * 100
        por = {k: float(ef[cl[tem] == k].mean()) for k in letras if (cl[tem] == k).sum() >= 10}
        return float(ef.mean()), por

    def freq(col, valores):
        v = X[col].values
        return {k: float(np.isin(v[cl == k], valores).mean() * 100) for k in letras} | \
               {"todos": float(np.isin(v, valores).mean() * 100)}

    sinais = []
    for i, rot in enumerate(M.SINAIS):
        c = M.col_sinal(i)
        ef, ef_cl = efeito(c, [1.0], 0.0)
        sinais.append({"sinal": rot, "bloco": M.bloco_sinal(rot), "confirmado": freq(c, [1.0]),
                       "descartado": freq(c, [-1.0]), "nao_consta": freq(c, [0.0]),
                       "efeito": ef, "efeito_cluster": ef_cl})
    itens = []
    for j, rot in enumerate(M.ITENS):
        c = M.col_item(j)
        ef_a, efc_a = efeito(c, ["2"], "1")
        ef_d, efc_d = efeito(c, ["3"], "1")
        itens.append({"item": rot, "bloco": M.BLOCO_ITEM.get(rot, "Interior"), "presente": freq(c, ["1"]),
                      "ausente": freq(c, ["2"]), "danificado": freq(c, ["3"]), "nao_consta": freq(c, ["0"]),
                      "efeito_ausente": ef_a, "efeito_ausente_cluster": efc_a,
                      "efeito_danificado": ef_d, "efeito_danificado_cluster": efc_d})
    ver = {"reprovado": freq("veredito", ["reprovado"]), "com_apontamento": freq("veredito", ["aprovado_com_apontamento"])}
    ef_r, efc_r = efeito("veredito", ["reprovado"], "aprovado")
    ef_ap, efc_ap = efeito("veredito", ["aprovado_com_apontamento"], "aprovado")
    lat = X["lat"].values
    out = {"gerado": P.HOJE.strftime("%Y-%m-%d %H:%M"), "janela_de": ini, "n": len(alvo), "n_cluster": n_cl,
           "nomes": nomes, "sinais": sinais, "itens": itens,
           "veredito": {"freq": ver, "efeito_reprovado": ef_r, "efeito_reprovado_cluster": efc_r,
                        "efeito_apontamento": ef_ap, "efeito_apontamento_cluster": efc_ap},
           "lataria": {"com_dano": {k: float((lat[cl == k] > 0).mean() * 100) for k in letras},
                       "pecas_media": {k: float(lat[cl == k].mean()) for k in letras}}}
    P.grava(os.path.join(P.DADOS, "sinais-cluster.json"), out)
    print("ok dados/sinais-cluster.json: %d vendas com laudo desde %s; %s" % (
        len(alvo), ini, ", ".join("%s %d" % (k, n_cl[k]) for k in letras)))


if __name__ == "__main__":
    main()
