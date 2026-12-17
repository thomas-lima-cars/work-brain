const PECAS = $('Peças do Tema').first().json;
const CSS_TEMA = PECAS.CSS_TEMA;
const LOGO_EXTENSA = PECAS.LOGO_EXTENSA;
const LOGO_CURTA = PECAS.LOGO_CURTA;
let DADOS = null;
let origemDados = 'Cruzar Resultados';
try { DADOS = $('Cruzar Resultados').first().json.dados; } catch (e) { DADOS = null; }
if (!DADOS) {
  origemDados = 'Ler Dados Guardados';
  try { DADOS = $('Ler Dados Guardados').first().json.dados; } catch (e) { DADOS = null; }
}
if (!DADOS || !Array.isArray(DADOS.linhas) || !Array.isArray(DADOS.eventos)) throw new Error(origemDados + ' não trouxe as linhas do painel');
DADOS.status_em = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).split('T').join(' ');
const STATUS_URL = '__STATUS_URL__';
const STATUS_LEITURA = '__STATUS_LEITURA__';
let manualLinhas = [];
try { manualLinhas = $('Ler Status Manual').all().map((i) => i.json); } catch (e) { manualLinhas = []; }
DADOS.manual = {};
manualLinhas.forEach((r) => {
  const pl = String((r && r.placa) || '').toUpperCase().split('-').join('').trim();
  if (pl && r.status) DADOS.manual[pl] = { st: String(r.status), em: String(r.alterado_em || ''), obs: String(r.obs || ''), quem: String(r.quem || '') };
});
const configurado = STATUS_URL.indexOf('__') !== 0 && STATUS_LEITURA.indexOf('__') !== 0;
DADOS.status_url = configurado ? STATUS_URL : '';
DADOS.status_leitura = configurado ? STATUS_LEITURA : '';
aplicaManual(DADOS);
function aplicaManual(D) {
  const PGS = ['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada'];
  const CAMPOS = ['pg', 'dp', 'da', 'dc', 'mc', 'mt', 'cp'];
  const ms = (s) => {
    const t = String(s || '');
    if (t.length < 16) return null;
    return Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1, Number(t.slice(8, 10)), Number(t.slice(11, 13)), Number(t.slice(14, 16)));
  };
  const dias = (a, b) => (a === null || b === null ? null : Math.round((b - a) / 864000) / 100);
  const fim = {};
  D.eventos.forEach((e) => { fim[e.ev] = e.d; });
  const alvo = {};
  D.linhas.forEach((l) => {
    if (l.bd) { CAMPOS.forEach((k) => { l[k] = l.bd[k]; }); delete l.bd; delete l.mn; }
    if (!l.pg) return;
    const a = alvo[l.pl];
    if (!a || fim[l.ev] > fim[a.ev] || (fim[l.ev] === fim[a.ev] && l.id > a.id)) alvo[l.pl] = l;
  });
  const M = D.manual || {};
  const fora = [];
  Object.keys(M).forEach((pl) => {
    const m = M[pl];
    if (!m || PGS.indexOf(m.st) < 0) return;
    const l = alvo[pl];
    if (!l) { fora.push(pl); return; }
    l.bd = {};
    CAMPOS.forEach((k) => { l.bd[k] = l[k]; });
    l.mn = { st: m.st, em: m.em || '', obs: m.obs || '', quem: m.quem || '' };
    if (m.st === l.bd.pg) return;
    const f = ms(fim[l.ev]);
    const base = f === null ? null : f + (l.ha !== null && l.ha !== undefined ? l.ha * 3600000 : 0);
    l.pg = m.st; l.dp = null; l.da = null; l.dc = null; l.mc = ''; l.mt = ''; l.cp = 0;
    if (m.st === 'Pago') l.dp = dias(base, ms(m.em));
    else if (m.st === 'Cancelada') {
      l.dc = dias(base, ms(m.em));
      l.mc = l.bd.mc || 'Sem motivo registrado'; l.mt = l.bd.mt || m.obs || ''; l.cp = l.bd.pg === 'Pago' ? 1 : 0;
    } else l.da = dias(base, ms(D.agora));
  });
  D.manual_fora = fora.sort();
  return D;
}
function calcula(D, F) {
  const AP = ['Aprovado', 'Aprovado na contraproposta', 'Aprovação automática', 'Aguardando o comitente',
    'Contraproposta com o comprador', 'Recusado pelo comitente', 'Contra recusada pelo comprador', 'Em andamento'];
  const PG = ['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada'];
  const MC = ['Falta de pagamento', 'Desistência do comprador', 'Pedido do comitente', 'Pedido do comercial',
    'Veículo ou documentação', 'Outro', 'Sem motivo registrado'];
  const FX = [['Até 2 dias', 0, 2], ['3 a 5 dias', 2, 5], ['6 a 10 dias', 5, 10], ['11 a 30 dias', 10, 30], ['Mais de 30 dias', 30, 1e9]];
  if (!D.evMap) {
    D.evMap = {};
    D.eventos.forEach((e) => { D.evMap[e.ev] = e; });
  }
  const E = D.evMap;
  const evOk = (ev, cm) => {
    const e = E[ev];
    return !!e && (!F.mes || e.d.slice(0, 7) === F.mes) && (!F.ev || String(ev) === F.ev) && (!F.cm || cm === F.cm);
  };
  const L = D.linhas.filter((l) => evOk(l.ev, l.cm) && (F.cn === '' || l.cn === F.cn));
  const EV = D.eventos.filter((e) => evOk(e.ev, e.cm));
  const conta = (lista, f) => lista.filter(f).length;
  const soma = (lista, f) => lista.filter(f).reduce((s, l) => s + (l.vl || 0), 0);
  const mediana = (arr) => {
    const a = arr.filter((x) => x !== null && x !== undefined).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  };
  const aprovado = (l) => l.ap === 'Aprovado' || l.ap === 'Aprovado na contraproposta' || l.ap === 'Aprovação automática';
  const aberto = (l) => l.pg === 'Aguardando pagamento' || l.pg === 'Em confirmação';
  const A = L.filter(aprovado);
  const semBaixa = (l) => D.sem_baixa.indexOf(l.cm) >= 0;
  const kpi = {
    lance: L.length, eventos: Object.keys(EV.reduce((o, e) => { o[e.ev] = 1; return o; }, {})).length,
    sem_lance: F.cn === '' ? EV.reduce((s, e) => s + e.sl, 0) : null,
    aprovados: A.length, aguardando: conta(L, (l) => l.ap === 'Aguardando o comitente'),
    recusados: conta(L, (l) => l.ap === 'Recusado pelo comitente'),
    horas_aprovar: mediana(L.map((l) => l.ha)),
    pagos: conta(A, (l) => l.pg === 'Pago'), valor_pago: soma(A, (l) => l.pg === 'Pago'),
    abertos: conta(A, aberto), valor_aberto: soma(A, aberto),
    abertos_sem_baixa: conta(A, (l) => aberto(l) && semBaixa(l)),
    dias_pagar: mediana(A.map((l) => l.dp)),
    canceladas: conta(A, (l) => l.pg === 'Cancelada'), valor_cancelado: soma(A, (l) => l.pg === 'Cancelada'),
    canc_depois_pago: conta(A, (l) => l.cp === 1), valor_aprovado: soma(A, () => true)
  };
  const naoCanc = A.filter((l) => l.pg !== 'Cancelada');
  const funil = [['Com lance', L.length], ['Aprovados', A.length], ['Não cancelados', naoCanc.length],
    ['Pagos', naoCanc.filter((l) => l.pg === 'Pago').length]];
  const cm = {};
  L.forEach((l) => {
    const o = cm[l.cm] = cm[l.cm] || { cm: l.cm, n: 0, ap: {}, pg: {}, vendas: 0, ha: [], dp: [], da: [] };
    o.n++; o.ap[l.ap] = (o.ap[l.ap] || 0) + 1;
    if (l.ha !== null) o.ha.push(l.ha);
    if (l.pg) {
      o.vendas++; o.pg[l.pg] = (o.pg[l.pg] || 0) + 1;
      if (l.dp !== null) o.dp.push(l.dp);
      if (l.da !== null) o.da.push(l.da);
    }
  });
  const porCm = Object.keys(cm).map((k) => {
    const o = cm[k];
    o.aprovados = (o.ap['Aprovado'] || 0) + (o.ap['Aprovado na contraproposta'] || 0) + (o.ap['Aprovação automática'] || 0);
    o.med_ha = mediana(o.ha); o.med_dp = mediana(o.dp); o.med_da = mediana(o.da);
    o.sem_baixa = D.sem_baixa.indexOf(k) >= 0;
    delete o.ha; delete o.dp; delete o.da;
    return o;
  }).sort((a, b) => b.n - a.n || (a.cm < b.cm ? -1 : 1));
  const ab = A.filter(aberto);
  const faixas = FX.map((f) => {
    const ls = ab.filter((l) => l.da !== null && l.da > f[1] && l.da <= f[2] || (f[1] === 0 && l.da !== null && l.da <= 0));
    return { fx: f[0], n: ls.length, valor: ls.reduce((s, l) => s + (l.vl || 0), 0), sem_baixa: ls.filter(semBaixa).length };
  });
  const C = A.filter((l) => l.pg === 'Cancelada');
  const motivos = MC.map((m) => {
    const ls = C.filter((l) => l.mc === m);
    const ex = {};
    ls.forEach((l) => { if (l.mt) ex[l.mt] = (ex[l.mt] || 0) + 1; });
    const exemplos = Object.keys(ex).sort((a, b) => ex[b] - ex[a]).slice(0, 4).map((t) => [t, ex[t]]);
    return { mc: m, n: ls.length, valor: ls.reduce((s, l) => s + (l.vl || 0), 0), dias: mediana(ls.map((l) => l.dc)), exemplos: exemplos };
  }).filter((m) => m.n > 0).sort((a, b) => b.n - a.n);
  const co = {};
  A.forEach((l) => {
    const o = co[l.cn] = co[l.cn] || { cn: l.cn, vendas: 0, valor: 0, pagos: 0, abertos: 0, canceladas: 0 };
    o.vendas++; o.valor += l.vl || 0;
    if (l.pg === 'Pago') o.pagos++; else if (l.pg === 'Cancelada') o.canceladas++; else o.abertos++;
  });
  const porCons = Object.keys(co).map((k) => co[k]).sort((a, b) => (a.cn === '') - (b.cn === '') || b.vendas - a.vendas || b.valor - a.valor);
  return { linhas: L, kpi: kpi, funil: funil, porCm: porCm, faixas: faixas, motivos: motivos, porCons: porCons, AP: AP, PG: PG, MC: MC };
}
function APP(D) {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).split('&').join('&amp;').split('<').join('&lt;')
    .split('>').join('&gt;').split('"').join('&quot;');
  const nf = (n, casas) => {
    const c = casas || 0; const neg = n < 0;
    const fixo = Math.abs(n).toFixed(c).split('.');
    let int = fixo[0]; let out = '';
    while (int.length > 3) { out = '.' + int.slice(-3) + out; int = int.slice(0, -3); }
    return (neg ? '-' : '') + int + out + (c ? ',' + fixo[1] : '');
  };
  const pc = (x) => nf(100 * x, 1) + '%';
  const pcDe = (a, b) => (b ? pc(a / b) : '—');
  const brl = (n) => (n === null || n === undefined ? '—' : 'R$ ' + nf(n));
  const brlc = (n) => (n === null || n === undefined ? '' : nf(n, 2));
  const dataBr = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '');
  const dataHoraBr = (s) => (s ? dataBr(s) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '');
  const cnpjFmt = (c) => (c && c.length === 14 ? c.slice(0, 2) + '.' + c.slice(2, 5) + '.' + c.slice(5, 8) + '/' + c.slice(8, 12) + '-' + c.slice(12) : c || '');
  const placaFmt = (p) => (p && p.length === 7 ? p.slice(0, 3) + '-' + p.slice(3) : p || '');
  const nomeCons = (c) => c || 'Sem consultor';
  const tempoH = (h) => (h === null || h === undefined ? '—' : h < 0 ? 'antes do fim' : h < 48 ? nf(h, 0) + ' h' : nf(h / 24, 1) + ' dias');
  const tempoD = (d) => (d === null || d === undefined ? '—' : d < 1 ? 'no mesmo dia' : nf(d, d < 10 ? 1 : 0) + (d < 2 ? ' dia' : ' dias'));
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const mesNome = (m) => MESES[Number(m.slice(5, 7)) - 1] + '/' + m.slice(2, 4);
  const CL_AP = { 'Aprovado': 'a-apr', 'Aprovado na contraproposta': 'a-con', 'Aprovação automática': 'a-aut', 'Aguardando o comitente': 'a-agu',
    'Contraproposta com o comprador': 'a-cco', 'Recusado pelo comitente': 'a-rec', 'Contra recusada pelo comprador': 'a-crc', 'Em andamento': 'a-and' };
  const CL_PG = { 'Pago': 'p-pag', 'Em confirmação': 'p-con', 'Aguardando pagamento': 'p-agu', 'Cancelada': 'p-can' };
  const F = { cm: '', mes: '', ev: '', cn: '' };
  const T = { ap: '', pg: '', mc: '' };
  let R = null; let ordem = { k: 'd', dir: -1 }; let busca = ''; let mostra = 100;
  const EV = {};
  D.eventos.forEach((e) => { EV[e.ev] = e; });
  D.manual = D.manual || {};
  aplicaManual(D);
  const unicos = (lista, f) => Object.keys(lista.reduce((o, l) => { o[f(l)] = 1; return o; }, {}));
  $('#f-cm').innerHTML = '<option value="">Todos os comitentes</option>' +
    unicos(D.eventos, (e) => e.cm).sort().map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
  $('#f-mes').innerHTML = '<option value="">Últimos ' + D.janela_dias + ' dias</option>' +
    unicos(D.eventos, (e) => e.d.slice(0, 7)).sort().reverse().map((m) => '<option value="' + m + '">' + mesNome(m) + '</option>').join('');
  function opcoesEvento() {
    const es = D.eventos.filter((e) => (!F.cm || e.cm === F.cm) && (!F.mes || e.d.slice(0, 7) === F.mes));
    const vis = {};
    const ls = es.filter((e) => { if (vis[e.ev]) return false; vis[e.ev] = 1; return true; })
      .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.ev - a.ev));
    if (F.ev && !vis[F.ev]) F.ev = '';
    $('#f-ev').innerHTML = '<option value="">Todos os eventos</option>' + ls.map((e) =>
      '<option value="' + e.ev + '"' + (String(e.ev) === F.ev ? ' selected' : '') + '>' + dataBr(e.d).slice(0, 5) + ' · ' + esc(e.en) + '</option>').join('');
  }
  opcoesEvento();
  $('#f-cn').innerHTML = '<option value="">Todos os consultores</option>' +
    unicos(D.linhas.filter((l) => l.rz || l.cj), (l) => l.cn).sort((a, b) => (a === '') - (b === '') || (a < b ? -1 : 1))
      .map((c) => '<option value="' + esc(c) + '">' + esc(nomeCons(c)) + '</option>').join('');
  $('#f-cn').value = '';
  $('#f-cm').addEventListener('change', (e) => { F.cm = e.target.value; opcoesEvento(); mostra = 100; render(); });
  $('#f-mes').addEventListener('change', (e) => { F.mes = e.target.value; opcoesEvento(); mostra = 100; render(); });
  $('#f-ev').addEventListener('change', (e) => { F.ev = e.target.value; mostra = 100; render(); });
  $('#f-cn').addEventListener('change', (e) => { F.cn = e.target.value; mostra = 100; render(); });
  [['#t-ap', 'ap'], ['#t-pg', 'pg'], ['#t-mc', 'mc']].forEach((p) => {
    $(p[0]).addEventListener('change', (ev) => { T[p[1]] = ev.target.value; mostra = 100; tabela(); });
  });
  const dica = $('#dica-g');
  function mostraDica(alvo, html) {
    dica.innerHTML = html; dica.hidden = false;
    const r = alvo.getBoundingClientRect(); const w = dica.offsetWidth;
    let x = r.left + r.width / 2 - w / 2; x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
    let y = r.top - dica.offsetHeight - 8; if (y < 8) y = r.bottom + 8;
    dica.style.left = x + 'px'; dica.style.top = y + 'px';
  }
  ['mouseover', 'focusin'].forEach((t) => document.addEventListener(t, (ev) => {
    const a = ev.target.closest ? ev.target.closest('[data-dica]') : null;
    if (a) mostraDica(a, a.getAttribute('data-dica'));
  }));
  ['mouseout', 'focusout'].forEach((t) => document.addEventListener(t, (ev) => {
    const a = ev.target.closest ? ev.target.closest('[data-dica]') : null;
    if (a) dica.hidden = true;
  }));
  window.addEventListener('scroll', () => { dica.hidden = true; }, { passive: true });
  function funil(alvo, etapas) {
    const W = 640; const COL_ROT = 130; const COL_PC = 60; const FW = W - COL_ROT - COL_PC - 16;
    const ALT_F = 34; const VAO = 18; const v0 = etapas[0][1] || 0; const MIN_F = 3 * 7.4 + 16;
    const larg = etapas.map((f) => MIN_F + (FW - MIN_F) * (v0 ? f[1] / v0 : 0));
    const H = etapas.length * ALT_F + (etapas.length - 1) * VAO; const c = COL_ROT + 8 + FW / 2;
    let s = '<svg class="graf funil-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Funil do lance ao pagamento">';
    etapas.forEach((f, i) => {
      const y = i * (ALT_F + VAO); const meio = y + ALT_F / 2 + 4.5;
      const wt = larg[i]; const wb = i < etapas.length - 1 ? larg[i + 1] : Math.max(MIN_F, larg[i] * 0.94);
      const pts = [[c - wt / 2, y], [c + wt / 2, y], [c + wb / 2, y + ALT_F], [c - wb / 2, y + ALT_F]]
        .map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      const pcTot = v0 ? pc(f[1] / v0) : '—'; const ant = i > 0 ? etapas[i - 1][1] : null; const tn = nf(f[1]);
      const cabe = Math.min(wt, wb) >= tn.length * 7.4 + 14;
      s += '<text class="f-rot" x="0" y="' + meio + '">' + esc(f[0]) + '</text>' +
        '<polygon class="f-forma" points="' + pts + '" tabindex="0" data-dica="' +
        esc('<b>' + esc(f[0]) + '</b><br>' + tn + ' veículos · ' + pcTot + ' dos com lance' +
          (i ? '<br>' + (ant ? pc(f[1] / ant) : '—') + ' da etapa anterior' : '')) + '"/>' +
        (cabe ? '<text class="f-txt" x="' + c + '" y="' + meio + '" text-anchor="middle">' + tn + '</text>'
          : '<text class="f-txt" x="' + (c + Math.max(wt, wb) / 2 + 6).toFixed(1) + '" y="' + meio + '">' + tn + '</text>') +
        '<text class="f-pc" x="' + W + '" y="' + meio + '" text-anchor="end">' + pcTot + '</text>';
      if (i < etapas.length - 1) {
        s += '<text class="f-conv" x="' + c + '" y="' + (y + ALT_F + VAO / 2 + 4) + '" text-anchor="middle">↓ ' +
          (etapas[i][1] ? pc(etapas[i + 1][1] / etapas[i][1]) : '—') + '</text>';
      }
    });
    alvo.innerHTML = s + '</svg>';
  }
  function pilhas(alvo, lista, cats, cls, chave, total, dicaExtra, valorTxt) {
    const ls = lista.filter((x) => x[total] > 0);
    alvo.innerHTML = ls.map((x) => {
      const seg = cats.map((k) => (x[chave][k] ? '<i class="' + cls[k] + '" style="width:' + (100 * x[chave][k] / x[total]).toFixed(2) + '%"></i>' : '')).join('');
      const d = '<b>' + esc(x.cm) + '</b><br>' + cats.filter((k) => x[chave][k]).map((k) => '<span class="amostra ' + cls[k] + '"></span>' + k + ': ' +
        nf(x[chave][k]) + ' (' + pc(x[chave][k] / x[total]) + ')').join('<br>') + dicaExtra(x);
      return '<li tabindex="0" data-dica="' + esc(d) + '"><span class="nome">' + esc(x.cm) + (x.sem_baixa && chave === 'pg' ? ' <span class="tag atencao mini">sem baixa</span>' : '') +
        '<span class="sub dim">' + nf(x[total]) + (chave === 'pg' ? (x[total] === 1 ? ' venda' : ' vendas') : ' com lance') + '</span>' +
        '</span><span class="pilha">' + seg + '</span><span class="val num">' + valorTxt(x) + '</span></li>';
    }).join('') || '<li class="dim">Nenhum veículo neste recorte.</li>';
  }
  function barras(alvo, itens, vazio) {
    const max = Math.max(1, ...itens.map((x) => x.n));
    alvo.innerHTML = itens.map((x, i) => '<li tabindex="0" data-dica="' + esc(x.dica) + '">' +
      '<span class="pos num">' + (x.pos === false ? '' : i + 1) + '</span><span><span class="nome">' + esc(x.nome) + '</span>' +
      '<span class="barra">' + (x.segs || [['', x.n]]).map((s) => '<i class="' + s[0] + '" style="width:' + (100 * s[1] / max).toFixed(1) + '%"></i>').join('') +
      '</span></span><span class="val num">' + nf(x.n) + '<span class="sub dim">' + esc(x.sub) + '</span></span></li>').join('') ||
      '<li class="dim">' + vazio + '</li>';
  }
  const COLS = [
    { k: 'd', t: 'Evento', v: (x) => EV[x.ev].d + ' ' + x.cm + ' ' + x.ev },
    { k: 'pl', t: 'Veículo', v: (x) => x.pl },
    { k: 'rz', t: 'Comprador', v: (x) => (x.rz || '').toLowerCase() },
    { k: 'vl', t: 'Oferta vencedora', n: true, v: (x) => x.vl || 0 },
    { k: 'ap', t: 'Aprovação', v: (x) => x.ap },
    { k: 'pg', t: 'Pagamento', v: (x) => x.pg || '~' },
    { k: 'mc', t: 'Cancelamento', v: (x) => x.mc || '~' },
    { k: 'cn', t: 'Consultor', v: (x) => (x.cn || '~') }
  ];
  const casa = (x) => (!T.ap || x.ap === T.ap) && (!T.pg || (T.pg === 'Sem venda' ? !x.pg : T.pg === 'Status manual' ? !!x.mn : x.pg === T.pg)) &&
    (!T.mc || x.mc === T.mc) &&
    (!busca || [x.pl, x.ve, x.rz, x.cj, EV[x.ev].en, x.cm, x.id, x.an, x.mt, nomeCons(x.cn), x.mn ? x.mn.obs + ' ' + x.mn.quem : '']
      .join(' ').toLowerCase().indexOf(busca) >= 0);
  function filtradas() {
    const c = COLS.find((x) => x.k === ordem.k);
    return R.linhas.filter(casa).slice().sort((a, b) => {
      const va = c.v(a); const vb = c.v(b);
      return (va < vb ? -1 : va > vb ? 1 : a.id - b.id) * ordem.dir;
    });
  }
  const ST = { 1: 'Ativo', 2: 'Aguardando pagamento', 3: 'Aguardando confirmação de pagamento', 7: 'Vendido', 8: 'Suspenso',
    9: 'Em análise do comprador', 13: 'Em análise do vendedor', 14: 'Vendedor rejeitou', 15: 'Comprador rejeitou', 18: 'Venda cancelada' };
  function pagamentoCel(x) {
    if (!x.pg) return '<span class="dim">—</span>';
    let sub = '';
    if (x.pg === 'Pago') sub = x.dp !== null ? 'em ' + tempoD(x.dp) : 'sem data de pagamento';
    else if (x.pg === 'Cancelada') sub = x.cp ? 'depois de paga' : x.dc !== null ? 'em ' + tempoD(x.dc) : '';
    else sub = x.da !== null ? 'há ' + tempoD(x.da) : '';
    if (x.mn) {
      const d = '<b>Status manual</b><br>' + esc(x.mn.st) + ' · ' + esc(dataHoraBr(x.mn.em)) + (x.mn.quem ? ' · ' + esc(x.mn.quem) : '') +
        (x.mn.obs ? '<br>' + esc(x.mn.obs) : '') + '<br>No banco: ' + esc(x.bd.pg);
      return '<span class="tag ' + CL_PG[x.pg] + '" tabindex="0" data-dica="' + esc(d) + '">' + esc(x.pg) + '</span>' +
        '<span class="tag mini manual">manual</span><span class="sub dim">' + esc(sub ? sub + ' · ' : '') + 'banco: ' + esc(x.bd.pg) + '</span>';
    }
    return '<span class="tag ' + CL_PG[x.pg] + '">' + esc(x.pg) + '</span><span class="sub dim">' + esc(sub) + '</span>';
  }
  function tabela() {
    const ls = filtradas();
    $('#n-tab').textContent = nf(ls.length) + (ls.length === 1 ? ' negociação' : ' negociações');
    $('#t-cab').innerHTML = '<tr>' + COLS.map((c) => '<th' + (c.n ? ' class="n"' : '') + '><button class="ord' + (ordem.k === c.k ? ' at' : '') +
      '" type="button" data-k="' + c.k + '">' + esc(c.t) + '<span class="seta-ord">' + (ordem.k === c.k ? (ordem.dir > 0 ? '▲' : '▼') : '') +
      '</span></button></th>').join('') + '</tr>';
    $('#t-corpo').innerHTML = ls.slice(0, mostra).map((x) => {
      const e = EV[x.ev];
      return '<tr><td><span class="forte sem-quebra">' + esc(x.cm) + '</span><span class="sub dim">' + dataBr(e.d).slice(0, 5) + ' · ' + esc(e.en) + '</span></td>' +
        '<td class="sem-quebra' + (D.status_url && x.pg ? ' pl-clic" data-pl="' + esc(x.pl) + '" title="Lançar o status de pagamento desta placa' : '') + '">' +
        '<span class="forte">' + esc(placaFmt(x.pl)) + '</span><span class="sub dim">' + esc(x.ve) + '</span>' +
        '<span class="sub dim">anúncio ' + x.an + '</span></td>' +
        '<td><span>' + esc(x.rz || '—') + '</span><span class="sub dim">' + esc(cnpjFmt(x.cj)) + '</span></td>' +
        '<td class="n">' + brl(x.vl) + '</td>' +
        '<td><span class="tag ' + CL_AP[x.ap] + '">' + esc(x.ap) + '</span><span class="sub dim">' +
        esc(x.ha !== null ? 'em ' + tempoH(x.ha) : (ST[x.st] || '')) + '</span></td>' +
        '<td>' + pagamentoCel(x) + '</td>' +
        '<td>' + (x.mc ? '<span>' + esc(x.mc) + '</span><span class="sub dim">' + esc(x.mt) + '</span>' : '<span class="dim">—</span>') + '</td>' +
        '<td class="sem-quebra">' + (x.rz || x.cj ? esc(nomeCons(x.cn)) : '<span class="dim">—</span>') + '</td></tr>';
    }).join('') || '<tr><td colspan="' + COLS.length + '" class="dim">Nenhuma negociação neste recorte.</td></tr>';
    const resta = ls.length - mostra;
    $('#mais').hidden = resta <= 0;
    $('#mais').textContent = 'Mostrar mais ' + nf(Math.min(100, resta)) + ' de ' + nf(resta);
  }
  $('#t-cab').addEventListener('click', (ev) => {
    const b = ev.target.closest ? ev.target.closest('button[data-k]') : null;
    if (!b) return;
    const k = b.getAttribute('data-k'); const c = COLS.find((x) => x.k === k);
    if (ordem.k === k) ordem.dir = -ordem.dir; else ordem = { k: k, dir: c.n ? -1 : 1 };
    tabela();
  });
  $('#busca').addEventListener('input', (ev) => { busca = ev.target.value.trim().toLowerCase(); mostra = 100; tabela(); });
  $('#mais').addEventListener('click', () => { mostra += 100; tabela(); });
  $('#exporta').addEventListener('click', () => {
    const cab = ['Comitente', 'Data do evento', 'Evento', 'Negociação', 'Anúncio', 'Placa', 'Veículo', 'Comprador', 'CNPJ', 'Consultor',
      'Oferta vencedora', 'Status no sistema', 'Aprovação', 'Horas até aprovar', 'Pagamento', 'Dias até pagar', 'Dias em aberto',
      'Dias até cancelar', 'Cancelada depois de paga', 'Motivo do cancelamento', 'Motivo registrado',
      'Pagamento no banco', 'Status manual em', 'Status manual por', 'Observação do status manual'];
    const q = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return s.indexOf(';') >= 0 || s.indexOf('"') >= 0 || s.indexOf(String.fromCharCode(10)) >= 0 ? '"' + s.split('"').join('""') + '"' : s;
    };
    const dec = (n) => (n === null || n === undefined ? '' : nf(n, 1));
    const ls = filtradas();
    const out = [cab.map(q).join(';')].concat(ls.map((x) => [x.cm, dataHoraBr(EV[x.ev].d), EV[x.ev].en, x.id, x.an, placaFmt(x.pl), x.ve,
      x.rz, cnpjFmt(x.cj), x.rz || x.cj ? nomeCons(x.cn) : '', brlc(x.vl), ST[x.st] || x.st, x.ap, dec(x.ha), x.pg, dec(x.dp), dec(x.da),
      dec(x.dc), x.pg === 'Cancelada' ? (x.cp ? 'Sim' : 'Não') : '', x.mc, x.mt,
      x.mn ? x.bd.pg : x.pg, x.mn ? dataHoraBr(x.mn.em) : '', x.mn ? x.mn.quem : '', x.mn ? x.mn.obs : ''].map(q).join(';')));
    const url = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + out.join(String.fromCharCode(13, 10))], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'resultados-comitentes-' + D.agora.slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const VOLTA = 'Voltar ao banco';
  const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const normPlaca = (s) => String(s || '').toUpperCase().split('').filter((c) => LETRAS.indexOf(c) >= 0).join('');
  const guarda = (k, v) => { try { localStorage.setItem('painel-resultados-' + k, v); } catch (e) { return; } };
  const lembra = (k) => { try { return localStorage.getItem('painel-resultados-' + k) || ''; } catch (e) { return ''; } };
  function vendaDa(pl) {
    let a = null;
    D.linhas.forEach((l) => {
      const pg = l.bd ? l.bd.pg : l.pg;
      if (!pg || l.pl !== pl) return;
      const d = EV[l.ev].d; const da = a ? EV[a.ev].d : '';
      if (!a || d > da || (d === da && l.id > a.id)) a = l;
    });
    return a;
  }
  function mensagem(t, tipo) { const m = $('#m-msg'); m.textContent = t; m.className = 'sub man-msg ' + (tipo || ''); }
  function fonte(t) { $('#m-fonte').textContent = t; }
  function atual() {
    const n = Object.keys(D.manual).length - (D.manual_fora || []).length;
    $('#n-man').textContent = nf(n) + (n === 1 ? ' placa manual' : ' placas manuais');
    const pl = normPlaca($('#m-placa').value);
    const el = $('#m-atual');
    if (pl.length < 7) { el.innerHTML = ''; return; }
    const l = vendaDa(pl);
    if (!l) { el.innerHTML = '<span class="neg">Placa sem venda aprovada no painel.</span>'; return; }
    el.innerHTML = '<b>' + esc(placaFmt(pl)) + '</b> · ' + esc(l.ve) + ' · ' + esc(l.cm) + ', ' + dataBr(EV[l.ev].d).slice(0, 5) +
      ' · no banco: <b>' + esc(l.bd ? l.bd.pg : l.pg) + '</b>' +
      (l.mn ? ' · manual: <b>' + esc(l.mn.st) + '</b> em ' + esc(dataHoraBr(l.mn.em)) + (l.mn.quem ? ' por ' + esc(l.mn.quem) : '') : '');
  }
  function aplicaERedesenha() { aplicaManual(D); render(); atual(); }
  function lerN8n() {
    fonte('Lendo os status manuais no n8n…');
    fetch(D.status_url + '?k=' + encodeURIComponent(D.status_leitura), { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (!j || j.ok !== true || !j.status) throw new Error('sem ok');
        D.manual = j.status; aplicaERedesenha();
        fonte('Lidos do n8n às ' + String(j.lido_em || '').slice(11, 16) +
          (D.manual_fora.length ? ' · sem venda no painel: ' + D.manual_fora.map(placaFmt).join(', ') : ''));
      })
      .catch(() => fonte('n8n fora do alcance: valem os status manuais do arquivo, de ' + dataHoraBr(D.agora) + '.'));
  }
  if (D.status_url) {
    $('#man').hidden = false;
    $('#m-quem').value = lembra('quem');
    $('#m-placa').addEventListener('input', atual);
    $('#m-reler').addEventListener('click', lerN8n);
    $('#t-corpo').addEventListener('click', (ev) => {
      const td = ev.target.closest ? ev.target.closest('td[data-pl]') : null;
      if (!td) return;
      $('#m-placa').value = placaFmt(td.getAttribute('data-pl')); atual(); mensagem('');
      $('#man').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#m-st').focus();
    });
    $('#m-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const pl = normPlaca($('#m-placa').value); const st = $('#m-st').value;
      const quem = $('#m-quem').value.trim(); const chave = $('#m-chave').value; const obs = $('#m-obs').value.trim();
      if (!vendaDa(pl)) { mensagem('Placa sem venda aprovada no painel.', 'neg'); return; }
      if (st === VOLTA && !D.manual[pl]) { mensagem('Esta placa não tem status manual: já vale o banco.', 'neg'); return; }
      if (quem.length < 2) { mensagem('Escreva seu nome.', 'neg'); $('#m-quem').focus(); return; }
      if (!chave) { mensagem('Falta a chave de edição.', 'neg'); $('#m-chave').focus(); return; }
      const corpo = new URLSearchParams();
      corpo.append('chave', chave); corpo.append('placa', pl); corpo.append('status', st); corpo.append('obs', obs); corpo.append('quem', quem);
      $('#m-salva').disabled = true; mensagem('Gravando no n8n…');
      fetch(D.status_url, { method: 'POST', body: corpo })
        .then((r) => r.text())
        .then((t) => {
          let j = null;
          try { j = JSON.parse(t); } catch (e) { j = null; }
          if (!j || j.ok !== true) {
            throw new Error(j && j.message === 'Webhook call received' ? 'Chave de edição errada: o n8n não gravou.' : 'O n8n recusou o pedido (nada foi gravado).');
          }
          if (j.removido) delete D.manual[j.placa];
          else D.manual[j.placa] = { st: j.status, em: j.em, obs: j.obs, quem: j.quem };
          guarda('quem', quem); $('#m-obs').value = '';
          aplicaERedesenha();
          mensagem(j.removido ? placaFmt(j.placa) + ' voltou ao status do banco.' : 'Gravado: ' + placaFmt(j.placa) + ' · ' + j.status + ' · ' + dataHoraBr(j.em) + '.', 'pos');
        })
        .catch((e) => mensagem(e && e.message && e.message.indexOf('n8n') >= 0 ? e.message : 'Sem resposta do n8n (rede fora ou o navegador bloqueou).', 'neg'))
        .then(() => { $('#m-salva').disabled = false; });
    });
  }
  function kpiPe(el, pares) {
    el.innerHTML = pares.map((p) => '<div><dt>' + esc(p[0]) + '</dt><dd class="num">' + p[1] + '</dd></div>').join('');
  }
  function render() {
    R = calcula(D, F);
    const k = R.kpi;
    $('#k-lance').textContent = nf(k.lance);
    kpiPe($('#p-lance'), [['Eventos', nf(k.eventos)], ['Sem lance', k.sem_lance === null ? '—' : nf(k.sem_lance)]]);
    $('#k-aprov').textContent = pcDe(k.aprovados, k.lance);
    kpiPe($('#p-aprov'), [['Aguardando o comitente', nf(k.aguardando)], ['Tempo mediano', tempoH(k.horas_aprovar)]]);
    $('#k-pago').textContent = nf(k.pagos);
    kpiPe($('#p-pago'), [['Em aberto', nf(k.abertos)], ['Valor em aberto', brl(k.valor_aberto)]]);
    $('#k-canc').textContent = pcDe(k.canceladas, k.aprovados);
    kpiPe($('#p-canc'), [['Canceladas', nf(k.canceladas)], ['Valor cancelado', brl(k.valor_cancelado)]]);
    $('#n-funil').textContent = nf(k.lance) + ' com lance';
    funil($('#funil'), R.funil);
    $('#n-ap').textContent = nf(k.aprovados) + ' aprovados';
    pilhas($('#l-ap'), R.porCm, R.AP, CL_AP, 'ap', 'n', (x) => '<br>Aprovados: ' + nf(x.aprovados) + ' de ' + nf(x.n) + ' com lance (' + pc(x.aprovados / x.n) + ')' +
      '<br>Tempo mediano de aprovação: ' + tempoH(x.med_ha), (x) => pc(x.aprovados / x.n));
    const vend = R.porCm.filter((x) => x.vendas > 0);
    $('#n-pg').textContent = nf(k.aprovados) + ' aprovados';
    pilhas($('#l-pg'), vend, R.PG, CL_PG, 'pg', 'vendas', (x) => '<br>Mediana até pagar: ' + tempoD(x.med_dp) +
      (x.med_da !== null ? '<br>Mediana em aberto: ' + tempoD(x.med_da) : '') +
      (x.sem_baixa ? '<br><b>Sem baixa de pagamento no sistema</b>: as vendas ficam em aberto mesmo pagas.' : ''),
      (x) => pc((x.pg['Pago'] || 0) / x.vendas));
    $('#n-ab').textContent = nf(k.abertos) + ' em aberto';
    barras($('#l-ab'), R.faixas.map((f) => ({ nome: f.fx, n: f.n, pos: false, sub: brl(f.valor),
      segs: [['p-agu', f.n - f.sem_baixa], ['p-sb', f.sem_baixa]],
      dica: '<b>' + f.fx + ' desde a aprovação</b><br>' + nf(f.n) + ' vendas · ' + brl(f.valor) +
        (f.sem_baixa ? '<br>' + nf(f.sem_baixa) + ' de comitente sem baixa de pagamento no sistema' : '') })), 'Nenhuma venda em aberto.');
    $('#n-mc').textContent = nf(k.canceladas) + ' canceladas';
    barras($('#l-mc'), R.motivos.map((m) => ({ nome: m.mc, n: m.n, sub: brl(m.valor), segs: [['p-can', m.n]],
      dica: '<b>' + esc(m.mc) + '</b><br>' + nf(m.n) + ' vendas · ' + brl(m.valor) + ' · ' + pcDe(m.n, k.canceladas) + ' das canceladas' +
        '<br>Mediana até cancelar: ' + tempoD(m.dias) +
        (m.exemplos.length ? '<br>' + m.exemplos.map((e) => '“' + esc(e[0]) + '” ' + nf(e[1])).join('<br>') : '') })), 'Nenhuma venda cancelada.');
    $('#n-cons').textContent = nf(k.aprovados) + ' vendas';
    barras($('#l-cons'), R.porCons.map((x) => ({ nome: nomeCons(x.cn), n: x.vendas, sub: brl(x.valor),
      segs: [['p-pag', x.pagos], ['p-agu', x.abertos], ['p-can', x.canceladas]],
      dica: '<b>' + esc(nomeCons(x.cn)) + '</b><br>' + nf(x.vendas) + ' vendas · ' + brl(x.valor) + '<br>Pagas: ' + nf(x.pagos) +
        ' · Em aberto: ' + nf(x.abertos) + ' · Canceladas: ' + nf(x.canceladas) })), 'Nenhuma venda neste recorte.');
    tabela();
  }
  const ICO = {
    claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    escuro: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>'
  };
  function tema(t) {
    document.documentElement.dataset.tema = t;
    const alvo = t === 'escuro' ? 'claro' : 'escuro'; const b = $('#b-tema');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[alvo] + '</svg>';
    b.setAttribute('aria-label', 'Mudar para o tema ' + alvo); b.setAttribute('title', 'Tema ' + alvo);
  }
  tema(document.documentElement.dataset.tema || 'escuro');
  $('#b-tema').addEventListener('click', () => tema(document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'));
  const datas = D.eventos.map((e) => e.d).sort();
  $('#sub').textContent = nf(unicos(D.eventos, (e) => e.cm).length) + ' comitentes · eventos encerrados de ' +
    dataBr(datas[0]).slice(0, 5) + ' a ' + dataBr(datas[datas.length - 1]);
  $('#gloss-lista').innerHTML = D.glossario.map((g) => '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>').join('');
  $('#gloss-n').textContent = D.glossario.length + ' termos';
  $('#gerado').textContent = dataHoraBr(D.agora) +
    (D.status_em && D.status_em.slice(0, 13) !== D.agora.slice(0, 13) ? ' · status manual de ' + dataHoraBr(D.status_em) : '');
  $('#carteira').textContent = dataHoraBr(D.carteira_em);
  $('#avisos').textContent = D.avisos.length ? ' · ' + D.avisos.join(' ') : '';
  render();
  if (D.status_url) { atual(); lerN8n(); }
}
DADOS.glossario = [
  ['Recorte', 'As negociações dos eventos encerrados nos últimos ' + DADOS.janela_dias + ' dias, de todos os comitentes (a loja que anuncia), ' +
    'sem lojas e eventos de teste. Tudo vem do banco da plataforma Cars2You.'],
  ['Com lance', 'Negociação que recebeu oferta: vendida, cancelada depois de vendida, em análise do comitente ou do comprador, ' +
    'recusada pelo comitente ou pelo comprador. Sem lance é a que terminou sem oferta; só aparece contada.'],
  ['Aprovado', 'O comitente aprovou a oferta vencedora no sistema (há hora de aprovação).'],
  ['Aprovado na contraproposta', 'A venda saiu depois de contraproposta: o comitente pediu outro valor e o comprador aceitou, ou o ' +
    'comprador contrapropôs e o comitente aceitou.'],
  ['Aprovação automática', 'A venda fechou sem análise do comitente, porque a oferta atingiu o valor mínimo de venda (VMV). É como o Itaú vende.'],
  ['Aguardando o comitente', 'A negociação está em análise do vendedor: o comitente ainda não respondeu.'],
  ['Contraproposta com o comprador', 'O comitente fez contraproposta e o comprador ainda não respondeu.'],
  ['Recusado pelo comitente', 'O comitente rejeitou a oferta (ou a contraproposta do comprador).'],
  ['Contra recusada pelo comprador', 'O comitente fez contraproposta e o comprador recusou ou deixou passar.'],
  ['Aprovação', 'Aprovados (as três formas) sobre os com lance.'],
  ['Tempo de aprovação', 'Do fim do evento até a hora em que o comitente aprovou, em horas (mediana). Recusa não tem hora no sistema.'],
  ['Pagamento', 'Das vendas aprovadas. Pago: pagamento confirmado. Em confirmação: o comprador mandou o comprovante. Aguardando ' +
    'pagamento: venda fechada, sem pagamento. Cancelada: a venda caiu depois de fechada.'],
  ['Sem baixa', 'Comitente que não confirma pagamento no sistema: 20 vendas ou mais encerradas há mais de 15 dias e nenhuma paga. As ' +
    'vendas dele ficam em aberto mesmo depois de pagas, e o tempo em aberto não é atraso.'],
  ['Em aberto', 'Vendas aguardando pagamento ou em confirmação, contadas desde a aprovação.'],
  ['Cancelamento', 'Canceladas sobre as vendas aprovadas. Depois de paga: a venda tinha pagamento confirmado e caiu.'],
  ['Motivo do cancelamento', 'O motivo que a operação registra ao cancelar, agrupado por palavra: Falta de pagamento, Desistência do ' +
    'comprador, Pedido do comitente, Pedido do comercial, Veículo ou documentação, Outro. O texto original fica na tabela e no CSV.'],
  ['Consultor', 'Responsável pela loja compradora na carteira comercial (pelo CNPJ; sem CNPJ, pela razão social).'],
  ['Exportar CSV', 'Baixa as linhas da tabela no recorte atual. Só funciona com o HTML salvo no computador e aberto no navegador.'],
  ['Status manual', 'Status de pagamento lançado à mão pela placa (cartão Status de pagamento manual, ou clique na placa da tabela). Vale ' +
    'por cima do banco na venda aprovada mais recente da placa e entra em todas as contas; placa sem lançamento segue o banco. ' +
    'Voltar ao banco apaga o lançamento. Gravar pede o nome e a chave de edição. O painel lê os lançamentos no n8n ao abrir; sem ' +
    'acesso ao n8n, valem os da hora em que o arquivo foi gerado. Como o CSV, só funciona com o HTML salvo e aberto no navegador.']
];
const ICONE = {
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  martelo: '<path d="M14 4l6 6"/><path d="M11 7l6 6"/><path d="M12.5 5.5l-6 6 3 3 6-6"/><path d="M8 13l-5 5 2 2 5-5"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5"/><path d="M12 6v2M12 16v2"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  funil: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7"/><path d="M18 14a6 6 0 013.5 6"/>',
  tabela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
  gloss: '<path d="M4 19V5a2 2 0 012-2h13v18H6a2 2 0 01-2-2z"/><path d="M4 19a2 2 0 012-2h13"/>',
  baixar: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>'
};
const chip = (k) => '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONE[k] + '</svg></span>';
const topoCartao = (ic, tit, idN) => '<div class="cartao-topo">' + chip(ic) + '<h2>' + tit + '</h2>' +
  (idN ? '<span class="dir"><span class="tag" id="' + idN + '">—</span></span>' : '') + '</div>';
const kpiCartao = (ic, rot, id) => '<article class="cartao"><div class="cartao-topo">' + chip(ic) + '<span class="kpi-rot">' + rot +
  '</span></div><p class="kpi-val num" id="k-' + id + '">—</p><dl class="kpi-pe" id="p-' + id + '"></dl></article>';
const CSS_PAINEL = [
  '[hidden]{display:none!important}',
  '.topo-acoes select.ctrl{width:160px;text-overflow:ellipsis}@media (min-width:1101px){.topo-acoes{flex-wrap:nowrap}}',
  '.marca svg.logo{fill:#3A4552}[data-tema="escuro"] .marca svg.logo{fill:#FFFFFF}',
  ':root{--a-apr:#0E7C5A;--a-con:#A05F00;--a-aut:#5FA88A;--a-agu:#2F63C9;--a-cco:#7A6BC0;--a-rec:#C2452D;--a-crc:#8E4A5A;--a-and:#AEB6C0;--p-sb:#9DB3DC}',
  '[data-tema="escuro"]{--a-apr:#2EA878;--a-con:#BE9028;--a-aut:#86D2B0;--a-agu:#487DEA;--a-cco:#A99BE6;--a-rec:#E0705A;--a-crc:#C98A92;--a-and:rgba(255,255,255,.26);--p-sb:rgba(72,125,234,.38)}',
  '.a-apr,.p-pag{background:var(--a-apr)}.a-con{background:var(--a-con)}.a-aut{background:var(--a-aut)}.a-agu,.p-agu{background:var(--a-agu)}',
  '.a-cco,.p-con{background:var(--a-cco)}.a-rec,.p-can{background:var(--a-rec)}.a-crc{background:var(--a-crc)}.a-and{background:var(--a-and)}.p-sb{background:var(--p-sb)}',
  '.tag.a-apr,.tag.a-con,.tag.a-aut,.tag.a-agu,.tag.a-cco,.tag.a-rec,.tag.a-crc,.tag.a-and,.tag.p-pag,.tag.p-con,.tag.p-agu,.tag.p-can{color:var(--texto)}',
  '.tag.a-apr,.tag.p-pag{background:color-mix(in srgb,var(--a-apr) 22%,transparent)}',
  '.tag.a-con{background:color-mix(in srgb,var(--a-con) 22%,transparent)}.tag.a-aut{background:color-mix(in srgb,var(--a-aut) 26%,transparent)}',
  '.tag.a-agu,.tag.p-agu{background:color-mix(in srgb,var(--a-agu) 22%,transparent)}.tag.a-cco,.tag.p-con{background:color-mix(in srgb,var(--a-cco) 24%,transparent)}',
  '.tag.a-rec,.tag.p-can{background:color-mix(in srgb,var(--a-rec) 22%,transparent)}.tag.a-crc{background:color-mix(in srgb,var(--a-crc) 24%,transparent)}',
  '.tag.a-and{background:color-mix(in srgb,var(--a-and) 35%,transparent)}.tag.mini{font-size:10px;padding:1px 6px;vertical-align:1px}',
  '#dica-g{position:fixed;z-index:40;width:max-content;max-width:min(360px,92vw);background:var(--superficie);',
  'color:var(--texto);border:1px solid var(--borda-forte);border-radius:var(--r-p);box-shadow:var(--sombra);',
  'padding:8px 10px;font-size:12px;line-height:1.5;pointer-events:none;font-variant-numeric:tabular-nums}',
  '.legenda{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--texto-2);margin:-4px 0 12px}',
  '.amostra{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}',
  '.g2 > .cartao{min-width:0}.g2e{display:grid;gap:var(--gap);grid-template-columns:1fr 1fr}@media (max-width:1100px){.g2e{grid-template-columns:1fr}}',
  '.c-flex{display:flex;flex-direction:column}',
  '.funil-g{flex:1;display:flex;justify-content:center;align-items:center}.funil-svg{max-width:640px}',
  '.funil-svg .f-rot{fill:var(--texto);font-size:13px;font-weight:600}',
  '.funil-svg .f-pc{fill:var(--texto);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}',
  '.funil-svg .f-forma{fill:color-mix(in srgb,var(--acento-cheio) 20%,transparent);stroke:color-mix(in srgb,var(--acento-cheio) 45%,transparent);stroke-width:1;stroke-linejoin:round}',
  '.funil-svg .f-forma:hover,.funil-svg .f-forma:focus{fill:color-mix(in srgb,var(--acento-cheio) 30%,transparent);outline:none}',
  '[data-tema="escuro"] .funil-svg .f-forma{fill:rgba(255,255,255,.09);stroke:rgba(255,255,255,.20)}',
  '[data-tema="escuro"] .funil-svg .f-forma:hover,[data-tema="escuro"] .funil-svg .f-forma:focus{fill:rgba(255,255,255,.15)}',
  '.funil-svg .f-txt{fill:var(--texto);font-size:13px;font-weight:650;font-variant-numeric:tabular-nums;pointer-events:none}',
  '.funil-svg .f-conv{fill:var(--texto-3);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}',
  '.ev{list-style:none;margin:0;padding:0 4px 0 0;display:grid;gap:10px;max-height:460px;overflow:auto}',
  '.ev li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) 52px;gap:12px;align-items:center;border-radius:6px}',
  '.ev li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.ev .nome{font-size:12.5px;line-height:1.3}',
  '.ev .pilha{display:flex;height:12px;border-radius:4px;overflow:hidden;background:var(--acento-veu)}',
  '.ev .pilha i{display:block;height:100%}.ev .val{font-weight:700;font-size:13px;text-align:right}',
  '.rank li{border-radius:6px}.rank li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.rank .barra{display:flex}.rank .barra i{border-radius:0}',
  '.rank .barra .p-pag{background:var(--a-apr)}.rank .barra .p-agu{background:var(--a-agu)}.rank .barra .p-can{background:var(--a-rec)}.rank .barra .p-sb{background:var(--p-sb)}',
  '.rank .val{text-align:right}.rank.alto{max-height:420px;overflow:auto;padding-right:4px}',
  '.barra-tab{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:-2px 0 12px}',
  '.barra-tab input{flex:1;min-width:220px}.barra-tab select{min-width:170px}',
  '.botao{display:inline-flex;align-items:center;gap:6px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;',
  'padding:7px 12px;border-radius:var(--r-p);border:1px solid var(--borda-forte);background:var(--superficie-2);color:var(--texto)}',
  '.botao:hover{border-color:var(--acento)}.botao svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
  '.rolo.alto{max-height:680px;overflow:auto}',
  'table.dens thead th{text-align:center;position:sticky;top:0;background:var(--superficie);z-index:1}',
  'table.dens td{vertical-align:top;text-align:left}table.dens td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
  'table.dens th.n{white-space:nowrap}table.dens .forte{font-weight:700}table.dens td.sem-quebra{white-space:nowrap}',
  'button.ord{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;display:inline-flex;gap:4px;align-items:center;white-space:nowrap}',
  'button.ord.at{color:var(--texto)}button.ord:focus-visible{outline:2px solid var(--acento);outline-offset:2px}',
  '.seta-ord{font-size:9px;min-width:8px}.dim{color:var(--texto-3)}.sub{display:block;font-size:11px;margin-top:2px}',
  '.tag[data-dica]{cursor:help}.mais{margin-top:12px}',
  '.tag.manual{margin-left:6px;background:transparent;border:1px dashed var(--borda-forte);color:var(--texto-2)}',
  'td.pl-clic{cursor:pointer}td.pl-clic:hover .forte{text-decoration:underline;text-decoration-style:dotted}',
  '.man-form{display:grid;gap:10px;grid-template-columns:140px 200px minmax(180px,1fr) 170px 170px auto;align-items:end}',
  '.man-form label{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--texto-2);font-weight:600}',
  '.man-form .ctrl{width:100%}.man-form .botao{height:36px;justify-content:center}.man-form .botao:disabled{opacity:.55;cursor:wait}',
  '@media (max-width:1100px){.man-form{grid-template-columns:1fr 1fr}}',
  '.man-info{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:10px}.man-info .sub{margin:0}',
  '.man-msg.pos{color:var(--positivo)}.man-msg.neg,.man-info .neg{color:var(--negativo)}'
].join('');
const legenda = (pares) => '<div class="legenda">' + pares.map((o) => '<span><span class="amostra ' + o[0] + '"></span>' + o[1] + '</span>').join('') + '</div>';
const opcoes = (lista) => lista.map((o) => '<option value="' + o + '">' + o + '</option>').join('');
const AP_LEG = [['a-apr', 'Aprovado'], ['a-con', 'Aprovado na contraproposta'], ['a-aut', 'Aprovação automática'], ['a-agu', 'Aguardando o comitente'],
  ['a-cco', 'Contraproposta com o comprador'], ['a-rec', 'Recusado pelo comitente'], ['a-crc', 'Contra recusada pelo comprador'], ['a-and', 'Em andamento']];
const PG_LEG = [['p-pag', 'Pago'], ['p-con', 'Em confirmação'], ['p-agu', 'Aguardando pagamento'], ['p-can', 'Cancelada']];
const dadosJs = JSON.stringify(DADOS).split('<').join(String.fromCharCode(92) + 'u003c');
const html = '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Painel de Resultados · Comitentes</title><style>' + CSS_TEMA + CSS_PAINEL + '</style></head><body>' +
  '<header class="topo"><div class="topo-in">' +
  '<span class="marca">' + LOGO_EXTENSA + LOGO_CURTA + '</span>' +
  '<div class="topo-tit"><h1>Painel de Resultados</h1><p class="sub" id="sub"></p></div>' +
  '<div class="topo-acoes">' +
  '<select class="ctrl" id="f-cm" aria-label="Comitente"></select>' +
  '<select class="ctrl" id="f-mes" aria-label="Mês do fim do evento"></select>' +
  '<select class="ctrl" id="f-ev" aria-label="Evento"></select>' +
  '<select class="ctrl" id="f-cn" aria-label="Consultor"></select>' +
  '<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button>' +
  '</div></div></header><div id="dica-g" hidden></div>' +
  '<main class="area">' +
  '<section class="g4" aria-label="Indicadores">' +
  kpiCartao('martelo', 'Veículos com lance', 'lance') + kpiCartao('ok', 'Aprovação do comitente', 'aprov') +
  kpiCartao('moeda', 'Vendas pagas', 'pago') + kpiCartao('x', 'Cancelamento', 'canc') +
  '</section>' +
  '<section class="g2e">' +
  '<article class="cartao">' + topoCartao('ok', 'Aprovação por comitente', 'n-ap') + legenda(AP_LEG) + '<ul class="ev" id="l-ap"></ul></article>' +
  '<article class="cartao c-flex">' + topoCartao('funil', 'Do lance ao pagamento', 'n-funil') + '<div class="funil-g" id="funil"></div></article>' +
  '</section>' +
  '<section class="g2e">' +
  '<article class="cartao">' + topoCartao('moeda', 'Pagamento por comitente', 'n-pg') + legenda(PG_LEG) + '<ul class="ev" id="l-pg"></ul></article>' +
  '<article class="cartao">' + topoCartao('relogio', 'Em aberto há quanto tempo', 'n-ab') +
  legenda([['p-agu', 'Aguardando ou em confirmação'], ['p-sb', 'Comitente sem baixa']]) + '<ol class="rank" id="l-ab"></ol></article>' +
  '</section>' +
  '<section class="g2e">' +
  '<article class="cartao">' + topoCartao('x', 'Motivos do cancelamento', 'n-mc') + '<ol class="rank alto" id="l-mc"></ol></article>' +
  '<article class="cartao">' + topoCartao('gente', 'Vendas por consultor', 'n-cons') +
  legenda([['p-pag', 'Pagas'], ['p-agu', 'Em aberto'], ['p-can', 'Canceladas']]) + '<ol class="rank alto" id="l-cons"></ol></article>' +
  '</section>' +
  '<section class="cartao" id="man" hidden>' + topoCartao('moeda', 'Status de pagamento manual', 'n-man') +
  '<form class="man-form" id="m-form" autocomplete="off">' +
  '<label>Placa<input class="ctrl" id="m-placa" maxlength="8" placeholder="ABC-1D23" spellcheck="false"></label>' +
  '<label>Status<select class="ctrl" id="m-st">' + opcoes(['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada', 'Voltar ao banco']) + '</select></label>' +
  '<label>Observação<input class="ctrl" id="m-obs" maxlength="200" placeholder="Opcional: comprovante, combinado…"></label>' +
  '<label>Seu nome<input class="ctrl" id="m-quem" maxlength="60"></label>' +
  '<label>Chave de edição<input class="ctrl" id="m-chave" type="password" autocomplete="off"></label>' +
  '<button class="botao" id="m-salva" type="submit">Salvar</button></form>' +
  '<div class="man-info"><span class="sub" id="m-atual"></span><span class="sub man-msg" id="m-msg" role="status"></span></div>' +
  '<div class="man-info"><span class="sub dim" id="m-fonte"></span>' +
  '<button class="botao mini-b" id="m-reler" type="button">Reler do n8n</button></div>' +
  '</section>' +
  '<section class="cartao">' + topoCartao('tabela', 'Negociações', 'n-tab') +
  '<div class="barra-tab"><input class="ctrl" id="busca" type="search" placeholder="Buscar placa, veículo, comprador, CNPJ, evento, anúncio, motivo…" aria-label="Buscar">' +
  '<select class="ctrl" id="t-ap" aria-label="Aprovação"><option value="">Toda aprovação</option>' + opcoes(AP_LEG.map((x) => x[1])) + '</select>' +
  '<select class="ctrl" id="t-pg" aria-label="Pagamento"><option value="">Todo pagamento</option>' +
  opcoes(['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada', 'Sem venda', 'Status manual']) + '</select>' +
  '<select class="ctrl" id="t-mc" aria-label="Motivo do cancelamento"><option value="">Todo motivo</option>' +
  opcoes(['Falta de pagamento', 'Desistência do comprador', 'Pedido do comitente', 'Pedido do comercial', 'Veículo ou documentação', 'Outro',
    'Sem motivo registrado']) + '</select>' +
  '<button class="botao" id="exporta" type="button" data-dica="<b>Para baixar o CSV</b>, salve este HTML no computador ' +
  '(no SharePoint, Baixar; ou Ctrl+S) e abra o arquivo salvo no navegador."><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.baixar + '</svg>Exportar CSV</button></div>' +
  '<div class="rolo alto"><table class="dens"><thead id="t-cab"></thead><tbody id="t-corpo"></tbody></table></div>' +
  '<button class="botao mais" id="mais" type="button" hidden></button>' +
  '</section>' +
  '<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
  '<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span>' +
  '</summary><dl id="gloss-lista"></dl></details>' +
  '<p class="rodape">Atualizado em <span id="gerado">—</span> · banco da plataforma Cars2You · ' +
  'carteira comercial de <span id="carteira">—</span><span id="avisos"></span></p>' +
  '</main><script>' + aplicaManual.toString() + calcula.toString() + APP.toString() + 'APP(' + dadosJs + ');</script></body></html>';
const todos = calcula(DADOS, { cm: '', mes: '', ev: '', cn: '' });
delete DADOS.evMap;
const resumo = { agora: DADOS.agora, origem: origemDados, status_em: DADOS.status_em, negociacoes: DADOS.linhas.length, kpi: todos.kpi, funil: todos.funil,
  por_comitente: todos.porCm, faixas: todos.faixas, motivos: todos.motivos.map((m) => [m.mc, m.n, m.valor]),
  sem_baixa: DADOS.sem_baixa, avisos: DADOS.avisos, bytes_html: html.length, bytes_sem_dados: html.length - dadosJs.length,
  manual: { lancados: Object.keys(DADOS.manual).length, aplicados: DADOS.linhas.filter((l) => l.mn).length, fora: DADOS.manual_fora,
    configurado: !!DADOS.status_url } };
if (CSS_TEMA.length < 5000) throw new Error('CSS do tema nao injetado (rode _aplica-modelo.js)');
if (LOGO_EXTENSA.indexOf('<svg') !== 0 || LOGO_CURTA.indexOf('<svg') !== 0) throw new Error('logos nao injetadas (rode _aplica-modelo.js)');
return [{ json: { html: html, resumo: resumo } }];
