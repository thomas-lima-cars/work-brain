"""Le os textos dos laudos com os dicionarios (laudo_sinais + laudo_itens).

    python automations/precificacao/conservacao/clusters_sinais.py

Para cada veiculo de dados/clusters-base-<base>.json (treino, vendas do ano e
estoque) que tem texto em dados/textos/<base>/<id>.txt, grava em
dados/sinais-<base>.json:
  {veiculo_id: {"t": tamanho do texto, "leg": legivel?, "s": [sinais],
                "lat": pecas de lataria, "i": {item: estado}, "d": [sinais descartados],
                "lok": pecas de lataria citadas sem dano, "fonte": pdf|ocr, "vist": vistoriadora}}
"d" e "lok" sao o estado DESCARTADO da cascata (estados_laudo.py).
Cache pelo tamanho do arquivo: texto que nao mudou nao e lido de novo (o OCR
troca o texto vazio pelo lido, e o tamanho muda).
"""
import csv
import json
import os
import sys
from multiprocessing import Pool

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, ".."))
import laudo_itens  # noqa: E402
import laudo_sinais  # noqa: E402
sys.path.insert(0, AQUI)
import estados_laudo  # noqa: E402

DADOS = os.path.join(AQUI, "dados")


def le(arg):
    vid, arq = arg
    texto = open(arq, encoding="utf-8", errors="replace").read()
    s = laudo_sinais.ler(texto)
    it = laudo_itens.ler(texto) or {}
    d = estados_laudo.ler(texto, s["sinais"])
    return vid, {"t": os.path.getsize(arq), "leg": s["legivel"], "s": sorted(s["sinais"]),
                 "lat": s["lataria"], "i": {k: v[0] for k, v in it.items()},
                 "d": sorted(d["d"]), "lok": d["lok"]}


def indice(base):
    out = {}
    for nome in ("fase1-%s.csv" % base, "fase1-alvo-%s.csv" % base):
        p = os.path.join(DADOS, nome)
        if os.path.exists(p):
            with open(p, encoding="utf-8", newline="") as fh:
                for r in csv.DictReader(fh):
                    out[r["veiculo_id"]] = r
    return out


def roda(base):
    b = json.load(open(os.path.join(DADOS, "clusters-base-%s.json" % base), encoding="utf-8"))
    vids = {str(l["veiculo_id"]) for k in ("treino", "vendas_ano", "estoque") for l in b[k]}
    saida = os.path.join(DADOS, "sinais-%s.json" % base)
    cache = json.load(open(saida, encoding="utf-8")) if os.path.exists(saida) else {}
    pasta = os.path.join(DADOS, "textos", base)
    fila = []
    for v in vids:
        arq = os.path.join(pasta, v + ".txt")
        if os.path.exists(arq) and (cache.get(v, {}).get("t") != os.path.getsize(arq)
                                    or "d" not in cache[v]):
            fila.append((v, arq))
    with Pool(max(os.cpu_count() - 2, 2)) as p:
        for v, r in p.imap_unordered(le, fila, chunksize=50):
            cache[v] = r
    idx = indice(base)
    for v, r in cache.items():
        st = idx.get(v, {}).get("status", "")
        r["fonte"] = "ocr" if st.startswith("ocr") else "pdf"
        r["vist"] = idx.get(v, {}).get("vistoriadora", "") or "(nao identificada)"
    json.dump(cache, open(saida, "w", encoding="utf-8"), ensure_ascii=False)
    print("%s: %d veiculos, %d com texto (%d lidos agora), %d legiveis"
          % (base, len(vids), len(cache), len(fila), sum(1 for r in cache.values() if r["leg"])),
          flush=True)


if __name__ == "__main__":
    for b in ("cars2you", "dealers"):
        roda(b)
