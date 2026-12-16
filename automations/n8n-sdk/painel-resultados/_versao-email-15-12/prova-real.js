/* Roda a cadeia inteira do workflow com os anexos reais, sem n8n.

     python exporta_planilhas.py && node prova-real.js [n8n]

   Dados do E-mail → (Ler Contraproposta, Ler Planilha imitados por dados/planilhas-extract.json)
   → Juntar Respostas (sem acumulado: o 404 da 1ª vez) → Montar Consultas → MCP de mentira →
   Cruzar Respostas → Peças do Tema → Montar Painel → Virar Arquivo.

   O MCP de mentira junta o que há de banco sem VPN:
     - LM: a resposta real do MCP de 14/12 15:39 (dados-local.json), sem o chassi;
     - os outros: o retrato da execução 74350 (dados/sonda-banco-74350.txt: status, oferta, placa,
       chassi, evento) com o comprador dos anexos (dados/comitentes-linhas.json); sem transação.
   Por isso os números têm de bater com o painel local de 14/12 (indicadores.md).

   Com "n8n", roda os arquivos de n8n/ (os que vão ao n8n) e exige o mesmo HTML da fonte.
   Saída: dados/painel-resultados-n8n-local.html (dado de comprador: fora do git). */

const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');

const AQUI = __dirname;
const dir = process.argv[2] === 'n8n' ? 'n8n/' : '';
const ler = (a) => JSON.parse(fs.readFileSync(path.join(AQUI, a), 'utf8'));
let ok = 0; let falhas = 0;
const prova = (nome, cond, det) => {
  if (cond) { ok++; return; }
  falhas++;
  console.log('✗ ' + nome + (det !== undefined ? ' — ' + JSON.stringify(det).slice(0, 600) : ''));
};
const item = (o) => ({ json: o });

/* ── os e-mails: um por assunto, com os anexos dele ── */
const plan = ler('dados/planilhas-extract.json');
const porAssunto = {};
plan.forEach((a) => { (porAssunto[a.assunto] = porAssunto[a.assunto] || []).push(a); });
const utc = (br) => new Date(Date.parse(br.replace(' ', 'T') + ':00Z') + 3 * 3600000).toISOString();
const emails = Object.keys(porAssunto).map((s, i) => {
  const bin = {};
  porAssunto[s].forEach((a, j) => { bin['attachment_' + j] = { fileName: a.arquivo, mimeType: 'x', data: 'eA==' }; });
  bin['attachment_' + porAssunto[s].length] = { fileName: 'image001.png', mimeType: 'image/png', data: 'eA==' };
  return { json: { id: 'm' + i, subject: s, receivedDateTime: utc(porAssunto[s][0].recebido_em), from: { emailAddress: { address: 'Thais@cars2you.com.br' } } }, binary: bin };
});
const DE = roda(dir + 'dados-do-email.js', {}, emails);
prova('e-mail: um item por .xlsx (8), o png fica de fora', DE.length === 8, DE.map((d) => d.json.arquivo));
prova('e-mail: do mais velho para o mais novo', DE[0].json.arquivo === 'Resultado cars2you 09-12.xlsx');
const planDe = (d) => plan.find((a) => a.arquivo === d.json.arquivo);

/* ── os dois Extract, item por item, com o pairedItem do anexo ── */
const lerPlanilha = []; const lerContra = [];
DE.forEach((d, i) => {
  const a = planDe(d);
  a.planilha.forEach((l) => lerPlanilha.push({ json: { row: l }, pairedItem: { item: i } }));
  if (a.contra === null) lerContra.push({ json: { error: 'Sheet with name CONTRAPROPOSTA not found' }, pairedItem: { item: i } });
  else a.contra.forEach((o) => lerContra.push({ json: o, pairedItem: { item: i } }));
});
const nosJ = { 'Dados do E-mail': DE, 'Ler Planilha': lerPlanilha, 'Ler Contraproposta': lerContra,
  'Ler Acumulado': [item({ error: { message: '404 - itemNotFound' } })] };
const J = roda(dir + 'juntar-respostas.js', nosJ)[0].json;
const A = J.acumulado;
const cms = {};
Object.keys(A.r).forEach((k) => { cms[A.r[k].cm] = (cms[A.r[k].cm] || 0) + 1; });
console.log('acumulado: %d anúncios %j', Object.keys(A.r).length, cms);
prova('juntar: 268 anúncios', Object.keys(A.r).length === 268, cms);
prova('juntar: por comitente', JSON.stringify(cms) === JSON.stringify({ LM: 129, C6: 34, 'VWFS Leves': 74, 'VWFS Pesados': 17, 'Banco do Brasil': 2, 'Mercado Pago': 12 })
  || (cms.LM === 129 && cms.C6 === 34 && cms['VWFS Leves'] === 74 && cms['VWFS Pesados'] === 17 && cms['Banco do Brasil'] === 2 && cms['Mercado Pago'] === 12), cms);
prova('juntar: nenhum anexo ignorado', J.resumo.ignorados.length === 0, J.resumo.ignorados);
prova('juntar: 8 arquivos registrados', A.arquivos.length === 8, A.arquivos.map((a) => a.arquivo));

/* a LM tem de sair igual à 1ª versão (dados-local.json), campo a campo */
const LMv1 = ler('dados-local.json')['Juntar Respostas'][0].json.acumulado.r;
const CAMPOS = ['data', 'placa', 'veiculo', 'ano', 'fipe', 'lance', 'razao', 'cnpj', 'aprov', 'vcontra', 'resp_em', 'aprov_final', 'retorno', 'retorno_valor', 'vcontra_lm', 'final_em'];
const difLm = Object.keys(LMv1).filter((k) => !A.r[k] || CAMPOS.some((c) => JSON.stringify(A.r[k][c]) !== JSON.stringify(LMv1[k][c])));
prova('juntar: LM igual à 1ª versão', difLm.length === 0, difLm.slice(0, 3).map((k) => [LMv1[k], A.r[k]]));

/* resposta fraca não passa por cima: o nosso arquivo da VWFS veio junto com a resposta do banco */
const vw = Object.keys(A.r).map((k) => A.r[k]).filter((x) => x.cm === 'VWFS Leves');
prova('juntar: VWFS leves com a resposta do banco, não a do nosso arquivo', vw.every((x) => x.forte && x.resp_arq === 'Resultado_C2Y_1212.xlsx'));
prova('juntar: pesados com 2 bens = 5 lotes', Object.keys(A.r).filter((k) => A.r[k].bens === 2).length === 5);
const rp = {};
Object.keys(A.r).forEach((k) => { const x = A.r[k]; rp[x.cm + '|' + x.rp] = (rp[x.cm + '|' + x.rp] || 0) + 1; });
console.log('respostas %j', rp);

/* acumulado: reprocessar o mesmo lote não muda nada */
const J2 = roda(dir + 'juntar-respostas.js', Object.assign({}, nosJ, { 'Ler Acumulado': [item(A)] }))[0].json;
prova('juntar: reprocessar não muda o acumulado', JSON.stringify(J2.acumulado.r) === JSON.stringify(A.r) && J2.acumulado.arquivos.length === 8 && J2.resumo.reprocessado);

/* ── Montar Consultas e o MCP de mentira ── */
const Q = roda(dir + 'montar-consultas.js', { 'Juntar Respostas': [item(J)] });
prova('consultas: uma parte para 268 ids', Q.length === 1 && Q[0].json.cols[Q[0].json.cols.length - 1] === 'chassi');
const COLS = Q[0].json.cols;
const lmMcp = ler('dados-local.json')['MCP Consultas'][0].json.structuredContent;
const lmLinhas = JSON.parse(lmMcp.rows[0][1]).map((l) => l.concat([null]));
const EV = { C6: ['Evento Exclusivo C6 Auto - 11/12/26', '2026-12-11 17:00'], LEV: ['Feirão de Leves Banco VWFS - 12/12/26', '2026-12-12 12:00'],
  PES: ['Pesados VWFS - 12/12/26', '2026-12-12 11:00'], BB: ['Novidades Banco do Brasil - 11/12/26', '2026-12-11 17:00'],
  MP: ['Feirão Eletrônico Mercado Pago - 10/12/26', '2026-12-10 17:00'] };
const compra = {};
ler('dados/comitentes-linhas.json').linhas.forEach((l) => { compra[l.id] = l; });
const outras = fs.readFileSync(path.join(AQUI, 'dados/sonda-banco-74350.txt'), 'utf8').split(/\r?\n/).filter(Boolean).map((t, i) => {
  const p = t.split('|');
  const id = Number(p[0]); const c = compra[id] || {};
  const o = { anuncio: id, neg: id, status: Number(p[4]), sitc: p[5] ? Number(p[5]) : null, evento: 1, evento_nome: EV[p[6]][0], evento_fim: EV[p[6]][1],
    placa: p[1], oferta: p[7] ? id : null, valor: p[7] ? Number(p[7]) : null, loja: c.cj ? 5000 + i : null, cnpj: c.cj || null,
    loja_nome: c.rz || null, loja_vendedora: 1, chassi: p[2] };
  return COLS.map((k) => (o[k] === undefined ? null : o[k]));
});
const todas = lmLinhas.concat(outras);
const nos = { 'Juntar Respostas': [item(J)], 'Montar Consultas': Q,
  'MCP Consultas': [item({ structuredContent: { columns: ['total', 'linhas'], rows: [[todas.length, JSON.stringify(todas)]] } })],
  'Ler Carteira': ler('dados-local.json')['Ler Carteira'] };
const C = roda(dir + 'cruzar-respostas.js', nos)[0].json;
nos['Cruzar Respostas'] = [item(C)];
const R = C.resumo;
Object.keys(R.comitentes).forEach((k) => {
  const c = R.comitentes[k];
  console.log('  %s: %d · %j · vendidos %d R$ %d · %j · %j', k, c.n, c.resposta, c.vendidos, c.valor, c.pagamento, c.conferencia);
});
console.log('  conferência %j · sem consultor %d · avisos: %s', R.conferencia, R.sem_consultor, R.avisos.join(' | ') || '—');

/* os números do painel local de 14/12 (indicadores.md, "Os 6 comitentes") */
const ESPERA = { LM: [129, 42, 3311800], 'VWFS Leves': [74, 19, 987800], C6: [34, 11, 356800], 'VWFS Pesados': [17, 9, 2937600], 'Mercado Pago': [12, 0, 0], 'Banco do Brasil': [2, 0, 0] };
Object.keys(ESPERA).forEach((k) => {
  const c = R.comitentes[k] || {};
  prova('cruzar: ' + k + ' igual ao painel local', c.n === ESPERA[k][0] && c.vendidos === ESPERA[k][1] && c.valor === ESPERA[k][2], c);
});
prova('cruzar: 0 divergentes, 18 pendentes nos outros + os da LM', !R.conferencia.Divergente && !R.conferencia['Não encontrado'], R.conferencia);
prova('cruzar: 7 vendas sem consultor', R.sem_consultor === 7, R.sem_consultor);
prova('cruzar: 6 arquivos no cartão (um por comitente)', C.dados.arquivos.length === 6, C.dados.arquivos.map((a) => a.comitente + ':' + a.arquivo));
const arq = {};
C.dados.arquivos.forEach((a) => { arq[a.comitente] = a; });
prova('cruzar: VWFS Leves mostra a resposta parcial do banco', arq['VWFS Leves'] && arq['VWFS Leves'].arquivo === 'Resultado_C2Y_1212.xlsx' && arq['VWFS Leves'].situacao === 'Resposta parcial');
prova('cruzar: BB e Mercado Pago sem resposta', arq['Banco do Brasil'].situacao === 'Sem resposta' && arq['Mercado Pago'].situacao === 'Sem resposta');

/* ── o painel ── */
const pecas = roda('n8n/pecas-tema.js', {});
nos['Peças do Tema'] = pecas;
const P = roda(dir + 'montar-painel.js', nos)[0].json;
const k = P.resumo.kpi;
console.log('painel: %d KB · kpi %j · funil %j', Math.round(P.resumo.bytes_html / 1024), k, P.resumo.funil);
prova('painel: KPI como no local', k.n === 268 && k.comitentes === 6 && k.lance === 187 && k.aprovado === 66 && k.contra === 75 && k.recusado === 28 &&
  k.aguardando === 18 && k.vendidos === 81 && k.valor === 7594000 && k.pagos === 0, k);
prova('painel: funil como no local', JSON.stringify(P.resumo.funil.map((f) => f[1])) === '[268,187,141,81,0]', P.resumo.funil);
prova('painel: sem barra invertida fora do dadosJs', P.html.indexOf('<script>') > 0);
const V = roda(dir + 'virar-arquivo.js', {}, [item(P)])[0];
prova('virar arquivo: caminho', V.json.caminho === 'Painel%20de%20Resultados/painel-resultados.html', V.json.caminho);
const AF = roda(dir + 'acumulado-em-arquivo.js', { 'Juntar Respostas': [item(J)] })[0];
prova('acumulado em arquivo: caminho', AF.json.caminho === 'Painel%20de%20Resultados/_dados/acumulado-resultados.json', AF.json.caminho);

const saida = path.join(AQUI, 'dados', 'painel-resultados-n8n-local' + (dir ? '-n8n' : '') + '.html');
fs.writeFileSync(saida, P.html, 'utf8');
if (dir) {
  const fonte = path.join(AQUI, 'dados', 'painel-resultados-n8n-local.html');
  if (fs.existsSync(fonte)) {
    /* o enxuga tira comentário e linha em branco também de dentro de calcula() e APP(): compara a
       página (até o script) e os dados (o argumento do APP), fora a hora */
    const tira = (h) => h.split('"agora":"').map((p, i) => (i ? p.slice(16) : p)).join('"agora":"');
    const partes = (h) => [h.slice(0, h.indexOf('<script>')), h.slice(h.lastIndexOf('APP(')), h.indexOf('function calcula') > 0];
    const f = partes(tira(fs.readFileSync(fonte, 'utf8'))); const n = partes(tira(P.html));
    prova('n8n/ = fonte: mesma página e mesmos dados', f[0] === n[0] && f[1] === n[1] && n[2]);
  }
}
console.log((falhas ? '✗ ' : '✓ ') + ok + ' provas ok, ' + falhas + ' falhas · ' + path.relative(AQUI, saida));
process.exit(falhas ? 1 : 0);
