# -*- coding: utf-8 -*-
"""Imita os dois Extract from File do workflow com os anexos reais, para a prova-real.js.

    python exporta_planilhas.py   -> grava dados/planilhas-extract.json

Para cada anexo (o da LM de 09/12 e os sete de 14/12):
  - "planilha": a 1ª aba como o Ler Planilha devolve (Header Row desligado, valor cru):
    uma lista por linha, data como número serial do Excel, texto como texto;
  - "contra": a aba CONTRAPROPOSTA como o Ler Contraproposta devolve (cabeçalho na linha 1,
    valor cru), ou null quando a aba não existe (no n8n, item de erro).
A hora de chegada é a do e-mail na caixa Power BI/Automações (a dos de 14/12 é aproximada:
a Thais encaminhou entre 16h53 e 16h56). Dado de comprador: a saída fica em dados/, fora do git.
"""
import datetime as dt
import json
import sys
from pathlib import Path

import openpyxl

AQUI = Path(__file__).resolve().parent
ENT = AQUI / "dados" / "entrada"
SAIDA = AQUI / "dados" / "planilhas-extract.json"

ANEXOS = [  # (arquivo, recebido_em, assunto do e-mail)
    ("Resultado cars2you 09-12.xlsx", "2026-12-09 15:50", "Resultado LM 09/12"),
    ("2026-12-14/Resultado C6 lojistas - 11.12.26_Vendidos.xlsx", "2026-12-14 16:53", "ENC: C6"),
    ("2026-12-14/Resultado_C2Y_1212.xlsx", "2026-12-14 16:54", "ENC: VWFS leves"),
    ("2026-12-14/Resultado Parcial Banco VWFS leves 12.12.26.xlsx", "2026-12-14 16:54", "ENC: VWFS leves"),
    ("2026-12-14/Resultado_t2y_1212.xlsx", "2026-12-14 16:55", "ENC: VWFS pesados"),
    ("2026-12-14/Resultado final Banco VWFS_Trucks2you 12.12.26.xlsx", "2026-12-14 16:55", "ENC: VWFS pesados"),
    ("2026-12-14/Resultado Banco do Brasil 11.12.26.xlsx", "2026-12-14 16:56", "ENC: BB"),
    ("2026-12-14/Evento Mercado Pago 10.12.26.xlsx", "2026-12-14 16:56", "ENC: Mercado Pago"),
]
BASE = dt.datetime(1899, 12, 30)


def cru(v):
    if isinstance(v, dt.datetime):
        return (v - BASE).total_seconds() / 86400
    if isinstance(v, dt.date):
        return (dt.datetime(v.year, v.month, v.day) - BASE).days
    return v


saida = []
for nome, recebido, assunto in ANEXOS:
    wb = openpyxl.load_workbook(ENT / nome, data_only=True)
    ws = wb.worksheets[0]
    linhas = []
    for r in ws.iter_rows(values_only=True):
        l = [cru(c) for c in r]
        while l and l[-1] is None:
            l.pop()
        if any(c not in (None, "") for c in l):
            linhas.append(l)
    contra = None
    if "CONTRAPROPOSTA" in wb.sheetnames:
        rows = [list(r) for r in wb["CONTRAPROPOSTA"].iter_rows(values_only=True)]
        cab = rows[0]
        contra = []
        for r in rows[1:]:
            o = {str(c): cru(v) for c, v in zip(cab, r) if c is not None and v is not None}
            if o:
                contra.append(o)
    saida.append({"arquivo": Path(nome).name, "recebido_em": recebido, "assunto": assunto, "planilha": linhas, "contra": contra})

SAIDA.write_text(json.dumps(saida, ensure_ascii=False, default=str), encoding="utf-8")
try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass
for a in saida:
    print(f"{a['arquivo']}: {len(a['planilha'])} linhas" + (f", CONTRAPROPOSTA {len(a['contra'])}" if a["contra"] is not None else ""))
print("->", SAIDA.relative_to(AQUI))
