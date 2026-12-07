"""Modelo de deságio, do zero (pedido de 03/12/2026).

    python automations/precificacao/desagio/modelo.py              # ajuste, 2026, estoque
    python automations/precificacao/desagio/modelo.py --sem-ajuste # pula a busca de parâmetros

Prevê o deságio da venda (1 − venda ÷ FIPE) a partir dos dados do veículo e do laudo cautelar,
para os veículos em estoque, e mede a assertividade nas vendas de 2026.

── COMO ──────────────────────────────────────────────────────────────────────────────────
Treino      vendas DISPUTADAS (3+ lojas deram lance) de leves com laudo lido, 36 meses (regra
            do projeto, 14/10: com menos disputa a venda para no VMV). Venda entre 20% e 120%
            da FIPE. VMV, lances e lojas NUNCA entram como variável (PROIBIDO).
Algoritmo   gradient boosting de histogramas (HistGradientBoosting, scikit-learn), com
            categorias nativas, codificação por alvo com validação cruzada interna
            (TargetEncoder) para modelo, versão, código FIPE e vendedor, e peso de recência.
Mercado     o nível do mercado entra como variável sem vazamento: mediana do deságio das
            vendas disputadas da base nos 60 dias ANTES da data de referência.
Parâmetros  escolhidos em validação no tempo (2025: treino até jun → jul–set; até set →
            out–dez), pela % de vendas a ±10% do preço; 2026 não participa da escolha.
Cobrança    re-treino todo mês: para cada mês de 2026, treino com tudo antes do dia 1º e
            previsão das vendas do mês (todas: disputadas ou não). A referência do mercado
            dos carros do mês é o dia 1º.
Erro        (sugerido − vendido) ÷ vendido; "dentro de ±10%" é |erro| ≤ 10%.

── CONSERVAÇÃO ───────────────────────────────────────────────────────────────────────────
Efeito do laudo = deságio previsto − deságio previsto com o laudo "limpo" (veredito aprovado,
nenhum sinal, nenhum item citado, nenhuma peça de lataria). Dividido em 9 blocos pelo valor
de Shapley (permutações dos blocos, com o laudo limpo de referência), soma exata.
Cluster     k-médias sobre os 9 efeitos (em p.p. de deságio) das vendas do treino; k escolhido
            pela silhueta; ordenado pelo efeito total. Cada veículo recebe o cluster e a
            justificativa (os blocos que mais somam e os sinais presentes neles).

Entradas    ../conservacao/dados/clusters-base-<base>.json, sinais-<base>.json (laudo lido)
            dados/veiculo-<base>.json (extrai.py, opcional: sem ele, o modelo roda sem
            versão, vendedor, canal, UF, acabamento, evento, histórico e texto do anúncio)
Saída       dados/modelo.json (+ dados/modelo.log)
"""
import datetime as dt
import json
import math
import os
import sys
from bisect import bisect_left
from collections import Counter, defaultdict

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import silhouette_score
from sklearn.model_selection import KFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OrdinalEncoder, TargetEncoder

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, ".."))
import laudo_itens  # noqa: E402
import laudo_sinais  # noqa: E402

CONS = os.path.join(AQUI, "..", "conservacao", "dados")
DADOS = os.path.join(AQUI, "dados")
BASES = ("cars2you", "dealers")
CORTE = (0.2, 1.2)
MIN_LOJAS = 3
HOJE = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=3)).replace(tzinfo=None)
ANO = 2026
PROIBIDO = ("vmv", "preco", "venda", "lance", "lojas", "maior_oferta", "min_sale", "referencia")
SEMENTE = 20261203

SINAIS = [s["rotulo"] for s in laudo_sinais.S]
GRUPO_SINAL = {s["rotulo"]: s["grupo"] for s in laudo_sinais.S}
ITENS = [it[0] if isinstance(it, (list, tuple)) else it["rotulo"] if isinstance(it, dict) else it
         for it in laudo_itens.ITENS]
EST_ITEM = {"presente": 1, "ausente": 2, "danificado": 3}

# blocos de conservação (sinais do laudo, itens e lataria) — o veredito é um bloco à parte
BLOCO_SINAL = {
    "Estrutura": "Estrutura",
    "Identificação e histórico": "Histórico e identificação",
}
BLOCO_SINAL_FIXO = {
    "Motor não funciona / não liga": "Motor e câmbio",
    "Câmbio não funciona / não engata": "Motor e câmbio",
    "Luz de alerta no painel": "Motor e câmbio",
    "Sem chave": "Chaves, documento e acessórios",
    "Ar-condicionado não funciona": "Vidros, iluminação e elétrica",
    "Farol, lanterna ou vidro elétrico não funciona": "Vidros, iluminação e elétrica",
    "Vidro trincado ou quebrado": "Vidros, iluminação e elétrica",
    "Farol ou lanterna quebrado": "Vidros, iluminação e elétrica",
    "Repintura com massa": "Lataria e pintura",
    "Pneus para trocar": "Pneus, rodas e estepe",
    "Sem estepe": "Pneus, rodas e estepe",
    "Interior ruim ou sujo": "Interior",
    "Airbag acionado ou ausente": "Interior",
}
BLOCO_ITEM = {
    "Estepe": "Pneus, rodas e estepe", "Pneus": "Pneus, rodas e estepe", "Rodas": "Pneus, rodas e estepe",
    "Chave principal": "Chaves, documento e acessórios", "Chave reserva": "Chaves, documento e acessórios",
    "Manual": "Chaves, documento e acessórios", "Triângulo": "Chaves, documento e acessórios",
    "Macaco": "Chaves, documento e acessórios", "Chave de roda": "Chaves, documento e acessórios",
    "Documento (CRLV)": "Chaves, documento e acessórios",
    "Rádio / multimídia": "Interior", "Bancos / estofado": "Interior", "Tapetes": "Interior",
    "Bateria": "Motor e câmbio", "Motor (funcionamento)": "Motor e câmbio",
    "Câmbio (funcionamento)": "Motor e câmbio",
    "Faróis": "Vidros, iluminação e elétrica", "Lanternas": "Vidros, iluminação e elétrica",
    "Retrovisores": "Vidros, iluminação e elétrica", "Para-brisa": "Vidros, iluminação e elétrica",
    "Vidros": "Vidros, iluminação e elétrica", "Ar-condicionado": "Vidros, iluminação e elétrica",
    "Vidros elétricos": "Vidros, iluminação e elétrica",
    "Para-choques": "Lataria e pintura", "Capô": "Lataria e pintura", "Portas": "Lataria e pintura",
}
BLOCOS = ["Veredito do laudo", "Estrutura", "Histórico e identificação", "Motor e câmbio",
          "Lataria e pintura", "Pneus, rodas e estepe", "Vidros, iluminação e elétrica",
          "Interior", "Chaves, documento e acessórios"]

CFG_PADRAO = {"loss": "squared_error", "alvo": "logr", "folhas": 31, "min_folha": 20,
              "iter": 600, "taxa": 0.05, "meia_vida": 12}

LOG = []


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.append(s)


def bloco_sinal(r):
    return BLOCO_SINAL_FIXO.get(r) or BLOCO_SINAL.get(GRUPO_SINAL[r], "Lataria e pintura")


def col_sinal(i):
    return "sx%02d" % i


def col_item(j):
    return "it%02d" % j


COLS_BLOCO = defaultdict(list)
COLS_BLOCO["Veredito do laudo"] = ["veredito"]
for _i, _r in enumerate(SINAIS):
    COLS_BLOCO[bloco_sinal(_r)].append(col_sinal(_i))
for _j, _r in enumerate(ITENS):
    COLS_BLOCO[BLOCO_ITEM.get(_r, "Interior")].append(col_item(_j))
COLS_BLOCO["Lataria e pintura"] += ["lat", "lok"]
NOME_COL = {col_sinal(i): r for i, r in enumerate(SINAIS)}
NOME_COL.update({col_item(j): r for j, r in enumerate(ITENS)})


# ── dados ────────────────────────────────────────────────────────────────────────────────
def data(s):
    return dt.datetime.strptime(s[:16], "%Y-%m-%d %H:%M") if len(s) > 10 else dt.datetime.strptime(s, "%Y-%m-%d")


def veredito(sit):
    return sit if sit in ("aprovado", "aprovado_com_apontamento", "reprovado") else "nao_informado"


def carrega():
    rows, vist_n = [], Counter()
    ex_ok = True
    for b in BASES:
        cb = json.load(open(os.path.join(CONS, "clusters-base-%s.json" % b), encoding="utf-8"))
        si = json.load(open(os.path.join(CONS, "sinais-%s.json" % b), encoding="utf-8"))
        p = os.path.join(DADOS, "veiculo-%s.json" % b)
        ex = json.load(open(p, encoding="utf-8"))["negociacoes"] if os.path.exists(p) else None
        ex_ok = ex_ok and ex is not None
        vistos = {}
        for conj in ("treino", "vendas_ano", "estoque"):
            for l in cb[conj]:
                k = (b, l["negociacao_id"])
                if conj != "estoque" and k in vistos:
                    # a venda disputada de 2026 já está no treino: marca que também é de 2026
                    vistos[k]["ano2026"] = True
                    continue
                sin = si.get(str(l["veiculo_id"]))
                if sin and not sin.get("leg"):
                    sin = None
                fim = l["fim"]
                if conj == "estoque":
                    ref = data(fim) if fim and data(fim) < HOJE + dt.timedelta(days=60) else HOJE
                else:
                    ref = data(fim)
                r = {"chave": k, "base": b, "neg": l["negociacao_id"], "vid": l["veiculo_id"],
                     "conj": conj, "ano2026": conj == "vendas_ano", "ref": ref, "mes": ref.strftime("%Y-%m"),
                     "fipe": l["fipe"], "fipe_origem": l["fipe_origem"] or "sem", "preco": l["preco"],
                     "lojas": l.get("lojas") or 0, "vmv": l.get("vmv"), "marca": l["marca"],
                     "modelo": l["modelo"], "ano_modelo": l["ano_modelo"], "km": l["km"],
                     "categoria": l["categoria"], "veredito": veredito(l.get("situacao")),
                     "url": l.get("url"), "evento_id": l.get("evento_id"), "sin": sin,
                     "ex": (ex or {}).get(str(l["negociacao_id"]))}
                if sin:
                    vist_n[(b, sin.get("vist", ""))] += 1
                if conj != "estoque":
                    vistos[k] = r
                rows.append(r)
    for r in rows:
        r["disputada"] = r["lojas"] >= MIN_LOJAS
        r["razao"] = (r["preco"] / r["fipe"]) if (r["preco"] and r["fipe"]) else None
        r["no_corte"] = r["razao"] is not None and CORTE[0] <= r["razao"] <= CORTE[1]
    return rows, ex_ok


def mercado(rows_pool):
    """Mediana do deságio das disputadas da base nos 60 dias antes da data (sem a data)."""
    ser = {}
    for b in BASES:
        v = sorted((r["ref"], 1 - r["razao"]) for r in rows_pool if r["base"] == b)
        ser[b] = ([d for d, _ in v], [y for _, y in v])

    def f(b, ref):
        ds, ys = ser[b]
        for dias in (60, 120, 240):
            i0, i1 = bisect_left(ds, ref - dt.timedelta(days=dias)), bisect_left(ds, ref)
            if i1 - i0 >= 30:
                return float(np.median(ys[i0:i1])), i1 - i0
        return (float(np.median(ys[:i1])) if i1 else np.nan), i1
    return f


# ── variáveis ────────────────────────────────────────────────────────────────────────────
def variaveis(rows, merc, ref_override=None, com_extras=True, com_laudo=True):
    out = []
    for r in rows:
        ref = ref_override or r["ref"]
        ano_ref = ref.year + (ref.month - 1) / 12
        idade = ano_ref - r["ano_modelo"] if r["ano_modelo"] else np.nan
        km = r["km"] if r["km"] and r["km"] > 0 else np.nan
        m, mn = merc(r["base"], ref)
        x = {"base": r["base"], "categoria": r["categoria"], "fipe_origem": r["fipe_origem"],
             "marca": r["marca"], "modelo": "%s|%s %s" % (r["base"], r["marca"], r["modelo"]),
             "idade": idade, "km": km,
             "km_ano": km / max(idade, 0.5) if not (np.isnan(km) or np.isnan(idade)) else np.nan,
             "log_fipe": math.log(r["fipe"]), "mes_ano": ref.month, "mercado60": m, "mercado60_n": mn}
        if com_extras and r["ex"] is not None:
            e = r["ex"]
            ini, fim = e.get("ini"), e.get("fim")
            dur = (data(fim) - data(ini)).total_seconds() / 86400 if ini and fim else np.nan
            x.update({"versao": "%s|%s %s|%s" % (r["base"], r["marca"], r["modelo"], e.get("versao")),
                      "cod_fipe": e.get("cod_fipe") or None,
                      "vendedor": "%s|%s" % (r["base"], e.get("vendedor")),
                      "canal": "%s|%s" % (r["base"], e.get("canal")), "uf": e.get("uf") or None,
                      "cor": e.get("cor") or None, "cambio": e.get("cambio") or None,
                      "combustivel": e.get("combustivel") or None, "carroceria": e.get("carroceria") or None,
                      "portas": e.get("portas") or np.nan,
                      "ano_gap": (r["ano_modelo"] - e["ano_fab"]) if e.get("ano_fab") and r["ano_modelo"] else np.nan,
                      "ev_dias": dur, "ev_dow": data(fim).weekday() if fim else np.nan,
                      "ev_hora": data(fim).hour if fim else np.nan,
                      "ev_carros": e.get("evento_carros") or np.nan,
                      "ev_mesmo": e.get("evento_mesmo_modelo") or np.nan,
                      "publicacoes_antes": e.get("publicacoes_antes", np.nan),
                      "dias_cadastro": (ref - data(e["criado"])).days if e.get("criado") else np.nan,
                      "texto_len": e.get("texto_len", np.nan)})
            for t in e.get("texto") or []:
                x["tx:" + t] = 1
        if com_laudo:
            s = r["sin"] or {}
            x["veredito"] = r["veredito"]
            x["vist"] = "%s|%s" % (r["base"], s.get("vist", "")) if s else None
            x["fonte"] = s.get("fonte") if s else None
            conf, desc = set(s.get("s", [])), set(s.get("d", []))
            for i, rot in enumerate(SINAIS):
                x[col_sinal(i)] = 1 if rot in conf else (-1 if rot in desc else 0)
            itens = s.get("i", {})
            for j, rot in enumerate(ITENS):
                x[col_item(j)] = EST_ITEM.get(itens.get(rot), 0)
            x["lat"] = s.get("lat", 0)
            x["lok"] = s.get("lok", 0)
        out.append(x)
    df = pd.DataFrame(out)
    for c in PROIBIDO:
        assert not any(c in k.lower() for k in df.columns), "variavel proibida: %s" % c
    return df


TE_COLS = ["modelo", "versao", "cod_fipe", "vendedor"]
CAT_COLS = ["base", "categoria", "fipe_origem", "marca", "canal", "uf", "cor", "cambio",
            "combustivel", "carroceria", "veredito", "vist", "fonte"]
ITEM_CAT = [col_item(j) for j in range(len(ITENS))]


def monta(df, cfg):
    te = [c for c in TE_COLS if c in df]
    cat = [c for c in CAT_COLS if c in df] + [c for c in ITEM_CAT if c in df]
    num = [c for c in df.columns if c not in te and c not in cat]
    ct = ColumnTransformer([
        ("te", TargetEncoder(target_type="continuous", cv=KFold(5, shuffle=True, random_state=SEMENTE)), te),
        ("cat", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=np.nan,
                               encoded_missing_value=np.nan, min_frequency=20, max_categories=250), cat),
        ("num", "passthrough", num)], sparse_threshold=0, verbose_feature_names_out=False)
    mask = [False] * len(te) + [True] * len(cat) + [False] * len(num)
    hgb = HistGradientBoostingRegressor(
        loss=cfg["loss"], learning_rate=cfg["taxa"], max_iter=cfg["iter"],
        max_leaf_nodes=cfg["folhas"], min_samples_leaf=cfg["min_folha"], l2_regularization=1.0,
        categorical_features=mask, early_stopping=False, random_state=SEMENTE)
    return Pipeline([("ct", ct), ("hgb", hgb)]), te + cat + num


def prepara(df, cols):
    df = df.reindex(columns=cols)
    for c in df.columns:
        if c in TE_COLS or c in CAT_COLS or c in ITEM_CAT:
            df[c] = df[c].map(lambda v: "(sem)" if v is None or (isinstance(v, float) and math.isnan(v)) else str(v)).astype(object)
        else:
            df[c] = pd.to_numeric(df[c], errors="coerce").astype(float)
    return df


class Modelo:
    def __init__(self, cfg, com_extras=True, com_laudo=True, fora=()):
        self.cfg, self.ex, self.la, self.fora = cfg, com_extras, com_laudo, set(fora)

    def fit(self, rows, merc):
        df = variaveis(rows, merc, com_extras=self.ex, com_laudo=self.la)
        df = df.drop(columns=[c for c in df.columns if c in self.fora])
        df = df.fillna({c: 0 for c in df.columns if c.startswith("tx:")})
        self.pipe, self.cols = monta(df, self.cfg)
        X = prepara(df, self.cols)
        r = np.array([x["razao"] for x in rows])
        y = np.log(r) if self.cfg["alvo"] == "logr" else 1 - r
        w = None
        if self.cfg.get("meia_vida"):
            ult = max(x["ref"] for x in rows)
            meses = np.array([(ult - x["ref"]).days / 30.4 for x in rows])
            w = 0.5 ** (meses / self.cfg["meia_vida"])
        self.pipe.fit(X, y, hgb__sample_weight=w)
        return self

    def X(self, rows, merc, ref=None):
        df = variaveis(rows, merc, ref_override=ref, com_extras=self.ex, com_laudo=self.la)
        df = df.drop(columns=[c for c in df.columns if c in self.fora])
        df = df.fillna({c: 0 for c in df.columns if c.startswith("tx:")})
        X = prepara(df, self.cols)
        for c in X.columns:
            if c.startswith("tx:"):
                X[c] = X[c].fillna(0)
        return X

    def razao(self, X):
        p = self.pipe.predict(X)
        return np.exp(p) if self.cfg["alvo"] == "logr" else 1 - p


def medidas(prev, real):
    prev, real = np.asarray(prev, float), np.asarray(real, float)
    e = (prev - real) / real
    if not len(e):
        return {"n": 0}
    return {"n": int(len(e)), "dentro10": float(np.mean(np.abs(e) <= 0.10)) * 100,
            "dentro5": float(np.mean(np.abs(e) <= 0.05)) * 100,
            "erro_mediano": float(np.median(np.abs(e))) * 100, "erro_medio": float(np.mean(np.abs(e))) * 100,
            "vies": float(np.mean(e)) * 100, "erro_rs": float(np.mean(np.abs(prev - real))),
            "acima": float(np.mean(e > 0.10)) * 100, "abaixo": float(np.mean(e < -0.10)) * 100}


# ── busca de parâmetros (2025) ───────────────────────────────────────────────────────────
def grade():
    out = []
    for loss, alvo in (("squared_error", "logr"), ("absolute_error", "logr"), ("squared_error", "desagio")):
        for folhas in (15, 31, 63):
            for min_folha in (20, 60):
                for it in (400, 900):
                    for mv in (None, 12):
                        out.append({"loss": loss, "alvo": alvo, "folhas": folhas, "min_folha": min_folha,
                                    "iter": it, "taxa": 0.05, "meia_vida": mv})
    return out


def janelas_validacao():
    return [("2025-07", ["2025-07", "2025-08", "2025-09"]), ("2025-10", ["2025-10", "2025-11", "2025-12"])]


def busca(pool, merc, com_extras):
    res = []
    jan = janelas_validacao()
    fits = []
    for corte, meses in jan:
        tr = [r for r in pool if r["mes"] < corte]
        te = [r for r in pool if r["mes"] in meses]
        fits.append((tr, te, data(corte + "-01")))
    g = grade()
    log("busca: %d configurações × %d janelas (treino %s; validação %d vendas)" % (
        len(g), len(jan), "/".join(str(len(t)) for t, _, _ in fits), sum(len(v) for _, v, _ in fits)))
    for i, cfg in enumerate(g):
        prevs, reais = [], []
        for tr, te, ref in fits:
            m = Modelo(cfg, com_extras).fit(tr, merc)
            prevs += list(m.razao(m.X(te, merc, ref)) * np.array([r["fipe"] for r in te]))
            reais += [r["preco"] for r in te]
        md = medidas(prevs, reais)
        md["cfg"] = cfg
        res.append(md)
        log("  %2d %-14s %-7s folhas %2d min %2d iter %3d mv %-4s  ±10%% %.1f  mediano %.2f" % (
            i, cfg["loss"], cfg["alvo"], cfg["folhas"], cfg["min_folha"], cfg["iter"], cfg["meia_vida"],
            md["dentro10"], md["erro_mediano"]))
    res.sort(key=lambda m: (-round(m["dentro10"], 1), m["erro_mediano"]))
    return res


# ── conservação: Shapley por bloco ───────────────────────────────────────────────────────
def limpo(X, blocos):
    """O mesmo laudo com os defeitos consertados: veredito reprovado ou com apontamento vira
    aprovado, sinal confirmado vira "não consta", item ausente ou danificado vira presente,
    peças de lataria com dano vão a zero. O que o laudo atesta como bom (descartado,
    presente, peças ok) e o que ele não cita ficam como estão: o efeito do laudo é só o
    efeito dos defeitos, e o formato do laudo de cada vistoriadora não entra nele."""
    X = X.copy()
    for b in blocos:
        for c in COLS_BLOCO[b]:
            if c not in X or c == "lok":
                continue
            if c == "veredito":
                X[c] = X[c].where(~X[c].isin(["reprovado", "aprovado_com_apontamento"]), "aprovado")
            elif c in ITEM_CAT:
                X[c] = X[c].where(~X[c].isin(["2", "3"]), "1")
            elif c == "lat":
                X[c] = 0.0
            else:
                X[c] = X[c].where(X[c] != 1, 0.0)
    return X


def shapley_blocos(modelo, X, n_perm=8):
    rng = np.random.default_rng(SEMENTE)
    n = len(X)
    base_full = 1 - modelo.razao(X)
    contrib = np.zeros((n, len(BLOCOS)))
    for _ in range(n_perm):
        ordem = rng.permutation(len(BLOCOS))
        atual_X, atual = X, base_full
        feitos = []
        for k in ordem:
            feitos.append(BLOCOS[k])
            novo_X = limpo(X, feitos)
            novo = 1 - modelo.razao(novo_X)
            contrib[:, k] += atual - novo
            atual = novo
    contrib /= n_perm
    d_limpo = 1 - modelo.razao(limpo(X, BLOCOS))
    return base_full, d_limpo, contrib


def presentes(r):
    """Sinais e itens com defeito no laudo, por bloco (para a justificativa)."""
    out = defaultdict(list)
    s = r["sin"] or {}
    if r["veredito"] in ("reprovado", "aprovado_com_apontamento"):
        out["Veredito do laudo"].append({"reprovado": "reprovado", "aprovado_com_apontamento": "aprovado com apontamento"}[r["veredito"]])
    for rot in s.get("s", []):
        if rot in GRUPO_SINAL:
            out[bloco_sinal(rot)].append(rot.lower())
    for rot, est in (s.get("i") or {}).items():
        if est in ("ausente", "danificado"):
            out[BLOCO_ITEM.get(rot, "Interior")].append("%s %s" % (rot.lower(), est))
    if s.get("lat"):
        out["Lataria e pintura"].append("%d peça(s) de lataria com dano" % s["lat"])
    return out


def nome_cluster(media_blocos, total):
    if total < 1.0:
        return "Sem defeito que pese"
    ordem = sorted(zip(BLOCOS, media_blocos), key=lambda t: -t[1])
    tops = [b for b, v in ordem if v >= max(0.6, 0.25 * total)][:2]
    if not tops:
        tops = [ordem[0][0]]
    curto = {"Veredito do laudo": "Reprovado", "Estrutura": "Estrutura", "Histórico e identificação": "Histórico",
             "Motor e câmbio": "Motor e câmbio", "Lataria e pintura": "Lataria", "Pneus, rodas e estepe": "Pneus e rodas",
             "Vidros, iluminação e elétrica": "Elétrica e vidros", "Interior": "Interior",
             "Chaves, documento e acessórios": "Chaves e acessórios"}
    tier = "Leve" if total < 2.5 else "Moderado" if total < 5 else "Pesado" if total < 8 else "Grave"
    return tier + " · " + " + ".join(curto[b] for b in tops)


# ── principal ────────────────────────────────────────────────────────────────────────────
def main():
    t0 = dt.datetime.now()
    rows, ex_ok = carrega()
    pool = [r for r in rows if r["conj"] != "estoque" and r["disputada"] and r["sin"] and r["no_corte"]]
    pool.sort(key=lambda r: r["ref"])
    merc = mercado(pool)
    log("modelo de deságio — %s" % HOJE.strftime("%Y-%m-%d %H:%M"))
    log("treino possível: %d vendas disputadas com laudo lido (%s a %s); dados do veículo do banco: %s" % (
        len(pool), pool[0]["mes"], pool[-1]["mes"], "sim" if ex_ok else "NÃO (rode extrai.py com a VPN)"))

    # 1) parâmetros
    if "--sem-ajuste" in sys.argv:
        cfg, busca_res = dict(CFG_PADRAO), []
        log("parâmetros padrão (sem busca)")
    else:
        busca_res = busca([r for r in pool if r["mes"] < "2026-01"], merc, ex_ok)
        cfg = busca_res[0]["cfg"]
        log("escolhida: %s (validação ±10%% %.1f%%)" % (cfg, busca_res[0]["dentro10"]))

    # 2) 2026, re-treino mensal
    ano = [r for r in rows if r["conj"] != "estoque" and r["ano2026"] and r["mes"].startswith(str(ANO))
           and r["fipe"] and r["no_corte"]]
    meses = sorted({r["mes"] for r in ano})
    prev = {}
    for mes in meses:
        ref = data(mes + "-01")
        tr = [r for r in pool if r["ref"] < ref]
        te = [r for r in ano if r["mes"] == mes]
        com = [r for r in te if r["sin"]]
        sem = [r for r in te if not r["sin"]]
        mc = Modelo(cfg, ex_ok, True).fit(tr, merc)
        mv = Modelo(cfg, ex_ok, False).fit(tr, merc)
        if com:
            pc = mc.razao(mc.X(com, merc, ref))
            pv = mv.razao(mv.X(com, merc, ref))
            for r, a, b in zip(com, pc, pv):
                prev[r["chave"]] = {"laudo": a, "veiculo": b}
        if sem:
            for r, b in zip(sem, mv.razao(mv.X(sem, merc, ref))):
                prev[r["chave"]] = {"laudo": None, "veiculo": b}
        log("  %s: treino %d, vendas %d (%d sem laudo lido)" % (mes, len(tr), len(te), len(sem)))
    for r in ano:
        p = prev[r["chave"]]
        r["p_laudo"], r["p_veic"] = p["laudo"], p["veiculo"]
        r["p_final"] = p["laudo"] if p["laudo"] is not None else p["veiculo"]
        m, _ = merc(r["base"], data(r["mes"] + "-01"))
        r["p_ingenuo"] = 1 - m

    def avalia(sel, chave="p_final"):
        s = [r for r in sel if r.get(chave) is not None]
        return medidas([r[chave] * r["fipe"] for r in s], [r["preco"] for r in s])

    grupos = {
        "disputadas com laudo": [r for r in ano if r["disputada"] and r["sin"]],
        "todas com laudo": [r for r in ano if r["sin"]],
        "todas": ano,
        "não disputadas com laudo": [r for r in ano if not r["disputada"] and r["sin"]],
    }
    aval = {}
    for g, sel in grupos.items():
        aval[g] = {"modelo": avalia(sel), "sem_laudo": avalia(sel, "p_veic"), "ingenuo": avalia(sel, "p_ingenuo")}
        log("2026 · %-26s modelo ±10%% %.1f (mediano %.2f, viés %+.1f) · sem o laudo %.1f · ingênuo %.1f · n %d" % (
            g, aval[g]["modelo"]["dentro10"], aval[g]["modelo"]["erro_mediano"], aval[g]["modelo"]["vies"],
            aval[g]["sem_laudo"]["dentro10"], aval[g]["ingenuo"]["dentro10"], aval[g]["modelo"]["n"]))
    # VMV, só para confronto
    vm = [r for r in grupos["disputadas com laudo"] if r["vmv"] and 0.2 <= r["vmv"] / r["fipe"] <= 1.5]
    aval["vmv"] = {"n": len(vm), "modelo": avalia(vm),
                   "vmv": medidas([r["vmv"] for r in vm], [r["preco"] for r in vm])}
    log("2026 · disputadas com VMV válido (%d): modelo ±10%% %.1f · VMV ±10%% %.1f" % (
        len(vm), aval["vmv"]["modelo"]["dentro10"], aval["vmv"]["vmv"]["dentro10"]))
    por_mes = {m: avalia([r for r in grupos["disputadas com laudo"] if r["mes"] == m]) for m in meses}
    por_mes_todas = {m: avalia([r for r in ano if r["mes"] == m]) for m in meses}
    por_base = {b: avalia([r for r in grupos["disputadas com laudo"] if r["base"] == b]) for b in BASES}
    por_lojas = {}
    for k, f in (("1 loja", lambda n: n == 1), ("2 lojas", lambda n: n == 2), ("3 a 5", lambda n: 3 <= n <= 5),
                 ("6 a 10", lambda n: 6 <= n <= 10), ("11+", lambda n: n >= 11)):
        por_lojas[k] = avalia([r for r in ano if r["sin"] and f(r["lojas"])])

    # 3) ajuste final e conservação
    final = Modelo(cfg, ex_ok, True).fit(pool, merc)
    final_v = Modelo(cfg, ex_ok, False).fit(pool, merc)
    est = [r for r in rows if r["conj"] == "estoque" and r["fipe"]]
    rng = np.random.default_rng(SEMENTE)
    amostra = [pool[i] for i in sorted(rng.choice(len(pool), min(8000, len(pool)), replace=False))]
    cons_alvo = {"treino": amostra, "ano": [r for r in ano if r["sin"]], "estoque": [r for r in est if r["sin"]]}
    contrib = {}
    for k, rs in cons_alvo.items():
        ref = None
        X = final.X(rs, merc, ref)
        d_full, d_limpo, cb = shapley_blocos(final, X)
        for r, a, b, c in zip(rs, d_full, d_limpo, cb):
            contrib[(k, r["chave"])] = (a, b, c)
        log("conservação (%s): %d veículos" % (k, len(rs)))
    Ctr = np.array([contrib[("treino", r["chave"])][2] for r in amostra]) * 100
    melhor = None
    for k in range(4, 9):
        km = KMeans(n_clusters=k, n_init=10, random_state=SEMENTE).fit(Ctr)
        tam = np.bincount(km.labels_, minlength=k) / len(Ctr)
        sil = silhouette_score(Ctr, km.labels_, sample_size=min(4000, len(Ctr)), random_state=SEMENTE)
        log("  k=%d silhueta %.3f menor grupo %.1f%%" % (k, sil, tam.min() * 100))
        if tam.min() >= 0.02 and (melhor is None or sil > melhor[0]):
            melhor = (sil, k, km)
    sil, K, km = melhor
    tot = Ctr.sum(1)
    ordem = np.argsort([tot[km.labels_ == c].mean() for c in range(K)])
    letra = {int(c): "ABCDEFGH"[i] for i, c in enumerate(ordem)}
    clusters = []
    for c in ordem:
        sel = km.labels_ == c
        mb = Ctr[sel].mean(0)
        clusters.append({"cluster": letra[int(c)], "nome": nome_cluster(mb, tot[sel].mean()),
                         "n_treino": int(sel.sum()), "pct_treino": float(sel.mean()) * 100,
                         "efeito_medio": float(tot[sel].mean()), "efeito_p10": float(np.percentile(tot[sel], 10)),
                         "efeito_p90": float(np.percentile(tot[sel], 90)),
                         "blocos": [[b, float(v)] for b, v in sorted(zip(BLOCOS, mb), key=lambda t: -t[1])]})
    log("clusters: k=%d (silhueta %.3f): %s" % (K, sil, "; ".join(
        "%s %s %.1f p.p. (%.0f%%)" % (c["cluster"], c["nome"], c["efeito_medio"], c["pct_treino"]) for c in clusters)))
    # frequência dos sinais por cluster (treino)
    for c in clusters:
        cont = Counter()
        sel = [r for r, l in zip(amostra, km.labels_) if letra[int(l)] == c["cluster"]]
        for r in sel:
            for b, lst in presentes(r).items():
                for x in set(lst):
                    cont[x] += 1
        c["sinais"] = [[s, n / len(sel) * 100] for s, n in cont.most_common(6)]

    def classifica(chave_c):
        a, b, cb = contrib[chave_c]
        v = cb * 100
        lab = letra[int(km.predict(v.reshape(1, -1))[0])]
        return a, b, v, lab

    # intervalo: resíduo relativo de jan–jun/2026 por cluster (conferido em jul–dez)
    for r in ano:
        if r["sin"]:
            _, _, v, lab = classifica(("ano", r["chave"]))
            r["cl"], r["efeito"] = lab, float(v.sum())
        else:
            r["cl"], r["efeito"] = "S", None
    faixa = {}
    for lab in [c["cluster"] for c in clusters] + ["S"]:
        res = [r["preco"] / (r["p_final"] * r["fipe"]) for r in ano if r["disputada"] and r["cl"] == lab and r["mes"] < "2026-07"]
        if len(res) < 50:
            res = [r["preco"] / (r["p_final"] * r["fipe"]) for r in ano if r["disputada"] and r["mes"] < "2026-07"]
        faixa[lab] = (float(np.percentile(res, 10)), float(np.percentile(res, 90)))
    cob = [faixa[r["cl"]][0] <= r["preco"] / (r["p_final"] * r["fipe"]) <= faixa[r["cl"]][1]
           for r in ano if r["disputada"] and r["mes"] >= "2026-07"]
    log("faixa p10–p90 (calibrada jan–jun): cobre %.1f%% das disputadas de jul–dez (alvo 80%%)" % (np.mean(cob) * 100))
    por_cluster = {}
    for c in [x["cluster"] for x in clusters] + ["S"]:
        sel = [r for r in grupos["todas"] if r["cl"] == c]
        por_cluster[c] = {"disputadas": avalia([r for r in sel if r["disputada"]]), "todas": avalia(sel),
                          "desagio_real": float(np.mean([1 - r["razao"] for r in sel if r["disputada"]]) * 100) if any(r["disputada"] for r in sel) else None}
    for c in clusters:
        pc = por_cluster[c["cluster"]]
        log("  %s %-26s disputadas 2026: %4d, ±10%% %.1f, deságio real %.1f%%" % (
            c["cluster"], c["nome"], pc["disputadas"].get("n", 0), pc["disputadas"].get("dentro10", 0), pc["desagio_real"] or 0))

    # importância por permutação de grupos (vendas disputadas de jul–dez/2026, modelo final? não:
    # o modelo de dezembro já viu jul–nov). Usa o modelo treinado até jun.
    m_imp = Modelo(cfg, ex_ok, True).fit([r for r in pool if r["mes"] < "2026-07"], merc)
    imp_rows = [r for r in grupos["disputadas com laudo"] if r["mes"] >= "2026-07"]
    Xi = m_imp.X(imp_rows, merc)
    reais = np.array([r["preco"] for r in imp_rows])
    fip = np.array([r["fipe"] for r in imp_rows])
    base_m = medidas(m_imp.razao(Xi) * fip, reais)
    grupos_var = {"Modelo e versão do carro": ["modelo", "versao", "cod_fipe", "marca", "categoria"],
                  "Idade e km": ["idade", "km", "km_ano", "ano_gap"], "Valor FIPE": ["log_fipe", "fipe_origem"],
                  "Mercado (60 dias) e mês": ["mercado60", "mercado60_n", "mes_ano"],
                  "Vendedor e canal": ["vendedor", "canal"], "UF do pátio": ["uf"],
                  "Acabamento": ["cor", "cambio", "combustivel", "carroceria", "portas"],
                  "Evento": ["ev_dias", "ev_dow", "ev_hora", "ev_carros", "ev_mesmo"],
                  "Histórico do anúncio": ["publicacoes_antes", "dias_cadastro"],
                  "Texto do anúncio": [c for c in Xi.columns if c.startswith("tx:")] + ["texto_len"],
                  "Vistoriadora e leitura": ["vist", "fonte"], "Base": ["base"]}
    for b in BLOCOS:
        grupos_var["Laudo: " + b] = COLS_BLOCO[b]
    imp = []
    for g, cs in grupos_var.items():
        cs = [c for c in cs if c in Xi]
        if not cs:
            continue
        Xp = Xi.copy()
        perm = np.random.default_rng(SEMENTE).permutation(len(Xp))
        for c in cs:
            Xp[c] = Xp[c].values[perm]
        m = medidas(m_imp.razao(Xp) * fip, reais)
        imp.append({"grupo": g, "perda_dentro10": base_m["dentro10"] - m["dentro10"],
                    "aumento_erro_medio": m["erro_medio"] - base_m["erro_medio"]})
    imp.sort(key=lambda d: -d["aumento_erro_medio"])
    log("importância (permutação, jul–dez/2026, modelo até jun): " + "; ".join(
        "%s +%.2f" % (d["grupo"], d["aumento_erro_medio"]) for d in imp[:10]))

    # 4) estoque
    est_out = []
    Xv = final_v.X([r for r in est if not r["sin"]], merc) if any(not r["sin"] for r in est) else None
    pv_sem = dict(zip([r["chave"] for r in est if not r["sin"]], final_v.razao(Xv))) if Xv is not None else {}
    for r in est:
        if r["sin"]:
            a, b, v, lab = classifica(("estoque", r["chave"]))
            des, lim, ef = float(a) * 100, float(b) * 100, float(v.sum())
            pres = presentes(r)
            just = [[bl, float(x), pres.get(bl, [])[:4]] for bl, x in sorted(zip(BLOCOS, v), key=lambda t: -abs(t[1])) if abs(x) >= 0.3][:4]
        else:
            des, lim, ef, lab, just = (1 - float(pv_sem[r["chave"]])) * 100, None, None, "S", []
        lo, hi = faixa[lab]
        sug = r["fipe"] * (1 - des / 100)
        e = r["ex"] or {}
        est_out.append({"b": r["base"], "neg": r["neg"], "vid": r["vid"], "mm": "%s %s" % (r["marca"], r["modelo"]),
                        "ver": e.get("versao") or "", "ano": r["ano_modelo"], "km": r["km"], "fipe": r["fipe"],
                        "vmv": r["vmv"] if r["vmv"] and 0.2 <= r["vmv"] / r["fipe"] <= 1.5 else None,
                        "fim": r["mes"], "des": round(des, 2), "sug": round(sug), "lo": round(sug * lo), "hi": round(sug * hi),
                        "limpo": None if lim is None else round(lim, 2), "ef": None if ef is None else round(ef, 2),
                        "cl": lab, "ver_laudo": r["veredito"], "just": just, "url": r["url"], "cat": r["categoria"]})
    log("estoque: %d veículos com FIPE (%d sem laudo lido)" % (len(est_out), sum(1 for x in est_out if x["cl"] == "S")))

    vendas_out = [[r["base"], r["lojas"], r["cl"], round(r["fipe"]), round(r["preco"]), "%s %s" % (r["marca"], r["modelo"]),
                   r["mes"], round(r["p_final"] * 100, 2), round(r["p_veic"] * 100, 2), round(r["p_ingenuo"] * 100, 2),
                   r["ano_modelo"], None if r["efeito"] is None else round(r["efeito"], 2)] for r in ano]
    out = {"gerado": HOJE.strftime("%Y-%m-%d %H:%M"), "dados_do_banco": ex_ok, "cfg": cfg, "ano": ANO,
           "n_busca": len(grade()),
           "busca": busca_res[:15], "n_treino": len(pool), "treino_de": pool[0]["mes"], "treino_ate": pool[-1]["mes"],
           "avaliacao": aval, "por_mes": por_mes, "por_mes_todas": por_mes_todas, "por_base": por_base,
           "por_lojas": por_lojas, "por_cluster": por_cluster, "faixa": faixa,
           "cobertura_faixa": float(np.mean(cob)) * 100, "importancia": imp, "importancia_base": base_m,
           "clusters": clusters, "silhueta": float(sil), "blocos": BLOCOS,
           "blocos_conteudo": {b: [NOME_COL.get(c, c) for c in COLS_BLOCO[b]] for b in BLOCOS},
           "estoque": est_out, "vendas": vendas_out,
           "vendas_cols": ["base", "lojas", "cluster", "fipe", "venda", "modelo", "mes", "razao_prevista",
                           "razao_sem_laudo", "razao_ingenua", "ano_modelo", "efeito_laudo"]}
    json.dump(out, open(os.path.join(DADOS, "modelo.json"), "w", encoding="utf-8"), ensure_ascii=False)
    log("ok dados/modelo.json em %.0f s" % (dt.datetime.now() - t0).total_seconds())
    open(os.path.join(DADOS, "modelo.log"), "w", encoding="utf-8").write("\n".join(LOG) + "\n")


if __name__ == "__main__":
    main()
