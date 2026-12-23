/* Nó Code "Distribuir" do workflow Distribuir Carteira (distribuição automática, 21/12/2026; regras de 23/12/2026).

   Entra: a carteira ($('Ler Carteira')), as contas ($('Ler Contas'): consultor, segmento, ativo), os pedidos
   ($('Montar Consultas')) e as respostas do banco ($('MCP Distribuição'), na mesma ordem).
   Sai: UM item { inserir: [...], atualizar: [...], historico: [...], resumo }.

   Regras (Thomas, 23/12):
   - Base: entra a loja da plataforma (WLS) com acesso nos últimos 6 meses, e o cadastro dos últimos 30 dias. Uma linha por CNPJ.
   - Com oferta nos últimos 6 meses, a loja fica com um consultor: quem já tem consultor segue com ele; a do Marketing (com
     oferta depois de entrar no Marketing) e a sem consultor vão para o do segmento com MENOS lojas; empate: menos lojas
     com acesso em 6 meses; empate: nome.
   - Sem oferta E sem contato (data_ultimo_contato) nos últimos 6 meses, fica com o Marketing. Sem oferta mas com contato,
     segue com o consultor. A troca feita à mão na página (origem manual) é respeitada.
   - Segmento: Trucks2you (WL 4) = Pesados, os outros = Leves; do consultor, a coluna `segmento` da Acesso Paineis.
   - CNPJ com mais de uma loja: última oferta e último acesso de qualquer loja da plataforma; a plataforma é a da oferta
     mais recente (sem oferta, a do cadastro mais antigo). Compras e cadastro mais antigo: todas as lojas do CNPJ.
   - Temperatura, potencial e prioridade de TODAS as lojas, recalculados a cada rodada (classificar.js).
   - Trava: na rodada agendada, mais de MAX_VOLTAM lojas indo ao Marketing para a rodada (banco incompleto). A rodada
     feita à mão (Rodar) passa: é a da primeira carga. */
/*__COLUNAS__*/
/*__BASICO__*/
/*__CLASSIFICAR__*/
const QUEM = 'Distribuição automática';
const WLS = __WLS__;
const MAX_VOLTAM = 100;
const so14 = (x) => { if (/[A-Za-z]/.test(txt(x))) return ''; const d = txt(x).replace(/\D/g, ''); return d && d.length <= 14 ? d.padStart(14, '0') : ''; };
const PLAT = { 7: 'Cars2You', 4: 'Trucks2you', 43: 'C6 Auto', 48: 'Colaboradores C6', 62: 'Lance Fácil BTB', 65: 'Lance Fácil BTB Associados' };
const segDoWl = (wl) => (wl === 4 ? 'Pesados' : 'Leves');
/* o cadastro tem acento quebrado ("CUIABu00c1"): volta a ser letra */
const acento = (x) => txt(x).replace(/\\?u00([c-f][0-9a-f])/gi, (m, h) => String.fromCharCode(parseInt(h, 16)));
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

/* as lojas do banco somadas por CNPJ */
function porCnpj(pac, hoje) {
  const uo = {}, ua = {}, co = {}, banco = {};
  pac.ofertas.forEach((o) => { uo[o.id] = txt(o.uo); });
  pac.acessos.forEach((a) => { ua[a.id] = txt(a.ua); });
  pac.compras.forEach((c) => { co[c.id] = c; });
  pac.lojas.forEach((l) => {
    const c = so14(l.cnpj);
    if (!c) return;
    const b = banco[c] = banco[c] || { ref: null, uo: '', ua: '', cad: '', n: 0, vol: 0, pc: '', uc: '' };
    const cad = txt(l.cad);
    if (cad && (!b.cad || cad < b.cad)) b.cad = cad;
    const k = co[l.id];
    if (k) {
      b.n += Number(k.n) || 0; b.vol += Number(k.vol) || 0; b.uc = maior(b.uc, k.uc);
      if (txt(k.pc) && (!b.pc || txt(k.pc) < b.pc)) b.pc = txt(k.pc);
    }
    if (WLS.indexOf(Number(l.wl)) < 0) return;
    const of = uo[l.id] || '';
    b.uo = maior(b.uo, of); b.ua = maior(b.ua, ua[l.id]);
    if (!Number(l.ok)) return;
    const x = { l: l, uo: of, cad: cad };
    if (!b.ref || x.uo > b.ref.uo || (!x.uo && !b.ref.uo && x.cad < b.ref.cad)) b.ref = x;
  });
  return banco;
}

/* op: { redistribuir: true } tira o consultor de toda loja com oferta e distribui de novo (só na carga, se pedido);
       { manualFica: false } manda ao Marketing também a trocada à mão; { maxVoltam: n } a trava */
function distribuir(linhas, contas, pac, agora, op) {
  op = op || {};
  const hoje = agora.slice(0, 10), corte = mesesAntes(hoje, 6);
  const ddmm = hoje.slice(8, 10) + '/' + hoje.slice(5, 7);
  const resumo = { hoje: hoje, corte_6_meses: corte, lojas_do_banco: pac.lojas.length, novas: 0, distribuidas: {}, ao_marketing: {}, sem_banco: 0, classificadas: 0, avisos: [] };
  if (!pac.ofertas.some((o) => txt(o.uo) >= corte)) throw new Error('O banco não devolveu nenhuma oferta nos últimos 6 meses. Nada foi mudado.');

  /* consultores por segmento */
  const segDe = {};
  contas.forEach((u) => {
    const c = txt(u.consultor), s = txt(u.segmento);
    if (!c || txt(u.ativo).toLowerCase() !== 'sim') return;
    if (s === 'Leves' || s === 'Pesados') segDe[c] = s;
  });
  const doSeg = (s) => Object.keys(segDe).filter((c) => segDe[c] === s).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  ['Leves', 'Pesados'].forEach((s) => { if (!doSeg(s).length) resumo.avisos.push('Nenhum consultor ativo com segmento ' + s + ' na Acesso Paineis.'); });

  const banco = porCnpj(pac, hoje);
  /* a carteira como está; cada mudança desta rodada entra em `mud` */
  const tab = {};
  linhas.forEach((r) => { const c = so14(r.cnpj); if (c) tab[c] = Object.assign({}, r, { cnpj: c }); });
  const inserir = [], novas = {}, historico = [], mud = {};
  const muda = (r, campos) => {
    const m = {};
    Object.keys(campos).forEach((k) => { if (txt(r[k]) !== txt(campos[k])) m[k] = campos[k]; });
    if (!Object.keys(m).length) return false;
    Object.assign(r, m); mud[r.cnpj] = Object.assign(mud[r.cnpj] || { cnpj: r.cnpj }, m);
    return true;
  };

  /* 1. a base: lojas novas entram com o Marketing; nas outras, o rastreio */
  Object.keys(banco).sort().forEach((c) => {
    const b = banco[c], r = tab[c], l = b.ref && b.ref.l, wl = l ? Number(l.wl) : 0;
    if (r) {
      muda(r, Object.assign({ ultima_oferta: b.uo, ultimo_acesso: b.ua }, l ? { plataforma: PLAT[wl] || '', shop_id: txt(l.id) } : {}));
      return;
    }
    if (!l) return;
    const nova = {};
    COLUNAS.forEach((c1) => { nova[c1] = c1 === 'versao' ? 1 : ''; });
    const recente = b.cad >= diasAntes(hoje, 30);
    Object.assign(nova, {
      cnpj: c, razao_social: acento(l.nome), uf: txt(l.uf), cidade: acento(l.cidade), telefone: txt(l.tel),
      segmento: segDoWl(wl), carteira: wl === 4 ? 'pesados' : 'leves', consultor: MARKETING,
      origem_carteira: recente ? 'Cadastro novo' : 'Acesso à plataforma', observacao: 'Cadastro na plataforma em ' + b.cad,
      plataforma: PLAT[wl] || '', shop_id: txt(l.id), origem_consultor: 'marketing', marketing_desde: b.cad || hoje,
      ultima_oferta: b.uo, ultimo_acesso: b.ua, alterado_em: agora, alterado_por: QUEM
    });
    tab[c] = nova; novas[c] = 1; inserir.push(nova); resumo.novas++;
  });

  /* contagem por consultor: lojas e lojas ativas, sobre a carteira inteira */
  const conta = {};
  const somar = (cons, r, n) => { if (!cons) return; const k = conta[cons] = conta[cons] || { t: 0, a: 0 }; k.t += n; if (txt(r.ultimo_acesso) >= corte) k.a += n; };
  const todas = Object.keys(tab).sort().map((c) => tab[c]);
  todas.forEach((r) => somar(txt(r.consultor), r, 1));

  const trocar = (r, para, campos) => {
    const antes = txt(r.consultor);
    somar(antes, r, -1);
    muda(r, Object.assign({ consultor: para, versao: (Number(r.versao) || 1) + (novas[r.cnpj] ? 0 : 1), alterado_em: agora, alterado_por: QUEM },
      novas[r.cnpj] ? {} : { origem_carteira: 'Transferida de ' + (antes || SEM_CONSULTOR) + ' em ' + ddmm }, campos));
    somar(para, r, 1);
    historico.push({ cnpj: r.cnpj, razao_social: txt(r.razao_social), campo: 'consultor', antes: antes, depois: para, quem: QUEM, em: agora });
  };
  const comOferta = (r) => txt(r.ultima_oferta) >= corte;
  /* a planilha trouxe datas abreviadas ("23/09", "27/10/26") e textos ("NÃO RETORNA"). Só uma data clara e antiga, ou o
     campo vazio sem canal, resultado nem "falei com", prova que não houve contato: texto ou data impossível segura a loja com o consultor */
  const comContato = (r) => {
    let d = txt(r.data_ultimo_contato);
    if (!d) return !!(txt(r.canal) || txt(r.falei_com) || txt(r.resultado_contato));   /* contato registrado sem a data */
    const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(d);
    if (m) {
      const md = '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
      d = (m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : hoje.slice(0, 4)) + md;
      if (!m[3] && d > hoje) d = (Number(hoje.slice(0, 4)) - 1) + md;
    }
    return !dataOk(d) || d >= corte;
  };
  const semDono = (r) => !txt(r.consultor) || txt(r.consultor) === SEM_CONSULTOR;
  const manual = (r) => op.manualFica !== false && txt(r.origem_consultor) === 'manual';

  /* 2. sem oferta e sem contato em 6 meses: Marketing. Sem consultor e sem oferta também, com ou sem contato */
  let voltam = 0;
  todas.forEach((r) => {
    if (comOferta(r) || txt(r.consultor) === MARKETING || manual(r)) return;
    if (comContato(r) && !semDono(r)) { resumo.seguram_pelo_contato = (resumo.seguram_pelo_contato || 0) + 1; return; }
    const de = txt(r.consultor) || SEM_CONSULTOR;
    if (!banco[r.cnpj]) resumo.sem_banco++;
    trocar(r, MARKETING, { origem_consultor: 'marketing', marketing_desde: hoje, distribuido_em: '' });
    resumo.ao_marketing[de] = (resumo.ao_marketing[de] || 0) + 1; voltam++;
  });
  if (op.maxVoltam !== undefined && voltam > op.maxVoltam) {
    throw new Error(voltam + ' lojas iriam ao Marketing numa rodada só (limite ' + op.maxVoltam + '). Nada foi mudado: confira o banco e, se estiver certo, rode à mão.');
  }

  /* 3. com oferta em 6 meses e sem consultor (ou todas, na redistribuição): o consultor do segmento com menos lojas */
  const fila = todas.filter((r) => comOferta(r) && !manual(r) && (semDono(r) || op.redistribuir ||
    (txt(r.consultor) === MARKETING && txt(r.ultima_oferta) >= txt(r.marketing_desde))))
    .sort((a, b) => (txt(a.ultima_oferta) + a.cnpj).localeCompare(txt(b.ultima_oferta) + b.cnpj));
  const dono = {};
  if (op.redistribuir) fila.forEach((r) => { dono[r.cnpj] = txt(r.consultor); somar(dono[r.cnpj], r, -1); });
  fila.forEach((r) => {
    if (op.redistribuir) somar(dono[r.cnpj], r, 1);       /* trocar() tira de novo */
    const seg = txt(r.plataforma) === 'Trucks2you' ? 'Pesados' : txt(r.plataforma) ? 'Leves' : txt(r.segmento);
    const cands = doSeg(seg);
    if (!cands.length) { resumo.avisos.push('Sem consultor de ' + (seg || 'segmento vazio') + ' para ' + r.cnpj + '; ficou como estava.'); return; }
    if (op.redistribuir) somar(dono[r.cnpj], r, -1);
    const k = (x) => conta[x] || { t: 0, a: 0 };
    const para = cands.slice().sort((x, y) => (k(x).t - k(y).t) || (k(x).a - k(y).a) || x.localeCompare(y, 'pt-BR'))[0];
    if (op.redistribuir) somar(dono[r.cnpj], r, 1);
    if (para === txt(r.consultor)) muda(r, { origem_consultor: 'distribuicao', distribuido_em: hoje });
    else trocar(r, para, { origem_consultor: 'distribuicao', distribuido_em: hoje });
    resumo.distribuidas[para] = (resumo.distribuidas[para] || 0) + 1;
  });

  /* 4. temperatura, potencial e prioridade de todas, já com o consultor da rodada */
  resumo.temperatura = {}; resumo.prioridade = {}; resumo.potencial = {};
  todas.forEach((r) => {
    const dele = !semDono(r) && txt(r.consultor) !== MARKETING;
    if (muda(r, classificar(r, banco[r.cnpj] || {}, hoje, dele))) resumo.classificadas++;
    ['temperatura', 'prioridade', 'potencial'].forEach((k) => { resumo[k][r[k]] = (resumo[k][r[k]] || 0) + 1; });
  });

  /* o que vai à tabela: as novas inteiras (com o que mudou nelas), as outras só com os campos mudados */
  const atualizar = Object.keys(mud).filter((c) => !novas[c]).map((c) => mud[c]);
  resumo.total = todas.length;
  resumo.carteira_por_consultor = {};
  Object.keys(conta).sort().forEach((c) => { if (conta[c].t) resumo.carteira_por_consultor[c] = conta[c]; });
  return { inserir: inserir, atualizar: atualizar, historico: historico, resumo: resumo };
}

/*__FIM_FUNCOES__*/
let aMao = false;
try { aMao = $('Rodar').isExecuted; } catch (e) { aMao = false; }
const saida = distribuir(
  $('Ler Carteira').all().map((i) => i.json).filter((r) => r && r.cnpj),
  $('Ler Contas').all().map((i) => i.json),
  lerPacotes($('Montar Consultas').all().map((i) => i.json), $('MCP Distribuição').all().map((i) => i.json)),
  agoraBr(), aMao ? {} : { maxVoltam: MAX_VOLTAM });
return [{ json: saida }];
