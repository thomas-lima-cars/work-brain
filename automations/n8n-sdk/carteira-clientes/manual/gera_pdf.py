"""manual.html + telas/*.png -> Manual-Carteira-de-Clientes.pdf (Edge). Rodar telas.py antes, se a página mudou."""
import os, pathlib
from playwright.sync_api import sync_playwright
A = pathlib.Path(__file__).resolve().parent
with sync_playwright() as p:
    n = p.chromium.launch(channel='msedge', headless=True); g = n.new_page(); g.goto((A / 'manual.html').as_uri(), wait_until='networkidle')
    assert g.evaluate("[...document.images].every(i => i.naturalWidth)"), 'imagem faltando'
    g.pdf(path=str(A / 'Manual-Carteira-de-Clientes.pdf'), prefer_css_page_size=True, print_background=True, display_header_footer=True, header_template='<span></span>', outline=True, tagged=True,
          footer_template='<div style="width:100%;font:8px Segoe UI;color:#777;padding:0 17mm;display:flex;justify-content:space-between"><span>Carteira de Clientes · Manual de uso</span><span class="pageNumber"></span></div>')
    n.close()
print(os.path.getsize(A / 'Manual-Carteira-de-Clientes.pdf') // 1024, 'KB')
