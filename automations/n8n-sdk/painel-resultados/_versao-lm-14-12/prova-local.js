/* Provas do Painel de Resultados, sem banco e sem n8n.

     node prova-local.js

   Dado sintético (nenhum dado real de loja): monta as entradas dos nós à mão e
   confere Juntar Respostas, Montar Consultas e Montar Painel. Se existir
   dados-local.json (coleta real), confere também os números de 14/12. */

const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');

let ok = 0; let falhas = 0;
const prova = (nome, cond, detalhe) => {
  if (cond) { ok++; return; }
  falhas++;
  console.log('✗ ' + nome + (detalhe !== undefined ? ' — ' + JSON.stringify(detalhe) : ''));
};
const lanca = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const item = (o) => ({ json: o });

/* ── Juntar Respostas ─────────────────────────────────────────────────── */
const resp = [
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'AAA1B23', 'Veículo': 'Carro A', 'ANO/MODELO': '2024/2025', FIPE: 100000, 'VALOR DO LANCE': 70000,
    'RAZÃO SOCIAL': 'LOJA UM LTDA', CNPJ: '11.111.111/0001-11', 'E-MAIL ': 'a@x', CONTATO: '1', 'ID CARS2YOU': 1, 'APROVAÇÃO LM ': 'APROVADO', EVENTO: 'Evento X', PASSAGENS: 1 },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'BBB-2C34', 'Veículo': 'Carro B', 'VALOR DO LANCE': 50000, CNPJ: '22222222000122', 'ID CARS2YOU': 2,
    'APROVAÇÃO LM ': 'contra', 'VALOR CONTRA': 54517.56, EVENTO: 'Evento X' },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'CCC3D45', 'ID CARS2YOU': 3, 'APROVAÇÃO LM ': 'RETIRAR ANUNCIO', EVENTO: 'Evento Y', CNPJ: '33333333000133' },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'DDD4E56', 'ID CARS2YOU': 4, 'APROVAÇÃO LM ': 'APROVADO', EVENTO: 'Evento Y', CNPJ: '44444444000144' },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'EEE5F67', 'ID CARS2YOU': 5, 'APROVAÇÃO LM ': 'RETIRAR ANUNCIO', EVENTO: 'Evento Y', CNPJ: '55555555000155' },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'FFF6G78', 'ID CARS2YOU': 6, 'APROVAÇÃO LM ': 'CONTRA', 'VALOR CONTRA': 40282.52, EVENTO: 'Evento Y', CNPJ: '66666666000166' }
];
const contraAba = [
  { 'DATA DO EVENTO': '04/12/2026', PLACA: 'GGG7H89', 'MODELO ': 'Carro G', 'VALOR DA CONTRAPROPOSTA LM': 36800, 'RETORNO CLIENTE ': 34000,
    'RAZÃO SOCIAL': 'LOJA SETE', CNPJ: '77777777000177', 'APROVAÇÃO LM ': 'APROVADO', 'ID DO ANUNCIO': 7 },
  { 'DATA DO EVENTO': '07/12/2026', PLACA: 'HHH8I90', 'MODELO ': 'Carro H', 'VALOR DA CONTRAPROPOSTA LM': 52100, 'RETORNO CLIENTE ': 'ACEITO',
    CNPJ: '88888888000188', 'APROVAÇÃO LM ': 'REPROVADO', 'ID DO ANUNCIO': 8 }
];
const nosJ = (extra) => Object.assign({
  'Ler Resposta': resp.map(item), 'Ler Contraproposta': contraAba.map(item),
  'Dados do E-mail': [item({ arquivo: 'teste.xlsx', recebido_em: '2026-12-09 15:50' })]
}, extra || {});
const J = roda('juntar-respostas.js', nosJ())[0].json;
const A = J.acumulado;
prova('juntar: 8 anúncios', Object.keys(A.r).length === 8, Object.keys(A.r));
prova('juntar: resposta 6, contra 2', J.resumo.resposta === 6 && J.resumo.contraproposta === 2, J.resumo);
prova('juntar: cabeçalho com espaço e acento', A.r[1].aprov === 'APROVADO' && A.r[1].razao === 'LOJA UM LTDA');
prova('juntar: aprovação minúscula normaliza', A.r[2].aprov === 'CONTRA');
prova('juntar: data dd/mm/aaaa vira ISO', A.r[1].data === '2026-12-09');
prova('juntar: placa sem hífen', A.r[2].placa === 'BBB2C34');
prova('juntar: CNPJ só dígitos', A.r[1].cnpj === '11111111000111');
prova('juntar: valor contra com centavos', A.r[2].vcontra === 54517.56);
prova('juntar: contra fora da resposta vira CONTRA implícito', A.r[7].aprov === 'CONTRA' && A.r[7].aprov_final === 'APROVADO');
prova('juntar: retorno numérico', A.r[7].retorno === 'CONTRA DO COMPRADOR' && A.r[7].retorno_valor === 34000);
prova('juntar: retorno ACEITO', A.r[8].retorno === 'ACEITO' && A.r[8].retorno_valor === null);
prova('juntar: MODELO da aba contra vira veículo', A.r[7].veiculo === 'Carro G');

const J2 = roda('juntar-respostas.js', nosJ({ 'Ler Acumulado': [item(A)] }))[0].json;
prova('juntar: reprocessar não duplica', Object.keys(J2.acumulado.r).length === 8 && J2.acumulado.arquivos.length === 1 && J2.resumo.reprocessado);
prova('juntar: reprocessar mantém igual', JSON.stringify(J2.acumulado.r) === JSON.stringify(A.r));
const copiaA = JSON.stringify(A);

/* e-mail seguinte: a contra do anúncio 2 teve desfecho, e o 1 foi respondido de novo */
const J3 = roda('juntar-respostas.js', {
  'Ler Resposta': [item({ 'DATA DO EVENTO': '09/12/2026', 'ID CARS2YOU': 1, 'APROVAÇÃO LM': 'RETIRAR ANUNCIO' })],
  'Ler Contraproposta': [item({ 'DATA DO EVENTO': '09/12/2026', 'VALOR DA CONTRAPROPOSTA LM': 54600, 'RETORNO CLIENTE': 52000, 'APROVAÇÃO LM': 'REPROVADO', 'ID DO ANUNCIO': 2 })],
  'Dados do E-mail': [item({ arquivo: 'teste2.xlsx', recebido_em: '2026-12-10 10:00' })], 'Ler Acumulado': [item(A)]
})[0].json.acumulado;
prova('juntar: desfecho não apaga a resposta', J3.r[2].aprov === 'CONTRA' && J3.r[2].vcontra === 54517.56 && J3.r[2].aprov_final === 'REPROVADO');
prova('juntar: resposta mais nova sobrescreve', J3.r[1].aprov === 'RETIRAR ANUNCIO' && J3.r[1].razao === 'LOJA UM LTDA');
prova('juntar: dois arquivos', J3.arquivos.length === 2);
const J4 = roda('juntar-respostas.js', {
  'Ler Resposta': [item({ 'DATA DO EVENTO': '09/12/2026', 'ID CARS2YOU': 1, 'APROVAÇÃO LM': 'APROVADO' })],
  'Dados do E-mail': [item({ arquivo: 'velho.xlsx', recebido_em: '2026-12-09 08:00' })], 'Ler Acumulado': [item(J3)]
})[0].json.acumulado;
prova('juntar: e-mail mais velho não sobrescreve', J4.r[1].aprov === 'RETIRAR ANUNCIO');

prova('juntar: não mexe no acumulado anterior', JSON.stringify(A) === copiaA);
prova('juntar: aprovação desconhecida falha alto',
  (lanca(() => roda('juntar-respostas.js', nosJ({ 'Ler Resposta': [item({ 'DATA DO EVENTO': '09/12/2026', 'ID CARS2YOU': 9, 'APROVAÇÃO LM': 'TALVEZ' })] }))) || '').indexOf('TALVEZ') >= 0);
prova('juntar: coluna obrigatória faltando falha alto',
  (lanca(() => roda('juntar-respostas.js', nosJ({ 'Ler Resposta': [item({ 'DATA DO EVENTO': '09/12/2026', 'ID CARS2YOU': 9 })] }))) || '').indexOf('aprov') >= 0);
prova('juntar: anexo vazio falha alto',
  !!lanca(() => roda('juntar-respostas.js', nosJ({ 'Ler Resposta': [], 'Ler Contraproposta': [] }))));
prova('juntar: sem data do e-mail falha alto',
  !!lanca(() => roda('juntar-respostas.js', nosJ({ 'Dados do E-mail': [item({ arquivo: 'x' })] }))));

/* vários e-mails num disparo: cada linha volta ao seu e-mail pelo pairedItem */
const comPar = (linhas, k) => linhas.map((l) => ({ json: l, pairedItem: { item: k } }));
const JM = roda('juntar-respostas.js', {
  'Dados do E-mail': [item({ arquivo: 'novo.xlsx', recebido_em: '2026-12-11 09:00' }), item({ arquivo: 'velho.xlsx', recebido_em: '2026-12-10 09:00' })],
  'Ler Resposta': comPar([{ 'DATA DO EVENTO': '10/12/2026', 'ID CARS2YOU': 50, 'APROVAÇÃO LM': 'RETIRAR ANUNCIO' }], 0)
    .concat(comPar([{ 'DATA DO EVENTO': '10/12/2026', 'ID CARS2YOU': 50, 'APROVAÇÃO LM': 'APROVADO' },
      { 'DATA DO EVENTO': '10/12/2026', 'ID CARS2YOU': 51, 'APROVAÇÃO LM': 'APROVADO' }], 1)),
  'Ler Contraproposta': [{ json: { error: 'Sheet with name CONTRAPROPOSTA not found' }, pairedItem: { item: 0 } }, { json: {}, pairedItem: { item: 1 } }]
})[0].json;
prova('juntar: lote de e-mails, o mais novo vence', JM.acumulado.r[50].aprov === 'RETIRAR ANUNCIO' && JM.acumulado.r[50].resp_arq === 'novo.xlsx', JM.acumulado.r[50]);
prova('juntar: lote, linha do e-mail velho entra', JM.acumulado.r[51].resp_arq === 'velho.xlsx');
prova('juntar: lote, arquivos em ordem', JM.acumulado.arquivos.map((x) => x.arquivo).join() === 'velho.xlsx,novo.xlsx' && JM.resumo.emails.length === 2);
prova('juntar: aba CONTRAPROPOSTA ausente (item de erro) é ignorada', JM.resumo.contraproposta === 0);
prova('juntar: resumo do lote', JM.resumo.modo === 'email' && JM.resumo.resposta === 3 && JM.acumulado.atualizado_em === '2026-12-11 09:00', JM.resumo);

/* modo agenda: sem e-mail, o acumulado passa como está */
const JA = roda('juntar-respostas.js', { 'Ler Acumulado': [item(A)] });
prova('agenda: acumulado passa igual', JA.length === 1 && JA[0].json.resumo.modo === 'agenda' && JSON.stringify(JA[0].json.acumulado.r) === JSON.stringify(A.r));
prova('agenda: sem acumulado ainda, para quieto', roda('juntar-respostas.js', { 'Ler Acumulado': [item({ error: { message: '404 - itemNotFound' } })] }).length === 0);
prova('acumulado 404 no e-mail começa vazio', Object.keys(roda('juntar-respostas.js', nosJ({ 'Ler Acumulado': [item({ error: { message: 'The resource could not be found', httpCode: '404' } })] }))[0].json.acumulado.r).length === 8);
prova('acumulado com outro erro falha alto', (lanca(() => roda('juntar-respostas.js', nosJ({ 'Ler Acumulado': [item({ error: { message: '503 Service Unavailable' } })] }))) || '').indexOf('503') >= 0);

/* Acumulado em Arquivo: grava só no modo e-mail */
prova('acumulado em arquivo: agenda não grava', roda('acumulado-em-arquivo.js', { 'Juntar Respostas': JA }).length === 0);
const AF = roda('acumulado-em-arquivo.js', { 'Juntar Respostas': [item(J)] })[0];
prova('acumulado em arquivo: caminho e conteúdo', AF.json.caminho === 'Painel%20de%20Resultados/_dados/acumulado-lm.json' &&
  JSON.stringify(JSON.parse(Buffer.from(AF.binary.data.data, 'base64').toString('utf8')).r) === JSON.stringify(A.r));

/* Dados do E-mail: o anexo certo, a hora de Brasília, em ordem */
const bin = (nome) => ({ fileName: nome, mimeType: 'x', data: 'eA==' });
const DE = roda('dados-do-email.js', {}, [
  { json: { id: 'm2', subject: 'ENC: Resultado', receivedDateTime: '2026-12-09T18:50:00Z', from: { emailAddress: { address: 'Fulano@LM.com.br' } } },
    binary: { attachment_0: bin('logo.png'), attachment_1: bin('Resultado cars2you 09-12.xlsx') } },
  { json: { id: 'm1', subject: 'Resultado', receivedDateTime: '2026-12-08T12:00:00Z' }, binary: { attachment_0: bin('resultado 08-12.XLSX') } },
  { json: { id: 'm3', subject: 'Outra coisa', receivedDateTime: '2026-12-09T19:00:00Z' }, binary: { attachment_0: bin('planilha.xlsx') } },
  { json: { id: 'm4', subject: 'Sem anexo', receivedDateTime: '2026-12-09T19:00:00Z' } }
]);
prova('e-mail: só os que têm o anexo de resultado', DE.length === 2, DE.map((d) => d.json.arquivo));
prova('e-mail: do mais velho para o mais novo', DE[0].json.message_id === 'm1' && DE[1].json.message_id === 'm2');
prova('e-mail: hora de Brasília', DE[1].json.recebido_em === '2026-12-09 15:50', DE[1].json.recebido_em);
prova('e-mail: o .xlsx vira binary.data', DE[1].binary.data.fileName === 'Resultado cars2you 09-12.xlsx' && DE[1].json.de === 'fulano@lm.com.br');
prova('anexo de novo: mesma ordem e binário', roda('anexo-de-novo.js', { 'Dados do E-mail': DE }).map((d) => d.binary.data.fileName).join() === DE.map((d) => d.binary.data.fileName).join());

/* ── Montar Consultas ─────────────────────────────────────────────────── */
const nosC = { 'Juntar Respostas': [item({ acumulado: A })] };
const Q = roda('montar-consultas.js', nosC);
prova('consultas: uma parte para 8 ids', Q.length === 1 && Q[0].json.sql.indexOf('IN (1,2,3,4,5,6,7,8)') > 0);
prova('consultas: só SELECT', /^SELECT /.test(Q[0].json.sql) && !/\b(INSERT|UPDATE|DELETE|DROP|ROW_NUMBER)\b/i.test(Q[0].json.sql));
const muitos = { r: {} };
for (let i = 1; i <= 901; i++) muitos.r[i] = { id: i };
prova('consultas: partes de 400', roda('montar-consultas.js', { 'Juntar Respostas': [item({ acumulado: muitos })] }).length === 3);

/* ── Montar Painel: uma negociação sintética por caso ─────────────────── */
const COLS = Q[0].json.cols;
const neg = (o) => COLS.map((c) => (o[c] === undefined ? null : o[c]));
const base = { evento_fim: '2026-12-09 18:00', evento_nome: 'Evento X - 09/12/26', loja_vendedora: 9830 };
const negs = [
  neg(Object.assign({}, base, { anuncio: 1, neg: 11, status: 2, oferta: 101, valor: 70000, loja: 1, cnpj: '11.111.111/0001-11', t_sit: 1 })),
  neg(Object.assign({}, base, { anuncio: 2, neg: 12, status: 2, oferta: 102, valor: 54600, loja: 9830, cnpj: '00.389.481/0010-60',
    loja_comprador: 2, cnpj_comprador: '22.222.222/0001-22', contra_sis: 54600, contras: 1, t_pago: '2026-12-11 10:00' })),
  neg(Object.assign({}, base, { anuncio: 3, neg: 13, status: 7, oferta: 103, valor: 30000, loja: 3, cnpj: '33333333000133' })),
  neg(Object.assign({}, base, { anuncio: 4, neg: 14, status: 14, oferta: 104, valor: 30000, loja: 4, cnpj: '44444444000144' })),
  neg(Object.assign({}, base, { anuncio: 5, neg: 15, status: 13, oferta: 105, valor: 30000, loja: 5, cnpj: '55555555000155' })),
  neg(Object.assign({}, base, { anuncio: 6, neg: 16, status: 15, oferta: 106, valor: 40300, loja: 6, cnpj: '66666666000166', contra_sis: 40400, contras: 1 })),
  neg(Object.assign({}, base, { anuncio: 6, neg: 6, status: 7, evento_fim: '2026-11-20 18:00', valor: 1 })),
  neg(Object.assign({}, base, { anuncio: 7, neg: 17, status: 18, evento_fim: '2026-12-04 18:00', oferta: 107, valor: 34000, loja: 7, cnpj: '77777777000177',
    t_cancelada: '2026-12-08 09:00', contras: 2, contra_sis: 36800 }))
];
const carteira = { gerado_em: '2026-12-14 06:00:17', consultores: ['Ana', 'Bia'], cnpj: { '11111111000111': 0, '22222222000122': 1 },
  nome: { 'LOJA SETE': 1 } };
const nosP = {
  'Juntar Respostas': [item({ acumulado: A })], 'Montar Consultas': Q,
  'MCP Consultas': [item({ structuredContent: { columns: ['total', 'linhas'], rows: [[negs.length, JSON.stringify(negs)]] } })],
  'Ler Carteira': [item(carteira)]
};
const out = roda('montar-painel.js', nosP)[0].json;
const html = out.html;
const D = JSON.parse(html.slice(html.lastIndexOf('APP(') + 4, html.lastIndexOf(');</script>')));
const L = {};
D.linhas.forEach((l) => { L[l.id] = l; });
prova('painel: aprovado e aguardando pagamento confere', L[1].cf === 'Confere' && L[1].pg === 'Aguardando pagamento' && L[1].ds === 'Vendido');
prova('painel: vencedora da loja vendedora usa o comprador do lance', L[2].nt.length === 0 && L[2].co === 1, L[2].nt);
prova('painel: pagamento confirmado na transação = Pago', L[2].pg === 'Pago' && L[2].ds === 'Vendido na contraproposta');
prova('painel: contra na centena confere', L[2].cf === 'Confere');
prova('painel: retirado e vendido diverge', L[3].cf === 'Divergente' && L[3].pg === 'Pago', L[3]);
prova('painel: aprovado e rejeitado no sistema diverge', L[4].cf === 'Divergente' && L[4].ds === 'Recusado pela LM');
prova('painel: retirado e ainda em análise do vendedor = pendente', L[5].cf === 'Pendente' && L[5].ds === 'Aguardando a LM no sistema');
prova('painel: contra com valor diferente no sistema diverge', L[6].cf === 'Divergente' && L[6].nt[0].indexOf('40400') >= 0, L[6].nt);
prova('painel: escolhe a negociação do evento respondido', L[6].st === 15);
prova('painel: venda cancelada', L[7].pg === 'Cancelada' && L[7].ds === 'Venda cancelada' && L[7].cf === 'Confere');
prova('painel: consultor pela razão social', L[7].co === 1);
prova('painel: sem negociação = não encontrado', L[8].cf === 'Não encontrado' && L[8].pg === 'Sem venda');
prova('painel: evento sem a data do banco', L[1].ev === 'Evento X');
prova('painel: sem consultor = -1', L[3].co === -1);
const k = out.resumo.kpi;
prova('painel: KPI vendidos (2,3,7)', k.vendidos === 3 && k.valor === 70000 + 54600 + 30000, k);
prova('painel: KPI pagos', k.pagos === 2 && k.aguardando === 1 && k.canceladas === 1, k);
prova('painel: funil contido', out.resumo.funil.every((f, i, a) => !i || f[1] <= a[i - 1][1]), out.resumo.funil);
prova('painel: divergentes + não encontrado', k.divergentes === 4 && k.pendentes === 1, k);
prova('painel: pacote incompleto falha alto', !!lanca(() => roda('montar-painel.js', Object.assign({}, nosP, {
  'MCP Consultas': [item({ structuredContent: { columns: ['total', 'linhas'], rows: [[negs.length + 1, JSON.stringify(negs)]] } })] }))));

/* ── a cadeia de n8n/ (enxuta e dividida) dá o mesmo HTML da fonte ───── */
const n8n = (f) => path.join('n8n', f);
/* o toString() de calcula e APP leva os comentários da fonte para o HTML; o enxuto não */
const semCom = (h) => h.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
const semBytes = (r) => JSON.stringify(Object.assign({}, r, { bytes_html: 0 }));
const cadeia = (nos) => {
  const pecas = roda(n8n('pecas-tema.js'), {});
  return roda(n8n('montar-painel.js'), Object.assign({ 'Peças do Tema': pecas }, nos))[0].json;
};
if (fs.existsSync(path.join(__dirname, 'n8n', 'pecas-tema.js'))) {
  const dv = cadeia(nosP);
  prova('n8n/: Montar Painel dividido = fonte (sintético)', semCom(dv.html) === semCom(out.html) && semBytes(dv.resumo) === semBytes(out.resumo));
  ['juntar-respostas.js', 'montar-consultas.js'].forEach((f) => {
    const nos = f === 'juntar-respostas.js' ? nosJ() : nosC;
    prova('n8n/' + f + ' = fonte', JSON.stringify(roda(n8n(f), nos)) === JSON.stringify(roda(f, nos)));
  });
  prova('n8n/dados-do-email.js = fonte', JSON.stringify(roda(n8n('dados-do-email.js'), {}, DE.map((d) => ({ json: { id: d.json.message_id,
    receivedDateTime: '2026-12-09T18:50:00Z' }, binary: { attachment_0: d.binary.data } })))) ===
    JSON.stringify(roda('dados-do-email.js', {}, DE.map((d) => ({ json: { id: d.json.message_id, receivedDateTime: '2026-12-09T18:50:00Z' },
      binary: { attachment_0: d.binary.data } })))));
  const vf = { 'Montar Painel': [item(out)] };
  prova('n8n/virar-arquivo.js = fonte', JSON.stringify(roda(n8n('virar-arquivo.js'), {}, [item(out)]).map((x) => x.binary.data.data)) ===
    JSON.stringify(roda('virar-arquivo.js', vf, [item(out)]).map((x) => x.binary.data.data)));
} else {
  prova('n8n/ gerado (node _prepara-n8n.js)', false);
}

/* ── forma do arquivo ─────────────────────────────────────────────────── */
const fonte = fs.readFileSync(path.join(__dirname, 'montar-painel.js'), 'utf8');
const corpo = (nome) => { const i = fonte.indexOf('function ' + nome + '('); const j = fonte.indexOf('\n}\n', i); return fonte.slice(i, j); };
['calcula', 'APP'].forEach((f) => {
  const c = corpo(f);
  prova(f + ': sem barra invertida', c.indexOf(String.fromCharCode(92)) < 0);
  prova(f + ': sem template literal', c.indexOf(String.fromCharCode(96)) < 0);
});
prova('html: sem requisição de rede', !/(src|href)="https?:/.test(html) && html.indexOf('@import') < 0 && html.indexOf('url(http') < 0);
prova('html: abre no escuro', html.indexOf('data-tema="escuro"') > 0);
const bloco = (s) => s.slice(s.indexOf('function normNome'), s.indexOf('/* NORMNOME:FIM */'));
const norm = (s) => s.split(String.fromCharCode(13)).join('');
const daCarteira = norm(fs.readFileSync(path.join(__dirname, '..', 'carteira-comercial', 'tratar-carteira.js'), 'utf8'));
prova('normNome idêntica à da Carteira Comercial', bloco(norm(fonte)) === bloco(daCarteira));
/* o tema e as logos vão num nó à parte no n8n (como no Painel de Eventos): conta só a lógica */
const semTema = (s) => s.slice(0, s.indexOf('/* TEMA:INICIO */')) + s.slice(s.indexOf('/* LOGOS:FIM */'));
['juntar-respostas.js', 'montar-consultas.js', 'montar-painel.js'].forEach((f) => {
  const kb = Buffer.byteLength(semTema(fs.readFileSync(path.join(__dirname, f), 'utf8'))) / 1024;
  prova(f + ' cabe num nó (≤ 56 KB)', kb <= 56, Math.round(kb) + ' KB');
});

/* ── coleta real (se houver): os números de 14/12 ─────────────────────── */
const real = path.join(__dirname, 'dados-local.json');
if (fs.existsSync(real)) {
  const r = roda('montar-painel.js', JSON.parse(fs.readFileSync(real, 'utf8')))[0].json.resumo;
  prova('real: 129 anúncios', r.anuncios === 129, r.anuncios);
  prova('real: 42 vendidos aguardando pagamento', r.kpi.vendidos === 42 && r.pagamento['Aguardando pagamento'] === 42, r.pagamento);
  prova('real: tudo confere', r.conferencia.Confere === 129, r.conferencia);
  prova('real: 7 eventos', r.kpi.eventos === 7, r.kpi.eventos);
  prova('real: nenhum comprador diferente', r.com_notas === 0, r.com_notas);
  const dreal = JSON.parse(fs.readFileSync(real, 'utf8'));
  prova('real: n8n/ dividido = fonte', semCom(cadeia(dreal).html) === semCom(roda('montar-painel.js', dreal)[0].json.html));
}

console.log((falhas ? '✗ ' : '✓ ') + ok + ' provas passaram' + (falhas ? ', ' + falhas + ' falharam' : ''));
process.exit(falhas ? 1 : 0);
