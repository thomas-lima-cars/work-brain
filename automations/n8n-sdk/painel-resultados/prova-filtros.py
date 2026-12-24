"""Prova, num navegador de verdade (Edge, com o isolamento do n8n), dos gráficos como filtros e da trava por conta (24/12).
   ../../omie-acompanhamento-financeiro/.venv/Scripts/python.exe prova-filtros.py [pasta para as telas]
   Também os botões Pagamento e Cancelamento, os anexos e o histórico. Só localhost e contas de teste; as tabelas de teste voltam ao que eram. Precisa do dados-local.json."""
import os, shutil, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__))
TELAS = sys.argv[1] if len(sys.argv) > 1 else None
falhas = []
arqs = [os.path.join(AQUI, 'dados', f) for f in ('teste-status.json', 'teste-historico.json', 'teste-cancelamentos.json')]
ANEXOS = os.path.join(AQUI, 'dados', 'teste-anexos'); tinha = set(os.listdir(ANEXOS)) if os.path.isdir(ANEXOS) else set()
TMP = tempfile.mkdtemp()
def arq(n, b):
    c = os.path.join(TMP, n); open(c, 'wb').write(b); return c
PDF = arq('pedido do cliente.pdf', b'%PDF-1.4 prova'); EML = arq('conversa.eml', b'From: a@b.c\nSubject: x\n\noi'); EXE = arq('ruim.exe', b'MZ'); FALSO = arq('falso.pdf', b'<html>')
copia = {a: open(a, 'rb').read() for a in arqs if os.path.exists(a)}
def prova(n, ok, x=''):
    print(('ok    ' if ok else 'FALHA ') + n + ('' if ok else '  ' + str(x)[:300]))
    if not ok: falhas.append(n)
srv = subprocess.Popen(['node', 'servidor-teste.js', '--porta', '5696'], cwd=AQUI, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(3)
def tela(g, n):
    if TELAS: g.screenshot(path=os.path.join(TELAS, n + '.png'), full_page=True)
def entra(nav, conta):
    g = nav.new_context(viewport={'width': 1366, 'height': 900}).new_page()
    g.erros = []; g.on('pageerror', lambda e: g.erros.append(str(e)))
    g.goto('http://localhost:5696/webhook/paineis/resultados')
    g.fill('#l-usuario', conta); g.fill('#l-senha', '1234'); g.press('#l-senha', 'Enter')
    g.wait_for_selector('#t-corpo tr[data-id]', timeout=20000)
    return g
def num(t): return int(t.split()[0].replace('.', ''))
def tab(g): return num(g.inner_text('#n-tab'))
def val(li): return num(li.locator('.val').evaluate('e => e.firstChild.textContent'))
try:
    with sync_playwright() as p:
        nav = p.chromium.launch(channel='msedge', headless=True)
        g = entra(nav, 'bianca')
        prova('conta travada: o filtro Consultor fica preso nela', g.is_disabled('#f-cn') and g.input_value('#f-cn') == 'Bianca')
        prova('conta travada: sem o botão de CSV', g.locator('#exporta').count() == 0)
        prova('conta travada: o gráfico de consultores só tem ela e não filtra', g.locator('#l-cons li').count() == 1 and g.locator('#l-cons [data-filtro]').count() == 0)
        so = tab(g); g.locator('#l-mc [data-filtro]').first.click(); g.click('#ativos [data-tira="tudo"]')
        prova('conta travada: Limpar filtros não solta a carteira', tab(g) == so and g.input_value('#f-cn') == 'Bianca')
        prova('conta travada: sem erro de JavaScript', not g.erros, g.erros); tela(g, 'travada'); g.close()

        g = entra(nav, 'donizeti'); total = tab(g)
        prova('conta livre: CSV e filtro Consultor soltos', g.locator('#exporta').count() == 1 and not g.is_disabled('#f-cn') and total > so)
        with g.expect_download() as d: g.click('#exporta')
        prova('conta livre: o CSV baixa', d.value.suggested_filename.endswith('.csv'))

        li = g.locator('#l-ap li').nth(1); quantos = g.locator('#l-ap li').count(); esp = num(li.locator('.sub').inner_text()); li.locator('.nome').click()
        prova('comitente: clicar filtra a página', tab(g) == esp < total, (tab(g), esp))
        prova('comitente: os outros seguem no gráfico, apagados', g.locator('#l-ap li').count() == quantos and g.locator('#l-ap li.apagado').count() == quantos - 1)
        prova('comitente: o seletor do topo e a etiqueta acompanham', g.input_value('#f-cm') != '' and g.locator('#ativos .ativo').count() == 1)
        g.keyboard.press('Enter'); prova('Enter solta', tab(g) == total)

        for alvo, nome in (('#l-ab', 'faixa em aberto'), ('#l-cons', 'consultor'), ('#l-mc', 'motivo')):
            li = g.locator(alvo + ' [data-filtro]').first; esp = val(li); li.click()
            tem = num(g.inner_text('#n-cons')) if alvo == '#l-cons' else tab(g)
            prova(nome + ': clicar filtra', tem == esp, (tem, esp)); tela(g, 'filtro-' + alvo[3:])
            g.locator(alvo + ' [aria-pressed="true"]').click(); prova(nome + ': clicar de novo solta', tab(g) == total)

        li = g.locator('#l-cons [data-valor="__sem__"]'); esp = val(li); li.click()
        prova('Sem consultor filtra', num(g.inner_text('#n-cons')) == esp and g.input_value('#f-cn') == '__sem__'); g.click('#ativos [data-tira="tudo"]')

        e = g.locator('#funil [data-valor="Pagos"]'); esp = num(e.get_attribute('aria-label').split(': ')[1]); e.click()
        prova('funil: a etapa filtra', tab(g) == esp, (tab(g), esp))
        prova('funil: segue com as quatro etapas inteiras', num(g.locator('#funil polygon').first.get_attribute('aria-label').split(': ')[1]) == total)
        g.click('#ativos [data-tira="et"]')

        seg = g.locator('#l-pg [data-seg][data-cat="Cancelada"]').first; seg.scroll_into_view_if_needed(); seg.click()
        prova('pedaço da barra: comitente e situação juntos', g.input_value('#t-pg') == 'Cancelada' and g.input_value('#f-cm') != '' and 0 < tab(g) < total)
        li = g.locator('#l-mc [data-filtro]').first; esp = val(li); li.click()
        prova('cruza com o motivo', tab(g) == esp and g.locator('#ativos .ativo').count() == 3, (tab(g), esp)); tela(g, 'cruzado')
        g.click('#ativos [data-tira="tudo"]'); prova('limpar solta tudo', tab(g) == total)

        g.click('#g-ap [data-valor="Recusado pelo comitente"]')
        prova('legenda filtra a aprovação', g.input_value('#t-ap') == 'Recusado pelo comitente' and num(g.inner_text('#k-lance')) == tab(g) < total)
        g.select_option('#t-ap', ''); prova('o seletor da tabela solta também', tab(g) == total)
        # pagamento e cancelamento: cada um com o seu botão e a sua janela
        def espera(sel): g.wait_for_function("s => ['', 'Gravando no n8n…'].indexOf(document.querySelector(s).textContent) < 0", arg=sel)
        def abre_hist(b):
            g.click(b); g.wait_for_function("document.getElementById('tp-msg').textContent.indexOf('Buscando') < 0")
        def grava(b, msg):
            g.evaluate("s => { document.querySelector(s).textContent = ''; }", msg); g.click(b); espera(msg); return g.inner_text(msg)
        g.select_option('#t-pg', 'Sem venda'); prova('sem venda: linha sem botão', tab(g) > 0 and g.locator('#t-corpo [data-abre]').count() == 0)
        g.select_option('#t-pg', 'Aguardando pagamento'); aguardando = tab(g)
        lin = g.locator('#t-corpo tr[data-id]').first; neg = lin.get_attribute('data-id'); vende = g.locator('#t-corpo tr[data-id]').count()
        prova('venda: os dois botões em cada linha', g.locator('[data-abre="pg"]').count() == vende and g.locator('[data-abre="cx"]').count() == vende)
        lin.locator('td').first.click(); prova('clicar na linha não abre nada', g.locator('.edicao.aberta').count() == 0)
        lin.locator('[data-abre="pg"]').click(); op = g.locator('#ed-pg option').all_inner_texts()
        prova('pagamento: a janela só tem pagamento', g.locator('#edicao.aberta').count() == 1 and g.locator('#cancelar.aberta').count() == 0 and op[1:] == ['Pago', 'Em confirmação', 'Aguardando pagamento'], op)
        g.select_option('#ed-pg', 'Em confirmação'); g.fill('#ed-obs', '<b>prova</b>'); m = grava('#ed-salvar', '#ed-msg'); prova('pagamento: grava', m.startswith('Gravado'), m)
        g.wait_for_timeout(300); tela(g, 'pagamento'); g.click('#fecha-edicao')
        g.fill('#busca', neg); g.select_option('#t-pg', '')
        def linha(): return g.locator('#t-corpo tr[data-id="' + neg + '"]')
        prova('pagamento: a linha mostra o manual e o banco', 'manual' in linha().inner_text() and 'banco: Aguardando pagamento' in linha().inner_text())

        linha().locator('[data-abre="cx"]').click(); g.wait_for_timeout(300); info = g.inner_text('#cx-info')
        prova('cancelamento: a janela mostra os dados da venda', g.locator('#cancelar.aberta').count() == 1 and all(x in info for x in ('Veículo', 'Anúncio', 'Comitente', 'Comprador', 'Consultor responsável', 'Valor da venda')), info)
        mot = g.locator('#cx-mo option').all_inner_texts()
        prova('cancelamento: os sete motivos, na ordem pedida', mot[1:] == ['Falta de pagamento do cliente', 'Desistência do comprador', 'Comitente retirou a placa', 'Veículo com problema não informado', 'Erro no anúncio', 'Duplicidade', 'Outros (descreva)'], mot)
        prova('cancelamento: a data nasce em hoje', g.input_value('#cx-data') == g.get_attribute('#cx-data', 'max') != '')
        m = grava('#cx-salvar', '#cx-msg'); prova('cancelamento: sem solicitante não grava', 'solicitante' in m, m)
        g.fill('#cx-so', 'Maria, da loja'); g.select_option('#cx-sg', 'Trucks2you'); g.fill('#cx-tx', '1.250,50'); g.select_option('#cx-mo', 'Outros')
        m = grava('#cx-salvar', '#cx-msg'); prova('cancelamento: Outros pede a descrição', 'descreva' in m, m)
        g.fill('#cx-ds', '<i>descrição</i> da prova'); g.fill('#cx-tx', 'abc'); m = grava('#cx-salvar', '#cx-msg'); prova('cancelamento: taxa inválida não grava', 'taxa' in m, m); g.fill('#cx-tx', '1.250,50')
        g.set_input_files('#cx-arq', [PDF, EXE]); prova('anexos: o tipo errado é recusado e o certo fica', g.locator('#cx-lista li').count() == 1 and 'ruim.exe' in g.inner_text('#cx-msg'))
        g.set_input_files('#cx-arq', [FALSO]); m = grava('#cx-salvar', '#cx-msg'); prova('anexos: PDF falso é recusado pelo n8n', 'falso.pdf' in m, m)
        g.locator('[data-tira-novo="1"]').click(); g.set_input_files('#cx-arq', [EML]); tela(g, 'cancelamento-antes')
        dlg = []; g.once('dialog', lambda d: (dlg.append(d.message), d.dismiss())); g.keyboard.press('Escape')
        prova('cancelamento: fechar sem salvar pergunta antes', len(dlg) == 1 and g.locator('#cancelar.aberta').count() == 1)
        m = grava('#cx-salvar', '#cx-msg'); prova('cancelamento: grava com 2 anexos', m.startswith('Gravado') and '2 anexos' in m, m); tela(g, 'cancelamento')
        prova('cancelamento: a taxa volta no formato certo', g.input_value('#cx-tx') == '1.250,50')
        with g.expect_download() as d: g.locator('[data-baixa]').first.click()
        prova('anexos: baixa o mesmo arquivo, com o nome original', d.value.suggested_filename == 'pedido do cliente.pdf' and open(d.value.path(), 'rb').read() == b'%PDF-1.4 prova')
        abre_hist('#cx-tempo'); topo = g.locator('#tp-corpo tr').all_inner_texts()[:2]; g.wait_for_timeout(300); tela(g, 'historico')
        prova('histórico: o cancelamento e o pagamento na mesma linha do tempo', all(x in topo[0] for x in ('Donizeti', 'cancelou', 'Em confirmação', 'Cancelada', 'Outros', 'conversa.eml')) and
              'lançou' in topo[1] and '<b>prova</b>' in topo[1], topo)
        g.mouse.click(20, 500); prova('histórico: clicar fora fecha só ele', g.locator('.tempo.aberta').count() == 0 and g.locator('#cancelar.aberta').count() == 1)
        g.keyboard.press('Escape'); prova('a janela fecha depois, sem perguntar', g.locator('.edicao.aberta').count() == 0)
        tx = linha().inner_text(); prova('cancelamento: a linha mostra motivo, solicitante e anexos', all(x in tx for x in ('Cancelada', 'Outros', 'Maria, da loja', '2 anexos')), tx)
        g.fill('#busca', ''); g.select_option('#t-pg', 'Cancelamento lançado'); prova('filtro Cancelamento lançado', linha().count() == 1); tela(g, 'tabela')
        with g.expect_download() as d: g.click('#exporta')
        csv = open(d.value.path(), encoding='utf-8-sig').read(); prova('CSV: traz o cancelamento', all(x in csv for x in ('Maria, da loja', '1.250,50', 'conversa.eml', 'Trucks2you')))
        linha().locator('[data-abre="pg"]').click(); g.wait_for_timeout(300); prova('pagamento: avisa que há cancelamento', g.locator('#ed-aviso').is_visible(), g.get_attribute('#ed-aviso', 'hidden')); g.click('#ed-fechar')
        linha().locator('[data-abre="cx"]').click(); g.locator('[data-tira-anexo]').first.click(); m = grava('#cx-salvar', '#cx-msg')
        prova('anexos: tirar um e salvar', '1 anexo' in m and '1 anexos' not in m, m)
        g.once('dialog', lambda d: d.accept()); m = grava('#cx-desfazer', '#cx-msg'); prova('cancelamento: desfazer', 'desfeito' in m, m); g.click('#cx-fechar')
        g.select_option('#t-pg', ''); g.fill('#busca', neg); prova('desfeito: volta o pagamento lançado', 'Em confirmação' in linha().inner_text() and 'Outros' not in linha().inner_text())
        linha().locator('[data-abre="pg"]').click(); m = grava('#ed-voltar', '#ed-msg'); prova('pagamento: Voltar ao banco', 'Voltou' in m, m); g.click('#ed-fechar')
        g.fill('#busca', ''); g.select_option('#t-pg', 'Aguardando pagamento'); prova('no fim, os números são os do começo', tab(g) == aguardando); g.select_option('#t-pg', '')
        larg = g.evaluate('document.documentElement.scrollWidth - innerWidth'); prova('sem rolagem lateral', larg <= 0, larg)
        prova('conta livre: sem erro de JavaScript', not g.erros, g.erros)
        g.reload(); prova('recarregar volta à tela de login', g.locator('#l-usuario').count() == 1 and g.locator('#t-corpo').count() == 0)
        g.close()
        g = entra(nav, 'leitor'); g.select_option('#t-pg', 'Pago'); g.locator('[data-abre="cx"]').first.click(); g.wait_for_timeout(300)
        prova('conta que só lê: vê a janela, mas não grava', g.is_disabled('#cx-salvar') and g.is_disabled('#cx-so') and g.locator('#cx-ro').is_visible() and not g.locator('#cx-solta').is_visible()); g.close()
        g = entra(nav, 'donizeti'); g.click('#b-tema'); g.select_option('#t-pg', 'Pago'); g.set_viewport_size({'width': 390, 'height': 844}); g.locator('[data-abre="cx"]').first.click(); g.wait_for_timeout(300)
        larg = g.evaluate("(() => { const e = document.getElementById('cancelar'); return e.scrollWidth - e.clientWidth; })()"); prova('celular: a janela cabe na tela', larg <= 0, larg)
        if TELAS: g.screenshot(path=os.path.join(TELAS, 'celular-claro.png'))
        prova('sem erro de JavaScript', not g.erros, g.erros)
        nav.close()
finally:
    srv.terminate(); srv.wait()
    for a, c in copia.items(): open(a, 'wb').write(c)
    for n in set(os.listdir(ANEXOS) if os.path.isdir(ANEXOS) else []) - tinha: os.remove(os.path.join(ANEXOS, n))
    shutil.rmtree(TMP, ignore_errors=True)
print('TUDO OK' if not falhas else str(len(falhas)) + ' falha(s)')
sys.exit(1 if falhas else 0)
