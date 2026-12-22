"""Prova do login das páginas do n8n num navegador de verdade (Edge, sem janela, perfil temporário).

   ../../omie-acompanhamento-financeiro/.venv/Scripts/python.exe prova-navegador.py [pasta para as telas]

Sobe os dois servidores de teste, que imitam o CSP sandbox do n8n (origem "null"), e confere: a tela de login sem dado,
senha errada, conta sem acesso, entrar, gravar, recarregar (F5) voltando ao login, trocar de usuário e trocar a senha.
O painel do app do Claude não serve para isto: bloqueia o fetch de página com origem "null" para localhost.
Só localhost e contas de teste. As tabelas de teste (dados/teste-*.json) voltam ao que eram no fim."""
import os
import re
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))
SDK = os.path.dirname(AQUI)
TELAS = sys.argv[1] if len(sys.argv) > 1 else None
falhas = []


def prova(nome, ok, extra=''):
    print(('ok   ' if ok else 'FALHA ') + nome + ('' if ok else '  ' + str(extra)[:300]))
    if not ok:
        falhas.append(nome)


class Servidor:
    def __init__(self, pasta, porta):
        self.dir = os.path.join(SDK, pasta)
        dados = os.path.join(self.dir, 'dados')
        self.copia = {}
        for f in os.listdir(dados) if os.path.isdir(dados) else []:
            if f.startswith('teste-') and f.endswith('.json'):
                with open(os.path.join(dados, f), 'rb') as h:
                    self.copia[os.path.join(dados, f)] = h.read()
        self.p = subprocess.Popen(['node', 'servidor-teste.js', '--porta', str(porta)], cwd=self.dir,
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(3)

    def fecha(self):
        self.p.terminate()
        self.p.wait()
        for arq, conteudo in self.copia.items():
            with open(arq, 'wb') as h:
                h.write(conteudo)


def tela(g, nome):
    if TELAS:
        g.screenshot(path=os.path.join(TELAS, nome + '.png'))


def entra(g, usuario, senha):
    g.fill('#l-usuario', usuario)
    g.fill('#l-senha', senha)
    g.press('#l-senha', 'Enter')


def no_login(g):
    g.wait_for_selector('#l-usuario', timeout=8000)
    return g.locator('#l-senha').input_value() == '' and g.locator('table').count() == 0


def comum(g, url, rot, linhas, sem_acesso):
    g.goto(url)
    prova(rot + ': abre na tela de login, sem dado nenhum', no_login(g) and len(g.content()) < 60000, len(g.content()))
    prova(rot + ': origem isolada, como no n8n', g.evaluate('self.origin') == 'null')
    tela(g, rot + '-login')
    entra(g, 'bianca', 'errada')
    g.wait_for_function("document.getElementById('l-msg').textContent !== ''")
    prova(rot + ': senha errada avisa e não abre', 'incorretos' in g.inner_text('#l-msg') and no_login(g), g.inner_text('#l-msg'))
    if sem_acesso:
        entra(g, sem_acesso, '1234')
        g.wait_for_function("document.getElementById('l-msg').textContent.indexOf('acesso') > 0")
        prova(rot + ': conta sem a página recebe o aviso', no_login(g))
    entra(g, 'bianca', '1234')
    g.wait_for_selector(linhas, timeout=15000)
    prova(rot + ': entra e mostra os dados no mesmo endereço', 'Bianca' in g.inner_text('#quem') and g.url == url, g.url)
    tela(g, rot + '-dentro')


def sai_e_volta(g, rot, linhas):
    g.reload()
    prova(rot + ': recarregar (F5) volta ao login', no_login(g) and g.evaluate('window.__AUTH__') is None)
    entra(g, 'vitor', '1234')
    g.wait_for_selector(linhas, timeout=15000)
    prova(rot + ': entra outra conta', 'Vitor' in g.inner_text('#quem'))
    g.click('#b-senha')
    g.click('#s-trocar')
    prova(rot + ': Trocar de usuário volta ao login', no_login(g))
    entra(g, 'vitor', '1234')
    g.wait_for_selector(linhas, timeout=15000)
    g.click('#b-senha')
    g.fill('#s-atual', '1234')
    g.fill('#s-nova', 'Nova2026x')
    g.fill('#s-confirma', 'Nova2026x')
    g.click('#s-salvar')
    g.wait_for_selector('#s-entrar', timeout=8000)
    prova(rot + ': troca a senha', g.is_visible('#s-entrar'))
    g.click('#s-entrar')
    prova(rot + ': depois da troca, volta ao login', no_login(g))
    entra(g, 'vitor', '1234')
    g.wait_for_function("document.getElementById('l-msg').textContent !== ''")
    prova(rot + ': a senha antiga não entra mais', 'incorretos' in g.inner_text('#l-msg'))
    entra(g, 'vitor', 'Nova2026x')
    g.wait_for_selector(linhas, timeout=15000)
    prova(rot + ': a senha nova entra', 'Vitor' in g.inner_text('#quem'))


with sync_playwright() as p:
    nav = p.chromium.launch(channel='msedge', headless=True)

    s = Servidor('painel-resultados', 5694)
    try:
        g = nav.new_context(viewport={'width': 1366, 'height': 800}).new_page()
        g.on('dialog', lambda d: d.accept())
        erros = []
        g.on('pageerror', lambda e: erros.append(str(e)))
        L = '#t-corpo tr[data-id]'
        comum(g, 'http://localhost:5694/webhook/paineis/resultados', 'resultados', L, 'carteira')
        g.select_option('#t-pg', 'Aguardando pagamento')
        g.locator(L).first.click()
        g.select_option('#ed-pg', 'Pago')
        g.fill('#ed-obs', 'prova do navegador')
        g.click('#ed-salvar')
        g.wait_for_function("/Gravado|erro|conex/.test(document.getElementById('ed-msg').textContent)", timeout=8000)
        prova('resultados: Salvar grava', 'Gravado' in g.inner_text('#ed-msg'), g.inner_text('#ed-msg'))
        g.click('#ed-voltar')
        g.wait_for_function("/Voltou|erro|conex/.test(document.getElementById('ed-msg').textContent)", timeout=8000)
        prova('resultados: Voltar ao banco', 'Voltou' in g.inner_text('#ed-msg'), g.inner_text('#ed-msg'))
        sai_e_volta(g, 'resultados', L)
        prova('resultados: sem erro de JavaScript', not erros, erros)
    finally:
        s.fecha()

    s = Servidor('carteira-clientes', 5692)
    try:
        g = nav.new_context(viewport={'width': 1366, 'height': 800}).new_page()
        avisos = []
        g.on('dialog', lambda d: (avisos.append(d.message), d.accept()))
        erros = []
        g.on('pageerror', lambda e: erros.append(str(e)))
        L = 'tbody tr[data-cnpj]'
        comum(g, 'http://localhost:5692/webhook/paineis/carteira', 'carteira', L, None)
        with g.expect_response(re.compile('carteira-dados')) as r:
            g.click('#b-recarregar')
        g.wait_for_function("!document.getElementById('b-recarregar').disabled")
        prova('carteira: Recarregar os dados (botão)', r.value.status == 200 and not avisos, avisos)
        g.locator(L).first.click()
        campo = g.locator('#ed-form textarea:not([disabled])').first
        campo.fill('prova do navegador ' + str(time.time()))
        g.click('#ed-salvar')
        g.wait_for_function("document.getElementById('ed-msg').textContent !== ''", timeout=8000)
        prova('carteira: Salvar grava', 'pos' in (g.get_attribute('#ed-msg', 'class') or ''), g.inner_text('#ed-msg'))
        sai_e_volta(g, 'carteira', L)
        prova('carteira: sem erro de JavaScript', not erros, erros)
    finally:
        s.fecha()
    nav.close()

print('\n' + ('TUDO OK' if not falhas else str(len(falhas)) + ' falha(s)'))
sys.exit(1 if falhas else 0)
