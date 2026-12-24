const PECAS = $('Peças do Tema').first().json;
const CSS_TEMA = PECAS.CSS_TEMA;
const LOGO_EXTENSA = PECAS.LOGO_EXTENSA;
const LOGO_CURTA = PECAS.LOGO_CURTA;
let DADOS = null;
let origemDados = 'Cruzar Resultados';
try { DADOS = $('Cruzar Resultados').first().json.dados; } catch (e) { DADOS = null; }
if (!DADOS) {
  origemDados = 'Ler Dados Guardados';
  try { DADOS = $('Ler Dados Guardados').first().json.dados; } catch (e) { DADOS = null; }
}
if (!DADOS || !Array.isArray(DADOS.linhas) || !Array.isArray(DADOS.eventos)) throw new Error(origemDados + ' não trouxe as linhas do painel');
DADOS.status_em = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).split('T').join(' ');
const MOTIVO_NOVO = { 'Falta de pagamento': 'Falta de pagamento do cliente', 'Outro': 'Outros' };
DADOS.linhas.forEach((l) => { if (MOTIVO_NOVO[l.mc]) l.mc = MOTIVO_NOVO[l.mc]; });
const lerNo = (nome) => { try { return $(nome).all().map((i) => i.json); } catch (e) { return []; } };
const s0 = (x) => String(x === null || x === undefined ? '' : x).trim();
DADOS.manual = {};
lerNo('Ler Status Manual').forEach((r) => {
  const neg = s0(r && r.neg); const pg = s0(r && r.pagamento);
  if (neg && pg) DADOS.manual[neg] = { pg: pg, em: s0(r.alterado_em), obs: s0(r.obs), quem: s0(r.quem) };
});
DADOS.cancel = {};
lerNo('Ler Cancelamentos').forEach((r) => {
  const neg = s0(r && r.neg);
  if (!neg || s0(r.ativo) !== 'sim') return;
  let ax = [];
  try { ax = JSON.parse(s0(r.anexos) || '[]'); } catch (e) { ax = []; }
  DADOS.cancel[neg] = { dt: s0(r.data_solicitacao), so: s0(r.solicitante), sg: s0(r.segmento), tx: s0(r.valor_taxa) === '' ? null : Number(r.valor_taxa),
    mo: s0(r.motivo), ds: s0(r.descricao), ax: ax.map((a) => ({ id: a.id, nome: a.nome, tam: a.tam })), quem: s0(r.quem), em: s0(r.alterado_em) };
});
let contaEu = null;
try { contaEu = $('Conferir Acesso (Página)').first().json; } catch (e) { contaEu = null; }
DADOS.eu = { usuario: String((contaEu && contaEu.usuario) || ''), nome: String((contaEu && contaEu.nome) || ''),
  pode_gravar: !!(contaEu && contaEu.pode_gravar), pode_trocar_consultor: !!(contaEu && contaEu.pode_trocar_consultor),
  consultor: String((contaEu && contaEu.consultor) || '') };
aplicaManual(DADOS);
function aplicaManual(D) {
  const PGS = ['Pago', 'Em confirmação', 'Aguardando pagamento'];
  const CAMPOS = ['pg', 'dp', 'da', 'dc', 'mc', 'mt', 'cp'];
  const ms = (s) => {
    const t = String(s || '');
    if (t.length < 16) return null;
    return Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1, Number(t.slice(8, 10)), Number(t.slice(11, 13)), Number(t.slice(14, 16)));
  };
  const dias = (a, b) => (a === null || b === null ? null : Math.round((b - a) / 864000) / 100);
  const fim = {};
  D.eventos.forEach((e) => { fim[e.ev] = e.d; });
  const porId = {};
  D.linhas.forEach((l) => {
    if (l.bd) { CAMPOS.forEach((k) => { l[k] = l.bd[k]; }); delete l.bd; delete l.mn; delete l.cx; }
    porId[String(l.id)] = l;
  });
  const M = D.manual || {};
  const X = D.cancel || {};
  const fora = [];
  Object.keys(Object.assign({}, M, X)).forEach((neg) => {
    const m = M[neg] && PGS.indexOf(M[neg].pg) >= 0 ? M[neg] : null;
    const c = X[neg] || null;
    if (!m && !c) return;
    const l = porId[neg];
    if (!l || !l.pg) { fora.push(neg); return; }
    l.bd = {};
    CAMPOS.forEach((k) => { l.bd[k] = l[k]; });
    const f = ms(fim[l.ev]);
    const base = f === null ? null : f + (l.ha !== null && l.ha !== undefined ? l.ha * 3600000 : 0);
    if (m) {
      l.mn = { pg: m.pg, em: m.em || '', obs: m.obs || '', quem: m.quem || '' };
      if (m.pg !== l.bd.pg) {
        l.pg = m.pg; l.dp = null; l.da = null; l.dc = null; l.mc = ''; l.mt = ''; l.cp = 0;
        if (m.pg === 'Pago') l.dp = dias(base, ms(m.em)); else l.da = dias(base, ms(D.agora));
      }
    }
    if (c) {
      l.cx = c;
      const paga = l.pg === 'Pago';
      if (l.pg !== 'Cancelada') {
        const d = l.bd.pg === 'Cancelada' ? l.bd.dc : dias(base, ms(c.dt + ' 23:59'));
        l.pg = 'Cancelada'; l.dp = null; l.da = null; l.dc = d === null ? null : Math.max(0, d); l.cp = paga || l.bd.cp ? 1 : 0;
      }
      l.mc = c.mo; l.mt = c.ds || '';
    }
  });
  D.manual_fora = fora.sort();
  return D;
}
function calcula(D, F) {
  const AP = ['Aprovado', 'Aprovado na contraproposta', 'Aprovação automática', 'Aguardando o comitente',
    'Contraproposta com o comprador', 'Recusado pelo comitente', 'Contra recusada pelo comprador', 'Em andamento'];
  const PG = ['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada'];
  const MO = ['Falta de pagamento do cliente', 'Desistência do comprador', 'Comitente retirou a placa', 'Veículo com problema não informado',
    'Erro no anúncio', 'Duplicidade', 'Outros'];
  const MC = MO.slice(0, 6).concat(['Pedido do comitente', 'Pedido do comercial', 'Veículo ou documentação', 'Outros', 'Sem motivo registrado']);
  const FX = [['Até 2 dias', 0, 2], ['3 a 5 dias', 2, 5], ['6 a 10 dias', 5, 10], ['11 a 30 dias', 10, 30], ['Mais de 30 dias', 30, 1e9]];
  if (!D.evMap) {
    D.evMap = {};
    D.eventos.forEach((e) => { D.evMap[e.ev] = e; });
  }
  const E = D.evMap;
  const evOk = (ev, cm) => {
    const e = E[ev];
    return !!e && (!F.mes || e.d.slice(0, 7) === F.mes) && (!F.ev || String(ev) === F.ev) && (!F.cm || cm === F.cm);
  };
  const aprovado = (l) => l.ap === 'Aprovado' || l.ap === 'Aprovado na contraproposta' || l.ap === 'Aprovação automática';
  const aberto = (l) => l.pg === 'Aguardando pagamento' || l.pg === 'Em confirmação';
  const naFaixa = (l, f) => l.da !== null && (l.da > f[1] && l.da <= f[2] || (f[1] === 0 && l.da <= 0));
  const fxF = F.fx ? FX.find((f) => f[0] === F.fx) : null;
  const cnF = F.cn === '__sem__' ? '' : F.cn;
  const passa = (l) => (!F.cn || l.cn === cnF) && (!F.ap || l.ap === F.ap) &&
    (!F.pg || (F.pg === 'Sem venda' ? !l.pg : F.pg === 'Pagamento manual' ? !!l.mn : F.pg === 'Cancelamento lançado' ? !!l.cx : l.pg === F.pg)) &&
    (!F.mc || l.mc === F.mc) && (!fxF || (aprovado(l) && aberto(l) && naFaixa(l, fxF))) &&
    (!F.et || (aprovado(l) && (F.et === 'Aprovados' || (F.et === 'Pagos' ? l.pg === 'Pago' : l.pg !== 'Cancelada'))));
  const porNeg = !!(F.cn || F.ap || F.pg || F.mc || F.fx || F.et);
  const L = D.linhas.filter((l) => evOk(l.ev, l.cm) && passa(l));
  const EV = porNeg ? L : D.eventos.filter((e) => evOk(e.ev, e.cm));
  const conta = (lista, f) => lista.filter(f).length;
  const soma = (lista, f) => lista.filter(f).reduce((s, l) => s + (l.vl || 0), 0);
  const mediana = (arr) => {
    const a = arr.filter((x) => x !== null && x !== undefined).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  };
  const A = L.filter(aprovado);
  const semBaixa = (l) => D.sem_baixa.indexOf(l.cm) >= 0;
  const kpi = {
    lance: L.length, eventos: Object.keys(EV.reduce((o, e) => { o[e.ev] = 1; return o; }, {})).length,
    sem_lance: porNeg ? null : EV.reduce((s, e) => s + e.sl, 0),
    aprovados: A.length, aguardando: conta(L, (l) => l.ap === 'Aguardando o comitente'),
    recusados: conta(L, (l) => l.ap === 'Recusado pelo comitente'),
    horas_aprovar: mediana(L.map((l) => l.ha)),
    pagos: conta(A, (l) => l.pg === 'Pago'), valor_pago: soma(A, (l) => l.pg === 'Pago'),
    abertos: conta(A, aberto), valor_aberto: soma(A, aberto),
    abertos_sem_baixa: conta(A, (l) => aberto(l) && semBaixa(l)),
    dias_pagar: mediana(A.map((l) => l.dp)),
    canceladas: conta(A, (l) => l.pg === 'Cancelada'), valor_cancelado: soma(A, (l) => l.pg === 'Cancelada'),
    canc_depois_pago: conta(A, (l) => l.cp === 1), valor_aprovado: soma(A, () => true)
  };
  const naoCanc = A.filter((l) => l.pg !== 'Cancelada');
  const funil = [['Com lance', L.length], ['Aprovados', A.length], ['Não cancelados', naoCanc.length],
    ['Pagos', naoCanc.filter((l) => l.pg === 'Pago').length]];
  const cm = {};
  L.forEach((l) => {
    const o = cm[l.cm] = cm[l.cm] || { cm: l.cm, n: 0, ap: {}, pg: {}, vendas: 0, ha: [], dp: [], da: [] };
    o.n++; o.ap[l.ap] = (o.ap[l.ap] || 0) + 1;
    if (l.ha !== null) o.ha.push(l.ha);
    if (l.pg) {
      o.vendas++; o.pg[l.pg] = (o.pg[l.pg] || 0) + 1;
      if (l.dp !== null) o.dp.push(l.dp);
      if (l.da !== null) o.da.push(l.da);
    }
  });
  const porCm = Object.keys(cm).map((k) => {
    const o = cm[k];
    o.aprovados = (o.ap['Aprovado'] || 0) + (o.ap['Aprovado na contraproposta'] || 0) + (o.ap['Aprovação automática'] || 0);
    o.med_ha = mediana(o.ha); o.med_dp = mediana(o.dp); o.med_da = mediana(o.da);
    o.sem_baixa = D.sem_baixa.indexOf(k) >= 0;
    delete o.ha; delete o.dp; delete o.da;
    return o;
  }).sort((a, b) => b.n - a.n || (a.cm < b.cm ? -1 : 1));
  const ab = A.filter(aberto);
  const faixas = FX.map((f) => {
    const ls = ab.filter((l) => naFaixa(l, f));
    return { fx: f[0], n: ls.length, valor: ls.reduce((s, l) => s + (l.vl || 0), 0), sem_baixa: ls.filter(semBaixa).length };
  });
  const C = A.filter((l) => l.pg === 'Cancelada');
  const motivos = MC.map((m) => {
    const ls = C.filter((l) => l.mc === m);
    const ex = {};
    ls.forEach((l) => { if (l.mt) ex[l.mt] = (ex[l.mt] || 0) + 1; });
    const exemplos = Object.keys(ex).sort((a, b) => ex[b] - ex[a]).slice(0, 4).map((t) => [t, ex[t]]);
    return { mc: m, n: ls.length, valor: ls.reduce((s, l) => s + (l.vl || 0), 0), dias: mediana(ls.map((l) => l.dc)), exemplos: exemplos };
  }).filter((m) => m.n > 0).sort((a, b) => b.n - a.n);
  const co = {};
  A.forEach((l) => {
    const o = co[l.cn] = co[l.cn] || { cn: l.cn, vendas: 0, valor: 0, pagos: 0, abertos: 0, canceladas: 0 };
    o.vendas++; o.valor += l.vl || 0;
    if (l.pg === 'Pago') o.pagos++; else if (l.pg === 'Cancelada') o.canceladas++; else o.abertos++;
  });
  const porCons = Object.keys(co).map((k) => co[k]).sort((a, b) => (a.cn === '') - (b.cn === '') || b.vendas - a.vendas || b.valor - a.valor);
  return { linhas: L, kpi: kpi, funil: funil, porCm: porCm, faixas: faixas, motivos: motivos, porCons: porCons, AP: AP, PG: PG, MC: MC, MO: MO };
}
const APP_TXT = $('Peças do Navegador').first().json.APP_TXT;
DADOS.glossario = [
  ['Recorte', 'As negociações dos eventos encerrados nos últimos ' + DADOS.janela_dias + ' dias, de todos os comitentes (a loja que anuncia), ' +
    'sem lojas e eventos de teste. Tudo vem do banco da plataforma Cars2You.'],
  ['Com lance', 'Negociação que recebeu oferta: vendida, cancelada depois de vendida, em análise do comitente ou do comprador, ' +
    'recusada pelo comitente ou pelo comprador. Sem lance é a que terminou sem oferta; só aparece contada.'],
  ['Aprovado', 'O comitente aprovou a oferta vencedora no sistema (há hora de aprovação).'],
  ['Aprovado na contraproposta', 'A venda saiu depois de contraproposta: o comitente pediu outro valor e o comprador aceitou, ou o ' +
    'comprador contrapropôs e o comitente aceitou.'],
  ['Aprovação automática', 'A venda fechou sem análise do comitente, porque a oferta atingiu o valor mínimo de venda (VMV). É como o Itaú vende.'],
  ['Aguardando o comitente', 'A negociação está em análise do vendedor: o comitente ainda não respondeu.'],
  ['Contraproposta com o comprador', 'O comitente fez contraproposta e o comprador ainda não respondeu.'],
  ['Recusado pelo comitente', 'O comitente rejeitou a oferta (ou a contraproposta do comprador).'],
  ['Contra recusada pelo comprador', 'O comitente fez contraproposta e o comprador recusou ou deixou passar.'],
  ['Aprovação', 'Aprovados (as três formas) sobre os com lance.'],
  ['Tempo de aprovação', 'Do fim do evento até a hora em que o comitente aprovou, em horas (mediana). Recusa não tem hora no sistema.'],
  ['Pagamento', 'Das vendas aprovadas. Pago: pagamento confirmado. Em confirmação: o comprador mandou o comprovante. Aguardando ' +
    'pagamento: venda fechada, sem pagamento. Cancelada: a venda caiu depois de fechada.'],
  ['Sem baixa', 'Comitente que não confirma pagamento no sistema: 20 vendas ou mais encerradas há mais de 15 dias e nenhuma paga. As ' +
    'vendas dele ficam em aberto mesmo depois de pagas, e o tempo em aberto não é atraso.'],
  ['Em aberto', 'Vendas aguardando pagamento ou em confirmação, contadas desde a aprovação.'],
  ['Cancelamento', 'Canceladas sobre as vendas aprovadas. Depois de paga: a venda tinha pagamento confirmado e caiu.'],
  ['Motivo do cancelamento', 'O motivo que a operação registra ao cancelar, agrupado por palavra: Falta de pagamento do cliente, ' +
    'Desistência do comprador, Pedido do comitente, Pedido do comercial, Veículo ou documentação, Outros. O texto original fica na tabela e no CSV. ' +
    'No cancelamento lançado à mão, o motivo é o escolhido na janela: esses dois primeiros, Comitente retirou a placa, Veículo com problema não ' +
    'informado, Erro no anúncio, Duplicidade ou Outros, com a descrição.'],
  ['Consultor', 'Responsável pela loja compradora na carteira comercial (pelo CNPJ; sem CNPJ, pela razão social).'],
  ['Filtrar pelos gráficos', 'Clicar num comitente, numa etapa do funil, numa faixa de tempo, num motivo ou num consultor filtra os ' +
    'indicadores, os outros gráficos e a tabela. Num pedaço da barra, filtra o comitente e a situação juntos; na legenda de aprovação ' +
    'e de pagamento, só a situação. O gráfico clicado continua mostrando as outras opções, apagadas. Clicar de novo solta. Os seletores ' +
    'da tabela também valem para a página inteira.'],
  ['Consultor travado', 'Na conta de um consultor, o filtro Consultor fica travado na carteira dele; as outras contas veem todas.'],
  ['Exportar CSV', 'Baixa as linhas da tabela no recorte atual, com o pagamento e o cancelamento lançados à mão e o que o banco dizia. Só nas contas que veem todas as carteiras.'],
  ['Pagamento manual', 'O botão Pagamento, na linha da tabela. Vale por cima do banco só naquela venda e entra em todas as contas; sem ' +
    'lançamento, vale o banco. Voltar ao banco desfaz.'],
  ['Cancelamento lançado', 'O botão Cancelamento, na linha da tabela: data da solicitação, solicitante, segmento, valor da taxa, motivo, descrição ' +
    'e anexos. A venda passa a contar como cancelada no painel, mesmo que o pagamento diga outra coisa; o sistema da Cars2You não muda. ' +
    'Desfazer cancelamento devolve o que havia antes.'],
  ['Segmento', 'Cars2You ou Trucks2you. Vem preenchido pela categoria do veículo (pesados, Trucks2you; leves, Cars2You) e pode ser trocado.'],
  ['Valor da taxa', 'Vem preenchido com a taxa do comprador na transação ou, sem ela, com a do comitente, e pode ser corrigido. A janela mostra as duas ' +
    'do banco; o C6 não tem taxa no banco.'],
  ['Anexos', 'PDF, imagem ou e-mail (EML, MSG), até 8 MB por gravação e 10 por cancelamento. Ficam na pasta do painel no SharePoint; tirar um ' +
    'anexo da lista não apaga o arquivo de lá.'],
  ['Histórico de edições manuais', 'O botão Histórico, nas janelas de Pagamento e de Cancelamento: cada lançamento, alteração e volta ao banco dos dois, ' +
    'do mais novo para o mais antigo, com quem fez, quando, o antes e o depois e a observação.'],
  ['Banco e lançamentos manuais', 'Os números do banco são da última rodada (de hora em hora, das 9h às 18h); o que foi lançado à mão é lido na ' +
    'hora em que a página abre. Abrir, gravar, baixar um anexo, ver o histórico e trocar a senha contam uma execução do n8n cada.'],
  ['Trocar a senha e de usuário', 'O botão da chave, no topo. Pede a senha atual e a nova duas vezes; depois o navegador pede o login ' +
    'de novo. Trocar de usuário, na mesma janela, faz o navegador esquecer o login e pedir outro.']
];
const ICONE = {
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  martelo: '<path d="M14 4l6 6"/><path d="M11 7l6 6"/><path d="M12.5 5.5l-6 6 3 3 6-6"/><path d="M8 13l-5 5 2 2 5-5"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5"/><path d="M12 6v2M12 16v2"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  funil: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7"/><path d="M18 14a6 6 0 013.5 6"/>',
  tabela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
  gloss: '<path d="M4 19V5a2 2 0 012-2h13v18H6a2 2 0 01-2-2z"/><path d="M4 19a2 2 0 012-2h13"/>',
  baixar: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>',
  lapis: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
  hist: '<path d="M3 12a9 9 0 109-9 9 9 0 00-7 3.3L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  chave: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20 3"/><path d="M16 7l3 3"/><path d="M18 5l2 2"/>'
};
const chip = (k) => '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONE[k] + '</svg></span>';
const topoCartao = (ic, tit, idN) => '<div class="cartao-topo">' + chip(ic) + '<h2>' + tit + '</h2>' +
  (idN ? '<span class="dir"><span class="tag" id="' + idN + '">—</span></span>' : '') + '</div>';
const kpiCartao = (ic, rot, id) => '<article class="cartao"><div class="cartao-topo">' + chip(ic) + '<span class="kpi-rot">' + rot +
  '</span></div><p class="kpi-val num" id="k-' + id + '">—</p><dl class="kpi-pe" id="p-' + id + '"></dl></article>';
const CSS_PAINEL = [
  '[hidden]{display:none!important}',
  '.topo-acoes select.ctrl{width:160px;text-overflow:ellipsis}@media (min-width:1101px){.topo-acoes{flex-wrap:nowrap}}',
  '.marca svg.logo{fill:#3A4552}[data-tema="escuro"] .marca svg.logo{fill:#FFFFFF}',
  ':root{--a-apr:#0E7C5A;--a-con:#A05F00;--a-aut:#5FA88A;--a-agu:#2F63C9;--a-cco:#7A6BC0;--a-rec:#C2452D;--a-crc:#8E4A5A;--a-and:#AEB6C0;--p-sb:#9DB3DC}',
  '[data-tema="escuro"]{--a-apr:#2EA878;--a-con:#BE9028;--a-aut:#86D2B0;--a-agu:#487DEA;--a-cco:#A99BE6;--a-rec:#E0705A;--a-crc:#C98A92;--a-and:rgba(255,255,255,.26);--p-sb:rgba(72,125,234,.38)}',
  '.a-apr,.p-pag{background:var(--a-apr)}.a-con{background:var(--a-con)}.a-aut{background:var(--a-aut)}.a-agu,.p-agu{background:var(--a-agu)}',
  '.a-cco,.p-con{background:var(--a-cco)}.a-rec,.p-can{background:var(--a-rec)}.a-crc{background:var(--a-crc)}.a-and{background:var(--a-and)}.p-sb{background:var(--p-sb)}',
  '.tag.a-apr,.tag.a-con,.tag.a-aut,.tag.a-agu,.tag.a-cco,.tag.a-rec,.tag.a-crc,.tag.a-and,.tag.p-pag,.tag.p-con,.tag.p-agu,.tag.p-can{color:var(--texto)}',
  '.tag.a-apr,.tag.p-pag{background:color-mix(in srgb,var(--a-apr) 22%,transparent)}',
  '.tag.a-con{background:color-mix(in srgb,var(--a-con) 22%,transparent)}.tag.a-aut{background:color-mix(in srgb,var(--a-aut) 26%,transparent)}',
  '.tag.a-agu,.tag.p-agu{background:color-mix(in srgb,var(--a-agu) 22%,transparent)}.tag.a-cco,.tag.p-con{background:color-mix(in srgb,var(--a-cco) 24%,transparent)}',
  '.tag.a-rec,.tag.p-can{background:color-mix(in srgb,var(--a-rec) 22%,transparent)}.tag.a-crc{background:color-mix(in srgb,var(--a-crc) 24%,transparent)}',
  '.tag.a-and{background:color-mix(in srgb,var(--a-and) 35%,transparent)}.tag.mini{font-size:10px;padding:1px 6px;vertical-align:1px}',
  '#dica-g{position:fixed;z-index:40;width:max-content;max-width:min(360px,92vw);background:var(--superficie);',
  'color:var(--texto);border:1px solid var(--borda-forte);border-radius:var(--r-p);box-shadow:var(--sombra);',
  'padding:8px 10px;font-size:12px;line-height:1.5;pointer-events:none;font-variant-numeric:tabular-nums}',
  '.legenda{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--texto-2);margin:-4px 0 12px}',
  '.amostra{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}',
  '.g2 > .cartao{min-width:0}.g2e{display:grid;gap:var(--gap);grid-template-columns:1fr 1fr}@media (max-width:1100px){.g2e{grid-template-columns:1fr}}',
  '.c-flex{display:flex;flex-direction:column}',
  '.funil-g{flex:1;display:flex;justify-content:center;align-items:center}.funil-svg{max-width:640px}',
  '.funil-svg .f-rot{fill:var(--texto);font-size:13px;font-weight:600}',
  '.funil-svg .f-pc{fill:var(--texto);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}',
  '.funil-svg .f-forma{fill:color-mix(in srgb,var(--acento-cheio) 20%,transparent);stroke:color-mix(in srgb,var(--acento-cheio) 45%,transparent);stroke-width:1;stroke-linejoin:round}',
  '.funil-svg .f-forma:hover,.funil-svg .f-forma:focus{fill:color-mix(in srgb,var(--acento-cheio) 30%,transparent);outline:none}',
  '[data-tema="escuro"] .funil-svg .f-forma{fill:rgba(255,255,255,.09);stroke:rgba(255,255,255,.20)}',
  '[data-tema="escuro"] .funil-svg .f-forma:hover,[data-tema="escuro"] .funil-svg .f-forma:focus{fill:rgba(255,255,255,.15)}',
  '.funil-svg .f-txt{fill:var(--texto);font-size:13px;font-weight:650;font-variant-numeric:tabular-nums;pointer-events:none}',
  '.funil-svg .f-conv{fill:var(--texto-3);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}',
  '.ev{list-style:none;margin:0;padding:0 4px 0 0;display:grid;gap:10px;max-height:460px;overflow:auto}',
  '.ev li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) 52px;gap:12px;align-items:center;border-radius:6px}',
  '.ev li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.ev .nome{font-size:12.5px;line-height:1.3}',
  '.ev .pilha{display:flex;height:12px;border-radius:4px;overflow:hidden;background:var(--acento-veu)}',
  '.ev .pilha i{display:block;height:100%}.ev .val{font-weight:700;font-size:13px;text-align:right}',
  '.rank li{border-radius:6px}.rank li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.rank .barra{display:flex}.rank .barra i{border-radius:0}',
  '.rank .barra .p-pag{background:var(--a-apr)}.rank .barra .p-agu{background:var(--a-agu)}.rank .barra .p-can{background:var(--a-rec)}.rank .barra .p-sb{background:var(--p-sb)}',
  '.rank .val{text-align:right}.rank.alto{max-height:420px;overflow:auto;padding-right:4px}',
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
  '.tag[data-dica]{cursor:help}.mais{margin-top:12px}',
  '.tag.manual{margin-left:6px;background:transparent;border:1px dashed var(--borda-forte);color:var(--texto-2)}',
  '.botao.mini{margin-top:6px;padding:3px 9px;font-size:11.5px}.com-dica{cursor:help}#t-corpo tr:hover td{background:var(--acento-veu)}',
  '.dica-campo{font-weight:400;font-size:11px;color:var(--texto-3)}.anexos{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:12.5px;font-weight:400;color:var(--texto)}.anexos li{display:flex;gap:8px;align-items:center;min-width:0}',
  '.anexos li > :first-child{overflow-wrap:anywhere;text-align:left}.anexos li .dim{white-space:nowrap}',
  '.solta{position:relative;display:block;padding:14px;border:1px dashed var(--borda-forte);border-radius:var(--r-p);text-align:center;cursor:pointer;font-weight:400}',
  '.solta:hover,.solta.sobre,.solta:focus-within{border-color:var(--acento);background:var(--acento-veu);color:var(--texto)}.solta input{position:absolute;inset:0;opacity:0;cursor:pointer}',
  '.botao.prim{background:var(--acento-cheio);border-color:var(--acento-cheio);color:#fff}.botao:disabled{opacity:.55;cursor:default}',
  '.quem{white-space:nowrap}.topo-acoes{gap:8px}',
  '.edicao,.senha{position:fixed;top:0;bottom:0;right:0;z-index:43;overflow:auto;padding:14px;background:var(--fundo);visibility:hidden;transition:transform .18s ease,visibility .18s}',
  '.edicao{width:min(620px,100vw);transform:translateX(102%)}.senha{width:min(420px,100vw);transform:translateX(102%)}',
  '.edicao.aberta,.senha.aberta{transform:none;visibility:visible}.veu{position:fixed;inset:0;z-index:42;background:rgba(4,6,12,.45)}',
  '.fechar{margin-left:auto;background:none;border:0;padding:0 4px;font-size:22px;line-height:1;color:var(--texto-3);cursor:pointer}.fechar:hover{color:var(--texto)}',
  '.ed-info{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px 14px;margin:0 0 14px;font-size:12.5px}',
  '.ed-info div{min-width:0}.ed-info dt{font-size:11px;color:var(--texto-3);font-weight:600}.ed-info dd{margin:2px 0 0;overflow-wrap:anywhere}',
  '.ed-form{display:grid;gap:12px;grid-template-columns:1fr 1fr}.ed-form .largo{grid-column:1/-1}',
  '.ed-form textarea{min-height:84px;resize:vertical;font:inherit}.ed-form .ctrl:disabled,.ed-form textarea:disabled{opacity:.7}',
  '.fg{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--texto-2);font-weight:600}.fg .ctrl,.fg input,.fg select,.fg textarea{width:100%}',
  '.fg input[readonly]{opacity:.8;cursor:default}',
  '.ed-acoes{display:flex;gap:10px;align-items:center;margin-top:16px;flex-wrap:wrap}.msg{font-size:12.5px}.msg.pos{color:var(--positivo)}.msg.neg{color:var(--negativo)}',
  '.tempo{position:fixed;top:0;bottom:0;right:0;z-index:44;overflow:auto;padding:14px;background:var(--fundo);width:min(820px,100vw);transform:translateX(102%);visibility:hidden;transition:transform .18s ease,visibility .18s}',
  '.tempo.aberta{transform:none;visibility:visible}.tp-sub{margin:-4px 0 12px;font-size:12px;color:var(--texto-2)}table.tp-tab{width:100%}table.dens.tp-tab th{text-align:left}.tp-tab td{overflow-wrap:break-word}.tp-tab td:last-child{overflow-wrap:anywhere}',
  '.ed-hist,.ed-aviso{font-size:11.5px;color:var(--texto-3);margin-top:8px}',
  '.senha-form{display:grid;gap:12px}.s-mostrar{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--texto-2)}',
  '.s-regras{margin:0;padding:0;list-style:none;display:grid;gap:4px;font-size:12px;color:var(--texto-3)}',
  '.s-regras li::before{content:"○";display:inline-block;width:16px}.s-regras li.ok{color:var(--positivo)}.s-regras li.ok::before{content:"✓"}',
  '.s-feito{display:grid;gap:10px;font-size:13px}.s-trocar{margin:-6px 0 0;font-size:12px}',
  '.saida{max-width:560px;margin:18vh auto 0;padding:0 24px}.saida h1{font-size:20px;margin:0 0 12px}.saida p{margin:0 0 16px;line-height:1.5}',
  '.link{background:none;border:0;padding:0;font:inherit;color:var(--acento);text-decoration:underline;cursor:pointer}.link:disabled{opacity:.6;cursor:wait}',
  '.ativos{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-height:30px;font-size:12px;color:var(--texto-3)}',
  '.ativo{display:inline-flex;gap:6px;align-items:center;font:inherit;font-weight:600;color:var(--texto);background:var(--acento-veu);border:1px solid var(--borda-forte);border-radius:999px;padding:4px 10px;cursor:pointer}',
  '.ativo:hover{border-color:var(--acento)}[data-filtro]{cursor:pointer}li[data-filtro]:hover .nome{text-decoration:underline;text-decoration-style:dotted}',
  '.apagado{opacity:.35}.apagado:hover{opacity:.7}.pilha i.fraco{opacity:.25}.pilha i[data-seg]:hover{filter:brightness(1.2)}',
  '.funil-svg .f-forma.sel{stroke:var(--acento);stroke-width:2}.funil-svg .f-forma[data-filtro]:focus-visible{stroke:var(--acento);stroke-width:2}',
  '.legenda button{font:inherit;color:inherit;background:none;border:0;padding:0;border-radius:4px}.legenda button:hover{color:var(--texto);text-decoration:underline;text-decoration-style:dotted}',
  '.legenda button:focus-visible{outline:2px solid var(--acento);outline-offset:2px}.legenda [aria-pressed="true"]{color:var(--texto);font-weight:700}',
  '@media (max-width:700px){.ed-form{grid-template-columns:1fr}.quem{display:none}}',
  '@media (prefers-reduced-motion:reduce){.edicao,.senha,.tempo{transition:none}}'
].join('');
const legenda = (pares) => '<div class="legenda">' + pares.map((o) => '<span><span class="amostra ' + o[0] + '"></span>' + o[1] + '</span>').join('') + '</div>';
const legendaFiltro = (id, k, pares) => '<div class="legenda" id="' + id + '">' + pares.map((o) => '<button type="button" aria-pressed="false" data-filtro="' + k +
  '" data-valor="' + o[1] + '"><span class="amostra ' + o[0] + '"></span>' + o[1] + '</button>').join('') + '</div>';
const opcoes = (lista) => lista.map((o) => '<option value="' + o + '">' + o + '</option>').join('');
const AP_LEG = [['a-apr', 'Aprovado'], ['a-con', 'Aprovado na contraproposta'], ['a-aut', 'Aprovação automática'], ['a-agu', 'Aguardando o comitente'],
  ['a-cco', 'Contraproposta com o comprador'], ['a-rec', 'Recusado pelo comitente'], ['a-crc', 'Contra recusada pelo comprador'], ['a-and', 'Em andamento']];
const PG_LEG = [['p-pag', 'Pago'], ['p-con', 'Em confirmação'], ['p-agu', 'Aguardando pagamento'], ['p-can', 'Cancelada']];
const fecharX = (id) => '<button class="fechar" id="' + id + '" type="button" aria-label="Fechar">×</button>';
const JANELA = '<aside id="edicao" class="edicao" role="dialog" aria-label="Pagamento"><div class="cartao">' +
  '<div class="cartao-topo">' + chip('lapis') + '<h2>Pagamento</h2>' + fecharX('fecha-edicao') + '</div>' +
  '<dl class="ed-info" id="ed-info"></dl>' +
  '<div class="ed-form" id="ed-form">' +
  '<label class="fg">Pagamento<select class="ctrl" id="ed-pg"></select></label>' +
  '<label class="fg largo">Observação<textarea class="ctrl" id="ed-obs" maxlength="200" placeholder="Opcional: comprovante, combinado, quem pediu…"></textarea></label>' +
  '</div>' +
  '<p class="ed-aviso" id="ed-aviso" hidden>Esta venda tem cancelamento lançado, que vale por cima do pagamento. O pagamento gravado aqui só aparece se ele for desfeito.</p>' +
  '<div class="ed-acoes"><button class="botao prim" id="ed-salvar" type="button">Salvar</button>' +
  '<button class="botao" id="ed-voltar" type="button">Voltar ao banco</button>' +
  '<button class="botao" id="ed-fechar" type="button">Fechar</button>' +
  '<button class="botao" id="ed-tempo" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.hist + '</svg>Histórico</button>' +
  '<span class="msg dim" id="ed-ro" hidden>Sua conta só lê esta página.</span><span class="msg" id="ed-msg" role="status"></span></div>' +
  '<p class="ed-hist" id="ed-hist"></p>' +
  '</div></aside>' +
  '<aside id="cancelar" class="edicao" role="dialog" aria-label="Cancelamento"><div class="cartao">' +
  '<div class="cartao-topo">' + chip('x') + '<h2>Cancelamento</h2>' + fecharX('fecha-cancelar') + '</div>' +
  '<dl class="ed-info" id="cx-info"></dl>' +
  '<div class="ed-form">' +
  '<label class="fg">Data da solicitação<input class="ctrl" id="cx-data" type="date"></label>' +
  '<label class="fg">Solicitante<input class="ctrl" id="cx-so" type="text" maxlength="80" autocomplete="off" placeholder="Quem pediu o cancelamento"></label>' +
  '<label class="fg">Segmento<select class="ctrl" id="cx-sg"><option value="">Escolha o segmento</option>' + opcoes(['Cars2You', 'Trucks2you']) + '</select></label>' +
  '<label class="fg">Valor da taxa (R$)<input class="ctrl" id="cx-tx" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00"><span class="dica-campo" id="cx-tx-banco"></span></label>' +
  '<label class="fg largo">Motivo<select class="ctrl" id="cx-mo"></select></label>' +
  '<label class="fg largo"><span id="cx-ds-rot">Descrição</span><textarea class="ctrl" id="cx-ds" maxlength="1000"></textarea></label>' +
  '<div class="fg largo"><span>Anexos</span><ul class="anexos" id="cx-lista"></ul>' +
  '<label class="solta" id="cx-solta"><input id="cx-arq" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.eml,.msg">' +
  'Clique ou arraste PDF, imagem ou e-mail (EML, MSG), até 8 MB</label></div>' +
  '</div>' +
  '<div class="ed-acoes"><button class="botao prim" id="cx-salvar" type="button">Registrar cancelamento</button>' +
  '<button class="botao" id="cx-desfazer" type="button">Desfazer cancelamento</button>' +
  '<button class="botao" id="cx-fechar" type="button">Fechar</button>' +
  '<button class="botao" id="cx-tempo" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.hist + '</svg>Histórico</button>' +
  '<span class="msg dim" id="cx-ro" hidden>Sua conta só lê esta página.</span><span class="msg" id="cx-msg" role="status"></span></div>' +
  '<p class="ed-hist" id="cx-hist"></p>' +
  '</div></aside>' +
  '<aside id="tempo" class="tempo" role="dialog" aria-label="Histórico de edições manuais"><div class="cartao">' +
  '<div class="cartao-topo">' + chip('hist') + '<h2>Histórico de edições manuais</h2>' + fecharX('fecha-tempo') + '</div>' +
  '<p class="tp-sub" id="tp-sub"></p>' +
  '<div class="rolo"><table class="dens tp-tab" id="tp-tab" hidden><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Pagamento</th>' +
  '<th>Motivo do cancelamento</th><th>Observação</th></tr></thead><tbody id="tp-corpo"></tbody></table></div>' +
  '<p class="msg" id="tp-msg" role="status"></p></div></aside>';
const SENHA = '<aside id="senha" class="senha" aria-label="Trocar a senha"><div class="cartao">' +
  '<div class="cartao-topo">' + chip('chave') + '<h2>Trocar a senha</h2>' + fecharX('fecha-senha') + '</div>' +
  '<form class="senha-form" id="senha-form" autocomplete="on" novalidate>' +
  '<label class="fg">Usuário<input class="ctrl" id="s-usuario" type="text" name="username" autocomplete="username" readonly tabindex="-1"></label>' +
  '<p class="s-trocar dim">Não é você? <button class="link" id="s-trocar" type="button">Trocar de usuário</button></p>' +
  '<label class="fg">Senha atual<input class="ctrl" id="s-atual" type="password" autocomplete="current-password" maxlength="64" required></label>' +
  '<label class="fg">Senha nova<input class="ctrl" id="s-nova" type="password" autocomplete="new-password" maxlength="64" required></label>' +
  '<label class="fg">Repita a senha nova<input class="ctrl" id="s-confirma" type="password" autocomplete="new-password" maxlength="64" required></label>' +
  '<label class="s-mostrar"><input type="checkbox" id="s-mostrar"> Mostrar as senhas</label>' +
  '<ul class="s-regras" id="s-regras">' +
  '<li data-r="tam">De 8 a 64 caracteres</li><li data-r="mix">Letras e números</li>' +
  '<li data-r="usu">Sem o seu usuário</li><li data-r="dif">Diferente da atual</li><li data-r="igual">As duas senhas novas iguais</li></ul>' +
  '<div class="ed-acoes"><button class="botao prim" id="s-salvar" type="submit">Trocar a senha</button>' +
  '<button class="botao" id="s-cancelar" type="button">Fechar</button></div>' +
  '<p class="msg" id="s-msg" role="status"></p>' +
  '</form>' +
  '<div class="s-feito" id="s-feito" hidden><p class="msg pos">Senha trocada.</p>' +
  '<p class="dim">Entre de novo com o seu usuário e a senha nova.</p>' +
  '<div class="ed-acoes"><button class="botao prim" id="s-entrar" type="button">Entrar de novo</button></div></div>' +
  '</div></aside>';
const dadosJs = JSON.stringify(DADOS).split('<').join(String.fromCharCode(92) + 'u003c');
const html = '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Painel de Resultados · Comitentes</title><style>' + CSS_TEMA + CSS_PAINEL + '</style></head><body>' +
  '<header class="topo"><div class="topo-in">' +
  '<span class="marca">' + LOGO_EXTENSA + LOGO_CURTA + '</span>' +
  '<div class="topo-tit"><h1>Painel de Resultados</h1><p class="sub"><span id="sub"></span> · <span class="quem" id="quem"></span></p></div>' +
  '<div class="topo-acoes">' +
  '<select class="ctrl" id="f-cm" aria-label="Comitente"></select>' +
  '<select class="ctrl" id="f-mes" aria-label="Mês do fim do evento"></select>' +
  '<select class="ctrl" id="f-ev" aria-label="Evento"></select>' +
  '<select class="ctrl" id="f-cn" aria-label="Consultor"></select>' +
  '<button class="ctrl so-icone" id="b-senha" type="button" aria-label="Trocar a senha" title="Trocar a sua senha ou de usuário">' +
  '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.chave + '</svg></button>' +
  '<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button>' +
  '</div></div></header><div id="dica-g" hidden></div><div class="veu" id="veu" hidden></div>' +
  JANELA + SENHA +
  '<main class="area"><div class="ativos" id="ativos" aria-label="Filtros ativos"></div>' +
  '<section class="g4" aria-label="Indicadores">' +
  kpiCartao('martelo', 'Veículos com lance', 'lance') + kpiCartao('ok', 'Aprovação do comitente', 'aprov') +
  kpiCartao('moeda', 'Vendas pagas', 'pago') + kpiCartao('x', 'Cancelamento', 'canc') +
  '</section>' +
  '<section class="g2e">' +
  '<article class="cartao">' + topoCartao('ok', 'Aprovação por comitente', 'n-ap') + legendaFiltro('g-ap', 'ap', AP_LEG) + '<ul class="ev" id="l-ap"></ul></article>' +
  '<article class="cartao c-flex">' + topoCartao('funil', 'Do lance ao pagamento', 'n-funil') + '<div class="funil-g" id="funil"></div></article>' +
  '</section>' +
  '<section class="g2e">' +
  '<article class="cartao">' + topoCartao('moeda', 'Pagamento por comitente', 'n-pg') + legendaFiltro('g-pg', 'pg', PG_LEG) + '<ul class="ev" id="l-pg"></ul></article>' +
  '<article class="cartao">' + topoCartao('relogio', 'Em aberto há quanto tempo', 'n-ab') +
  legenda([['p-agu', 'Aguardando ou em confirmação'], ['p-sb', 'Comitente sem baixa']]) + '<ol class="rank" id="l-ab"></ol></article>' +
  '</section>' +
  '<section class="g2e">' +
  '<article class="cartao">' + topoCartao('x', 'Motivos do cancelamento', 'n-mc') + '<ol class="rank alto" id="l-mc"></ol></article>' +
  '<article class="cartao">' + topoCartao('gente', 'Vendas por consultor', 'n-cons') +
  legenda([['p-pag', 'Pagas'], ['p-agu', 'Em aberto'], ['p-can', 'Canceladas']]) + '<ol class="rank alto" id="l-cons"></ol></article>' +
  '</section>' +
  '<section class="cartao">' + topoCartao('tabela', 'Negociações', 'n-tab') +
  '<div class="barra-tab"><input class="ctrl" id="busca" type="search" placeholder="Buscar placa, veículo, comprador, CNPJ, evento, anúncio, motivo…" aria-label="Buscar">' +
  '<select class="ctrl" id="t-ap" aria-label="Aprovação"><option value="">Toda aprovação</option>' + opcoes(AP_LEG.map((x) => x[1])) + '</select>' +
  '<select class="ctrl" id="t-pg" aria-label="Pagamento"><option value="">Todo pagamento</option>' +
  opcoes(['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada', 'Sem venda', 'Pagamento manual', 'Cancelamento lançado']) + '</select>' +
  '<select class="ctrl" id="t-mc" aria-label="Motivo do cancelamento"><option value="">Todo motivo</option>' +
  opcoes(calcula({ eventos: [], linhas: [], sem_baixa: [] }, {}).MC) + '</select>' +
  '<button class="botao" id="exporta" type="button"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.baixar + '</svg>Exportar CSV</button></div>' +
  '<div class="rolo alto"><table class="dens"><thead id="t-cab"></thead><tbody id="t-corpo"></tbody></table></div>' +
  '<button class="botao mais" id="mais" type="button" hidden></button>' +
  '</section>' +
  '<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
  '<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span>' +
  '</summary><dl id="gloss-lista"></dl></details>' +
  '<p class="rodape">Atualizado em <span id="gerado">—</span> · banco da plataforma Cars2You · ' +
  'carteira comercial de <span id="carteira">—</span><span id="avisos"></span></p>' +
  '</main><script>' + aplicaManual.toString() + calcula.toString() + APP_TXT + 'APP(' + dadosJs + ');</script></body></html>';
const todos = calcula(DADOS, { cm: '', mes: '', ev: '', cn: '' });
delete DADOS.evMap;
const resumo = { agora: DADOS.agora, origem: origemDados, status_em: DADOS.status_em, negociacoes: DADOS.linhas.length, kpi: todos.kpi, funil: todos.funil,
  por_comitente: todos.porCm, faixas: todos.faixas, motivos: todos.motivos.map((m) => [m.mc, m.n, m.valor]),
  sem_baixa: DADOS.sem_baixa, avisos: DADOS.avisos, bytes_html: html.length, bytes_sem_dados: html.length - dadosJs.length,
  manual: { lancados: Object.keys(DADOS.manual).length, aplicados: DADOS.linhas.filter((l) => l.mn).length,
    cancelamentos: DADOS.linhas.filter((l) => l.cx).length, fora: DADOS.manual_fora },
  eu: DADOS.eu };
if (CSS_TEMA.length < 5000) throw new Error('CSS do tema nao injetado (rode _aplica-modelo.js)');
if (LOGO_EXTENSA.indexOf('<svg') !== 0 || LOGO_CURTA.indexOf('<svg') !== 0) throw new Error('logos nao injetadas (rode _aplica-modelo.js)');
return [{ json: { html: html, resumo: resumo } }];
