function TXT() {/*FM.comit = opcoes('f-m-comit', D.mes.comitentes.map((c, i) => [String(i), c]), 'Todos os comitentes', FM.comit);
FM.cat = opcoes('f-m-cat', CATEGORIAS, 'Todas as categorias', FM.cat);
const ms = MESES_D.map((r, m) => [String(m), rotMesLongo(m)]).reverse();
FM.mes = opcoes('f-m-mes', ms.slice(1), 'Mês corrente (' + rotMesLongo(ULT_M) + ')', FM.mes);
const ref = FM.mes === '' ? ULT_M : Number(FM.mes);
const evs = [];
D.mes.eventos.forEach((e, i) => {
if (e[3] > ref || e[4] < ref || !evPassaFM(e)) return;
if (FM.comit !== '' && e[6].indexOf(Number(FM.comit)) < 0) return;
if (FM.cat !== '' && !EV_CATS_M[i][FM.cat]) return;
evs.push([String(i), e[0] + ' · ' + (e[7] ? 'finalizado' : 'ativo')]);
});
FM.ev = opcoes('f-m-ev', evs, 'Todos os eventos (' + nf(evs.length) + ')', FM.ev);
FM.resp = opcoes('f-m-resp', D.consultores.map((c, i) => [String(i), c]).concat([['nd', 'Fora da carteira']]), 'Todos os consultores', FM.resp);
DATAS_M.forEach((q) => { $('#' + q[0]).value = FM[q[1]]; });
alterna('seg-sit', FM.sit);
}
const evPassaFM = (e) => evPassaF(e, FM);
DATAS_M.forEach((q) => { $('#' + q[0]).min = MESES_D[0] + '-01'; $('#' + q[0]).max = D.agora.slice(0, 10); });
const dataDiaM = (k) => new Date(Date.UTC(Number(MESES_D[RM.ref].slice(0, 4)), Number(MESES_D[RM.ref].slice(5, 7)) - 1, k + 1));
const rotDiaM = (k) => String(k + 1).padStart(2, '0') + '/' + MESES_D[RM.ref].slice(5, 7);
const rotDiaMLongo = (k) => SEMANA[dataDiaM(k).getUTCDay()] + ' ' + rotDiaM(k);
function barraM(g, rot, longo, nota) {
const novos = modo === 'novos';
const base = novos ? g.novos : g.ativos;
const hit = novos ? g[kpi + '_n'] : g[kpi];
const linhaM = (k2, nome) => {
const h = novos ? g[k2 + '_n'] : g[k2];
return '<br>' + esc(nome) + ': ' + nf(h) + ' (' + (base ? pc(h / base) : '—') + ')';
};
const mt = metaDe(g);
return {
rot: rot,
a: novos ? 0 : g.ativos - g.novos,
b: g.novos,
p: base ? hit / base : null,
m: mt,
dica: '<b>' + esc(longo) + '</b><br>' +
(novos ? '' : '<span class="amostra serie-b"></span>Veículos ativos: ' + nf(g.ativos) + '<br>') +
'<span class="amostra serie-a"></span>Novos: ' + nf(g.novos) +
linhaM('acesso', 'Com acesso') + linhaM('oferta', 'Com oferta') + linhaM('venda', 'Vendidos') +
(mt === null ? '' : '<br><span class="amostra traco linha-meta"></span>Meta do ' + esc(KPI[kpi].linha) + ': ' + pc(mt) +
(notaCobertura(g) ? '<br><span class="dim">' + esc(notaCobertura(g)) + '</span>' : '')) +
(nota ? '<br><span class="aviso-txt">⚠ ' + esc(nota) + ': com acesso a menos</span>' : '')
};
}
function desenhaMes() {
const novos = modo === 'novos';
const porDia = VIS_M.at === 'dia';
const grupos = porDia
? RM.dias.map((g) => barraM(g, rotDiaM(g.k), rotDiaMLongo(g.k), ''))
: RM.meses.map((g) => barraM(g, rotMesEixo(g.m), rotMesLongo(g.m), acIncompleto(g.m) ? notaAc(g.m) : ''));
$('#tit-at-m').textContent = porDia ? 'Veículos ativos por dia em ' + rotMes(RM.ref) : 'Veículos ativos por mês';
$('#leg-a-m').firstChild.nextSibling.textContent = porDia ? 'Já em evento' : 'Já em evento antes';
$('#leg-b-m').lastChild.textContent = porDia ? 'Novos no dia' : 'Novos no mês';
$('#n-ativos-m').textContent = porDia ? nf(RM.dias.length) + ' dias' : '12 meses';
$('#leg-meta-m').hidden = !grupos.some((g) => g.m !== null);
$('#leg-a-m').hidden = novos;
$('#leg-linha-m').textContent = KPI[kpi].linha + (novos ? ' dos novos' : '');
combo($('#g-ativos-m'), grupos);
desenhaEventosMes();
const sel = FM.comit === '' ? null : Number(FM.comit);
$('#comit-rot-m').textContent = 'Comitentes com evento em ' + rotMesLongo(RM.ref) + ' · clique para filtrar';
const comEv = FM.sit === 'at';
$('#comit-nota-m').textContent = rotIndicador() + ': o mês na rosca, os 12 meses até ele na linha (meta ' + (comEv ? 'do evento ' : '') + 'tracejada), e a diferença para ' +
(RM.ref > 0 ? rotMesLongo(RM.ref - 1) : 'o mês anterior') + ' · verde na meta ou acima, vermelho abaixo';
$('#g-comit-m').innerHTML = RM.por_comit.length
? RM.por_comit.map((c) => cartaoComit(c, D.mes.comitentes[c.comit], sel, 'data-cm', (g) => rotMesLongo(g.m), STATUS_C_MES,
comEv ? (CAMPO_META[kpi] ? c.meta_ev[kpi] : null) : undefined)).join('')
: '<p class="dim">Nenhum comitente com evento neste mês.</p>';
}
function renderMes() {
contaFiltros();
RM = calculaMes(D, FM);
passado = RM.ref !== ULT_M;
const k = RM.kpi;
const a = RM.ant;
const sobre = (x) => (k.veiculos ? x / k.veiculos : null);
$('#km-ev-rot').textContent = 'Eventos em ' + rotMes(RM.ref);
$('#km-ev').textContent = nf(k.eventos);
$('#km-ev-mes').textContent = rotMesLongo(RM.ref);
$('#km-ev-veic').textContent = nf(k.veiculos);
$('#km-ev-com').textContent = nf(k.comitentes);
[['at', 'st_ativo'], ['an', 'analise'], ['vd', 'vendidos'], ['nv', 'nao_vendidos']].forEach((s) => {
$('#km-' + s[0]).textContent = nf(k[s[1]]);
const x = sobre(k[s[1]]);
$('#km-' + s[0] + '-pc').textContent = x === null ? '—' : pc(x) + ' dos veículos';
$('#km-' + s[0] + '-bar').innerHTML = trilho(x);
});
$('#km-vr').textContent = rs(k.valor);
const dv = a ? k.valor - a.valor : null;
const pv = a && a.valor ? dv / a.valor : null;
$('#km-vr-pc').innerHTML = pv === null ? (a ? 'sem venda em ' + rotMes(RM.ref - 1) : '—')
: '<span class="' + (pv > 0 ? 'sobe' : pv < 0 ? 'desce' : 'dim') + '">' + (pv > 0 ? '▲ +' : pv < 0 ? '▼ ' : '') +
pc(pv) + '</span> sobre ' + rotMes(RM.ref - 1);
$('#km-vr-dif').textContent = dv === null ? '—' : (dv > 0 ? '+' : dv < 0 ? '−' : '') + rs(Math.abs(dv));
[['an-comp', 'an_comprador'], ['an-vend', 'an_vendedor'], ['vd-ag', 'aguardando'], ['vd-vd', 'vendido'],
['nv-sem', 'sem_ofertas'], ['nv-rej', 'rejeitados'], ['nv-vc', 'venda_cancelada'], ['nv-out', 'outros']].forEach((s) => { $('#km-' + s[0]).textContent = nf(k[s[1]]); });
$('#km-nv-out').parentNode.hidden = !k.outros;
metaCartao('km-vd', sobre(k.vendidos), metaDe(k, 'venda', true), k, FM.sit === 'at' ? RM.meta_ev.venda : null, k.veiculos);
desenhaMes();
RVM = calculaVeicMes(D, FM);
if (TABELAS['veic-m']) TABELAS['veic-m'].lim = PASSO;
desenhaVeicMes();
const inc = MESES_D.map((r, m) => (acIncompleto(m) && m !== ULT_M ? rotMes(m) + ' (' + notaAc(m) + ')' : null)).filter((x) => x);
const txtIncMes = inc.length ? '⚠ O registro de acessos tem buraco em ' + inc.join(', ') + ': nesses meses, com acesso e lojistas que acessaram saem a menos.' : '';
const txtIncDia = acIncompleto(RM.ref) && RM.ref !== ULT_M
? '⚠ O registro de acessos tem buraco em ' + rotMes(RM.ref) + ' (' + notaAc(RM.ref) + '): nos dias sem registro, com acesso e lojistas que acessaram saem a menos.' : '';
const txtInc = (dia) => (dia ? txtIncDia : txtIncMes);
const txtAt = txtInc(VIS_M.at === 'dia');
$('#nota-ac-m').textContent = txtAt;
$('#nota-ac-m').hidden = !txtAt;
const txtLj = txtInc(VIS_M.lj === 'dia');
const txtCat = FM.cat ? 'Os lojistas não seguem o filtro de categoria: a loja age no evento, não na categoria do veículo.' : '';
$('#nota-ac-lm').textContent = [txtLj, txtCat].filter((x) => x).join(' ');
$('#nota-ac-lm').hidden = !txtLj && !txtCat;
const ljDia = VIS_M.lj === 'dia';
$('#tit-lj-m').textContent = ljDia ? 'Lojistas por dia em ' + rotMes(RM.ref) : 'Lojistas por mês';
linhas($('#g-lojistas-m'), ljDia
? RM.lojistas_dias.map((g) => Object.assign({ rot: rotDiaM(g.k), longo: rotDiaMLongo(g.k) }, g))
: RM.meses.map((g) => Object.assign({ rot: rotMesEixo(g.m),
longo: rotMesLongo(g.m) + (acIncompleto(g.m) ? ' · ⚠ ' + notaAc(g.m) : '') }, g.lojistas)), [
{ k: 'acessaram', nome: 'Acessaram', cls: 's-ac' },
{ k: 'ofertaram', nome: 'Ofertaram', cls: 's-of' },
{ k: 'compraram', nome: 'Compraram', cls: 's-co' }
]);
$('#n-lojistas-m').textContent = nf(k.lojistas.acessaram) + ' lojas acessaram em ' + rotMes(RM.ref);
$('#tot-lojistas-m').innerHTML = [['Acessaram', 'acessaram'], ['Ofertaram', 'ofertaram'], ['Compraram', 'compraram']]
.map((p) => '<span>' + p[0] + ' em ' + esc(rotMes(RM.ref)) + ' <b class="num">' + nf(k.lojistas[p[1]]) + '</b></span>').join('');
}
const STATUS_EV_M = [['veiculos', 'Veículos'], ['st_ativo', 'Ativos'], ['analise', 'Em análise'], ['vendidos', 'Vendidos'],
['nao_vendidos', 'Não vendidos']];
const dataCurta = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '—');
const ordEvM = { k: '', dir: 1 };
function desenhaEventosMes() {
const E = D.mes.eventos;
const k = CAMPO_META[kpi] ? kpi : null;
const cols = [['nome', 'Evento'], ['fim', 'Fim']].concat(STATUS_EV_M.map((q) => [q[0], q[1], 1]),
[['ind', rotIndicador() + ' no mês · meta do mês'], ['aj', 'Meta do evento', 1], ['fa', 'Faltam', 1]]);
const fa = (c) => (k && c.meta_ev[k] !== null ? falta(c.veiculos ? c[k] / c.veiculos : null, c.meta_ev[k], c.veiculos) : null);
const val = (c, q) => (q === 'nome' ? E[c.ev][0] : q === 'fim' ? E[c.ev][2] || null : q === 'ind' ? pctDe(c)
: q === 'aj' ? (k ? c.meta_ev[k] : null) : q === 'fa' ? fa(c) : c[q]);
const o = ordEvM;
const lista = !o.k ? RM.eventos : RM.eventos.map((c, i) => [c, i]).sort((a, b) => {
const x = val(a[0], o.k);
const y = val(b[0], o.k);
if (x === null || y === null || x === y) return x === y ? a[1] - b[1] : x === null ? 1 : -1;
return o.dir * (typeof x === 'string' ? x.localeCompare(y, 'pt-BR') : x - y);
}).map((p) => p[0]);
const sel = FM.ev === '' ? null : Number(FM.ev);
$('#ev-rot-m').textContent = (FM.sit === 'at' ? 'Eventos ativos' : FM.sit === 'fin' ? 'Eventos finalizados' : 'Eventos') +
' em ' + rotMesLongo(RM.ref);
$('#n-evlista-m').textContent = nf(lista.length) + (lista.length === 1 ? ' evento' : ' eventos');
const ML = RM.meta_ev_lista;
const ma = k ? ML[k] : null;
const tagAj = $('#aj-m');
tagAj.hidden = ma === null;
tagAj.textContent = ma === null ? '' : 'Meta do evento dos ativos: ' + pc(ma);
tagAj.title = ma === null ? '' : 'Média pesada pelos veículos dos eventos ativos da lista' +
(ML.fora[k] ? '; ' + nf(ML.fora[k]) + ' veículo(s) em grupos que não chegam mais à meta do mês (limitada a 100%)' : '');
$('#cab-ev-m').innerHTML = cols.map((q) => {
const at = q[0] === o.k;
return '<span' + (q[2] || q[0] === 'fim' ? ' class="n"' : '') + '><button type="button" class="ord' + (at ? ' at' : '') + '" data-ok="' + q[0] +
'" aria-label="Ordenar por ' + esc(q[1]) + '">' + esc(q[1]) + '<span class="seta-ord" aria-hidden="true">' + (at ? (o.dir > 0 ? '▲' : '▼') : '') + '</span></button></span>';
}).join('');
$('#g-ev-m').innerHTML = lista.length ? lista.map((c) => {
const e = E[c.ev];
const marcado = sel === c.ev;
const x = pctDe(c);
const m = metaDe(c);
let aj = '<span class="dim">—</span>';
if (k && c.meta_ev[k] !== null) {
const lim = c[k === 'oferta' ? 'lim_of' : 'lim_ve'];
aj = '<b class="' + (x === null ? '' : x >= c.meta_ev[k] ? 'sobe' : 'desce') + '">' + pc(c.meta_ev[k]) + '</b>' +
(lim ? ' <span class="aviso-txt" title="' + esc(nf(lim) + ' veículo(s) em grupos que, com os finalizados, já não chegam à meta do mês: a meta do evento deles ficou em 100%') + '">⚠</span>' : '');
}
return '<button type="button" class="lin lin-m' + luzMeta(c) + (marcado ? ' marcada' : '') + (sel !== null && !marcado ? ' apagado' : '') +
'" data-em="' + c.ev + '" aria-pressed="' + marcado + '" aria-label="' + esc((marcado ? 'Tirar o filtro do evento ' : 'Filtrar pelo evento ') + e[0]) + '">' +
'<span class="c-nome"><b title="' + esc(e[0]) + '">' + esc(e[0]) + '</b><span class="dim sub">' +
esc(e[6].map((j) => D.mes.comitentes[j]).join(', ') + ' · ' + dataCurta(e[1]) + ' a ' + dataCurta(e[2]) + ' · ' + (e[7] ? 'finalizado' : 'ativo')) +
'</span></span>' +
'<span class="n num" data-r="Fim">' + esc(dt(e[2])) + '</span>' +
STATUS_EV_M.map((q) => '<span class="n num" data-r="' + q[1] + '">' + nf(c[q[0]]) + '</span>').join('') +
'<span class="termo">' + trilho(x, m) + '<span class="pc num">' + (x === null ? '—' : pc(x)) + '</span>' +
'<span class="de">' + (m === null ? '' : 'meta ' + pc(m)) + '</span></span>' +
'<span class="n num aj" data-r="Meta do evento">' + aj + '</span>' +
'<span class="n num" data-r="Faltam">' + (k && c.meta_ev[k] !== null ? nf(fa(c)) : '<span class="dim">—</span>') + '</span>' +
'</button>';
}).join('') : '<p class="dim">' + (FM.sit === 'at' && RM.ref !== ULT_M ? 'Nenhum evento ativo em ' + rotMesLongo(RM.ref) + ': evento ativo só no mês corrente.'
: 'Nenhum evento neste mês com estes filtros.') + '</p>';
}
$('#cab-ev-m').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-ok]');
if (!b) return;
const q = b.getAttribute('data-ok');
if (ordEvM.k === q) ordEvM.dir = -ordEvM.dir;
else { ordEvM.k = q; ordEvM.dir = ['nome', 'fim'].indexOf(q) < 0 ? -1 : 1; }
desenhaEventosMes();
});
$('#g-ev-m').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-em]');
if (!b) return;
const e = b.getAttribute('data-em');
FM.ev = FM.ev === e ? '' : e;
montaFiltrosMes();
renderMes();
});
$('#g-comit-m').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-cm]');
if (!b) return;
const c = b.getAttribute('data-cm');
FM.comit = FM.comit === c ? '' : c;
montaFiltrosMes();
renderMes();
});
const FC = { grupo: 'todos', ind: 'acesso', dia: '', diaMes: '' };
let RC = null;
const IND_C = { acesso: ['ac', 'acessaram', 'Acessaram'], oferta: ['of', 'ofertaram', 'Ofertaram'], compra: ['co', 'compraram', 'Compraram'] };
const GRUPO_C = { todos: 'lojistas', novos: 'lojistas novos', reat: 'lojistas reativados' };
const pcV = (a, b) => (b ? pc(a / b) : '—');
function barrasL(alvo, grupos, o) {
const W = largura(alvo);
const n = grupos.length;
if (!n) { alvo.innerHTML = '<p class="dim">Nada neste recorte.</p>'; return; }
const ALT = o.alt || 260;
const esq = 44;
const dir = o.linha ? 48 : 12;
const topo = o.rotulos ? 18 : 12;
const base = ALT - 24;
const slot = (W - esq - dir) / n;
const ns = o.series.length;
const larg = Math.max(2, Math.min(o.empilha ? 30 : 16 * ns, slot * 0.72));
const topoV = Math.max(1, Math.max.apply(null, grupos.map((g) => (o.empilha ? g.v.reduce((a, b) => a + b, 0) : Math.max.apply(null, g.v)))));
const passo = passoRedondo(topoV);
const topoN = Math.ceil(topoV / passo) * passo;
const h = (v) => (base - topo) * v / topoN;
const s = ['<svg class="graf" viewBox="0 0 ' + W + ' ' + ALT + '" width="' + W + '" height="' + ALT + '" role="img" aria-label="' + esc(alvo.getAttribute('data-rot') || '') + '">'];
if (o.sel !== undefined && o.sel !== null) s.push('<rect class="bc-sel" x="' + (esq + o.sel * slot).toFixed(1) + '" y="' + topo + '" width="' + slot.toFixed(1) + '" height="' + (base - topo) + '" rx="4"/>');
for (let v = passo; v <= topoN; v += passo) {
const y = base - h(v);
s.push('<line class="linha-grade" x1="' + esq + '" x2="' + (W - dir) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>' +
'<text class="eixo" x="' + (esq - 6) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + nf(v) + '</text>');
}
s.push('<text class="eixo" x="' + (esq - 6) + '" y="' + (base + 3.5) + '" text-anchor="end">0</text>');
eixoX(s, grupos, esq, slot, base, ALT);
grupos.forEach((g, i) => {
const x0 = esq + i * slot + (slot - larg) / 2;
let acum = 0;
g.v.forEach((v, k) => {
const hv = h(v);
if (hv <= 0) return;
const w = o.empilha ? larg : larg / ns;
const x = o.empilha ? x0 : x0 + w * k;
const y = base - h(acum) - hv;
s.push('<rect class="' + o.series[k] + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(1, w - (o.empilha ? 0 : 1)).toFixed(1) +
'" height="' + hv.toFixed(1) + '" rx="' + Math.min(2, w / 2).toFixed(1) + '"/>');
if (o.rotulos && !o.empilha && w >= 15) s.push('<text class="rot-b" x="' + (x + w / 2).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="middle">' + nf(v) + '</text>');
if (o.empilha) acum += v;
});
});
if (o.linha) {
const vals = grupos.map((g) => g.l);
const mx = Math.max(o.linha.dec ? 0.1 : 1, Math.max.apply(null, vals.map((v) => v || 0)) * 1.1);
const pl = o.linha.dec ? ([0.5, 1, 2, 2.5, 5, 10, 20, 50].find((p) => mx / p <= 5) || 100) : passoRedondo(mx);
const tl = Math.ceil(mx / pl) * pl;
const yl = (v) => base - (base - topo) * v / tl;
for (let v = pl; v <= tl + 1e-9; v += pl) {
s.push('<text class="eixo eixo-p" x="' + (W - dir + 6) + '" y="' + (yl(v) + 3.5).toFixed(1) + '">' + (o.linha.dec ? v.toLocaleString('pt-BR') : nf(v)) + '</text>');
}
let d = '';
grupos.forEach((g, i) => {
if (g.l === null || g.l === undefined) return;
d += (d ? 'L' : 'M') + (esq + i * slot + slot / 2).toFixed(1) + ' ' + yl(g.l).toFixed(1);
});
if (d) s.push('<path class="linha-kpi" d="' + d + '"/>');
grupos.forEach((g, i) => {
if (g.l === null || g.l === undefined) return;
s.push('<circle class="ponto-kpi" cx="' + (esq + i * slot + slot / 2).toFixed(1) + '" cy="' + yl(g.l).toFixed(1) + '" r="' + (n > 24 ? 2.5 : 3) + '"/>');
});
}
grupos.forEach((g, i) => {
s.push('<rect class="alvo" x="' + (esq + i * slot).toFixed(1) + '" y="' + topo + '" width="' + slot.toFixed(1) + '" height="' + (base - topo + 22) +
'" tabindex="0" data-i="' + i + '" data-dica="' + esc(g.dica) + '"/>');
});
alvo.innerHTML = s.join('') + '</svg>';
}
function funilCli(alvo, etapas) {
const W = 640;
const HL = 38;
const G = 20;
const x0 = 128;
const x1 = 572;
const larg = x1 - x0;
const c = (x0 + x1) / 2;
const base = etapas[0][1];
const wd = (v) => (base ? 46 + (larg - 46) * Math.sqrt(Math.min(1, v / base)) : 46);
const s = ['<svg class="graf funil-svg" viewBox="0 0 ' + W + ' ' + (etapas.length * (HL + G) - G) + '" role="img" aria-label="Funil de ativação dos novos cadastros">'];
etapas.forEach((e, i) => {
const yT = i * (HL + G);
const wT = i ? wd(etapas[i - 1][1]) : larg;
const wB = i ? wd(e[1]) : larg;
const pts = [[c - wT / 2, yT], [c + wT / 2, yT], [c + wB / 2, yT + HL], [c - wB / 2, yT + HL]];
const dica = '<b>' + e[0] + '</b><br>' + nf(e[1]) + ' lojas · ' + pcV(e[1], base) + ' dos cadastrados' +
(i ? '<br>' + pcV(e[1], etapas[i - 1][1]) + ' da etapa anterior' : '');
s.push('<text class="f-rot" x="0" y="' + (yT + 23.5) + '">' + e[0] + '</text>' +
'<polygon class="f-forma" tabindex="0" points="' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" data-dica="' + esc(dica) + '"/>' +
'<text class="f-txt" x="' + c + '" y="' + (yT + 23.5) + '" text-anchor="middle">' + nf(e[1]) + '</text>' +
'<text class="f-pc" x="' + W + '" y="' + (yT + 23.5) + '" text-anchor="end">' + (base ? Math.round(100 * e[1] / base) + '%' : '—') + '</text>');
if (i < etapas.length - 1) s.push('<text class="f-conv" x="' + c + '" y="' + (yT + HL + 14) + '" text-anchor="middle">↓ ' + pcV(etapas[i + 1][1], e[1]) + '</text>');
});
alvo.innerHTML = s.join('') + '</svg>';
}
const NOME_UF = { SP: 'São Paulo', MG: 'Minas Gerais', RJ: 'Rio de Janeiro', ES: 'Espírito Santo', PR: 'Paraná', SC: 'Santa Catarina',
RS: 'Rio Grande do Sul', BA: 'Bahia', PE: 'Pernambuco', CE: 'Ceará', MA: 'Maranhão', PB: 'Paraíba', RN: 'Rio Grande do Norte',
AL: 'Alagoas', PI: 'Piauí', SE: 'Sergipe', GO: 'Goiás', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', DF: 'Distrito Federal',
PA: 'Pará', AM: 'Amazonas', TO: 'Tocantins', RO: 'Rondônia', AP: 'Amapá', AC: 'Acre', RR: 'Roraima' };
function regioesCli(alvo, lista) {
const soma = lista.reduce((a, g) => a + g.t, 0);
const max = Math.max(1, Math.max.apply(null, lista.map((g) => g.t)));
$('#n-reg-c').textContent = nf(soma) + ' lojistas · ' + nf(lista.reduce((a, g) => a + g.ufs.filter((x) => x.uf !== '—').length, 0)) + ' UFs';
alvo.innerHTML = lista.length ? lista.map((g) => '<div class="reg-linha"><span class="reg-nome">' + esc(g.reg) + '</span>' +
'<span class="reg-trilho"><span class="reg-barra" style="width:' + (100 * g.t / max).toFixed(2) + '%">' +
g.ufs.map((x) => {
const t = x.n + x.r;
const d = '<b>' + esc(x.uf === '—' ? 'Sem UF no cadastro' : x.uf + ' · ' + (NOME_UF[x.uf] || x.uf)) + '</b><br>' + nf(t) + ' lojistas · ' + pcV(t, soma) + ' do total' +
'<br>Novos: ' + nf(x.n) + ' · Reativados: ' + nf(x.r) + '<br>Acessaram: ' + nf(x.ac) + ' · Ofertaram: ' + nf(x.of) + ' · Compraram: ' + nf(x.co);
return '<span class="reg-seg" style="flex-grow:' + t + '" tabindex="0" data-dica="' + esc(d) + '">' + (t / g.t > 0.12 ? esc(x.uf) : '') + '</span>';
}).join('') + '</span></span>' +
'<span class="reg-val num"><b>' + nf(g.t) + '</b> <span class="dim">' + (soma ? Math.round(100 * g.t / soma) + '%' : '') + '</span></span>' +
'<span class="reg-leg">' + g.ufs.map((x) => '<span class="reg-uf">' + esc(x.uf) + ' <b class="num">' + nf(x.n + x.r) + '</b></span>').join('') + '</span></div>').join('')
: '<p class="dim">Nenhum novo cadastro nem reativação neste recorte.</p>';
}
function coorteCli(alvo, lista) {
const FX = ['até 30d', '31–60d', '61–90d', '91–180d'];
const cab = '<thead><tr><th rowspan="2">Mês do cadastro</th><th rowspan="2" class="n">Cadastrados</th>' +
['Abriram anúncio', 'Ofertaram', 'Compraram'].map((g) => '<th colspan="4" class="grp">' + g + ' pela 1ª vez</th>').join('') + '</tr><tr>' +
[0, 1, 2].map(() => FX.map((f, k) => '<th class="n' + (k ? '' : ' ini') + '">' + f + '</th>').join('')).join('') + '</tr></thead>';
alvo.innerHTML = '<table>' + cab + '<tbody>' + lista.slice().reverse().map((g) => '<tr' + (g.m === RC.ref ? ' class="sel"' : '') + '><td>' + esc(rotMes(g.m)) + '</td>' +
'<td class="n">' + nf(g.cad) + '</td>' + g.f.map((fx) => fx.map((v, k) => '<td class="n' + (k ? '' : ' ini') + (v ? '' : ' z') + '">' + nf(v) +
(g.inc[k] ? '<span class="ast">*</span>' : '') + '</td>').join('')).join('') + '</tr>').join('') + '</tbody></table>';
}
const roscaV = (v, tot) => {
const raio = 36;
const volta = 2 * Math.PI * raio;
const arco = tot ? Math.max(0, Math.min(1, v / tot)) * volta : 0;
return '<svg class="rosca" viewBox="0 0 88 88" aria-hidden="true"><circle class="r-fundo" cx="44" cy="44" r="' + raio + '"/>' +
(arco > 0 ? '<circle class="r-arco" cx="44" cy="44" r="' + raio + '" stroke-dasharray="' + arco.toFixed(2) + ' ' + volta.toFixed(2) +
'" transform="rotate(-90 44 44)"/>' : '') + '<text class="r-pc" x="44" y="49" text-anchor="middle">' + nf(v) + '</text></svg>';
};
const areaV = (hist, k, nome) => {
const W = 98;
const H = 80;
const base = H - 3;
const n = hist.length;
const passo = (W - 8) / (n - 1);
const vals = hist.map((g) => (g ? g[k] : null));
const max = Math.max(1, Math.max.apply(null, vals.map((v) => v || 0))) * 1.1;
const xDe = (i) => 4 + i * passo;
const yDe = (v) => base - (base - 6) * v / max;
let s = '<svg class="semana" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><line class="s-base" x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '"/>';
const pts = [];
vals.forEach((v, i) => { if (v !== null) pts.push([xDe(i), yDe(v)]); });
if (pts.length > 1) {
const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
s += '<path class="s-area" d="' + d + 'L' + pts[pts.length - 1][0].toFixed(1) + ' ' + base + 'L' + pts[0][0].toFixed(1) + ' ' + base + 'Z"/><path class="s-linha" d="' + d + '"/>';
}
if (vals[n - 1] !== null) s += '<circle class="s-hoje" cx="' + xDe(n - 1).toFixed(1) + '" cy="' + yDe(vals[n - 1]).toFixed(1) + '" r="3"/>';
hist.forEach((g, i) => {
const dica = g ? '<b>' + esc(rotMesLongo(g.m)) + '</b><br>' + nf(g[k]) + ' ' + esc(nome) : 'antes dos 12 meses';
s += '<rect class="s-alvo" x="' + (xDe(i) - passo / 2).toFixed(1) + '" y="0" width="' + passo.toFixed(1) + '" height="' + H + '" data-dica="' + esc(dica) + '"/>';
});
return s + '</svg>';
};
function cartaoCli(c, sel) {
const ind = IND_C[FC.ind];
const k = ind[0];
const g = GRUPO_C[FC.grupo];
const v = c[k];
const tot = RC.total[RC.ref][k];
const ant = RC.ref > 0 && c.hist[10] ? c.hist[10][k] : null;
const dv = ant === null ? null : v - ant;
const marcado = sel === c.comit;
const nome = D.mes.comitentes[c.comit];
return '<button type="button" class="cartao comit' + (sel !== null && !marcado ? ' apagado' : '') + '" data-cc="' + c.comit + '"' +
' aria-pressed="' + marcado + '" aria-label="' + esc((marcado ? 'Tirar o filtro do comitente ' : 'Filtrar pelo comitente ') + nome) + '">' +
'<span class="comit-topo"><span class="comit-nome">' + esc(nome) + '</span><span class="tag">' + nf(c.eventos) + (c.eventos === 1 ? ' evento' : ' eventos') + '</span></span>' +
'<span class="comit-meio"><span class="comit-graf"><span class="comit-ind">' + esc(g) + ' que acessaram <b class="num">' + nf(c.ac) + '</b></span>' +
'<span class="comit-minis"><span class="mini m-rosca" data-dica="' + esc('<b>' + esc(nome) + '</b><br>' + nf(v) + ' ' + g + ' ' + ind[1] + '<br>' +
pcV(v, tot) + ' dos ' + nf(tot) + ' do painel em ' + rotMes(RC.ref)) + '">' + roscaV(v, tot) + '</span>' +
'<span class="mini m-sem">' + areaV(c.hist, k, g + ' ' + ind[1]) + '</span></span>' +
'<span class="comit-num"><b class="num">' + nf(v) + ' ' + ind[1] + '</b><span class="sep">·</span><span>' +
(dv === null ? '<span class="dim">—</span>' : '<span class="pp">' + (dv > 0 ? '▲ +' : dv < 0 ? '▼ −' : '') + nf(Math.abs(dv)) + ' vs mês anterior</span>') + '</span></span></span>' +
'<span class="comit-st"><span class="tot">Acessaram<b class="num">' + nf(c.ac) + '</b></span><span>Ofertaram<b class="num">' + nf(c.of) + '</b></span>' +
'<span>Compraram<b class="num">' + nf(c.co) + '</b></span>' +
(FC.grupo === 'todos' ? '<span class="lin-nr">Novos<b class="num">' + nf(c.nov) + '</b></span><span>Reativados<b class="num">' + nf(c.rea) + '</b></span>' : '') +
'</span></span>' + (c.valor ? '<span class="comit-rodape">Comprado <b class="num">' + rs(c.valor) + '</b></span>' : '') + '</button>';
}
function renderCli() {
contaFiltros();
if (FC.dia !== '' && FC.diaMes !== FM.mes) FC.dia = '';
RC = calculaCli(D, Object.assign({}, FM, FC));
const k = RC.kpi;
const ref = RC.ref;
const um = (id, v) => { $('#' + id).textContent = v; };
um('kc-nov', nf(k.novos));
um('kc-nov-pc', k.novos ? pc(k.n_ac / k.novos) + ' abriram anúncio' : 'nenhum cadastro em ' + rotMes(ref));
$('#kc-nov-bar').innerHTML = trilho(k.novos ? k.n_ac / k.novos : null);
um('kc-nov-ac', nf(k.n_ac)); um('kc-nov-of', nf(k.n_of)); um('kc-nov-co', nf(k.n_co));
um('kc-rea', nf(k.reat));
um('kc-rea-pc', k.reat ? pc(k.r_ac / k.reat) + ' abriram anúncio' : 'nenhuma reativação em ' + rotMes(ref));
$('#kc-rea-bar').innerHTML = trilho(k.reat ? k.r_ac / k.reat : null);
um('kc-rea-ac', nf(k.r_ac)); um('kc-rea-of', nf(k.r_of)); um('kc-rea-co', nf(k.r_co));
const nr = k.novos + k.reat;
um('kc-of', nf(k.nr_of));
um('kc-of-pc', nr ? pc(k.nr_of / nr) + ' dos novos e reativados' : '—');
$('#kc-of-bar').innerHTML = trilho(nr ? k.nr_of / nr : null);
um('kc-of-l', nf(k.nr_lances)); um('kc-of-ll', k.nr_of ? (k.nr_lances / k.nr_of).toFixed(1).replace('.', ',') : '—');
um('kc-co', nf(k.nr_co));
um('kc-co-pc', nr ? pc(k.nr_co / nr) + ' dos novos e reativados' : '—');
$('#kc-co-bar').innerHTML = trilho(nr ? k.nr_co / nr : null);
um('kc-co-v', nf(k.nr_compras)); um('kc-co-r', rs(k.nr_valor));
const ind = IND_C[FC.ind];
const g = GRUPO_C[FC.grupo];
const sel = FM.comit === '' ? null : Number(FM.comit);
um('comit-rot-c', 'Comitentes com evento em ' + rotMesLongo(ref));
const lista = RC.por_comit.slice().sort((a, b) => b[ind[0]] - a[ind[0]] || b.ac - a.ac || a.comit - b.comit);
$('#g-comit-c').innerHTML = lista.length ? lista.map((c) => cartaoCli(c, sel)).join('') : '<p class="dim">Nenhum comitente com lojista neste recorte.</p>';
funilCli($('#funil-c'), RC.funil);
um('n-funil-c', nf(k.novos) + ' cadastros em ' + rotMes(ref));
regioesCli($('#g-reg-c'), RC.regioes);
const soN = FC.grupo !== 'reat';
const soR = FC.grupo !== 'novos';
const serie = (x) => [soN ? x.nov : 0, soR ? x.rea : 0];
barrasL($('#g-dia-c'), RC.dias.map((x) => ({ rot: rotDiaM2(x.k), v: serie(x), l: x.tot,
dica: '<b>' + esc(rotDiaMLongo2(x.k)) + '</b><br>Total: ' + nf(x.tot) + ' lojistas<br><span class="amostra bc-nov"></span>Novos: ' + nf(x.nov) +
'<br><span class="amostra bc-rea"></span>Reativados: ' + nf(x.rea) + '<br><span class="dim">' +
(RC.dia === x.k ? 'clique para ver o mês inteiro nas horas' : 'clique para ver as horas deste dia') + '</span>' })),
{ series: ['bc-nov', 'bc-rea'], linha: {}, rotulos: true, sel: RC.dia >= 0 ? RC.dia : null });
um('n-dia-c', nf(RC.meses[ref].ac) + ' lojistas em ' + rotMes(ref));
barrasL($('#g-hora-c'), RC.horas.map((x) => ({ rot: x.h + 'h', v: serie(x), l: x.tot,
dica: '<b>' + x.h + 'h às ' + x.h + 'h59' + (RC.dia >= 0 ? ' · ' + esc(rotDiaMLongo2(RC.dia)) : '') + '</b><br>Total: ' + nf(x.tot) +
' lojistas<br><span class="amostra bc-nov"></span>Novos: ' + nf(x.nov) + '<br><span class="amostra bc-rea"></span>Reativados: ' + nf(x.rea) })),
{ series: ['bc-nov', 'bc-rea'], linha: {} });
um('n-hora-c', RC.dia >= 0 ? rotDiaMLongo2(RC.dia) : rotMes(ref));
coorteCli($('#coorte-c'), RC.coorte);
um('n-coorte-c', nf(RC.coorte.reduce((t, g) => t + g.cad, 0)) + ' cadastros em 12 meses');
um('n-ofan-c', 'veículos dos eventos');
['g-nr-ac-c', 'g-nr-of-c', 'g-nr-co-c'].forEach((x) => um(x + '-n', GRUPO_C[FC.grupo] + (FM.resp === '' ? '' : ' · ' + nomeCons(FM.resp))));
barrasL($('#g-ofan-c'), RC.meses.map((x, m) => ({ rot: rotMesEixo(m), v: [x.veiculos, x.vendidos], l: x.veiculos ? x.lances_todos / x.veiculos : null,
dica: '<b>' + esc(rotMesLongo(m)) + '</b><br><span class="amostra bc-cin"></span>Veículos: ' + nf(x.veiculos) + '<br><span class="amostra bc-ven"></span>Vendidos: ' +
nf(x.vendidos) + ' (' + pcV(x.vendidos, x.veiculos) + ')<br>Lances: ' + nf(x.lances_todos) + '<br>Lances por veículo: ' +
(x.veiculos ? (x.lances_todos / x.veiculos).toFixed(2).replace('.', ',') : '—') })), { series: ['bc-cin', 'bc-ven'], linha: { dec: true }, sel: ref });
[['ac', 'ac1', 'g-nr-ac-c', 'Abriram anúncio', 'abriu o 1º anúncio'], ['of', 'of1', 'g-nr-of-c', 'Ofertaram', 'deu o 1º lance'],
['co', 'co1', 'g-nr-co-c', 'Compraram', 'fez a 1ª compra']].forEach((p) => {
barrasL($('#' + p[2]), RC.meses_r.map((x, m) => ({ rot: rotMes(m).slice(0, 3), v: [x[p[1]], x[p[0]] - x[p[1]]],
dica: '<b>' + esc(rotMesLongo(m)) + '</b><br>' + p[3] + ': ' + nf(x[p[0]]) + '<br><span class="amostra bc-nov"></span>Novos (' + p[4] + ' no mês): ' +
nf(x[p[1]]) + ' (' + pcV(x[p[1]], x[p[0]]) + ')<br><span class="amostra bc-cin"></span>Recorrentes: ' + nf(x[p[0]] - x[p[1]]) })),
{ series: ['bc-nov', 'bc-cin'], empilha: true, sel: ref, alt: 220 });
});
consultCli();
rankingCli();
}
const NOME_TIPO = { n: 'Novo cadastro', r: 'Reativado', '': '—' };
const NOME_CANAL = {};
D.canais.forEach((c) => { NOME_CANAL[c[0]] = c[1]; });
const COLS_LJ = [
{ k: 'pos', t: '#', n: 1, asc: 1, h: (r) => nf(r.pos) },
{ k: 'nome', t: 'Lojista' },
{ k: 'tipo', t: 'Cliente' },
{ k: 'cons', t: 'Consultor' },
{ k: 'canal', t: 'Canal' },
{ k: 'uf', t: 'UF' },
{ k: 'dias', t: 'Dias com acesso', n: 1, h: (r) => nf(r.dias) },
{ k: 'lances', t: 'Lances', n: 1, h: (r) => nf(r.lances) },
{ k: 'compras', t: 'Compras', n: 1, h: (r) => nf(r.compras) },
{ k: 'valor', t: 'Valor comprado', n: 1, h: (r) => (r.valor ? rs(r.valor) : '—') }
];
function rankingCli() {
const nomes = D.mes.cli.nomes || [];
const linhas = RC.ranking.map((x) => ({ pos: x.pos, nome: nomes[x.l] || '—', tipo: NOME_TIPO[x.tipo], cons: D.consultores.length ? nomeCons(x.resp) : '—',
canal: NOME_CANAL[x.wl] || '—', uf: x.uf || '—', dias: x.dias, lances: x.lances, compras: x.compras, valor: x.valor }));
tabela('lj-c', COLS_LJ, linhas);
um2('n-lj-c', nf(linhas.length) + ' lojistas em ' + rotMes(RC.ref));
}
const nomeCons = (k) => (k === 'nd' || k === -1 ? 'Fora da carteira' : D.consultores[Number(k)] || ('consultor ' + k));
const roscaP = (p, rot) => {
const raio = 52;
const volta = 2 * Math.PI * raio;
const arco = p === null ? 0 : Math.max(0, Math.min(1, p)) * volta;
return '<svg class="rosca rosca-g" viewBox="0 0 128 128" role="img" aria-label="' + esc(rot) + '"><circle class="r-fundo" cx="64" cy="64" r="' + raio + '"/>' +
(arco > 0 ? '<circle class="r-arco" cx="64" cy="64" r="' + raio + '" stroke-dasharray="' + arco.toFixed(2) + ' ' + volta.toFixed(2) +
'" transform="rotate(-90 64 64)"/>' : '') + '<text class="r-pc" x="64" y="72" text-anchor="middle">' + (p === null ? '—' : pc(p)) + '</text></svg>';
};
const um2 = (id, v) => { $('#' + id).textContent = v; };
function consultCli() {
const tem = D.consultores.length > 0;
$('#sec-cons-c').hidden = !tem;
if (!tem) return;
const ind = IND_C[FC.ind][0];
const sel = FM.resp;
const chave = (c) => (c.r < 0 ? 'nd' : String(c.r));
const lista = RC.consult.filter((c) => c.r >= 0).sort((a, b) => b[ind] - a[ind] || b.ac - a.ac || a.r - b.r);
const max = Math.max(1, Math.max.apply(null, lista.map((c) => Math.max(c.ac, c.of, c.co))));
const barra = (v, cls) => '<span class="cons-b"><span class="cons-t"><span class="cons-f ' + cls + '" style="width:' + (100 * v / max).toFixed(2) + '%"></span></span>' +
'<b class="num">' + nf(v) + '</b></span>';
const fora = RC.consult.filter((c) => c.r < 0)[0] || { r: -1, ac: 0, of: 0, co: 0 };
const tot = lista.reduce((t, c) => t + c.ac, 0);
um2('n-cons-c', nf(tot) + ' ' + GRUPO_C[FC.grupo] + ' das carteiras acessaram em ' + rotMes(RC.ref));
$('#g-cons-c').innerHTML = lista.map((c) => {
const k = chave(c);
const dica = '<b>' + esc(nomeCons(k)) + '</b> · ' + esc(rotMesLongo(RC.ref)) + '<br><span class="amostra s-ac"></span>Acessaram: ' + nf(c.ac) +
'<br><span class="amostra s-of"></span>Ofertaram: ' + nf(c.of) + ' (' + pcV(c.of, c.ac) + ' de quem acessou)<br><span class="amostra s-co"></span>Compraram: ' + nf(c.co) +
(c.r >= 0 ? '<br>Lojistas na carteira: ' + nf(c.cart) : '') + '<br><span class="dim">' + (sel === k ? 'clique para ver todos' : 'clique para filtrar a rosca e os gráficos de baixo') + '</span>';
return '<button type="button" class="cons-linha' + (sel === k ? ' sel' : sel !== '' ? ' apaga' : '') + '" data-cons="' + k + '" aria-pressed="' + (sel === k ? 'true' : 'false') +
'" data-dica="' + esc(dica) + '"><span class="cons-nome">' + esc(nomeCons(k)) + '</span><span class="cons-barras">' +
barra(c.ac, 's-ac') + barra(c.of, 's-of') + barra(c.co, 's-co') + '</span></button>';
}).join('') +
'<button type="button" class="cons-fora' + (sel === 'nd' ? ' sel' : sel !== '' ? ' apaga' : '') + '" data-cons="nd" aria-pressed="' + (sel === 'nd' ? 'true' : 'false') +
'" title="' + (sel === 'nd' ? 'Clique para ver todos' : 'Clique para filtrar os gráficos de baixo pelas lojas fora da carteira') + '"><b>Fora da carteira</b> ' +
'<span class="num">' + nf(fora.ac) + '</span> acessaram · <span class="num">' + nf(fora.of) + '</span> ofertaram · <span class="num">' + nf(fora.co) +
'</span> compraram</button>';
const cs = RC.consult.filter((c) => c.r >= 0);
const alvo = sel === '' ? cs : cs.filter((c) => String(c.r) === sel);
const cart = alvo.reduce((t, c) => t + c.cart, 0);
const ac = alvo.reduce((t, c) => t + c.cart_ac, 0);
um2('t-cart-c', sel === '' ? 'Todas as carteiras' : nomeCons(sel));
um2('n-cart-c', rotMes(RC.ref));
if (sel === 'nd') {
$('#g-cart-c').innerHTML = roscaP(null, 'Fora da carteira: sem total para comparar');
$('#v-cart-c').innerHTML = '<span>Acessaram<b class="num">' + nf(fora.ac) + '</b></span>';
return;
}
const p = cart ? ac / cart : null;
$('#g-cart-c').innerHTML = roscaP(p, pcV(ac, cart) + ' dos lojistas da carteira acessaram');
$('#v-cart-c').innerHTML = '<span>Acessaram<b class="num">' + nf(ac) + '</b></span><span>Sem acesso<b class="num">' + nf(cart - ac) + '</b></span>' +
'<span>Na carteira<b class="num">' + nf(cart) + '</b></span>';
}
$('#g-cons-c').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-cons]');
if (!b) return;
const k = b.getAttribute('data-cons');
FM.resp = FM.resp === k ? '' : k;
montaFiltrosMes();
renderCli();
});
const rotDiaM2 = (k) => String(k + 1).padStart(2, '0') + '/' + MESES_D[RC.ref].slice(5, 7);
const rotDiaMLongo2 = (k) => SEMANA[new Date(Date.UTC(Number(MESES_D[RC.ref].slice(0, 4)), Number(MESES_D[RC.ref].slice(5, 7)) - 1, k + 1)).getUTCDay()] + ' ' + rotDiaM2(k);
const escolheDia = (ev) => {
const r = ev.target.closest ? ev.target.closest('rect.alvo[data-i]') : null;
if (!r) return;
const k = r.getAttribute('data-i');
FC.dia = FC.dia === k ? '' : k;
FC.diaMes = FM.mes;
renderCli();
};
$('#g-dia-c').addEventListener('click', escolheDia);
$('#g-dia-c').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') escolheDia(ev); });
$('#g-comit-c').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-cc]');
if (!b) return;
const c = b.getAttribute('data-cc');
FM.comit = FM.comit === c ? '' : c;
montaFiltrosMes();
renderCli();
});
[['seg-kpi-c', 'ind'], ['seg-cli', 'grupo']].forEach((p) => {
$('#' + p[0]).addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-v]');
if (!b) return;
FC[p[1]] = b.getAttribute('data-v');
alterna(p[0], FC[p[1]]);
renderCli();
});
});
const renderAba = () => (aba === 'cli' ? renderCli() : renderMes());
$('#seg-aba').addEventListener('click', (ev) => {
const b = ev.target.closest('button[data-v]');
if (!b) return;
trocaAba(b.getAttribute('data-v'));
});
function trocaAba(a2) {
aba = a2;
alterna('seg-aba', aba);
const cli = aba === 'cli';
$('#v-dia').hidden = aba !== 'dia';
$('#v-mes').hidden = aba !== 'mes';
$('#v-cli').hidden = !cli;
$('#fil-dia').hidden = aba !== 'dia';
$('#fil-mes').hidden = aba === 'dia';
$('#g-kpi').hidden = cli;
$('#g-modo').hidden = cli;
$('#g-kpi-c').hidden = !cli;
$('#g-cli').hidden = !cli;
$('#f-m-resp').closest('.fg').hidden = !cli || !D.consultores.length;
if (aba === 'mes') renderMes(); else if (cli) renderCli(); else render();
}
function redesenhaIndicador() {
if (aba === 'mes') { desenhaMes(); return; }
desenhaAtivos();
desenhaComitentes();
desenhaEventos();
}
let esperaLk = null;
document.addEventListener('click', (ev) => {
const a = ev.target.closest ? ev.target.closest('a[target="_blank"]') : null;
if (!a) return;
ev.preventDefault();
const url = a.href;
let w = null;
try { w = window.open(url, '_blank'); if (w) w.opener = null; } catch (e) { w = null; }
if (w) return;
let copiou = false;
try {
const t = document.createElement('textarea');
t.value = url;
t.style.position = 'fixed';
t.style.opacity = '0';
document.body.appendChild(t);
t.select();
copiou = document.execCommand('copy');
document.body.removeChild(t);
} catch (e) { copiou = false; }
const cx = $('#dica-lk');
cx.innerHTML = '<b>' + (copiou ? 'Link copiado' : 'O navegador bloqueou a abertura') + '</b>' +
'<span class="dim sub">Abra uma nova aba e cole o endereço:</span><span class="lk-url"></span>';
cx.querySelector('.lk-url').textContent = url;
cx.hidden = false;
clearTimeout(esperaLk);
esperaLk = setTimeout(() => { cx.hidden = true; }, 12000);
});
let espera = null;
let largAnt = window.innerWidth;
window.addEventListener('resize', () => {
if (window.innerWidth === largAnt) return;
largAnt = window.innerWidth;
clearTimeout(espera);
espera = setTimeout(() => { if (aba === 'mes') renderMes(); else if (aba === 'cli') renderCli(); else { desenhaAtivos(); render(); } }, 150);
});
$('#gloss-lista').innerHTML = D.glossario.map((g) =>
'<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>').join('');
$('#gloss-n').textContent = D.glossario.length + ' termos';
$('#gerado').textContent = dt(D.agora);
$('#base').textContent = nf(D.eventos.length) + ' eventos dos canais ' + D.canais.map((c) => c[0]).join(', ') +
' com fim desde ' + rotDia(0) + '/' + D.piso_dia.slice(0, 4) +
(D.carteira_em ? ' · carteira comercial de ' + D.carteira_em.slice(8, 10) + '/' + D.carteira_em.slice(5, 7) + '/' + D.carteira_em.slice(0, 4) : '');
const ICO = {
claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
escuro: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>'
};
function tema(t) {
document.documentElement.dataset.tema = t;
$('#logo').src = LOGO[t].extensa;
$('#logo-curta').src = LOGO[t].curta;
const alvo = t === 'escuro' ? 'claro' : 'escuro';
const b = $('#b-tema');
b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[alvo] + '</svg>';
b.setAttribute('aria-label', 'Mudar para o tema ' + alvo);
b.setAttribute('title', 'Tema ' + alvo);
}
tema(document.documentElement.dataset.tema || 'escuro');
$('#b-tema').addEventListener('click', () =>
tema(document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'));
gaveta(false);
montaFiltros();
montaFiltrosMes();
trocaAba('mes');
}*/}
const t = TXT.toString();
return [{ json: { APP: t.slice(t.indexOf('/*') + 2, t.lastIndexOf('*/')) } }];
