# -*- coding: utf-8 -*-
"""Roda o Painel de Resultados local, sem n8n: Montar Consultas -> banco -> dados-local.json.

    python coleta_local.py            -> grava dados-local.json

Desde 16/12 o painel só olha o banco (sem anexo de e-mail). Este script faz o papel dos nós
de leitura do n8n:
  - MCP Consultas: executa o SQL EXATO do Montar Consultas pela conexão direta (VPN), no formato do MCP;
  - Ler Carteira: a cópia do carteira-comercial.json que o OneDrive sincroniza.

Tudo com dado real de loja: dados-local.json fica fora do git.
"""
import json
import subprocess
import sys
import time
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parents[1] / "bancos"))
from conexao import conectar  # noqa: E402
from consulta import validar  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

CARTEIRA = Path.home() / "AUTOMAKERS INTERMEDIACOES E NEGOCIOS LTDA" / "N8N - Acompanhamento financeiro" / "_dados" / "carteira-comercial.json"


def roda_no(arquivo, entrada):
    p = subprocess.run(["node", "-e",
                        "const {roda}=require('./_roda_no');const nos=JSON.parse(require('fs').readFileSync(0,'utf8'));"
                        "process.stdout.write(JSON.stringify(roda(process.argv[1],nos)))", arquivo],
                       input=json.dumps(entrada, ensure_ascii=False, default=str), cwd=AQUI,
                       capture_output=True, text=True, encoding="utf-8")
    if p.returncode:
        sys.exit("%s falhou:\n%s" % (arquivo, p.stderr[-2000:]))
    return json.loads(p.stdout)


consultas = roda_no("montar-consultas.js", {})

cx = conectar("cars2you")
respostas = []
t_total = time.time()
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
    print("%-9s total=%-6s pacote=%7.1f KB  sql=%5.1f KB  %5.2fs" %
          (q["queryName"], rows[0][0], len((linhas or "").encode("utf-8")) / 1024, len(sql) / 1024, time.time() - t0))
    respostas.append({"json": {"structuredContent": {"columns": cols, "rows": rows}}})
cx.close()
print("banco: %.1fs" % (time.time() - t_total))

carteira = json.loads(CARTEIRA.read_text(encoding="utf-8"))
print("carteira: %s · %d CNPJ" % (carteira["gerado_em"], len(carteira["cnpj"])))

destino = AQUI / "dados-local.json"
destino.write_text(json.dumps({"Montar Consultas": consultas, "MCP Consultas": respostas,
                               "Ler Carteira": [{"json": carteira}]}, ensure_ascii=False, default=str), encoding="utf-8")
print("gravado:", destino.name)
