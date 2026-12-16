const PECAS = $('Peças do Tema').first().json;
const CSS_TEMA = PECAS.CSS_TEMA;
const LOGO_EXTENSA = PECAS.LOGO_EXTENSA;
const LOGO_CURTA = PECAS.LOGO_CURTA;
const DADOS = $('Cruzar Respostas').first().json.dados;
if (!DADOS || !Array.isArray(DADOS.linhas)) throw new Error('Cruzar Respostas não trouxe as linhas do painel');
function calcula(D, F) {
  const L = D.linhas.filter((l) => (!F.cm || l.cm === F.cm) && (!F.ev || l.d + '|' + l.ev === F.ev) && (F.cn === '' || l.cn === F.cn));
  const conta = (f) => L.filter(f).length;
  const soma = (f, v) => L.filter(f).reduce((s, l) => s + (v(l) || 0), 0);
  const venda = (l) => l.st === 2 || l.st === 3 || l.st === 7;
  const lance = (l) => l.rp !== 'Sem lance';
  const aceito = (l) => l.rp === 'Aprovado' || l.rp === 'Contraproposta';
  const comLance = L.filter(lance);
  const kpi = {
    n: L.length, comitentes: Object.keys(L.reduce((o, l) => { o[l.cm] = 1; return o; }, {})).length,
    lance: comLance.length, aprovado: conta((l) => l.rp === 'Aprovado'), contra: conta((l) => l.rp === 'Contraproposta'),
    recusado: conta((l) => l.rp === 'Recusado'), aguardando: conta((l) => l.rp === 'Aguardando o comitente'),
    vendidos: conta(venda), valor: soma(venda, (l) => l.vv), na_contra: conta((l) => venda(l) && l.ds === 'Vendido na contraproposta'),
    pagos: conta((l) => l.pg === 'Pago'), abertos: conta((l) => l.pg === 'Aguardando pagamento' || l.pg === 'Em confirmação'),
    valor_aberto: soma((l) => l.pg === 'Aguardando pagamento' || l.pg === 'Em confirmação', (l) => l.vv),
    divergentes: conta((l) => l.cf === 'Divergente' || l.cf === 'Não encontrado'), pendentes: conta((l) => l.cf === 'Pendente')
  };
  const a1 = comLance.filter(aceito); const a2 = a1.filter(venda); const a3 = a2.filter((l) => l.pg === 'Pago');
  const funil = [['No resultado', L.length], ['Com lance', comLance.length], ['Aceitos', a1.length], ['Vendidos', a2.length], ['Pagos', a3.length]];
  const RS = ['Aprovado', 'Contraproposta', 'Aguardando o comitente', 'Recusado', 'Sem lance'];
  const cm = {};
  L.forEach((l) => {
    const o = cm[l.cm] = cm[l.cm] || { cm: l.cm, n: 0, vend: 0, valor: 0 };
    o.n++; o[l.rp] = (o[l.rp] || 0) + 1;
    if (venda(l)) { o.vend++; o.valor += l.vv || 0; }
  });
  const porCm = Object.keys(cm).map((k) => cm[k]).sort((a, b) => b.n - a.n || (a.cm < b.cm ? -1 : 1));
  const co = {};
  L.filter(venda).forEach((l) => {
    const o = co[l.cn] = co[l.cn] || { cn: l.cn, vend: 0, valor: 0, pagos: 0, abertos: 0 };
    o.vend++; o.valor += l.vv || 0;
    if (l.pg === 'Pago') o.pagos++; else o.abertos++;
  });
  const porCons = Object.keys(co).map((k) => co[k]).sort((a, b) => (a.cn === '') - (b.cn === '') || b.vend - a.vend || b.valor - a.valor);
  return { linhas: L, kpi: kpi, funil: funil, porCm: porCm, RS: RS, porCons: porCons };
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
  const brl = (n) => (n === null || n === undefined ? '—' : 'R$ ' + nf(n));
  const brlc = (n) => (n === null || n === undefined ? '' : nf(n, 2));
  const dataBr = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '');
  const dataHoraBr = (s) => (s ? dataBr(s) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '');
  const cnpjFmt = (c) => (c && c.length === 14 ? c.slice(0, 2) + '.' + c.slice(2, 5) + '.' + c.slice(5, 8) + '/' + c.slice(8, 12) + '-' + c.slice(12) : c || '');
  const placaFmt = (p) => (p && p.length === 7 ? p.slice(0, 3) + '-' + p.slice(3) : p || '');
  const nomeCons = (c) => c || 'Sem consultor';
  const RESP = { 'Aprovado': 'r-apr', 'Contraproposta': 'r-con', 'Aguardando o comitente': 'r-agu', 'Recusado': 'r-ret', 'Sem lance': 'r-sem' };
  const TAG_PG = { 'Pago': 'ok', 'Aguardando pagamento': 'atencao', 'Em confirmação': 'atencao', 'Cancelada': 'ruim', 'Sem venda': 'nada' };
  const TAG_CF = { 'Confere': 'ok', 'Pendente': 'atencao', 'Divergente': 'ruim', 'Não encontrado': 'ruim' };
  const TAG_ARQ = { 'Resposta recebida': 'ok', 'Resposta parcial': 'atencao', 'Sem resposta': 'ruim' };
  const F = { cm: '', ev: '', cn: '' };
  const T = { rp: '', pg: '', cf: '' };
  let R = null; let ordem = { k: 'd', dir: -1 }; let busca = ''; let mostra = 100;
  const unicos = (f) => Object.keys(D.linhas.reduce((o, l) => { o[f(l)] = 1; return o; }, {}));
  $('#f-cm').innerHTML = '<option value="">Todos os comitentes</option>' +
    unicos((l) => l.cm).sort().map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
  function opcoesEvento() {
    const ls = D.linhas.filter((l) => !F.cm || l.cm === F.cm);
    const ev = Object.keys(ls.reduce((o, l) => { o[l.d + '|' + l.ev] = 1; return o; }, {})).sort().reverse();
    if (F.ev && ev.indexOf(F.ev) < 0) F.ev = '';
    $('#f-ev').innerHTML = '<option value="">Todos os eventos</option>' + ev.map((k) => {
      const p = k.split('|');
      return '<option value="' + esc(k) + '"' + (k === F.ev ? ' selected' : '') + '>' + dataBr(p[0]).slice(0, 5) + ' · ' + esc(p[1]) + '</option>';
    }).join('');
  }
  opcoesEvento();
  $('#f-cn').innerHTML = '<option value="">Todos os consultores</option>' +
    unicos((l) => l.cn).sort((a, b) => (a === '') - (b === '') || (a < b ? -1 : 1))
      .map((c) => '<option value="' + esc(c) + '">' + esc(nomeCons(c)) + '</option>').join('');
  $('#f-cn').value = '';
  F.cn = '';
  $('#f-cm').addEventListener('change', (e) => { F.cm = e.target.value; opcoesEvento(); mostra = 100; render(); });
  $('#f-ev').addEventListener('change', (e) => { F.ev = e.target.value; mostra = 100; render(); });
  $('#f-cn').addEventListener('change', (e) => { F.cn = e.target.value; mostra = 100; render(); });
  [['#t-rp', 'rp'], ['#t-pg', 'pg'], ['#t-cf', 'cf']].forEach((p) => {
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
    const W = 640; const COL_ROT = 120; const COL_PC = 60; const FW = W - COL_ROT - COL_PC - 16;
    const ALT_F = 34; const VAO = 18; const v0 = etapas[0][1] || 0; const MIN_F = 3 * 7.4 + 16;
    const larg = etapas.map((f) => MIN_F + (FW - MIN_F) * (v0 ? f[1] / v0 : 0));
    const H = etapas.length * ALT_F + (etapas.length - 1) * VAO; const c = COL_ROT + 8 + FW / 2;
    let s = '<svg class="graf funil-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Funil do resultado ao pagamento">';
    etapas.forEach((f, i) => {
      const y = i * (ALT_F + VAO); const meio = y + ALT_F / 2 + 4.5;
      const wt = larg[i]; const wb = i < etapas.length - 1 ? larg[i + 1] : Math.max(MIN_F, larg[i] * 0.94);
      const pts = [[c - wt / 2, y], [c + wt / 2, y], [c + wb / 2, y + ALT_F], [c - wb / 2, y + ALT_F]]
        .map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      const pcTot = v0 ? pc(f[1] / v0) : '—'; const ant = i > 0 ? etapas[i - 1][1] : null; const tn = nf(f[1]);
      const cabe = Math.min(wt, wb) >= tn.length * 7.4 + 14;
      s += '<text class="f-rot" x="0" y="' + meio + '">' + esc(f[0]) + '</text>' +
        '<polygon class="f-forma" points="' + pts + '" tabindex="0" data-dica="' +
        esc('<b>' + esc(f[0]) + '</b><br>' + tn + ' veículos · ' + pcTot + ' do resultado' +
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
  function porCm(alvo, lista, RS) {
    const max = Math.max(1, ...lista.map((x) => x.n));
    alvo.innerHTML = lista.map((x) => {
      const seg = RS.map((k) => (x[k] ? '<i class="' + RESP[k] + '" style="width:' + (100 * x[k] / max).toFixed(2) + '%"></i>' : '')).join('');
      const d = '<b>' + esc(x.cm) + '</b><br>' + nf(x.n) + ' veículos no resultado<br>' +
        RS.filter((k) => x[k]).map((k) => '<span class="amostra ' + RESP[k] + '"></span>' + k + ': ' + nf(x[k])).join('<br>') +
        '<br>Vendidos: ' + nf(x.vend) + ' · ' + brl(x.valor);
      return '<li tabindex="0" data-dica="' + esc(d) + '"><span class="nome">' + esc(x.cm) + '</span>' +
        '<span class="pilha">' + seg + '</span><span class="val num">' + nf(x.n) + '</span></li>';
    }).join('') || '<li class="dim">Nenhum veículo neste recorte.</li>';
  }
  function respostas(alvo) {
    const ls = D.arquivos.filter((a) => !F.cm || a.comitente === F.cm);
    alvo.innerHTML = ls.map((a) => {
      const n = R.porCm.find((x) => x.cm === a.comitente);
      return '<tr><td><span class="forte">' + esc(a.comitente) + '</span><span class="sub dim">' + (n ? nf(n.n) + ' veículos' : '—') + '</span></td>' +
        '<td><span>' + esc(a.arquivo) + '</span><span class="sub dim">' + esc(a.de) + (a.recebido_em ? ' · ' + dataHoraBr(a.recebido_em) : '') + '</span></td>' +
        '<td><span>' + esc(a.coluna) + '</span><span class="sub dim">chave ' + esc(a.chave) + '</span></td>' +
        '<td><span class="tag ' + (TAG_ARQ[a.situacao] || '') + '">' + esc(a.situacao) + '</span></td></tr>';
    }).join('');
  }
  function porCons(alvo, lista) {
    const max = Math.max(1, ...lista.map((x) => x.vend));
    alvo.innerHTML = lista.map((x, i) => '<li tabindex="0" data-dica="' + esc('<b>' + esc(nomeCons(x.cn)) + '</b><br>' + nf(x.vend) +
      ' vendidos · ' + brl(x.valor) + '<br>Pagos: ' + nf(x.pagos) + ' · Em aberto: ' + nf(x.abertos)) + '">' +
      '<span class="pos num">' + (i + 1) + '</span><span><span class="nome">' + esc(nomeCons(x.cn)) + '</span>' +
      '<span class="barra"><i class="pg-ok" style="width:' + (100 * x.pagos / max).toFixed(1) + '%"></i><i class="pg-ab" style="width:' +
      (100 * x.abertos / max).toFixed(1) + '%"></i></span></span><span class="val num">' + nf(x.vend) +
      '<span class="sub dim">' + brl(x.valor) + '</span></span></li>').join('') || '<li class="dim">Nenhuma venda neste recorte.</li>';
  }
  const COLS = [
    { k: 'd', t: 'Evento', v: (x) => x.d + ' ' + x.cm + ' ' + x.ev },
    { k: 'pl', t: 'Veículo', v: (x) => x.pl },
    { k: 'rz', t: 'Comprador', v: (x) => (x.rz || '').toLowerCase() },
    { k: 'la', t: 'Oferta', n: true, v: (x) => x.la || 0 },
    { k: 'rp', t: 'Resposta do comitente', v: (x) => x.rp },
    { k: 'stn', t: 'Status no sistema', v: (x) => x.stn },
    { k: 'vv', t: 'Valor da venda', n: true, v: (x) => x.vv || 0 },
    { k: 'pg', t: 'Pagamento', v: (x) => x.pg },
    { k: 'cn', t: 'Consultor', v: (x) => (x.cn || '~') },
    { k: 'cf', t: 'Conferência', v: (x) => x.cf }
  ];
  const casa = (x) => (!T.rp || x.rp === T.rp) && (!T.pg || x.pg === T.pg) && (!T.cf || x.cf === T.cf) &&
    (!busca || [x.pl, x.ch, x.ve, x.rz, x.cj, x.ev, x.cm, x.id, x.ct, nomeCons(x.cn)].join(' ').toLowerCase().indexOf(busca) >= 0);
  function filtradas() {
    const c = COLS.find((x) => x.k === ordem.k);
    return R.linhas.filter(casa).slice().sort((a, b) => {
      const va = c.v(a); const vb = c.v(b);
      return (va < vb ? -1 : va > vb ? 1 : a.id - b.id) * ordem.dir;
    });
  }
  function resposta(x) {
    let s = '<span class="tag ' + (RESP[x.rp] || '') + '">' + esc(x.rp) + '</span><span class="sub dim">' + esc(x.ro) + '</span>';
    if (x.vc !== null && x.vc !== undefined) s += '<span class="sub dim">Contra ' + brl(x.vc) + '</span>';
    return s;
  }
  function tabela() {
    const ls = filtradas();
    $('#n-tab').textContent = nf(ls.length) + (ls.length === 1 ? ' veículo' : ' veículos');
    $('#t-cab').innerHTML = '<tr>' + COLS.map((c) => '<th' + (c.n ? ' class="n"' : '') + '><button class="ord' + (ordem.k === c.k ? ' at' : '') +
      '" type="button" data-k="' + c.k + '">' + esc(c.t) + '<span class="seta-ord">' + (ordem.k === c.k ? (ordem.dir > 0 ? '▲' : '▼') : '') +
      '</span></button></th>').join('') + '</tr>';
    $('#t-corpo').innerHTML = ls.slice(0, mostra).map((x) => {
      const nt = x.nt.length ? ' data-dica="' + esc(x.nt.map(esc).join('<br>')) + '" tabindex="0"' : '';
      return '<tr><td><span class="forte sem-quebra">' + esc(x.cm) + '</span><span class="sub dim">' + dataBr(x.d).slice(0, 5) + ' · ' + esc(x.ev) + '</span></td>' +
        '<td class="sem-quebra"><span class="forte">' + esc(placaFmt(x.pl)) + '</span><span class="sub dim">' + esc(x.ve) + '</span>' +
        '<span class="sub dim">' + esc(x.an || '') + ' · anúncio ' + x.id + (x.ct ? ' · contrato ' + esc(x.ct) : '') + '</span></td>' +
        '<td><span>' + esc(x.rz || '—') + '</span><span class="sub dim">' + esc(cnpjFmt(x.cj)) + '</span></td>' +
        '<td class="n">' + brl(x.la) + '</td>' +
        '<td>' + resposta(x) + '</td>' +
        '<td>' + esc(x.stn || '—') + '<span class="sub dim">' + esc(x.ds) + '</span></td>' +
        '<td class="n">' + brl(x.vv) + '</td>' +
        '<td><span class="tag ' + (TAG_PG[x.pg] || '') + '">' + esc(x.pg) + '</span></td>' +
        '<td class="sem-quebra">' + (x.rz || x.cj ? esc(nomeCons(x.cn)) : '<span class="dim">—</span>') + '</td>' +
        '<td><span class="tag ' + (TAG_CF[x.cf] || '') + '"' + nt + '>' + esc(x.cf) + (x.nt.length ? ' ⓘ' : '') + '</span></td></tr>';
    }).join('') || '<tr><td colspan="' + COLS.length + '" class="dim">Nenhum veículo neste recorte.</td></tr>';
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
    const cab = ['Comitente', 'Data do evento', 'Evento', 'Anúncio', 'Placa', 'Chassi', 'Veículo', 'Ano/modelo', 'FIPE', 'Comprador', 'CNPJ',
      'Resposta do comitente', 'Resposta no arquivo', 'Valor da contra', 'Contrato', 'Status no sistema', 'Oferta no sistema', 'Valor da venda',
      'Status de pagamento', 'Consultor', 'Desfecho', 'Conferência', 'Observações'];
    const q = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return s.indexOf(';') >= 0 || s.indexOf('"') >= 0 || s.indexOf(String.fromCharCode(10)) >= 0 ? '"' + s.split('"').join('""') + '"' : s;
    };
    const ls = filtradas();
    const out = [cab.map(q).join(';')].concat(ls.map((x) => [x.cm, dataBr(x.d), x.ev, x.id, placaFmt(x.pl), x.ch, x.ve, x.an, brlc(x.fp),
      x.rz, cnpjFmt(x.cj), x.rp, x.ro, brlc(x.vc), x.ct, x.stn, brlc(x.la), brlc(x.vv), x.pg, nomeCons(x.cn), x.ds, x.cf, x.nt.join(' ')]
      .map(q).join(';')));
    const url = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + out.join(String.fromCharCode(13, 10))], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'resultados-comitentes-' + D.agora.slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  function kpiPe(el, pares) {
    el.innerHTML = pares.map((p) => '<div><dt>' + esc(p[0]) + '</dt><dd class="num">' + p[1] + '</dd></div>').join('');
  }
  function render() {
    R = calcula(D, F);
    const k = R.kpi;
    $('#k-resp').textContent = nf(k.n);
    kpiPe($('#p-resp'), [['Comitentes', nf(k.comitentes)], ['Com lance', nf(k.lance)]]);
    $('#k-aprov').textContent = k.lance ? pc(k.aprovado / k.lance) : '—';
    kpiPe($('#p-aprov'), [['Aprovados', nf(k.aprovado)], ['Aguardando', nf(k.aguardando)]]);
    $('#k-vend').textContent = nf(k.vendidos);
    kpiPe($('#p-vend'), [['Valor vendido', brl(k.valor)], ['Na contraproposta', nf(k.na_contra)]]);
    $('#k-pago').textContent = nf(k.pagos);
    kpiPe($('#p-pago'), [['Aguardando', nf(k.abertos)], ['Em aberto', brl(k.valor_aberto)]]);
    $('#n-funil').textContent = nf(k.n) + ' veículos';
    funil($('#funil'), R.funil);
    $('#n-cm').textContent = nf(R.porCm.length) + (R.porCm.length === 1 ? ' comitente' : ' comitentes');
    porCm($('#l-cm'), R.porCm, R.RS);
    const sem = D.arquivos.filter((a) => (!F.cm || a.comitente === F.cm) && a.situacao !== 'Resposta recebida').length;
    $('#n-arq').textContent = sem ? nf(sem) + ' sem resposta final' : 'todas recebidas';
    $('#n-arq').className = 'tag ' + (sem ? 'atencao' : 'ok');
    respostas($('#l-arq'));
    $('#n-cons').textContent = nf(k.vendidos) + ' vendidos';
    porCons($('#l-cons'), R.porCons);
    $('#n-conf').textContent = k.divergentes + k.pendentes ? nf(k.divergentes) + ' divergentes · ' + nf(k.pendentes) + ' pendentes' : 'tudo confere';
    $('#n-conf').className = 'tag ' + (k.divergentes ? 'ruim' : k.pendentes ? 'atencao' : 'ok');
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
  const datas = D.linhas.map((l) => l.d).filter(Boolean).sort();
  $('#sub').textContent = nf(D.arquivos.length) + ' comitentes · eventos de ' + dataBr(datas[0]).slice(0, 5) + ' a ' + dataBr(datas[datas.length - 1]);
  $('#gloss-lista').innerHTML = D.glossario.map((g) => '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>').join('');
  $('#gloss-n').textContent = D.glossario.length + ' termos';
  $('#gerado').textContent = dataHoraBr(D.agora);
  $('#carteira').textContent = dataHoraBr(D.carteira_em);
  $('#avisos').textContent = D.avisos.length ? ' · ' + D.avisos.join(' ') : '';
  render();
}
DADOS.glossario = [
  ['Resultado', 'O arquivo que cada comitente devolve depois do evento, com a decisão sobre cada veículo. Uma linha por anúncio.'],
  ['Resposta do comitente', 'A decisão lida do arquivo, num nome só para todos: Aprovado (aceita a oferta), Contraproposta (pede outro ' +
    'valor; só a LM manda), Recusado, Aguardando o comitente (ainda sem decisão) e Sem lance (o veículo não recebeu oferta).'],
  ['Resposta no arquivo', 'O texto como veio no arquivo: APROVAÇÃO LM na LM, STATUS no C6 e Condicional na VWFS. Comitente que ainda não ' +
    'respondeu (hoje BB e Mercado Pago) aparece pelo arquivo que a Cars2You mandou, como Aguardando o comitente.'],
  ['Com lance', 'Veículos com ao menos uma oferta, isto é, tudo menos Sem lance. A aprovação é calculada sobre eles.'],
  ['Aceitos', 'Respostas Aprovado ou Contraproposta. O funil segue com os que viraram venda e, desses, os pagos.'],
  ['Status no sistema', 'O status da negociação do anúncio no banco da Cars2You.'],
  ['Status de pagamento', 'Pago: negociação vendida, ou transação com pagamento confirmado. Em confirmação: aguardando ' +
    'confirmação de pagamento. Aguardando pagamento: venda fechada, boleto em aberto. Cancelada: venda ou transação cancelada. Sem venda: o resto.'],
  ['Oferta', 'A oferta atual da negociação no sistema (na LM, o valor do lance do arquivo).'],
  ['Valor da venda', 'A oferta vencedora no sistema, só para os vendidos. Na contraproposta, o valor acordado.'],
  ['Conferência', 'Confere: o sistema está como o comitente respondeu. Pendente: a negociação ainda espera o comitente ou o comprador. ' +
    'Divergente: o sistema contradiz a resposta. O ⓘ mostra o motivo.'],
  ['VWFS Pesados', 'Um lote pode ter duas linhas no arquivo do banco: o caminhão e o implemento do mesmo contrato. A resposta vale para o lote.'],
  ['Consultor', 'Responsável pela loja compradora na carteira comercial (pelo CNPJ; sem CNPJ, pela razão social).'],
  ['Exportar CSV', 'Baixa as linhas da tabela no recorte atual. Só funciona com o HTML salvo no computador e aberto no navegador.']
];
const ICONE = {
  caixa: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  martelo: '<path d="M14 4l6 6"/><path d="M11 7l6 6"/><path d="M12.5 5.5l-6 6 3 3 6-6"/><path d="M8 13l-5 5 2 2 5-5"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5"/><path d="M12 6v2M12 16v2"/>',
  funil: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  troca: '<path d="M7 7h11l-3-3"/><path d="M17 17H6l3 3"/>',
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
  '.topo-acoes select.ctrl{width:168px;text-overflow:ellipsis}@media (min-width:1101px){.topo-acoes{flex-wrap:nowrap}}',
  '.marca svg.logo{fill:#3A4552}[data-tema="escuro"] .marca svg.logo{fill:#FFFFFF}',
  ':root{--r-apr:#0E7C5A;--r-con:#A05F00;--r-ret:#C2452D;--pg-ab:#2F63C9}',
  '[data-tema="escuro"]{--r-apr:#2EA878;--r-con:#BE9028;--r-ret:#E0705A;--pg-ab:#487DEA}',
  '.r-apr{background:var(--r-apr)}.r-con{background:var(--r-con)}.r-ret{background:var(--r-ret)}',
  '.pg-ok{background:var(--r-apr)}.pg-ab{background:var(--pg-ab)}',
  '.tag.r-apr,.tag.r-con,.tag.r-ret{color:var(--texto)}',
  '.tag.r-apr{background:color-mix(in srgb,var(--r-apr) 22%,transparent)}',
  '.tag.r-con{background:color-mix(in srgb,var(--r-con) 22%,transparent)}',
  '.tag.r-ret{background:color-mix(in srgb,var(--r-ret) 22%,transparent)}',
  '#dica-g{position:fixed;z-index:40;width:max-content;max-width:min(340px,92vw);background:var(--superficie);',
  'color:var(--texto);border:1px solid var(--borda-forte);border-radius:var(--r-p);box-shadow:var(--sombra);',
  'padding:8px 10px;font-size:12px;line-height:1.5;pointer-events:none;font-variant-numeric:tabular-nums}',
  '.legenda{display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:var(--texto-2);margin:-4px 0 12px}',
  '.amostra{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}',
  '.graf .col-a{fill:var(--acento-cheio)}.graf .base{stroke:var(--borda-forte);stroke-width:1}',
  '.graf .alvo{fill:transparent}.graf .alvo:hover,.graf .alvo:focus{fill:var(--acento-veu);outline:none}',
  '.g2 > .cartao{min-width:0}.c-flex{display:flex;flex-direction:column}',
  '.funil-g{flex:1;display:flex;justify-content:center;align-items:center}.funil-svg{max-width:640px}',
  '.funil-svg .f-rot{fill:var(--texto);font-size:13px;font-weight:600}',
  '.funil-svg .f-pc{fill:var(--texto);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}',
  '.funil-svg .f-forma{fill:color-mix(in srgb,var(--acento-cheio) 20%,transparent);stroke:color-mix(in srgb,var(--acento-cheio) 45%,transparent);stroke-width:1;stroke-linejoin:round}',
  '.funil-svg .f-forma:hover,.funil-svg .f-forma:focus{fill:color-mix(in srgb,var(--acento-cheio) 30%,transparent);outline:none}',
  '[data-tema="escuro"] .funil-svg .f-forma{fill:rgba(255,255,255,.09);stroke:rgba(255,255,255,.20)}',
  '[data-tema="escuro"] .funil-svg .f-forma:hover,[data-tema="escuro"] .funil-svg .f-forma:focus{fill:rgba(255,255,255,.15)}',
  '.funil-svg .f-txt{fill:var(--texto);font-size:13px;font-weight:650;font-variant-numeric:tabular-nums;pointer-events:none}',
  '.funil-svg .f-conv{fill:var(--texto-3);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}',
  '.ev{list-style:none;margin:0;padding:0;display:grid;gap:12px}',
  '.ev li{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) auto;gap:12px;align-items:center;border-radius:6px}',
  '.ev li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.ev .nome{font-size:12.5px;line-height:1.3}',
  '.ev .pilha{display:flex;height:12px;border-radius:4px;overflow:hidden;background:var(--acento-veu)}',
  '.ev .pilha i{display:block;height:100%}.ev .val{font-weight:700;font-size:13px;min-width:28px;text-align:right}',
  '.rank li{border-radius:6px}.rank li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.rank .barra{display:flex}.rank .barra i{border-radius:0}.rank .val{text-align:right}',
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
  '.tag[data-dica]{cursor:help}.mais{margin-top:12px}.tag.nada{background:none;color:var(--texto-3);padding:0;font-weight:500}'
].join('');
const legenda = (pares) => '<div class="legenda">' + pares.map((o) => '<span><span class="amostra ' + o[0] + '"></span>' + o[1] + '</span>').join('') + '</div>';
const opcoes = (lista) => lista.map((o) => '<option value="' + o + '">' + o + '</option>').join('');
const CSS_EXTRA = [
  ':root{--r-agu:#2F63C9;--r-sem:#AEB6C0}[data-tema="escuro"]{--r-agu:#487DEA;--r-sem:rgba(255,255,255,.26)}',
  '.r-agu{background:var(--r-agu)}.r-sem{background:var(--r-sem)}',
  '.tag.r-agu,.tag.r-sem{color:var(--texto)}',
  '.tag.r-agu{background:color-mix(in srgb,var(--r-agu) 22%,transparent)}.tag.r-sem{background:color-mix(in srgb,var(--r-sem) 35%,transparent)}',
  'table.arq{width:100%}table.arq td{padding:9px 8px;border-bottom:1px solid var(--borda);vertical-align:top;font-size:12.5px;text-align:left}',
  'table.arq .forte{font-weight:700}.forte.sem-quebra{white-space:nowrap}',
  'table.arq tr:last-child td{border-bottom:0}'
].join('');
const dadosJs = JSON.stringify(DADOS).split('<').join(String.fromCharCode(92) + 'u003c');
const html = '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Painel de Resultados · Comitentes</title><style>' + CSS_TEMA + CSS_PAINEL + CSS_EXTRA + '</style></head><body>' +
  '<header class="topo"><div class="topo-in">' +
  '<span class="marca">' + LOGO_EXTENSA + LOGO_CURTA + '</span>' +
  '<div class="topo-tit"><h1>Painel de Resultados</h1><p class="sub" id="sub"></p></div>' +
  '<div class="topo-acoes">' +
  '<select class="ctrl" id="f-cm" aria-label="Comitente"></select>' +
  '<select class="ctrl" id="f-ev" aria-label="Evento"></select>' +
  '<select class="ctrl" id="f-cn" aria-label="Consultor"></select>' +
  '<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button>' +
  '</div></div></header><div id="dica-g" hidden></div>' +
  '<main class="area">' +
  '<section class="g4" aria-label="Indicadores">' +
  kpiCartao('caixa', 'Veículos no resultado', 'resp') + kpiCartao('ok', 'Aprovação direta', 'aprov') +
  kpiCartao('martelo', 'Vendidos', 'vend') + kpiCartao('moeda', 'Pagos', 'pago') +
  '</section>' +
  '<section class="g2">' +
  '<article class="cartao c-flex">' + topoCartao('funil', 'Do resultado ao pagamento', 'n-funil') + '<div class="funil-g" id="funil"></div></article>' +
  '<article class="cartao">' + topoCartao('cal', 'Resposta por comitente', 'n-cm') +
  legenda([['r-apr', 'Aprovado'], ['r-con', 'Contraproposta'], ['r-agu', 'Aguardando o comitente'], ['r-ret', 'Recusado'], ['r-sem', 'Sem lance']]) +
  '<ul class="ev" id="l-cm"></ul></article>' +
  '</section>' +
  '<section class="g2">' +
  '<article class="cartao">' + topoCartao('troca', 'Respostas recebidas', 'n-arq') +
  '<div class="rolo"><table class="arq"><tbody id="l-arq"></tbody></table></div></article>' +
  '<article class="cartao">' + topoCartao('gente', 'Vendas por consultor', 'n-cons') + legenda([['pg-ok', 'Pagos'], ['pg-ab', 'Em aberto']]) +
  '<ol class="rank" id="l-cons"></ol></article>' +
  '</section>' +
  '<section class="cartao">' + topoCartao('tabela', 'Veículos', 'n-tab') +
  '<div class="barra-tab"><input class="ctrl" id="busca" type="search" placeholder="Buscar placa, chassi, veículo, comprador, CNPJ, anúncio, contrato…" aria-label="Buscar">' +
  '<select class="ctrl" id="t-rp" aria-label="Resposta do comitente"><option value="">Todas as respostas</option>' +
  opcoes(['Aprovado', 'Contraproposta', 'Aguardando o comitente', 'Recusado', 'Sem lance']) + '</select>' +
  '<select class="ctrl" id="t-pg" aria-label="Pagamento"><option value="">Todo pagamento</option>' +
  opcoes(['Pago', 'Aguardando pagamento', 'Em confirmação', 'Cancelada', 'Sem venda']) + '</select>' +
  '<select class="ctrl" id="t-cf" aria-label="Conferência"><option value="">Toda conferência</option>' +
  opcoes(['Divergente', 'Pendente', 'Confere', 'Não encontrado']) + '</select>' +
  '<span class="tag" id="n-conf">—</span>' +
  '<button class="botao" id="exporta" type="button" data-dica="<b>Para baixar o CSV</b>, salve este HTML no computador ' +
  '(no SharePoint, Baixar; ou Ctrl+S) e abra o arquivo salvo no navegador."><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.baixar + '</svg>Exportar CSV</button></div>' +
  '<div class="rolo alto"><table class="dens"><thead id="t-cab"></thead><tbody id="t-corpo"></tbody></table></div>' +
  '<button class="botao mais" id="mais" type="button" hidden></button>' +
  '</section>' +
  '<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
  '<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span>' +
  '</summary><dl id="gloss-lista"></dl></details>' +
  '<p class="rodape">Atualizado em <span id="gerado">—</span> · arquivos de resultado dos comitentes por e-mail e banco da plataforma Cars2You · ' +
  'carteira comercial de <span id="carteira">—</span><span id="avisos"></span></p>' +
  '</main><script>' + calcula.toString() + APP.toString() + 'APP(' + dadosJs + ');</script></body></html>';
const todos = calcula(DADOS, { cm: '', ev: '', cn: '' });
const resumo = { agora: DADOS.agora, anuncios: DADOS.linhas.length, kpi: todos.kpi, funil: todos.funil,
  por_comitente: todos.porCm, arquivos: DADOS.arquivos.length, avisos: DADOS.avisos, bytes_html: html.length };
if (CSS_TEMA.length < 5000) throw new Error('CSS do tema nao injetado (rode _aplica-modelo.js)');
if (LOGO_EXTENSA.indexOf('<svg') !== 0 || LOGO_CURTA.indexOf('<svg') !== 0) throw new Error('logos nao injetadas (rode _aplica-modelo.js)');
return [{ json: { html: html, resumo: resumo } }];
