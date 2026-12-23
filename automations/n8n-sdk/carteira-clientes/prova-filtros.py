"""Prova, num navegador de verdade, dos filtros cruzados, do histórico da loja e do CSV por conta (23/12).
   ../../omie-acompanhamento-financeiro/.venv/Scripts/python.exe prova-filtros.py [pasta para as telas]
   Só localhost e contas de teste; as tabelas dados/teste-*.json voltam ao que eram no fim. Precisa da Bianca com lojas."""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
TELAS = sys.argv[1] if len(sys.argv) > 1 else None
falhas = []
def prova(n, ok, x=''):
    print(('ok    ' if ok else 'FALHA ') + n + ('' if ok else '  ' + str(x)[:300]))
    if not ok: falhas.append(n)
arqs = [os.path.join(AQUI, 'dados', f) for f in ('teste-tabela.json', 'teste-historico.json')]
copia = {a: open(a, 'rb').read() for a in arqs if os.path.exists(a)}
srv = subprocess.Popen(['node', 'servidor-teste.js', '--porta', '5695'], cwd=AQUI, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(3)
N = '__carteira.filtradas().length'
def tela(g, n):
    if TELAS: g.screenshot(path=os.path.join(TELAS, n + '.png'))
def entra(nav, conta):
    g = nav.new_context(viewport={'width': 1366, 'height': 900}).new_page()
    g.erros = []; g.on('pageerror', lambda e: g.erros.append(str(e)))
    g.goto('http://localhost:5695/webhook/paineis/carteira')
    g.fill('#l-usuario', conta); g.fill('#l-senha', '1234'); g.press('#l-senha', 'Enter')
    g.wait_for_selector('#tab-corpo tr[data-cnpj]', timeout=15000)
    return g
def num(t): return int(t.split('·')[0].strip().replace('.', ''))
try:
    with sync_playwright() as p:
        nav = p.chromium.launch(channel='msedge', headless=True)
        g = entra(nav, 'bianca')
        prova('conta travada: sem o botão de CSV', g.locator('#b-csv').count() == 0)
        prova('conta travada: o consultor não vira filtro', g.locator('#r-cons [data-filtro]').count() == 0)
        g.close()
        g = entra(nav, 'donizeti')
        prova('conta livre: tem o botão de CSV', g.locator('#b-csv').count() == 1)
        total = g.evaluate(N); barras = g.locator('#r-cons li').count()
        b = g.locator('#r-cons [data-valor="Bianca"]'); esperado = num(b.locator('.val').inner_text()); b.click()
        prova('consultor: clicar filtra', g.evaluate(N) == esperado < total, (g.evaluate(N), esperado))
        prova('consultor: os outros seguem no gráfico', g.locator('#r-cons li').count() == barras and g.locator('#r-cons .apagado').count() == barras - 1)
        prova('consultor: o filtro da gaveta acompanha', g.input_value('#f-consultor') == 'Bianca')
        q = g.locator('#r-sit [data-filtro]').first; esperado = num(q.locator('.val').inner_text()); q.click()
        prova('situação: cruza com o consultor', g.evaluate(N) == esperado, (g.evaluate(N), esperado))
        prova('etiquetas dos dois filtros', g.locator('#ativos .ativo').count() == 2)
        tela(g, 'filtros')
        g.locator('#ativos .ativo').first.click(); g.click('#ativos [data-tira="tudo"]')
        prova('limpar solta tudo', g.evaluate(N) == total)
        c = g.locator('#t-calor [data-calor]').first; esperado = num(c.inner_text()); c.click()
        prova('célula prioridade × temperatura filtra', g.evaluate(N) == esperado, (g.evaluate(N), esperado))
        g.locator('#t-calor [data-calor][aria-pressed="true"]').click()
        prova('clicar de novo solta', g.evaluate(N) == total)
        alvo = g.evaluate("[...document.querySelectorAll('[data-semana]')].findIndex(x => !/: 0 lojas/.test(x.getAttribute('aria-label')))")
        w = g.locator('[data-semana]').nth(alvo); esperado = int(w.get_attribute('aria-label').split(': ')[1].split(' ')[0].replace('.', '')); w.click()
        prova('semana do último contato filtra', g.evaluate(N) == esperado, (g.evaluate(N), esperado))
        g.keyboard.press('Enter'); prova('Enter no gráfico solta', g.evaluate(N) == total)
        linha = g.locator('#tab-corpo tr[data-cnpj]').first; linha.click()
        campo = g.locator('#e-feedback_cliente'); marca = 'prova <b>' + str(int(time.time())) + '</b>'; campo.fill(marca)
        g.click('#ed-tempo'); g.wait_for_function("document.getElementById('tp-msg').textContent.indexOf('Buscando') < 0")
        antes = g.locator('#tp-corpo tr').count(); g.keyboard.press('Escape')
        prova('Esc fecha só o histórico e guarda o que estava digitado', g.locator('.edicao.aberta').count() == 1 and g.locator('.tempo.aberta').count() == 0 and campo.input_value() == marca)
        g.click('#ed-salvar'); g.wait_for_function("document.getElementById('ed-msg').textContent !== ''")
        g.click('#ed-tempo'); g.wait_for_function("!document.getElementById('tp-tab').hidden")
        L = g.locator('#tp-corpo tr'); topo = L.first.inner_text()
        prova('salvar aparece no topo do histórico, como texto', L.count() == antes + 1 and marca in topo and 'Donizeti' in topo, topo)
        g.click('#fecha-tempo'); g.click('#fecha-edicao')
        H = json.loads(open(arqs[1], encoding='utf-8').read()); qt = {}
        for h in H: qt[h['cnpj']] = qt.get(h['cnpj'], 0) + 1
        cn = max(qt, key=qt.get); g.fill('#f-busca', cn); g.wait_for_selector('button.hist[data-cnpj="' + cn + '"]'); g.click('button.hist[data-cnpj="' + cn + '"]')
        g.wait_for_function("!document.getElementById('tp-tab').hidden"); g.wait_for_timeout(300)
        quando = [t.inner_text() for t in g.locator('#tp-corpo td:first-child').all()]
        iso = [t[6:10] + t[3:5] + t[:2] + t[11:] for t in quando]
        prova('botão da tabela: ordem decrescente', len(iso) == qt[cn] and iso == sorted(iso, reverse=True), quando)
        prova('a edição da loja não abriu junto', g.locator('.edicao.aberta').count() == 0)
        tela(g, 'historico')
        prova('sem erro de JavaScript', not g.erros, g.erros)
        nav.close()
finally:
    srv.terminate(); srv.wait()
    for a, c in copia.items(): open(a, 'wb').write(c)
print('TUDO OK' if not falhas else str(len(falhas)) + ' falha(s)')
sys.exit(1 if falhas else 0)
