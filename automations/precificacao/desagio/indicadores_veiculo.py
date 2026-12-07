"""Quanto rendem os indicadores do veículo (pedido de 03/12/2026).

    python automations/precificacao/desagio/indicadores_veiculo.py      (depois do modelo.py)

O Thomas pediu: "inclua os indicadores do veículo no treinamento (ex. idade, quilometragem,
quilometragem/idade, UF do pátio), depois compare a assertividade". Eles já estavam no modelo;
aqui o efeito de cada um é medido nas mesmas vendas de 2026, com o mesmo re-treino mensal e os
parâmetros escolhidos pelo modelo.py:

  escada   parte do modelo SEM nenhum indicador do veículo e põe um de cada vez:
           + idade, + km, + km por ano, + UF do pátio, + os demais (ano de fabricação, portas,
           cor, câmbio, combustível, carroceria) = o modelo completo
  um fora  o modelo completo sem cada um dos quatro, para ver o que cada um rende sozinho
           quando os outros já estão

Cobrança nas vendas de 2026 com laudo lido (disputadas = o recorte principal). Diferenças com
intervalo de 90% por reamostragem pareada (as mesmas vendas nos dois lados).
Saída: dados/indicadores-veiculo.json e o log na tela.
"""
import json
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import modelo as MO  # noqa: E402

IDADE = ["idade"]
KM = ["km"]
KM_ANO = ["km_ano"]
UF = ["uf"]
DEMAIS = ["ano_gap", "portas", "cor", "cambio", "combustivel", "carroceria"]
TODOS = IDADE + KM + KM_ANO + UF + DEMAIS

ESCADA = [("sem indicadores do veículo", TODOS),
          ("+ idade", KM + KM_ANO + UF + DEMAIS),
          ("+ quilometragem", KM_ANO + UF + DEMAIS),
          ("+ km por ano de uso", UF + DEMAIS),
          ("+ UF do pátio", DEMAIS),
          ("+ ano de fabricação, portas, cor, câmbio, combustível, carroceria (completo)", [])]
UM_FORA = [("completo sem idade", IDADE), ("completo sem quilometragem", KM),
           ("completo sem km por ano de uso", KM_ANO), ("completo sem UF do pátio", UF),
           ("completo sem idade, km e km por ano", IDADE + KM + KM_ANO)]
N_REAMOSTRA = 500


def main():
    M = json.load(open(os.path.join(MO.DADOS, "modelo.json"), encoding="utf-8"))
    cfg = M["cfg"]
    rows, ex_ok = MO.carrega()
    assert ex_ok, "rode extrai.py: a UF do pátio e os demais vêm do banco"
    pool = [r for r in rows if r["conj"] != "estoque" and r["disputada"] and r["sin"] and r["no_corte"]]
    pool.sort(key=lambda r: r["ref"])
    merc = MO.mercado(pool)
    ano = [r for r in rows if r["conj"] != "estoque" and r["ano2026"] and r["mes"].startswith(str(MO.ANO))
           and r["fipe"] and r["no_corte"] and r["sin"]]
    meses = sorted({r["mes"] for r in ano})
    real = np.array([r["preco"] for r in ano])
    fipe = np.array([r["fipe"] for r in ano])
    disp = np.array([r["disputada"] for r in ano])
    idx = {r["chave"]: i for i, r in enumerate(ano)}
    print("parâmetros: %s" % cfg, flush=True)
    print("vendas de 2026 com laudo lido: %d (%d disputadas)" % (len(ano), disp.sum()), flush=True)

    def roda(fora):
        p = np.zeros(len(ano))
        for mes in meses:
            ref = MO.data(mes + "-01")
            tr = [r for r in pool if r["ref"] < ref]
            te = [r for r in ano if r["mes"] == mes]
            m = MO.Modelo(cfg, True, True, fora).fit(tr, merc)
            for r, v in zip(te, m.razao(m.X(te, merc, ref))):
                p[idx[r["chave"]]] = v
        return p * fipe

    res, prev = [], {}
    for grupo, lista in (("escada", ESCADA), ("um_fora", UM_FORA)):
        for nome, fora in lista:
            if nome in prev:
                continue
            prev[nome] = roda(fora)
            md = MO.medidas(prev[nome][disp], real[disp])
            mt = MO.medidas(prev[nome], real)
            res.append({"grupo": grupo, "variante": nome, "fora": fora, "disputadas": md, "todas": mt})
            print("  %-80s disputadas ±10%% %.1f  mediano %.2f  viés %+.1f  | todas ±10%% %.1f" % (
                nome, md["dentro10"], md["erro_mediano"], md["vies"], mt["dentro10"]), flush=True)

    # intervalos de 90% das diferenças contra o completo e, na escada, contra o degrau anterior
    completo = ESCADA[-1][0]
    rng = np.random.default_rng(MO.SEMENTE)
    sel = np.where(disp)[0]
    amostras = [rng.choice(sel, len(sel)) for _ in range(N_REAMOSTRA)]

    def dentro(p, s):
        return np.mean(np.abs(p[s] / real[s] - 1) <= 0.10) * 100

    def mediano(p, s):
        return np.median(np.abs(p[s] / real[s] - 1)) * 100

    pares = [(ESCADA[i][0], ESCADA[i - 1][0]) for i in range(1, len(ESCADA))]
    pares += [(completo, ESCADA[0][0])] + [(completo, n) for n, _ in UM_FORA]
    ic = []
    for b, a in pares:
        d10 = [dentro(prev[b], s) - dentro(prev[a], s) for s in amostras]
        dme = [mediano(prev[b], s) - mediano(prev[a], s) for s in amostras]
        ic.append({"b": b, "a": a, "dentro10": [float(np.percentile(d10, 5)), float(np.percentile(d10, 95))],
                   "dentro10_ponto": dentro(prev[b], sel) - dentro(prev[a], sel),
                   "erro_mediano": [float(np.percentile(dme, 5)), float(np.percentile(dme, 95))],
                   "erro_mediano_ponto": mediano(prev[b], sel) - mediano(prev[a], sel)})
        print("  %s − %s: ±10%% %+.1f (%+.1f a %+.1f) · mediano %+.2f (%+.2f a %+.2f)" % (
            b[:40], a[:40], ic[-1]["dentro10_ponto"], *ic[-1]["dentro10"], ic[-1]["erro_mediano_ponto"], *ic[-1]["erro_mediano"]), flush=True)

    # quanto rende por idade: o completo contra o sem indicadores, por faixa de idade
    por_idade = []
    sem = prev[ESCADA[0][0]]
    for rot, f in (("até 3 anos", lambda i: i <= 3), ("4 a 7 anos", lambda i: 3 < i <= 7),
                   ("8 a 12 anos", lambda i: 7 < i <= 12), ("13 anos ou mais", lambda i: i > 12)):
        s = np.array([bool(r["ano_modelo"]) and f(r["ref"].year - r["ano_modelo"]) for r in ano]) & disp
        if s.sum() < 30:
            continue
        por_idade.append({"faixa": rot, "n": int(s.sum()), "completo": dentro(prev[completo], s),
                          "sem_indicadores": dentro(sem, s)})
        print("  idade %-16s %5d vendas: completo ±10%% %.1f · sem indicadores %.1f" % (
            rot, s.sum(), por_idade[-1]["completo"], por_idade[-1]["sem_indicadores"]), flush=True)

    json.dump({"cfg": cfg, "n": len(ano), "n_disputadas": int(disp.sum()), "variantes": res, "ic90": ic,
               "por_idade": por_idade},
              open(os.path.join(MO.DADOS, "indicadores-veiculo.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("ok dados/indicadores-veiculo.json", flush=True)


if __name__ == "__main__":
    main()
