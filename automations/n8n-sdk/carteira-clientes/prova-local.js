/* Provas da Carteira de Clientes (Partes 3 e 4 do PLANO), com o MESMO texto dos nós que vai ao n8n.
   node prova-local.js            → com dado de teste
   Se existir dados/planilha.json (xlsx_para_json.py), também mede o JSON do Montar Dados com a carteira real. */
const fs = require('fs');
const path = require('path');
const { no, rodar } = require('./nos');
const { CAMPOS, LISTAS } = require('./campos');
const { linha } = require('../portal-paginas/gera-conta');

let ok = 0, falhas = 0;
function prova(nome, cond) { if (cond) ok++; else { falhas++; console.log('✗ ' + nome); } }

/* ── tabela de teste ── */
const vazio = () => { const r = {}; CAMPOS.forEach((c) => { r[c.col] = c.col === 'versao' ? 1 : ''; }); return r; };
const loja = (cnpj, extra) => Object.assign(vazio(), { cnpj: cnpj, razao_social: 'Loja ' + cnpj.slice(-3), consultor: 'Bianca', uf: 'SP' }, extra || {});
const tabela = [
  loja('11111111000111', { resultado_contato: 'Venda concretizada LM', canal: 'WhatsApp', razao_social: 'Zeta <b>Motors</b>' }),
  loja('22222222000122', { consultor: 'Vitor', versao: 3, alterado_por: 'Vitor', alterado_em: '2026-12-16 10:00' }),
  loja('33333333000133', { consultor: 'Sem consultor' })
];
const SAL = 'sal-local';
const usuarios = [
  linha({ usuario: 'admin', nome: 'Admin', senha: '1234', paginas: '*' }, SAL),
  linha({ usuario: 'bianca', nome: 'Bianca', senha: '1234', consultor: 'Bianca' }, SAL),
  linha({ usuario: 'gabriela', nome: 'Gabriela', senha: '1234', consultor: 'Gabriela' }, SAL),
  linha({ usuario: 'donizeti', nome: 'Donizeti', senha: '1234', trocar: 'sim' }, SAL),
  linha({ usuario: 'leitor', nome: 'Leitor', senha: '1234', gravar: 'nao' }, SAL)
];
const eu = (u) => {
  const x = usuarios.find((l) => l.usuario === u);
  return { liberado: true, status: 200, usuario: u, nome: x.nome, pode_gravar: x.pode_gravar === 'sim',
    pode_trocar_consultor: x.pode_trocar_consultor === 'sim', consultor: x.consultor };
};

/* ── Montar Dados ── */
const codDados = no('montar-dados', { __CONFERIR__: 'Conferir Acesso (Dados)', __USUARIOS__: 'Ler Usuarios (Dados)' });
const dadosDe = (u, linhas) => {
  const out = rodar(codDados, { 'Conferir Acesso (Dados)': [eu(u)], 'Ler Usuarios (Dados)': usuarios }, linhas);
  return { texto: out[0].json.corpo, obj: JSON.parse(out[0].json.corpo) };
};
const d = dadosDe('bianca', tabela.concat([{}]));
prova('dados: marcadores trocados', ['/*__CAMPOS__*/', '/*__COMUM__*/', '__CONFERIR__', '__USUARIOS__'].every((m) => codDados.indexOf(m) < 0));
prova('dados: 3 linhas (item vazio do alwaysOutputData fora)', d.obj.linhas.length === 3);
prova('dados: campos sem importado_em', d.obj.campos.length === CAMPOS.length - 1 && !d.obj.campos.some((c) => c.col === 'importado_em'));
prova('dados: linha em array na ordem dos campos', d.obj.linhas.every((l) => l.length === d.obj.campos.length));
const iCnpj = d.obj.campos.findIndex((c) => c.col === 'cnpj');
const iVer = d.obj.campos.findIndex((c) => c.col === 'versao');
prova('dados: ordenado por razão social', d.obj.linhas[d.obj.linhas.length - 1][iCnpj] === '11111111000111');
prova('dados: versao é número', d.obj.linhas.every((l) => typeof l[iVer] === 'number'));
prova('dados: eu = bianca, grava, não troca', d.obj.eu.nome === 'Bianca' && d.obj.eu.pode_gravar && !d.obj.eu.pode_trocar_consultor && d.obj.eu.consultor === 'Bianca');
prova('dados: consultores da tabela + contas, Sem consultor no fim', JSON.stringify(d.obj.listas.consultores) === JSON.stringify(['Bianca', 'Gabriela', 'Vitor', 'Sem consultor']));
prova('dados: listas fechadas presentes', Object.keys(LISTAS).every((k) => JSON.stringify(d.obj.listas[k]) === JSON.stringify(LISTAS[k])));
prova('dados: "<" escapado (cabe num <script>)', d.texto.indexOf('<') < 0 && d.obj.linhas.some((l) => l.indexOf('Zeta <b>Motors</b>') >= 0));
prova('dados: campo editável marcado', d.obj.campos.filter((c) => c.edit).length === 14);
prova('dados: tabela vazia não quebra', dadosDe('admin', [{}]).obj.linhas.length === 0);

/* ── Validar Salvar ── */
const codVal = no('validar-salvar');
function salvar(u, corpo, tab) {
  const t = tab || tabela;
  const cnpj = corpo && typeof corpo === 'object' ? corpo.cnpj : '';
  const achou = t.filter((r) => r.cnpj === cnpj);
  return rodar(codVal, {
    'Conferir Acesso (Salvar)': [eu(u)], 'Ler Usuarios (Salvar)': usuarios, 'Webhook Salvar': [{ body: corpo }]
  }, achou.length ? achou : [{}])[0].json;
}
const r1 = salvar('bianca', { cnpj: '11111111000111', versao: 1, mudancas: { feedback_cliente: 'Ligou e pediu lista', canal: 'Ligação' } });
prova('salvar: grava 2 campos', r1.acao === 'gravar' && Object.keys(r1.gravar).sort().join() === 'alterado_em,alterado_por,canal,feedback_cliente,versao');
prova('salvar: versao+1 e quem', r1.gravar.versao === 2 && r1.gravar.alterado_por === 'Bianca' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(r1.gravar.alterado_em));
prova('salvar: trava pela versão lida', r1.versao_lida === 1 && r1.cnpj === '11111111000111');
prova('salvar: histórico por campo', r1.historico.length === 2 && r1.historico.some((h) => h.campo === 'canal' && h.antes === 'WhatsApp' && h.depois === 'Ligação' && h.quem === 'Bianca'));
prova('salvar: resposta com a linha nova', r1.resposta.ok && r1.resposta.linha[iVer] === 2 && r1.resposta.linha.indexOf('Ligou e pediu lista') >= 0);
prova('salvar: valor antigo fora da lista preservado', r1.resposta.linha.indexOf('Venda concretizada LM') >= 0 && !('resultado_contato' in r1.gravar));
const st = (r) => r.acao === 'responder' ? r.status : 'gravar';
prova('salvar: leitor → 403', st(salvar('leitor', { cnpj: '11111111000111', versao: 1, mudancas: { canal: 'Lista' } })) === 403);
prova('salvar: bianca troca consultor → 403', st(salvar('bianca', { cnpj: '11111111000111', versao: 1, mudancas: { consultor: 'Vitor' } })) === 403);
const rc = salvar('donizeti', { cnpj: '11111111000111', versao: 1, mudancas: { consultor: 'Gabriela' } });
prova('salvar: donizeti troca consultor', rc.acao === 'gravar' && rc.gravar.consultor === 'Gabriela' && rc.historico[0].campo === 'consultor');
prova('salvar: consultor fora da lista → 400', st(salvar('donizeti', { cnpj: '11111111000111', versao: 1, mudancas: { consultor: 'Fulano' } })) === 400);
prova('salvar: Sem consultor aceito', st(salvar('donizeti', { cnpj: '11111111000111', versao: 1, mudancas: { consultor: 'Sem consultor' } })) === 'gravar');
prova('salvar: campo não editável → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { razao_social: 'X' } })) === 400);
prova('salvar: versao não editável → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { versao: 9 } })) === 400);
prova('salvar: valor fora da lista → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { situacao_cliente: 'Quase' } })) === 400);
prova('salvar: sugestão aceita texto livre', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { proxima_acao: 'Visitar em janeiro' } })) === 'gravar');
prova('salvar: data inválida → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { data_proxima_acao: '2026-02-30' } })) === 400);
prova('salvar: data dd/mm → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { data_ultimo_contato: '16/12/2026' } })) === 400);
prova('salvar: data boa', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { data_ultimo_contato: '2026-12-16' } })) === 'gravar');
prova('salvar: apagar valor (vazio) aceito', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { canal: '' } })) === 'gravar');
prova('salvar: texto longo → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { falei_com: 'x'.repeat(81) } })) === 400);
prova('salvar: feedback de 500 aceito', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { feedback_cliente: 'ç'.repeat(500) } })) === 'gravar');
prova('salvar: objeto como valor → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { canal: { a: 1 } } })) === 400);
const r409 = salvar('admin', { cnpj: '22222222000122', versao: 2, mudancas: { canal: 'Lista' } });
prova('salvar: versão velha → 409 com quem mudou e a linha', st(r409) === 409 && r409.resposta.mensagem.indexOf('Vitor') >= 0 && r409.resposta.linha[iVer] === 3);
prova('salvar: loja inexistente → 404', st(salvar('admin', { cnpj: '99999999000199', versao: 1, mudancas: { canal: 'Lista' } })) === 404);
prova('salvar: sem cnpj → 400', st(salvar('admin', { versao: 1, mudancas: { canal: 'Lista' } })) === 400);
prova('salvar: sem mudanças → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: {} })) === 400);
prova('salvar: corpo vazio → 400', st(salvar('admin', null)) === 400);
prova('salvar: corpo em texto JSON', rodar(codVal, {
  'Conferir Acesso (Salvar)': [eu('admin')], 'Ler Usuarios (Salvar)': usuarios,
  'Webhook Salvar': [{ body: JSON.stringify({ cnpj: '11111111000111', versao: 1, mudancas: { canal: 'Lista' } }) }]
}, [tabela[0]])[0].json.acao === 'gravar');
const rIg = salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { canal: 'WhatsApp' } });
prova('salvar: mesmo valor → 200 sem gravar', st(rIg) === 200 && rIg.resposta.mensagem === 'Nada mudou.');
prova('salvar: espaços e controle limpos', salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { falei_com: '  Ana\u0007 ' } }).gravar.falei_com === 'Ana');
prova('salvar: versão em texto aceita', st(salvar('admin', { cnpj: '22222222000122', versao: '3', mudancas: { canal: 'Lista' } })) === 'gravar');

/* ── Workflow gerado ── */
const { montar } = require('./monta_carteira');
const h = require('./monta_wf').ajudantes;
const wf = montar({}, h);
prova('wf: três webhooks ou dois sem a página', (wf.match(/n8n-nodes-base\.webhook/g) || []).length >= 2);
prova('wf: nenhum marcador sobrando, salvo o __SAL__', ['/*__CAMPOS__*/', '/*__COMUM__*/', '__CONFERIR__', '__USUARIOS__', '__WEBHOOK__', '__PAGINA__', '/*__SHA256__*/'].every((m) => wf.indexOf(m) < 0));
prova('wf: o SAL só no envio', wf.indexOf('__SAL__') >= 0 && montar({ __SAL__: 'xyz' }, h).indexOf('__SAL__') < 0);

/* ── Página (Parte 5) ── */
const { html, MARCADOR } = require('./montar-pagina');
const { pecas } = require('./monta_carteira');
const pag = html();
prova('página: marcador uma vez só', pag.split(MARCADOR).length === 2);
prova('página: abre no escuro', /<html lang="pt-BR" data-tema="escuro">/.test(pag));
prova('página: sem requisição de rede no HTML', !/(src|href)="https?:/i.test(pag) && !/url\(https?:/i.test(pag));
prova('página: Recarregar e Salvar no mesmo diretório', pag.indexOf("'./carteira-dados'") > 0 && pag.indexOf("'./carteira-salvar'") > 0);
prova('página: nenhum fetch fora de recarregar e salvar', (pag.match(/fetch\(/g) || []).length === 2);
prova('página: glossário e rodapé', pag.indexOf('id="gloss"') > 0 && pag.indexOf('class="rodape"') > pag.indexOf('id="gloss"'));
const P = pecas(pag);
prova('peças: juntas dão a página', P.join('') === pag);
prova('peças: cada nó < 56 KB', P.every((p) => Buffer.byteLength('return [{ json: { p: ' + JSON.stringify(p) + ' } }];') < 56000));
const wfP = montar({}, h);
prova('wf: 3 webhooks com a página', (wfP.match(/n8n-nodes-base\.webhook/g) || []).length === 3);
const juntar = wfP.slice(wfP.indexOf('const montPag'));
const codJuntar = JSON.parse(juntar.slice(juntar.indexOf('jsCode: ') + 8, juntar.indexOf(' }\n  }\n});')));
const nosP = {}; P.forEach((p, i) => { nosP['Peça da Página ' + (i + 1)] = [{ p: p }]; });
const saidaP = rodar(codJuntar, nosP, [{ corpo: d.texto }])[0].json.html;
prova('Montar Página: troca o marcador pelo JSON', saidaP.indexOf(MARCADOR) < 0 && saidaP.indexOf(d.texto) > 0 && saidaP.length === pag.length - MARCADOR.length + d.texto.length);

/* ── Tamanho com a carteira real (local, fora do git) ── */
const arq = path.join(__dirname, 'dados', 'planilha.json');
if (fs.existsSync(arq)) {
  const P = JSON.parse(fs.readFileSync(arq, 'utf8'));
  const itens = [];
  P.abas.forEach((a, i) => a.linhas.forEach((l) => itens.push({ json: l, pairedItem: { item: i } })));
  const norm = rodar(no('normalizar-carteira'), { 'Ler Todos': P.todos, Abas: P.abas.map((a) => ({ aba: a.aba })), 'Ler Abas': { itens: itens }, 'Ler Existentes': [{}] });
  const linhas = norm.map((x) => { const r = Object.assign({}, x.json); delete r._acao; delete r._resumo; return r; });
  const t0 = Date.now();
  const real = dadosDe('admin', linhas);
  const kb = Buffer.byteLength(real.texto) / 1024;
  const por2307 = kb / linhas.length * 2307;
  console.log('  carteira local: ' + linhas.length + ' lojas, JSON ' + kb.toFixed(0) + ' KB (' + (Date.now() - t0) + ' ms); estimado para 2.307: ' + por2307.toFixed(0) + ' KB');
  prova('JSON estimado para 2.307 lojas < 1,5 MB', por2307 < 1536);
}

console.log((falhas ? '✗ ' : '✓ ') + ok + ' provas ok, ' + falhas + ' falha(s)');
process.exit(falhas ? 1 : 0);
