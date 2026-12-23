/* Carteira de Clientes — o código que roda no navegador (Parte 5 do PLANO).
   A página chega do n8n com DADOS já dentro (abrir = 1 execução, nenhum fetch ao abrir). Recarregar busca
   ./carteira-dados; salvar manda POST a ./carteira-salvar e aplica a linha devolvida. Listas, campos e
   permissões vêm de DADOS, nada fixo aqui. Sem biblioteca. */
(function () {
  'use strict';
  var D = window.__CARTEIRA__;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var fmt = function (n) { return Number(n).toLocaleString('pt-BR'); };
  var pct = function (a, b) { return b ? (100 * a / b).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—'; };
  var I = {};
  var LISTA_TODOS = '__todos__';
  var estado = { ordem: 'razao_social', dir: 1, pagina: 0, porPagina: 50, aberta: null };

  /* ── datas: tudo em AAAA-MM-DD, no relógio de quem abre ── */
  function hojeTxt(desloc) {
    var d = new Date(); d.setDate(d.getDate() + (desloc || 0));
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function dataBr(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : (s || ''); }
  function data(l, col) { var v = l[I[col]]; return /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : ''; }

  function indexar() {
    I = {};
    D.campos.forEach(function (c, i) { I[c.col] = i; });
  }
  var v = function (l, col) { return l[I[col]] === undefined ? '' : l[I[col]]; };

  /* ── situação da próxima ação ── */
  function prox(l) {
    var d = data(l, 'data_proxima_acao');
    if (!d) return 'sem';
    var h = hojeTxt();
    if (d < h) return 'vencida';
    if (d === h) return 'hoje';
    if (d <= hojeTxt(7)) return '7d';
    return 'futura';
  }
  function contatada30(l) { var d = data(l, 'data_ultimo_contato'); return !!d && d >= hojeTxt(-30) && d <= hojeTxt(); }

  /* ── filtros ── */
  var FILTROS = [
    { id: 'f-consultor', col: 'consultor', rot: 'Consultor' },
    { id: 'f-carteira', col: 'carteira', rot: 'Carteira' },
    { id: 'f-uf', col: 'uf', rot: 'UF' },
    { id: 'f-temperatura', col: 'temperatura', rot: 'Temperatura' },
    { id: 'f-prioridade', col: 'prioridade', rot: 'Prioridade' },
    { id: 'f-situacao', col: 'situacao_cliente', rot: 'Situação do cliente' },
    { id: 'f-origem', col: 'origem_consultor', rot: 'Distribuição' }
  ];
  var ORIGEM_CONS = { '': 'Planilha', marketing: 'Marketing', distribuicao: 'Distribuição automática', manual: 'Troca à mão' };
  function rotuloFiltro(col, x) { return col === 'origem_consultor' ? ORIGEM_CONS[x] || x : x === '' ? '(vazio)' : x; }
  /* selo das lojas que a regra das 5h30 entregou ao consultor (23/12) */
  function selo(l) {
    if (v(l, 'origem_consultor') !== 'distribuicao') return '';
    var d = dataBr(v(l, 'distribuido_em'));
    return '<span class="tag selo" title="Distribuição automática' + (d ? ' em ' + esc(d) : '') + '">Distribuição automática</span>';
  }
  /* Conta de consultor (consultor preenchido e sem troca de consultor): o filtro fica travado na carteira dela.
     Donizeti e admin (sem consultor na conta) veem todas. */
  function trava() { return D.eu.consultor && !D.eu.pode_trocar_consultor ? D.eu.consultor : ''; }
  function distintos(col) {
    var s = {};
    D.linhas.forEach(function (l) { var x = v(l, col); s[x] = 1; });
    return Object.keys(s).sort(function (a, b) { return a.localeCompare(b, 'pt-BR', { numeric: true }); });
  }
  function montarFiltros(manter) {
    FILTROS.forEach(function (f) {
      var el = $('#' + f.id);
      var antes = manter ? el.value : null;
      var op = f.col === 'consultor' ? D.listas.consultores.slice() : distintos(f.col);
      distintos(f.col).forEach(function (x) { if (op.indexOf(x) < 0) op.push(x); });
      el.innerHTML = '<option value="' + LISTA_TODOS + '">Todos</option>' + op.map(function (x) {
        return '<option value="' + esc(x) + '">' + esc(rotuloFiltro(f.col, x)) + '</option>';
      }).join('');
      if (antes !== null && (antes === LISTA_TODOS || op.indexOf(antes) >= 0)) el.value = antes;
    });
    var t = trava(), fc = $('#f-consultor');
    fc.disabled = !!t;
    fc.title = t ? 'Travado na sua carteira' : '';
    if (t) fc.innerHTML = '<option value="' + esc(t) + '">' + esc(t) + '</option>';
    else if (!manter && D.eu.consultor && D.listas.consultores.indexOf(D.eu.consultor) >= 0) fc.value = D.eu.consultor;
  }
  /* `menos`: os filtros que o próprio gráfico controla ficam fora da conta dele, para as outras opções seguirem à vista */
  function filtradas(menos) {
    menos = menos || {};
    var sel = {}, sem = menos.semana ? null : estado.semana;
    FILTROS.forEach(function (f) { var x = $('#' + f.id).value; if (x !== LISTA_TODOS && !menos[f.col]) sel[f.col] = x; });
    if (trava()) sel.consultor = trava();
    var pa = $('#f-prox').value;
    var q = $('#f-busca').value.trim().toLowerCase();
    var qd = q.replace(/\D/g, '');
    return D.linhas.filter(function (l) {
      for (var c in sel) if (v(l, c) !== sel[c]) return false;
      if (sem) { var dc = data(l, 'data_ultimo_contato'); if (!dc || dc < sem.de || dc > sem.ate) return false; }
      if (pa !== LISTA_TODOS) {
        var p = prox(l);
        if (pa === 'vencida' && p !== 'vencida') return false;
        if (pa === 'hoje' && p !== 'hoje') return false;
        if (pa === '7d' && ['hoje', '7d'].indexOf(p) < 0) return false;
        if (pa === 'sem' && p !== 'sem') return false;
      }
      if (q) {
        var nome = (v(l, 'razao_social') + ' ' + v(l, 'cidade') + ' ' + v(l, 'contato')).toLowerCase();
        if (nome.indexOf(q) < 0 && !(qd.length >= 3 && v(l, 'cnpj').indexOf(qd) >= 0)) return false;
      }
      return true;
    });
  }
  function contaFiltros() {
    var at = ativos(), n = at.length;
    var el = $('#aba-n'); el.textContent = n; el.hidden = !n;
    $('#ativos').innerHTML = n ? at.map(function (a) {
      return '<button type="button" class="ativo" data-tira="' + a[0] + '" title="Tirar este filtro">' + esc(a[1] + ': ' + a[2]) + ' <span aria-hidden="true">×</span></button>';
    }).join('') + '<button type="button" class="link" data-tira="tudo">Limpar filtros</button>' : 'Clique nos gráficos para filtrar.';
  }
  function ativos() {
    var r = [];
    FILTROS.forEach(function (f) { var e = $('#' + f.id); if (!e.disabled && e.value !== LISTA_TODOS) r.push([f.id, f.rot, rotuloFiltro(f.col, e.value)]); });
    if (estado.semana) r.push(['semana', 'Último contato', dataBr(estado.semana.de).slice(0, 5) + ' a ' + dataBr(estado.semana.ate)]);
    var p = $('#f-prox');
    if (p.value !== LISTA_TODOS) r.push(['f-prox', 'Próxima ação', p.options[p.selectedIndex].text]);
    if ($('#f-busca').value.trim()) r.push(['f-busca', 'Busca', $('#f-busca').value.trim()]);
    return r;
  }
  function tirar(id) {
    if (id === 'tudo' || id === 'semana') estado.semana = null;
    if (id === 'tudo' || id === 'f-busca') $('#f-busca').value = '';
    FILTROS.map(function (f) { return f.id; }).concat('f-prox').forEach(function (f) {
      if ((id === 'tudo' || id === f) && !$('#' + f).disabled) $('#' + f).value = LISTA_TODOS;
    });
    estado.pagina = 0; render();
  }

  /* ── filtros cruzados: clicar num gráfico filtra os outros, os indicadores e a tabela; clicar de novo solta ── */
  function selDe(col) { return $('#' + FILTROS.filter(function (f) { return f.col === col; })[0].id); }
  function escolhido(col) { var x = selDe(col); return x.disabled || x.value === LISTA_TODOS ? null : x.value; }
  function apaga(col, x) { var e = escolhido(col); return e !== null && e !== x; }
  function acende(col, x) { return escolhido(col) === x; }
  function atrFiltro(col, x) {
    if (selDe(col).disabled) return '';
    return ' role="button" tabindex="0" aria-pressed="' + acende(col, x) + '" data-filtro="' + col + '" data-valor="' + esc(x) + '"';
  }
  function cruzar(e) {
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    var a = e.target.closest('[data-filtro],[data-calor],[data-semana]');
    if (!a) return;
    if (e.type === 'keydown') e.preventDefault();
    var alterna = function (col, x) { var s = selDe(col); s.value = s.value === x ? LISTA_TODOS : x; };
    var chave, d = a.dataset;
    if (d.semana) {
      chave = '[data-semana="' + d.semana + '"]';
      var p = d.semana.split('|');
      estado.semana = estado.semana && estado.semana.de === p[0] ? null : { de: p[0], ate: p[1] };
    } else if (d.calor !== undefined) {
      chave = '[data-calor="' + CSS.escape(d.calor) + '"]';
      var c = d.calor.split('|'), P = selDe('prioridade'), T = selDe('temperatura');
      var ja = P.value === c[0] && T.value === c[1];
      P.value = ja ? LISTA_TODOS : c[0]; T.value = ja ? LISTA_TODOS : c[1];
    } else {
      chave = '[data-filtro="' + d.filtro + '"][data-valor="' + CSS.escape(d.valor) + '"]';
      alterna(d.filtro, d.valor);
    }
    estado.pagina = 0; render();
    var volta = $(chave); if (volta) volta.focus({ preventScroll: true });
  }

  /* ── KPIs ── */
  function kpi(id, val, pe) {
    $('#k-' + id).textContent = val;
    $('#p-' + id).innerHTML = pe.map(function (p) { return '<div><dt>' + esc(p[0]) + '</dt><dd class="num">' + esc(p[1]) + '</dd></div>'; }).join('');
  }
  function kpis(L) {
    var n = L.length;
    var leves = L.filter(function (l) { return v(l, 'carteira') === 'leves'; }).length;
    var pes = L.filter(function (l) { return v(l, 'carteira') === 'pesados'; }).length;
    kpi('lojas', fmt(n), [['Leves', fmt(leves)], ['Pesados', fmt(pes)]]);
    var c30 = L.filter(contatada30).length;
    var nunca = L.filter(function (l) { return !data(l, 'data_ultimo_contato'); }).length;
    kpi('c30', pct(c30, n), [['Lojas', fmt(c30)], ['Sem contato registrado', fmt(nunca)]]);
    var pr = { vencida: 0, hoje: 0, '7d': 0 };
    L.forEach(function (l) { var p = prox(l); if (p in pr) pr[p]++; });
    kpi('venc', fmt(pr.vencida), [['Para hoje', fmt(pr.hoje)], ['Próximos 7 dias', fmt(pr['7d'])]]);
    var neg = L.filter(function (l) { return v(l, 'situacao_cliente') === 'Em negociação'; }).length;
    var pend = L.filter(function (l) { return /^Sim/.test(v(l, 'pendencia_financeira')); }).length;
    var cad = L.filter(function (l) { var c = v(l, 'cadastro_confere'); return c && c !== 'Sim'; }).length;
    kpi('neg', fmt(neg), [['Com pendência financeira', fmt(pend)], ['Cadastro a corrigir', fmt(cad)]]);
  }

  /* ── gráficos ── */
  function porConsultor(L) {
    var g = {};
    L.forEach(function (l) {
      var c = v(l, 'consultor');
      g[c] = g[c] || { t: 0, c: 0 };
      g[c].t++; if (contatada30(l)) g[c].c++;
    });
    var arr = Object.keys(g).map(function (k) { return { nome: k, t: g[k].t, c: g[k].c }; }).sort(function (a, b) { return b.t - a.t; });
    var topo = arr.length ? arr[0].t : 1;
    $('#n-cons').textContent = arr.length + ' consultor(es)';
    $('#r-cons').innerHTML = arr.map(function (r, i) {
      var nome = r.nome || '(vazio)';
      return '<li' + (apaga('consultor', r.nome) ? ' class="apagado"' : '') + atrFiltro('consultor', r.nome) + ' title="' + esc(nome + ': ' + fmt(r.t) + ' lojas, ' + fmt(r.c) + ' contatadas em 30 dias (' + pct(r.c, r.t) + ')') + '">' +
        '<span class="pos num">' + (i + 1) + '</span><span><span class="nome">' + esc(nome) + '</span>' +
        '<span class="barra"><i class="c30" style="width:' + (100 * r.c / topo).toFixed(1) + '%"></i>' +
        '<i class="resto" style="width:' + (100 * (r.t - r.c) / topo).toFixed(1) + '%"></i></span></span>' +
        '<span class="val num">' + fmt(r.t) + ' <span class="dim">· ' + pct(r.c, r.t) + '</span></span></li>';
    }).join('') || '<li class="dim">Nenhuma loja no filtro.</li>';
  }
  function porSituacao(L) {
    var ordem = (D.listas.situacao_cliente || []).slice();
    var g = {};
    L.forEach(function (l) { var s = v(l, 'situacao_cliente'); g[s] = (g[s] || 0) + 1; });
    Object.keys(g).forEach(function (k) { if (ordem.indexOf(k) < 0) ordem.push(k); });
    var arr = ordem.filter(function (k) { return g[k]; }).map(function (k) { return { nome: k, n: g[k] }; });
    var topo = Math.max.apply(null, arr.map(function (r) { return r.n; }).concat([1]));
    $('#r-sit').innerHTML = arr.map(function (r, i) {
      var fora = (D.listas.situacao_cliente || []).indexOf(r.nome) < 0 && r.nome !== '';
      var nome = r.nome || '(sem situação)';
      return '<li' + (apaga('situacao_cliente', r.nome) ? ' class="apagado"' : '') + atrFiltro('situacao_cliente', r.nome) + ' title="' + esc(nome + ': ' + fmt(r.n) + ' lojas (' + pct(r.n, L.length) + ')') + '">' +
        '<span class="pos num">' + (i + 1) + '</span><span><span class="nome">' + esc(nome) + (fora ? ' <span class="fora">(fora da lista)</span>' : '') +
        '</span><span class="barra"><i style="width:' + (100 * r.n / topo).toFixed(1) + '%"></i></span></span>' +
        '<span class="val num">' + fmt(r.n) + ' <span class="dim">· ' + pct(r.n, L.length) + '</span></span></li>';
    }).join('') || '<li class="dim">Nenhuma loja no filtro.</li>';
  }
  function semanas(L) {
    /* últimas 12 semanas (segunda a domingo), pela data do último contato de cada loja */
    var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    var seg = new Date(hoje); seg.setDate(seg.getDate() - ((seg.getDay() + 6) % 7));
    var txt = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
    var s = [];
    for (var i = 11; i >= 0; i--) {
      var a = new Date(seg); a.setDate(a.getDate() - 7 * i);
      var b = new Date(a); b.setDate(b.getDate() + 6);
      s.push({ de: txt(a), ate: txt(b), rot: ('0' + a.getDate()).slice(-2) + '/' + ('0' + (a.getMonth() + 1)).slice(-2), v: 0 });
    }
    L.forEach(function (l) {
      var d = data(l, 'data_ultimo_contato');
      if (!d) return;
      for (var k = 0; k < s.length; k++) if (d >= s[k].de && d <= s[k].ate) { s[k].v++; break; }
    });
    desenhaLinha($('#g-sem'), s);
  }
  function desenhaLinha(svg, serie) {
    var W = 800, H = 260, L = 12, R = 12, T = 26, B = 30, iw = W - L - R, ih = H - T - B;
    var max = Math.max.apply(null, serie.map(function (p) { return p.v; }).concat([1]));
    var x = function (i) { return L + iw * i / Math.max(1, serie.length - 1); };
    var y = function (val) { return T + ih - ih * val / (max * 1.15); };
    var pts = serie.map(function (d, i) { return [x(i), y(d.v)]; });
    var linha = pts.map(function (c, i) { return (i ? 'L' : 'M') + c[0].toFixed(1) + ' ' + c[1].toFixed(1); }).join(' ');
    var p = ['<defs><linearGradient id="veu-serie" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--acento-cheio)" stop-opacity=".30"/>' +
      '<stop offset="100%" stop-color="var(--acento-cheio)" stop-opacity="0"/></linearGradient></defs>'];
    p.push('<path class="area-serie" d="' + linha + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + (T + ih) + ' L' + pts[0][0].toFixed(1) + ' ' + (T + ih) + ' Z"/>');
    p.push('<path class="serie" d="' + linha + '"/>');
    serie.forEach(function (d, i) {
      p.push('<circle class="ponto" cx="' + pts[i][0].toFixed(1) + '" cy="' + pts[i][1].toFixed(1) + '" r="3"/>');
      p.push('<text class="rotulo" x="' + pts[i][0].toFixed(1) + '" y="' + (pts[i][1] - 11).toFixed(1) + '" text-anchor="middle">' + fmt(d.v) + '</text>');
      p.push('<text class="eixo" x="' + pts[i][0].toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(d.rot) + '</text>');
    });
    /* a faixa clicável de cada semana, por cima de tudo */
    var passo = iw / Math.max(1, serie.length - 1);
    serie.forEach(function (d, i) {
      var a = Math.max(0, pts[i][0] - passo / 2), b = Math.min(W, pts[i][0] + passo / 2);
      var on = !!estado.semana && estado.semana.de === d.de;
      var t = esc('Semana de ' + dataBr(d.de) + ' a ' + dataBr(d.ate) + ': ' + fmt(d.v) + ' lojas');
      p.push('<rect class="alvo' + (on ? ' sel' : '') + '" x="' + a.toFixed(1) + '" y="1" width="' + (b - a).toFixed(1) + '" height="' + (H - 2) +
        '" rx="4" role="button" tabindex="0" aria-pressed="' + on + '" aria-label="' + t + '" data-semana="' + d.de + '|' + d.ate + '"><title>' + t + '</title></rect>');
    });
    svg.setAttribute('role', 'group');
    svg.innerHTML = p.join('');
  }
  function calor(L) {
    var temps = distintos('temperatura').filter(function (t) { return t; });
    var prios = distintos('prioridade').filter(function (t) { return t; });
    var g = {}, max = 1;
    L.forEach(function (l) {
      var k = v(l, 'prioridade') + '|' + v(l, 'temperatura');
      g[k] = (g[k] || 0) + 1; if (g[k] > max) max = g[k];
    });
    var h = '<thead><tr><th></th>' + temps.map(function (t) { return '<th' + (acende('temperatura', t) ? ' class="sel"' : '') + atrFiltro('temperatura', t) + '>' + esc(t) + '</th>'; }).join('') + '</tr></thead><tbody>';
    prios.forEach(function (p) {
      h += '<tr><th' + (acende('prioridade', p) ? ' class="sel"' : '') + atrFiltro('prioridade', p) + '>' + esc(p) + '</th>' + temps.map(function (t) {
        var n = g[p + '|' + t] || 0;
        var a = n ? (8 + 52 * n / max).toFixed(0) : 0;
        var dois = acende('prioridade', p) && acende('temperatura', t);
        return '<td class="num' + (n ? '' : ' vz') + (dois ? ' sel' : apaga('prioridade', p) || apaga('temperatura', t) ? ' apagado' : '') + '"' +
          (n || dois ? ' role="button" tabindex="0" aria-pressed="' + dois + '" data-calor="' + esc(p + '|' + t) + '"' : '') + ' style="' + (n ? 'background:color-mix(in srgb,var(--acento-cheio) ' + a + '%,transparent)' : '') +
          '" title="' + esc(p + ' · ' + t + ': ' + fmt(n) + ' lojas') + '">' + (n ? fmt(n) : '·') + '</td>';
      }).join('') + '</tr>';
    });
    $('#t-calor').innerHTML = h + '</tbody>';
  }

  /* ── tabela ── */
  var COLS = [
    { col: 'prioridade', rot: 'Prioridade' },
    { col: 'razao_social', rot: 'Lojista' },
    { col: 'cidade', rot: 'Cidade/UF' },
    { col: 'consultor', rot: 'Consultor' },
    { col: 'temperatura', rot: 'Temperatura' },
    { col: 'data_ultimo_contato', rot: 'Último contato' },
    { col: 'situacao_cliente', rot: 'Situação' },
    { col: 'data_proxima_acao', rot: 'Próxima ação' }
  ];
  var ICO_HIST = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 109-9 9 9 0 00-7 3.3L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>';
  function tabela(L) {
    var o = estado.ordem, dir = estado.dir;
    var arr = L.slice().sort(function (a, b) {
      var x = v(a, o), y = v(b, o);
      if (x === y) return v(a, 'razao_social').localeCompare(v(b, 'razao_social'), 'pt-BR');
      if (x === '') return 1;
      if (y === '') return -1;
      return dir * String(x).localeCompare(String(y), 'pt-BR', { numeric: true });
    });
    var paginas = Math.max(1, Math.ceil(arr.length / estado.porPagina));
    if (estado.pagina >= paginas) estado.pagina = paginas - 1;
    var ini = estado.pagina * estado.porPagina;
    var vis = arr.slice(ini, ini + estado.porPagina);
    $('#n-tab').textContent = fmt(arr.length) + ' lojas';
    $('#tab-cab').innerHTML = '<tr>' + COLS.map(function (c) {
      var at = c.col === o;
      return '<th><button type="button" class="ord' + (at ? ' at' : '') + '" data-col="' + c.col + '">' + c.rot +
        '<span class="seta-ord">' + (at ? (dir > 0 ? '▲' : '▼') : '') + '</span></button></th>';
    }).join('') + '<th>Histórico</th></tr>';
    var IDX_CNPJ = I.cnpj;
    $('#tab-corpo').innerHTML = vis.map(function (l) {
      var p = prox(l);
      var tagP = p === 'vencida' ? ' <span class="tag ruim">vencida</span>' : p === 'hoje' ? ' <span class="tag atencao">hoje</span>' : '';
      var acao = v(l, 'proxima_acao');
      return '<tr data-cnpj="' + esc(l[IDX_CNPJ]) + '">' +
        '<td>' + esc(v(l, 'prioridade')) + '</td>' +
        '<td><button type="button" class="loja" data-cnpj="' + esc(l[IDX_CNPJ]) + '">' + esc(v(l, 'razao_social') || '(sem nome)') + '</button>' +
        '<span class="sub2">' + esc(cnpjFmt(l[IDX_CNPJ])) + '</span></td>' +
        '<td>' + esc(v(l, 'cidade')) + (v(l, 'uf') ? '/' + esc(v(l, 'uf')) : '') + '</td>' +
        '<td>' + esc(v(l, 'consultor')) + selo(l) + '</td>' +
        '<td>' + esc(v(l, 'temperatura')) + '</td>' +
        '<td class="num">' + esc(dataBr(v(l, 'data_ultimo_contato'))) + '</td>' +
        '<td>' + esc(v(l, 'situacao_cliente')) + '</td>' +
        '<td>' + (acao ? esc(acao) : '<span class="dim">—</span>') + '<span class="sub2">' + esc(dataBr(v(l, 'data_proxima_acao'))) + tagP + '</span></td>' +
        '<td><button type="button" class="hist" data-cnpj="' + esc(l[IDX_CNPJ]) + '" title="Ver o histórico" aria-label="Ver o histórico de ' + esc(v(l, 'razao_social')) + '">' + ICO_HIST + '</button></td></tr>';
    }).join('') || '<tr><td colspan="' + (COLS.length + 1) + '" class="dim">Nenhuma loja no filtro.</td></tr>';
    $('#pg-info').textContent = arr.length ? 'Página ' + (estado.pagina + 1) + ' de ' + paginas + ' · ' + (ini + 1) + '–' + (ini + vis.length) + ' de ' + fmt(arr.length) : '';
    $('#pg-ant').disabled = estado.pagina === 0;
    $('#pg-prox').disabled = estado.pagina >= paginas - 1;
  }
  function cnpjFmt(c) {
    c = String(c || '');
    return /^\d{14}$/.test(c) ? c.slice(0, 2) + '.' + c.slice(2, 5) + '.' + c.slice(5, 8) + '/' + c.slice(8, 12) + '-' + c.slice(12) : c;
  }

  /* ── CSV da tabela filtrada, todas as colunas ── */
  function csv() {
    if (trava()) return;
    var L = filtradas();
    var cel = function (x) { x = String(x === null || x === undefined ? '' : x); return /[";\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    var linhas = [D.campos.map(function (c) { return cel(c.rot); }).join(';')].concat(L.map(function (l) {
      return D.campos.map(function (c, i) { return cel(c.col === 'cnpj' ? cnpjFmt(l[i]) : l[i]); }).join(';');
    }));
    var blob = new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'carteira-clientes-' + hojeTxt() + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ── tudo ── */
  function render() {
    var L = filtradas();
    contaFiltros();
    kpis(L); tabela(L);
    porConsultor(filtradas({ consultor: 1 })); porSituacao(filtradas({ situacao_cliente: 1 }));
    semanas(filtradas({ semana: 1 })); calor(filtradas({ prioridade: 1, temperatura: 1 }));
    $('#lido').textContent = D.lido_em ? D.lido_em.slice(11, 16) : '—';
    $('#quem').textContent = D.eu.nome + (D.eu.pode_gravar ? '' : ' · só leitura');
    $('#rod-lido').textContent = dataBr(String(D.lido_em || '').slice(0, 10)) + ' ' + String(D.lido_em || '').slice(11, 16);
    $('#rod-imp').textContent = D.importado_em ? dataBr(D.importado_em.slice(0, 10)) : '—';
  }

  /* ── gavetas ── */
  function gaveta(abre) {
    $('#gaveta').className = abre ? 'gaveta aberta' : 'gaveta';
    $('#veu').hidden = !abre && !estado.aberta;
    $('#aba').setAttribute('aria-expanded', abre ? 'true' : 'false');
  }
  function edicao(abre) {
    $('#edicao').className = abre ? 'edicao aberta' : 'edicao';
    if (!abre) estado.aberta = null;
    $('#veu').hidden = !abre && $('#gaveta').className.indexOf('aberta') < 0;
  }

  /* ── histórico da loja (timeline, 23/12): POST ./carteira-historico, só quando alguém abre ── */
  function painelTempo(abre) {
    $('#tempo').className = abre ? 'tempo aberta' : 'tempo';
    if (!abre) estado.tempo = null;
    $('#veu').hidden = !abre && !estado.aberta && $('#gaveta').className.indexOf('aberta') < 0;
  }
  function historico(cnpj) {
    var l = linhaDe(cnpj);
    if (!l) return;
    var pedido = estado.tempo = { cnpj: cnpj };
    var aviso = function (t, cls) { $('#tp-msg').textContent = t; $('#tp-msg').className = 'msg ' + (cls || ''); };
    $('#tp-tit').textContent = 'Histórico · ' + (v(l, 'razao_social') || '(sem nome)');
    $('#tp-sub').textContent = cnpjFmt(cnpj);
    $('#tp-tab').hidden = true; aviso('Buscando o histórico…', 'dim');
    gaveta(false); painelTempo(true); $('#fecha-tempo').focus({ preventScroll: true });
    fetch('./carteira-historico', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' }, body: JSON.stringify({ cnpj: cnpj })
    }).then(function (res) {
      if (res.status === 401) { sairDaTela('Sua sessão terminou. Entre de novo com o seu usuário e a sua senha.', false); return null; }
      if (!res.ok) throw new Error('erro ' + res.status);
      return res.json();
    }).then(function (j) {
      if (!j || estado.tempo !== pedido) return; /* fechou ou abriu outra loja enquanto buscava */
      var n = j.itens.length;
      $('#tp-sub').textContent = cnpjFmt(cnpj) + ' · ' + fmt(n) + (n === 1 ? ' alteração' : ' alterações');
      $('#tp-corpo').innerHTML = j.itens.map(function (h) {
        var c = D.campos[I[h.campo]];
        return '<tr><td class="num">' + esc(dataBr(h.em.slice(0, 10)) + ' ' + h.em.slice(11)) + '</td><td>' + esc(h.quem) + '</td><td>' + esc(c ? c.rot : h.campo) +
          '</td><td class="dim">' + esc(valorInfo(h.campo, h.antes)) + '</td><td>' + esc(valorInfo(h.campo, h.depois)) + '</td></tr>';
      }).join('');
      $('#tp-tab').hidden = !n;
      aviso(n ? '' : 'Nenhuma alteração registrada desde 17/12/2026.', 'dim');
    }).catch(function (e) {
      if (estado.tempo === pedido) aviso('Não foi possível buscar o histórico (' + e.message + '). Tente de novo.', 'neg');
    });
  }

  /* ── painel de edição ── */
  var INFO = ['cnpj', 'telefone', 'contato', 'cidade', 'uf', 'segmento', 'carteira', 'prioridade', 'temperatura', 'potencial', 'score',
    'ultima_compra', 'meses_sem_comprar', 'veiculos', 'volume_total', 'ticket_medio', 'perfil_predominante', 'primeira_compra',
    'origem_carteira', 'observacao', 'plataforma', 'origem_consultor', 'marketing_desde', 'distribuido_em', 'ultima_oferta', 'ultimo_acesso'];
  var MOEDA = { volume_total: 1, ticket_medio: 1, volume_medio_mensal: 1 };
  function valorInfo(col, x) {
    if (x === '' || x === undefined) return '—';
    if (col === 'cnpj') return cnpjFmt(x);
    if (col === 'origem_consultor') return ORIGEM_CONS[x] || x;
    var c = D.campos[I[col]] || {};
    if (c.data) return dataBr(x);
    if (MOEDA[col] && !isNaN(Number(x))) return 'R$ ' + Number(x).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
    if (c.num && !isNaN(Number(x))) return Number(x).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    return x;
  }
  function linhaDe(cnpj) {
    for (var i = 0; i < D.linhas.length; i++) if (D.linhas[i][I.cnpj] === cnpj) return D.linhas[i];
    return null;
  }
  function abrir(cnpj) {
    var l = linhaDe(cnpj);
    if (!l) return;
    estado.aberta = cnpj;
    $('#ed-tit').innerHTML = esc(v(l, 'razao_social') || '(sem nome)') + selo(l);
    $('#ed-info').innerHTML = INFO.filter(function (c) { return I[c] !== undefined && !(D.campos[I[c]].dist && v(l, c) === ''); }).map(function (c) {
      return '<div><dt>' + esc(D.campos[I[c]].rot) + '</dt><dd>' + esc(valorInfo(c, v(l, c))) + '</dd></div>';
    }).join('');
    var podeG = !!D.eu.pode_gravar;
    var html = D.campos.filter(function (c) { return c.edit; }).map(function (c) {
      var atual = v(l, c.col);
      var dis = !podeG || (c.col === 'consultor' && !D.eu.pode_trocar_consultor) ? ' disabled' : '';
      var id = 'e-' + c.col;
      var ctl;
      if (c.lista) {
        var op = (c.lista === 'consultores' ? D.listas.consultores : D.listas[c.lista]) || [];
        var fora = atual && op.indexOf(atual) < 0;
        ctl = '<select class="ctrl" id="' + id + '" data-col="' + c.col + '"' + dis + '>' +
          (c.col === 'consultor' ? '' : '<option value="">—</option>') +
          (fora ? '<option value="' + esc(atual) + '">' + esc(atual) + ' (fora da lista)</option>' : '') +
          op.map(function (o) { return '<option value="' + esc(o) + '">' + esc(o) + '</option>'; }).join('') + '</select>';
      } else if (c.data) {
        ctl = '<input class="ctrl" type="date" id="' + id + '" data-col="' + c.col + '"' + dis + '>';
      } else if (c.longo) {
        ctl = '<textarea class="ctrl" id="' + id + '" data-col="' + c.col + '" maxlength="' + (c.max || 500) + '"' + dis + '></textarea>';
      } else {
        ctl = '<input class="ctrl" type="text" id="' + id + '" data-col="' + c.col + '" maxlength="' + (c.max || 200) + '"' +
          (c.sug ? ' list="dl-' + c.sug + '"' : '') + dis + '>';
      }
      var foraTag = c.lista && atual && ((c.lista === 'consultores' ? D.listas.consultores : D.listas[c.lista]) || []).indexOf(atual) < 0
        ? ' <span class="fora">(fora da lista)</span>' : '';
      var largo = c.longo || c.sug || c.col === 'detalhe_pendencia' || c.col === 'consultor' ? ' largo' : '';
      return '<label class="fg' + largo + '">' + esc(c.rot) + foraTag + ctl + '</label>';
    }).join('');
    var sugs = D.campos.filter(function (c) { return c.sug; }).map(function (c) {
      return '<datalist id="dl-' + c.sug + '">' + (D.listas[c.sug] || []).map(function (o) { return '<option value="' + esc(o) + '">'; }).join('') + '</datalist>';
    }).join('');
    $('#ed-form').innerHTML = html + sugs;
    D.campos.forEach(function (c) {
      if (!c.edit) return;
      var el = $('#e-' + c.col);
      el.value = v(l, c.col);
      el.addEventListener('input', marcar);
      el.addEventListener('change', marcar);
    });
    $('#ed-salvar').hidden = !podeG;
    $('#ed-ro').hidden = podeG;
    $('#ed-hist').textContent = v(l, 'alterado_por') ? 'Última alteração: ' + v(l, 'alterado_por') + ' em ' + dataBr(v(l, 'alterado_em').slice(0, 10)) + ' ' + v(l, 'alterado_em').slice(11) : 'Sem alteração pelo painel.';
    msg('', '');
    marcar();
    gaveta(false);
    edicao(true);
    var primeiro = $('#ed-form .ctrl:not([disabled])');
    if (primeiro) primeiro.focus({ preventScroll: true });
  }
  function mudancas() {
    var l = linhaDe(estado.aberta), m = {}, n = 0;
    if (!l) return { m: m, n: 0 };
    D.campos.forEach(function (c) {
      if (!c.edit) return;
      var el = $('#e-' + c.col);
      if (!el || el.disabled) return;
      var novo = el.value.trim();
      if (novo !== String(v(l, c.col))) { m[c.col] = novo; n++; }
    });
    return { m: m, n: n };
  }
  function marcar() {
    var r = mudancas();
    D.campos.forEach(function (c) { if (c.edit) { var el = $('#e-' + c.col); if (el) el.classList.toggle('mudou', c.col in r.m); } });
    $('#ed-salvar').disabled = !r.n;
    $('#ed-salvar').textContent = r.n ? 'Salvar ' + r.n + ' campo(s)' : 'Salvar';
  }
  function msg(t, cls) { var el = $('#ed-msg'); el.textContent = t; el.className = 'msg ' + (cls || ''); }
  function aplicaLinha(nova) {
    if (!nova || !nova.length) return;
    for (var i = 0; i < D.linhas.length; i++) if (D.linhas[i][I.cnpj] === nova[I.cnpj]) { D.linhas[i] = nova; return; }
  }
  function salvar() {
    var r = mudancas();
    if (!r.n) return;
    var l = linhaDe(estado.aberta);
    var b = $('#ed-salvar');
    b.disabled = true; b.textContent = 'Salvando…';
    msg('', '');
    var cnpj = estado.aberta;
    fetch('./carteira-salvar', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' },
      body: JSON.stringify({ cnpj: cnpj, versao: v(l, 'versao'), mudancas: r.m })
    }).then(function (res) {
      return res.text().then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) { j = null; }
        return { st: res.status, j: j };
      });
    }).then(function (x) {
      var j = x.j || {};
      if (x.st === 200 && j.ok) {
        aplicaLinha(j.linha); render(); abrir(cnpj); msg(j.mensagem || 'Salvo.', 'pos');
      } else if (x.st === 409) {
        aplicaLinha(j.linha); render(); abrir(cnpj);
        msg((j.mensagem || 'A loja mudou.') + (j.linha ? ' Os campos agora mostram o que está gravado.' : ''), 'neg');
      } else if (x.st === 401) {
        sairDaTela('Sua sessão terminou e nada foi gravado. Entre de novo com o seu usuário e a sua senha.', false);
      } else {
        msg(j.mensagem || ('Não foi possível salvar (erro ' + x.st + ').'), 'neg'); marcar();
      }
    }).catch(function () { msg('Sem conexão com o n8n. Nada foi gravado; tente de novo.', 'neg'); marcar(); });
  }

  /* ── recarregar ── */
  function recarregar() {
    var b = $('#b-recarregar');
    b.disabled = true;
    fetch('./carteira-dados', { credentials: 'omit', cache: 'no-store', headers: { Authorization: window.__AUTH__ || '' } })
      .then(function (res) {
        if (res.status === 401) { sairDaTela('Sua sessão terminou. Entre de novo com o seu usuário e a sua senha.', false); throw new Error('401'); }
        if (!res.ok) throw new Error(String(res.status)); return res.json();
      })
      .then(function (j) {
        D = j; window.__CARTEIRA__ = j; indexar(); montarFiltros(true); render();
        if (estado.aberta) abrir(estado.aberta);
      })
      .catch(function (e) { if (e.message === '401') return; alert('Não foi possível recarregar (' + e.message + '). Os dados na tela continuam os de ' + D.lido_em + '.'); })
      .then(function () { b.disabled = false; });
  }

  /* ── trocar a senha (21/12): POST ./carteira-senha; o n8n confere a atual e grava o hash novo ── */
  var REGRAS_SENHA = {
    tam: function (n) { return n.length >= 8 && n.length <= 64; },
    mix: function (n) { return /[A-Za-zÀ-ÿ]/.test(n) && /[0-9]/.test(n); },
    usu: function (n) { return !!n && n.toLowerCase().indexOf(String(D.eu.usuario || '').toLowerCase()) < 0; },
    dif: function (n, a) { return !!n && n !== a; },
    igual: function (n, a, c) { return !!n && n === c; }
  };
  function regrasSenha() {
    var a = $('#s-atual').value, n = $('#s-nova').value, c = $('#s-confirma').value, tudo = !!a;
    Array.prototype.forEach.call(document.querySelectorAll('#s-regras li'), function (li) {
      var ok = REGRAS_SENHA[li.getAttribute('data-r')](n, a, c);
      li.className = ok ? 'ok' : ''; if (!ok) tudo = false;
    });
    if (n !== n.trim()) tudo = false;
    return tudo;
  }
  function painelSenha(abre) {
    if (abre) {
      gaveta(false); edicao(false);
      $('#senha-form').reset(); $('#s-usuario').value = D.eu.usuario || '';
      $('#senha-form').hidden = false; $('#s-feito').hidden = true;
      $('#s-msg').textContent = ''; $('#s-msg').className = 'msg';
      mostrarSenhas(false); regrasSenha();
    }
    $('#senha').className = abre ? 'senha aberta' : 'senha';
    $('#veu').hidden = !abre;
    if (abre) setTimeout(function () { $('#s-atual').focus(); }, 50);
  }
  function mostrarSenhas(sim) {
    $('#s-mostrar').checked = sim;
    ['#s-atual', '#s-nova', '#s-confirma'].forEach(function (id) { $(id).type = sim ? 'text' : 'password'; });
  }
  function msgSenha(t, cls) { $('#s-msg').textContent = t; $('#s-msg').className = 'msg' + (cls ? ' ' + cls : ''); }
  function trocarSenha(e) {
    e.preventDefault();
    var a = $('#s-atual').value, n = $('#s-nova').value, c = $('#s-confirma').value;
    if (!a) return msgSenha('Digite a senha atual.', 'neg');
    if (n !== n.trim()) return msgSenha('A senha nova não pode começar nem terminar com espaço.', 'neg');
    if (!regrasSenha()) return msgSenha('A senha nova ainda não cumpre as regras marcadas com ○.', 'neg');
    var b = $('#s-salvar');
    b.disabled = true; b.textContent = 'Trocando…'; msgSenha('', '');
    fetch('./carteira-senha', {
      method: 'POST', credentials: 'omit', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: window.__AUTH__ || '' },
      body: JSON.stringify({ atual: a, nova: n, confirma: c })
    }).then(function (res) {
      return res.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (x) { j = null; } return { st: res.status, j: j }; });
    }).then(function (x) {
      var j = x.j || {};
      if (x.st === 200 && j.ok) {
        $('#senha-form').reset(); $('#senha-form').hidden = true; $('#s-feito').hidden = false;
      } else if (x.st === 401) {
        sairDaTela('Sua sessão terminou e a senha não foi trocada. Entre de novo com o seu usuário e a sua senha.', false);
      } else {
        msgSenha(j.mensagem || ('Não foi possível trocar a senha (erro ' + x.st + ').'), 'neg');
      }
    }).catch(function () { msgSenha('Sem conexão com o n8n. A senha não foi trocada; tente de novo.', 'neg'); })
      .then(function () { b.disabled = false; b.textContent = 'Trocar a senha'; });
  }

  /* ── trocar de usuário: o login só existe na memória (window.__AUTH__); recarregar volta à tela de login ── */
  function trocarUsuario() { sairDaTela('Saindo…', true); }
  /* Sem sessão, nada de dado na tela (22/12): antes de sair (Trocar de usuário, Entrar de novo) ou quando o n8n
     responde 401, a página troca todo o conteúdo por um aviso, esvazia os dados e esquece o login. */
  function sairDaTela(texto, recarregar) {
    window.__AUTH__ = null;
    D = { linhas: [], eu: { usuario: '', nome: '' } }; window.__CARTEIRA__ = null;
    document.title = 'Carteira de Clientes';
    document.body.innerHTML = '<main class="saida"><h1>Carteira de Clientes</h1><p class="dim">' + texto + '</p>' +
      (recarregar ? '' : '<p><button class="botao prim" type="button" id="sair-entrar">Entrar</button></p>') + '</main>';
    var b = document.getElementById('sair-entrar');
    if (b) b.addEventListener('click', function () { location.replace(location.pathname); });
    if (recarregar) location.replace(location.pathname);
  }

  /* ── tema (abre escuro; a troca não é gravada) ── */
  var ICO_TEMA = {
    claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    escuro: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>'
  };
  function aplicaTema(t) {
    t = t === 'claro' ? 'claro' : 'escuro';
    document.documentElement.dataset.tema = t;
    $('#logo').src = window.__LOGO__[t].extensa;
    $('#logo-curta').src = window.__LOGO__[t].curta;
    var alvo = t === 'escuro' ? 'claro' : 'escuro';
    var b = $('#b-tema');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO_TEMA[alvo] + '</svg>';
    b.setAttribute('aria-label', 'Mudar para o tema ' + alvo);
    b.setAttribute('title', 'Tema ' + alvo);
  }

  /* ── glossário ── */
  var GLOSS = [
    ['Carteira de Clientes', 'As lojas da carteira comercial, uma por CNPJ, com o consultor responsável. A tabela mora no n8n (Data Table "Carteira Clientes") e foi copiada uma vez da planilha de carteiras; depois disso, quem atualiza é este painel.'],
    ['Consultor', 'Quem responde pela loja. Só algumas contas podem trocar; a troca fica no histórico. Na conta de um consultor, o filtro Consultor fica travado na carteira dele; o Donizeti e o admin veem todas.'],
    ['Filtrar pelos gráficos', 'Clicar num consultor, numa situação, numa semana ou numa célula de prioridade × temperatura filtra os indicadores, os outros gráficos e a tabela. O gráfico clicado continua mostrando as outras opções, apagadas. Clicar de novo solta.'],
    ['Histórico', 'As alterações da loja, da mais nova para a mais antiga: o que foi salvo na página, com o nome da conta, e as trocas de consultor da distribuição automática. Guardado desde 17/12/2026. Temperatura, potencial e prioridade são refeitos todo dia e não entram.'],
    ['Exportar CSV', 'Só nas contas que veem todas as carteiras. A conta travada na própria carteira não tem o botão.'],
    ['Trocar a senha', 'O botão da chave, no topo. Pede a senha atual e a nova duas vezes (de 8 a 64 caracteres, com letras e números, sem o seu usuário). Depois de trocar, o navegador pede o login de novo: entre com a senha nova.'],
    ['Trocar de usuário', 'Na janela da chave, abaixo do usuário. A página esquece o login guardado pelo navegador e recarrega; o navegador pede usuário e senha de novo. Conta uma execução do n8n.'],
    ['Distribuição automática', 'Todo dia às 5h30 o n8n traz as lojas que acessaram a Cars2You (Leves) ou a Trucks2you (Pesados) nos últimos 6 meses. Loja com oferta nos últimos 6 meses fica com um consultor: a que não tem vai para o do segmento com menos lojas; no empate, o que tem menos lojas com acesso em 6 meses. O selo "Distribuição automática" marca as que foram entregues assim. Loja trocada à mão fica com quem foi escolhido.'],
    ['Marketing', 'Consultor das lojas sem oferta e sem contato registrado nos últimos 6 meses. Sem oferta, mas com "Data do último contato" nesse prazo, a loja segue com o consultor. Quando a loja faz uma oferta, vai para um consultor na rodada seguinte. Trocar uma loja para Marketing à mão a deixa lá até a próxima oferta.'],
    ['Carteira (leves / pesados)', 'De qual aba da planilha a loja veio: as abas de leves ou as de pesados (que têm as colunas de caminhão, implemento e ônibus).'],
    ['Contatadas em 30 dias', 'Lojas com "Data do último contato" entre hoje e 30 dias atrás, sobre as lojas do filtro.'],
    ['Próximas ações vencidas', 'Lojas com "Data da próxima ação" anterior a hoje. "Para hoje" e "Próximos 7 dias" contam as que vencem hoje e até daqui a 7 dias.'],
    ['Em negociação', 'Lojas com "Situação do cliente" = Em negociação. Pendência financeira conta as que começam com "Sim"; cadastro a corrigir, as com "Cadastro confere" preenchido e diferente de "Sim".'],
    ['Lojas por consultor', 'Total de lojas de cada consultor no filtro; a parte cheia da barra são as contatadas em 30 dias.'],
    ['Último contato por semana', 'Quantas lojas têm o último contato registrado em cada semana (segunda a domingo), nas 12 últimas. Conta só a data mais recente de cada loja, não todos os contatos.'],
    ['Prioridade e temperatura', 'Refeitas todo dia às 5h30. Temperatura, pela última compra: QUENTE até 3 meses, MORNO de 3 a 12, FRIO mais de 12, SEM HISTÓRICO nunca comprou. Potencial: a faixa do Score; sem Score, A+ com 20 compras ou R$ 1 milhão, A com 10 compras ou R$ 500 mil, C abaixo disso. Prioridade: o cruzamento dos dois. Acesso não conta.'],
    ['(fora da lista)', 'Valor antigo da planilha que não está nas opções do campo. Ele fica como está até alguém escolher um valor da lista.'],
    ['0 - Onboarding', 'Loja que nunca comprou, distribuída a um consultor há até 60 dias e com o cadastro mais antigo do CNPJ há até 2 meses. Sai na primeira compra ou depois dos 60 dias.'],
    ['Salvar', 'Grava só os campos mudados, com o seu nome e a hora. Se outra pessoa salvou a mesma loja depois que você abriu, o painel avisa e mostra o que está gravado, sem apagar a alteração dela.'],
    ['Recarregar', 'Busca a carteira de novo no n8n. A página não se atualiza sozinha; cada abertura, recarga e gravação conta uma execução do n8n.']
  ];

  /* ── início ── */
  $('.area').insertAdjacentHTML('afterbegin', '<div class="ativos" id="ativos" aria-label="Filtros ativos"></div>');
  indexar();
  aplicaTema(document.documentElement.dataset.tema || 'escuro');
  $('#b-tema').addEventListener('click', function () { aplicaTema(document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'); });
  $('#gloss-lista').innerHTML = GLOSS.map(function (g) { return '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>'; }).join('');
  $('#gloss-n').textContent = GLOSS.length + ' termos';
  montarFiltros(false);
  FILTROS.forEach(function (f) { $('#' + f.id).addEventListener('change', function () { estado.pagina = 0; render(); }); });
  $('#f-prox').addEventListener('change', function () { estado.pagina = 0; render(); });
  var tBusca = null;
  $('#f-busca').addEventListener('input', function () { clearTimeout(tBusca); tBusca = setTimeout(function () { estado.pagina = 0; render(); }, 180); });
  $('#f-limpar').addEventListener('click', function () { tirar('tudo'); });
  $('#ativos').addEventListener('click', function (e) { var b = e.target.closest('[data-tira]'); if (b) tirar(b.getAttribute('data-tira')); });
  ['#r-cons', '#r-sit', '#g-sem', '#t-calor'].forEach(function (s) { $(s).addEventListener('click', cruzar); $(s).addEventListener('keydown', cruzar); });
  $('#fecha-tempo').addEventListener('click', function () { painelTempo(false); });
  $('#ed-tempo').addEventListener('click', function () { historico(estado.aberta); });
  $('#aba').addEventListener('click', function () { gaveta($('#gaveta').className.indexOf('aberta') < 0); });
  $('#fecha-filtros').addEventListener('click', function () { gaveta(false); });
  $('#fecha-edicao').addEventListener('click', function () { edicao(false); });
  $('#ed-cancelar').addEventListener('click', function () { edicao(false); });
  $('#veu').addEventListener('click', function () { if (estado.tempo) return painelTempo(false); gaveta(false); edicao(false); painelSenha(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (estado.tempo) return painelTempo(false); gaveta(false); edicao(false); painelSenha(false); } });
  $('#b-senha').addEventListener('click', function () { painelSenha(true); });
  $('#fecha-senha').addEventListener('click', function () { painelSenha(false); });
  $('#s-cancelar').addEventListener('click', function () { painelSenha(false); });
  $('#s-mostrar').addEventListener('change', function () { mostrarSenhas($('#s-mostrar').checked); });
  ['#s-atual', '#s-nova', '#s-confirma'].forEach(function (id) { $(id).addEventListener('input', regrasSenha); });
  $('#senha-form').addEventListener('submit', trocarSenha);
  $('#s-entrar').addEventListener('click', function () { sairDaTela('Entrando de novo…', true); });
  $('#s-trocar').addEventListener('click', trocarUsuario);
  /* voltar pelo histórico também cai no login */
  window.addEventListener('pageshow', function (ev) { if (ev.persisted) sairDaTela('Saindo…', true); });
  $('#tab-cab').addEventListener('click', function (e) {
    var b = e.target.closest('button.ord'); if (!b) return;
    var c = b.getAttribute('data-col');
    if (estado.ordem === c) estado.dir = -estado.dir; else { estado.ordem = c; estado.dir = 1; }
    tabela(filtradas());
  });
  $('#tab-corpo').addEventListener('click', function (e) {
    var h = e.target.closest('button.hist'); if (h) return historico(h.getAttribute('data-cnpj'));
    var tr = e.target.closest('tr[data-cnpj]'); if (tr) abrir(tr.getAttribute('data-cnpj'));
  });
  $('#pg-ant').addEventListener('click', function () { estado.pagina--; tabela(filtradas()); });
  $('#pg-prox').addEventListener('click', function () { estado.pagina++; tabela(filtradas()); });
  /* conta travada na própria carteira não exporta (Thomas, 23/12) */
  if (trava()) $('#b-csv').remove(); else $('#b-csv').addEventListener('click', csv);
  $('#ed-salvar').addEventListener('click', salvar);
  $('#b-recarregar').addEventListener('click', recarregar);
  gaveta(false); edicao(false);
  render();
  window.__carteira = { render: render, abrir: abrir, filtradas: filtradas, dados: function () { return D; } };
})();
