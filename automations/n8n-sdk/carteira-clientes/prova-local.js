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
prova('dados: consultores da tabela + contas, Marketing e Sem consultor no fim', JSON.stringify(d.obj.listas.consultores) === JSON.stringify(['Bianca', 'Gabriela', 'Vitor', 'Marketing', 'Sem consultor']));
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

prova('salvar: troca à mão marca a origem manual', rc.gravar.origem_consultor === 'manual' && !('marketing_desde' in rc.gravar));
const rMk = salvar('donizeti', { cnpj: '11111111000111', versao: 1, mudancas: { consultor: 'Marketing' } });
prova('salvar: mandar ao Marketing põe a loja na fila', rMk.acao === 'gravar' && rMk.gravar.origem_consultor === 'marketing' && /^\d{4}-\d{2}-\d{2}$/.test(rMk.gravar.marketing_desde));
prova('salvar: a troca à mão grava a origem e o dia; para o Marketing, sem dia', rc.gravar.origem_carteira.indexOf('Transferida de Bianca em ') === 0 && /^\d{4}-/.test(rc.gravar.distribuido_em) && rMk.gravar.distribuido_em === '');
prova('salvar: campo da distribuição não é editável → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { origem_consultor: 'manual' } })) === 400);

/* ── Montar Histórico (timeline da loja, 23/12) ── */
const codHist = no('montar-historico', { __WEBHOOK__: 'Webhook Histórico' });
const histDe = (body, linhas) => JSON.parse(rodar(codHist, { 'Webhook Histórico': [{ body: body }] }, linhas)[0].json.corpo);
const LH = [
  { id: 1, cnpj: '11111111000111', campo: 'canal', antes: '', depois: 'E-mail', quem: 'Bianca', em: '2026-12-17 02:24' },
  { id: 9, cnpj: '11111111000111', campo: 'consultor', antes: 'Bianca', depois: 'Marketing', quem: 'Distribuição automática', em: '2026-12-23 03:53' },
  { id: 10, cnpj: '11111111000111', campo: 'canal', antes: 'E-mail', depois: 'Visita', quem: 'Donizeti', em: '2026-12-23 03:53' },
  { id: 11, cnpj: '22222222000122', campo: 'canal', antes: '', depois: 'Lista', quem: 'Vitor', em: '2026-12-23 09:00' }
];
const hs = histDe({ cnpj: '11111111000111' }, LH);
prova('histórico: só a loja pedida', hs.ok && hs.itens.length === 3 && !hs.itens.some((x) => x.quem === 'Vitor'));
prova('histórico: mais nova primeiro; no mesmo minuto, a gravada por último', hs.itens.map((x) => x.quem).join() === 'Donizeti,Distribuição automática,Bianca');
prova('histórico: loja sem alteração (item vazio do n8n) → lista vazia', histDe({ cnpj: '33333333000133' }, [{}]).itens.length === 0);
prova('histórico: sem cnpj no pedido → lista vazia, sem erro', histDe(undefined, [{}]).itens.length === 0 && histDe({}, LH).itens.length === 0);

/* ── Classificar (temperatura, potencial e prioridade: documento de 22/12) ── */
const K = require('./classificar');
const H = '2026-12-23';
prova('classe: 6 meses antes pelo calendário', K.mesesAntes(H, 6) === '2026-06-23' && K.mesesAntes('2026-08-31', 6) === '2026-02-28');
prova('classe: 15/10 tem 2 meses em 15/12 (o exemplo do documento)', K.mesesCorridos('2026-10-15', '2026-12-15') === 2 && K.mesesCorridos('2026-10-16', '2026-12-15') === 1);
prova('classe: temperatura nas bordas', [['2026-12-23', 'QUENTE'], ['2026-09-23', 'QUENTE'], ['2026-09-22', 'MORNO'], ['2025-12-23', 'MORNO'], ['2025-12-22', 'FRIO'], ['', 'SEM HISTÓRICO']]
  .every((x) => K.temperaturaDe(x[0], H) === x[1]));
prova('classe: com Score vale a faixa dele', K.potencialDe('52', 'B', 40, 9e6) === 'B' && K.potencialDe('90', 'A+', 0, 0) === 'A+');
prova('classe: sem Score, compras ou volume', [[20, 0, 'A+'], [0, 1e6, 'A+'], [10, 0, 'A'], [0, 5e5, 'A'], [19, 999999, 'A'], [9, 499999, 'C'], [0, 0, 'C']]
  .every((x) => K.potencialDe('', 'SEM HISTORICO', x[0], x[1]) === x[2]));
prova('classe: data no lugar do Score não vale', K.potencialDe('2026-10-17', 'A+', 6, 162530) === 'C');
const cruz = { QUENTE: ['1 - Ativo estratégico', '3 - Manter ativo'], MORNO: ['2 - Recuperar', '4 - Desenvolver'], FRIO: ['2 - Recuperar', '5 - Reconquistar'], 'SEM HISTÓRICO': ['4 - Desenvolver', '4 - Desenvolver'] };
prova('classe: as 8 células do cruzamento', Object.keys(cruz).every((t) => ['A+', 'A', 'B', 'C'].every((p, i) => K.prioridadeDe({ temperatura: t, potencial: p }, H) === cruz[t][i < 2 ? 0 : 1])));
const onb = (distribuido, cadastro, uc) => K.prioridadeDe({ temperatura: K.temperaturaDe(uc || '', H), potencial: 'C', distribuido: distribuido, cadastro: cadastro }, H);
prova('classe: onboarding pede as três condições', onb('2026-12-01', '2026-11-20') === '0 - Onboarding' && onb('2026-12-01', '2026-10-22') === '4 - Desenvolver' &&
  onb('', '2026-11-20') === '4 - Desenvolver' && onb('2026-12-01', '2026-11-20', '2026-12-10') === '3 - Manter ativo');
prova('classe: onboarding nas bordas (60 dias, 2 meses)', onb('2026-10-24', '2026-10-23') === '0 - Onboarding' && onb('2026-10-23', '2026-10-23') === '4 - Desenvolver');
prova('classe: dia da distribuição pela origem da planilha', K.distribuidoEm({ origem_carteira: 'Distribuicao 14/12' }, H) === '2026-12-14' &&
  K.distribuidoEm({ origem_carteira: 'Cadastro novo 09-11-2026 em 18/11' }, H) === '2026-11-18' && K.distribuidoEm({ origem_carteira: 'Carteira Atual' }, H) === '' &&
  K.distribuidoEm({ origem_carteira: 'Distribuicao 28/12' }, H) === '2025-12-28' && K.distribuidoEm({ distribuido_em: '2026-12-20', origem_carteira: 'x 01/01' }, H) === '2026-12-20');
const plan = { ultima_compra: '2026-12-01', veiculos: '30', volume_total: '90000', primeira_compra: '2022-01-10', score: '' };
const cl = K.classificar(plan, { cad: '2020-01-01', n: 12, vol: 300000, pc: '2023-05-01', uc: '2026-07-01' }, H, true);
prova('classe: CNPJ no banco, vale o banco (a planilha guarda venda cancelada)', cl.ultima_compra === '2026-07-01' && cl.temperatura === 'MORNO' && cl.veiculos === '12' &&
  cl.volume_total === '300000' && cl.ticket_medio === '25000' && cl.primeira_compra === '2023-05-01' && cl.potencial === 'A' && cl.prioridade === '2 - Recuperar');
prova('classe: no banco e sem compra nenhuma = SEM HISTÓRICO', K.classificar(plan, { cad: '2020-01-01' }, H, true).temperatura === 'SEM HISTÓRICO');
prova('classe: CNPJ fora do banco, vale a planilha; compra no futuro não conta', K.classificar(plan, {}, H, true).potencial === 'A+' && K.classificar(plan, {}, H, true).temperatura === 'QUENTE' &&
  K.classificar(Object.assign({}, plan, { ultima_compra: '2026-12-31' }), {}, H, true).ultima_compra === '');

/* ── Distribuir (distribuição automática, regras de 23/12) ── */
const AGORA = '2026-12-23 05:30';
const codDist = no('distribuir', { __WLS__: '[7,4]' }).replace('agoraBr(), aMao', JSON.stringify(AGORA) + ', aMao');
prova('dist: dia fixo trocado na prova e nenhum marcador sobrando', codDist.indexOf(JSON.stringify(AGORA)) > 0 && !/__WLS__|__CLASSIFICAR__|module\.exports/.test(codDist));
const contasDist = usuarios.map((u) => Object.assign({}, u, { segmento: { bianca: 'Leves', gabriela: 'Leves' }[u.usuario] || '' }))
  .concat([Object.assign(linha({ usuario: 'patricia', nome: 'Patricia', senha: '1234', consultor: 'Patricia' }, SAL), { segmento: 'Pesados' }),
    Object.assign(linha({ usuario: 'vitor', nome: 'Vitor', senha: '1234', consultor: 'Vitor' }, SAL), { segmento: 'Pesados' })]);
const cart = (cnpj, consultor, extra) => Object.assign(vazio(), { cnpj: cnpj, razao_social: 'L' + cnpj.slice(-3), consultor: consultor }, extra || {});
const pacote = (arr) => ({ structuredContent: { columns: ['total', 'linhas'], rows: [[arr.length, JSON.stringify(arr)]] } });
const COLS_D = { lojas: ['id', 'cnpj', 'nome', 'wl', 'cad', 'uf', 'cidade', 'tel', 'ok'], acessos: ['id', 'ua'], ofertas: ['id', 'uo'], compras: ['id', 'n', 'vol', 'pc', 'uc'] };
/* b: [id, cnpj, wl, cadastro, última oferta, último acesso, compras [n, vol, pc, uc], ok] */
function rodaDist(carteira, b, op) {
  op = op || {};
  const lojas = b.map((x) => [x[0], x[1], 'Loja ' + x[0], x[2], x[3], 'SP', 'Campinas', '19999990000', x[7] === undefined ? 1 : x[7]]);
  const resp = op.respostas || [pacote(lojas), pacote(b.filter((x) => x[5]).map((x) => [x[0], x[5]])), pacote([[99999, '2026-12-22']].concat(b.filter((x) => x[4]).map((x) => [x[0], x[4]]))), pacote(b.filter((x) => x[6]).map((x) => [x[0]].concat(x[6])))];
  const nos = { 'Ler Carteira': carteira, 'Ler Contas': op.contas || contasDist, 'Montar Consultas': Object.keys(COLS_D).map((k) => ({ queryName: k, cols: COLS_D[k] })), 'MCP Distribuição': resp };
  if (op.aMao) nos.Rodar = [{}];
  let cod = codDist;
  if (op.extra) cod = cod.replace('aMao ? {} : { maxVoltam: MAX_VOLTAM }', op.extra);
  return rodar(cod, nos, [{}])[0].json;
}
const aplica = (carteira, D) => carteira.map((r) => Object.assign({}, r, D.atualizar.find((x) => x.cnpj === r.cnpj) || {})).concat(D.inserir.map((r) => Object.assign({}, r)));
const base = [
  cart('00000000000101', 'Bianca', { origem_carteira: 'Carteira Atual', score: '80', potencial: 'A', feedback_cliente: 'ligar em janeiro' }), cart('00000000000102', 'Bianca'), cart('00000000000103', 'Bianca'),
  cart('00000000000201', 'Gabriela'), cart('00000000000202', 'Gabriela'),
  cart('00000000000301', 'Patricia', { carteira: 'pesados' }), cart('00000000000302', 'Patricia', { carteira: 'pesados' }), cart('00000000000401', 'Vitor', { carteira: 'pesados' }),
  cart('00000000000501', 'Marketing', { origem_consultor: 'marketing', marketing_desde: '2026-12-01', versao: 2 }),
  cart('00000000000502', 'Bianca', { origem_consultor: 'distribuicao', distribuido_em: '2026-04-01' }),
  cart('00000000000503', 'Bianca', { origem_consultor: 'manual' }),
  cart('00000000000504', 'Marketing', { origem_consultor: 'marketing', marketing_desde: '2026-12-20' }),
  cart('00000000000505', 'Sem consultor'), cart('00000000000506', 'Gabriela'),
  cart('00000000000507', 'Gabriela', { data_ultimo_contato: '2026-06-23' }), cart('00000000000508', 'Gabriela', { data_ultimo_contato: '2026-06-22' }),
  cart('00000000000509', 'Gabriela', { data_ultimo_contato: '2027-01-10' }), cart('00000000000510', 'Sem consultor', { data_ultimo_contato: '2026-12-01' })
];
const of = '2026-12-10';
const banco1 = [
  [101, '00000000000101', 7, '2020-01-01', of, of, [3, 90000, '2024-01-01', '2026-11-01']], [102, '00000000000102', 7, '2020-01-01', of, of], [103, '00000000000103', 7, '2020-01-01', of, of],
  [201, '00000000000201', 7, '2020-01-01', of, of], [202, '00000000000202', 7, '2020-01-01', '2026-06-23', of], [301, '00000000000301', 4, '2020-01-01', of, of],
  [302, '00000000000302', 4, '2020-01-01', of, of], [401, '00000000000401', 4, '2020-01-01', of, of],
  [501, '00000000000501', 7, '2026-12-01', '2026-12-22', '2026-12-22'], [502, '00000000000502', 7, '2026-01-10', '2026-06-22', '2026-12-22'],
  [503, '00000000000503', 7, '2020-01-01', '2025-01-01', '2026-12-22'], [504, '00000000000504', 7, '2026-12-19', '2026-12-19', '2026-12-22'],
  [505, '00000000000505', 4, '2020-01-01', '2026-11-01', of], [601, '00000000000601', 7, '2022-05-01', null, '2026-08-01'],
  [602, '00000000000602', 7, '2026-12-01', '2026-12-20', '2026-12-20'], [603, '00000000000603', 7, '2026-12-22', null, null],
  [604, '00000000000603', 4, '2026-12-23', '2026-12-23', '2026-12-23'], [605, '00000000000605', 7, '2020-01-01', of, of, undefined, 0],
  [606, '00000000000101', 43, '2019-01-01', null, null, [2, 60000, '2023-01-01', '2026-12-05']]
];
const D1 = rodaDist(base, banco1);
const T1 = {}; aplica(base, D1).forEach((r) => { T1[r.cnpj.slice(-3)] = r; });
const mudou = (c) => D1.atualizar.find((x) => x.cnpj.slice(-3) === c) || {};
prova('dist: quem tem consultor e oferta em 6 meses fica com ele, sem selo', ['101', '102', '201', '202', '301'].every((c) => mudou(c).consultor === undefined && !T1[c].origem_consultor));
prova('dist: a oferta de exatos 6 meses conta; a de um dia antes não', T1['202'].consultor === 'Gabriela' && T1['502'].consultor === 'Marketing');
prova('dist: sem oferta em 6 meses vai ao Marketing, mesmo com acesso', T1['502'].origem_consultor === 'marketing' && T1['502'].marketing_desde === H && T1['502'].distribuido_em === '');
prova('dist: loja que o banco não acha vai ao Marketing e entra na contagem', T1['506'].consultor === 'Marketing' && D1.resumo.sem_banco === 3);
prova('dist: sem oferta mas com contato em 6 meses segue com o consultor', T1['507'].consultor === 'Gabriela' && D1.resumo.seguram_pelo_contato === 2);
prova('dist: contato antigo não segura; sem consultor e sem oferta vai ao Marketing', ['508', '510'].every((c) => T1[c].consultor === 'Marketing'));
prova('dist: contato registrado sem a data segura; só o feedback não', [['canal', 'Bianca'], ['resultado_contato', 'Bianca'], ['falei_com', 'Bianca'], ['feedback_cliente', 'Marketing']]
  .every((x) => ((rodaDist([cart('00000000000888', 'Bianca', { [x[0]]: 'x' })], []).atualizar[0] || {}).consultor || 'Bianca') === x[1]));
prova('dist: data abreviada é lida; texto e data impossível seguram a loja', [['23/09', 'Bianca'], ['27/10/26', 'Bianca'], ['24/12', 'Marketing'], ['01/02', 'Marketing'], ['01/02/2026', 'Marketing'], ['NÃO RETORNA', 'Bianca'], ['2026-12-40', 'Bianca'], ['2027-11-17', 'Bianca'], ['', 'Marketing']]
  .every((x) => { const D = rodaDist([cart('00000000000888', 'Bianca', { data_ultimo_contato: x[0] })], []); return ((D.atualizar[0] || {}).consultor || 'Bianca') === x[1]; }));
prova('dist: a origem vira "Transferida de <Nome> em DD/MM"', T1['502'].origem_carteira === 'Transferida de Bianca em 23/12' && T1['101'].origem_carteira === 'Carteira Atual');
prova('dist: troca à mão é respeitada', T1['503'].consultor === 'Bianca' && mudou('503').consultor === undefined);
prova('dist: Marketing com oferta nova vai a um consultor, com selo, versão e assinatura', ['Bianca', 'Gabriela'].indexOf(T1['501'].consultor) >= 0 && T1['501'].origem_consultor === 'distribuicao' &&
  T1['501'].distribuido_em === H && T1['501'].versao === 3 && T1['501'].alterado_por === 'Distribuição automática');
prova('dist: oferta de antes de entrar no Marketing não distribui', T1['504'].consultor === 'Marketing');
prova('dist: sem consultor e com oferta na Trucks2you vai ao Pesados com menos lojas', T1['505'].consultor === 'Vitor' && T1['505'].plataforma === 'Trucks2you');
prova('dist: loja com acesso e sem oferta entra com o Marketing', T1['601'].consultor === 'Marketing' && T1['601'].origem_carteira === 'Acesso à plataforma' && T1['601'].versao === 1);
prova('dist: loja nova com oferta entra já distribuída', T1['602'].origem_consultor === 'distribuicao' && T1['602'].versao === 1);
prova('dist: distribuída agora, cadastro de até 2 meses e sem compra = 0 - Onboarding; no Marketing, 4 - Desenvolver', T1['602'].prioridade === '0 - Onboarding' && T1['601'].prioridade === '4 - Desenvolver' && T1['504'].prioridade === '4 - Desenvolver');
prova('dist: CNPJ com duas lojas vira uma linha, com a plataforma da oferta', D1.inserir.filter((x) => x.cnpj === '00000000000603').length === 1 && T1['603'].plataforma === 'Trucks2you' && T1['603'].segmento === 'Pesados');
prova('dist: acento quebrado do cadastro volta a ser letra', rodar(codDist.slice(0, codDist.indexOf('/*__FIM_FUNCOES__*/')) + "return [acento('CUIABu00c1'), acento('S\\\\u00c3O PAULO'), acento('AU0099')];", {}, []).join() === 'CUIABÁ,SÃO PAULO,AU0099');
prova('dist: comitente, teste ou apagada não entra', !T1['605']);
prova('dist: compras somam todas as lojas do CNPJ, de qualquer canal', T1['101'].veiculos === '5' && T1['101'].volume_total === '150000' && T1['101'].ultima_compra === '2026-12-05' && T1['101'].primeira_compra === '2023-01-01');
prova('dist: classificação da planilha refeita', T1['101'].temperatura === 'QUENTE' && T1['101'].prioridade === '1 - Ativo estratégico');
prova('dist: campo de contato nunca é tocado', D1.atualizar.every((x) => !CAMPOS.some((c) => c.edit && c.col !== 'consultor' && c.col in x)));
prova('dist: toda loja sai classificada', Object.keys(T1).every((c) => T1[c].temperatura && T1[c].potencial && K.PRIORIDADES.indexOf(T1[c].prioridade) >= 0));
prova('dist: sem oferta e sem contato em 6 meses, só Marketing ou troca à mão', Object.keys(T1).every((c) => T1[c].ultima_oferta >= '2026-06-23' || T1[c].data_ultimo_contato >= '2026-06-23' || T1[c].consultor === 'Marketing' || T1[c].origem_consultor === 'manual'));
prova('dist: inserção com todas as colunas e nenhuma repetida em atualizar', D1.inserir.every((r) => CAMPOS.every((c) => c.col in r) && !D1.atualizar.some((x) => x.cnpj === r.cnpj)));
prova('dist: histórico igual às trocas de consultor', D1.historico.every((h) => h.campo === 'consultor' && T1[h.cnpj.slice(-3)].consultor === h.depois) &&
  D1.historico.filter((h) => !D1.inserir.some((x) => x.cnpj === h.cnpj)).length === D1.atualizar.filter((x) => x.consultor !== undefined).length);
const somaCons = Object.keys(D1.resumo.carteira_por_consultor).reduce((a, c) => a + D1.resumo.carteira_por_consultor[c].t, 0);
prova('dist: resumo fecha com a tabela', D1.resumo.total === Object.keys(T1).length && somaCons === D1.resumo.total && D1.resumo.novas === D1.inserir.length &&
  Object.keys(D1.resumo.carteira_por_consultor).every((c) => D1.resumo.carteira_por_consultor[c].t === Object.keys(T1).filter((k) => T1[k].consultor === c).length));
const D1b = rodaDist(aplica(base, D1), banco1);
prova('dist: rodar de novo não muda nada', D1b.atualizar.length === 0 && D1b.inserir.length === 0 && D1b.historico.length === 0);
/* contagem anda dentro da rodada: Bianca 3 x Gabriela 2 → Gabriela; 3 x 3, empate nas ativas → a de menos ativas */
const base2 = base.slice(0, 5).concat(['701', '702'].map((c) => cart('00000000000' + c, 'Marketing', { origem_consultor: 'marketing', marketing_desde: '2026-12-01' })));
const D2 = rodaDist(base2, banco1.slice(0, 5).map((x) => (x[0] < 200 ? x.slice(0, 5).concat(['2026-01-01']) : x)).concat([[701, '00000000000701', 7, '2020-01-01', '2026-12-20', of], [702, '00000000000702', 7, '2020-01-01', '2026-12-21', of]]));
const c2 = (c) => D2.atualizar.find((x) => x.cnpj === '00000000000' + c).consultor;
prova('dist: a contagem anda na rodada e o empate vai para quem tem menos ativas', c2('701') === 'Gabriela' && c2('702') === 'Bianca');
const D3 = rodaDist(base, banco1, { extra: '{ redistribuir: true }' });
const t3 = D3.resumo.carteira_por_consultor;
prova('dist: opção de redistribuir tudo dá o selo a todas com oferta e equilibra', D3.resumo.total === D1.resumo.total && Math.abs(t3.Bianca.t - t3.Gabriela.t) <= 1 && Math.abs(t3.Patricia.t - t3.Vitor.t) <= 1 &&
  Object.keys(t3).reduce((a, c) => a + t3[c].t, 0) === D3.resumo.total);
prova('dist: sem consultor do segmento, fica como estava com aviso', rodaDist([base[8]], [banco1[8]], { contas: usuarios }).resumo.avisos.length >= 2);
const erro = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
prova('dist: pacote incompleto do banco para a rodada', /Pacote incompleto/.test(erro(() => rodaDist(base, [], { respostas: [{ structuredContent: { columns: ['total', 'linhas'], rows: [[5, '[]']] } }, pacote([]), pacote([]), pacote([])] }))));
prova('dist: banco sem oferta recente para a rodada', /nenhuma oferta/.test(erro(() => rodaDist(base, [], { respostas: [pacote([]), pacote([]), pacote([[1, '2020-01-01']]), pacote([])] }))));
const muitas = Array.from({ length: 101 }, (_, i) => cart(String(70000000000000 + i), 'Bianca'));
prova('dist: a rodada agendada para se mais de 100 iriam ao Marketing; a feita à mão passa', /101 lojas iriam ao Marketing/.test(erro(() => rodaDist(muitas, banco1))) && rodaDist(muitas, banco1, { aMao: true }).resumo.ao_marketing.Bianca === 101);
prova('dist: linha SEM-CNPJ da planilha fica de fora', !rodaDist(base.concat([cart('SEM-CNPJ-1', 'Bianca')]), banco1).atualizar.some((x) => /^0+1$/.test(x.cnpj)));
/* Montar Consultas */
const cons = rodar(no('montar-consultas-dist', { __WLS__: '[7,4]', __HOJE__: H }), { 'Ler Carteira': base }, [{}]).map((i) => i.json);
const consMesmas = JSON.stringify(cons.map((c) => [c.queryName, c.cols])) === JSON.stringify(Object.keys(COLS_D).map((k) => [k, COLS_D[k]]));
prova('consultas: quatro, com as colunas que o Distribuir espera', consMesmas);
prova('consultas: acesso em 6 meses ou cadastro em 30 dias na plataforma, e todo CNPJ da carteira', cons[0].sql.indexOf("s1.whitelabel_id IN (7, 4)") > 0 && cons[0].sql.indexOf("al.created_at >= '2026-06-23'") > 0 &&
  cons[0].sql.indexOf("s1.created_at >= '2026-11-23'") > 0 && base.every((r) => cons[0].sql.indexOf("'" + r.cnpj + "'") > 0));
prova('consultas: uma linha só (total + JSON_ARRAYAGG), sem ROLLUP nem janela', cons.every((c) => /^SELECT \/\*\+ MAX_EXECUTION_TIME\(\d+\) \*\/ COUNT\(\*\) AS total/.test(c.sql) && !/ROLLUP|ROW_NUMBER|OVER\s*\(/i.test(c.sql)));
prova('consultas: comitente, teste e apagada marcadas (ok = 0)', cons[0].sql.indexOf('event_shops') > 0 && cons[0].sql.indexOf("NOT LIKE '%teste%'") > 0 && cons[0].sql.indexOf('s.deleted_at IS NULL') > 0);
prova('consultas: sem o dia fixo, usa o relógio de Brasília', /al\.created_at >= '20\d\d-\d\d-\d\d'/.test(rodar(no('montar-consultas-dist', { __WLS__: '[7,4]', __HOJE__: '' }), { 'Ler Carteira': base }, [{}])[0].json.sql));

/* ── Validar Senha (troca da senha, 21/12) ── */
const { sha256 } = require('../portal-paginas/sha256');
const codSenha = no('trocar-senha', { __SAL__: SAL, __CONFERIR__: 'Conferir Acesso (Senha)', __USUARIOS__: 'Ler Usuarios (Senha)', __WEBHOOK__: 'Webhook Senha' });
const senha = (u, corpo) => rodar(codSenha, {
  'Conferir Acesso (Senha)': [eu(u)], 'Ler Usuarios (Senha)': usuarios, 'Webhook Senha': [{ body: corpo }]
}, [eu(u)])[0].json;
const msgS = (r) => (r.acao === 'responder' ? r.status + ' ' + r.resposta.mensagem : 'gravar');
const rs = senha('bianca', { atual: '1234', nova: 'Carteira2027', confirma: 'Carteira2027' });
prova('senha: marcadores trocados', ['__CONFERIR__', '__USUARIOS__', '__WEBHOOK__', '__SAL__', '/*__SHA256__*/'].every((m) => codSenha.indexOf(m) < 0));
prova('senha: troca e grava só o hash novo', rs.acao === 'gravar' && rs.usuario === 'bianca' && Object.keys(rs.gravar).join() === 'senha_hash');
prova('senha: hash igual ao do gera-conta', rs.gravar.senha_hash === linha({ usuario: 'bianca', senha: 'Carteira2027' }, SAL).senha_hash && rs.gravar.senha_hash === sha256(SAL + 'bianca:Carteira2027'));
prova('senha: resposta ok', rs.resposta.ok === true);
prova('senha: atual errada → 400', /^400 A senha atual não confere/.test(msgS(senha('bianca', { atual: '4321', nova: 'Carteira2027', confirma: 'Carteira2027' }))));
prova('senha: sem atual → 400', /^400 A senha atual/.test(msgS(senha('bianca', { nova: 'Carteira2027', confirma: 'Carteira2027' }))));
prova('senha: curta → 400', /8 caracteres/.test(msgS(senha('bianca', { atual: '1234', nova: 'Abc1234', confirma: 'Abc1234' }))));
prova('senha: longa → 400', /64/.test(msgS(senha('bianca', { atual: '1234', nova: 'a1'.repeat(33), confirma: 'a1'.repeat(33) }))));
prova('senha: só letras → 400', /letras e números/.test(msgS(senha('bianca', { atual: '1234', nova: 'Carteiraa', confirma: 'Carteiraa' }))));
prova('senha: só números → 400', /letras e números/.test(msgS(senha('bianca', { atual: '1234', nova: '12345678', confirma: '12345678' }))));
prova('senha: com o usuário → 400', /usuário/.test(msgS(senha('bianca', { atual: '1234', nova: 'Bianca2027', confirma: 'Bianca2027' }))));
prova('senha: espaço na ponta → 400', /espaço/.test(msgS(senha('bianca', { atual: '1234', nova: ' Carteira2027', confirma: ' Carteira2027' }))));
prova('senha: confirmação diferente → 400', /confirmação/.test(msgS(senha('bianca', { atual: '1234', nova: 'Carteira2027', confirma: 'Carteira2028' }))));
prova('senha: acentos e espaço no meio aceitos', senha('bianca', { atual: '1234', nova: 'São Paulo 2027', confirma: 'São Paulo 2027' }).acao === 'gravar');
prova('senha: conta que só lê também troca', senha('leitor', { atual: '1234', nova: 'Carteira2027', confirma: 'Carteira2027' }).acao === 'gravar');
prova('senha: corpo em texto JSON', senha('admin', JSON.stringify({ atual: '1234', nova: 'Carteira2027', confirma: 'Carteira2027' })).acao === 'gravar');
prova('senha: corpo vazio → 400', msgS(senha('admin', null)).indexOf('400') === 0);
prova('senha: valor não-texto → 400', msgS(senha('admin', { atual: 1234, nova: 'Carteira2027', confirma: 'Carteira2027' })).indexOf('400') === 0);
const usuNova = usuarios.map((u) => (u.usuario === 'bianca' ? Object.assign({}, u, rs.gravar) : u));
const codConf = no('conferir-acesso', { __PAGINA__: 'carteira', __SAL__: SAL, __WEBHOOK__: 'W' });
const entra = (u, s, lista) => rodar(codConf, { W: [{ headers: { authorization: 'Basic ' + Buffer.from(u + ':' + s).toString('base64') } }] }, lista)[0].json.status;
prova('senha: depois de trocar, a nova entra e a antiga não', entra('bianca', 'Carteira2027', usuNova) === 200 && entra('bianca', '1234', usuNova) === 401);

/* ── Workflow gerado ── */
const { montar } = require('./monta_carteira');
const h = require('./monta_wf').ajudantes;
const wf = montar({}, h);
prova('wf: três webhooks ou dois sem a página', (wf.match(/n8n-nodes-base\.webhook/g) || []).length >= 2);
prova('wf: nenhum marcador sobrando, salvo o __SAL__', ['/*__CAMPOS__*/', '/*__COMUM__*/', '__CONFERIR__', '__USUARIOS__', '__WEBHOOK__', '__PAGINA__', '/*__SHA256__*/'].every((m) => wf.indexOf(m) < 0));
prova('wf: nenhum 401 abre a janela de login do navegador (sem WWW-Authenticate)', wf.indexOf('WWW-Authenticate') < 0);
prova('wf: o SAL só no envio', wf.indexOf('__SAL__') >= 0 && montar({ __SAL__: 'xyz' }, h).indexOf('__SAL__') < 0);

/* ── Página (Parte 5) ── */
const { html, MARCADOR } = require('./montar-pagina');
const { pecas } = require('./monta_carteira');
const pag = html();
prova('página: marcador uma vez só', pag.split(MARCADOR).length === 2);
prova('página: abre no escuro', /<html lang="pt-BR" data-tema="escuro">/.test(pag));
prova('página: sem requisição de rede no HTML', !/(src|href)="https?:/i.test(pag) && !/url\(https?:/i.test(pag));
prova('página: Recarregar e Salvar no mesmo diretório', pag.indexOf("'./carteira-dados'") > 0 && pag.indexOf("'./carteira-salvar'") > 0);
prova('página: nenhum fetch fora de recarregar, salvar, senha e histórico', (pag.match(/fetch\(/g) || []).length === 4 && pag.indexOf("'./carteira-historico'") > 0 && pag.indexOf("'./carteira-senha'") > 0);
prova('página: formulário de senha com os três campos', ['id="s-atual"', 'id="s-nova"', 'id="s-confirma"', 'autocomplete="current-password"', 'autocomplete="new-password"'].every((x) => pag.indexOf(x) > 0));
prova('página: janela de senha mostra o usuário (só leitura, preenchido com D.eu.usuario)', /<label class="fg">Usuário<input[^>]*id="s-usuario"[^>]*readonly/.test(pag) && !/id="s-usuario"[^>]*hidden/.test(pag) && pag.indexOf("$('#s-usuario').value = D.eu.usuario") > 0);
prova('página: Trocar de usuário na janela de senha recarrega e cai no login', pag.indexOf('id="s-trocar"') > 0 && pag.indexOf("function trocarUsuario() { sairDaTela('Saindo…', true); }") > 0 && pag.indexOf("$('#s-trocar').addEventListener('click', trocarUsuario);") > 0 && pag.indexOf('XMLHttpRequest') < 0);
prova('página: as quatro chamadas levam o login da memória, nunca o do navegador', (pag.match(/Authorization: window\.__AUTH__/g) || []).length === 4 && (pag.match(/credentials: 'omit'/g) || []).length === 4 && pag.indexOf('same-origin') < 0);
prova('página: sair esquece o login', pag.slice(pag.indexOf('function sairDaTela')).indexOf('window.__AUTH__ = null;') < 80);
prova('página: sem sessão, a tela é trocada por um aviso antes de recarregar (Trocar, Entrar de novo, 401)', (pag.match(/sairDaTela\(/g) || []).length >= 6 && pag.indexOf('document.body.innerHTML') > 0 && pag.indexOf('window.__CARTEIRA__ = null') > 0 && pag.indexOf("sairDaTela('Entrando de novo…', true)") > 0);
prova('página: glossário e rodapé', pag.indexOf('id="gloss"') > 0 && pag.indexOf('class="rodape"') > pag.indexOf('id="gloss"'));
prova('página: conta de consultor trava o filtro (sem troca de consultor)', pag.indexOf("D.eu.consultor && !D.eu.pode_trocar_consultor ? D.eu.consultor : ''") > 0 && pag.indexOf('fc.disabled = !!t;') > 0);
prova('página: a trava vale no recorte, mesmo se o select mudar', pag.indexOf('if (trava()) sel.consultor = trava();') > 0);
prova('página: Limpar filtros não solta a trava', pag.indexOf("if ((id === 'tudo' || id === f) && !$('#' + f).disabled) $('#' + f).value = LISTA_TODOS;") > 0);
prova('página: selo de distribuição automática na tabela e no painel, e o filtro', pag.indexOf('class="tag selo"') > 0 && (pag.match(/selo\(l\)/g) || []).length >= 3 && pag.indexOf('id="f-origem"') > 0);
prova('página: CSV fora das contas travadas (o botão sai e a função não roda)', pag.indexOf("if (trava()) $('#b-csv').remove(); else") > 0 && pag.indexOf('function csv() {\nif (trava()) return;') > 0);
const P = pecas(pag);
prova('peças: juntas dão a página', P.join('') === pag);
prova('peças: cada nó < 56 KB', P.every((p) => Buffer.byteLength('return [{ json: { p: ' + JSON.stringify(p) + ' } }];') < 56000));
const wfP = montar({}, h);
prova('wf: 6 webhooks com a página', (wfP.match(/n8n-nodes-base\.webhook/g) || []).length === 6);
prova('wf: o histórico passa pelo login e lê só o CNPJ pedido', wfP.indexOf('.add(whHist).to(usuHist).to(confHist).to(libHist.onTrue(lerHist') > 0 &&
  /name: 'Ler Histórico'[\s\S]*?operation: 'get', dataTableId: \{ __rl: true, mode: 'id', value: "xRliizI7yGUqb7N0"[\s\S]*?keyName: 'cnpj', condition: 'eq'/.test(wfP));
prova('wf: o GET da carteira devolve só a tela de login; a página sai do POST carteira-abrir', /name: "Webhook Login"[\s\S]{0,120}httpMethod: "GET", path: "paineis\/carteira"/.test(wfP) && /name: "Webhook Página"[\s\S]{0,120}httpMethod: "POST", path: "paineis\/carteira-abrir"/.test(wfP) && wfP.indexOf('.add(whLogin).to(telaDeLogin)') > 0);
prova('wf: senha grava na Acesso Paineis pelo usuário', wfP.indexOf("path: \"paineis/carteira-senha\"") > 0 &&
  /name: ['"]Gravar Senha['"][\s\S]*?operation: 'update', dataTableId: \{ __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX"[\s\S]*?keyName: 'usuario'/.test(wfP));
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
