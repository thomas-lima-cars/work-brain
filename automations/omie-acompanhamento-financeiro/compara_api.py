"""Confere o arquivo da API contra o Excel da raspagem, titulo a titulo. So imprime agregados."""
import glob
import sys
from collections import Counter, defaultdict

from openpyxl import load_workbook

import gerar_dashboard as gd

sys.stdout.reconfigure(encoding="utf-8")
CAMPOS = {"situacao": 0, "ult_receb": 6, "valor": 7, "recebido": 12, "a_receber": 13, "categoria": 14,
          "vendedor": 16, "boleto": 19, "venc": 22, "cliente": 25, "cnpj": 26, "tags": 29, "inclusao": 31}


def ler(p):
    ws = load_workbook(p, read_only=True).active
    return [r for r in ws.iter_rows(min_row=4, values_only=True) if r and r[0] and r[31].year >= gd.ANO_MIN]


def n(v):
    v = getattr(v, "date", lambda: v)()
    if v is None or str(v).strip() in ("", "None"):
        return ""
    return round(v, 2) if isinstance(v, (int, float)) else " ".join(str(v).split())


def chave(r):
    return (n(r[1]), r[31].strftime("%Y%m%d%H%M"), n(r[7]), n(r[22]), n(r[26]))


velho = ler(sys.argv[1] if len(sys.argv) > 1 else sorted(glob.glob("downloads/contas_a_receber_todas_*.xlsx"))[-1])
novo = ler(sys.argv[2] if len(sys.argv) > 2 else sorted(glob.glob("downloads/api_contas_a_receber_*.xlsx"))[-1])
grupos = defaultdict(lambda: ([], []))
for lado, base in enumerate((velho, novo)):
    for r in base:
        grupos[chave(r)][lado].append(r)
pares = [(a, b) for x, y in grupos.values() for a, b in zip(sorted(x, key=str), sorted(y, key=str))]
print(f"Excel {len(velho)} | API {len(novo)} | casados {len(pares)}")
for nome, i in CAMPOS.items():
    dif = [(n(a[i]), n(b[i])) for a, b in pares if n(a[i]) != n(b[i])]
    ex = Counter(dif).most_common(4) if nome in ("situacao", "categoria") else ""
    print(f"  {nome:10} diferentes: {len(dif)} {ex}")
