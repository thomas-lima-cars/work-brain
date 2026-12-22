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
prova('salvar: campo da distribuição não é editável → 400', st(salvar('admin', { cnpj: '11111111000111', versao: 1, mudancas: { origem_consultor: 'manual' } })) === 400);

/* ── Distribuir (distribuição automática, 21/12) ── */
const AGORA = '2026-12-23 05:30';
const codDist = no('distribuir').replace('pacotes.lojas, pacotes.ativos, agoraBr());', 'pacotes.lojas, pacotes.ativos, ' + JSON.stringify(AGORA) + ');');
prova('dist: dia fixo trocado na prova', codDist.indexOf(JSON.stringify(AGORA)) > 0);
const contasDist = usuarios.map((u) => Object.assign({}, u, { segmento: { bianca: 'Leves', gabriela: 'Leves' }[u.usuario] || '' }))
  .concat([Object.assign(linha({ usuario: 'patricia', nome: 'Patricia', senha: '1234', consultor: 'Patricia' }, SAL), { segmento: 'Pesados' }),
    Object.assign(linha({ usuario: 'vitor', nome: 'Vitor', senha: '1234', consultor: 'Vitor' }, SAL), { segmento: 'Pesados' })]);
const cart = (cnpj, consultor, extra) => Object.assign(vazio(), { cnpj: cnpj, razao_social: 'L' + cnpj.slice(-3), consultor: consultor }, extra || {});
const pacote = (arr) => ({ structuredContent: { columns: ['total', 'linhas'], rows: [[arr.length, JSON.stringify(arr)]] } });
const lojaB = (id, cnpj, wl, cad, uo, ua) => [id, cnpj, 'Loja ' + id, wl, cad, 'SP', 'Campinas', '19999990000', uo, ua];
function rodaDist(carteira, lojasBanco, ativos, contas, respostas) {
  const pedidos = [{ queryName: 'lojas', cols: ['id', 'cnpj', 'nome', 'wl', 'cad', 'uf', 'cidade', 'tel', 'uo', 'ua'] }, { queryName: 'ativos', cols: null }];
  return rodar(codDist, {
    'Ler Carteira': carteira, 'Ler Contas': contas || contasDist, 'Montar Consultas': pedidos,
    'MCP Distribuição': respostas || [pacote(lojasBanco), pacote(ativos)]
  }, [{}])[0].json;
}
const base = [
  cart('00000000000101', 'Bianca'), cart('00000000000102', 'Bianca'), cart('00000000000103', 'Bianca'),
  cart('00000000000201', 'Gabriela'), cart('00000000000202', 'Gabriela'),
  cart('00000000000301', 'Patricia', { carteira: 'pesados' }), cart('00000000000302', 'Patricia', { carteira: 'pesados' }),
  cart('00000000000401', 'Vitor', { carteira: 'pesados' }),
  cart('00000000000501', 'Marketing', { origem_consultor: 'marketing', plataforma: 'Cars2You', marketing_desde: '2026-12-01', versao: 2 }),
  cart('00000000000502', 'Bianca', { origem_consultor: 'distribuicao', plataforma: 'Cars2You', ultimo_acesso: '2026-05-01', distribuido_em: '2026-04-01' }),
  cart('00000000000503', 'Renata', { origem_consultor: 'manual', plataforma: 'Cars2You', ultima_oferta: '2026-12-22' }),
  cart('00000000000504', 'Marketing', { origem_consultor: 'marketing', plataforma: 'Cars2You', marketing_desde: '2026-12-20' })
];
const banco1 = [
  lojaB(9501, '00000000000501', 7, '2026-12-01', '2026-12-22', '2026-12-22'),
  lojaB(9502, '00000000000502', 7, '2026-01-10', '2026-03-01', '2026-05-01'),
  lojaB(9504, '00000000000504', 7, '2026-12-19', '2026-12-19', '2026-12-22'),
  lojaB(9601, '00000000000601', 4, '2026-12-22', '2026-12-22', '2026-12-22'),
  lojaB(9602, '00000000000602', 7, '2026-12-22', null, '2026-12-22'),
  lojaB(9603, '00000000000101', 7, '2026-12-22', '2026-12-22', '2026-12-22'),
  lojaB(9604, '00000000000603', 7, '2026-12-22', null, null), lojaB(9605, '00000000000603', 4, '2026-12-23', '2026-12-23', '2026-12-23')
];
const D1 = rodaDist(base, banco1, ['00000000000101', '00000000000201', '00000000000202']);
const atu = (c) => D1.atualizar.find((x) => x.cnpj === c);
const ins = (c) => D1.inserir.find((x) => x.cnpj === c);
prova('dist: Marketing com oferta vai para o Leves com menos lojas (Gabriela 2 < Bianca 3)', atu('00000000000501') && atu('00000000000501').consultor === 'Gabriela' &&
  atu('00000000000501').origem_consultor === 'distribuicao' && atu('00000000000501').distribuido_em === '2026-12-23');
prova('dist: a troca sobe a versão e assina', atu('00000000000501').versao === 3 && atu('00000000000501').alterado_por === 'Distribuição automática');
prova('dist: distribuída sem acesso em 6 meses volta ao Marketing', atu('00000000000502') && atu('00000000000502').consultor === 'Marketing' &&
  atu('00000000000502').origem_consultor === 'marketing' && atu('00000000000502').marketing_desde === '2026-12-23');
prova('dist: troca à mão fica como está', !atu('00000000000503'));
prova('dist: oferta antes de entrar no Marketing não distribui', !atu('00000000000504') || atu('00000000000504').consultor === undefined);
prova('dist: cadastro novo da Trucks2you com oferta entra e vai para o Pesados com menos lojas (Vitor 1 < Patricia 2)',
  ins('00000000000601') && ins('00000000000601').consultor === 'Vitor' && ins('00000000000601').origem_consultor === 'distribuicao' &&
  ins('00000000000601').plataforma === 'Trucks2you' && ins('00000000000601').segmento === 'Pesados' && ins('00000000000601').versao === 1);
prova('dist: cadastro novo sem oferta entra com o Marketing', ins('00000000000602') && ins('00000000000602').consultor === 'Marketing' &&
  ins('00000000000602').origem_consultor === 'marketing' && ins('00000000000602').marketing_desde === '2026-12-22' && ins('00000000000602').razao_social === 'Loja 9602');
prova('dist: loja nova com CNPJ da carteira não entra nem mexe', !ins('00000000000101') && !atu('00000000000101'));
prova('dist: CNPJ com duas lojas vira uma linha, plataforma da oferta mais recente', D1.inserir.filter((x) => x.cnpj === '00000000000603').length === 1 &&
  ins('00000000000603').plataforma === 'Trucks2you' && ins('00000000000603').ultima_oferta === '2026-12-23');
prova('dist: a nova não aparece também em atualizar', !D1.atualizar.some((x) => x.cnpj === '00000000000601'));
prova('dist: histórico de cada troca', D1.historico.length === 4 && D1.historico.every((h) => h.campo === 'consultor' && h.quem === 'Distribuição automática') &&
  D1.historico.some((h) => h.cnpj === '00000000000502' && h.antes === 'Bianca' && h.depois === 'Marketing'));
prova('dist: inserção com todas as colunas', D1.inserir.every((r) => CAMPOS.every((c) => c.col in r)));
prova('dist: resumo', D1.resumo.novas === 3 && D1.resumo.voltaram === 1 && D1.resumo.distribuidas.Gabriela === 1 && D1.resumo.distribuidas.Vitor === 1 &&
  D1.resumo.corte_6_meses === '2026-06-23' && D1.resumo.avisos.length === 0);
/* contagem anda dentro da rodada: duas lojas de Leves no mesmo dia, Bianca 3 x Gabriela 2 */
const base2 = base.slice(0, 5).concat([
  cart('00000000000701', 'Marketing', { origem_consultor: 'marketing', plataforma: 'Cars2You', marketing_desde: '2026-12-01' }),
  cart('00000000000702', 'Marketing', { origem_consultor: 'marketing', plataforma: 'Cars2You', marketing_desde: '2026-12-01' })]);
const D2 = rodaDist(base2, [lojaB(1, '00000000000701', 7, '2026-12-01', '2026-12-20', '2026-12-20'), lojaB(2, '00000000000702', 7, '2026-12-01', '2026-12-21', '2026-12-21')], ['00000000000201']);
const c2 = (c) => D2.atualizar.find((x) => x.cnpj === c).consultor;
/* 1ª: Gabriela (2 < 3) → 3 x 3; empate: ativas Bianca 0 x Gabriela 2 (201 ativa + a nova) → Bianca */
prova('dist: a contagem anda na rodada e o empate vai para quem tem menos ativas', c2('00000000000701') === 'Gabriela' && c2('00000000000702') === 'Bianca');
const D3 = rodaDist([cart('00000000000801', 'Marketing', { origem_consultor: 'marketing', plataforma: 'Cars2You', marketing_desde: '2026-12-01' })],
  [lojaB(3, '00000000000801', 7, '2026-12-01', '2026-12-20', '2026-12-20')], [], usuarios);
prova('dist: sem consultor do segmento, segue no Marketing com aviso', !D3.atualizar.some((x) => x.consultor) && D3.resumo.avisos.length >= 2);
let erroPac = '';
try { rodaDist(base, [], [], null, [{ structuredContent: { columns: ['total', 'linhas'], rows: [[5, '[]']] } }, pacote([])]); } catch (e) { erroPac = e.message; }
prova('dist: pacote incompleto do banco para a rodada', /Pacote incompleto/.test(erroPac));
const D4 = rodaDist(base, banco1.slice(0, 1).map((l) => l.slice(0, 8).concat(['2026-12-22', '2026-12-22'])), []);
prova('dist: rodar de novo no mesmo estado não duplica', rodaDist(base.map((r) => (r.cnpj === '00000000000501' ? Object.assign({}, r, D4.atualizar[0]) : r)),
  banco1.slice(0, 1), []).atualizar.every((x) => x.cnpj !== '00000000000501' || x.consultor === undefined));

prova('dist: linha SEM-CNPJ da planilha fica de fora', !rodaDist(base.concat([cart('SEM-CNPJ-1', 'Bianca')]), banco1, []).atualizar.some((x) => /^0+1$/.test(x.cnpj)));
/* Montar Consultas */
const codCons = no('montar-consultas-dist', { __INICIO__: '2026-12-22' });
const cons = rodar(codCons, { 'Ler Carteira': base }, [{}]).map((i) => i.json);
prova('consultas: duas, lojas e ativos', cons.length === 2 && cons[0].queryName === 'lojas' && cons[1].queryName === 'ativos');
prova('consultas: lojas desde o início e os acompanhados pelo CNPJ', cons[0].sql.indexOf("s.created_at >= GREATEST('2026-12-22', DATE_SUB(CURDATE(), INTERVAL 30 DAY))") > 0 &&
  cons[0].sql.indexOf("'00000000000501'") > 0 && cons[0].sql.indexOf("'00000000000503'") < 0);
prova('consultas: ativos só da carteira, com piso de id e 6 meses', cons[1].sql.indexOf("'00000000000101'") > 0 && cons[1].sql.indexOf("'00000000000501'") < 0 &&
  /al\.id > \d+ AND al\.created_at >= DATE_SUB\(CURDATE\(\), INTERVAL 6 MONTH\)/.test(cons[1].sql));
prova('consultas: uma linha só (total + JSON_ARRAYAGG), sem ROLLUP nem janela', cons.every((c) => /^SELECT (COUNT\(\*\)|0) AS total/.test(c.sql) && !/ROLLUP|ROW_NUMBER|OVER\s*\(/i.test(c.sql)));
prova('consultas: comitente e teste fora, só WL 4 e 7', cons[0].sql.indexOf('event_shops') > 0 && cons[0].sql.indexOf("NOT LIKE '%teste%'") > 0 && cons[0].sql.indexOf('whitelabel_id IN (4, 7)') > 0);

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
prova('página: nenhum fetch fora de recarregar, salvar e senha', (pag.match(/fetch\(/g) || []).length === 3 && pag.indexOf("'./carteira-senha'") > 0);
prova('página: formulário de senha com os três campos', ['id="s-atual"', 'id="s-nova"', 'id="s-confirma"', 'autocomplete="current-password"', 'autocomplete="new-password"'].every((x) => pag.indexOf(x) > 0));
prova('página: janela de senha mostra o usuário (só leitura, preenchido com D.eu.usuario)', /<label class="fg">Usuário<input[^>]*id="s-usuario"[^>]*readonly/.test(pag) && !/id="s-usuario"[^>]*hidden/.test(pag) && pag.indexOf("$('#s-usuario').value = D.eu.usuario") > 0);
prova('página: Trocar de usuário na janela de senha recarrega e cai no login', pag.indexOf('id="s-trocar"') > 0 && pag.indexOf("function trocarUsuario() { sairDaTela('Saindo…', true); }") > 0 && pag.indexOf("$('#s-trocar').addEventListener('click', trocarUsuario);") > 0 && pag.indexOf('XMLHttpRequest') < 0);
prova('página: as três chamadas levam o login da memória, nunca o do navegador', (pag.match(/Authorization: window\.__AUTH__/g) || []).length === 3 && (pag.match(/credentials: 'omit'/g) || []).length === 3 && pag.indexOf('same-origin') < 0);
prova('página: sair esquece o login', pag.slice(pag.indexOf('function sairDaTela')).indexOf('window.__AUTH__ = null;') < 80);
prova('página: sem sessão, a tela é trocada por um aviso antes de recarregar (Trocar, Entrar de novo, 401)', (pag.match(/sairDaTela\(/g) || []).length >= 6 && pag.indexOf('document.body.innerHTML') > 0 && pag.indexOf('window.__CARTEIRA__ = null') > 0 && pag.indexOf("sairDaTela('Entrando de novo…', true)") > 0);
prova('página: glossário e rodapé', pag.indexOf('id="gloss"') > 0 && pag.indexOf('class="rodape"') > pag.indexOf('id="gloss"'));
prova('página: conta de consultor trava o filtro (sem troca de consultor)', pag.indexOf("D.eu.consultor && !D.eu.pode_trocar_consultor ? D.eu.consultor : ''") > 0 && pag.indexOf('fc.disabled = !!t;') > 0);
prova('página: a trava vale no recorte, mesmo se o select mudar', pag.indexOf('if (trava()) sel.consultor = trava();') > 0);
prova('página: Limpar filtros não solta a trava', pag.indexOf("if (!$('#' + f.id).disabled) $('#' + f.id).value = LISTA_TODOS;") > 0);
const P = pecas(pag);
prova('peças: juntas dão a página', P.join('') === pag);
prova('peças: cada nó < 56 KB', P.every((p) => Buffer.byteLength('return [{ json: { p: ' + JSON.stringify(p) + ' } }];') < 56000));
const wfP = montar({}, h);
prova('wf: 5 webhooks com a página', (wfP.match(/n8n-nodes-base\.webhook/g) || []).length === 5);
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
