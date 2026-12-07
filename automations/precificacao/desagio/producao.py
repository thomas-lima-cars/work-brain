"""Modelo de deságio em produção: relatório de estoque e precificação (pedido de 03/12/2026).

    python automations/precificacao/desagio/producao.py                 (depois de dados.py e da coleta)
    python automations/precificacao/desagio/producao.py --reclusteriza  (refaz os centros dos clusters)

O modelo é o de modelo.py (mesmas variáveis, mesmo algoritmo, parâmetros da busca de 03/12 gravados
em PARAMS); aqui ele roda para o dia a dia:

  estoque     publicados, futuros (oferta ainda não começou) e só cadastrados: deságio previsto, valor
              sugerido, faixa provável, cluster de conservação e a justificativa, com o modelo
              re-treinado a cada rodada em todas as vendas disputadas com laudo lido (37 meses).
  avaliação   as vendas dos últimos 6 meses (do dia 1º do mês de 6 meses atrás até hoje), cada mês
              previsto por um modelo treinado só com as vendas anteriores ao dia 1º (como o modelo roda
              de verdade). A faixa provável é calibrada nos 6 meses anteriores a essa janela.

Custo (para rodar todo dia):
  - o banco é lido por dados.py, incremental;
  - a previsão de um mês fechado fica em dados/producao-meses.json e não é refeita: só o mês corrente
    (e um mês que ganhou venda nova ou laudo novo) volta a ser treinado;
  - os centros dos clusters ficam em dados/producao-clusters.json e só são refeitos a cada 30 dias
    (ou com --reclusteriza): as letras não trocam de um dia para o outro;
  - a importância das variáveis é medida uma vez por janela (muda quando vira o mês).

Saída: dados/producao.json (+ dados/producao.log), lido por monta-relatorio.js.
"""
import datetime as dt
import hashlib
import json
import os
import sys
from collections import Counter, defaultdict
from multiprocessing import Pool

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "conservacao"))
sys.path.insert(0, AQUI)
import modelo as M  # noqa: E402

DADOS = M.DADOS
CONS = M.CONS
BASES = M.BASES
HOJE = M.HOJE
PARAMS = {"loss": "squared_error", "alvo": "desagio", "folhas": 63, "min_folha": 60, "iter": 400,
          "taxa": 0.05, "meia_vida": None}   # a escolhida pela busca de 03/12 (modelo.json)
K = 4                                         # a silhueta de 03/12
JANELA_MESES = 6
CALIBRA_MESES = 6
RECLUSTER_DIAS = 30
VERSAO_CACHE = hashlib.md5(json.dumps(PARAMS, sort_keys=True).encode()).hexdigest()[:8]
LOG = []


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.append(s)


def ler(p, padrao):
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else padrao


def grava(p, obj):
    with open(p + ".tmp", "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False)
    os.replace(p + ".tmp", p)


def mes_menos(mes, n):
    a, m = int(mes[:4]), int(mes[5:7]) - n
    while m < 1:
        a, m = a - 1, m + 12
    return "%04d-%02d" % (a, m)


# ── leitura dos laudos novos ─────────────────────────────────────────────────────────────
def le_laudos(base, vids):
    """Lê (sinais, itens, estados) os textos de laudo ainda não lidos, no mesmo cache do estudo de
    conservação (sinais-<base>.json). Só o que mudou de tamanho ou é novo."""
    import clusters_sinais as CS
    saida = os.path.join(CONS, "sinais-%s.json" % base)
    cache = ler(saida, {})
    pasta = os.path.join(CONS, "textos", base)
    fila = []
    for v in vids:
        arq = os.path.join(pasta, v + ".txt")
        if os.path.exists(arq) and (cache.get(v, {}).get("t") != os.path.getsize(arq) or "d" not in cache[v]):
            fila.append((v, arq))
    if fila:
        with Pool(max(os.cpu_count() - 2, 2)) as p:
            for v, r in p.imap_unordered(CS.le, fila, chunksize=50):
                cache[v] = r
        idx = CS.indice(base)
        for v, _ in fila:
            st = idx.get(v, {}).get("status", "")
            cache[v]["fonte"] = "ocr" if st.startswith("ocr") else "pdf"
            cache[v]["vist"] = idx.get(v, {}).get("vistoriadora", "") or "(nao identificada)"
        grava(saida, cache)
    return cache, len(fila)


# ── dados ────────────────────────────────────────────────────────────────────────────────
def carrega():
    rows, info = [], {}
    for b in BASES:
        vend = ler(os.path.join(DADOS, "vendas-%s.json" % b), None)
        est = ler(os.path.join(DADOS, "estoque-%s.json" % b), None)
        assert vend and est, "rode dados.py antes (%s)" % b
        ex = ler(os.path.join(DADOS, "veiculo-%s.json" % b), {"negociacoes": {}})["negociacoes"]
        vids = {str(l["veiculo_id"]) for l in vend["vendas"] + est["estoque"]}
        si, lidos = le_laudos(b, vids)
        info[b] = {"dados": est["gerado"], "laudos_lidos_agora": lidos}
        testes = 0
        for conj, ls in (("venda", vend["vendas"]), ("estoque", est["estoque"])):
            for l in ls:
                e = ex.get(str(l["negociacao_id"]))
                if e and e.get("teste"):
                    testes += 1
                    continue
                sin = si.get(str(l["veiculo_id"]))
                if sin and not sin.get("leg"):
                    sin = None
                if conj == "venda":
                    ref = M.data(l["fim"])
                else:
                    fim = l.get("fim")
                    ref = M.data(fim) if fim and M.data(fim) < HOJE + dt.timedelta(days=60) else HOJE
                r = {"chave": "%s|%s" % (b, l["negociacao_id"]), "base": b, "neg": l["negociacao_id"],
                     "vid": l["veiculo_id"], "conj": conj, "ref": ref, "mes": ref.strftime("%Y-%m"),
                     "fipe": l["fipe"], "fipe_origem": l.get("fipe_origem") or "sem", "preco": l.get("preco"),
                     "lojas": l.get("lojas") or 0, "lances": l.get("lances") or 0, "vmv": l.get("vmv"),
                     "marca": l["marca"], "modelo": l["modelo"], "ano_modelo": l["ano_modelo"], "km": l["km"],
                     "categoria": l["categoria"], "veredito": M.veredito(l.get("situacao")),
                     "url": l.get("url"), "evento_id": l.get("evento_id"), "sin": sin, "ex": e,
                     "situacao_estoque": l.get("situacao_estoque"), "ini": l.get("ini"),
                     "fim": l.get("fim"), "cadastro": l.get("cadastro"), "maior_oferta": l.get("maior_oferta")}
                rows.append(r)
        info[b]["testes_fora"] = testes
    # estoque sem FIPE (nem no anúncio nem no veículo; não há tabela de preço FIPE no banco):
    # a mediana da FIPE do mesmo código FIPE e ano-modelo nos anúncios dos últimos 6 meses
    # (no mesmo código e ano a FIPE varia ~2%; 03/12: recuperou 169 de 345)
    desde = (HOJE - dt.timedelta(days=183)).strftime("%Y-%m-%d")
    ref_fipe = defaultdict(list)
    for r in rows:
        cod = (r["ex"] or {}).get("cod_fipe")
        if r["fipe"] and cod and r["ano_modelo"] and (r["conj"] == "estoque" or (r["fim"] or "") >= desde):
            ref_fipe[(cod, r["ano_modelo"])].append(r["fipe"])
    for r in rows:
        if r["conj"] == "estoque" and not r["fipe"]:
            v = ref_fipe.get(((r["ex"] or {}).get("cod_fipe"), r["ano_modelo"]))
            if v:
                r["fipe"], r["fipe_origem"] = float(np.median(v)), "codigo"
    for r in rows:
        r["disputada"] = r["lojas"] >= M.MIN_LOJAS
        r["razao"] = (r["preco"] / r["fipe"]) if (r["preco"] and r["fipe"]) else None
        r["no_corte"] = r["razao"] is not None and M.CORTE[0] <= r["razao"] <= M.CORTE[1]
    return rows, info


# ── clusters (centros fixos por 30 dias) ─────────────────────────────────────────────────
def centros(final, pool, merc, forcar):
    p = os.path.join(DADOS, "producao-clusters.json")
    c = ler(p, None)
    if c and not forcar and c.get("versao") == VERSAO_CACHE and \
            (HOJE - M.data(c["gerado"])).days < RECLUSTER_DIAS:
        return c, False
    from sklearn.cluster import KMeans
    rng = np.random.default_rng(M.SEMENTE)
    amostra = [pool[i] for i in sorted(rng.choice(len(pool), min(8000, len(pool)), replace=False))]
    _, _, cb = M.shapley_blocos(final, final.X(amostra, merc))
    C = cb * 100
    km = KMeans(n_clusters=K, n_init=10, random_state=M.SEMENTE).fit(C)
    tot = C.sum(1)
    ordem = np.argsort([tot[km.labels_ == k].mean() for k in range(K)])
    out = []
    for i, k in enumerate(ordem):
        sel = km.labels_ == k
        mb = C[sel].mean(0)
        cont = Counter()
        rs = [r for r, s in zip(amostra, sel) if s]
        for r in rs:
            for lst in M.presentes(r).values():
                for x in set(lst):
                    cont[x] += 1
        out.append({"cluster": "ABCDEFGH"[i], "nome": M.nome_cluster(mb, tot[sel].mean()),
                    "centro": [float(v) for v in km.cluster_centers_[k]],
                    "n_treino": int(sel.sum()), "pct_treino": float(sel.mean()) * 100,
                    "efeito_medio": float(tot[sel].mean()), "efeito_p10": float(np.percentile(tot[sel], 10)),
                    "efeito_p90": float(np.percentile(tot[sel], 90)),
                    "blocos": [[b, float(v)] for b, v in sorted(zip(M.BLOCOS, mb), key=lambda t: -t[1])],
                    "sinais": [[s, n / len(rs) * 100] for s, n in cont.most_common(6)]})
    c = {"gerado": HOJE.strftime("%Y-%m-%d %H:%M"), "versao": VERSAO_CACHE, "k": K, "clusters": out}
    grava(p, c)
    return c, True


def classifica(cent, v):
    """Cluster do centro mais próximo (v em p.p., uma linha por veículo)."""
    C = np.array([c["centro"] for c in cent["clusters"]])
    d = ((v[:, None, :] - C[None, :, :]) ** 2).sum(2)
    return [cent["clusters"][i]["cluster"] for i in d.argmin(1)]


# ── previsão mês a mês, com cache ────────────────────────────────────────────────────────
def previsao_mensal(rows, pool, merc, meses):
    p = os.path.join(DADOS, "producao-meses.json")
    cache = ler(p, {})
    if cache.get("versao") != VERSAO_CACHE:
        cache = {"versao": VERSAO_CACHE, "meses": {}}
    prev, refeitos = {}, []
    for mes in meses:
        te = [r for r in rows if r["conj"] == "venda" and r["mes"] == mes and r["fipe"] and r["no_corte"]]
        c = cache["meses"].get(mes, {})
        # refaz o mês corrente, ou o que ganhou venda nova ou laudo novo
        falta = mes == HOJE.strftime("%Y-%m") or any(
            r["chave"] not in c or (r["sin"] and c[r["chave"]][0] is None) for r in te)
        if falta:
            ref = M.data(mes + "-01")
            tr = [r for r in pool if r["ref"] < ref]
            com = [r for r in te if r["sin"]]
            mc = M.Modelo(PARAMS, True, True).fit(tr, merc)
            mv = M.Modelo(PARAMS, True, False).fit(tr, merc)
            c = {}
            pv = mv.razao(mv.X(te, merc, ref)) if te else []
            pc = dict(zip([r["chave"] for r in com], mc.razao(mc.X(com, merc, ref)))) if com else {}
            for r, b in zip(te, pv):
                a = pc.get(r["chave"])
                c[r["chave"]] = [None if a is None else float(a), float(b)]
            cache["meses"][mes] = c
            refeitos.append("%s (treino %d, vendas %d)" % (mes, len(tr), len(te)))
        for r in te:
            if r["chave"] in c:
                prev[r["chave"]] = c[r["chave"]]
    cache["meses"] = {m: v for m, v in cache["meses"].items() if m in meses}
    grava(p, cache)
    return prev, refeitos


# ── principal ────────────────────────────────────────────────────────────────────────────
def main():
    t0 = dt.datetime.now()
    rows, info = carrega()
    log("estoque e precificação — %s" % HOJE.strftime("%Y-%m-%d %H:%M"))
    for b in BASES:
        log("  %s: dados de %s, %d laudos lidos agora, %d negociações de teste fora" % (
            b, info[b]["dados"], info[b]["laudos_lidos_agora"], info[b]["testes_fora"]))
    pool = sorted([r for r in rows if r["conj"] == "venda" and r["disputada"] and r["sin"] and r["no_corte"]],
                  key=lambda r: r["ref"])
    merc = M.mercado(pool)
    log("treino: %d vendas disputadas com laudo lido (%s a %s)" % (len(pool), pool[0]["mes"], pool[-1]["mes"]))

    # 1) avaliação: vendas dos últimos 6 meses, re-treino mensal (cache por mês)
    mes_atual = HOJE.strftime("%Y-%m")
    ini_jan = mes_menos(mes_atual, JANELA_MESES)
    meses_jan = [mes_menos(mes_atual, i) for i in range(JANELA_MESES, -1, -1)]
    meses_cal = [mes_menos(ini_jan, i) for i in range(CALIBRA_MESES, 0, -1)]
    prev, refeitos = previsao_mensal(rows, pool, merc, meses_cal + meses_jan)
    log("previsão mês a mês: %s" % ("; ".join(refeitos) if refeitos else "tudo do cache"))
    vend = [r for r in rows if r["chave"] in prev]
    for r in vend:
        a, b = prev[r["chave"]]
        r["p_laudo"], r["p_veic"] = a, b
        r["p_final"] = a if a is not None else b
        m, _ = merc(r["base"], M.data(r["mes"] + "-01"))
        r["p_ingenuo"] = 1 - m

    # 2) modelo final (re-treino a cada rodada) e conservação
    final = M.Modelo(PARAMS, True, True).fit(pool, merc)
    final_v = M.Modelo(PARAMS, True, False).fit(pool, merc)
    cent, novo = centros(final, pool, merc, "--reclusteriza" in sys.argv)
    log("clusters: %s (centros de %s%s)" % ("; ".join("%s %s" % (c["cluster"], c["nome"]) for c in cent["clusters"]),
                                            cent["gerado"], ", refeitos agora" if novo else ""))
    est = [r for r in rows if r["conj"] == "estoque"]
    alvo_c = [r for r in vend if r["sin"]] + [r for r in est if r["sin"] and r["fipe"]]
    X = final.X(alvo_c, merc)
    d_full, d_limpo, cb = M.shapley_blocos(final, X)
    labs = classifica(cent, cb * 100)
    for r, a, b, v, lab in zip(alvo_c, d_full, d_limpo, cb * 100, labs):
        r["cl"], r["efeito"], r["d_full"], r["d_limpo"], r["blocos"] = lab, float(v.sum()), float(a), float(b), v
    for r in vend + est:
        r.setdefault("cl", "S")
        r.setdefault("efeito", None)

    # 3) faixa provável: calibrada nos 6 meses antes da janela, conferida na janela
    faixa, cob = {}, []
    cal = [r for r in vend if r["disputada"] and r["mes"] < ini_jan]
    for lab in [c["cluster"] for c in cent["clusters"]] + ["S"]:
        res = [r["preco"] / (r["p_final"] * r["fipe"]) for r in cal if r["cl"] == lab]
        if len(res) < 50:
            res = [r["preco"] / (r["p_final"] * r["fipe"]) for r in cal]
        faixa[lab] = (float(np.percentile(res, 10)), float(np.percentile(res, 90)))
    jan = [r for r in vend if r["mes"] >= ini_jan]
    cob = [faixa[r["cl"]][0] <= r["preco"] / (r["p_final"] * r["fipe"]) <= faixa[r["cl"]][1]
           for r in jan if r["disputada"]]
    log("faixa p10–p90 (calibrada %s a %s): cobre %.1f%% das disputadas da janela (alvo 80%%)" % (
        meses_cal[0], meses_cal[-1], np.mean(cob) * 100))

    # 4) avaliação da janela
    def avalia(sel, chave="p_final"):
        s = [r for r in sel if r.get(chave) is not None]
        return M.medidas([r[chave] * r["fipe"] for r in s], [r["preco"] for r in s])

    grupos = {"disputadas com laudo": [r for r in jan if r["disputada"] and r["sin"]],
              "disputadas": [r for r in jan if r["disputada"]],
              "todas": jan,
              "não disputadas": [r for r in jan if not r["disputada"]]}
    aval = {}
    for g, sel in grupos.items():
        aval[g] = {"modelo": avalia(sel), "sem_laudo": avalia(sel, "p_veic"), "ingenuo": avalia(sel, "p_ingenuo")}
        log("janela · %-22s modelo ±10%% %.1f (mediano %.2f, viés %+.1f) · sem o laudo %.1f · mercado %.1f · n %d" % (
            g, aval[g]["modelo"]["dentro10"], aval[g]["modelo"]["erro_mediano"], aval[g]["modelo"]["vies"],
            aval[g]["sem_laudo"]["dentro10"], aval[g]["ingenuo"]["dentro10"], aval[g]["modelo"]["n"]))
    vm = [r for r in grupos["disputadas"] if r["vmv"] and 0.2 <= r["vmv"] / r["fipe"] <= 1.5]
    aval["vmv"] = {"n": len(vm), "modelo": avalia(vm), "vmv": M.medidas([r["vmv"] for r in vm], [r["preco"] for r in vm])}
    log("janela · disputadas com VMV (%d): modelo ±10%% %.1f · VMV ±10%% %.1f" % (
        len(vm), aval["vmv"]["modelo"]["dentro10"], aval["vmv"]["vmv"]["dentro10"]))

    # 5) importância (uma vez por janela): modelo treinado antes da janela, nas disputadas com laudo dela
    p_imp = os.path.join(DADOS, "producao-importancia.json")
    imp_c = ler(p_imp, {})
    if imp_c.get("janela") != ini_jan or imp_c.get("versao") != VERSAO_CACHE:
        m_imp = M.Modelo(PARAMS, True, True).fit([r for r in pool if r["mes"] < ini_jan], merc)
        ir = grupos["disputadas com laudo"]
        Xi = m_imp.X(ir, merc)
        reais, fip = np.array([r["preco"] for r in ir]), np.array([r["fipe"] for r in ir])
        base_m = M.medidas(m_imp.razao(Xi) * fip, reais)
        gv = {"Modelo e versão do carro": ["modelo", "versao", "cod_fipe", "marca", "categoria"],
              "Idade e km": ["idade", "km", "km_ano", "ano_gap"], "Valor FIPE": ["log_fipe", "fipe_origem"],
              "Mercado (60 dias) e mês": ["mercado60", "mercado60_n", "mes_ano"],
              "Vendedor e canal": ["vendedor", "canal"], "UF do pátio": ["uf"],
              "Acabamento": ["cor", "cambio", "combustivel", "carroceria", "portas"],
              "Evento": ["ev_dias", "ev_dow", "ev_hora", "ev_carros", "ev_mesmo"],
              "Histórico do anúncio": ["publicacoes_antes", "dias_cadastro"],
              "Texto do anúncio": [c for c in Xi.columns if c.startswith("tx:")] + ["texto_len"],
              "Vistoriadora e leitura": ["vist", "fonte"], "Base": ["base"]}
        for b in M.BLOCOS:
            gv["Laudo: " + b] = M.COLS_BLOCO[b]
        imp = []
        for g, cs in gv.items():
            cs = [c for c in cs if c in Xi]
            if not cs:
                continue
            Xp = Xi.copy()
            perm = np.random.default_rng(M.SEMENTE).permutation(len(Xp))
            for c in cs:
                Xp[c] = Xp[c].values[perm]
            m = M.medidas(m_imp.razao(Xp) * fip, reais)
            imp.append({"grupo": g, "perda_dentro10": base_m["dentro10"] - m["dentro10"],
                        "aumento_erro_medio": m["erro_medio"] - base_m["erro_medio"]})
        imp.sort(key=lambda d: -d["aumento_erro_medio"])
        imp_c = {"janela": ini_jan, "versao": VERSAO_CACHE, "base": base_m, "importancia": imp}
        grava(p_imp, imp_c)
        log("importância medida agora (modelo até %s)" % mes_menos(ini_jan, 1))

    # 6) estoque
    sem = [r for r in est if not r["sin"] and r["fipe"]]
    pv_sem = dict(zip([r["chave"] for r in sem], final_v.razao(final_v.X(sem, merc)))) if sem else {}
    est_out = []
    for r in est:
        e = r["ex"] or {}
        if not r["fipe"]:
            des = sug = lo = hi = lim = ef = None
            just = []
        else:
            if r["sin"]:
                des, lim, ef = r["d_full"] * 100, r["d_limpo"] * 100, r["efeito"]
                pres = M.presentes(r)
                just = [[bl, round(float(x), 2), pres.get(bl, [])[:4]]
                        for bl, x in sorted(zip(M.BLOCOS, r["blocos"]), key=lambda t: -abs(t[1])) if abs(x) >= 0.3][:4]
            else:
                des, lim, ef, just = (1 - float(pv_sem[r["chave"]])) * 100, None, None, []
            f = faixa[r["cl"]]
            sug = r["fipe"] * (1 - des / 100)
            lo, hi = sug * f[0], sug * f[1]
        est_out.append([
            r["base"], r["situacao_estoque"], r["neg"] if r["neg"] > 0 else None, r["vid"], r["evento_id"],
            e.get("loja") or "", "%s %s" % (r["marca"], r["modelo"]), e.get("versao") or "",
            r["ano_modelo"], r["km"], e.get("uf") or "", r["categoria"],
            r["ini"], r["fim"], r["cadastro"] or e.get("criado"),
            r["fipe"], r["fipe_origem"], r["vmv"] if r["vmv"] and r["fipe"] and 0.2 <= r["vmv"] / r["fipe"] <= 1.5 else None,
            r["maior_oferta"], r["lojas"],
            None if des is None else round(des, 2), None if sug is None else round(sug),
            None if lo is None else round(lo), None if hi is None else round(hi),
            None if lim is None else round(lim, 2), None if ef is None else round(ef, 2),
            r["cl"], r["veredito"], just, r["url"]])
    est_cols = ["base", "situacao", "neg", "vid", "evento", "comitente", "modelo", "versao", "ano", "km", "uf",
                "categoria", "ini", "fim", "cadastro", "fipe", "fipe_origem", "vmv", "maior_oferta", "lojas", "desagio", "sugerido",
                "faixa_lo", "faixa_hi", "desagio_limpo", "efeito_laudo", "cluster", "veredito", "justificativa", "laudo"]
    cont = Counter((x[0], x[1]) for x in est_out)
    log("estoque: %s; %d sem laudo lido, %d sem FIPE" % (
        ", ".join("%s %s %d" % (b, s, n) for (b, s), n in sorted(cont.items())),
        sum(1 for x in est_out if x[est_cols.index("cluster")] == "S"),
        sum(1 for x in est_out if x[est_cols.index("fipe")] is None)))

    vendas_out = [[r["base"], r["fim"][:10], r["lojas"], r["cl"], round(r["fipe"]), round(r["preco"]),
                   "%s %s" % (r["marca"], r["modelo"]), r["ano_modelo"],
                   round(r["p_final"] * 100, 2), round(r["p_veic"] * 100, 2), round(r["p_ingenuo"] * 100, 2),
                   None if not (r["vmv"] and 0.2 <= r["vmv"] / r["fipe"] <= 1.5) else round(r["vmv"]),
                   None if r["efeito"] is None else round(r["efeito"], 2), (r["ex"] or {}).get("loja") or ""]
                  for r in jan]
    out = {"gerado": HOJE.strftime("%Y-%m-%d %H:%M"), "info": info, "params": PARAMS,
           "n_treino": len(pool), "treino_de": pool[0]["mes"], "treino_ate": pool[-1]["mes"],
           "janela": [ini_jan, mes_atual], "calibracao": [meses_cal[0], meses_cal[-1]],
           "avaliacao": aval, "faixa": faixa, "cobertura_faixa": float(np.mean(cob)) * 100,
           "clusters": cent["clusters"], "clusters_gerado": cent["gerado"],
           "blocos": M.BLOCOS, "blocos_conteudo": {b: [M.NOME_COL.get(c, c) for c in M.COLS_BLOCO[b]] for b in M.BLOCOS},
           "importancia": imp_c["importancia"], "importancia_base": imp_c["base"],
           "importancia_janela": imp_c["janela"],
           "estoque_cols": est_cols, "estoque": est_out,
           "vendas_cols": ["base", "data", "lojas", "cluster", "fipe", "venda", "modelo", "ano", "razao_prevista",
                           "razao_sem_laudo", "razao_mercado", "vmv", "efeito_laudo", "comitente"],
           "vendas": vendas_out}
    grava(os.path.join(DADOS, "producao.json"), out)
    log("ok dados/producao.json em %.0f s" % (dt.datetime.now() - t0).total_seconds())
    open(os.path.join(DADOS, "producao.log"), "w", encoding="utf-8").write("\n".join(LOG) + "\n")


if __name__ == "__main__":
    main()
