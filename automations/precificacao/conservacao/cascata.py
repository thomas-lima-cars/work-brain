"""Cascata de detratores do laudo, e a comparacao com o indice aditivo (clusters.py).

    python automations/precificacao/conservacao/cascata.py

Entrada: a mesma de clusters.py (clusters-base-<base>.json, sinais-<base>.json com os
descartados de estados_laudo.py) e dados/clusters.json (classes do modelo atual).
Saida: dados/cascata.json, que monta-clusters.js junta na pagina.

Metodo (pedido de 03/12):
 1. Nivel 0 = desagio base do veiculo, sem nada do laudo: ridge sobre idade, km, modelo,
    base x mes, vistoriadora, leitura (pdf/ocr) e origem da FIPE. No treino o residuo e
    cruzado (5 partes): cada venda e prevista por um ajuste que nao a viu.
 2. Cada ETAPA e um detrator com estados (CONFIRMADO / DESCARTADO / NAO CONSTA; o veredito
    e a lataria tem mais). O incremento de cada estado e a media do que SOBROU depois do
    nivel anterior, encolhida para zero: soma / (n + 30). Nivel k = nivel k-1 + incremento.
    Detrator redundante com um ja usado ganha incremento perto de zero.
 3. Ordem: a MESMA para todos. Gulosa sobre 4 janelas de validacao de 3 meses antes do
    teste (cada uma com o treino de todos os meses anteriores a ela): a cada passo entra o
    detrator de maior ganho medio no erro medio absoluto entre os que baixam o erro em pelo
    menos 3 das 4 janelas; para quando nenhum passa ou o ganho medio fica abaixo de
    0,01 p.p. (o desenho de 03/12 era uma janela so e 0,05 p.p.: so o veredito passava, e
    do 3o passo em diante o ganho estava no ruido de 2.108 vendas).
 4. Classe = soma dos incrementos (ultimo nivel - nivel 0), mesmos cortes A-E.
 5. Comparacao nos 3 ultimos meses (que nao participam de escolha nenhuma): erro do
    desagio previsto, ordem das classes, separacao E - A, calibracao na faixa p25-p75,
    mudancas de classe. Intervalo de 90% por reamostragem (500x) da diferenca.
    Mes que o ajuste nao viu nao tem patamar: o patamar de cada base x mes e a mediana do
    residuo do proprio mes, calculada para cada modelo (so desloca, igual nos dois).
VMV, valor da venda, lances e lojas nunca entram como variavel.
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
sys.path.insert(0, AQUI)
import clusters as C  # noqa: E402
import estados_laudo  # noqa: E402
import laudo_itens  # noqa: E402

DADOS = C.DADOS
K = 30            # encolhimento: soma / (n + K)
SAIDA = "cascata.json"
CONJUNTO = "--nivel0-separado" not in sys.argv
GANHO_MIN = 0.01  # p.p. de erro medio absoluto, na media das janelas
JANELAS = 4       # janelas de 3 meses de validacao antes do teste
JANELAS_MIN = 3   # o detrator precisa baixar o erro em pelo menos 3 das 4
MIN_N = 50        # vendas com o detrator presente no treino para ser candidato
N_REAMOSTRA = 500

SIT = {"reprovado": "reprovado", "aprovado_com_apontamento": "aprovado com apontamento",
       "aprovado": "aprovado"}
LAT = {"b": "1 a 2 peças com dano", "c": "3 a 5 peças com dano", "d": "6 a 9 peças com dano",
       "e": "10 ou mais peças com dano"}
GRUPO_ITEM = ("Motor (funcionamento)", "Câmbio (funcionamento)", "Ar-condicionado",
              "Vidros elétricos", "Bateria")


# ── etapas candidatas: nome -> funcao (linha, sinais) -> estado ──────────────────
def etapas_candidatas():
    out = [("Veredito do laudo", "Veredito do laudo",
            lambda l, s: SIT.get(l.get("situacao"), "não consta")),
           ("Lataria", "Conservação",
            lambda l, s: (LAT[C.laudo_sinais.faixa_lataria(s["lat"])[0]] if s["lat"]
                          else "descartado" if (s.get("lok") or 0) >= 3 else "não consta"))]
    for rot in estados_laudo.PECA:
        out.append((rot, C.GRUPO.get(rot, "Conservação"),
                    lambda l, s, r=rot: ("confirmado" if r in s["s"] else
                                         "descartado" if r in s.get("d", ()) else "não consta")))
    for nome, *_ in laudo_itens.ITENS:
        out.append(("Item: " + nome,
                    "Funcionamento" if nome in GRUPO_ITEM else "Itens e acessórios",
                    lambda l, s, n=nome: {"danificado": "danificado", "ausente": "ausente",
                                          "presente": "descartado"}.get(s["i"].get(n), "não consta")))
    return out


def cons_d(r):
    """Sinais do aditivo + o estado DESCARTADO (pedido de 03/12: o laudo que afirma que a
    peca esta boa entra como variavel, com efeito que pode ser negativo)."""
    x = dict(r["cons"])
    s = r["sin"]
    for d in s.get("d", ()):
        x["d:" + d] = 1
    if not s["lat"] and (s.get("lok") or 0) >= 3:
        x["d:Lataria"] = 1
    for it, e in s["i"].items():
        if e == "presente":
            x["d:Item: " + it] = 1
    return x


def efeitos_d(coef, boots, rows):
    """Como C.efeitos, mas o sinal de descartado entra com efeito NEGATIVO estavel (abaixo de
    zero em 95% das reamostragens); os de problema seguem a regra de sempre (acima de zero)."""
    ef = C.efeitos(coef, boots, rows)
    for k, v in ef.items():
        bs = np.array(boots.get(k, [coef[k]]))
        neg = bool(k.startswith("d:") and (bs < 0).mean() >= 0.95 and v["efeito"] < 0 and v["n"] >= 20)
        v["entra"] = (v["entra"] and not k.startswith("d:")) or neg
    return ef


def ctrl0(r):
    x = dict(r["ctrl"])
    x.pop("sit_ni", None)   # o veredito e uma etapa
    return x


def sem_laudo(X):
    return [{k: v for k, v in x.items() if not k.startswith("L:")} for x in X]


def ajusta0(X):
    """Ajuste do nivel 0. Com CONJUNTO, os controles sao ajustados junto com os sinais do
    laudo (chaves "L:"), e a previsao (prev0) zera o laudo: idade e km nao levam junto o
    efeito do estado do carro."""
    if not CONJUNTO:
        X = sem_laudo(X)
    dv = DictVectorizer()
    return dv, dv.fit_transform(X)


def prev0(dv, m, X, ultimo_mes=None):
    """Previsao do nivel 0. ultimo_mes={base: 'AAAA-MM'}: mes que o ajuste nao viu usa o
    patamar do ultimo mes da base (so para veiculo novo; a avaliacao usa o patamar medido)."""
    if ultimo_mes:
        X2 = []
        for x in X:
            x = dict(x)
            k = next(k for k in x if k.startswith("base_mes="))
            if k not in dv.vocabulary_:
                b = k.split("=")[1].split("|")[0]
                x.pop(k)
                x["base_mes=%s|%s" % (b, ultimo_mes[b])] = 1
            X2.append(x)
        X = X2
    return m.predict(dv.transform(sem_laudo(X)))


def residuo_cruzado(X, y, partes=5, seed=20261203):
    """Residuo do nivel 0 no treino sem que a venda participe do proprio ajuste."""
    rng = np.random.default_rng(seed)
    f = rng.integers(0, partes, len(y))
    pred = np.zeros(len(y))
    for p in range(partes):
        dv, M = ajusta0([x for x, q in zip(X, f) if q != p])
        m = Ridge(alpha=C.ALFA).fit(M, y[f != p])
        pred[f == p] = m.predict(dv.transform(sem_laudo([x for x, q in zip(X, f) if q == p])))
    return y - pred


def incrementos(res, cod, nest):
    s = np.bincount(cod, weights=res, minlength=nest)
    n = np.bincount(cod, minlength=nest)
    return s / (n + K), n


def patamar(res, grp):
    """Mediana do residuo por base x mes (o nivel do mes que o ajuste nao viu)."""
    out = np.zeros(len(res))
    for g in np.unique(grp):
        sel = grp == g
        out[sel] = np.median(res[sel])
    return out


def mae(res, grp):
    return float(np.mean(np.abs(res - patamar(res, grp)))) * 100


def classe_arr(v):
    return np.array([C.classe(x) for x in v])


def cascata_ajusta(res, cods, nests, ordem):
    """Incrementos na ordem dada, cada um sobre o residuo do nivel anterior."""
    res = res.copy()
    incs = []
    for e in ordem:
        inc, n = incrementos(res, cods[e], nests[e])
        res -= inc[cods[e]]
        incs.append((inc, n))
    return incs


def cascata_aplica(cods, ordem, incs, idx=None):
    tot = 0
    for e, (inc, _) in zip(ordem, incs):
        c = cods[e] if idx is None else cods[e][idx]
        tot = tot + inc[c]
    return tot


def escolhe_ordem(y, X, grp, cods, nests, janelas, cand):
    """Gulosa sobre JANELAS de validacao (cada uma com o treino de todos os meses antes
    dela). Entra o detrator de maior ganho medio entre os que baixam o erro em pelo menos
    JANELAS_MIN janelas; para quando nenhum passa ou o ganho medio fica abaixo de GANHO_MIN.
    Com uma janela so (o desenho de 03/12), o ganho depois do veredito ficava no ruido."""
    js = []
    for tr, va in janelas:
        dv, M = ajusta0([X[i] for i in tr])
        m = Ridge(alpha=C.ALFA).fit(M, y[tr])
        js.append({"tr": tr, "va": va, "g": grp[va],
                   "rt": residuo_cruzado([X[i] for i in tr], y[tr]),
                   "rv": y[va] - prev0(dv, m, [X[i] for i in va])})
    for j in js:
        j["err"] = mae(j["rv"], j["g"])
    passos = [{"passo": 0, "etapa": "Nível 0 (sem laudo)",
               "erro": float(np.mean([j["err"] for j in js])), "ganho": None}]
    ordem, restantes = [], list(cand)
    while restantes:
        tabela = []
        for e in restantes:
            gs, incs = [], []
            for j in js:
                inc, _ = incrementos(j["rt"], cods[e][j["tr"]], nests[e])
                gs.append(j["err"] - mae(j["rv"] - inc[cods[e][j["va"]]], j["g"]))
                incs.append(inc)
            tabela.append((float(np.mean(gs)), sum(g > 0 for g in gs), e, incs, gs))
        ok = [t for t in tabela if t[1] >= JANELAS_MIN]
        if not ok or max(ok)[0] < GANHO_MIN:
            m_ = max(tabela)
            passos.append({"passo": None, "etapa": m_[2], "ganho": m_[0], "janelas": m_[1],
                           "parou": True})
            break
        ganho, nj, e, incs, gs = max(ok, key=lambda t: t[0])
        for j, inc in zip(js, incs):
            j["rt"] = j["rt"] - inc[cods[e][j["tr"]]]
            j["rv"] = j["rv"] - inc[cods[e][j["va"]]]
            j["err"] = mae(j["rv"], j["g"])
        ordem.append(e)
        restantes.remove(e)
        passos.append({"passo": len(ordem), "etapa": e, "ganho": ganho, "janelas": int(nj),
                       "ganhos": gs, "erro": float(np.mean([j["err"] for j in js]))})
        print("  passo %2d  %-55s ganho %.3f  (%d de %d janelas)" % (
            len(ordem), e, ganho, nj, len(js)), flush=True)
    return ordem, passos


def faixa_classe(y, cls, base, fi, fk, idx_ref):
    """p25-p75 do desagio por base x classe x idade x km (n>=30, senao mais grosso)."""
    cel = defaultdict(list)
    for i in idx_ref:
        for k in ((base[i], cls[i], fi[i], fk[i]), (base[i], cls[i], fi[i]), (base[i], cls[i]),
                  (base[i],)):
            cel[k].append(y[i])
    tab = {k: (np.percentile(v, 25), np.percentile(v, 75)) for k, v in cel.items() if len(v) >= 30}

    def acha(i):
        for k in ((base[i], cls[i], fi[i], fk[i]), (base[i], cls[i], fi[i]), (base[i], cls[i]),
                  (base[i],)):
            if k in tab:
                return tab[k]
    return acha


def medidas(sel, y, pred, res0, cls, dentro):
    """Medidas de um modelo num conjunto de indices (para a reamostragem)."""
    erro = np.abs(y[sel] - pred[sel]) * 100
    sob = {}
    for c in "ABCDE":
        v = res0[sel][cls[sel] == c]
        sob[c] = float(np.median(v)) * 100 if len(v) >= 5 else None
    a = sob["A"] or 0
    sob = {c: (v - a if v is not None else None) for c, v in sob.items()}
    seq = [sob[c] for c in "ABCDE" if sob[c] is not None]
    return {"erro_mediana": float(np.median(erro)), "erro_media": float(np.mean(erro)),
            "sobra": sob, "inversoes": sum(1 for a_, b_ in zip(seq, seq[1:]) if b_ < a_),
            "separacao": (sob["E"] if sob["E"] is not None else seq[-1]),
            "calibracao": float(np.mean(dentro[sel])) * 100}


def main():
    t0 = dt.datetime.now()
    dados, sinais = C.carrega()
    rows = C.treino_linhas(dados, sinais)
    for r in rows:
        r["sin"] = sinais[r["base"]][str(r["l"]["veiculo_id"])]
    cand_all = etapas_candidatas()
    nomes = [n for n, _, _ in cand_all]
    grupo_etapa = {n: g for n, g, _ in cand_all}
    # estados de cada etapa em todas as linhas
    est_nomes, cods, nests = {}, {}, {}
    for n, _, f in cand_all:
        v = [f(r["l"], r["sin"]) for r in rows]
        nomes_e = sorted(set(v), key=lambda s: (s == "não consta", s == "descartado", s))
        mapa = {s: i for i, s in enumerate(nomes_e)}
        est_nomes[n], cods[n], nests[n] = nomes_e, np.array([mapa[s] for s in v]), len(nomes_e)
    pres = {n: int(sum(1 for s in cods[n] if est_nomes[n][s] not in ("não consta", "descartado")))
            for n in nomes}
    cand = [n for n in nomes if pres[n] >= MIN_N]
    print("treino: %d vendas; %d detratores candidatos (de %d)" % (len(rows), len(cand), len(nomes)))

    y = np.array([r["y"] for r in rows])
    X = [dict(ctrl0(r), **{"L:" + k: v for k, v in r["cons"].items()}) for r in rows]
    grp = np.array(["%s|%s" % (r["base"], r["mes"]) for r in rows])
    meses = sorted({r["mes"] for r in rows})
    mes = np.array([r["mes"] for r in rows])
    te = np.where(np.isin(mes, meses[-3:]))[0]
    fit = np.where(np.isin(mes, meses[:-3]))[0]
    janelas, jan_meses = [], []
    for w in range(JANELAS, 0, -1):
        fim = len(meses) - 3 - 3 * (w - 1)
        vm = meses[fim - 3:fim]
        janelas.append((np.where(np.isin(mes, meses[:fim - 3]))[0], np.where(np.isin(mes, vm))[0]))
        jan_meses.append(vm)
    print("ordem: janelas de validacao %s; teste %s (%d)" % (
        [j[0] + " a " + j[-1] for j in jan_meses], meses[-3:], len(te)), flush=True)

    ordem, passos = escolhe_ordem(y, X, grp, cods, nests, janelas, cand)
    if not ordem:
        ordem = [passos[-1]["etapa"]]

    # ── comparacao no teste: os dois modelos ajustados ate 3 meses antes do fim ──
    dv0, M0 = ajusta0([X[i] for i in fit])
    m0 = Ridge(alpha=C.ALFA).fit(M0, y[fit])
    res_fit = residuo_cruzado([X[i] for i in fit], y[fit])
    sub = {e: cods[e][fit] for e in ordem}
    incs = cascata_ajusta(res_fit, sub, nests, ordem)
    p0 = np.zeros(len(y))
    p0[te] = prev0(dv0, m0, [X[i] for i in te])
    soma_te = cascata_aplica(cods, ordem, incs, te)
    soma = np.zeros(len(y))
    soma[te] = soma_te
    # cascata nas linhas da faixa (12 meses antes do teste), com o ajuste in-sample
    soma[fit] = cascata_aplica(cods, ordem, incs, fit)
    pred_c = p0 + soma

    dva, ma, coefa, bootsa = C.ajusta([rows[i] for i in fit])
    efa = C.efeitos(coefa, bootsa, [rows[i] for i in fit])
    pred_a = np.zeros(len(y))
    pred_a[te] = ma.predict(dva.transform([dict(rows[i]["ctrl"], **rows[i]["cons"]) for i in te]))
    ix_a = np.array([C.indice(r["cons"], efa)[0] for r in rows])

    # aditivo com o estado DESCARTADO
    rows_d = [dict(r, cons=cons_d(r)) for r in rows]
    dvd, md, coefd, bootsd = C.ajusta([rows_d[i] for i in fit])
    efd = efeitos_d(coefd, bootsd, [rows_d[i] for i in fit])
    pred_d = np.zeros(len(y))
    pred_d[te] = md.predict(dvd.transform([dict(rows_d[i]["ctrl"], **rows_d[i]["cons"]) for i in te]))
    ix_d = np.array([C.indice(r["cons"], efd)[0] for r in rows_d])
    efd_lista = sorted(({"chave": k, "efeito": v["efeito"], "p5": v["p5"], "p95": v["p95"],
                         "n": v["n"], "entra": v["entra"]} for k, v in efd.items() if k.startswith("d:")),
                       key=lambda e: e["efeito"])

    cls_a = classe_arr(ix_a)
    cls_c = classe_arr(soma * 100)
    cls_d = classe_arr(ix_d)
    # patamar de cada modelo no teste (mes que o ajuste nao viu)
    gte = grp[te]
    pred_a[te] += patamar(y[te] - pred_a[te], gte)
    pred_c[te] += patamar(y[te] - pred_c[te], gte)
    pred_d[te] += patamar(y[te] - pred_d[te], gte)
    res0 = np.zeros(len(y))
    res0[te] = y[te] - p0[te] - patamar(y[te] - p0[te], gte)

    base = np.array([r["base"] for r in rows])
    fi = np.array([C.faixa_idade(r["idade"]) for r in rows])
    fk = np.array([C.faixa_km(r["l"]["km"]) for r in rows])
    ref = np.where(np.isin(mes, meses[-15:-3]))[0]
    dentro = {}
    for nome, cls in (("atual", cls_a), ("cascata", cls_c), ("aditivo_d", cls_d)):
        acha = faixa_classe(y, cls, base, fi, fk, ref)
        d = np.zeros(len(y), dtype=bool)
        for i in te:
            f = acha(i)
            d[i] = bool(f and f[0] <= y[i] <= f[1])
        dentro[nome] = d
    # curva do erro no teste com as k primeiras etapas (diagnostico: a escolha de k nao
    # olha o teste; a curva so mostra o que a parada deixou de fora)
    curva, acum = [], p0[te].copy()
    r_ = y[te] - acum
    curva.append({"k": 0, "erro_media": mae(r_, gte)})
    for k_, (e, (inc, _)) in enumerate(zip(ordem, incs), 1):
        acum = acum + inc[cods[e][te]]
        curva.append({"k": k_, "etapa": e, "erro_media": mae(y[te] - acum, gte)})
    MOD = {"atual": (pred_a, cls_a), "cascata": (pred_c, cls_c), "aditivo_d": (pred_d, cls_d)}
    med = {m: medidas(te, y, p_, res0, c_, dentro[m]) for m, (p_, c_) in MOD.items()}
    PARES = (("cascata", "atual"), ("aditivo_d", "atual"), ("cascata", "aditivo_d"))
    rng = np.random.default_rng(20261203)
    difs = defaultdict(list)
    for _ in range(N_REAMOSTRA):
        s = rng.choice(te, len(te))
        m_ = {m: medidas(s, y, p_, res0, c_, dentro[m]) for m, (p_, c_) in MOD.items()}
        for x, z in PARES:
            for k in ("erro_mediana", "erro_media", "separacao", "calibracao", "inversoes"):
                difs[(x, z, k)].append(m_[x][k] - m_[z][k])
    ic_par = {"%s-%s" % (x, z): {k: [float(np.percentile(difs[(x, z, k)], 5)),
                                     float(np.percentile(difs[(x, z, k)], 95))]
                                 for k in ("erro_mediana", "erro_media", "separacao", "calibracao", "inversoes")}
              for x, z in PARES}
    ic = ic_par["cascata-atual"]
    troca = Counter((cls_a[i], cls_c[i]) for i in te)
    n_cls = {m: dict(Counter(c[te])) for m, c in (("atual", cls_a), ("cascata", cls_c), ("aditivo_d", cls_d))}
    comparacao = {"meses_teste": meses[-3:], "n_teste": len(te), "atual": med["atual"],
                  "curva_teste": curva,
                  "cascata": med["cascata"], "ic90_dif": ic,
                  "aditivo_d": med["aditivo_d"], "ic90": ic_par, "efeitos_d": efd_lista,
                  "classes_teste": n_cls,
                  "troca": [[a, c, n] for (a, c), n in sorted(troca.items())]}
    print(json.dumps({k: v for k, v in comparacao.items() if k != "troca"}, ensure_ascii=False,
                     indent=1, default=float))

    # ── ajuste final com todas as vendas, na ordem fixa ──────────────────────────
    dvf, Mf = ajusta0(X)
    mf = Ridge(alpha=C.ALFA).fit(Mf, y)
    res_all = residuo_cruzado(X, y)
    incs_f = cascata_ajusta(res_all, cods, nests, ordem)
    ult = {b: max(r["mes"] for r in rows if r["base"] == b) for b in C.BASES}
    C.N_BOOT = 0
    dvA, mA, _, _ = C.ajusta(rows)

    etapas = []
    for e, (inc, n) in zip(ordem, incs_f):
        etapas.append({"etapa": e, "grupo": grupo_etapa[e],
                       "estados": [{"estado": s, "inc": float(inc[i]) * 100, "n": int(n[i])}
                                   for i, s in enumerate(est_nomes[e])]})

    # quanto o laudo cala: % de NAO CONSTA nos sinais candidatos (sem veredito e lataria,
    # que tem estado proprio), por vistoriadora e por leitura, e quanto ele descarta
    nc = defaultdict(lambda: [0, 0, 0])
    sinais_c = [e for e in cand if e not in ("Veredito do laudo", "Lataria")]
    for i, r in enumerate(rows):
        st = [est_nomes[e][cods[e][i]] for e in sinais_c]
        for chave in ("vist|" + r["sin"].get("vist", ""), "fonte|" + r["sin"].get("fonte", "pdf")):
            nc[chave][0] += sum(1 for x in st if x == "não consta")
            nc[chave][1] += sum(1 for x in st if x == "descartado")
            nc[chave][2] += 1
    nao_consta = {k: {"nao_consta": v[0] / v[2] / len(sinais_c) * 100,
                      "descartado": v[1] / v[2] / len(sinais_c) * 100, "n": v[2]}
                  for k, v in nc.items() if v[2] >= 100}

    # veiculos da pagina (vendas do ano e estoque)
    fn = {n: f for n, _, f in cand_all}
    mapa = {e: {s: i for i, s in enumerate(est_nomes[e])} for e in ordem}
    veics = {}
    for b in C.BASES:
        ano = dados[b]["ano"]
        for chave in ("vendas_ano", "estoque"):
            for l in dados[b][chave]:
                s = sinais[b].get(str(l["veiculo_id"]))
                if not (s and s.get("leg") and l.get("fim")):
                    continue
                cod = []
                for e in ordem:
                    st = fn[e](l, s)
                    cod.append(mapa[e].get(st, mapa[e].get("não consta", 0)))
                tot = sum(float(incs_f[j][0][c]) for j, c in enumerate(cod)) * 100
                ctrl = C.controles(l, b, s, ano)
                x0 = dict(ctrl)
                x0.pop("sit_ni", None)
                d0 = float(prev0(dvf, mf, [x0], ult)[0]) * 100
                xa = dict(ctrl, **C.conservacao(s, l.get("situacao")))
                da = float(prev0(dvA, mA, [xa], ult)[0]) * 100
                veics["%s|%d" % (b, l["negociacao_id"])] = [C.classe(tot), round(tot, 1),
                                                            round(d0, 1), round(d0 + tot, 1),
                                                            round(da, 1), cod]
    out = {"gerado": dt.datetime.now().strftime("%Y-%m-%d %H:%M"),
           "k": K, "ganho_min": GANHO_MIN, "min_n": MIN_N,
           "treino": {"n": len(rows), "candidatos": len(cand), "meses": [meses[0], meses[-1]],
                      "janelas": jan_meses, "janelas_min": JANELAS_MIN},
           "passos": passos, "etapas": etapas, "comparacao": comparacao,
           "nao_consta": nao_consta, "veiculos": veics}
    json.dump(out, open(os.path.join(DADOS, SAIDA), "w", encoding="utf-8"),
              ensure_ascii=False, default=float)
    print("etapas: %d | veiculos: %d | classes: %s | %.0f s" % (
        len(ordem), len(veics), sorted(Counter(v[0] for v in veics.values()).items()),
        (dt.datetime.now() - t0).total_seconds()))


if __name__ == "__main__":
    if "--sem-parada" in sys.argv:   # diagnostico: todas as etapas na ordem gulosa
        GANHO_MIN, JANELAS_MIN, SAIDA = -1e9, 0, "cascata-sem-parada.json"
    if "--nivel0-separado" in sys.argv:   # o desenho de 03/12: controles ajustados sem o laudo
        SAIDA = SAIDA.replace(".json", "-separado.json")
    main()
