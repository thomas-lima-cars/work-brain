"""Telas do manual da Carteira de Clientes, só com lojas e nomes FICTÍCIOS, no servidor de teste (localhost).
   ../../omie-acompanhamento-financeiro/.venv/Scripts/python.exe manual/telas.py
   Grava manual/telas/*.png. As tabelas dados/teste-*.json voltam ao que eram no fim."""
import json, os, random, subprocess, time
from datetime import date, timedelta
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); PAI = os.path.dirname(AQUI)
SAI = os.path.join(AQUI, 'telas'); os.makedirs(SAI, exist_ok=True)
HOJE = date.today(); random.seed(23)
d = lambda n: (HOJE - timedelta(days=n)).isoformat()
# contas do servidor de teste -> nomes fictícios na tela
TROCA = [('Bianca', 'Marina'), ('bianca', 'marina'), ('Vitor', 'Diego'), ('vitor', 'diego'), ('Donizeti', 'Coordenação'), ('donizeti', 'coordenacao')]
A = ['Auto', 'Via', 'Rota', 'Nova', 'Ponto', 'Prime', 'Norte', 'Serra', 'Central', 'Praia']
B = ['Exemplo', 'Modelo', 'Fictícia', 'Amostra', 'Ensaio', 'Teste']
C = ['Veículos', 'Automóveis', 'Seminovos', 'Multimarcas', 'Motors']
CID = [('Campinas', 'SP'), ('Curitiba', 'PR'), ('Uberlândia', 'MG'), ('Joinville', 'SC'), ('Goiânia', 'GO'), ('Santos', 'SP')]
CONS = ['Bianca'] * 6 + ['Rafael'] * 5 + ['Paula'] * 5 + ['Camila'] * 4 + ['Vitor'] * 3 + ['Marketing'] * 7
def prioridade(t, p):
    alto = p in ('A+', 'A')
    return {'QUENTE': ('1 - Ativo estratégico' if alto else '3 - Manter ativo'), 'MORNO': ('2 - Recuperar' if alto else '4 - Desenvolver'),
            'FRIO': ('2 - Recuperar' if alto else '5 - Reconquistar')}.get(t, '4 - Desenvolver')
cols = list(json.load(open(os.path.join(PAI, 'dados', 'teste-tabela.json'), encoding='utf-8'))[0])
nomes = [f'{a} {b} {c}' for a in A for b in B for c in C]; random.shuffle(nomes)
linhas = []
for i in range(240):
    r = {c: '' for c in cols}; cons = random.choice(CONS); mk = cons == 'Marketing'
    t = 'SEM HISTÓRICO' if mk else random.choice(['QUENTE', 'QUENTE', 'MORNO', 'MORNO', 'FRIO', 'SEM HISTÓRICO'])
    p = 'C' if t == 'SEM HISTÓRICO' else random.choice(['A+', 'A', 'B', 'C'])
    uc = {'QUENTE': random.randint(3, 80), 'MORNO': random.randint(100, 350), 'FRIO': random.randint(380, 700)}.get(t)
    n = random.randint(1, 30) if uc else 0; cid = random.choice(CID); ct = None if mk or random.random() < .25 else int(random.triangular(0, 82, 8))
    r.update(id=i + 1, cnpj='00000%09d' % (100 + i), razao_social=nomes[i], cidade=cid[0], uf=cid[1], consultor=cons, telefone='(00) 00000-0000', contato='Contato de exemplo',
             carteira='pesados' if cons in ('Vitor', 'Camila') else 'leves', temperatura=t, potencial=p, prioridade=prioridade(t, p), versao=1,
             plataforma='Trucks2you' if cons in ('Vitor', 'Camila') else 'Cars2You', ultimo_acesso=d(random.randint(0, 60)), importado_em='2026-12-17 01:00')
    r['segmento'] = 'Pesados' if r['carteira'] == 'pesados' else 'Leves'
    if uc: r.update(ultima_compra=d(uc), meses_sem_comprar=str(uc // 30), veiculos=str(n), volume_total=str(n * 52000), ticket_medio='52000', primeira_compra=d(uc + 400))
    if mk: r.update(origem_consultor='marketing', marketing_desde=d(0))
    else: r['ultima_oferta'] = d(random.randint(1, 150))
    if not mk and random.random() < .12: r.update(origem_consultor='distribuicao', distribuido_em=d(random.randint(0, 2)))
    if ct is not None:
        pa = random.randint(-14, 9)
        r.update(data_ultimo_contato=d(ct), canal=random.choice(['WhatsApp', 'Ligação']), resultado_contato=random.choice(['Atendeu', 'Aguardando retorno', 'Não atendeu']),
                 situacao_cliente=random.choice(['Em contato', 'Em contato', 'Em negociação', 'A trabalhar', 'Comprou', 'Sem retorno']),
                 proxima_acao=random.choice(['Tentar novo contato', 'Apresentar eventos vigentes', 'Acompanhar a trajetória']), data_proxima_acao=d(pa), cadastro_confere='Sim')
    linhas.append(r)
alvo = next(r for r in linhas if r['consultor'] == 'Bianca' and r['temperatura'] == 'QUENTE' and r['data_ultimo_contato'])
alvo.update(razao_social='Auto Exemplo Veículos', origem_consultor='distribuicao', distribuido_em=d(6), data_ultimo_contato=d(5), canal='WhatsApp', falei_com='Contato de exemplo',
            resultado_contato='Aguardando retorno', situacao_cliente='Em contato', proxima_acao='Tentar novo contato', data_proxima_acao=d(0), alterado_por='Bianca', alterado_em=d(5) + ' 10:42', versao=3)
h = lambda quem, em, campo, antes, depois: dict(cnpj=alvo['cnpj'], razao_social=alvo['razao_social'], campo=campo, antes=antes, depois=depois, quem=quem, em=em)
hist = [h('Distribuição automática', d(6) + ' 05:30', 'consultor', 'Marketing', 'Bianca'), h('Bianca', d(6) + ' 14:10', 'data_ultimo_contato', '', d(6)),
        h('Bianca', d(6) + ' 14:10', 'canal', '', 'Ligação'), h('Bianca', d(6) + ' 14:10', 'resultado_contato', '', 'Não atendeu'), h('Bianca', d(5) + ' 10:42', 'data_ultimo_contato', d(6), d(5)),
        h('Bianca', d(5) + ' 10:42', 'canal', 'Ligação', 'WhatsApp'), h('Bianca', d(5) + ' 10:42', 'resultado_contato', 'Não atendeu', 'Aguardando retorno'), h('Bianca', d(5) + ' 10:42', 'situacao_cliente', '', 'Em contato')]
tab, his = [os.path.join(PAI, 'dados', f) for f in ('teste-tabela.json', 'teste-historico.json')]
copia = {a: open(a, 'rb').read() for a in (tab, his)}
grava = lambda a, x: open(a, 'w', encoding='utf-8').write(json.dumps(x, ensure_ascii=False))
MARCA = """(lista) => { document.querySelectorAll('.mk').forEach(x => x.remove()); lista.forEach(([s, n, dx, dy]) => { const e = document.querySelector(s); if (!e) throw new Error(s);
 const b = e.getBoundingClientRect(), m = document.createElement('div'); m.className = 'mk'; m.textContent = n;
 m.style.cssText = `position:fixed;z-index:99;left:${b.left+(dx||0)-13}px;top:${b.top+(dy||0)-13}px;width:26px;height:26px;border-radius:50%;background:#F5B301;color:#111;font:700 14px/26px Segoe UI;text-align:center;box-shadow:0 0 0 2px #111`;
 document.body.appendChild(m); }); }"""
srv = None
try:
    grava(tab, linhas); grava(his, hist)
    srv = subprocess.Popen(['node', 'servidor-teste.js', '--porta', '5696'], cwd=PAI, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(3)
    with sync_playwright() as p:
        nav = p.chromium.launch(channel='msedge', headless=True)
        def rota(route):
            r = route.fetch(); t = r.text()
            for a, b in TROCA: t = t.replace(a, b)
            hd = {k: v for k, v in r.headers.items() if k != 'content-length'}
            route.fulfill(status=r.status, headers=hd, body=t)
        def entra(conta, alt=860, foto=False):
            g = nav.new_context(viewport={'width': 1440, 'height': alt}, device_scale_factor=2, reduced_motion='reduce').new_page()
            g.erros = []; g.on('pageerror', lambda e: g.erros.append(str(e))); g.route('**/webhook/**', rota)
            g.goto('http://localhost:5696/webhook/paineis/carteira')
            if foto:
                g.fill('#l-usuario', 'marina'); g.fill('#l-senha', '12345678'); g.locator('#login').screenshot(path=os.path.join(SAI, 'login.png'))
            g.fill('#l-usuario', conta); g.fill('#l-senha', '1234'); g.press('#l-senha', 'Enter'); g.wait_for_selector('#tab-corpo tr[data-cnpj]'); return g
        foto = lambda g, n, **k: g.screenshot(path=os.path.join(SAI, n + '.png'), **k)
        g = entra('bianca', 1560, True)
        g.evaluate(MARCA, [['#aba', '1', 40, 6], ['#b-recarregar', '2', 0, 4], ['#k-lojas', '3', 130, 6], ['#r-cons', '4', 330, -44], ['#t-calor', '5', 330, -30], ['#tab-cab', '6', 330, -38]])
        foto(g, 'geral', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 1370}); g.evaluate(MARCA, [])
        g.click('#aba'); g.wait_for_timeout(200); foto(g, 'gaveta', clip={'x': 0, 'y': 0, 'width': 420, 'height': 740}); g.click('#fecha-filtros')
        g.set_viewport_size({'width': 1440, 'height': 1700})
        g.evaluate("c => __carteira.abrir(c)", alvo['cnpj'])
        g.fill('#e-data_ultimo_contato', d(0)); g.select_option('#e-resultado_contato', 'Atendeu'); g.select_option('#e-situacao_cliente', 'Em negociação'); g.wait_for_timeout(200)
        y0, y1 = g.evaluate("[document.querySelector('#ed-form').getBoundingClientRect().top - 12, document.querySelector('#ed-hist').getBoundingClientRect().bottom + 8]")
        foto(g, 'edicao', clip={'x': 834, 'y': y0, 'width': 592, 'height': y1 - y0})
        g.click('#ed-salvar'); g.wait_for_function("document.getElementById('ed-msg').textContent !== ''"); print('salvar:', g.inner_text('#ed-msg'))
        g.click('#ed-tempo'); g.wait_for_selector('#tp-tab:not([hidden])'); b = g.evaluate("document.querySelector('#tempo .cartao').getBoundingClientRect().bottom")
        foto(g, 'historico', clip={'x': 620, 'y': 0, 'width': 820, 'height': b + 10}); g.keyboard.press('Escape'); g.keyboard.press('Escape')
        g.click('#b-senha'); g.wait_for_timeout(200); g.fill('#s-atual', 'exemplo'); g.fill('#s-nova', 'Exemplo2026'); g.wait_for_timeout(100)
        b = g.evaluate("document.querySelector('#senha .cartao').getBoundingClientRect().bottom"); foto(g, 'senha', clip={'x': 1020, 'y': 0, 'width': 420, 'height': b + 10}); print('erros', g.erros); g.close()
        g = entra('donizeti', 1560)
        g.click('#r-cons [data-valor="Marina"]'); g.click('#r-sit [data-valor="Em contato"]'); g.mouse.move(5, 5); g.evaluate('document.activeElement.blur()'); g.wait_for_timeout(900)
        foto(g, 'cruzado', clip={'x': 50, 'y': 66, 'width': 1390, 'height': 560})
        c = g.locator('#b-csv').bounding_box(); print('csv', c); print('erros', g.erros); g.close(); nav.close()
finally:
    if srv: srv.terminate()
    for a, b in copia.items(): open(a, 'wb').write(b)
