# -*- coding: utf-8 -*-
"""Monta o envio ao n8n: as operacoes do update_workflow, em arquivos.

    python monta_envio.py      (depois do _enxuga.js, do _divide.js e do build_wf.py)

Envio de 27/11, tarde (a venda so no mes em que o evento termina: mes_ev,
mes_dia, mes_lojd e calculaVeicMes). Antes, no mesmo dia: a tabela de veiculos do Mensal nos 12 meses, uma linha
por veiculo e evento: mes_pares, mes_veics e mes_lojas no Montar Consultas;
a calculaVeicMes foi para a Pecas da Pagina): a estrutura do workflow nao
muda. Mudam quatro nos Code:

    n8n/_envio/ops-1-montar-consultas.json  o jsCode do Montar Consultas (~22 KB)
    n8n/_envio/ops-2-pecas-tema.json        o jsCode da Pecas do Tema (~57 KB)
    n8n/_envio/ops-3-pecas-pagina.json      o jsCode da Pecas da Pagina (~56 KB)
    n8n/_envio/ops-4-montar-painel-n8n.json o jsCode do Montar Painel (~56 KB)

Cada arquivo e o "operations" de UM update_workflow (o n8n grava no
rascunho; a versao ativa segue rodando ate o publish_workflow). Depois dos
quatro: get_workflow_details salvo em arquivo e _confere_n8n.py (md5 dos 6
nos Code). Voltar atras: restore_workflow_version para a ea0d18dd.

O envio de 19/11 esta no commit 05a22d7.
O envio de 18/11 (tarde) esta no commit d78920f.
O envio de 17/11 (a estrutura das metas por aba de mes) esta no git, no
commit 8ec533d.
"""
import json
from pathlib import Path

AQUI = Path(__file__).resolve().parent
N8N = AQUI / "n8n"
ENVIO = N8N / "_envio"
ENVIO.mkdir(exist_ok=True)
js = lambda f: (N8N / f).read_text(encoding="utf-8").replace("\r\n", "\n")  # noqa: E731

for velho in ENVIO.glob("ops-*.json"):
    velho.unlink()
NOS = [("Montar Consultas", "montar-consultas.js"), ("Peças do Tema", "pecas-tema.js"),
       ("Peças da Página", "pecas-pagina.js"), ("Montar Painel", "montar-painel-n8n.js")]
for i, (no, f) in enumerate(NOS, start=1):
    ops = [{"type": "setNodeParameter", "nodeName": no, "path": "/jsCode", "value": js(f)}]
    nome = "ops-%d-%s.json" % (i, f[:-3])
    t = json.dumps(ops, ensure_ascii=False)
    (ENVIO / nome).write_text(t, encoding="utf-8", newline="\n")
    print("%-34s %3d operação(ões) · %6.1f KB" % (nome, len(ops), len(t.encode("utf-8")) / 1024))
