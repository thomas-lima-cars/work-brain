/* Nó Code "Distribuir" do workflow Distribuir Carteira (distribuição automática, pedido de 21/12/2026).

   Entra: a carteira ($('Ler Carteira')), as contas ($('Ler Contas'): consultor, segmento, ativo), os pedidos
   ($('Montar Consultas')) e as respostas do banco ($('MCP Distribuição'), na mesma ordem).
   Sai: UM item { inserir: [...], atualizar: [...], historico: [...], resumo }.

   Regras (Thomas, 21/12):
   - Plataforma da loja dá o segmento: Cars2You (WL 7) = Leves, Trucks2you (WL 4) = Pesados. Segmento do consultor:
     coluna `segmento` da Acesso Paineis (Patricia e Vitor = Pesados; Bianca, Gabriela, Isabella, Larissa e Renata = Leves).
   - Cadastro novo (desde INICIO, CNPJ fora da carteira) entra com o consultor Marketing.
   - Loja do Marketing com oferta depois de entrar no Marketing (e acesso nos últimos 6 meses) vai para o consultor do
     segmento com MENOS lojas na carteira; empate: menos lojas ativas (acesso em 6 meses); empate: ordem do nome.
   - Loja distribuída sem acesso nos últimos 6 meses volta para o Marketing. Só a distribuída: as da planilha ficam.
   - Troca à mão na página (origem_consultor = manual) não é mexida. Loja da planilha (origem vazia) também não.
   - CNPJ com mais de uma loja: vale a última oferta e o último acesso de qualquer uma; a plataforma é a da loja com a
     oferta mais recente (sem oferta, a do cadastro mais antigo). */
/*__CAMPOS__*/
/*__COMUM__*/
const QUEM = 'Distribuição automática';
const so14 = (x) => { if (/[A-Za-z]/.test(txt(x))) return ''; const d = txt(x).replace(/\D/g, ''); return d && d.length <= 14 ? d.padStart(14, '0') : ''; };
const SEG = { 7: 'Leves', 4: 'Pesados' };
const PLAT = { 7: 'Cars2You', 4: 'Trucks2you' };
const maior = (a, b) => (txt(a) > txt(b) ? txt(a) : txt(b));

function lerPacotes(pedidos, respostas) {
  if (respostas.length !== pedidos.length) throw new Error('MCP Distribuição devolveu ' + respostas.length + ' respostas para ' + pedidos.length + ' consultas.');
  const out = {};
  pedidos.forEach((p, i) => {
    const r = respostas[i];
    const sc = r ? (r.structuredContent || r) : null;
    if (!sc || !sc.rows || !sc.columns) throw new Error('A consulta ' + p.queryName + ' não voltou do MCP: ' + JSON.stringify(r).slice(0, 300));
    const row = sc.rows[0] || [];
    const total = Number(row[sc.columns.indexOf('total')]);
    let l = row[sc.columns.indexOf('linhas')];
    if (typeof l === 'string') l = JSON.parse(l);
    if (l === null || l === undefined) l = [];
    if (!Number.isFinite(total) || l.length !== total) throw new Error('Pacote incompleto em ' + p.queryName + ': o banco contou ' + total + ' e chegaram ' + l.length);
    out[p.queryName] = p.cols ? l.map((a) => { const o = {}; p.cols.forEach((k, j) => { o[k] = a[j]; }); return o; }) : l;
  });
  return out;
}

/* 6 meses antes de hoje (AAAA-MM-DD), pelo calendário */
function seisMesesAntes(hoje) {
  const [a, m, d] = hoje.split('-').map(Number);
  const x = new Date(Date.UTC(a, m - 1 - 6, 1));
  const ult = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(d, ult));
  return x.toISOString().slice(0, 10);
}

function distribuir(linhas, contas, lojas, ativos, agora) {
  const hoje = agora.slice(0, 10);
  const corte = seisMesesAntes(hoje);
  const resumo = { hoje: hoje, corte_6_meses: corte, lojas_do_banco: lojas.length, novas: 0, distribuidas: {}, voltaram: 0, rastreio: 0, avisos: [] };

  /* consultores por segmento */
  const segDe = {};
  contas.forEach((u) => {
    const c = txt(u.consultor), s = txt(u.segmento);
    if (!c || txt(u.ativo).toLowerCase() !== 'sim') return;
    if (s === 'Leves' || s === 'Pesados') segDe[c] = s;
  });
  const doSeg = (s) => Object.keys(segDe).filter((c) => segDe[c] === s).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  ['Leves', 'Pesados'].forEach((s) => { if (!doSeg(s).length) resumo.avisos.push('Nenhum consultor ativo com segmento ' + s + ' na Acesso Paineis.'); });

  /* lojas do banco por CNPJ */
  const banco = {};
  lojas.forEach((l) => {
    const c = so14(l.cnpj);
    if (!c) return;
    const b = banco[c];
    if (!b) { banco[c] = { ref: l, uo: txt(l.uo), ua: txt(l.ua) }; return; }
    const troca = txt(l.uo) > txt(b.ref.uo) || (!txt(l.uo) && !txt(b.ref.uo) && txt(l.cad) < txt(b.ref.cad));
    b.uo = maior(b.uo, l.uo); b.ua = maior(b.ua, l.ua);
    if (troca) b.ref = l;
  });
  const ativosSet = {}; ativos.forEach((c) => { const k = so14(c); if (k) ativosSet[k] = 1; });

  /* a carteira como está; cada mudança desta rodada entra em `mud` */
  const tab = {};
  linhas.forEach((r) => { const c = so14(r.cnpj); if (c) tab[c] = Object.assign({}, r, { cnpj: c }); });
  const inserir = [], historico = [], mud = {};
  const muda = (r, campos) => { Object.assign(r, campos); mud[r.cnpj] = Object.assign(mud[r.cnpj] || { cnpj: r.cnpj }, campos); };

  Object.keys(banco).sort().forEach((c) => {
    const b = banco[c], l = b.ref, wl = Number(l.wl);
    const r = tab[c];
    if (!r) {
      const nova = {};
      CAMPOS.forEach((f) => { nova[f.col] = f.col === 'versao' ? 1 : ''; });
      Object.assign(nova, {
        cnpj: c, razao_social: txt(l.nome), uf: txt(l.uf), cidade: txt(l.cidade), telefone: txt(l.tel),
        segmento: SEG[wl] || '', carteira: wl === 4 ? 'pesados' : 'leves', consultor: MARKETING,
        origem_carteira: 'Cadastro novo', observacao: 'Cadastro na plataforma em ' + txt(l.cad),
        plataforma: PLAT[wl] || '', shop_id: txt(l.id), origem_consultor: 'marketing', marketing_desde: txt(l.cad) || hoje,
        ultima_oferta: b.uo, ultimo_acesso: b.ua, alterado_em: agora, alterado_por: QUEM
      });
      tab[c] = nova; inserir.push(nova); resumo.novas++;
      return;
    }
    const o = txt(r.origem_consultor);
    if (o !== 'marketing' && o !== 'distribuicao') return;
    const rastro = {};
    if (b.uo !== txt(r.ultima_oferta)) rastro.ultima_oferta = b.uo;
    if (b.ua !== txt(r.ultimo_acesso)) rastro.ultimo_acesso = b.ua;
    if (!txt(r.plataforma) && PLAT[wl]) { rastro.plataforma = PLAT[wl]; rastro.shop_id = txt(l.id); }
    if (Object.keys(rastro).length) { muda(r, rastro); resumo.rastreio++; }
  });

  /* contagem por consultor: lojas e lojas ativas, sobre a carteira inteira */
  const ativa = (r) => !!ativosSet[r.cnpj] || txt(r.ultimo_acesso) >= corte;
  const conta = {};
  const somar = (cons, r, n) => { if (!cons) return; const k = conta[cons] = conta[cons] || { t: 0, a: 0 }; k.t += n; if (ativa(r)) k.a += n; };
  Object.keys(tab).forEach((c) => somar(txt(tab[c].consultor), tab[c], 1));

  const trocar = (r, para, campos) => {
    const antes = txt(r.consultor);
    somar(antes, r, -1);
    const novaVersao = (Number(r.versao) || 1) + (inserir.indexOf(r) >= 0 ? 0 : 1);
    muda(r, Object.assign({ consultor: para, versao: novaVersao, alterado_em: agora, alterado_por: QUEM }, campos));
    somar(para, r, 1);
    historico.push({ cnpj: r.cnpj, razao_social: txt(r.razao_social), campo: 'consultor', antes: antes, depois: para, quem: QUEM, em: agora });
  };

  /* 1. distribuídas sem acesso em 6 meses voltam ao Marketing */
  Object.keys(tab).sort().forEach((c) => {
    const r = tab[c];
    if (txt(r.origem_consultor) !== 'distribuicao' || txt(r.ultimo_acesso) >= corte) return;
    trocar(r, MARKETING, { origem_consultor: 'marketing', marketing_desde: hoje });
    resumo.voltaram++;
  });

  /* 2. Marketing com oferta depois de entrar, e acesso em 6 meses, vai para um consultor do segmento */
  const fila = Object.keys(tab).map((c) => tab[c]).filter((r) => txt(r.origem_consultor) === 'marketing' &&
    txt(r.ultima_oferta) && txt(r.ultima_oferta) >= txt(r.marketing_desde) && txt(r.ultimo_acesso) >= corte)
    .sort((a, b) => (txt(a.ultima_oferta) + a.cnpj).localeCompare(txt(b.ultima_oferta) + b.cnpj));
  fila.forEach((r) => {
    const seg = txt(r.plataforma) === 'Trucks2you' ? 'Pesados' : txt(r.plataforma) === 'Cars2You' ? 'Leves' : txt(r.segmento);
    const cands = doSeg(seg);
    if (!cands.length) { resumo.avisos.push('Sem consultor de ' + (seg || 'segmento vazio') + ' para ' + r.cnpj + '; segue no Marketing.'); return; }
    const k = (x) => conta[x] || { t: 0, a: 0 };
    const para = cands.slice().sort((x, y) => (k(x).t - k(y).t) || (k(x).a - k(y).a) || x.localeCompare(y, 'pt-BR'))[0];
    trocar(r, para, { origem_consultor: 'distribuicao', distribuido_em: hoje });
    resumo.distribuidas[para] = (resumo.distribuidas[para] || 0) + 1;
  });

  /* o que vai à tabela: as novas inteiras (com o que mudou nelas), as outras só com os campos mudados */
  const novas = {}; inserir.forEach((r) => { novas[r.cnpj] = 1; });
  const atualizar = Object.keys(mud).filter((c) => !novas[c]).map((c) => mud[c]);
  resumo.carteira_por_consultor = {};
  Object.keys(conta).sort().forEach((c) => { if (conta[c].t) resumo.carteira_por_consultor[c] = conta[c]; });
  return { inserir: inserir, atualizar: atualizar, historico: historico, resumo: resumo };
}

/*__FIM_FUNCOES__*/
const pacotes = lerPacotes($('Montar Consultas').all().map((i) => i.json), $('MCP Distribuição').all().map((i) => i.json));
const saida = distribuir(
  $('Ler Carteira').all().map((i) => i.json).filter((r) => r && r.cnpj),
  $('Ler Contas').all().map((i) => i.json),
  pacotes.lojas, pacotes.ativos, agoraBr());
return [{ json: saida }];
