/* Nó "Montar Painel": as regras do gerar_dashboard.py (docs/decisoes-de-negocio.md), sem mudança.
   O visual vem do modelo-painel.html, gerado do HTML_TEMPLATE do mesmo gerador. */
const P = $('Preparar Dados').first().json;
const hoje = P.hoje;
const ANO_MIN = '2026';
const CAT = 'Clientes - Serviços Prestados';
const CAT_TAXA = 'TAXA DE CANCELAMENTO';
const SIT = ['Atrasado', 'Atrasado (boleto gerado)', 'Atrasado (bloqueado)', 'A vencer', 'A vencer (boleto gerado)', 'Vence hoje (boleto gerado)'];
const FORA = [3192, 620, 111269];   // Multifrota (agregadora) e lojas de teste
const FERIADOS = ('2025-01-01 2025-03-03 2025-03-04 2025-04-18 2025-04-21 2025-05-01 2025-06-19 2025-09-07 2025-10-12 2025-11-02 ' +
  '2025-11-15 2025-11-20 2025-12-25 2026-01-01 2026-02-16 2026-02-17 2026-04-03 2026-04-21 2026-05-01 2026-06-04 2026-09-07 ' +
  '2026-10-12 2026-11-02 2026-11-15 2026-11-20 2026-12-25 2027-01-01 2027-02-08 2027-02-09 2027-03-26 2027-04-21 2027-05-01 ' +
  '2027-05-27 2027-09-07 2027-10-12 2027-11-02 2027-11-15 2027-11-20 2027-12-25').split(' ');
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/* placas: a loja anunciante (veículo mais recente, preferindo não deletado) e a categoria */
const resp = $('Consultar Placas').first().json;
const sc = resp.structuredContent || resp;
if (!sc.rows || !sc.columns) throw new Error('A consulta das placas nao voltou: ' + JSON.stringify(resp).slice(0, 300));
let linhas = sc.rows[0][sc.columns.indexOf('linhas')];
if (typeof linhas === 'string') linhas = JSON.parse(linhas);
if (!Array.isArray(linhas) || linhas.length !== Number(sc.rows[0][sc.columns.indexOf('total')])) throw new Error('Pacote de placas incompleto');
const loja = {};
const grupos = {};
linhas.forEach((l) => {
  const p = l[0];
  const v = { a: Number(l[2]), id: Number(l[1]), sid: Number(l[3]), nome: l[4] };
  (grupos[p] = grupos[p] || []).push(l[5]);
  const o = loja[p];
  if (!o || v.a > o.a || (v.a === o.a && v.id > o.id)) loja[p] = v;
});
const anunciante = (p) => (p && loja[p] && loja[p].nome && FORA.indexOf(loja[p].sid) < 0 ? loja[p].nome : null);
const categoria = (p) => (!grupos[p] ? 'Não cadastrado' : grupos[p].indexOf('Leves') >= 0 ? 'Leve'
  : grupos[p].indexOf('Pesados') >= 0 ? 'Pesado' : 'Não informada');

/* carteira: CNPJ -> consultor (o mesmo carteira-comercial.json do Radar) */
let cart = $('Ler Carteira').first().json;
if (cart && typeof cart.data === 'string') cart = JSON.parse(cart.data);
if (!cart || !cart.cnpj || !Array.isArray(cart.consultores)) throw new Error('carteira-comercial.json nao veio como esperado');
const consultor = (cnpj) => { const i = cart.cnpj[String(cnpj).replace(/\D/g, '')]; return i === undefined ? null : cart.consultores[i] || null; };

const placa = (doc) => {
  const n = doc.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(n) && !/^RPS/i.test(doc) ? n : null;
};
const noRecorte = (t) => !(t.venc && t.venc.slice(0, 4) < ANO_MIN) && !(t.inc && t.inc.slice(0, 4) < ANO_MIN);
const dia = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const atrasoUtil = (receb, venc) => {
  if (!receb || !venc) return null;
  let n = 0;
  for (let d = dia(venc, 1); d <= receb; d = dia(d, 1)) {
    const s = new Date(d + 'T00:00:00Z').getUTCDay();
    if (s !== 0 && s !== 6 && FERIADOS.indexOf(d) < 0) n++;
  }
  return n;
};
/* do menor ao maior mês com dado, sem os isolados (mais de 12 meses de distância do bloco) */
const faixaMeses = (dados) => {
  const o = Object.keys(dados).map((m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1).sort((a, b) => a - b);
  while (o.length > 1 && o[1] - o[0] > 12) o.shift();
  while (o.length > 1 && o[o.length - 1] - o[o.length - 2] > 12) o.pop();
  const r = [];
  if (o.length) for (let k = o[0]; k <= o[o.length - 1]; k++) r.push(Math.floor(k / 12) + '-' + String(k % 12 + 1).padStart(2, '0'));
  return r;
};
const porTotal = (t) => Object.keys(t).sort((a, b) => t[b] - t[a]);
const mais = (o, k, v) => { o[k] = (o[k] || 0) + v; };

/* aba Carteira em aberto */
const registros = [];
P.titulos.forEach((t) => {
  const p = placa(t.doc);
  if (SIT.indexOf(t.sit) < 0 || t.cat !== CAT || t.aberto <= 0 || !noRecorte(t) || !p || !t.cli) return;
  registros.push({ cliente: t.cli, cnpj: t.cnpj, situacao: t.sit, categoria: t.cat, conta: 'Omie.CASH',
    vendedor: anunciante(p) || t.ven || '(sem vendedor)', documento: t.doc, numero: t.doc, vencimento: t.venc,
    valor_conta: t.valor, valor_liquido: t.liquido, recebido: t.recebido, a_receber: t.aberto,
    placa: p, categoria_veiculo: categoria(p), consultor: consultor(t.cnpj) || 'Sem consultor' });
});
const totais = {};
['valor_conta', 'valor_liquido', 'recebido', 'a_receber'].forEach((k) => { totais[k] = r2(registros.reduce((s, r) => s + r[k], 0)); });

/* aba Funil de recebimento */
const fr = [];
const fc = {};
const fv = {};
const fm = {};
P.titulos.forEach((t) => {
  if (t.cat !== CAT || !noRecorte(t)) return;
  if (t.venc) fm[t.venc.slice(0, 7)] = 1;
  let b;
  let val;
  let atr = null;
  if (t.sit === 'Recebido') {
    val = t.recebido || t.valor;
    atr = atrasoUtil(t.receb, t.venc);
    b = atr === null || atr <= 0 ? 'prazo' : atr <= 3 ? 'd3' : atr <= 7 ? 'd47' : 'd8';
  } else if (t.sit === 'Cancelado') { val = t.valor; b = 'cancel'; } else return;
  if (val <= 0) return;
  const c = anunciante(placa(t.doc)) || t.ven || '(sem comitente)';
  const v = consultor(t.cnpj) || 'Sem vendedor';
  fr.push({ c: c, v: v, m: t.venc ? t.venc.slice(0, 7) : '—', b: b, val: r2(val), cli: t.cli, doc: t.doc, cnpj: t.cnpj,
    venc: t.venc, receb: t.receb, atr: atr });
  if (b !== 'cancel') { mais(fc, c, val); mais(fv, v, val); }
});
const funil = { regs: fr, comitentes: porTotal(fc), vendedores: porTotal(fv), meses: faixaMeses(fm) };

/* aba Taxa de Cancelamento: o comitente é o texto do Omie, de propósito */
const tr = [];
const tc = {};
const tm = {};
P.titulos.forEach((t) => {
  if (t.cat !== CAT_TAXA || !noRecorte(t)) return;
  if (t.venc) tm[t.venc.slice(0, 7)] = 1;
  if (t.valor <= 0 && t.recebido <= 0 && t.aberto <= 0) return;
  const s = t.sit;
  const st = /^Recebido/.test(s) ? 'recebido' : /^Atrasado/.test(s) ? 'atrasado' : /^(A vencer|Vence hoje)/.test(s) ? 'avencer'
    : /^Cancelado/.test(s) ? 'cancel' : 'outro';
  const c = t.ven || '(sem comitente)';
  tr.push({ doc: t.doc, pl: placa(t.doc) || '', cli: t.cli, cnpj: t.cnpj, c: c, v: consultor(t.cnpj) || 'Sem vendedor',
    m: t.venc ? t.venc.slice(0, 7) : '—', st: st, venc: t.venc, receb: t.receb, conta: r2(t.valor), pago: r2(t.recebido), aberto: r2(t.aberto) });
  mais(tc, c, t.valor);
});
const cancel = { regs: tr, comitentes: porTotal(tc), meses: faixaMeses(tm) };

/* pisos de sanidade: leitura truncada não substitui o painel bom (24/12/2026: 4.595 títulos, 1.333 no funil) */
if (P.titulos.length < 4000 || fr.length < 1000) throw new Error('Poucos dados: ' + P.titulos.length + ' titulos, ' + fr.length + ' no funil');
const semLoja = registros.filter((r) => r.categoria_veiculo === 'Não cadastrado').length;
if (registros.length >= 20 && semLoja > registros.length / 2) throw new Error('Mais da metade das placas sem cadastro: o banco respondeu incompleto');

const agora = new Date(Date.now() - 180 * 60000).toISOString();
const payload = { registros: registros, totais: totais, funil: funil, cancel: cancel, meses: funil.meses, hoje: hoje, fonte: 'n8n',
  escopo: 'A vencer + Atrasados · Clientes - Serviços Prestados', fonte_omie: 'Omie → Finanças → Contas a Receber (API, n8n)',
  gerado_em: agora.slice(8, 10) + '/' + agora.slice(5, 7) + '/' + agora.slice(0, 4) + ' ' + agora.slice(11, 16) };
const MARCA = '/*__DADOS__*/';
let modelo = $('Ler Modelo').first().json.data;
if (typeof modelo !== 'string') throw new Error('modelo-painel.html nao veio como texto');
modelo = modelo.replace(/^\uFEFF/, '');
const partes = modelo.split(MARCA);
if (partes.length !== 2 || modelo.length < 80000) throw new Error('modelo-painel.html invalido: ' + modelo.length + ' caracteres, ' + (partes.length - 1) + ' marca(s)');
const html = partes[0] + JSON.stringify(payload).replace(/</g, '\\u003c') + partes[1];

const conta = {};
fr.forEach((x) => mais(conta, x.b, 1));
const buf = Buffer.from('\uFEFF' + html, 'utf8');      // BOM: sem ele o SharePoint troca os acentos
return [{
  json: { caminho: 'Acompanhamento%20financeiro/Acompanhamento%20Financeiro.html', bytes: buf.length,
    resumo: { titulos: P.titulos.length, carteira: registros.length, a_receber: totais.a_receber, funil: conta, taxas: tr.length,
      taxas_aberto: r2(tr.reduce((s, x) => s + x.aberto, 0)), sem_cadastro: semLoja,
      sem_consultor: registros.filter((r) => r.consultor === 'Sem consultor').length, carteira_comercial: cart.gerado_em || null } },
  binary: { data: { data: buf.toString('base64'), mimeType: 'text/html; charset=utf-8', fileName: 'Acompanhamento Financeiro.html', fileExtension: 'html' } }
}];
