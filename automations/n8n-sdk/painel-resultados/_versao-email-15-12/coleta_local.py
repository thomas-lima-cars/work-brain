# -*- coding: utf-8 -*-
"""Roda o Painel de Resultados local, sem n8n: anexo -> Juntar Respostas -> Montar Consultas -> banco.

    python coleta_local.py [anexo.xlsx] [--recebido "aaaa-mm-dd hh:mm"]   -> grava dados-local.json

Faz o papel dos nós de leitura do n8n:
  - Ler Resposta / Ler Contraproposta: as abas do anexo como o Extract from File entrega
    (um objeto por linha, chave = texto do cabeçalho, célula vazia fora);
  - Dados do E-mail: nome do arquivo e data de recebimento;
  - Ler Acumulado: dados/acumulado.json, se existir (e regrava no fim, como o n8n faria);
  - MCP Consultas: executa o SQL EXATO do Montar Consultas pela conexão direta (VPN), no formato do MCP;
  - Ler Carteira: a cópia do carteira-comercial.json que o OneDrive sincroniza.

Tudo com dado real de loja: dados-local.json e dados/ ficam fora do git.
"""
import argparse
import datetime as dt
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import openpyxl

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parents[1] / "bancos"))
from conexao import conectar  # noqa: E402
from consulta import validar  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

CARTEIRA = Path.home() / "AUTOMAKERS INTERMEDIACOES E NEGOCIOS LTDA" / "N8N - Acompanhamento financeiro" / "_dados" / "carteira-comercial.json"
ACUMULADO = AQUI / "dados" / "acumulado.json"

ap = argparse.ArgumentParser()
ap.add_argument("anexo", nargs="?", default=str(AQUI / "dados" / "entrada" / "Resultado cars2you 09-12.xlsx"))
ap.add_argument("--recebido", help="data do e-mail; padrao: data de modificacao do arquivo")
ap.add_argument("--sem-acumulado", action="store_true", help="ignora dados/acumulado.json e nao regrava")
args = ap.parse_args()
anexo = Path(args.anexo)


def celula(v):
    if isinstance(v, dt.datetime):
        return v.strftime("%Y-%m-%d")
    return v


def aba(ws):
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return []
    cab = [str(c) if c is not None else "" for c in rows[0]]
    saida = []
    for r in rows[1:]:
        o = {cab[i]: celula(v) for i, v in enumerate(r) if i < len(cab) and cab[i] and v not in (None, "")}
        if o:
            saida.append({"json": o})
    return saida


wb = openpyxl.load_workbook(anexo, data_only=True)
abas = wb.worksheets
contra = next((w for w in abas if "CONTRA" in w.title.upper()), None)
resposta = next((w for w in abas if w is not contra), None)
recebido = args.recebido or dt.datetime.fromtimestamp(anexo.stat().st_mtime).strftime("%Y-%m-%d %H:%M")
nos = {
    "Ler Resposta": aba(resposta) if resposta else [],
    "Ler Contraproposta": aba(contra) if contra else [],
    "Dados do E-mail": [{"json": {"arquivo": anexo.name, "recebido_em": recebido, "assunto": ""}}],
    "Ler Acumulado": ([{"json": json.loads(ACUMULADO.read_text(encoding="utf-8"))}]
                      if ACUMULADO.exists() and not args.sem_acumulado else []),
}


def roda_no(arquivo, entrada):
    p = subprocess.run(["node", "-e",
                        "const {roda}=require('./_roda_no');const nos=JSON.parse(require('fs').readFileSync(0,'utf8'));"
                        "process.stdout.write(JSON.stringify(roda(process.argv[1],nos)))", arquivo],
                       input=json.dumps(entrada, ensure_ascii=False, default=str), cwd=AQUI,
                       capture_output=True, text=True, encoding="utf-8")
    if p.returncode:
        sys.exit("%s falhou:\n%s" % (arquivo, p.stderr[-2000:]))
    return json.loads(p.stdout)


juntar = roda_no("juntar-respostas.js", nos)
r = juntar[0]["json"]["resumo"]
print("Juntar Respostas: %(arquivo)s · resposta %(resposta)s · contraproposta %(contraproposta)s · "
      "%(anuncios)s anuncios no acumulado · reprocessado=%(reprocessado)s" % r)
for a in r["avisos"]:
    print("  aviso:", a)
nos["Juntar Respostas"] = juntar
consultas = roda_no("montar-consultas.js", nos)

cx = conectar("cars2you")
respostas = []
for it in consultas:
    q = it["json"]
    sql = validar(q["sql"])
    t0 = time.time()
    cur = cx.cursor()
    cur.execute(sql)
    cols = [c[0] for c in cur.description]
    rows = [list(x) for x in cur.fetchall()]
    cur.close()
    linhas = rows[0][1]
    print("%-8s total=%-5s pacote=%7.1f KB  sql=%5.1f KB  %5.2fs" %
          (q["queryName"], rows[0][0], len((linhas or "").encode("utf-8")) / 1024, len(sql) / 1024, time.time() - t0))
    respostas.append({"json": {"structuredContent": {"columns": cols, "rows": rows}}})
cx.close()

carteira = json.loads(CARTEIRA.read_text(encoding="utf-8"))
print("carteira: %s · %d CNPJ" % (carteira["gerado_em"], len(carteira["cnpj"])))

if not args.sem_acumulado:
    ACUMULADO.write_text(json.dumps(juntar[0]["json"]["acumulado"], ensure_ascii=False, indent=1), encoding="utf-8")
destino = AQUI / "dados-local.json"
destino.write_text(json.dumps({"Juntar Respostas": juntar, "Montar Consultas": consultas, "MCP Consultas": respostas,
                               "Ler Carteira": [{"json": carteira}]}, ensure_ascii=False, default=str), encoding="utf-8")
print("gravado:", destino.name)
