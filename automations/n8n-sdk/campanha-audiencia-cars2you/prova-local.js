/* Provas da Campanha de Audiência Cars2You.

     node prova-local.js

   Roda contra a coleta fictícia (sempre) e contra a real (dados-local.json,
   se existir). Os pontos são RECONTADOS aqui a partir das linhas cruas do
   banco, por um caminho diferente do calcula() do painel. */

const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');
const { enxuga } = require('./_enxuga');
const modelo = require('./_aplica-modelo');

/* a coleta fictícia fica fora do git: regera se faltar (semente fixa) */
if (!fs.existsSync(path.join(__dirname, 'dados-ficticios.json'))) require('./_ficticio.js');

let ok = 0; let falhas = 0;
const prova = (cond, msg) => { if (cond) ok++; else { falhas++; console.log('✗ ' + msg); } };
const ler = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');

/* ── 1. o SQL ─────────────────────────────────────────────────────────── */
const qs = roda('montar-consultas.js');
const Q = {}; qs.forEach((q) => { Q[q.json.queryName] = q.json; });
prova(qs.length === 3 && Q.acessos && Q.lances && Q.lojas, 'três consultas: acessos, lances, lojas');
qs.forEach((q) => {
  const s = q.json.sql;
  prova(s.indexOf('IN (4,7)') >= 0, q.json.queryName + ': só Cars2You (7) e Trucks2you (4)');
  prova(s.indexOf("name NOT LIKE '%teste%'") >= 0, q.json.queryName + ': loja de teste fora');
  prova(s.indexOf('FROM event_shops es') >= 0, q.json.queryName + ': comitente fora');
  prova(s.indexOf(">= '2026-12-07 00:00:00'") >= 0 && s.indexOf("< '2027-01-01 00:00:00'") >= 0, q.json.queryName + ': janela 07/12 a 31/12 inteiro');
  prova(s.indexOf('<=') < 0 || s.indexOf("<= '2026") < 0, q.json.queryName + ': fim exclusivo, sem <= na data');
  prova(s.indexOf('COUNT(*) AS total, JSON_ARRAYAGG') === 7, q.json.queryName + ': formato de uma linha só (teto de 50 linhas do MCP)');
});
prova(Q.acessos.sql.indexOf('al.id > 3994888') >= 0, 'acessos: faixa pelo id (access_logs sem índice por data)');
prova(Q.lances.sql.indexOf('o.id > 2111170') >= 0, 'lances: faixa pelo id (offers sem índice por data)');
prova(Q.lances.sql.indexOf('an.status IN (2,3,7)') >= 0 && Q.lances.sql.indexOf('an.offer_actual_id = o.id') >= 0, 'compra = lance vencedor em 2, 3 ou 7');
prova(Q.lances.sql.indexOf('o.price > 0') >= 0 && Q.lances.sql.indexOf('o.deleted_at IS NULL') >= 0, 'lance com valor e não apagado');
prova(Q.lances.sql.indexOf('ta.shop_id IN (SELECT st.id FROM shops st WHERE st.name LIKE') >= 0, 'negociação de anúncio de teste fora');
prova(Q.lances.sql.indexOf("NOT LIKE '%treinamento%'") >= 0 && Q.lances.sql.indexOf("NOT LIKE '%demonstra%'") >= 0, 'evento de teste, treinamento e demonstração fora');
prova(Q.lojas.sql.indexOf("u.email NOT LIKE '%@cars2you.com.br'") >= 0 && Q.lojas.sql.indexOf('internal_user') >= 0, 'contato: usuário interno fora');
prova(Q.lojas.sql.indexOf("u.email NOT LIKE '%@lmseminovos.com.br'") >= 0, 'contato: @lmseminovos fora (21/12)');
prova(Q.lojas.sql.indexOf('uv.nl <= 10') >= 0, 'contato: usuário em mais de 10 lojas fora (21/12)');
prova(Q.lojas.sql.indexOf("IF(uv.nc <= 1, '1', '0')") >= 0, 'contato: o exclusivo do CNPJ vem primeiro (21/12)');
prova(Q.lojas.sql.indexOf('cu.id = 9999999999 - CAST(SUBSTRING(ct.chave, 16) AS UNSIGNED)') >= 0 &&
  Q.lojas.sql.indexOf('MIN(us.user_id)') < 0, 'contato: escolhido pela chave, não pelo menor id (21/12)');
/* a chave: 1 (exclusivo) + 14 (acesso) + 10 (id invertido); o id volta inteiro e a ordem é a pedida */
{
  const chave = (exc, ult, id) => (exc ? '1' : '0') + (ult || '00000000000000') + String(9999999999 - id).padStart(10, '0');
  const idDe = (k) => 9999999999 - Number(k.substring(15));
  const ks = [chave(false, '20261220100000', 5), chave(true, null, 9), chave(true, '20261210080000', 7), chave(true, '20261210080000', 3)];
  const max = ks.slice().sort().pop();
  prova(idDe(chave(true, '20261210080000', 123456)) === 123456, 'chave do contato: o id volta inteiro');
  prova(idDe(max) === 3, 'chave do contato: exclusivo > acesso mais recente > menor id');
}
prova(Q.lojas.sql.indexOf('s.id IN (SELECT al.shop_id FROM access_logs') >= 0 && Q.lojas.sql.indexOf('s.id IN (SELECT o.buyer_shop_id FROM offers') >= 0,
  'lojas: o universo é cadastro OU acesso OU lance');
prova(Q.lojas.meta.dias === 25, 'a campanha tem 25 dias (07/12 a 31/12)');

/* a trava: depois de 01/01 10:00 o nó devolve nada */
const comRelogio = (iso) => {
  const RealDate = Date;
  global.Date = class extends RealDate { static now() { return RealDate.parse(iso); } };
  try { return roda('montar-consultas.js'); } finally { global.Date = RealDate; }
};
prova(comRelogio('2027-01-01T12:59:00Z').length === 3, '01/01 09:59 (Brasília) ainda consulta (pega a noite de 31/12)');
prova(comRelogio('2027-01-01T13:00:00Z').length === 0, '01/01 10:00 (Brasília) para calado');

/* ── 2. os nós viajam como string ─────────────────────────────────────── */
['montar-consultas.js', 'montar-painel.js', 'virar-arquivo.js'].forEach((f) => {
  const s = ler(f);
  prova(s.indexOf(String.fromCharCode(92)) < 0, f + ': sem barra invertida');
  prova(s.indexOf('`') < 0, f + ': sem template literal');
});
const painel = ler('montar-painel.js').split(String.fromCharCode(13, 10)).join(String.fromCharCode(10));
prova(painel.indexOf(modelo.blocoTema) >= 0, 'tema do nó igual ao que o injetor produz hoje');
prova(painel.indexOf(modelo.blocoLogos) >= 0, 'logos do nó iguais às que o injetor produz hoje');

/* ── 3. recontagem dos pontos a partir do cru ─────────────────────────── */
function recontagem(arquivo) {
  const d = JSON.parse(ler(arquivo));
  const out = roda('montar-painel.js', { 'Montar Consultas': d.consultas, 'MCP Consultas': d.mcp });
  const html = out[0].json.html; const r = out[0].json.resumo;
  const cru = d.mcp.map((m) => JSON.parse(m.json.structuredContent.rows[0][1]));
  const [aces, lanc, loj] = cru;
  const meta = d.consultas[0].json.meta;
  const ini = Date.parse(meta.ini.slice(0, 10) + 'T00:00:00Z');
  const pts = {}; const novo = {};
  const conta = (id) => { if (!(id in pts)) pts[id] = 0; };
  loj.forEach((l) => {
    conta(l[0]);
    const dc = Math.round((Date.parse(String(l[6]).slice(0, 10) + 'T00:00:00Z') - ini) / 86400000);
    if (l[6] && dc >= 0 && dc < 24) { pts[l[0]] += 8; novo[l[0]] = 1; }
  });
  let diasLogin = 0;
  aces.forEach((a) => { conta(a[0]); const n = a[1].toString(2).split('').filter((c) => c === '1').length; pts[a[0]] += n; diasLogin += n; });
  let nl = 0; let nc = 0;
  lanc.forEach((x) => { conta(x[0]); pts[x[0]] += 3 * x[2] + 8 * x[3]; nl += x[2]; nc += x[3]; });
  const total = Object.values(pts).reduce((s, v) => s + v, 0);
  const tag = arquivo + ': ';
  prova(r.kpi.lojistas === Object.keys(pts).length, tag + 'lojistas = lojas distintas do cru (' + r.kpi.lojistas + ')');
  prova(r.kpi.pontos === total, tag + 'pontos recontados do cru: ' + r.kpi.pontos + ' x ' + total);
  prova(r.kpi.dias_login === diasLogin && r.kpi.lances === nl && r.kpi.compras === nc, tag + 'dias de login, lances e compras recontados');
  prova(r.kpi.novos === Object.keys(novo).length, tag + 'novos cadastros recontados');
  prova(r.origem.cad === 8 * r.kpi.novos && r.origem.log === r.kpi.dias_login && r.origem.lan === 3 * r.kpi.lances &&
    r.origem.com === 8 * r.kpi.compras, tag + 'as quatro origens seguem a tabela 8 / 1 / 3 / 8');
  prova(r.top.every((t, i) => t.pontos === pts[t.id] && (i === 0 || r.top[i - 1].pontos >= t.pontos)), tag + 'top 5 com os pontos do cru e em ordem');
  prova(r.faixas.reduce((s, f) => s + f.n, 0) === r.kpi.lojistas, tag + 'faixas somam os lojistas (ninguém com zero)');
  for (let i = 1; i < r.funil.length; i++) prova(r.funil[i][1] <= r.funil[i - 1][1], tag + 'funil encolhe: ' + r.funil[i][0]);
  prova(r.funil[0][1] === r.kpi.novos, tag + 'o funil começa nos novos cadastros');
  /* o calcula do navegador, com filtros, fecha com o total */
  const D = JSON.parse(html.split('APP(')[html.split('APP(').length - 1].slice(0, -('</script></body></html>'.length + 2))
    .split(String.fromCharCode(92) + 'u003c').join('<'));
  const fonteCalc = painel.slice(painel.indexOf('function calcula('), painel.indexOf('/* ═', painel.indexOf('function calcula(')));
  const calcula = new Function(fonteCalc + '; return calcula;')();
  const t = calcula(D, { wl: '', tipo: '' });
  prova(t.kpi.pontos === r.kpi.pontos, tag + 'o calcula embutido na página dá o mesmo total');
  prova(t.dia.reduce((s, x) => s + x.cad + x.log + x.lan + x.com, 0) === t.kpi.pontos, tag + 'pontos por dia somam o total');
  const porCanal = D.canais.reduce((s, c) => s + calcula(D, { wl: String(c[0]), tipo: '' }).kpi.pontos, 0);
  prova(porCanal === t.kpi.pontos, tag + 'a soma dos canais dá o total');
  const nv = calcula(D, { wl: '', tipo: 'novo' }).kpi; const bs = calcula(D, { wl: '', tipo: 'base' }).kpi;
  prova(nv.lojistas + bs.lojistas === t.kpi.lojistas && nv.pontos + bs.pontos === t.kpi.pontos, tag + 'novos + base = todos');
  prova(nv.base === 0 && bs.novos === 0, tag + 'o filtro de tipo separa');
  prova(calcula(D, { wl: '', tipo: 'base' }).funil[0][1] === r.funil[0][1], tag + 'o filtro de tipo não muda o funil');
  /* as tags do CSV (18/12): uma por lojista, recontadas direto das lojas */
  const TAGS = ['score_comprador', 'score_oferta_sem_compra', 'score_so_acessa', 'score_inativo'];
  const porTag = {}; TAGS.forEach((k) => { porTag[k] = 0; });
  t.linhas.forEach((x) => { porTag[x.tag] = (porTag[x.tag] || 0) + 1; });
  prova(t.linhas.every((x) => TAGS.indexOf(x.tag) >= 0), tag + 'toda linha tem uma das quatro tags');
  const ind = { score_comprador: 0, score_oferta_sem_compra: 0, score_so_acessa: 0, score_inativo: 0 };
  D.lojas.forEach((l) => {
    const lan = l.ld.reduce((s, x) => s + x[1], 0); const com = l.ld.reduce((s, x) => s + x[2], 0);
    ind[com > 0 ? 'score_comprador' : lan > 0 ? 'score_oferta_sem_compra' : l.dm > 0 ? 'score_so_acessa' : 'score_inativo']++;
  });
  prova(TAGS.every((k) => ind[k] === porTag[k]), tag + 'tags recontadas das lojas batem: ' + TAGS.map((k) => k + "=" + porTag[k]).join(' '));
  prova(porTag.score_comprador === t.kpi.compradores && porTag.score_oferta_sem_compra === t.kpi.ofertantes - t.kpi.compradores,
    tag + 'comprador = lojas que compraram; oferta sem compra = com lance menos as que compraram');
  prova(t.linhas.filter((x) => x.tag === 'score_inativo').every((x) => x.dias === 0 && x.lan === 0 && x.novo),
    tag + 'todo inativo é novo cadastro sem acesso nem lance');
  prova(html.indexOf("['Nome', 'E-mail', 'Telefone', 'Empresa', 'Cidade', 'Estado', 'Acessos', 'Ofertas', 'Compras', 'Tags']") >= 0,
    tag + 'o CSV tem as dez colunas pedidas, nesta ordem');
  prova(html.indexOf('String.fromCharCode(0xFEFF) + linhas.join') >= 0, tag + 'o CSV sai com BOM (acentos certos)');
  /* a página */
  prova(html.indexOf('<html lang="pt-BR" data-tema="escuro">') >= 0, tag + 'abre no escuro (regra 7)');
  prova(D.n_canais === 2, tag + 'o subtítulo conta os dois canais da campanha, com ou sem atividade');
  prova(D.lojas.every((l) => l.w === 4 || l.w === 7 || (l.w === 0 && D.avisos.length > 0)), tag + 'nenhuma loja fora da Cars2You e da Trucks2you (0 só a que entrou com aviso)');
  prova(html.indexOf('id="exporta"') >= 0 && html.indexOf('Exportar CSV') >= 0, tag + 'botão de exportar');
  prova(/id="exporta"[^>]*data-dica="[^"]*salve este HTML no computador[^"]*abra o arquivo salvo no navegador/.test(html), tag + 'o botão de exportar avisa que é preciso salvar o HTML e abrir no navegador');
  prova(html.indexOf('class="cartao gloss"') >= 0 && D.glossario.length >= 8, tag + 'glossário');
  prova(html.indexOf('https://') < 0 && html.split('http://').length === html.split('http://www.w3.org/').length, tag + 'sem requisição de rede (regra 9)');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  prova(script.indexOf('<' + '/script') < 0, tag + 'nenhum nome de loja fecha o script');
  /* o nó enxuto dá o mesmo HTML */
  const tmp = path.join(__dirname, '_tmp-enxuto.js');
  fs.writeFileSync(tmp, enxuga(painel), 'utf8');
  try {
    const out2 = roda('_tmp-enxuto.js', { 'Montar Consultas': d.consultas, 'MCP Consultas': d.mcp });
    /* o toString() leva os comentários de dentro de calcula() e APP(): fora eles, igual */
    const semCom = (h) => h.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
    prova(semCom(out2[0].json.html) === semCom(html), tag + 'o nó enxuto produz o mesmo HTML (fora os comentários)');
  } finally { fs.unlinkSync(tmp); }
  return { d, r };
}
const fic = recontagem('dados-ficticios.json');
if (fs.existsSync(path.join(__dirname, 'dados-local.json'))) recontagem('dados-local.json');

/* ── 4. casos plantados ───────────────────────────────────────────────── */
function comCasos(muda) {
  const d = JSON.parse(JSON.stringify(fic.d));
  const cru = d.mcp.map((m) => JSON.parse(m.json.structuredContent.rows[0][1]));
  muda(cru);
  d.mcp.forEach((m, i) => { m.json.structuredContent.rows[0] = [cru[i].length, JSON.stringify(cru[i])]; });
  return roda('montar-painel.js', { 'Montar Consultas': d.consultas, 'MCP Consultas': d.mcp })[0].json;
}
const base = fic.r;
const novaLoja = (id, cad) => [id, 'Plantada ' + id, '', '', 7, 'Marketplace', cad, 3, 'SP', 'X', '', '', '', null, null, null, null];
let o = comCasos((c) => { c[2].push(novaLoja(1, '2026-12-31 23:59')); });
prova(o.resumo.kpi.novos === base.kpi.novos + 1 && o.resumo.kpi.pontos === base.kpi.pontos + 8, 'cadastro às 23:59 de 31/12 vale 8 pts');
o = comCasos((c) => { c[2].push(novaLoja(2, '2026-12-06 23:59')); });
prova(o.resumo.kpi.novos === base.kpi.novos && o.resumo.kpi.pontos === base.kpi.pontos, 'cadastro em 06/12 não é novo (e sem atividade não pontua)');
o = comCasos((c) => { c[2].push(novaLoja(3, '2026-12-06 10:00')); c[0].push([3, 1 + 4 + 8, '2026-12-10 09:00']); });
prova(o.resumo.kpi.pontos === base.kpi.pontos + 3 && o.resumo.kpi.dias_login === base.kpi.dias_login + 3, 'três dias de login = 3 pts');
o = comCasos((c) => { c[2].push(novaLoja(4, '2026-12-08 10:00')); c[0].push([4, 2, '2026-12-08 11:00']); c[1].push([4, 1, 5, 2, 100000]); });
prova(o.resumo.kpi.pontos === base.kpi.pontos + 8 + 1 + 15 + 16, 'novo + 1 dia + 5 lances + 2 compras = 40 pts');
prova(o.resumo.funil[4][1] === base.funil[4][1] + 1, 'a plantada aprovada que comprou entra no fim do funil');
o = comCasos((c) => { c[1].push([5, 2, 1, 0, 0]); });
prova(o.resumo.avisos.some((a) => a.indexOf('A loja 5 veio em lances') === 0) && o.resumo.kpi.pontos === base.kpi.pontos + 3,
  'lance de loja fora da consulta de lojas: conta e avisa');
let erro = '';
o = comCasos((c) => { c[1].push([7, 24, 1, 0, 0]); });
prova(o.resumo.kpi.pontos === base.kpi.pontos + 3, 'lance no dia 24 (31/12) conta 3 pts');
try { comCasos((c) => { c[1].push([6, 25, 1, 0, 0]); }); } catch (e) { erro = e.message; }
prova(erro.indexOf('fora da janela') >= 0, 'lance no dia 25 (01/01) derruba o run');
erro = '';
try {
  const d = JSON.parse(JSON.stringify(fic.d));
  d.mcp[0].json.structuredContent.rows[0][0] = 999999;
  roda('montar-painel.js', { 'Montar Consultas': d.consultas, 'MCP Consultas': d.mcp });
} catch (e) { erro = e.message; }
prova(erro.indexOf('Pacote incompleto') === 0, 'pacote menor que o total derruba o run');
o = comCasos((c) => { c[2].push(novaLoja(7, '2026-12-09 10:00').map((v, i) => (i === 1 ? 'Loja </script><b>x' : v))); });
prova(o.html.indexOf('Loja </script>') < 0, 'nome com </script> não fecha a tag');

console.log((falhas ? '✗ ' : '✓ ') + ok + ' provas ok' + (falhas ? ', ' + falhas + ' falharam' : ''));
process.exit(falhas ? 1 : 0);
