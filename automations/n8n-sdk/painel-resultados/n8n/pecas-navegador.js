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
      const d = '<b>Status manual</b><br>' + esc([x.mn.pg, x.mn.mc].filter(Boolean).join(' · ')) + ' · ' + esc(dataHoraBr(x.mn.em)) +
        (x.mn.quem ? ' · ' + esc(x.mn.quem) : '') + (x.mn.obs ? '<br>' + esc(x.mn.obs) : '') + '<br>No banco: ' + esc(x.bd.pg) +
        (x.bd.pg === 'Cancelada' ? ' · ' + esc(x.bd.mc || 'Sem motivo registrado') : '');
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
      return '<tr class="clic" tabindex="0" data-id="' + esc(x.id) + '"><td><span class="forte sem-quebra">' + esc(x.cm) + '</span><span class="sub dim">' + dataBr(e.d).slice(0, 5) + ' · ' + esc(e.en) + '</span></td>' +
        '<td class="sem-quebra">' +
        '<span class="forte">' + esc(placaFmt(x.pl)) + '</span><span class="sub dim">' + esc(x.ve) + '</span>' +
        '<span class="sub dim">anúncio ' + x.an + '</span></td>' +
        '<td><span>' + esc(x.rz || '—') + '</span><span class="sub dim">' + esc(cnpjFmt(x.cj)) + '</span></td>' +
        '<td class="n">' + brl(x.vl) + '</td>' +
        '<td><span class="tag ' + CL_AP[x.ap] + '">' + esc(x.ap) + '</span><span class="sub dim">' +
        esc(x.ha !== null ? 'em ' + tempoH(x.ha) : (ST[x.st] || '')) + '</span></td>' +
        '<td>' + pagamentoCel(x) + '</td>' +
        '<td>' + (x.mc ? '<span>' + esc(x.mc) + '</span>' + (x.mn && x.mn.mc && x.pg === 'Cancelada' ? '<span class="tag mini manual">manual</span>' : '') +
          '<span class="sub dim">' + esc(x.mt) + '</span>' : '<span class="dim">—</span>') + '</td>' +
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
      'Pagamento no banco', 'Motivo no banco', 'Status manual em', 'Status manual por', 'Observação do status manual'];
    const q = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return s.indexOf(';') >= 0 || s.indexOf('"') >= 0 || s.indexOf(String.fromCharCode(10)) >= 0 ? '"' + s.split('"').join('""') + '"' : s;
    };
    const dec = (n) => (n === null || n === undefined ? '' : nf(n, 1));
    const ls = filtradas();
    const out = [cab.map(q).join(';')].concat(ls.map((x) => [x.cm, dataHoraBr(EV[x.ev].d), EV[x.ev].en, x.id, x.an, placaFmt(x.pl), x.ve,
      x.rz, cnpjFmt(x.cj), x.rz || x.cj ? nomeCons(x.cn) : '', brlc(x.vl), ST[x.st] || x.st, x.ap, dec(x.ha), x.pg, dec(x.dp), dec(x.da),
      dec(x.dc), x.pg === 'Cancelada' ? (x.cp ? 'Sim' : 'Não') : '', x.mc, x.mt,
      x.mn ? x.bd.pg : x.pg, x.mn ? x.bd.mc : x.mc, x.mn ? dataHoraBr(x.mn.em) : '', x.mn ? x.mn.quem : '', x.mn ? x.mn.obs : ''].map(q).join(';')));
    const url = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + out.join(String.fromCharCode(13, 10))], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'resultados-comitentes-' + D.agora.slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  let aberta = null;
  const DO_BANCO = '';
  function veu(sim) { $('#veu').hidden = !sim; }
  function fechaJanelas() {
    $('#edicao').className = 'edicao'; $('#senha').className = 'senha'; veu(false); aberta = null;
  }
  function msgEd(t, tipo) { const m = $('#ed-msg'); m.textContent = t; m.className = 'msg' + (tipo ? ' ' + tipo : ''); }
  function bancoPg(l) { return l.bd ? l.bd.pg : l.pg; }
  function bancoMc(l) { return l.bd ? l.bd.mc : l.mc; }
  function infoLinha(rot, val) { return '<div><dt>' + esc(rot) + '</dt><dd>' + val + '</dd></div>'; }
  function cancelarEfetivo() {
    const l = aberta; const pg = $('#ed-pg').value;
    return (pg || bancoPg(l)) === 'Cancelada';
  }
  function mostraMotivo() {
    const sim = cancelarEfetivo();
    $('#ed-mc-fg').hidden = !sim;
    if (!sim) $('#ed-mc').value = DO_BANCO;
  }
  function desenhaJanela() {
    const l = aberta; const e = EV[l.ev];
    $('#ed-tit').textContent = placaFmt(l.pl) + ' · ' + (l.ve || 'Veículo');
    const venda = !!l.pg;
    $('#ed-info').innerHTML =
      infoLinha('Comitente', esc(l.cm)) +
      infoLinha('Evento', esc(dataBr(e.d)) + ' · ' + esc(e.en)) +
      infoLinha('Negociação', esc(l.id) + ' · anúncio ' + esc(l.an)) +
      infoLinha('Oferta vencedora', brl(l.vl)) +
      infoLinha('Comprador', esc(l.rz || '—') + (l.cj ? '<br><span class="dim">' + esc(cnpjFmt(l.cj)) + '</span>' : '')) +
      infoLinha('Consultor', l.rz || l.cj ? esc(nomeCons(l.cn)) : '—') +
      infoLinha('Aprovação', esc(l.ap) + (l.ha !== null ? ' · em ' + esc(tempoH(l.ha)) : '')) +
      infoLinha('Status no sistema', esc(ST[l.st] || l.st)) +
      infoLinha('Pagamento no banco', venda ? esc(bancoPg(l)) : '—') +
      (venda && bancoPg(l) === 'Cancelada' ? infoLinha('Motivo no banco', esc(bancoMc(l) || 'Sem motivo registrado') +
        (l.bd ? (l.bd.mt ? '<br><span class="dim">' + esc(l.bd.mt) + '</span>' : '') : (l.mt ? '<br><span class="dim">' + esc(l.mt) + '</span>' : ''))) : '') +
      (l.mn ? infoLinha('Status manual', esc([l.mn.pg, l.mn.mc].filter(Boolean).join(' · ')) + '<br><span class="dim">' +
        esc(dataHoraBr(l.mn.em)) + (l.mn.quem ? ' · ' + esc(l.mn.quem) : '') + '</span>' +
        (l.mn.obs ? '<br><span class="dim">' + esc(l.mn.obs) + '</span>' : '')) : '');
    $('#ed-form').hidden = !venda;
    $('#ed-sem-venda').hidden = venda;
    $('#ed-voltar').hidden = !venda || !l.mn;
    $('#ed-salvar').hidden = !venda;
    if (venda) {
      $('#ed-pg').innerHTML = '<option value="">Do banco: ' + esc(bancoPg(l)) + '</option>' +
        R.PG.map((p) => '<option value="' + esc(p) + '">' + esc(p) + '</option>').join('');
      $('#ed-mc').innerHTML = '<option value="">' + (bancoPg(l) === 'Cancelada' ? 'Do banco: ' + esc(bancoMc(l) || 'Sem motivo registrado') : 'Sem motivo escolhido') +
        '</option>' + R.MC.map((m) => '<option value="' + esc(m) + '">' + esc(m) + '</option>').join('');
      $('#ed-pg').value = l.mn ? l.mn.pg : DO_BANCO;
      $('#ed-mc').value = l.mn ? l.mn.mc : DO_BANCO;
      $('#ed-obs').value = l.mn ? l.mn.obs : '';
      mostraMotivo();
    }
    const ro = venda && !D.eu.pode_gravar;
    ['#ed-pg', '#ed-mc', '#ed-obs', '#ed-salvar', '#ed-voltar'].forEach((s) => { $(s).disabled = ro; });
    $('#ed-ro').hidden = !ro;
    $('#ed-hist').textContent = l.mn ? 'Último status manual: ' + dataHoraBr(l.mn.em) + (l.mn.quem ? ' por ' + l.mn.quem : '') + '.' : '';
  }
  function abreJanela(id) {
    const l = D.linhas.find((x) => String(x.id) === String(id));
    if (!l) return;
    $('#senha').className = 'senha';
    aberta = l; msgEd(''); desenhaJanela();
    $('#edicao').className = 'edicao aberta'; veu(true);
    setTimeout(() => { const f = l.pg ? $('#ed-pg') : $('#fecha-edicao'); if (f) f.focus(); }, 50);
  }
  function grava(voltar) {
    const l = aberta;
    if (!l || !l.pg) return;
    const pg = voltar ? '' : $('#ed-pg').value;
    const mc = voltar || !cancelarEfetivo() ? '' : $('#ed-mc').value;
    const obs = voltar ? '' : $('#ed-obs').value.trim();
    if (!voltar && !pg && !mc) {
      if (!l.mn) { msgEd('Nada a gravar: escolha um pagamento ou um motivo diferente do banco.', 'neg'); return; }
    }
    if (obs.length > 200) { msgEd('A observação passa de 200 caracteres.', 'neg'); return; }
    const corpo = { neg: String(l.id), placa: l.pl, comitente: l.cm, pagamento: pg, motivo: mc, obs: obs, voltar: !!voltar || (!pg && !mc),
      pg_banco: bancoPg(l), mc_banco: bancoPg(l) === 'Cancelada' ? (bancoMc(l) || 'Sem motivo registrado') : '' };
    ['#ed-salvar', '#ed-voltar'].forEach((s) => { $(s).disabled = true; });
    msgEd('Gravando no n8n…');
    fetch('./resultados-salvar', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo)
    }).then((res) => res.text().then((t) => { let j = null; try { j = JSON.parse(t); } catch (x) { j = null; } return { st: res.status, j: j }; }))
      .then((x) => {
        const j = x.j || {};
        if (x.st === 200 && j.ok) {
          if (j.registro) D.manual[String(j.neg)] = j.registro; else delete D.manual[String(j.neg)];
          aplicaManual(D); render();
          aberta = D.linhas.find((y) => String(y.id) === String(j.neg)) || aberta;
          desenhaJanela();
          msgEd(j.registro ? 'Gravado às ' + dataHoraBr(j.registro.em).slice(11) + '.' : 'Voltou ao banco.', 'pos');
        } else if (x.st === 401) sairDaTela('Sua sessão terminou e nada foi gravado. Entre de novo com o seu usuário e a sua senha.', false);
        else msgEd(j.mensagem || ('O n8n não gravou (erro ' + x.st + ').'), 'neg');
      })
      .catch(() => msgEd('Sem conexão com o n8n. Nada foi gravado; tente de novo.', 'neg'))
      .then(() => { if (D.eu.pode_gravar) ['#ed-salvar', '#ed-voltar'].forEach((s) => { $(s).disabled = false; }); });
  }
  $('#t-corpo').addEventListener('click', (ev) => {
    const tr = ev.target.closest ? ev.target.closest('tr[data-id]') : null;
    if (tr) abreJanela(tr.getAttribute('data-id'));
  });
  $('#t-corpo').addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const tr = ev.target.closest ? ev.target.closest('tr[data-id]') : null;
    if (tr) { ev.preventDefault(); abreJanela(tr.getAttribute('data-id')); }
  });
  $('#ed-pg').addEventListener('change', mostraMotivo);
  $('#ed-salvar').addEventListener('click', () => grava(false));
  $('#ed-voltar').addEventListener('click', () => grava(true));
  $('#ed-fechar').addEventListener('click', fechaJanelas);
  $('#fecha-edicao').addEventListener('click', fechaJanelas);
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
      $('#edicao').className = 'edicao'; aberta = null;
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
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ atual: a, nova: n, confirma: c })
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
  function trocarUsuario() {
    sairDaTela('Saindo… Entre com o usuário e a senha de quem vai usar o painel.', false);
    let foi = false;
    const recarrega = () => { if (!foi) { foi = true; location.replace(location.pathname); } };
    const x = new XMLHttpRequest();
    x.open('GET', './resultados?sair=' + Date.now(), true, 'sair', 'sair-' + Date.now());
    x.onloadend = recarrega;
    x.send();
    setTimeout(recarrega, 5000);
  }
  function sairDaTela(texto, recarregar) {
    D.linhas = []; D.eventos = []; D.manual = {}; D.eu = { usuario: '', nome: '', pode_gravar: false };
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
  $('#veu').addEventListener('click', fechaJanelas);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fechaJanelas(); });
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
  $('#gerado').textContent = dataHoraBr(D.agora) + (D.status_em ? ' · status manual lido em ' + dataHoraBr(D.status_em) : '');
  $('#carteira').textContent = dataHoraBr(D.carteira_em);
  $('#avisos').textContent = D.avisos.length ? ' · ' + D.avisos.join(' ') : '';
  render();
}
const APP_TXT = APP.toString();
return [{ json: { APP_TXT: APP_TXT } }];
