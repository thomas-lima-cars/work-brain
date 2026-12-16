/* Provas do Painel de Resultados (só o banco, desde 16/12), sem banco e sem n8n.

     node _prepara-n8n.js && node prova-local.js

   Dado sintético (nenhum dado real de loja): monta a resposta do MCP à mão e confere o Montar
   Consultas, o Cruzar Resultados (aprovação, pagamento, motivo do cancelamento, consultor, sem
   baixa, falhas altas), o Montar Painel (números, filtros, HTML), o Virar Arquivo, a cadeia de
   n8n/ contra a fonte e a forma dos arquivos. A versão que lia os e-mails está em
   _versao-email-15-12/ e a 1ª (só LM) em _versao-lm-14-12/. */

const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');

let ok = 0; let falhas = 0;
const prova = (nome, cond, detalhe) => {
  if (cond) { ok++; return; }
  falhas++;
  console.log('✗ ' + nome + (detalhe !== undefined ? ' — ' + JSON.stringify(detalhe).slice(0, 500) : ''));
};
const lanca = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const item = (o) => ({ json: o });

/* ── Montar Consultas ──────────────────────────────────────────────────── */
const C = roda('montar-consultas.js', {}).map((i) => i.json);
prova('consultas: eventos + 12 partes', C.length === 13 && C[0].queryName === 'eventos' && C[12].queryName === 'negs_12', C.map((c) => c.queryName));
prova('consultas: só leitura e sem ROW_NUMBER / ROLLUP', C.every((c) => c.sql.indexOf('SELECT') === 0 && c.sql.indexOf('ROW_NUMBER') < 0 &&
  c.sql.indexOf('ROLLUP') < 0 && c.sql.indexOf(';') < 0));
prova('consultas: uma linha só (COUNT + JSON_ARRAYAGG)', C.every((c) => c.sql.indexOf('COUNT(*) AS total, JSON_ARRAYAGG(') > 0));
prova('consultas: janela de 90 dias pelo fim do evento, agora em Brasília', C.every((c) =>
  c.sql.indexOf("e.finish_date_event >= DATE(NOW() - INTERVAL 3 HOUR) - INTERVAL 90 DAY") > 0 && c.sql.indexOf('e.finish_date_event < NOW() - INTERVAL 3 HOUR') > 0));
prova('consultas: lojas e eventos de teste fora, e o balde 266', C.every((c) => c.sql.indexOf("st.name LIKE '%teste%'") > 0 && c.sql.indexOf('e.id <> 266') > 0 &&
  c.sql.indexOf("NOT LIKE '%treinamento%'") > 0));
prova('consultas: partes pelo resto do id, de 0 a 11', C.slice(1).every((c, k) => c.sql.indexOf('MOD(an.id, 12) = ' + k) > 0));
prova('consultas: o detalhe só traz negociação com lance', C.slice(1).every((c) => c.sql.indexOf('an.status IN (2, 3, 7, 9, 13, 14, 15, 18)') > 0));
prova('consultas: colunas declaradas batem com o JSON_ARRAY', C.every((c) => {
  const dentro = c.sql.slice(c.sql.indexOf('JSON_ARRAY(') + 11);
  let nivel = 1; let virgulas = 0;
  for (let i = 0; i < dentro.length && nivel > 0; i++) {
    const ch = dentro.charAt(i);
    if (ch === '(') nivel++; else if (ch === ')') nivel--; else if (ch === ',' && nivel === 1) virgulas++;
  }
  return virgulas + 1 === c.cols.length;
}));
prova('consultas: transação pela oferta vencedora', C[1].sql.indexOf('t2.offer_id = an.offer_actual_id') > 0);

/* ── a resposta do MCP, sintética ──────────────────────────────────────── */
const AGORA = '2026-12-16 10:00';
const pedidos = C.map((c) => Object.assign({}, c, { meta: Object.assign({}, c.meta, { agora_br: AGORA }) }));
const EVENTOS = [
  [1, 'Feirão LM - 25/11/26', '2026-11-25 15:00', 9830, 'LM Transportes', 400, 370, 2, 28],
  [2, 'Evento Exclusivo C6 Auto', '2026-12-10 16:00', 104754, 'C6 Bank Lojista', 30, 20, 0, 10],
  [3, 'Venda Direta IGA', '2026-12-12 16:00', 594, 'Itaú Unibanco', 15, 3, 0, 12],
  [4, 'Outlet', '2026-11-20 15:00', 777, 'Loja Nova SA', 5, 3, 0, 2],
  [4, 'Outlet', '2026-11-20 15:00', 9830, 'LM Transportes', 1, 1, 0, 0]
];
/* neg anuncio ev cm st sitc aprovado_em contras valor loja cnpj loja_nome placa veiculo t_sit t_pago t_cancelada t_motivo */
const N = (o) => [o.id, o.id + 1000, o.ev, o.cm, o.st, o.sitc === undefined ? null : o.sitc, o.apr || null, o.contras || 0, o.vl === undefined ? 10000 : o.vl,
  o.loja === undefined ? 11 : o.loja, o.cj === undefined ? '11111111000111' : o.cj, o.rz === undefined ? 'LOJA UM' : o.rz, 'abc1d23', 'Fiat Uno',
  o.ts === undefined ? null : o.ts, o.pago || null, o.canc || null, o.mot || null];
const NEGS = [
  N({ id: 1, ev: 1, cm: 9830, st: 2, sitc: 3, apr: '2026-11-26 15:00', ts: 1 }),
  N({ id: 2, ev: 1, cm: 9830, st: 2, sitc: 4, apr: '2026-11-27 15:00', contras: 1, ts: 1, cj: '', rz: 'Loja  Dois Ltda.' }),
  N({ id: 3, ev: 1, cm: 9830, st: 14, sitc: 5 }),
  N({ id: 4, ev: 1, cm: 9830, st: 15, sitc: 6, contras: 1 }),
  N({ id: 5, ev: 1, cm: 9830, st: 18, sitc: 3, apr: '2026-11-26 15:00', ts: 3, canc: '2026-11-30 15:00', mot: 'Falta de fluxo financeiro' }),
  N({ id: 6, ev: 2, cm: 104754, st: 7, sitc: 3, apr: '2026-12-11 10:00', ts: 2, pago: '2026-12-12 10:00', vl: 50000 }),
  N({ id: 7, ev: 2, cm: 104754, st: 7, ts: 2, vl: 20000 }),
  N({ id: 8, ev: 2, cm: 104754, st: 13 }),
  N({ id: 9, ev: 2, cm: 104754, st: 9, sitc: 1, contras: 1 }),
  N({ id: 10, ev: 2, cm: 104754, st: 3, sitc: 3, apr: '2026-12-11 16:00', ts: 1 }),
  N({ id: 11, ev: 3, cm: 594, st: 18, ts: 3, pago: '2026-12-13 10:00', canc: '2026-12-14 10:00', mot: 'Outro: Cliente declinou' }),
  N({ id: 12, ev: 3, cm: 594, st: 2, ts: 3 }),
  N({ id: 13, ev: 4, cm: 777, st: 1 }),
  N({ id: 14, ev: 4, cm: 777, st: 7, apr: '2026-11-21 09:00', loja: null, cj: null, rz: null, ts: 2, pago: '2026-11-22 09:00' })
];
const MOTIVOS = [['Solicitação do vendedor', 'Pedido do comitente'], ['Outro: Solicitação do comercial 08.12.26', 'Pedido do comercial'],
  ['Divergência entre o veículo e o laudo apresentado', 'Veículo ou documentação'], ['Outro: nao pagou dentro do prazo', 'Falta de pagamento'],
  ['Outro: LM rejeitou', 'Pedido do comitente'], ['Outro: Ajuste de evento', 'Outro'], ['Outro: Cliente não reconhece a compra', 'Desistência do comprador'],
  ['Compra do veículo sem considerar sua localização', 'Veículo ou documentação'], ['Outro: A pedido da Scania', 'Pedido do comitente'],
  ['Outro: comprador não conseguiu verba financeira', 'Falta de pagamento']];
MOTIVOS.forEach((m, i) => NEGS.push(N({ id: 101 + i, ev: 3, cm: 594, st: 18, ts: 3, canc: '2026-12-14 10:00', mot: m[0] })));
/* 18 vendas da LM em aberto: com as 3 acima, 21 vendas encerradas há mais de 15 dias e nenhuma paga = sem baixa */
for (let i = 0; i < 18; i++) NEGS.push(N({ id: 201 + i, ev: 1, cm: 9830, st: 2, sitc: 3, apr: '2026-11-27 10:00', ts: 1 }));

const pacote = (linhas) => item({ structuredContent: { columns: ['total', 'linhas'], rows: [[linhas.length, linhas.length ? JSON.stringify(linhas) : null]] } });
/* as negociações em duas partes, as outras dez vazias */
const MCP = [pacote(EVENTOS), pacote(NEGS.slice(0, 10)), pacote(NEGS.slice(10))].concat(Array.from({ length: 10 }, () => pacote([])));
const CARTEIRA = { gerado_em: '2026-12-16 06:00:00', cnpj: { '11111111000111': 0 }, nome: { 'LOJA DOIS': 1 }, consultores: ['Ana', 'Bia'] };
const nos = { 'Montar Consultas': pedidos.map(item), 'MCP Consultas': MCP, 'Ler Carteira': [item(CARTEIRA)] };

/* ── Cruzar Resultados ─────────────────────────────────────────────────── */
const CR = roda('cruzar-resultados.js', nos)[0].json;
const D = CR.dados;
const L = {};
D.linhas.forEach((l) => { L[l.id] = l; });
prova('cruzar: uma linha por negociação com lance', D.linhas.length === NEGS.length, D.linhas.length);
prova('cruzar: eventos com o comitente pelo nome do painel', D.eventos.length === 5 && D.eventos[0].cm === 'LM' && D.eventos[1].cm === 'C6' &&
  D.eventos[2].cm === 'Itaú' && D.eventos[3].cm === 'Loja Nova SA', D.eventos.map((e) => e.cm));
prova('cruzar: evento sem a data no nome e sem lance contado', D.eventos[0].en === 'Feirão LM' && D.eventos[0].sl === 370 && D.eventos[0].d === '2026-11-25 15:00');
prova('cruzar: aprovado com hora (24 h depois do fim)', L[1].ap === 'Aprovado' && L[1].ha === 24, L[1]);
prova('cruzar: aprovado na contraproposta', L[2].ap === 'Aprovado na contraproposta' && L[2].ha === 48);
prova('cruzar: recusado pelo comitente, sem pagamento', L[3].ap === 'Recusado pelo comitente' && L[3].pg === '' && L[3].ha === null);
prova('cruzar: contra recusada pelo comprador', L[4].ap === 'Contra recusada pelo comprador');
prova('cruzar: venda cancelada, motivo e dias até cancelar', L[5].ap === 'Aprovado' && L[5].pg === 'Cancelada' && L[5].mc === 'Falta de pagamento' &&
  L[5].dc === 4 && L[5].cp === 0, L[5]);
prova('cruzar: pago e dias até pagar', L[6].pg === 'Pago' && L[6].dp === 1 && L[6].da === null, L[6]);
prova('cruzar: aprovação automática (venda sem seller_at)', L[7].ap === 'Aprovação automática' && L[7].ha === null && L[7].pg === 'Pago' && L[7].dp === null);
prova('cruzar: aguardando o comitente (13)', L[8].ap === 'Aguardando o comitente' && L[8].pg === '');
prova('cruzar: contraproposta com o comprador (9)', L[9].ap === 'Contraproposta com o comprador');
prova('cruzar: em confirmação (3) e dias em aberto', L[10].pg === 'Em confirmação' && L[10].da === 4.75, L[10]);
prova('cruzar: aguardando pagamento e dias em aberto desde a aprovação', L[1].pg === 'Aguardando pagamento' && L[1].da === 19.79, L[1]);
prova('cruzar: cancelada depois de paga, Outro: sai do texto', L[11].cp === 1 && L[11].mc === 'Desistência do comprador' && L[11].mt === 'Cliente declinou');
prova('cruzar: transação cancelada vence a negociação em 2', L[12].pg === 'Cancelada' && L[12].mc === 'Sem motivo registrado');
prova('cruzar: 1 com oferta = em andamento', L[13].ap === 'Em andamento' && L[13].pg === '');
MOTIVOS.forEach((m, i) => prova('cruzar: motivo "' + m[0] + '" = ' + m[1], L[101 + i].mc === m[1], L[101 + i].mc));
prova('cruzar: consultor pelo CNPJ', L[1].cn === 'Ana' && L[1].cj === '11111111000111');
prova('cruzar: consultor pela razão social (normNome)', L[2].cn === 'Bia' && L[2].cj === '');
prova('cruzar: venda sem loja compradora fica sem consultor', L[14].cn === '' && L[14].rz === '');
prova('cruzar: placa sem hífen e maiúscula', L[1].pl === 'ABC1D23');
prova('cruzar: LM sem baixa de pagamento (21 vendas, nenhuma paga)', JSON.stringify(D.sem_baixa) === '["LM"]', D.sem_baixa);
prova('cruzar: avisos de venda sem comprador e de conflito', D.avisos.some((a) => a.indexOf('1 venda(s) sem loja compradora') === 0) &&
  D.avisos.some((a) => a.indexOf('1 venda(s) com a transação cancelada') === 0), D.avisos);
prova('cruzar: resumo', CR.resumo.com_lance === NEGS.length && CR.resumo.sem_lance === 397 && CR.resumo.negociacoes === 451 && CR.resumo.eventos === 4, CR.resumo);
const outra = (mod) => Object.assign({}, nos, mod);
prova('cruzar: pacote incompleto falha alto', /incompleto/.test(lanca(() => roda('cruzar-resultados.js', outra({
  'MCP Consultas': [item({ structuredContent: { columns: ['total', 'linhas'], rows: [[6, JSON.stringify(EVENTOS)]] } })].concat(MCP.slice(1)) })))));
prova('cruzar: resposta faltando falha alto', !!lanca(() => roda('cruzar-resultados.js', outra({ 'MCP Consultas': MCP.slice(1) }))));
prova('cruzar: sem evento na janela falha alto', /Nenhum evento/.test(lanca(() => roda('cruzar-resultados.js', outra({ 'MCP Consultas': [pacote([])].concat(MCP.slice(1)) })))));
prova('cruzar: negociação de evento que não veio falha alto', /não veio/.test(lanca(() => roda('cruzar-resultados.js', outra({
  'MCP Consultas': [pacote(EVENTOS.slice(1))].concat(MCP.slice(1)) })))));
prova('cruzar: linha com colunas a menos falha alto', /colunas/.test(lanca(() => roda('cruzar-resultados.js', outra({
  'MCP Consultas': [MCP[0], pacote([NEGS[0].slice(1)])].concat(MCP.slice(2)) })))));
prova('cruzar: sem carteira falha alto', !!lanca(() => roda('cruzar-resultados.js', outra({ 'Ler Carteira': [item({})] }))));

/* ── Montar Painel ─────────────────────────────────────────────────────── */
const nosM = { 'Cruzar Resultados': [item(CR)] };
const out = roda('montar-painel.js', nosM)[0].json;
const html = out.html;
const k = out.resumo.kpi;
const VENDAS = D.linhas.filter((l) => l.pg);
prova('painel: com lance e sem lance', k.lance === NEGS.length && k.sem_lance === 397 && k.eventos === 4, k);
prova('painel: aprovados (as três formas)', k.aprovados === VENDAS.length && k.aprovados === 21 + 3 + 2 + MOTIVOS.length + 1, k);
prova('painel: aguardando o comitente e tempo mediano', k.aguardando === 1 && k.horas_aprovar !== null, k);
prova('painel: pagos, em aberto e sem baixa', k.pagos === 3 && k.abertos === 21 && k.abertos_sem_baixa === 20, k);
prova('painel: canceladas e depois de paga', k.canceladas === 3 + MOTIVOS.length && k.canc_depois_pago === 1, k);
prova('painel: valor cancelado', k.valor_cancelado === 10000 * (3 + MOTIVOS.length), k.valor_cancelado);
prova('painel: funil contido e na ordem', out.resumo.funil.map((f) => f[0]).join() === 'Com lance,Aprovados,Não cancelados,Pagos' &&
  out.resumo.funil.every((f, i, a) => !i || f[1] <= a[i - 1][1]) && out.resumo.funil[3][1] === 3, out.resumo.funil);
prova('painel: motivos ordenados, só os que existem', out.resumo.motivos[0][0] === 'Falta de pagamento' && out.resumo.motivos[0][1] === 3 &&
  out.resumo.motivos.every((m) => m[1] > 0), out.resumo.motivos);
const fx = out.resumo.faixas;
prova('painel: faixas de em aberto somam os em aberto', fx.reduce((s, f) => s + f.n, 0) === k.abertos && fx.map((f) => f.fx).join() ===
  'Até 2 dias,3 a 5 dias,6 a 10 dias,11 a 30 dias,Mais de 30 dias', fx);
const pcm = {};
out.resumo.por_comitente.forEach((x) => { pcm[x.cm] = x; });
prova('painel: por comitente, aprovação e sem baixa', pcm.LM.n === 23 && pcm.LM.aprovados === 21 && pcm.LM.sem_baixa === true && pcm.C6.sem_baixa === false, pcm.LM);
prova('painel: por comitente, pagamento', pcm.C6.pg.Pago === 2 && pcm.C6.pg['Em confirmação'] === 1 && pcm['Itaú'].pg.Cancelada === 12, pcm.C6);

/* calcula com filtro: a mesma função que vai ao navegador */
const fonte = fs.readFileSync(path.join(__dirname, 'montar-painel.js'), 'utf8');
const corpo = (nome) => { const i = fonte.indexOf('function ' + nome + '('); const j = fonte.indexOf('\n}\n', i); return fonte.slice(i, j + 2); };
const calcula = new Function(corpo('calcula') + '; return calcula;')();
const DD = () => JSON.parse(JSON.stringify(D));
const fC6 = calcula(DD(), { cm: 'C6', mes: '', ev: '', cn: '' });
prova('filtro comitente', fC6.linhas.length === 5 && fC6.kpi.sem_lance === 20 && fC6.kpi.eventos === 1, fC6.kpi);
const fMes = calcula(DD(), { cm: '', mes: '2026-11', ev: '', cn: '' });
prova('filtro mês: eventos de novembro (LM e Outlet)', fMes.kpi.eventos === 2 && fMes.linhas.every((l) => l.ev === 1 || l.ev === 4) && fMes.kpi.sem_lance === 374, fMes.kpi);
const fEv = calcula(DD(), { cm: '', mes: '', ev: '4', cn: '' });
prova('filtro evento: o evento com dois comitentes', fEv.linhas.length === 2 && fEv.kpi.sem_lance === 4, fEv.kpi);
const fCn = calcula(DD(), { cm: '', mes: '', ev: '', cn: 'Bia' });
prova('filtro consultor: sem lance some (não tem comprador)', fCn.linhas.length === 1 && fCn.kpi.sem_lance === null, fCn.kpi);
const fVazio = calcula(DD(), { cm: 'Ninguém', mes: '', ev: '', cn: '' });
prova('filtro vazio não quebra', fVazio.linhas.length === 0 && fVazio.kpi.horas_aprovar === null && fVazio.funil[0][1] === 0);

const dadosHtml = JSON.parse(html.slice(html.lastIndexOf('APP(') + 4, html.lastIndexOf(');</script>')));
prova('painel: dados no HTML, sem o índice de eventos', dadosHtml.linhas.length === D.linhas.length && dadosHtml.evMap === undefined && dadosHtml.glossario.length > 10);
prova('painel: sem Cruzar Resultados falha alto', !!lanca(() => roda('montar-painel.js', { 'Cruzar Resultados': [item({})] })));
const V = roda('virar-arquivo.js', {}, [item(out)])[0];
prova('virar arquivo: caminho e BOM', V.json.caminho === 'Painel%20de%20Resultados/painel-resultados.html' &&
  Buffer.from(V.binary.data.data, 'base64').toString('utf8').charCodeAt(0) === 0xFEFF);

/* ── a cadeia de n8n/ dá o mesmo resultado da fonte ───────────────────── */
const n8n = (f) => path.join('n8n', f);
const pagina = (h) => [h.slice(0, h.indexOf('<script>')), h.slice(h.lastIndexOf('APP('))];
if (fs.existsSync(path.join(__dirname, 'n8n', 'cruzar-resultados.js'))) {
  prova('n8n/montar-consultas.js = fonte (SQL)', JSON.stringify(roda(n8n('montar-consultas.js'), {}).map((i) => i.json.sql)) === JSON.stringify(C.map((c) => c.sql)));
  prova('n8n/cruzar-resultados.js = fonte', JSON.stringify(roda(n8n('cruzar-resultados.js'), nos)) === JSON.stringify(roda('cruzar-resultados.js', nos)));
  const pecas = roda(n8n('pecas-tema.js'), {});
  const dv = roda(n8n('montar-painel.js'), Object.assign({ 'Peças do Tema': pecas }, nosM))[0].json;
  prova('n8n/montar-painel.js + Peças do Tema = fonte (página e dados)', JSON.stringify(pagina(dv.html)) === JSON.stringify(pagina(html)) &&
    JSON.stringify(Object.assign({}, dv.resumo, { bytes_html: 0 })) === JSON.stringify(Object.assign({}, out.resumo, { bytes_html: 0 })));
  prova('n8n/virar-arquivo.js = fonte', roda(n8n('virar-arquivo.js'), {}, [item(out)])[0].binary.data.data === V.binary.data.data);
  const sobra = fs.readdirSync(path.join(__dirname, 'n8n')).filter((f) => ['montar-consultas.js', 'cruzar-resultados.js', 'pecas-tema.js',
    'montar-painel.js', 'virar-arquivo.js'].indexOf(f) < 0);
  prova('n8n/ só com os nós deste workflow', !sobra.length, sobra);
} else {
  prova('n8n/ gerado (node _prepara-n8n.js)', false);
}

/* ── forma dos arquivos ───────────────────────────────────────────────── */
['calcula', 'APP'].forEach((f) => {
  const c = corpo(f);
  prova(f + ': existe', c.length > 500);
  prova(f + ': sem barra invertida', c.indexOf(String.fromCharCode(92)) < 0);
  prova(f + ': sem template literal', c.indexOf(String.fromCharCode(96)) < 0);
});
prova('html: sem requisição de rede', !/(src|href)="https?:/.test(html) && html.indexOf('@import') < 0 && html.indexOf('url(http') < 0);
prova('html: abre no escuro', html.indexOf('data-tema="escuro"') > 0);
prova('html: sem e-mail de comprador', !/[A-Za-z0-9._-]@[A-Za-z0-9-]+[.]/.test(html));
const bloco = (s) => s.slice(s.indexOf('function normNome'), s.indexOf('/* NORMNOME:FIM */'));
const norm = (s) => s.split(String.fromCharCode(13)).join('');
const daCarteira = norm(fs.readFileSync(path.join(__dirname, '..', 'carteira-comercial', 'tratar-carteira.js'), 'utf8'));
prova('normNome idêntica à da Carteira Comercial', bloco(norm(fs.readFileSync(path.join(__dirname, 'cruzar-resultados.js'), 'utf8'))) === bloco(daCarteira));
fs.readdirSync(path.join(__dirname, 'n8n')).forEach((f) => {
  const kb = Buffer.byteLength(fs.readFileSync(path.join(__dirname, 'n8n', f), 'utf8')) / 1024;
  prova('n8n/' + f + ' cabe num nó (≤ 56 KB)', kb <= 56, Math.round(kb) + ' KB');
});

console.log((falhas ? '✗ ' : '✓ ') + ok + ' provas passaram' + (falhas ? ', ' + falhas + ' falharam' : ''));
process.exit(falhas ? 1 : 0);
