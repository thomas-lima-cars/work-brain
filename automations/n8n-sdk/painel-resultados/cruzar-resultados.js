/* ══════════════════════════════════════════════════════════════════════
   NÓ "Cruzar Resultados" — Painel de Resultados (só o banco, desde 16/12)

   Entra:  $('Montar Consultas') + $('MCP Consultas')  eventos e negociações com lance
           $('Ler Carteira')      o carteira-comercial.json (consultor por CNPJ)
   Sai:    UM item: { dados, resumo }   dados é o que o Montar Painel desenha

   dados.eventos: uma linha por (evento, comitente)   ev d en cm n sl lance
   dados.linhas:  uma linha por negociação com lance  id an ev cm pl ve rz cj cn vl st ap ha pg dp da mc mt cp tx tv sg
   tx = taxa do comprador na transação, tv = a do comitente (null se não há); sg = segmento pela categoria do veículo (pesados = Trucks2you)

   ─── APROVAÇÃO DO COMITENTE (minha, 16/12, pelo banco; dominios.md) ─────
   Aprovado                          venda (2, 3, 7) ou venda cancelada (18) com hora de aprovação (seller_at)
   Aprovado na contraproposta        idem, com contraproposta lançada (offers.counter_proposal) ou situação 4
   Aprovação automática              venda sem seller_at (a oferta passou do VMV e a negociação não pedia
                                     análise do vendedor: o Itaú inteiro, parte do C6)
   Aguardando o comitente            13 Em análise do vendedor
   Contraproposta com o comprador    9 Em análise do comprador
   Recusado pelo comitente           14 Vendedor rejeitou
   Contra recusada pelo comprador    15 Comprador rejeitou
   Em andamento                      1 ou 8 com oferta vencedora
   Tempo de aprovação: seller_at − fim do evento, em horas (as duas em hora de Brasília).

   ─── PAGAMENTO (das aprovadas; minha, 16/12) ─────────────────────────────
   transactions.situation, medido em 16/12 nos eventos desde 01/09: 1 = em aberto (com 2 e 3),
   2 = paga (com 7), 3 = cancelada (com 18).
   Cancelada             negociação 18, transação 3 ou com canceled_at
   Pago                  negociação 7, transação 2 ou com payment_confirmed_at
   Em confirmação        negociação 3
   Aguardando pagamento  negociação 2
   Dias até pagar = pagamento confirmado − aprovação; dias em aberto = agora − aprovação.
   Comitente sem baixa de pagamento: 20 vendas ou mais com o evento encerrado há mais de 15 dias e
   nenhuma paga (a LM, 16/12). Vai em dados.sem_baixa e o painel avisa no cartão de pagamento.

   ─── MOTIVO DO CANCELAMENTO (minha, 16/12) ───────────────────────────────
   transactions.cancellation_reason: uma lista fixa do sistema mais "Outro: <texto livre>".
   Agrupado por palavra, nesta ordem: Falta de pagamento do cliente · Pedido do comercial · Pedido do
   comitente · Desistência do comprador · Veículo ou documentação · Outros · Sem motivo.
   ══════════════════════════════════════════════════════════════════════ */

/* NORMNOME:INICIO — cópia idêntica da carteira-comercial/tratar-carteira.js (prova-local.js confere) */
function normNome(s) {
  var t = String(s === null || s === undefined ? '' : s).toUpperCase();
  var de = 'AAAAAAACEEEEIIIINOOOOOOUUUUY';
  var pa = 'ÀÁÂÃÄÅĀÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝ';
  var fora = '';
  for (var i = 0; i < t.length; i++) {
    var p = pa.indexOf(t.charAt(i));
    fora += p >= 0 ? de.charAt(p) : t.charAt(i);
  }
  /* classes negadas em vez de \s e \D: este arquivo e transcrito a mao pro
     n8n como string JSON, e barra invertida e onde o projeto mais erra —
     ha ate um teto de 4 nele, conferido pelo prova-local. */
  fora = fora.replace(/[^A-Z0-9]+/g, ' ');
  /* sufixo societario e ruido de razao social: some dos dois lados ou de
     nenhum. `LT` esta na lista porque a planilha corta a razao social em
     45 caracteres e "LTDA" chega pela metade. */
  fora = ' ' + fora + ' ';
  var lixo = ['LTDA', 'LTD', 'LT', 'ME', 'EPP', 'EIRELI', 'SA', 'S A', 'CIA'];
  for (var j = 0; j < lixo.length; j++) {
    fora = fora.split(' ' + lixo[j] + ' ').join(' ');
  }
  return fora.replace(/[ ]+/g, ' ').trim();
}
/* NORMNOME:FIM */

/* ── 1. ingestão: cada pacote conferido contra o seu total ──────────── */
const pedidos = $('Montar Consultas').all().map((i) => i.json);
const respostas = $('MCP Consultas').all();
if (respostas.length !== pedidos.length) {
  throw new Error('MCP Consultas devolveu ' + respostas.length + ' respostas para ' + pedidos.length + ' consultas.');
}
const pacotes = {};
pedidos.forEach((p, i) => {
  const r = respostas[i] ? respostas[i].json : null;
  const sc = r ? (r.structuredContent || r) : null;
  if (!sc || !sc.rows || !sc.columns) throw new Error('A consulta ' + p.queryName + ' nao voltou do MCP: ' + JSON.stringify(r).slice(0, 400));
  const row = sc.rows[0] || [];
  const total = Number(row[sc.columns.indexOf('total')]);
  let linhas = row[sc.columns.indexOf('linhas')];
  if (typeof linhas === 'string') linhas = JSON.parse(linhas);
  if (linhas === null || linhas === undefined) linhas = [];
  if (!Number.isFinite(total) || linhas.length !== total) {
    throw new Error('Pacote incompleto em ' + p.queryName + ': o banco contou ' + total + ' e chegaram ' + linhas.length);
  }
  const fam = p.queryName.split('_')[0];
  const lista = pacotes[fam] = pacotes[fam] || [];
  linhas.forEach((arr) => {
    if (arr.length !== p.cols.length) throw new Error(p.queryName + ': linha com ' + arr.length + ' colunas, esperadas ' + p.cols.length);
    const o = {};
    p.cols.forEach((k, j) => { o[k] = arr[j]; });
    lista.push(o);
  });
});
const META = pedidos[0].meta;
const partesNeg = pedidos.filter((p) => p.queryName.indexOf('negs_') === 0).length;
if (!pacotes.eventos || !pacotes.eventos.length) throw new Error('Nenhum evento encerrado na janela de ' + META.janela_dias + ' dias.');
if (partesNeg !== META.partes) throw new Error('Esperadas ' + META.partes + ' partes de negociações, chegaram ' + partesNeg + '.');
const carteira = $('Ler Carteira').first().json;
if (!carteira || !carteira.cnpj || !Array.isArray(carteira.consultores)) throw new Error('Ler Carteira não trouxe o carteira-comercial.json');
const avisos = [];

/* ── 2. utilitários ──────────────────────────────────────────────────── */
const num = (x) => (x === null || x === undefined || x === '' ? null : Number(x));
const txt = (x) => (x === null || x === undefined ? '' : String(x).trim());
const dig = (x) => txt(x).replace(/[^0-9]/g, '');
/* "aaaa-mm-dd hh:mm" (Brasília) em milissegundos, sem depender do fuso de quem roda */
const ms = (s) => {
  const t = txt(s);
  if (t.length < 16) return null;
  return Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1, Number(t.slice(8, 10)), Number(t.slice(11, 13)), Number(t.slice(14, 16)));
};
const dias = (a, b) => (a === null || b === null ? null : Math.round((b - a) / 864000) / 100);
const horas = (a, b) => (a === null || b === null ? null : Math.round((b - a) / 36000) / 100);
const AGORA_MS = ms(META.agora_br);
const ST = { 1: 'Ativo', 2: 'Aguardando pagamento', 3: 'Aguardando confirmação de pagamento', 7: 'Vendido', 8: 'Suspenso',
  9: 'Em análise do comprador', 10: 'Cancelado', 11: 'Sem ofertas', 13: 'Em análise do vendedor', 14: 'Vendedor rejeitou',
  15: 'Comprador rejeitou', 18: 'Venda cancelada' };
const VENDA = [2, 3, 7, 18];

/* o nome do comitente no painel: o mesmo dono com mais de uma loja vira um nome só (dominios.md, "Comitente") */
const COMITENTE = { 9830: 'LM', 104754: 'C6', 100668: 'VWFS Leves', 36607: 'VWFS Pesados', 112882: 'Banco do Brasil',
  115264: 'Mercado Pago', 594: 'Itaú', 112757: 'Banco Toyota', 109297: 'Banco Toyota', 108442: 'Banco Toyota' };
const nomeCm = (id, nome) => COMITENTE[id] || txt(nome) || ('Loja ' + id);
const nomesCm = {};
pacotes.eventos.forEach((e) => { nomesCm[num(e.cm)] = nomeCm(num(e.cm), e.cm_nome); });

/* o banco grava "Evento Relâmpago LM - 07/12/26"; a data vai à parte, então o nome sai sem ela */
const nomeEvento = (s) => {
  const p = txt(s).split(' - ');
  const fim = p[p.length - 1];
  if (p.length > 1 && fim.length === 8 && fim.charAt(2) === '/' && fim.charAt(5) === '/') p.pop();
  return p.join(' - ');
};
const consultorDe = (cnpj, razao) => {
  let i = -1;
  if (cnpj && carteira.cnpj[cnpj] !== undefined) i = carteira.cnpj[cnpj];
  else {
    const n = normNome(razao);
    if (n && carteira.nome && carteira.nome[n] !== undefined) i = carteira.nome[n];
  }
  return i >= 0 && carteira.consultores[i] !== undefined ? txt(carteira.consultores[i]) : '';
};

const aprovacao = (n, st) => {
  if (VENDA.indexOf(st) >= 0) {
    if (Number(n.contras || 0) > 0 || num(n.sitc) === 4) return 'Aprovado na contraproposta';
    return txt(n.aprovado_em) ? 'Aprovado' : 'Aprovação automática';
  }
  if (st === 13) return 'Aguardando o comitente';
  if (st === 9) return 'Contraproposta com o comprador';
  if (st === 14) return 'Recusado pelo comitente';
  if (st === 15) return 'Contra recusada pelo comprador';
  return 'Em andamento';
};
const pagamento = (n, st) => {
  if (VENDA.indexOf(st) < 0) return '';
  const ts = num(n.t_sit);
  if (st === 18 || ts === 3 || txt(n.t_cancelada)) return 'Cancelada';
  if (st === 7 || ts === 2 || txt(n.t_pago)) return 'Pago';
  return st === 3 ? 'Em confirmação' : 'Aguardando pagamento';
};
/* sem acento e minúsculo, para agrupar o motivo por palavra */
const DE = 'àáâãäçèéêëìíîïñòóôõöùúûü';
const PARA = 'aaaaaceeeeiiiinooooouuuu';
const semAcento = (s) => {
  const t = txt(s).toLowerCase();
  let o = '';
  for (let i = 0; i < t.length; i++) { const p = DE.indexOf(t.charAt(i)); o += p >= 0 ? PARA.charAt(p) : t.charAt(i); }
  return o;
};
const tem = (s, lista) => lista.some((p) => s.indexOf(p) >= 0);
const palavras = (s) => ' ' + s.replace(/[^a-z0-9]+/g, ' ') + ' ';
const motivo = (s) => {
  const t = semAcento(s);
  if (!t) return 'Sem motivo registrado';
  const w = palavras(t);
  if (tem(t, ['fluxo financeiro', 'pag', 'prazo', 'sem recurso', 'cobranc', 'boleto', 'inadimpl', 'verba'])) return 'Falta de pagamento do cliente';
  if (tem(t, ['comercial'])) return 'Pedido do comercial';
  if (tem(t, ['solicitacao do vendedor', 'vendedor', 'banco', 'comitente', 'scania', 'toyota', 'volkswagen', 'creditas', 'mercado pago']) ||
    tem(w, [' lm ', ' c6 ', ' itau ', ' vwfs '])) return 'Pedido do comitente';
  if (tem(t, ['declin', 'desist', 'desconhec', 'arrepend', 'reconhece', 'conhecimento', 'nao responde', 'solicitou cancel',
    'equivoc', 'errad', 'nao aceitou'])) return 'Desistência do comprador';
  if (tem(t, ['laudo', 'localiza', 'veiculo', 'avaria', 'document', 'renajud', 'sinistro', 'divergen', 'placa'])) return 'Veículo ou documentação';
  return 'Outros';
};

/* ── 3. eventos (com o sem lance, só contado) ────────────────────────── */
const eventos = pacotes.eventos.map((e) => ({
  ev: num(e.ev), d: txt(e.fim), en: nomeEvento(e.nome), cm: nomesCm[num(e.cm)],
  n: Number(e.n || 0), sl: Number(e.s11 || 0), lance: Number(e.lance || 0)
}));
const fimDe = {};
eventos.forEach((e) => { fimDe[e.ev] = e.d; });

/* ── 4. uma linha por negociação com lance ───────────────────────────── */
let semComprador = 0; let conflito = 0; let semEvento = 0;
const linhas = (pacotes.negs || []).map((n) => {
  const st = num(n.st);
  const ap = aprovacao(n, st);
  const pg = pagamento(n, st);
  const ev = num(n.ev);
  if (fimDe[ev] === undefined) semEvento++;
  const fim = ms(fimDe[ev]);
  const apr = ms(n.aprovado_em);
  const pago = ms(n.t_pago);
  const canc = ms(n.t_cancelada);
  const cj0 = dig(n.cnpj);
  const cj = cj0 ? cj0.padStart(14, '0') : '';
  const rz = txt(n.loja_nome);
  if (VENDA.indexOf(st) >= 0 && !num(n.loja)) semComprador++;
  if (pg === 'Cancelada' && st !== 18) conflito++;
  return {
    id: num(n.neg), an: num(n.anuncio), ev: ev, cm: nomesCm[num(n.cm)] || nomeCm(num(n.cm), ''),
    pl: txt(n.placa).toUpperCase().split('-').join(''), ve: txt(n.veiculo), rz: rz, cj: cj, cn: rz || cj ? consultorDe(cj, rz) : '',
    vl: num(n.valor), st: st, ap: ap,
    ha: ap === 'Aprovado' || ap === 'Aprovado na contraproposta' ? horas(fim, apr) : null,
    pg: pg,
    dp: pg === 'Pago' ? dias(apr === null ? fim : apr, pago) : null,
    da: pg === 'Aguardando pagamento' || pg === 'Em confirmação' ? dias(apr === null ? fim : apr, AGORA_MS) : null,
    dc: pg === 'Cancelada' ? dias(apr === null ? fim : apr, canc) : null,
    mc: pg === 'Cancelada' ? motivo(n.t_motivo) : '',
    mt: pg === 'Cancelada' ? txt(n.t_motivo).split('Outro: ').join('') : '',
    cp: pg === 'Cancelada' && pago !== null ? 1 : 0,
    tx: pg ? num(n.t_taxa_comprador) : null, tv: pg ? num(n.t_taxa_comitente) : null, sg: n.cat === 'P' ? 'Trucks2you' : n.cat === 'L' ? 'Cars2You' : ''
  };
});
if (semEvento) throw new Error(semEvento + ' negociação(ões) de evento que não veio na consulta de eventos.');
/* comitente que não dá baixa de pagamento no sistema (a LM, medido em 16/12: nenhuma venda paga desde
   agosto): 20 vendas ou mais com o evento encerrado há mais de 15 dias e nenhuma paga */
const SEM_BAIXA_DIAS = 15;
const SEM_BAIXA_MIN = 20;
const porCm = {};
linhas.forEach((l) => {
  if (!l.pg || fimDe[l.ev] === undefined || dias(ms(fimDe[l.ev]), AGORA_MS) <= SEM_BAIXA_DIAS) return;
  const o = porCm[l.cm] = porCm[l.cm] || { n: 0, pagos: 0 };
  o.n++; if (l.pg === 'Pago') o.pagos++;
});
const semBaixa = Object.keys(porCm).filter((c) => porCm[c].n >= SEM_BAIXA_MIN && porCm[c].pagos === 0).sort();
if (semBaixa.length) avisos.push('Sem baixa de pagamento no sistema: ' + semBaixa.join(', ') + '.');
if (semComprador) avisos.push(semComprador + ' venda(s) sem loja compradora (lançadas por usuário interno).');
if (conflito) avisos.push(conflito + ' venda(s) com a transação cancelada e a negociação ainda sem o status 18.');

const dados = { agora: META.agora_br, janela_dias: META.janela_dias, carteira_em: txt(carteira.gerado_em),
  eventos: eventos, linhas: linhas, sem_baixa: semBaixa, avisos: avisos };

/* ── 5. o resumo, que as provas e a conferência leem ─────────────────── */
const conta = (lista, k) => lista.reduce((o, l) => { o[l[k]] = (o[l[k]] || 0) + 1; return o; }, {});
const vendas = linhas.filter((l) => l.pg);
const resumo = {
  agora: META.agora_br, eventos: Object.keys(fimDe).length, pares_evento_comitente: eventos.length,
  negociacoes: eventos.reduce((s, e) => s + e.n, 0), sem_lance: eventos.reduce((s, e) => s + e.sl, 0), com_lance: linhas.length,
  aprovacao: conta(linhas, 'ap'), pagamento: conta(vendas, 'pg'), motivo: conta(vendas.filter((l) => l.mc), 'mc'),
  sem_consultor: vendas.filter((l) => !l.cn).length, sem_baixa: semBaixa, avisos: avisos
};
return [{ json: { dados: dados, resumo: resumo } }];
