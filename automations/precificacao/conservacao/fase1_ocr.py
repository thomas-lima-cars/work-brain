"""Fase 1b: OCR dos laudos escaneados (status sem-texto da fase1_coleta.py).

    python automations/precificacao/conservacao/fase1_ocr.py
    python automations/precificacao/conservacao/fase1_ocr.py --base dealers --limite 20

Baixa o PDF de novo (a coleta apagou), em lotes, e passa cada lote pelo
ocr-pdf.ps1 (OCR do Windows, pt-BR). O texto substitui o vazio em
dados/textos/<base>/<id>.txt e o indice ganha uma linha com status
ocr (> 200 caracteres uteis) ou ocr-vazio. A ultima linha do indice vale.

O texto do OCR NAO tem o layout do pdftotext: rotulo e valor podem cair em
linhas separadas. A Fase 2 audita os indicadores do OCR a parte.
"""
import csv
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from fase1_coleta import (CAMPOS, DADOS, MIN_TEXTO, arq_entrada, arq_indice,  # noqa: E402
                          ja_feitos, vistoriadora)  # noqa: E402


def _arg(nome, padrao=None):
    return sys.argv[sys.argv.index(nome) + 1] if nome in sys.argv else padrao


BASES = [_arg("--base")] if _arg("--base") else ["cars2you", "dealers"]
LIMITE = int(_arg("--limite", 0))
LOTE = 40
PS1 = os.path.join(AQUI, "ocr-pdf.ps1")


def baixa(url, destino):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=180) as r, open(destino, "wb") as o:
            shutil.copyfileobj(r, o, 1 << 20)
        return os.path.getsize(destino)
    except Exception:  # noqa: BLE001
        return 0


def ocr(base):
    urls = {str(l["veiculo_id"]): l["url"] for l in json.load(
        open(arq_entrada(base), encoding="utf-8"))["elegiveis"]}
    indice = arq_indice(base)
    fila = [v for v, r in ja_feitos(indice).items() if r["status"] == "sem-texto" and v in urls]
    if LIMITE:
        fila = fila[:LIMITE]
    print("%s: %d escaneados na fila" % (base, len(fila)), flush=True)
    saida = os.path.join(DADOS, "textos", base)
    cont, t0 = Counter(), time.time()
    for i in range(0, len(fila), LOTE):
        lote = fila[i:i + LOTE]
        tmp = tempfile.mkdtemp(prefix="ocr-")
        try:
            with ThreadPoolExecutor(8) as ex:
                tam = dict(zip(lote, ex.map(
                    lambda v: baixa(urls[v], os.path.join(tmp, v + ".pdf")), lote)))
            p = subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass",
                                "-File", PS1, "-Entrada", tmp, "-Saida", saida],
                               capture_output=True, text=True, encoding="utf-8",
                               errors="replace", timeout=3600)
            res = {}
            for ln in p.stdout.splitlines():
                partes = ln.split("\t")
                if len(partes) >= 2:
                    res[partes[1]] = partes[0]
            with open(indice, "a", encoding="utf-8", newline="") as fh:
                w = csv.DictWriter(fh, CAMPOS)
                for v in lote:
                    linha = {"veiculo_id": v, "host": "", "bytes_pdf": tam.get(v, 0),
                             "chars": 0, "vistoriadora": "", "segundos": "",
                             "quando": dt.datetime.now().isoformat(timespec="seconds")}
                    arq = os.path.join(saida, v + ".txt")
                    if res.get(v) == "ok" and os.path.exists(arq):
                        texto = open(arq, encoding="utf-8", errors="replace").read()
                        uteis = len(re.sub(r"\s", "", texto))
                        linha.update(status="ocr" if uteis > MIN_TEXTO else "ocr-vazio",
                                     chars=uteis, vistoriadora=vistoriadora(texto))
                    else:
                        linha["status"] = "ocr-erro" if tam.get(v) else "ocr-erro-download"
                    cont[linha["status"]] += 1
                    w.writerow(linha)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        seg = time.time() - t0
        print("  %s %d/%d  %.0f s  %s" % (base, min(i + LOTE, len(fila)), len(fila), seg,
                                         dict(cont)), flush=True)
    return cont


if __name__ == "__main__":
    for b in BASES:
        ocr(b)
