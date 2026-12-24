"""Apoio da prova: roda no banco (somente leitura, VPN) o SQL que o Preparar Dados montou."""
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "bancos"))
from conexao import conectar  # noqa: E402
from consulta import validar  # noqa: E402
cx = conectar("cars2you")
cur = cx.cursor()
cur.execute(validar(json.load(sys.stdin)))
sys.stdout.buffer.write(json.dumps({"columns": [c[0] for c in cur.description], "rows": [list(r) for r in cur.fetchall()]},
                                   default=str).encode())
