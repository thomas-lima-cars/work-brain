/* Nó "Preparar Dados": junta as páginas do laço nos títulos do painel e monta a consulta das placas. */
const ult = $input.first().json;
const D = { titulos: [], baixas: [], clientes: [], vendedores: [], categorias: [] };
for (let i = 0; i <= ult.run; i++) {
  const p = $('Guardar Página').first(0, i).json;
  const k = p.passo === 'fora' ? 'baixas' : p.passo;
  if (D[k]) for (const x of p.dados) D[k].push(x);
}
Object.keys(D).forEach((k) => { if (!D[k].length) throw new Error('Preparar Dados: nada veio de ' + k); });

const ENT = { '&amp;': '&', '&quot;': '"', '&lt;': '<', '&gt;': '>', '&#39;': "'", '&#039;': "'", '&apos;': "'" };
const txt = (s) => (s === null || s === undefined ? '' : String(s).replace(/&(amp|quot|lt|gt|apos|#0?39);/g, (e) => ENT[e]).trim());
const iso = (s) => (s ? s.split('/').reverse().join('-') : null);
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const hoje = $('Planejar').first().json.ctx.hoje;
const mapa = (l) => { const o = {}; l.forEach((x) => { o[x.id] = x; }); return o; };
const cli = mapa(D.clientes);
const ven = mapa(D.vendedores);
const cat = mapa(D.categorias);
const bx = {};
const vistas = {};
D.baixas.forEach((b) => {
  if (vistas[b.b]) return;
  vistas[b.b] = 1;
  const o = bx[b.id] || (bx[b.id] = { v: 0, d: '' });
  o.v += b.valor;
  if (iso(b.data) > o.d) o.d = iso(b.data);
});
const NOME = { RECEBIDO: 'Recebido', LIQUIDADO: 'Recebido', CANCELADO: 'Cancelado', ATRASADO: 'Atrasado', AVENCER: 'A vencer', VENCEHOJE: 'Vence hoje' };
const situacao = (t) => {
  const s = String(t.st).replace(/[\s_]/g, '').toUpperCase();
  if (s === 'PAGTOPARCIAL') return 'Recebido Parcialmente (' + (iso(t.prev) < hoje ? 'Atrasado' : 'A vencer') + ')';
  const n = NOME[s];
  if (!n) throw new Error('Situacao desconhecida do Omie: ' + s);
  if (t.blq) return n + ' (bloqueado)';
  if (n === 'Recebido' || n === 'Cancelado') return n;
  return n + (t.boleto ? ' (boleto gerado)' : '');
};
const titulos = D.titulos.map((t) => {
  const c = cli[t.cli];
  if (!c) throw new Error('Titulo com cliente fora do cadastro');
  const b = bx[t.id] || { v: 0, d: null };
  const sit = situacao(t);
  const fechado = /^(Recebido$|Recebido \(|Cancelado)/.test(sit);
  const recebido = r2(b.v);
  return { sit: sit, doc: txt(t.doc), valor: t.valor, liquido: r2(t.valor - t.imposto), recebido: recebido,
    aberto: fechado ? 0 : Math.max(r2(t.valor - t.imposto - recebido), 0), receb: b.d || null, venc: iso(t.venc),
    inc: iso(t.inc), cat: t.cat ? txt((cat[t.cat] || { nome: t.cat }).nome) : '(rateada)',
    ven: ven[t.ven] ? txt(ven[t.ven].nome) : '', cli: txt(c.razao) || txt(c.fantasia), cnpj: txt(c.cnpj) };
});

const placa = (doc) => {
  const n = doc.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(n) && !/^RPS/i.test(doc) ? n : null;
};
const placas = {};
titulos.forEach((t) => { const p = placa(t.doc); if (p && t.cat === 'Clientes - Serviços Prestados') placas[p] = 1; });
const lista = Object.keys(placas).sort();
if (!lista.length) throw new Error('Nenhuma placa nos titulos');
const sql = "SELECT COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(x.p, x.id, x.a, x.sid, x.nome, x.g)) AS linhas FROM (" +
  "SELECT UPPER(REPLACE(v.plate, '-', '')) AS p, v.id AS id, v.deleted_at IS NULL AS a, v.shop_id AS sid, s.name AS nome, cg.name AS g" +
  " FROM vehicles v LEFT JOIN shops s ON s.id = v.shop_id LEFT JOIN categories c ON c.id = v.category_id" +
  " LEFT JOIN category_groups cg ON cg.id = c.category_group_id" +
  " WHERE UPPER(REPLACE(v.plate, '-', '')) IN (" + lista.map((p) => "'" + p + "'").join(',') + ")) x";
return [{ json: { sql: sql, database: 'cars2you_production', titulos: titulos, hoje: hoje } }];
