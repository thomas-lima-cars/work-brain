# -*- coding: utf-8 -*-
"""Monta o envio ao n8n: as operacoes do update_workflow, em arquivos.

    python monta_envio.py      (depois do _enxuga.js, do _divide.js e do build_wf.py)

Envio de 01/12 (noite): os consultores da carteira comercial na aba Clientes
(o grafico por consultor, a rosca da carteira e o filtro). Sem mudanca de
estrutura; seis nos:

    n8n/_envio/ops-1-montar-consultas.json  o jsCode do Montar Consultas (os CNPJ da carteira no cli_lojas)
    n8n/_envio/ops-2-pecas-tema.json        o jsCode da Pecas do Tema (o CSS dos consultores e da rosca)
    n8n/_envio/ops-3-pecas-pagina.json      o jsCode da Pecas da Pagina (1a metade do APP)
    n8n/_envio/ops-4-pecas-pagina-2.json    o jsCode da Pecas da Pagina 2 (2a metade do APP)
    n8n/_envio/ops-5-pecas-texto.json       o jsCode da Pecas do Texto (calculaCli, glossario e CORPO)
    n8n/_envio/ops-6-montar-painel-n8n.json o jsCode do Montar Painel (o CNPJ vira o consultor)

Depois: get_workflow_details salvo em arquivo e _confere_n8n.py (md5 dos 8
nos Code). Voltar atras: restore_workflow_version para a d08d5d8c.

O envio de 01/12 (tarde, o clique no dia) esta no commit desta sessao.
O envio de 01/12 (manha, a aba Clientes, com a Pecas da Pagina 2) esta no commit desta sessao.
O envio de 30/11 esta no commit ac68e95.
O envio de 27/11 esta no commit 7231ca1.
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
js = lambda f: (N8N / f).read_text(encoding="utf-8").replace(chr(13) + chr(10), chr(10))  # noqa: E731

for velho in ENVIO.glob("ops-*.json"):
    velho.unlink()
arquivos = []
NOS = [("Montar Consultas", "montar-consultas.js"), ("Peças do Tema", "pecas-tema.js"), ("Peças da Página", "pecas-pagina.js"),
       ("Peças da Página 2", "pecas-pagina-2.js"), ("Peças do Texto", "pecas-texto.js"), ("Montar Painel", "montar-painel-n8n.js")]
for i, (no, f) in enumerate(NOS, start=1):
    arquivos.append(("ops-%d-%s.json" % (i, f[:-3]), [{"type": "setNodeParameter", "nodeName": no, "path": "/jsCode", "value": js(f)}]))
for nome, ops in arquivos:
    t = json.dumps(ops, ensure_ascii=False)
    (ENVIO / nome).write_text(t, encoding="utf-8", newline=chr(10))
    print("%-34s %3d operação(ões) · %6.1f KB" % (nome, len(ops), len(t.encode("utf-8")) / 1024))
