"""Fase 1 do estudo de conservacao: laudo em PDF -> texto, para todas as vendas elegiveis.

    python automations/precificacao/conservacao/fase1_coleta.py                  # as duas bases
    python automations/precificacao/conservacao/fase1_coleta.py --base dealers --limite 40
    python automations/precificacao/conservacao/fase1_coleta.py --resumo         # so conta o indice

Entrada: dados/fase0-<base>.json (os elegiveis da Fase 0: vendas disputadas de
leves com laudo). Saida, fora do git:
  dados/textos/<base>/<veiculo_id>.txt   texto do pdftotext -layout
  dados/fase1-<base>.csv                 uma linha por tentativa (a ultima vale)

Retomavel: veiculo com status ok ou sem-texto no indice nao e baixado de novo;
erro e tentado outra vez. O PDF vai para um arquivo temporario e e APAGADO logo
depois da extracao. Texto ja lido em 14/10 (../laudos/textos-vendas/) e
reaproveitado: um laudo por veiculo (dominios.md), entao e o mesmo arquivo.

Status: ok (> 200 caracteres uteis) | reuso (texto de 14/10) | sem-texto (escaneado: vai para o OCR) |
nao-pdf | sem-link | erro-<tipo>.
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
import threading
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed

AQUI = os.path.dirname(os.path.abspath(__file__))
DADOS = os.path.join(AQUI, "dados")
ANTIGOS = os.path.join(AQUI, "..", "laudos", "textos-vendas")


# pdftotext vem com o Git for Windows (mingw64in), que esta no PATH do terminal mas nao no da tarefa
# agendada: em 07/12/2026 os 648 laudos novos da rodada agendada deram FileNotFoundError
PDFTOTEXT = shutil.which("pdftotext") or next(
    (p for p in (os.path.join(os.environ.get(v, ""), "Git", "mingw64", "bin", "pdftotext.exe")
                 for v in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA")) if os.path.exists(p)), "pdftotext")


def _arg(nome, padrao=None):
    return sys.argv[sys.argv.index(nome) + 1] if nome in sys.argv else padrao


BASES = [_arg("--base")] if _arg("--base") else ["cars2you", "dealers"]
LIMITE = int(_arg("--limite", 0))
THREADS = int(_arg("--threads", 8))
# --entrada alvo: le dados/alvo-<base>.json (clusters_dados.py) e grava fase1-alvo-<base>.csv;
# veiculo que a coleta da Fase 1 ja leu (ou mandou para o OCR) nao e baixado de novo
ENTRADA = _arg("--entrada", "")


def arq_entrada(base):
    return os.path.join(DADOS, "%s-%s.json" % (ENTRADA or "fase0", base))


def arq_indice(base, entrada=None):
    e = ENTRADA if entrada is None else entrada
    return os.path.join(DADOS, ("fase1-%s-%s.csv" % (e, base)) if e else "fase1-%s.csv" % base)
MIN_TEXTO = 200
CAMPOS = ["veiculo_id", "status", "bytes_pdf", "chars", "host", "vistoriadora",
          "segundos", "quando"]

# Vistoriadora pelo nome no texto. Lista de 14/10 (laudos/README.md) mais as que
# aparecerem: o que nao casar fica "(nao identificada)" e a Fase 2 olha a amostra.
VISTORIADORAS = [
    ("Auditec", r"auditec"), ("Alesca", r"alesca"), ("Carvist", r"carvist"),
    ("Plenaver", r"plenaver"), ("Plena Visao", r"plena ?visao"),
    ("Auto 100%", r"auto ?100 ?%"), ("Natus", r"natus"),
    ("Supervisao", r"supervisao vistori"), ("Dekra", r"dekra"),
    ("Vistoriadora Brasil", r"vistoriadora brasil"), ("Cautelar SP", r"cautelar ?sp"),
]


def sem_acento(t):
    return unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()


def vistoriadora(texto):
    t = sem_acento(texto[:20000])
    for nome, pad in VISTORIADORAS:
        if re.search(pad, t):
            return nome
    return "(nao identificada)"


def ja_feitos(indice):
    feitos = {}
    if os.path.exists(indice):
        with open(indice, encoding="utf-8", newline="") as fh:
            for r in csv.DictReader(fh):
                feitos[r["veiculo_id"]] = r
    return feitos


def baixa_e_extrai(base, l):
    vid = str(l["veiculo_id"])
    destino = os.path.join(DADOS, "textos", base, vid + ".txt")
    url = l.get("url")
    host = urllib.parse.urlparse(url).netloc if url else ""
    t0 = time.time()
    linha = {"veiculo_id": vid, "host": host, "bytes_pdf": 0, "chars": 0,
             "vistoriadora": "", "quando": dt.datetime.now().isoformat(timespec="seconds")}
    antigo = os.path.join(ANTIGOS, base, vid + ".txt")
    if os.path.exists(antigo) and os.path.getsize(antigo) > 0:
        shutil.copyfile(antigo, destino)
        texto = open(destino, encoding="utf-8", errors="replace").read()
        uteis = len(re.sub(r"\s", "", texto))
        linha.update(status="reuso" if uteis > MIN_TEXTO else "sem-texto",
                     chars=uteis, vistoriadora=vistoriadora(texto),
                     segundos=0, bytes_pdf=-1)
        return linha
    if not url:
        linha.update(status="sem-link", segundos=0)
        return linha
    if l.get("extensao") != "pdf":
        linha.update(status="nao-pdf", segundos=0)
        return linha
    fd, tmp = tempfile.mkstemp(suffix=".pdf")
    os.close(fd)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=180) as r, open(tmp, "wb") as out:
            shutil.copyfileobj(r, out, 1 << 20)
        linha["bytes_pdf"] = os.path.getsize(tmp)
        p = subprocess.run([PDFTOTEXT, "-layout", "-enc", "UTF-8", tmp, destino + ".part"],
                           capture_output=True, timeout=300)
        if p.returncode != 0 or not os.path.exists(destino + ".part"):
            linha.update(status="erro-pdftotext", segundos=round(time.time() - t0, 1))
            return linha
        os.replace(destino + ".part", destino)
        texto = open(destino, encoding="utf-8", errors="replace").read()
        # so espaco e quebra de pagina = escaneado
        uteis = len(re.sub(r"\s", "", texto))
        linha.update(status="ok" if uteis > MIN_TEXTO else "sem-texto", chars=uteis,
                     vistoriadora=vistoriadora(texto) if uteis > MIN_TEXTO else "")
    except urllib.error.HTTPError as e:
        linha["status"] = "erro-http-%s" % e.code
    except Exception as e:  # noqa: BLE001
        linha["status"] = "erro-" + type(e).__name__
    finally:
        try:
            os.remove(tmp)
        except OSError:
            pass
        for resto in (destino + ".part",):
            if os.path.exists(resto):
                os.remove(resto)
    linha["segundos"] = round(time.time() - t0, 1)
    return linha


def coleta(base):
    elegiveis = json.load(open(arq_entrada(base), encoding="utf-8"))["elegiveis"]
    os.makedirs(os.path.join(DADOS, "textos", base), exist_ok=True)
    indice = arq_indice(base)
    feitos = ja_feitos(indice)
    if ENTRADA:
        for v, r in ja_feitos(arq_indice(base, "")).items():
            feitos.setdefault(v, r)
    # pronto: lido, reaproveitado, na fila do OCR ou ja lido pelo OCR. "sem-link" so fica de fora
    # quando a entrada continua sem link (o laudo do estoque costuma chegar depois; 03/12)
    fila = [l for l in elegiveis
            if feitos.get(str(l["veiculo_id"]), {}).get("status") not in
            ("ok", "reuso", "sem-texto", "nao-pdf", "ocr", "ocr-vazio")
            and not (feitos.get(str(l["veiculo_id"]), {}).get("status") == "sem-link" and not l.get("url"))]
    if LIMITE:
        fila = fila[:LIMITE]
    print("%s: %d elegiveis, %d no indice, %d na fila" % (
        base, len(elegiveis), len(feitos), len(fila)), flush=True)
    novo = not os.path.exists(indice)
    trava = threading.Lock()
    cont, mb, t0 = Counter(), 0.0, time.time()
    with open(indice, "a", encoding="utf-8", newline="") as fh, \
            ThreadPoolExecutor(THREADS) as ex:
        w = csv.DictWriter(fh, CAMPOS)
        if novo:
            w.writeheader()
        futuros = [ex.submit(baixa_e_extrai, base, l) for l in fila]
        for i, f in enumerate(as_completed(futuros), 1):
            r = f.result()
            with trava:
                w.writerow(r)
                fh.flush()
            cont[r["status"]] += 1
            mb += max(r["bytes_pdf"], 0) / 1e6
            if i % 200 == 0 or i == len(futuros):
                seg = time.time() - t0
                print("  %s %d/%d  %.0f MB  %.0f s  (%.1f/s)  %s" % (
                    base, i, len(futuros), mb, seg, i / seg, dict(cont)), flush=True)
    return cont


def resumo(base):
    feitos = ja_feitos(arq_indice(base))
    st = Counter(r["status"] for r in feitos.values())
    vi = Counter(r["vistoriadora"] for r in feitos.values() if r["status"] in ("ok", "reuso"))
    host_sem = Counter(r["host"] for r in feitos.values() if r["status"] == "sem-texto")
    host_ok = Counter(r["host"] for r in feitos.values() if r["status"] == "ok")
    print("\n=== %s: %d no indice ===" % (base, len(feitos)))
    print("status:", st.most_common())
    print("vistoriadora (ok):", vi.most_common())
    print("sem-texto por host:", host_sem.most_common(), " ok por host:", host_ok.most_common())


if __name__ == "__main__":
    if "--resumo" not in sys.argv:
        for b in BASES:
            coleta(b)
    for b in BASES:
        resumo(b)
