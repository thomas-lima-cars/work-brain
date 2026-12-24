"""HTML_TEMPLATE do gerar_dashboard.py -> modelo-painel.html, que o n8n lê do SharePoint.

Mudou o visual no gerador: rode de novo e suba o arquivo em Acompanhamento financeiro/_dados/."""
import sys
from pathlib import Path
AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
import gerar_dashboard as gd  # noqa: E402
assert gd.HTML_TEMPLATE.count("/*__DADOS__*/") == 1
(AQUI / "modelo-painel.html").write_bytes(gd.HTML_TEMPLATE.replace("\r\n", "\n").encode("utf-8"))
print("modelo-painel.html:", len(gd.HTML_TEMPLATE), "caracteres")
