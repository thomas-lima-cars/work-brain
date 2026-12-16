/* ══════════════════════════════════════════════════════════════════════
   NÓ "Cruzar Respostas" — Painel de Resultados (todos os comitentes)

   Entra:  $('Juntar Respostas')  o acumulado das respostas (uma linha por anúncio, com o comitente)
           $('Montar Consultas') + $('MCP Consultas')  as negociações dos anúncios no banco
           $('Ler Carteira')      o carteira-comercial.json (consultor por CNPJ)
   Sai:    UM item: { dados, resumo }   dados é o que o Montar Painel desenha

   Uma linha por anúncio, no formato do painel:
     id cm d ev pl ch ve an fp rz cj rp ro vc ct st stn la vv pg ds cf nt cn

   ─── STATUS DE PAGAMENTO (minha, 14/12; o mesmo para todos) ───────────
   Cancelada             negociação 18, ou transação com canceled_at
   Pago                  negociação 7, ou transação com payment_confirmed_at
   Em confirmação        negociação 3
   Aguardando pagamento  negociação 2
   Sem venda             qualquer outro status

   ─── CONFERÊNCIA ───────────────────────────────────────────────────────
   LM (14/12, igual à 1ª versão): ver o README, "As regras do painel".
   Os outros (14/12):
     Aprovado     Confere se vendido ou venda cancelada; Pendente em 13 ou 9; senão Divergente
     Recusado     Divergente se vendido; Pendente em 13; senão Confere
     Sem lance    Confere em 11, 1, 8 ou 10; senão Divergente
     Aguardando   Divergente se vendido; senão Pendente
   Anúncio sem negociação = Não encontrado.

   Comprador: na LM, o do anexo (como na 1ª versão); nos outros, o do sistema (a loja da oferta
   vencedora, ou a do lance quando a vencedora é da própria loja vendedora), e o do anexo quando o
   sistema não tem. Consultor: carteira.cnpj, senão a razão social pela normNome.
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
const ac = $('Juntar Respostas').first().json.acumulado;
const pedidos = $('Montar Consultas').all().map((i) => i.json);
const respostas = $('MCP Consultas').all();
if (respostas.length !== pedidos.length) {
  throw new Error('MCP Consultas devolveu ' + respostas.length + ' respostas para ' + pedidos.length + ' consultas.');
}
const negs = [];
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
  linhas.forEach((arr) => {
    if (arr.length !== p.cols.length) throw new Error(p.queryName + ': linha com ' + arr.length + ' colunas, esperadas ' + p.cols.length);
    const o = {};
    p.cols.forEach((k, j) => { o[k] = arr[j]; });
    negs.push(o);
  });
});
const META = pedidos[0].meta;
const carteira = $('Ler Carteira').first().json;
if (!carteira || !carteira.cnpj || !Array.isArray(carteira.consultores)) throw new Error('Ler Carteira não trouxe o carteira-comercial.json');
const avisos = [];

/* ── 2. o cruzamento ─────────────────────────────────────────────────── */
const num = (x) => (x === null || x === undefined || x === '' ? null : Number(x));
const txt = (x) => (x === null || x === undefined ? '' : String(x).trim());
const dig = (x) => txt(x).replace(/[^0-9]/g, '');
const ST = { 1: 'Ativo', 2: 'Aguardando pagamento', 3: 'Aguardando confirmação de pagamento', 7: 'Vendido', 8: 'Suspenso',
  9: 'Em análise do comprador', 10: 'Cancelado', 11: 'Sem ofertas', 13: 'Em análise do vendedor', 14: 'Vendedor rejeitou',
  15: 'Comprador rejeitou', 18: 'Venda cancelada' };
const VENDA = [2, 3, 7];

const porAnuncio = {};
negs.forEach((n) => { (porAnuncio[Number(n.anuncio)] = porAnuncio[Number(n.anuncio)] || []).push(n); });
/* a negociação da resposta: a do evento da data respondida; senão a mais nova */
const escolhe = (lista, data) => {
  if (!lista || !lista.length) return null;
  const doDia = lista.filter((n) => txt(n.evento_fim).slice(0, 10) === data);
  const pool = doDia.length ? doDia : lista;
  return pool.slice().sort((a, b) => Number(b.neg) - Number(a.neg))[0];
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
const centena = (v) => Math.ceil(Math.round(v * 100) / 10000) * 100;
/* o banco grava "Evento Relâmpago LM - 07/12/26"; a data é filtro à parte, então o nome sai sem ela */
const nomeEvento = (s) => {
  const p = txt(s).split(' - ');
  const fim = p[p.length - 1];
  if (p.length > 1 && fim.length === 8 && fim.charAt(2) === '/' && fim.charAt(5) === '/') p.pop();
  return p.join(' - ');
};
const pagamento = (n, st) => {
  if (!n) return 'Sem venda';
  if (st === 18 || txt(n.t_cancelada)) return 'Cancelada';
  if (st === 7 || txt(n.t_pago)) return 'Pago';
  return st === 3 ? 'Em confirmação' : st === 2 ? 'Aguardando pagamento' : 'Sem venda';
};
/* comprador no sistema: a loja da vencedora, ou a do lance quando a vencedora é da loja vendedora */
const compradorSis = (n) => {
  if (!n) return { cj: '', rz: '' };
  const vend = num(n.loja_vendedora);
  const ehVend = num(n.loja) !== null && num(n.loja) === vend;
  const cj = dig(ehVend ? n.cnpj_comprador : n.cnpj);
  return { cj: cj ? cj.padStart(14, '0') : '', rz: txt(ehVend ? n.nome_comprador : n.loja_nome) };
};

let semNeg = 0; let compradorDifere = 0; let datasDiferem = 0; let veiculoDifere = 0;

function linhaLm(x) {
  const n = escolhe(porAnuncio[x.id], x.data);
  const st = n ? num(n.status) : null;
  const venda = VENDA.indexOf(st) >= 0;
  const sis = compradorSis(n);
  const notas = [];
  if (n && x.cnpj && sis.cj && sis.cj !== x.cnpj) {
    notas.push('Comprador no sistema: ' + sis.rz + ' (CNPJ ' + sis.cj + '), diferente do anexo.');
    compradorDifere++;
  }
  if (n && x.data && txt(n.evento_fim).slice(0, 10) !== x.data) {
    notas.push('Evento no sistema termina em ' + txt(n.evento_fim).slice(0, 10) + ', não em ' + x.data + '.');
    datasDiferem++;
  }
  let ds; let cf;
  const contras = n ? Number(n.contras || 0) : 0;
  if (!n) { ds = 'Não encontrado'; cf = 'Não encontrado'; semNeg++; } else {
    if (st === 18) ds = 'Venda cancelada';
    else if (venda) ds = x.aprov === 'CONTRA' || x.aprov_final ? 'Vendido na contraproposta' : 'Vendido';
    else if (st === 9) ds = 'Aguardando o comprador';
    else if (st === 13) ds = 'Aguardando a LM no sistema';
    else if (st === 15) ds = 'Recusado pelo comprador';
    else if (st === 14) ds = x.aprov === 'RETIRAR ANUNCIO' && !x.aprov_final ? 'Retirado' : 'Recusado pela LM';
    else ds = ST[st] || ('Status ' + st);
    const espera = st === 13 || st === 9;
    if (x.aprov_final === 'APROVADO') cf = venda || st === 18 ? 'Confere' : espera ? 'Pendente' : 'Divergente';
    else if (x.aprov_final === 'REPROVADO') cf = venda ? 'Divergente' : espera ? 'Pendente' : 'Confere';
    else if (x.aprov === 'APROVADO') cf = venda || st === 18 ? 'Confere' : st === 13 ? 'Pendente' : 'Divergente';
    else if (x.aprov === 'RETIRAR ANUNCIO') cf = venda ? 'Divergente' : st === 13 ? 'Pendente' : 'Confere';
    else cf = st === 13 ? 'Pendente' : 'Confere';
    if (cf === 'Divergente') notas.unshift('A LM respondeu ' + (x.aprov_final || x.aprov) + ' e o sistema está em "' + (ST[st] || st) + '".');
    if (cf === 'Pendente') notas.unshift('A LM já respondeu ' + (x.aprov_final || x.aprov) + ' e a negociação segue em "' + (ST[st] || st) + '".');
    if (x.aprov === 'CONTRA' && x.vcontra !== null && contras > 0 && num(n.contra_sis) !== centena(x.vcontra)) {
      cf = 'Divergente';
      notas.unshift('Contra da LM R$ ' + x.vcontra + ' (R$ ' + centena(x.vcontra) + ' na centena) e no sistema R$ ' + num(n.contra_sis) + '.');
    }
    if (x.aprov === 'CONTRA' && contras === 0 && x.resp_em) notas.push('Nenhuma contraproposta lançada no sistema.');
  }
  return {
    id: x.id, cm: 'LM', d: x.data, ev: n && txt(n.evento_nome) ? nomeEvento(n.evento_nome) : nomeEvento(x.evento), pl: x.placa,
    ch: n ? txt(n.chassi) : '', ve: x.veiculo, an: x.ano, fp: x.fipe, rz: x.razao || sis.rz, cj: x.cnpj || sis.cj,
    rp: x.rp, ro: x.ro, vc: x.vcontra, ct: '', re: x.resp_em,
    st: st, stn: n ? (ST[st] || ('Status ' + st)) : '', la: x.lance, vv: n && (venda || st === 18) ? num(n.valor) : null,
    pg: pagamento(n, st), ds: ds, cf: cf, nt: notas, cn: consultorDe(x.cnpj || sis.cj, x.razao || sis.rz)
  };
}

function linhaOutro(x) {
  const n = escolhe(porAnuncio[x.id], x.data);
  const st = n ? num(n.status) : null;
  const venda = VENDA.indexOf(st) >= 0;
  const sis = compradorSis(n);
  const notas = (x.nt || []).slice();
  if (n && x.cnpj && sis.cj && sis.cj !== x.cnpj) {
    notas.push('Comprador no arquivo: ' + (x.razao || '') + ' (CNPJ ' + x.cnpj + '), diferente do sistema.');
    compradorDifere++;
  }
  if (n && x.placa && txt(n.placa) && x.placa !== txt(n.placa).toUpperCase().split('-').join('')) {
    notas.push('Placa ' + x.placa + ' no arquivo e ' + txt(n.placa) + ' no sistema.');
    veiculoDifere++;
  }
  if (n && txt(n.chassi) && x.chassis && x.chassis.length && x.chassis.indexOf(txt(n.chassi).toUpperCase()) < 0) {
    notas.push('Chassi do sistema (' + txt(n.chassi) + ') não está no arquivo.');
    veiculoDifere++;
  }
  let ds; let cf;
  if (!n) { ds = 'Não encontrado'; cf = 'Não encontrado'; semNeg++; } else {
    if (st === 18) ds = 'Venda cancelada';
    else if (venda) ds = 'Vendido';
    else if (st === 9) ds = 'Aguardando o comprador (contraproposta)';
    else if (st === 13) ds = 'Aguardando o comitente no sistema';
    else if (st === 14) ds = 'Recusado pelo comitente';
    else if (st === 15) ds = 'Recusado pelo comprador';
    else ds = ST[st] || ('Status ' + st);
    const espera = st === 13 || st === 9;
    if (x.rp === 'Aprovado') cf = venda || st === 18 ? 'Confere' : espera ? 'Pendente' : 'Divergente';
    else if (x.rp === 'Recusado') cf = venda ? 'Divergente' : st === 13 ? 'Pendente' : 'Confere';
    else if (x.rp === 'Sem lance') cf = [11, 1, 8, 10].indexOf(st) >= 0 ? 'Confere' : 'Divergente';
    else cf = venda ? 'Divergente' : 'Pendente';
    if (cf === 'Divergente') notas.unshift('O comitente respondeu "' + x.ro + '" e o sistema está em "' + (ST[st] || st) + '".');
    else if (cf === 'Pendente') notas.unshift('Resposta "' + x.ro + '"; a negociação segue em "' + (ST[st] || st) + '".');
  }
  const d = x.data || (n ? txt(n.evento_fim).slice(0, 10) : '');
  if (n && x.data && txt(n.evento_fim).slice(0, 10) !== x.data) datasDiferem++;
  const rz = sis.rz || x.razao; const cj = sis.cj || x.cnpj;
  return {
    id: x.id, cm: x.cm, d: d, ev: n && txt(n.evento_nome) ? nomeEvento(n.evento_nome) : nomeEvento(x.evento), pl: x.placa,
    ch: x.chassi || (n ? txt(n.chassi) : ''), ve: x.veiculo, an: x.ano, fp: x.fipe, rz: rz, cj: cj,
    rp: x.rp, ro: x.ro, vc: null, ct: x.contrato || '', re: x.resp_em,
    st: st, stn: n ? (ST[st] || ('Status ' + st)) : '', la: n ? num(n.valor) : null, vv: n && (venda || st === 18) ? num(n.valor) : null,
    pg: pagamento(n, st), ds: ds, cf: cf, nt: notas, cn: consultorDe(cj, rz)
  };
}

const linhas = Object.keys(ac.r).map((k) => (ac.r[k].cm === 'LM' || !ac.r[k].cm ? linhaLm(ac.r[k]) : linhaOutro(ac.r[k])))
  .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.cm < b.cm ? -1 : a.cm > b.cm ? 1 : a.id - b.id));

if (semNeg) avisos.push(semNeg + ' anúncio(s) da resposta não existem no banco.');
if (compradorDifere) avisos.push(compradorDifere + ' comprador(es) do anexo diferente(s) do sistema.');
if (datasDiferem) avisos.push(datasDiferem + ' anúncio(s) com a data do evento diferente da do sistema.');
if (veiculoDifere) avisos.push(veiculoDifere + ' placa(s) ou chassi(s) do arquivo diferente(s) do sistema.');

/* o cartão "Respostas recebidas": por comitente, o arquivo mais novo do comitente; sem nenhum,
   o mais novo dos que nós mandamos (Sem resposta) */
const porCm = {};
(ac.arquivos || []).forEach((a) => {
  const atual = porCm[a.comitente];
  const forte = a.situacao !== 'Sem resposta';
  const atualForte = atual && atual.situacao !== 'Sem resposta';
  if (!atual || (forte && !atualForte) || (forte === atualForte && a.recebido_em >= atual.recebido_em)) porCm[a.comitente] = a;
});
const comLinha = {};
linhas.forEach((l) => { comLinha[l.cm] = 1; });
const arquivos = Object.keys(porCm).filter((k) => comLinha[k]).sort().map((k) => {
  const a = porCm[k];
  return { comitente: k, arquivo: a.arquivo, de: a.de, coluna: a.coluna, chave: a.chave, situacao: a.situacao, recebido_em: a.recebido_em };
});

const dados = { agora: META.agora_br, carteira_em: txt(carteira.gerado_em), arquivos: arquivos, linhas: linhas, avisos: avisos };

/* ── 3. o resumo, que as provas conferem ─────────────────────────────── */
const porChave = (ls, k) => ls.reduce((o, l) => { o[l[k]] = (o[l[k]] || 0) + 1; return o; }, {});
const comitentes = {};
Object.keys(porChave(linhas, 'cm')).sort().forEach((c) => {
  const L = linhas.filter((l) => l.cm === c);
  const v = L.filter((l) => VENDA.indexOf(l.st) >= 0);
  comitentes[c] = { n: L.length, resposta: porChave(L, 'rp'), vendidos: v.length, valor: v.reduce((s, l) => s + (l.vv || 0), 0),
    pagamento: porChave(L, 'pg'), conferencia: porChave(L, 'cf') };
});
const resumo = {
  agora: META.agora_br, anuncios: linhas.length, negociacoes: negs.length, comitentes: comitentes,
  conferencia: porChave(linhas, 'cf'), pagamento: porChave(linhas, 'pg'),
  sem_consultor: linhas.filter((l) => VENDA.indexOf(l.st) >= 0 && !l.cn).length, arquivos: arquivos.length, avisos: avisos
};

return [{ json: { dados: dados, resumo: resumo } }];
