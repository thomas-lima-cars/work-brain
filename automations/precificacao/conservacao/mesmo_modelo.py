"""Deságio de cada detrator da cascata comparando só veículos do mesmo modelo (pedido de 03/12).

Para cada detrator, uma regressão própria:
    deságio = efeito fixo do modelo (base|marca modelo) + peso da idade (um degrau por ano)
              + um efeito para cada estado do detrator (referência: "não consta")
Os efeitos fixos de modelo fazem a comparação ficar dentro do mesmo modelo: um modelo
sem vendas nos dois estados não pesa no efeito. Idade tem peso próprio, separado.
Nada de km, mês, vistoriadora ou veredito: é a comparação crua dentro do modelo.
Erro-padrão agrupado por modelo; intervalo de 90% = efeito ± 1,645 · ep.

Entrada: as mesmas do cascata.py. Saída: dados/mesmo-modelo.json e a tabela na tela.
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cascata as CA  # noqa: E402
import clusters as C  # noqa: E402

MIN_N = 20  # vendas no estado para mostrar o efeito


def demean(M, grupos, it=100, tol=1e-10):
    """Tira os dois efeitos fixos (projeções alternadas) das colunas de M."""
    M = M.astype(float).copy()
    for _ in range(it):
        delta = 0.0
        for g, ng in grupos:
            medias = np.zeros((ng, M.shape[1]))
            np.add.at(medias, g, M)
            medias /= np.bincount(g, minlength=ng)[:, None]
            M -= medias[g]
            delta = max(delta, np.abs(medias).max())
        if delta < tol:
            break
    return M


def main():
    dados, sinais = C.carrega()
    rows = C.treino_linhas(dados, sinais)
    for r in rows:
        r["sin"] = sinais[r["base"]][str(r["l"]["veiculo_id"])]
    y = np.array([r["y"] for r in rows]) * 100
    mod_k = ["%s|%s %s" % (r["base"], r["l"]["marca"], r["l"]["modelo"]) for r in rows]
    ida_k = ["sem" if r["idade"] is None else str(min(r["idade"], 16)) for r in rows]
    mods = {k: i for i, k in enumerate(sorted(set(mod_k)))}
    idas = {k: i for i, k in enumerate(sorted(set(ida_k)))}
    gm = np.array([mods[k] for k in mod_k])
    gi = np.array([idas[k] for k in ida_k])
    grupos = [(gm, len(mods)), (gi, len(idas))]
    yd = demean(y[:, None], grupos)[:, 0]

    ca = json.load(open(os.path.join(C.DADOS, "cascata.json"), encoding="utf-8"))
    ordem = [e["etapa"] for e in ca["etapas"]]
    cand_ca = {p["etapa"] for p in ca["passos"]}
    sp = json.load(open(os.path.join(C.DADOS, "cascata-sem-parada.json"), encoding="utf-8"))
    passo_sp = {p["etapa"]: p["passo"] for p in sp["passos"]}

    out = []
    for nome, grupo, f in CA.etapas_candidatas():
        est = np.array([f(r["l"], r["sin"]) for r in rows])
        nomes = [s for s in sorted(set(est)) if s != "não consta"]
        conf = int(sum((est != "não consta") & (est != "descartado")))
        if not nomes or conf == 0:
            continue
        D = np.column_stack([(est == s).astype(float) for s in nomes])
        Dd = demean(D, grupos)
        XtX = Dd.T @ Dd
        ok = np.diag(XtX) > 1e-9
        b = np.full(len(nomes), np.nan)
        ep = np.full(len(nomes), np.nan)
        if ok.any():
            Dk = Dd[:, ok]
            inv = np.linalg.pinv(Dk.T @ Dk)
            bk = inv @ (Dk.T @ yd)
            e = yd - Dk @ bk
            meat = np.zeros((Dk.shape[1], Dk.shape[1]))
            sc = np.zeros((len(mods), Dk.shape[1]))
            np.add.at(sc, gm, Dk * e[:, None])
            meat = sc.T @ sc
            V = inv @ meat @ inv
            b[ok], ep[ok] = bk, np.sqrt(np.diag(V))
        nc = est == "não consta"
        ref = float(y[nc].mean()) if nc.any() else None
        estados = []
        for j, s in enumerate(nomes):
            m = est == s
            # vendas do estado em modelos que também têm venda em "não consta" (as que comparam)
            mods_nc = set(gm[nc])
            n_cmp = int(sum(1 for g in gm[m] if g in mods_nc))
            estados.append({"estado": s, "n": int(m.sum()), "n_comparavel": n_cmp,
                            "desagio_medio": round(float(y[m].mean()), 2),
                            "bruto": None if ref is None else round(float(y[m].mean()) - ref, 2),
                            "mesmo_modelo": None if np.isnan(b[j]) else round(float(b[j]), 2),
                            "ep": None if np.isnan(ep[j]) else round(float(ep[j]), 2)})
        # defeito presente − descartado, SEM as vendas em "não consta" (pedido de 03/12):
        # a amostra é só quem o laudo olhou; referência = descartado; mesmo modelo + idade
        vs_desc = []
        if "descartado" in nomes:
            sel = np.where(est != "não consta")[0]
            es = est[sel]
            if nome.startswith("Item: "):  # ausente e danificado somam (Thomas, 03/12)
                es = np.where(np.isin(es, ["ausente", "danificado"]), "defeito presente", es)
            _, gms = np.unique(gm[sel], return_inverse=True)
            _, gis = np.unique(gi[sel], return_inverse=True)
            grs = [(gms, gms.max() + 1), (gis, gis.max() + 1)]
            ysd = demean(y[sel][:, None], grs)[:, 0]
            probs = [s for s in sorted(set(es)) if s != "descartado"]
            Ds = demean(np.column_stack([(es == s).astype(float) for s in probs]), grs)
            oks = np.diag(Ds.T @ Ds) > 1e-9
            if oks.any():
                Dk = Ds[:, oks]
                inv = np.linalg.pinv(Dk.T @ Dk)
                bk = inv @ (Dk.T @ ysd)
                e = ysd - Dk @ bk
                sc = np.zeros((gms.max() + 1, Dk.shape[1]))
                np.add.at(sc, gms, Dk * e[:, None])
                epk = np.sqrt(np.diag(inv @ (sc.T @ sc) @ inv))
                mods_d = set(gms[es == "descartado"])
                for j, s in enumerate(p for p, o in zip(probs, oks) if o):
                    mods_s = set(gms[es == s])
                    vs_desc.append({"estado": s, "n": int((es == s).sum()),
                                    "efeito": round(float(bk[j]), 2), "ep": round(float(epk[j]), 2),
                                    "n_comparavel": int(sum(1 for g in gms[es == s] if g in mods_d)),
                                    "n_descartado": int(sum(1 for g in gms[es == "descartado"] if g in mods_s))})
        if nome in ordem:
            sit = "entra (etapa %d)" % (ordem.index(nome) + 1)
        elif nome in cand_ca or nome in passo_sp:
            sit = "candidato, não entra" + (" (passo %d sem parada)" % passo_sp[nome] if nome in passo_sp else "")
        else:
            sit = "não candidato (menos de %d confirmados)" % CA.MIN_N
        out.append({"detrator": nome, "grupo": grupo, "cascata": sit, "confirmados": conf,
                    "nao_consta_n": int(nc.sum()),
                    "nao_consta_desagio": None if ref is None else round(ref, 2), "estados": estados,
                    "defeito_vs_descartado": vs_desc})

    def chave(o):
        c = o["cascata"]
        return (0 if c.startswith("entra") else 1 if c.startswith("candidato") else 2,
                ordem.index(o["detrator"]) if o["detrator"] in ordem else 0, -o["confirmados"])
    out.sort(key=chave)
    json.dump({"gerado": __import__("datetime").datetime.now().strftime("%Y-%m-%d %H:%M"),
               "treino": len(rows), "modelos": len(mods), "detratores": out},
              open(os.path.join(C.DADOS, "mesmo-modelo.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print("treino %d vendas, %d modelos" % (len(rows), len(mods)))
    for o in out:
        print("\n%s | %s | conf %d | não consta %d (%.1f%%)" % (
            o["detrator"], o["cascata"], o["confirmados"], o["nao_consta_n"], o["nao_consta_desagio"] or 0))
        for s in o["estados"]:
            if s["mesmo_modelo"] is None:
                continue
            lo, hi = s["mesmo_modelo"] - 1.645 * s["ep"], s["mesmo_modelo"] + 1.645 * s["ep"]
            print("   %-28s n %5d (cmp %5d)  médio %5.1f  bruto %+5.1f  mesmo modelo %+5.1f  [%+.1f a %+.1f]%s" % (
                s["estado"], s["n"], s["n_comparavel"], s["desagio_medio"], s["bruto"], s["mesmo_modelo"],
                lo, hi, "" if s["n"] >= MIN_N else "  (n pequeno)"))


if __name__ == "__main__":
    main()
