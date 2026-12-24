"""Confere os nós Code do n8n contra os *.js daqui: python confere_n8n.py <arquivo que contém a resposta do get_workflow_details>

Aceita também a transcrição da sessão (.jsonl): usa a última resposta com o workflow."""
import json
import sys
from pathlib import Path
AQUI = Path(__file__).resolve().parent
ID = "XnmifTKgSSgCplLf"
NOS = {"Planejar": "planejar.js", "Chamada": "chamada.js", "Guardar Página": "guardar-pagina.js",
       "Preparar Dados": "preparar-dados.js", "Montar Painel": "montar-painel.js"}
achado = None


def procura(x):
    global achado
    if isinstance(x, dict):
        w = x.get("workflow")
        if isinstance(w, dict) and w.get("id") == ID and w.get("nodes"):
            achado = w
        for v in x.values():
            procura(v)
    elif isinstance(x, list):
        for v in x:
            procura(v)
    elif isinstance(x, str) and '"nodes"' in x and ID in x and x.lstrip().startswith("{"):
        try:
            procura(json.loads(x))
        except ValueError:
            pass


for linha in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines():
    if ID in linha:
        procura(json.loads(linha))
sys.stdout.reconfigure(encoding="utf-8")
if not achado:
    sys.exit("resposta do n8n não encontrada")
ruins = 0
for n in achado["nodes"]:
    if n["name"] in NOS:
        ok = n["parameters"]["jsCode"] == (AQUI / NOS[n["name"]]).read_text(encoding="utf-8")
        ruins += not ok
        print("igual " if ok else "DIFERE", n["name"])
print("versão", achado["versionId"])
sys.exit(1 if ruins else 0)
