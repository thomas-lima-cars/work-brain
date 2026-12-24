/* Nó "Guardar Página": confere a resposta do Omie, guarda só os campos usados e diz qual é a
   próxima chamada. O laço é sequencial (uma chamada por vez, regra do Omie). Falha = para tudo:
   o painel publicado fica como estava. Só métodos Listar..., nunca escrita. */
const req = $('Chamada').first(0, $runIndex).json;
const r = $input.first().json;
const ctx = Object.assign({}, req.ctx);
const br = (iso) => iso.split('-').reverse().join('/');
const maisDias = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const erro = (m) => { throw new Error('Omie, ' + req.metodo + ': ' + m); };
const sai = (dados, prox) => [{ json: { passo: req.passo, dados: dados, run: $runIndex, fim: !prox, proxima: prox || null } }];

if (r.faultstring) {
  const seg = /(\d+)\s*segundos/.exec(r.faultstring);
  if (req.tentativa === 1 && seg && Number(seg[1]) <= 300) {
    return sai([], Object.assign({}, req, { tentativa: 2, espera: Number(seg[1]) + 5 }));
  }
  erro(r.faultstring);
}

const pede = (passo, servico, metodo, filtros) => {
  if (metodo.indexOf('Listar') !== 0) throw new Error('so metodos de leitura');
  return { passo: passo, servico: servico, metodo: metodo, filtros: filtros, tentativa: 1, espera: 0, ctx: ctx };
};
const lista = (passo, servico, metodo, extra) => {
  ctx.lidos = 0;
  return pede(passo, servico, metodo, Object.assign({}, extra || {}, { pagina: 1, registros_por_pagina: 100 }));
};
const janela = (de) => {
  const ate = maisDias(de, 30) < ctx.hoje ? maisDias(de, 30) : ctx.hoje;
  ctx.ate = ate;
  return pede('baixas', 'financas/contareceber', 'ListarRecebimentosRealizados',
    { data_de: br(de), data_ate: br(ate), registros_por_pagina: 500, codigo_conta_corrente: ctx.conta_id });
};

/* páginas numeradas: devolve a próxima página, ou null quando acabou (com a contagem conferida) */
const paginada = (chave) => {
  const itens = r[chave];
  if (!Array.isArray(itens)) erro('resposta sem ' + chave);
  if (req.filtros.pagina === 1) { ctx.paginas = Number(r.total_de_paginas); ctx.total = Number(r.total_de_registros); }
  ctx.lidos += itens.length;
  if (req.filtros.pagina < ctx.paginas) {
    return pede(req.passo, req.servico, req.metodo, Object.assign({}, req.filtros, { pagina: req.filtros.pagina + 1 }));
  }
  if (ctx.lidos !== ctx.total) erro('contagem nao bate, lidos ' + ctx.lidos + ' de ' + ctx.total);
  return null;
};

if (req.passo === 'contas') {
  const c = (r.ListarContasCorrentes || []).filter((x) => x.descricao === ctx.conta);
  if (c.length !== 1) erro('esperava uma conta ' + ctx.conta + ', achei ' + c.length);
  ctx.conta_id = c[0].nCodCC;
  return sai([], lista('titulos', 'financas/contareceber', 'ListarContasReceber', {
    filtrar_por_data_de: br(ctx.inicio), filtrar_por_data_ate: br(ctx.hoje),
    filtrar_apenas_inclusao: 'S', filtrar_conta_corrente: ctx.conta_id }));
}

if (req.passo === 'titulos') {
  const prox = paginada('conta_receber_cadastro');
  const dados = r.conta_receber_cadastro.map((t) => {
    let imposto = 0;
    ['ir', 'iss', 'inss', 'pis', 'cofins', 'csll'].forEach((i) => {
      if (t['retem_' + i] === 'S') imposto += Number(t['valor_' + i] || 0);
    });
    return { id: t.codigo_lancamento_omie, doc: t.numero_documento, st: t.status_titulo, valor: Number(t.valor_documento),
      imposto: imposto, blq: t.bloqueado === 'S', boleto: !!t.boleto && t.boleto.cGerado === 'S',
      prev: t.data_previsao, venc: t.data_vencimento, reg: t.data_registro, inc: t.info && t.info.dInc,
      cat: t.codigo_categoria, ven: t.codigo_vendedor, cli: t.codigo_cliente_fornecedor };
  });
  return sai(dados, prox || janela(ctx.inicio));
}

if (req.passo === 'baixas') {
  if (r.success === false) erro(r.mensagem);
  const itens = r.dados || [];
  if (itens.length !== Number(r.quantidade || 0)) erro('contagem da pagina nao bate');
  const dados = itens.map((b) => ({ b: b.codigo_baixa, id: b.codigo_lancamento, valor: Number(b.valor), data: b.data_baixa }));
  const cursor = Number(r.proximo_codigo_baixa || 0);
  if (cursor) {
    if (cursor === req.filtros.ultimo_codigo_baixa) erro('a pagina nao avancou');
    return sai(dados, pede('baixas', req.servico, req.metodo, Object.assign({}, req.filtros, { ultimo_codigo_baixa: cursor })));
  }
  if (ctx.ate < ctx.hoje) return sai(dados, janela(maisDias(ctx.ate, 1)));
  /* recebidos sem baixa na conta (baixados em outra, ou antes de 2026): um a um */
  const com = {};
  const recebidos = [];
  for (let i = 0; i <= $runIndex; i++) {
    const q = $('Chamada').first(0, i).json;
    const x = $('Chamar Omie').first(0, i).json;
    if (q.passo === 'baixas') (x.dados || []).forEach((b) => { com[b.codigo_lancamento] = 1; });
    if (q.passo === 'titulos') (x.conta_receber_cadastro || []).forEach((t) => {
      if (/^(RECEBIDO|LIQUIDADO)$/i.test(String(t.status_titulo).trim())) recebidos.push({ id: t.codigo_lancamento_omie, reg: t.data_registro });
    });
  }
  ctx.fora = recebidos.filter((t) => !com[t.id]);
  return sai(dados, foraOuClientes());
}

function foraOuClientes() {
  if (!ctx.fora.length) return lista('clientes', 'geral/clientes', 'ListarClientes');
  const t = ctx.fora[0];
  return pede('fora', 'financas/mf', 'ListarMovimentos',
    { nPagina: 1, nRegPorPagina: 100, nCodTitulo: t.id, dDtRegDe: t.reg, dDtRegAte: t.reg });
}

if (req.passo === 'fora') {
  const id = req.filtros.nCodTitulo;
  const m = (r.movimentos || []).filter((x) => x.detalhes.nCodTitulo === id && x.detalhes.cGrupo === 'CONTA_A_RECEBER');
  if (m.length !== 1 || !m[0].detalhes.dDtPagamento) erro('titulo recebido sem baixa nem pagamento');
  const v = m[0].resumo;             // nValPago vem bruto
  const pago = Number(v.nValPago || 0) - Number(v.nDesconto || 0) + Number(v.nJuros || 0) + Number(v.nMulta || 0);
  ctx.fora = ctx.fora.slice(1);
  return sai([{ b: 'fora-' + id, id: id, valor: pago, data: m[0].detalhes.dDtPagamento }], foraOuClientes());
}

if (req.passo === 'clientes') {
  const prox = paginada('clientes_cadastro');
  return sai(r.clientes_cadastro.map((c) => ({ id: c.codigo_cliente_omie, razao: c.razao_social, fantasia: c.nome_fantasia, cnpj: c.cnpj_cpf })),
    prox || lista('vendedores', 'geral/vendedores', 'ListarVendedores'));
}
if (req.passo === 'vendedores') {
  const prox = paginada('cadastro');
  return sai(r.cadastro.map((v) => ({ id: v.codigo, nome: v.nome })), prox || lista('categorias', 'geral/categorias', 'ListarCategorias'));
}
if (req.passo === 'categorias') {
  const prox = paginada('categoria_cadastro');
  return sai(r.categoria_cadastro.map((c) => ({ id: c.codigo, nome: c.descricao })), prox);
}
erro('passo desconhecido ' + req.passo);
