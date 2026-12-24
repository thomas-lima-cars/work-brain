/* Provas do Painel de Resultados (só o banco, desde 16/12), sem banco e sem n8n.

     node _prepara-n8n.js && node prova-local.js

   Dado sintético (nenhum dado real de loja): monta a resposta do MCP à mão e confere o Montar
   Consultas, o Cruzar Resultados (aprovação, pagamento, motivo do cancelamento, consultor, sem
   baixa, falhas altas), o Montar Painel (números, filtros, HTML, status manual pela negociação), o
   Guardar Dados, o Validar Status (a gravação), a cadeia de n8n/ contra a fonte, o workflow gerado
   (monta_wf.js) e a forma dos arquivos. A versão que lia os e-mails está em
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
/* neg anuncio ev cm st sitc aprovado_em contras valor loja cnpj loja_nome placa veiculo t_sit t_pago t_cancelada t_motivo t_taxa_comprador t_taxa_comitente cat */
const N = (o) => [o.id, o.id + 1000, o.ev, o.cm, o.st, o.sitc === undefined ? null : o.sitc, o.apr || null, o.contras || 0, o.vl === undefined ? 10000 : o.vl,
  o.loja === undefined ? 11 : o.loja, o.cj === undefined ? '11111111000111' : o.cj, o.rz === undefined ? 'LOJA UM' : o.rz, 'abc1d23', 'Fiat Uno',
  o.ts === undefined ? null : o.ts, o.pago || null, o.canc || null, o.mot || null, o.tx === undefined ? null : o.tx, o.tv === undefined ? null : o.tv, o.cat || ''];
const NEGS = [
  N({ id: 1, ev: 1, cm: 9830, st: 2, sitc: 3, apr: '2026-11-26 15:00', ts: 1 }),
  N({ id: 2, ev: 1, cm: 9830, st: 2, sitc: 4, apr: '2026-11-27 15:00', contras: 1, ts: 1, cj: '', rz: 'Loja  Dois Ltda.' }),
  N({ id: 3, ev: 1, cm: 9830, st: 14, sitc: 5 }),
  N({ id: 4, ev: 1, cm: 9830, st: 15, sitc: 6, contras: 1 }),
  N({ id: 5, ev: 1, cm: 9830, st: 18, sitc: 3, apr: '2026-11-26 15:00', ts: 3, canc: '2026-11-30 15:00', mot: 'Falta de fluxo financeiro' }),
  N({ id: 6, ev: 2, cm: 104754, st: 7, sitc: 3, apr: '2026-12-11 10:00', ts: 2, pago: '2026-12-12 10:00', vl: 50000, tx: 1250.5, tv: 500, cat: 'P' }),
  N({ id: 7, ev: 2, cm: 104754, st: 7, ts: 2, vl: 20000 }),
  N({ id: 8, ev: 2, cm: 104754, st: 13 }),
  N({ id: 9, ev: 2, cm: 104754, st: 9, sitc: 1, contras: 1 }),
  N({ id: 10, ev: 2, cm: 104754, st: 3, sitc: 3, apr: '2026-12-11 16:00', ts: 1, tx: 990, cat: 'L' }),
  N({ id: 11, ev: 3, cm: 594, st: 18, ts: 3, pago: '2026-12-13 10:00', canc: '2026-12-14 10:00', mot: 'Outro: Cliente declinou' }),
  N({ id: 12, ev: 3, cm: 594, st: 2, ts: 3 }),
  N({ id: 13, ev: 4, cm: 777, st: 1 }),
  N({ id: 14, ev: 4, cm: 777, st: 7, apr: '2026-11-21 09:00', loja: null, cj: null, rz: null, ts: 2, pago: '2026-11-22 09:00' })
];
const MOTIVOS = [['Solicitação do vendedor', 'Pedido do comitente'], ['Outro: Solicitação do comercial 08.12.26', 'Pedido do comercial'],
  ['Divergência entre o veículo e o laudo apresentado', 'Veículo ou documentação'], ['Outro: nao pagou dentro do prazo', 'Falta de pagamento do cliente'],
  ['Outro: LM rejeitou', 'Pedido do comitente'], ['Outro: Ajuste de evento', 'Outros'], ['Outro: Cliente não reconhece a compra', 'Desistência do comprador'],
  ['Compra do veículo sem considerar sua localização', 'Veículo ou documentação'], ['Outro: A pedido da Scania', 'Pedido do comitente'],
  ['Outro: comprador não conseguiu verba financeira', 'Falta de pagamento do cliente']];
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
prova('cruzar: venda cancelada, motivo e dias até cancelar', L[5].ap === 'Aprovado' && L[5].pg === 'Cancelada' && L[5].mc === 'Falta de pagamento do cliente' &&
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
prova('cruzar: taxa e segmento pela categoria (pesado = Trucks2you, leve = Cars2You, sem categoria = vazio)', L[6].tx === 1250.5 && L[6].tv === 500 && L[10].tv === null && L[6].sg === 'Trucks2you' &&
  L[10].tx === 990 && L[10].sg === 'Cars2You' && L[1].tx === null && L[1].sg === '' && L[8].tx === null, [L[6], L[10]]);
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
prova('painel: motivos ordenados, só os que existem', out.resumo.motivos[0][0] === 'Falta de pagamento do cliente' && out.resumo.motivos[0][1] === 3 &&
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

/* filtros dos gráficos (24/12): cada recorte bate com o número que o gráfico mostrava */
const SF = { cm: '', mes: '', ev: '', cn: '', ap: '', pg: '', mc: '', fx: '', et: '' };
const fil = (o) => calcula(DD(), Object.assign({}, SF, o));
const f0 = fil({});
prova('filtros dos gráficos vazios: a mesma conta de antes', JSON.stringify(f0.kpi) === JSON.stringify(out.resumo.kpi));
prova('filtro etapa do funil: cada etapa dá o número do funil', f0.funil.slice(1).every((e) => fil({ et: e[0] }).linhas.length === e[1]), f0.funil);
prova('filtro faixa em aberto: cada faixa dá o número da faixa', f0.faixas.every((x) => fil({ fx: x.fx }).linhas.length === x.n), f0.faixas);
prova('filtro motivo: cada motivo dá o número do gráfico', f0.motivos.length > 0 && f0.motivos.every((x) => fil({ mc: x.mc }).kpi.canceladas === x.n));
prova('filtro consultor: cada um dá as vendas do gráfico, inclusive sem consultor',
  f0.porCons.length > 1 && f0.porCons.every((x) => fil({ cn: x.cn || '__sem__' }).kpi.aprovados === x.vendas), f0.porCons);
prova('filtro comitente e situação juntos', f0.porCm.every((x) => Object.keys(x.ap).every((k) => fil({ cm: x.cm, ap: k }).linhas.length === x.ap[k]) &&
  Object.keys(x.pg).every((k) => fil({ cm: x.cm, pg: k }).linhas.length === x.pg[k])));
prova('filtro de negociação: sem lance fora da conta', ['ap', 'pg', 'mc', 'fx', 'et'].every((k) =>
  fil({ [k]: { ap: 'Aprovado', pg: 'Pago', mc: 'Outros', fx: 'Até 2 dias', et: 'Pagos' }[k] }).kpi.sem_lance === null));
const contaPg = (eu) => roda('montar-painel.js', { 'Cruzar Resultados': [item(JSON.parse(JSON.stringify(CR)))], 'Conferir Acesso (Página)': [item(eu)] }, [])[0].json.resumo.eu;
const euCons = contaPg({ usuario: 'bianca', nome: 'Bianca', pode_gravar: true, pode_trocar_consultor: false, consultor: 'Bianca' });
prova('conta: a página recebe o consultor e a troca de consultor', euCons.consultor === 'Bianca' && euCons.pode_trocar_consultor === false);
prova('conta sem acesso conhecido: sem consultor e sem troca', contaPg({}).consultor === '' && contaPg({}).pode_trocar_consultor === false);

const dadosHtml = JSON.parse(html.slice(html.lastIndexOf('APP(') + 4, html.lastIndexOf(');</script>')));
prova('painel: dados no HTML, sem o índice de eventos', dadosHtml.linhas.length === D.linhas.length && dadosHtml.evMap === undefined && dadosHtml.glossario.length > 10);
prova('painel: sem Cruzar Resultados falha alto', !!lanca(() => roda('montar-painel.js', { 'Cruzar Resultados': [item({})] })));
const G = roda('guardar-dados.js', { 'Cruzar Resultados': [item(JSON.parse(JSON.stringify(CR)))] }, [])[0];
const gTxt = Buffer.from(G.binary.data.data, 'base64').toString('utf8');
prova('guardar dados: caminho e JSON com as linhas', G.json.caminho === 'Painel%20de%20Resultados/_dados/painel-resultados-dados.json' &&
  JSON.parse(gTxt).dados.linhas.length === D.linhas.length && G.json.linhas === D.linhas.length, G.json);
prova('guardar dados: sem linhas falha alto', !!lanca(() => roda('guardar-dados.js', { 'Cruzar Resultados': [item({ dados: {} })] }, [])));

/* ── a cadeia de n8n/ dá o mesmo resultado da fonte ───────────────────── */
const n8n = (f) => path.join('n8n', f);
const pagina = (h) => [h.slice(0, h.indexOf('<script>')), h.slice(h.lastIndexOf('APP('))].map((t) => t.split(/"status_em":"[^"]*"/).join(''));
const NOS_N8N = ['montar-consultas.js', 'cruzar-resultados.js', 'guardar-dados.js', 'validar-status.js', 'montar-historico.js', 'validar-cancelamento.js', 'separar-anexos.js', 'achar-anexo.js', 'pecas-tema.js', 'pecas-navegador.js', 'montar-painel.js'];
const pecasN8n = () => ({ 'Peças do Tema': roda(n8n('pecas-tema.js'), {}), 'Peças do Navegador': roda(n8n('pecas-navegador.js'), {}) });
if (fs.existsSync(path.join(__dirname, 'n8n', 'pecas-navegador.js'))) {
  prova('n8n/montar-consultas.js = fonte (SQL)', JSON.stringify(roda(n8n('montar-consultas.js'), {}).map((i) => i.json.sql)) === JSON.stringify(C.map((c) => c.sql)));
  prova('n8n/cruzar-resultados.js = fonte', JSON.stringify(roda(n8n('cruzar-resultados.js'), nos)) === JSON.stringify(roda('cruzar-resultados.js', nos)));
  const dv = roda(n8n('montar-painel.js'), Object.assign(pecasN8n(), nosM))[0].json;
  prova('n8n/montar-painel.js + Peças do Tema + Peças do Navegador = fonte (página e dados)', JSON.stringify(pagina(dv.html)) === JSON.stringify(pagina(html)) &&
    JSON.stringify(Object.assign({}, dv.resumo, { bytes_html: 0, bytes_sem_dados: 0, status_em: '' })) === JSON.stringify(Object.assign({}, out.resumo, { bytes_html: 0, bytes_sem_dados: 0, status_em: '' })));
  prova('n8n/guardar-dados.js = fonte', roda(n8n('guardar-dados.js'), { 'Cruzar Resultados': [item(CR)] })[0].binary.data.data === G.binary.data.data);
  const sobra = fs.readdirSync(path.join(__dirname, 'n8n')).filter((f) => NOS_N8N.indexOf(f) < 0);
  prova('n8n/ só com os nós deste workflow', !sobra.length && NOS_N8N.every((f) => fs.existsSync(path.join(__dirname, 'n8n', f))), sobra);
} else {
  prova('n8n/ gerado (node _prepara-n8n.js)', false);
}

/* ── pagamento manual (22/12): pela negociação, da Data Table "Resultados Status Manual" ── */
const linhaM = (r) => item(Object.assign({ pagamento: '', motivo: '', obs: '', quem: 'Teste', alterado_em: '2026-12-14 16:00' }, r));
const comManual = (rows, eu) => roda('montar-painel.js', Object.assign({ 'Cruzar Resultados': [item(JSON.parse(JSON.stringify(CR)))], 'Ler Status Manual': rows },
  eu ? { 'Conferir Acesso (Página)': [item(eu)] } : {}), [])[0].json;
const dadosDe = (h) => JSON.parse(h.slice(h.lastIndexOf('APP(') + 4, h.lastIndexOf(');</script>')));
prova('manual: sem linhas na tabela nem conta, nada muda e ninguém grava', out.resumo.manual.lancados === 0 && out.resumo.manual.aplicados === 0 && out.resumo.manual.cancelamentos === 0 &&
  out.resumo.eu.usuario === '' && out.resumo.eu.pode_gravar === false, out.resumo.manual);
const m1 = comManual([linhaM({ neg: '10', pagamento: 'Pago', obs: 'comprovante' }), linhaM({ neg: '999999', pagamento: 'Pago' }), linhaM({ neg: '11' })],
  { usuario: 'bia', nome: 'Bia', pode_gravar: true });
const dm1 = dadosDe(m1.html);
const l10 = dm1.linhas.find((l) => l.id === 10);
prova('manual: a tabela vence o banco na negociação (em confirmação → pago)', l10.pg === 'Pago' && l10.bd.pg === 'Em confirmação' && l10.mn.pg === 'Pago' &&
  l10.mn.obs === 'comprovante' && l10.mn.quem === 'Teste' && l10.mn.em === '2026-12-14 16:00', l10);
prova('manual: dias até pagar contados da aprovação até o lançamento', l10.dp === 3 && l10.da === null, l10);
prova('manual: entra nas contas (pagos +1, em aberto -1)', m1.resumo.kpi.pagos === k.pagos + 1 && m1.resumo.kpi.abertos === k.abertos - 1, m1.resumo.kpi);
prova('manual: negociação sem venda fica de fora; linha vazia (voltou ao banco) não conta', m1.resumo.manual.lancados === 2 &&
  m1.resumo.manual.aplicados === 1 && JSON.stringify(m1.resumo.manual.fora) === '["999999"]', m1.resumo.manual);
prova('manual: as outras linhas seguem o banco', dm1.linhas.filter((l) => l.id !== 10).every((l) => !l.mn && l.pg === L[l.id].pg));
prova('manual: a conta que abriu vai à página', m1.resumo.eu.usuario === 'bia' && m1.resumo.eu.pode_gravar === true && dm1.eu.nome === 'Bia', dm1.eu);
const aplica = new Function(corpo('aplicaManual') + '; return aplicaManual;')();
const copia = (manual) => { const d = JSON.parse(JSON.stringify(dm1)); d.manual = manual; aplica(d); return d; };
const dIdem = JSON.parse(JSON.stringify(dm1));
aplica(dIdem); aplica(dIdem);
prova('manual: aplicar de novo não muda nada', JSON.stringify(dIdem.linhas) === JSON.stringify(dm1.linhas));
const l10v = copia({}).linhas.find((l) => l.id === 10);
prova('manual: sem o lançamento a linha volta ao banco', l10v.pg === 'Em confirmação' && l10v.da === L[10].da && !l10v.bd && !l10v.mn, l10v);
/* o cancelamento lançado, da Data Table "Resultados Cancelamentos" (24/12) */
const CX = { dt: '2026-12-13', so: 'Loja Um', sg: 'Cars2You', tx: 990, mo: 'Duplicidade', ds: 'lançado duas vezes', ax: [], quem: 'T', em: '2026-12-15 09:00' };
const comCx = (cancel, manual) => { const d = JSON.parse(JSON.stringify(dm1)); d.manual = manual || {}; d.cancel = cancel; aplica(d); return d; };
const l10c = comCx({ 10: CX }).linhas.find((l) => l.id === 10);
prova('cancelamento: a venda vira Cancelada, com o motivo, a descrição e os dias até a data da solicitação', l10c.pg === 'Cancelada' && l10c.mc === 'Duplicidade' &&
  l10c.mt === 'lançado duas vezes' && l10c.dc === 2.33 && l10c.da === null && l10c.cp === 0 && l10c.bd.pg === 'Em confirmação' && !l10c.mn, l10c);
const l10p = comCx({ 10: CX }, { 10: { pg: 'Pago', em: '2026-12-14 16:00' } }).linhas.find((l) => l.id === 10);
prova('cancelamento: vence o pagamento lançado, e conta como cancelada depois de paga', l10p.pg === 'Cancelada' && l10p.cp === 1 && l10p.mn.pg === 'Pago' && l10p.dp === null, l10p);
const l10d = comCx({}, { 10: { pg: 'Pago', em: '2026-12-14 16:00' } }).linhas.find((l) => l.id === 10);
prova('cancelamento: desfeito, volta a valer o pagamento lançado', l10d.pg === 'Pago' && !l10d.cx && l10d.dp === 3, l10d);
const lB = comCx({ 5: CX }).linhas.find((l) => l.id === 5);
prova('cancelamento: numa cancelada do banco troca o motivo e mantém os dias', lB.pg === 'Cancelada' && lB.mc === 'Duplicidade' && lB.bd.mc === L[5].mc && lB.dc === L[5].dc, lB);
const dCx = comCx({ 10: CX, 11: CX, 3: CX }); const antesCx = JSON.stringify(dCx.linhas); aplica(dCx); aplica(dCx);
prova('cancelamento: aplicar de novo não muda nada; sem venda fica de fora', JSON.stringify(dCx.linhas) === antesCx && dCx.manual_fora.join() === '3', dCx.manual_fora);
const fil2 = (o) => calcula(dCx, Object.assign({}, SF, o));
prova('cancelamento: entra nas contas e no filtro Cancelamento lançado', fil2({ pg: 'Cancelamento lançado' }).linhas.length === 2 && fil2({ mc: 'Duplicidade' }).kpi.canceladas === 2 &&
  fil2({}).motivos.every((m) => fil2({ mc: m.mc }).kpi.canceladas === m.n) && fil2({}).motivos.reduce((s, m) => s + m.n, 0) === fil2({}).kpi.canceladas);
const linhaCx = (o) => item(Object.assign({ neg: '10', data_solicitacao: '2026-12-13', solicitante: 'Loja Um', segmento: 'Cars2You', valor_taxa: '990', motivo: 'Duplicidade', descricao: 'x',
  anexos: '[{"id":"a1","nome":"mail.eml","mime":"message/rfc822","tam":10,"arq":"a1-mail.eml"}]', ativo: 'sim', quem: 'T', alterado_em: '2026-12-15 09:00' }, o));
const pagCx = (o) => roda('montar-painel.js', { 'Cruzar Resultados': [item(JSON.parse(JSON.stringify(CR)))], 'Ler Cancelamentos': [linhaCx(o)] }, [])[0].json;
prova('cancelamento: a página lê a tabela, sem o nome do arquivo no SharePoint', pagCx().resumo.manual.cancelamentos === 1 && dadosDe(pagCx().html).cancel[10].tx === 990 &&
  dadosDe(pagCx().html).cancel[10].ax[0].nome === 'mail.eml' && pagCx().html.indexOf('a1-mail.eml') < 0);
prova('cancelamento: desfeito (ativo = nao) não conta; taxa vazia fica sem valor', pagCx({ ativo: 'nao' }).resumo.manual.cancelamentos === 0 && dadosDe(pagCx({ valor_taxa: '' }).html).cancel[10].tx === null);
const velho = JSON.parse(JSON.stringify(CR)); velho.dados.linhas.forEach((l) => { if (l.mc === 'Falta de pagamento do cliente') l.mc = 'Falta de pagamento'; if (l.mc === 'Outros') l.mc = 'Outro'; });
prova('página: o JSON guardado com os motivos antigos dá os mesmos números', JSON.stringify(roda('montar-painel.js', { 'Cruzar Resultados': [item(velho)] }, [])[0].json.resumo.motivos) === JSON.stringify(out.resumo.motivos));
prova('manual: status fora da lista é ignorado', !copia({ 10: { pg: 'Pago parcial' }, 11: { pg: 'Cancelada' } }).linhas.find((l) => l.id === 10).mn);
prova('manual: janela, senha e trocar de usuário no HTML', ['id="edicao"', 'id="ed-pg"', 'id="cancelar"', 'id="cx-data"', 'id="cx-so"', 'id="cx-sg"', 'id="cx-tx"', 'id="cx-mo"', 'id="cx-ds"', 'id="cx-arq"', 'data-abre="pg"', 'data-abre="cx"', './resultados-anexo', 'id="ed-voltar"', 'id="b-senha"', 'id="senha"',
  'id="s-trocar"', 'id="veu"', "envia('salvar'", "envia('cancelar'", './resultados-senha'].every((t) => m1.html.indexOf(t) > 0));
prova('login: toda chamada leva o login da memória, nunca o do navegador', m1.html.split('Authorization: window.__AUTH__').length === m1.html.split('fetch(').length &&
  m1.html.split("credentials: 'omit'").length === m1.html.split('fetch(').length && m1.html.indexOf('same-origin') < 0 && m1.html.indexOf('XMLHttpRequest') < 0);
prova('manual: sem sessão, a tela é trocada por um aviso e o login é esquecido (Trocar, Entrar de novo, 401)', (m1.html.match(/sairDaTela[(]/g) || []).length >= 5 &&
  m1.html.indexOf('document.body.innerHTML') > 0 && m1.html.indexOf('window.__AUTH__ = null') > 0 && m1.html.indexOf("sairDaTela('Entrando de novo…', true)") > 0);
prova('n8n/montar-painel.js com o status manual = fonte', (() => {
  const nosV = { 'Cruzar Resultados': [item(JSON.parse(JSON.stringify(CR)))], 'Ler Status Manual': [linhaM({ neg: '10', pagamento: 'Pago' })], 'Ler Cancelamentos': [linhaCx({ neg: '6' })],
    'Conferir Acesso (Página)': [item({ usuario: 'bia', nome: 'Bia', pode_gravar: true })] };
  const a = roda('montar-painel.js', nosV, [])[0].json;
  const b = roda(n8n('montar-painel.js'), Object.assign(pecasN8n(), nosV), [])[0].json;
  return JSON.stringify(pagina(a.html)) === JSON.stringify(pagina(b.html)) && a.resumo.manual.aplicados === 1;
})());

/* ── Validar Status: o POST paineis/resultados-salvar ─────────────────── */
const BIA = { usuario: 'bia', nome: 'Bia', pode_gravar: true };
const valida = (arq, body, atual, eu) => roda(arq, { 'Conferir Acesso (Salvar)': [item(eu || BIA)], 'Webhook Salvar': [item({ body: body })] },
  (atual ? [atual] : [{}]).map(item))[0].json;
const val = (body, atual, eu) => valida('validar-status.js', body, atual, eu);
const v1 = val({ neg: '10', placa: 'xyz-9a88', comitente: 'C6', pagamento: 'Pago', motivo: '', obs: '  ok  ', pg_banco: 'Em confirmação', mc_banco: '' });
prova('validar: lançamento novo grava a linha com a conta e a hora do n8n', v1.acao === 'gravar' && v1.gravar.neg === '10' && v1.gravar.placa === 'XYZ9A88' &&
  v1.gravar.obs === 'ok' && v1.gravar.quem === 'Bia' && v1.gravar.usuario === 'bia' && /^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}$/.test(v1.gravar.alterado_em), v1);
prova('validar: histórico com o antes do banco', v1.historico.acao === 'lançou' && v1.historico.pagamento_antes === 'banco: Em confirmação' &&
  v1.historico.pagamento === 'Pago' && v1.historico.em === v1.gravar.alterado_em, v1.historico);
prova('validar: resposta com o registro para a página', v1.resposta.ok === true && v1.resposta.neg === '10' && v1.resposta.registro.pg === 'Pago' &&
  v1.resposta.registro.quem === 'Bia', v1.resposta);
prova('validar: conta que só lê recebe 403', val({ neg: '10', pagamento: 'Pago' }, null, { usuario: 'leitor', nome: 'L', pode_gravar: false }).status === 403);
prova('validar: negociação inválida 400', val({ neg: '10 OR 1=1', pagamento: 'Pago' }).status === 400 && val({ pagamento: 'Pago' }).status === 400);
prova('validar: pagamento fora da lista 400', val({ neg: '10', pagamento: 'Pago parcial' }).status === 400);
prova('validar: cancelada não é mais um pagamento (tem a janela dela)', val({ neg: '10', pagamento: 'Cancelada' }).status === 400);
prova('validar: observação acima de 200 caracteres 400', val({ neg: '10', pagamento: 'Pago', obs: 'x'.repeat(201) }).status === 400 &&
  val({ neg: '10', pagamento: 'Pago', obs: 'x'.repeat(200) }).acao === 'gravar');
const GRAVADO = { neg: '10', pagamento: 'Pago', motivo: '', obs: 'ok', quem: 'Ana', alterado_em: '2026-12-20 10:00' };
const vVolta = val({ neg: '10', voltar: true, pagamento: 'Pago', pg_banco: 'Em confirmação' }, GRAVADO);
prova('validar: voltar ao banco grava a linha vazia, sem registro', vVolta.acao === 'gravar' && vVolta.gravar.pagamento === '' && vVolta.gravar.motivo === '' &&
  vVolta.gravar.obs === '' && vVolta.resposta.registro === null && vVolta.historico.acao === 'voltou ao banco' && vVolta.historico.pagamento_antes === 'Pago' &&
  vVolta.historico.pagamento === 'banco: Em confirmação', vVolta);
prova('validar: voltar sem nada gravado 400', val({ neg: '10', voltar: true }).status === 400);
prova('validar: o mesmo que já está gravado 400', val({ neg: '10', pagamento: 'Pago', obs: 'ok' }, GRAVADO).status === 400);
const vAlt = val({ neg: '10', pagamento: 'Aguardando pagamento', pg_banco: 'Em confirmação' }, GRAVADO);
prova('validar: troca do manual vira "alterou" com o antes manual', vAlt.acao === 'gravar' && vAlt.historico.acao === 'alterou' &&
  vAlt.historico.pagamento_antes === 'Pago' && vAlt.gravar.motivo === '', vAlt.historico);
prova('validar: corpo em texto (JSON) também vale', valida('validar-status.js', JSON.stringify({ neg: '10', pagamento: 'Pago' })).acao === 'gravar');
const semHoraV = (o) => JSON.stringify(o).split(/[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}/).join('');
prova('n8n/validar-status.js = fonte', fs.existsSync(path.join(__dirname, 'n8n', 'validar-status.js')) &&
  semHoraV(valida(n8n('validar-status.js'), { neg: '10', pagamento: 'Pago', pg_banco: 'Em confirmação' })) === semHoraV(val({ neg: '10', pagamento: 'Pago', pg_banco: 'Em confirmação' })) &&
  semHoraV(valida(n8n('validar-status.js'), { neg: '10', voltar: true }, GRAVADO)) === semHoraV(val({ neg: '10', voltar: true }, GRAVADO)));

/* ── Validar Cancelamento: o POST paineis/resultados-cancelar, e os anexos (24/12) ── */
const hojeBr = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const amanha = new Date(Date.now() + 24 * 3600000).toISOString().slice(0, 10);
const canc = (arq, body, atual, eu) => roda(arq, { 'Conferir Acesso (Cancelar)': [item(eu || BIA)], 'Webhook Cancelar': [item({ body: body })] }, [item(atual || {})])[0].json;
const cv = (o, atual, eu) => canc('validar-cancelamento.js', Object.assign({ neg: '10', placa: 'xyz-9a88', veiculo: 'Fiat Uno', anuncio: '1010', comitente: 'C6', comprador: 'LOJA UM',
  cnpj: '11.111.111/0001-11', consultor: 'Ana', valor: 10000, data: hojeBr, solicitante: ' Loja Um ', segmento: 'Trucks2you', taxa: 990.5, motivo: 'Duplicidade', descricao: '',
  pg_antes: 'Em confirmação', mc_antes: '' }, o), atual, eu);
const b64 = (s) => Buffer.from(s, 'latin1').toString('base64');
const PDF = { nome: 'C:/x/pedido do cliente é.pdf', b64: b64('%PDF-1.4 teste') }; const EML = { nome: 'mail.eml', b64: b64('From: a@b.c' + String.fromCharCode(10) + 'oi') };
const c1 = cv({ novos: [PDF, EML] });
prova('cancelar: grava todos os campos pedidos', c1.acao === 'gravar' && ['neg', 'placa', 'veiculo', 'anuncio', 'comitente', 'comprador', 'cnpj', 'consultor', 'valor_venda', 'data_solicitacao', 'solicitante',
  'segmento', 'valor_taxa', 'motivo', 'quem', 'usuario', 'alterado_em'].every((c) => c1.gravar[c] !== '') && c1.gravar.placa === 'XYZ9A88' && c1.gravar.cnpj === '11111111000111' &&
  c1.gravar.valor_taxa === '990.5' && c1.gravar.solicitante === 'Loja Um' && c1.gravar.quem === 'Bia' && c1.gravar.ativo === 'sim', c1);
prova('cancelar: as colunas gravadas são as da tabela', JSON.stringify(Object.keys(c1.gravar).sort()) === JSON.stringify(require('./monta_wf').COLS_CANCEL.slice().sort()));
prova('cancelar: anexos com caminho seguro dentro da pasta da negociação', c1.arquivos.length === 2 && c1.arquivos.every((a) => a.caminho.indexOf('Painel%20de%20Resultados/_dados/cancelamentos/10/') === 0 &&
  a.caminho.split('/').length === 5) && c1.arquivos[0].nome === 'pedido do cliente é.pdf' && JSON.parse(c1.gravar.anexos).length === 2 && c1.gravar.anexos.indexOf('b64') < 0, c1.arquivos.map((a) => a.caminho));
prova('cancelar: resposta sem o conteúdo nem o caminho do anexo', c1.resposta.registro.ax.length === 2 && JSON.stringify(c1.resposta).indexOf('b64') < 0 && c1.resposta.registro.ax[0].arq === undefined);
prova('cancelar: histórico com o antes, o motivo e os anexos', c1.historico.acao === 'cancelou' && c1.historico.pagamento_antes === 'Em confirmação' && c1.historico.pagamento === 'Cancelada' &&
  c1.historico.motivo === 'Duplicidade' && c1.historico.obs.indexOf('mail.eml') > 0, c1.historico);
const MO7 = new Function(corpo('calcula') + "; return calcula({ eventos: [], linhas: [], sem_baixa: [] }, {}).MO;")();
prova('cancelar: os sete motivos da página são aceitos', MO7.length === 7 && MO7.every((m) => cv({ motivo: m, descricao: 'x' }).acao === 'gravar'), MO7);
[['sem data', { data: '' }], ['data que não existe', { data: '2026-02-31' }], ['data futura', { data: amanha }], ['sem solicitante', { solicitante: ' ' }], ['segmento fora da lista', { segmento: 'C6' }],
  ['motivo fora da lista', { motivo: 'Chuva' }], ['Outros sem descrição', { motivo: 'Outros' }], ['taxa negativa', { taxa: -1 }], ['taxa que não é número', { taxa: 'abc' }], ['descrição longa', { descricao: 'x'.repeat(1001) }],
  ['negociação inválida', { neg: '../1' }], ['tipo de arquivo fora da lista', { novos: [{ nome: 'a.exe', b64: b64('MZ') }] }], ['arquivo que não é o que diz', { novos: [{ nome: 'a.pdf', b64: b64('<html>') }] }],
  ['anexo vazio', { novos: [{ nome: 'a.pdf', b64: '' }] }], ['mais de 8 MB', { novos: [{ nome: 'a.pdf', b64: Buffer.concat([Buffer.from('%PDF'), Buffer.alloc(8 * 1024 * 1024)]).toString('base64') }] }],
  ['11 anexos', { novos: Array.from({ length: 11 }, () => PDF) }]].forEach((c) => prova('cancelar: ' + c[0] + ' dá 400', cv(c[1]).status === 400, cv(c[1])));
prova('cancelar: conta que só lê recebe 403', cv({}, null, { usuario: 'leitor', nome: 'L', pode_gravar: false }).status === 403);
prova('cancelar: taxa em branco vale', cv({ taxa: '' }).gravar.valor_taxa === '' && cv({ taxa: '' }).resposta.registro.tx === null);
const g1 = c1.gravar; const ids = JSON.parse(g1.anexos).map((a) => a.id);
prova('cancelar: o mesmo que já está gravado 400', cv({ manter: ids }, g1).status === 400);
const c2 = cv({ manter: [ids[1], 'inventado'], taxa: 500 }, g1);
prova('cancelar: alterar diz o que mudou, tira o anexo e ignora id inventado', c2.historico.acao === 'alterou o cancelamento' && c2.historico.obs.indexOf('Mudou: taxa, anexos.') === 0 &&
  JSON.parse(c2.gravar.anexos).map((a) => a.id).join() === ids[1], c2.historico);
const c3 = cv({ desfazer: true, pg_depois: 'Em confirmação' }, g1);
prova('cancelar: desfazer guarda a linha com ativo = nao', c3.acao === 'gravar' && c3.gravar.ativo === 'nao' && c3.gravar.motivo === 'Duplicidade' && c3.resposta.registro === null &&
  c3.historico.acao === 'desfez o cancelamento' && c3.historico.pagamento === 'Em confirmação', c3);
prova('cancelar: desfazer sem cancelamento 400; lançar de novo depois de desfeito vale', cv({ desfazer: true }).status === 400 && cv({ desfazer: true }, c3.gravar).status === 400 && cv({}, c3.gravar).historico.acao === 'cancelou');
const sep = roda('separar-anexos.js', { 'Validar Cancelamento': [item(c1)] });
prova('anexos: um item por arquivo, com o binário certo', sep.length === 2 && Buffer.from(sep[0].binary.data.data, 'base64').toString() === '%PDF-1.4 teste' && sep[0].json.caminho === c1.arquivos[0].caminho);
const acha = (arq, body, l) => roda(arq, { 'Webhook Anexo': [item({ body: body })] }, [item(l || {})])[0].json;
prova('anexo: baixa só o que está na linha ativa da negociação', acha('achar-anexo.js', { neg: '10', id: ids[0] }, g1).caminho === c1.arquivos[0].caminho &&
  [acha('achar-anexo.js', { neg: '10', id: 'x' }, g1), acha('achar-anexo.js', { neg: '11', id: ids[0] }, g1), acha('achar-anexo.js', { neg: '10', id: ids[0] }, c3.gravar), acha('achar-anexo.js', {})].every((a) => a.achou === false && a.status === 404));
prova('n8n/ dos três nós do cancelamento = fonte', JSON.stringify(acha(n8n('achar-anexo.js'), { neg: '10', id: ids[0] }, g1)) === JSON.stringify(acha('achar-anexo.js', { neg: '10', id: ids[0] }, g1)) &&
  JSON.stringify(roda(n8n('separar-anexos.js'), { 'Validar Cancelamento': [item(c1)] })) === JSON.stringify(sep) &&
  semHoraV(canc(n8n('validar-cancelamento.js'), { neg: '10', desfazer: true }, g1)) === semHoraV(cv({ desfazer: true, pg_depois: '' }, g1)));

/* ── Montar Histórico: o POST paineis/resultados-historico (24/12) ──────── */
const LH = [{ id: 1, neg: '10', em: '2026-12-22 09:00', quem: 'Ana', acao: 'lançou', pagamento_antes: 'banco: Pago', pagamento: 'Cancelada', motivo: 'Outro', obs: 'x' },
  { id: 2, neg: '10', em: '2026-12-23 09:00', quem: '', usuario: 'bia', acao: 'alterou', pagamento_antes: 'Cancelada', pagamento: 'Pago' },
  { id: 3, neg: '10', em: '2026-12-23 09:00', quem: 'Bia', acao: 'voltou ao banco' }, { id: 4, neg: '11', em: '2026-12-24 09:00', quem: 'Z' }];
const hist = (arq, body, ls) => JSON.parse(roda(arq, { 'Webhook Histórico': [item({ body: body })] }, ls.map(item))[0].json.corpo);
const h1 = hist('montar-historico.js', { neg: 10 }, LH);
prova('histórico: só a negociação pedida, da mais nova para a mais antiga (empate no minuto pelo id)', h1.ok && h1.itens.map((x) => x.quem).join() === 'Bia,bia,Ana', h1);
prova('histórico: o antes, o depois e a observação', h1.itens[2].pg_antes === 'banco: Pago' && h1.itens[2].pg === 'Cancelada' && h1.itens[2].mc === 'Outro' && h1.itens[2].obs === 'x', h1);
prova('histórico: sem linha ou sem pedido, lista vazia', hist('montar-historico.js', { neg: '99' }, [{}]).itens.length === 0 && hist('montar-historico.js', null, LH).itens.length === 0);
prova('n8n/montar-historico.js = fonte', JSON.stringify(hist(n8n('montar-historico.js'), { neg: '10' }, LH)) === JSON.stringify(h1));

/* ── o workflow gerado (monta_wf.js) ──────────────────────────────────── */
const wfArq = path.join(__dirname, 'painel-resultados.wf.ts');
if (fs.existsSync(wfArq)) {
  const wf = fs.readFileSync(wfArq, 'utf8');
  prova('wf: sem o sal (só o marcador)', wf.indexOf('__SAL__') > 0 && wf.indexOf('sal-de-teste') < 0);
prova('wf: os sete webhooks e a rodada de hora em hora', ['"paineis/resultados"', '"paineis/resultados-abrir"', '"paineis/resultados-salvar"', '"paineis/resultados-senha"', '"paineis/resultados-historico"', '"paineis/resultados-cancelar"', '"paineis/resultados-anexo"', "'0 9-18 * * *'"]
    .every((t) => wf.indexOf(t) > 0));
  prova('wf: o GET devolve só a tela de login; a página sai do POST resultados-abrir', wf.indexOf('httpMethod: "GET", path: "paineis/resultados"') > 0 &&
    wf.indexOf('httpMethod: "POST", path: "paineis/resultados-abrir"') > 0 && wf.indexOf('.add(whLogin).to(telaDeLogin)') > 0);
  prova('wf: o Conferir Acesso pede a página resultados nas seis cadeias', wf.split("PAGINA = 'resultados'").length === 7);
  prova('wf: cada nó de n8n/ vai com o texto de lá', NOS_N8N.every((f) => wf.indexOf(JSON.stringify(fs.readFileSync(path.join(__dirname, 'n8n', f), 'utf8'))) > 0));
  prova('wf: o SharePoint só recebe o JSON dos dados (o HTML parou)', wf.indexOf('painel-resultados-dados.json') > 0 && wf.indexOf('painel-resultados.html') < 0);
  prova('wf: nenhum 401 abre a janela de login do navegador (sem WWW-Authenticate)', wf.indexOf('WWW-Authenticate') < 0);
  prova('wf: o histórico lê só o neg pedido e depois do Conferir Acesso', wf.indexOf('.to(confHist).to(libHist.onTrue(lerHist.to(montHist.to(respHist))).onFalse(negHist))') > 0 &&
    wf.indexOf("$('Webhook Histórico').first().json.body || {}).neg") > 0);
  /* o texto roda com um SDK de mentira que anota as ligações: pega variável errada e nó solto */
  const lig = {};
  const no = (c) => { const n = { nome: c.config.name, ramos: [], to: (a) => { liga(n.fim || n, a, 0); n.fim = a.fim || a; return n; },
    onTrue: (a) => { liga(n, a, 0); return n; }, onFalse: (a) => { liga(n, a, 1); return n; } }; lig[n.nome] = lig[n.nome] || []; return n; };
  const liga = (de, para, s) => { const k = para.nome + '#' + s; if (lig[de.nome].indexOf(k) < 0) lig[de.nome].push(k); };
  const wfM = { add: (n) => { wfM.at = n; return wfM; }, to: (n) => { liga(wfM.at, n, 0); wfM.at = n; return wfM; } };
  new Function('workflow', 'node', 'trigger', 'ifElse', 'expr', 'newCredential', wf.replace(/^import .*$/m, '').replace('export default ', 'return '))(() => wfM, no, no, no, (x) => x, () => ({}));
  const alcanca = (ini) => { const v = {}; const f = [ini]; while (f.length) { const x = f.pop(); if (!v[x]) { v[x] = 1; lig[x].forEach((k) => f.push(k.split('#')[0])); } } return v; };
  const todosNos = {}; Object.keys(lig).filter((n) => n.indexOf('Webhook') === 0 || n === 'Rodar' || n.indexOf('De hora') === 0).forEach((n) => Object.assign(todosNos, alcanca(n)));
  prova('wf: nenhum nó solto', Object.keys(lig).every((n) => todosNos[n]), Object.keys(lig).filter((n) => !todosNos[n]));
  prova('wf: o cancelamento só grava depois do acesso, da validação e dos anexos', lig['Liberado? (Cancelar)'].join() === 'Ler Linha (Cancelar)#0,Negado (Cancelar)#1' &&
    lig['Gravar Cancelamento?'].join() === 'Com Anexo?#0,Responder Validação (Cancelar)#1' && lig['Com Anexo?'].join() === 'Separar Anexos#0,Só o Cancelamento#1' &&
    lig['Subir Anexo'].join() === 'Só o Cancelamento#0' && lig['Só o Cancelamento'].join() === 'Gravar Cancelamento#0' && !!alcanca('Só o Cancelamento')['Responder Cancelado'], lig);
  prova('wf: o anexo só sai depois do acesso e de achar na linha', lig['Liberado? (Anexo)'].join() === 'Ler Linha (Anexo)#0,Negado (Anexo)#1' && lig['Achou o Anexo?'].join() === 'Baixar Anexo#0,Anexo Não Encontrado#1');
  prova('wf: a página lê os cancelamentos antes de montar', lig['Ler Status Manual'].join() === 'Ler Cancelamentos#0' && lig['Ler Cancelamentos'].join() === 'Peças do Tema#0');
  prova('wf: gravação por upsert no neg e histórico por insert', wf.indexOf("operation: 'upsert'") > 0 && wf.indexOf("operation: 'insert'") > 0);
} else {
  prova('wf gerado (node monta_wf.js)', false);
}

/* ── forma dos arquivos ───────────────────────────────────────────────── */
['calcula', 'APP', 'aplicaManual'].forEach((f) => {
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

/* ── a página lê os dados guardados (o JSON da rodada de hora em hora) no lugar do Cruzar Resultados ── */
const pelaGuarda = roda('montar-painel.js', { 'Ler Dados Guardados': [item(JSON.parse(JSON.stringify(CR)))] }, [])[0].json;
const pelaCruza = roda('montar-painel.js', { 'Cruzar Resultados': [item(JSON.parse(JSON.stringify(CR)))] }, [])[0].json;
prova('página: com os dados guardados, o mesmo HTML do Cruzar Resultados', JSON.stringify(pagina(pelaGuarda.html)) === JSON.stringify(pagina(pelaCruza.html)));
prova('página: o resumo diz de onde vieram os dados', pelaGuarda.resumo.origem === 'Ler Dados Guardados' && pelaCruza.resumo.origem === 'Cruzar Resultados');
let erroSem = '';
try { roda('montar-painel.js', {}, []); } catch (e) { erroSem = String(e.message || e); }
prova('página: sem dados de nenhum dos dois, falha alto', erroSem.indexOf('Ler Dados Guardados não trouxe') >= 0, erroSem);
prova('página: rodapé com a hora em que o status manual foi lido', html.indexOf("' · lançamentos manuais lidos em '") > 0);

console.log((falhas ? '✗ ' : '✓ ') + ok + ' provas passaram' + (falhas ? ', ' + falhas + ' falharam' : ''));
process.exit(falhas ? 1 : 0);
