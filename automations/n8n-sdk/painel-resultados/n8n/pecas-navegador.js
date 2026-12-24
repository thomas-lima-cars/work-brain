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
  const F = { cm: '', mes: '', ev: '', cn: '', ap: '', pg: '', mc: '', fx: '', et: '' };
  const SEL = { cm: '#f-cm', mes: '#f-mes', ev: '#f-ev', cn: '#f-cn', ap: '#t-ap', pg: '#t-pg', mc: '#t-mc' };
  const ROT = { cm: 'Comitente', mes: 'Mês', ev: 'Evento', cn: 'Consultor', ap: 'Aprovação', pg: 'Pagamento', mc: 'Motivo', fx: 'Em aberto', et: 'Etapa' };
  const SEM = '__sem__';
  const trava = () => (D.eu.consultor && !D.eu.pode_trocar_consultor ? D.eu.consultor : '');
  let R = null; let ordem = { k: 'd', dir: -1 }; let busca = ''; let mostra = 100;
  const EV = {};
  D.eventos.forEach((e) => { EV[e.ev] = e; });
  D.manual = D.manual || {}; D.cancel = D.cancel || {};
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
  const consultores = unicos(D.linhas.filter((l) => l.rz || l.cj), (l) => l.cn).sort((a, b) => (a === '') - (b === '') || (a < b ? -1 : 1));
  if (trava()) {
    F.cn = trava();
    $('#f-cn').innerHTML = '<option value="' + esc(F.cn) + '">' + esc(F.cn) + '</option>';
    $('#f-cn').disabled = true; $('#f-cn').title = 'Travado na sua carteira';
    $('#exporta').remove();
  } else {
    $('#f-cn').innerHTML = '<option value="">Todos os consultores</option>' + consultores
      .map((c) => '<option value="' + esc(c || SEM) + '">' + esc(nomeCons(c)) + '</option>').join('');
    if (D.eu.consultor && consultores.indexOf(D.eu.consultor) >= 0) F.cn = D.eu.consultor;
  }
  function muda(k, v) {
    if (k === 'cn' && trava()) return;
    F[k] = v;
    if (k === 'cm' || k === 'mes') opcoesEvento();
    mostra = 100;
  }
  Object.keys(SEL).forEach((k) => { $(SEL[k]).addEventListener('change', (e) => { muda(k, e.target.value); render(); }); });
  function nomeFiltro(k) {
    if (k === 'mes') return mesNome(F.mes);
    if (k === 'ev') return EV[F.ev] ? dataBr(EV[F.ev].d).slice(0, 5) + ' · ' + EV[F.ev].en : F.ev;
    if (k === 'cn') return F.cn === SEM ? nomeCons('') : F.cn;
    return F[k];
  }
  function etiquetas() {
    const at = Object.keys(F).filter((k) => F[k] && !(k === 'cn' && trava()));
    $('#ativos').innerHTML = at.length ? at.map((k) => '<button type="button" class="ativo" data-tira="' + k + '" title="Tirar este filtro">' +
      esc(ROT[k] + ': ' + nomeFiltro(k)) + ' <span aria-hidden="true">×</span></button>').join('') +
      '<button type="button" class="link" data-tira="tudo">Limpar filtros</button>' : 'Clique nos gráficos para filtrar.';
    Object.keys(SEL).forEach((k) => { $(SEL[k]).value = F[k]; });
  }
  function semOs(ks) {
    const tira = ks.filter((k) => F[k] && !(k === 'cn' && trava()));
    if (!tira.length) return R;
    const G = Object.assign({}, F);
    tira.forEach((k) => { G[k] = ''; });
    return calcula(D, G);
  }
  function atr(k, val) {
    if (!val || (k === 'cn' && trava())) return ' tabindex="0"';
    return ' role="button" tabindex="0" aria-pressed="' + (F[k] === val) + '" data-filtro="' + k + '" data-valor="' + esc(val) + '"';
  }
  const apagado = (k, val) => (F[k] && F[k] !== val && !(k === 'cn' && trava()) ? ' class="apagado"' : '');
  function cruzar(ev) {
    if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
    const a = ev.target.closest ? ev.target.closest('[data-filtro]') : null;
    if (!a) return;
    ev.preventDefault();
    const k = a.getAttribute('data-filtro'); const val = a.getAttribute('data-valor');
    const seg = ev.target.closest('[data-seg]');
    if (seg) {
      const k2 = seg.getAttribute('data-seg'); const v2 = seg.getAttribute('data-cat');
      const ja = F[k] === val && F[k2] === v2;
      muda(k, ja ? '' : val); muda(k2, ja ? '' : v2);
    } else muda(k, F[k] === val ? '' : val);
    const alvo = a.closest('[id]').id;
    render();
    const volta = Array.prototype.find.call(document.querySelectorAll('[data-filtro]'), (x) => x.getAttribute('data-filtro') === k &&
      x.getAttribute('data-valor') === val && x.closest('[id]').id === alvo);
    if (volta) volta.focus({ preventScroll: true });
  }
  ['#l-ap', '#l-pg', '#g-ap', '#g-pg', '#funil', '#l-ab', '#l-mc', '#l-cons'].forEach((s) => {
    $(s).addEventListener('click', cruzar); $(s).addEventListener('keydown', cruzar);
  });
  $('#ativos').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tira]');
    if (!b) return;
    const k = b.getAttribute('data-tira');
    (k === 'tudo' ? Object.keys(F) : [k]).forEach((x) => { if (F[x]) muda(x, ''); });
    render();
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
        '<polygon class="f-forma' + (F.et === f[0] ? ' sel' : F.et ? ' apagado' : '') + '" points="' + pts + '"' + atr('et', i ? f[0] : '') + ' aria-label="' + esc(f[0] + ': ' + tn) + '" data-dica="' +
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
    const cor = cats.indexOf(F[chave]) >= 0 ? F[chave] : '';
    alvo.innerHTML = ls.map((x) => {
      const seg = cats.map((k) => (x[chave][k] ? '<i class="' + cls[k] + (cor && cor !== k ? ' fraco' : '') + '" data-seg="' + chave + '" data-cat="' + esc(k) + '" style="width:' +
        (100 * x[chave][k] / x[total]).toFixed(2) + '%"></i>' : '')).join('');
      const d = '<b>' + esc(x.cm) + '</b><br>' + cats.filter((k) => x[chave][k]).map((k) => '<span class="amostra ' + cls[k] + '"></span>' + k + ': ' +
        nf(x[chave][k]) + ' (' + pc(x[chave][k] / x[total]) + ')').join('<br>') + dicaExtra(x);
      return '<li' + apagado('cm', x.cm) + atr('cm', x.cm) + ' data-dica="' + esc(d) + '"><span class="nome">' + esc(x.cm) + (x.sem_baixa && chave === 'pg' ? ' <span class="tag atencao mini">sem baixa</span>' : '') +
        '<span class="sub dim">' + nf(x[total]) + (chave === 'pg' ? (x[total] === 1 ? ' venda' : ' vendas') : ' com lance') + '</span>' +
        '</span><span class="pilha">' + seg + '</span><span class="val num">' + valorTxt(x) + '</span></li>';
    }).join('') || '<li class="dim">Nenhum veículo neste recorte.</li>';
  }
  function barras(alvo, itens, vazio, k) {
    const max = Math.max(1, ...itens.map((x) => x.n));
    alvo.innerHTML = itens.map((x, i) => '<li' + apagado(k, x.val) + atr(k, x.val) + ' data-dica="' + esc(x.dica) + '">' +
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
  const casa = (x) => (!busca || [x.pl, x.ve, x.rz, x.cj, EV[x.ev].en, x.cm, x.id, x.an, x.mt, nomeCons(x.cn), x.mn ? x.mn.obs + ' ' + x.mn.quem : '', x.cx ? x.cx.so + ' ' + x.cx.quem : '']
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
  const anexosTxt = (n) => nf(n) + (n === 1 ? ' anexo' : ' anexos');
  function pagamentoCel(x) {
    if (!x.pg) return '<span class="dim">—</span>';
    let sub = '';
    if (x.pg === 'Pago') sub = x.dp !== null ? 'em ' + tempoD(x.dp) : 'sem data de pagamento';
    else if (x.pg === 'Cancelada') sub = x.cp ? 'depois de paga' : x.dc !== null ? 'em ' + tempoD(x.dc) : '';
    else sub = x.da !== null ? 'há ' + tempoD(x.da) : '';
    const botao = '<button class="botao mini" type="button" data-abre="pg">Pagamento</button>';
    if (x.mn) {
      const d = '<b>Pagamento manual</b><br>' + esc(x.mn.pg) + ' · ' + esc(dataHoraBr(x.mn.em)) +
        (x.mn.quem ? ' · ' + esc(x.mn.quem) : '') + (x.mn.obs ? '<br>' + esc(x.mn.obs) : '') + '<br>No banco: ' + esc(x.bd.pg);
      return '<span class="tag ' + CL_PG[x.pg] + '" tabindex="0" data-dica="' + esc(d) + '">' + esc(x.pg) + '</span>' +
        '<span class="tag mini manual">manual</span><span class="sub dim">' + esc(sub ? sub + ' · ' : '') + 'banco: ' + esc(x.bd.pg) + '</span>' + botao;
    }
    return '<span class="tag ' + CL_PG[x.pg] + '">' + esc(x.pg) + '</span><span class="sub dim">' + esc(sub) + '</span>' + botao;
  }
  function cancelamentoCel(x) {
    if (!x.pg) return '<span class="dim">—</span>';
    const botao = '<button class="botao mini" type="button" data-abre="cx">Cancelamento</button>';
    if (!x.cx) return (x.mc ? '<span>' + esc(x.mc) + '</span><span class="sub dim">' + esc(x.mt) + '</span>' : '<span class="dim">—</span><br>') + botao;
    const c = x.cx;
    const d = '<b>Cancelamento lançado</b><br>' + esc(dataHoraBr(c.em)) + (c.quem ? ' · ' + esc(c.quem) : '') +
      (c.ds ? '<br>' + esc(c.ds.length > 200 ? c.ds.slice(0, 200) + '…' : c.ds) : '') +
      (c.ax.length ? '<br>' + c.ax.map((a) => esc(a.nome)).join('<br>') : '') + '<br>No banco: ' + esc(x.bd.pg) + (x.bd.mc ? ' · ' + esc(x.bd.mc) : '');
    return '<span tabindex="0" class="com-dica" data-dica="' + esc(d) + '">' + esc(c.mo) + '</span><span class="tag mini manual">manual</span>' +
      '<span class="sub dim">pedido em ' + esc(dataBr(c.dt)) + ' · ' + esc(c.so) + (c.ax.length ? ' · ' + anexosTxt(c.ax.length) : '') + '</span>' + botao;
  }
  function tabela() {
    const ls = filtradas();
    $('#n-tab').textContent = nf(ls.length) + (ls.length === 1 ? ' negociação' : ' negociações');
    $('#t-cab').innerHTML = '<tr>' + COLS.map((c) => '<th' + (c.n ? ' class="n"' : '') + '><button class="ord' + (ordem.k === c.k ? ' at' : '') +
      '" type="button" data-k="' + c.k + '">' + esc(c.t) + '<span class="seta-ord">' + (ordem.k === c.k ? (ordem.dir > 0 ? '▲' : '▼') : '') +
      '</span></button></th>').join('') + '</tr>';
    $('#t-corpo').innerHTML = ls.slice(0, mostra).map((x) => {
      const e = EV[x.ev];
      return '<tr data-id="' + esc(x.id) + '"><td><span class="forte sem-quebra">' + esc(x.cm) + '</span><span class="sub dim">' + dataBr(e.d).slice(0, 5) + ' · ' + esc(e.en) + '</span></td>' +
        '<td class="sem-quebra">' +
        '<span class="forte">' + esc(placaFmt(x.pl)) + '</span><span class="sub dim">' + esc(x.ve) + '</span>' +
        '<span class="sub dim">anúncio ' + x.an + '</span></td>' +
        '<td><span>' + esc(x.rz || '—') + '</span><span class="sub dim">' + esc(cnpjFmt(x.cj)) + '</span></td>' +
        '<td class="n">' + brl(x.vl) + '</td>' +
        '<td><span class="tag ' + CL_AP[x.ap] + '">' + esc(x.ap) + '</span><span class="sub dim">' +
        esc(x.ha !== null ? 'em ' + tempoH(x.ha) : (ST[x.st] || '')) + '</span></td>' +
        '<td>' + pagamentoCel(x) + '</td>' +
        '<td>' + cancelamentoCel(x) + '</td>' +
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
  if (!trava()) $('#exporta').addEventListener('click', () => {
    const cab = ['Comitente', 'Data do evento', 'Evento', 'Negociação', 'Anúncio', 'Placa', 'Veículo', 'Comprador', 'CNPJ', 'Consultor',
      'Oferta vencedora', 'Status no sistema', 'Aprovação', 'Horas até aprovar', 'Pagamento', 'Dias até pagar', 'Dias em aberto',
      'Dias até cancelar', 'Cancelada depois de paga', 'Motivo do cancelamento', 'Motivo registrado',
      'Pagamento no banco', 'Motivo no banco', 'Pagamento manual em', 'Pagamento manual por', 'Observação do pagamento manual',
      'Cancelamento: data da solicitação', 'Cancelamento: solicitante', 'Segmento', 'Valor da taxa', 'Cancelamento: descrição', 'Cancelamento: anexos',
      'Cancelamento lançado em', 'Cancelamento lançado por'];
    const q = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return s.indexOf(';') >= 0 || s.indexOf('"') >= 0 || s.indexOf(String.fromCharCode(10)) >= 0 ? '"' + s.split('"').join('""') + '"' : s;
    };
    const dec = (n) => (n === null || n === undefined ? '' : nf(n, 1));
    const ls = filtradas();
    const out = [cab.map(q).join(';')].concat(ls.map((x) => [x.cm, dataHoraBr(EV[x.ev].d), EV[x.ev].en, x.id, x.an, placaFmt(x.pl), x.ve,
      x.rz, cnpjFmt(x.cj), x.rz || x.cj ? nomeCons(x.cn) : '', brlc(x.vl), ST[x.st] || x.st, x.ap, dec(x.ha), x.pg, dec(x.dp), dec(x.da),
      dec(x.dc), x.pg === 'Cancelada' ? (x.cp ? 'Sim' : 'Não') : '', x.mc, x.mt,
      x.bd ? x.bd.pg : x.pg, x.bd ? x.bd.mc : x.mc, x.mn ? dataHoraBr(x.mn.em) : '', x.mn ? x.mn.quem : '', x.mn ? x.mn.obs : ''].concat(x.cx
      ? [dataBr(x.cx.dt), x.cx.so, x.cx.sg, brlc(x.cx.tx), x.cx.ds, x.cx.ax.map((a) => a.nome).join(', '), dataHoraBr(x.cx.em), x.cx.quem]
      : ['', '', x.sg || '', brlc(taxaBanco(x)), '', '', '', '']).map(q).join(';')));
    const url = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + out.join(String.fromCharCode(13, 10))], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'resultados-comitentes-' + D.agora.slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  let aberta = null; let tempo = null; let janela = '';
  let anexos = { ficam: [], novos: [] }; let antesCx = '';
  function veu(sim) { $('#veu').hidden = !sim; }
  function fechaJanelas() {
    if (tempo) { painelTempo(false); return; }
    if (!$('#edicao') || !podeSair()) return;
    $('#edicao').className = 'edicao'; $('#cancelar').className = 'edicao'; $('#senha').className = 'senha'; veu(false); aberta = null;
  }
  function painelTempo(abre) {
    $('#tempo').className = abre ? 'tempo aberta' : 'tempo';
    if (!abre) { tempo = null; if (aberta) $(janela === 'cx' ? '#cx-tempo' : '#ed-tempo').focus({ preventScroll: true }); }
  }
  function mudou(antes, depois) {
    if (antes === depois) return esc(depois || '—');
    return '<span class="dim">' + esc(antes || '—') + ' →</span><br>' + esc(depois || '—');
  }
  function historico() {
    const l = aberta;
    if (!l) return;
    const pedido = tempo = { neg: String(l.id) };
    const base = placaFmt(l.pl) + ' · negociação ' + l.id;
    const aviso = (t, tipo) => { $('#tp-msg').textContent = t; $('#tp-msg').className = 'msg ' + tipo; };
    $('#tp-sub').textContent = base; $('#tp-tab').hidden = true; aviso('Buscando o histórico…', 'dim');
    painelTempo(true); $('#fecha-tempo').focus({ preventScroll: true });
    fetch('./resultados-historico', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' }, body: JSON.stringify({ neg: pedido.neg })
    }).then((res) => {
      if (res.status === 401) { sairDaTela('Sua sessão terminou. Entre de novo com o seu usuário e a sua senha.', false); return null; }
      if (!res.ok) throw new Error('erro ' + res.status);
      return res.json();
    }).then((j) => {
      if (!j || tempo !== pedido) return;
      const n = j.itens.length;
      $('#tp-sub').textContent = base + ' · ' + nf(n) + (n === 1 ? ' edição' : ' edições');
      $('#tp-corpo').innerHTML = j.itens.map((h) => '<tr><td class="sem-quebra">' + esc(dataHoraBr(h.em)) + '</td><td>' + esc(h.quem || '—') +
        '</td><td class="sem-quebra">' + esc(h.acao) + '</td><td>' + mudou(h.pg_antes, h.pg) + '</td><td>' + mudou(h.mc_antes, h.mc) + '</td><td>' +
        esc(h.obs || '—') + '</td></tr>').join('');
      $('#tp-tab').hidden = !n;
      aviso(n ? '' : 'Nenhuma edição manual nesta negociação.', 'dim');
    }).catch((e) => {
      if (tempo === pedido) aviso('Não foi possível buscar o histórico (' + e.message + '). Tente de novo.', 'neg');
    });
  }
  function msgEd(t, tipo) { const m = $('#ed-msg'); m.textContent = t; m.className = 'msg' + (tipo ? ' ' + tipo : ''); }
  function bancoPg(l) { return l.bd ? l.bd.pg : l.pg; }
  function bancoMc(l) { return l.bd ? l.bd.mc : l.mc; }
  function infoLinha(rot, val) { return '<div><dt>' + esc(rot) + '</dt><dd>' + val + '</dd></div>'; }
  function motivoBanco(l) {
    const mt = l.bd ? l.bd.mt : l.mt;
    return bancoPg(l) !== 'Cancelada' ? '' : infoLinha('Motivo no banco', esc(bancoMc(l) || 'Sem motivo registrado') + (mt ? '<br><span class="dim">' + esc(mt) + '</span>' : ''));
  }
  function infoVenda(l) {
    return infoLinha('Veículo', esc(placaFmt(l.pl)) + (l.ve ? ' · ' + esc(l.ve) : '')) +
      infoLinha('Anúncio', esc(l.an) + ' · negociação ' + esc(l.id)) +
      infoLinha('Comitente', esc(l.cm)) +
      infoLinha('Comprador', esc(l.rz || '—') + (l.cj ? '<br><span class="dim">' + esc(cnpjFmt(l.cj)) + '</span>' : '')) +
      infoLinha('Consultor responsável', l.rz || l.cj ? esc(nomeCons(l.cn)) : '—') +
      infoLinha('Valor da venda', brl(l.vl)) +
      infoLinha('Evento', esc(dataBr(EV[l.ev].d)) + ' · ' + esc(EV[l.ev].en));
  }
  function envia(rota, corpo) {
    return fetch('./resultados-' + rota, {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' }, body: JSON.stringify(corpo)
    }).then((res) => res.text().then((t) => { let j = null; try { j = JSON.parse(t); } catch (x) { j = null; } return { st: res.status, j: j || {} }; }));
  }
  function gravou(j, onde) {
    if (j.registro) D[onde][String(j.neg)] = j.registro; else delete D[onde][String(j.neg)];
    aplicaManual(D); render();
    aberta = D.linhas.find((y) => String(y.id) === String(j.neg)) || aberta;
  }
  function abre(id, qual) {
    const l = D.linhas.find((x) => String(x.id) === String(id));
    if (!l || !l.pg) return;
    $('#senha').className = 'senha'; $('#edicao').className = 'edicao'; $('#cancelar').className = 'edicao';
    aberta = l; janela = qual;
    if (qual === 'cx') { msgCx(''); desenhaCancelamento(); } else { msgEd(''); desenhaJanela(); }
    $(qual === 'cx' ? '#cancelar' : '#edicao').className = 'edicao aberta'; veu(true);
    setTimeout(() => { $(qual === 'cx' ? '#cx-data' : '#ed-pg').focus(); }, 50);
  }
  function desenhaJanela() {
    const l = aberta;
    $('#ed-info').innerHTML = infoVenda(l) +
      infoLinha('Aprovação', esc(l.ap) + (l.ha !== null ? ' · em ' + esc(tempoH(l.ha)) : '')) +
      infoLinha('Status no sistema', esc(ST[l.st] || l.st)) +
      infoLinha('Pagamento no banco', esc(bancoPg(l))) + motivoBanco(l);
    $('#ed-voltar').hidden = !l.mn;
    $('#ed-pg').innerHTML = '<option value="">Do banco: ' + esc(bancoPg(l)) + '</option>' +
      R.PG.filter((p) => p !== 'Cancelada').map((p) => '<option value="' + esc(p) + '">' + esc(p) + '</option>').join('');
    $('#ed-pg').value = l.mn ? l.mn.pg : '';
    $('#ed-obs').value = l.mn ? l.mn.obs : '';
    $('#ed-aviso').hidden = !l.cx;
    const ro = !D.eu.pode_gravar;
    ['#ed-pg', '#ed-obs', '#ed-salvar', '#ed-voltar'].forEach((s) => { $(s).disabled = ro; });
    $('#ed-ro').hidden = !ro;
    $('#ed-hist').textContent = l.mn ? 'Último pagamento manual: ' + dataHoraBr(l.mn.em) + (l.mn.quem ? ' por ' + l.mn.quem : '') + '.' : '';
  }
  function grava(voltar) {
    const l = aberta;
    if (!l) return;
    const pg = voltar ? '' : $('#ed-pg').value;
    const obs = voltar ? '' : $('#ed-obs').value.trim();
    if (!pg && !l.mn) { msgEd('Nada a gravar: escolha um pagamento diferente do banco.', 'neg'); return; }
    if (obs.length > 200) { msgEd('A observação passa de 200 caracteres.', 'neg'); return; }
    ['#ed-salvar', '#ed-voltar'].forEach((s) => { $(s).disabled = true; });
    msgEd('Gravando no n8n…');
    envia('salvar', { neg: String(l.id), placa: l.pl, comitente: l.cm, pagamento: pg, obs: obs, voltar: !pg, pg_banco: bancoPg(l) })
      .then((x) => {
        const j = x.j;
        if (x.st === 200 && j.ok) {
          gravou(j, 'manual');
          if (janela === 'pg' && aberta && String(aberta.id) === String(j.neg)) {
            desenhaJanela(); msgEd(j.registro ? 'Gravado às ' + dataHoraBr(j.registro.em).slice(11) + '.' : 'Voltou ao banco.', 'pos');
          }
        } else if (x.st === 401) sairDaTela('Sua sessão terminou e nada foi gravado. Entre de novo com o seu usuário e a sua senha.', false);
        else msgEd(j.mensagem || ('O n8n não gravou (erro ' + x.st + ').'), 'neg');
      })
      .catch(() => msgEd('Sem conexão com o n8n. Nada foi gravado; tente de novo.', 'neg'))
      .then(() => { if (D.eu.pode_gravar && $('#ed-salvar')) ['#ed-salvar', '#ed-voltar'].forEach((s) => { $(s).disabled = false; }); });
  }
  const TIPOS = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'eml', 'msg'];
  const MB = 1024 * 1024;
  let gravandoCx = false;
  function msgCx(t, tipo) { const m = $('#cx-msg'); m.textContent = t; m.className = 'msg' + (tipo ? ' ' + tipo : ''); }
  const tamTxt = (n) => (n >= MB ? nf(n / MB, 1) + ' MB' : nf(Math.max(1, Math.round(n / 1024))) + ' KB');
  function lerValor(s) {
    let t = String(s || '').split('R$').join('').split(' ').join('').trim();
    if (!t) return '';
    if (t.indexOf(',') >= 0 || /^[0-9]{1,3}([.][0-9]{3})+$/.test(t)) t = t.split('.').join('').replace(',', '.');
    return /^[0-9]+([.][0-9]{1,2})?$/.test(t) ? Number(t) : NaN;
  }
  function taxaBanco(l) { return l.tx !== null && l.tx !== undefined ? l.tx : l.tv; }
  function fotoCx() {
    return JSON.stringify([['#cx-data', '#cx-so', '#cx-sg', '#cx-tx', '#cx-mo', '#cx-ds'].map((s) => $(s).value), anexos.ficam.map((a) => a.id), anexos.novos.map((a) => a.nome)]);
  }
  function podeSair() {
    if (janela !== 'cx' || $('#cancelar').className.indexOf('aberta') < 0) return true;
    if (gravandoCx) { msgCx('Gravando no n8n… espere terminar.'); return false; }
    return !D.eu.pode_gravar || fotoCx() === antesCx || window.confirm('O cancelamento tem alterações que não foram salvas. Fechar mesmo assim?');
  }
  function mostraDescricao() {
    const outros = $('#cx-mo').value === 'Outros';
    $('#cx-ds-rot').textContent = outros ? 'Descrição (obrigatória)' : 'Descrição';
    $('#cx-ds').placeholder = outros ? 'Descreva o motivo…' : 'Detalhes do pedido…';
  }
  function desenhaAnexos() {
    const ro = !D.eu.pode_gravar;
    $('#cx-lista').innerHTML = anexos.ficam.map((a) => '<li><button class="link" type="button" data-baixa="' + esc(a.id) + '">' + esc(a.nome) + '</button> <span class="dim">' +
      tamTxt(a.tam) + '</span>' + (ro ? '' : '<button class="fechar" type="button" data-tira-anexo="' + esc(a.id) + '" aria-label="Tirar ' + esc(a.nome) + '">×</button>') + '</li>').join('') +
      anexos.novos.map((a, i) => '<li><span>' + esc(a.nome) + '</span> <span class="dim">' + tamTxt(a.arq.size) + ' · novo</span>' +
        '<button class="fechar" type="button" data-tira-novo="' + i + '" aria-label="Tirar ' + esc(a.nome) + '">×</button></li>').join('');
  }
  function juntaArquivos(lista) {
    const erros = [];
    Array.prototype.forEach.call(lista, (f) => {
      const ext = f.name.indexOf('.') > 0 ? f.name.split('.').pop().toLowerCase() : '';
      const soma = anexos.novos.reduce((s, a) => s + a.arq.size, 0);
      if (TIPOS.indexOf(ext) < 0) erros.push(f.name + ': só PDF, imagem (PNG, JPG, GIF, WEBP) ou e-mail (EML, MSG).');
      else if (!f.size) erros.push(f.name + ': o arquivo está vazio.');
      else if (soma + f.size > 8 * MB) erros.push(f.name + ': os anexos novos passam de 8 MB por gravação.');
      else if (anexos.ficam.length + anexos.novos.length >= 10) erros.push(f.name + ': são até 10 anexos.');
      else anexos.novos.push({ nome: f.name, arq: f });
    });
    msgCx(erros.join(' '), 'neg'); desenhaAnexos();
  }
  function hoje() { return new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); }
  function desenhaCancelamento() {
    const l = aberta; const c = l.cx;
    $('#cx-info').innerHTML = infoVenda(l) + infoLinha('Pagamento no banco', esc(bancoPg(l))) + motivoBanco(l);
    $('#cx-mo').innerHTML = '<option value="">Escolha o motivo</option>' + R.MO.map((m) => '<option value="' + esc(m) + '">' + esc(m === 'Outros' ? 'Outros (descreva)' : m) + '</option>').join('');
    $('#cx-data').max = hoje();
    $('#cx-data').value = c ? c.dt : hoje();
    $('#cx-so').value = c ? c.so : '';
    $('#cx-sg').value = c ? c.sg : l.sg || '';
    const tx = c ? c.tx : taxaBanco(l);
    const lados = [['comprador', l.tx], ['comitente', l.tv]].filter((x) => x[1] !== null && x[1] !== undefined);
    $('#cx-tx-banco').textContent = lados.length ? 'No banco: ' + lados.map((x) => x[0] + ' R$ ' + brlc(x[1])).join(' · ') : 'Sem taxa no banco';
    $('#cx-tx').value = tx === null || tx === undefined ? '' : brlc(tx);
    $('#cx-mo').value = c ? c.mo : '';
    $('#cx-ds').value = c ? c.ds : '';
    anexos = { ficam: c ? c.ax.slice() : [], novos: [] };
    mostraDescricao(); desenhaAnexos();
    const ro = !D.eu.pode_gravar;
    ['#cx-data', '#cx-so', '#cx-sg', '#cx-tx', '#cx-mo', '#cx-ds', '#cx-arq', '#cx-salvar', '#cx-desfazer'].forEach((s) => { $(s).disabled = ro; });
    $('#cx-ro').hidden = !ro; $('#cx-solta').hidden = ro; $('#cx-desfazer').hidden = !c;
    $('#cx-salvar').textContent = c ? 'Salvar alterações' : 'Registrar cancelamento';
    $('#cx-hist').textContent = c ? 'Último lançamento: ' + dataHoraBr(c.em) + (c.quem ? ' por ' + c.quem : '') + '.' : '';
    antesCx = fotoCx();
  }
  function lerArquivo(a) {
    return new Promise((ok, erro) => {
      const l = new FileReader();
      l.onload = () => ok({ nome: a.nome, b64: String(l.result).split(',').pop() });
      l.onerror = () => erro(new Error('leitura')); l.readAsDataURL(a.arq);
    });
  }
  function mandaCancelamento(corpoP, feito) {
    gravandoCx = true;
    ['#cx-salvar', '#cx-desfazer'].forEach((s) => { $(s).disabled = true; });
    msgCx('Gravando no n8n…');
    corpoP.then((corpo) => envia('cancelar', corpo)).then((x) => {
      const j = x.j;
      gravandoCx = false;
      if (x.st === 200 && j.ok) { gravou(j, 'cancel'); desenhaCancelamento(); msgCx(feito(j), 'pos'); }
      else if (x.st === 401) sairDaTela('Sua sessão terminou e nada foi gravado. Entre de novo com o seu usuário e a sua senha.', false);
      else msgCx(j.mensagem || ('O n8n não gravou (erro ' + x.st + ').'), 'neg');
    }).catch((e) => msgCx(e && e.message === 'leitura' ? 'Não foi possível ler um dos anexos. Nada foi gravado.'
      : 'Sem conexão com o n8n. Reabra a página para ver se o cancelamento foi gravado antes de tentar de novo.', 'neg'))
      .then(() => { gravandoCx = false; if (D.eu.pode_gravar && $('#cx-salvar')) ['#cx-salvar', '#cx-desfazer'].forEach((s) => { $(s).disabled = false; }); });
  }
  function gravaCancelamento() {
    const l = aberta; const v = (s) => $(s).value.trim();
    const falta = (s, t) => { msgCx(t, 'neg'); $(s).focus(); };
    const taxa = lerValor(v('#cx-tx'));
    if (!v('#cx-data') || v('#cx-data') > hoje()) return falta('#cx-data', 'Informe a data da solicitação, até hoje.');
    if (!v('#cx-so')) return falta('#cx-so', 'Informe o solicitante.');
    if (!v('#cx-sg')) return falta('#cx-sg', 'Escolha o segmento.');
    if (taxa !== taxa) return falta('#cx-tx', 'Valor da taxa inválido. Use o formato 1.234,56.');
    if (!v('#cx-mo')) return falta('#cx-mo', 'Escolha o motivo do cancelamento.');
    if (v('#cx-mo') === 'Outros' && !v('#cx-ds')) return falta('#cx-ds', 'No motivo Outros, descreva o que aconteceu.');
    const corpo = { neg: String(l.id), placa: l.pl, veiculo: l.ve, anuncio: String(l.an), comitente: l.cm, comprador: l.rz, cnpj: l.cj,
      consultor: l.rz || l.cj ? nomeCons(l.cn) : '', valor: l.vl, data: v('#cx-data'), solicitante: v('#cx-so'), segmento: v('#cx-sg'), taxa: taxa,
      motivo: v('#cx-mo'), descricao: v('#cx-ds'), manter: anexos.ficam.map((a) => a.id), pg_antes: l.pg, mc_antes: l.mc };
    mandaCancelamento(Promise.all(anexos.novos.map(lerArquivo)).then((n) => { corpo.novos = n; return corpo; }),
      (j) => 'Gravado às ' + dataHoraBr(j.registro.em).slice(11) + (j.registro.ax.length ? ', com ' + anexosTxt(j.registro.ax.length) : '') + '.');
  }
  function desfazCancelamento() {
    const l = aberta;
    if (!window.confirm('Desfazer o cancelamento lançado? A venda volta ao que era antes dele.')) return;
    const pg = l.mn ? l.mn.pg : l.bd.pg;
    mandaCancelamento(Promise.resolve({ neg: String(l.id), desfazer: true, pg_depois: pg, mc_depois: pg === 'Cancelada' ? l.bd.mc : '' }),
      () => 'Cancelamento desfeito.');
  }
  function baixaAnexo(id) {
    const a = anexos.ficam.find((x) => x.id === id); const neg = String(aberta.id);
    if (!a) return;
    msgCx('Baixando ' + a.nome + '…');
    fetch('./resultados-anexo', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' }, body: JSON.stringify({ neg: neg, id: id })
    }).then((res) => {
      if (res.status === 401) { sairDaTela('Sua sessão terminou. Entre de novo com o seu usuário e a sua senha.', false); return null; }
      if (!res.ok) throw new Error('erro ' + res.status);
      return res.blob();
    }).then((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b); const k = document.createElement('a');
      k.href = url; k.download = a.nome; document.body.appendChild(k); k.click(); k.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000); msgCx('');
    }).catch((e) => msgCx('Não foi possível baixar o anexo (' + e.message + ').', 'neg'));
  }
  $('#t-corpo').addEventListener('click', (ev) => {
    const b = ev.target.closest ? ev.target.closest('[data-abre]') : null;
    if (b) abre(b.closest('tr').getAttribute('data-id'), b.getAttribute('data-abre'));
  });
  $('#ed-salvar').addEventListener('click', () => grava(false));
  $('#ed-voltar').addEventListener('click', () => grava(true));
  ['#ed-fechar', '#fecha-edicao', '#cx-fechar', '#fecha-cancelar'].forEach((s) => { $(s).addEventListener('click', fechaJanelas); });
  ['#ed-tempo', '#cx-tempo'].forEach((s) => { $(s).addEventListener('click', historico); });
  $('#fecha-tempo').addEventListener('click', () => painelTempo(false));
  $('#cx-mo').addEventListener('change', mostraDescricao);
  $('#cx-salvar').addEventListener('click', gravaCancelamento);
  $('#cx-desfazer').addEventListener('click', desfazCancelamento);
  $('#cx-arq').addEventListener('change', (ev) => { juntaArquivos(ev.target.files); ev.target.value = ''; });
  $('#cx-lista').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const baixa = b.getAttribute('data-baixa'); const tira = b.getAttribute('data-tira-anexo'); const novo = b.getAttribute('data-tira-novo');
    if (baixa) { baixaAnexo(baixa); return; }
    if (tira) anexos.ficam = anexos.ficam.filter((a) => a.id !== tira);
    if (novo !== null) anexos.novos.splice(Number(novo), 1);
    desenhaAnexos();
  });
  ['dragover', 'dragleave', 'drop'].forEach((t) => $('#cx-solta').addEventListener(t, (ev) => {
    ev.preventDefault(); $('#cx-solta').className = t === 'dragover' ? 'solta sobre' : 'solta';
    if (t === 'drop' && D.eu.pode_gravar) juntaArquivos(ev.dataTransfer.files);
  }));
  const REGRAS_SENHA = {
    tam: (n) => n.length >= 8 && n.length <= 64,
    mix: (n) => /[A-Za-zÀ-ÿ]/.test(n) && /[0-9]/.test(n),
    usu: (n) => !!n && n.toLowerCase().indexOf(String(D.eu.usuario || '').toLowerCase()) < 0,
    dif: (n, a) => !!n && n !== a,
    igual: (n, a, c) => !!n && n === c
  };
  function regrasSenha() {
    const a = $('#s-atual').value; const n = $('#s-nova').value; const c = $('#s-confirma').value; let tudo = !!a;
    Array.prototype.forEach.call(document.querySelectorAll('#s-regras li'), (li) => {
      const ok = REGRAS_SENHA[li.getAttribute('data-r')](n, a, c);
      li.className = ok ? 'ok' : ''; if (!ok) tudo = false;
    });
    return tudo;
  }
  function msgSenha(t, cls) { $('#s-msg').textContent = t; $('#s-msg').className = 'msg' + (cls ? ' ' + cls : ''); }
  function mostrarSenhas(sim) {
    ['#s-atual', '#s-nova', '#s-confirma'].forEach((s) => { $(s).type = sim ? 'text' : 'password'; });
    $('#s-mostrar').checked = sim;
  }
  function painelSenha(abre) {
    if (abre) {
      $('#edicao').className = 'edicao'; $('#cancelar').className = 'edicao'; aberta = null;
      $('#senha-form').reset(); $('#s-usuario').value = D.eu.usuario || '';
      $('#senha-form').hidden = false; $('#s-feito').hidden = true; msgSenha('');
      mostrarSenhas(false); regrasSenha();
    }
    $('#senha').className = abre ? 'senha aberta' : 'senha'; veu(abre);
    if (abre) setTimeout(() => { $('#s-atual').focus(); }, 50);
  }
  function trocarSenha(e) {
    e.preventDefault();
    const a = $('#s-atual').value; const n = $('#s-nova').value; const c = $('#s-confirma').value;
    if (!a) { msgSenha('Digite a senha atual.', 'neg'); return; }
    if (n !== n.trim()) { msgSenha('A senha nova não pode começar nem terminar com espaço.', 'neg'); return; }
    if (!regrasSenha()) { msgSenha('A senha nova ainda não cumpre as regras marcadas com ○.', 'neg'); return; }
    const b = $('#s-salvar');
    b.disabled = true; b.textContent = 'Trocando…'; msgSenha('');
    fetch('./resultados-senha', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' }, body: JSON.stringify({ atual: a, nova: n, confirma: c })
    }).then((res) => res.text().then((t) => { let j = null; try { j = JSON.parse(t); } catch (x) { j = null; } return { st: res.status, j: j }; }))
      .then((x) => {
        const j = x.j || {};
        if (x.st === 200 && j.ok) { $('#senha-form').reset(); $('#senha-form').hidden = true; $('#s-feito').hidden = false; }
        else if (x.st === 401) sairDaTela('Sua sessão terminou e a senha não foi trocada. Entre de novo com o seu usuário e a sua senha.', false);
        else msgSenha(j.mensagem || ('Não foi possível trocar a senha (erro ' + x.st + ').'), 'neg');
      })
      .catch(() => msgSenha('Sem conexão com o n8n. A senha não foi trocada; tente de novo.', 'neg'))
      .then(() => { b.disabled = false; b.textContent = 'Trocar a senha'; });
  }
  function trocarUsuario() { sairDaTela('Saindo…', true); }
  function sairDaTela(texto, recarregar) {
    window.__AUTH__ = null;
    D.linhas = []; D.eventos = []; D.manual = {}; D.cancel = {}; D.eu = { usuario: '', nome: '', pode_gravar: false, consultor: '' };
    document.title = 'Painel de Resultados';
    document.body.innerHTML = '<main class="saida"><h1>Painel de Resultados</h1><p class="dim">' + texto + '</p>' +
      (recarregar ? '' : '<p><button class="botao prim" type="button" id="sair-entrar">Entrar</button></p>') + '</main>';
    const b = document.getElementById('sair-entrar');
    if (b) b.addEventListener('click', () => { location.replace(location.pathname); });
    if (recarregar) location.replace(location.pathname);
  }
  $('#quem').textContent = D.eu.nome || D.eu.usuario || '';
  $('#b-senha').addEventListener('click', () => painelSenha(true));
  $('#fecha-senha').addEventListener('click', () => painelSenha(false));
  $('#s-cancelar').addEventListener('click', () => painelSenha(false));
  $('#s-mostrar').addEventListener('change', () => mostrarSenhas($('#s-mostrar').checked));
  ['#s-atual', '#s-nova', '#s-confirma'].forEach((s) => { $(s).addEventListener('input', regrasSenha); });
  $('#senha-form').addEventListener('submit', trocarSenha);
  $('#s-entrar').addEventListener('click', () => { sairDaTela('Entrando de novo…', true); });
  $('#s-trocar').addEventListener('click', trocarUsuario);
  window.addEventListener('pageshow', (ev) => { if (ev.persisted) sairDaTela('Saindo…', true); });
  $('#veu').addEventListener('click', fechaJanelas);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fechaJanelas(); });
  function kpiPe(el, pares) {
    el.innerHTML = pares.map((p) => '<div><dt>' + esc(p[0]) + '</dt><dd class="num">' + p[1] + '</dd></div>').join('');
  }
  function render() {
    R = calcula(D, F);
    const k = R.kpi;
    dica.hidden = true;
    etiquetas();
    [['#g-ap', 'ap'], ['#g-pg', 'pg']].forEach((g) => {
      Array.prototype.forEach.call(document.querySelectorAll(g[0] + ' [data-valor]'), (b) => {
        const val = b.getAttribute('data-valor');
        b.setAttribute('aria-pressed', String(F[g[1]] === val)); b.className = apagado(g[1], val) ? 'apagado' : '';
      });
    });
    const catPg = R.PG.indexOf(F.pg) >= 0 ? ['cm', 'pg'] : ['cm'];
    $('#k-lance').textContent = nf(k.lance);
    kpiPe($('#p-lance'), [['Eventos', nf(k.eventos)], ['Sem lance', k.sem_lance === null ? '—' : nf(k.sem_lance)]]);
    $('#k-aprov').textContent = pcDe(k.aprovados, k.lance);
    kpiPe($('#p-aprov'), [['Aguardando o comitente', nf(k.aguardando)], ['Tempo mediano', tempoH(k.horas_aprovar)]]);
    $('#k-pago').textContent = nf(k.pagos);
    kpiPe($('#p-pago'), [['Em aberto', nf(k.abertos)], ['Valor em aberto', brl(k.valor_aberto)]]);
    $('#k-canc').textContent = pcDe(k.canceladas, k.aprovados);
    kpiPe($('#p-canc'), [['Canceladas', nf(k.canceladas)], ['Valor cancelado', brl(k.valor_cancelado)]]);
    $('#n-funil').textContent = nf(k.lance) + ' com lance';
    funil($('#funil'), semOs(['et']).funil);
    $('#n-ap').textContent = nf(k.aprovados) + ' aprovados';
    pilhas($('#l-ap'), semOs(['cm', 'ap']).porCm, R.AP, CL_AP, 'ap', 'n', (x) => '<br>Aprovados: ' + nf(x.aprovados) + ' de ' + nf(x.n) + ' com lance (' + pc(x.aprovados / x.n) + ')' +
      '<br>Tempo mediano de aprovação: ' + tempoH(x.med_ha), (x) => pc(x.aprovados / x.n));
    const vend = semOs(catPg).porCm.filter((x) => x.vendas > 0);
    $('#n-pg').textContent = nf(k.aprovados) + ' aprovados';
    pilhas($('#l-pg'), vend, R.PG, CL_PG, 'pg', 'vendas', (x) => '<br>Mediana até pagar: ' + tempoD(x.med_dp) +
      (x.med_da !== null ? '<br>Mediana em aberto: ' + tempoD(x.med_da) : '') +
      (x.sem_baixa ? '<br><b>Sem baixa de pagamento no sistema</b>: as vendas ficam em aberto mesmo pagas.' : ''),
      (x) => pc((x.pg['Pago'] || 0) / x.vendas));
    $('#n-ab').textContent = nf(k.abertos) + ' em aberto';
    barras($('#l-ab'), semOs(['fx']).faixas.map((f) => ({ nome: f.fx, val: f.fx, n: f.n, pos: false, sub: brl(f.valor),
      segs: [['p-agu', f.n - f.sem_baixa], ['p-sb', f.sem_baixa]],
      dica: '<b>' + f.fx + ' desde a aprovação</b><br>' + nf(f.n) + ' vendas · ' + brl(f.valor) +
        (f.sem_baixa ? '<br>' + nf(f.sem_baixa) + ' de comitente sem baixa de pagamento no sistema' : '') })), 'Nenhuma venda em aberto.', 'fx');
    $('#n-mc').textContent = nf(k.canceladas) + ' canceladas';
    const RM = semOs(['mc']);
    barras($('#l-mc'), RM.motivos.map((m) => ({ nome: m.mc, val: m.mc, n: m.n, sub: brl(m.valor), segs: [['p-can', m.n]],
      dica: '<b>' + esc(m.mc) + '</b><br>' + nf(m.n) + ' vendas · ' + brl(m.valor) + ' · ' + pcDe(m.n, RM.kpi.canceladas) + ' das canceladas' +
        '<br>Mediana até cancelar: ' + tempoD(m.dias) +
        (m.exemplos.length ? '<br>' + m.exemplos.map((e) => '“' + esc(e[0]) + '” ' + nf(e[1])).join('<br>') : '') })), 'Nenhuma venda cancelada.', 'mc');
    $('#n-cons').textContent = nf(k.aprovados) + ' vendas';
    barras($('#l-cons'), semOs(['cn']).porCons.map((x) => ({ nome: nomeCons(x.cn), val: x.cn || SEM, n: x.vendas, sub: brl(x.valor),
      segs: [['p-pag', x.pagos], ['p-agu', x.abertos], ['p-can', x.canceladas]],
      dica: '<b>' + esc(nomeCons(x.cn)) + '</b><br>' + nf(x.vendas) + ' vendas · ' + brl(x.valor) + '<br>Pagas: ' + nf(x.pagos) +
        ' · Em aberto: ' + nf(x.abertos) + ' · Canceladas: ' + nf(x.canceladas) })), 'Nenhuma venda neste recorte.', 'cn');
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
  $('#gerado').textContent = dataHoraBr(D.agora) + (D.status_em ? ' · lançamentos manuais lidos em ' + dataHoraBr(D.status_em) : '');
  $('#carteira').textContent = dataHoraBr(D.carteira_em);
  $('#avisos').textContent = D.avisos.length ? ' · ' + D.avisos.join(' ') : '';
  render();
}
const APP_TXT = APP.toString();
return [{ json: { APP_TXT: APP_TXT } }];
