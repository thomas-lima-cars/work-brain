# -*- coding: utf-8 -*-
"""Monta o envio ao n8n: as operacoes do update_workflow, em arquivos.

    python monta_envio.py      (depois do _enxuga.js, do _divide.js e do build_wf.py)

Envio de 30/11 (os testes fora e os veiculos que faltam para a meta). Os tres
nos do Montar Painel estavam no teto, e entra um QUARTO, a Pecas do Texto (o
glossario e os textos dos avisos), entre a Pecas da Pagina e o Ler Carteira:

    n8n/_envio/ops-1-estrutura.json         tira Pecas da Pagina -> Ler Carteira, poe a
                                            Pecas do Texto (com o jsCode, ~16 KB) e religa
    n8n/_envio/ops-2-montar-consultas.json  o jsCode do Montar Consultas (~24 KB)
    n8n/_envio/ops-3-pecas-tema.json        o jsCode da Pecas do Tema (~42 KB, agora com a calculaVeicMes)
    n8n/_envio/ops-4-pecas-pagina.json      o jsCode da Pecas da Pagina (~56 KB)
    n8n/_envio/ops-5-montar-painel-n8n.json o jsCode do Montar Painel (~57 KB)

Cada arquivo e o "operations" de UM update_workflow (o n8n grava no
rascunho; a versao ativa segue rodando ate o publish_workflow). Os cinco vao
antes de publicar: o Montar Painel novo le a Pecas do Texto e o VEIC do Tema.
Depois: get_workflow_details salvo em arquivo e _confere_n8n.py (md5 dos 7
nos Code). Voltar atras: restore_workflow_version para a a5f6f596.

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
ESTRUTURA = [
    {"type": "removeConnection", "source": "Peças da Página", "target": "Ler Carteira"},
    {"type": "addNode", "node": {"name": "Peças do Texto", "type": "n8n-nodes-base.code", "typeVersion": 2,
                                 "position": [560, 0],
                                 "parameters": {"mode": "runOnceForAllItems", "language": "javaScript",
                                                "jsCode": js("pecas-texto.js")}}},
    {"type": "addConnection", "source": "Peças da Página", "target": "Peças do Texto"},
    {"type": "addConnection", "source": "Peças do Texto", "target": "Ler Carteira"},
]
arquivos = [("ops-1-estrutura.json", ESTRUTURA)]
NOS = [("Montar Consultas", "montar-consultas.js"), ("Peças do Tema", "pecas-tema.js"),
       ("Peças da Página", "pecas-pagina.js"), ("Montar Painel", "montar-painel-n8n.js")]
for i, (no, f) in enumerate(NOS, start=2):
    arquivos.append(("ops-%d-%s.json" % (i, f[:-3]), [{"type": "setNodeParameter", "nodeName": no, "path": "/jsCode", "value": js(f)}]))
for nome, ops in arquivos:
    t = json.dumps(ops, ensure_ascii=False)
    (ENVIO / nome).write_text(t, encoding="utf-8", newline=chr(10))
    print("%-34s %3d operação(ões) · %6.1f KB" % (nome, len(ops), len(t.encode("utf-8")) / 1024))
